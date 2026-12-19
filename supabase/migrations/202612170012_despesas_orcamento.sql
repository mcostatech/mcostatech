-- Distingue a descrição recebida da coluna gravada no orçamento.
create or replace function public.mct_issue_commercial_quote(p_order uuid, p_description text, p_items jsonb, p_discount bigint, p_details jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  settings private.commercial_settings%rowtype;
  terms uuid;
  result uuid;
  subtotal bigint;
  additional integer := coalesce((p_details->>'additional')::int,0);
  extra_label text := nullif(btrim(p_details->>'additionalDescription'),'');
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
    or additional not between 0 and 100000000 or (additional > 0 and extra_label is null)
    or p_discount is null or p_discount < 0 or (schedule_start > schedule_finish) then
    raise exception 'Condições do orçamento inválidas';
  end if;
  result := public.mct_issue_quote(p_order,p_description,null,p_items,0,terms);
  select total_cents into strict subtotal from public.quotes where id=result;
  if p_discount > subtotal + additional then raise exception 'Desconto acima do orçamento'; end if;
  update public.quotes set
    commercial=true, validity_days=settings.quote_days, discount_cents=p_discount,
    additional_cents=additional, additional_description=extra_label,
    total_cents=subtotal+additional-p_discount, payment_methods=methods, payment_condition=payment,
    installments=nullif(btrim(p_details->>'installments'),''), expected_start=schedule_start, expected_finish=schedule_finish,
    warranty_notes=nullif(btrim(p_details->>'warranty'),''),
    schedule_notes=nullif(btrim(p_details->>'schedule'),'')
  where id=result;
  return result;
end $$;
