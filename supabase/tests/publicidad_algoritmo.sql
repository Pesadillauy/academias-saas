-- Prueba de humo de 0027: reparto por inversión, interés y respuesta, conteo y permisos.
\set ON_ERROR_STOP 1
begin;
select setseed(0.42);
insert into auth.users (id, email) select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@test.com' from unnest(array['a', 'b', 'c', 'd']) x;
insert into academias (id, slug, nombre, propietario_id, plan_id, verificada)
select ('10000000-0000-0000-0000-00000000000' || x)::uuid, 'ac-' || x, 'Academia ' || x, ('00000000-0000-0000-0000-00000000000' || x)::uuid, (select id from planes where slug = 'creador-gratis'), true
  from unnest(array['a', 'b', 'c']) x;
insert into cursos (id, academia_id, rubro_id, slug, titulo, modelo_acceso, estado)
select ('20000000-0000-0000-0000-00000000000' || x)::uuid, ('10000000-0000-0000-0000-00000000000' || x)::uuid, (select id from rubros where slug = r), 'curso', 'Curso ' || x, 'gratis', 'publicado'
  from (values ('a', 'barberia'), ('b', 'unas'), ('c', 'maquillaje')) v(x, r);
insert into ordenes (id, comprador_id, tipo, academia_id, proveedor, moneda, monto_centavos)
select ('30000000-0000-0000-0000-00000000000' || x)::uuid, ('00000000-0000-0000-0000-00000000000' || x)::uuid, 'promocion', ('10000000-0000-0000-0000-00000000000' || x)::uuid, 'demo', 'USD', 700 from unnest(array['a', 'b', 'c']) x;
-- A invierte 4 veces lo que B y C.
insert into promociones (academia_id, curso_id, origen, monto_diario_centavos, dias, orden_id, estado, inicia_en, termina_en)
select ('10000000-0000-0000-0000-00000000000' || x)::uuid, ('20000000-0000-0000-0000-00000000000' || x)::uuid, 'pago', m, 7, ('30000000-0000-0000-0000-00000000000' || x)::uuid, 'activa', now(), now() + interval '7 days'
  from (values ('a', 800), ('b', 200), ('c', 200)) v(x, m);
create function pg_temp.falla(q text, que text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK % : %', que, sqlerrm; return; end;
  raise exception 'ERROR: se permitió %', que;
end $$;
create function pg_temp.cumple(ok boolean, que text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'ERROR %', que; end if; raise notice 'OK %', que; end $$;
-- Parte de las visitas en que sale entre los primeros l.
create function pg_temp.parte(x text, gustos text[] default '{}', l int default 1) returns numeric language plpgsql as $$
declare n int := 0;
begin
  for i in 1..1500 loop
    if exists (select 1 from promociones_para_mi(null, gustos, l) p where right(p.academia_id::text, 1) = x) then n := n + 1; end if;
  end loop;
  return n / 1500.0;
end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

select pg_temp.cumple(pg_temp.parte('a') between 0.44 and 0.56, 'cuatro veces más inversión, el doble de apariciones');
select pg_temp.cumple(pg_temp.parte('b') between 0.20 and 0.30, 'quien invierte menos también sale primero a veces');
select pg_temp.cumple(pg_temp.parte('b', array['unas']) between 0.51 and 0.63, 'a quien le interesan las uñas le sale más el de uñas, aunque pague menos');
select pg_temp.cumple((select count(*) from promociones_para_mi(null, '{}', 2)) = 2, 'respeta el límite');
select pg_temp.cumple((select count(*) = 1 and bool_and(right(academia_id::text, 1) = 'b') from promociones_para_mi('unas')), 'filtro por rubro');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', true);
select pg_temp.cumple((select count(distinct o) = 1 from (select (select string_agg(academia_id::text, ',' order by lugar) from promociones_para_mi()) || left(n::text, 0) as o from generate_series(1, 20) n) x), 'con cuenta el orden no salta en cada toque');
select registrar_promocion('10000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-00000000000b', false);
select registrar_promocion('10000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-00000000000b', true);
select registrar_promocion('10000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-00000000000b', true);
select registrar_promocion('10000000-0000-0000-0000-00000000000b', null, true);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select registrar_promocion('10000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-00000000000b', true);
select pg_temp.cumple((select count(*) = 1 and sum(vistas) = 1 and sum(toques) = 1 from resultados_publicidad('10000000-0000-0000-0000-00000000000b')), 'una vez por persona y día, sin el equipo ni lo que no se promociona');
select pg_temp.cumple((select count(*) = 0 from resultados_publicidad('10000000-0000-0000-0000-00000000000a')) and (select count(*) = 0 from resultados_publicidad()), 'no se ven resultados ajenos');
select pg_temp.falla('select * from promociones_vistas', 'leer quién vio qué');
select pg_temp.falla('select * from respuesta_publicidad()', 'leer la respuesta de los demás');
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select pg_temp.falla($$select registrar_promocion('10000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-00000000000b', true)$$, 'sumar toques sin cuenta');
select pg_temp.cumple((select count(*) = 3 from promociones_para_mi()), 'visible sin cuenta');

-- La gente toca mucho B y nada C, con la misma inversión.
reset role;
insert into promociones_vistas (perfil_id, dia, academia_id, curso_id, tocada)
select '00000000-0000-0000-0000-00000000000d', current_date - d, ('10000000-0000-0000-0000-00000000000' || x)::uuid, ('20000000-0000-0000-0000-00000000000' || x)::uuid, x = 'b' and d % 2 = 0
  from generate_series(1, 29) d, unnest(array['b', 'c']) x;
select pg_temp.cumple((select max(factor) filter (where right(academia_id::text, 1) = 'b') > 1.2 and max(factor) filter (where right(academia_id::text, 1) = 'c') < 0.8 and min(factor) >= 0.5 and max(factor) <= 2 from respuesta_publicidad()), 'la respuesta de la gente reubica, con límites');
select pg_temp.cumple(pg_temp.parte('b') > pg_temp.parte('c') + 0.05, 'a igual inversión sale más el que gusta más');
insert into promociones_vistas (perfil_id, dia, academia_id) values ('00000000-0000-0000-0000-00000000000d', current_date - 40, '10000000-0000-0000-0000-00000000000c');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', true);
select registrar_promocion('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-00000000000a', false);
reset role;
select pg_temp.cumple((select min(dia) >= current_date - 30 from promociones_vistas), 'lo de más de 30 días se borra');
rollback;
