-- Prueba de humo de historias, mensajes con permiso y verificación (0007 + 0009).
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@t.com'),
  ('00000000-0000-0000-0000-00000000000b', 'b@t.com'),
  ('00000000-0000-0000-0000-00000000000c', 'admin@t.com');
update perfiles set rol = 'admin' where id = '00000000-0000-0000-0000-00000000000c';
insert into red_medios (id, autor, tipo, archivo, titulo, estado, visible_desde, seguidores) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'historia', 'a/1.webp', 'Solo seguidores', 'visible', now(), true),
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'historia', 'a/2.webp', 'Pendiente', 'pendiente', null, false),
  ('60000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'historia', 'a/3.webp', 'Vencida', 'visible', now() - interval '25 hours', false);

create function pg_temp.soy(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || p, true) $$;
create function pg_temp.falla(p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then return; end;
  raise exception 'Debía rechazarse: %', p_sql;
end $$;
set local role authenticated;

-- B no ve historias de A hasta seguirlo; nunca la pendiente ni la vencida.
select pg_temp.soy('b');
do $$ begin assert (select count(*) from red_medios) = 0, 've historias sin seguir'; end $$;
insert into red_seguidores (destino) values ('00000000-0000-0000-0000-00000000000a');
do $$ begin assert (select array_agg(titulo) from red_medios) = array['Solo seguidores']::varchar[], 'historias visibles incorrectas'; end $$;

-- Un mensaje sin permiso se rechaza, y nadie se autoriza a sí mismo.
select pg_temp.falla($$insert into red_mensajes (receptor, texto) values ('00000000-0000-0000-0000-00000000000a', 'hola')$$);
insert into red_permisos (receptor) values ('00000000-0000-0000-0000-00000000000a');
update red_permisos set estado = 'aceptado';
do $$ begin assert (select estado from red_permisos) = 'pendiente', 'se autorizó solo'; end $$;
select pg_temp.soy('a');
update red_permisos set estado = 'aceptado';
select pg_temp.soy('b');
insert into red_mensajes (receptor, texto) values ('00000000-0000-0000-0000-00000000000a', 'hola');
select pg_temp.falla($$insert into red_mensajes (receptor, texto) values ('00000000-0000-0000-0000-00000000000a', 'muy rápido')$$);
select pg_temp.soy('c');
do $$ begin assert (select count(*) from red_mensajes) = 0, 'un tercero lee mensajes'; end $$;

-- La insignia aparece solo si la aprueba un admin.
select pg_temp.soy('b');
insert into red_verificacion (tipo, respaldo) values ('Docente', 'https://ejemplo.com');
update red_verificacion set estado = 'aprobada';
do $$ begin assert red_insignia('00000000-0000-0000-0000-00000000000b') is null, 'se verificó solo'; end $$;
select pg_temp.soy('c');
update red_verificacion set estado = 'aprobada';
do $$ begin assert red_insignia('00000000-0000-0000-0000-00000000000b') = 'Docente', 'falta la insignia'; end $$;

-- Al bloquear se corta el seguimiento, las historias y los mensajes.
select pg_temp.soy('a');
insert into red_bloqueos (destino) values ('00000000-0000-0000-0000-00000000000b');
select pg_temp.soy('b');
do $$ begin assert (select count(*) from red_medios) = 0 and (select count(*) from red_mensajes) = 0, 'el bloqueo no corta'; end $$;
reset role;
do $$ begin assert (select bool_and(estado = 'rechazado') from red_permisos), 'el permiso sigue activo'; end $$;
select 'flujo_red OK' as resultado;
rollback;
