# LAZIM — Modüler Proje Haritası (Clean Architecture · v2.2)

> Yeni bir geliştirme yaparken tüm projeyi değil, yalnızca ilgili küçük modülü açın.
> Veritabanı: `vjrrcootaeyfsrmzepku` (`MİMAR OGUZ UZUN -> sinedd4520@gmail.com'un Projesi`).
> **Not:** `Manisa koop son` veritabanı bu projede ASLA kullanılmaz.

## 1. Uygulama Girişi ve Çekirdek (`src/`)
- `index.html` — Vite giriş noktası
- `src/main.jsx` — React root mount
- `src/App.jsx` — Router (`Keşfet/Pro Panel`, `Tasarla`, `Ustalar`, `Teklifler/İş Havuzu`, `Mesajlar`) + `startCloudSync()`
- `src/styles/app.css` — Ana uygulama, `LAZIM PRO` teması ve mobil duyarlı (WhatsApp tarzı mesajlar dahil) stiller
- `src/context/AuthContext.jsx` — Kullanıcı oturumu ve `Hizmet Alan (customer)` ↔ `Hizmet Veren (provider)` rol yönetimi
- `src/components/ErrorBoundary.jsx` — Sıfır çökme hata sınırı
- `src/components/Navbar.jsx` — Role göre değişen 5 sekmeli sol menü + mobil alt bar + canlı `● Senkron` göstergesi
- `src/data/catalogData.js` — 32 doğrulanmış hizmet veren (usta, iç mimar, 7/24 çilingir, kombi servisi, nakliyat, temizlik, yapı market, özel ders), 16 oda fikri ve yardımcılar
- `src/data/serviceCategories.js` — 4 ana hizmet dikeyi (`Mimari & Tadilat`, `7/24 Acil Çilingir & Tamir`, `Temizlik, Nakliyat & Ev`, `Özel Ders & Uzman`), "Ne Lazım?" kartları ve canlı 7/24 Nöbetçi durumu yönetimi

## 2. Sayfalar (`src/pages/`) & Alt Bileşenler (`src/components/`)
- `src/pages/HomePage.jsx` — Role göre anasayfa yönlendiricisi
  - `src/components/home/CustomerHomeView.jsx` — Sade `Keşfet` mimari ilham vitrini
  - `src/components/home/ProviderHomeView.jsx` — Hizmet Veren `LAZIM PRO` iş, nöbetçi modu ve kazanç yönetim paneli
- `src/pages/ServicesPage.jsx` — **Hizmetler (Ne Lazım?)** özel sekmesi (4 düzenli alt sekme: 7/24 Acil Servis, Ev & Yaşam, Uzman & Özel Ders, Market & Malzeme)
  - `src/components/market/MarketStoreView.jsx` — Trendyol/Hepsiburada tarzı arama çubuklu, 4 aşamalı canlı takipli **LAZIM Market** mağazası
  - `src/components/market/CheckoutModal.jsx` — 3 adımlı Teslimat, Canlı Kart Önizlemeli Kart Ödeme, Taksit & 3D Secure SMS Onay ekranı
  - `src/components/market/SellerMarketPanel.jsx` — Satıcı Ürün Yükleme (fotoğraflı) & Gelen Sipariş Durum Yönetimi
  - `src/components/NotificationBell.jsx` — PC & Mobil senkronize canlı sipariş/durum bildirim zili
  - `src/data/marketData.js` & `src/services/marketService.js` — Market ürün kataloğu ve PC–Mobil senkronize sepet/sipariş/bildirim servisi
- `src/pages/StudioPage.jsx` — 3B Oda + CAD Röleve v2.0 + Metraj & *"Teklif Al · Teknik Föy Oluştur"* köprüsü
- `src/pages/UstalarPage.jsx` — 3 fotoğraflı portfolyo kartları, şehir/uzmanlık filtreleri, detay modalı, mesaj & teklif aksiyonları
- `src/pages/ListingsPage.jsx` — Teklif Motoru & İş İlanları koordinatörü
  - `src/components/listings/TechSheetCard.jsx` — Otomatik Teknik Föy (çizim/3B/fotoğraf JPG + zemin/duvar m² + ölçüler + RAL kodları)
  - `src/components/listings/CustomerWizardModal.jsx` — 3 Adımlı Müşteri Teklif Sihirbazı
  - `src/components/listings/CompareProposalsTable.jsx` — Yan yana teklif karşılaştırma tablosu (`₺`, `₺/m²`, süre, kabul et)
  - `src/components/listings/ProviderPanelView.jsx` — Hizmet Veren şehir bazlı iş havuzu + tek tıkla fiyat/süre teklif formu
  - `src/components/listings/ProjectCard.jsx` — İlan özet kartı
  - `src/components/listings/ProjectChatPanel.jsx` — İlan içi sohbet
  - `src/components/listings/ReviewPanel.jsx` — İş sonu 1–5 yıldız puanlama & yorum
- `src/pages/MessagesPage.jsx` — PC ve mobilde anlık senkronize WhatsApp tarzı Usta & Müşteri sohbet ekranı
- **Güvenli Havuz (Escrow) & Dijital Sözleşme (`src/components/escrow/`):**
  - `src/components/escrow/EscrowPanel.jsx` — 3 aşamalı (%30 / %40 / %30) Güvenli Havuz Hesabı, ödeme yatırma, hak ediş onayı ve teknik hakem kartı
  - `src/components/escrow/ContractModal.jsx` — CAD ölçüleri ve resmi RAL kodlarıyla otomatik oluşturulan, yazdırılabilir/PDF Dijital Hizmet ve Tadilat Sözleşmesi

## 3. Veritabanı, Bulut Senkron ve Servis Katmanı (`src/lib/`, `src/services/`, `api/`, `supabase/`)
- `src/lib/supabaseClient.js` — Supabase istemcisi (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`)
- `src/lib/cloudSync.js` — PC ↔ Mobil gerçek zamanlı Supabase Realtime + `workspaces` bulut senkron motoru
- `src/lib/localDb.js` — Yerel önbellek + otomatik bulut tetikleyici
- `api/sync.js` — Vercel Serverless yedek senkron uç noktası
- `src/services/usersService.js` — `public.users` servisi
- `src/services/projectsService.js` — `public.projects` servisi
- `src/services/proposalsService.js` — `public.proposals` servisi
- `src/services/messagesService.js` — `public.messages` servisi
- `src/services/reviewsService.js` — `public.reviews` servisi
- `src/services/escrowService.js` — 3 aşamalı Güvenli Havuz (Escrow) & Dijital Sözleşme yaşam döngüsü servisi
- `supabase/migrations/001_init_schema.sql` — 5 tablo + güçlendirilmiş RLS + tetikleyiciler + Realtime SQL şeması

## 4. 3B Oda & CAD Röleve Motoru (`public/`)
- `public/studio-legacy.html` — İnce stüdyo kabuğu (72 satır)
- `public/studio/studio.css` — Stüdyo & CAD IDE stilleri
- `public/studio/studio-ui.js` — Stüdyo arayüzü, RAL renk seçici ve metraj hesaplayıcı
- `public/studio/studio-3d.mjs` — Three.js 360° 3B oda motoru (4 duvar kapı/pencere taşıma, 0–359° serbest döndürme)
- `public/studio/studio-bridge.js` — Otomatik Teknik Föy üretici & bulut senkron köprüsü
- `public/cad-studio.js` — Mimari CAD & BIM Röleve İş İstasyonu v2.0
- `public/ral-colors.js` — 213 resmi RAL Classic renk veritabanı
- `public/assets/` — Marka görselleri ve ikonlar

## 5. Yol Haritası Durumu
- **Aşama 4 (Tamamlandı):** Güvenli Havuz Hesabı (Escrow) + Dijital Hizmet & Tadilat Sözleşmesi
- **Süper Pazaryeri Adım 1 (Tamamlandı):** Çoklu Hizmet Dikeyleri (Çilingir, Acil Servis, Nakliyat, Temizlik, Özel Ders) + Akıllı Talep Motoru + 7/24 Nöbetçi Esnaf Modu + Teklif Upsert & Canlı Yorumlar
- **Süper Pazaryeri Adım 2 (Tamamlandı):** LAZIM Market & Esnaf Mağazası (Sepet + Hızlı Ürün Siparişi + "Usta Montaj Ekle" Paketi)
- **Final (Sıradaki):** Giriş / Kayıt Ekranı (Müşteri · Usta · Esnaf/Market · Mimar hesap seçimi) & KOSGEB Sunum Paketi

## 6. Son Durum (11.12.2026 akşam — test hataları kapatıldı, canlıda: lazim-app.vercel.app)
- Test hatalarının ilk 3'ü (teklif görünürlüğü/kabul, mobil mesaj çakışması, Stüdyo → sihirbaz oda/RAL aktarımı) canlıda doğrulandı.
- Market sekmesi sayacı artık satıcı ürünlerini de sayıyor (`ServicesPage.jsx` → `getAllMarketProducts`).
- Kısa bildirimler ortak `.toast` sınıfında; mobilde alt menünün üstünde (`app.css`, `MarketStoreView.jsx`, `ListingsPage.jsx`).
- `.vercelignore` içindeki `sync.js` → `/sync.js` yapıldı; önceden `api/sync.js` yedek senkron yolu yüklenmiyordu (404). `api/sync.js` artık `marketState` ve `onDutyProviders` da kaydediyor.
- `.claude/launch.json` içine `lazim-preview` (vite preview, 4173) eklendi.
- Açık iş: eski testten kalan "QA Test 35 m² Salon Tadilat" ilanı ve "QA test mesajı" sitede duruyor (silinmedi).
- Not: iki bilgisayar/uygulama aynı klasöre yazıyor — aynı anda düzenleme yapmayın.

## 7. Menü Düzeni (12.12.2026 — "her alan kendi sekmesinde")
Gezinme tamamen sol menüde (gruplu). Sayfa içinde başka bölüme geçiren buton yok; her rota tek bir işi gösterir.
- **Hizmet Alan:** `/` Ana Sayfa · `/studyo` Tasarla · `/hizmetler` Hizmet Çağır (Acil / Ev & Yaşam / Uzman — market yok) · `/ustalar` · `/ilanlar` Taleplerim & Teklifler (seçili talep: Teklifler / Talep Detayı / Ödeme & Sözleşme / Mesajlar / Puanla sekmeleri) · `/market` Sipariş Ver (arama + sepet) · `/siparislerim` · `/mesajlar`
- **Hizmet Veren:** `/` Panel · `/is-havuzu` · `/verdigim-teklifler` · `/aktif-isler` · `/magazam` Ürünlerim & Ürün Ekle · `/gelen-siparisler` · `/studyo` CAD Masası · `/ustalar` Vitrin · `/mesajlar`
- `App.jsx` → `RoleRoute`: diğer rolün sayfasına gelinirse karşılığına yönlendirir (ör. `/ilanlar` ↔ `/is-havuzu`, `/market` ↔ `/magazam`). `/hizmetler?tab=market` → `/market`.
- `src/pages/MarketPage.jsx` (yeni) → `MarketStoreView view=shop|orders|seller-products|seller-orders`; `SellerMarketPanel section=upload|orders`; `ProviderPanelView fixedTab=open|bids|sites`.
- Mobil: alt çubukta 4 ana sekme + "Menü" çekmecesi (tüm gruplar + Yeni Talep + rol geçişi).
- Servisler: uuid olmayan (demo) id'lerle Supabase sorgusu yapılmıyor (400 hataları kesildi).

## 10. Uçtan Uca Akış Denetimi (12.12.2026)
- Test yöntemi: canlı veriyi kirletmemek için Supabase'siz kopya (`.env.offline.local` ile `VITE_SUPABASE_URL=` boş, `vite build --mode offline --outDir <geçici>`; dosya testten sonra silinir), ayrı portta servis.
- Güvenli havuz aşamaları artık SIRAYLA: sadece ödenmemiş ilk aşamada buton (`EscrowPanel currentId`). Önce "Kesin Teslim" ödenebiliyordu.
- Müşteri "İş Bitti" ve usta "Hizmeti Teslim Et" butonları kaldırıldı: iş, son dilim ödenince otomatik tamamlanır (ödeme yapılmadan iş kapatılabiliyordu). "Puanla" sekmesi sadece `completed`; son ödeme sonrası otomatik Puanla sekmesine geçer.
- Yeni talep listeye anında eklenir (sunucu yanıtı beklenmez).
- Havuz özet kutuları `.escrow-stats` (mobilde de 3 sütun).
- Bilinen/demo: Market tek satıcılı demo (tüm siparişler demo ustaya düşer); Havale/EFT seçeneğinde IBAN bilgisi yok; ödemeler simülasyon.

## 9. Taleplerim Sayfası (12.12.2026)
- Kullanıcı isteği: rol açıklama kutuları / "İhtiyaç Sahibi–Hizmet Veren" etiketleri OLMAYACAK (denendi, geri alındı). Armut/Thumbtack gibi sade: açtığın talepler → dokun → gelen teklifler.
- `/ilanlar` başlığı "Taleplerim"; sadece `customer_id === user.id` talepler, Aktif / Tamamlanan sekmeleri. Düzen `.req-layout` (PC: sol liste + sağ detay; ≤820px: liste ↔ detay, "← Taleplerim" geri butonu).
- Kart (`ProjectCard`) tek bakışta durum: "N teklif geldi" / "Teklif bekleniyor" / "Usta seçildi: X" / "Tamamlandı". Teklifler kart (`CompareProposalsTable`, Kabul Et + Mesaj).
- Kişinin kendi talebine verdiği (eski/test) teklifler gösterilmez; `handleQuickBid` kendi talebine teklifi engeller.
- Usta tarafı: İş Havuzu'nda kendi açtığı talep çıkmaz; Aktif İşler = teklifi kabul edilen işler. Navbar sayaçları ve `ProviderHomeView` aynı kuralla sayar.
- Mobil `.shell` `align-content: start` (kısa sayfalarda üst çubuk 238px'e uzuyordu).

## 8. Mobil Akıcılık (12.12.2026)
- Tasarım (`/studyo`) mobilde tek kaydırma: `.shell.is-studio` ekrana sabit (100dvh), sadece iframe içi kayar. Önceden sayfa + iframe birlikte kayıyor, adres çubuğu gizlenince iframe yeniden boyutlanıp stüdyo baştan diziliyordu.
- `studio-3d.mjs`: çizim döngüsü boştayken uyur (`R3.dirty` setter'ı `wake()` ile uyandırır); seçili eşya halkası nabzı mobilde kapalı, masaüstünde ~12 fps ve tuval ekran dışındayken durur.
- Mobilde `backdrop-filter` (buzlu cam) kapalı: `app.css` mobil çubuklar/modallar, `studio.css` sonundaki `@media (max-width: 820px), (pointer: coarse)` bloğu.
- CAD sağ panel (`.cad-inspector-wrap` / `#cad-ibody`) ≤820px'te kendi içinde kaymaz (önce 520px sabit + `overscroll-behavior: contain` iç içe kaydırma yapıyordu).
- `Navbar` ve `NotificationBell` 2,5 sn'lik zamanlayıcıları kaldırıldı; `lazim-cloud-sync` / `lazim-local-change` (writeLocalDb) / `storage` olaylarıyla güncellenir.
