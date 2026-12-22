-- Prueba de los turnos (0031): horas libres, que nadie tome una hora ocupada, permisos, bloqueos y avisos.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-00000000000' || l)::uuid, l || '@t.com' from unnest(array['a', 'b', 'c', 'd']) l;
create function pg_temp.id(p text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000000' || p)::uuid $$;
create function pg_temp.soy(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', case when p = '' then '' else pg_temp.id(p)::text end, true) $$;
create function pg_temp.falla(p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then return; end;
  raise exception 'Debía rechazarse: %', p_sql;
end $$;
-- Dentro de 7 días a las 00:00 en Montevideo, para no depender del día en que corre.
create function pg_temp.dia() returns date language sql as $$ select (now() at time zone 'America/Montevideo')::date + 7 $$;
create function pg_temp.a_las(h text) returns timestamptz language sql as $$ select (pg_temp.dia() + h::time) at time zone 'America/Montevideo' $$;
create function pg_temp.agenda(extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('activa', true, 'confirma_sola', true, 'puestos', 1, 'paso_min', 30, 'anticipacion_horas', 2, 'dias_adelante', 30, 'zona', 'America/Montevideo', 'aclaracion', '',
    'servicios', jsonb_build_array(jsonb_build_object('nombre', 'Corte', 'duracion_min', 60, 'precio_centavos', 85000, 'moneda', 'UYU', 'orden', 0)),
    'horarios', jsonb_build_array(jsonb_build_object('dia', extract(isodow from pg_temp.dia()), 'desde', '10:00', 'hasta', '12:00'), jsonb_build_object('dia', extract(isodow from pg_temp.dia()), 'desde', '15:00', 'hasta', '16:00')),
    'cerrados', '[]'::jsonb) || extra $$;
create function pg_temp.servicio(p uuid) returns uuid language sql security definer as $$
  select s.id from public.turnos_servicios s join public.turnos_agendas a on a.id = s.agenda_id where s.activo and p in (a.perfil_id, a.academia_id) $$;
create function pg_temp.libres(p uuid) returns text language sql as $$
  select coalesce(string_agg(to_char(x at time zone 'America/Montevideo', 'HH24:MI'), ' ' order by x), '') from unnest(turnos_libres(pg_temp.servicio(p), pg_temp.dia(), pg_temp.dia())) x $$;
create function pg_temp.igual(a text, b text) returns void language plpgsql as $$ begin if a is distinct from b then raise exception 'Se esperaba "%" y dio "%"', b, a; end if; end $$;
insert into academias (id, slug, nombre, propietario_id, plan_id)
  select '00000000-0000-0000-0000-0000000000f1', 'prueba-turnos', 'Prueba', pg_temp.id('a'), id from planes where slug = 'creador-gratis';
insert into academia_miembros (academia_id, perfil_id) values ('00000000-0000-0000-0000-0000000000f1', pg_temp.id('d'));
insert into avisos_celulares (persona, endpoint, p256dh, auth) values (pg_temp.id('a'), 'https://fcm.googleapis.com/fcm/send/a', repeat('A', 87), repeat('B', 22));
set local role authenticated;

-- El servicio de una hora entra a las 10, 10:30 y 11, y a la tarde solo a las 15.
select pg_temp.soy('a');
select turnos_guardar(null, pg_temp.agenda());
select pg_temp.soy('b');
select pg_temp.igual(pg_temp.libres(pg_temp.id('a')), '10:00 10:30 11:00 15:00');
select pg_temp.falla($$select turnos_guardar('00000000-0000-0000-0000-0000000000f1', pg_temp.agenda())$$);
select pg_temp.falla($$insert into turnos_horarios select id, 1, '01:00', '02:00' from turnos_agendas$$);

-- Reservar ocupa la hora; no se puede a una hora que no se ofrece ni dos veces.
select turno_reservar(pg_temp.servicio(pg_temp.id('a')), pg_temp.a_las('10:00'), ' Pelo corto ');
select pg_temp.soy('c');
select pg_temp.igual(pg_temp.libres(pg_temp.id('a')), '11:00 15:00');
select pg_temp.falla($$select turno_reservar(pg_temp.servicio(pg_temp.id('a')), pg_temp.a_las('10:00'))$$);
select pg_temp.falla($$select turno_reservar(pg_temp.servicio(pg_temp.id('a')), pg_temp.a_las('10:30'))$$);
select pg_temp.falla($$select turno_reservar(pg_temp.servicio(pg_temp.id('a')), pg_temp.a_las('13:00'))$$);
select pg_temp.falla($$select turno_reservar(pg_temp.servicio(pg_temp.id('a')), pg_temp.a_las('11:07'))$$);
select pg_temp.igual((select count(*)::text from turnos), '0');
select pg_temp.falla($$insert into turnos (agenda_id, cliente, servicio, moneda, inicia, termina) select id, auth.uid(), 'x', 'UYU', now(), now() + interval '1 hour' from turnos_agendas$$);
select pg_temp.falla($$select turnos_recordar()$$);

-- Quien atiende lo ve, no reserva en su propia agenda, y anota a mano sin pisar otro turno.
select pg_temp.soy('a');
select pg_temp.igual((select servicio || '|' || nota || '|' || estado from turnos), 'Corte|Pelo corto|confirmado');
select pg_temp.igual((select tipo from red_actividad where turno is not null), 'turno_nuevo');
select pg_temp.falla($$select turno_reservar(pg_temp.servicio(pg_temp.id('a')), pg_temp.a_las('11:00'))$$);
select pg_temp.falla($$select turno_anotar(pg_temp.servicio(pg_temp.id('a')), pg_temp.dia() + time '10:30', 'Ana')$$);
select turno_anotar(pg_temp.servicio(pg_temp.id('a')), pg_temp.dia() + time '20:00', 'Ana');
select pg_temp.soy('b');
select pg_temp.falla($$select turno_anotar(pg_temp.servicio(pg_temp.id('a')), pg_temp.dia() + time '21:00', 'Ana')$$);

-- Cancelar libera la hora. Cada quien cancela solo lo suyo.
select pg_temp.soy('c');
select pg_temp.falla(format('select turno_cancelar(%L)', (select id from turnos limit 1)));
reset role;
create temp table t0 as select id from turnos where cliente is not null;
grant select on t0 to authenticated;
set local role authenticated;
select pg_temp.falla($$select turno_cancelar((select id from t0))$$);
select pg_temp.soy('b');
select turno_cancelar((select id from t0));
select pg_temp.falla($$select turno_cancelar((select id from t0))$$);
select pg_temp.igual(pg_temp.libres(pg_temp.id('a')), '10:00 10:30 11:00 15:00');

-- Guardar de nuevo con otro servicio da de baja el anterior; un día cerrado no ofrece horas; dos puestos permiten dos turnos a la vez.
select pg_temp.soy('a');
select turnos_guardar(null, pg_temp.agenda(jsonb_build_object('cerrados', jsonb_build_array(jsonb_build_object('desde', pg_temp.dia(), 'hasta', pg_temp.dia())))));
select pg_temp.soy('b');
select pg_temp.igual(pg_temp.libres(pg_temp.id('a')), '');
select pg_temp.soy('a');
select turnos_guardar(null, pg_temp.agenda('{"puestos": 2, "confirma_sola": false}'));
select pg_temp.soy('b');
select turno_reservar(pg_temp.servicio(pg_temp.id('a')), pg_temp.a_las('10:00'));
select pg_temp.soy('c');
select pg_temp.igual(pg_temp.libres(pg_temp.id('a')), '10:00 10:30 11:00 15:00');
select turno_reservar(pg_temp.servicio(pg_temp.id('a')), pg_temp.a_las('10:30'));
select pg_temp.falla($$select turno_reservar(pg_temp.servicio(pg_temp.id('a')), pg_temp.a_las('11:00'))$$);
select pg_temp.falla($$select turno_confirmar((select id from turnos where estado = 'pendiente'))$$);

-- Confirmar avisa; bloquear esconde la agenda y cancela lo que quedaba.
select pg_temp.soy('a');
select turno_confirmar((select id from turnos where cliente = pg_temp.id('b') and estado = 'pendiente'));
insert into red_bloqueos (destino) values (pg_temp.id('c'));
select pg_temp.soy('c');
select pg_temp.igual(pg_temp.libres(pg_temp.id('a')), '');
select pg_temp.igual((select estado from turnos), 'cancelado');
select pg_temp.falla($$select turno_reservar(pg_temp.servicio(pg_temp.id('a')), pg_temp.a_las('15:00'))$$);
select pg_temp.soy('b');
select pg_temp.igual((select string_agg(tipo, ' ') from red_actividad where turno is not null), 'turno_confirmado');

-- Academia: solo la propietaria cambia la agenda, el equipo atiende y se ve sin cuenta. La de una persona pide cuenta.
select pg_temp.soy('a');
select turnos_guardar('00000000-0000-0000-0000-0000000000f1', pg_temp.agenda());
select pg_temp.soy('d');
select pg_temp.falla($$select turnos_guardar('00000000-0000-0000-0000-0000000000f1', pg_temp.agenda())$$);
select turno_anotar(pg_temp.servicio('00000000-0000-0000-0000-0000000000f1'), pg_temp.dia() + time '10:00', 'Beto');
set local role anon;
select pg_temp.soy('');
select pg_temp.igual(pg_temp.libres('00000000-0000-0000-0000-0000000000f1'), '11:00 15:00');
select pg_temp.igual(pg_temp.libres(pg_temp.id('a')), '');
select pg_temp.igual((select count(*)::text from turnos_agendas), '1');
select pg_temp.falla($$select * from turnos$$);
select pg_temp.falla($$select turno_reservar(pg_temp.servicio('00000000-0000-0000-0000-0000000000f1'), pg_temp.a_las('11:00'))$$);

-- Un rato apartado por otra parte ocupa la agenda; vencido, no. Desde la página nadie aparta directo.
reset role;
create temp table ag as select id from turnos_agendas where academia_id is not null;
do $$ declare a uuid := (select id from ag); o uuid := gen_random_uuid(); begin
  if not agenda_apartar(a, pg_temp.a_las('15:00'), 30, 'prueba', o, now() + interval '30 minutes') then raise exception 'no apartó'; end if;
  if agenda_apartar(a, pg_temp.a_las('15:00'), 30, 'prueba', gen_random_uuid()) then raise exception 'apartó dos veces'; end if;
  perform pg_temp.igual(pg_temp.libres('00000000-0000-0000-0000-0000000000f1'), '11:00');
  if not agenda_apartar(a, pg_temp.a_las('15:00'), 30, 'prueba', o) then raise exception 'no quedó en firme'; end if;
  update agenda_apartados set vence_en = now() - interval '1 minute';
  perform pg_temp.igual(pg_temp.libres('00000000-0000-0000-0000-0000000000f1'), '11:00 15:00');
  if not agenda_apartar(a, pg_temp.a_las('15:00'), 30, 'prueba', gen_random_uuid()) then raise exception 'el vencido siguió ocupando'; end if;
  if (select count(*) from agenda_apartados) <> 1 then raise exception 'no borró los vencidos'; end if;
end $$;
set local role authenticated;
select pg_temp.soy('b');
select pg_temp.falla($$select agenda_apartar(gen_random_uuid(), now(), 30, 'x', gen_random_uuid())$$);
select pg_temp.falla($$select * from agenda_apartados$$);

-- El recordatorio sale una sola vez, y al celular llega cada aviso con su texto.
reset role;
update turnos set inicia = now() + interval '20 hours', termina = now() + interval '21 hours', creado = now() - interval '3 days' where cliente = pg_temp.id('b') and estado = 'confirmado';
select pg_temp.igual(turnos_recordar()::text || turnos_recordar()::text, '10');
select pg_temp.igual((select string_agg(tipo, ' ' order by id) from avisos_cola where tipo like 'turno%'), 'turno_nuevo turno_liberado turno_pedido turno_pedido');
select pg_temp.igual((select texto from avisos_cola where tipo = 'turno_nuevo'), 'Corte, ' || to_char(pg_temp.dia(), 'DD/MM') || ' a las 10:00');
do $$ begin raise notice 'OK turnos'; end $$;
rollback;
