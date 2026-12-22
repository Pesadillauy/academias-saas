// Carga el material de publicidad en /admin/contenido. No publica nada.
// Uso: CONTENIDO_CLAVE=... node scripts/cargar-contenido.mjs <carpeta con catalogo.json> [https://noxpory.com/academias]
import fs from "node:fs";
import path from "node:path";

const [carpeta, sitio = "https://noxpory.com/academias"] = process.argv.slice(2);
if (!carpeta || !process.env.CONTENIDO_CLAVE) { console.error("Falta la carpeta o CONTENIDO_CLAVE"); process.exit(1); }
const url = `${sitio}/api/contenido/cargar`, headers = { Authorization: `Bearer ${process.env.CONTENIDO_CLAVE}` };
const catalogo = JSON.parse(fs.readFileSync(path.join(carpeta, "catalogo.json"), "utf8"));
const rutas = [...new Set(catalogo.piezas.flatMap((p) => [...p.archivos.map((a) => a.ruta), ...(p.portada ? [p.portada] : [])]))];
const faltan = rutas.filter((r) => !fs.existsSync(path.join(carpeta, r)));
if (faltan.length) { console.error("Faltan archivos:", faltan.join(", ")); process.exit(1); }

async function pedir(destino, opciones) {
  const r = await fetch(destino, opciones);
  const texto = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${texto.slice(0, 600)}`);
  return JSON.parse(texto);
}
let listos = 0;
const cola = [...rutas];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let r = cola.shift(); r; r = cola.shift()) {
    await pedir(`${url}?ruta=${encodeURIComponent(r)}`, { method: "PUT", headers, body: fs.readFileSync(path.join(carpeta, r)) });
    console.log(`${++listos}/${rutas.length} ${r}`);
  }
}));
console.log(await pedir(url, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify(catalogo) }));
