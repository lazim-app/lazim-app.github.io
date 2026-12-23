import React, { useState } from 'react';
import { X, ShoppingCart, Plus, Minus, CreditCard, ShieldCheck, Lock, CheckCircle2, ArrowRight, ArrowLeft, Truck } from 'lucide-react';
import { ILLER } from '../../data/catalogData';

const fmt = n => new Intl.NumberFormat('tr-TR').format(Math.round(Number(n) || 0));

function formatCardNumber(val) {
  const digits = String(val || '').replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(val) {
  const digits = String(val || '').replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function detectBrand(num) {
  const d = String(num || '').replace(/\D/g, '');
  if (d.startsWith('4')) return 'VISA';
  if (d.startsWith('5') || d.startsWith('2')) return 'MASTERCARD';
  if (d.startsWith('9')) return 'TROY';
  return 'KART';
}

export default function CheckoutModal({ cart = [], user, onUpdateQty, onPlaceOrder, onClose, onGoOrders }) {
  const [step, setStep] = useState(1); // 1: Sepet & Adres, 2: Kart & Ödeme, 3: 3D Secure SMS, 4: Başarılı
  const [err, setErr] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);

  const [addr, setAddr] = useState({
    customerName: user?.full_name || '',
    phone: '0532 555 00 00',
    city: user?.city || 'İstanbul',
    district: user?.district || 'Kadıköy',
    address: '',
    note: '',
    invoiceType: 'bireysel',
    taxNo: '',
  });

  const [payMethod, setPayMethod] = useState('card'); // 'card' | 'door' | 'eft'
  const [card, setCard] = useState({
    holder: (user?.full_name || 'AD SOYAD').toLocaleUpperCase('tr-TR'),
    number: '',
    expiry: '',
    cvv: '',
    installment: 1,
    saveConsent: true,
  });
  const [otp, setOtp] = useState('');

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  const cartTotal = cart.reduce((s, c) => s + c.unitPrice * c.qty, 0);
  const digits = card.number.replace(/\D/g, '');
  const brand = detectBrand(digits);

  const goStep2 = () => {
    if (!cart.length) return;
    if (!addr.customerName.trim() || !addr.phone.trim() || !addr.district.trim() || !addr.address.trim()) {
      setErr('Lütfen ad soyad, telefon, ilçe ve açık teslimat adresini eksiksiz doldurun.');
      return;
    }
    setErr('');
    setStep(2);
  };

  const handlePayContinue = (e) => {
    e.preventDefault();
    if (payMethod === 'card') {
      if (!card.holder.trim() || digits.length < 16 || card.expiry.length < 5 || card.cvv.replace(/\D/g, '').length < 3) {
        setErr('Lütfen 16 haneli kart numarası, son kullanma tarihi (AA/YY) ve 3 haneli CVV kodunu girin.');
        return;
      }
      setErr('');
      setOtp('123456');
      setStep(3);
      return;
    }
    finalizeOrder();
  };

  const finalizeOrder = () => {
    const res = onPlaceOrder({
      ...addr,
      paymentMethod: payMethod,
      cardLast4: digits.slice(-4) || '4242',
      cardBrand: brand,
      installment: Number(card.installment) || 1,
    });
    if (res?.ok) {
      setCreatedOrder(res.order);
      setStep(4);
    }
  };

  const handleVerify3d = (e) => {
    e.preventDefault();
    if (otp.replace(/\D/g, '').length < 6) {
      setErr('Lütfen 6 haneli 3D Secure SMS doğrulama kodunu girin (Demo kod: 123456).');
      return;
    }
    setErr('');
    finalizeOrder();
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ width: 'min(700px, 100%)' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <span className="badge brand">LAZIM MARKET · GÜVENLİ SİPARİŞ</span>
            <h2 style={{ margin: '5px 0 0', fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              {step === 1 && <><ShoppingCart size={20} color="#F2542D" /> Sepet &amp; Teslimat Adresi ({cartCount})</>}
              {step === 2 && <><CreditCard size={20} color="#F2542D" /> Kart Bilgileri &amp; Ödeme Seçenekleri</>}
              {step === 3 && <><Lock size={20} color="#059669" /> 3D Secure SMS Doğrulama</>}
              {step === 4 && <><CheckCircle2 size={20} color="#059669" /> Siparişiniz Başarıyla Alındı!</>}
            </h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        {step < 4 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 14 }}>
            {['1. Sepet & Adres', '2. Kart & Ödeme', '3. 3D Onay'].map((lbl, idx) => (
              <div
                key={lbl}
                style={{
                  textAlign: 'center', padding: '7px 8px', borderRadius: 10, fontSize: 12, fontWeight: 700,
                  background: step === idx + 1 ? 'var(--grad)' : step > idx + 1 ? '#DCFCE7' : '#F1ECE3',
                  color: step === idx + 1 ? '#fff' : step > idx + 1 ? '#166534' : 'var(--ink-2)',
                }}
              >
                {lbl}
              </div>
            ))}
          </div>
        )}

        {err && (
          <div style={{ marginBottom: 12, padding: '9px 12px', borderRadius: 10, background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: 12.5, fontWeight: 600 }}>
            {err}
          </div>
        )}

        {/* ADIM 1: SEPET + ADRES */}
        {step === 1 && (
          <div>
            {!cart.length ? (
              <div style={{ textAlign: 'center', padding: '26px 12px', color: 'var(--ink-2)' }}>
                Sepetiniz boş. Market vitrininden ürün ekleyip hemen sipariş verebilirsiniz.
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14, maxHeight: 200, overflowY: 'auto' }}>
                  {cart.map(item => (
                    <div key={item.key} style={{ padding: 10, borderRadius: 12, background: '#FAF8F4', border: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>{item.emoji} {item.name}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                          {item.seller} {item.ralCode ? `· ${item.ralCode}` : ''} {item.withInstall ? `· 🔧 ${item.installLabel}` : ''}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <button type="button" className="btn btn-sm" style={{ padding: '3px 7px' }} onClick={() => onUpdateQty(item.key, -1)}><Minus size={12} /></button>
                        <strong style={{ minWidth: 18, textAlign: 'center', fontSize: 13 }}>{item.qty}</strong>
                        <button type="button" className="btn btn-sm" style={{ padding: '3px 7px' }} onClick={() => onUpdateQty(item.key, 1)}><Plus size={12} /></button>
                        <strong style={{ minWidth: 72, textAlign: 'right', color: '#C2410C', fontSize: 13.5 }}>{fmt(item.unitPrice * item.qty)} ₺</strong>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid-2">
                  <div className="field"><label>Alıcı Ad Soyad *</label><input value={addr.customerName} onChange={e => setAddr({ ...addr, customerName: e.target.value })} placeholder="Ad Soyad" /></div>
                  <div className="field"><label>Cep Telefonu *</label><input value={addr.phone} onChange={e => setAddr({ ...addr, phone: e.target.value })} placeholder="05XX XXX XX XX" /></div>
                </div>
                <div className="grid-2">
                  <div className="field">
                    <label>İl (81 İl)</label>
                    <select value={addr.city} onChange={e => setAddr({ ...addr, city: e.target.value })}>
                      {ILLER.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="field"><label>İlçe / Semt *</label><input value={addr.district} onChange={e => setAddr({ ...addr, district: e.target.value })} placeholder="Örn: Kadıköy" /></div>
                </div>
                <div className="field">
                  <label>Açık Teslimat Adresi *</label>
                  <input value={addr.address} onChange={e => setAddr({ ...addr, address: e.target.value })} placeholder="Mahalle, cadde/sokak, bina ve daire no..." />
                </div>
                <div className="grid-2">
                  <div className="field">
                    <label>Fatura Tipi</label>
                    <select value={addr.invoiceType} onChange={e => setAddr({ ...addr, invoiceType: e.target.value })}>
                      <option value="bireysel">Bireysel Fatura</option>
                      <option value="kurumsal">Kurumsal / Şirket Faturası</option>
                    </select>
                  </div>
                  {addr.invoiceType === 'kurumsal' ? (
                    <div className="field"><label>Vergi / TC No</label><input value={addr.taxNo} onChange={e => setAddr({ ...addr, taxNo: e.target.value })} placeholder="10 haneli vergi no" /></div>
                  ) : (
                    <div className="field"><label>Kurye / Usta Notu</label><input value={addr.note} onChange={e => setAddr({ ...addr, note: e.target.value })} placeholder="Zil / teslimat saati notu..." /></div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--line)' }}>
                  <div>
                    <small style={{ color: 'var(--ink-3)', display: 'block' }}>Ödenecek Toplam (Kargo Ücretsiz)</small>
                    <strong style={{ fontSize: 19, color: '#C2410C' }}>{fmt(cartTotal)} ₺</strong>
                  </div>
                  <button type="button" className="btn btn-brand" onClick={goStep2}>
                    Ödeme Adımına Geç <ArrowRight size={15} />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ADIM 2: KART BİLGİLERİ & TAKSİT */}
        {step === 2 && (
          <form onSubmit={handlePayContinue}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              <button type="button" className={`btn btn-sm ${payMethod === 'card' ? 'btn-dark' : ''}`} onClick={() => setPayMethod('card')}>
                <CreditCard size={14} /> Kredi / Banka Kartı
              </button>
              <button type="button" className={`btn btn-sm ${payMethod === 'door' ? 'btn-dark' : ''}`} onClick={() => setPayMethod('door')}>
                <Truck size={14} /> Kapıda Ödeme
              </button>
              <button type="button" className={`btn btn-sm ${payMethod === 'eft' ? 'btn-dark' : ''}`} onClick={() => setPayMethod('eft')}>
                🏦 Havale / EFT
              </button>
            </div>

            {payMethod === 'card' ? (
              <>
                {/* Canlı Kart Önizlemesi */}
                <div style={{
                  borderRadius: 18, padding: '18px 20px', marginBottom: 14, color: '#fff',
                  background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #37221B 100%)',
                  boxShadow: '0 16px 32px -14px rgba(15,23,42,.55)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                    <span style={{ fontSize: 11, fontFamily: 'var(--mono)', letterSpacing: '.12em', color: '#94A3B8' }}>256-BIT SSL · 3D SECURE</span>
                    <strong style={{ fontSize: 15, letterSpacing: '.08em', color: '#FF9C73' }}>{brand}</strong>
                  </div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 20, letterSpacing: '.14em', marginBottom: 16 }}>
                    {card.number || '•••• •••• •••• ••••'}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#CBD5E1' }}>
                    <div>
                      <small style={{ display: 'block', fontSize: 9.5, opacity: .65 }}>KART SAHİBİ</small>
                      <strong>{card.holder || 'AD SOYAD'}</strong>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <small style={{ display: 'block', fontSize: 9.5, opacity: .65 }}>SON KULLANMA</small>
                      <strong style={{ fontFamily: 'var(--mono)' }}>{card.expiry || 'AA/YY'}</strong>
                    </div>
                  </div>
                </div>

                <div className="field">
                  <label>Kart Üzerindeki Ad Soyad *</label>
                  <input value={card.holder} onChange={e => setCard({ ...card, holder: e.target.value.toLocaleUpperCase('tr-TR') })} placeholder="AD SOYAD" />
                </div>
                <div className="field">
                  <label>Kart Numarası (16 Hane) *</label>
                  <input
                    inputMode="numeric"
                    value={card.number}
                    onChange={e => setCard({ ...card, number: formatCardNumber(e.target.value) })}
                    placeholder="4543 6000 1234 5678"
                  />
                </div>
                <div className="grid-3">
                  <div className="field">
                    <label>Son Kullanma (AA/YY) *</label>
                    <input inputMode="numeric" value={card.expiry} onChange={e => setCard({ ...card, expiry: formatExpiry(e.target.value) })} placeholder="08/29" />
                  </div>
                  <div className="field">
                    <label>CVV / Güvenlik *</label>
                    <input inputMode="numeric" maxLength={4} value={card.cvv} onChange={e => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="123" />
                  </div>
                  <div className="field">
                    <label>Taksit Seçeneği</label>
                    <select value={card.installment} onChange={e => setCard({ ...card, installment: Number(e.target.value) })}>
                      <option value={1}>Tek Çekim ({fmt(cartTotal)} ₺)</option>
                      <option value={3}>3 Taksit ({fmt(cartTotal / 3)} ₺/ay)</option>
                      <option value={6}>6 Taksit ({fmt(cartTotal / 6)} ₺/ay)</option>
                      <option value={9}>9 Taksit ({fmt(cartTotal / 9)} ₺/ay)</option>
                    </select>
                  </div>
                </div>
              </>
            ) : (
              <div style={{ padding: 14, borderRadius: 12, background: '#FAF8F4', border: '1px solid var(--line)', marginBottom: 14, fontSize: 13, color: 'var(--ink-2)' }}>
                {payMethod === 'door'
                  ? 'Kapıda kredi kartı veya nakit ödeme seçeneği aktif. Kurye / usta teslimat anında ödemeyi tahsil eder.'
                  : 'Sipariş onayından sonra LAZIM Güvenli Havuz IBAN bilgisi sipariş özetinizde görünür.'}
              </div>
            )}

            <div style={{ padding: 11, borderRadius: 12, background: '#ECFDF5', border: '1px solid #A7F3D0', fontSize: 12, color: '#065F46', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 7 }}>
              <ShieldCheck size={16} /> Ödemeniz <strong>LAZIM Güvenli Havuz</strong> korumasındadır; ürün eksiksiz teslim edilmeden satıcıya aktarılmaz.
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button type="button" className="btn" onClick={() => setStep(1)}><ArrowLeft size={15} /> Geri</button>
              <button type="submit" className="btn btn-brand">
                <Lock size={15} /> {payMethod === 'card' ? `3D Secure ile Öde (${fmt(cartTotal)} ₺)` : `Siparişi Onayla (${fmt(cartTotal)} ₺)`}
              </button>
            </div>
          </form>
        )}

        {/* ADIM 3: 3D SECURE SMS ONAY */}
        {step === 3 && (
          <form onSubmit={handleVerify3d}>
            <div style={{ padding: 16, borderRadius: 14, background: '#F8FAFC', border: '1px solid #CBD5E1', marginBottom: 14, textAlign: 'center' }}>
              <ShieldCheck size={32} color="#059669" />
              <h3 style={{ margin: '8px 0 4px' }}>Bankanızdan 3D Secure Doğrulaması</h3>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-2)' }}>
                <strong>{addr.phone}</strong> numaralı telefonunuza gönderilen 6 haneli tek kullanımlık şifreyi girin.<br />
                <span style={{ color: '#059669', fontWeight: 700 }}>(Demo Test Kodu: 123456)</span>
              </p>
              <input
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                style={{
                  width: 180, textAlign: 'center', fontFamily: 'var(--mono)', fontSize: 22, fontWeight: 800,
                  letterSpacing: '.25em', padding: '10px 14px', borderRadius: 12, border: '2px solid #059669',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button type="button" className="btn" onClick={() => setStep(2)}><ArrowLeft size={15} /> Kartı Düzenle</button>
              <button type="submit" className="btn btn-ok">
                <CheckCircle2 size={16} /> Kodu Onayla &amp; Siparişi Tamamla
              </button>
            </div>
          </form>
        )}

        {/* ADIM 4: SİPARİŞ ONAYLANDI */}
        {step === 4 && createdOrder && (
          <div style={{ textAlign: 'center', padding: '10px 4px' }}>
            <div style={{ width: 58, height: 58, borderRadius: '50%', background: '#DCFCE7', color: '#059669', display: 'grid', placeItems: 'center', margin: '0 auto 12px' }}>
              <CheckCircle2 size={32} />
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: 21 }}>Siparişiniz Satıcıya İletildi!</h3>
            <p style={{ margin: '0 0 14px', color: 'var(--ink-2)', fontSize: 13.5 }}>
              Sipariş No: <strong style={{ fontFamily: 'var(--mono)' }}>{createdOrder.id}</strong> · Tutar: <strong>{fmt(createdOrder.total)} ₺</strong><br />
              Ödeme: {createdOrder.cardSummary}
            </p>
            <div style={{ padding: 12, borderRadius: 12, background: '#F0FDF4', border: '1px solid #BBF7D0', fontSize: 12.5, color: '#065F46', marginBottom: 16 }}>
              Satıcıya anlık bildirim gönderildi. Sipariş durumunu (Hazırlanıyor → Kuryede → Teslim Edildi) canlı takip edebilirsiniz.
            </div>
            <button type="button" className="btn btn-brand" onClick={() => { onClose(); onGoOrders?.(); }}>
              Siparişimi Canlı Takip Et
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
