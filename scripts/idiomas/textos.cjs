/**
 * Encuentra los textos de interfaz escritos en español dentro del código.
 * Lo usan `cargador.cjs` (al compilar) y `revisar.cjs` (para saber qué falta traducir).
 */
const ts = require("typescript");
const K = ts.SyntaxKind;

/** Atributos de JSX que nunca se muestran. */
const ATRIBUTOS_TECNICOS = /^(className|href|src|srcSet|name|type|id|value|defaultValue|key|rel|target|method|encType|accept|autoComplete|inputMode|role|htmlFor|form|formAction|style|d|viewBox|fill|stroke\w*|points|transform|pattern|sizes|loading|preload|step|min|max|lang|as|capture|crossOrigin|allow|sandbox|referrerPolicy|dangerouslySetInnerHTML|data-[\w-]+|aria-(live|current|hidden|controls|labelledby|describedby|haspopup|expanded|pressed|selected|modal|busy|autocomplete|activedescendant))$/;
/** Llamadas cuyos argumentos son técnicos: consultas a la base, eventos, rutas, etc. */
const LLAMADAS_TECNICAS = /^(from|select|eq|neq|in|is|or|not|filter|match|order|contains|overlaps|gt|gte|lt|lte|like|ilike|rpc|schema|on|channel|addEventListener|removeEventListener|querySelector|querySelectorAll|closest|getElementById|createElement|setAttribute|getAttribute|removeAttribute|setProperty|getPropertyValue|get|getAll|has|set|append|delete|revalidatePath|require|import|includes|startsWith|endsWith|indexOf|split|replace|replaceAll|localeCompare|matches|toggle|describe|querySelectorAll|getContext|fetch|getItem|setItem|removeItem|log|info|debug|warn|error|matchMedia|literal)$/;

/** La clave no lleva los espacios de los bordes; los saltos de línea quedan escritos como ⏎. */
const limpiar = (s) => s.trim().replace(/[ \t]*\r?\n[ \t]*/g, "⏎").replace(/[ \t]+/g, " ");

/** Mismo recorte de espacios que hace JSX. */
function textoJsx(crudo) {
  const lineas = crudo.split(/\r\n|\n|\r/);
  return lineas.map((l, i) => {
    let r = l.replace(/\t/g, " ");
    if (i > 0) r = r.replace(/^ +/, "");
    if (i < lineas.length - 1) r = r.replace(/ +$/, "");
    return r;
  }).filter(Boolean).join(" ");
}

const nombreLlamada = (n) => ts.isIdentifier(n.expression) ? n.expression.text : ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : "";

function esTecnico(n) {
  let p = n.parent, hijo = n;
  while (ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isSatisfiesExpression(p)) { hijo = p; p = p.parent; }
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isTypeNode(p) || ts.isExternalModuleReference(p)) return true;
  if ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isEnumMember(p)) && p.name === hijo) return true;
  if (ts.isElementAccessExpression(p) || ts.isCaseClause(p) || ts.isTaggedTemplateExpression(p)) return true;
  if (ts.isExpressionStatement(p)) return true; // "use client"
  if (ts.isBinaryExpression(p) && [K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsToken, K.InKeyword].includes(p.operatorToken.kind)) return true;
  if (ts.isCallExpression(p) && p.expression !== hijo && LLAMADAS_TECNICAS.test(nombreLlamada(p))) return true;
  // Atributo técnico, aunque el texto esté dentro de una condición o una plantilla.
  for (let a = n.parent; a; a = a.parent) {
    if (ts.isJsxAttribute(a)) return ATRIBUTOS_TECNICOS.test(a.name.getText());
    if (ts.isJsxElement(a) || ts.isJsxSelfClosingElement(a) || ts.isFunctionLike(a)) break;
  }
  return false;
}

/** ¿Se evalúa una sola vez, al cargar el archivo? Ahí todavía no se sabe el idioma de quien mira. */
function alCargar(n) {
  for (let p = n.parent; p; p = p.parent) if (ts.isFunctionLike(p) || ts.isPropertyDeclaration(p)) return false;
  return true;
}

/** @returns {{ clave: string, nodo: import("typescript").Node, tipo: "jsx"|"atributo"|"texto"|"plantilla", fijo: boolean, linea: number }[]} */
function buscarTextos(codigo, archivo) {
  const fuente = ts.createSourceFile(archivo, codigo, ts.ScriptTarget.Latest, true, archivo.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const lista = [];
  const sumar = (nodo, clave, tipo) => {
    if (!/\p{L}/u.test(clave.replace(/\{\d+\}/g, ""))) return;
    lista.push({ clave, nodo, tipo, fijo: alCargar(nodo), linea: fuente.getLineAndCharacterOfPosition(nodo.getStart(fuente)).line + 1 });
  };
  const visitar = (n) => {
    if (ts.isJsxText(n)) sumar(n, limpiar(textoJsx(n.text)), "jsx");
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      if (!esTecnico(n)) sumar(n, limpiar(n.text), ts.isJsxAttribute(n.parent) ? "atributo" : "texto");
    } else if (ts.isTemplateExpression(n)) {
      if (!esTecnico(n)) sumar(n, limpiar(n.head.text + n.templateSpans.map((s, i) => `{${i}}` + s.literal.text).join("")), "plantilla");
    }
    ts.forEachChild(n, visitar);
  };
  visitar(fuente);
  return { fuente, lista };
}

const PALABRA_SUELTA = /^[a-z]+$/;
/**
 * Traducción de un texto. `archivo::texto` vale solo en ese archivo.
 * Una palabra suelta en minúscula puede ser un valor interno ("curso", "voto"): fuera de JSX hay que ponerle el archivo.
 */
function traduccionDe(diccionario, archivo, t) {
  const propia = diccionario[`${archivo}::${t.clave}`];
  if (propia !== undefined) return propia;
  if (PALABRA_SUELTA.test(t.clave) && t.tipo !== "jsx" && t.tipo !== "atributo") return undefined;
  return Object.hasOwn(diccionario, t.clave) ? diccionario[t.clave] : undefined;
}

module.exports = { ts, buscarTextos, textoJsx, traduccionDe };
