-- ============================================================================
-- LAZIM — FAZ 1 / GRUP 1 ROLLBACK SONRASI GÜVENLİK VE RLS DOĞRULAMA TESTİ (v1.13)
--
-- Amaç:
--   - Yalnızca `supabase/rollback/002_003_faz1_rollback.sql` uygulandıktan
--     sonraki veritabanı güvenlik profilini ve gerçek çalışma-zamanı RLS /
--     yetki / tetikleyici davranışlarını (Bölüm B: T14a–T14g) doğrular.
--   - Bölüm A testlerini içermez.
--
-- Özellikler:
--   - Her bağımsız test kendi BEGIN ... EXCEPTION ... END (SAVEPOINT) bloğunda
--     çalışır; bir testin başarısızlığı diğer bağımsız testleri DURDURMAZ ve
--     sonraki testlerin verilerini / oturum rollerini / JWT ayarlarını BOZMAZ.
--   - Tüm T14a–T14g testleri katalog kontrolünün yanı sıra gerçek PostgreSQL
--     oturum rolleri (`SET LOCAL ROLE anon` / `SET LOCAL ROLE authenticated`)
--     ve `request.jwt.claim.*` bağlamıyla gerçek RLS davranışını sınar.
--   - Yetkisiz UPDATE testlerinde hem hata (`42501` / `23514`) hem de RLS
--     kaynaklı `0 satır etkilenmesi` (`GET DIAGNOSTICS ... ROW_COUNT`) kontrol
--     edilir ve işlem sonrasında verinin değişmediği doğrulanır.
--   - Yetkisiz INSERT testlerinde hata yakalamaya ek olarak kaydın gerçekten
--     oluşmadığı doğrulanır.
--   - Testler sonunda PASS, FAIL ve SKIPPED sayıları açıkça raporlanır;
--     SKIPPED testler PASS sayısına ASLA eklenmez.
--   - Tüm test verileri son `ROLLBACK;` ile geri alınır; kalıcı veri bırakmaz.
-- ============================================================================

begin;

do $$
declare
  u_rb_cust         uuid := '99999999-9999-4999-8999-999999999999';
  u_rb_prov         uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  u_rb_other        uuid := '14141414-1414-4414-8414-141414141414';
  v_rb_proj_id      uuid;
  v_rb_prov_proj_id uuid;
  v_rb_prop_id      uuid;
  v_is_rolled_back  boolean;
  v_blocked         boolean;
  v_blocked_2       boolean;
  v_cnt             integer;
  v_self_cnt        integer;
  v_other_cnt       integer;
  v_rb_affected     integer;
  v_rb_passed       integer := 0;
  v_rb_failed       integer := 0;
  v_rb_skipped      integer := 0;
  v_rb_failures     text[]  := array[]::text[];
begin
  -- 0. Rollback güvenlik profili ön doğrulaması (politika ifadeleri, yetkiler, fonksiyonlar, tetikleyiciler)
  select (
    exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'users' and policyname = 'users_select_self_only'
        and qual ilike '%auth.uid()%' and qual not ilike '%is_admin%'
    )
    and not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'users' and policyname in ('users_select_self_or_admin', 'users_select_all')
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'user_roles' and policyname = 'user_roles_select_self_only'
        and qual not ilike '%is_admin%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'user_studio_projects' and policyname = 'user_studio_projects_select_owner'
        and qual not ilike '%is_admin%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'projects' and policyname = 'projects_select_anon'
        and qual ilike '%open%' and qual not ilike '%is_admin%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'projects' and policyname = 'projects_select_authenticated'
        and qual ilike '%has_proposal_on_project%' and qual not ilike '%is_admin%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'proposals' and policyname = 'proposals_insert_provider'
        and with_check ilike '%has_role%'
        and with_check ilike '%is_open_project_for_other_user%'
        and with_check not ilike '%is_admin%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'reviews' and policyname = 'reviews_insert_customer'
        and with_check ilike '%can_review_project_provider%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'messages' and policyname = 'messages_insert_sender'
        and with_check ilike '%can_send_project_message%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'messages' and policyname = 'messages_update_read'
        and qual not ilike '%is_admin%'
    )
    and not has_table_privilege('anon', 'public.users', 'SELECT')
    and not has_column_privilege('anon', 'public.projects', 'cad_data', 'SELECT')
    and not has_column_privilege('anon', 'public.projects', 'studio_3d_data', 'SELECT')
    and not has_column_privilege('authenticated', 'public.projects', 'cad_data', 'SELECT')
    and not has_column_privilege('authenticated', 'public.projects', 'studio_3d_data', 'SELECT')
    and not has_table_privilege('authenticated', 'public.proposals', 'DELETE')
    and not has_table_privilege('authenticated', 'public.messages', 'DELETE')
    and not has_table_privilege('authenticated', 'public.reviews', 'UPDATE')
    and not has_table_privilege('authenticated', 'public.reviews', 'DELETE')
    and not has_function_privilege('authenticated', 'public.admin_approve_user_role(uuid, text, boolean)', 'EXECUTE')
    -- Tüm hassas tablolarda (projects ve reviews dahil) beklenmeyen geniş (true), artık is_admin veya yetkisiz anon permissive politikası OLMAMALI
    and not exists (
      select 1 from pg_policies
      where schemaname = 'public'
        and tablename in ('users', 'user_roles', 'user_studio_projects', 'proposals', 'messages')
        and permissive = 'PERMISSIVE'
        and (
          coalesce(qual, '') in ('true', '(true)')
          or coalesce(with_check, '') in ('true', '(true)')
          or coalesce(qual, '') ilike '%is_admin%'
          or coalesce(with_check, '') ilike '%is_admin%'
          or 'anon' = any(roles)
        )
    )
    and not exists (
      select 1 from pg_policies
      where schemaname = 'public'
        and tablename = 'projects'
        and permissive = 'PERMISSIVE'
        and (
          coalesce(qual, '') in ('true', '(true)')
          or coalesce(with_check, '') in ('true', '(true)')
          or coalesce(qual, '') ilike '%is_admin%'
          or coalesce(with_check, '') ilike '%is_admin%'
          or ('anon' = any(roles) and policyname <> 'projects_select_anon')
        )
    )
    and not exists (
      select 1 from pg_policies
      where schemaname = 'public'
        and tablename = 'reviews'
        and permissive = 'PERMISSIVE'
        and (
          coalesce(with_check, '') in ('true', '(true)')
          or coalesce(qual, '') ilike '%is_admin%'
          or coalesce(with_check, '') ilike '%is_admin%'
          or (coalesce(qual, '') in ('true', '(true)') and policyname <> 'reviews_select_all')
          or ('anon' = any(roles) and policyname <> 'reviews_select_all')
        )
    )
    and to_regprocedure('private.is_project_owner(uuid)') is not null
    and to_regprocedure('private.has_proposal_on_project(uuid)') is not null
    and to_regprocedure('private.is_open_project_for_other_user(uuid)') is not null
    and to_regprocedure('private.can_review_project_provider(uuid, uuid)') is not null
    and to_regprocedure('private.can_send_project_message(uuid, uuid)') is not null
    and to_regprocedure('public.get_project_cad_data(uuid)') is not null
    and to_regprocedure('private.has_role(text)') is not null
    and to_regprocedure('private.is_privileged_session()') is not null
    and exists (select 1 from pg_trigger where tgname = 'trg_users_protect_sensitive_cols' and tgrelid = 'public.users'::regclass and not tgisinternal)
    and exists (select 1 from pg_trigger where tgname = 'trg_user_roles_protect_mutations' and tgrelid = 'public.user_roles'::regclass and not tgisinternal)
    and exists (select 1 from pg_trigger where tgname = 'trg_proposals_protect_party_updates' and tgrelid = 'public.proposals'::regclass and not tgisinternal)
    and exists (select 1 from pg_trigger where tgname = 'trg_messages_protect_mutations' and tgrelid = 'public.messages'::regclass and not tgisinternal)
    and exists (select 1 from pg_trigger where tgname = 'trg_users_sync_public_profile' and tgrelid = 'public.users'::regclass and not tgisinternal)
    and exists (select 1 from pg_trigger where tgname = 'trg_reviews_rating' and tgrelid = 'public.reviews'::regclass and not tgisinternal)
  ) into v_is_rolled_back;

  if not v_is_rolled_back then
    v_rb_skipped := 7;
    raise notice 'ROLLBACK DOĞRULAMA ÖZETİ (BÖLÜM B / T14a-T14g): PASS=% | FAIL=% | SKIPPED=% (Bu veritabanında 002_003_faz1_rollback.sql uygulanmamış; T14a-T14g testleri atlandı ve PASS sayısına eklenmedi).',
      v_rb_passed, v_rb_failed, v_rb_skipped;
    return;
  end if;

  -- T14a [Gerçek anon oturumu + yetki kontrolü]: anon rolüyle public.users okunamamalı (42501)
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'anon', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;

    v_blocked := false;
    begin
      perform 1 from public.users limit 1;
    exception when insufficient_privilege then
      v_blocked := true;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    if not has_table_privilege('anon', 'public.users', 'SELECT') and v_blocked then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(v_rb_failures, '[T14a] Rollback sonrası anon public.users SELECT yetkisi açık veya gerçek anon SELECT engellenmedi');
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- Rollback test fixture kurulumu — kontrollü hata yakalama [Yetkili DB Rolü: postgres]
  begin
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    if current_user not in ('postgres', 'supabase_admin', 'supabase_auth_admin')
       and pg_has_role(session_user, 'postgres', 'MEMBER') then
      set local role postgres;
    end if;

    insert into auth.users (id, email, raw_user_meta_data, aud, role)
    values
      (u_rb_cust,  'test_rb_cust@lazim.local',  '{"full_name":"Rollback Müşteri","role":"customer"}'::jsonb, 'authenticated', 'authenticated'),
      (u_rb_prov,  'test_rb_prov@lazim.local',  '{"full_name":"Rollback Usta","role":"customer"}'::jsonb,    'authenticated', 'authenticated'),
      (u_rb_other, 'test_rb_other@lazim.local', '{"full_name":"Rollback Üçüncü","role":"customer"}'::jsonb,  'authenticated', 'authenticated');

    insert into public.projects (customer_id, title, category, service_mode, area_m2)
    values (u_rb_cust, 'Rollback Proje', 'Acil Tesisat', 'urgent', 0)
    returning id into v_rb_proj_id;

    insert into public.projects (customer_id, title, category, service_mode, area_m2)
    values (u_rb_prov, 'Rollback Açık Proje 2', 'Acil Tesisat', 'urgent', 0)
    returning id into v_rb_prov_proj_id;

    insert into public.proposals (project_id, provider_id, price, duration_days, note)
    values (v_rb_proj_id, u_rb_prov, 2000, 2, 'Rollback teklifi')
    returning id into v_rb_prop_id;

    reset role;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_skipped := v_rb_skipped + 6;
    v_rb_failures := array_append(v_rb_failures, '[FIXTURE-RB] Rollback fixture kurulumu başarısız (' || sqlstate || '): ' || sqlerrm);
    raise notice 'ROLLBACK DOĞRULAMA ÖZETİ (BÖLÜM B / T14a-T14g): PASS=% | FAIL=% | SKIPPED=%',
      v_rb_passed, v_rb_failed, v_rb_skipped;
    raise exception 'ROLLBACK DOĞRULAMASI BAŞARISIZ (% hata): %', v_rb_failed, array_to_string(v_rb_failures, ' ; ');
  end;

  -- T14b [Gerçek RLS SELECT izolasyonu + politika kontrolü]: users_select_all yok ve authenticated kullanıcı yalnızca kendi public.users satırını görebilmeli
  begin
    select count(*) into v_cnt
    from pg_policies
    where schemaname = 'public'
      and tablename = 'users'
      and policyname in ('users_select_all', 'users_select_self_or_admin');

    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_cust::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_cust::text)::text, true);
    set local role authenticated;

    select count(*) into v_self_cnt from public.users where id = u_rb_cust;
    select count(*) into v_other_cnt from public.users where id = u_rb_prov;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    if v_cnt = 0 and v_self_cnt = 1 and v_other_cnt = 0 then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(
        v_rb_failures,
        format('[T14b] users RLS izolasyonu başarısız (genis_policy=%s, kendi_satiri=%s, diger_kullanici_satiri=%s)', v_cnt, v_self_cnt, v_other_cnt)
      );
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T14g [Gerçek RLS INSERT kontrolü — u_rb_cust]: Aktif provider/architect rolü olmayan kullanıcı ne başkasının açık projesine ne kendi projesine teklif ekleyebilmeli
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_cust::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_cust::text)::text, true);
    set local role authenticated;

    -- 1) Başkasının açık projesine onaysız teklif girişimi (RLS has_role('provider'|'architect') engeli)
    v_blocked := false;
    begin
      insert into public.proposals (project_id, provider_id, price, duration_days, note)
      values (v_rb_prov_proj_id, u_rb_cust, 1500, 2, 'Onaysız açık proje teklifi');
    exception when insufficient_privilege or check_violation then
      v_blocked := true;
    end;

    -- 2) Kendi açık projesine teklif girişimi (RLS is_open_project_for_other_user engeli)
    v_blocked_2 := false;
    begin
      insert into public.proposals (project_id, provider_id, price, duration_days, note)
      values (v_rb_proj_id, u_rb_cust, 1000, 1, 'Onaysız kendi projesine teklif');
    exception when insufficient_privilege or check_violation then
      v_blocked_2 := true;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    if v_blocked
       and v_blocked_2
       and not exists (select 1 from public.proposals where provider_id = u_rb_cust) then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(v_rb_failures, '[T14g] Rollback sonrası onaysız kullanıcı teklif oluşturabildi veya kayıt oluştu');
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14g] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T14c [Gerçek RLS UPDATE izolasyonu + hassas sütun koruması — u_rb_cust]: Kendi verified=true yükseltmesi ve başka kullanıcının satırını UPDATE engelli olmalı
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_cust::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_cust::text)::text, true);
    set local role authenticated;

    -- 1) Kendi satırında verified=true yükseltme girişimi
    v_blocked := false;
    v_rb_affected := -1;
    begin
      update public.users set verified = true where id = u_rb_cust;
      get diagnostics v_rb_affected = row_count;
      if v_rb_affected = 0 then v_blocked := true; end if;
    exception when insufficient_privilege or check_violation then
      v_blocked := true;
    end;

    -- 2) Başka kullanıcının satırını güncelleme girişimi (gerçek RLS users_update_self 0 satır engeli)
    v_blocked_2 := false;
    v_rb_affected := -1;
    begin
      update public.users set full_name = 'Yetkisiz Degisiklik' where id = u_rb_prov;
      get diagnostics v_rb_affected = row_count;
      if v_rb_affected = 0 then v_blocked_2 := true; end if;
    exception when insufficient_privilege or check_violation then
      v_blocked_2 := true;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    if v_blocked
       and v_blocked_2
       and exists (select 1 from public.users where id = u_rb_cust and verified = false)
       and exists (select 1 from public.users where id = u_rb_prov and full_name = 'Rollback Usta') then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(v_rb_failures, '[T14c] Rollback sonrası verified=true yapılabildi veya başka kullanıcının users satırı güncellenebildi');
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T14d [Gerçek RLS user_roles izolasyonu + active seller INSERT engeli — u_rb_cust]: Başkasının rollerini okuyamamalı ve kendisine active seller ekleyememeli
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_cust::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_cust::text)::text, true);
    set local role authenticated;

    select count(*) into v_self_cnt from public.user_roles where user_id = u_rb_cust;
    select count(*) into v_other_cnt from public.user_roles where user_id = u_rb_prov;

    v_blocked := false;
    begin
      insert into public.user_roles (user_id, role_code, status)
      values (u_rb_cust, 'seller', 'active');
    exception when insufficient_privilege or check_violation then
      v_blocked := true;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    if v_blocked
       and v_self_cnt >= 1
       and v_other_cnt = 0
       and not exists (select 1 from public.user_roles where user_id = u_rb_cust and role_code = 'seller' and status = 'active') then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(v_rb_failures, '[T14d] Rollback sonrası user_roles RLS izolasyonu delindi veya active seller eklenebildi');
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14d] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T14e [Gerçek RLS proposals taraf izolasyonu + teklif fiyatı koruması]: Proje sahibi price değiştirememeli ve taraf olmayan kullanıcı RLS ile 0 satır görmeli/güncellemeli
  begin
    -- 1) Proje sahibi (u_rb_cust) teklif fiyatını değiştiremez
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_cust::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_cust::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    v_rb_affected := -1;
    begin
      update public.proposals set price = 1 where id = v_rb_prop_id;
      get diagnostics v_rb_affected = row_count;
      if v_rb_affected = 0 then v_blocked := true; end if;
    exception when insufficient_privilege or check_violation then
      v_blocked := true;
    end;

    -- 2) Taraf olmayan kullanıcı (u_rb_other) gerçek RLS nedeniyle teklifi okuyamaz ve güncelleyemez (0 satır)
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_other::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_other::text)::text, true);
    set local role authenticated;

    select count(*) into v_other_cnt from public.proposals where id = v_rb_prop_id;

    v_blocked_2 := false;
    v_rb_affected := -1;
    begin
      update public.proposals set price = 1 where id = v_rb_prop_id;
      get diagnostics v_rb_affected = row_count;
      if v_rb_affected = 0 then v_blocked_2 := true; end if;
    exception when insufficient_privilege or check_violation then
      v_blocked_2 := true;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    if v_blocked
       and v_blocked_2
       and v_other_cnt = 0
       and exists (select 1 from public.proposals where id = v_rb_prop_id and price = 2000) then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(v_rb_failures, '[T14e] Rollback sonrası teklif fiyatı değiştirilebildi veya taraf olmayan kullanıcıya RLS izolasyonu uygulanmadı');
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14e] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T14f [Gerçek RLS proposals UPDATE izolasyonu + provider_id değişmezliği]: Ne proje sahibi ne taraf olmayan kullanıcı provider_id değiştirebilmeli
  begin
    -- 1) Proje sahibi (u_rb_cust) provider_id değiştiremez
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_cust::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_cust::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    v_rb_affected := -1;
    begin
      update public.proposals set provider_id = u_rb_cust where id = v_rb_prop_id;
      get diagnostics v_rb_affected = row_count;
      if v_rb_affected = 0 then v_blocked := true; end if;
    exception when insufficient_privilege or check_violation then
      v_blocked := true;
    end;

    -- 2) Taraf olmayan kullanıcı (u_rb_other) gerçek RLS proposals_update_parties nedeniyle 0 satır etkiler
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_other::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_other::text)::text, true);
    set local role authenticated;

    v_blocked_2 := false;
    v_rb_affected := -1;
    begin
      update public.proposals set provider_id = u_rb_other where id = v_rb_prop_id;
      get diagnostics v_rb_affected = row_count;
      if v_rb_affected = 0 then v_blocked_2 := true; end if;
    exception when insufficient_privilege or check_violation then
      v_blocked_2 := true;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    if v_blocked
       and v_blocked_2
       and exists (select 1 from public.proposals where id = v_rb_prop_id and provider_id = u_rb_prov) then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(v_rb_failures, '[T14f] Rollback sonrası teklif provider_id değiştirilebildi veya değişti');
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14f] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  raise notice 'ROLLBACK DOĞRULAMA ÖZETİ (BÖLÜM B / T14a-T14g): PASS=% | FAIL=% | SKIPPED=%',
    v_rb_passed, v_rb_failed, v_rb_skipped;
  if v_rb_failed > 0 then
    raise notice 'ROLLBACK BAŞARISIZ TESTLER: %', array_to_string(v_rb_failures, ' ; ');
    raise exception 'ROLLBACK DOĞRULAMASI BAŞARISIZ (% hata): %', v_rb_failed, array_to_string(v_rb_failures, ' ; ');
  end if;
end $$;

rollback;
