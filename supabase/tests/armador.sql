-- Prueba de humo de 0026: crear un curso armado, quién lo puede hacer, quién ve el material y el tope del ayudante.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'docente@test.com'), ('00000000-0000-0000-0000-00000000000b', 'alumna@test.com');
insert into academias (id, slug, nombre, propietario_id, plan_id, verificada)
values ('10000000-0000-0000-0000-000000000001', 'lab', 'Lab', '00000000-0000-0000-0000-00000000000a', (select id from planes where slug='creador-gratis'), true);
grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on cursos, modulos, requisitos_modulo, quiz_preguntas, quiz_claves to authenticated;
grant select on rubros, academias, academia_miembros, perfiles to authenticated;
create temp table datos as select
  jsonb_build_object('titulo','Fade bajo','slug','fade-bajo','nivel','inicial','moneda','UYU','precio_centavos',250000,'rubro_id',(select id from rubros where slug='barberia'),'ficha',jsonb_build_object('modalidad','online')) as curso,
  '[{"titulo":"Uno","descripcion":"","contenido_md":"Hola","clase":{"titulo":"Uno"},"practica":"Subí una foto","preguntas":[{"enunciado":"¿Cuál va primero?","opciones":[{"id":"a","texto":"A"},{"id":"b","texto":"B"}],"correctas":["b"]}]},
    {"titulo":"Dos","contenido_md":"Chau","clase":{"titulo":"Dos"},"practica":"","preguntas":[]}]'::jsonb as modulos;
grant select on datos to authenticated;
create function pg_temp.falla(q text, que text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK % : %', que, sqlerrm; return; end;
  raise exception 'ERROR: se permitió %', que;
end $$;
grant execute on function pg_temp.falla(text, text) to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select pg_temp.falla($$select crear_curso_armado('10000000-0000-0000-0000-000000000001', curso, modulos) from datos$$, 'crear en una academia ajena');
do $$ begin if reservar_redactor() then raise exception 'ERROR: usó el ayudante sin academia'; end if; end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select pg_temp.falla($$select crear_curso_armado('10000000-0000-0000-0000-000000000001', curso, '[]') from datos$$, 'un curso sin clases');
select crear_curso_armado('10000000-0000-0000-0000-000000000001', curso, modulos) is not null from datos;
select crear_curso_armado('10000000-0000-0000-0000-000000000001', curso, modulos) is not null from datos;
do $$ declare i int; begin
  if (select array_agg(slug order by slug) from cursos) <> array['fade-bajo','fade-bajo-2'] then raise exception 'ERROR: direcciones repetidas'; end if;
  if (select count(*) from cursos where estado <> 'borrador') > 0 then raise exception 'ERROR: tiene que quedar en borrador'; end if;
  if (select count(*) from cursos where modelo_acceso = 'pago_unico' and precio_centavos = 250000) <> 2 then raise exception 'ERROR: precio'; end if;
  if (select count(*) from modulos) <> 4 or (select count(*) from material_modulo) <> 4 then raise exception 'ERROR: clases'; end if;
  if (select count(*) from requisitos_modulo) <> 4 then raise exception 'ERROR: una práctica y un quiz por curso'; end if;
  if (select count(*) from quiz_claves where correctas = '["b"]') <> 2 then raise exception 'ERROR: claves del quiz'; end if;
  for i in 1..5 loop if not reservar_redactor() then raise exception 'ERROR: no dejó el uso %', i; end if; end loop;
  if reservar_redactor() then raise exception 'ERROR: pasó el tope diario'; end if;
end $$;
select pg_temp.falla($$delete from usos_redactor$$, 'borrar sus usos');

reset role;
update cursos set estado = 'publicado', modelo_acceso = 'gratis' where slug = 'fade-bajo';
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
do $$ begin if (select count(*) from material_modulo) > 0 then raise exception 'ERROR: un estudiante ve el material'; end if; end $$;
rollback;
