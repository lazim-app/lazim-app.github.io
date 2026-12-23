// LAZIM AI Asistan — Güvenli Sunucu Tarafı Yapay Zekâ Endpoint'i (Vercel Serverless Function)
// API anahtarları YALNIZCA sunucu ortam değişkenlerinden (OPENAI_API_KEY / GEMINI_API_KEY) okunur.

function buildSystemPrompt(catalogContext) {
  const lines = [
    'Sen LAZIM platformunun kurumsal iç mimar, dekorasyon, tadilat, maliyet planlama ve yapı danışmanı yapay zekâ asistanısın.',
    'Her zaman anlaşılır, sıcak, profesyonel Türkçe konuş.',
    'Kullanıcının sorusuna somut tasarım önerileri, RAL renk kodu tavsiyeleri, bütçe dostu alternatifler, yaklaşık işçilik/malzeme maliyet aralıkları ve uygulanabilir adımlar sun.',
    'Fiyatların yaklaşık tahmin olduğunu ve kesin teklifin LAZIM belgeli ustalarından alınacağını hatırlat.',
    'Kullanıcı ürün veya usta/mimar istediğinde yalnızca aşağıdaki gerçek LAZIM katalog bağlamında geçen isimlere atıf yap; uydurma ürün veya sahte fiyat üretme.',
  ];
  if (catalogContext) {
    lines.push('', '--- GÜNCEL LAZIM KATALOG BAĞLAMI ---', catalogContext);
  }
  return lines.join('\n');
}

function sanitizeMessages(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-12)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 2000),
    }));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Yalnızca POST isteği desteklenir.' });
  }

  const openaiKey = process.env.OPENAI_API_KEY || '';
  const geminiKey = process.env.GEMINI_API_KEY || '';

  if (!openaiKey && !geminiKey) {
    return res.status(503).json({
      ok: false,
      code: 'AI_NOT_CONFIGURED',
      error: 'Canlı yapay zekâ servisi şu an yapılandırılmamış. Sunucu ortam değişkenlerine OPENAI_API_KEY veya GEMINI_API_KEY eklendiğinde gerçek zamanlı AI sohbet otomatik olarak devreye girer.',
    });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch {
    return res.status(400).json({ ok: false, error: 'Geçersiz JSON isteği.' });
  }

  const messages = sanitizeMessages(body.messages);
  if (!messages.length) {
    return res.status(400).json({ ok: false, error: 'Gönderilecek mesaj bulunamadı.' });
  }

  const catalogContext = typeof body.catalogContext === 'string' ? body.catalogContext.slice(0, 3200) : '';
  const systemPrompt = buildSystemPrompt(catalogContext);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    if (openaiKey) {
      const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
      const upstream = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.65,
          max_tokens: 900,
          messages: [{ role: 'system', content: systemPrompt }, ...messages],
        }),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        return res.status(502).json({
          ok: false,
          code: 'AI_UPSTREAM_ERROR',
          error: data?.error?.message || `OpenAI yanıt hatası (${upstream.status})`,
        });
      }
      const reply = data?.choices?.[0]?.message?.content?.trim();
      if (!reply) {
        return res.status(502).json({ ok: false, code: 'AI_EMPTY_REPLY', error: 'Yapay zekâ boş yanıt döndürdü.' });
      }
      return res.status(200).json({ ok: true, reply, provider: 'openai', model });
    }

    // Gemini fallback when GEMINI_API_KEY is configured on the server
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.65, maxOutputTokens: 900 },
        }),
      }
    );
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(502).json({
        ok: false,
        code: 'AI_UPSTREAM_ERROR',
        error: data?.error?.message || `Gemini yanıt hatası (${upstream.status})`,
      });
    }
    const reply = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
    if (!reply) {
      return res.status(502).json({ ok: false, code: 'AI_EMPTY_REPLY', error: 'Yapay zekâ boş yanıt döndürdü.' });
    }
    return res.status(200).json({ ok: true, reply, provider: 'gemini', model });
  } catch (err) {
    if (err?.name === 'AbortError') {
      return res.status(504).json({ ok: false, code: 'AI_TIMEOUT', error: 'Yapay zekâ yanıtı zaman aşımına uğradı. Lütfen tekrar deneyin.' });
    }
    return res.status(502).json({ ok: false, code: 'AI_NETWORK_ERROR', error: err?.message || 'Yapay zekâ servisine ulaşılamadı.' });
  } finally {
    clearTimeout(timer);
  }
}
