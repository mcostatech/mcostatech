import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

test("portal: sessões isoladas, aprovação vinculada à versão e dados autorizados", async () => {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  try {
    const actor = "20000000-0000-0000-0000-000000000001";
    const gateway = "2b".repeat(32);
    const bucket = "3c".repeat(32);
    const otherBucket = "4d".repeat(32);
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated;
      alter default privileges in schema public grant update on sequences to anon, authenticated;
    `);
    const migrations = new URL("../supabase/migrations/", import.meta.url);
    // Esta regressão cobre a versão original do portal, antes da verificação adicional.
    for (const file of (await readdir(migrations)).filter((name) => /^20261217000[1-6]_.*\.sql$/.test(name)).sort()) {
      await db.exec(await readFile(new URL(file, migrations), "utf8"));
    }
    await db.query("insert into auth.users values ($1)", [actor]);
    await db.query("insert into public.administrators (id,name) values ($1,'Administrador sintético')", [actor]);
    await db.query("insert into private.tracking_gateway(secret_digest) values (extensions.digest($1,'sha256'))", [gateway]);

    async function value(sql, args = []) {
      return (await db.query(sql, args)).rows[0]?.value;
    }
    async function as(role) {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [role === "anon" ? "" : actor]);
      await db.exec(role === "anon" ? "set role anon" : "set role authenticated");
    }

    for (const role of ["anon", "authenticated"]) {
      for (const sequence of ["private.order_number", "public.order_history_id_seq", "public.service_terms_version_seq"]) {
        assert.equal(await value("select has_sequence_privilege($1, $2, 'SELECT, USAGE, UPDATE') value", [role, sequence]), false);
      }
      assert.equal(await value("select has_function_privilege($1, 'private.set_updated_at()', 'execute') value", [role]), false);
    }
    assert.deepEqual((await db.query(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname like 'mct_%'
        and has_function_privilege('anon', p.oid, 'execute')
      order by p.proname
    `)).rows.map(({ proname }) => proname), [
      "mct_decide_portal", "mct_limit_auth", "mct_open_tracking", "mct_portal_snapshot", "mct_public_notices",
    ]);

    await as("authenticated");
    const customer = await value("insert into public.customers(name,phone,email) values ('NOME-PRIVADO','00000000','test@example.invalid') returning id value");
    const machine = await value("insert into public.equipment(customer_id,kind,brand,model,serial_number,technical_specs) values ($1,'Computador','Marca sintética','Modelo sintético','IDENTIFICADOR-XY12','RAM sintética') returning id value", [customer]);
    const order = await value("select public.mct_create_order($1,$2,'PROBLEMA-INTERNO',null,null) value", [customer, machine]);
    const other = await value("select public.mct_create_order($1,$2,'Outra ordem',null,null) value", [customer, machine]);
    for (const id of [order, other]) await db.query("select public.mct_change_status($1,'em_diagnostico',null,null)", [id]);
    await db.query("select public.mct_update_order($1,'DIAGNÓSTICO-INTERNO','TESTE-INTERNO','NOTA-INTERNA',null,null)", [order]);
    await db.query("select public.mct_update_exposure($1,'Problema autorizado','Diagnóstico público','Acessório autorizado',true,true,null,null)", [order]);
    await value("select public.mct_publish_terms('Termos sintéticos', 'Texto fictício de teste.') value");
    const terms = await value("select id value from public.service_terms where version=1");
    await assert.rejects(db.query("update public.service_terms set body = 'Mudança indevida' where id=$1", [terms]), { code: "42501" });
    const items = JSON.stringify([{ kind: "servico", description: "Serviço fictício", quantity: 3, unit_cents: 2500 }]);
    await assert.rejects(db.query("select public.mct_create_quote($1,null,null,$2)", [order, items]), { code: "42501" });
    for (const id of [order, other]) {
      await value("select public.mct_issue_quote($1,null,null,$2,500,$3) value", [id, items, terms]);
    }
    const codeA = await value("select public.mct_rotate_tracking($1,null) value", [order]);
    const codeB = await value("select public.mct_rotate_tracking($1,null) value", [other]);
    const decideA = await value("select public.mct_rotate_decision($1,false) value", [order]);
    const decideB = await value("select public.mct_rotate_decision($1,false) value", [other]);
    assert.match(decideA, /^[a-f0-9]{36}$/);
    assert.notEqual(decideA, codeA);
    await db.exec(`
      insert into public.announcements(title,description,starts_on,ends_on,active,placement)
      values ('Vigente fictício','Teste',current_date-1,current_date+1,true,'ordem'),
        ('Expirado fictício','Teste',current_date-10,current_date-5,true,'ordem'),
        ('Inativo fictício','Teste',current_date-1,current_date+1,false,'rastreamento');
    `);
    const preview = await value("select public.mct_preview_order($1) value", [order]);

    await as("anon");
    await assert.rejects(db.query("select * from public.service_terms"), { code: "42501" });
    await assert.rejects(db.query("select public.mct_preview_order($1)", [order]), { code: "42501" });
    assert.equal(await value("select public.mct_limit_auth($1,$2) value", [bucket, "0".repeat(64)]), false);
    assert.equal(await value("select public.mct_limit_auth($1,$2) value", [bucket, gateway]), true);
    const open = (code) => value("select public.mct_open_tracking($1,$2,$3) value", [code,bucket,gateway]);
    const snapshot = (session) => value("select public.mct_portal_snapshot($1,$2) value", [session,gateway]);
    const decide = (session, code, version = 1, termsVersion = 1, decision = "aprovado", origin = bucket) =>
      value("select public.mct_decide_portal($1,$2,$3,$4,$5,$6,$7) value", [session,code,version,termsVersion,decision,origin,gateway]);
    assert.equal(await open(decideA), null);
    const session = await open(codeA);
    const sessionB = await open(codeB);
    assert.notEqual(session, codeA);
    assert.equal(await snapshot(codeA), null);
    assert.deepEqual(await snapshot(session), preview);
    assert.equal(preview.problem, "Problema autorizado");
    assert.equal(preview.diagnosis, "Diagnóstico público");
    assert.equal(preview.equipment.serialHint, "••••XY12");
    assert.equal(preview.quote.totalCents, 7000);
    assert.equal(preview.quote.terms.version, 1);
    assert.deepEqual(preview.notices.map(({ title }) => title), ["Vigente fictício"]);
    assert.equal((await snapshot(sessionB)).problem, null);
    assert.doesNotMatch(JSON.stringify(preview), /NOME-PRIVADO|example@|IDENTIFICADOR|PROBLEMA-INTERNO|DIAGNÓSTICO-INTERNO|NOTA-INTERNA/);

    assert.equal(await decide(session, codeA), false);
    assert.equal(await decide(sessionB, decideA), false);
    assert.equal(await decide(session, decideA, 1, 2), false);
    assert.equal(await decide(session, decideA), true);
    assert.equal(await decide(session, decideA), false);
    assert.equal(await decide(sessionB, decideB, 1, 1, "recusado"), true);

    await as("authenticated");
    const audited = await value(`select to_jsonb(a) value from public.quote_approvals a
      join public.quotes q on q.id=a.quote_id where q.order_id=$1`, [order]);
    assert.equal(audited.origin, "cliente");
    assert.equal(audited.quote_version, 1);
    assert.equal(audited.authorized_cents, 7000);
    assert.equal(audited.terms_id, terms);
    assert.equal(await value("select status value from public.service_orders where id=$1", [other]), "orcamento_recusado");

    await value("select public.mct_issue_quote($1,'Revisão fictícia',null,$2,0,$3) value", [order,items,terms]);
    const revised = await value("select public.mct_rotate_decision($1,false) value", [order]);
    await as("anon");
    assert.equal(await decide(session, revised, 1, 1, "aprovado", otherBucket), false);
    assert.equal(await decide(session, decideA, 2, 1, "aprovado", otherBucket), false);
    await db.exec("reset role");
    await db.query("update private.approval_credentials set expires_at=now()-interval '1 second' where code_digest=extensions.digest($1,'sha256')", [revised]);
    await as("anon");
    assert.equal(await decide(session, revised, 2, 1, "aprovado", otherBucket), false);

    await as("authenticated");
    await db.query("select public.mct_rotate_tracking($1,null,true)", [order]);
    await as("anon");
    assert.equal(await snapshot(session), null);
    assert.equal(await open(codeA), null);
    await db.exec("reset role");
    await db.query("update private.tracking_sessions set expires_at=now()-interval '1 second' where secret_digest=extensions.digest($1,'sha256')", [sessionB]);
    await as("anon");
    assert.equal(await snapshot(sessionB), null);
  } finally {
    await db.close();
  }
});
