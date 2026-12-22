-- Prueba de humo de 0075: datos de la empresa y qué se factura cada mes.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'docente@test.com'), ('00000000-0000-0000-0000-00000000000c', 'compra@test.com'), ('00000000-0000-0000-0000-00000000000d', 'admin@test.com');
alter table perfiles disable trigger user;
update perfiles set rol = 'admin' where id = '00000000-0000-0000-0000-00000000000d';
update perfiles set nombre = 'Ana' where id = '00000000-0000-0000-0000-00000000000c';
alter table perfiles enable trigger user;
grant usage on schema public to anon, authenticated;
create function pg_temp.falla(q text, que text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK % : %', que, sqlerrm; return; end;
  raise exception 'ERROR: se permitió %', que;
end $$;
create function pg_temp.es(obtenido text, esperado text, que text) returns void language plpgsql as $$
begin if obtenido is distinct from esperado then raise exception 'ERROR %: % en vez de %', que, obtenido, esperado; end if; raise notice 'OK %', que; end $$;
create function pg_temp.soy(c text) returns void language sql as $$ select set_config('request.jwt.claim.sub', case when c = '' then '' else '00000000-0000-0000-0000-00000000000' || c end, true) $$;
create function pg_temp.mes(d date) returns text language sql as $$
  select coalesce(string_agg(concepto || ' ' || receptor || ' ' || coalesce(documento, '-') || ' ' || operaciones || ' ' || importe_centavos, ' | ' order by concepto, fecha, importe_centavos), 'nada') from public.facturacion(d) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into academias (id, plan_id, propietario_id, slug, nombre, datos_vendedor) values ('00000000-0000-0000-0000-0000000000f1', (select id from planes where audiencia = 'creador' limit 1), '00000000-0000-0000-0000-00000000000a', 'corte', 'Corte', '{"razon":"Docente SRL","identificacion":"210000000018"}');
insert into cursos (id, academia_id, rubro_id, slug, titulo, modelo_acceso) values ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f1', (select id from rubros limit 1), 'uno', 'Uno', 'gratis');
insert into ordenes (id, comprador_id, tipo, curso_id, plan_id, academia_id, proveedor, moneda, monto_centavos) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000c', 'curso', '00000000-0000-0000-0000-0000000000f2', null, '00000000-0000-0000-0000-0000000000f1', 'mercadopago', 'UYU', 100000),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000c', 'suscripcion', null, (select id from planes where audiencia = 'alumno' limit 1), null, 'mercadopago', 'UYU', 39000);
insert into transacciones (orden_id, academia_id, proveedor, id_externo, tipo, moneda, monto_bruto_centavos, comision_plataforma_centavos, ocurrida_en) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1', 'demo', 'd1', 'cobro', 'UYU', 100000, 15000, '2027-03-02 12:00-03'),
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1', 'mercadopago', 'viejo', 'cobro', 'UYU', 100000, 15000, '2027-02-20 12:00-03'),
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1', 'mercadopago', 'viejo', 'reembolso', 'UYU', -100000, -15000, '2027-03-03 12:00-03'),
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1', 'mercadopago', 'a', 'cobro', 'UYU', 100000, 15000, '2027-03-10 12:00-03'),
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1', 'mercadopago', 'b', 'cobro', 'UYU', 100000, 15000, '2027-03-31 23:30-03'),
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000f1', 'mercadopago', 'a', 'reembolso', 'UYU', -100000, -15000, '2027-04-01 00:10-03'),
  ('00000000-0000-0000-0000-0000000000e2', null, 'mercadopago', 'p', 'cobro', 'UYU', 39000, 39000, '2027-03-10 12:00-03'),
  ('00000000-0000-0000-0000-0000000000e2', null, 'mercadopago', 'p', 'reembolso', 'UYU', -39000, 0, '2027-03-12 12:00-03');

set local role authenticated;
select pg_temp.soy('a');
select pg_temp.falla($$select * from facturacion('2027-03-01')$$, 'ver la facturación sin ser admin');
select pg_temp.falla($$insert into empresa (razon_social, rut, domicilio, correo) values ('Otra', '210000000018', 'Calle 1234', 'a@b.uy')$$, 'cargar la empresa sin ser admin');
select pg_temp.soy('d');
select pg_temp.es(pg_temp.mes('2027-03-15'), 'comision_curso Corte 210000000018 3 30000 | plan Ana - 1 39000 | plan Ana - 1 -39000', 'sin fecha de inicio entra todo, también las pruebas');
select pg_temp.falla($$insert into empresa (razon_social, rut, domicilio, correo) values ('Pulso', '123', 'Calle 1234', 'a@b.uy')$$, 'un RUT corto');
insert into empresa (razon_social, rut, domicilio, correo, factura_desde) values ('Pulso', '210000000018', 'Calle 1234', 'a@b.uy', '2027-03-01');
select pg_temp.es(pg_temp.mes('2027-03-15'), 'comision_curso Corte 210000000018 2 30000 | plan Ana - 1 39000 | plan Ana - 1 -39000', 'con fecha de inicio quedan afuera las pruebas y lo viejo');
select pg_temp.es(pg_temp.mes('2027-04-01'), 'comision_curso Corte 210000000018 0 -15000', 'la devolución resta en su mes, con hora de Uruguay');
select pg_temp.es(pg_temp.mes('2027-05-01'), 'nada', 'un mes vacío');
select pg_temp.soy('a');
update empresa set razon_social = 'Hackeada';
reset role; set local role anon; select pg_temp.soy('');
select pg_temp.es((select razon_social from empresa), 'Pulso', 'la ve cualquiera y solo la cambia admin');
select pg_temp.falla($$select * from facturacion('2027-03-01')$$, 'ver la facturación sin ingresar');
rollback;
