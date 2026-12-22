-- =============================================================================
-- 0075 · Empresa y facturación
--   empresa: los datos de quien opera PulsoLook. Se cargan en /admin/empresa y salen en los legales.
--   facturacion(mes): todo lo que PulsoLook tiene que facturar. Reemplaza a comisiones_tienda.
--   Se puede ejecutar más de una vez.
-- =============================================================================
create table if not exists public.empresa (
  id            boolean primary key default true check (id),                  -- una sola fila; no existe hasta cargarla
  razon_social  text not null check (length(trim(razon_social)) between 2 and 120),
  rut           text not null check (rut ~ '^\d{12}$'),
  domicilio     text not null check (length(trim(domicilio)) between 5 and 200),
  correo        text not null check (correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(correo) <= 120),
  factura_desde date                                                           -- lo anterior son pruebas y no se factura
);
alter table public.empresa enable row level security;
revoke all on public.empresa from public, anon, authenticated;
grant select on public.empresa to anon;
grant select, insert, update on public.empresa to authenticated;
grant all on public.empresa to service_role;
-- La ley pide mostrar estos datos: los ve cualquiera.
drop policy if exists "empresa: la ven todos" on public.empresa;
create policy "empresa: la ven todos" on public.empresa for select to anon, authenticated using (true);
drop policy if exists "empresa: la carga admin" on public.empresa;
create policy "empresa: la carga admin" on public.empresa for insert to authenticated with check (public.es_admin());
drop policy if exists "empresa: la cambia admin" on public.empresa;
create policy "empresa: la cambia admin" on public.empresa for update to authenticated using (public.es_admin()) with check (public.es_admin());

-- Las comisiones van sumadas por mes y por quien vende, con lo devuelto ya restado. Los planes y la publicidad van
-- de a un cobro, porque cada uno lleva su comprobante; una devolución es una fila en negativo.
-- Una devolución de algo cobrado antes de factura_desde no aparece: esa venta nunca se facturó.
create or replace function public.facturacion(p_mes date)
returns table (concepto text, fecha timestamptz, receptor text, razon_social text, documento text, domicilio text, correo text,
               moneda text, operaciones bigint, vendido_centavos bigint, importe_centavos bigint)
language plpgsql stable security definer set search_path = public as $$
declare v_desde timestamptz := date_trunc('month', p_mes)::timestamp at time zone 'America/Montevideo';
        v_hasta timestamptz := (date_trunc('month', p_mes) + interval '1 month')::timestamp at time zone 'America/Montevideo';
        v_dia date := (select e.factura_desde from empresa e);
        v_inicio timestamptz := v_dia::timestamp at time zone 'America/Montevideo';
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  return query
  with mov as (
    select t.*, coalesce(o.tipo::text, 'suscripcion') as que, coalesce(t.academia_id, o.academia_id, s.academia_id) as aca, coalesce(o.comprador_id, s.perfil_id) as quien
      from transacciones t
      left join ordenes o on o.id = t.orden_id
      left join suscripciones s on s.id = t.suscripcion_id
      left join transacciones c on c.proveedor = t.proveedor and c.id_externo = t.id_externo and c.tipo = 'cobro'
     where t.ocurrida_en >= v_desde and t.ocurrida_en < v_hasta
       and (v_inicio is null or (t.proveedor <> 'demo' and coalesce(c.ocurrida_en, t.ocurrida_en) >= v_inicio))
  ), ped as (
    select p.*, m.signo from pedidos p
      cross join lateral (values (1, p.pagado_en), (-1, p.reembolsado_en)) m(signo, cuando)
     where p.pagado_en is not null and m.cuando >= v_desde and m.cuando < v_hasta
       and (v_inicio is null or (p.proveedor <> 'demo' and p.pagado_en >= v_inicio))
  )
  select 'comision_' || m.que, null::timestamptz, a.nombre, a.datos_vendedor->>'razon', a.datos_vendedor->>'identificacion', a.datos_vendedor->>'domicilio', a.datos_vendedor->>'correo',
         m.moneda, count(*) filter (where m.tipo = 'cobro'), sum(m.monto_bruto_centavos)::bigint, sum(m.comision_plataforma_centavos)::bigint
    from mov m join academias a on a.id = m.aca where m.que in ('curso', 'mentoria')
   group by m.que, a.id, m.moneda
  union all
  select 'comision_tienda', null, v.nombre, c.razon_social, c.rut, c.domicilio, c.correo,
         p.moneda, count(*) filter (where p.signo = 1), sum(p.signo * p.productos_centavos)::bigint, sum(p.signo * p.comision_centavos)::bigint
    from ped p join vendedores v on v.id = p.vendedor_id left join vendedor_cobros c on c.vendedor_id = v.id
   group by v.id, c.vendedor_id, p.moneda
  union all
  select case when m.que = 'promocion' then 'publicidad' else 'plan' end, m.ocurrida_en, coalesce(a.nombre, f.nombre, 'Sin nombre'),
         a.datos_vendedor->>'razon', a.datos_vendedor->>'identificacion', a.datos_vendedor->>'domicilio', a.datos_vendedor->>'correo',
         m.moneda, 1::bigint, m.monto_bruto_centavos, m.monto_bruto_centavos
    from mov m left join academias a on a.id = m.aca left join perfiles f on f.id = m.quien where m.que in ('suscripcion', 'promocion')
  order by 1, 2, 11 desc;
end $$;
revoke execute on function public.facturacion(date) from public, anon;
grant execute on function public.facturacion(date) to authenticated;
drop function if exists public.comisiones_tienda(date);

notify pgrst, 'reload schema';
