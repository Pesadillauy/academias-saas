-- Prueba de humo de 0015: compra, orden por monto, plus de fundador, cupo, reembolso y permisos.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.com'), ('00000000-0000-0000-0000-00000000000b', 'b@test.com'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.com'), ('00000000-0000-0000-0000-00000000000d', 'admin@test.com');
alter table perfiles disable trigger user;
update perfiles set rol = 'admin' where id = '00000000-0000-0000-0000-00000000000d';
alter table perfiles enable trigger user;
insert into academias (id, slug, nombre, propietario_id, plan_id, verificada)
select ('10000000-0000-0000-0000-00000000000' || x)::uuid, 'ac-' || x, 'Academia ' || x, ('00000000-0000-0000-0000-00000000000' || x)::uuid, (select id from planes where slug = 'creador-gratis'), true
  from unnest(array['a', 'b', 'c']) x;
grant usage on schema public to anon, authenticated;
create function pg_temp.falla(q text, que text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK % : %', que, sqlerrm; return; end;
  raise exception 'ERROR: se permitió %', que;
end $$;
create function pg_temp.es(obtenido text, esperado text, que text) returns void language plpgsql as $$
begin if obtenido is distinct from esperado then raise exception 'ERROR %: % en vez de %', que, obtenido, esperado; end if; raise notice 'OK %', que; end $$;
create function pg_temp.orden(p_rubro text default null) returns text language sql as $$
  select string_agg(right(academia_id::text, 1) || case when curso_id is null then '*' else '' end, '' order by posicion) from promociones_vigentes(p_rubro) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- Fundadores: cupo de 1. La academia A llega primero; el plus nace al publicar, no al activar el pase.
update publicidad_config set fundadores_cupo = 1;
insert into pases_fundador (academia_id, inicia_en) values ('10000000-0000-0000-0000-00000000000a', now() - interval '2 days'), ('10000000-0000-0000-0000-00000000000b', now() - interval '1 day');
select pg_temp.es((select count(*)::text from promociones), '0', 'sin curso publicado no corre el plus');
insert into cursos (id, academia_id, rubro_id, slug, titulo, modelo_acceso, estado)
select ('20000000-0000-0000-0000-00000000000' || x)::uuid, ('10000000-0000-0000-0000-00000000000' || x)::uuid, (select id from rubros where slug = r), 'curso', 'Curso ' || x, 'gratis', 'publicado'
  from (values ('a', 'barberia'), ('b', 'unas'), ('c', 'barberia')) v(x, r);
select pg_temp.es(pg_temp.orden(), 'a', 'solo entra el primer fundador');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);
select pg_temp.falla($$select crear_orden_promocion('10000000-0000-0000-0000-00000000000b', null, 500, 7, 'demo')$$, 'promocionar una academia ajena');
select pg_temp.falla($$select crear_orden_promocion('10000000-0000-0000-0000-00000000000c', '20000000-0000-0000-0000-00000000000b', 500, 7, 'demo')$$, 'promocionar un curso ajeno');
select pg_temp.falla($$select crear_orden_promocion('10000000-0000-0000-0000-00000000000c', null, 1, 7, 'demo')$$, 'pagar menos del mínimo');
select pg_temp.falla($$select crear_orden_promocion('10000000-0000-0000-0000-00000000000c', null, 500, 400, 'demo')$$, 'pasarse de días');
select pg_temp.falla($$insert into promociones (academia_id, origen, dias, estado, inicia_en, termina_en) values ('10000000-0000-0000-0000-00000000000c', 'fundador', 90, 'activa', now(), now() + interval '90 days')$$, 'insertar una promoción a mano');
select pg_temp.falla($$select otorgar_plus_fundador('10000000-0000-0000-0000-00000000000c')$$, 'darse el plus');
select pg_temp.falla($$select * from ranking_publicidad()$$, 'ver el ranking interno');
select pg_temp.falla($$select elegir_plus_fundador('10000000-0000-0000-0000-00000000000a', null)$$, 'cambiar el plus ajeno');
update publicidad_config set minimo_diario_centavos = 1;
select pg_temp.es((select minimo_diario_centavos::text from publicidad_config), '100', 'un docente no cambia las reglas');
select id as o1, monto_centavos as m1 from crear_orden_promocion('10000000-0000-0000-0000-00000000000c', '20000000-0000-0000-0000-00000000000c', 200, 7, 'demo') \gset
select pg_temp.es(:'m1', '1400', 'total = monto por día x días');
select pg_temp.es(pg_temp.orden(), 'a', 'sin pagar no aparece');
reset role;
select aplicar_pago_aprobado(:'o1', 'pub-1', 1400, 'USD', 70, 1400, 0, 10000) is not null as aplicado;
select aplicar_pago_aprobado(:'o1', 'pub-1', 1400, 'USD', 70, 1400, 0, 10000) is not null as reintento;
select pg_temp.es(pg_temp.orden(), 'ac', 'USD 2 queda debajo del plus de USD 3');
select pg_temp.es((select count(*)::text from suscripciones), '0', 'publicidad no crea suscripción');
select pg_temp.es((select count(*)::text from movimientos_saldo), '0', 'publicidad no toca el saldo del docente');
select pg_temp.es((select comision_plataforma_centavos::text from transacciones), '1400', 'es ingreso de la plataforma');

-- Sumar para subir, y otra academia paga más.
set local role authenticated;
select id as o2 from crear_orden_promocion('10000000-0000-0000-0000-00000000000c', '20000000-0000-0000-0000-00000000000c', 200, 7, 'demo') \gset
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select id as o3 from crear_orden_promocion('10000000-0000-0000-0000-00000000000b', null, 900, 3, 'demo') \gset
reset role;
select aplicar_pago_aprobado(:'o2', 'pub-2', 1400, 'USD', 0, 1400, 0, 10000) is not null as ok2;
select pg_temp.es(pg_temp.orden(), 'ca', 'sumar otra compra sube de lugar');
select aplicar_pago_aprobado(:'o3', 'pub-3', 2700, 'USD', 0, 2700, 0, 10000) is not null as ok3;
select pg_temp.es(pg_temp.orden(), 'b*ca', 'quien paga más va primero');
select pg_temp.es(pg_temp.orden('unas'), 'b*', 'filtro por rubro');
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select pg_temp.es(pg_temp.orden(), 'b*ca', 'visible sin cuenta');
select pg_temp.falla('select * from puja_publicidad()', 'ver montos sin cuenta');
select pg_temp.falla('select * from promociones', 'leer promociones sin cuenta');

-- Lugares: lo pagado no se cae, el plus cede y no se vende de más.
reset role;
update publicidad_config set lugares = 2;
select pg_temp.es(pg_temp.orden(), 'b*c', 'el plus de fundador cede el lugar');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select pg_temp.falla($$select crear_orden_promocion('10000000-0000-0000-0000-00000000000a', null, 500, 7, 'demo')$$, 'comprar sin lugares');
select pg_temp.es((select count(*)::text from puja_publicidad() where academia_id is not null), '0', 'los montos ajenos no dicen de quién son');
select pg_temp.falla($$select retirar_promocion((select id from promociones limit 1))$$, 'moderar sin ser admin');
select elegir_plus_fundador('10000000-0000-0000-0000-00000000000a', null);

-- El admin amplía lugares y cupo; B entra como fundadora por orden de llegada (su curso, aparte de la academia pagada).
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', true);
update publicidad_config set lugares = 12, fundadores_cupo = 5;
select pg_temp.es((select string_agg(x, '' order by x) from unnest(string_to_array(pg_temp.orden(), null)) x), '**abbc', 'ampliar el cupo suma a la siguiente');
reset role;
select aplicar_reembolso('demo', 'pub-3');
select pg_temp.es((select estado from promociones where orden_id = :'o3'), 'reembolsada', 'el reembolso la baja');
update cursos set estado = 'archivado' where id = '20000000-0000-0000-0000-00000000000c';
select pg_temp.es((select count(*)::text from promociones_vigentes()), '2', 'un curso archivado no se muestra');
update promociones set termina_en = now() - interval '1 minute';
select pg_temp.es((select count(*)::text from promociones_vigentes()), '0', 'al vencer deja de verse');
rollback;
