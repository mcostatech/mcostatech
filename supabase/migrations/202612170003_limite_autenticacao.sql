create function public.mct_limit_auth(p_bucket text, p_gateway text) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if p_gateway is null or p_gateway !~ '^[a-f0-9]{64}$'
    or p_bucket is null or p_bucket !~ '^[a-f0-9]{64}$'
    or not exists (select 1 from private.tracking_gateway g where g.secret_digest = extensions.digest(p_gateway, 'sha256'))
  then return false; end if;
  if not private.consume_attempt('auth_total', 'global', 180) then return false; end if;
  return private.consume_attempt('auth_origin', p_bucket, 8);
end $$;
revoke all on function public.mct_limit_auth(text, text) from public, anon, authenticated;
grant execute on function public.mct_limit_auth(text, text) to anon;
