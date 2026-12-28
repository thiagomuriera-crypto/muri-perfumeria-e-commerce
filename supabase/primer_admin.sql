-- Primer administrador. Se ejecuta UNA vez en el editor SQL del proyecto de MURI, después de crear el usuario en Authentication.
-- Escribí el correo en el editor, no en este archivo: el repositorio es público. No hay contraseñas acá: se eligen en Authentication.
do $$
declare v_mail text := 'ESCRIBIR_CORREO_ACA'; v_id uuid;
begin
  if position('@' in v_mail) = 0 then raise exception 'Falta escribir el correo del administrador.'; end if;
  if exists (select 1 from public.admins) then raise exception 'Ya hay un administrador. Para sumar otro, hacelo a mano y a conciencia.'; end if;
  select id into v_id from auth.users where lower(email) = lower(trim(v_mail)) and email_confirmed_at is not null;
  if v_id is null then raise exception 'No hay un usuario confirmado con ese correo. Crealo primero en Authentication.'; end if;
  insert into public.admins (user_id) values (v_id);
  raise notice 'Listo: administrador asignado.';
end $$;
