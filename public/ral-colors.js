/* =========================================================================
   Lazım — Evrensel RAL Classic Renk Kartelası & Renk Motoru
   213 Resmi RAL Classic Kodu + Türkçe Mimari İsimlendirme + HEX Çözümleyici
   ========================================================================= */
(function (global) {
  'use strict';

  // Seri tanımları (Mimari filtreleme için)
  const SERIES = [
    { id: 'fav', label: 'Mimari Favoriler' },
    { id: '9', label: '9000 · Beyaz & Siyah' },
    { id: '7', label: '7000 · Gri & Antrasit' },
    { id: '1', label: '1000 · Bej, Krem & Sarı' },
    { id: '6', label: '6000 · Yeşil & Adaçayı' },
    { id: '5', label: '5000 · Mavi & Turkuaz' },
    { id: '8', label: '8000 · Toprak, Kil & Kahve' },
    { id: '3', label: '3000 · Pudra, Mercan & Kırmızı' },
    { id: '2', label: '2000 · Turuncu & Terracotta' },
    { id: '4', label: '4000 · Lavanta & Mor' },
  ];

  // İç mimaride en sık kullanılan favori RAL kodları
  const FAV_CODES = new Set([
    '9010', '9016', '9001', '9002', '9003', '1013', '1015', '1019',
    '7035', '7044', '7047', '7032', '7030', '7038', '7039', '7015', '7016', '7021', '7024',
    '6021', '6019', '6011', '6013', '6003', '6005',
    '5014', '5024', '5020', '5003', '5011',
    '8004', '8023', '8025', '8014', '8017',
    '3012', '3014', '3015', '9005'
  ]);

  // Mevcut 11 hızlı rengin resmi RAL karşılıkları
  const PRESET_TO_RAL = {
    'Kırık Beyaz': '9001',
    'Kum Beji': '1001',
    'Pudra': '3014',
    'Safran': '1017',
    'Kil': '8004',
    'Adaçayı': '6021',
    'Zeytin': '6003',
    'Zümrüt': '6001',
    'Okyanus': '5020',
    'Gece Mavisi': '5003',
    'Antrasit': '7016',
  };

  // Resmi 213 RAL Classic Renk Tablosu [Kod, Türkçe Mimari Ad, Standart sRGB HEX]
  const RAW = [
    // 1000 Serisi — Bej, Fildişi, Sarı
    ['1000', 'Yeşil Bej', '#CDBA88'],
    ['1001', 'Kum Beji', '#D0B084'],
    ['1002', 'Kum Sarısı', '#D2AA6D'],
    ['1003', 'Sinyal Sarısı', '#F9A800'],
    ['1004', 'Altın Sarısı', '#E49E00'],
    ['1005', 'Bal Sarısı', '#CB8E00'],
    ['1006', 'Mısır Sarısı', '#E29000'],
    ['1007', 'Nergis Sarısı', '#E88C00'],
    ['1011', 'Kahve Bej', '#AF804F'],
    ['1012', 'Limon Sarısı', '#DDAF27'],
    ['1013', 'İnci Beyazı (Kırık Beyaz)', '#E3D9C6'],
    ['1014', 'Fildişi', '#DDC49A'],
    ['1015', 'Açık Fildişi', '#E6D2B5'],
    ['1016', 'Kükürt Sarısı', '#F1DD38'],
    ['1017', 'Safran Sarısı', '#F6A950'],
    ['1018', 'Çinko Sarısı', '#FACA30'],
    ['1019', 'Gri Bej (Grej)', '#A48F7A'],
    ['1020', 'Zeytin Sarısı', '#A08F65'],
    ['1021', 'Kolza Sarısı', '#F6B600'],
    ['1023', 'Trafik Sarısı', '#F7B500'],
    ['1024', 'Okra Sarısı', '#BA8F4C'],
    ['1026', 'Fosforlu Sarı', '#FFFF00'],
    ['1027', 'Köri Sarısı', '#A77F0E'],
    ['1028', 'Kavun Sarısı', '#FF9B00'],
    ['1032', 'Katırtırnağı Sarısı', '#E2A300'],
    ['1033', 'Yıldız Çiçeği Sarısı', '#F99A1C'],
    ['1034', 'Pastel Sarı', '#EB9C52'],
    ['1035', 'İnci Bej', '#908370'],
    ['1036', 'İnci Altın', '#80643F'],
    ['1037', 'Güneş Sarısı', '#F09200'],

    // 2000 Serisi — Turuncu & Terracotta
    ['2000', 'Sarı Turuncu', '#DA6E00'],
    ['2001', 'Kırmızı Turuncu', '#BA481B'],
    ['2002', 'Kan Turuncusu', '#BF3922'],
    ['2003', 'Pastel Turuncu', '#F67828'],
    ['2004', 'Saf Turuncu', '#E25303'],
    ['2005', 'Fosforlu Turuncu', '#FF4D06'],
    ['2007', 'Fosforlu Açık Turuncu', '#FFB200'],
    ['2008', 'Açık Kırmızı Turuncu', '#EC6B22'],
    ['2009', 'Trafik Turuncusu', '#DE5307'],
    ['2010', 'Sinyal Turuncusu', '#D05D28'],
    ['2011', 'Koyu Turuncu', '#E26E0E'],
    ['2012', 'Somon Turuncusu', '#D5654D'],
    ['2013', 'İnci Turuncu', '#923E25'],

    // 3000 Serisi — Pudra, Mercan, Kırmızı
    ['3000', 'Ateş Kırmızısı', '#A72920'],
    ['3001', 'Sinyal Kırmızısı', '#9B2423'],
    ['3002', 'Karmin Kırmızısı', '#9B2321'],
    ['3003', 'Yakut Kırmızısı', '#861A22'],
    ['3004', 'Bordo Kırmızı', '#6B1C23'],
    ['3005', 'Şarap Kırmızısı', '#59191F'],
    ['3007', 'Siyah Kırmızı', '#3E2022'],
    ['3009', 'Oksit Kırmızı', '#6D342D'],
    ['3011', 'Kahve Kırmızı', '#792423'],
    ['3012', 'Bej Kırmızı (Sıcak Pudra)', '#C6846D'],
    ['3013', 'Domates Kırmızısı', '#972E25'],
    ['3014', 'Antik Pembe (Pudra)', '#CB7375'],
    ['3015', 'Açık Pudra Pembe', '#D8A0A6'],
    ['3016', 'Mercan Kırmızısı', '#A63D2F'],
    ['3017', 'Gül Pembe', '#CB555D'],
    ['3018', 'Çilek Kırmızısı', '#C73F4A'],
    ['3020', 'Trafik Kırmızısı', '#BB1E10'],
    ['3022', 'Somon Kırmızısı', '#CF6955'],
    ['3024', 'Fosforlu Kırmızı', '#FF2D21'],
    ['3026', 'Fosforlu Açık Kırmızı', '#FF2A1B'],
    ['3027', 'Ahududu Kırmızısı', '#AB273C'],
    ['3028', 'Saf Kırmızı', '#CC2C24'],
    ['3031', 'Oryantal Kırmızı', '#A63437'],
    ['3032', 'İnci Yakut Kırmızısı', '#701D23'],
    ['3033', 'İnci Pembe', '#A53A2E'],

    // 4000 Serisi — Lavanta, Leylak & Mor
    ['4001', 'Kırmızı Leylak', '#816183'],
    ['4002', 'Kızıl Mor', '#8D3C4B'],
    ['4003', 'Funda Moru', '#C4618C'],
    ['4004', 'Bordo Mor', '#651E38'],
    ['4005', 'Mavi Leylak', '#76689A'],
    ['4006', 'Trafik Moru', '#903373'],
    ['4007', 'Mor Menekşe', '#47243C'],
    ['4008', 'Sinyal Moru', '#844C82'],
    ['4009', 'Pastel Mor (Lavanta)', '#9D8692'],
    ['4010', 'Telemagenta', '#BC4077'],
    ['4011', 'İnci Mor', '#6E6387'],
    ['4012', 'İnci Böğürtlen', '#6B6B7E'],

    // 5000 Serisi — Mavi, Gece Mavisi & Turkuaz
    ['5000', 'Mor Mavi', '#314F6F'],
    ['5001', 'Yeşil Mavi', '#0F4C64'],
    ['5002', 'Ultramarin Mavi', '#00387B'],
    ['5003', 'Safir Mavisi (Gece Mavisi)', '#1F3855'],
    ['5004', 'Siyah Mavi', '#191E28'],
    ['5005', 'Sinyal Mavisi', '#005387'],
    ['5007', 'Brillant Mavi', '#376B8C'],
    ['5008', 'Gri Mavi', '#2B3A44'],
    ['5009', 'Azur Mavisi', '#225F78'],
    ['5010', 'Centiyan Mavisi', '#004F7C'],
    ['5011', 'Çelik Mavisi', '#1A2B3C'],
    ['5012', 'Açık Mavi', '#0089B6'],
    ['5013', 'Kobalt Mavisi', '#193153'],
    ['5014', 'Güvercin Mavisi', '#637D96'],
    ['5015', 'Gök Mavisi', '#007CB0'],
    ['5017', 'Trafik Mavisi', '#005B8C'],
    ['5018', 'Turkuaz Mavi', '#058B8C'],
    ['5019', 'Kapri Mavisi', '#005E83'],
    ['5020', 'Okyanus Mavisi', '#00414B'],
    ['5021', 'Su Mavisi', '#007577'],
    ['5022', 'Koyu Gece Mavisi', '#222D5A'],
    ['5023', 'Uzak Mavi', '#42698C'],
    ['5024', 'Pastel Mavi', '#6093AC'],
    ['5025', 'İnci Centiyan Mavisi', '#21697C'],
    ['5026', 'İnci Gece Mavisi', '#0F3052'],

    // 6000 Serisi — Yeşil, Adaçayı & Zeytin
    ['6000', 'Patina Yeşili', '#3C7460'],
    ['6001', 'Zümrüt Yeşili', '#366735'],
    ['6002', 'Yaprak Yeşili', '#325928'],
    ['6003', 'Zeytin Yeşili', '#50533C'],
    ['6004', 'Mavi Yeşil', '#024442'],
    ['6005', 'Yosun Yeşili', '#114232'],
    ['6006', 'Gri Zeytin', '#3C392E'],
    ['6007', 'Şişe Yeşili', '#2C3222'],
    ['6008', 'Kahve Yeşil', '#37342A'],
    ['6009', 'Köknar Yeşili', '#27352A'],
    ['6010', 'Çimen Yeşili', '#4D6F39'],
    ['6011', 'Reseda Yeşili (Koyu Adaçayı)', '#6C7C59'],
    ['6012', 'Siyah Yeşil', '#303D3A'],
    ['6013', 'Kamış Yeşili', '#7D765A'],
    ['6014', 'Sarı Zeytin', '#474135'],
    ['6015', 'Siyah Zeytin', '#3D3D36'],
    ['6016', 'Turkuaz Yeşil', '#00694C'],
    ['6017', 'Mayıs Yeşili', '#587F40'],
    ['6018', 'Sarı Yeşil', '#61993B'],
    ['6019', 'Pastel Yeşil (Açık Adaçayı)', '#B9CEAC'],
    ['6020', 'Krom Yeşili', '#37422F'],
    ['6021', 'Soluk Yeşil (Adaçayı)', '#8A9977'],
    ['6022', 'Zeytin Kahve', '#3A3327'],
    ['6024', 'Trafik Yeşili', '#008351'],
    ['6025', 'Eğrelti Yeşili', '#5E6E3B'],
    ['6026', 'Opal Yeşili', '#005F4E'],
    ['6027', 'Açık Buz Yeşili', '#7EBAB5'],
    ['6028', 'Çam Yeşili', '#315442'],
    ['6029', 'Nane Yeşili', '#006F3D'],
    ['6032', 'Sinyal Yeşili', '#237F52'],
    ['6033', 'Nane Turkuaz', '#46877F'],
    ['6034', 'Pastel Turkuaz', '#7AACAC'],
    ['6035', 'İnci Yeşil', '#194D25'],
    ['6036', 'İnci Opal Yeşili', '#04574B'],
    ['6037', 'Saf Yeşil', '#008B29'],
    ['6038', 'Fosforlu Yeşil', '#00B51A'],

    // 7000 Serisi — Gri, Taş & Antrasit
    ['7000', 'Sincap Grisi', '#7A888E'],
    ['7001', 'Gümüş Gri', '#8C969D'],
    ['7002', 'Zeytin Grisi', '#817863'],
    ['7003', 'Yosun Grisi', '#7A7669'],
    ['7004', 'Sinyal Grisi', '#9B9B9B'],
    ['7005', 'Fare Grisi', '#6C6E6B'],
    ['7006', 'Bej Gri', '#766A5E'],
    ['7008', 'Haki Gri', '#745E3D'],
    ['7009', 'Yeşil Gri', '#5D6058'],
    ['7010', 'Çadır Grisi', '#585C56'],
    ['7011', 'Demir Grisi', '#52595D'],
    ['7012', 'Bazalt Grisi', '#575D5E'],
    ['7013', 'Kahve Gri', '#575044'],
    ['7015', 'Arduvaz Grisi', '#4F5358'],
    ['7016', 'Antrasit Gri', '#383E42'],
    ['7021', 'Siyah Gri (Koyu Antrasit)', '#2E3234'],
    ['7022', 'Umbra Grisi', '#4C4A44'],
    ['7023', 'Beton Grisi', '#808076'],
    ['7024', 'Grafit Gri', '#45494E'],
    ['7026', 'Granit Grisi', '#374345'],
    ['7030', 'Taş Grisi', '#928E85'],
    ['7031', 'Mavi Gri', '#5B686D'],
    ['7032', 'Çakıl Grisi (Sıcak Grej)', '#B5B0A1'],
    ['7033', 'Çimento Grisi', '#7F8274'],
    ['7034', 'Sarı Gri', '#92886F'],
    ['7035', 'Açık Gri', '#C5C7C4'],
    ['7036', 'Platin Gri', '#979392'],
    ['7037', 'Toz Grisi', '#7A7B7A'],
    ['7038', 'Akik Grisi', '#B0B0A9'],
    ['7039', 'Kuvars Grisi', '#6B665E'],
    ['7040', 'Pencere Grisi', '#989EA1'],
    ['7042', 'Trafik Grisi A', '#8E9291'],
    ['7043', 'Trafik Grisi B', '#4E5451'],
    ['7044', 'İpek Grisi', '#BDBDB2'],
    ['7045', 'Telegri 1', '#91969A'],
    ['7046', 'Telegri 2', '#82898E'],
    ['7047', 'Telegri 4 (Buz Grisi)', '#CFD0CF'],
    ['7048', 'İnci Fare Grisi', '#817B73'],

    // 8000 Serisi — Toprak, Kil & Kahve
    ['8000', 'Yeşil Kahve', '#89693E'],
    ['8001', 'Okra Kahve', '#9D622B'],
    ['8002', 'Sinyal Kahve', '#794D3E'],
    ['8003', 'Kil Kahve', '#7E4B26'],
    ['8004', 'Bakır Kahve (Kil / Terracotta)', '#8D4931'],
    ['8007', 'Geyik Kahve', '#70452A'],
    ['8008', 'Zeytin Kahve', '#724A25'],
    ['8011', 'Fındık Kahve', '#5A3826'],
    ['8012', 'Kızıl Kahve', '#66332B'],
    ['8014', 'Sepya Kahve', '#4A3526'],
    ['8015', 'Kestane Kahve', '#5E2F26'],
    ['8016', 'Maun Kahve', '#4C2B20'],
    ['8017', 'Çikolata Kahve', '#442F29'],
    ['8019', 'Gri Kahve', '#3D3635'],
    ['8022', 'Siyah Kahve', '#1A1718'],
    ['8023', 'Turuncu Kahve (Sıcak Kil)', '#A45729'],
    ['8024', 'Bej Kahve', '#795038'],
    ['8025', 'Soluk Kahve (Toprak)', '#755847'],
    ['8028', 'Toprak Kahve', '#513A2A'],
    ['8029', 'İnci Bakır', '#7F4031'],

    // 9000 Serisi — Beyaz, Krem & Siyah
    ['9001', 'Krem Beyaz', '#EFE9DC'],
    ['9002', 'Gri Beyaz', '#DDDED4'],
    ['9003', 'Sinyal Beyazı', '#ECECE7'],
    ['9004', 'Sinyal Siyahı', '#2B2B2C'],
    ['9005', 'Jet Siyah', '#141516'],
    ['9006', 'Beyaz Alüminyum', '#A1A1A0'],
    ['9007', 'Gri Alüminyum', '#878581'],
    ['9010', 'Saf Beyaz', '#F4F1EA'],
    ['9011', 'Grafit Siyah', '#27292B'],
    ['9016', 'Trafik Beyazı', '#F7F8F6'],
    ['9017', 'Trafik Siyahı', '#29292A'],
    ['9018', 'Papirüs Beyazı', '#C8CBC4'],
    ['9022', 'İnci Açık Gri', '#858583'],
    ['9023', 'İnci Koyu Gri', '#797B7A'],
  ];

  const LIST = RAW.map(([code, name, hex]) => ({
    code,
    ral: 'RAL ' + code,
    name,
    label: `RAL ${code} · ${name}`,
    hex: hex.toUpperCase(),
    series: code[0],
    fav: FAV_CODES.has(code),
  }));

  const BY_CODE = Object.fromEntries(LIST.map(c => [c.code, c]));
  const BY_LABEL = Object.fromEntries(LIST.map(c => [c.label, c]));
  const BY_HEX = Object.fromEntries(LIST.map(c => [c.hex, c]));

  const normTr = s => String(s || '').toLocaleLowerCase('tr-TR').trim();
  const isHex = s => /^#[0-9a-fA-F]{6}$/.test(String(s || '').trim());
  function normHex(s) {
    let v = String(s || '').trim();
    if (/^[0-9a-fA-F]{6}$/.test(v)) v = '#' + v;
    if (/^#[0-9a-fA-F]{3}$/.test(v)) v = '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
    return isHex(v) ? v.toUpperCase() : null;
  }

  // Herhangi bir renk anahtarından (Klasik ad, "RAL 7016 · Antrasit Gri", "RAL 7016", "7016", "#383E42") güvenli bilgi çöz
  function resolve(input, presets = {}) {
    if (!input) return { hex: '#F6F1E7', code: '9001', ral: 'RAL 9001', name: 'Krem Beyaz', label: 'Kırık Beyaz (RAL 9001)' };
    const raw = String(input).trim();
    if (presets[raw]) {
      const code = PRESET_TO_RAL[raw];
      const r = code ? BY_CODE[code] : null;
      return {
        hex: presets[raw],
        code: code || null,
        ral: r ? r.ral : null,
        name: raw,
        label: r ? `${raw} (${r.ral})` : raw,
      };
    }
    if (BY_LABEL[raw]) return BY_LABEL[raw];
    const m = raw.match(/(?:^|\b)(?:RAL\s*)?(\d{4})(?:\b|·|$)/i);
    if (m && BY_CODE[m[1]]) return BY_CODE[m[1]];
    const hx = normHex(raw);
    if (hx) {
      if (BY_HEX[hx]) return BY_HEX[hx];
      const near = nearest(hx);
      return { hex: hx, code: null, ral: near ? `≈ ${near.ral}` : null, name: `Özel Renk (${hx})`, label: `Özel Renk ${hx}${near ? ` · ≈ ${near.ral}` : ''}` };
    }
    const q = normTr(raw);
    const found = LIST.find(c => normTr(c.name) === q || normTr(c.ral) === q);
    if (found) return found;
    return { hex: '#F6F1E7', code: '9001', ral: 'RAL 9001', name: raw, label: raw };
  }

  // En yakın RAL rengini RGB Öklid mesafesiyle bul
  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function nearest(hex) {
    const h = normHex(hex);
    if (!h) return null;
    if (BY_HEX[h]) return BY_HEX[h];
    const [r0, g0, b0] = rgb(h);
    let best = null, bestD = Infinity;
    for (const c of LIST) {
      const [r1, g1, b1] = rgb(c.hex);
      const d = (r0 - r1) ** 2 * 0.3 + (g0 - g1) ** 2 * 0.59 + (b0 - b1) ** 2 * 0.11;
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  // Arama: RAL kodu ("7016", "RAL 9010"), renk adı ("antrasit", "adaçayı") veya HEX ("#383E42")
  function search(query = '', series = 'fav') {
    const q = normTr(query);
    if (!q) {
      if (series === 'all') return LIST;
      if (series === 'fav') return LIST.filter(c => c.fav);
      return LIST.filter(c => c.series === series);
    }
    const qClean = q.replace(/^ral\s*/i, '').trim();
    const hx = normHex(q);
    if (hx) {
      const exact = BY_HEX[hx];
      if (exact) return [exact];
      const near = [...LIST].sort((a, b) => {
        const [r0, g0, b0] = rgb(hx);
        const da = (([r, g, bl]) => (r0 - r) ** 2 + (g0 - g) ** 2 + (b0 - bl) ** 2)(rgb(a.hex));
        const db = (([r, g, bl]) => (r0 - r) ** 2 + (g0 - g) ** 2 + (b0 - bl) ** 2)(rgb(b.hex));
        return da - db;
      }).slice(0, 12);
      return near;
    }
    return LIST.filter(c => {
      const matchSeries = series === 'all' || series === 'fav' ? true : c.series === series;
      return matchSeries && (
        c.code.includes(qClean) ||
        normTr(c.name).includes(q) ||
        normTr(c.ral).includes(q) ||
        c.hex.toLowerCase().includes(q)
      );
    }).sort((a, b) => (a.code.startsWith(qClean) ? -1 : 1) - (b.code.startsWith(qClean) ? -1 : 1));
  }

  global.MOU_RAL = {
    SERIES,
    LIST,
    BY_CODE,
    BY_LABEL,
    BY_HEX,
    PRESET_TO_RAL,
    resolve,
    nearest,
    search,
    normHex,
    isHex,
  };
})(window);
