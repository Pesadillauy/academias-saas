-- En qué idioma usa la página cada persona, para mandarle los correos y avisos así. Se puede ejecutar más de una vez.
create table if not exists public.idiomas_perfil (
  perfil_id uuid primary key default auth.uid() references public.perfiles(id) on delete cascade,
  idioma text not null check (idioma in ('es', 'pt'))
);
alter table public.idiomas_perfil enable row level security;
drop policy if exists propio on public.idiomas_perfil;
create policy propio on public.idiomas_perfil for all to authenticated using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());
revoke all on public.idiomas_perfil from anon, authenticated;
grant select, insert, update on public.idiomas_perfil to authenticated;
grant all on public.idiomas_perfil to service_role;

notify pgrst, 'reload schema';
