/** Reescribe un archivo al compilar: cada texto pasa a elegir entre español y portugués según quien mira. */
const { ts, buscarTextos, textoJsx, traduccionDe } = require("./textos.cjs");

const cita = JSON.stringify;
const conSaltos = (s) => s.replaceAll("⏎", "\n");
const enPlantilla = (s) => s.replace(/[\\`]|\$\{/g, "\\$&");

function traducir(codigo, archivo, diccionario) {
  const { fuente, lista } = buscarTextos(codigo, archivo);
  const textos = new Map();
  for (const t of lista) {
    const pt = traduccionDe(diccionario, archivo, t);
    if (pt !== undefined && pt !== t.clave) textos.set(t.nodo, { ...t, pt });
  }
  if (!textos.size) return { codigo, fijos: [] };

  const usaZod = /from "zod"/.test(codigo);
  const usados = new Set(), fijos = [];
  const elegir = (es, pt) => { usados.add("enPortugues as __pt"); return `(__pt() ? ${pt} : ${es})`; };

  /** Los hijos de `n` con sus textos ya reemplazados. */
  function copiar(n) {
    let r = "", desde = n.getFullStart();
    const hijos = [];
    ts.forEachChild(n, (h) => { hijos.push(h); });
    hijos.sort((a, b) => a.pos - b.pos);
    for (const h of hijos) {
      if (h.pos < desde) continue;
      r += codigo.slice(desde, h.pos) + escribir(h);
      desde = h.end;
    }
    return r + codigo.slice(desde, n.end);
  }

  function escribirTexto(n, t) {
    const antes = codigo.slice(n.getFullStart(), n.getStart(fuente));
    if (t.tipo === "jsx") {
      const visible = textoJsx(n.text);
      const [ini] = /^\s*/.exec(visible), [fin] = /\s*$/.exec(visible);
      // Se conservan los saltos de línea para que los errores apunten al renglón correcto.
      return `{${elegir(cita(visible), cita(ini + t.pt + fin))}}` + "\n".repeat(n.text.split("\n").length - 1);
    }
    if (t.tipo === "plantilla") {
      const partes = n.templateSpans.map((s) => "${" + escribir(s.expression) + "}");
      const literales = [n.head, ...n.templateSpans.map((s) => s.literal)];
      const [ini] = /^\s*/.exec(n.head.text), [fin] = /\s*$/.exec(literales.at(-1).text);
      const es = "`" + literales.map((l, i) => enPlantilla(l.text) + (partes[i] ?? "")).join("") + "`";
      const pt = "`" + enPlantilla(ini + conSaltos(t.pt) + fin).replace(/\{(\d+)\}/g, (_, i) => partes[i]) + "`";
      return antes + elegir(es, pt);
    }
    const [ini] = /^\s*/.exec(n.text), [fin] = /\s*$/.exec(n.text);
    const par = elegir(cita(n.text), cita(ini + conSaltos(t.pt) + fin));
    return antes + (t.tipo === "atributo" ? `{${par}}` : par);
  }

  /** Hasta dónde llega lo que se vuelve a calcular cada vez, para lo que se evalúa una sola vez al cargar el archivo. */
  function limite(n) {
    for (let h = n, p = n.parent; p; h = p, p = p.parent) {
      if (ts.isPropertyAssignment(p)) return p;
      if (ts.isArrayLiteralExpression(p)) return h;
      if (ts.isCallExpression(p) && h !== p.expression) return usaZod && h === n ? h : null;
      if (ts.isStatement(p)) return null;
    }
    return null;
  }
  const diferidos = new Set();
  for (const [n, t] of textos) {
    if (!t.fijo) continue;
    const l = limite(n);
    if (l) diferidos.add(l);
    else { fijos.push(t); textos.delete(n); }
  }

  function escribir(n) {
    if (diferidos.has(n)) {
      diferidos.delete(n);
      const antes = codigo.slice(n.getFullStart(), n.getStart(fuente));
      if (ts.isPropertyAssignment(n)) {
        // z.algo({ message: "…" }): Zod lee el mensaje al crear la regla, salvo que sea una función.
        if (usaZod && ts.isCallExpression(n.parent.parent) && /^(message|error)$/.test(n.name.getText(fuente))) return `${antes}error: () => ${escribir(n.initializer)}`;
        return `${antes}get ${n.name.getText(fuente)}() { return (${escribir(n.initializer)}); }`;
      }
      if (ts.isCallExpression(n.parent)) return `${antes}{ error: () => ${escribir(n)} }`;
      usados.add("diferido as __d");
      return `${antes}__d(() => (${escribir(n)}))`;
    }
    if (ts.isArrayLiteralExpression(n) && n.elements.some((e) => diferidos.has(e))) {
      usados.add("lista as __l");
      const crudo = copiar(n), corte = n.getStart(fuente) - n.getFullStart();
      return `${crudo.slice(0, corte)}__l(${crudo.slice(corte)})`;
    }
    const t = textos.get(n);
    return t ? escribirTexto(n, t) : copiar(n);
  }

  const salida = escribir(fuente);
  // Al final, para no mover los renglones ni tapar "use client".
  return { codigo: `${salida}\nimport { ${[...usados].join(", ")} } from "@/idiomas/idioma";\n`, fijos };
}

module.exports = { traducir };
