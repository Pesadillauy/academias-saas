-- Un trabajo retirado por administración sale del desafío y no puede entrar a otro. Se puede ejecutar más de una vez.
create or replace function public.desafio_sin_retirados() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'trabajos' then
    -- Los desafíos terminados conservan su resultado: el trabajo retirado igual no se ve.
    update desafio_participaciones p set descalificada = true from desafios d
      where p.trabajo = new.id and d.id = p.desafio and d.estado = 'programado';
  elsif exists (select 1 from trabajos where id = new.trabajo and estado = 'retirado') then
    raise exception 'Ese trabajo está retirado y no puede participar' using errcode = 'PL001';
  end if;
  return new;
end $$;
revoke execute on function public.desafio_sin_retirados() from public, anon, authenticated;
drop trigger if exists desafio on public.trabajos;
create trigger desafio after update of estado on public.trabajos for each row
  when (new.estado = 'retirado' and old.estado <> 'retirado') execute function public.desafio_sin_retirados();
drop trigger if exists retirado on public.desafio_participaciones;
create trigger retirado before insert on public.desafio_participaciones for each row execute function public.desafio_sin_retirados();

notify pgrst, 'reload schema';
