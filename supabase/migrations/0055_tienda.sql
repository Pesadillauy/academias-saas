-- =============================================================================
-- 0055 · Tienda de marcas y vendedores
--   Etapa 1 (en uso): cada vendedor carga sus productos, administración lo aprueba una vez
--     y la compra se cierra con el vendedor. PulsoLook cuenta vistas y consultas; no cobra.
--   Etapa 2 (a la vista, sin habilitar): carrito y pago adentro, con comisión por venta.
--     Todavía no hay tablas de pedidos: se crean cuando se definan envíos y facturas.
--   Se puede ejecutar más de una vez.
-- =============================================================================

create table if not exists public.tienda_config (
  id                boolean primary key default true check (id),              -- una sola fila
  recibe_vendedores boolean not null default true,
  comision_bps      int not null default 1000 check (comision_bps between 0 and 5000),
  mostrar_comision  boolean not null default false                            -- hasta confirmarla, los vendedores no ven el número
);
insert into public.tienda_config default values on conflict do nothing;
alter table public.tienda_config enable row level security;
revoke all on public.tienda_config from public, anon, authenticated;
grant select, update on public.tienda_config to authenticated;
grant all on public.tienda_config to service_role;
drop policy if exists "tienda: admin ve las reglas" on public.tienda_config;
create policy "tienda: admin ve las reglas" on public.tienda_config for select to authenticated using (public.es_admin());
drop policy if exists "tienda: admin cambia las reglas" on public.tienda_config;
create policy "tienda: admin cambia las reglas" on public.tienda_config for update to authenticated
  using (public.es_admin()) with check (public.es_admin());

-- Lo que puede saber cualquiera. comision_bps viene vacía mientras no se confirme.
create or replace function public.reglas_tienda()
returns table (recibe_vendedores boolean, comision_bps int)
language sql stable security definer set search_path = public as $$
  select c.recibe_vendedores, case when c.mostrar_comision then c.comision_bps end from tienda_config c
$$;
revoke execute on function public.reglas_tienda() from public;
grant execute on function public.reglas_tienda() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 1. Vendedores: uno por cuenta
-- -----------------------------------------------------------------------------
create table if not exists public.vendedores (
  id           uuid primary key default gen_random_uuid(),
  perfil_id    uuid not null unique default auth.uid() references public.perfiles on delete cascade,
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 70),
  nombre       text not null check (length(trim(nombre)) between 2 and 80),
  descripcion  text check (length(descripcion) <= 600),
  logo_url     text check (length(logo_url) <= 400),
  whatsapp     text check (whatsapp ~ '^[1-9][0-9]{7,14}$'),
  sitio        text check (sitio ~ '^https://' and length(sitio) <= 500),
  ciudad       text check (length(ciudad) <= 80),
  envios       text check (length(envios) <= 200),
  estado       text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'rechazado', 'suspendido')),
  motivo       text check (length(motivo) <= 300),
  creado_en    timestamptz not null default now(),
  check (whatsapp is not null or sitio is not null)                           -- sin contacto no se puede comprar
);
create index if not exists vendedores_estado on public.vendedores (estado, creado_en);
alter table public.vendedores enable row level security;
revoke all on public.vendedores from public, anon, authenticated;
grant select on public.vendedores to anon, authenticated;
-- estado y motivo no se pueden escribir: los cambia resolver_vendedor.
grant insert (slug, nombre, descripcion, logo_url, whatsapp, sitio, ciudad, envios) on public.vendedores to authenticated;
grant update (nombre, descripcion, logo_url, whatsapp, sitio, ciudad, envios) on public.vendedores to authenticated;
grant all on public.vendedores to service_role;
drop policy if exists "vendedores: ver" on public.vendedores;
create policy "vendedores: ver" on public.vendedores for select using (estado = 'aprobado' or perfil_id = auth.uid() or public.es_admin());
drop policy if exists "vendedores: alta propia" on public.vendedores;
create policy "vendedores: alta propia" on public.vendedores for insert to authenticated
  with check (perfil_id = auth.uid() and (select r.recibe_vendedores from public.reglas_tienda() r));
drop policy if exists "vendedores: editar el propio" on public.vendedores;
create policy "vendedores: editar el propio" on public.vendedores for update to authenticated
  using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());

-- Corregir los datos después de un rechazo vuelve a pedir la aprobación.
create or replace function public.vendedor_vuelve_a_pedir()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.estado = 'rechazado' and new.estado = 'rechazado' then new.estado := 'pendiente'; new.motivo := null; end if;
  return new;
end $$;
drop trigger if exists vendedores_vuelve_a_pedir on public.vendedores;
create trigger vendedores_vuelve_a_pedir before update of nombre, descripcion, logo_url, whatsapp, sitio, ciudad, envios on public.vendedores
  for each row execute function public.vendedor_vuelve_a_pedir();

create or replace function public.resolver_vendedor(p_vendedor uuid, p_estado text, p_motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  if p_estado not in ('aprobado', 'rechazado', 'suspendido') then raise exception 'Estado inválido'; end if;
  if p_estado <> 'aprobado' and coalesce(trim(p_motivo), '') = '' then raise exception 'Escribí el motivo: lo va a leer el vendedor'; end if;
  update vendedores set estado = p_estado, motivo = case when p_estado <> 'aprobado' then trim(p_motivo) end where id = p_vendedor;
  if not found then raise exception 'El vendedor no existe'; end if;
end $$;
revoke execute on function public.resolver_vendedor(uuid, text, text) from public, anon;
grant execute on function public.resolver_vendedor(uuid, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. Productos
-- -----------------------------------------------------------------------------
create table if not exists public.productos (
  id              uuid primary key default gen_random_uuid(),
  vendedor_id     uuid not null references public.vendedores on delete cascade,
  nombre          text not null check (length(trim(nombre)) between 2 and 120),
  marca           text check (length(marca) <= 80),
  descripcion     text check (length(descripcion) <= 3000),
  precio_centavos bigint not null check (precio_centavos > 0 and precio_centavos < 100000000000),
  moneda          text not null check (moneda ~ '^[A-Z]{3}$'),
  fotos           text[] not null default '{}' check (cardinality(fotos) <= 6),
  enlace          text check (enlace ~ '^https://' and length(enlace) <= 500),
  disponible      boolean not null default true,                              -- false = sin stock
  publicado       boolean not null default true,
  oculto          boolean not null default false,                             -- lo cambia solo administración
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);
create index if not exists productos_vendedor on public.productos (vendedor_id, creado_en desc);
create index if not exists productos_nuevos on public.productos (creado_en desc) where publicado and not oculto;

create or replace function public.es_mi_vendedor(p_vendedor uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from vendedores where id = p_vendedor and perfil_id = auth.uid())
$$;
revoke execute on function public.es_mi_vendedor(uuid) from public;
grant execute on function public.es_mi_vendedor(uuid) to anon, authenticated;
create or replace function public.vendedor_aprobado(p_vendedor uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from vendedores where id = p_vendedor and estado = 'aprobado')
$$;
revoke execute on function public.vendedor_aprobado(uuid) from public;
grant execute on function public.vendedor_aprobado(uuid) to anon, authenticated;

alter table public.productos enable row level security;
revoke all on public.productos from public, anon, authenticated;
grant select on public.productos to anon, authenticated;
grant insert (vendedor_id, nombre, marca, descripcion, precio_centavos, moneda, fotos, enlace, disponible, publicado) on public.productos to authenticated;
grant update (nombre, marca, descripcion, precio_centavos, moneda, fotos, enlace, disponible, publicado, actualizado_en) on public.productos to authenticated;
grant delete on public.productos to authenticated;
grant all on public.productos to service_role;
drop policy if exists "productos: ver" on public.productos;
create policy "productos: ver" on public.productos for select
  using ((publicado and not oculto and public.vendedor_aprobado(vendedor_id)) or public.es_mi_vendedor(vendedor_id) or public.es_admin());
drop policy if exists "productos: cargar los propios" on public.productos;
create policy "productos: cargar los propios" on public.productos for insert to authenticated with check (public.es_mi_vendedor(vendedor_id));
drop policy if exists "productos: editar los propios" on public.productos;
create policy "productos: editar los propios" on public.productos for update to authenticated
  using (public.es_mi_vendedor(vendedor_id)) with check (public.es_mi_vendedor(vendedor_id));
drop policy if exists "productos: borrar los propios" on public.productos;
create policy "productos: borrar los propios" on public.productos for delete to authenticated using (public.es_mi_vendedor(vendedor_id));

-- Un producto puede servir para varios rubros (una tijera, para barbería y peluquería).
create table if not exists public.productos_rubros (
  producto_id uuid not null references public.productos on delete cascade,
  rubro_id    uuid not null references public.rubros on delete cascade,
  primary key (producto_id, rubro_id)
);
create index if not exists productos_rubros_rubro on public.productos_rubros (rubro_id);
alter table public.productos_rubros enable row level security;
revoke all on public.productos_rubros from public, anon, authenticated;
grant select on public.productos_rubros to anon, authenticated;
grant insert, delete on public.productos_rubros to authenticated;
grant all on public.productos_rubros to service_role;
drop policy if exists "productos_rubros: ver" on public.productos_rubros;
create policy "productos_rubros: ver" on public.productos_rubros for select using (exists (select 1 from public.productos p where p.id = producto_id));
drop policy if exists "productos_rubros: agregar" on public.productos_rubros;
create policy "productos_rubros: agregar" on public.productos_rubros for insert to authenticated
  with check (exists (select 1 from public.productos p where p.id = producto_id and public.es_mi_vendedor(p.vendedor_id)));
drop policy if exists "productos_rubros: quitar" on public.productos_rubros;
create policy "productos_rubros: quitar" on public.productos_rubros for delete to authenticated
  using (exists (select 1 from public.productos p where p.id = producto_id and public.es_mi_vendedor(p.vendedor_id)));

create or replace function public.moderar_producto(p_producto uuid, p_oculto boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  update productos set oculto = p_oculto where id = p_producto;
  if not found then raise exception 'El producto no existe'; end if;
end $$;
revoke execute on function public.moderar_producto(uuid, boolean) from public, anon;
grant execute on function public.moderar_producto(uuid, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Qué genera cada producto
--    vista: abrieron el producto. whatsapp y sitio: fueron a hablar o comprar con el vendedor.
--    carrito: lo guardaron para comprarlo acá cuando se pueda.
--    Se guardan totales por día, no quién fue. producto_visto evita contar dos veces a la
--    misma cuenta en el día y se borra al siguiente.
-- -----------------------------------------------------------------------------
create table if not exists public.producto_conteo (
  producto_id uuid not null references public.productos on delete cascade,
  dia         date not null default current_date,
  tipo        text not null check (tipo in ('vista', 'whatsapp', 'sitio', 'carrito')),
  cantidad    int not null default 1,
  primary key (producto_id, dia, tipo)
);
alter table public.producto_conteo enable row level security;
revoke all on public.producto_conteo from public, anon, authenticated;
grant select on public.producto_conteo to authenticated;
grant all on public.producto_conteo to service_role;
drop policy if exists "conteo: vendedor o admin" on public.producto_conteo;
create policy "conteo: vendedor o admin" on public.producto_conteo for select to authenticated
  using (public.es_admin() or exists (select 1 from public.productos p where p.id = producto_id and public.es_mi_vendedor(p.vendedor_id)));

create table if not exists public.producto_visto (
  producto_id uuid not null references public.productos on delete cascade,
  perfil_id   uuid not null references public.perfiles on delete cascade,
  tipo        text not null,
  dia         date not null default current_date,
  primary key (perfil_id, producto_id, tipo, dia)
);
create index if not exists producto_visto_dia on public.producto_visto (dia);
alter table public.producto_visto enable row level security;
revoke all on public.producto_visto from public, anon, authenticated;
grant all on public.producto_visto to service_role;

create or replace function public.contar_producto(p_producto uuid, p_tipo text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_tipo is null or p_tipo not in ('vista', 'whatsapp', 'sitio', 'carrito') then return; end if;
  if not exists (select 1 from productos p join vendedores v on v.id = p.vendedor_id
                  where p.id = p_producto and p.publicado and not p.oculto and v.estado = 'aprobado'
                    and v.perfil_id is distinct from auth.uid()) then return; end if;
  if auth.uid() is not null then
    delete from producto_visto where dia < current_date;
    insert into producto_visto (producto_id, perfil_id, tipo) values (p_producto, auth.uid(), p_tipo) on conflict do nothing;
    if not found then return; end if;
  end if;
  insert into producto_conteo as c (producto_id, tipo) values (p_producto, p_tipo)
  on conflict (producto_id, dia, tipo) do update set cantidad = c.cantidad + 1;
end $$;
revoke execute on function public.contar_producto(uuid, text) from public;
grant execute on function public.contar_producto(uuid, text) to anon, authenticated;

-- Totales por producto. Respeta los permisos de producto_conteo: cada vendedor ve lo suyo.
create or replace function public.resultados_tienda(p_dias int default 30)
returns table (producto_id uuid, vistas bigint, whatsapp bigint, sitio bigint, carrito bigint)
language sql stable security invoker set search_path = public as $$
  select c.producto_id, coalesce(sum(cantidad) filter (where tipo = 'vista'), 0), coalesce(sum(cantidad) filter (where tipo = 'whatsapp'), 0),
         coalesce(sum(cantidad) filter (where tipo = 'sitio'), 0), coalesce(sum(cantidad) filter (where tipo = 'carrito'), 0)
    from producto_conteo c where c.dia > current_date - p_dias group by c.producto_id
$$;
revoke execute on function public.resultados_tienda(int) from public, anon;
grant execute on function public.resultados_tienda(int) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Los productos de una receta se pueden enlazar a la tienda (trabajos.receta): entra un poco más de texto.
-- -----------------------------------------------------------------------------
alter table public.trabajos drop constraint if exists trabajos_receta_check;
alter table public.trabajos add constraint trabajos_receta_check check (jsonb_typeof(receta) = 'object' and length(receta::text) <= 13500);

notify pgrst, 'reload schema';
