import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search, X, ShoppingBag, Store, Wrench, Compass, LayoutGrid, Star, ArrowUpRight,
} from 'lucide-react';
import { IDEAS, USTALAR, ideaPhoto } from '../../data/catalogData';
import { SERVICE_VERTICALS } from '../../data/serviceCategories';
import { getAllMarketProducts } from '../../services/marketService';
import { listProviders } from '../../services/usersService';

const QUICK_SEARCH_CHIPS = ['kanepe', 'boyacı', 'iç mimar', 'parke', 'mutfak', 'çilingir', 'berjer'];

// Türkçe meslek / kök eşleştirme (ör. "boyacı" -> "boya", "tesisatçı" -> "tesisat", "parkeci" -> "parke")
function expandTurkishTerms(raw) {
  const base = String(raw || '').trim().toLocaleLowerCase('tr-TR');
  if (!base) return [];
  const tokens = base.split(/\s+/).filter(Boolean);
  const out = new Set([base, ...tokens]);
  tokens.forEach((t) => {
    if (t.length >= 4 && /(cı|ci|cu|cü|çı|çi|çu|çü)$/.test(t)) {
      out.add(t.replace(/(cı|ci|cu|cü|çı|çi|çu|çü)$/, ''));
    }
    if (t === 'koltuk' || t === 'kanepe') { out.add('kanepe'); out.add('berjer'); out.add('koltuk'); }
    if (t === 'mimar' || t === 'iç') { out.add('mimar'); }
  });
  return Array.from(out).filter(t => t.length >= 2);
}

function matchesAny(haystack, terms) {
  const h = String(haystack || '').toLocaleLowerCase('tr-TR');
  return terms.some(t => h.includes(t));
}

export default function SmartSearchBar({ variant = 'hero' }) {
  const navigate = useNavigate();
  const wrapRef = useRef(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [products, setProducts] = useState(() => getAllMarketProducts());
  const [dbProviders, setDbProviders] = useState([]);

  useEffect(() => {
    const syncProducts = () => setProducts(getAllMarketProducts());
    window.addEventListener('lazim-cloud-sync', syncProducts);
    listProviders().then(res => {
      const real = (res.data || [])
        .filter(u => !String(u.id).startsWith('demo-'))
        .map(u => ({
          id: u.id,
          name: u.full_name,
          trade: u.trade || 'İç Mimar & Tadilat',
          city: u.city || 'İstanbul',
          district: u.district || '',
          rating: Number(u.rating_avg || 5),
          price: u.price_range || 'Teklife göre',
          bio: u.bio || '',
        }));
      setDbProviders(real);
    }).catch(() => {});
    return () => window.removeEventListener('lazim-cloud-sync', syncProducts);
  }, []);

  useEffect(() => {
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const allProviders = useMemo(() => [...dbProviders, ...USTALAR], [dbProviders]);

  const allStores = useMemo(() => {
    const map = new Map();
    products.forEach((p) => {
      const name = p.seller || 'LAZIM Mağaza';
      if (!map.has(name)) {
        map.set(name, { name, city: p.city || 'İstanbul', count: 0, rating: p.rating || 4.9 });
      }
      map.get(name).count += 1;
    });
    return Array.from(map.values());
  }, [products]);

  const allServiceCats = useMemo(() => {
    const list = [];
    SERVICE_VERTICALS.forEach((v) => {
      (v.categories || []).forEach((cat) => {
        list.push({ name: cat, vertical: v.shortLabel || v.label, emoji: v.emoji, verticalId: v.id });
      });
    });
    return list;
  }, []);

  const results = useMemo(() => {
    const terms = expandTurkishTerms(q);
    if (!terms.length) return null;

    const matchedProducts = products
      .filter(p => matchesAny(`${p.name} ${p.desc} ${p.seller} ${p.category} ${p.badge}`, terms))
      .slice(0, 4);

    const matchedStores = allStores
      .filter(s => matchesAny(`${s.name} ${s.city}`, terms))
      .slice(0, 3);

    const matchedProviders = allProviders
      .filter(u => matchesAny(`${u.name} ${u.trade} ${u.city} ${u.district} ${u.bio}`, terms))
      .slice(0, 4);

    const matchedServices = allServiceCats
      .filter(s => matchesAny(`${s.name} ${s.vertical}`, terms))
      .slice(0, 4);

    const matchedIdeas = IDEAS
      .filter(i => matchesAny(`${i.title} ${i.room} ${i.style} ${i.wall} ${i.floor} ${i.desc}`, terms))
      .slice(0, 3);

    const total =
      matchedProducts.length +
      matchedStores.length +
      matchedProviders.length +
      matchedServices.length +
      matchedIdeas.length;

    return { matchedProducts, matchedStores, matchedProviders, matchedServices, matchedIdeas, total };
  }, [q, products, allStores, allProviders, allServiceCats]);

  const go = (path) => {
    setOpen(false);
    navigate(path);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const raw = q.trim();
    if (!raw) { go('/lazim-ai'); return; }
    if (results) {
      if (results.matchedProducts.length > 0 && results.matchedProducts.length >= results.matchedProviders.length) {
        go(`/market?q=${encodeURIComponent(raw)}`);
        return;
      }
      if (results.matchedProviders.length > 0) {
        go(`/ustalar?q=${encodeURIComponent(raw)}`);
        return;
      }
      if (results.matchedServices.length > 0) {
        go('/hizmetler');
        return;
      }
      if (results.matchedIdeas.length > 0) {
        go('/tasarim-fikirleri');
        return;
      }
    }
    go(`/market?q=${encodeURIComponent(raw)}`);
  };

  return (
    <div ref={wrapRef} className={`lz-smart-search ${variant === 'hero' ? 'is-hero' : ''}`}>
      <form className="lz-smart-form" onSubmit={handleSubmit}>
        <Search size={19} color="#9C7040" style={{ flex: 'none' }} />
        <input
          type="text"
          value={q}
          onFocus={() => {
            setOpen(true);
            if (typeof window !== 'undefined' && window.innerWidth <= 820) {
              setTimeout(() => {
                wrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 80);
            }
          }}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          placeholder="Ürün, mağaza, usta, iç mimar veya tasarım ara… (ör. kanepe, boyacı, iç mimar, parke)"
          aria-label="LAZIM Akıllı Arama"
        />
        {q && (
          <button
            type="button"
            className="lz-smart-clear"
            aria-label="Aramayı temizle"
            onClick={() => { setQ(''); setOpen(true); }}
          >
            <X size={15} />
          </button>
        )}
        <button type="submit" className="lz-btn-gold" style={{ padding: '9px 20px', borderRadius: 11, fontSize: 13.5 }}>
          Ara
        </button>
      </form>

      {open && (
        <div className="lz-smart-drop" role="listbox" aria-label="Arama Önerileri">
          {!results ? (
            <div style={{ padding: '14px 16px' }}>
              <div className="lz-smart-group-title">Popüler Aramalar</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 8 }}>
                {QUICK_SEARCH_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    className="lz-smart-chip"
                    onClick={() => { setQ(chip); setOpen(true); }}
                  >
                    <Search size={12} /> {chip}
                  </button>
                ))}
              </div>
            </div>
          ) : results.total === 0 ? (
            <div style={{ padding: '20px 16px', textAlign: 'center', color: '#6B6F7E', fontSize: 13.5 }}>
              <strong>"{q}"</strong> için doğrudan eşleşme bulunamadı.
              <div style={{ marginTop: 10, display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-sm" onClick={() => go('/lazim-ai')}>
                  LAZIM AI Asistan’a Sor
                </button>
                <button type="button" className="btn btn-sm" onClick={() => go('/ilanlar?new=1')}>
                  Özel Talep Oluştur
                </button>
              </div>
            </div>
          ) : (
            <div className="lz-smart-groups">
              {results.matchedProducts.length > 0 && (
                <div className="lz-smart-group">
                  <div className="lz-smart-group-head">
                    <span><ShoppingBag size={13} /> Ürünler ({results.matchedProducts.length})</span>
                    <button type="button" onClick={() => go(`/market?q=${encodeURIComponent(q.trim())}`)}>Tümünü Gör →</button>
                  </div>
                  {results.matchedProducts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="lz-smart-row"
                      onClick={() => go(`/market?q=${encodeURIComponent(p.name.split(' ')[0])}`)}
                    >
                      <span className="lz-smart-ic">{p.emoji || '📦'}</span>
                      <span className="lz-smart-info">
                        <strong>{p.name}</strong>
                        <small>{p.seller} · {p.city}</small>
                      </span>
                      <span className="lz-smart-price">{Number(p.price || 0).toLocaleString('tr-TR')} ₺</span>
                    </button>
                  ))}
                </div>
              )}

              {results.matchedProviders.length > 0 && (
                <div className="lz-smart-group">
                  <div className="lz-smart-group-head">
                    <span><Wrench size={13} /> Ustalar &amp; Mimarlar ({results.matchedProviders.length})</span>
                    <button type="button" onClick={() => go(`/ustalar?q=${encodeURIComponent(q.trim())}`)}>Tümünü Gör →</button>
                  </div>
                  {results.matchedProviders.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className="lz-smart-row"
                      onClick={() => go(`/ustalar?q=${encodeURIComponent(u.name)}`)}
                    >
                      <span className="lz-smart-ic" style={{ background: '#F4EDE2', color: '#8D673D', fontWeight: 800, fontSize: 12 }}>
                        {u.name.split(' ').map(s => s[0]).slice(0, 2).join('')}
                      </span>
                      <span className="lz-smart-info">
                        <strong>{u.name}</strong>
                        <small>{u.trade} · {u.city}{u.district ? ` / ${u.district}` : ''}</small>
                      </span>
                      <span className="lz-smart-rating"><Star size={12} fill="#C59A6B" color="#C59A6B" /> {u.rating}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.matchedServices.length > 0 && (
                <div className="lz-smart-group">
                  <div className="lz-smart-group-head">
                    <span><LayoutGrid size={13} /> Hizmet Kategorileri ({results.matchedServices.length})</span>
                    <button type="button" onClick={() => go('/hizmetler')}>Hizmetler →</button>
                  </div>
                  {results.matchedServices.map((s) => (
                    <button
                      key={s.name}
                      type="button"
                      className="lz-smart-row"
                      onClick={() => go('/hizmetler')}
                    >
                      <span className="lz-smart-ic">{s.emoji}</span>
                      <span className="lz-smart-info">
                        <strong>{s.name}</strong>
                        <small>{s.vertical}</small>
                      </span>
                      <ArrowUpRight size={14} color="#9C7040" />
                    </button>
                  ))}
                </div>
              )}

              {results.matchedStores.length > 0 && (
                <div className="lz-smart-group">
                  <div className="lz-smart-group-head">
                    <span><Store size={13} /> Mağazalar ({results.matchedStores.length})</span>
                  </div>
                  {results.matchedStores.map((st) => (
                    <button
                      key={st.name}
                      type="button"
                      className="lz-smart-row"
                      onClick={() => go(`/market?q=${encodeURIComponent(st.name)}`)}
                    >
                      <span className="lz-smart-ic">🏪</span>
                      <span className="lz-smart-info">
                        <strong>{st.name}</strong>
                        <small>{st.city} · {st.count} ürün</small>
                      </span>
                      <ArrowUpRight size={14} color="#9C7040" />
                    </button>
                  ))}
                </div>
              )}

              {results.matchedIdeas.length > 0 && (
                <div className="lz-smart-group">
                  <div className="lz-smart-group-head">
                    <span><Compass size={13} /> Tasarım Fikirleri ({results.matchedIdeas.length})</span>
                    <button type="button" onClick={() => go('/tasarim-fikirleri')}>Tüm Tasarımlar →</button>
                  </div>
                  {results.matchedIdeas.map((idea) => (
                    <button
                      key={idea.id}
                      type="button"
                      className="lz-smart-row"
                      onClick={() => go(`/studyo?room=${encodeURIComponent(idea.room)}&style=${encodeURIComponent(idea.style)}`)}
                    >
                      <img src={ideaPhoto(idea, 120)} alt={idea.title} className="lz-smart-thumb" />
                      <span className="lz-smart-info">
                        <strong>{idea.title}</strong>
                        <small>{idea.room} · {idea.style} · {idea.wall}</small>
                      </span>
                      <ArrowUpRight size={14} color="#9C7040" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
