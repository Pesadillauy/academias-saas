-- Prueba de invitar amigos (0030): cuándo suma, qué da y qué trampas no pasan.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email, created_at, email_confirmed_at, raw_user_meta_data)
select ('00000000-0000-0000-0000-00000000000' || l)::uuid, c, now() - d::interval, case when ok then now() end, '{}' from (values
  ('a', 'ana@gmail.com', '60 days', true), ('b', 'beto@t.com', '0', true), ('c', 'a.n.a+2@googlemail.com', '0', true), ('d', 'vieja@t.com', '8 days', true),
  ('e', 'sinconfirmar@t.com', '0', false), ('f', 'admin@t.com', '60 days', true), ('0', 'beto+otra@t.com', '0', true), ('1', 'docente@t.com', '0', true)) x(l, c, d, ok);
update perfiles set rol = 'admin' where id = '00000000-0000-0000-0000-00000000000f';
create function pg_temp.uid(p text) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-00000000000' || p)::uuid $$;
create function pg_temp.soy(p text) returns void language sql as $$ select set_config('request.jwt.claim.sub', pg_temp.uid(p)::text, true) $$;
create function pg_temp.falla(p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then return; end;
  raise exception 'Debía rechazarse: %', p_sql;
end $$;
create function pg_temp.codigo(p text) returns text language sql security definer as $$ select codigo from public.invitacion_codigos where perfil_id = pg_temp.uid(p) $$;
create function pg_temp.puntos(p text) returns int language sql security definer as $$ select puntos_reputacion from public.perfiles where id = pg_temp.uid(p) $$;
create function pg_temp.insignias(p text) returns text language sql as $$
  select coalesce(string_agg(b.slug, ' ' order by b.slug), '') from public.perfil_badges pb join public.badges b on b.id = pb.badge_id where pb.perfil_id = pg_temp.uid(p) $$;

-- El enlace es siempre el mismo y sin cuenta se ve solo quién invita.
set local role authenticated;
select pg_temp.soy('a');
do $$ begin assert mi_codigo_invitacion() = mi_codigo_invitacion(), 'el enlace cambia'; end $$;
select pg_temp.falla($$select * from invitacion_codigos$$);
set local role anon;
do $$ begin
  assert (select count(*) from quien_invita(pg_temp.codigo('a'))) = 1, 'no muestra quién invita';
  assert (select count(*) from quien_invita('%')) = 0, 'código inventado';
end $$;
select pg_temp.falla($$select mi_codigo_invitacion()$$);
select pg_temp.falla($$select aceptar_invitacion('x')$$);
select pg_temp.falla($$select * from invitaciones$$);
set local role authenticated;

-- Trampas: uno mismo, el mismo correo con variantes y cuentas viejas.
do $$ begin assert not aceptar_invitacion(pg_temp.codigo('a')), 'se invitó sola'; end $$;
select pg_temp.soy('c');
do $$ begin assert not aceptar_invitacion(pg_temp.codigo('a')), 'mismo correo con variantes'; end $$;
select pg_temp.soy('d');
do $$ begin assert not aceptar_invitacion(pg_temp.codigo('a')), 'cuenta vieja'; end $$;
select pg_temp.falla($$insert into invitaciones (invitado, anfitrion) values (auth.uid(), pg_temp.uid('a'))$$);
select pg_temp.falla($$select invitacion_sumar(pg_temp.uid('b'))$$);

-- Beto se registra: queda anotado, pero suma recién al participar y una sola vez.
select pg_temp.soy('b');
do $$ begin
  assert not aceptar_invitacion('0000000000'), 'código que no existe';
  assert aceptar_invitacion(pg_temp.codigo('a')), 'no aceptó una invitación válida';
  assert not aceptar_invitacion(pg_temp.codigo('a')), 'aceptó dos veces';
  assert pg_temp.puntos('a') = 0, 'sumó sin participar';
end $$;
select pg_temp.falla($$update invitaciones set sumo_en = now()$$);
insert into trabajos (texto) values ('Fade'), ('Barba');
do $$ begin
  assert pg_temp.puntos('a') = 50, 'puntos mal sumados';
  assert pg_temp.insignias('a') = 'invita-1', 'falta la insignia';
  assert (select array_agg(id) from recomendados_por_invitar()) = array[pg_temp.uid('a')], 'no la recomienda';
end $$;
-- Segunda cuenta de Beto, y Beto no puede invitar a quien lo invitó.
select pg_temp.soy('0');
do $$ begin assert not aceptar_invitacion(pg_temp.codigo('a')), 'segunda cuenta del mismo invitado'; end $$;
select pg_temp.soy('b');
select mi_codigo_invitacion() is not null as con_codigo;
reset role;
update auth.users set created_at = now() where id = pg_temp.uid('a');
set local role authenticated;
select pg_temp.soy('a');
do $$ begin
  assert not aceptar_invitacion(pg_temp.codigo('b')), 'se invitaron entre sí';
  assert (select count(*) from red_actividad where tipo = 'invitado') = 1, 'falta el aviso';
  assert (select count(*) from recomendados_por_invitar()) = 0, 'se recomienda a sí misma';
end $$;

-- Sin correo confirmado no suma. El código guardado al registrarse también sirve.
reset role;
update auth.users set raw_user_meta_data = jsonb_build_object('invitacion', pg_temp.codigo('a')) where id in (pg_temp.uid('e'), pg_temp.uid('1'));
set local role authenticated;
select pg_temp.soy('e');
do $$ begin assert aceptar_invitacion(), 'no usó el código del registro'; end $$;
insert into trabajos (texto) values ('Uñas');
do $$ begin assert pg_temp.puntos('a') = 50, 'sumó sin confirmar el correo'; end $$;

-- Una docente invitada publica su primer curso: suma la persona y la academia, una vez.
select pg_temp.soy('1');
do $$ begin assert aceptar_invitacion(), 'docente'; end $$;
reset role;
insert into academias (id, slug, nombre, propietario_id, plan_id) values ('10000000-0000-0000-0000-000000000001', 'x', 'X', pg_temp.uid('1'), (select id from planes order by orden limit 1));
insert into cursos (id, academia_id, rubro_id, slug, titulo, modelo_acceso, estado)
  select ('20000000-0000-0000-0000-00000000000' || n)::uuid, '10000000-0000-0000-0000-000000000001', (select id from rubros limit 1), 'c' || n, 'C', 'gratis', 'borrador' from generate_series(1, 2) n;
do $$ begin assert pg_temp.puntos('a') = 50, 'sumó con un borrador'; end $$;
update cursos set estado = 'publicado' where id = '20000000-0000-0000-0000-000000000001';
update cursos set estado = 'archivado' where id = '20000000-0000-0000-0000-000000000001';
update cursos set estado = 'publicado' where id = '20000000-0000-0000-0000-000000000001';
do $$ begin
  assert pg_temp.puntos('a') = 300, 'academia mal sumada: ' || pg_temp.puntos('a');
  assert pg_temp.insignias('a') = 'invita-1 invita-academia', 'insignias: ' || pg_temp.insignias('a');
end $$;

-- Cada quien ve lo suyo y solo administración anula.
set local role authenticated;
select pg_temp.soy('d');
do $$ begin assert (select count(*) from invitaciones) = 0, 've invitaciones ajenas'; end $$;
select pg_temp.soy('a');
select pg_temp.falla($$select anular_invitacion(pg_temp.uid('b'))$$);
select pg_temp.soy('f');
select anular_invitacion(pg_temp.uid('1')), anular_invitacion(pg_temp.uid('1'));
do $$ begin
  assert pg_temp.puntos('a') = 50, 'no descontó: ' || pg_temp.puntos('a');
  assert pg_temp.insignias('a') = 'invita-1', 'no sacó la insignia';
end $$;
select anular_invitacion(pg_temp.uid('b'));
do $$ begin
  assert pg_temp.puntos('a') = 0 and pg_temp.insignias('a') = '', 'quedó premio de una anulada';
  assert (select count(*) from recomendados_por_invitar()) = 0, 'recomienda por una anulada';
end $$;
-- Lo anulado no vuelve a sumar.
select pg_temp.soy('b');
insert into trabajos (texto) values ('Otro');
do $$ begin assert pg_temp.puntos('a') = 0, 'volvió a sumar'; end $$;
reset role;
select 'invitaciones OK' as resultado;
rollback;
