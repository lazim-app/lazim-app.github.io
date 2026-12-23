import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Upload, Compass, ArrowRight, ArrowLeft, CheckCircle2, ShieldCheck, Zap } from 'lucide-react';
import TechSheetCard from './TechSheetCard';
import { ILLER } from '../../data/catalogData';
import { SERVICE_VERTICALS, getVerticalForCategory } from '../../data/serviceCategories';

const TIMELINES = ['⚡ Acil (15–30 dk içinde)', 'Bugün İçinde', 'Bu Hafta', '2 Hafta İçinde', 'Esnek / Planlama'];
const QUICK_RAL = [
  { label: 'RAL 9010 · Saf Beyaz', hex: '#F1ECE1' },
  { label: 'RAL 9001 · Krem Beyaz', hex: '#EFE9DC' },
  { label: 'RAL 7035 · Açık Gri', hex: '#CBD0CC' },
  { label: 'RAL 1013 · İnci Beyazı', hex: '#EAE0C8' },
  { label: 'RAL 7016 · Antrasit Gri', hex: '#383E42' },
  { label: 'RAL 6021 · Soluk Yeşil', hex: '#8A9977' },
];

function compressImage(file, maxW = 820) {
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

export default function CustomerWizardModal({ initialForm = {}, initialTechSheet, targetUsta, onPublish, onClose }) {
  const navigate = useNavigate();
  const startVertical = initialForm.vertical
    ? (SERVICE_VERTICALS.find(v => v.id === initialForm.vertical) || SERVICE_VERTICALS[0])
    : getVerticalForCategory(initialForm.category || '');

  const [verticalId, setVerticalId] = useState(startVertical.id);
  const activeVertical = SERVICE_VERTICALS.find(v => v.id === verticalId) || SERVICE_VERTICALS[0];
  const isCad = activeVertical.mode === 'cad';

  const [step, setStep] = useState(initialTechSheet?.previewImage ? 2 : 1);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({
    title: initialForm.title || '',
    description: initialForm.description || '',
    category: initialForm.category || activeVertical.categories[0],
    city: initialForm.city || 'İstanbul',
    district: initialForm.district || '',
    room_type: initialForm.room_type || initialTechSheet?.room || 'Salon',
    area_m2: initialForm.area_m2 || initialTechSheet?.netM2 || 28,
    budget_min: initialForm.budget_min ?? activeVertical.defaultBudget[0],
    budget_max: initialForm.budget_max ?? activeVertical.defaultBudget[1],
    ral_code: initialForm.ral_code || initialTechSheet?.ralPrimary || QUICK_RAL[0].label,
    timeline: initialForm.urgent ? TIMELINES[0] : (initialForm.timeline || (activeVertical.mode === 'urgent' ? TIMELINES[0] : TIMELINES[2])),
    urgency: initialForm.urgent || activeVertical.mode === 'urgent' ? '⚡ Çok Acil (15–30 dk içinde gelsin)' : 'Planlı Randevu',
    property_size: '2+1 Daire',
    access_info: 'Asansör Var',
    service_format: 'Adreste / Yüz Yüze',
  });

  const [techSheet, setTechSheet] = useState(initialTechSheet || {
    serviceMode: activeVertical.mode,
    room: form.room_type,
    netM2: Number(form.area_m2) || 28,
    wallM2: +(Number(form.area_m2 || 28) * 2.4).toFixed(1),
    ralColors: [{ role: 'Duvar Boyası', label: form.ral_code, hex: '#F1ECE1' }],
    previewImage: null,
  });

  const switchVertical = (v) => {
    setVerticalId(v.id);
    const nextCat = v.categories[0];
    const nextTimeline = v.mode === 'urgent' ? TIMELINES[0] : TIMELINES[2];
    setForm(f => ({
      ...f,
      category: nextCat,
      budget_min: v.defaultBudget[0],
      budget_max: v.defaultBudget[1],
      timeline: nextTimeline,
      urgency: v.mode === 'urgent' ? '⚡ Çok Acil (15–30 dk içinde gelsin)' : 'Planlı Randevu',
    }));
    setTechSheet(ts => ({ ...ts, serviceMode: v.mode }));
  };

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImage(file);
    if (dataUrl) setTechSheet(prev => ({ ...prev, previewImage: dataUrl, photoDataUrl: dataUrl }));
  };

  const selectRal = (ral) => {
    setForm(f => ({ ...f, ral_code: ral.label }));
    setTechSheet(ts => ({
      ...ts,
      ralPrimary: ral.label,
      ralColors: [{ role: 'Duvar Boyası', label: ral.label, hex: ral.hex }, ...(ts.ralColors || []).filter(c => c.role !== 'Duvar Boyası')],
    }));
  };

  const syncArea = (val) => {
    const n = Math.max(2, Number(val) || 20);
    setForm(f => ({ ...f, area_m2: n }));
    setTechSheet(ts => ({ ...ts, netM2: n, wallM2: +(n * 2.4).toFixed(1) }));
  };

  const buildSheetSnapshot = () => {
    if (isCad) {
      return {
        ...techSheet,
        serviceMode: 'cad',
        room: form.room_type,
        netM2: Number(form.area_m2) || 28,
        timeline: form.timeline,
      };
    }
    const specs = [];
    if (activeVertical.mode === 'urgent') {
      specs.push({ label: 'Aciliyet', value: form.urgency });
      specs.push({ label: 'Hizmet Dalı', value: form.category });
    } else if (activeVertical.mode === 'home_service') {
      specs.push({ label: 'Mekân Tipi', value: form.property_size });
      specs.push({ label: 'Kat / Erişim', value: form.access_info });
    } else {
      specs.push({ label: 'Hizmet Şekli', value: form.service_format });
      specs.push({ label: 'Kategori', value: form.category });
    }
    return {
      ...techSheet,
      serviceMode: activeVertical.mode,
      verticalLabel: activeVertical.label,
      urgent: activeVertical.mode === 'urgent' && form.urgency.includes('Acil'),
      specs,
      timeline: form.timeline,
      ralColors: [],
    };
  };

  const buildAutoTitle = () => {
    if (form.title.trim()) return form.title.trim();
    if (isCad) return `${form.area_m2} m² ${form.room_type} ${form.category}`;
    if (activeVertical.mode === 'urgent') return `${form.urgency.includes('Acil') ? '⚡ ACİL · ' : ''}${form.category}`;
    if (activeVertical.mode === 'home_service') return `${form.property_size} ${form.category}`;
    return `${form.category} (${form.service_format})`;
  };

  const goStep3 = () => {
    if (!form.district.trim()) {
      setErr('Lütfen hizmet verenlerin doğru fiyat ve süre verebilmesi için ilçe / mahalle bilgisini girin.');
      return;
    }
    let bMin = Math.max(0, Number(form.budget_min) || 0);
    let bMax = Math.max(0, Number(form.budget_max) || 0);
    if (bMax > 0 && bMin > bMax) [bMin, bMax] = [bMax, bMin];
    setForm(f => ({ ...f, budget_min: bMin, budget_max: bMax }));
    setErr('');
    setStep(3);
  };

  const handleFinish = async (e) => {
    e.preventDefault();
    if (!form.district.trim()) {
      setStep(2);
      setErr('Lütfen ilçe bilgisini girin.');
      return;
    }
    let bMin = Math.max(0, Number(form.budget_min) || 0);
    let bMax = Math.max(0, Number(form.budget_max) || 0);
    if (bMax > 0 && bMin > bMax) [bMin, bMax] = [bMax, bMin];
    const finalTitle = buildAutoTitle();
    const finalSheet = buildSheetSnapshot();

    await onPublish({
      ...form,
      room_type: isCad ? form.room_type : (activeVertical.mode === 'home_service' ? form.property_size : activeVertical.shortLabel),
      area_m2: isCad ? Number(form.area_m2) : 0,
      ral_code: isCad ? form.ral_code : '',
      budget_min: bMin,
      budget_max: bMax,
      title: finalTitle,
      cad_data: {
        tech_sheet: finalSheet,
        service_mode: activeVertical.mode,
        urgent: !!finalSheet.urgent,
        timeline: form.timeline,
        target_usta: targetUsta || null,
        cadPlan: isCad ? (techSheet?.cadPlan || null) : null,
      },
      studio_3d_data: isCad ? (techSheet?.studio || null) : null,
    });
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ width: 'min(700px, 100%)' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <span className="badge brand">Akıllı Hizmet &amp; Teklif Motoru</span>
            <h2 style={{ margin: '6px 0 0', fontSize: 20.5 }}>
              {step === 1 ? 'Adım 1: Ne Lazım? Hizmet & Detay Seç' : step === 2 ? 'Adım 2: Konum, Zamanlama & Bütçe' : 'Adım 3: Talep Föyünü Onayla & Yayınla'}
            </h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        {targetUsta && (
          <div style={{ marginBottom: 12, padding: '9px 12px', borderRadius: 11, background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#065F46', fontSize: 12.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={15} /> Seçilen Hizmet Veren: <strong>{targetUsta.name}</strong> ({targetUsta.trade} · {targetUsta.city})
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 14 }}>
          {['1. Hizmet & Detay', '2. Konum & Bütçe', '3. Yayınla & Çağır'].map((lbl, idx) => (
            <button
              key={lbl}
              type="button"
              onClick={() => (idx + 1 === 3 ? goStep3() : setStep(idx + 1))}
              style={{
                padding: '8px 10px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700,
                background: step === idx + 1 ? 'var(--grad)' : step > idx + 1 ? '#DCFCE7' : '#F1ECE3',
                color: step === idx + 1 ? '#fff' : step > idx + 1 ? '#166534' : 'var(--ink-2)',
              }}
            >
              {lbl}
            </button>
          ))}
        </div>

        {err && (
          <div style={{ marginBottom: 12, padding: '9px 12px', borderRadius: 10, background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: 12.5, fontWeight: 600 }}>
            {err}
          </div>
        )}

        <form onSubmit={handleFinish}>
          {step === 1 && (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginBottom: 14 }}>
                {SERVICE_VERTICALS.map(v => {
                  const on = v.id === verticalId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => switchVertical(v)}
                      style={{
                        textAlign: 'left', padding: '10px 12px', borderRadius: 13, cursor: 'pointer',
                        border: on ? `2px solid ${v.accent}` : '1px solid var(--line)',
                        background: on ? '#FFF7F3' : '#FAF8F4',
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: 13.5, color: 'var(--ink)' }}>{v.emoji} {v.label}</div>
                      <small style={{ fontSize: 11, color: 'var(--ink-2)' }}>{v.badge}</small>
                    </button>
                  );
                })}
              </div>

              <div className="field">
                <label>Hizmet Kategorisi</label>
                <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                  {activeVertical.categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              {isCad && (
                <>
                  <div className="grid-2" style={{ marginBottom: 12 }}>
                    <button type="button" className="btn btn-dark" onClick={() => { onClose(); navigate('/studyo'); }}>
                      <Compass size={16} /> 3B / CAD Stüdyoda Çiz
                    </button>
                    <label className="btn" style={{ cursor: 'pointer' }}>
                      <Upload size={16} /> Oda Fotoğrafı Yükle
                      <input type="file" accept="image/*" hidden onChange={handlePhoto} />
                    </label>
                  </div>

                  <div className="grid-2">
                    <div className="field">
                      <label>Oda Tipi</label>
                      <select value={form.room_type} onChange={e => { setForm({ ...form, room_type: e.target.value }); setTechSheet(ts => ({ ...ts, room: e.target.value })); }}>
                        {['Salon', 'Mutfak', 'Banyo', 'Yatak Odası', 'Çocuk Odası', 'Balkon', 'Tüm Daire / İş Yeri'].map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label>Toplam Alan (m²)</label>
                      <input type="number" min="2" max="2000" value={form.area_m2} onChange={e => syncArea(e.target.value)} />
                    </div>
                  </div>

                  <div className="field">
                    <label>RAL Renk Kodu Seç (İsteğe Bağlı)</label>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                      {QUICK_RAL.map(r => (
                        <button key={r.label} type="button" onClick={() => selectRal(r)} className="btn btn-sm" style={{ borderColor: form.ral_code === r.label ? '#F2542D' : 'var(--line)' }}>
                          <i style={{ width: 12, height: 12, borderRadius: '50%', background: r.hex, border: '1px solid #cbd5e1', display: 'inline-block' }} />
                          {r.label.split(' · ')[0]}
                        </button>
                      ))}
                    </div>
                    <input value={form.ral_code} onChange={e => selectRal({ label: e.target.value, hex: '#EFECE6' })} placeholder="Örn: RAL 9010 · Saf Beyaz" />
                  </div>
                </>
              )}

              {activeVertical.mode === 'urgent' && (
                <>
                  <div className="field">
                    <label><Zap size={13} color="#DC2626" style={{ verticalAlign: -2 }} /> Aciliyet Durumu</label>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {['⚡ Çok Acil (15–30 dk içinde gelsin)', 'Bugün İçinde Gelsin', 'Randevulu Servis'].map(u => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setForm(f => ({ ...f, urgency: u, timeline: u.includes('Acil') ? TIMELINES[0] : TIMELINES[1] }))}
                          className={`btn btn-sm ${form.urgency === u ? 'btn-brand' : ''}`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="field">
                    <label>Arıza / Durum Açıklaması</label>
                    <input
                      placeholder="Örn: Çelik kapı çekili kaldı / Kombi sıcak su vermiyor / Su saati yanında kaçak var..."
                      value={form.description}
                      onChange={e => setForm({ ...form, description: e.target.value })}
                    />
                  </div>
                  <label className="btn btn-sm" style={{ cursor: 'pointer', marginBottom: 12 }}>
                    <Upload size={15} /> Kapı / Arıza Fotoğrafı Ekle (Opsiyonel)
                    <input type="file" accept="image/*" hidden onChange={handlePhoto} />
                  </label>
                </>
              )}

              {activeVertical.mode === 'home_service' && (
                <>
                  <div className="grid-2">
                    <div className="field">
                      <label>Konut / İş Yeri Büyüklüğü</label>
                      <select value={form.property_size} onChange={e => setForm({ ...form, property_size: e.target.value })}>
                        {['1+0 / 1+1 Daire', '2+1 Daire', '3+1 Daire', '4+1 / Villa', 'Ofis / Mağaza', 'Parça Eşya / Tek Ürün'].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label>Kat &amp; Asansör Bilgisı</label>
                      <select value={form.access_info} onChange={e => setForm({ ...form, access_info: e.target.value })}>
                        {['Asansör Var', 'Bina Asansörü Yok', 'Giriş / Bahçe Katı', 'Dış Cephe Asansörü Gerekli'].map(a => <option key={a} value={a}>{a}</option>)}
                      </select>
                    </div>
                  </div>
                  <label className="btn btn-sm" style={{ cursor: 'pointer', marginBottom: 12 }}>
                    <Upload size={15} /> Eşya / Mekân Fotoğrafı Ekle (Opsiyonel)
                    <input type="file" accept="image/*" hidden onChange={handlePhoto} />
                  </label>
                </>
              )}

              {activeVertical.mode === 'service' && (
                <div className="grid-2">
                  <div className="field">
                    <label>Hizmet Şekli</label>
                    <select value={form.service_format} onChange={e => setForm({ ...form, service_format: e.target.value })}>
                      {['Adreste / Yüz Yüze', 'Online / Uzaktan', 'Etkinlik Mekanında', 'Hizmet Verenin Ofisinde'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label>Görsel / Örnek Dosya (Opsiyonel)</label>
                    <label className="btn btn-sm" style={{ cursor: 'pointer', width: '100%' }}>
                      <Upload size={14} /> Fotoğraf Yükle
                      <input type="file" accept="image/*" hidden onChange={handlePhoto} />
                    </label>
                  </div>
                </div>
              )}

              <TechSheetCard techSheet={buildSheetSnapshot()} compact />

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
                <button type="button" className="btn btn-brand" onClick={() => { setErr(''); setStep(2); }}>Devam Et <ArrowRight size={15} /></button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="grid-2">
                <div className="field">
                  <label>Şehir (81 İl)</label>
                  <select value={form.city} onChange={e => setForm({ ...form, city: e.target.value })}>
                    {ILLER.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>İlçe / Mahalle *</label>
                  <input placeholder="Örn: Kadıköy / Moda" value={form.district} onChange={e => { setErr(''); setForm({ ...form, district: e.target.value }); }} />
                </div>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Ne Zaman Lazım?</label>
                  <select value={form.timeline} onChange={e => setForm({ ...form, timeline: e.target.value })}>
                    {TIMELINES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Talep Başlığı</label>
                  <input placeholder={buildAutoTitle()} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
                </div>
              </div>
              <div className="grid-2">
                <div className="field"><label>Tahmini Min Bütçe (₺)</label><input type="number" min="0" value={form.budget_min} onChange={e => setForm({ ...form, budget_min: e.target.value })} /></div>
                <div className="field"><label>Tahmini Max Bütçe (₺)</label><input type="number" min="0" value={form.budget_max} onChange={e => setForm({ ...form, budget_max: e.target.value })} /></div>
              </div>
              <div className="field">
                <label>Hizmet Verene Not / Adres Tarifi</label>
                <textarea rows={2} placeholder="İşin kapsamı, marka/model veya dikkat edilecek noktalar..." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
                <button type="button" className="btn" onClick={() => setStep(1)}><ArrowLeft size={15} /> Geri</button>
                <button type="button" className="btn btn-brand" onClick={goStep3}>Önizle &amp; Yayınla <ArrowRight size={15} /></button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <TechSheetCard techSheet={buildSheetSnapshot()} />
              <div style={{ marginTop: 12, padding: 12, borderRadius: 12, background: '#FAF8F4', border: '1px solid var(--line)', fontSize: 13 }}>
                <strong>{buildAutoTitle()}</strong>
                <div style={{ color: 'var(--ink-2)', marginTop: 4 }}>
                  {form.district ? `${form.district}, ` : ''}{form.city} · {form.timeline} · Bütçe: {Number(form.budget_min).toLocaleString('tr-TR')} – {Number(form.budget_max).toLocaleString('tr-TR')} ₺
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
                <button type="button" className="btn" onClick={() => setStep(2)}><ArrowLeft size={15} /> Düzenle</button>
                <button type="submit" className="btn btn-brand">
                  <CheckCircle2 size={16} /> {activeVertical.mode === 'urgent' ? '⚡ Acil Çağrıyı Yayınla & Teklif Al' : 'İlanı Yayınla & Teklifleri Karşılaştır'}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
