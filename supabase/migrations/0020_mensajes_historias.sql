-- Mensajes con lectura y trabajos compartidos; historias con vistas, reacciones, respuestas y destacadas.

-- 1. Mensajes
alter table public.red_mensajes
  add column if not exists trabajo uuid references public.trabajos on delete set null,
  add column if not exists medio uuid references public.red_medios on delete set null,
  add column if not exists leido timestamptz;
create index if not exists red_mensajes_sin_leer on public.red_mensajes (receptor, emisor) where leido is null;
-- Compartir un trabajo no obliga a escribir. Si después se borra, el mensaje queda vacío: por eso se valida solo al enviar.
alter table public.red_mensajes drop constraint if exists red_mensajes_texto_check;
alter table public.red_mensajes drop constraint if exists red_mensajes_largo;
alter table public.red_mensajes add constraint red_mensajes_largo check (length(texto) <= 500);
alter table public.red_mensajes alter column texto set default '';
grant insert (trabajo, medio), update (leido) on public.red_mensajes to authenticated;
drop policy if exists leer on public.red_mensajes;
create policy leer on public.red_mensajes for update to authenticated using (receptor = auth.uid()) with check (receptor = auth.uid());
-- Lo que ya se conversó antes de este cambio cuenta como leído.
update public.red_mensajes set leido = creado where leido is null;

create or replace function public.red_limite() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if length(trim(new.texto)) = 0 and new.trabajo is null then raise exception 'El mensaje está vacío'; end if;
  if new.trabajo is not null and not exists (select 1 from trabajos t where t.id = new.trabajo and red_visible(t.autor)) then raise exception 'Ese trabajo ya no está'; end if;
  if new.medio is not null and not exists (select 1 from red_medios m where m.id = new.medio and m.autor = new.receptor) then raise exception 'Esa historia ya no está'; end if;
  perform pg_advisory_xact_lock(hashtext(new.emisor::text));
  if exists (select 1 from red_mensajes where emisor = new.emisor and receptor = new.receptor and creado > now() - interval '1 second')
    or (select count(*) from red_mensajes where emisor = new.emisor and creado > now() - interval '1 minute') >= 30 then
    raise exception 'Esperá antes de enviar otro mensaje' using errcode = 'PL001';
  end if;
  return new;
end $$;

-- Quien pide escribir también acepta que le respondan: al aceptar, la conversación queda abierta para los dos.
create or replace function public.red_permiso_mutuo() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into red_permisos (emisor, receptor, estado) values (new.receptor, new.emisor, 'aceptado')
  on conflict (emisor, receptor) do update set estado = 'aceptado' where red_permisos.estado = 'pendiente';
  return null;
end $$;
drop trigger if exists mutuo on public.red_permisos;
create trigger mutuo after update of estado on public.red_permisos for each row
  when (new.estado = 'aceptado' and old.estado = 'pendiente') execute function public.red_permiso_mutuo();
insert into public.red_permisos (emisor, receptor, estado) select receptor, emisor, 'aceptado' from public.red_permisos where estado = 'aceptado'
  on conflict (emisor, receptor) do nothing;

-- La bandeja: una fila por persona, con el último mensaje y lo que falta leer. Respeta los permisos de quien consulta.
create or replace function public.red_bandeja()
returns table (persona uuid, texto text, trabajo uuid, medio uuid, mio boolean, creado timestamptz, sin_leer bigint, solicitud boolean, espera boolean)
language sql stable set search_path = public as $$
  with m as (
    select case when x.emisor = auth.uid() then x.receptor else x.emisor end as otra, x.* from red_mensajes x where auth.uid() in (x.emisor, x.receptor)),
  ultimo as (select distinct on (m.otra) m.* from m order by m.otra, m.creado desc),
  faltan as (select m.otra, count(*) as n from m where m.receptor = auth.uid() and m.leido is null group by m.otra),
  gente as (
    select otra from ultimo
    union select case when p.emisor = auth.uid() then p.receptor else p.emisor end from red_permisos p where p.estado <> 'rechazado' and auth.uid() in (p.emisor, p.receptor))
  select g.otra, u.texto, u.trabajo, u.medio, u.emisor = auth.uid(), u.creado, coalesce(f.n, 0),
    exists (select 1 from red_permisos p where p.emisor = g.otra and p.receptor = auth.uid() and p.estado = 'pendiente'),
    exists (select 1 from red_permisos p where p.emisor = auth.uid() and p.receptor = g.otra and p.estado = 'pendiente')
  from gente g left join ultimo u on u.otra = g.otra left join faltan f on f.otra = g.otra
  where red_visible(g.otra)
  order by u.creado desc nulls first
  limit 100
$$;
revoke execute on function public.red_bandeja() from public, anon;
grant execute on function public.red_bandeja() to authenticated;

-- 2. Historias: quién las vio y con qué reaccionó. Lo ven quien la publicó y quien la miró.
create table if not exists public.red_vistas (
  medio uuid not null references public.red_medios on delete cascade,
  actor uuid not null default auth.uid() references public.perfiles on delete cascade,
  reaccion text check (reaccion in ('❤️', '🔥', '👏', '😍', '😮', '😂')),
  creado timestamptz not null default now(),
  primary key (medio, actor));
create index if not exists red_vistas_actor on public.red_vistas (actor);
alter table public.red_vistas enable row level security;
revoke all on public.red_vistas from public, anon, authenticated;
grant select, insert (medio, reaccion), update (reaccion) on public.red_vistas to authenticated;
grant all on public.red_vistas to service_role;
drop policy if exists ver on public.red_vistas;
create policy ver on public.red_vistas for select to authenticated using (
  actor = auth.uid() or (public.red_visible(actor) and exists (select 1 from public.red_medios m where m.id = medio and m.autor = auth.uid())));
-- red_medios tiene sus propios permisos: solo se registra lo que la persona puede ver.
drop policy if exists mirar on public.red_vistas;
create policy mirar on public.red_vistas for insert to authenticated with check (
  actor = auth.uid() and exists (select 1 from public.red_medios m where m.id = medio and m.autor <> auth.uid() and m.estado = 'visible'));
drop policy if exists reaccionar on public.red_vistas;
create policy reaccionar on public.red_vistas for update to authenticated using (actor = auth.uid()) with check (
  actor = auth.uid() and exists (select 1 from public.red_medios m where m.id = medio and m.estado = 'visible'));

alter table public.red_actividad
  add column if not exists medio uuid references public.red_medios on delete cascade,
  add column if not exists reaccion text;
create or replace function public.red_reaccion_aviso() returns trigger language plpgsql security definer set search_path = public as $$
declare dueno uuid;
begin
  select autor into dueno from red_medios where id = new.medio;
  delete from red_actividad where tipo = 'reaccion' and medio = new.medio and actor = new.actor;
  if new.reaccion is not null and dueno <> new.actor and red_visible(dueno) then
    insert into red_actividad (destino, actor, tipo, medio, reaccion) values (dueno, new.actor, 'reaccion', new.medio, new.reaccion);
  end if;
  return null;
end $$;
revoke execute on function public.red_reaccion_aviso(), public.red_permiso_mutuo(), public.red_limite() from public, anon, authenticated;
drop trigger if exists aviso on public.red_vistas;
create trigger aviso after insert or update of reaccion on public.red_vistas for each row execute function public.red_reaccion_aviso();

-- 3. Destacadas: historias que quedan en el perfil después de las 24 horas.
alter table public.red_medios add column if not exists destacada varchar(20) check (length(trim(destacada)) > 0);
grant update (destacada) on public.red_medios to authenticated;
drop policy if exists destacar on public.red_medios;
create policy destacar on public.red_medios for update to authenticated
  using (autor = auth.uid() and estado = 'visible' and tipo = 'historia') with check (autor = auth.uid());
drop policy if exists audiencia on public.red_medios;
create policy audiencia on public.red_medios for select to authenticated using (
  autor = auth.uid() or es_admin() or (red_visible(autor) and estado = 'visible' and (tipo = 'toma' or destacada is not null or visible_desde > now() - interval '24 hours') and
  (not seguidores or exists (select from red_seguidores where actor = auth.uid() and destino = red_medios.autor))));

notify pgrst, 'reload schema';
