-- ============================================================================
-- LAZIM: Kullanıcı Adı + E-posta ile Giriş & Kayıt Desteği
-- ============================================================================

alter table public.users
  add column if not exists username text;

create unique index if not exists idx_users_username_lower
  on public.users (lower(username))
  where username is not null and btrim(username) <> '';

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
begin
  v_username := nullif(lower(btrim(regexp_replace(coalesce(new.raw_user_meta_data->>'username', ''), '^@+', ''))), '');

  insert into public.users (id, email, username, full_name, role, city, trade)
  values (
    new.id,
    coalesce(new.email, ''),
    v_username,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'Kullanıcı'), '@', 1)),
    case when new.raw_user_meta_data->>'role' in ('customer', 'provider')
      then new.raw_user_meta_data->>'role' else 'customer' end,
    coalesce(new.raw_user_meta_data->>'city', 'İstanbul'),
    coalesce(new.raw_user_meta_data->>'trade', '')
  )
  on conflict (id) do update
    set username = coalesce(public.users.username, excluded.username);

  return new;
end;
$$;

create or replace function public.is_username_available(p_username text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text;
begin
  v_clean := lower(btrim(regexp_replace(coalesce(p_username, ''), '^@+', '')));
  if v_clean = '' or v_clean !~ '^[a-z0-9][a-z0-9._-]{2,23}$' then
    return false;
  end if;
  return not exists (
    select 1 from public.users where lower(username) = v_clean
  );
end;
$$;

create or replace function public.resolve_login_email(p_identifier text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text;
  v_email text;
begin
  v_clean := lower(btrim(coalesce(p_identifier, '')));
  if v_clean = '' then
    return null;
  end if;

  if position('@' in v_clean) > 1 then
    return v_clean;
  end if;

  v_clean := regexp_replace(v_clean, '^@+', '');
  if v_clean = '' then
    return null;
  end if;

  select u.email into v_email
  from public.users u
  where lower(u.username) = v_clean
  limit 1;

  return v_email;
end;
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

revoke all on function public.resolve_login_email(text) from public;
grant execute on function public.resolve_login_email(text) to anon, authenticated;
