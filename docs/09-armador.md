# Armador de cursos y guía para docentes

## Qué hay
- `/guia-docente`: pública, para mandarle a quien da clases presenciales. Se guarda en PDF desde el botón (usa los estilos de impresión). Textos y consejos por rubro en `src/contenido/ensenar.ts`; un rubro nuevo sin consejos usa los generales.
- `/panel/cursos/armar`: tres pasos (el curso, las clases, revisar). Lo que se escribe queda en el dispositivo hasta crear el curso. `/panel/cursos/nuevo` sigue para empezar en blanco.
- `/panel/cursos/[id]/material`: qué falta para publicar, portada, placa para redes y, por clase, guion, pasos con foto y láminas. Sirve también para cursos creados en blanco.

## Cómo funciona
- `src/dominio/armador.ts` saca el texto, el guion, las preguntas y las láminas de los pasos, errores y materiales que escribe el docente. No inventa técnica.
- `crear_curso_armado` (`0026_armador.sql`) crea todo junto, en borrador, con los permisos de quien llama. Lo que contó de cada clase queda en `material_modulo`, que solo ve el equipo.
- Las láminas se dibujan en el servidor (`src/servicios/laminas.tsx`) con los colores de la academia y las fotos que suba el docente. No se generan fotos con inteligencia artificial: nadie tiene que confundirlas con trabajos reales. Se guardan en `modulos.recursos` con `tipo: "lamina"` y se ven en el aula, en Contenido.
- Si el docente ya cambió a mano el texto de una clase, volver a guardar los pasos no se lo pisa.

## Ayudante con inteligencia artificial (opcional, apagado)
Con `ANTHROPIC_API_KEY` en Railway aparece "Contalo como te salga y lo ordenamos": el docente dicta todo junto y se separa en clases. Sin la clave, no se muestra y el resto funciona igual.
- Costo estimado: unos 10 centavos de dólar por curso (Claude Opus 5.6, 4 y 20 USD por millón de tokens de entrada y salida; calculado con unos 1.500 y 5.000). Sin medir todavía con una clave real.
- Topes en la base: 5 usos por persona y 100 en total cada 24 horas. Conviene fijar además un límite de gasto en la consola de Anthropic.
- Lo que escribe el docente se envía a Anthropic, que lo guarda 30 días con este modelo. La pantalla avisa que es inteligencia artificial y pide no incluir datos de clientes.
- Probado con respuestas simuladas.

## Límite actual
Sin `PROVEEDOR_VIDEO=mux` los videos se cargan solo pegando un enlace directo al archivo. Ver `docs/06-lanzamiento.md`.

Prueba SQL: `supabase/tests/armador.sql`.
