# Estado actual

## Hecho (Fase 1: vertical slice)
- Esquema SQL + RLS + motor de méritos (`0001`) y RPCs de pagos (`0002`). Pruebas SQL en `supabase/tests/` pasan en Postgres 16.
- Next.js 16 + Tailwind 4 + Supabase SSR. `npm run build`, `npm test` y ESLint pasan.
- Público: landing, catálogo multi-rubro con búsqueda/filtros, vitrina de academia con tema propio, ficha de curso, planes, verificación de certificados.
- Alumno: registro/ingreso, mi aprendizaje, aula con módulos bloqueados/desbloqueados, video, quiz corregido en la DB, subida de evidencias, feedback "rehacer", comentarios, notas, sala en vivo embebida.
- Creador: academia, marca/colores, cursos, módulos, requisitos, editor de quiz, publicar/revisión, cola de entregas, vivos, ingresos y liquidaciones, tier del plan.
- Pagos: checkout por adaptador (demo, Mercado Pago, Stripe), webhook idempotente, comisión según plan, ledger de saldo con retención de 14 días, reembolsos, suscripciones.
- Billetera del docente (`/panel/ingresos`) y retiros en `/admin/liquidaciones`: cuentas de cobro verificadas, mínimo, frecuencia por plan, liquidación en lote y comprobantes. Requiere la migración `0010`.

## Modo demo
`PROVEEDOR_PAGOS=demo`, `PROVEEDOR_VIDEO=demo`, `PROVEEDOR_VIVO=demo`: pasarela simulada en `/checkout/demo`, video de muestra y salas Jitsi públicas.

## Marca
- PulsoLook aplicada en toda la app (logo, paleta, splash, carga, cierre de vivo, promo de portada). Ver `docs/05-marca.md`.

## Estilo propio
- Academias y personas editan colores, letra, esquinas, portada y secciones, con un punto de partida por rubro y los colores de su logo. Ver `docs/05-marca.md`.
- Requiere `0013_perfiles_estilo.sql`. Sin ella las academias pueden editar su estilo, pero los perfiles personales no, y cada rubro parte solo de su color.
- Prueba SQL: `supabase/tests/perfiles_estilo.sql`.

## Red social
- Inicio con cuenta: círculos de historias, un solo editor (`componentes/red/Publicar.tsx`, se abre con `/?publicar=trabajo|historia|toma`), muro y "Tu día" según el rol (`componentes/inicio/TuDia.tsx`). Sin cuenta: `componentes/inicio/Bienvenida.tsx`.
- Explorar es `/descubrir` (cuadrícula, tomas y búsqueda); cada publicación tiene su página en `/trabajo/[id]`. `/explorar` sigue siendo el catálogo de cursos.
- Las fotos se achican en el navegador antes de subir. Los videos suben directo a Storage con URL firmada; el máximo es el del bucket `red-medios` (5 MB, 50 MB con `0014_publicar.sql`).
- `0014_publicar.sql` suma además música y lugar a los trabajos. Sin ella el editor oculta esas dos opciones.
- Las historias de quien administra se publican sin revisión previa.
- Historias (24 h desde su aprobación) y tomas con editor, mensajes con permiso previo y verificación profesional. Necesitan `0009_publicaciones.sql`; sin esa migración el inicio y el muro siguen funcionando, pero `/historias` y `/mensajes` no.
- Prueba SQL: `supabase/tests/flujo_red.sql`. Sin validar todavía con cuentas reales.

## Lanzamiento
- `/fundadores` (Founder Pass, 3 meses sin costo fijo), pie con legales en `/legales/*`, muro con filtro por rubro.
- Cursos: requisitos por módulo, orden, subida de video y revisión docente. Los módulos sin requisitos obligatorios se completan a mano.
- Vivos: cierre, procesamiento y replay. La grabación necesita `PROVEEDOR_VIDEO=mux` y un plan con `grabacion_vivos`.
- Correos de compra, corrección y Founder Pass; recuperar contraseña; SEO (sitemap, robots, Open Graph, JSON-LD).
- Prueba SQL: `supabase/tests/lanzamiento.sql`.

## Publicidad
- `/panel/publicidad`: el docente promociona un curso o su academia eligiendo monto por día y duración. Quien paga más por día aparece antes; varias compras de lo mismo se suman. Es ingreso de la plataforma, no toca la billetera.
- Las primeras academias con Founder Pass entran gratis al publicar su primer curso. Reglas y precios en `/admin/publicidad` (tabla `publicidad_config`).
- `<Destacados />` (`componentes/publicidad`) muestra la franja. Requiere `0015_publicidad.sql`; sin ella no dibuja nada.
- Prueba SQL: `supabase/tests/publicidad.sql`.

## Publicación
- Página: https://noxpory.com/academias. **Fusionar en `main` no publica**: el servicio `academias` de Railway se despliega con su CLI, `railway up` desde un clon actualizado de `main`, vinculado a ese servicio y a producción.
- Al 2026-12-22 está publicado `1234d81` (PR 9). Falta publicar lo posterior: PR 10 (lanzamiento), PR 11 (estilo propio), PR 12 (publicidad), PR 13 (inicio nuevo) y lo que se sume a `main`. Comprobación: `/academias/fundadores` tiene que abrir.
- Railway no logra conectarse a la base: `DATABASE_URL` tiene mal la contraseña. El despliegue sigue igual, pero las migraciones se pegan a mano en Supabase (`supabase/pegar/`).

| Migración | En producción al 2026-12-22 |
|---|---|
| `0001` a `0006` | No se revisó una por una; la página usa sus tablas |
| `0007`, `0008` | Aplicadas a mano, según el registro del trabajo anterior |
| `0009` | Sin confirmar: abrir `/historias` con una cuenta. "No se pudo abrir la bandeja" indica que falta |
| `0010` | Aplicada; sin confirmar que figure en `schema_migrations` |
| `0011` | No existe: el número quedó sin usar |
| `0012` | Aplicada |
| `0013` | Aplicada, sin anotar en `schema_migrations` |
| `0014` | Sin aplicar: música y lugar en los trabajos, videos de hasta 50 MB |
| `0015` | Sin confirmar |

Antes de corregir `DATABASE_URL`, comprobar que todas las aplicadas figuren en `supabase_migrations.schema_migrations`. Si falta una, `scripts/migrar.mjs` la repite, puede fallar y frena la publicación. Los archivos de `supabase/pegar/` las anotan sin volver a aplicarlas.

## Pendiente
**Ahora**
- Publicar `main` en Railway y revisar la página.
- Correr en Supabase los archivos de `supabase/pegar/` que falten. Repetir uno ya aplicado no cambia nada y lo deja anotado.
- Probar con cuentas reales historias, mensajes, verificación, billetera, retiros, publicidad y vivos.

**Más adelante**
- Dominio `pulsolook.com`, correo (Resend y DNS), WhatsApp y datos legales. Los textos legales son borradores y los tiene que revisar un abogado. Ver `docs/06-lanzamiento.md`.
- Mux, necesario para subir videos y para el replay. Daily es opcional.
- Probar Mercado Pago, Stripe, Mux, Daily y Resend: los adaptadores están escritos, sin validar contra las APIs reales.
- Antes de cobrar de verdad, compensar en el libro el saldo de las ventas simuladas.
- Badges automáticos por criterio.

## Dónde está cada cosa
- `docs/07-definiciones.md`: negocio, planes y retiros. `docs/05-marca.md`: marca. `marca/`: logos, animaciones y sus fuentes.
