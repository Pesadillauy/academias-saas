alter table public.cursos add column beneficios_compra text[] not null default '{}' check (cardinality(beneficios_compra)<=12 and length(array_to_string(beneficios_compra,''))<=1800);
alter table public.ordenes add column beneficios_compra text[] not null default '{}';
create function public.fijar_beneficios_curso() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.tipo='curso' then
  select beneficios_compra into new.beneficios_compra from public.cursos where id=new.curso_id;
 end if;
 return new;
end $$;
create trigger oferta_curso before insert on public.ordenes for each row execute function public.fijar_beneficios_curso();
notify pgrst,'reload schema';
