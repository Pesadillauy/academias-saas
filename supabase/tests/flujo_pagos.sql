-- Prueba de humo de pagos: orden → pago aprobado (idempotente) → saldo → reembolso → suscripción.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'd@t.com'), ('00000000-0000-0000-0000-00000000000b', 'a@t.com');
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into academias (id, slug, nombre, propietario_id, plan_id, verificada)
values ('10000000-0000-0000-0000-000000000001', 'fade-lab', 'Fade Lab', '00000000-0000-0000-0000-00000000000a', (select id from planes where slug='creador-pro'), true);
insert into cursos (id, academia_id, rubro_id, slug, titulo, modelo_acceso, precio_centavos, moneda, estado)
values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', (select id from rubros where slug='barberia'), 'fade', 'Fade', 'pago_unico', 10000, 'USD', 'publicado');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select id as orden_id, monto_centavos from crear_orden_curso('20000000-0000-0000-0000-000000000001', 'demo') \gset
select 'acceso antes de pagar' as chk, tiene_acceso_curso('20000000-0000-0000-0000-000000000001');
reset role;
-- webhook (service role): Creador Pro = 15 %, proveedor cobra 5 USD
select aplicar_pago_aprobado(:'orden_id', 'pago-1', 10000, 'USD', 500, 1500, 8000, 1500) is not null as aplicado;
select aplicar_pago_aprobado(:'orden_id', 'pago-1', 10000, 'USD', 500, 1500, 8000, 1500) is not null as reintento_idempotente;
select 'transacciones' as chk, count(*) from transacciones;
select academia_id is not null as con_academia, retenido_centavos, disponible_centavos from saldos_academia;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select 'acceso después de pagar' as chk, tiene_acceso_curso('20000000-0000-0000-0000-000000000001');
reset role;
do $$ begin perform aplicar_pago_aprobado((select id from ordenes limit 1), 'pago-2', 1, 'USD', 0, 0, 0, 0); raise notice 'ERROR: aceptó monto distinto';
exception when others then raise notice 'OK monto distinto rechazado: %', sqlerrm; end $$;
select aplicar_reembolso('demo', 'pago-1');
select 'tras reembolso' as chk, (select estado from ordenes) orden, (select estado from inscripciones) inscripcion, (select sum(monto_centavos) from movimientos_saldo) saldo_neto;

-- Suscripción de alumno al plan Pro
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select id as orden_plan from crear_orden_plan((select id from planes where slug='alumno-pro'), 'stripe', 'USD') \gset
reset role;
select aplicar_pago_aprobado(:'orden_plan', 'in_1', 900, 'USD', 0, 900, 0, 10000, 'sub_1', null) is not null as sus_ok;
select 'suscripcion' as chk, estado, periodo_fin > now() as vigente from suscripciones;
select 'tiene_sus' as chk, tiene_suscripcion_alumno_activa('00000000-0000-0000-0000-00000000000b');
select actualizar_suscripcion('stripe', 'sub_1', 'cancelada', null);
select 'tras cancelar' as chk, tiene_suscripcion_alumno_activa('00000000-0000-0000-0000-00000000000b');
rollback;
