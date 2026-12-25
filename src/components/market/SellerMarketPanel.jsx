import React, { useState } from 'react';
import { Upload, PlusCircle, Package, Truck, CheckCircle2, Trash2, Store, Wrench } from 'lucide-react';
import { MARKET_CATEGORIES } from '../../data/marketData';
import { ILLER } from '../../data/catalogData';
import { addSellerProduct, deleteSellerProduct, updateOrderStep } from '../../services/marketService';

const fmt = n => new Intl.NumberFormat('tr-TR').format(Math.round(Number(n) || 0));

function compressProductPhoto(file, maxW = 720) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve(null);
      img.src = reader.result;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

// section verilirse (ayrı sekme) üstteki geçiş butonları gizlenir, sadece o bölüm görünür
export default function SellerMarketPanel({ state, user, onStateChange, onNotify, section }) {
  const [subState, setSub] = useState('upload'); // 'upload' | 'orders'
  const sub = section || subState;
  const [form, setForm] = useState({
    name: '',
    category: 'boya',
    price: '',
    stock: '25',
    city: user?.city || 'İstanbul',
    seller: user?.company_name || user?.full_name || 'Mağazam',
    delivery: 'Aynı Gün · 45 dk',
    desc: '',
    hasRal: false,
    hasInstall: false,
    installPrice: '750',
    installLabel: 'Usta Montajı Dahil',
    imageUrl: null,
  });

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await compressProductPhoto(file);
    if (url) setForm(f => ({ ...f, imageUrl: url }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !Number(form.price)) {
      onNotify?.('Lütfen ürün adı ve geçerli bir fiyat girin.');
      return;
    }
    const emojiMap = { boya: '🎨', hirdavat: '🔧', tesisat: '💡', ev: '🛒' };
    const { state: next } = addSellerProduct({
      ...form,
      emoji: emojiMap[form.category] || '📦',
    }, user);
    onStateChange?.(next);
    setForm(f => ({ ...f, name: '', price: '', desc: '', imageUrl: null, hasRal: false, hasInstall: false }));
    onNotify?.('Ürününüz LAZIM Market vitrininde yayına alındı!');
  };

  const handleDelete = (id) => {
    const next = deleteSellerProduct(id);
    onStateChange?.(next);
    onNotify?.('Ürün vitrinden kaldırıldı.');
  };

  const handleStep = (orderId, nextStep) => {
    const res = updateOrderStep(orderId, nextStep);
    if (res.ok) {
      onStateChange?.(res.state);
      onNotify?.('Sipariş durumu güncellendi ve müşteriye canlı bildirim gönderildi!');
    }
  };

  const customProducts = state.customProducts || [];
  const orders = state.orders || [];

  return (
    <div>
      {!section && <div className="lz-dark-banner" style={{ marginBottom: 16, background: '#0F172A', color: '#fff', border: '1px solid rgba(16,185,129,.3)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <span className="badge ok" style={{ background: 'rgba(16,185,129,.22)', color: '#6EE7B7' }}>
              <Store size={12} /> LAZIM PRO · SATICI &amp; MAĞAZA PANELİ
            </span>
            <h3 style={{ margin: '6px 0 2px', fontSize: 19 }}>Ürün Yükle &amp; Gelen Siparişleri Yönet</h3>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className={`btn btn-sm ${sub === 'upload' ? 'btn-ok' : ''}`} onClick={() => setSub('upload')}>
              <PlusCircle size={14} /> Ürün Ekle &amp; Vitrindeki Ürünlerim ({customProducts.length})
            </button>
            <button type="button" className={`btn btn-sm ${sub === 'orders' ? 'btn-ok' : ''}`} onClick={() => setSub('orders')}>
              <Package size={14} /> Gelen Siparişler ({orders.length})
            </button>
          </div>
        </div>
      </div>}

      {sub === 'upload' ? (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <form onSubmit={handleSubmit} className="card">
            <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>+ Yeni Ürün Yükle (Hemen Vitrinde Yayınlanır)</h3>
            <div className="field">
              <label>Ürün Adı *</label>
              <input required placeholder="Örn: Filli Boya 15L Silinebilir İpek Mat / Kale Kilit Göbeği" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Kategori</label>
                <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                  {MARKET_CATEGORIES.filter(c => c.id !== 'all').map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Mağaza / Satıcı Adı</label>
                <input value={form.seller} onChange={e => setForm({ ...form, seller: e.target.value })} />
              </div>
            </div>
            <div className="grid-3">
              <div className="field"><label>Fiyat (₺) *</label><input type="number" min="10" required placeholder="1250" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></div>
              <div className="field"><label>Stok Adedi</label><input type="number" min="1" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} /></div>
              <div className="field">
                <label>İl</label>
                <select value={form.city} onChange={e => setForm({ ...form, city: e.target.value })}>
                  {ILLER.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Teslimat Süresi</label>
              <select value={form.delivery} onChange={e => setForm({ ...form, delivery: e.target.value })}>
                <option value="⚡ Acil Kurye · 30 dk">⚡ Acil Kurye · 30 dk</option>
                <option value="Aynı Gün · 45 dk">Aynı Gün · 45 dk</option>
                <option value="Aynı Gün Kargo">Aynı Gün Kargo</option>
                <option value="1–2 İş Günü Kargo">1–2 İş Günü Kargo</option>
              </select>
            </div>
            <div className="field">
              <label>Ürün Açıklaması</label>
              <textarea rows={2} placeholder="Marka, metraj, garanti veya kutu içeriği..." value={form.desc} onChange={e => setForm({ ...form, desc: e.target.value })} />
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
              <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> {form.imageUrl ? 'Fotoğraf Değiştir ✓' : 'Ürün Fotoğrafı Yükle'}
                <input type="file" accept="image/*" hidden onChange={handlePhoto} />
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.hasRal} onChange={e => setForm({ ...form, hasRal: e.target.checked })} />
                RAL Renk Seçimi Aktif
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
                <input type="checkbox" checked={form.hasInstall} onChange={e => setForm({ ...form, hasInstall: e.target.checked })} />
                <Wrench size={13} color="#059669" /> Usta Montajı Seçeneği Ekle
              </label>
            </div>

            {form.hasInstall && (
              <div className="grid-2" style={{ padding: 10, borderRadius: 12, background: '#ECFDF5', border: '1px solid #A7F3D0', marginBottom: 12 }}>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Montaj Bedeli (+₺)</label>
                  <input type="number" min="0" value={form.installPrice} onChange={e => setForm({ ...form, installPrice: e.target.value })} />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Montaj Açıklaması</label>
                  <input value={form.installLabel} onChange={e => setForm({ ...form, installLabel: e.target.value })} />
                </div>
              </div>
            )}

            {form.imageUrl && (
              <img src={form.imageUrl} alt="Önizleme" style={{ width: '100%', height: 130, objectFit: 'cover', borderRadius: 12, marginBottom: 12 }} />
            )}

            <button type="submit" className="btn btn-ok" style={{ width: '100%' }}>
              <PlusCircle size={16} /> Ürünü LAZIM Market’te Yayınla
            </button>
          </form>

          <div className="card">
            <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Yüklediğim Ürünler ({customProducts.length})</h3>
            {!customProducts.length ? (
              <div style={{ fontSize: 13, color: 'var(--ink-2)', padding: '16px 0' }}>
                Henüz kendi ürününüzü yüklemediniz. Soldaki formdan ürün yüklediğiniz anda müşteriler arama çubuğunda bulup sipariş verebilir!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {customProducts.map(p => (
                  <div key={p.id} style={{ padding: 11, borderRadius: 12, background: '#FAF8F4', border: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      {p.imageUrl ? (
                        <img src={p.imageUrl} alt={p.name} style={{ width: 46, height: 46, borderRadius: 10, objectFit: 'cover', flex: 'none' }} />
                      ) : (
                        <span style={{ fontSize: 24 }}>{p.emoji}</span>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ display: 'block', fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</strong>
                        <small style={{ color: 'var(--ink-2)' }}>{fmt(p.price)} ₺ · Stok: {p.stock} · {p.delivery}</small>
                      </div>
                    </div>
                    <button type="button" className="btn btn-sm" onClick={() => handleDelete(p.id)} title="Ürünü Kaldır">
                      <Trash2 size={14} color="#DC2626" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!orders.length ? (
            <div className="card" style={{ textAlign: 'center', color: 'var(--ink-2)', padding: 28 }}>
              Henüz gelen sipariş yok. Müşteriler Market üzerinden kartla sipariş verdiğinde buraya anlık düşer ve bildirim alırsınız.
            </div>
          ) : (
            orders.map(ord => (
              <div key={ord.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                  <div>
                    <span className="badge ok">{ord.status}</span>
                    <h3 style={{ margin: '6px 0 2px', fontSize: 16.5 }}>
                      Sipariş {ord.id} · {ord.customerName}
                    </h3>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                      📞 {ord.phone || '—'} · 📍 {ord.address} ({ord.district}, {ord.city}) · 💳 {ord.cardSummary}
                    </div>
                  </div>
                  <strong style={{ fontSize: 18, color: '#059669' }}>{fmt(ord.total)} ₺</strong>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                  {ord.items.map(it => (
                    <span key={it.key} className="badge" style={{ fontSize: 11.5 }}>
                      {it.emoji} {it.qty}× {it.name} {it.ralCode ? `(${it.ralCode})` : ''} {it.withInstall ? '+ 🔧 Usta Montaj' : ''}
                    </span>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {ord.step === 'placed' && (
                    <button type="button" className="btn btn-brand btn-sm" onClick={() => handleStep(ord.id, 'preparing')}>
                      <Package size={14} /> Onayla &amp; Hazırlamaya Başla
                    </button>
                  )}
                  {ord.step === 'preparing' && (
                    <button type="button" className="btn btn-dark btn-sm" onClick={() => handleStep(ord.id, 'shipping')}>
                      <Truck size={14} /> Kuryeye / Kargoya Ver
                    </button>
                  )}
                  {ord.step === 'shipping' && (
                    <button type="button" className="btn btn-ok btn-sm" onClick={() => handleStep(ord.id, 'delivered')}>
                      <CheckCircle2 size={14} /> Teslim Edildi Olarak İşaretle
                    </button>
                  )}
                  {ord.step === 'delivered' && (
                    <span className="badge ok"><CheckCircle2 size={12} /> Teslimat Tamamlandı · Ödeme Satıcıya Aktarıldı</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
