/**
 * Dirección para mostrar dentro de la página un video de YouTube o Vimeo a partir del enlace que pega el docente.
 * Las dos direcciones son las que piden a esos sitios no seguir a quien mira.
 * null = no es de esos sitios; se trata como un archivo de video común.
 */
export function videoInsertable(enlace: string | null | undefined): string | null {
  let url: URL;
  try { url = new URL(enlace ?? ""); } catch { return null; }
  const sitio = url.hostname.replace(/^(www|m)\./, "");
  const partes = url.pathname.split("/").filter(Boolean);
  if (sitio === "youtu.be" || sitio === "youtube.com" || sitio === "youtube-nocookie.com") {
    const id = sitio === "youtu.be" ? partes[0] : ["shorts", "embed", "live"].includes(partes[0]) ? partes[1] : url.searchParams.get("v");
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : null;
  }
  if (sitio === "vimeo.com" || sitio === "player.vimeo.com") {
    const [id, clave] = partes[0] === "video" ? partes.slice(1) : partes;
    if (!/^\d+$/.test(id ?? "")) return null;
    // Los videos ocultos de Vimeo llevan una clave: vimeo.com/123/abc o ?h=abc.
    const h = clave ?? url.searchParams.get("h");
    return `https://player.vimeo.com/video/${id}?dnt=1${h && /^\w+$/.test(h) ? `&h=${h}` : ""}`;
  }
  return null;
}
