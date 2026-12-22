-- Prueba de humo de 0024: nace apagado, solo lo ve y maneja un admin, y nada se publica dos veces.
\set ON_ERROR_STOP 1
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'c1@test.com'), ('00000000-0000-0000-0000-0000000000c2', 'c2@test.com');
update perfiles set rol = 'admin' where id = '00000000-0000-0000-0000-0000000000c1';
insert into contenido_piezas (id, tipo, publico, archivos, titulo, texto, orden) values
  ('prueba-uno', 'imagen', 'todos', '[{"ruta":"a.jpg"}]', 'Uno', 'Uno', 1), ('prueba-dos', 'imagen', 'todos', '[{"ruta":"b.jpg"}]', 'Dos', 'Dos', 2);
insert into contenido_envios (pieza, canal, franja, estado) values ('prueba-uno', 'facebook', '2027-01-01', 'publicado');
do $$ begin
  begin
    insert into contenido_envios (pieza, canal, franja) values ('prueba-uno', 'facebook', '2027-01-02');
    raise exception 'ERROR: publicó dos veces la misma pieza';
  exception when unique_violation then raise notice 'OK una pieza sale una sola vez por canal'; end;
  begin
    insert into contenido_envios (pieza, canal, franja) values ('prueba-dos', 'facebook', '2027-01-01');
    raise exception 'ERROR: dos piezas en el mismo horario';
  exception when unique_violation then raise notice 'OK un horario se usa una sola vez por canal'; end;
end $$;
insert into contenido_envios (pieza, canal, franja, estado) values ('prueba-dos', 'facebook', '2027-01-02', 'fallo');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c2', true);
do $$ declare n int; begin
  if exists (select 1 from contenido_config) or exists (select 1 from contenido_piezas) or exists (select 1 from contenido_envios) then raise exception 'ERROR: lo ve quien no es admin'; end if;
  update contenido_config set activo = true, activado_en = now(); get diagnostics n = row_count;
  if n > 0 then raise exception 'ERROR: lo prendió quien no es admin'; end if;
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', true);
do $$ declare n int; begin
  if (select activo from contenido_config) then raise exception 'ERROR: nació prendido'; end if;
  update contenido_config set activo = true, activado_en = now(), canales = '{facebook}', horas = '{12,19}'; get diagnostics n = row_count;
  if n <> 1 then raise exception 'ERROR: el admin no pudo prenderlo'; end if;
  delete from contenido_envios where pieza in ('prueba-uno', 'prueba-dos'); get diagnostics n = row_count;
  if n <> 1 then raise exception 'ERROR: solo se reintenta lo que falló (%)', n; end if;
  begin
    update contenido_config set horas = '{25}';
    raise exception 'ERROR: aceptó la hora 25';
  exception when check_violation then raise notice 'OK rechaza horas inválidas'; end;
end $$;
rollback;
