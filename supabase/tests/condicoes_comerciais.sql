-- Somente mcostatech-dev. A subtransação reverte dados e reinícios de sequência.
do $operations$
declare
  actor uuid;
  today date := private.commercial_today();
  gateway text := encode(extensions.gen_random_bytes(32),'hex');
  bucket text := encode(extensions.gen_random_bytes(32),'hex');
  code_a text := encode(extensions.gen_random_bytes(18),'hex');
  code_b text := encode(extensions.gen_random_bytes(18),'hex');
  digest_a text := encode(extensions.digest(code_a,'sha256'),'hex');
  digest_b text := encode(extensions.digest(code_b,'sha256'),'hex');
  pin_a text := encode(extensions.gen_random_bytes(32),'hex');
  pin_b text := encode(extensions.gen_random_bytes(32),'hex');
  sealed text := 'v1.'||repeat('a',16)||'.'||repeat('a',22)||'.'||repeat('a',48);
  client_data jsonb := '{"name":"Cliente sintético comercial","phone":"(11) 99903-8155","cpf":"01234567890"}';
  device jsonb := '{"kind":"Notebook","model":"Teste sintético"}';
  intake jsonb := '{"problem":"Atendimento sintético de teste"}';
  items jsonb := '[{"kind":"servico","description":"Serviço fictício","quantity":2,"unit_cents":1000}]';
  terms int;
  terms_after int;
  order_a uuid;
  order_b uuid;
  quote_a uuid;
  quote_b uuid;
  quote_refused uuid;
  old_quote public.quotes%rowtype;
  a public.service_orders%rowtype;
  policy private.storage_policies%rowtype;
  session_a text;
  session_b text;
  decision text;
  refusal text;
  pin_version_a uuid;
  protocol uuid;
  submission uuid := gen_random_uuid();
  sample_days int;
  response jsonb;
begin
  perform set_config('plpgsql.check_asserts','on',true);
  perform set_config('lock_timeout','1500ms',true);
  select id into strict actor from public.administrators where active order by created_at limit 1;
  begin
    -- RESTART transacional evita deixar os números de teste nas sequências existentes.
    alter sequence private.order_number restart with 8900000;
    alter sequence public.order_history_id_seq restart with 8900000;
    alter sequence public.service_terms_version_seq restart with 8900000;
    update private.tracking_gateway set secret_digest=extensions.digest(gateway,'sha256') where id;
    assert found, 'Gateway de desenvolvimento ausente';
    assert not has_table_privilege('authenticated','private.order_requests','SELECT');
    insert into private.commercial_settings default values on conflict do nothing;
    update private.commercial_settings set provider_name=null,provider_cpf=null,provider_address=null,
      active_storage_policy=null,storage_terms_id=null,quote_days=7 where id;
    perform set_config('request.jwt.claim.sub',actor::text,true);
    set local role authenticated;
    assert (public.mct_commercial_settings()->>'storageActive')::boolean=false;
    if not exists (select 1 from public.service_terms where contract_ready) then
      begin
        perform public.mct_issue_commercial_quote(gen_random_uuid(),null,items,0,'{}');
        raise exception 'Orçamento emitido sem termos' using errcode='P0098';
      exception when raise_exception then assert sqlerrm='Publique termos definitivos para emitir'; end;
    end if;
    begin
      perform public.mct_publish_commercial_terms('Termos fictícios', 'Texto fictício.',true,true);
      raise exception 'Publicação sem identificação foi aceita' using errcode='P0098';
    exception when raise_exception then assert sqlerrm='Confirme a aprovação e complete a identificação'; end;
    perform public.mct_save_commercial('identificacao','{"name":"Operador sintético","cpf":"01234567890","address":"Endereço fictício sem localização real"}');
    terms := public.mct_publish_commercial_terms('Termos fictícios','Texto sintético autorizado da fixture.',true,true);
    perform public.mct_save_commercial('ativar',jsonb_build_object('daily',250,'effective',today,'conditions','Política fictícia previamente informada','confirmed',true));
    order_a := (public.mct_open_order_with_pin(gen_random_uuid(),null,null,client_data,device,intake,
      digest_a,sealed,pin_a,true)->>'id')::uuid;
    order_b := (public.mct_open_order_with_pin(gen_random_uuid(),null,null,client_data,device,intake,
      digest_b,sealed,pin_b,true)->>'id')::uuid;
    perform public.mct_update_order_operations(order_a,'politica',jsonb_build_object('date',today,'reference','Acordo fictício','confirmed',true));
    perform public.mct_update_order_operations(order_a,'backup',jsonb_build_object('date',today,'status','parcial','notes','Arquivo fictício parcialmente acessível'));
    perform public.mct_update_order_operations(order_b,'backup','{"status":"impossivel","notes":"Impossibilidade técnica fictícia"}');
    assert public.mct_order_operations(order_a)->>'retentionDueOn' is null, 'Contagem antes da entrega';
    pin_version_a := (public.mct_tracking_admin(order_a)->>'pinVersion')::uuid;
    assert pin_version_a is not null;
    begin
      perform public.mct_issue_commercial_quote(order_a,null,items,0,'{}');
      raise exception 'Orçamento emitido antes do diagnóstico' using errcode='P0098';
    exception when raise_exception then assert sqlerrm='Ordem fora da etapa de orçamento'; end;
    perform public.mct_change_status(order_a,'em_diagnostico',null,null);
    begin
      perform public.mct_issue_commercial_quote(order_a,null,items,2001,'{}');
      raise exception 'Desconto maior que o total aceito' using errcode='P0098';
    exception when raise_exception then assert sqlerrm='Desconto acima do orçamento'; end;
    quote_a := public.mct_issue_commercial_quote(order_a,null,items || '[{"kind":"peca","description":"Peça fictícia","quantity":1,"unit_cents":500}]',
      250,'{"additional":300,"additionalDescription":"Despesa fictícia informada","methods":["pix","credito"],"installments":"2 vezes"}');
    assert (select total_cents=2550 and valid_until is null and discount_cents=250 and additional_cents=300
      and payment_methods=array['credito','pix']::text[] and installments='2 vezes' and payment_condition='Na conclusão do serviço'
      from public.quotes where id=quote_a);
    assert (select count(*) from public.quote_items where quote_id=quote_a)=2;
    begin
      perform public.mct_rotate_decision(order_a,false);
      raise exception 'Credencial emitida antes do recebimento' using errcode='P0098';
    exception when raise_exception then assert sqlerrm like 'Decisão indisponível%'; end;
    assert public.mct_record_quote_receipt(order_a,quote_a,today,'whatsapp','Recebimento fictício')=today+7;
    reset role;
    update public.quotes set issued_at=now()-interval '8 days',receipt_on=today-8,valid_until=today-1 where id=quote_a;
    set local role authenticated;
    begin
      perform public.mct_decide_quote(quote_a,'aprovado','telefone','Aprovação fictícia',now());
      raise exception 'Orçamento vencido foi aprovado' using errcode='P0098';
    exception when raise_exception then assert sqlerrm='Orçamento vencido'; end;
    quote_b := public.mct_issue_commercial_quote(order_a,null,items,0,'{"payment":"Condição fictícia acordada"}');
    assert public.mct_record_quote_receipt(order_a,quote_b,today,'email','Recebimento fictício')=today+7;
    decision := public.mct_rotate_decision(order_a,false);
    assert (public.mct_tracking_admin(order_a)->>'pinVersion')::uuid=pin_version_a, 'Nova versão alterou o PIN';
    select * into strict old_quote from public.quotes where id=quote_a;
    assert old_quote.receipt_on=today-8 and old_quote.valid_until=today-1;
    perform public.mct_change_status(order_b,'em_diagnostico',null,null);
    quote_refused := public.mct_issue_commercial_quote(order_b,null,items,0,'{}');
    assert public.mct_record_quote_receipt(order_b,quote_refused,today,'email','Recebimento fictício para recusa')=today+7;
    refusal := public.mct_rotate_decision(order_b,false);
    reset role;

    perform set_config('request.jwt.claim.sub','',true);
    set local role anon;
    assert not has_table_privilege('anon','public.service_orders','SELECT');
    session_a := public.mct_verify_tracking_pin(digest_a,pin_a,false,bucket,gateway)->>'session';
    session_b := public.mct_verify_tracking_pin(digest_b,pin_b,false,bucket,gateway)->>'session';
    assert session_a is not null and session_b is not null;
    assert public.mct_submit_portal_request(code_a,gateway,bucket,submission,'cancelamento',null) is null;
    assert not public.mct_decide_portal(session_b,decision,1,terms,'recusado',bucket,gateway), 'Credencial de outra OS aceitou a recusa';
    assert public.mct_decide_portal(session_b,refusal,1,terms,'recusado',bucket,gateway), 'Recusa com credencial independente falhou';
    assert public.mct_decide_portal(session_a,decision,2,terms,'aprovado',bucket,gateway), 'Credencial independente recusada';
    protocol := public.mct_submit_portal_request(session_a,gateway,bucket,submission,'arrependimento',null);
    assert protocol is not null;
    assert public.mct_submit_portal_request(session_a,gateway,bucket,submission,'arrependimento',null)=protocol;
    assert public.mct_submit_portal_request(session_a,gateway,bucket,gen_random_uuid(),'arrependimento',null)=protocol;
    response := public.mct_portal_snapshot(session_a,gateway);
    assert (response->'requests'->0->>'id')::uuid=protocol and response->'requests'->0->>'status'='recebida';
    assert response->'quote'->>'paymentCondition'='Condição fictícia acordada';
    assert response->'quote'->>'receiptOn'=today::text;
    assert jsonb_array_length(public.mct_portal_snapshot(session_b,gateway)->'requests')=0;
    assert response::text not like '%Acordo fictício%' and response::text not like '%Arquivo fictício parcialmente%';
    reset role;
    assert (select qa.decision='recusado' from public.quote_approvals qa where qa.quote_id=quote_refused);

    perform set_config('request.jwt.claim.sub',actor::text,true);
    set local role authenticated;
    begin
      perform public.mct_change_status(order_a,'em_manutencao',null,null);
      raise exception 'Manutenção iniciada com solicitação em aberto' using errcode='P0098';
    exception when raise_exception then assert sqlerrm='Há solicitação de cancelamento em atendimento'; end;
    perform public.mct_update_order_operations(order_a,'resposta',jsonb_build_object('request',protocol,'status','concluida','notes','Contato fictício registrado'));
    perform public.mct_change_status(order_a,'em_manutencao',null,null);
    perform public.mct_change_status(order_a,'em_testes_finais',null,null);
    perform public.mct_change_status(order_a,'pronto_para_retirada',null,null);
    assert public.mct_order_operations(order_a)->>'pickup' is null, 'Prazo iniciado antes de comunicar';
    perform public.mct_update_order_operations(order_a,'retirada',jsonb_build_object('date',today,'channel','whatsapp','reference','Aviso fictício','confirmed',true));
    assert public.mct_order_operations(order_a)->'pickup'->>'deadline'=(today+60)::text;
    perform public.mct_update_order_operations(order_a,'prorrogar',jsonb_build_object('date',today+65,'reference','Prorrogação fictícia'));
    assert public.mct_order_operations(order_a)->'pickup'->>'deadline'=(today+65)::text;
    terms_after := public.mct_publish_commercial_terms('Novos termos fictícios','Revisão sintética.',true,false);
    assert terms_after>terms and (select terms_id from public.quotes where id=quote_b)=(select id from public.service_terms where version=terms);
    perform public.mct_change_status(order_b,'cancelado',null,null);
    perform public.mct_update_order_operations(order_b,'retirada',jsonb_build_object('date',today,'channel','email','reference','Aviso sem política','confirmed',true));
    assert public.mct_order_operations(order_b)->'pickup'->>'estimatedCents' is null;
    assert (public.mct_order_queue('retirada','', '',null,null,false,0,20)->>'count')::int >=2;
    reset role;
    select * into strict a from public.service_orders where id=order_a;
    select * into strict policy from private.storage_policies where id=a.storage_policy_id;
    foreach sample_days in array array[10,15,16,20,30,60,75] loop
      response := private.storage_estimate(a,policy,today+sample_days);
      assert (response->>'estimatedCents')::int = greatest(0,least(sample_days,60)-15)*250,'Estimativa divergente';
    end loop;
    a.returned_on := today+20;
    assert (private.storage_estimate(a,policy,today+40)->>'estimatedCents')::int=1250, 'Cobrança continuou após devolução';
    a.storage_review := 'suspensa';
    assert private.storage_estimate(a,policy,today+40)->>'estimatedCents' is null, 'Suspensão ignorada';
    set local role authenticated;
    perform public.mct_update_order_operations(order_a,'devolucao',jsonb_build_object('date',today,'reference','Retirada fictícia'));
    assert public.mct_order_operations(order_a)->>'retentionDueOn'=(today+30)::text;
    assert public.mct_order_operations(order_a)->>'warrantyReference'=(today+90)::text;
    perform public.mct_update_order_operations(order_a,'retencao',jsonb_build_object('date',today+35,'notes','Exceção fictícia documentada'));
    assert public.mct_order_operations(order_a)->>'retentionDueOn'=(today+35)::text;
    perform public.mct_update_order_operations(order_a,'backup',jsonb_build_object('date',today,'status','excluido','notes','Exclusão fictícia confirmada'));
    assert (select backup_disposed_on=today from public.service_orders where id=order_a);
    reset role;
    raise sqlstate 'P0099';
  exception when sqlstate 'P0099' then null;
  end;
  reset role;
  assert not exists(select 1 from public.service_orders where id=order_a or id=order_b);
  assert not private.valid_gateway(gateway);
end
$operations$;
