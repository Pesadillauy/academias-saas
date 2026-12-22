import { chromium } from "playwright";
const B = "http://localhost:3000", S = "/tmp/shots";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const nuevo = async () => (await browser.newContext({ viewport: { width: 1280, height: 860 }, locale: "es-UY" })).newPage();
const foto = async (p, n, full = true) => { await p.waitForLoadState("networkidle"); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300); await p.screenshot({ path: `${S}/${n}.png`, fullPage: full }); console.log("ok", n); };
const login = async (p, email) => { await p.goto(`${B}/ingresar`); await p.fill("input[name=email]", email); await p.fill("input[name=clave]", process.env.DEMO_CLAVE); await p.click("button[type=submit]"); await p.waitForURL((u) => !u.pathname.includes("/ingresar")); };

const p = await nuevo();
await p.goto(B); await foto(p, "01-inicio");
await p.goto(`${B}/explorar`); await foto(p, "02-catalogo");
await p.goto(`${B}/explorar?rubro=unas`); await foto(p, "03-catalogo-unas");
await p.goto(`${B}/a/fade-lab`); await foto(p, "04-academia-fade-lab");
await p.goto(`${B}/a/fade-lab/fade-desde-cero`); await foto(p, "05-ficha-curso");
await p.goto(`${B}/planes`); await foto(p, "06-planes");

await login(p, "alumna@demo.com");
await p.goto(`${B}/a/fade-lab/fade-desde-cero`);
await p.click("text=Empezar ahora"); await p.waitForURL(/\/aula\//);
await foto(p, "07-aula-modulo1-quiz");
await p.locator("label", { hasText: "El 0,5 o sin peine" }).click();
await p.locator("label", { hasText: "Dejar la piel al ras" }).click();
await p.click("text=Enviar respuestas"); await p.waitForSelector("text=Cumplido");
await foto(p, "08-quiz-aprobado");
await p.reload(); await p.click("text=Siguiente módulo");
await p.waitForSelector("text=Elegí hasta");
await p.setInputFiles("input[type=file]", "/tmp/e2e/fade.jpg");
await p.fill("textarea", "Mi primer fade, me costó la transición en la nuca.");
await foto(p, "09-entrega-lista-para-enviar");
await p.click("text=Enviar a revisión"); await p.waitForSelector("text=En revisión");
await foto(p, "10-entrega-en-revision");

const d = await nuevo();
await login(d, "docente@demo.com");
await d.goto(`${B}/panel`); await foto(d, "11-panel-creador");
await d.goto(`${B}/panel/entregas`); await foto(d, "12-cola-de-revision");
await d.fill("textarea", "Buen arranque. La transición entre el 1 y el 2 quedó marcada: repasá con el peine en ángulo.");
await d.click("button:has-text('rehacer')"); await d.waitForLoadState("networkidle");
await d.goto(`${B}/panel/cursos`); await foto(d, "13-mis-cursos");
const cursoHref = await d.locator("a[href^='/panel/cursos/']").filter({ hasText: "Fade desde cero" }).first().getAttribute("href").catch(() => null);
if (cursoHref) { await d.goto(B + cursoHref); await foto(d, "14-editor-curso"); }
await d.goto(`${B}/panel/vivos`); await foto(d, "15-vivos");
await d.goto(`${B}/panel/academia/marca`); await foto(d, "16-marca-academia");

await p.reload(); await foto(p, "17-alumna-ve-feedback-rehacer");
await p.goto(`${B}/a/fade-lab/barba-perfecta`); await p.click("text=Comprar curso"); await p.waitForURL(/checkout\/demo/);
await foto(p, "18-checkout-demo");
await p.click("text=Simular pago aprobado"); await p.waitForURL(/retorno/); await foto(p, "19-pago-confirmado");
await d.goto(`${B}/panel/ingresos`); await foto(d, "20-ingresos-creador");
await p.goto(`${B}/mi-aprendizaje`); await foto(p, "21-mi-aprendizaje");

const m = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, locale: "es-UY" })).newPage();
await m.goto(B); await foto(m, "22-movil-inicio", false);
await m.goto(`${B}/a/fade-lab/fade-desde-cero`); await foto(m, "23-movil-curso", false);
await browser.close();
