-- Prueba de fijados, edición, respuestas, menciones y actividad (0019).
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@t.com', '{"nombre":"Ána Núñez"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@t.com', '{"nombre":"Beto"}'),
  ('00000000-0000-0000-0000-00000000000d', 'd@t.com', '{"nombre":"Beto"}'),
  ('00000000-0000-0000-0000-00000000000c', 'c@t.com', '{"nombre":"X"}');
do $$ begin
  assert (select usuario from perfiles where id = '00000000-0000-0000-0000-00000000000a') = 'ana.nunez', 'usuario mal armado';
  assert (select count(distinct usuario) from perfiles where nombre = 'Beto') = 2, 'usuarios repetidos';
  assert (select usuario from perfiles where id = '00000000-0000-0000-0000-00000000000c') like 'persona%', 'nombre corto';
end $$;
create function pg_temp.soy(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || p, true) $$;
create function pg_temp.falla(p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then return; end;
  raise exception 'Debía rechazarse: %', p_sql;
end $$;
set local role authenticated;

select pg_temp.soy('a');
insert into trabajos (id, texto, fijado) select ('10000000-0000-0000-0000-00000000000' || n)::uuid, 'Trabajo con @beto.', now() from generate_series(1, 4) n;
do $$ begin assert (select count(*) from trabajos where fijado is not null) = 0, 'se fijó al crear'; end $$;
update trabajos set fijado = now() where id::text ~ '[123]$';
select pg_temp.falla($$update trabajos set fijado = now() where id = '10000000-0000-0000-0000-000000000004'$$);
update trabajos set texto = 'Fade' where id = '10000000-0000-0000-0000-000000000001';
do $$ begin assert (select editado from trabajos where id = '10000000-0000-0000-0000-000000000001') is not null, 'sin marca de edición'; end $$;
select pg_temp.falla($$update trabajos set autor = auth.uid()$$);

-- B recibe las menciones, no puede editar lo ajeno ni inventar actividad.
select pg_temp.soy('b');
do $$ begin assert (select count(*) from red_actividad where tipo = 'mencion') = 4, 'faltan menciones'; end $$;
update trabajos set texto = 'robado';
do $$ begin assert (select count(*) from trabajos where texto = 'robado') = 0, 'editó lo ajeno'; end $$;
select pg_temp.falla($$insert into red_actividad (destino, actor, tipo) values ('00000000-0000-0000-0000-00000000000a', auth.uid(), 'gusta')$$);
select pg_temp.falla($$select red_avisar('00000000-0000-0000-0000-00000000000a', auth.uid(), 'gusta')$$);
insert into aplausos (trabajo) values ('10000000-0000-0000-0000-000000000001');
delete from aplausos where autor = auth.uid();
insert into aplausos (trabajo) values ('10000000-0000-0000-0000-000000000001');
insert into red_seguidores (destino) values ('00000000-0000-0000-0000-00000000000a');
insert into respuestas (id, trabajo, texto) values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Qué buen fade');
do $$ begin assert (select count(*) from red_actividad where destino <> auth.uid()) = 0, 've actividad ajena'; end $$;

select pg_temp.soy('a');
do $$ begin assert (select array_agg(tipo order by tipo) from red_actividad) = array['comentario', 'gusta', 'seguidor'], 'actividad de A incorrecta'; end $$;
insert into respuestas (id, trabajo, texto, padre) values ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '¡Gracias!', '20000000-0000-0000-0000-000000000001');
select pg_temp.falla($$insert into respuestas (trabajo, texto, padre) values ('10000000-0000-0000-0000-000000000002', 'otro trabajo', '20000000-0000-0000-0000-000000000001')$$);
update red_actividad set leido = true;

-- Una respuesta a otra respuesta queda en el mismo hilo.
select pg_temp.soy('b');
do $$ begin assert (select count(*) from red_actividad where tipo = 'respuesta') = 1, 'falta el aviso de respuesta'; end $$;
insert into respuestas (id, trabajo, texto, padre) values ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'De nada', '20000000-0000-0000-0000-000000000002');
do $$ begin assert (select padre from respuestas where id = '20000000-0000-0000-0000-000000000003') = '20000000-0000-0000-0000-000000000001', 'hilo de más de un nivel'; end $$;

-- C no puede borrar comentarios ajenos; quien publicó sí.
select pg_temp.soy('c');
delete from respuestas;
do $$ begin assert (select count(*) from respuestas) = 3, 'borró comentarios ajenos'; end $$;
select pg_temp.soy('a');
delete from respuestas where id = '20000000-0000-0000-0000-000000000001';
do $$ begin assert (select count(*) from respuestas) = 0, 'no pudo moderar su trabajo'; end $$;

-- Con un bloqueo la actividad deja de verse y no se generan avisos nuevos.
insert into red_bloqueos (destino) values ('00000000-0000-0000-0000-00000000000b');
do $$ begin assert (select count(*) from red_actividad) = 0, 'sigue viendo a quien bloqueó'; end $$;

-- Fotos: cualquiera con cuenta ve las de un trabajo publicado, no las sueltas.
reset role;
insert into storage.objects (bucket_id, name) select 'trabajos', '00000000-0000-0000-0000-00000000000a/' || f from unnest(array[
  '10000000-0000-0000-0000-000000000001.webp', '10000000-0000-0000-0000-000000000001-2.webp', '10000000-0000-0000-0000-000000000001-99.webp', '90000000-0000-0000-0000-000000000001.webp', 'suelta.webp']) f;
set local role authenticated;
select pg_temp.soy('c');
do $$ begin assert (select count(*) from storage.objects) = 2, 'fotos visibles incorrectas'; end $$;
reset role;
select 'interaccion OK' as resultado;
rollback;
