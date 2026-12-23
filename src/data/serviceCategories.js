import { scheduleCloudPush } from '../lib/cloudSync';

export const ON_DUTY_KEY = 'lazim_on_duty_providers_v1';

export const SERVICE_VERTICALS = [
  {
    id: 'mimari',
    label: 'Mimari & Tadilat',
    shortLabel: 'Mimari & Tadilat',
    mode: 'cad',
    emoji: '🏛️',
    accent: '#F2542D',
    badge: '3B/CAD & RAL Destekli',
    defaultBudget: [30000, 75000],
    categories: [
      'Komple Oda Tadilatı',
      'Boya & Alçı (RAL)',
      'Mutfak Yenileme',
      'Banyo Tadilatı',
      'Parke & Zemin',
      'İç Mimari Proje & CAD',
      'Alçıpan & Asma Tavan',
      'Marangoz & Özel Mobilya',
    ],
  },
  {
    id: 'acil',
    label: '7/24 Acil Çilingir & Tamir',
    shortLabel: '7/24 Acil Servis',
    mode: 'urgent',
    emoji: '⚡',
    accent: '#DC2626',
    badge: '15–30 Dk Hızlı Müdahale',
    defaultBudget: [750, 2500],
    categories: [
      'Acil Çilingir & Kapı Açma',
      'Su Kaçağı & Tesisat Tamiri',
      'Elektrik Arıza & Sigorta',
      'Kombi & Klima Servisi',
      'Beyaz Eşya Tamiri',
      'Camcı & Panjur Tamiri',
      'Oto Çekici & Yol Yardım',
    ],
  },
  {
    id: 'yasam',
    label: 'Temizlik, Nakliyat & Ev',
    shortLabel: 'Temizlik & Nakliyat',
    mode: 'home_service',
    emoji: '🚚',
    accent: '#0284C7',
    badge: 'Sigortalı & Planlı Hizmet',
    defaultBudget: [2000, 12000],
    categories: [
      'Ev & Ofis Temizliği',
      'Evden Eve Nakliyat',
      'Koltuk & Halı Yıkama',
      'Böcek & Haşere İlaçlama',
      'Mobilya & Avize Montaj',
      'Bahçe & Peyzaj Bakımı',
      'Yapı Market & Usta Malzeme',
    ],
  },
  {
    id: 'profesyonel',
    label: 'Özel Ders, Etkinlik & Uzman',
    shortLabel: 'Özel Ders & Uzman',
    mode: 'service',
    emoji: '🎓',
    accent: '#7C3AED',
    badge: 'Doğrulanmış Uzmanlar',
    defaultBudget: [1500, 8000],
    categories: [
      'Özel Ders & Yabancı Dil',
      'Fotoğraf & Video Çekimi',
      'Organizasyon & İkram',
      'Evcil Hayvan Bakımı',
      'Grafik, Web & Dijital Hizmet',
    ],
  },
];

export const ALL_CATEGORIES = SERVICE_VERTICALS.flatMap(v => v.categories);

export const QUICK_NEED_CARDS = [
  { id: 'qn-cilingir', title: 'Acil Çilingir', sub: '15–25 dk kapında · 7/24', emoji: '🔑', vertical: 'acil', category: 'Acil Çilingir & Kapı Açma', urgent: true, color: '#DC2626' },
  { id: 'qn-3b', title: '3B Oda & Tadilat', sub: 'CAD çizim + 213 RAL kodu', emoji: '🏛️', vertical: 'mimari', category: 'Komple Oda Tadilatı', goStudio: false, color: '#F2542D' },
  { id: 'qn-tesisat', title: 'Tesisat & Elektrik', sub: 'Kaçak, sigorta, arıza', emoji: '🔧', vertical: 'acil', category: 'Su Kaçağı & Tesisat Tamiri', urgent: true, color: '#EA580C' },
  { id: 'qn-kombi', title: 'Kombi & Klima', sub: 'Bakım, petek & arıza', emoji: '🔥', vertical: 'acil', category: 'Kombi & Klima Servisi', urgent: false, color: '#D97706' },
  { id: 'qn-temizlik', title: 'Ev & Ofis Temizliği', sub: 'Günlük & inşaat sonrası', emoji: '🧹', vertical: 'yasam', category: 'Ev & Ofis Temizliği', urgent: false, color: '#0284C7' },
  { id: 'qn-nakliyat', title: 'Evden Eve Nakliyat', sub: 'Asansörlü & sigortalı', emoji: '🚚', vertical: 'yasam', category: 'Evden Eve Nakliyat', urgent: false, color: '#2563EB' },
  { id: 'qn-montaj', title: 'Montaj & Nalbur', sub: 'Dolap, avize, malzeme', emoji: '🛠️', vertical: 'yasam', category: 'Mobilya & Avize Montaj', urgent: false, color: '#059669' },
  { id: 'qn-uzman', title: 'Özel Ders & Çekim', sub: 'Eğitim, fotoğraf, etkinlik', emoji: '🎓', vertical: 'profesyonel', category: 'Özel Ders & Yabancı Dil', urgent: false, color: '#7C3AED' },
];

export const EXTRA_SERVICE_PROVIDERS = [
  { id: 's1', name: 'Kadir Çetin (7/24 Çilingir)', trade: 'Çilingir & Anahtarcı', vertical: 'acil', onDuty: true, city: 'İstanbul', district: 'Kadıköy', rating: 4.95, reviews: 214, years: 16, jobs: 1420, response: '~15 dk', verified: true, available: true, price: 'Servis 750–1.400 ₺', bio: 'Hasarsız çelik kapı açma, tuzaklı barel/göbek değişimi, oto çilingir ve akıllı kilit montajı. Yetki belgeli nöbetçi servis.', coverLabel: '7/24 YETKİLİ ÇİLİNGİR · 15 DK', coverGrad: 'linear-gradient(135deg,#7F1D1D,#DC2626)' },
  { id: 's2', name: 'Volkan Demirtaş', trade: 'Çilingir & Anahtarcı', vertical: 'acil', onDuty: true, city: 'Ankara', district: 'Çankaya', rating: 4.9, reviews: 163, years: 14, jobs: 980, response: '~20 dk', verified: true, available: true, price: 'Servis 700–1.300 ₺', bio: 'Gece-gündüz nöbetçi çilingir, mul-t-lock ve kale kilit göbek değişimi, kasa ve oto kilit açma.', coverLabel: 'NÖBETÇİ ACİL ÇİLİNGİR · 20 DK', coverGrad: 'linear-gradient(135deg,#991B1B,#EA580C)' },
  { id: 's3', name: 'Erhan Yıldırım Teknik', trade: 'Kombi & Klima Servisi', vertical: 'acil', onDuty: true, city: 'İstanbul', district: 'Ümraniye', rating: 4.88, reviews: 189, years: 13, jobs: 870, response: '~25 dk', verified: true, available: true, price: 'Bakım & Servis 900 ₺', bio: 'Tüm marka kombi kart/ateşleme arızası, ilaçlı petek temizliği, klima gaz dolumu ve montaj. 1 yıl parça garantili.', coverLabel: 'KOMBİ & KLİMA ACİL SERVİS', coverGrad: 'linear-gradient(135deg,#9A3412,#F59E0B)' },
  { id: 's4', name: 'Marmara Jet Nakliyat', trade: 'Evden Eve Nakliyat', vertical: 'yasam', onDuty: false, city: 'İstanbul', district: 'Ataşehir', rating: 4.92, reviews: 146, years: 15, jobs: 640, response: '~30 dk', verified: true, available: true, price: '12.500 ₺\'den (Sigortalı)', bio: 'Dış cephe asansörlü, balonlu patpat ambalajlı, marangoz söküm-kurulum dahil sigortalı şehir içi & şehirler arası nakliyat.', coverLabel: 'ASANSÖRLÜ & SİGORTALI NAKLİYAT', coverGrad: 'linear-gradient(135deg,#1E3A8A,#2563EB)' },
  { id: 's5', name: 'Pırıl Ev & Ofis Temizlik', trade: 'Ev & Ofis Temizliği', vertical: 'yasam', onDuty: false, city: 'İzmir', district: 'Karşıyaka', rating: 4.91, reviews: 205, years: 8, jobs: 1120, response: '~20 dk', verified: true, available: true, price: 'Günlük 2.200–3.800 ₺', bio: 'Eşyalı ev, ofis ve inşaat/tadilat sonrası detaylı buharlı temizlik. SGK\'lı ve referanslı sabit ekip.', coverLabel: 'DETAYLI EV & İNŞAAT SONRASI TEMİZLİK', coverGrad: 'linear-gradient(135deg,#0C4A6E,#0284C7)' },
  { id: 's6', name: 'Uğur Yol Yardım & Çekici', trade: 'Oto Çekici & Yol Yardım', vertical: 'acil', onDuty: true, city: 'Bursa', district: 'Nilüfer', rating: 4.94, reviews: 118, years: 11, jobs: 930, response: '~20 dk', verified: true, available: true, price: 'Şehir içi 1.500 ₺\'den', bio: '7/24 kayar kasalı oto kurtarıcı, akü takviye ve yerinde lastik değişimi. Konuma en yakın araç yönlendirilir.', coverLabel: '7/24 OTO ÇEKİCİ & AKÜ TAKVİYE', coverGrad: 'linear-gradient(135deg,#111827,#4B5563)' },
  { id: 's7', name: 'Anadolu Beyaz Eşya Servisi', trade: 'Beyaz Eşya Tamiri', vertical: 'acil', onDuty: true, city: 'Ankara', district: 'Yenimahalle', rating: 4.85, reviews: 132, years: 17, jobs: 790, response: '~30 dk', verified: true, available: true, price: 'Arıza tespit + onarım 850 ₺', bio: 'Buzdolabı, çamaşır ve bulaşık makinesi yerinde arıza onarımı, motor ve kart değişimi.', coverLabel: 'GARANTİLİ BEYAZ EŞYA TAMİRİ', coverGrad: 'linear-gradient(135deg,#064E3B,#10B981)' },
  { id: 's8', name: 'Bereket Yapı Market & Nalbur', trade: 'Yapı Market & Malzeme', vertical: 'yasam', onDuty: true, city: 'İstanbul', district: 'Beşiktaş', rating: 4.89, reviews: 97, years: 20, jobs: 1650, response: '~25 dk', verified: true, available: true, price: 'Aynı gün adrese teslim', bio: 'RAL kodlu bilgisayarlı boya hazırlama, elektrik-tesisat malzemesi, kilit, batarya ve el aletleri — kurye veya usta montajlı teslimat.', coverLabel: 'YAPI MARKET & AYNI GÜN TESLİMAT', coverGrad: 'linear-gradient(135deg,#14532D,#16A34A)' },
  { id: 's9', name: 'BuharPro Koltuk & Halı Yıkama', trade: 'Koltuk & Halı Yıkama', vertical: 'yasam', onDuty: false, city: 'Antalya', district: 'Muratpaşa', rating: 4.87, reviews: 84, years: 7, jobs: 510, response: '~45 dk', verified: true, available: true, price: 'Takım 1.400–2.200 ₺', bio: 'Yerinde endüstriyel vakumlu ve antibakteriyel buharlı koltuk, yatak ve halı yıkama.', coverLabel: 'BUHARLI KOLTUK & YATAK YIKAMA', coverGrad: 'linear-gradient(135deg,#0F766E,#14B8A6)' },
  { id: 's10', name: ' Ceren Yılmaz (Matematik & LGS/YKS)', trade: 'Özel Ders & Eğitim', vertical: 'profesyonel', onDuty: false, city: 'İstanbul', district: 'Bakırköy', rating: 4.98, reviews: 74, years: 9, jobs: 310, response: '~1 saat', verified: true, available: true, price: 'Ders saati 950–1.400 ₺', bio: 'Boğaziçi mezunu öğretmenden birebir yüz yüze veya online Matematik ve yeni nesil soru koçluğu.', coverLabel: 'BİREBİR & ONLINE ÖZEL DERS', coverGrad: 'linear-gradient(135deg,#4C1D95,#7C3AED)' },
];

export function getVerticalForCategory(category = '') {
  const found = SERVICE_VERTICALS.find(v => v.categories.includes(category));
  if (found) return found;
  if (/çilingir|arıza|kaçak|kombi|klima|beyaz eşya|çekici|camcı/i.test(category)) return SERVICE_VERTICALS[1];
  if (/temizlik|nakliyat|yıkama|ilaçlama|montaj|market|bahçe/i.test(category)) return SERVICE_VERTICALS[2];
  if (/ders|fotoğraf|organizasyon|bakım|dijital/i.test(category)) return SERVICE_VERTICALS[3];
  return SERVICE_VERTICALS[0];
}

export function getVerticalForTrade(trade = '') {
  if (/çilingir|kombi|klima|beyaz eşya|çekici|elektrik|tesisat/i.test(trade)) return 'acil';
  if (/temizlik|nakliyat|yıkama|ilaçlama|market|nalbur/i.test(trade)) return 'yasam';
  if (/ders|eğitim|fotoğraf|organizasyon/i.test(trade)) return 'profesyonel';
  return 'mimari';
}

export function readOnDutyMap() {
  try {
    const raw = localStorage.getItem(ON_DUTY_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function setProviderOnDuty(providerId, isOnDuty) {
  if (!providerId) return {};
  const map = readOnDutyMap();
  map[providerId] = !!isOnDuty;
  try {
    localStorage.setItem(ON_DUTY_KEY, JSON.stringify(map));
    scheduleCloudPush(200);
    window.dispatchEvent(new CustomEvent('lazim-cloud-sync', { detail: { local: true } }));
  } catch {}
  return map;
}
