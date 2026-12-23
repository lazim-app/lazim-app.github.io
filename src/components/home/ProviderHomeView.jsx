import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, TrendingUp, CheckCircle2, MapPin, ArrowRight, ShieldCheck, Zap } from 'lucide-react';
import TechSheetCard from '../listings/TechSheetCard';
import { computeProviderEscrowTotals } from '../../services/escrowService';
import { readOnDutyMap, setProviderOnDuty } from '../../data/serviceCategories';

const fmt = n => new Intl.NumberFormat('tr-TR').format(Math.round(Number(n) || 0));

export default function ProviderHomeView({ user, projects, proposals }) {
  const providerId = user?.id || 'demo-provider-1';
  const myCity = user?.city || 'İstanbul';
  const [onDuty, setOnDuty] = useState(() => !!readOnDutyMap()[providerId]);

  useEffect(() => {
    const syncDuty = () => setOnDuty(!!readOnDutyMap()[providerId]);
    syncDuty();
    window.addEventListener('lazim-cloud-sync', syncDuty);
    return () => window.removeEventListener('lazim-cloud-sync', syncDuty);
  }, [providerId]);

  const toggleDuty = () => {
    const next = !onDuty;
    setOnDuty(next);
    setProviderOnDuty(providerId, next);
  };

  // İş Havuzu / Aktif İşler sayfalarıyla aynı sayım: kendi talebin havuzda sayılmaz, aktif iş = teklifinin kabul edildiği iş
  const myProposals = (proposals || []).filter(pr => pr.provider_id === providerId);
  const wonIds = new Set(myProposals.filter(pr => pr.status === 'accepted').map(pr => pr.project_id));
  const openAll = projects.filter(p => p.status === 'open' && p.customer_id !== providerId);
  const openInCity = openAll.filter(p => p.city === myCity);
  const activeJobs = projects.filter(p => p.status === 'in_progress' && wonIds.has(p.id));
  const { inPool, released } = computeProviderEscrowTotals(projects);

  return (
    <div>
      <section
        style={{
          background: 'linear-gradient(135deg, #090D16 0%, #102422 55%, #0F172A 100%)',
          color: '#fff', borderRadius: 24, padding: '28px 28px', marginBottom: 20,
          border: '1px solid rgba(16,185,129,.28)', boxShadow: '0 24px 50px -20px rgba(6,78,59,.45)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ maxWidth: 640 }}>
            <span className="badge ok" style={{ background: 'rgba(16,185,129,.2)', color: '#6EE7B7', border: '1px solid rgba(16,185,129,.35)' }}>
              LAZIM PRO · HİZMET VEREN, ESNAF &amp; MİMAR PANELİ
            </span>
            <h1 style={{ fontSize: 30, margin: '10px 0 8px', letterSpacing: '-.02em' }}>
              Hoş geldin, {user?.full_name || 'Hizmet Veren'}
            </h1>
            <p style={{ margin: '0 0 18px', color: 'rgba(255,255,255,.74)', fontSize: 14.5, lineHeight: 1.55 }}>
              {myCity} bölgesinde detay föyü hazır <strong>{openInCity.length || openAll.length} açık hizmet talebi ve acil çağrı</strong> seni bekliyor.
              Nöbetçi modunu açarak acil aramalarda vitrinin en üstünde görünebilirsin.
            </p>
            <Link to="/is-havuzu" className="btn btn-ok">
              <Briefcase size={16} /> İş Havuzuna Git ({openAll.length} açık talep)
            </Link>
          </div>

          <div style={{ background: 'rgba(255,255,255,.05)', border: `1px solid ${onDuty ? '#10B981' : 'rgba(255,255,255,.12)'}`, borderRadius: 16, padding: '14px 18px', minWidth: 235 }}>
            <small style={{ color: '#94A3B8', fontFamily: 'var(--mono)', fontSize: 10.5 }}>AKTİF UZMANLIK &amp; NÖBET DURUMU</small>
            <strong style={{ display: 'block', fontSize: 15.5, marginTop: 4, color: '#6EE7B7' }}>{user?.trade || 'İç Mimar & Tadilat'}</strong>
            <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,.7)', marginTop: 3, marginBottom: 10 }}>
              <MapPin size={12} style={{ verticalAlign: -2 }} /> {myCity} · {onDuty ? '⚡ 7/24 Nöbetçi Aktif' : 'Standart Çalışma'}
            </div>
            <button
              type="button"
              onClick={toggleDuty}
              className={`btn btn-sm ${onDuty ? 'btn-ok' : ''}`}
              style={{ width: '100%', background: onDuty ? '#10B981' : 'rgba(255,255,255,.1)', color: onDuty ? '#052E16' : '#fff', borderColor: 'transparent', fontWeight: 800 }}
            >
              <Zap size={14} /> {onDuty ? 'Nöbetçiyim · Acil Çağrı Açık' : '7/24 Nöbetçi Modunu Aç'}
            </button>
          </div>
        </div>
      </section>

      <div className="grid-4" style={{ marginBottom: 22 }}>
        <Link to="/is-havuzu" className="card" style={{ borderLeft: '4px solid #10B981' }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', justifyContent: 'space-between' }}>
            <span>Bölgemdeki Yeni Talepler</span><Briefcase size={15} color="#10B981" />
          </div>
          <strong style={{ fontSize: 28, display: 'block', marginTop: 6 }}>{openInCity.length || openAll.length}</strong>
          <small style={{ color: '#059669', fontWeight: 600 }}>Föyü hazır ilanlar</small>
        </Link>
        <Link to="/verdigim-teklifler" className="card" style={{ borderLeft: '4px solid #3B82F6' }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', justifyContent: 'space-between' }}>
            <span>Verdiğim Teklifler</span><TrendingUp size={15} color="#3B82F6" />
          </div>
          <strong style={{ fontSize: 28, display: 'block', marginTop: 6 }}>{myProposals.length}</strong>
          <small style={{ color: 'var(--ink-3)' }}>Müşteri onayında</small>
        </Link>
        <Link to="/aktif-isler" className="card" style={{ borderLeft: '4px solid #F59E0B' }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', justifyContent: 'space-between' }}>
            <span>Aktif İşlerim</span><CheckCircle2 size={15} color="#F59E0B" />
          </div>
          <strong style={{ fontSize: 28, display: 'block', marginTop: 6 }}>{activeJobs.length}</strong>
          <small style={{ color: '#B45309', fontWeight: 600 }}>Devam eden hizmet</small>
        </Link>
        <Link to="/aktif-isler" className="card" style={{ borderLeft: '4px solid #8B5CF6' }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', justifyContent: 'space-between' }}>
            <span>Güvenli Havuz &amp; Kazanç</span><ShieldCheck size={15} color="#10B981" />
          </div>
          <strong style={{ fontSize: 22, display: 'block', marginTop: 6, color: '#059669' }}>{fmt(released)} ₺</strong>
          <small style={{ color: 'var(--ink-3)' }}>Havuzda bloke: {fmt(inPool)} ₺</small>
        </Link>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 20 }}>Hemen Teklif Bekleyen Hizmet Talepleri</h2>
        <Link to="/is-havuzu" className="btn btn-sm">Tüm İş Havuzu <ArrowRight size={14} /></Link>
      </div>

      <div className="grid-2">
        {openAll.slice(0, 4).map(p => (
          <div key={p.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div>
                <span className="badge ok">{p.city}{p.district ? ` / ${p.district}` : ''}</span>
                <h3 style={{ margin: '6px 0 2px', fontSize: 16.5 }}>{p.title}</h3>
              </div>
              {p.budget_max > 0 && (
                <strong style={{ color: '#059669', fontSize: 14.5, whiteSpace: 'nowrap' }}>
                  {fmt(p.budget_min)} – {fmt(p.budget_max)} ₺
                </strong>
              )}
            </div>
            <TechSheetCard project={p} compact />
            <Link to="/is-havuzu" className="btn btn-ok btn-sm" style={{ width: '100%' }}>
              Detayı İncele &amp; Tek Tıkla Teklif Ver <ArrowRight size={14} />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
