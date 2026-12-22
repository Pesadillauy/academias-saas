# Estado actual

## Hecho (Fase 1: vertical slice)
- Esquema SQL + RLS + motor de méritos (`0001`) y RPCs de pagos (`0002`). Pruebas SQL en `supabase/tests/` pasan en Postgres 16.
- Next.js 16 + Tailwind 4 + Supabase SSR. `npm run build`, `npm test` y ESLint pasan.
- Público: landing, catálogo multi-rubro con búsqueda/filtros, vitrina de academia con tema propio, ficha de curso, planes, verificación de certificados.
- Alumno: registro/ingreso, mi aprendizaje, aula con módulos bloqueados/desbloqueados, video, quiz corregido en la DB, subida de evidencias, feedback "rehacer", comentarios, notas, sala en vivo embebida.
- Creador: academia, marca/colores, cursos, módulos, requisitos, editor de quiz, publicar/revisión, cola de entregas, vivos, ingresos y liquidaciones, tier del plan.
- Pagos: checkout por adaptador (demo, Mercado Pago, Stripe), webhook idempotente, comisión según plan, ledger de saldo con retención de 14 días, reembolsos, suscripciones.
- Cuotas: hasta 12 en compras únicas por Mercado Pago; el interés lo paga quien compra. Falta conectar la cuenta real (`docs/06-lanzamiento.md`, sección 7).
- Billetera del docente (`/panel/ingresos`) y retiros en `/admin/liquidaciones`: cuentas de cobro verificadas, mínimo, frecuencia por plan, liquidación en lote y comprobantes. Requiere la migración `0010`.

## Página para sumar docentes
- `/fundadores` es la presentación que se manda a docentes y academias: videos, pantallas reales (`public/ensenar/`), cómo funciona y en qué estamos. El aviso de cobros en prueba se va solo con `cobrosDePrueba`.
- Los módulos aceptan enlaces de YouTube y Vimeo además de `.mp4` (`dominio/video-enlace.ts`). Son para arrancar: cualquiera con el enlace los puede ver, así que los cursos pagos necesitan Mux.

## Modo demo
`PROVEEDOR_PAGOS=demo`, `PROVEEDOR_VIDEO=demo`, `PROVEEDOR_VIVO=demo`: pasarela simulada en `/checkout/demo`, video de muestra y vivos directos entre dispositivos. Las cuentas `@demo.com` tienen una clave al azar desde el 2026-12-22. Para entrar con ellas, cargar `DEMO_CLAVE` en Railway y publicar; nunca escribirla en el repo.

## Velocidad
- Las pestañas de la barra se traen enteras de antemano y abren al instante; quedan guardadas hasta 3 minutos, o hasta que la persona cambia algo; lo demás se pide siempre de nuevo (`staleTimes` en `next.config.ts`). Una acción que cambia a dónde lleva una página (como aceptar los legales) tiene que llamar a `revalidatePath`, o el navegador repite la redirección vieja. Eso solo se ve con `next build` y `next start`, no en desarrollo. El resto de los enlaces no pide nada hasta tocarlo (`componentes/ui/Enlace.tsx`): antes cada pantalla lanzaba decenas de pedidos que tapaban la conexión del celular.
- La sesión se comprueba en el servidor con la firma, sin consultar a Supabase en cada parte de la página, y los rubros se guardan 5 minutos.
- Medido con un celular simulado (200 ms de demora de red): cambiar de pestaña pasó de unos 830 ms con pantalla de carga a unos 50 ms.

## Ingreso con otras cuentas
- Google en uso. Facebook está listo en el código y aparece solo al activarlo en Supabase; la app de Meta está creada; falta la clave en Supabase y la verificación de empresa para publicarla. Ver `docs/04-login-social.md`.

## Marca
- PulsoLook aplicada en toda la app (logo, paleta, splash, carga, cierre de vivo, promo de portada). Ver `docs/05-marca.md`.

## Material de publicidad
- `marca/publicidad/` arma 19 videos verticales (13 con filmaciones reales, el resto con fotos en movimiento), publicaciones, carruseles, historias, anuncios de Google y piezas de perfil. Los archivos terminados están en la carpeta del proyecto `pulsolook-publicidad/`, con `catalogo.json` para la subida automática. Nada publicado todavía.

## Estilo propio
- Academias y personas editan colores, letra, esquinas, portada y secciones, con un punto de partida por rubro y los colores de su logo. Ver `docs/05-marca.md`.
- Requiere `0013_perfiles_estilo.sql`. Sin ella las academias pueden editar su estilo, pero los perfiles personales no, y cada rubro parte solo de su color.
- Prueba SQL: `supabase/tests/perfiles_estilo.sql`.

## Redes y local
- Academias (`/panel/academia/redes`) y personas (`/perfil/editar/redes`) cargan Instagram, Facebook, TikTok, WhatsApp, página propia y su local: hasta 4 fotos, dirección, horario y "Cómo llegar". El mismo formulario para las dos (`componentes/perfil`). Lo vacío no se muestra.
- Trabajos de Instagram dentro del perfil con el código oficial de Meta para insertar: últimas publicaciones y hasta 3 elegidas. No usa claves ni permisos; la cuenta tiene que ser pública. Si Instagram no responde queda el enlace. Traer las fotos como propias pediría conectar cada cuenta y la aprobación de Meta.
- Se valida en `dominio/redes.ts` y `dominio/ficha-local.ts`. Requiere `0021_redes_local.sql`, prueba `supabase/tests/redes_local.sql`. La página propia de las personas sigue en `perfiles.sitio_perfil`.

## Red social
- Inicio con cuenta: círculos de historias, un solo editor (`componentes/red/Publicar.tsx`, se abre con `/?publicar=trabajo|historia|toma`), muro y "Tu día" según el rol (`componentes/inicio/TuDia.tsx`). Sin cuenta: `componentes/inicio/Bienvenida.tsx`.
- Al crear una historia se abre la cámara dentro de la página (`componentes/red/Camara.tsx`): tocar saca foto, mantener graba hasta 60 s, y la galería queda al lado. Sin permiso o sin soporte ofrece la cámara del teléfono. Trabajos y tomas la tienen como botón. Probada con cámara simulada; falta un iPhone y un Android reales.
- Explorar es `/descubrir` (cuadrícula, tomas y búsqueda); cada publicación tiene su página en `/trabajo/[id]`. `/explorar` sigue siendo el catálogo de cursos.
- Las fotos se achican en el navegador antes de subir. Los videos suben directo a Storage con URL firmada; el máximo es el del bucket `red-medios` (5 MB, 50 MB con `0014_publicar.sql`).
- `0014_publicar.sql` suma además música y lugar a los trabajos. Sin ella el editor oculta esas dos opciones.
- Las historias de quien administra se publican sin revisión previa.
- Historias (24 h desde su aprobación) y tomas con editor, mensajes con permiso previo y verificación profesional. Necesitan `0009_publicaciones.sql`; sin esa migración el inicio y el muro siguen funcionando, pero `/historias` y `/mensajes` no.
- Publicaciones (`componentes/trabajo`): hasta 10 fotos (`autor/id.webp`, `autor/id-2.webp`…), me gusta con doble toque, compartir, respuestas, menciones con `@usuario`, edición del texto y hasta 3 fijados en el perfil. Lo que se toca cambia al instante y se guarda después (`acciones/interactuar.ts`). El muro sigue solo al bajar (`acciones/muro.ts`).
- `/actividad` y el corazón de la barra: avisos de me gusta, comentarios, respuestas, menciones y seguidores. Los escribe solo la base, en `red_actividad`.
- Todas las personas tienen `usuario`: se arma del nombre al registrarse. Requiere `0019_interaccion.sql`, prueba `supabase/tests/interaccion.sql`.
- Mensajes (`/mensajes`): bandeja y conversación con lo que falta leer, "Visto" y trabajos compartidos. Sigue haciendo falta que acepten la solicitud; al aceptar, pueden escribirse los dos. La conversación consulta cada 6 segundos.
- Historias: aro apagado si ya se vio, reacciones, respuesta por mensaje, mantener apretado para frenar y lista de quién la miró (solo la ve quien publicó). Las destacadas se arman en `/perfil/editar/destacadas` y quedan en el perfil. Requiere `0020_mensajes_historias.sql`, prueba `supabase/tests/mensajes_historias.sql`.
- Avisos en el celular con la página cerrada: se activan en `/perfil/editar/avisos` (invitan `/actividad` y `/mensajes`). La base llena `avisos_cola` y el servidor la vacía después de cada acción (`servicios/avisos.ts`, adaptador Web Push). Las claves de firma se crean solas la primera vez en `avisos_claves`: no borrarlas, dejaría a todos sin avisos. `public/sw.js` no guarda páginas. En iPhone hacen falta la instalación y iOS 16.4 o más. Requiere `0022_avisos_celular.sql`, prueba `supabase/tests/avisos_celular.sql`. Falta probarlo en un celular real.
- Receta del look: cada trabajo puede llevar productos, medidas, pasos, tiempo y un consejo (`trabajos.receta`, forma en `dominio/receta.ts`). Se carga al publicar o después, desde los tres puntos. Lo que se sugiere anotar es un dato de cada rubro (`rubros.receta`); sin eso usa campos generales. `/recetario` reúne las de la comunidad, las guardadas (son los trabajos guardados que tienen receta) y las propias. "Publicar mi versión" copia la receta y da el crédito (`trabajos.basado_en`). Requiere `0036_recetas.sql`, prueba `supabase/tests/recetas.sql`.
- La verificación profesional se pide en `/perfil/editar/verificacion`.
- Prueba SQL: `supabase/tests/flujo_red.sql`.

## Modelos y bolsa de trabajo
- `/oportunidades`: búsquedas de modelos, empleos y alquiler de sillón, con filtro por rubro y ciudad; primero las de la ciudad de quien mira. Se publica en `/oportunidades/nueva` y se sigue en `/oportunidades/mias`.
- Solo mayores de 18 para publicar y anotarse. Se pregunta la fecha de nacimiento una vez; `mayoria_edad` guarda solo desde qué día puede. Es una declaración, no se comprueba con documento. Si alguien se equivocó de fecha, hay que borrar su renglón a mano.
- Se muestra ciudad y barrio, nunca dirección. El formulario rechaza teléfonos, correos y enlaces. Sin cuenta no se ve quién publica. Quién se anotó lo ve solo quien publicó; en un trabajo ve también certificados y últimos trabajos.
- Al aceptar a alguien se abren los mensajes entre los dos. Una búsqueda de modelo se cierra sola al completar los lugares o pasar la fecha; el resto, a los 30 días (45 los trabajos).
- Al postularse se puede adjuntar el currículum. Se denuncia con el botón común (tipo `oportunidad`): se esconde sola con una denuncia por menores o con tres personas distintas, y también mientras la cuenta esté suspendida. Requiere `0028` y `0029_oportunidades.sql`, prueba `supabase/tests/oportunidades.sql`.

## Desafío de la semana
- `/desafios` y `/desafios/[id]`: administración propone una consigna para un rubro o para todos, la gente presenta un trabajo (nuevo o ya publicado) y vota. Puede haber varios a la vez. El inicio muestra el que más le interesa a cada persona.
- Votos: 3 por persona, en trabajos distintos, nunca en el propio, con cuenta de al menos un día. Los números no se ven hasta el final y los trabajos salen en un orden distinto para cada persona. Todo lo valida la base (`desafio_votar`).
- Cierre: el servidor lo revisa cada 5 minutos (`servicios/desafios.ts`) y publica solo. Si los votos dudosos cambiarían al ganador, o hay una denuncia sin resolver sobre su trabajo, espera en `/admin/desafios`, donde se anulan votos, se deja fuera un trabajo y se publica. Empate: gana quien se presentó primero.
- Premio: una semana en el inicio, marca en el trabajo, reconocimiento en el perfil y aviso. Un premio con plata o descuentos lo decide Agustín.
- La migración deja seis desafíos cargados hasta el 24/1/2027; después hay que programar más. Requiere `0033_desafios.sql`, prueba `supabase/tests/desafios.sql`.

## Invitar amigos
- `/invitar`: enlace propio, premios, insignias y quién llegó. `/invitacion/<código>` es la página que abre el enlace. Se entra desde Mi perfil y desde el panel docente.
- Suma cuando la persona invitada publica un trabajo o termina un módulo (50 puntos), y cuando su academia publica un curso (200 más). Da insignias en el perfil (`badges` con criterio `invitaciones` o `invitaciones_academia`, los mínimos son datos) y 30 días en "Hacen crecer la comunidad", en Explorar. No mueve dinero ni comisiones; un premio con descuento queda a decidir por Agustín.
- Contra trampas: solo cuentas nuevas con correo confirmado, una invitación por persona, variantes del mismo correo no cuentan y tampoco los navegadores donde ya entró una cuenta (cookie `pulso_cuenta`, la pone `proxy.ts`). `/admin/invitaciones` permite anular y descuenta los puntos.
- Requiere `0030_invitaciones.sql`, prueba `supabase/tests/invitaciones.sql`.

## Currículum
- `/perfil/editar/curriculum` arma el currículum con los certificados, trabajos, opiniones y cursos de la persona, más su presentación y experiencia. Se comparte en `/cv/<codigo>` (sin cuenta, fuera de Google) y se baja en PDF desde `/cv/<codigo>/pdf`. Nace sin compartir; cada quien elige qué se ve, y puede cortar o cambiar el enlace.
- El teléfono y el correo salen solo si se escriben ahí; el WhatsApp del perfil no se copia. Lo que se muestra lo filtra `servicios/curriculum.ts`, que usa la clave de servicio: cualquier dato nuevo tiene que respetar `ocultas`.
- Recomendaciones: las escribe quien enseña en una academia donde la persona está inscripta, abriendo su enlace. Se ven cuando ella las acepta.
- El PDF (`servicios/curriculum-pdf.tsx`, `@react-pdf/renderer`) saca los emojis y los alfabetos no latinos: la letra no los trae.
- Requiere `0040_curriculum.sql`, prueba `supabase/tests/curriculum.sql`. Otras partes piden el código con `miCodigoCurriculum()` (`lib/curriculum.ts`).

## Cuidado de la comunidad
- **Denunciar** (`componentes/cuidado/Denunciar.tsx`): trabajos, historias, tomas, comentarios, perfiles, mensajes, opiniones, academias y cursos. Sumar algo denunciable es agregar una fila en `denuncia_tipos` y el botón. Un trabajo, historia o toma se esconde solo con una denuncia de "aparece un menor" o con 3 personas distintas, hasta que administración lo mira. Lo ya revisado sin falta no se vuelve a esconder.
- `/admin/cuidado`: no hacer nada, retirar, y suspender 7 días, 30 días o sin fecha. A la persona le llega el motivo a `/ayuda/pedidos` y puede responder ahí. Suspendida no publica, comenta ni escribe; conserva cursos y compras.
- **Bloquear** vale para los dos lados. Lo que se construya nuevo entre personas tiene que usar `hay_bloqueo(a, b)` (con sesión responde solo si una de las dos es quien pregunta) y `puede_participar()`.
- **Permiso de imagen**: al publicar se elige quién aparece. Con otra persona adulta se confirma su permiso. Con un menor se confirma la autorización de su madre, padre o tutor, no se guarda el lugar y no se ve hasta que administración lo aprueba.
- Todo lo que lea `trabajos` con la clave de servicio tiene que filtrar `estado = 'visible'`: ahí no actúan las reglas de la base.
- Un trabajo retirado sale del desafío de la semana (`0045_desafios_cuidado.sql`).
- Requiere `0028_cuidado.sql`, prueba `supabase/tests/cuidado.sql`.

## Ayuda y reclamos
- `/ayuda` (preguntas en `src/contenido/ayuda.ts`), `/ayuda/pedir` (con o sin cuenta) y `/ayuda/pedidos`. Se responde desde `/admin/ayuda`; sin cuenta, la respuesta va por correo y necesita Resend.
- La devolución se pide sobre una compra y administración ve si entró en el plazo legal y cuánto avanzó. La plata se devuelve a mano desde Mercado Pago; el webhook cierra el acceso y lo descuenta.
- **Garantía de 7 días** en cursos online de pago único: hasta el 20 % de los módulos completados y una vez por curso (`dominio/garantia.ts`). Está en la ficha, Ayuda y legales; `/admin/ayuda` dice si cada pedido entra. Cuenta módulos completados, no minutos vistos. Tiene que ser menor que `planes.dias_retencion` (14).
- Falta probar en producción un reclamo completo y el correo.

## Legales de Uruguay
- `/arrepentimiento`: Botón de arrepentimiento, 10 días corridos, con o sin cuenta, al pie de todas las páginas. La devolución se sigue haciendo a mano.
- `/aceptar`: la primera vez que alguien entra dice su fecha de nacimiento y acepta los textos; queda en `aceptaciones_legales`. Menos de 13 no puede, de 13 a 17 declara autorización. Se pide al ingresar y al abrir el inicio con sesión. La edad es una declaración, no se verifica.
- De un menor no se aprenden gustos (`sumar_gusto`). 
- Aviso de cookies (`AvisoCookies`, reglas en `dominio/cookies.ts`): a quien navega sin cuenta se le pregunta una vez, No y Sí iguales, y se cambia desde "Cookies" en el pie. Sin un Sí no se guardan en el navegador los rubros que mira ni el anuncio por el que llegó (ver "De dónde llega cada alumno"); el enlace de una academia o de un amigo dura hasta cerrar el navegador. Toda cookie nueva que no haga falta para usar la página tiene que respetar ese permiso.
- Instagram en las páginas de academias se carga con un toque si no hay sesión ni permiso.
- `/panel/academia/vendedor`: razón social, RUT, domicilio y correo de quien vende. Se ven en la ficha y en la mentoría antes de pagar.
- Requiere `0070_legales.sql`, prueba `supabase/tests/legales.sql`. Detalle en `docs/11-legales-uruguay.md`.

## Lanzamiento
- `/fundadores` (Founder Pass, 3 meses sin costo fijo), pie con legales en `/legales/*`, muro con filtro por rubro.
- Cursos: requisitos por módulo, orden, subida de video y revisión docente. Los módulos sin requisitos obligatorios se completan a mano.
- Vivos directos, con o sin fecha, para hasta 4 alumnos a la vez; con las claves de Cloudflare, hasta el tope del plan. Se reconectan solos y siguen aunque el servidor se reinicie. Cómo probarlos, límites y costos: `docs/13-vivos.md`. Requiere `0061_vivos_directos.sql`.
- Vivos: cierre, procesamiento y replay. La grabación necesita `PROVEEDOR_VIDEO=mux` y un plan con `grabacion_vivos`.
- Correos de compra, corrección y Founder Pass; recuperar contraseña; SEO (sitemap, robots, Open Graph, JSON-LD).
- Prueba SQL: `supabase/tests/lanzamiento.sql`.

## Ficha de curso y opiniones
- `/a/[academia]/[curso]` suma modalidad, fechas, logros, para quién es, materiales, preguntas, docente con sus trabajos y consulta por el WhatsApp de la academia. El docente lo carga en el editor del curso; se guarda en `cursos.ficha` y lo valida `src/dominio/ficha.ts`. Lo vacío no se muestra.
- Opiniones (`resenas`): solo quien está inscripto y completó un módulo. El admin puede ocultarlas desde la ficha del curso; el docente no.
- Catálogo con filtro online o presencial. Requiere `0016_ficha_curso.sql`: sin ella no abren las fichas ni el catálogo.
- Prueba SQL: `supabase/tests/ficha_curso.sql`.
- Ideas de la referencia marciamakeup.com que cambian el negocio, sin decidir: seña, descuento por transferencia, reserva de servicios, lista de materiales con tienda.

## Armador de cursos y guía para docentes
- `/panel/cursos/armar`: el docente escribe los pasos de cada clase y salen el texto, el guion para grabar, el quiz y las láminas. `/panel/cursos/[id]/material` suma fotos, portada y placa para redes. `/guia-docente` es pública y se guarda en PDF. Detalle en `docs/09-armador.md`.
- Requiere `0026_armador.sql`, prueba `supabase/tests/armador.sql`. El ayudante con inteligencia artificial está apagado hasta cargar `ANTHROPIC_API_KEY`.

## Publicidad
- `/panel/publicidad`: el docente promociona un curso o su academia eligiendo monto por día y duración. Pagar da más apariciones, no un puesto; varias compras de lo mismo se suman. Es ingreso de la plataforma, no toca la billetera.
- Las primeras academias con Founder Pass entran gratis al publicar su primer curso. Reglas y precios en `/admin/publicidad` (tabla `publicidad_config`).
- `<Destacados />` (`componentes/publicidad`) muestra la franja. Requiere `0015_publicidad.sql`; sin ella no dibuja nada.
- Prueba SQL: `supabase/tests/publicidad.sql`.
- Reparto (`promociones_para_mi`, `0027_publicidad_algoritmo.sql`): cada visita muestra hasta 6 anuncios por sorteo con peso. Peso = raíz de la inversión diaria × 4 si es de un rubro que le interesa × respuesta de la gente (0,5 a 2, contra el promedio). Sin la migración se muestra por monto, como antes.
- Vistas y toques: solo personas con cuenta, una vez por día, sin el equipo del anuncio; se borran a los 30 días. El docente ve los totales en su panel. Prueba SQL: `supabase/tests/publicidad_algoritmo.sql`.

## Cada persona ve lo suyo
- `/intereses` pregunta los rubros al registrarse o ingresar la primera vez (se puede saltear) y se edita desde Mi perfil. Quien ya tenía cuenta lo ve en el inicio.
- La base suma puntos por rubro sola (`gustos`, triggers y pesos en `peso_gusto`): mirar 1, me gusta 3, comentar 4, guardar o seguir 5, publicar 8, inscribirse 12, comprar 30. Elegir vale 20 y no vence; el resto pierde la mitad cada 30 días. No se guarda qué miró, solo el puntaje.
- Inicio, Explorar, historias, tomas y cursos: 4 de sus rubros o de quienes sigue y 1 de otro (`dominio/gustos.ts` y `trabajos_para_mi`). Con un filtro, una búsqueda u orden elegido no se personaliza.
- Publicidad: los anuncios de sus rubros tienen más chances de salir. Ver "Publicidad".
- Sin cuenta: mezcla que se ajusta con una cookie propia de 90 días.
- Las historias no tienen rubro propio: se usa el rubro principal de quien publica (`rubro_de_personas`).
- Requiere `0017_gustos.sql`; sin ella todo se ve por fecha, como antes. Prueba SQL: `supabase/tests/gustos.sql`.

## Turnos
- Botón "Reservar turno" en el perfil y en la vitrina cuando la agenda está activa. Reserva en `/reservar/[agenda]`, turnos propios en `/turnos`, agenda de quien atiende en `/agenda` y servicios, horarios, descansos y reglas en `/agenda/ajustes`.
- Una agenda por perfil y una por academia. La de la academia la configura quien es propietario y la atiende todo el equipo; los avisos le llegan al propietario. "Personas que atienden a la vez" permite varios turnos a la misma hora; todavía no se elige con quién.
- No cobra: sin seña, pago ni comisión hasta que Agustín lo decida.
- Todo se escribe con funciones de la base, con una traba por agenda para que dos personas no tomen la misma hora. Un bloqueo esconde la agenda y cancela los turnos entre los dos. Topes: 3 turnos próximos por agenda y 10 en total por persona.
- Otras partes ocupan la misma agenda con `agenda_libres`, `agenda_apartar` y `agenda_soltar`.
- El recordatorio sale solo dentro de las 24 h previas, si se reservó con más de 26 h. Requiere `0031_turnos.sql`, prueba `supabase/tests/turnos.sql`.

## Mentoría uno a uno
- Videollamada privada y paga con un docente que corrige el trabajo del alumno. El docente pone precio y duración en `/panel/mentorias`; el alumno reserva en `/mentoria/[id]` (listado en `/mentorias`, y tarjetas en el perfil, la academia y el curso).
- Los horarios son los de la agenda de turnos (`/agenda/ajustes`): un turno tapa una mentoría y al revés. El lugar se guarda 30 minutos mientras se paga; si el pago entra tarde y ya no hay lugar, el alumno elige otro horario.
- El alumno sube hasta 5 fotos o videos (bucket privado `mentorias`, solo los ven los dos) y el docente deja la corrección escrita en `/mentorias/[reserva]`.
- Reglas: el alumno cambia el horario hasta 24 h antes y cancela con devolución total hasta que empieza (arrepentimiento, `0070_legales.sql`). Si el docente cancela, el alumno elige otro horario o pide el dinero. Si el docente no entra en 15 minutos, puede pedir la devolución durante 7 días.
- Comisión: la del plan, igual que en los cursos (confirmado 2026-12-22). La retención cuenta desde el día de la llamada.
- Devoluciones: quedan en `/admin/mentorias`; se hacen a mano en Mercado Pago y se cierran solas con el webhook.
- Sala: video directo entre los dos dispositivos, sin grabar, abre 10 minutos antes y cierra 15 después. La señalización vive en memoria: funciona con una sola instancia del servidor. En redes muy cerradas puede no conectar; con `PROVEEDOR_VIVO=daily` usa Daily.
- Requiere `0031_turnos.sql` y `0035_mentoria.sql`, prueba `supabase/tests/mentoria.sql`. Falta probarla con dos celulares reales y con un pago real de Mercado Pago.

## De dónde llega cada alumno
- Cada academia tiene su enlace en `/panel/enlace` (`/con/<academia>` o `/con/<academia>/<curso>`): el alumno paga con descuento y la comisión es del 10 %. La publicidad que paga PulsoLook usa los enlaces de `/admin/campanas` (`/promo/<campaña>`): 50 %. Sin ninguno, la comisión del plan. Reglas en `docs/07-definiciones.md`; los números están en `origen_reglas`.
- **Un anuncio sin su enlace de campaña no cuenta**: se cobra la comisión normal.
- El docente ve cada venta con el alumno, el origen, la fecha y hora en que abrió el enlace y la comisión. Origen, comisión y descuento quedan escritos en la orden (`fijar_origen_orden`) y el cobro usa esa comisión.
- Sin permiso de cookies, el anuncio no se guarda en el navegador: `/promo/…` lo pasa en la dirección, queda en la memoria de la página (`lib/anuncio-visita.ts`) y pasa a la cuenta si la persona se registra o ingresa en esa visita y ya aceptó los textos legales, también con Google o confirmando el correo en otro aparato. Se pierde, y la venta paga la comisión del plan, si antes de ingresar recarga, cierra o sigue en otra pestaña.
- La llegada se guarda en la cookie `pulso_llegadas` y pasa a la cuenta al ingresar o al comprar. Si alguien abre el enlace en un aparato y compra en otro sin haber ingresado antes, no queda registrado.
- Requiere `0080_origen_alumnos.sql`, prueba `supabase/tests/origen_alumnos.sql`. Falta probarlo con un pago real de Mercado Pago.

## Español y portugués
- Toda la página en portugués de Brasil además del español, incluidos correos, avisos y currículum. Se elige sola según el celular, se cambia en el pie o en Mi perfil, y `/pt` abre directo en portugués (sirve para compartir). Cómo sumar textos: `docs/10-idiomas.md`.
- Queda en español lo que escriben las personas, Administración. Los precios siguen en la moneda de cada curso; cobrar en reales pide una cuenta de Mercado Pago de Brasil.
- Los legales en portugués son una ayuda de lectura: falta adaptarlos a las leyes de Brasil antes de vender ahí. Conviene que alguien de Brasil lea los textos.
- Google ve el sitio en español. Páginas propias en portugués para el buscador quedan para más adelante.
- Requiere `0060_idioma.sql` (idioma de cada persona, para escribirle). Sin ella correos y avisos salen en español. Prueba: `supabase/tests/idioma.sql`.

## Que Google nos encuentre
- `/rubros/<slug>` es la página de entrada de cada rubro (cursos, temas y guías). Su texto es `rubros.descripcion` (`0023`). `/explorar?rubro=` queda para filtrar y le indica a Google que la principal es `/rubros`.
- `/guias`: notas de técnica y de trabajo, en `src/contenido/guias.ts`. Sumar una es agregar un objeto: entra sola en el listado, en su rubro y en `sitemap.xml`. Las 10 primeras las escribió Claude; conviene que las lea alguien de cada oficio.
- Las academias de ejemplo (`academias.ejemplo`, `0025`) se ven en la página pero quedan fuera del mapa del sitio y de Google. Requiere `0025_academias_ejemplo.sql`: sin ella no abren las vitrinas ni las fichas de curso.
- Search Console: la propiedad `https://noxpory.com/academias/` está en la cuenta de Google de Agustín y se verifica con `public/google058f7351d30f9455.html` (no borrarlo). Al pasar a `pulsolook.com` hay que dar de alta el dominio nuevo; `GOOGLE_VERIFICACION` agrega la etiqueta HTML si hace falta.
- `robots.txt` se lee solo en la raíz del dominio: las reglas de `/academias` están también en `public/robots.txt` del repo Noxpory.

## Contenido automático
- `/admin/contenido` publica solo el material de PulsoLook en Historias, Tomas y Muro, y en Instagram y Facebook cuando se conecten. **Está apagado hasta que Agustín dé el OK**, con 53 piezas cargadas el 2026-12-22. Cómo funciona, cómo se carga y cómo se conectan las redes: `docs/08-contenido.md`.
- Requiere `0024_contenido.sql`, prueba `supabase/tests/contenido.sql`.

## Tienda de marcas y vendedores
- `/tienda` muestra productos por rubro, primero los de cada persona. Cualquiera arma su tienda en `/vender` (datos, productos, resultados) y **nada se ve hasta que se aprueba en `/admin/tienda`**. Si una tienda rechazada corrige sus datos, vuelve sola a la lista por revisar.
- La compra se cierra con el vendedor por WhatsApp o en su página. Se cuentan por día vistas, consultas, visitas a su página y agregados al carrito (`producto_conteo`). Son aproximados y no prueban una venta.
- **El pago adentro está hecho y en modo de prueba**: solo administración ve "Comprar" (`tienda_config.compra_directa`). Pedidos, stock, envío, devoluciones y comisión funcionan con la pasarela simulada; **falta probarlo contra Mercado Pago**, para lo que hay que cargar `MERCADOPAGO_CLIENT_ID` y `MERCADOPAGO_CLIENT_SECRET`. Abrirlo al público lo decide Agustín. Cobros, impuestos y pasos: `docs/12-tienda-cobros.md`.
- La comisión es del 10 % (confirmada el 2026-12-22) y los vendedores ya la ven. Se cambia en `/admin/tienda` y se guarda en `tienda_config`.
- Una receta puede enlazar un producto (`producto_id`) y muestra "Ver en la tienda" si sigue publicado.
- Requiere `0055_tienda.sql` y `0065_tienda_pedidos.sql`, pruebas `supabase/tests/tienda.sql` y `tienda_pedidos.sql`. No cargar marcas inventadas ni sin su permiso.

## Empresa y facturación
- Todavía no hay empresa (decidido el 2026-12-22): queda todo preparado para cuando la haya. Trámites en orden: `docs/14-empresa-y-facturacion.md`.
- `/admin/empresa`: datos de la empresa (salen solos en los legales), qué falta para cobrar de verdad y lo que hay que facturar por mes, con planilla. Requiere `0075_empresa.sql`.
- Con Mercado Pago real y sin esos datos, no se puede pagar.

## Instalar en el celular
- La página se instala como app desde el navegador, sin tienda. `src/app/manifest.ts` define nombre, íconos (`public/app/`) y alcance: solo `/academias`, porque el dominio lo comparten otros proyectos. No cambiar su `id` ni mudar de dominio sin avisar: quien ya la instaló tendría que instalarla de nuevo.
- La franja del inicio (`componentes/app/InvitarInstalar.tsx`) sale solo en el celular; si la cierran, vuelve a los 30 días. Android instala con un toque; iPhone no lo permite y lleva a `/instalar`, con los pasos. También hay enlaces en el pie y en Mi perfil.
- Probada con Chrome y con un iPhone simulado; falta un iPhone y un Android reales, incluido ingresar con Google desde la app instalada.

## Publicación
- Página: https://noxpory.com/academias. **Fusionar en `main` publica solo** desde el 2026-12-22: el servicio `academias` de Railway sigue la rama `main` de este repo. Necesita la rama guardada en el servicio y acceso de la app de GitHub de Railway a este repo. Si un cambio no aparece en Deployments, publicar el último commit de `main` desde Railway y revisar esas dos cosas. No usar `railway up`: publica por fuera de `main`.
- Migraciones `0001` a `0016` aplicadas en producción y anotadas en `supabase_migrations.schema_migrations` (la `0011` no existe). Verificado el 2026-12-22.
- Las migraciones nuevas de `supabase/migrations` se aplican solas en cada publicación (`scripts/predeploy.sh`). `DATABASE_URL` se corrigió el 2026-12-22 y usa el Session pooler de Supabase; el registro del deploy tiene que decir `[migrar] Base al día.` Si no logra conectar, publica igual y solo avisa ahí.

## Pendiente
**Ahora**
- Probados en la página el 2026-12-22: ingreso, inscripción, quiz, bloqueo de módulos, entrega con foto y su corrección, publicar trabajo e historia, historia aprobada visible para otra cuenta, mensajes con permiso previo, programar y cancelar un vivo, compra y suscripción simuladas con su reparto en el libro, y verificación de docentes. Falta: tocar Aprobar en una historia desde `/admin`, videos, pedir un retiro (el saldo se libera a los 14 días), publicidad (necesita un curso publicado propio) y transmitir un vivo.

**Más adelante**
- Dominio `pulsolook.com`, correo (Resend y DNS), WhatsApp y datos legales. Los textos legales siguen la ley uruguaya; faltan los datos del titular y los trámites de `docs/11-legales-uruguay.md`.
- Mux, necesario para subir videos y para el replay. Daily es opcional.
- Probar Mercado Pago, Stripe, Mux, Daily y Resend: los adaptadores están escritos, sin validar contra las APIs reales.
- Antes de cobrar de verdad, compensar en el libro el saldo de las ventas simuladas.
- Badges automáticos por criterio.

## Dónde está cada cosa
- `docs/07-definiciones.md`: negocio, planes y retiros. `docs/05-marca.md`: marca. `marca/`: logos, animaciones y sus fuentes.
