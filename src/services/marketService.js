import { scheduleCloudPush } from '../lib/cloudSync';
import { MARKET_PRODUCTS } from '../data/marketData';

export const MARKET_STORAGE_KEY = 'lazim_market_v1';

export const ORDER_STEPS = [
  { key: 'placed', label: 'Sipariş Alındı', desc: 'Satıcı onayı bekleniyor' },
  { key: 'preparing', label: 'Hazırlanıyor', desc: 'Ürün paketleniyor / hazırlanıyor' },
  { key: 'shipping', label: 'Kuryede / Yolda', desc: 'Adresinize doğru yola çıktı' },
  { key: 'delivered', label: 'Teslim Edildi', desc: 'Sipariş başarıyla teslim edildi' },
];

export function readMarketState() {
  try {
    const raw = localStorage.getItem(MARKET_STORAGE_KEY);
    if (!raw) return { customProducts: [], cart: [], orders: [], notifications: [] };
    const p = JSON.parse(raw);
    return {
      customProducts: Array.isArray(p.customProducts) ? p.customProducts : [],
      cart: Array.isArray(p.cart) ? p.cart : [],
      orders: Array.isArray(p.orders) ? p.orders : [],
      notifications: Array.isArray(p.notifications) ? p.notifications : [],
    };
  } catch {
    return { customProducts: [], cart: [], orders: [], notifications: [] };
  }
}

export function writeMarketState(next) {
  try {
    localStorage.setItem(MARKET_STORAGE_KEY, JSON.stringify(next));
    scheduleCloudPush(180);
    window.dispatchEvent(new CustomEvent('lazim-cloud-sync', { detail: { local: true } }));
  } catch {}
  return next;
}

export function getAllMarketProducts(state = readMarketState()) {
  return [...(state.customProducts || []), ...MARKET_PRODUCTS];
}

export function pushNotification(state, { title, body, targetRole = 'all', orderId = '' }) {
  const notif = {
    id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    body,
    targetRole,
    orderId,
    read: false,
    createdAt: new Date().toISOString(),
  };
  state.notifications = [notif, ...(state.notifications || [])].slice(0, 40);
  return notif;
}

export function markAllNotificationsRead() {
  const st = readMarketState();
  st.notifications = st.notifications.map(n => ({ ...n, read: true }));
  return writeMarketState(st);
}

export function addSellerProduct(payload, user) {
  const st = readMarketState();
  const prod = {
    id: `prd-user-${Date.now()}`,
    isCustom: true,
    sellerId: user?.id || 'demo-provider-1',
    seller: payload.seller?.trim() || user?.company_name || user?.full_name || 'Doğrulanmış Satıcı',
    city: payload.city || user?.city || 'İstanbul',
    category: payload.category || 'boya',
    name: String(payload.name || '').trim(),
    price: Math.max(10, Number(payload.price) || 0),
    stock: Math.max(1, parseInt(payload.stock, 10) || 20),
    delivery: payload.delivery || 'Aynı Gün · 45 dk',
    installPrice: payload.hasInstall ? Math.max(0, Number(payload.installPrice) || 0) : 0,
    installLabel: payload.hasInstall ? (payload.installLabel?.trim() || 'Usta Montajı Dahil') : '',
    hasRal: !!payload.hasRal,
    rating: 5.0,
    badge: payload.badge?.trim() || 'Yeni Ürün',
    imageUrl: payload.imageUrl || null,
    grad: 'linear-gradient(135deg, #1E293B, #0F766E)',
    emoji: payload.emoji || '📦',
    desc: String(payload.desc || '').trim() || 'Doğrulanmış satıcı güvencesiyle hızlı teslimat.',
    createdAt: new Date().toISOString(),
  };
  st.customProducts = [prod, ...(st.customProducts || [])];
  pushNotification(st, {
    title: 'Yeni Ürün Yayında',
    body: `"${prod.name}" (${prod.price.toLocaleString('tr-TR')} ₺) LAZIM Market vitrinine eklendi.`,
    targetRole: 'all',
  });
  return { product: prod, state: writeMarketState(st) };
}

export function deleteSellerProduct(productId) {
  const st = readMarketState();
  st.customProducts = (st.customProducts || []).filter(p => p.id !== productId);
  return writeMarketState(st);
}

export function addToCart(product, { withInstall = false, ralCode = '' } = {}) {
  const st = readMarketState();
  const key = `${product.id}|${withInstall ? 'ins' : 'std'}|${ralCode || ''}`;
  const existing = st.cart.find(c => c.key === key);
  const unitPrice = Number(product.price) + (withInstall ? Number(product.installPrice || 0) : 0);
  if (existing) {
    existing.qty += 1;
  } else {
    st.cart.push({
      key,
      productId: product.id,
      name: product.name,
      seller: product.seller,
      emoji: product.emoji || '📦',
      imageUrl: product.imageUrl || null,
      delivery: product.delivery,
      basePrice: Number(product.price),
      installPrice: withInstall ? Number(product.installPrice || 0) : 0,
      installLabel: withInstall ? product.installLabel : '',
      withInstall: !!withInstall,
      ralCode: ralCode || '',
      unitPrice,
      qty: 1,
    });
  }
  return writeMarketState(st);
}

export function updateCartQty(key, delta) {
  const st = readMarketState();
  st.cart = st.cart
    .map(c => (c.key === key ? { ...c, qty: c.qty + delta } : c))
    .filter(c => c.qty > 0);
  return writeMarketState(st);
}

export function placeMarketOrder({
  customerName, phone, city, district, address, note,
  invoiceType = 'bireysel', taxNo = '', paymentMethod = 'card',
  cardLast4 = '4242', cardBrand = 'VISA', installment = 1,
}) {
  const st = readMarketState();
  if (!st.cart.length) return { ok: false, state: st };
  const total = st.cart.reduce((s, c) => s + c.unitPrice * c.qty, 0);
  const hasInstall = st.cart.some(c => c.withInstall);
  const orderId = `MKT-2026-${String(Date.now()).slice(-5)}`;
  const order = {
    id: orderId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    customerName: customerName || 'Müşteri',
    phone: phone || '',
    city: city || 'İstanbul',
    district: district || '',
    address: address || '',
    note: note || '',
    invoiceType,
    taxNo,
    paymentMethod,
    cardSummary: paymentMethod === 'card'
      ? `${cardBrand} •••• ${cardLast4} (${installment > 1 ? `${installment} Taksit` : 'Tek Çekim'})`
      : paymentMethod === 'door' ? 'Kapıda Ödeme' : 'Havale / EFT',
    items: st.cart.map(c => ({ ...c })),
    total,
    hasInstall,
    step: 'placed',
    status: 'Sipariş Alındı · Satıcı Onayı Bekleniyor',
    escrowProtected: true,
  };
  st.orders = [order, ...(st.orders || [])];
  st.cart = [];

  pushNotification(st, {
    title: `Siparişiniz Onaylandı (${orderId})`,
    body: `${total.toLocaleString('tr-TR')} ₺ tutarındaki siparişiniz LAZIM Güvenli Havuz korumasıyla satıcıya iletildi.`,
    targetRole: 'customer',
    orderId,
  });
  pushNotification(st, {
    title: `🛒 Yeni Sipariş Geldi (${orderId})`,
    body: `${order.customerName} (${order.district}, ${order.city}) — ${order.items.length} kalem · ${total.toLocaleString('tr-TR')} ₺`,
    targetRole: 'provider',
    orderId,
  });

  writeMarketState(st);
  return { ok: true, order, state: st };
}

export function updateOrderStep(orderId, nextStep) {
  const st = readMarketState();
  const ord = (st.orders || []).find(o => o.id === orderId);
  if (!ord) return { ok: false, state: st };

  const statusMap = {
    placed: 'Sipariş Alındı · Satıcı Onayı Bekleniyor',
    preparing: 'Sipariş Onaylandı · Paketleniyor / Hazırlanıyor',
    shipping: ord.hasInstall ? 'Kurye & Usta Yola Çıktı' : 'Kuryeye / Kargoya Verildi · Yolda',
    delivered: 'Teslim Edildi · İşlem Tamamlandı',
    cancelled: 'İptal Edildi · Tutar İade Edildi',
  };

  ord.step = nextStep;
  ord.status = statusMap[nextStep] || ord.status;
  ord.updatedAt = new Date().toISOString();

  if (nextStep === 'preparing') {
    pushNotification(st, {
      title: `📦 Siparişiniz Hazırlanıyor (${orderId})`,
      body: 'Satıcı siparişinizi onayladı ve paketleme aşamasına geçti.',
      targetRole: 'customer',
      orderId,
    });
  } else if (nextStep === 'shipping') {
    pushNotification(st, {
      title: `🚚 Siparişiniz Yola Çıktı (${orderId})`,
      body: ord.hasInstall ? 'Ürününüz ve montaj ustanız adresinize doğru yola çıktı.' : 'Siparişiniz kuryeye teslim edildi, kısa sürede kapınızda.',
      targetRole: 'customer',
      orderId,
    });
  } else if (nextStep === 'delivered') {
    pushNotification(st, {
      title: `✅ Sipariş Teslim Edildi (${orderId})`,
      body: 'Sipariş teslimatı onaylandı. Güvenli Havuz ödemesi satıcıya aktarıldı.',
      targetRole: 'all',
      orderId,
    });
  } else if (nextStep === 'cancelled') {
    pushNotification(st, {
      title: `Sipariş İptal Edildi (${orderId})`,
      body: 'Sipariş iptal edildi ve Güvenli Havuz blokesi iade edildi.',
      targetRole: 'all',
      orderId,
    });
  }

  return { ok: true, order: ord, state: writeMarketState(st) };
}
