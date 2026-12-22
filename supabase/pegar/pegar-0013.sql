alter table public.perfiles add column if not exists estilo jsonb
  check (jsonb_typeof(estilo) = 'object' and length(estilo::text) <= 1500);
alter table public.rubros add column if not exists estilo jsonb
  check (jsonb_typeof(estilo) = 'object' and length(estilo::text) <= 1500);

update public.rubros r set estilo = v.estilo::jsonb
from (values
  ('barberia',            '{"primario":"#c8452d","secundario":"#e8d5b5","fondo":"carbon","letra":"cartel","bordes":"recto","portada":"foto","secciones":["cursos","vivos","equipo","contacto"]}'),
  ('unas',                '{"primario":"#e0558f","secundario":"#f7c6d9","fondo":"tono","letra":"moderna","bordes":"redondo","portada":"foto","secciones":["cursos","contacto","vivos","equipo"]}'),
  ('peluqueria-femenina', '{"primario":"#a78bfa","secundario":"#e4d4f4","fondo":"carbon","letra":"clasica","bordes":"suave","portada":"foto","secciones":["cursos","equipo","vivos","contacto"]}'),
  ('colorimetria',        '{"primario":"#f07a2b","secundario":"#5cc8d7","fondo":"carbon","letra":"moderna","bordes":"suave","portada":"foto","secciones":["cursos","vivos","equipo","contacto"]}'),
  ('estetica',            '{"primario":"#5fb8a5","secundario":"#e9dcc9","fondo":"tono","letra":"clasica","bordes":"redondo","portada":"foto","secciones":["equipo","cursos","vivos","contacto"]}'),
  ('maquillaje',          '{"primario":"#be123c","secundario":"#f3b6a0","fondo":"tono","letra":"clasica","bordes":"suave","portada":"foto","secciones":["cursos","vivos","contacto","equipo"]}')
) as v(slug, estilo)
where r.slug = v.slug and r.estilo is null;

notify pgrst, 'reload schema';

create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ('0013','perfiles_estilo') on conflict (version) do nothing;

select count(*) as rubros_listos from public.rubros where estilo is not null;
