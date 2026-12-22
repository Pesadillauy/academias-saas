-- =============================================================================
-- 0026 · Armador de cursos
--   material_modulo: lo que el docente contó de cada clase (pasos, errores, práctica, fotos).
--     De ahí salen el guion y las láminas. Lo ve solo el equipo del curso.
--     La forma la valida src/dominio/armador.ts.
--   crear_curso_armado: crea curso, módulos, quiz y prácticas en un solo paso, con los permisos de quien llama.
--   usos_redactor: tope diario del ayudante con inteligencia artificial, que se paga por uso.
-- =============================================================================
create table if not exists public.material_modulo (
  modulo_id       uuid primary key references public.modulos on delete cascade,
  clase           jsonb not null check (jsonb_typeof(clase) = 'object' and length(clase::text) <= 24000),
  actualizado_en  timestamptz not null default now()
);
alter table public.material_modulo enable row level security;
revoke all on public.material_modulo from public, anon, authenticated;
grant select, insert, update, delete on public.material_modulo to authenticated;
grant all on public.material_modulo to service_role;
drop policy if exists "material: staff" on public.material_modulo;
create policy "material: staff" on public.material_modulo for all to authenticated
  using (public.es_staff_curso(public.curso_de_modulo(modulo_id)))
  with check (public.es_staff_curso(public.curso_de_modulo(modulo_id)));

-- SECURITY INVOKER: cada insert pasa por las políticas de su tabla.
create or replace function public.crear_curso_armado(p_academia uuid, p_curso jsonb, p_modulos jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_curso uuid; v_modulo uuid; v_requisito uuid; v_pregunta uuid;
  v_base text := p_curso->>'slug'; v_slug text := v_base; v_n int := 1;
  m record; q record;
begin
  if auth.uid() is null then raise exception 'Tenés que ingresar'; end if;
  if jsonb_typeof(p_modulos) is distinct from 'array' or jsonb_array_length(p_modulos) not between 1 and 12 then
    raise exception 'El curso necesita entre 1 y 12 clases';
  end if;
  while exists (select 1 from cursos where academia_id = p_academia and slug = v_slug) loop
    v_n := v_n + 1; v_slug := v_base || '-' || v_n;
  end loop;

  insert into cursos (academia_id, instructor_id, rubro_id, slug, titulo, subtitulo, nivel, modelo_acceso, precio_centavos, moneda, ficha, estado)
  values (p_academia, auth.uid(), (p_curso->>'rubro_id')::uuid, v_slug, p_curso->>'titulo', nullif(p_curso->>'subtitulo', ''),
          (p_curso->>'nivel')::nivel_curso,
          case when (p_curso->>'precio_centavos')::bigint > 0 then 'pago_unico' else 'gratis' end::modelo_acceso, (p_curso->>'precio_centavos')::bigint, p_curso->>'moneda', coalesce(p_curso->'ficha', '{}'), 'borrador')
  returning id into v_curso;

  for m in select value as v, ordinality as n from jsonb_array_elements(p_modulos) with ordinality loop
    insert into modulos (curso_id, orden, titulo, descripcion, contenido_md)
    values (v_curso, m.n, m.v->>'titulo', nullif(m.v->>'descripcion', ''), m.v->>'contenido_md') returning id into v_modulo;
    insert into material_modulo (modulo_id, clase) values (v_modulo, m.v->'clase');

    if jsonb_array_length(coalesce(m.v->'preguntas', '[]')) > 0 then
      insert into requisitos_modulo (modulo_id, tipo, titulo, orden, config)
      values (v_modulo, 'quiz', 'Repaso de la clase', 1, '{"puntaje_minimo":70}') returning id into v_requisito;
      for q in select value as v, ordinality as n from jsonb_array_elements(m.v->'preguntas') with ordinality loop
        insert into quiz_preguntas (requisito_id, orden, enunciado, tipo, opciones)
        values (v_requisito, q.n, q.v->>'enunciado', 'unica', q.v->'opciones') returning id into v_pregunta;
        insert into quiz_claves (pregunta_id, correctas) values (v_pregunta, q.v->'correctas');
      end loop;
    end if;
    if coalesce(m.v->>'practica', '') <> '' then
      insert into requisitos_modulo (modulo_id, tipo, titulo, orden, config)
      values (v_modulo, 'entrega_multimedia', 'Mostrá tu práctica', 2,
              jsonb_build_object('instrucciones', m.v->>'practica', 'tipos', '["image","video"]'::jsonb, 'max_archivos', 5));
    end if;
  end loop;
  return v_curso;
end $$;
revoke all on function public.crear_curso_armado(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.crear_curso_armado(uuid, jsonb, jsonb) to authenticated;

create table if not exists public.usos_redactor (
  id         bigint generated always as identity primary key,
  perfil_id  uuid not null references public.perfiles on delete cascade,
  creado_en  timestamptz not null default now()
);
create index if not exists usos_redactor_fecha on public.usos_redactor (creado_en);
alter table public.usos_redactor enable row level security;
revoke all on public.usos_redactor from public, anon, authenticated;
grant all on public.usos_redactor to service_role;

-- Anota un uso si queda cupo: 5 por persona y 100 en total cada 24 horas.
create or replace function public.reservar_redactor()
returns boolean language plpgsql security definer set search_path = public as $$
declare v_total int; v_mios int;
begin
  if auth.uid() is null or not exists (select 1 from academia_miembros where perfil_id = auth.uid()) then return false; end if;
  perform pg_advisory_xact_lock(hashtext('usos_redactor'));
  select count(*), count(*) filter (where perfil_id = auth.uid()) into v_total, v_mios
  from usos_redactor where creado_en > now() - interval '24 hours';
  if v_mios >= 5 or v_total >= 100 then return false; end if;
  insert into usos_redactor (perfil_id) values (auth.uid());
  return true;
end $$;
revoke all on function public.reservar_redactor() from public, anon;
grant execute on function public.reservar_redactor() to authenticated;

notify pgrst, 'reload schema';
