// Imágenes: publicaciones, carruseles, historias, anuncios de Google y piezas para armar los perfiles.
// Las de Google no llevan botones dibujados ni mucho texto: su política lo pide así.
import {videos} from './videos.mjs';
const CUENTA='Creá tu cuenta gratis',ACADEMIA='Abrí tu academia';
const foto=(f,txt,sub,o={})=>({tipo:'foto',foto:f,txt,sub,firma:o.lugar==='alto'?'abajo':'arriba',...o});
const frase=(txt,sub,o={})=>({tipo:'frase',txt,sub,firma:'foto',...o});
const paso=(n,f,txt,sub)=>({tipo:'paso',n,foto:f,txt:[txt],sub});

export const publicaciones=[
 ['barberia-1','barberia','estudiantes',foto({n:'fade-navaja',p:'50% 35%'},['Tu próximo degradado','*puede salir mejor.'],'Subís la práctica, te la corrigen y avanzás.')],
 ['barberia-2','barberia','docentes',frase(['¿Enseñás barbería?','*Abrí tu academia.'],'3 meses sin costo fijo con el Founder Pass.',{foto:{n:'barbero-gorra',p:'70% 30%'}})],
 ['peluqueria-1','peluqueria-femenina','estudiantes',frase(['Cortes, ondas','y recogidos.'],'Con práctica corregida por alguien del oficio.',{fondo:'oro',foto:{n:'ondas-rubio',p:'50% 40%'}})],
 ['peluqueria-2','peluqueria-femenina','docentes',foto({n:'peluquera-sillon',p:'50% 25%'},['Lo que mostrás','en el sillón','*también es una clase.'])],
 ['color-1','colorimetria','estudiantes',foto({n:'violeta',p:'50% 25%'},['Color con criterio.','*No con suerte.'],'Aprendé a leer la base antes de mezclar.')],
 ['color-2','colorimetria','docentes',frase(['Tu fórmula','*vale un curso.'],'Abrí tu academia de color en PulsoLook.',{foto:{n:'tinte-rosa',p:'40% 50%'}})],
 ['unas-1','unas','estudiantes',foto({n:'unas-negras',p:'50% 75%'},['Ese set','merece verse.'],'Publicalo en tu perfil.',{lugar:'alto'})],
 ['unas-2','unas','docentes',frase(['¿Te preguntan','cómo lo hacés?'],'Enseñalo. Abrí tu academia de uñas.',{fondo:'lino',foto:{n:'unas-lila',p:'50% 60%'}})],
 ['estetica-1','estetica','estudiantes',foto({n:'facial-pincel',p:'50% 35%'},['Manos seguras','*se entrenan.'],'Facial, cejas y pestañas, paso a paso.')],
 ['estetica-2','estetica','docentes',frase(['Tu protocolo,','*hecho curso.'],'Con clases en vivo y prácticas corregidas.',{foto:{n:'facial-mascara',p:'50% 40%'}})],
 ['maquillaje-1','maquillaje','estudiantes',foto({n:'maquilladora-silla',p:'42% 50%'},['Mostrá tu mano,','no solo el resultado.'],'Un perfil para tu trabajo de maquillaje.')],
 ['maquillaje-2','maquillaje','docentes',foto({n:'maquillador',p:'50% 20%'},['De maquillar','*a enseñar.'],'Abrí tu academia con el Founder Pass.')]
];
const cierre=(boton=CUENTA,nota='Buscanos como PulsoLook')=>({tipo:'fin',boton,nota});
const guardar=n=>cierre(CUENTA,n);
export const carruseles=[
 ...videos.filter(v=>v.consejo).map(v=>[v.id,v.rubro,'estudiantes',v.escenas]),
 ['consejo-barba','barberia','estudiantes',[foto({n:'barba-guantes',p:'60% 40%'},['Barba prolija','*en 3 pasos']),paso(1,'barba-tijera','Peinala primero','A favor del crecimiento. Así ves el largo real antes de cortar.'),paso(2,{n:'fade-navaja',p:'60% 90%'},'Definí el cuello','Marcá la línea un par de dedos arriba de la nuez.'),paso(3,'barba-navaja-oscuro','Estirá la piel','Hoja inclinada, pasadas cortas y sin apretar.'),guardar('Guardalo para tu próximo turno')]],
 ['consejo-antes-del-corte','peluqueria-femenina','estudiantes',[foto({n:'corte-mechon',p:'50% 50%'},['Antes del primer','*tijeretazo']),paso(1,'maquilladora-sonrisa','Preguntá','Cuánto tiempo le dedica en casa y qué es lo que no quiere.'),paso(2,'pelo-largo','Miralo seco','Ahí se ven la caída, los remolinos y el largo real.'),paso(3,'peluquera-corte','Dividí','Secciones limpias y parejas. El orden se nota en el corte.'),guardar('Guardalo para tu próximo corte')]],
 ['consejo-mechas','colorimetria','estudiantes',[foto({n:'aluminios',p:'45% 40%'},['Mechas parejas','*sin manchas']),paso(1,'tinte-manos','Secciones finas','Si el mechón es grueso, adentro aclara menos.'),paso(2,'tinte-bowl','No recargues','El producto se expande. Dejá margen cerca de la raíz.'),paso(3,'mechas-aluminio','Controlá seguido','Abrí un papel de cada zona: no todas aclaran igual.'),guardar('Guardalo para tu próximo color')]],
 ['consejo-mesa-de-unas','unas','estudiantes',[foto({n:'unas-lima',p:'50% 60%'},['Una mesa lista','*para atender']),paso(1,'unas-guantes','Todo limpio','Herramientas lavadas, desinfectadas y esterilizadas entre clientas.'),paso(2,'unas-torno','Buena luz','Pareja y de costado. Así ves la curva de la uña.'),paso(3,'unas-verdes','Un lugar para la foto','Mismo fondo y misma luz. Tu perfil se ve más prolijo.'),guardar('Guardalo para mañana')]],
 ['consejo-cejas','estetica','estudiantes',[foto({n:'facial-masaje',p:'45% 40%'},['Cejas que acompañan','*el rostro']),paso(1,'cejas','Medí antes','Inicio, arco y final. Marcalos antes de sacar un pelo.'),paso(2,'pestanas','De a poco','Lo que sacás de más tarda semanas en volver.'),paso(3,'facial-guantes','Mirá de frente','Alejate y compará los dos lados antes de terminar.'),guardar('Guardalo para tu próxima clienta')]],
 ['consejo-fotos-de-maquillaje','maquillaje','estudiantes',[foto({n:'maquilladora-rosa',p:'50% 25%'},['Fotos que muestran','*tu maquillaje']),paso(1,'maquilladora-silla','Luz de ventana','De frente y sin sol directo. El color sale real.'),paso(2,'labial-sonrisa','Sin filtros','Quien te contrata quiere ver la piel y la terminación.'),paso(3,'labios','Mostrá el detalle','Una foto del rostro y otra de cerca, siempre.'),guardar('Guardalo para tu próxima foto')]],
 ['como-funciona',null,'estudiantes',[foto({n:'corte-tijera',p:'50% 50%'},['Así se aprende','*en PulsoLook']),paso(1,'fade-clipper','Mirás la clase','Grabada o en vivo, desde el celular.'),paso(2,'fade-maquina','Subís tu práctica','Una foto o un video de lo que hiciste.'),paso(3,'barbero-navaja','Te la corrigen','Si está bien, se abre el módulo que sigue.'),cierre()]],
 ['tu-academia',null,'docentes',[foto({n:'peluquera-secador',p:'70% 50%'},['Tu academia','*en 3 pasos']),paso(1,'maquilladora-sonrisa','Creá tu cuenta','Con tu correo o con Google.'),paso(2,'barberia-ladrillo','Abrí tu academia','Con tu nombre, tus colores y tu rubro.'),paso(3,'barbero-gorra','Publicá tu curso','Lo revisamos y sale al catálogo.'),cierre(ACADEMIA,'3 meses sin costo fijo')]]
];
export const historias=[
 ['barberia','barberia','estudiantes',foto({n:'fade-navaja',p:'40% 40%'},['¿Degradado','bajo o alto?'],'Contanos por mensaje.')],
 ['peluqueria','peluqueria-femenina','estudiantes',foto({n:'bucles-planchita',p:'50% 50%'},['¿Ondas con planchita','o con buclera?'],'Contanos por mensaje.')],
 ['color','colorimetria','estudiantes',foto({n:'tinte-raiz',p:'65% 50%'},['¿Qué color','te cuesta más?'],'Contanos por mensaje.')],
 ['unas','unas','estudiantes',foto({n:'unas-verdes',p:'50% 50%'},['¿Almendra','o cuadrada?'],'Contanos por mensaje.')],
 ['estetica','estetica','estudiantes',foto({n:'facial-barro',p:'35% 50%'},['¿Qué querés','aprender primero?'],'Facial, cejas o pestañas.')],
 ['maquillaje','maquillaje','estudiantes',foto({n:'maquillaje-luces',p:'50% 40%'},['¿Social','o artístico?'],'Contanos por mensaje.')],
 ['cuenta',null,'estudiantes',foto({n:'barbero-sillon',p:'50% 50%'},['Mostrá tu trabajo.','*Aprendé del que sabe.'],null,{boton:CUENTA})],
 ['founder',null,'docentes',frase(['Enseñá tu oficio.','*3 meses sin costo fijo.'],'Pagás comisión solo cuando vendés.',{foto:{n:'peluquera-corte',p:'50% 30%'},boton:ACADEMIA})]
];
// Google pide al menos 4 horizontales, 4 cuadradas y 2 verticales por grupo
const G={estudiantes:[
 [{n:'barbero-navaja',ph:'50% 27%',p:'50% 25%'},['Aprendé del','que sabe.']],
 [{n:'unas-lima',ph:'50% 62%',p:'50% 50%'},['Practicá.','Te corrigen.']],
 [{n:'tinte-rosa',ph:'50% 50%',p:'40% 50%'},['Color, corte','y más.']],
 [{n:'maquilladora-silla',ph:'50% 30%',p:'50% 50%'},['Clases','en vivo.']]],
docentes:[
 [{n:'barbero-gorra',ph:'50% 30%',p:'70% 50%'},['Enseñá','tu oficio.']],
 [{n:'peluquera-secador',ph:'50% 40%',p:'70% 50%'},['Tu academia,','con tu marca.']],
 [{n:'maquilladora-estudio',ph:'50% 45%',p:'50% 60%'},['Clases','a distancia.']],
 [{n:'facial-algodon',ph:'50% 50%',p:'60% 50%'},['3 meses sin','costo fijo.']]]};
export const google=Object.entries(G).flatMap(([g,l])=>l.flatMap(([f,txt],i)=>[['gh','horizontal'],['gq','cuadrada'],...(i<2?[['gv','vertical']]:[])].map(([fm,n])=>({ruta:`anuncios-google/${g}/${n}-${i+1}.jpg`,formato:fm,escena:foto(f,txt)}))));
const TODAS=['barbero-navaja','ondas-rubio','tinte-rosa','unas-verdes',{n:'facial-pincel',p:'50% 40%'},'labios'];
export const perfil=[
 {ruta:'perfil/portada-facebook.jpg',formato:'fb',escena:{tipo:'portada',fotos:TODAS,escala:.42}},
 {ruta:'perfil/portada-youtube.jpg',formato:'yt',escena:{tipo:'portada',fotos:TODAS,escala:.34}},
 {ruta:'perfil/foto-de-perfil.png',formato:'uno',escena:{tipo:'inicial'}},
 {ruta:'perfil/logo-cuadrado.png',formato:'lq',escena:{tipo:'logo',escala:.76}},
 {ruta:'perfil/logo-horizontal.png',formato:'lh',escena:{tipo:'logo',escala:.68}},
 ...[['barberia','clipper'],['peluqueria','tijera'],['color','bowl'],['unas','una'],['estetica','navaja'],['maquillaje','labial'],['cursos','peine']].map(([n,i])=>({ruta:`perfil/destacada-${n}.jpg`,formato:'v',escena:{tipo:'sello',icono:i}}))
];
export const imagenes=[
 ...publicaciones.map(([id,,,e])=>({ruta:`imagenes/publicacion-${id}.jpg`,formato:'p',escena:e})),
 ...carruseles.flatMap(([id,,,es])=>es.map((e,i)=>({ruta:`imagenes/carrusel-${id}-${i+1}.jpg`,formato:'p',escena:e}))),
 ...historias.map(([id,,,e])=>({ruta:`imagenes/historia-${id}.jpg`,formato:'v',escena:e})),
 ...google,...perfil
];
