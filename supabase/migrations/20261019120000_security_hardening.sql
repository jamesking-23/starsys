-- Security hardening, from the 2026-10 audit. Every item below was reproduced as a real attack against a copy of
-- this schema first (the attacker's own session, row-level security on) and re-run afterwards.
--
--  1. A SUSPENDED or DEACTIVATED admin kept every admin power. Privileged roles now only count while status = 'active'.
--  2. Admin "scope" was not enforced on management actions: a scoped admin could give anyone access to any district,
--     create/rename/delete districts and edit offering types. Now: district structure and offering types need a
--     system-wide admin; church changes and access grants must stay inside the admin's own districts.
--  3. "Who saved this" and the audit trail could be forged by any data-entry user (any name, any date, any role). The
--     database now stamps the real author (their profile name/role) and the real time on every entry and audit row.
--  4. Un-approved sign-ups could read the whole list of districts and churches. Reference data is for active users only.
--  5. Users could change the e-mail address admins see on their profile; the profile guard now locks it.
--  6. Offering keys and profile photos are validated (they end up in page markup).

-- ---------- 1. privileged roles only count while the account is active ----------
create or replace function public.is_admin_or_super()
 returns boolean language sql stable security definer set search_path to 'public' as $function$
  select coalesce((select role in ('admin','super_admin') and status = 'active' from public.profiles where id = auth.uid()), false);
$function$;

create or replace function public.is_super_admin()
 returns boolean language sql stable security definer set search_path to 'public' as $function$
  select coalesce((select role = 'super_admin' and status = 'active' from public.profiles where id = auth.uid()), false);
$function$;

create or replace function public.can_manage_user(p_target uuid)
 returns boolean language plpgsql stable security definer set search_path to 'public' as $function$
declare v_caller_role text; v_caller_status text; v_target_role text;
begin
  select role, status into v_caller_role, v_caller_status from public.profiles where id = auth.uid();
  if v_caller_status is distinct from 'active' then return false; end if;
  select role into v_target_role from public.profiles where id = p_target;
  if v_caller_role = 'super_admin' and coalesce(v_target_role,'') <> 'super_admin' then return true; end if;
  if v_caller_role = 'admin' and v_target_role = 'audit_user' then return true; end if;
  return false;
end;
$function$;

-- ---------- 2. helpers + scope enforcement ----------
create or replace function public.is_active_user()
 returns boolean language sql stable security definer set search_path to 'public' as $function$
  select coalesce((select status = 'active' from public.profiles where id = auth.uid()), false);
$function$;

create or replace function public.is_system_wide_admin()
 returns boolean language sql stable security definer set search_path to 'public' as $function$
  select coalesce((
    select p.status = 'active' and (p.role = 'super_admin' or (p.role = 'admin' and exists (select 1 from public.admin_scope s where s.admin_id = p.id and s.system_wide)))
    from public.profiles p where p.id = auth.uid()), false);
$function$;

revoke execute on function public.is_active_user(), public.is_system_wide_admin() from public, anon;
grant  execute on function public.is_active_user(), public.is_system_wide_admin() to authenticated, service_role;

create or replace function public.set_user_districts(p_user_id uuid, p_districts text[])
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_name text; v_role text; v_all boolean;
begin
  if not public.can_manage_user(p_user_id) then raise exception 'Not authorized to modify this user.'; end if;
  v_all := public.is_system_wide_admin();
  if not v_all and exists (select 1 from unnest(coalesce(p_districts, '{}'::text[])) d where not public.user_has_district_access(d)) then
    raise exception 'You can only grant access to districts within your own scope.';
  end if;
  if v_all then
    delete from public.user_district_access where user_id = p_user_id;
  else   -- a scoped admin may only change the part of someone's access that lies inside their own scope
    delete from public.user_district_access where user_id = p_user_id and public.user_has_district_access(district);
  end if;
  if p_districts is not null and array_length(p_districts,1) > 0 then
    insert into public.user_district_access(user_id, district)
    select p_user_id, d from unnest(p_districts) as d on conflict (user_id, district) do nothing;
  end if;
  select full_name, role into v_name, v_role from public.profiles where id = auth.uid();
  insert into public.audit_log (actor_name, actor_role, action, target_type, target_id, details)
  values (v_name, v_role, 'set_user_districts', 'user', p_user_id::text, jsonb_build_object('districts', p_districts));
end;
$function$;

create or replace function public.add_district(p_name text)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_name text; v_role text;
begin
  if not public.is_system_wide_admin() then raise exception 'Only a system-wide administrator can add districts.'; end if;
  insert into public.districts(name) values (p_name);
  select full_name, role into v_name, v_role from public.profiles where id = auth.uid();
  insert into public.audit_log (actor_name, actor_role, action, target_type, target_id, details)
  values (v_name, v_role, 'add_district', 'district', p_name, '{}'::jsonb);
end;
$function$;

create or replace function public.rename_district(p_old_name text, p_new_name text)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_name text; v_role text;
begin
  if not public.is_system_wide_admin() then raise exception 'Only a system-wide administrator can rename districts.'; end if;
  update public.districts set name = p_new_name where name = p_old_name;
  update public.user_district_access set district = p_new_name where district = p_old_name;
  update public.admin_scope set district = p_new_name where district = p_old_name;
  update public.entries set district = p_new_name where district = p_old_name;
  update public.audit set district = p_new_name where district = p_old_name;
  select full_name, role into v_name, v_role from public.profiles where id = auth.uid();
  insert into public.audit_log (actor_name, actor_role, action, target_type, target_id, details)
  values (v_name, v_role, 'rename_district', 'district', p_new_name, jsonb_build_object('old_name', p_old_name));
end;
$function$;

create or replace function public.remove_district(p_name text)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_name text; v_role text; v_count int;
begin
  if not public.is_system_wide_admin() then raise exception 'Only a system-wide administrator can remove districts.'; end if;
  select count(*) into v_count from public.entries where district = p_name;
  if v_count > 0 then raise exception 'Cannot remove a district with existing financial records.'; end if;
  delete from public.user_district_access where district = p_name;
  delete from public.admin_scope where district = p_name;
  delete from public.districts where name = p_name;
  select full_name, role into v_name, v_role from public.profiles where id = auth.uid();
  insert into public.audit_log (actor_name, actor_role, action, target_type, target_id, details)
  values (v_name, v_role, 'remove_district', 'district', p_name, '{}'::jsonb);
end;
$function$;

create or replace function public.add_church(p_district text, p_name text)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_did uuid; v_name text; v_role text;
begin
  if not (public.is_admin_or_super() and public.user_has_district_access(p_district)) then raise exception 'Not authorized for this district.'; end if;
  select id into v_did from public.districts where name = p_district;
  if v_did is null then raise exception 'District not found.'; end if;
  insert into public.churches(district_id, name) values (v_did, p_name);
  select full_name, role into v_name, v_role from public.profiles where id = auth.uid();
  insert into public.audit_log (actor_name, actor_role, action, target_type, target_id, details)
  values (v_name, v_role, 'add_church', 'church', p_name, jsonb_build_object('district', p_district));
end;
$function$;

create or replace function public.rename_church(p_district text, p_old_name text, p_new_name text)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_did uuid; v_name text; v_role text;
begin
  if not (public.is_admin_or_super() and public.user_has_district_access(p_district)) then raise exception 'Not authorized for this district.'; end if;
  select id into v_did from public.districts where name = p_district;
  if v_did is null then raise exception 'District not found.'; end if;
  update public.churches set name = p_new_name where district_id = v_did and name = p_old_name;
  update public.entries set church = p_new_name where district = p_district and church = p_old_name;
  update public.audit set church = p_new_name where district = p_district and church = p_old_name;
  select full_name, role into v_name, v_role from public.profiles where id = auth.uid();
  insert into public.audit_log (actor_name, actor_role, action, target_type, target_id, details)
  values (v_name, v_role, 'rename_church', 'church', p_new_name, jsonb_build_object('district', p_district, 'old_name', p_old_name));
end;
$function$;

create or replace function public.remove_church(p_district text, p_name text)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare v_did uuid; v_name text; v_role text; v_count int;
begin
  if not (public.is_admin_or_super() and public.user_has_district_access(p_district)) then raise exception 'Not authorized for this district.'; end if;
  select id into v_did from public.districts where name = p_district;
  if v_did is null then raise exception 'District not found.'; end if;
  select count(*) into v_count from public.entries where district = p_district and church = p_name;
  if v_count > 0 then raise exception 'Cannot remove a church with existing financial records.'; end if;
  delete from public.churches where district_id = v_did and name = p_name;
  select full_name, role into v_name, v_role from public.profiles where id = auth.uid();
  insert into public.audit_log (actor_name, actor_role, action, target_type, target_id, details)
  values (v_name, v_role, 'remove_church', 'church', p_name, jsonb_build_object('district', p_district));
end;
$function$;

-- ---------- 3. the database stamps who saved what, and when ----------
-- Signed-in users cannot choose these values. Imports/maintenance run without a signed-in user (auth.uid() is null)
-- and keep whatever they supply.
create or replace function public.stamp_entry_author()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare v_name text;
begin
  if auth.uid() is null then return new; end if;
  select full_name into v_name from public.profiles where id = auth.uid();
  new.editedby := coalesce(nullif(trim(v_name), ''), 'Unknown');
  new.editedat := now();
  return new;
end;
$function$;
drop trigger if exists trg_stamp_entry_author on public.entries;
create trigger trg_stamp_entry_author before insert or update on public.entries for each row execute function public.stamp_entry_author();

create or replace function public.stamp_audit_author()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare v_name text; v_role text;
begin
  if auth.uid() is null then return new; end if;
  select full_name, role into v_name, v_role from public.profiles where id = auth.uid();
  new.name := coalesce(nullif(trim(v_name), ''), 'Unknown');
  new.role := v_role;
  new.ts := now();
  return new;
end;
$function$;
drop trigger if exists trg_stamp_audit_author on public.audit;
create trigger trg_stamp_audit_author before insert on public.audit for each row execute function public.stamp_audit_author();

revoke execute on function public.stamp_entry_author(), public.stamp_audit_author(), public.profiles_protect_privileged_fields() from public, anon, authenticated;

-- ---------- 5. the profile guard also locks the e-mail address ----------
create or replace function public.profiles_protect_privileged_fields()
 returns trigger language plpgsql set search_path to 'public' as $function$
begin
  if coalesce(current_setting('app.bypass_profile_guard', true), '') <> 'on' then
    new.role := old.role;
    new.status := old.status;
    new.last_login := old.last_login;
    new.email := old.email;
  end if;
  return new;
end;
$function$;

-- ---------- 4. reference data is for active users only (and only system-wide admins edit offering types) ----------
drop policy if exists districts_select on public.districts;
create policy districts_select on public.districts as permissive for select to authenticated using ((select public.is_active_user()));
drop policy if exists churches_select on public.churches;
create policy churches_select on public.churches as permissive for select to authenticated using ((select public.is_active_user()));

drop policy if exists offering_types_select on public.offering_types;
drop policy if exists offering_types_write on public.offering_types;
create policy offering_types_select on public.offering_types as permissive for select to authenticated using ((select public.is_active_user()));
create policy offering_types_insert on public.offering_types as permissive for insert to authenticated with check ((select public.is_system_wide_admin()));
create policy offering_types_update on public.offering_types as permissive for update to authenticated using ((select public.is_system_wide_admin())) with check ((select public.is_system_wide_admin()));
create policy offering_types_delete on public.offering_types as permissive for delete to authenticated using ((select public.is_system_wide_admin()));

-- ---------- 6. values that end up in page markup are validated ----------
alter table public.offering_types drop constraint if exists offering_types_key_format;
alter table public.offering_types add constraint offering_types_key_format check (key ~ '^[A-Za-z][A-Za-z0-9_]{0,40}$');
alter table public.profiles drop constraint if exists profiles_avatar_url_format;
alter table public.profiles add constraint profiles_avatar_url_format check (avatar_url is null or avatar_url ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$');
