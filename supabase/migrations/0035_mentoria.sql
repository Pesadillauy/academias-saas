-- =============================================================================
-- 0035 · Mentoría uno a uno
--   Un docente ofrece una videollamada privada; el alumno elige horario, paga y manda su trabajo.
--   Los horarios son los de la agenda de turnos (0031): agenda_libres, agenda_apartar y agenda_soltar. Hay una sola agenda.
--   La comisión es la del plan de la academia, igual que en los cursos.
--   Estados de la reserva:
--     pendiente     falta pagar; el horario se guarda 30 minutos
--     confirmada    paga y con horario
--     sin_horario   paga, pero el docente canceló o el horario se ocupó: el alumno elige otro o pide la devolución
--     por_devolver  el admin tiene que devolver el dinero desde el medio de pago
--     reembolsada · cancelada (no se llegó a pagar)
-- =============================================================================

create table public.mentorias (
  id               uuid primary key default gen_random_uuid(),
  academia_id      uuid not null references public.academias on delete cascade,
  docente_id       uuid not null references public.perfiles on delete cascade,
  activa           boolean not null default true,
  descripcion      text not null default '' check (length(descripcion) <= 1000),
  duracion_min     int not null check (duracion_min between 15 and 120),
  precio_centavos  bigint not null check (precio_centavos > 0),
  moneda           text not null check (moneda ~ '^[A-Z]{3}$'),
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  unique (academia_id, docente_id)
);
create index on public.mentorias (docente_id);
create trigger mentorias_actualizado before update on public.mentorias
  for each row execute function public.tocar_actualizado_en();

create table public.mentoria_reservas (
  id                uuid primary key default gen_random_uuid(),
  mentoria_id       uuid not null references public.mentorias on delete restrict,
  docente_id        uuid not null references public.perfiles on delete restrict,
  alumno_id         uuid not null references public.perfiles on delete restrict,
  orden_id          uuid not null unique references public.ordenes on delete restrict,
  estado            text not null default 'pendiente' check (estado in ('pendiente', 'confirmada', 'sin_horario', 'por_devolver', 'reembolsada', 'cancelada')),
  inicia_en         timestamptz not null,
  termina_en        timestamptz not null,
  vence_en          timestamptz not null default now() + interval '30 minutes',   -- solo cuenta mientras está pendiente
  pedido            text not null default '' check (length(pedido) <= 1000),
  devolucion        text check (length(devolucion) <= 4000),
  motivo            text check (length(motivo) <= 300),                           -- por qué se canceló
  docente_entro_en  timestamptz,
  alumno_entro_en   timestamptz,
  creado_en         timestamptz not null default now(),
  check (termina_en > inicia_en),
  check (alumno_id <> docente_id)
);
create index on public.mentoria_reservas (alumno_id, inicia_en desc);
create index on public.mentoria_reservas (docente_id, inicia_en desc);
create index on public.mentoria_reservas (mentoria_id);
create index mentorias_por_devolver on public.mentoria_reservas (creado_en) where estado = 'por_devolver';

alter table public.mentorias enable row level security;
alter table public.mentoria_reservas enable row level security;
revoke all on public.mentorias, public.mentoria_reservas from public, anon, authenticated;
grant select on public.mentorias to anon, authenticated;
grant select on public.mentoria_reservas to authenticated;
grant all on public.mentorias, public.mentoria_reservas to service_role;
create policy "mentorias: ver" on public.mentorias for select
  using (activa or docente_id = auth.uid() or public.es_admin());
-- Lo que se pide y se corrige es privado entre los dos. El admin la ve para resolver devoluciones.
create policy "reservas: alumno, docente o admin" on public.mentoria_reservas for select to authenticated
  using (alumno_id = auth.uid() or docente_id = auth.uid() or public.es_admin());

-- -----------------------------------------------------------------------------
-- 1. Avisos al celular (la bandeja es la de 0022)
-- -----------------------------------------------------------------------------
create function public.mentoria_avisar(p_destino uuid, p_actor uuid, p_tipo text, p_inicio timestamptz default null)
returns void language sql security definer set search_path = public as $$
  insert into avisos_cola (destino, actor, tipo, texto)
  select p_destino, p_actor, p_tipo, to_char(p_inicio at time zone 'America/Montevideo', 'DD/MM "a las" HH24:MI')
   where exists (select 1 from avisos_celulares where persona = p_destino)
$$;
revoke execute on function public.mentoria_avisar(uuid, uuid, text, timestamptz) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. La oferta: la carga el docente, porque el horario es el suyo
-- -----------------------------------------------------------------------------
create function public.guardar_mentoria(p_academia uuid, p_activa boolean, p_descripcion text, p_duracion int, p_precio bigint, p_moneda text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null or not es_miembro_academia(p_academia, array['propietario', 'instructor']::rol_academia[]) then
    raise exception 'Solo docentes de la academia pueden ofrecer mentorías';
  end if;
  insert into mentorias (academia_id, docente_id, activa, descripcion, duracion_min, precio_centavos, moneda)
  values (p_academia, auth.uid(), p_activa, trim(p_descripcion), p_duracion, p_precio, p_moneda)
  on conflict (academia_id, docente_id) do update set activa = excluded.activa, descripcion = excluded.descripcion,
    duracion_min = excluded.duracion_min, precio_centavos = excluded.precio_centavos, moneda = excluded.moneda
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.guardar_mentoria(uuid, boolean, text, int, bigint, text) from public, anon;
grant execute on function public.guardar_mentoria(uuid, boolean, text, int, bigint, text) to authenticated;

-- Se vende si está activa, la academia funciona y el docente sigue en el equipo y sin suspensión.
create function public.mentoria_vigente(p_mentoria uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from mentorias m
      join academias a on a.id = m.academia_id and a.estado = 'activa'
      join academia_miembros e on e.academia_id = m.academia_id and e.perfil_id = m.docente_id and e.rol in ('propietario', 'instructor')
     where m.id = p_mentoria and m.activa
       and not exists (select 1 from suspensiones s where s.perfil = m.docente_id and s.hasta > now()))
$$;
revoke execute on function public.mentoria_vigente(uuid) from public;
grant execute on function public.mentoria_vigente(uuid) to anon, authenticated, service_role;

-- Horarios libres de un docente. Su agenda puede atender a varias personas a la vez; una videollamada, no.
create function public.mentoria_libres(p_docente uuid, p_minutos int, p_reserva uuid default null)
returns table (inicia_en timestamptz) language sql stable security definer set search_path = public as $$
  select l from turnos_agendas a cross join lateral unnest(agenda_libres(a.id, p_minutos)) l
   where a.perfil_id = p_docente
     and not exists (select 1 from mentoria_reservas r where r.docente_id = p_docente and r.id is distinct from p_reserva
       and (r.estado = 'confirmada' or (r.estado = 'pendiente' and r.vence_en > now()))
       and r.inicia_en < l + make_interval(mins => p_minutos) and r.termina_en > l)
   order by 1
$$;
revoke execute on function public.mentoria_libres(uuid, int, uuid) from public, anon, authenticated;

-- No devuelve nada si hay un bloqueo entre los dos.
create function public.mentoria_huecos(p_mentoria uuid)
returns table (inicia_en timestamptz) language sql stable security definer set search_path = public as $$
  select l.inicia_en from mentorias m cross join lateral mentoria_libres(m.docente_id, m.duracion_min) l
   where m.id = p_mentoria and mentoria_vigente(m.id) and red_visible(m.docente_id)
   order by 1
$$;
revoke execute on function public.mentoria_huecos(uuid) from public, anon;
grant execute on function public.mentoria_huecos(uuid) to authenticated;

-- Aparta el horario en la agenda del docente. Con p_vence queda guardado solo hasta esa hora.
create function public.mentoria_apartar(p_reserva uuid, p_docente uuid, p_inicio timestamptz, p_minutos int, p_vence timestamptz default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_agenda uuid;
begin
  -- De a una por docente: dos pagos simultáneos no ven el mismo horario libre.
  select id into v_agenda from turnos_agendas where perfil_id = p_docente;
  if v_agenda is null then return false; end if;
  perform agenda_trabar(v_agenda);
  if exists (select 1 from mentoria_reservas r where r.docente_id = p_docente and r.id <> p_reserva
      and (r.estado = 'confirmada' or (r.estado = 'pendiente' and r.vence_en > now()))
      and r.inicia_en < p_inicio + make_interval(mins => p_minutos) and r.termina_en > p_inicio) then
    return false;
  end if;
  return agenda_apartar(v_agenda, p_inicio, p_minutos, 'mentoria', p_reserva, p_vence);
end $$;
revoke execute on function public.mentoria_apartar(uuid, uuid, timestamptz, int, timestamptz) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Compra
-- -----------------------------------------------------------------------------
alter type public.tipo_orden add value if not exists 'mentoria';
-- Todo tipo que no sea curso ni suscripción es de una academia: así los que se sumen después no vuelven a tocar esta regla.
alter table public.ordenes drop constraint if exists ordenes_check;
alter table public.ordenes add constraint ordenes_check check (
  case tipo::text when 'curso' then curso_id is not null when 'suscripcion' then plan_id is not null else academia_id is not null end);

create function public.crear_orden_mentoria(p_mentoria uuid, p_inicio timestamptz, p_proveedor proveedor_pago, p_pedido text default '')
returns public.ordenes language plpgsql security definer set search_path = public as $$
declare m mentorias%rowtype; o ordenes%rowtype; v_reserva uuid := gen_random_uuid(); v_vence timestamptz := now() + interval '30 minutes';
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select * into m from mentorias where id = p_mentoria;
  if not found or not mentoria_vigente(p_mentoria) or not red_visible(m.docente_id) then raise exception 'Esta mentoría no está disponible'; end if;
  if not puede_participar() then raise exception 'Tu cuenta no puede reservar en este momento'; end if;
  if m.docente_id = auth.uid() then raise exception 'No podés reservar tu propia mentoría'; end if;
  -- Una reserva sin pagar por persona: elegir otro horario suelta el anterior.
  perform pg_advisory_xact_lock(hashtextextended('mentoria:' || auth.uid(), 0));
  perform agenda_soltar('mentoria', id) from mentoria_reservas where alumno_id = auth.uid() and estado = 'pendiente' and vence_en > now();
  update mentoria_reservas set vence_en = least(vence_en, now()) where alumno_id = auth.uid() and estado = 'pendiente';

  if not exists (select 1 from mentoria_libres(m.docente_id, m.duracion_min) l where l.inicia_en = p_inicio)
     or not mentoria_apartar(v_reserva, m.docente_id, p_inicio, m.duracion_min, v_vence) then
    raise exception 'Ese horario se acaba de ocupar. Elegí otro';
  end if;
  insert into ordenes (comprador_id, tipo, academia_id, proveedor, moneda, monto_centavos)
  values (auth.uid(), 'mentoria', m.academia_id, p_proveedor, m.moneda, m.precio_centavos) returning * into o;
  insert into mentoria_reservas (id, mentoria_id, docente_id, alumno_id, orden_id, inicia_en, termina_en, vence_en, pedido)
  values (v_reserva, m.id, m.docente_id, auth.uid(), o.id, p_inicio, p_inicio + make_interval(mins => m.duracion_min), v_vence, trim(coalesce(p_pedido, '')));
  return o;
end $$;
revoke execute on function public.crear_orden_mentoria(uuid, timestamptz, proveedor_pago, text) from public, anon;
grant execute on function public.crear_orden_mentoria(uuid, timestamptz, proveedor_pago, text) to authenticated;

-- El pago confirma. Si entró tarde y el horario ya es de otro, queda pago y el alumno elige uno nuevo.
create function public.mentoria_segun_orden()
returns trigger language plpgsql security definer set search_path = public as $$
declare r mentoria_reservas%rowtype; v_ok boolean;
begin
  select * into r from mentoria_reservas where orden_id = new.id for update;
  if not found then return new; end if;
  if new.estado = 'pagada' and r.estado in ('pendiente', 'cancelada') then
    v_ok := r.inicia_en > now() and mentoria_apartar(r.id, r.docente_id, r.inicia_en, (extract(epoch from r.termina_en - r.inicia_en) / 60)::int);
    if not v_ok then perform agenda_soltar('mentoria', r.id); end if;
    update mentoria_reservas set estado = case when v_ok then 'confirmada' else 'sin_horario' end,
      motivo = case when v_ok then null else 'El pago entró cuando el horario ya no estaba libre' end where id = r.id;
    if v_ok then perform mentoria_avisar(r.docente_id, r.alumno_id, 'mentoria_reservada', r.inicia_en);
    else perform mentoria_avisar(r.alumno_id, r.docente_id, 'mentoria_sin_horario'); end if;
  elsif new.estado = 'reembolsada' then
    perform agenda_soltar('mentoria', r.id);
    update mentoria_reservas set estado = 'reembolsada' where id = r.id;
  end if;
  return new;
end $$;
revoke execute on function public.mentoria_segun_orden() from public, anon, authenticated;
create trigger ordenes_mentoria after update of estado on public.ordenes
  for each row when (new.tipo::text = 'mentoria' and new.estado is distinct from old.estado)
  execute function public.mentoria_segun_orden();

-- Lo cobrado se libera contando desde la videollamada, no desde el pago.
create or replace function public.fijar_retencion()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select greatest(now(), (select r.termina_en from mentoria_reservas r join transacciones t on t.orden_id = r.orden_id where t.id = new.transaccion_id))
         + make_interval(days => p.dias_retencion) into new.disponible_desde
    from academias a join planes p on p.id = a.plan_id where a.id = new.academia_id;
  return new;
end $$;

-- Igual que en 0015; lo que cambia es que una mentoría también deja su parte al docente.
create or replace function public.aplicar_pago_aprobado(
  p_orden uuid, p_id_pago text, p_monto bigint, p_moneda text,
  p_comision_proveedor bigint, p_comision_plataforma bigint, p_neto bigint, p_bps int,
  p_id_suscripcion text default null, p_periodo_fin timestamptz default null, p_payload jsonb default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare o ordenes%rowtype; pl planes%rowtype; v_tx uuid; v_sus uuid; v_plan_creador uuid; v_vende boolean;
begin
  select * into o from ordenes where id = p_orden for update;
  if not found then raise exception 'Orden % inexistente', p_orden; end if;

  -- Idempotencia por pago
  select id into v_tx from transacciones where proveedor = o.proveedor and id_externo = p_id_pago and tipo = 'cobro';
  if v_tx is not null then return v_tx; end if;

  if p_monto <> o.monto_centavos or p_moneda <> o.moneda then
    raise exception 'Monto/moneda no coinciden con la orden (% % vs % %)', p_monto, p_moneda, o.monto_centavos, o.moneda;
  end if;

  update ordenes set estado = 'pagada' where id = o.id;

  -- Lo que vende la academia. Lo demás es ingreso de la plataforma.
  v_vende := o.tipo::text in ('curso', 'mentoria');
  if v_vende then select plan_id into v_plan_creador from academias where id = o.academia_id; end if;

  if o.tipo = 'curso' then
    insert into inscripciones (perfil_id, curso_id, origen, orden_id)
    values (o.comprador_id, o.curso_id, 'compra', o.id)
    on conflict (perfil_id, curso_id) do update set origen = 'compra', orden_id = excluded.orden_id, estado = 'activa';
  elsif o.tipo = 'suscripcion' then
    select * into pl from planes where id = o.plan_id;
    -- cerrar suscripción viva anterior del mismo titular
    update suscripciones set estado = 'cancelada'
     where estado in ('activa', 'en_mora')
       and ((pl.audiencia = 'alumno' and perfil_id = o.comprador_id and academia_id is null)
         or (pl.audiencia = 'creador' and academia_id = o.academia_id))
       and coalesce(id_externo, '') <> coalesce(p_id_suscripcion, '');
    insert into suscripciones (perfil_id, academia_id, plan_id, proveedor, id_externo, estado, moneda, monto_centavos, periodo_inicio, periodo_fin)
    values (o.comprador_id, o.academia_id, o.plan_id, o.proveedor, coalesce(p_id_suscripcion, 'orden:' || o.id), 'activa', o.moneda, o.monto_centavos, now(),
            coalesce(p_periodo_fin, now() + case when pl.intervalo = 'anio' then interval '1 year' else interval '1 month' end))
    on conflict (proveedor, id_externo) do update set estado = 'activa', periodo_fin = excluded.periodo_fin
    returning id into v_sus;
    if pl.audiencia = 'creador' then
      update academias set plan_id = pl.id, tipo = case when pl.max_instructores > 1 then 'estudio'::tipo_academia else tipo end where id = o.academia_id;
    end if;
  end if;

  insert into transacciones (orden_id, suscripcion_id, academia_id, proveedor, id_externo, tipo, moneda,
    monto_bruto_centavos, comision_proveedor_centavos, comision_plataforma_centavos, neto_creador_centavos,
    comision_bps_aplicada, plan_creador_id, payload)
  values (o.id, v_sus, case when v_vende then o.academia_id end, o.proveedor, p_id_pago, 'cobro', o.moneda,
    p_monto, p_comision_proveedor, p_comision_plataforma, case when v_vende then p_neto else 0 end,
    p_bps, v_plan_creador, p_payload)
  returning id into v_tx;

  if v_vende and p_neto > 0 then
    insert into movimientos_saldo (academia_id, transaccion_id, tipo, moneda, monto_centavos, descripcion)
    values (o.academia_id, v_tx, 'venta', o.moneda, p_neto, case when o.tipo = 'curso' then 'Venta de curso' else 'Mentoría uno a uno' end);
  end if;
  return v_tx;
end $$;

-- -----------------------------------------------------------------------------
-- 4. Cambiar, cancelar y devolver
--    El alumno cambia o cancela hasta 24 horas antes. El docente, cuando sea: el alumno elige otro horario o su dinero.
-- -----------------------------------------------------------------------------
create function public.mentoria_mover(p_reserva uuid, p_inicio timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare r mentoria_reservas%rowtype; v_min int;
begin
  select * into r from mentoria_reservas where id = p_reserva and alumno_id = auth.uid() for update;
  if not found then raise exception 'Reserva inexistente'; end if;
  if r.estado <> 'sin_horario' and not (r.estado = 'confirmada' and r.inicia_en > now() + interval '24 hours') then
    raise exception 'El horario se cambia hasta 24 horas antes';
  end if;
  v_min := (extract(epoch from r.termina_en - r.inicia_en) / 60)::int;
  perform agenda_soltar('mentoria', r.id);
  if not exists (select 1 from mentoria_libres(r.docente_id, v_min, r.id) l where l.inicia_en = p_inicio)
     or not mentoria_apartar(r.id, r.docente_id, p_inicio, v_min) then
    raise exception 'Ese horario se acaba de ocupar. Elegí otro';
  end if;
  update mentoria_reservas set estado = 'confirmada', inicia_en = p_inicio, termina_en = p_inicio + make_interval(mins => v_min), motivo = null, docente_entro_en = null, alumno_entro_en = null where id = r.id;
  perform mentoria_avisar(r.docente_id, r.alumno_id, 'mentoria_cambiada', p_inicio);
end $$;

-- Horarios para mover una reserva: con la duración que se pagó, aunque la oferta haya cambiado o esté pausada.
create function public.mentoria_huecos_reserva(p_reserva uuid)
returns table (inicia_en timestamptz) language sql stable security definer set search_path = public as $$
  select l.inicia_en from mentoria_reservas r
   cross join lateral mentoria_libres(r.docente_id, (extract(epoch from r.termina_en - r.inicia_en) / 60)::int, r.id) l
   where r.id = p_reserva and r.alumno_id = auth.uid() and r.estado in ('confirmada', 'sin_horario')
   order by 1
$$;

create function public.mentoria_cancelar(p_reserva uuid, p_motivo text default null)
returns text language plpgsql security definer set search_path = public as $$
declare r mentoria_reservas%rowtype; v_estado text; v_motivo text := nullif(trim(left(p_motivo, 300)), '');
begin
  select * into r from mentoria_reservas where id = p_reserva and auth.uid() in (alumno_id, docente_id) for update;
  if not found then raise exception 'Reserva inexistente'; end if;
  if auth.uid() = r.docente_id then
    if r.estado <> 'confirmada' or r.termina_en < now() or (r.docente_entro_en is not null and r.alumno_entro_en is not null) then
      raise exception 'Esta mentoría ya no se puede cancelar';
    end if;
    v_estado := 'sin_horario';
    v_motivo := coalesce(v_motivo, 'El docente no puede en ese horario');
    perform mentoria_avisar(r.alumno_id, r.docente_id, 'mentoria_sin_horario', r.inicia_en);
  elsif r.estado = 'pendiente' then v_estado := 'cancelada';
  elsif r.estado = 'sin_horario' then v_estado := 'por_devolver';
  elsif r.estado = 'confirmada' and r.inicia_en > now() + interval '24 hours' then
    v_estado := 'por_devolver';
    perform mentoria_avisar(r.docente_id, r.alumno_id, 'mentoria_cancelada', r.inicia_en);
  elsif r.estado = 'confirmada' and r.docente_entro_en is null and now() between r.inicia_en + interval '15 minutes' and r.termina_en + interval '7 days' then
    v_estado := 'por_devolver';
    v_motivo := 'El docente no entró a la videollamada';
  else raise exception 'Se cancela con devolución hasta 24 horas antes';
  end if;
  perform agenda_soltar('mentoria', r.id);
  update mentoria_reservas set estado = v_estado, motivo = v_motivo where id = r.id;
  return v_estado;
end $$;

-- -----------------------------------------------------------------------------
-- 5. La videollamada y la corrección escrita
-- -----------------------------------------------------------------------------
-- Deja entrar desde 10 minutos antes hasta 15 después y anota quién entró. Devuelve el rol.
create function public.mentoria_entrar(p_reserva uuid)
returns text language plpgsql security definer set search_path = public as $$
declare r mentoria_reservas%rowtype;
begin
  select * into r from mentoria_reservas where id = p_reserva and auth.uid() in (alumno_id, docente_id) for update;
  if not found or r.estado <> 'confirmada' then raise exception 'Esta videollamada no está disponible'; end if;
  if now() < r.inicia_en - interval '10 minutes' then raise exception 'La sala abre 10 minutos antes'; end if;
  if now() > r.termina_en + interval '15 minutes' then raise exception 'Esta videollamada ya terminó'; end if;
  if auth.uid() = r.docente_id then
    update mentoria_reservas set docente_entro_en = coalesce(docente_entro_en, now()) where id = r.id;
    return 'docente';
  end if;
  update mentoria_reservas set alumno_entro_en = coalesce(alumno_entro_en, now()) where id = r.id;
  return 'alumno';
end $$;

create function public.mentoria_devolver_trabajo(p_reserva uuid, p_texto text)
returns void language plpgsql security definer set search_path = public as $$
declare r mentoria_reservas%rowtype;
begin
  select * into r from mentoria_reservas where id = p_reserva and docente_id = auth.uid() for update;
  if not found then raise exception 'Reserva inexistente'; end if;
  if r.estado <> 'confirmada' or r.inicia_en > now() then raise exception 'La corrección se escribe desde que empieza la mentoría'; end if;
  if length(trim(coalesce(p_texto, ''))) < 3 then raise exception 'Escribí la corrección'; end if;
  update mentoria_reservas set devolucion = trim(p_texto) where id = r.id;
  if r.devolucion is null then perform mentoria_avisar(r.alumno_id, r.docente_id, 'mentoria_devolucion'); end if;
end $$;

revoke execute on function public.mentoria_mover(uuid, timestamptz), public.mentoria_huecos_reserva(uuid), public.mentoria_cancelar(uuid, text),
  public.mentoria_entrar(uuid), public.mentoria_devolver_trabajo(uuid, text) from public, anon;
grant execute on function public.mentoria_mover(uuid, timestamptz), public.mentoria_huecos_reserva(uuid), public.mentoria_cancelar(uuid, text),
  public.mentoria_entrar(uuid), public.mentoria_devolver_trabajo(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. El trabajo a corregir: bucket privado, ruta <reserva>/<archivo>, hasta 5 fotos o videos
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mentorias', 'mentorias', false, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'video/mp4', 'video/quicktime', 'video/webm'])
on conflict (id) do nothing;

create function public.mentoria_archivo(p_ruta text, p_escribir boolean)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from mentoria_reservas r
     where r.id::text = split_part(p_ruta, '/', 1)
       and case when p_escribir then r.alumno_id = auth.uid() and (r.estado = 'sin_horario' or (r.estado = 'confirmada' and r.termina_en > now()))
                else auth.uid() in (r.alumno_id, r.docente_id) end)
$$;
create function public.mentoria_cantidad_archivos(p_ruta text)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from storage.objects where bucket_id = 'mentorias' and split_part(name, '/', 1) = split_part(p_ruta, '/', 1)
$$;
revoke execute on function public.mentoria_archivo(text, boolean), public.mentoria_cantidad_archivos(text) from public, anon;
grant execute on function public.mentoria_archivo(text, boolean), public.mentoria_cantidad_archivos(text) to authenticated;

create policy "mentorias: el alumno sube su trabajo" on storage.objects for insert to authenticated
  with check (bucket_id = 'mentorias' and public.mentoria_archivo(name, true) and public.mentoria_cantidad_archivos(name) < 5);
create policy "mentorias: lo ven los dos" on storage.objects for select to authenticated
  using (bucket_id = 'mentorias' and public.mentoria_archivo(name, false));
create policy "mentorias: el alumno quita lo suyo" on storage.objects for delete to authenticated
  using (bucket_id = 'mentorias' and public.mentoria_archivo(name, true));

notify pgrst, 'reload schema';
