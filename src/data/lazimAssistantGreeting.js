// LAZIM Asistan — Saf selamlama ve kapsam dışı yedek yanıt modülü (sıfır dış bağımlılık)

export const GREETING_TOPIC = {
  id: 'greeting',
  title: 'LAZIM İç Mimar & Danışman',
  phrases: [
    'selam', 'selamlar', 'selamun aleykum', 'selamün aleyküm', 'merhaba',
    'iyi günler', 'iyi gunler', 'iyi akşamlar', 'iyi aksamlar', 'günaydın', 'gunaydin',
    'nasılsın', 'nasilsin', 'naber', 'ne haber', 'teşekkürler', 'tesekkurler',
    'teşekkür ederim', 'sağol', 'sagol',
  ],
  keywords: [
    'selam', 'slm', 'merhaba', 'mrb', 'hey', 'günaydın', 'gunaydin',
    'nasılsın', 'nasilsin', 'naber', 'eyvallah',
  ],
  answer: () => [
    'Merhaba, hoş geldin! Ben LAZIM İç Mimarlık ve Tadilat Asistanıyım.',
    '',
    'Bugün nasıl bir alan üzerinde çalışıyoruz? Oda tasarımı, RAL renk seçimi, yaklaşık tadilat bütçesi, doğru usta/mimar bulma veya ürün önerisi için doğrudan yazabilirsin.',
  ].join('\n'),
  getActions: () => [
    { label: '3B Tasarım Stüdyosu', path: '/studyo', primary: true },
    { label: 'Ustalar & Mimarlar', path: '/ustalar' },
    { label: 'Ürün Mağazası', path: '/market' },
  ],
};

export function isGreetingQuery(normalizedQuery) {
  const q = String(normalizedQuery || '').trim();
  if (!q) return false;
  if (GREETING_TOPIC.phrases.some((ph) => q.includes(ph))) return true;
  const words = q.split(/\s+/);
  return GREETING_TOPIC.keywords.some((kw) => q === kw || words.includes(kw));
}

export function buildOutOfScopeReply({ isPro = false, liveAiUnavailable = false } = {}) {
  const header = liveAiUnavailable
    ? 'Canlı yapay zekâ servisi şu an yoğunluk nedeniyle geçici olarak yanıt veremedi; bu yüzden yerel LAZIM rehberi devreye girdi. Biraz sonra tekrar deneyebilir veya şu konularda hemen destek alabilirsin:'
    : 'Bu konuda LAZIM içindeki şu başlıklarda sana doğrudan yardımcı olabilirim:';
  return {
    topicTitle: liveAiUnavailable ? 'LAZIM Yerel Rehber' : 'LAZIM Yardım Kapsamı',
    content: [
      header,
      '',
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
