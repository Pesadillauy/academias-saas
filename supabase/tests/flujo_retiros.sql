-- Prueba de cuentas de cobro y retiros. Corta en el primer resultado inesperado.
-- Requiere los permisos por defecto de Supabase sobre el esquema public.
\set ON_ERROR_STOP 1
begin;
create function pg_temp.falla(p_sql text, p_mensaje text) returns text language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm not like '%' || p_mensaje || '%' then raise exception 'Falló por otro motivo: % (se esperaba %)', sqlerrm, p_mensaje; end if;
    return 'OK rechazado: ' || sqlerrm;
  end;
  raise exception 'ERROR: se aceptó %', p_sql;
end $$;
create function pg_temp.igual(p_que text, a bigint, b bigint) returns text language plpgsql as $$
begin if a is distinct from b then raise exception 'ERROR %: % en vez de %', p_que, a, b; end if; return 'OK ' || p_que || ' = ' || a; end $$;
create function pg_temp.soy(p uuid) returns text language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;
create function pg_temp.disponible() returns bigint language sql as $$
  select disponible_centavos::bigint from saldos_academia where moneda = 'UYU' $$;

\set docente '''00000000-0000-0000-0000-00000000000a'''
\set otro '''00000000-0000-0000-0000-00000000000b'''
\set admin '''00000000-0000-0000-0000-00000000000c'''
\set academia '''10000000-0000-0000-0000-000000000001'''
insert into auth.users (id, email) values (:docente, 'd@t.com'), (:otro, 'o@t.com'), (:admin, 'x@t.com');
update perfiles set rol = 'admin' where id = :admin;
insert into academias (id, slug, nombre, propietario_id, plan_id)
values (:academia, 'fade-lab', 'Fade Lab', :docente, (select id from planes where slug = 'creador-pro'));
insert into cursos (id, academia_id, rubro_id, slug, titulo, modelo_acceso, precio_centavos, moneda, estado)
values ('20000000-0000-0000-0000-000000000001', :academia, (select id from rubros where slug = 'barberia'), 'fade', 'Fade', 'pago_unico', 1000000, 'UYU', 'publicado');

create function pg_temp.pedir(p_monto bigint, p_cuenta uuid) returns uuid language sql as $$
  insert into liquidaciones (academia_id, moneda, monto_centavos, cuenta_cobro_id)
  values ('10000000-0000-0000-0000-000000000001', 'UYU', p_monto, p_cuenta) returning id $$;

-- Comisiones y frecuencia por plan
select pg_temp.igual('comisión de ' || slug, comision_bps, case slug when 'creador-gratis' then 2000 when 'creador-pro' then 1000 else 800 end) from planes where audiencia = 'creador';

-- Venta por las RPC de pagos: neto 800000, retenida 14 días
set local role authenticated;
select pg_temp.soy(:otro);
select id as orden from crear_orden_curso('20000000-0000-0000-0000-000000000001', 'demo') \gset
reset role;
select aplicar_pago_aprobado(:'orden', 'pago-1', 1000000, 'UYU', 50000, 150000, 800000, 1500) is not null as venta;
select pg_temp.igual('días de retención', (select extract(day from disponible_desde - creado_en)::bigint from movimientos_saldo), 14);
-- Saldo ya liberado, además de la venta retenida
insert into movimientos_saldo (academia_id, tipo, moneda, monto_centavos, estado, disponible_desde) values (:academia, 'ajuste', 'UYU', 500000, 'disponible', now());

-- Cuenta de cobro: la carga el propietario, la verifica solo el admin
set local role authenticated;
select pg_temp.soy(:docente);
insert into cuentas_cobro (academia_id, titular, documento_fiscal, banco, tipo_cuenta, numero_o_alias, moneda)
values (:academia, 'Ana Docente', '210000000012', 'BROU', 'caja_ahorro', '001-123456', 'UYU') returning id as cuenta \gset
select pg_temp.falla(format('update cuentas_cobro set estado = ''verificada'' where id = %L', :'cuenta'), 'permission denied');
select pg_temp.falla(format('update cuentas_cobro set numero_o_alias = ''999'' where id = %L', :'cuenta'), 'permission denied');
select pg_temp.falla(format('select revisar_cuenta_cobro(%L, true)', :'cuenta'), 'Solo administradores');
select pg_temp.falla(format('select pg_temp.pedir(300000, %L)', :'cuenta'), 'cuenta de cobro verificada');
select pg_temp.soy(:otro);
select pg_temp.igual('cuentas que ve otro usuario', (select count(*) from cuentas_cobro), 0);
select pg_temp.falla(format('insert into cuentas_cobro (academia_id, titular, documento_fiscal, banco, tipo_cuenta, numero_o_alias, moneda) values (%L, ''Intruso'', ''12345'', ''BROU'', ''otra'', ''666'', ''UYU'')', :academia), 'row-level security');
select pg_temp.soy(:admin);
select revisar_cuenta_cobro(:'cuenta', true);
select pg_temp.soy(:otro);
select pg_temp.falla(format('select pg_temp.pedir(300000, %L)', :'cuenta'), 'cuenta de cobro verificada');

-- Pedido: ni de más, ni por debajo del mínimo, ni antes de tiempo, ni dos veces el mismo saldo
select pg_temp.soy(:docente);
select pg_temp.falla(format('select pg_temp.pedir(500001, %L)', :'cuenta'), 'supera tu saldo');
select pg_temp.falla(format('select pg_temp.pedir(199999, %L)', :'cuenta'), 'El retiro mínimo es UYU 2000.00');
select pg_temp.pedir(300000, :'cuenta') as retiro \gset
select pg_temp.falla(format('select pg_temp.pedir(200000, %L)', :'cuenta'), 'un retiro cada 15 días');
reset role;
update planes set dias_entre_retiros = 0 where slug = 'creador-pro';
set local role authenticated;
select pg_temp.falla(format('select pg_temp.pedir(200001, %L)', :'cuenta'), 'supera tu saldo');
select pg_temp.pedir(200000, :'cuenta') as retiro_2 \gset
select destino from liquidaciones where id = :'retiro';
select pg_temp.falla(format('select marcar_liquidacion_pagada(%L, ''X'')', :'retiro'), 'Solo administradores');

-- Admin: aprobar, liquidar en lote; el saldo baja una sola vez
select pg_temp.soy(:admin);
select pg_temp.falla(format('select marcar_liquidacion_pagada(%L, ''TRF'')', :'retiro'), 'Solo se pagan retiros aprobados');
select pg_temp.falla(format('update liquidaciones set estado = ''pagada'' where id = %L', :'retiro'), 'row-level security');
update liquidaciones set estado = 'aprobada' where id = :'retiro';
select pg_temp.falla(format('select liquidar_lote(array[%L, %L]::uuid[], ''LOTE'')', :'retiro', :'retiro_2'), 'Solo se pagan retiros aprobados');
select pg_temp.igual('pagados de un lote con error', (select count(*) from liquidaciones where estado = 'pagada'), 0);
update liquidaciones set estado = 'procesando' where id = :'retiro';
select pg_temp.falla(format('update liquidaciones set estado = ''aprobada'' where id = %L', :'retiro'), 'estado anterior');
select pg_temp.igual('retiros del lote', liquidar_lote(array[:'retiro']::uuid[], 'LOTE-1'), 1);
select marcar_liquidacion_pagada(:'retiro', 'LOTE-1');
select pg_temp.igual('disponible después de pagar', pg_temp.disponible(), 200000);
select pg_temp.falla(format('update liquidaciones set estado = ''rechazada'' where id = %L', :'retiro'), 'ya está cerrado');
select pg_temp.falla(format('select adjuntar_comprobante(%L, ''otra-academia/x.pdf'')', :'retiro'), 'retiro pagado');
select adjuntar_comprobante(:'retiro', '10000000-0000-0000-0000-000000000001/x.pdf');
update liquidaciones set estado = 'aprobada' where id = :'retiro_2';
reset role;

-- Reembolso de una venta retenida: resta de lo retenido, no de lo disponible, y una sola vez
select aplicar_reembolso('demo', 'pago-1');
select aplicar_reembolso('demo', 'pago-1', null, 'contracargo');
select pg_temp.igual('movimientos de la venta y su reembolso', (select count(*) from movimientos_saldo where transaccion_id is not null), 2);
select pg_temp.igual('retenido tras el reembolso', (select retenido_centavos::bigint from saldos_academia where moneda = 'UYU'), 0);
select pg_temp.igual('disponible tras el reembolso', pg_temp.disponible(), 200000);

-- Contracargo de una venta ya liberada: frena un pago sin saldo y deja deuda
set local role authenticated;
select pg_temp.soy(:admin);
select id as orden_2 from crear_orden_curso('20000000-0000-0000-0000-000000000001', 'demo') \gset
reset role;
update planes set dias_retencion = 0 where slug = 'creador-pro';
select aplicar_pago_aprobado(:'orden_2', 'pago-2', 1000000, 'UYU', 50000, 150000, 800000, 1500) is not null as venta;
select pg_temp.igual('movimientos liberados', liberar_saldo_retenido(), 1);
insert into movimientos_saldo (academia_id, tipo, moneda, monto_centavos, estado, disponible_desde) values (:academia, 'ajuste', 'UYU', -500000, 'disponible', now());
select aplicar_reembolso('demo', 'pago-2', null, 'contracargo');
select pg_temp.igual('saldo negativo a compensar', pg_temp.disponible(), -300000);
set local role authenticated;
select pg_temp.falla(format('select marcar_liquidacion_pagada(%L, ''TRF-3'')', :'retiro_2'), 'ya no alcanza');
update liquidaciones set estado = 'rechazada', notas = 'Contracargo' where id = :'retiro_2';
reset role;

-- Libro inmutable, incluso para el dueño de la base
select pg_temp.falla('update movimientos_saldo set monto_centavos = 1', 'no se modifica');
select pg_temp.falla('delete from movimientos_saldo', 'no se modifica');
select pg_temp.falla('truncate movimientos_saldo', 'no se modifica');
rollback;
