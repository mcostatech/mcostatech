import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const admin = "10000000-0000-0000-0000-000000000001";
const ordinary = "10000000-0000-0000-0000-000000000002";
const inactive = "10000000-0000-0000-0000-000000000003";
const gateway = "4f".repeat(32);
const bucket = "ab".repeat(32);
const items = JSON.stringify([
  { kind: "servico", description: "Serviço sintético", quantity: 3, unit_cents: 1999 },
  { kind: "peca", description: "Peça sintética", quantity: 2, unit_cents: 1515 },
]);

test("migrations, RLS, fluxo de orçamento, histórico e rastreamento", async () => {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  try {
    // Emula somente os papéis e a identidade que o Supabase fornece ao PostgreSQL.
    await db.exec(`
      create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated;
    `);
    for (const migration of ["202612170001_operacao.sql", "202612170002_fluxo.sql"]) {
      await db.exec(await readFile(new URL("../supabase/migrations/" + migration, import.meta.url), "utf8"));
    }
    for (const id of [admin, ordinary, inactive]) {
      await db.query("insert into auth.users (id) values ($1)", [id]);
    }
    await db.query("insert into public.administrators (id, name, active) values ($1, 'Admin sintético', true), ($2, 'Inativo sintético', false)", [admin, inactive]);
    await db.query("insert into private.tracking_gateway (secret_digest) values (extensions.digest($1, 'sha256'))", [gateway]);

    async function identity(role, id = "") {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
      await db.exec(role === "anon" ? "set role anon" : "set role authenticated");
    }

    async function value(sql, parameters = []) {
      const result = await db.query(sql, parameters);
      return result.rows[0]?.value;
    }

    await identity("anon");
    await assert.rejects(db.query("select * from public.customers"), { code: "42501" });
    await assert.rejects(db.query("select * from private.tracking_credentials"), { code: "42501" });
    assert.equal(await value("select public.mct_track($1, $2, $3) value", ["a".repeat(36), bucket, "0".repeat(64)]), null);

    for (const id of [ordinary, inactive]) {
      await identity("authenticated", id);
      assert.equal(await value("select public.mct_is_admin() value"), false);
      assert.equal((await db.query("select * from public.customers")).rows.length, 0);
      await assert.rejects(db.query("insert into public.customers (name, phone) values ('Sintético', '00000000')"), { code: "42501" });
      await assert.rejects(db.query("insert into public.administrators (id, name) values ($1, 'Invasor sintético')", [id]), { code: "42501" });
      await assert.rejects(db.query("select public.mct_create_order(null, null, 'x', null, null)"), { code: "42501" });
    }

    await identity("authenticated", admin);
    assert.equal(await value("select public.mct_is_admin() value"), true);
    const customer = await value("insert into public.customers (name, phone, email) values ('Cliente sintético', '00000000', 'example@example.invalid') returning id value");
    const other = await value("insert into public.customers (name, phone) values ('Outro sintético', '00000000') returning id value");
    const equipment = await value("insert into public.equipment (customer_id, kind, brand, serial_number) values ($1, 'Notebook', 'Modelo sintético', 'SERIAL-PRIVADO') returning id value", [customer]);
    await assert.rejects(db.query("select public.mct_create_order($1, $2, 'Problema', null, null)", [other, equipment]), { code: "23503" });
    const order = await value("select public.mct_create_order($1, $2, 'Problema sintético', 'Estado sintético', 'Cabo sintético') value", [customer, equipment]);
    assert.match(await value("select order_number value from public.service_orders where id = $1", [order]), /^OS-\d{4}-\d{5,}$/);
    await assert.rejects(db.query("update public.service_orders set status = 'em_manutencao' where id = $1", [order]), { code: "42501" });
    await assert.rejects(db.query("select public.mct_change_status($1, 'em_manutencao', null, null)", [order]), /Transição indisponível/);
    await db.query("select public.mct_change_status($1, 'em_diagnostico', 'Diagnóstico em andamento', null)", [order]);
    await assert.rejects(db.query("select public.mct_create_quote($1, null, null, '[]')", [order]));
    await assert.rejects(db.query("select public.mct_create_quote($1, null, null, $2)", [order, JSON.stringify([{ kind: "servico", description: "x", quantity: 1, unit_cents: -1 }])]));
    const first = await value("select public.mct_create_quote($1, 'Orçamento sintético', null, $2) value", [order, items]);
    assert.equal(Number(await value("select total_cents value from public.quotes where id = $1", [first])), 9027);
    await assert.rejects(db.query("select public.mct_change_status($1, 'em_manutencao', null, null)", [order]));
    await db.query("select public.mct_decide_quote($1, 'aprovado', 'whatsapp', 'referência sintética', now())", [first]);
    await db.query("select public.mct_change_status($1, 'em_manutencao', null, null)", [order]);
    const second = await value("select public.mct_create_quote($1, 'Revisão', null, $2) value", [order, items]);
    assert.notEqual(first, second);
    await assert.rejects(db.query("select public.mct_decide_quote($1, 'aprovado', 'whatsapp', 'referência sintética', now())", [first]));
    await assert.rejects(db.query("select public.mct_change_status($1, 'em_manutencao', null, null)", [order]));
    await db.query("select public.mct_decide_quote($1, 'aprovado', 'email', 'referência sintética', now())", [second]);
    assert.equal(Number(await value("select count(*) value from public.quote_approvals")), 2);
    await db.query("select public.mct_update_order($1, 'DIAGNÓSTICO-PRIVADO', 'Teste interno', 'NOTA-PRIVADA', null, 'Atualização pública')", [order]);

    const code = await value("select public.mct_rotate_tracking($1, null) value", [order]);
    assert.match(code, /^[a-f0-9]{36}$/);
    await identity("anon");
    const publicData = await value("select public.mct_track($1, $2, $3) value", [code, bucket, gateway]);
    assert.deepEqual(Object.keys(publicData).sort(), ["equipment", "expectedDate", "message", "number", "receivedAt", "status", "timeline"]);
    assert.equal(publicData.message, "Atualização pública");
    assert.doesNotMatch(JSON.stringify(publicData), /PRIVAD|example@|Cliente sintético|referência sintética/);
    assert.equal(await value("select public.mct_track('inválido', $1, $2) value", [bucket, gateway]), null);

    await identity("authenticated", admin);
    const replacement = await value("select public.mct_rotate_tracking($1, null) value", [order]);
    assert.notEqual(replacement, code);
    await identity("anon");
    assert.equal(await value("select public.mct_track($1, $2, $3) value", [code, bucket, gateway]), null);
    for (let i = 0; i < 9; i++) {
      assert.notEqual(await value("select public.mct_track($1, $2, $3) value", [replacement, bucket, gateway]), null);
    }
    assert.equal(await value("select public.mct_track($1, $2, $3) value", [replacement, bucket, gateway]), null);
    await identity("authenticated", admin);
    await db.query("select public.mct_rotate_tracking($1, null, true)", [order]);
    await identity("anon");
    assert.equal(await value("select public.mct_track($1, $2, $3) value", [replacement, "cd".repeat(32), gateway]), null);
  } finally {
    await db.close();
  }
});
