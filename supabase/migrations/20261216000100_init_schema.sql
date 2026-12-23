-- ============================================================================
-- LAZIM — Ev Tasarım & Usta Pazaryeri · Supabase PostgreSQL Şeması (v1.1)
-- 5 Temel Tablo: users, projects, proposals, messages, reviews
-- Eski sync.js tabloları varsa veri kaybı olmadan legacy_* olarak yedeklenir.
-- ============================================================================

create extension if not exists "pgcrypto";

-- Eski tek-dosya prototipten kalan farklı şemalı projects / messages tablosu varsa güvenle yedekle
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'projects'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'projects' and column_name = 'customer_id'
  ) then
    if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'legacy_workspace_projects') then
      execute 'alter table public.projects rename to legacy_workspace_projects_' || to_char(now(), 'YYYYMMDDHH24MISS');
    else
      alter table public.projects rename to legacy_workspace_projects;
    end if;
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'messages'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'messages' and column_name = 'project_id'
  ) then
    if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'legacy_chat_messages') then
      execute 'alter table public.messages rename to legacy_chat_messages_' || to_char(now(), 'YYYYMMDDHH24MISS');
    else
      alter table public.messages rename to legacy_chat_messages;
    end if;
  end if;
end $$;

-- Yardımcı trigger: updated_at otomatik güncelleme
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. USERS (Müşteri / Hizmet Veren ayrımıyla profil tablosu)
-- ----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer' check (role in ('customer', 'provider')),
  full_name text not null default '',
  email text not null unique,
  phone text default '',
  city text default 'İstanbul',
  district text default '',
  trade text default '',
  company_name text default '',
  bio text default '',
  years_exp integer not null default 0 check (years_exp >= 0 and years_exp <= 70),
  price_range text default '',
  verified boolean not null default false,
  avatar_url text default '',
  rating_avg numeric(3,2) not null default 0,
  review_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_role_city on public.users(role, city);

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at before update on public.users
for each row execute function public.set_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, email, full_name, role, city, trade)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'Kullanıcı'), '@', 1)),
    case when new.raw_user_meta_data->>'role' in ('customer', 'provider')
      then new.raw_user_meta_data->>'role' else 'customer' end,
    coalesce(new.raw_user_meta_data->>'city', 'İstanbul'),
    coalesce(new.raw_user_meta_data->>'trade', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 2. PROJECTS (Müşterinin açtığı işler ve CAD / 3B çizim verisi)
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 3),
  description text not null default '',
  category text not null default 'Tadilat & Dekorasyon',
  city text not null default 'İstanbul',
  district text not null default '',
  room_type text not null default 'Salon',
  area_m2 numeric(7,2) not null default 20 check (area_m2 > 0),
  budget_min numeric(12,2) not null default 0 check (budget_min >= 0),
  budget_max numeric(12,2) not null default 0 check (budget_max >= 0),
  ral_code text default '',
  cad_data jsonb default null,
  studio_3d_data jsonb default null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_status_created on public.projects(status, created_at desc);
create index if not exists idx_projects_customer on public.projects(customer_id);

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at before update on public.projects
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. PROPOSALS (Ustaların / Mimarların verdiği fiyat ve süre teklifleri)
-- ----------------------------------------------------------------------------
create table if not exists public.proposals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  provider_id uuid not null references public.users(id) on delete cascade,
  price numeric(12,2) not null check (price > 0),
  duration_days integer not null check (duration_days > 0 and duration_days <= 365),
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, provider_id)
);

create index if not exists idx_proposals_project on public.proposals(project_id, created_at desc);
create index if not exists idx_proposals_provider on public.proposals(provider_id);

drop trigger if exists trg_proposals_updated_at on public.proposals;
create trigger trg_proposals_updated_at before update on public.proposals
for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. MESSAGES (İki taraf arasındaki proje sohbeti)
-- ----------------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  receiver_id uuid not null references public.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) >= 1),
  read_at timestamptz default null,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_project_created on public.messages(project_id, created_at asc);
create index if not exists idx_messages_participants on public.messages(sender_id, receiver_id);

-- ----------------------------------------------------------------------------
-- 5. REVIEWS (İş bitince yapılan puanlama ve yorumlar)
-- ----------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  reviewer_id uuid not null references public.users(id) on delete cascade,
  provider_id uuid not null references public.users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now(),
  unique (project_id, reviewer_id)
);

create index if not exists idx_reviews_provider on public.reviews(provider_id, created_at desc);

create or replace function public.refresh_provider_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  target_id uuid;
begin
  target_id := coalesce(new.provider_id, old.provider_id);
  update public.users u
  set
    rating_avg = coalesce((select round(avg(r.rating)::numeric, 2) from public.reviews r where r.provider_id = target_id), 0),
    review_count = (select count(*) from public.reviews r where r.provider_id = target_id)
  where u.id = target_id;
  return null;
end;
$$;

drop trigger if exists trg_reviews_rating on public.reviews;
create trigger trg_reviews_rating
after insert or update or delete on public.reviews
for each row execute function public.refresh_provider_rating();

-- ============================================================================
-- DATA API İZİNLERİ VE ROW LEVEL SECURITY (RLS) POLİTİKALARI
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select on public.users, public.projects, public.reviews to anon;
grant select, insert, update, delete on public.users, public.projects, public.proposals, public.messages, public.reviews to authenticated;

alter table public.users enable row level security;
alter table public.projects enable row level security;
alter table public.proposals enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;

-- USERS
drop policy if exists "users_select_all" on public.users;
create policy "users_select_all" on public.users
  for select to anon, authenticated using (true);

drop policy if exists "users_insert_self" on public.users;
create policy "users_insert_self" on public.users
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "users_update_self" on public.users;
create policy "users_update_self" on public.users
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- PROJECTS
drop policy if exists "projects_select_public" on public.projects;
create policy "projects_select_public" on public.projects
  for select to anon, authenticated
  using (
    status = 'open'
    or customer_id = (select auth.uid())
    or exists (
      select 1 from public.proposals p
      where p.project_id = projects.id and p.provider_id = (select auth.uid())
    )
  );

drop policy if exists "projects_insert_customer" on public.projects;
create policy "projects_insert_customer" on public.projects
  for insert to authenticated with check ((select auth.uid()) = customer_id);

drop policy if exists "projects_update_owner" on public.projects;
create policy "projects_update_owner" on public.projects
  for update to authenticated
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

drop policy if exists "projects_delete_owner" on public.projects;
create policy "projects_delete_owner" on public.projects
  for delete to authenticated using ((select auth.uid()) = customer_id);

-- PROPOSALS
drop policy if exists "proposals_select_parties" on public.proposals;
create policy "proposals_select_parties" on public.proposals
  for select to authenticated
  using (
    provider_id = (select auth.uid())
    or exists (
      select 1 from public.projects pr
      where pr.id = proposals.project_id and pr.customer_id = (select auth.uid())
    )
  );

drop policy if exists "proposals_insert_provider" on public.proposals;
create policy "proposals_insert_provider" on public.proposals
  for insert to authenticated with check ((select auth.uid()) = provider_id);

drop policy if exists "proposals_update_parties" on public.proposals;
create policy "proposals_update_parties" on public.proposals
  for update to authenticated
  using (
    provider_id = (select auth.uid())
    or exists (
      select 1 from public.projects pr
      where pr.id = proposals.project_id and pr.customer_id = (select auth.uid())
    )
  )
  with check (
    provider_id = (select auth.uid())
    or exists (
      select 1 from public.projects pr
      where pr.id = proposals.project_id and pr.customer_id = (select auth.uid())
    )
  );

-- MESSAGES
drop policy if exists "messages_select_parties" on public.messages;
create policy "messages_select_parties" on public.messages
  for select to authenticated
  using (sender_id = (select auth.uid()) or receiver_id = (select auth.uid()));

drop policy if exists "messages_insert_sender" on public.messages;
create policy "messages_insert_sender" on public.messages
  for insert to authenticated with check ((select auth.uid()) = sender_id);

drop policy if exists "messages_update_read" on public.messages;
create policy "messages_update_read" on public.messages
  for update to authenticated
  using (receiver_id = (select auth.uid()))
  with check (receiver_id = (select auth.uid()));

-- REVIEWS
drop policy if exists "reviews_select_all" on public.reviews;
create policy "reviews_select_all" on public.reviews
  for select to anon, authenticated using (true);

drop policy if exists "reviews_insert_customer" on public.reviews;
create policy "reviews_insert_customer" on public.reviews
  for insert to authenticated
  with check (
    (select auth.uid()) = reviewer_id
    and exists (
      select 1 from public.projects pr
      where pr.id = reviews.project_id and pr.customer_id = (select auth.uid())
    )
  );

-- Realtime
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'proposals') then
    alter publication supabase_realtime add table public.proposals;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'projects') then
    alter publication supabase_realtime add table public.projects;
  end if;
exception when others then null;
end $$;
