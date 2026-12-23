import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Sparkles, Send, Upload, Compass, ShoppingCart, Star, MapPin,
  Trash2, ArrowRight, Wrench, ShieldCheck, BookOpen,
} from 'lucide-react';
import { USTALAR } from '../data/catalogData';
import { getAllMarketProducts, addToCart } from '../services/marketService';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import {
  QUICK_HELP_QUESTIONS,
  resolveAssistantReply,
  normalizeTr,
} from '../data/lazimAssistantKB';
import {
  askLazimAi,
  buildCatalogContext,
  compressImageDataUrl,
} from '../services/aiAssistantService';

const RAL_PALETTE = [
  { code: 'RAL 9010 · Saf Beyaz', hex: '#F4F1EA', tone: 'Ferah & Aydınlık' },
  { code: 'RAL 1013 · İnci Beyazı', hex: '#EAE5D9', tone: 'Sıcak & Doğal' },
  { code: 'RAL 7035 · Açık Gri', hex: '#D7D9D8', tone: 'Modern & Dengeli' },
  { code: 'RAL 7044 · İpek Grisi', hex: '#BEB9AD', tone: 'Sofistike Grej' },
  { code: 'RAL 6021 · Adaçayı Yeşili', hex: '#89A083', tone: 'Doğal & Huzurlu' },
  { code: 'RAL 7016 · Antrasit Gri', hex: '#383E42', tone: 'Endüstriyel Kontrast' },
];

function suggestRalFromRgb(r, g, b) {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const warmth = r - b;
  if (lum < 105) return RAL_PALETTE[0];
  if (warmth > 18) return RAL_PALETTE[1];
  if (warmth < -10) return RAL_PALETTE[2];
  return RAL_PALETTE[3];
}

function buildSearchTerms(text) {
  return normalizeTr(text)
    .split(' ')
    .filter((w) => w.length >= 3);
}

const INTRO_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  isIntro: true,
  meta: 'LAZIM AI · İç Mimar & Danışman',
  content: [
    'Merhaba! Ben LAZIM İç Mimarlık ve Tadilat Asistanıyım.',
    'Odanın fotoğrafını yükleyebilir, renk/dekorasyon fikri sorabilir, yaklaşık tadilat bütçesi hesaplatabilir veya seni doğrudan doğru usta ve 3B Stüdyo araçlarına yönlendirmemi isteyebilirsin. Nasıl bir alan üzerinde çalışıyoruz?',
  ].join('\n\n'),
  actions: [
    { label: '3B Tasarım Stüdyosu', path: '/studyo', primary: true },
    { label: 'Ustalar & Mimarlar', path: '/ustalar' },
    { label: 'Ürün Mağazası', path: '/market' },
  ],
};

export default function AiAssistantPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const initialHandledRef = useRef(false);
  const chatEndRef = useRef(null);

  const [messages, setMessages] = useState([INTRO_MESSAGE]);
  const [input, setInput] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoPayload, setPhotoPayload] = useState(null);
  const [photoAnalysis, setPhotoAnalysis] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [aiMode, setAiMode] = useState('ready');
  const [toast, setToast] = useState('');

  const isPro = ['provider', 'architect', 'seller'].includes(user?.role);
  const allProducts = useMemo(() => getAllMarketProducts(), []);
  const notify = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  const runAssistantTurn = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || thinking) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: text };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setThinking(true);

    const attachedImage = photoPayload;
    if (attachedImage) {
      setPhotoPayload(null);
    }

    try {
      const catalogContext = buildCatalogContext(matchedProducts, matchedProviders);
      const res = await askLazimAi({
        messages: nextHistory,
        catalogContext,
        image: attachedImage,
        user,
        supabaseClient: supabase,
        fallbackResolver: resolveAssistantReply,
      });
      setAiMode(res.mode === 'gemini' ? 'gemini' : 'local');
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now() + 1}`,
          role: 'assistant',
          content: res.content,
          meta: res.meta,
          actions: res.actions || [],
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  // Ana sayfa sağ panelden ?q=... ile gelindiyse anında yanıtla
  useEffect(() => {
    if (initialQuery && !initialHandledRef.current) {
      initialHandledRef.current = true;
      runAssistantTurn(initialQuery);
    }
  }, [initialQuery]);

  // Son kullanıcı mesajına göre GERÇEK LAZIM ürün ve usta önerilerini dinamik getir
  const lastUserQuery = useMemo(() => {
    const rev = [...messages].reverse().find((m) => m.role === 'user');
    return `${input} ${rev?.content || ''}`.trim();
  }, [messages, input]);

  const matchedProducts = useMemo(() => {
    const terms = buildSearchTerms(lastUserQuery);
    if (!terms.length) return allProducts.slice(0, 4);
    const hits = allProducts.filter((p) => {
      const hay = normalizeTr(`${p.name} ${p.desc} ${p.category} ${p.seller}`);
      return terms.some((t) => hay.includes(t));
    });
    return (hits.length ? hits : allProducts).slice(0, 4);
  }, [allProducts, lastUserQuery]);

  const matchedProviders = useMemo(() => {
    const terms = buildSearchTerms(lastUserQuery);
    const verified = USTALAR.filter((u) => u.verified);
    if (!terms.length) return verified.slice(0, 3);
    const hits = verified.filter((u) => {
      const hay = normalizeTr(`${u.name} ${u.trade} ${u.city} ${u.bio || ''}`);
      return terms.some((t) => hay.includes(t));
    });
    return (hits.length ? hits : verified).slice(0, 3);
  }, [lastUserQuery]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setPhotoPreview(dataUrl);
      const compressed = await compressImageDataUrl(dataUrl);
      setPhotoPayload(compressed);
      const img = new Image();
      img.onload = () => {
        try {
          const cv = document.createElement('canvas');
          cv.width = 48;
          cv.height = 48;
          const ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0, 48, 48);
          const pixels = ctx.getImageData(0, 0, 48, 48).data;
          let r = 0; let g = 0; let b = 0;
          const total = pixels.length / 4;
          for (let i = 0; i < pixels.length; i += 4) {
            r += pixels[i]; g += pixels[i + 1]; b += pixels[i + 2];
          }
          r = Math.round(r / total);
          g = Math.round(g / total);
          b = Math.round(b / total);
          const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
          const recommendedRal = suggestRalFromRgb(r, g, b);
          const lightLevel = lum < 105
            ? 'Düşük Gün Işığı (Açık ton önerilir)'
            : lum > 175
              ? 'Yüksek Gün Işığı (Kontrast uygun)'
              : 'Dengeli Doğal Işık';
          setPhotoAnalysis({ lightLevel, recommendedRal });
          notify(`Fotoğraf yerel olarak analiz edildi · Önerilen renk: ${recommendedRal.code}`);
          setMessages((prev) => [
            ...prev,
            {
              id: `a-photo-${Date.now()}`,
              role: 'assistant',
              meta: 'Yerel Fotoğraf Işık & RAL Analizi',
              content: `Yüklediğin oda fotoğrafı cihazında yerel olarak analiz edildi:\n• Işık durumu: ${lightLevel}\n• Önerilen duvar boyası: ${recommendedRal.code} (${recommendedRal.tone})\n\nBu rengi doğrudan 3B Tasarım Stüdyosu’nda veya Fotoğraftan Yenile sekmesinde deneyebilirsin.`,
              actions: [{ label: '3B Stüdyo’da Dene', path: '/studyo', primary: true }],
            },
          ]);
        } catch {}
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const sendMessage = (textOverride) => {
    const text = String(textOverride ?? input).trim();
    if (!text || thinking) return;
    if (textOverride === undefined) setInput('');
    runAssistantTurn(text);
  };

  const resetChat = () => {
    setMessages([INTRO_MESSAGE]);
    setPhotoPayload(null);
  };

  return (
    <div className="lz-ai-page">
      {toast && <div className="toast" role="status">{toast}</div>}

      <div className="page-head" style={{ marginBottom: 14 }}>
        <div>
          <span className="badge brand" style={{ marginBottom: 5 }}>
            <Sparkles size={12} /> LAZIM AI · {aiMode === 'gemini' ? 'CANLI GEMINI SOHBETİ' : 'AKILLI İÇ MİMAR & REHBER'}
          </span>
          <h1 style={{ margin: '2px 0' }}>LAZIM AI İç Mimarlık Asistanı</h1>
          <p>Odanı anlat veya fotoğraf yükle — renk, dekorasyon, bütçe ve doğru usta/ürün eşleşmeleri için doğal sohbet et.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={resetChat}>
            <Trash2 size={14} /> Sohbeti Temizle
          </button>
          <button type="button" className="lz-btn-gold" style={{ padding: '8px 14px', fontSize: 12.5 }} onClick={() => navigate('/studyo')}>
            <Compass size={14} /> 3B Stüdyo
          </button>
        </div>
      </div>

      <div className="lz-ai-grid">
        {/* SOL/ANA: YEREL REHBER & AKILLI YÖNLENDİRME SOHBETİ */}
        <section className="lz-ai-chat-card" aria-label="LAZIM Yardım Asistanı">
          <div className="lz-ai-messages">
            {messages.map((m) => (
              <div key={m.id} className={`lz-ai-bubble ${m.role === 'user' ? 'is-user' : 'is-bot'}`}>
                <div className="lz-ai-bhead">
                  {m.role === 'user' ? 'Sen' : 'LAZIM AI'}
                  {m.meta && <small>{m.meta}</small>}
                </div>
                <div className="lz-ai-btext">{m.content}</div>
                {Array.isArray(m.actions) && m.actions.length > 0 && (
                  <div className="lz-ai-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 10 }}>
                    {m.actions.map((act) => (
                      <button
                        key={`${m.id}-${act.path}-${act.label}`}
                        type="button"
                        className={act.primary ? 'lz-btn-gold' : 'btn btn-sm'}
                        style={act.primary ? { padding: '7px 12px', fontSize: 12, borderRadius: 10 } : { fontSize: 12, borderRadius: 10 }}
                        onClick={() => navigate(act.path)}
                      >
                        {act.label} <ArrowRight size={13} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {thinking && (
              <div className="lz-ai-bubble is-bot" aria-live="polite">
                <div className="lz-ai-bhead">
                  LAZIM AI <small>Yanıt hazırlanıyor…</small>
                </div>
                <div className="lz-ai-btext" style={{ opacity: 0.78 }}>Düşünüyorum…</div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="lz-ai-starters">
            {QUICK_HELP_QUESTIONS.map((q) => (
              <button key={q} type="button" onClick={() => sendMessage(q)}>
                {q}
              </button>
            ))}
          </div>

          {photoPreview && (
            <div className="lz-ai-photo-bar">
              <img src={photoPreview} alt="Yüklenen oda" />
              <div style={{ flex: 1, minWidth: 0, fontSize: 12 }}>
                <strong>{photoAnalysis?.lightLevel || 'Fotoğraf eklendi'}</strong>
                {photoAnalysis && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                    <span style={{ width: 12, height: 12, borderRadius: 3, background: photoAnalysis.recommendedRal.hex, border: '1px solid rgba(0,0,0,.2)' }} />
                    <span>Önerilen: {photoAnalysis.recommendedRal.code}</span>
                  </div>
                )}
              </div>
              <button type="button" className="btn btn-sm" onClick={() => { setPhotoPreview(''); setPhotoPayload(null); setPhotoAnalysis(null); }}>Kaldır</button>
            </div>
          )}

          <form
            className="lz-ai-composer"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <label className="lz-ai-attach" title="Oda fotoğrafı ekle (yerel ışık & RAL analizi)">
              <Upload size={17} />
              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoUpload} />
            </label>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Örn: 22 m² salonum için sıcak ve ferah bir renk + mobilya önerir misin?"
              aria-label="LAZIM AI sorusu"
              disabled={thinking}
            />
            <button type="submit" className="lz-btn-gold" disabled={!input.trim() || thinking} style={{ padding: '10px 16px', borderRadius: 12 }}>
              <Send size={15} /> {thinking ? 'Bekle' : 'Sor'}
            </button>
          </form>
        </section>

        {/* SAĞ: CANLI LAZIM KATALOG & USTA EŞLEŞMELERİ */}
        <aside className="lz-ai-side">
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13.5 }}>İlgili LAZIM Ürünleri</strong>
              <button
                type="button"
                onClick={() => navigate(isPro ? '/magazam' : '/market')}
                style={{ border: 'none', background: 'none', color: '#8D673D', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
              >
                Tümü <ArrowRight size={12} style={{ verticalAlign: -2 }} />
              </button>
            </div>
            {matchedProducts.map((p) => (
              <div key={p.id} className="lz-ai-match-row">
                <span className="lz-ai-match-ic">{p.emoji || '📦'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong>{p.name}</strong>
                  <small>{Number(p.price || 0).toLocaleString('tr-TR')} ₺ · {p.seller}</small>
                </div>
                {!isPro && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => { addToCart(p); notify(`"${p.name}" sepete eklendi.`); }}
                    aria-label={`${p.name} sepete ekle`}
                  >
                    <ShoppingCart size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Wrench size={14} color="#9C7040" /> Önerilen Ustalar &amp; Mimarlar
              </strong>
              <button type="button" onClick={() => navigate('/ustalar')} style={{ border: 'none', background: 'none', color: '#8D673D', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>
                Tümü
              </button>
            </div>
            {matchedProviders.map((u) => (
              <div key={u.id} className="lz-ai-match-row">
                <span className="lz-pro-av" style={{ width: 34, height: 34, fontSize: 12 }}>
                  {u.name.split(' ').map((s) => s[0]).slice(0, 2).join('')}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {u.name} {u.verified && <ShieldCheck size={12} color="#059669" />}
                  </strong>
                  <small style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>{u.trade}</span>
                    <span><MapPin size={10} style={{ verticalAlign: -1 }} /> {u.city}</span>
                    <span><Star size={10} fill="#C59A6B" color="#C59A6B" style={{ verticalAlign: -1 }} /> {u.rating}</span>
                  </small>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => navigate(isPro ? '/is-havuzu' : '/ilanlar?new=1')}
                >
                  {isPro ? 'Havuz' : 'Teklif'}
                </button>
              </div>
            ))}
          </div>

          <div className="card" style={{ padding: 12, fontSize: 11.5, color: 'var(--ink-2)', lineHeight: 1.5, background: 'rgba(213, 176, 129, .08)', border: '1px solid rgba(213, 176, 129, .26)' }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#F4DEC0', marginBottom: 4 }}>
              <Sparkles size={13} color="#B5854E" /> Nasıl Çalışır?
            </strong>
            <div>
              Soruların güvenli Supabase Edge Function üzerinden Google Gemini modeline iletilir; bağlantı veya anahtar yoksa yerel LAZIM bilgi tabanı kesintisiz devreye girer.
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
