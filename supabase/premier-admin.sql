-- 1) Supabase > Authentication > Users > Add user (email + mot de passe, cocher "Auto Confirm User")
-- 2) Remplace l'email ci-dessous par le même, puis Run.
insert into public.staff (user_id, role)
select id, 'admin' from auth.users where email = 'EMAIL_DU_PATRON@exemple.com'
on conflict (user_id) do update set role = 'admin';
