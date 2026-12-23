-- ============================================================================
-- LAZIM — FAZ 1 / MİGRASYON 002 (Sertleştirilmiş v1.13):
-- Çoklu Rol (RBAC + Onay Durumu), PII-siz Public Profiller,
-- Kullanıcı Bazlı 3B/CAD Stüdyo Projeleri ve CAD / CAD Dışı area_m2 Uyumu
--
-- Özellikler:
--   - Geriye dönük %100 uyumlu (mevcut 5 tablo ve veriler korunur).
--   - Tekrar çalıştırılabilir (idempotent).
--   - Yıkıcı işlem (DROP TABLE / TRUNCATE / DELETE) içermez.
--   - Tüm SECURITY DEFINER fonksiyonlar set search_path = '' ile çalışır.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ROLES (Sabit Platform Rol Sözlüğü)
--    Desteklenen roller: customer, provider, seller, architect, admin
--    requires_verification: true olan roller admin/KYC onayı olmadan
--    'active' olamaz (yalnızca 'pending' başvuru olarak açılabilir).
-- ----------------------------------------------------------------------------
create table if not exists public.roles (
  code text primary key,
  label_tr text not null,
  description text not null default '',
  is_privileged boolean not null default false,
  requires_verification boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.roles
  add column if not exists requires_verification boolean not null default false;

insert into public.roles (code, label_tr, description, is_privileged, requires_verification)
values
  ('customer',  'Müşteri',             'Hizmet talep eden ve marketten ürün sipariş veren kullanıcı',  false, false),
  ('provider',  'Hizmet Veren / Usta', 'İlanlara teklif veren ve saha hizmeti sunan uzman',            false, true),
  ('seller',    'Satıcı / Mağaza',     'LAZIM Market üzerinde ürün listeleyen ve sipariş yöneten',     false, true),
  ('architect', 'Mimar / İç Mimar',    '3B/2B CAD tasarım, röleve ve proje hizmeti sunan profesyonel', false, true),
  ('admin',     'Platform Yöneticisi', 'KYC, moderasyon, hakemlik ve sistem yönetimi yetkisi',         true,  true)
on conflict (code) do update
set
  label_tr              = excluded.label_tr,
  description           = excluded.description,
  is_privileged         = excluded.is_privileged,
  requires_verification = excluded.requires_verification;

-- ----------------------------------------------------------------------------
-- 2. PUBLIC.USERS – Bilinmeyen/NULL role değerlerini veri silmeden uyumlaştır,
--    ardından yalnızca bilinen eski role CHECK kısıtını kaldır ve genişlet.
--    Diğer mevcut CHECK kısıtlarına (örn. years_exp) KESİNLİKLE dokunulmaz.
-- ----------------------------------------------------------------------------
do $$
declare
  unknown_role_count integer := 0;
begin
  update public.users
  set role = 'customer'
  where role is null
     or role not in ('customer', 'provider', 'seller', 'architect', 'admin');
  get diagnostics unknown_role_count = row_count;

  if unknown_role_count > 0 then
    raise notice 'USERS role ön-uyumlaştırma: % adet bilinmeyen/NULL users.role değeri customer olarak uyumlaştırıldı (veri silinmedi).',
      unknown_role_count;
  end if;
end $$;

alter table public.users drop constraint if exists users_role_check;
alter table public.users drop constraint if exists users_role_valid_chk;

alter table public.users
  add constraint users_role_valid_chk
  check (role in ('customer', 'provider', 'seller', 'architect', 'admin'));

-- ----------------------------------------------------------------------------
-- 3. USER_ROLES (Çoklu Rol + KYC/Onay Durumu Tablosu)
--    status: 'pending' | 'active' | 'suspended' | 'rejected'
--    Normal kullanıcı yalnızca 'customer' (active) veya 'provider'/'seller'/
--    'architect' için 'pending' başvuru kaydı açabilir; 'active' onayı
--    yalnızca admin veya service_role tarafından verilebilir.
-- ----------------------------------------------------------------------------
create table if not exists public.user_roles (
  user_id uuid not null references public.users(id) on delete cascade,
  role_code text not null references public.roles(code) on delete restrict,
  status text not null default 'active' check (status in ('pending', 'active', 'suspended', 'rejected')),
  is_primary boolean not null default false,
  granted_by uuid references public.users(id) on delete set null,
  verified_at timestamptz default null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, role_code)
);

alter table public.user_roles
  add column if not exists status text default 'pending';
alter table public.user_roles
  add column if not exists verified_at timestamptz default null;
alter table public.user_roles
  add column if not exists updated_at timestamptz not null default now();

-- Mevcut user_roles.status ve is_primary tutarsızlıklarını güvenli şekilde normalize et:
--   - NULL/geçersiz status: customer -> 'active', diğerleri -> 'pending' (otomatik ayrıcalık YOK)
--   - active olmayan bir satır is_primary=true ise is_primary=false yapılır.
do $$
declare
  fixed_ur_status  integer := 0;
  fixed_ur_primary integer := 0;
begin
  update public.user_roles
  set status = case when role_code = 'customer' then 'active' else 'pending' end
  where status is null
     or status not in ('pending', 'active', 'suspended', 'rejected');
  get diagnostics fixed_ur_status = row_count;

  update public.user_roles
  set is_primary = false
  where is_primary = true
    and status <> 'active';
  get diagnostics fixed_ur_primary = row_count;

  if fixed_ur_status > 0 or fixed_ur_primary > 0 then
    raise notice 'USER_ROLES ön-uyumlaştırma: % NULL/geçersiz status, % aktif olmayan birincil rol düzeltildi (otomatik ayrıcalık verilmedi).',
      fixed_ur_status, fixed_ur_primary;
  end if;
end $$;

alter table public.user_roles
  alter column status set default 'pending',
  alter column status set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.user_roles'::regclass
      and conname = 'user_roles_status_chk'
  ) then
    alter table public.user_roles
      add constraint user_roles_status_chk
      check (status in ('pending', 'active', 'suspended', 'rejected'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.user_roles'::regclass
      and conname = 'user_roles_primary_must_be_active_chk'
  ) then
    alter table public.user_roles
      add constraint user_roles_primary_must_be_active_chk
      check (not is_primary or status = 'active');
  end if;
end $$;

create index if not exists idx_user_roles_role_code on public.user_roles(role_code);
create index if not exists idx_user_roles_user_status on public.user_roles(user_id, status);

-- Benzersiz birincil rol indeksi oluşturulmadan önce aynı kullanıcıda birden fazla
-- is_primary = true varsa deterministik biçimde tekilleştir (veri silinmez)
do $$
declare
  dedup_primary integer := 0;
begin
  with ranked as (
    select
      ur.user_id,
      ur.role_code,
      row_number() over (
        partition by ur.user_id
        order by
          (ur.role_code = u.role) desc,
          (ur.role_code = 'customer') asc,
          ur.created_at asc,
          ur.role_code asc
      ) as rn
    from public.user_roles ur
    join public.users u on u.id = ur.user_id
    where ur.is_primary = true
  )
  update public.user_roles ur
  set is_primary = false
  from ranked r
  where ur.user_id = r.user_id
    and ur.role_code = r.role_code
    and r.rn > 1;
  get diagnostics dedup_primary = row_count;

  if dedup_primary > 0 then
    raise notice 'USER_ROLES ön-tekilleştirme: % adet mükerrer is_primary=true kaydı deterministik olarak false yapıldı.',
      dedup_primary;
  end if;
end $$;

create unique index if not exists idx_user_roles_one_primary
  on public.user_roles(user_id)
  where is_primary = true;

drop trigger if exists trg_user_roles_updated_at on public.user_roles;
create trigger trg_user_roles_updated_at
before update on public.user_roles
for each row execute function public.set_updated_at();

-- Mevcut public.users kayıtlarını user_roles tablosuna güvenli ve kayıpsız aktar:
--   - users.verified TRUE, FALSE veya NULL olabilir: yalnızca coalesce(verified, false) = true
--     olan eski profesyonel hesaplar 'active' aktarılır; FALSE veya NULL olanlar 'pending' olur.
--   - Mevcut user_roles kayıtları (özellikle suspended/rejected) bozulmaz; yalnızca eksik roller
--     eklenir ve users.role yalnızca gerçekten 'active' olan bir role hizalanır.
--   - Mevcut birincil roller korunur; birincil rolü olmayanlara tek bir aktif birincil rol atanır.
--   - Eski admin rolü otomatik active aktarılmaz; NOTICE ile raporlanır.
do $$
declare
  legacy_admin_count integer := 0;
begin
  -- Adım A1) Doğrulanmış (verified = true) eski profesyonel hesaplar -> aktif profesyonel rol + customer
  insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
  select
    u.id,
    u.role,
    'active',
    false,
    coalesce(u.updated_at, now())
  from public.users u
  where u.role in ('provider', 'seller', 'architect')
    and coalesce(u.verified, false) = true
  on conflict (user_id, role_code) do nothing;

  insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
  select
    u.id,
    'customer',
    'active',
    false,
    now()
  from public.users u
  where u.role in ('provider', 'seller', 'architect')
    and coalesce(u.verified, false) = true
  on conflict (user_id, role_code) do nothing;

  -- Adım A2) Doğrulanmamış (verified = false veya NULL) eski profesyonel hesaplar
  --          -> customer (active) + eski profesyonel rol (pending)
  insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
  select
    u.id,
    'customer',
    'active',
    false,
    now()
  from public.users u
  where u.role in ('provider', 'seller', 'architect')
    and coalesce(u.verified, false) = false
  on conflict (user_id, role_code) do nothing;

  insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
  select
    u.id,
    u.role,
    'pending',
    false,
    null
  from public.users u
  where u.role in ('provider', 'seller', 'architect')
    and coalesce(u.verified, false) = false
  on conflict (user_id, role_code) do nothing;

  -- Adım A3) Mevcut normal müşteri hesapları -> customer (active)
  insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
  select
    u.id,
    'customer',
    'active',
    false,
    now()
  from public.users u
  where u.role = 'customer'
  on conflict (user_id, role_code) do nothing;

  -- Adım A4) Tutarlılık: users.role profesyonel bir rolse ancak user_roles içinde 'active' değilse
  --          (örn. verified=false/NULL veya önceden suspended/rejected/pending ise) users.role
  --          'customer' ile hizalanır; hiçbir user_roles kaydı silinmez veya ayrıcalık yükseltilmez.
  update public.users u
  set role = 'customer'
  where u.role in ('provider', 'seller', 'architect')
    and not exists (
      select 1 from public.user_roles ur
      where ur.user_id = u.id
        and ur.role_code = u.role
        and ur.status = 'active'
    );

  -- Adım B0) Eski users.role = 'admin' kayıtları (birincil rol atamasından ÖNCE işlenir):
  --          - user_roles'da zaten aktif 'admin' kaydı varsa GERÇEK ADMİN KORUNUR (dokunulmaz).
  --          - Aktif 'admin' kaydı yoksa otomatik admin YETKİSİ VERİLMEZ; temel 'customer'
  --            rolü eklenir ve users.role yanıltıcı kalmasın diye 'customer' olarak hizalanır
  --            (veri silinmez, NOTICE ile raporlanır).
  insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
  select
    u.id,
    'customer',
    'active',
    false,
    now()
  from public.users u
  where u.role = 'admin'
    and not exists (
      select 1 from public.user_roles ur
      where ur.user_id = u.id and ur.role_code = 'admin' and ur.status = 'active'
    )
  on conflict (user_id, role_code) do nothing;

  update public.users u
  set role = 'customer'
  where u.role = 'admin'
    and not exists (
      select 1 from public.user_roles ur
      where ur.user_id = u.id and ur.role_code = 'admin' and ur.status = 'active'
    );
  get diagnostics legacy_admin_count = row_count;

  -- Adım B1) Henüz birincil rolü olmayan kullanıcıların aktif users.role kaydını is_primary = true yap.
  --          Adım B0 onaysız legacy adminleri 'customer' yaptığı için burada kalan 'admin'
  --          kayıtları YALNIZCA user_roles'da zaten aktif 'admin' olan gerçek yöneticilerdir;
  --          customer rolü olsun veya olmasın birincil rolleri güvenle atanır.
  update public.user_roles ur
  set is_primary = true
  from public.users u
  where ur.user_id = u.id
    and ur.role_code = u.role
    and ur.status = 'active'
    and not exists (
      select 1 from public.user_roles ur2
      where ur2.user_id = u.id and ur2.is_primary = true
    );

  -- Adım B2) Hâlâ birincil rolü olmayan kullanıcılara aktif customer varsa primary ata
  update public.user_roles ur
  set is_primary = true
  where ur.role_code = 'customer'
    and ur.status = 'active'
    and not exists (
      select 1 from public.user_roles ur2
      where ur2.user_id = ur.user_id and ur2.is_primary = true
    );

  -- Adım B3) Son deterministik yedek: aktif rolü olup hâlâ birincil rolü olmayanlara
  --          en eski aktif rolü birincil ata (veri kaybı ve migration çökmesi engellenir)
  with fallback_primary as (
    select
      ur.user_id,
      ur.role_code,
      row_number() over (
        partition by ur.user_id
        order by ur.created_at asc, ur.role_code asc
      ) as rn
    from public.user_roles ur
    where ur.status = 'active'
      and not exists (
        select 1 from public.user_roles ur2
        where ur2.user_id = ur.user_id and ur2.is_primary = true
      )
  )
  update public.user_roles ur
  set is_primary = true
  from fallback_primary fp
  where ur.user_id = fp.user_id
    and ur.role_code = fp.role_code
    and fp.rn = 1;

  -- Adım B4) 3'lü tutarlılık hizalaması: Mevcut birincil rolü (is_primary=true, status='active')
  --          users.role ile farklı olan kullanıcıların users.role değeri aktif birincil role hizalanır
  --          (mevcut roller korunur, yeni yetki verilmez; user_profiles.primary_role de bu değerle dolar).
  update public.users u
  set role = ur.role_code
  from public.user_roles ur
  where ur.user_id = u.id
    and ur.is_primary = true
    and ur.status = 'active'
    and u.role is distinct from ur.role_code;

  if legacy_admin_count > 0 then
    raise notice 'UYARI: % adet onaysız legacy users.role=admin kaydına otomatik admin yetkisi verilmedi; users.role ve user_profiles.primary_role tutarlılık için customer olarak hizalandı. Gerçek yöneticiler yalnızca service_role ile user_roles tablosuna eklenmelidir.', legacy_admin_count;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 4. USER_PROFILES (PII İçermeyen Herkese Açık Profil Tablosu)
--    KRİTİK: email ve phone sütunları bu tabloda KESİNLİKLE yer almaz.
-- ----------------------------------------------------------------------------
create table if not exists public.user_profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  primary_role text not null default 'customer' references public.roles(code) on delete restrict,
  full_name text not null default '',
  city text not null default 'İstanbul',
  district text not null default '',
  trade text not null default '',
  company_name text not null default '',
  bio text not null default '',
  years_exp integer not null default 0 check (years_exp >= 0 and years_exp <= 70),
  price_range text not null default '',
  verified boolean not null default false,
  avatar_url text not null default '',
  rating_avg numeric(3,2) not null default 0,
  review_count integer not null default 0,
  is_on_duty boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- CREATE TABLE IF NOT EXISTS güvenliği: Eğer public.user_profiles önceden mevcutsa ve
-- izin verilen 17 PII-siz sütun dışında beklenmeyen/PII sütunu taşıyorsa VEYA beklenen
-- 17 sütundan herhangi biri eksikse migrasyonu 003 ile anon erişimi açılmadan önce
-- güvenli biçimde durdur (veri silmeden).
do $$
declare
  expected_cols   text[] := array[
    'user_id', 'primary_role', 'full_name', 'city', 'district', 'trade',
    'company_name', 'bio', 'years_exp', 'price_range', 'verified',
    'avatar_url', 'rating_avg', 'review_count', 'is_on_duty',
    'created_at', 'updated_at'
  ];
  unexpected_cols text;
  missing_cols    text;
begin
  select string_agg(column_name, ', ' order by column_name)
  into unexpected_cols
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'user_profiles'
    and column_name <> all (expected_cols);

  select string_agg(exp_col, ', ' order by exp_col)
  into missing_cols
  from unnest(expected_cols) as exp_col
  where not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'user_profiles'
      and column_name = exp_col
  );

  if unexpected_cols is not null then
    raise exception 'GÜVENLİK DURDURMA: public.user_profiles tablosunda izin verilmeyen/beklenmeyen sütun(lar) tespit edildi: %. Anon erişimi açılmadan önce manuel inceleme gereklidir.', unexpected_cols;
  end if;

  if missing_cols is not null then
    raise exception 'ŞEMA DURDURMA: public.user_profiles tablosunda beklenen sütun(lar) eksik: %. Mevcut tablo şeması 002 migrasyonuyla uyumsuz.', missing_cols;
  end if;
end $$;

create index if not exists idx_user_profiles_role_city on public.user_profiles(primary_role, city);
create index if not exists idx_user_profiles_rating
  on public.user_profiles(rating_avg desc)
  where primary_role in ('provider', 'architect', 'seller');

drop trigger if exists trg_user_profiles_updated_at on public.user_profiles;
create trigger trg_user_profiles_updated_at
before update on public.user_profiles
for each row execute function public.set_updated_at();

-- Mevcut public.users kayıtlarından PII-siz public profilleri taşma/CHECK güvenli şekilde doldur
insert into public.user_profiles (
  user_id, primary_role, full_name, city, district, trade, company_name,
  bio, years_exp, price_range, verified, avatar_url, rating_avg, review_count,
  created_at, updated_at
)
select
  u.id,
  case
    when u.role in ('customer', 'provider', 'seller', 'architect', 'admin') then u.role
    else 'customer'
  end,
  coalesce(u.full_name, ''),
  coalesce(u.city, 'İstanbul'),
  coalesce(u.district, ''),
  coalesce(u.trade, ''),
  coalesce(u.company_name, ''),
  coalesce(u.bio, ''),
  least(greatest(coalesce(u.years_exp, 0), 0), 70),
  coalesce(u.price_range, ''),
  coalesce(u.verified, false),
  coalesce(u.avatar_url, ''),
  least(greatest(coalesce(u.rating_avg, 0), 0), 5.00)::numeric(3,2),
  greatest(coalesce(u.review_count, 0), 0),
  u.created_at,
  u.updated_at
from public.users u
on conflict (user_id) do update
set
  primary_role = excluded.primary_role,
  full_name    = excluded.full_name,
  city         = excluded.city,
  district     = excluded.district,
  trade        = excluded.trade,
  company_name = excluded.company_name,
  bio          = excluded.bio,
  years_exp    = excluded.years_exp,
  price_range  = excluded.price_range,
  verified     = excluded.verified,
  avatar_url   = excluded.avatar_url,
  rating_avg   = excluded.rating_avg,
  review_count = excluded.review_count,
  updated_at   = now();

-- public.users değiştiğinde public.user_profiles otomatik senkronize olsun
create or replace function public.sync_user_public_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_profiles (
    user_id, primary_role, full_name, city, district, trade, company_name,
    bio, years_exp, price_range, verified, avatar_url, rating_avg, review_count,
    created_at, updated_at
  )
  values (
    new.id,
    case
      when new.role in ('customer', 'provider', 'seller', 'architect', 'admin') then new.role
      else 'customer'
    end,
    coalesce(new.full_name, ''),
    coalesce(new.city, 'İstanbul'),
    coalesce(new.district, ''),
    coalesce(new.trade, ''),
    coalesce(new.company_name, ''),
    coalesce(new.bio, ''),
    least(greatest(coalesce(new.years_exp, 0), 0), 70),
    coalesce(new.price_range, ''),
    coalesce(new.verified, false),
    coalesce(new.avatar_url, ''),
    least(greatest(coalesce(new.rating_avg, 0), 0), 5.00)::numeric(3,2),
    greatest(coalesce(new.review_count, 0), 0),
    coalesce(new.created_at, now()),
    now()
  )
  on conflict (user_id) do update
  set
    primary_role = excluded.primary_role,
    full_name    = excluded.full_name,
    city         = excluded.city,
    district     = excluded.district,
    trade        = excluded.trade,
    company_name = excluded.company_name,
    bio          = excluded.bio,
    years_exp    = excluded.years_exp,
    price_range  = excluded.price_range,
    verified     = excluded.verified,
    avatar_url   = excluded.avatar_url,
    rating_avg   = excluded.rating_avg,
    review_count = excluded.review_count,
    updated_at   = now();

  return new;
end;
$$;

revoke all on function public.sync_user_public_profile() from public, anon, authenticated;

drop trigger if exists trg_users_sync_public_profile on public.users;
create trigger trg_users_sync_public_profile
after insert or update on public.users
for each row execute function public.sync_user_public_profile();

-- Yeni Auth kullanıcısı oluştuğunda:
--   1. Her kullanıcı her zaman aktif 'customer' rolü ile başlar.
--   2. raw_user_meta_data->>'role' olarak provider/seller/architect seçildiyse
--      bu rol 'pending' (onay bekliyor) statüsünde eklenir; 'admin' ASLA atanmaz.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text;
begin
  requested_role := coalesce(new.raw_user_meta_data->>'role', 'customer');

  insert into public.users (id, email, full_name, role, city, trade)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'Kullanıcı'), '@', 1)),
    'customer',
    coalesce(new.raw_user_meta_data->>'city', 'İstanbul'),
    coalesce(new.raw_user_meta_data->>'trade', '')
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
  values (new.id, 'customer', 'active', true, now())
  on conflict (user_id, role_code) do nothing;

  if requested_role in ('provider', 'seller', 'architect') then
    insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
    values (new.id, requested_role, 'pending', false, null)
    on conflict (user_id, role_code) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 5. USER_STUDIO_PROJECTS (Kullanıcı Bazlı 3B / 2B CAD Tasarım Projeleri)
-- ----------------------------------------------------------------------------
create table if not exists public.user_studio_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null default 'Tasarım Projem',
  room_type text not null default 'Salon',
  studio_config jsonb not null default '{}'::jsonb,
  light_prefs jsonb not null default '{}'::jsonb,
  cad_plan jsonb default null,
  cad_project jsonb default null,
  layouts_3d jsonb default null,
  cad_spec jsonb default null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_studio_projects_user_updated
  on public.user_studio_projects(user_id, updated_at desc);

create unique index if not exists idx_user_studio_projects_one_default
  on public.user_studio_projects(user_id)
  where is_default = true;

drop trigger if exists trg_user_studio_projects_updated_at on public.user_studio_projects;
create trigger trg_user_studio_projects_updated_at
before update on public.user_studio_projects
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. PROJECTS – CAD (area_m2 NOT NULL & > 0) vs. CAD Dışı (area_m2 NOT NULL & >= 0)
--    KRİTİK: service_mode önce DEFAULT OLMADAN eklenir ki eski CAD dışı
--    projeler otomatik 'cad' olarak yanlış sınıflandırılmasın!
-- ----------------------------------------------------------------------------
alter table public.projects
  add column if not exists service_mode text;

-- Mevcut legacy kayıtların area_m2 ve service_mode uyumluluğunu DOĞRU SIRAYLA garanti et:
--   Adım 1 (ÖNCE): cad_data->>'netM2' üzerinden geçerli alan bilgisini elde et (numeric(7,2) taşma korumalı).
--   Adım 2 (SONRA): service_mode NULL/geçersiz kayıtları cad_data->>'service_mode' ve CAD verisine göre sınıflandır.
--   Adım 3: Hâlâ area_m2 NULL veya <= 0 olan 'cad' kayıtlarını veri silmeden 'service' + 0 yap.
--   Adım 4: CAD dışı kayıtlarda area_m2 NULL veya < 0 ise 0'a normalize et.
do $$
declare
  recovered_m2_count integer := 0;
  fixed_mode_count   integer := 0;
  fixed_null_count   integer := 0;
  reclassified_count integer := 0;
begin
  -- Adım 1 (ÖNCE): area_m2 NULL veya <= 0 ise cad_data->>'netM2' (0 < x <= 99999.99) ile kurtar.
  --   - [.] karakter sınıfı standard_conforming_strings=on/off bağımsız çalışır.
  --   - CASE WHEN ... THEN ::numeric ELSE NULL yapısı PostgreSQL sorgu planlayıcısının
  --     AND sırasını değiştirerek geçersiz metinlerde numeric cast hatası üretmesini engeller.
  update public.projects
  set area_m2 = round(
    (case
      when btrim(cad_data->>'netM2') ~ '^[0-9]{1,5}([.][0-9]{1,2})?$'
        then btrim(cad_data->>'netM2')::numeric
      else null
    end),
    2
  )::numeric(7,2)
  where (area_m2 is null or area_m2 <= 0)
    and cad_data is not null
    and (
      case
        when btrim(cad_data->>'netM2') ~ '^[0-9]{1,5}([.][0-9]{1,2})?$'
          then btrim(cad_data->>'netM2')::numeric
        else null
      end
    ) > 0
    and (
      case
        when btrim(cad_data->>'netM2') ~ '^[0-9]{1,5}([.][0-9]{1,2})?$'
          then btrim(cad_data->>'netM2')::numeric
        else null
      end
    ) <= 99999.99;
  get diagnostics recovered_m2_count = row_count;

  -- Adım 2 (SONRA): service_mode NULL veya geçersiz kayıtları doğru sınıflandır:
  --   a) cad_data->>'service_mode' geçerliyse onu kullan,
  --   b) değilse ve cad_data dolu + area_m2 > 0 ise 'cad',
  --   c) aksi halde 'service' (eski CAD dışı projeler yanlışlıkla 'cad' olmaz!).
  update public.projects
  set service_mode = case
    when cad_data is not null
         and (cad_data->>'service_mode') in ('cad', 'urgent', 'home_service', 'service')
      then cad_data->>'service_mode'
    when cad_data is not null and coalesce(area_m2, 0) > 0
      then 'cad'
    else 'service'
  end
  where service_mode is null
     or service_mode not in ('cad', 'urgent', 'home_service', 'service');
  get diagnostics fixed_mode_count = row_count;

  -- Adım 3: Hâlâ area_m2 NULL veya <= 0 olan 'cad' kayıtlarını veri silmeden 'service' moduna çek
  update public.projects
  set
    service_mode = 'service',
    area_m2 = coalesce(greatest(area_m2, 0), 0)
  where service_mode = 'cad'
    and (area_m2 is null or area_m2 <= 0);
  get diagnostics reclassified_count = row_count;

  -- Adım 4: CAD dışı kayıtlarda area_m2 NULL veya negatifse 0'a normalize et
  update public.projects
  set area_m2 = 0
  where service_mode <> 'cad'
    and (area_m2 is null or area_m2 < 0);
  get diagnostics fixed_null_count = row_count;

  if recovered_m2_count > 0 or fixed_mode_count > 0 or reclassified_count > 0 or fixed_null_count > 0 then
    raise notice 'PROJECTS ön-uyumlaştırma: % netM2 kurtarıldı, % NULL/geçersiz service_mode düzeltildi, % kayıt service moduna çekildi, % CAD dışı kayıt 0 normalize edildi (veri silinmedi).',
      recovered_m2_count, fixed_mode_count, reclassified_count, fixed_null_count;
  end if;
end $$;

alter table public.projects
  alter column service_mode set default 'cad',
  alter column service_mode set not null,
  alter column area_m2 set not null;

-- Yalnızca bilinen eski area_m2 / service_mode CHECK kısıtlarını kaldır (diğer kısıtlar korunur)
alter table public.projects drop constraint if exists projects_area_m2_check;
alter table public.projects drop constraint if exists projects_area_m2_non_negative_chk;
alter table public.projects drop constraint if exists projects_area_m2_by_service_mode_chk;
alter table public.projects drop constraint if exists projects_service_mode_chk;

alter table public.projects
  add constraint projects_service_mode_chk
  check (service_mode in ('cad', 'urgent', 'home_service', 'service'));

alter table public.projects
  add constraint projects_area_m2_by_service_mode_chk
  check (
    (service_mode = 'cad' and area_m2 is not null and area_m2 > 0)
    or (service_mode in ('urgent', 'home_service', 'service') and area_m2 is not null and area_m2 >= 0)
  );

create index if not exists idx_projects_service_mode_status
  on public.projects(service_mode, status, created_at desc);

-- ----------------------------------------------------------------------------
-- 7. AKTARIM SONRASI TUTARLILIK KONTROLÜ (users.role, user_roles & user_profiles)
-- ----------------------------------------------------------------------------
do $$
declare
  role_mismatch_count     integer;
  profile_mismatch_count  integer;
  missing_primary_count   integer;
  inactive_primary_count  integer;
begin
  -- Her kullanıcının (aktif admin dahil) users.role değeri aktif VE birincil (is_primary=true)
  -- user_roles kaydıyla birebir eşleşmelidir
  select count(*) into role_mismatch_count
  from public.users u
  where not exists (
    select 1
    from public.user_roles ur
    where ur.user_id = u.id
      and ur.role_code = u.role
      and ur.status = 'active'
      and ur.is_primary = true
  );

  if role_mismatch_count > 0 then
    raise exception 'Tutarlılık hatası: % adet kullanıcının users.role değeri aktif birincil (is_primary=true) user_roles kaydıyla eşleşmiyor', role_mismatch_count;
  end if;

  -- users.role ile user_profiles.primary_role birebir tutarlı olmalıdır
  select count(*) into profile_mismatch_count
  from public.users u
  left join public.user_profiles up on up.user_id = u.id
  where up.user_id is null
     or up.primary_role is distinct from u.role;

  if profile_mismatch_count > 0 then
    raise exception 'Tutarlılık hatası: % adet kullanıcının user_profiles.primary_role değeri users.role ile eşleşmiyor', profile_mismatch_count;
  end if;

  select count(*) into missing_primary_count
  from public.users u
  where exists (
      select 1 from public.user_roles ur
      where ur.user_id = u.id and ur.status = 'active'
    )
    and not exists (
      select 1 from public.user_roles ur
      where ur.user_id = u.id and ur.status = 'active' and ur.is_primary = true
    );

  if missing_primary_count > 0 then
    raise exception 'Tutarlılık hatası: % adet aktif rolü olan kullanıcının birincil (is_primary=true) rolü eksik', missing_primary_count;
  end if;

  select count(*) into inactive_primary_count
  from public.user_roles
  where is_primary = true and status <> 'active';

  if inactive_primary_count > 0 then
    raise exception 'Tutarlılık hatası: % adet aktif olmayan kayıt is_primary=true durumunda', inactive_primary_count;
  end if;
end $$;
