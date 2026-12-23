# LAZIM — FAZ 1 / GRUP 1 SON KAPANIŞ RAPORU

- **Temel Sürüm:** `v1.13`
- **Tarih:** 2026-12-16
- **Nihai Karar:** **TEST BEKLİYOR** — Kod, frontend–SQL uyumu, Vite üretim derlemesi, servis katmanı mock/birim regresyon testleri ve SQL statik güvenlik kontrolleri tamamlandı; ancak yerel ortamda `psql` / `postgres` / `docker` / `supabase` CLI bulunmadığından ve canlı Supabase yasak olduğundan **gerçek PostgreSQL/RLS runtime testleri henüz çalıştırılmamıştır**.

---

## 1. İncelenen Dosyalar

| Dosya | Rol / Kapsam |
|---|---|
| `supabase/migrations/001_init_schema.sql` | Başlangıç şeması, tablo tanımları, `reviews` unique kısıtı ve eski RLS politikaları (salt okunur incelendi) |
| `supabase/migrations/002_faz1_roles_profiles_studio.sql` | `v1.13` — Çoklu rol (`roles`, `user_roles`), PII-siz `user_profiles`, `user_studio_projects`, `projects.service_mode` / `area_m2` |
| `supabase/migrations/003_faz1_rls_hardening.sql` | `v1.13` — RLS sertleştirme, sütun bazlı CAD izolasyonu, `public_open_projects`, `get_project_cad_data`, `messages` güvenliği, allowlist tetikleyicileri |
| `supabase/rollback/002_003_faz1_rollback.sql` | `v1.13` — Güvenli rollback (admin politikalarını kaldırır, tüm temel güvenlik katmanlarını korur) |
| `supabase/tests/rls_faz1_verification.sql` | `v1.13` — Bölüm A (`T1–T18`) ve Bölüm B (`T14a–T14g`) SQL doğrulama betiği |
| `src/services/projectsService.js` | Frontend proje listeleme, oluşturma, durum güncelleme ve yetkili CAD RPC servisi |
| `src/services/messagesService.js` | Frontend mesaj listeleme, gönderme ve `read_at` güncelleme servisi |
| `src/lib/localDb.js` & `src/lib/supabaseClient.js` | Yerel demo deposu ve Supabase istemci yapılandırması (salt okunur incelendi) |
| `src/pages/ListingsPage.jsx` | Proje ve mesaj servislerinin arayüz çağrı noktaları (salt okunur incelendi) |

---

## 2. Değiştirilen Dosyalar

Yalnızca **2 frontend servis dosyası** güncellendi; `v1.13` SQL güvenlik dosyalarına, React arayüz ekranlarına, Three.js ve 2B/3B CAD kodlarına dokunulmadı:

1. `src/services/projectsService.js`
2. `src/services/messagesService.js`

---

## 3. Her Dosyada Yapılan Değişiklikler

### 3.1. `src/services/projectsService.js`
- **`.select('*')` ve `users` join'i kaldırıldı:** `SAFE_PROJECT_COLUMNS` sabiti ile yalnızca `v1.13` SQL'in izin verdiği **16 güvenli sütun** (`id, customer_id, title, description, category, city, district, room_type, service_mode, area_m2, budget_min, budget_max, ral_code, status, created_at, updated_at`) açıkça seçilir; `cad_data` ve `studio_3d_data` kesinlikle dahil edilmez.
- **Anonim vs. oturum açmış listeleme ayrımı:** `listProjects()` aktif Supabase oturumu yoksa `public.public_open_projects` görünümünü, gerçek oturum varsa RLS korumalı `public.projects` tablosunu (16 güvenli sütunla) sorgular. Müşteri adları PII-siz `public.user_profiles` tablosundan ayrı ve güvenli bir `.in('user_id', ...)` sorgusuyla çözülür.
- **Yetkili CAD/3B erişimi:** `getProjectCadData(projectId)` yardımcı fonksiyonu `supabase.rpc('get_project_cad_data', { p_project_id })` çağrısı ile eklendi.
- **`createProject()` doğrulama ve dönüş güvenliği:**
  - `service_mode` gerçek proje türüne göre (`cad` / `urgent` / `home_service` / `service`) atanır; CAD dışı talepler varsayılan olarak `service` olur (yanlışlıkla `cad` olmaz).
  - `service_mode === 'cad'` için `0 < area_m2 <= 99999.99` zorunludur; CAD dışı modlarda `0 <= area_m2 <= 99999.99` kabul edilir.
  - Parametresiz `.select()` (`RETURNING *`) kaldırıldı; `.select(SAFE_PROJECT_COLUMNS).single()` kullanılır.
  - Gerçek Supabase kullanıcısında hata oluşursa `localDb`'ye **sahte başarı yazılmaz**; `{ data: null, error, code, permissionDenied, source: 'supabase' }` döndürülür.
- **`updateProjectStatus()` güvenliği:** Parametresiz `.select()` kaldırıldı (`SAFE_PROJECT_COLUMNS` kullanılır). Gerçek UUID projelerde önce Supabase güncellenir; başarısız olursa `localDb` değiştirilmez ve yetki hatası (`42501` / `PGRST116`) `permissionDenied: true` ile ayrıştırılır.
- **Demo/Gerçek veri ayrımı:** `mergeById` kaldırıldı; gerçek Supabase sonuçları yerel demo projeleriyle karıştırılmaz.

### 3.2. `src/services/messagesService.js`
- **`sender:users` join'i kaldırıldı:** `listMessages()` yalnızca `SAFE_MESSAGE_COLUMNS` (`id, project_id, sender_id, receiver_id, body, read_at, created_at`) sütunlarını sorgular ve gönderen adlarını PII-siz `public.user_profiles` tablosundan ayrı sorguyla alır.
- **`sendMessage()` güvenliği:** Boş mesaj reddedilir; gerçek kullanıcı için geçerli UUID zorunlu tutulur; `sender_id` oturumdaki `user.id` değerinden alınır; katılımcı kontrolü SQL `private.can_send_project_message()` mekanizmasına bırakılır. Supabase hatasında `localDb`'ye **sahte başarı yazılmaz**.
- **`markMessageRead()` (yalnızca `read_at`):** Alıcının sadece `{ read_at }` alanını güncellemesi için dar kapsamlı fonksiyon eklendi; `body`, `sender_id`, `receiver_id`, `project_id` değiştirme ve mesaj silme işlevi eklenmedi.
- **Demo/Gerçek veri ayrımı:** `mergeById` kaldırıldı; gerçek proje mesajları demo mesajlarıyla karıştırılmaz.

---

## 4. Değiştirilmeyen Dosyalar ve Nedenleri

| Dosya / Grup | Değiştirilmeme Nedeni |
|---|---|
| `supabase/migrations/001_init_schema.sql` | Başlangıç şeması referans dosyasıdır; dokunulması yasaktır. |
| `supabase/migrations/002_faz1_roles_profiles_studio.sql` (`v1.13`) | Tüm P1 düzeltmeleri ve şema korumaları `v1.13`'te tamamlanmıştır; gevşetme veya ek değişiklik gerekmemiştir. |
| `supabase/migrations/003_faz1_rls_hardening.sql` (`v1.13`) | Sütun bazlı CAD izolasyonu, `public_open_projects`, `get_project_cad_data`, `messages` katılımcı/değişmezlik korumaları tamdır. |
| `supabase/rollback/002_003_faz1_rollback.sql` (`v1.13`) | `003` ile birebir uyumlu güvenlik korumalarını muhafaza etmektedir. |
| `supabase/tests/rls_faz1_verification.sql` (`v1.13`) | `T1–T18` ve `T14a–T14g` kapsamı tüm `v1.13` kurallarını içermektedir. |
| React bileşenleri, `StudioPage.jsx`, 2B/3B CAD ve Three.js dosyaları | Mevcut çalışan tasarım ve CAD motoru korunmuştur; servis arayüz imzaları (`{ data, error, source }`) geriye dönük uyumlu tutulduğu için ek UI değişikliği gerekmemiştir. |

---

## 5. RLS ve Yetki Koruma Karşılaştırması (`001` → `v1.13` → `rollback`)

- **RLS Durumu:** `public.users`, `roles`, `user_roles`, `user_profiles`, `user_studio_projects`, `projects`, `proposals`, `messages`, `reviews` (9/9 tablo) üzerinde `ENABLE ROW LEVEL SECURITY` aktiftir; hiçbir dosyada `DISABLE ROW LEVEL SECURITY` veya `NO FORCE` yoktur.
- **CAD/3B Sütun İzolasyonu:** `public.projects` üzerinde tablo düzeyinde `SELECT` hem `anon` hem `authenticated` için `REVOKE` edilmiş, yalnızca 16 güvenli sütuna `GRANT SELECT` verilmiştir. `public.public_open_projects` görünümü `security_invoker = true` ile yalnızca 16 güvenli sütunu döner. `public.get_project_cad_data(uuid)` (`SECURITY DEFINER`, `search_path = ''`, `anon` kapalı) proje sahibi, aktif admin/`service_role` veya uygun aktif `provider`/`architect` dışında tüm çağrıları `42501` ile reddeder (`rejected`/`withdrawn` teklif sahipleri dahil).
- **Mesaj Güvenliği:** `messages_insert_sender` (`private.can_send_project_message`), `messages_update_read` + `trg_messages_protect_mutations` (dinamik `to_jsonb` yalnız `read_at` allowlist) ve `REVOKE DELETE` hem `003` hem `rollback` içinde aktiftir.
- **Canlı DB Politika Envanteri Sınırlaması:** Canlı Supabase veritabanına bağlanılmadığı için, canlı ortamda `001` dışında elle eklenmiş ek permissive politika olup olmadığı **doğrulanamamıştır** (görmüş gibi raporlanmamaktadır).

---

## 6. CAD/3B Erişim Testi Sonuçları

- **Statik SQL doğrulaması (`verify_grup1_v113.mjs`):** **PASS** (16 sütun GRANT, `public_open_projects`, `get_project_cad_data`, `rejected`/`withdrawn` engeli).
- **Frontend servis mock/birim testi (`test_services_v113.mjs`):** **PASS** (`SVC-P1`, `SVC-P3`, `SVC-P4`, `SVC-P5`, `SVC-P7`, `RT-2-CAD-ZERO`, `RT-3-NONCAD`, `RT-4-ANON-VIEW`, `RT-5-NO-FAKE-PROJ`).
- **Gerçek PostgreSQL runtime testi (`T17a–T17g`):** **BLOCKED** (yerel PostgreSQL/Docker/Supabase CLI yok).

---

## 7. Mesaj Güvenlik Testi Sonuçları

- **Statik SQL doğrulaması (`verify_grup1_v113.mjs`):** **PASS** (`can_send_project_message`, `trg_messages_protect_mutations`, `DELETE REVOKE`, rollback koruması).
- **Frontend servis mock/birim testi (`test_services_v113.mjs`):** **PASS** (`SVC-M1`..`SVC-M5`, `RT-7-NO-FAKE-MSG`, `RT-8-MSG-PROFILES`, `RT-9-READ-AT-ONLY`).
- **Gerçek PostgreSQL runtime testi (`T18a–T18i`):** **BLOCKED** (yerel PostgreSQL/Docker/Supabase CLI yok).

---

## 8. Proje ve Mesaj Frontend Uyumluluk Sonuçları

- **Vite Üretim Derlemesi (`node ./node_modules/vite/bin/vite.js build`):** **PASS** — 1674 modül başarıyla derlendi (8.96s, 0 hata).
- **Servis Katmanı Regresyon Test Paketi (`test_services_v113.mjs`):** **21 / 21 PASS, 0 FAIL**.

---

## 9. Demo / Gerçek Kullanıcı Ayrımı Testleri

- `RT-1-DEMO-LIST`: Demo modunda (`supabase === null`) yerel tohum projeleri dönüyor (**PASS**).
- `RT-4-ANON-VIEW`: Anonim gerçek Supabase çağrısı `public_open_projects` + `user_profiles` kullanıyor, yerel demo verisini karıştırmıyor (**PASS**).
- `RT-5-NO-FAKE-PROJ`: Gerçek kullanıcıda Supabase `42501` hatası `localDb.projects` sayısını değiştirmiyor (**PASS**).
- `RT-7-NO-FAKE-MSG`: Gerçek kullanıcıda Supabase `42501` hatası `localDb.messages` sayısını değiştirmiyor (**PASS**).
- `RT-8-MSG-PROFILES`: Gerçek proje mesajları demo mesajlarıyla karıştırılmıyor (**PASS**).

---

## 10. 28 Maddelik Test Tablosu

| # | Senaryo | Beklenen Sonuç | Gerçek Sonuç | Durum | Ortam |
|---|---|---|---|---|---|
| 1 | Anon kullanıcı güvenli açık proje bilgilerini okuyabilir | `public_open_projects` / 16 sütun okunur | Mock servis + SQL statik doğrulandı; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Mock/Statik: PASS) |
| 2 | Anon kullanıcı CAD ve 3B özel verilerini okuyamaz | `42501` reddi | SQL statik + `T17a/b` hazır; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 3 | Yetkisiz authenticated kullanıcı CAD/3B okuyamaz | `42501` reddi | SQL statik + `T17d` hazır; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 4 | Yetkili proje sahibi CAD verisini okuyabilir | `get_project_cad_data` veri döner | SQL statik + `T17e` hazır; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 5 | Yetkili onaylı hizmet veren koşullu CAD okuyabilir | Açık/aktif teklifte veri döner; reddedilende `42501` | SQL statik + `T17f/g` hazır; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 6 | Yetkisiz rol CAD verisini okuyamaz | `42501` reddi | SQL statik + `T17d/g` hazır; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 7 | Proje sahibi kendi projesini oluşturabilir | Güvenli 16 sütunla `INSERT` başarılı | Servis `SAFE_PROJECT_COLUMNS` uyumlu; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Mock/Build: PASS) |
| 8 | Başka kullanıcı adına proje oluşturulamaz | `projects_insert_customer` reddi | SQL statik doğrulandı; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 9 | CAD projesinde geçersiz alan değeri reddedilir | `area_m2 <= 0` reddedilir | `RT-2-CAD-ZERO` (JS doğrulama) PASS; PG CHECK testi çalıştırılamadı | **BLOCKED** | PG: Yok (JS Birim: PASS) |
| 10 | CAD dışı proje yanlışlıkla CAD olarak kaydedilmez | `service_mode = 'service'`, `area_m2 = 0` | `RT-3-NONCAD` PASS; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (JS Birim: PASS) |
| 11 | Mesaj katılımcısı olmayan kullanıcı mesaj okuyamaz | 0 satır (RLS) | SQL statik doğrulandı; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 12 | Proje katılımcısı olmayan kullanıcı mesaj gönderemez | `42501` reddi (`T18a`) | SQL statik doğrulandı; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 13 | Yanlış alıcıya mesaj gönderilemez | `42501` reddi (`T18b`) | SQL statik doğrulandı; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 14 | Başka projeye mesaj gönderilemez | `42501` reddi (`T18a`) | SQL statik doğrulandı; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 15 | Mesaj alıcısı yalnızca `read_at` güncelleyebilir | `read_at` güncellenir (`T18i`, `RT-9`) | `RT-9-READ-AT-ONLY` PASS; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (JS Mock: PASS) |
| 16 | Mesaj gövdesi değiştirilemez | `42501` reddi (`T18e`) | SQL statik doğrulandı; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 17 | Mesaj gönderen ve alıcı kimliği değiştirilemez | `42501` reddi (`T18f`, `T18h`) | SQL statik doğrulandı; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 18 | Kullanıcı mesaj silemez | `42501` (`DELETE REVOKE`) | SQL statik + `SVC-M4` PASS; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 19 | Mevcut yorum ve puanlama akışı çalışır | `completed` + `accepted` teklifte yorum & rating | SQL statik + `T15`/`T16` hazır; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 20 | Kullanıcı kendi kendine yorum yapamaz | `42501` reddi (`T16a`) | SQL statik doğrulandı; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 21 | Rol ve birincil rol tutarlılığı korunur | 3 tablo senkron (`T1f-invariant`, `T10`) | SQL statik doğrulandı; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (Statik: PASS) |
| 22 | Kullanıcı profili ve profil görüntüleme akışı çalışır | `user_profiles` PII-siz 17 sütun | `RT-4`/`RT-8` mock PASS; gerçek PG çalıştırılamadı | **BLOCKED** | PG: Yok (JS Mock: PASS) |
| 23 | Demo modundaki proje ve mesaj akışı çalışır | Yerel demo listeleme/oluşturma çalışır | `RT-1-DEMO-LIST`, `RT-3-NONCAD` PASS | **PASS** | Node.js JS Runtime (Demo) |
| 24 | Gerçek kullanıcıda başarısız Supabase işlemi sahte başarı oluşturmaz | `data: null`, `localDb` değişmez | `RT-5-NO-FAKE-PROJ`, `RT-6-UPD-PERM`, `RT-7-NO-FAKE-MSG` PASS | **PASS** | Node.js JS Runtime (Mock Supabase) |
| 25 | Proje listeleme, oluşturma ve durum güncelleme çalışır | 16 sütunlu güvenli akış çalışır | `SVC-P1..P7`, `RT-1..RT-6`, `vite build` PASS; gerçek PG yok | **BLOCKED** | PG: Yok (JS Mock & Build: PASS) |
| 26 | Mesaj listeleme ve gönderme çalışır | `user_profiles` + güvenli INSERT | `SVC-M1..M5`, `RT-7..RT-9`, `vite build` PASS; gerçek PG yok | **BLOCKED** | PG: Yok (JS Mock & Build: PASS) |
| 27 | Rollback güvenlik kontrollerini korur | Tüm 6 trigger, PII, CAD, mesaj koruması sürer | Statik + `T14` envanteri PASS; ayrı PG ortamı yok | **BLOCKED** | PG: Yok (Statik: PASS) |
| 28 | Migration tekrar çalıştırılabilirlik ve veri güvenliği | `002→003→002→003` hatasız, veri kaybı 0 | Statik idempotency & sıfır `DROP TABLE` PASS; gerçek PG yok | **BLOCKED** | PG: Yok (Statik: PASS) |

---

## 11. PASS / FAIL / BLOCKED Sayıları

- **28 Maddelik Kapanış Tablosu:** **2 PASS** (Node.js runtime: #23, #24) | **0 FAIL** | **26 BLOCKED** (gerçek PostgreSQL/RLS yürütmesi gerektiren maddeler).
- **Tamamlayıcı Çalıştırılan Doğrulamalar (gerçek PG testi yerine geçmez, ayrı raporlanır):**
  - `vite build` (üretim derlemesi): **1 / 1 PASS**
  - `test_services_v113.mjs` (servis statik + Node.js runtime/mock testi): **21 / 21 PASS, 0 FAIL**
  - `verify_grup1_v113.mjs` (SQL statik kontrol): **49 / 49 PASS, 0 FAIL**
  - `audit_rls_independent.mjs` (bağımsız SQL RLS statik denetim): **22 / 22 PASS, 0 FAIL**

---

## 12. Çalıştırılmayan Testler ve Nedenleri

- **Çalıştırılmayanlar:** 28 maddelik tablodaki 26 adet gerçek PostgreSQL/RLS/migration/rollback testi (`T1–T18` ve `T14a–T14g`) ile gerçek veritabanına bağlı tarayıcı UI regresyon testleri.
- **Neden:** Yerel Windows ortamında `psql`, `postgres`, `docker` ve `supabase` CLI kurulu değildir; canlı Supabase projesine bağlanılması ve SQL çalıştırılması kesin olarak yasaklanmıştır.

---

## 13. Veri Kaybı veya Yıkıcı İşlem Yapılmadığına İlişkin Kontrol

- `002_faz1_roles_profiles_studio.sql`, `003_faz1_rls_hardening.sql` ve `002_003_faz1_rollback.sql` dosyalarının çalıştırılabilir SQL kodunda **sıfır `DROP TABLE`**, **sıfır `TRUNCATE`**, **sıfır veri kaybettiren `DROP COLUMN`** ve **sıfır `DELETE FROM` kullanıcı verisi** bulunduğu statik olarak doğrulandı (`SAFE-*-NODROP: PASS`).

---

## 14. Canlı Supabase Teyidi

- Canlı Supabase projesine **bağlanılmadı**.
- Canlı veya uzak veritabanında **hiçbir SQL çalıştırılmadı**.
- Hiçbir gizli anahtar veya `service_role` anahtarı dosyalara yazılmadı.

---

## 15. Grup 1 İçin Nihai Karar

**TEST BEKLİYOR —** Kod, frontend–SQL uyumluluk düzeltmeleri (`projectsService.js`, `messagesService.js`), Vite üretim derlemesi, servis katmanı birim/mock testleri ve SQL statik güvenlik kontrolleri tamamlandı; ancak gerçek izole PostgreSQL/RLS ve rollback yürütme testleri henüz çalıştırılmadığı için Grup 1 kapatılmamıştır.
