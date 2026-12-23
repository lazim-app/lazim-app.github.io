-- ============================================================================
-- LAZIM — FAZ 1 / GRUP 1 GÜVENLİ GERİ DÖNÜŞ (ROLLBACK) BETİĞİ (v1.13)
--
-- Rollback Kapsamı ve Sınırlama (001 ile Karşılaştırma):
--   - Bu betik başlangıç 001 şemasına yıkıcı/tam dönüş DEĞİLDİR (001'deki
--     anon public.users PII açığına geri dönmez; 002 tablolarını silmez).
--   - 003 tarafından eklenen TÜM admin görünürlük/yönetim politikalarını
--     (users, user_roles, user_studio_projects, projects, proposals, messages)
--     kaldırıp sahibi-özel / taraf-özel kapsamına döndürür.
--   - Aşağıdaki temel güvenlik katmanları ROLLBACK SONRASINDA DA KORUNUR:
--     1. PII gizliliği (anon -> public.users REVOKE, users_select_all YOK).
--     2. CAD/3B sütun gizliliği (public.projects cad_data/studio_3d_data doğrudan
--        SELECT kapalı; public_open_projects + get_project_cad_data korunur).
--     3. Aktif rol zorunluluğu (proposals_insert_provider aktif provider/architect
--        + is_open_project_for_other_user).
--     4. Teklif sütun allowlist koruması (trg_proposals_protect_party_updates + DELETE REVOKE).
--     5. Mesajlaşma güvenliği (messages_insert_sender can_send_project_message +
--        messages_update_read + trg_messages_protect_mutations + DELETE REVOKE).
--     6. Rating bütünlüğü & reviews koruması (trg_reviews_rating, can_review_project_provider,
--        UPDATE/DELETE REVOKE).
--     7. Atomik birincil rol & yetki yükseltme engelleri (public.set_primary_role,
--        trg_users_protect_sensitive_cols, trg_user_roles_protect_mutations).
--     8. Döngüsüz RLS (private.is_project_owner, private.has_proposal_on_project).
--   - YIKICI DEĞİLDİR: DROP TABLE / TRUNCATE / DELETE içermez; tekrar çalıştırılabilir.
-- ============================================================================

begin;

-- 1. Tüm 6 güvenlik tetikleyicisi BİLEREK KORUNUR (DROP TRIGGER yok).
--    Rollback yönetici rol yönetimini de kapattığı için admin_approve_user_role()
--    üzerindeki authenticated EXECUTE yetkisi kaldırılır (yalnızca service_role kalır).
--    public.set_primary_role(text) normal kullanıcıların kendi aktif rollerini
--    atomik değiştirmesi için korunur.
revoke execute on function public.admin_approve_user_role(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.admin_approve_user_role(uuid, text, boolean) to service_role;

-- 2. public.users — admin dalları kaldırılır; PII gizliliği ve self-only erişim korunur.
revoke select, insert, update, delete on public.users from anon;
grant select, insert, update on public.users to authenticated;
revoke delete on public.users from authenticated;

drop policy if exists "users_select_all" on public.users;
drop policy if exists "users_select_self_or_admin" on public.users;
drop policy if exists "users_select_self_only" on public.users;
drop policy if exists "users_update_self_or_admin" on public.users;
drop policy if exists "users_update_self" on public.users;
drop policy if exists "users_insert_self" on public.users;

create policy "users_select_self_only" on public.users
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "users_insert_self" on public.users
  for insert to authenticated
  with check (
    (select auth.uid()) = id
    and role = 'customer'
    and verified = false
    and rating_avg = 0
    and review_count = 0
  );

create policy "users_update_self" on public.users
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 3. public.user_roles — admin politikaları kaldırılır; normal kullanıcı kısıtları KORUNUR.
drop policy if exists "user_roles_select_self_or_admin" on public.user_roles;
drop policy if exists "user_roles_select_self_only" on public.user_roles;
drop policy if exists "user_roles_insert_admin" on public.user_roles;
drop policy if exists "user_roles_update_admin" on public.user_roles;
drop policy if exists "user_roles_delete_admin" on public.user_roles;

create policy "user_roles_select_self_only" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()));

-- 4. public.user_studio_projects — admin okuma dalı kaldırılır; sadece sahibi okur/yazar.
drop policy if exists "user_studio_projects_select_owner" on public.user_studio_projects;
create policy "user_studio_projects_select_owner" on public.user_studio_projects
  for select to authenticated
  using (user_id = (select auth.uid()));

-- 5. public.projects / proposals / messages — döngüsüz (private.*), CAD sütun izolasyonlu ve admin-dalsız güvenli kapsam.
revoke select, insert, update, delete on table public.projects from anon;
revoke select on table public.projects from authenticated;
grant select (
  id, customer_id, title, description, category, city, district, room_type,
  service_mode, area_m2, budget_min, budget_max, ral_code, status,
  created_at, updated_at
) on table public.projects to anon, authenticated;
grant insert, update, delete on table public.projects to authenticated;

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
  );

drop policy if exists "proposals_select_parties" on public.proposals;
create policy "proposals_select_parties" on public.proposals
  for select to authenticated
  using (
    provider_id = (select auth.uid())
    or (select private.is_project_owner(proposals.project_id))
  );

-- KRİTİK: Aktif provider/architect rol + open proje + kendi projesine teklif engeli rollback sonrası da KORUNUR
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
    )
  );

drop policy if exists "proposals_update_parties" on public.proposals;
create policy "proposals_update_parties" on public.proposals
  for update to authenticated
  using (
    provider_id = (select auth.uid())
    or (select private.is_project_owner(proposals.project_id))
  )
  with check (
    provider_id = (select auth.uid())
    or (select private.is_project_owner(proposals.project_id))
  );

drop policy if exists "messages_select_parties" on public.messages;
create policy "messages_select_parties" on public.messages
  for select to authenticated
  using (sender_id = (select auth.uid()) or receiver_id = (select auth.uid()));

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
  using (receiver_id = (select auth.uid()))
  with check (receiver_id = (select auth.uid()));

-- 6. public.proposals, public.messages & public.reviews — gereksiz DELETE/UPDATE yetkileri kapalı kalır.
revoke delete on public.proposals from authenticated;
revoke delete on public.messages from authenticated;
revoke update, delete on public.reviews from authenticated;
grant select, insert on public.reviews to authenticated;

drop policy if exists "reviews_insert_customer" on public.reviews;
create policy "reviews_insert_customer" on public.reviews
  for insert to authenticated
  with check (
    (select auth.uid()) = reviewer_id
    and (select private.can_review_project_provider(reviews.project_id, reviews.provider_id))
  );

-- 7. Yeni tablolar, güvenlik tetikleyicileri ve kullanıcı verileri SİLİNMEZ.

commit;
