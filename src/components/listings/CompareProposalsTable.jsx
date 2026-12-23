import React from 'react';
import { ShieldCheck, Clock, CheckCircle2, MessageSquare } from 'lucide-react';

const fmt = n => new Intl.NumberFormat('tr-TR').format(Math.round(Number(n) || 0));

// Talebe gelen teklifler: her teklif bir kart (ad, meslek, fiyat, süre, not, Kabul Et / Reddet / Mesaj)
export default function CompareProposalsTable({ project, proposals, onAccept, onReject, onMessage }) {
  if (!proposals.length) {
    return (
      <div className="card" style={{ textAlign: 'center', color: 'var(--ink-2)', fontSize: 13.5, padding: '28px 18px' }}>
        Henüz teklif gelmedi. Ustalar teklif gönderince burada göreceksin.
      </div>
    );
  }

  const minPrice = Math.min(...proposals.map(p => Number(p.price) || Infinity));
  const minDays = Math.min(...proposals.map(p => Number(p.duration_days) || Infinity));
  const hasArea = Number(project?.area_m2) > 0 && (project?.service_mode || project?.cad_data?.service_mode || 'cad') === 'cad';
  const area = Math.max(1, Number(project?.area_m2) || 1);
  const sorted = [...proposals].sort((a, b) => (b.status === 'accepted') - (a.status === 'accepted') || Number(a.price) - Number(b.price));

  return (
    <div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {sorted.map(pr => {
          const isCheapest = Number(pr.price) === minPrice && proposals.length > 1;
          const isFastest = Number(pr.duration_days) === minDays && proposals.length > 1;
          const accepted = pr.status === 'accepted';
          return (
            <div key={pr.id} className="card" style={{ border: `1px solid ${accepted ? '#86EFAC' : 'var(--line)'}`, background: accepted ? '#F0FDF4' : '#fff', padding: '14px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                    {pr.provider_name || 'Hizmet Veren'}
                    {pr.provider_verified && <ShieldCheck size={14} color="#10B981" style={{ marginLeft: 4, verticalAlign: -2 }} />}
                  </div>
                  {pr.provider_trade && <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>{pr.provider_trade}</div>}
                </div>
                <div style={{ textAlign: 'right', flex: 'none' }}>
                  <strong style={{ color: '#C2410C', fontSize: 18, display: 'block' }}>{fmt(pr.price)} ₺</strong>
                  {hasArea && <small style={{ color: 'var(--ink-3)', fontFamily: 'var(--mono)' }}>{fmt(Number(pr.price) / area)} ₺/m²</small>}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', margin: '10px 0 0', fontSize: 12.5, color: 'var(--ink-2)' }}>
                <span><Clock size={12} style={{ verticalAlign: -2 }} /> {pr.eta_label || `${pr.duration_days} günde biter`}</span>
                {isCheapest && <span className="badge ok" style={{ fontSize: 10 }}>En Ekonomik</span>}
                {isFastest && <span className="badge brand" style={{ fontSize: 10 }}>En Hızlı</span>}
              </div>
              {pr.note && <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>“{pr.note}”</p>}

              <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                {onMessage && (
                  <button type="button" className="btn btn-sm" onClick={onMessage}><MessageSquare size={14} /> Mesaj</button>
                )}
                {accepted ? (
                  <span className="badge ok" style={{ alignSelf: 'center' }}><CheckCircle2 size={12} /> Seçtiğin usta</span>
                ) : project.status === 'open' && pr.status === 'pending' ? (
                  <>
                    {onReject && (
                      <button type="button" className="btn btn-sm" style={{ color: '#B91C1C', borderColor: '#FECACA' }} onClick={() => onReject(pr.id)}>
                        Reddet
                      </button>
                    )}
                    <button type="button" className="btn btn-brand btn-sm" onClick={() => onAccept(pr.id)}>Kabul Et</button>
                  </>
                ) : (
                  <span className="badge" style={{ alignSelf: 'center' }}>
                    {pr.status === 'rejected' ? 'Reddedildi' : pr.status === 'withdrawn' ? 'Geri Çekildi' : 'Bekliyor'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
