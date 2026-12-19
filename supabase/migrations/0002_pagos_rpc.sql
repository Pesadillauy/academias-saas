-- =============================================================================
-- 0002 · RPCs de pagos
--   crear_orden_curso / crear_orden_plan: el precio SIEMPRE sale de la DB.
--   aplicar_pago_aprobado / aplicar_reembolso / actualizar_suscripcion: solo service role (webhooks).
-- =============================================================================

create or replace function public.crear_orden_curso(p_curso uuid, p_proveedor proveedor_pago)
returns public.ordenes language plpgsql security definer set search_path = public as $$
declare c cursos%rowtype; o ordenes%rowtype;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select * into c from cursos where id = p_curso and estado = 'publicado';
  if not found then raise exception 'Curso no disponible'; end if;
  if c.modelo_acceso not in ('pago_unico', 'pago_unico_o_suscripcion') then raise exception 'Este curso no se vende por separado'; end if;
  if exists (select 1 from inscripciones where perfil_id = auth.uid() and curso_id = p_curso and estado = 'activa' and origen <> 'suscripcion') then
    raise exception 'Ya compraste este curso';
  end if;
  insert into ordenes (comprador_id, tipo, curso_id, academia_id, proveedor, moneda, monto_centavos)
  values (auth.uid(), 'curso', c.id, c.academia_id, p_proveedor, c.moneda, c.precio_centavos)
  returning * into o;
  return o;
end $$;

create or replace function public.crear_orden_plan(p_plan uuid, p_proveedor proveedor_pago, p_moneda text, p_academia uuid default null)
returns public.ordenes language plpgsql security definer set search_path = public as $$
declare pl planes%rowtype; pr planes_precios%rowtype; o ordenes%rowtype;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select * into pl from planes where id = p_plan and activo and not es_gratuito;
  if not found then raise exception 'Plan no disponible'; end if;
  if pl.audiencia = 'creador' and (p_academia is null or not es_miembro_academia(p_academia, array['propietario']::rol_academia[])) then
    raise exception 'Solo el propietario de la academia puede cambiar su plan';
  end if;
  select * into pr from planes_precios where plan_id = p_plan and moneda = p_moneda and activo
    order by (proveedor = p_proveedor) desc limit 1;
  if not found then raise exception 'El plan no tiene precio en %', p_moneda; end if;
  insert into ordenes (comprador_id, tipo, plan_id, academia_id, proveedor, moneda, monto_centavos)
  values (auth.uid(), 'suscripcion', p_plan, case when pl.audiencia = 'creador' then p_academia end, p_proveedor, p_moneda, pr.monto_centavos)
  returning * into o;
  return o;
end $$;

-- Aplica un pago aprobado de forma atómica e idempotente.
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
  else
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

create or replace function public.aplicar_reembolso(p_proveedor proveedor_pago, p_id_pago text, p_payload jsonb default null)
returns void language plpgsql security definer set search_path = public as $$
declare t transacciones%rowtype; v_tx uuid;
begin
  select * into t from transacciones where proveedor = p_proveedor and id_externo = p_id_pago and tipo = 'cobro';
  if not found then return; end if;
  if exists (select 1 from transacciones where proveedor = p_proveedor and id_externo = p_id_pago and tipo = 'reembolso') then return; end if;
  insert into transacciones (orden_id, academia_id, proveedor, id_externo, tipo, moneda, monto_bruto_centavos, neto_creador_centavos, payload)
  values (t.orden_id, t.academia_id, t.proveedor, p_id_pago, 'reembolso', t.moneda, -t.monto_bruto_centavos, -t.neto_creador_centavos, p_payload)
  returning id into v_tx;
  update ordenes set estado = 'reembolsada' where id = t.orden_id;
  update inscripciones set estado = 'revocada' where orden_id = t.orden_id;
  if t.academia_id is not null and t.neto_creador_centavos > 0 then
    insert into movimientos_saldo (academia_id, transaccion_id, tipo, moneda, monto_centavos, estado, disponible_desde, descripcion)
    values (t.academia_id, v_tx, 'reembolso', t.moneda, -t.neto_creador_centavos, 'disponible', now(), 'Reembolso');
  end if;
end $$;

create or replace function public.actualizar_suscripcion(p_proveedor proveedor_pago, p_id_externo text, p_estado estado_suscripcion, p_periodo_fin timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare s suscripciones%rowtype;
begin
  update suscripciones set estado = p_estado, periodo_fin = coalesce(p_periodo_fin, periodo_fin)
   where proveedor = p_proveedor and id_externo = p_id_externo
  returning * into s;
  -- Si se cae un plan de creador, la academia vuelve al plan gratuito
  if found and s.academia_id is not null and p_estado in ('cancelada', 'expirada') then
    update academias set plan_id = (select id from planes where slug = 'creador-gratis') where id = s.academia_id;
  end if;
end $$;

-- Cron: libera saldo retenido vencido
create or replace function public.liberar_saldo_retenido()
returns int language sql security definer set search_path = public as $$
  with u as (update movimientos_saldo set estado = 'disponible' where estado = 'retenido' and disponible_desde <= now() returning 1)
  select count(*)::int from u
$$;

revoke execute on function public.aplicar_pago_aprobado(uuid, text, bigint, text, bigint, bigint, bigint, int, text, timestamptz, jsonb) from public, anon, authenticated;
revoke execute on function public.aplicar_reembolso(proveedor_pago, text, jsonb) from public, anon, authenticated;
revoke execute on function public.actualizar_suscripcion(proveedor_pago, text, estado_suscripcion, timestamptz) from public, anon, authenticated;
revoke execute on function public.liberar_saldo_retenido() from public, anon, authenticated;
grant execute on function public.crear_orden_curso(uuid, proveedor_pago) to authenticated;
grant execute on function public.crear_orden_plan(uuid, proveedor_pago, text, uuid) to authenticated;

