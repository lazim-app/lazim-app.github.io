import React from 'react';
import { Ruler, Palette, Layers, Calendar, Image as ImageIcon, Zap } from 'lucide-react';

export default function TechSheetCard({ project, techSheet, compact = false }) {
  const ts = techSheet || project?.cad_data?.tech_sheet || project?.cad_data || null;
  if (!ts) return null;

  const serviceMode = ts.serviceMode || project?.cad_data?.service_mode || 'cad';
  const isCad = serviceMode === 'cad' && (Number(ts.netM2 || project?.area_m2 || 0) > 0 || ts.w);
  const isUrgent = !!(ts.urgent || project?.cad_data?.urgent);

  const img = ts.previewImage || ts.cadImage || ts.render3dImage || ts.photoDataUrl || null;
  const dims = ts.dimensions || (ts.w && ts.d ? { w: ts.w, d: ts.d, h: ts.h || 280 } : null);
  const netM2 = ts.netM2 || project?.area_m2 || 0;
  const wallM2 = ts.wallM2 || (netM2 ? +(netM2 * 2.4).toFixed(1) : 0);
  const ralList = isCad
    ? (Array.isArray(ts.ralColors) && ts.ralColors.length
        ? ts.ralColors
        : (project?.ral_code ? [{ role: 'Duvar', label: project.ral_code, hex: '#EFECE6' }] : []))
    : [];
  const timeline = ts.timeline || project?.cad_data?.timeline || '';
  const specs = Array.isArray(ts.specs) ? ts.specs : [];

  return (
    <div style={{ background: '#0F1623', color: '#E2E8F0', borderRadius: 16, padding: compact ? 12 : 16, border: isUrgent ? '1.5px solid #EF4444' : '1px solid #1E293B' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <span style={{ fontFamily: 'var(--mono)', fontSize: 10.5, letterSpacing: '.14em', textTransform: 'uppercase', color: isUrgent ? '#FCA5A5' : '#38BDF8', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {isUrgent ? <Zap size={13} color="#EF4444" /> : <Layers size={13} />}
          {isCad ? 'OTOMATİK MİMARİ TEKNİK FÖY' : isUrgent ? 'ACİL SERVİS & MÜDAHALE FÖYÜ' : 'HİZMET & OPERASYON FÖYÜ'}
        </span>
        {timeline && (
          <span style={{ fontSize: 11.5, color: '#FCD34D', display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600 }}>
            <Calendar size={12} /> {timeline}
          </span>
        )}
      </div>

      {img ? (
        <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid #334155', marginBottom: 12, background: '#070A10' }}>
          <img src={img} alt="Talep görseli" style={{ width: '100%', maxHeight: compact ? 155 : 230, objectFit: 'cover', display: 'block' }} />
        </div>
      ) : isCad ? (
        <div style={{ borderRadius: 12, border: '1px dashed #334155', padding: 12, textAlign: 'center', color: '#94A3B8', fontSize: 12, marginBottom: 10 }}>
          <ImageIcon size={15} style={{ verticalAlign: -3, marginRight: 6 }} /> Çizim veya oda fotoğrafı eklenmedi
        </div>
      ) : null}

      {isCad ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginBottom: 10 }}>
            <div style={{ background: '#162033', padding: '8px 10px', borderRadius: 10 }}>
              <div style={{ fontSize: 10.5, color: '#94A3B8' }}>Net Zemin</div>
              <strong style={{ fontSize: 14, color: '#2FD6B0' }}>{netM2} m²</strong>
            </div>
            <div style={{ background: '#162033', padding: '8px 10px', borderRadius: 10 }}>
              <div style={{ fontSize: 10.5, color: '#94A3B8' }}>Duvar Alanı</div>
              <strong style={{ fontSize: 14, color: '#F8FAFC' }}>{wallM2} m²</strong>
            </div>
            <div style={{ background: '#162033', padding: '8px 10px', borderRadius: 10 }}>
              <div style={{ fontSize: 10.5, color: '#94A3B8' }}>Ölçüler (cm)</div>
              <strong style={{ fontSize: 12.5, color: '#F8FAFC', fontFamily: 'var(--mono)' }}>
                {dims ? `${dims.w}×${dims.d}×${dims.h}` : 'Ölçü girilmedi'}
              </strong>
            </div>
          </div>

          {ts.openings && (
            <div style={{ fontSize: 12, color: '#CBD5E1', marginBottom: 10, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <span><Ruler size={12} style={{ verticalAlign: -2 }} /> Çevre: {ts.perimM || '—'} m</span>
              <span>Kapı: {ts.openings.doors}</span>
              <span>Pencere: {ts.openings.windows}</span>
              {ts.openings.partitions > 0 && <span>İç Bölme: {ts.openings.partitions}</span>}
            </div>
          )}

          {ralList.length > 0 && (
            <div>
              <div style={{ fontSize: 10.5, color: '#94A3B8', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                <Palette size={12} color="#FF7A45" /> SEÇİLEN RAL RENK KODLARI
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {ralList.map((r, i) => (
                  <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 9px', borderRadius: 99, background: '#1E293B', border: '1px solid #334155', fontSize: 11.5, fontWeight: 600 }}>
                    <i style={{ width: 12, height: 12, borderRadius: '50%', background: r.hex || '#fff', border: '1px solid rgba(255,255,255,.35)', display: 'inline-block' }} />
                    <span>{r.role ? `${r.role}: ` : ''}{r.label}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          {(specs.length ? specs : [
            { label: 'Hizmet Kategorisi', value: project?.category || ts.verticalLabel || 'Genel Hizmet' },
            { label: 'Zamanlama', value: timeline || 'Hızlı Servis' },
          ]).map((sp, i) => (
            <div key={i} style={{ background: '#162033', padding: '8px 10px', borderRadius: 10 }}>
              <div style={{ fontSize: 10.5, color: '#94A3B8' }}>{sp.label}</div>
              <strong style={{ fontSize: 13, color: isUrgent && i === 0 ? '#FCA5A5' : '#2FD6B0' }}>{sp.value}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
