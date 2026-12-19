-- Execute somente no projeto de desenvolvimento. A subtransação desfaz as fixtures.
do $refinamento$
declare
  actor uuid;
  fixture_user uuid := gen_random_uuid();
  request_id uuid := gen_random_uuid();
  id_a uuid;
  id_b uuid;
  id_c uuid;
  owner_a uuid;
  machine_a uuid;
  machine_c uuid;
  code_a text := encode(extensions.gen_random_bytes(18), 'hex');
  code_b text := encode(extensions.gen_random_bytes(18), 'hex');
  code_c text := encode(extensions.gen_random_bytes(18), 'hex');
  gateway text := encode(extensions.gen_random_bytes(32), 'hex');
  origin_a text := encode(extensions.gen_random_bytes(32), 'hex');
  origin_b text := encode(extensions.gen_random_bytes(32), 'hex');
  digest_a text := encode(extensions.digest(code_a, 'sha256'), 'hex');
  digest_b text := encode(extensions.digest(code_b, 'sha256'), 'hex');
  digest_c text := encode(extensions.digest(code_c, 'sha256'), 'hex');
  pin_a text := encode(extensions.gen_random_bytes(32),'hex');
  pin_b text := encode(extensions.gen_random_bytes(32),'hex');
  pin_c text := encode(extensions.gen_random_bytes(32),'hex');
  new_pin text := encode(extensions.gen_random_bytes(32),'hex');
  old_version uuid;
  old_session text := encode(extensions.gen_random_bytes(18),'hex');
  sealed text := 'v1.' || repeat('a', 16) || '.' || repeat('a', 22) || '.' || repeat('a', 48);
  new_customer jsonb := '{"name":"Cliente fictício de teste","phone":"(11) 99903-8155","cpf":"01234567890"}';
  new_machine jsonb := '{"kind":"Notebook","brand":"Marca fictícia","model":"Modelo fictício","technical_specs":"RAM fictícia"}';
  intake jsonb := '{"problem":"Dados internos fictícios","damage":"Avaria fictícia","accessories":"Carregador fictício","received_on":"2026-12-17"}';
  response jsonb;
  snapshot jsonb;
  short_session text;
  long_session text;
  blocked_before timestamptz;
  terms_id uuid;
  terms_version int;
  decision_code text;
  commercial_quote uuid;
begin
  perform set_config('plpgsql.check_asserts', 'on', true);
  perform set_config('lock_timeout', '1500ms', true);
  select id into strict actor from public.administrators where active order by created_at limit 1;
  begin
    -- Reinicia somente dentro da subtransação para preservar as sequências após o teste.
    alter sequence private.order_number restart with 8800000;
    alter sequence public.order_history_id_seq restart with 8800000;
    alter sequence public.service_terms_version_seq restart with 8800000;
    update private.tracking_gateway set secret_digest = extensions.digest(gateway, 'sha256') where id;
    assert found, 'credencial técnica de desenvolvimento ausente';
    assert not has_function_privilege('anon', 'public.mct_open_tracking(text,text,text)', 'execute'), 'acesso antigo continua permitido';
    assert to_regprocedure('public.mct_verify_tracking(text,text,boolean,text,text)') is null, 'RPC antiga permanece disponível';
    assert not has_function_privilege('anon','public.mct_reset_tracking_pin(uuid,text,text,uuid)','execute');
    assert not has_table_privilege('anon','public.customers','SELECT'), 'acesso direto ao cliente';
    assert not has_table_privilege('authenticated','private.tracking_attempts','SELECT'), 'contador visível';
    assert not has_function_privilege('authenticated', 'public.mct_rotate_tracking(uuid,timestamptz,boolean)', 'execute'), 'rotação antiga permitida';

    insert into auth.users(id) values (fixture_user);
    perform set_config('request.jwt.claim.sub', fixture_user::text, true);
    set local role authenticated;
    assert not public.mct_is_admin(), 'usuário sem perfil recebeu autorização administrativa';
    assert not exists(select from public.service_orders), 'usuário sem perfil encontrou ordens';
    reset role;
    insert into public.administrators(id,name,active) values (fixture_user,'Perfil inativo fictício',false);
    set local role authenticated;
    assert not public.mct_is_admin(), 'perfil inativo recebeu autorização administrativa';
    assert not exists(select from public.service_orders), 'perfil inativo encontrou ordens';
    reset role;

    perform set_config('request.jwt.claim.sub', actor::text, true);
    set local role authenticated;
    id_a := (public.mct_open_order_with_pin(request_id,null,null,new_customer,new_machine,intake,digest_a,sealed,pin_a,true)->>'id')::uuid;
    select customer_id,equipment_id into strict owner_a,machine_a from public.service_orders where id=id_a;
    assert public.mct_open_order_with_pin(request_id,null,null,new_customer,new_machine,intake,digest_b,sealed,pin_b,true)=jsonb_build_object('id',id_a,'pinIssued',false),
      'a repetição da mesma abertura duplicou a ordem';
    assert exists(select from public.order_history where order_id=id_a and next_status='recebido'), 'histórico inicial ausente';
    assert exists(select from public.service_orders where id=id_a and intake_damage='Avaria fictícia'
      and status='recebido' and (received_at at time zone 'America/Sao_Paulo')::date='2026-12-17'), 'recebimento incompleto';
    id_b := (public.mct_open_order_with_pin(gen_random_uuid(),owner_a,machine_a,null,null,intake,digest_b,sealed,pin_b,false)->>'id')::uuid;
    id_c := (public.mct_open_order_with_pin(gen_random_uuid(),owner_a,null,null,new_machine,intake,digest_c,sealed,pin_c,false)->>'id')::uuid;
    select equipment_id into strict machine_c from public.service_orders where id=id_c;
    assert id_a<>id_b and id_b<>id_c and machine_a<>machine_c, 'combinações de cadastro inconsistentes';
    assert (public.mct_find_order_customers('012.345.678-90')->0->>'id')=owner_a::text, 'pesquisa por CPF falhou';
    assert exists(select from jsonb_array_elements(public.mct_find_order_customers('+55 (11) 99903-8155')) as c
      where c->>'id'=owner_a::text and c->>'phoneHint' like '%8155'), 'pesquisa por telefone falhou';
    begin
      perform public.mct_open_order_with_pin(gen_random_uuid(),null,null,new_customer,new_machine,intake,digest_a,sealed,pin_a,false);
      raise exception 'duplicidade sem confirmação permitida';
    exception when raise_exception then
      if sqlerrm <> 'possible_customer_duplicate' then raise; end if;
    end;
    begin
      perform public.mct_open_order_with_pin(gen_random_uuid(),null,machine_a,
        new_customer || '{"name":"Cadastro que deve ser revertido"}',null,intake,digest_a,sealed,pin_a,true);
      raise exception 'equipamento de outro cliente aceito';
    exception when foreign_key_violation then null;
    end;
    assert not exists(select from public.customers where name='Cadastro que deve ser revertido'), 'cadastro parcial permaneceu';

    perform public.mct_change_status(id_a,'em_diagnostico',null,null);
    if to_regprocedure('public.mct_issue_commercial_quote(uuid,text,jsonb,bigint,jsonb)') is null then
      terms_version := public.mct_publish_terms('Termos fictícios', 'Texto fictício de teste.');
      select id into strict terms_id from public.service_terms where version=terms_version;
      perform public.mct_issue_quote(id_a,null,null,'[{"kind":"servico","description":"Serviço fictício","quantity":1,"unit_cents":1000}]',0,terms_id);
    else
      -- O documento fictício do prestador deve ser distinto do CPF usado na verificação do cliente.
      perform public.mct_save_commercial('identificacao','{"name":"Operador fictício","cpf":"12345678909","address":"Endereço exclusivamente fictício"}');
      terms_version := public.mct_publish_commercial_terms('Termos fictícios','Texto fictício de teste.',true,false);
      commercial_quote := public.mct_issue_commercial_quote(id_a,null,
        '[{"kind":"servico","description":"Serviço fictício","quantity":1,"unit_cents":1000}]',0,'{}');
      perform public.mct_record_quote_receipt(id_a,commercial_quote,(now() at time zone 'America/Sao_Paulo')::date,'presencial','Recibo fictício');
    end if;
    decision_code := public.mct_rotate_decision(id_a,false);
    assert public.mct_tracking_admin(id_a)->>'sealed'=sealed, 'código mudou depois do status ou orçamento';
    reset role;
    update private.tracking_credentials set pin_digest=null,pin_version=null,sealed_code=null,expires_at=now()+interval '1 day' where order_id=id_c;
    insert into private.tracking_sessions(secret_digest,credential_id,expires_at,verified_at,remembered)
    select extensions.digest(old_session,'sha256'),t.id,now()+interval '1 day',now(),true
    from private.tracking_credentials t where t.order_id=id_c;
    set local role authenticated;
    assert not public.mct_preserve_tracking(id_c,digest_a,sealed), 'compatibilidade aceitou outro hash';
    assert public.mct_preserve_tracking(id_c,digest_c,sealed), 'compatibilidade não preservou o código original';
    assert public.mct_tracking_admin(id_c)->>'expiresAt' is null, 'código original confirmado permaneceu temporário';
    reset role;

    perform set_config('request.jwt.claim.sub', '', true);
    set local role anon;
    assert public.mct_portal_snapshot(code_a,gateway) is null, 'o código liberou dados antes da verificação';
    assert public.mct_portal_snapshot(old_session,gateway) is null, 'sessão do método antigo ainda funciona';
    assert public.mct_verify_tracking_pin(digest_c,pin_c,false,origin_a,gateway)->>'session' is null, 'ordem sem PIN ficou acessível';
    assert public.mct_verify_tracking_pin(digest_a,'',false,origin_a,gateway)->>'session' is null, 'campo vazio aceito';
    assert public.mct_verify_tracking_pin(digest_a,'1ab!66',false,origin_a,gateway)->>'session' is null, 'caracteres não numéricos aceitos';
    assert public.mct_verify_tracking_pin(repeat('a',64),pin_b,false,origin_a,gateway)->>'session' is null, 'código inválido aceito';
    short_session := public.mct_verify_tracking_pin(digest_a,pin_a,false,origin_a,gateway)->>'session';
    long_session := public.mct_verify_tracking_pin(digest_b,pin_b,true,origin_b,gateway)->>'session';
    assert short_session is not null and long_session is not null, 'dados corretos com zero à esquerda foram recusados';
    assert public.mct_resume_tracking(code_b,long_session,gateway) is true, 'dispositivo lembrado não retomou';
    assert public.mct_resume_tracking(code_a,long_session,gateway) is false, 'sessão lembrada aceitou outra ordem';
    assert public.mct_resume_tracking(code_a,short_session,gateway) is false, 'sessão curta tratada como lembrada';
    snapshot := public.mct_portal_snapshot(short_session,gateway);
    assert snapshot is not null and snapshot::text !~ '01234567890|5511999038155|Dados internos fictícios', 'projeção expôs dados de verificação';
    if commercial_quote is not null then
      assert position('Operador fictício' in snapshot->'quote'->'terms'->>'body')>0, 'termos comerciais perderam a identificação do prestador';
    end if;
    assert (public.mct_portal_snapshot(long_session,gateway)->>'number') <> (snapshot->>'number'), 'sessões retornaram a mesma ordem';
    assert not public.mct_decide_portal(short_session,code_a,1,terms_version,'aprovado',origin_a,gateway), 'rastreamento aprovou orçamento';
    assert public.mct_decide_portal(short_session,decision_code,1,terms_version,'aprovado',origin_a,gateway), 'decisão independente falhou';
    for i in 1..5 loop
      response := public.mct_verify_tracking_pin(digest_a,pin_b,false,origin_a,gateway);
      assert response->>'session' is null;
      assert (response->>'retryAfter')::int = case when i=5 then 900 else 0 end, 'contagem de cinco tentativas divergente';
    end loop;
    assert public.mct_verify_tracking_pin(digest_a,pin_a,false,origin_a,gateway)->>'session' is null, 'bloqueio foi ignorado';
    assert public.mct_verify_tracking_pin(digest_a,pin_a,false,origin_b,gateway)->>'session' is not null, 'bloqueio atingiu outra origem';
    reset role;
    select a.blocked_until into strict blocked_before from private.tracking_attempts a
      where a.bucket=encode(extensions.hmac(origin_a || digest_a, gateway, 'sha256'), 'hex');
    assert blocked_before > now(), 'bloqueio não persistiu';
    update private.tracking_attempts set blocked_until=now()-interval '1 second'
      where bucket=encode(extensions.hmac(origin_a || digest_a, gateway, 'sha256'), 'hex');
    update public.customers set cpf=null where id=owner_a;
    assert exists(select from private.tracking_sessions where secret_digest=extensions.digest(long_session,'sha256')
      and expires_at=verified_at+interval '24 hours'), 'validade estendida divergente';
    assert exists(select from private.tracking_sessions where secret_digest=extensions.digest(short_session,'sha256')
      and expires_at=verified_at+interval '30 minutes'), 'validade curta divergente';
    update private.tracking_sessions set expires_at=now()-interval '1 second'
      where secret_digest=extensions.digest(short_session,'sha256');
    set local role anon;
    assert public.mct_verify_tracking_pin(digest_b,pin_a,false,origin_a,gateway)->>'session' is null, 'PIN de outra ordem aceito';
    for i in 1..5 loop
      response := public.mct_verify_tracking_pin(digest_a,pin_b,false,origin_a,gateway);
      assert response->>'session' is null;
      assert (response->>'retryAfter')::int = case when i=5 then 1800 else 0 end, 'bloqueio progressivo divergente';
    end loop;
    assert public.mct_portal_snapshot(short_session,gateway) is null, 'sessão expirada continuou ativa';
    perform public.mct_close_tracking(long_session,gateway);
    assert public.mct_portal_snapshot(long_session,gateway) is null, 'encerramento não invalidou sessão';
    long_session := public.mct_verify_tracking_pin(digest_b,pin_b,true,origin_b,gateway)->>'session';
    assert long_session is not null, 'nova sessão lembrada indisponível';
    reset role;
    perform set_config('request.jwt.claim.sub', actor::text, true);
    set local role authenticated;
    old_version := (public.mct_tracking_admin(id_b)->>'pinVersion')::uuid;
    assert public.mct_reset_tracking_pin(id_c,digest_c,pin_c,null), 'PIN inicial da ordem legada falhou';
    assert public.mct_reset_tracking_pin(id_b,digest_b,new_pin,old_version), 'redefinição do PIN falhou';
    assert not public.mct_reset_tracking_pin(id_b,digest_b,pin_b,old_version), 'redefinição concorrente obsoleta foi aceita';
    assert public.mct_tracking_admin(id_b)->>'codeDigest'=digest_b, 'redefinição mudou o código permanente';
    reset role;
    set local role anon;
    assert public.mct_portal_snapshot(long_session,gateway) is null, 'redefinir PIN manteve a sessão anterior';
    assert public.mct_verify_tracking_pin(digest_b,pin_b,false,origin_b,gateway)->>'session' is null, 'PIN anterior continuou válido';
    assert public.mct_verify_tracking_pin(digest_c,pin_c,false,origin_b,gateway)->>'session' is not null, 'PIN inicial não liberou link legado';
    long_session := public.mct_verify_tracking_pin(digest_b,new_pin,false,origin_b,gateway)->>'session';
    assert long_session is not null, 'novo PIN não liberou o mesmo link';
    reset role;
    set local role authenticated;
    assert public.mct_block_tracking(id_b,'Incidente fictício'), 'bloqueio excepcional falhou';
    reset role;
    set local role anon;
    assert public.mct_portal_snapshot(long_session,gateway) is null, 'bloqueio excepcional manteve sessão';
    raise sqlstate 'MC001' using message='Fixtures validadas e revertidas';
  exception when sqlstate 'MC001' then null;
  end;
  assert not exists(select from public.service_orders where id=id_a), 'fixture permaneceu no banco';
  assert not exists(select from auth.users where id=fixture_user), 'usuário fictício permaneceu no banco';
  assert not private.valid_gateway(gateway), 'digest sintético permaneceu no banco';
end
$refinamento$;
