-- Presentación de cada rubro en su página (/rubros/<slug>) y en los buscadores.
-- Solo completa las que están vacías. Se puede ejecutar más de una vez.
update public.rubros r set descripcion = d.texto
from (values
  ('barberia', 'Aprendé fades, barba y perfilado con barberos que trabajan de esto. Practicás, subís tu corte y te lo corrigen.'),
  ('unas', 'Semipermanente, kapping, esculpidas y nail art, con práctica corregida para que cada servicio dure más.'),
  ('peluqueria-femenina', 'Corte, peinado y acabado paso a paso, con docentes de salón que miran tu práctica y te dicen qué ajustar.'),
  ('colorimetria', 'Entendé el color antes de mezclar: alturas, fondos de aclaración, neutralización y balayage, con casos reales.'),
  ('estetica', 'Técnicas faciales y de cabina, con foco en la higiene, el diagnóstico de la piel y el cuidado de cada persona.'),
  ('maquillaje', 'Preparación de piel, social, novias y técnica de ojos, con práctica corregida por quienes maquillan todos los días.')
) as d(slug, texto)
where r.slug = d.slug and coalesce(trim(r.descripcion), '') = '';
