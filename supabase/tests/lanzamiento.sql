-- Prueba de humo de 0012: módulo sin requisitos, rubro del feed y Founder Pass.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'docente@test.com'), ('00000000-0000-0000-0000-00000000000b', 'alumna@test.com'),
  ('00000000-0000-0000-0000-00000000000c', 'ajena@test.com');
insert into academias (id, slug, nombre, propietario_id, plan_id, verificada)
values ('10000000-0000-0000-0000-000000000001', 'lab', 'Lab', '00000000-0000-0000-0000-00000000000a', (select id from planes where slug='creador-gratis'), true);
insert into cursos (id, academia_id, rubro_id, slug, titulo, modelo_acceso, estado)
values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', (select id from rubros where slug='barberia'), 'c', 'C', 'gratis', 'publicado');
insert into modulos (id, curso_id, orden, titulo) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 1, 'Sin requisitos'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 2, 'Con requisito'),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', 3, 'Final');
insert into requisitos_modulo (id, modulo_id, tipo, titulo) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 'revision_docente', 'Práctica en clase');
grant usage on schema public to authenticated;
create function pg_temp.falla(q text, que text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'OK % : %', que, sqlerrm; return; end;
  raise exception 'ERROR: se permitió %', que;
end $$;
grant execute on function pg_temp.falla(text, text) to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select pg_temp.falla($$select completar_modulo('30000000-0000-0000-0000-000000000001')$$, 'completar sin inscripción');
select inscribirme('20000000-0000-0000-0000-000000000001') is not null;
select pg_temp.falla($$select completar_modulo('30000000-0000-0000-0000-000000000003')$$, 'completar un módulo bloqueado');
select completar_modulo('30000000-0000-0000-0000-000000000001');
select completar_modulo('30000000-0000-0000-0000-000000000001');
select pg_temp.falla($$select completar_modulo('30000000-0000-0000-0000-000000000002')$$, 'saltear un requisito');
select pg_temp.falla($$insert into modulos_completados values ('00000000-0000-0000-0000-00000000000b','30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001')$$, 'escribir progreso desde el cliente');
select pg_temp.falla($$select marcar_revision_docente('40000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b')$$, 'auto revisión');
select pg_temp.falla($$select activar_pase_fundador('10000000-0000-0000-0000-000000000001')$$, 'pase de una academia ajena');
select pg_temp.falla($$select mover_modulo('30000000-0000-0000-0000-000000000002', true)$$, 'reordenar un curso ajeno');
insert into trabajos (texto, rubro_id) values ('fade', (select id from rubros where slug='barberia'));

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
select marcar_revision_docente('40000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000b');
select mover_modulo('30000000-0000-0000-0000-000000000002', true);
do $$ begin if (select string_agg(titulo, '|' order by orden) from modulos) <> 'Con requisito|Sin requisitos|Final' then raise exception 'ERROR: orden de módulos'; end if; end $$;
select mover_modulo('30000000-0000-0000-0000-000000000002', false);
select activar_pase_fundador('10000000-0000-0000-0000-000000000001') = activar_pase_fundador('10000000-0000-0000-0000-000000000001') as pase_idempotente;
select pg_temp.falla($$update pases_fundador set termina_en = now() + interval '9 years'$$, 'extender el pase');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
select completar_modulo('30000000-0000-0000-0000-000000000003');
do $$ begin
  if (select count(*) from estado_modulos('20000000-0000-0000-0000-000000000001') where estado='completado') <> 3 then raise exception 'ERROR: el curso no se completó'; end if;
  if (select count(*) from certificados where perfil_id = auth.uid()) <> 1 then raise exception 'ERROR: sin certificado'; end if;
  if (select count(*) from pases_fundador) <> 0 then raise exception 'ERROR: pase visible para terceros'; end if;
end $$;
rollback;
