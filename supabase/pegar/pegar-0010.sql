-- PulsoLook: cuentas de cobro y retiros (migración 0010).
-- Pegar completo en Supabase > SQL Editor y tocar Run. Si ya está aplicada, no cambia nada.
do $pulso$
begin
if to_regclass('public.cuentas_cobro') is not null then
 raise notice 'La 0010 ya estaba aplicada';
else
execute $mig$
-- =============================================================================
-- 0010 · Cuentas de cobro y retiros seguros
--   El libro (movimientos_saldo) y los retiros (liquidaciones) existen desde 0001.
--   Acá se agrega la cuenta de cobro verificada y se cierran los huecos del circuito:
--   el saldo baja al pagar, no se retira de más y el libro no se reescribe.
--   Reglas por plan (comisión, retención, frecuencia) y mínimos por moneda son datos.
--   (0009 está reservada para publicaciones.)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Cuentas de cobro
--    Son de la academia: todo docente tiene al menos una (tipo 'personal').
--    Los datos no se editan: para cambiarlos se desactiva la cuenta y se carga otra,
--    así una cuenta verificada nunca apunta a un número que nadie revisó.
-- -----------------------------------------------------------------------------
create type public.estado_cuenta_cobro as enum ('pendiente', 'verificada', 'rechazada');

create table public.cuentas_cobro (
  id                uuid primary key default gen_random_uuid(),
  academia_id       uuid not null references public.academias on delete restrict,
  titular           text not null check (length(trim(titular)) between 2 and 120),
  documento_fiscal  text not null check (length(trim(documento_fiscal)) between 5 and 40),  -- RUT / CUIT / CPF / CI
  banco             text not null check (length(trim(banco)) between 2 and 80),
  tipo_cuenta       text not null check (tipo_cuenta in ('caja_ahorro', 'cuenta_corriente', 'billetera', 'otra')),
  numero_o_alias    text not null check (length(trim(numero_o_alias)) between 3 and 80),
  moneda            text not null check (moneda ~ '^[A-Z]{3}$'),
  estado            public.estado_cuenta_cobro not null default 'pendiente',
  motivo_rechazo    text,
  activa            boolean not null default true,
  revisada_por      uuid references public.perfiles on delete set null,
  revisada_en       timestamptz,
  creado_en         timestamptz not null default now()
);
create index on public.cuentas_cobro (academia_id);
create unique index cuentas_cobro_sin_repetir on public.cuentas_cobro (academia_id, moneda, lower(banco), lower(numero_o_alias)) where activa;

alter table public.cuentas_cobro enable row level security;
revoke all on public.cuentas_cobro from public, anon, authenticated;
grant select on public.cuentas_cobro to authenticated;
grant insert (academia_id, titular, documento_fiscal, banco, tipo_cuenta, numero_o_alias, moneda) on public.cuentas_cobro to authenticated;
grant update (activa) on public.cuentas_cobro to authenticated;

create policy "cuentas de cobro: ver" on public.cuentas_cobro for select to authenticated
  using (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]) or public.es_admin());
create policy "cuentas de cobro: cargar" on public.cuentas_cobro for insert to authenticated
  with check (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]));
create policy "cuentas de cobro: activar o desactivar" on public.cuentas_cobro for update to authenticated
  using (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]))
  with check (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]));

create function public.revisar_cuenta_cobro(p_cuenta uuid, p_aprobar boolean, p_motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  update cuentas_cobro
     set estado = case when p_aprobar then 'verificada' else 'rechazada' end::estado_cuenta_cobro,
         motivo_rechazo = case when p_aprobar then null else p_motivo end,
         revisada_por = auth.uid(), revisada_en = now()
   where id = p_cuenta;
  if not found then raise exception 'Cuenta de cobro inexistente'; end if;
end $$;
revoke execute on function public.revisar_cuenta_cobro(uuid, boolean, text) from public, anon;
grant execute on function public.revisar_cuenta_cobro(uuid, boolean, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Saldo: lo ya pagado se resta de lo disponible
--    Antes el pago se anotaba como 'liquidado' y la vista no lo descontaba,
--    así que el mismo saldo se podía volver a retirar.
-- -----------------------------------------------------------------------------
create or replace view public.saldos_academia with (security_invoker = true) as
select
  academia_id,
  moneda,
  coalesce(sum(monto_centavos) filter (where estado = 'retenido' and disponible_desde >  now()), 0) as retenido_centavos,
  coalesce(sum(monto_centavos) filter (where estado in ('disponible', 'liquidado') or (estado = 'retenido' and disponible_desde <= now())), 0) as disponible_centavos,
  coalesce(-sum(monto_centavos) filter (where tipo = 'liquidacion' and estado = 'liquidado'), 0) as liquidado_centavos
from public.movimientos_saldo
group by academia_id, moneda;

-- -----------------------------------------------------------------------------
-- 3. Libro inmutable: solo se agrega. El único cambio permitido es retenido → disponible.
-- -----------------------------------------------------------------------------
create function public.proteger_movimientos_saldo()
returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    if old.estado = 'retenido' and new.estado = 'disponible'
       and to_jsonb(new) - 'estado' = to_jsonb(old) - 'estado' then
      return new;
    end if;
  end if;
  raise exception 'El libro de saldo no se modifica: registrá un movimiento de ajuste';
end $$;
create trigger movimientos_inmutables before update or delete on public.movimientos_saldo
  for each row execute function public.proteger_movimientos_saldo();
create trigger movimientos_sin_vaciar before truncate on public.movimientos_saldo
  for each statement execute function public.proteger_movimientos_saldo();

-- Una venta y su reembolso son transacciones distintas; cada una se anota una sola vez.
create unique index movimientos_una_vez_por_transaccion on public.movimientos_saldo (transaccion_id, tipo) where transaccion_id is not null;
create unique index movimientos_una_vez_por_liquidacion on public.movimientos_saldo (liquidacion_id) where tipo = 'liquidacion';

-- -----------------------------------------------------------------------------
-- 4. Reglas por plan y mínimos por moneda
-- -----------------------------------------------------------------------------
alter table public.planes
  add column dias_retencion     int not null default 14 check (dias_retencion between 0 and 90),
  add column dias_entre_retiros int not null default 30 check (dias_entre_retiros between 0 and 90);

update public.planes set comision_bps = 2000, dias_entre_retiros = 30, beneficios = '["1 curso publicado","Vivos hasta 10 personas","Comisión 20 %","Retiro mensual"]' where slug = 'creador-gratis';
update public.planes set comision_bps = 1000, dias_entre_retiros = 15, beneficios = '["10 cursos","Vivos hasta 50 con grabación","Comisión 10 %","Retiro quincenal"]' where slug = 'creador-pro';
update public.planes set comision_bps = 800,  dias_entre_retiros = 7,  beneficios = '["Cursos ilimitados","Hasta 10 docentes","Marca propia y certificados","Destacado en catálogo","Comisión 8 %","Retiro semanal"]' where slug = 'academia-estudio';

-- Equivalentes aproximados a USD 50. Una moneda sin fila no tiene mínimo.
create table public.minimos_retiro (
  moneda          text primary key check (moneda ~ '^[A-Z]{3}$'),
  monto_centavos  bigint not null check (monto_centavos >= 0)
);
insert into public.minimos_retiro (moneda, monto_centavos) values
  ('USD', 5000), ('EUR', 4500), ('UYU', 200000), ('ARS', 7500000), ('BRL', 27000),
  ('MXN', 90000), ('CLP', 4500000), ('COP', 20000000), ('PEN', 18000), ('PYG', 35000000);
alter table public.minimos_retiro enable row level security;
revoke all on public.minimos_retiro from public, anon, authenticated;
grant select, insert, update, delete on public.minimos_retiro to authenticated;
create policy "minimos: leer" on public.minimos_retiro for select to authenticated using (true);
create policy "minimos: admin escribe" on public.minimos_retiro for all to authenticated using (public.es_admin()) with check (public.es_admin());

-- La retención de cada venta sale del plan de la academia al momento del cobro.
create function public.fijar_retencion()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select now() + make_interval(days => p.dias_retencion) into new.disponible_desde
    from academias a join planes p on p.id = a.plan_id where a.id = new.academia_id;
  return new;
end $$;
create trigger movimientos_retencion before insert on public.movimientos_saldo
  for each row when (new.tipo = 'venta') execute function public.fijar_retencion();

-- -----------------------------------------------------------------------------
-- 5. Reembolsos y contracargos
--    El descuento acompaña a su venta: si está retenida resta de lo retenido; si ya se
--    liberó resta de lo disponible, y si ya se pagó deja saldo negativo a compensar.
-- -----------------------------------------------------------------------------
drop function public.aplicar_reembolso(proveedor_pago, text, jsonb);
create function public.aplicar_reembolso(p_proveedor proveedor_pago, p_id_pago text, p_payload jsonb default null, p_tipo tipo_transaccion default 'reembolso')
returns void language plpgsql security definer set search_path = public as $$
declare t transacciones%rowtype; v movimientos_saldo%rowtype; v_tx uuid;
begin
  if p_tipo = 'cobro' then raise exception 'Tipo inválido'; end if;
  select * into t from transacciones where proveedor = p_proveedor and id_externo = p_id_pago and tipo = 'cobro' for update;
  if not found then return; end if;
  -- Un pago se devuelve una sola vez, sea por reembolso o por contracargo.
  if exists (select 1 from transacciones where proveedor = p_proveedor and id_externo = p_id_pago and tipo <> 'cobro') then return; end if;
  insert into transacciones (orden_id, academia_id, proveedor, id_externo, tipo, moneda, monto_bruto_centavos, comision_plataforma_centavos, neto_creador_centavos, payload)
  values (t.orden_id, t.academia_id, t.proveedor, p_id_pago, p_tipo, t.moneda, -t.monto_bruto_centavos, -t.comision_plataforma_centavos, -t.neto_creador_centavos, p_payload)
  returning id into v_tx;
  update ordenes set estado = 'reembolsada' where id = t.orden_id;
  update inscripciones set estado = 'revocada' where orden_id = t.orden_id;
  select * into v from movimientos_saldo where transaccion_id = t.id and tipo = 'venta' for update;
  if found then
    insert into movimientos_saldo (academia_id, transaccion_id, tipo, moneda, monto_centavos, estado, disponible_desde, descripcion)
    values (v.academia_id, v_tx, 'reembolso', v.moneda, -v.monto_centavos, v.estado, v.disponible_desde,
            case when p_tipo = 'contracargo' then 'Contracargo' else 'Reembolso' end);
  end if;
end $$;
revoke execute on function public.aplicar_reembolso(proveedor_pago, text, jsonb, tipo_transaccion) from public, anon, authenticated;
grant execute on function public.aplicar_reembolso(proveedor_pago, text, jsonb, tipo_transaccion) to service_role;

-- -----------------------------------------------------------------------------
-- 6. Retiros (liquidaciones): solicitada → aprobada → procesando → pagada, o rechazada
-- -----------------------------------------------------------------------------
alter type public.estado_liquidacion add value 'aprobada' before 'procesando';

alter table public.liquidaciones
  add column cuenta_cobro_id  uuid references public.cuentas_cobro on delete restrict,
  add column comprobante_ruta text check (length(comprobante_ruta) <= 300);  -- bucket privado 'comprobantes'
create index on public.liquidaciones (cuenta_cobro_id);

-- Corre con los permisos de quien pide: quien no es de la academia no averigua su saldo.
create function public.validar_liquidacion()
returns trigger language plpgsql set search_path = public as $$
declare c cuentas_cobro%rowtype; v_disponible bigint; v_comprometido bigint; v_minimo bigint; v_dias int; v_ultimo timestamptz;
begin
  -- Un retiro a la vez por academia: dos pedidos simultáneos no ven el mismo saldo.
  perform pg_advisory_xact_lock(hashtextextended('saldo:' || new.academia_id, 0));

  select * into c from cuentas_cobro
   where id = new.cuenta_cobro_id and academia_id = new.academia_id and activa and estado = 'verificada';
  if not found then raise exception 'Elegí una cuenta de cobro verificada'; end if;
  if c.moneda <> new.moneda then raise exception 'La cuenta de cobro es en %, no en %', c.moneda, new.moneda; end if;

  select disponible_centavos into v_disponible from saldos_academia
   where academia_id = new.academia_id and moneda = new.moneda;
  select coalesce(sum(monto_centavos), 0) into v_comprometido from liquidaciones
   where academia_id = new.academia_id and moneda = new.moneda and estado not in ('pagada', 'rechazada');
  if new.monto_centavos > coalesce(v_disponible, 0) - v_comprometido then
    raise exception 'El monto supera tu saldo disponible';
  end if;

  select monto_centavos into v_minimo from minimos_retiro where moneda = new.moneda;
  if new.monto_centavos < v_minimo then
    raise exception 'El retiro mínimo es % %', new.moneda, trim(to_char(v_minimo / 100.0, '999999999990D00'));
  end if;

  select p.dias_entre_retiros into v_dias from academias a join planes p on p.id = a.plan_id where a.id = new.academia_id;
  select max(creado_en) into v_ultimo from liquidaciones
   where academia_id = new.academia_id and moneda = new.moneda and estado <> 'rechazada';
  if v_ultimo + make_interval(days => coalesce(v_dias, 30)) > now() then
    raise exception 'Tu plan permite un retiro cada % días. El próximo es desde el %', coalesce(v_dias, 30),
      to_char(v_ultimo + make_interval(days => coalesce(v_dias, 30)), 'DD/MM/YYYY');
  end if;

  -- Copia de los datos: el retiro conserva a dónde se pagó.
  new.destino := jsonb_build_object('banco', c.banco, 'tipo_cuenta', c.tipo_cuenta, 'numero_o_alias', c.numero_o_alias,
                                    'titular', c.titular, 'documento_fiscal', c.documento_fiscal);
  return new;
end $$;
create trigger liquidaciones_validar before insert on public.liquidaciones
  for each row execute function public.validar_liquidacion();

create function public.proteger_liquidacion()
returns trigger language plpgsql as $$
begin
  -- A un retiro cerrado solo se le puede adjuntar el comprobante.
  if old.estado in ('pagada', 'rechazada') and to_jsonb(new) - 'comprobante_ruta' <> to_jsonb(old) - 'comprobante_ruta' then
    raise exception 'Este retiro ya está cerrado (%)', old.estado;
  end if;
  if new.estado < old.estado then raise exception 'Un retiro no vuelve a un estado anterior'; end if;
  if (new.academia_id, new.moneda, new.monto_centavos, new.destino, new.cuenta_cobro_id, new.creado_en)
     is distinct from (old.academia_id, old.moneda, old.monto_centavos, old.destino, old.cuenta_cobro_id, old.creado_en) then
    raise exception 'Los datos del retiro no se modifican: rechazalo y pedí otro';
  end if;
  return new;
end $$;
create trigger liquidaciones_proteger before update on public.liquidaciones
  for each row execute function public.proteger_liquidacion();

revoke insert, update, delete, truncate on public.liquidaciones from public, anon, authenticated;
grant insert (academia_id, moneda, monto_centavos, cuenta_cobro_id) on public.liquidaciones to authenticated;
grant update (estado, notas) on public.liquidaciones to authenticated;

-- 'pagada' solo se alcanza con marcar_liquidacion_pagada, que además descuenta el saldo.
drop policy "liquidaciones: admin gestiona" on public.liquidaciones;
create policy "liquidaciones: admin gestiona" on public.liquidaciones for update to authenticated
  using (public.es_admin()) with check (public.es_admin() and estado <> 'pagada');

create or replace function public.marcar_liquidacion_pagada(p_liquidacion uuid, p_referencia text)
returns void language plpgsql security definer set search_path = public as $$
declare l liquidaciones%rowtype; v_disponible bigint;
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  select * into l from liquidaciones where id = p_liquidacion;
  if not found then raise exception 'Liquidación inexistente'; end if;
  perform pg_advisory_xact_lock(hashtextextended('saldo:' || l.academia_id, 0));
  select * into l from liquidaciones where id = p_liquidacion for update;
  if l.estado = 'pagada' then return; end if;
  if l.estado not in ('aprobada', 'procesando') then raise exception 'Solo se pagan retiros aprobados (este está %)', l.estado; end if;

  -- Pudo entrar un reembolso entre el pedido y el pago.
  select disponible_centavos into v_disponible from saldos_academia where academia_id = l.academia_id and moneda = l.moneda;
  if l.monto_centavos > coalesce(v_disponible, 0) then raise exception 'El saldo ya no alcanza para este retiro: rechazalo'; end if;
  if exists (select 1 from cuentas_cobro where id = l.cuenta_cobro_id and estado <> 'verificada') then
    raise exception 'La cuenta de cobro ya no está verificada';
  end if;

  update liquidaciones set estado = 'pagada', pagada_en = now(), referencia_externa = p_referencia where id = l.id;
  insert into movimientos_saldo (academia_id, liquidacion_id, tipo, moneda, monto_centavos, estado, disponible_desde, descripcion)
  values (l.academia_id, l.id, 'liquidacion', l.moneda, -l.monto_centavos, 'liquidado', now(), 'Retiro pagado');
end $$;
revoke execute on function public.marcar_liquidacion_pagada(uuid, text) from public, anon;

-- Lote: se pagan todos o ninguno.
create function public.liquidar_lote(p_liquidaciones uuid[], p_referencia text)
returns int language plpgsql security definer set search_path = public as $$
declare v_id uuid; n int := 0;
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  for v_id in select id from liquidaciones where id = any (p_liquidaciones) order by academia_id, id loop
    perform marcar_liquidacion_pagada(v_id, p_referencia);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.liquidar_lote(uuid[], text) from public, anon;
grant execute on function public.liquidar_lote(uuid[], text) to authenticated;

create function public.adjuntar_comprobante(p_liquidacion uuid, p_ruta text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  update liquidaciones set comprobante_ruta = p_ruta
   where id = p_liquidacion and estado = 'pagada' and p_ruta like academia_id::text || '/%';
  if not found then raise exception 'El comprobante se adjunta a un retiro pagado'; end if;
end $$;
revoke execute on function public.adjuntar_comprobante(uuid, text) from public, anon;
grant execute on function public.adjuntar_comprobante(uuid, text) to authenticated;

-- Comprobantes: ruta <academia_id>/<archivo>. Los sube el admin; los ve también el propietario.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes', 'comprobantes', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "comprobantes: admin sube" on storage.objects for insert to authenticated
  with check (bucket_id = 'comprobantes' and public.es_admin());
create policy "comprobantes: ver" on storage.objects for select to authenticated
  using (bucket_id = 'comprobantes' and (public.es_admin() or (storage.foldername(name))[1] in (
    select m.academia_id::text from public.academia_miembros m where m.perfil_id = auth.uid() and m.rol = 'propietario')));

-- Igual que en 0004, contando también los retiros aprobados.
create or replace function public.metricas_admin()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  return jsonb_build_object(
    'usuarios', (select count(*) from perfiles),
    'academias', (select count(*) from academias),
    'cursos_publicados', (select count(*) from cursos where estado = 'publicado'),
    'cursos_en_revision', (select count(*) from cursos where estado = 'en_revision'),
    'inscripciones', (select count(*) from inscripciones where estado = 'activa'),
    'entregas_pendientes', (select count(*) from entregas where estado = 'pendiente'),
    'suscripciones_activas', (select count(*) from suscripciones where estado = 'activa'),
    'liquidaciones_pendientes', (select count(*) from liquidaciones where estado not in ('pagada', 'rechazada')),
    'ingresos', (select coalesce(jsonb_object_agg(moneda, jsonb_build_object('bruto', bruto, 'plataforma', plataforma)), '{}'::jsonb)
                 from (select moneda, sum(monto_bruto_centavos) bruto, sum(comision_plataforma_centavos) plataforma from transacciones group by moneda) t)
  );
end $$;

notify pgrst, 'reload schema';
$mig$;
end if;
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ('0010','cuentas_cobro') on conflict (version) do nothing;
end $pulso$;
select to_regclass('public.cuentas_cobro') is not null as cuentas_de_cobro,
       to_regclass('public.minimos_retiro') is not null as minimos,
       to_regprocedure('public.liquidar_lote(uuid[],text)') is not null as retiros;
