-- Prueba del desafío de la semana (0033): participar, votar, trampas y cierre.
\set ON_ERROR_STOP 1
begin;
delete from desafios;
insert into auth.users (id, email, raw_user_meta_data, created_at, email_confirmed_at) select
  ('00000000-0000-0000-0000-00000000000' || x)::uuid, x || '@desafio.t', jsonb_build_object('nombre', 'Persona ' || x),
  case when x = '9' then now() else now() - interval '30 days' end, now() from unnest(array['a','b','c','d','e','f','9']) x;
update perfiles set rol = 'admin' where id = '00000000-0000-0000-0000-00000000000f';
create function pg_temp.id(p text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000000' || p)::uuid $$;
create function pg_temp.soy(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.id(p)::text, true), set_config('request.jwt.claims', json_build_object('sub', pg_temp.id(p))::text, true) $$;
create function pg_temp.t(p text) returns uuid language sql as $$ select ('10000000-0000-0000-0000-00000000000' || p)::uuid $$;
create function pg_temp.d(p int) returns uuid language sql as $$ select ('d0000000-0000-0000-0000-00000000000' || p)::uuid $$;
create function pg_temp.falla(p_sql text, p_dice text default '') returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then
    assert sqlerrm ilike '%' || p_dice || '%', format('%s falló por otra cosa: %s', p_sql, sqlerrm);
    return;
  end;
  raise exception 'Debía rechazarse: %', p_sql;
end $$;
insert into trabajos (id, autor, texto, rubro_id) select pg_temp.t(x), pg_temp.id(x), 'Trabajo ' || x, (select id from rubros where slug = case x when 'd' then 'unas' else 'barberia' end) from unnest(array['a','b','c','d']) x;
insert into trabajos (id, autor, texto, rubro_id) select pg_temp.t('1'), pg_temp.id('a'), 'Otro de A', (select id from rubros where slug = 'barberia');

-- Solo administración crea. Nadie toca estado, votos ni puestos a mano.
set local role authenticated;
select pg_temp.soy('a');
select pg_temp.falla($$insert into desafios (titulo, consigna, empieza_en, cierra_envios_en, termina_en) values ('Mío', 'Una consigna larga', now(), now() + interval '1 day', now() + interval '2 days')$$, 'row-level');
select pg_temp.soy('f');
insert into desafios (titulo, consigna, rubro_id, empieza_en, cierra_envios_en, termina_en) values
  ('El mejor degradado', 'Subí tu degradado más prolijo', (select id from rubros where slug = 'barberia'), now() - interval '10 days', now() + interval '1 day', now() + interval '2 days');
select pg_temp.falla($$insert into desafios (titulo, consigna, empieza_en, cierra_envios_en, termina_en) values ('Al revés', 'Una consigna larga', now(), now() - interval '1 day', now())$$, 'check');
select pg_temp.falla($$update desafios set estado = 'finalizado'$$, 'permission');
reset role;
update desafios set id = pg_temp.d(1);
insert into desafios (id, titulo, consigna, empieza_en, cierra_envios_en, termina_en) values
  (pg_temp.d(2), 'Futuro', 'Todavía no empezó', now() + interval '1 day', now() + interval '2 days', now() + interval '3 days'),
  (pg_temp.d(3), 'Sin entregas', 'Ya no recibe trabajos', now() - interval '3 days', now() - interval '1 day', now() + interval '3 days'),
  (pg_temp.d(4), 'Libre', 'Vale cualquier rubro', now() - interval '3 days', now() + interval '1 day', now() + interval '3 days');

set local role authenticated;
select pg_temp.soy('a');
select pg_temp.falla($$insert into desafio_participaciones (trabajo, desafio, autor) values (pg_temp.t('a'), pg_temp.d(1), auth.uid())$$, 'permission');
select pg_temp.falla($$select desafio_participar(pg_temp.d(1), pg_temp.t('b'))$$, 'tuyo');
select pg_temp.falla($$select desafio_participar(pg_temp.d(2), pg_temp.t('a'))$$, 'abierto');
select pg_temp.falla($$select desafio_participar(pg_temp.d(3), pg_temp.t('a'))$$, 'cerró');
select desafio_participar(pg_temp.d(1), pg_temp.t('a'));
select pg_temp.falla($$select desafio_participar(pg_temp.d(1), pg_temp.t('1'))$$, 'Ya presentaste');
select pg_temp.falla($$select desafio_participar(pg_temp.d(4), pg_temp.t('a'))$$, 'otro desafío');
select desafio_participar(pg_temp.d(4), pg_temp.t('1'));
select pg_temp.falla($$select desafio_votar(pg_temp.t('a'), true)$$, 'propio');
select pg_temp.soy('d');
select pg_temp.falla($$select desafio_participar(pg_temp.d(1), pg_temp.t('d'))$$, 'barbería');
select desafio_participar(pg_temp.d(4), pg_temp.t('d'));
select pg_temp.soy('b'); select desafio_participar(pg_temp.d(1), pg_temp.t('b'));
select pg_temp.soy('c'); select desafio_participar(pg_temp.d(1), pg_temp.t('c'));

-- Votos: se cuentan una vez, se pueden sacar y no se ven los ajenos.
select pg_temp.soy('9');
select pg_temp.falla($$select desafio_votar(pg_temp.t('a'), true)$$, 'nueva');
select pg_temp.soy('d');
do $$ begin
  assert desafio_votar(pg_temp.t('b'), true) = 2, 'primer voto';
  assert desafio_votar(pg_temp.t('b'), true) = 2, 'el mismo voto contó dos veces';
  assert desafio_votar(pg_temp.t('b'), false) = 3, 'no se pudo sacar';
  perform desafio_votar(pg_temp.t('b'), true);
end $$;
select pg_temp.falla($$insert into desafio_votos (trabajo, votante, desafio) values (pg_temp.t('c'), auth.uid(), pg_temp.d(1))$$, 'permission');
select pg_temp.falla($$select anulado from desafio_votos$$, 'permission');
select pg_temp.soy('b');
do $$ begin
  assert (select count(*) from desafio_votos) = 0, 've votos ajenos';
  assert (select votantes from desafio_numeros(pg_temp.d(1))) = 1, 'cuenta de votantes';
  assert (select count(*) from desafio_galeria(pg_temp.d(1)) where votos is not null) = 0, 'muestra votos antes de tiempo';
  assert (select count(*) from desafio_revision(pg_temp.d(1))) = 0, 'revisión visible para cualquiera';
end $$;
select pg_temp.falla($$select desafio_administrar(pg_temp.d(1), 'cancelar')$$, 'administradores');
select pg_temp.falla($$select desafios_cerrar()$$, 'permission');
select pg_temp.falla($$select * from desafio_dudosos(pg_temp.d(1))$$, 'permission');

-- El tope es de 3 por desafío.
reset role;
insert into auth.users (id, email, raw_user_meta_data, created_at, email_confirmed_at) select ('00000000-0000-0000-0001-00000000000' || n)::uuid, n || '@otro.t', '{"nombre":"Otro"}', now() - interval '2 days', now() from generate_series(1, 5) n;
insert into trabajos (id, autor, texto) select ('10000000-0000-0000-0001-00000000000' || n)::uuid, ('00000000-0000-0000-0001-00000000000' || n)::uuid, 'x' from generate_series(1, 2) n;
insert into desafio_participaciones (trabajo, desafio, autor) select id, pg_temp.d(4), autor from trabajos where id::text like '10000000-0000-0000-0001-%';
set local role authenticated;
select pg_temp.soy('e');
do $$ begin
  perform desafio_votar(x, true) from unnest(array[pg_temp.t('1'), pg_temp.t('d'), '10000000-0000-0000-0001-000000000001'::uuid]) x;
end $$;
select pg_temp.falla($$select desafio_votar('10000000-0000-0000-0001-000000000002', true)$$, 'tus 3 votos');

-- A quien bloqueaste no lo ves ni lo votás.
select pg_temp.soy('c');
insert into red_bloqueos (destino) values (pg_temp.id('b'));
select pg_temp.falla($$select desafio_votar(pg_temp.t('b'), true)$$, 'ya no participa');
do $$ begin assert (select count(*) from desafio_galeria(pg_temp.d(1))) = 2, 'muestra a quien bloqueó'; end $$;

-- Tres cuentas recién creadas votan solo a A: si definen al ganador, no se cierra solo.
reset role;
insert into desafio_votos (trabajo, votante, desafio) select pg_temp.t('a'), ('00000000-0000-0000-0001-00000000000' || n)::uuid, pg_temp.d(1) from generate_series(3, 5) n;
update desafios set termina_en = now(), cierra_envios_en = now() where id = pg_temp.d(1);
do $$ begin
  assert (select count(*) from desafio_dudosos(pg_temp.d(1))) = 3, 'dudosos';
  assert desafios_cerrar() = 0, 'cerró con el resultado en duda';
end $$;
set local role authenticated;
select pg_temp.falla($$select desafio_votar(pg_temp.t('a'), true)$$, 'cerrada');
select pg_temp.soy('f');
do $$ begin assert (select dudosos from desafio_revision(pg_temp.d(1)) where trabajo = pg_temp.t('a')) = 3, 'la revisión no los marca'; end $$;
select desafio_administrar(pg_temp.d(1), 'anular', pg_temp.t('a'));
reset role;
do $$ begin
  assert desafios_cerrar() = 1, 'no cerró';
  assert (select trabajo from desafio_participaciones where desafio = pg_temp.d(1) and puesto = 1) = pg_temp.t('b'), 'ganador equivocado';
  assert (select count(*) from red_actividad where tipo = 'desafio' and destino = pg_temp.id('b')) = 1, 'sin aviso';
  assert desafios_cerrar() = 0, 'cerró dos veces';
end $$;

-- Una denuncia sin resolver sobre el primero también espera; administración decide.
insert into red_avisos (actor, destino, tipo, elemento, motivo) values (pg_temp.id('b'), pg_temp.id('a'), 'trabajo', pg_temp.t('1'), 'Otro');
update desafios set termina_en = now(), cierra_envios_en = now() where id = pg_temp.d(4);
do $$ begin assert desafios_cerrar() = 0, 'cerró con una denuncia'; end $$;
set local role authenticated;
select pg_temp.soy('f');
select desafio_administrar(pg_temp.d(4), 'descalificar', pg_temp.t('1'));
select pg_temp.falla($$select desafio_administrar(pg_temp.d(2), 'publicar')$$, 'todavía no terminó');
select desafio_administrar(pg_temp.d(4), 'publicar');
select desafio_administrar(pg_temp.d(2), 'cancelar');
select pg_temp.falla($$select desafio_administrar(pg_temp.d(4), 'cancelar')$$, 'ya terminó');
select pg_temp.soy('b');
do $$ begin
  assert (select trabajo from desafio_galeria(pg_temp.d(4)) where puesto = 1) = pg_temp.t('d'), 'ganó quien quedó fuera';
  assert (select count(*) from desafio_participaciones where trabajo = pg_temp.t('1')) = 0, 'se ve la descalificada';
end $$;
-- Sin votos no hay ganador.
reset role;
insert into desafios (id, titulo, consigna, empieza_en, cierra_envios_en, termina_en) values (pg_temp.d(5), 'Vacío', 'Nadie participó acá', now() - interval '3 days', now(), now());
do $$ begin assert desafios_cerrar() = 1, 'el vacío no cerró'; end $$;
-- Sin cuenta se lee la consigna y nada más.
set local role anon;
do $$ begin assert (select count(*) from desafios) = 5, 'anon no ve los desafíos'; end $$;
select pg_temp.falla($$select * from desafio_participaciones$$, 'permission');
reset role;
select 'desafios OK' as resultado;
rollback;
