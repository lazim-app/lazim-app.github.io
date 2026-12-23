import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, CheckCircle2, ChevronLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { tradeToCategory } from '../data/catalogData';
import { getVerticalForCategory } from '../data/serviceCategories';
import { listProjects, createProject, updateProjectStatus } from '../services/projectsService';
import { listProposals, createProposal, acceptProposal, rejectProposal, withdrawProposal } from '../services/proposalsService';
import { initEscrowOnAccept } from '../services/escrowService';
import EscrowPanel from '../components/escrow/EscrowPanel';
import { listMessages, sendMessage } from '../services/messagesService';
import { listReviews, createReview } from '../services/reviewsService';
import ProjectCard from '../components/listings/ProjectCard';
import TechSheetCard from '../components/listings/TechSheetCard';
import CompareProposalsTable from '../components/listings/CompareProposalsTable';
import CustomerWizardModal from '../components/listings/CustomerWizardModal';
import ProviderPanelView from '../components/listings/ProviderPanelView';
import ProjectChatPanel from '../components/listings/ProjectChatPanel';
import ReviewPanel from '../components/listings/ReviewPanel';

const PROVIDER_HEADS = {
  open: { title: 'İş Havuzu', sub: 'Bölgendeki açık hizmet talepleri ve acil çağrılar. Föyü incele, fiyatını yaz, teklif gönder.' },
  bids: { title: 'Verdiğim Teklifler', sub: 'Gönderdiğin tekliflerin durumu: değerlendirmede, kabul edildi veya başka teklif seçildi.' },
  sites: { title: 'Aktif & Biten İşler', sub: 'Kabul edilen işlerin, Güvenli Havuz ödeme adımları ve teslim.' },
};

// providerTab verilirse Hizmet Veren sekmesi (İş Havuzu / Verdiğim Teklifler / Aktif İşler),
// verilmezse Hizmet Alan'ın "Taleplerim" sekmesi
export default function ListingsPage({ providerTab }) {
  const { user, loading: authLoading } = useAuth();
  const [params, setParams] = useSearchParams();
  const mode = providerTab ? 'provider' : 'customer';
  const [detailTab, setDetailTab] = useState('offers');
  const [projects, setProjects] = useState([]);
  const [allProposals, setAllProposals] = useState([]);
  const [selected, setSelected] = useState(null);
  const [proposals, setProposals] = useState([]);
  const [messages, setMessages] = useState([]);
  const [projectReview, setProjectReview] = useState(null);
  const [listTab, setListTab] = useState('active');      // Aktif / Tamamlanan
  const [mobileDetail, setMobileDetail] = useState(false); // telefonda: liste mi, seçili talebin teklifleri mi
  const [wizardOpen, setWizardOpen] = useState(false);
  const [pendingSheet, setPendingSheet] = useState(null);
  const [targetUsta, setTargetUsta] = useState(null);
  const [presetNeed, setPresetNeed] = useState(null);
  const [toast, setToast] = useState('');

  const notify = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3200); };

  const reloadProjects = useCallback(async () => {
    const isDemoSessionUser = !authLoading && typeof user?.id === 'string' && user.id.startsWith('demo-');
    const listOpts = isDemoSessionUser ? { user, demo: true } : {};
    const [pRes, allPrRes] = await Promise.all([listProjects(listOpts), listProposals(null, listOpts)]);
    const data = pRes.data || [];
    setProjects(data);
    setAllProposals(allPrRes.data || []);
    setSelected(prev => (prev ? data.find(x => x.id === prev.id) || data[0] || null : data[0] || null));
  }, [user, authLoading]);

  const loadDetails = useCallback(async (projectId) => {
    if (!projectId) return;
    const isDemoSessionUser = !authLoading && typeof user?.id === 'string' && user.id.startsWith('demo-');
    const listOpts = isDemoSessionUser ? { user, demo: true } : {};
    const [pr, ms, rv] = await Promise.all([
      listProposals(projectId, listOpts),
      listMessages(projectId, isDemoSessionUser ? user : undefined),
      listReviews(null, projectId, listOpts),
    ]);
    setProposals(pr.data || []);
    setMessages(ms.data || []);
    setProjectReview((rv.data || [])[0] || null);
  }, [user, authLoading]);

  useEffect(() => { reloadProjects(); }, [reloadProjects]);
  useEffect(() => { if (selected?.id) loadDetails(selected.id); }, [selected?.id, loadDetails]);
  useEffect(() => { setDetailTab('offers'); }, [selected?.id]);
  // son ödeme dilimi aktarılınca iş "tamamlandı" olur → müşteriyi direkt puanlamaya götür
  const prevStatus = React.useRef(null);
  useEffect(() => {
    const st = selected?.status;
    if (prevStatus.current?.id === selected?.id && prevStatus.current?.st === 'in_progress' && st === 'completed') setDetailTab('review');
    prevStatus.current = { id: selected?.id, st };
  }, [selected?.id, selected?.status]);
  useEffect(() => {
    const onSync = () => {
      reloadProjects();
      if (selected?.id) loadDetails(selected.id);
    };
    window.addEventListener('lazim-cloud-sync', onSync);
    return () => window.removeEventListener('lazim-cloud-sync', onSync);
  }, [reloadProjects, loadDetails, selected?.id]);

  useEffect(() => {
    if (params.get('new') !== '1') return;
    try {
      const rawSheet = sessionStorage.getItem('lazim_pending_tech_sheet');
      if (rawSheet) {
        setPendingSheet(JSON.parse(rawSheet));
        sessionStorage.removeItem('lazim_pending_tech_sheet');
      }
      const rawUsta = sessionStorage.getItem('lazim_target_usta');
      if (rawUsta) {
        setTargetUsta(JSON.parse(rawUsta));
        sessionStorage.removeItem('lazim_target_usta');
      }
      const rawNeed = sessionStorage.getItem('lazim_preset_need');
      if (rawNeed) {
        setPresetNeed(JSON.parse(rawNeed));
        sessionStorage.removeItem('lazim_preset_need');
      }
    } catch {}
    setWizardOpen(true);
    setParams({});
  }, [params, setParams]);

  const handlePublishProject = async (payload) => {
    const res = await createProject(payload, user);
    if (res?.error || !res?.data) {
      notify(res?.error || 'Talebiniz yayınlanamadı.');
      return;
    }
    setWizardOpen(false);
    setPendingSheet(null);
    setTargetUsta(null);
    setPresetNeed(null);
    // yeni talep listeye hemen eklenir; sunucu yavaşsa/bağlantı zayıfsa beklemeden görünür
    setProjects(prev => [res.data, ...prev.filter(p => p.id !== res.data.id)]);
    setSelected(res.data);
    setListTab('active');
    notify('Talebin yayınlandı! Ustalardan gelen teklifler burada görünecek.');
    reloadProjects();
  };

  const handleQuickBid = async (projectId, bidForm) => {
    const proj = projects.find(p => p.id === projectId);
    if (proj && user?.id && proj.customer_id === user.id) {
      notify('Kendi açtığın talebe teklif veremezsin.');
      return false;
    }
    if (!Number(bidForm.price) || Number(bidForm.price) < 100) {
      notify('Lütfen geçerli bir teklif tutarı girin.');
      return false;
    }
    const res = await createProposal({ project_id: projectId, ...bidForm }, user);
    if (res?.error || !res?.data) {
      notify(res?.error || 'Teklifiniz gönderilemedi.');
      return false;
    }
    await reloadProjects();
    if (selected?.id === projectId) await loadDetails(projectId);
    notify(res.updated ? 'Mevcut teklifiniz güncellendi!' : 'Fiyat ve süre teklifiniz müşteriye iletildi!');
    return true;
  };

  const handleAccept = async (proposalId) => {
    const chosen = proposals.find(p => p.id === proposalId);
    const accRes = await acceptProposal(proposalId, selected.id, user);
    if (!accRes?.ok || accRes?.error) {
      notify(accRes?.error || 'Teklif kabul edilemedi.');
      return;
    }
    const escRes = await initEscrowOnAccept(selected, chosen, user);
    await reloadProjects();
    await loadDetails(selected.id);
    setDetailTab('payment');
    if (escRes?.error) {
      notify(`Teklif kabul edildi ancak Güvenli Havuz başlatılamadı: ${escRes.error}`);
      return;
    }
    notify('Teklif kabul edildi! Dijital Sözleşme ve Güvenli Havuz Hesabı oluşturuldu.');
  };

  const handleReject = async (proposalId) => {
    const res = await rejectProposal(proposalId, selected.id, user);
    if (!res?.ok || res?.error) {
      notify(res?.error || 'Teklif reddedilemedi.');
      return;
    }
    await reloadProjects();
    await loadDetails(selected.id);
    notify('Teklif reddedildi.');
  };

  const handleWithdraw = async (proposalId, projectId) => {
    const res = await withdrawProposal(proposalId, projectId, user);
    if (!res?.ok || res?.error) {
      notify(res?.error || 'Teklif geri çekilemedi.');
      return;
    }
    await reloadProjects();
    if (selected?.id === projectId) await loadDetails(projectId);
    notify('Teklifiniz geri çekildi.');
  };

  const handleCancelProject = async (projId = selected?.id) => {
    if (!projId) return;
    const res = await updateProjectStatus(projId, 'cancelled', user);
    if (res?.error || !res?.data) {
      notify(res?.error || 'Talep iptal edilemedi.');
      return;
    }
    await reloadProjects();
    notify('Talebiniz iptal edildi.');
  };

  const handleComplete = async (projId = selected?.id) => {
    if (!projId) return;
    const res = await updateProjectStatus(projId, 'completed', user);
    if (res?.error || !res?.data) {
      notify(res?.error || 'Proje durumu güncellenemedi.');
      return;
    }
    await reloadProjects();
    if (mode === 'customer') setDetailTab('review');
    notify('Hizmet tamamlandı! Artık puanlama yapabilirsiniz.');
  };

  const handleSendMsg = async (body) => {
    const accepted = proposals.find(p => p.status === 'accepted') || proposals[0];
    const isDemo = typeof user?.id === 'string' && user.id.startsWith('demo-');
    const receiverId = user?.id === selected.customer_id
      ? (accepted?.provider_id || (isDemo ? 'demo-provider-1' : ''))
      : selected.customer_id;
    const res = await sendMessage({ project_id: selected.id, receiver_id: receiverId, body }, user);
    if (res?.error || !res?.data) {
      notify(res?.error || 'Mesaj gönderilemedi.');
      return false;
    }
    await loadDetails(selected.id);
    return true;
  };

  const handleReview = async ({ rating, comment }) => {
    const accepted = proposals.find(p => p.status === 'accepted') || proposals[0];
    const isDemo = typeof user?.id === 'string' && user.id.startsWith('demo-');
    const providerId = accepted?.provider_id || (isDemo ? 'demo-provider-1' : '');
    const res = await createReview({
      project_id: selected.id,
      provider_id: providerId,
      provider_name: accepted?.provider_name || '',
      rating,
      comment,
    }, user);
    if (res?.error || !res?.data) {
      notify(res?.error || 'Değerlendirmeniz kaydedilemedi.');
      return false;
    }
    await loadDetails(selected.id);
    notify(res.updated ? 'Değerlendirmeniz güncellendi!' : 'Puan ve yorumunuz yayınlandı!');
    return true;
  };

  // Taleplerim: sadece bu kullanıcının açtığı talepler
  const myId = user?.id || 'demo-customer-1';
  const myProjects = projects.filter(p => p.customer_id === myId);
  const isDone = p => p.status === 'completed' || p.status === 'cancelled';
  const activeCount = myProjects.filter(p => !isDone(p)).length;
  const doneCount = myProjects.length - activeCount;
  const shownTab = listTab === 'done' && doneCount ? 'done' : activeCount ? 'active' : 'done';
  const filtered = myProjects.filter(p => (shownTab === 'done' ? isDone(p) : !isDone(p)));
  // kişi kendi talebine teklif veremez; böyle eski/test kayıtları gösterilmez
  const offersOf = (p) => allProposals.filter(x => x.project_id === p.id && x.provider_id !== p.customer_id);
  const shownProposals = selected ? proposals.filter(x => x.provider_id !== selected.customer_id) : [];
  const chosen = shownProposals.find(x => x.status === 'accepted');
  const openRequest = (p) => { setSelected(p); setDetailTab('offers'); setMobileDetail(true); window.scrollTo(0, 0); };
  useEffect(() => {
    if (mode !== 'customer') return;
    if (!selected || selected.customer_id !== myId) setSelected(myProjects[0] || null);
  }, [mode, myId, projects]); // eslint-disable-line react-hooks/exhaustive-deps

  const openWizard = () => { setPendingSheet(null); setTargetUsta(null); setPresetNeed(null); setWizardOpen(true); };

  return (
    <div>
      {toast && <div className="toast" role="status">{toast}</div>}

      <div className="page-head">
        <div>
          <h1>{mode === 'provider' ? PROVIDER_HEADS[providerTab]?.title : 'Taleplerim'}</h1>
          <p>{mode === 'provider' ? PROVIDER_HEADS[providerTab]?.sub : 'Açtığın talepler ve sana gelen teklifler.'}</p>
        </div>
        {mode === 'customer' && (
          <button type="button" className="btn btn-brand btn-sm" onClick={openWizard}>
            <Plus size={16} /> Yeni Talep
          </button>
        )}
      </div>

      {mode === 'provider' ? (
        <ProviderPanelView
          projects={projects}
          allProposals={allProposals}
          user={user}
          fixedTab={providerTab}
          onQuickBid={handleQuickBid}
          onWithdrawBid={handleWithdraw}
          onCompleteProject={handleComplete}
          onRefresh={reloadProjects}
          onNotify={notify}
        />
      ) : !myProjects.length ? (
        <div className="card" style={{ textAlign: 'center', padding: '36px 20px' }}>
          <h3 style={{ margin: '0 0 6px', fontSize: 17 }}>Henüz talebin yok</h3>
          <p style={{ margin: '0 0 14px', color: 'var(--ink-2)', fontSize: 13.5 }}>Ne yaptırmak istediğini yaz, ustalar sana fiyat teklifi göndersin.</p>
          <button type="button" className="btn btn-brand btn-sm" onClick={openWizard}><Plus size={15} /> Talep Oluştur</button>
        </div>
      ) : (
        <div className={`req-layout ${mobileDetail ? 'show-detail' : ''}`}>
          <div className="req-list">
            {doneCount > 0 && activeCount > 0 && (
              <div className="seg-tabs" role="tablist" style={{ marginBottom: 4 }}>
                <button type="button" className={shownTab === 'active' ? 'on' : ''} onClick={() => setListTab('active')}>Aktif <small>{activeCount}</small></button>
                <button type="button" className={shownTab === 'done' ? 'on' : ''} onClick={() => setListTab('done')}>Tamamlanan</button>
              </div>
            )}
            {filtered.map(p => {
              const offers = offersOf(p);
              return (
                <ProjectCard
                  key={p.id}
                  project={p}
                  active={selected?.id === p.id}
                  onSelect={openRequest}
                  offerCount={offers.length}
                  chosenName={offers.find(x => x.status === 'accepted')?.provider_name}
                />
              );
            })}
          </div>

          {selected && selected.customer_id === myId && (() => {
            const started = selected.status === 'in_progress' || selected.status === 'completed';
            const tabs = [
              { id: 'offers', label: 'Teklifler', count: shownProposals.length },
              { id: 'chat', label: 'Mesajlar', count: messages.length },
              ...(started ? [{ id: 'payment', label: 'Ödeme' }] : []),
              ...(selected.status === 'completed' ? [{ id: 'review', label: 'Puanla' }] : []),
              { id: 'detail', label: 'Talep Detayı' },
            ];
            const cur = tabs.some(t => t.id === detailTab) ? detailTab : 'offers';
            return (
              <div className="req-detail">
                <button type="button" className="req-back" onClick={() => setMobileDetail(false)}>
                  <ChevronLeft size={18} /> Taleplerim
                </button>
                <div className="card" style={{ marginBottom: 12, padding: '14px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <h2 style={{ margin: 0, fontSize: 18.5, lineHeight: 1.3 }}>{selected.title}</h2>
                      <div className="req-meta">{selected.category} · {selected.district ? `${selected.district}, ` : ''}{selected.city}</div>
                      <div style={{ marginTop: 8, fontSize: 13.5 }}>
                        {chosen
                          ? <span className="req-ok">Seçtiğin usta: {chosen.provider_name}</span>
                          : shownProposals.length
                            ? <span className="req-offers">{shownProposals.length} teklif geldi, birini seç</span>
                            : <span className="req-wait">Teklif bekleniyor. Ustalar talebini görüyor.</span>}
                      </div>
                    </div>
                    {selected.status === 'completed' && (
                      <span className="badge ok" style={{ flex: 'none' }}><CheckCircle2 size={13} /> Tamamlandı</span>
                    )}
                    {selected.status === 'cancelled' && (
                      <span className="badge dark" style={{ flex: 'none' }}>İptal Edildi</span>
                    )}
                    {selected.status === 'open' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ flex: 'none', color: '#B91C1C', borderColor: '#FECACA' }}
                        onClick={() => handleCancelProject(selected.id)}
                      >
                        Talebi İptal Et
                      </button>
                    )}
                  </div>
                </div>

                <div className="seg-tabs" role="tablist">
                  {tabs.map(t => (
                    <button key={t.id} type="button" role="tab" aria-selected={cur === t.id} className={cur === t.id ? 'on' : ''} onClick={() => setDetailTab(t.id)}>
                      {t.label}{t.count > 0 && <small>{t.count}</small>}
                    </button>
                  ))}
                </div>

                {cur === 'offers' && (
                  <CompareProposalsTable project={selected} proposals={shownProposals} onAccept={handleAccept} onReject={handleReject} onMessage={() => setDetailTab('chat')} />
                )}
                {cur === 'detail' && (
                  <div className="card">
                    {selected.description && <p style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55, marginTop: 0 }}>{selected.description}</p>}
                    <TechSheetCard project={selected} />
                  </div>
                )}
                {cur === 'payment' && (
                  <EscrowPanel
                    project={selected}
                    proposals={proposals}
                    isProvider={false}
                    onUpdated={async () => { await reloadProjects(); await loadDetails(selected.id); }}
                    onNotify={notify}
                  />
                )}
                {cur === 'chat' && (
                  <ProjectChatPanel messages={messages} currentUserId={user?.id} onSend={handleSendMsg} />
                )}
                {cur === 'review' && (
                  <ReviewPanel existingReview={projectReview} onSubmit={handleReview} />
                )}
              </div>
            );
          })()}
        </div>
      )}

      {wizardOpen && (
        <CustomerWizardModal
          initialForm={{
            city: targetUsta?.city || user?.city || 'İstanbul',
            district: targetUsta?.district || user?.district || '',
            vertical: presetNeed?.vertical || (pendingSheet ? 'mimari' : undefined) || (targetUsta ? getVerticalForCategory(tradeToCategory(targetUsta.trade)).id : undefined),
            category: presetNeed?.category || (targetUsta ? tradeToCategory(targetUsta.trade) : undefined),
            urgent: !!presetNeed?.urgent,
            description: targetUsta ? `${targetUsta.name} (${targetUsta.trade}) uzmanlığı kapsamında hizmet talebi.` : '',
            room_type: pendingSheet?.room || 'Salon',
            area_m2: pendingSheet?.netM2 || 28,
            ral_code: pendingSheet?.ralPrimary || 'RAL 9010 · Saf Beyaz',
          }}
          initialTechSheet={pendingSheet}
          targetUsta={targetUsta}
          onPublish={handlePublishProject}
          onClose={() => { setWizardOpen(false); setTargetUsta(null); setPresetNeed(null); }}
        />
      )}
    </div>
  );
}
