# Vivos: cómo funcionan, cuánto aguantan y cómo probarlos

## Cómo funcionan hoy
Sin proveedor (`PROVEEDOR_VIVO=demo`), el video va directo del dispositivo del docente al de cada alumno. Por el servidor pasan solo los avisos de conexión y el chat (`/api/directo`, en memoria).

- **Límite: 4 alumnos a la vez** (`CAPACIDAD_DIRECTO`) y 60 minutos. El docente sube una copia del video por alumno, unos 0,85 Mbps cada una: el tope lo pone su internet, no el servidor.
- Las clases con fecha usan lo mismo: el docente toca "Preparar y empezar" en `/panel/vivos` y la página del alumno que espera se entera sola.
- La asistencia suma un minuto por cada minuto conectado y cumple el requisito `asistencia_vivo`.
- Algunas redes no dejan conectar dos dispositivos en directo (datos móviles, oficinas). Ahí hace falta un servidor intermedio (TURN), que hoy no hay.

## Qué pasa cuando algo falla
| Falla | Qué pasa |
|---|---|
| El servidor se reinicia (cada publicación en `main`) | La clase sigue; la sala se rearma desde la base |
| El servidor o la base no responden | El video sigue; las pantallas vuelven a probar solas |
| Corte de señal | Se reconecta solo. El alumno insiste 3 minutos; la clase espera al docente 2 minutos |
| Se apaga la cámara del docente | La clase sigue abierta y aparece "Volver a prenderla" |
| Se cierra el navegador del docente | A los 25 segundos puede empezar otra clase |

`/api/directo` y `/api/llamada` guardan las salas en memoria: siguen necesitando **una sola instancia** en Railway.

## Probarlo
Siempre contra una copia local de Supabase (`supabase start`, `scripts/migrar.mjs`, `scripts/datos-demo.mjs` con `DEMO_CLAVE`) y con `npm run build` hecho. Los dos programas se niegan a correr contra otra base. Los cortes usan `iptables`: Linux y administrador.

- `node --env-file=.env.local scripts/vivo/probar.mjs <prueba> [turno]`: transmite con Chrome y cámara simulada, y mide cuántos segundos se congeló la imagen de cada alumno. Pruebas: `sumar`, `servidor`, `publicar`, `corte`, `cortelargo`, `camara`, `docentecae`, `fecha`, `sinfin`, `mentoria`. Con otro turno (y otro grupo de Linux) corren dos a la vez.
- `node --env-file=.env.local scripts/vivo/carga.mjs 10 50 100`: esa cantidad de clases a la vez contra el servidor.

Resultado del 2026-12-22, en una sola computadora: reiniciar el servidor, 0 a 2 segundos congelado (antes se cerraba la clase); 8 segundos sin señal, 9 congelado; 40 segundos sin señal ni servidor, vuelve sola (antes se cerraba); 100 clases con 500 personas, 0 fallas. **Falta probar con celulares reales en redes distintas.**

## Para más de 4 alumnos
Hace falta un proveedor: el docente sube una sola copia y el proveedor la reparte. Los planes ofrecen 10, 50 y 150 personas, así que es necesario antes de venderlos. Precios vistos el 2026-12-22, para una clase de una hora con 50 alumnos (unos 3.060 minutos y 22 GB a 1 Mbps):

| Proveedor | Gratis por mes | Después | Código |
|---|---|---|---|
| Cloudflare Realtime | 1.000 GB (unas 44 clases) | US$ 0,05 por GB, cerca de US$ 1,10 por clase | A desarrollar; suma el servidor intermedio |
| Daily | 10.000 minutos (unas 3 clases) | US$ 0,004 por minuto, cerca de US$ 12 por clase | Ya hecho, sin probar con una cuenta |
| LiveKit | 5.000 minutos, 100 conexiones | Plan desde US$ 50 por mes | A desarrollar |
