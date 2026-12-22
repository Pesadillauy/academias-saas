export interface Pregunta { p: string; /** Los enlaces se escriben [texto](/ruta). */ r: string }
export interface GrupoAyuda { titulo: string; preguntas: Pregunta[] }

export const PREGUNTAS: GrupoAyuda[] = [
  { titulo: "Pagos y devoluciones", preguntas: [
    { p: "Me arrepentí de una compra", r: "Tenés 10 días corridos para cancelarla sin dar un motivo. Usá el [Botón de arrepentimiento](/arrepentimiento)." },
    { p: "¿Dónde reclamo si no me lo resuelven?", r: "En Uruguay, en la Unidad Defensa del Consumidor: es gratis, por gub.uy o en el 0800 7005. Antes [escribinos](/ayuda/pedir), así queda registrado." },
    { p: "¿Cómo cancelo mi suscripción?", r: "[Pedilo acá](/ayuda/pedir?tema=pago) con tu sesión iniciada. El acceso sigue hasta el final del período que ya pagaste." },
    { p: "¿Cómo pido que me devuelvan la plata?", r: "Entrá a [Pedir una devolución](/ayuda/pedir?tema=devolucion), elegí la compra y contanos qué pasó. Te respondemos en [Mis pedidos](/ayuda/pedidos)." },
    { p: "¿Cuándo corresponde una devolución?", r: "Los cursos online de pago único tienen garantía de 7 días: si no es para vos y completaste hasta el 20 % de los módulos, te devolvemos el total. También podés arrepentirte de cualquier compra dentro de los 10 días corridos con el [Botón de arrepentimiento](/arrepentimiento); si ya usaste una parte, se puede descontar. Y corresponde si el curso no se puede usar por una falla nuestra, si no es lo que decía la ficha o si la academia lo cancela. Los otros casos los vemos uno por uno. Está todo en la [Política de reembolsos](/legales/reembolsos)." },
    { p: "¿Cómo me llega la plata?", r: "Por el mismo medio con el que pagaste. Lo que tarda en aparecer depende de ese medio y de tu banco. Al devolverla se cierra el acceso al curso." },
    { p: "Pagué y no veo el curso", r: "A veces el pago tarda unos minutos en confirmarse. Mirá en [Mi aprendizaje](/mi-aprendizaje). Si sigue sin aparecer, [escribinos](/ayuda/pedir?tema=pago) y no vuelvas a pagar." },
  ] },
  { titulo: "Cursos", preguntas: [
    { p: "¿Por qué hay módulos cerrados?", r: "En algunos cursos cada módulo se abre cuando terminás lo que pide el anterior: un cuestionario, una práctica, una clase en vivo o la corrección del docente. En la ficha del curso dice si funciona así." },
    { p: "Mi docente no me corrige", r: "Primero preguntale desde el curso. Si pasan varios días sin respuesta, [avisanos](/ayuda/pedir?tema=curso) y hablamos con la academia." },
    { p: "¿El certificado es un título oficial?", r: "No. Muestra que completaste el curso en PulsoLook y cualquiera puede comprobarlo con su código, pero no reemplaza una habilitación oficial." },
  ] },
  { titulo: "Seguridad y respeto", preguntas: [
    { p: "Publicaron una foto mía o de mi hijo sin permiso", r: "[Avisanos acá](/ayuda/pedir?tema=imagen), aunque no tengas cuenta. Si tenés, también podés abrir los tres puntos de la publicación y tocar Denunciar. Cuando aparece un menor la escondemos enseguida, hasta revisarla." },
    { p: "¿Cómo denuncio algo?", r: "Tocá los tres puntos de la publicación, o el botón Denunciar en un comentario, un perfil, una conversación o un curso. Elegís el motivo y lo revisamos. La otra persona nunca se entera de quién fue." },
    { p: "¿Qué pasa cuando bloqueo a alguien?", r: "Dejan de ver lo que publica el otro, no pueden escribirse y se dejan de seguir. No le avisamos. Podés deshacerlo desde [Mi perfil](/perfil)." },
    { p: "¿Puedo publicar fotos de mis clientes?", r: "Sí, si te dieron permiso. Al publicar te preguntamos quién aparece. Pediles el OK antes de sacar la foto: un mensaje escrito alcanza para tenerlo guardado." },
    { p: "¿Y si el cliente es menor de 18?", r: "Necesitás la autorización escrita de su madre, padre o tutor. No pongas su nombre ni su escuela y, si podés, elegí una foto sin la cara. Revisamos cada una antes de mostrarla." },
    { p: "Retiraron algo que publiqué y no estoy de acuerdo", r: "En [Mis pedidos](/ayuda/pedidos) está el motivo. Respondé ahí mismo y lo volvemos a mirar." },
  ] },
  { titulo: "Tu cuenta", preguntas: [
    { p: "Me olvidé la contraseña", r: "Entrá a [Recuperar contraseña](/recuperar) y te mandamos un correo para poner una nueva. Si no te llega, mirá en la carpeta de correo no deseado o [escribinos](/ayuda/pedir?tema=cuenta)." },
    { p: "¿Cómo cambio mi nombre, mi foto o mis avisos?", r: "Desde [Editar perfil](/perfil/editar). Los avisos en el celular se eligen en [Avisos](/perfil/editar/avisos)." },
    { p: "Quiero cerrar mi cuenta", r: "[Pedilo acá](/ayuda/pedir?tema=cuenta) con tu sesión iniciada. En [Eliminar tu cuenta](/legales/eliminar-datos) dice qué se borra y qué tenemos que guardar." },
  ] },
  { titulo: "Si enseñás", preguntas: [
    { p: "¿Cómo creo un curso?", r: "En la [Guía para docentes](/guia-docente) está paso a paso, desde qué grabar hasta cómo publicarlo." },
    { p: "¿Cuándo cobro lo que vendo?", r: "Cada venta queda retenida unos días por si hay una devolución y después podés pedir el retiro. Las fechas y los montos están en [Ingresos](/panel/ingresos)." },
    { p: "¿Qué pasa si un alumno pide una devolución?", r: "La revisamos con los datos de la compra. Los cursos online tienen garantía de 7 días para quien completó hasta el 20 % de los módulos, y la ley da 10 días corridos para arrepentirse. Si corresponde devolver, se descuenta de tu saldo, que sigue retenido en esos días. Lo explica el [Mandato de cobranza](/legales/mandato)." },
  ] },
];

/** Parte una respuesta en texto y enlaces. */
export function partes(r: string): (string | { texto: string; ruta: string })[] {
  return r.split(/(\[[^\]]+\]\([^)]+\))/).filter(Boolean).map((x) => {
    const m = x.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    return m ? { texto: m[1], ruta: m[2] } : x;
  });
}
export const sinEnlaces = (r: string) => partes(r).map((x) => (typeof x === "string" ? x : x.texto)).join("");
