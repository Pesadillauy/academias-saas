-- Receta del look: productos, medidas, pasos y tiempo de cada trabajo. Se puede ejecutar más de una vez.
-- La app valida la forma al leer y al guardar (src/dominio/receta.ts). La ve quien puede ver el trabajo.
alter table public.trabajos
  add column if not exists receta jsonb check (jsonb_typeof(receta) = 'object' and length(receta::text) <= 12000),
  -- El trabajo cuya receta se repitió, para dar el crédito.
  add column if not exists basado_en uuid references public.trabajos on delete set null;
create index if not exists trabajos_con_receta on public.trabajos (creado desc) where receta is not null;
create index if not exists trabajos_basado_en on public.trabajos (basado_en) where basado_en is not null;
grant update (receta) on public.trabajos to authenticated;

-- Con los permisos de quien publica: solo se acredita un trabajo que puede ver y que tiene receta.
create or replace function public.trabajo_origen() returns trigger language plpgsql set search_path = public as $$
begin
  if new.basado_en is not null and not exists (select 1 from trabajos where id = new.basado_en and receta is not null) then
    new.basado_en := null;
  end if;
  return new;
end $$;
revoke execute on function public.trabajo_origen() from public, anon, authenticated;
drop trigger if exists origen on public.trabajos;
create trigger origen before insert on public.trabajos for each row execute function public.trabajo_origen();

-- Qué conviene anotar en cada rubro. Es un dato: un rubro sin esto usa los campos generales.
alter table public.rubros add column if not exists receta jsonb
  check (jsonb_typeof(receta) = 'object' and length(receta::text) <= 3000);
update public.rubros r set receta = v.receta::jsonb
from (values
  ('barberia',            '{"producto":"Cera mate","cantidad":"Una punta de dedo","pasos":"Marcar la guía con la 1\nDifuminar con la 0,5 y la palanca abierta","datos":[{"nombre":"Peine a los lados","ejemplo":"1 a 2"},{"nombre":"Largo arriba","ejemplo":"4 cm a tijera"},{"nombre":"Tipo de degradado","ejemplo":"Medio"},{"nombre":"Máquina","ejemplo":"Cuchilla 0,1 mm"},{"nombre":"Barba","ejemplo":"Peine 2, contorno a navaja"}]}'),
  ('unas',                '{"producto":"Esmalte semipermanente","cantidad":"2 capas","pasos":"Preparar la uña y poner la base\nCurar cada capa en la lámpara","datos":[{"nombre":"Forma","ejemplo":"Almendra"},{"nombre":"Largo","ejemplo":"Medio"},{"nombre":"Sistema","ejemplo":"Gel constructor"},{"nombre":"Lámpara","ejemplo":"60 segundos por capa"},{"nombre":"Torno","ejemplo":"Fresa fina, 8.000 rpm"}]}'),
  ('peluqueria-femenina', '{"producto":"Protector térmico","cantidad":"4 aplicaciones","pasos":"Dividir en cuatro secciones\nCortar la guía de la nuca","datos":[{"nombre":"Largo","ejemplo":"A la clavícula"},{"nombre":"Técnica de corte","ejemplo":"Capas a 90°"},{"nombre":"Tipo de cabello","ejemplo":"Ondulado, grosor medio"},{"nombre":"Temperatura","ejemplo":"180 °C"},{"nombre":"Cepillo","ejemplo":"Redondo de 43 mm"}]}'),
  ('colorimetria',        '{"producto":"Tintura 7.1","cantidad":"60 g","pasos":"Aplicar de medios a puntas\nDejar actuar 35 minutos y enjuagar","datos":[{"nombre":"Base natural","ejemplo":"5"},{"nombre":"Altura buscada","ejemplo":"8"},{"nombre":"Oxidante","ejemplo":"20 volúmenes"},{"nombre":"Mezcla","ejemplo":"1 + 1,5"},{"nombre":"Tiempo de exposición","ejemplo":"35 minutos"},{"nombre":"Matizador","ejemplo":"9.21, 5 minutos"},{"nombre":"Canas","ejemplo":"30 %"}]}'),
  ('estetica',            '{"producto":"Ácido hialurónico","cantidad":"3 gotas","pasos":"Limpiar la piel con movimientos suaves\nAplicar y masajear hasta que se absorba","datos":[{"nombre":"Tipo de piel","ejemplo":"Mixta"},{"nombre":"Zona","ejemplo":"Rostro y cuello"},{"nombre":"Aparato","ejemplo":"Alta frecuencia"},{"nombre":"Intensidad","ejemplo":"Baja"},{"nombre":"Sesiones","ejemplo":"4, una por semana"}]}'),
  ('maquillaje',          '{"producto":"Base de cobertura media","cantidad":"2 aplicaciones","pasos":"Preparar la piel con hidratante\nDifuminar la sombra oscura en el pliegue","datos":[{"nombre":"Tipo de piel","ejemplo":"Mixta"},{"nombre":"Tono de base","ejemplo":"Medio, subtono cálido"},{"nombre":"Ojos","ejemplo":"Ahumado marrón"},{"nombre":"Labios","ejemplo":"Nude mate"},{"nombre":"Terminación","ejemplo":"Luminosa"}]}')
) as v(slug, receta)
where r.slug = v.slug and r.receta is null;

notify pgrst, 'reload schema';
