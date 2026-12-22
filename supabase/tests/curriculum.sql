-- Prueba de humo de 0040: quién ve y cambia un currículum, y quién puede recomendar.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'docente@test.com'), ('00000000-0000-0000-0000-00000000000b', 'alumna@test.com'),
  ('00000000-0000-0000-0000-00000000000c', 'otra@test.com');
insert into academias (id, slug, nombre, propietario_id, plan_id)
values ('10000000-0000-0000-0000-000000000001', 'lab-cv', 'Lab', '00000000-0000-0000-0000-00000000000a', (select id from planes where slug='creador-gratis'));
insert into cursos (id, academia_id, rubro_id, slug, titulo, modelo_acceso, estado)
values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', (select id from rubros limit 1), 'c', 'C', 'gratis', 'publicado');
insert into inscripciones (perfil_id, curso_id, origen) select '00000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000001', (enum_range(null::origen_inscripcion))[1];
grant usage on schema public to authenticated, anon;
create function pg_temp.falla(q text, que text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK % : %', que, sqlerrm; return; end;
  raise exception 'ERROR: se permitió %', que;
end $$;
grant execute on function pg_temp.falla(text, text) to authenticated, anon;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
insert into curriculos (datos) values ('{"titular":"Barbera"}');
do $$ begin
  if (select compartido from curriculos) then raise exception 'ERROR: nació compartido'; end if;
end $$;
select pg_temp.falla($$update curriculos set codigo = 'elegido'$$, 'elegir el código');
select pg_temp.falla($$update curriculos set datos = '[1]'$$, 'datos que no son objeto');
select set_config('prueba.codigo', codigo, true) from curriculos;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select pg_temp.falla($$select recomendar(current_setting('prueba.codigo'), 'Trabaja muy prolija')$$, 'recomendar un currículum sin compartir');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
update curriculos set compartido = true;
select pg_temp.falla($$select recomendar(current_setting('prueba.codigo'), 'Soy lo más, contrátenme')$$, 'recomendarse');
select pg_temp.falla($$insert into recomendaciones (para, autor, academia_id, texto) values ('00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-000000000001','inventada por mí')$$, 'inventar una recomendación');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);
do $$ begin if exists (select from curriculos) then raise exception 'ERROR: otra persona leyó el currículum'; end if; end $$;
select pg_temp.falla($$select recomendar(current_setting('prueba.codigo'), 'No la conozco de nada')$$, 'que recomiende alguien que no le enseñó');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select pg_temp.falla($$select recomendar(current_setting('prueba.codigo'), 'corta')$$, 'un texto muy corto');
select recomendar(current_setting('prueba.codigo'), 'Trabaja muy prolija');
update recomendaciones set visible = true;
select pg_temp.falla($$update recomendaciones set texto = 'otro texto más'$$, 'cambiar el texto sin la función');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
do $$ begin if (select visible from recomendaciones) then raise exception 'ERROR: la aceptó quien la escribió'; end if; end $$;
update recomendaciones set visible = true;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select recomendar(current_setting('prueba.codigo'), 'Trabaja prolija y es puntual');
do $$ begin
  if (select count(*) from recomendaciones where not visible) <> 1 then raise exception 'ERROR: el texto nuevo quedó aceptado'; end if;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select cambiar_enlace_curriculum();
do $$ begin
  if (select codigo from curriculos) = current_setting('prueba.codigo') then raise exception 'ERROR: el enlace no cambió'; end if;
end $$;
delete from recomendaciones;
do $$ begin if exists (select from recomendaciones) then raise exception 'ERROR: no pudo borrar una recomendación'; end if; end $$;
reset role;
set local role anon;
select pg_temp.falla($$select * from curriculos$$, 'leer currículums sin cuenta');
select pg_temp.falla($$select cambiar_enlace_curriculum()$$, 'cambiar enlaces sin cuenta');
reset role;
do $$ begin raise notice 'OK curriculum'; end $$;
rollback;
