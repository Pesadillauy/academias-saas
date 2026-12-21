-- Admite instalaciones donde el panel ya aplicó esta migración en una transacción.
do $comunidad$
begin
 if (select count(*) from pg_tables where schemaname='public' and tablename in ('trabajos','respuestas','aplausos') and rowsecurity)=3
 and (select count(*) from pg_policies where schemaname='public' and tablename in ('trabajos','respuestas','aplausos') and policyname in ('leer','crear','quitar'))=9
 and exists(select from storage.buckets where id='trabajos' and not public)
 and (select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname in ('subir_trabajo','ver_trabajo','borrar_trabajo'))=3
 then return; end if;
create table public.trabajos (
 id uuid primary key default gen_random_uuid(),
 autor uuid not null default auth.uid() references public.perfiles on delete cascade,
 texto text not null check (length(trim(texto)) between 1 and 800),
 creado timestamptz not null default now()
);
create index trabajos_fecha on public.trabajos(creado desc);
create table public.respuestas (
 id uuid primary key default gen_random_uuid(),
 trabajo uuid not null references public.trabajos on delete cascade,
 autor uuid not null default auth.uid() references public.perfiles on delete cascade,
 texto text not null check (length(trim(texto)) between 1 and 400),
 creado timestamptz not null default now()
);
create index respuestas_trabajo on public.respuestas(trabajo, creado);
create table public.aplausos (
 trabajo uuid not null references public.trabajos on delete cascade,
 autor uuid not null default auth.uid() references public.perfiles on delete cascade,
 primary key(trabajo,autor)
);
do $$
declare tabla text;
begin
 foreach tabla in array array['trabajos','respuestas','aplausos'] loop
  execute format('alter table public.%I enable row level security',tabla);
  execute format('revoke all on public.%I from anon, authenticated',tabla);
  execute format('grant select, insert, delete on public.%I to authenticated',tabla);
  execute format('create policy leer on public.%I for select to authenticated using (true)',tabla);
  execute format('create policy crear on public.%I for insert to authenticated with check (autor = auth.uid())',tabla);
  execute format('create policy quitar on public.%I for delete to authenticated using (autor = auth.uid())',tabla);
 end loop;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('trabajos','trabajos',false,5242880,array['image/webp']);
create policy subir_trabajo on storage.objects for insert to authenticated
 with check (bucket_id='trabajos' and (storage.foldername(name))[1]=auth.uid()::text);
create policy ver_trabajo on storage.objects for select to authenticated
 using (bucket_id='trabajos' and ((storage.foldername(name))[1]=auth.uid()::text or
 exists(select 1 from public.trabajos t where name=t.autor::text||'/'||t.id::text||'.webp')));
create policy borrar_trabajo on storage.objects for delete to authenticated
 using (bucket_id='trabajos' and (storage.foldername(name))[1]=auth.uid()::text);

end
$comunidad$;
