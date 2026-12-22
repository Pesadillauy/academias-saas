-- =============================================================================
-- 0030 · Invitar amigos
--   Cada persona tiene un enlace propio. Una invitación suma recién cuando quien llegó participa de verdad:
--   publica un trabajo o termina un módulo. Si además su academia publica un curso, suma aparte.
--   El premio son puntos de reputación, insignias y 30 días entre las personas recomendadas. No mueve dinero.
--   Contra las trampas: solo cuentas nuevas y con correo confirmado, una sola invitación por persona,
--   y el mismo correo con variantes (ana+1@, a.na@gmail.com) no cuenta. Administración puede anular.
--   Se puede ejecutar más de una vez.
-- =============================================================================

create table if not exists public.invitacion_codigos (
  perfil_id uuid primary key references public.perfiles on delete cascade,
  codigo    text not null unique check (codigo ~ '^[a-f0-9]{10}$')
);
alter table public.invitacion_codigos enable row level security;   -- sin políticas: se usa solo por las funciones de abajo
revoke all on public.invitacion_codigos from public, anon, authenticated;
grant all on public.invitacion_codigos to service_role;

create table if not exists public.invitaciones (
  invitado      uuid primary key references public.perfiles on delete cascade,
  anfitrion     uuid not null references public.perfiles on delete cascade,
  creado        timestamptz not null default now(),
  sumo_en       timestamptz,                                        -- null = se registró y todavía no participó
  academia_id   uuid unique references public.academias on delete set null,
  academia_en   timestamptz,
  anulada       boolean not null default false,
  check (invitado <> anfitrion)
);
create index if not exists invitaciones_anfitrion on public.invitaciones (anfitrion, creado desc);
create index if not exists invitaciones_recientes on public.invitaciones (sumo_en desc) where sumo_en is not null and not anulada;
alter table public.invitaciones enable row level security;
revoke all on public.invitaciones from public, anon, authenticated;
grant select on public.invitaciones to authenticated;
grant all on public.invitaciones to service_role;
drop policy if exists ver on public.invitaciones;
create policy ver on public.invitaciones for select to authenticated using (anfitrion = auth.uid() or invitado = auth.uid() or public.es_admin());

-- Insignias: son datos, administración puede cambiar nombres y mínimos.
insert into public.badges (slug, nombre, descripcion, habilita, criterio) values
  ('invita-1',  'Abre puertas',    'Sumó a su primera persona a PulsoLook', 'visibilidad', '{"tipo":"invitaciones","minimo":1}'),
  ('invita-5',  'Arma equipo',     'Sumó a 5 personas a PulsoLook',         'visibilidad', '{"tipo":"invitaciones","minimo":5}'),
  ('invita-15', 'Mueve el barrio', 'Sumó a 15 personas a PulsoLook',        'visibilidad', '{"tipo":"invitaciones","minimo":15}'),
  ('invita-academia', 'Trae academias', 'Sumó a una academia que ya publicó un curso', 'visibilidad', '{"tipo":"invitaciones_academia","minimo":1}')
on conflict (slug) do nothing;

-- Los tipos de actividad los escribe solo la base; así cada migración suma los suyos sin pisar los demás.
alter table public.red_actividad drop constraint if exists red_actividad_tipo_check;
alter table public.red_actividad add constraint red_actividad_tipo_check check (tipo ~ '^[a-z_]{3,30}$');

-- Mi enlace. Se crea la primera vez que se pide.
create or replace function public.mi_codigo_invitacion() returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if auth.uid() is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  insert into invitacion_codigos values (auth.uid(), substr(md5(gen_random_uuid()::text), 1, 10)) on conflict (perfil_id) do nothing;
  select codigo into v from invitacion_codigos where perfil_id = auth.uid();
  return v;
end $$;

-- Quién invita, para la página que abre el enlace. Solo con el código exacto.
create or replace function public.quien_invita(p_codigo text)
returns table (id uuid, nombre text, usuario text, avatar_url text) language sql stable security definer set search_path = public as $$
  select p.id, p.nombre, p.usuario, p.avatar_url from invitacion_codigos c join perfiles p on p.id = c.perfil_id where c.codigo = p_codigo
$$;

-- Las variantes de un mismo correo llegan a la misma casilla.
create or replace function public.correo_base(p_correo text) returns text language sql immutable set search_path = public as $$
  select case when dominio in ('gmail.com', 'googlemail.com') then replace(casilla, '.', '') || '@gmail.com' else casilla || '@' || dominio end
    from (select split_part(split_part(lower(p_correo), '@', 1), '+', 1) as casilla, split_part(lower(p_correo), '@', 2) as dominio) x
$$;

-- La llama el servidor cuando alguien ingresa. Sin código usa el que quedó guardado al registrarse con correo.
create or replace function public.aceptar_invitacion(p_codigo text default null) returns boolean language plpgsql security definer set search_path = public as $$
declare v_yo auth.users%rowtype; v_anfitrion uuid; v_correo text;
begin
  select * into v_yo from auth.users where id = auth.uid();
  if v_yo.id is null or v_yo.created_at < now() - interval '7 days' then return false; end if;
  select perfil_id into v_anfitrion from invitacion_codigos where codigo = coalesce(p_codigo, v_yo.raw_user_meta_data->>'invitacion');
  if v_anfitrion is null or v_anfitrion = v_yo.id then return false; end if;
  -- Dos cuentas con el mismo correo base no pueden entrar a la vez.
  perform pg_advisory_xact_lock(hashtext('invitar' || v_anfitrion::text));
  v_correo := correo_base(v_yo.email);
  if exists (select 1 from auth.users u where correo_base(u.email) = v_correo
      and (u.id = v_anfitrion or u.id in (select invitado from invitaciones where anfitrion = v_anfitrion and invitado <> v_yo.id))) then return false; end if;
  -- Dos personas no se pueden invitar entre sí.
  if exists (select 1 from invitaciones where invitado = v_anfitrion and anfitrion = v_yo.id) then return false; end if;
  insert into invitaciones (invitado, anfitrion) values (v_yo.id, v_anfitrion) on conflict (invitado) do nothing;
  return found;
end $$;

-- Deja las insignias de invitar de acuerdo con lo que suma hoy: agrega las que faltan y saca las que ya no van.
create or replace function public.invitacion_insignias(p_anfitrion uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_personas int; v_academias int;
begin
  select count(*) filter (where sumo_en is not null), count(*) filter (where academia_en is not null)
    into v_personas, v_academias from invitaciones where anfitrion = p_anfitrion and not anulada;
  insert into perfil_badges (perfil_id, badge_id)
    select p_anfitrion, id from badges where academia_id is null
      and (criterio->>'minimo')::int <= case criterio->>'tipo' when 'invitaciones' then v_personas when 'invitaciones_academia' then v_academias end
    on conflict do nothing;
  delete from perfil_badges pb using badges b where pb.perfil_id = p_anfitrion and b.id = pb.badge_id and b.academia_id is null
    and (b.criterio->>'minimo')::int > case b.criterio->>'tipo' when 'invitaciones' then v_personas when 'invitaciones_academia' then v_academias end;
end $$;

-- Quien llegó invitado participó: suma una sola vez. Los puntos se repiten en src/dominio/invitaciones.ts para mostrarlos.
create or replace function public.invitacion_sumar(p_invitado uuid) returns void language plpgsql security definer set search_path = public as $$
declare v_anfitrion uuid;
begin
  update invitaciones set sumo_en = now() where invitado = p_invitado and sumo_en is null and not anulada
    and exists (select 1 from auth.users where id = p_invitado and email_confirmed_at is not null)
    returning anfitrion into v_anfitrion;
  if v_anfitrion is null then return; end if;
  perform sumar_reputacion(v_anfitrion, 50, 'invitacion', 'perfil', p_invitado);
  perform invitacion_insignias(v_anfitrion);
  perform red_avisar(v_anfitrion, p_invitado, 'invitado');
end $$;

create or replace function public.invitacion_auto() returns trigger language plpgsql security definer set search_path = public as $$
declare v_dueno uuid; v_anfitrion uuid;
begin
  if tg_table_name = 'trabajos' then
    perform invitacion_sumar(new.autor);
  elsif tg_table_name = 'modulos_completados' then
    perform invitacion_sumar(new.perfil_id);
  else
    select propietario_id into v_dueno from academias where id = new.academia_id;
    perform invitacion_sumar(v_dueno);
    -- La academia de la que ya es parte quien invita no cuenta.
    update invitaciones i set academia_id = new.academia_id, academia_en = now()
      where i.invitado = v_dueno and i.sumo_en is not null and i.academia_en is null and not i.anulada
        and not exists (select 1 from academia_miembros m where m.academia_id = new.academia_id and m.perfil_id = i.anfitrion)
      returning i.anfitrion into v_anfitrion;
    if v_anfitrion is not null then
      perform sumar_reputacion(v_anfitrion, 200, 'invitacion_academia', 'academia', new.academia_id);
      perform invitacion_insignias(v_anfitrion);
      perform red_avisar(v_anfitrion, v_dueno, 'invitado_academia');
    end if;
  end if;
  return null;
end $$;
drop trigger if exists invitacion on public.trabajos;
create trigger invitacion after insert on public.trabajos for each row execute function public.invitacion_auto();
drop trigger if exists invitacion on public.modulos_completados;
create trigger invitacion after insert on public.modulos_completados for each row execute function public.invitacion_auto();
drop trigger if exists invitacion on public.cursos;
create trigger invitacion after insert or update of estado on public.cursos for each row
  when (new.estado = 'publicado') execute function public.invitacion_auto();

-- Administración: si parece una trampa, se descuenta lo que sumó.
create or replace function public.anular_invitacion(p_invitado uuid) returns void language plpgsql security definer set search_path = public as $$
declare i invitaciones%rowtype;
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  update invitaciones set anulada = true where invitado = p_invitado and not anulada returning * into i;
  if i.invitado is null then return; end if;
  if i.sumo_en is not null then perform sumar_reputacion(i.anfitrion, -50, 'invitacion_anulada', 'perfil', i.invitado); end if;
  if i.academia_en is not null then perform sumar_reputacion(i.anfitrion, -200, 'invitacion_academia_anulada', 'perfil', i.invitado); end if;
  perform invitacion_insignias(i.anfitrion);
  delete from red_actividad where destino = i.anfitrion and actor = i.invitado and tipo in ('invitado', 'invitado_academia');
end $$;

-- Quienes sumaron a alguien en los últimos 30 días, para recomendarlos en Explorar. No dice a quién invitaron.
create or replace function public.recomendados_por_invitar(p_limite int default 10)
returns table (id uuid, nombre text, usuario text, avatar_url text, oficio text) language sql volatile security definer set search_path = public as $$
  select p.id, p.nombre, p.usuario, p.avatar_url, p.oficio from perfiles p
   where p.id <> auth.uid() and red_visible(p.id) and exists (
     select 1 from invitaciones i where i.anfitrion = p.id and not i.anulada and greatest(i.sumo_en, i.academia_en) > now() - interval '30 days')
   order by random() limit least(greatest(p_limite, 1), 20)
$$;

revoke execute on function public.mi_codigo_invitacion(), public.quien_invita(text), public.correo_base(text), public.aceptar_invitacion(text), public.invitacion_insignias(uuid),
  public.invitacion_sumar(uuid), public.invitacion_auto(), public.anular_invitacion(uuid), public.recomendados_por_invitar(int) from public, anon, authenticated;
grant execute on function public.quien_invita(text) to anon, authenticated;
grant execute on function public.mi_codigo_invitacion(), public.aceptar_invitacion(text), public.anular_invitacion(uuid), public.recomendados_por_invitar(int) to authenticated;

notify pgrst, 'reload schema';
