/** Contacto público de una academia (academias.redes). Se valida al guardar y también al leer. */
export interface Redes { instagram?: string; whatsapp?: string; sitio?: string }

export function normalizarRedes(v: unknown): Redes {
  if (!v || typeof v !== "object") return {};
  const d = v as Record<string, unknown>, texto = (k: string) => (typeof d[k] === "string" ? (d[k] as string).trim() : "");
  const instagram = texto("instagram").replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?].*$/, "");
  const whatsapp = texto("whatsapp").replace(/[\s()+.-]/g, "");
  let sitio = "";
  try {
    const u = new URL(texto("sitio"));
    if (u.protocol === "https:" && !u.username && !u.password && u.href.length <= 300) sitio = u.href;
  } catch {}
  return {
    ...(/^[\w.]{1,30}$/.test(instagram) && { instagram }),
    ...(/^[1-9]\d{7,14}$/.test(whatsapp) && { whatsapp }),
    ...(sitio && { sitio }),
  };
}

export function enlacesRedes(v: unknown): { nombre: string; texto: string; href: string }[] {
  const r = normalizarRedes(v);
  return [
    ...(r.whatsapp ? [{ nombre: "WhatsApp", texto: "+" + r.whatsapp, href: "https://wa.me/" + r.whatsapp }] : []),
    ...(r.instagram ? [{ nombre: "Instagram", texto: "@" + r.instagram, href: "https://www.instagram.com/" + r.instagram + "/" }] : []),
    ...(r.sitio ? [{ nombre: "Sitio web", texto: new URL(r.sitio).hostname.replace(/^www\./, ""), href: r.sitio }] : []),
  ];
}
