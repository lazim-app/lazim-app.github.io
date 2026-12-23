import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Compass, Wrench, ShoppingBag, Trash2, ArrowRight, Star, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { IDEAS, USTALAR, ideaPhoto, avColor, initials } from '../data/catalogData';
import { getAllMarketProducts } from '../services/marketService';

const IDEAS_KEY = 'lazim_saved_ideas_v1';

function readJsonList(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export default function FavoritesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const uid = user?.id || 'demo-customer-1';
  const ustalarKey = `lazim_fav_ustalar_${uid}`;
  const productsKey = `lazim_fav_products_${uid}`;

  const [tab, setTab] = useState('ideas');
  const [savedIdeas, setSavedIdeas] = useState(() => readJsonList(IDEAS_KEY, ['i1', 'i9']));
  const [savedUstalar, setSavedUstalar] = useState(() => readJsonList(ustalarKey, []));
  const [savedProducts, setSavedProducts] = useState(() => readJsonList(productsKey, []));

  const allProducts = useMemo(() => getAllMarketProducts(), []);
  const ideaItems = IDEAS.filter(i => savedIdeas.includes(i.id));
  const ustaItems = USTALAR.filter(u => savedUstalar.includes(u.id));
  const productItems = allProducts.filter(p => savedProducts.includes(p.id));

  const removeIdea = (id) => {
    const next = savedIdeas.filter(x => x !== id);
    setSavedIdeas(next);
    try { localStorage.setItem(IDEAS_KEY, JSON.stringify(next)); } catch {}
  };

  const removeUsta = (id) => {
    const next = savedUstalar.filter(x => x !== id);
    setSavedUstalar(next);
    try { localStorage.setItem(ustalarKey, JSON.stringify(next)); } catch {}
  };

  const removeProduct = (id) => {
    const next = savedProducts.filter(x => x !== id);
    setSavedProducts(next);
    try { localStorage.setItem(productsKey, JSON.stringify(next)); } catch {}
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Favorilerim</h1>
          <p>Beğendiğiniz tasarım fikirleri, ustalar ve market ürünleri hesabınıza özel olarak burada toplanır.</p>
        </div>
        <Link to="/" className="btn btn-sm">Keşfe Dön <ArrowRight size={14} /></Link>
      </div>

      <div className="seg-tabs" role="tablist">
        <button type="button" className={tab === 'ideas' ? 'on' : ''} onClick={() => setTab('ideas')}>
          <Compass size={14} /> Tasarım Fikirleri <small>{ideaItems.length}</small>
        </button>
        <button type="button" className={tab === 'ustalar' ? 'on' : ''} onClick={() => setTab('ustalar')}>
          <Wrench size={14} /> Ustalar &amp; Mimarlar <small>{ustaItems.length}</small>
        </button>
        <button type="button" className={tab === 'products' ? 'on' : ''} onClick={() => setTab('products')}>
          <ShoppingBag size={14} /> Market Ürünleri <small>{productItems.length}</small>
        </button>
      </div>

      {tab === 'ideas' && (
        ideaItems.length ? (
          <div className="grid-3">
            {ideaItems.map(item => (
              <article key={item.id} className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ position: 'relative', height: 170, background: '#E6E0D5' }}>
                  <img src={ideaPhoto(item, 600)} alt={item.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  <button
                    type="button"
                    onClick={() => removeIdea(item.id)}
                    title="Favorilerden Çıkar"
                    style={{ position: 'absolute', top: 10, right: 10, width: 32, height: 32, borderRadius: '50%', border: 'none', background: 'rgba(20,22,27,.75)', color: '#FF6B6B', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                  >
                    <Heart size={15} fill="#FF6B6B" />
                  </button>
                </div>
                <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                  <strong style={{ fontSize: 15 }}>{item.title}</strong>
                  <div style={{ fontSize: 12, color: 'var(--ink-2)', flex: 1 }}>{item.room} · {item.style} · {item.wall}</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => navigate(`/studyo?room=${encodeURIComponent(item.room)}&style=${encodeURIComponent(item.style)}`)}
                    >
                      3B Stüdyo
                    </button>
                    <button
                      type="button"
                      className="btn btn-brand btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => navigate('/ilanlar?new=1')}
                    >
                      Teklif Al
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="card" style={{ textAlign: 'center', padding: '32px 20px' }}>
            <h3 style={{ margin: '0 0 6px' }}>Kaydedilmiş tasarım fikriniz yok</h3>
            <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--ink-2)' }}>Ana sayfadaki oda ilhamlarını kalp ikonuna tıklayarak buraya kaydedebilirsiniz.</p>
            <Link to="/" className="btn btn-brand btn-sm">Tasarımları Keşfet</Link>
          </div>
        )
      )}

      {tab === 'ustalar' && (
        ustaItems.length ? (
          <div className="grid-3">
            {ustaItems.map(u => (
              <div key={u.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 12, background: avColor(u.name), color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800 }}>
                    {initials(u.name)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: 14.5 }}>{u.name}</strong>
                    <small style={{ color: '#C2410C', fontWeight: 600 }}>{u.trade}</small>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={() => removeUsta(u.id)} title="Çıkar"><Trash2 size={13} /></button>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-2)', display: 'flex', gap: 10 }}>
                  <span><MapPin size={12} style={{ verticalAlign: -2 }} /> {u.city}</span>
                  <span><Star size={12} fill="#F59E0B" color="#F59E0B" style={{ verticalAlign: -2 }} /> {u.rating}</span>
                </div>
                <Link to="/ustalar" className="btn btn-brand btn-sm">Profili Gör</Link>
              </div>
            ))}
          </div>
        ) : (
          <div className="card" style={{ textAlign: 'center', padding: '32px 20px' }}>
            <h3 style={{ margin: '0 0 6px' }}>Favori ustanız bulunmuyor</h3>
            <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--ink-2)' }}>Ustalar &amp; Mimarlar vitrinini inceleyip dilediğiniz uzmanlara hızlıca teklif isteyebilirsiniz.</p>
            <Link to="/ustalar" className="btn btn-brand btn-sm">Ustaları İncele</Link>
          </div>
        )
      )}

      {tab === 'products' && (
        productItems.length ? (
          <div className="grid-3">
            {productItems.map(p => (
              <div key={p.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{p.name}</strong>
                  <button type="button" className="btn btn-sm" onClick={() => removeProduct(p.id)} title="Çıkar"><Trash2 size={13} /></button>
                </div>
                <div style={{ fontSize: 13, color: '#059669', fontWeight: 700 }}>{Number(p.price || 0).toLocaleString('tr-TR')} ₺</div>
                <Link to="/market" className="btn btn-brand btn-sm">Mağazada Gör</Link>
              </div>
            ))}
          </div>
        ) : (
          <div className="card" style={{ textAlign: 'center', padding: '32px 20px' }}>
            <h3 style={{ margin: '0 0 6px' }}>Favori ürününüz bulunmuyor</h3>
            <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--ink-2)' }}>Ürün Mağazasından boya, parke, nalbur ve tesisat malzemelerini inceleyebilirsiniz.</p>
            <Link to="/market" className="btn btn-brand btn-sm">Ürün Mağazasına Git</Link>
          </div>
        )
      )}
    </div>
  );
}
