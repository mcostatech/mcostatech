alter table private.tracking_sessions
  add column verified_at timestamptz,
  add column remembered boolean not null default false;

create table private.tracking_attempts (
  bucket text primary key check (bucket ~ '^[0-9a-f]{64}$'),
  failures integer not null default 0,
  strikes integer not null default 0,
  blocked_until timestamptz,
  touched_at timestamptz not null default now()
);
create index tracking_attempts_touched_idx on private.tracking_attempts (touched_at);
revoke all on private.tracking_attempts from public, anon, authenticated;

create or replace function private.session_order(p_session text) returns uuid
language sql stable set search_path = ''
as $$
  select t.order_id from private.tracking_sessions s
  join private.tracking_credentials t on t.id = s.credential_id
  where p_session ~ '^[a-f0-9]{36}$' and s.secret_digest = extensions.digest(p_session, 'sha256')
    and s.verified_at is not null and s.expires_at > now() and t.revoked_at is null
    and (t.expires_at is null or t.expires_at > now());
$$;

create function public.mct_verify_tracking(
  p_code text, p_digits text, p_remember boolean, p_bucket text, p_gateway text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  now_at timestamptz := statement_timestamp();
  failure jsonb := '{"session":null,"retryAfter":0}';
  guard_key text;
  code_hash bytea;
  counter private.tracking_attempts%rowtype;
  credential uuid;
  credential_expiry timestamptz;
  session_code text;
  phone text;
  cpf text;
  minutes_blocked integer;
begin
  if not private.valid_gateway(p_gateway) or coalesce(p_bucket, '') !~ '^[0-9a-f]{64}$' then return failure; end if;
  if coalesce(p_code, '') !~ '^[0-9a-f]{36}$' or coalesce(p_digits, '') !~ '^[0-9]{6}$' then return failure; end if;
  if not private.consume_attempt('verify_origin', p_bucket, 45)
    or not private.consume_attempt('verify_total', 'global', 1500)
  then return jsonb_build_object('session', null, 'retryAfter',
    ceil(extract(epoch from date_bin('10 minutes', now_at, '2000-01-01'::timestamptz) + interval '10 minutes' - now_at))::int);
  end if;

  -- A mesma origem recebe o mesmo limite para códigos existentes ou inexistentes.
  -- Uma origem bloqueada não impede que o titular consulte de outra rede.
  code_hash := extensions.digest(p_code, 'sha256');
  guard_key := encode(extensions.hmac(p_bucket || encode(code_hash, 'hex'), p_gateway, 'sha256'), 'hex');
  if random() < 0.01 then
    delete from private.tracking_attempts where bucket in (
      select a.bucket from private.tracking_attempts a where a.touched_at < now_at - interval '1 day'
      limit 200 for update skip locked
    );
  end if;
  insert into private.tracking_attempts (bucket) values (guard_key) on conflict do nothing;
  select * into strict counter from private.tracking_attempts where bucket = guard_key for update;
  if counter.blocked_until > now_at then
    return jsonb_build_object('session', null, 'retryAfter', ceil(extract(epoch from counter.blocked_until - now_at))::int);
  end if;
  if counter.touched_at < now_at - interval '1 day' then
    counter.strikes := 0;
    counter.failures := 0;
  end if;

  select t.id, t.expires_at, private.customer_phone(c.phone), c.cpf
  into credential, credential_expiry, phone, cpf
  from private.tracking_credentials t join public.service_orders o on o.id = t.order_id
  join public.customers c on c.id = o.customer_id
  where t.code_digest = code_hash and t.revoked_at is null and (t.expires_at is null or t.expires_at > now_at)
  for share of t;
  if credential is not null and (coalesce(right(phone, 6) = p_digits, false)
    or (private.valid_cpf(cpf) and left(cpf, 6) = p_digits))
  then
    delete from private.tracking_attempts where bucket = guard_key;
    session_code := encode(extensions.gen_random_bytes(18), 'hex');
    insert into private.tracking_sessions (secret_digest, credential_id, expires_at, verified_at, remembered)
    values (extensions.digest(session_code, 'sha256'), credential,
      least(now_at + case when p_remember is true then interval '30 days' else interval '30 minutes' end, credential_expiry),
      now_at, p_remember is true);
    return jsonb_build_object('session', session_code, 'retryAfter', 0);
  end if;

  if counter.failures + 1 >= 5 then
    minutes_blocked := case least(counter.strikes, 2) when 0 then 15 when 1 then 30 else 60 end;
    update private.tracking_attempts set failures = 0, strikes = least(counter.strikes + 1, 3),
      blocked_until = now_at + make_interval(mins => minutes_blocked), touched_at = now_at where bucket = guard_key;
    return jsonb_build_object('session', null, 'retryAfter', minutes_blocked * 60);
  end if;
  update private.tracking_attempts set failures = counter.failures + 1, strikes = counter.strikes,
    blocked_until = null, touched_at = now_at where bucket = guard_key;
  return failure;
end $$;

create function public.mct_resume_tracking(p_code text, p_session text, p_gateway text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.valid_gateway(p_gateway) and p_code ~ '^[a-f0-9]{36}$' and p_session ~ '^[a-f0-9]{36}$'
    and exists (
      select 1 from private.tracking_sessions s join private.tracking_credentials c on c.id = s.credential_id
      where s.secret_digest = extensions.digest(p_session, 'sha256') and s.remembered
        and c.code_digest = extensions.digest(p_code, 'sha256') and private.session_order(p_session) = c.order_id
    );
$$;

create function public.mct_close_tracking(p_session text, p_gateway text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if private.valid_gateway(p_gateway) and p_session ~ '^[a-f0-9]{36}$' then
    delete from private.tracking_sessions where secret_digest = extensions.digest(p_session, 'sha256');
  end if;
end $$;

-- O acesso apenas por código deixa de ser um ponto de entrada.
revoke execute on function public.mct_open_tracking(text,text,text) from public, anon, authenticated;
revoke all on function public.mct_verify_tracking(text,text,boolean,text,text),
  public.mct_resume_tracking(text,text,text), public.mct_close_tracking(text,text) from public, anon, authenticated;
grant execute on function public.mct_verify_tracking(text,text,boolean,text,text),
  public.mct_resume_tracking(text,text,text), public.mct_close_tracking(text,text) to anon;
