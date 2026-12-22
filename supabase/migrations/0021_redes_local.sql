-- Redes y local de academias y profesionales. Se puede ejecutar más de una vez.
-- Las redes de la academia ya estaban en academias.redes. La app valida cada valor al leerlo
-- (src/dominio/redes.ts y src/dominio/ficha-local.ts). Todo lo de estas columnas es público.
alter table public.perfiles add column if not exists redes jsonb
  check (jsonb_typeof(redes) = 'object' and length(redes::text) <= 2000);
alter table public.perfiles add column if not exists local_fisico jsonb
  check (jsonb_typeof(local_fisico) = 'object' and length(local_fisico::text) <= 4000);
alter table public.academias add column if not exists local_fisico jsonb
  check (jsonb_typeof(local_fisico) = 'object' and length(local_fisico::text) <= 4000);

notify pgrst, 'reload schema';
