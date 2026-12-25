import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  MessageSquare,
  Sparkles,
  X,
  Lock,
  Search,
  ArrowLeft,
  Maximize2,
  Send,
  Inbox,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { avColor, initials } from '../data/catalogData';
import { listProjects } from '../services/projectsService';
import { listProposals } from '../services/proposalsService';
import { listMessages, sendMessage, markMessageRead } from '../services/messagesService';

function fmtTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function FloatingQuickActions() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const isRealUser = Boolean(user && !user.isDemo && !String(user.id || '').startsWith('demo-'));
  const isMessagesRoute = pathname.startsWith('/mesajlar');
  const isAiRoute = pathname.startsWith('/lazim-ai');

  const [msgOpen, setMsgOpen] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [searchQ, setSearchQ] = useState('');
  const [activeProjectId, setActiveProjectId] = useState('');
  const [msgs, setMsgs] = useState([]);
  const [msgsLoading, setMsgsLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const threadEndRef = useRef(null);

  useEffect(() => {
    setMsgOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!msgOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMsgOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [msgOpen]);

  const loadRooms = useCallback(async () => {
    if (!isRealUser) return;
    setRoomsLoading(true);
    setErr('');
    try {
      const [pRes, prRes] = await Promise.all([listProjects({ user }), listProposals(null, { user })]);
      const projs = pRes.data || [];
      const props = prRes.data || [];
      const next = [];
      for (const p of projs) {
        const pProps = props.filter((x) => x.project_id === p.id);
        const isOwner = p.customer_id === user.id;
        const myBid = pProps.find((x) => x.provider_id === user.id);
        if (!isOwner && !myBid) continue;
        const accepted = pProps.find((x) => x.status === 'accepted') || pProps[0];
        next.push({
          projectId: p.id,
          title: p.title,
          location: [p.district, p.city].filter(Boolean).join(', '),
          counterpartId: isOwner ? (accepted?.provider_id || '') : p.customer_id,
          counterpartName: isOwner
            ? (accepted?.provider_name || 'Teklif Veren Bekleniyor')
            : (p.customer_name || 'Müşteri'),
        });
      }
      setRooms(next);
    } catch {
      setErr('Mesaj kutusu yüklenemedi.');
    } finally {
      setRoomsLoading(false);
    }
  }, [isRealUser, user]);

  const loadThread = useCallback(async (projectId) => {
    if (!isRealUser || !projectId) {
      setMsgs([]);
      return;
    }
    setMsgsLoading(true);
    setErr('');
    try {
      const res = await listMessages(projectId, user);
      if (res.error) {
        setErr(res.error);
        setMsgs([]);
        return;
      }
      const list = res.data || [];
      setMsgs(list);
      const unread = list.filter((m) => m.receiver_id === user.id && !m.read_at);
      if (unread.length > 0) {
        await Promise.all(unread.map((m) => markMessageRead(m.id, user)));
      }
    } catch {
      setErr('Mesajlar yüklenemedi.');
    } finally {
      setMsgsLoading(false);
    }
  }, [isRealUser, user]);

  useEffect(() => {
    if (msgOpen && isRealUser) {
      loadRooms();
    }
  }, [msgOpen, isRealUser, loadRooms]);

  useEffect(() => {
    if (msgOpen && isRealUser && activeProjectId) {
      loadThread(activeProjectId);
    }
  }, [msgOpen, isRealUser, activeProjectId, loadThread]);

  useEffect(() => {
    if (activeProjectId && threadEndRef.current) {
      threadEndRef.current.scrollTop = threadEndRef.current.scrollHeight;
    }
  }, [msgs, activeProjectId]);

  const filteredRooms = useMemo(() => {
    const q = searchQ.trim().toLocaleLowerCase('tr-TR');
    if (!q) return rooms;
    return rooms.filter((r) =>
      `${r.counterpartName} ${r.title} ${r.location}`.toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [rooms, searchQ]);

  const activeRoom = rooms.find((r) => r.projectId === activeProjectId) || null;

  const handleSend = async (e) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !activeRoom || sending) return;
    if (!activeRoom.counterpartId) {
      setErr('Bu proje için mesaj gönderilecek karşı taraf henüz belirlenmedi.');
      return;
    }
    setSending(true);
    setErr('');
    try {
      const res = await sendMessage(
        {
          project_id: activeRoom.projectId,
          receiver_id: activeRoom.counterpartId,
          body,
        },
        user
      );
      if (res?.error || !res?.data) {
        setErr(res?.error || 'Mesaj gönderilemedi.');
        return;
      }
      setDraft('');
      await loadThread(activeRoom.projectId);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {msgOpen && (
        <section
          className="lz-msg-popup"
          role="dialog"
          aria-label="Mesajlar"
        >
          <header className="lz-mp-head">
            <div className="lz-mp-head-left">
              {activeRoom && (
                <button
                  type="button"
                  className="lz-mp-ic-btn"
                  aria-label="Gelen kutusuna dön"
                  onClick={() => { setActiveProjectId(''); setErr(''); }}
                >
                  <ArrowLeft size={16} />
                </button>
              )}
              <div style={{ minWidth: 0 }}>
                <strong>{activeRoom ? activeRoom.counterpartName : 'Mesajlar'}</strong>
                <small>
                  {activeRoom ? activeRoom.title : (isRealUser ? `${rooms.length} görüşme` : 'Gelen Kutusu')}
                </small>
              </div>
            </div>
            <div className="lz-mp-head-actions">
              {isRealUser && (
                <Link
                  to={activeRoom ? `/mesajlar?project=${encodeURIComponent(activeRoom.projectId)}` : '/mesajlar'}
                  className="lz-mp-ic-btn"
                  title="Tam ekran aç"
                  aria-label="Tam ekran aç"
                  onClick={() => setMsgOpen(false)}
                >
                  <Maximize2 size={15} />
                </Link>
              )}
              <button
                type="button"
                className="lz-mp-ic-btn"
                title="Kapat"
                aria-label="Kapat"
                onClick={() => setMsgOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
          </header>

          {!isRealUser ? (
            <div className="lz-mp-body">
              <div className="lz-mp-auth">
                <span className="lz-mp-auth-ic" aria-hidden="true">
                  <Lock size={24} />
                </span>
                <h4>Mesajları görüntülemek için giriş yapmanız gerekiyor</h4>
                <p>
                  Ustalar, mimarlar ve teklif verdiğiniz projelerle güvenli mesajlaşmak için hesabınıza giriş yapın.
                </p>
                <div className="lz-mp-auth-actions">
                  <Link
                    to="/giris"
                    className="lz-mp-btn-pri"
                    onClick={() => setMsgOpen(false)}
                  >
                    Giriş Yap
                  </Link>
                  <Link
                    to="/kayit"
                    className="lz-mp-btn-sec"
                    onClick={() => setMsgOpen(false)}
                  >
                    Hesap Oluştur
                  </Link>
                </div>
              </div>
            </div>
          ) : !activeRoom ? (
            <>
              <div className="lz-mp-search">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="Mesajlarda ara…"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                />
              </div>
              <div className="lz-mp-body">
                {err && <div className="lz-mp-empty" style={{ color: '#B91C1C' }}>{err}</div>}
                {roomsLoading ? (
                  <div className="lz-mp-empty">Mesajlar yükleniyor…</div>
                ) : filteredRooms.length ? (
                  filteredRooms.map((r) => (
                    <button
                      key={r.projectId}
                      type="button"
                      className="lz-mp-row"
                      onClick={() => setActiveProjectId(r.projectId)}
                    >
                      <span
                        className="lz-mp-av"
                        style={{ background: avColor(r.counterpartName) }}
                      >
                        {initials(r.counterpartName)}
                      </span>
                      <span className="lz-mp-row-meta">
                        <span className="lz-mp-row-top">
                          <strong>{r.counterpartName}</strong>
                          <span>{r.location || 'Proje'}</span>
                        </span>
                        <span className="lz-mp-row-sub">{r.title}</span>
                      </span>
                    </button>
                  ))
                ) : (
                  <div className="lz-mp-empty">
                    <Inbox size={28} style={{ color: '#9D8FC0', marginBottom: 8 }} />
                    <div>Henüz mesajınız bulunmuyor. Bir ilan açıp teklif aldığınızda görüşmeleriniz burada listelenir.</div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="lz-mp-thread" ref={threadEndRef}>
                {err && <div className="lz-mp-empty" style={{ color: '#B91C1C' }}>{err}</div>}
                {msgsLoading ? (
                  <div className="lz-mp-empty">Görüşme yükleniyor…</div>
                ) : msgs.length ? (
                  msgs.map((m) => {
                    const mine = m.sender_id === user.id;
                    return (
                      <div key={m.id} className={`lz-mp-bubble ${mine ? 'me' : ''}`}>
                        <div>{m.body}</div>
                        <small>{fmtTime(m.created_at)}</small>
                      </div>
                    );
                  })
                ) : (
                  <div className="lz-mp-empty">
                    Bu görüşmede henüz mesaj yok. İlk mesajınızı yazabilirsiniz.
                  </div>
                )}
              </div>
              <form className="lz-mp-compose" onSubmit={handleSend}>
                <input
                  type="text"
                  placeholder="Mesajınızı yazın…"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button
                  type="submit"
                  className="lz-mp-send"
                  disabled={sending || !draft.trim()}
                  aria-label="Gönder"
                >
                  <Send size={16} />
                </button>
              </form>
            </>
          )}
        </section>
      )}

      <div className="lz-fab-stack" role="region" aria-label="Hızlı iletişim ve asistan">
        <button
          type="button"
          className={`lz-fab-btn is-msg ${msgOpen || isMessagesRoute ? 'active' : ''}`}
          aria-label="Mesajlar"
          title="Mesajlar"
          data-tip="Mesajlar"
          onClick={() => setMsgOpen((v) => !v)}
        >
          <MessageSquare size={22} strokeWidth={2.1} aria-hidden="true" />
        </button>
        <Link
          to="/lazim-ai"
          className={`lz-fab-btn is-ai ${isAiRoute ? 'active' : ''}`}
          aria-label="Lazım AI"
          title="Lazım AI"
          data-tip="Lazım AI"
          onClick={() => setMsgOpen(false)}
        >
          <Sparkles size={22} strokeWidth={2.1} aria-hidden="true" />
        </Link>
      </div>
    </>
  );
}
