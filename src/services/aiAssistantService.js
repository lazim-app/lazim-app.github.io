function normalizeTr(text) {
  return String(text || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/[.,!?;:()[\]"'’`–—/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildCatalogContext(products = [], providers = []) {
  const prodLines = (products || [])
    .slice(0, 6)
    .map((p) => `- Ürün: ${p.name} | Fiyat: ${Number(p.price || 0).toLocaleString('tr-TR')} ₺ | Satıcı: ${p.seller || 'LAZIM Market'}`);
  const provLines = (providers || [])
    .slice(0, 5)
    .map((u) => `- Uzman: ${u.name} | Meslek: ${u.trade} | Şehir: ${u.city} | Puan: ${u.rating || '5.0'}`);
  return [...prodLines, ...provLines].join('\n');
}

export function inferSmartActions(userText = '', replyText = '') {
  const combined = normalizeTr(`${userText} ${replyText}`);
  const actions = [];
  if (/3b|studyo|stüdyo|ral|renk|boya|tasar|mobilya|oda/.test(combined)) {
    actions.push({ label: '3B Stüdyo’da Dene', path: '/studyo', primary: true });
  }
  if (/usta|mimar|teklif|kesif|keşif|tadilat|tesisat|elektrik/.test(combined)) {
    actions.push({ label: 'Ustalar & Mimarlar', path: '/ustalar', primary: actions.length === 0 });
  }
  if (/fiyat|urun|ürün|market|parke|koltuk|kanepe|avize|sepet/.test(combined)) {
    actions.push({ label: 'Ürün Mağazası', path: '/market', primary: actions.length === 0 });
  }
  if (!actions.length) {
    actions.push({ label: '3B Tasarım Stüdyosu', path: '/studyo', primary: true });
  }
  return actions.slice(0, 3);
}

export function compressImageDataUrl(dataUrl, maxDim = 768, quality = 0.78) {
  return new Promise((resolve) => {
    if (!dataUrl || typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || 1) * scale));
        const h = Math.max(1, Math.round((img.height || 1) * scale));
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const out = cv.toDataURL('image/jpeg', quality);
        const base64 = out.split(',')[1] || '';
        resolve(base64 ? { mimeType: 'image/jpeg', base64 } : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function askLazimAi({
  messages = [],
  catalogContext = '',
  image = null,
  user = null,
  supabaseClient = null,
  fallbackResolver = null,
} = {}) {
  const cleanHistory = (messages || [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.trim() }));

  const lastUserText = [...cleanHistory].reverse().find((m) => m.role === 'user')?.content || '';

  if (supabaseClient?.functions?.invoke) {
    try {
      const { data, error } = await supabaseClient.functions.invoke('lazim-ai-chat', {
        body: {
          messages: cleanHistory,
          catalogContext,
          ...(image ? { image } : {}),
        },
      });
      if (!error && data?.ok && data?.reply) {
        return {
          mode: 'gemini',
          content: data.reply,
          meta: 'LAZIM AI · Canlı Sohbet',
          actions: inferSmartActions(lastUserText, data.reply),
        };
      }
    } catch {
      // Ağ hatası veya yapılandırılmamış Edge Function durumunda yerel bilgi tabanına geç
    }
  }

  if (typeof fallbackResolver === 'function') {
    const localReply = fallbackResolver(lastUserText, { user });
    return {
      mode: 'local',
      content: localReply.content,
      meta: `${localReply.topicTitle} · Yerel Bilgi Tabanı`,
      actions: localReply.actions || [],
    };
  }

  return {
    mode: 'local',
    content: 'Şu anda yanıt oluşturulamadı. Lütfen tekrar deneyin.',
    meta: 'LAZIM AI',
    actions: [{ label: '3B Tasarım Stüdyosu', path: '/studyo', primary: true }],
  };
}
