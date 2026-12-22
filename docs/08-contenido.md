# Contenido automático

Pantalla: `/admin/contenido`. Ahí se ve el material, se elige dónde y a qué hora sale, y se prende o apaga. **Nace apagado.**

## Cómo funciona
- El material vive en `contenido_piezas` y en el bucket privado `contenido`. En cada horario sale una pieza por canal elegido, según `orden`. Cuando se terminan, no repite.
- El servidor revisa cada 5 minutos (`src/instrumentation.ts`). Si estuvo caído, publica hasta 2 horas tarde; pasado eso, saltea el horario.
- Reservar un horario es insertar en `contenido_envios`, con claves únicas por pieza y por horario: no se repite aunque haya dos servidores.
- Lo que falla no se reintenta solo, porque podría salir dos veces. Se reintenta desde la pantalla.
- Dentro de PulsoLook publica la cuenta oficial "PulsoLook", que se crea al prenderlo por primera vez. Nadie entra con ella.
- Los enlaces de Facebook llevan `utm_source` y `utm_campaign` con el nombre de la pieza.

## Cargar material
1. Carpeta con `catalogo.json` y sus archivos. Formato y límites: `esquemaCatalogo` en `src/dominio/contenido.ts`. Videos MP4 y fotos JPG, hasta 50 MB.
2. Poner una clave al azar de 32 o más caracteres en `CONTENIDO_CLAVE` (Railway).
3. `CONTENIDO_CLAVE=... node scripts/cargar-contenido.mjs <carpeta>`
4. Borrar `CONTENIDO_CLAVE`: sin ella la carga está cerrada.

Volver a cargar reemplaza por `id`. Lo que no está en el catálogo sale de la cola.

## Conectar Instagram y Facebook
Hace falta una página de Facebook, una cuenta profesional de Instagram vinculada a ella y una app de Meta en modo activo (puede ser la misma del ingreso con Facebook, `docs/04-login-social.md`).

1. En la app, sumar los permisos `pages_show_list`, `pages_manage_posts`, `pages_read_engagement`, `instagram_basic` e `instagram_content_publish`.
2. Generar la clave de la página con esos permisos y de larga duración: la que Meta da primero vence enseguida. Revisar su vencimiento en el depurador de claves de Meta.
3. Cargar en Railway `META_PAGINA_ID`, `META_PAGINA_TOKEN` e `INSTAGRAM_ID` (el identificador de la cuenta profesional, no el @).
4. Las redes se habilitan solas en `/admin/contenido`.

Código en `src/adaptadores/redes/meta.ts`, probado con respuestas simuladas. Falta probarlo con una cuenta real.

## TikTok y YouTube
Se suben a mano por ahora: la pantalla tiene los botones para descargar y copiar el texto. Las dos plataformas dejan en privado lo que publica una app que no pasó su auditoría.
