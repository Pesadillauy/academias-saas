-- Prueba de la receta de cada trabajo y su crédito (0036).
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@t.com', '{"nombre":"Ana"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@t.com', '{"nombre":"Beto"}');
create function pg_temp.soy(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || p, true) $$;
create function pg_temp.falla(p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then return; end;
  raise exception 'Debía rechazarse: %', p_sql;
end $$;
do $$ begin assert (select count(*) from rubros where receta is null) = 0, 'rubros sin guía de receta'; end $$;
set local role authenticated;

select pg_temp.soy('a');
insert into trabajos (id, texto, receta) values ('10000000-0000-0000-0000-000000000001', 'Balayage', '{"productos":[{"nombre":"7.1"}]}');
insert into trabajos (id, texto) values ('10000000-0000-0000-0000-000000000002', 'Sin receta');
select pg_temp.falla($$insert into trabajos (texto, receta) values ('x', '[]')$$);
select pg_temp.falla($$insert into trabajos (texto, receta) values ('x', jsonb_build_object('nota', repeat('a', 13000)))$$);
update trabajos set receta = '{"nota":"ok"}' where id = '10000000-0000-0000-0000-000000000001';

-- B la ve y la repite con crédito, pero no la puede cambiar.
select pg_temp.soy('b');
do $$ begin assert (select receta->>'nota' from trabajos where id = '10000000-0000-0000-0000-000000000001') = 'ok', 'no ve la receta'; end $$;
update trabajos set receta = null where id = '10000000-0000-0000-0000-000000000001';
do $$ begin assert (select receta from trabajos where id = '10000000-0000-0000-0000-000000000001') is not null, 'cambió una receta ajena'; end $$;
insert into trabajos (id, texto, basado_en) values
  ('10000000-0000-0000-0000-000000000003', 'Repetido', '10000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000004', 'Origen sin receta', '10000000-0000-0000-0000-000000000002');
do $$ begin
  assert (select basado_en from trabajos where id = '10000000-0000-0000-0000-000000000003') is not null, 'falta el crédito';
  assert (select basado_en from trabajos where id = '10000000-0000-0000-0000-000000000004') is null, 'crédito a un trabajo sin receta';
end $$;
select pg_temp.falla($$update trabajos set basado_en = null where id = '10000000-0000-0000-0000-000000000003'$$);

-- Si el original se borra, el trabajo que lo repitió queda.
select pg_temp.soy('a');
delete from trabajos where id = '10000000-0000-0000-0000-000000000001';
do $$ begin assert (select count(*) from trabajos where id = '10000000-0000-0000-0000-000000000003' and basado_en is null) = 1, 'se perdió la repetición'; end $$;

-- Con un bloqueo no se ve ni se acredita.
insert into trabajos (id, texto, receta) values ('10000000-0000-0000-0000-000000000005', 'Otra', '{"nota":"x"}');
insert into red_bloqueos (destino) values ('00000000-0000-0000-0000-00000000000b');
select pg_temp.soy('b');
insert into trabajos (id, texto, basado_en) values ('10000000-0000-0000-0000-000000000006', 'Bloqueado', '10000000-0000-0000-0000-000000000005');
do $$ begin assert (select basado_en from trabajos where id = '10000000-0000-0000-0000-000000000006') is null, 'acreditó a quien lo bloqueó'; end $$;
reset role;
select 'recetas OK' as resultado;
rollback;
