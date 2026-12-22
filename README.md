# PulsoLook

SaaS multi-academia y multi-rubro para LATAM: cursos con módulos que se desbloquean por mérito, clases en vivo y venta de cursos por creadores.

## Arrancar
```bash
cp .env.example .env.local   # completar Supabase
# aplicar en orden supabase/migrations/*.sql, luego supabase/seed.sql (SQL editor de Supabase o `supabase db push`)
npm install
npm run dev
```

## Scripts
- `npm test`: tests de dominio (méritos, comisiones)
- `npm run typecheck` · `npm run lint` · `npm run build`

Para retomar el trabajo, empezar por `estado_actual.md` (qué está publicado, qué falta y cómo se publica).

Documentación: `docs/01-arquitectura.md`, `docs/02-supuestos-criticos.md`, `estado_actual.md`.
