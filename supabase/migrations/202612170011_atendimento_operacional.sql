alter table public.service_orders
  add column execution_started_at timestamptz,
  add column pickup_notified_on date,
  add column pickup_deadline date,
  add column returned_on date,
  add column storage_policy_id uuid references private.storage_policies(id),
  add column storage_informed_on date,
  add column storage_acceptance_reference text,
  add column storage_review text check (storage_review in ('isenta','suspensa','revisada')),
  add column storage_agreed_cents bigint check (storage_agreed_cents >= 0),
  add column backup_status text check (backup_status in ('pendente','realizado','parcial','impossivel','nao_aplicavel','exclusao_pendente','excluido')),
  add column backup_on date,
  add column backup_responsible uuid references public.administrators(id),
  add column backup_notes text check (length(backup_notes) <= 1000),
  add column backup_disposed_on date,
  add column backup_exception_until date,
  add column backup_exception_reason text check (length(backup_exception_reason) <= 1000),
  add constraint pickup_dates_consistent check (
    pickup_deadline is null or (pickup_notified_on is not null and pickup_deadline >= pickup_notified_on+60)),
  add constraint storage_evidence_consistent check (
    storage_policy_id is null or (storage_informed_on is not null and coalesce(length(btrim(storage_acceptance_reference)),0) between 1 and 1000));

create index orders_pickup_deadline_idx on public.service_orders (pickup_deadline) where pickup_notified_on is not null and returned_on is null and delivered_at is null;
create index orders_backup_pending_idx on public.service_orders (delivered_at,returned_on)
where backup_status in ('realizado','parcial','exclusao_pendente') and backup_disposed_on is null;

create table private.order_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders(id),
  submission_id uuid not null,
  kind text not null check (kind in ('cancelamento','arrependimento','garantia')),
  reason text check (length(reason) <= 1000),
  status text not null default 'recebida' check (status in ('recebida','em_atendimento','concluida')),
  origin text not null check (origin in ('portal','administrador')),
  created_at timestamptz not null default now(),
  order_status public.order_status not null,
  quote_version integer,
  execution_started boolean not null,
  customer_message text check (length(customer_message) <= 1000),
  return_terms text check (length(return_terms) <= 1000),
  refund_cents integer check (refund_cents between 0 and 100000000),
  reviewed_by uuid references public.administrators(id),
  reviewed_at timestamptz,
  unique (order_id,submission_id)
);
create unique index one_open_order_request_per_kind on private.order_requests(order_id,kind) where status<>'concluida';
alter table private.order_requests enable row level security;
revoke all on private.order_requests from public,anon,authenticated;

create function private.has_pending_cancellation(p_order uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from private.order_requests where order_id=p_order and status<>'concluida' and kind in ('cancelamento','arrependimento'));
$$;

create function private.capture_execution_start() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status='em_manutencao' and old.status is distinct from new.status then
    if private.has_pending_cancellation(old.id) then raise exception 'Há solicitação de cancelamento em atendimento'; end if;
    new.execution_started_at := coalesce(old.execution_started_at,now());
  end if;
  return new;
end $$;
create trigger capture_execution_start before update of status on public.service_orders
for each row execute function private.capture_execution_start();

create function private.commercial_delivery(o public.service_orders) returns date
language sql immutable set search_path='' as $$
  select coalesce(o.returned_on,(o.delivered_at at time zone 'America/Sao_Paulo')::date);
$$;

create function private.storage_estimate(o public.service_orders, p private.storage_policies,p_day date) returns jsonb
language sql immutable set search_path='' as $$
  with dates as (
    select greatest(0,coalesce(private.commercial_delivery(o),p_day)-o.pickup_notified_on) as elapsed
  ), amounts as (
    select elapsed, case when p.id is not null and o.pickup_notified_on is not null then
      greatest(0,least(elapsed,p.pickup_days)-p.free_days) end as billable
    from dates
  )
  select case when o.pickup_notified_on is not null then jsonb_build_object(
    'noticeOn',o.pickup_notified_on,'deadline',o.pickup_deadline,'deliveredOn',private.commercial_delivery(o),
    'elapsed',elapsed,'daysRemaining',case when private.commercial_delivery(o) is null then o.pickup_deadline-p_day end,
    'policyVersion',p.version,'freeDays',p.free_days,'dailyCents',p.daily_cents,'conditions',p.conditions,
    'chargeStartsOn',o.pickup_notified_on+p.free_days+1,
    'billableDays',case when o.storage_review is distinct from 'suspensa' and o.storage_review is distinct from 'isenta' then billable end,
    'estimatedCents',case when billable is not null and o.storage_review is distinct from 'suspensa' and o.storage_review is distinct from 'isenta'
      then least(billable::bigint*p.daily_cents,p.maximum_cents) end,
    'review',o.storage_review,'agreedCents',o.storage_agreed_cents)
  end from amounts;
$$;

create function public.mct_order_operations(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform private.assert_admin();
  select jsonb_build_object(
    'pickup',private.storage_estimate(o,p,private.commercial_today()),
    'retentionDueOn',case when private.commercial_delivery(o) is not null and o.backup_status in ('realizado','parcial','exclusao_pendente','excluido')
      then greatest(private.commercial_delivery(o)+cfg.backup_days,o.backup_exception_until) end,
    'warrantyReference',coalesce(private.commercial_delivery(o),(o.completed_at at time zone 'America/Sao_Paulo')::date)+cfg.warranty_days,
    'executionStartedAt',coalesce(o.execution_started_at, (select min(h.created_at) from public.order_history h
      where h.order_id=o.id and h.next_status='em_manutencao')),
    'policyVersion',p.version,'activePolicyVersion',active.version,
    'requests',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'kind',r.kind,'status',r.status,'createdAt',r.created_at,
      'reason',r.reason,'origin',r.origin,'orderStatus',r.order_status,'quoteVersion',r.quote_version,'executionStarted',r.execution_started,
      'customerMessage',r.customer_message,'returnTerms',r.return_terms,'refundCents',r.refund_cents,'reviewedAt',r.reviewed_at)
      order by r.created_at desc,r.id)
      from (select * from private.order_requests where order_id=o.id order by created_at desc,id limit 100) r),'[]'::jsonb))
  into result from public.service_orders o cross join private.commercial_settings cfg
  left join private.storage_policies p on p.id=o.storage_policy_id
  left join private.storage_policies active on active.id=cfg.active_storage_policy and active.effective_on<=private.commercial_today()
  where o.id=p_order and cfg.id;
  return result;
end $$;

create function private.create_order_request(o public.service_orders,p_kind text,p_submission uuid,p_reason text,p_origin text) returns uuid
language plpgsql set search_path='' as $$
declare result uuid; q_version int;
begin
  if p_submission is null or p_kind is null or p_kind not in ('cancelamento','arrependimento','garantia')
    or length(coalesce(p_reason,''))>1000 then raise exception 'Solicitação inválida'; end if;
  select id into result from private.order_requests where order_id=o.id and submission_id=p_submission;
  if found then return result; end if;
  select id into result from private.order_requests where order_id=o.id and kind=p_kind and status<>'concluida';
  if found then return result; end if;
  select version into q_version from public.quotes where order_id=o.id order by version desc limit 1;
  insert into private.order_requests(order_id,submission_id,kind,reason,origin,order_status,quote_version,execution_started)
  values (o.id,p_submission,p_kind,nullif(btrim(p_reason),''),p_origin,o.status,q_version,
    o.execution_started_at is not null or exists(select 1 from public.order_history where order_id=o.id and next_status='em_manutencao'))
  returning id into result;
  return result;
end $$;

create function public.mct_submit_portal_request(p_session text,p_gateway text,p_bucket text,p_submission uuid,p_kind text,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare target uuid; o public.service_orders%rowtype;
begin
  if not private.valid_gateway(p_gateway) or coalesce(p_bucket,'') !~ '^[0-9a-f]{64}$' then return null; end if;
  target := private.session_order(p_session);
  if target is null or not private.consume_attempt('order_request_origin',p_bucket,15)
    or not private.consume_attempt('order_request_total','global',300) then return null; end if;
  select * into strict o from public.service_orders where id=target for update;
  if private.session_order(p_session) is distinct from target then return null; end if;
  return private.create_order_request(o,p_kind,p_submission,p_reason,'portal');
end $$;

create function public.mct_update_order_operations(p_order uuid,p_action text,p_data jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.assert_admin();
  o public.service_orders%rowtype;
  settings private.commercial_settings%rowtype;
  policy private.storage_policies%rowtype;
  request private.order_requests%rowtype;
  change_on date := (p_data->>'date')::date;
  channel text := p_data->>'channel';
  reference text := nullif(btrim(p_data->>'reference'),'');
  state text := p_data->>'status';
  notes text := nullif(btrim(p_data->>'notes'),'');
  today date := private.commercial_today();
  delivered date;
  estimated bigint;
  amount bigint := (p_data->>'amount')::bigint;
  event_note text;
begin
  select * into strict o from public.service_orders where id=p_order for update;
  select * into strict settings from private.commercial_settings where id;
  delivered := private.commercial_delivery(o);
  if coalesce(length(notes),0)>1000 or coalesce(length(reference),0)>1000 then raise exception 'Informações muito longas'; end if;

  if p_action in ('retirada','lembrete') then
    if o.status not in ('pronto_para_retirada','orcamento_recusado','cancelado') or delivered is not null
      or change_on is null or change_on > today or change_on < (o.received_at at time zone 'America/Sao_Paulo')::date
      or channel is null or channel not in ('email','whatsapp','telefone','presencial') or reference is null then
      raise exception 'Registre disponibilidade efetiva e comunicação comprovada';
    end if;
    if p_action='retirada' then
      if p_data->>'confirmed' is distinct from 'true' or o.pickup_notified_on is not null
        or (o.completed_at is not null and change_on<(o.completed_at at time zone 'America/Sao_Paulo')::date) then
        raise exception 'Data incompatível ou comunicação já registrada';
      end if;
      update public.service_orders set pickup_notified_on=change_on,pickup_deadline=change_on+settings.pickup_days where id=p_order;
    elsif o.pickup_notified_on is null or change_on<o.pickup_notified_on then
      raise exception 'Registre antes a primeira comunicação';
    end if;
    event_note := (case when p_action='retirada' then 'Disponibilidade comunicada' else 'Lembrete de retirada' end)
      || ' em '||change_on||' via '||channel||'. Referência: '||reference;
  elsif p_action='prorrogar' then
    if delivered is not null or o.pickup_deadline is null or change_on is null or change_on<=o.pickup_deadline or reference is null then raise exception 'Prorrogação inválida'; end if;
    update public.service_orders set pickup_deadline=change_on where id=p_order;
    event_note := 'Prazo de retirada prorrogado até '||change_on||'. Referência: '||reference;
  elsif p_action='devolucao' then
    if delivered is not null or o.status not in ('cancelado','orcamento_recusado','pronto_para_retirada')
      or change_on is null or change_on>today or change_on<(o.received_at at time zone 'America/Sao_Paulo')::date
      or change_on<o.pickup_notified_on or reference is null then raise exception 'Devolução inválida'; end if;
    update public.service_orders set returned_on=change_on where id=p_order;
    event_note := 'Equipamento devolvido em '||change_on||'. Referência: '||reference;
  elsif p_action='politica' then
    select * into policy from private.storage_policies where id=settings.active_storage_policy;
    if policy.id is null or policy.effective_on>today or delivered is not null
      or o.storage_policy_id is not null or o.pickup_notified_on is not null or change_on is null
      or change_on < greatest(policy.effective_on,(policy.created_at at time zone 'America/Sao_Paulo')::date)
      or change_on > least(today,(o.received_at at time zone 'America/Sao_Paulo')::date)
      or o.created_at<policy.created_at or reference is null or p_data->>'confirmed' is distinct from 'true' then
      raise exception 'A política precisa ter sido informada e aceita antes do atendimento';
    end if;
    update public.service_orders set storage_policy_id=policy.id,storage_informed_on=change_on,
      storage_acceptance_reference=reference where id=p_order;
    event_note := 'Ciência prévia de armazenamento · política '||policy.version||' · '||change_on||'. Referência: '||reference;
  elsif p_action='armazenamento' then
    select * into policy from private.storage_policies where id=o.storage_policy_id;
    estimated := greatest(0,least(coalesce(delivered,today)-o.pickup_notified_on,policy.pickup_days)-policy.free_days)::bigint*policy.daily_cents;
    estimated := least(estimated,policy.maximum_cents);
    if policy.id is null or o.pickup_notified_on is null or reference is null or state is null
      or state not in ('isenta','suspensa','revisada')
      or (state='revisada' and (amount is null or amount<0 or amount>estimated or p_data->>'confirmed' is distinct from 'true')) then
      raise exception 'Revisão do armazenamento inválida';
    end if;
    update public.service_orders set storage_review=state, storage_agreed_cents=case when state='revisada' then amount end where id=p_order;
    event_note := 'Estimativa de armazenamento revisada · '||state||'. Referência: '||reference;
  elsif p_action='backup' then
    if state is null or state not in ('pendente','realizado','parcial','impossivel','nao_aplicavel','exclusao_pendente','excluido')
      or (state in ('impossivel','nao_aplicavel','parcial','excluido') and notes is null)
      or (state in ('realizado','parcial','excluido') and (change_on is null or change_on>today
        or change_on<(o.received_at at time zone 'America/Sao_Paulo')::date or (state='excluido' and change_on<o.backup_on)))
      or (state in ('exclusao_pendente','excluido') and o.backup_on is null)
      or (o.backup_disposed_on is not null and state<>'excluido') then
      raise exception 'Registro de backup inválido';
    end if;
    update public.service_orders set backup_status=state, backup_responsible=actor, backup_notes=notes,
      backup_on=case when state in ('realizado','parcial') then change_on else backup_on end,
      backup_disposed_on=case when state='excluido' then change_on else backup_disposed_on end where id=p_order;
    event_note := 'Backup de arquivos · '||state||coalesce(' · '||notes,'');
  elsif p_action='retencao' then
    if delivered is null or o.backup_on is null or o.backup_disposed_on is not null or
      change_on is null or change_on <= greatest(today,delivered+settings.backup_days) or notes is null then
      raise exception 'Exceção de retenção inválida';
    end if;
    update public.service_orders set backup_exception_until=change_on,backup_exception_reason=notes where id=p_order;
    event_note := 'Exceção de retenção até '||change_on||' · '||notes;
  elsif p_action='solicitacao' then
    perform private.create_order_request(o,p_data->>'kind',(p_data->>'submission')::uuid,notes,'administrador');
    return;
  elsif p_action='resposta' then
    select * into strict request from private.order_requests where order_id=p_order and id=(p_data->>'request')::uuid for update;
    if state is null or state not in ('em_atendimento','concluida') or request.status='concluida'
      or (state='concluida' and notes is null)
      or (amount is not null and (amount not between 0 and 100000000 or request.kind not in ('cancelamento','arrependimento'))) then
      raise exception 'Resposta inválida';
    end if;
    update private.order_requests set status=state, customer_message=notes,return_terms=reference,
      refund_cents=amount,reviewed_by=actor,reviewed_at=now() where id=request.id;
    event_note := 'Solicitação '||request.id||' · '||state||coalesce(' · Comunicação: '||notes,'')
      ||coalesce(' · Devolução: '||reference,'')||coalesce(' · Restituição em centavos: '||amount,'');
  else
    raise exception 'Operação inválida';
  end if;

  insert into public.order_history(order_id,previous_status,next_status,internal_note,actor_id)
  values (o.id,o.status,o.status,event_note,actor);
end $$;

-- As projeções antigas continuam válidas para ordens sem registros comerciais.
alter function private.order_snapshot(uuid) rename to order_snapshot_v009;
create function private.order_snapshot(p_order uuid) returns jsonb
language sql stable set search_path='' as $$
  select legacy.data || jsonb_build_object(
    'pickup',private.storage_estimate(o,p,private.commercial_today()),
    'warrantyReference',case when exists(select 1 from public.quote_approvals a join public.quotes b on b.id=a.quote_id
      where b.order_id=o.id and a.decision='aprovado')
      then coalesce(private.commercial_delivery(o),(o.completed_at at time zone 'America/Sao_Paulo')::date)+cfg.warranty_days end,
    'requests',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'kind',r.kind,'status',r.status,
      'createdAt',r.created_at,'customerMessage',r.customer_message,'reviewedAt',r.reviewed_at) order by r.created_at desc,r.id)
      from (select * from private.order_requests where order_id=o.id order by created_at desc,id limit 30) r),'[]'::jsonb),
    'requestsAvailable',true,
    'quote',case when q.commercial then (legacy.data->'quote') || jsonb_build_object(
      'receiptOn',q.receipt_on,'awaitingReceipt',q.receipt_on is null,'additionalCents',q.additional_cents,
      'additionalDescription',q.additional_description,'paymentMethods',q.payment_methods,'paymentCondition',q.payment_condition,
      'installments',q.installments,'warrantyNotes',q.warranty_notes,
      'expectedStart',q.expected_start,'expectedFinish',q.expected_finish,'scheduleNotes',q.schedule_notes,
      'canDecide',q.receipt_on is not null and not private.has_pending_cancellation(o.id) and (legacy.data->'quote'->>'canDecide')::bool)
      else legacy.data->'quote' end)
  from public.service_orders o cross join private.commercial_settings cfg
  cross join lateral (select private.order_snapshot_v009(o.id) data) legacy
  left join private.storage_policies p on p.id=o.storage_policy_id
  left join lateral (select * from public.quotes where order_id=o.id order by version desc limit 1) q on true
  where o.id=p_order and cfg.id;
$$;

create or replace function private.enforce_commercial_decision() returns trigger
language plpgsql security definer set search_path = '' as $$
declare q public.quotes%rowtype; approving boolean;
begin
  select * into strict q from public.quotes where id=new.quote_id;
  approving := case when tg_table_name='quote_approvals' then to_jsonb(new)->>'decision'='aprovado' else true end;
  if (approving and private.has_pending_cancellation(q.order_id))
    or (q.commercial and (q.receipt_on is null or approving and (q.valid_until<private.commercial_today() or
        not exists(select 1 from public.service_terms where id=q.terms_id and contract_ready)))) then
    raise exception 'Decisão indisponível. Confira o recebimento, o prazo e as solicitações da ordem.';
  end if;
  return new;
end $$;

create function public.mct_order_queue(p_queue text,p_search text,p_status text,p_from date,p_to date,
  p_inverse boolean,p_offset integer,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform private.assert_admin();
  if p_queue is null or p_queue not in ('retirada','proxima','atrasada','entregue','backups','backups_vencidos','solicitacoes')
    or coalesce(p_offset,-1)<0 or coalesce(p_limit,0) not between 1 and 100 then raise exception 'Filtro inválido'; end if;
  with matches as (
    select o.id,o.order_number,o.status,o.received_at
    from public.service_orders o cross join private.commercial_settings cfg
    cross join lateral (select private.commercial_delivery(o) delivered) d
    where cfg.id and (coalesce(p_search,'')='' or strpos(lower(o.order_number),lower(p_search))>0)
      and (coalesce(p_status,'')='' or o.status::text=p_status
        or (p_status='abertas' and o.status not in ('entregue','cancelado')))
      and (p_from is null or (o.received_at at time zone 'America/Sao_Paulo')::date>=p_from)
      and (p_to is null or (o.received_at at time zone 'America/Sao_Paulo')::date<=p_to)
      and case p_queue
        when 'retirada' then d.delivered is null and o.status in ('pronto_para_retirada','orcamento_recusado','cancelado')
        when 'proxima' then d.delivered is null and o.pickup_deadline between private.commercial_today() and private.commercial_today()+7
        when 'atrasada' then d.delivered is null and o.pickup_deadline < private.commercial_today()
        when 'entregue' then d.delivered is not null
        when 'backups' then o.backup_disposed_on is null and o.backup_status in ('realizado','parcial','exclusao_pendente')
          and greatest(d.delivered+cfg.backup_days,o.backup_exception_until)<=private.commercial_today()+7 and d.delivered is not null
        when 'backups_vencidos' then o.backup_disposed_on is null and o.backup_status in ('realizado','parcial','exclusao_pendente')
          and greatest(d.delivered+cfg.backup_days,o.backup_exception_until)<private.commercial_today() and d.delivered is not null
        when 'solicitacoes' then exists(select 1 from private.order_requests where order_id=o.id and status<>'concluida')
      end
  ), page as (
    select * from matches
    order by case when p_inverse then received_at end, case when not p_inverse then received_at end desc,id
    offset p_offset limit p_limit
  )
  select jsonb_build_object('count',(select count(*) from matches),'items',coalesce(
    (select jsonb_agg(to_jsonb(page) order by case when p_inverse then received_at end,
       case when not p_inverse then received_at end desc,id) from page),'[]'::jsonb)) into result;
  return result;
end $$;

revoke all on function private.has_pending_cancellation(uuid), private.capture_execution_start(),
  private.commercial_delivery(public.service_orders), private.storage_estimate(public.service_orders,private.storage_policies,date),
  private.create_order_request(public.service_orders,text,uuid,text,text),private.order_snapshot(uuid) from public,anon,authenticated;
revoke all on function public.mct_order_operations(uuid),public.mct_update_order_operations(uuid,text,jsonb),
  public.mct_order_queue(text,text,text,date,date,boolean,integer,integer),
  public.mct_submit_portal_request(text,text,text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.mct_order_operations(uuid),public.mct_update_order_operations(uuid,text,jsonb),
  public.mct_order_queue(text,text,text,date,date,boolean,integer,integer) to authenticated;
grant execute on function public.mct_submit_portal_request(text,text,text,uuid,text,text) to anon;
