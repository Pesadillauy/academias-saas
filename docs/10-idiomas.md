# Español y portugués

PulsoLook se escribe en español. El portugués de Brasil se suma al compilar, así que **los textos se siguen escribiendo en español en el código, como siempre**.

## Al agregar o cambiar un texto
1. Escribilo en español donde va.
2. `npm run textos` muestra lo que falta traducir, con archivo y renglón.
3. Sumalo en `src/idiomas/pt/interfaz.json` (o `guias-y-ayuda.json`, `legales.json`): `"texto en español": "texto em português"`.

Si falta una traducción, esa frase se ve en español: nada se rompe. `npm run textos -- --sobran` lista las que ya no se usan.

- `{0}`, `{1}` son los datos de una plantilla, en orden. `⏎` es un salto de línea.
- `"src/ruta/archivo.tsx::texto"` vale solo en ese archivo. Hace falta para una palabra suelta en minúscula fuera de JSX ("paso", "voto"), porque puede ser un valor interno.
- Lo que va igual en los dos idiomas se anota en `src/idiomas/sin-traducir.json` para que no aparezca más en la lista.
- Una constante de texto suelta al principio de un archivo se lee una sola vez, antes de saber quién mira: hacela función (`const REINTENTAR = () => "…"`). `npm run textos` avisa. Las listas y objetos no tienen este problema.
- No compares ni guardes un texto que se muestra: usá un código.

## Cómo se elige el idioma
1. El enlace: `/pt/…` y `/es/…` abren la misma página en ese idioma y lo recuerdan. Para compartir en Brasil: `noxpory.com/academias/pt`.
2. Lo que eligió la persona (pie de página o Mi perfil), en la cookie `pulso_idioma`.
3. El idioma de su celular. Todo lo que no es portugués va en español.

Correos y avisos salen en el idioma de quien los recibe (`idiomas_perfil`, migración 0060).

## Qué queda en español
- Lo que escriben las personas: cursos, trabajos, comentarios, perfiles.
- Administración, y las piezas de `docs/08-contenido.md`.
- Los legales se traducen solo para leerlos: vale la versión en español y no están adaptados a las leyes de Brasil. La página lo aclara.

## Piezas
- `scripts/idiomas/cargador.cjs`: el paso de compilación (`next.config.ts`). Cambia cada texto por la elección entre los dos idiomas.
- `src/idiomas/idioma.ts` y `servidor.ts`: saben el idioma de cada visita. `conIdioma()` para escribirle a otra persona.
- `src/idiomas/datos.ts` y `pt-datos.json`: rubros, planes, insignias, desafíos y errores que están en la base. Al sumar uno por migración, sumalo ahí.
- Glosario: academia → escola, rubro → área, oficio → profissão, muro → mural, historia → story, toma → take, vivo → aula ao vivo, turno → horário, billetera → carteira, retiro → saque, docente → professor.
