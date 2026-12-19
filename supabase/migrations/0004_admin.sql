-- =============================================================================
-- 0004 · Administración
-- =============================================================================

-- Marca una liquidación como pagada y descuenta el saldo de la academia (ledger).
create or replace function public.marcar_liquidacion_pagada(p_liquidacion uuid, p_referencia text)
returns void language plpgsql security definer set search_path = public as $$
declare l liquidaciones%rowtype;
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  select * into l from liquidaciones where id = p_liquidacion for update;
  if not found then raise exception 'Liquidación inexistente'; end if;
  if l.estado = 'pagada' then return; end if;
  update liquidaciones set estado = 'pagada', pagada_en = now(), referencia_externa = p_referencia where id = l.id;
  insert into movimientos_saldo (academia_id, liquidacion_id, tipo, moneda, monto_centavos, estado, disponible_desde, descripcion)
  values (l.academia_id, l.id, 'liquidacion', l.moneda, -l.monto_centavos, 'liquidado', now(), 'Liquidación pagada');
end $$;
grant execute on function public.marcar_liquidacion_pagada(uuid, text) to authenticated;

-- Métricas globales para el panel de admin.
create or replace function public.metricas_admin()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo administradores'; end if;
  return jsonb_build_object(
    'usuarios', (select count(*) from perfiles),
    'academias', (select count(*) from academias),
    'cursos_publicados', (select count(*) from cursos where estado = 'publicado'),
    'cursos_en_revision', (select count(*) from cursos where estado = 'en_revision'),
    'inscripciones', (select count(*) from inscripciones where estado = 'activa'),
    'entregas_pendientes', (select count(*) from entregas where estado = 'pendiente'),
    'suscripciones_activas', (select count(*) from suscripciones where estado = 'activa'),
    'liquidaciones_pendientes', (select count(*) from liquidaciones where estado in ('solicitada', 'procesando')),
    'ingresos', (select coalesce(jsonb_object_agg(moneda, jsonb_build_object('bruto', bruto, 'plataforma', plataforma)), '{}'::jsonb)
                 from (select moneda, sum(monto_bruto_centavos) bruto, sum(comision_plataforma_centavos) plataforma from transacciones group by moneda) t)
  );
end $$;
grant execute on function public.metricas_admin() to authenticated;
