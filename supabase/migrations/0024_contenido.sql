-- =============================================================================
-- 0024 · Contenido automático
--   Material de PulsoLook (videos, imágenes y textos) que el servidor publica solo, en los
--   horarios elegidos, dentro de PulsoLook y en las redes conectadas. Nace apagado.
--   Se maneja en /admin/contenido. El material se carga por /api/contenido/cargar.
-- =============================================================================
create table public.contenido_config (
  id          boolean primary key default true check (id),            -- una sola fila
  activo      boolean not null default false,
  activado_en timestamptz,                                            -- no sale nada de un horario anterior a prenderlo
  canales     text[] not null default '{}',
  horas       smallint[] not null default '{19}' check (cardinality(horas) between 1 and 6 and 0 <= all (horas) and 23 >= all (horas)),
  autor       uuid references public.perfiles on delete set null,     -- cuenta oficial que publica dentro de PulsoLook
  check (not activo or activado_en is not null)
);
insert into public.contenido_config default values;

create table public.contenido_piezas (
  id        text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(id) <= 80),
  tipo      text not null check (tipo in ('video', 'imagen', 'carrusel')),
  rubro     text references public.rubros (slug) on update cascade on delete set null,
  publico   text not null check (publico in ('estudiante', 'docente', 'todos')),
  archivos  jsonb not null check (jsonb_typeof(archivos) = 'array' and jsonb_array_length(archivos) between 1 and 10),
  portada   text,
  canales   text[] not null default '{}',
  titulo    varchar(140) not null,
  texto     varchar(2200) not null,
  hashtags  text[] not null default '{}',
  alt       varchar(1000) not null default '',
  enlace    varchar(300) not null default '/' check (enlace ~ '^/'),
  orden     int not null,
  activa    boolean not null default true,                            -- false: ya no está en el catálogo
  creado_en timestamptz not null default now()
);

-- Reservar un horario es insertar acá: las dos claves únicas impiden publicar dos veces lo mismo
-- aunque haya dos servidores a la vez (pasa en cada despliegue).
create table public.contenido_envios (
  id           uuid primary key default gen_random_uuid(),
  pieza        text not null references public.contenido_piezas on delete cascade,
  canal        text not null,
  franja       timestamptz not null,
  estado       text not null default 'publicando' check (estado in ('publicando', 'publicado', 'fallo')),
  id_externo   text,
  error        text,
  creado_en    timestamptz not null default now(),
  publicado_en timestamptz,
  unique (pieza, canal),
  unique (canal, franja)
);

alter table public.contenido_config enable row level security;
alter table public.contenido_piezas enable row level security;
alter table public.contenido_envios enable row level security;
revoke all on public.contenido_config, public.contenido_piezas, public.contenido_envios from public, anon, authenticated;
grant all on public.contenido_config, public.contenido_piezas, public.contenido_envios to service_role;
grant select, update (activo, activado_en, canales, horas) on public.contenido_config to authenticated;
grant select on public.contenido_piezas to authenticated;
grant select, delete on public.contenido_envios to authenticated;
create policy "contenido: admin" on public.contenido_config for all to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "contenido: admin" on public.contenido_piezas for select to authenticated using (public.es_admin());
create policy "contenido: admin lee" on public.contenido_envios for select to authenticated using (public.es_admin());
-- Borrar un envío devuelve la pieza a la cola. Lo ya publicado no se toca.
create policy "contenido: admin reintenta" on public.contenido_envios for delete to authenticated using (public.es_admin() and estado = 'fallo');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contenido', 'contenido', false, 52428800, array['video/mp4', 'image/jpeg', 'image/png', 'image/webp']);
create policy "contenido: admin ve los archivos" on storage.objects for select to authenticated using (bucket_id = 'contenido' and public.es_admin());

notify pgrst, 'reload schema';
