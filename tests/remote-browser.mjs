import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomInt, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { setTimeout as delay } from "node:timers/promises";
import { parseEnv } from "node:util";
import { chromium } from "playwright-core";
import { commercialDate } from "../src/lib/commercial.ts";

const project = "https://tjbzqqouyacoumukqdzl.supabase.co";
const pinOnly = process.argv.includes("--pin-only");
const env = parseEnv(await readFile(".env.local", "utf8"));
assert.equal(env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, ""), project, "Use somente o Supabase mcostatech-dev.");
assert.ok(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_"), "Chave publicável ausente.");
for (const key of ["MCOSTA_GATEWAY_SECRET", "MCOSTA_TRACKING_ENCRYPTION_KEY", "MCOSTA_TRACKING_PIN_SECRET"]) {
  assert.ok(/^[a-f0-9]{64}$/.test(env[key] ?? ""), "Credencial técnica local ausente.");
}

const seed = randomUUID().slice(0, 8);
const digits = "0" + String(randomInt(10000, 100000));
const otherDigits = "1" + digits.slice(1);
const evidence = [];
const captureDirectory = resolve("test-results/auditoria-real", seed);
await mkdir(captureDirectory, { recursive: true });

function checked(label) {
  evidence.push(label);
  console.log("OK " + label);
}

async function availablePort() {
  const server = createServer();
  await new Promise((done, reject) => server.once("error", reject).listen(0, "127.0.0.1", done));
  const port = server.address().port;
  await new Promise((done) => server.close(done));
  return port;
}

const port = await availablePort();
const origin = "http://127.0.0.1:" + port;
const app = spawn(process.execPath, [resolve("node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", String(port)], {
  env: { ...process.env, ...env, NEXT_PUBLIC_GA_MEASUREMENT_ID: "", NEXT_TELEMETRY_DISABLED: "1" },
  stdio: "ignore",
  windowsHide: true,
});

function field(page, name) {
  return page.locator('[name="' + name + '"]');
}

async function fill(page, values) {
  for (const [name, value] of Object.entries(values)) await field(page, name).fill(value);
}

async function click(page, label) {
  await page.getByRole("button", { name: label, exact: true }).click();
}

async function capture(locator, filename) {
  await locator.screenshot({ path: resolve(captureDirectory, filename), animations: "disabled" });
}

async function openOrder(page, mode) {
  await page.goto(origin + "/admin/ordens/nova");
  if (mode === "new") {
    await page.getByRole("radio", { name: "Novo cliente" }).check();
    await fill(page, { name: "V2 fictício " + seed, phone: "11900" + digits });
  } else {
    await page.getByLabel("Nome, telefone ou CPF").fill("V2 alternativa " + seed);
    await click(page, "Pesquisar");
    await page.getByRole("button", { name: new RegExp("V2 alternativa " + seed) }).click();
  }
  await click(page, "Continuar");
  if (mode === "existing") {
    await page.getByRole("button", { name: /Modelo avulso/ }).click();
  } else {
    if (mode === "new-equipment") await page.getByRole("radio", { name: "Novo equipamento" }).check();
    await fill(page, {
      kind: "Notebook", brand: "Marca fictícia", model: "Modelo da auditoria " + seed,
      serial_number: "SERIAL-DE-TESTE-" + seed, processor: "CPU fictícia",
      ram: "16 GB", storage: "SSD fictício", graphics: "GPU fictícia", system: "Sistema fictício",
      technical_specs: "Informação técnica complementar fictícia",
    });
    if (mode === "new") await capture(page.getByRole("region", { name: "Equipamento", exact: true }), "01-equipamento-manual.png");
  }
  await click(page, "Continuar");
  await fill(page, { reported_problem: "Relato interno " + seed, accessories: "Carregador fictício", internal_notes: "NOTA-INTERNA-" + seed });
  await click(page, "Continuar");
  await click(page, "Voltar");
  assert.equal(await field(page, "accessories").inputValue(), "Carregador fictício");
  await click(page, "Continuar");
  if (mode === "new") await capture(page.getByRole("region", { name: "Revisão", exact: true }), "02-revisao-os.png");
  await click(page, "Confirmar e criar OS");
  const pin = await page.getByLabel("PIN de acesso desta ordem").inputValue();
  assert.ok(/^[0-9]{8}$/.test(pin), "PIN indisponível após abrir a ordem.");
  if (mode === "new") {
    await click(page, "Copiar PIN");
    await page.getByRole("status").filter({ hasText: "PIN copiado." }).waitFor();
    assert.ok(await page.evaluate(async (expected) => (await navigator.clipboard.readText()) === expected, pin));
    await page.evaluate(() => navigator.clipboard.writeText(""));
  }
  await page.getByRole("link", { name: "Abrir ordem de serviço" }).click();
  await page.waitForURL("**/admin/ordens/*?criada=1");
  assert.equal(await page.getByLabel("PIN de acesso desta ordem").count(), 0);
  const url = page.url().split("?")[0];
  return { url, pin, number: await page.getByRole("heading", { level: 1 }).innerText() };
}

async function getTracking(page) {
  await click(page, "Mostrar código e link");
  const code = await page.getByLabel("Código de rastreamento", { exact: true }).inputValue();
  const link = new URL(await page.getByRole("link", { name: "Compartilhar acompanhamento" }).getAttribute("href"));
  assert.ok(/^\/55\d{10,11}$/.test(link.pathname), "Telefone internacional inválido.");
  const message = link.searchParams.get("text");
  assert.match(message, /PIN de oito dígitos fornecido separadamente/);
  const tracking = message.match(/https?:\/\/[^\s]+\/rastreamento\/acesso#[0-9a-f]{36}/)?.[0];
  assert.ok(/^[0-9a-f]{36}$/.test(code) && tracking?.endsWith("#" + code), "Link e código permanente divergiram.");
  return { code, tracking, message };
}

async function changeStatus(page, status) {
  await field(page, "status").selectOption(status);
  await click(page, "Registrar mudança");
  await page.locator('.status-tag[data-status="' + status + '"]').waitFor();
}

let browser;
let phase = "iniciar aplicação";
try {
  for (let attempt = 0; attempt < 60; attempt++) {
    const ready = await fetch(origin, { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (ready?.ok) break;
    if (attempt === 59 || app.exitCode !== null) throw new Error("Next.js indisponível.");
    await delay(250);
  }
  browser = await chromium.launch({
    executablePath: process.env.MCT_BROWSER_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: false,
    chromiumSandbox: true,
  });
  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: "reduce" });
  await adminContext.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  const admin = await adminContext.newPage();
  phase = "login administrativo";
  await admin.goto(origin + "/admin/login");
  console.log("Navegador aberto em " + origin + "/admin/login");
  if (!pinOnly) {
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    try {
      await terminal.question("Entre com o administrador de teste e confirme para iniciar a auditoria.\n", { signal: AbortSignal.timeout(600000) });
    } finally {
      terminal.close();
    }
  }
  await admin.waitForURL("**/admin", { timeout: pinOnly ? 600000 : 30000 });
  await admin.getByRole("heading", { name: "Visão geral", exact: true }).waitFor();
  assert.ok((await adminContext.cookies()).filter(({ name }) => /^mct-admin-session(?:\.\d+)?$/.test(name))
    .some((entry) => entry.httpOnly && entry.secure && entry.sameSite === "Lax"));
  checked("Login no navegador com Supabase Auth e cookies administrativos protegidos");

  phase = "conferir configuração comercial fictícia";
  await admin.goto(origin + "/admin/configuracoes");
  const commercialFlow = await admin.getByRole("heading", { name: "Condições comerciais" }).isVisible();
  if (commercialFlow && !pinOnly) {
    const latestTerms = admin.locator("summary").filter({ hasText: /^Versão \d+ ·/ }).first();
    assert.ok(await latestTerms.count() && /^Versão \d+ · Termos fictícios/.test(await latestTerms.innerText()),
      "Prepare uma versão aprovada exclusivamente fictícia como a mais recente no Supabase de desenvolvimento.");
  }

  phase = "cadastros avulsos";
  await admin.goto(origin + "/admin/clientes/novo");
  await fill(admin, { name: "V2 alternativa " + seed, phone: "11900" + otherDigits });
  await click(admin, "Cadastrar cliente");
  await admin.waitForURL((url) => /^\/admin\/clientes\/[0-9a-f-]{36}$/.test(url.pathname));
  const customer = new URL(admin.url()).pathname.split("/").at(-1);
  await admin.goto(origin + "/admin/equipamentos/novo?cliente=" + customer);
  await fill(admin, { kind: "Notebook", model: "Modelo avulso", graphics: "GPU manual da auditoria" });
  await click(admin, "Cadastrar equipamento");
  await admin.waitForURL((url) => /^\/admin\/equipamentos\/[0-9a-f-]{36}$/.test(url.pathname));
  assert.equal(await field(admin, "graphics").inputValue(), "GPU manual da auditoria");
  checked("Cadastro avulso de cliente e equipamento com leitura dos dados gravados");

  phase = "três combinações do fluxo de OS";
  const primary = await openOrder(admin, "new");
  const secondary = await openOrder(admin, "existing");
  const third = await openOrder(admin, "new-equipment");
  assert.equal(new Set([primary.number, secondary.number, third.number]).size, 3);
  checked("Três combinações na abertura em quatro etapas e dados preservados ao voltar");
  checked("PIN de oito dígitos copiado e ausente na ordem após navegar");

  phase = "códigos permanentes e compartilhamento";
  await admin.goto(secondary.url);
  const second = await getTracking(admin);
  await admin.goto(primary.url);
  const first = await getTracking(admin);
  const differentPin = (pin) => pin[0] === "9" ? "8" + pin.slice(1) : "9" + pin.slice(1);
  assert.notEqual(first.code, second.code);
  assert.ok(first.message.includes(primary.number) && first.message.includes("V2 fictício " + seed));
  await fill(admin, { public_problem: "Problema autorizado fictício", public_diagnosis: "Diagnóstico autorizado fictício" });
  await field(admin, "show_specs").check();
  await field(admin, "show_serial").check();
  await click(admin, "Salvar apresentação ao cliente");
  await admin.getByText("Informações visíveis ao cliente atualizadas.", { exact: true }).waitFor();
  await changeStatus(admin, "em_diagnostico");
  checked("Código único por ordem, mensagem do WhatsApp e autorização de campos públicos");

  phase = "verificação do cliente";
  const clientContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const client = await clientContext.newPage();
  await client.goto(first.tracking);
  await client.getByLabel("PIN de acesso").waitFor();
  assert.equal(await client.getByText(primary.number, { exact: true }).count(), 0);
  assert.equal(await client.getByText("Diagnóstico autorizado fictício", { exact: true }).count(), 0);
  await capture(client.locator(".access-page"), "03-verificacao.png");
  await field(client, "pin").fill(differentPin(primary.pin));
  await click(client, "Acessar minha OS");
  await client.getByRole("alert").filter({ hasText: /Não foi possível confirmar/ }).waitFor();
  await field(client, "pin").fill(primary.pin);
  await field(client, "remember").check();
  await click(client, "Acessar minha OS");
  await client.waitForURL("**/rastreamento/ordem");
  const cookie = (await clientContext.cookies()).find(({ name }) => name === "mct-tracking");
  assert.ok(cookie?.httpOnly && cookie.secure && cookie.sameSite === "Strict" && cookie.path === "/rastreamento");
  const remaining = cookie.expires - Date.now() / 1000;
  assert.ok(remaining > 86_300 && remaining <= 86_400);
  const visible = await client.locator(".order-portal").innerText();
  assert.ok(visible.includes("GPU fictícia") && visible.includes("Diagnóstico autorizado fictício"));
  assert.ok(!visible.includes("SERIAL-DE-TESTE-") && !visible.includes("NOTA-INTERNA-") && !visible.includes(primary.pin));
  await client.goto(first.tracking);
  await client.waitForURL("**/rastreamento/ordem");
  await client.goto(second.tracking);
  await field(client, "pin").waitFor();
  assert.equal(await client.getByText(secondary.number, { exact: true }).count(), 0);
  assert.equal(await client.getByText(primary.number, { exact: true }).count(), 0);
  await client.goto(origin + "/rastreamento/ordem");
  await client.getByRole("heading", { name: primary.number, exact: true }).waitFor();
  for (let index = 0; index < 5; index++) {
    await client.goto(second.tracking);
    await field(client, "pin").fill(index === 0 && primary.pin !== secondary.pin ? primary.pin : differentPin(secondary.pin));
    await click(client, "Acessar minha OS");
    await client.getByRole("alert").filter({ hasText: index === 4 ? /Limite temporário/ : /Não foi possível confirmar/ }).waitFor();
  }
  await client.goto(origin + "/rastreamento/ordem");
  await client.getByRole("heading", { name: primary.number, exact: true }).waitFor();
  checked("PIN por ordem, rejeição na quinta falha, dados autorizados, isolamento e dispositivo lembrado");

  if (pinOnly) {
    phase = "redefinição, revogação e impressão";
    admin.on("dialog", (dialog) => dialog.accept());
    await admin.getByText("Redefinir PIN de acesso", { exact: true }).click();
    await click(admin, "Redefinir PIN");
    const replacement = await admin.getByLabel("PIN de acesso desta ordem").inputValue();
    assert.ok(/^[0-9]{8}$/.test(replacement) && replacement !== primary.pin);
    await admin.reload();
    assert.equal(await admin.getByLabel("PIN de acesso desta ordem").count(), 0);
    assert.ok((await getTracking(admin)).tracking === first.tracking, "A redefinição alterou o link permanente.");
    await client.reload();
    await client.waitForURL("**/rastreamento");
    await client.goto(first.tracking);
    await field(client, "pin").fill(primary.pin);
    await click(client, "Acessar minha OS");
    await client.getByRole("alert").filter({ hasText: /Não foi possível confirmar/ }).waitFor();
    await field(client, "pin").fill(replacement);
    await click(client, "Acessar minha OS");
    await client.waitForURL("**/rastreamento/ordem");
    assert.ok(!(await client.locator(".order-portal").innerText()).includes(replacement));
    await client.emulateMedia({ media: "print" });
    assert.ok(await client.getByRole("button", { name: "Imprimir ou salvar PDF" }).isHidden());
    const pdf = await client.pdf({ preferCSSPageSize: true });
    assert.match(pdf.toString("latin1"), /\/MediaBox \[0 0 59[45][^ ]* 84[12]/);
    await writeFile(resolve(captureDirectory, "ordem-ficticia-a4.pdf"), pdf);
    checked("Redefinição mantém o link, invalida PIN e sessão anteriores e permite impressão A4 pelo cliente");
  } else {
    phase = "orçamento e decisão independente";
    admin.on("dialog", (dialog) => dialog.accept());
    const termsTitle = "Termos fictícios de auditoria " + seed;
    if (!commercialFlow) {
      await admin.goto(origin + "/admin/configuracoes");
      const termsForm = admin.locator("form").filter({ has: admin.getByRole("button", { name: "Publicar versão", exact: true }) });
      await termsForm.locator('[name="title"]').fill(termsTitle);
      await termsForm.locator('[name="body"]').fill("Texto fictício exclusivo para testes do mcostatech-dev, sem efeito comercial.");
      await termsForm.locator('[name="confirmed"]').check();
      await click(admin, "Publicar versão");
      await admin.getByText(termsTitle, { exact: false }).waitFor();
    }
    await admin.goto(primary.url);
    if (commercialFlow) {
      assert.ok(await admin.getByText(/Termos versão \d+/).isVisible());
    } else {
      const termOption = field(admin, "terms").locator("option").filter({ hasText: termsTitle });
      await field(admin, "terms").selectOption(await termOption.getAttribute("value"));
    }
    await fill(admin, { item_description: "Serviço fictício da auditoria", item_quantity: "2", item_amount: "100,00", discount: "15,00" });
    await click(admin, "Emitir versão");
    await admin.locator('.status-tag[data-status="aguardando_aprovacao"]').waitFor();
    if (commercialFlow) {
      const receiptPanel = admin.locator("section").filter({ has: admin.getByRole("heading", { name: "Recebimento do orçamento" }) });
      await fill(receiptPanel, { date: commercialDate(), reference: "Recebimento fictício no teste" });
      await field(receiptPanel, "channel").selectOption("presencial");
      await click(receiptPanel, "Confirmar recebimento");
    }
    await click(admin, "Emitir código de decisão");
    const decision = await admin.getByLabel("Código de decisão", { exact: true }).inputValue();
    assert.ok(/^[0-9a-f]{36}$/.test(decision) && decision !== first.code);
    await client.reload();
    const quote = client.getByRole("heading", { name: "Orçamento", exact: true }).locator("xpath=..");
    await quote.getByText(/185,00/).waitFor();
    await capture(quote, "04-orcamento.png");
    const timeline = client.getByRole("region", { name: "Etapas do atendimento" });
    await capture(timeline, "05-timeline-desktop.png");
    await client.setViewportSize({ width: 390, height: 844 });
    await client.getByRole("button", { name: "Ativar tema escuro" }).click();
    await capture(timeline, "06-timeline-mobile-escuro.png");
    await field(client, "approvalCode").fill(first.code);
    await client.getByLabel(/Conferi a versão/).check();
    await click(client, "Aprovar orçamento");
    await client.getByRole("alert").filter({ hasText: /Não foi possível registrar a decisão/ }).waitFor();
    await field(client, "approvalCode").fill(decision);
    await client.getByLabel(/Conferi a versão/).check();
    await click(client, "Aprovar orçamento");
    await client.getByText(/Decisão registrada pelo cliente no portal/).waitFor();
    checked("Orçamento de R$ 185,00, termos versionados e aprovação com credencial separada");

    phase = "conclusão, preservação de código e A4";
    await admin.reload();
    await admin.locator('.status-tag[data-status="orcamento_aprovado"]').waitFor();
    for (const status of ["em_manutencao", "em_testes_finais", "pronto_para_retirada", "entregue"]) {
      await changeStatus(admin, status);
    }
    assert.equal((await getTracking(admin)).code, first.code);
    await client.reload();
    await client.getByRole("heading", { name: primary.number, exact: true }).waitFor();
    await client.getByText("Entrega registrada", { exact: true }).waitFor();
    await client.emulateMedia({ media: "print" });
    assert(await client.getByRole("button", { name: "Imprimir ou salvar PDF" }).isHidden());
    const pdf = await client.pdf({ preferCSSPageSize: true });
    assert.match(pdf.toString("latin1"), /\/MediaBox \[0 0 59[45][^ ]* 84[12]/);
    await writeFile(resolve(captureDirectory, "07-ordem-ficticia-a4.pdf"), pdf);
    await client.emulateMedia({ media: "screen" });
    await click(client, "Encerrar consulta");
    await client.waitForURL("**/rastreamento");
    assert.equal((await clientContext.cookies()).some(({ name }) => name === "mct-tracking"), false);
    await click(admin, "Sair");
    await admin.waitForURL("**/admin/login");
    await admin.goto(origin + "/admin");
    await admin.waitForURL("**/admin/login");
    checked("Entrega concluída, código preservado, PDF A4 e logout das duas sessões");
  }
} catch (error) {
  const location = error.stack?.match(/remote-browser\.mjs:\d+:\d+/)?.[0];
  console.error("Falha na etapa " + phase + " (" + error.name + (location ? ", " + location : "") + ").");
  process.exitCode = 1;
} finally {
  await writeFile(resolve(captureDirectory, "resultado.json"), JSON.stringify({ phase, approved: !process.exitCode, evidence }, null, 2));
  await browser?.close();
  app.kill();
}
