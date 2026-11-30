// Teste ponta a ponta no modo demonstração. Uso: node tests/e2e.mjs http://localhost:8787
import { chromium } from "playwright";
const base = process.argv[2] || "http://localhost:8787";
const out = process.argv[3] || "/tmp";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error" && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
const step = (s) => console.log("•", s);

await page.goto(`${base}/catalogo.html?tipo=chuteira`, { waitUntil: "networkidle" });
step(`catálogo chuteiras: ${await page.locator(".card").count()} cards`);
await page.check('input[name="linha"][value="society"]');
await page.waitForTimeout(300);
step(`filtro society: ${await page.locator(".card").count()} cards; url=${new URL(page.url()).search}`);
await page.screenshot({ path: `${out}/catalogo.png`, fullPage: true });

await page.goto(`${base}/catalogo.html?q=retro`, { waitUntil: "networkidle" });
step(`busca "retro": ${await page.locator(".card").count()} cards`);

await page.goto(`${base}/produto.html?p=camisa-brasil-i-2026`, { waitUntil: "networkidle" });
await page.click("button[type=submit]");
step(`erro sem tamanho: "${await page.locator("#size-error").textContent()}"`);
await page.locator('label.size:has-text("M")').first().click();
await page.click('[data-step="1"]');
await page.click("button[type=submit]");
await page.waitForTimeout(1200);
step(`gaveta aberta: ${await page.locator("#carrinho").getAttribute("data-open")}; contador=${await page.locator("[data-cart-count]").textContent()}`);
await page.screenshot({ path: `${out}/drawer.png` });
await page.keyboard.press("Escape");
await page.click("[data-open-guide]");
await page.waitForTimeout(200);
step(`guia aberto: ${await page.locator("#guia").evaluate((d) => d.open)}`);
await page.screenshot({ path: `${out}/produto-guia.png` });
await page.keyboard.press("Escape");
await page.screenshot({ path: `${out}/produto.png`, fullPage: true });

await page.goto(`${base}/checkout.html`, { waitUntil: "networkidle" });
await page.click("[data-submit]");
step(`erros de validação: ${await page.locator('[aria-invalid="true"]').count()}`);
await page.fill("#coupon", "BEMVINDO10"); await page.click("[data-apply-coupon]");
await page.waitForTimeout(200);
step(`cupom: ${await page.locator("[data-coupon-ok]").textContent()} | totais: ${(await page.locator("[data-totals]").innerText()).replace(/\n/g, " ")}`);
await page.fill("#name", "Matheus Teste"); await page.fill("#email", "teste@exemplo.com"); await page.fill("#phone", "11912345678");
await page.fill("#cep", "06454000"); await page.fill("#street", "Alameda Rio Negro"); await page.fill("#number", "100");
await page.fill("#neighborhood", "Alphaville"); await page.fill("#city", "Barueri"); await page.fill("#state", "SP");
await page.check('input[name="method"][value="whatsapp"]'); await page.check('input[name="terms"]');
await page.screenshot({ path: `${out}/checkout.png`, fullPage: true });
await page.click("[data-submit]");
await page.waitForURL(/pedido\.html/);
await page.waitForTimeout(500);
step(`pedido: ${await page.locator("h1").first().textContent()} | ${await page.locator(".status").first().textContent()}`);
await page.screenshot({ path: `${out}/pedido.png`, fullPage: true });

await page.goto(`${base}/admin.html`, { waitUntil: "networkidle" });
await page.click('[data-tab="produtos"]'); await page.waitForTimeout(300);
step(`admin produtos: ${await page.locator("tbody tr").count()} linhas`);
await page.click("[data-edit]"); await page.waitForTimeout(200);
await page.screenshot({ path: `${out}/admin-edit.png` });
await page.keyboard.press("Escape");
await page.screenshot({ path: `${out}/admin.png`, fullPage: true });

await page.goto(`${base}/guia-de-tamanhos.html`, { waitUntil: "networkidle" });
await page.goto(`${base}/produto.html?p=nao-existe`, { waitUntil: "networkidle" });
step(`produto inexistente: ${await page.locator("h2").first().textContent()}`);
await page.goto(`${base}/produto.html?p=<script>alert(1)</script>`, { waitUntil: "networkidle" });
step(`slug malicioso tratado: ${await page.locator(".empty h2").first().textContent()}`);

const m = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mp = await m.newPage();
mp.on("pageerror", (e) => errors.push(`mobile pageerror: ${e.message}`));
await mp.goto(`${base}/`, { waitUntil: "networkidle" }); await mp.waitForTimeout(800);
await mp.screenshot({ path: `${out}/m-home.png`, fullPage: true });
const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth);
step(`mobile overflow horizontal: ${overflow}px`);
await mp.goto(`${base}/produto.html?p=chuteira-campo-velocity-fg`, { waitUntil: "networkidle" });
await mp.screenshot({ path: `${out}/m-produto.png`, fullPage: true });
await mp.goto(`${base}/checkout.html`, { waitUntil: "networkidle" });
await mp.screenshot({ path: `${out}/m-checkout.png`, fullPage: true });

console.log("ERROS:", errors.length ? errors : "nenhum");
await b.close();
