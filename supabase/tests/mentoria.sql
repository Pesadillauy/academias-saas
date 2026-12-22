-- Prueba de humo de 0035: ofrecer, reservar, pagar, repartir, mover, cancelar, devolver, entrar y permisos.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'docente@test.com'), ('00000000-0000-0000-0000-00000000000b', 'alumna@test.com'),
  ('00000000-0000-0000-0000-00000000000c', 'otro@test.com');
insert into academias (id, slug, nombre, propietario_id, plan_id, verificada)
values ('10000000-0000-0000-0000-00000000000a', 'lab', 'Lab', '00000000-0000-0000-0000-00000000000a', (select id from planes where slug = 'creador-gratis'), true);
insert into turnos_agendas (perfil_id) values ('00000000-0000-0000-0000-00000000000a');
-- Abierto todos los días de 9 a 20.
insert into turnos_horarios (agenda_id, dia, desde, hasta) select a.id, d, '09:00', '20:00' from turnos_agendas a, generate_series(1, 7) d;
create function pg_temp.falla(q text, que text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK % : %', que, sqlerrm; return; end;
  raise exception 'ERROR: se permitió %', que;
end $$;
create function pg_temp.es(obtenido text, esperado text, que text) returns void language plpgsql as $$
begin if obtenido is distinct from esperado then raise exception 'ERROR %: % en vez de %', que, obtenido, esperado; end if; raise notice 'OK %', que; end $$;
grant execute on all functions in schema pg_temp to authenticated;
create function pg_temp.soy(x text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || x, true) $$;
grant execute on function pg_temp.soy(text) to authenticated;

set local role authenticated;
select pg_temp.soy('b');
select pg_temp.falla($$select guardar_mentoria('10000000-0000-0000-0000-00000000000a', true, '', 30, 100000, 'UYU')$$, 'ofrecer en una academia ajena');
select pg_temp.soy('a');
select guardar_mentoria('10000000-0000-0000-0000-00000000000a', true, 'Te corrijo el degradado', 30, 100000, 'UYU') as m \gset
select pg_temp.falla($$select guardar_mentoria('10000000-0000-0000-0000-00000000000a', true, '', 5, 100000, 'UYU')$$, 'una mentoría de 5 minutos');
select pg_temp.falla(format($$select crear_orden_mentoria(%L, now() + interval '3 days', 'demo')$$, :'m'), 'reservarse a uno mismo');
select pg_temp.falla($$update mentorias set precio_centavos = 1$$, 'escribir la oferta a mano');

-- Reservar guarda el horario; otra persona ya no lo ve.
select pg_temp.soy('b');
select min(inicia_en) as h1 from mentoria_huecos(:'m') where inicia_en > now() + interval '3 days' \gset
select min(inicia_en) as h2 from mentoria_huecos(:'m') where inicia_en > now() + interval '5 days' \gset
select pg_temp.falla(format($$select crear_orden_mentoria(%L, %L::timestamptz + interval '7 minutes', 'demo')$$, :'m', :'h1'), 'un horario que no se ofrece');
select id as o1, monto_centavos as p1 from crear_orden_mentoria(:'m', :'h1', 'demo', 'Se me marca la línea') \gset
select pg_temp.es(:'p1', '100000', 'el precio sale de la base');
select pg_temp.soy('c');
select pg_temp.es((select count(*)::text from mentoria_huecos(:'m') where inicia_en = :'h1'), '0', 'el horario guardado no se ofrece');
select pg_temp.falla(format($$select crear_orden_mentoria(%L, %L, 'demo')$$, :'m', :'h1'), 'tomar un horario guardado');
select pg_temp.es((select count(*)::text from mentoria_reservas), '0', 'un tercero no ve la reserva');
select pg_temp.falla($$select agenda_soltar('mentoria', gen_random_uuid())$$, 'soltar horarios desde afuera');
select pg_temp.falla($$insert into mentoria_reservas (mentoria_id) values (gen_random_uuid())$$, 'insertar una reserva a mano');
reset role;

-- Pagar confirma una sola vez y deja la parte del docente retenida desde la videollamada.
select aplicar_pago_aprobado(:'o1', 'men-1', 100000, 'UYU', 5000, 19000, 76000, 2000) is not null as pago;
select aplicar_pago_aprobado(:'o1', 'men-1', 100000, 'UYU', 5000, 19000, 76000, 2000) is not null as reintento;
select id as r1, estado as e1 from mentoria_reservas where orden_id = :'o1' \gset
select pg_temp.es(:'e1', 'confirmada', 'el pago confirma');
select pg_temp.es((select count(*) || ' ' || sum(monto_centavos) from movimientos_saldo), '1 76000', 'el neto va a la billetera una vez');
select pg_temp.es((select (disponible_desde = :'h1'::timestamptz + interval '30 minutes' + interval '14 days')::text from movimientos_saldo), 'true', 'se libera 14 días después de la videollamada');

set local role authenticated;
select pg_temp.soy('b');
select pg_temp.falla(format('select mentoria_entrar(%L)', :'r1'), 'entrar antes de hora');
select pg_temp.falla(format($$select mentoria_devolver_trabajo(%L, 'Muy bien')$$, :'r1'), 'que el alumno se corrija solo');
insert into storage.objects (bucket_id, name) select 'mentorias', :'r1' || '/' || n || '.jpg' from generate_series(1, 5) n;
select pg_temp.falla(format($$insert into storage.objects (bucket_id, name) values ('mentorias', %L)$$, :'r1' || '/6.jpg'), 'subir más de 5 archivos');
select pg_temp.soy('c');
select pg_temp.es((select count(*)::text from storage.objects where bucket_id = 'mentorias'), '0', 'un tercero no ve los archivos');
select pg_temp.falla(format($$insert into storage.objects (bucket_id, name) values ('mentorias', %L)$$, :'r1' || '/x.jpg'), 'subir a una reserva ajena');
select pg_temp.falla(format('select mentoria_cancelar(%L)', :'r1'), 'cancelar una reserva ajena');
select pg_temp.soy('a');
select pg_temp.es((select count(*)::text from storage.objects where bucket_id = 'mentorias'), '5', 'el docente ve los archivos');

-- El alumno cambia el horario; el docente cancela; el alumno elige otro.
select pg_temp.soy('b');
select mentoria_mover(:'r1', :'h2');
select pg_temp.es((select count(*)::text from mentoria_huecos(:'m') where inicia_en = :'h1'), '1', 'el horario viejo queda libre');
select pg_temp.es((select count(*)::text from mentoria_huecos(:'m') where inicia_en = :'h2'), '0', 'el nuevo queda ocupado');
select pg_temp.soy('a');
select pg_temp.es(mentoria_cancelar(:'r1', 'Me surgió un viaje'), 'sin_horario', 'el docente cancela');
select pg_temp.soy('b');
select mentoria_mover(:'r1', :'h1');
select pg_temp.es((select estado from mentoria_reservas where id = :'r1'), 'confirmada', 'elegir otro horario la reactiva');
reset role;

-- Llega la hora: entran los dos y el docente escribe la corrección.
update mentoria_reservas set inicia_en = now() - interval '20 minutes', termina_en = now() + interval '10 minutes' where id = :'r1';
set local role authenticated;
select pg_temp.falla(format('select mentoria_mover(%L, %L)', :'r1', :'h2'), 'cambiar con la hora encima');
select pg_temp.es(mentoria_entrar(:'r1'), 'alumno', 'entra el alumno');
select pg_temp.soy('c');
select pg_temp.falla(format('select mentoria_entrar(%L)', :'r1'), 'que entre un tercero');
select pg_temp.soy('a');
select pg_temp.es(mentoria_entrar(:'r1'), 'docente', 'entra el docente');
select mentoria_devolver_trabajo(:'r1', 'Subí medio punto la guía');
select pg_temp.falla(format('select mentoria_cancelar(%L)', :'r1'), 'cancelar con los dos adentro');
select pg_temp.soy('b');
select pg_temp.falla(format('select mentoria_cancelar(%L)', :'r1'), 'pedir devolución si el docente entró');
reset role;

-- El docente no entra: el alumno recupera su dinero.
update mentoria_reservas set docente_entro_en = null where id = :'r1';
set local role authenticated;
select pg_temp.es(mentoria_cancelar(:'r1'), 'por_devolver', 'docente ausente, se devuelve');
reset role;
select aplicar_reembolso('demo', 'men-1');
select pg_temp.es((select estado from mentoria_reservas where id = :'r1'), 'reembolsada', 'la devolución cierra la reserva');
select pg_temp.es((select sum(monto_centavos)::text from movimientos_saldo), '0', 'la devolución descuenta la billetera');

-- Pago tarde: venció el horario guardado y lo tomó otra persona.
set local role authenticated;
select pg_temp.soy('b');
select id as o2 from crear_orden_mentoria(:'m', :'h2', 'demo') \gset
reset role;
update mentoria_reservas set vence_en = now() - interval '1 minute' where orden_id = :'o2';
update agenda_apartados set vence_en = now() - interval '1 minute' where origen = 'mentoria';
set local role authenticated;
select pg_temp.soy('c');
select id as o3 from crear_orden_mentoria(:'m', :'h2', 'demo') \gset
reset role;
select aplicar_pago_aprobado(:'o3', 'men-3', 100000, 'UYU', 5000, 19000, 76000, 2000) is not null as pago;
select aplicar_pago_aprobado(:'o2', 'men-2', 100000, 'UYU', 5000, 19000, 76000, 2000) is not null as pago_tarde;
select pg_temp.es((select estado from mentoria_reservas where orden_id = :'o3'), 'confirmada', 'quien pagó a tiempo tiene el horario');
select pg_temp.es((select estado from mentoria_reservas where orden_id = :'o2'), 'sin_horario', 'quien pagó tarde elige otro');
set local role authenticated;
select pg_temp.soy('b');
select pg_temp.es(mentoria_cancelar((select id from mentoria_reservas where orden_id = :'o2')), 'por_devolver', 'o pide la devolución');

-- Una suspensión frena las reservas nuevas de los dos lados.
reset role;
insert into suspensiones (perfil, hasta, motivo) values ('00000000-0000-0000-0000-00000000000a', now() + interval '1 day', 'prueba');
select pg_temp.es(mentoria_vigente(:'m')::text, 'false', 'docente suspendido no vende');
update suspensiones set perfil = '00000000-0000-0000-0000-00000000000b';
set local role authenticated;
select pg_temp.soy('b');
select pg_temp.falla(format($$select crear_orden_mentoria(%L, (select inicia_en from mentoria_huecos(%L) limit 1), 'demo')$$, :'m', :'m'), 'reservar con la cuenta suspendida');
reset role;
delete from suspensiones;

-- Un bloqueo entre los dos cierra la agenda.
reset role;
insert into red_bloqueos (actor, destino) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');
set local role authenticated;
select pg_temp.es((select count(*)::text from mentoria_huecos(:'m')), '0', 'con bloqueo no hay horarios');
rollback;
