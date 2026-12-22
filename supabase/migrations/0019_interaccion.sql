-- Varias fotos por trabajo, fijados, edición, respuestas a comentarios, menciones y avisos de actividad.

-- 1. Trabajos: hasta 10 fotos, 3 fijados en el perfil y texto editable por su autor.
alter table public.trabajos
  add column if not exists fotos smallint not null default 1 check (fotos between 1 and 10),
  add column if not exists fijado timestamptz,
  add column if not exists editado timestamptz;
grant update (texto, fijado) on public.trabajos to authenticated;
drop policy if exists editar on public.trabajos;
create policy editar on public.trabajos for update to authenticated using (autor = auth.uid()) with check (autor = auth.uid());

create or replace function public.trabajo_cambios() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.fijado := null;
    new.editado := null;
    return new;
  end if;
  if new.texto is distinct from old.texto then new.editado := now(); end if;
  if new.fijado is not null and old.fijado is null then
    perform pg_advisory_xact_lock(hashtext('fijar' || new.autor::text));
    if (select count(*) from trabajos where autor = new.autor and fijado is not null) >= 3 then
      raise exception 'Ya fijaste 3 trabajos' using errcode = 'P0003';
    end if;
    new.fijado := now();
  end if;
  return new;
end $$;
drop trigger if exists cambios on public.trabajos;
create trigger cambios before insert or update on public.trabajos for each row execute function public.trabajo_cambios();

-- La primera foto sigue siendo autor/id.webp; las demás son autor/id-2.webp, autor/id-3.webp...
drop policy if exists ver_trabajo on storage.objects;
create policy ver_trabajo on storage.objects for select to authenticated using (
  bucket_id = 'trabajos' and ((storage.foldername(name))[1] = auth.uid()::text or
  case when name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-([2-9]|10))?\.webp$'
    then exists (select 1 from public.trabajos t where t.id = substring(name from 38 for 36)::uuid and t.autor = left(name, 36)::uuid)
    else false end));

-- 2. Nombre de usuario para todas las personas: sin él no se puede mencionar a nadie.
create or replace function public.usuario_libre(p_nombre text) returns text language plpgsql security definer set search_path = public as $$
declare base text; candidato text;
begin
  base := left(trim(both '.' from regexp_replace(translate(lower(coalesce(p_nombre, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'), '[^a-z0-9]+', '.', 'g')), 22);
  base := trim(trailing '.' from base);
  if length(base) < 3 or base = 'editar' then base := 'persona'; end if;
  perform pg_advisory_xact_lock(hashtext('usuario' || base));
  candidato := base;
  while exists (select 1 from perfiles where usuario = candidato) loop
    candidato := base || '.' || (100 + floor(random() * 99900))::int;
  end loop;
  return candidato;
end $$;
create or replace function public.perfil_con_usuario() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.usuario is null then new.usuario := usuario_libre(new.nombre); end if;
  return new;
end $$;
revoke execute on function public.usuario_libre(text), public.perfil_con_usuario() from public, anon, authenticated;
drop trigger if exists con_usuario on public.perfiles;
create trigger con_usuario before insert on public.perfiles for each row execute function public.perfil_con_usuario();
do $$ declare p record; begin
  for p in select id, nombre from perfiles where usuario is null order by creado_en loop
    update perfiles set usuario = usuario_libre(p.nombre) where id = p.id;
  end loop;
end $$;

-- 3. Respuestas a comentarios, en un solo nivel. Quien publica también modera los comentarios de su trabajo.
alter table public.respuestas add column if not exists padre uuid references public.respuestas on delete cascade;
create index if not exists respuestas_padre on public.respuestas (padre) where padre is not null;
create or replace function public.respuesta_padre() returns trigger language plpgsql security definer set search_path = public as $$
declare p respuestas;
begin
  if new.padre is null then return new; end if;
  select * into p from respuestas where id = new.padre;
  if p.id is null or p.trabajo <> new.trabajo then raise exception 'El comentario ya no está'; end if;
  new.padre := coalesce(p.padre, p.id);
  return new;
end $$;
drop trigger if exists padre on public.respuestas;
create trigger padre before insert on public.respuestas for each row execute function public.respuesta_padre();
drop policy if exists moderar on public.respuestas;
create policy moderar on public.respuestas for delete to authenticated
  using (exists (select 1 from public.trabajos t where t.id = trabajo and t.autor = auth.uid()));

-- 4. Actividad: la escribe solo la base.
create table if not exists public.red_actividad (
  id uuid primary key default gen_random_uuid(),
  destino uuid not null references public.perfiles on delete cascade,
  actor uuid not null references public.perfiles on delete cascade,
  tipo text not null check (tipo in ('gusta', 'comentario', 'respuesta', 'mencion', 'seguidor', 'reaccion')),
  trabajo uuid references public.trabajos on delete cascade,
  respuesta uuid references public.respuestas on delete cascade,
  creado timestamptz not null default now(),
  leido boolean not null default false,
  check (destino <> actor));
create index if not exists red_actividad_destino on public.red_actividad (destino, creado desc);
create index if not exists red_actividad_nueva on public.red_actividad (destino) where not leido;
create unique index if not exists red_actividad_unica on public.red_actividad (destino, actor, tipo, trabajo) nulls not distinct where tipo in ('gusta', 'seguidor');
alter table public.red_actividad enable row level security;
revoke all on public.red_actividad from public, anon, authenticated;
grant select, update (leido) on public.red_actividad to authenticated;
grant all on public.red_actividad to service_role;
drop policy if exists propia on public.red_actividad;
create policy propia on public.red_actividad for select to authenticated using (destino = auth.uid() and public.red_visible(actor));
drop policy if exists leer on public.red_actividad;
create policy leer on public.red_actividad for update to authenticated using (destino = auth.uid()) with check (destino = auth.uid());

create or replace function public.red_avisar(p_destino uuid, p_actor uuid, p_tipo text, p_trabajo uuid default null, p_respuesta uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into red_actividad (destino, actor, tipo, trabajo, respuesta)
  select p_destino, p_actor, p_tipo, p_trabajo, p_respuesta
  where p_destino is not null and p_actor is not null and p_destino <> p_actor
    and not exists (select 1 from red_bloqueos where (actor = p_actor and destino = p_destino) or (actor = p_destino and destino = p_actor))
  on conflict do nothing
$$;
-- Personas mencionadas con @usuario. Un punto final es puntuación, no parte del nombre.
create or replace function public.red_mencionadas(p_texto text) returns setof uuid language sql stable security definer set search_path = public as $$
  select p.id from perfiles p where p.usuario in (
    select rtrim(m[1], '.') from regexp_matches(lower(p_texto), '(?:^|[^a-z0-9_.@])@([a-z0-9_.]{3,30})', 'g') m limit 10)
$$;
create or replace function public.red_actividad_auto() returns trigger language plpgsql security definer set search_path = public as $$
declare dueno uuid; hilo uuid; persona uuid;
begin
  if tg_table_name = 'aplausos' then
    if tg_op = 'DELETE' then
      delete from red_actividad where actor = old.autor and trabajo = old.trabajo and tipo = 'gusta';
      return old;
    end if;
    perform red_avisar((select autor from trabajos where id = new.trabajo), new.autor, 'gusta', new.trabajo);
  elsif tg_table_name = 'red_seguidores' then
    if tg_op = 'DELETE' then
      delete from red_actividad where actor = old.actor and destino = old.destino and tipo = 'seguidor';
      return old;
    end if;
    perform red_avisar(new.destino, new.actor, 'seguidor');
  elsif tg_table_name = 'respuestas' then
    select autor into dueno from trabajos where id = new.trabajo;
    select autor into hilo from respuestas where id = new.padre;
    if hilo is not null then perform red_avisar(hilo, new.autor, 'respuesta', new.trabajo, new.id); end if;
    if dueno is distinct from hilo then perform red_avisar(dueno, new.autor, 'comentario', new.trabajo, new.id); end if;
    for persona in select * from red_mencionadas(new.texto) loop
      if persona is distinct from dueno and persona is distinct from hilo then perform red_avisar(persona, new.autor, 'mencion', new.trabajo, new.id); end if;
    end loop;
  elsif tg_table_name = 'trabajos' then
    for persona in select * from red_mencionadas(new.texto) loop
      perform red_avisar(persona, new.autor, 'mencion', new.id);
    end loop;
  end if;
  return new;
end $$;
revoke execute on function public.red_avisar(uuid, uuid, text, uuid, uuid), public.red_mencionadas(text), public.red_actividad_auto(), public.respuesta_padre(), public.trabajo_cambios() from public, anon, authenticated;
drop trigger if exists actividad on public.aplausos;
create trigger actividad after insert or delete on public.aplausos for each row execute function public.red_actividad_auto();
drop trigger if exists actividad on public.red_seguidores;
create trigger actividad after insert or delete on public.red_seguidores for each row execute function public.red_actividad_auto();
drop trigger if exists actividad on public.respuestas;
create trigger actividad after insert on public.respuestas for each row execute function public.red_actividad_auto();
drop trigger if exists actividad on public.trabajos;
create trigger actividad after insert on public.trabajos for each row execute function public.red_actividad_auto();

notify pgrst, 'reload schema';
