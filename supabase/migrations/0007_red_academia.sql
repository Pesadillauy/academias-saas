-- Relaciones de la comunidad. Los permisos se resuelven también en la base.
create table public.red_bloqueos(
 actor uuid not null default auth.uid() references public.perfiles on delete cascade,
 destino uuid not null references public.perfiles on delete cascade,
 primary key(actor,destino),check(actor<>destino));
alter table public.red_bloqueos enable row level security;
revoke all on public.red_bloqueos from anon,authenticated,public;
grant select,insert,delete on public.red_bloqueos to authenticated;
create policy propios on public.red_bloqueos for all to authenticated using (actor=auth.uid()) with check(actor=auth.uid());
create function public.red_visible(otro uuid) returns boolean language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and not exists(select from red_bloqueos where (actor=auth.uid() and destino=otro) or (destino=auth.uid() and actor=otro))
$$;
revoke execute on function public.red_visible(uuid) from public,anon;
grant execute on function public.red_visible(uuid) to authenticated,service_role;
create table public.red_seguidores(
 actor uuid not null default auth.uid() references public.perfiles on delete cascade,
 destino uuid not null references public.perfiles on delete cascade,
 primary key(actor,destino),check(actor<>destino));
create index red_seguido on public.red_seguidores(destino);
alter table public.red_seguidores enable row level security;
revoke all on public.red_seguidores from anon,authenticated,public;
grant select,insert,delete on public.red_seguidores to authenticated;
create policy visibles on public.red_seguidores for select to authenticated using(public.red_visible(actor) and public.red_visible(destino));
create policy seguir on public.red_seguidores for insert to authenticated with check(actor=auth.uid() and public.red_visible(destino));
create policy dejar on public.red_seguidores for delete to authenticated using(actor=auth.uid());
create table public.red_guardados(
 actor uuid not null default auth.uid() references public.perfiles on delete cascade,
 trabajo uuid not null references public.trabajos on delete cascade, primary key(actor,trabajo));
alter table public.red_guardados enable row level security;
revoke all on public.red_guardados from anon,authenticated,public;
grant select,insert,delete on public.red_guardados to authenticated;
create policy propios on public.red_guardados for all to authenticated using(actor=auth.uid()) with check(actor=auth.uid() and exists(select from trabajos where id=trabajo));
create table public.red_avisos(
 id uuid primary key default gen_random_uuid(), actor uuid not null default auth.uid() references public.perfiles on delete cascade,
 destino uuid not null references public.perfiles on delete cascade,
 trabajo uuid references public.trabajos on delete cascade, motivo text not null check(length(motivo) between 1 and 400),
 creado timestamptz default now(),resuelto boolean not null default false,unique nulls not distinct(actor,destino,trabajo));
alter table public.red_avisos enable row level security;
revoke all on public.red_avisos from anon,authenticated,public;
grant insert(destino,trabajo,motivo),select,update(resuelto) on public.red_avisos to authenticated;
create policy reportar on public.red_avisos for insert to authenticated with check(actor=auth.uid() and actor<>destino and (trabajo is null or exists(select from trabajos t where t.id=trabajo and t.autor=destino)));
create policy revisar on public.red_avisos for select to authenticated using(public.es_admin());
create policy resolver on public.red_avisos for update to authenticated using(public.es_admin());
create function public.red_cortar() returns trigger language plpgsql security definer set search_path=public as $$
begin
 delete from red_seguidores where (actor=new.actor and destino=new.destino) or (destino=new.actor and actor=new.destino);
 return new;
end $$;
create trigger cortar after insert on public.red_bloqueos for each row execute function public.red_cortar();
create policy red_lectura on public.trabajos as restrictive for select to authenticated using(public.red_visible(autor));
create policy red_respuestas on public.respuestas as restrictive for select to authenticated using(public.red_visible(autor) and exists(select from trabajos where id=trabajo));
create policy red_aplausos on public.aplausos as restrictive for select to authenticated using(public.red_visible(autor) and exists(select from trabajos where id=trabajo));
create policy red_comentar on public.respuestas as restrictive for insert to authenticated with check(exists(select from trabajos where id=trabajo));
create policy red_reaccion on public.aplausos as restrictive for insert to authenticated with check(exists(select from trabajos where id=trabajo));
notify pgrst,'reload schema';
alter table public.perfiles add column if not exists ciudad text check(length(ciudad)<=70),
 add column if not exists oficio text check(length(oficio)<=90),
 add column if not exists especialidades text check(length(especialidades)<=150),
 add column if not exists experiencia smallint check(experiencia between 0 and 90),
 add column if not exists portada_perfil text check(length(portada_perfil)<=500),
 add column if not exists sitio_perfil text check(length(sitio_perfil)<=500),
 add column if not exists texto_sitio text check(length(texto_sitio)<=48);
