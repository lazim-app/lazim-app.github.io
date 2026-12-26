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
  const key = `persp2:${finishId}:${width}x${height}`;
  if (PATTERN_CACHE.has(key)) return PATTERN_CACHE.get(key);
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  // Kamera perspektifi kaçış noktası (odanın orta-arka ufuk çizgisi)
  const vpX = width * 0.5;
  const vpY = height * 0.28;

  // Perspektif derinlik satır Y koordinatlarını üret (arkada sık, önde geniş)
  const buildPerspRows = (minStep, maxStep) => {
    const rows = [0];
    let y = 0;
    while (y < height) {
      const depthT = Math.max(0, Math.min(1, (y - vpY) / Math.max(1, height - vpY)));
      const dy = minStep + (maxStep - minStep) * (depthT * depthT);
      y += Math.max(3, dy);
      rows.push(Math.min(height, y));
    }
    return rows;
  };

  if (finishId === 'oak' || finishId === 'walnut') {
    const isWalnut = finishId === 'walnut';
    const baseGrad = ctx.createLinearGradient(0, Math.max(0, vpY), 0, height);
    baseGrad.addColorStop(0, isWalnut ? '#63422B' : '#BEA07A');
    baseGrad.addColorStop(1, isWalnut ? '#744F35' : '#CEAA7D');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    const tones = isWalnut
      ? ['#6A472E', '#7A5438', '#5E3E27', '#835C3F', '#724D32']
      : ['#CFA879', '#C39A69', '#D6B388', '#BC9261', '#C9A172'];

    // Perspektifli parke şeritleri: kaçış noktasına yakınsayan dikey derzler + derinlikli yatay sıralar
    const rows = buildPerspRows(Math.max(4, height / 115), Math.max(18, height / 22));
    const colsCount = 14;
    for (let r = 0; r < rows.length - 1; r++) {
      const y0 = rows[r];
      const y1 = rows[r + 1];
      const stagger = (r % 2) * 0.5;
      const t0 = Math.max(0.18, (y0 - vpY * 0.45) / Math.max(1, height - vpY * 0.45));
      const t1 = Math.max(0.2, (y1 - vpY * 0.45) / Math.max(1, height - vpY * 0.45));

      for (let col = -colsCount; col <= colsCount; col++) {
        const uL = ((col + stagger) / (colsCount * 0.52));
        const uR = ((col + 1 + stagger) / (colsCount * 0.52));
        const x0L = vpX + uL * (width * 0.85) * t0;
        const x0R = vpX + uR * (width * 0.85) * t0;
        const x1R = vpX + uR * (width * 0.85) * t1;
        const x1L = vpX + uL * (width * 0.85) * t1;
        if (Math.max(x0R, x1R) < -10 || Math.min(x0L, x1L) > width + 10) continue;

        ctx.fillStyle = tones[Math.abs((col * 13 + r * 7) | 0) % tones.length];
        ctx.beginPath();
        ctx.moveTo(x0L, y0);
        ctx.lineTo(x0R, y0);
        ctx.lineTo(x1R, y1);
        ctx.lineTo(x1L, y1);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isWalnut ? 'rgba(28,14,6,0.22)' : 'rgba(55,32,12,0.16)';
        ctx.lineWidth = Math.max(0.7, 1.3 * t1);
        ctx.stroke();
      }
    }
  } else if (finishId === 'marble') {
    const mGrad = ctx.createLinearGradient(0, Math.max(0, vpY), 0, height);
    mGrad.addColorStop(0, '#EAE7E0');
    mGrad.addColorStop(1, '#F5F3EE');
    ctx.fillStyle = mGrad;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 28; i++) {
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(176,148,112,0.17)' : 'rgba(110,116,126,0.15)';
      ctx.lineWidth = 1.0 + (i % 2) * 0.9;
      ctx.beginPath();
      let x = (i * 79) % width;
      let y = 0;
      ctx.moveTo(x, y);
      for (let s = 0; s < 10; s++) {
        x += ((s * 41 + i * 23) % 110) - 50;
        y += height / 9;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Perspektif büyük boy mermer karolar
    const rows = buildPerspRows(Math.max(10, height / 52), Math.max(46, height / 7.5));
    ctx.strokeStyle = 'rgba(155,150,142,0.34)';
    ctx.lineWidth = 1.2;
    for (const ry of rows) {
      ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(width, ry); ctx.stroke();
    }
    for (let col = -7; col <= 7; col++) {
      const bx = vpX + (col / 3.4) * width * 0.72;
      ctx.beginPath();
      ctx.moveTo(vpX + (bx - vpX) * 0.16, 0);
      ctx.lineTo(bx, height);
      ctx.stroke();
    }
  } else if (finishId === 'terrazzo') {
    ctx.fillStyle = '#E4DDD2';
    ctx.fillRect(0, 0, width, height);
    const chips = ['#B5854E', '#7A7E8C', '#C68B73', '#495057', '#FAF8F5', '#89A083'];
    for (let i = 0; i < 820; i++) {
      ctx.fillStyle = chips[i % chips.length];
      const cx = (i * 97) % width;
      const cy = (i * 151) % height;
      const perspScale = 0.45 + 0.85 * (cy / Math.max(1, height));
      const r = (1.8 + (i % 5)) * perspScale;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + r, cy + r * 0.32);
      ctx.lineTo(cx + r * 0.3, cy + r * 0.82);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const cGrad = ctx.createLinearGradient(0, Math.max(0, vpY), 0, height);
    cGrad.addColorStop(0, '#C5C0B8');
    cGrad.addColorStop(1, '#D4CFC7');
    ctx.fillStyle = cGrad;
    ctx.fillRect(0, 0, width, height);
    const rows = buildPerspRows(Math.max(8, height / 62), Math.max(38, height / 9));
    ctx.strokeStyle = 'rgba(82,78,74,0.28)';
    ctx.lineWidth = 1.4;
    for (const ry of rows) {
      ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(width, ry); ctx.stroke();
    }
    for (let col = -8; col <= 8; col++) {
      const bx = vpX + (col / 4.0) * width * 0.74;
      ctx.beginPath();
      ctx.moveTo(vpX + (bx - vpX) * 0.16, 0);
      ctx.lineTo(bx, height);
      ctx.stroke();
    }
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
