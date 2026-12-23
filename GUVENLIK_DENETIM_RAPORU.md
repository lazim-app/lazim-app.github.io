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
| Üretim derlemesi | `npm run build` | **PASS** — Temiz derleme (exit code 0) |

---

## 3. Önceliklendirilmiş Güvenlik Bulguları

### [YÜKSEK] `api/sync.js` — Kimlik Doğrulamasız Okuma/Yazma Uç Noktası
- **Konum:** `api/sync.js` (satır 13–66)
- **Durum:** GitHub Pages statik barındırma olduğu için şu an **canlıda pasif** (404 döner).
- **Risk:** Eğer gelecekte Vercel veya Node sunucusunda yeniden aktif edilirse, istemciden herhangi bir Supabase JWT/oturum doğrulaması istemeden doğrudan sunucudaki `WORKSPACE_SYNC_TOKEN` başlığını ekleyerek `workspaces` satırını okuyup güncelleyebilir.
- **Öneri:** Vercel/Node üzerinde tekrar kullanılacaksa mutlaka `Authorization: Bearer <jwt>` ile kullanıcı oturumu ve yetkisi sunucuda doğrulanmalı; kullanılmayacaksa `api/sync.js` kaldırılmalıdır.

### [YÜKSEK] `api/ai-chat.js` — Kimlik Doğrulama, Hız Sınırı (Rate-Limit) ve Prompt Enjeksiyonu Riski
- **Konum:** `api/ai-chat.js` (satır 29–61)
- **Durum:** GitHub Pages üzerinde şu an **canlıda pasif**.
- **Risk:** Yeniden aktif edilirse oturumsuz/anonim istekler `OPENAI_API_KEY` / `GEMINI_API_KEY` kotasını tüketebilir; ayrıca istemciden gelen `body.catalogContext` alanı (satır 59) doğrudan sistem prompt'una (`buildSystemPrompt`) eklenmektedir.
- **Öneri:** İstemci JWT doğrulaması, IP/kullanıcı bazlı rate-limit eklenmeli ve `catalogContext` istemciden serbest metin olarak almak yerine sunucu tarafında güvenli kaynaktan üretilmelidir.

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
