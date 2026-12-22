-- =============================================================================
-- 0033 · Desafío de la semana
--   Administración propone una consigna, la gente presenta un trabajo y vota. Sirve para un rubro o para todos.
--   Los votos los escribe solo la base: hasta 3 por persona, en trabajos distintos, nunca en el propio,
--   y con una cuenta de al menos un día. Mientras se vota nadie ve los números, salvo administración.
--   Al terminar se cierra solo. Si los votos dudosos cambiarían al ganador, o si hay una denuncia
--   sin resolver sobre su trabajo, espera a que lo mire administración.
--   Se puede ejecutar más de una vez.
-- =============================================================================

create table if not exists public.desafios (
  id                uuid primary key default gen_random_uuid(),
  titulo            text not null check (length(trim(titulo)) between 3 and 80),
  consigna          text not null check (length(trim(consigna)) between 10 and 600),
  rubro_id          uuid references public.rubros on delete restrict,      -- null = todos los rubros
  empieza_en        timestamptz not null,
  cierra_envios_en  timestamptz not null,
  termina_en        timestamptz not null,
  estado            text not null default 'programado' check (estado in ('programado', 'finalizado', 'cancelado')),
  finalizado_en     timestamptz,
  creado_en         timestamptz not null default now(),
  check (empieza_en < cierra_envios_en and cierra_envios_en <= termina_en)
);
create index if not exists desafios_fechas on public.desafios (estado, termina_en desc);

create table if not exists public.desafio_participaciones (
  trabajo       uuid primary key references public.trabajos on delete cascade,
  desafio       uuid not null references public.desafios on delete cascade,
  autor         uuid not null references public.perfiles on delete cascade,
  creado        timestamptz not null default now(),
  descalificada boolean not null default false,
  votos         int,                                                       -- se completan al cerrar
  puesto        int,
  unique (desafio, autor)
);
create index if not exists desafio_participaciones_autor on public.desafio_participaciones (autor);

create table if not exists public.desafio_votos (
  trabajo  uuid not null references public.desafio_participaciones on delete cascade,
  votante  uuid not null references public.perfiles on delete cascade,
  desafio  uuid not null references public.desafios on delete cascade,
  creado   timestamptz not null default now(),
  anulado  boolean not null default false,
  primary key (trabajo, votante)
);
create index if not exists desafio_votos_votante on public.desafio_votos (votante, desafio);
create index if not exists desafio_votos_desafio on public.desafio_votos (desafio);

alter table public.desafios enable row level security;
alter table public.desafio_participaciones enable row level security;
alter table public.desafio_votos enable row level security;
revoke all on public.desafios, public.desafio_participaciones, public.desafio_votos from public, anon, authenticated;
grant all on public.desafios, public.desafio_participaciones, public.desafio_votos to service_role;

-- La consigna es pública. Las participaciones se ven con cuenta y si se puede ver el trabajo.
grant select on public.desafios to anon, authenticated;
grant insert (titulo, consigna, rubro_id, empieza_en, cierra_envios_en, termina_en),
      update (titulo, consigna, rubro_id, empieza_en, cierra_envios_en, termina_en) on public.desafios to authenticated;
grant select on public.desafio_participaciones to authenticated;
-- Cada quien ve solo sus votos, sin saber si alguno se anuló.
grant select (trabajo, votante, desafio) on public.desafio_votos to authenticated;

drop policy if exists leer on public.desafios;
create policy leer on public.desafios for select to anon, authenticated using (true);
drop policy if exists crear on public.desafios;
create policy crear on public.desafios for insert to authenticated with check (public.es_admin());
drop policy if exists editar on public.desafios;
create policy editar on public.desafios for update to authenticated
  using (public.es_admin() and estado = 'programado') with check (public.es_admin() and estado = 'programado');
drop policy if exists leer on public.desafio_participaciones;
create policy leer on public.desafio_participaciones for select to authenticated
  using (exists (select 1 from public.trabajos t where t.id = trabajo) and (not descalificada or autor = auth.uid() or public.es_admin()));
drop policy if exists propios on public.desafio_votos;
create policy propios on public.desafio_votos for select to authenticated using (votante = auth.uid());

-- Con gente adentro no se cambia el rubro: dejaría participaciones que ya no corresponden.
create or replace function public.desafio_cambios() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.rubro_id is distinct from old.rubro_id and exists (select 1 from desafio_participaciones where desafio = new.id) then
    raise exception 'Ya hay trabajos presentados: el rubro no se puede cambiar' using errcode = 'PL001';
  end if;
  return new;
end $$;
drop trigger if exists cambios on public.desafios;
create trigger cambios before update on public.desafios for each row execute function public.desafio_cambios();

-- ---------------------------------------------------------------- Participar
-- PL001: el mensaje está escrito para mostrarse tal cual.
create or replace function public.desafio_participar(p_desafio uuid, p_trabajo uuid)
returns void language plpgsql security definer set search_path = public as $$
declare d desafios; t trabajos; previa desafio_participaciones;
begin
  if auth.uid() is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('desafio' || p_desafio || auth.uid()));
  -- Compartido: el cierre no puede empezar mientras se anota alguien.
  select * into d from desafios where id = p_desafio for share;
  if d.id is null or d.estado <> 'programado' or now() < d.empieza_en then raise exception 'Este desafío no está abierto' using errcode = 'PL001'; end if;
  if now() >= d.cierra_envios_en then raise exception 'Ya cerró la entrega de trabajos' using errcode = 'PL001'; end if;
  select * into t from trabajos where id = p_trabajo and autor = auth.uid();
  if t.id is null then raise exception 'Elegí un trabajo tuyo' using errcode = 'PL001'; end if;
  if d.rubro_id is not null and t.rubro_id is distinct from d.rubro_id then
    raise exception 'Este desafío es solo para trabajos de %', (select lower(nombre) from rubros where id = d.rubro_id) using errcode = 'PL001';
  end if;
  select * into previa from desafio_participaciones where desafio = p_desafio and autor = auth.uid();
  if previa.trabajo is not null then raise exception 'Ya presentaste un trabajo en este desafío' using errcode = 'PL001'; end if;
  if exists (select 1 from desafio_participaciones where trabajo = p_trabajo) then
    raise exception 'Ese trabajo ya participó en otro desafío' using errcode = 'PL001';
  end if;
  insert into desafio_participaciones (trabajo, desafio, autor) values (p_trabajo, p_desafio, auth.uid());
end $$;

-- Retirarse borra también los votos. Quien quedó fuera por administración no puede volver a entrar.
create or replace function public.desafio_retirar(p_desafio uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from desafios where id = p_desafio and estado = 'programado' and now() < termina_en for share;
  if not found then raise exception 'Este desafío ya terminó' using errcode = 'PL001'; end if;
  delete from desafio_participaciones where desafio = p_desafio and autor = auth.uid() and not descalificada;
end $$;

-- ---------------------------------------------------------------- Votar
-- Devuelve cuántos votos quedan.
create or replace function public.desafio_votar(p_trabajo uuid, p_si boolean)
returns int language plpgsql security definer set search_path = public as $$
declare d desafios; p desafio_participaciones; usados int;
begin
  if auth.uid() is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  select * into p from desafio_participaciones where trabajo = p_trabajo;
  if p.trabajo is null or p.descalificada or not red_visible(p.autor) then raise exception 'Ese trabajo ya no participa' using errcode = 'PL001'; end if;
  perform pg_advisory_xact_lock(hashtext('desafio' || p.desafio || auth.uid()));
  select * into d from desafios where id = p.desafio for share;
  if d.estado <> 'programado' or now() < d.empieza_en or now() >= d.termina_en then raise exception 'La votación está cerrada' using errcode = 'PL001'; end if;
  if p_si then
    if p.autor = auth.uid() then raise exception 'No podés votar tu propio trabajo' using errcode = 'PL001'; end if;
    if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null and created_at <= now() - interval '24 hours') then
      raise exception 'Tu cuenta es nueva: vas a poder votar cuando cumpla un día' using errcode = 'PL001';
    end if;
    select count(*) into usados from desafio_votos where desafio = p.desafio and votante = auth.uid() and trabajo <> p_trabajo;
    if usados >= 3 then raise exception 'Ya usaste tus 3 votos. Sacá uno para votar este trabajo' using errcode = 'PL001'; end if;
    insert into desafio_votos (trabajo, votante, desafio) values (p_trabajo, auth.uid(), p.desafio) on conflict do nothing;
  else
    -- Un voto anulado no se puede sacar y volver a poner para que cuente de nuevo.
    delete from desafio_votos where trabajo = p_trabajo and votante = auth.uid() and not anulado;
  end if;
  return 3 - (select count(*) from desafio_votos where desafio = p.desafio and votante = auth.uid());
end $$;

-- ---------------------------------------------------------------- Ver
-- Orden al azar, distinto para cada persona y fijo durante el desafío: nadie gana por haber llegado primero.
-- Terminado, va por puesto.
create or replace function public.desafio_galeria(p_desafio uuid, p_desde int default 0, p_limite int default 24)
returns table (trabajo uuid, votos int, puesto int)
language sql stable set search_path = public as $$
  select p.trabajo, p.votos, p.puesto from desafio_participaciones p
   where p.desafio = p_desafio and not p.descalificada
   order by p.puesto nulls last, md5(p.trabajo::text || auth.uid()::text)
   limit least(greatest(p_limite, 1), 60) offset greatest(p_desde, 0)
$$;
-- Cuántos trabajos y cuántas personas votaron. No dice a quién.
create or replace function public.desafio_numeros(p_desafio uuid)
returns table (trabajos bigint, votantes bigint)
language sql stable security definer set search_path = public as $$
  select (select count(*) from desafio_participaciones where desafio = p_desafio and not descalificada),
         (select count(distinct votante) from desafio_votos where desafio = p_desafio and not anulado)
$$;

-- ---------------------------------------------------------------- Trampas y cierre
-- Voto dudoso: cuenta creada desde dos días antes de empezar que en este desafío votó a una sola persona
-- y no hizo nada más en PulsoLook. Es una señal, no una prueba: solo administración los anula.
create or replace function public.desafio_dudosos(p_desafio uuid)
returns table (trabajo uuid, votante uuid)
language sql stable security definer set search_path = public as $$
  select v.trabajo, v.votante from desafio_votos v
    join desafios d on d.id = v.desafio
    join auth.users u on u.id = v.votante
   where v.desafio = p_desafio and not v.anulado and u.created_at > d.empieza_en - interval '2 days'
     and (select count(*) from desafio_votos x where x.desafio = v.desafio and x.votante = v.votante) = 1
     and not exists (select 1 from trabajos where autor = v.votante)
     and not exists (select 1 from respuestas where autor = v.votante)
     and not exists (select 1 from inscripciones where perfil_id = v.votante)
$$;
-- Más votos primero; si empatan, quien se presentó antes.
create or replace function public.desafio_tabla(p_desafio uuid, p_con_dudosos boolean)
returns table (trabajo uuid, votos int, puesto int)
language sql stable security definer set search_path = public as $$
  select t.trabajo, t.votos, row_number() over (order by t.votos desc, t.creado, t.trabajo)::int
    from (select p.trabajo, p.creado, (select count(*) from desafio_votos v where v.trabajo = p.trabajo and not v.anulado
            and (p_con_dudosos or (v.trabajo, v.votante) not in (select q.trabajo, q.votante from desafio_dudosos(p_desafio) q)))::int as votos
            from desafio_participaciones p where p.desafio = p_desafio and not p.descalificada) t
$$;
-- true si el resultado no se puede publicar sin que lo mire una persona.
create or replace function public.desafio_en_duda(p_desafio uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (select trabajo from desafio_tabla(p_desafio, true) where puesto = 1 and votos > 0)
           is distinct from (select trabajo from desafio_tabla(p_desafio, false) where puesto = 1 and votos > 0)
      or exists (select 1 from red_avisos a join desafio_tabla(p_desafio, true) t on t.trabajo = a.trabajo
                  where t.puesto = 1 and t.votos > 0 and not a.resuelto)
$$;

create or replace function public.desafio_finalizar(p_desafio uuid)
returns void language plpgsql security definer set search_path = public as $$
declare gano desafio_participaciones; quien uuid;
begin
  update desafio_participaciones p set votos = t.votos, puesto = t.puesto from desafio_tabla(p_desafio, true) t where p.trabajo = t.trabajo;
  update desafios set estado = 'finalizado', finalizado_en = now() where id = p_desafio;
  select * into gano from desafio_participaciones where desafio = p_desafio and puesto = 1 and votos > 0;
  if gano.trabajo is null then return; end if;
  -- El aviso sale a nombre de administración. Si falla, el resultado se publica igual.
  begin
    select id into quien from perfiles where rol = 'admin' and id <> gano.autor order by creado_en limit 1;
    if quien is not null then insert into red_actividad (destino, actor, tipo, trabajo) values (gano.autor, quien, 'desafio', gano.trabajo); end if;
  exception when others then raise warning 'Aviso del desafío: %', sqlerrm;
  end;
end $$;

-- La llama el servidor cada pocos minutos. Devuelve cuántos cerró.
create or replace function public.desafios_cerrar()
returns int language plpgsql security definer set search_path = public as $$
declare d record; n int := 0;
begin
  for d in select id from desafios where estado = 'programado' and termina_en <= now() for update skip locked loop
    if not desafio_en_duda(d.id) then perform desafio_finalizar(d.id); n := n + 1; end if;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- Administración
create or replace function public.desafio_revision(p_desafio uuid)
returns table (trabajo uuid, autor uuid, nombre text, descalificada boolean, votos int, dudosos int, anulados int, denunciado boolean)
language sql stable security definer set search_path = public as $$
  select p.trabajo, p.autor, f.nombre::text, p.descalificada,
         (select count(*) from desafio_votos v where v.trabajo = p.trabajo and not v.anulado)::int,
         (select count(*) from desafio_dudosos(p_desafio) q where q.trabajo = p.trabajo)::int,
         (select count(*) from desafio_votos v where v.trabajo = p.trabajo and v.anulado)::int,
         exists (select 1 from red_avisos a where a.trabajo = p.trabajo and not a.resuelto)
    from desafio_participaciones p join perfiles f on f.id = p.autor
   where p.desafio = p_desafio and es_admin()
   order by p.descalificada, 5 desc, p.creado
$$;
create or replace function public.desafio_administrar(p_desafio uuid, p_accion text, p_trabajo uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare d desafios;
begin
  if not es_admin() then raise exception 'Solo administradores' using errcode = '42501'; end if;
  select * into d from desafios where id = p_desafio for update;
  if d.id is null or d.estado <> 'programado' then raise exception 'Este desafío ya terminó' using errcode = 'PL001'; end if;
  case p_accion
    when 'cancelar' then update desafios set estado = 'cancelado', finalizado_en = now() where id = p_desafio;
    when 'publicar' then
      if now() < d.termina_en then raise exception 'La votación todavía no terminó' using errcode = 'PL001'; end if;
      perform desafio_finalizar(p_desafio);
    when 'descalificar' then update desafio_participaciones set descalificada = true where desafio = p_desafio and trabajo = p_trabajo;
    when 'readmitir' then update desafio_participaciones set descalificada = false where desafio = p_desafio and trabajo = p_trabajo;
    when 'anular' then update desafio_votos v set anulado = true from desafio_dudosos(p_desafio) q
      where v.trabajo = q.trabajo and v.votante = q.votante and v.trabajo = p_trabajo;
    when 'restituir' then update desafio_votos set anulado = false where desafio = p_desafio and trabajo = p_trabajo;
    else raise exception 'Acción desconocida';
  end case;
end $$;

revoke execute on function public.desafio_cambios(), public.desafio_participar(uuid, uuid), public.desafio_retirar(uuid), public.desafio_votar(uuid, boolean),
  public.desafio_galeria(uuid, int, int), public.desafio_numeros(uuid), public.desafio_dudosos(uuid), public.desafio_tabla(uuid, boolean),
  public.desafio_en_duda(uuid), public.desafio_finalizar(uuid), public.desafios_cerrar(), public.desafio_revision(uuid),
  public.desafio_administrar(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.desafio_participar(uuid, uuid), public.desafio_retirar(uuid), public.desafio_votar(uuid, boolean),
  public.desafio_galeria(uuid, int, int), public.desafio_revision(uuid), public.desafio_administrar(uuid, text, uuid) to authenticated;
grant execute on function public.desafio_numeros(uuid) to anon, authenticated;
grant execute on function public.desafios_cerrar() to service_role;

-- Un tipo más de aviso. Se suma a los que ya acepte la tabla, sin repetir la lista acá.
do $$
declare regla text;
begin
  select pg_get_constraintdef(oid) into regla from pg_constraint where conrelid = 'public.red_actividad'::regclass and conname = 'red_actividad_tipo_check';
  if regla is not null and regla not like '%''desafio''%' then
    alter table public.red_actividad drop constraint red_actividad_tipo_check;
    execute 'alter table public.red_actividad add constraint red_actividad_tipo_check ' || regexp_replace(regla, 'ARRAY\[', 'ARRAY[''desafio''::text, ');
  end if;
end $$;

-- ---------------------------------------------------------------- Los primeros desafíos
-- Se editan o cancelan desde /admin/desafios. Días de Montevideo (UTC-3).
insert into public.desafios (titulo, consigna, rubro_id, empieza_en, cierra_envios_en, termina_en)
select v.titulo, v.consigna, r.id, v.desde::timestamptz, v.envios::timestamptz, v.hasta::timestamptz
from (values
  ('Tu mejor trabajo del año', 'Elegí el trabajo de este año que más te enorgullece y contá qué técnica usaste. Vale cualquier rubro y cualquier nivel.', null, '2026-12-22 00:00-03', '2027-01-02 00:00-03', '2027-01-04 00:00-03'),
  ('Antes y después', 'Mostrá un cambio que se note: la primera foto es el antes y la última, el después. Contá qué hiciste en el medio.', null, '2027-01-04 00:00-03', '2027-01-09 00:00-03', '2027-01-11 00:00-03'),
  ('El mejor degradado', 'Subí tu degradado más prolijo. Que se vean bien la transición y el contorno, con buena luz y sin filtros.', 'barberia', '2027-01-11 00:00-03', '2027-01-16 00:00-03', '2027-01-18 00:00-03'),
  ('El mejor ahumado', 'Mostrá tu ahumado, clásico o de color. Una foto con el ojo abierto y otra con el ojo cerrado, sin filtros.', 'maquillaje', '2027-01-11 00:00-03', '2027-01-16 00:00-03', '2027-01-18 00:00-03'),
  ('El mejor color', 'Balayage, mechas, fantasía o corrección: mostrá el color que mejor te salió y contá cómo llegaste.', 'colorimetria', '2027-01-18 00:00-03', '2027-01-23 00:00-03', '2027-01-25 00:00-03'),
  ('El mejor diseño de uñas', 'Mostrá tu diseño más creativo o más prolijo. Que se vea de cerca y contá qué materiales usaste.', 'unas', '2027-01-18 00:00-03', '2027-01-23 00:00-03', '2027-01-25 00:00-03')
) as v (titulo, consigna, rubro, desde, envios, hasta)
left join public.rubros r on r.slug = v.rubro
where not exists (select 1 from public.desafios) and (v.rubro is null or r.id is not null);

notify pgrst, 'reload schema';
