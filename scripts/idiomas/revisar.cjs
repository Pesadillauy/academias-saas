/**
 * npm run textos: lista los textos que todavía no están en portugués, con el archivo donde aparecen.
 * Los que van igual en los dos idiomas (o no se muestran) se anotan en `src/idiomas/sin-traducir.json`.
 */
const fs = require("node:fs");
const path = require("node:path");
const { RAIZ, leer } = require("./diccionario.cjs");
const { buscarTextos, traduccionDe } = require("./textos.cjs");
const { traducir } = require("./traducir.cjs");

/** Pantallas que usa solo el equipo de PulsoLook, y código que no muestra textos. */
const AFUERA = /^src\/(idiomas|adaptadores|app\/\(admin\)|app\/api|app\/laboratorio|app\/probar-camara|componentes\/contenido)\/|^src\/(acciones\/(admin|contenido)|(dominio|servicios)\/contenido|lib\/env)\.ts$|\.test\.tsx?$/;
/** Valores internos: palabras en minúscula y sin acentos, rutas, códigos, dibujos, clases y consultas a la base. */
const INTERNO = /^[a-z0-9_./:#%?&=-]+$|^\S*[/_[\]{}<>=;]\S*$|^#|^https?:|^[A-Z]{1,3}[A-Z0-9_]*$|^M-?\d|\b(bg|text)-\w+-|^(\*|, |id, )/;

function revisar() {
  const diccionario = leer();
  const callados = new Set(JSON.parse(fs.readFileSync(path.join(RAIZ, "src/idiomas/sin-traducir.json"), "utf8")));
  const faltan = [], fijos = [], usadas = new Set();
  for (const f of fs.readdirSync(path.join(RAIZ, "src"), { recursive: true }).sort()) {
    const archivo = `src/${f.replaceAll("\\", "/")}`;
    if (!/\.tsx?$/.test(archivo) || AFUERA.test(archivo)) continue;
    const codigo = fs.readFileSync(path.join(RAIZ, archivo), "utf8");
    for (const t of buscarTextos(codigo, archivo).lista) {
      usadas.add(t.clave).add(`${archivo}::${t.clave}`);
      if (traduccionDe(diccionario, archivo, t) !== undefined || callados.has(t.clave)) continue;
      if (INTERNO.test(t.clave) && t.tipo !== "jsx") continue;
      faltan.push({ archivo, ...t });
    }
    for (const t of traducir(codigo, archivo, diccionario).fijos) fijos.push({ archivo, ...t });
  }
  return { faltan, fijos, sobran: Object.keys(diccionario).filter((k) => !usadas.has(k)) };
}

if (require.main === module) {
  const { faltan, fijos, sobran } = revisar();
  for (const t of faltan) console.log(`${t.archivo}:${t.linea}\t${JSON.stringify(t.clave)}`);
  for (const t of fijos) console.log(`${t.archivo}:${t.linea}\tQueda siempre en español porque se lee al cargar el archivo: pasalo a una función.\t${JSON.stringify(t.clave)}`);
  console.log(`\nFaltan traducir ${faltan.length}. Fijos en español: ${fijos.length}. Traducciones que ya no se usan: ${sobran.length}${process.argv.includes("--sobran") ? `\n${sobran.join("\n")}` : ""}.`);
  if (faltan.length || fijos.length) process.exitCode = 1;
}
module.exports = { revisar };
