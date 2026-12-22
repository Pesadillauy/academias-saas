/**
 * Lo que PulsoLook espera de un curso y cómo grabarlo con un celular. Lo usan /guia-docente y el armador.
 * Los consejos por rubro van por slug de la tabla `rubros`; un rubro sin entrada usa los generales.
 */
export const LO_QUE_ESPERAMOS = [
  { titulo: "Un resultado claro", texto: "Al leer el título se entiende qué va a saber hacer la persona. “Tu primer fade bajo” sí; “Curso de barbería” es demasiado amplio." },
  { titulo: "Clases cortas, una idea por vez", texto: "De 4 a 8 clases, con videos de 5 a 10 minutos. Si una clase enseña dos técnicas, son dos clases." },
  { titulo: "Las manos se ven siempre", texto: "La cámara mira el trabajo de cerca, con buena luz y sin nada que tape. Es lo que más valora quien aprende a distancia." },
  { titulo: "La voz se entiende", texto: "Sin música fuerte, secador ni ruido de calle. Si hay que elegir, mejor buen sonido que buena cámara." },
  { titulo: "Se explica el porqué", texto: "No alcanza con mostrar: contá por qué lo hacés así y en qué te fijás para saber que quedó bien." },
  { titulo: "Hay algo para practicar", texto: "Una foto o un video corto que mandan y vos corregís. Sin práctica corregida, es solo un video más." },
];

export const DE_PRESENCIAL_A_ONLINE = [
  { titulo: "Elegí una sola cosa para enseñar", texto: "Pensá en lo que más te preguntan tus alumnos o colegas. Ese es tu primer curso." },
  { titulo: "Escribí tu clase como la das", texto: "¿Qué hacés primero? ¿Y después? Anotá cada paso en un renglón, en el orden real, aunque te parezca obvio." },
  { titulo: "Cortala donde harías una pausa", texto: "Cada vez que en el salón dirías “hasta acá, ¿se entendió?”, termina una clase y empieza otra." },
  { titulo: "Anotá los errores que siempre corregís", texto: "En persona los ves y los corregís en el momento. En video hay que mostrarlos antes de que pasen." },
  { titulo: "Definí qué te tienen que mostrar", texto: "Decidí qué foto o video te sirve para saber si salió bien, y desde qué ángulo." },
];

export const PARA_GRABAR = [
  { titulo: "Celular acostado y quieto", texto: "Siempre horizontal, en un trípode o apoyado firme. Limpiá la cámara con un paño: es el arreglo más barato que existe." },
  { titulo: "Usá la cámara de atrás", texto: "Tiene mejor calidad que la de selfies. En los ajustes, elegí 1080p." },
  { titulo: "Luz de frente", texto: "Ponete mirando a una ventana, nunca con la ventana atrás. De noche, un aro de luz o una lámpara blanca." },
  { titulo: "Micrófono cerca", texto: "Uno de solapa alcanza. Si no tenés, grabá la imagen y después la voz con el celular cerca de la boca." },
  { titulo: "Una toma por paso", texto: "No grabes todo de corrido. Si te equivocás, repetís solo ese pedacito." },
  { titulo: "Probá 20 segundos antes", texto: "Grabá, miralo y escuchalo con auriculares. Recién ahí empezá en serio." },
];

export const TOMAS = [
  { plano: "cara", titulo: "Vos hablando", texto: "Para saludar y contar qué van a aprender. Se te ve de la cintura para arriba." },
  { plano: "mesa", titulo: "La mesa desde arriba", texto: "Para mostrar herramientas y productos. El celular mira hacia abajo." },
  { plano: "manos", titulo: "Las manos de cerca", texto: "Es la toma principal: acá va el paso a paso. Las manos ocupan casi toda la pantalla." },
  { plano: "resultado", titulo: "El resultado", texto: "Quieto, de todos los lados y con la misma luz del principio, para comparar el antes y el después." },
] as const;

const GENERAL = ["El antes, con la misma luz y el mismo ángulo que después vas a usar para el resultado.", "Las manos trabajando de cerca, sin que el brazo tape.", "El momento más difícil, repetido más lento.", "El resultado de todos los lados."];
export const CONSEJOS_RUBRO: Record<string, string[]> = {
  barberia: ["La altura de la guía contra la cabeza: grabá de costado, a la altura de la oreja.", "El movimiento de la muñeca al despegar la máquina.", "Las líneas antes y después de borrarlas, con luz de costado para que se noten.", "El resultado de frente, de los dos perfiles y de la nuca."],
  "peluqueria-femenina": ["Las divisiones del pelo desde arriba y desde atrás.", "El ángulo del mechón y de los dedos al cortar.", "La diferencia entre el pelo mojado y ya seco.", "El movimiento del pelo terminado, girando despacio."],
  colorimetria: ["La mezcla sobre la mesa, con las cantidades a la vista.", "El color a contraluz y con luz de día: sin filtros, porque cambian el tono.", "Cómo aplicás: cuánto producto y hasta dónde.", "El pelo cada tantos minutos, para mostrar cómo aclara o toma color."],
  unas: ["Un solo dedo que ocupe toda la pantalla.", "La uña de costado, para que se vea la curva y el grosor.", "La punta de la herramienta tocando la uña, sin que la mano tape.", "La mano completa al terminar, sobre un fondo liso."],
  estetica: ["La piel antes, limpia y sin filtros.", "La dirección del movimiento y cuánta presión hacés.", "La preparación y la higiene del puesto: también es parte de la clase.", "La piel al terminar, con la misma luz del principio."],
  maquillaje: ["La cara completa y después el detalle: ojo, piel o boca.", "Cuánto producto cargás en la brocha.", "La mitad de la cara hecha y la otra sin hacer, para comparar.", "El resultado con luz de día y con flash."],
};
export const consejosDe = (rubro: string | null | undefined) => (rubro && Object.hasOwn(CONSEJOS_RUBRO, rubro) ? CONSEJOS_RUBRO[rubro] : GENERAL);

export const CUIDADOS = [
  "Pedile permiso por escrito a la persona que aparece. Si es menor de edad, a su madre, padre o tutor.",
  "Usá videos, fotos y textos tuyos. Lo que bajaste de internet o es de otro docente no se puede publicar.",
  "Sin música de artistas de fondo: puede traer reclamos por derechos de autor.",
  "Mostrá la higiene, los guantes y las pruebas de alergia cuando tu trabajo las lleva.",
  "No prometas títulos oficiales, trabajo ni ingresos.",
  "Sin filtros de belleza en el resultado: se tiene que ver el trabajo real.",
];

export const SI_NO_QUERES_GRABAR = [
  { titulo: "Dar la clase en vivo", texto: "Programás día y hora desde tu panel y la das por video, como en el salón. Te preguntan en el momento." },
  { titulo: "Curso mixto", texto: "La teoría en videos cortos y la práctica en tu local. En la ficha del curso cargás el lugar y los horarios." },
];

/** Orden de partida para quien no sabe por dónde empezar. Sirve para cualquier rubro. */
export const ORDEN_SUGERIDO = [
  { titulo: "Antes de empezar: puesto y herramientas", objetivo: "Preparar todo lo necesario para trabajar con comodidad y seguridad." },
  { titulo: "Cómo mirar y decidir", objetivo: "Evaluar a la persona y elegir qué conviene hacer." },
  { titulo: "La base de la técnica", objetivo: "Practicar el movimiento principal, despacio y por partes." },
  { titulo: "El trabajo completo, paso a paso", objetivo: "Hacer el trabajo entero, en orden y sin saltear nada." },
  { titulo: "Errores comunes y cómo corregirlos", objetivo: "Reconocer lo que suele salir mal y arreglarlo." },
  { titulo: "Terminación y trabajo final", objetivo: "Terminar prolijo y mostrar un trabajo propio." },
];
