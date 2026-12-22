-- Prueba de humo de 0013: cada persona edita solo su estilo y la base rechaza valores fuera de forma.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.com'), ('00000000-0000-0000-0000-00000000000b', 'b@test.com');
grant usage on schema public to authenticated;
grant select, update on public.perfiles to authenticated;
do $$ begin
  if (select count(*) from rubros where activo and estilo is null) > 0 then raise exception 'ERROR: rubro sin punto de partida'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
update perfiles set estilo = '{"primario":"#c8452d"}' where id = '00000000-0000-0000-0000-00000000000a';
update perfiles set estilo = '{"primario":"#000000"}' where id = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  if (select estilo->>'primario' from perfiles where id = '00000000-0000-0000-0000-00000000000a') is distinct from '#c8452d' then raise exception 'ERROR: no guardó el estilo propio'; end if;
  if (select estilo from perfiles where id = '00000000-0000-0000-0000-00000000000b') is not null then raise exception 'ERROR: cambió un estilo ajeno'; end if;
  begin
    update perfiles set estilo = '[1]' where id = '00000000-0000-0000-0000-00000000000a';
    raise exception 'ERROR: aceptó un estilo que no es objeto';
  exception when check_violation then raise notice 'OK rechaza lo que no es objeto'; end;
  begin
    update perfiles set estilo = jsonb_build_object('x', repeat('a', 2000)) where id = '00000000-0000-0000-0000-00000000000a';
    raise exception 'ERROR: aceptó un estilo enorme';
  exception when check_violation then raise notice 'OK rechaza estilos enormes'; end;
end $$;
rollback;
