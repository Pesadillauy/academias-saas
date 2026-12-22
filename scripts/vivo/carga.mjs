// Muchas clases a la vez contra una copia local: ¿aguanta el servidor? El video no pasa por él, solo los avisos y el chat.
// Uso: node --env-file=.env.local scripts/vivo/carga.mjs 25 50 100   (con el servidor ya prendido en el puerto 3000)
import { readFileSync } from "node:fs";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, APP = "http://localhost:3000", SEGUNDOS = 15;
if (!/127\.0\.0\.1|localhost/.test(url ?? "")) throw new Error("Solo corre contra una copia local de la base.");
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data; };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
async function persona(correo) {
  await admin.auth.admin.createUser({ email: correo, password: process.env.DEMO_CLAVE, email_confirm: true, user_metadata: { nombre: "Carga" } });
  const g = new Map(), c = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { cookies: { getAll: () => [...g].map(([name, value]) => ({ name, value })), setAll: (l) => l.forEach((x) => g.set(x.name, x.value)) } });
  const { user } = ok(await c.auth.signInWithPassword({ email: correo, password: process.env.DEMO_CLAVE }));
  return { id: user.id, db: c, cookie: [...g].map(([k, v]) => `${k}=${v}`).join("; ") };
}
const curso = ok(await admin.from("cursos").select("id, academia_id").eq("slug", "fade-desde-cero").single());
const docente = await persona("carga-docente@demo.com");
ok(await admin.from("academia_miembros").upsert({ academia_id: curso.academia_id, perfil_id: docente.id, rol: "instructor" }));
const alumnos = await Promise.all([0, 1, 2, 3].map((i) => persona(`carga-${i}@demo.com`)));
for (const a of alumnos) ok(await a.db.rpc("inscribirme", { p_curso: curso.id }));
const cpu = (pid) => { const f = readFileSync(`/proc/${pid}/stat`, "utf8").split(") ")[1].split(" "); return (Number(f[11]) + Number(f[12])) / 100; };
const pid = process.env.PID_APP;

for (const salas of process.argv.slice(2).map(Number)) {
  const filas = ok(await admin.from("sesiones_vivo").insert(Array.from({ length: salas }, () => ({ academia_id: curso.academia_id, curso_id: curso.id, anfitrion_id: docente.id, titulo: "Carga", inicia_en: new Date().toISOString(), proveedor: "directo", estado: "en_curso", capacidad: 5 }))).select("id"));
  const tiempos = [], fin = Date.now() + SEGUNDOS * 1000; let fallas = 0, pedidos = 0;
  const pedir = async (quien, datos) => {
    const t = Date.now();
    try { const r = await fetch(`${APP}/api/directo`, { method: "POST", headers: { "content-type": "application/json", "x-academias": "directo", cookie: quien.cookie }, body: JSON.stringify(datos) }); pedidos++; if (!r.ok && r.status !== 429) fallas++; await r.text(); if (datos.op === "chat") tiempos.push(Date.now() - t); }
    catch { fallas++; }
  };
  const repetir = async (f, cada) => { await dormir(Math.random() * 4000); while (Date.now() < fin) { await f(); await dormir(cada); } };
  const c0 = pid && cpu(pid);
  await Promise.all(filas.flatMap(({ id }) => [
    repetir(() => pedir(docente, { op: "esperar", sesion: id }), 50), repetir(() => pedir(docente, { op: "chat", sesion: id }), 4500),
    ...alumnos.flatMap((a) => { const cliente = crypto.randomUUID(); return [repetir(() => pedir(a, { op: "ver", sesion: id, cliente, conectado: true }), 50), dormir(5000).then(() => repetir(() => pedir(a, { op: "chat", sesion: id }), 4500))]; }),
  ]));
  tiempos.sort((a, b) => a - b);
  console.log(`${salas} clases (${salas * 5} personas): ${pedidos} pedidos, ${fallas} fallas, chat típico ${tiempos[tiempos.length >> 1]} ms, el más lento de cada 100: ${tiempos[Math.floor(tiempos.length * 0.99)]} ms${pid ? `, procesador ${Math.round(((cpu(pid) - c0) / SEGUNDOS) * 100)} %` : ""}`);
  await admin.from("sesiones_vivo").delete().in("id", filas.map((f) => f.id));
}
