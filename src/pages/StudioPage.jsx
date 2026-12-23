import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box, DraftingCompass, Calculator, FileCheck2, ImagePlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { addToCart } from '../services/marketService';
import PhotoRedesignStudio from '../components/studio/PhotoRedesignStudio';
import ProStudio3D from '../components/studio/ProStudio3D';

export default function StudioPage() {
  const { user } = useAuth();
  const isPro = user?.role === 'provider' || user?.role === 'architect' || user?.role === 'seller';
  const frameRef = useRef(null);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') || 'studio');
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState(null); // { text, showCart }

  const showToast = (text, showCart = false) => {
    setToast({ text, showCart });
    setTimeout(() => setToast(null), 4200);
  };

  const switchTab = (nextTab) => {
    setTab(nextTab);
    if (nextTab === 'photo' || nextTab === 'studio') return;
    try {
      frameRef.current?.contentWindow?.postMessage({ type: 'SET_STUDIO_TAB', tab: nextTab }, window.location.origin);
    } catch {}
  };

  const applyPresetFromUrl = () => {
    const room = params.get('room');
    const style = params.get('style');
    const wall = params.get('wall');
    const floor = params.get('floor');
    if (room || style || wall || floor) {
      try {
        frameRef.current?.contentWindow?.postMessage(
          { type: 'APPLY_STUDIO_PRESET', preset: { room, style, wall, floor } },
          window.location.origin
        );
      } catch {}
      setParams({});
    }
  };

  useEffect(() => {
    const onMsg = (ev) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.data?.type === 'STUDIO_SNAPSHOT') {
        setSending(false);
        const sheet = ev.data.payload || {};
        try {
          sessionStorage.setItem('lazim_pending_tech_sheet', JSON.stringify(sheet));
        } catch {
          try {
            const { cadImage, render3dImage, ...light } = sheet;
            sessionStorage.setItem('lazim_pending_tech_sheet', JSON.stringify(light));
          } catch {}
        }
        navigate('/ilanlar?new=1&from=studio');
      }
      if (ev.data?.type === 'STUDIO_ADD_TO_CART' && ev.data.item) {
        const it = ev.data.item;
        addToCart(it, { ralCode: it.ralCode || '' });
        showToast(`"${it.name}" (${Number(it.price || 0).toLocaleString('tr-TR')} ₺) LAZIM Market sepetine eklendi!`, true);
      }
      if (ev.data?.type === 'STUDIO_CART_SUMMARY' && ev.data.payload) {
        const { items = [], total = 0 } = ev.data.payload;
        if (!items.length) {
          showToast('Sahnede sepete eklenecek mobilya bulunamadı.', false);
          return;
        }
        items.forEach(it => addToCart(it, { ralCode: it.ralCode || '' }));
        showToast(`${items.length} tasarım ürünü (≈ ${Number(total).toLocaleString('tr-TR')} ₺) sepete eklendi!`, true);
      }
    };
    window.addEventListener('message', onMsg);
    const onCloud = (ev) => {
      if (!ev?.detail?.fromRemote || !ev?.detail?.studioChanged) return;
      try { frameRef.current?.contentWindow?.postMessage({ type: 'CLOUD_STATE_UPDATED' }, window.location.origin); } catch {}
    };
    window.addEventListener('lazim-cloud-sync', onCloud);
    return () => {
      window.removeEventListener('message', onMsg);
      window.removeEventListener('lazim-cloud-sync', onCloud);
    };
  }, [navigate]);

  const requestQuotes = () => {
    setSending(true);
    try {
      frameRef.current?.contentWindow?.postMessage({ type: 'GET_STUDIO_SNAPSHOT' }, window.location.origin);
    } catch {
      setSending(false);
      navigate('/ilanlar?new=1');
    }
    setTimeout(() => setSending(false), 1500);
  };

  const addAllRoomToCart = () => {
    try {
      frameRef.current?.contentWindow?.postMessage({ type: 'GET_STUDIO_CART_SUMMARY' }, window.location.origin);
    } catch {}
  };

  const downloadRender = () => {
    try {
      frameRef.current?.contentWindow?.postMessage({ type: 'DOWNLOAD_STUDIO_RENDER' }, window.location.origin);
      showToast('HD 3B Render indiriliyor…', false);
    } catch {}
  };

  return (
    <div className="studio-page">
      {toast && (
        <div className="toast" role="status" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span>{toast.text}</span>
          {toast.showCart && (
            <button
              type="button"
              className="btn btn-sm btn-ok"
              style={{ padding: '4px 10px', fontSize: 12 }}
              onClick={() => navigate('/market')}
            >
              Sepete Git →
            </button>
          )}
        </div>
      )}

      <div className="studio-bar">
        <div className="studio-tabs">
          <button type="button" className={`studio-tab ${tab === 'studio' ? 'on' : ''}`} onClick={() => switchTab('studio')}>
            <Box size={15} /> 3B Oda Stüdyosu (360°)
          </button>
          <button type="button" className={`studio-tab ${tab === 'photo' ? 'on' : ''}`} onClick={() => switchTab('photo')}>
            <ImagePlus size={15} /> Fotoğraftan Yenile
          </button>
          <button type="button" className={`studio-tab ${tab === 'cad' ? 'on' : ''}`} onClick={() => switchTab('cad')}>
            <DraftingCompass size={15} /> Mimari CAD &amp; BIM Röleve v2.0
          </button>
          <button type="button" className={`studio-tab ${tab === 'calc' ? 'on' : ''}`} onClick={() => switchTab('calc')}>
            <Calculator size={15} /> Metraj &amp; Maliyet Hesapla
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {!isPro && (tab === 'cad' || tab === 'calc') && (
            <button type="button" className="btn btn-brand btn-sm" onClick={requestQuotes} disabled={sending}>
              <FileCheck2 size={15} /> {sending ? 'Hazırlanıyor…' : <>Teklif Al<span className="studio-cta-long"> · Teknik Föy Oluştur</span></>}
            </button>
          )}
        </div>
      </div>

      {tab === 'studio' && <ProStudio3D initialRoom={params.get('room') || 'Salon'} onToast={showToast} />}
      {tab === 'photo' && <PhotoRedesignStudio onToast={showToast} />}

      {(tab === 'cad' || tab === 'calc') && (
        <iframe
          ref={frameRef}
          onLoad={applyPresetFromUrl}
          title="Lazım 2B CAD ve Metraj Stüdyosu"
          src={`${import.meta.env.BASE_URL}studio-legacy.html?embed=1&tab=${tab}`}
          className="studio-frame"
        />
      )}
    </div>
  );
}
