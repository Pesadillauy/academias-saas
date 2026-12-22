-- =============================================================================
-- 0028 · Cuidar a las personas: denuncias, bloqueos, suspensiones, permiso de imagen y ayuda
--   Cada cosa que se puede denunciar es una fila de denuncia_tipos: sumar una no toca funciones.
--   Resolver, suspender y responder pasa siempre por funciones que comprueban quién llama.
--   Se puede ejecutar más de una vez.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Bloqueos y suspensiones
-- -----------------------------------------------------------------------------
-- Con sesión iniciada solo responde por uno mismo: nadie averigua quién bloqueó a quién.
create or replace function public.hay_bloqueo(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (auth.uid() is null or auth.uid() in (a, b) or es_admin())
    and exists (select 1 from red_bloqueos where (actor = a and destino = b) or (actor = b and destino = a))
$$;
revoke execute on function public.hay_bloqueo(uuid, uuid) from public, anon;
grant execute on function public.hay_bloqueo(uuid, uuid) to authenticated, service_role;

create table if not exists public.suspensiones (
  perfil uuid primary key references public.perfiles on delete cascade,
  hasta timestamptz not null,
  motivo text not null check (length(motivo) between 1 and 400),
  creado timestamptz not null default now());
alter table public.suspensiones enable row level security;
revoke all on public.suspensiones from public, anon, authenticated;
grant select on public.suspensiones to authenticated;
grant all on public.suspensiones to service_role;
drop policy if exists ver on public.suspensiones;
create policy ver on public.suspensiones for select to authenticated using (perfil = auth.uid() or public.es_admin());

-- Quien está suspendido no publica, comenta ni escribe. Sus cursos y sus compras siguen igual.
create or replace function public.puede_participar() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and not exists (select 1 from suspensiones where perfil = auth.uid() and hasta > now())
$$;
revoke execute on function public.puede_participar() from public, anon;
grant execute on function public.puede_participar() to authenticated, service_role;
do $$ declare t text; begin
  foreach t in array array['trabajos', 'respuestas', 'aplausos', 'red_mensajes', 'red_permisos', 'red_seguidores', 'red_vistas'] loop
    execute format('drop policy if exists participar on public.%I', t);
    execute format('create policy participar on public.%I as restrictive for insert to authenticated with check ((select public.puede_participar()))', t);
  end loop;
end $$;
drop policy if exists participar_editar on public.trabajos;
create policy participar_editar on public.trabajos as restrictive for update to authenticated using ((select public.puede_participar()));

-- -----------------------------------------------------------------------------
-- 2. Permiso de quien aparece en la foto
--    Un trabajo con un menor espera revisión, igual que las historias.
-- -----------------------------------------------------------------------------
alter table public.trabajos
  add column if not exists permiso_imagen text check (permiso_imagen in ('nadie', 'yo', 'adulto', 'menor')),
  add column if not exists estado text not null default 'visible' check (estado in ('visible', 'revision', 'retirado'));
create index if not exists trabajos_en_revision on public.trabajos (creado) where estado = 'revision';
alter table public.red_medios add column if not exists permiso_imagen text check (permiso_imagen in ('nadie', 'yo', 'adulto', 'menor'));
alter table public.red_medios drop constraint if exists red_medios_estado_check;
alter table public.red_medios add constraint red_medios_estado_check check (estado in ('pendiente', 'visible', 'rechazado', 'retirado'));

create or replace function public.trabajo_estado_inicial() returns trigger language plpgsql set search_path = public as $$
begin
  new.estado := case when new.permiso_imagen = 'menor' then 'revision' else 'visible' end;
  if new.permiso_imagen = 'menor' then new.lugar := null; end if;
  return new;
end $$;
revoke execute on function public.trabajo_estado_inicial() from public, anon, authenticated;
drop trigger if exists estado_inicial on public.trabajos;
create trigger estado_inicial before insert on public.trabajos for each row execute function public.trabajo_estado_inicial();

-- Lo que está en revisión o retirado lo ve solo su autor. Las fotos siguen la misma regla.
drop policy if exists red_lectura on public.trabajos;
create policy red_lectura on public.trabajos as restrictive for select to authenticated
  using (autor = auth.uid() or (estado = 'visible' and public.red_visible(autor)));

-- Las menciones avisan cuando el trabajo se puede ver.
drop trigger if exists actividad on public.trabajos;
create trigger actividad after insert on public.trabajos for each row when (new.estado = 'visible') execute function public.red_actividad_auto();
drop trigger if exists actividad_aprobado on public.trabajos;
create trigger actividad_aprobado after update of estado on public.trabajos for each row
  when (old.estado = 'revision' and new.estado = 'visible' and new.permiso_imagen = 'menor') execute function public.red_actividad_auto();

-- -----------------------------------------------------------------------------
-- 3. Ayuda: pedidos y su conversación. También por acá avisa Administración si retiró algo.
-- -----------------------------------------------------------------------------
create table if not exists public.ayuda_pedidos (
  id uuid primary key default gen_random_uuid(),
  perfil uuid references public.perfiles on delete cascade,
  correo text check (length(correo) between 5 and 200),       -- quien escribe sin cuenta
  tema text not null check (tema ~ '^[a-z_]{1,30}$'),
  orden uuid references public.ordenes on delete set null,
  enlace text check (length(enlace) <= 500),
  estado text not null default 'abierto' check (estado in ('abierto', 'respondido', 'cerrado')),
  leido boolean not null default true,                       -- si la persona ya vio la última respuesta
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  check (perfil is not null or correo is not null));
create index if not exists ayuda_pedidos_perfil on public.ayuda_pedidos (perfil, actualizado desc);
create index if not exists ayuda_pedidos_abiertos on public.ayuda_pedidos (creado) where estado = 'abierto';
create unique index if not exists ayuda_devolucion_unica on public.ayuda_pedidos (orden) where tema = 'devolucion' and estado <> 'cerrado';
create table if not exists public.ayuda_mensajes (
  id uuid primary key default gen_random_uuid(),
  pedido uuid not null references public.ayuda_pedidos on delete cascade,
  de_equipo boolean not null default false,
  texto text not null check (length(trim(texto)) between 1 and 2000),
  creado timestamptz not null default now());
create index if not exists ayuda_mensajes_pedido on public.ayuda_mensajes (pedido, creado);
alter table public.ayuda_pedidos enable row level security;
alter table public.ayuda_mensajes enable row level security;
revoke all on public.ayuda_pedidos, public.ayuda_mensajes from public, anon, authenticated;
grant select on public.ayuda_pedidos, public.ayuda_mensajes to authenticated;
grant all on public.ayuda_pedidos, public.ayuda_mensajes to service_role;
drop policy if exists ver on public.ayuda_pedidos;
create policy ver on public.ayuda_pedidos for select to authenticated using (perfil = auth.uid() or public.es_admin());
drop policy if exists ver on public.ayuda_mensajes;
create policy ver on public.ayuda_mensajes for select to authenticated using (exists (select 1 from public.ayuda_pedidos p where p.id = pedido));

-- Avisos de PulsoLook en el celular: no los manda otra persona y no se apagan con las preferencias.
alter table public.avisos_cola alter column actor drop not null;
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
    select d.id, d.endpoint, d.p256dh, d.auth, t.tipo, t.actor, coalesce(p.nombre, 'PulsoLook')::text, t.trabajo, t.texto
    from tomados t join avisos_celulares d on d.persona = t.destino left join perfiles p on p.id = t.actor
    order by t.id;
end $$;
revoke execute on function public.avisos_tomar() from public, anon, authenticated;
grant execute on function public.avisos_tomar() to service_role;

create or replace function public.avisar_pulsolook(p_destino uuid, p_tipo text, p_texto text) returns void
language sql security definer set search_path = public as $$
  insert into avisos_cola (destino, tipo, texto)
  select p_destino, p_tipo, left(p_texto, 140) where exists (select 1 from avisos_celulares where persona = p_destino)
$$;
create or replace function public.avisar_administracion(p_texto text) returns void
language sql security definer set search_path = public as $$
  select avisar_pulsolook(id, 'gestion', p_texto) from perfiles where rol = 'admin' and id is distinct from auth.uid()
$$;
-- Mensaje de PulsoLook a una persona, que puede responder.
create or replace function public.ayuda_escribir(p_perfil uuid, p_tema text, p_texto text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  insert into ayuda_pedidos (perfil, tema, estado, leido) values (p_perfil, p_tema, 'respondido', false) returning id into v;
  insert into ayuda_mensajes (pedido, de_equipo, texto) values (v, true, p_texto);
  perform avisar_pulsolook(p_perfil, 'ayuda', p_texto);
  return v;
end $$;
revoke execute on function public.avisar_pulsolook(uuid, text, text), public.avisar_administracion(text), public.ayuda_escribir(uuid, text, text) from public, anon, authenticated;

create or replace function public.ayuda_pedir(p_tema text, p_texto text, p_orden uuid default null, p_enlace text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if auth.uid() is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  if p_tema = 'moderacion' then raise exception 'Ese tema lo abre solo PulsoLook'; end if;
  perform pg_advisory_xact_lock(hashtext('ayuda' || auth.uid()::text));
  if (select count(*) from ayuda_pedidos where perfil = auth.uid() and tema <> 'moderacion' and creado > now() - interval '1 day') >= 5 then
    raise exception 'Ya hiciste varios pedidos hoy' using errcode = 'PL001';
  end if;
  if p_tema = 'devolucion' and p_orden is null then raise exception 'Falta la compra'; end if;
  if p_orden is not null and not exists (select 1 from ordenes where id = p_orden and comprador_id = auth.uid() and estado = 'pagada') then
    raise exception 'Esa compra no se puede reclamar';
  end if;
  insert into ayuda_pedidos (perfil, tema, orden, enlace) values (auth.uid(), p_tema, p_orden, nullif(trim(p_enlace), '')) returning id into v;
  insert into ayuda_mensajes (pedido, texto) values (v, trim(p_texto));
  perform avisar_administracion(case p_tema when 'devolucion' then 'Pidieron una devolución' else 'Hay un pedido de ayuda nuevo' end);
  return v;
end $$;

-- Sin cuenta: la llama solo el servidor. Los topes frenan el abuso sin guardar la dirección de nadie.
create or replace function public.ayuda_pedir_sin_cuenta(p_correo text, p_tema text, p_texto text, p_enlace text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform pg_advisory_xact_lock(hashtext('ayuda-sin-cuenta'));
  if (select count(*) from ayuda_pedidos where correo = lower(p_correo) and creado > now() - interval '1 day') >= 3
    or (select count(*) from ayuda_pedidos where perfil is null and creado > now() - interval '1 day') >= 200 then
    raise exception 'Ya recibimos varios pedidos' using errcode = 'PL001';
  end if;
  insert into ayuda_pedidos (correo, tema, enlace) values (lower(p_correo), p_tema, nullif(trim(p_enlace), '')) returning id into v;
  insert into ayuda_mensajes (pedido, texto) values (v, trim(p_texto));
  perform avisar_administracion('Hay un pedido de ayuda nuevo');
end $$;

create or replace function public.ayuda_responder(p_pedido uuid, p_texto text, p_cerrar boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare p ayuda_pedidos; v_equipo boolean;
begin
  select * into p from ayuda_pedidos where id = p_pedido for update;
  v_equipo := es_admin() and p.perfil is distinct from auth.uid();
  if p.id is null or auth.uid() is null or not (v_equipo or p.perfil is not distinct from auth.uid()) then raise exception 'Ese pedido no está' using errcode = '42501'; end if;
  if length(trim(coalesce(p_texto, ''))) > 0 then
    if (select count(*) from ayuda_mensajes where pedido = p.id and not de_equipo and creado > now() - interval '1 day') >= 20 and not v_equipo then
      raise exception 'Esperá nuestra respuesta' using errcode = 'PL001';
    end if;
    insert into ayuda_mensajes (pedido, de_equipo, texto) values (p.id, v_equipo, trim(p_texto));
  elsif not p_cerrar then raise exception 'El mensaje está vacío'; end if;
  update ayuda_pedidos set actualizado = now(), leido = not v_equipo,
    estado = case when p_cerrar then 'cerrado' when v_equipo then 'respondido' else 'abierto' end where id = p.id;
  if v_equipo and p.perfil is not null then perform avisar_pulsolook(p.perfil, 'ayuda', coalesce(nullif(trim(p_texto), ''), 'Cerramos tu pedido'));
  elsif not v_equipo and not p_cerrar then perform avisar_administracion('Respondieron un pedido de ayuda'); end if;
end $$;
create or replace function public.ayuda_leer(p_pedido uuid) returns void language sql security definer set search_path = public as $$
  update ayuda_pedidos set leido = true where id = p_pedido and perfil = auth.uid() and not leido
$$;
revoke execute on function public.ayuda_pedir(text, text, uuid, text), public.ayuda_pedir_sin_cuenta(text, text, text, text), public.ayuda_responder(uuid, text, boolean), public.ayuda_leer(uuid) from public, anon, authenticated;
grant execute on function public.ayuda_pedir(text, text, uuid, text), public.ayuda_responder(uuid, text, boolean), public.ayuda_leer(uuid) to authenticated;
grant execute on function public.ayuda_pedir_sin_cuenta(text, text, text, text) to service_role;

-- -----------------------------------------------------------------------------
-- 4. Denuncias
-- -----------------------------------------------------------------------------
-- ruta: {id} es lo denunciado. Sin retiro_columna ni borrar, Administración solo avisa o suspende.
-- pausa_valor: cómo se esconde sola una publicación muy denunciada; visible_valor la vuelve a mostrar.
create table if not exists public.denuncia_tipos (
  tipo text primary key check (tipo ~ '^[a-z_]{1,30}$'),
  nombre text not null,
  tabla text not null,
  col_autor text not null,
  col_texto text,
  retiro_columna text,
  retiro_valor text,
  visible_valor text,
  pausa_valor text,
  borrar boolean not null default false,
  ruta text);
alter table public.denuncia_tipos enable row level security;
revoke all on public.denuncia_tipos from public, anon, authenticated;
grant select on public.denuncia_tipos to authenticated;
grant all on public.denuncia_tipos to service_role;
drop policy if exists leer on public.denuncia_tipos;
create policy leer on public.denuncia_tipos for select to authenticated using (true);
insert into public.denuncia_tipos (tipo, nombre, tabla, col_autor, col_texto, retiro_columna, retiro_valor, visible_valor, pausa_valor, borrar, ruta) values
  ('trabajo', 'un trabajo', 'trabajos', 'autor', 'texto', 'estado', 'retirado', 'visible', 'revision', false, '/trabajo/{id}'),
  ('medio', 'una historia o toma', 'red_medios', 'autor', 'titulo', 'estado', 'retirado', 'visible', 'pendiente', false, null),
  ('comentario', 'un comentario', 'respuestas', 'autor', 'texto', null, null, null, null, true, null),
  ('perfil', 'un perfil', 'perfiles', 'id', 'bio', null, null, null, null, false, '/perfil/{id}'),
  ('mensajes', 'mensajes privados', 'perfiles', 'id', null, null, null, null, null, false, '/perfil/{id}'),
  ('opinion', 'una opinión de un curso', 'resenas', 'perfil_id', 'texto', 'oculta', 'true', 'false', null, false, null),
  ('academia', 'una academia', 'academias', 'propietario_id', 'nombre', null, null, null, null, false, null),
  ('curso', 'un curso', 'cursos', 'instructor_id', 'titulo', null, null, null, null, false, null)
on conflict (tipo) do nothing;

alter table public.red_avisos
  add column if not exists tipo text references public.denuncia_tipos,
  add column if not exists elemento uuid,
  add column if not exists detalle text check (length(detalle) <= 500),
  add column if not exists copia text,
  add column if not exists ruta text,
  add column if not exists resolucion text check (resolucion in ('sin_falta', 'retirado', 'suspendido')),
  add column if not exists nota text,
  add column if not exists resuelto_en timestamptz,
  add column if not exists resuelto_por uuid references public.perfiles on delete set null;
alter table public.red_avisos alter column destino drop not null;
-- Lo que ya estaba denunciado pasa al formato nuevo.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'red_avisos' and column_name = 'trabajo' and is_generated = 'NEVER') then
    update red_avisos set
      tipo = case when trabajo is not null then 'trabajo' when motivo ~ '^Revisar (historia|toma) [0-9a-f-]{36}$' then 'medio' else 'perfil' end,
      elemento = case when trabajo is not null then trabajo when motivo ~ '^Revisar (historia|toma) [0-9a-f-]{36}$' then right(motivo, 36)::uuid else destino end,
      motivo = case when motivo ~ '^Revisar (historia|toma) [0-9a-f-]{36}$' then 'Otro' else motivo end,
      ruta = case when trabajo is not null then '/trabajo/' || trabajo when motivo ~ '^Revisar' then null else '/perfil/' || destino end
    where tipo is null;
    drop policy if exists reportar on red_avisos;
    drop policy if exists resolver on red_avisos;
    alter table red_avisos drop column trabajo;
  end if;
end $$;
-- Se calcula sola: la usan los desafíos (0033).
alter table public.red_avisos add column if not exists trabajo uuid generated always as (case when tipo = 'trabajo' then elemento end) stored;
alter table public.red_avisos alter column tipo set not null, alter column elemento set not null;
revoke all on public.red_avisos from authenticated;
grant select on public.red_avisos to authenticated;
grant all on public.red_avisos to service_role;
create unique index if not exists red_avisos_abierta on public.red_avisos (actor, tipo, elemento) where not resuelto;
create index if not exists red_avisos_elemento on public.red_avisos (tipo, elemento);
create index if not exists red_avisos_destino on public.red_avisos (destino);

create or replace function public.denunciar(p_tipo text, p_id uuid, p_motivo text, p_detalle text default null) returns void
language plpgsql security definer set search_path = public as $$
declare t denuncia_tipos; v_autor uuid; v_copia text; v_ruta text; v_existe boolean;
begin
  if auth.uid() is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  select * into t from denuncia_tipos where tipo = p_tipo;
  if t.tipo is null then raise exception 'Eso no se puede denunciar'; end if;
  execute format('select true, x.%I, %s from public.%I x where x.id = $1', t.col_autor, case when t.col_texto is null then 'null::text' else format('x.%I::text', t.col_texto) end, t.tabla)
    into v_existe, v_autor, v_copia using p_id;
  if v_existe is null then raise exception 'Eso ya no está'; end if;
  if v_autor = auth.uid() then raise exception 'Es tuyo'; end if;
  perform pg_advisory_xact_lock(hashtext('denuncia' || auth.uid()::text));
  if (select count(*) from red_avisos where actor = auth.uid() and creado > now() - interval '1 day') >= 20 then
    raise exception 'Llegaste al límite de denuncias por hoy' using errcode = 'PL001';
  end if;

  -- Quien denuncia mensajes comparte los últimos 10 de esa conversación: sin eso no hay qué revisar.
  if p_tipo = 'mensajes' then
    select string_agg(case when m.emisor = p_id then 'Denunciado: ' else 'Denunciante: ' end || coalesce(nullif(m.texto, ''), '(sin texto)'), e'\n' order by m.creado) into v_copia
      from (select emisor, texto, creado from red_mensajes where (emisor = p_id and receptor = auth.uid()) or (emisor = auth.uid() and receptor = p_id) order by creado desc limit 10) m;
  end if;
  v_ruta := case p_tipo
    when 'comentario' then (select '/trabajo/' || trabajo from respuestas where id = p_id)
    when 'medio' then (select '/historias?tipo=' || tipo || '#medio-' || id from red_medios where id = p_id)
    when 'academia' then (select '/a/' || slug from academias where id = p_id)
    when 'curso' then (select '/a/' || a.slug || '/' || c.slug from cursos c join academias a on a.id = c.academia_id where c.id = p_id)
    when 'opinion' then (select '/a/' || a.slug || '/' || c.slug || '#opiniones' from resenas r join cursos c on c.id = r.curso_id join academias a on a.id = c.academia_id where r.id = p_id)
    else replace(t.ruta, '{id}', p_id::text) end;
  insert into red_avisos (actor, destino, tipo, elemento, motivo, detalle, copia, ruta)
  values (auth.uid(), v_autor, p_tipo, p_id, p_motivo, nullif(trim(p_detalle), ''), left(v_copia, 6000), v_ruta)
  on conflict do nothing;
  if not found then return; end if;

  -- Se esconde hasta que la revisen: una sola denuncia si puede haber un menor, o tres personas distintas.
  -- Si Administración ya la miró y estaba bien, no se vuelve a esconder sola.
  if t.pausa_valor is not null
    and (p_motivo = 'menor' or (select count(distinct actor) from red_avisos where tipo = p_tipo and elemento = p_id and not resuelto) >= 3)
    and not exists (select 1 from red_avisos where tipo = p_tipo and elemento = p_id and resolucion = 'sin_falta')
    and not exists (select 1 from perfiles where id = v_autor and rol = 'admin')
    and not exists (select 1 from contenido_config where autor = v_autor) then
    execute format('update public.%I set %I = %L where id = $1 and %I = %L', t.tabla, t.retiro_columna, t.pausa_valor, t.retiro_columna, t.visible_valor) using p_id;
  end if;
  perform avisar_administracion('Denunciaron ' || t.nombre);
end $$;

-- Resuelve juntas todas las denuncias abiertas de lo mismo.
create or replace function public.resolver_denuncia(p_id uuid, p_retirar boolean, p_dias int default 0, p_nota text default null) returns void
language plpgsql security definer set search_path = public as $$
declare a red_avisos; t denuncia_tipos; v_nota text := nullif(left(trim(p_nota), 400), ''); v_quien uuid; v_resolucion text; v_retirado boolean := false;
begin
  if not es_admin() then raise exception 'Solo administradores' using errcode = '42501'; end if;
  select * into a from red_avisos where id = p_id;
  if a.id is null or a.resuelto then raise exception 'Esa denuncia ya está resuelta'; end if;
  select * into t from denuncia_tipos where tipo = a.tipo;
  if p_dias > 0 and (a.destino is null or exists (select 1 from perfiles where id = a.destino and rol = 'admin')) then raise exception 'Esa cuenta no se puede suspender'; end if;

  if p_retirar and t.borrar then
    execute format('delete from public.%I where id = $1', t.tabla) using a.elemento;
    v_retirado := true;
  elsif p_retirar and t.retiro_columna is not null then
    execute format('update public.%I set %I = %L where id = $1', t.tabla, t.retiro_columna, t.retiro_valor) using a.elemento;
    v_retirado := true;
  elsif p_retirar then raise exception 'Esto no se retira desde acá';
  elsif t.pausa_valor is not null and not (p_dias > 0) then
    execute format('update public.%I set %I = %L where id = $1 and %I = %L%s', t.tabla, t.retiro_columna, t.visible_valor, t.retiro_columna, t.pausa_valor,
      -- Una historia que nunca se aprobó sigue esperando su revisión.
      case when a.tipo = 'medio' then ' and visible_desde is not null' else '' end) using a.elemento;
  end if;
  if p_dias > 0 then
    insert into suspensiones (perfil, hasta, motivo) values (a.destino, now() + make_interval(days => least(p_dias, 36500)), coalesce(v_nota, 'No respetar las reglas de la comunidad'))
    on conflict (perfil) do update set hasta = greatest(suspensiones.hasta, excluded.hasta), motivo = excluded.motivo, creado = now();
  end if;

  v_resolucion := case when p_dias > 0 then 'suspendido' when v_retirado then 'retirado' else 'sin_falta' end;
  for v_quien in update red_avisos set resuelto = true, resolucion = v_resolucion, nota = v_nota, resuelto_en = now(), resuelto_por = auth.uid()
    where tipo = a.tipo and elemento = a.elemento and not resuelto returning actor loop
    perform avisar_pulsolook(v_quien, 'ayuda', 'Revisamos tu denuncia. Gracias por avisarnos.');
  end loop;
  -- A quien publicó se le dice qué pasó, nunca quién denunció, y puede responder.
  if a.destino is not null and v_resolucion <> 'sin_falta' then
    perform ayuda_escribir(a.destino, 'moderacion', concat_ws(e'\n\n',
      case when v_retirado then 'Retiramos ' || t.nombre || ' que publicaste porque no respeta las reglas de la comunidad.' end,
      case when p_dias > 3650 then 'Tu cuenta ya no puede publicar, comentar ni enviar mensajes. Tus cursos y tus compras siguen disponibles.'
           when p_dias > 0 then 'Durante ' || p_dias || ' días tu cuenta no puede publicar, comentar ni enviar mensajes. Tus cursos y tus compras siguen disponibles.' end,
      case when a.copia is not null and a.tipo not in ('mensajes', 'perfil') then 'Decía: "' || left(a.copia, 300) || '"' end,
      v_nota, 'Si creés que es un error, respondé acá y lo volvemos a mirar.'));
  end if;
end $$;

create or replace function public.levantar_suspension(p_perfil uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo administradores' using errcode = '42501'; end if;
  delete from suspensiones where perfil = p_perfil;
  if found then perform ayuda_escribir(p_perfil, 'moderacion', 'Tu cuenta ya puede volver a publicar, comentar y enviar mensajes.'); end if;
end $$;

-- Trabajos con menores que esperan el visto bueno.
create or replace function public.revisar_trabajo(p_id uuid, p_aprobar boolean, p_nota text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_autor uuid;
begin
  if not es_admin() then raise exception 'Solo administradores' using errcode = '42501'; end if;
  update trabajos set estado = case when p_aprobar then 'visible' else 'retirado' end where id = p_id and estado = 'revision' returning autor into v_autor;
  if v_autor is null then raise exception 'Ese trabajo ya se revisó'; end if;
  if p_aprobar then perform avisar_pulsolook(v_autor, 'ayuda', 'Tu trabajo ya se ve en la comunidad.');
  else perform ayuda_escribir(v_autor, 'moderacion', concat_ws(e'\n\n', 'No publicamos tu trabajo porque en la foto aparece una persona menor de edad y no pudimos confirmar que esté bien mostrarla.', nullif(left(trim(p_nota), 400), ''), 'Si tenés la autorización de su madre, padre o tutor, respondé acá y lo volvemos a mirar.')); end if;
end $$;

-- Cuántos esperan, sin los que ya figuran entre las denuncias.
create or replace function public.trabajos_por_revisar() returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from trabajos t where es_admin() and t.estado = 'revision'
    and not exists (select 1 from red_avisos a where a.tipo = 'trabajo' and a.elemento = t.id and not a.resuelto)
$$;

create or replace function public.mis_denuncias() returns table (id uuid, nombre text, motivo text, creado timestamptz, resuelto boolean, resolucion text)
language sql stable security definer set search_path = public as $$
  select a.id, t.nombre, a.motivo, a.creado, a.resuelto, a.resolucion from red_avisos a join denuncia_tipos t on t.tipo = a.tipo
   where a.actor = auth.uid() order by a.creado desc limit 50
$$;
revoke execute on function public.denunciar(text, uuid, text, text), public.resolver_denuncia(uuid, boolean, int, text), public.levantar_suspension(uuid), public.revisar_trabajo(uuid, boolean, text), public.trabajos_por_revisar(), public.mis_denuncias() from public, anon;
grant execute on function public.denunciar(text, uuid, text, text), public.resolver_denuncia(uuid, boolean, int, text), public.levantar_suspension(uuid), public.revisar_trabajo(uuid, boolean, text), public.trabajos_por_revisar(), public.mis_denuncias() to authenticated;

notify pgrst, 'reload schema';
