-- Datos base (rubros, categorías, planes y precios) como migración para que se apliquen en producción vía la integración GitHub de Supabase. Idempotente.
-- Datos base: rubros, categorías y planes. Editables desde el panel de admin.
insert into public.rubros (slug, nombre, color, orden) values
  ('barberia',             'Barbería',             '#1F2937', 1),
  ('unas',                 'Uñas',                 '#DB2777', 2),
  ('peluqueria-femenina',  'Peluquería femenina',  '#7C3AED', 3),
  ('colorimetria',         'Colorimetría',         '#EA580C', 4),
  ('estetica',             'Estética',             '#0D9488', 5),
  ('maquillaje',           'Maquillaje',           '#BE123C', 6)
on conflict (slug) do nothing;

insert into public.categorias (rubro_id, slug, nombre)
select r.id, c.slug, c.nombre from public.rubros r
join (values
  ('barberia', 'fades', 'Degradados (fades)'),
  ('barberia', 'barba', 'Barba y perfilado'),
  ('unas', 'esculpidas', 'Uñas esculpidas'),
  ('unas', 'nail-art', 'Nail art'),
  ('peluqueria-femenina', 'cortes', 'Cortes'),
  ('colorimetria', 'balayage', 'Balayage'),
  ('colorimetria', 'teoria-color', 'Teoría del color'),
  ('estetica', 'facial', 'Facial')
) as c(rubro, slug, nombre) on c.rubro = r.slug
on conflict do nothing;

-- Planes de ALUMNO
insert into public.planes (slug, nombre, audiencia, orden, es_gratuito, incluye_catalogo, incluye_vivos, beneficios) values
  ('alumno-gratis',  'Gratis',   'alumno', 1, true,  false, false, '["Cursos gratuitos","Compra de cursos individuales"]'),
  ('alumno-pro',     'Pro',      'alumno', 2, false, true,  false, '["Catálogo multi-rubro incluido","Certificados"]'),
  ('alumno-total',   'Total',    'alumno', 3, false, true,  true,  '["Todo Pro","Acceso a vivos","Prioridad en revisiones"]')
on conflict (slug) do nothing;

-- Planes de CREADOR (comisión en bps)
insert into public.planes (slug, nombre, audiencia, orden, es_gratuito, max_cursos_publicados, max_instructores,
                           max_participantes_vivo, grabacion_vivos, marca_personalizada, destacado_catalogo, comision_bps, beneficios) values
  ('creador-gratis',  'Creador Inicial', 'creador', 1, true,  1,    1,  10,  false, false, false, 3000, '["1 curso publicado","Vivos hasta 10 personas","Comisión 30 %"]'),
  ('creador-pro',     'Creador Pro',     'creador', 2, false, 10,   1,  50,  true,  false, false, 1500, '["10 cursos","Vivos hasta 50 con grabación","Comisión 15 %"]'),
  ('academia-estudio','Estudio',         'creador', 3, false, null, 10, 150, true,  true,  true,  800,  '["Cursos ilimitados","Hasta 10 docentes","Marca propia y certificados","Destacado en catálogo","Comisión 8 %"]')
on conflict (slug) do nothing;

-- Precios de planes (moneda base USD para Stripe/demo, UYU/ARS para Mercado Pago)
insert into public.planes_precios (plan_id, proveedor, moneda, monto_centavos)
select p.id, v.proveedor::proveedor_pago, v.moneda, v.monto from public.planes p
join (values
  ('alumno-pro', 'stripe', 'USD', 900), ('alumno-total', 'stripe', 'USD', 1900),
  ('creador-pro', 'stripe', 'USD', 2900), ('academia-estudio', 'stripe', 'USD', 7900),
  ('alumno-pro', 'mercadopago', 'UYU', 39000), ('alumno-total', 'mercadopago', 'UYU', 79000),
  ('creador-pro', 'mercadopago', 'UYU', 119000), ('academia-estudio', 'mercadopago', 'UYU', 329000)
) as v(slug, proveedor, moneda, monto) on v.slug = p.slug
on conflict do nothing;
