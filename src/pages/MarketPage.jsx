import React from 'react';
import MarketStoreView from '../components/market/MarketStoreView';

// Market'in her bölümü ayrı sekme: Sipariş Ver · Siparişlerim · Ürünlerim · Gelen Siparişler
const HEADS = {
  shop: {
    title: 'Sipariş Ver',
    sub: 'Boya, nalbur, tesisat ve ev ürünlerini ara, sepete ekle, güvenle sipariş ver.',
  },
  orders: {
    title: 'Siparişlerim',
    sub: 'Verdiğin siparişlerin durumu ve teslimat takibi.',
  },
  'seller-products': {
    title: 'Ürünlerim & Ürün Ekle',
    sub: 'Mağazana ürün ekle; eklediğin ürün hemen müşterilerin "Sipariş Ver" ekranında görünür.',
  },
  'seller-orders': {
    title: 'Gelen Siparişler',
    sub: 'Müşterilerden gelen siparişleri onayla, hazırla, yola çıkar.',
  },
};

export default function MarketPage({ view = 'shop' }) {
  const head = HEADS[view] || HEADS.shop;
  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{head.title}</h1>
          <p>{head.sub}</p>
        </div>
      </div>
      <MarketStoreView key={view} view={view} />
    </div>
  );
}
