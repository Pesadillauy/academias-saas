-- Prueba de humo de 0065: pedidos, stock, pago repetido, devolución, arrepentimiento, comisiones y permisos.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'vende@test.com'), ('00000000-0000-0000-0000-00000000000b', 'otro@test.com'),
  ('00000000-0000-0000-0000-00000000000c', 'compra@test.com'), ('00000000-0000-0000-0000-00000000000d', 'admin@test.com');
alter table perfiles disable trigger user;
update perfiles set rol = 'admin' where id = '00000000-0000-0000-0000-00000000000d';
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
create function pg_temp.vend() returns uuid language sql security definer as $$ select id from public.vendedores where slug = 'insumos' $$;
create function pg_temp.prod(n text) returns uuid language sql security definer as $$ select id from public.productos where nombre = n $$;
create function pg_temp.ped(n int) returns uuid language sql security definer as $$ select id from public.pedidos order by numero offset n - 1 limit 1 $$;
create function pg_temp.stock(n text) returns text language sql security definer as $$ select stock || ' ' || disponible from public.productos where nombre = n $$;
create function pg_temp.comprar(n text, cant int, total bigint, entrega text default 'envio') returns public.pedidos language sql as $$
  select public.crear_pedido(pg_temp.vend(), jsonb_build_array(jsonb_build_object('id', pg_temp.prod(n), 'cantidad', cant)), entrega,
    '{"nombre":"Ana","telefono":"099123456","direccion":"Calle 123","ciudad":"Salto","departamento":"Salto"}', total, 'demo') $$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;

insert into vendedores (perfil_id, slug, nombre, whatsapp, estado) values ('00000000-0000-0000-0000-00000000000a', 'insumos', 'Insumos', '59899123456', 'aprobado');
insert into productos (vendedor_id, nombre, precio_centavos, moneda, stock) values (pg_temp.vend(), 'Tijera', 100000, 'UYU', 3), (pg_temp.vend(), 'Peine', 5000, 'UYU', null), (pg_temp.vend(), 'Importado', 5000, 'USD', null);

-- El vendedor carga sus datos; las credenciales son solo del servidor
set local role authenticated;
select pg_temp.soy('a');
select pg_temp.falla($$insert into vendedor_cobros (vendedor_id, razon_social, rut, domicilio, correo) values (pg_temp.vend(), 'Insumos SRL', '123', 'Calle 1234', 'a@b.uy')$$, 'RUT corto');
insert into vendedor_cobros (vendedor_id, razon_social, rut, domicilio, correo) values (pg_temp.vend(), 'Insumos SRL', '211234560017', 'Calle 1234', 'a@b.uy');
select pg_temp.falla($$update vendedor_cobros set conectado_en = now()$$, 'conectarse solo');
select pg_temp.falla($$select acceso from vendedor_cobros$$, 'leer las credenciales');
update vendedores set envio_centavos = 25000, envio_gratis_desde = 200000, retiro = 'Local, Calle 1234';
select pg_temp.es((select estado from vendedores), 'aprobado', 'cambiar la entrega no pide otra aprobación');
select pg_temp.soy('b');
select pg_temp.falla($$insert into vendedor_cobros (vendedor_id, razon_social, rut, domicilio, correo) values (pg_temp.vend(), 'Otro', '211234560017', 'Calle 1234', 'a@b.uy')$$, 'cargar datos ajenos');
select pg_temp.es((select count(*)::text from vendedor_cobros), '0', 'datos de cobro ajenos no se ven');
reset role;
update vendedor_cobros set conectado_en = now(), acceso = 'x', refresco = 'x';

-- En prueba solo compra administración
set local role authenticated;
select pg_temp.soy('c');
select pg_temp.es(compra_directa()::text, 'false', 'en prueba no compra cualquiera');
select pg_temp.es((select count(*)::text from tiendas_con_pago(array[pg_temp.vend()])), '0', 'ni ve la opción');
select pg_temp.falla($$select pg_temp.comprar('Tijera', 1, 125000)$$, 'comprar en modo prueba');
select pg_temp.soy('d');
select pg_temp.es(compra_directa()::text, 'true', 'administración sí la prueba');
update tienda_config set compra_directa = 'abierta';

-- Comprar: vale lo que dice la base
set local role anon;
select pg_temp.soy('');
select pg_temp.es((select rut from tiendas_con_pago(array[pg_temp.vend()])), '211234560017', 'los datos del vendedor se ven sin cuenta');
select pg_temp.falla($$select pg_temp.comprar('Tijera', 1, 125000)$$, 'comprar sin cuenta');
set local role authenticated;
select pg_temp.soy('a');
select pg_temp.falla($$select pg_temp.comprar('Tijera', 1, 125000)$$, 'comprarse a uno mismo');
select pg_temp.soy('c');
select pg_temp.falla($$select pg_temp.comprar('Tijera', 1, 100)$$, 'pagar otro precio');
select pg_temp.falla($$select pg_temp.comprar('Tijera', 4, 400000)$$, 'más que el stock');
select pg_temp.falla($$select pg_temp.comprar('Tijera', 0, 25000)$$, 'cantidad cero');
select pg_temp.falla($$select pg_temp.comprar('Tijera', -1, -75000)$$, 'cantidad negativa');
select pg_temp.falla($$select pg_temp.comprar('Importado', 1, 30000)$$, 'otra moneda');
select pg_temp.falla($$insert into pedidos (comprador_id) values (auth.uid())$$, 'crear un pedido a mano');
select pg_temp.es((select envio_centavos || ' ' || total_centavos || ' ' || comision_centavos from pg_temp.comprar('Tijera', 1, 125000)), '25000 125000 10000', 'comisión solo sobre el producto');
select pg_temp.es((select envio_centavos::text from pg_temp.comprar('Tijera', 2, 200000)), '0', 'envío gratis desde el importe');
select pg_temp.es((select total_centavos::text from pg_temp.comprar('Peine', 1, 5000, 'retiro')), '5000', 'retiro sin costo');
select pg_temp.falla($$update pedidos set estado = 'pagado'$$, 'marcarse pagado');
select pg_temp.falla($$select pedido_pagado(pg_temp.ped(1), 'p', 125000, 'UYU', 0)$$, 'confirmar el pago desde el navegador');
select pg_temp.falla($$select pedido_reembolsado(pg_temp.ped(1), 'p')$$, 'marcar la devolución desde el navegador');
select pg_temp.falla($$select pedido_arrepentirse(pg_temp.ped(1))$$, 'devolver lo que no se pagó');
select pg_temp.soy('b');
select pg_temp.falla($$select pg_temp.comprar('Tijera', 2, 200000)$$, 'llevarse lo reservado por otra persona');
select pg_temp.es((select count(*) || ' ' || (select count(*) from pedido_items) from pedidos), '0 0', 'pedidos ajenos no se ven');
select pg_temp.soy('a');
select pg_temp.es((select count(*)::text from pedidos), '0', 'el vendedor no ve pedidos sin pagar');

-- Pago: importe exacto y una sola vez
set local role service_role;
select pg_temp.falla($$select pedido_pagado(pg_temp.ped(1), 'p1', 100, 'UYU', 0)$$, 'pago por menos');
select pg_temp.falla($$select pedido_pagado(pg_temp.ped(1), 'p1', 125000, 'USD', 0)$$, 'pago en otra moneda');
select pg_temp.es(pedido_pagado(pg_temp.ped(1), 'p1', 125000, 'UYU', 7500)::text, 'true', 'pago confirmado');
select pg_temp.es(pedido_pagado(pg_temp.ped(1), 'p1', 125000, 'UYU', 7500)::text, 'false', 'aviso repetido no cambia nada');
select pg_temp.falla($$select pedido_pagado(pg_temp.ped(1), 'p2', 125000, 'UYU', 0)$$, 'segundo pago del mismo pedido');
select pg_temp.es(pg_temp.stock('Tijera'), '2 true', 'baja el stock una vez');
select pg_temp.es(pedido_pagado(pg_temp.ped(2), 'p3', 200000, 'UYU', 0)::text, 'true', 'segundo pedido');
select pg_temp.es(pg_temp.stock('Tijera'), '0 false', 'sin stock al vender el último');

-- Preparar, entregar, arrepentirse
set local role authenticated;
select pg_temp.soy('b');
select pg_temp.falla($$select pedido_enviar(pg_temp.ped(1), 'x')$$, 'enviar un pedido ajeno');
select pg_temp.falla($$select pedido_entregar(pg_temp.ped(1))$$, 'entregar un pedido ajeno');
select pg_temp.falla($$select pedido_arrepentirse(pg_temp.ped(1))$$, 'devolver un pedido ajeno');
select pg_temp.soy('a');
select pg_temp.es((select count(*)::text from pedidos), '2', 'el vendedor ve lo pagado');
select pg_temp.falla($$select pedido_arrepentirse(pg_temp.ped(1))$$, 'que el vendedor pida la devolución');
select pedido_enviar(pg_temp.ped(1), 'DAC 123');
select pg_temp.soy('c');
select pedido_entregar(pg_temp.ped(1));
reset role;
update pedidos set entregado_en = now() - interval '12 days' where id_pago = 'p1';
set local role authenticated;
select pg_temp.falla($$select pedido_arrepentirse(pg_temp.ped(1))$$, 'arrepentirse fuera de plazo');
reset role;
update pedidos set entregado_en = now() - interval '10 days' where id_pago = 'p1';
set local role authenticated;
select pg_temp.es(pedido_arrepentirse(pg_temp.ped(1), 'No era lo que buscaba'), 'entregado', 'arrepentirse el día 10');
select pg_temp.es(pedido_arrepentirse(pg_temp.ped(2)), 'pagado', 'arrepentirse antes del envío');
select pg_temp.falla($$select pedido_arrepentirse(pg_temp.ped(2))$$, 'pedirla dos veces');
set local role service_role;
select pg_temp.es(pedido_reembolsado(pg_temp.ped(2), 'otro')::text, 'false', 'devolución de otro pago no cuenta');
select pg_temp.es(pedido_reembolsado(pg_temp.ped(2), 'p3')::text, 'true', 'devolución');
select pg_temp.es(pedido_reembolsado(pg_temp.ped(2), 'p3')::text, 'false', 'devolución repetida');
select pg_temp.es(pg_temp.stock('Tijera'), '2 true', 'lo que no salió vuelve al stock');

-- Comisiones del mes: la devuelta no suma
set local role authenticated;
select pg_temp.falla($$select * from comisiones_tienda(current_date)$$, 'ver comisiones sin ser admin');
select pg_temp.soy('d');
select pg_temp.es((select ventas || ' ' || vendido_centavos || ' ' || comision_centavos from comisiones_tienda((now() at time zone 'America/Montevideo')::date)), '2 100000 10000', 'comisión a facturar');
update tienda_config set compra_directa = 'apagada';
select pg_temp.es(compra_directa()::text, 'false', 'apagada no compra nadie');
rollback;
