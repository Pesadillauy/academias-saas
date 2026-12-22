-- De dónde llega cada alumno: 10 % por el enlace de la academia, 50 % por publicidad de PulsoLook, la del plan si no vino por ninguno.
\set ON_ERROR_STOP 1
begin;
create function pg_temp.u(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.ok(v boolean, m text) returns void language plpgsql as $$ begin if v is not true then raise exception 'FALLA: %', m; end if; raise notice 'OK %', m; end $$;
insert into auth.users (id, email) select pg_temp.u(n), n || '@t.com' from generate_series(1, 9) n;
insert into academias (id, slug, nombre, propietario_id, plan_id, verificada) values
  ('10000000-0000-0000-0000-000000000001', 'lab-prueba', 'Lab', pg_temp.u(1), (select id from planes where slug = 'creador-gratis'), true),
  ('10000000-0000-0000-0000-000000000002', 'estudio-prueba', 'Estudio', pg_temp.u(2), (select id from planes where slug = 'academia-estudio'), true);
insert into cursos (id, academia_id, rubro_id, slug, titulo, modelo_acceso, precio_centavos, moneda, estado)
  select ('20000000-0000-0000-0000-00000000000' || n)::uuid, ('10000000-0000-0000-0000-00000000000' || a)::uuid, (select id from rubros where slug = 'barberia'), 'c' || n, 'Curso ' || n, 'pago_unico', 199999, 'UYU', 'publicado'
    from (values (1, 1), (2, 1), (3, 2)) x(n, a);
update academias set descuento_enlace = 10 where slug = 'lab-prueba';
insert into campanas (id, slug, nombre, destino) values ('30000000-0000-0000-0000-000000000001', 'verano', 'Instagram verano', '/explorar');
create function pg_temp.comprar(n int, c int) returns ordenes language plpgsql as $$ declare o ordenes; begin
  perform set_config('request.jwt.claim.sub', pg_temp.u(n)::text, true);
  select * into o from crear_orden_curso(('20000000-0000-0000-0000-00000000000' || c)::uuid, 'demo'); return o; end $$;
create function pg_temp.llega(p_a text, p_c text, n int, hace interval default '0') returns uuid language plpgsql as $$ declare v uuid; begin
  select id into v from anotar_llegada(p_a, p_c, '{}', pg_temp.u(n)); update llegadas set creado = now() - hace where id = v; return v; end $$;

-- Sin enlace: la del plan, sin descuento
select pg_temp.ok((o).origen = 'pulsolook' and (o).comision_bps = 2000 and (o).monto_centavos = 199999 and (o).descuento_centavos = 0, 'sin enlace vale el plan') from pg_temp.comprar(3, 1) o;

-- Enlace abierto sin cuenta y vinculado al ingresar
select id as anon from anotar_llegada('lab-prueba', null) \gset
select pg_temp.ok((select id from anotar_llegada('lab-prueba', null, array[:'anon'::uuid])) = :'anon', 'abrirlo dos veces no suma otra llegada');
select set_config('request.jwt.claim.sub', '', true);
select pg_temp.ok(descuento_de_enlace('10000000-0000-0000-0000-000000000001', array[:'anon'::uuid]) = 10, 've el descuento antes de tener cuenta');
select pg_temp.ok(descuento_de_enlace('10000000-0000-0000-0000-000000000002', array[:'anon'::uuid]) = 0, 'el enlace no sirve en otra academia');
select set_config('request.jwt.claim.sub', pg_temp.u(4)::text, true);
select vincular_llegadas(array[:'anon'::uuid]);
select pg_temp.ok((o).origen = 'docente' and (o).comision_bps = 1000 and (o).descuento_centavos = 19999 and (o).monto_centavos = 180000 and (o).origen_en is not null, 'por el enlace: 10 % y descuento real') from pg_temp.comprar(4, 1) o;
select pg_temp.ok((o).origen = 'pulsolook' and (o).comision_bps = 800, 'en otra academia no cuenta') from pg_temp.comprar(4, 3) o;
-- Otra cuenta en el mismo navegador no hereda la llegada
select set_config('request.jwt.claim.sub', pg_temp.u(5)::text, true);
select vincular_llegadas(array[:'anon'::uuid]);
select pg_temp.ok((o).origen = 'pulsolook' and (o).descuento_centavos = 0, 'la llegada ya vinculada no pasa a otra cuenta') from pg_temp.comprar(5, 1) o;

-- Publicidad
select pg_temp.llega(null, 'verano', 5, '1 hour');
select pg_temp.ok((o).origen = 'publicidad' and (o).comision_bps = 5000 and (o).origen_detalle = 'Instagram verano' and (o).descuento_centavos = 0, 'por publicidad: 50 %') from pg_temp.comprar(5, 1) o;
-- El primero gana, el descuento prometido se respeta
select pg_temp.llega('lab-prueba', null, 5);
select pg_temp.ok((o).origen = 'publicidad' and (o).comision_bps = 5000 and (o).descuento_centavos = 19999, 'publicidad antes que el enlace') from pg_temp.comprar(5, 1) o;
update llegadas set creado = now() - interval '31 days' where campana_id is not null;
select pg_temp.ok((o).origen = 'docente' and (o).comision_bps = 1000, 'la publicidad vence a los 30 días') from pg_temp.comprar(5, 1) o;
select pg_temp.llega('lab-prueba', null, 6, '90 days'), pg_temp.llega(null, 'verano', 6);
select pg_temp.ok((o).origen = 'docente', 'el enlace del docente no vence') from pg_temp.comprar(6, 2) o;
-- Quien ya era alumno no cuenta como traído por publicidad
insert into inscripciones (perfil_id, curso_id, origen, creado_en) values (pg_temp.u(7), '20000000-0000-0000-0000-000000000001', 'gratis', now() - interval '5 days');
select pg_temp.llega(null, 'verano', 7);
select pg_temp.ok((o).origen = 'pulsolook', 'alumno previo no es de la publicidad') from pg_temp.comprar(7, 2) o;
-- El plan con comisión menor la conserva
select pg_temp.llega('estudio-prueba', null, 8);
select pg_temp.ok((o).comision_bps = 800, 'el enlace nunca sube la comisión del plan') from pg_temp.comprar(8, 3) o;
-- Quien es de la academia no se trae solo
select pg_temp.ok((select id from anotar_llegada('lab-prueba', null, '{}', pg_temp.u(1))) is null, 'el docente no cuenta en su propio enlace');
-- Correo de confirmación abierto en otro navegador
select id as otra from anotar_llegada('lab-prueba', null) \gset
update auth.users set raw_user_meta_data = jsonb_build_object('llegadas', jsonb_build_array(:'otra')) where id = pg_temp.u(9);
select set_config('request.jwt.claim.sub', pg_temp.u(9)::text, true);
select vincular_llegadas('{}');
select pg_temp.ok((o).origen = 'docente', 'vale lo guardado al registrarse') from pg_temp.comprar(9, 1) o;

-- Panel: solo quien es propietario
select aplicar_pago_aprobado(o.id, 'p1', o.monto_centavos, 'UYU', 0, 18000, 162000, 1000) from (select * from ordenes where comprador_id = pg_temp.u(9)) o;
select set_config('request.jwt.claim.sub', pg_temp.u(1)::text, true);
select pg_temp.ok(count(*) = 1 and bool_and(origen = 'docente' and comision_bps = 1000 and neto_centavos = 162000 and descuento_centavos = 19999), 'la academia ve el origen de su venta') from ventas_con_origen('10000000-0000-0000-0000-000000000001');
select pg_temp.ok(abrieron >= 3 and ingresaron >= 3, 'resumen del enlace') from resumen_enlace('10000000-0000-0000-0000-000000000001');
do $$ begin perform ventas_con_origen('10000000-0000-0000-0000-000000000002'); raise exception 'FALLA'; exception when insufficient_privilege then raise notice 'OK no ve las ventas de otra'; end $$;
grant usage on schema public to authenticated;
set local role authenticated;
do $$ begin perform 1 from llegadas; raise exception 'FALLA'; exception when insufficient_privilege then raise notice 'OK nadie lee las llegadas'; end $$;
do $$ begin perform anotar_llegada('lab-prueba', null); raise exception 'FALLA'; exception when insufficient_privilege then raise notice 'OK nadie se anota solo'; end $$;
do $$ begin insert into campanas (slug, nombre) values ('trucha', 'Trucha'); raise exception 'FALLA'; exception when insufficient_privilege then raise notice 'OK solo administración crea campañas'; end $$;
rollback;
