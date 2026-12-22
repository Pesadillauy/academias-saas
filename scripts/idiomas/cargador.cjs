/** Loader de Turbopack (next.config.ts): pone el portugués en cada archivo de `src` al compilar. */
const path = require("node:path");
const { archivos, leer } = require("./diccionario.cjs");
const { traducir } = require("./traducir.cjs");

module.exports = function cargador(codigo) {
  for (const f of archivos()) this.addDependency(f);
  const archivo = path.relative(process.cwd(), this.resourcePath).replaceAll("\\", "/");
  return traducir(codigo, archivo, leer()).codigo;
};
