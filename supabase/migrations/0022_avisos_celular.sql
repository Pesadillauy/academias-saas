-- Avisos en el celular con la página cerrada: qué celulares los reciben, cuáles quiere cada persona y la cola de envío.

-- 1. Un renglón por celular o navegador. El destino solo puede ser uno de los servicios de avisos conocidos:
--    el servidor le manda pedidos a esa dirección.
create table if not exists public.avisos_celulares (
  id uuid primary key default gen_random_uuid(),
  persona uuid not null references public.perfiles on delete cascade,
  endpoint text not null unique check (length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)+push\.services\.mozilla\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}=?$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}={0,2}$'),
  creado timestamptz not null default now());
create index if not exists avisos_celulares_persona on public.avisos_celulares (persona, creado desc);
alter table public.avisos_celulares enable row level security;
revoke all on public.avisos_celulares from public, anon, authenticated;
grant select (id, persona, creado), delete on public.avisos_celulares to authenticated;
grant all on public.avisos_celulares to service_role;
drop policy if exists propios on public.avisos_celulares;
create policy propios on public.avisos_celulares for select to authenticated using (persona = auth.uid());
drop policy if exists quitar on public.avisos_celulares;
create policy quitar on public.avisos_celulares for delete to authenticated using (persona = auth.uid());

-- Un celular compartido avisa solo a la última cuenta que los activó. Hasta 10 por persona.
create or replace function public.avisos_activar(p_endpoint text, p_p256dh text, p_auth text) returns uuid language plpgsql security definer set search_path = public as $$
declare nuevo uuid;
begin
  if auth.uid() is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  insert into avisos_celulares (persona, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set persona = excluded.persona, p256dh = excluded.p256dh, auth = excluded.auth, creado = now()
  returning id into nuevo;
  delete from avisos_celulares where persona = auth.uid() and id not in (select id from avisos_celulares where persona = auth.uid() order by creado desc, id = nuevo desc limit 10);
  return nuevo;
end $$;
revoke execute on function public.avisos_activar(text, text, text) from public, anon;
grant execute on function public.avisos_activar(text, text, text) to authenticated;

-- 2. Qué quiere recibir cada persona. Sin renglón, todo.
create table if not exists public.avisos_preferencias (
  persona uuid primary key default auth.uid() references public.perfiles on delete cascade,
  mensajes boolean not null default true,
  comentarios boolean not null default true,
  gusta boolean not null default true,
  seguidores boolean not null default true);
alter table public.avisos_preferencias enable row level security;
revoke all on public.avisos_preferencias from public, anon, authenticated;
grant select, insert, update on public.avisos_preferencias to authenticated;
grant all on public.avisos_preferencias to service_role;
drop policy if exists propias on public.avisos_preferencias;
create policy propias on public.avisos_preferencias for all to authenticated using (persona = auth.uid()) with check (persona = auth.uid());

-- 3. Par de claves con el que el servidor firma los avisos. Lo crea el servidor la primera vez y nadie más lo lee.
create table if not exists public.avisos_claves (
  unica boolean primary key default true check (unica),
  publica text not null,
  privada text not null);
alter table public.avisos_claves enable row level security;
revoke all on public.avisos_claves from public, anon, authenticated;
grant select, insert on public.avisos_claves to service_role;

-- 4. Cola: la llena la base, la vacía el servidor.
create table if not exists public.avisos_cola (
  id bigint generated always as identity primary key,
  destino uuid not null references public.perfiles on delete cascade,
  actor uuid not null references public.perfiles on delete cascade,
  tipo text not null,
  trabajo uuid references public.trabajos on delete cascade,
  texto text,
  creado timestamptz not null default now(),
  tomado timestamptz);
create index if not exists avisos_cola_pendiente on public.avisos_cola (id) where tomado is null;
create index if not exists avisos_cola_repetido on public.avisos_cola (destino, actor, tipo, creado);
alter table public.avisos_cola enable row level security;
revoke all on public.avisos_cola from public, anon, authenticated;
grant all on public.avisos_cola to service_role;

create or replace function public.avisos_encolar(p_destino uuid, p_actor uuid, p_tipo text, p_trabajo uuid default null, p_texto text default null)
returns void language sql security definer set search_path = public as $$
  insert into avisos_cola (destino, actor, tipo, trabajo, texto)
  select p_destino, p_actor, p_tipo, p_trabajo, left(p_texto, 140)
  where exists (select 1 from avisos_celulares where persona = p_destino)
    and coalesce((select case
        when p_tipo in ('mensaje', 'solicitud', 'aceptada') then mensajes
        when p_tipo in ('comentario', 'respuesta', 'mencion') then comentarios
        when p_tipo in ('gusta', 'reaccion') then gusta
        else seguidores end from avisos_preferencias where persona = p_destino), true)
    -- Tocar y sacar un me gusta varias veces no vuelve a sonar.
    and not (p_tipo in ('gusta', 'reaccion', 'seguidor') and exists (
      select 1 from avisos_cola c where c.destino = p_destino and c.actor = p_actor and c.tipo = p_tipo
        and c.trabajo is not distinct from p_trabajo and c.creado > now() - interval '24 hours'))
$$;

create or replace function public.avisos_auto() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'red_actividad' then
    perform avisos_encolar(new.destino, new.actor, new.tipo, new.trabajo, coalesce((select texto from respuestas where id = new.respuesta), new.reaccion));
  elsif tg_table_name = 'red_mensajes' then
    perform avisos_encolar(new.receptor, new.emisor, 'mensaje', new.trabajo, nullif(trim(new.texto), ''));
  elsif tg_op = 'INSERT' then
    perform avisos_encolar(new.receptor, new.emisor, 'solicitud');
  else
    perform avisos_encolar(new.emisor, new.receptor, 'aceptada');
  end if;
  return null;
end $$;
drop trigger if exists celular on public.red_actividad;
create trigger celular after insert on public.red_actividad for each row execute function public.avisos_auto();
drop trigger if exists celular on public.red_mensajes;
create trigger celular after insert on public.red_mensajes for each row execute function public.avisos_auto();
drop trigger if exists celular_pedido on public.red_permisos;
create trigger celular_pedido after insert on public.red_permisos for each row
  when (new.estado = 'pendiente') execute function public.avisos_auto();
-- Solo cuando alguien acepta, no cuando el otro sentido se abre solo.
drop trigger if exists celular_aceptado on public.red_permisos;
create trigger celular_aceptado after update of estado on public.red_permisos for each row
  when (new.estado = 'aceptado' and old.estado = 'pendiente' and pg_trigger_depth() = 0) execute function public.avisos_auto();

-- Entrega lo pendiente una sola vez, con los celulares de cada destino. Lo que quedó viejo se descarta.
create or replace function public.avisos_tomar()
returns table (celular uuid, endpoint text, p256dh text, auth text, tipo text, actor uuid, nombre text, trabajo uuid, texto text)
language plpgsql security definer set search_path = public as $$
begin
  delete from avisos_cola c where c.creado < now() - interval '2 days';
  return query
    with tomados as (
      update avisos_cola c set tomado = now() where c.id in (
        select x.id from avisos_cola x where x.tomado is null and x.creado > now() - interval '1 hour' order by x.id limit 50 for update skip locked)
      returning c.*)
    select d.id, d.endpoint, d.p256dh, d.auth, t.tipo, t.actor, p.nombre::text, t.trabajo, t.texto
    from tomados t join avisos_celulares d on d.persona = t.destino join perfiles p on p.id = t.actor
    order by t.id;
end $$;
revoke execute on function public.avisos_encolar(uuid, uuid, text, uuid, text), public.avisos_auto(), public.avisos_tomar() from public, anon, authenticated;
grant execute on function public.avisos_tomar() to service_role;

notify pgrst, 'reload schema';
