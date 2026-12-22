-- Prueba de los avisos en el celular (0022): quién los activa, qué entra en la cola y que salga una sola vez.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-00000000000' || l)::uuid, l || '@t.com' from unnest(array['a', 'b', 'c']) l;
create function pg_temp.soy(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || p, true) $$;
create function pg_temp.falla(p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then return; end;
  raise exception 'Debía rechazarse: %', p_sql;
end $$;
create function pg_temp.activar(p text) returns uuid language sql as $$ select avisos_activar('https://fcm.googleapis.com/fcm/send/' || p, repeat('A', 87), repeat('B', 22)) $$;
-- Lo que sale de la cola, como "destino:tipo".
create function pg_temp.salen() returns text language sql security definer as $$
  select coalesce(string_agg(right(t.endpoint, 1) || ':' || t.tipo, ' ' order by t.tipo, t.endpoint), '') from public.avisos_tomar() t $$;
set local role authenticated;

-- Sin ningún celular activado no se encola nada.
select pg_temp.soy('a');
insert into trabajos (id, texto) values ('10000000-0000-0000-0000-000000000001', 'Fade');
select pg_temp.soy('b');
insert into red_seguidores (actor, destino) values (auth.uid(), '00000000-0000-0000-0000-00000000000a');
do $$ begin assert pg_temp.salen() = '', 'encoló sin celulares'; end $$;

-- Solo servicios de avisos conocidos, y cada quien ve y borra lo suyo.
select pg_temp.falla($$select avisos_activar('https://interno.local/x', repeat('A', 87), repeat('B', 22))$$);
select pg_temp.falla($$select avisos_activar('https://fcm.googleapis.com.malo.com/x', repeat('A', 87), repeat('B', 22))$$);
select pg_temp.falla($$select avisos_activar('https://fcm.googleapis.com@malo.com/x', repeat('A', 87), repeat('B', 22))$$);
select pg_temp.activar('b');
select pg_temp.soy('a');
select pg_temp.activar('a');
do $$ begin assert (select count(*) from avisos_celulares) = 1, 've celulares ajenos'; end $$;
select pg_temp.falla($$select endpoint from avisos_celulares$$);
select pg_temp.falla($$select * from avisos_claves$$);
select pg_temp.falla($$select * from avisos_cola$$);
select pg_temp.falla($$select * from avisos_tomar()$$);
select pg_temp.falla($$select avisos_encolar('00000000-0000-0000-0000-00000000000b', auth.uid(), 'mensaje', null, 'falso')$$);

-- Un me gusta avisa una vez, aunque se saque y se vuelva a poner.
select pg_temp.soy('b');
insert into aplausos (trabajo, autor) values ('10000000-0000-0000-0000-000000000001', auth.uid());
do $$ begin assert pg_temp.salen() = 'a:gusta', 'no avisó el me gusta'; assert pg_temp.salen() = '', 'salió dos veces'; end $$;
delete from aplausos where autor = auth.uid();
insert into aplausos (trabajo, autor) values ('10000000-0000-0000-0000-000000000001', auth.uid());
do $$ begin assert pg_temp.salen() = '', 'repitió el me gusta'; end $$;
insert into respuestas (trabajo, autor, texto) values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'Qué prolijo');

-- Mensajes: pedido, aceptación (una sola) y mensaje.
insert into red_permisos (receptor) values ('00000000-0000-0000-0000-00000000000a');
do $$ begin assert pg_temp.salen() = 'a:comentario a:solicitud', 'pedido o comentario'; end $$;
select pg_temp.soy('a');
update red_permisos set estado = 'aceptado' where receptor = auth.uid();
insert into red_mensajes (receptor, texto) values ('00000000-0000-0000-0000-00000000000b', 'Hola');
do $$ begin assert pg_temp.salen() = 'b:aceptada b:mensaje', 'aceptación o mensaje'; end $$;

-- Lo que la persona apagó no se encola.
insert into avisos_preferencias (mensajes) values (false);
select pg_temp.falla($$insert into avisos_preferencias (persona) values ('00000000-0000-0000-0000-00000000000b')$$);
select pg_temp.soy('b');
insert into red_mensajes (receptor, texto) values ('00000000-0000-0000-0000-00000000000a', 'Hola');
do $$ begin assert pg_temp.salen() = '', 'avisó algo apagado'; end $$;

-- El mismo celular con otra cuenta deja de avisarle a la anterior.
select pg_temp.soy('c');
select pg_temp.activar('b');
select pg_temp.soy('b');
do $$ begin assert (select count(*) from avisos_celulares) = 0, 'el celular quedó en dos cuentas'; end $$;

-- Hasta 10 por persona.
select pg_temp.activar('x' || n) from generate_series(1, 12) n;
do $$ begin assert (select count(*) from avisos_celulares) = 10, 'más de 10 celulares'; end $$;
delete from avisos_celulares;
do $$ begin assert (select count(*) from avisos_celulares) = 0, 'no pudo borrar los suyos'; end $$;
rollback;
