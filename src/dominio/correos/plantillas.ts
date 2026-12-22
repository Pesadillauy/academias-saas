import { enPortugues } from "@/idiomas/idioma";
export type DatosCorreo =
  | { tipo: "compra"; curso: string; monto: string; /** Nombre, RUT, domicilio y correo de quien vende. */ vende?: string; url: string }
  | { tipo: "mentoria"; para: "alumno" | "docente"; confirmada: boolean; con: string; cuando: string; url: string }
  | { tipo: "entrega"; aprobada: boolean; practica: string; feedback: string | null; url: string }
  | { tipo: "pedido"; que: "pagado" | "enviado" | "devolucion" | "reembolsado"; para: "comprador" | "vendedor"; numero: number; tienda: string; vende: string; items: string[]; total: string; seguimiento: string | null; motivo: string | null; url: string }
  | { tipo: "ayuda"; url: string }
  | { tipo: "fundador"; academia: string; hasta: string; url: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Hay que informarlo por escrito: si no, el plazo no corre (Ley 17.250, artículo 16). */
const DERECHO = () => "Tenés 10 días corridos desde la compra para arrepentirte y recuperar tu dinero, con el Botón de arrepentimiento que está al pie de la página. Si ya usaste una parte, esa parte se puede descontar.";

function contenido(d: DatosCorreo): { asunto: string; titulo: string; parrafos: string[]; boton: string } {
  switch (d.tipo) {
    case "compra":
      return { asunto: `Ya tenés acceso a ${d.curso}`, titulo: "Tu compra está confirmada", parrafos: [`Curso: ${d.curso}`, `Total: ${d.monto}`, "Podés empezar cuando quieras.", ...(d.vende ? [`Vende: ${d.vende}`] : []), DERECHO()], boton: "Ir al curso" };
    case "mentoria":
      if (!d.confirmada) return { asunto: `Elegí otro horario para tu mentoría con ${d.con}`, titulo: "Tu pago está confirmado", parrafos: ["El horario que habías elegido se ocupó antes de que entrara el pago.", "Elegí otro o pedí la devolución de tu dinero."], boton: "Elegir horario" };
      return d.para === "alumno"
        ? { asunto: `Tu mentoría con ${d.con} está confirmada`, titulo: "Mentoría confirmada", parrafos: [`Con ${d.con}`, d.cuando, "Subí fotos o un video de tu trabajo antes de la videollamada, así lo ven juntos.", DERECHO()], boton: "Mandar mi trabajo" }
        : { asunto: `${d.con} reservó una mentoría con vos`, titulo: "Nueva mentoría", parrafos: [`Con ${d.con}`, d.cuando], boton: "Ver la reserva" };
    case "entrega":
      return d.aprobada
        ? { asunto: `Aprobaron tu práctica: ${d.practica}`, titulo: "Práctica aprobada", parrafos: [d.practica, ...(d.feedback ? [`Tu docente escribió: ${d.feedback}`] : [])], boton: "Seguir el curso" }
        : { asunto: `Tu docente te pidió rehacer: ${d.practica}`, titulo: "Hay algo para mejorar", parrafos: [d.practica, ...(d.feedback ? [`Tu docente escribió: ${d.feedback}`] : []), "Cuando la tengas lista, subila de nuevo."], boton: "Volver a la práctica" };
    case "pedido": {
      const que = d.items.join("\n");
      if (d.para === "vendedor") return d.que === "devolucion"
        ? { asunto: `Pidieron la devolución del pedido ${d.numero}`, titulo: "Te pidieron una devolución", parrafos: [que, ...(d.motivo ? [`Motivo: ${d.motivo}`] : []), "Cuando recibas el producto, devolvé el dinero desde tu panel. Es un derecho de quien compra a distancia."], boton: "Ver el pedido" }
        : { asunto: `Vendiste: pedido ${d.numero}`, titulo: "Tenés un pedido pago", parrafos: [que, `Total: ${d.total}`, "Preparalo, hacé tu factura a quien compró y marcalo como enviado."], boton: "Ver el pedido" };
      if (d.que === "enviado") return { asunto: `Tu pedido ${d.numero} va en camino`, titulo: `${d.tienda} envió tu pedido`, parrafos: [que, ...(d.seguimiento ? [`Seguimiento: ${d.seguimiento}`] : [])], boton: "Ver mi pedido" };
      if (d.que === "reembolsado") return { asunto: `Te devolvieron el dinero del pedido ${d.numero}`, titulo: "Devolución hecha", parrafos: [`Total: ${d.total}`, "Vuelve por el mismo medio de pago. Según tu tarjeta, puede tardar unos días en verse."], boton: "Ver mi pedido" };
      return { asunto: `Tu pedido ${d.numero} en ${d.tienda} está confirmado`, titulo: "Compra confirmada", parrafos: [que, `Total: ${d.total}`, `Vende: ${d.vende}`, "Tenés 10 días corridos desde que lo recibís para arrepentirte y pedir tu dinero, sin dar motivos. Lo hacés desde tu pedido. No vale para productos a medida, perecederos, ni de higiene o salud que ya abriste."], boton: "Ver mi pedido" };
    }
    case "ayuda":
      return { asunto: "PulsoLook te escribió", titulo: "Tenés un mensaje de PulsoLook", parrafos: ["Entrá para leerlo y responder."], boton: "Ver el mensaje" };
    case "fundador":
      return { asunto: "Tu Founder Pass está activo", titulo: "Founder Pass activo", parrafos: [`${d.academia} no paga costo fijo hasta el ${d.hasta}.`, "El siguiente paso es crear tu primer curso y sus módulos."], boton: "Abrir mi panel" };
  }
}

/** Los datos los escriben usuarios: todo se escapa antes de entrar al HTML. */
export function armarCorreo(d: DatosCorreo) {
  const c = contenido(d);
  const lema = "El ritmo detrás de cada look.";
  // Una sola línea en el asunto: evita cabeceras inyectadas.
  const asunto = c.asunto.replace(/\s+/g, " ").slice(0, 150);
  const texto = [c.titulo, ...c.parrafos, `${c.boton}: ${d.url}`, `PulsoLook. ${lema}`].join("\n\n");
  const html = `<!doctype html><html lang="${enPortugues() ? "pt-BR" : "es"}"><body style="margin:0;background:#0B0C0E;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#F4F5F7">
<table role="presentation" width="100%" style="max-width:520px;margin:0 auto;border-collapse:collapse"><tr><td style="padding:0 0 20px;font:800 24px 'Plus Jakarta Sans',Arial,sans-serif;letter-spacing:-.03em"><span style="color:#D4AF37">Pulso</span><span style="color:#F4F5F7">Look</span></td></tr>
<tr><td style="background:#14171D;border:1px solid #242933;border-radius:16px;padding:28px"><h1 style="margin:0 0 16px;font:700 22px/1.25 'Plus Jakarta Sans',Arial,sans-serif;color:#F4F5F7">${esc(c.titulo)}</h1>
${c.parrafos.map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55;color:#F4F5F7;white-space:pre-line">${esc(p)}</p>`).join("\n")}
<a href="${esc(d.url)}" style="display:inline-block;margin-top:12px;background:#00D1FF;color:#0B0C0E;font-weight:700;font-size:15px;text-decoration:none;padding:13px 22px;border-radius:22px">${esc(c.boton)}</a></td></tr>
<tr><td style="padding:18px 4px;font-size:13px;color:#8B93A3">${lema}</td></tr></table></body></html>`;
  return { asunto, texto, html };
}
