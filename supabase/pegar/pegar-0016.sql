-- =============================================================================
-- 0016 · Ficha de curso completa y opiniones de alumnos
--   cursos.ficha: modalidad, fechas, para quién es, logros, materiales y preguntas.
--     Es contenido de vitrina: la forma la valida src/dominio/ficha.ts.
--   resenas: solo opina quien está inscripto y completó al menos un módulo.
--     Se escriben por RPC; el admin puede ocultarlas, el docente no.
-- =============================================================================
alter table public.cursos add column if not exists ficha jsonb not null default '{}'
  check (jsonb_typeof(ficha) = 'object' and length(ficha::text) <= 16000);

create table if not exists public.resenas (
  id              uuid primary key default gen_random_uuid(),
  curso_id        uuid not null references public.cursos on delete cascade,
  perfil_id       uuid not null references public.perfiles on delete cascade,
  puntaje         smallint not null check (puntaje between 1 and 5),
  texto           text not null check (length(trim(texto)) between 10 and 600),
  oculta          boolean not null default false,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  unique (curso_id, perfil_id)
);
create index if not exists resenas_perfil on public.resenas (perfil_id);
alter table public.resenas enable row level security;
revoke all on public.resenas from public, anon, authenticated;
grant select on public.resenas to anon, authenticated;
grant delete on public.resenas to authenticated;
grant all on public.resenas to service_role;
drop policy if exists "resenas: leer" on public.resenas;
create policy "resenas: leer" on public.resenas for select
  using (not oculta or perfil_id = auth.uid() or public.es_admin());
drop policy if exists "resenas: borrar la propia" on public.resenas;
create policy "resenas: borrar la propia" on public.resenas for delete to authenticated
  using (perfil_id = auth.uid() and not oculta);

create or replace function public.puede_resenar(p_curso uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
    and exists (select 1 from inscripciones where curso_id = p_curso and perfil_id = auth.uid() and estado = 'activa')
    and exists (select 1 from modulos_completados where curso_id = p_curso and perfil_id = auth.uid())
    and not es_miembro_academia(academia_de_curso(p_curso))
$$;

create or replace function public.resenar_curso(p_curso uuid, p_puntaje int, p_texto text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not puede_resenar(p_curso) then
    raise exception 'Para opinar tenés que estar en el curso y completar al menos un módulo';
  end if;
  if p_puntaje is null or p_puntaje not between 1 and 5 then raise exception 'Elegí de 1 a 5 estrellas'; end if;
  if length(trim(coalesce(p_texto, ''))) not between 10 and 600 then raise exception 'Escribí entre 10 y 600 caracteres'; end if;
  -- Editarla no la vuelve a mostrar si el admin la ocultó.
  insert into resenas (curso_id, perfil_id, puntaje, texto) values (p_curso, auth.uid(), p_puntaje, trim(p_texto))
  on conflict (curso_id, perfil_id) do update set puntaje = excluded.puntaje, texto = excluded.texto, actualizado_en = now();
end $$;

create or replace function public.ocultar_resena(p_resena uuid, p_oculta boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo administración puede ocultar opiniones'; end if;
  update resenas set oculta = p_oculta where id = p_resena;
end $$;

revoke all on function public.puede_resenar(uuid), public.resenar_curso(uuid, int, text), public.ocultar_resena(uuid, boolean) from public, anon;
grant execute on function public.puede_resenar(uuid), public.resenar_curso(uuid, int, text), public.ocultar_resena(uuid, boolean) to authenticated;

-- Promedio por curso, sin las ocultas.
create or replace view public.cursos_valoracion with (security_invoker = true) as
  select curso_id, round(avg(puntaje), 1)::float8 as promedio, count(*)::int as cantidad
  from public.resenas where not oculta group by curso_id;
revoke all on public.cursos_valoracion from public, anon, authenticated;
grant select on public.cursos_valoracion to anon, authenticated, service_role;

create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ('0016','ficha_curso') on conflict (version) do nothing;
