-- Currículum automático y recomendaciones de docentes. Se puede ejecutar más de una vez.
-- Nada se comparte hasta que la persona lo activa. La página pública la arma el servidor
-- (src/servicios/curriculum.ts) solo con lo que cada quien eligió mostrar.
create table if not exists public.curriculos (
  perfil_id       uuid primary key default auth.uid() references public.perfiles on delete cascade,
  codigo          text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 20),
  compartido      boolean not null default false,
  -- Lo que escribe y elige la persona. La app lo valida al leerlo (src/dominio/curriculum.ts).
  datos           jsonb not null default '{}' check (jsonb_typeof(datos) = 'object' and length(datos::text) <= 12000),
  actualizado_en  timestamptz not null default now()
);
alter table public.curriculos enable row level security;
revoke all on public.curriculos from public, anon, authenticated;
grant select, insert (compartido, datos), update (compartido, datos) on public.curriculos to authenticated;
grant all on public.curriculos to service_role;
drop policy if exists "curriculos: el propio" on public.curriculos;
create policy "curriculos: el propio" on public.curriculos for all to authenticated
  using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());
drop trigger if exists curriculos_actualizado on public.curriculos;
create trigger curriculos_actualizado before update on public.curriculos
  for each row execute function public.tocar_actualizado_en();

-- El enlace anterior deja de funcionar en el momento.
create or replace function public.cambiar_enlace_curriculum()
returns text language sql security definer set search_path = public as $$
  update curriculos set codigo = substr(replace(gen_random_uuid()::text, '-', ''), 1, 20) where perfil_id = auth.uid() returning codigo
$$;

-- Las escribe quien enseña en una academia donde la persona cursa o cursó. Se ven recién cuando ella las acepta.
create table if not exists public.recomendaciones (
  id           uuid primary key default gen_random_uuid(),
  para         uuid not null references public.perfiles on delete cascade,
  autor        uuid not null references public.perfiles on delete cascade,
  academia_id  uuid not null references public.academias on delete cascade,
  texto        text not null check (length(trim(texto)) between 10 and 600),
  visible      boolean not null default false,
  creado_en    timestamptz not null default now(),
  unique (para, autor),
  check (para <> autor)
);
create index if not exists recomendaciones_autor on public.recomendaciones (autor);
alter table public.recomendaciones enable row level security;
revoke all on public.recomendaciones from public, anon, authenticated;
grant select, delete, update (visible) on public.recomendaciones to authenticated;
grant all on public.recomendaciones to service_role;
drop policy if exists "recomendaciones: leer" on public.recomendaciones;
create policy "recomendaciones: leer" on public.recomendaciones for select to authenticated using (auth.uid() in (para, autor));
drop policy if exists "recomendaciones: aceptar" on public.recomendaciones;
create policy "recomendaciones: aceptar" on public.recomendaciones for update to authenticated using (para = auth.uid()) with check (para = auth.uid());
drop policy if exists "recomendaciones: borrar" on public.recomendaciones;
create policy "recomendaciones: borrar" on public.recomendaciones for delete to authenticated using (auth.uid() in (para, autor));

-- Academia desde la que quien está conectado puede recomendar a esa persona, o null.
create or replace function public.academia_para_recomendar(p_codigo text)
returns uuid language sql stable security definer set search_path = public as $$
  select m.academia_id
  from curriculos cv
  join inscripciones i on i.perfil_id = cv.perfil_id
  join cursos c on c.id = i.curso_id
  join academia_miembros m on m.academia_id = c.academia_id and m.perfil_id = auth.uid()
  where cv.codigo = p_codigo and cv.compartido and cv.perfil_id <> auth.uid() and red_visible(cv.perfil_id)
  order by (c.instructor_id = auth.uid()) desc nulls last, i.creado_en desc
  limit 1
$$;

create or replace function public.recomendar(p_codigo text, p_texto text)
returns void language plpgsql security definer set search_path = public as $$
declare v_academia uuid := academia_para_recomendar(p_codigo);
begin
  if v_academia is null then
    raise exception 'Solo puede recomendar quien le enseñó en una academia.' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(p_texto, ''))) not between 10 and 600 then
    raise exception 'Escribí entre 10 y 600 letras.' using errcode = 'P0001';
  end if;
  insert into recomendaciones (para, autor, academia_id, texto)
  select perfil_id, auth.uid(), v_academia, trim(p_texto) from curriculos where codigo = p_codigo
  -- Un texto cambiado se vuelve a aceptar.
  on conflict (para, autor) do update set texto = excluded.texto, academia_id = excluded.academia_id, visible = false, creado_en = now();
end $$;

revoke all on function public.cambiar_enlace_curriculum(), public.academia_para_recomendar(text), public.recomendar(text, text) from public, anon;
grant execute on function public.cambiar_enlace_curriculum(), public.academia_para_recomendar(text), public.recomendar(text, text) to authenticated;

notify pgrst, 'reload schema';
