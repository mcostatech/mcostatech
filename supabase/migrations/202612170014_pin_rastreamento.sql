alter table private.tracking_credentials
  add column pin_digest bytea,
  add column pin_version uuid,
  add constraint tracking_pin_consistency check (
    (pin_digest is null and pin_version is null)
    or (pin_digest is not null and length(pin_digest)=32 and pin_version is not null)
  );

alter table private.tracking_sessions add column pin_version uuid;

-- Sessões anteriores ficam inválidas sem apagar o histórico de acesso.
create or replace function private.session_order(p_session text) returns uuid
language sql stable set search_path = '' as $$
  select t.order_id from private.tracking_sessions s
  join private.tracking_credentials t on t.id=s.credential_id
  where p_session ~ '^[a-f0-9]{36}$' and s.secret_digest=extensions.digest(p_session,'sha256')
    and s.pin_version=t.pin_version and s.verified_at is not null
    and s.expires_at>statement_timestamp()
    and s.verified_at+case when s.remembered then interval '24 hours' else interval '30 minutes' end>statement_timestamp()
    and t.revoked_at is null and (t.expires_at is null or t.expires_at>statement_timestamp());
$$;

create function public.mct_open_order_with_pin(
  p_request uuid, p_customer uuid, p_equipment uuid, p_new_customer jsonb, p_new_equipment jsonb,
  p_intake jsonb, p_tracking_digest text, p_sealed_code text, p_pin_digest text, p_accept_duplicate boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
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
  select o.id into result from public.service_orders o where o.opening_request=p_request and o.responsible_id=actor;
  if found then return jsonb_build_object('id',result,'pinIssued',false); end if;
  if (p_customer is null)=(p_new_customer is null) or (p_equipment is null)=(p_new_equipment is null)
    or coalesce(p_tracking_digest,'') !~ '^[0-9a-f]{64}$' or coalesce(p_pin_digest,'') !~ '^[0-9a-f]{64}$'
    or coalesce(p_sealed_code,'') !~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{48}$'
  then raise exception 'Dados de abertura inválidos'; end if;

  if p_new_customer is not null then
    new_phone := private.customer_phone(p_new_customer->>'phone');
    new_cpf := nullif(p_new_customer->>'cpf','');
    new_name := btrim(p_new_customer->>'name');
    if new_phone is null or (new_cpf is not null and not private.valid_cpf(new_cpf)) then raise exception 'Dados de contato inválidos'; end if;
    perform pg_advisory_xact_lock(hashtextextended(new_phone,8));
    if new_cpf is not null then perform pg_advisory_xact_lock(hashtextextended(new_cpf,9)); end if;
    if p_accept_duplicate is distinct from true and exists (
      select from public.customers c where c.archived_at is null
        and (private.customer_phone(c.phone)=new_phone or c.cpf=new_cpf or lower(c.name)=lower(new_name))
    ) then raise exception 'possible_customer_duplicate'; end if;
    insert into public.customers(name,phone,cpf,email,notes)
    values(new_name,new_phone,new_cpf,p_new_customer->>'email',p_new_customer->>'notes') returning id into customer_id;
  end if;

  if not exists(select from public.customers c where c.id=customer_id and c.archived_at is null) then
    raise exception 'Cliente indisponível';
  end if;
  if p_new_equipment is not null then
    insert into public.equipment(customer_id,kind,brand,model,serial_number,technical_specs,notes)
    values(customer_id,btrim(p_new_equipment->>'kind'),p_new_equipment->>'brand',p_new_equipment->>'model',
      p_new_equipment->>'serial_number',p_new_equipment->>'technical_specs',p_new_equipment->>'notes') returning id into equipment_id;
  end if;

  result := public.mct_create_order(customer_id,equipment_id,p_intake->>'problem',p_intake->>'condition',p_intake->>'accessories');
  received_on := nullif(p_intake->>'received_on','')::date;
  update public.service_orders set opening_request=p_request,
    received_at=coalesce(received_on::timestamp at time zone 'America/Sao_Paulo',received_at),
    intake_damage=p_intake->>'damage', intake_notes=p_intake->>'notes', internal_notes=p_intake->>'internal',
    expected_date=nullif(p_intake->>'expected','')::date where id=result;
  insert into private.tracking_credentials(order_id,code_digest,sealed_code,pin_digest,pin_version)
  values(result,decode(p_tracking_digest,'hex'),p_sealed_code,decode(p_pin_digest,'hex'),gen_random_uuid());
  return jsonb_build_object('id',result,'pinIssued',true);
end $$;

create or replace function public.mct_tracking_admin(p_order uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform private.assert_admin();
  select jsonb_build_object('sealed',t.sealed_code,'reference',coalesce(o.opening_request,o.id),
      'blocked',t.revoked_at is not null,'expiresAt',t.expires_at,
      'codeDigest',encode(t.code_digest,'hex'),'pinVersion',t.pin_version)
  into result from private.tracking_credentials t join public.service_orders o on o.id=t.order_id
  where t.order_id=p_order order by (t.revoked_at is null) desc,t.created_at desc,t.id desc limit 1;
  return result;
end $$;

create function public.mct_reset_tracking_pin(p_order uuid,p_code_digest text,p_pin_digest text,p_previous uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := private.assert_admin();
  current_status public.order_status;
begin
  if coalesce(p_code_digest,'') !~ '^[0-9a-f]{64}$' or coalesce(p_pin_digest,'') !~ '^[0-9a-f]{64}$' then return false; end if;
  select status into current_status from public.service_orders where id=p_order for update;
  update private.tracking_credentials set pin_digest=decode(p_pin_digest,'hex'),pin_version=gen_random_uuid()
  where order_id=p_order and code_digest=decode(p_code_digest,'hex') and revoked_at is null
    and (expires_at is null or expires_at>statement_timestamp()) and pin_version is not distinct from p_previous
    and pin_digest is distinct from decode(p_pin_digest,'hex');
  if not found then return false; end if;
  insert into public.order_history(order_id,previous_status,next_status,internal_note,actor_id)
  values(p_order,current_status,current_status,
    case when p_previous is null then 'PIN de rastreamento emitido. Sessões anteriores revogadas.'
      else 'PIN de rastreamento redefinido. Sessões anteriores revogadas.' end,actor);
  return true;
end $$;

create function public.mct_verify_tracking_pin(
  p_code_digest text,p_pin_digest text,p_remember boolean,p_bucket text,p_gateway text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  now_at timestamptz := statement_timestamp();
  failure jsonb := '{"session":null,"retryAfter":0}';
  guard_key text;
  counter private.tracking_attempts%rowtype;
  credential private.tracking_credentials%rowtype;
  session_code text;
  minutes_blocked integer;
begin
  if not private.valid_gateway(p_gateway) or coalesce(p_bucket,'') !~ '^[0-9a-f]{64}$' then return failure; end if;
  if coalesce(p_code_digest,'') !~ '^[0-9a-f]{64}$' or coalesce(p_pin_digest,'') !~ '^[0-9a-f]{64}$' then return failure; end if;
  if not private.consume_attempt('verify_origin',p_bucket,45)
    or not private.consume_attempt('verify_total','global',1500)
    or not private.consume_attempt('verify_pin_order',encode(extensions.hmac(p_code_digest,p_gateway,'sha256'),'hex'),30)
  then return jsonb_build_object('session',null,'retryAfter',
    ceil(extract(epoch from date_bin('10 minutes',now_at,'2000-01-01'::timestamptz)+interval '10 minutes'-now_at))::int);
  end if;

  -- O limite vale também para credenciais inexistentes e serializa tentativas concorrentes.
  guard_key := encode(extensions.hmac(p_bucket || p_code_digest,p_gateway,'sha256'),'hex');
  if random()<0.01 then
    delete from private.tracking_attempts where bucket in (
      select a.bucket from private.tracking_attempts a where a.touched_at<now_at-interval '1 day'
      limit 200 for update skip locked
    );
  end if;
  insert into private.tracking_attempts(bucket) values(guard_key) on conflict do nothing;
  select * into strict counter from private.tracking_attempts where bucket=guard_key for update;
  if counter.blocked_until>now_at then
    return jsonb_build_object('session',null,'retryAfter',ceil(extract(epoch from counter.blocked_until-now_at))::int);
  end if;
  if counter.touched_at<now_at-interval '1 day' then
    counter.strikes := 0;
    counter.failures := 0;
  end if;

  -- O lock da credencial impede emissão com uma versão anterior a uma redefinição simultânea.
  select * into credential from private.tracking_credentials t
  where t.code_digest=decode(p_code_digest,'hex') and t.revoked_at is null
    and (t.expires_at is null or t.expires_at>now_at) for share;
  if credential.pin_version is not null and credential.pin_digest=decode(p_pin_digest,'hex') then
    delete from private.tracking_attempts where bucket=guard_key;
    session_code := encode(extensions.gen_random_bytes(18),'hex');
    insert into private.tracking_sessions(secret_digest,credential_id,expires_at,verified_at,remembered,pin_version)
    values(extensions.digest(session_code,'sha256'),credential.id,
      least(now_at+case when p_remember is true then interval '24 hours' else interval '30 minutes' end,credential.expires_at),
      now_at,p_remember is true,credential.pin_version);
    return jsonb_build_object('session',session_code,'retryAfter',0);
  end if;

  if counter.failures+1>=5 then
    minutes_blocked := case least(counter.strikes,2) when 0 then 15 when 1 then 30 else 60 end;
    update private.tracking_attempts set failures=0,strikes=least(counter.strikes+1,3),
      blocked_until=now_at+make_interval(mins=>minutes_blocked),touched_at=now_at where bucket=guard_key;
    return jsonb_build_object('session',null,'retryAfter',minutes_blocked*60);
  end if;
  update private.tracking_attempts set failures=counter.failures+1,strikes=counter.strikes,
    blocked_until=null,touched_at=now_at where bucket=guard_key;
  return failure;
end $$;

drop function public.mct_verify_tracking(text,text,boolean,text,text);
revoke all on function public.mct_open_service_order(uuid,uuid,uuid,jsonb,jsonb,jsonb,text,text,boolean)
  from public,anon,authenticated;
revoke all on function public.mct_open_order_with_pin(uuid,uuid,uuid,jsonb,jsonb,jsonb,text,text,text,boolean),
  public.mct_reset_tracking_pin(uuid,text,text,uuid),public.mct_verify_tracking_pin(text,text,boolean,text,text)
  from public,anon,authenticated;
grant execute on function public.mct_open_order_with_pin(uuid,uuid,uuid,jsonb,jsonb,jsonb,text,text,text,boolean),
  public.mct_reset_tracking_pin(uuid,text,text,uuid) to authenticated;
grant execute on function public.mct_verify_tracking_pin(text,text,boolean,text,text) to anon;
