-- Prueba de humo del motor de méritos (correr sobre una base con stubs de auth).
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'docente@test.com'),
  ('00000000-0000-0000-0000-00000000000b', 'alumna@test.com');
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Docente crea academia y curso
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
insert into academias (id, slug, nombre, propietario_id, plan_id)
values ('10000000-0000-0000-0000-000000000001', 'fade-lab', 'Fade Lab', '00000000-0000-0000-0000-00000000000a', (select id from planes where slug='academia-estudio'));
select slug, (select slug from planes where id = plan_id) as plan_forzado, verificada from academias;
insert into cursos (id, academia_id, rubro_id, slug, titulo, modelo_acceso, estado)
values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', (select id from rubros where slug='barberia'), 'fade-basico', 'Fade básico', 'gratis', 'borrador');
insert into modulos (id, curso_id, orden, titulo) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 1, 'Herramientas'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 2, 'Primer fade');
insert into requisitos_modulo (id, modulo_id, tipo, titulo, config) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'quiz', 'Quiz herramientas', '{"puntaje_minimo":50,"intentos_max":2}'),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 'entrega_multimedia', 'Foto de tu fade', '{}');
insert into quiz_preguntas (id, requisito_id, enunciado, opciones) values
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', '¿Qué peine?', '[{"id":"a","texto":"Fino"},{"id":"b","texto":"Grueso"}]');
insert into quiz_claves values ('50000000-0000-0000-0000-000000000001', '["a"]', null);
-- publicar sin verificación debe fallar
savepoint s1;
do $$ begin update cursos set estado='publicado' where id='20000000-0000-0000-0000-000000000001'; raise notice 'ERROR: publicó sin verificar';
exception when others then raise notice 'OK bloqueo publicación: %', sqlerrm; end $$;
reset role;
update academias set verificada = true;  -- admin verifica
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
update cursos set estado='publicado' where id='20000000-0000-0000-0000-000000000001';

-- Alumna
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select 'claves visibles para alumna' as chk, count(*) from quiz_claves;
select 'antes de inscribirse' as chk, estado, count(*) from estado_modulos('20000000-0000-0000-0000-000000000001') group by estado;
select inscribirme('20000000-0000-0000-0000-000000000001') is not null as inscripta;
select modulo_id, estado from estado_modulos('20000000-0000-0000-0000-000000000001');
select * from rendir_quiz('40000000-0000-0000-0000-000000000001', '{"50000000-0000-0000-0000-000000000001":["b"]}');
select * from rendir_quiz('40000000-0000-0000-0000-000000000001', '{"50000000-0000-0000-0000-000000000001":["a"]}');
select modulo_id, estado from estado_modulos('20000000-0000-0000-0000-000000000001');
insert into entregas (requisito_id, perfil_id, archivos) values ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', '[{"path":"x.jpg"}]');
do $$ begin perform revisar_entrega((select id from entregas limit 1), 'aprobado', 'ok'); raise notice 'ERROR: alumna se auto-aprobó';
exception when others then raise notice 'OK alumna no puede revisar: %', sqlerrm; end $$;

-- Docente pide rehacer, alumna reenvía, docente aprueba
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select revisar_entrega((select id from entregas where intento=1), 'rehacer', 'Falta difuminar la línea');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
insert into entregas (requisito_id, perfil_id, archivos) values ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', '[{"path":"y.jpg"}]');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select revisar_entrega((select id from entregas where intento=2), 'aprobado', 'Excelente');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select modulo_id, estado from estado_modulos('20000000-0000-0000-0000-000000000001');
select intento, estado, feedback from entregas order by intento;
select 'puntos' as chk, puntos_reputacion from perfiles where id = auth.uid();
select 'certificado' as chk, count(*) from certificados where perfil_id = auth.uid();
update perfiles set rol='admin', puntos_reputacion=99999 where id = auth.uid();
select 'auto-admin bloqueado' as chk, rol, puntos_reputacion from perfiles where id = auth.uid();
rollback;
