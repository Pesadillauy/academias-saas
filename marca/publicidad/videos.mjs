// Guiones de los videos. Cada escena dura "pulsos" de la música; "*" al inicio de una línea la pone sobre la hoja dorada.
// portada: segundo del que sale la imagen de tapa.
// Reglas: sin cifras de usuarios, testimonios ni academias inventadas. En pantalla siempre "Tu academia", "Tu perfil", "Tu docente".
const CUENTA='Creá tu cuenta gratis',ACADEMIA='Abrí tu academia';
const fin=(boton=CUENTA,nota='Buscanos como PulsoLook',pulsos=6)=>({tipo:'fin',boton,nota,pulsos,hoja:true});
const barberia=[['Máquina y guía','barberia-herramientas'],['Degradado bajo','fade-clipper'],['Transiciones','fade-maquina'],['Barba y navaja','barba-guantes']];
const paso=(n,foto,txt,sub,pulsos=7)=>({tipo:'paso',n,foto,txt,sub,pulsos});

// filmación con la foto que la reemplaza en los formatos que no son verticales
const c=(clip,desde,n,mas={})=>({clip,desde,n,...mas});

export const videos=[
{id:'todo-el-oficio',portada:5.6,tema:'oro',formatos:['v','h','q'],escenas:[
 {tipo:'icono',icono:'clipper',txt:'Barbería',pulsos:1},{tipo:'rafaga',fotos:[c('nuca',1,'fade-clipper')],pulsos:1},
 {tipo:'icono',icono:'tijera',txt:'Peluquería',fondo:'oro',pulsos:1},{tipo:'rafaga',fotos:['ondas-buclera'],pulsos:1},
 {tipo:'icono',icono:'bowl',txt:'Color',fondo:'pizarra',pulsos:1},{tipo:'rafaga',fotos:[c('pomo',1,'tinte-rosa')],pulsos:1},
 {tipo:'icono',icono:'una',txt:'Uñas',fondo:'lino',pulsos:1},{tipo:'rafaga',fotos:[c('esmaltado',2,'unas-verdes')],pulsos:1},
 {tipo:'frase',txt:['Todo el oficio','*en un solo lugar.'],pulsos:4},
 {tipo:'telefono',hoja:true,txt:['Mostrá tu trabajo.'],pantalla:'muro',pulsos:6,posts:[['clipper','Barbería','fade-maquina','Degradado bajo'],['una','Uñas','unas-negras','Esmaltado con carey'],['bowl','Colorimetría','violeta','Violeta frío, largo completo']]},
 {tipo:'camino',txt:['Aprendé','del que sabe.'],modulos:barberia,pulsos:7},
 fin()]},
{id:'barberia-se-aprende-haciendo',tema:'calle',rubro:'barberia',escenas:[
 {tipo:'foto',foto:c('nuca',4,'fade-navaja'),txt:['Un degradado','no se aprende','mirando.'],pulsos:4},
 {tipo:'rafaga',fotos:[c('barbero',1,'fade-clipper'),c('corte',1,'corte-peine'),c('barba',2,'fade-maquina'),c('tijera',1,'corte-tijera')],palabras:['Guía.','Peine.','Máquina.','Tijera.'],pulsos:6},
 {tipo:'frase',icono:'clipper',txt:['Se aprende','*haciendo.'],pulsos:3},
 {tipo:'telefono',hoja:true,txt:['Subí tu corte.','Te lo corrigen.'],pantalla:'entrega',modulo:'Degradado bajo',foto:'fade-maquina',icono:'clipper',comentario:'Buena transición. En el próximo, bajá un poco la guía en la nuca.',pulsos:7},
 fin()]},
{id:'peluqueria-manos-que-saben',portada:4.9,tema:'noche',rubro:'peluqueria-femenina',escenas:[
 {tipo:'rafaga',fotos:['corte-mechon','brushing','bucles-planchita','ondas-rubio'],palabras:['Corte.','Brushing.','Ondas.','Peinado.'],pulsos:6},
 {tipo:'frase',foto:'peluquera-corte',txt:['Cada técnica','tiene su ritmo.'],pulsos:4},
 {tipo:'foto',foto:{n:'peluquera-sillon',p:'50% 40%'},txt:['Aprendela con','alguien que la','*hace todos los días.'],pulsos:5},
 {tipo:'camino',hoja:true,txt:['Practicás.','Y avanzás.'],modulos:[['Secciones y tijera','corte-mechon'],['Brushing','brushing'],['Ondas','ondas-buclera'],['Recogidos','ondas-rubio']],pulsos:7},
 fin()]},
{id:'color-antes-de-mezclar',tema:'noche',rubro:'colorimetria',escenas:[
 {tipo:'tonos',txt:['El color se piensa','*antes de mezclar.'],marca:7,pulsos:6},
 {tipo:'rafaga',fotos:[c('pomo',2,'tinte-bowl'),'mechas-aluminio','tinte-raiz'],palabras:['Altura.','Aclaración.','Matiz.'],pulsos:6,max:150},
 {tipo:'foto',foto:{n:'violeta',p:'50% 20%'},txt:['Entendé el porqué','de cada fórmula.'],pulsos:4},
 {tipo:'telefono',hoja:true,txt:['Mostrá el resultado.','Recibí la devolución.'],pantalla:'entrega',modulo:'Matización',foto:'tinte-rosa',icono:'bowl',comentario:'Muy parejo en medios. Cuidá la raíz: ahí el calor acelera el tinte.',pulsos:7},
 fin()]},
{id:'unas-estructura',portada:4.4,tema:'oro',rubro:'unas',escenas:[
 {tipo:'icono',icono:'una',txt:'Estructura.',fondo:'lino',pulsos:2},{tipo:'foto',foto:'unas-torno',txt:['Limado.'],max:190,pulsos:2},{tipo:'foto',lugar:'alto',foto:c('esmaltado',3,'unas-esmaltado'),txt:['Esmaltado.'],max:180,pulsos:2},
 {tipo:'frase',foto:'unas-verdes',txt:['Un set que dura','*se construye.'],pulsos:4},
 {tipo:'camino',hoja:true,txt:['Paso a paso,','con correcciones.'],modulos:[['Preparación','unas-cuticula'],['Limado y forma','unas-lima'],['Kapping','unas-lila'],['Nail art','unas-negras']],pulsos:7},
 {tipo:'foto',foto:{n:'unas-negras',p:'50% 70%'},lugar:'alto',txt:['Y mostrás','tu trabajo.'],pulsos:4},
 fin()]},
{id:'estetica-mirar-la-piel',tema:'taller',rubro:'estetica',escenas:[
 {tipo:'foto',foto:{n:'facial-pincel',p:'50% 40%'},txt:['Antes de tocar','una piel,'],pulsos:3},
 {tipo:'foto',foto:{n:'facial-guantes',p:'45% 40%'},txt:['aprendé','*a leerla.'],pulsos:4},
 {tipo:'rafaga',fotos:['facial-mascara','cejas','pestanas'],palabras:['Facial.','Cejas.','Pestañas.'],pulsos:6},
 {tipo:'telefono',hoja:true,txt:['Clases en vivo','desde tu celular.'],pantalla:'vivo',foto:{n:'facial-algodon',p:'60% 50%'},clase:'Limpieza facial paso a paso',chat:[['Alumna','¿Cada cuánto conviene repetirla?'],['Docente','Depende de la piel. Ahora lo vemos.']],pulsos:7},
 fin()]},
{id:'maquillaje-fuera-de-la-galeria',tema:'oro',rubro:'maquillaje',escenas:[
 {tipo:'foto',foto:c('cejas',0,'labios'),txt:['Tu mejor maquillaje'],pulsos:4},
 {tipo:'frase',fondo:'oro',txt:['no puede quedar','guardado en la','*galería del celular.'],pulsos:5},
 {tipo:'telefono',hoja:true,txt:['Mostralo.'],pantalla:'muro',posts:[[null,'Maquillaje','labios','Delineado y labios marsala'],[null,'Maquillaje','maquilladora-silla','Maquillaje social, luz natural'],[null,'Maquillaje','maquillador','Prueba para editorial']],pulsos:6},
 {tipo:'foto',foto:c('maquilladora',1.5,'maquilladora-rosa'),txt:['Y seguí','aprendiendo.'],pulsos:4},
 fin()]},
{id:'no-alcanza-con-mirar',tema:'calle',escenas:[
 {tipo:'frase',txt:['Mirar videos','no alcanza.'],pulsos:3},
 {tipo:'foto',foto:c('tijera',.5,'corte-tijera'),txt:['Practicás.'],max:180,pulsos:2},
 {tipo:'foto',lugar:'alto',foto:c('esmaltado',5,'unas-guantes'),txt:['Mostrás.'],max:180,pulsos:2},
 {tipo:'foto',foto:c('corte',3,'barbero-sillon'),txt:['Te corrigen.'],max:170,pulsos:2},
 {tipo:'camino',hoja:true,txt:['Tu práctica abre','el próximo módulo.'],modulos:barberia,pulsos:8},
 {tipo:'frase',fondo:'oro',txt:['Avanzás cuando','*te sale bien.'],pulsos:4},
 fin()]},
{id:'clases-en-vivo',tema:'oro',escenas:[
 {tipo:'frase',txt:['¿Y si la clase','pasara','*en vivo?'],pulsos:4},
 {tipo:'telefono',hoja:true,txt:['Mirás, preguntás','y te responden.'],pantalla:'vivo',foto:c('nuca',0,'fade-clipper'),clase:'Degradado bajo, paso a paso',chat:[['Alumno','¿Qué peine usás para la transición?'],['Docente','El 1 y medio. Mirá cómo lo levanto.']],pulsos:8},
 {tipo:'rafaga',fotos:['barbero-navaja','brushing',c('pomo',3,'tinte-pincel'),'unas-torno'],txt:['Con gente','de tu oficio.'],pulsos:4},
 {tipo:'foto',foto:{n:'barberia-ladrillo',p:'50% 50%'},txt:['Sin salir','de tu local.'],pulsos:4},
 fin()]},
{id:'mostra-tu-trabajo',tema:'noche',escenas:[
 {tipo:'rafaga',fotos:[c('barba',4,'fade-maquina'),'violeta','unas-negras',c('cejas',5,'labios'),'ondas-buclera',c('corte',5,'barba-tijera')],txt:['Lo hiciste vos.'],pulsos:6},
 {tipo:'frase',fondo:'lino',txt:['Que se','*note.'],pulsos:3},
 {tipo:'telefono',hoja:true,txt:['Un perfil para','tu oficio.'],pantalla:'muro',posts:[['tijera','Peluquería','ondas-rubio','Ondas para una boda'],['clipper','Barbería','corte-nuca','Texturizado con tijera'],['una','Uñas','unas-lila','Lila, blanco y brillo']],pulsos:7},
 {tipo:'foto',foto:{n:'barbero-gorra',p:'70% 40%'},txt:['Mostrá tu trabajo.','*Aprendé del que sabe.'],pulsos:4},
 fin()]},
{id:'ensena-tu-oficio',portada:3.4,tema:'oro',publico:'docentes',formatos:['v','h','q'],escenas:[
 {tipo:'foto',foto:{n:'peluquera-corte',p:'50% 35%'},txt:['Ya enseñás','en tu local.'],pulsos:4},
 {tipo:'foto',foto:c('maquilladora',2,'maquilladora-estudio'),txt:['Ahora enseñá','*a distancia.'],pulsos:4},
 {tipo:'telefono',hoja:true,txt:['Tu academia,','con tu marca.'],pantalla:'academia',foto:'barberia-ladrillo',rubro:'Tus cursos, tus vivos, tus colores',cursos:[['Tu primer curso','Con práctica corregida','fade-clipper'],['Tu clase en vivo','Para tus alumnos','barbero-gorra'],['Tu próximo curso','Lo armás a tu ritmo','barberia-herramientas']],pulsos:7},
 {tipo:'frase',fondo:'oro',txt:['3 meses','*sin costo fijo.'],sub:'Pagás comisión solo cuando vendés.',pulsos:6},
 fin(ACADEMIA,'Con el Founder Pass')]},
{id:'tu-academia-en-tres-pasos',tema:'noche',publico:'docentes',escenas:[
 {tipo:'frase',icono:'tijera',txt:['Tu academia','*en tres pasos.'],pulsos:4},
 paso(1,{n:'maquilladora-sonrisa',p:'60% 50%'},['Creá tu cuenta'],'Con tu correo o con Google.',5),
 paso(2,{n:'barberia-ladrillo'},['Abrí tu academia'],'Elegís nombre, colores y rubro.',5),
 paso(3,{n:'peluquera-secador',p:'70% 50%'},['Publicá tu curso'],'Lo revisamos y sale al catálogo.',5),
 {tipo:'frase',fondo:'oro',hoja:true,txt:['3 meses','*sin costo fijo.'],sub:'Pagás comisión solo cuando vendés.',pulsos:5},
 fin(ACADEMIA,'Con el Founder Pass')]},
{id:'corregi-desde-el-celular',tema:'calle',publico:'docentes',escenas:[
 {tipo:'foto',foto:c('tijera',2,'barbero-navaja'),txt:['Tu alumno practica','en su casa.'],pulsos:4},
 {tipo:'telefono',hoja:true,txt:['Vos lo corregís','entre turno y turno.'],pantalla:'entrega',docente:true,modulo:'Barba y navaja',foto:'barba-guantes',icono:'navaja',comentario:'Bien el ángulo. Estirá más la piel antes de pasar la hoja.',pulsos:8},
 {tipo:'frase',fondo:'oro',txt:['Si está bien,','*avanza.'],sub:'Si no, le pedís que lo repita.',pulsos:5},
 fin(ACADEMIA,'3 meses sin costo fijo')]},
// consejos: contenido útil para publicar seguido
{id:'consejo-degradado',tema:'calle',rubro:'barberia',consejo:true,escenas:[
 {tipo:'foto',firma:'arriba',foto:c('nuca',0,'fade-clipper'),txt:['3 errores que','*arruinan un degradado'],pulsos:5},
 paso(1,c('barbero',0,'fade-maquina'),['Guía muy alta'],'Te quedás sin espacio para difuminar. Empezá más abajo de lo que creés.'),
 paso(2,c('barba',1,'corte-peine'),['Saltear peines'],'Cada salto deja una sombra. Pasá por las medidas intermedias.'),
 paso(3,'clipper-nuca',['No limpiar antes'],'El pelo suelto tapa las marcas. Cepillá y recién ahí corregí.'),
 fin(CUENTA,'Guardalo para tu próximo corte')]},
{id:'consejo-brushing',tema:'noche',rubro:'peluqueria-femenina',consejo:true,escenas:[
 {tipo:'foto',firma:'arriba',foto:{n:'brushing',p:'60% 50%'},txt:['3 claves para','*un brushing que dura'],pulsos:6},
 paso(1,'peluquera-secador',['Sacá la humedad'],'Secá casi todo el pelo antes de usar el cepillo.',8),
 paso(2,'ondas-buclera',['De raíz a puntas'],'El aire en ese sentido alisa la fibra y da brillo.',8),
 paso(3,'pelo-largo',['Dejá enfriar'],'La forma se fija al enfriarse. Recién después, peiná.',8),
 fin(CUENTA,'Guardalo para tu próximo peinado')]},
{id:'consejo-color',tema:'noche',rubro:'colorimetria',consejo:true,escenas:[
 {tipo:'foto',firma:'arriba',foto:{n:'mechas-aluminio',p:'30% 50%'},txt:['Antes de aplicar','*mirá estas 3 cosas'],pulsos:6},
 paso(1,'pelo-largo',['La altura de tono'],'Desde dónde partís. Miralo con luz natural y pelo seco.',8),
 paso(2,'tinte-raiz',['El fondo'],'Al aclarar aparecen rojos, naranjas o amarillos. Tenelos en cuenta.',8),
 paso(3,'tinte-manos',['La prueba de piel'],'Hacela antes, con el tiempo que indica el fabricante.',8),
 fin(CUENTA,'Guardalo para tu próxima fórmula')]},
{id:'consejo-esmaltado',tema:'oro',rubro:'unas',consejo:true,escenas:[
 {tipo:'foto',firma:'arriba',foto:{n:'unas-guantes',p:'50% 60%'},txt:['¿Se levanta','*el esmaltado?'],pulsos:6},
 paso(1,'unas-cuticula',['Limpiá la cutícula'],'Si queda piel sobre la uña, el producto no agarra.',8),
 paso(2,'unas-lima',['Sacá el brillo'],'Con lima suave y sin presionar. Después, quitá el polvo.',8),
 paso(3,c('esmaltado',3,'unas-esmaltado'),['Sellá el borde'],'Pasá también por la punta de la uña, en cada capa.',8),
 fin(CUENTA,'Guardalo para tu próximo set')]},
{id:'consejo-facial',tema:'taller',rubro:'estetica',consejo:true,escenas:[
 {tipo:'foto',firma:'arriba',foto:{n:'facial-barro',p:'35% 50%'},txt:['Antes de una','*limpieza facial'],pulsos:5},
 paso(1,'facial-masaje',['Preguntá'],'Alergias, medicación y tratamientos recientes. Siempre anotado.'),
 paso(2,'facial-algodon',['Mirá'],'Con la piel limpia y buena luz. Si algo te da dudas, no avances.'),
 paso(3,'skincare',['Protegé'],'Cerrá con protector solar y explicá los cuidados en casa.'),
 fin(CUENTA,'Guardalo para tu próxima clienta')]},
{id:'consejo-base',tema:'oro',rubro:'maquillaje',consejo:true,escenas:[
 {tipo:'foto',firma:'arriba',foto:c('maquilladora',0,'maquilladora-silla'),txt:['Una base','*que no se marca'],pulsos:6},
 paso(1,'skincare',['Hidratá y esperá'],'Dejá que la crema se absorba antes de empezar.',8),
 paso(2,'maquillaje-kit',['Poca cantidad'],'Capas finas, de a una. Sumá solo donde haga falta.',8),
 paso(3,'labios',['Sellá lo justo'],'Polvo donde brilla. Debajo de los ojos, apenas.',8),
 fin(CUENTA,'Guardalo para tu próxima clienta')]}
];
