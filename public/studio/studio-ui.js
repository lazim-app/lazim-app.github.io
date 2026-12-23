/* =========================================================
   Sıfır Hata Kalkanı (Global Error Boundary)
   ========================================================= */
(function setupCrashShield() {
  const recoverUI = () => {
    try {
      if (document.body.classList.contains('intro-on') && !document.getElementById('intro')) {
        document.body.classList.remove('intro-on');
      }
    } catch (_) {}
  };
  window.addEventListener('error', ev => {
    console.warn('[MOU Kalkan] Yakalanan çalışma zamanı hatası:', ev.error || ev.message);
    recoverUI();
  });
  window.addEventListener('unhandledrejection', ev => {
    console.warn('[MOU Kalkan] Yakalanan asenkron hata:', ev.reason);
    recoverUI();
  });
})();
/* =========================================================
   Yardımcılar
   ========================================================= */
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9);
const sum = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lower = s => String(s || '').toLocaleLowerCase('tr-TR');
const tl = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 });
const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
const fmtTL = n => tl.format(Math.round(n || 0));
const fmtN = n => nf.format(n || 0);
const fmtK = n => n >= 1e6 ? nf.format(n / 1e6) + ' Mn ₺' : nf.format(Math.round(n / 1000)) + ' B ₺';
function iso(d) { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
function addDays(n) { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); }
const fmtDate = s => new Date(s + 'T00:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
const fmtTime = t => { const d = new Date(t); const today = new Date().toDateString() === d.toDateString(); return today ? d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }); };
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function seeded(str) {
  let h = 2166136261 >>> 0;
  for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  if (!h) h = 1;
  return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return (h % 100000) / 100000; };
}
const initials = n => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toLocaleUpperCase('tr-TR');
const AV_COLORS = ['#F2542D', '#0E9F8E', '#3B4CCA', '#E0900E', '#9B4DCA', '#1F7D5E', '#D6336C', '#2F7BF5'];
const avColor = s => AV_COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % AV_COLORS.length];

/* =========================================================
   İkonlar
   ========================================================= */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.6 1.7-1.6H16a5 5 0 0 0 5-5C21 6.4 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7" r="1.2"/>',
  tool: '<path d="M14.7 6.3a4.2 4.2 0 0 0-5.6 5.3L3.5 17.2a1.8 1.8 0 0 0 2.6 2.6l5.6-5.6a4.2 4.2 0 0 0 5.3-5.6l-2.6 2.6-2.3-.5-.5-2.3z"/>',
  board: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 3.5h6v3H9zM9 12h6M9 16h4"/>',
  chat: '<path d="M20 15a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  pin: '<path d="M12 21s-7-6.1-7-11.2a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="10" r="2.4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.3-4.4"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h3.5"/>',
  roller: '<rect x="4" y="3" width="13" height="5" rx="1.5"/><path d="M17 5.5h2.5v5H11V14"/><rect x="9.5" y="14" width="3" height="7" rx="1"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  plank: '<path d="M3 7h18M3 12h18M3 17h18M9 7v5M15 12v5M6 17v4M18 3v4"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M16 15h2"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0"/>',
};
const I = (n, s = 20, sw = 1.8) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`;
const STAR = (s = 14) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg>`;
/* Lazım logosu (eski moU vektör çizgileri yalnızca geriye dönük uyum için duruyor) */
const LOGO_PATHS = `<g fill="none" stroke-width="36" stroke-linecap="butt" stroke-linejoin="round"><path d="M90 520V336A55 55 0 0 1 200 336V447M200 336A55 55 0 0 1 310 336V447"/><rect x="382" y="281" width="110" height="221" rx="55"/><path d="M564 336V447A55 55 0 0 0 674 447V263"/></g>`;
const MARK = `<img src="assets/lazim-mark.png" alt="Lazım" width="256" height="256" decoding="async" />`;

/* =========================================================
   Katalog: renkler, zeminler, stiller, odalar
   ========================================================= */
const WALL_PRESETS = { 'Kırık Beyaz': '#F6F1E7', 'Kum Beji': '#E8C9A0', 'Pudra': '#F3B6A6', 'Safran': '#F4B73A', 'Kil': '#DF7748', 'Adaçayı': '#92C08A', 'Zeytin': '#80903A', 'Zümrüt': '#1F7D5E', 'Okyanus': '#2A9DA6', 'Gece Mavisi': '#203A6E', 'Antrasit': '#3B3F47' };
const wallInfo = w => (window.MOU_RAL ? window.MOU_RAL.resolve(w, WALL_PRESETS) : { hex: WALL_PRESETS[w] || '#F6F1E7', ral: null, name: w || 'Kırık Beyaz', label: w || 'Kırık Beyaz' });
const WALLS = new Proxy({ ...WALL_PRESETS }, {
  get(target, prop) {
    if (typeof prop === 'symbol' || prop in Object.prototype) return Reflect.get(target, prop);
    if (Object.prototype.hasOwnProperty.call(target, prop)) return target[prop];
    if (typeof prop === 'string') return wallInfo(prop).hex || '#F6F1E7';
    return '#F6F1E7';
  }
});
const FLOORS = {
  'Meşe parke': { c: '#D9A66B', t: 'plank', p: 1400 },
  'Ceviz parke': { c: '#7B4B29', t: 'plank', p: 1900 },
  'Beyaz fayans': { c: '#EEEBE5', t: 'tile', p: 1100 },
  'Mermer': { c: '#F1EEE9', t: 'marble', p: 2800 },
  'Terrazzo': { c: '#EEE5D8', t: 'terrazzo', p: 2200 },
  'Cilalı beton': { c: '#A9A6A2', t: 'plain', p: 1600 },
  'Ahşap deck': { c: '#A8744A', t: 'plank', p: 1500 },
};
const STYLES = {
  'İskandinav': { wood: '#E0B884', fabric: '#E1DDD6', fabric2: '#4E9BE0', accent: '#F6B82B', metal: '#2E2F33', legs: 'wood', round: 8, rug: 'stripe', plants: 2, pend: 'globe', frame: '#E0B884', cab: '#F6F3EE', counter: '#E0B884', head: '#CFC9BF', curtain: false, mult: 1, desc: 'Açık tonlar, sade çizgiler, doğal ahşap' },
  'Japandi': { wood: '#BC8C5C', fabric: '#DCCFB9', fabric2: '#5E8F57', accent: '#22211E', metal: '#22211E', legs: 'wood', round: 4, rug: 'plain', plants: 1, pend: 'paper', frame: '#22211E', cab: '#BC8C5C', counter: '#ECE6DC', head: '#BC8C5C', curtain: false, mult: 1.1, desc: 'Japon sadeliği ile İskandinav sıcaklığı' },
  'Modern': { wood: '#8E643F', fabric: '#5F6B7A', fabric2: '#F2542D', accent: '#F2542D', metal: '#16171A', legs: 'metal', round: 3, rug: 'plain', plants: 1, pend: 'dome', frame: '#16171A', cab: '#F4F2EE', counter: '#1E2024', head: '#46505D', curtain: false, mult: 1.15, desc: 'Net hatlar, kontrast, az ama öz' },
  'Bohem': { wood: '#C68A47', fabric: '#EFD7AE', fabric2: '#E4572B', accent: '#F4A72A', metal: '#7A5532', legs: 'wood', round: 12, rug: 'pattern', plants: 4, pend: 'rattan', frame: '#C68A47', cab: '#F1E2C8', counter: '#C68A47', head: '#D39A57', curtain: true, mult: .9, desc: 'Doğal dokular, desen ve bol yeşil' },
  'Endüstriyel': { wood: '#6E4B30', fabric: '#94532C', fabric2: '#7F8B99', accent: '#F28A1E', metal: '#141414', legs: 'metal', round: 2, rug: 'plain', plants: 1, pend: 'cone', frame: '#141414', cab: '#33363B', counter: '#A3A09B', head: '#5E3F28', curtain: false, mult: 1.05, desc: 'Tuğla, metal ve deri; loft havası' },
  'Klasik': { wood: '#6A3F25', fabric: '#F0E4CF', fabric2: '#1E4D8F', accent: '#D1A43F', metal: '#D1A43F', legs: 'gold', round: 10, rug: 'pattern', plants: 1, pend: 'chandelier', frame: '#D1A43F', cab: '#F5EFE5', counter: '#F0EBE3', head: '#D3BE9C', curtain: true, mult: 1.35, desc: 'Kapitone, altın detay, zamansız şıklık' },
};
const ROOMS = ['Salon', 'Mutfak', 'Banyo', 'Yatak Odası', 'Çocuk Odası', 'Balkon'];
const ROOM_AREA = { 'Salon': 25, 'Mutfak': 12, 'Banyo': 6, 'Yatak Odası': 16, 'Çocuk Odası': 12, 'Balkon': 8 };
const ROOM_DEFAULT = {
  'Salon': { style: 'İskandinav', wall: 'Kırık Beyaz', floor: 'Meşe parke' },
  'Mutfak': { style: 'Modern', wall: 'Adaçayı', floor: 'Terrazzo' },
  'Banyo': { style: 'İskandinav', wall: 'Okyanus', floor: 'Beyaz fayans' },
  'Yatak Odası': { style: 'Japandi', wall: 'Kum Beji', floor: 'Meşe parke' },
  'Çocuk Odası': { style: 'İskandinav', wall: 'Pudra', floor: 'Meşe parke' },
  'Balkon': { style: 'Bohem', wall: 'Kil', floor: 'Ahşap deck' },
};
const FURN_BASE = { 'Salon': 65000, 'Mutfak': 150000, 'Banyo': 75000, 'Yatak Odası': 55000, 'Çocuk Odası': 42000, 'Balkon': 18000 };
const TRADES = ['Boya & Badana', 'Parke', 'Fayans & Seramik', 'Elektrik', 'Su Tesisatı', 'Alçıpan & Asma Tavan', 'Marangoz & Mobilya', 'Mutfak & Banyo Dolabı', 'İç Mimar'];
const RATE = {
  'Boya & Badana': A => A * 2.7 * 260, 'Parke': A => A * 1400, 'Fayans & Seramik': A => A * 1300, 'Elektrik': A => 9000 + A * 450,
  'Su Tesisatı': A => 16000 + A * 800, 'Alçıpan & Asma Tavan': A => A * 950, 'Marangoz & Mobilya': A => 30000 + A * 1200,
  'Mutfak & Banyo Dolabı': A => 60000 + A * 5500, 'İç Mimar': A => 15000 + A * 900,
};

function tradesFor(o) {
  const safeO = o || { room: 'Salon', floor: 'Meşe parke' };
  const ft = FLOORS[safeO.floor]?.t === 'plank' ? 'Parke' : 'Fayans & Seramik';
  const base = {
    'Salon': ['Boya & Badana', ft, 'Elektrik', 'Marangoz & Mobilya'], 'Mutfak': ['Mutfak & Banyo Dolabı', 'Su Tesisatı', 'Elektrik', ft],
    'Banyo': ['Fayans & Seramik', 'Su Tesisatı', 'Mutfak & Banyo Dolabı'], 'Yatak Odası': ['Boya & Badana', ft, 'Marangoz & Mobilya'],
    'Çocuk Odası': ['Boya & Badana', 'Marangoz & Mobilya', ft], 'Balkon': [ft, 'Elektrik'],
  }[safeO.room] || ['İç Mimar'];
  return [...new Set(base)];
}
function estimate(o, A) {
  const safeO = o || { room: 'Salon', style: 'İskandinav', floor: 'Meşe parke' };
  const area = Math.max(1, Number(A ?? ROOM_AREA[safeO.room]) || 16);
  const st = STYLES[safeO.style] || STYLES['İskandinav'];
  const fl = FLOORS[safeO.floor] || FLOORS['Meşe parke'];
  const furnBase = FURN_BASE[safeO.room] || 50000;
  const wallArea = safeO.room === 'Balkon' ? area * .8 : area * 2.7;
  const items = [
    ['Boya & duvar', wallArea * 260],
    ['Zemin', area * fl.p],
    [safeO.room === 'Mutfak' ? 'Dolap & tezgâh' : safeO.room === 'Banyo' ? 'Vitrifiye & dolap' : 'Mobilya & dekor', furnBase * st.mult],
    ['Elektrik & aydınlatma', 8000 + area * 320],
  ];
  if (safeO.room === 'Mutfak' || safeO.room === 'Banyo') items.push(['Tesisat', 18000 + area * 900]);
  const total = sum(items, i => i[1]);
  const w = Math.ceil(total / 70000);
  return { items, total, lo: Math.round(total * .85 / 1000) * 1000, hi: Math.round(total * 1.15 / 1000) * 1000, weeks: w <= 1 ? '1 hafta' : `${w - 1}–${w} hafta` };
}

/* =========================================================
   Fikirler & ustalar (örnek içerik)
   ========================================================= */
const IDEAS = [
  { id: 'i1', title: 'Işıkla dolu İskandinav salon', room: 'Salon', style: 'İskandinav', wall: 'Kırık Beyaz', floor: 'Meşe parke', desc: 'Açık tonlu meşe zemin ve kırık beyaz duvarlar küçük bir salonu bile ferah gösterir. Hardal ve buz mavisi vurgular odaya sıcaklık katar.', tips: ['Kalın perde yerine tül kullanın, gün ışığı içeri dolsun.', 'Kanepeyi duvardan 10 cm ayırın; oda daha geniş görünür.', 'Tek bir hardal renkli obje yeterli, fazlası yorar.'] },
  { id: 'i2', title: 'Adaçayı yeşili Japandi yatak odası', room: 'Yatak Odası', style: 'Japandi', wall: 'Adaçayı', floor: 'Meşe parke', desc: 'Alçak yatak, doğal keten ve adaçayı duvar: uyku için sakin, dağınıklıktan uzak bir oda.', tips: ['Yatak başlığını duvara yakın bir tonda seçin, oda sakinleşir.', 'Komodin üzerinde en fazla iki obje bulundurun.', 'Sıcak beyaz (2700K) ampuller kullanın.'] },
  { id: 'i3', title: 'Gece mavisi modern mutfak', room: 'Mutfak', style: 'Modern', wall: 'Gece Mavisi', floor: 'Mermer', desc: 'Koyu duvar ile açık dolapların kontrastı mutfağı şık gösterir. Mermer zemin ışığı yansıtarak dengeyi kurar.', tips: ['Koyu duvarlarda silinebilir mat boya seçin.', 'Ada üstü sarkıtları tezgâhtan 75–85 cm yukarı asın.', 'Kulpsuz dolaplar küçük mutfakta kalabalığı azaltır.'] },
  { id: 'i4', title: 'Terrazzo zeminli ferah banyo', room: 'Banyo', style: 'Modern', wall: 'Kırık Beyaz', floor: 'Terrazzo', desc: 'Terrazzo zemin banyoya karakter verir; beyaz duvar ve cam duşakabin alanı olduğundan büyük gösterir.', tips: ['Duş bölümünde kaymaz yüzey tercih edin.', 'Asma lavabo dolabı zemini açık bırakır, alan büyür.', 'Aspiratörü tavana yakın konumlandırın.'] },
  { id: 'i5', title: 'Bohem balkon köşesi', room: 'Balkon', style: 'Bohem', wall: 'Kil', floor: 'Ahşap deck', desc: 'Ahşap deck, bol yeşillik ve ip ışıklarla balkon evin en sevilen köşesine dönüşür.', tips: ['Deck karolar mevcut zemine söküm olmadan döşenebilir.', 'Rüzgâr alan balkonlarda saksıları sabitleyin.', 'Güneşe dayanıklı dış mekân kumaşları seçin.'] },
  { id: 'i6', title: 'Endüstriyel loft salon', room: 'Salon', style: 'Endüstriyel', wall: 'Antrasit', floor: 'Cilalı beton', desc: 'Tuğla doku, deri kanepe ve siyah metal detaylar: şehirli ve iddialı bir salon.', tips: ['Tuğla görünümlü kaplama gerçek tuğladan çok daha ekonomiktir.', 'Koyu rengi tek bir duvarla sınırlı tutun.', 'Konik metal sarkıtlar havayı tamamlar.'] },
  { id: 'i7', title: 'Pudra tonlarında çocuk odası', room: 'Çocuk Odası', style: 'İskandinav', wall: 'Pudra', floor: 'Meşe parke', desc: 'Ev şeklinde yatak, ulaşılabilir raflar ve yumuşak pudra duvar; çocukla birlikte büyüyebilen bir oda.', tips: ['Rafları çocuğun boyuna göre yerleştirin.', 'Yıkanabilir boya tercih edin.', 'Dolap ve rafları mutlaka duvara sabitleyin.'] },
  { id: 'i8', title: 'Klasik dokunuşlu yatak odası', room: 'Yatak Odası', style: 'Klasik', wall: 'Kum Beji', floor: 'Ceviz parke', desc: 'Kapitone başlık, altın detaylar ve ceviz zemin: otel konforunda bir yatak odası.', tips: ['Altın detayları 2–3 objeyle sınırlayın.', 'Perdeyi tavandan sarkıtın, tavan yüksek görünür.', 'Başlık arkasına dolaylı aydınlatma ekleyin.'] },
  { id: 'i9', title: 'Zeytin yeşili sıcak mutfak', room: 'Mutfak', style: 'Bohem', wall: 'Zeytin', floor: 'Terrazzo', desc: 'Zeytin yeşili duvar, ahşap tezgâh ve hasır sarkıtlarla Akdeniz esintili bir mutfak.', tips: ['Ahşap tezgâhı yılda bir kez yağlayın.', 'Açık raflarda cam kavanoz düzeni kullanın.', 'Hasır sarkıtlar sıcak ve dağınık bir ışık verir.'] },
  { id: 'i10', title: 'Okyanus esintili banyo', room: 'Banyo', style: 'İskandinav', wall: 'Okyanus', floor: 'Beyaz fayans', desc: 'Deniz mavisi duvar ve beyaz fayans: küçük banyolar için ferah ve temiz bir kombinasyon.', tips: ['Derz rengini fayansla aynı seçin.', 'Yuvarlak ayna sert çizgileri yumuşatır.', 'Havluları duvar rengiyle uyumlu seçin.'] },
  { id: 'i11', title: 'Kil tonlarında bohem salon', room: 'Salon', style: 'Bohem', wall: 'Kil', floor: 'Ceviz parke', desc: 'Toprak tonları, desenli kilim ve bol bitki: sıcak ve samimi bir oturma odası.', tips: ['Desenli kilimi düz renk kanepeyle dengeleyin.', 'Bitkileri farklı yüksekliklerde gruplayın.', 'Hasır ve keten gibi doğal dokuları karıştırın.'] },
  { id: 'i12', title: 'Sade Japandi salon', room: 'Salon', style: 'Japandi', wall: 'Kum Beji', floor: 'Meşe parke', desc: 'Az ama iyi seçilmiş mobilya, alçak oturma ve doğal dokular: huzurlu bir salon.', tips: ['Görünen eşyayı azaltın, kapaklı depolama kullanın.', 'Kâğıt abajur yumuşak bir ışık verir.', 'Tek bir büyük bitki yeterlidir.'] },
  { id: 'i13', title: 'Macera temalı çocuk odası', room: 'Çocuk Odası', style: 'Modern', wall: 'Okyanus', floor: 'Meşe parke', desc: 'Okyanus mavisi duvar, renkli kutular ve oyun halısı: oyun ve uyku alanı bir arada.', tips: ['Oyuncak kutularına resimli etiketler yapıştırın.', 'Halı altına kaydırmaz serin.', 'Gece lambası için sıcak renkli LED seçin.'] },
  { id: 'i14', title: 'Yeşil şehir balkonu', room: 'Balkon', style: 'Japandi', wall: 'Adaçayı', floor: 'Ahşap deck', desc: 'Sade bistro takımı ve bitkilerle küçük balkonda bile sabah kahvesi keyfi.', tips: ['Katlanır mobilya küçük balkonda yer açar.', 'Dikey saksılıklarla duvarı değerlendirin.', 'Akşamlar için güneş enerjili aydınlatma deneyin.'] },
  { id: 'i15', title: 'Klasik salon, modern dokunuş', room: 'Salon', style: 'Klasik', wall: 'Gece Mavisi', floor: 'Ceviz parke', desc: 'Lacivert duvar üzerinde altın çerçeveler, ceviz zemin ve kapitone kanepe; davetkâr ve zamansız.', tips: ['Koyu duvarda altın ve pirinç detaylar parlar.', 'Duvar panellerini (boazeri) aynı renge boyayın.', 'Avizenin çapı odanın eninin 1/12\'si kadar olsun.'] },
  { id: 'i16', title: 'Endüstriyel mutfak adası', room: 'Mutfak', style: 'Endüstriyel', wall: 'Kum Beji', floor: 'Cilalı beton', desc: 'Antrasit dolaplar, beton zemin ve metal tabureler; yemek pişirmeyi seven ev için sağlam bir mutfak.', tips: ['Beton zemini lekeye karşı epoksi ile koruyun.', 'Metal raflar açık depolama sağlar.', 'Taburelerin oturma yüksekliği tezgâhtan 25–30 cm aşağıda olsun.'] },
];

const USTALAR = [
  { id: 'u1', name: 'Ramazan Kılıç', trade: 'Boya & Badana', city: 'İzmir', district: 'Bornova', rating: 4.9, reviews: 128, years: 18, jobs: 410, response: '~1 saat', verified: true, available: true, price: 'm² başına 180–260 ₺', bio: 'Saten, mat ve dekoratif boya uygulamaları yapıyorum. Eşya koruma ve iş sonu temizlik fiyata dahil.' },
  { id: 'u2', name: 'Hüseyin Aksoy', trade: 'Parke', city: 'İzmir', district: 'Karşıyaka', rating: 4.8, reviews: 94, years: 22, jobs: 350, response: '~2 saat', verified: true, available: false, price: 'm² başına 450–900 ₺ işçilik', bio: 'Laminat, lamine ve masif parke döşeme; eski parke silim ve cila.' },
  { id: 'u3', name: 'Emre Şahin', trade: 'Elektrik', city: 'İzmir', district: 'Buca', rating: 4.7, reviews: 61, years: 9, jobs: 220, response: '~30 dk', verified: true, available: true, price: 'Keşif ücretsiz', bio: 'Komple ev elektriği yenileme, spot ve LED aydınlatma, akıllı ev sistemleri.' },
  { id: 'u4', name: 'Murat Özdemir', trade: 'Su Tesisatı', city: 'İstanbul', district: 'Kadıköy', rating: 4.6, reviews: 77, years: 15, jobs: 300, response: '~1 saat', verified: true, available: true, price: 'Saatlik 900 ₺', bio: 'Banyo ve mutfak tesisatı yenileme, kaçak tespiti, ankastre montaj.' },
  { id: 'u5', name: 'Serkan Yılmaz', trade: 'Fayans & Seramik', city: 'İstanbul', district: 'Ataşehir', rating: 4.9, reviews: 152, years: 20, jobs: 520, response: '~3 saat', verified: true, available: false, price: 'm² başına 600–1.100 ₺ işçilik', bio: 'Büyük ebat porselen, mozaik ve terrazzo uygulamaları. Derzlerde titizim.' },
  { id: 'u6', name: 'Ayşe Korkmaz', trade: 'İç Mimar', city: 'İstanbul', district: 'Beşiktaş', rating: 5.0, reviews: 43, years: 11, jobs: 120, response: '~1 gün', verified: true, available: true, price: 'Oda başına 15.000 ₺\'den', bio: 'Küçük evlerde akıllı yerleşim ve depolama çözümleri. 3B görselleştirme dahil.' },
  { id: 'u7', name: 'Kemal Arslan', trade: 'Marangoz & Mobilya', city: 'Ankara', district: 'Çankaya', rating: 4.8, reviews: 88, years: 25, jobs: 610, response: '~2 saat', verified: true, available: true, price: 'Projeye göre', bio: 'Ölçüye özel gardırop, kitaplık ve TV ünitesi. Masif ve lake seçenekler.' },
  { id: 'u8', name: 'Bülent Çelik', trade: 'Alçıpan & Asma Tavan', city: 'Ankara', district: 'Yenimahalle', rating: 4.5, reviews: 39, years: 12, jobs: 180, response: '~4 saat', verified: false, available: true, price: 'm² başına 700–1.000 ₺', bio: 'Gizli ışıklı asma tavan, bölme duvar ve niş uygulamaları.' },
  { id: 'u9', name: 'Gökhan Demir', trade: 'Mutfak & Banyo Dolabı', city: 'İzmir', district: 'Bayraklı', rating: 4.7, reviews: 70, years: 14, jobs: 260, response: '~1 saat', verified: true, available: true, price: 'Metretül 9.000 ₺\'den', bio: 'Akrilik, lake ve membran kapak seçenekleri; çimstone ve kuvars tezgâh.' },
  { id: 'u10', name: 'Selim Kaya', trade: 'Boya & Badana', city: 'İstanbul', district: 'Üsküdar', rating: 4.6, reviews: 55, years: 10, jobs: 190, response: '~2 saat', verified: false, available: true, price: 'm² başına 170–240 ₺', bio: 'Daire boyama, alçı tamiri ve kartonpiyer. Hafta sonu çalışabiliyorum.' },
  { id: 'u11', name: 'Deniz Erdem', trade: 'İç Mimar', city: 'İzmir', district: 'Konak', rating: 4.9, reviews: 31, years: 8, jobs: 75, response: '~5 saat', verified: true, available: true, price: 'Danışmanlık 3.500 ₺/saat', bio: 'Japandi ve modern iç mekânlar; malzeme seçimi ve uygulama takibi.' },
  { id: 'u12', name: 'Orhan Polat', trade: 'Elektrik', city: 'Ankara', district: 'Etimesgut', rating: 4.7, reviews: 48, years: 16, jobs: 240, response: '~1 saat', verified: true, available: false, price: 'Keşif 500 ₺', bio: 'Sigorta panosu yenileme, topraklama ve aydınlatma tasarımı.' },
  { id: 'u13', name: 'Fatih Koç', trade: 'Parke', city: 'Bursa', district: 'Nilüfer', rating: 4.8, reviews: 66, years: 17, jobs: 290, response: '~1 saat', verified: true, available: true, price: 'm² başına 420–850 ₺ işçilik', bio: 'Balıksırtı ve Fransız desen parke; mevcut parkeyi söküm yapmadan yenileme.' },
  { id: 'u14', name: 'Zeynep Aydın', trade: 'İç Mimar', city: 'Antalya', district: 'Konyaaltı', rating: 4.9, reviews: 37, years: 9, jobs: 90, response: '~3 saat', verified: true, available: true, price: 'Oda başına 12.000 ₺\'den', bio: 'Yazlık ve villa iç mekânları; doğal malzeme, keten ve rattan ağırlıklı çalışırım.' },
  { id: 'u15', name: 'Hakan Yıldız', trade: 'Fayans & Seramik', city: 'Kocaeli', district: 'İzmit', rating: 4.7, reviews: 58, years: 19, jobs: 330, response: '~2 saat', verified: true, available: false, price: 'm² başına 550–950 ₺ işçilik', bio: 'Banyo komple yenileme; su yalıtımı, eğim ve gömme rezervuar dahil anahtar teslim.' },
  { id: 'u16', name: 'Ali Rıza Tekin', trade: 'Marangoz & Mobilya', city: 'Eskişehir', district: 'Tepebaşı', rating: 4.8, reviews: 44, years: 28, jobs: 480, response: '~4 saat', verified: true, available: true, price: 'Projeye göre', bio: 'Masif ceviz ve meşeden ölçüye mobilya; L koltuk iskeleti ve döşeme yenileme.' },
  { id: 'u17', name: 'Mustafa Er', trade: 'Su Tesisatı', city: 'Adana', district: 'Çukurova', rating: 4.6, reviews: 51, years: 13, jobs: 260, response: '~45 dk', verified: true, available: true, price: 'Saatlik 750 ₺', bio: 'Petek, kombi ve yerden ısıtma tesisatı; termal kamerayla kaçak tespiti.' },
  { id: 'u18', name: 'Osman Acar', trade: 'Boya & Badana', city: 'Konya', district: 'Selçuklu', rating: 4.7, reviews: 62, years: 21, jobs: 400, response: '~2 saat', verified: false, available: true, price: 'm² başına 150–220 ₺', bio: 'İç cephe boya, saten alçı ve dekoratif sıva; mobilya koruma fiyata dahil.' },
  { id: 'u19', name: 'Cem Karadeniz', trade: 'Alçıpan & Asma Tavan', city: 'Trabzon', district: 'Ortahisar', rating: 4.6, reviews: 29, years: 11, jobs: 150, response: '~3 saat', verified: true, available: true, price: 'm² başına 650–950 ₺', bio: 'Gizli LED bantlı asma tavan, TV duvarı ve nişli bölme sistemleri.' },
  { id: 'u20', name: 'Ebru Şen', trade: 'Mutfak & Banyo Dolabı', city: 'Gaziantep', district: 'Şehitkamil', rating: 4.8, reviews: 40, years: 12, jobs: 210, response: '~1 saat', verified: true, available: false, price: 'Metretül 8.500 ₺\'den', bio: 'Kulpsuz lake mutfak, ada tezgâh ve ankastre yerleşimi; 3B çizimle teklif.' },
  { id: 'u21', name: 'Barış Güneş', trade: 'Elektrik', city: 'Mersin', district: 'Yenişehir', rating: 4.7, reviews: 35, years: 10, jobs: 170, response: '~30 dk', verified: true, available: true, price: 'Keşif ücretsiz', bio: 'Akıllı anahtar, ray spot ve aydınlatma senaryoları; eski binalarda tesisat yenileme.' },
  { id: 'u22', name: 'Tuncay Bozkurt', trade: 'Fayans & Seramik', city: 'Muğla', district: 'Bodrum', rating: 4.9, reviews: 47, years: 16, jobs: 240, response: '~5 saat', verified: true, available: true, price: 'm² başına 700–1.300 ₺ işçilik', bio: 'Doğal taş, traverten ve el yapımı karo; teras ve havuz kenarı uygulamaları.' },
];
const REVIEW_NAMES = ['Zeynep K.', 'Burak T.', 'Elif A.', 'Can D.', 'Selin Y.', 'Mehmet Ö.', 'Derya S.', 'Kaan B.'];
const REVIEW_TEXTS = ['Söz verdiği gün geldi, işini temiz yaptı.', 'Fiyat/performans çok iyi, gönül rahatlığıyla tavsiye ederim.', 'Eşyalarımızı özenle korudu, iş bitince temizleyip gitti.', 'İletişimi çok iyiydi, her aşamada fotoğraf gönderdi.', 'Küçük bir aksaklık oldu ama hemen çözdü.', 'İkinci kez çalıştık, yine çok memnun kaldık.', 'Malzeme konusunda doğru yönlendirdi, gereksiz masraf çıkarmadı.'];
// Türkiye'nin 81 ili (alfabetik); ustası olan iller listede önce gelir
const ILLER = ['Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Aksaray', 'Amasya', 'Ankara', 'Antalya', 'Ardahan', 'Artvin', 'Aydın', 'Balıkesir', 'Bartın', 'Batman', 'Bayburt', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa', 'Çanakkale', 'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Düzce', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum', 'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkâri', 'Hatay', 'Iğdır', 'Isparta', 'İstanbul', 'İzmir', 'Kahramanmaraş', 'Karabük', 'Karaman', 'Kars', 'Kastamonu', 'Kayseri', 'Kırıkkale', 'Kırklareli', 'Kırşehir', 'Kilis', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Mardin', 'Mersin', 'Muğla', 'Muş', 'Nevşehir', 'Niğde', 'Ordu', 'Osmaniye', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop', 'Sivas', 'Şanlıurfa', 'Şırnak', 'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Uşak', 'Van', 'Yalova', 'Yozgat', 'Zonguldak'];
const CITIES = ILLER;

/* =========================================================
   Durum
   ========================================================= */
const KEY = 'oguz-uzun-ev-v1';
const now = Date.now(), H = 3600e3;
function seed() {
  return {
    saved: ['i1', 'i9'],
    custom: [],
    cadPlan: null,
    studio: { room: 'Salon', style: 'İskandinav', wall: 'Kırık Beyaz', floor: 'Meşe parke', area: 25, cadSpec: null },
    project: {
      name: 'Salon & Mutfak Yenileme', budget: 320000, step: 1,
      tasks: [
        { id: uid(), text: 'Salon ve mutfak ölçülerini al', done: true },
        { id: uid(), text: 'Mutfak dolabı için en az 3 teklif topla', done: false },
        { id: uid(), text: 'Parke rengini seç (numune iste)', done: false },
        { id: uid(), text: 'Priz ve aydınlatma yerlerini işaretle', done: false },
        { id: uid(), text: 'Eski dolapların sökümü için tarih belirle', done: false },
      ],
      expenses: [
        { id: uid(), title: 'Boya numuneleri', cat: 'Malzeme', amount: 1850, date: addDays(-6) },
        { id: uid(), title: 'Söküm öncesi temizlik', cat: 'İşçilik', amount: 2500, date: addDays(-3) },
      ],
      quotes: [
        { id: uid(), ustaId: 'u1', trade: 'Boya & Badana', room: 'Salon', area: 25, amount: 18500, days: 3, status: 'kabul', at: now - 70 * H },
        { id: uid(), ustaId: 'u9', trade: 'Mutfak & Banyo Dolabı', room: 'Mutfak', area: 12, amount: 128000, days: 21, status: 'geldi', at: now - 20 * H },
        { id: uid(), ustaId: 'u2', trade: 'Parke', room: 'Salon', area: 25, amount: 36500, days: 3, status: 'geldi', at: now - 8 * H },
      ],
    },
    threads: {
      u1: [
        { from: 'me', text: 'Merhaba, 25 m² salon için boya fiyatı alabilir miyim?', at: now - 75 * H },
        { from: 'them', text: 'Merhaba! Tavan dahil mi olacak? Dahilse 18.500 ₺, 3 günde biter.', at: now - 74 * H },
        { from: 'me', text: 'Tavan dahil, anlaştık. Pazartesi başlayabilir misiniz?', at: now - 71 * H },
        { from: 'them', text: 'Pazartesi 09.00\'da oradayım. Eşyaları odanın ortasına toplamanız yeterli.', at: now - 70 * H },
      ],
      u9: [
        { from: 'me', text: 'Merhaba, 12 m² mutfak için dolap teklifi rica ediyorum. Beyaz lake düşünüyorum.', at: now - 26 * H },
        { from: 'them', text: 'Teklifimi projenize ekledim: 128.000 ₺, 21 gün. Keşif için uygun olduğunuz bir gün var mı?', at: now - 20 * H },
      ],
    },
    unread: { u9: 1 },
    seenQuotes: [],
  };
}
function sanitizeState(raw) {
  const def = seed();
  if (!raw || typeof raw !== 'object') return def;
  const st = raw.studio && typeof raw.studio === 'object' ? raw.studio : {};
  const room = ROOMS.includes(st.room) ? st.room : def.studio.room;
  const style = STYLES[st.style] ? st.style : def.studio.style;
  const floor = FLOORS[st.floor] ? st.floor : def.studio.floor;
  const wall = typeof st.wall === 'string' && st.wall.trim() ? st.wall.trim() : def.studio.wall;
  const area = Math.min(500, Math.max(4, Number(st.area) || ROOM_AREA[room] || 25));
  const cadSpec = st.cadSpec && typeof st.cadSpec === 'object' && st.cadSpec.active && Number(st.cadSpec.W) >= 1.2 && Number(st.cadSpec.D) >= 1.2
    ? st.cadSpec : null;
  const cadPlan = raw.cadPlan && typeof raw.cadPlan === 'object'
    ? (window.MOU_CAD ? window.MOU_CAD.sanitizePlan(raw.cadPlan, room) : raw.cadPlan) : null;
  const cadProject = raw.cadProject && typeof raw.cadProject === 'object' ? raw.cadProject : null;
  const pr = raw.project && typeof raw.project === 'object' ? raw.project : {};
  const threads = {};
  if (raw.threads && typeof raw.threads === 'object') {
    for (const [k, arr] of Object.entries(raw.threads)) {
      if (Array.isArray(arr)) threads[k] = arr.filter(m => m && typeof m.text === 'string');
    }
  } else Object.assign(threads, def.threads);
  return {
    saved: Array.isArray(raw.saved) ? raw.saved.filter(x => typeof x === 'string') : def.saved,
    custom: Array.isArray(raw.custom) ? raw.custom.filter(x => x && typeof x === 'object' && x.id) : def.custom,
    providers: Array.isArray(raw.providers) ? raw.providers.filter(x => x && typeof x === 'object' && x.id) : [],
    cadPlan,
    cadProject,
    studio: { room, style, wall, floor, area, cadSpec },
    project: {
      name: typeof pr.name === 'string' && pr.name.trim() ? pr.name.trim() : def.project.name,
      budget: Math.max(0, Number(pr.budget) >= 0 ? Number(pr.budget) : def.project.budget),
      step: Math.min(7, Math.max(0, parseInt(pr.step, 10) || 0)),
      tasks: Array.isArray(pr.tasks) ? pr.tasks.filter(t => t && typeof t.text === 'string') : def.project.tasks,
      expenses: Array.isArray(pr.expenses) ? pr.expenses.filter(e => e && typeof e.title === 'string' && Number(e.amount) >= 0) : def.project.expenses,
      quotes: Array.isArray(pr.quotes) ? pr.quotes.filter(q => q && q.id && q.ustaId) : def.project.quotes,
    },
    threads,
    unread: raw.unread && typeof raw.unread === 'object' ? raw.unread : def.unread,
    seenQuotes: Array.isArray(raw.seenQuotes) ? raw.seenQuotes : [],
  };
}
function load() { try { const r = localStorage.getItem(KEY); if (r) return sanitizeState(JSON.parse(r)); } catch (e) { console.warn('Kayıtlı durum sıfırlandı', e); } return sanitizeState(null); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
let S = load();
save();

let view = 'kesfet';
let kf = { room: 'Tümü', style: 'Tümü', saved: false, q: '' };
let uf = { trade: 'Tümü', city: 'Tümü', sort: 'puan', verified: false };
let tasarlaTab = 'studio';
let activeThread = null;
let ralModalCtx = { target: 'wall', series: 'fav', q: '' };
const typing = {};
const calc = { pw: 4, pl: 5, ph: 2.7, pd: 1, pwn: 1, pc: 2, pceil: true, pp: 420, fa: 20, fw: 8, fpk: 2.2, fp: 950, ta: 6, tw: 60, th: 60, tf: 10, tp: 1100 };

const allUstalar = () => [...(S.providers || []), ...USTALAR];
const FALLBACK_USTA = id => ({ id: id || 'u0', name: 'Kayıtlı Hizmet Veren', trade: 'Usta', city: 'Türkiye', district: 'Merkez', rating: 4.8, reviews: 1, years: 5, jobs: 10, response: '~2 saat', verified: false, available: true, price: 'Teklife göre', bio: 'Sistemde kayıtlı hizmet veren profili.' });
const usta = id => allUstalar().find(u => u.id === id) || null;
const ustaSafe = id => usta(id) || FALLBACK_USTA(id);
const allIdeas = () => [...S.custom, ...IDEAS];
const idea = id => allIdeas().find(i => i.id === id);
const unreadCount = () => Object.values(S.unread || {}).reduce((a, b) => a + (Number(b) || 0), 0);
const newQuotes = () => S.project.quotes.filter(q => q.status === 'geldi' && !S.seenQuotes.includes(q.id)).length;

/* =========================================================
   Oda görselleri — gerçekçi 3B perspektif render (SVG)
   Birim metre. X: 0→4 soldan sağa · Y: 0→2,6 zeminden tavana ·
   z: 0→4 arka duvardan kameraya. Kamera X=2'de, göz hizası 1,6 m.
   ========================================================= */
let svgSeq = 0, CX = null;
const RW = 4, RH = 2.6, EYE = 1.6, CAMZ = 8, FOC = 400;
const sc = z => FOC / (CAMZ - z);
const P = (X, Y, z) => { const s = sc(z); return [200 + (X - 2) * s, 100 + (EYE - Y) * s]; };
const f1 = n => Math.round(n * 10) / 10;
const ptsS = a => a.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ');
const poly = (pts, f, ex = '') => `<polygon points="${ptsS(pts)}" fill="${f}" ${ex}/>`;
const rc = (x, y, w, h, f, ex = '') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.max(w, 0))}" height="${f1(Math.max(h, 0))}" fill="${f}" ${ex}/>`;
const el = (cx, cy, rx, ry, f, ex = '') => `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(Math.max(rx, .2))}" ry="${f1(Math.max(ry, .2))}" fill="${f}" ${ex}/>`;
const ln = (a, b, s, w = 1, ex = '') => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${s}" stroke-width="${f1(Math.max(w, .3))}" ${ex}/>`;
const pth = (d, f, ex = '') => `<path d="${d}" fill="${f}" ${ex}/>`;
const pl = (pts, s, w, ex = '') => `<polyline points="${ptsS(pts)}" fill="none" stroke="${s}" stroke-width="${f1(Math.max(w, .3))}" stroke-linejoin="round" stroke-linecap="round" ${ex}/>`;
function mix(a, b, t) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = s => Math.round((A >> s & 255) * (1 - t) + (B >> s & 255) * t);
  return '#' + ((1 << 24) + (ch(16) << 16) + (ch(8) << 8) + ch(0)).toString(16).slice(1);
}
const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; };

/* ---- Degrade / gölge tanımları (her SVG'de bir kez) ---- */
function defOnce(key, make) {
  let id = CX.cache[key];
  if (!id) { id = CX.id + 'd' + (CX.n++); CX.cache[key] = id; CX.defs.push(make(id)); }
  return `url(#${id})`;
}
const stp = (o, c, a = 1) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`;
const gV = (a, b) => defOnce('v' + a + b, id => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stp(0, a)}${stp(1, b)}</linearGradient>`);
const gH = (a, b) => defOnce('h' + a + b, id => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">${stp(0, a)}${stp(1, b)}</linearGradient>`);
const gV3 = (a, b, c) => defOnce('v3' + a + b + c, id => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stp(0, a)}${stp(.55, b)}${stp(1, c)}</linearGradient>`);
const gVa = (c, a, b) => defOnce('va' + c + a + b, id => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stp(0, c, a)}${stp(1, c, b)}</linearGradient>`);
const rG = (c, a, b = 0, cx = .5, cy = .5, r = .5) => defOnce(`r${c}${a}${b}${cx}${cy}${r}`, id => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stp(0, c, a)}${stp(1, c, b)}</radialGradient>`);
const rG2 = (a, b, cx = .5, cy = .5) => defOnce(`q${a}${b}${cx}${cy}`, id => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r=".62">${stp(0, a)}${stp(1, b)}</radialGradient>`);
const glow = (c = '#FFD98C') => defOnce('gl' + c, id => `<radialGradient id="${id}">${stp(0, c, .9)}${stp(.3, c, .38)}${stp(1, c, 0)}</radialGradient>`);
const shG = () => defOnce('sh', id => `<radialGradient id="${id}">${stp(0, '#1B130C', .5)}${stp(.55, '#1B130C', .2)}${stp(1, '#1B130C', 0)}</radialGradient>`);
const lit = (c, k = .07) => gV(shade(c, k), shade(c, -k));
const fold = (c, w = 4.5) => defOnce('fo' + c + w, id => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${w}" y2="0" spreadMethod="repeat">${stp(0, shade(c, .1))}${stp(.5, shade(c, -.16))}${stp(1, shade(c, .1))}</linearGradient>`);

/* ---- Temel 3B parçalar ---- */
const legC = st => st.legs === 'metal' ? st.metal : st.legs === 'gold' ? '#B8975A' : shade(st.wood, -.22);
const POTS = { 'İskandinav': ['#F1ECE4', '#E2D3BE'], 'Japandi': ['#C9B8A0', '#3B3833'], 'Modern': ['#2B2D31', '#E8E5E0'], 'Bohem': ['#C7784B', '#E9D9BE'], 'Endüstriyel': ['#7A7E84', '#3C3F44'], 'Klasik': ['#EDE6D6', '#D1A43F'] };
const potCol = (c, k = 0) => (POTS[c.o.style] || POTS['Modern'])[k];
const chrome = st => st.legs === 'gold' ? '#C9A04A' : st.legs === 'metal' ? '#2A2B2E' : '#C3C7CC';
const soft = (a, b, w = 10, k = 1) => ln(a, b, '#000', w, `opacity="${(.026 * k).toFixed(3)}" stroke-linecap="round"`) + ln(a, b, '#000', w * .5, `opacity="${(.04 * k).toFixed(3)}"`) + ln(a, b, '#000', w * .2, `opacity="${(.06 * k).toFixed(3)}"`);

function shadow(X0, X1, z0, z1, k = 1) {
  const cz = (z0 + z1) / 2, l = P(X0 - .1, 0, cz), r = P(X1 + .1, 0, cz), f = P(0, 0, z1 + .12), b = P(0, 0, z0 - .05);
  return el((l[0] + r[0]) / 2, (f[1] + b[1]) / 2, (r[0] - l[0]) / 2, Math.max(1.2, (f[1] - b[1]) / 2), shG(), k < 1 ? `opacity="${k}"` : '');
}
function box(X0, X1, Y0, Y1, z0, z1, c, o = {}) {
  let g = '';
  if (!o.noSide) {
    if (X0 > 2) g += poly([P(X0, Y0, z0), P(X0, Y1, z0), P(X0, Y1, z1), P(X0, Y0, z1)], o.side || shade(c, -.18));
    else if (X1 < 2) g += poly([P(X1, Y0, z0), P(X1, Y1, z0), P(X1, Y1, z1), P(X1, Y0, z1)], o.side || shade(c, -.18));
  }
  if (!o.noTop && Y1 < EYE) g += poly([P(X0, Y1, z0), P(X1, Y1, z0), P(X1, Y1, z1), P(X0, Y1, z1)], o.top || shade(c, .1));
  if (Y0 > EYE) g += poly([P(X0, Y0, z0), P(X1, Y0, z0), P(X1, Y0, z1), P(X0, Y0, z1)], o.bot || shade(c, -.3));
  const a = P(X0, Y1, z1), b = P(X1, Y0, z1);
  return g + rc(a[0], a[1], b[0] - a[0], b[1] - a[1], o.front || lit(c, o.k ?? .07), o.r ? `rx="${f1(o.r * sc(z1))}"` : '');
}
function cushion(X0, X1, Y0, Y1, z0, z1, col, rr = .05) {
  const s1 = sc(z1); let g = '';
  if (Y1 < EYE) g += poly([P(X0 + .02, Y1, z0), P(X1 - .02, Y1, z0), P(X1 - .01, Y1, z1 - .02), P(X0 + .01, Y1, z1 - .02)], shade(col, .1), `stroke="${shade(col, .1)}" stroke-width="${f1(rr * s1)}" stroke-linejoin="round"`);
  const a = P(X0, Y1, z1), b = P(X1, Y0, z1);
  g += rc(a[0], a[1], b[0] - a[0], b[1] - a[1], gV(shade(col, .08), shade(col, -.17)), `rx="${f1(rr * s1)}"`);
  return g + ln([a[0] + rr * s1, a[1] + .8], [b[0] - rr * s1, a[1] + .8], shade(col, .32), .5, 'opacity=".6" stroke-linecap="round"');
}
function legs4(c, X0, X1, z0, z1, h, ins = .04) {
  const col = legC(c.st), wd = c.st.legs === 'metal' ? .022 : .035; let g = '';
  [[X0 + ins, z0 + ins], [X1 - ins, z0 + ins], [X0 + ins, z1 - ins], [X1 - ins, z1 - ins]].forEach(([X, z]) => g += ln(P(X, h, z), P(X, 0, z), col, wd * sc(z), 'stroke-linecap="round"'));
  return g;
}
function disc(Xc, Y, zc, r, col, th = .035) {
  const [x] = P(Xc, Y, zc), f = P(Xc, Y, zc + r), b = P(Xc, Y, zc - r), rx = r * sc(zc), ry = Math.max(.6, (f[1] - b[1]) / 2), cy = (f[1] + b[1]) / 2, t = th * sc(zc + r);
  return el(x, cy + t, rx, ry, shade(col, -.3)) + rc(x - rx, cy, 2 * rx, t, gH(shade(col, -.1), shade(col, -.3))) + el(x, cy, rx, ry, gV(shade(col, .14), shade(col, -.02)));
}
function cyl(Xc, zc, r, Y0, Y1, col) {
  const [x, yb] = P(Xc, Y0, zc), yt = P(Xc, Y1, zc)[1], rx = r * sc(zc);
  const ry = Y => Math.max(.6, (P(Xc, Y, zc + r)[1] - P(Xc, Y, zc - r)[1]) / 2);
  return el(x, yb, rx, ry(Y0), shade(col, -.25)) + rc(x - rx, yt, 2 * rx, yb - yt, gH(shade(col, .14), shade(col, -.24))) + el(x, yt, rx, ry(Y1), shade(col, .12));
}

/* ---- Bitkiler ---- */
const LEAF_G = [['#5DB673', '#2A7A45'], ['#6CC282', '#327F4E'], ['#4AA261', '#1F6136'], ['#7BC98B', '#3B8A55']];
const OLIVE_G = [['#A9BE95', '#6B8458'], ['#BCCCA9', '#7C9467'], ['#93AB7E', '#5A7349']];
function leaf(x, y, l, w, ang, i, pal = LEAF_G) {
  const [a, b] = pal[i % pal.length];
  const d = `M0 0C${f1(w * .95)} ${f1(-l * .18)} ${f1(w * .78)} ${f1(-l * .82)} 0 ${f1(-l)}C${f1(-w * .78)} ${f1(-l * .82)} ${f1(-w * .95)} ${f1(-l * .18)} 0 0Z`;
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})"><path d="${d}" fill="${l > 9 ? gH(a, b) : mix(a, b, .45)}"/>${l > 5 ? `<path d="M0 -.5V${f1(-l * .9)}" stroke="${shade(b, -.2)}" stroke-width="${f1(Math.max(.3, w * .05))}" opacity=".5"/>` : ''}</g>`;
}
function frond(x, y, L, ang, k) {
  const [a, b] = LEAF_G[k % 4], w = L * .2, bend = (ang > 0 ? 1 : -1) * L * .22;
  let g = `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang * .8)})">` + pth(`M0 0Q${f1(bend * .2)} ${f1(-L * .6)} ${f1(bend)} ${f1(-L)}`, 'none', `stroke="${shade(b, -.15)}" stroke-width=".6"`);
  for (let i = 2; i <= 12; i++) {
    const t = i / 13, px = bend * t * t, py = -L * t, ll = w * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 1;
    g += leaf(px, py, ll, ll * .22, (ang > 0 ? 1 : -1) * 12 + 70, i + k) + leaf(px, py, ll, ll * .22, (ang > 0 ? 1 : -1) * 12 - 70, i + k + 1);
  }
  return g + '</g>';
}
function pot(x, y, w, h, col) {
  const t = w / 2, bt = t * .78;
  return poly([[x - t, y - h], [x + t, y - h], [x + bt, y], [x - bt, y]], gH(shade(col, .14), shade(col, -.26))) + el(x, y - h, t, t * .22, shade(col, .06)) + el(x, y - h + .3, t * .84, t * .15, '#3E3024');
}
function plant(c, X, z, h = 1, type = 'fig', potC = '#ECE6DC', Yb = 0) {
  const R = c.R, s = sc(z), [x, y] = P(X, Yb, z);
  const pw = Math.min(.42, .14 + h * .17) * s, ph = potC ? pw * (type === 'snake' ? 1.1 : .95) : 0, top = y - ph;
  let g = potC ? el(x, y, pw * .95, pw * .22, shG()) + pot(x, y, pw, ph, potC) : '';
  const H = h * s;
  if (type === 'fig') {
    g += pl([[x, top], [x + .03 * s, top - H * .5], [x + .01 * s, top - H * .95]], '#5B4632', .018 * s);
    const n = Math.round(9 + h * 5);
    for (let i = 0; i < n; i++) {
      const t = .2 + .8 * i / n, side = i % 2 ? 1 : -1, L = (.2 + R() * .07) * s * (1 - t * .2);
      g += leaf(x + .02 * s * t, top - H * t, L, L * .64, side * (35 + R() * 40), i);
    }
    g += leaf(x + .01 * s, top - H * .96, .17 * s, .11 * s, -6, 1);
  } else if (type === 'palm') {
    for (let i = 0; i < 9; i++) g += frond(x, top, H * (.6 + R() * .4), -66 + 132 * i / 8 + (R() - .5) * 10 || 3, i);
  } else if (type === 'snake') {
    for (let i = 0; i < 8; i++) {
      const L = H * (.65 + R() * .35), W = .055 * s, ang = -20 + 40 * i / 7 + (R() - .5) * 6, [a, b] = i % 2 ? ['#3F7F4A', '#1E4A2B'] : ['#4C8C55', '#245533'];
      g += `<g transform="translate(${f1(x + (i - 3.5) * .014 * s)} ${f1(top + 1)}) rotate(${f1(ang)})">` + pth(`M${f1(-W / 2)} 0L${f1(-W * .38)} ${f1(-L * .62)}Q0 ${f1(-L * 1.04)} ${f1(W * .38)} ${f1(-L * .62)}L${f1(W / 2)} 0Z`, gH(a, b), `stroke="#C9C46C" stroke-width=".35"`) + '</g>';
    }
  } else if (type === 'bush') {
    const W = H * .9;
    for (let i = 0; i < 24; i++) { const a = R() * Math.PI, r = Math.sqrt(R()); g += leaf(x + Math.cos(a) * W * .55 * r, top - Math.sin(a) * W * .42 * r - W * .06 + 2, (.06 + R() * .05) * s, (.04 + R() * .025) * s, (R() - .5) * 170, i); }
  } else if (type === 'flowers') {
    const W = H * .9;
    for (let i = 0; i < 20; i++) { const a = R() * Math.PI, r = Math.sqrt(R()); g += leaf(x + Math.cos(a) * W * .55 * r, top - Math.sin(a) * W * .4 * r + 2, (.06 + R() * .04) * s, (.035 + R() * .02) * s, (R() - .5) * 160, i); }
    const fc = ['#F28CA6', '#FFFFFF', '#F6B82B', '#E4572B', '#B57FD8'];
    for (let i = 0; i < 9; i++) { const a = R() * Math.PI, r = .3 + R() * .7; g += `<circle cx="${f1(x + Math.cos(a) * W * .5 * r)}" cy="${f1(top - Math.sin(a) * W * .38 * r - 1)}" r="${f1(.022 * s + .3)}" fill="${fc[(i + Math.round(X * 3)) % 5]}"/>`; }
  } else if (type === 'olive') {
    g += pth(`M${f1(x - .01 * s)} ${f1(top)}C${f1(x - .06 * s)} ${f1(top - H * .25)} ${f1(x + .05 * s)} ${f1(top - H * .4)} ${f1(x)} ${f1(top - H * .62)}`, 'none', `stroke="#6E5A45" stroke-width="${f1(.04 * s)}" stroke-linecap="round"`);
    [[-.2, .72, .34], [.18, .78, .3], [0, .95, .3], [-.05, .6, .26]].forEach(([dx, dy, r], k) => {
      const cx = x + dx * H, cy = top - dy * H; g += ln([x, top - H * .55], [cx, cy], '#6E5A45', .015 * s);
      for (let i = 0; i < 22; i++) { const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * r * H * .5; g += leaf(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .8, (.07 + R() * .03) * s, .022 * s, R() * 360, i + k, OLIVE_G); }
    });
  }
  return g;
}
function hangingPlant(c, X, z) {
  const s = sc(z), [x, y] = P(X, 1.82, z), yt = P(X, RH, z)[1], R = c.R;
  let g = ln([x, yt], [x - .1 * s, y - .13 * s], '#C9B796', .5) + ln([x, yt], [x + .1 * s, y - .13 * s], '#C9B796', .5) + ln([x, yt], [x, y - .13 * s], '#C9B796', .5);
  g += pot(x, y, .2 * s, .13 * s, '#E9E1D3');
  for (let k = 0; k < 6; k++) { let yy = y - .1 * s; const sx = x + (k - 2.5) * .035 * s; for (let i = 0; i < 6 - (k % 3); i++) { yy += .065 * s; g += leaf(sx + Math.sin(i + k) * .025 * s, yy, .07 * s, .045 * s, 180 + (i % 2 ? 35 : -35) + (R() - .5) * 20, i + k); } }
  return g;
}

/* ---- Işıklar ---- */
function pendant(c, X, z, Yb) {
  const st = c.st, s = sc(z), [x, yb] = P(X, Yb, z), yt = P(X, RH, z)[1], p = st.pend;
  const hh = { globe: .3, dome: .22, cone: .26, rattan: .34, paper: .42, chandelier: .38 }[p] || .3, ytop = yb - hh * s;
  let g = el(x, yb - hh * s * .3, .75 * s, .6 * s, glow('#FFD98C'), 'opacity=".55"');
  g += ln([x, yt], [x, ytop + 1], '#34302B', .55) + el(x, yt + .3, .06 * s, .014 * s, '#E6E1D8');
  if (p === 'globe') { const r = hh * s / 2; g += `<circle cx="${f1(x)}" cy="${f1(ytop + r)}" r="${f1(r)}" fill="${rG2('#FFFDF0', '#EEDDB8', .42, .4)}" stroke="#E2D4B8" stroke-width=".4"/>`; }
  else if (p === 'dome' || p === 'cone') {
    const wt = (p === 'cone' ? .05 : .2) * s, wb = (p === 'cone' ? .17 : .2) * s;
    g += poly([[x - wb, yb], [x + wb, yb], [x + wb * 3.2, yb + 1.1 * s], [x - wb * 3.2, yb + 1.1 * s]], gVa('#FFE9B8', .2, 0));
    g += p === 'dome' ? pth(`M${f1(x - wb)} ${f1(yb)}C${f1(x - wb)} ${f1(ytop - .02 * s)} ${f1(x + wb)} ${f1(ytop - .02 * s)} ${f1(x + wb)} ${f1(yb)}Z`, gH(shade(st.metal, .28), shade(st.metal, -.1)))
      : poly([[x - wt, ytop], [x + wt, ytop], [x + wb, yb], [x - wb, yb]], gH(shade(st.metal, .28), shade(st.metal, -.1)));
    g += el(x, yb, wb * .92, .025 * s, '#FFF1C8');
  } else if (p === 'rattan') {
    const rx = .17 * s, ry = hh * s / 2, cy = ytop + ry;
    g += el(x, cy, rx, ry, rG2('#F5D9A2', '#B6834A', .45, .4));
    for (let k = -2; k <= 2; k++) g += el(x, cy, Math.abs(k) * rx * .22 + .3, ry, 'none', `stroke="#94652F" stroke-width=".35" opacity=".55"`);
    for (let k = 1; k < 4; k++) g += ln([x - rx * Math.sin(Math.PI * k / 4), ytop + 2 * ry * k / 4], [x + rx * Math.sin(Math.PI * k / 4), ytop + 2 * ry * k / 4], '#94652F', .35, 'opacity=".55"');
  } else if (p === 'paper') {
    g += rc(x - .14 * s, ytop, .28 * s, hh * s, rG2('#FFFEF6', '#EDE2CC', .45, .4), `rx="${f1(.13 * s)}"`);
    for (let k = 1; k < 6; k++) g += ln([x - .13 * s, ytop + hh * s * k / 6], [x + .13 * s, ytop + hh * s * k / 6], '#D9CDB5', .3);
  } else {
    const ring = [];
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; ring.push([X + Math.cos(a) * .3, z + Math.sin(a) * .3]); }
    ring.sort((a, b) => a[1] - b[1]);
    const hub = P(X, Yb + .05, z);
    ring.forEach(([cx, cz]) => {
      const b = P(cx, Yb + .12, cz), ss = sc(cz);
      g += pl([hub, [(hub[0] + b[0]) / 2, hub[1] + .06 * ss], b], '#B8975A', .9);
      g += rc(b[0] - .012 * ss, b[1] - .08 * ss, .024 * ss, .08 * ss, '#F7F1E3') + el(b[0], b[1] - .1 * ss, .09 * ss, .09 * ss, glow('#FFD27A')) + el(b[0], b[1] - .1 * ss, .008 * ss + .3, .018 * ss, '#FFE6A0');
    });
    g += el(hub[0], hub[1], .05 * s, .04 * s, '#C9A04A');
    for (let k = -2; k <= 2; k++) g += el(hub[0] + k * .06 * s, hub[1] + .07 * s + Math.abs(k) * -.01 * s, .01 * s + .3, .02 * s, '#FFFFFF', 'opacity=".8"');
  }
  return g;
}
function tableLamp(c, X, Y, z, col = '#E9E2D6') {
  const s = sc(z), [x, y] = P(X, Y, z);
  let g = el(x, y - .36 * s, .5 * s, .42 * s, glow('#FFD98C'), 'opacity=".6"');
  g += el(x, y - .08 * s, .065 * s, .085 * s, gH(shade(col, .2), shade(col, -.22))) + rc(x - .008 * s, y - .25 * s, .016 * s, .1 * s, '#B8975A');
  const t = .085 * s, b = .135 * s, top = y - .42 * s, bot = y - .24 * s;
  return g + poly([[x - t, top], [x + t, top], [x + b, bot], [x - b, bot]], gV('#FFF8E8', '#F0DDBC')) + el(x, bot, b, .018 * s, '#FFE4A6');
}
function floorLamp(c, X, z) {
  const st = c.st, s = sc(z), [x, y] = P(X, 0, z), top = P(X, 1.5, z)[1];
  let g = shadow(X - .18, X + .18, z - .15, z + .15, .7) + el(x, y, .14 * s, .03 * s, st.metal) + ln([x, y], [x, top + .05 * s], st.metal, .02 * s);
  g += el(x, top, .65 * s, .58 * s, glow('#FFD98C'), 'opacity=".5"');
  const t = .15 * s, b = .19 * s, sh = .3 * s;
  return g + poly([[x - t, top - sh * .6], [x + t, top - sh * .6], [x + b, top + sh * .4], [x - b, top + sh * .4]], gV('#FFF8EA', '#EBD9B8')) + el(x, top + sh * .4, b, .02 * s, '#FFE4A6');
}
function stringLights(c, z, Y0, sag) {
  const pts = [];
  for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push(P(RW * t, Y0 - sag * 4 * t * (1 - t), z)); }
  const s = sc(z); let g = pl(pts, '#2E2A26', .6);
  pts.slice(1, -1).forEach(([x, y]) => g += el(x, y + .04 * s, .13 * s, .13 * s, glow('#FFD27A'), 'opacity=".8"') + el(x, y + .04 * s, .02 * s, .028 * s, '#FFF1C4'));
  return g;
}

/* ---- Duvar öğeleri ---- */
function outView(x, y, w, h, R, kind = 'trees') {
  let g = rc(x, y, w, h, gV3('#4F9DE0', '#9DCEF2', '#F7E6CA'));
  g += el(x + w * .8, y + h * .28, w * .6, h * .45, rG('#FFF7DE', .85, 0));
  for (let k = 0; k < 2; k++) { const cx = x + w * (.2 + R() * .6), cy = y + h * (.12 + R() * .18), q = w * (.1 + R() * .07); g += el(cx, cy, q, q * .3, '#FFFFFF', 'opacity=".88"') + el(cx - q * .45, cy + q * .08, q * .6, q * .24, '#FFFFFF', 'opacity=".8"') + el(cx + q * .5, cy + q * .1, q * .55, q * .2, '#EEF3F8', 'opacity=".9"'); }
  const hz = y + h * (kind === 'garden' ? .5 : .6);
  if (kind === 'garden') {
    g += pth(`M${f1(x)} ${f1(hz)}Q${f1(x + w * .25)} ${f1(hz - h * .12)} ${f1(x + w * .5)} ${f1(hz - h * .02)}T${f1(x + w)} ${f1(hz - h * .06)}V${f1(y + h)}H${f1(x)}Z`, gV('#9FB8B0', '#C3D2C4'));
  }
  let bx = x - 2;
  while (bx < x + w) { const bw = w * (.07 + R() * .09), bh = h * (.1 + R() * .22); g += rc(bx, hz - bh, bw, bh + h, mix('#A9BFCF', '#D7E2EA', R() * .6)); if (bh > h * .2) for (let wy = hz - bh + 2; wy < hz - 1; wy += 3) g += rc(bx + 1, wy, bw - 2, .7, '#E9F0F5', 'opacity=".6"'); bx += bw + w * .012; }
  const tc = [['#5FA05B', '#33703C'], ['#72B064', '#437C45'], ['#4F8E52', '#2B5E33']];
  const nT = kind === 'garden' ? 11 : 7;
  for (let k = 0; k < nT; k++) { const tx = x + w * (k / (nT - 1)) + (R() - .5) * w * .08, ty = hz + h * (.06 + R() * .12), r = w * (kind === 'garden' ? .07 : .11) * (.8 + R() * .5), [a, b] = tc[k % 3]; g += el(tx, ty, r, r * .95, gV(a, b)) + el(tx - r * .28, ty - r * .35, r * .5, r * .42, a, 'opacity=".75"'); }
  if (kind === 'garden') {
    for (let k = 0; k < 8; k++) { const tx = x + w * (k / 7) + (R() - .5) * 8, ty = y + h * .82, r = w * .085 * (.8 + R() * .4), [a, b] = tc[(k + 1) % 3]; g += el(tx, ty, r, r * .8, gV(a, b)); }
    g += rc(x, y + h * .86, w, h * .2, gV('#5C9450', '#3F7038'));
  } else g += rc(x, y + h * .88, w, h * .2, '#4C7E47');
  return g;
}
function winBack(c, X0, X1, Y0, Y1, opt = {}) {
  const { wall, R, o, fl } = c, gz = -.14, fc = ['Modern', 'Endüstriyel'].includes(o.style) ? '#2A2C30' : '#F6F4EF';
  const A = P(X0, Y1, 0), B = P(X1, Y0, 0), ga = P(X0, Y1, gz), gb = P(X1, Y0, gz);
  const co = CX.id + 'k' + (CX.n++);
  CX.defs.push(`<clipPath id="${co}"><rect x="${f1(A[0])}" y="${f1(A[1])}" width="${f1(B[0] - A[0])}" height="${f1(B[1] - A[1])}"/></clipPath>`);
  const gw = gb[0] - ga[0], gh = gb[1] - ga[1], fw = Math.max(1, .05 * sc(gz));
  let w = rc(A[0], A[1], B[0] - A[0], B[1] - A[1], shade(wall, -.12)) + `<g clip-path="url(#${co})">`;
  w += outView(ga[0], ga[1], gw, gh, R, opt.view);
  w += poly([[ga[0] + gw * .18, ga[1]], [ga[0] + gw * .42, ga[1]], [ga[0] + gw * .12, gb[1]], [ga[0] - gw * .12, gb[1]]], '#FFFFFF', 'opacity=".13"');
  w += poly([[ga[0] + gw * .62, ga[1]], [ga[0] + gw * .7, ga[1]], [ga[0] + gw * .4, gb[1]], [ga[0] + gw * .32, gb[1]]], '#FFFFFF', 'opacity=".1"');
  w += rc(ga[0], ga[1], gw, gh, 'none', `stroke="${fc}" stroke-width="${f1(fw)}"`) + rc((ga[0] + gb[0]) / 2 - fw * .4, ga[1], fw * .8, gh, fc);
  const Yt = opt.transom === false ? null : Y1 - (Y1 - Y0) * .3;
  if (Yt) w += rc(ga[0], P(0, Yt, gz)[1] - fw * .35, gw, fw * .7, fc);
  if (Y1 > EYE) w += poly([P(X0, Y1, 0), P(X1, Y1, 0), P(X1, Y1, gz), P(X0, Y1, gz)], shade(wall, -.24));
  if (Y0 < EYE) w += poly([P(X0, Y0, 0), P(X1, Y0, 0), P(X1, Y0, gz), P(X0, Y0, gz)], shade(wall, .06));
  if (X0 > 2) w += poly([P(X1, Y0, 0), P(X1, Y1, 0), P(X1, Y1, gz), P(X1, Y0, gz)], shade(wall, -.05));
  else if (X1 < 2) w += poly([P(X0, Y0, 0), P(X0, Y1, 0), P(X0, Y1, gz), P(X0, Y0, gz)], shade(wall, -.05));
  w += '</g>' + box(X0 - .07, X1 + .07, Y0 - .035, Y0, -.03, .07, '#F2EFEA', { k: .04 });
  const dx = -.42, dz = .8, e = .035, hit = (X, Y) => P(X + dx * Y, 0, dz * Y), Xm = (X0 + X1) / 2;
  let patch = '';
  [[X0 + e, Xm - e], [Xm + e, X1 - e]].forEach(([a, b]) => (Yt ? [[Y0 + e, Yt - e], [Yt + e, Y1 - e]] : [[Y0 + e, Y1 - e]]).forEach(([y0, y1]) => {
    patch += poly([hit(a - .05, y0 - .05), hit(b + .05, y0 - .05), hit(b + .05, y1 + .05), hit(a - .05, y1 + .05)], '#FFE3A8', 'opacity=".16"');
    patch += poly([hit(a, y0), hit(b, y0), hit(b, y1), hit(a, y1)], '#FFEDC4', 'opacity=".32"');
  }));
  const beam = poly([P(X0, Y1, gz), P(X1, Y1, gz), hit(X1, Y1), hit(X0, Y1)], gVa('#FFF3D6', .12, 0));
  const glossy = ['tile', 'marble', 'plain', 'terrazzo'].includes(fl.t);
  const ra = P(X0 + .04, -Y0, 0), rb = P(X1 - .04, -(Y0 + (Y1 - Y0) * .6), 0);
  const refl = glossy ? rc(ra[0], ra[1], rb[0] - ra[0], rb[1] - ra[1], gVa('#FFFFFF', { marble: .2, tile: .16, plain: .1, terrazzo: .08 }[fl.t], 0)) : '';
  return { wall: w, patch, beam, refl };
}
function winSide(c, z0, z1, Y0, Y1) {
  const { wall, R, o } = c, gx = RW + .14, fc = ['Modern', 'Endüstriyel'].includes(o.style) ? '#2A2C30' : '#F6F4EF';
  const Q = X => [P(X, Y0, z0), P(X, Y1, z0), P(X, Y1, z1), P(X, Y0, z1)], oq = Q(RW), gq = Q(gx);
  const co = CX.id + 'k' + (CX.n++), cg = CX.id + 'k' + (CX.n++);
  CX.defs.push(`<clipPath id="${co}"><polygon points="${ptsS(oq)}"/></clipPath><clipPath id="${cg}"><polygon points="${ptsS(gq)}"/></clipPath>`);
  const xs = gq.map(p => p[0]), ys = gq.map(p => p[1]), bx = Math.min(...xs), by = Math.min(...ys);
  let w = poly(oq, shade(wall, -.3)) + `<g clip-path="url(#${co})"><g clip-path="url(#${cg})">${outView(bx, by, Math.max(...xs) - bx, Math.max(...ys) - by, R)}</g>`;
  const zm = (z0 + z1) / 2, Yt = Y1 - (Y1 - Y0) * .3;
  w += `<polygon points="${ptsS(gq)}" fill="none" stroke="${fc}" stroke-width="2"/>` + ln(P(gx, Y0, zm), P(gx, Y1, zm), fc, 1.6) + ln(P(gx, Yt, z0), P(gx, Yt, z1), fc, 1.2);
  w += poly([P(RW, Y0, z0), P(RW, Y1, z0), P(gx, Y1, z0), P(gx, Y0, z0)], shade(wall, -.08));
  w += poly([P(RW, Y1, z0), P(RW, Y1, z1), P(gx, Y1, z1), P(gx, Y1, z0)], shade(wall, -.32));
  w += poly([P(RW, Y0, z0), P(RW, Y0, z1), P(gx, Y0, z1), P(gx, Y0, z0)], shade(wall, .04)) + '</g>';
  const hit = (z, Y) => P(RW - .78 * Y, 0, z + .28 * Y), e = .035;
  let patch = '';
  [[z0 + e, zm - e], [zm + e, z1 - e]].forEach(([a, b]) => [[Y0 + e, Yt - e], [Yt + e, Y1 - e]].forEach(([y0, y1]) => {
    patch += poly([hit(a - .05, y0 - .05), hit(b + .05, y0 - .05), hit(b + .05, y1 + .05), hit(a - .05, y1 + .05)], '#FFE3A8', 'opacity=".16"');
    patch += poly([hit(a, y0), hit(b, y0), hit(b, y1), hit(a, y1)], '#FFEDC4', 'opacity=".3"');
  }));
  const beam = poly([P(gx, Y1, z0), P(gx, Y1, z1), hit(z1, Y1), hit(z0, Y1)], gVa('#FFF3D6', .11, 0));
  return { wall: w, patch, beam };
}
function curtainsBack(c, X0, X1) {
  const st = c.st, z = .13, top = RH - .07; let g = '';
  [[X0 - .38, X0 + .1], [X1 - .1, Math.min(X1 + .38, RW - .03)]].forEach(([a, b]) => { const p = P(a, top, z), q = P(b, .01, z); g += rc(p[0], p[1], q[0] - p[0], q[1] - p[1], fold('#FFFFFF'), 'opacity=".72"'); });
  if (st.curtain) [[X0 - .55, X0 - .16], [X1 + .16, Math.min(X1 + .55, RW - .01)]].forEach(([a, b]) => { if (b - a < .08) return; const p = P(a, top, z + .03), q = P(b, .01, z + .03); g += rc(p[0], p[1], q[0] - p[0], q[1] - p[1], fold(st.fabric2, 6)) + rc(p[0], p[1], q[0] - p[0], q[1] - p[1], gVa('#000000', 0, .18)); });
  const r0 = P(X0 - .6, top + .02, z), r1 = P(Math.min(X1 + .6, RW), top + .02, z);
  return g + rc(r0[0], r0[1] - .9, r1[0] - r0[0], 1.8, st.curtain ? st.metal : '#CFC9BF');
}
function curtainsSide(c, z0, z1) {
  const st = c.st, X = RW - .08, top = RH - .07; let g = '';
  const panel = (a, b, f, ex) => poly([P(X, .01, a), P(X, top, a), P(X, top, b), P(X, .01, b)], f, ex);
  g += panel(z0 - .4, z0 + .08, fold('#FFFFFF'), 'opacity=".7"') + panel(z1 - .08, z1 + .4, fold('#FFFFFF'), 'opacity=".7"');
  if (st.curtain) g += panel(z0 - .6, z0 - .2, fold(st.fabric2, 6)) + panel(z1 + .2, z1 + .6, fold(st.fabric2, 6));
  return g + ln(P(X, top + .02, z0 - .65), P(X, top + .02, z1 + .65), st.curtain ? st.metal : '#CFC9BF', 1.4);
}
function artInner(c, x, y, w, h, kind) {
  const st = c.st; let g = '';
  if (kind === 'arch') {
    g += rc(x, y, w, h, '#EFE5D6');
    const aw = w * .5, ax = x + w * .25, ab = y + h * .9, at = y + h * .22;
    g += pth(`M${f1(ax)} ${f1(ab)}V${f1(at + aw / 2)}A${f1(aw / 2)} ${f1(aw / 2)} 0 0 1 ${f1(ax + aw)} ${f1(at + aw / 2)}V${f1(ab)}Z`, gV(shade(st.accent, .12), shade(st.accent, -.14)));
    g += `<circle cx="${f1(x + w * .74)}" cy="${f1(y + h * .27)}" r="${f1(w * .09)}" fill="${st.fabric2}"/>` + rc(x + w * .1, ab, w * .8, .6, shade('#EFE5D6', -.35));
  } else if (kind === 'sun') {
    g += rc(x, y, w, h, gV('#F6E1C5', '#EEC5A0')) + `<circle cx="${f1(x + w / 2)}" cy="${f1(y + h * .55)}" r="${f1(w * .24)}" fill="${st.accent}"/>`;
    g += pth(`M${f1(x)} ${f1(y + h * .7)}Q${f1(x + w * .3)} ${f1(y + h * .52)} ${f1(x + w * .55)} ${f1(y + h * .72)}T${f1(x + w)} ${f1(y + h * .64)}V${f1(y + h)}H${f1(x)}Z`, shade(st.fabric2, -.05));
  } else if (kind === 'leaf') {
    g += rc(x, y, w, h, '#F4F0E8');
    const cx = x + w / 2; g += pth(`M${f1(cx)} ${f1(y + h * .92)}Q${f1(cx - w * .08)} ${f1(y + h * .5)} ${f1(cx + w * .04)} ${f1(y + h * .1)}`, 'none', `stroke="#3E5B43" stroke-width=".5"`);
    for (let k = 0; k < 6; k++) { const ly = y + h * (.82 - k * .13), sd = k % 2 ? 1 : -1, ex = cx + sd * w * .15; g += `<ellipse cx="${f1(ex)}" cy="${f1(ly)}" rx="${f1(w * .15)}" ry="${f1(h * .045)}" fill="#6E9474" opacity=".9" transform="rotate(${sd * -28} ${f1(ex)} ${f1(ly)})"/>`; }
  } else if (kind === 'abstract') {
    g += rc(x, y, w, h, '#ECEAE6') + rc(x, y + h * .45, w * .62, h * .55, st.fabric2) + `<circle cx="${f1(x + w * .64)}" cy="${f1(y + h * .38)}" r="${f1(w * .22)}" fill="${st.accent}"/>` + rc(x + w * .58, y + h * .64, w * .42, h * .36, '#1E2024');
  } else {
    g += rc(x, y, w, h, gV('#9FC3D9', '#F1DDB8'));
    g += pth(`M${f1(x)} ${f1(y + h * .62)}L${f1(x + w * .28)} ${f1(y + h * .32)}L${f1(x + w * .5)} ${f1(y + h * .55)}L${f1(x + w * .72)} ${f1(y + h * .28)}L${f1(x + w)} ${f1(y + h * .58)}V${f1(y + h)}H${f1(x)}Z`, '#6E8296') + rc(x, y + h * .72, w, h * .28, '#5F7A4C');
  }
  return g;
}
function frameArt(c, X0, X1, Y0, Y1, kind) {
  const st = c.st, a = P(X0, Y1, .03), b = P(X1, Y0, .03), w = b[0] - a[0], h = b[1] - a[1], m = Math.max(1.3, w * .05);
  let g = rc(a[0] + 1.6, a[1] + 2.6, w, h, '#000', 'opacity=".1"') + rc(a[0] + .8, a[1] + 1.3, w, h, '#000', 'opacity=".1"');
  g += rc(a[0], a[1], w, h, gV(shade(st.frame, .18), shade(st.frame, -.12))) + rc(a[0] + m, a[1] + m, w - 2 * m, h - 2 * m, '#F8F5EE');
  g += artInner(c, a[0] + m + w * .07, a[1] + m + h * .07, w - 2 * m - w * .14, h - 2 * m - h * .14, kind);
  g += ln([a[0] + m, a[1] + m + .4], [a[0] + w - m, a[1] + m + .4], '#000', .7, 'opacity=".14"');
  return g + poly([[a[0] + w * .55, a[1]], [a[0] + w * .75, a[1]], [a[0] + w * .42, a[1] + h], [a[0] + w * .22, a[1] + h]], '#FFFFFF', 'opacity=".07"');
}
function tilePat(col, grout, kind = 'subway') {
  return defOnce('tp' + kind + col + grout, id => {
    const t = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${col}"/><rect x="${x}" y="${y}" width="${w}" height=".45" fill="#FFFFFF" opacity=".45"/>`;
    return kind === 'square'
      ? `<pattern id="${id}" width="7.5" height="7.5" patternUnits="userSpaceOnUse" x="100" y="50"><rect width="7.5" height="7.5" fill="${grout}"/>${t(.3, .3, 6.9, 6.9)}</pattern>`
      : `<pattern id="${id}" width="15" height="7.6" patternUnits="userSpaceOnUse" x="100" y="50"><rect width="15" height="7.6" fill="${grout}"/>${t(.3, .3, 6.9, 3.2)}${t(7.8, .3, 6.9, 3.2)}${t(-3.45, 4.1, 6.9, 3.2)}${t(4.05, 4.1, 6.9, 3.2)}${t(11.55, 4.1, 6.9, 3.2)}</pattern>`;
  });
}
function brickFill(c) {
  const w = c.wall, m = shade(w, .2);
  return defOnce('brick' + w, id => {
    const b = (x, y, k) => `<rect x="${x}" y="${y}" width="10.8" height="4.1" fill="${shade(w, k)}"/>`;
    return `<pattern id="${id}" width="23.2" height="9.4" patternUnits="userSpaceOnUse" x="100" y="50"><rect width="23.2" height="9.4" fill="${m}"/>${b(.4, .3, -.05)}${b(12, .3, .05)}${b(-5.4, 5, .02)}${b(6.2, 5, -.08)}${b(17.8, 5, 0)}</pattern>`;
  });
}

/* ---- Zemin ---- */
function floorLayer(c) {
  const { fl, R } = c, Q = (X0, X1, z0, z1) => [P(X0, 0, z0), P(X1, 0, z0), P(X1, 0, z1), P(X0, 0, z1)];
  let g = poly(Q(0, RW, 0, 4.3), fl.c);
  if (fl.t === 'plank') {
    const deck = c.balcony || fl === FLOORS['Ahşap deck'], n = deck ? 15 : 22, w = RW / n, seam = shade(fl.c, -.34);
    for (let i = 0; i < n; i++) {
      const X0 = i * w, X1 = X0 + w; let z = -R() * 1.3;
      while (z < 4.3) {
        const z2 = Math.min(4.3, z + (deck ? 1.6 : 1.05) + R() * 1.3), za = Math.max(0, z), tone = shade(fl.c, (R() - .5) * .17);
        g += poly(Q(X0, X1, za, z2), tone);
        if (R() > .3) { const gx = X0 + w * (.25 + R() * .5); g += ln(P(gx, 0, za + .15), P(gx + (R() - .5) * .04, 0, z2 - .1), shade(tone, -.13), .4, 'opacity=".55"'); }
        if (z > 0) g += ln(P(X0, 0, z), P(X1, 0, z), seam, .5);
        z = z2;
      }
      if (i) g += ln(P(X0, 0, 0), P(X0, 0, 4.3), seam, deck ? 1.1 : .45, deck ? '' : 'opacity=".8"');
    }
  } else if (fl.t === 'tile') {
    const gr = shade(fl.c, -.14);
    for (let X = .6; X < RW; X += .6) g += ln(P(X, 0, 0), P(X, 0, 4.3), gr, .5);
    for (let z = .6; z < 4.3; z += .6) g += ln(P(0, 0, z), P(RW, 0, z), gr, .5);
  } else if (fl.t === 'marble') {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) g += poly(Q(i, i + 1, j * .9, j * .9 + .9), shade(fl.c, (R() - .5) * .05));
    for (let i = 1; i < 4; i++) g += ln(P(i, 0, 0), P(i, 0, 4.3), shade(fl.c, -.1), .4);
    for (let j = 1; j < 5; j++) g += ln(P(0, 0, j * .9), P(RW, 0, j * .9), shade(fl.c, -.1), .4);
    const smooth = p => p.reduce((d, q, i) => i === 0 ? `M${f1(q[0])} ${f1(q[1])}` : i === p.length - 1 ? d + `T${f1(q[0])} ${f1(q[1])}` : d + `Q${f1(q[0])} ${f1(q[1])} ${f1((q[0] + p[i + 1][0]) / 2)} ${f1((q[1] + p[i + 1][1]) / 2)}`, '');
    for (let k = 0; k < 9; k++) { const X = R() * RW, z = R() * 4.2, [x, y] = P(X, 0, z), r = (.4 + R() * .7) * sc(z); g += el(x, y, r, r * EYE / (CAMZ - z), rG('#9E978D', .07)); }
    for (let k = 0; k < 6; k++) {
      let X = -.3 + R() * 1.6, z = R() * 4.2; const pts = [P(X, 0, z)], dir = (R() - .5) * .5;
      for (let s = 0; s < 7; s++) { X += .3 + R() * .35; z += dir + (R() - .5) * .3; pts.push(P(X, 0, z)); }
      g += pth(smooth(pts), 'none', `stroke="#ADA59A" stroke-width=".8" opacity=".38" stroke-linecap="round"`) + pth(smooth(pts.map((p, i) => [p[0] + 2 + i * .4, p[1] + .8])), 'none', `stroke="#C8C1B6" stroke-width=".4" opacity=".5"`);
    }
  } else if (fl.t === 'terrazzo') {
    const cs = ['#C2683F', '#7C8C6E', '#8E8A84', '#D9A441', '#FFFFFF', '#5E6B7A'];
    for (let k = 0; k < 380; k++) { const X = R() * RW, z = R() * 4.3, [x, y] = P(X, 0, z), r = (.004 + R() * R() * .022) * sc(z); g += el(x, y, r * (.8 + R() * .7), r * EYE / (CAMZ - z) * (.7 + R() * .6), cs[k % 6], 'opacity=".8"'); }
  } else {
    for (let k = 0; k < 9; k++) { const X = R() * RW, z = R() * 4, [x, y] = P(X, 0, z), s = sc(z), r = (.5 + R() * .8) * s; g += el(x, y, r, r * EYE / (CAMZ - z), rG(R() > .5 ? '#FFFFFF' : '#000000', .08), ''); }
  }
  g += poly(Q(0, RW, 0, 4.3), gVa('#000000', .14, 0));
  if (fl.t !== 'plank') { const [x, y] = P(2, 0, 2.4), s = sc(2.4); g += el(x, y, 1.6 * s, .5 * s, rG('#FFFFFF', .16)); }
  return g;
}
function rugFloor(c, X0, X1, z0, z1, kind = c.st.rug, col) {
  const st = c.st, Y = .012, Q = (a, b, c0, c1) => [P(a, Y, c0), P(b, Y, c0), P(b, Y, c1), P(a, Y, c1)];
  const base = col || (kind === 'pattern' ? mix(st.fabric2, '#F2E4CE', .55) : kind === 'stripe' ? '#EEE7DC' : mix(st.fabric, '#D8D0C4', .35));
  let g = shadow(X0 - .05, X1 + .05, z0, z1, .35) + poly(Q(X0, X1, z0, z1), gV(shade(base, -.06), shade(base, .04)));
  const fa = P(X0, Y, z1), fb = P(X1, 0, z1); g += rc(fa[0], fa[1], fb[0] - fa[0], fb[1] - fa[1] + .6, shade(base, -.22));
  if (kind === 'stripe') { for (let k = 1; k < 7; k++) { const z = z0 + (z1 - z0) * k / 7; g += poly(Q(X0 + .05, X1 - .05, z - .04, z + .04), k % 3 === 1 ? mix(st.fabric2, base, .3) : shade(base, -.14)); } }
  else if (kind === 'pattern') {
    const i1 = .1, i2 = .2;
    g += poly(Q(X0 + i1, X1 - i1, z0 + i1, z1 - i1), 'none', `stroke="${st.accent}" stroke-width="1.2"`) + poly(Q(X0 + i2, X1 - i2, z0 + i2, z1 - i2), 'none', `stroke="${shade(st.fabric2, -.1)}" stroke-width=".8"`);
    const n = 5, zc = (z0 + z1) / 2;
    for (let k = 0; k < n; k++) { const Xc = X0 + (X1 - X0) * (k + .5) / n, dd = Math.min(.18, (X1 - X0) / n * .4), dz = (z1 - z0) * .3; g += poly([P(Xc - dd, Y, zc), P(Xc, Y, zc - dz), P(Xc + dd, Y, zc), P(Xc, Y, zc + dz)], k % 2 ? st.accent : shade(st.fabric2, -.1)) + poly([P(Xc - dd * .4, Y, zc), P(Xc, Y, zc - dz * .4), P(Xc + dd * .4, Y, zc), P(Xc, Y, zc + dz * .4)], base); }
  } else g += poly(Q(X0 + .1, X1 - .1, z0 + .1, z1 - .1), 'none', `stroke="${shade(base, -.1)}" stroke-width=".7"`);
  if (kind !== 'plain') for (let X = X0 + .03; X < X1; X += .05) g += ln(P(X, 0, z1), P(X, 0, z1 + .06), shade(base, .08), .5);
  return g;
}
function roundRug(c, Xc, zc, r, cols) {
  let g = shadow(Xc - r, Xc + r, zc - r, zc + r, .3);
  cols.forEach((col, i) => { const rr = r * (1 - i * .22), [x] = P(Xc, 0, zc), f = P(Xc, 0, zc + rr), b = P(Xc, 0, zc - rr); g += el(x, (f[1] + b[1]) / 2 - .3, rr * sc(zc), (f[1] - b[1]) / 2, col); });
  return g;
}

/* ---- Mobilya ---- */
function sofa(c, X0, X1) {
  const { st, o } = c, f = st.fabric, lh = st.legs === 'metal' ? .13 : .1, a0 = X0 + .2, a1 = X1 - .2, z0 = .04, z1 = .96;
  const n = a1 - a0 > 1.5 ? 3 : 2, w = (a1 - a0) / n;
  let g = shadow(X0, X1, z0, z1) + legs4(c, X0 + .02, X1 - .02, z0, z1, lh, .05);
  g += box(X0, X1, lh, .84, z0, .3, shade(f, -.1));
  for (let i = 0; i < n; i++) g += cushion(a0 + i * w + .012, a0 + (i + 1) * w - .012, .4, .86, .2, .42, f);
  if (o.style === 'Klasik') for (let i = 0; i < n * 3; i++) for (let j = 0; j < 2; j++) { const [x, y] = P(a0 + (i + .5) * (a1 - a0) / (n * 3), .55 + j * .17, .42); g += `<circle cx="${f1(x)}" cy="${f1(y)}" r=".7" fill="${shade(f, -.3)}"/>`; }
  g += box(X0, a0, lh, .62, z0, z1, shade(f, -.03), { r: .05 }) + box(a1, X1, lh, .62, z0, z1, shade(f, -.03), { r: .05 });
  g += box(a0, a1, lh, .34, .3, z1 - .02, shade(f, -.12));
  for (let i = 0; i < n; i++) g += cushion(a0 + i * w + .008, a0 + (i + 1) * w - .008, .33, .48, .32, z1 - .01, f);
  const pc = [st.accent, mix(f, '#FFFFFF', .55), st.fabric2];
  [[a0 + .08, a0 + .46, 0], [(a0 + a1) / 2 - .17, (a0 + a1) / 2 + .17, 1], [a1 - .46, a1 - .08, 2]].forEach(([p0, p1, k]) => g += cushion(p0, p1, .46, .8, .42, .52, pc[k], .08));
  if (o.style === 'Bohem' || o.style === 'İskandinav') {
    const tc = mix(st.fabric2, '#FFFFFF', .3);
    g += poly([P(a1 - .01, .625, .45), P(X1 + .01, .625, .45), P(X1 + .01, .625, z1 + .01), P(a1 - .01, .625, z1 + .01)], shade(tc, .08));
    const a = P(a1 - .01, .625, z1 + .015), b = P(X1 + .01, .2, z1 + .015); g += rc(a[0], a[1], b[0] - a[0], b[1] - a[1], fold(tc, 3), 'rx="1"');
    for (let X = a1 + .01; X < X1; X += .04) g += ln(P(X, .2, z1 + .015), P(X, .15, z1 + .015), tc, .45);
  }
  return g;
}
function books(c, X, Y, z, n = 3) {
  const cols = ['#C6553B', '#2F5D7C', '#E2B04A', '#3E7B5E', '#EDE6DA', '#7A4E8C']; let g = '', y = Y;
  for (let k = 0; k < n; k++) { const w = .24 - k * .025, d = .17 - k * .01, dx = k % 2 ? .015 : -.01; g += box(X - w / 2 + dx, X + w / 2 + dx, y, y + .035, z - d / 2, z + d / 2, cols[(k + Math.round(X * 7)) % 6], { k: .02 }); y += .035; }
  return g;
}
function vase(c, X, Y, z, col, h = .26, branch = true) {
  const s = sc(z), [x, y] = P(X, Y, z); let g = '';
  if (branch) for (let k = -1; k <= 1; k++) { const ex = x + k * .1 * s, ey = y - h * s - .25 * s + Math.abs(k) * .05 * s; g += pth(`M${f1(x)} ${f1(y - h * s)}Q${f1(x + k * .02 * s)} ${f1(ey + .1 * s)} ${f1(ex)} ${f1(ey)}`, 'none', `stroke="#6B5640" stroke-width=".45"`); for (let i = 0; i < 4; i++) g += leaf(x + (ex - x) * (.4 + i * .18), y - h * s + (ey - y + h * s) * (.4 + i * .18), .045 * s, .02 * s, (k || 1) * 50 + i * 20, i, OLIVE_G); }
  return g + pth(`M${f1(x - .045 * s)} ${f1(y)}Q${f1(x - .085 * s)} ${f1(y - h * s * .5)} ${f1(x - .025 * s)} ${f1(y - h * s)}H${f1(x + .025 * s)}Q${f1(x + .085 * s)} ${f1(y - h * s * .5)} ${f1(x + .045 * s)} ${f1(y)}Z`, gH(shade(col, .16), shade(col, -.22)));
}
function bowl(c, X, Y, z, fruit = '#F3C632') {
  const s = sc(z), [x, y] = P(X, Y, z), r = .14 * s; let g = el(x, y - .07 * s, r, .02 * s, '#CFC8BC');
  [[-.05, -.085], [.045, -.09], [0, -.11], [-.085, -.07], [.08, -.07]].forEach(([dx, dy]) => g += `<circle cx="${f1(x + dx * s)}" cy="${f1(y + dy * s)}" r="${f1(.042 * s)}" fill="${rG2(shade(fruit, .4), shade(fruit, -.15), .35, .35)}"/>`);
  return g + pth(`M${f1(x - r)} ${f1(y - .07 * s)}A${f1(r)} ${f1(.075 * s)} 0 0 0 ${f1(x + r)} ${f1(y - .07 * s)}Z`, gH('#F8F5EF', '#D6CFC3'));
}
function coffeeTable(c) {
  const { st, o } = c; let g = '';
  if (['İskandinav', 'Japandi', 'Bohem'].includes(o.style)) {
    const zc = 1.8, r = o.style === 'Japandi' ? .48 : .4, Y = o.style === 'Japandi' ? .32 : .42, top = o.style === 'Bohem' ? '#C99A62' : st.wood;
    g += shadow(2 - r, 2 + r, zc - r, zc + r, .9);
    if (o.style === 'Japandi') g += cyl(2, zc, r * .55, 0, Y - .035, shade(st.wood, -.08));
    else [[-.6, -.5], [.6, -.5], [0, .78]].forEach(([dx, dz]) => g += ln(P(2 + dx * r * .7, Y, zc + dz * r * .7), P(2 + dx * r * .95, 0, zc + dz * r * .95), legC(st), .03 * sc(zc), 'stroke-linecap="round"'));
    g += disc(2, Y, zc, r, top, .04) + books(c, 1.84, Y, zc - .04, 2) + vase(c, 2.17, Y, zc - .06, st.accent === '#22211E' ? '#E8E2D8' : mix(st.accent, '#FFFFFF', .15), .2);
  } else {
    const X0 = 1.42, X1 = 2.58, z0 = 1.52, z1 = 2.04, Y = .4, top = o.style === 'Modern' ? '#ECEAE6' : o.style === 'Klasik' ? '#5B3420' : st.wood;
    g += shadow(X0, X1, z0, z1, .9) + legs4(c, X0, X1, z0, z1, Y - .04, o.style === 'Klasik' ? .07 : .03);
    if (o.style !== 'Klasik') g += box(X0 + .04, X1 - .04, .1, .125, z0 + .04, z1 - .04, o.style === 'Modern' ? st.metal : shade(st.wood, -.1));
    g += box(X0, X1, Y - .045, Y, z0, z1, top, o.style === 'Modern' ? { top: '#F5F3F0' } : {});
    g += books(c, 1.76, Y, 1.74, 3) + vase(c, 2.3, Y, 1.72, o.style === 'Klasik' ? '#D1A43F' : '#E9E4DA', .24);
  }
  return g;
}
function doorLines(c, X0, X1, Y0, Y1, z, n, kind) {
  const { st, o } = c, col = shade(st.cab, -.22), w = (X1 - X0) / n; let g = '';
  for (let i = 1; i < n; i++) g += ln(P(X0 + i * w, Y0, z), P(X0 + i * w, Y1, z), col, .6);
  if (kind === 'base') g += ln(P(X0, Y1 - .17, z), P(X1, Y1 - .17, z), col, .5);
  for (let i = 0; i < n; i++) {
    const xa = X0 + i * w, xb = xa + w;
    if (o.style === 'Klasik') { const a = P(xa + .06, Y1 - .06 - (kind === 'base' ? .17 : 0), z), b = P(xb - .06, Y0 + .06, z); g += rc(a[0], a[1], b[0] - a[0], b[1] - a[1], 'none', `stroke="${col}" stroke-width=".5"`); }
    if (o.style !== 'Modern') { const hy = kind === 'upper' ? Y0 + .08 : kind === 'tall' ? (Y0 + Y1) / 2 : Y1 - .085; g += kind === 'tall' ? ln(P(xb - .06, hy - .25, z + .02), P(xb - .06, hy + .25, z + .02), chrome(st), .02 * sc(z), 'stroke-linecap="round"') : ln(P(xa + w * .32, hy, z + .02), P(xb - w * .32, hy, z + .02), chrome(st), .016 * sc(z), 'stroke-linecap="round"'); }
  }
  if (o.style === 'Modern' && kind === 'base') g += ln(P(X0, Y1 - .02, z), P(X1, Y1 - .02, z), shade(st.cab, -.45), .9);
  return g;
}
function stool(c, X, z, Ys = .66) {
  const st = c.st, col = legC(st);
  let g = shadow(X - .2, X + .2, z - .2, z + .2, .8);
  [[-.15, -.15], [.15, -.15], [-.15, .15], [.15, .15]].forEach(([dx, dz]) => g += ln(P(X + dx * .7, Ys, z + dz * .7), P(X + dx, 0, z + dz), col, .022 * sc(z + dz), 'stroke-linecap="round"'));
  g += ln(P(X - .16, .24, z + .13), P(X + .16, .24, z + .13), col, .016 * sc(z));
  return g + disc(X, Ys, z, .19, st.legs === 'metal' ? shade(st.fabric, -.05) : st.wood, .05);
}
function bistroChair(c, X, z, side) {
  const st = c.st, col = st.legs === 'metal' ? st.metal : st.wood, bx = side < 0 ? X - .23 : X + .19;
  let g = shadow(X - .22, X + .22, z - .22, z + .22, .7) + legs4(c, X - .2, X + .2, z - .2, z + .2, .44, .02);
  g += box(bx, bx + .04, .44, .96, z - .2, z + .2, col);
  for (let k = 1; k < 4; k++) g += ln(P(side < 0 ? bx + .04 : bx, .44 + k * .13, z - .2), P(side < 0 ? bx + .04 : bx, .44 + k * .13, z + .2), shade(col, -.25), .5);
  return g + cushion(X - .21, X + .21, .44, .5, z - .21, z + .21, mix(st.fabric2, '#FFFFFF', .15), .03);
}
function lantern(c, X, z, h = .42) {
  const s = sc(z), [x, y] = P(X, 0, z), w = .1 * s;
  let g = shadow(X - .12, X + .12, z - .12, z + .12, .6) + el(x, y - h * .4 * s, .38 * s, .32 * s, glow('#FFC861'), 'opacity=".75"');
  g += rc(x - w, y - h * s, 2 * w, h * s, '#FFF3D6', 'opacity=".28"') + rc(x - .02 * s, y - .16 * s, .04 * s, .13 * s, '#FBF6EA') + el(x, y - .19 * s, .012 * s + .3, .025 * s, '#FFD36B');
  g += rc(x - w, y - h * s, 2 * w, h * s, 'none', `stroke="#2E2B27" stroke-width="${f1(.012 * s + .3)}"`) + poly([[x - w * 1.15, y - h * s], [x + w * 1.15, y - h * s], [x, y - h * s - .07 * s]], '#2E2B27');
  return g + pth(`M${f1(x - w * .5)} ${f1(y - h * s - .05 * s)}Q${f1(x)} ${f1(y - h * s - .2 * s)} ${f1(x + w * .5)} ${f1(y - h * s - .05 * s)}`, 'none', 'stroke="#2E2B27" stroke-width=".5"');
}

/* ---- Oda kabuğu: tavan, duvarlar, zemin, süpürgelik, AO ---- */
function shell(c) {
  const { o, wall, balcony } = c; let g = '';
  const ceil = [P(0, RH, 4.3), P(RW, RH, 4.3), P(RW, RH, 0), P(0, RH, 0)];
  if (balcony) { g += poly(ceil, gV('#7A5A3F', '#B08A66')); for (let X = .07; X < RW; X += .14) g += ln(P(X, RH, 0), P(X, RH, 4.3), '#5E4330', .55, 'opacity=".55"'); }
  else g += poly(ceil, gV('#D9D3CA', '#F6F3EE'));
  g += poly([P(0, 0, 4.3), P(0, RH, 4.3), P(0, RH, 0), P(0, 0, 0)], gH(shade(wall, -.22), shade(wall, -.06)));
  g += poly([P(RW, 0, 0), P(RW, RH, 0), P(RW, RH, 4.3), P(RW, 0, 4.3)], gH(shade(wall, -.1), shade(wall, -.28)));
  if (balcony) g += outView(100, 50, 200, 132, c.R, 'garden');
  else {
    g += rc(100, 50, 200, 130, o.style === 'Endüstriyel' && o.room !== 'Banyo' ? brickFill(c) : wall) + rc(100, 50, 200, 130, rG('#FFFFFF', .2, 0, .58, .3, .7));
    if (o.style === 'Klasik') {
      const hi = shade(wall, .3), lo = shade(wall, -.22);
      const panel = (X0, X1, Y0, Y1) => { const a = P(X0, Y1, 0), b = P(X1, Y0, 0); return rc(a[0] + .6, a[1] + .6, b[0] - a[0], b[1] - a[1], 'none', `stroke="${hi}" stroke-width="1"`) + rc(a[0], a[1], b[0] - a[0], b[1] - a[1], 'none', `stroke="${lo}" stroke-width=".9"`); };
      for (let k = 0; k < 4; k++) { const X0 = .17 + k * .93; g += panel(X0, X0 + .8, .22, .8) + panel(X0, X0 + .8, 1.1, 2.3); }
      const r0 = P(0, .97, 0), r1 = P(RW, .92, 0); g += rc(r0[0], r0[1], r1[0] - r0[0], r1[1] - r0[1], gV(hi, lo));
      g += rc(100, 50, 200, 4.5, gV(shade(wall, .3), shade(wall, -.18))) + poly([P(0, RH, 0), P(0, RH, 4.3), P(0, RH - .1, 4.3), P(0, RH - .1, 0)], shade(wall, .06)) + poly([P(RW, RH, 0), P(RW, RH, 4.3), P(RW, RH - .1, 4.3), P(RW, RH - .1, 0)], shade(wall, -.06));
    }
  }
  g += floorLayer(c);
  if (!balcony) {
    const bb = lum(wall) < .35 || o.style === 'Endüstriyel' ? shade(wall, -.15) : '#F4F1EB', bh = o.style === 'Klasik' ? .14 : .08;
    g += poly([P(0, 0, 0), P(0, bh, 0), P(0, bh, 4.3), P(0, 0, 4.3)], shade(bb, -.12)) + poly([P(RW, 0, 0), P(RW, bh, 0), P(RW, bh, 4.3), P(RW, 0, 4.3)], shade(bb, -.2));
    const a = P(0, bh, 0), b = P(RW, 0, 0); g += rc(a[0], a[1], b[0] - a[0], b[1] - a[1], gV(shade(bb, .06), shade(bb, -.08)));
    [[.9, 1.4], [3.1, 1.4], [.9, 3], [3.1, 3]].forEach(([X, z]) => { const [x, y] = P(X, RH, z), s = sc(z); g += el(x, y + .02 * s, .3 * s, .1 * s, glow('#FFF6DE'), 'opacity=".7"') + el(x, y, .065 * s, .02 * s, '#FFFDF6', 'stroke="#D8D2C8" stroke-width=".4"'); });
    g += soft(P(0, 0, 0), P(RW, 0, 0), 9) + soft(P(0, 0, 0), P(0, RH, 0), 9, .8) + soft(P(RW, 0, 0), P(RW, RH, 0), 9, .8) + soft(P(0, RH, 0), P(RW, RH, 0), 7, .6);
  }
  return g + soft(P(0, 0, 0), P(0, 0, 4.3), 12) + soft(P(RW, 0, 0), P(RW, 0, 4.3), 12) + soft(P(0, RH, 0), P(0, RH, 4.3), 8, .5) + soft(P(RW, RH, 0), P(RW, RH, 4.3), 8, .5);
}

const DRAW = {
  'Salon'(c) {
    const { st, o } = c;
    const W = winBack(c, 2.9, 3.62, .82, 2.3);
    const big = { 'Klasik': 'landscape', 'Modern': 'abstract', 'Japandi': 'leaf', 'Endüstriyel': 'abstract', 'Bohem': 'sun' }[o.style] || 'arch';
    let g = W.wall + curtainsBack(c, 2.9, 3.62) + frameArt(c, 1.5, 2.4, 1.15, 1.75, big) + frameArt(c, 1.06, 1.38, 1.27, 1.67, big === 'leaf' ? 'arch' : 'leaf');
    g += W.refl + rugFloor(c, .65, 3.35, .78, 2.75) + W.patch;
    if (o.style !== 'Klasik' && o.style !== 'Bohem') g += floorLamp(c, .42, .34);
    g += sofa(c, .95, 3.05);
    g += plant(c, 3.6, .58, 1.45, { 'Bohem': 'palm', 'Modern': 'snake', 'Japandi': 'olive', 'Klasik': 'palm' }[o.style] || 'fig', potCol(c));
    g += coffeeTable(c);
    if (o.style === 'İskandinav' || o.style === 'Bohem') g += shadow(2.75, 3.3, 2.2, 2.7, .6) + cyl(3.02, 2.45, .23, 0, .38, o.style === 'Bohem' ? '#C9A070' : mix(st.fabric2, '#FFFFFF', .25));
    if (st.plants > 1) g += plant(c, .34, 2.5, .95, o.style === 'Bohem' ? 'fig' : 'snake', potCol(c, 1));
    if (st.plants > 2) g += hangingPlant(c, .72, 1.1);
    return g + pendant(c, 2, 1.75, 1.95) + W.beam;
  },
  'Mutfak'(c) {
    const { st, o } = c, cab = st.cab;
    const tile = o.style === 'Bohem' ? '#3A8F80' : o.style === 'Japandi' ? '#E6DED2' : o.style === 'Endüstriyel' ? '#F1F0EC' : '#F7F5F1';
    const sp0 = P(.78, 1.52, 0), sp1 = P(RW, .9, 0);
    let g = rc(sp0[0], sp0[1], sp1[0] - sp0[0], sp1[1] - sp0[1], tilePat(tile, o.style === 'Endüstriyel' ? '#55575B' : shade(tile, -.16)));
    const W = winBack(c, 2.22, 3.22, 1.0, 2.12, { transom: false });
    g += W.wall + W.refl + W.patch;
    g += box(.78, 1.98, 1.52, 2.34, 0, .34, cab) + doorLines(c, .78, 1.98, 1.52, 2.34, .34, 2, 'upper');
    const u0 = P(.78, 1.52, 0), u1 = P(1.98, 1.12, 0); g += rc(u0[0], u0[1], u1[0] - u0[0], u1[1] - u0[1], gVa('#FFF0C8', .55, 0));
    [1.52, 1.9].forEach((Y, k) => {
      g += box(3.38, 3.98, Y - .035, Y, 0, .26, st.wood);
      if (k === 0) { for (let i = 0; i < 4; i++) g += cyl(3.5 + i * .12, .12, .045, Y, Y + .14 + (i % 2) * .04, i % 2 ? '#E9E2D6' : '#F4F1EA'); }
      else { g += plant(c, 3.55, .13, .22, 'bush', potCol(c), Y) + cyl(3.82, .12, .05, Y, Y + .12, '#D9CBB5'); }
    });
    g += box(.04, .78, 0, 2.34, 0, .62, cab) + doorLines(c, .04, .78, 0, 2.34, .62, 1, 'tall') + ln(P(.04, 1.35, .62), P(.78, 1.35, .62), shade(cab, -.22), .6);
    g += box(.78, RW - .02, 0, .1, 0, .53, '#1E1F22', { noTop: true }) + box(.78, RW - .02, .1, .86, 0, .58, cab) + doorLines(c, .78, RW - .02, .1, .86, .58, 5, 'base');
    const ov0 = P(1.02, .66, .585), ov1 = P(1.58, .16, .585); g += rc(ov0[0], ov0[1], ov1[0] - ov0[0], ov1[1] - ov0[1], gV('#2C2E33', '#141518'), 'rx="1"') + rc(ov0[0] + 2, ov0[1] + 3, ov1[0] - ov0[0] - 4, (ov1[1] - ov0[1]) * .55, '#3A2A1E', 'opacity=".8"');
    g += box(.76, RW, .86, .9, 0, .63, st.counter, { k: .03 }) + poly([P(1.02, .901, .1), P(1.6, .901, .1), P(1.6, .901, .5), P(1.02, .901, .5)], '#141518');
    const fa = [[2.72, .9, .08], [2.72, 1.24, .08], [2.72, 1.29, .16], [2.72, 1.22, .27]].map(p => P(...p)); g += pl(fa, chrome(st), .025 * sc(.15));
    g += poly([P(2.45, .902, .14), P(3.0, .902, .14), P(3.0, .902, .5), P(2.45, .902, .5)], shade(st.counter, -.25));
    g += plant(c, 3.75, .3, .3, 'bush', potCol(c, 1), .9) + vase(c, 1.85, .9, .25, '#E7E1D5', .16, false);
    const bb0 = P(3.4, 1.28, .06), bb1 = P(3.62, .9, .06); g += rc(bb0[0], bb0[1], bb1[0] - bb0[0], bb1[1] - bb0[1], gV(shade(st.wood, .1), shade(st.wood, -.1)), `rx="${f1(.04 * sc(.06))}"`);
    const X0 = 1.08, X1 = 2.92, z0 = 1.55, z1 = 2.25;
    g += shadow(X0, X1, z0, z1) + box(X0, X1, 0, .88, z0, z1 - .06, o.style === 'Endüstriyel' ? cab : shade(cab, -.04));
    if (['Japandi', 'Bohem', 'İskandinav'].includes(o.style)) for (let X = X0 + .08; X < X1; X += .08) g += ln(P(X, .02, z1 - .06), P(X, .86, z1 - .06), shade(o.style === 'İskandinav' ? cab : st.wood, -.12), .4);
    else g += doorLines(c, X0, X1, 0, .88, z1 - .06, 3, 'base');
    g += box(X0 - .05, X1 + .05, .88, .92, z0 - .03, z1 + .04, st.counter, { k: .03 }) + bowl(c, 1.72, .92, 1.88) + vase(c, 2.4, .92, 1.84, '#E9E4DA', .25);
    g += stool(c, 1.55, 2.62) + stool(c, 2.45, 2.62);
    return g + pendant(c, 1.55, 1.9, 1.72) + pendant(c, 2.45, 1.9, 1.72) + W.beam;
  },
  'Banyo'(c) {
    const { st, o, wall } = c, tile = mix(wall, '#FFFFFF', .62), gr = shade(tile, -.13), tp = tilePat(tile, gr, 'square'), ch = chrome(st);
    let a = P(0, 1.2, 0), b = P(2.7, 0, 0), g = rc(a[0], a[1], b[0] - a[0], b[1] - a[1], tp);
    a = P(2.7, RH, 0); b = P(RW, 0, 0); g += rc(a[0], a[1], b[0] - a[0], b[1] - a[1], tp);
    const side = (X, Y1, z0, z1, k) => {
      let s = poly([P(X, 0, z0), P(X, Y1, z0), P(X, Y1, z1), P(X, 0, z1)], X ? gH(shade(tile, -.1), shade(tile, -.26)) : gH(shade(tile, -.22), shade(tile, -.06)));
      for (let z = z0 + .15; z < z1; z += .15) s += ln(P(X, 0, z), P(X, Y1, z), gr, .45);
      for (let Y = .15; Y < Y1; Y += .15) s += ln(P(X, Y, z0), P(X, Y, z1), gr, .45);
      return s;
    };
    g += side(0, 1.2, 0, 4.3) + side(RW, RH, 0, 1.2) + side(RW, 1.2, 1.2, 4.3);
    g += soft(P(0, 0, 0), P(RW, 0, 0), 9) + soft(P(0, 0, 0), P(0, 0, 4.3), 12) + soft(P(RW, 0, 0), P(RW, 0, 4.3), 12);
    const n0 = P(3.05, 1.36, 0), n1 = P(3.62, 1.02, 0); g += rc(n0[0], n0[1], n1[0] - n0[0], n1[1] - n0[1], shade(tile, -.3)) + rc(n0[0] + 1, n0[1] + 1.4, n1[0] - n0[0] - 1, n1[1] - n0[1] - 1.4, shade(tile, -.12));
    ['#F2EEE6', st.fabric2, '#E9C46A'].forEach((col, i) => { const p = P(3.15 + i * .15, 1.02, -.04), s = sc(-.04); g += rc(p[0] - .03 * s, p[1] - (.18 - i * .03) * s, .06 * s, (.18 - i * .03) * s, gH(shade(col, .1), shade(col, -.2)), 'rx=".8"'); });
    if (['İskandinav', 'Japandi', 'Bohem'].includes(o.style)) {
      const [x, y] = P(1.0, 1.56, 0), r = .36 * 50;
      g += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 1.45)}" fill="${glow('#FFF4DA')}"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${gV(mix(wall, '#FFFFFF', .7), mix(wall, '#FFFFFF', .35))}" stroke="${st.frame}" stroke-width="2"/>` + pth(`M${f1(x - r * .55)} ${f1(y - r * .2)}L${f1(x - r * .1)} ${f1(y - r * .7)}`, 'none', 'stroke="#FFFFFF" stroke-width="2.4" opacity=".55" stroke-linecap="round"');
    } else {
      const m0 = P(.6, 1.98, 0), m1 = P(1.4, 1.12, 0);
      g += rc(m0[0] - 6, m0[1] - 6, m1[0] - m0[0] + 12, m1[1] - m0[1] + 12, glow('#FFF4DA')) + rc(m0[0], m0[1], m1[0] - m0[0], m1[1] - m0[1], gV(mix(wall, '#FFFFFF', .7), mix(wall, '#FFFFFF', .35)), `stroke="${st.frame}" stroke-width="${o.style === 'Klasik' ? 3 : 1.6}"`) + pth(`M${f1(m0[0] + 6)} ${f1(m0[1] + 18)}L${f1(m0[0] + 20)} ${f1(m0[1] + 4)}`, 'none', 'stroke="#FFFFFF" stroke-width="2.4" opacity=".5" stroke-linecap="round"');
    }
    const t0 = P(2.43, 1.28, .03), t1 = P(2.63, .74, .03);
    g += `<circle cx="${f1((t0[0] + t1[0]) / 2)}" cy="${f1(t0[1] - 1)}" r="2.2" fill="none" stroke="${ch}" stroke-width=".8"/>` + rc(t0[0], t0[1], t1[0] - t0[0], t1[1] - t0[1], fold(st.fabric2, 2.5), 'rx="1.2"') + ln([t0[0], t0[1] + 4], [t1[0], t0[1] + 4], shade(st.fabric2, -.25), .5);
    g += rugFloor(c, .5, 1.5, .78, 1.3, 'plain', mix(st.fabric2, '#FFFFFF', .55));
    const vc = st.legs === 'metal' ? st.cab : st.wood;
    g += shadow(.4, 1.6, 0, .5, .45) + box(.4, 1.6, .42, .82, 0, .48, vc) + ln(P(1.0, .42, .48), P(1.0, .82, .48), shade(vc, -.25), .6);
    [[.7, .64], [1.3, .64]].forEach(([X, Y]) => g += ln(P(X - .1, Y, .5), P(X + .1, Y, .5), ch, 1.1, 'stroke-linecap="round"'));
    g += box(.38, 1.62, .82, .85, 0, .5, '#F6F4F0') + cyl(1.0, .26, .19, .85, .99, '#FBFAF8') + el(P(1, .99, .26)[0], P(1, .99, .26)[1], .15 * sc(.26), .012 * sc(.26), '#D7D2CA');
    g += pl([P(1.0, 1.1, 0), P(1.0, 1.1, .2), P(1.0, 1.05, .22)], ch, 1.3) + plant(c, .56, .22, .24, 'bush', potCol(c), .85) + cyl(1.42, .2, .04, .85, 1.0, '#E9C46A');
    g += shadow(1.92, 2.38, 0, .58, .45) + box(1.95, 2.35, .24, .4, 0, .52, '#FAFAF7', { r: .07 }) + disc(2.15, .41, .3, .19, '#FFFFFF', .02);
    const fp0 = P(2.08, 1.08, .01), fp1 = P(2.22, .96, .01); g += rc(fp0[0], fp0[1], fp1[0] - fp0[0], fp1[1] - fp0[1], ch, 'rx=".6"');
    g += ln(P(2.85, .002, .95), P(3.9, .002, .95), '#8E9297', 1.2) + ln(P(3.4, 2.25, 0), P(3.4, 2.25, .42), ch, 1.1) + disc(3.4, 2.22, .45, .14, shade(ch, -.1), .01);
    g += poly([P(2.7, .02, 0), P(2.7, 2.02, 0), P(2.7, 2.02, 1.1), P(2.7, .02, 1.1)], '#D6EEF2', 'opacity=".25"') + ln(P(2.7, .02, 1.1), P(2.7, 2.02, 1.1), '#FFFFFF', 1, 'opacity=".8"') + ln(P(2.7, 2.02, 0), P(2.7, 2.02, 1.1), '#FFFFFF', .8, 'opacity=".7"');
    g += poly([P(2.7, 1.8, .2), P(2.7, 2.0, .38), P(2.7, .6, 1.0), P(2.7, .4, .82)], '#FFFFFF', 'opacity=".16"') + ln(P(2.7, 2.0, .55), P(RW, 2.0, .55), ch, .8);
    return g + plant(c, .24, 1.35, .85, 'snake', potCol(c, 1));
  },
  'Yatak Odası'(c) {
    const { st, o } = c, W = winSide(c, 1.1, 2.4, .78, 2.3);
    const kind = { 'Klasik': 'landscape', 'Modern': 'abstract', 'Japandi': 'leaf', 'Endüstriyel': 'abstract', 'Bohem': 'sun' }[o.style] || 'arch';
    let g = W.wall + curtainsSide(c, 1.1, 2.4) + frameArt(c, 1.56, 2.44, 1.38, 1.92, kind);
    const hb = st.head, H = o.style === 'Japandi' ? .98 : 1.22;
    if (o.style === 'Klasik') { const a = P(.92, H, .09), b = P(3.08, 0, .09), r = (b[0] - a[0]) * .18; g += pth(`M${f1(a[0])} ${f1(b[1])}V${f1(a[1] + r)}Q${f1(a[0])} ${f1(a[1])} ${f1(a[0] + r)} ${f1(a[1])}H${f1(b[0] - r)}Q${f1(b[0])} ${f1(a[1])} ${f1(b[0])} ${f1(a[1] + r)}V${f1(b[1])}Z`, lit(hb, .06)); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { const [x, y] = P(1.08 + i * .23, .62 + j * .14, .09); g += `<circle cx="${f1(x)}" cy="${f1(y)}" r=".7" fill="${shade(hb, -.28)}"/>`; } }
    else { g += box(.92, 3.08, 0, H, 0, .09, hb); for (let X = 1.0; X < 3.06; X += o.style === 'Japandi' ? .07 : .2) g += ln(P(X, .02, .09), P(X, H - .02, .09), shade(hb, -.16), o.style === 'Japandi' ? .45 : .6); }
    [[.3, .82], [3.18, 3.7]].forEach(([a, b]) => { g += shadow(a, b, .02, .45, .7) + legs4(c, a, b, .02, .45, .14, .03) + box(a, b, .14, .56, .02, .45, st.wood) + ln(P(a + .03, .36, .45), P(b - .03, .36, .45), shade(st.wood, -.25), .5) + ln(P((a + b) / 2 - .06, .46, .46), P((a + b) / 2 + .06, .46, .46), chrome(st), 1); g += tableLamp(c, (a + b) / 2, .56, .22, o.style === 'Bohem' ? '#C7784B' : o.style === 'Modern' ? '#2B2D31' : '#E9E2D6'); });
    g += rugFloor(c, .55, 3.45, 1.25, 3.3) + W.patch;
    const frame = st.legs === 'metal' ? '#2C2C2E' : st.wood;
    g += shadow(.95, 3.05, .1, 2.2) + legs4(c, .98, 3.02, .1, 2.15, .1, .05) + box(.98, 3.02, .1, .34, .09, 2.15, frame);
    g += box(1.0, 3.0, .34, .54, .1, 2.12, '#F7F5F1', { r: .03 });
    g += cushion(1.1, 1.93, .5, .84, .12, .38, '#FBFAF7', .07) + cushion(2.07, 2.9, .5, .84, .12, .38, '#FBFAF7', .07);
    g += cushion(1.36, 1.76, .52, .8, .38, .5, st.accent, .07) + cushion(1.8, 2.2, .52, .78, .4, .52, mix(st.fabric, '#FFFFFF', .5), .07) + cushion(2.24, 2.64, .52, .8, .38, .5, st.fabric2, .07);
    g += poly([P(.98, .6, .74), P(3.02, .6, .74), P(3.05, .6, 2.2), P(.95, .6, 2.2)], shade(st.fabric, .08)) + poly([P(.99, .605, .74), P(3.01, .605, .74), P(3.01, .605, .92), P(.99, .605, .92)], '#FAF8F4');
    for (let k = 0; k < 3; k++) g += pl([P(1.2 + k * .6, .61, 1.1), P(1.45 + k * .6, .61, 1.5), P(1.3 + k * .6, .61, 1.9)], shade(st.fabric, -.08), .6, 'opacity=".5"');
    const d0 = P(.95, .6, 2.2), d1 = P(3.05, .28, 2.2); g += rc(d0[0], d0[1], d1[0] - d0[0], d1[1] - d0[1], lit(st.fabric, .08), 'rx="2"');
    g += poly([P(.97, .612, 1.55), P(3.03, .612, 1.55), P(3.06, .612, 1.9), P(.94, .612, 1.9)], st.fabric2);
    const t0 = P(.93, .612, 2.22), t1 = P(3.07, .44, 2.22); g += rc(t0[0], t0[1], t1[0] - t0[0], t1[1] - t0[1], lit(st.fabric2, .1), 'rx="1.5"') + ln([t0[0], t0[1] + 1.4], [t1[0], t0[1] + 1.4], shade(st.fabric2, .25), .5, 'opacity=".7"');
    for (let X = 1.0; X < 3.05; X += .06) g += ln(P(X, .44, 2.22), P(X, .4, 2.22), shade(st.fabric2, .1), .5);
    if (st.plants > 1) g += plant(c, 3.68, 2.75, 1.25, o.style === 'Bohem' ? 'palm' : 'fig', potCol(c));
    if (o.style === 'Klasik') g += pendant(c, 2, 1.5, 2.05);
    return g + W.beam;
  },
  'Çocuk Odası'(c) {
    const { st, o } = c, cols = ['#F6B82B', '#4E9BE0', '#F2542D', '#3FB37F', '#F28CA6'];
    const a0 = P(.28, 0, 0), a1 = P(2.06, 0, 0), top = P(0, 1.6, 0)[1], r = (a1[0] - a0[0]) / 2;
    let g = pth(`M${f1(a0[0])} ${f1(a0[1])}V${f1(top + r)}A${f1(r)} ${f1(r)} 0 0 1 ${f1(a1[0])} ${f1(top + r)}V${f1(a1[1])}Z`, mix(st.accent, '#FFFFFF', .5));
    const bp = []; for (let k = 0; k <= 12; k++) { const t = k / 12; bp.push(P(.15 + 3.7 * t, 2.32 - .22 * 4 * t * (1 - t), .02)); }
    g += pl(bp, '#6B5B4A', .5);
    for (let k = 0; k < 12; k++) { const p = bp[k], q = bp[k + 1], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 9]; g += poly([[p[0] + .8, p[1]], [q[0] - .8, q[1]], m], cols[k % 5]) + poly([[p[0] + .8, p[1]], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], m], '#FFFFFF', 'opacity=".15"'); }
    const W = winBack(c, 2.64, 3.48, 1.0, 1.96);
    g += W.wall + curtainsBack(c, 2.64, 3.48) + W.patch;
    const cf = st.cab === '#33363B' ? '#3A3D42' : '#F3EFE8', X0 = 2.5, X1 = 3.78, Y1 = .8, z1 = .38;
    g += shadow(X0, X1, 0, z1, .7) + box(X0, X1, 0, Y1, 0, z1, cf);
    const t = .025, cw = (X1 - X0 - t * 4) / 3, chh = (Y1 - t * 3) / 2;
    for (let rr = 0; rr < 2; rr++) for (let k = 0; k < 3; k++) {
      const xa = X0 + t + k * (cw + t), ya = t + rr * (chh + t), o0 = P(xa, ya + chh, z1), o1 = P(xa + cw, ya, z1);
      g += rc(o0[0], o0[1], o1[0] - o0[0], o1[1] - o0[1], shade(cf, -.32));
      const i0 = P(xa, ya + chh, .03), i1 = P(xa + cw, ya, .03); g += rc(i0[0], i0[1], i1[0] - i0[0], i1[1] - i0[1], shade(cf, -.12));
      const idx = rr * 3 + k;
      if (idx === 1 || idx === 5) { for (let i = 0; i < 5; i++) g += box(xa + .03 + i * .055, xa + .075 + i * .055, ya, ya + chh * (.62 + (i % 3) * .1), .08, z1 - .05, cols[(i + idx) % 5], { k: .03 }); }
      else if (idx !== 4) { const bc = cols[(idx + 2) % 5]; g += box(xa + .02, xa + cw - .02, ya, ya + chh * .82, .05, z1 - .02, mix(bc, '#FFFFFF', .2)); const [hx, hy] = P(xa + cw / 2, ya + chh * .62, z1 - .02); g += el(hx, hy, .05 * sc(z1), .018 * sc(z1), shade(bc, -.4)); }
      else { const [bx, by] = P(xa + cw / 2, ya + .1, .2), s = sc(.2); g += `<circle cx="${f1(bx)}" cy="${f1(by)}" r="${f1(.1 * s)}" fill="${rG2('#FF9B7A', '#D9431E', .35, .35)}"/>`; }
    }
    g += plant(c, 2.72, .18, .28, 'bush', potCol(c), Y1) + tableLamp(c, 3.5, Y1, .18, '#F2EEE6');
    g += roundRug(c, 2.4, 2.05, .78, [mix(cols[1], '#FFFFFF', .55), mix(cols[0], '#FFFFFF', .45), mix(cols[4], '#FFFFFF', .4), '#FBF8F2']);
    const bx0 = .32, bx1 = 2.02, bz0 = .06, bz1 = 1.02, H = 1.28, pk = 1.74, zm = (bz0 + bz1) / 2, wd = st.wood, pw = .045 * sc(.5);
    g += shadow(bx0, bx1, bz0, bz1, .9);
    g += ln(P(bx0, 0, bz0), P(bx0, H, bz0), wd, pw) + ln(P(bx1, 0, bz0), P(bx1, H, bz0), wd, pw) + ln(P(bx0, H, bz0), P(bx1, H, bz0), wd, pw * .8);
    g += ln(P(bx0, H, bz0), P(bx0, pk, zm), wd, pw) + ln(P(bx1, H, bz0), P(bx1, pk, zm), wd, pw) + ln(P(bx0, pk, zm), P(bx1, pk, zm), shade(wd, -.1), pw);
    for (let k = 1; k < 10; k++) { const p = P(bx0 + (bx1 - bx0) * k / 10, pk - .03, zm), s = sc(zm); g += el(p[0], p[1], .07 * s, .07 * s, glow('#FFD27A'), 'opacity=".8"') + el(p[0], p[1], .012 * s, .016 * s, '#FFF1C4'); }
    g += box(bx0, bx1, .03, .14, bz0, bz1, wd) + box(bx0 + .03, bx1 - .03, .14, .3, bz0 + .02, bz1 - .02, '#F7F5F1', { r: .03 });
    g += cushion(bx0 + .06, bx0 + .44, .3, .44, bz0 + .1, bz1 - .14, '#FFFFFF', .05);
    g += poly([P(bx0 + .46, .34, bz0 + .02), P(bx1 - .02, .34, bz0 + .02), P(bx1, .34, bz1 + .03), P(bx0 + .44, .34, bz1 + .03)], shade(st.fabric2, .1));
    const q0 = P(bx0 + .44, .34, bz1 + .03), q1 = P(bx1, .16, bz1 + .03); g += rc(q0[0], q0[1], q1[0] - q0[0], q1[1] - q0[1], lit(st.fabric2, .08), 'rx="1.5"');
    for (let k = 0; k < 6; k++) { const p = P(bx0 + .6 + k * .22, .345, bz0 + .3 + (k % 2) * .35); g += el(p[0], p[1], 1.4, .5, '#FFFFFF', 'opacity=".55"'); }
    g += ln(P(bx0, 0, bz1), P(bx0, H, bz1), wd, pw * 1.1) + ln(P(bx1, 0, bz1), P(bx1, H, bz1), wd, pw * 1.1) + ln(P(bx0, H, bz1), P(bx0, pk, zm), wd, pw * 1.1) + ln(P(bx1, H, bz1), P(bx1, pk, zm), wd, pw * 1.1);
    const [bx, by] = P(2.85, .13, 2.2), s = sc(2.2);
    g += shadow(2.72, 2.98, 2.08, 2.32, .6) + `<circle cx="${f1(bx)}" cy="${f1(by)}" r="${f1(.13 * s)}" fill="${rG2('#7CC4FF', '#2F7BD0', .35, .32)}"/>` + pth(`M${f1(bx - .13 * s)} ${f1(by)}Q${f1(bx)} ${f1(by + .06 * s)} ${f1(bx + .13 * s)} ${f1(by)}`, 'none', 'stroke="#FFFFFF" stroke-width="1" opacity=".8"');
    [[1.95, 2.3, 0], [2.1, 2.25, 0], [2.02, 2.28, .1]].forEach(([X, z, Y], i) => g += box(X - .06, X + .06, Y, Y + .1, z - .06, z + .06, cols[(i * 2) % 5], { k: .04 }));
    return g + pendant({ ...c, st: { ...st, pend: 'globe' } }, 2.2, 1.7, 1.95) + W.beam;
  },
  'Balkon'(c) {
    const { st, o } = c, glass = st.legs === 'metal' || o.style === 'Modern' || o.style === 'Japandi', H = 1.05;
    let g = '';
    if (glass) {
      const a = P(0, H, 0), b = P(RW, 0, 0);
      g += rc(a[0], a[1], b[0] - a[0], b[1] - a[1], '#CFE6EA', 'opacity=".3"');
      for (let X = 1; X < RW; X += 1) g += ln(P(X, 0, 0), P(X, H, 0), '#FFFFFF', .8, 'opacity=".6"');
      g += poly([P(.3, H, 0), P(.7, H, 0), P(.35, .05, 0), P(-.05, .05, 0)], '#FFFFFF', 'opacity=".13"') + poly([P(2.6, H, 0), P(2.8, H, 0), P(2.45, .05, 0), P(2.25, .05, 0)], '#FFFFFF', 'opacity=".1"') + box(0, RW, 0, .09, -.03, .03, '#8D9096');
    } else { for (let X = .06; X < RW; X += .11) g += ln(P(X, .05, 0), P(X, H, 0), st.metal, .9); g += box(0, RW, .03, .07, -.02, .02, st.metal); }
    g += box(-.02, RW + .02, H, H + .05, -.04, .05, glass ? '#B48A5E' : st.metal, { k: .1 });
    g += soft(P(0, 0, 0), P(RW, 0, 0), 8, .8);
    const pc = o.style === 'Endüstriyel' ? '#7A4A2E' : o.style === 'Modern' ? '#3A3C40' : shade(st.wood, -.05);
    [[.12, 1.42], [2.62, 3.88]].forEach(([a, b], k) => {
      g += shadow(a, b, .05, .42, .7) + box(a, b, 0, .4, .05, .42, pc);
      for (let X = a + .12; X < b - .05; X += .22) g += plant(c, X, .24, .34 + ((X * 7) % 3) * .06, k ? 'flowers' : 'bush', null, .4);
    });
    g += rugFloor(c, 1.05, 2.95, 1.05, 2.3, 'stripe', o.style === 'Bohem' ? '#E9D3B0' : '#E7E2D9');
    const sw = P(0, 1.95, 1.3), ss = sc(1.3); g += el(sw[0] + 3, sw[1], .4 * ss, .55 * ss, glow('#FFD98C'), 'opacity=".6"') + rc(sw[0], sw[1] - .07 * ss, .05 * ss, .14 * ss, st.metal);
    g += plant(c, .52, 1.55, 1.7, 'olive', potCol(c));
    g += bistroChair(c, 1.36, 1.62, -1);
    g += shadow(1.7, 2.3, 1.32, 1.9, .8) + cyl(2, 1.62, .2, 0, .02, st.metal) + ln(P(2, 0, 1.62), P(2, .72, 1.62), st.metal, .04 * sc(1.62)) + disc(2, .74, 1.62, .33, o.style === 'Bohem' ? '#C99A62' : o.style === 'Modern' ? '#F1EFEB' : st.wood, .03);
    g += cyl(1.92, 1.58, .04, .74, .85, '#F4F1EA') + vase(c, 2.1, .74, 1.6, '#E9E2D6', .14, false) + plant(c, 2.1, 1.6, .16, 'flowers', null, .88);
    g += bistroChair(c, 2.64, 1.62, 1);
    g += plant(c, 3.58, 1.75, 1.15, 'palm', potCol(c, 1)) + lantern(c, 3.0, 2.55) + lantern(c, 2.78, 2.72, .3);
    return g + stringLights(c, .5, 2.42, .22) + stringLights(c, 2.0, 2.47, .28);
  },
};

function roomSVG(o, opts = {}) {
  const id = 'r' + (++svgSeq);
  const st = STYLES[o.style] || STYLES['Modern'];
  const wall = WALLS[o.wall] || '#EEEEEE';
  const fl = FLOORS[o.floor] || FLOORS['Meşe parke'];
  CX = { id, defs: [], cache: {}, n: 0 };
  const c = { st, o, wall, fl, id, balcony: o.room === 'Balkon', R: seeded((o.id || o.room) + o.style + o.floor + o.wall) };
  let g = shell(c) + (DRAW[o.room] || DRAW['Salon'])(c);
  g += rc(0, 0, 400, 260, rG('#FFE9BF', .2, 0, .78, .22, .8)) + rc(0, 0, 400, 260, rG('#000000', 0, .2, .5, .45, .75));
  const svg = `<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(o.room)} — ${esc(o.style)} görseli"><defs>${CX.defs.join('')}</defs>${g}</svg>`;
  CX = null;
  return svg;
}
/* Görseller <img> olarak basılır: tarayıcı her birini bir kez çizip önbellekte tutar,
   sayfa yeniden çizilirken yüzlerce degrade tekrar hesaplanmaz. */
const IMG_CACHE = new Map();
function svgUrl(o) {
  const key = [o.room, o.style, o.wall, o.floor, o.id || ''].join('|');
  let url = IMG_CACHE.get(key);
  if (!url) {
    const svg = roomSVG(o).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" ');
    try { url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); }
    catch (e) { url = 'data:image/svg+xml,' + encodeURIComponent(svg); }
    IMG_CACHE.set(key, url);
    if (IMG_CACHE.size > 160) { const [k, u] = IMG_CACHE.entries().next().value; IMG_CACHE.delete(k); if (u.startsWith('blob:')) URL.revokeObjectURL(u); }
  }
  return url;
}

/* Gerçek iç mekân fotoğrafları (Unsplash lisansı: ücretsiz kullanım).
   İnternet yoksa ya da fotoğraf açılmazsa çizim sürümü devreye girer. */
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
const INTRO_PHOTOS = ['1747336754845-0fac9b2581cc', '1774199616762-31d947dc7d35', '1773069459487-3d2d7bb4532e'];
const UNS = (id, w) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=72`;
const photoId = o => PHOTOS[o.id] || (!o.id ? ROOM_PHOTOS[o.room] : null);
function photoFail(img) {
  img.onerror = null; img.removeAttribute('srcset');
  const o = { room: img.dataset.room, style: img.dataset.style, wall: img.dataset.wall, floor: img.dataset.floor, id: img.dataset.id || undefined };
  img.src = svgUrl(o); img.classList.add('is-render');
}
function roomImg(o, sizes = '(max-width: 820px) 100vw, 560px', eager = false) {
  const alt = `${esc(o.room)} — ${esc(o.style)} görseli`;
  if (o.snap) return `<img src="${o.snap}" alt="${alt}" width="400" height="260" draggable="false" />`;
  const pid = photoId(o);
  if (!pid) return `<img src="${svgUrl(o)}" alt="${alt}" width="400" height="260" draggable="false" class="is-render" />`;
  const data = `data-room="${esc(o.room)}" data-style="${esc(o.style)}" data-wall="${esc(o.wall)}" data-floor="${esc(o.floor)}" data-id="${esc(o.id || '')}"`;
  return `<img src="${UNS(pid, 960)}" srcset="${UNS(pid, 480)} 480w, ${UNS(pid, 960)} 960w, ${UNS(pid, 1600)} 1600w" sizes="${sizes}" alt="${alt}" width="400" height="260" draggable="false" ${eager ? '' : 'loading="lazy"'} decoding="async" ${data} onerror="photoFail(this)" />`;
}
const art = (o, cls = '', sizes) => `<div class="art ${cls}">${roomImg(o, sizes)}</div>`;

/* =========================================================
   Parçalar
   ========================================================= */
const avatar = (u, cls = '') => `<span class="avatar ${cls}" style="background:${avColor(u.name)}">${esc(initials(u.name))}</span>`;
const stars = r => `<span class="stars">${STAR()}${nf.format(r)}</span>`;
const portfolioFor = u => {
  const list = IDEAS.filter(i => tradesFor(i).includes(u.trade) || u.trade === 'İç Mimar' || (u.trade === 'Alçıpan & Asma Tavan' && ['Salon', 'Yatak Odası'].includes(i.room)));
  const n = USTALAR.indexOf(u);
  const pool = list.length >= 3 ? list : IDEAS;
  return [0, 1, 2].map(k => pool[(n * 2 + k) % pool.length]);
};
const reviewsFor = u => {
  const n = USTALAR.indexOf(u);
  return [0, 1, 2].map(k => ({ name: REVIEW_NAMES[(n + k * 3) % REVIEW_NAMES.length], text: REVIEW_TEXTS[(n * 2 + k) % REVIEW_TEXTS.length], r: k === 2 && u.rating < 4.8 ? 4 : 5, ago: [3, 11, 26][k] + n % 4 }));
};

function ideaCard(i) {
  const e = estimate(i), on = S.saved.includes(i.id), fl = FLOORS[i.floor] || FLOORS['Meşe parke'], st = STYLES[i.style] || STYLES['İskandinav'];
  return `<article class="idea" data-act="idea" data-id="${esc(i.id)}">
    <div style="position:relative">${art(i)}<button class="icon-btn ${on ? 'on' : ''}" data-act="save" data-id="${esc(i.id)}" aria-label="Kaydet">${I('heart', 18)}</button></div>
    <div class="idea-body">
      <span class="faint" style="font-size:12px;font-weight:600">${esc(i.room)} · ${esc(i.style)}</span>
      <h3>${esc(i.title)}</h3>
      <div class="idea-foot"><span class="pill">${fmtK(e.lo)} – ${fmtK(e.hi)}</span>
        <span class="swatches" title="${esc(wallInfo(i.wall).label)}"><i style="background:${WALLS[i.wall]}"></i><i style="background:${fl.c}"></i><i style="background:${st.accent}"></i></span></div>
    </div>
  </article>`;
}
function ustaCard(u) {
  const pf = portfolioFor(u);
  return `<article class="usta" data-act="usta" data-id="${u.id}">
    <div class="usta-portfolio">${pf.map((p, k) => art(p, '', k ? '180px' : '340px')).join('')}</div>
    <div class="usta-body">
      <div class="usta-top">${avatar(u)}<div style="flex:1;min-width:0"><div class="usta-name">${esc(u.name)} ${u.verified ? `<span class="verified" title="Kimliği ve belgeleri doğrulandı">${I('shield', 16)}</span>` : ''}</div></div>${stars(u.rating)}</div>
      <div style="font-weight:600;color:var(--brand-2);font-size:13.5px">${esc(u.trade)}</div>
      <div class="usta-meta"><span>${I('pin', 14)}${esc(u.district)}, ${esc(u.city)}</span><span>${u.years} yıl</span><span>${u.reviews} yorum</span></div>
      <div class="chips">${u.available ? '<span class="pill ok"><span class="dot"></span>Bu hafta müsait</span>' : '<span class="pill">Gelecek hafta</span>'}<span class="pill">${I('clock', 13)}Yanıt ${esc(u.response)}</span></div>
      <div class="usta-price"><span class="muted">${esc(u.price)}</span><button class="btn btn-brand btn-sm" data-act="quote" data-id="${u.id}">Teklif iste</button></div>
    </div>
  </article>`;
}

/* =========================================================
   Görünümler
   ========================================================= */
const NAV = [
  ['kesfet', 'Keşfet', 'home'],
  ['tasarla', 'Tasarla', 'palette'],
  ['ustalar', 'Ustalar', 'tool'],
  ['projem', 'Projem', 'board'],
  ['mesajlar', 'Mesajlar', 'chat'],
];
const navBadge = k => k === 'mesajlar' ? unreadCount() : k === 'projem' ? newQuotes() : 0;

function render() {
  $('#side-nav').innerHTML = NAV.map(([k, l, ic]) => `<button class="nav-item ${view === k ? 'active' : ''}" data-act="go" data-arg="${k}">${I(ic)}${l}${navBadge(k) ? `<span class="badge">${navBadge(k)}</span>` : ''}</button>`).join('');
  $('#tabbar').innerHTML = NAV.map(([k, l, ic]) => `<button class="tab ${view === k ? 'active' : ''}" data-act="go" data-arg="${k}">${I(ic, 22)}${l}${navBadge(k) ? `<span class="badge">${navBadge(k)}</span>` : ''}</button>`).join('');
  $('#top-msg').innerHTML = I('bell', 18);
  const v = $('#view');
  v.className = view !== render.last ? 'fade' : '';
  render.last = view;
  v.innerHTML = ({ kesfet: vKesfet, tasarla: vTasarla, ustalar: vUstalar, projem: vProjem, mesajlar: vMesajlar })[view]();
  if (view === 'mesajlar') scrollChat();
  document.body.classList.toggle('chat-open', view === 'mesajlar' && !!activeThread && !matchMedia('(min-width: 821px)').matches);
  if (view === 'tasarla' && tasarlaTab === 'studio') mountStage();
  if (view === 'tasarla' && tasarlaTab === 'cad') mountCad();
  if (view === 'tasarla' && tasarlaTab === 'calc') updateCalcs();
}
function mountCad() {
  const el = $('#cad-host');
  if (!el || !window.MOU_CAD) return;
  if (!S.cadPlan) S.cadPlan = window.MOU_CAD.defaultPlan(S.studio.room);
  window.MOU_CAD.mount(el, S.cadPlan, {
    project: S.cadProject,
    defaultRoom: S.studio.room,
    getWallInfo: () => wallInfo(S.studio.wall),
    onChange: (p, proj) => { S.cadPlan = p; if (proj) S.cadProject = proj; save(); },
    onSync3D: (spec, p, proj) => {
      S.cadPlan = p;
      if (proj) S.cadProject = proj;
      S.studio.room = ROOMS.includes(p.room) ? p.room : 'Salon';
      S.studio.area = Math.max(4, Math.round(spec.netM2));
      S.studio.cadSpec = { ...spec, room: S.studio.room, rev: Date.now() };
      document.body.classList.remove('cad-fs-on');
      save();
      tasarlaTab = 'studio';
      render();
      toast(`Mimari CAD projesi 3B sahneye aktarıldı (${spec.summary})`, 'check');
    },
    onSyncCalc: (m, p, proj) => {
      S.cadPlan = p;
      if (proj) S.cadProject = proj;
      calc.pw = +(m.bounds.w / 100).toFixed(2);
      calc.pl = +(m.bounds.d / 100).toFixed(2);
      calc.ph = +(p.h / 100).toFixed(2);
      calc.pd = m.doorCount;
      calc.pwn = m.winCount;
      calc.fa = m.netFloorM2;
      calc.ta = m.netFloorM2;
      document.body.classList.remove('cad-fs-on');
      save();
      tasarlaTab = 'calc';
      render();
      toast(`CAD metrajları (${m.netFloorM2} m² zemin, ${m.netWallM2} m² duvar) hesaplayıcıya aktarıldı`, 'calc');
    },
  });
}
/* 3B stüdyo sahnesini bağla; motor yüklenemezse fotoğrafa düş */
function mountStage() {
  const el = $('#stage'); if (!el) return;
  const run = () => {
    const st = $('#stage'); if (!st) return;
    window.Studio3D.mount(st, S.studio, { STYLES, WALLS, FLOORS }).catch(err => {
      console.warn('3B stüdyo açılamadı', err);
      const s2 = $('#stage'); if (!s2) return;
      s2.classList.remove('stage3d');
      s2.innerHTML = roomImg(S.studio) + '<div class="stage-note">3B stüdyo için internet bağlantısı gerekiyor; şimdilik fotoğraf gösteriliyor.</div>';
    });
  };
  if (window.Studio3D?.ready) run();
  else {
    el.innerHTML = '<div class="s3 loading"><div class="s3-canvas"></div><div class="s3-load"><span class="s3-spin"></span><b>3B oda hazırlanıyor…</b><small>Işık, gölge ve malzemeler hesaplanıyor</small></div></div>';
    if (!mountStage.wait) { mountStage.wait = true; document.addEventListener('studio3d-ready', () => { mountStage.wait = false; const st = $('#stage'); if (st) { st.innerHTML = ''; run(); } }, { once: true }); }
  }
}
function go(v) { view = v; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }

/* ----- Keşfet ----- */
function vKesfet() {
  const feat = IDEAS[(new Date().getDate()) % IDEAS.length];
  const fe = estimate(feat);
  const hour = new Date().getHours();
  const hi = hour < 11 ? 'Günaydın' : hour < 18 ? 'Merhaba' : 'İyi akşamlar';
  return `
  <section class="hero">
    <div>
      <span class="pill brand">${I('spark', 14)}${hi}! Bugün evin için ne yapalım?</span>
      <h1 style="margin-top:16px">Hayalindeki evi <em>birlikte</em> tasarlayalım.</h1>
      <p class="lead">Fikir bul, odanı renk renk dene, güvenilir ustalardan teklif al ve tadilatını cebinden takip et.</p>
      <div class="search">${I('search')}<input id="search" type="search" placeholder="Salon, banyo, boyacı, parke…" value="${esc(kf.q)}" autocomplete="off"/></div>
      <div class="hero-stats">
        <div><b>${USTALAR.filter(u => u.verified).length}</b><span>doğrulanmış usta</span></div>
        <div><b>${allIdeas().length}</b><span>tasarım fikri</span></div>
        <div><b>${nf.format(sum(USTALAR, u => u.rating) / USTALAR.length)} <i>★</i></b><span>ortalama usta puanı</span></div>
      </div>
    </div>
    <div style="position:relative;cursor:pointer" data-act="idea" data-id="${feat.id}">
      <div class="dim-line"><span>${nf.format(Math.sqrt(ROOM_AREA[feat.room] * 1.5))} m</span></div>
      <div class="art">${roomImg(feat, '(max-width: 820px) 100vw, 640px', true)}</div>
      <div class="hero-tag"><span class="faint">Günün fikri</span><b>${esc(feat.title)}</b><span class="muted">${fmtK(fe.lo)} – ${fmtK(fe.hi)} · ${fe.weeks}</span></div>
    </div>
  </section>

  <div class="quick">
    ${[['tasarla', 'Odanı 3B tasarla', '3B sahne & 213 RAL renk', 'palette', 'var(--grad)'],
       ['cad', 'Mimari CAD & Röleve', 'Ölçü gir, çiz, DXF & 3B üret', 'grid', 'var(--grad-indigo)'],
       ['ustalar', 'Usta & mimar bul', `${allUstalar().filter(u => u.verified).length} doğrulanmış uzman`, 'tool', 'var(--grad-teal)'],
       ['projem', 'Tadilatım & bütçe', `${S.project.quotes.length} teklif · ${S.project.tasks.filter(t => !t.done).length} iş`, 'board', 'var(--grad-sun)']]
      .map(([k, t, s, ic, bg]) => `<button class="q" data-act="${k === 'cad' ? 'cad' : 'go'}" data-arg="${k}"><span class="q-ic" style="background:${bg}">${I(ic, 22)}</span><span><b>${t}</b><span>${s}</span></span></button>`).join('')}
  </div>

  <div id="results">${kesfetResults()}</div>`;
}
function kesfetResults() {
  if (kf.q) {
    const q = lower(kf.q);
    const ideas = allIdeas().filter(i => {
      const wi = wallInfo(i.wall);
      return lower(`${i.title} ${i.room} ${i.style} ${i.wall} ${wi.label} ${wi.hex} ${i.floor}`).includes(q);
    });
    const us = allUstalar().filter(u => lower(`${u.name} ${u.trade} ${u.city} ${u.district}`).includes(q));
    return `<div class="section"><div class="section-head"><h2>“${esc(kf.q)}” için sonuçlar</h2><button class="link" data-act="clearq">Temizle</button></div>
      ${!ideas.length && !us.length ? '<div class="card empty"><div class="serif">Sonuç bulunamadı</div>Farklı bir kelime deneyin: “mutfak”, “boya”, “RAL 7016”, “Japandi”…</div>' : ''}
      ${ideas.length ? `<div class="ideas">${ideas.map(ideaCard).join('')}</div>` : ''}
      ${us.length ? `<div class="section-head" style="margin-top:28px"><h2>Ustalar</h2></div><div class="ideas">${us.map(ustaCard).join('')}</div>` : ''}</div>`;
  }
  let list = allIdeas();
  if (kf.saved) list = list.filter(i => S.saved.includes(i.id));
  if (kf.room !== 'Tümü') list = list.filter(i => i.room === kf.room);
  if (kf.style !== 'Tümü') list = list.filter(i => i.style === kf.style);
  const top = [...allUstalar()].sort((a, b) => b.rating - a.rating || b.reviews - a.reviews).slice(0, 6);
  return `
  <div class="section">
    <div class="section-head"><h2>Hangi odayı yeniliyorsun?</h2>${kf.room !== 'Tümü' ? '<button class="link" data-act="kroom" data-arg="Tümü">Tümünü göster</button>' : ''}</div>
    <div class="rooms">${ROOMS.map(r => `<button class="room-tile ${kf.room === r ? 'active' : ''}" data-act="kroom" data-arg="${r}">${art({ room: r, ...ROOM_DEFAULT[r] }, '', '240px')}<b>${r}</b><span>${allIdeas().filter(i => i.room === r).length} fikir</span></button>`).join('')}</div>
  </div>
  <div class="section">
    <div class="section-head"><h2>${kf.saved ? 'Kaydettiğin fikirler' : 'Sana ilham olacak fikirler'}</h2></div>
    <div class="chips scroll" style="margin-bottom:16px">
      <button class="chip ${kf.saved ? 'active' : ''}" data-act="ksaved">${I('heart', 15)}Kaydettiklerim · ${S.saved.length}</button>
      ${['Tümü', ...Object.keys(STYLES)].map(s => `<button class="chip ${kf.style === s && !kf.saved ? 'active' : ''}" data-act="kstyle" data-arg="${s}">${s === 'Tümü' ? 'Tüm stiller' : s}</button>`).join('')}
    </div>
    ${list.length ? `<div class="ideas">${list.map(ideaCard).join('')}</div>` : `<div class="card empty"><div class="serif">${kf.saved ? 'Henüz kaydettiğin fikir yok' : 'Bu filtrede fikir yok'}</div>${kf.saved ? 'Beğendiğin fikirlerdeki kalbe dokun, burada toplansın.' : 'Başka bir oda ya da stil seçmeyi dene.'}</div>`}
  </div>
  <div class="section">
    <div class="section-head"><h2>En beğenilen ustalar</h2><button class="link" data-act="go" data-arg="ustalar">Tümünü gör →</button></div>
    <div class="hscroll">${top.map(ustaCard).join('')}</div>
  </div>
  <div class="cta">
    <div><h3>Nereden başlayacağını bilmiyor musun?</h3><p>Bir iç mimarla görüş; ölçü, bütçe ve malzeme seçimini birlikte netleştirin.</p></div>
    <button class="btn btn-brand" data-act="trade" data-arg="İç Mimar">İç mimar bul</button>
  </div>
  <p class="photo-credit">Fotoğraflar: <a href="https://unsplash.com" target="_blank" rel="noopener">Unsplash</a> · İnternet yoksa çizim görseller gösterilir</p>`;
}

/* ----- Tasarla ----- */
function vTasarla() {
  return `
  <div class="page-head"><div><h1>Odanı <em>tasarla</em> &amp; ölçülendir</h1><p>3B stüdyoda RAL renklerini dene, mimari CAD ile santimetrik röleve çiz ve metraj çıkar.</p></div>
    <div class="seg" style="flex-wrap:wrap">
      <button class="${tasarlaTab === 'studio' ? 'active' : ''}" data-act="ttab" data-arg="studio">3B Tasarım Stüdyosu</button>
      <button class="${tasarlaTab === 'cad' ? 'active' : ''}" data-act="ttab" data-arg="cad">Mimari CAD &amp; Röleve</button>
      <button class="${tasarlaTab === 'calc' ? 'active' : ''}" data-act="ttab" data-arg="calc">Hesaplayıcılar</button>
    </div></div>
  ${tasarlaTab === 'studio' ? studio() : tasarlaTab === 'cad' ? '<div id="cad-host"></div>' : calculators()}`;
}
function studio() {
  const o = S.studio;
  const wi = wallInfo(o.wall);
  const isCustomWall = !Object.prototype.hasOwnProperty.call(WALL_PRESETS, o.wall);
  const stDesc = (STYLES[o.style] || STYLES['İskandinav']).desc;
  const cadOn = o.cadSpec?.active && o.cadSpec.room === o.room;
  return `<div class="studio">
    <div class="studio-stage">
      ${cadOn ? `<div class="cad-banner"><span><b>MİMARİ CAD RÖLEVESİ AKTİF:</b> ${esc(o.cadSpec.summary)}</span><span style="display:flex;gap:6px"><button class="btn btn-sm" data-act="ttab" data-arg="cad">Ölçüleri Düzenle</button><button class="btn btn-sm" data-act="clearCad3D">Varsayılan Odaya Dön</button></span></div>` : ''}
      <div class="art stage3d" id="stage"></div>
      <div class="stage-cap">
        <div><div class="stage-badge"><i></i>Canlı 3B · dokun, döndür, taşı</div><div class="serif" style="font-size:22px">${esc(o.style)} ${esc(lower(o.room))}</div><div class="muted" style="font-size:13px">${esc(wi.label)} (${esc(wi.hex)}) duvar · ${esc(o.floor)} · ${esc(stDesc)}</div></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="ttab" data-arg="cad">${I('grid', 16)}CAD Ölçü / Röleve</button><button class="btn" data-act="studioSave">${I('heart', 16)}Kaydet</button><button class="btn btn-brand" data-act="studioUsta">Bu tasarım için usta bul</button></div>
      </div>
    </div>
    <div class="card">
      <div class="ctrl"><div class="ctrl-label">Oda</div><div class="chips">${ROOMS.map(r => `<button class="chip ${o.room === r ? 'active' : ''}" data-act="st" data-arg="room|${r}">${r}</button>`).join('')}</div></div>
      <div class="ctrl"><div class="ctrl-label">Stil <span>${esc(o.style)}</span></div><div class="chips">${Object.keys(STYLES).map(s => `<button class="chip ${o.style === s ? 'active' : ''}" data-act="st" data-arg="style|${s}">${s}</button>`).join('')}</div></div>
      <div class="ctrl">
        <div class="ctrl-label" style="align-items:center;gap:8px;flex-wrap:wrap">Duvar rengi <span class="ral-meta"><i style="background:${wi.hex}"></i>${esc(wi.label)} · ${esc(wi.hex)}</span></div>
        <div class="sw-row">
          ${Object.entries(WALL_PRESETS).map(([n, c]) => {
            const pInfo = wallInfo(n);
            return `<button class="sw ${o.wall === n ? 'active' : ''}" style="background:${c}" title="${esc(pInfo.label + ' · ' + c)}" aria-label="${esc(pInfo.label)}" data-act="st" data-arg="wall|${esc(n)}"></button>`;
          }).join('')}
          ${isCustomWall ? `<button class="sw active" style="background:${wi.hex}" title="${esc(wi.label + ' · ' + wi.hex)}" aria-label="${esc(wi.label)}" data-act="openRal" data-arg="wall"></button>` : ''}
        </div>
        <div class="ral-bar">
          <div class="ral-inp-wrap">${I('search', 15)}<input id="ral-inline-q" class="ral-inp" type="search" placeholder="RAL kodu, ad veya #HEX ara (ör. 7016, 9010, Antrasit)…" autocomplete="off"/></div>
          <button type="button" class="ral-btn" data-act="openRal" data-arg="wall">${I('palette', 15)}RAL Kartelası (${window.MOU_RAL ? window.MOU_RAL.LIST.length : 213})</button>
          <div class="ral-drop" id="ral-inline-drop"></div>
        </div>
      </div>
      <div class="ctrl"><div class="ctrl-label">Zemin <span>${esc(o.floor)}</span></div><div class="sw-row">${Object.entries(FLOORS).map(([n, f]) => `<button class="sw floor-sw ${o.floor === n ? 'active' : ''}" style="background:${f.t === 'plank' ? `repeating-linear-gradient(90deg, ${f.c} 0 12px, ${shade(f.c, -.12)} 12px 13px)` : f.t === 'terrazzo' ? `radial-gradient(circle at 30% 40%, #C2683F 1.5px, transparent 2px), radial-gradient(circle at 70% 60%, #7C8C6E 1.5px, transparent 2px), ${f.c}` : f.t === 'tile' ? `linear-gradient(${shade(f.c, -.12)} 1px, transparent 1px) 0 0/13px 13px, linear-gradient(90deg, ${shade(f.c, -.12)} 1px, transparent 1px) 0 0/13px 13px, ${f.c}` : f.c}" title="${n}" aria-label="${n}" data-act="st" data-arg="floor|${n}"></button>`).join('')}</div></div>
      <div class="ctrl"><div class="ctrl-label">Oda büyüklüğü <span id="area-l">${o.area} m²</span></div><input type="range" id="area" min="4" max="60" value="${Math.min(60, Math.max(4, o.area))}"/></div>
      <div class="ctrl" id="est">${estBlock()}</div>
    </div>
  </div>`;
}
function estBlock() {
  const e = estimate(S.studio, S.studio.area);
  return `<div class="ctrl-label">Tahmini maliyet <span>${e.weeks}</span></div>
    ${e.items.map(([k, v]) => `<div class="est-row"><span class="muted">${k}</span><span class="num">${fmtTL(v)}</span></div>`).join('')}
    <div class="est-total"><span class="muted">Toplam (±%15)</span><b class="num">${fmtK(e.lo)} – ${fmtK(e.hi)}</b></div>
    <p class="faint" style="font-size:11.5px;margin-top:8px">Ortalama piyasa fiyatlarına göre kaba bir tahmindir; kesin fiyat ustanın keşfinden sonra belli olur.</p>`;
}
function calculators() {
  const inp = (k, label, step = 'any', type = 'number') => `<label class="field"><span>${label}</span><input type="${type}" step="${step}" min="0" data-calc="${k}" value="${calc[k]}"/></label>`;
  return `<div class="grid g3" id="calcs">
    <section class="card calc"><h3><span class="q-ic" style="background:var(--grad)">${I('roller', 22)}</span>Boya</h3>
      <div class="calc-grid">${inp('pw', 'Oda eni (m)')}${inp('pl', 'Oda boyu (m)')}${inp('ph', 'Tavan yüksekliği (m)')}${inp('pc', 'Kat sayısı', 1)}${inp('pd', 'Kapı adedi', 1)}${inp('pwn', 'Pencere adedi', 1)}${inp('pp', 'Litre fiyatı (₺)')}
        <label class="check" style="align-self:end;padding-bottom:10px"><input type="checkbox" data-calc="pceil" ${calc.pceil ? 'checked' : ''}/>Tavan da boyansın</label></div>
      <div class="calc-out" id="out-p"></div></section>
    <section class="card calc"><h3><span class="q-ic" style="background:var(--grad-sun)">${I('plank', 22)}</span>Parke / laminat</h3>
      <div class="calc-grid">${inp('fa', 'Zemin alanı (m²)')}${inp('fw', 'Fire payı (%)')}${inp('fpk', 'Paket içeriği (m²)')}${inp('fp', 'm² fiyatı (₺)')}</div>
      <div class="calc-out" id="out-f"></div></section>
    <section class="card calc"><h3><span class="q-ic" style="background:var(--grad-indigo)">${I('grid', 22)}</span>Fayans / seramik</h3>
      <div class="calc-grid">${inp('ta', 'Döşenecek alan (m²)')}${inp('tf', 'Fire payı (%)')}${inp('tw', 'Karo eni (cm)')}${inp('th', 'Karo boyu (cm)')}${inp('tp', 'm² fiyatı (₺)')}</div>
      <div class="calc-out" id="out-t"></div></section>
  </div>
  <p class="faint" style="font-size:12px;margin-top:14px">Boya hesabı: 1 litre ≈ 10 m² tek kat. Kapı 1,9 m², pencere 1,6 m² düşülür. Sonuçlar tahminidir; satın almadan önce ustanıza teyit ettirin.</p>`;
}
function updateCalcs() {
  const c = calc;
  const wall = Math.max(0, 2 * (c.pw + c.pl) * c.ph - c.pd * 1.9 - c.pwn * 1.6);
  const area = wall + (c.pceil ? c.pw * c.pl : 0);
  const liters = Math.ceil(area * Math.max(1, c.pc) / 10);
  let rest = liters, bought = 0; const cans = [];
  [15, 7.5, 2.5].forEach(sz => { const n = sz === 2.5 ? Math.ceil(Math.max(0, rest) / sz) : Math.floor(rest / sz); if (n > 0) { cans.push(`${n} × ${String(sz).replace('.', ',')} L`); rest -= n * sz; bought += n * sz; } });
  const pOut = $('#out-p'); if (!pOut) return;
  pOut.innerHTML = `<span class="muted">Boyanacak alan ${fmtN(area)} m²</span><span class="big">${liters} litre</span><span>${cans.join(' + ') || '—'}</span><b>≈ ${fmtTL(bought * c.pp)}</b>`;
  const need = c.fa * (1 + c.fw / 100), pk = c.fpk > 0 ? Math.ceil(need / c.fpk) : 0;
  $('#out-f').innerHTML = `<span class="muted">Fire dahil ${fmtN(need)} m²</span><span class="big">${pk} paket</span><span>${fmtN(pk * c.fpk)} m² alınacak</span><b>≈ ${fmtTL(pk * c.fpk * c.fp)}</b>`;
  const tileM2 = (c.tw * c.th) / 10000, tneed = c.ta * (1 + c.tf / 100), cnt = tileM2 > 0 ? Math.ceil(tneed / tileM2) : 0;
  $('#out-t').innerHTML = `<span class="muted">Fire dahil ${fmtN(tneed)} m²</span><span class="big">${cnt} adet</span><span>${c.tw}×${c.th} cm karo</span><b>≈ ${fmtTL(tneed * c.tp)}</b>`;
}

/* ----- Ustalar ----- */
function vUstalar() {
  const pool = allUstalar();
  let list = pool.filter(u => (uf.trade === 'Tümü' || u.trade === uf.trade) && (uf.city === 'Tümü' || u.city === uf.city) && (!uf.verified || u.verified));
  list.sort(uf.sort === 'puan' ? (a, b) => b.rating - a.rating || b.reviews - a.reviews : uf.sort === 'deneyim' ? (a, b) => b.years - a.years : (a, b) => (b.available - a.available) || b.rating - a.rating);
  return `
  <div class="page-head"><div><h1>Güvenilir <em>ustalar</em></h1><p>Yorumları oku, teklif iste, uygulamadan çıkmadan anlaş.</p></div></div>
  <div class="chips scroll">${['Tümü', ...TRADES].map(t => `<button class="chip ${uf.trade === t ? 'active' : ''}" data-act="ftrade" data-arg="${t}">${t === 'Tümü' ? 'Tüm işler' : t}</button>`).join('')}</div>
  <div class="filters">
    <select class="select" data-filter="city"><option value="Tümü">Tüm iller (81)</option>${(() => {
      const has = new Set(pool.map(u => u.city)), opt = c => `<option value="${c}" ${uf.city === c ? 'selected' : ''}>${c}${has.has(c) ? ` · ${pool.filter(u => u.city === c).length} usta` : ''}</option>`;
      return `<optgroup label="Ustası olan iller">${ILLER.filter(c => has.has(c)).map(opt).join('')}</optgroup><optgroup label="Tüm iller">${ILLER.filter(c => !has.has(c)).map(opt).join('')}</optgroup>`;
    })()}</select>
    <select class="select" data-filter="sort"><option value="puan" ${uf.sort === 'puan' ? 'selected' : ''}>En yüksek puan</option><option value="musait" ${uf.sort === 'musait' ? 'selected' : ''}>Önce müsait olanlar</option><option value="deneyim" ${uf.sort === 'deneyim' ? 'selected' : ''}>En deneyimli</option></select>
    <label class="toggle"><input type="checkbox" data-filter="verified" ${uf.verified ? 'checked' : ''}/><i></i>Sadece doğrulanmış</label>
    <span class="faint" style="margin-left:auto;font-size:13px">${list.length} usta</span>
  </div>
  ${list.length ? `<div class="ideas">${list.map(ustaCard).join('')}</div>` : `<div class="card empty"><div class="serif">${uf.city !== 'Tümü' ? `${esc(uf.city)} için henüz kayıtlı usta yok` : 'Bu filtrede usta yok'}</div>${uf.city !== 'Tümü' ? 'Ustalarımız her geçen gün yeni illere katılıyor. Şimdilik tüm illerdeki ustalara bakabilir ya da talebini bırakabilirsin.' : 'İş türünü ya da filtreleri değiştirmeyi dene.'}
      <div style="margin-top:14px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn" data-act="allCities">Tüm illeri göster</button>${uf.city !== 'Tümü' ? `<button class="btn btn-brand" data-act="notifyCity">${esc(uf.city)} açılınca haber ver</button>` : ''}</div></div>`}`;
}

/* ----- Projem ----- */
function vProjem() {
  const P = S.project;
  const spent = sum(P.expenses, e => e.amount);
  const committed = sum(P.quotes.filter(q => q.status === 'kabul'), q => q.amount);
  const left = P.budget - spent - committed;
  const used = Math.round((spent + committed) / Math.max(1, P.budget) * 100);
  const STEPS = ['Fikir & tasarım', 'Teklif toplama', 'Söküm', 'Tesisat & elektrik', 'Duvar & zemin', 'Boya', 'Montaj', 'Teslim'];
  const C = 2 * Math.PI * 54;
  const seg = (v, off, c) => `<circle cx="64" cy="64" r="54" fill="none" stroke="${c}" stroke-width="12" stroke-dasharray="${Math.min(C, C * v / Math.max(1, P.budget))} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 64 64)"/>`;
  const ring = `<svg viewBox="0 0 128 128" width="150" height="150"><circle cx="64" cy="64" r="54" fill="none" stroke="var(--sand)" stroke-width="12"/>${seg(spent, 0, 'var(--brand)')}${seg(committed, Math.min(C, C * spent / Math.max(1, P.budget)), 'var(--sage)')}</svg>`;
  const open = P.quotes.filter(q => q.status === 'geldi');
  const byTrade = {};
  open.forEach(q => { if (!byTrade[q.trade] || q.amount < byTrade[q.trade].amount) byTrade[q.trade] = q; });
  const cats = ['Malzeme', 'İşçilik', 'Mobilya', 'Diğer'], catC = ['var(--brand)', 'var(--sage)', 'var(--indigo)', 'var(--gold)'];
  const catSum = cats.map(c => sum(P.expenses.filter(e => e.cat === c), e => e.amount));
  const mood = S.saved.map(idea).filter(Boolean);
  const qOrder = { geldi: 0, bekliyor: 1, kabul: 2, red: 3 };
  setTimeout(() => { if (view === 'projem' && newQuotes()) { S.seenQuotes.push(...open.map(q => q.id)); save(); } }, 1500);

  return `
  <div class="page-head"><div><h1>${esc(P.name)}</h1><p>${STEPS[P.step]} aşamasındasın · ${P.tasks.filter(t => !t.done).length} yapılacak iş</p></div><button class="btn" data-act="editProject">${I('edit', 16)}Düzenle</button></div>
  <section class="card proj-hero">
    <div class="ring">${ring}<div class="ring-c"><div><b>%${used}</b><span>bütçe kullanımı</span></div></div></div>
    <div>
      <div class="money">
        <div><span>${I('wallet', 14)}Bütçe</span><b class="num">${fmtTL(P.budget)}</b></div>
        <div><span><i class="dot" style="color:var(--brand)"></i>Harcanan</span><b class="num">${fmtTL(spent)}</b></div>
        <div><span><i class="dot" style="color:var(--sage)"></i>Anlaşılan teklifler</span><b class="num">${fmtTL(committed)}</b></div>
        <div><span>Kalan</span><b class="num" style="color:${left < 0 ? 'var(--brand-2)' : 'var(--ok)'}">${fmtTL(left)}</b></div>
      </div>
      <div style="margin-top:20px"><div class="steps">${STEPS.map((s, i) => `<button class="step ${i < P.step ? 'done' : i === P.step ? 'cur' : ''}" data-act="step" data-arg="${i}" title="${s}"><i></i><span>${s}</span></button>`).join('')}</div></div>
    </div>
  </section>

  <div class="grid g2 section" style="margin-top:20px">
    <section class="card">
      <div class="section-head"><h2>Teklifler</h2><button class="link" data-act="go" data-arg="ustalar">+ Yeni teklif iste</button></div>
      ${P.quotes.length ? [...P.quotes].sort((a, b) => (qOrder[a.status] ?? 9) - (qOrder[b.status] ?? 9) || b.at - a.at).map(q => {
        const u = ustaSafe(q.ustaId); const best = q.status === 'geldi' && byTrade[q.trade] === q && open.filter(x => x.trade === q.trade).length > 1;
        return `<div class="row q-row ${best ? 'best' : ''}">${avatar(u, 'sm')}
          <div class="grow"><div class="row-title">${esc(q.trade)} <span class="faint" style="font-weight:400">· ${esc(q.room)}</span></div><div class="row-sub">${esc(u.name)}${q.status !== 'bekliyor' ? ` · ${q.days} gün` : ''}</div></div>
          ${q.status === 'bekliyor' ? `<span class="pill">${I('clock', 13)}Bekleniyor</span>` :
            `<div class="q-side" style="text-align:right"><div class="num" style="font-weight:700">${fmtTL(q.amount)}</div>
            ${q.status === 'geldi' ? `<div class="q-acts" style="display:flex;gap:6px;margin-top:6px;justify-content:flex-end"><button class="btn btn-ghost btn-sm" data-act="qreject" data-id="${q.id}">Reddet</button><button class="btn btn-dark btn-sm" data-act="qaccept" data-id="${q.id}">Kabul et</button></div>` :
              q.status === 'kabul' ? '<span class="pill ok">' + I('check', 13) + 'Anlaşıldı</span>' : '<span class="pill">Reddedildi</span>'}</div>`}
        </div>`;
      }).join('') : '<div class="empty">Henüz teklif yok. Ustalar sekmesinden teklif isteyebilirsin.</div>'}
    </section>

    <section class="card">
      <div class="section-head"><h2>Yapılacaklar</h2><span class="faint" style="font-size:13px">${P.tasks.filter(t => t.done).length}/${P.tasks.length}</span></div>
      ${P.tasks.map(t => `<div class="todo ${t.done ? 'done' : ''}"><button class="todo-box" data-act="toggleTask" data-id="${t.id}" aria-label="Tamamlandı olarak işaretle">${t.done ? I('check', 14, 3) : ''}</button><span class="todo-text">${esc(t.text)}</span><button class="btn btn-ghost btn-sm del" data-act="delTask" data-id="${t.id}" aria-label="Sil">${I('trash', 15)}</button></div>`).join('')}
      <form class="inline-form" data-form="task"><input name="text" placeholder="Yeni iş ekle…" required/><button class="btn btn-dark btn-sm">${I('plus', 15)}</button></form>
    </section>
  </div>

  <div class="grid g2" style="margin-top:18px">
    <section class="card">
      <div class="section-head"><h2>Harcamalar</h2><button class="link" data-act="addExpense">+ Harcama ekle</button></div>
      <div class="stack-bar">${catSum.map((v, i) => `<i style="width:${spent ? v / spent * 100 : 0}%;background:${catC[i]}"></i>`).join('')}</div>
      <div class="legend" style="margin-bottom:10px">${cats.map((c, i) => `<span><i style="background:${catC[i]}"></i>${c} · ${fmtTL(catSum[i])}</span>`).join('')}</div>
      ${[...P.expenses].sort((a, b) => b.date.localeCompare(a.date)).map(e => `<div class="row"><div class="grow"><div class="row-title">${esc(e.title)}</div><div class="row-sub">${esc(e.cat)} · ${fmtDate(e.date)}</div></div><span class="num" style="font-weight:600">${fmtTL(e.amount)}</span><button class="btn btn-ghost btn-sm" data-act="delExpense" data-id="${e.id}" aria-label="Sil">${I('trash', 15)}</button></div>`).join('') || '<div class="empty">Harcama yok.</div>'}
    </section>
    <section class="card">
      <div class="section-head"><h2>İlham panom</h2><button class="link" data-act="moodAll">Tümü</button></div>
      ${mood.length ? `<div class="mood">${mood.map(i => `<div style="cursor:pointer" data-act="idea" data-id="${i.id}">${art(i)}<div style="font-size:13px;font-weight:600;margin-top:6px;line-height:1.3">${esc(i.title)}</div></div>`).join('')}</div>` : '<div class="empty">Keşfet\'te beğendiğin fikirleri kaydet, burada dursun.</div>'}
      <div style="margin-top:18px;padding:16px;border-radius:16px;background:var(--bg);display:flex;gap:14px;align-items:center">
        <span class="q-ic" style="background:var(--grad-sun)">${I('spark', 22)}</span>
        <div style="flex:1"><b>İpucu</b><div class="muted" style="font-size:13px">Aynı iş için en az 3 teklif al; en uygun teklif listede yeşil etiketle işaretlenir.</div></div>
      </div>
    </section>
  </div>`;
}

/* ----- Mesajlar ----- */
function vMesajlar() {
  const ids = Object.keys(S.threads).sort((a, b) => (S.threads[b].at(-1)?.at || 0) - (S.threads[a].at(-1)?.at || 0));
  const isDesktop = window.matchMedia('(min-width: 821px)').matches;
  if (!activeThread && isDesktop && ids.length) activeThread = ids[0];
  if (activeThread && S.unread[activeThread]) { delete S.unread[activeThread]; save(); setTimeout(renderNavOnly, 0); }
  const u = activeThread && ustaSafe(activeThread);
  const msgs = activeThread ? S.threads[activeThread] || [] : [];
  return `
  <div class="page-head"><div><h1>Mesajlar</h1><p>Ustalarla tüm konuşmaların tek yerde.</p></div></div>
  ${ids.length ? `<div class="msg ${activeThread ? 'has-active' : ''}">
    <div class="threads">${ids.map(id => {
      const t = ustaSafe(id), last = S.threads[id].at(-1);
      return `<div class="thread ${id === activeThread ? 'active' : ''}" data-act="thread" data-id="${id}">${avatar(t, 'sm')}<div class="grow"><div class="thread-top"><b>${esc(t.name)}</b><span class="faint" style="font-size:11.5px">${last ? fmtTime(last.at) : ''}</span></div><div class="thread-last">${typing[id] ? '<em>yazıyor…</em>' : esc(last ? (last.from === 'me' ? 'Sen: ' : '') + last.text : '')}</div></div>${S.unread[id] ? `<span class="badge">${S.unread[id]}</span>` : ''}</div>`;
    }).join('')}</div>
    <div class="chat">${u ? `
      <div class="chat-head"><button class="btn btn-ghost btn-sm back-btn" data-act="closeThread" style="padding:6px" aria-label="Geri">${I('back')}</button>${avatar(u, 'sm')}<div style="flex:1"><b>${esc(u.name)}</b><div class="faint" style="font-size:12px">${esc(u.trade)} · yanıt ${esc(u.response)}</div></div><button class="btn btn-sm" data-act="usta" data-id="${u.id}">Profil</button><button class="btn btn-brand btn-sm" data-act="quote" data-id="${u.id}">Teklif iste</button></div>
      <div class="chat-body" id="chat-body">${msgs.map(m => `<div class="bubble ${m.from === 'me' ? 'me' : m.from === 'sys' ? 'sys' : 'them'}">${esc(m.text)}${m.from !== 'sys' ? `<time>${fmtTime(m.at)}</time>` : ''}</div>`).join('')}${typing[activeThread] ? '<div class="typing"><i></i><i></i><i></i></div>' : ''}</div>
      <div class="chat-quick">${['Keşif için ne zaman uygunsunuz?', 'Malzeme fiyata dahil mi?', 'Fotoğraf göndereyim mi?', 'Ne zaman başlayabilirsiniz?'].map(t => `<button class="chip" data-act="quick" data-arg="${t}">${t}</button>`).join('')}</div>
      <form class="chat-input" data-form="msg"><input name="text" placeholder="Mesaj yaz…" autocomplete="off" required/><button class="send" aria-label="Gönder">${I('send', 18)}</button></form>` : '<div class="empty" style="margin:auto">Bir konuşma seç.</div>'}
    </div>
  </div>` : `<div class="card empty"><div class="serif">Henüz mesajın yok</div>Bir ustanın profilinden mesaj gönderebilir ya da teklif isteyebilirsin.<div style="margin-top:14px"><button class="btn btn-brand" data-act="go" data-arg="ustalar">Usta bul</button></div></div>`}`;
}
function scrollChat() { const b = $('#chat-body'); if (b) b.scrollTop = b.scrollHeight; }
function renderNavOnly() {
  $('#side-nav').innerHTML = NAV.map(([k, l, ic]) => `<button class="nav-item ${view === k ? 'active' : ''}" data-act="go" data-arg="${k}">${I(ic)}${l}${navBadge(k) ? `<span class="badge">${navBadge(k)}</span>` : ''}</button>`).join('');
  $('#tabbar').innerHTML = NAV.map(([k, l, ic]) => `<button class="tab ${view === k ? 'active' : ''}" data-act="go" data-arg="${k}">${I(ic, 22)}${l}${navBadge(k) ? `<span class="badge">${navBadge(k)}</span>` : ''}</button>`).join('');
}

/* =========================================================
   Alt pencereler
   ========================================================= */
function openSheet(html, narrow) {
  const sh = $('#sheet');
  sh.className = 'sheet' + (narrow ? ' narrow' : '');
  sh.innerHTML = `<button class="icon-btn sheet-close" data-act="closeSheet" aria-label="Kapat">${I('close', 18)}</button>` + html;
  $('#sheet-bg').classList.add('open');
  sh.scrollTop = 0;
  document.body.style.overflow = 'hidden';
}
function closeSheet() { $('#sheet-bg').classList.remove('open'); document.body.style.overflow = ''; }

function ideaSheet(i) {
  const e = estimate(i), on = S.saved.includes(i.id), tr = tradesFor(i);
  openSheet(`
    <div class="art top">${roomImg(i, '(max-width: 820px) 100vw, 760px', true)}</div>
    <div class="sheet-pad">
      <div class="chips"><span class="pill">${esc(i.room)}</span><span class="pill brand">${esc(i.style)}</span></div>
      <h2 style="margin-top:12px">${esc(i.title)}</h2>
      <p class="muted" style="margin-top:8px;font-size:15px">${esc(i.desc || STYLES[i.style].desc + '.')}</p>
      <div class="facts">
        <div><span>Tahmini bütçe</span><b>${fmtK(e.lo)} – ${fmtK(e.hi)}</b></div>
        <div><span>Süre</span><b>${e.weeks}</b></div>
        <div><span>Örnek alan</span><b>${ROOM_AREA[i.room]} m²</b></div>
      </div>
      <div class="h-label">Renk & malzeme</div>
      <div class="chips">${(() => {
        const wi = wallInfo(i.wall), fl = FLOORS[i.floor] || FLOORS['Meşe parke'], st = STYLES[i.style] || STYLES['İskandinav'];
        return [[`${wi.label} (${wi.hex}) duvar`, wi.hex], [i.floor, fl.c], ['Vurgu rengi', st.accent]].map(([n, c]) => `<span class="pill" style="background:var(--bg);padding:6px 12px 6px 6px"><i style="width:22px;height:22px;border-radius:50%;background:${c};box-shadow:inset 0 0 0 1px rgba(0,0,0,.1)"></i>${esc(n)}</span>`).join('');
      })()}</div>
      <div class="h-label">Bu işte kimler lazım?</div>
      <div class="chips">${tr.map(t => `<button class="chip" data-act="trade" data-arg="${t}">${I('tool', 14)}${t} · ${USTALAR.filter(u => u.trade === t).length} usta</button>`).join('')}</div>
      ${i.tips && i.tips.length ? `<div class="h-label">Uzman ipuçları</div><ul class="tips">${i.tips.map(t => `<li>${I('check', 18, 2.2)}<span>${esc(t)}</span></li>`).join('')}</ul>` : ''}
    </div>
    <div class="sheet-actions">
      <button class="btn" data-act="save" data-id="${i.id}">${I('heart', 16)}${on ? 'Kaydedildi' : 'Kaydet'}</button>
      <button class="btn" data-act="toStudio" data-id="${i.id}">${I('palette', 16)}Stüdyoda dene</button>
      <button class="btn btn-brand" data-act="toProject" data-id="${i.id}">Projeme ekle</button>
    </div>`);
}

function ustaSheet(u) {
  const pf = portfolioFor(u), rv = reviewsFor(u);
  openSheet(`
    <div class="sheet-pad">
      <div style="display:flex;gap:16px;align-items:center">${avatar(u, 'lg')}<div>
        <h2 style="display:flex;align-items:center;gap:8px">${esc(u.name)}${u.verified ? `<span class="verified">${I('shield', 22)}</span>` : ''}</h2>
        <div style="color:var(--brand-2);font-weight:600">${esc(u.trade)}</div>
        <div class="usta-meta" style="margin-top:4px">${stars(u.rating)}<span>(${u.reviews} yorum)</span><span>${I('pin', 14)}${esc(u.district)}, ${esc(u.city)}</span></div></div></div>
      <div class="facts">
        <div><span>Deneyim</span><b>${u.years} yıl</b></div>
        <div><span>Tamamlanan iş</span><b>${u.jobs}</b></div>
        <div><span>Yanıt süresi</span><b>${esc(u.response)}</b></div>
      </div>
      <p style="font-size:15px">${esc(u.bio)}</p>
      <div class="chips" style="margin-top:12px">${u.verified ? `<span class="pill ok">${I('shield', 13)}Kimlik & belge doğrulandı</span>` : '<span class="pill">Doğrulama bekleniyor</span>'}${u.available ? '<span class="pill ok"><span class="dot"></span>Bu hafta müsait</span>' : '<span class="pill">Gelecek hafta müsait</span>'}<span class="pill">${esc(u.price)}</span></div>
      <div class="h-label">Önceki işlerinden</div>
      <div class="grid" style="gap:10px;grid-template-columns:repeat(3,minmax(0,1fr))">${pf.map(p => `<div style="cursor:pointer" data-act="idea" data-id="${p.id}">${art(p, '', '240px')}<div style="font-size:12.5px;margin-top:5px;font-weight:600">${esc(p.room)}</div></div>`).join('')}</div>
      <div class="h-label">Müşteri yorumları</div>
      ${rv.map(r => `<div class="review"><div style="display:flex;justify-content:space-between"><b>${r.name}</b><span class="faint" style="font-size:12px">${r.ago} gün önce</span></div><div class="stars" style="margin:2px 0 4px">${STAR(13).repeat(r.r)}</div><div class="muted">${esc(r.text)}</div></div>`).join('')}
    </div>
    <div class="sheet-actions">
      <button class="btn" data-act="message" data-id="${u.id}">${I('chat', 16)}Mesaj gönder</button>
      <button class="btn btn-brand" data-act="quote" data-id="${u.id}">Ücretsiz teklif iste</button>
    </div>`);
}

function quoteSheet(u) {
  if (!u) return;
  const room = S.studio.room, wi = wallInfo(S.studio.wall);
  openSheet(`
    <form class="sheet-pad" data-form="quote" data-usta="${esc(u.id)}">
      <div style="display:flex;gap:12px;align-items:center">${avatar(u)}<div><div class="faint" style="font-size:12.5px">Teklif talebi</div><b style="font-size:17px">${esc(u.name)}</b> <span class="muted">· ${esc(u.trade)}</span></div></div>
      <h2 style="margin-top:18px">İşini anlat, teklif gelsin</h2>
      <p class="muted">Talebin ustaya mesaj olarak iletilir; seçtiğin resmi RAL renk kodu otomatik eklenir.</p>
      <div class="form-grid">
        <label class="field"><span>Oda</span><select name="room">${ROOMS.map(r => `<option ${r === room ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
        <label class="field"><span>Yaklaşık alan (m²)</span><input name="area" type="number" min="1" max="500" value="${S.studio.area || ROOM_AREA[room]}" required/></label>
        <label class="field"><span>Ne zaman başlansın?</span><select name="when"><option>Bu hafta</option><option selected>2 hafta içinde</option><option>Bu ay</option><option>Esnek</option></select></label>
        <label class="field"><span>Malzeme</span><select name="mat"><option>Usta getirsin</option><option>Ben alacağım</option><option>Henüz bilmiyorum</option></select></label>
        <label class="field wide"><span>Açıklama, Röleve Ölçüsü &amp; RAL Renk Kodu</span><textarea name="note" placeholder="Örn. Salon ve koridor boyanacak, tavanda küçük çatlaklar var.">${S.studio.room === room ? `${S.studio.style} tarzı, Duvar rengi: ${wi.label} (${wi.hex}), Zemin: ${S.studio.floor}${S.studio.cadSpec?.active && S.studio.cadSpec.room === room ? ` · Mimari Röleve: ${S.studio.cadSpec.summary}, Net Duvar: ${S.studio.cadSpec.netWallM2} m², Süpürgelik: ${S.studio.cadSpec.skirtM} mt` : ''} düşünüyorum.` : ''}</textarea></label>
      </div>
      <div style="display:flex;gap:10px;margin-top:20px"><button type="button" class="btn" data-act="closeSheet" style="flex:1">Vazgeç</button><button class="btn btn-brand" style="flex:2">Teklif iste</button></div>
    </form>`, true);
}

/* ---------- Evrensel RAL Classic Renk Kartelası Penceresi ---------- */
function renderRalCards() {
  const R = window.MOU_RAL;
  if (!R) return '<div class="empty">Renk kartelası yüklenemedi.</div>';
  const list = R.search(ralModalCtx.q, ralModalCtx.series);
  const curHex = ralModalCtx.target === '3d' ? (ralModalCtx.curHex || '').toUpperCase() : wallInfo(S.studio.wall).hex.toUpperCase();
  if (!list.length) return `<div class="empty" style="grid-column:1/-1"><div class="serif">Eşleşen RAL kodu bulunamadı</div>“7016”, “9010”, “Antrasit”, “Adaçayı” veya “#EFE9DC” gibi bir kod deneyin.</div>`;
  return list.map(c => `<button type="button" class="ral-card ${curHex === c.hex ? 'active' : ''}" data-act="pickRal" data-arg="${esc(c.code)}">
    <div class="ral-sw-box" style="background:${c.hex}"><span>${c.hex}</span></div>
    <div class="ral-card-b"><b>${esc(c.ral)}</b><small>${esc(c.name)}</small></div>
  </button>`).join('');
}

function ralSheet(target = 'wall', itemTitle = '', curHex = '') {
  const R = window.MOU_RAL;
  if (!R) { toast('RAL kartelası yüklenemedi'); return; }
  const wi = wallInfo(S.studio.wall);
  const initHex = (target === '3d' && R.normHex(curHex)) ? R.normHex(curHex) : wi.hex;
  const near = R.nearest(initHex);
  ralModalCtx = { target, itemTitle, curHex: initHex, series: 'fav', q: '' };
  const seriesTabs = [{ id: 'fav', label: 'Mimari Favoriler' }, { id: 'all', label: `Tümü (${R.LIST.length})` }, ...R.SERIES.slice(1)];
  openSheet(`
    <div class="sheet-pad">
      <div class="chips"><span class="pill brand">${I('palette', 13)}Evrensel RAL Classic Standardı</span><span class="pill">${R.LIST.length} Resmi Kod + Özel HEX</span></div>
      <h2 style="margin-top:10px">${target === '3d' ? `${esc(itemTitle || '3B Eşya')} için RAL Seç` : 'RAL Classic Renk Kartelası'}</h2>
      <p class="muted" style="margin-top:6px">Dünya genelinde tüm boya markaları, mimarlar, mobilya ve doğrama ustalarının ortak kullandığı resmi renk kodları.</p>
      <div class="search" style="margin-top:16px">${I('search', 18)}<input id="ral-modal-q" type="search" placeholder="RAL numarası (ör. 7016, 9010), renk adı (Antrasit, Krem, Adaçayı) veya #HEX yaz…" autocomplete="off"/></div>
      <div class="chips scroll" id="ral-series-tabs" style="margin-top:12px">
        ${seriesTabs.map(s => `<button type="button" class="chip ${ralModalCtx.series === s.id ? 'active' : ''}" data-act="ralSeries" data-arg="${s.id}">${esc(s.label)}</button>`).join('')}
      </div>
      <div class="ral-grid" id="ral-modal-grid">${renderRalCards()}</div>
      <div class="ral-hex-row">
        <input type="color" id="ral-custom-picker" value="${initHex}" aria-label="Özel renk seçici"/>
        <div class="ral-inp-wrap" style="max-width:170px">${I('edit', 14)}<input id="ral-custom-hex" class="ral-inp" value="${initHex}" maxlength="7" placeholder="#EFE9DC" aria-label="Özel HEX kodu"/></div>
        <span class="muted" id="ral-nearest-hint" style="font-size:12.5px">En yakın resmi kod: <b>${near ? esc(near.label) : '—'}</b></span>
        <button type="button" class="btn btn-dark btn-sm" style="margin-left:auto" data-act="applyCustomHex">Özel HEX uygula</button>
      </div>
    </div>`);
  setTimeout(() => $('#ral-modal-q')?.focus(), 60);
}
window.openRalFor3D = (curHex, itemTitle) => ralSheet('3d', itemTitle, curHex);

function formSheet(title, fields, form, submitLabel = 'Kaydet') {
  openSheet(`<form class="sheet-pad" data-form="${form}"><h2>${title}</h2><div class="form-grid">${fields}</div>
    <div style="display:flex;gap:10px;margin-top:20px"><button type="button" class="btn" data-act="closeSheet" style="flex:1">Vazgeç</button><button class="btn btn-brand" style="flex:2">${submitLabel}</button></div></form>`, true);
}

/* =========================================================
   Simülasyon: usta yanıtları
   ========================================================= */
const REPLIES = [
  [/keşif|ne zaman uygun/i, 'Yarın öğleden sonra keşfe gelebilirim. Adresinizi ve uygun saatinizi yazar mısınız?'],
  [/malzeme/i, 'Standart malzeme fiyata dahil. Marka tercihiniz varsa ona göre güncelleyebilirim.'],
  [/fotoğraf|foto/i, 'Lütfen gönderin, fotoğrafla çok daha net fiyat verebilirim.'],
  [/başla/i, 'Takvimime göre önümüzdeki hafta başı başlayabilirim.'],
  [/.*/, 'Mesajınızı aldım, en kısa sürede dönüş yapacağım. Teşekkürler!'],
];
function pushMsg(id, from, text) { (S.threads[id] = S.threads[id] || []).push({ from, text, at: Date.now() }); }
function simulateReply(id, text, delay = 1800) {
  typing[id] = true; if (view === 'mesajlar') { render(); }
  setTimeout(() => {
    delete typing[id];
    const reply = (REPLIES.find(([re]) => re.test(text)) || REPLIES.at(-1))[1];
    pushMsg(id, 'them', reply);
    if (!(view === 'mesajlar' && activeThread === id)) { S.unread[id] = (S.unread[id] || 0) + 1; toast(`${ustaSafe(id).name}: ${reply.slice(0, 48)}…`, 'chat'); }
    save(); if (view === 'mesajlar') render(); else renderNavOnly();
  }, delay);
}
function resolveQuote(q, delay) {
  setTimeout(() => {
    const cur = S.project.quotes.find(x => x.id === q.id);
    if (!cur || cur.status !== 'bekliyor') return;
    const R = seeded(q.id), rateFn = RATE[cur.trade] || (A => 15000 + A * 900);
    cur.amount = Math.round(rateFn(Math.max(1, cur.area || 15)) * (.88 + R() * .3) / 500) * 500;
    cur.days = Math.max(2, Math.min(30, Math.round(cur.amount / 9000)));
    cur.status = 'geldi';
    pushMsg(cur.ustaId, 'them', `Talebinizi inceledim. ${cur.area} m² ${lower(cur.room)} için tahmini teklifim ${fmtTL(cur.amount)}, süre yaklaşık ${cur.days} gün. Keşiften sonra kesinleştiririz.`);
    if (!(view === 'mesajlar' && activeThread === cur.ustaId)) S.unread[cur.ustaId] = (S.unread[cur.ustaId] || 0) + 1;
    save();
    toast(`Yeni teklif: ${ustaSafe(cur.ustaId).name} · ${fmtTL(cur.amount)}`, 'bell');
    render();
  }, delay);
}
S.project.quotes.filter(q => q.status === 'bekliyor').forEach(q => resolveQuote(q, 2500));

/* =========================================================
   Eylemler
   ========================================================= */
const ACT = {
  go: a => { if (a === 'mesajlar' && !window.matchMedia('(min-width: 821px)').matches) activeThread = null; go(a); },
  calc: () => { tasarlaTab = 'calc'; go('tasarla'); },
  cad: () => { tasarlaTab = 'cad'; go('tasarla'); },
  clearCad3D: () => { S.studio.cadSpec = null; S.studio.area = ROOM_AREA[S.studio.room] || 25; save(); render(); toast('Varsayılan oda ölçülerine dönüldü'); },
  reset: () => { if (confirm('Kayıtlı fikirler, proje, teklifler ve mesajlar silinip örnek veriler yüklensin mi?')) { S = seed(); save(); go('kesfet'); toast('Örnek veriler yüklendi'); } },
  idea: (a, id) => { const i = idea(id); if (i) ideaSheet(i); },
  usta: (a, id) => { const u = usta(id); if (u) ustaSheet(u); },
  quote: (a, id) => { const u = usta(id); if (u) quoteSheet(u); },
  closeSheet: () => closeSheet(),
  openRal: a => ralSheet(a || 'wall'),
  ralSeries: a => {
    ralModalCtx.series = a;
    document.querySelectorAll('#ral-series-tabs .chip').forEach(b => b.classList.toggle('active', b.dataset.arg === a));
    const g = $('#ral-modal-grid'); if (g) g.innerHTML = renderRalCards();
  },
  pickRal: a => {
    const c = window.MOU_RAL?.BY_CODE[a];
    if (!c) return;
    if (ralModalCtx.target === '3d') {
      window.Studio3D?.applySelectedColor?.(c.hex, c.label);
      closeSheet();
      toast(`${c.label} (${c.hex}) uygulandı`, 'palette');
      return;
    }
    S.studio.wall = c.label;
    save(); closeSheet();
    const y = window.scrollY; render(); window.scrollTo(0, y);
    toast(`Duvar rengi: ${c.label} (${c.hex})`, 'palette');
  },
  applyCustomHex: () => {
    const hx = window.MOU_RAL?.normHex($('#ral-custom-hex')?.value || $('#ral-custom-picker')?.value);
    if (!hx) { toast('Geçerli bir HEX renk kodu girin (ör. #EFE9DC)'); return; }
    const near = window.MOU_RAL?.nearest(hx);
    const exact = window.MOU_RAL?.BY_HEX[hx];
    if (ralModalCtx.target === '3d') {
      const lbl = exact ? exact.label : `${hx}${near ? ` (≈ ${near.ral})` : ''}`;
      window.Studio3D?.applySelectedColor?.(hx, lbl);
      closeSheet();
      toast(`${lbl} uygulandı`, 'palette');
      return;
    }
    S.studio.wall = exact ? exact.label : hx;
    save(); closeSheet();
    const y = window.scrollY; render(); window.scrollTo(0, y);
    toast(`Duvar rengi: ${wallInfo(S.studio.wall).label}`, 'palette');
  },
  save: (a, id, el) => {
    const on = S.saved.includes(id);
    S.saved = on ? S.saved.filter(x => x !== id) : [...S.saved, id];
    save(); toast(on ? 'Kaydedilenlerden çıkarıldı' : 'İlham panona eklendi', 'heart');
    if ($('#sheet-bg').classList.contains('open') && el.closest('.sheet')) ideaSheet(idea(id));
    if (view === 'kesfet') $('#results').innerHTML = kesfetResults(); else render();
  },
  kroom: a => { kf.room = a; kf.saved = false; $('#results').innerHTML = kesfetResults(); },
  kstyle: a => { kf.style = a; kf.saved = false; $('#results').innerHTML = kesfetResults(); },
  ksaved: () => { kf.saved = !kf.saved; $('#results').innerHTML = kesfetResults(); },
  clearq: () => { kf.q = ''; const s = $('#search'); if (s) s.value = ''; $('#results').innerHTML = kesfetResults(); },
  moodAll: () => { kf = { room: 'Tümü', style: 'Tümü', saved: true, q: '' }; go('kesfet'); },
  trade: a => { closeSheet(); uf.trade = a; go('ustalar'); },
  ftrade: a => { uf.trade = a; render(); },
  allCities: () => { uf.city = 'Tümü'; render(); },
  notifyCity: () => toast(`${uf.city} ilinde usta katıldığında sana haber vereceğiz`, 'bell'),
  ttab: a => { tasarlaTab = a; render(); if (a === 'calc') updateCalcs(); },
  st: a => {
    const [k, v] = a.split('|'); S.studio[k] = v;
    if (k === 'room') {
      if (S.studio.cadSpec && S.studio.cadSpec.room !== v) S.studio.cadSpec = null;
      S.studio.area = S.studio.cadSpec?.netM2 ? Math.round(S.studio.cadSpec.netM2) : ROOM_AREA[v];
    }
    save(); const y = window.scrollY; render(); window.scrollTo(0, y);
  },
  studioSave: () => {
    const o = S.studio, wi = wallInfo(o.wall);
    const ex = S.custom.find(c => c.room === o.room && c.style === o.style && c.wall === o.wall && c.floor === o.floor);
    if (ex) { if (!S.saved.includes(ex.id)) S.saved.push(ex.id); save(); toast('Bu tasarım zaten kayıtlı'); return; }
    let snap = null; try { snap = window.Studio3D?.snapshot?.(720) || null; } catch (e) { snap = null; }
    const c = { id: 'c' + uid(), title: `Benim ${lower(o.room)} tasarımım`, room: o.room, style: o.style, wall: o.wall, floor: o.floor, desc: `${o.style} tarzında, ${wi.label} (${wi.hex}) duvar ve ${o.floor} zeminle stüdyoda hazırladığın tasarım.`, tips: [], ...(snap ? { snap } : {}) };
    S.custom.unshift(c); S.saved.push(c.id); save(); toast('Tasarımın ilham panona kaydedildi', 'heart');
  },
  studioUsta: () => { const tr = tradesFor(S.studio); uf.trade = tr[0]; go('ustalar'); toast(`Önerilen işler: ${tr.join(', ')}`, 'tool'); },
  toStudio: (a, id) => { const i = idea(id); if (!i) return; S.studio = { room: i.room, style: i.style, wall: i.wall, floor: i.floor, area: ROOM_AREA[i.room] || 20 }; save(); closeSheet(); tasarlaTab = 'studio'; go('tasarla'); },
  toProject: (a, id) => {
    const i = idea(id); if (!i) return; let n = 0;
    tradesFor(i).forEach(t => { const text = `${t} için teklif al (${i.room})`; if (!S.project.tasks.some(x => x.text === text)) { S.project.tasks.push({ id: uid(), text, done: false }); n++; } });
    if (!S.saved.includes(id)) S.saved.push(id);
    save(); closeSheet(); toast(n ? `Projene ${n} yeni iş eklendi` : 'Bu fikir zaten projende', 'board'); renderNavOnly();
  },
  message: (a, id) => { if (!id) return; if (!S.threads[id]) S.threads[id] = []; activeThread = id; save(); closeSheet(); go('mesajlar'); setTimeout(() => $('.chat-input input')?.focus(), 100); },
  thread: (a, id) => { activeThread = id; render(); },
  closeThread: () => { activeThread = null; render(); },
  quick: a => { if (!activeThread) return; pushMsg(activeThread, 'me', a); save(); render(); simulateReply(activeThread, a); },
  step: a => { S.project.step = Math.min(7, Math.max(0, +a || 0)); save(); render(); },
  toggleTask: (a, id) => { const t = S.project.tasks.find(x => x.id === id); if (!t) return; t.done = !t.done; save(); render(); },
  delTask: (a, id) => { S.project.tasks = S.project.tasks.filter(x => x.id !== id); save(); render(); },
  delExpense: (a, id) => { if (!confirm('Harcama silinsin mi?')) return; S.project.expenses = S.project.expenses.filter(x => x.id !== id); save(); render(); },
  qaccept: (a, id) => {
    const q = S.project.quotes.find(x => x.id === id); if (!q) return; q.status = 'kabul';
    pushMsg(q.ustaId, 'sys', `${q.trade} teklifi (${fmtTL(q.amount)}) kabul edildi.`);
    if (S.project.step < 2) S.project.step = 2;
    save(); render(); toast(`${ustaSafe(q.ustaId).name} ile anlaştın`, 'check');
  },
  qreject: (a, id) => { const q = S.project.quotes.find(x => x.id === id); if (!q) return; q.status = 'red'; save(); render(); },
  addExpense: () => formSheet('Harcama ekle', `
    <label class="field wide"><span>Ne için?</span><input name="title" required placeholder="Örn. Parke süpürgeliği"/></label>
    <label class="field"><span>Kategori</span><select name="cat"><option>Malzeme</option><option>İşçilik</option><option>Mobilya</option><option>Diğer</option></select></label>
    <label class="field"><span>Tutar (₺)</span><input name="amount" type="number" min="0" step="any" required/></label>
    <label class="field"><span>Tarih</span><input name="date" type="date" value="${iso(new Date())}" required/></label>`, 'expense', 'Ekle'),
  editProject: () => formSheet('Projeyi düzenle', `
    <label class="field wide"><span>Proje adı</span><input name="name" value="${esc(S.project.name)}" required/></label>
    <label class="field wide"><span>Toplam bütçe (₺)</span><input name="budget" type="number" min="0" step="1000" value="${S.project.budget}" required/></label>`, 'project'),
};

document.addEventListener('click', e => {
  const drop = $('#ral-inline-drop');
  if (drop && !e.target.closest('.ral-bar')) drop.classList.remove('open');
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  e.preventDefault(); e.stopPropagation();
  try { fn(el.dataset.arg, el.dataset.id, el); } catch (err) { console.error('[MOU Eylem Hatası]', err); }
});
$('#sheet-bg').addEventListener('mousedown', e => { if (e.target.id === 'sheet-bg') closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSheet(); $('#ral-inline-drop')?.classList.remove('open'); } });

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'search') { kf.q = t.value.trim(); $('#results').innerHTML = kesfetResults(); }
  if (t.id === 'area') { S.studio.area = Math.max(4, +t.value || 4); $('#area-l').textContent = S.studio.area + ' m²'; $('#est').innerHTML = estBlock(); save(); }
  if (t.dataset.calc) {
    if (t.type === 'checkbox') calc[t.dataset.calc] = t.checked;
    else { const v = parseFloat(t.value); calc[t.dataset.calc] = Number.isFinite(v) && v >= 0 ? v : 0; }
    updateCalcs();
  }
  if (t.id === 'ral-inline-q') {
    const q = t.value.trim(), drop = $('#ral-inline-drop');
    if (!drop || !window.MOU_RAL) return;
    if (!q) { drop.classList.remove('open'); drop.innerHTML = ''; return; }
    const matches = window.MOU_RAL.search(q, 'all').slice(0, 8);
    const hx = window.MOU_RAL.normHex(q);
    let html = matches.map(c => `<button type="button" class="ral-opt" data-act="st" data-arg="wall|${esc(c.label)}"><i style="background:${c.hex}"></i><div><b>${esc(c.ral)}</b><span>${esc(c.name)}</span></div><em>${c.hex}</em></button>`).join('');
    if (hx && !window.MOU_RAL.BY_HEX[hx]) {
      const near = window.MOU_RAL.nearest(hx);
      html = `<button type="button" class="ral-opt" data-act="st" data-arg="wall|${hx}"><i style="background:${hx}"></i><div><b>Özel HEX ${hx}</b><span>${near ? `En yakın: ${esc(near.label)}` : 'Özel renk'}</span></div><em>Seç</em></button>` + html;
    }
    drop.innerHTML = html || '<div class="muted" style="padding:10px 12px;font-size:12.5px">Eşleşen RAL kodu bulunamadı.</div>';
    drop.classList.add('open');
  }
  if (t.id === 'ral-modal-q') {
    ralModalCtx.q = t.value.trim();
    const g = $('#ral-modal-grid'); if (g) g.innerHTML = renderRalCards();
  }
  if (t.id === 'ral-custom-picker' || t.id === 'ral-custom-hex') {
    const hx = window.MOU_RAL?.normHex(t.value);
    if (hx) {
      if (t.id === 'ral-custom-picker' && $('#ral-custom-hex')) $('#ral-custom-hex').value = hx;
      if (t.id === 'ral-custom-hex' && $('#ral-custom-picker')) $('#ral-custom-picker').value = hx;
      const near = window.MOU_RAL?.nearest(hx), hint = $('#ral-nearest-hint');
      if (hint) hint.innerHTML = `En yakın resmi kod: <b>${near ? esc(near.label) : '—'}</b>`;
    }
  }
});
document.addEventListener('change', e => {
  const f = e.target.dataset.filter;
  if (f) { uf[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; render(); }
  if (e.target.dataset.calc && e.target.type === 'checkbox') { calc.pceil = e.target.checked; updateCalcs(); }
});

document.addEventListener('submit', e => {
  const form = e.target, kind = form.dataset.form;
  if (!kind) return;
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  if (kind === 'task') { const tx = (d.text || '').trim(); if (!tx) return; S.project.tasks.push({ id: uid(), text: tx, done: false }); save(); render(); setTimeout(() => $('.inline-form input')?.focus(), 50); }
  if (kind === 'expense') { const title = (d.title || '').trim(), amt = Math.max(0, Number(d.amount) || 0); if (!title) return; S.project.expenses.push({ id: uid(), title, cat: d.cat || 'Diğer', amount: amt, date: d.date || iso(new Date()) }); save(); closeSheet(); render(); toast('Harcama eklendi', 'wallet'); }
  if (kind === 'project') { const nm = (d.name || '').trim(); if (!nm) return; S.project.name = nm; S.project.budget = Math.max(0, Number(d.budget) || 0); save(); closeSheet(); render(); toast('Proje güncellendi'); }
  if (kind === 'msg') { const text = (d.text || '').trim(); if (!text || !activeThread) return; pushMsg(activeThread, 'me', text); save(); render(); setTimeout(() => $('.chat-input input')?.focus(), 30); simulateReply(activeThread, text); }
  if (kind === 'quote') {
    const u = usta(form.dataset.usta); if (!u) return;
    const area = Math.min(2000, Math.max(1, Number(d.area) || 15));
    const q = { id: uid(), ustaId: u.id, trade: u.trade, room: d.room, area, amount: 0, days: 0, status: 'bekliyor', at: Date.now() };
    S.project.quotes.push(q);
    pushMsg(u.id, 'me', `Teklif talebi · ${d.room}, ${area} m² · ${d.when} · ${d.mat}.${d.note ? ' ' + d.note.trim() : ''}`);
    if (S.project.step < 1) S.project.step = 1;
    save(); closeSheet(); render();
    toast(`Talebin ${u.name}'a iletildi. Teklif birazdan gelecek.`, 'send');
    resolveQuote(q, 4500);
  }
});

let toastT;
function toast(msg, ic = 'check') {
  const t = $('#toast'); t.innerHTML = I(ic, 18) + `<span>${esc(msg)}</span>`; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3000);
}

// başka cihazdan gelen veriyle ekranı yenile (sync.js çağırır)
window.MOU_APP = {
  reload() {
    S = load();
    if (activeThread && !S.threads[activeThread]) activeThread = null;
    const st = document.querySelector('.sheet-bg.show, .sheet-bg.open'); if (st) closeSheet();
    render();
  },
};
$('#mark-1').innerHTML = MARK; $('#mark-2').innerHTML = MARK;
render();

/* =========================================================
   Açılış: ilk ziyarette karşılama, sonrakilerde kısa logo animasyonu
   ========================================================= */
const INTRO_KEY = 'mou-intro-v1';
const INTRO_HTML = $('#intro')?.outerHTML || '';
function runIntro(full) {
  let el = $('#intro');
  if (!el) { document.body.insertAdjacentHTML('afterbegin', INTRO_HTML); el = $('#intro'); }
  if (!el) return;
  document.body.classList.add('intro-on');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ilk ziyaret: logo + slogan + karşılama; sonraki ziyaretler: yalnızca kısa logo animasyonu
  el.classList.toggle('short', !full);
  let done = false; const timers = [], T = (fn, ms) => timers.push(setTimeout(fn, ms));
  const onKey = e => { if (e.key === 'Escape' || (e.key === 'Enter' && !full)) exit(); };
  function exit() {
    if (done) return; done = true; timers.forEach(clearTimeout); document.removeEventListener('keydown', onKey);
    try { localStorage.setItem(INTRO_KEY, '1'); } catch (e) { /* gizli mod */ }
    el.classList.add('out'); document.body.classList.remove('intro-on');
    setTimeout(() => el.remove(), 1000);
    setTimeout(() => window.Studio3D?.preload?.()?.catch?.(() => {}), 700); // 3B motoru arka planda ısıt
  }
  $('#intro-skip').onclick = exit; $('#intro-go').onclick = exit;
  document.addEventListener('keydown', onKey);
  void el.offsetWidth; // başlangıç durumunu uygula, sonra geçişleri başlat
  T(() => el.classList.add('s1'), 60);
  if (full) { T(() => el.classList.add('s3'), reduce ? 150 : 1700); T(() => $('#intro-go')?.focus({ preventScroll: true }), reduce ? 300 : 2400); }
  else T(exit, reduce ? 700 : 2300);
}
ACT.intro = () => runIntro(true);
let introSeen = false; try { introSeen = !!localStorage.getItem(INTRO_KEY); } catch (e) { /* gizli mod */ }
runIntro(!introSeen);
