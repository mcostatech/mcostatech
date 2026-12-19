-- Os registros anteriores permanecem com as condições originais.
create function private.commercial_today() returns date
language sql stable set search_path = '' as $$
  select (statement_timestamp() at time zone 'America/Sao_Paulo')::date;
$$;

create table private.commercial_settings (
  id boolean primary key default true check (id),
  quote_days integer not null default 7 check (quote_days >= 7 and quote_days <= 365),
  pickup_days integer not null default 60 check (pickup_days = 60),
  backup_days integer not null default 30 check (backup_days = 30),
  warranty_days integer not null default 90 check (warranty_days = 90),
  provider_name text,
  provider_cpf text,
  provider_address text,
  storage_daily_cents integer not null default 250 check (storage_daily_cents between 1 and 100000000),
  storage_terms_id uuid references public.service_terms(id)
);
insert into private.commercial_settings default values;

create table private.storage_policies (
  id uuid primary key default gen_random_uuid(),
  version integer not null unique check (version > 0),
  terms_id uuid not null references public.service_terms(id),
  free_days integer not null default 15 check (free_days = 15),
  pickup_days integer not null default 60 check (pickup_days = 60),
  daily_cents integer not null check (daily_cents between 1 and 100000000),
  conditions text not null check (length(btrim(conditions)) between 1 and 1500),
  maximum_cents bigint check (maximum_cents > 0 and maximum_cents <= 10000000000),
  effective_on date not null,
  created_at timestamptz not null default now(),
  created_by uuid not null references public.administrators(id)
);
alter table private.commercial_settings add column active_storage_policy uuid references private.storage_policies(id);
alter table private.commercial_settings enable row level security;
alter table private.storage_policies enable row level security;
revoke all on private.commercial_settings, private.storage_policies from public, anon, authenticated;

insert into public.operating_hours (weekday, opens_at, closes_at)
select d, time '09:00', case when d = 6 then time '15:00' else time '19:00' end
from generate_series(1, 6) as d
on conflict (weekday) do nothing;

alter table public.service_terms add column contract_ready boolean not null default false;
alter table public.quotes
  add column commercial boolean not null default false,
  add column validity_days integer check (validity_days between 7 and 365),
  add column receipt_on date,
  add column receipt_channel text check (receipt_channel in ('email','whatsapp','telefone','presencial','portal')),
  add column receipt_reference text check (length(btrim(receipt_reference)) between 1 and 1000),
  add column receipt_recorded_at timestamptz,
  add column receipt_recorded_by uuid references public.administrators(id),
  add column additional_cents integer not null default 0 check (additional_cents between 0 and 100000000),
  add column additional_description text check (length(btrim(additional_description)) between 1 and 400),
  add column payment_methods text[],
  add column payment_condition text check (length(btrim(payment_condition)) between 1 and 500),
  add column installments text check (length(btrim(installments)) between 1 and 500),
  add column warranty_notes text check (length(btrim(warranty_notes)) between 1 and 1000),
  add column expected_start date,
  add column expected_finish date,
  add column schedule_notes text check (length(btrim(schedule_notes)) between 1 and 1000),
  add constraint commercial_receipt_consistency check (
    not commercial or (validity_days is not null and
      ((receipt_on is null and valid_until is null and receipt_recorded_at is null and receipt_recorded_by is null and receipt_channel is null and receipt_reference is null) or
       (receipt_on is not null and valid_until is not null and valid_until = receipt_on + validity_days and receipt_channel is not null and receipt_reference is not null and receipt_recorded_at is not null and receipt_recorded_by is not null)))
  );

create function public.mct_commercial_settings() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform private.assert_admin();
  select jsonb_build_object('quoteDays',s.quote_days,'pickupDays',s.pickup_days,'backupDays',s.backup_days,
    'warrantyDays',s.warranty_days,'providerReady',s.provider_name is not null and s.provider_cpf is not null and s.provider_address is not null,
    'storageDailyCents',s.storage_daily_cents,'storageFreeDays',coalesce(p.free_days,15),'policyVersion',p.version,
    'storageActive',p.id is not null and p.effective_on <= private.commercial_today(),
    'storageEffectiveOn',p.effective_on,'storageTermsId',s.storage_terms_id)
  into strict result from private.commercial_settings s left join private.storage_policies p on p.id=s.active_storage_policy where s.id;
  return result;
end $$;

create function public.mct_save_commercial(p_action text, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.assert_admin();
  settings private.commercial_settings%rowtype;
  policy uuid;
  terms uuid;
  starts date;
  cpf text;
  daily integer;
begin
  select * into strict settings from private.commercial_settings where id for update;
  if p_action = 'identificacao' then
    cpf := regexp_replace(coalesce(p_data->>'cpf',''), '[^0-9]', '', 'g');
    if not private.valid_cpf(cpf) or coalesce(length(btrim(p_data->>'name')),0) not between 1 and 120
      or coalesce(length(btrim(p_data->>'address')),0) not between 10 and 500 then raise exception 'Identificação incompleta'; end if;
    update private.commercial_settings set provider_name=btrim(p_data->>'name'), provider_cpf=cpf,
      provider_address=btrim(p_data->>'address') where id;
  elsif p_action = 'prazo' then
    if p_data->>'days' is null then raise exception 'Prazo obrigatório'; end if;
    update private.commercial_settings set quote_days=(p_data->>'days')::int where id;
  elsif p_action = 'desativar' then
    update private.commercial_settings set active_storage_policy=null where id;
  elsif p_action in ('valor','ativar') then
    daily := (p_data->>'daily')::int;
    if daily is null or daily not between 1 and 100000000 then raise exception 'Valor inválido'; end if;
    update private.commercial_settings set storage_daily_cents=daily where id;
    if p_action = 'ativar' then
      starts := (p_data->>'effective')::date;
      terms := settings.storage_terms_id;
      if p_data->>'confirmed' is distinct from 'true' or starts is null or starts < private.commercial_today()
        or terms is null or terms is distinct from (select id from public.service_terms where contract_ready order by version desc limit 1)
        or coalesce(length(btrim(p_data->>'conditions')),0) not between 1 and 1500 then
        raise exception 'A política exige termos vigentes e autorização expressa';
      end if;
      insert into private.storage_policies (version,terms_id,daily_cents,conditions,maximum_cents,effective_on,created_by)
      values ((select coalesce(max(version),0)+1 from private.storage_policies),terms,daily,
        btrim(p_data->>'conditions'),(p_data->>'maximum')::bigint,starts,actor)
      returning id into policy;
      update private.commercial_settings set active_storage_policy=policy where id;
    end if;
  else
    raise exception 'Configuração inválida';
  end if;
end $$;

create function public.mct_publish_commercial_terms(p_title text, p_body text, p_approved boolean, p_storage_approved boolean)
returns integer language plpgsql security definer set search_path = '' as $$
declare settings private.commercial_settings%rowtype; result int; published uuid;
begin
  perform private.assert_admin();
  select * into strict settings from private.commercial_settings where id for update;
  if p_approved is distinct from true or settings.provider_name is null or settings.provider_cpf is null
    or settings.provider_address is null or coalesce(length(btrim(p_body)),0) not between 1 and 9000 then
    raise exception 'Confirme a aprovação e complete a identificação';
  end if;
  result := public.mct_publish_terms(p_title, btrim(p_body) || E'\n\nIdentificação para contratação\n' ||
    settings.provider_name || E'\nCPF ' || settings.provider_cpf || E'\n' || settings.provider_address ||
    E'\nContato: mcostatech@hotmail.com');
  update public.service_terms set contract_ready=true where version=result returning id into published;
  update private.commercial_settings set storage_terms_id=case when p_storage_approved then published else null end,
    active_storage_policy=null where id;
  return result;
end $$;

create function public.mct_issue_commercial_quote(p_order uuid, p_description text, p_items jsonb, p_discount bigint, p_details jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  settings private.commercial_settings%rowtype;
  terms uuid;
  result uuid;
  subtotal bigint;
  additional integer := coalesce((p_details->>'additional')::int,0);
  additional_description text := nullif(btrim(p_details->>'additionalDescription'),'');
  methods text[];
  payment text := coalesce(nullif(btrim(p_details->>'payment'),''),'Na conclusão do serviço');
  schedule_start date := (p_details->>'start')::date;
  schedule_finish date := (p_details->>'finish')::date;
begin
  perform private.assert_admin();
  select * into strict settings from private.commercial_settings where id for share;
  select id into terms from public.service_terms where contract_ready order by version desc limit 1;
  if terms is null then raise exception 'Publique termos definitivos para emitir'; end if;
  select array_agg(distinct x.method order by x.method) into methods
    from jsonb_array_elements_text(coalesce(p_details->'methods','["pix","debito","credito"]'::jsonb)) as x(method);
  if methods is null or not methods <@ array['pix','debito','credito']::text[] or
    (nullif(btrim(p_details->>'installments'),'') is not null and not 'credito'=any(methods))
    or additional not between 0 and 100000000 or (additional > 0 and additional_description is null)
    or p_discount is null or p_discount < 0 or (schedule_start > schedule_finish) then
    raise exception 'Condições do orçamento inválidas';
  end if;
  result := public.mct_issue_quote(p_order,p_description,null,p_items,0,terms);
  select total_cents into strict subtotal from public.quotes where id=result;
  if p_discount > subtotal + additional then raise exception 'Desconto acima do orçamento'; end if;
  update public.quotes set
    commercial=true, validity_days=settings.quote_days, discount_cents=p_discount,
    additional_cents=additional, additional_description=additional_description,
    total_cents=subtotal+additional-p_discount, payment_methods=methods, payment_condition=payment,
    installments=nullif(btrim(p_details->>'installments'),''), expected_start=schedule_start, expected_finish=schedule_finish,
    warranty_notes=nullif(btrim(p_details->>'warranty'),''),
    schedule_notes=nullif(btrim(p_details->>'schedule'),'')
  where id=result;
  return result;
end $$;

create function public.mct_record_quote_receipt(p_order uuid,p_quote uuid,p_date date,p_channel text,p_reference text)
returns date language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.assert_admin(); q public.quotes%rowtype;
begin
  perform 1 from public.service_orders where id=p_order and status='aguardando_aprovacao' for update;
  if not found then raise exception 'Orçamento não está em decisão'; end if;
  select * into strict q from public.quotes where order_id=p_order order by version desc limit 1 for update;
  if q.id<>p_quote or not q.commercial or q.receipt_on is not null or p_date is null
    or p_date<(q.issued_at at time zone 'America/Sao_Paulo')::date or p_date>private.commercial_today()
    or p_channel is null or p_channel not in ('email','whatsapp','telefone','presencial','portal')
    or coalesce(length(btrim(p_reference)),0) not between 1 and 1000 then
    raise exception 'Recebimento inválido ou já registrado';
  end if;
  update public.quotes set receipt_on=p_date, valid_until=p_date+q.validity_days,
    receipt_channel=p_channel,receipt_reference=btrim(p_reference),receipt_recorded_at=now(),receipt_recorded_by=actor where id=q.id;
  return p_date+q.validity_days;
end $$;

create function private.enforce_commercial_decision() returns trigger
language plpgsql security definer set search_path = '' as $$
declare q public.quotes%rowtype;
begin
  select * into strict q from public.quotes where id=new.quote_id;
  if q.commercial and (q.receipt_on is null or
    (case when tg_table_name='quote_approvals' then to_jsonb(new)->>'decision'='aprovado' else true end)
      and (q.valid_until<private.commercial_today() or
        not exists(select 1 from public.service_terms where id=q.terms_id and contract_ready))) then
    raise exception 'Orçamento sem recebimento registrado, vencido ou sem termos definitivos';
  end if;
  return new;
end $$;
create trigger enforce_commercial_decision before insert on public.quote_approvals
for each row execute function private.enforce_commercial_decision();
create trigger enforce_commercial_credentials before insert on private.approval_credentials
for each row execute function private.enforce_commercial_decision();

revoke all on function private.commercial_today(), private.enforce_commercial_decision() from public, anon, authenticated;
revoke execute on function public.mct_issue_quote(uuid,text,date,jsonb,bigint,uuid),
  public.mct_publish_terms(text,text) from public, anon, authenticated;
revoke all on function public.mct_commercial_settings(), public.mct_save_commercial(text,jsonb),
  public.mct_publish_commercial_terms(text,text,boolean,boolean),
  public.mct_issue_commercial_quote(uuid,text,jsonb,bigint,jsonb),
  public.mct_record_quote_receipt(uuid,uuid,date,text,text) from public,anon,authenticated;
grant execute on function public.mct_commercial_settings(), public.mct_save_commercial(text,jsonb),
  public.mct_publish_commercial_terms(text,text,boolean,boolean),
  public.mct_issue_commercial_quote(uuid,text,jsonb,bigint,jsonb),
  public.mct_record_quote_receipt(uuid,uuid,date,text,text) to authenticated;
