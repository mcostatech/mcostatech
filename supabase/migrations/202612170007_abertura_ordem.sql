alter table public.customers add column cpf text;
alter table public.service_orders
  add column opening_request uuid unique,
  add column intake_damage text check (length(intake_damage) <= 2000),
  add column intake_notes text check (length(intake_notes) <= 2000);
alter table private.tracking_credentials
  add column sealed_code text check (sealed_code ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{48}$');

create function private.customer_phone(p_phone text) returns text
language sql immutable set search_path = ''
as $$
  select case when digits ~ '^(55)?[1-9][0-9](9[0-9]{8}|[2-5][0-9]{7})$'
    then case when length(digits) in (12,13) then digits else '55' || digits end end
  from (select regexp_replace(p_phone, '[^0-9]', '', 'g') as digits) as input;
$$;

create function private.valid_cpf(p_cpf text) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare total integer;
begin
  if p_cpf is null or p_cpf !~ '^[0-9]{11}$' or p_cpf = repeat(left(p_cpf, 1), 11) then return false; end if;
  for size in 9..10 loop
    select sum(substr(p_cpf, i, 1)::int * (size + 2 - i)) into total from generate_series(1, size) i;
    if (total * 10 % 11) % 10 <> substr(p_cpf, size + 1, 1)::int then return false; end if;
  end loop;
  return true;
end $$;

create function private.normalize_customer_contact() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.phone is distinct from old.phone then
    new.phone := private.customer_phone(new.phone);
    if new.phone is null then raise exception 'Telefone com DDD inválido'; end if;
  end if;
  if new.cpf is not null then
    new.cpf := nullif(regexp_replace(new.cpf, '[^0-9]', '', 'g'), '');
    if new.cpf is not null and not private.valid_cpf(new.cpf) then raise exception 'CPF inválido'; end if;
  end if;
  return new;
end $$;

-- O trigger executa com as permissões do proprietário e mantém os cadastros antigos legíveis.
alter function private.normalize_customer_contact() security definer;
create trigger normalize_customer_contact before insert or update of phone, cpf on public.customers
for each row execute function private.normalize_customer_contact();
grant insert (cpf), update (cpf) on public.customers to authenticated;

create index customers_phone_for_lookup on public.customers (private.customer_phone(phone)) where archived_at is null;
create index customers_cpf_for_lookup on public.customers (cpf) where archived_at is null and cpf is not null;

create function public.mct_find_order_customers(p_query text, p_cpf text default null) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  term text := left(btrim(coalesce(p_query, '')), 120);
  phone text := private.customer_phone(term);
  digits text := regexp_replace(term, '[^0-9]', '', 'g');
begin
  perform private.assert_admin();
  return coalesce((select jsonb_agg(to_jsonb(result) order by result.name, result.id) from (
    select c.id, c.name,
      case when private.customer_phone(c.phone) is not null then '•••• ' || right(private.customer_phone(c.phone), 4) end as "phoneHint"
    from public.customers c
    where c.archived_at is null and (
      (length(term) >= 2 and (strpos(lower(c.name), lower(term)) > 0
        or private.customer_phone(c.phone) = phone or (length(digits) = 11 and c.cpf = digits)))
      or (private.valid_cpf(p_cpf) and c.cpf = p_cpf))
    order by c.name, c.id limit 30
  ) result), '[]'::jsonb);
end $$;

create function public.mct_open_service_order(
  p_request uuid, p_customer uuid, p_equipment uuid, p_new_customer jsonb, p_new_equipment jsonb,
  p_intake jsonb, p_tracking_digest text, p_sealed_code text, p_accept_duplicate boolean
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.assert_admin();
  result uuid;
  customer_id uuid := p_customer;
  equipment_id uuid := p_equipment;
  phone text;
  cpf text;
  name text;
  received_on date;
begin
  if p_request is null then raise exception 'Solicitação inválida'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request::text, 7));
  select o.id into result from public.service_orders o where o.opening_request = p_request and o.responsible_id = actor;
  if found then return result; end if;
  if (p_customer is null) = (p_new_customer is null) or (p_equipment is null) = (p_new_equipment is null)
    or coalesce(p_tracking_digest, '') !~ '^[0-9a-f]{64}$'
    or coalesce(p_sealed_code, '') !~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{48}$'
  then raise exception 'Dados de abertura inválidos'; end if;

  if p_new_customer is not null then
    phone := private.customer_phone(p_new_customer->>'phone');
    cpf := nullif(p_new_customer->>'cpf', '');
    name := btrim(p_new_customer->>'name');
    if phone is null or (cpf is not null and not private.valid_cpf(cpf)) then raise exception 'Dados de contato inválidos'; end if;
    -- Serializa cadastros concorrentes que partilham um dado de contato.
    perform pg_advisory_xact_lock(hashtextextended(phone, 8));
    if cpf is not null then perform pg_advisory_xact_lock(hashtextextended(cpf, 9)); end if;
    if p_accept_duplicate is distinct from true and exists (
      select from public.customers c where c.archived_at is null
        and (private.customer_phone(c.phone) = phone or c.cpf = cpf or lower(c.name) = lower(name))
    ) then raise exception 'possible_customer_duplicate'; end if;
    insert into public.customers (name, phone, cpf, email, notes)
    values (name, phone, cpf, p_new_customer->>'email', p_new_customer->>'notes') returning id into customer_id;
  end if;

  if not exists (
    select from public.customers c where c.id = customer_id and c.archived_at is null
    and (private.customer_phone(c.phone) is not null or private.valid_cpf(c.cpf))
  ) then raise exception 'missing_verification_contact'; end if;

  if p_new_equipment is not null then
    insert into public.equipment (customer_id, kind, brand, model, serial_number, technical_specs, notes)
    values (customer_id, btrim(p_new_equipment->>'kind'), p_new_equipment->>'brand', p_new_equipment->>'model',
      p_new_equipment->>'serial_number', p_new_equipment->>'technical_specs', p_new_equipment->>'notes')
    returning id into equipment_id;
  end if;

  result := public.mct_create_order(customer_id, equipment_id, p_intake->>'problem',
    p_intake->>'condition', p_intake->>'accessories');
  received_on := nullif(p_intake->>'received_on','')::date;
  update public.service_orders set opening_request = p_request,
    received_at = coalesce(received_on::timestamp at time zone 'America/Sao_Paulo', received_at),
    intake_damage = p_intake->>'damage', intake_notes = p_intake->>'notes', internal_notes = p_intake->>'internal',
    expected_date = nullif(p_intake->>'expected','')::date where id = result;
  insert into private.tracking_credentials (order_id, code_digest, sealed_code)
  values (result, decode(p_tracking_digest, 'hex'), p_sealed_code);
  return result;
end $$;

create function public.mct_tracking_admin(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare result jsonb;
begin
  perform private.assert_admin();
  select jsonb_build_object('sealed', t.sealed_code, 'reference', coalesce(o.opening_request, o.id),
      'blocked', t.revoked_at is not null, 'expiresAt', t.expires_at)
  into result from private.tracking_credentials t join public.service_orders o on o.id = t.order_id
  where t.order_id = p_order order by t.created_at desc, t.id desc limit 1;
  return result;
end $$;

create function public.mct_preserve_tracking(p_order uuid, p_digest text, p_sealed_code text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.assert_admin();
  current_status public.order_status;
begin
  if coalesce(p_digest, '') !~ '^[0-9a-f]{64}$'
    or coalesce(p_sealed_code, '') !~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{48}$'
  then return false; end if;
  select status into current_status from public.service_orders where id = p_order for update;
  update private.tracking_credentials set sealed_code = p_sealed_code, expires_at = null
  where order_id = p_order and code_digest = decode(p_digest,'hex') and sealed_code is null
    and revoked_at is null and (expires_at is null or expires_at > now());
  if not found then return false; end if;
  insert into public.order_history (order_id, previous_status, next_status, internal_note, actor_id)
  values (p_order, current_status, current_status, 'Código original confirmado e armazenado como permanente.', actor);
  return true;
end $$;

create function public.mct_block_tracking(p_order uuid, p_reason text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.assert_admin();
  current_status public.order_status;
begin
  if coalesce(length(btrim(p_reason)), 0) not between 1 and 400 then return false; end if;
  select status into current_status from public.service_orders where id = p_order for update;
  update private.tracking_credentials set revoked_at = now() where order_id = p_order and revoked_at is null;
  if not found then return false; end if;
  insert into public.order_history (order_id, previous_status, next_status, internal_note, actor_id)
  values (p_order, current_status, current_status, 'Acesso de rastreamento bloqueado. Motivo: ' || btrim(p_reason), actor);
  return true;
end $$;

revoke all on function private.customer_phone(text), private.valid_cpf(text), private.normalize_customer_contact()
  from public, anon, authenticated;
-- O índice funcional é atualizado por sessões administrativas ao editar clientes.
grant execute on function private.customer_phone(text) to authenticated;
revoke execute on function public.mct_create_order(uuid, uuid, text, text, text),
  public.mct_rotate_tracking(uuid, timestamptz, boolean) from authenticated;
revoke all on function public.mct_find_order_customers(text,text),
  public.mct_open_service_order(uuid,uuid,uuid,jsonb,jsonb,jsonb,text,text,boolean),
  public.mct_tracking_admin(uuid), public.mct_preserve_tracking(uuid,text,text),
  public.mct_block_tracking(uuid,text) from public, anon, authenticated;
grant execute on function public.mct_find_order_customers(text,text),
  public.mct_open_service_order(uuid,uuid,uuid,jsonb,jsonb,jsonb,text,text,boolean),
  public.mct_tracking_admin(uuid), public.mct_preserve_tracking(uuid,text,text),
  public.mct_block_tracking(uuid,text) to authenticated;
