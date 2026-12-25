import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, Heart, X, Sparkles } from 'lucide-react';
import { IDEAS, ROOMS, STYLE_NAMES, ideaPhoto } from '../data/catalogData';
import { scheduleCloudPush } from '../lib/cloudSync';

const SAVED_KEY = 'lazim_saved_ideas_v1';
const readSaved = () => {
  try {
    const r = localStorage.getItem(SAVED_KEY);
    return r ? JSON.parse(r) : ['i1', 'i9'];
  } catch { return ['i1', 'i9']; }
};

export default function IdeasPage() {
  const navigate = useNavigate();
  const [room, setRoom] = useState('');
  const [style, setStyle] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);
  const [saved, setSaved] = useState(readSaved);
  const [activeIdea, setActiveIdea] = useState(null);

  useEffect(() => {
    const onSync = () => setSaved(readSaved());
    window.addEventListener('lazim-cloud-sync', onSync);
    return () => window.removeEventListener('lazim-cloud-sync', onSync);
  }, []);

  const toggleSave = (id, e) => {
    e.stopPropagation();
    setSaved(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); scheduleCloudPush(200); } catch {}
      return next;
    });
  };

  const filteredIdeas = IDEAS.filter(i =>
    (!room || i.room === room) &&
    (!style || i.style === style) &&
    (!onlySaved || saved.includes(i.id))
  );

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Tasarım Fikirleri &amp; Oda İlhamları</h1>
          <p>Beğendiğin odayı tek tıkla 3B Stüdyo’da aç veya birebir uygulanması için uzmanlardan teklif iste.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select className="select-ctrl" value={room} onChange={e => setRoom(e.target.value)}>
            <option value="">Tüm Odalar</option>
            {ROOMS.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          <select className="select-ctrl" value={style} onChange={e => setStyle(e.target.value)}>
            <option value="">Tüm Stiller</option>
            {STYLE_NAMES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button
            type="button"
            className={`btn btn-sm ${onlySaved ? 'btn-brand' : ''}`}
            onClick={() => setOnlySaved(v => !v)}
          >
            <Heart size={14} fill={onlySaved ? 'currentColor' : 'none'} /> Kaydedilenler ({saved.length})
          </button>
        </div>
      </div>

      {filteredIdeas.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--ink-2)' }}>
          <Sparkles size={26} color="#C59A6B" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 700, color: 'var(--ink)' }}>Bu filtreyle eşleşen tasarım bulunamadı.</div>
          <button type="button" className="btn btn-sm" style={{ marginTop: 12 }} onClick={() => { setRoom(''); setStyle(''); setOnlySaved(false); }}>
            Filtreleri Temizle
          </button>
        </div>
      ) : (
        <div className="grid-3" style={{ marginBottom: 28 }}>
          {filteredIdeas.map(item => {
            const isSaved = saved.includes(item.id);
            return (
              <article key={item.id} className="card" onClick={() => setActiveIdea(item)} style={{ padding: 0, overflow: 'hidden', cursor: 'pointer', display: 'flex', flexDirection: 'column' }}>
                <div style={{ position: 'relative', height: 204, background: '#EAE5DC' }}>
                  <img src={ideaPhoto(item, 680)} alt={item.title} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  <button
                    type="button"
                    onClick={e => toggleSave(item.id, e)}
                    aria-label="Favorilere ekle"
                    style={{ position: 'absolute', top: 10, right: 10, width: 34, height: 34, borderRadius: '50%', border: 'none', background: 'rgba(27,29,36,.72)', color: isSaved ? '#E6C79C' : '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                  >
                    <Heart size={16} fill={isSaved ? '#E6C79C' : 'none'} />
                  </button>
                  <span className="badge dark" style={{ position: 'absolute', left: 10, bottom: 10 }}>{item.room} · {item.style}</span>
                </div>
                <div style={{ padding: 16, flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <strong style={{ fontSize: 15.5 }}>{item.title}</strong>
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.45, flex: 1 }}>{item.desc}</p>
                  <div style={{ fontSize: 12, color: '#652CE0', fontWeight: 700, marginTop: 4 }}>{item.wall} · {item.floor}</div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activeIdea && (
        <div className="modal-bg" onClick={() => setActiveIdea(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 21 }}>{activeIdea.title}</h2>
              <button type="button" className="btn btn-sm" onClick={() => setActiveIdea(null)}><X size={16} /></button>
            </div>
            <img src={ideaPhoto(activeIdea, 900)} alt={activeIdea.title} style={{ width: '100%', height: 250, objectFit: 'cover', borderRadius: 14, marginBottom: 12 }} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <span className="badge brand">{activeIdea.room}</span>
              <span className="badge dark">{activeIdea.style}</span>
              <span className="badge ok">{activeIdea.wall}</span>
              <span className="badge">{activeIdea.floor}</span>
            </div>
            <p style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.55 }}>{activeIdea.desc}</p>
            <div style={{ padding: 12, borderRadius: 12, background: '#F6F5FA', border: '1px solid var(--line)', marginBottom: 16 }}>
              <strong style={{ fontSize: 13 }}>Mimar Uygulama İpuçları:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.6 }}>
                {activeIdea.tips.map((t, idx) => <li key={idx}>{t}</li>)}
              </ul>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn"
                style={{ flex: 1 }}
                onClick={() => {
                  const p = new URLSearchParams({
                    room: activeIdea.room,
                    style: activeIdea.style,
                    wall: activeIdea.wall.split(' · ')[0],
                    floor: activeIdea.floor,
                  });
                  setActiveIdea(null);
                  navigate(`/studyo?${p.toString()}`);
                }}
              >
                <Compass size={15} /> 3B Stüdyoda Dene
              </button>
              <button
                type="button"
                className="lz-btn-gold"
                style={{ flex: 1, borderRadius: 12 }}
                onClick={() => {
                  try {
                    sessionStorage.setItem('lazim_pending_tech_sheet', JSON.stringify({
                      serviceMode: 'cad',
                      room: activeIdea.room,
                      style: activeIdea.style,
                      floor: activeIdea.floor,
                      netM2: 26,
                      wallM2: 62.4,
                      ralPrimary: activeIdea.wall,
                      ralColors: [{ role: 'Duvar Boyası', label: activeIdea.wall, hex: '#EFECE6' }],
                      previewImage: ideaPhoto(activeIdea, 760),
                    }));
                  } catch {}
                  setActiveIdea(null);
                  navigate('/ilanlar?new=1');
                }}
              >
                Bu Tarz İçin Teklif Al
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
