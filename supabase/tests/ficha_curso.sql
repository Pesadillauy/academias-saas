-- Prueba de humo de 0016: quién puede opinar, quién puede ocultar y qué forma acepta la ficha.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'docente@test.com'), ('00000000-0000-0000-0000-00000000000b', 'alumna@test.com'),
  ('00000000-0000-0000-0000-00000000000c', 'admin@test.com');
update perfiles set rol = 'admin' where id = '00000000-0000-0000-0000-00000000000c';
insert into academias (id, slug, nombre, propietario_id, plan_id, verificada)
values ('10000000-0000-0000-0000-000000000001', 'lab', 'Lab', '00000000-0000-0000-0000-00000000000a', (select id from planes where slug='creador-gratis'), true);
insert into cursos (id, academia_id, rubro_id, slug, titulo, modelo_acceso, estado)
values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', (select id from rubros where slug='barberia'), 'c', 'C', 'gratis', 'publicado');
insert into modulos (id, curso_id, orden, titulo) values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 1, 'Uno');
grant usage on schema public to authenticated, anon;
create function pg_temp.falla(q text, que text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK % : %', que, sqlerrm; return; end;
  raise exception 'ERROR: se permitió %', que;
end $$;
grant execute on function pg_temp.falla(text, text) to authenticated;
select pg_temp.falla($$update cursos set ficha = '[1]'$$, 'una ficha que no es objeto');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select pg_temp.falla($$select resenar_curso('20000000-0000-0000-0000-000000000001', 5, 'Muy buen curso')$$, 'opinar sin estar inscripta');
select inscribirme('20000000-0000-0000-0000-000000000001') is not null;
select pg_temp.falla($$select resenar_curso('20000000-0000-0000-0000-000000000001', 5, 'Muy buen curso')$$, 'opinar sin completar nada');
select completar_modulo('30000000-0000-0000-0000-000000000001');
select pg_temp.falla($$select resenar_curso('20000000-0000-0000-0000-000000000001', 6, 'Muy buen curso')$$, 'seis estrellas');
select pg_temp.falla($$insert into resenas (curso_id, perfil_id, puntaje, texto) values ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b',5,'directo a la tabla')$$, 'escribir sin la RPC');
select resenar_curso('20000000-0000-0000-0000-000000000001', 5, 'Muy buen curso');
select resenar_curso('20000000-0000-0000-0000-000000000001', 4, 'Muy buen curso, lo edité');
select pg_temp.falla($$select ocultar_resena((select id from resenas), true)$$, 'ocultar sin ser admin');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select pg_temp.falla($$select resenar_curso('20000000-0000-0000-0000-000000000001', 5, 'Mi propio curso')$$, 'que el docente opine de su curso');
delete from resenas;
do $$ begin
  if (select count(*) from resenas) <> 1 then raise exception 'ERROR: el docente borró una opinión'; end if;
  if (select promedio from cursos_valoracion) <> 4 or (select cantidad from cursos_valoracion) <> 1 then raise exception 'ERROR: promedio'; end if;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);
select ocultar_resena((select id from resenas), true);
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  if exists (select 1 from resenas) or exists (select 1 from cursos_valoracion) then raise exception 'ERROR: se ve una opinión oculta'; end if;
end $$;
rollback;
