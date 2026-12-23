# LAZIM — BAĞIMSIZ RLS VE GÜVENLİK TEST RAPORU

- **İncelenen Sürüm:** Faz 1 / Grup 1 — `v1.13`
- **Tarih:** 2026-12-16
- **Nihai Karar:** **TEST TAMAMLANAMADI** — Yerel ortamda izole PostgreSQL / Docker / Supabase CLI bulunmadığı ve canlı Supabase projesine bağlanılması yasak olduğu için gerçek veritabanı ve canlı RLS yürütme testleri gerçekleştirilememiştir. Yalnızca bağımsız statik SQL güvenlik denetimi (`audit_rls_independent.mjs` + `verify_grup1_v113.mjs`) tamamlanmıştır; statik inceleme tek başına **GÜVENLİ** kararı vermek için yeterli kabul edilmemiştir.

---

## 1. Test Ortamının Nasıl Oluşturulduğu

- **Gerçek PostgreSQL Test Ortamı:** **OLUŞTURULAMADI (BLOCKED).** Yerel makinede `psql`, `postgres`, `docker` ve `supabase` CLI araçlarının hiçbiri kurulu değildir.
- **Uygulanan Bağımsız Denetim Ortamı:** Mevcut SQL dosyaları salt okunur olarak yerel Node.js (v24.17.0) üzerinde çalışan bağımsız statik çözümleme betiği (`audit_rls_independent.mjs`) ile denetlenmiştir; orijinal SQL dosyalarının hiçbirinde değişiklik yapılmamıştır.

---

## 2. Canlı Sistemden Bağımsızlık Doğrulaması

- Canlı Supabase projesine **hiçbir ağ bağlantısı kurulmadı**.
- Hiçbir canlı veya uzak veritabanında **SQL çalıştırılmadı**.
- Gerçek kullanıcı verilerine **erişilmedi**.
- Orijinal SQL dosyaları (`001`, `002`, `003`, `rollback`, `rls_faz1_verification.sql`) bu bağımsız denetim kapsamında **değiştirilmedi**.

---

## 3. İncelenen SQL Dosyaları

1. `supabase/migrations/001_init_schema.sql` (342 satır)
2. `supabase/migrations/002_faz1_roles_profiles_studio.sql` (`v1.13`)
3. `supabase/migrations/003_faz1_rls_hardening.sql` (`v1.13`)
4. `supabase/rollback/002_003_faz1_rollback.sql` (`v1.13`)
5. `supabase/tests/rls_faz1_verification.sql` (`v1.13`)

---

## 4. Tablo Bazında RLS Durumu (Statik Kanıt — Gerçek PG Doğrulaması: BLOCKED)

| Tablo | `001` RLS | `003` `ENABLE RLS` | `DISABLE` / `NO FORCE` | Statik Durum | Gerçek PG Durumu |
|---|---|---|---|---|---|
| `public.users` | Aktif | `ENABLE ROW LEVEL SECURITY` | Yok | PASS | **BLOCKED** |
| `public.roles` | — (`002` ekler) | `ENABLE ROW LEVEL SECURITY` | Yok | PASS | **BLOCKED** |
| `public.user_roles` | — (`002` ekler) | `ENABLE ROW LEVEL SECURITY` | Yok | PASS | **BLOCKED** |
| `public.user_profiles` | — (`002` ekler) | `ENABLE ROW LEVEL SECURITY` | Yok | PASS | **BLOCKED** |
| `public.user_studio_projects` | — (`002` ekler) | `ENABLE ROW LEVEL SECURITY` | Yok | PASS | **BLOCKED** |
| `public.projects` | Aktif | `ENABLE ROW LEVEL SECURITY` | Yok | PASS | **BLOCKED** |
| `public.proposals` | Aktif | `ENABLE ROW LEVEL SECURITY` | Yok | PASS | **BLOCKED** |
| `public.messages` | Aktif | `ENABLE ROW LEVEL SECURITY` | Yok | PASS | **BLOCKED** |
| `public.reviews` | Aktif | `ENABLE ROW LEVEL SECURITY` | Yok | PASS | **BLOCKED** |

---

## 5. Politika Envanteri ve Değişiklik Karşılaştırması

### 5.1. `001_init_schema.sql` → `003_faz1_rls_hardening.sql` Karşılaştırması
- `001` toplam **15 politika** oluşturur.
- `003` bu 15 politikadan sertleştirilmesi gereken **12 politikayı** açıkça `DROP POLICY IF EXISTS` ile kaldırıp yeniler; dokunulmadan korunan **3 politika** yalnızca dar kapsamlı proje sahibi yazma politikalarıdır:
  1. `public.projects.projects_insert_customer` (`auth.uid() = customer_id`)
  2. `public.projects.projects_update_owner` (`auth.uid() = customer_id`)
  3. `public.projects.projects_delete_owner` (`auth.uid() = customer_id`)
- `003` toplam **26 politika** aktif bırakır (24 yeni/güncel + 3 korunan `001` projeler yazma politikası = 27 etkin politika; sıfır artık geniş `001` politikası).
- **Permissive OR Genişlemesi Kontrolü:**
  - `USING (true)` yalnızca kasıtlı salt-okunur kamuya açık 3 tabloda bulunur: `public.roles` (`roles_select_all`), `public.user_profiles` (`user_profiles_select_public`, 17 PII-siz sütun), `public.reviews` (`reviews_select_all`).
  - Hassas hiçbir tabloda (`users`, `user_roles`, `user_studio_projects`, `projects`, `proposals`, `messages`) `USING (true)` veya `WITH CHECK (true)` bulunmaz.
  - **Sınırlama:** Canlı/hedef veritabanında migration dosyaları dışında elle oluşturulmuş bilinmeyen permissive politikalar statik incelemeyle görülemez; bu kontrol gerçek PG ortamında `pg_policies` sorgusuyla (`T14` benzeri) doğrulanmalıdır.

### 5.2. `003` → `002_003_faz1_rollback.sql` Karşılaştırması
- Rollback yalnızca `003`'ün eklediği admin görünürlük/yönetim politikalarını kaldırır ve self/party kapsamına döner.
- Rollback sonrasında **korunan güvenlik mekanizmaları**: `anon` → `public.users` kapalı (`users_select_all` oluşturulmaz), `public.projects` CAD/3B sütun izolasyonu (16 güvenli sütun `GRANT`), `proposals_insert_provider` (aktif rol + `is_open_project_for_other_user`), `messages_insert_sender` (`can_send_project_message`), `messages_update_read` (yalnızca alıcı), `reviews_insert_customer` (`can_review_project_provider`), `DELETE`/`UPDATE` revoke'ları ve tüm 6 güvenlik tetikleyicisi (`trg_users_protect_sensitive_cols`, `trg_user_roles_protect_mutations`, `trg_proposals_protect_party_updates`, `trg_messages_protect_mutations`, `trg_users_sync_public_profile`, `trg_reviews_rating`).

---

## 6. `DROP POLICY` / `ALTER POLICY` / `DISABLE RLS` Kontrolleri (15 Madde Özeti)

| Kontrol | Statik Sonuç | Gerçek PG Sonucu | Kanıt |
|---|---|---|---|
| `DISABLE ROW LEVEL SECURITY` / `NO FORCE` yokluğu | **PASS** (5/5 dosya) | **BLOCKED** | `RLS-NODISABLE-*` = 0 eşleşme |
| `ALTER POLICY` ile sessiz gevşetme yokluğu | **PASS** (3/3 dosya) | **BLOCKED** | `RLS-NOALTER-*` = 0 eşleşme |
| `DROP POLICY` yalnızca hedeflenen eski/yenilenen politikaları kaldırır | **PASS** | **BLOCKED** | `RLS-001-UNTOUCHED` doğrulandı |
| Tüm `SECURITY DEFINER` fonksiyonlarda `SET search_path = ''` | **PASS** (002: 2/2, 003: 16/16) | **BLOCKED** | `SECDEF-SP-m002`, `SECDEF-SP-m003` |
| Beklenmeyen `USING(true)` / `WITH CHECK(true)` yokluğu | **PASS** (`003` & `rb`) | **BLOCKED** | `RLS-TRUE-m003`, `RLS-TRUE-rb` |
| Tekrar çalıştırmada (idempotency) politika kaybı/çoğalması yokluğu | **PASS** (statik `DROP IF EXISTS` + `CREATE`) | **BLOCKED** | Gerçek PG ikinci çalıştırma gerekli |

---

## 7. Kullanıcı ve Rol Testleri (`anon`, müşteri, onaysız/onaylı sağlayıcı, mimar, admin)

- **Durum:** **BLOCKED** (gerçek PostgreSQL oturumu ve `SET LOCAL ROLE` yürütmesi yapılamadı).
- **Hazır Test Kapsamı (`rls_faz1_verification.sql`):** `T1–T12`, `T14`, `T15`, `T16`, `T17`, `T18` tüm 6 rol profilini ayrı SAVEPOINT bloklarında test edecek şekilde tanımlıdır.

---

## 8. Proje ve CAD Güvenlik Testleri

- **Statik Doğrulama:** `public.projects` üzerinde `cad_data` ve `studio_3d_data` için tablo düzeyinde `SELECT` kaldırılmış, `public.public_open_projects` (`security_invoker = true`) ve `public.get_project_cad_data(uuid)` (`SECURITY DEFINER`, `set search_path = ''`, `anon` kapalı, `rejected`/`withdrawn` teklif reddi) tanımlanmıştır.
- **Gerçek PG Runtime Testi (`T17a–T17g`):** **BLOCKED**.

---

## 9. Mesajlaşma Güvenlik Testleri

- **Statik Doğrulama:** `messages_insert_sender` (`can_send_project_message`), `messages_update_read` + `trg_messages_protect_mutations` (`read_at`-only dinamik allowlist), `REVOKE DELETE` doğrulanmıştır.
- **Gerçek PG Runtime Testi (`T18a–T18i`):** **BLOCKED**.

---

## 10. Migration ve Rollback Testleri

- **Statik Doğrulama:** `002` + `003` + `rollback` sözdizimi (dengeli `$$` ve parantezler), yıkıcı komut yokluğu (`DROP TABLE` / `TRUNCATE` = 0), sıfır `app.lazim_*` GUC kullanımı doğrulanmıştır.
- **Gerçek PG Sıralı Migration, İdempotency ve Ayrı Rollback DB Testi:** **BLOCKED**.

---

## 11. Tespit Edilen Açıklar

- Statik SQL denetiminde **yeni kritik güvenlik açığı tespit edilmemiştir** (`22/22` bağımsız statik kontrol PASS, `49/49` `v1.13` kontrol PASS).
- **Doğrulanamayan Risk:** Gerçek hedef veritabanındaki mevcut `pg_policies` envanteri ve gerçek PostgreSQL yürütme davranışları (özellikle `service_role` JWT, `auth.uid()` bağlamı ve `SET LOCAL ROLE` altındaki tetikleyici/RLS etkileşimleri) izole PostgreSQL ortamı olmadan kanıtlanamamıştır.

---

## 12. Başarısız ve Engellenmiş Testler

- **FAIL:** 0 (çalıştırılan statik kontrollerde hata yok).
- **BLOCKED:** Tüm gerçek PostgreSQL/RLS/migration/rollback yürütme testleri (`rls_faz1_verification.sql` Bölüm A ve Bölüm B).
- **Engel Nedeni:** Yerel ortamda `psql`, `postgres`, `docker` ve `supabase` CLI bulunmaması; canlı Supabase bağlantısının yasak olması.

---

## 13. Genel Sonuç ve Nihai Karar

**TEST TAMAMLANAMADI** — Statik SQL RLS denetimi (`22/22 PASS`) ve `v1.13` bütünlük kontrolleri (`49/49 PASS`) temiz olsa da, gerekli gerçek izole PostgreSQL/RLS ve rollback yürütme testleri ortam eksikliği nedeniyle engellenmiştir. Gerçek PostgreSQL ortamında `001 → 002 → 003 → 002 → 003 → rls_faz1_verification.sql` (Bölüm A) ve ayrı test veritabanında `001 → 002 → 003 → rollback → rollback → rls_faz1_verification.sql` (Bölüm B) çalıştırılıp tüm testlerin gerçek çıktıları alınmadan **GÜVENLİ** kararı verilemez.
