// Transmite una clase de verdad en una copia local y le corta la señal a propósito.
// Uso: node --env-file=.env.local scripts/vivo/probar.mjs <prueba> [turno]   (ver docs/13-vivos.md)
// Con las claves de Cloudflare o el reparto simulado prueba esa forma de transmitir; sin ellas, la directa.
// Nunca contra la base real: crea alumnos de prueba y reinicia el servidor.
import { execFileSync, spawn } from "node:child_process";
import http from "node:http";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!/127\.0\.0\.1|localhost/.test(url ?? "")) throw new Error("Solo corre contra una copia local de la base.");
const CLAVE = process.env.DEMO_CLAVE, TURNO = Number(process.argv[3] ?? 0), APP = 3000 + TURNO, PUERTA = 3100 + TURNO, SITIO = `http://localhost:${PUERTA}`;
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };

// --- Servidor y puerta de entrada: la puerta deja simular que el servidor no responde.
let servidor, caido = false;
async function encender() {
  servidor = spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", String(APP)], { stdio: "ignore", env: process.env });
  for (let i = 0; i < 60; i++) { if (await fetch(`http://localhost:${APP}/ingresar`).then((r) => r.ok, () => false)) return; await dormir(500); }
  throw new Error("El servidor no arrancó");
}
const apagar = () => new Promise((r) => { servidor.once("exit", r); servidor.kill("SIGKILL"); });
const puerta = http.createServer((req, res) => {
  const fallar = () => { if (!res.headersSent) res.writeHead(502, { "content-type": "text/html" }); res.end("<h1>502</h1>"); };
  if (caido) return fallar();
  const p = http.request({ port: APP, path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); r.on("error", () => res.destroy()); });
  p.on("error", fallar);
  res.on("close", () => p.destroy());
  req.pipe(p);
});
/** Corta (o vuelve a dar) el paso del video: lo que pasa cuando el celular se queda sin señal. */
const senal = (si) => { execFileSync("sudo", ["iptables", si ? "-D" : "-I", "OUTPUT", "-p", "udp", "!", "--dport", "53", "-m", "owner", "--gid-owner", String(process.getgid()), "-j", "DROP"], { stdio: "ignore" }); };

// --- Personas
async function cuenta(correo) {
  const galletas = new Map();
  const c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { cookies: { getAll: () => [...galletas].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach((x) => galletas.set(x.name, x.value)) } });
  ok(await c.auth.signInWithPassword({ email: correo, password: CLAVE }));
  return { db: c, cookies: [...galletas].map(([name, value]) => ({ name, value, url: SITIO })) };
}
async function persona(users, correo) {
  const ya = users.find((u) => u.email === correo);
  const { user } = ya ? ok(await admin.auth.admin.updateUserById(ya.id, { password: CLAVE })) : ok(await admin.auth.admin.createUser({ email: correo, password: CLAVE, email_confirm: true, user_metadata: { nombre: correo.split("@")[0] } }));
  return { id: user.id, ...(await cuenta(correo)) };
}
/** Cada turno tiene su docente y sus alumnos: así varias pruebas corren a la vez sin pisarse. */
async function gente(n, curso) {
  const { users } = ok(await admin.auth.admin.listUsers({ perPage: 1000 }));
  const doc = await persona(users, `vivo-docente${TURNO}@demo.com`);
  ok(await admin.from("academia_miembros").upsert({ academia_id: curso.academia_id, perfil_id: doc.id, rol: "instructor" }));
  const alumnos = await Promise.all(Array.from({ length: n }, async (_, i) => {
    const c = await persona(users, `vivo-alumno${TURNO}-${i}@demo.com`);
    ok(await c.db.rpc("inscribirme", { p_curso: curso.id }));
    return c;
  }));
  return [doc, alumnos];
}

const navegador = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--disable-features=WebRtcHideLocalIpsWithMdns", "--autoplay-policy=no-user-gesture-required"] });
async function pantalla(c) {
  const ctx = await navegador.newContext({ viewport: { width: 420, height: 800 }, permissions: ["camera", "microphone"] });
  await ctx.addCookies([...c.cookies, { name: "pulso_idioma", value: "es", url: SITIO }]);
  await ctx.addInitScript(() => { const O = window.RTCPeerConnection; window.pcs = []; window.RTCPeerConnection = class extends O { constructor(...a) { super(...a); window.pcs.push(this); } }; });
  return ctx.newPage();
}
/** Anota cada 250 ms si la imagen avanzó: así se mide cada corte tal como lo ve la persona. */
const vigia = () => {
  window.cortes = []; let antes = -1, desde = performance.now(), quieto = false;
  setInterval(() => {
    const v = document.querySelector("video.otro") ?? [...document.querySelectorAll("video")].find((x) => x.srcObject), t = v?.currentTime ?? -1, q = v?.getVideoPlaybackQuality?.().totalVideoFrames ?? -1;
    const n = performance.now(), avanza = v && q !== antes && t > 0;
    if (avanza) { if (quieto) { window.cortes.push(Math.round((n - desde) / 100) / 10); quieto = false; } desde = n; antes = q; }
    else if (n - desde > 1500) quieto = true;
    window.imagen = { quieto, hace: Math.round((n - desde) / 1000), alto: v?.videoHeight ?? 0, estado: [...document.querySelectorAll('[role="status"],[role="alert"]')].map((x) => x.textContent).filter(Boolean).join(" | ") };
  }, 250);
};
const ver = (p) => p.evaluate(() => ({ ...window.imagen, cortes: window.cortes }));

async function clase(n, conFecha = false) {
  const datos = ok(await admin.from("cursos").select("id, academia_id").eq("slug", "fade-desde-cero").single()), curso = datos.id;
  const [doc, alumnos] = await gente(n, datos);
  await admin.from("sesiones_vivo").update({ estado: "finalizada" }).eq("estado", "en_curso").eq("anfitrion_id", doc.id);
  const docente = await pantalla(doc);
  let programada, vistaTemprana;
  if (conFecha) {
    programada = ok(await admin.from("sesiones_vivo").insert({ academia_id: datos.academia_id, curso_id: curso, anfitrion_id: doc.id, titulo: "Clase con fecha", inicia_en: new Date(Date.now() + 600000).toISOString(), proveedor: "directo", capacidad: 5 }).select("id").single()).id;
    vistaTemprana = await pantalla(alumnos[0]);
    await vistaTemprana.goto(`${SITIO}/aula/${curso}/vivo/${programada}`);
    console.log("  antes de empezar, el alumno ve:", (await vistaTemprana.locator(".liveForm").textContent()).slice(0, 90));
  }
  await docente.goto(`${SITIO}/panel/vivos${programada ? `?sesion=${programada}` : ""}`);
  if (!programada) await docente.locator("select").first().selectOption(curso);
  await docente.getByRole("button", { name: "Activar cámara y micrófono" }).click();
  await docente.locator(".goLive:not([disabled])").click();
  await docente.locator(".liveCamera .on").waitFor();
  const { id } = ok(await admin.from("sesiones_vivo").select("id").eq("anfitrion_id", doc.id).eq("estado", "en_curso").single());
  if (conFecha) {
    if (id !== programada) throw new Error("Se abrió otra clase en vez de la programada");
    await vistaTemprana.getByRole("button", { name: "Ver clase en vivo" }).waitFor({ timeout: 15000 });
    console.log("  el alumno que esperaba se enteró solo de que empezó");
  }
  const vistas = [];
  let entrados = 0;
  const sumar = async () => {
    const p = await pantalla(alumnos[entrados++]), t = Date.now();
    vistas.push(p);
    await p.goto(`${SITIO}/aula/${curso}/vivo/${id}`);
    await p.evaluate(vigia);
    await p.getByRole("button", { name: "Ver clase en vivo" }).click();
    const entro = await p.waitForFunction(() => window.imagen?.alto && !window.imagen.quieto, null, { timeout: 12000 }).then(() => true, () => false);
    return { entro, segundos: (Date.now() - t) / 1000, ...(await ver(p)) };
  };
  return { id, curso, docente, vistas, sumar,
    resumen: async () => ({ enLaBase: ok(await admin.from("sesiones_vivo").select("estado").eq("id", id).single()).estado, docente: await docente.locator(".liveCamera > span").textContent(), alumnos: await Promise.all(vistas.map(ver)) }) };
}
async function conAlumnos(n) { const c = await clase(n); await Promise.all(Array.from({ length: n }, () => c.sumar())); await dormir(3000); return c; }

const resumir = (r) => `  base: ${r.enLaBase} · docente: ${r.docente}\n` + r.alumnos.map((a) => `  ${JSON.stringify(a)}`).join("\n");

const CUANTOS = Number(process.env.CUANTOS ?? 6);
const PRUEBAS = {
  async sumar() { const c = await clase(CUANTOS); for (let i = 1, r; i <= CUANTOS && r?.entro !== false; i++) { r = await c.sumar(); console.log(`  alumno ${i}:`, JSON.stringify(r)); } await dormir(8000); console.log(resumir(await c.resumen())); },
  async servidor() { const c = await conAlumnos(3); caido = true; await dormir(12000); caido = false; await dormir(12000); console.log(resumir(await c.resumen())); },
  async publicar() { const c = await conAlumnos(3); await apagar(); await encender(); await dormir(20000); console.log(resumir(await c.resumen())); },
  async corte() { const c = await conAlumnos(3); senal(false); await dormir(8000); senal(true); await dormir(20000); console.log(resumir(await c.resumen())); },
  async fecha() { const c = await clase(1, true); console.log("  entra:", JSON.stringify(await c.sumar())); },
  async camara() {
    const c = await conAlumnos(1);
    await c.docente.evaluate(() => { const t = document.querySelector("video").srcObject.getVideoTracks()[0]; t.stop(); t.onended(); });
    await dormir(4000);
    await c.docente.getByRole("button", { name: "Volver a prenderla" }).click();
    await dormir(5000); console.log(resumir(await c.resumen()));
  },
  /** El docente pierde el navegador y vuelve a empezar: no tiene que esperar ni queda una clase fantasma. */
  async docentecae() {
    const c = await conAlumnos(1);
    await c.docente.context().setOffline(true); await c.docente.context().close();
    await dormir(27000);
    const d = await clase(1); console.log("  nueva clase abierta:", d.id !== c.id, JSON.stringify(await d.sumar()));
  },
  /** Videollamada de mentoría: el servidor se reinicia y después se corta la señal. */
  async mentoria() {
    const curso = ok(await admin.from("cursos").select("id, academia_id").eq("slug", "fade-desde-cero").single());
    const [doc, [alu]] = await gente(1, curso);
    const m = ok(await admin.from("mentorias").upsert({ academia_id: curso.academia_id, docente_id: doc.id, duracion_min: 30, precio_centavos: 100000, moneda: "UYU" }, { onConflict: "academia_id,docente_id" }).select("id").single());
    const o = ok(await admin.from("ordenes").insert({ comprador_id: alu.id, academia_id: curso.academia_id, tipo: "mentoria", monto_centavos: 100000, moneda: "UYU", proveedor: "demo", estado: "pagada" }).select("id").single());
    const r = ok(await admin.from("mentoria_reservas").insert({ mentoria_id: m.id, docente_id: doc.id, alumno_id: alu.id, orden_id: o.id, estado: "confirmada", inicia_en: new Date().toISOString(), termina_en: new Date(Date.now() + 1800000).toISOString() }).select("id").single());
    const dos = await Promise.all([doc, alu].map(async (x) => { const p = await pantalla(x); await p.goto(`${SITIO}/mentorias/${r.id}/sala`); await p.evaluate(vigia); await p.getByRole("button", { name: "Entrar", exact: true }).click(); return p; }));
    const mostrar = async (que) => { for (const p of dos) console.log(`  ${que}:`, JSON.stringify(await ver(p))); };
    await dormir(9000); await mostrar("conectados");
    await apagar(); await encender(); await dormir(12000); await mostrar("servidor reiniciado");
    senal(false); await dormir(25000); senal(true); await dormir(18000); await mostrar("25 s sin señal");
  },
  /** Con reparto: el docente cambia de red. Los alumnos tienen que pasarse solos a su nueva transmisión. */
  async docentered() {
    const c = await conAlumnos(3);
    await c.docente.evaluate(() => window.pcs.at(-1).close());
    await c.docente.evaluate(() => { const p = window.pcs.at(-1); p.dispatchEvent(new Event("connectionstatechange")); });
    await dormir(15000); console.log(resumir(await c.resumen()));
  },
  async sinfin() { const c = await conAlumnos(2); await c.docente.getByRole("button", { name: "Finalizar clase" }).click(); await c.docente.getByRole("button", { name: "Sí, finalizar para todos" }).click(); await dormir(4000); for (const v of c.vistas) console.log("  alumno ve:", (await v.locator(".pl-cierre h1").textContent().catch(() => "nada"))); },
  async cortelargo() { const c = await conAlumnos(3); senal(false); caido = true; await dormir(40000); caido = false; senal(true); await dormir(25000); console.log(resumir(await c.resumen())); },
};

await new Promise((r) => puerta.listen(PUERTA, r));
await encender();
try {
  const p = process.argv[2];
  console.log(`== ${p}`);
  await PRUEBAS[p]().catch((e) => console.log("  FALLÓ", e.message.split("\n")[0]));
} finally { try { senal(true); } catch {} await navegador.close(); await apagar(); puerta.close(); puerta.closeAllConnections(); }
