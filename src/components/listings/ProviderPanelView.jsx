import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Send, CheckCircle2, Briefcase, Clock, MessageSquare, Hammer, FileText, Zap } from 'lucide-react';
import TechSheetCard from './TechSheetCard';
import EscrowPanel from '../escrow/EscrowPanel';
import { ILLER } from '../../data/catalogData';

const fmt = n => new Intl.NumberFormat('tr-TR').format(Math.round(Number(n) || 0));

// fixedTab verilirse (ayrı menü sekmesi) üstteki geçiş butonları gizlenir, sadece o bölüm görünür
export default function ProviderPanelView({ projects, allProposals = [], user, fixedTab, onQuickBid, onWithdrawBid, onCompleteProject, onRefresh, onNotify }) {
  const navigate = useNavigate();
  const [subTabState, setSubTab] = useState('open');
  const subTab = fixedTab || subTabState;
  const [cityFilter, setCityFilter] = useState('');
  const [bids, setBids] = useState({});
  const [sentIds, setSentIds] = useState({});

  const myProviderId = user?.id || 'demo-provider-1';
  const myCity = user?.city || 'İstanbul';
  const myProposals = allProposals.filter(pr => pr.provider_id === myProviderId);
  // İş Havuzu: başkalarının (ihtiyaç sahiplerinin) açık talepleri; kişinin kendi açtığı talep burada çıkmaz
  const openJobs = projects.filter(p => p.status === 'open' && p.customer_id !== myProviderId && (!cityFilter || p.city === cityFilter));
  // Aktif İşler: sadece bu ustanın teklifinin kabul edildiği işler
  const wonIds = new Set(myProposals.filter(pr => pr.status === 'accepted').map(pr => pr.project_id));
  const activeSites = projects.filter(p => (p.status === 'in_progress' || p.status === 'completed') && wonIds.has(p.id));

  const getBid = (project, existing) => bids[project.id] || {
    price: existing ? String(existing.price) : '',
    duration_days: existing ? String(existing.duration_days) : (project?.cad_data?.urgent ? '1' : '5'),
    eta_label: existing?.eta_label || (project?.cad_data?.urgent ? '⚡ 20 dk içinde adresteyim' : ''),
    note: existing?.note || '',
  };
  const setBidField = (project, existing, k, v) =>
    setBids(prev => ({ ...prev, [project.id]: { ...getBid(project, existing), [k]: v } }));

  const submitBid = async (e, project, existing) => {
    e.preventDefault();
    const b = getBid(project, existing);
    const ok = await onQuickBid(project.id, b);
    if (ok) {
      setSentIds(prev => ({ ...prev, [project.id]: true }));
    }
  };

  return (
    <div>
      {fixedTab === 'open' && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
          <button type="button" className={`btn btn-sm ${cityFilter === myCity ? 'btn-ok' : ''}`} onClick={() => setCityFilter(cityFilter === myCity ? '' : myCity)}>
            <MapPin size={13} /> Sadece {myCity}
          </button>
          <select className="select-ctrl" value={cityFilter} onChange={e => setCityFilter(e.target.value)}>
            <option value="">Tüm Şehirler (81 İl)</option>
            {ILLER.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      )}

      {!fixedTab && <div className="lz-dark-banner" style={{ marginBottom: 16, background: '#0F172A', color: '#fff', border: '1px solid rgba(16,185,129,.28)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <span className="badge ok" style={{ background: 'rgba(16,185,129,.2)', color: '#6EE7B7' }}>
              <Briefcase size={12} /> LAZIM PRO · HİZMET &amp; İŞ YÖNETİMİ
            </span>
            <h2 style={{ margin: '6px 0 2px', fontSize: 20 }}>Hizmet Veren, Usta &amp; Mimar Operasyon Ekranı</h2>
          </div>
          {subTab === 'open' && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" className={`btn btn-sm ${cityFilter === myCity ? 'btn-ok' : ''}`} onClick={() => setCityFilter(myCity)}>
                <MapPin size={13} /> Sadece {myCity}
              </button>
              <select className="select-ctrl" value={cityFilter} onChange={e => setCityFilter(e.target.value)}>
                <option value="">Tüm Şehirler (81 İl)</option>
                {ILLER.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`btn btn-sm ${subTab === 'open' ? 'btn-ok' : ''}`} onClick={() => setSubTab('open')}>
            <Briefcase size={14} /> Açık İş &amp; Çağrılar ({openJobs.length})
          </button>
          <button type="button" className={`btn btn-sm ${subTab === 'bids' ? 'btn-ok' : ''}`} onClick={() => setSubTab('bids')}>
            <FileText size={14} /> Verdiğim Teklifler ({myProposals.length})
          </button>
          <button type="button" className={`btn btn-sm ${subTab === 'sites' ? 'btn-ok' : ''}`} onClick={() => setSubTab('sites')}>
            <Hammer size={14} /> Aktif &amp; Biten İşler ({activeSites.length})
          </button>
        </div>
      </div>}

      {subTab === 'open' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          {openJobs.map(p => {
            const existingBid = myProposals.find(pr => pr.project_id === p.id);
            const b = getBid(p, existingBid);
            const targetUsta = p.cad_data?.target_usta;
            const isUrgent = Boolean(p.service_mode === 'urgent' || p.cad_data?.urgent || p.cad_data?.tech_sheet?.urgent);
            return (
              <div key={p.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12, borderColor: isUrgent ? '#FCA5A5' : 'var(--line)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {isUrgent && <span className="badge" style={{ background: '#FEE2E2', color: '#B91C1C' }}><Zap size={11} /> ACİL ÇAĞRI</span>}
                      <span className="badge brand">{p.category}</span>
                      {targetUsta && <span className="badge ok">Özel Talep: {targetUsta.name}</span>}
                    </div>
                    <h3 style={{ margin: '6px 0 3px', fontSize: 17 }}>{p.title}</h3>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                      <MapPin size={12} style={{ verticalAlign: -2 }} /> {p.district ? `${p.district}, ` : ''}{p.city} · {p.customer_name || 'Müşteri'}
                    </div>
                  </div>
                  {p.budget_max > 0 && (
                    <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <small style={{ color: 'var(--ink-3)', display: 'block', fontSize: 11 }}>Tahmini Bütçe</small>
                      <strong style={{ fontSize: 13.5 }}>{fmt(p.budget_min)} – {fmt(p.budget_max)} ₺</strong>
                    </div>
                  )}
                </div>

                {p.description && <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>{p.description}</p>}

                <TechSheetCard project={p} compact />

                {existingBid && (
                  <div style={{ padding: '8px 11px', borderRadius: 10, background: '#ECFDF5', border: '1px solid #A7F3D0', fontSize: 12.5, color: '#065F46', fontWeight: 600 }}>
                    Senin teklifin: {fmt(existingBid.price)} ₺ · {existingBid.eta_label || `${existingBid.duration_days} gün`} ({existingBid.status === 'accepted' ? 'Kabul Edildi' : 'Değerlendirmede'})
                  </div>
                )}

                <form onSubmit={e => submitBid(e, p, existingBid)} style={{ paddingTop: 10, borderTop: '1px solid var(--line)' }}>
                  <div className="grid-2" style={{ gap: 8 }}>
                    <div className="field" style={{ marginBottom: 8 }}>
                      <label>Fiyatın (₺)</label>
                      <input type="number" min="100" required placeholder={isUrgent ? 'Örn: 950' : 'Örn: 55000'} value={b.price} onChange={e => setBidField(p, existingBid, 'price', e.target.value)} />
                    </div>
                    {isUrgent ? (
                      <div className="field" style={{ marginBottom: 8 }}>
                        <label>Varış / Müdahale Süresi</label>
                        <select value={b.eta_label} onChange={e => setBidField(p, existingBid, 'eta_label', e.target.value)}>
                          <option value="⚡ 15–20 dk içinde adresteyim">⚡ 15–20 dk içinde</option>
                          <option value="⚡ 30 dk içinde adresteyim">⚡ 30 dk içinde</option>
                          <option value="1 saat içinde adresteyim">1 saat içinde</option>
                          <option value="Bugün aynı gün servis">Bugün aynı gün</option>
                        </select>
                      </div>
                    ) : (
                      <div className="field" style={{ marginBottom: 8 }}>
                        <label>Teslim Süresi (Gün)</label>
                        <input type="number" min="1" max="365" required value={b.duration_days} onChange={e => setBidField(p, existingBid, 'duration_days', e.target.value)} />
                      </div>
                    )}
                  </div>
                  <div className="field" style={{ marginBottom: 10 }}>
                    <input placeholder="Kısa not (servis/malzeme dahil, garanti, başlangıç saati...)" value={b.note} onChange={e => setBidField(p, existingBid, 'note', e.target.value)} />
                  </div>
                  <button type="submit" className={`btn btn-sm ${sentIds[p.id] || existingBid ? 'btn-ok' : 'btn-brand'}`} style={{ width: '100%' }}>
                    {existingBid ? <><CheckCircle2 size={14} /> Teklifi Güncelle (Tek Kayıt)</> : <><Send size={14} /> {isUrgent ? '⚡ Hızlı Servis Teklifi Gönder' : 'Tek Tıkla Teklif Gönder'}</>}
                  </button>
                </form>
              </div>
            );
          })}
          {!openJobs.length && (
            <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--ink-2)' }}>
              Bu filtrede açık ilan yok. Şehir filtresini “Tüm Şehirler” yaparak tüm talepleri görebilirsiniz.
            </div>
          )}
        </div>
      )}

      {subTab === 'bids' && (
        <div className="grid-2">
          {myProposals.map(pr => {
            const proj = projects.find(x => x.id === pr.project_id);
            return (
              <div key={pr.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className={`badge ${pr.status === 'accepted' ? 'ok' : pr.status === 'rejected' ? 'warn' : pr.status === 'withdrawn' ? 'dark' : 'brand'}`}>
                    {pr.status === 'accepted'
                      ? 'Kabul Edildi · Aktif İş'
                      : pr.status === 'rejected'
                        ? 'Başka Teklif Seçildi'
                        : pr.status === 'withdrawn'
                          ? 'Geri Çekildi'
                          : 'Değerlendiriliyor'}
                  </span>
                  <strong style={{ fontSize: 16, color: '#059669' }}>{fmt(pr.price)} ₺ · {pr.eta_label || `${pr.duration_days} gün`}</strong>
                </div>
                <h3 style={{ margin: 0, fontSize: 16.5 }}>{proj?.title || 'Hizmet Talebi'}</h3>
                <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                  {proj ? `${proj.district ? proj.district + ', ' : ''}${proj.city} · ${proj.customer_name || 'Müşteri'}` : ''}
                </div>
                {pr.note && <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-2)' }}>“{pr.note}”</p>}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={() => navigate(proj ? `/mesajlar?project=${encodeURIComponent(proj.id)}` : '/mesajlar')}>
                    <MessageSquare size={14} /> Müşteriye Yaz
                  </button>
                  {pr.status === 'pending' && onWithdrawBid && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ color: '#B91C1C', borderColor: '#FECACA' }}
                      onClick={() => onWithdrawBid(pr.id, pr.project_id)}
                    >
                      Geri Çek
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {!myProposals.length && (
            <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center' }}>
              Henüz gönderdiğiniz teklif bulunmuyor.{' '}
              <button type="button" className="btn btn-ok btn-sm" style={{ marginLeft: 6 }} onClick={() => navigate('/is-havuzu')}>İş Havuzuna Git</button>
            </div>
          )}
        </div>
      )}

      {subTab === 'sites' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          {activeSites.map(p => (
            <div key={p.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className={`badge ${p.status === 'completed' ? 'dark' : 'ok'}`}>
                  {p.status === 'completed' ? 'Teslim Edildi / Tamamlandı' : 'Aktif Hizmet · Uygulamada'}
                </span>
                <span style={{ fontSize: 12.5, color: 'var(--ink-2)' }}><Clock size={12} /> {p.city}</span>
              </div>
              <h3 style={{ margin: 0, fontSize: 17 }}>{p.title}</h3>
              <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: -6 }}>{p.customer_name || 'Müşteri'}</div>
              <TechSheetCard project={p} compact />
              <EscrowPanel
                project={p}
                proposals={allProposals.filter(x => x.project_id === p.id)}
                isProvider
                onUpdated={onRefresh}
                onNotify={onNotify}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                {/* İş, müşteri son ödeme dilimini onaylayınca otomatik tamamlanır (usta tek başına "bitti" diyemez) */}
                <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={() => navigate(`/mesajlar?project=${encodeURIComponent(p.id)}`)}>
                  <MessageSquare size={14} /> Müşteriye Yaz
                </button>
              </div>
            </div>
          ))}
          {!activeSites.length && (
            <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--ink-2)' }}>
              Henüz kazandığın bir iş yok. Müşteri teklifini kabul ettiğinde iş Güvenli Havuz hesabıyla birlikte burada yer alır.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
