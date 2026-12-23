import React from 'react';
import { X, Printer, ShieldCheck, CheckCircle2 } from 'lucide-react';

const fmt = n => new Intl.NumberFormat('tr-TR').format(Math.round(Number(n) || 0));
const fmtDate = iso => {
  try { return new Date(iso).toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' }); }
  catch { return ''; }
};
const escapeHtml = (value) => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

export default function ContractModal({ escrow, onClose }) {
  if (!escrow) return null;

  const printContract = () => {
    const win = window.open('', '_blank', 'width=860,height=920,noopener,noreferrer');
    if (!win) return window.print();
    win.opener = null;
    const dimsStr = escrow.dimensions ? `${escrow.dimensions.w} × ${escrow.dimensions.d} × ${escrow.dimensions.h} cm` : 'Standart Röleve';
    const e = escapeHtml;
    const safeMilestones = Array.isArray(escrow.milestones) ? escrow.milestones : [];
    win.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"/>
      <title>Sözleşme ${e(escrow.contractNo)}</title>
      <style>
        body{font-family:'Segoe UI',Arial,sans-serif;color:#14161B;padding:36px;max-width:780px;margin:auto;line-height:1.55}
        .hdr{display:flex;justify-content:space-between;border-bottom:3px solid #F2542D;padding-bottom:14px;margin-bottom:20px}
        h1{font-size:20px;margin:0} h2{font-size:14px;margin:18px 0 6px;color:#C2410C;text-transform:uppercase}
        table{width:100%;border-collapse:collapse;margin:10px 0;font-size:13px}
        th,td{border:1px solid #d1d5db;padding:8px 10px;text-align:left} th{background:#f8fafc}
        .sigs{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:28px}
        .sig{border:1px solid #cbd5e1;border-radius:10px;padding:14px;background:#f8fafc}
      </style></head><body>
      <div class="hdr">
        <div><h1>LAZIM — DİJİTAL HİZMET VE TADİLAT SÖZLEŞMESİ</h1><small>Güvenli Havuz (Escrow) Garantili Uygulama Sözleşmesi</small></div>
        <div style="text-align:right"><b>No: ${e(escrow.contractNo)}</b><br/><small>Tarih: ${e(fmtDate(escrow.createdAt))}</small></div>
      </div>
      <h2>Madde 1 — Taraflar</h2>
      <table>
        <tr><th>İşveren (Hizmet Alan)</th><td>${e(escrow.customerName)} (${escrow.district ? e(escrow.district) + ', ' : ''}${e(escrow.city)})</td></tr>
        <tr><th>Yüklenici (Hizmet Veren)</th><td>${e(escrow.providerName)} — ${e(escrow.providerTrade)}</td></tr>
      </table>
      <h2>Madde 2 — Hizmet Konusu ve Teknik / Operasyon Föyü</h2>
      <table>
        ${Number(escrow.areaM2) > 0
          ? `<tr><th>Mahal / Oda Tipi</th><td>${e(escrow.roomType)}</td><th>Net Zemin / Duvar</th><td>${e(escrow.areaM2)} m² zemin · ${e(escrow.wallM2)} m² duvar</td></tr>
             <tr><th>CAD Röleve Ölçüsü</th><td>${e(dimsStr)}</td><th>Resmi RAL Boya Kodu</th><td><b>${e(escrow.ralCode || '—')}</b></td></tr>`
          : `<tr><th>Hizmet Kategorisi</th><td>${e(escrow.category || escrow.providerTrade)}</td><th>Varış / Süre</th><td>${e(escrow.etaLabel || (escrow.durationDays + ' gün'))}</td></tr>`
        }
        <tr><th>İş Kapsamı</th><td colspan="3">${e(escrow.scopeNote || 'Talep föyünde belirtilen garantili hizmet uygulaması.')}</td></tr>
      </table>
      <h2>Madde 3 — Sözleşme Bedeli ve Güvenli Havuz Ödeme Planı</h2>
      <p>Toplam Sözleşme Bedeli <b>${e(fmt(escrow.totalAmount))} ₺</b> olup, LAZIM Güvenli Havuz Hesabında bloke edilerek aşağıdaki 3 aşamalı müşteri onayıyla Yükleniciye aktarılır:</p>
      <table>
        <tr><th>Aşama</th><th>Açıklama</th><th>Oran</th><th>Tutar</th><th>Durum</th></tr>
        ${safeMilestones.map(m => `<tr><td>${e(m.step)}</td><td>${e(m.title)}</td><td>%${e(m.pct)}</td><td><b>${e(fmt(m.amount))} ₺</b></td><td>${m.status === 'released' ? 'Ödendi' : 'Havuz Güvencesinde'}</td></tr>`).join('')}
      </table>
      <h2>Madde 4 — Teslim Süresi ve İşçilik Garantisi</h2>
      <p>İşin toplam teslim süresi yer tesliminden itibaren <b>${e(escrow.durationDays)} takvim günü</b>dür. Yüklenici, uygulanan işçilik için teslim tarihinden itibaren <b>${e(escrow.warrantyYears)} yıl işçilik garantisi</b> taahhüt eder. Uyuşmazlık halinde LAZIM Teknik Hakem Heyeti kayıtlı CAD ve RAL teknik föyünü esas alır.</p>
      <div class="sigs">
        <div class="sig"><b>İŞVEREN (HİZMET ALAN)</b><br/>${e(escrow.customerName)}<br/><small style="color:#059669">✓ Dijital Olarak Onaylandı (${e(fmtDate(escrow.customerSignedAt))})</small></div>
        <div class="sig"><b>YÜKLENİCİ (HİZMET VEREN)</b><br/>${e(escrow.providerName)}<br/><small style="color:#059669">✓ Dijital Olarak Onaylandı (${e(fmtDate(escrow.providerSignedAt))})</small></div>
      </div>
      <script>setTimeout(()=>window.print(),250);</script></body></html>`);
    win.document.close();
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" style={{ width: 'min(720px, 100%)' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #F2542D', paddingBottom: 12, marginBottom: 14 }}>
          <div>
            <span className="badge ok"><ShieldCheck size={13} /> Güvenli Havuz Garantili Sözleşme</span>
            <h2 style={{ margin: '6px 0 2px', fontSize: 20 }}>Dijital Hizmet ve Tadilat Sözleşmesi</h2>
            <small style={{ fontFamily: 'var(--mono)', color: 'var(--ink-2)' }}>Sözleşme No: {escrow.contractNo} · Tarih: {fmtDate(escrow.createdAt)}</small>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13.5, lineHeight: 1.55 }}>
          <div className="grid-2">
            <div style={{ padding: 12, borderRadius: 12, background: '#FAF8F4', border: '1px solid var(--line)' }}>
              <small style={{ color: 'var(--ink-3)', fontWeight: 700 }}>İŞVEREN (HİZMET ALAN)</small>
              <div style={{ fontWeight: 700, marginTop: 2 }}>{escrow.customerName}</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{escrow.district ? `${escrow.district}, ` : ''}{escrow.city}</div>
            </div>
            <div style={{ padding: 12, borderRadius: 12, background: '#FAF8F4', border: '1px solid var(--line)' }}>
              <small style={{ color: 'var(--ink-3)', fontWeight: 700 }}>YÜKLENİCİ (HİZMET VEREN)</small>
              <div style={{ fontWeight: 700, marginTop: 2 }}>{escrow.providerName}</div>
              <div style={{ fontSize: 12.5, color: '#C2410C', fontWeight: 600 }}>{escrow.providerTrade}</div>
            </div>
          </div>

          <div style={{ padding: 12, borderRadius: 12, background: '#0F1623', color: '#E2E8F0', fontSize: 12.5 }}>
            <strong style={{ color: '#38BDF8', display: 'block', marginBottom: 4 }}>MADDE 1 — HİZMET &amp; TEKNİK FÖY TAAHHÜDÜ</strong>
            {Number(escrow.areaM2) > 0 ? (
              <>
                Mahal: <b>{escrow.roomType}</b> · Net Zemin: <b>{escrow.areaM2} m²</b> · Duvar: <b>{escrow.wallM2} m²</b>
                {escrow.dimensions ? ` · Ölçü: ${escrow.dimensions.w}×${escrow.dimensions.d}×${escrow.dimensions.h} cm` : ''}
                {escrow.ralCode ? <><br />Resmi Boya / Renk Kodu: <b style={{ color: '#FFB089' }}>{escrow.ralCode}</b></> : null}
              </>
            ) : (
              <>
                Kategori: <b>{escrow.category || escrow.providerTrade}</b> · Süre / Varış: <b style={{ color: '#34D399' }}>{escrow.etaLabel || `${escrow.durationDays} gün`}</b>
              </>
            )}
          </div>

          <div style={{ padding: 12, borderRadius: 12, background: '#FAF8F4', border: '1px solid var(--line)' }}>
            <strong>MADDE 2 — BEDEL VE 3 AŞAMALI GÜVENLİ HAVUZ (ESCROW) PLANI</strong>
            <div style={{ margin: '6px 0 8px', color: 'var(--ink-2)' }}>
              Toplam <b>{fmt(escrow.totalAmount)} ₺</b> hizmet bedeli LAZIM Güvenli Havuzunda korunur ve müşteri onayıyla serbest bırakılır:
            </div>
            {escrow.milestones.map(m => (
              <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderTop: '1px dashed var(--line)', fontSize: 12.5 }}>
                <span>Aşama {m.step}: {m.title} (%{m.pct})</span>
                <strong>{fmt(m.amount)} ₺</strong>
              </div>
            ))}
          </div>

          <div style={{ padding: 12, borderRadius: 12, background: '#FAF8F4', border: '1px solid var(--line)', fontSize: 12.5, color: 'var(--ink-2)' }}>
            <strong style={{ color: 'var(--ink)' }}>MADDE 3 — TESLİM SÜRESİ &amp; GARANTİ:</strong> İş <b>{escrow.durationDays} gün</b> içinde teslim edilir ve
            Yüklenici tarafından <b>{escrow.warrantyYears} Yıl İşçilik Garantisi</b> altındadır. Uyuşmazlıkta LAZIM Teknik Hakem Heyeti devreye girer.
          </div>

          <div className="grid-2">
            <div style={{ padding: 10, borderRadius: 11, background: '#ECFDF5', border: '1px solid #A7F3D0', fontSize: 12, color: '#065F46' }}>
              <CheckCircle2 size={14} style={{ verticalAlign: -2 }} /> <b>İşveren Dijital Onayı:</b> Aktif ({fmtDate(escrow.customerSignedAt)})
            </div>
            <div style={{ padding: 10, borderRadius: 11, background: '#ECFDF5', border: '1px solid #A7F3D0', fontSize: 12, color: '#065F46' }}>
              <CheckCircle2 size={14} style={{ verticalAlign: -2 }} /> <b>Yüklenici Dijital Onayı:</b> Aktif ({fmtDate(escrow.providerSignedAt)})
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
          <button type="button" className="btn" onClick={onClose}>Kapat</button>
          <button type="button" className="btn btn-brand" onClick={printContract}>
            <Printer size={15} /> Sözleşmeyi Yazdır / PDF İndir
          </button>
        </div>
      </div>
    </div>
  );
}
