-- PulsoLook: publicidad de cursos y academias (migración 0015).
-- Pegar completo en Supabase > SQL Editor y tocar Run. Si ya está aplicada, no cambia nada.
do $pulso$
begin
if to_regclass('public.pases_fundador') is null then
 raise exception 'Falta la 0012: pegá primero pegar-0012.sql';
end if;
if to_regclass('public.promociones') is not null then
 raise notice 'La 0015 ya estaba aplicada';
else
execute $mig$
-- =============================================================================
-- 0015 · Publicidad de cursos y academias
--   El orden sale de un solo número, el monto por día: quien paga más aparece antes.
--   Las primeras academias con Founder Pass entran sin pagar y valen como si pagaran
--   fundador_equivale_centavos por día, así un pago mayor las pasa.
--   Precios, plazos, lugares y cupo son datos: los cambia el admin en publicidad_config.
--   Lo que se paga es ingreso de la plataforma: no toca el saldo del docente.
--   (0013 y 0014 están reservadas para perfiles e inicio.)
-- =============================================================================

create table public.publicidad_config (
  id                         boolean primary key default true check (id),   -- una sola fila
  venta_activa               boolean not null default true,                 -- apagarla no baja lo ya pagado
  moneda                     text not null default 'USD' check (moneda ~ '^[A-Z]{3}$'),
  minimo_diario_centavos     bigint not null default 100 check (minimo_diario_centavos > 0),
  maximo_diario_centavos     bigint not null default 10000,
  dias_minimos               int not null default 3 check (dias_minimos >= 1),
  dias_maximos               int not null default 30 check (dias_maximos <= 365),
  lugares                    int not null default 12 check (lugares between 1 and 50),
  fundadores_cupo            int not null default 20 check (fundadores_cupo >= 0),
  fundadores_dias            int not null default 90 check (fundadores_dias between 1 and 730),
  fundador_equivale_centavos bigint not null default 300 check (fundador_equivale_centavos >= 0),
  check (maximo_diario_centavos >= minimo_diario_centavos),
  check (dias_maximos >= dias_minimos)
);
insert into public.publicidad_config default values;
alter table public.publicidad_config enable row level security;
revoke all on public.publicidad_config from public, anon, authenticated;
grant select on public.publicidad_config to anon, authenticated;
grant update on public.publicidad_config to authenticated;
grant all on public.publicidad_config to service_role;
create policy "publicidad: leer reglas" on public.publicidad_config for select using (true);
create policy "publicidad: admin cambia reglas" on public.publicidad_config for update to authenticated
  using (public.es_admin()) with check (public.es_admin());

create table public.promociones (
  id                     uuid primary key default gen_random_uuid(),
  academia_id            uuid not null references public.academias on delete cascade,
  curso_id               uuid references public.cursos on delete cascade,      -- null = se promociona la academia
  origen                 text not null check (origen in ('pago', 'fundador')),
  monto_diario_centavos  bigint check (monto_diario_centavos > 0),             -- en la moneda de publicidad_config
  dias                   int not null check (dias > 0),
  orden_id               uuid unique references public.ordenes on delete restrict,
  estado                 text not null default 'pendiente' check (estado in ('pendiente', 'activa', 'retirada', 'reembolsada')),
  inicia_en              timestamptz,
  termina_en             timestamptz,
  creado_en              timestamptz not null default now(),
  check ((origen = 'pago') = (orden_id is not null and monto_diario_centavos is not null)),
  check (estado <> 'activa' or (inicia_en is not null and termina_en is not null))
);
create unique index promociones_un_plus_fundador on public.promociones (academia_id) where origen = 'fundador';
create index promociones_academia on public.promociones (academia_id, creado_en desc);
create index promociones_curso on public.promociones (curso_id);
create index promociones_vigentes_idx on public.promociones (termina_en) where estado = 'activa';
alter table public.promociones enable row level security;
revoke all on public.promociones from public, anon, authenticated;
grant select on public.promociones to authenticated;
grant all on public.promociones to service_role;
create policy "promociones: academia o admin" on public.promociones for select to authenticated
  using (public.es_miembro_academia(academia_id) or public.es_admin());

-- -----------------------------------------------------------------------------
-- 1. Orden de aparición
--    Varias promociones de lo mismo se suman. Lo pagado se muestra siempre; el plus de
--    fundador ocupa los lugares que quedan y, si no entran todos, rota cada día.
-- -----------------------------------------------------------------------------
create function public.ranking_publicidad(p_rubro text default null)
returns table (posicion int, academia_id uuid, curso_id uuid, peso bigint, pagada boolean)
language sql stable security definer set search_path = public as $$
  with cfg as (select * from publicidad_config),
  vigentes as (
    select p.academia_id, p.curso_id, bool_or(p.origen = 'pago') as pagada, min(p.inicia_en) as desde,
           sum(coalesce(p.monto_diario_centavos, cfg.fundador_equivale_centavos))::bigint as peso
      from promociones p
      cross join cfg
      join academias a on a.id = p.academia_id and a.estado = 'activa'
      left join cursos c on c.id = p.curso_id
     where p.estado = 'activa' and now() < p.termina_en
       and (p.curso_id is null or c.estado = 'publicado')
       and (p_rubro is null
         or exists (select 1 from rubros r where r.slug = p_rubro and r.id = c.rubro_id)
         or (p.curso_id is null and exists (
              select 1 from cursos x join rubros r on r.id = x.rubro_id
               where x.academia_id = p.academia_id and x.estado = 'publicado' and r.slug = p_rubro)))
     group by p.academia_id, p.curso_id
  ),
  turnos as (
    select v.*, row_number() over (partition by v.pagada order by md5(v.academia_id::text || current_date::text)) as turno,
           count(*) filter (where v.pagada) over () as pagadas
      from vigentes v
  )
  select (row_number() over (order by t.peso desc, t.desde, t.academia_id, t.curso_id))::int, t.academia_id, t.curso_id, t.peso, t.pagada
    from turnos t cross join cfg
   where t.pagada or t.turno <= cfg.lugares - t.pagadas
   order by 1
$$;
revoke execute on function public.ranking_publicidad(text) from public, anon, authenticated;

-- Lo que ve cualquiera: qué se muestra y en qué orden, sin montos.
create function public.promociones_vigentes(p_rubro text default null)
returns table (posicion int, academia_id uuid, curso_id uuid)
language sql stable security definer set search_path = public as $$
  select r.posicion, r.academia_id, r.curso_id from ranking_publicidad(p_rubro) r order by r.posicion
$$;
revoke execute on function public.promociones_vigentes(text) from public;
grant execute on function public.promociones_vigentes(text) to anon, authenticated;

-- Lo que ve un docente para decidir cuánto pagar: los montos, sin decir de quién son los ajenos.
create function public.puja_publicidad()
returns table (posicion int, peso bigint, pagada boolean, academia_id uuid, curso_id uuid)
language sql stable security definer set search_path = public as $$
  select r.posicion, r.peso, r.pagada, case when m.mia then r.academia_id end, case when m.mia then r.curso_id end
    from ranking_publicidad() r
    cross join lateral (select es_miembro_academia(r.academia_id) or es_admin() as mia) m
   where auth.uid() is not null
   order by r.posicion
$$;
revoke execute on function public.puja_publicidad() from public, anon;
grant execute on function public.puja_publicidad() to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Compra
-- -----------------------------------------------------------------------------
alter type public.tipo_orden add value if not exists 'promocion';
-- Se compara como texto: un valor nuevo de un enum no se puede usar en la misma transacción que lo crea.
alter table public.ordenes drop constraint if exists ordenes_check;
alter table public.ordenes add constraint ordenes_check check (
  (tipo::text = 'curso' and curso_id is not null) or (tipo::text = 'suscripcion' and plan_id is not null)
  or (tipo::text = 'promocion' and academia_id is not null));

create function public.crear_orden_promocion(p_academia uuid, p_curso uuid, p_diario bigint, p_dias int, p_proveedor proveedor_pago)
returns public.ordenes language plpgsql security definer set search_path = public as $$
declare cfg publicidad_config%rowtype; o ordenes%rowtype;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  if not es_miembro_academia(p_academia, array['propietario']::rol_academia[]) then
    raise exception 'Solo quien es propietario de la academia puede pagar publicidad';
  end if;
  select * into cfg from publicidad_config;
  if not cfg.venta_activa then raise exception 'La publicidad está pausada por ahora'; end if;
  if p_diario is null or p_diario not between cfg.minimo_diario_centavos and cfg.maximo_diario_centavos then
    raise exception 'El monto por día va de % % a % %', cfg.moneda, trim(to_char(cfg.minimo_diario_centavos / 100.0, '999999990D00')),
      cfg.moneda, trim(to_char(cfg.maximo_diario_centavos / 100.0, '999999990D00'));
  end if;
  if p_dias is null or p_dias not between cfg.dias_minimos and cfg.dias_maximos then
    raise exception 'La duración va de % a % días', cfg.dias_minimos, cfg.dias_maximos;
  end if;
  if not exists (select 1 from academias where id = p_academia and estado = 'activa') then raise exception 'La academia no está activa'; end if;
  if not exists (select 1 from cursos where academia_id = p_academia and estado = 'publicado' and (p_curso is null or id = p_curso)) then
    raise exception 'Solo se promocionan cursos publicados';
  end if;
  -- Quien ya tiene un lugar pago puede sumar para subir aunque esté completo.
  if not exists (select 1 from ranking_publicidad() r where r.pagada and r.academia_id = p_academia and r.curso_id is not distinct from p_curso)
     and (select count(*) from ranking_publicidad() r where r.pagada) >= cfg.lugares then
    raise exception 'No quedan lugares libres por ahora. Probá más adelante';
  end if;
  insert into ordenes (comprador_id, tipo, academia_id, proveedor, moneda, monto_centavos)
  values (auth.uid(), 'promocion', p_academia, p_proveedor, cfg.moneda, p_diario * p_dias)
  returning * into o;
  insert into promociones (academia_id, curso_id, origen, monto_diario_centavos, dias, orden_id)
  values (p_academia, p_curso, 'pago', p_diario, p_dias, o.id);
  return o;
end $$;
revoke execute on function public.crear_orden_promocion(uuid, uuid, bigint, int, proveedor_pago) from public, anon;
grant execute on function public.crear_orden_promocion(uuid, uuid, bigint, int, proveedor_pago) to authenticated;

-- El período empieza cuando entra el pago y se corta si se devuelve.
create function public.promocion_segun_orden()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.estado = 'pagada' then
    update promociones set estado = 'activa', inicia_en = now(), termina_en = now() + make_interval(days => dias)
     where orden_id = new.id and estado = 'pendiente';
  elsif new.estado = 'reembolsada' then
    update promociones set estado = 'reembolsada' where orden_id = new.id;
  end if;
  return new;
end $$;
revoke execute on function public.promocion_segun_orden() from public, anon, authenticated;
create trigger ordenes_promocion after update of estado on public.ordenes
  for each row when (new.tipo::text = 'promocion' and new.estado is distinct from old.estado)
  execute function public.promocion_segun_orden();

-- Igual que en 0002; lo único que cambia es que una orden que no es curso ya no se toma siempre como suscripción.
create or replace function public.aplicar_pago_aprobado(
  p_orden uuid, p_id_pago text, p_monto bigint, p_moneda text,
  p_comision_proveedor bigint, p_comision_plataforma bigint, p_neto bigint, p_bps int,
  p_id_suscripcion text default null, p_periodo_fin timestamptz default null, p_payload jsonb default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare o ordenes%rowtype; pl planes%rowtype; v_tx uuid; v_sus uuid; v_plan_creador uuid;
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

  if o.tipo = 'curso' then
    select plan_id into v_plan_creador from academias where id = o.academia_id;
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
  values (o.id, v_sus, case when o.tipo = 'curso' then o.academia_id end, o.proveedor, p_id_pago, 'cobro', o.moneda,
    p_monto, p_comision_proveedor, p_comision_plataforma, case when o.tipo = 'curso' then p_neto else 0 end,
    p_bps, v_plan_creador, p_payload)
  returning id into v_tx;

  if o.tipo = 'curso' and p_neto > 0 then
    insert into movimientos_saldo (academia_id, transaccion_id, tipo, moneda, monto_centavos, descripcion)
    values (o.academia_id, v_tx, 'venta', o.moneda, p_neto, 'Venta de curso');
  end if;
  return v_tx;
end $$;

-- -----------------------------------------------------------------------------
-- 3. Plus de fundador
--    Se da solo, sin pedirlo, cuando la academia tiene Founder Pass y un curso publicado:
--    así los días no corren mientras todavía no hay nada para mostrar.
-- -----------------------------------------------------------------------------
create function public.otorgar_plus_fundador(p_academia uuid)
returns void language plpgsql security definer set search_path = public as $$
declare cfg publicidad_config%rowtype; v_curso uuid;
begin
  if not exists (select 1 from pases_fundador where academia_id = p_academia and termina_en > now()) then return; end if;
  if exists (select 1 from promociones where academia_id = p_academia and origen = 'fundador') then return; end if;
  select id into v_curso from cursos where academia_id = p_academia and estado = 'publicado' order by publicado_en desc nulls last limit 1;
  if v_curso is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended('publicidad:fundadores', 0));
  select * into cfg from publicidad_config;
  if (select count(*) from promociones where origen = 'fundador') >= cfg.fundadores_cupo then return; end if;
  insert into promociones (academia_id, curso_id, origen, dias, estado, inicia_en, termina_en)
  values (p_academia, v_curso, 'fundador', cfg.fundadores_dias, 'activa', now(), now() + make_interval(days => cfg.fundadores_dias))
  on conflict do nothing;
end $$;
revoke execute on function public.otorgar_plus_fundador(uuid) from public, anon, authenticated;

create function public.revisar_plus_fundador()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_academia uuid;
begin
  if tg_table_name = 'publicidad_config' then
    -- Al ampliar el cupo entran las que quedaron afuera, por orden de llegada.
    for v_academia in select academia_id from pases_fundador order by inicia_en, academia_id loop
      perform otorgar_plus_fundador(v_academia);
    end loop;
  else
    perform otorgar_plus_fundador(new.academia_id);
  end if;
  return null;
end $$;
revoke execute on function public.revisar_plus_fundador() from public, anon, authenticated;
create trigger cursos_plus_fundador_alta after insert on public.cursos
  for each row when (new.estado = 'publicado') execute function public.revisar_plus_fundador();
create trigger cursos_plus_fundador after update of estado on public.cursos
  for each row when (new.estado = 'publicado' and old.estado is distinct from new.estado) execute function public.revisar_plus_fundador();
create trigger pases_plus_fundador after insert on public.pases_fundador
  for each row execute function public.revisar_plus_fundador();
create trigger publicidad_cupo after update of fundadores_cupo on public.publicidad_config
  for each row when (new.fundadores_cupo > old.fundadores_cupo) execute function public.revisar_plus_fundador();

-- Quien tiene el plus elige qué mostrar (null = la academia).
create function public.elegir_plus_fundador(p_academia uuid, p_curso uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not es_miembro_academia(p_academia, array['propietario']::rol_academia[]) then
    raise exception 'Solo quien es propietario de la academia puede cambiarlo';
  end if;
  if p_curso is not null and not exists (select 1 from cursos where id = p_curso and academia_id = p_academia and estado = 'publicado') then
    raise exception 'Solo se promocionan cursos publicados';
  end if;
  update promociones set curso_id = p_curso where academia_id = p_academia and origen = 'fundador' and estado = 'activa';
  if not found then raise exception 'Esta academia no tiene el lugar de fundadores'; end if;
end $$;
revoke execute on function public.elegir_plus_fundador(uuid, uuid) from public, anon;
grant execute on function public.elegir_plus_fundador(uuid, uuid) to authenticated;

-- Moderación. No devuelve dinero: eso se hace desde el medio de pago.
create function public.retirar_promocion(p_promocion uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  update promociones set estado = 'retirada' where id = p_promocion and estado = 'activa';
  if not found then raise exception 'La promoción no está activa'; end if;
end $$;
revoke execute on function public.retirar_promocion(uuid) from public, anon;
grant execute on function public.retirar_promocion(uuid) to authenticated;

-- Academias que ya tenían Founder Pass y curso publicado antes de esta migración.
do $plus$
declare v_academia uuid;
begin
  for v_academia in select academia_id from public.pases_fundador order by inicia_en, academia_id loop
    perform public.otorgar_plus_fundador(v_academia);
  end loop;
end $plus$;

notify pgrst, 'reload schema';
$mig$;
end if;
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ('0015','publicidad') on conflict (version) do nothing;
end $pulso$;
select to_regclass('public.promociones') is not null as promociones,
       to_regprocedure('public.promociones_vigentes(text)') is not null as se_muestran,
       (select count(*) from public.promociones where origen = 'fundador') as fundadores_gratis;
