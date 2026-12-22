-- Modelos para practicar y bolsa de trabajo (empleos y sillones). Requiere 0028 (cuidado).
-- Todo es solo para mayores de 18. Nunca se guarda ni se pide dirección: se muestra ciudad y barrio,
-- y el lugar exacto se arregla por mensaje cuando quien publicó acepta a la persona.

-- 1. Mayoría de edad. No se guarda la fecha de nacimiento: para una persona adulta queda el día en que lo declaró;
--    para una menor, el día en que cumple 18. Se declara una sola vez.
create table public.mayoria_edad (
  persona uuid primary key references public.perfiles on delete cascade,
  mayor_desde date not null);
alter table public.mayoria_edad enable row level security;
revoke all on public.mayoria_edad from public, anon, authenticated;
grant all on public.mayoria_edad to service_role;

-- true o false si ya lo declaró; null si todavía no.
create function public.soy_mayor() returns boolean language sql stable security definer set search_path = public as $$
  select mayor_desde <= current_date from mayoria_edad where persona = auth.uid()
$$;
create function public.declarar_nacimiento(p_fecha date) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Ingresá con tu cuenta.' using errcode = '42501'; end if;
  if p_fecha is null or p_fecha < date '1900-01-01' or p_fecha > current_date then raise exception 'Revisá la fecha de nacimiento.'; end if;
  insert into mayoria_edad (persona, mayor_desde) values (auth.uid(), greatest(current_date, (p_fecha + interval '18 years')::date))
  on conflict (persona) do nothing;
  return soy_mayor();
end $$;
revoke execute on function public.soy_mayor(), public.declarar_nacimiento(date) from public, anon;
grant execute on function public.soy_mayor(), public.declarar_nacimiento(date) to authenticated;

-- 2. Lo que se publica
create function public.sin_tildes(p text) returns text language sql immutable parallel safe set search_path = '' as $$
  select translate(lower(p), 'áàâãäéèêëíìîïóòôõöúùûüñç', 'aaaaaeeeeiiiiooooouuuunc')
$$;
create table public.oportunidades (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null default auth.uid() references public.perfiles on delete cascade,
  academia_id uuid references public.academias on delete set null,
  tipo text not null check (tipo in ('modelo', 'empleo', 'sillon')),
  rubro_id uuid not null references public.rubros on delete restrict,
  titulo varchar(90) not null check (length(trim(titulo)) >= 5),
  detalle varchar(1000) not null check (length(trim(detalle)) >= 10),
  requisitos varchar(300),
  negocio varchar(80),
  pais text not null check (pais ~ '^[A-Z]{2}$'),
  ciudad varchar(70) not null check (length(trim(ciudad)) >= 2),
  zona varchar(70),
  fecha date,
  horario varchar(80),
  cupos smallint not null default 1 check (cupos between 1 and 20),
  lugar text check (lugar in ('academia', 'local', 'particular')),
  con_docente boolean not null default false,
  -- null es "a convenir"; 0, gratis.
  monto_centavos bigint check (monto_centavos between 0 and 100000000000),
  moneda text check (moneda ~ '^[A-Z]{3}$'),
  periodo text check (periodo in ('hora', 'dia', 'semana', 'mes')),
  jornada text check (jornada in ('completa', 'parcial', 'reemplazo')),
  sin_experiencia boolean not null default false,
  estado text not null default 'abierta' check (estado in ('abierta', 'cerrada')),
  oculta boolean not null default false,
  creado_en timestamptz not null default now(),
  vence_en timestamptz not null default now() + interval '30 days',
  busca text generated always as (public.sin_tildes(ciudad || ' ' || coalesce(zona, ''))) stored,
  check (tipo <> 'modelo' or (lugar is not null and monto_centavos is not null)),
  check (tipo = 'modelo' or length(trim(coalesce(negocio, ''))) >= 2),
  check (monto_centavos is null or moneda is not null));
create index oportunidades_abiertas on public.oportunidades (tipo, creado_en desc) where estado = 'abierta' and not oculta;
create index oportunidades_autor on public.oportunidades (autor_id, creado_en desc);

create table public.postulaciones (
  id uuid primary key default gen_random_uuid(),
  oportunidad_id uuid not null references public.oportunidades on delete cascade,
  persona_id uuid not null references public.perfiles on delete cascade,
  mensaje varchar(400) not null default '',
  curriculum_codigo text check (curriculum_codigo ~ '^[A-Za-z0-9_-]{6,64}$'),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'rechazada', 'retirada')),
  creado_en timestamptz not null default now(),
  unique (oportunidad_id, persona_id));
create index postulaciones_persona on public.postulaciones (persona_id, creado_en desc);

-- Una búsqueda con fecha se cierra sola al pasar ese día; el resto, a los 30 o 45 días.
create function public.oportunidad_antes() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('oportunidad' || new.autor_id::text));
    if (select count(*) from oportunidades where autor_id = new.autor_id and creado_en > now() - interval '1 day') >= 10
      or (select count(*) from oportunidades where autor_id = new.autor_id and estado = 'abierta' and vence_en > now()) >= 15 then
      raise exception 'Ya tenés muchas publicaciones. Cerrá alguna o probá mañana.';
    end if;
  end if;
  if tg_op = 'INSERT' or new.fecha is distinct from old.fecha or (new.estado = 'abierta' and (old.estado <> 'abierta' or old.vence_en < now())) then
    if new.estado = 'abierta' and new.fecha < current_date - 1 then raise exception 'Esa fecha ya pasó. Poné una nueva.'; end if;
    new.vence_en := case when new.fecha is not null then (new.fecha + 1)::timestamptz + interval '12 hours'
      when new.tipo = 'modelo' then now() + interval '30 days' else now() + interval '45 days' end;
  end if;
  return new;
end $$;
create trigger antes before insert or update on public.oportunidades for each row execute function public.oportunidad_antes();

-- Las políticas de cada tabla miran la otra: estas funciones evitan que se llamen en círculo.
create function public.me_postule(p_oportunidad uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from postulaciones where oportunidad_id = p_oportunidad and persona_id = auth.uid())
$$;
create function public.oportunidad_mia(p_oportunidad uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from oportunidades where id = p_oportunidad and autor_id = auth.uid())
$$;
-- Mientras una cuenta está suspendida no se muestra lo que publicó.
create function public.autor_activo(p_oportunidad uuid) returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from oportunidades o join suspensiones s on s.perfil = o.autor_id where o.id = p_oportunidad and s.hasta > now())
$$;
revoke execute on function public.autor_activo(uuid) from public;
grant execute on function public.autor_activo(uuid) to anon, authenticated;
revoke execute on function public.me_postule(uuid), public.oportunidad_mia(uuid) from public, anon;
grant execute on function public.me_postule(uuid), public.oportunidad_mia(uuid) to authenticated;

alter table public.oportunidades enable row level security;
alter table public.postulaciones enable row level security;
revoke all on public.oportunidades, public.postulaciones from public, anon, authenticated;
grant all on public.oportunidades, public.postulaciones to service_role;
-- Sin cuenta se ve el aviso, pero no quién es la persona que lo publicó.
grant select (id, academia_id, tipo, rubro_id, titulo, detalle, requisitos, negocio, pais, ciudad, zona, fecha, horario, cupos, lugar, con_docente,
  monto_centavos, moneda, periodo, jornada, sin_experiencia, estado, creado_en, vence_en, busca) on public.oportunidades to anon;
grant select, delete,
  insert (academia_id, tipo, rubro_id, titulo, detalle, requisitos, negocio, pais, ciudad, zona, fecha, horario, cupos, lugar, con_docente, monto_centavos, moneda, periodo, jornada, sin_experiencia),
  update (academia_id, rubro_id, titulo, detalle, requisitos, negocio, pais, ciudad, zona, fecha, horario, cupos, lugar, con_docente, monto_centavos, moneda, periodo, jornada, sin_experiencia, estado)
  on public.oportunidades to authenticated;
grant select on public.postulaciones to authenticated;

create policy publicas on public.oportunidades for select to anon using (estado = 'abierta' and not oculta and vence_en > now() and public.autor_activo(id));
create policy ver on public.oportunidades for select to authenticated using (
  autor_id = auth.uid() or public.es_admin()
  or (not oculta and public.red_visible(autor_id) and ((estado = 'abierta' and vence_en > now() and public.autor_activo(id)) or public.me_postule(id))));
create policy publicar on public.oportunidades for insert to authenticated with check (
  autor_id = auth.uid() and public.soy_mayor() and public.puede_participar() and (academia_id is null or public.es_miembro_academia(academia_id)));
create policy editar on public.oportunidades for update to authenticated using (autor_id = auth.uid()) with check (
  autor_id = auth.uid() and public.puede_participar() and (academia_id is null or public.es_miembro_academia(academia_id)));
create policy borrar on public.oportunidades for delete to authenticated using (autor_id = auth.uid());
create policy ver on public.postulaciones for select to authenticated using (
  persona_id = auth.uid() or (estado <> 'retirada' and public.oportunidad_mia(oportunidad_id) and public.red_visible(persona_id)));

-- 3. Avisos. Solo la base escribe en red_actividad: alcanza con cuidar la forma del tipo, sin una lista que cada función nueva tenga que rehacer.
alter table public.red_actividad add column if not exists oportunidad uuid references public.oportunidades on delete cascade;
alter table public.red_actividad drop constraint if exists red_actividad_tipo_check;
alter table public.red_actividad add constraint red_actividad_tipo_check check (tipo ~ '^[a-z_]{3,30}$');
create unique index red_actividad_oportunidad on public.red_actividad (destino, actor, tipo, oportunidad) where oportunidad is not null;

create or replace function public.avisos_encolar(p_destino uuid, p_actor uuid, p_tipo text, p_trabajo uuid default null, p_texto text default null)
returns void language sql security definer set search_path = public as $$
  insert into avisos_cola (destino, actor, tipo, trabajo, texto)
  select p_destino, p_actor, p_tipo, p_trabajo, left(p_texto, 140)
  where exists (select 1 from avisos_celulares where persona = p_destino)
    and coalesce((select case
        when p_tipo in ('mensaje', 'solicitud', 'aceptada', 'postulacion', 'postulacion_aceptada') then mensajes
        when p_tipo in ('comentario', 'respuesta', 'mencion') then comentarios
        when p_tipo in ('gusta', 'reaccion') then gusta
        else seguidores end from avisos_preferencias where persona = p_destino), true)
    -- Tocar y sacar un me gusta varias veces no vuelve a sonar.
    and not (p_tipo in ('gusta', 'reaccion', 'seguidor') and exists (
      select 1 from avisos_cola c where c.destino = p_destino and c.actor = p_actor and c.tipo = p_tipo
        and c.trabajo is not distinct from p_trabajo and c.creado > now() - interval '24 hours'))
$$;

-- 4. Anotarse, arrepentirse y responder
create function public.postularme(p_oportunidad uuid, p_mensaje text, p_curriculum text default null) returns void language plpgsql security definer set search_path = public as $$
declare o oportunidades; previa text;
begin
  if auth.uid() is null then raise exception 'Ingresá con tu cuenta.' using errcode = '42501'; end if;
  if soy_mayor() is not true then raise exception 'Hay que tener 18 años o más para anotarse.'; end if;
  if not puede_participar() then raise exception 'Tu cuenta no puede anotarse por ahora.'; end if;
  perform pg_advisory_xact_lock(hashtext('postular' || auth.uid()::text));
  select * into o from oportunidades where id = p_oportunidad and estado = 'abierta' and not oculta and vence_en > now() for share;
  if o.id is null or not red_visible(o.autor_id) or not autor_activo(o.id) then raise exception 'Esta publicación ya no está disponible.'; end if;
  if o.autor_id = auth.uid() then raise exception 'Esta publicación es tuya.'; end if;
  if (select count(*) from postulaciones where persona_id = auth.uid() and creado_en > now() - interval '1 day') >= 20 then
    raise exception 'Ya te anotaste en muchas hoy. Probá mañana.';
  end if;
  select estado into previa from postulaciones where oportunidad_id = o.id and persona_id = auth.uid();
  if previa is not null and previa <> 'retirada' then raise exception 'Ya te anotaste.'; end if;
  -- La tabla curriculos llega en la 0040: se busca recién al ejecutar.
  if p_curriculum is not null and not exists (select 1 from curriculos where codigo = p_curriculum and perfil_id = auth.uid() and compartido) then
    raise exception 'Ese currículum no es tuyo o no lo estás compartiendo.';
  end if;
  insert into postulaciones (oportunidad_id, persona_id, mensaje, curriculum_codigo) values (o.id, auth.uid(), left(trim(coalesce(p_mensaje, '')), 400), p_curriculum)
  on conflict (oportunidad_id, persona_id) do update set estado = 'pendiente', mensaje = excluded.mensaje, curriculum_codigo = excluded.curriculum_codigo, creado_en = now();
  insert into red_actividad (destino, actor, tipo, oportunidad) values (o.autor_id, auth.uid(), 'postulacion', o.id) on conflict do nothing;
end $$;

-- A quien le dijeron que no, retirarse no le permite volver a insistir.
create function public.retirar_postulacion(p_oportunidad uuid) returns void language sql security definer set search_path = public as $$
  update postulaciones set estado = 'retirada' where oportunidad_id = p_oportunidad and persona_id = auth.uid() and estado in ('pendiente', 'aceptada')
$$;

-- Aceptar abre los mensajes entre los dos. En las búsquedas de modelos, al completar los lugares se cierra sola.
create function public.responder_postulacion(p_postulacion uuid, p_aceptar boolean) returns void language plpgsql security definer set search_path = public as $$
declare p postulaciones; o oportunidades; aceptadas int;
begin
  select * into p from postulaciones where id = p_postulacion;
  select * into o from oportunidades where id = p.oportunidad_id and autor_id = auth.uid() for update;
  if o.id is null or not red_visible(p.persona_id) then raise exception 'No encontramos a esa persona en tu publicación.' using errcode = '42501'; end if;
  if o.oculta or not puede_participar() then raise exception 'Esta publicación está en revisión.'; end if;
  select * into p from postulaciones where id = p_postulacion for update;
  if p.estado = 'retirada' then raise exception 'Esa persona ya no está anotada.'; end if;
  if not p_aceptar then
    update postulaciones set estado = 'rechazada' where id = p.id;
    return;
  end if;
  if p.estado = 'aceptada' then return; end if;
  select count(*) into aceptadas from postulaciones where oportunidad_id = o.id and estado = 'aceptada';
  if o.tipo = 'modelo' and aceptadas >= o.cupos then raise exception 'Ya completaste los lugares. Si necesitás más, sumá lugares desde Editar.'; end if;
  update postulaciones set estado = 'aceptada' where id = p.id;
  if o.tipo = 'modelo' and aceptadas + 1 >= o.cupos then update oportunidades set estado = 'cerrada' where id = o.id; end if;
  insert into red_permisos (emisor, receptor, estado) values (o.autor_id, p.persona_id, 'aceptado'), (p.persona_id, o.autor_id, 'aceptado')
  on conflict (emisor, receptor) do update set estado = 'aceptado';
  insert into red_actividad (destino, actor, tipo, oportunidad) values (p.persona_id, o.autor_id, 'postulacion_aceptada', o.id) on conflict do nothing;
end $$;
revoke execute on function public.postularme(uuid, text, text), public.retirar_postulacion(uuid), public.responder_postulacion(uuid, boolean), public.oportunidad_antes() from public, anon, authenticated;
grant execute on function public.postularme(uuid, text, text), public.retirar_postulacion(uuid), public.responder_postulacion(uuid, boolean) to authenticated;

-- 5. Denuncias: Administración las ve y las baja con la herramienta común.
insert into public.denuncia_tipos (tipo, nombre, tabla, col_autor, col_texto, retiro_columna, retiro_valor, visible_valor, pausa_valor, ruta)
values ('oportunidad', 'una búsqueda o un aviso de trabajo', 'oportunidades', 'autor_id', 'titulo', 'oculta', 'true', 'false', 'true', '/oportunidades/{id}')
on conflict do nothing;

notify pgrst, 'reload schema';
