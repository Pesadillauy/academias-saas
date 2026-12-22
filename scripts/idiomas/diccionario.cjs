const fs = require("node:fs");
const path = require("node:path");

const RAIZ = process.cwd();
const CARPETA = path.join(RAIZ, "src/idiomas/pt");
const archivos = () => fs.readdirSync(CARPETA).filter((f) => f.endsWith(".json")).sort().map((f) => path.join(CARPETA, f));
/** Todos los archivos de `src/idiomas/pt` juntos: { "texto en español": "texto em português" }. */
const leer = () => Object.assign({}, ...archivos().map((f) => JSON.parse(fs.readFileSync(f, "utf8"))));

module.exports = { RAIZ, archivos, leer };
