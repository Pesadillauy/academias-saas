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
- Evitar sobreingeniería: MVP primero.

## Comandos
- Probar SQL: `psql -f supabase/migrations/0001_esquema_inicial.sql && psql -f supabase/migrations/0002_pagos_rpc.sql && psql -f supabase/migrations/0003_datos_base.sql && psql -f supabase/tests/flujo_meritos.sql`

## Docs
- `docs/01-arquitectura.md` · `docs/02-supuestos-criticos.md` · `docs/05-marca.md` · `estado_actual.md`
