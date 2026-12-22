-- Prueba de humo de 0070: aceptación con edad, menores sin perfil de gustos y datos de quien vende.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'adulta@test.com'), ('00000000-0000-0000-0000-00000000000b', 'joven@test.com'),
  ('00000000-0000-0000-0000-00000000000c', 'chico@test.com');
create function pg_temp.es(obtenido text, esperado text, que text) returns void language plpgsql as $$
begin if obtenido is distinct from esperado then raise exception 'ERROR %: % en vez de %', que, obtenido, esperado; end if; raise notice 'OK %', que; end $$;
create function pg_temp.falla(q text, que text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK % : %', que, sqlerrm; return; end;
  raise exception 'ERROR: se permitió %', que;
end $$;
create function pg_temp.soy(x text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || x, true) $$;
grant execute on all functions in schema pg_temp to authenticated;
select id as rubro from rubros order by id limit 1 \gset
select sumar_gusto('00000000-0000-0000-0000-00000000000b', :'rubro', 5);

set local role authenticated;
-- Una persona adulta.
select pg_temp.soy('a');
select pg_temp.es(aceptar_legales('v1'), 'edad', 'sin fecha se pide la edad');
select pg_temp.es(aceptar_legales('v1', current_date + 1), 'edad', 'una fecha futura no vale');
select pg_temp.es(aceptar_legales('v1', (current_date - interval '30 years')::date), 'listo', 'una adulta acepta');
select pg_temp.es(aceptar_legales('v2'), 'listo', 'otra versión no vuelve a pedir la edad');
select pg_temp.es((select string_agg(version || con_tutor, ',' order by version) from aceptaciones_legales), 'v1false,v2false', 'queda la constancia');
select pg_temp.falla($$insert into aceptaciones_legales (perfil_id, version) values (auth.uid(), 'x')$$, 'escribir la constancia a mano');

-- Entre 13 y 17.
select pg_temp.soy('b');
select pg_temp.es(aceptar_legales('v1', (current_date - interval '15 years')::date), 'tutor', 'un menor necesita autorización');
select pg_temp.es((select count(*)::text from aceptaciones_legales), '0', 'sin autorización no queda nada, ni se ven las ajenas');
select pg_temp.es(aceptar_legales('v1', (current_date - interval '15 years')::date, true), 'listo', 'con autorización acepta');
select pg_temp.es((select con_tutor::text from aceptaciones_legales), 'true', 'queda anotada la autorización');

-- Menos de 13.
select pg_temp.soy('c');
select pg_temp.es(aceptar_legales('v1', (current_date - interval '13 years')::date + 1, true), 'chico', 'con 12 años no puede');
select pg_temp.es((select count(*)::text from aceptaciones_legales), '0', 'no se guarda nada de un chico');

reset role;
select pg_temp.es((select count(*)::text from mayoria_edad where persona = '00000000-0000-0000-0000-00000000000c'), '0', 'ni su fecha');
select pg_temp.es((select sum(puntos)::text from gustos where perfil_id = '00000000-0000-0000-0000-00000000000b'), '0', 'los puntos de un menor vuelven a cero');
select sumar_gusto('00000000-0000-0000-0000-00000000000b', :'rubro', 5);
select pg_temp.es((select sum(puntos)::text from gustos where perfil_id = '00000000-0000-0000-0000-00000000000b'), '0', 'y no se suman nuevos');
select sumar_gusto('00000000-0000-0000-0000-00000000000a', :'rubro', 5);
select pg_temp.es((select sum(puntos)::text from gustos where perfil_id = '00000000-0000-0000-0000-00000000000a'), '5', 'los de una adulta sí');

-- Quien vende muestra sus datos.
insert into academias (id, slug, nombre, propietario_id, plan_id, datos_vendedor)
values ('10000000-0000-0000-0000-00000000000a', 'lab', 'Lab', '00000000-0000-0000-0000-00000000000a', (select id from planes where slug = 'creador-gratis'), '{"razon":"Lab"}');
select pg_temp.falla($$update academias set datos_vendedor = '[]'$$, 'guardar otra cosa en los datos de quien vende');
rollback;
