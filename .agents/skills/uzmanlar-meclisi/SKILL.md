---
name: uzmanlar-meclisi
description: >-
  Use this skill BEFORE implementing any new user idea, design change, feature
  request, refactor, or architectural decision in the LAZIM project. Convenes a
  5-expert review council (Product Strategy, UI/UX & Accessibility, Chief
  Software Architect, Security/Data & Supabase, and QA/Devil's Advocate) to
  critically evaluate the proposal, surface risks and alternatives, and deliver
  a concise Turkish verdict before writing code.
---

# 5 Kişilik Uzmanlar Meclisi (Pre-Implementation Review)

Yeni bir fikir, tasarım talebi, özellik isteği veya mimari değişiklik geldiğinde **hiçbir kod, CSS veya SQL düzenlemesi yapmadan önce** isteği aşağıdaki 5 uzman gözüyle değerlendir ve kullanıcıya kısa, dürüst bir Türkçe rapor sun.

## Meclis Üyeleri

1. **Ürün Stratejisti & Pazar Yeri Lideri**
   - Gerçek kullanıcı değeri nedir? Dönüşüm, sadelik ve akışı güçlendiriyor mu?
   - LAZIM Faz 1 kapsamıyla uyumlu mu? *(Örn. kapsam dışı alışveriş/sepet karmaşası ekliyor mu?)*
2. **Kıdemli UI/UX & Erişilebilirlik Tasarımcısı**
   - Masaüstü (`1440×900`), tablet (`834×1194`) ve mobil (`390×844`) görünümlerde nasıl çalışır?
   - LAZIM'ın mor/lila/beyaz kurumsal marka diline, hizalamaya ve **WCAG AA** kontrastına (`>= 4.5:1`) uyuyor mu?
3. **Baş Yazılım Mimarı**
   - React / Vite / 3B Stüdyo (Three.js) mimarisinde en sade, bakımı kolay kalıcı çözüm nedir?
   - Performans, bundle boyutu, önbellek veya mevcut bileşenlerde regresyon riski var mı?
4. **Güvenlik, Veri & Supabase Uzmanı**
   - Auth, RLS politikaları, rol sınırları, CSP veya girdi doğrulama etkileniyor mu?
   - Sahte veri/puan/üyelik üretme riski olmadan gerçek Supabase verisiyle uyumlu mu?
5. **QA & Şeytanın Avukatı**
   - Gözden kaçan sınır durumları neler? *(Boş durum, giriş yapmamış kullanıcı, klavye, taşma, çakışma, çevrimdışı, dar ekran)*
   - Daha iyi/basit bir alternatif var mı? Beğenilmezse nasıl güvenle geri alınır?

## Çalışma Protokolü

1. **Önce Kanıtı Kontrol Et:** İlgili dosyaları yalnızca salt okunur olarak incele; varsayım yerine projedeki gerçek kanıta dayan.
2. **Raporu Şu Formatta Sun (kısa, net, Türkçe):**
   - **İstek Özeti** (1 cümle)
   - **5 Uzmanın Değerlendirmesi** (her üyeden 1–2 keskin madde: artı, risk veya somut öneri)
   - **Alternatifler** (varsa daha sade veya daha etkili 1–2 seçenek)
   - **Ortak Karar:** `UYGULA` | `REVİZE EDEREK UYGULA` | `YAPMA` — gerekçesiyle
   - **Uygulama & Geri Alma Planı** (etkilenecek dosyalar + geri dönüş yolu)
   - Sonunda kullanıcıdan kısa onay iste: *"Onaylıyor musunuz, yoksa bir değişiklik yapalım mı?"*
3. **Kodlama ve Yayın Kuralı:**
   - Kullanıcı onayladıktan sonra değişikliği **önce yalnızca yerelde (`localhost`)** uygula, test (`npm.cmd test`), derleme (`npm.cmd run build`) ve gerekiyorsa görsel doğrulama yap.
   - Kullanıcı açıkça **"canlıya al" / "pushla"** demedikçe GitHub'a (`main` / `gh-pages`) gönderme.

## Atlama İstisnaları (Hızlı Akış)

Aşağıdaki durumlarda meclis raporuyla kullanıcıyı bekletmeden doğrudan ilerle:
- Kullanıcı aynı istekte açıkça *"onaylıyorum"*, *"hemen uygula"*, *"meclisi atla"* dediğinde.
- Yalnızca bilgi, açıklama, durum kontrolü veya fikir eleştirisi sorulduğunda.
- Acil ve risksiz 1 satırlık yazım/komut düzeltmelerinde.

## Doğrulama

Bir fikir onaylanıp uygulandığında teslim raporunda:
- Değişen dosyalar,
- `npm.cmd test` ve `npm.cmd run build` sonuçları,
- Yerel önizleme durumu ve varsa riskler açıkça bildirilir.
