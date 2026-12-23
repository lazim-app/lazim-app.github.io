// LAZIM Fotoğraftan Yenile — Zemin Doku Motoru & Sürüklenebilir Mobilya/Dekor Katman Çizicisi

export const PHOTO_FLOOR_TEXTURES = [
  { id: 'oak', label: 'Meşe Parke', hex: '#C69D6E' },
  { id: 'walnut', label: 'Ceviz Parke', hex: '#6E4B32' },
  { id: 'marble', label: 'Carrara Mermer', hex: '#F1EFEA' },
  { id: 'terrazzo', label: 'Terrazzo', hex: '#E3DCD1' },
  { id: 'ceramic', label: 'Mat Seramik', hex: '#CFCAC2' },
];

export const PHOTO_DECOR_CATALOG = [
  { type: 'sofa', label: 'Modern Kanepe', emoji: '🛋️', defaultColor: '#4A5568', w: 280, h: 120 },
  { type: 'armchair', label: 'Tasarım Berjer', emoji: '🪑', defaultColor: '#B87654', w: 125, h: 120 },
  { type: 'coffeeTable', label: 'Orta Sehpa', emoji: '🪵', defaultColor: '#B5895A', w: 180, h: 72 },
  { type: 'rug', label: 'Salon Halısı', emoji: '🧶', defaultColor: '#DDD4C6', w: 340, h: 95 },
  { type: 'plant', label: 'Salon Bitkisi', emoji: '🪴', defaultColor: '#4D7352', w: 105, h: 175 },
  { type: 'wallArt', label: 'Mimari Tablo', emoji: '🖼️', defaultColor: '#C59A6B', w: 150, h: 120 },
  { type: 'mirror', label: 'Altın Ayna', emoji: '🪞', defaultColor: '#D5B081', w: 125, h: 125 },
  { type: 'floorLamp', label: 'Lambader', emoji: '💡', defaultColor: '#D5B081', w: 78, h: 210 },
  { type: 'chandelier', label: 'Sarkıt Avize', emoji: '✨', defaultColor: '#D5B081', w: 150, h: 115 },
  { type: 'curtain', label: 'Fon Perde', emoji: '🪟', defaultColor: '#E8E2D7', w: 110, h: 260 },
];

const PATTERN_CACHE = new Map();

export function getFloorTextureImageData(finishId, width, height) {
  const key = `${finishId}:${width}x${height}`;
  if (PATTERN_CACHE.has(key)) return PATTERN_CACHE.get(key);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  if (finishId === 'oak' || finishId === 'walnut') {
    const isWalnut = finishId === 'walnut';
    ctx.fillStyle = isWalnut ? '#6E4B32' : '#C8A070';
    ctx.fillRect(0, 0, width, height);
    const tones = isWalnut
      ? ['#6A472E', '#7A5438', '#5E3E27', '#835C3F', '#724D32']
      : ['#CFA879', '#C39A69', '#D6B388', '#BC9261', '#C9A172'];
    const pw = Math.max(48, Math.round(width / 12));
    const ph = Math.max(14, Math.round(height / 34));
    for (let y = 0; y < height; y += ph) {
      const off = ((Math.floor(y / ph)) % 2) * Math.floor(pw / 2);
      for (let x = -pw; x < width + pw; x += pw) {
        ctx.fillStyle = tones[Math.abs((x * 13 + y * 7) | 0) % tones.length];
        ctx.fillRect(x + off, y, pw - 1.5, ph - 1.2);
        ctx.fillStyle = 'rgba(35,18,8,0.08)';
        ctx.fillRect(x + off, y + ph * 0.35, pw - 2, 1.2);
      }
    }
  } else if (finishId === 'marble') {
    ctx.fillStyle = '#F2F0EB';
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(181,152,115,0.18)' : 'rgba(115,120,128,0.16)';
      ctx.lineWidth = 1.2 + (i % 3);
      ctx.beginPath();
      let x = (i * 73) % width;
      let y = 0;
      ctx.moveTo(x, y);
      for (let s = 0; s < 10; s++) {
        x += ((s * 41 + i * 23) % 110) - 52;
        y += height / 9;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const tile = Math.max(96, Math.round(width / 6));
    ctx.strokeStyle = 'rgba(175,170,162,0.34)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < width; x += tile) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
    for (let y = 0; y < height; y += tile) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
  } else if (finishId === 'terrazzo') {
    ctx.fillStyle = '#E4DDD2';
    ctx.fillRect(0, 0, width, height);
    const chips = ['#B5854E', '#7A7E8C', '#C68B73', '#495057', '#FAF8F5', '#89A083'];
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = chips[i % chips.length];
      const cx = (i * 97) % width;
      const cy = (i * 151) % height;
      const r = 2 + (i % 6);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + r, cy + r * 0.4);
      ctx.lineTo(cx + r * 0.3, cy + r * 1.2);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#CFCAC2';
    ctx.fillRect(0, 0, width, height);
    const tile = Math.max(76, Math.round(width / 8));
    ctx.strokeStyle = 'rgba(85,82,78,0.28)';
    ctx.lineWidth = 2;
    for (let x = 0; x < width; x += tile) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke(); }
    for (let y = 0; y < height; y += tile) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke(); }
  }

  const data = ctx.getImageData(0, 0, width, height).data;
  if (PATTERN_CACHE.size > 10) PATTERN_CACHE.clear();
  PATTERN_CACHE.set(key, data);
  return data;
}

function shadeHex(hex, amt) {
  const clean = String(hex || '#888888').replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp(((n >> 16) & 255) + amt);
  const g = clamp(((n >> 8) & 255) + amt);
  const b = clamp((n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}

export function drawPhotoDecorItem(ctx, item, isSelected = false) {
  const { type, x, y, w, h, scale = 1, rot = 0, flipX = false, color = '#4A5568', opacity = 0.96 } = item;
  const dw = w * scale;
  const dh = h * scale;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.scale(flipX ? -1 : 1, 1);
  ctx.globalAlpha = opacity;

  // Natural grounded contact shadow
  ctx.save();
  ctx.fillStyle = 'rgba(15, 18, 26, 0.22)';
  ctx.filter = 'blur(5px)';
  if (type === 'chandelier') {
    ctx.fillStyle = 'rgba(255, 224, 170, 0.22)';
    ctx.beginPath(); ctx.ellipse(0, dh * 0.22, dw * 0.45, dh * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  } else if (type !== 'wallArt' && type !== 'mirror') {
    ctx.beginPath(); ctx.ellipse(0, dh * 0.46, dw * 0.44, Math.max(7, dh * 0.09), 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  const hw = dw / 2;
  const hh = dh / 2;

  if (type === 'sofa') {
    // Legs
    ctx.fillStyle = '#B5854E';
    ctx.fillRect(-hw + 14, hh - 16, 7, 16);
    ctx.fillRect(hw - 21, hh - 16, 7, 16);
    // Backrest
    ctx.fillStyle = shadeHex(color, -18);
    ctx.beginPath(); ctx.roundRect(-hw + 8, -hh + 4, dw - 16, dh * 0.56, 14); ctx.fill();
    // Base & cushions
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(-hw, -hh + dh * 0.36, dw, dh * 0.48, 12); ctx.fill();
    // Armrests
    ctx.fillStyle = shadeHex(color, 10);
    ctx.beginPath(); ctx.roundRect(-hw, -hh + dh * 0.24, dw * 0.13, dh * 0.58, 10); ctx.fill();
    ctx.beginPath(); ctx.roundRect(hw - dw * 0.13, -hh + dh * 0.24, dw * 0.13, dh * 0.58, 10); ctx.fill();
    // Seat seams
    ctx.strokeStyle = 'rgba(0,0,0,0.14)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-dw * 0.15, -hh + dh * 0.38); ctx.lineTo(-dw * 0.15, hh - 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dw * 0.15, -hh + dh * 0.38); ctx.lineTo(dw * 0.15, hh - 16); ctx.stroke();
    // Accent pillows
    ctx.fillStyle = '#D5B081';
    ctx.beginPath(); ctx.roundRect(-hw + dw * 0.15, -hh + dh * 0.18, dw * 0.14, dh * 0.28, 7); ctx.fill();
    ctx.fillStyle = '#F2EDE4';
    ctx.beginPath(); ctx.roundRect(hw - dw * 0.29, -hh + dh * 0.18, dw * 0.14, dh * 0.28, 7); ctx.fill();
  } else if (type === 'armchair') {
    ctx.fillStyle = '#383A42';
    ctx.fillRect(-hw + 16, hh - 20, 6, 20);
    ctx.fillRect(hw - 22, hh - 20, 6, 20);
    ctx.fillStyle = shadeHex(color, -16);
    ctx.beginPath(); ctx.roundRect(-hw + 10, -hh + 4, dw - 20, dh * 0.58, 16); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(-hw + 4, -hh + dh * 0.42, dw - 8, dh * 0.4, 12); ctx.fill();
    ctx.fillStyle = shadeHex(color, 12);
    ctx.beginPath(); ctx.roundRect(-hw + 2, -hh + dh * 0.32, dw * 0.18, dh * 0.48, 8); ctx.fill();
    ctx.beginPath(); ctx.roundRect(hw - dw * 0.18 - 2, -hh + dh * 0.32, dw * 0.18, dh * 0.48, 8); ctx.fill();
  } else if (type === 'coffeeTable') {
    ctx.fillStyle = '#B5854E';
    ctx.fillRect(-hw + 24, 0, 7, hh - 4);
    ctx.fillRect(hw - 31, 0, 7, hh - 4);
    ctx.fillStyle = shadeHex(color, -18);
    ctx.beginPath(); ctx.ellipse(0, 4, hw, dh * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, -2, hw, dh * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    // Decor book
    ctx.fillStyle = '#1B1D24';
    ctx.fillRect(-20, -10, 32, 12);
  } else if (type === 'rug') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.82, -hh);
    ctx.lineTo(hw * 0.82, -hh);
    ctx.lineTo(hw, hh);
    ctx.lineTo(-hw, hh);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = shadeHex(color, -24);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-hw * 0.65, -hh * 0.55, dw * 0.65, dh * 0.55);
  } else if (type === 'plant') {
    // Ceramic pot
    ctx.fillStyle = '#C98A63';
    ctx.beginPath();
    ctx.moveTo(-hw * 0.42, hh * 0.25);
    ctx.lineTo(hw * 0.42, hh * 0.25);
    ctx.lineTo(hw * 0.3, hh);
    ctx.lineTo(-hw * 0.3, hh);
    ctx.closePath();
    ctx.fill();
    // Stems & foliage
    const leaves = [
      [-18, -hh * 0.42, 22, 34, -0.45],
      [20, -hh * 0.36, 20, 32, 0.5],
      [0, -hh * 0.55, 24, 38, 0.05],
      [-26, -hh * 0.12, 18, 28, -0.75],
      [26, -hh * 0.08, 18, 26, 0.72],
    ];
    leaves.forEach(([lx, ly, rx, ry, a], idx) => {
      ctx.save();
      ctx.translate(lx * (dw / 105), ly);
      ctx.rotate(a);
      ctx.fillStyle = idx % 2 === 0 ? color : shadeHex(color, 18);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * (dw / 105), ry * (dh / 175), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  } else if (type === 'wallArt') {
    ctx.shadowColor = 'rgba(0,0,0,0.24)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
    ctx.fillStyle = '#FAF8F4';
    ctx.fillRect(-hw, -hh, dw, dh);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#22242C';
    ctx.lineWidth = 5;
    ctx.strokeRect(-hw, -hh, dw, dh);
    ctx.fillStyle = color;
    ctx.fillRect(-hw + 14, -hh + 14, dw * 0.42, dh - 28);
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(hw * 0.35, 0, Math.min(dw, dh) * 0.22, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'mirror') {
    const r = Math.min(hw, hh);
    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, '#EBF3FA');
    grad.addColorStop(0.5, '#FFFFFF');
    grad.addColorStop(1, '#CBD5E1');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, r - 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.stroke();
  } else if (type === 'floorLamp') {
    // Base & stem
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, hh - 5, hw * 0.65, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-2.5, -hh + dh * 0.24, 5, dh * 0.72);
    // Warm glow
    const glow = ctx.createRadialGradient(0, -hh + dh * 0.22, 6, 0, -hh + dh * 0.22, dw * 0.9);
    glow.addColorStop(0, 'rgba(255,232,185,0.55)');
    glow.addColorStop(1, 'rgba(255,232,185,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -hh + dh * 0.22, dw * 0.9, 0, Math.PI * 2); ctx.fill();
    // Shade
    ctx.fillStyle = '#FAF5EC';
    ctx.beginPath();
    ctx.moveTo(-hw * 0.55, -hh);
    ctx.lineTo(hw * 0.55, -hh);
    ctx.lineTo(hw * 0.85, -hh + dh * 0.28);
    ctx.lineTo(-hw * 0.85, -hh + dh * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#DDD3C2'; ctx.lineWidth = 1.5; ctx.stroke();
  } else if (type === 'chandelier') {
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -hh); ctx.lineTo(0, 0); ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, hh * 0.2, hw * 0.85, hh * 0.26, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#FFF5DF'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, hh * 0.22, hw * 0.82, hh * 0.23, 0, 0, Math.PI * 2); ctx.stroke();
  } else if (type === 'curtain') {
    ctx.fillStyle = '#B5854E';
    ctx.fillRect(-hw - 6, -hh, dw + 12, 6);
    const folds = 5;
    const fw = dw / folds;
    for (let i = 0; i < folds; i++) {
      ctx.fillStyle = i % 2 === 0 ? color : shadeHex(color, -14);
      ctx.fillRect(-hw + i * fw, -hh + 6, fw + 0.5, dh - 6);
    }
  }

  // Selection outline
  if (isSelected) {
    ctx.strokeStyle = '#D5B081';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(-hw - 6, -hh - 6, dw + 12, dh + 12);
    ctx.setLineDash([]);
  }
  ctx.restore();
}
