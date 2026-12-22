-- =============================================================================
-- 0017 · Gustos: qué rubros le interesan a cada persona
--   Un solo registro por persona y rubro: si lo eligió y cuántos puntos sumó usándolo.
--   Los puntos pierden la mitad cada 30 días, así lo reciente pesa más que lo viejo.
--   No se guarda el historial de lo que miró. Cada persona ve solo lo suyo.
--   Se puede ejecutar más de una vez.
-- =============================================================================

create table if not exists public.gustos (
  perfil_id      uuid not null references public.perfiles on delete cascade,
  rubro_id       uuid not null references public.rubros on delete cascade,
  elegido        boolean not null default false,
  puntos         double precision not null default 0 check (puntos >= 0),
  actualizado_en timestamptz not null default now(),   -- momento al que corresponden los puntos
  vista_en       timestamptz,
  primary key (perfil_id, rubro_id)
);
alter table public.gustos enable row level security;
revoke all on public.gustos from public, anon, authenticated;
grant select on public.gustos to authenticated;
grant all on public.gustos to service_role;
drop policy if exists "gustos: ver los propios" on public.gustos;
create policy "gustos: ver los propios" on public.gustos for select to authenticated using (perfil_id = auth.uid());

-- Cuándo respondió la pregunta de intereses, aunque haya sido "ahora no".
alter table public.perfiles add column if not exists intereses_en timestamptz;

-- -----------------------------------------------------------------------------
-- 1. Puntos
-- -----------------------------------------------------------------------------
create or replace function public.peso_gusto(p_senal text)
returns double precision language sql immutable as $$
  select case p_senal when 'mirar' then 1 when 'aplauso' then 3 when 'comentario' then 4 when 'guardado' then 5
    when 'seguir' then 5 when 'publicar' then 8 when 'inscripcion' then 12 when 'compra' then 30 else 0 end::double precision
$$;
create or replace function public.gusto_hoy(p_puntos double precision, p_desde timestamptz)
returns double precision language sql stable as $$
  select p_puntos * power(0.5::double precision, greatest(0, extract(epoch from now() - p_desde))::double precision / 2592000)
$$;

create or replace function public.sumar_gusto(p_perfil uuid, p_rubro uuid, p_puntos double precision)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_perfil is null or p_rubro is null then return; end if;
  if p_puntos > 0 then
    insert into gustos as g (perfil_id, rubro_id, puntos) values (p_perfil, p_rubro, p_puntos)
    on conflict (perfil_id, rubro_id) do update set puntos = gusto_hoy(g.puntos, g.actualizado_en) + excluded.puntos, actualizado_en = now();
  else
    update gustos set puntos = greatest(0, gusto_hoy(puntos, actualizado_en) + p_puntos), actualizado_en = now()
     where perfil_id = p_perfil and rubro_id = p_rubro;
  end if;
end $$;
revoke execute on function public.sumar_gusto(uuid, uuid, double precision) from public, anon, authenticated;

-- Rubro principal de cada persona, según lo que publica y lo que enseña. Respeta los permisos de quien consulta.
create or replace function public.rubro_de_personas(p_personas uuid[])
returns table (perfil_id uuid, rubro_id uuid)
language sql stable set search_path = public as $$
  select distinct on (x.persona) x.persona, x.rubro_id
    from (select autor as persona, t.rubro_id, count(*) as n from trabajos t where autor = any(p_personas) and t.rubro_id is not null group by 1, 2
          union all
          select instructor_id, c.rubro_id, 3 * count(*) from cursos c where instructor_id = any(p_personas) and estado = 'publicado' group by 1, 2) x
   group by x.persona, x.rubro_id
   order by x.persona, sum(x.n) desc, x.rubro_id
$$;
revoke execute on function public.rubro_de_personas(uuid[]) from public, anon;
grant execute on function public.rubro_de_personas(uuid[]) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 2. Aprender del uso. Un error acá nunca frena un me gusta ni un pago.
-- -----------------------------------------------------------------------------
create or replace function public.aprender_gusto()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  f jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  v_signo int := case when tg_op = 'DELETE' then -1 else 1 end;
  v_senal text := tg_argv[0]; v_perfil uuid; v_rubro uuid;
begin
  begin
    v_perfil := coalesce(f->>'actor', f->>'autor', f->>'perfil_id')::uuid;
    if tg_table_name = 'inscripciones' then
      if f->>'origen' = 'compra' then v_senal := 'compra'; end if;
      select rubro_id into v_rubro from cursos where id = (f->>'curso_id')::uuid;
    elsif tg_table_name = 'trabajos' then
      v_rubro := (f->>'rubro_id')::uuid;
    elsif tg_table_name = 'red_seguidores' then
      select r.rubro_id into v_rubro from rubro_de_personas(array[(f->>'destino')::uuid]) r;
    else
      select rubro_id into v_rubro from trabajos where id = (f->>'trabajo')::uuid;
    end if;
    perform sumar_gusto(v_perfil, v_rubro, v_signo * peso_gusto(v_senal));
  exception when others then
    raise warning 'aprender_gusto (%): %', tg_table_name, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.aprender_gusto() from public, anon, authenticated;

drop trigger if exists aplausos_gusto on public.aplausos;
create trigger aplausos_gusto after insert or delete on public.aplausos for each row execute function public.aprender_gusto('aplauso');
drop trigger if exists respuestas_gusto on public.respuestas;
create trigger respuestas_gusto after insert on public.respuestas for each row execute function public.aprender_gusto('comentario');
drop trigger if exists guardados_gusto on public.red_guardados;
create trigger guardados_gusto after insert or delete on public.red_guardados for each row execute function public.aprender_gusto('guardado');
drop trigger if exists seguidores_gusto on public.red_seguidores;
create trigger seguidores_gusto after insert or delete on public.red_seguidores for each row execute function public.aprender_gusto('seguir');
drop trigger if exists trabajos_gusto on public.trabajos;
create trigger trabajos_gusto after insert on public.trabajos for each row execute function public.aprender_gusto('publicar');
drop trigger if exists inscripciones_gusto on public.inscripciones;
create trigger inscripciones_gusto after insert on public.inscripciones for each row execute function public.aprender_gusto('inscripcion');
-- Quien ya estaba inscripto y después compra.
drop trigger if exists inscripciones_gusto_compra on public.inscripciones;
create trigger inscripciones_gusto_compra after update of origen on public.inscripciones
  for each row when (new.origen = 'compra' and old.origen <> 'compra') execute function public.aprender_gusto('compra');

-- Mirar pesa poco y recargar la misma página no suma.
create or replace function public.registrar_vista(p_rubro text)
returns void language plpgsql security definer set search_path = public as $$
declare v_rubro uuid;
begin
  if auth.uid() is null then return; end if;
  select id into v_rubro from rubros where slug = p_rubro and activo;
  if v_rubro is null then return; end if;
  if exists (select 1 from gustos where perfil_id = auth.uid() and rubro_id = v_rubro and vista_en > now() - interval '10 seconds') then return; end if;
  perform sumar_gusto(auth.uid(), v_rubro, peso_gusto('mirar'));
  update gustos set vista_en = now() where perfil_id = auth.uid() and rubro_id = v_rubro;
end $$;
revoke execute on function public.registrar_vista(text) from public, anon;
grant execute on function public.registrar_vista(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Elegir y consultar
-- -----------------------------------------------------------------------------
create or replace function public.guardar_intereses(p_rubros text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  update gustos g set elegido = false
   where g.perfil_id = auth.uid() and g.elegido
     and not exists (select 1 from rubros r where r.id = g.rubro_id and r.slug = any(p_rubros));
  insert into gustos (perfil_id, rubro_id, elegido)
  select auth.uid(), id, true from rubros where slug = any(p_rubros) and activo
  on conflict (perfil_id, rubro_id) do update set elegido = true;
  update perfiles set intereses_en = now() where id = auth.uid();
end $$;
revoke execute on function public.guardar_intereses(text[]) from public, anon;
grant execute on function public.guardar_intereses(text[]) to authenticated;

-- Los rubros de quien consulta: los que eligió y los que más usa (al menos un quinto del principal,
-- para que mirar algo una vez de paso no cambie su página). Elegir vale 20 puntos y no vence.
create or replace function public.mis_gustos()
returns table (rubro_id uuid, slug text)
language sql stable set search_path = public as $$
  with g as (
    select x.rubro_id, r.slug, x.elegido, gusto_hoy(x.puntos, x.actualizado_en) + case when x.elegido then 20 else 0 end as p
      from gustos x join rubros r on r.id = x.rubro_id and r.activo
     where x.perfil_id = auth.uid()
  )
  select g.rubro_id, g.slug from g
   where g.elegido or (g.p >= 1.5 and g.p >= 0.2 * (select max(p) from g))
   order by g.p desc, g.slug
$$;
revoke execute on function public.mis_gustos() from public, anon;
grant execute on function public.mis_gustos() to authenticated;

-- El muro "Para vos": cada 5 trabajos, 4 son de sus rubros, de quienes sigue o propios, y 1 de otro rubro.
-- Dentro de cada grupo, lo más nuevo primero. Si un grupo se termina, sigue el otro.
create or replace function public.trabajos_para_mi(p_desde int, p_limite int)
returns table (id uuid)
language sql stable set search_path = public as $$
  with lim as (select least(greatest(p_desde, 0), 100000) as desde, least(greatest(p_limite, 0), 100) as cuantos),
  mis as (select array(select m.rubro_id from mis_gustos() m) as rubros,
                 array(select s.destino from red_seguidores s where s.actor = auth.uid()) || auth.uid() as gente),
  propios as (
    select t.id, t.creado from trabajos t, mis
     where t.rubro_id = any(mis.rubros) or t.autor = any(mis.gente)
     order by t.creado desc, t.id limit (select desde + cuantos from lim)),
  otros as (
    select t.id, t.creado from trabajos t, mis
     where not (coalesce(t.rubro_id = any(mis.rubros), false) or t.autor = any(mis.gente))
     order by t.creado desc, t.id limit (select desde + cuantos from lim)),
  fila as (
    select p.id, p.n + (p.n - 1) / 4 as lugar, 0 as grupo from (select x.id, row_number() over (order by x.creado desc, x.id) as n from propios x) p
    union all
    select o.id, o.n * 5, 1 from (select x.id, row_number() over (order by x.creado desc, x.id) as n from otros x) o)
  select fila.id from fila order by lugar, grupo offset (select desde from lim) limit (select cuantos from lim)
$$;
revoke execute on function public.trabajos_para_mi(int, int) from public, anon;
grant execute on function public.trabajos_para_mi(int, int) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Punto de partida: lo que cada persona ya hizo antes de esta migración
-- -----------------------------------------------------------------------------
insert into public.gustos (perfil_id, rubro_id, puntos)
select h.perfil, h.rubro, sum(public.gusto_hoy(public.peso_gusto(h.senal), h.cuando))
  from (
    select i.perfil_id as perfil, c.rubro_id as rubro, case when i.origen = 'compra' then 'compra' else 'inscripcion' end as senal, i.creado_en as cuando
      from public.inscripciones i join public.cursos c on c.id = i.curso_id
    union all select autor, rubro_id, 'publicar', creado from public.trabajos
    union all select a.autor, t.rubro_id, 'aplauso', t.creado from public.aplausos a join public.trabajos t on t.id = a.trabajo
    union all select r.autor, t.rubro_id, 'comentario', r.creado from public.respuestas r join public.trabajos t on t.id = r.trabajo
    union all select g.actor, t.rubro_id, 'guardado', t.creado from public.red_guardados g join public.trabajos t on t.id = g.trabajo
  ) h
 where h.rubro is not null
 group by h.perfil, h.rubro
on conflict (perfil_id, rubro_id) do nothing;

notify pgrst, 'reload schema';

create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ('0017','gustos') on conflict (version) do nothing;
