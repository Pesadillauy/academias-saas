# Estado actual

## Hecho (Fase 1: vertical slice)
- Esquema SQL + RLS + motor de méritos (`0001`) y RPCs de pagos (`0002`). Pruebas SQL en `supabase/tests/` pasan en Postgres 16.
- Next.js 16 + Tailwind 4 + Supabase SSR. `npm run build`, `npm test` (14 tests) y ESLint pasan.
- Público: landing, catálogo multi-rubro con búsqueda/filtros, vitrina de academia con tema propio, ficha de curso, planes, verificación de certificados.
- Alumno: registro/ingreso, mi aprendizaje, aula con módulos bloqueados/desbloqueados, video, quiz corregido en la DB, subida de evidencias, feedback "rehacer", comentarios, notas, sala en vivo embebida.
- Creador: academia, marca/colores, cursos, módulos, requisitos, editor de quiz, publicar/revisión, cola de entregas, vivos, ingresos y liquidaciones, tier del plan.
- Pagos: checkout por adaptador (demo, Mercado Pago, Stripe), webhook idempotente, comisión según plan, ledger de saldo con retención de 14 días, reembolsos, suscripciones.
- Billetera del docente (`/panel/ingresos`) y retiros en `/admin/liquidaciones`: cuentas de cobro verificadas, mínimo, frecuencia por plan, liquidación en lote y comprobantes. Requiere la migración `0010`.

## Modo demo
`PROVEEDOR_PAGOS=demo`, `PROVEEDOR_VIDEO=demo`, `PROVEEDOR_VIVO=demo`: pasarela simulada en `/checkout/demo`, video de muestra y salas Jitsi públicas.

## Marca
- PulsoLook aplicada en toda la app (logo, paleta, splash, carga, cierre de vivo, promo de portada). Ver `docs/05-marca.md`.

## Red social
- Historias (24 h desde su aprobación) y tomas con editor, mensajes con permiso previo y verificación profesional. Necesitan `0009_publicaciones.sql`; sin esa migración el inicio y el muro siguen funcionando, pero `/historias` y `/mensajes` no.
- Prueba SQL: `supabase/tests/flujo_red.sql`. Sin validar todavía con cuentas reales.

## Pendiente
- Aplicar `0009_publicaciones.sql` en el Supabase de producción (no está confirmado).
- Crear proyecto Supabase y aplicar `supabase/migrations/*` + `seed.sql`.
- Probar en sandbox Mercado Pago / Stripe / Mux / Daily (adaptadores escritos, sin validar contra las APIs reales).
- (hecho) Panel de admin: métricas, moderación de cursos, verificación/suspensión de academias y liquidaciones.
- Badges automáticos por criterio, webhooks de video y vivo.
- Deploy en noxory.com/academias.
