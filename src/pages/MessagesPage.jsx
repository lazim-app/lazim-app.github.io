import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Send, ShieldCheck, ArrowLeft, CheckCheck, AlertTriangle } from 'lucide-react';
import { USTALAR, avColor, initials } from '../data/catalogData';
import { useAuth } from '../context/AuthContext';
import { scheduleCloudPush } from '../lib/cloudSync';
import { listProjects } from '../services/projectsService';
import { listProposals } from '../services/proposalsService';
import { listMessages, sendMessage, markMessageRead } from '../services/messagesService';

const THREADS_KEY = 'lazim_chat_threads_v1';

const INITIAL_THREADS = {
  u1: [
    { id: 'seed-1', senderRole: 'customer', senderName: 'Müşteri', text: 'Merhaba Ramazan Usta, 28 m² salon için RAL 9010 boya teklifi alabilir miyim?', time: '10:15', at: 1 },
    { id: 'seed-2', senderRole: 'provider', senderName: 'Ramazan Kılıç', text: 'Merhaba! Tavan ve eşya koruma dahil 19.500 ₺, 3 günde tertemiz teslim ederim.', time: '10:24', at: 2 },
  ],
  u6: [
    { id: 'seed-3', senderRole: 'customer', senderName: 'Müşteri', text: 'Ayşe Hanım merhaba, CAD rölevesini çizdiğim salon-mutfak için 3B yerleşim desteği veriyor musunuz?', time: 'Dün', at: 1 },
    { id: 'seed-4', senderRole: 'provider', senderName: 'Ayşe Korkmaz', text: 'Merhaba! Evet, CAD teknik föyünüz üzerinden malzeme listesi ve 3B uygulama projesi hazırlıyoruz.', time: 'Dün', at: 2 },
  ],
  u9: [
    { id: 'seed-5', senderRole: 'customer', senderName: 'Müşteri', text: '14 m² mutfak için mat lake dolap ve kuvars tezgâh düşünüyorum.', time: '2 gün önce', at: 1 },
    { id: 'seed-6', senderRole: 'provider', senderName: 'Gökhan Demir', text: 'Merhaba, keşif için hangi gün uygunsunuz? Ölçüleri netleştirip aynı gün fiyat çıkaralım.', time: '2 gün önce', at: 2 },
  ],
};

const CUSTOMER_QUICK = [
  'Ücretsiz keşif için ne zaman uygunsunuz?',
  'CAD teknik föyümü ve RAL kodunu gönderdim.',
  'Malzeme dahil anahtar teslim fiyat mı?',
  'Bu hafta başlangıç yapabilir miyiz?',
];

const PROVIDER_QUICK = [
  'Teknik föyünüzü inceledim, yarın keşfe gelebilirim.',
  'Belirttiğiniz RAL kodu ve malzeme fiyata dahildir.',
  'Teklifimi ilanınıza ilettim, onayınızla başlayabiliriz.',
  'İş sonu temizlik ve 2 yıl işçilik garantisi veriyoruz.',
];

function readThreads() {
  try {
    const raw = localStorage.getItem(THREADS_KEY);
    if (!raw) {
      localStorage.setItem(THREADS_KEY, JSON.stringify(INITIAL_THREADS));
      return INITIAL_THREADS;
    }
    return { ...INITIAL_THREADS, ...JSON.parse(raw) };
  } catch {
    return INITIAL_THREADS;
  }
}

function fmtTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function MessagesPage() {
  const { user } = useAuth();
  const isPro = user?.role === 'provider' || user?.role === 'architect' || user?.role === 'seller';
  const isRealUser = Boolean(user && !user.isDemo && !String(user.id || '').startsWith('demo-'));
  const myRole = isPro ? 'provider' : 'customer';
  const [params] = useSearchParams();

  // Demo state
  const [threads, setThreads] = useState(readThreads);
  const [activeId, setActiveId] = useState(params.get('usta') || 'u1');

  // Gerçek Supabase proje sohbeti state
  const [realRooms, setRealRooms] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState(params.get('project') || '');
  const [realMsgs, setRealMsgs] = useState([]);
  const [realError, setRealError] = useState('');
  const [sending, setSending] = useState(false);

  const [mobileOpen, setMobileOpen] = useState(Boolean(params.get('usta') || params.get('project')));
  const [text, setText] = useState('');
  const bodyRef = useRef(null);

  // Gerçek kullanıcı için katılımcı olduğu projeleri yükle
  const loadRealRooms = useCallback(async () => {
    if (!isRealUser) return;
    setRealError('');
    const [pRes, prRes] = await Promise.all([listProjects({ user }), listProposals(null, { user })]);
    const projs = pRes.data || [];
    const props = prRes.data || [];
    const rooms = [];
    for (const p of projs) {
      const pProps = props.filter(x => x.project_id === p.id);
      const isOwner = p.customer_id === user.id;
      const myBid = pProps.find(x => x.provider_id === user.id);
      if (!isOwner && !myBid) continue;

      const accepted = pProps.find(x => x.status === 'accepted') || pProps[0];
      const counterpartId = isOwner ? (accepted?.provider_id || '') : p.customer_id;
      const counterpartName = isOwner
        ? (accepted?.provider_name || 'Teklif Veren Bekleniyor')
        : (p.customer_name || 'Müşteri');
      rooms.push({
        projectId: p.id,
        title: p.title,
        city: p.city,
        district: p.district,
        status: p.status,
        counterpartId,
        counterpartName,
      });
    }
    setRealRooms(rooms);
    const paramProj = params.get('project');
    setActiveProjectId(prev => {
      if (paramProj && rooms.some(r => r.projectId === paramProj)) return paramProj;
      if (prev && rooms.some(r => r.projectId === prev)) return prev;
      return rooms[0]?.projectId || '';
    });
  }, [isRealUser, user, params]);

  const loadRealMessages = useCallback(async (projectId) => {
    if (!isRealUser || !projectId) {
      setRealMsgs([]);
      return;
    }
    const res = await listMessages(projectId, user);
    if (res.error) {
      setRealError(res.error);
      setRealMsgs([]);
      return;
    }
    const list = res.data || [];
    setRealMsgs(list);
    // Karşı taraftan gelen okunmamış mesajları read_at ile işaretle
    const unreadIncoming = list.filter(m => m.receiver_id === user.id && !m.read_at);
    if (unreadIncoming.length > 0) {
      await Promise.all(unreadIncoming.map(m => markMessageRead(m.id, user)));
      setRealMsgs(prev => prev.map(m => (
        m.receiver_id === user.id && !m.read_at ? { ...m, read_at: new Date().toISOString() } : m
      )));
    }
  }, [isRealUser, user]);

  useEffect(() => {
    if (isRealUser) loadRealRooms();
  }, [isRealUser, loadRealRooms]);

  useEffect(() => {
    if (isRealUser && activeProjectId) loadRealMessages(activeProjectId);
  }, [isRealUser, activeProjectId, loadRealMessages]);

  useEffect(() => {
    const target = params.get('usta');
    if (target) {
      setActiveId(target);
      setMobileOpen(true);
      setThreads(prev => (prev[target] ? prev : { ...prev, [target]: [] }));
    }
    const proj = params.get('project');
    if (proj) {
      setActiveProjectId(proj);
      setMobileOpen(true);
    }
  }, [params]);

  useEffect(() => {
    if (isRealUser) return;
    const onSync = () => setThreads(readThreads());
    window.addEventListener('lazim-cloud-sync', onSync);
    return () => window.removeEventListener('lazim-cloud-sync', onSync);
  }, [isRealUser]);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [activeId, threads, activeProjectId, realMsgs, mobileOpen]);

  const saveThreads = (next) => {
    setThreads(next);
    try {
      localStorage.setItem(THREADS_KEY, JSON.stringify(next));
      scheduleCloudPush(120);
    } catch {}
  };

  const quickList = isPro ? PROVIDER_QUICK : CUSTOMER_QUICK;

  // --- GERÇEK SUPABASE MESAJLAŞMA GÖRÜNÜMÜ ---
  if (isRealUser) {
    const activeRoom = realRooms.find(r => r.projectId === activeProjectId) || realRooms[0] || null;

    const sendReal = async (msgText) => {
      const clean = String(msgText ?? text).trim();
      if (!clean || !activeRoom || sending) return;
      if (!activeRoom.counterpartId) {
        setRealError('Bu proje için mesaj gönderilecek karşı taraf henüz belirlenmedi (en az bir teklif gerekir).');
        return;
      }
      setSending(true);
      setRealError('');
      try {
        const res = await sendMessage({
          project_id: activeRoom.projectId,
          receiver_id: activeRoom.counterpartId,
          body: clean,
        }, user);
        if (res?.error || !res?.data) {
          setRealError(res?.error || 'Mesaj gönderilemedi.');
          return;
        }
        setText('');
        await loadRealMessages(activeRoom.projectId);
      } finally {
        setSending(false);
      }
    };

    return (
      <div>
        <div className="page-head">
          <div>
            <h1>{isPro ? 'Müşteri & Şantiye Mesajları' : 'Proje Mesajlarım'}</h1>
            <p>Gerçek Supabase oturumunuzdaki katılımcı olduğunuz proje sohbetleri (RLS korumalı).</p>
          </div>
        </div>

        {realError && (
          <div className="card" style={{ marginBottom: 12, padding: '10px 14px', background: '#FEF2F2', borderColor: '#FECACA', color: '#991B1B', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={15} /> {realError}
          </div>
        )}

        {!realRooms.length ? (
          <div className="card" style={{ textAlign: 'center', padding: '36px 20px' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: 17 }}>Henüz proje sohbetiniz yok</h3>
            <p style={{ margin: '0 0 14px', color: 'var(--ink-2)', fontSize: 13.5 }}>
              Bir talep oluşturduğunuzda veya bir ilana teklif verdiğinizde taraflar arası güvenli mesajlaşma burada açılır.
            </p>
            <Link to={isPro ? '/is-havuzu' : '/ilanlar?new=1'} className="btn btn-brand btn-sm">
              {isPro ? 'İş Havuzuna Git' : 'Yeni Talep Oluştur'}
            </Link>
          </div>
        ) : (
          <div className={`card msg-shell ${mobileOpen ? 'chat-open' : ''}`}>
            <div className="msg-list">
              {realRooms.map(room => {
                const on = room.projectId === activeRoom?.projectId;
                return (
                  <div
                    key={room.projectId}
                    onClick={() => { setActiveProjectId(room.projectId); setMobileOpen(true); setRealError(''); }}
                    style={{
                      padding: '13px 14px', cursor: 'pointer', borderBottom: '1px solid var(--line)',
                      background: on ? 'rgba(213, 176, 129, .18)' : 'transparent', borderLeft: on ? '3px solid var(--brand)' : '3px solid transparent',
                      display: 'flex', gap: 10, alignItems: 'center',
                    }}
                  >
                    <div style={{ width: 40, height: 40, borderRadius: 12, background: avColor(room.counterpartName), color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13, flex: 'none' }}>
                      {initials(room.counterpartName)}
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {room.counterpartName}
                      </div>
                      <div style={{ fontSize: 11.5, color: isPro ? '#059669' : '#C2410C', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {room.title}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 2 }}>
                        {room.district ? `${room.district}, ` : ''}{room.city}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="msg-pane">
              <div style={{ padding: '11px 14px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                  <button type="button" className="btn btn-sm msg-back-btn" onClick={() => setMobileOpen(false)} aria-label="Konuşma listesine dön" style={{ padding: '7px 9px' }}>
                    <ArrowLeft size={16} />
                  </button>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: avColor(activeRoom?.counterpartName || 'K'), color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13, flex: 'none' }}>
                    {initials(activeRoom?.counterpartName || 'K')}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: 14.5, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {activeRoom?.counterpartName}
                    </strong>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {activeRoom?.title}
                    </div>
                  </div>
                </div>
                <span className="badge ok" style={{ flex: 'none' }}><ShieldCheck size={12} /> RLS Korumalı</span>
              </div>

              <div ref={bodyRef} style={{ flex: 1, padding: 14, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 9, background: '#111016', minHeight: 0 }}>
                {realMsgs.map(m => {
                  const mine = m.sender_id === user.id;
                  return (
                    <div key={m.id} className={`msg-bubble ${mine ? 'me' : ''}`}>
                      <small style={{ fontWeight: 700 }}>{mine ? 'Siz' : (m.sender_name || activeRoom?.counterpartName || 'Kullanıcı')}</small>
                      <div style={{ wordBreak: 'break-word' }}>{m.body}</div>
                      <small style={{ marginTop: 3, marginBottom: 0, textAlign: 'right', display: 'inline-flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                        {fmtTime(m.created_at)}
                        {mine && m.read_at && <CheckCheck size={12} color="#10B981" title="Okundu" />}
                      </small>
                    </div>
                  );
                })}
                {!realMsgs.length && (
                  <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--ink-3)', fontSize: 13 }}>
                    Bu proje için henüz mesaj yok. İlk mesajınızı yazabilirsiniz.
                  </div>
                )}
              </div>

              <div className="msg-quick-bar">
                {quickList.map(qr => (
                  <button key={qr} type="button" className="btn btn-sm" disabled={sending} style={{ fontSize: 11.5, padding: '5px 10px' }} onClick={() => sendReal(qr)}>
                    {qr}
                  </button>
                ))}
              </div>

              <form onSubmit={e => { e.preventDefault(); sendReal(); }} style={{ padding: 10, display: 'flex', gap: 8, background: '#16151C', borderTop: '1px solid var(--line)' }}>
                <input
                  style={{ flex: 1, minWidth: 0, padding: '10px 12px', borderRadius: 11, border: '1px solid rgba(213,176,129,.28)', background: '#1F1E26', color: '#F5F2EB', fontSize: 16 }}
                  placeholder="Proje hakkında mesaj yazın..."
                  value={text}
                  onChange={e => setText(e.target.value)}
                />
                <button type="submit" className="btn btn-brand" disabled={sending} style={{ padding: '10px 14px', flex: 'none' }}>
                  <Send size={15} />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- DEMO / MİSAFİR SOHBET GÖRÜNÜMÜ ---
  const ustaIds = [...new Set([activeId, ...Object.keys(threads)])].filter(Boolean);
  const getUsta = (id) => USTALAR.find(u => u.id === id) || USTALAR[0];
  const activeUsta = getUsta(activeId);
  const activeMsgs = [...(threads[activeId] || [])].sort((a, b) => (a.at || 0) - (b.at || 0));

  const isMine = (m) => {
    if (m.senderRole) return m.senderRole === myRole;
    return isPro ? m.from === 'them' : m.from === 'me';
  };

  const send = (msgText) => {
    const clean = String(msgText ?? text).trim();
    if (!clean) return;
    const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    const msgObj = {
      id: 'm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      senderRole: myRole,
      senderName: isPro ? activeUsta.name : (user?.full_name || 'Müşteri'),
      text: clean,
      time: nowStr,
      at: Date.now(),
    };
    const current = readThreads();
    const curList = current[activeId] || activeMsgs;
    saveThreads({ ...current, [activeId]: [...curList, msgObj] });
    setText('');
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{isPro ? 'Müşteri & Şantiye Mesajları (Demo)' : 'Usta & Mimar Mesajlarım (Demo)'}</h1>
          <p>
            {isPro
              ? 'Demo Hizmet Veren görünümündesiniz. Gerçek proje mesajlaşması için giriş yapabilirsiniz.'
              : 'Demo Hizmet Alan görünümündesiniz. Gerçek proje mesajlaşması için giriş yapabilirsiniz.'}
          </p>
        </div>
        <Link to="/giris" className="btn btn-brand btn-sm">Giriş Yap</Link>
      </div>

      <div className={`card msg-shell ${mobileOpen ? 'chat-open' : ''}`}>
        <div className="msg-list">
          {ustaIds.map(id => {
            const u = getUsta(id);
            const list = threads[id] || [];
            const last = list[list.length - 1];
            const on = id === activeId;
            return (
              <div
                key={id}
                onClick={() => { setActiveId(id); setMobileOpen(true); }}
                style={{
                  padding: '13px 14px', cursor: 'pointer', borderBottom: '1px solid var(--line)',
                  background: on ? 'rgba(213, 176, 129, .18)' : 'transparent', borderLeft: on ? '3px solid var(--brand)' : '3px solid transparent',
                  display: 'flex', gap: 10, alignItems: 'center',
                }}
              >
                <div style={{ width: 40, height: 40, borderRadius: 12, background: avColor(u.name), color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13, flex: 'none' }}>
                  {initials(u.name)}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {isPro ? `Müşteri ↔ ${u.name}` : u.name}
                    </span>
                    <small style={{ color: 'var(--ink-3)', fontWeight: 500, flex: 'none' }}>{last?.time || ''}</small>
                  </div>
                  <div style={{ fontSize: 11.5, color: isPro ? '#059669' : '#C2410C', fontWeight: 600 }}>{u.trade} · {u.city}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
                    {last?.text || 'Sohbeti başlatın...'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="msg-pane">
          <div style={{ padding: '11px 14px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <button
                type="button"
                className="btn btn-sm msg-back-btn"
                onClick={() => setMobileOpen(false)}
                aria-label="Konuşma listesine dön"
                style={{ padding: '7px 9px' }}
              >
                <ArrowLeft size={16} />
              </button>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: avColor(activeUsta.name), color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13, flex: 'none' }}>
                {initials(activeUsta.name)}
              </div>
              <div style={{ minWidth: 0 }}>
                <strong style={{ fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {isPro ? `Müşteri Görüşmesi (${activeUsta.name})` : activeUsta.name}
                  </span>
                  {activeUsta.verified && <ShieldCheck size={14} color="#10B981" style={{ flex: 'none' }} />}
                </strong>
                <div style={{ fontSize: 11.5, color: 'var(--ink-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activeUsta.trade} · {activeUsta.district}, {activeUsta.city}
                </div>
              </div>
            </div>
            <span className="badge" style={{ flex: 'none' }}>Demo Sohbet</span>
          </div>

          <div ref={bodyRef} style={{ flex: 1, padding: 14, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 9, background: '#111016', minHeight: 0 }}>
            {activeMsgs.map((m, idx) => {
              const mine = isMine(m);
              return (
                <div key={m.id || idx} className={`msg-bubble ${mine ? 'me' : ''}`}>
                  <small style={{ fontWeight: 700 }}>{mine ? 'Siz' : (m.senderName || (isPro ? 'Müşteri' : activeUsta.name))}</small>
                  <div style={{ wordBreak: 'break-word' }}>{m.text}</div>
                  <small style={{ marginTop: 3, marginBottom: 0, textAlign: 'right' }}>{m.time}</small>
                </div>
              );
            })}
            {!activeMsgs.length && (
              <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--ink-3)', fontSize: 13 }}>
                Sohbeti başlatın; demo mesajlar tarayıcınızda saklanır.
              </div>
            )}
          </div>

          <div className="msg-quick-bar">
            {quickList.map(qr => (
              <button key={qr} type="button" className="btn btn-sm" style={{ fontSize: 11.5, padding: '5px 10px' }} onClick={() => send(qr)}>
                {qr}
              </button>
            ))}
          </div>

          <form onSubmit={e => { e.preventDefault(); send(); }} style={{ padding: 10, display: 'flex', gap: 8, background: '#16151C', borderTop: '1px solid var(--line)' }}>
            <input
              style={{ flex: 1, minWidth: 0, padding: '10px 12px', borderRadius: 11, border: '1px solid rgba(213,176,129,.28)', background: '#1F1E26', color: '#F5F2EB', fontSize: 16 }}
              placeholder={isPro ? 'Müşteriye yanıt yazın...' : `${activeUsta.name} kişisine mesaj yazın...`}
              value={text}
              onChange={e => setText(e.target.value)}
            />
            <button type="submit" className="btn btn-brand" style={{ padding: '10px 14px', flex: 'none' }}>
              <Send size={15} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
