import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShoppingCart, Package, Wrench, Star, Clock, X, Search, CheckCircle2, Zap } from 'lucide-react';
import { MARKET_CATEGORIES } from '../../data/marketData';
import {
  ORDER_STEPS, readMarketState, getAllMarketProducts,
  addToCart, updateCartQty, placeMarketOrder, updateOrderStep,
} from '../../services/marketService';
import { useAuth } from '../../context/AuthContext';
import CheckoutModal from './CheckoutModal';
import SellerMarketPanel from './SellerMarketPanel';

const fmt = n => new Intl.NumberFormat('tr-TR').format(Math.round(Number(n) || 0));
const RAL_OPTS = ['RAL 9010 · Saf Beyaz', 'RAL 9001 · Krem Beyaz', 'RAL 7035 · Açık Gri', 'RAL 7016 · Antrasit Gri', 'RAL 6021 · Soluk Yeşil'];
const POPULAR_TAGS = ['Boya', 'Kilit', 'Parke', 'Batarya', 'LED', 'Priz', 'Temizlik'];

// view: 'shop' (Sipariş Ver) | 'orders' (Siparişlerim) | 'seller-products' (Ürünlerim) | 'seller-orders' (Gelen Siparişler)
export default function MarketStoreView({ view = 'shop' }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [state, setState] = useState(readMarketState);
  const viewMode = view;
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState(() => searchParams.get('q') || '');

  useEffect(() => {
    const nextQ = searchParams.get('q');
    if (nextQ !== null) setQ(nextQ);
  }, [searchParams]);
  const [sortBy, setSortBy] = useState('recommended');
  const [installMap, setInstallMap] = useState({});
  const [ralMap, setRalMap] = useState({});
  const [showCheckout, setShowCheckout] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const sync = () => setState(readMarketState());
    window.addEventListener('lazim-cloud-sync', sync);
    return () => window.removeEventListener('lazim-cloud-sync', sync);
  }, []);

  const notify = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3200); };

  const allProducts = getAllMarketProducts(state);
  const cartCount = state.cart.reduce((s, c) => s + c.qty, 0);
  const cartTotal = state.cart.reduce((s, c) => s + c.unitPrice * c.qty, 0);

  const filtered = allProducts
    .filter(p =>
      (cat === 'all' || p.category === cat) &&
      (!q.trim() || `${p.name} ${p.seller} ${p.desc} ${p.badge}`.toLocaleLowerCase('tr-TR').includes(q.toLocaleLowerCase('tr-TR')))
    )
    .sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'rating') return (b.rating || 5) - (a.rating || 5);
      return Number(!!b.isCustom) - Number(!!a.isCustom);
    });

  const handleAdd = (p, openNow = false) => {
    const withInstall = !!installMap[p.id];
    const ralCode = p.hasRal ? (ralMap[p.id] || RAL_OPTS[0]) : '';
    const next = addToCart(p, { withInstall, ralCode });
    setState(next);
    if (openNow) {
      setShowCheckout(true);
    } else {
      notify(withInstall ? `"${p.name}" + Usta Montajı sepete eklendi!` : `"${p.name}" sepete eklendi!`);
    }
  };

  const handlePlaceOrder = (payload) => {
    const res = placeMarketOrder(payload);
    if (res.ok) setState(res.state);
    return res;
  };

  const handleCustomerStep = (orderId, nextStep) => {
    const res = updateOrderStep(orderId, nextStep);
    if (res.ok) {
      setState(res.state);
      notify(nextStep === 'delivered' ? 'Teslimat onaylandı! Teşekkür ederiz.' : 'Sipariş iptal edildi ve tutar iade edildi.');
    }
  };

  return (
    <div>
      {toast && (
        <div className="toast" role="status">{toast}</div>
      )}

      {(viewMode === 'seller-products' || viewMode === 'seller-orders') && (
        <SellerMarketPanel
          state={state}
          user={user}
          section={viewMode === 'seller-orders' ? 'orders' : 'upload'}
          onStateChange={setState}
          onNotify={notify}
        />
      )}

      {viewMode === 'orders' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {!state.orders.length ? (
            <div className="card" style={{ textAlign: 'center', padding: 32, color: 'var(--ink-2)' }}>
              <Package size={32} color="#94A3B8" />
              <h3 style={{ margin: '10px 0 4px' }}>Henüz siparişiniz yok</h3>
              <p style={{ margin: '0 0 14px', fontSize: 13.5 }}>İhtiyacınız olan ürünü arayıp 3D Secure güvenli ödeme ile hemen sipariş verebilirsiniz.</p>
              <button type="button" className="btn btn-brand btn-sm" onClick={() => navigate('/market')}>Sipariş Ver'e Git</button>
            </div>
          ) : (
            state.orders.map(ord => {
              const curIdx = ORDER_STEPS.findIndex(s => s.key === ord.step);
              const isCancelled = ord.step === 'cancelled';
              return (
                <div key={ord.id} className="card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                    <div>
                      <span className={`badge ${isCancelled ? 'warn' : ord.step === 'delivered' ? 'ok' : 'brand'}`}>{ord.status}</span>
                      <h3 style={{ margin: '6px 0 2px', fontSize: 17 }}>Sipariş {ord.id}</h3>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                        📍 {ord.address} ({ord.district}, {ord.city}) · 💳 {ord.cardSummary}
                      </div>
                    </div>
                    <strong style={{ fontSize: 19, color: '#C2410C' }}>{fmt(ord.total)} ₺</strong>
                  </div>

                  {/* 4 Aşamalı Trendyol Takip Çubuğu */}
                  {!isCancelled && (
                    <div className="grid-4" style={{ gap: 8, marginBottom: 14 }}>
                      {ORDER_STEPS.map((st, idx) => {
                        const done = idx <= curIdx;
                        return (
                          <div
                            key={st.key}
                            style={{
                              padding: '9px 10px', borderRadius: 11,
                              background: done ? '#ECFDF5' : '#F8FAFC',
                              border: `1.5px solid ${done ? '#10B981' : '#E2E8F0'}`,
                            }}
                          >
                            <div style={{ fontSize: 11.5, fontWeight: 800, color: done ? '#065F46' : '#94A3B8' }}>
                              {done ? '✓ ' : `${idx + 1}. `}{st.label}
                            </div>
                            <small style={{ fontSize: 10.5, color: done ? '#047857' : '#94A3B8' }}>{st.desc}</small>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    {ord.items.map(it => (
                      <span key={it.key} className="badge" style={{ fontSize: 11.5 }}>
                        {it.emoji} {it.qty}× {it.name} {it.ralCode ? `(${it.ralCode})` : ''} {it.withInstall ? '+ 🔧 Usta Montaj' : ''}
                      </span>
                    ))}
                  </div>

                  {!isCancelled && ord.step !== 'delivered' && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-ok btn-sm" onClick={() => handleCustomerStep(ord.id, 'delivered')}>
                        <CheckCircle2 size={14} /> Teslim Aldım · Onayla
                      </button>
                      {ord.step === 'placed' && (
                        <button type="button" className="btn btn-sm" onClick={() => handleCustomerStep(ord.id, 'cancelled')}>
                          Siparişi İptal Et
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {viewMode === 'shop' && (
        <>
          {/* Sepet: sadece sipariş ekranında */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
            <button type="button" className="btn btn-brand btn-sm" onClick={() => setShowCheckout(true)}>
              <ShoppingCart size={15} /> Sepetim ({cartCount}){cartTotal > 0 ? ` · ${fmt(cartTotal)} ₺` : ''}
            </button>
          </div>

          {/* Arama Alanı */}
          <div className="lz-dark-banner" style={{ padding: 16, marginBottom: 16, background: 'linear-gradient(135deg, #14161B 0%, #232734 100%)', color: '#fff', border: 'none' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#FF9C73', marginBottom: 8 }}>
              Ne arıyorsunuz? Satıcıların yüklediği ürünlerde anında arayın, güvenle sipariş verin.
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <div style={{ position: 'relative', flex: '1 1 280px' }}>
                <Search size={17} style={{ position: 'absolute', left: 14, top: 13, color: '#64748B' }} />
                <input
                  style={{ width: '100%', padding: '12px 14px 12px 42px', borderRadius: 12, border: 'none', fontSize: 14.5, background: '#fff', color: '#14161B', outline: 'none' }}
                  placeholder="Örn: boya, kilit, parke, batarya, led, priz, temizlik..."
                  value={q}
                  onChange={e => setQ(e.target.value)}
                />
                {q && (
                  <button
                    type="button"
                    onClick={() => setQ('')}
                    style={{ position: 'absolute', right: 10, top: 10, border: 'none', background: '#E2E8F0', borderRadius: '50%', width: 24, height: 24, cursor: 'pointer', display: 'grid', placeItems: 'center' }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <select className="select-ctrl" value={sortBy} onChange={e => setSortBy(e.target.value)}>
                <option value="recommended">Önerilen Sıralama</option>
                <option value="price_asc">En Düşük Fiyat</option>
                <option value="price_desc">En Yüksek Fiyat</option>
                <option value="rating">En Yüksek Puan</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 11.5, color: 'rgba(255,255,255,.65)' }}>Popüler Aramalar:</span>
              {POPULAR_TAGS.map(tag => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setQ(tag)}
                  style={{
                    border: '1px solid rgba(255,255,255,.2)', background: q.toLowerCase() === tag.toLowerCase() ? '#F2542D' : 'rgba(255,255,255,.08)',
                    color: '#fff', borderRadius: 99, padding: '4px 11px', fontSize: 11.5, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Kategori Sekmeleri */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
            {MARKET_CATEGORIES.map(c => (
              <button key={c.id} type="button" className={`btn btn-sm ${cat === c.id ? 'btn-dark' : ''}`} onClick={() => setCat(c.id)}>
                {c.label}
              </button>
            ))}
          </div>

          {/* Ürün Grid */}
          <div className="grid-3">
            {filtered.map(p => {
              const withInstall = !!installMap[p.id];
              const shownPrice = p.price + (withInstall ? (p.installPrice || 0) : 0);
              return (
                <article key={p.id} className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                  {p.imageUrl ? (
                    <div style={{ position: 'relative', height: 148, background: '#14161B' }}>
                      <img src={p.imageUrl} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                      <span style={{ position: 'absolute', top: 10, left: 10, fontSize: 10.5, fontWeight: 800, background: 'rgba(20,22,27,.78)', color: '#fff', padding: '3px 9px', borderRadius: 99 }}>
                        {p.badge}
                      </span>
                      <span style={{ position: 'absolute', bottom: 8, right: 10, fontSize: 11, fontWeight: 700, background: '#10B981', color: '#052E16', padding: '2px 8px', borderRadius: 99 }}>
                        {p.delivery}
                      </span>
                    </div>
                  ) : (
                    <div style={{ height: 112, background: p.grad, color: '#fff', padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 10.5, fontWeight: 800, background: 'rgba(0,0,0,.28)', padding: '3px 9px', borderRadius: 99 }}>{p.badge}</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#FDE68A' }}><Star size={12} fill="#FDE68A" style={{ verticalAlign: -1 }} /> {p.rating}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                        <span style={{ fontSize: 32, lineHeight: 1 }}>{p.emoji}</span>
                        <span style={{ fontSize: 11.5, fontWeight: 700, opacity: .95 }}><Clock size={11} style={{ verticalAlign: -1 }} /> {p.delivery}</span>
                      </div>
                    </div>
                  )}

                  <div style={{ padding: 15, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#059669', fontWeight: 700 }}>
                      <span>{p.seller} · {p.city}</span>
                      {p.isCustom && <span className="badge ok" style={{ fontSize: 10 }}>Satıcı Ürünü</span>}
                    </div>
                    <strong style={{ fontSize: 15, lineHeight: 1.35 }}>{p.name}</strong>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45, flex: 1 }}>{p.desc}</p>

                    {p.hasRal && (
                      <select
                        className="select-ctrl"
                        style={{ width: '100%', fontSize: 12, padding: '6px 10px', minHeight: 32 }}
                        value={ralMap[p.id] || RAL_OPTS[0]}
                        onChange={e => setRalMap(m => ({ ...m, [p.id]: e.target.value }))}
                      >
                        {RAL_OPTS.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    )}

                    {p.installPrice > 0 && (
                      <label
                        style={{
                          display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 10, cursor: 'pointer',
                          background: withInstall ? '#ECFDF5' : '#FAF8F4',
                          border: `1px solid ${withInstall ? '#10B981' : 'var(--line)'}`,
                          fontSize: 12, fontWeight: 600, color: withInstall ? '#065F46' : 'var(--ink)',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={withInstall}
                          onChange={e => setInstallMap(m => ({ ...m, [p.id]: e.target.checked }))}
                        />
                        <Wrench size={13} color={withInstall ? '#059669' : '#C2410C'} />
                        <span style={{ flex: 1 }}>{p.installLabel}</span>
                        <strong>+{fmt(p.installPrice)} ₺</strong>
                      </label>
                    )}

                    <div style={{ paddingTop: 10, borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <div>
                        <strong style={{ fontSize: 17, color: '#C2410C' }}>{fmt(shownPrice)} ₺</strong>
                        {withInstall && <div style={{ fontSize: 10.5, color: '#059669', fontWeight: 700 }}>Ürün + Montaj</div>}
                      </div>
                      <div style={{ display: 'flex', gap: 5 }}>
                        <button type="button" className="btn btn-sm" onClick={() => handleAdd(p, false)} title="Sepete Ekle">
                          <ShoppingCart size={14} />
                        </button>
                        <button type="button" className="btn btn-brand btn-sm" onClick={() => handleAdd(p, true)}>
                          <Zap size={13} /> Hemen Al
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}

            {!filtered.length && (
              <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 28 }}>
                <h3 style={{ margin: '0 0 6px' }}>“{q}” için ürün bulunamadı</h3>
                <p style={{ margin: '0 0 12px', color: 'var(--ink-2)', fontSize: 13.5 }}>Farklı bir kelime veya kategori deneyebilirsiniz.</p>
                <button type="button" className="btn btn-sm" onClick={() => { setQ(''); setCat('all'); }}>Tüm Ürünleri Göster</button>
              </div>
            )}
          </div>
        </>
      )}

      {showCheckout && (
        <CheckoutModal
          cart={state.cart}
          user={user}
          onUpdateQty={(k, d) => setState(updateCartQty(k, d))}
          onPlaceOrder={handlePlaceOrder}
          onClose={() => setShowCheckout(false)}
          onGoOrders={() => navigate('/siparislerim')}
        />
      )}
    </div>
  );
}
