-- PulsoLook: tablas de historias, mensajes y verificación (migración 0009).
-- Pegar completo en Supabase > SQL Editor y tocar Run. Si ya está aplicada, no cambia nada.
do $pulso$
begin
if to_regclass('public.red_medios') is not null then
 raise notice 'La 0009 ya estaba aplicada';
else
execute $mig$
-- Privados con aprobación y publicaciones sujetas a revisión.
create table public.red_permisos(
 emisor uuid default auth.uid() references perfiles on delete cascade,receptor uuid references perfiles on delete cascade,
 estado text not null default 'pendiente' check(estado in ('pendiente','aceptado','rechazado')),
 primary key(emisor,receptor),check(emisor<>receptor));
alter table red_permisos enable row level security;
revoke all on red_permisos from public,anon,authenticated;
grant select,insert(receptor),update(estado) on red_permisos to authenticated;
create policy participante on red_permisos for select to authenticated using(auth.uid() in(emisor,receptor) and red_visible(emisor) and red_visible(receptor));
create policy pedir on red_permisos for insert to authenticated with check(emisor=auth.uid() and red_visible(receptor));
create policy aceptar on red_permisos for update to authenticated using(receptor=auth.uid() and red_visible(emisor)) with check(receptor=auth.uid() and estado in ('aceptado','rechazado'));
create table public.red_mensajes(
 id uuid primary key default gen_random_uuid(), emisor uuid not null default auth.uid() references perfiles on delete cascade,
 receptor uuid not null references perfiles on delete cascade, texto text not null check(length(trim(texto)) between 1 and 500),
 creado timestamptz not null default now());
create index red_historial on red_mensajes(emisor,receptor,creado desc);
alter table red_mensajes enable row level security;
revoke all on red_mensajes from public,anon,authenticated;
grant select,insert(receptor,texto) on red_mensajes to authenticated;
create policy participante on red_mensajes for select to authenticated using(auth.uid() in(emisor,receptor) and red_visible(emisor) and red_visible(receptor));
create policy permitido on red_mensajes for insert to authenticated with check(emisor=auth.uid() and red_visible(receptor) and exists(
 select from red_permisos p where p.estado='aceptado' and p.emisor=auth.uid() and p.receptor=red_mensajes.receptor));
create function public.red_limite() returns trigger language plpgsql security definer set search_path=public as $$
begin
 perform pg_advisory_xact_lock(hashtext(new.emisor::text));
 if exists(select from red_mensajes where emisor=new.emisor and creado>now()-interval '2 seconds') then raise exception 'Esperá antes de enviar otro mensaje';end if;
 return new;
end $$;
create trigger frecuencia before insert on red_mensajes for each row execute function red_limite();
create or replace function public.red_cortar() returns trigger language plpgsql security definer set search_path=public as $$
begin
 delete from red_seguidores where (actor=new.actor and destino=new.destino) or (destino=new.actor and actor=new.destino);
 update red_permisos set estado='rechazado' where (emisor=new.actor and receptor=new.destino) or (receptor=new.actor and emisor=new.destino);
 return new;
end $$;
create table public.red_medios(
 id uuid primary key default gen_random_uuid(),autor uuid not null references perfiles on delete cascade,
 tipo text not null check(tipo in ('historia','toma')),archivo text not null unique, titulo varchar(140) not null,
 musica text, lugar varchar(100), enlace varchar(500), etiqueta varchar(48), seguidores boolean not null default true,
 creado timestamptz not null default now(), visible_desde timestamptz, estado text not null default 'pendiente' check(estado in('pendiente','visible','rechazado')));
create index red_medios_estado on red_medios(estado,visible_desde desc);
alter table red_medios enable row level security;
revoke all on red_medios from public,anon,authenticated;
grant select on red_medios to authenticated;
grant all on red_medios to service_role;
create policy audiencia on red_medios for select to authenticated using(
 autor=auth.uid() or es_admin() or (red_visible(autor) and estado='visible' and (tipo='toma' or visible_desde>now()-interval '24 hours') and
 (not seguidores or exists(select from red_seguidores where actor=auth.uid() and destino=red_medios.autor))));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('red-medios','red-medios',false,5242880,array['image/webp','video/mp4','video/webm']);
create policy ver_red on storage.objects for select to authenticated using(bucket_id='red-medios' and exists(select from red_medios where archivo=storage.objects.name));
create table public.red_verificacion(
 perfil uuid primary key default auth.uid() references perfiles on delete cascade,
 tipo text not null check(tipo in ('Docente','Empresa')),respaldo varchar(400) not null,
 estado text not null default 'pendiente' check(estado in ('pendiente','aprobada','rechazada')));
alter table red_verificacion enable row level security;
revoke all on red_verificacion from public,anon,authenticated;
grant select,insert(tipo,respaldo),update(estado) on red_verificacion to authenticated;
create policy propia on red_verificacion for select to authenticated using(perfil=auth.uid() or es_admin());
create policy solicitar on red_verificacion for insert to authenticated with check(perfil=auth.uid());
create policy verificar on red_verificacion for update to authenticated using(es_admin() and perfil<>auth.uid());
create function public.red_insignia(persona uuid) returns text language sql stable security definer set search_path=public as $$
 select tipo from red_verificacion where perfil=persona and estado='aprobada' and red_visible(persona)
$$;
revoke execute on function red_insignia(uuid) from public,anon;
grant execute on function red_insignia(uuid) to authenticated;
notify pgrst,'reload schema';
$mig$;
end if;
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ('0009','publicaciones') on conflict (version) do nothing;
end $pulso$;
select to_regclass('public.red_medios') is not null as historias,
       to_regclass('public.red_mensajes') is not null as mensajes,
       to_regclass('public.red_verificacion') is not null as verificacion;
