# Vivos: cómo funcionan, cuánto aguantan y cómo probarlos

## Sin proveedor
Con `PROVEEDOR_VIVO=demo` y sin claves de Cloudflare, el video va directo del dispositivo del docente al de cada alumno. Por el servidor pasan solo los avisos de conexión y el chat (`/api/directo`, en memoria).

- **Límite: 4 alumnos a la vez** (`CAPACIDAD_DIRECTO`) y 60 minutos. El docente sube una copia del video por alumno, unos 0,85 Mbps cada una: el tope lo pone su internet, no el servidor.
- Las clases con fecha usan lo mismo: el docente toca "Preparar y empezar" en `/panel/vivos` y la página del alumno que espera se entera sola.
- La asistencia suma un minuto por cada minuto conectado y cumple el requisito `asistencia_vivo`.
- Algunas redes no dejan conectar dos dispositivos en directo (datos móviles, oficinas). Ahí hace falta un servidor intermedio (TURN), que se prende con las claves de abajo.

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

## Más de 4 alumnos: Cloudflare Realtime
Elegido por Agustín el 2026-12-22. El docente sube una sola vez, en dos calidades, y Cloudflare le manda a cada alumno la que aguanta su internet. El tope pasa a ser el del plan (10, 50 o 150 personas con el docente). Se prende solo al cargar las claves en Railway:

| Variable | De dónde sale (panel de Cloudflare, Realtime) |
|---|---|
| `CLOUDFLARE_REALTIME_APP_ID`, `CLOUDFLARE_REALTIME_APP_SECRET` | Serverless SFU, crear una aplicación |
| `CLOUDFLARE_TURN_ID`, `CLOUDFLARE_TURN_SECRET` | TURN Server, crear una clave. Ayuda en redes cerradas y también sirve para las mentorías |

Al arrancar, el registro de Railway dice `[vivo] Reparto: funciona.` o el error. Sin las claves todo sigue como hasta ahora, directo y con 4 alumnos.

- `src/adaptadores/reparto/`: la interfaz y Cloudflare. `/api/directo` sigue manejando la sala, el chat y la asistencia; guarda la transmisión actual en `sesiones_vivo.sala_id_externo`, así un reinicio no la pierde.
- Si el docente cambia de red publica de nuevo y los alumnos se pasan solos. Quien queda conectado sin recibir nada arma otra conexión a los 10 segundos.
- **Probado con un reparto simulado** (`node scripts/vivo/reparto-simulado.mjs`, y las pruebas con `CLOUDFLARE_REALTIME_URL=http://127.0.0.1:3900/v1` y claves cualquiera): 10 alumnos a la vez, cortes y reinicios. Falta probarlo con la cuenta real.

Costo: 1.000 GB por mes gratis entre los dos servicios, después US$ 0,05 por GB. Una hora con 50 alumnos son unos 22 GB a 1 Mbps: 44 clases gratis por mes y después cerca de US$ 1,10 cada una. Comparado el 2026-12-22 con Daily (ya programado, cerca de US$ 12 por clase) y LiveKit (desde US$ 50 por mes).
