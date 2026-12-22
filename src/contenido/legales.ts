import type { PlanPublico } from "@/lib/planes";

export interface DatosLegales { titular: string; contacto: string; comisiones: string; retencion: number; retiros: string }
export interface Seccion { titulo: string; parrafos?: string[]; lista?: string[] }
export interface DocumentoLegal { titulo: string; resumen: string; secciones: (d: DatosLegales) => Seccion[] }

/** Fecha de la versión publicada. Actualizala cuando cambie cualquier texto. */
export const VERSION_LEGAL = "22 de diciembre de 2026";

const pct = (bps: number) => `${(bps / 100).toLocaleString("es", { maximumFractionDigits: 2 })} %`;
export const textoComisiones = (planes: PlanPublico[]) => planes.map((p) => `${p.nombre}: ${pct(p.comision_bps)}`).join("; ") || "la que figura en la página de planes";
export const textoRetiros = (planes: PlanPublico[]) =>
  planes.some((p) => p.dias_entre_retiros) ? planes.map((p) => `${p.nombre}: cada ${p.dias_entre_retiros} días`).join("; ") : "según la frecuencia de cada plan";

export const LEGALES: Record<string, DocumentoLegal> = {
  terminos: {
    titulo: "Términos y condiciones",
    resumen: "Las reglas para usar PulsoLook como alumno, docente o academia.",
    secciones: (d) => [
      { titulo: "1. Quiénes somos", parrafos: [`PulsoLook es una red social y plataforma de cursos de barbería, peluquería, colorimetría, uñas y estética. La opera ${d.titular}. Para cualquier consulta: ${d.contacto}.`, "Al crear una cuenta o usar la plataforma aceptás estos términos y la Política de privacidad."] },
      { titulo: "2. Tu cuenta", lista: ["Tenés que dar datos verdaderos y mantener segura tu contraseña.", "Si sos menor de 18 años, necesitás la autorización de tu madre, padre o tutor para registrarte y comprar.", "Una cuenta es personal. No se puede ceder ni compartir el acceso a los cursos comprados."] },
      { titulo: "3. Cursos y acceso", parrafos: ["Cada curso lo crea y dicta una academia o docente, que es responsable de su contenido. PulsoLook provee la plataforma, el cobro y el soporte técnico.", "Algunos cursos desbloquean cada módulo cuando cumplís los requisitos del anterior: cuestionarios, entregas de práctica, asistencia a clases en vivo o revisión docente. La ficha del curso indica si funciona así.", "La compra de un curso da acceso a sus clases mientras el curso y tu cuenta estén activos en la plataforma. Los cursos incluidos en una suscripción se pueden usar mientras la suscripción esté vigente."] },
      { titulo: "4. Certificados", parrafos: ["El certificado acredita que completaste un curso dentro de PulsoLook. No es un título oficial ni habilita por sí mismo a ejercer una profesión regulada, salvo que la academia informe lo contrario con el respaldo correspondiente."] },
      { titulo: "5. Pagos y reembolsos", parrafos: ["Los precios se muestran antes de pagar, con su moneda. El cobro lo procesan proveedores de pago externos. Los reembolsos se rigen por la Política de reembolsos."] },
      { titulo: "6. Docentes y academias", parrafos: ["Quien vende cursos acepta además el Mandato de cobranza y liquidaciones. La publicación de cursos puede pasar por una revisión previa."], lista: ["Ofrecé solo cursos que puedas dictar y sobre los que tengas derechos.", "Describí con exactitud el contenido, el nivel y los requisitos.", "Respondé las entregas y consultas de tus alumnos en un plazo razonable.", "Cumplí las normas de higiene y seguridad que correspondan a la técnica que enseñás."] },
      { titulo: "7. Clases en vivo", parrafos: ["En las clases directas, el video viaja entre el dispositivo del docente y los de los alumnos, por lo que cada parte podría conocer la dirección IP de la otra. Si la clase se graba, el docente lo decide antes de empezar y el replay queda disponible para los alumnos del curso.", "Está prohibido grabar o difundir una clase sin autorización del docente."] },
      { titulo: "8. Comunidad", parrafos: ["Podés publicar trabajos, comentarios, historias y mensajes. No se permite:"], lista: ["Acoso, discriminación, amenazas o contenido sexual.", "Fotos de otras personas sin su permiso. Al publicar te pedimos que indiques quién aparece y que confirmes que te autorizó.", "Fotos de menores de 18 años sin la autorización escrita de su madre, padre o tutor. Las revisamos antes de mostrarlas.", "Spam, engaños o publicidad encubierta.", "Contenido que infrinja derechos de terceros."] },
      { titulo: "9. Tienda", parrafos: ["En la Tienda, marcas y vendedores independientes muestran sus productos. Hoy la compra se cierra directamente con cada vendedor, por su WhatsApp o su página: PulsoLook no cobra, no entrega los productos ni participa de esa venta. El vendedor es responsable del precio, el stock, el envío, la factura, los cambios y la garantía.", "Quien vende se compromete a:"], lista: ["Ofrecer productos originales, permitidos y habilitados en su país, con datos, fotos y precios verdaderos.", "Responder las consultas y cumplir lo que acuerde con cada comprador.", "Aceptar que PulsoLook revise su tienda y retire productos que incumplan estas reglas."] },
      { titulo: "10. Suspensión", parrafos: ["Cualquier persona puede denunciar una publicación, un comentario, una conversación, un perfil o un curso. Podemos esconder algo mientras lo revisamos.", "Podemos retirar contenido o suspender cuentas que incumplan estas reglas. Salvo casos graves, avisamos el motivo y damos la posibilidad de responder. La suspensión no elimina los saldos ni los derechos ya adquiridos."] },
      { titulo: "11. Responsabilidad", parrafos: ["Trabajamos para que el servicio esté disponible, pero puede tener interrupciones. Los resultados de aplicar una técnica dependen de cada persona: hacé siempre las pruebas de sensibilidad y seguí las indicaciones de los productos. Nada de lo dicho acá limita los derechos que la ley reconoce a los consumidores."] },
      { titulo: "12. Cambios y ley aplicable", parrafos: ["Si cambiamos estos términos de forma importante, lo avisamos con anticipación. Se aplican las leyes de la República Oriental del Uruguay, sin perjuicio de las normas de protección al consumidor del país donde vivís."] },
    ],
  },
  privacidad: {
    titulo: "Política de privacidad",
    resumen: "Qué datos usamos, para qué y cómo pedir que los corrijamos o eliminemos.",
    secciones: (d) => [
      { titulo: "1. Responsable", parrafos: [`El responsable del tratamiento es ${d.titular}. Contacto: ${d.contacto}.`] },
      { titulo: "2. Qué datos usamos", lista: ["Cuenta: nombre, correo y contraseña cifrada. Si ingresás con Google o Facebook, tu nombre, correo y foto.", "Perfil: lo que elijas completar, como oficio, ciudad, experiencia, fotos y enlaces.", "Aprendizaje: inscripciones, avance, respuestas de cuestionarios, entregas de práctica, correcciones, asistencia y certificados.", "Comunidad: publicaciones, comentarios, historias, qué historias miraste y tus reacciones, mensajes y si los leíste, seguidores, bloqueos y denuncias. Si denunciás una conversación, leemos sus últimos 10 mensajes para revisarla.", "Imagen: quién aparece en lo que publicás y si confirmaste su permiso.", "Ayuda: lo que nos escribís y nuestras respuestas.", "Intereses: los rubros que elegís y cuánto usás cada uno, según lo que mirás, guardás, comentás, seguís y comprás. Guardamos un puntaje por rubro, no la lista de lo que miraste.", "Publicidad: qué anuncios de cursos y academias viste o tocaste con tu cuenta, durante 30 días. Quien anuncia solo ve los totales, nunca quién fue.", "Tienda: cuántas veces se abrió cada producto y cuántas consultas generó. Es un total por día. Con tu cuenta, anotamos qué productos miraste hoy solo para no contarte dos veces, y lo borramos en los días siguientes. El vendedor nunca ve quién fue. Lo que ponés en el carrito queda en tu navegador.", "Vendedores: nombre de la marca, logo, WhatsApp, página, ciudad y productos. Los puede ver cualquiera.", "Compras: curso, importe, moneda y estado del pago. Los datos de tu tarjeta los recibe el proveedor de pago, no PulsoLook.", "Docentes: además, datos bancarios y de identificación fiscal para pagar los retiros.", "Avisos: si los activás, la dirección que tu navegador le asigna a tu dispositivo para recibirlos. Se borra al apagarlos o cerrar sesión.", "Invitaciones: si te registrás con el enlace de otra persona, quién te invitó. Esa persona ve tu nombre y si ya participaste.", "Técnicos: dirección IP, tipo de dispositivo y registros de errores y seguridad."] },
      { titulo: "3. Para qué los usamos", lista: ["Dar el servicio: tu cuenta, tus cursos, las clases en vivo y los certificados.", "Cobrar, reembolsar y pagar a los docentes, y cumplir obligaciones fiscales.", "Enviarte avisos sobre tu cuenta, tus compras y tus entregas.", "Ordenar lo que ves, incluida la publicidad, para mostrarte primero los rubros que te interesan. Podés cambiarlos cuando quieras en Mi perfil, Tus intereses.", "Medir la publicidad y decidir qué anuncios mostrar más.", "Mantener la seguridad y moderar la comunidad."] },
      { titulo: "4. Qué ven los demás", parrafos: ["Tu perfil es visible para otros usuarios. Tus publicaciones las ven los miembros con cuenta. A quien denunciás no le decimos que fuiste vos. Tus entregas de práctica las ven vos y el equipo docente del curso. Los certificados se pueden verificar públicamente con su código e incluyen tu nombre y el curso.", "En las clases en vivo directas, el docente y los alumnos conectados podrían conocer la dirección IP del otro."] },
      { titulo: "5. Con quién los compartimos", parrafos: ["No vendemos tus datos. Usamos proveedores que los tratan por cuenta nuestra, algunos fuera de tu país:"], lista: ["Supabase: base de datos, ingreso y archivos.", "Railway y Cloudflare: alojamiento y seguridad.", "Mercado Pago y Stripe: cobros, cuando estén habilitados.", "Proveedores de video y salas en vivo, para procesar y reproducir clases.", "Proveedor de correo, para enviarte avisos.", "Google, Apple, Mozilla o Microsoft, según tu navegador: entregan los avisos a tu dispositivo, con el contenido cifrado.", "Google: ingreso con tu cuenta de Google y conexión de las clases directas.", "Meta: ingreso con tu cuenta de Facebook, si elegís usarla. No publicamos nada en tu perfil."] },
      { titulo: "6. Cookies", parrafos: ["Usamos cookies necesarias para mantener tu sesión y recordar tu región. Si navegás sin cuenta, una cookie propia recuerda durante 90 días qué rubros mirás, para mostrarte primero cursos y publicidad de esos rubros. No usamos cookies de otras empresas para publicidad.", "Algunos perfiles muestran publicaciones de Instagram. Al abrir esa parte, Instagram (Meta) recibe datos de tu visita y puede usar sus propias cookies, según su política de privacidad."] },
      { titulo: "7. Cuánto tiempo los guardamos", parrafos: ["Mientras tu cuenta esté activa. Si la cerrás, eliminamos o anonimizamos tus datos, salvo los registros de compras y pagos que la ley obliga a conservar."] },
      { titulo: "8. Tus derechos", parrafos: [`Podés pedir acceso, corrección, actualización o eliminación de tus datos en ${d.contacto}. En Uruguay se aplica la Ley 18.331 de Protección de Datos Personales y podés reclamar ante la Unidad Reguladora y de Control de Datos Personales (URCDP).`] },
      { titulo: "9. Menores", parrafos: ["Los menores de 18 años necesitan autorización de su madre, padre o tutor. Si creés que tenemos datos de un menor sin autorización, escribinos y los eliminamos."] },
    ],
  },
  "eliminar-datos": {
    titulo: "Eliminar tu cuenta y tus datos",
    resumen: "Cómo pedir que borremos tu cuenta y cómo desconectar Facebook o Google.",
    secciones: (d) => [
      { titulo: "1. Pedir la eliminación", parrafos: [`Entrá con tu cuenta a la página de Ayuda, tocá Escribinos, elegí "Mi cuenta" y pedí que la eliminemos. Si no podés entrar, escribí desde el correo de tu cuenta a ${d.contacto}. Te respondemos para confirmar que sos vos y avisarte cuando esté hecho.`] },
      { titulo: "2. Qué se borra", parrafos: ["Tu perfil, publicaciones, historias, comentarios, mensajes, intereses y avance en los cursos. También el nombre, el correo y la foto que recibimos de Facebook o Google.", "Conservamos solo los registros de compras y pagos que la ley obliga a guardar."] },
      { titulo: "3. Desconectar Facebook", parrafos: ["En Facebook, abrí Configuración y privacidad, Configuración, Aplicaciones y sitios web. Elegí PulsoLook y tocá Eliminar. Eso corta la conexión, pero no borra tu cuenta de PulsoLook: para eso seguí el punto 1."] },
      { titulo: "4. Desconectar Google", parrafos: ["En tu cuenta de Google, abrí Seguridad y buscá las conexiones con otras apps y servicios. Elegí PulsoLook y borrá la conexión."] },
    ],
  },
  reembolsos: {
    titulo: "Política de reembolsos",
    resumen: "Cuándo y cómo se devuelve el dinero de un curso.",
    secciones: (d) => [
      { titulo: "1. Cómo pedirlo", parrafos: ["Entrá con tu cuenta a la página de Ayuda y tocá Pedir una devolución. Elegís la compra, contás el motivo y la respuesta queda en Mis pedidos.", `Si no podés entrar, escribinos a ${d.contacto} con el correo de tu cuenta, el curso y el motivo.`] },
      { titulo: "2. Cuándo corresponde", lista: ["Si te arrepentís dentro del plazo que fija la ley de tu país para compras a distancia. En Uruguay son 5 días hábiles.", "Si el curso no se puede usar por una falla de la plataforma que no logramos resolver.", "Si el contenido no coincide de forma sustancial con lo que decía la ficha.", "Si la academia cancela el curso antes de que puedas completarlo."] },
      { titulo: "3. Otros casos", parrafos: [`Los pedidos hechos dentro de los ${d.retencion} días de la compra por otros motivos se revisan caso por caso con la academia, según cuánto del curso usaste.`] },
      { titulo: "4. Cómo se devuelve", parrafos: ["El dinero vuelve por el mismo medio de pago. El plazo de acreditación depende del proveedor y de tu banco. Al reembolsar se cierra el acceso al curso."] },
      { titulo: "5. Suscripciones", parrafos: ["Podés cancelar cuando quieras. El acceso sigue hasta el final del período pagado."] },
      { titulo: "6. Mentorías uno a uno", lista: ["Podés cambiar el horario o cancelar con devolución total hasta 24 horas antes de la videollamada.", "Si el docente cancela, elegís otro horario o te devolvemos el dinero.", "Si el docente no entra, podés pedir la devolución desde los 15 minutos de la hora acordada y durante los 7 días siguientes.", "Si no entrás vos, la mentoría no se devuelve."] },
    ],
  },
  mandato: {
    titulo: "Mandato de cobranza y liquidaciones",
    resumen: "Cómo cobramos por cuenta de docentes y academias, qué se descuenta y cuándo se paga.",
    secciones: (d) => [
      { titulo: "1. El mandato", parrafos: [`Al abrir una academia y poner a la venta un curso, autorizás a ${d.titular} a ofrecerlo, cobrar su precio por tu cuenta, retener las comisiones acordadas, gestionar reembolsos y pagarte el saldo. El curso lo vendés y dictás vos.`] },
      { titulo: "2. Qué se descuenta", parrafos: [`De cada venta se descuenta primero el costo del proveedor de pago. Sobre lo que queda se calcula la comisión de PulsoLook según tu plan al momento de la venta (${d.comisiones}). El resto es tu neto.`, "Cada movimiento queda registrado y lo ves en tu panel: importe bruto, costo de pago, comisión y neto."] },
      { titulo: "3. Founder Pass", parrafos: ["Las academias del lanzamiento tienen 3 meses sin costo fijo desde que activan el Founder Pass. La comisión por venta se aplica igual. Al terminar no se cobra ningún plan automáticamente."] },
      { titulo: "4. Retención", parrafos: [`El neto queda retenido ${d.retencion} días desde la venta para cubrir reembolsos y contracargos. Después pasa a saldo disponible.`] },
      { titulo: "5. Retiros", lista: ["Necesitás una cuenta bancaria verificada a tu nombre o al de tu academia, y tu identificación fiscal (RUT, CUIT, CPF u otra).", `Frecuencia: ${d.retiros}.`, "El mínimo es de USD 50 o su equivalente. Tu billetera muestra el valor vigente en tu moneda.", "Cada retiro se revisa antes de pagarse y queda con su comprobante. Los costos de transferencia o cambio que cobren los bancos se informan antes de confirmar."] },
      { titulo: "6. Reembolsos y contracargos", parrafos: ["Si una venta se reembolsa o el banco la desconoce, su neto se descuenta del saldo. Si ya te lo habíamos pagado, el saldo queda negativo y se compensa con tus próximas ventas."] },
      { titulo: "7. Impuestos y comprobantes", parrafos: ["Sos responsable de tus impuestos y de emitir las facturas que correspondan. PulsoLook documenta su propia comisión y aplica las retenciones que la ley le exija."] },
      { titulo: "8. Fin del mandato", parrafos: ["Podés dejar de vender cuando quieras. Las ventas ya hechas se liquidan con estas reglas y los alumnos que compraron conservan su acceso. Podemos pausar un pago si hay indicios de fraude o un reclamo en curso, y te avisamos el motivo."] },
    ],
  },
  derechos: {
    titulo: "Derechos de autor de los videos",
    resumen: "De quién son las clases y publicaciones, y cómo denunciar una copia.",
    secciones: (d) => [
      { titulo: "1. Lo que subís es tuyo", parrafos: ["Conservás los derechos sobre tus clases, videos, fotos y textos. Le das a PulsoLook una licencia no exclusiva para alojarlos, adaptarlos técnicamente (por ejemplo, cambiar su formato), mostrarlos a quienes tengan acceso y difundir la ficha del curso. La licencia termina cuando retirás el contenido, salvo para los alumnos que ya compraron."] },
      { titulo: "2. Lo que garantizás", lista: ["Creaste el material o tenés permiso para usarlo, incluida la música.", "Las personas que aparecen, como modelos y clientes, autorizaron su imagen para ese uso.", "No incluís marcas ni contenido de terceros de forma engañosa."] },
      { titulo: "3. Lo que pueden hacer los alumnos", parrafos: ["Ver las clases para aprender y aplicar las técnicas en su trabajo. No pueden descargar, regrabar, revender ni compartir los videos o su acceso."] },
      { titulo: "4. Grabaciones de vivos", parrafos: ["La grabación de una clase en vivo pertenece a la academia o docente que la dictó. Queda disponible para los alumnos del curso y no se usa en publicidad sin permiso."] },
      { titulo: "5. Cómo denunciar una copia", parrafos: [`Tocá Denunciar en la publicación y elegí "Es un trabajo mío y lo copiaron", o escribí a ${d.contacto} con:`], lista: ["Tu nombre y un medio de contacto.", "La obra original y cómo acreditás que es tuya o que representás a su titular.", "El enlace al contenido en PulsoLook.", "Una declaración de que la información es exacta."] },
      { titulo: "6. Qué hacemos", parrafos: ["Revisamos la denuncia y, si corresponde, retiramos el contenido mientras se resuelve. Avisamos a quien lo publicó, que puede responder con sus pruebas. Las infracciones repetidas llevan al cierre de la cuenta."] },
    ],
  },
};
