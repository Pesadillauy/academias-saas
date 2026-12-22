-- Prueba de modelos y bolsa de trabajo (0029): mayoría de edad, qué ve cada quien, anotarse y responder.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email, raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000' || l)::uuid, l || '@t.com', jsonb_build_object('nombre', 'Persona ' || l) from unnest(array['a', 'b', 'c', 'd', 'e']) l;
insert into rubros (id, slug, nombre) values ('90000000-0000-0000-0000-000000000001', 'rubro-prueba', 'Rubro de prueba');
create function pg_temp.soy(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || p, true) $$;
create function pg_temp.falla(p_sql text, p_texto text default '') returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then
    if sqlerrm not ilike '%' || p_texto || '%' then raise exception 'Falló por otra cosa: % (%)', sqlerrm, p_sql; end if;
    return;
  end;
  raise exception 'Debía rechazarse: %', p_sql;
end $$;
create function pg_temp.buscar(p_id text, p_cupos int default 1, p_fecha date default null) returns void language sql as $$
  insert into oportunidades (tipo, rubro_id, titulo, detalle, pais, ciudad, zona, lugar, monto_centavos, moneda, cupos, fecha)
  values ('modelo', '90000000-0000-0000-0000-000000000001', p_id, 'Práctica de degradado con docente', 'UY', 'Paysandú', 'Centro', 'academia', 0, 'UYU', p_cupos, p_fecha) $$;
create temp table ids (nombre text, id uuid); grant all on ids to authenticated, anon;
set local role authenticated;

-- Sin declarar la edad, o siendo menor, no se publica ni se anota nadie. No se puede cambiar la respuesta.
select pg_temp.soy('a');
do $$ begin assert soy_mayor() is null, 'edad sin declarar'; end $$;
select pg_temp.falla($$select pg_temp.buscar('Busco modelo')$$, 'row-level security');
select pg_temp.falla($$select declarar_nacimiento(current_date + 1)$$, 'fecha');
do $$ begin
  assert declarar_nacimiento((current_date - interval '18 years')::date), 'cumple 18 hoy';
end $$;
select pg_temp.soy('e');
do $$ begin
  assert not declarar_nacimiento((current_date - interval '18 years' + interval '1 day')::date), 'le falta un día';
  assert not declarar_nacimiento(date '1980-01-01'), 'cambió la edad';
end $$;
select pg_temp.falla($$select pg_temp.buscar('Busco modelo')$$, 'row-level security');
select pg_temp.falla($$select * from mayoria_edad$$, 'permission');
select pg_temp.soy('b'); select declarar_nacimiento('1990-01-01');
select pg_temp.soy('c'); select declarar_nacimiento('1990-01-01');
select pg_temp.soy('d'); select declarar_nacimiento('1990-01-01');

select pg_temp.soy('a');
select pg_temp.buscar('Modelo para fade');
select pg_temp.falla($$select pg_temp.buscar('Fecha vieja', 1, current_date - 5)$$, 'pasó');
select pg_temp.falla($$insert into oportunidades (tipo, rubro_id, titulo, detalle, pais, ciudad) values ('empleo', '90000000-0000-0000-0000-000000000001', 'Busco barbero', 'Con experiencia', 'UY', 'Salto')$$, 'check');
select pg_temp.falla($$insert into oportunidades (autor_id, tipo) values ('00000000-0000-0000-0000-00000000000b', 'empleo')$$, 'permission');
select pg_temp.falla($$update oportunidades set oculta = false$$, 'permission');
select pg_temp.falla($$update oportunidades set tipo = 'empleo'$$, 'permission');
insert into ids select 'fade', id from oportunidades;
select pg_temp.falla($$select postularme((select id from ids), '')$$, 'tuya');

-- Sin cuenta se ve el aviso y no a la persona.
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
do $$ begin assert (select busca from oportunidades) = 'paysandu centro', 'sin cuenta no se ve o la búsqueda guarda tildes'; end $$;
select pg_temp.falla($$select autor_id from oportunidades$$, 'permission');
select pg_temp.falla($$select * from postulaciones$$, 'permission');
select pg_temp.falla($$select postularme((select id from ids), '')$$, 'permission');
set local role authenticated;

select pg_temp.soy('e');
select pg_temp.falla($$select postularme((select id from ids), '')$$, '18');
select pg_temp.soy('b');
insert into curriculos (compartido) values (true);
select pg_temp.falla($$select postularme((select id from ids), '', 'abcdefabcdefabcdefab')$$, 'no es tuyo');
select postularme((select id from ids), 'Tengo el pelo corto', (select codigo from curriculos));
select pg_temp.falla($$select postularme((select id from ids), '')$$, 'Ya te anotaste');
select pg_temp.falla($$insert into postulaciones (oportunidad_id, persona_id) select id, auth.uid() from ids$$, 'permission');
select pg_temp.falla($$update postulaciones set estado = 'aceptada'$$, 'permission');
select pg_temp.falla($$select responder_postulacion((select id from postulaciones), true)$$, 'No encontramos');
select pg_temp.soy('c'); select postularme((select id from ids), '');
do $$ begin assert (select count(*) from postulaciones) = 1, 've quién más se anotó'; end $$;
select pg_temp.soy('d'); select postularme((select id from ids), ''); select retirar_postulacion((select id from ids));

-- Quien publicó ve a las dos personas que siguen anotadas, acepta una y se completa.
select pg_temp.soy('a');
do $$ begin
  assert (select count(*) from postulaciones) = 2, 'lista de personas anotadas';
  assert (select count(*) from red_actividad where tipo = 'postulacion') = 3, 'avisos de personas anotadas';
end $$;
select responder_postulacion((select id from postulaciones where persona_id::text like '%b'), true);
do $$ begin assert (select estado from oportunidades) = 'cerrada', 'no se cerró al completarse'; end $$;
select pg_temp.falla($$select responder_postulacion((select id from postulaciones where persona_id::text like '%c'), true)$$, 'completaste');
insert into red_mensajes (receptor, texto) values ('00000000-0000-0000-0000-00000000000b', 'Te paso la dirección');
select pg_temp.falla($$insert into red_mensajes (receptor, texto) values ('00000000-0000-0000-0000-00000000000c', 'Hola')$$, 'row-level security');
select pg_temp.soy('b');
do $$ begin
  assert (select count(*) from red_actividad where tipo = 'postulacion_aceptada') = 1, 'falta el aviso de aceptada';
  assert (select count(*) from oportunidades) = 1, 'quien se anotó dejó de verla al cerrarse';
end $$;
select pg_temp.soy('d');
do $$ begin assert (select count(*) from red_actividad) = 0, 'aviso ajeno'; end $$;

-- Bloqueo: dejan de verse y no se puede anotar. Rechazar no se puede esquivar retirándose.
select pg_temp.soy('a');
select responder_postulacion((select id from postulaciones where persona_id::text like '%c'), false);
update oportunidades set estado = 'abierta', cupos = 5;
insert into red_bloqueos (destino) values ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000d');
do $$ begin assert (select count(*) from postulaciones) = 1, 've a quien bloqueó'; end $$;
select pg_temp.soy('b');
do $$ begin assert (select count(*) from oportunidades) = 0, 've la publicación de quien le bloqueó'; end $$;
select pg_temp.soy('d');
select pg_temp.falla($$select postularme((select id from ids), '')$$, 'disponible');
select pg_temp.soy('c'); select retirar_postulacion((select id from ids));
select pg_temp.falla($$select postularme((select id from ids), '')$$, 'Ya te anotaste');
update oportunidades set titulo = 'Ajena';
delete from oportunidades;

-- Tope de publicaciones, y vencidas u ocultas fuera de la vista.
select pg_temp.soy('a');
do $$ begin assert (select titulo from oportunidades) = 'Modelo para fade', 'la cambió o borró otra persona'; end $$;
select pg_temp.buscar('Búsqueda ' || n) from generate_series(1, 9) n;
select pg_temp.falla($$select pg_temp.buscar('Una más')$$, 'muchas');
reset role;
update oportunidades set oculta = true where titulo = 'Búsqueda 1';
update oportunidades set vence_en = now() - interval '1 minute' where titulo = 'Búsqueda 2';
set local role authenticated;
select pg_temp.soy('c');
do $$ begin assert (select count(*) from oportunidades) = 8, 'se ven ocultas o vencidas'; end $$;
-- Una denuncia por posible menor la esconde sola; una cuenta suspendida deja de mostrarse.
select denunciar('oportunidad', (select id from oportunidades where titulo = 'Búsqueda 3'), 'menor');
do $$ begin assert (select count(*) from oportunidades) = 7, 'no se escondió al denunciarla'; end $$;
reset role;
insert into suspensiones (perfil, hasta, motivo) values ('00000000-0000-0000-0000-00000000000a', now() + interval '1 day', 'prueba');
set local role authenticated;
do $$ begin assert (select count(*) from oportunidades) = 1, 've lo de una cuenta suspendida donde no se anotó'; end $$;
select pg_temp.soy('a');
select pg_temp.falla($$select pg_temp.buscar('Con suspensión')$$, 'muchas');
do $$ begin raise notice 'OK oportunidades'; end $$;
rollback;
