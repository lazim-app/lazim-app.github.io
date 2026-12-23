import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, Users, Briefcase, Package, Clock, CheckCircle2, AlertTriangle, RefreshCw, Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchAdminOverview, approvePendingUserRole } from '../services/adminService';

const ROLE_LABELS = {
  provider: 'Hizmet Veren / Usta',
  seller: 'Ürün Satıcısı',
  architect: 'Mimar / İç Mimar',
  customer: 'Müşteri',
  admin: 'Yönetici',
};

export default function AdminPage() {
  const { user, userRoles } = useAuth();
  const isRealUser = Boolean(user && !user.isDemo && !String(user.id || '').startsWith('demo-'));
  const hasAdminRole = Boolean(
    user?.role === 'admin' ||
    (userRoles || []).some(r => r.role_code === 'admin' && r.status === 'active')
  );

  const [tab, setTab] = useState('overview');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchAdminOverview(user);
    setData(res);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (isRealUser && hasAdminRole) load();
    else setLoading(false);
  }, [isRealUser, hasAdminRole, load]);

  const handleApprove = async (row) => {
    setNotice(null);
    const key = `${row.user_id}:${row.role_code}`;
    setBusyKey(key);
    try {
      const res = await approvePendingUserRole(row.user_id, row.role_code, true);
      if (!res.ok) {
        setNotice({ type: 'err', text: res.error || 'Rol onaylanamadı.' });
      } else {
        setNotice({ type: 'ok', text: `${row.full_name} için ${ROLE_LABELS[row.role_code] || row.role_code} rolü onaylandı.` });
        await load();
      }
    } finally {
      setBusyKey('');
    }
  };

  // Giriş yapmamış veya admin rolü olmayan tüm kullanıcılar için kesin erişim reddi
  if (!isRealUser || !hasAdminRole) {
    return (
      <div className="card" style={{ maxWidth: 560, margin: '40px auto', textAlign: 'center', padding: 32 }}>
        <Lock size={34} color="#DC2626" style={{ marginBottom: 10 }} />
        <h2 style={{ margin: '0 0 8px' }}>Yönetici Yetkisi Gerekli</h2>
        <p style={{ margin: '0 0 18px', fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>
          Bu kontrol paneli yalnızca aktif <strong>admin</strong> rolüne sahip LAZIM yöneticilerine açıktır.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
          {!isRealUser && (
            <Link to="/giris" className="btn btn-brand btn-sm">Yönetici Girişi Yap</Link>
          )}
          <Link to="/" className={!isRealUser ? 'btn btn-ghost btn-sm' : 'btn btn-brand btn-sm'}>Ana Sayfaya Dön</Link>
        </div>
      </div>
    );
  }

  const stats = data?.stats || {
    usersCount: 0, projectsCount: 0, openProjectsCount: 0,
    proposalsCount: 0, pendingRolesCount: 0, ordersCount: 0, customProductsCount: 0,
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="badge dark" style={{ marginBottom: 6 }}><ShieldCheck size={12} /> LAZIM YÖNETİCİ KONTROL PANELİ</span>
          <h1 style={{ margin: '4px 0' }}>Platform Yönetimi</h1>
          <p>Kullanıcı rol onayları, hizmet talepleri ve market akışı normal kullanıcı menüsünden izole olarak burada yönetilir.</p>
        </div>
        <button type="button" className="btn btn-sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} /> Yenile
        </button>
      </div>

      {!isRealUser && (
        <div className="card" style={{ marginBottom: 16, background: '#FFF7ED', borderColor: '#FED7AA', color: '#9A3412', fontSize: 13 }}>
          <strong>Demo Yönetici Önizlemesi:</strong> Şu an yerel demo verileri gösteriliyor. Canlı rol onayları (`admin_approve_user_role`) için aktif <code>admin</code> hesabıyla giriş yapın.
        </div>
      )}

      {data?.error && (
        <div className="card" style={{ marginBottom: 16, background: '#FEF2F2', borderColor: '#FECACA', color: '#991B1B', fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}>
          <AlertTriangle size={16} /> {data.error}
        </div>
      )}

      {notice && (
        <div
          className="card"
          role="status"
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            background: notice.type === 'ok' ? '#ECFDF5' : '#FEF2F2',
            borderColor: notice.type === 'ok' ? '#A7F3D0' : '#FECACA',
            color: notice.type === 'ok' ? '#065F46' : '#991B1B',
            fontSize: 13.5,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          {notice.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="grid-4" style={{ marginBottom: 18 }}>
        <div className="card" style={{ borderLeft: '4px solid #3B82F6' }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', justifyContent: 'space-between' }}>
            <span>Kayıtlı Profiller</span><Users size={15} color="#3B82F6" />
          </div>
          <strong style={{ fontSize: 26, display: 'block', marginTop: 4 }}>{stats.usersCount}</strong>
        </div>
        <div className="card" style={{ borderLeft: '4px solid #F59E0B' }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', justifyContent: 'space-between' }}>
            <span>Bekleyen Rol Onayı</span><Clock size={15} color="#F59E0B" />
          </div>
          <strong style={{ fontSize: 26, display: 'block', marginTop: 4 }}>{stats.pendingRolesCount}</strong>
        </div>
        <div className="card" style={{ borderLeft: '4px solid #10B981' }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', justifyContent: 'space-between' }}>
            <span>Hizmet Talepleri</span><Briefcase size={15} color="#10B981" />
          </div>
          <strong style={{ fontSize: 26, display: 'block', marginTop: 4 }}>{stats.projectsCount}</strong>
          <small style={{ color: 'var(--ink-3)' }}>{stats.openProjectsCount} açık talep</small>
        </div>
        <div className="card" style={{ borderLeft: '4px solid #8B5CF6' }}>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', justifyContent: 'space-between' }}>
            <span>Market Siparişleri</span><Package size={15} color="#8B5CF6" />
          </div>
          <strong style={{ fontSize: 26, display: 'block', marginTop: 4 }}>{stats.ordersCount}</strong>
          <small style={{ color: 'var(--ink-3)' }}>{stats.customProductsCount} özel ürün</small>
        </div>
      </div>

      <div className="seg-tabs" role="tablist">
        <button type="button" className={tab === 'overview' ? 'on' : ''} onClick={() => setTab('overview')}>
          Usta &amp; Satıcı Onayları <small>{stats.pendingRolesCount}</small>
        </button>
        <button type="button" className={tab === 'projects' ? 'on' : ''} onClick={() => setTab('projects')}>
          Hizmet Talepleri <small>{(data?.recentProjects || []).length}</small>
        </button>
        <button type="button" className={tab === 'orders' ? 'on' : ''} onClick={() => setTab('orders')}>
          Market Siparişleri <small>{(data?.recentOrders || []).length}</small>
        </button>
      </div>

      {tab === 'overview' && (
        <div className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16.5 }}>Onay Bekleyen Profesyonel Rol Başvuruları</h3>
          {!(data?.pendingRoles || []).length ? (
            <div style={{ padding: 18, textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5 }}>
              Şu an onay bekleyen profesyonel rol başvurusu bulunmuyor.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.pendingRoles.map(r => {
                const key = `${r.user_id}:${r.role_code}`;
                return (
                  <div key={key} style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <strong style={{ fontSize: 14.5 }}>{r.full_name}</strong>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                        Başvurulan Rol: <strong>{ROLE_LABELS[r.role_code] || r.role_code}</strong> {r.city ? `· ${r.city}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ok btn-sm"
                      disabled={busyKey === key || !isRealUser}
                      onClick={() => handleApprove(r)}
                    >
                      <CheckCircle2 size={14} /> {busyKey === key ? 'Onaylanıyor…' : 'Onayla & Aktifleştir'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'projects' && (
        <div className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16.5 }}>Son Hizmet Talepleri</h3>
          {!(data?.recentProjects || []).length ? (
            <div style={{ padding: 18, textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5 }}>Kayıtlı proje bulunmuyor.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.recentProjects.map(p => (
                <div key={p.id} style={{ padding: '10px 12px', borderRadius: 11, border: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <strong style={{ fontSize: 14 }}>{p.title}</strong>
                    <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{p.category} · {p.city} · Mod: {p.service_mode || 'cad'}</div>
                  </div>
                  <span className={`badge ${p.status === 'open' ? 'brand' : p.status === 'completed' ? 'ok' : ''}`}>{p.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div className="card">
          <h3 style={{ margin: '0 0 12px', fontSize: 16.5 }}>Son Market Siparişleri</h3>
          {!(data?.recentOrders || []).length ? (
            <div style={{ padding: 18, textAlign: 'center', color: 'var(--ink-3)', fontSize: 13.5 }}>Henüz sipariş kaydı yok.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.recentOrders.map(o => (
                <div key={o.id} style={{ padding: '10px 12px', borderRadius: 11, border: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <strong style={{ fontSize: 14 }}>{o.orderNo || o.id}</strong>
                    <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{o.customerName || 'Müşteri'} · {(o.items || []).length} ürün</div>
                  </div>
                  <strong style={{ color: '#059669' }}>{Number(o.total || 0).toLocaleString('tr-TR')} ₺</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
