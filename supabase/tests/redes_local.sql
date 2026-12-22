-- Prueba de humo de 0021: cada quien carga solo sus redes y su local, y la base rechaza valores fuera de forma.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.com'), ('00000000-0000-0000-0000-00000000000b', 'b@test.com');
insert into academias (id, slug, nombre, propietario_id, plan_id)
  select '00000000-0000-0000-0000-0000000000f1', 'prueba-local', 'Prueba', '00000000-0000-0000-0000-00000000000b', id from planes where slug = 'creador-gratis';
grant usage on schema public to authenticated;
grant select, update on public.perfiles, public.academias to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
update perfiles set redes = '{"instagram":"a"}', local_fisico = '{"direccion":"x"}' where id = '00000000-0000-0000-0000-00000000000a';
update perfiles set redes = '{"instagram":"a"}' where id = '00000000-0000-0000-0000-00000000000b';
update academias set local_fisico = '{"direccion":"ajena"}' where slug = 'prueba-local';
do $$ begin
  if (select redes->>'instagram' from perfiles where id = '00000000-0000-0000-0000-00000000000a') is distinct from 'a' then raise exception 'ERROR: no guardó las redes propias'; end if;
  if (select redes from perfiles where id = '00000000-0000-0000-0000-00000000000b') is not null then raise exception 'ERROR: cambió redes ajenas'; end if;
  if (select local_fisico from academias where slug = 'prueba-local') is not null then raise exception 'ERROR: cambió un local ajeno'; end if;
  begin
    update perfiles set redes = '[1]' where id = '00000000-0000-0000-0000-00000000000a';
    raise exception 'ERROR: aceptó redes que no son objeto';
  exception when check_violation then null; end;
  begin
    update perfiles set local_fisico = jsonb_build_object('x', repeat('a', 5000)) where id = '00000000-0000-0000-0000-00000000000a';
    raise exception 'ERROR: aceptó un local enorme';
  exception when check_violation then null; end;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
update academias set local_fisico = '{"direccion":"propia"}' where slug = 'prueba-local';
do $$ begin
  if (select local_fisico->>'direccion' from academias where slug = 'prueba-local') is distinct from 'propia' then raise exception 'ERROR: quien es propietario no pudo guardar su local'; end if;
  raise notice 'OK redes y local';
end $$;
rollback;
