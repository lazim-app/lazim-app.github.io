import { EXTRA_SERVICE_PROVIDERS } from './serviceCategories';

export const ROOMS = ['Salon', 'Mutfak', 'Banyo', 'Yatak Odası', 'Çocuk Odası', 'Balkon'];
export const STYLE_NAMES = ['İskandinav', 'Japandi', 'Modern', 'Bohem', 'Endüstriyel', 'Klasik'];
export const TRADES = [
  'Çilingir & Anahtarcı', 'Kombi & Klima Servisi', 'Elektrik', 'Su Tesisatı',
  'Ev & Ofis Temizliği', 'Evden Eve Nakliyat', 'Yapı Market & Malzeme',
  'Beyaz Eşya Tamiri', 'Oto Çekici & Yol Yardım', 'Koltuk & Halı Yıkama',
  'Boya & Badana', 'Parke', 'Fayans & Seramik', 'Alçıpan & Asma Tavan',
  'Marangoz & Mobilya', 'Mutfak & Banyo Dolabı', 'İç Mimar', 'Özel Ders & Eğitim',
];

export const ILLER = [
  'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Aksaray', 'Amasya', 'Ankara', 'Antalya', 'Ardahan', 'Artvin',
  'Aydın', 'Balıkesir', 'Bartın', 'Batman', 'Bayburt', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur',
  'Bursa', 'Çanakkale', 'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Düzce', 'Edirne', 'Elazığ', 'Erzincan',
  'Erzurum', 'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkâri', 'Hatay', 'Iğdır', 'Isparta', 'İstanbul',
  'İzmir', 'Kahramanmaraş', 'Karabük', 'Karaman', 'Kars', 'Kastamonu', 'Kayseri', 'Kırıkkale', 'Kırklareli', 'Kırşehir',
  'Kilis', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Mardin', 'Mersin', 'Muğla', 'Muş',
  'Nevşehir', 'Niğde', 'Ordu', 'Osmaniye', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop', 'Sivas',
  'Şanlıurfa', 'Şırnak', 'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Uşak', 'Van', 'Yalova', 'Yozgat', 'Zonguldak',
];

export function tradeToCategory(trade = '') {
  if (/çilingir|anahtar/i.test(trade)) return 'Acil Çilingir & Kapı Açma';
  if (/kombi|klima/i.test(trade)) return 'Kombi & Klima Servisi';
  if (/beyaz eşya/i.test(trade)) return 'Beyaz Eşya Tamiri';
  if (/çekici|yol yardım/i.test(trade)) return 'Oto Çekici & Yol Yardım';
  if (/temizlik/i.test(trade)) return 'Ev & Ofis Temizliği';
  if (/nakliyat/i.test(trade)) return 'Evden Eve Nakliyat';
  if (/yıkama/i.test(trade)) return 'Koltuk & Halı Yıkama';
  if (/market|nalbur/i.test(trade)) return 'Yapı Market & Usta Malzeme';
  if (/ders|eğitim/i.test(trade)) return 'Özel Ders & Yabancı Dil';
  if (/elektrik/i.test(trade)) return 'Elektrik Arıza & Sigorta';
  if (/tesisat/i.test(trade)) return 'Su Kaçağı & Tesisat Tamiri';
  if (/boya|alçı/i.test(trade)) return 'Boya & Alçı (RAL)';
  if (/parke/i.test(trade)) return 'Parke & Zemin';
  if (/mutfak/i.test(trade)) return 'Mutfak Yenileme';
  if (/fayans/i.test(trade)) return 'Banyo Tadilatı';
  if (/marangoz/i.test(trade)) return 'Marangoz & Özel Mobilya';
  if (/mimar/i.test(trade)) return 'İç Mimari Proje & CAD';
  return 'Komple Oda Tadilatı';
}

const PHOTOS = {
  i1: '1747336754900-1b9edb05b002', i2: '1640109478916-f445f8f19b11', i3: '1777896116711-837c58809f9c', i4: '1584622650111-993a426fbf0a',
  i5: '1758224311998-0618d21b3e5d', i6: '1773069459487-3d2d7bb4532e', i7: '1721395288477-b546804ce392', i8: '1505693416388-ac5ce068fe85',
  i9: '1787755336845-45d78fe7d580', i10: '1630840450974-7c7ddad8bdfe', i11: '1631679706909-1844bbd07221', i12: '1716078410207-20e223587181',
  i13: '1722247480352-07274f161518', i14: '1725781746476-c72c5931511a', i15: '1782365413737-afddac42efa4', i16: '1783990349147-906f62b882c1',
};
const ROOM_PHOTOS = {
  'Salon': '1605774337664-7a846e9cdf17', 'Mutfak': '1652918320907-f9ec8623ab30', 'Banyo': '1781344334947-60c704bafd51',
  'Yatak Odası': '1699869653495-fe26f4c70b3e', 'Çocuk Odası': '1505692795793-20f543407193', 'Balkon': '1486484290742-0ce4eb743a34',
};

export const ideaPhoto = (idea, w = 640) => {
  const id = PHOTOS[idea?.id] || ROOM_PHOTOS[idea?.room] || ROOM_PHOTOS['Salon'];
  return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;
};

export const IDEAS = [
  { id: 'i1', title: 'Işıkla dolu İskandinav salon', room: 'Salon', style: 'İskandinav', wall: 'RAL 9001 · Krem Beyaz', floor: 'Meşe parke', desc: 'Açık tonlu meşe zemin ve kırık beyaz duvarlar küçük bir salonu bile ferah gösterir.', tips: ['Kalın perde yerine tül kullanın, gün ışığı içeri dolsun.', 'Kanepeyi duvardan 10 cm ayırın; oda daha geniş görünür.'] },
  { id: 'i2', title: 'Adaçayı yeşili Japandi yatak odası', room: 'Yatak Odası', style: 'Japandi', wall: 'RAL 6021 · Soluk Yeşil', floor: 'Meşe parke', desc: 'Alçak yatak, doğal keten ve adaçayı duvar: uyku için sakin, dağınıklıktan uzak bir oda.', tips: ['Yatak başlığını duvara yakın bir tonda seçin.', 'Sıcak beyaz (2700K) ampuller kullanın.'] },
  { id: 'i3', title: 'Gece mavisi modern mutfak', room: 'Mutfak', style: 'Modern', wall: 'RAL 5003 · Safir Mavisi', floor: 'Mermer', desc: 'Koyu duvar ile açık dolapların kontrastı mutfağı şık gösterir; mermer zemin ışığı yansıtır.', tips: ['Koyu duvarlarda silinebilir mat boya seçin.', 'Ada üstü sarkıtları tezgâhtan 75–85 cm yukarı asın.'] },
  { id: 'i4', title: 'Terrazzo zeminli ferah banyo', room: 'Banyo', style: 'Modern', wall: 'RAL 9010 · Saf Beyaz', floor: 'Terrazzo', desc: 'Terrazzo zemin banyoya karakter verir; beyaz duvar ve cam duşakabin alanı büyütür.', tips: ['Duş bölümünde kaymaz yüzey tercih edin.', 'Asma lavabo dolabı zemini açık bırakır.'] },
  { id: 'i5', title: 'Bohem balkon köşesi', room: 'Balkon', style: 'Bohem', wall: 'RAL 8004 · Bakır Kahve', floor: 'Ahşap deck', desc: 'Ahşap deck, bol yeşillik ve ip ışıklarla balkon evin en sevilen köşesine dönüşür.', tips: ['Deck karolar mevcut zemine söküm olmadan döşenebilir.', 'Güneşe dayanıklı dış mekân kumaşları seçin.'] },
  { id: 'i6', title: 'Endüstriyel loft salon', room: 'Salon', style: 'Endüstriyel', wall: 'RAL 7016 · Antrasit Gri', floor: 'Cilalı beton', desc: 'Tuğla doku, deri kanepe ve siyah metal detaylar: şehirli ve iddialı bir salon.', tips: ['Koyu rengi tek bir vurgu duvarıyla sınırlı tutun.', 'Konik metal sarkıtlar havayı tamamlar.'] },
  { id: 'i7', title: 'Pudra tonlarında çocuk odası', room: 'Çocuk Odası', style: 'İskandinav', wall: 'RAL 3015 · Açık Pembe', floor: 'Meşe parke', desc: 'Ulaşılabilir raflar ve yumuşak pudra duvar; çocukla birlikte büyüyebilen bir oda.', tips: ['Yıkanabilir su bazlı boya tercih edin.', 'Dolap ve rafları mutlaka duvara sabitleyin.'] },
  { id: 'i8', title: 'Klasik dokunuşlu yatak odası', room: 'Yatak Odası', style: 'Klasik', wall: 'RAL 1013 · İnci Beyazı', floor: 'Ceviz parke', desc: 'Kapitone başlık, altın detaylar ve ceviz zemin: otel konforunda bir yatak odası.', tips: ['Perdeyi tavandan sarkıtın, tavan yüksek görünür.', 'Başlık arkasına dolaylı aydınlatma ekleyin.'] },
  { id: 'i9', title: 'Zeytin yeşili sıcak mutfak', room: 'Mutfak', style: 'Bohem', wall: 'RAL 6003 · Zeytin Yeşili', floor: 'Terrazzo', desc: 'Zeytin yeşili duvar, ahşap tezgâh ve hasır sarkıtlarla Akdeniz esintili bir mutfak.', tips: ['Ahşap tezgâhı yılda bir kez doğal yağ ile koruyun.', 'Açık raflarda cam kavanoz düzeni kullanın.'] },
  { id: 'i10', title: 'Okyanus esintili banyo', room: 'Banyo', style: 'İskandinav', wall: 'RAL 5024 · Pastel Mavi', floor: 'Beyaz fayans', desc: 'Deniz mavisi duvar ve beyaz fayans: küçük banyolar için ferah ve temiz bir kombinasyon.', tips: ['Derz rengini fayansla uyumlu seçin.', 'Yuvarlak ayna sert çizgileri yumuşatır.'] },
  { id: 'i11', title: 'Kil tonlarında bohem salon', room: 'Salon', style: 'Bohem', wall: 'RAL 2001 · Kızıl Turuncu', floor: 'Ceviz parke', desc: 'Toprak tonları, desenli kilim ve bol bitki: sıcak ve samimi bir oturma odası.', tips: ['Desenli kilimi düz renk kanepeyle dengeleyin.', 'Bitkileri farklı yüksekliklerde gruplayın.'] },
  { id: 'i12', title: 'Sade Japandi salon', room: 'Salon', style: 'Japandi', wall: 'RAL 1015 · Açık Fildişi', floor: 'Meşe parke', desc: 'Az ama iyi seçilmiş mobilya, alçak oturma ve doğal dokular: huzurlu bir salon.', tips: ['Görünen eşyayı azaltın, kapaklı depolama kullanın.', 'Kâğıt abajur yumuşak bir ışık verir.'] },
];

export const USTALAR = [
  { id: 'u1', name: 'Ramazan Kılıç', trade: 'Boya & Badana', city: 'İzmir', district: 'Bornova', rating: 4.9, reviews: 128, years: 18, jobs: 410, response: '~1 saat', verified: true, available: true, price: 'm² başına 180–260 ₺', bio: 'Saten, mat ve 213 RAL renk kartelasıyla dekoratif boya uygulamaları. Eşya koruma ve iş sonu temizlik fiyata dahil.', photos: ['i1', 'i11', 'i12'] },
  { id: 'u6', name: 'Ayşe Korkmaz', trade: 'İç Mimar', city: 'İstanbul', district: 'Beşiktaş', rating: 5.0, reviews: 43, years: 11, jobs: 120, response: '~1 saat', verified: true, available: true, price: 'Oda başına 15.000 ₺\'den', bio: 'Küçük evlerde akıllı yerleşim, CAD röleve ve depolama çözümleri. 3B görselleştirme dahil.', photos: ['i12', 'i2', 'i3'] },
  { id: 'u5', name: 'Serkan Yılmaz', trade: 'Fayans & Seramik', city: 'İstanbul', district: 'Ataşehir', rating: 4.9, reviews: 152, years: 20, jobs: 520, response: '~3 saat', verified: true, available: false, price: 'm² başına 600–1.100 ₺', bio: 'Büyük ebat porselen, mozaik ve terrazzo uygulamaları. Lazer teraziyle sıfır hata derz.', photos: ['i4', 'i10', 'i3'] },
  { id: 'u4', name: 'Murat Özdemir', trade: 'Su Tesisatı', city: 'İstanbul', district: 'Kadıköy', rating: 4.6, reviews: 77, years: 15, jobs: 300, response: '~1 saat', verified: true, available: true, price: 'Saatlik 900 ₺', bio: 'Banyo ve mutfak tesisatı yenileme, termal kaçak tespiti, gömme rezervuar ve ankastre montaj.', photos: ['i4', 'i10', 'i9'] },
  { id: 'u10', name: 'Selim Kaya', trade: 'Boya & Badana', city: 'İstanbul', district: 'Üsküdar', rating: 4.7, reviews: 55, years: 10, jobs: 190, response: '~2 saat', verified: true, available: true, price: 'm² başına 170–240 ₺', bio: 'Daire boyama, alçı tamiri ve RAL renk uygulaması. Hafta sonu teslim çalışabiliyorum.', photos: ['i6', 'i8', 'i1'] },
  { id: 'u7', name: 'Kemal Arslan', trade: 'Marangoz & Mobilya', city: 'Ankara', district: 'Çankaya', rating: 4.8, reviews: 88, years: 25, jobs: 610, response: '~2 saat', verified: true, available: true, price: 'Projeye göre', bio: 'Ölçüye özel gardırop, kitaplık ve TV ünitesi. Masif ceviz/meşe ve ipek mat lake.', photos: ['i8', 'i2', 'i11'] },
  { id: 'u8', name: 'Bülent Çelik', trade: 'Alçıpan & Asma Tavan', city: 'Ankara', district: 'Yenimahalle', rating: 4.6, reviews: 39, years: 12, jobs: 180, response: '~4 saat', verified: true, available: true, price: 'm² başına 700–1.000 ₺', bio: 'Gizli LED ışıklı asma tavan, ses yalıtımlı bölme duvar ve TV niş uygulamaları.', photos: ['i6', 'i1', 'i3'] },
  { id: 'u12', name: 'Orhan Polat', trade: 'Elektrik', city: 'Ankara', district: 'Etimesgut', rating: 4.7, reviews: 48, years: 16, jobs: 240, response: '~1 saat', verified: true, available: false, price: 'Keşif 500 ₺', bio: 'Sigorta panosu yenileme, topraklama, ray spot ve akıllı aydınlatma tasarımı.', photos: ['i3', 'i6', 'i5'] },
  { id: 'u2', name: 'Hüseyin Aksoy', trade: 'Parke', city: 'İzmir', district: 'Karşıyaka', rating: 4.8, reviews: 94, years: 22, jobs: 350, response: '~2 saat', verified: true, available: true, price: 'm² başına 450–900 ₺', bio: 'Laminat, lamine ve balıksırtı masif parke döşeme; tozsuz sistre ve cila.', photos: ['i1', 'i7', 'i12'] },
  { id: 'u3', name: 'Emre Şahin', trade: 'Elektrik', city: 'İzmir', district: 'Buca', rating: 4.7, reviews: 61, years: 9, jobs: 220, response: '~30 dk', verified: true, available: true, price: 'Keşif ücretsiz', bio: 'Komple ev elektriği yenileme, spot ve gizli LED aydınlatma, akıllı ev sistemleri.', photos: ['i5', 'i6', 'i1'] },
  { id: 'u9', name: 'Gökhan Demir', trade: 'Mutfak & Banyo Dolabı', city: 'İzmir', district: 'Bayraklı', rating: 4.8, reviews: 70, years: 14, jobs: 260, response: '~1 saat', verified: true, available: true, price: 'Metretül 9.000 ₺\'den', bio: 'Akrilik, lake ve membran kapak seçenekleri; Çimstone ve kuvars tezgâh.', photos: ['i3', 'i9', 'i4'] },
  { id: 'u11', name: 'Deniz Erdem', trade: 'İç Mimar', city: 'İzmir', district: 'Konak', rating: 4.9, reviews: 31, years: 8, jobs: 75, response: '~3 saat', verified: true, available: true, price: 'Danışmanlık 3.500 ₺', bio: 'Japandi ve modern iç mekânlar; CAD planlama, malzeme seçimi ve şantiye takibi.', photos: ['i2', 'i12', 'i9'] },
  { id: 'u13', name: 'Fatih Koç', trade: 'Parke', city: 'Bursa', district: 'Nilüfer', rating: 4.8, reviews: 66, years: 17, jobs: 290, response: '~1 saat', verified: true, available: true, price: 'm² başına 420–850 ₺', bio: 'Balıksırtı ve Fransız desen parke; mevcut parkeyi söküm yapmadan yenileme.', photos: ['i8', 'i1', 'i7'] },
  { id: 'u14', name: 'Zeynep Aydın', trade: 'İç Mimar', city: 'Antalya', district: 'Konyaaltı', rating: 4.9, reviews: 37, years: 9, jobs: 90, response: '~3 saat', verified: true, available: true, price: 'Oda başına 12.000 ₺\'den', bio: 'Yazlık ve villa iç mekânları; doğal malzeme, keten ve rattan ağırlıklı tasarım.', photos: ['i5', 'i9', 'i11'] },
  { id: 'u15', name: 'Hakan Yıldız', trade: 'Fayans & Seramik', city: 'Kocaeli', district: 'İzmit', rating: 4.7, reviews: 58, years: 19, jobs: 330, response: '~2 saat', verified: true, available: true, price: 'm² başına 550–950 ₺', bio: 'Banyo komple yenileme; su yalıtımı, eğim ve gömme rezervuar dahil anahtar teslim.', photos: ['i4', 'i10', 'i3'] },
  { id: 'u16', name: 'Ali Rıza Tekin', trade: 'Marangoz & Mobilya', city: 'Eskişehir', district: 'Tepebaşı', rating: 4.8, reviews: 44, years: 28, jobs: 480, response: '~4 saat', verified: true, available: true, price: 'Projeye göre', bio: 'Masif ceviz ve meşeden ölçüye mobilya; L koltuk iskeleti ve döşeme yenileme.', photos: ['i11', 'i8', 'i1'] },
  { id: 'u17', name: 'Mustafa Er', trade: 'Su Tesisatı', city: 'Adana', district: 'Çukurova', rating: 4.6, reviews: 51, years: 13, jobs: 260, response: '~45 dk', verified: true, available: true, price: 'Saatlik 750 ₺', bio: 'Petek, kombi ve yerden ısıtma tesisatı; termal kamerayla kaçak tespiti.', photos: ['i4', 'i9', 'i10'] },
  { id: 'u18', name: 'Osman Acar', trade: 'Boya & Badana', city: 'Konya', district: 'Selçuklu', rating: 4.7, reviews: 62, years: 21, jobs: 400, response: '~2 saat', verified: true, available: true, price: 'm² başına 150–220 ₺', bio: 'İç cephe boya, saten alçı ve dekoratif sıva; mobilya koruma fiyata dahil.', photos: ['i1', 'i7', 'i8'] },
  { id: 'u19', name: 'Cem Karadeniz', trade: 'Alçıpan & Asma Tavan', city: 'Trabzon', district: 'Ortahisar', rating: 4.6, reviews: 29, years: 11, jobs: 150, response: '~3 saat', verified: true, available: true, price: 'm² başına 650–950 ₺', bio: 'Gizli LED bantlı asma tavan, TV duvarı ve nişli bölme sistemleri.', photos: ['i6', 'i1', 'i12'] },
  { id: 'u20', name: 'Ebru Şen', trade: 'Mutfak & Banyo Dolabı', city: 'Gaziantep', district: 'Şehitkamil', rating: 4.8, reviews: 40, years: 12, jobs: 210, response: '~1 saat', verified: true, available: true, price: 'Metretül 8.500 ₺\'den', bio: 'Kulpsuz lake mutfak, ada tezgâh ve ankastre yerleşimi; 3B çizimle teklif.', photos: ['i3', 'i9', 'i4'] },
  { id: 'u21', name: 'Barış Güneş', trade: 'Elektrik', city: 'Mersin', district: 'Yenişehir', rating: 4.7, reviews: 35, years: 10, jobs: 170, response: '~30 dk', verified: true, available: true, price: 'Keşif ücretsiz', bio: 'Akıllı anahtar, ray spot ve aydınlatma senaryoları; eski binalarda tesisat yenileme.', photos: ['i5', 'i6', 'i3'] },
  { id: 'u22', name: 'Tuncay Bozkurt', trade: 'Fayans & Seramik', city: 'Muğla', district: 'Bodrum', rating: 4.9, reviews: 47, years: 16, jobs: 240, response: '~3 saat', verified: true, available: true, price: 'm² başına 700–1.300 ₺', bio: 'Doğal taş, traverten ve el yapımı karo; teras ve banyo uygulamaları.', photos: ['i10', 'i4', 'i5'] },
  ...EXTRA_SERVICE_PROVIDERS.map(s => ({ ...s, name: s.name.trim() })),
];

export const SAMPLE_REVIEWS = [
  { name: 'Zeynep K.', rating: 5, text: 'Söz verdiği gün geldi, CAD planındaki ölçülere birebir uydu ve tertemiz teslim etti.' },
  { name: 'Burak T.', rating: 5, text: 'RAL renk kodunu tam tutturdu, eşyalarımızı özenle korudu. Gönül rahatlığıyla tavsiye ederim.' },
  { name: 'Elif A.', rating: 5, text: 'Malzeme konusunda doğru yönlendirdi, gereksiz masraf çıkarmadı ve zamanında bitirdi.' },
];

const AV_COLORS = ['#F2542D', '#0E9F8E', '#3B4CCA', '#E0900E', '#9B4DCA', '#1F7D5E', '#D6336C', '#2F7BF5'];
export const avColor = (s = 'U') => AV_COLORS[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % AV_COLORS.length];
export const initials = (n = 'U') => String(n).split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toLocaleUpperCase('tr-TR');
