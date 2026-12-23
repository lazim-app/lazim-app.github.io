// LAZIM Yerel Bilgi Tabanı & Akıllı Yönlendirme Motoru (API Key Gerektirmez)
// Yeni bir özellik veya sayfa eklendiğinde yalnızca ASSISTANT_TOPICS listesine yeni kayıt eklemeniz yeterlidir.

import { MODEL_CATALOG, STUDIO_CATEGORIES } from '../components/studio/studioCatalog';
import { USTALAR } from './catalogData';
import { getAllMarketProducts } from '../services/marketService';

export function normalizeTr(text) {
  return String(text || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[.,!?;:()[\]"'’`–—/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const QUICK_HELP_QUESTIONS = [
  'Salonumu nasıl tasarlayabilirim?',
  '3B tasarım nasıl yapılır?',
  'Koltuk eklemek istiyorum, nereden yapacağım?',
  'RAL renkleri nasıl kullanılır?',
  'Bir mimardan nasıl teklif alabilirim?',
  'Usta nasıl bulabilirim?',
  'Tasarımımı nasıl kaydederim?',
  'Siparişlerimi nereden görebilirim?',
];

// Modüler LAZIM Bilgi Tabanı — mevcut menü, rota ve gerçek uygulama özelliklerini esas alır.
export const ASSISTANT_TOPICS = [
  {
    id: 'studio_add_furniture',
    title: '3B Stüdyo’da Mobilya & Koltuk Ekleme',
    phrases: [
      'koltuk eklemek', 'mobilya ekle', 'esya ekle', 'eşya ekle', 'nereden ekleyecegim',
      'nereden yapacağım', 'kanepe ekle', 'masa ekle', 'sehpa ekle', 'dolap ekle', 'avize ekle',
    ],
    keywords: [
      'koltuk', 'mobilya', 'ekle', 'eklemek', 'kanepe', 'chester', 'berjer', 'zigon',
      'sehpa', 'sandalye', 'masa', 'dolap', 'yatak', 'vitrin', 'avize', 'lambader', 'kütüphane',
    ],
    answer: ({ matched3d }) => {
      const sample = matched3d.length
        ? `\n\nAramanla eşleşen 3B kütüphane modelleri: ${matched3d.slice(0, 4).map((m) => `• ${m.name} (${Math.round(m.size[0] * 100)}×${Math.round(m.size[2] * 100)} cm)`).join('  ')}`
        : '';
      return [
        `Tasarım Stüdyosu’nda ${STUDIO_CATEGORIES.length} ana kategori ve ${MODEL_CATALOG.length} gerçek ölçekli 3B model bulunuyor.`,
        '',
        'Nasıl eklersin?',
        '1. Sol menüden "Tasarım Stüdyosu" sayfasını aç.',
        '2. Sol taraftaki "Ürün Kütüphanesi" panelinden kategori ve alt kategori seç (veya arama kutusuna örn. "Chester", "Zigon", "Vitrin" yaz).',
        '3. Ürüne tıkla veya doğrudan 3B odaya sürükle — aynı modelden istediğin kadar ekleyebilirsin.',
        '4. Eklediğin eşyaya tıklayınca sağdaki "Eşya" sekmesinden döndürme, boyut, RAL rengi ve PBR kumaş/yüzey (Kadife, Keten, Bukle, Deri / Mat, Saten, Parlak) ayarlarını yapabilirsin.',
      ].join('\n') + sample;
    },
    getActions: () => [
      { label: '3B Tasarım Stüdyosunu Aç', path: '/studyo', primary: true },
      { label: 'Tasarım Galerisini İncele', path: '/tasarim-fikirleri' },
    ],
  },
  {
    id: 'studio_ral',
    title: 'RAL Renk Kartelası, Duvar, Zemin & Tavan',
    phrases: [
      'ral renkleri', 'ral kartela', 'duvar boyasi', 'duvar boyası', 'boya rengi',
      'zemin degistir', 'parke degistir', 'tavan degistir', 'renk nasil kullanilir',
    ],
    keywords: [
      'ral', 'renk', 'boya', 'kartela', 'duvar', 'zemin', 'parke', 'mermer',
      'seramik', 'tavan', 'kartonpiyer', 'kaplama', 'perde',
    ],
    answer: () => [
      'LAZIM 3B Tasarım Stüdyosu’nda 213 adet standart RAL Classic rengi canlı olarak uygulanabilir:',
      '',
      '1. "Tasarım Stüdyosu"nu aç ve 3B odada doğrudan duvara, zemine, tavana veya bir mobilyaya tıkla (ya da sağ panelden Duvar / Zemin / Tavan / Eşya sekmesini seç).',
      '2. Hazır renk kutucuklarından seç veya "RAL Kartelası (213)" butonuna basıp RAL koduyla (örn. 9010, 7016, 6021) arama yap.',
      '3. Duvar sekmesinde 4 duvar dokusu (İpek Mat, Ahşap Çıta, Klasik Çerçeve, Keten Duvar Kâğıdı), Zemin sekmesinde 12 PBR kaplama ve Tavan sekmesinde 7 mimari tavan tipi seçebilirsin.',
      '4. İstersen bu sayfadaki fotoğraf yükleme simgesinden oda fotoğrafı yükleyip ışık seviyesine göre yerel RAL önerisi de alabilirsin.',
    ].join('\n'),
    getActions: () => [
      { label: '3B Stüdyo’da RAL Boya Dene', path: '/studyo', primary: true },
    ],
  },
  {
    id: 'studio_save',
    title: 'Tasarım Kaydetme, Tasarımlarım & HD Render',
    phrases: [
      'tasarimimi nasil kaydederim', 'tasarımımı nasıl kaydederim', 'tasarim kaydet',
      'tasarımlarım', 'hd render', 'alisveris listesi', 'sepete aktar',
    ],
    keywords: [
      'kaydet', 'kaydetme', 'kaydederim', 'tasarımlarım', 'tasarimlarim', 'render',
      'indir', 'png', 'çıktı', 'liste',
    ],
    answer: () => [
      '3B Tasarım Stüdyosu’nda hazırladığın odaları kolayca kaydedip tekrar açabilirsin:',
      '',
      '• Kaydet: Üst araç çubuğundaki "Kaydet" butonuna basıp tasarımına bir isim ver. Kayıtlar yerel olarak saklanır; gerçek hesabınla giriş yaptıysan profilinle senkronize edilir.',
      '• Tasarımlarım: Üst çubuktaki "Tasarımlarım" butonundan önceki kayıtlarını tek tıkla geri yükleyebilir veya silebilirsin.',
      '• HD Render: "HD Render" butonuyla mevcut 3B sahneyi temiz PNG görsel olarak cihazına indirebilirsin.',
      '• Alışveriş Listesi & Teklif Al: Odadaki tüm parçaları tek tıkla sepete aktarabilir veya "Teklif Al" ile ustalara/mimarlara proje talebi gönderebilirsin.',
    ].join('\n'),
    getActions: () => [
      { label: '3B Stüdyo’ya Git', path: '/studyo', primary: true },
    ],
  },
  {
    id: 'studio_3d',
    title: '3B Oda Tasarımı & Salon Tasarlama Rehberi',
    phrases: [
      'salonumu nasil tasarlayabilirim', 'salonumu nasıl tasarlayabilirim', '3b tasarim nasil yapilir',
      '3b tasarım nasıl yapılır', 'oda tasarla', 'evimi tasarla', 'tasarim studyosu', 'tasarım stüdyosu',
    ],
    keywords: [
      'salon', '3b', 'tasarla', 'tasarım', 'tasarim', 'stüdyo', 'studyo', 'oda',
      'şablon', 'sablon', 'ölçü', 'olcu', 'sabah', 'akşam', 'aksam', 'ışık', 'isik',
    ],
    answer: () => [
      'Salonunu veya herhangi bir odanı 3B Tasarım Stüdyosu’nda adım adım tasarlayabilirsin:',
      '',
      '1. "Tasarım Stüdyosu" sayfasını aç; istersen 8 hazır oda şablonundan (Salon, İskandinav Salon, Lüks Süit Yatak, Ada Mutfak, Home Office vb.) başla.',
      '2. Sağdaki "Oda" sekmesinden odanın genişlik, derinlik ve tavan yüksekliğini santimetre (cm) olarak elle gir.',
      '3. "Duvar", "Zemin" ve "Tavan" sekmelerinden 213 RAL boya, parke/mermer ve asma tavan seç.',
      '4. Soldaki 103 modelli kütüphaneden koltuk, sehpa, TV ünitesi, aydınlatma ve aksesuarları ekle; "Sabah / Öğle / Altın Saat / Akşam" ışık modlarıyla kontrol et.',
      '5. Hazır olduğunda "Kaydet", "Alışveriş Listesi" veya "Teklif Al" adımlarıyla devam et.',
    ].join('\n'),
    getActions: () => [
      { label: '3B Tasarım Stüdyosunu Aç', path: '/studyo', primary: true },
      { label: 'Tasarım Galerisi', path: '/tasarim-fikirleri' },
    ],
  },
  {
    id: 'studio_photo',
    title: 'Fotoğraftan Oda Yenileme',
    phrases: [
      'fotograftan yenile', 'fotoğraftan yenile', 'oda fotografi yukle', 'oda fotoğrafı yükle',
      'fotograf yukle', 'fotoğraf yükle',
    ],
    keywords: ['fotoğraf', 'fotograf', 'foto', 'resim', 'yükle', 'yukle', 'yenile'],
    answer: () => [
      'Kendi odanın fotoğrafı üzerinde hızlıca deneme yapabilirsin:',
      '',
      '1. "Tasarım Stüdyosu" sayfasının üstündeki "Fotoğraftan Yenile" sekmesine geç.',
      '2. Odanın fotoğrafını yükle; duvar boyası (213 RAL), 5 farklı zemin kaplaması, 10 taşınabilir/boyutlandırılabilir dekoratif obje ve parlaklık/sıcaklık ayarlarını anında uygula.',
      '3. Ayrıca şu an bulunduğun bu rehber ekranındaki yükleme simgesinden oda fotoğrafı eklersen yerel ışık ve RAL renk önerisi alabilirsin.',
    ].join('\n'),
    getActions: () => [
      { label: 'Tasarım Stüdyosu’nu Aç', path: '/studyo', primary: true },
    ],
  },
  {
    id: 'cad_bim',
    title: 'Mimari CAD & BIM Röleve v2.0',
    phrases: [
      'cad bim', 'mimari cad', 'röleve', 'roleve', '2b plan', 'kat plani', 'kat planı', 'autocad', 'dxf',
    ],
    keywords: ['cad', 'bim', 'röleve', 'roleve', 'plan', 'çizim', 'cizim', 'kroki', '2b'],
    answer: () => [
      'Teknik 2B çizim ve röleve için Tasarım Stüdyosu içinde iki araç yer alır:',
      '',
      '• Mimari CAD & BIM Röleve v2.0: "Tasarım Stüdyosu" üst sekmesinden açılır; duvar, kapı, pencere, katman ve hassas ölçü çizimleri yapılabilir.',
      '• 2B Plan Görünümü: 3B Oda Stüdyosu içindeki "2B Plan" ve "Izgara (50 cm)" butonlarıyla mevcut 3B yerleşimini üstten plan olarak inceleyebilirsin.',
    ].join('\n'),
    getActions: () => [
      { label: 'CAD & 3B Stüdyo’ya Git', path: '/studyo', primary: true },
    ],
  },
  {
    id: 'quantity_cost',
    title: 'Metraj & Tahmini Maliyet Hesaplama',
    phrases: [
      'metraj maliyet', 'maliyet hesapla', 'ne kadar tutar', 'tadilat butcesi', 'tadilat bütçesi', 'fiyat hesapla',
    ],
    keywords: ['metraj', 'maliyet', 'bütçe', 'butce', 'hesapla', 'fiyat', 'tutar', 'm2', 'metrekare'],
    answer: () => [
      'LAZIM’da maliyet ve metrajı iki yerden takip edebilirsin:',
      '',
      '1. Tasarım Stüdyosu → "Metraj & Maliyet Hesapla" sekmesi: Boya, parke, seramik ve tadilat kalemleri için metraj ve tahmini bütçe hesabı yapar.',
      '2. 3B Oda Stüdyosu alt durum çubuğu & "Alışveriş Listesi": Odaya eklediğin tüm mobilya/ürünlerin ve metrekare bazlı işçiliğin canlı tahmini toplamını gösterir.',
      '3. Kesin fiyat için "Teklif Taleplerim" ekranından yeni talep açarak doğrulanmış usta ve mimarlardan gerçek teklif toplayabilirsin.',
    ].join('\n'),
    getActions: ({ isPro }) => [
      { label: 'Metraj & Stüdyo’yu Aç', path: '/studyo', primary: true },
      isPro
        ? { label: 'İş Havuzunu Gör', path: '/is-havuzu' }
        : { label: 'Teklif Talebi Oluştur', path: '/ilanlar?new=1' },
    ],
  },
  {
    id: 'pros_architects',
    title: 'Usta & İç Mimar Bulma / Teklif Alma',
    phrases: [
      'mimardan nasil teklif', 'mimardan nasıl teklif', 'usta nasil bulabilirim', 'usta nasıl bulabilirim',
      'ic mimar', 'iç mimar', 'ustalar ve mimarlar', 'belgeli usta', 'boyaci bul', 'tesisatci bul',
    ],
    keywords: [
      'usta', 'mimar', 'iç mimar', 'uzman', 'boyacı', 'boyaci', 'tesisat', 'elektrik',
      'marangoz', 'parkeci', 'fayans', 'seramikçi', 'tadilat', 'doğrulanmış',
    ],
    answer: ({ matchedPros }) => {
      const proList = matchedPros.length
        ? `\n\nDoğrulanmış uzmanlardan bazıları: ${matchedPros.slice(0, 3).map((u) => `• ${u.name} (${u.trade} · ${u.city} · ★ ${u.rating})`).join('  ')}`
        : '';
      return [
        'LAZIM’da belgeli usta ve iç mimarlara iki yoldan ulaşabilirsin:',
        '',
        '1. "Ustalar & Mimarlar" sayfasından uzmanlık alanına, şehre ve puana göre arama yapıp profilleri inceleyebilirsin.',
        '2. Bir mimardan veya ustadan resmi teklif almak için "Teklif Taleplerim" sayfasından (veya 3B Stüdyo’daki "Teklif Al" butonundan) proje bilgilerini paylaşarak birden fazla teklifi şeffafça karşılaştırabilirsin.',
        '3. Hızlı/acil hizmet kategorileri (temizlik, nakliyat, kombi, çilingir, boya vb.) için "Hizmet Çağır" (Hizmet Pazarı) sayfasını kullanabilirsin.',
      ].join('\n') + proList;
    },
    getActions: ({ isPro, rawQuery }) => {
      const qParam = rawQuery && rawQuery.length <= 40 ? `?q=${encodeURIComponent(rawQuery)}` : '';
      return [
        { label: 'Ustalar & Mimarlar', path: `/ustalar${qParam}`, primary: true },
        ...(isPro
          ? [{ label: 'İş Havuzuna Git', path: '/is-havuzu' }]
          : [
              { label: 'Hizmet Pazarı', path: '/hizmetler' },
              { label: 'Teklif Talebi Oluştur', path: '/ilanlar?new=1' },
            ]),
      ];
    },
  },
  {
    id: 'services',
    title: 'Hizmet Pazarı (Hizmet Çağır)',
    phrases: ['hizmet pazari', 'hizmet pazarı', 'hizmet cagir', 'hizmet çağır', 'acil usta'],
    keywords: ['hizmet', 'nakliyat', 'temizlik', 'kombi', 'klima', 'çilingir', 'cilingir', 'acil', 'bakım', 'onarım'],
    answer: ({ isPro }) => (
      isPro
        ? 'Hesabın hizmet veren/profesyonel rolünde olduğu için müşteri hizmet çağırma ekranı yerine "İş Havuzu" üzerinden açık müşteri taleplerini görüp teklif verebilirsin.'
        : [
            'Ev ve ofis hizmetleri için sol menüdeki "Hizmet Çağır" (Hizmet Pazarı) sayfasını kullanabilirsin:',
            '',
            '• Boya-badana, tadilat, elektrik, tesisat, klima/kombi, nakliyat, temizlik ve daha fazla hizmet kategorisi burada yer alır.',
            '• İstediğin hizmeti seçip detaylarını girerek doğrudan teklif talebi başlatabilirsin.',
          ].join('\n')
    ),
    getActions: ({ isPro }) => (
      isPro
        ? [{ label: 'İş Havuzunu Aç', path: '/is-havuzu', primary: true }]
        : [
            { label: 'Hizmet Pazarını Aç', path: '/hizmetler', primary: true },
            { label: 'Ustalar & Mimarlar', path: '/ustalar' },
          ]
    ),
  },
  {
    id: 'quotes_projects',
    title: 'Teklif Talepleri, Projelerim & Güvenli Havuz',
    phrases: [
      'teklif taleplerim', 'teklif al', 'projelerim', 'aktif isler', 'is havuzu', 'iş havuzu', 'guvenli havuz', 'güvenli havuz',
    ],
    keywords: ['teklif', 'talep', 'proje', 'projelerim', 'havuz', 'escrow', 'ilan', 'işlerim', 'islerim'],
    answer: ({ isPro }) => (
      isPro
        ? [
            'Hizmet veren hesabında teklif ve proje yönetimi şu menülerden yürütülür:',
            '',
            '• İş Havuzu (/is-havuzu): Müşterilerin açık proje ve hizmet taleplerini inceleyip teklif verebilirsin.',
            '• Verdiğim Teklifler (/verdigim-teklifler): Gönderdiğin tekliflerin durumunu takip edebilirsin.',
            '• Aktif İşler (/aktif-isler): Kabul edilen projelerini ve teslim süreçlerini yönetebilirsin.',
          ].join('\n')
        : [
            'Müşteri hesabında proje ve teklif süreçlerini "Teklif Taleplerim" sayfasından yönetebilirsin:',
            '',
            '1. Yeni talep oluşturabilir veya 3B Tasarım Stüdyosu’ndan "Teklif Al" ile tasarımını doğrudan talebe dönüştürebilirsin.',
            '2. Gelen usta/mimar tekliflerini karşılaştırıp uygun teklifi kabul edebilirsin.',
            '3. Ödemeler 3 aşamalı Güvenli Havuz prensibiyle iş teslim onayına kadar güvende tutulur.',
          ].join('\n')
    ),
    getActions: ({ isPro }) => (
      isPro
        ? [
            { label: 'İş Havuzunu Aç', path: '/is-havuzu', primary: true },
            { label: 'Verdiğim Teklifler', path: '/verdigim-teklifler' },
          ]
        : [
            { label: 'Teklif Taleplerim', path: '/ilanlar', primary: true },
            { label: 'Yeni Talep Oluştur', path: '/ilanlar?new=1' },
          ]
    ),
  },
  {
    id: 'market',
    title: 'Ürün Mağazası & Yapı Market',
    phrases: ['urun magazasi', 'ürün mağazası', 'yapi market', 'yapı market', 'alisveris', 'alışveriş', 'urun ara'],
    keywords: ['ürün', 'urun', 'mağaza', 'magaza', 'market', 'satın al', 'satin al', 'fiyat', 'mobilya', 'malzeme', 'nalbur'],
    answer: ({ isPro, matchedProducts }) => {
      if (isPro) {
        return 'Profesyonel/satıcı hesabında ürün ve mağaza yönetimi "Mağazam" (/magazam) sayfasından yapılır; müşteri mağaza görünümüne geçmek için müşteri hesabı gerekir.';
      }
      const prodLine = matchedProducts.length
        ? `\n\nMağazada eşleşen ürünlerden bazıları: ${matchedProducts.slice(0, 3).map((p) => `• ${p.name} (${Number(p.price || 0).toLocaleString('tr-TR')} ₺)`).join('  ')}`
        : '';
      return [
        'Mobilya, aydınlatma, boya, parke ve yapı ürünleri için "Ürün Mağazası" sayfasını kullanabilirsin:',
        '',
        '• Kategori filtreleri ve arama kutusuyla ürünleri karşılaştırabilir, tek tıkla sepete ekleyebilirsin.',
        '• Sağdaki eşleşen ürün kartlarından da doğrudan sepete ekleme yapabilirsin.',
      ].join('\n') + prodLine;
    },
    getActions: ({ isPro, rawQuery }) => {
      if (isPro) return [{ label: 'Mağazamı Aç', path: '/magazam', primary: true }];
      const qParam = rawQuery && rawQuery.length <= 40 ? `?q=${encodeURIComponent(rawQuery)}` : '';
      return [
        { label: 'Ürün Mağazasını Aç', path: `/market${qParam}`, primary: true },
        { label: 'Siparişlerim', path: '/siparislerim' },
      ];
    },
  },
  {
    id: 'cart_orders',
    title: 'Sepet & Sipariş Takibi',
    phrases: [
      'siparislerimi nereden', 'siparişlerimi nereden', 'siparislerim', 'siparişlerim',
      'sepetim', 'kargo takibi', 'gelen siparisler',
    ],
    keywords: ['sipariş', 'siparis', 'sepet', 'kargo', 'teslimat', 'ödeme', 'odeme', 'satın'],
    answer: ({ isPro }) => (
      isPro
        ? 'Profesyonel/satıcı hesabında gelen ürün siparişlerini "Gelen Siparişler" (/gelen-siparisler) sayfasından takip edebilirsin.'
        : [
            'Sepet ve sipariş işlemlerini şu iki sayfadan yönetebilirsin:',
            '',
            '• Sepetim: Sol menüdeki "Ürün Mağazası" veya "Sepetim" üzerinden sepetteki ürünlerini inceleyip siparişi tamamlayabilirsin.',
            '• Siparişlerim: Sol menüdeki "Siparişlerim" (/siparislerim) sayfasından verdiğin tüm siparişlerin durumunu görebilirsin.',
          ].join('\n')
    ),
    getActions: ({ isPro }) => (
      isPro
        ? [{ label: 'Gelen Siparişler', path: '/gelen-siparisler', primary: true }]
        : [
            { label: 'Siparişlerim', path: '/siparislerim', primary: true },
            { label: 'Ürün Mağazası & Sepet', path: '/market' },
          ]
    ),
  },
  {
    id: 'messages',
    title: 'Mesajlarım',
    phrases: ['mesajlarim', 'mesajlarım', 'ustaya yaz', 'mimara yaz', 'mesaj gonder', 'mesaj gönder'],
    keywords: ['mesaj', 'sohbet', 'yazışma', 'yazisma', 'iletişim', 'iletisim', 'konuşma'],
    answer: () => [
      'Ustalar, iç mimarlar ve müşterilerle tüm yazışmaların sol menüdeki "Mesajlarım" (/mesajlar) ekranında toplanır:',
      '',
      '• Güvenlik gereği mesajlaşma yalnızca ilgili projenin katılımcıları arasında çalışır.',
      '• Gönderilen mesajların içeriği sonradan değiştirilemez; yalnızca okundu bilgisi güncellenir.',
    ].join('\n'),
    getActions: () => [
      { label: 'Mesajlarım Sayfasına Git', path: '/mesajlar', primary: true },
    ],
  },
  {
    id: 'favorites',
    title: 'Favorilerim & Tasarım Galerisi',
    phrases: ['favorilerim', 'kaydedilenler', 'begendiklerim', 'tasarim fikirleri', 'tasarım galerisi'],
    keywords: ['favori', 'beğen', 'begen', 'ilham', 'fikir', 'galeri', 'koleksiyon'],
    answer: () => [
      'Beğendiğin tasarımları, ürünleri ve ustaları "Favorilerim" (/favoriler) sayfasında bir arada görebilirsin.',
      'Ayrıca yeni oda ilhamları için "Tasarım Galerisi" (/tasarim-fikirleri) sayfasını inceleyip beğendiğin fikri 3B Stüdyo’da deneyebilirsin.',
    ].join('\n'),
    getActions: () => [
      { label: 'Favorilerim', path: '/favoriler', primary: true },
      { label: 'Tasarım Galerisi', path: '/tasarim-fikirleri' },
    ],
  },
  {
    id: 'accounts_roles',
    title: 'Kullanıcı Hesapları, Giriş/Kayıt & Roller',
    phrases: [
      'hesap olustur', 'hesap oluştur', 'kayit ol', 'kayıt ol', 'giris yap', 'giriş yap',
      'hesap turleri', 'kullanici rolleri', 'kullanıcı rolleri', 'profilim', 'şifre', 'sifre',
    ],
    keywords: [
      'hesap', 'kayıt', 'kayit', 'giriş', 'giris', 'profil', 'rol', 'roller',
      'şifre', 'sifre', 'belge', 'doğrulama', 'onay', 'satıcı', 'müşteri', 'güvenlik',
    ],
    answer: ({ user }) => {
      const roleMap = {
        customer: 'Hizmet Alan (Müşteri)',
        provider: 'Hizmet Veren (Usta)',
        architect: 'Mimar / İç Mimar',
        seller: 'Ürün Satıcısı',
        admin: 'Yönetici',
      };
      const isReal = Boolean(user && !user.isDemo && !String(user.id || '').startsWith('demo-'));
      const statusLine = isReal
        ? `Şu an "${roleMap[user.role] || user.role}" rolüyle giriş yapmış durumdasın.`
        : 'Şu an misafir/demo görünümündesin; gerçek işlemler için giriş yapabilir veya yeni hesap oluşturabilirsin.';
      return [
        statusLine,
        '',
        'LAZIM’da 4 kurumsal hesap türü bulunur:',
        '• Hizmet Alan (Müşteri): 3B tasarım yapar, ürün satın alır, teklif talebi açar.',
        '• Hizmet Veren (Usta): İş havuzundaki taleplere teklif verir (belge ve yönetici onayı sonrası aktif olur).',
        '• Mimar / İç Mimar: Mimari projeler için teklif ve danışmanlık sunar (belge onayı gerekir).',
        '• Ürün Satıcısı: Mağaza açar, ürün listeler ve sipariş yönetir.',
        '',
        'Her rol yalnızca kendi yetkili menülerine erişebilir; hesap bilgilerini "Profilim" sayfasından yönetebilirsin.',
      ].join('\n');
    },
    getActions: ({ user }) => {
      const isReal = Boolean(user && !user.isDemo && !String(user.id || '').startsWith('demo-'));
      return isReal
        ? [{ label: 'Profilim & Hesap Ayarları', path: '/profil', primary: true }]
        : [
            { label: 'Giriş Yap', path: '/giris', primary: true },
            { label: 'Kayıt Ol', path: '/kayit' },
          ];
    },
  },
  {
    id: 'home_categories',
    title: 'Ana Sayfa & Kategori Sistemi',
    phrases: ['ana sayfa', 'anasayfa', 'kategoriler', 'kategori sistemi', 'ne var', 'neler yapabilirim'],
    keywords: ['anasayfa', 'vitrin', 'kategori', 'menü', 'menu', 'keşfet', 'kesfet', 'özellik', 'ozellik'],
    answer: () => [
      'LAZIM Ana Sayfası’nda tüm platforma tek bakışta erişebilirsin:',
      '',
      '• Üstteki akıllı arama çubuğundan ürün, mağaza, usta, iç mimar veya tasarım arayabilirsin.',
      '• "Sizin İçin Öneriler" ve 8’li "Popüler Kategoriler" (Mobilya, Dekorasyon, Aydınlatma, Mutfak, Banyo, Zemin, Boya, Hizmetler) seni doğrudan ilgili ekranlara götürür.',
      '• Sol menüden Keşfet, Tasarım & Planlama, Hizmetler ve Alışveriş bölümlerinin tamamına ulaşabilirsin.',
    ].join('\n'),
    getActions: () => [
      { label: 'Ana Sayfaya Dön', path: '/', primary: true },
      { label: '3B Stüdyo', path: '/studyo' },
    ],
  },
  {
    id: 'help_support',
    title: 'Yardım, Destek & Güvenlik Politikası',
    phrases: ['yardim', 'yardım', 'destek', 'nasil calisir', 'nasıl çalışır', 'guvenli mi', 'güvenli mi'],
    keywords: ['yardım', 'yardim', 'destek', 'sorun', 'hata', 'iletişim', 'güvenli', 'guvenli', 'koruma'],
    answer: () => [
      'LAZIM Yerel Rehber Asistanı olarak uygulamanın tüm gerçek ekranları ve kuralları konusunda anında yol gösterebilirim:',
      '',
      '• 3B Tasarım, RAL boya, CAD/BIM ve metraj adımları',
      '• Usta & mimar bulma, teklif alma ve 3 aşamalı Güvenli Havuz işleyişi',
      '• Ürün mağazası, sepet, sipariş ve hesap/rol yetkileri',
      '',
      'Not: Bu asistan yerel bilgi tabanıyla çalışır; senin adına otomatik sipariş, iptal veya mesaj işlemi yapmaz, yalnızca doğru ekrana yönlendirir.',
    ].join('\n'),
    getActions: () => [
      { label: 'Ana Sayfa', path: '/' },
      { label: '3B Tasarım Stüdyosu', path: '/studyo', primary: true },
    ],
  },
];

// Yetkisiz veya otomatik işlem taleplerini dürüstçe karşıla
const ACTION_EXECUTION_PATTERN = /(şifremi değiştir|sifremi degistir|hesabımı sil|hesabimi sil|siparişimi iptal et|siparisimi iptal et|mesaj at|mesaj gönder|teklifi onayla|başkasının|baskasinin|diğer kullanıcı|diger kullanici|admin yap|yetki ver)/i;

export function resolveAssistantReply(rawQuery, { user = null } = {}) {
  const q = normalizeTr(rawQuery);
  const role = user?.role || 'customer';
  const isPro = ['provider', 'architect', 'seller'].includes(role);

  if (!q) {
    return {
      topicTitle: 'LAZIM Rehber',
      content: 'Merhaba! LAZIM içinde yapmak istediğin işlemi yazabilirsin (ör. "Koltuk nasıl eklerim?", "Mimardan nasıl teklif alırım?", "Siparişlerim nerede?").',
      actions: [{ label: '3B Tasarım Stüdyosu', path: '/studyo', primary: true }],
      badge: 'Yerel Bilgi Tabanı',
    };
  }

  // Canlı katalog, 3B model ve usta eşleşmeleri (sadece mevcut gerçek verilerden)
  const terms = q.split(' ').filter((w) => w.length >= 3);
  const allProducts = getAllMarketProducts();
  const matchedProducts = terms.length
    ? allProducts.filter((p) => terms.some((t) => normalizeTr(`${p.name} ${p.desc} ${p.category} ${p.seller}`).includes(t)))
    : [];
  const matched3d = terms.length
    ? MODEL_CATALOG.filter((m) => terms.some((t) => normalizeTr(`${m.name} ${m.desc} ${m.subcategory || ''}`).includes(t)))
    : [];
  const matchedPros = terms.length
    ? USTALAR.filter((u) => u.verified && terms.some((t) => normalizeTr(`${u.name} ${u.trade} ${u.city} ${u.bio || ''}`).includes(t)))
    : [];

  // 1) Doğrudan işlem yürütme veya özel veri erişimi talebi -> dürüst sınır açıklaması
  if (ACTION_EXECUTION_PATTERN.test(rawQuery)) {
    const isAccount = /şifre|sifre|hesap|admin|yetki/i.test(rawQuery);
    const isOrder = /sipariş|siparis/i.test(rawQuery);
    const isMsg = /mesaj/i.test(rawQuery);
    const targetPath = isAccount ? '/profil' : isOrder ? (isPro ? '/gelen-siparisler' : '/siparislerim') : isMsg ? '/mesajlar' : '/ilanlar';
    const targetLabel = isAccount ? 'Profil & Hesap Ayarlarına Git' : isOrder ? 'Siparişlerim Sayfasına Git' : isMsg ? 'Mesajlarım Sayfasına Git' : 'Teklif Taleplerime Git';
    return {
      topicTitle: 'Güvenlik & Yetki Bilgilendirmesi',
      content: [
        'Ben LAZIM’ın yerel rehber ve yönlendirme asistanıyım; güvenlik kuralları gereği senin adına doğrudan hesap, sipariş, mesaj veya yetki işlemi gerçekleştiremem ve başka kullanıcıların verilerine erişemem.',
        '',
        'İşlemini kendi yetkili oturumunla güvenle tamamlamak için aşağıdaki butondan doğrudan ilgili ekrana geçebilirsin.',
      ].join('\n'),
      actions: [{ label: targetLabel, path: targetPath, primary: true }],
      badge: 'Güvenlik Kuralı',
    };
  }

  // 2) Bilgi tabanı skorlama
  let bestTopic = null;
  let bestScore = 0;

  for (const topic of ASSISTANT_TOPICS) {
    let score = 0;
    for (const ph of topic.phrases || []) {
      if (q.includes(normalizeTr(ph))) score += 12;
    }
    for (const kw of topic.keywords || []) {
      const nkw = normalizeTr(kw);
      if (q === nkw) score += 8;
      else if (q.includes(nkw)) score += 3;
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore >= 3) {
    const ctx = { user, isPro, rawQuery, matchedProducts, matched3d, matchedPros };
    return {
      topicTitle: bestTopic.title,
      content: bestTopic.answer(ctx),
      actions: bestTopic.getActions(ctx),
      badge: 'Yerel Bilgi Tabanı · Akıllı Yönlendirme',
    };
  }

  // 3) Konu eşleşmedi ama gerçek ürün / 3B model / usta eşleşmesi varsa doğrudan yönlendir
  if (matched3d.length || matchedProducts.length || matchedPros.length) {
    const lines = ['Aramanla ilgili LAZIM içinde şu gerçek eşleşmeleri buldum:'];
    const actions = [];
    if (matched3d.length) {
      lines.push(`• 3B Tasarım Stüdyosu (${matched3d.length} model): ${matched3d.slice(0, 3).map((m) => m.name).join(', ')}`);
      actions.push({ label: '3B Stüdyo’da İncele', path: '/studyo', primary: true });
    }
    if (matchedProducts.length && !isPro) {
      lines.push(`• Ürün Mağazası (${matchedProducts.length} ürün): ${matchedProducts.slice(0, 3).map((p) => `${p.name} (${Number(p.price || 0).toLocaleString('tr-TR')} ₺)`).join(', ')}`);
      actions.push({ label: 'Mağazada Gör', path: `/market?q=${encodeURIComponent(rawQuery.trim())}` });
    }
    if (matchedPros.length) {
      lines.push(`• Doğrulanmış Uzmanlar (${matchedPros.length}): ${matchedPros.slice(0, 2).map((u) => `${u.name} (${u.trade})`).join(', ')}`);
      actions.push({ label: 'Ustalar & Mimarlar', path: `/ustalar?q=${encodeURIComponent(rawQuery.trim())}` });
    }
    return {
      topicTitle: 'Canlı Katalog & Stüdyo Eşleşmesi',
      content: lines.join('\n'),
      actions,
      badge: 'Yerel Katalog Eşleşmesi',
    };
  }

  // 4) Kapsam dışı soru -> sahte yapay zekâ cevabı üretmeden dürüst açıklama
  return {
    topicTitle: 'LAZIM Yardım Kapsamı',
    content: [
      'Bu asistan, harici bir yapay zekâ API’sine bağlı genel amaçlı bir sohbet botu değildir; yalnızca LAZIM uygulaması içindeki gerçek menüler, 3B Tasarım Stüdyosu, CAD/BIM, ürünler, ustalar, teklifler ve siparişler için yerel rehberlik ve yönlendirme sunar.',
      '',
      'Şu konulardan birini sorabilir veya alttaki hızlı sorulara tıklayabilirsin:',
      '• 3B oda tasarımı, koltuk/mobilya ekleme, RAL renkleri, tasarım kaydetme',
      '• CAD/BIM röleve, metraj ve maliyet hesaplama',
      '• Usta & mimar bulma, teklif alma, hizmet pazarı, ürün mağazası ve sipariş takibi',
    ].join('\n'),
    actions: [
      { label: '3B Tasarım Stüdyosu', path: '/studyo', primary: true },
      { label: 'Ustalar & Mimarlar', path: '/ustalar' },
      isPro
        ? { label: 'İş Havuzu', path: '/is-havuzu' }
        : { label: 'Ürün Mağazası', path: '/market' },
    ],
    badge: 'Yerel Rehber Motoru',
  };
}
