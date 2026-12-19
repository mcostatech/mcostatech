create function private.assert_admin() returns uuid
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  return auth.uid();
end $$;
revoke all on function private.assert_admin() from public, anon, authenticated;

create function public.mct_create_order(p_customer uuid, p_equipment uuid, p_problem text, p_condition text, p_accessories text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.assert_admin();
  result uuid;
  sequence_number text;
begin
  perform 1 from public.customers c where c.id = p_customer and c.archived_at is null for share;
  if not found then raise exception 'Cliente indisponível'; end if;
  sequence_number := nextval('private.order_number'::regclass)::text;
  insert into public.service_orders (order_number, customer_id, equipment_id, reported_problem, intake_condition, accessories, responsible_id)
  values ('OS-' || to_char(timezone('America/Sao_Paulo', statement_timestamp()), 'YYYY') || '-' ||
    lpad(sequence_number, greatest(5, length(sequence_number)), '0'), p_customer, p_equipment,
    btrim(p_problem), p_condition, p_accessories, actor)
  returning id into result;
  insert into public.order_history (order_id, next_status, actor_id) values (result, 'recebido', actor);
  return result;
end $$;

create function public.mct_update_order(p_order uuid, p_diagnosis text, p_tests text, p_notes text, p_expected date, p_public text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.assert_admin();
  original public.service_orders%rowtype;
begin
  select * into strict original from public.service_orders where id = p_order for update;
  if original.status in ('entregue', 'cancelado') then raise exception 'Ordem encerrada'; end if;
  update public.service_orders set diagnosis = p_diagnosis, tests_performed = p_tests, internal_notes = p_notes,
    expected_date = p_expected, public_message = p_public where id = p_order;
  insert into public.order_history (order_id, previous_status, next_status, public_message, internal_note, actor_id)
  values (p_order, original.status, original.status,
    case when p_public is distinct from original.public_message then p_public end,
    'Informações da ordem atualizadas.', actor);
end $$;

create function public.mct_change_status(p_order uuid, p_status public.order_status, p_public text, p_note text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.assert_admin();
  current_status public.order_status;
  allowed boolean;
begin
  select status into strict current_status from public.service_orders where id = p_order for update;
  allowed := case current_status
    when 'recebido' then p_status in ('em_diagnostico', 'cancelado')
    when 'em_diagnostico' then p_status = 'cancelado'
    when 'aguardando_aprovacao' then p_status = 'cancelado'
    when 'orcamento_aprovado' then p_status in ('em_manutencao', 'cancelado')
    when 'em_manutencao' then p_status in ('aguardando_pecas', 'em_testes_finais', 'cancelado')
    when 'aguardando_pecas' then p_status in ('em_manutencao', 'cancelado')
    when 'em_testes_finais' then p_status in ('em_manutencao', 'pronto_para_retirada', 'cancelado')
    when 'pronto_para_retirada' then p_status = 'entregue'
    when 'orcamento_recusado' then p_status in ('em_diagnostico', 'cancelado')
    else false end;
  if not coalesce(allowed, false) then raise exception 'Transição indisponível'; end if;

  if p_status = 'em_manutencao' and not exists (
    select 1 from public.quote_approvals a where a.quote_id = (
      select q.id from public.quotes q where q.order_id = p_order order by q.version desc limit 1
    ) and a.decision = 'aprovado'
  ) then
    raise exception 'A versão atual do orçamento exige aprovação';
  end if;

  update public.service_orders set status = p_status,
    public_message = coalesce(p_public, public_message),
    completed_at = case when p_status = 'pronto_para_retirada' then now() else completed_at end,
    delivered_at = case when p_status = 'entregue' then now() else delivered_at end where id = p_order;
  insert into public.order_history (order_id, previous_status, next_status, public_message, internal_note, actor_id)
  values (p_order, current_status, p_status, p_public, p_note, actor);
end $$;

create function public.mct_create_quote(p_order uuid, p_description text, p_valid_until date, p_items jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.assert_admin();
  current_status public.order_status;
  next_version int;
  result uuid;
  total bigint;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Itens inválidos'; end if;
  if jsonb_array_length(p_items) not between 1 and 100 then raise exception 'Informe entre 1 e 100 itens'; end if;
  if p_valid_until < (now() at time zone 'America/Sao_Paulo')::date then raise exception 'Validade vencida'; end if;
  select status into strict current_status from public.service_orders where id = p_order for update;
  if current_status not in ('em_diagnostico', 'aguardando_aprovacao', 'orcamento_aprovado', 'em_manutencao', 'aguardando_pecas', 'em_testes_finais') then
    raise exception 'Ordem fora da etapa de orçamento';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as item(kind text, description text, quantity int, unit_cents int)
    where item.kind is null or item.kind not in ('servico', 'peca')
      or item.description is null or length(btrim(item.description)) not between 1 and 250
      or item.quantity is null or item.quantity not between 1 and 10000
      or item.unit_cents is null or item.unit_cents not between 0 and 100000000
  ) then raise exception 'Itens inválidos'; end if;
  select sum(item.quantity::bigint * item.unit_cents) into total
  from jsonb_to_recordset(p_items) as item(quantity int, unit_cents int);
  select coalesce(max(version), 0) + 1 into next_version from public.quotes where order_id = p_order;
  insert into public.quotes (order_id, version, description, total_cents, valid_until, created_by)
  values (p_order, next_version, p_description, total, p_valid_until, actor)
  returning id into result;

  insert into public.quote_items (quote_id, position, kind, description, quantity, unit_cents)
  select result, item.ordinality::int, item.kind, btrim(item.description), item.quantity, item.unit_cents
  from rows from (jsonb_to_recordset(p_items) as (kind text, description text, quantity int, unit_cents int))
    with ordinality as item(kind, description, quantity, unit_cents, ordinality);

  update public.service_orders set status = 'aguardando_aprovacao' where id = p_order;
  insert into public.order_history (order_id, previous_status, next_status, internal_note, actor_id)
  values (p_order, current_status, 'aguardando_aprovacao', 'Emitida a versão ' || next_version || ' do orçamento.', actor);
  return result;
end $$;

create function public.mct_decide_quote(p_quote uuid, p_decision public.quote_decision, p_channel text, p_reference text, p_decided_at timestamptz)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.assert_admin();
  quote public.quotes%rowtype;
  current_status public.order_status;
  next_status public.order_status;
begin
  select * into strict quote from public.quotes where id = p_quote;
  select status into strict current_status from public.service_orders where id = quote.order_id for update;
  if current_status <> 'aguardando_aprovacao' or quote.version <> (
    select max(version) from public.quotes where order_id = quote.order_id
  ) then raise exception 'Versão de orçamento indisponível'; end if;
  if p_decided_at is null or p_decided_at < quote.issued_at or p_decided_at > now() then
    raise exception 'Data da decisão inválida';
  end if;
  if p_decision = 'aprovado' and quote.valid_until < (p_decided_at at time zone 'America/Sao_Paulo')::date then
    raise exception 'Orçamento vencido';
  end if;
  insert into public.quote_approvals (quote_id, decision, channel, reference, decided_at, recorded_by)
  values (p_quote, p_decision, p_channel, p_reference, p_decided_at, actor);
  next_status := case p_decision when 'aprovado' then 'orcamento_aprovado'::public.order_status
    else 'orcamento_recusado'::public.order_status end;
  update public.service_orders set status = next_status where id = quote.order_id;
  insert into public.order_history (order_id, previous_status, next_status, internal_note, actor_id)
  values (quote.order_id, current_status, next_status, 'Registrada a decisão sobre a versão ' || quote.version || '.', actor);
end $$;

create function public.mct_rotate_tracking(p_order uuid, p_expires timestamptz, p_revoke_only boolean default false)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.assert_admin();
  current_status public.order_status;
  fresh_code text;
begin
  select status into strict current_status from public.service_orders where id = p_order for update;
  if p_expires <= now() then raise exception 'Validade inválida'; end if;
  update private.tracking_credentials set revoked_at = now() where order_id = p_order and revoked_at is null;
  if not p_revoke_only then
    fresh_code := encode(extensions.gen_random_bytes(18), 'hex');
    insert into private.tracking_credentials (order_id, code_digest, expires_at)
    values (p_order, extensions.digest(fresh_code, 'sha256'), p_expires);
  end if;
  insert into public.order_history (order_id, previous_status, next_status, internal_note, actor_id)
  values (p_order, current_status, current_status,
    case when p_revoke_only then 'Rastreamento revogado.' else 'Código de rastreamento emitido.' end, actor);
  return fresh_code;
end $$;

create function private.consume_attempt(p_kind text, p_bucket text, p_max int) returns boolean
language plpgsql set search_path = ''
as $$
declare accepted int;
begin
  insert into private.rate_limits (kind, bucket, period, attempts)
  values (p_kind, p_bucket, date_bin('10 minutes', statement_timestamp(), '2000-01-01'::timestamptz), 1)
  on conflict (kind, bucket, period) do update
  set attempts = private.rate_limits.attempts + 1 where private.rate_limits.attempts < p_max
  returning attempts into accepted;
  return accepted is not null;
end $$;
revoke all on function private.consume_attempt(text, text, int) from public, anon, authenticated;

create function public.mct_track(p_code text, p_bucket text, p_gateway text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare result jsonb;
begin
  if p_gateway is null or length(p_gateway) <> 64 or p_gateway !~ '^[a-f0-9]{64}$'
    or p_bucket is null or p_bucket !~ '^[a-f0-9]{64}$'
    or not exists (select 1 from private.tracking_gateway g where g.secret_digest = extensions.digest(p_gateway, 'sha256'))
  then return null; end if;
  if not private.consume_attempt('tracking_total', 'global', 600) then return null; end if;
  if not private.consume_attempt('tracking_origin', p_bucket, 12) then return null; end if;
  if p_code is null or p_code !~ '^[a-f0-9]{36}$' then return null; end if;

  select jsonb_build_object(
    'number', o.order_number,
    'equipment', concat_ws(' ', e.kind, e.brand, e.model),
    'status', o.status,
    'receivedAt', o.received_at,
    'expectedDate', o.expected_date,
    'message', o.public_message,
    'timeline', coalesce((
      select jsonb_agg(jsonb_build_object('status', h.next_status, 'date', h.created_at, 'message', h.public_message) order by h.id)
      from (select * from public.order_history where order_id = o.id
        and (previous_status is distinct from next_status or public_message is not null)
        order by id desc limit 100) h
    ), '[]'::jsonb)
  ) into result from private.tracking_credentials t
  join public.service_orders o on o.id = t.order_id
  join public.equipment e on e.id = o.equipment_id
  where t.code_digest = extensions.digest(p_code, 'sha256') and t.revoked_at is null
    and (t.expires_at is null or t.expires_at > now());
  return result;
end $$;

revoke all on function public.mct_create_order(uuid, uuid, text, text, text),
  public.mct_update_order(uuid, text, text, text, date, text),
  public.mct_change_status(uuid, public.order_status, text, text),
  public.mct_create_quote(uuid, text, date, jsonb),
  public.mct_decide_quote(uuid, public.quote_decision, text, text, timestamptz),
  public.mct_rotate_tracking(uuid, timestamptz, boolean),
  public.mct_track(text, text, text) from public, anon, authenticated;

grant execute on function public.mct_create_order(uuid, uuid, text, text, text),
  public.mct_update_order(uuid, text, text, text, date, text),
  public.mct_change_status(uuid, public.order_status, text, text),
  public.mct_create_quote(uuid, text, date, jsonb),
  public.mct_decide_quote(uuid, public.quote_decision, text, text, timestamptz),
  public.mct_rotate_tracking(uuid, timestamptz, boolean) to authenticated;

grant execute on function public.mct_track(text, text, text) to anon;
