-- Prueba de mensajes con lectura, vistas, reacciones y destacadas (0020).
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-00000000000' || l)::uuid, l || '@t.com' from unnest(array['a', 'b', 'c']) l;
insert into red_medios (id, autor, tipo, archivo, titulo, estado, visible_desde, seguidores) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'historia', 'a/1.webp', 'Nueva', 'visible', now(), false),
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'historia', 'a/2.webp', 'Vieja', 'visible', now() - interval '3 days', false),
  ('60000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'historia', 'a/3.webp', 'Pendiente', 'pendiente', null, false);
create function pg_temp.soy(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || p, true) $$;
create function pg_temp.falla(p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then return; end;
  raise exception 'Debía rechazarse: %', p_sql;
end $$;
set local role authenticated;

-- Al aceptar una solicitud los dos pueden escribir.
select pg_temp.soy('b');
insert into red_permisos (receptor) values ('00000000-0000-0000-0000-00000000000a');
do $$ begin assert (select espera from red_bandeja()), 'falta la espera'; end $$;
select pg_temp.soy('a');
do $$ begin assert (select solicitud from red_bandeja()), 'falta la solicitud'; end $$;
update red_permisos set estado = 'aceptado' where receptor = auth.uid();
insert into trabajos (id, texto) values ('10000000-0000-0000-0000-000000000001', 'Fade');
insert into red_mensajes (receptor, trabajo) values ('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001');
select pg_temp.falla($$insert into red_mensajes (receptor, texto) values ('00000000-0000-0000-0000-00000000000b', '  ')$$);
select pg_temp.falla($$insert into red_mensajes (receptor, texto) values ('00000000-0000-0000-0000-00000000000c', 'sin permiso')$$);
update red_mensajes set leido = now();
do $$ begin assert (select leido from red_mensajes) is null, 'quien envía lo marcó como leído'; end $$;
select pg_temp.soy('b');
do $$ begin assert (select sin_leer from red_bandeja()) = 1, 'cuenta mal lo que falta leer'; end $$;
select pg_temp.falla($$update red_mensajes set texto = 'cambiado'$$);
update red_mensajes set leido = now();
do $$ begin assert (select sin_leer from red_bandeja()) = 0, 'no se marcó leído'; end $$;
insert into red_mensajes (receptor, texto, medio) values ('00000000-0000-0000-0000-00000000000a', 'Qué bueno', '60000000-0000-0000-0000-000000000001');
select pg_temp.soy('c');
do $$ begin assert (select count(*) from red_bandeja()) = 0, 'un tercero ve la bandeja'; end $$;

-- Vistas y reacciones: solo de lo que se puede ver, y solo las lee quien publicó.
insert into red_vistas (medio) values ('60000000-0000-0000-0000-000000000001');
select pg_temp.falla($$insert into red_vistas (medio) values ('60000000-0000-0000-0000-000000000002')$$);
select pg_temp.falla($$insert into red_vistas (medio) values ('60000000-0000-0000-0000-000000000003')$$);
update red_vistas set reaccion = '👏';
update red_vistas set reaccion = '🔥';
select pg_temp.soy('b');
do $$ begin assert (select count(*) from red_vistas) = 0, 'ajeno ve quién miró'; end $$;
select pg_temp.soy('a');
select pg_temp.falla($$insert into red_vistas (medio) values ('60000000-0000-0000-0000-000000000001')$$);
do $$ begin
  assert (select count(*) from red_vistas) = 1, 'quien publicó no ve las vistas';
  assert (select array_agg(reaccion) from red_actividad where tipo = 'reaccion') = array['🔥'], 'aviso de reacción incorrecto';
end $$;

-- Una destacada se sigue viendo; no se puede aprobar lo propio por esa vía.
update red_medios set destacada = 'Cortes' where id = '60000000-0000-0000-0000-000000000002';
update red_medios set destacada = 'Cortes' where id = '60000000-0000-0000-0000-000000000003';
select pg_temp.falla($$update red_medios set estado = 'visible'$$);
select pg_temp.soy('b');
do $$ begin assert (select array_agg(titulo order by titulo) from red_medios) = array['Nueva', 'Vieja']::varchar[], 'historias visibles incorrectas'; end $$;
update red_medios set destacada = null;
do $$ begin assert (select count(*) from red_medios where destacada is not null) = 1, 'cambió destacadas ajenas'; end $$;
reset role;
select 'mensajes_historias OK' as resultado;
rollback;
