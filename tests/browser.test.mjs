import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createCipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { chromium } from "playwright-core";

const code = "ab".repeat(18);
const session = "bc".repeat(18);
const decisionCode = "cd".repeat(18);
const protocolId = "60000000-0000-4000-8000-000000000001";
const pin = "00381550";
const pinSecret = "5e".repeat(32);
const codeDigest = createHash("sha256").update(code).digest("hex");
const pinDigest = createHmac("sha256", Buffer.from(pinSecret, "hex")).update(`mcosta:tracking-pin:v1:${codeDigest}:${pin}`).digest("hex");
const adminId = "10000000-0000-4000-8000-000000000001";
const customerId = "30000000-0000-4000-8000-000000000001";
const machineId = "40000000-0000-4000-8000-000000000001";
const orderId = "50000000-0000-4000-8000-000000000001";
const encryptionKey = "4d".repeat(32);
const fixtureUser = { id: adminId, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
const customerFixture = { id: customerId, name: "Cliente Fictício", phone: "5511999038155", archived_at: null };
const machineFixture = { id: machineId, kind: "Notebook", brand: "Marca fictícia", model: "Modelo A",
  customer_id: customerId, technical_specs: "Memória de teste" };
const measures = [320, 360, 375, 379, 380, 381, 390, 412, 414, 430, 540, 639, 640, 641, 767, 768, 769, 820, 899, 900, 901, 959, 960, 961, 1024, 1079, 1080, 1280, 1366, 1440, 1920, 2560];

const browserPath = process.env.MCT_BROWSER_PATH || (process.platform === "win32"
  ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
  : undefined);

const sample = {
  number: "OS-2026-90001", status: "aguardando_aprovacao", receivedAt: "2026-12-11T14:00:00Z",
  equipment: { type: "Notebook", brand: "Marca sintética", model: "Modelo de teste", serialHint: "••••TEST", specs: "Placa de vídeo: GPU fictícia\nEspecificação fictícia." },
  expectedDate: "2026-12-30", expectedDiagnosis: null, diagnosedOn: "2026-12-13",
  readyAt: null, deliveredAt: null, problem: "Problema fictício autorizado.", diagnosis: "Diagnóstico público fictício.",
  intake: "Item sintético recebido.", message: null,
  requestsAvailable: true, requests: [],
  pickup: { noticeOn: "2026-12-01", deadline: "2027-01-30", deliveredOn: null, elapsed: 20,
    daysRemaining: 40, policyVersion: 1, freeDays: 15, dailyCents: 250, conditions: "Política de teste previamente acordada.",
    chargeStartsOn: "2026-12-17", billableDays: 5, estimatedCents: 1250, review: null, agreedCents: null },
  notices: [{ title: "Comunicado fictício", description: "Apenas uma fixture.", priority: 1 }],
  quote: {
    version: 1, description: "Condição fictícia.", totalCents: 4200, discountCents: 800,
    issuedAt: "2026-12-13T14:00:00Z", validUntil: "2026-12-31", expired: false, canDecide: true,
    receiptOn: "2026-12-24", paymentMethods: ["pix", "credito"], paymentCondition: "Na conclusão do serviço",
    expectedStart: "2026-12-29", expectedFinish: "2026-12-30", warrantyNotes: "Garantia adicional fictícia.",
    terms: { version: 1, title: "Termos fictícios", body: "Texto sintético para a impressão de teste." },
    approval: null,
    items: [{ kind: "servico", description: "Serviço fictício", quantity: 2, unitCents: 2500, totalCents: 5000 }],
  },
  timeline: [
    { status: "recebido", date: "2026-12-11T14:00:00Z", message: null },
    { status: "em_diagnostico", date: "2026-12-12T14:00:00Z", message: null },
    { status: "aguardando_aprovacao", date: "2026-12-13T14:00:00Z", message: null },
  ],
};

async function listen(server) {
  await new Promise((ready, reject) => server.once("error", reject).listen(0, "127.0.0.1", ready));
  return `http://127.0.0.1:${server.address().port}`;
}

async function startApp(env) {
  const portPicker = createServer();
  const origin = await listen(portPicker);
  await new Promise((done) => portPicker.close(done));
  const port = new URL(origin).port;
  const processHandle = spawn(process.execPath, [
    resolve("node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", port,
  ], { env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", ...env }, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  processHandle.stdout.on("data", (data) => { output += data; });
  processHandle.stderr.on("data", (data) => { output += data; });
  for (let retry = 0; retry < 50; retry++) {
    const response = await fetch(origin, { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (response?.ok) return { origin, close: () => processHandle.kill() };
    if (processHandle.exitCode !== null) break;
    await delay(160);
  }
  processHandle.kill();
  throw new Error("Falha ao iniciar o build de produção. " + output);
}

function startFixture() {
  const published = structuredClone(sample);
  let revoked = false;
  let remembered = false;
  let sessionOpen = false;
  let isAdmin = true;
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(encryptionKey, "hex"), nonce);
  cipher.setAAD(Buffer.from("mcosta:tracking:v1:" + orderId));
  const payload = Buffer.concat([cipher.update(code, "utf8"), cipher.final()]);
  const sealed = ["v1", nonce, cipher.getAuthTag(), payload].map((part) =>
    typeof part === "string" ? part : part.toString("base64url")).join(".");
  const service = createServer(async (request, response) => {
    const endpoint = new URL(request.url, "http://localhost");
    const path = endpoint.pathname;
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const data = chunks.length ? JSON.parse(Buffer.concat(chunks)) : {};
    let result = null;
    if (path === "/auth/v1/user") {
      response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(fixtureUser));
      return;
    }
    if (path.endsWith("/mct_verify_tracking_pin")) {
      const allowed = data.p_code_digest === codeDigest && data.p_pin_digest === pinDigest && !revoked;
      if (allowed) {
        sessionOpen = true;
        remembered = data.p_remember === true;
      }
      result = { session: allowed ? session : null, retryAfter: 0 };
    }
    if (path.endsWith("/mct_resume_tracking")) result = sessionOpen && remembered && data.p_code === code && !revoked;
    if (path.endsWith("/mct_close_tracking") && data.p_session === session) sessionOpen = false;
    if (path.endsWith("/mct_portal_snapshot") && data.p_session === session && sessionOpen && !revoked) result = published;
    if (path.endsWith("/mct_submit_portal_request") && data.p_session === session && sessionOpen && !revoked && data.p_kind === "garantia") {
      if (published.requests.length === 0) published.requests.push({ id: protocolId, kind: "garantia", status: "recebida",
        createdAt: "2026-12-16T14:00:00Z", reviewedAt: null, customerMessage: null });
      result = protocolId;
    }
    if (path.endsWith("/mct_order_operations")) result = { pickup: published.pickup, requests: [], retentionDueOn: null,
      warrantyReference: null, policyVersion: 1, activePolicyVersion: null, executionStartedAt: null };
    if (path.endsWith("/mct_commercial_settings")) result = { quoteDays: 7, pickupDays: 60, backupDays: 30, warrantyDays: 90,
      providerReady: false, storageDailyCents: 250, storageFreeDays: 15, policyVersion: null, storageActive: false,
      storageEffectiveOn: null, storageTermsId: null };
    if (path.endsWith("/mct_order_queue")) result = {
      count: 1, items: [{ id: orderId, order_number: sample.number, status: sample.status, received_at: sample.receivedAt }],
    };
    if (path.endsWith("/mct_public_notices")) result = [];
    if (path.endsWith("/mct_is_admin")) result = isAdmin;
    if (path.endsWith("/mct_limit_auth")) result = true;
    if (path === "/auth/v1/recover") result = {};
    if (path.endsWith("/mct_find_order_customers")) {
      result = [{ id: customerId, name: customerFixture.name, phoneHint: "•••• 8155" }];
    }
    if (path.endsWith("/mct_open_order_with_pin")) result = { id: orderId, pinIssued: /^[a-f0-9]{64}$/.test(data.p_pin_digest) };
    if (path.endsWith("/mct_tracking_admin")) result = { sealed, reference: orderId, blocked: false, expiresAt: null, codeDigest, pinVersion: orderId };
    if (path.endsWith("/mct_reset_tracking_pin")) result = data.p_code_digest === codeDigest && /^[a-f0-9]{64}$/.test(data.p_pin_digest);
    if (path.endsWith("/mct_decide_portal")) {
      result = sessionOpen && data.p_session === session && data.p_code === decisionCode &&
        data.p_version === 1 && data.p_terms_version === 1 && !published.quote.approval;
      if (result) {
        published.status = data.p_decision === "aprovado" ? "orcamento_aprovado" : "orcamento_recusado";
        published.quote.canDecide = false;
        published.quote.approval = { decision: data.p_decision, date: "2026-12-14T15:00:00Z", origin: "cliente" };
        published.timeline.push({ status: published.status, date: published.quote.approval.date, message: null });
      }
    }
    const tables = {
      administrators: [{ id: adminId, name: "Administrador Fictício", active: true }],
      customers: [customerFixture], equipment: [machineFixture],
      service_orders: [{ id: orderId, order_number: sample.number, status: sample.status, customer_id: customerId,
        equipment_id: machineId, received_at: sample.receivedAt, reported_problem: "Problema fictício",
        intake_condition: "Recebimento fictício", accessories: "Carregador fictício" }],
      announcements: [{ id: orderId, title: "Comunicado fictício", description: "Atendimento de teste.",
        placement: "rastreamento", active: true, priority: 1, starts_on: "2026-01-01", ends_on: "2027-01-01" }],
      quotes: [], order_history: [], service_terms: [],
    };
    const tableName = path.startsWith("/rest/v1/") ? path.slice("/rest/v1/".length) : "";
    const statusFilter = endpoint.searchParams.get("status");
    let table = tableName === "service_orders" && statusFilter?.startsWith("eq.")
      ? tables.service_orders.filter(({ status }) => status === statusFilter.slice(3))
      : tables[tableName];
    if (table && endpoint.searchParams.get("select")?.includes("customer:customers!")) {
      table = table.map((row) => ({ ...row, customer: { id: customerId, name: customerFixture.name } }));
    }
    const headers = { "Content-Type": "application/json" };
    if (table) {
      result = request.headers.accept?.includes("vnd.pgrst.object") ? (table[0] ?? null) : table;
      headers["Content-Range"] = table.length ? "0-" + (table.length - 1) + "/" + table.length : "*/0";
      if (tableName === "service_orders" && endpoint.searchParams.get("limit") === "20") {
        const offset = Number(endpoint.searchParams.get("offset") ?? 0);
        headers["Content-Range"] = `${offset}-${offset}/42`;
      }
    }
    response.writeHead(200, headers).end(JSON.stringify(result));
  });
  return { service, setAdmin: (value) => { isAdmin = value; }, revoke: () => { revoked = true; }, waitForParts: () => {
    published.status = "aguardando_pecas";
    published.timeline.push(
      { status: "em_manutencao", date: "2026-12-14T16:00:00Z", message: null },
      { status: "aguardando_pecas", date: "2026-12-14T17:00:00Z", message: null },
    );
  }, finish: () => {
    published.status = "entregue";
    published.deliveredAt = "2026-12-15T15:00:00Z";
    published.pickup.deliveredOn = "2026-12-15";
    published.pickup.daysRemaining = null;
    published.warrantyReference = "2027-03-15";
    published.timeline.push({ status: "entregue", date: published.deliveredAt, message: null });
  } };
}

async function capture(page, name) {
  const directory = process.env.MCT_BROWSER_ARTIFACTS;
  if (directory) {
    await mkdir(directory, { recursive: true });
    await page.screenshot({ path: resolve(directory, name + ".png"), fullPage: true, animations: "disabled" });
  }
}

async function captureSection(page, selector, name) {
  const directory = process.env.MCT_BROWSER_ARTIFACTS;
  if (!directory) return;
  await mkdir(directory, { recursive: true });
  await page.locator(selector).screenshot({ path: resolve(directory, name + ".png"), animations: "disabled" });
}

async function accessibilityViolations(page, target) {
  if (!process.env.MCT_AXE_SCRIPT) return [];
  if (!await page.evaluate(() => Boolean(window.axe))) await page.evaluate(await readFile(process.env.MCT_AXE_SCRIPT, "utf8"));
  return page.evaluate(async (selector) => (await window.axe.run(selector ?? document, {
    runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
  })).violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.target) })), target);
}

async function captureTimeline(timeline, name) {
  const directory = process.env.MCT_TIMELINE_ARTIFACTS;
  if (directory) {
    await mkdir(directory, { recursive: true });
    await timeline.screenshot({ path: resolve(directory, name + ".png"), animations: "disabled" });
  }
}

test("build de produção, UX da landing e do portal e impressão", async (t) => {
  const mock = startFixture();
  const provider = await listen(mock.service);
  let browser;
  let app;
  let noConfigApp;
  try {
    app = await startApp({
      NEXT_PUBLIC_SUPABASE_URL: provider,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_ui_test_only",
      MCOSTA_GATEWAY_SECRET: "9a".repeat(32),
      MCOSTA_TRACKING_ENCRYPTION_KEY: encryptionKey,
      MCOSTA_TRACKING_PIN_SECRET: pinSecret,
    });
    browser = await chromium.launch({ executablePath: browserPath, headless: true });
    console.log("Navegador", browser.version());
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const analyticsRequests = [];
    await context.route(/^https:\/\/(?:www\.googletagmanager\.com|[^/]+\.google-analytics\.com)\//, (route) => {
      const url = new URL(route.request().url());
      analyticsRequests.push(url);
      return route.fulfill({
        status: 200, contentType: "application/javascript", body: "/* teste isolado de consentimento */",
      });
    });
    const page = await context.newPage();
    const hydration = [];
    page.on("pageerror", (error) => hydration.push(error.message));

    await t.test("SEO, imagem social e códigos HTTP", async () => {
      const home = await fetch(app.origin);
      assert.equal(home.status, 200);
      const html = await home.text();
      assert.match(html, /rel="canonical" href="https:\/\/mcostatech\.com\.br\//);
      assert.match(html, /Manuten.*Computadores em Sorocaba/);
      assert.match(html, /https:\/\/wa\.me\/5551997783444/);
      assert.match(html, /property="og:image" content="https:\/\/mcostatech\.com\.br\/assets\/social-preview\.png"/);
      assert.match(html, /<script type="application\/ld\+json">[^<]*"@type":"LocalBusiness"/);
      const image = await fetch(app.origin + "/assets/social-preview.png");
      assert.equal(image.status, 200);
      assert.match(image.headers.get("content-type"), /image\/png/);
      const png = Buffer.from(await image.arrayBuffer());
      assert.equal(png.readUInt32BE(16), 1200);
      assert.equal(png.readUInt32BE(20), 630);
      const sitemap = await fetch(app.origin + "/sitemap.xml").then((r) => r.text());
      assert.match(sitemap, /<loc>https:\/\/mcostatech\.com\.br\//);
      assert.doesNotMatch(sitemap, /admin|rastreamento|privacidade/);
      const robots = await fetch(app.origin + "/robots.txt").then((r) => r.text());
      assert.match(robots, /Sitemap: https:\/\/mcostatech\.com\.br\/sitemap\.xml/);
      assert.doesNotMatch(robots, /Disallow: \/(?:admin|rastreamento)\b/);
      assert.equal((await fetch(app.origin + "/sem-rota-local")).status, 404);
      const admin = await fetch(app.origin + "/admin", { redirect: "manual" });
      assert.equal(admin.status, 307);
      assert.equal(admin.headers.get("location"), "/admin/login");
      assert.match(admin.headers.get("cache-control"), /no-store/);
      for (const path of ["/admin/login", "/rastreamento", "/rastreamento/acesso"]) {
        const response = await fetch(app.origin + path);
        assert.match(response.headers.get("x-robots-tag"), /noindex/);
        assert.match(response.headers.get("cache-control"), /no-store/);
        assert.equal(response.headers.get("referrer-policy"), "no-referrer");
        const csp = response.headers.get("content-security-policy");
        const nonce = csp?.match(/'nonce-([^']+)'/)?.[1];
        assert(nonce);
        assert(!csp.includes("googletagmanager"));
        assert((await response.text()).includes(`nonce="${nonce}"`));
      }
      const policies = await Promise.all([1, 2].map(async () => (await fetch(app.origin + "/admin/login")).headers.get("content-security-policy")));
      assert.notEqual(policies[0], policies[1]);
    });

    await t.test("aplicação sem configuração externa", async () => {
      noConfigApp = await startApp({
        NEXT_PUBLIC_SUPABASE_URL: "",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
        MCOSTA_GATEWAY_SECRET: "",
      });
      assert.equal((await fetch(noConfigApp.origin)).status, 200);
      assert.match(await fetch(noConfigApp.origin + "/admin/login").then((r) => r.text()), /Área administrativa indisponível/);
      assert.match(await fetch(noConfigApp.origin + "/rastreamento").then((r) => r.text()), /Consulta indisponível/);
      noConfigApp.close();
      noConfigApp = undefined;
    });

    await t.test("menu, Escape, tema, FAQ, ausência de formulário e responsividade", async () => {
      await page.goto(app.origin);
      assert.equal(await page.locator("main form").count(), 0);
      assert.equal(await page.locator("#avaliacoes, a[href='#avaliacoes']").count(), 0);
      assert.equal(await page.getByRole("link", { name: /Ver perfil no Google/ }).getAttribute("href"), "https://share.google/dbe4NRW8xmJuUsm4e");
      await page.getByRole("button", { name: "Abrir menu" }).click();
      await page.locator(".mobile-nav a").first().focus();
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Abrir menu" }).waitFor();
      assert(await page.locator(".nav-toggle").evaluate((element) => element === document.activeElement));
      await page.getByRole("button", { name: "Abrir menu" }).click();
      await page.setViewportSize({ width: 960, height: 844 });
      await page.waitForFunction(() => document.body.style.overflow === "");
      await page.locator(".theme-toggle").click();
      const theme = await page.evaluate(() => localStorage.getItem("mcostatech-theme"));
      await page.reload();
      assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
      await page.locator("#faq-1-trigger").focus();
      await page.keyboard.press("Enter");
      await page.locator("#faq-1").waitFor({ state: "visible" });
      for (const width of measures) {
        await page.setViewportSize({ width, height: 844 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, `Landing a ${width}px`);
        const columns = await page.locator(".service-grid").evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length);
        assert.equal(columns, width < 640 ? 1 : width < 1080 ? 2 : 4, `Serviços a ${width}px`);
      }
      console.log("Larguras verificadas da landing", measures.length);
    });

    await t.test("landing sem JavaScript e área móvel por toque", async () => {
      const noJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 }, colorScheme: "dark" });
      try {
        const offline = await noJs.newPage();
        await offline.goto(app.origin);
        assert(await offline.locator(".mobile-nav").isVisible());
        assert(await offline.locator("main h1").isVisible());
        assert.equal(await offline.locator(".process-step").count(), 6);
        assert.equal(await offline.locator(".process").getAttribute("data-progress"), null);
        await offline.locator("#faq-1-trigger").click();
        await offline.locator("#faq-1").waitFor({ state: "visible" });
      } finally { await noJs.close(); }
      const touch = await browser.newContext({ viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      try {
        const mobile = await touch.newPage();
        await mobile.goto(app.origin);
        await mobile.locator(".nav-toggle").tap();
        await mobile.locator(".mobile-nav a[href='#servicos']").tap();
        assert.equal(new URL(mobile.url()).hash, "#servicos");
        await mobile.locator(".nav-toggle[aria-expanded=false]").waitFor();
      } finally { await touch.close(); }
    });

    await t.test("âncoras, etapas sequenciais, zoom e capturas da landing", async () => {
      await page.setViewportSize({ width: 1440, height: 950 });
      await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "light" });
      await page.goto(app.origin);
      await page.locator(".process[data-progress=waiting]").waitFor({ state: "attached" });
      await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Como funciona" }).press("Enter");
      await page.locator(".process[data-progress=playing]").waitFor({ state: "attached" });
      await page.waitForFunction(() => {
        const section = document.getElementById("como-funciona");
        return Math.abs(section.getBoundingClientRect().top - document.querySelector(".site-header").clientHeight) < 4;
      });
      const delays = await page.locator(".process-step:not(:last-child)").evaluateAll((steps) => steps.map((step) => getComputedStyle(step, "::after").animationDelay));
      assert.deepEqual(delays, ["0s", "0.23s", "0.46s", "0.69s", "0.92s"]);
      await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Início" }).press("Enter");
      await page.waitForFunction(() => scrollY === 0);
      assert.equal(new URL(page.url()).hash, "#inicio");
      assert.equal(await page.locator(".process").getAttribute("data-progress"), "playing");
      await page.emulateMedia({ reducedMotion: "reduce" });
      assert.equal(await page.locator(".process-step").first().evaluate((step) => getComputedStyle(step, "::after").animationName), "none");

      for (const colorScheme of ["light", "dark"]) {
        await page.evaluate((theme) => { document.documentElement.dataset.theme = theme; }, colorScheme);
        await page.setViewportSize({ width: 1440, height: 950 });
        const center = await page.locator(".theme-toggle").evaluate((button) => {
          const bounds = button.getBoundingClientRect();
          const icon = Array.from(button.querySelectorAll("svg")).find((svg) => getComputedStyle(svg).display !== "none").getBoundingClientRect();
          return Math.abs(icon.x + icon.width / 2 - bounds.x - bounds.width / 2) + Math.abs(icon.y + icon.height / 2 - bounds.y - bounds.height / 2);
        });
        assert(center < 2);
        if (process.env.MCT_TEST_GA === "1") {
          if (colorScheme === "dark") await page.getByRole("button", { name: "Preferências de cookies" }).click();
          await page.getByRole("heading", { name: "Sua privacidade" }).waitFor();
          await captureSection(page, ".privacy-banner", `cookies-desktop-${colorScheme}`);
          await page.setViewportSize({ width: 390, height: 844 });
          await captureSection(page, ".privacy-banner", `cookies-mobile-${colorScheme}`);
          await page.getByRole("button", { name: "Recusar opcionais" }).click();
          await page.setViewportSize({ width: 1440, height: 950 });
        }
        await capture(page, `landing-${colorScheme}`);
        await captureSection(page, "#como-funciona", `processo-${colorScheme}`);
        for (const [layout, width] of [["desktop", 1440], ["tablet", 820], ["mobile", 390]]) {
          await page.setViewportSize({ width, height: 844 });
          await captureSection(page, "#servicos", `servicos-${layout}-${colorScheme}`);
        }
      }
      await page.setViewportSize({ width: 320, height: 844 });
      if (process.env.MCT_TEST_GA === "1") await page.getByRole("button", { name: "Preferências de cookies" }).click();
      await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, "Landing com texto a 200%");
      await page.evaluate(() => {
        document.documentElement.style.removeProperty("font-size");
        localStorage.removeItem("mcostatech-analytics-consent");
      });
    });

    await t.test("acesso administrativo, recuperação e suporte do rastreamento", async () => {
      for (const theme of ["light", "dark"]) {
        await page.goto(app.origin + "/admin/login");
        await page.evaluate((value) => { document.documentElement.dataset.theme = value; }, theme);
        await page.getByLabel("E-mail", { exact: true }).fill("teste@example.invalid");
        const password = page.getByLabel("Senha", { exact: true });
        assert.equal(await password.getAttribute("autocomplete"), "current-password");
        await password.fill("Senha-fixture-exclusiva");
        await page.getByRole("button", { name: "Mostrar senha" }).click();
        assert.equal(await password.getAttribute("type"), "text");
        await page.getByRole("button", { name: "Ocultar senha" }).click();
        await password.fill("");
        await page.getByLabel("E-mail", { exact: true }).fill("");
        assert.deepEqual(await accessibilityViolations(page), [], `Login ${theme}`);
        await capture(page, `login-${theme}`);
        await page.goto(app.origin + "/rastreamento");
        await page.evaluate((value) => { document.documentElement.dataset.theme = value; }, theme);
        const support = page.getByRole("link", { name: /Fale pelo WhatsApp/ });
        assert.equal(new URL(await support.getAttribute("href")).searchParams.get("text"),
          "Olá! Estou tentando acompanhar minha ordem de serviço pelo site da MCosta Tech e preciso de ajuda.");
        await capture(page, `rastreamento-${theme}`);
      }
      await page.goto(app.origin + "/admin/login");
      await page.getByRole("link", { name: "Esqueci minha senha" }).click();
      await page.getByLabel("E-mail cadastrado").fill("teste@example.invalid");
      await page.getByRole("button", { name: "Solicitar instruções" }).click();
      await page.getByText(/Se o endereço puder recuperar o acesso/).waitFor();
      await page.goto(app.origin + "/admin/redefinir-senha");
      await page.waitForURL("**/admin/login");
      await page.setViewportSize({ width: 320, height: 844 });
      for (const path of ["/admin/login", "/admin/recuperar", "/rastreamento", "/privacidade"]) {
        await page.goto(app.origin + path);
        await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, `${path} com texto a 200%`);
      }
    });

    await t.test("consentimento e parâmetros do GA4 com tag interceptada", async (subtest) => {
      if (process.env.MCT_TEST_GA !== "1") {
        subtest.skip("Build sem ID de teste. Veja docs/TESTES.md.");
        return;
      }
      await page.goto(app.origin + "/?origem=valor-ficticio#inicio");
      const accept = page.getByRole("button", { name: "Aceitar opcionais" });
      const refuse = page.getByRole("button", { name: "Recusar opcionais" });
      const preferences = page.getByRole("button", { name: "Preferências de cookies" });
      const tag = page.locator("script[src*='googletagmanager']");
      const events = () => page.evaluate(() => (window.dataLayer ?? [])
        .map((args) => Array.from(args)).filter((args) => args[0] === "event"));
      const whatsapp = () => page.locator("main a[href^='https://wa.me']").first().evaluate((link) => {
        link.addEventListener("click", (event) => event.preventDefault(), { once: true });
        link.click();
      });
      await accept.waitFor();
      assert.equal(await accept.getAttribute("class"), await refuse.getAttribute("class"));
      assert.equal(await tag.count(), 0);
      assert.deepEqual(await events(), []);
      assert.equal(analyticsRequests.length, 0);
      await refuse.click();
      await page.reload();
      await preferences.click();
      assert.equal(await tag.count(), 0);
      assert.deepEqual(await events(), []);
      assert.equal(analyticsRequests.length, 0);
      await accept.click();
      await tag.waitFor({ state: "attached" });
      const measurementId = new URL(await tag.getAttribute("src")).searchParams.get("id");
      const publicPage = {
        page_location: "https://mcostatech.com.br/",
        page_referrer: "",
        send_to: measurementId,
      };
      const pageView = ["event", "page_view", publicPage];
      assert.deepEqual(await events(), [pageView]);
      const [, , config] = await page.evaluate(() => window.dataLayer.map((args) => Array.from(args))
        .find((args) => args[0] === "config"));
      assert.equal(config.send_page_view, false);
      assert.equal(config.allow_google_signals, false);
      assert.equal(config.allow_ad_personalization_signals, false);
      await page.locator(".theme-toggle").click();
      await page.evaluate(() => { location.hash = "servicos"; });
      assert.deepEqual(await events(), [pageView]);
      await whatsapp();
      const [, conversion] = await events();
      assert.equal(conversion[1], "click_whatsapp");
      const { section, service, ...conversionPage } = conversion[2];
      assert.ok(section && service);
      assert.deepEqual(conversionPage, publicPage);

      await context.addCookies([{ name: "_ga", value: "ga-ficticio", url: app.origin }]);
      await preferences.click();
      await refuse.click();
      assert.equal(await page.evaluate(() => localStorage.getItem("mcostatech-analytics-consent")), "denied");
      assert.equal(await page.evaluate((id) => window["ga-disable-" + id], measurementId), true);
      assert.equal((await context.cookies(app.origin)).some(({ name }) => name === "_ga"), false);
      await whatsapp();
      assert.deepEqual(await events(), [pageView, conversion]);
      await preferences.click();
      await accept.click();
      await page.waitForFunction((id) => window["ga-disable-" + id] === false, measurementId);
      assert.equal(await tag.count(), 1);
      assert.deepEqual(await events(), [pageView, conversion]);

      const tagResponse = page.waitForResponse((response) => response.url() === `https://www.googletagmanager.com/gtag/js?id=${measurementId}`);
      await page.reload();
      await tagResponse;
      assert.deepEqual(await events(), [pageView]);
      const analyticsRequestsBeforePrivate = analyticsRequests.length;
      await page.getByRole("link", { name: "Acompanhar serviço", exact: true }).click();
      await page.waitForURL("**/rastreamento");
      assert.equal(await page.evaluate(() => typeof window.gtag), "undefined");
      assert.equal(await tag.count(), 0);
      await page.goto(app.origin + "/admin/login?origem=valor-ficticio");
      assert.equal(await page.evaluate(() => typeof window.gtag), "undefined");
      assert.equal(await tag.count(), 0);
      assert.equal(analyticsRequests.length, analyticsRequestsBeforePrivate);
    });

    await t.test("link e consulta manual, verificação, dispositivo lembrado, decisão e A4", async () => {
      const requests = [];
      page.on("request", (request) => requests.push(request.url()));
      const link = app.origin + "/rastreamento/acesso#" + code;
      await page.goto(link);
      const access = page.getByRole("button", { name: "Acessar minha OS" });
      const identifier = page.getByLabel("PIN de acesso");
      await identifier.waitFor();
      await capture(page, "10-verificacao-link");
      assert.equal(await page.getByText(sample.number).count(), 0);
      await identifier.fill("038155");
      assert(await access.isDisabled());
      await identifier.fill("99999998");
      await access.click();
      await page.getByRole("alert").filter({ hasText: /Não foi possível confirmar/ }).waitFor();
      await identifier.fill(pin);
      await page.getByRole("checkbox", { name: /Lembrar acesso/ }).check();
      await identifier.press("Enter");
      await page.waitForURL("**/rastreamento/ordem");
      assert.equal(new URL(page.url()).hash, "");
      assert(requests.every((url) => !url.includes(code) && !url.includes(session) && !url.includes(pin)));
      const cookie = (await context.cookies()).find((entry) => entry.name === "mct-tracking");
      assert(cookie?.httpOnly && cookie.path === "/rastreamento" && cookie.sameSite === "Strict");
      const expiresAfter = cookie.expires - Date.now() / 1000;
      assert(expiresAfter > 86_300 && expiresAfter <= 86_400);
      await page.goto(link);
      await page.waitForURL("**/rastreamento/ordem");
      assert.equal(await page.locator(".order-portal h1").innerText(), sample.number);
      assert(await page.getByText(sample.diagnosis).isVisible());
      assert(await page.locator(".order-specs").getByText("GPU fictícia").isVisible());
      assert(await page.getByText("Especificação fictícia.", { exact: true }).isVisible());
      assert(await page.getByText("Etapa atual").isVisible());
      assert(await page.getByText(/Condição de pagamento.*conclusão do serviço/).isVisible());
      assert(await page.getByText("Estimativa de armazenamento", { exact: true }).isVisible());
      const requestPanel = page.locator("section").filter({ has: page.getByRole("heading", { name: "Cancelamento, arrependimento e garantia" }) }).last();
      await requestPanel.getByLabel("O que deseja solicitar").selectOption("garantia");
      await requestPanel.getByLabel("Confirmo o envio para esta ordem.").check();
      await requestPanel.getByRole("button", { name: "Enviar solicitação" }).click();
      await page.getByRole("status").filter({ hasText: "Solicitação recebida. Protocolo" }).waitFor();
      assert(await requestPanel.getByText("Protocolo " + protocolId + " ·", { exact: false }).isVisible());
      const response = await fetch(app.origin + "/rastreamento", { redirect: "manual" });
      assert.equal(response.headers.get("referrer-policy"), "no-referrer");
      assert.match(response.headers.get("x-robots-tag"), /noindex/);
      assert.match(response.headers.get("cache-control"), /no-store/);
      assert.equal(await page.locator("script[src*='googletagmanager']").count(), 0);
      await page.getByRole("button", { name: "Encerrar consulta" }).click();
      await page.waitForURL("**/rastreamento");
      await capture(page, "11-verificacao-manual");
      await page.getByLabel("Código de rastreamento").fill(code);
      await identifier.fill(pin);
      await access.click();
      await page.waitForURL("**/rastreamento/ordem");

      const timeline = page.getByRole("region", { name: "Etapas do atendimento" });
      const currentStep = timeline.locator('[aria-current="step"]');
      assert.equal(await currentStep.count(), 1);
      assert.equal(await currentStep.getAttribute("data-state"), "waiting");
      assert(await currentStep.getByText("Aguardando aprovação").isVisible());
      assert(await timeline.getByText("Concluída em 13/12/2026").isVisible());
      assert.equal(await timeline.getByText("Sem registro").count(), 0);
      const history = timeline.locator("summary");
      await history.focus();
      await history.press("Enter");
      assert(await history.evaluate((summary) => summary.parentElement.open));
      await history.press("Space");
      assert.equal(await history.evaluate((summary) => summary.parentElement.open), false);

      for (const width of measures) {
        await page.setViewportSize({ width, height: 844 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, `Ordem a ${width}px`);
        const wordWrapped = await timeline.locator(".order-step__title").evaluateAll((titles) => titles
          .filter((title) => ["Recebimento", "Manutenção"].includes(title.textContent))
          .some((title) => {
            const range = document.createRange();
            range.selectNodeContents(title);
            return range.getClientRects().length > 1;
          }));
        assert.equal(wordWrapped, false, `Palavra da timeline quebrada a ${width}px`);
      }
      await page.setViewportSize({ width: 1440, height: 1050 });
      const markers = timeline.locator(".order-step__mark");
      const desktop = await markers.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top));
      assert.equal(new Set(desktop).size, 1);
      const line = (step, edge) => step.evaluate((node, side) => getComputedStyle(node, "::after").getPropertyValue("border-" + side + "-style"), edge);
      const firstStep = timeline.locator(".order-step").first();
      assert.equal(await line(firstStep, "block-start"), "solid");
      assert.equal(await line(currentStep, "block-start"), "dashed");
      assert.equal(await timeline.locator(".order-step__card").first().evaluate((el) => getComputedStyle(el).animationName), "none");
      await page.emulateMedia({ reducedMotion: "no-preference" });
      assert.equal(await currentStep.locator(".order-step__mark").evaluate((el) => getComputedStyle(el).animationName), "timeline-marker-pulse");
      await page.emulateMedia({ reducedMotion: "reduce" });
      const portalTheme = page.getByRole("button", { name: /Ativar tema/ });
      if (await page.locator("html").getAttribute("data-theme") === "dark") await portalTheme.click();
      assert.deepEqual(await accessibilityViolations(page), [], "Ordem no tema claro");
      await captureTimeline(timeline, "desktop-claro");
      await capture(page, "12-acompanhamento-desktop-claro");
      await portalTheme.click();
      assert.deepEqual(await accessibilityViolations(page), [], "Ordem no tema escuro");
      await captureTimeline(timeline, "desktop-escuro");
      await capture(page, "13-acompanhamento-desktop-escuro");
      await page.setViewportSize({ width: 390, height: 844 });
      const mobile = await markers.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().left));
      assert.equal(new Set(mobile).size, 1);
      assert.equal(await line(firstStep, "inline-start"), "solid");
      assert.equal(await line(currentStep, "inline-start"), "dashed");
      assert.deepEqual(await accessibilityViolations(page, ".order-timeline"), []);
      await captureTimeline(timeline, "mobile-escuro");
      await capture(page, "14-acompanhamento-mobile-orcamento");
      await portalTheme.click();
      assert.deepEqual(await accessibilityViolations(page, ".order-timeline"), []);
      await captureTimeline(timeline, "mobile-claro");
      await page.getByLabel("Código de decisão").fill(decisionCode);
      await page.getByRole("checkbox", { name: /Conferi a versão/ }).check();
      await page.getByRole("button", { name: "Aprovar orçamento" }).click();
      await page.getByText(/Decisão registrada pelo cliente no portal/).waitFor();
      assert.equal(await page.getByRole("button", { name: "Aprovar orçamento" }).count(), 0);
      assert.equal(await currentStep.getAttribute("data-state"), "current");
      assert(await currentStep.getByText("Serviço autorizado").isVisible());
      mock.waitForParts();
      await page.reload();
      assert.equal(await currentStep.getAttribute("data-state"), "waiting");
      assert(await currentStep.getByText("Aguardando peças").isVisible());
      mock.finish();
      await page.reload();
      await page.getByText("Entrega registrada", { exact: true }).waitFor();
      assert.equal(await currentStep.getAttribute("data-state"), "recorded");
      await capture(page, "15-ordem-concluida");
      await page.emulateMedia({ media: "print" });
      assert(await page.getByRole("button", { name: "Imprimir ou salvar PDF" }).isHidden());
      assert(await page.getByRole("button", { name: "Enviar solicitação" }).isHidden());
      assert(await page.getByText(/Referência dos 90 dias/).isVisible());
      assert(await page.getByText("Texto sintético para a impressão de teste.").isVisible());
      const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true,
        path: process.env.MCT_BROWSER_ARTIFACTS ? resolve(process.env.MCT_BROWSER_ARTIFACTS, "16-ordem-a4.pdf") : undefined });
      const text = pdf.toString("latin1");
      assert.match(text, /^%PDF/);
      assert.match(text, /\/MediaBox \[0 0 59[45][^ ]* 84[12]/);
      assert(!text.includes(code) && !text.includes(decisionCode));
      mock.revoke();
      await page.reload();
      await page.waitForURL("**/rastreamento");
    });

    await t.test("menu administrativo, tema, formulário por etapas e comunicados", async () => {
      const jwtPart = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
      const expires = Math.floor(Date.now() / 1000) + 3600;
      const jwt = [jwtPart({ alg: "HS256", typ: "JWT" }), jwtPart({ exp: expires, sub: adminId, role: "authenticated" }), "bnN5bnRo"].join(".");
      const authState = { access_token: jwt, refresh_token: "refresh-ficticio", expires_at: expires, user: fixtureUser };
      const desk = await browser.newContext({ viewport: { width: 1440, height: 950 }, colorScheme: "light", reducedMotion: "reduce" });
      const cookie = "base64-" + Buffer.from(JSON.stringify(authState)).toString("base64url");
      await desk.addCookies([{ name: "mct-admin-session", value: cookie, url: app.origin }]);
      const admin = await desk.newPage();
      await admin.goto(app.origin + "/admin");
      await admin.getByRole("heading", { name: "Visão geral" }).waitFor();
      assert(await admin.getByRole("columnheader", { name: "Cliente" }).isVisible());
      assert(await admin.getByRole("link", { name: "Cliente Fictício" }).isVisible());
      assert.equal(await admin.getByRole("link", { name: "Ver todas as ordens" }).getAttribute("href"), "/admin/ordens");
      await capture(admin, "01-dashboard-claro-menu-expandido");
      assert.deepEqual(await accessibilityViolations(admin), []);
      for (const width of measures) {
        await admin.setViewportSize({ width, height: 900 });
        assert.equal(await admin.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, `Painel a ${width}px`);
      }
      await admin.setViewportSize({ width: 390, height: 844 });
      await admin.evaluate(() => { document.documentElement.style.fontSize = "125%"; });
      assert.equal(await admin.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
      await admin.evaluate(() => { document.documentElement.style.removeProperty("font-size"); });
      await admin.setViewportSize({ width: 1440, height: 950 });
      await admin.getByRole("button", { name: "Recolher menu" }).click();
      await admin.reload();
      await admin.getByRole("button", { name: "Expandir menu" }).waitFor();
      await admin.getByRole("button", { name: "Ativar tema escuro" }).click();
      await capture(admin, "02-dashboard-escuro-menu-recolhido");
      assert.deepEqual(await accessibilityViolations(admin), []);
      await admin.getByRole("link", { name: /Ordens abertas/ }).click();
      await admin.waitForURL("**/admin/ordens?status=abertas");
      assert.equal(await admin.locator("select[name=status]").inputValue(), "abertas");
      assert.equal(await admin.locator("html").getAttribute("data-theme"), "dark");
      await admin.getByRole("button", { name: "Ativar tema claro" }).click();
      await admin.setViewportSize({ width: 390, height: 844 });
      const mobile = admin.getByRole("button", { name: "Abrir menu" });
      await mobile.click();
      await admin.getByRole("dialog").waitFor();
      await capture(admin, "03-menu-mobile");
      await admin.keyboard.press("Escape");
      assert(await admin.getByRole("dialog").isHidden());
      await mobile.focus();
      await admin.keyboard.press("Enter");
      await admin.getByRole("dialog").getByRole("link", { name: "Ordens de serviço" }).click();
      assert(await admin.getByRole("dialog").isHidden());
      assert.equal(await admin.evaluate(() => document.body.style.overflow), "");
      await admin.setViewportSize({ width: 1280, height: 900 });
      await admin.getByRole("link", { name: "Nova ordem" }).click();
      const continueStep = admin.getByRole("button", { name: "Continuar" });
      await admin.getByRole("radio", { name: "Novo cliente" }).check();
      await admin.getByLabel("Nome completo").fill("Cliente Fictício");
      await admin.getByLabel("Telefone com DDD").fill("(11) 99903-8155");
      await capture(admin, "04-cadastro-cliente");
      await continueStep.click();
      await admin.getByLabel("Tipo", { exact: true }).fill("Notebook");
      await admin.getByLabel("Modelo").fill("Modelo fictício");
      await capture(admin, "05-cadastro-equipamento");
      await continueStep.click();
      await admin.getByLabel("Problema relatado").fill("Problema fictício de teste");
      await admin.getByLabel("Acessórios recebidos").fill("Carregador fictício");
      await capture(admin, "06-recebimento");
      await continueStep.click();
      await capture(admin, "07-revisao-ordem");
      await admin.getByRole("button", { name: "Voltar", exact: true }).click();
      assert.equal(await admin.getByLabel("Acessórios recebidos").inputValue(), "Carregador fictício");
      await continueStep.click();
      await admin.getByRole("button", { name: "Confirmar e criar OS" }).click();
      assert.match(await admin.getByLabel("PIN de acesso desta ordem").inputValue(), /^[0-9]{8}$/);
      await admin.getByRole("link", { name: "Abrir ordem de serviço" }).click();
      await admin.waitForURL("**/admin/ordens/" + orderId + "?criada=1");
      await admin.getByText(/Ordem criada/).waitFor();
      assert(await admin.getByText("Retirada, devolução e armazenamento", { exact: true }).isVisible());
      assert(await admin.getByText("Backup dos arquivos do equipamento", { exact: true }).isVisible());
      await capture(admin, "08-ordem-administrativa");
      await admin.getByText("Redefinir PIN de acesso", { exact: true }).click();
      admin.once("dialog", (dialog) => dialog.accept());
      await admin.getByRole("button", { name: "Redefinir PIN", exact: true }).click();
      const reissuedPin = await admin.getByLabel("PIN de acesso desta ordem").inputValue();
      assert.match(reissuedPin, /^[0-9]{8}$/);
      await admin.reload();
      await admin.getByText("Acompanhamento do cliente", { exact: true }).waitFor();
      assert.equal(await admin.getByLabel("PIN de acesso desta ordem").count(), 0);
      for (let repeat = 0; repeat < 2; repeat++) {
        await admin.getByRole("button", { name: "Mostrar código e link" }).click();
        const shared = admin.getByLabel("Código de rastreamento");
        await shared.waitFor();
        assert.equal(await shared.inputValue(), code);
        const whatsapp = new URL(await admin.getByRole("link", { name: "Compartilhar acompanhamento" }).getAttribute("href"));
        assert.equal(whatsapp.pathname, "/5511999038155");
        assert(whatsapp.searchParams.get("text").includes("/rastreamento/acesso#" + code));
        assert(!whatsapp.searchParams.get("text").includes(reissuedPin));
        await admin.reload();
      }
      await admin.goto(app.origin + "/admin/ordens/nova");
      await admin.getByLabel("Nome, telefone ou CPF").fill("Cliente");
      await admin.getByRole("button", { name: "Pesquisar" }).click();
      await admin.getByRole("button", { name: /Cliente Fictício/ }).click();
      await capture(admin, "04a-selecao-cliente");
      await continueStep.click();
      await admin.getByRole("button", { name: /Marca fictícia/ }).click();
      await capture(admin, "05a-selecao-equipamento");
      await admin.getByRole("link", { name: "Comunicados", exact: true }).click();
      await admin.getByLabel("Título", { exact: true }).first().fill("Aviso fictício de recesso");
      await admin.getByLabel("Descrição", { exact: true }).first().fill("O atendimento de teste retorna na segunda-feira.");
      await admin.getByRole("heading", { name: "Aviso fictício de recesso" }).waitFor();
      await capture(admin, "09-comunicados");
      await admin.goto(app.origin + "/admin/ordens?pendencia=proxima");
      assert.equal(await admin.getByLabel("Pendência").inputValue(), "proxima");
      assert(await admin.getByRole("link", { name: sample.number }).isVisible());
      assert.equal(await admin.getByRole("link", { name: "Cliente Fictício" }).getAttribute("href"), `/admin/clientes/${customerId}`);
      for (const theme of ["light", "dark"]) {
        for (const [path, name] of [["/admin", "visao-geral"], ["/admin/ordens?pendencia=proxima", "ordens"], ["/admin/equipamentos", "equipamentos"]]) {
          await admin.goto(app.origin + path);
          await admin.evaluate((value) => { document.documentElement.dataset.theme = value; }, theme);
          await admin.getByRole("link", { name: "Cliente Fictício" }).waitFor({ state: "visible" });
          await capture(admin, `${name}-${theme}`);
          await admin.setViewportSize({ width: 320, height: 900 });
          assert.equal(await admin.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
          await admin.setViewportSize({ width: 1280, height: 900 });
        }
      }
      await admin.goto(app.origin + "/admin/ordens?status=abertas&ordem=inversa");
      await admin.getByRole("link", { name: "Próxima" }).click();
      await admin.getByText("Página 2 de 3").waitFor();
      const filters = new URL(admin.url()).searchParams;
      assert.equal(filters.get("status"), "abertas");
      assert.equal(filters.get("ordem"), "inversa");
      assert.equal(filters.get("p"), "2");
      mock.setAdmin(false);
      await admin.goto(app.origin + "/admin/ordens");
      await admin.waitForURL("**/admin/login");
      assert.equal(await admin.getByText("Cliente Fictício").count(), 0);
      mock.setAdmin(true);
      await admin.goto(app.origin + "/admin/configuracoes");
      await admin.getByRole("heading", { name: "Guarda e armazenamento" }).waitFor();
      assert.equal(await admin.locator("html").getAttribute("data-theme"), "light");
      assert(await admin.getByText(/Cobrança desabilitada.*2,50/).isVisible());
      assert(await admin.getByText("Identificação legal pendente.", { exact: true }).isVisible());
      assert.equal(await admin.getByRole("button", { name: "Publicar versão", exact: true }).count(), 0);
      assert.deepEqual(await accessibilityViolations(admin), [], "Configurações no tema claro");
      await capture(admin, "17-configuracoes-comerciais");
      await admin.getByRole("button", { name: "Ativar tema escuro" }).click();
      assert.equal(await admin.locator("html").getAttribute("data-theme"), "dark");
      assert.deepEqual(await accessibilityViolations(admin), [], "Configurações no tema escuro");
      await admin.setViewportSize({ width: 320, height: 844 });
      assert.equal(await admin.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
      await desk.close();
    });

    await t.test("auditoria axe em ambos os temas", async (subtest) => {
      if (!process.env.MCT_AXE_SCRIPT) {
        subtest.skip("Axe externo não configurado.");
        return;
      }
      const results = [];
      for (const path of ["/", "/rastreamento"]) {
        await page.goto(app.origin + path);
        for (const colorScheme of ["light", "dark"]) {
          await page.evaluate(() => {
            localStorage.removeItem("mcostatech-theme");
            document.documentElement.removeAttribute("data-theme");
          });
          await page.emulateMedia({ colorScheme });
          results.push({ path, colorScheme, violations: await accessibilityViolations(page) });
        }
      }
      console.log("Axe", JSON.stringify(results));
      assert(results.every((result) => result.violations.length === 0));
    });

    assert.deepEqual(hydration, []);
    await context.close();
  } finally {
    if (browser) await browser.close();
    app?.close();
    noConfigApp?.close();
    mock.service.closeAllConnections();
    mock.service.close();
  }
});
