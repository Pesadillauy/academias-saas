-- Prueba de humo de 0017: elegir, aprender del uso, mezclar el muro y permisos.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.com'), ('00000000-0000-0000-0000-00000000000b', 'b@test.com'), ('00000000-0000-0000-0000-00000000000c', 'c@test.com');
grant usage on schema public to anon, authenticated;
create function pg_temp.falla(q text, que text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK % : %', que, sqlerrm; return; end;
  raise exception 'ERROR: se permitió %', que;
end $$;
create function pg_temp.es(obtenido text, esperado text, que text) returns void language plpgsql as $$
begin if obtenido is distinct from esperado then raise exception 'ERROR %: % en vez de %', que, obtenido, esperado; end if; raise notice 'OK %', que; end $$;
create function pg_temp.gustos() returns text language sql as $$ select coalesce(string_agg(slug, ','), '') from mis_gustos() $$;
-- m = maquillaje, b = barbería, en el orden en que se ven.
create function pg_temp.muro(d int, l int) returns text language sql as $$
  select string_agg(left(t.texto, 1), '' order by x.n) from rows from (trabajos_para_mi(d, l)) with ordinality x(id, n) join trabajos t on t.id = x.id $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into academias (id, slug, nombre, propietario_id, plan_id)
select '10000000-0000-0000-0000-00000000000b', 'ac', 'Academia', '00000000-0000-0000-0000-00000000000b', id from planes where slug = 'creador-gratis';
insert into cursos (id, academia_id, rubro_id, instructor_id, slug, titulo, modelo_acceso, estado)
select '20000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', id, '00000000-0000-0000-0000-00000000000b', 'curso', 'Curso', 'gratis', 'publicado' from rubros where slug = 'unas';
-- 10 de barbería, todos más nuevos que los 10 de maquillaje.
insert into trabajos (id, autor, texto, rubro_id, creado)
select ('30000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid, '00000000-0000-0000-0000-00000000000c', case when n <= 10 then 'barba' else 'maquillaje' end,
       (select id from rubros where slug = case when n <= 10 then 'barberia' else 'maquillaje' end), now() - make_interval(hours => n)
  from generate_series(1, 20) n;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select pg_temp.es(pg_temp.gustos(), '', 'cuenta nueva sin gustos');
select pg_temp.es(pg_temp.muro(0, 12), 'bbbbbbbbbbmm', 'sin gustos, lo más nuevo primero');
select guardar_intereses(array['maquillaje', 'no-existe']);
select pg_temp.es(pg_temp.gustos(), 'maquillaje', 'interés elegido');
select pg_temp.es((select (intereses_en is not null)::text from perfiles where id = auth.uid()), 'true', 'no se le vuelve a preguntar');
select pg_temp.es(pg_temp.muro(0, 10), 'mmmmbmmmmb', 'cuatro propios y uno de otro rubro');
select pg_temp.es(pg_temp.muro(10, 11), 'mmbbbbbbbb', 'se termina un grupo y sigue el otro');
select pg_temp.es((select count(distinct id)::text from (select * from trabajos_para_mi(0, 7) union all select * from trabajos_para_mi(7, 7) union all select * from trabajos_para_mi(14, 7)) x), '20', 'las páginas no repiten ni saltean');

select registrar_vista('barberia');
select registrar_vista('barberia');
select pg_temp.es((select round(puntos)::text from gustos where puntos > 0), '1', 'recargar no suma');
select pg_temp.es(pg_temp.gustos(), 'maquillaje', 'mirar una vez no cambia la página');
insert into aplausos (trabajo) values ('30000000-0000-0000-0000-000000000001');
insert into red_guardados (trabajo) values ('30000000-0000-0000-0000-000000000001');
select pg_temp.es(pg_temp.gustos(), 'maquillaje,barberia', 'aprende de lo que marca y guarda');
delete from aplausos where autor = auth.uid();
delete from red_guardados where actor = auth.uid();
select pg_temp.es(pg_temp.gustos(), 'maquillaje', 'se desdice al quitarlos');
insert into red_seguidores (destino) values ('00000000-0000-0000-0000-00000000000b');
select pg_temp.es(pg_temp.gustos(), 'maquillaje,unas', 'seguir a quien enseña uñas suma uñas');
select inscribirme('20000000-0000-0000-0000-00000000000b');
select pg_temp.es((select round(puntos)::text from gustos g join rubros r on r.id = g.rubro_id where r.slug = 'unas'), '17', 'inscribirse pesa más que seguir');
reset role;
update inscripciones set origen = 'compra';
set local role authenticated;
select pg_temp.es(pg_temp.gustos(), 'unas,maquillaje', 'comprar pesa más que elegir');
select guardar_intereses('{}');
select pg_temp.es(pg_temp.gustos(), 'unas', 'puede quitar lo que eligió');

-- Permisos
select pg_temp.falla($$insert into gustos (perfil_id, rubro_id, puntos) select auth.uid(), id, 99 from rubros limit 1$$, 'escribir puntos a mano');
select pg_temp.falla($$select sumar_gusto(auth.uid(), (select id from rubros limit 1), 99)$$, 'sumarse puntos');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select pg_temp.es((select count(*)::text from gustos), '0', 'no se ven los gustos ajenos');
set local role anon;
select pg_temp.falla($$select * from gustos$$, 'leer gustos sin cuenta');
select pg_temp.falla($$select * from mis_gustos()$$, 'consultar gustos sin cuenta');

-- Lo viejo pierde peso
reset role;
update gustos set actualizado_en = now() - interval '300 days';
select pg_temp.es((select (max(gusto_hoy(puntos, actualizado_en)) < 0.1)::text from gustos), 'true', 'a los 300 días casi no cuenta');
delete from perfiles where id = '00000000-0000-0000-0000-00000000000a';
delete from trabajos;
select pg_temp.es((select count(*)::text from gustos where perfil_id = '00000000-0000-0000-0000-00000000000a'), '0', 'al borrar la cuenta se borra todo');
rollback;
