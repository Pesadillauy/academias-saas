-- Las academias de ejemplo se ven en la página, pero no van a los buscadores: su historia y sus cursos son inventados.
alter table public.academias add column if not exists ejemplo boolean not null default false;
update public.academias a set ejemplo = true from auth.users u where u.id = a.propietario_id and u.email like '%@demo.com';
notify pgrst, 'reload schema';
