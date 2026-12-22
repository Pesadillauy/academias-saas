-- Prueba de humo de 0055: alta, aprobación, visibilidad, conteo y permisos.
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
create function pg_temp.prod() returns uuid language sql security definer as $$ select id from public.productos where nombre = 'Tijera' $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

set local role authenticated;
select pg_temp.soy('a');
select pg_temp.falla($$insert into vendedores (slug, nombre) values ('insumos', 'Insumos')$$, 'vender sin contacto');
select pg_temp.falla($$insert into vendedores (slug, nombre, whatsapp, estado) values ('insumos', 'Insumos', '59899123456', 'aprobado')$$, 'aprobarse al darse de alta');
insert into vendedores (slug, nombre, whatsapp) values ('insumos', 'Insumos', '59899123456');
select pg_temp.falla($$insert into vendedores (slug, nombre, whatsapp) values ('insumos-2', 'Otro', '59899123456')$$, 'dos tiendas por cuenta');
select pg_temp.falla($$update vendedores set estado = 'aprobado'$$, 'aprobarse solo');
select pg_temp.falla($$select resolver_vendedor(pg_temp.vend(), 'aprobado')$$, 'aprobar sin ser admin');
insert into productos (vendedor_id, nombre, precio_centavos, moneda) values (pg_temp.vend(), 'Tijera', 250000, 'UYU');
insert into productos_rubros select pg_temp.prod(), id from rubros where slug in ('barberia', 'unas');
select pg_temp.falla($$update productos set oculto = true$$, 'cambiar lo que modera el admin');
select pg_temp.falla($$insert into productos (vendedor_id, nombre, precio_centavos, moneda) values (pg_temp.vend(), 'Gratis', 0, 'UYU')$$, 'precio cero');

-- Pendiente: solo lo ve su dueño
select pg_temp.soy('b');
select pg_temp.es((select count(*)::text from productos), '0', 'pendiente no se ve');
select pg_temp.falla($$insert into productos (vendedor_id, nombre, precio_centavos, moneda) values (pg_temp.vend(), 'Colado', 100, 'UYU')$$, 'cargar en tienda ajena');
select contar_producto(pg_temp.prod(), 'vista');
select pg_temp.soy('d');
select pg_temp.es((select count(*)::text from producto_conteo), '0', 'pendiente no cuenta');
select pg_temp.falla($$select resolver_vendedor(pg_temp.vend(), 'rechazado', ' ')$$, 'rechazar sin motivo');
select resolver_vendedor(pg_temp.vend(), 'rechazado', 'Falta el logo');
select pg_temp.soy('a');
select pg_temp.es((select motivo from vendedores), 'Falta el logo', 've el motivo');
update vendedores set descripcion = 'Corregido';
select pg_temp.es((select estado from vendedores), 'pendiente', 'corregir vuelve a pedir la aprobación');
select pg_temp.soy('d');
select resolver_vendedor(pg_temp.vend(), 'aprobado');

-- Aprobado: lo ve cualquiera y se cuenta
set local role anon;
select pg_temp.soy('');
select pg_temp.es((select count(*)::text from productos join productos_rubros on producto_id = id), '2', 'aprobado se ve sin cuenta, con sus rubros');
select contar_producto(pg_temp.prod(), 'vista');
select contar_producto(pg_temp.prod(), 'cualquiera');
select pg_temp.falla($$select * from producto_conteo$$, 'leer conteos sin cuenta');
select pg_temp.falla($$select * from tienda_config$$, 'leer la comisión sin confirmar');
select pg_temp.es((select comision_bps::text from reglas_tienda()), null, 'la comisión sin confirmar no se muestra');
set local role authenticated;
select pg_temp.soy('c');
select contar_producto(pg_temp.prod(), 'vista');
select contar_producto(pg_temp.prod(), 'vista');
select contar_producto(pg_temp.prod(), 'whatsapp');
select pg_temp.es((select count(*)::text from producto_conteo), '0', 'quien compra no ve los conteos');
update productos set precio_centavos = 1;
delete from productos;
delete from productos_rubros;
update tienda_config set comision_bps = 0;
select pg_temp.soy('a');
select contar_producto(pg_temp.prod(), 'vista');
select pg_temp.es((select vistas || '/' || whatsapp || '/' || carrito from resultados_tienda()), '2/1/0', 'cuenta una vez por cuenta y no a quien vende');
select pg_temp.es((select precio_centavos::text from productos), '250000', 'nadie más cambia ni borra el producto');
select pg_temp.falla($$select * from producto_visto$$, 'ver quién miró');

-- Moderación y reglas
select pg_temp.soy('d');
select moderar_producto(pg_temp.prod(), true);
update tienda_config set mostrar_comision = true, comision_bps = 1200;
select pg_temp.soy('c');
select pg_temp.es((select count(*)::text from productos), '0', 'oculto no se ve');
select pg_temp.es((select comision_bps::text from reglas_tienda()), '1200', 'comisión confirmada a la vista');
select pg_temp.soy('d');
select moderar_producto(pg_temp.prod(), false);
select resolver_vendedor(pg_temp.vend(), 'suspendido', 'Reclamos');
update tienda_config set recibe_vendedores = false;
select pg_temp.soy('b');
select pg_temp.es((select count(*)::text from vendedores) || (select count(*)::text from productos), '00', 'suspendido desaparece con sus productos');
select pg_temp.falla($$insert into vendedores (slug, nombre, whatsapp) values ('tarde', 'Tarde', '59899123456')$$, 'alta con la tienda cerrada');
select pg_temp.soy('a');
update vendedores set descripcion = 'x';
select pg_temp.es((select estado from vendedores), 'suspendido', 'editar no levanta una suspensión');
rollback;
