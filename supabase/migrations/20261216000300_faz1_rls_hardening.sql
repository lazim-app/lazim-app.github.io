-- ============================================================================
-- LAZIM — FAZ 1 / MİGRASYON 003 (Sertleştirilmiş v1.13):
-- RLS Sertleştirme, PII Koruması, Onaylı Rol Yetkilendirmesi ve
-- Yetki Yükseltme (Privilege Escalation) Engelleri
--
-- Özellikler:
--   - public.users içindeki email ve phone verilerini anon ve diğer
--     kullanıcılardan gizler; herkese açık dizin public.user_profiles olur.
--   - Normal kullanıcı kendisine provider/seller/architect rolünü 'active'
--     olarak veya 'admin' rolünü hiçbir şekilde veremez (yalnızca 'pending'
--     başvuru kaydı açabilir; onay admin/service_role yetkisindedir).
--   - Teklif verme (proposals INSERT) yalnızca aktif 'provider' veya
--     'architect' (veya 'admin') rolüne sahip kullanıcılara açıktır.
--   - Tüm SECURITY DEFINER fonksiyonlar set search_path = '' kullanır ve
--     current_user yerine yalnızca current_setting('role', true) / JWT claim
--     kontrolü yapar.
--   - Tekrar çalıştırılabilir (idempotent) ve yıkıcı işlem içermez.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. PRIVATE ŞEMASI VE GÜVENLİ ROL YARDIMCILARI
-- ----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role_code = 'admin'
      and ur.status = 'active'
  );
$$;

create or replace function private.has_role(p_role text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role_code = p_role
      and ur.status = 'active'
  );
$$;

revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated, service_role;

revoke all on function private.has_role(text) from public, anon;
grant execute on function private.has_role(text) to authenticated, service_role;

-- Güvenli yetkili oturum tespiti (açıklama ve kod birebir uyumludur):
--   1) Doğrudan güvenilir DB/migrasyon oturumu:
--      - (active_role = 'none' AND session_user in ('postgres','supabase_admin','supabase_auth_admin') AND jwt_role = '')
--      - VEYA açık SET ROLE ile active_role in ('postgres','supabase_admin','supabase_auth_admin')
--   2) PostgREST service_role oturumu:
--      - HEM active_role = 'service_role' HEM jwt_role = 'service_role' (tek başına active_role yetmez).
--   3) Oturum açmış aktif admin kullanıcı:
--      - HEM active_role = 'authenticated' HEM jwt_role = 'authenticated' HEM private.is_admin() = true.
--   Normal authenticated kullanıcı hiçbir koşulda TRUE dönemez.
create or replace function private.is_privileged_session()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  active_role text := coalesce(nullif(current_setting('role', true), ''), 'none');
  jwt_role    text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  -- Dal 1: Doğrudan güvenilir DB / migrasyon oturumu
  if active_role in ('postgres', 'supabase_admin', 'supabase_auth_admin') then
    return true;
  end if;

  if active_role = 'none'
     and session_user in ('postgres', 'supabase_admin', 'supabase_auth_admin')
     and jwt_role = '' then
    return true;
  end if;

  -- Dal 2: PostgREST service_role (aktif DB rolü + JWT claim birlikte doğrulanır)
  if active_role = 'service_role' and jwt_role = 'service_role' then
    return true;
  end if;

  -- Dal 3: Oturum açmış aktif admin kullanıcı
  if active_role = 'authenticated'
     and jwt_role = 'authenticated'
     and (select private.is_admin()) then
    return true;
  end if;

  return false;
end;
$$;

revoke all on function private.is_privileged_session() from public, anon, authenticated;
grant execute on function private.is_privileged_session() to service_role;

-- Döngüsüz (recursion-free) projects <-> proposals erişim yardımcıları:
--   - Her iki fonksiyon yalnızca mevcut oturumun (select auth.uid()) kimliğini kontrol eder;
--     dışarıdan user_id parametresi ALMAZ (başka kullanıcı adına sorgulama yapılamaz).
--   - SECURITY DEFINER + set search_path = '' sayesinde projects ve proposals RLS
--     politikaları birbirini özyinelemeli (recursive) çağırmadan güvenle değerlendirilir.
create or replace function private.is_project_owner(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects pr
    where pr.id = p_project_id
      and pr.customer_id = (select auth.uid())
  );
$$;

create or replace function private.has_proposal_on_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- Yalnızca aktif süreçteki ('pending', 'accepted') teklifler proje görünürlüğü sağlar;
  -- 'rejected' veya 'withdrawn' teklif sahibi otomatik proje/CAD erişimini korumaz.
  select exists (
    select 1
    from public.proposals p
    where p.project_id = p_project_id
      and p.provider_id = (select auth.uid())
      and p.status in ('pending', 'accepted')
  );
$$;

revoke all on function private.is_project_owner(uuid) from public, anon;
grant execute on function private.is_project_owner(uuid) to authenticated, service_role;

revoke all on function private.has_proposal_on_project(uuid) from public, anon;
grant execute on function private.has_proposal_on_project(uuid) to authenticated, service_role;

-- Teklif oluşturma ön-koşulu: proje 'open' olmalı ve teklif veren proje sahibi OLMAMALI
create or replace function private.is_open_project_for_other_user(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects pr
    where pr.id = p_project_id
      and pr.status = 'open'
      and pr.customer_id <> (select auth.uid())
  );
$$;

-- Yorum ekleme ön-koşulu: yorumu yazan proje sahibi olmalı, proje 'completed' olmalı
-- ve yorumlanan sağlayıcının o projede 'accepted' teklifi bulunmalı
create or replace function private.can_review_project_provider(p_project_id uuid, p_provider_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.projects pr
    join public.proposals p
      on p.project_id = pr.id
     and p.provider_id = p_provider_id
     and p.status = 'accepted'
    where pr.id = p_project_id
      and pr.customer_id = (select auth.uid())
      and pr.status = 'completed'
      and p_provider_id <> (select auth.uid())
  );
$$;

revoke all on function private.is_open_project_for_other_user(uuid) from public, anon;
grant execute on function private.is_open_project_for_other_user(uuid) to authenticated, service_role;

revoke all on function private.can_review_project_provider(uuid, uuid) from public, anon;
grant execute on function private.can_review_project_provider(uuid, uuid) to authenticated, service_role;

-- Mesaj gönderme ön-koşulu: gönderen (auth.uid()) ve alıcı ilgili projenin gerçek katılımcıları
-- olmalıdır (proje sahibi <-> o projede pending/accepted teklifi olan hizmet veren).
create or replace function private.can_send_project_message(p_project_id uuid, p_receiver_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid         uuid := (select auth.uid());
  v_customer_id uuid;
begin
  if v_uid is null or p_project_id is null or p_receiver_id is null or v_uid = p_receiver_id then
    return false;
  end if;

  select pr.customer_id
  into v_customer_id
  from public.projects pr
  where pr.id = p_project_id;

  if v_customer_id is null then
    return false;
  end if;

  -- Durum 1: Proje sahibi -> projede aktif (pending/accepted) teklifi olan hizmet verene mesaj atar
  if v_uid = v_customer_id then
    return exists (
      select 1
      from public.proposals p
      where p.project_id = p_project_id
        and p.provider_id = p_receiver_id
        and p.status in ('pending', 'accepted')
    );
  end if;

  -- Durum 2: Projede aktif (pending/accepted) teklifi olan hizmet veren -> proje sahibine mesaj atar
  if p_receiver_id = v_customer_id then
    return exists (
      select 1
      from public.proposals p
      where p.project_id = p_project_id
        and p.provider_id = v_uid
        and p.status in ('pending', 'accepted')
    );
  end if;

  return false;
end;
$$;

revoke all on function private.can_send_project_message(uuid, uuid) from public, anon;
grant execute on function private.can_send_project_message(uuid, uuid) to authenticated, service_role;

-- Yetkili CAD/3B veri erişim RPC'si:
--   - public.projects tablosunda cad_data ve studio_3d_data sütunları anon ve authenticated için
--     doğrudan SELECT yetkisinden çıkarılmıştır.
--   - Bu fonksiyon YALNIZCA:
--     1. Yetkili oturum / aktif admin (private.is_privileged_session()),
--     2. Proje sahibi (pr.customer_id = auth.uid()),
--     3. Aktif onaylı provider/architect:
--        a) projede pending/accepted teklifi varsa, VEYA
--        b) proje 'open' durumdaysa VE bu kullanıcının projede rejected/withdrawn teklifi YOKSA
--     durumlarında cad_data ve studio_3d_data döndürür; diğer tüm erişimleri 42501 ile reddeder.
create or replace function public.get_project_cad_data(p_project_id uuid)
returns table (
  project_id     uuid,
  cad_data       jsonb,
  studio_3d_data jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_proj    record;
  v_allowed boolean := false;
begin
  if p_project_id is null then
    raise exception 'Geçersiz proje kimliği' using errcode = '22023';
  end if;

  select pr.id, pr.customer_id, pr.status, pr.cad_data, pr.studio_3d_data
  into v_proj
  from public.projects pr
  where pr.id = p_project_id;

  if not found then
    raise exception 'Proje bulunamadı veya CAD erişim yetkiniz yok' using errcode = '42501';
  end if;

  if (select private.is_privileged_session()) then
    v_allowed := true;
  elsif v_uid is not null and v_proj.customer_id = v_uid then
    v_allowed := true;
  elsif v_uid is not null
        and ((select private.has_role('provider')) or (select private.has_role('architect'))) then
    if exists (
      select 1
      from public.proposals p
      where p.project_id = p_project_id
        and p.provider_id = v_uid
        and p.status in ('pending', 'accepted')
    ) then
      v_allowed := true;
    elsif v_proj.status = 'open'
          and not exists (
            select 1
            from public.proposals p
            where p.project_id = p_project_id
              and p.provider_id = v_uid
              and p.status in ('rejected', 'withdrawn')
          ) then
      v_allowed := true;
    end if;
  end if;

  if not v_allowed then
    raise exception 'Bu projenin CAD/3B verilerine erişim yetkiniz yok' using errcode = '42501';
  end if;

  return query
  select v_proj.id, v_proj.cad_data, v_proj.studio_3d_data;
end;
$$;

revoke all on function public.get_project_cad_data(uuid) from public, anon;
grant execute on function public.get_project_cad_data(uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 1B. ATOMİK BİRİNCİL ROL GEÇİŞİ VE ADMİN ROL ONAYI (GUC'SIZ, TAKLİT EDİLEMEZ)
--     user_roles.is_primary <-> users.role <-> user_profiles.primary_role
--     Normal kullanıcıların SQL oturumunda set_config() ile taklit edebileceği
--     GUC değişkeni KULLANILMAZ. Bunun yerine yalnızca SECURITY DEFINER
--     fonksiyon sahibinin yazabildiği private.primary_role_sync_tokens tablosu
--     (authenticated/anon için sıfır yetki) txid_current() bazlı kilit sağlar.
-- ----------------------------------------------------------------------------
create table if not exists private.primary_role_sync_tokens (
  txid bigint primary key,
  user_id uuid not null,
  target_role text not null,
  created_at timestamptz not null default now()
);

revoke all on table private.primary_role_sync_tokens from public, anon, authenticated;

create or replace function public.set_primary_role(p_role_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid   := (select auth.uid());
  v_txid bigint := txid_current();
begin
  if v_uid is null then
    raise exception 'Oturum açılmadan birincil rol değiştirilemez'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.user_roles ur
    where ur.user_id = v_uid
      and ur.role_code = p_role_code
      and ur.status = 'active'
  ) then
    raise exception 'Yalnızca aktif (active) olan kendi rolünüz birincil yapılabilir: %', p_role_code
      using errcode = '42501';
  end if;

  insert into private.primary_role_sync_tokens (txid, user_id, target_role)
  values (v_txid, v_uid, p_role_code)
  on conflict (txid) do update
  set user_id = excluded.user_id, target_role = excluded.target_role, created_at = now();

  update public.user_roles
  set is_primary = false
  where user_id = v_uid
    and is_primary = true
    and role_code <> p_role_code;

  update public.user_roles
  set is_primary = true
  where user_id = v_uid
    and role_code = p_role_code;

  -- trg_users_sync_public_profile bu UPDATE ile user_profiles.primary_role alanını atomik günceller
  update public.users
  set role = p_role_code
  where id = v_uid;

  delete from private.primary_role_sync_tokens where txid = v_txid;
exception when others then
  delete from private.primary_role_sync_tokens where txid = v_txid;
  raise;
end;
$$;

revoke all on function public.set_primary_role(text) from public, anon;
grant execute on function public.set_primary_role(text) to authenticated, service_role;

create or replace function public.admin_approve_user_role(
  p_target_user_id uuid,
  p_role_code text,
  p_make_primary boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_uid uuid   := (select auth.uid());
  v_txid      bigint := txid_current();
begin
  if not (select private.is_privileged_session()) then
    raise exception 'Rol onayı yalnızca yetkili yönetici veya sunucu oturumu tarafından yapılabilir'
      using errcode = '42501';
  end if;

  if p_role_code not in ('customer', 'provider', 'seller', 'architect', 'admin') then
    raise exception 'Geçersiz rol kodu: %', p_role_code
      using errcode = '22023';
  end if;

  insert into private.primary_role_sync_tokens (txid, user_id, target_role)
  values (v_txid, p_target_user_id, p_role_code)
  on conflict (txid) do update
  set user_id = excluded.user_id, target_role = excluded.target_role, created_at = now();

  insert into public.user_roles (user_id, role_code, status, is_primary, granted_by, verified_at)
  values (p_target_user_id, p_role_code, 'active', false, v_admin_uid, now())
  on conflict (user_id, role_code) do update
  set
    status      = 'active',
    granted_by  = coalesce(excluded.granted_by, public.user_roles.granted_by),
    verified_at = now(),
    updated_at  = now();

  if p_make_primary then
    update public.user_roles
    set is_primary = false
    where user_id = p_target_user_id
      and is_primary = true
      and role_code <> p_role_code;

    update public.user_roles
    set is_primary = true
    where user_id = p_target_user_id
      and role_code = p_role_code;

    update public.users
    set
      role     = p_role_code,
      verified = case when p_role_code in ('provider', 'seller', 'architect') then true else verified end
    where id = p_target_user_id;
  elsif p_role_code in ('provider', 'seller', 'architect') then
    update public.users
    set verified = true
    where id = p_target_user_id;
  end if;

  delete from private.primary_role_sync_tokens where txid = v_txid;
exception when others then
  delete from private.primary_role_sync_tokens where txid = v_txid;
  raise;
end;
$$;

revoke all on function public.admin_approve_user_role(uuid, text, boolean) from public, anon;
grant execute on function public.admin_approve_user_role(uuid, text, boolean) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. DAR KAPSAMLI RATING GÜNCELLEME VE YETKİ YÜKSELTME ENGELLEYİCİ TETİKLEYİCİLER
-- ----------------------------------------------------------------------------
-- 001_init_schema.sql'deki refresh_provider_rating() fonksiyonunu GUC kullanmadan
-- private.rating_sync_tokens (authenticated/anon için sıfır yetki) + gerçek reviews
-- hesaplama doğrulaması ile güncelliyoruz.
create table if not exists private.rating_sync_tokens (
  txid bigint not null,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (txid, user_id)
);

revoke all on table private.rating_sync_tokens from public, anon, authenticated;

create or replace function public.refresh_provider_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_targets uuid[];
  v_target  uuid;
  v_txid    bigint := txid_current();
begin
  if tg_op = 'INSERT' then
    v_targets := array[new.provider_id];
  elsif tg_op = 'DELETE' then
    v_targets := array[old.provider_id];
  elsif tg_op = 'UPDATE' then
    if old.provider_id is distinct from new.provider_id then
      v_targets := array[old.provider_id, new.provider_id];
    else
      v_targets := array[new.provider_id];
    end if;
  end if;

  foreach v_target in array coalesce(v_targets, array[]::uuid[])
  loop
    if v_target is not null then
      insert into private.rating_sync_tokens (txid, user_id)
      values (v_txid, v_target)
      on conflict (txid, user_id) do nothing;

      update public.users u
      set
        rating_avg = coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r where r.provider_id = v_target), 0),
        review_count = (select count(*) from public.reviews r where r.provider_id = v_target)
      where u.id = v_target;

      delete from private.rating_sync_tokens where txid = v_txid and user_id = v_target;
    end if;
  end loop;

  return null;
exception when others then
  delete from private.rating_sync_tokens where txid = v_txid;
  raise;
end;
$$;

revoke all on function public.refresh_provider_rating() from public, anon, authenticated;

-- Trigger varlığını ve olaylarını (INSERT / UPDATE / DELETE) açıkça garanti et
drop trigger if exists trg_reviews_rating on public.reviews;
create trigger trg_reviews_rating
after insert or update or delete on public.reviews
for each row execute function public.refresh_provider_rating();

create or replace function public.protect_users_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected_avg   numeric(3,2);
  expected_count integer;
begin
  -- Yalnızca doğrulanmış postgres/migrasyon, service_role veya aktif admin tam yetkili
  if (select private.is_privileged_session()) then
    return new;
  end if;

  -- verified ve role hiçbir iç tetikleyiciyle (rating sync dahil) atlanamaz
  if new.verified is distinct from old.verified then
    raise exception 'verified alanı yalnızca yönetici tarafından değiştirilebilir'
      using errcode = '42501';
  end if;

  if new.role is distinct from old.role then
    if new.role = 'admin' or old.role = 'admin' then
      raise exception 'admin rolü normal kullanıcı tarafından değiştirilemez'
        using errcode = '42501';
    end if;

    -- Normal kullanıcı users.role alanını doğrudan değiştiremez; yalnızca
    -- private.primary_role_sync_tokens (public.set_primary_role() tarafından txid_current()
    -- ile yazılan ve istemcinin erişemediği kilit) varken güncellenebilir.
    if not exists (
      select 1
      from private.primary_role_sync_tokens t
      where t.txid = txid_current()
        and t.user_id = old.id
        and t.target_role = new.role
    ) then
      raise exception 'users.role doğrudan değiştirilemez; aktif rol geçişi için public.set_primary_role() kullanılmalıdır'
        using errcode = '42501';
    end if;

    if not exists (
      select 1
      from public.user_roles ur
      where ur.user_id = old.id
        and ur.role_code = new.role
        and ur.status = 'active'
        and ur.is_primary = true
    ) then
      raise exception 'Onaylı ve birincil olmayan role geçiş yapılamaz: %', new.role
        using errcode = '42501';
    end if;
  end if;

  -- rating_avg ve review_count yalnızca refresh_provider_rating() içinden
  -- (private.rating_sync_tokens kilidi + pg_trigger_depth() >= 2 + public.reviews gerçek hesabı)
  -- güncellenebilir; hiçbir GUC taklidiyle aşılamaz.
  if new.rating_avg is distinct from old.rating_avg
     or new.review_count is distinct from old.review_count then
    if pg_trigger_depth() < 2
       or not exists (
         select 1
         from private.rating_sync_tokens rt
         where rt.txid = txid_current()
           and rt.user_id = old.id
       ) then
      raise exception 'rating_avg ve review_count alanları doğrudan değiştirilemez'
        using errcode = '42501';
    end if;

    select
      coalesce(round(avg(r.rating)::numeric, 2), 0)::numeric(3,2),
      count(*)::integer
    into expected_avg, expected_count
    from public.reviews r
    where r.provider_id = old.id;

    if new.rating_avg is distinct from expected_avg
       or new.review_count is distinct from expected_count then
      raise exception 'rating_avg ve review_count değerleri reviews tablosuyla tutarlı değil'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.protect_users_sensitive_columns() from public, anon, authenticated;

drop trigger if exists trg_users_protect_sensitive_cols on public.users;
create trigger trg_users_protect_sensitive_cols
before update on public.users
for each row execute function public.protect_users_sensitive_columns();

create or replace function public.protect_user_roles_mutations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  touched_role text;
  j_old        jsonb;
  j_new        jsonb;
begin
  if (select private.is_privileged_session()) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  touched_role := case when tg_op = 'DELETE' then old.role_code else new.role_code end;

  -- Admin rolüne hiçbir normal kullanıcı dokunamaz
  if touched_role = 'admin' or (tg_op = 'UPDATE' and old.role_code = 'admin') then
    raise exception 'admin rolü yalnızca yönetici tarafından yönetilebilir'
      using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    -- Normal kullanıcı provider/seller/architect rolünü doğrudan 'active' yapamaz; sadece 'pending' başvurusu açabilir
    if new.role_code in ('provider', 'seller', 'architect') and (new.status <> 'pending' or new.is_primary = true) then
      raise exception 'Doğrulama gerektiren roller (provider/seller/architect) yalnızca pending ve is_primary=false başvuru olarak açılabilir'
        using errcode = '42501';
    end if;
    if new.verified_at is not null or new.granted_by is not null then
      raise exception 'Onay alanları normal kullanıcı tarafından doldurulamaz'
        using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    -- Gerçek tam sütun allowlist: normal kullanıcı user_roles üzerinde YALNIZCA
    -- public.set_primary_role() (private.primary_role_sync_tokens kilidi) aracılığıyla
    -- is_primary ve updated_at sütunlarını güncelleyebilir; diğer TÜM sütunlar (created_at,
    -- status, role_code, user_id, granted_by, verified_at ve ileride eklenecekler) reddedilir.
    j_old := to_jsonb(old);
    j_new := to_jsonb(new);

    if (j_new - array['is_primary', 'updated_at']) is distinct from (j_old - array['is_primary', 'updated_at']) then
      raise exception 'user_roles sütunları normal kullanıcı tarafından değiştirilemez'
        using errcode = '42501';
    end if;

    if new.is_primary is distinct from old.is_primary then
      if not exists (
        select 1
        from private.primary_role_sync_tokens t
        where t.txid = txid_current()
          and t.user_id = old.user_id
          and (
            (new.is_primary = true and new.role_code = t.target_role)
            or (new.is_primary = false and new.role_code <> t.target_role)
          )
      ) then
        raise exception 'is_primary doğrudan değiştirilemez; aktif rol geçişi için public.set_primary_role() kullanılmalıdır'
          using errcode = '42501';
      end if;
      if new.is_primary = true and old.status <> 'active' then
        raise exception 'Onaylanmamış (active olmayan) rol birincil yapılamaz'
          using errcode = '42501';
      end if;
    end if;
  elsif tg_op = 'DELETE' then
    -- Normal kullanıcı aktif veya birincil rolünü SİLEMEZ; yalnızca kendi bekleyen (pending) başvurusunu geri çekebilir
    if old.status <> 'pending' or old.is_primary = true then
      raise exception 'Aktif veya birincil roller normal kullanıcı tarafından silinemez; yalnızca bekleyen (pending) başvuru silinebilir'
        using errcode = '42501';
    end if;
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function public.protect_user_roles_mutations() from public, anon, authenticated;

drop trigger if exists trg_user_roles_protect_admin on public.user_roles;
drop trigger if exists trg_user_roles_protect_mutations on public.user_roles;
create trigger trg_user_roles_protect_mutations
before insert or update or delete on public.user_roles
for each row execute function public.protect_user_roles_mutations();

create or replace function public.protect_proposal_party_updates()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller      uuid := (select auth.uid());
  is_provider boolean;
  is_owner    boolean;
  j_old       jsonb := to_jsonb(old);
  j_new       jsonb := to_jsonb(new);
begin
  if (select private.is_privileged_session()) then
    return new;
  end if;

  is_provider := (caller is not null and caller = old.provider_id);

  select exists (
    select 1 from public.projects pr
    where pr.id = old.project_id and pr.customer_id = caller
  ) into is_owner;

  -- Açık reddetme (default-deny #1): ne teklif sahibi ne de proje müşterisi ise REDDET
  if not is_provider and not is_owner then
    raise exception 'Bu teklif üzerinde değişiklik yapma yetkiniz yok'
      using errcode = '42501';
  end if;

  -- Rol 1: Self-dealing (proje sahibi = teklif sahibi)
  -- Gerçek tam sütun allowlist: YALNIZCA status ('pending' -> 'withdrawn') ve updated_at
  -- Tabloya ileride eklenecek yeni sütunlar dahil diğer TÜM sütunlar default-deny reddedilir.
  if is_provider and is_owner then
    if (j_new - array['status', 'updated_at']) is distinct from (j_old - array['status', 'updated_at'])
       or old.status <> 'pending'
       or new.status <> 'withdrawn' then
      raise exception 'Proje sahibi kendi teklifini yalnızca geri çekebilir (withdrawn); başka hiçbir sütunu değiştiremez'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- Rol 2: Hizmet veren (teklif sahibi, proje sahibi değil)
  -- Gerçek tam sütun allowlist: YALNIZCA old.status = 'pending' iken
  --   price, duration_days, note, status ('pending' | 'withdrawn'), updated_at
  if is_provider and not is_owner then
    if (j_new - array['price', 'duration_days', 'note', 'status', 'updated_at'])
       is distinct from (j_old - array['price', 'duration_days', 'note', 'status', 'updated_at']) then
      raise exception 'Hizmet veren teklifin yalnızca price, duration_days, note ve status sütunlarını güncelleyebilir'
        using errcode = '42501';
    end if;
    if old.status <> 'pending' then
      raise exception 'Yalnızca bekleyen (pending) teklifler hizmet veren tarafından güncellenebilir'
        using errcode = '42501';
    end if;
    if new.status not in ('pending', 'withdrawn') then
      raise exception 'Hizmet veren teklif durumunu yalnızca pending veya withdrawn yapabilir'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- Rol 3: Proje sahibi (müşteri, teklif sahibi değil)
  -- Gerçek tam sütun allowlist: YALNIZCA old.status = 'pending' iken
  --   status ('accepted' | 'rejected') ve updated_at
  if is_owner and not is_provider then
    if (j_new - array['status', 'updated_at']) is distinct from (j_old - array['status', 'updated_at']) then
      raise exception 'Müşteri teklifin yalnızca status sütununu güncelleyebilir; diğer tüm sütunlar korumalıdır'
        using errcode = '42501';
    end if;
    if old.status <> 'pending' or new.status not in ('accepted', 'rejected') then
      raise exception 'Müşteri yalnızca bekleyen (pending) teklifi kabul (accepted) veya red (rejected) edebilir'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- Son emniyet (default-deny): tanımlanmamış herhangi bir dalı reddet
  raise exception 'Yetkisiz teklif güncelleme girişimi'
    using errcode = '42501';
end;
$$;

revoke all on function public.protect_proposal_party_updates() from public, anon, authenticated;

drop trigger if exists trg_proposals_protect_party_updates on public.proposals;
create trigger trg_proposals_protect_party_updates
before update on public.proposals
for each row execute function public.protect_proposal_party_updates();

-- Mesaj güncelleme koruması (dinamik tam sütun allowlist):
--   - Normal authenticated kullanıcı (mesaj alıcısı) YALNIZCA read_at alanını güncelleyebilir.
--   - id, project_id, sender_id, receiver_id, body, created_at ve ileride eklenecek tüm
--     sütunlar değiştirilemez (42501).
--   - Admin / service_role / postgres kontrollü olarak private.is_privileged_session() ile geçebilir.
create or replace function public.protect_messages_mutations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  j_old jsonb;
  j_new jsonb;
begin
  if (select private.is_privileged_session()) then
    return new;
  end if;

  if v_uid is null or v_uid is distinct from old.receiver_id then
    raise exception 'Yalnızca mesaj alıcısı okundu bilgisini güncelleyebilir'
      using errcode = '42501';
  end if;

  j_old := to_jsonb(old);
  j_new := to_jsonb(new);

  if (j_new - array['read_at']) is distinct from (j_old - array['read_at']) then
    raise exception 'Mesajlarda yalnızca read_at alanı güncellenebilir; içerik ve taraflar değiştirilemez'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_messages_mutations() from public, anon, authenticated;

drop trigger if exists trg_messages_protect_mutations on public.messages;
create trigger trg_messages_protect_mutations
before update on public.messages
for each row execute function public.protect_messages_mutations();

-- ----------------------------------------------------------------------------
-- 3. DATA API GRANT DÜZENLEMELERİ (EN AZ YETKİ PRENSİBİ + CAD SÜTUN İZOLASYONU)
-- ----------------------------------------------------------------------------
revoke select, insert, update, delete on public.users from anon;
grant select, insert, update on public.users to authenticated;
revoke delete on public.users from authenticated;

grant select on public.roles to anon, authenticated;
revoke insert, update, delete on public.roles from anon, authenticated;

revoke all on public.user_roles from anon;
grant select, insert, update, delete on public.user_roles to authenticated;

grant select on public.user_profiles to anon, authenticated;
revoke insert, update, delete on public.user_profiles from anon, authenticated;

revoke all on public.user_studio_projects from anon;
grant select, insert, update, delete on public.user_studio_projects to authenticated;

-- public.projects: SÜTUN DÜZEYİNDE CAD/3B İZOLASYONU (RLS tek başına sütun gizlemez!)
--   - anon ve authenticated rollerinden tablo düzeyinde SELECT alınır; YALNIZCA 16 güvenli
--     listeleme sütununda SELECT verilir (cad_data ve studio_3d_data DOĞRUDAN OKUNAMAZ).
--   - Yetkili CAD/3B erişimi yalnızca public.get_project_cad_data(project_id) RPC'si ile sağlanır.
revoke select, insert, update, delete on table public.projects from anon;
revoke select on table public.projects from authenticated;
grant select (
  id, customer_id, title, description, category, city, district, room_type,
  service_mode, area_m2, budget_min, budget_max, ral_code, status,
  created_at, updated_at
) on table public.projects to anon, authenticated;
grant insert, update, delete on table public.projects to authenticated;

-- Herkese açık açık-proje listeleme görünümü (CAD/3B sütunları kesinlikle hariç, security_invoker=true)
create or replace view public.public_open_projects
with (security_invoker = true) as
select
  id,
  customer_id,
  title,
  description,
  category,
  city,
  district,
  room_type,
  service_mode,
  area_m2,
  budget_min,
  budget_max,
  ral_code,
  status,
  created_at,
  updated_at
from public.projects
where status = 'open';

grant select on public.public_open_projects to anon, authenticated, service_role;
revoke insert, update, delete on public.public_open_projects from anon, authenticated;

-- public.proposals: 001'den gelen gereksiz DELETE yetkisini authenticated'tan al
revoke delete on public.proposals from authenticated;

-- public.messages: 001'den gelen gereksiz DELETE yetkisini authenticated'tan al
revoke delete on public.messages from authenticated;

-- public.reviews: 001'den gelen gereksiz UPDATE/DELETE yetkisini authenticated'tan al (moderasyon sadece admin/service_role)
revoke update, delete on public.reviews from authenticated;
grant select, insert on public.reviews to authenticated;

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) POLİTİKALARI
-- ----------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.roles enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_profiles enable row level security;
alter table public.user_studio_projects enable row level security;
alter table public.projects enable row level security;
alter table public.proposals enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;

-- === USERS (PII korumalı: sadece kendi satırı veya admin) ===
drop policy if exists "users_select_all" on public.users;
drop policy if exists "users_select_self_or_admin" on public.users;
create policy "users_select_self_or_admin" on public.users
  for select to authenticated
  using ((select auth.uid()) = id or (select private.is_admin()));

drop policy if exists "users_insert_self" on public.users;
create policy "users_insert_self" on public.users
  for insert to authenticated
  with check (
    (select auth.uid()) = id
    and role = 'customer'
    and verified = false
    and rating_avg = 0
    and review_count = 0
  );

drop policy if exists "users_update_self" on public.users;
drop policy if exists "users_update_self_or_admin" on public.users;
create policy "users_update_self_or_admin" on public.users
  for update to authenticated
  using ((select auth.uid()) = id or (select private.is_admin()))
  with check ((select auth.uid()) = id or (select private.is_admin()));

-- === ROLES (Salt-okunur rol sözlüğü) ===
drop policy if exists "roles_select_all" on public.roles;
create policy "roles_select_all" on public.roles
  for select to anon, authenticated
  using (true);

-- === USER_ROLES (Çoklu rol + KYC onay koruması) ===
drop policy if exists "user_roles_select_self_or_admin" on public.user_roles;
create policy "user_roles_select_self_or_admin" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "user_roles_insert_self_non_admin" on public.user_roles;
drop policy if exists "user_roles_insert_self_customer_or_pending" on public.user_roles;
create policy "user_roles_insert_self_customer_or_pending" on public.user_roles
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and granted_by is null
    and verified_at is null
    and (
      (role_code = 'customer' and status = 'active')
      or (role_code in ('provider', 'seller', 'architect') and status = 'pending' and is_primary = false)
    )
  );

drop policy if exists "user_roles_insert_admin" on public.user_roles;
create policy "user_roles_insert_admin" on public.user_roles
  for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "user_roles_update_self_non_admin" on public.user_roles;
create policy "user_roles_update_self_non_admin" on public.user_roles
  for update to authenticated
  using (user_id = (select auth.uid()) and role_code <> 'admin')
  with check (user_id = (select auth.uid()) and role_code <> 'admin');

drop policy if exists "user_roles_update_admin" on public.user_roles;
create policy "user_roles_update_admin" on public.user_roles
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "user_roles_delete_self_non_admin" on public.user_roles;
drop policy if exists "user_roles_delete_self_pending_only" on public.user_roles;
create policy "user_roles_delete_self_pending_only" on public.user_roles
  for delete to authenticated
  using (
    user_id = (select auth.uid())
    and role_code <> 'admin'
    and status = 'pending'
    and is_primary = false
  );

drop policy if exists "user_roles_delete_admin" on public.user_roles;
create policy "user_roles_delete_admin" on public.user_roles
  for delete to authenticated
  using ((select private.is_admin()));

-- === USER_PROFILES (PII içermeyen herkese açık profil) ===
drop policy if exists "user_profiles_select_public" on public.user_profiles;
create policy "user_profiles_select_public" on public.user_profiles
  for select to anon, authenticated
  using (true);

-- === USER_STUDIO_PROJECTS (Sadece proje sahibi veya admin okur; sadece sahibi yazar) ===
drop policy if exists "user_studio_projects_select_owner" on public.user_studio_projects;
create policy "user_studio_projects_select_owner" on public.user_studio_projects
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "user_studio_projects_insert_owner" on public.user_studio_projects;
create policy "user_studio_projects_insert_owner" on public.user_studio_projects
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "user_studio_projects_update_owner" on public.user_studio_projects;
create policy "user_studio_projects_update_owner" on public.user_studio_projects
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "user_studio_projects_delete_owner" on public.user_studio_projects;
create policy "user_studio_projects_delete_owner" on public.user_studio_projects
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- === PROJECTS (Döngüsüz RLS: anon private.* çağırmaz, authenticated private.has_proposal_on_project kullanır) ===
drop policy if exists "projects_select_public" on public.projects;
drop policy if exists "projects_select_anon" on public.projects;
drop policy if exists "projects_select_authenticated" on public.projects;

create policy "projects_select_anon" on public.projects
  for select to anon
  using (status = 'open');

create policy "projects_select_authenticated" on public.projects
  for select to authenticated
  using (
    status = 'open'
    or customer_id = (select auth.uid())
    or (select private.has_proposal_on_project(projects.id))
    or (select private.is_admin())
  );

-- === PROPOSALS (Döngüsüz RLS: private.is_project_owner kullanır + onaylı provider/architect yetkisi) ===
drop policy if exists "proposals_select_parties" on public.proposals;
create policy "proposals_select_parties" on public.proposals
  for select to authenticated
  using (
    provider_id = (select auth.uid())
    or (select private.is_project_owner(proposals.project_id))
    or (select private.is_admin())
  );

drop policy if exists "proposals_insert_provider" on public.proposals;
create policy "proposals_insert_provider" on public.proposals
  for insert to authenticated
  with check (
    (select auth.uid()) = provider_id
    and status = 'pending'
    and (select private.is_open_project_for_other_user(proposals.project_id))
    and (
      (select private.has_role('provider'))
      or (select private.has_role('architect'))
      or (select private.is_admin())
    )
  );

drop policy if exists "proposals_update_parties" on public.proposals;
create policy "proposals_update_parties" on public.proposals
  for update to authenticated
  using (
    provider_id = (select auth.uid())
    or (select private.is_project_owner(proposals.project_id))
    or (select private.is_admin())
  )
  with check (
    provider_id = (select auth.uid())
    or (select private.is_project_owner(proposals.project_id))
    or (select private.is_admin())
  );

-- === MESSAGES (Katılımcı doğrulamalı INSERT + yalnızca read_at UPDATE + admin denetimi) ===
drop policy if exists "messages_select_parties" on public.messages;
create policy "messages_select_parties" on public.messages
  for select to authenticated
  using (
    sender_id = (select auth.uid())
    or receiver_id = (select auth.uid())
    or (select private.is_admin())
  );

drop policy if exists "messages_insert_sender" on public.messages;
create policy "messages_insert_sender" on public.messages
  for insert to authenticated
  with check (
    (select auth.uid()) = sender_id
    and (select private.can_send_project_message(messages.project_id, messages.receiver_id))
  );

drop policy if exists "messages_update_read" on public.messages;
create policy "messages_update_read" on public.messages
  for update to authenticated
  using (
    receiver_id = (select auth.uid())
    or (select private.is_admin())
  )
  with check (
    receiver_id = (select auth.uid())
    or (select private.is_admin())
  );

-- === REVIEWS (001 politikalarını sertleştir: kendi kendine yorum engeli + döngüsüz is_project_owner) ===
drop policy if exists "reviews_select_all" on public.reviews;
create policy "reviews_select_all" on public.reviews
  for select to anon, authenticated
  using (true);

drop policy if exists "reviews_insert_customer" on public.reviews;
create policy "reviews_insert_customer" on public.reviews
  for insert to authenticated
  with check (
    (select auth.uid()) = reviewer_id
    and (select private.can_review_project_provider(reviews.project_id, reviews.provider_id))
  );
