# LAZIM — Güvenlik Denetim Raporu & Otomatik Tarama Kurulumu

- **Tarih:** 2026-12-23
- **Kapsam:** `lazim-app/lazim-app.github.io` (`main` ve `gh-pages` dalları), istemci kod tabanı (`src/`, `public/`), sunucu fonksiyonları (`api/`), bağımlılıklar (`package-lock.json`) ve Supabase RLS durumu.

---

## 1. Eklenen Otomatik Güvenlik Kapısı (CI/CD)

[`.github/workflows/security.yml`](.github/workflows/security.yml) dosyası ile `main` dalına her `push` ve `pull_request` işleminde (ayrıca haftalık `cron` ile) çalışan 3 katmanlı ücretsiz otomatik güvenlik taraması kuruldu:

1. **Semgrep OSS (`semgrep scan`):** JavaScript, React, OWASP Top 10 ve genel güvenlik kuralları (`p/javascript`, `p/react`, `p/owasp-top-ten`, `p/security-audit`) ile kod içi XSS, enjeksiyon ve güvensiz kalıpları tarar.
2. **Trivy (`aquasecurity/trivy-action@0.28.0`):** Dosya sisteminde bağımlılık CVE açıkları (`vuln`), sızmış gizli anahtarlar (`secret`) ve yapılandırma hatalarını (`misconfig`) tarar (`HIGH` / `CRITICAL` bulgularda fail eder).
3. **`npm audit`:** `npm ci --ignore-scripts` ardından `npm audit --audit-level=high` ile paket bağımlılıklarını denetler.

---

## 2. Yerelde Yürütülen Kontroller ve Sonuçları

| Kontrol | Yöntem | Sonuç |
|---|---|---|
| Bağımlılık CVE taraması | `npm audit` | **PASS** — `found 0 vulnerabilities` |
| Gizli anahtar (Secret) taraması | `git grep` (JWT, OpenAI, Gemini, GitHub, Supabase `sbp_`, `service_role`) | **PASS** — İzlenen dosyalarda sızmış özel anahtar yok |
| `postMessage` köken (Origin) kontrolü | `StudioPage.jsx`, `cloudSync.js`, `studio-bridge.js` incelemesi | **PASS** — Tüm alıcılar `ev.origin === window.location.origin` (veya `location.origin`) doğrulaması yapıyor |
| SPA 404 yönlendirme koruması | `index.html` | **GÜÇLENDİRİLDİ** — Protokol-bağıl URL (`//...`) açıkça engellendi |
| API güvenlik birim testleri | `npm test` (`tests/api-security.test.mjs`) | **PASS** — 7/7 test geçti (JWT, rate-limit, payload sınırı, prompt izolasyonu) |
| Üretim derlemesi | `npm run build` | **PASS** — Temiz derleme (exit code 0) |

---

## 3. Önceliklendirilmiş Güvenlik Bulguları

### [ÇÖZÜLDÜ — YÜKSEK] `api/sync.js` — Kimlik Doğrulama ve Hız Sınırı Eklendi
- **Konum:** `api/sync.js`, `api/_lib/apiSecurity.js`, `src/lib/cloudSync.js`
- **Uygulanan Çözüm:** Tüm `GET`/`POST` isteklerinde Supabase Bearer JWT doğrulaması (`verifySupabaseJwt`), kullanıcı+IP bazlı hız sınırı (60 sn / 60 istek → `429`), 1 MB gövde boyutu sınırı (`413`), katı JSON şema/metot denetimi ve istemcide (`cloudSync.js`) gerçek oturum token'ı olmadan `/api/sync` çağrısı yapmama koruması eklendi.
- **Not:** Bellek içi hız sınırı sıcak serverless örneklerini korur; çok bölgeli dağıtık ölçekte Redis/Upstash önerilir.

### [ÇÖZÜLDÜ — YÜKSEK] `api/ai-chat.js` — JWT Doğrulama, Rate-Limit ve Prompt İzolasyonu Eklendi
- **Konum:** `api/ai-chat.js`, `api/_lib/apiSecurity.js`
- **Uygulanan Çözüm:** Supabase Bearer JWT doğrulaması, kullanıcı+IP bazlı hız sınırı (60 sn / 15 istek → `429`), ve `catalogContext` alanının kontrol karakterleri/kapanış etiketlerinden temizlenerek `<catalog_data>` salt-okunur bloğu içinde sistem kurallarından izole edilmesi sağlandı.
- **Not:** İstemci tarafında `/api/ai-chat` çağrısı eklenirse `Authorization: Bearer <access_token>` başlığı gönderilmelidir.

### [ORTA] Supabase Canlı / İzole PostgreSQL RLS Yürütme Testleri Henüz `BLOCKED`
- **Konum:** `LAZIM_BAGIMSIZ_RLS_GUVENLIK_TEST_RAPORU.md` (satır 5, 37–47)
- **Durum:** Statik SQL incelemesi geçmiş olsa da yerel/izole PostgreSQL üzerinde gerçek `rls_faz1_verification.sql` çalıştırması henüz yapılmamıştır. Ayrıca mevcut ortamda bağlı `supabase_manisakoop` MCP sunucusu farklı bir projeye (`oyxkxqtgdngfacswqaxw.supabase.co`) bağlı olduğu için LAZIM'ın kendi Supabase projesi (`vjrrcootaeyfsrmzepku.supabase.co`) üzerinde doğrudan danışman sorgusu çalıştırılamamıştır.
- **Öneri:** Docker/PostgreSQL veya doğrudan LAZIM Supabase projesine bağlı MCP/CLI üzerinden `rls_faz1_verification.sql` testlerinin çalıştırılması ve Supabase Security Advisors kontrolünün yapılması önerilir.

### [DÜŞÜK] `AdminPage.jsx` Demo Modu Görünümü
- **Konum:** `src/pages/AdminPage.jsx` (satır 39, 61–72), `src/services/adminService.js` (satır 9–27)
- **Durum:** Gerçek oturum açmış ancak `admin` rolü olmayan kullanıcılar `isRealUser && !hasAdminRole` kontrolü ile kesin olarak engellenmektedir. Giriş yapmamış (demo/misafir) kullanıcılar ise yalnızca tarayıcıdaki yerel demo verilerini (`readLocalDb()`) görür; gerçek Supabase verilerine erişim olmaz.
- **Öneri:** İsteğe bağlı olarak `/admin` rotası giriş yapmamış kullanıcılar için de doğrudan `/giris` sayfasına yönlendirilebilir.

### [DÜŞÜK] Statik GitHub Pages HTTP Güvenlik Başlıkları
- **Durum:** GitHub Pages özel sunucu HTTP başlıkları (`Content-Security-Policy`, `X-Frame-Options`, `Referrer-Policy`) tanımlamaya izin vermez.
- **Öneri:** İleride Cloudflare Pages veya özel reverse-proxy arkasından sunulursa sıkı CSP ve `X-Content-Type-Options: nosniff` başlıkları eklenmelidir.
