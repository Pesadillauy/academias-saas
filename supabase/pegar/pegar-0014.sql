-- Publicar desde el celular: música y lugar en los trabajos, y videos más pesados en Historias y Tomas.
alter table public.trabajos
  add column if not exists musica text check (musica ~ '^[a-z0-9-]{1,60}\.(mp3|wav)$'),
  add column if not exists lugar varchar(100);

update storage.buckets set file_size_limit = 52428800 where id = 'red-medios';

notify pgrst, 'reload schema';

create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ('0014','publicar') on conflict (version) do nothing;

select file_size_limit / 1048576 as megas_por_video from storage.buckets where id = 'red-medios';
