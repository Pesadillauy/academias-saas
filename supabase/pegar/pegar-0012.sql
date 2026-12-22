-- PulsoLook: Founder Pass, rubro en el muro y módulos (migración 0012).
-- Pegar completo en Supabase > SQL Editor y tocar Run. Si ya está aplicada, no cambia nada.
do $pulso$
begin
if to_regclass('public.pases_fundador') is not null then
 raise notice 'La 0012 ya estaba aplicada';
else
execute $mig$
-- Lanzamiento: rubro en los trabajos del feed, módulos sin requisitos y Founder Pass.

-- Feed por rubro. Los rubros siguen siendo datos; nombre_corto es la etiqueta de los filtros.
alter table public.rubros add column if not exists nombre_corto text check (length(nombre_corto) <= 20);
update public.rubros set nombre_corto = 'Color'      where slug = 'colorimetria'        and nombre_corto is null;
update public.rubros set nombre_corto = 'Peluquería' where slug = 'peluqueria-femenina' and nombre_corto is null;

alter table public.trabajos add column if not exists rubro_id uuid references public.rubros on delete set null;
create index if not exists trabajos_rubro on public.trabajos (rubro_id, creado desc);

-- Un módulo sin requisitos obligatorios no tenía forma de completarse y trababa el resto del curso.
create or replace function public.completar_modulo(p_modulo uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_curso uuid; v_estado text;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select curso_id into v_curso from modulos where id = p_modulo and publicado;
  if not found then raise exception 'Módulo inexistente'; end if;
  if not exists (select 1 from inscripciones where perfil_id = auth.uid() and curso_id = v_curso and estado = 'activa')
     or not tiene_acceso_curso(v_curso) then
    raise exception 'Sin acceso al curso';
  end if;
  select estado into v_estado from estado_modulos(v_curso) where modulo_id = p_modulo;
  if v_estado = 'completado' then return; end if;
  if v_estado is distinct from 'disponible' then raise exception 'Módulo bloqueado'; end if;
  if not evaluar_modulo(auth.uid(), p_modulo) then raise exception 'Todavía faltan requisitos de este módulo'; end if;
end $$;
revoke execute on function public.completar_modulo(uuid) from public, anon;
grant execute on function public.completar_modulo(uuid) to authenticated;

-- Reordenar módulos. Corre con los permisos de quien llama: solo el equipo del curso puede escribir en modulos.
create or replace function public.mover_modulo(p_modulo uuid, p_subir boolean)
returns void language plpgsql set search_path = public as $$
declare m modulos%rowtype; v modulos%rowtype;
begin
  select * into m from modulos where id = p_modulo;
  if not found or not es_staff_curso(m.curso_id) then raise exception 'Sin permiso sobre este módulo'; end if;
  if p_subir then select * into v from modulos where curso_id = m.curso_id and orden < m.orden order by orden desc limit 1;
  else select * into v from modulos where curso_id = m.curso_id and orden > m.orden order by orden limit 1; end if;
  if v.id is null then return; end if;
  update modulos set orden = case when id = m.id then v.orden else m.orden end where id in (m.id, v.id);
end $$;
revoke execute on function public.mover_modulo(uuid, boolean) from public, anon;
grant execute on function public.mover_modulo(uuid, boolean) to authenticated;

-- Founder Pass: 3 meses sin costo fijo para las academias del lanzamiento.
-- Solo registra el período. No cambia el plan, la comisión ni genera cobros.
create table public.pases_fundador (
  academia_id uuid primary key references public.academias on delete cascade,
  inicia_en   timestamptz not null default now(),
  termina_en  timestamptz not null default now() + interval '3 months',
  check (termina_en > inicia_en)
);
alter table public.pases_fundador enable row level security;
revoke all on public.pases_fundador from public, anon, authenticated;
grant select on public.pases_fundador to authenticated;
grant all on public.pases_fundador to service_role;
create policy "pases: academia o admin" on public.pases_fundador for select to authenticated
  using (public.es_miembro_academia(academia_id) or public.es_admin());

create or replace function public.activar_pase_fundador(p_academia uuid)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare v_fin timestamptz;
begin
  if auth.uid() is null or not es_miembro_academia(p_academia, array['propietario']::rol_academia[]) then
    raise exception 'Solo quien es propietario de la academia puede activar el Founder Pass';
  end if;
  insert into pases_fundador (academia_id) values (p_academia) on conflict do nothing;
  select termina_en into v_fin from pases_fundador where academia_id = p_academia;
  return v_fin;
end $$;
revoke execute on function public.activar_pase_fundador(uuid) from public, anon;
grant execute on function public.activar_pase_fundador(uuid) to authenticated;

notify pgrst, 'reload schema';

$mig$;
end if;
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ('0012','lanzamiento') on conflict (version) do nothing;
end $pulso$;
select to_regclass('public.pases_fundador') is not null as founder_pass,
       exists(select 1 from information_schema.columns where table_schema='public' and table_name='trabajos' and column_name='rubro_id') as filtro_por_rubro;
