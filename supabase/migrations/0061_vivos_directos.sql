-- Las clases con fecha usaban una sala pública de prueba que corta a los 5 minutos: pasan a la transmisión propia.
update public.sesiones_vivo
set proveedor = 'directo', sala_id_externo = null, duracion_min = 60, capacidad = least(capacidad, 5)
where estado in ('programada', 'en_curso') and (proveedor = 'demo' or sala_id_externo like 'academias-demo-%');
