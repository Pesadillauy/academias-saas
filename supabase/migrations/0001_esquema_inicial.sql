-- =============================================================================
-- Academias SaaS · Esquema inicial (MVP)
-- Supabase / Postgres 15+
--
-- Convenciones
--   * Identificadores en español, snake_case.
--   * Montos en centavos (bigint) + moneda ISO-4217 (text de 3 letras).
--   * Comisiones en puntos básicos (bps): 1500 = 15,00 %.
--   * Toda tabla con RLS activado. Lo que el alumno no debe poder falsear
--     (aprobar quiz, marcar progreso, saldo) se escribe SOLO con funciones
--     SECURITY DEFINER o con la service role desde webhooks.
--   * Nada está atado a un rubro: rubros/categorías son datos.
-- =============================================================================

create extension if not exists pgcrypto;
create extension if not exists unaccent;

-- -----------------------------------------------------------------------------
-- 0. Tipos enumerados
-- -----------------------------------------------------------------------------
create type rol_global            as enum ('usuario', 'admin');
create type tipo_academia         as enum ('personal', 'estudio');
create type estado_academia       as enum ('activa', 'suspendida');
create type rol_academia          as enum ('propietario', 'instructor', 'revisor');
create type audiencia_plan        as enum ('alumno', 'creador');
create type intervalo_plan        as enum ('mes', 'anio');
create type proveedor_pago        as enum ('mercadopago', 'stripe', 'demo');  -- demo = desarrollo
create type estado_suscripcion    as enum ('pendiente', 'activa', 'en_mora', 'cancelada', 'expirada');
create type nivel_curso           as enum ('inicial', 'intermedio', 'avanzado');
create type modelo_acceso         as enum ('gratis', 'pago_unico', 'suscripcion', 'pago_unico_o_suscripcion');
create type estado_curso          as enum ('borrador', 'en_revision', 'publicado', 'archivado');
create type tipo_requisito        as enum ('quiz', 'entrega_multimedia', 'asistencia_vivo', 'revision_docente');
create type estado_entrega        as enum ('pendiente', 'aprobado', 'rehacer');
create type origen_inscripcion    as enum ('compra', 'suscripcion', 'gratis', 'cortesia');
create type estado_inscripcion    as enum ('activa', 'revocada');
create type estado_video          as enum ('subiendo', 'procesando', 'listo', 'error');
create type origen_video          as enum ('subida', 'grabacion_vivo');
create type estado_sesion_vivo    as enum ('programada', 'en_curso', 'finalizada', 'cancelada');
create type tipo_orden            as enum ('curso', 'suscripcion');
create type estado_orden          as enum ('pendiente', 'pagada', 'fallida', 'reembolsada', 'expirada');
create type tipo_transaccion      as enum ('cobro', 'reembolso', 'contracargo');
create type tipo_movimiento       as enum ('venta', 'reembolso', 'liquidacion', 'ajuste');
create type estado_movimiento     as enum ('retenido', 'disponible', 'liquidado');
create type estado_liquidacion    as enum ('solicitada', 'procesando', 'pagada', 'rechazada');

-- -----------------------------------------------------------------------------
-- 1. Utilidades
-- -----------------------------------------------------------------------------
create or replace function public.tocar_actualizado_en()
returns trigger language plpgsql as $$
begin
  new.actualizado_en := now();
  return new;
end $$;

-- unaccent() no es IMMUTABLE; envoltorio para poder indexar.
create or replace function public.f_unaccent(text)
returns text language sql immutable parallel safe strict
set search_path = public, extensions
as $$ select unaccent('unaccent', $1) $$;

-- -----------------------------------------------------------------------------
-- 2. Catálogo multi-rubro
-- -----------------------------------------------------------------------------
create table public.rubros (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre        text not null,
  descripcion   text,
  icono         text,                       -- nombre de ícono o URL
  color         text check (color ~ '^#[0-9a-fA-F]{6}$'),
  portada_url   text,
  orden         int  not null default 0,
  activo        boolean not null default true,
  creado_en     timestamptz not null default now()
);

create table public.categorias (
  id         uuid primary key default gen_random_uuid(),
  rubro_id   uuid not null references public.rubros on delete cascade,
  slug       text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre     text not null,
  orden      int  not null default 0,
  unique (rubro_id, slug)
);

-- -----------------------------------------------------------------------------
-- 3. Planes (alumno y creador) y precios por proveedor/moneda
-- -----------------------------------------------------------------------------
create table public.planes (
  id                      uuid primary key default gen_random_uuid(),
  slug                    text not null unique,
  nombre                  text not null,
  audiencia               audiencia_plan not null,
  descripcion             text,
  intervalo               intervalo_plan not null default 'mes',
  orden                   int not null default 0,
  activo                  boolean not null default true,
  es_gratuito             boolean not null default false,
  -- Beneficios de ALUMNO
  incluye_catalogo        boolean not null default false,  -- cursos con modelo 'suscripcion'
  incluye_vivos           boolean not null default false,
  -- Límites/beneficios de CREADOR
  max_cursos_publicados   int,          -- null = ilimitado
  max_instructores        int not null default 1,
  max_participantes_vivo  int not null default 0,
  grabacion_vivos         boolean not null default false,
  marca_personalizada     boolean not null default false,  -- colores/portada/certificados propios
  destacado_catalogo      boolean not null default false,
  comision_bps            int not null default 2000 check (comision_bps between 0 and 10000),
  -- Texto libre para la página de planes
  beneficios              jsonb not null default '[]'::jsonb,
  creado_en               timestamptz not null default now()
);

create table public.planes_precios (
  id            uuid primary key default gen_random_uuid(),
  plan_id       uuid not null references public.planes on delete cascade,
  proveedor     proveedor_pago not null,
  moneda        text not null check (moneda ~ '^[A-Z]{3}$'),
  monto_centavos bigint not null check (monto_centavos >= 0),
  id_externo    text,                 -- price_xxx (Stripe) / preapproval_plan_id (MP)
  activo        boolean not null default true,
  unique (plan_id, proveedor, moneda)
);

-- -----------------------------------------------------------------------------
-- 4. Perfiles (1:1 con auth.users)
-- -----------------------------------------------------------------------------
create table public.perfiles (
  id                   uuid primary key references auth.users on delete cascade,
  nombre               text not null default '',
  usuario              text unique check (usuario ~ '^[a-z0-9_.]{3,30}$'),
  avatar_url           text,
  bio                  text,
  pais                 text check (pais ~ '^[A-Z]{2}$'),
  moneda_preferida     text check (moneda_preferida ~ '^[A-Z]{3}$'),
  rol                  rol_global not null default 'usuario',
  puntos_reputacion    int not null default 0,
  creado_en            timestamptz not null default now(),
  actualizado_en       timestamptz not null default now()
);
create trigger perfiles_actualizado before update on public.perfiles
  for each row execute function public.tocar_actualizado_en();

-- Trigger: crear perfil al registrarse
create or replace function public.crear_perfil_nuevo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, nombre, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nombre', new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.crear_perfil_nuevo_usuario();

-- Evita que un usuario se auto-promueva a admin o se sume puntos.
create or replace function public.proteger_campos_perfil()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.rol := old.rol;
    new.puntos_reputacion := old.puntos_reputacion;
  end if;
  return new;
end $$;
create trigger perfiles_proteger before update on public.perfiles
  for each row execute function public.proteger_campos_perfil();

-- -----------------------------------------------------------------------------
-- 5. Academias / espacios de marca
--    Todo creador tiene al menos una academia (tipo 'personal').
--    El tier "Estudio" es la misma entidad con un plan que permite más
--    instructores y marca personalizada.
-- -----------------------------------------------------------------------------
create table public.academias (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nombre           text not null,
  tipo             tipo_academia not null default 'personal',
  propietario_id   uuid not null references public.perfiles on delete restrict,
  plan_id          uuid not null references public.planes,  -- plan de creador vigente (lo mantiene el webhook)
  descripcion      text,
  logo_url         text,
  portada_url      text,
  -- Tema visual: {"primario":"#111827","secundario":"#F59E0B","acento":"#10B981","fondo":"#FFFFFF","texto":"#111827"}
  tema             jsonb not null default '{}'::jsonb,
  redes            jsonb not null default '{}'::jsonb,
  estado           estado_academia not null default 'activa',
  verificada       boolean not null default false,  -- publicar sin revisión de admin
  pais             text check (pais ~ '^[A-Z]{2}$'),
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now()
);
create index on public.academias (propietario_id);
create trigger academias_actualizado before update on public.academias
  for each row execute function public.tocar_actualizado_en();

create table public.academias_rubros (
  academia_id  uuid not null references public.academias on delete cascade,
  rubro_id     uuid not null references public.rubros on delete restrict,
  primary key (academia_id, rubro_id)
);
create index on public.academias_rubros (rubro_id);

create table public.academia_miembros (
  academia_id  uuid not null references public.academias on delete cascade,
  perfil_id    uuid not null references public.perfiles on delete cascade,
  rol          rol_academia not null default 'instructor',
  creado_en    timestamptz not null default now(),
  primary key (academia_id, perfil_id)
);
create index on public.academia_miembros (perfil_id);

-- El propietario siempre es miembro
create or replace function public.agregar_propietario_como_miembro()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.academia_miembros (academia_id, perfil_id, rol)
  values (new.id, new.propietario_id, 'propietario')
  on conflict (academia_id, perfil_id) do update set rol = 'propietario';
  return new;
end $$;
create trigger academias_propietario after insert on public.academias
  for each row execute function public.agregar_propietario_como_miembro();

-- -----------------------------------------------------------------------------
-- 6. Suscripciones (alumno → plataforma, academia → plan de creador)
-- -----------------------------------------------------------------------------
create table public.suscripciones (
  id                    uuid primary key default gen_random_uuid(),
  perfil_id             uuid not null references public.perfiles on delete cascade,  -- quien paga
  academia_id           uuid references public.academias on delete cascade,          -- solo planes de creador
  plan_id               uuid not null references public.planes,
  proveedor             proveedor_pago not null,
  id_externo            text,                     -- sub_xxx / preapproval_id
  estado                estado_suscripcion not null default 'pendiente',
  moneda                text not null check (moneda ~ '^[A-Z]{3}$'),
  monto_centavos        bigint not null,
  periodo_inicio        timestamptz,
  periodo_fin           timestamptz,
  cancelar_al_final     boolean not null default false,
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now(),
  unique (proveedor, id_externo)
);
create index on public.suscripciones (perfil_id, estado);
create index on public.suscripciones (academia_id) where academia_id is not null;
-- Un alumno no puede tener dos suscripciones vivas al mismo tiempo
create unique index suscripcion_alumno_viva on public.suscripciones (perfil_id)
  where academia_id is null and estado in ('activa', 'en_mora');
create unique index suscripcion_academia_viva on public.suscripciones (academia_id)
  where academia_id is not null and estado in ('activa', 'en_mora');
create trigger suscripciones_actualizado before update on public.suscripciones
  for each row execute function public.tocar_actualizado_en();

-- -----------------------------------------------------------------------------
-- 7. Video bajo demanda (agnóstico: Mux / Cloudflare Stream)
-- -----------------------------------------------------------------------------
create table public.video_assets (
  id             uuid primary key default gen_random_uuid(),
  academia_id    uuid not null references public.academias on delete cascade,
  proveedor      text not null,              -- 'mux' | 'cloudflare'
  id_externo     text,                       -- asset id
  playback_id    text,
  estado         estado_video not null default 'subiendo',
  origen         origen_video not null default 'subida',
  duracion_seg   int,
  miniatura_url  text,
  metadata       jsonb not null default '{}'::jsonb,
  creado_en      timestamptz not null default now(),
  unique (proveedor, id_externo)
);
create index on public.video_assets (academia_id);

-- -----------------------------------------------------------------------------
-- 8. Cursos y módulos
-- -----------------------------------------------------------------------------
create table public.cursos (
  id                      uuid primary key default gen_random_uuid(),
  academia_id             uuid not null references public.academias on delete cascade,
  rubro_id                uuid not null references public.rubros,
  categoria_id            uuid references public.categorias on delete set null,
  instructor_id           uuid references public.perfiles on delete set null,
  slug                    text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  titulo                  text not null,
  subtitulo               text,
  descripcion             text,
  portada_url             text,
  trailer_asset_id        uuid references public.video_assets on delete set null,
  nivel                   nivel_curso not null default 'inicial',
  modelo_acceso           modelo_acceso not null default 'pago_unico',
  precio_centavos         bigint not null default 0 check (precio_centavos >= 0),
  moneda                  text not null default 'USD' check (moneda ~ '^[A-Z]{3}$'),
  estado                  estado_curso not null default 'borrador',
  desbloqueo_secuencial   boolean not null default true,
  emite_certificado       boolean not null default true,
  puntos_al_completar     int not null default 100,
  destacado               boolean not null default false,  -- lo setea admin o el plan
  etiquetas               text[] not null default '{}',
  publicado_en            timestamptz,
  creado_en               timestamptz not null default now(),
  actualizado_en          timestamptz not null default now(),
  busqueda                tsvector generated always as (
    setweight(to_tsvector('spanish', public.f_unaccent(coalesce(titulo, ''))), 'A') ||
    setweight(to_tsvector('spanish', public.f_unaccent(coalesce(subtitulo, ''))), 'B') ||
    setweight(to_tsvector('spanish', public.f_unaccent(coalesce(descripcion, ''))), 'C')
  ) stored,
  unique (academia_id, slug),
  check (modelo_acceso = 'gratis' or modelo_acceso = 'suscripcion' or precio_centavos > 0)
);
create index on public.cursos (rubro_id, estado);
create index on public.cursos (categoria_id);
create index on public.cursos (academia_id);
create index on public.cursos using gin (busqueda);
create index on public.cursos using gin (etiquetas);
create index cursos_publicados on public.cursos (destacado desc, publicado_en desc) where estado = 'publicado';
create trigger cursos_actualizado before update on public.cursos
  for each row execute function public.tocar_actualizado_en();

create table public.modulos (
  id               uuid primary key default gen_random_uuid(),
  curso_id         uuid not null references public.cursos on delete cascade,
  orden            int not null,
  titulo           text not null,
  descripcion      text,
  contenido_md     text,
  video_asset_id   uuid references public.video_assets on delete set null,
  recursos         jsonb not null default '[]'::jsonb,   -- [{titulo, url}]
  es_vista_previa  boolean not null default false,       -- visible sin comprar
  publicado        boolean not null default true,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  unique (curso_id, orden) deferrable initially deferred
);
create trigger modulos_actualizado before update on public.modulos
  for each row execute function public.tocar_actualizado_en();

-- -----------------------------------------------------------------------------
-- 9. Motor de méritos: requisitos por módulo
--    config por tipo:
--      quiz               {"puntaje_minimo":70,"intentos_max":3}
--      entrega_multimedia {"instrucciones":"...","tipos":["image","video"],"max_archivos":5,"max_mb":200}
--      asistencia_vivo    {"sesion_id":"uuid|null","minutos_minimos":30}  (null = cualquier vivo del módulo)
--      revision_docente   {"instrucciones":"..."}  (el docente marca cumplido, sin archivo)
-- -----------------------------------------------------------------------------
create table public.requisitos_modulo (
  id           uuid primary key default gen_random_uuid(),
  modulo_id    uuid not null references public.modulos on delete cascade,
  tipo         tipo_requisito not null,
  titulo       text not null,
  obligatorio  boolean not null default true,
  orden        int not null default 0,
  puntos       int not null default 10 check (puntos >= 0),
  config       jsonb not null default '{}'::jsonb,
  creado_en    timestamptz not null default now()
);
create index on public.requisitos_modulo (modulo_id);

create table public.quiz_preguntas (
  id            uuid primary key default gen_random_uuid(),
  requisito_id  uuid not null references public.requisitos_modulo on delete cascade,
  orden         int not null default 0,
  enunciado     text not null,
  tipo          text not null default 'unica' check (tipo in ('unica', 'multiple', 'vf')),
  opciones      jsonb not null default '[]'::jsonb,   -- [{"id":"a","texto":"..."}]
  imagen_url    text
);
create index on public.quiz_preguntas (requisito_id);

-- Respuestas correctas separadas: el alumno NUNCA puede leerlas.
create table public.quiz_claves (
  pregunta_id   uuid primary key references public.quiz_preguntas on delete cascade,
  correctas     jsonb not null,                       -- ["a"] o ["a","c"]
  explicacion   text
);

create table public.quiz_intentos (
  id            uuid primary key default gen_random_uuid(),
  requisito_id  uuid not null references public.requisitos_modulo on delete cascade,
  perfil_id     uuid not null references public.perfiles on delete cascade,
  respuestas    jsonb not null,                       -- {"pregunta_id":["a"]}
  puntaje       numeric(5,2) not null,
  aprobado      boolean not null,
  creado_en     timestamptz not null default now()
);
create index on public.quiz_intentos (perfil_id, requisito_id);

create table public.entregas (
  id                  uuid primary key default gen_random_uuid(),
  requisito_id        uuid not null references public.requisitos_modulo on delete cascade,
  perfil_id           uuid not null references public.perfiles on delete cascade,
  intento             int not null default 1,
  estado              estado_entrega not null default 'pendiente',
  comentario_alumno   text,
  archivos            jsonb not null default '[]'::jsonb,   -- [{"path":"entregas/<perfil>/<entrega>/x.jpg","mime":"image/jpeg","bytes":123}]
  feedback            text,
  calificacion        int check (calificacion between 1 and 5),
  revisado_por        uuid references public.perfiles on delete set null,
  revisado_en         timestamptz,
  creado_en           timestamptz not null default now(),
  actualizado_en      timestamptz not null default now(),
  unique (requisito_id, perfil_id, intento)
);
create index on public.entregas (perfil_id);
create index entregas_cola_revision on public.entregas (requisito_id, creado_en) where estado = 'pendiente';
create trigger entregas_actualizado before update on public.entregas
  for each row execute function public.tocar_actualizado_en();

-- Requisitos cumplidos (escrito solo por funciones/triggers)
create table public.progreso_requisitos (
  perfil_id      uuid not null references public.perfiles on delete cascade,
  requisito_id   uuid not null references public.requisitos_modulo on delete cascade,
  cumplido_en    timestamptz not null default now(),
  fuente         tipo_requisito not null,
  referencia_id  uuid,                 -- intento de quiz, entrega, sesión
  primary key (perfil_id, requisito_id)
);

create table public.modulos_completados (
  perfil_id     uuid not null references public.perfiles on delete cascade,
  modulo_id     uuid not null references public.modulos on delete cascade,
  curso_id      uuid not null references public.cursos on delete cascade,
  completado_en timestamptz not null default now(),
  primary key (perfil_id, modulo_id)
);
create index on public.modulos_completados (perfil_id, curso_id);

-- Video visto (para módulos sin requisitos)
create table public.progreso_video (
  perfil_id    uuid not null references public.perfiles on delete cascade,
  modulo_id    uuid not null references public.modulos on delete cascade,
  segundos     int not null default 0,
  porcentaje   int not null default 0 check (porcentaje between 0 and 100),
  actualizado_en timestamptz not null default now(),
  primary key (perfil_id, modulo_id)
);

-- -----------------------------------------------------------------------------
-- 10. Inscripciones (acceso a un curso)
-- -----------------------------------------------------------------------------
create table public.inscripciones (
  id             uuid primary key default gen_random_uuid(),
  perfil_id      uuid not null references public.perfiles on delete cascade,
  curso_id       uuid not null references public.cursos on delete cascade,
  origen         origen_inscripcion not null,
  orden_id       uuid,                                  -- FK agregada más abajo
  estado         estado_inscripcion not null default 'activa',
  completado_en  timestamptz,
  creado_en      timestamptz not null default now(),
  unique (perfil_id, curso_id)
);
create index on public.inscripciones (curso_id);

-- -----------------------------------------------------------------------------
-- 11. Vivos / videollamadas (agnóstico: Daily / LiveKit)
-- -----------------------------------------------------------------------------
create table public.sesiones_vivo (
  id                  uuid primary key default gen_random_uuid(),
  academia_id         uuid not null references public.academias on delete cascade,
  curso_id            uuid not null references public.cursos on delete cascade,
  modulo_id           uuid references public.modulos on delete set null,
  anfitrion_id        uuid not null references public.perfiles,
  titulo              text not null,
  descripcion         text,
  inicia_en           timestamptz not null,
  duracion_min        int not null default 60 check (duracion_min between 5 and 480),
  capacidad           int not null default 25,
  proveedor           text not null default 'daily',   -- 'daily' | 'livekit'
  sala_id_externo     text,
  estado              estado_sesion_vivo not null default 'programada',
  grabar              boolean not null default false,
  grabacion_asset_id  uuid references public.video_assets on delete set null,
  creado_en           timestamptz not null default now()
);
create index on public.sesiones_vivo (curso_id, inicia_en);
create index on public.sesiones_vivo (modulo_id);

create table public.asistencias_vivo (
  sesion_id    uuid not null references public.sesiones_vivo on delete cascade,
  perfil_id    uuid not null references public.perfiles on delete cascade,
  unido_en     timestamptz not null default now(),
  salio_en     timestamptz,
  minutos      int not null default 0,
  primary key (sesion_id, perfil_id)
);

-- -----------------------------------------------------------------------------
-- 12. Comunidad del módulo: comentarios (públicos al curso) y notas privadas
-- -----------------------------------------------------------------------------
create table public.comentarios_modulo (
  id          uuid primary key default gen_random_uuid(),
  modulo_id   uuid not null references public.modulos on delete cascade,
  perfil_id   uuid not null references public.perfiles on delete cascade,
  padre_id    uuid references public.comentarios_modulo on delete cascade,
  contenido   text not null check (length(contenido) between 1 and 4000),
  creado_en   timestamptz not null default now()
);
create index on public.comentarios_modulo (modulo_id, creado_en);

create table public.notas_modulo (
  perfil_id      uuid not null references public.perfiles on delete cascade,
  modulo_id      uuid not null references public.modulos on delete cascade,
  contenido      text not null default '',
  actualizado_en timestamptz not null default now(),
  primary key (perfil_id, modulo_id)
);

-- -----------------------------------------------------------------------------
-- 13. Reputación, badges y certificados
-- -----------------------------------------------------------------------------
create table public.eventos_reputacion (
  id               uuid primary key default gen_random_uuid(),
  perfil_id        uuid not null references public.perfiles on delete cascade,
  puntos           int not null,
  motivo           text not null,           -- 'requisito_cumplido' | 'curso_completado' | 'badge' | 'ajuste'
  referencia_tipo  text,
  referencia_id    uuid,
  creado_en        timestamptz not null default now(),
  unique (perfil_id, motivo, referencia_id)  -- idempotente: no se suma dos veces lo mismo
);
create index on public.eventos_reputacion (perfil_id, creado_en desc);

create table public.badges (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  nombre        text not null,
  descripcion   text,
  icono_url     text,
  rubro_id      uuid references public.rubros on delete set null,
  academia_id   uuid references public.academias on delete cascade,  -- null = badge de plataforma
  -- Beneficio que habilita: 'visibilidad' (sube en ranking) | 'publicar_cursos' | null
  habilita      text check (habilita in ('visibilidad', 'publicar_cursos')),
  -- Regla automática opcional: {"tipo":"cursos_completados","rubro":"barberia","minimo":3} o {"tipo":"puntos","minimo":1000}
  criterio      jsonb,
  creado_en     timestamptz not null default now()
);

create table public.perfil_badges (
  perfil_id       uuid not null references public.perfiles on delete cascade,
  badge_id        uuid not null references public.badges on delete cascade,
  otorgado_en     timestamptz not null default now(),
  verificado_por  uuid references public.perfiles on delete set null,  -- null = automático
  curso_id        uuid references public.cursos on delete set null,
  primary key (perfil_id, badge_id)
);

create table public.certificados (
  id           uuid primary key default gen_random_uuid(),
  codigo       text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  perfil_id    uuid not null references public.perfiles on delete cascade,
  curso_id     uuid not null references public.cursos on delete cascade,
  academia_id  uuid not null references public.academias on delete cascade,
  emitido_en   timestamptz not null default now(),
  unique (perfil_id, curso_id)
);

-- -----------------------------------------------------------------------------
-- 14. Dinero: órdenes, transacciones, saldo (ledger), liquidaciones, webhooks
-- -----------------------------------------------------------------------------
create table public.ordenes (
  id                    uuid primary key default gen_random_uuid(),
  comprador_id          uuid not null references public.perfiles on delete restrict,
  tipo                  tipo_orden not null,
  curso_id              uuid references public.cursos on delete restrict,
  plan_id               uuid references public.planes on delete restrict,
  academia_id           uuid references public.academias on delete restrict,   -- vendedor (curso) o suscriptor (plan creador)
  proveedor             proveedor_pago not null,
  moneda                text not null check (moneda ~ '^[A-Z]{3}$'),
  monto_centavos        bigint not null check (monto_centavos >= 0),
  estado                estado_orden not null default 'pendiente',
  id_externo_checkout   text,           -- preference_id (MP) / checkout session (Stripe)
  url_checkout          text,
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now(),
  check ((tipo = 'curso' and curso_id is not null) or (tipo = 'suscripcion' and plan_id is not null))
);
create index on public.ordenes (comprador_id, creado_en desc);
create index on public.ordenes (academia_id);
create trigger ordenes_actualizado before update on public.ordenes
  for each row execute function public.tocar_actualizado_en();

alter table public.inscripciones
  add constraint inscripciones_orden_fk foreign key (orden_id) references public.ordenes on delete set null;

create table public.transacciones (
  id                        uuid primary key default gen_random_uuid(),
  orden_id                  uuid references public.ordenes on delete set null,
  suscripcion_id            uuid references public.suscripciones on delete set null,
  academia_id               uuid references public.academias on delete set null,  -- null = ingreso 100 % plataforma
  proveedor                 proveedor_pago not null,
  id_externo                text not null,       -- payment id / charge id
  tipo                      tipo_transaccion not null default 'cobro',
  moneda                    text not null check (moneda ~ '^[A-Z]{3}$'),
  monto_bruto_centavos      bigint not null,
  comision_proveedor_centavos bigint not null default 0,
  comision_plataforma_centavos bigint not null default 0,
  neto_creador_centavos     bigint not null default 0,
  comision_bps_aplicada     int,                 -- snapshot del plan al momento del cobro
  plan_creador_id           uuid references public.planes,
  ocurrida_en               timestamptz not null default now(),
  payload                   jsonb,
  unique (proveedor, id_externo, tipo)
);
create index on public.transacciones (academia_id, ocurrida_en desc);

create table public.liquidaciones (
  id                  uuid primary key default gen_random_uuid(),
  academia_id         uuid not null references public.academias on delete restrict,
  moneda              text not null check (moneda ~ '^[A-Z]{3}$'),
  monto_centavos      bigint not null check (monto_centavos > 0),
  metodo              text not null default 'transferencia',   -- 'transferencia' | 'mercadopago' | 'stripe_connect'
  destino             jsonb not null default '{}'::jsonb,       -- datos bancarios/alias (cifrar fuera de la DB en prod)
  estado              estado_liquidacion not null default 'solicitada',
  referencia_externa  text,
  notas               text,
  creado_en           timestamptz not null default now(),
  pagada_en           timestamptz
);
create index on public.liquidaciones (academia_id, creado_en desc);

-- Ledger de saldo por academia. Saldo = sum(monto) agrupado por estado/moneda.
create table public.movimientos_saldo (
  id                uuid primary key default gen_random_uuid(),
  academia_id       uuid not null references public.academias on delete restrict,
  transaccion_id    uuid references public.transacciones on delete restrict,
  liquidacion_id    uuid references public.liquidaciones on delete set null,
  tipo              tipo_movimiento not null,
  moneda            text not null check (moneda ~ '^[A-Z]{3}$'),
  monto_centavos    bigint not null,         -- + venta, − reembolso/liquidación
  estado            estado_movimiento not null default 'retenido',
  disponible_desde  timestamptz not null default (now() + interval '14 days'),
  descripcion       text,
  creado_en         timestamptz not null default now()
);
create index on public.movimientos_saldo (academia_id, estado, moneda);

create view public.saldos_academia with (security_invoker = true) as
select
  academia_id,
  moneda,
  coalesce(sum(monto_centavos) filter (where estado = 'retenido' and disponible_desde >  now()), 0) as retenido_centavos,
  coalesce(sum(monto_centavos) filter (where estado = 'disponible' or (estado = 'retenido' and disponible_desde <= now())), 0) as disponible_centavos,
  coalesce(-sum(monto_centavos) filter (where tipo = 'liquidacion' and estado = 'liquidado'), 0) as liquidado_centavos
from public.movimientos_saldo
group by academia_id, moneda;

-- Idempotencia de webhooks: se inserta ANTES de procesar; si choca el unique, ya se procesó.
create table public.eventos_webhook (
  id                  uuid primary key default gen_random_uuid(),
  proveedor           text not null,                -- 'mercadopago' | 'stripe' | 'mux' | 'daily' ...
  id_evento_externo   text not null,
  tipo                text,
  payload             jsonb not null,
  recibido_en         timestamptz not null default now(),
  procesado_en        timestamptz,
  intentos            int not null default 0,
  error               text,
  unique (proveedor, id_evento_externo)
);
create index eventos_webhook_pendientes on public.eventos_webhook (recibido_en) where procesado_en is null;

-- =============================================================================
-- 15. Funciones de autorización (usadas por RLS)
-- =============================================================================
create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and rol = 'admin')
$$;

create or replace function public.es_miembro_academia(p_academia uuid, p_roles rol_academia[] default null)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.academia_miembros
    where academia_id = p_academia and perfil_id = auth.uid()
      and (p_roles is null or rol = any (p_roles))
  )
$$;

create or replace function public.academia_de_curso(p_curso uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select academia_id from public.cursos where id = p_curso
$$;

create or replace function public.curso_de_modulo(p_modulo uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select curso_id from public.modulos where id = p_modulo
$$;

create or replace function public.curso_de_requisito(p_requisito uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select m.curso_id from public.requisitos_modulo r join public.modulos m on m.id = r.modulo_id where r.id = p_requisito
$$;

create or replace function public.es_staff_curso(p_curso uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.es_admin() or public.es_miembro_academia(public.academia_de_curso(p_curso))
$$;

create or replace function public.tiene_suscripcion_alumno_activa(p_perfil uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.suscripciones s join public.planes p on p.id = s.plan_id
    where s.perfil_id = p_perfil and s.academia_id is null
      and s.estado in ('activa', 'en_mora')
      and p.incluye_catalogo
      and (s.periodo_fin is null or s.periodo_fin > now())
  )
$$;

-- ¿El usuario actual puede consumir el curso? (staff siempre; alumno con inscripción válida)
create or replace function public.tiene_acceso_curso(p_curso uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.es_staff_curso(p_curso) or exists (
    select 1 from public.inscripciones i
    where i.curso_id = p_curso and i.perfil_id = auth.uid() and i.estado = 'activa'
      and (i.origen <> 'suscripcion' or public.tiene_suscripcion_alumno_activa(auth.uid()))
  )
$$;

create or replace function public.curso_es_publico(p_curso uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.cursos c join public.academias a on a.id = c.academia_id
    where c.id = p_curso and c.estado = 'publicado' and a.estado = 'activa'
  )
$$;

-- =============================================================================
-- 16. Motor de méritos (lado DB)
--     La lógica de negocio vive en TS (src/dominio/meritos), pero las
--     transiciones que otorgan progreso se ejecutan aquí para que el
--     cliente no pueda falsearlas.
-- =============================================================================

-- Estado de cada módulo de un curso para el usuario actual
create or replace function public.estado_modulos(p_curso uuid)
returns table (modulo_id uuid, orden int, estado text, requisitos_total int, requisitos_cumplidos int)
language sql stable security definer set search_path = public as $$
  with base as (
    select m.id, m.orden, m.es_vista_previa,
      (select count(*) from requisitos_modulo r where r.modulo_id = m.id and r.obligatorio)::int as req_total,
      (select count(*) from requisitos_modulo r join progreso_requisitos p on p.requisito_id = r.id and p.perfil_id = auth.uid()
        where r.modulo_id = m.id and r.obligatorio)::int as req_ok,
      exists (select 1 from modulos_completados mc where mc.modulo_id = m.id and mc.perfil_id = auth.uid()) as completo
    from modulos m
    where m.curso_id = p_curso and m.publicado
  ), ordenados as (
    select b.*, lag(b.completo) over (order by b.orden) as anterior_completo,
           row_number() over (order by b.orden) as rn
    from base b
  )
  select o.id, o.orden,
    case
      when o.completo then 'completado'
      when public.es_staff_curso(p_curso) then 'disponible'
      when not public.tiene_acceso_curso(p_curso) then case when o.es_vista_previa then 'vista_previa' else 'bloqueado' end
      when not (select desbloqueo_secuencial from cursos where id = p_curso) then 'disponible'
      when o.rn = 1 or o.anterior_completo then 'disponible'
      else 'bloqueado'
    end,
    o.req_total, o.req_ok
  from ordenados o
  order by o.orden
$$;

create or replace function public.sumar_reputacion(p_perfil uuid, p_puntos int, p_motivo text, p_ref_tipo text, p_ref uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_puntos = 0 then return; end if;
  insert into eventos_reputacion (perfil_id, puntos, motivo, referencia_tipo, referencia_id)
  values (p_perfil, p_puntos, p_motivo, p_ref_tipo, p_ref)
  on conflict (perfil_id, motivo, referencia_id) do nothing;
  if found then
    update perfiles set puntos_reputacion = puntos_reputacion + p_puntos where id = p_perfil;
  end if;
end $$;

-- Intenta cerrar módulo y curso tras cumplir un requisito.
create or replace function public.evaluar_modulo(p_perfil uuid, p_modulo uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_curso uuid;
  v_faltan int;
  v_total_mod int;
  v_comp_mod int;
  v_curso_row cursos%rowtype;
begin
  select curso_id into v_curso from modulos where id = p_modulo;

  select count(*) into v_faltan
  from requisitos_modulo r
  where r.modulo_id = p_modulo and r.obligatorio
    and not exists (select 1 from progreso_requisitos p where p.requisito_id = r.id and p.perfil_id = p_perfil);

  if v_faltan > 0 then return false; end if;

  insert into modulos_completados (perfil_id, modulo_id, curso_id)
  values (p_perfil, p_modulo, v_curso)
  on conflict do nothing;

  -- ¿Curso completo?
  select count(*) into v_total_mod from modulos where curso_id = v_curso and publicado;
  select count(*) into v_comp_mod from modulos_completados mc join modulos m on m.id = mc.modulo_id
   where mc.perfil_id = p_perfil and mc.curso_id = v_curso and m.publicado;

  if v_total_mod > 0 and v_comp_mod >= v_total_mod then
    select * into v_curso_row from cursos where id = v_curso;
    update inscripciones set completado_en = coalesce(completado_en, now())
     where perfil_id = p_perfil and curso_id = v_curso;
    perform sumar_reputacion(p_perfil, v_curso_row.puntos_al_completar, 'curso_completado', 'curso', v_curso);
    if v_curso_row.emite_certificado then
      insert into certificados (perfil_id, curso_id, academia_id)
      values (p_perfil, v_curso, v_curso_row.academia_id)
      on conflict do nothing;
    end if;
  end if;
  return true;
end $$;

-- Registrar cumplimiento de un requisito (idempotente)
create or replace function public.cumplir_requisito(p_perfil uuid, p_requisito uuid, p_ref uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r requisitos_modulo%rowtype;
begin
  select * into r from requisitos_modulo where id = p_requisito;
  insert into progreso_requisitos (perfil_id, requisito_id, fuente, referencia_id)
  values (p_perfil, p_requisito, r.tipo, p_ref)
  on conflict do nothing;
  if found then
    perform sumar_reputacion(p_perfil, r.puntos, 'requisito_cumplido', 'requisito', p_requisito);
  end if;
  perform evaluar_modulo(p_perfil, r.modulo_id);
end $$;

-- RPC: el alumno rinde un quiz. La corrección ocurre en el servidor.
create or replace function public.rendir_quiz(p_requisito uuid, p_respuestas jsonb)
returns table (intento_id uuid, puntaje numeric, aprobado boolean, intentos_restantes int)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_req requisitos_modulo%rowtype;
  v_curso uuid;
  v_total int; v_ok int; v_puntaje numeric; v_aprobado boolean;
  v_min numeric; v_max int; v_usados int; v_id uuid;
begin
  if v_uid is null then raise exception 'No autenticado'; end if;
  select * into v_req from requisitos_modulo where id = p_requisito and tipo = 'quiz';
  if not found then raise exception 'Quiz inexistente'; end if;
  v_curso := curso_de_modulo(v_req.modulo_id);
  if not tiene_acceso_curso(v_curso) then raise exception 'Sin acceso al curso'; end if;
  if not exists (select 1 from estado_modulos(v_curso) e where e.modulo_id = v_req.modulo_id and e.estado in ('disponible', 'completado')) then
    raise exception 'Módulo bloqueado';
  end if;

  v_min := coalesce((v_req.config->>'puntaje_minimo')::numeric, 70);
  v_max := nullif(v_req.config->>'intentos_max', '')::int;
  select count(*) into v_usados from quiz_intentos where requisito_id = p_requisito and perfil_id = v_uid;
  if v_max is not null and v_usados >= v_max then raise exception 'Sin intentos disponibles'; end if;

  select count(*),
         count(*) filter (where (select coalesce(jsonb_agg(x order by x), '[]'::jsonb) from jsonb_array_elements_text(coalesce(p_respuestas->(q.id::text), '[]'::jsonb)) x)
                              = (select coalesce(jsonb_agg(y order by y), '[]'::jsonb) from jsonb_array_elements_text(k.correctas) y))
    into v_total, v_ok
  from quiz_preguntas q join quiz_claves k on k.pregunta_id = q.id
  where q.requisito_id = p_requisito;

  v_puntaje := case when v_total = 0 then 100 else round(v_ok * 100.0 / v_total, 2) end;
  v_aprobado := v_puntaje >= v_min;

  insert into quiz_intentos (requisito_id, perfil_id, respuestas, puntaje, aprobado)
  values (p_requisito, v_uid, p_respuestas, v_puntaje, v_aprobado)
  returning id into v_id;

  if v_aprobado then perform cumplir_requisito(v_uid, p_requisito, v_id); end if;

  return query select v_id, v_puntaje, v_aprobado,
    case when v_max is null then null else greatest(v_max - v_usados - 1, 0) end;
end $$;

-- RPC: el docente revisa una entrega (aprobado / rehacer)
create or replace function public.revisar_entrega(p_entrega uuid, p_estado estado_entrega, p_feedback text, p_calificacion int default null)
returns void language plpgsql security definer set search_path = public as $$
declare e entregas%rowtype;
begin
  if p_estado = 'pendiente' then raise exception 'Estado inválido'; end if;
  select * into e from entregas where id = p_entrega for update;
  if not found then raise exception 'Entrega inexistente'; end if;
  if not public.es_admin() and not public.es_miembro_academia(public.academia_de_curso(public.curso_de_requisito(e.requisito_id))) then
    raise exception 'Sin permiso para revisar';
  end if;
  if e.estado <> 'pendiente' then raise exception 'La entrega ya fue revisada'; end if;
  if p_estado = 'rehacer' and coalesce(trim(p_feedback), '') = '' then
    raise exception 'Para pedir rehacer hay que dejar feedback';
  end if;

  update entregas set estado = p_estado, feedback = p_feedback, calificacion = p_calificacion,
         revisado_por = auth.uid(), revisado_en = now()
   where id = p_entrega;

  if p_estado = 'aprobado' then perform cumplir_requisito(e.perfil_id, e.requisito_id, e.id); end if;
end $$;

-- RPC: el docente marca un requisito 'revision_docente' como cumplido
create or replace function public.marcar_revision_docente(p_requisito uuid, p_alumno uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from requisitos_modulo where id = p_requisito and tipo = 'revision_docente') then
    raise exception 'Requisito inválido';
  end if;
  if not public.es_admin() and not public.es_miembro_academia(public.academia_de_curso(public.curso_de_requisito(p_requisito))) then
    raise exception 'Sin permiso';
  end if;
  perform cumplir_requisito(p_alumno, p_requisito, null);
end $$;

-- Asistencia a vivo → cumple requisitos 'asistencia_vivo' del módulo (llamado por webhook con service role)
create or replace function public.procesar_asistencia(p_sesion uuid, p_perfil uuid)
returns void language plpgsql security definer set search_path = public as $$
declare s sesiones_vivo%rowtype; a asistencias_vivo%rowtype; r record;
begin
  select * into s from sesiones_vivo where id = p_sesion;
  select * into a from asistencias_vivo where sesion_id = p_sesion and perfil_id = p_perfil;
  if s.modulo_id is null or a is null then return; end if;
  for r in
    select * from requisitos_modulo
    where modulo_id = s.modulo_id and tipo = 'asistencia_vivo'
      and (config->>'sesion_id' is null or (config->>'sesion_id')::uuid = p_sesion)
      and a.minutos >= coalesce((config->>'minutos_minimos')::int, 1)
  loop
    perform cumplir_requisito(p_perfil, r.id, p_sesion);
  end loop;
end $$;

-- Una nueva entrega solo puede crearse si no hay otra pendiente/aprobada
create or replace function public.validar_nueva_entrega()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_curso uuid;
begin
  if exists (select 1 from requisitos_modulo where id = new.requisito_id and tipo <> 'entrega_multimedia') then
    raise exception 'El requisito no acepta entregas';
  end if;
  if exists (select 1 from entregas where requisito_id = new.requisito_id and perfil_id = new.perfil_id and estado in ('pendiente', 'aprobado')) then
    raise exception 'Ya existe una entrega pendiente o aprobada';
  end if;
  v_curso := curso_de_requisito(new.requisito_id);
  if not tiene_acceso_curso(v_curso) then raise exception 'Sin acceso al curso'; end if;
  new.intento := coalesce((select max(intento) from entregas where requisito_id = new.requisito_id and perfil_id = new.perfil_id), 0) + 1;
  new.estado := 'pendiente';
  new.feedback := null; new.revisado_por := null; new.revisado_en := null; new.calificacion := null;
  return new;
end $$;
create trigger entregas_validar before insert on public.entregas
  for each row execute function public.validar_nueva_entrega();

-- El alumno puede inscribirse solo en cursos gratis o incluidos en su suscripción
create or replace function public.inscribirme(p_curso uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare c cursos%rowtype; v_origen origen_inscripcion; v_id uuid;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select * into c from cursos where id = p_curso and estado = 'publicado';
  if not found then raise exception 'Curso no disponible'; end if;
  if c.modelo_acceso = 'gratis' then v_origen := 'gratis';
  elsif c.modelo_acceso in ('suscripcion', 'pago_unico_o_suscripcion') and tiene_suscripcion_alumno_activa() then v_origen := 'suscripcion';
  else raise exception 'Este curso requiere compra o suscripción';
  end if;
  insert into inscripciones (perfil_id, curso_id, origen) values (auth.uid(), p_curso, v_origen)
  on conflict (perfil_id, curso_id) do update set estado = 'activa'
  returning id into v_id;
  return v_id;
end $$;

-- Límite de cursos publicados según plan del creador
-- Sin SECURITY DEFINER a propósito: necesitamos current_user real para distinguir usuario vs service role.
create or replace function public.validar_publicacion_curso()
returns trigger language plpgsql set search_path = public as $$
declare v_max int; v_actuales int; v_verificada boolean;
begin
  if new.estado = 'publicado' and old.estado is distinct from 'publicado' then
    select p.max_cursos_publicados, a.verificada into v_max, v_verificada
      from academias a join planes p on p.id = a.plan_id where a.id = new.academia_id;
    -- Academias no verificadas pasan por revisión de admin
    if not v_verificada and not public.es_admin() and current_user in ('authenticated', 'anon') then
      raise exception 'La academia no está verificada: el curso debe enviarse a revisión';
    end if;
    select count(*) into v_actuales from cursos where academia_id = new.academia_id and estado = 'publicado' and id <> new.id;
    if v_max is not null and v_actuales >= v_max then
      raise exception 'Alcanzaste el límite de cursos publicados de tu plan (%)', v_max;
    end if;
    new.publicado_en := coalesce(new.publicado_en, now());
  end if;
  return new;
end $$;
create trigger cursos_validar_publicacion before update on public.cursos
  for each row execute function public.validar_publicacion_curso();

-- =============================================================================
-- 17. Row Level Security
-- =============================================================================
alter table public.rubros               enable row level security;
alter table public.categorias           enable row level security;
alter table public.planes               enable row level security;
alter table public.planes_precios       enable row level security;
alter table public.perfiles             enable row level security;
alter table public.academias            enable row level security;
alter table public.academias_rubros     enable row level security;
alter table public.academia_miembros    enable row level security;
alter table public.suscripciones        enable row level security;
alter table public.video_assets         enable row level security;
alter table public.cursos               enable row level security;
alter table public.modulos              enable row level security;
alter table public.requisitos_modulo    enable row level security;
alter table public.quiz_preguntas       enable row level security;
alter table public.quiz_claves          enable row level security;
alter table public.quiz_intentos        enable row level security;
alter table public.entregas             enable row level security;
alter table public.progreso_requisitos  enable row level security;
alter table public.modulos_completados  enable row level security;
alter table public.progreso_video       enable row level security;
alter table public.inscripciones        enable row level security;
alter table public.sesiones_vivo        enable row level security;
alter table public.asistencias_vivo     enable row level security;
alter table public.comentarios_modulo   enable row level security;
alter table public.notas_modulo         enable row level security;
alter table public.eventos_reputacion   enable row level security;
alter table public.badges               enable row level security;
alter table public.perfil_badges        enable row level security;
alter table public.certificados         enable row level security;
alter table public.ordenes              enable row level security;
alter table public.transacciones        enable row level security;
alter table public.liquidaciones        enable row level security;
alter table public.movimientos_saldo    enable row level security;
alter table public.eventos_webhook      enable row level security;  -- sin políticas: solo service role

-- Catálogo público
create policy "rubros: lectura pública"      on public.rubros     for select using (activo or public.es_admin());
create policy "rubros: admin escribe"        on public.rubros     for all    using (public.es_admin()) with check (public.es_admin());
create policy "categorias: lectura pública"  on public.categorias for select using (true);
create policy "categorias: admin escribe"    on public.categorias for all    using (public.es_admin()) with check (public.es_admin());
create policy "planes: lectura pública"      on public.planes     for select using (activo or public.es_admin());
create policy "planes: admin escribe"        on public.planes     for all    using (public.es_admin()) with check (public.es_admin());
create policy "precios: lectura pública"     on public.planes_precios for select using (true);
create policy "precios: admin escribe"       on public.planes_precios for all using (public.es_admin()) with check (public.es_admin());
create policy "badges: lectura pública"      on public.badges     for select using (true);
create policy "badges: admin o academia"     on public.badges     for all
  using (public.es_admin() or (academia_id is not null and public.es_miembro_academia(academia_id, array['propietario']::rol_academia[])))
  with check (public.es_admin() or (academia_id is not null and public.es_miembro_academia(academia_id, array['propietario']::rol_academia[])));

-- Perfiles: perfil público (nombre, avatar, bio, puntos); cada uno edita el suyo
create policy "perfiles: lectura pública"    on public.perfiles for select using (true);
create policy "perfiles: editar el propio"   on public.perfiles for update using (id = auth.uid() or public.es_admin()) with check (id = auth.uid() or public.es_admin());

-- Academias
create policy "academias: lectura"           on public.academias for select
  using (estado = 'activa' or public.es_miembro_academia(id) or public.es_admin());
create policy "academias: crear la propia"   on public.academias for insert
  with check (propietario_id = auth.uid());
create policy "academias: propietario edita" on public.academias for update
  using (public.es_miembro_academia(id, array['propietario']::rol_academia[]) or public.es_admin())
  with check (public.es_miembro_academia(id, array['propietario']::rol_academia[]) or public.es_admin());

-- Campos que solo el admin/webhook puede tocar en academias
create or replace function public.proteger_campos_academia()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') and not public.es_admin() then
    if tg_op = 'INSERT' then
      new.verificada := false;
      new.estado := 'activa';
      new.plan_id := (select id from public.planes where slug = 'creador-gratis');
    else
      new.verificada := old.verificada;
      new.estado := old.estado;
      new.plan_id := old.plan_id;
      new.propietario_id := old.propietario_id;
    end if;
  end if;
  return new;
end $$;
create trigger academias_proteger before insert or update on public.academias
  for each row execute function public.proteger_campos_academia();

create policy "academias_rubros: lectura"    on public.academias_rubros for select using (true);
create policy "academias_rubros: propietario" on public.academias_rubros for all
  using (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]) or public.es_admin())
  with check (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]) or public.es_admin());

create policy "miembros: lectura"            on public.academia_miembros for select using (true);
create policy "miembros: propietario gestiona" on public.academia_miembros for all
  using (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]) or public.es_admin())
  with check (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]) or public.es_admin());

-- Suscripciones: solo lectura para el titular; escribe el webhook (service role)
create policy "suscripciones: ver las propias" on public.suscripciones for select
  using (perfil_id = auth.uid() or (academia_id is not null and public.es_miembro_academia(academia_id, array['propietario']::rol_academia[])) or public.es_admin());

-- Video assets: staff de la academia
create policy "video: staff lee"             on public.video_assets for select using (public.es_miembro_academia(academia_id) or public.es_admin());
create policy "video: staff escribe"         on public.video_assets for all
  using (public.es_miembro_academia(academia_id, array['propietario','instructor']::rol_academia[]))
  with check (public.es_miembro_academia(academia_id, array['propietario','instructor']::rol_academia[]));

-- Cursos
create policy "cursos: lectura"              on public.cursos for select
  using (public.curso_es_publico(id) or public.es_miembro_academia(academia_id) or public.es_admin());
create policy "cursos: staff crea"           on public.cursos for insert
  with check (public.es_miembro_academia(academia_id, array['propietario','instructor']::rol_academia[]));
create policy "cursos: staff edita"          on public.cursos for update
  using (public.es_miembro_academia(academia_id, array['propietario','instructor']::rol_academia[]) or public.es_admin())
  with check (public.es_miembro_academia(academia_id, array['propietario','instructor']::rol_academia[]) or public.es_admin());
create policy "cursos: propietario borra"    on public.cursos for delete
  using (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]) or public.es_admin());

-- Módulos: el temario (títulos) es visible si el curso es público; el contenido
-- (video/markdown) lo filtra la app con tiene_acceso_curso / estado_modulos.
-- La fuente de verdad de reproducción es el token firmado del proveedor de video.
create policy "modulos: lectura"             on public.modulos for select
  using (public.curso_es_publico(curso_id) or public.es_staff_curso(curso_id));
create policy "modulos: staff escribe"       on public.modulos for all
  using (public.es_staff_curso(curso_id)) with check (public.es_staff_curso(curso_id));

create policy "requisitos: lectura"          on public.requisitos_modulo for select
  using (public.tiene_acceso_curso(public.curso_de_modulo(modulo_id)) or public.curso_es_publico(public.curso_de_modulo(modulo_id)));
create policy "requisitos: staff escribe"    on public.requisitos_modulo for all
  using (public.es_staff_curso(public.curso_de_modulo(modulo_id))) with check (public.es_staff_curso(public.curso_de_modulo(modulo_id)));

create policy "quiz_preguntas: con acceso"   on public.quiz_preguntas for select
  using (public.tiene_acceso_curso(public.curso_de_requisito(requisito_id)));
create policy "quiz_preguntas: staff"        on public.quiz_preguntas for all
  using (public.es_staff_curso(public.curso_de_requisito(requisito_id))) with check (public.es_staff_curso(public.curso_de_requisito(requisito_id)));

create policy "quiz_claves: solo staff"      on public.quiz_claves for all
  using (public.es_staff_curso(public.curso_de_requisito((select requisito_id from public.quiz_preguntas where id = pregunta_id))))
  with check (public.es_staff_curso(public.curso_de_requisito((select requisito_id from public.quiz_preguntas where id = pregunta_id))));

-- Intentos: se crean vía rendir_quiz(); lectura propia o staff
create policy "intentos: ver"                on public.quiz_intentos for select
  using (perfil_id = auth.uid() or public.es_staff_curso(public.curso_de_requisito(requisito_id)));

-- Entregas
create policy "entregas: ver"                on public.entregas for select
  using (perfil_id = auth.uid() or public.es_staff_curso(public.curso_de_requisito(requisito_id)));
create policy "entregas: alumno crea"        on public.entregas for insert
  with check (perfil_id = auth.uid());
-- Sin UPDATE para alumnos: la revisión va por revisar_entrega()

-- Progreso: solo lectura (lo escriben las funciones)
create policy "progreso_req: ver"            on public.progreso_requisitos for select
  using (perfil_id = auth.uid() or public.es_staff_curso(public.curso_de_requisito(requisito_id)));
create policy "modulos_completados: ver"     on public.modulos_completados for select
  using (perfil_id = auth.uid() or public.es_staff_curso(curso_id));
create policy "progreso_video: propio"       on public.progreso_video for all
  using (perfil_id = auth.uid()) with check (perfil_id = auth.uid() and public.tiene_acceso_curso(public.curso_de_modulo(modulo_id)));

-- Inscripciones: se crean vía inscribirme() o webhook
create policy "inscripciones: ver"           on public.inscripciones for select
  using (perfil_id = auth.uid() or public.es_staff_curso(curso_id));

-- Vivos
create policy "vivos: ver"                   on public.sesiones_vivo for select
  using (public.tiene_acceso_curso(curso_id) or public.curso_es_publico(curso_id));
create policy "vivos: staff gestiona"        on public.sesiones_vivo for all
  using (public.es_miembro_academia(academia_id, array['propietario','instructor']::rol_academia[]))
  with check (public.es_miembro_academia(academia_id, array['propietario','instructor']::rol_academia[]) and academia_id = public.academia_de_curso(curso_id));
create policy "asistencias: ver"             on public.asistencias_vivo for select
  using (perfil_id = auth.uid() or public.es_staff_curso((select curso_id from public.sesiones_vivo where id = sesion_id)));

-- Comentarios y notas
create policy "comentarios: ver con acceso"  on public.comentarios_modulo for select
  using (public.tiene_acceso_curso(public.curso_de_modulo(modulo_id)));
create policy "comentarios: crear con acceso" on public.comentarios_modulo for insert
  with check (perfil_id = auth.uid() and public.tiene_acceso_curso(public.curso_de_modulo(modulo_id)));
create policy "comentarios: borrar propio o staff" on public.comentarios_modulo for delete
  using (perfil_id = auth.uid() or public.es_staff_curso(public.curso_de_modulo(modulo_id)));
create policy "notas: propias"               on public.notas_modulo for all
  using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());

-- Reputación / badges / certificados
create policy "reputacion: ver propia"       on public.eventos_reputacion for select using (perfil_id = auth.uid() or public.es_admin());
create policy "perfil_badges: lectura pública" on public.perfil_badges for select using (true);
create policy "certificados: lectura pública" on public.certificados for select using (true);  -- verificación por código

-- Dinero
create policy "ordenes: ver propias"         on public.ordenes for select
  using (comprador_id = auth.uid() or (academia_id is not null and public.es_miembro_academia(academia_id, array['propietario']::rol_academia[])) or public.es_admin());
create policy "transacciones: academia/admin" on public.transacciones for select
  using ((academia_id is not null and public.es_miembro_academia(academia_id, array['propietario']::rol_academia[])) or public.es_admin());
create policy "movimientos: academia/admin"  on public.movimientos_saldo for select
  using (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]) or public.es_admin());
create policy "liquidaciones: ver"           on public.liquidaciones for select
  using (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]) or public.es_admin());
create policy "liquidaciones: solicitar"     on public.liquidaciones for insert
  with check (public.es_miembro_academia(academia_id, array['propietario']::rol_academia[]) and estado = 'solicitada');
create policy "liquidaciones: admin gestiona" on public.liquidaciones for update
  using (public.es_admin()) with check (public.es_admin());

-- Permisos de ejecución de RPCs
revoke execute on function public.cumplir_requisito(uuid, uuid, uuid)      from public, anon, authenticated;
revoke execute on function public.evaluar_modulo(uuid, uuid)               from public, anon, authenticated;
revoke execute on function public.sumar_reputacion(uuid, int, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.procesar_asistencia(uuid, uuid)          from public, anon, authenticated;
grant  execute on function public.rendir_quiz(uuid, jsonb)                 to authenticated;
grant  execute on function public.revisar_entrega(uuid, estado_entrega, text, int) to authenticated;
grant  execute on function public.marcar_revision_docente(uuid, uuid)      to authenticated;
grant  execute on function public.inscribirme(uuid)                        to authenticated;
grant  execute on function public.estado_modulos(uuid)                     to anon, authenticated;

-- =============================================================================
-- 18. Storage
--   publico   → portadas, logos, avatares (lectura pública)
--               ruta: <academia_id|perfil_id>/<archivo>
--   entregas  → evidencias de alumnos (privado)
--               ruta: <perfil_id>/<requisito_id>/<archivo>
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('publico', 'publico', true, 10485760),
       ('entregas', 'entregas', false, 524288000)
on conflict (id) do nothing;

create policy "publico: lectura" on storage.objects for select
  using (bucket_id = 'publico');
create policy "publico: subir a carpeta propia o de mi academia" on storage.objects for insert to authenticated
  with check (bucket_id = 'publico' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.es_miembro_academia(((storage.foldername(name))[1])::uuid)
  ));
create policy "publico: borrar lo propio" on storage.objects for delete to authenticated
  using (bucket_id = 'publico' and owner = auth.uid());

create policy "entregas: alumno sube en su carpeta" on storage.objects for insert to authenticated
  with check (bucket_id = 'entregas' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "entregas: alumno o staff lee" on storage.objects for select to authenticated
  using (bucket_id = 'entregas' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.es_staff_curso(public.curso_de_requisito(((storage.foldername(name))[2])::uuid))
  ));
