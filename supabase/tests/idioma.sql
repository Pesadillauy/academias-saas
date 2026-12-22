-- Prueba de 0060: cada persona guarda y ve solo su idioma.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@t.com'), ('00000000-0000-0000-0000-00000000000b', 'b@t.com');
create function pg_temp.falla(p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then return; end;
  raise exception 'Debía rechazarse: %', p_sql;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
insert into idiomas_perfil (idioma) values ('pt') on conflict (perfil_id) do update set idioma = excluded.idioma;
insert into idiomas_perfil (idioma) values ('es') on conflict (perfil_id) do update set idioma = excluded.idioma;
select pg_temp.falla($$insert into idiomas_perfil values ('00000000-0000-0000-0000-00000000000b', 'pt')$$);
select pg_temp.falla($$update idiomas_perfil set idioma = 'fr'$$);
do $$ begin assert (select idioma from idiomas_perfil) = 'es', 'no guardó el último'; end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
do $$ begin assert (select count(*) from idiomas_perfil) = 0, 've el idioma de otra persona'; end $$;
set local role anon;
select pg_temp.falla('select * from idiomas_perfil');
rollback;
