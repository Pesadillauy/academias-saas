# CLAUDE.md · Academias SaaS

SaaS multi-academia y multi-rubro (LATAM). Next.js App Router + TypeScript + Tailwind + Supabase.

## Reglas
- Textos de interfaz en español. Código y tablas en español, snake_case en SQL, camelCase en TS.
- Nada hardcodeado a un rubro: rubros, categorías y temas son datos.
- Capas: `dominio/` (puro, sin IO) → `servicios/` → `acciones/` (Server Actions) y `app/api/` (solo webhooks/tokens/checkout).
- Proveedores externos solo vía `src/adaptadores/*` (interfaz + implementación).
- El progreso de méritos lo escribe la DB (RPCs SECURITY DEFINER). Nunca insertar progreso desde el cliente.
- Montos en centavos (bigint) + moneda ISO. Comisiones en bps.
- Webhooks idempotentes con `eventos_webhook`.
- Al agregar o cambiar un texto de interfaz: escribirlo en español, correr `npm run textos` y sumar el portugués (`docs/10-idiomas.md`).
- Enlaces con `@/componentes/ui/Enlace`, no `next/link`. En páginas, quién mira sale de `usuarioActual()`; para guardar cambios o cobrar, `auth.getUser()`.
- Dibujar una página no puede guardar nada: las pestañas se traen antes de que alguien las toque. Una acción que cambia lo que muestra una pestaña, o adónde lleva, llama a `revalidatePath` antes de redirigir.
- Evitar sobreingeniería: MVP primero.

## Comandos
- Probar SQL: aplicar en orden `supabase/migrations/*.sql` sobre una base de prueba y correr cada `supabase/tests/*.sql`

## Docs
- `docs/01-arquitectura.md` · `docs/02-supuestos-criticos.md` · `docs/05-marca.md` · `docs/06-lanzamiento.md` · `docs/07-definiciones.md` (decisiones cerradas) · `docs/08-contenido.md` · `docs/09-armador.md` · `docs/10-idiomas.md` · `docs/11-legales-uruguay.md` · `docs/12-tienda-cobros.md` · `docs/13-vivos.md` · `docs/14-empresa-y-facturacion.md` · `estado_actual.md`
