-- =============================================================================
-- 0070 · Lo que pide la ley uruguaya (docs/11-legales-uruguay.md)
--   Aceptación con edad, menores sin perfil de gustos, arrepentimiento en mentorías
--   y datos de quien vende.
-- =============================================================================

-- 1. Qué versión de los textos aceptó cada persona y cuándo. Es la constancia del consentimiento.
create table public.aceptaciones_legales (
  perfil_id uuid not null references public.perfiles on delete cascade,
  version text not null check (length(version) between 1 and 20),
  -- Declaró que su madre, padre o tutor lo autoriza. Solo en menores.
  con_tutor boolean not null default false,
  creado timestamptz not null default now(),
  primary key (perfil_id, version));
alter table public.aceptaciones_legales enable row level security;
revoke all on public.aceptaciones_legales from public, anon, authenticated;
grant select on public.aceptaciones_legales to authenticated;
grant all on public.aceptaciones_legales to service_role;
create policy "aceptaciones: ver las propias" on public.aceptaciones_legales for select to authenticated using (perfil_id = auth.uid());

-- Devuelve qué falta: 'listo', 'edad' (falta la fecha), 'tutor' (es menor y falta la autorización) o 'chico' (menos de 13: no se guarda nada).
create function public.aceptar_legales(p_version text, p_nacimiento date default null, p_tutor boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare v_mayor date;
begin
  if auth.uid() is null then raise exception 'Ingresá con tu cuenta.' using errcode = '42501'; end if;
  select mayor_desde into v_mayor from mayoria_edad where persona = auth.uid();
  if v_mayor is null then
    if p_nacimiento is null or p_nacimiento < date '1900-01-01' or p_nacimiento > current_date then return 'edad'; end if;
    if p_nacimiento + interval '13 years' > current_date then return 'chico'; end if;
    v_mayor := greatest(current_date, (p_nacimiento + interval '18 years')::date);
  end if;
  if v_mayor > current_date and not coalesce(p_tutor, false) then return 'tutor'; end if;
  perform declarar_nacimiento(p_nacimiento) where not exists (select 1 from mayoria_edad where persona = auth.uid());
  insert into aceptaciones_legales (perfil_id, version, con_tutor) values (auth.uid(), p_version, v_mayor > current_date)
  on conflict do nothing;
  if v_mayor > current_date then update gustos set puntos = 0 where perfil_id = auth.uid(); end if;
  return 'listo';
end $$;
revoke execute on function public.aceptar_legales(text, date, boolean) from public, anon;
grant execute on function public.aceptar_legales(text, date, boolean) to authenticated;

-- 2. De un menor no se aprende por el uso: ve lo que eligió y nada más.
create or replace function public.sumar_gusto(p_perfil uuid, p_rubro uuid, p_puntos double precision)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_perfil is null or p_rubro is null then return; end if;
  if exists (select 1 from mayoria_edad where persona = p_perfil and mayor_desde > current_date) then return; end if;
  if p_puntos > 0 then
    insert into gustos as g (perfil_id, rubro_id, puntos) values (p_perfil, p_rubro, p_puntos)
    on conflict (perfil_id, rubro_id) do update set puntos = gusto_hoy(g.puntos, g.actualizado_en) + excluded.puntos, actualizado_en = now();
  else
    update gustos set puntos = greatest(0, gusto_hoy(puntos, actualizado_en) + p_puntos), actualizado_en = now()
     where perfil_id = p_perfil and rubro_id = p_rubro;
  end if;
end $$;
update public.gustos g set puntos = 0 from public.mayoria_edad m where m.persona = g.perfil_id and m.mayor_desde > current_date;

-- 3. Arrepentimiento (Ley 17.250, art. 16, con la redacción de la Ley 20.531). El plazo se puede contar desde que empieza
--    el servicio, así que una mentoría se cancela con devolución hasta que empieza. Cambiar el horario sigue siendo hasta 24 horas antes.
create or replace function public.mentoria_cancelar(p_reserva uuid, p_motivo text default null)
returns text language plpgsql security definer set search_path = public as $$
declare r mentoria_reservas%rowtype; v_estado text; v_motivo text := nullif(trim(left(p_motivo, 300)), '');
begin
  select * into r from mentoria_reservas where id = p_reserva and auth.uid() in (alumno_id, docente_id) for update;
  if not found then raise exception 'Reserva inexistente'; end if;
  if auth.uid() = r.docente_id then
    if r.estado <> 'confirmada' or r.termina_en < now() or (r.docente_entro_en is not null and r.alumno_entro_en is not null) then
      raise exception 'Esta mentoría ya no se puede cancelar';
    end if;
    v_estado := 'sin_horario';
    v_motivo := coalesce(v_motivo, 'El docente no puede en ese horario');
    perform mentoria_avisar(r.alumno_id, r.docente_id, 'mentoria_sin_horario', r.inicia_en);
  elsif r.estado = 'pendiente' then v_estado := 'cancelada';
  elsif r.estado = 'sin_horario' then v_estado := 'por_devolver';
  elsif r.estado = 'confirmada' and r.inicia_en > now() then
    v_estado := 'por_devolver';
    perform mentoria_avisar(r.docente_id, r.alumno_id, 'mentoria_cancelada', r.inicia_en);
  elsif r.estado = 'confirmada' and r.docente_entro_en is null and now() between r.inicia_en + interval '15 minutes' and r.termina_en + interval '7 days' then
    v_estado := 'por_devolver';
    v_motivo := 'El docente no entró a la videollamada';
  else raise exception 'Se cancela con devolución hasta la hora de empezar';
  end if;
  perform agenda_soltar('mentoria', r.id);
  update mentoria_reservas set estado = v_estado, motivo = v_motivo where id = r.id;
  return v_estado;
end $$;

-- 4. Quién vende (Decretos 167/021 y 51/026). Es público: se muestra antes de comprar. Forma en src/dominio/vendedor.ts.
alter table public.academias add column if not exists datos_vendedor jsonb not null default '{}'
  check (jsonb_typeof(datos_vendedor) = 'object' and length(datos_vendedor::text) <= 1500);

notify pgrst, 'reload schema';
