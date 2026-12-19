import assert from "node:assert/strict";
import { test } from "node:test";
import { addBusinessDays } from "../src/lib/calendar.ts";
import { commercialDate } from "../src/lib/commercial.ts";
import { brlCents } from "../src/lib/forms.ts";
import { conversion } from "../src/lib/analytics.ts";
import { whatsappUrl, contact, orderShareMessage, orderWhatsApp } from "../src/lib/contact.ts";
import { normalizeCpf, normalizePhone, trackingCode, trackingPin } from "../src/lib/customer.ts";
import { trackingSteps } from "../src/lib/tracking-flow.ts";
import { joinEquipmentSpecs, splitEquipmentSpecs } from "../src/lib/equipment-specs.ts";
import { incompatibleDatabase, operationError, unpublishedTerms } from "../src/lib/supabase/operation-error.ts";

test("falhas operacionais traduzem causas conhecidas e omitem detalhes do banco", () => {
  const fallback = "Não foi possível concluir a operação.";
  assert.equal(operationError({ code: "PGRST202", message: "RPC interna ausente" }, fallback), incompatibleDatabase);
  assert.equal(operationError({ code: "P0001", message: "Publique termos definitivos para emitir" }, fallback), unpublishedTerms);
  assert.match(operationError({ code: "PGRST003", message: "Timeout interno" }, fallback), /falha temporária/);
  assert.equal(operationError({ code: "P0001", message: "Detalhe privado de uma falha inesperada" }, fallback), fallback);
});

test("especificações manuais preservam campos, texto anterior e valores repetidos", () => {
  const legacy = "Módulo antigo instalado\r\nMemória RAM: 16 GB\r\nMemória RAM: referência original\r\nPlaca de vídeo: GPU fictícia";
  const { values, other } = splitEquipmentSpecs(legacy);
  assert.deepEqual(values, { ram: "16 GB", graphics: "GPU fictícia" });
  assert.equal(other, "Módulo antigo instalado\nMemória RAM: referência original");
  assert.deepEqual(splitEquipmentSpecs(joinEquipmentSpecs(values, other)), { values, other });
  assert.equal(splitEquipmentSpecs("Processador: " + "x".repeat(121)).other.length, 134);
});

test("links internacionais e mensagens específicas", () => {
  assert.equal(contact.whatsapp, "5551997783444");
  assert.equal(whatsappUrl("51997783444", "geral"), null);
  const messages = ["geral", "computador", "notebook", "formatacao", "limpeza", "backup", "instalacao", "empresa"]
    .map((topic) => new URL(whatsappUrl(contact.whatsapp, topic)));
  assert.equal(new Set(messages.map((url) => url.searchParams.get("text"))).size, 8);
  assert(messages.every((url) => url.hostname === "wa.me" && url.pathname === "/5551997783444"));
});

test("eventos usam somente parâmetros enumerados", () => {
  assert.equal(conversion("campo_privado", "inicio", "backup"), null);
  assert.deepEqual(conversion("click_tracking", "rodape", "teste@example.invalid"), {
    event: "click_tracking", parameters: { section: "rodape" },
  });
});

test("valores monetários inteiros e dias úteis sem expediente presumido", () => {
  assert.equal(brlCents("19,90"), 1990);
  assert.equal(brlCents("0.03"), 3);
  assert.throws(() => brlCents("-1"));
  assert.throws(() => brlCents("10,003"));
  const work = [1, 2, 3, 4, 5];
  assert.equal(addBusinessDays("2026-12-18", 1, work, []), "2026-12-21");
  assert.equal(addBusinessDays("2026-12-18", 2, work, [
    { starts_on: "2026-12-21", ends_on: "2026-12-22", active: true },
  ]), "2026-12-24");
  assert.equal(addBusinessDays("2026-12-18", 2, [], []), null);
  assert.equal(addBusinessDays("2026-02-30", 2, work, []), null);
});

test("data comercial usa São Paulo nas viradas de mês e de ano", () => {
  assert.equal(commercialDate(new Date("2027-01-01T02:59:59Z")), "2026-12-31");
  assert.equal(commercialDate(new Date("2027-01-01T03:00:00Z")), "2027-01-01");
  assert.equal(commercialDate(new Date("2028-03-01T02:00:00Z")), "2028-02-29");
});

test("linha do tempo não presume avanço em alternativa", () => {
  const steps = trackingSteps({
    status: "orcamento_recusado",
    timeline: [{ status: "aguardando_aprovacao", date: "2026-12-01T00:00:00Z", message: null }],
  });
  assert.equal(steps.find((step) => step.status === "em_manutencao").state, "upcoming");
  assert.equal(steps.find((step) => step.status === "aguardando_aprovacao").state, "recorded");
  assert.equal(steps.find((step) => step.isCurrent).description, "Orçamento recusado");
});

test("linha do tempo usa transições reais e reabre etapas em caso de retrabalho", () => {
  const date = (day) => "2026-12-" + day + "T14:00:00Z";
  const timeline = [
    { status: "recebido", date: date("11") },
    { status: "em_diagnostico", date: date("12") },
    { status: "em_diagnostico", date: date("13"), message: "Diagnóstico em andamento" },
    { status: "aguardando_aprovacao", date: date("14") },
    { status: "orcamento_aprovado", date: date("15") },
    { status: "em_manutencao", date: date("16") },
    { status: "em_testes_finais", date: date("17") },
    { status: "em_manutencao", date: date("18") },
    { status: "aguardando_pecas", date: date("19") },
  ];
  const steps = trackingSteps({ status: "aguardando_pecas", timeline });
  const diagnosis = steps.find(({ status }) => status === "em_diagnostico");
  assert.equal(diagnosis.state, "recorded");
  assert.equal(diagnosis.date, date("14"));
  const active = steps.filter(({ isCurrent }) => isCurrent);
  assert.equal(active.length, 1);
  assert.equal(active[0].state, "waiting");
  assert.equal(active[0].description, "Aguardando peças");
  assert.equal(steps.find(({ status }) => status === "em_testes_finais").state, "upcoming");

  const cancelled = trackingSteps({ status: "cancelado", timeline: [...timeline, { status: "cancelado", date: date("20") }] });
  assert.equal(cancelled.find(({ isCurrent }) => isCurrent).description, "Atendimento cancelado");
  assert.equal(cancelled.find(({ status }) => status === "pronto_para_retirada").description, "");
});

test("normalização de cadastro e verificação preserva zeros à esquerda", () => {
  assert.equal(normalizePhone("+55 (11) 99903-8155"), "5511999038155");
  assert.equal(normalizePhone("(11) 99903-8155"), "5511999038155");
  assert.equal(normalizePhone("99903-8155"), null);
  assert.equal(normalizePhone("a11999038155"), null);
  assert.equal(normalizeCpf("012.345.678-90"), "01234567890");
  assert.equal(normalizeCpf("012.345.678-91"), null);
  assert.equal(normalizeCpf("000.000.000-00"), null);
  assert.equal(trackingPin("00381550"), "00381550");
  for (const value of ["", "038155", "0038155", "003815500", " 00381550", "03A15500", "038-1550"]) assert.equal(trackingPin(value), null);
  assert.equal(trackingCode(" ABABAB-" + "ab".repeat(15) + " "), "ab".repeat(18));
  assert.equal(trackingCode("038155"), null);
});

test("mensagem de acompanhamento usa link sem incorporar o PIN", () => {
  const link = "https://exemplo.invalid/rastreamento/acesso#" + "ab".repeat(18);
  const message = orderShareMessage({ name: "Cliente Fictício", number: "OS-TESTE", equipment: "Notebook",
    received: "17/12/2026", phone: "5511999038155" }, link);
  const url = new URL(orderWhatsApp("5511999038155", message));
  assert.equal(url.pathname, "/5511999038155");
  assert.equal(url.searchParams.get("text"), message);
  assert(message.includes(link));
  assert.match(message, /PIN de oito dígitos fornecido separadamente/);
  assert(!message.includes("5511999038155"));
});
