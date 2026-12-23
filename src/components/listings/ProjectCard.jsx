import React from 'react';
import { ChevronRight, Zap } from 'lucide-react';

const fmt = n => new Intl.NumberFormat('tr-TR').format(Math.round(Number(n) || 0));

// Taleplerim listesindeki kart: başlık, yer, ve tek bakışta durum (kaç teklif geldi / kim seçildi)
export default function ProjectCard({ project: p, active, onSelect, offerCount = 0, chosenName }) {
  const isUrgent = !!(p.cad_data?.urgent || p.cad_data?.tech_sheet?.urgent);

  let status;
  if (p.status === 'completed') status = <span className="req-ok">Tamamlandı{chosenName ? ` · ${chosenName}` : ''}</span>;
  else if (p.status === 'cancelled') status = <span className="req-wait">İptal edildi</span>;
  else if (p.status === 'in_progress') status = <span className="req-ok">Usta seçildi{chosenName ? `: ${chosenName}` : ''}</span>;
  else if (offerCount > 0) status = <span className="req-offers">{offerCount} teklif geldi <ChevronRight size={15} /></span>;
  else status = <span className="req-wait">Teklif bekleniyor</span>;

  return (
    <div className={`card req-card ${active ? 'on' : ''}`} onClick={() => onSelect(p)} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') onSelect(p); }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <h3>{p.title}</h3>
        {isUrgent && <span className="badge" style={{ background: '#FEE2E2', color: '#B91C1C', flex: 'none' }}><Zap size={11} /> Acil</span>}
      </div>
      <div className="req-meta">{p.category} · {p.district ? `${p.district}, ` : ''}{p.city}</div>
      <div className="req-foot">
        {status}
        {p.budget_max > 0 && <span style={{ color: 'var(--ink-3)', fontSize: 12.5, whiteSpace: 'nowrap' }}>{fmt(p.budget_min)} – {fmt(p.budget_max)} ₺</span>}
      </div>
    </div>
  );
}
