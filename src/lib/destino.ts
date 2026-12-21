/** El regreso del login siempre se resuelve dentro de la aplicación. */
export function destinoSeguro(valor: unknown) {
  if (typeof valor !== "string" || !valor.startsWith("/") ||
      valor.startsWith("//") || /[\\\r\n\t]/.test(valor)) return "/mi-aprendizaje";
  return valor;
}
