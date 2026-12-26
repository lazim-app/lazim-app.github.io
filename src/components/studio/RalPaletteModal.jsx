import React, { useMemo, useState } from 'react';
import { Search, X, Palette } from 'lucide-react';
import { SERIES, RAL_CLASSIC_213, searchRalColors, computeHexLrv, isLuminousRal } from '../../data/ralPalette';

const MODAL_SERIES = [
  { id: 'fav', label: 'Mimari Favoriler' },
  { id: 'all', label: `Tümü (${RAL_CLASSIC_213.length})` },
  ...SERIES.filter((s) => s.id !== 'fav'),
];

export default function RalPaletteModal({ open, onClose, activeHex, activeLabel = '', onSelect }) {
  const [query, setQuery] = useState('');
  const [series, setSeries] = useState('fav');
  const [hoverColor, setHoverColor] = useState(null);

  const results = useMemo(() => searchRalColors(query, series), [query, series]);
  const currentEntry = useMemo(() => {
    const up = String(activeHex || '').toUpperCase();
    return RAL_CLASSIC_213.find((c) => c.hex === up) || {
      ral: activeLabel || up || 'Mevcut',
      name: '',
      hex: /^#[0-9A-F]{6}$/.test(up) ? up : '#EFECE3',
      lrv: computeHexLrv(up || '#EFECE3'),
      luminous: isLuminousRal(up, activeLabel),
    };
  }, [activeHex, activeLabel]);

  if (!open) return null;

  const previewEntry = hoverColor || currentEntry;

  return (
    <div
      className="modal-bg"
      role="dialog"
      aria-modal="true"
      aria-label="RAL Classic Renk Kartelası"
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
      style={{ zIndex: 120 }}
    >
      <div className="modal lz-ral-modal">
        <div className="lz-ral-head">
          <div>
            <h3>RAL Classic Renk Kartelası ({RAL_CLASSIC_213.length})</h3>
            <p>Gerçek kartela farkını yan yana gör, seçtiğin kodu anında yüzeye uygula.</p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Kartelayı kapat" style={{ padding: '6px 8px' }}>
            <X size={16} />
          </button>
        </div>

        {/* Canlı Mevcut ↔ Seçilecek RAL Yan Yana Gerçek Fark Önizleme Şeridi */}
        <div className="lz-ral-compare-strip" aria-label="Gerçek RAL renk farkı önizlemesi">
          <div className="lz-ral-compare-swatches">
            <span className="lz-ral-compare-half" style={{ background: currentEntry.hex }} title={`Mevcut: ${currentEntry.ral}`} />
            <span className="lz-ral-compare-half" style={{ background: previewEntry.hex }} title={`Önizleme: ${previewEntry.ral}`} />
          </div>
          <div className="lz-ral-compare-info">
            <div>
              <small>Mevcut Renk</small>
              <strong>{currentEntry.ral}{currentEntry.name ? ` · ${currentEntry.name}` : ''}</strong>
            </div>
            <span className="lz-ral-compare-arrow">→</span>
            <div>
              <small>{hoverColor ? 'Kartela Önizleme (Saf Referans)' : 'Üzerine gelerek farkı kıyasla'}</small>
              <strong>
                {previewEntry.ral}{previewEntry.name ? ` · ${previewEntry.name}` : ''} · LRV %{previewEntry.lrv}
                {previewEntry.luminous ? ' · Fosforlu' : ''}
              </strong>
            </div>
          </div>
        </div>

        <div className="lz-ral-controls">
          <div className="lz-pro3d-search" style={{ flex: 1 }}>
            <Search size={14} color="#8A8378" />
            <input
              type="text"
              placeholder="RAL kodu, ad veya #HEX ara (ör. 7016, Adaçayı, 9010)…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#8A8378', padding: 0, display: 'grid', placeItems: 'center' }}
                aria-label="Aramayı temizle"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <label className="lz-ral-custom-pick" title="Özel HEX renk seç">
            <Palette size={14} />
            <span>Özel Renk</span>
            <input
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(activeHex || '') ? activeHex : '#EFECE3'}
              onChange={(e) => {
                const hx = e.target.value.toUpperCase();
                onSelect?.({ code: null, ral: null, name: `Özel (${hx})`, label: `Özel (${hx})`, hex: hx });
              }}
            />
          </label>
        </div>

        <div className="lz-ral-series">
          {MODAL_SERIES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={series === s.id ? 'on' : ''}
              onClick={() => setSeries(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="lz-ral-grid" onMouseLeave={() => setHoverColor(null)}>
          {results.map((c) => {
            const isSel = String(activeHex || '').toUpperCase() === c.hex;
            return (
              <button
                key={c.code}
                type="button"
                className={`lz-ral-item ${isSel ? 'on' : ''}`}
                onMouseEnter={() => setHoverColor(c)}
                onFocus={() => setHoverColor(c)}
                onClick={() => {
                  onSelect?.(c);
                  onClose?.();
                }}
              >
                <span className="lz-ral-chip" style={{ background: c.hex }}>
                  {c.luminous && <i className="lz-ral-lum-dot" title="Fosforlu / Floresan Pigment" />}
                </span>
                <div className="lz-ral-meta">
                  <strong>
                    {c.ral}
                    {c.luminous && <em className="lz-ral-lum-tag">Fosforlu</em>}
                  </strong>
                  <span>{c.name}</span>
                  <small>{c.hex} · LRV %{c.lrv}</small>
                </div>
              </button>
            );
          })}
          {results.length === 0 && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '24px 12px', color: '#64748B', fontSize: 13 }}>
              "{query}" için eşleşen RAL rengi bulunamadı.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
