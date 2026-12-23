import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ShoppingBag } from 'lucide-react';
import { readMarketState, markAllNotificationsRead } from '../services/marketService';

export default function NotificationBell({ role = 'customer', compact = false }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState([]);

  const refresh = () => {
    const all = readMarketState().notifications || [];
    const next = all.filter(n => n.targetRole === 'all' || n.targetRole === role);
    setList(prev => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  };

  // Zamanlayıcı yok: market verisi değişince (yerel veya buluttan) gelen olayla güncellenir
  useEffect(() => {
    refresh();
    window.addEventListener('lazim-cloud-sync', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('lazim-cloud-sync', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [role]);

  const unread = list.filter(n => !n.read).length;

  const handleToggle = () => {
    setOpen(v => !v);
  };

  const handleMarkRead = () => {
    markAllNotificationsRead();
    refresh();
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={handleToggle}
        className={compact ? 'badge' : 'btn btn-sm'}
        style={{
          position: 'relative',
          zIndex: 82,
          cursor: 'pointer',
          ...(compact ? { background: 'rgba(255,255,255,.14)', color: '#fff', border: 'none', padding: '5px 8px' } : {}),
        }}
        title="Bildirimler"
      >
        <Bell size={compact ? 14 : 15} />
        {!compact && <span>Bildirim</span>}
        {unread > 0 && (
          <span style={{
            background: '#EF4444', color: '#fff', borderRadius: 99,
            padding: '1px 6px', fontSize: 10.5, fontWeight: 800, marginLeft: compact ? 2 : 0,
          }}>
            {unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 75 }} />
          <div
            style={{
              position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 'min(340px, 88vw)',
              background: '#17161E', color: '#F5F2EB', border: '1px solid rgba(213,176,129,.34)', borderRadius: 16,
              boxShadow: 'var(--shadow-lg)', zIndex: 80, overflow: 'hidden',
            }}
          >
            <div style={{ padding: '11px 14px', borderBottom: '1px solid rgba(213,176,129,.22)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(213,176,129,.1)' }}>
              <strong style={{ fontSize: 13.5 }}>Bildirimler ({list.length})</strong>
              {unread > 0 && (
                <button type="button" onClick={handleMarkRead} style={{ border: 'none', background: 'none', color: '#059669', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <CheckCheck size={13} /> Tümünü Oku
                </button>
              )}
            </div>

            <div style={{ maxHeight: 310, overflowY: 'auto' }}>
              {!list.length ? (
                <div style={{ padding: 20, textAlign: 'center', fontSize: 12.5, color: 'var(--ink-3)' }}>
                  Henüz bildirim yok. Sipariş verdiğinizde veya durum değiştiğinde burada anlık görünür.
                </div>
              ) : (
                list.slice(0, 12).map(n => (
                  <div
                    key={n.id}
                    onClick={() => { setOpen(false); handleMarkRead(); navigate(role === 'provider' ? '/gelen-siparisler' : '/siparislerim'); }}
                    style={{
                      padding: '10px 14px', borderBottom: '1px solid var(--line)', cursor: 'pointer',
                      background: n.read ? '#fff' : '#FFF7ED',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <ShoppingBag size={12} color="#F2542D" /> {n.title}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 3, lineHeight: 1.4 }}>{n.body}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
