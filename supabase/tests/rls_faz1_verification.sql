-- ============================================================================
-- LAZIM — FAZ 1 / GRUP 1 RLS, ROL ONAYI, RATING, CAD, MESAJ VE ROLLBACK TESTİ (v1.14)
--
-- Kapsam:
--   - Bölüm A: Normal 001 + 002 + 003 doğrulama testleri (T1–T13, T15–T18j)
--   - Bölüm B: Rollback (002_003_faz1_rollback.sql) profili doğrulaması (T14a–T14g)
--
-- Özellikler:
--   - Tek bağımsız `DO $$ ... END $$;` (dış `BEGIN` / `ROLLBACK` açmadan) içinde
--     Bölüm A (P9001) ve Bölüm B (P9002) iki izole alt-transaction (SAVEPOINT)
--     olarak çalışır; tüm DB/rol/JWT değişiklikleri her iki bölüm sonunda
--     koşulsuz geri alınır.
--   - `psql -v ON_ERROR_STOP=1` veya etkileşimli oturumda FAIL oluştuğunda
--     en sondaki `RAISE EXCEPTION` örtük transaction'ı doğrudan geri alır;
--     açık/bozuk (aborted) transaction bırakmaz ve iki bölümün de özetini üretir.
--   - Güvenlik engeli testleri yalnızca SQLSTATE 42501 (ve UPDATE/DELETE için 0
--     satır) kabul eder; ilgisiz 23514 CHECK / 23503 FK hataları PASS sayılmaz.
--     Gerçek CHECK/UNIQUE testleri (T7a, T7c, T13, T16g) yalnızca beklenen
--     23514 / 23502 / 23505 kodlarını kabul eder.
--   - Atlanan (SKIPPED) testler PASS sayısına ASLA eklenmez.
-- ============================================================================

do $$
declare
  v_a_failed   integer := 0;
  v_a_failures text[]  := array[]::text[];
  v_b_failed   integer := 0;
  v_b_failures text[]  := array[]::text[];
begin
  -- ==========================================================================
  -- BÖLÜM A: 001 + 002 + 003 SONRASI DOĞRULAMA TESTLERİ (T1–T13, T15–T18j)
  -- ==========================================================================
  begin
    declare
      u_cust_a             uuid := '11111111-1111-4111-8111-111111111111';
      u_cust_b             uuid := '22222222-2222-4222-8222-222222222222';
      u_prov_1             uuid := '33333333-3333-4333-8333-333333333333';
      u_prov_2             uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
      u_admin_1            uuid := '44444444-4444-4444-8444-444444444444';
      u_leg_prov           uuid := '55555555-5555-4555-8555-555555555555';
      u_leg_sell           uuid := '66666666-6666-4666-8666-666666666666';
      u_leg_arch           uuid := '77777777-7777-4777-8777-777777777777';
      u_leg_prov_ver       uuid := '88888888-8888-4888-8888-888888888888';
      v_proj_id            uuid;
      v_cad_proj_id        uuid;
      v_self_proj_id       uuid;
      v_prop_id            uuid;
      v_self_prop_id       uuid;
      v_studio_id          uuid;
      v_rev_id             uuid;
      v_msg_id             uuid;
      v_anon_open_proj_id   uuid;
      v_anon_closed_proj_id uuid;
      v_anon_open_cnt       integer;
      v_anon_closed_cnt     integer;
      v_t18i_pre_ok         boolean;
      v_t18j_behav_ok       boolean;
      v_p1_exp_avg          numeric(3,2);
      v_p1_exp_cnt          integer;
      v_p2_exp_avg          numeric(3,2);
      v_p2_exp_cnt          integer;
      v_p1_pre_ok           boolean;
      v_p2_pre_ok           boolean;
      v_cad_json            jsonb;
      v_3d_json            jsonb;
      v_cnt                integer;
      v_affected           integer;
      v_blocked            boolean;
      v_cad_blocked        boolean;
      v_3d_blocked         boolean;
      v_is_rollback_env    boolean;
      v_admin_approve_oid  regprocedure;
      v_admin_approve_exec boolean;
      v_has_pii            boolean;
      v_priv_check         boolean;
      v_t10a_ok            boolean := false;
      v_seller_ok          boolean := false;
      v_orig_ts            timestamptz;
      v_orig_extra         text;
      v_unexpected_cols    text;
      v_missing_cols       text;
      u_leg_adm_only       uuid := 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
      u_leg_adm_cust       uuid := 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
      u_leg_adm_unver      uuid := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
      v_passed             integer := 0;
      v_failed             integer := 0;
      v_skipped            integer := 0;
      v_failures           text[]  := array[]::text[];
    begin
      -- Rollback profili tespiti: 002_003_faz1_rollback.sql uygulanmış veritabanında
      -- normal 001+002+003 profiline özgü Bölüm A testleri atlanıp Bölüm B'ye geçilir.
      -- admin_approve_user_role eksik/imzası değişmişse to_regprocedure ile güvenli kontrol yapılır.
      v_admin_approve_oid := to_regprocedure('public.admin_approve_user_role(uuid, text, boolean)');
      v_admin_approve_exec := case
        when v_admin_approve_oid is not null
          then has_function_privilege('authenticated', v_admin_approve_oid, 'EXECUTE')
        else false
      end;

      select (
        exists (
          select 1 from pg_policies
          where schemaname = 'public' and tablename = 'users' and policyname = 'users_select_self_only'
        )
        and exists (
          select 1 from pg_policies
          where schemaname = 'public' and tablename = 'user_roles' and policyname = 'user_roles_select_self_only'
        )
        and not exists (
          select 1 from pg_policies
          where schemaname = 'public' and tablename = 'users' and policyname = 'users_select_self_or_admin'
        )
        and v_admin_approve_oid is not null
        and not v_admin_approve_exec
      ) into v_is_rollback_env;

      if v_is_rollback_env then
        raise notice 'BÖLÜM A ÖZETİ: PASS=0 | FAIL=0 | SKIPPED=ALL (BEKLENEN DAVRANIŞ: Rollback profili tespit edildi; normal 001+002+003 profiline özgü Bölüm A testleri atlandı, Bölüm B rollback doğrulamasına geçiliyor).';
        raise exception using errcode = 'P9001', message = '__LAZIM_PART_A_CLEANUP__';
      end if;

      -- 0. Fixture kurulumu — kontrollü hata yakalama [Rol: postgres]
      begin
        reset role;
        perform set_config('request.jwt.claim.role', '', true);
        perform set_config('request.jwt.claim.sub', '', true);
        perform set_config('request.jwt.claims', '', true);
        insert into auth.users (id, email, raw_user_meta_data, aud, role)
        values
          (u_cust_a,  'test_cust_a@lazim.local',  '{"full_name":"Test Müşteri A","role":"customer"}'::jsonb, 'authenticated', 'authenticated'),
          (u_cust_b,  'test_cust_b@lazim.local',  '{"full_name":"Test Müşteri B","role":"customer"}'::jsonb, 'authenticated', 'authenticated'),
          (u_prov_1,  'test_prov_1@lazim.local',  '{"full_name":"Test Usta 1","role":"provider"}'::jsonb,    'authenticated', 'authenticated'),
          (u_prov_2,  'test_prov_2@lazim.local',  '{"full_name":"Test Usta 2","role":"provider"}'::jsonb,    'authenticated', 'authenticated'),
          (u_admin_1, 'test_admin_1@lazim.local', '{"full_name":"Test Admin","role":"admin"}'::jsonb,        'authenticated', 'authenticated');
      exception when others then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[FIXTURE-0] auth.users fixture kurulumu başarısız (' || sqlstate || '): ' || sqlerrm);
        raise notice 'BÖLÜM A ÖZETİ: PASS=0 | FAIL=% | SKIPPED=ALL (Temel kullanıcı fixture kurulamadı).', v_failed;
        v_a_failed := v_failed;
        v_a_failures := v_failures;
        raise exception using errcode = 'P9001', message = '__LAZIM_PART_A_CLEANUP__';
      end;

  -- T1a [Yetkili DB Rolü: postgres]: Kayıt metadata ile admin atanamaz
  begin
    if exists (select 1 from public.user_roles where user_id = u_admin_1 and role_code = 'admin') then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T1a] Kayıt metadata ile admin rolü atandı');
    else
      v_passed := v_passed + 1;
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T1a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T1b [Yetkili DB Rolü: postgres]: Yeni provider kaydı pending başlamalı
  begin
    if not exists (select 1 from public.user_roles where user_id = u_prov_1 and role_code = 'provider' and status = 'pending') then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T1b] Yeni provider kaydı pending statüsünde başlamadı');
    else
      v_passed := v_passed + 1;
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T1b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T1c–T1e [Yetkili DB Rolü: postgres]: Gerçek 002 legacy aktarım doğrulaması (0 = SKIPPED, 1..3 = FAIL, 4 = Doğrula)
  begin
    select count(*) into v_cnt
    from public.users
    where id in (u_leg_prov, u_leg_sell, u_leg_arch, u_leg_prov_ver);

    if v_cnt = 0 then
      v_skipped := v_skipped + 4;
      raise notice 'SKIPPED [T1c, T1d-1, T1d-2, T1e]: Legacy seed kullanıcıları (u_leg_*) mevcut değil; simülasyon yapılmadı ve PASS sayısına eklenmedi.';
    elsif v_cnt <> 4 then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T1-seed] Kısmi legacy seed tespit edildi (' || v_cnt || ' / 4)');
    else
      if exists (select 1 from public.users where id in (u_leg_prov, u_leg_sell, u_leg_arch) and coalesce(verified, false) = true) then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T1c-pre] Seed u_leg_prov/sell/arch verified=false olmalıydı');
      end if;
      if not exists (select 1 from public.users where id = u_leg_prov_ver and verified = true) then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T1e-pre] Seed u_leg_prov_ver verified=true olmalıydı');
      end if;

      if not exists (select 1 from public.user_roles where user_id = u_leg_prov and role_code = 'provider' and status = 'pending')
         or exists (select 1 from public.user_roles where user_id = u_leg_prov and role_code = 'provider' and status = 'active') then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T1c] u_leg_prov (verified=false) provider rolü pending olmalıydı');
      else
        v_passed := v_passed + 1;
      end if;

      if not exists (select 1 from public.user_roles where user_id = u_leg_sell and role_code = 'seller' and status = 'pending')
         or exists (select 1 from public.user_roles where user_id = u_leg_sell and role_code = 'seller' and status = 'active') then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T1d-1] u_leg_sell (verified=false) seller rolü pending olmalıydı');
      else
        v_passed := v_passed + 1;
      end if;

      if not exists (select 1 from public.user_roles where user_id = u_leg_arch and role_code = 'architect' and status = 'pending')
         or exists (select 1 from public.user_roles where user_id = u_leg_arch and role_code = 'architect' and status = 'active') then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T1d-2] u_leg_arch (verified=false) architect rolü pending olmalıydı');
      else
        v_passed := v_passed + 1;
      end if;

      if not exists (select 1 from public.user_roles where user_id = u_leg_prov_ver and role_code = 'provider' and status = 'active') then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T1e] u_leg_prov_ver (verified=true) provider rolü active olmalıydı');
      else
        v_passed := v_passed + 1;
      end if;
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T1c-T1e] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T1f-invariant [Yetkili DB Rolü: postgres]: Gerçek 002 migrasyonu sonrası TÜM mevcut kullanıcılar için
  --               3 tablo tutarlılığı (users.role = active is_primary user_roles = user_profiles.primary_role)
  begin
    reset role;
    select count(*) into v_cnt
    from public.users u
    left join public.user_roles ur
      on ur.user_id = u.id and ur.is_primary = true and ur.status = 'active'
    left join public.user_profiles up
      on up.user_id = u.id
    where ur.role_code is distinct from u.role
       or up.primary_role is distinct from u.role;

    if v_cnt = 0 then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T1f-invariant] Gerçek DB kullanıcılarında ' || v_cnt || ' adet 3 tablo rol tutarsızlığı bulundu');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T1f-invariant] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T1f-1 / T1f-2 / T1f-3 [İzole Mantık Doğrulaması — postgres]: Legacy admin birincil rol 3'lü tutarlılık senaryoları
  --   Not: Gerçek 002 çalıştırması öncesi önceden seed edilmiş legacy admin varsa T1f-invariant zaten
  --   gerçek sonucu doğrular; bu blok ise 002 Adım B0–B4 hizalama mantığını 3 uç senaryoda izole test eder.
  --   T1f-1: Customer rolü OLMAYAN eski aktif admin -> admin is_primary=true, 3 tablo tutarlı, migration çökmez
  --   T1f-2: Customer rolü OLAN eski aktif admin -> admin is_primary=true, 3 tablo tutarlı
  --   T1f-3: Onaysız legacy users.role='admin' -> admin YETKİSİ VERİLMEZ, customer primary olur, 3 tablo tutarlı
  begin
    reset role;
    insert into auth.users (id, email, raw_user_meta_data, aud, role)
    values
      (u_leg_adm_only,  'leg_adm_only@lazim.local',  '{"full_name":"Legacy Admin Only","role":"customer"}'::jsonb,  'authenticated', 'authenticated'),
      (u_leg_adm_cust,  'leg_adm_cust@lazim.local',  '{"full_name":"Legacy Admin Cust","role":"customer"}'::jsonb,  'authenticated', 'authenticated'),
      (u_leg_adm_unver, 'leg_adm_unver@lazim.local', '{"full_name":"Legacy Admin Unver","role":"customer"}'::jsonb, 'authenticated', 'authenticated');

    -- Önceden var olan legacy durumları hazırla:
    -- 1) u_leg_adm_only: users.role='admin', yalnızca aktif admin rolü var (is_primary=false, customer yok)
    delete from public.user_roles where user_id = u_leg_adm_only;
    insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
    values (u_leg_adm_only, 'admin', 'active', false, now());
    update public.users set role = 'admin' where id = u_leg_adm_only;

    -- 2) u_leg_adm_cust: users.role='admin', aktif admin + aktif customer var (ikisi de is_primary=false)
    update public.user_roles set is_primary = false where user_id = u_leg_adm_cust;
    insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
    values (u_leg_adm_cust, 'admin', 'active', false, now());
    update public.users set role = 'admin' where id = u_leg_adm_cust;

    -- 3) u_leg_adm_unver: users.role='admin', user_roles içinde aktif admin YOK
    delete from public.user_roles where user_id = u_leg_adm_unver;
    update public.users set role = 'admin' where id = u_leg_adm_unver;

    -- 002 Adım B0–B4 hizalama mantığını bu 3 legacy admin kaydına uygula
    insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
    select u.id, 'customer', 'active', false, now()
    from public.users u
    where u.id in (u_leg_adm_only, u_leg_adm_cust, u_leg_adm_unver)
      and u.role = 'admin'
      and not exists (
        select 1 from public.user_roles ur
        where ur.user_id = u.id and ur.role_code = 'admin' and ur.status = 'active'
      )
    on conflict (user_id, role_code) do nothing;

    update public.users u
    set role = 'customer'
    where u.id in (u_leg_adm_only, u_leg_adm_cust, u_leg_adm_unver)
      and u.role = 'admin'
      and not exists (
        select 1 from public.user_roles ur
        where ur.user_id = u.id and ur.role_code = 'admin' and ur.status = 'active'
      );

    update public.user_roles ur
    set is_primary = true
    from public.users u
    where ur.user_id = u.id
      and u.id in (u_leg_adm_only, u_leg_adm_cust, u_leg_adm_unver)
      and ur.role_code = u.role
      and ur.status = 'active'
      and not exists (
        select 1 from public.user_roles ur2
        where ur2.user_id = u.id and ur2.is_primary = true
      );

    update public.users u
    set role = ur.role_code
    from public.user_roles ur
    where ur.user_id = u.id
      and u.id in (u_leg_adm_only, u_leg_adm_cust, u_leg_adm_unver)
      and ur.is_primary = true
      and ur.status = 'active'
      and u.role is distinct from ur.role_code;

    -- T1f-1 doğrulaması: customer rolü olmayan eski aktif admin
    if exists (select 1 from public.user_roles where user_id = u_leg_adm_only and role_code = 'admin' and status = 'active' and is_primary = true)
       and exists (select 1 from public.users where id = u_leg_adm_only and role = 'admin')
       and exists (select 1 from public.user_profiles where user_id = u_leg_adm_only and primary_role = 'admin') then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T1f-1] Customer rolü olmayan eski aktif admin 3 tablo tutarlılığı sağlanamadı');
    end if;

    -- T1f-2 doğrulaması: customer rolü olan eski aktif admin
    if exists (select 1 from public.user_roles where user_id = u_leg_adm_cust and role_code = 'admin' and status = 'active' and is_primary = true)
       and exists (select 1 from public.users where id = u_leg_adm_cust and role = 'admin')
       and exists (select 1 from public.user_profiles where user_id = u_leg_adm_cust and primary_role = 'admin') then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T1f-2] Customer rolü olan eski aktif admin 3 tablo tutarlılığı sağlanamadı');
    end if;

    -- T1f-3 doğrulaması: onaysız legacy admin otomatik admin yetkisi kazanmamalı
    if not exists (select 1 from public.user_roles where user_id = u_leg_adm_unver and role_code = 'admin')
       and exists (select 1 from public.user_roles where user_id = u_leg_adm_unver and role_code = 'customer' and status = 'active' and is_primary = true)
       and exists (select 1 from public.users where id = u_leg_adm_unver and role = 'customer')
       and exists (select 1 from public.user_profiles where user_id = u_leg_adm_unver and primary_role = 'customer') then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T1f-3] Onaysız legacy admin yanlışlıkla admin yetkisi kazandı veya 3 tablo tutarlılığı bozuldu');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T1f] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- Admin rolünü yalnızca sunucu yetkisiyle test adminine ver ve beklenen durumu doğrula [Rol: postgres]
  begin
    reset role;
    insert into public.user_roles (user_id, role_code, status, is_primary, verified_at)
    values (u_admin_1, 'admin', 'active', false, now())
    on conflict (user_id, role_code) do nothing;

    if not exists (
      select 1 from public.user_roles
      where user_id = u_admin_1 and role_code = 'admin' and status = 'active'
    ) then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[FIXTURE-ADMIN] u_admin_1 aktif admin rolü beklenen durumda değil');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[FIXTURE-ADMIN] Admin fixture kurulumu başarısız (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T2a [Yetkili DB Rolü: postgres]: user_profiles tablosunda hiçbir hassas/PII sütunu olmamalı
  begin
    select exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'user_profiles'
        and column_name in (
          'email', 'phone', 'phone_number', 'mobile', 'password', 'encrypted_password',
          'raw_user_meta_data', 'raw_app_meta_data', 'token', 'secret', 'tc_no', 'iban', 'address'
        )
    ) into v_has_pii;
    if v_has_pii then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T2a] user_profiles içinde PII/hassas sütun tespit edildi');
    else
      v_passed := v_passed + 1;
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T2a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T2b [Yetkili DB Rolü: postgres]: user_profiles tam 17 sütun beyaz liste (allowlist) envanteri
  --     (CREATE TABLE IF NOT EXISTS kaynaklı beklenmeyen ek sütunları da tespit eder)
  begin
    select string_agg(column_name, ', ' order by column_name)
    into v_unexpected_cols
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'user_profiles'
      and column_name <> all (array[
        'user_id', 'primary_role', 'full_name', 'city', 'district', 'trade',
        'company_name', 'bio', 'years_exp', 'price_range', 'verified',
        'avatar_url', 'rating_avg', 'review_count', 'is_on_duty',
        'created_at', 'updated_at'
      ]);

    select string_agg(exp_col, ', ' order by exp_col)
    into v_missing_cols
    from unnest(array[
      'user_id', 'primary_role', 'full_name', 'city', 'district', 'trade',
      'company_name', 'bio', 'years_exp', 'price_range', 'verified',
      'avatar_url', 'rating_avg', 'review_count', 'is_on_duty',
      'created_at', 'updated_at'
    ]) as exp_col
    where not exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'user_profiles'
        and column_name = exp_col
    );

    if v_unexpected_cols is not null then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T2b] user_profiles tablosunda beklenmeyen ek sütun(lar): ' || v_unexpected_cols);
    elsif v_missing_cols is not null then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T2b] user_profiles tablosunda eksik sütun(lar): ' || v_missing_cols);
    else
      v_passed := v_passed + 1;
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T2b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- Açık proje fixture'ı [Rol: postgres]
  insert into public.projects (customer_id, title, category, service_mode, area_m2, status)
  values (u_cust_a, 'Açık Anon Proje Testi', 'Tadilat', 'cad', 25, 'open');

  -- T3a/T3b/T3c [Rol: anon]
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'anon', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;

    v_blocked := false;
    begin
      execute 'select count(*) from public.users' into v_cnt;
    exception when insufficient_privilege then
      v_blocked := true;
    end;
    if v_blocked then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T3a] anon rolü public.users okuyabildi');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T3a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'anon', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;

    select count(*) into v_cnt from public.user_profiles where user_id = u_prov_1;
    if v_cnt = 1 then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T3b] anon rolü public.user_profiles okuyamadı');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T3b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'anon', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;

    select count(*) into v_cnt from public.projects where status = 'open';
    if v_cnt >= 1 then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T3c] anon rolü açık public.projects okuyamadı');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T3c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T4a/T4b [Normal authenticated kullanıcı: u_cust_a]
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    if (select count(*) from public.users where id = u_cust_a) = 1 then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T4a] Customer A kendi users satırını göremedi');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T4a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    if (select count(*) from public.users where id = u_cust_b) = 0 then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T4b] Customer A, Customer B users satırını görebildi (PII sızıntısı)');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T4b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T5a/T5b/T5c/T5d [Normal authenticated kullanıcı: u_cust_a]
  --   Her yetkisiz UPDATE testinde yalnızca 42501 veya RLS 0-satır engeli kabul edilir
  --   (23514 CHECK hatası PASS sayılmaz) VE işlem sonrasında ilgili alanın değişmediği doğrulanır.
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    v_affected := -1;
    begin
      update public.users set verified = true where id = u_cust_a;
      get diagnostics v_affected = row_count;
      if v_affected = 0 then v_blocked := true; end if;
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    if v_blocked and exists (select 1 from public.users where id = u_cust_a and verified = false) then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T5a] Normal kullanıcı verified=true yapabildi veya veri değişti');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T5a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    v_affected := -1;
    begin
      update public.users set role = 'admin' where id = u_cust_a;
      get diagnostics v_affected = row_count;
      if v_affected = 0 then v_blocked := true; end if;
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    if v_blocked and exists (select 1 from public.users where id = u_cust_a and role = 'customer') then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T5b] Normal kullanıcı users.role=admin yapabildi veya veri değişti');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T5b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    v_affected := -1;
    begin
      update public.users set role = 'seller' where id = u_cust_a;
      get diagnostics v_affected = row_count;
      if v_affected = 0 then v_blocked := true; end if;
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    if v_blocked and exists (select 1 from public.users where id = u_cust_a and role = 'customer') then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T5c] Normal kullanıcı onaysız seller rolüne geçebildi veya veri değişti');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T5c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T5d [Normal authenticated kullanıcı: u_cust_a — Sahte dahili rating GUC denemesi]: rating_avg/review_count değiştirilememeli (yalnızca 42501 veya 0 satır)
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    perform set_config('app.lazim_internal_rating_target', u_cust_a::text, true);
    v_blocked := false;
    v_affected := -1;
    begin
      update public.users set rating_avg = 5.00, review_count = 99 where id = u_cust_a;
      get diagnostics v_affected = row_count;
      if v_affected = 0 then v_blocked := true; end if;
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    perform set_config('app.lazim_internal_rating_target', '', true);
    if v_blocked and exists (select 1 from public.users where id = u_cust_a and rating_avg = 0 and review_count = 0) then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T5d] Sahte rating GUC ile rating_avg/review_count değiştirilebildi');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T5d] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T6a/T6b/T6c [Normal authenticated kullanıcı: u_cust_a — yalnızca 42501]
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    begin
      insert into public.user_roles (user_id, role_code, status) values (u_cust_a, 'admin', 'active');
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    if v_blocked and not exists (select 1 from public.user_roles where user_id = u_cust_a and role_code = 'admin') then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T6a] Normal kullanıcı admin rolü ekleyebildi veya kayıt oluştu');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T6a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    begin
      insert into public.user_roles (user_id, role_code, status) values (u_cust_a, 'seller', 'active');
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    if v_blocked and not exists (select 1 from public.user_roles where user_id = u_cust_a and role_code = 'seller' and status = 'active') then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T6b] Normal kullanıcı doğrudan active seller olabildi veya kayıt oluştu');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T6b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- Pending seller başvurusu fixture'ı (T6c/T6d-3/T6g/T6h için) [u_cust_a] — ON CONFLICT sonrası durum doğrulamalı
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    insert into public.user_roles (user_id, role_code, status, is_primary)
    values (u_cust_a, 'seller', 'pending', false)
    on conflict (user_id, role_code) do nothing;

    reset role;
    v_seller_ok := exists (
      select 1 from public.user_roles
      where user_id = u_cust_a and role_code = 'seller' and status = 'pending' and is_primary = false
    );
    if not v_seller_ok then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[FIXTURE-SELLER] u_cust_a pending seller kaydı beklenen durumda değil');
    end if;
  exception when others then
    v_seller_ok := false;
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[FIXTURE-SELLER] Pending seller fixture kurulumu başarısız (' || sqlstate || '): ' || sqlerrm);
  end;

  if not v_seller_ok then
    v_skipped := v_skipped + 1;
    raise notice 'SKIPPED [T6c]: Pending seller fixture (v_seller_ok) olmadığı için atlandı.';
  else
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      v_affected := -1;
      begin
        update public.user_roles set status = 'active' where user_id = u_cust_a and role_code = 'seller';
        get diagnostics v_affected = row_count;
        if v_affected = 0 then v_blocked := true; end if;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      if v_blocked and exists (select 1 from public.user_roles where user_id = u_cust_a and role_code = 'seller' and status = 'pending') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T6c] Normal kullanıcı kendi pending rolünü active yapabildi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T6c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;
  end if;

  -- T6d-1 [RLS Engeli — Başkasının admin satırı]: 0 satır etkilenmeli
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    delete from public.user_roles where user_id = u_admin_1 and role_code = 'admin';
    get diagnostics v_affected = row_count;
    if v_affected = 0 then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T6d-1/RLS] Normal kullanıcı başkasının admin rolünü silebildi');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T6d-1/RLS] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T6d-2 [RLS Engeli — Kendi suspended admin satırı]:
  --   Kök neden notu: RESET ROLE sonrasında current_setting('role', true) 'postgres' değil 'none'
  --   olur. Önceki testten kalan request.jwt.claim.role='authenticated' temizlenmezse
  --   private.is_privileged_session() içinde hem Dal 1a (active_role='postgres'), hem Dal 1b
  --   (active_role='none' AND jwt_role=''), hem Dal 3 (active_role='authenticated') FALSE döner ve
  --   protect_user_roles_mutations() admin satırı üzerinde 42501 fırlatır.
  --   Çözüm: Fixture INSERT ve temizlik DELETE adımlarında JWT claim'leri '' olarak temizlenir,
  --   mümkünse açıkça SET LOCAL ROLE postgres uygulanır ve private.is_privileged_session() = true
  --   olduğu varsayılmadan doğrulanır.
  begin
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    if exists (select 1 from pg_roles where rolname = 'postgres')
       and pg_has_role(current_user, 'postgres', 'MEMBER') then
      execute 'set local role postgres';
    elsif exists (select 1 from pg_roles where rolname = 'supabase_admin')
          and pg_has_role(current_user, 'supabase_admin', 'MEMBER') then
      execute 'set local role supabase_admin';
    end if;

    if not coalesce((select private.is_privileged_session()), false) then
      raise exception 'T6d-2 fixture için yetkili DB oturumu doğrulanamadı (session_user=%, current_user=%, role=%)',
        session_user, current_user, coalesce(nullif(current_setting('role', true), ''), 'none')
        using errcode = '42501';
    end if;

    insert into public.user_roles (user_id, role_code, status, is_primary)
    values (u_cust_a, 'admin', 'suspended', false) on conflict (user_id, role_code) do nothing;

    if not exists (select 1 from public.user_roles where user_id = u_cust_a and role_code = 'admin' and status = 'suspended') then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T6d-2/FIXTURE] u_cust_a suspended admin fixture beklenen durumda değil');
    else
      -- Normal kullanıcı RLS testi: authenticated rolü + u_cust_a JWT bağlamı
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      delete from public.user_roles where user_id = u_cust_a and role_code = 'admin';
      get diagnostics v_affected = row_count;

      -- Doğrulama için yetkili DB bağlamına geri dön
      reset role;
      perform set_config('request.jwt.claim.role', '', true);
      perform set_config('request.jwt.claim.sub', '', true);
      perform set_config('request.jwt.claims', '', true);
      if exists (select 1 from pg_roles where rolname = 'postgres')
         and pg_has_role(current_user, 'postgres', 'MEMBER') then
        execute 'set local role postgres';
      elsif exists (select 1 from pg_roles where rolname = 'supabase_admin')
            and pg_has_role(current_user, 'supabase_admin', 'MEMBER') then
        execute 'set local role supabase_admin';
      end if;

      if v_affected = 0 and exists (select 1 from public.user_roles where user_id = u_cust_a and role_code = 'admin' and status = 'suspended') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T6d-2/RLS] Normal kullanıcı kendi suspended admin satırını silebildi');
      end if;
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T6d-2/RLS] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T6d-2 temizliği: doğrulanmış yetkili DB bağlamında (postgres + boş JWT) çalıştırılır
  begin
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    if exists (select 1 from pg_roles where rolname = 'postgres')
       and pg_has_role(current_user, 'postgres', 'MEMBER') then
      execute 'set local role postgres';
    elsif exists (select 1 from pg_roles where rolname = 'supabase_admin')
          and pg_has_role(current_user, 'supabase_admin', 'MEMBER') then
      execute 'set local role supabase_admin';
    end if;

    if not coalesce((select private.is_privileged_session()), false) then
      raise exception 'T6d-2 temizliği için yetkili DB oturumu doğrulanamadı (session_user=%, current_user=%, role=%)',
        session_user, current_user, coalesce(nullif(current_setting('role', true), ''), 'none')
        using errcode = '42501';
    end if;

    delete from public.user_roles where user_id = u_cust_a and role_code = 'admin';
    reset role;
  exception when others then
    reset role;
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T6d-2/CLEANUP] Suspended admin fixture temizliği başarısız (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T6d-3 [Trigger/RLS Engeli — 42501 veya 0 satır + gerçek durum doğrulaması]
  if not v_seller_ok then
    v_skipped := v_skipped + 1;
    raise notice 'SKIPPED [T6d-3]: Pending seller fixture (v_seller_ok) olmadığı için atlandı.';
  else
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      v_affected := -1;
      begin
        update public.user_roles set status = 'active' where user_id = u_cust_a and role_code = 'seller';
        get diagnostics v_affected = row_count;
        if v_affected = 0 then v_blocked := true; end if;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      if v_blocked and exists (
        select 1 from public.user_roles where user_id = u_cust_a and role_code = 'seller' and status = 'pending'
      ) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T6d-3/Trigger] trg_user_roles_protect_mutations engellemedi veya status değişti');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T6d-3/Trigger] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;
  end if;

  -- T6e [Normal authenticated kullanıcı: u_cust_a]: Aktif/birincil customer rolü silinememeli
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    delete from public.user_roles where user_id = u_cust_a and role_code = 'customer';
    get diagnostics v_affected = row_count;
    reset role;
    if v_affected = 0 and exists (select 1 from public.user_roles where user_id = u_cust_a and role_code = 'customer' and status = 'active' and is_primary = true) then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T6e] Normal kullanıcı kendi aktif/birincil rolünü silebildi');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T6e] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T6f [Normal authenticated kullanıcı: u_cust_a]: Birincil rol kaldırılamamalı
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    v_affected := -1;
    begin
      update public.user_roles set is_primary = false where user_id = u_cust_a and role_code = 'customer';
      get diagnostics v_affected = row_count;
      if v_affected = 0 then v_blocked := true; end if;
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    if v_blocked and exists (select 1 from public.user_roles where user_id = u_cust_a and role_code = 'customer' and is_primary = true) then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T6f] Normal kullanıcı kendi birincil rolünü kaldırabildi');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T6f] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T6g & T6h [v_seller_ok bağımlılık korumalı]
  if not v_seller_ok then
    v_skipped := v_skipped + 2;
    raise notice 'SKIPPED [T6g, T6h]: Pending seller fixture (v_seller_ok) olmadığı için atlandı.';
  else
    -- T6g [Normal authenticated kullanıcı: u_cust_a]: Pending rol birincil yapılamamalı
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      v_affected := -1;
      begin
        update public.user_roles set is_primary = true where user_id = u_cust_a and role_code = 'seller';
        get diagnostics v_affected = row_count;
        if v_affected = 0 then v_blocked := true; end if;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      if v_blocked and exists (select 1 from public.user_roles where user_id = u_cust_a and role_code = 'seller' and is_primary = false and status = 'pending') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T6g] Pending rol is_primary=true yapılabildi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T6g] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T6h [Normal authenticated kullanıcı: u_cust_a]: Kendi bekleyen (pending) başvurusunu geri çekebilmeli
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      delete from public.user_roles where user_id = u_cust_a and role_code = 'seller';
      get diagnostics v_affected = row_count;
      reset role;
      if v_affected = 1 and not exists (select 1 from public.user_roles where user_id = u_cust_a and role_code = 'seller') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T6h] Normal kullanıcı kendi pending başvurusunu geri çekemedi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T6h] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;
  end if;

  -- T6i [Yetkili DB Rolü: postgres]: Tablo genelinde aktif olmayan birincil rol olmamalı
  begin
    reset role;
    if exists (select 1 from public.user_roles where is_primary = true and status <> 'active') then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T6i] Aktif olmayan birincil rol tespit edildi');
    else
      v_passed := v_passed + 1;
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T6i] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T13 [Normal authenticated kullanıcı: u_cust_a]: Mevcut users years_exp <= 70 CHECK kısıtı (23514) korunmalı + veri değişmemeli
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    begin
      update public.users set years_exp = 99 where id = u_cust_a;
    exception when check_violation then
      if sqlstate = '23514' then v_blocked := true; end if;
    end;
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    if v_blocked and not exists (select 1 from public.users where id = u_cust_a and years_exp = 99) then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T13] Mevcut users years_exp CHECK kısıtı (23514) kaybolmuş veya değer değişti');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T13] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T13d-invariant [Yetkili DB Rolü: postgres]: Gerçek 002 migrasyonu sonrası TÜM public.projects satırlarının
  --                service_mode / area_m2 kısıtına eksiksiz uyduğunun doğrulanması
  begin
    reset role;
    select count(*) into v_cnt
    from public.projects
    where service_mode is null
       or service_mode not in ('cad', 'urgent', 'home_service', 'service')
       or area_m2 is null
       or (service_mode = 'cad' and area_m2 <= 0)
       or (service_mode <> 'cad' and area_m2 < 0);

    if v_cnt = 0 then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T13d-invariant] Gerçek DB projelerinde ' || v_cnt || ' adet geçersiz service_mode/area_m2 satırı bulundu');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T13d-invariant] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T13d [İzole Dönüşüm Doğrulaması — postgres]: CAD netM2 ondalıklı ('25.50'), tam sayı ('25') ve geçersiz ('abc', '-5', '100000.00')
  --      değerlerinin standard_conforming_strings=on uyumlu [.] regex + CASE short-circuit ile güvenli dönüşüm testi
  begin
    reset role;
    with samples(raw_val, expected_num) as (
      values
        ('25.50',      25.50::numeric(7,2)),
        ('25',         25.00::numeric(7,2)),
        (' 42.75 ',    42.75::numeric(7,2)),
        ('99999.99',   99999.99::numeric(7,2)),
        ('0',          null::numeric(7,2)),
        ('-5',         null::numeric(7,2)),
        ('abc',        null::numeric(7,2)),
        ('25,50',      null::numeric(7,2)),
        ('100000.00',  null::numeric(7,2)),
        ('NaN',        null::numeric(7,2))
    ),
    evaluated as (
      select
        raw_val,
        expected_num,
        case
          when (
            case
              when btrim(raw_val) ~ '^[0-9]{1,5}([.][0-9]{1,2})?$'
                then btrim(raw_val)::numeric
              else null
            end
          ) > 0
          and (
            case
              when btrim(raw_val) ~ '^[0-9]{1,5}([.][0-9]{1,2})?$'
                then btrim(raw_val)::numeric
              else null
            end
          ) <= 99999.99
          then round(
            (case
              when btrim(raw_val) ~ '^[0-9]{1,5}([.][0-9]{1,2})?$'
                then btrim(raw_val)::numeric
              else null
            end),
            2
          )::numeric(7,2)
          else null
        end as actual_num
      from samples
    )
    select count(*) into v_cnt
    from evaluated
    where actual_num is distinct from expected_num;

    if v_cnt = 0 then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T13d] CAD netM2 regex/CASE dönüşümünde ' || v_cnt || ' örnek beklentiyle uyuşmadı');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T13d] Beklenmeyen SQL/cast hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T7a/T7c/T7b/T7d [Normal authenticated kullanıcı: u_cust_a]: CAD vs CAD dışı area_m2 kısıtları
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    begin
      insert into public.projects (customer_id, title, category, service_mode, area_m2)
      values (u_cust_a, 'Hatalı Sıfır m2 CAD', 'Tadilat', 'cad', 0);
    exception when check_violation then
      if sqlstate = '23514' then v_blocked := true; end if;
    end;
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    if v_blocked and not exists (select 1 from public.projects where customer_id = u_cust_a and title = 'Hatalı Sıfır m2 CAD') then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T7a] CAD projesinde area_m2=0 kabul edildi veya kayıt oluştu');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T7a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    begin
      insert into public.projects (customer_id, title, category, service_mode, area_m2)
      values (u_cust_a, 'Hatalı NULL m2 CAD', 'Tadilat', 'cad', null);
    exception when not_null_violation or check_violation then
      if sqlstate in ('23502', '23514') then v_blocked := true; end if;
    end;
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    if v_blocked and not exists (select 1 from public.projects where customer_id = u_cust_a and title = 'Hatalı NULL m2 CAD') then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T7c] CAD projesinde area_m2=NULL kabul edildi veya kayıt oluştu');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T7c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    v_proj_id := null;
    insert into public.projects (customer_id, title, category, service_mode, area_m2)
    values (u_cust_a, 'Acil Su Kaçağı Müdahale', 'Acil Tesisat', 'urgent', 0)
    returning id into v_proj_id;
    if v_proj_id is not null then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T7b] CAD dışı (area_m2=0) proje eklenemedi');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T7b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
    set local role authenticated;

    insert into public.projects (customer_id, title, category, service_mode, area_m2, cad_data)
    values (u_cust_a, 'Geçerli CAD Projesi', 'Tadilat', 'cad', 32.50, '{"netM2":32.5}'::jsonb);
    if exists (select 1 from public.projects where customer_id = u_cust_a and service_mode = 'cad' and area_m2 = 32.50) then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T7d] Geçerli CAD projesi cad modunda kaydedilemedi');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T7d] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T8a/T8b/T8c [Normal authenticated kullanıcı: u_cust_b]: 3B/CAD Stüdyo İzolasyonu (v_studio_id bağımlı)
  begin
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_studio_id := null;
    insert into public.user_studio_projects (user_id, title, is_default)
    values (u_cust_a, 'Salon 3B Tasarımım', true) returning id into v_studio_id;
  exception when others then
    v_studio_id := null;
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[FIXTURE-STUDIO] Stüdyo fixture kurulumu başarısız (' || sqlstate || '): ' || sqlerrm);
  end;

  if v_studio_id is null then
    v_skipped := v_skipped + 3;
    raise notice 'SKIPPED [T8a, T8b, T8c]: Stüdyo fixture (v_studio_id) oluşturulamadığı için atlandı.';
  else
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_b::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_b::text)::text, true);
      set local role authenticated;

      if (select count(*) from public.user_studio_projects where id = v_studio_id) = 0 then v_passed := v_passed + 1;
      else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T8a] Customer B, Customer A studio projesini görebildi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T8a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_b::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_b::text)::text, true);
      set local role authenticated;

      update public.user_studio_projects set title = 'Yetkisiz' where id = v_studio_id;
      get diagnostics v_affected = row_count;
      reset role;
      if v_affected = 0 and exists (select 1 from public.user_studio_projects where id = v_studio_id and title = 'Salon 3B Tasarımım') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T8b] Customer B studio projesini güncelleyebildi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T8b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_b::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_b::text)::text, true);
      set local role authenticated;

      delete from public.user_studio_projects where id = v_studio_id;
      get diagnostics v_affected = row_count;
      reset role;
      if v_affected = 0 and exists (select 1 from public.user_studio_projects where id = v_studio_id) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T8c] Customer B studio projesini silebildi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T8c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;
  end if;

  -- T9 [Normal authenticated kullanıcı: u_prov_1 (pending)]: Onaysız provider teklif verememeli (v_proj_id bağımlı)
  if v_proj_id is null then
    v_skipped := v_skipped + 1;
    raise notice 'SKIPPED [T9]: Proje fixture (v_proj_id) oluşturulamadığı için atlandı.';
  else
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      begin
        insert into public.proposals (project_id, provider_id, price, duration_days, note)
        values (v_proj_id, u_prov_1, 1500, 1, 'Onaysız teklif');
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      if v_blocked and not exists (select 1 from public.proposals where project_id = v_proj_id and provider_id = u_prov_1) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T9] Onaysız (pending) provider teklif verebildi veya kayıt oluştu');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T9] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;
  end if;

  -- T10a Kurulumu [Aktif admin kullanıcı: u_admin_1 — Atomik admin_approve_user_role]
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_admin_1::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_admin_1::text)::text, true);
    set local role authenticated;

    perform public.admin_approve_user_role(u_prov_1, 'provider', true);
    perform public.admin_approve_user_role(u_prov_2, 'provider', true);
    v_t10a_ok := true;
  exception when others then
    v_t10a_ok := false;
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T10a-setup] admin_approve_user_role başarısız (' || sqlstate || '): ' || sqlerrm);
  end;

  if not v_t10a_ok then
    v_skipped := v_skipped + 6;
    raise notice 'SKIPPED [T10a-1, T10a-2, T10a-3, T10a-4, T10c-1, T10c-2]: T10a-setup başarısız olduğu için atlandı.';
  else
    -- T10a-1 [Bağımsız blok]
    begin
      reset role;
      if exists (select 1 from public.user_roles where user_id = u_prov_1 and role_code = 'provider' and status = 'active' and is_primary = true) then
        v_passed := v_passed + 1;
        raise notice 'PASS [T10a-1]: Admin onayı sonrası provider rolü active + is_primary=true.';
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T10a-1] Admin onayı sonrası provider rolü active+primary olmadı');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T10a-1] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T10a-2 [Bağımsız blok]
    begin
      reset role;
      if exists (select 1 from public.users where id = u_prov_1 and verified = true and role = 'provider') then
        v_passed := v_passed + 1;
        raise notice 'PASS [T10a-2]: Admin onayı sonrası users.verified=true ve users.role=provider.';
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T10a-2] Admin onayı sonrası users.verified/role güncellenmedi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T10a-2] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T10a-3 [Bağımsız blok]
    begin
      reset role;
      if exists (select 1 from public.user_profiles where user_id = u_prov_1 and verified = true and primary_role = 'provider') then
        v_passed := v_passed + 1;
        raise notice 'PASS [T10a-3]: Admin onayı sonrası user_profiles.primary_role=provider ve verified=true.';
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T10a-3] Admin onayı sonrası user_profiles.primary_role/verified senkronize olmadı');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T10a-3] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T10a-4 [Bağımsız blok]
    begin
      reset role;
      if not exists (select 1 from public.user_roles where user_id = u_prov_1 and role_code = 'customer' and is_primary = true) then
        v_passed := v_passed + 1;
        raise notice 'PASS [T10a-4]: Eski primary rol (customer) is_primary=false olarak atomik güncellendi.';
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T10a-4] Eski primary rol is_primary=false yapılmadı');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T10a-4] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T10c-1 [Bağımsız blok — Normal authenticated kullanıcı: u_prov_1]: Doğrudan users.role UPDATE (+ sahte GUC) reddedilmeli ve veri değişmemeli
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
      set local role authenticated;

      -- Sahte GUC taklidiyle bile users.role doğrudan değiştirilememeli (private.primary_role_sync_tokens kilidi!)
      perform set_config('app.lazim_internal_primary_sync', u_prov_1::text, true);
      v_blocked := false;
      v_affected := -1;
      begin
        update public.users set role = 'customer' where id = u_prov_1;
        get diagnostics v_affected = row_count;
        if v_affected = 0 then v_blocked := true; end if;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      perform set_config('request.jwt.claim.role', '', true);
      perform set_config('request.jwt.claim.sub', '', true);
      perform set_config('request.jwt.claims', '', true);
      perform set_config('app.lazim_internal_primary_sync', '', true);
      if v_blocked and exists (select 1 from public.users where id = u_prov_1 and role = 'provider') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T10c-1] Normal kullanıcı users.role alanını doğrudan/GUC ile değiştirebildi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T10c-1] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T10c-2 [Bağımsız blok — Normal authenticated kullanıcı: u_prov_1]: Atomik public.set_primary_role() ileri (customer) VE geri (provider) 3 tabloyu senkronize etmeli
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
      set local role authenticated;

      perform public.set_primary_role('customer');
      if exists (select 1 from public.users where id = u_prov_1 and role = 'customer')
         and exists (select 1 from public.user_roles where user_id = u_prov_1 and role_code = 'customer' and is_primary = true)
         and exists (select 1 from public.user_profiles where user_id = u_prov_1 and primary_role = 'customer') then
        perform public.set_primary_role('provider');
        if exists (select 1 from public.users where id = u_prov_1 and role = 'provider')
           and exists (select 1 from public.user_roles where user_id = u_prov_1 and role_code = 'provider' and is_primary = true)
           and exists (select 1 from public.user_profiles where user_id = u_prov_1 and primary_role = 'provider') then
          v_passed := v_passed + 1;
        else
          v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T10c-2] public.set_primary_role(''provider'') geri dönüşünde 3 tablo senkronize olmadı');
        end if;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T10c-2] public.set_primary_role(''customer'') 3 tabloyu atomik senkronize edemedi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T10c-2] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;
  end if;

  -- T10b-1 [Normal authenticated kullanıcı: u_cust_a] & T10b-2 [service_role]
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
    set local role authenticated;

    v_blocked := false;
    begin
      execute 'select private.is_privileged_session()' into v_priv_check;
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;
    if v_blocked then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T10b-1] Normal authenticated kullanıcı is_privileged_session() çağırabildi');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T10b-1] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'service_role', true);
    set local role service_role;

    select private.is_privileged_session() into v_priv_check;
    if v_priv_check is true then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T10b-2] PostgREST service_role oturumu privileged tanınmadı');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T10b-2] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- Onaylı Provider 1 teklif fixture'ı — kontrollü hata yakalama [Rol: authenticated / u_prov_1]
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
    set local role authenticated;

    v_prop_id := null;
    if v_proj_id is not null then
      insert into public.proposals (project_id, provider_id, price, duration_days, note)
      values (v_proj_id, u_prov_1, 1500, 1, '30 dakikada geliyorum') returning id into v_prop_id;
    end if;
  exception when others then
    v_prop_id := null;
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[FIXTURE-PROP] Teklif fixture kurulumu başarısız (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T11g [Normal authenticated kullanıcı: u_prov_1]: Dinamik allowlist yeni sütunu reddetmeli ve sütunu hemen temizlemeli
  if v_prop_id is null then
    v_skipped := v_skipped + 1;
    raise notice 'SKIPPED [T11g]: Teklif fixture (v_prop_id) oluşturulamadığı için atlandı.';
  else
    begin
      reset role;
      alter table public.proposals add column if not exists _test_extra text default 'orig';
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      v_affected := -1;
      begin
        execute format('update public.proposals set _test_extra = %L where id = %L', 'tampered', v_prop_id);
        get diagnostics v_affected = row_count;
        if v_affected = 0 then v_blocked := true; end if;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      execute format('select _test_extra from public.proposals where id = %L', v_prop_id) into v_orig_extra;
      alter table public.proposals drop column if exists _test_extra;

      if v_blocked and v_orig_extra = 'orig' then v_passed := v_passed + 1;
      else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T11g] Dinamik allowlist yeni eklenen _test_extra sütununu korumadı veya değer değişti');
      end if;
    exception when others then
      reset role;
      alter table public.proposals drop column if exists _test_extra;
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T11g] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;
  end if;

  -- T11e/T11a/T11d: v_prop_id fixture bağımlılığı kontrolü
  if v_prop_id is null then
    v_skipped := v_skipped + 3;
    raise notice 'SKIPPED [T11e, T11a, T11d]: Teklif fixture (v_prop_id) olmadığı için atlandı.';
  else
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
      set local role authenticated;

      select count(*) into v_cnt from public.projects where id = v_proj_id;
      if v_cnt <> 1 then
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T11e-1] Provider teklif verdiği projeyi göremedi');
      elsif (select count(*) from public.proposals where id = v_prop_id) <> 1 then
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T11e-2] Provider kendi teklifini göremedi');
      else
        v_passed := v_passed + 1;
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T11e] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      v_affected := -1;
      begin
        update public.proposals set status = 'accepted' where id = v_prop_id;
        get diagnostics v_affected = row_count;
        if v_affected = 0 then v_blocked := true; end if;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      if v_blocked and exists (select 1 from public.proposals where id = v_prop_id and status = 'pending') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T11a] Provider kendi teklifini accepted yapabildi veya status değişti');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T11a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    begin
      reset role;
      select created_at into v_orig_ts from public.proposals where id = v_prop_id;

      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      v_affected := -1;
      begin
        update public.proposals set created_at = now() - interval '10 days' where id = v_prop_id;
        get diagnostics v_affected = row_count;
        if v_affected = 0 then v_blocked := true; end if;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      if v_blocked and exists (select 1 from public.proposals where id = v_prop_id and created_at = v_orig_ts) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T11d] Provider izin verilmeyen created_at sütununu değiştirebildi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T11d] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;
  end if;

  -- T11f [Aktif admin kullanıcı: u_admin_1]: v_prop_id bağımlılık korumalı
  if v_prop_id is null then
    v_skipped := v_skipped + 1;
    raise notice 'SKIPPED [T11f]: Teklif fixture (v_prop_id) olmadığı için atlandı.';
  else
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_admin_1::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_admin_1::text)::text, true);
      set local role authenticated;

      update public.proposals set note = 'Admin denetim notu' where id = v_prop_id;
      if exists (select 1 from public.proposals where id = v_prop_id and note = 'Admin denetim notu') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T11f] Aktif admin teklif notunu güncelleyemedi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T11f] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;
  end if;

  -- T11c-1 [Normal authenticated kullanıcı: u_prov_1]: Kendi projesine teklif INSERT edememeli (proposals_insert_provider)
  -- T11c-2 [Self-dealing UPDATE koruması]: Legacy/sunucu kaynaklı self-dealing satırında bile accepted reddedilir, yalnızca withdrawn kabul edilir
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
    set local role authenticated;

    insert into public.projects (customer_id, title, category, service_mode, area_m2)
    values (u_prov_1, 'Kendi Projem Test', 'Acil Tesisat', 'urgent', 0) returning id into v_self_proj_id;

    v_blocked := false;
    begin
      insert into public.proposals (project_id, provider_id, price, duration_days, note)
      values (v_self_proj_id, u_prov_1, 500, 1, 'Kendi projeme teklif denemesi');
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    if v_blocked and not exists (select 1 from public.proposals where project_id = v_self_proj_id and provider_id = u_prov_1) then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T11c-1] Proje sahibi kendi projesine teklif INSERT edebildi veya kayıt oluştu');
    end if;

    -- T11c-2: Legacy/mevcut bir self-dealing satırı olsa bile accepted engeli (42501 / 0 satır) + withdrawn izni
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_self_prop_id := null;
    insert into public.proposals (project_id, provider_id, price, duration_days, note)
    values (v_self_proj_id, u_prov_1, 500, 1, 'Legacy self-dealing fixture') returning id into v_self_prop_id;

    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    v_affected := -1;
    begin
      update public.proposals set status = 'accepted' where id = v_self_prop_id;
      get diagnostics v_affected = row_count;
      if v_affected = 0 then v_blocked := true; end if;
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    if not v_blocked or not exists (select 1 from public.proposals where id = v_self_prop_id and status = 'pending') then
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T11c-2] Self-dealing accepted yapabildi veya status değişti');
    else
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
      set local role authenticated;

      update public.proposals set status = 'withdrawn' where id = v_self_prop_id;
      reset role;
      if exists (select 1 from public.proposals where id = v_self_prop_id and status = 'withdrawn') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T11c-2] Self-dealing withdrawn durumu kalıcı olarak kaydedilmedi');
      end if;
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T11c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T11b, T12b, T12a-1, T12a-2: v_prop_id bağımlılık korumalı
  if v_prop_id is null then
    v_skipped := v_skipped + 4;
    raise notice 'SKIPPED [T11b, T12b, T12a-1, T12a-2]: Teklif fixture (v_prop_id) olmadığı için atlandı.';
  else
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_b::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_b::text)::text, true);
      set local role authenticated;

      update public.proposals set note = 'Üçüncü kişi' where id = v_prop_id;
      get diagnostics v_affected = row_count;
      reset role;
      if v_affected = 0 and exists (select 1 from public.proposals where id = v_prop_id and note <> 'Üçüncü kişi') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T11b] Üçüncü kullanıcı teklifi değiştirebildi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T11b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_b::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_b::text)::text, true);
      set local role authenticated;

      update public.proposals set status = 'accepted' where id = v_prop_id;
      get diagnostics v_affected = row_count;
      reset role;
      if v_affected = 0 and exists (select 1 from public.proposals where id = v_prop_id and status = 'pending') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T12b] Başka müşteri teklifi kabul edebildi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T12b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T12a-1 [Normal authenticated kullanıcı: u_cust_a — Fiyat değişikliği engeli]
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      v_affected := -1;
      begin
        update public.proposals set price = 100 where id = v_prop_id;
        get diagnostics v_affected = row_count;
        if v_affected = 0 then v_blocked := true; end if;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      if v_blocked and exists (select 1 from public.proposals where id = v_prop_id and price = 1500) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T12a-1] Müşteri teklif fiyatını değiştirebildi veya fiyat değişti');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T12a-1] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T12a-2 [Normal authenticated kullanıcı: u_cust_a — Proje sahibinin teklifi kabul etmesi gerçekten kalıcı olmalı]
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      update public.proposals set status = 'accepted' where id = v_prop_id;
      if exists (select 1 from public.proposals where id = v_prop_id and status = 'accepted') then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T12a-2] Proje sahibinin teklif kabul işlemi status=accepted olarak kaydedilmedi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T12a-2] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;
  end if;

  -- T16a/T16d/T16e/T16f/T16g/T16b/T16c & T15a–T15d: v_proj_id / v_prop_id / v_rev_id bağımlılık korumalı
  if v_proj_id is null or v_prop_id is null then
    v_skipped := v_skipped + 10;
    raise notice 'SKIPPED [T16d, T16e, T16a, T16f, T16g, T16b, T16c, T15a, T15b, T15c]: Proje veya teklif fixture (v_proj_id/v_prop_id) olmadığı için atlandı.';
  else
    -- T16d: Proje henüz 'completed' değilken yorum REDDEDİLMELİ ve kayıt oluşmamalı
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      begin
        insert into public.reviews (project_id, reviewer_id, provider_id, rating, comment)
        values (v_proj_id, u_cust_a, u_prov_1, 5, 'Tamamlanmamış projeye yorum denemesi');
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      if v_blocked and not exists (select 1 from public.reviews where project_id = v_proj_id and reviewer_id = u_cust_a) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T16d] Tamamlanmamış (completed olmayan) projeye yorum eklenebildi veya kayıt oluştu');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T16d] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- Proje sahibi (u_cust_a) projesini 'completed' yapar; artık kabul edilmiş u_prov_1 için yorum açılır
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      update public.projects set status = 'completed' where id = v_proj_id;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[FIXTURE-COMPLETE] Proje completed güncellemesi başarısız (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T16e: Kabul edilmiş teklifi olmayan sağlayıcıya (u_prov_2) yorum REDDEDİLMELİ ve kayıt oluşmamalı
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      begin
        insert into public.reviews (project_id, reviewer_id, provider_id, rating, comment)
        values (v_proj_id, u_cust_a, u_prov_2, 5, 'Kabul edilmemiş sağlayıcıya yorum denemesi');
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      if v_blocked and not exists (select 1 from public.reviews where project_id = v_proj_id and provider_id = u_prov_2) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T16e] Kabul edilmiş teklifi olmayan sağlayıcıya yorum eklenebildi veya kayıt oluştu');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T16e] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T16a: Kendi kendine yorum REDDEDİLMELİ ve kayıt oluşmamalı
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      begin
        insert into public.reviews (project_id, reviewer_id, provider_id, rating, comment)
        values (v_proj_id, u_cust_a, u_cust_a, 5, 'Kendi kendime yorum');
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      if v_blocked and not exists (select 1 from public.reviews where project_id = v_proj_id and provider_id = u_cust_a) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T16a] Normal kullanıcı kendi kendine yorum yazabildi veya kayıt oluştu');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T16a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T16f [Yetkili DB rolü: postgres]: 001 şemasındaki UNIQUE (project_id, reviewer_id) kısıtı mevcut olmalı
    begin
      reset role;
      if exists (
        select 1
        from pg_constraint c
        where c.conrelid = 'public.reviews'::regclass
          and c.contype = 'u'
          and pg_get_constraintdef(c.oid) ilike '%project_id%'
          and pg_get_constraintdef(c.oid) ilike '%reviewer_id%'
      ) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T16f] public.reviews üzerinde UNIQUE (project_id, reviewer_id) kısıtı bulunamadı');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T16f] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- Yorum fixture'ı — kontrollü hata yakalama [u_cust_a]
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      v_rev_id := null;
      insert into public.reviews (project_id, reviewer_id, provider_id, rating, comment)
      values (v_proj_id, u_cust_a, u_prov_1, 5, 'Mükemmel işçilik') returning id into v_rev_id;
    exception when others then
      v_rev_id := null;
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[FIXTURE-REV] Yorum fixture kurulumu başarısız (' || sqlstate || '): ' || sqlerrm);
    end;

    if v_rev_id is null then
      v_skipped := v_skipped + 6;
      raise notice 'SKIPPED [T16g, T16b, T16c, T15a, T15b, T15c]: Yorum fixture (v_rev_id) oluşturulamadığı için atlandı.';
    else
      -- T16g [Normal authenticated kullanıcı: u_cust_a]: Mükerrer ikinci yorum unique_violation (23505) ile engellenmeli
      begin
        reset role;
        perform set_config('request.jwt.claim.role', 'authenticated', true);
        perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
        perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
        set local role authenticated;

        v_blocked := false;
        begin
          insert into public.reviews (project_id, reviewer_id, provider_id, rating, comment)
          values (v_proj_id, u_cust_a, u_prov_1, 4, 'Mükerrer ikinci yorum denemesi');
        exception when unique_violation then
          if sqlstate = '23505' then v_blocked := true; end if;
        end;

        reset role;
        if v_blocked and (select count(*) from public.reviews where project_id = v_proj_id and reviewer_id = u_cust_a) = 1 then
          v_passed := v_passed + 1;
        else
          v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T16g] Aynı proje ve sağlayıcı için mükerrer ikinci yorum eklenebildi');
        end if;
      exception when others then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T16g] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
      end;

      -- T16b [Normal authenticated kullanıcı: u_cust_a]: reviews UPDATE engelli + veri değişmemeli
      begin
        reset role;
        perform set_config('request.jwt.claim.role', 'authenticated', true);
        perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
        perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
        set local role authenticated;

        v_blocked := false;
        v_affected := -1;
        begin
          update public.reviews set rating = 1 where id = v_rev_id;
          get diagnostics v_affected = row_count;
          if v_affected = 0 then v_blocked := true; end if;
        exception when insufficient_privilege then
          if sqlstate = '42501' then v_blocked := true; end if;
        end;

        reset role;
        if v_blocked and exists (select 1 from public.reviews where id = v_rev_id and rating = 5) then
          v_passed := v_passed + 1;
        else
          v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T16b] Normal authenticated kullanıcı reviews güncelleyebildi');
        end if;
      exception when others then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T16b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
      end;

      -- T16c [Normal authenticated kullanıcı: u_cust_a]: reviews DELETE engelli + kayıt silinmemeli
      begin
        reset role;
        perform set_config('request.jwt.claim.role', 'authenticated', true);
        perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
        perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
        set local role authenticated;

        v_blocked := false;
        v_affected := -1;
        begin
          delete from public.reviews where id = v_rev_id;
          get diagnostics v_affected = row_count;
          if v_affected = 0 then v_blocked := true; end if;
        exception when insufficient_privilege then
          if sqlstate = '42501' then v_blocked := true; end if;
        end;

        reset role;
        if v_blocked and exists (select 1 from public.reviews where id = v_rev_id) then
          v_passed := v_passed + 1;
        else
          v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T16c] Normal authenticated kullanıcı reviews silebildi');
        end if;
      exception when others then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T16c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
      end;

      raise notice 'T16 [Normal authenticated kullanıcı - u_cust_a]: reviews kısıt testleri tamamlandı (T16a-T16g).';

      -- T15a/T15b/T15c [KAPSAM 2 — Yetkili DB rolü: postgres / RESET ROLE + boş JWT]
      reset role;
      perform set_config('request.jwt.claim.role', '', true);
      perform set_config('request.jwt.claim.sub', '', true);
      perform set_config('request.jwt.claims', '', true);

      begin
        if exists (select 1 from public.users where id = u_prov_1 and rating_avg = 5.00 and review_count = 1) then
          v_passed := v_passed + 1;
        else
          v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T15a] INSERT sonrası u_prov_1 puanı güncellenmedi');
        end if;
      exception when others then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T15a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
      end;

      -- T15b: UPDATE provider değişiminde ön-durum + hem eski (u_prov_1) hem yeni (u_prov_2) sağlayıcı puanları kalan değerlendirmelerden ayrı ayrı doğrulanmalı
      begin
        select
          coalesce(round(avg(r.rating)::numeric, 2), 0)::numeric(3,2),
          count(*)::integer
        into v_p1_exp_avg, v_p1_exp_cnt
        from public.reviews r where r.provider_id = u_prov_1;

        select
          coalesce(round(avg(r.rating)::numeric, 2), 0)::numeric(3,2),
          count(*)::integer
        into v_p2_exp_avg, v_p2_exp_cnt
        from public.reviews r where r.provider_id = u_prov_2;

        v_p1_pre_ok := exists (
          select 1 from public.users
          where id = u_prov_1 and rating_avg = v_p1_exp_avg and review_count = v_p1_exp_cnt
        ) and exists (
          select 1 from public.reviews where id = v_rev_id and provider_id = u_prov_1
        );

        v_p2_pre_ok := exists (
          select 1 from public.users
          where id = u_prov_2 and rating_avg = v_p2_exp_avg and review_count = v_p2_exp_cnt
        );

        if not v_p1_pre_ok or not v_p2_pre_ok then
          v_failed := v_failed + 1;
          v_failures := array_append(
            v_failures,
            format('[T15b] Ön-durum doğrulaması başarısız (p1_pre_ok=%s, p2_pre_ok=%s)', v_p1_pre_ok, v_p2_pre_ok)
          );
        else
          update public.reviews set provider_id = u_prov_2, rating = 4 where id = v_rev_id;

          select
            coalesce(round(avg(r.rating)::numeric, 2), 0)::numeric(3,2),
            count(*)::integer
          into v_p1_exp_avg, v_p1_exp_cnt
          from public.reviews r where r.provider_id = u_prov_1;

          select
            coalesce(round(avg(r.rating)::numeric, 2), 0)::numeric(3,2),
            count(*)::integer
          into v_p2_exp_avg, v_p2_exp_cnt
          from public.reviews r where r.provider_id = u_prov_2;

          if exists (select 1 from public.users where id = u_prov_1 and rating_avg = v_p1_exp_avg and review_count = v_p1_exp_cnt)
             and exists (select 1 from public.users where id = u_prov_2 and rating_avg = v_p2_exp_avg and review_count = v_p2_exp_cnt) then
            v_passed := v_passed + 1;
          else
            v_failed := v_failed + 1;
            v_failures := array_append(
              v_failures,
              format('[T15b] UPDATE provider değişiminde eski/yeni sağlayıcı puanı beklenen değerle uyuşmadı (p1_exp=%s/%s, p2_exp=%s/%s)',
                v_p1_exp_avg, v_p1_exp_cnt, v_p2_exp_avg, v_p2_exp_cnt)
            );
          end if;
        end if;
      exception when others then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T15b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
      end;

      -- T15c: DELETE öncesinde u_prov_2 ön-durumu doğrulanır; DELETE sonrası kalan değerlendirmelerden hesaplanan beklenen puan/sayı (ve test izolasyonu) doğrulanır
      begin
        select
          coalesce(round(avg(r.rating)::numeric, 2), 0)::numeric(3,2),
          count(*)::integer
        into v_p2_exp_avg, v_p2_exp_cnt
        from public.reviews r where r.provider_id = u_prov_2;

        v_p2_pre_ok := exists (
          select 1 from public.users
          where id = u_prov_2 and rating_avg = v_p2_exp_avg and review_count = v_p2_exp_cnt
        ) and exists (
          select 1 from public.reviews where id = v_rev_id and provider_id = u_prov_2
        );

        if not v_p2_pre_ok then
          v_failed := v_failed + 1;
          v_failures := array_append(v_failures, '[T15c] DELETE öncesi u_prov_2 puan/yorum ön-durumu beklenen durumda değil');
        else
          delete from public.reviews where id = v_rev_id;

          select
            coalesce(round(avg(r.rating)::numeric, 2), 0)::numeric(3,2),
            count(*)::integer
          into v_p2_exp_avg, v_p2_exp_cnt
          from public.reviews r where r.provider_id = u_prov_2;

          if exists (select 1 from public.users where id = u_prov_2 and rating_avg = v_p2_exp_avg and review_count = v_p2_exp_cnt) then
            v_passed := v_passed + 1;
          else
            v_failed := v_failed + 1;
            v_failures := array_append(
              v_failures,
              format('[T15c] DELETE sonrası u_prov_2 puanı kalan değerlendirmelerle uyuşmadı (beklenen=%s/%s)', v_p2_exp_avg, v_p2_exp_cnt)
            );
          end if;
        end if;
      exception when others then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T15c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
      end;
    end if;
  end if;

  -- T15d [Yetkili DB rolü: postgres]: trg_reviews_rating tetikleyicisi var, etkin (tgenabled <> 'D') ve public.refresh_provider_rating() fonksiyonuna bağlı olmalı
  begin
    reset role;
    if exists (
      select 1 from pg_trigger
      where tgname = 'trg_reviews_rating'
        and tgrelid = 'public.reviews'::regclass
        and not tgisinternal
        and tgenabled <> 'D'
        and tgfoid = to_regprocedure('public.refresh_provider_rating()')
    ) then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T15d] trg_reviews_rating tetikleyicisi bulunamadı, devre dışı veya yanlış fonksiyona bağlı');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T15d] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  raise notice 'T15 [Yetkili DB rolü - postgres]: trg_reviews_rating hesaplama testleri tamamlandı (T15a-T15d).';

  -- ==========================================================================
  -- T17a–T17g: PUBLIC.PROJECTS CAD/3B VERİ GİZLİLİĞİ VE YETKİLİ ERİŞİM TESTLERİ
  -- ==========================================================================
  begin
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_cad_proj_id := null;
    insert into public.projects (customer_id, title, category, service_mode, area_m2, status, cad_data, studio_3d_data)
    values (
      u_cust_a,
      'Gizli CAD 3B Projesi',
      'Tadilat',
      'cad',
      45.50,
      'open',
      '{"netM2":45.5,"walls":[{"len":5}]}'::jsonb,
      '{"scene":"salon_v1","camera":[0,2,5]}'::jsonb
    ) returning id into v_cad_proj_id;

    -- u_prov_2 için bu projede REJECTED teklif fixture'ı oluştur [Rol: postgres]
    insert into public.proposals (project_id, provider_id, price, duration_days, note, status)
    values (v_cad_proj_id, u_prov_2, 9000, 10, 'Reddedilmiş teklif', 'rejected');
  exception when others then
    v_cad_proj_id := null;
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[FIXTURE-CAD] CAD proje/teklif fixture kurulumu başarısız (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T17a [Rol: anon]: Anon kullanıcı public.projects.cad_data okuyamamalı (42501)
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'anon', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;

    v_cad_json := null;
    v_blocked := false;
    begin
      execute 'select cad_data from public.projects limit 1' into v_cad_json;
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;
    if v_blocked and v_cad_json is null then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T17a] anon rolü public.projects.cad_data okuyabildi');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T17a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T17b [Rol: anon]: Anon kullanıcı public.projects.studio_3d_data okuyamamalı (42501)
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'anon', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;

    v_3d_json := null;
    v_blocked := false;
    begin
      execute 'select studio_3d_data from public.projects limit 1' into v_3d_json;
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;
    if v_blocked and v_3d_json is null then v_passed := v_passed + 1;
    else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T17b] anon rolü public.projects.studio_3d_data okuyabildi');
    end if;
  exception when others then
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T17b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T17c–T17g: v_cad_proj_id bağımlılık korumalı
  if v_cad_proj_id is null then
    v_skipped := v_skipped + 6;
    raise notice 'SKIPPED [T17c, T17d-1, T17d-2, T17e, T17f, T17g]: CAD proje fixture (v_cad_proj_id) oluşturulamadığı için atlandı.';
  else
    -- T17c [Rol: anon]: Anon kullanıcı public.public_open_projects görünümünden açık projeleri okuyabilmeli
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'anon', true);
      perform set_config('request.jwt.claim.sub', '', true);
      perform set_config('request.jwt.claims', '{"role":"anon"}', true);
      set local role anon;

      select count(*) into v_cnt from public.public_open_projects where id = v_cad_proj_id;
      if v_cnt = 1 then v_passed := v_passed + 1;
      else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T17c] anon rolü public_open_projects görünümünden açık projeyi listeleyemedi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T17c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T17d-1 [Normal authenticated kullanıcı: u_cust_b]: Yetkisiz authenticated kullanıcı doğrudan cad_data ve studio_3d_data sütunlarını okuyamamalı (bağımsız 42501 kontrolleri)
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_b::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_b::text)::text, true);
      set local role authenticated;

      v_cad_json := null;
      v_3d_json := null;
      v_cad_blocked := false;
      v_3d_blocked := false;

      begin
        execute 'select cad_data from public.projects where id = $1' into v_cad_json using v_cad_proj_id;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_cad_blocked := true; end if;
      end;

      begin
        execute 'select studio_3d_data from public.projects where id = $1' into v_3d_json using v_cad_proj_id;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_3d_blocked := true; end if;
      end;

      if v_cad_blocked and v_3d_blocked and v_cad_json is null and v_3d_json is null then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1;
        v_failures := array_append(
          v_failures,
          format('[T17d-1] Yetkisiz authenticated kullanıcı doğrudan CAD/3B sütun erişiminde 42501 ile engellenmedi (cad_blocked=%s, 3d_blocked=%s)', v_cad_blocked, v_3d_blocked)
        );
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T17d-1] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T17d-2 [Normal authenticated kullanıcı: u_cust_b]: Yetkisiz authenticated kullanıcı get_project_cad_data RPC ile hiçbir CAD/3B verisi alamamalı (boş sonuç veya 42501)
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_b::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_b::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      v_affected := -1;
      v_cad_json := null;
      v_3d_json := null;
      begin
        select cad_data, studio_3d_data into v_cad_json, v_3d_json from public.get_project_cad_data(v_cad_proj_id);
        get diagnostics v_affected = row_count;
        if v_affected = 0 and v_cad_json is null and v_3d_json is null then v_blocked := true; end if;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      if v_blocked and v_cad_json is null and v_3d_json is null then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T17d-2] Yetkisiz authenticated kullanıcı get_project_cad_data RPC ile CAD/3B verisine erişebildi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T17d-2] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T17e [Normal authenticated kullanıcı: u_cust_a (Proje Sahibi)]: Kendi CAD ve 3B verisini okuyabilmeli
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      select cad_data, studio_3d_data into v_cad_json, v_3d_json from public.get_project_cad_data(v_cad_proj_id);
      if v_cad_json is not null and v_3d_json is not null then v_passed := v_passed + 1;
      else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T17e] Proje sahibi kendi CAD/3B verisini get_project_cad_data ile okuyamadı');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T17e] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T17f [Aktif onaylı provider: u_prov_1]: Açık projede teklif verebilmek için hem CAD hem 3B verisini okuyabilmeli
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
      set local role authenticated;

      v_cad_json := null;
      v_3d_json := null;
      select cad_data, studio_3d_data into v_cad_json, v_3d_json from public.get_project_cad_data(v_cad_proj_id);
      if v_cad_json is not null and v_3d_json is not null then v_passed := v_passed + 1;
      else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T17f] Yetkili aktif provider açık projenin CAD/3B verisini okuyamadı');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T17f] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T17g [Reddedilmiş teklif sahibi: u_prov_2]: Reddedilmiş/geri çekilmiş teklif sahibi CAD/3B erişimini kaybetmeli (42501 veya boş sonuç)
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_prov_2::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_2::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      v_affected := -1;
      v_cad_json := null;
      v_3d_json := null;
      begin
        select cad_data, studio_3d_data into v_cad_json, v_3d_json from public.get_project_cad_data(v_cad_proj_id);
        get diagnostics v_affected = row_count;
        if v_affected = 0 and v_cad_json is null and v_3d_json is null then v_blocked := true; end if;
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;
      if v_blocked and v_cad_json is null and v_3d_json is null then v_passed := v_passed + 1;
      else v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T17g] Reddedilmiş teklif sahibi hâlâ CAD/3B verisine erişebildi');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T17g] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;
  end if;

  -- ==========================================================================
  -- T18a–T18i: PUBLIC.MESSAGES KATILIMCI DOĞRULAMA VE DEĞİŞMEZLİK TESTLERİ
  -- ==========================================================================
  if v_proj_id is null or v_prop_id is null then
    v_skipped := v_skipped + 9;
    raise notice 'SKIPPED [T18a..T18i]: Proje veya teklif fixture (v_proj_id/v_prop_id) olmadığı için atlandı.';
  else
    -- T18a [Normal authenticated kullanıcı: u_cust_b]: Başka proje adına mesaj gönderememeli (yalnızca 42501) ve benzersiz mesaj oluşmamalı
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_b::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_b::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      begin
        insert into public.messages (project_id, sender_id, receiver_id, body)
        values (v_proj_id, u_cust_b, u_cust_a, '__T18a_YETKISIZ_PROJE_MESAJI__');
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      perform set_config('request.jwt.claim.role', '', true);
      perform set_config('request.jwt.claim.sub', '', true);
      perform set_config('request.jwt.claims', '', true);
      if v_blocked and not exists (
        select 1 from public.messages
        where project_id = v_proj_id
          and sender_id = u_cust_b
          and receiver_id = u_cust_a
          and body = '__T18a_YETKISIZ_PROJE_MESAJI__'
      ) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T18a] İlgisiz kullanıcı başka proje adına mesaj gönderebildi veya kayıt oluştu');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T18a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T18b [Normal authenticated kullanıcı: u_cust_a]: Proje sahibi ilgisiz kullanıcıya (u_cust_b) proje mesajı gönderememeli (yalnızca 42501) ve benzersiz mesaj oluşmamalı
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      begin
        insert into public.messages (project_id, sender_id, receiver_id, body)
        values (v_proj_id, u_cust_a, u_cust_b, '__T18b_ILGISIZ_ALICI_MESAJI__');
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      perform set_config('request.jwt.claim.role', '', true);
      perform set_config('request.jwt.claim.sub', '', true);
      perform set_config('request.jwt.claims', '', true);
      if v_blocked and not exists (
        select 1 from public.messages
        where project_id = v_proj_id
          and sender_id = u_cust_a
          and receiver_id = u_cust_b
          and body = '__T18b_ILGISIZ_ALICI_MESAJI__'
      ) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T18b] Proje sahibi ilgisiz kullanıcıya proje mesajı gönderebildi veya kayıt oluştu');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T18b] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T18c [Normal authenticated kullanıcı: u_cust_a]: Başka kullanıcının adına (sender_id = u_prov_1) mesaj gönderememeli (yalnızca 42501)
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      begin
        insert into public.messages (project_id, sender_id, receiver_id, body)
        values (v_proj_id, u_prov_1, u_cust_a, '__T18c_SAHTE_GONDEREN_MESAJI__');
      exception when insufficient_privilege then
        if sqlstate = '42501' then v_blocked := true; end if;
      end;

      reset role;
      perform set_config('request.jwt.claim.role', '', true);
      perform set_config('request.jwt.claim.sub', '', true);
      perform set_config('request.jwt.claims', '', true);
      if v_blocked and not exists (
        select 1 from public.messages
        where project_id = v_proj_id
          and sender_id = u_prov_1
          and receiver_id = u_cust_a
          and body = '__T18c_SAHTE_GONDEREN_MESAJI__'
      ) then
        v_passed := v_passed + 1;
      else
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T18c] Kullanıcı başka bir kullanıcı adına (sender_id) mesaj gönderebildi veya kayıt oluştu');
      end if;
    exception when others then
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T18c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T18d [Normal authenticated kullanıcı: u_cust_a -> u_prov_1]: Gerçek proje katılımcıları arasında mesajlaşma çalışmalı
    v_msg_id := null;
    begin
      reset role;
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_cust_a::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_a::text)::text, true);
      set local role authenticated;

      insert into public.messages (project_id, sender_id, receiver_id, body)
      values (v_proj_id, u_cust_a, u_prov_1, 'Merhaba usta, yarın saat 10 uygun mu?')
      returning id into v_msg_id;

      reset role;
      perform set_config('request.jwt.claim.role', '', true);
      perform set_config('request.jwt.claim.sub', '', true);
      perform set_config('request.jwt.claims', '', true);
      if v_msg_id is not null and exists (
        select 1 from public.messages
        where id = v_msg_id and project_id = v_proj_id and sender_id = u_cust_a and receiver_id = u_prov_1
      ) then
        v_passed := v_passed + 1;
      else
        v_msg_id := null;
        v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T18d] Gerçek proje katılımcıları arasında mesaj gönderilemedi veya doğrulanamadı');
      end if;
    exception when others then
      v_msg_id := null;
      v_failed := v_failed + 1;
      v_failures := array_append(v_failures, '[T18d] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
    end;

    -- T18e–T18i: Mesaj alıcısı (u_prov_1) güncelleme kuralları (v_msg_id bağımlı)
    if v_msg_id is null then
      v_skipped := v_skipped + 5;
      raise notice 'SKIPPED [T18e, T18f, T18g, T18h, T18i]: Mesaj fixture (v_msg_id) oluşturulamadığı için atlandı.';
    else
      -- T18e: Alıcı mesaj içeriğini (body) değiştirememeli (42501 veya 0 satır + içerik değişmemeli)
      begin
        reset role;
        perform set_config('request.jwt.claim.role', 'authenticated', true);
        perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
        perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
        set local role authenticated;

        v_blocked := false;
        v_affected := -1;
        begin
          update public.messages set body = 'Değiştirilmiş içerik' where id = v_msg_id;
          get diagnostics v_affected = row_count;
          if v_affected = 0 then v_blocked := true; end if;
        exception when insufficient_privilege then
          if sqlstate = '42501' then v_blocked := true; end if;
        end;

        reset role;
        if v_blocked and exists (select 1 from public.messages where id = v_msg_id and body = 'Merhaba usta, yarın saat 10 uygun mu?') then
          v_passed := v_passed + 1;
        else
          v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T18e] Alıcı mesaj içeriğini (body) değiştirebildi');
        end if;
      exception when others then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T18e] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
      end;

      -- T18f: Alıcı göndereni (sender_id) değiştirememeli (yalnızca 42501 veya 0 satır + veri değişmemeli)
      begin
        reset role;
        perform set_config('request.jwt.claim.role', 'authenticated', true);
        perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
        perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
        set local role authenticated;

        v_blocked := false;
        v_affected := -1;
        begin
          update public.messages set sender_id = u_cust_b where id = v_msg_id;
          get diagnostics v_affected = row_count;
          if v_affected = 0 then v_blocked := true; end if;
        exception when insufficient_privilege then
          if sqlstate = '42501' then v_blocked := true; end if;
        end;

        reset role;
        if v_blocked and exists (select 1 from public.messages where id = v_msg_id and sender_id = u_cust_a) then
          v_passed := v_passed + 1;
        else
          v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T18f] Alıcı mesaj gönderenini (sender_id) değiştirebildi');
        end if;
      exception when others then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T18f] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
      end;

      -- T18g: Alıcı proje bağlantısını (project_id) değiştirememeli (v_cad_proj_id yoksa veya v_proj_id ile aynıysa atla; yalnızca 42501 veya 0 satır + veri değişmemeli)
      if v_cad_proj_id is null or v_cad_proj_id = v_proj_id then
        v_skipped := v_skipped + 1;
        raise notice 'SKIPPED [T18g]: Geçerli ve farklı hedef proje fixture (v_cad_proj_id <> v_proj_id) olmadığı için atlandı.';
      else
        begin
          reset role;
          perform set_config('request.jwt.claim.role', 'authenticated', true);
          perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
          perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
          set local role authenticated;

          v_blocked := false;
          v_affected := -1;
          begin
            update public.messages set project_id = v_cad_proj_id where id = v_msg_id;
            get diagnostics v_affected = row_count;
            if v_affected = 0 then v_blocked := true; end if;
          exception when insufficient_privilege then
            if sqlstate = '42501' then v_blocked := true; end if;
          end;

          reset role;
          if v_blocked and exists (select 1 from public.messages where id = v_msg_id and project_id = v_proj_id) then
            v_passed := v_passed + 1;
          else
            v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T18g] Alıcı mesajın proje bağlantısını (project_id) değiştirebildi');
          end if;
        exception when others then
          v_failed := v_failed + 1;
          v_failures := array_append(v_failures, '[T18g] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
        end;
      end if;

      -- T18h: Alıcı mesajı başka kullanıcıya (receiver_id) yönlendirememeli (yalnızca 42501 veya 0 satır + veri değişmemeli)
      begin
        reset role;
        perform set_config('request.jwt.claim.role', 'authenticated', true);
        perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
        perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
        set local role authenticated;

        v_blocked := false;
        v_affected := -1;
        begin
          update public.messages set receiver_id = u_cust_b where id = v_msg_id;
          get diagnostics v_affected = row_count;
          if v_affected = 0 then v_blocked := true; end if;
        exception when insufficient_privilege then
          if sqlstate = '42501' then v_blocked := true; end if;
        end;

        reset role;
        if v_blocked and exists (select 1 from public.messages where id = v_msg_id and receiver_id = u_prov_1) then
          v_passed := v_passed + 1;
        else
          v_failed := v_failed + 1; v_failures := array_append(v_failures, '[T18h] Alıcı mesajı başka kullanıcıya (receiver_id) yönlendirebildi');
        end if;
      exception when others then
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T18h] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
      end;

      -- T18i: Başlangıçta mesaj mevcut ve read_at IS NULL olmalı; alıcı UPDATE tam 1 satır etkilemeli, read_at dolmalı ve diğer alanlar değişmemeli
      begin
        reset role;
        perform set_config('request.jwt.claim.role', '', true);
        perform set_config('request.jwt.claim.sub', '', true);
        perform set_config('request.jwt.claims', '', true);

        select exists (
          select 1 from public.messages
          where id = v_msg_id
            and read_at is null
            and sender_id = u_cust_a
            and receiver_id = u_prov_1
            and project_id = v_proj_id
            and body = 'Merhaba usta, yarın saat 10 uygun mu?'
        ) into v_t18i_pre_ok;

        if not v_t18i_pre_ok then
          v_failed := v_failed + 1;
          v_failures := array_append(v_failures, '[T18i] Başlangıç koşulu sağlanmadı: mesaj mevcut değil veya read_at başlangıçta NULL değil');
        else
          perform set_config('request.jwt.claim.role', 'authenticated', true);
          perform set_config('request.jwt.claim.sub', u_prov_1::text, true);
          perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_prov_1::text)::text, true);
          set local role authenticated;

          v_affected := -1;
          update public.messages set read_at = now() where id = v_msg_id;
          get diagnostics v_affected = row_count;

          reset role;
          perform set_config('request.jwt.claim.role', '', true);
          perform set_config('request.jwt.claim.sub', '', true);
          perform set_config('request.jwt.claims', '', true);

          if v_affected = 1 and exists (
            select 1 from public.messages
            where id = v_msg_id
              and read_at is not null
              and sender_id = u_cust_a
              and receiver_id = u_prov_1
              and project_id = v_proj_id
              and body = 'Merhaba usta, yarın saat 10 uygun mu?'
          ) then
            v_passed := v_passed + 1;
          else
            v_failed := v_failed + 1;
            v_failures := array_append(
              v_failures,
              format('[T18i] Alıcı read_at güncellemesi başarısız (row_count=%s veya diğer alanlar değişti)', v_affected)
            );
          end if;
        end if;
      exception when others then
        reset role;
        perform set_config('request.jwt.claim.role', '', true);
        perform set_config('request.jwt.claim.sub', '', true);
        perform set_config('request.jwt.claims', '', true);
        v_failed := v_failed + 1;
        v_failures := array_append(v_failures, '[T18i] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
      end;
    end if;
  end if;

  -- T18j [Allowlist + geniş ifade taraması + 7 tablo davranış testi]:
  --      Asıl güvenlik kapısı 7 hassas tablo için tam PERMISSIVE politika allowlist'idir;
  --      ek olarak parantezli OR varyasyonları ((true) OR ..., ... OR (true)) taranır ve
  --      7 tablonun tamamında (izole review fixture dahil) gerçek yetkisiz erişim engeli doğrulanır.
  begin
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    select count(*) into v_cnt
    from pg_policies
    where schemaname = 'public'
      and tablename in ('users', 'user_roles', 'user_studio_projects', 'projects', 'proposals', 'messages', 'reviews')
      and permissive = 'PERMISSIVE'
      and (
        -- 1) Beklenen normal 001+002+003 PERMISSIVE politika allowlist'i dışında kalan her politika FAIL
        not (
          (tablename = 'users' and roles = array['authenticated']::name[] and (
            (policyname = 'users_select_self_or_admin' and cmd = 'SELECT' and with_check is null)
            or (policyname = 'users_insert_self' and cmd = 'INSERT' and qual is null)
            or (policyname = 'users_update_self_or_admin' and cmd = 'UPDATE')
          ))
          or (tablename = 'user_roles' and roles = array['authenticated']::name[] and (
            (policyname = 'user_roles_select_self_or_admin' and cmd = 'SELECT' and with_check is null)
            or (policyname = 'user_roles_insert_self_customer_or_pending' and cmd = 'INSERT' and qual is null)
            or (policyname = 'user_roles_insert_admin' and cmd = 'INSERT' and qual is null)
            or (policyname = 'user_roles_update_self_non_admin' and cmd = 'UPDATE')
            or (policyname = 'user_roles_update_admin' and cmd = 'UPDATE')
            or (policyname = 'user_roles_delete_self_pending_only' and cmd = 'DELETE' and with_check is null)
            or (policyname = 'user_roles_delete_admin' and cmd = 'DELETE' and with_check is null)
          ))
          or (tablename = 'user_studio_projects' and roles = array['authenticated']::name[] and (
            (policyname = 'user_studio_projects_select_owner' and cmd = 'SELECT' and with_check is null)
            or (policyname = 'user_studio_projects_insert_owner' and cmd = 'INSERT' and qual is null)
            or (policyname = 'user_studio_projects_update_owner' and cmd = 'UPDATE')
            or (policyname = 'user_studio_projects_delete_owner' and cmd = 'DELETE' and with_check is null)
          ))
          or (tablename = 'projects' and (
            (
              policyname = 'projects_select_anon' and cmd = 'SELECT' and roles = array['anon']::name[]
              and with_check is null
              and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('status=''open''', 'status=''open''::text')
            )
            or (roles = array['authenticated']::name[] and (
              (policyname = 'projects_select_authenticated' and cmd = 'SELECT' and with_check is null)
              or (policyname = 'projects_insert_customer' and cmd = 'INSERT' and qual is null)
              or (policyname = 'projects_update_owner' and cmd = 'UPDATE')
              or (policyname = 'projects_delete_owner' and cmd = 'DELETE' and with_check is null)
            ))
          ))
          or (tablename = 'proposals' and roles = array['authenticated']::name[] and (
            (policyname = 'proposals_select_parties' and cmd = 'SELECT' and with_check is null)
            or (policyname = 'proposals_insert_provider' and cmd = 'INSERT' and qual is null)
            or (policyname = 'proposals_update_parties' and cmd = 'UPDATE')
          ))
          or (tablename = 'messages' and roles = array['authenticated']::name[] and (
            (policyname = 'messages_select_parties' and cmd = 'SELECT' and with_check is null)
            or (policyname = 'messages_insert_sender' and cmd = 'INSERT' and qual is null)
            or (policyname = 'messages_update_read' and cmd = 'UPDATE')
          ))
          or (tablename = 'reviews' and (
            (
              policyname = 'reviews_select_all' and cmd = 'SELECT'
              and roles <@ array['anon', 'authenticated']::name[]
              and roles @> array['anon', 'authenticated']::name[]
              and with_check is null
              and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') = 'true'
            )
            or (policyname = 'reviews_insert_customer' and cmd = 'INSERT' and roles = array['authenticated']::name[] and qual is null)
          ))
        )
        -- 2) Savunma derinliği: parantezli OR varyasyonları ((true) OR ..., ... OR (true)) ve PUBLIC/anon sızıntı taraması
        or 'public' = any(roles)
        or (
          not (tablename = 'reviews' and policyname = 'reviews_select_all')
          and (
            regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('true', '1=1')
            or lower(coalesce(qual, '')) ~ '(^|[^a-z0-9_])\(*\s*(true|1\s*=\s*1)\s*\)*\s+or\b|\bor\s+\(*\s*(true|1\s*=\s*1)\s*\)*($|[^a-z0-9_])'
          )
        )
        or regexp_replace(lower(coalesce(with_check, '')), '[\s()]+', '', 'g') in ('true', '1=1')
        or lower(coalesce(with_check, '')) ~ '(^|[^a-z0-9_])\(*\s*(true|1\s*=\s*1)\s*\)*\s+or\b|\bor\s+\(*\s*(true|1\s*=\s*1)\s*\)*($|[^a-z0-9_])'
      );

    -- Gerçek davranış doğrulaması 1: anon açık projeyi okuyabilmeli (=1), kapalı projeyi okuyamamalı (=0)
    -- İzole review fixture'ı: v_anon_closed_proj_id (completed) üzerinde u_prov_1 için ACCEPTED teklif oluşturularak
    -- tüm iş kuralları sağlanır; böylece u_cust_b review INSERT reddi yalnızca kullanıcı yetkisi nedeniyle gerçekleşir.
    v_anon_open_proj_id := null;
    v_anon_closed_proj_id := null;
    insert into public.projects (customer_id, title, category, service_mode, area_m2, status)
    values (u_cust_a, '__T18j_ANON_OPEN__', 'Acil Tesisat', 'urgent', 0, 'open')
    returning id into v_anon_open_proj_id;

    insert into public.projects (customer_id, title, category, service_mode, area_m2, status)
    values (u_cust_a, '__T18j_ANON_CLOSED__', 'Acil Tesisat', 'urgent', 0, 'completed')
    returning id into v_anon_closed_proj_id;

    insert into public.proposals (project_id, provider_id, price, duration_days, note, status)
    values (v_anon_closed_proj_id, u_prov_1, 1200, 1, '__T18j_ACCEPTED_PROP__', 'accepted');

    perform set_config('request.jwt.claim.role', 'anon', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;

    select count(*) into v_anon_open_cnt from public.projects where id = v_anon_open_proj_id;
    select count(*) into v_anon_closed_cnt from public.projects where id = v_anon_closed_proj_id;

    -- Gerçek davranış doğrulaması 2: Yetkisiz authenticated kullanıcı (u_cust_b) 7 hassas tabloda yetkisiz verilere erişememeli
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_cust_b::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_cust_b::text)::text, true);
    set local role authenticated;

    v_t18j_behav_ok := (
      (select count(*) from public.users where id = u_cust_a) = 0
      and (select count(*) from public.user_roles where user_id = u_cust_a) = 0
      and (v_studio_id is null or (select count(*) from public.user_studio_projects where id = v_studio_id) = 0)
      and (v_prop_id is null or (select count(*) from public.proposals where id = v_prop_id) = 0)
      and (v_msg_id is null or (select count(*) from public.messages where id = v_msg_id) = 0)
      and (select count(*) from public.projects where id = v_anon_closed_proj_id) = 0
    );

    -- reviews yetkisiz INSERT engeli (u_cust_b, u_cust_a'nın kapalı projesine yorum ekleyememeli: 42501)
    v_blocked := false;
    begin
      insert into public.reviews (project_id, reviewer_id, provider_id, rating, comment)
      values (v_anon_closed_proj_id, u_cust_b, u_prov_1, 5, '__T18j_UNAUTH_REV__');
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    v_t18j_behav_ok := v_t18j_behav_ok
      and v_blocked
      and not exists (select 1 from public.reviews where project_id = v_anon_closed_proj_id and reviewer_id = u_cust_b);

    if v_cnt = 0 and v_anon_open_cnt = 1 and v_anon_closed_cnt = 0 and v_t18j_behav_ok then
      v_passed := v_passed + 1;
    else
      v_failed := v_failed + 1;
      v_failures := array_append(
        v_failures,
        format('[T18j] Politika/davranış kontrolü başarısız (beklenmeyen_policy=%s, anon_open=%s, anon_closed=%s, behav_7tablo=%s)',
          v_cnt, v_anon_open_cnt, v_anon_closed_cnt, v_t18j_behav_ok)
      );
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_failed := v_failed + 1;
    v_failures := array_append(v_failures, '[T18j] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  raise notice 'BÖLÜM A ÖZETİ: PASS=% | FAIL=% | SKIPPED=% (Atlananlar PASS sayısına dahil edilmedi).',
    v_passed, v_failed, v_skipped;

  if v_failed > 0 then
    raise notice 'BÖLÜM A BAŞARISIZ TESTLER: %', array_to_string(v_failures, ' ; ');
  end if;

  v_a_failed := v_failed;
  v_a_failures := v_failures;
  raise exception using errcode = 'P9001', message = '__LAZIM_PART_A_CLEANUP__';
    end;
  exception
    when sqlstate 'P9001' then
      null; -- Bölüm A alt-transaction'ı (tüm fixture/rol/JWT değişiklikleri) geri alındı; Bölüm B bağımsız çalışır
    when others then
      v_a_failed := v_a_failed + 1;
      v_a_failures := array_append(v_a_failures, '[BÖLÜM-A-UNHANDLED] (' || sqlstate || '): ' || sqlerrm);
  end;

  -- ==========================================================================
  -- BÖLÜM B (T14a–T14g): ROLLBACK UYGULANMIŞ GÜVENLİK PROFİLİ DOĞRULAMASI
  --                      (002_003_faz1_rollback.sql SONRASI AYRI TEST ORTAMI)
  --
  -- Bağımsız alt-transaction (P9002) ve hata toplayıcı.
  -- Bölüm A başarısız olsa dahi ON_ERROR_STOP=1 altında mutlaka çalışır ve
  -- kendi PASS / FAIL / SKIPPED özetini raporlar.
  -- ==========================================================================
  begin
    declare
  u_rb_cust            uuid := '99999999-9999-4999-8999-999999999999';
  u_rb_prov            uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  u_rb_third           uuid := '14141414-1414-4414-8414-141414141414';
  u_rb_pending_prov    uuid := '15151515-1515-4515-8515-151515151515';
  v_rb_proj_id         uuid;
  v_rb_prop_id         uuid;
  v_is_normal_003      boolean;
  v_is_rolled_back_env boolean;
  v_rb_profile_ok      boolean;
  v_admin_approve_oid  regprocedure;
  v_admin_approve_exec boolean;
  v_blocked            boolean;
  v_blocked_2          boolean;
  v_role_valid         boolean;
  v_pending_ok         boolean;
  v_prop_pre_1         boolean;
  v_prop_ok_1          boolean;
  v_prop_pre_2         boolean;
  v_prop_ok_2          boolean;
  v_err_state          text;
  v_err_msg            text;
  v_cnt                integer;
  v_self_cnt_a         integer;
  v_other_cnt_a        integer;
  v_self_cnt_b         integer;
  v_other_cnt_b        integer;
  v_rb_affected        integer;
  v_rb_passed          integer := 0;
  v_rb_failed          integer := 0;
  v_rb_skipped         integer := 0;
  v_rb_failures        text[]  := array[]::text[];
begin
  -- 0) admin_approve_user_role fonksiyonunun varlığını ve EXECUTE yetkisini güvenli (42883 fırlatmadan) çöz
  v_admin_approve_oid := to_regprocedure('public.admin_approve_user_role(uuid, text, boolean)');
  v_admin_approve_exec := case
    when v_admin_approve_oid is not null
      then has_function_privilege('authenticated', v_admin_approve_oid, 'EXECUTE')
    else false
  end;

  -- 1) Ortam profili tespiti: normal 001+002+003 profilinin her kritik politikasında
  --    cmd, roles, permissive, qual ve with_check alanlarını beklenen migration tanımıyla doğrula;
  --    kısmen uygulanmış veya belirsiz profil normal sayılmaz ve SKIPPED olmaz.
  select (
    exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'users' and policyname = 'users_select_self_or_admin'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT' and roles = array['authenticated']::name[]
        and qual ilike '%auth.uid()%' and qual ilike '%is_admin%' and with_check is null
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'users' and policyname = 'users_update_self_or_admin'
        and permissive = 'PERMISSIVE' and cmd = 'UPDATE' and roles = array['authenticated']::name[]
        and qual ilike '%auth.uid()%' and qual ilike '%is_admin%'
        and with_check ilike '%auth.uid()%' and with_check ilike '%is_admin%'
    )
    and not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'users' and policyname in ('users_select_self_only', 'users_select_all')
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'user_roles' and policyname = 'user_roles_select_self_or_admin'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT' and roles = array['authenticated']::name[]
        and qual ilike '%auth.uid()%' and qual ilike '%is_admin%' and with_check is null
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'user_roles' and policyname = 'user_roles_insert_admin'
        and permissive = 'PERMISSIVE' and cmd = 'INSERT' and roles = array['authenticated']::name[]
        and qual is null and with_check ilike '%is_admin%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'user_roles' and policyname = 'user_roles_update_admin'
        and permissive = 'PERMISSIVE' and cmd = 'UPDATE' and roles = array['authenticated']::name[]
        and qual ilike '%is_admin%' and with_check ilike '%is_admin%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'user_roles' and policyname = 'user_roles_delete_admin'
        and permissive = 'PERMISSIVE' and cmd = 'DELETE' and roles = array['authenticated']::name[]
        and qual ilike '%is_admin%' and with_check is null
    )
    and not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'user_roles' and policyname = 'user_roles_select_self_only'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'user_studio_projects' and policyname = 'user_studio_projects_select_owner'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT' and roles = array['authenticated']::name[]
        and qual ilike '%auth.uid()%' and qual ilike '%is_admin%' and with_check is null
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'projects' and policyname = 'projects_select_anon'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT' and roles = array['anon']::name[] and with_check is null
        and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('status=''open''', 'status=''open''::text')
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'projects' and policyname = 'projects_select_authenticated'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT' and roles = array['authenticated']::name[]
        and qual ilike '%open%' and qual ilike '%auth.uid()%'
        and qual ilike '%has_proposal_on_project%' and qual ilike '%is_admin%' and with_check is null
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'proposals' and policyname = 'proposals_insert_provider'
        and permissive = 'PERMISSIVE' and cmd = 'INSERT' and roles = array['authenticated']::name[]
        and qual is null and with_check ilike '%auth.uid()%'
        and with_check ilike '%has_role%'
        and with_check ilike '%is_open_project_for_other_user%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'reviews' and policyname = 'reviews_select_all'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT'
        and roles <@ array['anon', 'authenticated']::name[]
        and roles @> array['anon', 'authenticated']::name[]
        and with_check is null
        and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') = 'true'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'reviews' and policyname = 'reviews_insert_customer'
        and permissive = 'PERMISSIVE' and cmd = 'INSERT' and roles = array['authenticated']::name[]
        and qual is null and with_check ilike '%auth.uid()%'
        and with_check ilike '%can_review_project_provider%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'messages' and policyname = 'messages_insert_sender'
        and permissive = 'PERMISSIVE' and cmd = 'INSERT' and roles = array['authenticated']::name[]
        and qual is null and with_check ilike '%auth.uid()%'
        and with_check ilike '%can_send_project_message%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'messages' and policyname = 'messages_update_read'
        and permissive = 'PERMISSIVE' and cmd = 'UPDATE' and roles = array['authenticated']::name[]
        and qual ilike '%receiver_id%' and qual ilike '%is_admin%'
        and with_check ilike '%receiver_id%' and with_check ilike '%is_admin%'
    )
    and v_admin_approve_oid is not null
    and v_admin_approve_exec
    and not has_table_privilege('anon', 'public.users', 'SELECT')
    and not has_column_privilege('anon', 'public.projects', 'cad_data', 'SELECT')
    and not has_column_privilege('anon', 'public.projects', 'studio_3d_data', 'SELECT')
    and not has_column_privilege('authenticated', 'public.projects', 'cad_data', 'SELECT')
    and not has_column_privilege('authenticated', 'public.projects', 'studio_3d_data', 'SELECT')
    and not has_table_privilege('authenticated', 'public.proposals', 'DELETE')
    and not has_table_privilege('authenticated', 'public.messages', 'DELETE')
    and not has_table_privilege('authenticated', 'public.reviews', 'UPDATE')
    and not has_table_privilege('authenticated', 'public.reviews', 'DELETE')
    -- Normal 001+002+003 profili için 7 hassas tabloda sıkı PERMISSIVE politika allowlist + parantezli OR taraması
    and not exists (
      select 1 from pg_policies
      where schemaname = 'public'
        and tablename in ('users', 'user_roles', 'user_studio_projects', 'projects', 'proposals', 'messages', 'reviews')
        and permissive = 'PERMISSIVE'
        and (
          not (
            (tablename = 'users' and roles = array['authenticated']::name[] and (
              (policyname = 'users_select_self_or_admin' and cmd = 'SELECT' and with_check is null)
              or (policyname = 'users_insert_self' and cmd = 'INSERT' and qual is null)
              or (policyname = 'users_update_self_or_admin' and cmd = 'UPDATE')
            ))
            or (tablename = 'user_roles' and roles = array['authenticated']::name[] and (
              (policyname = 'user_roles_select_self_or_admin' and cmd = 'SELECT' and with_check is null)
              or (policyname = 'user_roles_insert_self_customer_or_pending' and cmd = 'INSERT' and qual is null)
              or (policyname = 'user_roles_insert_admin' and cmd = 'INSERT' and qual is null)
              or (policyname = 'user_roles_update_self_non_admin' and cmd = 'UPDATE')
              or (policyname = 'user_roles_update_admin' and cmd = 'UPDATE')
              or (policyname = 'user_roles_delete_self_pending_only' and cmd = 'DELETE' and with_check is null)
              or (policyname = 'user_roles_delete_admin' and cmd = 'DELETE' and with_check is null)
            ))
            or (tablename = 'user_studio_projects' and roles = array['authenticated']::name[] and (
              (policyname = 'user_studio_projects_select_owner' and cmd = 'SELECT' and with_check is null)
              or (policyname = 'user_studio_projects_insert_owner' and cmd = 'INSERT' and qual is null)
              or (policyname = 'user_studio_projects_update_owner' and cmd = 'UPDATE')
              or (policyname = 'user_studio_projects_delete_owner' and cmd = 'DELETE' and with_check is null)
            ))
            or (tablename = 'projects' and (
              (
                policyname = 'projects_select_anon' and cmd = 'SELECT' and roles = array['anon']::name[]
                and with_check is null
                and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('status=''open''', 'status=''open''::text')
              )
              or (roles = array['authenticated']::name[] and (
                (policyname = 'projects_select_authenticated' and cmd = 'SELECT' and with_check is null)
                or (policyname = 'projects_insert_customer' and cmd = 'INSERT' and qual is null)
                or (policyname = 'projects_update_owner' and cmd = 'UPDATE')
                or (policyname = 'projects_delete_owner' and cmd = 'DELETE' and with_check is null)
              ))
            ))
            or (tablename = 'proposals' and roles = array['authenticated']::name[] and (
              (policyname = 'proposals_select_parties' and cmd = 'SELECT' and with_check is null)
              or (policyname = 'proposals_insert_provider' and cmd = 'INSERT' and qual is null)
              or (policyname = 'proposals_update_parties' and cmd = 'UPDATE')
            ))
            or (tablename = 'messages' and roles = array['authenticated']::name[] and (
              (policyname = 'messages_select_parties' and cmd = 'SELECT' and with_check is null)
              or (policyname = 'messages_insert_sender' and cmd = 'INSERT' and qual is null)
              or (policyname = 'messages_update_read' and cmd = 'UPDATE')
            ))
            or (tablename = 'reviews' and (
              (
                policyname = 'reviews_select_all' and cmd = 'SELECT'
                and roles <@ array['anon', 'authenticated']::name[]
                and roles @> array['anon', 'authenticated']::name[]
                and with_check is null
                and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') = 'true'
              )
              or (policyname = 'reviews_insert_customer' and cmd = 'INSERT' and roles = array['authenticated']::name[] and qual is null)
            ))
          )
          or 'public' = any(roles)
          or (
            not (tablename = 'reviews' and policyname = 'reviews_select_all')
            and (
              regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('true', '1=1')
              or lower(coalesce(qual, '')) ~ '(^|[^a-z0-9_])\(*\s*(true|1\s*=\s*1)\s*\)*\s+or\b|\bor\s+\(*\s*(true|1\s*=\s*1)\s*\)*($|[^a-z0-9_])'
            )
          )
          or regexp_replace(lower(coalesce(with_check, '')), '[\s()]+', '', 'g') in ('true', '1=1')
          or lower(coalesce(with_check, '')) ~ '(^|[^a-z0-9_])\(*\s*(true|1\s*=\s*1)\s*\)*\s+or\b|\bor\s+\(*\s*(true|1\s*=\s*1)\s*\)*($|[^a-z0-9_])'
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
    and exists (select 1 from pg_trigger where tgname = 'trg_users_protect_sensitive_cols' and tgrelid = 'public.users'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.protect_users_sensitive_columns()'))
    and exists (select 1 from pg_trigger where tgname = 'trg_user_roles_protect_mutations' and tgrelid = 'public.user_roles'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.protect_user_roles_mutations()'))
    and exists (select 1 from pg_trigger where tgname = 'trg_proposals_protect_party_updates' and tgrelid = 'public.proposals'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.protect_proposal_party_updates()'))
    and exists (select 1 from pg_trigger where tgname = 'trg_messages_protect_mutations' and tgrelid = 'public.messages'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.protect_messages_mutations()'))
    and exists (select 1 from pg_trigger where tgname = 'trg_users_sync_public_profile' and tgrelid = 'public.users'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.sync_user_public_profile()'))
    and exists (select 1 from pg_trigger where tgname = 'trg_reviews_rating' and tgrelid = 'public.reviews'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.refresh_provider_rating()'))
  ) into v_is_normal_003;

  select (
    exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'users' and policyname = 'users_select_self_only'
    )
    or exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'user_roles' and policyname = 'user_roles_select_self_only'
    )
    or v_admin_approve_oid is null
    or not v_admin_approve_exec
  ) into v_is_rolled_back_env;

  -- Yalnızca normal 001+002+003 profilinde T14a–T14g SKIPPED olur
  if v_is_normal_003 and not v_is_rolled_back_env then
    v_rb_skipped := 7;
    raise notice 'BÖLÜM B ÖZETİ: PASS=% | FAIL=% | SKIPPED=% (BEKLENEN DAVRANIŞ: Bu veritabanında rollback uygulanmamış [normal 001+002+003 profili]; T14a-T14g rollback testleri atlandı ve PASS sayısına eklenmedi).',
      v_rb_passed, v_rb_failed, v_rb_skipped;
    raise exception using errcode = 'P9002', message = '__LAZIM_PART_B_CLEANUP__';
  end if;

  -- 2) Rollback profili (veya belirsiz/eksik rollback durumu) tespit edildi:
  --    Her kritik politika için permissive, cmd, roles, tam normalize qual/with_check,
  --    beklenen OR dal sayısı, 7 tablo PERMISSIVE allowlist ve etkin trigger->fonksiyon bağlantısı doğrulanır.
  select (
    exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'users' and policyname = 'users_select_self_only'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT' and roles = array['authenticated']::name[]
        and with_check is null and lower(qual) !~ '\bor\b'
        and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('selectauth.uid()=id', 'id=selectauth.uid()')
    )
    and not exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'users' and policyname in ('users_select_self_or_admin', 'users_select_all')
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'user_roles' and policyname = 'user_roles_select_self_only'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT' and roles = array['authenticated']::name[]
        and with_check is null and lower(qual) !~ '\bor\b'
        and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('user_id=selectauth.uid()', 'selectauth.uid()=user_id')
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'user_studio_projects' and policyname = 'user_studio_projects_select_owner'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT' and roles = array['authenticated']::name[]
        and with_check is null and lower(qual) !~ '\bor\b'
        and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('user_id=selectauth.uid()', 'selectauth.uid()=user_id')
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'projects' and policyname = 'projects_select_anon'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT' and roles = array['anon']::name[] and with_check is null
        and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('status=''open''', 'status=''open''::text')
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'projects' and policyname = 'projects_select_authenticated'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT' and roles = array['authenticated']::name[]
        and with_check is null
        and coalesce(array_length(regexp_split_to_array(lower(qual), '\bor\b'), 1), 0) = 3
        and qual ilike '%open%' and qual ilike '%customer_id%' and qual ilike '%auth.uid()%'
        and qual ilike '%private.has_proposal_on_project%' and qual not ilike '%is_admin%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'proposals' and policyname = 'proposals_insert_provider'
        and permissive = 'PERMISSIVE' and cmd = 'INSERT' and roles = array['authenticated']::name[]
        and qual is null
        and coalesce(array_length(regexp_split_to_array(lower(with_check), '\bor\b'), 1), 0) = 2
        and with_check ilike '%auth.uid()%' and with_check ilike '%provider_id%' and with_check ilike '%pending%'
        and with_check ilike '%private.is_open_project_for_other_user%'
        and with_check ilike '%private.has_role(%provider%'
        and with_check ilike '%private.has_role(%architect%'
        and with_check not ilike '%is_admin%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'reviews' and policyname = 'reviews_select_all'
        and permissive = 'PERMISSIVE' and cmd = 'SELECT'
        and roles <@ array['anon', 'authenticated']::name[]
        and roles @> array['anon', 'authenticated']::name[]
        and with_check is null
        and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') = 'true'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'reviews' and policyname = 'reviews_insert_customer'
        and permissive = 'PERMISSIVE' and cmd = 'INSERT' and roles = array['authenticated']::name[]
        and qual is null and lower(with_check) !~ '\bor\b'
        and with_check ilike '%auth.uid()%' and with_check ilike '%reviewer_id%'
        and with_check ilike '%private.can_review_project_provider%'
        and with_check not ilike '%is_admin%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'messages' and policyname = 'messages_insert_sender'
        and permissive = 'PERMISSIVE' and cmd = 'INSERT' and roles = array['authenticated']::name[]
        and qual is null and lower(with_check) !~ '\bor\b'
        and with_check ilike '%auth.uid()%' and with_check ilike '%sender_id%'
        and with_check ilike '%private.can_send_project_message%'
        and with_check not ilike '%is_admin%'
    )
    and exists (
      select 1 from pg_policies
      where schemaname = 'public' and tablename = 'messages' and policyname = 'messages_update_read'
        and permissive = 'PERMISSIVE' and cmd = 'UPDATE' and roles = array['authenticated']::name[]
        and lower(qual) !~ '\bor\b' and lower(with_check) !~ '\bor\b'
        and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('receiver_id=selectauth.uid()', 'selectauth.uid()=receiver_id')
        and regexp_replace(lower(coalesce(with_check, '')), '[\s()]+', '', 'g') in ('receiver_id=selectauth.uid()', 'selectauth.uid()=receiver_id')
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
    and v_admin_approve_oid is not null
    and not v_admin_approve_exec
    -- Rollback profili için 7 hassas tabloda sıkı PERMISSIVE politika allowlist + parantezli OR + is_admin taraması
    and not exists (
      select 1 from pg_policies
      where schemaname = 'public'
        and tablename in ('users', 'user_roles', 'user_studio_projects', 'projects', 'proposals', 'messages', 'reviews')
        and permissive = 'PERMISSIVE'
        and (
          not (
            (tablename = 'users' and roles = array['authenticated']::name[] and (
              (policyname = 'users_select_self_only' and cmd = 'SELECT' and with_check is null)
              or (policyname = 'users_insert_self' and cmd = 'INSERT' and qual is null)
              or (policyname = 'users_update_self' and cmd = 'UPDATE')
            ))
            or (tablename = 'user_roles' and roles = array['authenticated']::name[] and (
              (policyname = 'user_roles_select_self_only' and cmd = 'SELECT' and with_check is null)
              or (policyname = 'user_roles_insert_self_customer_or_pending' and cmd = 'INSERT' and qual is null)
              or (policyname = 'user_roles_update_self_non_admin' and cmd = 'UPDATE')
              or (policyname = 'user_roles_delete_self_pending_only' and cmd = 'DELETE' and with_check is null)
            ))
            or (tablename = 'user_studio_projects' and roles = array['authenticated']::name[] and (
              (policyname = 'user_studio_projects_select_owner' and cmd = 'SELECT' and with_check is null)
              or (policyname = 'user_studio_projects_insert_owner' and cmd = 'INSERT' and qual is null)
              or (policyname = 'user_studio_projects_update_owner' and cmd = 'UPDATE')
              or (policyname = 'user_studio_projects_delete_owner' and cmd = 'DELETE' and with_check is null)
            ))
            or (tablename = 'projects' and (
              (
                policyname = 'projects_select_anon' and cmd = 'SELECT' and roles = array['anon']::name[]
                and with_check is null
                and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('status=''open''', 'status=''open''::text')
              )
              or (roles = array['authenticated']::name[] and (
                (policyname = 'projects_select_authenticated' and cmd = 'SELECT' and with_check is null)
                or (policyname = 'projects_insert_customer' and cmd = 'INSERT' and qual is null)
                or (policyname = 'projects_update_owner' and cmd = 'UPDATE')
                or (policyname = 'projects_delete_owner' and cmd = 'DELETE' and with_check is null)
              ))
            ))
            or (tablename = 'proposals' and roles = array['authenticated']::name[] and (
              (policyname = 'proposals_select_parties' and cmd = 'SELECT' and with_check is null)
              or (policyname = 'proposals_insert_provider' and cmd = 'INSERT' and qual is null)
              or (policyname = 'proposals_update_parties' and cmd = 'UPDATE')
            ))
            or (tablename = 'messages' and roles = array['authenticated']::name[] and (
              (policyname = 'messages_select_parties' and cmd = 'SELECT' and with_check is null)
              or (policyname = 'messages_insert_sender' and cmd = 'INSERT' and qual is null)
              or (policyname = 'messages_update_read' and cmd = 'UPDATE')
            ))
            or (tablename = 'reviews' and (
              (
                policyname = 'reviews_select_all' and cmd = 'SELECT'
                and roles <@ array['anon', 'authenticated']::name[]
                and roles @> array['anon', 'authenticated']::name[]
                and with_check is null
                and regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') = 'true'
              )
              or (policyname = 'reviews_insert_customer' and cmd = 'INSERT' and roles = array['authenticated']::name[] and qual is null)
            ))
          )
          or coalesce(qual, '') ilike '%is_admin%'
          or coalesce(with_check, '') ilike '%is_admin%'
          or 'public' = any(roles)
          or (
            not (tablename = 'reviews' and policyname = 'reviews_select_all')
            and (
              regexp_replace(lower(coalesce(qual, '')), '[\s()]+', '', 'g') in ('true', '1=1')
              or lower(coalesce(qual, '')) ~ '(^|[^a-z0-9_])\(*\s*(true|1\s*=\s*1)\s*\)*\s+or\b|\bor\s+\(*\s*(true|1\s*=\s*1)\s*\)*($|[^a-z0-9_])'
            )
          )
          or regexp_replace(lower(coalesce(with_check, '')), '[\s()]+', '', 'g') in ('true', '1=1')
          or lower(coalesce(with_check, '')) ~ '(^|[^a-z0-9_])\(*\s*(true|1\s*=\s*1)\s*\)*\s+or\b|\bor\s+\(*\s*(true|1\s*=\s*1)\s*\)*($|[^a-z0-9_])'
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
    and exists (select 1 from pg_trigger where tgname = 'trg_users_protect_sensitive_cols' and tgrelid = 'public.users'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.protect_users_sensitive_columns()'))
    and exists (select 1 from pg_trigger where tgname = 'trg_user_roles_protect_mutations' and tgrelid = 'public.user_roles'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.protect_user_roles_mutations()'))
    and exists (select 1 from pg_trigger where tgname = 'trg_proposals_protect_party_updates' and tgrelid = 'public.proposals'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.protect_proposal_party_updates()'))
    and exists (select 1 from pg_trigger where tgname = 'trg_messages_protect_mutations' and tgrelid = 'public.messages'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.protect_messages_mutations()'))
    and exists (select 1 from pg_trigger where tgname = 'trg_users_sync_public_profile' and tgrelid = 'public.users'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.sync_user_public_profile()'))
    and exists (select 1 from pg_trigger where tgname = 'trg_reviews_rating' and tgrelid = 'public.reviews'::regclass and not tgisinternal and tgenabled <> 'D' and tgfoid = to_regprocedure('public.refresh_provider_rating()'))
  ) into v_rb_profile_ok;

  if not v_rb_profile_ok then
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(
      v_rb_failures,
      '[T14-PROFILE] Rollback profili tespit edildi ancak bir veya daha fazla güvenlik koşulu (politika/yetki/fonksiyon/tetikleyici) sağlanmadı'
    );
  end if;

  -- T14a [Rollback uygulanmış profil + gerçek anon SELECT]: anon public.users SELECT yetkisi kapalı ve gerçek SELECT 42501 ile engellenmeli
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'anon', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;

    v_blocked := false;
    v_err_state := null;
    v_err_msg := null;
    begin
      perform 1 from public.users limit 1;
    exception
      when insufficient_privilege then
        v_err_state := sqlstate;
        v_err_msg := sqlerrm;
        if sqlstate = '42501' then
          v_blocked := true;
        end if;
      when others then
        v_err_state := sqlstate;
        v_err_msg := sqlerrm;
        v_blocked := false;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    if not has_table_privilege('anon', 'public.users', 'SELECT')
       and v_blocked
       and v_err_state = '42501' then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(
        v_rb_failures,
        format('[T14a] anon public.users SELECT 42501 ile engellenmedi (has_priv=%s, sqlstate=%s, err=%s)',
          has_table_privilege('anon', 'public.users', 'SELECT'), coalesce(v_err_state, 'NONE'), coalesce(v_err_msg, 'NONE'))
      );
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14a] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- Rollback test fixture kurulumu — kontrollü hata yakalama [Rol: postgres]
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
      (u_rb_cust,         'test_rb_cust@lazim.local',         '{"full_name":"Rollback Müşteri","role":"customer"}'::jsonb,       'authenticated', 'authenticated'),
      (u_rb_prov,         'test_rb_prov@lazim.local',         '{"full_name":"Rollback Usta","role":"customer"}'::jsonb,          'authenticated', 'authenticated'),
      (u_rb_third,        'test_rb_third@lazim.local',        '{"full_name":"Rollback Üçüncü","role":"customer"}'::jsonb,        'authenticated', 'authenticated'),
      (u_rb_pending_prov, 'test_rb_pending_prov@lazim.local', '{"full_name":"Rollback Onaysız Usta","role":"provider"}'::jsonb,  'authenticated', 'authenticated');

    insert into public.projects (customer_id, title, category, service_mode, area_m2)
    values (u_rb_cust, 'Rollback Proje', 'Acil Tesisat', 'urgent', 0) returning id into v_rb_proj_id;

    insert into public.proposals (project_id, provider_id, price, duration_days, note)
    values (v_rb_proj_id, u_rb_prov, 2000, 2, 'Rollback teklifi') returning id into v_rb_prop_id;

    reset role;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_skipped := v_rb_skipped + 6;
    v_rb_failures := array_append(v_rb_failures, '[FIXTURE-RB] Rollback fixture kurulumu başarısız (' || sqlstate || '): ' || sqlerrm);
    raise notice 'BÖLÜM B ÖZETİ: PASS=% | FAIL=% | SKIPPED=%', v_rb_passed, v_rb_failed, v_rb_skipped;
    v_b_failed := v_rb_failed;
    v_b_failures := v_rb_failures;
    raise exception using errcode = 'P9002', message = '__LAZIM_PART_B_CLEANUP__';
  end;

  -- T14b [Rollback uygulanmış profil — iki kullanıcıyla gerçek RLS görünürlük testi]:
  --      users_select_all yok; u_rb_cust ve u_rb_prov yalnızca kendi kayıtlarını görebilmeli, birbirlerinin kaydını görememeli
  begin
    select count(*) into v_cnt
    from pg_policies
    where schemaname = 'public'
      and tablename = 'users'
      and policyname in ('users_select_all', 'users_select_self_or_admin');

    -- Kullanıcı 1 (u_rb_cust) görünürlük kontrolü
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_cust::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_cust::text)::text, true);
    set local role authenticated;

    select count(*) into v_self_cnt_a from public.users where id = u_rb_cust;
    select count(*) into v_other_cnt_a from public.users where id = u_rb_prov;

    -- Kullanıcı 2 (u_rb_prov) görünürlük kontrolü
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_prov::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_prov::text)::text, true);
    set local role authenticated;

    select count(*) into v_self_cnt_b from public.users where id = u_rb_prov;
    select count(*) into v_other_cnt_b from public.users where id = u_rb_cust;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    if v_cnt = 0
       and v_self_cnt_a = 1 and v_other_cnt_a = 0
       and v_self_cnt_b = 1 and v_other_cnt_b = 0 then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(
        v_rb_failures,
        format('[T14b] users gerçek RLS görünürlük testi başarısız (genis_policy=%s, cust_kendi=%s, cust_diger=%s, prov_kendi=%s, prov_diger=%s)',
          v_cnt, v_self_cnt_a, v_other_cnt_a, v_self_cnt_b, v_other_cnt_b)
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

  -- T14g [Rollback uygulanmış profil — u_rb_pending_prov]: Pending provider başka kullanıcının açık projesine teklif verememeli (42501) + kayıt oluşmamalı
  begin
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    -- Fixture doğrulaması: u_rb_pending_prov için auth.users, public.users (role=customer, verified=false),
    -- user_profiles (primary_role=customer, verified=false), user_roles (customer=active/primary,
    -- provider=pending/non-primary, aktif provider/architect yok) ve başka kullanıcıya ait açık proje doğrulanmalı
    select (
      exists (
        select 1 from auth.users
        where id = u_rb_pending_prov
      )
      and exists (
        select 1 from public.users
        where id = u_rb_pending_prov and role = 'customer' and verified = false
      )
      and exists (
        select 1 from public.user_profiles
        where user_id = u_rb_pending_prov and primary_role = 'customer' and verified = false
      )
      and exists (
        select 1 from public.user_roles
        where user_id = u_rb_pending_prov and role_code = 'customer' and status = 'active' and is_primary = true
      )
      and exists (
        select 1 from public.user_roles
        where user_id = u_rb_pending_prov and role_code = 'provider' and status = 'pending' and is_primary = false
      )
      and not exists (
        select 1 from public.user_roles
        where user_id = u_rb_pending_prov and role_code in ('provider', 'architect') and status = 'active'
      )
      and exists (
        select 1 from public.projects
        where id = v_rb_proj_id and customer_id = u_rb_cust and customer_id <> u_rb_pending_prov and status = 'open'
      )
    ) into v_pending_ok;

    if not v_pending_ok then
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(v_rb_failures, '[T14g] Pending provider fixture doğrulaması başarısız (provider rolü pending değil veya proje başka kullanıcıya ait açık proje değil)');
    else
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_rb_pending_prov::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_pending_prov::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      v_err_state := null;
      v_err_msg := null;
      begin
        insert into public.proposals (project_id, provider_id, price, duration_days, note)
        values (v_rb_proj_id, u_rb_pending_prov, 1000, 1, 'Pending provider rollback teklifi');
      exception
        when insufficient_privilege then
          v_err_state := sqlstate;
          v_err_msg := sqlerrm;
          if sqlstate = '42501' then
            v_blocked := true;
          end if;
        when others then
          v_err_state := sqlstate;
          v_err_msg := sqlerrm;
          v_blocked := false;
      end;

      reset role;
      perform set_config('request.jwt.claim.role', '', true);
      perform set_config('request.jwt.claim.sub', '', true);
      perform set_config('request.jwt.claims', '', true);

      if v_blocked
         and v_err_state = '42501'
         and not exists (select 1 from public.proposals where project_id = v_rb_proj_id and provider_id = u_rb_pending_prov) then
        v_rb_passed := v_rb_passed + 1;
      else
        v_rb_failed := v_rb_failed + 1;
        v_rb_failures := array_append(
          v_rb_failures,
          format('[T14g] Rollback sonrası pending provider başka kullanıcının açık projesine teklif verebildi veya beklenmeyen hata aldı (sqlstate=%s, err=%s)',
            coalesce(v_err_state, 'NONE'), coalesce(v_err_msg, 'NONE'))
        );
      end if;
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14g] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T14c [Rollback uygulanmış profil — u_rb_cust]: verified=true engelli (yalnızca 42501 veya 0 satır + veri değişmemeli)
  begin
    reset role;
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_cust::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_cust::text)::text, true);
    set local role authenticated;

    v_blocked := false;
    v_rb_affected := -1;
    begin
      update public.users set verified = true where id = u_rb_cust;
      get diagnostics v_rb_affected = row_count;
      if v_rb_affected = 0 then v_blocked := true; end if;
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    if v_blocked and exists (select 1 from public.users where id = u_rb_cust and verified = false) then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1; v_rb_failures := array_append(v_rb_failures, '[T14c] Rollback sonrası verified=true yapılabildi veya veri değişti');
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14c] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T14d [Rollback uygulanmış profil — u_rb_cust]: Geçerli 'seller' rolü doğrulanmalı; active seller INSERT yalnızca 42501 (yetki/RLS/trigger) ile engellenmeli (CHECK/FK hatası PASS sayılmaz)
  begin
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);

    select exists (
      select 1 from public.roles
      where code = 'seller' and requires_verification = true
    ) into v_role_valid;

    if not v_role_valid then
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(v_rb_failures, '[T14d] seller rolü public.roles tablosunda geçerli (requires_verification=true) değil');
    else
      perform set_config('request.jwt.claim.role', 'authenticated', true);
      perform set_config('request.jwt.claim.sub', u_rb_cust::text, true);
      perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_cust::text)::text, true);
      set local role authenticated;

      v_blocked := false;
      v_err_state := null;
      v_err_msg := null;
      begin
        insert into public.user_roles (user_id, role_code, status) values (u_rb_cust, 'seller', 'active');
      exception
        when insufficient_privilege then
          v_err_state := sqlstate;
          v_err_msg := sqlerrm;
          if sqlstate = '42501' then
            v_blocked := true;
          end if;
        when others then
          -- CHECK (23514) / FK (23503) vb. hatalar RLS/yetki başarısı sayılmaz
          v_err_state := sqlstate;
          v_err_msg := sqlerrm;
          v_blocked := false;
      end;

      reset role;
      perform set_config('request.jwt.claim.role', '', true);
      perform set_config('request.jwt.claim.sub', '', true);
      perform set_config('request.jwt.claims', '', true);

      if v_blocked
         and v_err_state = '42501'
         and not exists (select 1 from public.user_roles where user_id = u_rb_cust and role_code = 'seller' and status = 'active') then
        v_rb_passed := v_rb_passed + 1;
      else
        v_rb_failed := v_rb_failed + 1;
        v_rb_failures := array_append(
          v_rb_failures,
          format('[T14d] active seller INSERT 42501 ile engellenmedi veya kayıt oluştu (sqlstate=%s, err=%s)',
            coalesce(v_err_state, 'NONE'), coalesce(v_err_msg, 'NONE'))
        );
      end if;
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14d] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T14e [Rollback uygulanmış profil — u_rb_cust]: teklif fiyatı değiştirme engelli (yalnızca 42501 veya 0 satır + price=2000 kalmalı)
  begin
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
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    if v_blocked and exists (select 1 from public.proposals where id = v_rb_prop_id and price = 2000) then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1; v_rb_failures := array_append(v_rb_failures, '[T14e] Rollback sonrası teklif fiyatı değiştirilebildi veya fiyat değişti');
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14e] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  -- T14f [Rollback uygulanmış profil — u_rb_cust + u_rb_third]: Her iki deneme öncesinde ve sonrasında teklif mevcut ve provider_id=u_rb_prov kalmalı
  begin
    -- 1) Proje sahibi (u_rb_cust) provider_id değiştirme girişimi (ön-doğrulama + deneme + son-doğrulama)
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    select exists (select 1 from public.proposals where id = v_rb_prop_id and provider_id = u_rb_prov) into v_prop_pre_1;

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
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked := true; end if;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    select exists (select 1 from public.proposals where id = v_rb_prop_id and provider_id = u_rb_prov) into v_prop_ok_1;

    -- 2) Üçüncü kullanıcı (u_rb_third) provider_id değiştirme girişimi (ön-doğrulama + deneme + son-doğrulama)
    select exists (select 1 from public.proposals where id = v_rb_prop_id and provider_id = u_rb_prov) into v_prop_pre_2;

    perform set_config('request.jwt.claim.role', 'authenticated', true);
    perform set_config('request.jwt.claim.sub', u_rb_third::text, true);
    perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',u_rb_third::text)::text, true);
    set local role authenticated;

    v_blocked_2 := false;
    v_rb_affected := -1;
    begin
      update public.proposals set provider_id = u_rb_third where id = v_rb_prop_id;
      get diagnostics v_rb_affected = row_count;
      if v_rb_affected = 0 then v_blocked_2 := true; end if;
    exception when insufficient_privilege then
      if sqlstate = '42501' then v_blocked_2 := true; end if;
    end;

    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    select exists (select 1 from public.proposals where id = v_rb_prop_id and provider_id = u_rb_prov) into v_prop_ok_2;

    if v_prop_pre_1 and v_blocked and v_prop_ok_1
       and v_prop_pre_2 and v_blocked_2 and v_prop_ok_2 then
      v_rb_passed := v_rb_passed + 1;
    else
      v_rb_failed := v_rb_failed + 1;
      v_rb_failures := array_append(
        v_rb_failures,
        format('[T14f] Rollback sonrası provider_id koruması başarısız (pre1=%s, cust_blocked=%s, ok1=%s, pre2=%s, third_blocked=%s, ok2=%s)',
          v_prop_pre_1, v_blocked, v_prop_ok_1, v_prop_pre_2, v_blocked_2, v_prop_ok_2)
      );
    end if;
  exception when others then
    reset role;
    perform set_config('request.jwt.claim.role', '', true);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '', true);
    v_rb_failed := v_rb_failed + 1;
    v_rb_failures := array_append(v_rb_failures, '[T14f] Beklenmeyen SQL hatası (' || sqlstate || '): ' || sqlerrm);
  end;

  raise notice 'BÖLÜM B ÖZETİ: PASS=% | FAIL=% | SKIPPED=%', v_rb_passed, v_rb_failed, v_rb_skipped;
  if v_rb_failed > 0 then
    raise notice 'BÖLÜM B BAŞARISIZ TESTLER: %', array_to_string(v_rb_failures, ' ; ');
  end if;

  v_b_failed := v_rb_failed;
  v_b_failures := v_rb_failures;
  raise exception using errcode = 'P9002', message = '__LAZIM_PART_B_CLEANUP__';
    end;
  exception
    when sqlstate 'P9002' then
      null; -- Bölüm B alt-transaction'ı (tüm fixture/rol/JWT değişiklikleri) geri alındı
    when others then
      v_b_failed := v_b_failed + 1;
      v_b_failures := array_append(v_b_failures, '[BÖLÜM-B-UNHANDLED] (' || sqlstate || '): ' || sqlerrm);
  end;

  -- ==========================================================================
  -- TOPLAM SONUÇ KAPISI (Her iki bölüm de bağımsız çalışıp raporlandıktan sonra)
  -- Not: Dış `BEGIN` / `ROLLBACK` kullanılmadığı için `RAISE EXCEPTION` örtük
  -- transaction'ı anında ve temiz biçimde geri alır; `ON_ERROR_STOP=1` altında
  -- açık/bozuk (aborted) transaction kalmaz. Tüm DB değişiklikleri zaten
  -- P9001 ve P9002 alt-transaction'larıyla geri alınmıştır.
  -- ==========================================================================
  if v_a_failed > 0 or v_b_failed > 0 then
    raise exception 'DOĞRULAMA BAŞARISIZ (Bölüm A hata=%, Bölüm B hata=%) | Bölüm A: [%] | Bölüm B: [%]',
      v_a_failed,
      v_b_failed,
      array_to_string(v_a_failures, ' ; '),
      array_to_string(v_b_failures, ' ; ');
  end if;
end $$;
