-- Reserva de turnos: agenda de un perfil o de una academia, servicios, horarios y turnos. No cobra nada.
-- Todo se escribe con funciones; las tablas solo se leen.

-- 1. Agenda: una por perfil y una por academia.
create table public.turnos_agendas (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid unique references public.perfiles on delete cascade,
  academia_id uuid unique references public.academias on delete cascade,
  activa boolean not null default false,
  confirma_sola boolean not null default true,
  puestos smallint not null default 1 check (puestos between 1 and 20),          -- personas que atienden a la vez
  paso_min smallint not null default 30 check (paso_min in (15, 20, 30, 45, 60)),
  anticipacion_horas smallint not null default 2 check (anticipacion_horas between 0 and 168),
  dias_adelante smallint not null default 30 check (dias_adelante between 1 and 90),
  zona text not null default 'America/Montevideo',
  aclaracion text check (length(aclaracion) <= 500),
  creado timestamptz not null default now(),
  check (num_nonnulls(perfil_id, academia_id) = 1));

create table public.turnos_horarios (
  agenda_id uuid not null references public.turnos_agendas on delete cascade,
  dia smallint not null check (dia between 1 and 7),   -- 1 = lunes
  desde time not null,
  hasta time not null,
  primary key (agenda_id, dia, desde),
  check (desde < hasta));

create table public.turnos_cerrados (
  agenda_id uuid not null references public.turnos_agendas on delete cascade,
  desde date not null,
  hasta date not null,
  primary key (agenda_id, desde),
  check (hasta >= desde and hasta - desde <= 366));

create table public.turnos_servicios (
  id uuid primary key default gen_random_uuid(),
  agenda_id uuid not null references public.turnos_agendas on delete cascade,
  nombre text not null check (length(trim(nombre)) between 2 and 80),
  duracion_min smallint not null check (duracion_min between 5 and 600),
  precio_centavos bigint check (precio_centavos > 0),  -- null: a consultar
  moneda text not null default 'UYU' check (moneda ~ '^[A-Z]{3}$'),
  orden smallint not null default 0,
  activo boolean not null default true);
create index on public.turnos_servicios (agenda_id);

-- 2. Turnos. Guardan una copia del servicio: cambiarlo después no toca lo ya reservado.
create table public.turnos (
  id uuid primary key default gen_random_uuid(),
  agenda_id uuid not null references public.turnos_agendas on delete cascade,
  servicio_id uuid references public.turnos_servicios on delete set null,
  cliente uuid references public.perfiles on delete cascade,
  cliente_nombre text check (length(trim(cliente_nombre)) between 1 and 80),  -- anotado a mano, sin cuenta
  servicio text not null,
  precio_centavos bigint,
  moneda text not null,
  inicia timestamptz not null,
  termina timestamptz not null,
  estado text not null default 'confirmado' check (estado in ('pendiente', 'confirmado', 'cancelado')),
  nota text check (length(nota) <= 300),
  motivo text check (length(motivo) <= 300),
  cancelado_por uuid references public.perfiles on delete set null,
  recordado timestamptz,
  creado timestamptz not null default now(),
  check (termina > inicia),
  check (num_nonnulls(cliente, cliente_nombre) = 1));
create index on public.turnos (agenda_id, inicia);
create index on public.turnos (cliente, inicia);
create index turnos_por_recordar on public.turnos (inicia) where recordado is null and estado = 'confirmado';

-- 3. Permisos.
-- Quien cambia servicios y horarios: la persona dueña del perfil o la propietaria de la academia.
create or replace function public.turnos_dirige(p_agenda uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turnos_agendas a where a.id = p_agenda and (a.perfil_id = auth.uid()
    or exists (select 1 from academias c where c.id = a.academia_id and c.propietario_id = auth.uid())))
$$;
-- Quien ve y atiende los turnos: también el equipo de la academia.
create or replace function public.turnos_atiende(p_agenda uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turnos_agendas a where a.id = p_agenda and (a.perfil_id = auth.uid() or es_miembro_academia(a.academia_id)))
$$;
-- Quien puede abrirla para reservar. La de una persona pide cuenta, igual que su perfil. Un bloqueo la esconde de los dos lados.
create or replace function public.turnos_abierta(p_agenda uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from turnos_agendas a left join academias c on c.id = a.academia_id
    where a.id = p_agenda and a.activa
      and (auth.uid() is not null or a.academia_id is not null)
      and (c.id is null or c.estado = 'activa')
      and not exists (select 1 from red_bloqueos b where (b.actor = auth.uid() and b.destino = coalesce(a.perfil_id, c.propietario_id))
        or (b.destino = auth.uid() and b.actor = coalesce(a.perfil_id, c.propietario_id))))
$$;
create or replace function public.turnos_ve(p_agenda uuid) returns boolean language sql stable security definer set search_path = public as $$
  select turnos_abierta(p_agenda) or turnos_atiende(p_agenda)
    or exists (select 1 from turnos where agenda_id = p_agenda and cliente = auth.uid())
$$;

alter table public.turnos_agendas enable row level security;
alter table public.turnos_horarios enable row level security;
alter table public.turnos_cerrados enable row level security;
alter table public.turnos_servicios enable row level security;
alter table public.turnos enable row level security;
revoke all on public.turnos_agendas, public.turnos_horarios, public.turnos_cerrados, public.turnos_servicios, public.turnos from public, anon, authenticated;
grant select on public.turnos_agendas, public.turnos_horarios, public.turnos_cerrados, public.turnos_servicios to anon, authenticated;
grant select on public.turnos to authenticated;
grant all on public.turnos_agendas, public.turnos_horarios, public.turnos_cerrados, public.turnos_servicios, public.turnos to service_role;
create policy ver on public.turnos_agendas for select using (public.turnos_ve(id));
create policy ver on public.turnos_horarios for select using (public.turnos_ve(agenda_id));
create policy ver on public.turnos_cerrados for select using (public.turnos_ve(agenda_id));
create policy ver on public.turnos_servicios for select using (public.turnos_ve(agenda_id));
create policy ver on public.turnos for select to authenticated using (cliente = auth.uid() or public.turnos_atiende(agenda_id));

-- 4. Guardar la agenda completa de una sola vez. Los servicios que no vienen se dan de baja sin tocar los turnos.
create or replace function public.turnos_guardar(p_academia uuid, p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  if auth.uid() is null or (p_academia is not null and not exists (select 1 from academias where id = p_academia and propietario_id = auth.uid())) then
    raise exception 'No podés cambiar esta agenda' using errcode = '42501';
  end if;
  if jsonb_array_length(p->'servicios') > 40 or jsonb_array_length(p->'horarios') > 28 or jsonb_array_length(p->'cerrados') > 40 then
    raise exception 'Son demasiados datos' using errcode = 'TU001';
  end if;
  if not exists (select 1 from pg_timezone_names where name = p->>'zona') then raise exception 'Elegí la zona horaria' using errcode = 'TU001'; end if;
  if p_academia is null then insert into turnos_agendas (perfil_id) values (auth.uid()) on conflict (perfil_id) do nothing;
  else insert into turnos_agendas (academia_id) values (p_academia) on conflict (academia_id) do nothing; end if;
  select id into a from turnos_agendas where case when p_academia is null then perfil_id = auth.uid() else academia_id = p_academia end for update;
  update turnos_agendas set activa = (p->>'activa')::boolean, confirma_sola = (p->>'confirma_sola')::boolean, puestos = (p->>'puestos')::smallint,
    paso_min = (p->>'paso_min')::smallint, anticipacion_horas = (p->>'anticipacion_horas')::smallint, dias_adelante = (p->>'dias_adelante')::smallint,
    zona = p->>'zona', aclaracion = nullif(trim(p->>'aclaracion'), '') where id = a;
  delete from turnos_horarios where agenda_id = a;
  insert into turnos_horarios select a, h.dia, h.desde, h.hasta from jsonb_to_recordset(p->'horarios') h(dia smallint, desde time, hasta time);
  delete from turnos_cerrados where agenda_id = a;
  insert into turnos_cerrados select a, c.desde, c.hasta from jsonb_to_recordset(p->'cerrados') c(desde date, hasta date);
  update turnos_servicios set activo = false where agenda_id = a;
  update turnos_servicios s set nombre = trim(n.nombre), duracion_min = n.duracion_min, precio_centavos = n.precio_centavos, moneda = n.moneda, orden = n.orden, activo = true
    from jsonb_to_recordset(p->'servicios') n(id uuid, nombre text, duracion_min smallint, precio_centavos bigint, moneda text, orden smallint)
    where s.id = n.id and s.agenda_id = a;
  insert into turnos_servicios (agenda_id, nombre, duracion_min, precio_centavos, moneda, orden)
    select a, trim(n.nombre), n.duracion_min, n.precio_centavos, n.moneda, n.orden
    from jsonb_to_recordset(p->'servicios') n(id uuid, nombre text, duracion_min smallint, precio_centavos bigint, moneda text, orden smallint) where n.id is null;
  return a;
end $$;

-- 5. Horas libres.
-- Ratos que otra parte de PulsoLook reserva en la misma agenda (por ejemplo, una mentoría). Con vence_en se guarda el lugar
-- mientras se paga: vencido, deja de contar. Se escribe con agenda_apartar y agenda_soltar, desde otras funciones de la base.
create table public.agenda_apartados (
  agenda_id uuid not null references public.turnos_agendas on delete cascade,
  origen text not null check (origen ~ '^[a-z_]{1,30}$'),
  origen_id uuid not null,
  inicia timestamptz not null,
  termina timestamptz not null check (termina > inicia),
  vence_en timestamptz,
  primary key (origen, origen_id));
create index on public.agenda_apartados (agenda_id, inicia);
alter table public.agenda_apartados enable row level security;
revoke all on public.agenda_apartados from public, anon, authenticated;
grant all on public.agenda_apartados to service_role;

-- El momento más cargado de un rato: cuántas cosas hay a la vez.
create or replace function public.agenda_ocupados(p_agenda uuid, p_desde timestamptz, p_hasta timestamptz) returns bigint language sql stable security definer set search_path = public as $$
  with cerca as (
    select inicia, termina from turnos
      where agenda_id = p_agenda and estado <> 'cancelado' and inicia < p_hasta and termina > p_desde and inicia > p_desde - interval '12 hours'
    union all
    select inicia, termina from agenda_apartados
      where agenda_id = p_agenda and inicia < p_hasta and termina > p_desde and (vence_en is null or vence_en > now()))
  select coalesce(max((select count(*) from cerca c where c.inicia <= m.x and c.termina > m.x)), 0)
  from (select p_desde x union select inicia from cerca where inicia > p_desde) m
$$;
-- Inicios libres para algo que dura p_minutos. No mira si la agenda recibe turnos ni quién pregunta: eso lo decide quien la llama.
create or replace function public.agenda_libres(p_agenda uuid, p_minutos integer, p_desde date default null, p_hasta date default null) returns timestamptz[]
language sql stable security definer set search_path = public as $$
  with a as (
    select *, (now() at time zone zona)::date hoy from turnos_agendas where id = p_agenda and p_minutos between 5 and 600
  ), dias as (
    select a.*, a.hoy + i fecha from a, generate_series(0, a.dias_adelante) i
    where a.hoy + i between coalesce(p_desde, a.hoy) and coalesce(p_hasta, a.hoy + 90)
  ), horas as (
    select distinct d.puestos, d.anticipacion_horas, (d.fecha + h.desde + n * make_interval(mins => d.paso_min)) at time zone d.zona ini
    from dias d join turnos_horarios h on h.agenda_id = d.id and h.dia = extract(isodow from d.fecha),
      generate_series(0, floor((extract(epoch from h.hasta - h.desde) / 60 - p_minutos) / d.paso_min)::int) n
    where not exists (select 1 from turnos_cerrados c where c.agenda_id = d.id and d.fecha between c.desde and c.hasta)
  )
  select coalesce(array_agg(ini order by ini), '{}') from horas
  where ini >= now() + make_interval(hours => anticipacion_horas)
    and agenda_ocupados(p_agenda, ini, ini + make_interval(mins => p_minutos)) < puestos
$$;
create or replace function public.turnos_libres(p_servicio uuid, p_desde date default null, p_hasta date default null) returns timestamptz[]
language sql stable security definer set search_path = public as $$
  select coalesce((select agenda_libres(agenda_id, duracion_min, p_desde, p_hasta) from turnos_servicios
    where id = p_servicio and activo and turnos_abierta(agenda_id)), '{}')
$$;
-- Todo lo que ocupa una agenda pasa por esta misma traba, de a uno por vez.
create or replace function public.agenda_trabar(p_agenda uuid) returns void language sql security definer set search_path = public as $$
  select pg_advisory_xact_lock(hashtext('turnos-agenda' || p_agenda::text))
$$;
-- Aparta un rato de los que ofrece agenda_libres. Repetirla con el mismo origen lo mueve o cambia su vencimiento. Falso: ya no está libre.
create or replace function public.agenda_apartar(p_agenda uuid, p_inicia timestamptz, p_minutos integer, p_origen text, p_origen_id uuid, p_vence timestamptz default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare fecha date;
begin
  perform agenda_trabar(p_agenda);
  -- Ya era suyo y no venció: solo cambia el vencimiento.
  update agenda_apartados set vence_en = p_vence where origen = p_origen and origen_id = p_origen_id and agenda_id = p_agenda and inicia = p_inicia
    and termina = p_inicia + make_interval(mins => p_minutos) and (vence_en is null or vence_en > now());
  if found then return true; end if;
  select (p_inicia at time zone zona)::date into fecha from turnos_agendas where id = p_agenda;
  if fecha is null or not p_inicia = any (agenda_libres(p_agenda, p_minutos, fecha, fecha)) then return false; end if;
  delete from agenda_apartados where agenda_id = p_agenda and vence_en < now();
  insert into agenda_apartados (agenda_id, origen, origen_id, inicia, termina, vence_en)
    values (p_agenda, p_origen, p_origen_id, p_inicia, p_inicia + make_interval(mins => p_minutos), p_vence)
    on conflict (origen, origen_id) do update set agenda_id = excluded.agenda_id, inicia = excluded.inicia, termina = excluded.termina, vence_en = excluded.vence_en;
  return true;
end $$;
create or replace function public.agenda_soltar(p_origen text, p_origen_id uuid) returns void language sql security definer set search_path = public as $$
  delete from agenda_apartados where origen = p_origen and origen_id = p_origen_id
$$;

-- 6. Avisos: quedan en Actividad y, si la persona los activó, salen al celular. Tienen su propio grupo.
alter table public.red_actividad drop constraint if exists red_actividad_tipo_check;
alter table public.red_actividad add constraint red_actividad_tipo_check check (tipo ~ '^[a-z_]{1,30}$');
alter table public.red_actividad add column if not exists turno uuid references public.turnos on delete cascade;
alter table public.avisos_preferencias add column if not exists turnos boolean not null default true;
-- Los de turnos se encolan acá abajo, con su texto.
drop trigger if exists celular on public.red_actividad;
create trigger celular after insert on public.red_actividad for each row when (new.turno is null) execute function public.avisos_auto();

create or replace function public.turnos_avisar(t public.turnos, p_destino uuid, p_actor uuid, p_tipo text) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_destino is null or p_actor is null or p_destino = p_actor then return; end if;
  insert into red_actividad (destino, actor, tipo, turno) values (p_destino, p_actor, p_tipo, t.id);
  insert into avisos_cola (destino, actor, tipo, texto)
  select p_destino, p_actor, p_tipo, t.servicio || ', ' || to_char(t.inicia at time zone (select zona from turnos_agendas where id = t.agenda_id), 'DD/MM "a las" HH24:MI')
  where exists (select 1 from avisos_celulares where persona = p_destino)
    and coalesce((select turnos from avisos_preferencias where persona = p_destino), true);
end $$;
-- A quién se le avisa de cada agenda: la persona, o quien es propietaria de la academia.
create or replace function public.turnos_responsable(p_agenda uuid) returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(a.perfil_id, c.propietario_id) from turnos_agendas a left join academias c on c.id = a.academia_id where a.id = p_agenda
$$;

-- 7. Reservar, anotar a mano, confirmar y cancelar.
create or replace function public.turno_reservar(p_servicio uuid, p_inicia timestamptz, p_nota text default null) returns uuid language plpgsql security definer set search_path = public as $$
declare yo uuid := auth.uid(); s turnos_servicios; a turnos_agendas; t turnos; fecha date; fin timestamptz; participa boolean := true;
begin
  if yo is null then raise exception 'Ingresá para reservar' using errcode = '42501'; end if;
  -- Cuentas suspendidas, si la función de cuidado ya existe.
  if to_regprocedure('public.puede_participar()') is not null then execute 'select public.puede_participar()' into participa; end if;
  if not participa then raise exception 'Tu cuenta no puede reservar en este momento' using errcode = 'TU001'; end if;
  select * into s from turnos_servicios where id = p_servicio and activo;
  if s.id is null or not turnos_abierta(s.agenda_id) then raise exception 'Este servicio ya no se puede reservar' using errcode = 'TU001'; end if;
  if turnos_atiende(s.agenda_id) then raise exception 'Es tu propia agenda: usá Anotar un turno' using errcode = 'TU001'; end if;
  -- De a una reserva por persona y por agenda: dos personas no pueden quedarse con la misma hora.
  perform pg_advisory_xact_lock(hashtext('turnos-persona' || yo::text));
  perform agenda_trabar(s.agenda_id);
  select * into a from turnos_agendas where id = s.agenda_id;
  fecha := (p_inicia at time zone a.zona)::date;
  fin := p_inicia + make_interval(mins => s.duracion_min);
  if p_inicia is null or not p_inicia = any (turnos_libres(s.id, fecha, fecha)) then raise exception 'Esa hora ya no está libre. Elegí otra' using errcode = 'TU001'; end if;
  if (select count(*) from turnos where cliente = yo and agenda_id = a.id and estado <> 'cancelado' and inicia > now()) >= 3 then
    raise exception 'Ya tenés 3 turnos reservados acá' using errcode = 'TU001'; end if;
  if (select count(*) from turnos where cliente = yo and estado <> 'cancelado' and inicia > now()) >= 10 then
    raise exception 'Ya tenés 10 turnos reservados' using errcode = 'TU001'; end if;
  if exists (select 1 from turnos where cliente = yo and estado <> 'cancelado' and inicia < fin and termina > p_inicia) then
    raise exception 'Ya tenés otro turno a esa hora' using errcode = 'TU001'; end if;
  insert into turnos (agenda_id, servicio_id, cliente, servicio, precio_centavos, moneda, inicia, termina, estado, nota)
    values (a.id, s.id, yo, s.nombre, s.precio_centavos, s.moneda, p_inicia, fin, case when a.confirma_sola then 'confirmado' else 'pendiente' end, left(nullif(trim(p_nota), ''), 300))
    returning * into t;
  perform turnos_avisar(t, turnos_responsable(a.id), yo, case when a.confirma_sola then 'turno_nuevo' else 'turno_pedido' end);
  return t.id;
end $$;

-- Un turno tomado por teléfono o en el local. Puede ir fuera del horario, pero no encima de otro.
create or replace function public.turno_anotar(p_servicio uuid, p_fecha_hora timestamp, p_nombre text, p_nota text default null) returns uuid language plpgsql security definer set search_path = public as $$
declare s turnos_servicios; a turnos_agendas; ini timestamptz; fin timestamptz; nuevo uuid;
begin
  select * into s from turnos_servicios where id = p_servicio and activo;
  if s.id is null or not turnos_atiende(s.agenda_id) then raise exception 'No podés anotar en esta agenda' using errcode = '42501'; end if;
  if coalesce(trim(p_nombre), '') = '' then raise exception 'Escribí el nombre' using errcode = 'TU001'; end if;
  perform agenda_trabar(s.agenda_id);
  select * into a from turnos_agendas where id = s.agenda_id;
  ini := p_fecha_hora at time zone a.zona;
  fin := ini + make_interval(mins => s.duracion_min);
  if ini is null or ini < now() - interval '1 day' or ini > now() + interval '1 year' then raise exception 'Revisá el día y la hora' using errcode = 'TU001'; end if;
  if agenda_ocupados(a.id, ini, fin) >= a.puestos then raise exception 'A esa hora ya hay otro turno' using errcode = 'TU001'; end if;
  insert into turnos (agenda_id, servicio_id, cliente_nombre, servicio, precio_centavos, moneda, inicia, termina, nota)
    values (a.id, s.id, left(trim(p_nombre), 80), s.nombre, s.precio_centavos, s.moneda, ini, fin, left(nullif(trim(p_nota), ''), 300)) returning id into nuevo;
  return nuevo;
end $$;

create or replace function public.turno_confirmar(p_turno uuid) returns void language plpgsql security definer set search_path = public as $$
declare t turnos;
begin
  update turnos set estado = 'confirmado' where id = p_turno and estado = 'pendiente' and inicia > now() and turnos_atiende(agenda_id) returning * into t;
  if t.id is null then raise exception 'Este turno ya no se puede confirmar' using errcode = 'TU001'; end if;
  perform turnos_avisar(t, t.cliente, auth.uid(), 'turno_confirmado');
end $$;

create or replace function public.turno_cancelar(p_turno uuid, p_motivo text default null) returns void language plpgsql security definer set search_path = public as $$
declare t turnos; yo uuid := auth.uid();
begin
  update turnos set estado = 'cancelado', cancelado_por = yo, motivo = left(nullif(trim(p_motivo), ''), 300)
    where id = p_turno and estado <> 'cancelado' and inicia > now() and (cliente = yo or turnos_atiende(agenda_id)) returning * into t;
  if t.id is null then raise exception 'Este turno ya no se puede cancelar' using errcode = 'TU001'; end if;
  if t.cliente = yo then perform turnos_avisar(t, turnos_responsable(t.agenda_id), yo, 'turno_liberado');
  else perform turnos_avisar(t, t.cliente, yo, 'turno_cancelado'); end if;
end $$;

-- Al bloquear a alguien se cancelan los turnos que quedaban entre los dos.
create or replace function public.turnos_por_bloqueo() returns trigger language plpgsql security definer set search_path = public as $$
declare t turnos;
begin
  for t in update turnos set estado = 'cancelado', cancelado_por = new.actor where estado <> 'cancelado' and inicia > now()
      and ((cliente = new.destino and turnos_responsable(agenda_id) = new.actor) or (cliente = new.actor and turnos_responsable(agenda_id) = new.destino)) returning * loop
    if t.cliente = new.actor then perform turnos_avisar(t, new.destino, new.actor, 'turno_liberado');
    else perform turnos_avisar(t, new.destino, new.actor, 'turno_cancelado'); end if;
  end loop;
  return null;
end $$;
drop trigger if exists turnos on public.red_bloqueos;
create trigger turnos after insert on public.red_bloqueos for each row execute function public.turnos_por_bloqueo();

-- 8. Recordatorio del día anterior. Lo pide el servidor cada 5 minutos. Quien reservó hace poco no lo necesita.
create or replace function public.turnos_recordar() returns integer language plpgsql security definer set search_path = public as $$
declare t turnos; n integer := 0;
begin
  for t in update turnos set recordado = now() where recordado is null and estado = 'confirmado' and cliente is not null
      and inicia between now() + interval '1 hour' and now() + interval '24 hours' and creado < inicia - interval '26 hours' returning * loop
    perform turnos_avisar(t, t.cliente, turnos_responsable(t.agenda_id), 'turno_recordatorio');
    n := n + 1;
  end loop;
  return n;
end $$;

revoke execute on function public.turnos_dirige(uuid), public.turnos_atiende(uuid), public.turnos_abierta(uuid), public.turnos_ve(uuid), public.turnos_guardar(uuid, jsonb),
  public.agenda_ocupados(uuid, timestamptz, timestamptz), public.agenda_libres(uuid, integer, date, date), public.agenda_trabar(uuid),
  public.agenda_apartar(uuid, timestamptz, integer, text, uuid, timestamptz), public.agenda_soltar(text, uuid), public.turnos_libres(uuid, date, date), public.turnos_avisar(public.turnos, uuid, uuid, text), public.turnos_responsable(uuid),
  public.turno_reservar(uuid, timestamptz, text), public.turno_anotar(uuid, timestamp, text, text), public.turno_confirmar(uuid), public.turno_cancelar(uuid, text),
  public.turnos_por_bloqueo(), public.turnos_recordar() from public, anon, authenticated;
grant execute on function public.turnos_abierta(uuid), public.turnos_ve(uuid), public.turnos_libres(uuid, date, date) to anon, authenticated;
grant execute on function public.turnos_dirige(uuid), public.turnos_atiende(uuid), public.turnos_guardar(uuid, jsonb), public.turno_reservar(uuid, timestamptz, text),
  public.turno_anotar(uuid, timestamp, text, text), public.turno_confirmar(uuid), public.turno_cancelar(uuid, text) to authenticated;
grant execute on function public.turnos_recordar() to service_role;

notify pgrst, 'reload schema';
