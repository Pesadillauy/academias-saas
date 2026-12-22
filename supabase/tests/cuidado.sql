-- Prueba de denuncias, suspensiones, permiso de imagen y ayuda (0028).
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@t.com' from unnest(array['a', 'b', 'c', 'd', 'e']) x;
update perfiles set rol = 'admin' where id = '00000000-0000-0000-0000-00000000000e';
create function pg_temp.soy(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || p, true) $$;
create function pg_temp.falla(p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then return; end;
  raise exception 'Debía rechazarse: %', p_sql;
end $$;
insert into red_medios (id, autor, tipo, archivo, titulo, estado, visible_desde, seguidores) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'toma', 'a/1.mp4', 'Toma', 'visible', now(), false);
set local role authenticated;

-- Un trabajo con un menor espera revisión, sin lugar, aunque se intente publicar directo.
select pg_temp.soy('a');
insert into trabajos (id, texto) select ('10000000-0000-0000-0000-00000000000' || n)::uuid, 'Trabajo ' || n from generate_series(1, 3) n;
insert into trabajos (id, texto, permiso_imagen, estado, lugar) values ('10000000-0000-0000-0000-000000000009', 'Corte infantil', 'menor', 'visible', 'Salón');
do $$ begin assert (select estado = 'revision' and lugar is null from trabajos where id = '10000000-0000-0000-0000-000000000009'), 'el menor se publicó directo'; end $$;
select pg_temp.falla($$update trabajos set estado = 'visible' where id = '10000000-0000-0000-0000-000000000009'$$);
select pg_temp.falla($$select revisar_trabajo('10000000-0000-0000-0000-000000000009', true)$$);
select pg_temp.soy('b');
do $$ begin assert (select count(*) from trabajos) = 3, 'se ve un trabajo en revisión'; end $$;
select pg_temp.soy('e');
select revisar_trabajo('10000000-0000-0000-0000-000000000009', true);
select pg_temp.falla($$select revisar_trabajo('10000000-0000-0000-0000-000000000009', true)$$);
select pg_temp.soy('b');
do $$ begin assert (select count(*) from trabajos) = 4, 'no se aprobó'; end $$;

-- Tres personas distintas esconden un trabajo; la misma tres veces, no.
select denunciar('trabajo', '10000000-0000-0000-0000-000000000001', 'spam') from generate_series(1, 3);
insert into respuestas (id, trabajo, texto) values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'insulto');
select pg_temp.falla($$select denunciar('trabajo', gen_random_uuid(), 'spam')$$);
select pg_temp.falla($$select denunciar('nada', '10000000-0000-0000-0000-000000000001', 'spam')$$);
select pg_temp.falla($$insert into red_avisos (destino, tipo, elemento, motivo) values (auth.uid(), 'perfil', auth.uid(), 'x')$$);
do $$ begin assert (select count(*) from red_avisos) = 0 and (select count(*) from mis_denuncias()) = 1, 'quien denuncia lee de más'; end $$;
select pg_temp.soy('c');
select denunciar('trabajo', '10000000-0000-0000-0000-000000000001', 'acoso');
do $$ begin assert (select count(*) from trabajos) = 4, 'se escondió antes de tiempo'; end $$;
select pg_temp.soy('d');
select denunciar('trabajo', '10000000-0000-0000-0000-000000000001', 'acoso');
do $$ begin assert (select count(*) from trabajos) = 3, 'no se escondió'; end $$;
-- Con un menor alcanza una.
select denunciar('trabajo', '10000000-0000-0000-0000-000000000002', 'menor');
select denunciar('medio', '60000000-0000-0000-0000-000000000001', 'menor');
do $$ begin assert (select count(*) from trabajos) = 2 and (select count(*) from red_medios) = 0, 'el menor sigue visible'; end $$;
select pg_temp.soy('a');
select pg_temp.falla($$select denunciar('trabajo', '10000000-0000-0000-0000-000000000001', 'spam')$$);
select denunciar('comentario', '20000000-0000-0000-0000-000000000001', 'acoso', '  me insultó ');
select pg_temp.falla($$select resolver_denuncia((select id from mis_denuncias() limit 1), false)$$);

-- Sin falta vuelve a verse y no se esconde sola otra vez.
select pg_temp.soy('e');
select resolver_denuncia((select id from red_avisos where elemento = '10000000-0000-0000-0000-000000000002'), false);
select resolver_denuncia((select id from red_avisos where elemento = '60000000-0000-0000-0000-000000000001'), false);
select pg_temp.soy('c');
select denunciar('trabajo', '10000000-0000-0000-0000-000000000002', 'menor');
do $$ begin assert (select count(*) from trabajos where id = '10000000-0000-0000-0000-000000000002') = 1 and (select count(*) from red_medios) = 1, 'no volvió a verse'; end $$;

-- Retirar resuelve todas las denuncias de lo mismo y le avisa a quien publicó.
select pg_temp.soy('e');
select resolver_denuncia((select id from red_avisos where elemento = '10000000-0000-0000-0000-000000000001' limit 1), true, 0, 'Es publicidad engañosa.');
do $$ begin assert (select count(*) from red_avisos where elemento = '10000000-0000-0000-0000-000000000001' and not resuelto) = 0, 'quedaron denuncias abiertas'; end $$;
select resolver_denuncia((select id from red_avisos where tipo = 'comentario'), true, 7);
do $$ begin assert (select detalle from red_avisos where tipo = 'comentario') = 'me insultó' and (select copia from red_avisos where tipo = 'comentario') = 'insulto', 'no quedó registro'; end $$;
select pg_temp.falla($$select resolver_denuncia((select id from red_avisos where tipo = 'comentario'), true)$$);
select pg_temp.soy('a');
do $$ begin
  assert (select estado from trabajos where id = '10000000-0000-0000-0000-000000000001') = 'retirado', 'no se retiró';
  assert (select count(*) from respuestas) = 0, 'sigue el comentario';
  assert (select count(*) from ayuda_pedidos where tema = 'moderacion' and not leido) = 1, 'no se avisó';
  assert (select texto like '%publicidad engañosa%' from ayuda_mensajes), 'falta el motivo';
end $$;

-- Suspendido: no publica ni escribe, sí responde a PulsoLook.
select pg_temp.soy('b');
do $$ begin assert not puede_participar(), 'no quedó suspendido'; end $$;
select pg_temp.falla($$insert into trabajos (texto) values ('hola')$$);
select pg_temp.falla($$insert into respuestas (trabajo, texto) values ('10000000-0000-0000-0000-000000000003', 'hola')$$);
select pg_temp.falla($$insert into red_permisos (receptor) values ('00000000-0000-0000-0000-00000000000a')$$);
select pg_temp.falla($$delete from suspensiones; insert into trabajos (texto) values ('hola')$$);
select ayuda_responder((select id from ayuda_pedidos), 'No fue mi intención');
do $$ begin assert (select estado from ayuda_pedidos) = 'abierto', 'no se reabrió'; end $$;
select pg_temp.soy('c');
do $$ begin assert (select count(*) from ayuda_pedidos) = 0 and (select count(*) from ayuda_mensajes) = 0 and (select count(*) from suspensiones) = 0, 've ayuda ajena'; end $$;
select pg_temp.falla($$select ayuda_pedir_sin_cuenta('x@t.com', 'otro', 'hola')$$);
select pg_temp.falla($$select ayuda_escribir(auth.uid(), 'moderacion', 'hola')$$);
select pg_temp.falla($$select ayuda_pedir('devolucion', 'quiero la plata')$$);
select pg_temp.falla($$select ayuda_pedir('moderacion', 'falso')$$);
select ayuda_pedir('cuenta', 'No puedo cambiar mi foto');
select pg_temp.soy('e');
select levantar_suspension('00000000-0000-0000-0000-00000000000b');
select pg_temp.falla($$select denunciar('perfil', '00000000-0000-0000-0000-00000000000e', 'spam')$$);
select ayuda_responder((select id from ayuda_pedidos where tema = 'cuenta'), 'Probá de nuevo');
select pg_temp.soy('c');
do $$ begin assert (select estado = 'respondido' and not leido from ayuda_pedidos), 'no llegó la respuesta'; end $$;
select ayuda_leer((select id from ayuda_pedidos));
do $$ begin assert (select leido from ayuda_pedidos), 'no se marcó'; end $$;

-- Bloqueo en los dos sentidos, sin que un tercero lo averigüe.
select pg_temp.soy('b');
insert into trabajos (texto) values ('Volví');
insert into red_bloqueos (destino) values ('00000000-0000-0000-0000-00000000000a');
do $$ begin assert hay_bloqueo('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b'), 'no ve el bloqueo'; end $$;
select pg_temp.soy('a');
do $$ begin assert hay_bloqueo('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b'), 'no ve el bloqueo del otro lado'; end $$;
select pg_temp.soy('c');
do $$ begin assert not hay_bloqueo('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b'), 'un tercero lo averigua'; end $$;
reset role;

-- Un trabajo retirado sale del desafío y no puede entrar a otro (0045).
insert into desafios (id, titulo, consigna, empieza_en, cierra_envios_en, termina_en) values
  ('d0000000-0000-0000-0000-000000000001', 'Prueba', 'Una consigna de prueba', now() - interval '1 day', now() + interval '1 day', now() + interval '2 days');
insert into desafio_participaciones (trabajo, desafio, autor) values ('10000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a');
update trabajos set estado = 'retirado' where id = '10000000-0000-0000-0000-000000000003';
do $$ begin assert (select descalificada from desafio_participaciones), 'el retirado sigue en el desafío'; end $$;
delete from desafio_participaciones;
select pg_temp.falla($$insert into desafio_participaciones (trabajo, desafio, autor) values ('10000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a')$$);
select 'cuidado OK' as resultado;
rollback;
