-- =============================================================================
-- 0027 · La publicidad se reparte, no se remata
--   Pagar da más apariciones, no un puesto fijo. En cada visita se sortea qué anuncios salen y
--   en qué orden, con más chances para el que invirtió más, el que es del rubro de quien mira
--   y el que la gente toca más. La inversión cuenta por su raíz: 4 veces más dinero, el doble de peso.
--   Solo cuenta la respuesta de personas con cuenta, una vez por día y sin el equipo del anuncio,
--   así nadie infla lo suyo ni hunde lo ajeno. Se guarda 30 días.
--   Se puede ejecutar más de una vez.
-- =============================================================================

create table if not exists public.promociones_vistas (
  perfil_id   uuid not null references public.perfiles on delete cascade,
  dia         date not null default current_date,
  academia_id uuid not null references public.academias on delete cascade,
  curso_id    uuid references public.cursos on delete cascade,      -- null = se vio el anuncio de la academia
  tocada      boolean not null default false,
  unique nulls not distinct (perfil_id, dia, academia_id, curso_id)
);
create index if not exists promociones_vistas_dia on public.promociones_vistas (dia);
create index if not exists promociones_vistas_academia on public.promociones_vistas (academia_id, curso_id);
create index if not exists promociones_vistas_curso on public.promociones_vistas (curso_id);
alter table public.promociones_vistas enable row level security;   -- sin políticas: se usa solo por las funciones de abajo
revoke all on public.promociones_vistas from public, anon, authenticated;
grant all on public.promociones_vistas to service_role;

create or replace function public.registrar_promocion(p_academia uuid, p_curso uuid, p_tocada boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or es_miembro_academia(p_academia) then return; end if;
  if not exists (select 1 from promociones p where p.academia_id = p_academia and p.curso_id is not distinct from p_curso
                   and p.estado = 'activa' and p.termina_en > now()) then return; end if;
  insert into promociones_vistas as v (perfil_id, academia_id, curso_id, tocada) values (auth.uid(), p_academia, p_curso, coalesce(p_tocada, false))
  on conflict (perfil_id, dia, academia_id, curso_id) do update set tocada = true where excluded.tocada and not v.tocada;
  delete from promociones_vistas where dia < current_date - 30;
end $$;
revoke execute on function public.registrar_promocion(uuid, uuid, boolean) from public, anon;
grant execute on function public.registrar_promocion(uuid, uuid, boolean) to authenticated;

-- Cómo responde la gente a cada anuncio, contra el promedio de todos: de 0.5 (la mitad) a 2 (el doble).
-- Las 50 vistas de base evitan que unos pocos toques decidan por un anuncio nuevo, que arranca en 1.
create or replace function public.respuesta_publicidad()
returns table (academia_id uuid, curso_id uuid, factor double precision)
language sql stable security definer set search_path = public as $$
  with t as (select v.academia_id, v.curso_id, count(*) as vistas, count(*) filter (where v.tocada) as toques
               from promociones_vistas v group by 1, 2),
  base as (select greatest(0.01, sum(t.toques) / nullif(sum(t.vistas), 0))::double precision as tasa from t)
  select t.academia_id, t.curso_id, least(2, greatest(0.5, (t.toques + 50 * base.tasa) / (t.vistas + 50) / base.tasa))
    from t cross join base
$$;
revoke execute on function public.respuesta_publicidad() from public, anon, authenticated;

-- Lo que ve cada visita, sin montos. p_gustos son los rubros que le interesan a quien mira.
-- Con cuenta el sorteo se mantiene una hora, para que los anuncios no salten en cada toque.
create or replace function public.promociones_para_mi(p_rubro text default null, p_gustos text[] default '{}', p_limite int default 6)
returns table (lugar int, academia_id uuid, curso_id uuid)
language sql volatile security definer set search_path = public as $$
  with a as (
    select r.academia_id, r.curso_id,
           sqrt(r.peso::double precision) * coalesce(f.factor, 1)
             * case when p_rubro is null and exists (
                 select 1 from cursos c join rubros u on u.id = c.rubro_id
                  where u.slug = any(p_gustos) and c.estado = 'publicado'
                    and case when r.curso_id is null then c.academia_id = r.academia_id else c.id = r.curso_id end) then 4 else 1 end as peso,
           case when auth.uid() is null then random()
                else ('x' || substr(md5(concat_ws('|', auth.uid(), date_trunc('hour', now()), r.academia_id, r.curso_id)), 1, 8))::bit(32)::bigint / 4294967296.0 end as azar
      from ranking_publicidad(p_rubro) r
      left join respuesta_publicidad() f on f.academia_id = r.academia_id and f.curso_id is not distinct from r.curso_id
  ),
  -- Sorteo con peso: gana el menor -ln(azar)/peso.
  s as (select a.academia_id, a.curso_id, row_number() over (order by -ln(greatest(a.azar, 1e-12)) / greatest(a.peso, 1e-6)) as n from a)
  select s.n::int, s.academia_id, s.curso_id from s where s.n <= least(greatest(p_limite, 1), 50) order by s.n
$$;
revoke execute on function public.promociones_para_mi(text, text[], int) from public;
grant execute on function public.promociones_para_mi(text, text[], int) to anon, authenticated;

-- Resultados de los últimos 30 días para el equipo de la academia. Sin academia: todas, solo administración.
create or replace function public.resultados_publicidad(p_academia uuid default null)
returns table (academia_id uuid, curso_id uuid, vistas bigint, toques bigint)
language sql stable security definer set search_path = public as $$
  select v.academia_id, v.curso_id, count(*), count(*) filter (where v.tocada)
    from promociones_vistas v
   where (p_academia is null or v.academia_id = p_academia) and v.dia >= current_date - 30
     and (es_admin() or (p_academia is not null and es_miembro_academia(p_academia)))
   group by 1, 2
$$;
revoke execute on function public.resultados_publicidad(uuid) from public, anon;
grant execute on function public.resultados_publicidad(uuid) to authenticated;

notify pgrst, 'reload schema';
