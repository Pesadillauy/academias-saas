-- =============================================================================
-- 0080 · De dónde llega cada alumno, y cuánto se cobra por eso
--   Cada academia tiene un enlace propio (/con/<academia>). Quien compra después de abrirlo paga con el
--   descuento que eligió la academia, y PulsoLook cobra la comisión baja. La publicidad de PulsoLook usa
--   enlaces de campaña (/promo/<campaña>) y ahí la comisión es la alta. Sin ninguno de los dos vale la del plan.
--   Cuenta el primero que trajo a la persona. Un toque en publicidad vale 30 días y no cuenta si ya era alumno.
--   El origen, la comisión y el descuento quedan escritos en la orden: después no cambian.
--   Se puede ejecutar más de una vez.
-- =============================================================================

create table if not exists public.origen_reglas (
  id             boolean primary key default true check (id),
  docente_bps    int not null default 1000 check (docente_bps between 0 and 10000),
  publicidad_bps int not null default 5000 check (publicidad_bps between 0 and 10000),
  dias           int not null default 30 check (dias between 1 and 365)
);
insert into public.origen_reglas default values on conflict do nothing;
alter table public.origen_reglas enable row level security;
revoke all on public.origen_reglas from public, anon, authenticated;
grant select on public.origen_reglas to anon, authenticated;
grant all on public.origen_reglas to service_role;
drop policy if exists ver on public.origen_reglas;
create policy ver on public.origen_reglas for select using (true);

-- Lo paga la academia de su parte.
alter table public.academias add column if not exists descuento_enlace int not null default 5 check (descuento_enlace between 0 and 50);

create table if not exists public.campanas (
  id      uuid primary key default gen_random_uuid(),
  slug    text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  nombre  text not null check (length(trim(nombre)) between 3 and 80),
  destino text not null default '/' check (destino ~ '^/([^/\\]|$)' and length(destino) <= 200),
  activa  boolean not null default true,
  creado  timestamptz not null default now()
);
alter table public.campanas enable row level security;
revoke all on public.campanas from public, anon, authenticated;
grant select, insert, update on public.campanas to authenticated;
grant all on public.campanas to service_role;
drop policy if exists administra on public.campanas;
create policy administra on public.campanas for all to authenticated using (public.es_admin()) with check (public.es_admin());

create table if not exists public.llegadas (
  id          uuid primary key default gen_random_uuid(),
  academia_id uuid references public.academias on delete cascade,
  campana_id  uuid references public.campanas on delete cascade,
  perfil_id   uuid references public.perfiles on delete cascade,   -- null = todavía no ingresó
  creado      timestamptz not null default now(),
  check (num_nonnulls(academia_id, campana_id) = 1)
);
create index if not exists llegadas_perfil on public.llegadas (perfil_id, creado) where perfil_id is not null;
create index if not exists llegadas_academia on public.llegadas (academia_id, creado);
create index if not exists llegadas_campana on public.llegadas (campana_id, creado);
create index if not exists llegadas_sueltas on public.llegadas (creado) where perfil_id is null;
alter table public.llegadas enable row level security;   -- sin políticas: se usa solo por las funciones de abajo
revoke all on public.llegadas from public, anon, authenticated;
grant all on public.llegadas to service_role;

alter table public.ordenes
  add column if not exists origen              text check (origen in ('docente', 'publicidad', 'pulsolook')),
  add column if not exists origen_detalle      text,          -- nombre de la campaña
  add column if not exists origen_en           timestamptz,   -- cuándo abrió el enlace
  add column if not exists comision_bps        int,
  add column if not exists descuento_centavos  bigint not null default 0 check (descuento_centavos >= 0);

-- La llama el servidor al abrir un enlace. Si este navegador ya lo había abierto, no suma otra vez.
create or replace function public.anotar_llegada(p_academia text, p_campana text, p_previas uuid[] default '{}', p_perfil uuid default null)
returns table (id uuid, destino text) language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare v_academia uuid; v_campana uuid; v_destino text; v_id uuid;
begin
  if p_academia is not null then
    select a.id, '/a/' || a.slug into v_academia, v_destino from academias a where a.slug = p_academia and a.estado = 'activa';
  else
    select c.id, c.destino into v_campana, v_destino from campanas c where c.slug = p_campana and c.activa;
  end if;
  if v_destino is null then return; end if;
  select l.id into v_id from llegadas l
   where (l.academia_id = v_academia or l.campana_id = v_campana)
     and l.creado > now() - make_interval(days => (select r.dias from origen_reglas r))
     and ((l.perfil_id is null and l.id = any(p_previas)) or l.perfil_id = p_perfil)
   order by l.creado limit 1;
  if v_id is null and not exists (select 1 from academia_miembros m where m.academia_id = v_academia and m.perfil_id = p_perfil) then
    insert into llegadas (academia_id, campana_id, perfil_id) values (v_academia, v_campana, p_perfil) returning llegadas.id into v_id;
    -- Lo que nadie usó no se guarda para siempre.
    delete from llegadas d where d.perfil_id is null and d.creado < now() - interval '60 days';
  end if;
  return query select v_id, v_destino;
end $$;
revoke execute on function public.anotar_llegada(text, text, uuid[], uuid) from public, anon, authenticated;
grant execute on function public.anotar_llegada(text, text, uuid[], uuid) to service_role;

-- Al ingresar y antes de pagar: lo que se abrió en este navegador pasa a la cuenta.
-- Lo guardado al registrarse sirve cuando el correo de confirmación se abre en otro navegador.
create or replace function public.vincular_llegadas(p_ids uuid[]) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  update llegadas l set perfil_id = auth.uid()
   where l.perfil_id is null and l.creado > now() - make_interval(days => (select dias from origen_reglas))
     and (l.id = any(p_ids) or l.id::text in (
       select jsonb_array_elements_text(case when jsonb_typeof(u.raw_user_meta_data->'llegadas') = 'array' then u.raw_user_meta_data->'llegadas' else '[]' end)
         from auth.users u where u.id = auth.uid()))
     and not exists (select 1 from academia_miembros m where m.academia_id = l.academia_id and m.perfil_id = auth.uid());
end $$;
revoke execute on function public.vincular_llegadas(uuid[]) from public, anon;
grant execute on function public.vincular_llegadas(uuid[]) to authenticated;

-- Descuento que le toca a quien mira, en %. Es el mismo que después aplica la orden.
create or replace function public.descuento_de_enlace(p_academia uuid, p_ids uuid[] default '{}')
returns int language sql stable security definer set search_path = public as $$
  select coalesce((select a.descuento_enlace from academias a where a.id = p_academia
    and not exists (select 1 from academia_miembros m where m.academia_id = a.id and m.perfil_id = auth.uid())
    and exists (select 1 from llegadas l where l.academia_id = a.id
      and (l.perfil_id = auth.uid()
        or (l.id = any(p_ids) and (l.perfil_id is null or auth.uid() is null) and l.creado > now() - make_interval(days => (select dias from origen_reglas)))))), 0)
$$;
revoke execute on function public.descuento_de_enlace(uuid, uuid[]) from public;
grant execute on function public.descuento_de_enlace(uuid, uuid[]) to anon, authenticated;

-- Quién trajo a esta persona a esta academia: el primer enlace que sigue valiendo.
create or replace function public.origen_de(p_perfil uuid, p_academia uuid)
returns table (origen text, detalle text, creado timestamptz) language sql stable security definer set search_path = public as $$
  select case when l.academia_id is not null then 'docente' else 'publicidad' end, c.nombre, l.creado
    from llegadas l left join campanas c on c.id = l.campana_id
   where l.perfil_id = p_perfil
     and (l.academia_id = p_academia
       or (l.campana_id is not null and l.creado > now() - make_interval(days => (select dias from origen_reglas))
         and not exists (select 1 from inscripciones i join cursos k on k.id = i.curso_id
           where i.perfil_id = p_perfil and k.academia_id = p_academia and i.creado_en < l.creado)))
   order by l.creado, l.id limit 1
$$;
revoke execute on function public.origen_de(uuid, uuid) from public, anon, authenticated;

create or replace function public.fijar_origen_orden() returns trigger language plpgsql security definer set search_path = public as $$
declare r origen_reglas%rowtype; v_plan int; v_pct int; v record;
begin
  select * into r from origen_reglas;
  select p.comision_bps into v_plan from academias a join planes p on p.id = a.plan_id where a.id = new.academia_id;
  select * into v from origen_de(new.comprador_id, new.academia_id);
  new.origen := coalesce(v.origen, 'pulsolook');
  new.origen_detalle := v.detalle;
  new.origen_en := v.creado;
  new.comision_bps := case new.origen when 'docente' then least(v_plan, r.docente_bps) when 'publicidad' then r.publicidad_bps else v_plan end;
  if new.tipo::text = 'curso' then
    select a.descuento_enlace into v_pct from academias a where a.id = new.academia_id
      and exists (select 1 from llegadas l where l.academia_id = a.id and l.perfil_id = new.comprador_id)
      and not exists (select 1 from academia_miembros m where m.academia_id = a.id and m.perfil_id = new.comprador_id);
    new.descuento_centavos := floor(new.monto_centavos * coalesce(v_pct, 0) / 100.0);
    new.monto_centavos := new.monto_centavos - new.descuento_centavos;
  end if;
  return new;
end $$;
revoke execute on function public.fijar_origen_orden() from public, anon, authenticated;
drop trigger if exists origen_orden on public.ordenes;
create trigger origen_orden before insert on public.ordenes for each row
  when (new.tipo::text in ('curso', 'mentoria') and new.academia_id is not null) execute function public.fijar_origen_orden();

-- Lo que ve quien es propietario: cada venta con su comprador, de dónde vino y qué comisión pagó.
create or replace function public.ventas_con_origen(p_academia uuid)
returns table (orden_id uuid, transaccion_id uuid, creado timestamptz, alumno text, producto text, origen text, detalle text, llego timestamptz,
  comision_bps int, descuento_centavos bigint, moneda text, bruto_centavos bigint, neto_centavos bigint, devuelta boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (es_miembro_academia(p_academia, array['propietario']::rol_academia[]) or es_admin()) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query select o.id, t.id, t.ocurrida_en, p.nombre::text, coalesce(c.titulo, 'Mentoría uno a uno')::text, o.origen, o.origen_detalle, o.origen_en,
      t.comision_bps_aplicada, o.descuento_centavos, t.moneda::text, t.monto_bruto_centavos, t.neto_creador_centavos, o.estado = 'reembolsada'
    from transacciones t join ordenes o on o.id = t.orden_id join perfiles p on p.id = o.comprador_id left join cursos c on c.id = o.curso_id
   where t.academia_id = p_academia and t.tipo = 'cobro' order by t.ocurrida_en desc limit 200;
end $$;
revoke execute on function public.ventas_con_origen(uuid) from public, anon;
grant execute on function public.ventas_con_origen(uuid) to authenticated;

-- Cuánta gente abrió el enlace de la academia en los últimos 30 días y cuánta ingresó con su cuenta.
create or replace function public.resumen_enlace(p_academia uuid)
returns table (abrieron bigint, ingresaron bigint) language plpgsql stable security definer set search_path = public as $$
begin
  if not (es_miembro_academia(p_academia, array['propietario']::rol_academia[]) or es_admin()) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query select count(*), count(distinct l.perfil_id) from llegadas l where l.academia_id = p_academia and l.creado > now() - interval '30 days';
end $$;
revoke execute on function public.resumen_enlace(uuid) from public, anon;
grant execute on function public.resumen_enlace(uuid) to authenticated;

create or replace function public.resumen_campanas()
returns table (campana_id uuid, abrieron bigint, ingresaron bigint) language plpgsql stable security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query select l.campana_id, count(*), count(distinct l.perfil_id) from llegadas l where l.campana_id is not null and l.creado > now() - interval '30 days' group by l.campana_id;
end $$;
revoke execute on function public.resumen_campanas() from public, anon;
grant execute on function public.resumen_campanas() to authenticated;
