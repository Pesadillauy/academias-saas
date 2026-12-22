/**
 * Guías públicas de /guias. Responden lo que la gente del oficio busca en Google.
 * Para sumar una: agregar un objeto acá. Entra sola en el listado, en la página de su rubro y en el mapa del sitio.
 * `rubro` es un slug de la tabla `rubros`; null = sirve para todos.
 */
export interface SeccionGuia { titulo: string; parrafos?: string[]; lista?: string[]; pasos?: string[]; tabla?: { columnas: string[]; filas: string[][] } }
export interface Guia {
  slug: string; titulo: string; descripcion: string; rubro: string | null; para: "estudiante" | "docente"; imagen: string;
  /** Día de la última revisión del texto, AAAA-MM-DD. */
  revisada: string;
  secciones: SeccionGuia[]; preguntas: { pregunta: string; respuesta: string }[];
}

const REVISADA = "2026-12-22";

export const GUIAS: Guia[] = [
  {
    slug: "como-hacer-un-fade", rubro: "barberia", para: "estudiante", imagen: "/landing/rubros/barberia.jpg", revisada: REVISADA,
    titulo: "Cómo hacer un fade paso a paso",
    descripcion: "Guías, alturas y orden de trabajo para lograr un degradado parejo, y cómo corregir las líneas que quedan marcadas.",
    secciones: [
      { titulo: "Elegí la altura antes de prender la máquina", parrafos: ["Un fade es una transición gradual de muy corto a más largo. Lo que cambia entre un tipo y otro es dónde termina la parte más corta."], lista: ["Bajo: arranca apenas por encima de la oreja y la nuca. Es el más discreto.", "Medio: sube hasta la zona de la sien. Funciona en casi todas las cabezas.", "Alto: llega cerca de la línea donde la cabeza empieza a curvar. Marca más el contraste.", "Taper: solo degrada patillas y nuca, y deja el resto con largo."] },
      { titulo: "Qué largo deja cada guía", parrafos: ["Los números son bastante parecidos entre marcas, pero medí los de tu máquina: puede haber diferencias."], tabla: { columnas: ["Guía", "Largo aproximado"], filas: [["0,5", "1,5 mm"], ["1", "3 mm"], ["1,5", "4,5 mm"], ["2", "6 mm"], ["3", "10 mm"], ["4", "13 mm"]] } },
      { titulo: "El orden de trabajo", pasos: ["Mirá la cabeza seca y peinada. Buscá remolinos, cicatrices y zonas con menos pelo: ahí vas a tener que ajustar.", "Marcá la primera línea con la máquina sin guía y la palanca cerrada, siguiendo la altura elegida en toda la cabeza.", "Abrí la palanca y subí uno o dos centímetros. Despegá la máquina al final de cada pasada, con un movimiento de cuchara.", "Repetí con la guía 1 abierta y después cerrada, siempre subiendo por franjas cortas.", "Seguí con la guía 2 hasta unir con el largo de arriba, y terminá esa unión con tijera sobre peine.", "Volvé a las líneas que se ven con la palanca a mitad de recorrido, usando solo la punta de la cuchilla.", "Cerrá con los contornos, y recién al final revisá los dos lados de frente en el espejo."] },
      { titulo: "Si quedó una línea marcada", parrafos: ["La causa más común es haber subido demasiado con la medida más corta. No la persigas bajando la guía de golpe: usá la medida que está justo por debajo de la línea, con la palanca intermedia, y trabajá solo sobre la sombra.", "Si la línea sigue, cambiá la luz. Muchas veces es una sombra de la forma de la cabeza y no un error de corte."] },
      { titulo: "Cómo practicar", lista: ["Empezá por fades bajos: hay menos superficie para unir y el error se nota menos.", "Sacá una foto de cada lado con la misma luz y comparalas.", "Practicá la misma altura varias veces antes de pasar a otra."] },
    ],
    preguntas: [
      { pregunta: "¿Se empieza de abajo hacia arriba o al revés?", respuesta: "Los dos caminos sirven. De abajo hacia arriba es más fácil para aprender porque la línea guía queda a la vista. De arriba hacia abajo da más margen, porque siempre estás dejando más largo del necesario." },
      { pregunta: "¿Cada cuánto hay que retocar un fade?", respuesta: "Depende de cuánto contraste tenga. Un fade a piel pierde definición en una o dos semanas; uno bajo o un taper suele aguantar tres o cuatro." },
    ],
  },
  {
    slug: "desinfectar-herramientas-de-barberia", rubro: "barberia", para: "estudiante", imagen: "/landing/cursos/barberia-2.jpg", revisada: REVISADA,
    titulo: "Cómo limpiar y desinfectar las herramientas de barbería",
    descripcion: "Diferencia entre limpiar, desinfectar y esterilizar, y qué hacer con máquinas, tijeras, peines y navajas entre cliente y cliente.",
    secciones: [
      { titulo: "Limpiar no es lo mismo que desinfectar", lista: ["Limpiar es sacar pelo, piel y grasa. Va siempre primero: un desinfectante no actúa bien sobre una herramienta sucia.", "Desinfectar es eliminar la mayoría de los microorganismos con un producto habilitado para ese uso.", "Esterilizar elimina también las esporas, y necesita un equipo como la autoclave. Las cabinas de luz UV sirven para guardar, no para esterilizar."] },
      { titulo: "Entre cliente y cliente", pasos: ["Sacá el pelo con un cepillo limpio.", "Lavá con agua y detergente lo que se puede mojar: peines, cepillos y guías. Enjuagá y secá.", "Aplicá el desinfectante y respetá el tiempo de contacto que dice la etiqueta. Si se seca antes, no terminó de actuar.", "En las cuchillas de la máquina usá un producto apto para metal, dejá actuar y después poné una gota de aceite.", "Guardá en un lugar limpio y cerrado, separado de lo que está sin procesar."] },
      { titulo: "Lo que no se reutiliza", parrafos: ["Las hojas de afeitar y las navajas descartables se usan con una sola persona y se tiran en un recipiente rígido para cortantes. Lo mismo con el papel de cuello. La capa no debe tocar la piel: para eso está el papel o una toalla limpia."] },
      { titulo: "Si hay sangre", parrafos: ["Frená el servicio, ponete guantes y cubrí el corte. Todo lo que tocó sangre se separa, se limpia y se desinfecta antes de volver a usarse; lo descartable se tira. Después, lavate las manos aunque hayas usado guantes."] },
      { titulo: "Antes de abrir", parrafos: ["Cada país y cada ciudad tiene sus reglas de habilitación e higiene. Consultá las de tu intendencia o ministerio de salud: esta guía no las reemplaza."] },
    ],
    preguntas: [
      { pregunta: "¿Alcanza con pasar alcohol?", respuesta: "El alcohol al 70 % desinfecta superficies limpias si las mantiene mojadas el tiempo necesario, pero se evapora rápido. Seguí lo que indica el fabricante de la herramienta y del producto." },
      { pregunta: "¿Cada cuánto se aceita la máquina?", respuesta: "Una gota después de cada limpieza de las cuchillas es una buena costumbre. Sin aceite, la cuchilla calienta, tira del pelo y se gasta antes." },
    ],
  },
  {
    slug: "kapping-esculpidas-o-semipermanente", rubro: "unas", para: "estudiante", imagen: "/landing/rubros/unas.jpg", revisada: REVISADA,
    titulo: "Kapping, esculpidas o semipermanente: diferencias y cuándo usar cada uno",
    descripcion: "Qué hace cada técnica, cuánto dura, cómo se retira y cómo elegir según el estado de la uña y el largo que se busca.",
    secciones: [
      { titulo: "Las tres técnicas en una tabla", tabla: { columnas: ["", "Semipermanente", "Kapping", "Esculpidas"], filas: [["Qué hace", "Da color y brillo", "Refuerza la uña natural", "Da largo y forma"], ["Alarga", "No", "No", "Sí"], ["Material", "Esmalte de curado", "Gel o acrílico", "Gel, acrílico o polygel"], ["Mantenimiento", "Cada 2 a 3 semanas", "Cada 3 semanas", "Cada 3 semanas"]] }, parrafos: ["Los tiempos son orientativos: dependen de cuánto crece la uña y del uso de las manos."] },
      { titulo: "Cómo elegir", lista: ["Uña sana y buscás color que dure: semipermanente.", "Uña que se quiebra cuando crece: kapping, que le suma una capa de resistencia.", "Querés largo o corregir la forma: esculpidas.", "Uña con dolor, manchas, despegada o con signos de hongos: ninguna. Hace falta que la vea un profesional de la salud antes de taparla."] },
      { titulo: "La preparación decide cuánto dura", pasos: ["Desinfectá tus manos y las de quien atendés.", "Empujá la cutícula y retirá la que quedó pegada sobre la uña, sin lastimar.", "Sacá el brillo con una lima suave. No hace falta afinar la uña.", "Limpiá el polvo y deshidratá la superficie.", "Aplicá en capas finas, sin tocar la piel, y sellá el borde libre.", "Curá con la lámpara y el tiempo que indica el fabricante de ese producto."] },
      { titulo: "Retirar sin dañar", parrafos: ["La mayoría de las uñas finas después de un servicio no se dañaron por el producto sino por cómo se sacó. Nunca se arranca ni se hace palanca. El semipermanente se afloja con removedor; el gel duro no se disuelve y se rebaja con lima o torno, dejando una capa fina para no tocar la uña natural."] },
    ],
    preguntas: [
      { pregunta: "¿Hay que dejar descansar las uñas?", respuesta: "La uña es queratina y no respira, así que no necesita descansos si está sana y el retiro se hace bien. Si está fina, dolorida o lastimada, sí conviene parar hasta que crezca." },
      { pregunta: "¿Por qué arde al poner la mano en la lámpara?", respuesta: "El gel libera calor al endurecer. Se siente más con capas gruesas o uñas finas. Usá capas más delgadas y sacá la mano unos segundos si molesta." },
    ],
  },
  {
    slug: "por-que-se-levanta-el-semipermanente", rubro: "unas", para: "estudiante", imagen: "/landing/cursos/unas-2.jpg", revisada: REVISADA,
    titulo: "Por qué se levanta el esmalte semipermanente y cómo evitarlo",
    descripcion: "Las causas más comunes del levantamiento según dónde aparece, y qué cambiar en la preparación, la aplicación y el curado.",
    secciones: [
      { titulo: "Mirá dónde se levanta", tabla: { columnas: ["Dónde", "Causa probable", "Qué cambiar"], filas: [["Cerca de la cutícula", "Quedó piel sobre la uña o el producto tocó la cutícula", "Limpiar mejor y dejar un margen fino sin producto"], ["En la punta", "No se selló el borde libre", "Pasar el pincel por el canto en cada capa"], ["En los costados", "Producto acumulado o falta de limado", "Capas más finas y preparar bien los laterales"], ["En toda la uña", "Superficie con grasa o curado incompleto", "Deshidratar y revisar la lámpara"]] } },
      { titulo: "Los errores que más se repiten", lista: ["Capas gruesas: por fuera parecen secas y por dentro quedan blandas.", "Mezclar marcas sin saber si la lámpara cura ese producto.", "Tocar la uña con los dedos después de deshidratarla.", "Usar crema o aceite antes del servicio."] },
      { titulo: "Si el producto toca la piel, retiralo antes de curar", parrafos: ["No es solo un tema de duración. El contacto repetido del producto sin curar con la piel puede provocar alergia, y esa sensibilidad suele quedar para siempre. Si toca la piel, limpialo con un palito antes de poner la mano en la lámpara. Usá guantes y trabajá con ventilación."] },
      { titulo: "Qué decirle a quien atendés", lista: ["Usar guantes para lavar y limpiar.", "No usar las uñas como herramienta.", "Poner aceite de cutículas a partir de ese día.", "Si algo se levanta, no arrancarlo: volver para repararlo."] },
    ],
    preguntas: [
      { pregunta: "¿Se puede pegar lo que se levantó?", respuesta: "No conviene. Debajo puede haber quedado humedad. Lo correcto es retirar esa parte, limpiar y volver a aplicar." },
      { pregunta: "¿Cuánto debería durar?", respuesta: "Entre dos y tres semanas es lo esperable. Si se levanta antes de la primera semana, revisá la preparación y el curado." },
    ],
  },
  {
    slug: "ondas-con-buclera-que-duren", rubro: "peluqueria-femenina", para: "estudiante", imagen: "/landing/cursos/peluqueria-femenina-2.jpg", revisada: REVISADA,
    titulo: "Ondas con buclera que duran todo el día",
    descripcion: "Preparación, temperatura, tamaño del mechón y enfriado: los cuatro puntos que hacen que una onda no se caiga a la hora.",
    secciones: [
      { titulo: "La onda se fija cuando se enfría", parrafos: ["El calor afloja la estructura del pelo y le permite tomar otra forma. Esa forma queda recién cuando baja la temperatura. Por eso, una onda que se suelta y se peina caliente se cae, aunque la buclera sea muy buena."] },
      { titulo: "Preparación", lista: ["El pelo tiene que estar completamente seco: con humedad se daña y la onda no toma.", "Lavado del día anterior, o con poco acondicionador en medios y raíz. El pelo muy suave resbala.", "Protector térmico siempre, repartido con peine.", "Espuma o spray de textura en pelo lacio y fino."] },
      { titulo: "Temperatura según el pelo", tabla: { columnas: ["Pelo", "Punto de partida"], filas: [["Fino, decolorado o dañado", "150 a 160 °C"], ["Normal", "170 a 185 °C"], ["Grueso o resistente", "190 a 200 °C"]] }, parrafos: ["Empezá por el valor más bajo y subí solo si el mechón no toma forma. Si huele a quemado o sale humo sin haber puesto producto, bajá enseguida."] },
      { titulo: "Paso a paso", pasos: ["Dividí en secciones horizontales, de la nuca hacia arriba.", "Tomá mechones de unos 2 a 3 centímetros. Cuanto más finos, más marcada y duradera la onda.", "Enrollá dejando la punta afuera si querés un resultado más natural.", "Sostené entre 5 y 10 segundos y soltá sin tirar.", "Sujetá la onda enrollada con una pinza, o dejala caer en la mano, hasta que se enfríe.", "Cuando toda la cabeza esté fría, abrí con los dedos o un peine ancho.", "Fijá con laca a unos 30 centímetros."] },
    ],
    preguntas: [
      { pregunta: "¿Qué grosor de buclera uso?", respuesta: "De 25 mm para rulos marcados, de 32 mm para ondas clásicas y de 38 mm para movimiento suave en pelo largo. En pelo que no retiene, elegí una medida menos." },
      { pregunta: "¿Hacia qué lado se enrolla?", respuesta: "Los mechones que enmarcan la cara, hacia atrás. En el resto, alternar la dirección da un resultado más suelto; usar siempre la misma da una onda más pareja, estilo Hollywood." },
    ],
  },
  {
    slug: "altura-de-tono-y-fondo-de-aclaracion", rubro: "colorimetria", para: "estudiante", imagen: "/landing/rubros/colorimetria.jpg", revisada: REVISADA,
    titulo: "Altura de tono y fondo de aclaración: la base de la colorimetría",
    descripcion: "Tabla de alturas del 1 al 10, qué fondo aparece al aclarar y con qué reflejo se neutraliza cada uno.",
    secciones: [
      { titulo: "Qué es la altura de tono", parrafos: ["Es la medida de qué tan claro u oscuro es un color, en una escala del 1 (negro) al 10 (rubio muy claro). No dice nada del reflejo: un 7 puede ser ceniza, dorado o cobrizo y siempre es un 7.", "En la numeración de la mayoría de las marcas, lo que va antes del punto es la altura y lo que va después es el reflejo. Los números de reflejo cambian según la marca, así que mirá siempre su carta."] },
      { titulo: "El fondo que aparece al aclarar", parrafos: ["Al aclarar, el pigmento natural no desaparece de golpe: va dejando a la vista los tonos cálidos que estaban tapados."], tabla: { columnas: ["Altura", "Nombre", "Fondo de aclaración", "Se neutraliza con"], filas: [["4", "Castaño", "Rojo", "Verde"], ["5", "Castaño claro", "Rojo anaranjado", "Verde azulado"], ["6", "Rubio oscuro", "Naranja", "Azul"], ["7", "Rubio", "Amarillo anaranjado", "Azul violeta"], ["8", "Rubio claro", "Amarillo", "Violeta"], ["9", "Rubio muy claro", "Amarillo claro", "Violeta suave"], ["10", "Rubio platino", "Amarillo muy claro", "Violeta muy suave"]] } },
      { titulo: "Por qué se neutraliza así", parrafos: ["En el círculo cromático, los colores enfrentados se apagan entre sí: azul con naranja, violeta con amarillo, verde con rojo. Neutralizar no es aclarar. Si el fondo es naranja y el objetivo es un rubio 9, ningún matizador lo resuelve: falta aclaración."] },
      { titulo: "Cómo usarlo antes de mezclar", pasos: ["Identificá la altura natural y la que tienen hoy medios y puntas, con luz de día.", "Definí la altura del objetivo.", "Buscá en la tabla el fondo que vas a encontrar en esa altura.", "Decidí si ese fondo te sirve o si hay que neutralizarlo.", "Hacé una prueba de mechón. Es la única forma de saber cómo responde ese pelo."] },
      { titulo: "Cuidados", lista: ["Hacé la prueba de alergia que indica el fabricante, por lo general 48 horas antes, aunque la persona ya se haya teñido.", "Color sobre color no aclara: sobre un pelo teñido, un tinte más claro no levanta el tono.", "Si hubo henna o tintes caseros, avisá que el resultado puede no ser previsible y probá primero en un mechón."] },
    ],
    preguntas: [
      { pregunta: "¿Por qué el rubio se pone amarillo a las semanas?", respuesta: "El matiz violeta que tapaba el fondo amarillo se va con los lavados. Un shampoo matizador cada tanto lo mantiene; usarlo de más deja reflejos grises o violetas." },
      { pregunta: "¿Se puede pasar de negro a rubio platino en un día?", respuesta: "En la mayoría de los casos no conviene. Son muchas alturas y el pelo puede romperse. Es más seguro hacerlo en varias sesiones, con tiempo y tratamiento entre una y otra." },
    ],
  },
  {
    slug: "limpieza-facial-paso-a-paso", rubro: "estetica", para: "estudiante", imagen: "/landing/rubros/estetica.jpg", revisada: REVISADA,
    titulo: "Limpieza facial profesional paso a paso",
    descripcion: "El orden de una limpieza facial en cabina, qué preguntar antes de empezar y cuándo conviene no hacerla.",
    secciones: [
      { titulo: "Primero, preguntar", parrafos: ["La ficha de cada cliente no es un trámite: es lo que evita un problema."], lista: ["Alergias y reacciones anteriores a cosméticos.", "Medicación, sobre todo isotretinoína o cremas con retinoides.", "Embarazo o lactancia.", "Sol, depilación o procedimientos en los últimos días.", "Qué usa en su casa y qué le molesta de su piel."] },
      { titulo: "Cuándo no hacerla", lista: ["Heridas, quemaduras de sol o herpes activo.", "Acné inflamado con dolor o pus.", "Tratamiento con isotretinoína, salvo que su dermatólogo lo autorice.", "Cualquier lesión que no reconozcas. No se diagnostica en cabina: se deriva."] },
      { titulo: "Paso a paso", pasos: ["Lavate las manos, usá guantes y prepará todo el material limpio.", "Desmaquillá y limpiá con un producto acorde al tipo de piel.", "Exfoliá suave. En piel sensible, elegí una opción enzimática o salteá este paso.", "Ablandá con vapor suave o compresas tibias durante unos minutos. Evitalo en piel con rosácea o muy reactiva.", "Hacé las extracciones solo donde el comedón sale sin forzar. Si no sale, no insistas.", "Calmá con una mascarilla según lo que muestre la piel en ese momento.", "Hidratá y cerrá con protector solar si es de día."] },
      { titulo: "Qué recomendar para la casa", lista: ["No maquillarse ni tocarse la cara el resto del día.", "Sin exfoliantes ni ácidos por dos o tres días.", "Protector solar todos los días.", "Consultar si el enrojecimiento sigue después de 48 horas."] },
    ],
    preguntas: [
      { pregunta: "¿Cada cuánto se hace?", respuesta: "Para la mayoría de las pieles, cada cuatro a ocho semanas. Más seguido puede irritar. La frecuencia se ajusta viendo cómo responde la piel." },
      { pregunta: "¿Es normal que quede roja?", respuesta: "Un enrojecimiento leve que baja en horas es esperable. Si hay ardor fuerte, hinchazón o ampollas, hay que consultar a un médico." },
    ],
  },
  {
    slug: "preparar-la-piel-antes-de-maquillar", rubro: "maquillaje", para: "estudiante", imagen: "/landing/rubros/maquillaje.jpg", revisada: REVISADA,
    titulo: "Cómo preparar la piel antes de maquillar para que dure",
    descripcion: "Preparación según el tipo de piel, orden de productos y tiempos de espera para que la base no se corte ni brille.",
    secciones: [
      { titulo: "La base se corta por lo que hay debajo", parrafos: ["Cuando una base se separa, hace bolitas o marca la piel seca, casi siempre el motivo es la preparación: demasiado producto, poco tiempo de espera o fórmulas que no se llevan bien entre sí."] },
      { titulo: "Según el tipo de piel", tabla: { columnas: ["Piel", "Hidratación", "Prebase"], filas: [["Seca", "Crema nutritiva, con masaje", "Luminosa o ninguna"], ["Grasa", "Gel liviano", "Matificante, solo en la zona T"], ["Mixta", "Liviana, más en mejillas", "Por zonas"], ["Madura", "Hidratante con buen deslizamiento", "Suavizante, en capa fina"]] } },
      { titulo: "Paso a paso", pasos: ["Limpiá la piel aunque llegue sin maquillaje.", "Hidratá cara, contorno de ojos y labios. Esperá entre tres y cinco minutos.", "Si es de día, aplicá protector solar y volvé a esperar.", "Sacá el exceso apoyando un pañuelo, sin frotar.", "Poné prebase solo donde hace falta.", "Aplicá la base en capas finas, a toques, desde el centro hacia afuera.", "Sellá con poco polvo en las zonas que se mueven o brillan."] },
      { titulo: "Probá la compatibilidad", parrafos: ["Mezclá una gota de la prebase con una de la base en el dorso de la mano. Si se separan o hacen grumos, en la cara va a pasar lo mismo. Como orientación, combiná productos de base parecida: agua con agua y silicona con silicona."] },
      { titulo: "Higiene del kit", lista: ["Sacá los productos en crema con espátula y trabajá sobre una paleta.", "Usá aplicadores descartables para máscara y labiales.", "Lavá los pinceles entre una persona y otra.", "No maquilles sobre un ojo irritado o con infección."] },
    ],
    preguntas: [
      { pregunta: "¿Conviene probar el maquillaje antes de un evento?", respuesta: "Sí. En novias y quince es lo más seguro, con la misma preparación y mirando cómo está a las cuatro o cinco horas." },
      { pregunta: "¿El spray fijador reemplaza al polvo?", respuesta: "No hacen lo mismo. El polvo controla brillo y movimiento; el spray une las capas. En piel seca puede alcanzar con el spray." },
    ],
  },
  {
    slug: "portafolio-para-conseguir-clientes", rubro: null, para: "estudiante", imagen: "/landing/vivo/principal.jpg", revisada: REVISADA,
    titulo: "Cómo armar un portafolio que te consiga clientes",
    descripcion: "Qué trabajos mostrar, cómo sacar fotos parejas con el celular y qué escribir para que te consulten, aunque recién empieces.",
    secciones: [
      { titulo: "Mostrá lo que querés que te pidan", parrafos: ["El portafolio atrae más de lo que muestra. Si querés hacer balayage, tiene que haber balayage. Elegí entre nueve y doce trabajos buenos y sacá el resto: quien mira recuerda el más flojo."] },
      { titulo: "Fotos parejas con el celular", lista: ["Luz de ventana, de costado. Apagá las luces amarillas del local.", "Siempre el mismo fondo, liso y sin cosas atrás.", "El antes y el después, desde el mismo lugar y con la misma luz.", "Limpiá la lente. Parece obvio y es lo que más arruina fotos.", "Sin filtros que cambien el color: en tu oficio, el color es el trabajo."] },
      { titulo: "Pedí permiso", parrafos: ["Preguntá antes de publicar a una persona, más si se le ve la cara, y guardá el sí por escrito. Si es menor de edad, el permiso lo da quien la tiene a cargo."] },
      { titulo: "Qué escribir en cada trabajo", pasos: ["Qué pidió la persona.", "Qué técnica usaste y por qué.", "Cuánto tiempo llevó.", "Qué mantenimiento necesita.", "Cómo reservar o consultarte."] },
      { titulo: "Si recién empezás", parrafos: ["Practicá con conocidos y contalo así. Mostrar tu proceso y cómo mejoraste genera más confianza que aparentar una experiencia que no tenés. Nunca publiques trabajos de otra persona como propios."] },
    ],
    preguntas: [
      { pregunta: "¿Cuántas fotos hacen falta para empezar?", respuesta: "Con seis trabajos bien fotografiados alcanza. Es mejor que treinta fotos desparejas." },
      { pregunta: "¿Cada cuánto se actualiza?", respuesta: "Una vez por mes cambiá los dos trabajos más flojos por otros nuevos. Así mejora sin volverse una carga." },
    ],
  },
  {
    slug: "crear-un-curso-online-de-tu-oficio", rubro: null, para: "docente", imagen: "/landing/vivo/docentes.jpg", revisada: REVISADA,
    titulo: "Cómo crear un curso online de tu oficio y empezar a venderlo",
    descripcion: "Cómo elegir el tema, dividirlo en módulos con práctica, grabar con lo que tenés y ponerle precio.",
    secciones: [
      { titulo: "Empezá por un resultado concreto", parrafos: ["“Curso de barbería” es demasiado grande para un primer curso. “Tu primer fade bajo, parejo de los dos lados” se entiende, se puede enseñar en pocas horas y se puede comprobar. Elegí algo que ya te preguntan."] },
      { titulo: "Dividilo en módulos con práctica", pasos: ["Escribí qué va a poder hacer la persona al terminar.", "Anotá los pasos en el orden en que los hacés trabajando.", "Agrupalos en cuatro a ocho módulos.", "Sumá a cada uno una práctica que se pueda mostrar en foto o video.", "Definí qué mirás para darla por buena, y contáselo antes."] },
      { titulo: "Grabá con lo que tenés", lista: ["El celular apoyado en un trípode alcanza.", "El audio importa más que la imagen: usá un micrófono de solapa y un lugar sin eco.", "Mostrá las manos de cerca y sin taparte.", "Videos de cinco a diez minutos, un tema por video.", "No uses música ni imágenes de otros sin permiso."] },
      { titulo: "Ponele precio", parrafos: ["Mirá qué cobran cursos parecidos y sumá lo que el tuyo tiene de distinto: corrección de prácticas, clases en vivo o grupo chico. La corrección lleva tiempo, así que calculá cuántas personas podés seguir bien por mes antes de definir el número."] },
      { titulo: "Conseguí las primeras personas", lista: ["Avisá a clientes y colegas antes de grabar todo: si a nadie le interesa, cambiás el tema a tiempo.", "Mostrá un fragmento útil, que sirva aunque no compren.", "Hacé una primera edición con pocas personas y pediles una opinión sincera."] },
      { titulo: "Cómo funciona en PulsoLook", parrafos: ["Abrís tu academia con tu logo y tus colores, armás los módulos y definís qué hace falta para desbloquear cada uno: un quiz, una práctica que corregís vos o la asistencia a una clase en vivo. El costo depende del plan que elijas y está a la vista en la página de planes."] },
    ],
    preguntas: [
      { pregunta: "¿Hace falta título para enseñar?", respuesta: "Depende del país y de lo que ofrezcas. Para compartir tu técnica en un curso no formal, en general no, pero no se puede prometer un título oficial ni una habilitación. Consultá la norma de tu país." },
      { pregunta: "¿Cuánto debería durar un primer curso?", respuesta: "Entre una y tres horas de video, más la práctica. Es suficiente para lograr un resultado y no te frena meses grabando." },
    ],
  },
];

export const buscarGuia = (slug: string) => GUIAS.find((g) => g.slug === slug);

/** Mismo rubro primero, después las que sirven para todos, y al final el resto. */
export function guiasRelacionadas(g: Guia, cantidad = 3): Guia[] {
  const cerca = (x: Guia) => (x.rubro === g.rubro ? 0 : x.rubro === null ? 1 : 2);
  return GUIAS.filter((x) => x.slug !== g.slug).sort((a, b) => cerca(a) - cerca(b)).slice(0, cantidad);
}

/** Minutos de lectura, a unas 200 palabras por minuto. */
export function minutosLectura(g: Guia): number {
  const texto = g.secciones.flatMap((s) => [s.titulo, ...(s.parrafos ?? []), ...(s.lista ?? []), ...(s.pasos ?? []), ...(s.tabla?.filas.flat() ?? [])]).concat(g.preguntas.flatMap((p) => [p.pregunta, p.respuesta])).join(" ");
  return Math.max(1, Math.round(texto.split(/\s+/).length / 200));
}
