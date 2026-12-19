-- Imagen de portada por rubro (landing, catálogo). Dato editable, no hardcode en código. Idempotente.
alter table public.rubros add column if not exists imagen_url text;

update public.rubros r set imagen_url = v.url
from (values
  ('barberia', '/landing/rubros/barberia.jpg'),
  ('colorimetria', '/landing/rubros/colorimetria.jpg'),
  ('unas', '/landing/rubros/unas.jpg'),
  ('estetica', '/landing/rubros/estetica.jpg'),
  ('peluqueria-femenina', '/landing/rubros/peluqueria-femenina.jpg'),
  ('maquillaje', '/landing/rubros/maquillaje.jpg')
) as v(slug, url)
where r.slug = v.slug and r.imagen_url is null;
