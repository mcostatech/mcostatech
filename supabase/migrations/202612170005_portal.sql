create table private.tracking_sessions (
  secret_digest bytea primary key check (octet_length(secret_digest) = 32),
  credential_id uuid not null references private.tracking_credentials(id),
  expires_at timestamptz not null
);
create index tracking_sessions_expiry on private.tracking_sessions (expires_at);

create table private.approval_credentials (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id),
  code_digest bytea not null unique check (octet_length(code_digest) = 32),
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create unique index active_decision_code on private.approval_credentials (quote_id)
  where revoked_at is null;
revoke all on private.tracking_sessions, private.approval_credentials from public, anon, authenticated;

create function private.valid_gateway(p_secret text) returns boolean
language sql stable set search_path = '' as $$
  select p_secret is not null and p_secret ~ '^[a-f0-9]{64}$'
    and exists (select from private.tracking_gateway g where g.secret_digest = extensions.digest(p_secret, 'sha256'));
$$;

create function private.session_order(p_session text) returns uuid
language sql stable set search_path = '' as $$
  select t.order_id from private.tracking_sessions s
  join private.tracking_credentials t on t.id = s.credential_id
  where p_session ~ '^[a-f0-9]{36}$' and s.secret_digest = extensions.digest(p_session, 'sha256')
    and s.expires_at > now() and t.revoked_at is null and (t.expires_at is null or t.expires_at > now());
$$;

create function public.mct_open_tracking(p_code text, p_bucket text, p_gateway text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  tracking_id uuid;
  session_code text;
begin
  if not private.valid_gateway(p_gateway) or p_bucket is null or p_bucket !~ '^[a-f0-9]{64}$' then return null; end if;
  if not private.consume_attempt('tracking_total', 'global', 600)
    or not private.consume_attempt('tracking_origin', p_bucket, 12) then return null; end if;

  if p_code is null or p_code !~ '^[a-f0-9]{36}$' then return null; end if;
  select id into tracking_id from private.tracking_credentials
  where code_digest = extensions.digest(p_code, 'sha256') and revoked_at is null
    and (expires_at is null or expires_at > now());
  if tracking_id is null then return null; end if;

  session_code := encode(extensions.gen_random_bytes(18), 'hex');
  insert into private.tracking_sessions values (extensions.digest(session_code, 'sha256'), tracking_id, now() + interval '30 minutes');
  return session_code;
end $$;

create function public.mct_public_notices(p_area text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('title', n.title, 'description', n.description, 'priority', n.priority)
    order by n.priority desc, n.starts_on desc, n.id), '[]'::jsonb)
  from (
    select * from public.announcements
    where p_area in ('consulta','ordem') and placement in ('rastreamento', p_area) and active
      and (now() at time zone 'America/Sao_Paulo')::date between starts_on and ends_on
    order by priority desc, starts_on desc, id limit 10
  ) n;
$$;

create function private.order_snapshot(p_order uuid) returns jsonb
language sql stable set search_path = '' as $$
select jsonb_build_object(
  'number', o.order_number,
  'status', o.status,
  'equipment', jsonb_build_object('type', e.kind, 'brand', e.brand, 'model', e.model,
    'serialHint', case when o.show_serial_hint and length(e.serial_number) > 4 then '••••' || right(e.serial_number, 4) end,
    'specs', case when o.show_equipment_specs then e.technical_specs end),
  'receivedAt', o.received_at,
  'expectedDate', o.expected_date,
  'diagnosedOn', o.diagnosed_on,
  'expectedDiagnosis', o.expected_diagnosis,
  'readyAt', o.completed_at,
  'deliveredAt', o.delivered_at,
  'problem', o.public_problem,
  'diagnosis', o.public_diagnosis,
  'intake', o.public_intake,
  'message', o.public_message,
  'notices', public.mct_public_notices('ordem'),
  'quote', case when q.id is not null then jsonb_build_object(
    'version', q.version, 'description', q.description, 'totalCents', q.total_cents,
    'discountCents', q.discount_cents, 'issuedAt', q.issued_at, 'validUntil', q.valid_until,
    'expired', coalesce(q.valid_until < (now() at time zone 'America/Sao_Paulo')::date, false),
    'terms', case when t.id is not null then jsonb_build_object('version', t.version, 'title', t.title, 'body', t.body) end,
    'approval', case when a.id is not null then jsonb_build_object('decision', a.decision, 'date', a.decided_at, 'origin', a.origin) end,
    'canDecide', o.status = 'aguardando_aprovacao' and a.id is null and t.id is not null
      and (q.valid_until is null or q.valid_until >= (now() at time zone 'America/Sao_Paulo')::date)
      and exists (select from private.approval_credentials c where c.quote_id = q.id and c.revoked_at is null and c.expires_at > now()),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('kind', i.kind, 'description', i.description, 'quantity', i.quantity,
        'unitCents', i.unit_cents, 'totalCents', i.total_cents) order by i.position)
      from public.quote_items i where i.quote_id = q.id
    ), '[]'::jsonb)
  ) end,
  'timeline', coalesce((
    select jsonb_agg(jsonb_build_object('status', h.next_status, 'date', h.created_at, 'message', h.public_message) order by h.id)
    from (select * from public.order_history where order_id = o.id
      and (previous_status is distinct from next_status or public_message is not null)
      order by id desc limit 100) h
  ), '[]'::jsonb)
)
from public.service_orders o
join public.equipment e on e.id = o.equipment_id
left join lateral (select * from public.quotes where order_id = o.id order by version desc limit 1) q on true
left join public.service_terms t on t.id = q.terms_id
left join public.quote_approvals a on a.quote_id = q.id
where o.id = p_order;
$$;

create function public.mct_portal_snapshot(p_session text, p_gateway text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when private.valid_gateway(p_gateway) then private.order_snapshot(private.session_order(p_session)) end;
$$;

create function public.mct_preview_order(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.assert_admin();
  return private.order_snapshot(p_order);
end $$;

create function public.mct_rotate_decision(p_order uuid, p_revoke boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.assert_admin();
  current_status public.order_status;
  q public.quotes%rowtype;
  fresh_code text;
begin
  select status into strict current_status from public.service_orders where id = p_order for update;
  select * into strict q from public.quotes where order_id = p_order order by version desc limit 1;
  if current_status <> 'aguardando_aprovacao' or q.terms_id is null
    or q.valid_until < (now() at time zone 'America/Sao_Paulo')::date then raise exception 'Orçamento indisponível'; end if;
  update private.approval_credentials set revoked_at = now() where quote_id = q.id and revoked_at is null;
  if not p_revoke then
    fresh_code := encode(extensions.gen_random_bytes(18), 'hex');
    insert into private.approval_credentials (quote_id, code_digest, expires_at)
    values (q.id, extensions.digest(fresh_code, 'sha256'), now() + interval '24 hours');
  end if;
  insert into public.order_history (order_id, previous_status, next_status, internal_note, actor_id)
  values (p_order, current_status, current_status, case when p_revoke then 'Credencial de decisão revogada.'
    else 'Credencial de decisão emitida para a versão ' || q.version || '.' end, actor);
  return fresh_code;
end $$;

create function private.invalidate_prior_decision_tokens() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update private.approval_credentials c set revoked_at = now()
    where c.revoked_at is null and c.quote_id in (select id from public.quotes where order_id = new.order_id and id <> new.id);
  return new;
end $$;
create trigger invalidate_prior_decision_tokens after insert on public.quotes
  for each row execute function private.invalidate_prior_decision_tokens();

create function public.mct_decide_portal(
  p_session text, p_code text, p_version int, p_terms_version int, p_decision public.quote_decision,
  p_bucket text, p_gateway text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  current_status public.order_status;
  q public.quotes%rowtype;
  credential uuid;
  resulting_status public.order_status;
begin
  if not private.valid_gateway(p_gateway) or p_bucket is null or p_bucket !~ '^[a-f0-9]{64}$' then return false; end if;
  if not private.consume_attempt('approval_total', 'global', 300)
    or not private.consume_attempt('approval_origin', p_bucket, 8) then return false; end if;
  if p_code is null or p_code !~ '^[a-f0-9]{36}$' or p_decision is null then return false; end if;

  target := private.session_order(p_session);
  if target is null then return false; end if;
  select status into current_status from public.service_orders where id = target for update;
  if current_status is distinct from 'aguardando_aprovacao' or private.session_order(p_session) is distinct from target then return false; end if;

  select * into q from public.quotes where order_id = target order by version desc limit 1;
  if q.id is null or q.version is distinct from p_version or q.terms_id is null
    or q.valid_until < (now() at time zone 'America/Sao_Paulo')::date
    or not exists (select from public.service_terms where id = q.terms_id and version = p_terms_version)
    or exists (select from public.quote_approvals where quote_id = q.id)
  then return false; end if;

  select id into credential from private.approval_credentials
  where quote_id = q.id and code_digest = extensions.digest(p_code, 'sha256')
    and revoked_at is null and expires_at > now();
  if credential is null then return false; end if;
  update private.approval_credentials set revoked_at = now() where id = credential;

  resulting_status := case p_decision when 'aprovado' then 'orcamento_aprovado'::public.order_status
    else 'orcamento_recusado'::public.order_status end;

  insert into public.quote_approvals (quote_id, decision, channel, reference, decided_at, origin)
  values (q.id, p_decision, 'portal', 'Credencial de decisão validada no portal.', now(), 'cliente');
  update public.service_orders set status = resulting_status where id = q.order_id;
  insert into public.order_history (order_id, previous_status, next_status, internal_note, origin)
  values (q.order_id, current_status, resulting_status, 'Decisão no portal sobre a versão ' || q.version || '.', 'cliente');
  return true;
end $$;

revoke all on function private.valid_gateway(text), private.session_order(text), private.order_snapshot(uuid),
  private.invalidate_prior_decision_tokens(), private.approval_snapshot()
  from public, anon, authenticated;

revoke all on function public.mct_open_tracking(text, text, text), public.mct_public_notices(text),
  public.mct_portal_snapshot(text, text), public.mct_preview_order(uuid), public.mct_rotate_decision(uuid, boolean),
  public.mct_decide_portal(text, text, int, int, public.quote_decision, text, text) from public, anon, authenticated;

revoke execute on function public.mct_track(text, text, text) from anon;
grant execute on function public.mct_open_tracking(text, text, text), public.mct_public_notices(text),
  public.mct_portal_snapshot(text, text), public.mct_decide_portal(text, text, int, int, public.quote_decision, text, text) to anon;
grant execute on function public.mct_preview_order(uuid), public.mct_rotate_decision(uuid, boolean) to authenticated;
