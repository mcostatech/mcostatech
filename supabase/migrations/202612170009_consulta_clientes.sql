-- Distingue os valores do formulário das colunas da consulta de duplicidade.
create or replace function public.mct_find_order_customers(p_query text, p_cpf text default null) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  term text := left(btrim(coalesce(p_query, '')), 120);
  searched_phone text := private.customer_phone(term);
  digits text := regexp_replace(term, '[^0-9]', '', 'g');
begin
  perform private.assert_admin();
  return coalesce((select jsonb_agg(to_jsonb(result) order by result.name, result.id) from (
    select c.id, c.name,
      case when private.customer_phone(c.phone) is not null then '•••• ' || right(private.customer_phone(c.phone), 4) end as "phoneHint"
    from public.customers c
    where c.archived_at is null and (
      (length(term) >= 2 and (strpos(lower(c.name), lower(term)) > 0
        or private.customer_phone(c.phone) = searched_phone or (length(digits) = 11 and c.cpf = digits)))
      or (private.valid_cpf(p_cpf) and c.cpf = p_cpf))
    order by c.name, c.id limit 30
  ) result), '[]'::jsonb);
end $$;

create or replace function public.mct_open_service_order(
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
  new_phone text;
  new_cpf text;
  new_name text;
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
    new_phone := private.customer_phone(p_new_customer->>'phone');
    new_cpf := nullif(p_new_customer->>'cpf', '');
    new_name := btrim(p_new_customer->>'name');
    if new_phone is null or (new_cpf is not null and not private.valid_cpf(new_cpf)) then raise exception 'Dados de contato inválidos'; end if;
    -- Serializa cadastros concorrentes que partilham um dado de contato.
    perform pg_advisory_xact_lock(hashtextextended(new_phone, 8));
    if new_cpf is not null then perform pg_advisory_xact_lock(hashtextextended(new_cpf, 9)); end if;
    if p_accept_duplicate is distinct from true and exists (
      select from public.customers c where c.archived_at is null
        and (private.customer_phone(c.phone) = new_phone or c.cpf = new_cpf or lower(c.name) = lower(new_name))
    ) then raise exception 'possible_customer_duplicate'; end if;
    insert into public.customers (name, phone, cpf, email, notes)
    values (new_name, new_phone, new_cpf, p_new_customer->>'email', p_new_customer->>'notes') returning id into customer_id;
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
