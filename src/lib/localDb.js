import { scheduleCloudPush } from './cloudSync';

const LOCAL_DB_KEY = 'lazim_modular_db_v1';

const SEED_DATA = {
  users: [
    {
      id: 'demo-provider-1', role: 'provider', full_name: 'Mimar Oğuz Uzun', email: 'oguz@lazim.app',
      city: 'İstanbul', district: 'Kadıköy', trade: 'İç Mimar & Anahtar Teslim Tadilat',
      company_name: 'Oğuz Uzun Mimarlık', years_exp: 11, price_range: '1.200 – 2.500 ₺ / m²',
      bio: '3B görselleştirme, milimetrik CAD röleve ve anahtar teslim konut renovasyonu.',
      verified: true, rating_avg: 4.95, review_count: 42,
    },
    {
      id: 'demo-provider-2', role: 'provider', full_name: 'Ahmet Yılmaz', email: 'ahmet.boya@lazim.app',
      city: 'İstanbul', district: 'Beşiktaş', trade: 'Boya, Alçı & RAL Renk Uygulama',
      company_name: 'Yılmaz Dekorasyon', years_exp: 14, price_range: '180 – 320 ₺ / m²',
      bio: '213 resmi RAL Classic renk kartelasıyla kusursuz saten alçı ve iç cephe boya uygulaması.',
      verified: true, rating_avg: 4.88, review_count: 68,
    },
    {
      id: 'demo-provider-3', role: 'provider', full_name: 'Elif Kaya', email: 'elif.mutfak@lazim.app',
      city: 'Ankara', district: 'Çankaya', trade: 'Mutfak & Özel Mobilya Tasarımı',
      company_name: 'Kaya Atölye', years_exp: 9, price_range: '18.000 – 32.000 ₺ / mtül',
      bio: 'Lake mutfak dolapları, mermer tezgah ve ölçüye özel giyinme odası üretimi.',
      verified: true, rating_avg: 4.92, review_count: 31,
    },
  ],
  projects: [
    {
      id: 'demo-proj-1', customer_id: 'demo-customer-1', customer_name: 'Selin Demir',
      title: '32 m² Salon Boya, Parke ve Gizli LED Tadilatı',
      description: 'Salon duvarları RAL 9010 Saf Beyaz boyanacak, meşe parke döşenecek ve tavan çevresine gizli LED bandı çekilecek. CAD röleve planı ektedir.',
      category: 'Komple Oda Tadilatı', city: 'İstanbul', district: 'Ataşehir', room_type: 'Salon',
      area_m2: 32, budget_min: 45000, budget_max: 75000, ral_code: 'RAL 9010 · Saf Beyaz',
      cad_data: { w: 620, d: 480, h: 285, netM2: 29.8, source: 'CAD Pro v2.0' },
      status: 'open', created_at: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    },
    {
      id: 'demo-proj-2', customer_id: 'demo-customer-2', customer_name: 'Murat Arslan',
      title: 'Mutfak Dolabı Yenileme ve Kuvars Tezgah',
      description: '4,4 metre düz mutfak hattı için mat lake kapaklar (RAL 7035) ve beyaz kuvars tezgah montajı gerekiyor.',
      category: 'Mutfak Yenileme', city: 'Ankara', district: 'Çankaya', room_type: 'Mutfak',
      area_m2: 15, budget_min: 85000, budget_max: 125000, ral_code: 'RAL 7035 · Açık Gri',
      cad_data: { w: 440, d: 340, h: 280, netM2: 15.0, source: 'CAD Pro v2.0' },
      status: 'open', created_at: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    },
  ],
  proposals: [
    {
      id: 'demo-prop-1', project_id: 'demo-proj-1', provider_id: 'demo-provider-1',
      provider_name: 'Mimar Oğuz Uzun', provider_trade: 'İç Mimar & Anahtar Teslim Tadilat', provider_verified: true,
      price: 62500, duration_days: 6,
      note: 'CAD ölçüleriniz incelendi. 1. sınıf silinebilir RAL 9010 boya, 10mm meşe laminat ve 2700K alüminyum kanallı LED dahil anahtar teslim fiyatımızdır.',
      status: 'pending', created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    },
  ],
  messages: [
    {
      id: 'demo-msg-1', project_id: 'demo-proj-1', sender_id: 'demo-provider-1',
      sender_name: 'Mimar Oğuz Uzun', receiver_id: 'demo-customer-1',
      body: 'Merhaba Selin Hanım, CAD planınızdaki kolon ölçüsünü gördüm. Yarın 14:00’te ücretsiz yerinde keşif yapabiliriz.',
      created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    },
  ],
  reviews: [
    {
      id: 'demo-rev-1', project_id: 'demo-proj-1', reviewer_id: 'demo-customer-1',
      reviewer_name: 'Selin Demir', provider_id: 'demo-provider-1', rating: 5,
      comment: '3B çizimde ne gördüysek birebir aynısını tam gününde teslim ettiler. Çok temiz işçilik.',
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    },
  ],
};

export function readLocalDb() {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(SEED_DATA));
      return structuredClone(SEED_DATA);
    }
    const p = JSON.parse(raw);
    return {
      users: Array.isArray(p.users) ? p.users : SEED_DATA.users,
      projects: Array.isArray(p.projects) ? p.projects : SEED_DATA.projects,
      proposals: Array.isArray(p.proposals) ? p.proposals : SEED_DATA.proposals,
      messages: Array.isArray(p.messages) ? p.messages : SEED_DATA.messages,
      reviews: Array.isArray(p.reviews) ? p.reviews : SEED_DATA.reviews,
    };
  } catch {
    return structuredClone(SEED_DATA);
  }
}

export function writeLocalDb(db) {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
    scheduleCloudPush(220);
    // menü sayaçları gibi dinleyiciler zamanlayıcı yerine bu olayla güncellenir
    window.dispatchEvent(new CustomEvent('lazim-local-change'));
  } catch {}
}

// Bulut ve yerel kayıtları id bazında birleştirir (bulut kaydı önceliklidir)
export function mergeById(remote = [], local = []) {
  const map = new Map();
  (Array.isArray(local) ? local : []).forEach(x => { if (x?.id) map.set(x.id, x); });
  (Array.isArray(remote) ? remote : []).forEach(x => { if (x?.id) map.set(x.id, { ...(map.get(x.id) || {}), ...x }); });
  return [...map.values()];
}

export const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2, 11));
