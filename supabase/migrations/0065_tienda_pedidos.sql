-- =============================================================================
-- 0065 · Pago adentro de la tienda
--   Cada vendedor conecta su cuenta de Mercado Pago y cobra ahí. PulsoLook recibe solo su comisión
--   en el momento del pago: nunca guarda dinero de los vendedores.
--   Un pedido es de un solo vendedor: un carrito con dos tiendas son dos pagos.
--   Estados del pedido:
--     pendiente    falta pagar; el stock se guarda una hora
--     pagado       el vendedor lo tiene que preparar
--     enviado · entregado
--     devolucion   el comprador pidió su dinero
--     reembolsado · cancelado (no se llegó a pagar)
--   Se puede ejecutar más de una vez.
-- =============================================================================

-- apagada: nadie. prueba: solo administración. abierta: todos.
alter table public.tienda_config add column if not exists compra_directa text not null default 'prueba'
  check (compra_directa in ('apagada', 'prueba', 'abierta'));

create or replace function public.compra_directa()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select c.compra_directa = 'abierta' or (c.compra_directa = 'prueba' and es_admin()) from tienda_config c), false)
$$;
revoke execute on function public.compra_directa() from public;
grant execute on function public.compra_directa() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 1. Cómo entrega y dónde cobra cada vendedor
-- -----------------------------------------------------------------------------
alter table public.vendedores
  add column if not exists envio_centavos bigint check (envio_centavos between 0 and 10000000),        -- vacío = no envía pedidos pagos acá
  add column if not exists envio_gratis_desde bigint check (envio_gratis_desde between 1 and 100000000000),
  add column if not exists retiro text check (length(retiro) <= 200);                                    -- dónde se retira; vacío = no se puede
grant update (envio_centavos, envio_gratis_desde, retiro) on public.vendedores to authenticated;

alter table public.productos add column if not exists stock int check (stock between 0 and 100000);     -- vacío = no lleva la cuenta
grant insert (stock), update (stock) on public.productos to authenticated;

create table if not exists public.vendedor_cobros (
  vendedor_id     uuid primary key references public.vendedores on delete cascade,
  razon_social    text not null check (length(trim(razon_social)) between 2 and 120),
  rut             text not null check (rut ~ '^[0-9]{12}$'),
  domicilio       text not null check (length(trim(domicilio)) between 5 and 200),
  correo          text not null check (correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(correo) <= 120),
  proveedor       public.proveedor_pago,
  cuenta_externa  text,
  acceso          text,                                -- cifrado: solo lo abre el servidor
  refresco        text,                                -- cifrado, sirve una sola vez
  vence_en        timestamptz,
  prueba          boolean not null default true,       -- conectado con credenciales de prueba
  conectado_en    timestamptz
);
alter table public.vendedor_cobros enable row level security;
revoke all on public.vendedor_cobros from public, anon, authenticated;
grant select (vendedor_id, razon_social, rut, domicilio, correo, proveedor, cuenta_externa, vence_en, prueba, conectado_en) on public.vendedor_cobros to authenticated;
grant insert (vendedor_id, razon_social, rut, domicilio, correo), update (razon_social, rut, domicilio, correo) on public.vendedor_cobros to authenticated;
grant all on public.vendedor_cobros to service_role;
drop policy if exists "cobros: ver" on public.vendedor_cobros;
create policy "cobros: ver" on public.vendedor_cobros for select to authenticated using (public.es_mi_vendedor(vendedor_id) or public.es_admin());
drop policy if exists "cobros: cargar" on public.vendedor_cobros;
create policy "cobros: cargar" on public.vendedor_cobros for insert to authenticated with check (public.es_mi_vendedor(vendedor_id));
drop policy if exists "cobros: corregir" on public.vendedor_cobros;
create policy "cobros: corregir" on public.vendedor_cobros for update to authenticated
  using (public.es_mi_vendedor(vendedor_id)) with check (public.es_mi_vendedor(vendedor_id));

-- Quién vende y cómo entrega. El decreto 51/026 pide mostrarlo antes de comprar. Solo tiendas que ya pueden cobrar acá.
create or replace function public.tiendas_con_pago(p_vendedores uuid[])
returns table (vendedor_id uuid, razon_social text, rut text, domicilio text, correo text, envio_centavos bigint, envio_gratis_desde bigint, retiro text, prueba boolean)
language sql stable security definer set search_path = public as $$
  select v.id, c.razon_social, c.rut, c.domicilio, c.correo, v.envio_centavos, v.envio_gratis_desde, v.retiro, c.prueba
    from vendedores v join vendedor_cobros c on c.vendedor_id = v.id
   where compra_directa() and v.id = any(p_vendedores[1:100]) and v.estado = 'aprobado' and c.conectado_en is not null
     and (v.envio_centavos is not null or v.retiro is not null)
$$;
revoke execute on function public.tiendas_con_pago(uuid[]) from public;
grant execute on function public.tiendas_con_pago(uuid[]) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Pedidos. Solo los escriben las funciones de abajo.
-- -----------------------------------------------------------------------------
create table if not exists public.pedidos (
  id                 uuid primary key default gen_random_uuid(),
  numero             bigint generated always as identity (start with 1001) unique,
  comprador_id       uuid not null references public.perfiles on delete restrict,
  vendedor_id        uuid not null references public.vendedores on delete restrict,
  estado             text not null default 'pendiente' check (estado in ('pendiente', 'pagado', 'enviado', 'entregado', 'devolucion', 'reembolsado', 'cancelado')),
  moneda             text not null check (moneda ~ '^[A-Z]{3}$'),
  productos_centavos bigint not null check (productos_centavos > 0),
  envio_centavos     bigint not null default 0 check (envio_centavos >= 0),
  total_centavos     bigint not null check (total_centavos = productos_centavos + envio_centavos),
  comision_bps       int not null,                                  -- la del momento de la compra
  comision_centavos  bigint not null check (comision_centavos >= 0 and comision_centavos <= productos_centavos),
  costo_cobro_centavos bigint,                                      -- lo que cobró el medio de pago al vendedor
  entrega            text not null check (entrega in ('envio', 'retiro')),
  datos_entrega      jsonb not null check (length(datos_entrega::text) <= 2000),
  proveedor          public.proveedor_pago not null,
  id_checkout        text,
  url_checkout       text,
  id_pago            text,
  seguimiento        text check (length(seguimiento) <= 300),
  motivo_devolucion  text check (length(motivo_devolucion) <= 500),
  estado_previo      text,                                          -- en qué estaba al pedir la devolución
  vence_en           timestamptz not null default now() + interval '1 hour',
  creado_en          timestamptz not null default now(),
  pagado_en          timestamptz,
  enviado_en         timestamptz,
  entregado_en       timestamptz,
  devolucion_en      timestamptz,
  reembolsado_en     timestamptz,
  unique (proveedor, id_pago)
);
create index if not exists pedidos_comprador on public.pedidos (comprador_id, creado_en desc);
create index if not exists pedidos_vendedor on public.pedidos (vendedor_id, creado_en desc);
create index if not exists pedidos_devolucion on public.pedidos (devolucion_en) where estado = 'devolucion';

create table if not exists public.pedido_items (
  pedido_id       uuid not null references public.pedidos on delete cascade,
  renglon         int not null,
  producto_id     uuid references public.productos on delete set null,
  nombre          text not null,
  foto            text,
  precio_centavos bigint not null check (precio_centavos > 0),
  cantidad        int not null check (cantidad between 1 and 99),
  primary key (pedido_id, renglon)
);
create index if not exists pedido_items_producto on public.pedido_items (producto_id);

alter table public.pedidos enable row level security;
alter table public.pedido_items enable row level security;
revoke all on public.pedidos, public.pedido_items from public, anon, authenticated;
grant select on public.pedidos, public.pedido_items to authenticated;
grant all on public.pedidos, public.pedido_items to service_role;
-- El vendedor no ve pedidos sin pagar: tienen la dirección de alguien que quizás no compró.
drop policy if exists "pedidos: las partes" on public.pedidos;
create policy "pedidos: las partes" on public.pedidos for select to authenticated
  using (comprador_id = auth.uid() or (pagado_en is not null and public.es_mi_vendedor(vendedor_id)) or public.es_admin());
drop policy if exists "pedido_items: las partes" on public.pedido_items;
create policy "pedido_items: las partes" on public.pedido_items for select to authenticated
  using (exists (select 1 from public.pedidos p where p.id = pedido_id));

create or replace function public.pedido_avisar(p_destino uuid, p_actor uuid, p_tipo text, p_numero bigint)
returns void language sql security definer set search_path = public as $$
  insert into avisos_cola (destino, actor, tipo, texto) select p_destino, p_actor, p_tipo, p_numero::text
   where exists (select 1 from avisos_celulares where persona = p_destino)
$$;
revoke execute on function public.pedido_avisar(uuid, uuid, text, bigint) from public, anon, authenticated;

-- Precios, envío y comisión salen de la base. p_total es lo que vio el comprador: si cambió, no se cobra.
create or replace function public.crear_pedido(p_vendedor uuid, p_items jsonb, p_entrega text, p_datos jsonb, p_total bigint, p_proveedor public.proveedor_pago)
returns public.pedidos language plpgsql security definer set search_path = public as $$
declare v vendedores%rowtype; o pedidos%rowtype; pr productos%rowtype; it record; v_suma bigint := 0; v_envio bigint := 0; v_moneda text; v_bps int; v_n int := 0; v_reservado bigint;
begin
  if auth.uid() is null then raise exception 'Ingresá para comprar'; end if;
  if not compra_directa() then raise exception 'La compra en PulsoLook todavía no está habilitada'; end if;
  if (select count(*) from pedidos where comprador_id = auth.uid() and creado_en > now() - interval '1 hour') >= 20 then
    raise exception 'Hiciste muchos pedidos seguidos. Esperá un rato';
  end if;
  select ve.* into v from vendedores ve join vendedor_cobros c on c.vendedor_id = ve.id where ve.id = p_vendedor and ve.estado = 'aprobado' and c.conectado_en is not null;
  if not found then raise exception 'Esta tienda no está recibiendo pagos'; end if;
  if v.perfil_id = auth.uid() and not es_admin() then raise exception 'Es tu propia tienda'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30 then raise exception 'Tu pedido está vacío'; end if;
  if p_entrega = 'envio' then
    if v.envio_centavos is null then raise exception 'Esta tienda no hace envíos'; end if;
    if coalesce(length(trim(p_datos->>'direccion')), 0) < 4 or coalesce(length(trim(p_datos->>'ciudad')), 0) < 2 or coalesce(trim(p_datos->>'departamento'), '') = '' then raise exception 'Completá la dirección de entrega'; end if;
  elsif p_entrega = 'retiro' then
    if v.retiro is null then raise exception 'Esta tienda no tiene retiro'; end if;
  else raise exception 'Elegí cómo recibirlo'; end if;
  if coalesce(length(trim(p_datos->>'nombre')), 0) < 2 or coalesce(length(trim(p_datos->>'telefono')), 0) < 6 then raise exception 'Completá tu nombre y tu teléfono'; end if;

  -- Se bloquean siempre en el mismo orden: dos compras a la vez no se traban ni venden de más.
  perform 1 from productos where id in (select (x->>'id')::uuid from jsonb_array_elements(p_items) x) order by id for update;
  for it in select (x->>'id')::uuid as id, sum((x->>'cantidad')::int) as cantidad from jsonb_array_elements(p_items) x group by 1 loop
    select * into pr from productos where id = it.id and vendedor_id = v.id and publicado and not oculto;
    if not found then raise exception 'Uno de los productos ya no está a la venta'; end if;
    if it.cantidad is null or it.cantidad not between 1 and 99 then raise exception 'Revisá las cantidades'; end if;
    if not pr.disponible then raise exception 'Sin stock: %', pr.nombre; end if;
    if pr.stock is not null then
      select coalesce(sum(i.cantidad), 0) into v_reservado from pedido_items i join pedidos p on p.id = i.pedido_id
       where i.producto_id = pr.id and p.estado = 'pendiente' and p.vence_en > now() and p.comprador_id <> auth.uid();
      if pr.stock - v_reservado < it.cantidad then raise exception 'No queda esa cantidad de %', pr.nombre; end if;
    end if;
    if v_moneda is not null and v_moneda <> pr.moneda then raise exception 'Los productos tienen monedas distintas'; end if;
    v_moneda := pr.moneda;
    v_suma := v_suma + pr.precio_centavos * it.cantidad;
  end loop;
  -- Mercado Pago cobra en la moneda del país de la cuenta. Las tiendas conectadas son de Uruguay.
  if v_moneda <> 'UYU' then raise exception 'Por ahora solo se pagan acá los productos en pesos uruguayos'; end if;
  if p_entrega = 'envio' and (v.envio_gratis_desde is null or v_suma < v.envio_gratis_desde) then v_envio := v.envio_centavos; end if;
  if p_total is distinct from v_suma + v_envio then raise exception 'El precio cambió. Revisá el total antes de pagar'; end if;
  select comision_bps into v_bps from tienda_config;

  insert into pedidos (comprador_id, vendedor_id, moneda, productos_centavos, envio_centavos, total_centavos, comision_bps, comision_centavos, entrega, datos_entrega, proveedor)
  values (auth.uid(), v.id, v_moneda, v_suma, v_envio, v_suma + v_envio, v_bps, round(v_suma * v_bps / 10000.0), p_entrega,
    jsonb_strip_nulls(jsonb_build_object('nombre', left(trim(p_datos->>'nombre'), 80), 'telefono', left(trim(p_datos->>'telefono'), 30), 'notas', nullif(left(trim(p_datos->>'notas'), 300), '')))
      || case when p_entrega = 'envio' then jsonb_build_object('direccion', left(trim(p_datos->>'direccion'), 200), 'ciudad', left(trim(p_datos->>'ciudad'), 80), 'departamento', left(trim(p_datos->>'departamento'), 40))
         else jsonb_build_object('retiro', v.retiro) end,
    p_proveedor) returning * into o;
  for it in select (x->>'id')::uuid as id, sum((x->>'cantidad')::int) as cantidad from jsonb_array_elements(p_items) x group by 1 loop
    v_n := v_n + 1;
    insert into pedido_items (pedido_id, renglon, producto_id, nombre, foto, precio_centavos, cantidad)
    select o.id, v_n, p.id, p.nombre, p.fotos[1], p.precio_centavos, it.cantidad from productos p where p.id = it.id;
  end loop;
  return o;
end $$;
revoke execute on function public.crear_pedido(uuid, jsonb, text, jsonb, bigint, public.proveedor_pago) from public, anon;
grant execute on function public.crear_pedido(uuid, jsonb, text, jsonb, bigint, public.proveedor_pago) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Lo que confirma el medio de pago. Repetir el mismo aviso no cambia nada.
--    Devuelve si algo cambió, para mandar el correo una sola vez.
-- -----------------------------------------------------------------------------
create or replace function public.pedido_pagado(p_pedido uuid, p_pago text, p_monto bigint, p_moneda text, p_costo bigint)
returns boolean language plpgsql security definer set search_path = public as $$
declare o pedidos%rowtype;
begin
  select * into o from pedidos where id = p_pedido for update;
  if not found then raise exception 'El pedido no existe'; end if;
  if o.id_pago = p_pago then return false; end if;
  if o.pagado_en is not null then raise exception 'El pedido % ya tiene otro pago: hay que devolver el pago %', o.numero, p_pago; end if;
  if p_monto <> o.total_centavos or p_moneda <> o.moneda then raise exception 'El pago no coincide con el pedido (% % y % %)', p_monto, p_moneda, o.total_centavos, o.moneda; end if;
  update pedidos set estado = 'pagado', id_pago = p_pago, costo_cobro_centavos = p_costo, pagado_en = now() where id = o.id;
  update productos p set stock = greatest(0, p.stock - i.cantidad), disponible = p.disponible and p.stock > i.cantidad from pedido_items i where i.pedido_id = o.id and p.id = i.producto_id and p.stock is not null;
  perform pedido_avisar(v.perfil_id, o.comprador_id, 'pedido_nuevo', o.numero) from vendedores v where v.id = o.vendedor_id;
  return true;
end $$;

create or replace function public.pedido_reembolsado(p_pedido uuid, p_pago text)
returns boolean language plpgsql security definer set search_path = public as $$
declare o pedidos%rowtype;
begin
  select * into o from pedidos where id = p_pedido for update;
  if not found or o.id_pago is distinct from p_pago or o.estado = 'reembolsado' then return false; end if;
  update pedidos set estado = 'reembolsado', reembolsado_en = now() where id = o.id;
  -- Si no llegó a salir, vuelve al stock. Si salió, lo decide el vendedor cuando lo revisa.
  if o.enviado_en is null then
    update productos p set stock = p.stock + i.cantidad, disponible = p.disponible or p.stock = 0 from pedido_items i where i.pedido_id = o.id and p.id = i.producto_id and p.stock is not null;
  end if;
  perform pedido_avisar(o.comprador_id, v.perfil_id, 'pedido_reembolsado', o.numero) from vendedores v where v.id = o.vendedor_id;
  return true;
end $$;
revoke execute on function public.pedido_pagado(uuid, text, bigint, text, bigint), public.pedido_reembolsado(uuid, text) from public, anon, authenticated;
grant execute on function public.pedido_pagado(uuid, text, bigint, text, bigint), public.pedido_reembolsado(uuid, text) to service_role;

-- -----------------------------------------------------------------------------
-- 4. Lo que hace cada parte
-- -----------------------------------------------------------------------------
create or replace function public.pedido_enviar(p_pedido uuid, p_seguimiento text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o pedidos%rowtype;
begin
  select * into o from pedidos where id = p_pedido and es_mi_vendedor(vendedor_id) for update;
  if not found then raise exception 'El pedido no existe'; end if;
  if o.estado not in ('pagado', 'enviado') then raise exception 'Este pedido ya no se puede enviar'; end if;
  update pedidos set estado = 'enviado', enviado_en = coalesce(enviado_en, now()), seguimiento = nullif(left(trim(p_seguimiento), 300), '') where id = o.id;
  if o.estado = 'pagado' then perform pedido_avisar(o.comprador_id, auth.uid(), 'pedido_enviado', o.numero); end if;
end $$;

-- Lo marca quien vende o quien compra. Desde ahí corren los 10 días para arrepentirse.
create or replace function public.pedido_entregar(p_pedido uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update pedidos set estado = 'entregado', enviado_en = coalesce(enviado_en, now()), entregado_en = now()
   where id = p_pedido and estado in ('pagado', 'enviado') and (comprador_id = auth.uid() or es_mi_vendedor(vendedor_id));
  if not found then raise exception 'Este pedido ya no se puede marcar como entregado'; end if;
end $$;

-- Derecho de arrepentimiento: 10 días corridos desde la entrega (ley 17.250, art. 16, y ley 20.531, art. 108). Sin dar motivos.
create or replace function public.pedido_arrepentirse(p_pedido uuid, p_motivo text default null)
returns text language plpgsql security definer set search_path = public as $$
declare o pedidos%rowtype;
begin
  select * into o from pedidos where id = p_pedido and comprador_id = auth.uid() for update;
  if not found then raise exception 'El pedido no existe'; end if;
  if o.estado not in ('pagado', 'enviado', 'entregado') then raise exception 'Este pedido no se puede devolver'; end if;
  if o.entregado_en is not null and (now() at time zone 'America/Montevideo')::date > (o.entregado_en at time zone 'America/Montevideo')::date + 10 then
    raise exception 'Ya pasaron los 10 días para arrepentirte. Si el producto falló, escribile al vendedor';
  end if;
  update pedidos set estado = 'devolucion', estado_previo = o.estado, devolucion_en = now(), motivo_devolucion = nullif(left(trim(p_motivo), 500), '') where id = o.id;
  perform pedido_avisar(v.perfil_id, o.comprador_id, 'pedido_devolucion', o.numero) from vendedores v where v.id = o.vendedor_id;
  return o.estado;
end $$;
revoke execute on function public.pedido_enviar(uuid, text), public.pedido_entregar(uuid), public.pedido_arrepentirse(uuid, text) from public, anon;
grant execute on function public.pedido_enviar(uuid, text), public.pedido_entregar(uuid), public.pedido_arrepentirse(uuid, text) to authenticated;

-- Para hacer la factura de la comisión: una línea por vendedor y mes de Uruguay.
-- Una devolución resta en el mes en que se devolvió, igual que una nota de crédito.
create or replace function public.comisiones_tienda(p_desde date)
returns table (vendedor_id uuid, nombre text, razon_social text, rut text, domicilio text, moneda text, ventas bigint, vendido_centavos bigint, comision_centavos bigint)
language plpgsql stable security definer set search_path = public as $$
declare v_desde timestamptz := date_trunc('month', p_desde)::timestamp at time zone 'America/Montevideo';
        v_hasta timestamptz := (date_trunc('month', p_desde) + interval '1 month')::timestamp at time zone 'America/Montevideo';
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  return query
    select v.id, v.nombre, c.razon_social, c.rut, c.domicilio, m.moneda, sum(m.n)::bigint, sum(m.vendido)::bigint, sum(m.comision)::bigint
      from (select p.vendedor_id as vid, p.moneda, 1 as n, p.productos_centavos as vendido, p.comision_centavos as comision from pedidos p where p.pagado_en >= v_desde and p.pagado_en < v_hasta
            union all
            select p.vendedor_id, p.moneda, 0, -p.productos_centavos, -p.comision_centavos from pedidos p where p.reembolsado_en >= v_desde and p.reembolsado_en < v_hasta) m
      join vendedores v on v.id = m.vid left join vendedor_cobros c on c.vendedor_id = v.id
     group by v.id, v.nombre, c.razon_social, c.rut, c.domicilio, m.moneda order by 9 desc;
end $$;
revoke execute on function public.comisiones_tienda(date) from public, anon;
grant execute on function public.comisiones_tienda(date) to authenticated;

notify pgrst, 'reload schema';
