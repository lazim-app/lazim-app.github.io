import React, { useState } from 'react';
import { ShieldCheck, Lock, CheckCircle2, FileText, CreditCard, AlertTriangle, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  getOrInitEscrow, fundEscrowPool, requestMilestoneRelease,
  approveAndReleaseMilestone, raiseEscrowArbitration,
} from '../../services/escrowService';
import ContractModal from './ContractModal';

const fmt = n => new Intl.NumberFormat('tr-TR').format(Math.round(Number(n) || 0));

export default function EscrowPanel({ project, proposals = [], isProvider = false, onUpdated, onNotify }) {
  const { user } = useAuth();
  const [showContract, setShowContract] = useState(false);
  const [busy, setBusy] = useState(false);

  const escrow = getOrInitEscrow(project, proposals);
  if (!escrow) return null;

  const releasedTotal = escrow.milestones
    .filter(m => m.status === 'released')
    .reduce((s, m) => s + (Number(m.amount) || 0), 0);
  const remainingPool = Math.max(0, escrow.totalAmount - releasedTotal);
  const currentId = escrow.milestones.find(m => m.status !== 'released')?.id;
  const progressPct = Math.min(100, Math.round((releasedTotal / Math.max(1, escrow.totalAmount)) * 100));

  const handleFund = async () => {
    setBusy(true);
    try {
      const res = await fundEscrowPool(project, proposals, '3D Secure Korumalı Kart', user);
      if (res?.error || !res?.data) {
        onNotify?.(res?.error || 'Güvenli Havuz blokesi gerçekleştirilemedi.');
        return;
      }
      onNotify?.('Tutar LAZIM Güvenli Havuz Hesabına bloke edildi! 1. aşama aktif.');
      await onUpdated?.();
    } finally {
      setBusy(false);
    }
  };

  const handleRequest = async (ms) => {
    setBusy(true);
    try {
      const res = await requestMilestoneRelease(project, proposals, ms.id, user);
      if (res?.error || !res?.data) {
        onNotify?.(res?.error || 'Ödeme onayı talebi gönderilemedi.');
        return;
      }
      onNotify?.(`"${ms.title}" için müşteriye ödeme onayı talebi gönderildi.`);
      await onUpdated?.();
    } finally {
      setBusy(false);
    }
  };

  const handleRelease = async (ms) => {
    setBusy(true);
    try {
      const res = await approveAndReleaseMilestone(project, proposals, ms.id, user);
      if (res?.error || !res?.data) {
        onNotify?.(res?.error || 'Ödeme serbest bırakılamadı.');
        return;
      }
      onNotify?.(`${fmt(ms.amount)} ₺ tutarındaki "${ms.title}" ödemesi ustaya aktarıldı!`);
      await onUpdated?.();
    } finally {
      setBusy(false);
    }
  };

  const handleDispute = async () => {
    setBusy(true);
    try {
      const res = await raiseEscrowArbitration(project, proposals, 'Teknik föy uygunluk kontrolü talep edildi.', user);
      if (res?.error || !res?.data) {
        onNotify?.(res?.error || 'Hakem incelemesi talebi gönderilemedi.');
        return;
      }
      onNotify?.('LAZIM Teknik Hakem koruması başlatıldı; havuz bakiyesi donduruldu.');
      await onUpdated?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ border: '1.5px solid #10B981', background: 'linear-gradient(180deg, #F0FDF4 0%, #FFFFFF 42%)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <div>
          <span className="badge ok" style={{ background: '#DCFCE7', color: '#065F46' }}>
            <ShieldCheck size={13} /> LAZIM GÜVENLİ HAVUZ (ESCROW) KORUMASI
          </span>
          <h3 style={{ margin: '6px 0 2px', fontSize: 17.5 }}>
            Aşamalı Ödeme &amp; Dijital Sözleşme ({escrow.contractNo})
          </h3>
          <small style={{ color: 'var(--ink-2)' }}>
            Para doğrudan ustaya gitmez; iş aşama aşama onaylandıkça serbest bırakılır.
          </small>
        </div>

        <button type="button" className="btn btn-sm" onClick={() => setShowContract(true)}>
          <FileText size={14} /> Dijital Sözleşme (PDF)
        </button>
      </div>

      <div className="escrow-stats">
        <div style={{ padding: '10px 12px', borderRadius: 12, background: '#0F172A', color: '#fff' }}>
          <small style={{ color: '#94A3B8', fontSize: 11 }}>Sözleşme Toplamı</small>
          <strong style={{ display: 'block', fontSize: 16.5, marginTop: 2 }}>{fmt(escrow.totalAmount)} ₺</strong>
        </div>
        <div style={{ padding: '10px 12px', borderRadius: 12, background: '#ECFDF5', border: '1px solid #A7F3D0' }}>
          <small style={{ color: '#065F46', fontSize: 11 }}>Havuzda Güvencede</small>
          <strong style={{ display: 'block', fontSize: 16.5, color: '#059669', marginTop: 2 }}>
            {escrow.poolStatus === 'awaiting_deposit' ? '0 ₺ (Yatırılacak)' : `${fmt(remainingPool)} ₺`}
          </strong>
        </div>
        <div style={{ padding: '10px 12px', borderRadius: 12, background: '#FAF8F4', border: '1px solid var(--line)' }}>
          <small style={{ color: 'var(--ink-2)', fontSize: 11 }}>Ustaya Aktarılan</small>
          <strong style={{ display: 'block', fontSize: 16.5, color: '#C2410C', marginTop: 2 }}>{fmt(releasedTotal)} ₺</strong>
        </div>
      </div>

      <div style={{ height: 7, borderRadius: 99, background: '#E2E8F0', overflow: 'hidden', marginBottom: 14 }}>
        <div style={{ width: `${progressPct}%`, height: '100%', background: 'linear-gradient(90deg, #10B981, #059669)', transition: 'width .35s' }} />
      </div>

      {escrow.poolStatus === 'awaiting_deposit' && (
        <div style={{ padding: 13, borderRadius: 13, background: '#FFFBEB', border: '1px solid #FDE68A', marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 13, color: '#92400E' }}>
            <Lock size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
            {isProvider
              ? 'Müşterinin sözleşme tutarını LAZIM Güvenli Havuz Hesabına bloke etmesi bekleniyor.'
              : `İşi başlatmak için ${fmt(escrow.totalAmount)} ₺ tutarı LAZIM Güvenli Havuzuna bloke edin (onayınız olmadan ustaya aktarılmaz).`}
          </div>
          {!isProvider && (
            <button type="button" className="btn btn-brand btn-sm" disabled={busy} onClick={handleFund}>
              <CreditCard size={14} /> Güvenli Havuz’a Yatır ({fmt(escrow.totalAmount)} ₺)
            </button>
          )}
        </div>
      )}

      {escrow.poolStatus === 'disputed' && (
        <div style={{ padding: 11, borderRadius: 11, background: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: 12.5, fontWeight: 600, marginBottom: 12 }}>
          <AlertTriangle size={14} style={{ verticalAlign: -2, marginRight: 5 }} />
          Teknik Hakem İncelemesinde: Havuz bakiyesi donduruldu. ({escrow.disputeNote})
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {escrow.milestones.map(m => {
          const isReleased = m.status === 'released';
          const isRequested = m.status === 'requested';
          // aşamalar sırayla: sadece ödenmemiş ilk aşamada işlem yapılabilir (önce "Kesin Teslim" ödenemez)
          const isCurrent = m.id === currentId;
          const canact = escrow.poolStatus === 'funded' && isCurrent;
          return (
            <div
              key={m.id}
              style={{
                padding: '10px 12px', borderRadius: 12, border: '1px solid var(--line)',
                background: isReleased ? '#F0FDF4' : isRequested ? '#FFF7ED' : '#fff',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                  Aşama {m.step} (%{m.pct}): {m.title}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                  Dilim Tutarı: <strong>{fmt(m.amount)} ₺</strong> ·{' '}
                  {isReleased ? '✓ Ustaya Aktarıldı' : isRequested ? '⏳ Usta Onay İstedi' : escrow.poolStatus === 'awaiting_deposit' ? 'Havuz Blokesi Bekleniyor' : isCurrent ? 'Havuzda Bloke · Sıradaki' : 'Havuzda Bloke · Önceki aşamadan sonra'}
                </div>
              </div>

              <div>
                {isReleased ? (
                  <span className="badge ok"><CheckCircle2 size={12} /> Ödendi</span>
                ) : isProvider ? (
                  canact && (m.status === 'ready' || m.status === 'locked') ? (
                    <button type="button" className="btn btn-dark btn-sm" disabled={busy} onClick={() => handleRequest(m)}>
                      <ArrowUpRight size={13} /> Tamamladım · Ödeme İste
                    </button>
                  ) : isRequested ? (
                    <span className="badge warn">Müşteri Onayı Bekleniyor</span>
                  ) : null
                ) : (
                  canact && (
                    <button type="button" className={`btn btn-sm ${isRequested ? 'btn-brand' : 'btn-ok'}`} disabled={busy} onClick={() => handleRelease(m)}>
                      <CheckCircle2 size={13} /> {isRequested ? 'Onayla & Ustaya Aktar' : 'Ödemeyi Serbest Bırak'}
                    </button>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>

      {escrow.poolStatus === 'funded' && (
        <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--ink-3)' }}>
          <span>2 Yıl İşçilik Garantisi · CAD &amp; RAL Föy Güvencesi</span>
          <button type="button" onClick={handleDispute} disabled={busy} style={{ border: 'none', background: 'none', color: '#B91C1C', fontWeight: 600, cursor: 'pointer', fontSize: 12 }}>
            Sorun Bildir / Hakem İste
          </button>
        </div>
      )}

      {showContract && <ContractModal escrow={escrow} onClose={() => setShowContract(false)} />}
    </div>
  );
}
