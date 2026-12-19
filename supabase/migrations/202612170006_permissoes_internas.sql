-- As sequências são consumidas pelas funções autorizadas, que executam como proprietárias.
revoke all privileges on sequence private.order_number, public.order_history_id_seq, public.service_terms_version_seq
  from public, anon, authenticated;

-- A aplicação emite orçamento pela RPC que trata descontos e vincula os termos.
revoke execute on function public.mct_create_quote(uuid, text, date, jsonb)
  from public, anon, authenticated;

revoke execute on function private.set_updated_at()
  from public, anon, authenticated;
