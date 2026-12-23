/* =========================================================
   Lazım — 3B Tasarım Stüdyosu (Three.js)
   Gerçek zamanlı ışık, gölge ve malzemeyle oda; her eşyaya dokunulabilir.
   ========================================================= */
let THREE, OrbitControls, RoundedBoxGeometry, RoomEnvironment;
let EffectComposer = null, RenderPass, GTAOPass, OutputPass;
let libP = null;
function loadLib() {
  return libP ||= (async () => {
    const A = 'three/addons/';
    [THREE, { OrbitControls }, { RoundedBoxGeometry }, { RoomEnvironment }] = await Promise.all([
      import('three'), import(A + 'controls/OrbitControls.js'), import(A + 'geometries/RoundedBoxGeometry.js'), import(A + 'environments/RoomEnvironment.js')]);
    // Ortam kapatma (AO) için son işlem; yüklenemezse sahne yine çalışır
    try {
      [{ EffectComposer }, { RenderPass }, { GTAOPass }, { OutputPass }] = await Promise.all([
        import(A + 'postprocessing/EffectComposer.js'), import(A + 'postprocessing/RenderPass.js'), import(A + 'postprocessing/GTAOPass.js'), import(A + 'postprocessing/OutputPass.js')]);
    } catch (e) { EffectComposer = null; }
  })().catch(e => { libP = null; throw e; });
}

/* ---------- küçük yardımcılar ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function hexShade(hex, amt) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}
function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
function hashStr(str) { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const lum = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) / 255; };
const fmt = n => new Intl.NumberFormat('tr-TR').format(Math.round(n / 500) * 500);
const esc3 = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- prosedürel dokular (canvas) ---------- */
const TEX = new Map();
function cv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function toTex(c, color = true, rep = [1, 1]) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = R3.maxAniso || 4;
  return t;
}
function cached(key, make) { if (!TEX.has(key)) TEX.set(key, make()); return TEX.get(key); }
function blotches(x, w, h, R, n, col, a0, a1, r0, r1) {
  for (let i = 0; i < n; i++) {
    const px = R() * w, py = R() * h, r = r0 + R() * (r1 - r0), a = a0 + R() * (a1 - a0);
    for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, 2 * r, 2 * r);
    }
  }
}
function grain(x, x0, y0, w, h, R, n, horiz = true) {
  for (let k = 0; k < n; k++) {
    x.strokeStyle = R() < .55 ? `rgba(40,22,8,${.04 + R() * .09})` : `rgba(255,240,220,${.03 + R() * .05})`;
    x.lineWidth = .5 + R() * 1.8; x.beginPath();
    const off = R() * (horiz ? h : w), ph = R() * 6, amp = 1 + R() * 3.5;
    for (let s = 0; s <= 24; s++) {
      const t = s / 24;
      if (horiz) x.lineTo(x0 + t * w, y0 + off + Math.sin(t * 7 + ph) * amp + Math.sin(t * 23 + ph * 2) * amp * .3);
      else x.lineTo(x0 + off + Math.sin(t * 7 + ph) * amp, y0 + t * h);
    }
    x.stroke();
  }
}
/* Parke / deck: renkli harita + kabartma */
function texPlank(base, deck) {
  return cached('plank' + base + deck, () => {
    const S = 1024, [c, x] = cv(S), [b, y] = cv(S), R = rng(hashStr(base));
    y.fillStyle = '#8a8a8a'; y.fillRect(0, 0, S, S);
    const rows = deck ? 9 : 10, rh = S / rows;
    for (let r = 0; r < rows; r++) {
      let px = -R() * 500;
      while (px < S) {
        const len = deck ? S + 600 : 260 + R() * 520, tint = (R() - .5) * (deck ? .14 : .2);
        x.fillStyle = hexShade(base, tint); x.fillRect(px, r * rh, len, rh);
        grain(x, px, r * rh, len, rh, R, 22);
        if (R() < .25) { x.fillStyle = 'rgba(60,30,10,.18)'; x.beginPath(); x.ellipse(px + R() * len, r * rh + rh * (.3 + R() * .4), 6 + R() * 8, 3 + R() * 3, 0, 0, 7); x.fill(); }
        x.fillStyle = 'rgba(30,16,6,.45)'; x.fillRect(px, r * rh, 2, rh); y.fillStyle = '#303030'; y.fillRect(px - 1, r * rh, 3, rh);
        px += len;
      }
      const gap = deck ? 7 : 2;
      x.fillStyle = deck ? 'rgba(20,12,6,.85)' : 'rgba(30,16,6,.5)'; x.fillRect(0, r * rh, S, gap);
      y.fillStyle = deck ? '#000' : '#262626'; y.fillRect(0, r * rh, S, gap + 1);
    }
    return { map: toTex(c), bump: toTex(b, false), size: deck ? 2.4 : 2.0 };
  });
}
function texTile(base, size = 4, grout = '#cfcac2', key = '') {
  return cached('tile' + base + size + grout + key, () => {
    const S = 1024, [c, x] = cv(S), [b, y] = cv(S), R = rng(hashStr(base + key)), ts = S / size;
    y.fillStyle = '#9a9a9a'; y.fillRect(0, 0, S, S);
    x.fillStyle = grout; x.fillRect(0, 0, S, S);
    for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) {
      const tint = (R() - .5) * (key === 'zellige' ? .22 : .05);
      x.fillStyle = hexShade(base, tint); x.fillRect(i * ts + 3, j * ts + 3, ts - 6, ts - 6);
      if (key === 'zellige') blotches(x, S, S, R, 2, '255,255,255', .05, .12, ts * .2, ts * .5);
      const g = x.createLinearGradient(i * ts, j * ts, i * ts + ts, j * ts + ts);
      g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(0,0,0,.05)');
      x.fillStyle = g; x.fillRect(i * ts + 3, j * ts + 3, ts - 6, ts - 6);
      y.fillStyle = '#c8c8c8'; y.fillRect(i * ts + 3, j * ts + 3, ts - 6, ts - 6);
    }
    return { map: toTex(c), bump: toTex(b, false), size: 1.2 };
  });
}
function texSubway(base, key = '') {
  return cached('subway' + base + key, () => {
    const W = 1024, H = 512, [c, x] = cv(W, H), [b, y] = cv(W, H), R = rng(hashStr(base + key));
    x.fillStyle = '#d9d4cc'; x.fillRect(0, 0, W, H); y.fillStyle = '#707070'; y.fillRect(0, 0, W, H);
    const tw = W / 6, th = H / 8;
    for (let r = 0; r < 8; r++) for (let i = -1; i < 7; i++) {
      const px = i * tw + (r % 2 ? tw / 2 : 0), py = r * th, tint = (R() - .5) * (key ? .25 : .06);
      x.fillStyle = hexShade(base, tint); x.fillRect(px + 2, py + 2, tw - 4, th - 4);
      const g = x.createLinearGradient(0, py, 0, py + th); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.06)');
      x.fillStyle = g; x.fillRect(px + 2, py + 2, tw - 4, th - 4);
      y.fillStyle = '#d0d0d0'; y.fillRect(px + 2, py + 2, tw - 4, th - 4);
    }
    return { map: toTex(c), bump: toTex(b, false), size: 1.2 };
  });
}
function texMarble(base) {
  return cached('marble' + base, () => {
    const S = 1024, [c, x] = cv(S), R = rng(9);
    x.fillStyle = base; x.fillRect(0, 0, S, S);
    blotches(x, S, S, R, 40, '140,132,122', .03, .09, 60, 220);
    blotches(x, S, S, R, 20, '255,255,255', .05, .14, 60, 200);
    // damarlar: yumuşak, dallanan ve ince — çizgi film çatlağı gibi değil
    x.lineJoin = x.lineCap = 'round';
    const vein = (px, py, ang, len, w, a) => {
      x.beginPath(); x.moveTo(px, py); let dir = ang;
      for (let s = 0; s < len; s++) { dir += (R() - .5) * .35; px += Math.cos(dir) * 9; py += Math.sin(dir) * 9; x.lineTo(px, py); if (w > .7 && R() < .015) vein(px, py, dir + (R() - .5) * 1.4, len * .35, w * .55, a * .8); }
      x.filter = 'blur(6px)'; x.strokeStyle = `rgba(150,140,128,${a * .35})`; x.lineWidth = w * 9; x.stroke();
      x.filter = 'blur(.6px)'; x.strokeStyle = `rgba(118,110,100,${a})`; x.lineWidth = w; x.stroke(); x.filter = 'none';
    };
    for (let v = 0; v < 7; v++) vein(R() * S, -10, Math.PI / 2 + (R() - .5) * .9, 130, .9 + R() * 1.1, .14 + R() * .16);
    return { map: toTex(c), bump: null, size: 2.4 };
  });
}
function texTerrazzo(base) {
  return cached('terr' + base, () => {
    const S = 1024, [c, x] = cv(S), R = rng(5);
    x.fillStyle = base; x.fillRect(0, 0, S, S);
    blotches(x, S, S, R, 30, '120,110,100', .02, .06, 40, 140);
    const cols = ['#C2683F', '#7C8C6E', '#3D3A36', '#E9DCC8', '#B9A58A', '#8C8378', '#D99A6C', '#FFFFFF'];
    for (let i = 0; i < 1700; i++) {
      const r = 1.5 + R() * R() * 13, px = R() * S, py = R() * S;
      x.fillStyle = cols[Math.floor(R() * cols.length)]; x.globalAlpha = .75 + R() * .25;
      x.beginPath(); const k = 5 + Math.floor(R() * 3);
      for (let j = 0; j < k; j++) { const a = j / k * 6.283 + R() * .6, rr = r * (.6 + R() * .5); x.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr); }
      x.closePath(); x.fill();
    }
    x.globalAlpha = 1;
    return { map: toTex(c), bump: null, size: 1.4 };
  });
}
function texConcrete(base) {
  return cached('conc' + base, () => {
    const S = 1024, [c, x] = cv(S), [b, y] = cv(S), R = rng(3);
    x.fillStyle = base; x.fillRect(0, 0, S, S);
    blotches(x, S, S, R, 70, '60,58,55', .03, .1, 40, 240);
    blotches(x, S, S, R, 50, '255,255,255', .03, .08, 30, 200);
    for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * .07})`; x.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 2); }
    y.fillStyle = '#808080'; y.fillRect(0, 0, S, S); blotches(y, S, S, R, 60, '0,0,0', .03, .08, 10, 60);
    return { map: toTex(c), bump: toTex(b, false), size: 3 };
  });
}
function texBrick() {
  return cached('brick', () => {
    const W = 1024, H = 1024, [c, x] = cv(W, H), [b, y] = cv(W, H), R = rng(11);
    x.fillStyle = '#B9AFA2'; x.fillRect(0, 0, W, H); y.fillStyle = '#404040'; y.fillRect(0, 0, W, H);
    const bw = W / 4, bh = H / 14, cols = ['#8E4A33', '#9C5338', '#7E3F2C', '#A35E40', '#6F3A2A', '#8A5039'];
    for (let r = 0; r < 14; r++) for (let i = -1; i < 5; i++) {
      const px = i * bw + (r % 2 ? bw / 2 : 0), py = r * bh;
      x.fillStyle = cols[Math.floor(R() * cols.length)]; x.fillRect(px + 4, py + 4, bw - 8, bh - 8);
      blotches(x, W, H, R, 1, '0,0,0', .05, .15, 10, 40);
      for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,220,200'},${R() * .12})`; x.fillRect(px + 4 + R() * (bw - 8), py + 4 + R() * (bh - 8), 2, 2); }
      y.fillStyle = '#d0d0d0'; y.fillRect(px + 4, py + 4, bw - 8, bh - 8);
    }
    return { map: toTex(c), bump: toTex(b, false), size: 2.2 };
  });
}
/* Mobilya ahşabı: gri tonlu damar (renk, malzeme rengiyle verilir) */
function texGrain() {
  return cached('grain', () => {
    const S = 512, [c, x] = cv(S), R = rng(21);
    x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, S, S);
    for (let k = 0; k < 120; k++) {
      x.strokeStyle = `rgba(0,0,0,${.03 + R() * .08})`; x.lineWidth = .5 + R() * 2; x.beginPath();
      const off = R() * S, ph = R() * 6;
      for (let s = 0; s <= 30; s++) { const t = s / 30; x.lineTo(t * S, off + Math.sin(t * 6.283 * 2 + ph) * 6 + Math.sin(t * 40 + ph) * 1.2); }
      x.stroke();
    }
    return toTex(c, true, [1, 1]);
  });
}
function texFabric() {
  return cached('fabric', () => {
    const S = 256, [c, x] = cv(S), R = rng(31);
    x.fillStyle = '#808080'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < S; i += 2) { x.fillStyle = `rgba(0,0,0,${.05 + R() * .08})`; x.fillRect(0, i, S, 1); x.fillStyle = `rgba(255,255,255,${.04 + R() * .06})`; x.fillRect(i, 0, 1, S); }
    for (let i = 0; i < 1800; i++) { x.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * .12})`; x.fillRect(R() * S, R() * S, 1 + R() * 3, 1); }
    return toTex(c, false, [6, 6]);
  });
}
function texPlaster() {
  return cached('plaster', () => {
    const S = 512, [c, x] = cv(S), R = rng(41);
    x.fillStyle = '#808080'; x.fillRect(0, 0, S, S);
    blotches(x, S, S, R, 120, '0,0,0', .02, .06, 4, 30);
    blotches(x, S, S, R, 120, '255,255,255', .02, .06, 4, 30);
    return toTex(c, false, [3, 2]);
  });
}
function texRug(kind, cols) {
  return cached('rug' + kind + cols.join(), () => {
    const W = 1024, H = 768, [c, x] = cv(W, H), R = rng(hashStr(kind + cols.join()));
    x.fillStyle = cols[0]; x.fillRect(0, 0, W, H);
    if (kind === 'stripe') {
      for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? cols[1] : cols[2]; x.globalAlpha = .75; x.fillRect(0, 70 + i * 70, W, i % 3 === 0 ? 26 : 10); }
      x.globalAlpha = 1;
    } else if (kind === 'pattern') {
      x.strokeStyle = cols[1]; x.lineWidth = 26; x.strokeRect(40, 40, W - 80, H - 80);
      x.strokeStyle = cols[2]; x.lineWidth = 8; x.strokeRect(90, 90, W - 180, H - 180);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const cx = 190 + i * 215, cy = 200 + j * 185; x.fillStyle = (i + j) % 2 ? cols[1] : cols[2];
        x.beginPath(); x.moveTo(cx, cy - 70); x.lineTo(cx + 60, cy); x.lineTo(cx, cy + 70); x.lineTo(cx - 60, cy); x.closePath(); x.fill();
        x.fillStyle = cols[0]; x.beginPath(); x.moveTo(cx, cy - 30); x.lineTo(cx + 25, cy); x.lineTo(cx, cy + 30); x.lineTo(cx - 25, cy); x.closePath(); x.fill();
      }
    } else if (kind === 'round') {
      for (let i = 6; i > 0; i--) { x.fillStyle = cols[i % 3]; x.beginPath(); x.ellipse(W / 2, H / 2, W / 2 * i / 6, H / 2 * i / 6, 0, 0, 7); x.fill(); }
    } else {
      x.strokeStyle = hexShade(cols[0], -.12); x.lineWidth = 18; x.strokeRect(30, 30, W - 60, H - 60);
    }
    for (let i = 0; i < 26000; i++) { x.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * .09})`; x.fillRect(R() * W, R() * H, 1 + R() * 3, 1 + R() * 1.5); }
    return toTex(c);
  });
}
const mixHex = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
function texArt(kind, cols0) {
  return cached('art' + kind + cols0.join(), () => {
    const cols = cols0.map(h => /^#[0-9a-f]{6}$/i.test(h) ? mixHex(h, '#CFC3B2', .38) : h);
    const W = 512, H = 640, [c, x] = cv(W, H), R = rng(hashStr(kind + cols.join()));
    x.fillStyle = '#EFE9DF'; x.fillRect(0, 0, W, H);
    if (kind === 'arch') { x.fillStyle = cols[0]; x.beginPath(); x.arc(W / 2, 330, 150, Math.PI, 0); x.lineTo(W / 2 + 150, 560); x.lineTo(W / 2 - 150, 560); x.fill(); x.fillStyle = cols[1]; x.beginPath(); x.arc(W / 2 + 60, 200, 60, 0, 7); x.fill(); }
    else if (kind === 'sun') { x.fillStyle = cols[1]; x.fillRect(0, 380, W, 260); x.fillStyle = cols[0]; x.beginPath(); x.arc(W / 2, 380, 120, Math.PI, 0); x.fill(); x.strokeStyle = cols[2]; x.lineWidth = 6; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(60, 440 + i * 36); x.lineTo(W - 60, 440 + i * 36); x.stroke(); } }
    else if (kind === 'line') { x.strokeStyle = '#1D1D1D'; x.lineWidth = 4; x.beginPath(); x.moveTo(120, 520); x.bezierCurveTo(60, 300, 260, 260, 250, 140); x.bezierCurveTo(240, 60, 400, 120, 360, 300); x.bezierCurveTo(330, 420, 430, 470, 400, 540); x.stroke(); x.fillStyle = cols[0]; x.beginPath(); x.arc(330, 220, 46, 0, 7); x.fill(); }
    else { for (let i = 0; i < 7; i++) { x.fillStyle = cols[i % cols.length]; x.globalAlpha = .85; x.beginPath(); x.ellipse(80 + R() * 350, 80 + R() * 480, 40 + R() * 90, 30 + R() * 110, R() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; }
    // fırça dokusu ve kâğıt grenı: düz dijital renk yerine baskı hissi
    x.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 900; i++) { x.strokeStyle = `rgba(90,70,50,${R() * .05})`; x.lineWidth = 1 + R() * 3; const sx = R() * W, sy = R() * H; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + (R() - .5) * 60, sy + (R() - .5) * 14); x.stroke(); }
    x.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * .06})`; x.fillRect(R() * W, R() * H, 1, 1); }
    return toTex(c);
  });
}
/* Pencere dışı manzara */
function texView(kind, night) {
  return cached('view' + kind + night, () => {
    const W = 1600, H = 900, [c, x] = cv(W, H), R = rng(kind === 'garden' ? 4 : 8);
    const sky = x.createLinearGradient(0, 0, 0, H);
    if (night) { sky.addColorStop(0, '#0B1430'); sky.addColorStop(.6, '#1E2B55'); sky.addColorStop(1, '#3A3560'); }
    else { sky.addColorStop(0, '#7FB2E6'); sky.addColorStop(.55, '#BFDDF5'); sky.addColorStop(1, '#EAF1F4'); }
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    if (!night) blotches(x, W, H * .5, R, 14, '255,255,255', .25, .55, 60, 160);
    else for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${R() * .8})`; x.fillRect(R() * W, R() * H * .5, 1.5, 1.5); }
    // uzak şehir
    for (let i = 0; i < 26; i++) {
      const w = 40 + R() * 110, h = 120 + R() * 320, px = R() * W, py = H * .78 - h;
      x.fillStyle = night ? '#141A33' : `rgba(150,170,190,${.55 + R() * .3})`; x.fillRect(px, py, w, h + 200);
      for (let wy = py + 12; wy < H * .78; wy += 16) for (let wx = px + 8; wx < px + w - 8; wx += 14) {
        if (night) { if (R() < .45) { x.fillStyle = `rgba(255,${190 + R() * 50},120,${.5 + R() * .5})`; x.fillRect(wx, wy, 7, 8); } }
        else if (R() < .5) { x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(wx, wy, 7, 8); }
      }
    }
    // ağaçlar
    const tc = night ? ['#0E1A16', '#13221C'] : ['#5E8F4E', '#4B7D44', '#6FA05A', '#3F6B3A'];
    const n = kind === 'garden' ? 70 : 40;
    // yapraklar: büyük daireler yerine yüzlerce küçük yaprak kümesi (doğal taç)
    for (let i = 0; i < n; i++) {
      const px = R() * W, py = H * (.62 + R() * .3), r = 40 + R() * 70, base = tc[Math.floor(R() * tc.length)];
      for (let k = 0; k < 70; k++) {
        const a = R() * 6.283, d = Math.sqrt(R()), lx = px + Math.cos(a) * d * r * 1.2, ly = py + Math.sin(a) * d * r * .9;
        x.fillStyle = base; x.globalAlpha = .55 + R() * .45; x.beginPath(); x.arc(lx, ly, 5 + R() * r * .16, 0, 7); x.fill();
        if (!night && R() < .35) { x.fillStyle = 'rgba(235,245,200,.5)'; x.beginPath(); x.arc(lx - 3, ly - 4, 3 + R() * 6, 0, 7); x.fill(); }
      }
      x.globalAlpha = 1;
    }
    x.fillStyle = night ? '#0A100D' : '#4E7A43'; x.fillRect(0, H * .92, W, H * .08);
    // fotoğraf hissi: pencere dışı odak dışı (bulanık) ve gündüz hafif patlamış ışık
    const [c2, x2] = cv(W, H); x2.filter = 'blur(7px)'; x2.drawImage(c, -20, -20, W + 40, H + 40); x2.filter = 'none';
    if (!night) { const hz = x2.createLinearGradient(0, 0, 0, H); hz.addColorStop(0, 'rgba(255,255,255,.28)'); hz.addColorStop(1, 'rgba(255,250,240,.42)'); x2.fillStyle = hz; x2.fillRect(0, 0, W, H); }
    const t = toTex(c2); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
  });
}
function texBlob() {
  return cached('blob', () => {
    const [c, x] = cv(128); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.5, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return t;
  });
}
function texWeave() {
  return cached('weave', () => {
    const S = 256, [c, x] = cv(S); x.fillStyle = '#C9A46E'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < S; i += 16) for (let j = 0; j < S; j += 16) {
      x.fillStyle = ((i + j) / 16) % 2 ? '#B08350' : '#D9B783'; x.fillRect(i + 1, j + 1, 14, 6); x.fillRect(i + 1, j + 9, 6, 6);
    }
    return toTex(c, true, [4, 4]);
  });
}

/* ---------- malzeme fabrikası ---------- */
const MAT = {
  std: (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? .75, metalness: o.m ?? 0, ...o.x }),
  wood: (color, r = .55) => new THREE.MeshStandardMaterial({ color, roughness: r, map: texGrain() }),
  fabric: (color, r = .95) => new THREE.MeshStandardMaterial({ color, roughness: r, bumpMap: texFabric(), bumpScale: .6 }),
  leather: color => new THREE.MeshStandardMaterial({ color, roughness: .48, metalness: 0, bumpMap: texFabric(), bumpScale: .25 }),
  metal: (color, r = .32) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: .85 }),
  gloss: (color, r = .12) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: 0 }),
  glass: (o = .16) => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .03, metalness: 0, transparent: true, opacity: o, envMapIntensity: 1.6, depthWrite: false }),
  glow: (color, i = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i, roughness: .6 }),
  marble: () => new THREE.MeshStandardMaterial({ color: '#ffffff', map: texMarble('#F1EEE9').map, roughness: .18 }),
};
const metalOf = st => st.legs === 'gold' ? '#C9A04A' : st.legs === 'metal' ? '#1E1F22' : null;

/* ---------- geometri yardımcıları ---------- */
const RB = (w, h, d, r = .02, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, s = 24, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
const SP = (r, ws = 24, hs = 16) => new THREE.SphereGeometry(r, ws, hs);
function mk(geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m;
}
function legs(g, mat, w, d, h, ins = .05, r = .018, taper = .7) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(mk(CY(r, r * taper, h, 12), mat, sx * (w / 2 - ins), h / 2, sz * (d / 2 - ins)));
}
function blob(g, w, d, k = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.35, d * 1.35), new THREE.MeshBasicMaterial({ map: texBlob(), transparent: true, depthWrite: false, opacity: .85 * k, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = .003; m.renderOrder = 1; m.userData.noPick = true; g.add(m); return m;
}
function leafGeo(len, wid) {
  const s = new THREE.Shape(); s.moveTo(0, 0);
  s.bezierCurveTo(wid * .95, len * .18, wid * .8, len * .78, 0, len);
  s.bezierCurveTo(-wid * .8, len * .78, -wid * .95, len * .18, 0, 0);
  const g = new THREE.ShapeGeometry(s, 5);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); p.setZ(i, -Math.pow(y / len, 2) * len * .18 + Math.abs(x) * .25); }
  g.computeVertexNormals(); return g;
}
const dummy = () => new THREE.Object3D();

/* ---------- eşya kaydı ---------- */
const PALETTE = {
  fabric: ['#E9E4DC', '#CDBFA9', '#9C8F7B', '#7A8C74', '#4A5A6E', '#2E3440', '#B3603F', '#C9A15A', '#6B3F4A'],
  wood: ['#E6C9A0', '#D2A877', '#B07D4F', '#8A5A35', '#5A3A24', '#2E2520', '#F1EDE6', '#2B2C30'],
  metal: ['#1E1F22', '#C9A04A', '#B9BEC4', '#F2F0EC', '#8A5A3A'],
  cab: ['#F4F2EE', '#E5DCCB', '#A9B39A', '#6E7F6A', '#3E5C76', '#203A6E', '#33363B', '#B07D4F'],
  pot: ['#F1ECE4', '#C7784B', '#2B2D31', '#9C8F7B', '#7A8C74', '#D1A43F'],
  rug: ['#E7E2D9', '#D9C3A0', '#B3603F', '#7A8C74', '#4A5A6E', '#2E3440'],
};
function item(g, meta) {
  g.userData.item = Object.assign({ move: true, rot: true }, meta);
  g.traverse(o => { if (o.isMesh && !o.userData.noPick) o.userData.owner = g; });
  return g;
}
function place(parent, g, x, z, ry = 0, y = 0) { g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; }

/* =========================================================
   Eşyalar
   ========================================================= */
function sofa(c, w = 2.2) {
  const st = c.st, g = new THREE.Group(), D = .95, leather = c.o.style === 'Endüstriyel';
  const f = leather ? MAT.leather(st.fabric) : MAT.fabric(st.fabric), f2 = MAT.fabric(st.fabric2), acc = MAT.fabric(st.accent);
  const klasik = c.o.style === 'Klasik', ins = klasik ? .2 : .17;
  g.add(mk(RB(w, .26, D, .05), f, 0, .3, 0));
  const n = w > 1.9 ? 3 : 2, cw = (w - ins * 2) / n;
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + ins + cw * (i + .5);
    g.add(mk(RB(cw - .015, .17, D - .24, .07, 4), f, x0, .515, .08));
    const bc = mk(RB(cw - .02, .44, .2, .09, 4), f, x0, .78, -D / 2 + .22); bc.rotation.x = -.16; g.add(bc);
  }
  g.add(mk(RB(w, klasik ? .64 : .52, .17, .05), f, 0, klasik ? .66 : .6, -D / 2 + .085));
  for (const s of [-1, 1]) {
    if (klasik) { const a = mk(CY(.12, .12, D, 20), f, s * (w / 2 - .1), .58, 0); a.rotation.x = Math.PI / 2; g.add(a); g.add(mk(RB(.2, .3, D, .04), f, s * (w / 2 - .1), .42, 0)); }
    else g.add(mk(RB(ins + .01, .4, D, .06), f, s * (w / 2 - ins / 2), .46, 0));
  }
  const lm = metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(hexShade(st.wood, -.25));
  legs(g, lm, w - .1, D - .1, .17, .03, st.legs === 'metal' ? .012 : .022);
  [[-w / 2 + .42, f2, -.25], [-w / 2 + .72, acc, -.1], [w / 2 - .45, f2, .2]].forEach(([x, m, r]) => { const p = mk(RB(.42, .4, .13, .07, 4), m, x, .76, -D / 2 + .36); p.rotation.set(-.25, r, r * .4); g.add(p); });
  if (['Bohem', 'İskandinav', 'Japandi'].includes(c.o.style)) { const t = mk(RB(.5, .012, .7, .005), MAT.fabric(st.accent), w / 2 - .45, .605, .06); t.rotation.z = .02; g.add(t); g.add(mk(RB(.5, .3, .012, .005), MAT.fabric(st.accent), w / 2 - .45, .47, .405)); }
  blob(g, w, D);
  return item(g, { key: 'sofa', name: 'Kanepe', desc: `${n === 3 ? '3' : '2'} kişilik, ${leather ? 'deri' : 'keten karışımlı kumaş'} döşeme`, price: [26000 * st.mult, 48000 * st.mult], sw: { label: 'Döşeme', colors: PALETTE.fabric, mats: [f] } });
}
function armchair(c) {
  const st = c.st, g = new THREE.Group(), f = c.o.style === 'Endüstriyel' ? MAT.leather(st.fabric) : MAT.fabric(c.o.style === 'Bohem' ? st.accent : st.fabric2);
  const wd = MAT.wood(st.wood);
  if (['Japandi', 'İskandinav', 'Bohem'].includes(c.o.style)) {
    for (const s of [-1, 1]) { g.add(mk(RB(.05, .55, .8, .02), wd, s * .36, .35, 0)); g.add(mk(RB(.05, .05, .8, .02), wd, s * .36, .6, .02)); }
    g.add(mk(RB(.68, .14, .7, .05, 4), f, 0, .36, .04));
    const b = mk(RB(.66, .5, .14, .06, 4), f, 0, .66, -.3); b.rotation.x = -.2; g.add(b);
  } else {
    g.add(mk(RB(.82, .3, .82, .06), f, 0, .3, 0)); g.add(mk(RB(.62, .14, .62, .06, 4), f, 0, .5, .06));
    g.add(mk(RB(.82, .5, .16, .06), f, 0, .62, -.33));
    for (const s of [-1, 1]) g.add(mk(RB(.12, .36, .82, .05), f, s * .35, .5, 0));
    legs(g, metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(hexShade(st.wood, -.25)), .74, .74, .15, .03, .016);
  }
  blob(g, .8, .8);
  return item(g, { key: 'arm', name: 'Berjer', desc: 'Okuma köşesi için tek kişilik koltuk', price: [9000 * st.mult, 18000 * st.mult], sw: { label: 'Kumaş', colors: PALETTE.fabric, mats: [f] } });
}
function coffeeTable(c) {
  const st = c.st, g = new THREE.Group(), round = ['İskandinav', 'Bohem', 'Japandi'].includes(c.o.style), isMarble = c.o.style === 'Klasik' || c.o.style === 'Modern';
  const top = isMarble ? MAT.marble() : MAT.wood(st.wood, .45);
  const lm = metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(hexShade(st.wood, -.15));
  if (round) {
    g.add(mk(CY(.5, .5, .045, 48), top, 0, .4, 0));
    if (c.o.style === 'Japandi') g.add(mk(CY(.32, .32, .36, 40), MAT.wood(hexShade(st.wood, -.1)), 0, .19, 0));
    else for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; const l = mk(CY(.022, .015, .4, 10), lm, Math.cos(a) * .32, .2, Math.sin(a) * .32); l.rotation.set(Math.sin(a) * .1, 0, -Math.cos(a) * .1); g.add(l); }
  } else {
    g.add(mk(RB(1.15, .045, .62, .01), top, 0, .4, 0));
    if (st.legs === 'metal' || st.legs === 'gold') { for (const s of [-1, 1]) { g.add(mk(BX(.03, .38, .03), lm, s * .52, .19, -.27)); g.add(mk(BX(.03, .38, .03), lm, s * .52, .19, .27)); g.add(mk(BX(.03, .03, .57), lm, s * .52, .02, 0)); } }
    else legs(g, lm, 1.1, .58, .38, .06, .022);
  }
  const bk = ['#2E3440', '#B3603F', '#E9E4DC', '#7A8C74'];
  for (let i = 0; i < 3; i++) { const b = mk(BX(.26 - i * .02, .035, .19 - i * .01), MAT.std(bk[i], { r: .8 }), round ? -.18 : -.3, .44 + i * .036, .02); b.rotation.y = i * .2 - .1; g.add(b); }
  g.add(mk(SP(.07, 20, 14), MAT.gloss(hexShade(st.accent, .2), .25), round ? .16 : .28, .49, -.04));
  blob(g, round ? 1 : 1.15, round ? 1 : .62, .8);
  return item(g, { key: 'ct', name: 'Orta sehpa', desc: `${round ? 'Yuvarlak' : 'Dikdörtgen'} tabla, ${isMarble ? 'mermer' : 'masif ahşap'} yüzey`, price: [4500 * st.mult, 12000 * st.mult], sw: { label: 'Tabla', colors: PALETTE.wood, mats: [top] } });
}
function sideTable(c) {
  const st = c.st, g = new THREE.Group(), w = MAT.wood(st.wood, .5);
  g.add(mk(CY(.24, .24, .035, 36), w, 0, .55, 0)); g.add(mk(CY(.03, .03, .53, 12), metalOf(st) ? MAT.metal(metalOf(st)) : w, 0, .27, 0)); g.add(mk(CY(.16, .17, .02, 30), w, 0, .01, 0));
  blob(g, .5, .5, .7);
  return item(g, { key: 'side', name: 'Yan sehpa', desc: 'Kanepe yanı için küçük sehpa', price: [1800, 4500], sw: { label: 'Ahşap', colors: PALETTE.wood, mats: [w] } });
}
function lampLight(g, x, y, z, i = 9, dist = 6) {
  const L = new THREE.PointLight('#FFC27A', 0, dist, 2); L.position.set(x, y, z); g.add(L); g.userData.lights = (g.userData.lights || []).concat(L); g.userData.li = i; return L;
}
function lampToggle(g, shades) {
  return {
    labels: ['Işığı aç', 'Işığı kapat'], on: false, light: true,
    set(on) { this.on = on; (g.userData.lights || []).forEach(L => L.intensity = on ? g.userData.li : 0); shades.forEach(m => { m.emissiveIntensity = on ? (m.userData.onI ?? 1.2) : (m.userData.offI ?? .05); }); },
  };
}
function floorLamp(c) {
  const st = c.st, g = new THREE.Group(), mm = MAT.metal(metalOf(st) || '#1E1F22');
  g.add(mk(CY(.15, .16, .025, 30), mm, 0, .013, 0)); g.add(mk(CY(.012, .012, 1.45, 10), mm, 0, .74, 0));
  const shade = MAT.std('#F4EBDD', { r: .9, x: { emissive: '#FFD9A8', emissiveIntensity: .05, side: THREE.DoubleSide } }); shade.userData.onI = 1.4;
  g.add(mk(CY(.17, .23, .3, 32, true), shade, 0, 1.52, 0, false));
  lampLight(g, 0, 1.45, 0, 10);
  blob(g, .35, .35, .6);
  return item(g, { key: 'fl', name: 'Lambader', desc: 'Keten abajurlu, sıcak beyaz ışık', price: [2500, 7000], tog: lampToggle(g, [shade]), sw: { label: 'Gövde', colors: PALETTE.metal, mats: [mm] } });
}
function tableLamp(c, h = .5) {
  const st = c.st, g = new THREE.Group(), base = MAT.gloss(c.o.style === 'Bohem' ? '#C7784B' : c.o.style === 'Japandi' ? '#3B3833' : '#EDE6D6', .3);
  g.add(mk(SP(.09, 24, 16), base, 0, .1, 0)); g.add(mk(CY(.012, .012, .2, 8), MAT.metal('#C9A04A'), 0, .27, 0));
  const shade = MAT.std('#F4EBDD', { r: .9, x: { emissive: '#FFD9A8', emissiveIntensity: .05, side: THREE.DoubleSide } }); shade.userData.onI = 1.5;
  g.add(mk(CY(.1, .15, .2, 30, true), shade, 0, h - .08, 0, false));
  lampLight(g, 0, h - .12, 0, 5, 4);
  return item(g, { key: 'tl', name: 'Masa lambası', desc: 'Seramik gövde, kumaş abajur', price: [1200, 3500], move: true, rot: true, tog: lampToggle(g, [shade]), sw: { label: 'Gövde', colors: ['#EDE6D6', '#C7784B', '#3B3833', '#7A8C74', '#4A5A6E'], mats: [base] } });
}
function pendant(c, kind, drop = .7) {
  const st = c.st, g = new THREE.Group(), H = c.H, y = H - drop, cord = MAT.std('#1a1a1a');
  g.add(mk(CY(.004, .004, drop, 6), cord, 0, H - drop / 2, 0, false)); g.add(mk(CY(.05, .05, .02, 16), MAT.metal('#1E1F22'), 0, H - .01, 0, false));
  let shades = [], nm = 'Sarkıt lamba';
  const glowM = (col = '#FFF4E0') => { const m = MAT.std(col, { r: .4, x: { emissive: '#FFE2B8', emissiveIntensity: .08 } }); m.userData.onI = 2.2; m.userData.offI = .08; shades.push(m); return m; };
  if (kind === 'globe') { g.add(mk(SP(.17, 32, 24), glowM(), 0, y - .14, 0, false)); nm = 'Opal küre sarkıt'; }
  else if (kind === 'paper') {
    const pr = .19, py = y - .22, p = mk(SP(pr, 32, 24), glowM('#FBF6EC'), 0, py, 0, false); p.scale.y = 1.1; g.add(p);
    const rib = glowM('#F1E6D2'); // bambu kaburgalar (ışıkla birlikte hafif parlar)
    for (let i = 1; i < 6; i++) { const t = -1 + i / 3, rr = pr * Math.sqrt(1 - t * t) + .002; g.add(mk(new THREE.TorusGeometry(rr, .0014, 4, 48), rib, 0, py + t * pr * 1.1, 0, false).rotateX(Math.PI / 2)); }
    nm = 'Kâğıt abajur';
  }
  else if (kind === 'dome' || kind === 'cone') {
    const mm = MAT.metal(kind === 'cone' ? '#1E1F22' : (st.metal || '#16171A'), .4); mm.side = THREE.DoubleSide;
    if (kind === 'dome') { const d = mk(new THREE.SphereGeometry(.22, 32, 16, 0, 6.283, 0, Math.PI / 2), mm, 0, y - .2, 0, false); g.add(d); }
    else g.add(mk(CY(.03, .2, .28, 32, true), mm, 0, y - .14, 0, false));
    g.add(mk(SP(.05, 16, 12), glowM(), 0, y - .22, 0, false)); nm = kind === 'dome' ? 'Metal kubbe sarkıt' : 'Endüstriyel konik sarkıt';
  } else if (kind === 'rattan') {
    const m = new THREE.MeshStandardMaterial({ map: texWeave(), roughness: .9, side: THREE.DoubleSide, emissive: '#FFB45E', emissiveIntensity: .05 }); m.userData.onI = .6; shades.push(m);
    g.add(mk(new THREE.SphereGeometry(.3, 32, 16, 0, 6.283, 0, Math.PI * .62), m, 0, y - .25, 0, false)); g.add(mk(SP(.05), glowM(), 0, y - .3, 0, false)); nm = 'Hasır sarkıt';
  } else if (kind === 'chandelier') {
    const gold = MAT.metal('#C9A04A', .28); g.add(mk(CY(.015, .015, .5, 8), gold, 0, y - .1, 0, false)); g.add(mk(SP(.06), gold, 0, y - .36, 0, false));
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, r = .34; const arm = mk(new THREE.TorusGeometry(r / 2, .01, 6, 16, Math.PI), gold, Math.cos(a) * r / 2, y - .36, Math.sin(a) * r / 2, false); arm.rotation.set(Math.PI / 2, 0, -a); g.add(arm);
      g.add(mk(CY(.025, .02, .04, 10), gold, Math.cos(a) * r, y - .34, Math.sin(a) * r, false)); g.add(mk(CY(.01, .01, .08, 8), glowM('#FFF6E6'), Math.cos(a) * r, y - .28, Math.sin(a) * r, false)); }
    nm = 'Kristal avize';
  }
  lampLight(g, 0, y - .35, 0, kind === 'chandelier' ? 16 : 12, 8);
  return item(g, { key: 'pend', name: nm, desc: 'Tavan aydınlatması, ısınmayan LED ampul', price: kind === 'chandelier' ? [12000, 30000] : [1500, 6500], move: true, rot: true, ceil: true, tog: lampToggle(g, shades) });
}
function rug(c, w, d, kind, cols, round = false) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map: texRug(kind, cols), roughness: 1, bumpMap: texFabric(), bumpScale: 1 });
  const r = mk(round ? CY(w / 2, w / 2, .012, 64) : RB(w, .012, d, .004, 1), m, 0, .006, 0, false); if (round) r.scale.z = d / w; g.add(r);
  return item(g, { key: 'rug', name: 'Halı', desc: `${(w * 100).toFixed(0)}×${(d * 100).toFixed(0)} cm, el dokuması`, price: [w * d * 1400, w * d * 3200], sw: { label: 'Zemin rengi', colors: PALETTE.rug, mats: [m], rug: { kind, cols } } });
}
function wallArt(c, w, h, kind) {
  const st = c.st, g = new THREE.Group(), fr = MAT.wood(st.frame || st.wood, .5);
  g.add(mk(BX(w, h, .035), fr, 0, 0, 0)); g.add(mk(BX(w - .06, h - .06, .01), MAT.std('#F5F1EA', { r: .9 }), 0, 0, .016));
  const p = mk(new THREE.PlaneGeometry(w - .14, h - .14), new THREE.MeshStandardMaterial({ map: texArt(kind, [st.accent, st.fabric2, st.wood]), roughness: .9 }), 0, 0, .022, false); g.add(p);
  return item(g, { key: 'art', name: 'Tablo', desc: 'Çerçeveli baskı, cam korumalı', price: [1500, 6000], move: true, rot: true, wall: 'back', sw: { label: 'Çerçeve', colors: PALETTE.wood.concat('#C9A04A'), mats: [fr] } });
}
function books(g, x, y, z, w, R, cols = ['#2E3440', '#B3603F', '#E9E4DC', '#7A8C74', '#C9A15A', '#4A5A6E', '#8A5A35', '#D6CFC4']) {
  let px = x - w / 2;
  while (px < x + w / 2 - .03) {
    const bw = .02 + R() * .025, bh = .18 + R() * .1, b = mk(BX(bw, bh, .17 + R() * .04), MAT.std(cols[Math.floor(R() * cols.length)], { r: .85 }), px + bw / 2, y + bh / 2, z);
    if (R() < .08) { b.rotation.z = .25; b.position.y -= .01; }
    g.add(b); px += bw + .002; if (R() < .12) px += .06;
  }
}
function shelf(c, w = 1.2, h = 1.9) {
  const st = c.st, g = new THREE.Group(), wd = MAT.wood(st.wood, .55), R = rng(7);
  for (const s of [-1, 1]) g.add(mk(BX(.03, h, .32), wd, s * (w / 2 - .015), h / 2, 0));
  for (let i = 0; i < 5; i++) { const y = .04 + i * (h - .06) / 4; g.add(mk(BX(w - .06, .03, .32), wd, 0, y, 0)); if (i < 4) { if (i === 2) { g.add(mk(SP(.07), MAT.gloss('#E9E4DC', .2), -.25, y + .09, 0)); books(g, .2, y + .015, 0, .5, R); } else books(g, 0, y + .015, 0, w - .2, R); } }
  g.add(mk(BX(w, h, .01), MAT.wood(hexShade(st.wood, -.08)), 0, h / 2, -.155));
  blob(g, w, .35, .7);
  return item(g, { key: 'shelf', name: 'Kitaplık', desc: `${Math.round(w * 100)} cm, masif ahşap raflı`, price: [6000, 15000], sw: { label: 'Ahşap', colors: PALETTE.wood, mats: [wd] } });
}
function sideboard(c, w = 1.6) {
  const st = c.st, g = new THREE.Group(), wd = MAT.wood(c.o.style === 'Modern' ? '#2B2C30' : st.wood, .5);
  g.add(mk(RB(w, .55, .42, .01), wd, 0, .43, 0));
  const lm = metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(hexShade(st.wood, -.2)); legs(g, lm, w - .06, .38, .16, .04, .016);
  for (let i = 0; i < 4; i++) g.add(mk(BX(.003, .5, .005), MAT.std('#000', { r: 1 }), -w / 2 + w / 4 * i + (i ? 0 : .002), .43, .212));
  g.add(mk(CY(.07, .05, .28, 20), MAT.gloss(hexShade(st.accent, .1), .25), -w / 2 + .3, .85, 0));
  for (let i = 0; i < 3; i++) { const b = mk(BX(.08, .3, .025), MAT.std(['#E9E4DC', '#2E3440', '#B3603F'][i], { r: .8 }), w / 2 - .4 + i * .09, .87, -.08); b.rotation.z = i === 2 ? -.2 : 0; g.add(b); }
  blob(g, w, .42, .7);
  return item(g, { key: 'sb', name: 'Konsol', desc: 'Kapaklı depolamalı alçak dolap', price: [8000 * st.mult, 19000 * st.mult], sw: { label: 'Gövde', colors: PALETTE.wood, mats: [wd] } });
}

/* ---------- Bitkiler ---------- */
function plant(c, type = 'fig', h = 1.5, potCol, seed = 1) {
  const g = new THREE.Group(), R = rng(seed * 97 + type.length), pc = potCol || (c.o.style === 'Bohem' ? '#C7784B' : c.o.style === 'Modern' || c.o.style === 'Endüstriyel' ? '#2B2D31' : '#F1ECE4');
  const pr = type === 'olive' ? .26 : clamp(h * .12, .12, .22), ph = pr * 1.3;
  const potM = c.o.style === 'Bohem' ? new THREE.MeshStandardMaterial({ map: texWeave(), roughness: .9, color: '#ffffff' }) : MAT.std(pc, { r: .55 });
  g.add(mk(CY(pr, pr * .78, ph, 32), potM, 0, ph / 2, 0)); g.add(mk(CY(pr * .93, pr * .93, .02, 24), MAT.std('#3B2A1E', { r: 1 }), 0, ph - .03, 0, false));
  const greens = type === 'olive' ? ['#8FA37E', '#A4B593', '#7E9470', '#B3C1A2'] : ['#3F7A45', '#2F6B3A', '#4E8B4F', '#5C9A57', '#2A5E35'];
  const add = (geo, n, place) => {
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .62, side: THREE.DoubleSide }), n), d = dummy(), col = new THREE.Color();
    for (let i = 0; i < n; i++) { place(d, i); d.updateMatrix(); im.setMatrixAt(i, d.matrix); col.set(greens[Math.floor(R() * greens.length)]); im.setColorAt(i, col); }
    im.castShadow = true; im.receiveShadow = true; g.add(im); return im;
  };
  const trunk = MAT.std('#6B5440', { r: .9 });
  const top = ph;
  if (type === 'fig') {
    g.add(mk(CY(.015, .022, h * .75, 8), trunk, 0, top + h * .37, 0));
    add(leafGeo(.26, .13), 34, (d, i) => { const t = i / 34, y = top + h * (.32 + t * .68), a = i * 2.4; d.position.set(Math.cos(a) * .04, y, Math.sin(a) * .04); d.rotation.set(-(.5 + R() * .7), a, 0, 'YXZ'); d.scale.setScalar(.75 + R() * .5); });
  } else if (type === 'snake') {
    add(leafGeo(h * .85, .05), 16, (d, i) => { const a = i * 2.4; d.position.set(Math.cos(a) * .06 * R(), top - .02, Math.sin(a) * .06 * R()); d.rotation.set(-(.05 + R() * .2), a, 0, 'YXZ'); d.scale.set(1, .6 + R() * .45, 1); });
  } else if (type === 'bush' || type === 'flowers') {
    add(leafGeo(.2, .11), 46, (d, i) => { const a = i * 2.4, rr = R() * .12; d.position.set(Math.cos(a) * rr, top + R() * h * .5, Math.sin(a) * rr); d.rotation.set(-(.3 + R() * 1), a, 0, 'YXZ'); d.scale.setScalar(.6 + R() * .6); });
    if (type === 'flowers') { const fc = ['#F2B5C4', '#FFFFFF', '#F4C542', '#E86A5A']; const im = new THREE.InstancedMesh(SP(.03, 10, 8), MAT.std('#fff', { r: .7 }), 18), d = dummy(), col = new THREE.Color(); for (let i = 0; i < 18; i++) { const a = R() * 6.283, rr = R() * .16; d.position.set(Math.cos(a) * rr, top + h * (.35 + R() * .3), Math.sin(a) * rr); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, col.set(fc[i % 4])); } g.add(im); }
  } else if (type === 'olive') {
    g.add(mk(CY(.03, .045, h * .5, 10), trunk, 0, top + h * .25, 0));
    for (let b = 0; b < 4; b++) { const a = b * 1.6, br = mk(CY(.012, .02, h * .35, 6), trunk, Math.cos(a) * .08, top + h * .55, Math.sin(a) * .08); br.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); g.add(br); }
    add(leafGeo(.075, .016), 420, (d, i) => { const u = R() * 6.283, v = Math.acos(2 * R() - 1), rr = .32 * Math.cbrt(R()); d.position.set(Math.sin(v) * Math.cos(u) * rr * 1.2, top + h * .78 + Math.cos(v) * rr * .8, Math.sin(v) * Math.sin(u) * rr * 1.2); d.rotation.set(R() * 6, R() * 6, R() * 6); });
  } else if (type === 'palm') {
    for (let f = 0; f < 9; f++) {
      const a = f / 9 * 6.283 + R() * .4, len = h * (.55 + R() * .3), lift = .9 + R() * .5;
      const stemPts = []; for (let s = 0; s <= 10; s++) { const t = s / 10; stemPts.push(new THREE.Vector3(Math.cos(a) * t * len * .36, top + Math.sin(t * Math.PI * .55) * len * lift * .85 - t * t * .18, Math.sin(a) * t * len * .36)); }
      const curve = new THREE.CatmullRomCurve3(stemPts); g.add(mk(new THREE.TubeGeometry(curve, 10, .006, 5), MAT.std('#5C7A3E', { r: .8 }), 0, 0, 0, false));
      add(leafGeo(.2, .022), 26, (d, i) => { const t = .15 + (i >> 1) / 13 * .85, p = curve.getPoint(t), side = i % 2 ? 1 : -1; d.position.copy(p); d.rotation.set(-1.1, a + side * 1.25, 0, 'YXZ'); d.scale.setScalar(1 - t * .5); });
    }
  } else if (type === 'trail') {
    for (let v = 0; v < 7; v++) { const a = v / 7 * 6.283, L = .3 + R() * .5; add(leafGeo(.06, .05), 10, (d, i) => { const t = i / 10; d.position.set(Math.cos(a) * (pr + .02 + t * .05), top - t * L, Math.sin(a) * (pr + .02 + t * .05)); d.rotation.set(R() * 3, a, R() * 2); }); }
  }
  blob(g, pr * 2.4, pr * 2.4, .7);
  const names = { fig: 'Keman yapraklı incir', snake: 'Paşa kılıcı', bush: 'Yeşil bitki', flowers: 'Çiçekli bitki', olive: 'Zeytin ağacı', palm: 'Areka palmiyesi', trail: 'Sarmaşık' };
  return item(g, { key: 'plant', name: names[type] || 'Bitki', desc: 'Saksısıyla birlikte, bakımı kolay', price: type === 'olive' ? [2500, 6500] : [700, 3200], sw: { label: 'Saksı', colors: PALETTE.pot, mats: [potM] } });
}

/* ---------- Pencere, perde, kapı ---------- */
function windowFrame(c, w, h, frameCol) {
  const g = new THREE.Group(), fm = MAT.std(frameCol, { r: .5 }), t = .05;
  g.add(mk(BX(w + .1, t, .14), fm, 0, -h / 2 - t / 2, .02)); g.add(mk(BX(w + .1, t, .12), fm, 0, h / 2 + t / 2, 0));
  for (const s of [-1, 1]) g.add(mk(BX(t, h + .1, .12), fm, s * (w / 2 + t / 2), 0, 0));
  g.add(mk(BX(.035, h, .06), fm, 0, 0, 0)); g.add(mk(BX(w, .035, .06), fm, 0, h * .18, 0));
  g.add(mk(BX(w + .24, .035, .26), MAT.std('#F2EFEA', { r: .4 }), 0, -h / 2 - .06, .09));
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MAT.glass(.1)); gl.userData.noPick = true; g.add(gl);
  g.traverse(o => { if (o.isMesh) o.userData.noPick = true; });
  g.userData._fm = fm;
  return g;
}
function curtains(c, w, h, heavy, col) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, roughness: 1, side: THREE.DoubleSide, transparent: !heavy, opacity: heavy ? 1 : .72, bumpMap: texFabric(), bumpScale: .5 });
  const panel = (pw) => { const geo = new THREE.PlaneGeometry(pw, h, 60, 8), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x / pw * Math.PI * 9) * .035 * (heavy ? 1.2 : .8) + (1 - (y + h / 2) / h) * .02); } geo.computeVertexNormals(); return geo; };
  const pw = heavy ? .42 : .34, panels = [], closeS = (w / 2 + .26) / pw;
  for (const s of [-1, 1]) { const pv = new THREE.Group(); pv.position.set(s * (w / 2 + .26), 0, 0); const msh = mk(panel(pw), m, -s * pw / 2, 0, 0); msh.castShadow = true; pv.add(msh); g.add(pv); panels.push(pv); }
  const rod = mk(CY(.012, .012, w + .62, 10), MAT.metal(c.st.legs === 'gold' ? '#C9A04A' : '#1E1F22'), 0, h / 2 + .04, .02); rod.rotation.z = Math.PI / 2; rod.userData.noPick = true; g.add(rod);
  const it = item(g, { key: 'curt', name: heavy ? 'Fon perde' : 'Tül perde', desc: heavy ? 'Kadife, ışık geçirmez astarlı' : 'Keten tül, gün ışığını yumuşatır', price: [w * 2200, w * 4800], move: true, rot: true, wall: 'left', sw: { label: 'Kumaş', colors: ['#F4F1EA', '#E8DCC8', '#C9B08E', '#8E9C86', '#3E4A5C', '#7A2E3A'], mats: [m] } });
  it.userData.item.tog = { labels: ['Perdeyi kapat', 'Perdeyi aç'], on: false, set(on, anim) { this.on = on; panels.forEach(pv => anim(pv.scale, 'x', on ? closeS : 1, 750)); } };
  rod.userData.owner = g;
  return it;
}

/* =========================================================
   Oda kabuğu: duvar, zemin, tavan, pencere ve ışık
   ========================================================= */
function wallShape(w, h, holes) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  holes.forEach(([cx, cy, hw, hh]) => { const p = new THREE.Path(); p.moveTo(cx - hw / 2, cy - hh / 2); p.lineTo(cx - hw / 2, cy + hh / 2); p.lineTo(cx + hw / 2, cy + hh / 2); p.lineTo(cx + hw / 2, cy - hh / 2); p.lineTo(cx - hw / 2, cy - hh / 2); s.holes.push(p); });
  const g = new THREE.ShapeGeometry(s); const uv = g.attributes.uv, pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + w / 2), pos.getY(i));
  return g;
}
/* ---------- taşınabilir pencere ve kapılar (4 duvar tam destek) ---------- */
function winHoles(c, side) { return c.win.filter(w => w[0] === side).map(w => [(side === 'left' || side === 'front') ? -w[1] : w[1], w[2] + w[4] / 2, w[3], w[4]]); }
function refreshWalls(c) {
  Object.entries(c.wallMesh || {}).forEach(([side, m]) => { m.geometry.dispose(); m.geometry = wallShape(m.userData.len, c.H, winHoles(c, side)); });
}
function placeOp(c, g) {
  const { W, D } = c, op = g.userData.op;
  if (op.kind === 'win') {
    const [side, cx, y0, , hh] = op.w, y = y0 + hh / 2, v = op.v;
    const ry = side === 'left' ? Math.PI / 2 : side === 'right' ? -Math.PI / 2 : side === 'front' ? Math.PI : 0;
    g.rotation.set(0, ry, 0); v.rotation.set(0, ry, 0); v.userData.side = side;
    if (side === 'back') { g.position.set(cx, y, -D / 2); v.position.set(cx, y + .3, -D / 2 - 3.2); }
    if (side === 'front') { g.position.set(cx, y, D / 2); v.position.set(cx, y + .3, D / 2 + 3.2); }
    if (side === 'left') { g.position.set(-W / 2, y, cx); v.position.set(-W / 2 - 3.2, y + .3, cx); }
    if (side === 'right') { g.position.set(W / 2, y, cx); v.position.set(W / 2 + 3.2, y + .3, cx); }
    const ct = op.curt; // pencereye bağlı perde de birlikte gelir
    if (ct) {
      ct.rotation.y = ry; const cy = y + (op.curtDy || 0);
      if (side === 'back') ct.position.set(cx, cy, -D / 2 + .07);
      else if (side === 'front') ct.position.set(cx, cy, D / 2 - .07);
      else ct.position.set(side === 'left' ? -W / 2 + .07 : W / 2 - .07, cy, cx);
    }
  } else {
    const d = op.d;
    if (d.side === 'back') { g.position.set(d.pos, 0, -D / 2 + .02); g.rotation.set(0, 0, 0); }
    if (d.side === 'front') { g.position.set(d.pos, 0, D / 2 - .02); g.rotation.set(0, Math.PI, 0); }
    if (d.side === 'left') { g.position.set(-W / 2 + .02, 0, d.pos); g.rotation.set(0, Math.PI / 2, 0); }
    if (d.side === 'right') { g.position.set(W / 2 - .02, 0, d.pos); g.rotation.set(0, -Math.PI / 2, 0); }
  }
}
// imlecin baktığı duvar noktası (4 duvarın tamamı — içeriden görünenler)
function wallHit(ev) {
  const c = R3.c; if (!c?.wallMesh) return null;
  const { W, D, H } = c, r = R3.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  const rc = ray(); rc.setFromCamera(v, R3.camera); const o = rc.ray.origin, d = rc.ray.direction, cam = R3.camera.position;
  let best = null;
  const test = (side, axis, val, inside) => {
    if (!c.wallMesh[side] || !inside) return; const dv = d[axis]; if (Math.abs(dv) < 1e-6) return;
    const t = (val - o[axis]) / dv; if (t <= 0 || (best && t >= best.t)) return;
    const p = o.clone().addScaledVector(d, t), along = axis === 'x' ? p.z : p.x, len = axis === 'x' ? D : W;
    if (Math.abs(along) > len / 2 || p.y < 0 || p.y > H) return;
    best = { t, side, along, y: p.y };
  };
  test('back', 'z', -D / 2, cam.z > -D / 2);
  test('front', 'z', D / 2, cam.z < D / 2);
  test('left', 'x', -W / 2, cam.x > -W / 2);
  test('right', 'x', W / 2, cam.x < W / 2);
  return best;
}
function opAnchor(g) { const op = g.userData.op; return op.kind === 'win' ? { side: op.w[0], a: op.w[1], y: op.w[2] + op.w[4] / 2 } : { side: op.d.side, a: op.d.pos, y: 0 }; }
function moveOp(g, hit, off) {
  const c = R3.c, op = g.userData.op, len = (hit.side === 'back' || hit.side === 'front') ? c.W : c.D;
  if (op.kind === 'win') {
    const w = op.w, ww = w[3], hh = w[4]; if (len < ww + .3) return false;
    const a = clamp(hit.along - off.a, -len / 2 + ww / 2 + .1, len / 2 - ww / 2 - .1);
    const y0 = clamp(hit.y - off.y - hh / 2, .05, Math.max(.05, c.H - hh - .1));
    // başka pencereyle üst üste binmesin (duvar deliği bozulur)
    if (c.win.some(o => o !== w && o[0] === hit.side && Math.abs(o[1] - a) < (o[3] + ww) / 2 + .08 && Math.abs(o[2] + o[4] / 2 - (y0 + hh / 2)) < (o[4] + hh) / 2 + .08)) return false;
    w[0] = hit.side; w[1] = a; w[2] = y0; refreshWalls(c);
  } else {
    const d = op.d; if (len < d.w + .2) return false;
    d.side = hit.side; d.pos = clamp(hit.along - off.a, -len / 2 + d.w / 2 + .05, len / 2 - d.w / 2 - .05);
  }
  placeOp(c, g); placeRing(g); R3.dirty = true; kick(); return true;
}
const opsSnap = c => ({ w: c.win.map(w => [w[0], +w[1].toFixed(3), +w[2].toFixed(3)]), d: (c.doors || []).map(d => [d.side, +d.pos.toFixed(3)]) });
// 360° akıllı duvar kesiti: kamera bir duvarın dışına geçince o duvarın kapı/pencere/manzara/süpürgelik öğeleri görüşü kapatmaz
function cutaway() {
  const c = R3.c; if (!c) return; const p = R3.camera.position, { W, D } = c;
  const vis = { back: p.z > -D / 2, front: p.z < D / 2, left: p.x > -W / 2, right: p.x < W / 2 };
  c.views.forEach(v => { const s = v.userData.side || 'back'; v.visible = !!vis[s]; });
  (c.ops || []).forEach(opG => {
    const op = opG.userData.op;
    const s = op?.kind === 'win' ? op.w[0] : op?.d?.side;
    if (s && vis[s] !== undefined) opG.visible = vis[s] || opG === R3.sel;
  });
  (c.wallSkirts || []).forEach(([s, m]) => { m.visible = !!vis[s]; });
}
const degOf = g => ((Math.round(g.rotation.y * 180 / Math.PI) % 360) + 360) % 360;
function syncRotUI(g) {
  if (R3.sel !== g) return;
  const deg = degOf(g), inp = R3.host?.querySelector('[data-s3r="rot"]'), num = R3.host?.querySelector('[data-s3r="rot-num"]'), l = R3.host?.querySelector('.s3-rot-v');
  if (inp && document.activeElement !== inp) inp.value = deg;
  if (num && document.activeElement !== num) num.value = deg;
  if (l) l.textContent = deg + '°';
}
function floorMaterial(fl, name) {
  const deck = /deck/i.test(name);
  let t;
  if (fl.t === 'plank') t = texPlank(fl.c, deck);
  else if (fl.t === 'tile') t = texTile(fl.c, 4, '#D2CDC5');
  else if (fl.t === 'marble') t = texMarble(fl.c);
  else if (fl.t === 'terrazzo') t = texTerrazzo(fl.c);
  else t = texConcrete(fl.c);
  const rough = { plank: deck ? .8 : .42, tile: .22, marble: .14, terrazzo: .3, plain: .38 }[fl.t] ?? .5;
  const m = new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump || null, bumpScale: 1.2, roughness: rough, metalness: 0, envMapIntensity: .9 });
  m.userData.size = t.size;
  return m;
}
function setRepeat(m, w, d) { const s = m.userData.size || 2; [m.map, m.bumpMap].forEach(t => { if (t) { t.repeat.set(w / s, d / s); t.needsUpdate = true; } }); }

const ROOM_DIM = { 'Salon': [6.6, 5.6, 2.9], 'Mutfak': [5.4, 4.8, 2.8], 'Banyo': [3.8, 3.4, 2.7], 'Yatak Odası': [5.8, 5.2, 2.8], 'Çocuk Odası': [5.0, 4.6, 2.75], 'Balkon': [4.8, 3.0, 2.6] };

function buildShell(c) {
  const { W, D, H } = c, g = new THREE.Group(), st = c.st, balcony = c.o.room === 'Balkon';
  const wallM = new THREE.MeshStandardMaterial({ color: c.wallCol, roughness: .92, bumpMap: texPlaster(), bumpScale: .4 });
  c.wallMats = [wallM];
  // pencere yerleşimi: [duvar, merkez, alt, genişlik, yükseklik]
  const win = c.win;
  c.wallMesh = {}; c.ops = [];
  const mkWall = (side, len, matOverride) => {
    const geo = wallShape(len, H, winHoles(c, side)), m = mk(geo, matOverride || wallM, 0, 0, 0); m.castShadow = true; m.userData.noPick = true; m.userData.wall = side; m.userData.len = len; c.wallMesh[side] = m;
    if (side === 'back') m.position.set(0, 0, -D / 2);
    if (side === 'front') { m.position.set(0, 0, D / 2); m.rotation.y = Math.PI; }
    if (side === 'left') { m.position.set(-W / 2, 0, 0); m.rotation.y = Math.PI / 2; }
    if (side === 'right') { m.position.set(W / 2, 0, 0); m.rotation.y = -Math.PI / 2; }
    g.add(m); return m;
  };
  let backM = null;
  if (c.o.style === 'Endüstriyel' && !balcony && c.o.room !== 'Banyo') { const b = texBrick(); backM = new THREE.MeshStandardMaterial({ map: b.map.clone(), bumpMap: b.bump.clone(), bumpScale: 2.5, roughness: .95 }); backM.userData.ownTex = true; [backM.map, backM.bumpMap].forEach(t => { t.repeat.set(1 / b.size, 1 / b.size); t.needsUpdate = true; }); }
  if (!balcony) mkWall('back', W, backM);
  mkWall('left', D); mkWall('right', D);
  // ön duvar: oda 360° dönebilsin diye; dışarıdan bakınca görünmez (arka yüz), içeriden duvar olarak görünür
  if (!balcony) mkWall('front', W).castShadow = false;
  // zemin
  const fm = floorMaterial(c.fl, c.o.floor); setRepeat(fm, W, D); c.floorMat = fm;
  const floor = mk(new THREE.PlaneGeometry(W, D), fm, 0, 0, 0, false); floor.rotation.x = -Math.PI / 2; floor.userData.noPick = true; floor.userData.floor = true; g.add(floor);
  // tavan
  const ceil = mk(new THREE.PlaneGeometry(W, D), MAT.std(balcony ? '#D8D4CE' : '#F7F5F1', { r: .95 }), 0, H, 0, false); ceil.rotation.x = Math.PI / 2; ceil.userData.noPick = true; g.add(ceil);
  // süpürgelik (4 duvar — 360° kesitte duvarla birlikte gizlenir)
  const bbM = MAT.std(c.o.style === 'Endüstriyel' ? '#2A2B2E' : lum(c.wallCol) < .35 ? hexShade(c.wallCol, .1) : '#F4F2EE', { r: .5 });
  c.wallSkirts = [];
  const addSkirt = (side, m) => { m.userData.noPick = true; c.wallSkirts.push([side, m]); g.add(m); };
  if (!balcony) {
    addSkirt('back', mk(BX(W, .08, .015), bbM, 0, .04, -D / 2 + .008, false));
    addSkirt('front', mk(BX(W, .08, .015), bbM, 0, .04, D / 2 - .008, false));
  }
  addSkirt('left', mk(BX(.015, .08, D), bbM, -W / 2 + .008, .04, 0, false));
  addSkirt('right', mk(BX(.015, .08, D), bbM, W / 2 - .008, .04, 0, false));
  // klasik boazeri
  if (c.o.style === 'Klasik' && !balcony) {
    const bm = new THREE.MeshStandardMaterial({ color: hexShade(c.wallCol, .08), roughness: .7 }); c.wallMats.push(bm);
    const frame = (x, y, w, h, z, ry) => { const fg = new THREE.Group(); [[0, h / 2, w, .03], [0, -h / 2, w, .03]].forEach(([px, py, ww, hh]) => fg.add(mk(BX(ww, hh, .02), bm, px, py, 0, false))); [[-w / 2, 0], [w / 2, 0]].forEach(([px]) => fg.add(mk(BX(.03, h, .02), bm, px, 0, 0, false))); fg.position.set(x, y, z); fg.rotation.y = ry; g.add(fg); };
    for (let i = 0; i < 3; i++) frame(-W / 2 + W / 6 + i * W / 3, .5, W / 3 - .3, .55, -D / 2 + .012, 0);
    g.add(mk(BX(W, .04, .03), bm, 0, .92, -D / 2 + .015, false));
    g.add(mk(BX(W, .08, .06), MAT.std('#F4F2EE', { r: .6 }), 0, H - .04, -D / 2 + .03, false));
  }
  // pencereler
  // pencere ve kapılar seçilebilir: sürüklenince ya da herhangi bir duvara dokununca oraya taşınır (4 duvar)
  win.forEach(w => {
    const [side, , , ww, hh, kind] = w;
    const fcol = st.legs === 'metal' || c.o.style === 'Japandi' ? '#1E1F22' : c.o.style === 'Bohem' ? '#8A5A35' : '#F6F4F0';
    const f = windowFrame(c, ww, hh, fcol), v = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshBasicMaterial({ map: texView(kind || (c.o.room === 'Yatak Odası' ? 'garden' : 'city'), c.night), toneMapped: false }));
    v.userData.noPick = true; v.userData.view = kind || 'city'; v.userData.side = side; c.views.push(v);
    f.traverse(o => { if (o.isMesh) o.userData.noPick = false; });
    item(f, {
      key: 'win', name: 'Pencere', desc: `${Math.round(ww * 100)} × ${Math.round(hh * 100)} cm · PVC doğrama`,
      price: [Math.round(ww * hh * 4200), Math.round(ww * hh * 8500)], move: true, rot: false, opening: 'win',
      sw: f.userData._fm ? { label: 'Doğrama', colors: ['#F6F4F0', '#1E1F22', '#4A4E54', '#8A5A35', '#5A3A24'], mats: [f.userData._fm] } : undefined
    });
    f.userData.op = { kind: 'win', w, v };
    c.ops.push(f); g.add(f); g.add(v); placeOp(c, f);
  });
  // Mimari Kapılar (CAD varsa CAD kapıları, yoksa her kapalı odada 1 adet taşınabilir iç mekan kapısı)
  const rawDoors = (c.cad?.doors || []).filter(d => d && ['back', 'front', 'left', 'right'].includes(d.side)).map(d => ({ ...d }));
  if (!rawDoors.length && !balcony) {
    rawDoors.push({ side: 'front', pos: +(Math.min(W * .26, W / 2 - .65)).toFixed(2), w: .9, h: Math.min(2.1, H - .2) });
  }
  c.doors = rawDoors;
  c.doors.forEach(dr => {
    const doorM = MAT.wood(c.o.style === 'Modern' ? '#F4F2EE' : st.wood, .48);
    const frameM = MAT.std(c.o.style === 'Endüstriyel' || st.legs === 'metal' ? '#2A2B2E' : '#F6F4F0', { r: .5 });
    const hndM = MAT.metal(c.o.style === 'Klasik' ? '#C9A04A' : '#2A2B2E', .25);
    const dg = new THREE.Group();
    dg.add(mk(BX(dr.w + .12, .06, .08), frameM, 0, dr.h + .03, .015));
    dg.add(mk(BX(.06, dr.h + .06, .08), frameM, -dr.w / 2 - .03, (dr.h + .06) / 2, .015));
    dg.add(mk(BX(.06, dr.h + .06, .08), frameM, dr.w / 2 + .03, (dr.h + .06) / 2, .015));
    dg.add(mk(BX(dr.w, dr.h, .015), MAT.std('#1C1F26', { r: .95 }), 0, dr.h / 2, -.005, false));
    const pivot = new THREE.Group(); pivot.position.set(-dr.w / 2, 0, .025);
    pivot.add(mk(BX(dr.w, dr.h, .05), doorM, dr.w / 2, dr.h / 2, 0));
    pivot.add(mk(BX(.12, .022, .06), hndM, dr.w - .11, 1.0, .045));
    dg.add(pivot);
    item(dg, {
      key: 'door', name: 'Kapı', desc: `${Math.round(dr.w * 100)} × ${Math.round(dr.h * 100)} cm · iç kapı`,
      price: [6500, 16000], move: true, rot: false, opening: 'door',
      sw: { label: 'Kapı rengi', colors: ['#F4F2EE', '#E6C9A0', '#B07D4F', '#8A5A35', '#5A3A24', '#2B2C30'], mats: [doorM] },
      tog: { labels: ['Kapıyı aç', 'Kapıyı kapat'], on: false, set(on, anim) { this.on = on; anim(pivot.rotation, 'y', on ? 1.2 : 0, 520); } }
    });
    dg.userData.op = { kind: 'door', d: dr };
    c.ops.push(dg); g.add(dg); placeOp(c, dg);
  });
  // CAD Röleve: Betonarme Taşıyıcı Kolonlar ve L-Tipi Duvar Hacimleri
  if (c.cad?.columns?.length) {
    c.cad.columns.forEach(col => {
      const cw = Math.max(.12, col.w), cd = Math.max(.12, col.d);
      const colMesh = mk(BX(cw, H, cd), wallM, col.x, H / 2, col.z);
      colMesh.userData.noPick = true;
      g.add(colMesh);
      const colSkirt = mk(BX(cw + .02, .08, cd + .02), bbM, col.x, .04, col.z, false);
      colSkirt.userData.noPick = true;
      g.add(colSkirt);
    });
  }
  // CAD Röleve: İç Bölme Duvarları (Alçıpan / Tuğla Bölmeler)
  if (c.cad?.partitions?.length) {
    c.cad.partitions.forEach(pt => {
      if (!pt.len || pt.len < .15) return;
      const ph = clamp(pt.h || H, .6, H), ptT = clamp(pt.t || .12, .08, .4);
      const pg = new THREE.Group();
      const pm = mk(BX(pt.len, ph, ptT), wallM, 0, ph / 2, 0);
      pm.userData.noPick = true;
      pg.add(pm);
      const ps = mk(BX(pt.len + .01, .08, ptT + .016), bbM, 0, .04, 0, false);
      ps.userData.noPick = true;
      pg.add(ps);
      pg.position.set(pt.cx, 0, pt.cz);
      pg.rotation.y = -pt.ang;
      g.add(pg);
    });
  }
  return g;
}

const DAY = { hemi: .6, sun: 4.2, fill: 13, bounce: 2.5, env: .38, exp: .9 };
const NIGHT = { hemi: .06, sun: 0, fill: 0, bounce: .15, env: .06, exp: .78 };
// günün saatleri: güneşin yüksekliği, rengi ve iç mekân dolgu ışığı birlikte değişir
const TOD = {
  sabah: { label: 'Sabah', icon: 'rise', hemi: .5, hemiC: '#EAF2FF', sun: 3.6, sunC: '#FFF0DC', elev: .62, fill: 10, bounce: 2.2, env: .34, exp: .9, lamps: false, night: false },
  ogle: { label: 'Öğle', icon: 'sun', ...DAY, hemiC: '#EAF2FF', sunC: '#FFE2B8', elev: 1, lamps: false, night: false },
  aksam: { label: 'Gün batımı', icon: 'dusk', hemi: .26, hemiC: '#FFD2A8', sun: 3.4, sunC: '#FF9F5A', elev: .32, fill: 4, bounce: .9, env: .18, exp: .86, lamps: true, night: false },
  gece: { label: 'Gece', icon: 'moon', ...NIGHT, hemiC: '#9FB2E0', sunC: '#FFE2B8', elev: 1, lamps: true, night: true },
};
const KTEMP = { sicak: { label: 'Sıcak', k: '2700K', c: '#FFC27A', e: '#FFD9A8' }, dogal: { label: 'Doğal', k: '4000K', c: '#FFE6C8', e: '#FFF0DC' }, soguk: { label: 'Soğuk', k: '6000K', c: '#E2EDFF', e: '#EEF4FF' } };
function lights(c) {
  const g = new THREE.Group(), { W, D, H } = c;
  const hemi = new THREE.HemisphereLight('#EAF2FF', '#9C8670', DAY.hemi); g.add(hemi);
  const sun = new THREE.DirectionalLight('#FFE2B8', DAY.sun); sun.castShadow = true;
  const w = c.win[0] || ['back', 0, 1, 1, 1];
  const sp = w[0] === 'left' ? [-W / 2 - 4, 4.2, w[1] - 1.8] : w[0] === 'right' ? [W / 2 + 4, 4.2, w[1] - 1.8] : [w[1] - 1.6, 4.4, -D / 2 - 4];
  if (c.o.room === 'Balkon') sp.splice(0, 3, -2.5, 5.5, -D / 2 - 4);
  sun.position.set(...sp); sun.target.position.set(w[0] === 'back' ? w[1] + .6 : 0, 0, w[0] === 'back' ? .4 : w[1] + .3); g.add(sun.target);
  const sc = sun.shadow.camera, sRad = Math.max(6, Math.max(W, D) * .95);
  sc.left = -sRad; sc.right = sRad; sc.top = sRad; sc.bottom = -sRad; sc.near = .5; sc.far = Math.max(22, Math.max(W, D) * 3.2);
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 3;
  g.add(sun);
  const fill = new THREE.SpotLight('#FFF0DD', DAY.fill, 0, 1.25, 1, 2); fill.position.set(0, H - .05, .2); fill.target.position.set(0, 0, -.2); fill.castShadow = true;
  fill.shadow.mapSize.set(1024, 1024); fill.shadow.bias = -.0006; fill.shadow.normalBias = .02; fill.shadow.radius = 6; g.add(fill); g.add(fill.target);
  const bounce = new THREE.PointLight('#FFF1DE', DAY.bounce, 9, 2); bounce.position.set(0, 1.4, D / 2 - .3); g.add(bounce);
  c.L = { hemi, sun, fill, bounce }; c.sunP = sp.slice();
  return g;
}

/* =========================================================
   Odalar
   ========================================================= */
const ROOMS3D = {
  'Salon'(c, F) {
    const { W, D, st } = c, s = c.o.style;
    c.win = [['left', -.3, .45, 2.0, 1.95]];
    return () => {
      place(F, rug(c, 2.9, 2.0, st.rug === 'plain' ? 'plain' : st.rug, s === 'Bohem' ? ['#D9B68A', '#B3603F', '#3E4A5C'] : s === 'Klasik' ? ['#3E4A6E', '#C9A04A', '#E8DCC8'] : s === 'Endüstriyel' ? ['#6E6A66', '#2E2E30', '#A39E98'] : ['#E7E2D9', '#9C8F7B', '#4A5A6E']), .25, -.25);
      place(F, sofa(c, 2.25), .25, -D / 2 + .55);
      place(F, coffeeTable(c), .25, -.25);
      const ac = place(F, armchair(c), W / 2 - .75, .55, -Math.PI / 2 - .5);
      place(F, sideTable(c), W / 2 - 1.08, -D / 2 + .42);
      place(F, tableLamp(c), W / 2 - 1.08, -D / 2 + .42, 0, .57);
      place(F, floorLamp(c), -W / 2 + 1.1, -D / 2 + .38);
      place(F, plant(c, s === 'Japandi' ? 'snake' : s === 'Endüstriyel' ? 'snake' : 'fig', 1.6, null, 3), -W / 2 + .45, -D / 2 + .45);
      place(F, plant(c, s === 'Bohem' ? 'palm' : 'bush', s === 'Bohem' ? 1.3 : .6, null, 5), W / 2 - .4, -D / 2 + .4);
      place(F, s === 'Klasik' || s === 'Modern' ? sideboard(c, 1.7) : shelf(c, 1.2, 1.9), W / 2 - .24, .55 - 1.6, -Math.PI / 2);
      place(F, wallArt(c, s === 'Klasik' ? .9 : 1.1, s === 'Klasik' ? 1.1 : .8, s === 'Bohem' ? 'sun' : s === 'Japandi' ? 'line' : s === 'Klasik' ? 'abstract' : 'arch'), .25, -D / 2 + .03, 0, 1.68);
      place(F, pendant(c, st.pend, st.pend === 'chandelier' ? .6 : .45), .25, .1);
      if (st.curtain || s === 'İskandinav' || s === 'Japandi') place(F, curtains(c, 2.0, 2.45, st.curtain, st.curtain ? (s === 'Klasik' ? '#3E4A6E' : '#C99A62') : '#F4F1EA'), -W / 2 + .07, -.3, Math.PI / 2, 1.42);
      void ac;
    };
  },
  'Mutfak'(c, F) {
    const { W, D, st, H } = c, s = c.o.style;
    c.win = [['back', -.55, 1.12, 1.1, 1.0]];
    return () => {
      const cab = MAT.std(st.cab, { r: s === 'Modern' ? .25 : .55 }), ctr = ['Modern', 'Klasik'].includes(s) ? MAT.marble() : s === 'Endüstriyel' ? new THREE.MeshStandardMaterial({ map: texConcrete('#A3A09B').map, roughness: .5 }) : MAT.wood(st.counter, .4);
      const run = new THREE.Group(), runW = W - .85, x0 = -W / 2;
      run.add(mk(BX(runW, .8, .58), cab, x0 + runW / 2, .48, -D / 2 + .3)); run.add(mk(BX(runW, .1, .5), MAT.std('#1E1F22', { r: .8 }), x0 + runW / 2, .05, -D / 2 + .26));
      const nDoor = Math.round(runW / .6), dw = runW / nDoor, hm = MAT.metal(s === 'Klasik' ? '#C9A04A' : s === 'Endüstriyel' || s === 'Modern' ? '#1E1F22' : '#B9A27E');
      for (let i = 0; i < nDoor; i++) { const x = x0 + dw * (i + .5); run.add(mk(BX(dw - .006, .76, .02), cab, x, .5, -D / 2 + .6)); if (s !== 'Modern') run.add(mk(BX(.012, .012, .14), hm, x + dw / 2 - .07, .78, -D / 2 + .625).rotateY(0)); }
      run.add(mk(BX(runW + .02, .04, .64), ctr, x0 + runW / 2, .9, -D / 2 + .32));
      const bs = s === 'Bohem' ? texTile('#4E9C8A', 8, '#E9E2D6', 'zellige') : s === 'Japandi' ? texSubway('#E8E2D8') : texSubway(s === 'Endüstriyel' ? '#F2F0EC' : '#FFFFFF');
      const bsm = new THREE.MeshStandardMaterial({ map: bs.map.clone(), bumpMap: bs.bump.clone(), bumpScale: 1.5, roughness: .18 }); bsm.userData.ownTex = true; [bsm.map, bsm.bumpMap].forEach(t => { t.repeat.set(runW / bs.size, .55 / bs.size); t.needsUpdate = true; });
      const bsp = mk(new THREE.PlaneGeometry(runW, .55), bsm, x0 + runW / 2, 1.195, -D / 2 + .004, false); run.add(bsp);
      // evye + batarya
      const sx = -.55; run.add(mk(BX(.62, .015, .4), MAT.metal('#9DA3A8', .3), sx, .923, -D / 2 + .32, false));
      const faucetM = MAT.metal(s === 'Klasik' ? '#C9A04A' : s === 'Endüstriyel' || s === 'Modern' ? '#1E1F22' : '#C3C7CC', .2);
      const fau = new THREE.Group(); fau.add(mk(CY(.018, .022, .3, 16), faucetM, 0, .15, 0)); const arc = mk(new THREE.TorusGeometry(.1, .014, 10, 20, Math.PI), faucetM, .1, .3, 0); fau.add(arc); fau.position.set(sx, .92, -D / 2 + .12); fau.rotation.y = -Math.PI / 2;
      const water = mk(CY(.007, .009, .28, 10, true), MAT.glass(.45), .2, .16, 0, false); water.visible = false; fau.add(water);
      // ocak
      run.add(mk(BX(.6, .01, .5), MAT.gloss('#0E0F11', .08), x0 + .55, .925, -D / 2 + .32, false));
      for (const [ox, oz] of [[-.14, -.1], [.14, -.1], [-.14, .12], [.14, .12]]) run.add(mk(new THREE.RingGeometry(.06, .07, 32).rotateX(-Math.PI / 2), MAT.std('#333', { r: .6 }), x0 + .55 + ox, .931, -D / 2 + .32 + oz, false));
      // üst dolap / açık raf
      const uL = .12, uR = x0 + runW - .02, uW = uR - uL, uC = (uL + uR) / 2;
      if (['Bohem', 'Japandi', 'İskandinav'].includes(s)) {
        const wd = MAT.wood(st.wood, .5), R = rng(4);
        for (const y of [1.62, 2.02]) { run.add(mk(BX(uW, .04, .26), wd, uC, y, -D / 2 + .13)); for (let i = 0; i < 9; i++) run.add(mk(CY(.045, .04, .12 + R() * .08, 16), MAT.gloss(['#F4F1EA', '#C7784B', '#7A8C74', '#E9DCC8'][i % 4], .3), uL + .12 + i * (uW - .24) / 8, y + .09, -D / 2 + .12)); }
      } else {
        const u = new THREE.Group(); u.add(mk(BX(uW, .72, .34), cab, 0, 0, 0));
        for (let i = 0; i < 3; i++) { u.add(mk(BX(uW / 3 - .006, .7, .02), cab, -uW / 3 + i * uW / 3, 0, .18)); if (s !== 'Modern') u.add(mk(BX(.012, .12, .012), hm, -uW / 3 + i * uW / 3 + (i === 2 ? -1 : 1) * (uW / 6 - .06), -.27, .2)); }
        u.position.set(uC, 1.85, -D / 2 + .17); run.add(u);
        if (s === 'Modern' || s === 'Endüstriyel') { const hood = mk(BX(.6, .35, .45), MAT.metal('#2A2B2E', .35), x0 + .55, 1.75, -D / 2 + .23); run.add(hood); run.add(mk(BX(.25, H - 1.93, .25), MAT.metal('#2A2B2E', .35), x0 + .55, (H + 1.93) / 2, -D / 2 + .13)); }
      }
      run.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      run.add(fau);
      item(run, { key: 'kitchen', name: 'Mutfak dolapları', desc: `${runW.toFixed(1).replace('.', ',')} m alt dolap, tezgâh ve ${['Bohem', 'Japandi', 'İskandinav'].includes(s) ? 'açık raf' : 'üst dolap'}`, price: [runW * 15000 * st.mult, runW * 28000 * st.mult], move: true, rot: true, sw: { label: 'Kapak rengi', colors: PALETTE.cab, mats: [cab] },
        tog: { labels: ['Suyu aç', 'Suyu kapat'], on: false, set(on) { this.on = on; water.visible = on; } } });
      F.add(run);
      // buzdolabı
      const fr = new THREE.Group(), frM = s === 'Modern' || s === 'Endüstriyel' ? MAT.metal('#B9BEC4', .35) : MAT.std(s === 'Bohem' ? '#EDE3CF' : '#F2F0EC', { r: .3 });
      fr.add(mk(BX(.74, 2.0, .66), frM, 0, 1.0, 0)); fr.add(mk(BX(.7, 1.9, .6), MAT.glow('#F7F9FC', .6), 0, 1.0, .02, false));
      const door = new THREE.Group(); door.position.set(.37, 0, .34); fr.add(door);
      door.add(mk(BX(.74, 1.98, .05), frM, -.37, 1.0, 0)); door.add(mk(BX(.02, .6, .03), MAT.metal('#2A2B2E'), -.68, 1.15, .04));
      for (let i = 0; i < 3; i++) door.add(mk(BX(.62, .015, .1), MAT.glass(.35), -.37, .5 + i * .45, -.06, false));
      fr.position.set(W / 2 - .43, 0, -D / 2 + .36); blob(fr, .74, .66);
      item(fr, { key: 'fridge', name: 'Buzdolabı', desc: 'No-frost, A+++ enerji sınıfı', price: [35000, 70000], move: true, rot: true, sw: { label: 'Gövde', colors: ['#B9BEC4', '#F2F0EC', '#1E1F22', '#EDE3CF', '#7A8C74'], mats: [frM] },
        tog: { labels: ['Kapağı aç', 'Kapağı kapat'], on: false, set(on, anim) { this.on = on; anim(door.rotation, 'y', on ? 1.75 : 0, 650); } } });
      F.add(fr);
      // ada (yalnızca mutfak genişliği yeterli olduğunda yerleştirilir)
      const iw = Math.min(1.9, W - 2.2);
      if (iw >= .85) {
        const isl = new THREE.Group();
        isl.add(mk(BX(iw, .86, .8), s === 'Bohem' || s === 'Japandi' ? MAT.wood(st.wood, .5) : cab, 0, .45, 0)); isl.add(mk(BX(iw + .1, .05, 1.0), ctr, 0, .905, -.06));
        isl.add(mk(BX(iw, .1, .7), MAT.std('#1E1F22', { r: .8 }), 0, .05, -.02));
        const R2 = rng(3); for (let i = 0; i < 5; i++) isl.add(mk(SP(.04 + R2() * .015, 14, 10), MAT.gloss(['#E86A2B', '#F4C542', '#7FB04A'][i % 3], .35), -.35 + (i % 3) * .07 + R2() * .03, .97, .05 + Math.floor(i / 3) * .07));
        isl.add(mk(CY(.16, .1, .06, 24), MAT.wood(st.wood, .5), -.35, .955, .08));
        isl.position.set(0, 0, .15); blob(isl, iw, .9);
        item(isl, { key: 'island', name: 'Mutfak adası', desc: `${Math.round(iw * 100)} cm, oturma çıkıntılı`, price: [25000 * st.mult, 60000 * st.mult], sw: { label: 'Gövde', colors: PALETTE.cab, mats: [isl.children[0].material] } });
        F.add(isl);
        const nSt = iw >= 1.3 ? 3 : 2;
        for (let i = 0; i < nSt; i++) place(F, stool(c), nSt === 2 ? (-iw / 4 + i * iw / 2) : (-iw / 2 + .35 + i * (iw - .7) / 2), .82);
        place(F, pendant(c, st.pend === 'chandelier' ? 'globe' : st.pend, 1.0), -iw / 4, .15); place(F, pendant(c, st.pend === 'chandelier' ? 'globe' : st.pend, 1.0), iw / 4, .15);
      } else {
        place(F, pendant(c, st.pend === 'chandelier' ? 'globe' : st.pend, .65), 0, 0);
      }
      place(F, plant(c, 'bush', .3, '#F1ECE4', 9), -W / 2 + .3, -D / 2 + .32, 0, .92);
      if (s !== 'Modern') place(F, plant(c, s === 'Bohem' ? 'palm' : 'fig', 1.4, null, 6), -W / 2 + .4, D / 2 - .9);
    };
  },
  'Banyo'(c, F) {
    const { W, D, st } = c, s = c.o.style;
    c.win = [['left', -.4, 1.45, .8, .75]];
    return () => {
      // fayans kaplama
      const tl = s === 'Bohem' ? texTile('#4E9C8A', 8, '#E9E2D6', 'zellige') : s === 'Klasik' ? texTile('#F1EEE9', 2, '#DAD5CD', 'k') : texSubway(s === 'Japandi' ? '#E8E2D8' : '#FFFFFF');
      const tm = new THREE.MeshStandardMaterial({ map: tl.map.clone(), bumpMap: tl.bump?.clone() || null, bumpScale: 1.5, roughness: .16 }); tm.userData.ownTex = true;
      const th = s === 'Modern' ? c.H : 1.25; [tm.map, tm.bumpMap].forEach(t => { if (t) { t.repeat.set(W / tl.size, th / tl.size); t.needsUpdate = true; } });
      const tw = mk(new THREE.PlaneGeometry(W, th), tm, 0, th / 2, -D / 2 + .004, false); tw.userData.noPick = true; F.add(tw);
      const tm2 = tm.clone(); tm2.map = tm.map.clone(); tm2.userData.ownTex = true; tm2.map.repeat.set(D / tl.size, th / tl.size); tm2.map.needsUpdate = true;
      const tr = mk(new THREE.PlaneGeometry(D, th), tm2, W / 2 - .004, th / 2, 0, false); tr.rotation.y = -Math.PI / 2; tr.userData.noPick = true; F.add(tr);
      // lavabo dolabı
      const v = new THREE.Group(), vm = MAT.wood(s === 'Modern' ? '#2B2C30' : st.wood, .45);
      v.add(mk(BX(1.0, .45, .48), vm, 0, .62, 0)); v.add(mk(BX(.003, .42, .005), MAT.std('#000'), 0, .62, .242));
      v.add(mk(BX(1.04, .03, .5), s === 'Klasik' || s === 'Modern' ? MAT.marble() : MAT.std('#F4F2EE', { r: .3 }), 0, .86, 0));
      const basin = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(.16, .005), new THREE.Vector2(.2, .06), new THREE.Vector2(.205, .13), new THREE.Vector2(.19, .13), new THREE.Vector2(.16, .03), new THREE.Vector2(0, .02)], 40);
      v.add(mk(basin, MAT.gloss('#FAFAF8', .08), -.05, .875, .02));
      const faucetM = MAT.metal(s === 'Klasik' ? '#C9A04A' : s === 'Endüstriyel' || s === 'Modern' || s === 'Japandi' ? '#1E1F22' : '#C3C7CC', .2);
      v.add(mk(CY(.015, .018, .26, 14), faucetM, -.05, 1.0, -.2)); const sp = mk(CY(.011, .011, .16, 10), faucetM, -.05, 1.12, -.13); sp.rotation.x = Math.PI / 2; v.add(sp);
      const water = mk(CY(.006, .008, .2, 8, true), MAT.glass(.45), -.05, 1.0, -.06, false); water.visible = false; v.add(water);
      v.add(mk(CY(.03, .03, .1, 14), MAT.gloss('#E9DCC8', .3), .35, .93, -.1)); v.add(mk(CY(.025, .025, .14, 14), MAT.gloss('#7A8C74', .3), .42, .95, -.12));
      v.position.set(-.1, 0, -D / 2 + .26); blob(v, 1.0, .5, .5);
      item(v, { key: 'vanity', name: 'Lavabo dolabı', desc: 'Asma montaj, çanak lavabo ve batarya', price: [12000 * st.mult, 30000 * st.mult], move: true, rot: true, sw: { label: 'Dolap', colors: PALETTE.wood.concat('#7A8C74', '#3E5C76'), mats: [vm] },
        tog: { labels: ['Suyu aç', 'Suyu kapat'], on: false, set(on) { this.on = on; water.visible = on; } } });
      F.add(v);
      // ayna
      const mg = new THREE.Group(), mr = mk(new THREE.CircleGeometry(.36, 64), new THREE.MeshStandardMaterial({ color: '#dfe6ea', metalness: 1, roughness: .03 }), 0, 0, .012, false);
      mg.add(mr); const fr = mk(new THREE.TorusGeometry(.365, .015, 10, 64), MAT.metal(s === 'Klasik' ? '#C9A04A' : s === 'İskandinav' || s === 'Bohem' ? '#B07D4F' : '#1E1F22', .3), 0, 0, .012); mg.add(fr);
      mg.position.set(-.15, 1.62, -D / 2 + .01);
      item(mg, { key: 'mirror', name: 'Yuvarlak ayna', desc: 'Ø72 cm, buğu önleyici', price: [2000, 6500], move: true, rot: true, wall: 'back', sw: { label: 'Çerçeve', colors: PALETTE.metal, mats: [fr.material] } });
      F.add(mg);
      // küvet
      const tb = new THREE.Group(), tbm = MAT.gloss('#FBFBF9', .1);
      tb.add(mk(RB(.78, .56, 1.65, .2, 6), tbm, 0, .3, 0)); tb.add(mk(RB(.62, .05, 1.48, .14, 4), MAT.gloss('#E9EEF0', .05), 0, .56, 0, false));
      tb.add(mk(RB(.55, .02, 1.4, .12, 3), new THREE.MeshPhysicalMaterial({ color: '#9fd3e0', transparent: true, opacity: .0, roughness: .05 }), 0, .5, 0, false));
      const tf = mk(CY(.018, .02, .95, 12), faucetM, .0, .48, -.88); tb.add(tf); const ts = mk(CY(.012, .012, .2, 10), faucetM, 0, .95, -.8); ts.rotation.x = Math.PI / 2; tb.add(ts);
      tb.position.set(W / 2 - .48, 0, .05); blob(tb, .8, 1.7);
      item(tb, { key: 'tub', name: 'Ayaklı küvet', desc: '165 cm, akrilik, oval form', price: [25000, 60000], move: true, rot: true });
      F.add(tb);
      // klozet
      const tt = new THREE.Group(), cm = MAT.gloss('#FBFBF9', .1);
      tt.add(mk(RB(.38, .34, .5, .14, 5), cm, 0, .4, .05)); tt.add(mk(RB(.4, .04, .52, .15, 4), MAT.gloss('#F2F2F0', .2), 0, .59, .05)); tt.add(mk(RB(.42, .5, .12, .03), cm, 0, .85, -.2));
      tt.position.set(-W / 2 + .38, 0, .1); tt.rotation.y = Math.PI / 2; blob(tt, .4, .55);
      item(tt, { key: 'wc', name: 'Asma klozet', desc: 'Gömme rezervuar, yavaş kapanan kapak', price: [8000, 20000], move: true, rot: true });
      F.add(tt);
      // havluluk
      const hr = new THREE.Group(); hr.add(mk(CY(.01, .01, .6, 8), faucetM, 0, 0, 0).rotateZ(Math.PI / 2)); hr.add(mk(RB(.44, .5, .04, .015), MAT.fabric(st.accent === '#22211E' ? '#E8DCC8' : hexShade(st.accent, .45)), 0, -.24, .02));
      hr.position.set(W / 2 - .8, 1.2, -D / 2 + .05);
      item(hr, { key: 'towel', name: 'Havluluk', desc: 'Paslanmaz çelik, 60 cm', price: [1500, 4000], move: true, rot: true, wall: 'back', sw: { label: 'Havlu', colors: PALETTE.fabric, mats: [hr.children[1].material] } });
      F.add(hr);
      place(F, rug(c, 1.0, .6, 'stripe', ['#E7E2D9', '#9C8F7B', '#4A5A6E']), -.1, -D / 2 + .85);
      place(F, plant(c, s === 'Bohem' ? 'palm' : 'snake', .9, null, 2), -W / 2 + .32, D / 2 - .7);
      place(F, pendant(c, 'globe', .3), -.1, .55);
    };
  },
  'Yatak Odası'(c, F) {
    const { W, D, st } = c, s = c.o.style;
    c.win = [['left', .2, .55, 1.6, 1.8]];
    return () => {
      place(F, rug(c, 2.7, 2.2, st.rug === 'plain' ? 'plain' : st.rug, s === 'Bohem' ? ['#D9B68A', '#B3603F', '#3E4A5C'] : s === 'Klasik' ? ['#E8DCC8', '#8E643F', '#C9A04A'] : ['#E7E2D9', '#B9A58A', '#7A8C74']), .2, -D / 2 + 1.35);
      place(F, bed(c), .2, -D / 2 + 1.15);
      for (const sx of [-1, 1]) { place(F, nightstand(c), .2 + sx * 1.22, -D / 2 + .3); place(F, tableLamp(c, .48), .2 + sx * 1.22, -D / 2 + .3, 0, .52); }
      place(F, wallArt(c, 1.2, .62, s === 'Japandi' ? 'line' : s === 'Bohem' ? 'sun' : 'arch'), .2, -D / 2 + .03, 0, 1.78);
      place(F, wardrobe(c), W / 2 - .33, .9, -Math.PI / 2);
      place(F, bench(c), .2, -D / 2 + 2.45);
      place(F, plant(c, s === 'Japandi' ? 'snake' : 'fig', 1.5, null, 4), -W / 2 + .45, -D / 2 + .45);
      place(F, pendant(c, st.pend, .32), .2, .2);
      place(F, curtains(c, 1.6, 2.35, st.curtain || s === 'Klasik', st.curtain ? (s === 'Klasik' ? '#D3BE9C' : '#C99A62') : '#F4F1EA'), -W / 2 + .07, .2, Math.PI / 2, 1.4);
    };
  },
  'Çocuk Odası'(c, F) {
    const { W, D, st } = c, s = c.o.style;
    c.win = [['back', -.6, .8, 1.4, 1.4]];
    return () => {
      place(F, rug(c, 1.7, 1.7, 'round', ['#F3D3C8', '#E9B8A6', '#FBEDE6'], true), .2, .1);
      place(F, kidBed(c), -W / 2 + .56, -.1, 0);
      place(F, desk(c), W / 2 - .65, -D / 2 + .35);
      place(F, chair(c), W / 2 - .65, -D / 2 + .85, Math.PI);
      place(F, cubeShelf(c), W / 2 - .2, .6, -Math.PI / 2);
      place(F, teepee(c), .4, -.9, -.35);
      place(F, toys(c), -.1, .55);
      place(F, wallArt(c, .5, .62, 'sun'), W / 2 - .65, -D / 2 + .03, 0, 1.95);
      place(F, pendant(c, 'globe', .32), 0, .3);
      place(F, plant(c, 'bush', .55, null, 8), -W / 2 + .3, -D / 2 + .3);
    };
  },
  'Balkon'(c, F) {
    const { W, D, st } = c, s = c.o.style;
    c.win = [];
    return () => {
      // korkuluk + manzara
      const rl = new THREE.Group(), rm = MAT.metal(s === 'Bohem' ? '#2A2B2E' : '#1E1F22', .45);
      rl.add(mk(BX(W, .05, .06), rm, 0, 1.05, 0)); rl.add(mk(BX(W, .03, .03), rm, 0, .06, 0));
      if (s === 'Modern' || s === 'Japandi') rl.add(mk(BX(W - .05, .95, .012), MAT.glass(.14), 0, .55, 0, false));
      else for (let x = -W / 2 + .06; x < W / 2; x += .12) rl.add(mk(BX(.018, 1.0, .018), rm, x, .55, 0));
      rl.position.set(0, 0, -D / 2); rl.traverse(o => o.userData.noPick = true); F.add(rl);
      const v = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.MeshBasicMaterial({ map: texView(s === 'Japandi' || s === 'Bohem' ? 'garden' : 'city', c.night), toneMapped: false })); v.position.set(0, 1.2, -D / 2 - 5); v.userData.noPick = true; v.userData.view = 1; c.views.push(v); F.add(v);
      // ön kenar döşeme
      const slab = mk(BX(W + .2, .18, .2), MAT.std('#CFCAC2', { r: .9 }), 0, -.09, -D / 2 - .05); slab.userData.noPick = true; F.add(slab);
      // kapı (sol duvar)
      const dr = windowFrame(c, .9, 2.1, '#2A2B2E'); dr.position.set(-W / 2 + .03, 1.05, .2); dr.rotation.y = Math.PI / 2;
      const dIn = mk(new THREE.PlaneGeometry(.9, 2.1), MAT.std('#4A443D', { r: .6 }), 0, 0, -.02, false); dIn.userData.noPick = true; dr.add(dIn); F.add(dr);
      place(F, rug(c, 1.8, 1.2, s === 'Bohem' ? 'pattern' : 'stripe', s === 'Bohem' ? ['#E9D3B0', '#B3603F', '#3E4A5C'] : ['#E7E2D9', '#7A8C74', '#4A5A6E']), .1, .1);
      place(F, bistroTable(c), .1, .05);
      place(F, bistroChair(c), -.45, .1, Math.PI / 2); place(F, bistroChair(c), .65, .1, -Math.PI / 2);
      place(F, plant(c, 'olive', 1.6, '#C7784B', 2), -W / 2 + .42, -D / 2 + .42);
      place(F, planter(c, Math.max(.6, W - 2.2)), .1, -D / 2 + .22);
      place(F, plant(c, s === 'Bohem' ? 'palm' : 'snake', 1.1, null, 6), W / 2 - .38, -D / 2 + .45);
      place(F, lantern(c), W / 2 - .45, .5); place(F, lantern(c, .7), W / 2 - .75, .7);
      place(F, stringLights(c), 0, 0);
      if (s === 'Bohem') place(F, pouf(c), -.9, .75);
    };
  },
};

/* ---------- oda özel eşyaları ---------- */
function stool(c) {
  const st = c.st, g = new THREE.Group(), m = metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(st.wood, .5), seat = c.o.style === 'Bohem' ? new THREE.MeshStandardMaterial({ map: texWeave(), roughness: .9 }) : c.o.style === 'Modern' ? MAT.fabric(st.fabric2) : MAT.wood(st.wood, .5);
  g.add(mk(CY(.18, .17, .05, 30), seat, 0, .66, 0));
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + .785, l = mk(CY(.014, .012, .66, 8), m, Math.cos(a) * .13, .33, Math.sin(a) * .13); l.rotation.set(Math.sin(a) * .08, 0, -Math.cos(a) * .08); g.add(l); }
  g.add(mk(new THREE.TorusGeometry(.14, .008, 6, 30).rotateX(Math.PI / 2), m, 0, .25, 0));
  blob(g, .35, .35, .6);
  return item(g, { key: 'stool', name: 'Bar taburesi', desc: 'Oturma yüksekliği 66 cm', price: [2500, 6000], sw: { label: 'Oturak', colors: PALETTE.wood.concat(PALETTE.fabric.slice(4)), mats: [seat] } });
}
function bed(c) {
  const st = c.st, s = c.o.style, g = new THREE.Group(), bw = 1.8, bl = 2.1;
  const frame = s === 'Japandi' || s === 'İskandinav' ? MAT.wood(st.wood, .5) : s === 'Endüstriyel' ? MAT.leather(st.head) : MAT.fabric(st.head);
  g.add(mk(RB(bw + .08, .28, bl, .03), frame, 0, s === 'Japandi' ? .14 : .2, 0));
  if (s !== 'Japandi') legs(g, metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(hexShade(st.wood, -.2)), bw, bl - .1, .08, .05, .025);
  const top = s === 'Japandi' ? .28 : .34;
  g.add(mk(RB(bw - .04, .24, bl - .06, .07, 4), MAT.fabric('#F7F5F0'), 0, top + .12, .01));
  const duvM = MAT.fabric(s === 'Japandi' ? '#E8E2D4' : s === 'Bohem' ? '#EFE3CF' : s === 'Klasik' ? '#F4F0E8' : '#ECEAE6');
  const duv = mk(RB(bw + .02, .1, bl * .72, .05, 4), duvM, 0, top + .27, bl * .14); g.add(duv);
  g.add(mk(RB(bw + .03, .04, .3, .02), duvM, 0, top + .3, -bl * .22));
  for (const sx of [-1, 1]) g.add(mk(RB(.03, .3, bl * .72, .012), duvM, sx * (bw / 2 + .01), top + .15, bl * .14));
  const pil = MAT.fabric('#FBFAF7'), pil2 = MAT.fabric(st.fabric2);
  for (const sx of [-1, 1]) { const p = mk(RB(.62, .16, .42, .07, 5), pil, sx * .4, top + .35, -bl / 2 + .28); p.rotation.x = -.35; g.add(p); const q = mk(RB(.42, .36, .12, .06, 5), pil2, sx * .32, top + .4, -bl / 2 + .42); q.rotation.x = -.25; g.add(q); }
  g.add(mk(RB(bw + .05, .03, .45, .015), MAT.fabric(st.accent === '#22211E' ? '#9C8F7B' : st.accent), 0, top + .335, bl * .36));
  const hb = s === 'Japandi' ? MAT.wood(st.wood, .5) : frame;
  const hh = s === 'Japandi' ? .55 : s === 'Klasik' ? 1.25 : 1.05;
  g.add(mk(RB(bw + .14, hh, .1, s === 'Bohem' ? .05 : .03), hb, 0, hh / 2 + (s === 'Japandi' ? .02 : .1), -bl / 2 - .04));
  if (s === 'Klasik') for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) g.add(mk(SP(.015, 8, 6), MAT.fabric(hexShade(st.head, -.2)), -bw / 2 + .15 + i * (bw - .3) / 5, .65 + j * .22, -bl / 2 + .015, false));
  if (s === 'Bohem') { const r = mk(new THREE.CircleGeometry(.65, 48, 0, Math.PI), new THREE.MeshStandardMaterial({ map: texWeave(), roughness: .9 }), 0, 1.15, -bl / 2 - .03, false); g.add(r); }
  blob(g, bw + .1, bl);
  return item(g, { key: 'bed', name: 'Çift kişilik yatak', desc: '180×200 cm, başlıklı baza ve ortopedik yatak', price: [25000 * st.mult, 60000 * st.mult], sw: { label: 'Nevresim', colors: ['#F4F0E8', '#E8E2D4', '#D9C3A0', '#A9B39A', '#7A8C74', '#4A5A6E', '#B3603F', '#E9C5C0'], mats: [duvM] } });
}
function nightstand(c) {
  const st = c.st, g = new THREE.Group(), m = MAT.wood(c.o.style === 'Modern' ? '#2B2C30' : st.wood, .5);
  g.add(mk(RB(.5, .42, .4, .015), m, 0, .31, 0)); g.add(mk(BX(.46, .003, .005), MAT.std('#000'), 0, .31, .2));
  g.add(mk(SP(.012, 8, 6), MAT.metal('#C9A04A'), 0, .4, .21)); legs(g, metalOf(st) ? MAT.metal(metalOf(st)) : m, .46, .36, .1, .04, .014);
  blob(g, .5, .4, .6);
  return item(g, { key: 'ns', name: 'Komodin', desc: 'Tek çekmeceli başucu dolabı', price: [3500 * st.mult, 9000 * st.mult], sw: { label: 'Gövde', colors: PALETTE.wood, mats: [m] } });
}
function wardrobe(c) {
  const st = c.st, s = c.o.style, g = new THREE.Group(), w = 1.6, h = 2.25, d = .6, m = s === 'Japandi' || s === 'Bohem' ? MAT.wood(st.wood, .5) : MAT.std(st.cab, { r: .4 });
  g.add(mk(BX(w, h, d - .03), MAT.std('#EAE6DF', { r: .9 }), 0, h / 2 + .05, -.015));
  g.add(mk(BX(w - .04, .02, d - .1), m, 0, 1.7, -.02, false));
  const rail = mk(CY(.01, .01, w - .1, 8), MAT.metal('#C3C7CC'), 0, 1.95, -.02, false); rail.rotation.z = Math.PI / 2; g.add(rail);
  const cc = ['#2E3440', '#E9E4DC', '#B3603F', '#7A8C74', '#C9A15A', '#4A5A6E', '#E9C5C0', '#1E1F22'];
  for (let i = 0; i < 12; i++) g.add(mk(BX(.03, .75 + (i % 3) * .12, .42), MAT.fabric(cc[i % cc.length]), -w / 2 + .12 + i * .115, 1.55 - (i % 3) * .06, -.02, false));
  const doors = [];
  for (const sx of [-1, 1]) { const p = new THREE.Group(); p.position.set(sx * w / 2, 0, d / 2 - .01); const dm = mk(BX(w / 2 - .004, h, .025), m, -sx * w / 4, h / 2 + .05, 0); p.add(dm); p.add(mk(BX(.015, .4, .015), MAT.metal(s === 'Klasik' ? '#C9A04A' : '#1E1F22'), -sx * (w / 2 - .06), 1.1, .02)); g.add(p); doors.push([p, sx]); }
  g.add(mk(BX(w, .05, d), m, 0, .025, 0)); blob(g, w, d);
  return item(g, { key: 'ward', name: 'Gardırop', desc: '160 cm, iki kapaklı, askılı', price: [25000 * st.mult, 70000 * st.mult], move: true, rot: true, sw: { label: 'Kapak', colors: PALETTE.cab, mats: [m] },
    tog: { labels: ['Kapakları aç', 'Kapakları kapat'], on: false, set(on, anim) { this.on = on; doors.forEach(([p, sx]) => anim(p.rotation, 'y', on ? sx * 1.6 : 0, 700)); } } });
}
function bench(c) {
  const st = c.st, g = new THREE.Group(), f = MAT.fabric(c.o.style === 'Klasik' ? '#D3BE9C' : st.fabric2), wd = MAT.wood(st.wood, .5);
  g.add(mk(RB(1.3, .12, .42, .04, 4), f, 0, .44, 0)); g.add(mk(BX(1.3, .04, .42), wd, 0, .37, 0));
  legs(g, metalOf(st) ? MAT.metal(metalOf(st)) : wd, 1.24, .38, .36, .03, .018); blob(g, 1.3, .45, .7);
  return item(g, { key: 'bench', name: 'Yatak ucu puf', desc: 'Döşemeli oturma bankı', price: [5000, 12000], sw: { label: 'Döşeme', colors: PALETTE.fabric, mats: [f] } });
}
function kidBed(c) {
  const st = c.st, g = new THREE.Group(), wd = MAT.wood(st.wood, .5), bw = .95, bl = 1.95;
  g.add(mk(RB(bw, .22, bl, .02), wd, 0, .17, 0)); g.add(mk(RB(bw - .05, .18, bl - .05, .05, 4), MAT.fabric('#FBFAF7'), 0, .37, 0));
  const duv = MAT.fabric(c.o.style === 'Modern' ? '#9FD0D8' : '#F3C7BC'); g.add(mk(RB(bw + .02, .08, bl * .7, .04, 4), duv, 0, .48, bl * .14));
  g.add(mk(RB(.55, .14, .36, .06, 5), MAT.fabric('#FFFFFF'), 0, .53, -bl / 2 + .25));
  // ev çerçeve
  const pole = (x, z, h) => g.add(mk(BX(.045, h, .045), wd, x, h / 2 + .06, z));
  for (const sz of [-1, 1]) { pole(-bw / 2, sz * bl / 2, 1.45); pole(bw / 2, sz * bl / 2, 1.45); const r1 = mk(BX(.045, .75, .045), wd, -bw / 4, 1.75, sz * bl / 2); r1.rotation.z = -.9; g.add(r1); const r2 = mk(BX(.045, .75, .045), wd, bw / 4, 1.75, sz * bl / 2); r2.rotation.z = .9; g.add(r2); }
  const ridge = mk(BX(.045, .045, bl), wd, 0, 2.0, 0); g.add(ridge);
  // flama
  for (let i = 0; i < 9; i++) { const t = mk(new THREE.ConeGeometry(.045, .1, 3), MAT.fabric(['#F2B5C4', '#F4C542', '#9FD0D8'][i % 3]), 0, 1.92 - Math.sin(i / 8 * Math.PI) * .12, -bl / 2 + .2 + i * (bl - .4) / 8, false); t.rotation.x = Math.PI; g.add(t); }
  blob(g, bw, bl);
  return item(g, { key: 'kbed', name: 'Ev yatak', desc: '90×190 cm, masif çam, ev formlu çerçeve', price: [10000, 25000], sw: { label: 'Nevresim', colors: ['#F3C7BC', '#9FD0D8', '#F4E3A1', '#C8E0B4', '#E9E4DC', '#C9B6E4'], mats: [duv] } });
}
function desk(c) {
  const st = c.st, g = new THREE.Group(), wd = MAT.wood(st.wood, .5), R = rng(12);
  g.add(mk(RB(1.0, .03, .55, .01), wd, 0, .63, 0)); legs(g, MAT.wood(hexShade(st.wood, -.1)), .96, .5, .62, .03, .02);
  g.add(mk(BX(.9, .025, .24), wd, 0, 1.25, -.15)); books(g, 0, 1.262, -.15, .7, R, ['#F2B5C4', '#F4C542', '#9FD0D8', '#E86A5A', '#7FB04A']);
  g.add(mk(CY(.05, .04, .1, 16), MAT.gloss('#F4C542', .3), .35, .7, -.1)); for (let i = 0; i < 5; i++) g.add(mk(CY(.004, .004, .14, 6), MAT.std(['#E86A5A', '#3E5C76', '#7FB04A', '#F2B5C4', '#2E3440'][i]), .34 + (i % 3) * .01, .76, -.1 + i * .008));
  g.add(mk(BX(.3, .01, .21), MAT.std('#FFFFFF', { r: .9 }), -.1, .65, .05));
  blob(g, 1, .55, .7);
  return item(g, { key: 'desk', name: 'Çalışma masası', desc: '100 cm, raflı, yükseklik ayarlı', price: [5000, 12000], sw: { label: 'Ahşap', colors: PALETTE.wood, mats: [wd] } });
}
function chair(c) {
  const st = c.st, g = new THREE.Group(), m = MAT.std(c.o.style === 'Modern' ? '#3E5C76' : '#F2B5C4', { r: .4 });
  g.add(mk(RB(.4, .04, .4, .015), m, 0, .44, 0)); legs(g, MAT.wood(st.wood, .5), .36, .36, .44, .02, .016);
  g.add(mk(RB(.4, .26, .03, .015), m, 0, .7, -.19)); for (const s of [-1, 1]) g.add(mk(BX(.025, .36, .025), MAT.wood(st.wood), s * .17, .62, -.19));
  blob(g, .4, .4, .6);
  return item(g, { key: 'chair', name: 'Çocuk sandalyesi', desc: 'Ergonomik, devrilmez ayaklar', price: [2000, 5000], sw: { label: 'Renk', colors: ['#F2B5C4', '#3E5C76', '#F4C542', '#7FB04A', '#E9E4DC', '#E86A5A'], mats: [m] } });
}
function cubeShelf(c) {
  const st = c.st, g = new THREE.Group(), wd = MAT.wood('#F1EDE6', .5), cols = ['#F2B5C4', '#F4C542', '#9FD0D8', '#C8E0B4', '#E86A5A', '#C9B6E4'];
  const w = 1.1, h = .75, d = .36; g.add(mk(BX(w, h, d), wd, 0, h / 2, 0));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = -w / 2 + w / 6 + i * w / 3, y = h / 4 + j * h / 2; g.add(mk(BX(w / 3 - .05, h / 2 - .05, .02), MAT.std('#E2DCD2', { r: .8 }), x, y, d / 2 - .01, false)); g.add(mk(RB(w / 3 - .1, h / 2 - .12, d - .06, .03), MAT.fabric(cols[i + j * 3]), x, y - .02, .03)); }
  g.add(mk(SP(.09, 20, 14), MAT.gloss('#E86A5A', .4), -.3, h + .09, 0)); g.add(mk(BX(.16, .16, .16), MAT.std('#F4C542', { r: .5 }), .25, h + .08, 0));
  blob(g, w, d, .7);
  return item(g, { key: 'cube', name: 'Oyuncak rafı', desc: '6 kutulu, kumaş sepetli', price: [4000, 9000], sw: { label: 'Gövde', colors: PALETTE.wood, mats: [wd] } });
}
function teepee(c) {
  const g = new THREE.Group(), fab = MAT.fabric('#F4EFE6'), wd = MAT.wood('#D2A877', .6);
  const cone = mk(new THREE.ConeGeometry(.62, 1.4, 5, 1, true, 0, 5.2), new THREE.MeshStandardMaterial({ color: '#F4EFE6', roughness: 1, side: THREE.DoubleSide, bumpMap: texFabric(), bumpScale: .6 }), 0, .7, 0); g.add(cone);
  // direkler: koninin köşelerinden tepeye çıkıp tepede çaprazlanır
  const up = new THREE.Vector3(0, 1, 0), apex = new THREE.Vector3(0, 1.4, 0);
  for (let i = 0; i <= 5; i++) {
    const th = i * 5.2 / 5, b = new THREE.Vector3(Math.sin(th) * .64, 0, Math.cos(th) * .64), d = apex.clone().sub(b), L = d.length() * 1.2;
    const p = mk(CY(.013, .016, L, 6), wd, 0, 0, 0); p.quaternion.setFromUnitVectors(up, d.normalize()); p.position.copy(b).addScaledVector(d, L / 2); g.add(p);
  }
  g.add(mk(CY(.55, .55, .06, 30), MAT.fabric('#E9B8A6'), 0, .03, 0)); g.add(mk(RB(.4, .14, .3, .06, 4), MAT.fabric('#F4C542'), .05, .12, .1));
  blob(g, 1.2, 1.2, .7);
  return item(g, { key: 'tent', name: 'Oyun çadırı', desc: 'Pamuklu kanvas, minderli', price: [2000, 5000], sw: { label: 'Kumaş', colors: ['#F4EFE6', '#F3C7BC', '#9FD0D8', '#C8E0B4', '#F4E3A1'], mats: [cone.material] } });
}
function toys(c) {
  const g = new THREE.Group(), cols = ['#E86A5A', '#F4C542', '#7FB04A', '#3E5C76', '#F2B5C4'], R = rng(9);
  for (let i = 0; i < 7; i++) { const b = mk(BX(.09, .09, .09), MAT.std(cols[i % 5], { r: .5 }), (R() - .5) * .3, .045 + (i > 4 ? .09 : 0), (R() - .5) * .3); b.rotation.y = R() * 3; g.add(b); }
  g.add(mk(SP(.11, 24, 16), MAT.gloss('#3E5C76', .3), .3, .11, .1));
  return item(g, { key: 'toys', name: 'Ahşap bloklar', desc: 'Boyasız ahşap, 40 parça', price: [400, 1200] });
}
function bistroTable(c) {
  const st = c.st, g = new THREE.Group(), m = MAT.metal(c.o.style === 'Bohem' ? '#2A2B2E' : '#1E1F22', .4), top = c.o.style === 'Japandi' ? MAT.wood(st.wood, .5) : c.o.style === 'Bohem' ? MAT.std('#E9DCC8', { r: .5 }) : MAT.marble();
  g.add(mk(CY(.34, .34, .03, 40), top, 0, .73, 0)); g.add(mk(CY(.018, .018, .7, 10), m, 0, .37, 0)); g.add(mk(CY(.2, .22, .02, 30), m, 0, .01, 0));
  g.add(mk(CY(.04, .035, .1, 16), MAT.gloss('#FFFFFF', .2), .08, .8, -.05)); g.add(mk(CY(.04, .035, .1, 16), MAT.gloss('#FFFFFF', .2), -.12, .8, .08));
  const vg = plant(c, 'flowers', .18, '#E9E2D6', 11); vg.scale.setScalar(.55); vg.position.set(0, .745, 0); vg.traverse(o => o.userData.noPick = true); g.add(vg);
  blob(g, .7, .7, .7);
  return item(g, { key: 'btable', name: 'Bistro masa', desc: 'Ø68 cm, dış mekâna dayanıklı', price: [3000, 8000], sw: { label: 'Tabla', colors: ['#F1EEE9', '#E9DCC8', '#D2A877', '#1E1F22', '#7A8C74'], mats: [top] } });
}
function bistroChair(c) {
  const g = new THREE.Group(), m = MAT.metal(c.o.style === 'Bohem' ? '#2A2B2E' : '#1E1F22', .4), seat = c.o.style === 'Bohem' ? new THREE.MeshStandardMaterial({ map: texWeave(), roughness: .9 }) : MAT.wood(c.st.wood, .5);
  g.add(mk(CY(.2, .2, .03, 30), seat, 0, .46, 0)); legs(g, m, .36, .36, .45, .02, .012, 1);
  const back = mk(new THREE.TorusGeometry(.19, .012, 8, 24, Math.PI), m, 0, .62, -.17); back.rotation.x = -.15; g.add(back);
  for (const s of [-1, 1]) g.add(mk(CY(.012, .012, .2, 8), m, s * .19, .56, -.17));
  g.add(mk(RB(.3, .05, .3, .02), MAT.fabric(c.st.accent === '#22211E' ? '#9C8F7B' : c.st.accent), 0, .5, .01));
  blob(g, .42, .42, .6);
  return item(g, { key: 'bchair', name: 'Bistro sandalye', desc: 'Metal gövde, minderli', price: [1500, 4000], sw: { label: 'Minder', colors: PALETTE.fabric, mats: [g.children[g.children.length - 2].material] } });
}
function planter(c, w) {
  const g = new THREE.Group(), m = MAT.wood(c.o.style === 'Modern' ? '#2B2C30' : '#8A5A35', .7), R = rng(14);
  g.add(mk(BX(w, .38, .32), m, 0, .19, 0)); g.add(mk(BX(w - .04, .02, .28), MAT.std('#3B2A1E', { r: 1 }), 0, .36, 0, false));
  const greens = ['#3F7A45', '#4E8B4F', '#5C9A57', '#6FA05A'], im = new THREE.InstancedMesh(leafGeo(.18, .1), new THREE.MeshStandardMaterial({ roughness: .65, side: THREE.DoubleSide }), 120), d = dummy(), col = new THREE.Color();
  for (let i = 0; i < 120; i++) { d.position.set((R() - .5) * (w - .1), .37 + R() * .25, (R() - .5) * .22); d.rotation.set(-(.2 + R()), R() * 6.28, 0, 'YXZ'); d.scale.setScalar(.6 + R() * .6); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, col.set(greens[i % 4])); }
  im.castShadow = true; g.add(im);
  const fl = new THREE.InstancedMesh(SP(.028, 10, 8), MAT.std('#fff', { r: .7 }), 40), fc = ['#F2B5C4', '#FFFFFF', '#F4C542', '#E86A5A', '#C9B6E4'];
  for (let i = 0; i < 40; i++) { d.position.set((R() - .5) * (w - .15), .5 + R() * .2, (R() - .5) * .2); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); fl.setMatrixAt(i, d.matrix); fl.setColorAt(i, col.set(fc[i % 5])); }
  g.add(fl); blob(g, w, .35, .7);
  return item(g, { key: 'planter', name: 'Çiçeklik', desc: `${Math.round(w * 100)} cm ahşap saksılık, mevsimlik çiçekler`, price: [1500, 4500], move: false, sw: { label: 'Gövde', colors: PALETTE.wood, mats: [m] } });
}
function lantern(c, s = 1) {
  const g = new THREE.Group(), m = MAT.metal('#1E1F22', .45), h = .45 * s, w = .2 * s;
  g.add(mk(BX(w, .02, w), m, 0, .01, 0)); g.add(mk(new THREE.ConeGeometry(w * .75, .08 * s, 4), m, 0, h + .04 * s, 0).rotateY(Math.PI / 4));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mk(BX(.012, h, .012), m, x * w / 2, h / 2, z * w / 2));
  g.add(mk(BX(w - .01, h - .02, w - .01), MAT.glass(.12), 0, h / 2, 0, false));
  const cm = MAT.std('#F6EFE2', { r: .7, x: { emissive: '#FFB35C', emissiveIntensity: .05 } }); cm.userData.onI = 2.4; g.add(mk(CY(.035 * s, .035 * s, .12 * s, 14), cm, 0, .08 * s, 0, false));
  lampLight(g, 0, .2 * s, 0, 2.2, 3);
  blob(g, w, w, .5);
  return item(g, { key: 'lantern', name: 'Fener', desc: 'Metal gövde, LED mum', price: [600, 2000], tog: lampToggle(g, [cm]) });
}
function stringLights(c) {
  const g = new THREE.Group(), { W, D } = c, bulbs = [], R = rng(2);
  const bm = MAT.std('#FFF4DD', { r: .4, x: { emissive: '#FFD08A', emissiveIntensity: .15 } }); bm.userData.onI = 3; bm.userData.offI = .15;
  for (const [z, sag] of [[-D / 2 + .15, .28], [-.1, .22]]) {
    const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector3(-W / 2 + t * W, 2.42 - Math.sin(t * Math.PI) * sag, z + Math.sin(t * Math.PI) * .2)); }
    const cu = new THREE.CatmullRomCurve3(pts); g.add(mk(new THREE.TubeGeometry(cu, 40, .003, 4), MAT.std('#1a1a1a'), 0, 0, 0, false));
    for (let i = 1; i < 14; i++) { const p = cu.getPoint(i / 14); g.add(mk(SP(.022, 12, 10), bm, p.x, p.y - .03, p.z, false)); }
  }
  lampLight(g, -W / 4, 2.1, -D / 2 + .3, 3.5, 4); lampLight(g, W / 4, 2.1, -.1, 3.5, 4);
  void R; void bulbs;
  return item(g, { key: 'string', name: 'Işık zinciri', desc: '10 m, sıcak beyaz, dış mekân uyumlu', price: [400, 1200], move: false, rot: false, tog: lampToggle(g, [bm]) });
}
function pouf(c) {
  const g = new THREE.Group(), m = MAT.fabric(c.st.accent);
  g.add(mk(CY(.3, .3, .32, 30), m, 0, .16, 0)); g.add(mk(new THREE.TorusGeometry(.28, .04, 8, 30).rotateX(Math.PI / 2), m, 0, .32, 0)); blob(g, .6, .6, .7);
  return item(g, { key: 'pouf', name: 'Örgü puf', desc: 'Pamuk ip örgü, Ø60 cm', price: [1200, 3000], sw: { label: 'Renk', colors: PALETTE.fabric, mats: [m] } });
}

/* ---------- Katalog için ek modeller ---------- */
function lSofa(c) {
  const st = c.st, g = new THREE.Group(), D = .95, W = 2.75, L = 1.72, ins = .17, leather = c.o.style === 'Endüstriyel';
  const f = leather ? MAT.leather(st.fabric) : MAT.fabric(st.fabric), f2 = MAT.fabric(st.fabric2), acc = MAT.fabric(st.accent);
  const zc = L - D / 2, chX = W / 2 - (D + ins) / 2, chW = D - ins;
  g.add(mk(RB(W, .26, D, .05), f, 0, .3, 0));
  g.add(mk(RB(D, .26, L - D + .04, .05), f, W / 2 - D / 2, .3, D / 2 + (L - D) / 2 - .02));
  g.add(mk(RB(W, .52, .17, .05), f, 0, .6, -D / 2 + .085));
  g.add(mk(RB(ins + .01, .4, D, .06), f, -W / 2 + ins / 2, .46, 0));
  g.add(mk(RB(ins + .01, .4, L, .06), f, W / 2 - ins / 2, .46, -D / 2 + L / 2));
  const mainW = W - ins - D, cw = mainW / 2;
  for (let i = 0; i < 2; i++) {
    const x0 = -W / 2 + ins + cw * (i + .5);
    g.add(mk(RB(cw - .015, .17, D - .24, .07, 4), f, x0, .515, .08));
    const bc = mk(RB(cw - .02, .44, .2, .09, 4), f, x0, .78, -D / 2 + .22); bc.rotation.x = -.16; g.add(bc);
  }
  const z0 = -D / 2 + .24, z1 = zc - .03;
  g.add(mk(RB(chW - .015, .17, z1 - z0, .07, 4), f, chX, .515, (z0 + z1) / 2));
  const cb = mk(RB(chW - .02, .44, .2, .09, 4), f, chX, .78, -D / 2 + .22); cb.rotation.x = -.16; g.add(cb);
  const lm = metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(hexShade(st.wood, -.25));
  for (const [x, z] of [[-W / 2 + .07, -D / 2 + .07], [-W / 2 + .07, D / 2 - .07], [W / 2 - .07, -D / 2 + .07], [W / 2 - .07, zc - .07], [W / 2 - D + .07, zc - .07], [W / 2 - D - .05, D / 2 - .07]]) g.add(mk(CY(.022, .015, .17, 12), lm, x, .085, z));
  [[-W / 2 + .45, f2, -.25], [-W / 2 + .78, acc, -.1], [chX, f2, .15]].forEach(([x, m, r]) => { const p = mk(RB(.42, .4, .13, .07, 4), m, x, .76, -D / 2 + .36); p.rotation.set(-.25, r, r * .4); g.add(p); });
  blob(g, W, D); const b2 = blob(g, D, L - D); b2.position.set(W / 2 - D / 2, .003, D / 2 + (L - D) / 2);
  return item(g, { key: 'lsofa', name: 'L koltuk', desc: `Şezlonglu köşe takımı, 275×172 cm, ${leather ? 'deri' : 'kumaş'} döşeme`, price: [42000 * st.mult, 85000 * st.mult], sw: { label: 'Döşeme', colors: PALETTE.fabric, mats: [f] } });
}
function tvUnit(c) {
  const st = c.st, s = c.o.style, g = new THREE.Group(), w = 1.9;
  const body = s === 'Modern' || s === 'Endüstriyel' ? MAT.std('#2B2C30', { r: .45 }) : MAT.wood(st.wood, .5);
  g.add(mk(RB(w, .42, .42, .01), body, 0, .33, 0));
  legs(g, metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(hexShade(st.wood, -.2)), w - .06, .38, .12, .04, .015);
  for (let i = 1; i < 3; i++) g.add(mk(BX(.003, .38, .005), MAT.std('#000', { r: 1 }), -w / 2 + w / 3 * i, .33, .212));
  const tvW = 1.45, tvH = .83, base = .55, frame = MAT.gloss('#0C0D0F', .25);
  g.add(mk(BX(tvW, tvH, .035), frame, 0, base + .07 + tvH / 2, -.05));
  for (const sx of [-1, 1]) g.add(mk(BX(.05, .07, .2), frame, sx * .55, base + .035, -.05));
  const scr = new THREE.MeshStandardMaterial({ color: '#06070A', roughness: .06, metalness: .3, emissive: '#ffffff', emissiveIntensity: 0, emissiveMap: texView('garden', false) });
  scr.userData.onI = .95; scr.userData.offI = 0; scr.userData.fixedCol = true;
  g.add(mk(new THREE.PlaneGeometry(tvW - .03, tvH - .03), scr, 0, base + .07 + tvH / 2, -.031, false));
  const glow = new THREE.PointLight('#CFE2FF', 0, 4, 2); glow.position.set(0, base + .5, .5); glow.userData.fixedCol = true; g.add(glow);
  g.add(mk(CY(.06, .045, .22, 20), MAT.gloss(hexShade(st.accent, .15), .25), -w / 2 + .2, .65, 0));
  books(g, w / 2 - .3, .54, 0, .3, rng(21));
  blob(g, w, .42, .7);
  return item(g, { key: 'tv', name: 'TV ünitesi', desc: '190 cm kapaklı ünite ve 65″ televizyon', price: [16000 * st.mult, 45000 * st.mult], sw: { label: 'Ünite', colors: PALETTE.wood, mats: [body] },
    tog: { labels: ['Televizyonu aç', 'Televizyonu kapat'], on: false, set(on) { this.on = on; scr.emissiveIntensity = on ? .95 : 0; glow.intensity = on ? 2.2 : 0; } } });
}
function dChair(seat, frame) {
  const g = new THREE.Group();
  g.add(mk(RB(.46, .07, .46, .03, 3), seat, 0, .47, 0)); legs(g, frame, .42, .42, .44, .03, .016, .8);
  const b = mk(RB(.44, .34, .05, .025, 3), seat, 0, .79, -.215); b.rotation.x = -.08; g.add(b);
  for (const s of [-1, 1]) g.add(mk(BX(.03, .4, .03), frame, s * .19, .64, -.22));
  return g;
}
function diningSet(c) {
  const st = c.st, s = c.o.style, g = new THREE.Group(), tw = 1.8, td = .92;
  const top = s === 'Klasik' || s === 'Modern' ? MAT.marble() : MAT.wood(st.wood, .42);
  const lm = metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(hexShade(st.wood, -.12));
  g.add(mk(RB(tw, .045, td, .012), top, 0, .75, 0)); legs(g, lm, tw - .1, td - .1, .73, .05, .03, .75);
  const seat = s === 'Bohem' ? new THREE.MeshStandardMaterial({ map: texWeave(), roughness: .9, color: '#ffffff' }) : MAT.fabric(st.fabric2), frame = metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(st.wood, .5);
  const zz = td / 2 + .14;
  [[-.45, zz, Math.PI], [.45, zz, Math.PI], [-.45, -zz, 0], [.45, -zz, 0], [tw / 2 + .22, 0, -Math.PI / 2], [-tw / 2 - .22, 0, Math.PI / 2]].forEach(([x, z, r]) => { const ch = dChair(seat, frame); ch.position.set(x, 0, z); ch.rotation.y = r; g.add(ch); });
  const vg = plant(c, 'flowers', .22, '#E9E2D6', 13); vg.scale.setScalar(.6); vg.position.set(0, .773, 0); vg.traverse(o => o.userData.noPick = true); g.add(vg);
  blob(g, tw + .6, td + .6, .8);
  return item(g, { key: 'dining', name: 'Yemek takımı', desc: '180×92 cm masa ve 6 sandalye', price: [28000 * st.mult, 70000 * st.mult], sw: { label: 'Sandalye', colors: PALETTE.fabric, mats: [seat] } });
}
function dresser(c) {
  const st = c.st, g = new THREE.Group(), w = 1.2, m = c.o.style === 'Modern' ? MAT.std('#2B2C30', { r: .45 }) : MAT.wood(st.wood, .5), kn = MAT.metal(c.o.style === 'Klasik' ? '#C9A04A' : '#1E1F22');
  g.add(mk(RB(w, .82, .46, .012), m, 0, .55, 0)); legs(g, metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(hexShade(st.wood, -.2)), w - .06, .42, .14, .04, .016);
  for (let r = 0; r < 3; r++) { const y = .3 + r * .27; g.add(mk(BX(w - .02, .004, .005), MAT.std('#000', { r: 1 }), 0, y - .135, .232)); for (const sx of [-1, 1]) g.add(mk(SP(.014, 10, 8), kn, sx * w / 4, y, .24)); }
  g.add(mk(BX(.004, .8, .005), MAT.std('#000', { r: 1 }), 0, .55, .232));
  g.add(mk(CY(.05, .04, .2, 18), MAT.gloss(hexShade(st.accent, .2), .25), -.35, 1.06, 0));
  blob(g, w, .46, .7);
  return item(g, { key: 'dresser', name: 'Şifonyer', desc: '6 çekmeceli, 120 cm', price: [9000 * st.mult, 22000 * st.mult], sw: { label: 'Gövde', colors: PALETTE.wood.concat(PALETTE.cab.slice(2, 6)), mats: [m] } });
}
function bulbMat(i = 2.4, col = '#FFF4E0') { const m = MAT.std(col, { r: .4, x: { emissive: '#FFE2B8', emissiveIntensity: .08 } }); m.userData.onI = i; m.userData.offI = .08; return m; }
function arcLamp(c) {
  const st = c.st, g = new THREE.Group(), mm = MAT.metal(st.legs === 'gold' ? '#C9A04A' : '#B9BEC4', .25);
  g.add(mk(RB(.34, .07, .24, .02), MAT.marble(), 0, .035, 0));
  const pts = [[0, .07], [0, 1.1], [.12, 1.75], [.55, 2.1], [1.05, 2.12], [1.42, 1.95], [1.55, 1.82]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  g.add(mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, .012, 8), mm, 0, 0, 0));
  const sh = MAT.metal(st.legs === 'gold' ? '#C9A04A' : '#1E1F22', .35); sh.side = THREE.DoubleSide;
  g.add(mk(new THREE.SphereGeometry(.21, 32, 16, 0, 6.283, 0, Math.PI / 2), sh, 1.55, 1.66, 0, false));
  const bm = bulbMat(2.6); g.add(mk(SP(.05, 16, 12), bm, 1.55, 1.64, 0, false));
  lampLight(g, 1.55, 1.52, 0, 11, 6);
  blob(g, .4, .3, .6);
  return item(g, { key: 'arc', name: 'Ark lambader', desc: 'Mermer kaideli, 2,1 m kavisli gövde', price: [4500, 12000], tog: lampToggle(g, [bm]), sw: { label: 'Gövde', colors: PALETTE.metal, mats: [mm] } });
}
function trackSpot(c) {
  const g = new THREE.Group(), H = c.H, black = MAT.metal('#1E1F22', .45), len = 1.7, bm = bulbMat(3);
  g.add(mk(BX(len, .035, .045), black, 0, H - .018, 0, false));
  g.userData.lights = []; g.userData.li = 16;
  for (let i = 0; i < 3; i++) {
    const x = -len / 2 + .3 + i * (len - .6) / 2, tilt = (i - 1) * .45, hd = new THREE.Group(); hd.position.set(x, H - .06, 0); hd.rotation.z = tilt;
    hd.add(mk(CY(.008, .008, .05, 8), black, 0, .02, 0, false)); hd.add(mk(CY(.042, .05, .15, 24, true), black, 0, -.07, 0, false));
    hd.add(mk(new THREE.CircleGeometry(.038, 24).rotateX(Math.PI / 2), bm, 0, -.12, 0, false)); g.add(hd);
    const sp = new THREE.SpotLight('#FFE7C4', 0, 7, .42, .55, 2); sp.position.set(x, H - .2, 0); sp.target.position.set(x + Math.sin(-tilt) * -2.2, 0, 0);
    g.add(sp); g.add(sp.target); g.userData.lights.push(sp);
  }
  return item(g, { key: 'spot', name: 'Ray spot', desc: '170 cm ray, 3 yönlendirilebilir spot', price: [2500, 7500], rot: true, tog: lampToggle(g, [bm]) });
}
function sconce(c) {
  const st = c.st, g = new THREE.Group(), mm = MAT.metal(st.legs === 'gold' || c.o.style === 'Klasik' ? '#C9A04A' : '#1E1F22', .3);
  g.add(mk(CY(.06, .06, .02, 24).rotateX(Math.PI / 2), mm, 0, 0, .01)); const arm = mk(CY(.008, .008, .16, 8), mm, 0, 0, .09); arm.rotation.x = Math.PI / 2; g.add(arm);
  const sh = MAT.std('#F4EBDD', { r: .9, x: { emissive: '#FFD9A8', emissiveIntensity: .05, side: THREE.DoubleSide } }); sh.userData.onI = 1.5;
  g.add(mk(CY(.08, .11, .16, 28, true), sh, 0, .02, .19, false));
  lampLight(g, 0, 0, .2, 4, 4);
  return item(g, { key: 'sconce', name: 'Duvar apliği', desc: 'Kumaş başlıklı, sıcak beyaz', price: [900, 3200], move: true, rot: true, wall: 'back', tog: lampToggle(g, [sh]), sw: { label: 'Gövde', colors: PALETTE.metal, mats: [mm] } });
}
function ledStrip(c) {
  const g = new THREE.Group(), { W, D, H } = c, y = H - .1;
  const m = new THREE.MeshStandardMaterial({ color: '#FFD9A0', emissive: '#FFD9A0', emissiveIntensity: .1, roughness: .5 }); m.userData.onI = 2.6; m.userData.offI = .1; m.userData.fixedCol = true;
  const cove = MAT.std('#F7F5F1', { r: .9 });
  const runs = c.o.room === 'Balkon' ? [['l'], ['r']] : [['b'], ['l'], ['r']];
  runs.forEach(([s]) => {
    const len = s === 'b' ? W - .1 : D - .1, gg = new THREE.Group();
    gg.add(mk(BX(len, .1, .07), cove, 0, -.02, .035, false)); gg.add(mk(BX(len, .012, .012), m, 0, .035, .06, false));
    if (s === 'b') gg.position.set(0, y, -D / 2); if (s === 'l') { gg.position.set(-W / 2, y, 0); gg.rotation.y = Math.PI / 2; } if (s === 'r') { gg.position.set(W / 2, y, 0); gg.rotation.y = -Math.PI / 2; }
    g.add(gg);
  });
  g.userData.lights = []; g.userData.li = 3.2; g.userData.fixedCol = true;
  for (const [x, z] of [[-W / 3, -D / 2 + .3], [W / 3, -D / 2 + .3], [-W / 2 + .3, D / 4], [W / 2 - .3, D / 4]]) { const L = new THREE.PointLight('#FFD9A0', 0, 4.5, 2); L.position.set(x, H - .15, z); g.add(L); g.userData.lights.push(L); }
  return item(g, { key: 'led', name: 'Gizli LED şerit', desc: 'Tavan kenarı boyunca dolaylı aydınlatma', price: [(W * 2 + D) * 450, (W * 2 + D) * 1100], move: false, rot: false, tog: lampToggle(g, [m]),
    sw: { label: 'Işık rengi', colors: ['#FFD9A0', '#FFF1DE', '#D8E8FF', '#FFB8C6', '#C3B2FF', '#B5F0D8'], mats: [m], emis: true } });
}
function floorMirror(c) {
  const st = c.st, g = new THREE.Group(), w = .7, h = 1.75, fr = metalOf(st) ? MAT.metal(metalOf(st), .3) : MAT.wood(st.wood, .5);
  const body = new THREE.Group(); body.rotation.x = -.1; body.position.z = .08;
  body.add(mk(RB(w, h, .04, .02), fr, 0, h / 2, 0));
  body.add(mk(new THREE.PlaneGeometry(w - .08, h - .08), new THREE.MeshStandardMaterial({ color: '#dfe6ea', metalness: 1, roughness: .03 }), 0, h / 2, .021, false));
  g.add(body); blob(g, w, .3, .5);
  return item(g, { key: 'fmirror', name: 'Boy aynası', desc: '70×175 cm, duvara yaslanan', price: [3000, 9500], sw: { label: 'Çerçeve', colors: PALETTE.wood.concat(PALETTE.metal.slice(0, 3)), mats: [fr] } });
}
const mirrorMat = () => new THREE.MeshStandardMaterial({ color: '#dfe6ea', metalness: 1, roughness: .03 });
function chaise(c) {
  const st = c.st, g = new THREE.Group(), L = 1.6, w = .7, f = c.o.style === 'Endüstriyel' ? MAT.leather(st.fabric) : MAT.fabric(st.fabric2);
  const lm = metalOf(st) ? MAT.metal(metalOf(st)) : MAT.wood(hexShade(st.wood, -.25));
  legs(g, lm, w, L - .1, .23, .06, .018);
  g.add(mk(RB(w + .04, .06, L - .1, .02), MAT.wood(hexShade(st.wood, -.1)), 0, .26, 0));
  g.add(mk(RB(w, .14, L, .05, 4), f, 0, .36, 0));
  const back = mk(RB(w, .5, .16, .06, 4), f, 0, .6, -L / 2 + .16); back.rotation.x = -.55; g.add(back);
  const p = mk(RB(.42, .14, .14, .06, 4), MAT.fabric(st.accent), 0, .55, -L / 2 + .34); p.rotation.x = -.45; g.add(p);
  blob(g, w, L);
  return item(g, { key: 'chaise', name: 'Şezlong', desc: '160 cm, yatık sırtlı dinlenme koltuğu', price: [14000 * st.mult, 32000 * st.mult], sw: { label: 'Döşeme', colors: PALETTE.fabric, mats: [f] } });
}
function floorCushion(c) {
  const st = c.st, g = new THREE.Group(), f = MAT.fabric(st.accent), f2 = MAT.fabric(st.fabric2);
  g.add(mk(RB(.7, .1, .7, .045, 4), f2, 0, .05, 0)); g.add(mk(RB(.66, .09, .66, .04, 4), f, 0, .145, 0));
  g.add(mk(CY(.014, .014, .01, 12), MAT.std(hexShade(st.accent, -.3), { r: .9 }), 0, .19, 0));
  blob(g, .7, .7, .5);
  return item(g, { key: 'cushion', name: 'Yer minderi', desc: '70×70 cm, iki katlı kapitone minder', price: [900, 2800], sw: { label: 'Kumaş', colors: PALETTE.fabric, mats: [f] } });
}
function vanity(c) {
  const st = c.st, g = new THREE.Group(), w = 1.0, d = .45;
  const wd = c.o.style === 'Modern' ? MAT.std('#F4F2EE', { r: .4 }) : MAT.wood(st.wood, .5), mm = MAT.metal(metalOf(st) || (c.o.style === 'Klasik' ? '#C9A04A' : '#B9BEC4'), .3);
  legs(g, metalOf(st) ? MAT.metal(metalOf(st)) : wd, w - .04, d - .04, .62, .03, .018);
  g.add(mk(RB(w - .04, .12, d - .04, .01), wd, 0, .68, 0)); g.add(mk(RB(w, .04, d, .01), wd, 0, .76, 0));
  g.add(mk(BX(.004, .1, .005), MAT.std('#000', { r: 1 }), 0, .68, d / 2 - .019));
  for (const sx of [-1, 1]) g.add(mk(SP(.013, 10, 8), mm, sx * .22, .68, d / 2 - .01));
  const mir = new THREE.Group(); mir.position.set(0, 1.2, -d / 2 + .05);
  mir.add(mk(CY(.32, .32, .025, 48).rotateX(Math.PI / 2), mm, 0, 0, 0)); mir.add(mk(new THREE.CircleGeometry(.3, 48), mirrorMat(), 0, 0, .014, false));
  g.add(mir); g.add(mk(BX(.06, .1, .03), mm, 0, .83, -d / 2 + .05));
  g.add(mk(CY(.025, .025, .1, 16), MAT.gloss(hexShade(st.accent, .2), .2), .3, .83, .04)); g.add(mk(SP(.04, 16, 12), MAT.gloss('#F1ECE4', .2), .38, .82, -.05));
  const s = new THREE.Group(); s.position.set(0, 0, d / 2 + .16);
  s.add(mk(CY(.19, .19, .1, 28), MAT.fabric(st.fabric2), 0, .47, 0)); s.add(mk(CY(.02, .02, .42, 10), mm, 0, .21, 0)); s.add(mk(CY(.15, .16, .02, 28), mm, 0, .01, 0));
  g.add(s); blob(g, w, d + .45, .7);
  return item(g, { key: 'vanity', name: 'Makyaj masası', desc: '100 cm, yuvarlak aynalı, taburesiyle', price: [7000 * st.mult, 18000 * st.mult], sw: { label: 'Gövde', colors: PALETTE.wood.concat(PALETTE.cab.slice(0, 3)), mats: [wd] } });
}
function shoeCabinet(c) {
  const st = c.st, g = new THREE.Group(), w = 1.0, h = 1.0, d = .32;
  const cm = c.o.style === 'Modern' ? MAT.std('#F4F2EE', { r: .45 }) : MAT.wood(st.wood, .5), kn = MAT.metal(metalOf(st) || '#1E1F22'), line = MAT.std('#000', { r: 1 });
  g.add(mk(BX(w - .06, .08, d - .04), MAT.std('#2B2C30', { r: .8 }), 0, .04, -.01)); g.add(mk(RB(w, h, d, .01), cm, 0, h / 2 + .08, 0));
  for (let i = 1; i < 3; i++) g.add(mk(BX(w - .02, .004, .005), line, 0, .08 + h * i / 3, d / 2 + .001));
  for (let i = 0; i < 3; i++) g.add(mk(BX(.18, .015, .015), kn, 0, .08 + h * (i + 1) / 3 - .06, d / 2 + .012));
  g.add(mk(CY(.1, .06, .04, 24), MAT.gloss(hexShade(st.accent, .15), .25), -.25, h + .1, 0)); g.add(mk(CY(.05, .04, .24, 18), MAT.gloss('#F1ECE4', .25), .3, h + .2, 0));
  blob(g, w, d, .7);
  return item(g, { key: 'shoe', name: 'Ayakkabılık', desc: '3 kapaklı, 18 çift kapasiteli', price: [4500 * st.mult, 11000 * st.mult], sw: { label: 'Gövde', colors: PALETTE.wood.concat(PALETTE.cab.slice(0, 6)), mats: [cm] } });
}
function coatRack(c) {
  const st = c.st, g = new THREE.Group(), wd = metalOf(st) ? MAT.metal(metalOf(st), .35) : MAT.wood(st.wood, .5);
  g.add(mk(CY(.2, .22, .03, 36), wd, 0, .015, 0)); g.add(mk(CY(.02, .025, 1.75, 14), wd, 0, .9, 0)); g.add(mk(SP(.035, 16, 12), wd, 0, 1.79, 0));
  for (let i = 0; i < 4; i++) {
    const h = new THREE.Group(); h.rotation.y = i * Math.PI / 2;
    const arm = mk(CY(.008, .008, .13, 8), wd, .065, 1.66, 0); arm.rotation.z = -(Math.PI / 2 - .5); h.add(arm); h.add(mk(SP(.016, 12, 8), wd, .125, 1.7, 0)); g.add(h);
  }
  g.add(mk(RB(.11, .78, .42, .05, 3), MAT.fabric(st.accent), .15, 1.27, 0));
  const hm = MAT.fabric(hexShade(st.fabric, -.3)), hat = new THREE.Group(); hat.position.set(-.13, 1.72, 0); hat.rotation.z = .25;
  hat.add(mk(CY(.13, .13, .012, 32), hm, 0, 0, 0)); hat.add(mk(CY(.075, .08, .1, 28), hm, 0, .05, 0)); g.add(hat);
  blob(g, .45, .45, .6);
  return item(g, { key: 'coat', name: 'Portmanto', desc: '175 cm ayaklı askılık, 4 kancalı', price: [1500, 4800], sw: { label: 'Gövde', colors: PALETTE.wood.concat(PALETTE.metal.slice(0, 3)), mats: [wd] } });
}
function wallMirror(c) {
  const st = c.st, g = new THREE.Group(), r = .4, fr = metalOf(st) ? MAT.metal(metalOf(st), .3) : MAT.wood(st.wood, .5);
  g.add(mk(CY(r, r, .012, 64).rotateX(Math.PI / 2), MAT.std('#3a3a3a', { r: .8 }), 0, 0, .008, false));
  g.add(mk(new THREE.CircleGeometry(r - .005, 64), mirrorMat(), 0, 0, .016, false));
  g.add(mk(new THREE.TorusGeometry(r, .025, 12, 64), fr, 0, 0, .025));
  return item(g, { key: 'wmirror', name: 'Yuvarlak ayna', desc: '80 cm çaplı duvar aynası', price: [1800, 6500], move: true, rot: true, wall: 'back', sw: { label: 'Çerçeve', colors: PALETTE.wood.concat(PALETTE.metal.slice(0, 3)), mats: [fr] } });
}
function wallClock(c) {
  const st = c.st, g = new THREE.Group(), r = .17, fr = metalOf(st) ? MAT.metal(metalOf(st), .3) : MAT.wood(st.wood, .5), ink = MAT.std('#1E1F22', { r: .6 });
  g.add(mk(CY(r + .02, r + .02, .04, 48).rotateX(Math.PI / 2), fr, 0, 0, .02));
  g.add(mk(new THREE.CircleGeometry(r, 48), MAT.std('#F7F4EE', { r: .7 }), 0, 0, .041, false));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, t = mk(BX(.008, i % 3 ? .018 : .032, .003), ink, Math.sin(a) * (r - .03), Math.cos(a) * (r - .03), .043, false); t.rotation.z = -a; g.add(t); }
  const hand = (len, wid, z, ang, m) => { const geo = BX(wid, len, .003); geo.translate(0, len / 2 - .015, 0); const h = mk(geo, m, 0, 0, z, false); h.rotation.z = ang; g.add(h); };
  hand(.085, .011, .046, 1.047, ink); hand(.13, .007, .049, -1.047, ink); hand(.14, .003, .052, -3.4, MAT.std('#D6452F', { r: .6 }));
  g.add(mk(SP(.009, 10, 8), ink, 0, 0, .053, false));
  return item(g, { key: 'clock', name: 'Duvar saati', desc: '38 cm, sessiz mekanizma', price: [600, 2400], move: true, rot: true, wall: 'back', sw: { label: 'Çerçeve', colors: PALETTE.wood.concat(PALETTE.metal.slice(0, 3)), mats: [fr] } });
}
function wallShelf(c) {
  const st = c.st, g = new THREE.Group(), wd = MAT.wood(st.wood, .55), R = rng(11), w = 1.0, t = .0175;
  g.add(mk(BX(w, .035, .22), wd, 0, 0, .11)); g.add(mk(BX(w - .2, .035, .22), wd, .1, .38, .11));
  books(g, -.2, t, .11, .45, R);
  g.add(mk(CY(.05, .04, .16, 20), MAT.gloss(hexShade(st.accent, .1), .25), .3, t + .08, .11));
  g.add(mk(CY(.06, .05, .1, 20), MAT.std('#F1ECE4', { r: .55 }), .35, .38 + t + .05, .11));
  const leaves = mk(SP(.09, 16, 12), MAT.std('#4E8B4F', { r: .7 }), .35, .38 + t + .15, .11); leaves.scale.y = .8; g.add(leaves);
  const ph = mk(RB(.16, .2, .02, .005), MAT.wood(hexShade(st.wood, -.2), .5), -.12, .38 + t + .1, .08); ph.rotation.x = -.12; g.add(ph);
  ph.add(mk(new THREE.PlaneGeometry(.12, .16), new THREE.MeshStandardMaterial({ map: texArt('arch', [st.accent, st.fabric2, st.wood]), roughness: .9 }), 0, 0, .0115, false));
  return item(g, { key: 'wshelf', name: 'Duvar rafı', desc: 'İki katlı yüzer raf, 100 cm', price: [1200, 4000], move: true, rot: true, wall: 'back', sw: { label: 'Ahşap', colors: PALETTE.wood, mats: [wd] } });
}

/* ---------- Eşya kataloğu: at = floor | wall | ceil | room ---------- */
const CATALOG = [
  { id: 'oturma', label: 'Oturma', items: [
    { k: 'lsofa', hug: true, n: 'L koltuk', make: lSofa }, { k: 'sofa3', hug: true, n: 'Üçlü kanepe', make: c => sofa(c, 2.25) }, { k: 'sofa2', hug: true, n: 'İkili kanepe', make: c => sofa(c, 1.7) },
    { k: 'arm', n: 'Berjer', make: armchair }, { k: 'pouf', n: 'Puf', make: pouf }, { k: 'bench', n: 'Bank', make: bench }, { k: 'stool', n: 'Bar taburesi', make: stool },
    { k: 'chaise', n: 'Şezlong', make: chaise }, { k: 'cushion', n: 'Yer minderi', make: floorCushion }] },
  { id: 'masa', label: 'Masa', items: [
    { k: 'dining', n: 'Yemek takımı', make: diningSet }, { k: 'ct', n: 'Orta sehpa', make: coffeeTable }, { k: 'side', n: 'Yan sehpa', make: sideTable },
    { k: 'desk', hug: true, n: 'Çalışma masası', make: desk }, { k: 'btable', n: 'Bistro masa', make: bistroTable }, { k: 'bchair', n: 'Sandalye', make: bistroChair },
    { k: 'vanity', hug: true, n: 'Makyaj masası', make: vanity }] },
  { id: 'depo', label: 'Depolama', items: [
    { k: 'tv', hug: true, n: 'TV ünitesi', make: tvUnit }, { k: 'shelf', hug: true, n: 'Kitaplık', make: c => shelf(c, 1.2, 1.9) }, { k: 'sb', hug: true, n: 'Konsol', make: c => sideboard(c, 1.6) },
    { k: 'dresser', hug: true, n: 'Şifonyer', make: dresser }, { k: 'cube', hug: true, n: 'Küp raf', make: cubeShelf },
    { k: 'shoe', hug: true, n: 'Ayakkabılık', make: shoeCabinet }, { k: 'coat', n: 'Portmanto', make: coatRack },
    { k: 'wshelf', n: 'Duvar rafı', make: wallShelf, at: 'wall', y: 1.3 }] },
  { id: 'yatak', label: 'Yatak odası', items: [
    { k: 'bed', hug: true, n: 'Çift kişilik yatak', make: bed }, { k: 'kbed', hug: true, n: 'Tek kişilik yatak', make: kidBed }, { k: 'ward', hug: true, n: 'Gardırop', make: wardrobe },
    { k: 'ns', hug: true, n: 'Komodin', make: nightstand }, { k: 'fmirror', hug: true, n: 'Boy aynası', make: floorMirror }] },
  { id: 'isik', label: 'Aydınlatma', items: [
    { k: 'fl', n: 'Lambader', make: floorLamp }, { k: 'arc', n: 'Ark lambader', make: arcLamp },
    { k: 'pglobe', n: 'Opal küre sarkıt', make: c => pendant(c, 'globe', .5), at: 'ceil' }, { k: 'ppaper', n: 'Kâğıt abajur', make: c => pendant(c, 'paper', .45), at: 'ceil' },
    { k: 'pdome', n: 'Metal kubbe sarkıt', make: c => pendant(c, 'dome', .6), at: 'ceil' }, { k: 'prattan', n: 'Hasır sarkıt', make: c => pendant(c, 'rattan', .45), at: 'ceil' },
    { k: 'pchand', n: 'Avize', make: c => pendant(c, 'chandelier', .6), at: 'ceil' }, { k: 'spot', n: 'Ray spot', make: trackSpot, at: 'ceil' },
    { k: 'sconce', n: 'Duvar apliği', make: sconce, at: 'wall', y: 1.75 }, { k: 'led', n: 'Gizli LED şerit', make: ledStrip, at: 'room', one: true },
    { k: 'lantern', n: 'Fener', make: c => lantern(c) }] },
  { id: 'dekor', label: 'Bitki & dekor', items: [
    { k: 'fig', n: 'Keman yapraklı incir', make: c => plant(c, 'fig', 1.6, null, 31) }, { k: 'olive', n: 'Zeytin ağacı', make: c => plant(c, 'olive', 1.6, '#C7784B', 32) },
    { k: 'palm', n: 'Areka palmiyesi', make: c => plant(c, 'palm', 1.3, null, 33) }, { k: 'snake', n: 'Paşa kılıcı', make: c => plant(c, 'snake', 1, null, 34) },
    { k: 'bush', n: 'Yeşil bitki', make: c => plant(c, 'bush', .6, null, 35) }, { k: 'flowers', n: 'Çiçekli bitki', make: c => plant(c, 'flowers', .55, null, 36) },
    { k: 'rugr', n: 'Halı', make: c => rug(c, 2.4, 1.7, c.st.rug === 'plain' ? 'plain' : c.st.rug || 'stripe', ['#E7E2D9', '#9C8F7B', '#4A5A6E']), rug: true },
    { k: 'rugo', n: 'Yuvarlak halı', make: c => rug(c, 1.8, 1.8, 'round', ['#E9DFD0', '#C9B08E', '#F4EFE6'], true), rug: true },
    { k: 'art', n: 'Tablo', make: c => wallArt(c, 1.0, .75, 'arch'), at: 'wall', y: 1.6 },
    { k: 'wmirror', n: 'Yuvarlak ayna', make: wallMirror, at: 'wall', y: 1.55 }, { k: 'clock', n: 'Duvar saati', make: wallClock, at: 'wall', y: 1.95 }] },
];
const CAT_BY = Object.fromEntries(CATALOG.flatMap(x => x.items.map(e => [e.k, e])));

/* =========================================================
   Motor
   ========================================================= */
const LIGHT_KEY = 'mou-3d-light-v1', LAYOUT_KEY = 'mou-3d-v1';
const lightPrefs = (() => { try { return JSON.parse(localStorage.getItem(LIGHT_KEY)) || {}; } catch (e) { return {}; } })();
const R3 = { built: null, items: [], anims: [], dirty: true, night: false, running: false, tod: TOD[lightPrefs.tod] ? lightPrefs.tod : 'ogle', kt: KTEMP[lightPrefs.kt] ? lightPrefs.kt : 'sicak', bright: clamp(+lightPrefs.bright || 1, .6, 1.5), view: 0, drawer: null, ccat: 'oturma' };
R3.night = TOD[R3.tod].night;
function anim(obj, prop, to, ms = 500) { const from = obj[prop], t0 = performance.now(); R3.anims.push({ obj, prop, from, to, t0, ms }); kick(); }
function draw() { if (R3.composer) R3.composer.render(); else R3.renderer.render(R3.scene, R3.camera); }
// Çizim döngüsü sadece bir şey değiştiğinde çalışır; boştayken uyur.
// R3.dirty = true yazılan her yer döngüyü otomatik uyandırır (kaçan çizim olmaz).
let _r3dirty = true;
Object.defineProperty(R3, 'dirty', { get: () => _r3dirty, set: v => { _r3dirty = v; if (v) wake(); } });
function wake() { if (!R3.running && R3.host?.isConnected) { R3.running = true; R3.idle = 0; requestAnimationFrame(loop); } }
function kick() { R3.dirty = true; }
// Telefon/tablet: seçili eşyanın halkası yanıp sönmez (her karede tam sahne çizimi kaydırmayı kilitliyordu)
const LOW_POWER = matchMedia('(pointer: coarse)').matches || matchMedia('(max-width: 820px)').matches;
const pulseOn = () => R3.ring?.visible && !LOW_POWER && R3.onScreen !== false && !document.hidden;
function loop(now) {
  if (!R3.host?.isConnected) { R3.running = false; return; }
  if (R3.controls.update()) R3.dirty = true;
  if (R3.anims.length) { R3.anims = R3.anims.filter(a => { const t = clamp((now - a.t0) / a.ms, 0, 1); a.obj[a.prop] = lerp(a.from, a.to, ease(t)); return t < 1; }); R3.dirty = true; }
  // halka nabzı: saniyede ~12 kare yeter (60 değil), ekran dışındayken hiç çizme
  if (pulseOn() && now - (R3.lastPulse || 0) > 80) { R3.lastPulse = now; R3.ring.material.opacity = .55 + Math.sin(now / 260) * .25; R3.dirty = true; }
  if (R3.dirty) { R3.idle = 0; _r3dirty = false; try { cutaway(); draw(); } catch (e) { console.error('3B çizim hatası', e); } }
  else R3.idle = (R3.idle || 0) + 1;
  // ~0,5 sn hiçbir şey değişmediyse döngüyü durdur; bir sonraki değişiklik wake() ile yeniden başlatır
  if (R3.idle > 30 && !R3.anims.length && !pulseOn()) { R3.running = false; return; }
  requestAnimationFrame(loop);
}

const ICON = {
  rot: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>', del: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>', reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>', bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', undo: '<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-7a1.5 1.5 0 0 1 3 0v7M14 11.5v-5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a6 6 0 0 1-5-2.7L3 15a1.5 1.5 0 0 1 2.4-1.8L8 16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  cube: '<path d="M12 2.5 3.5 7v10l8.5 4.5 8.5-4.5V7z"/><path d="M3.5 7 12 11.5 20.5 7M12 11.5v10"/>', shot: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  rise: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 3v6M9 6l3-3 3 3M4.5 11.5l1.4 1M19.5 11.5l-1.4 1"/>', dusk: '<path d="M3 18h18M6 21h12M7 15a5 5 0 0 1 10 0M12 4v5M9 7l3 2 3-2"/>',
  sofa: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM5 17v2M19 17v2"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
};
const ic = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;

// eşya seçili değilken panelde görünen kısa yardım
const S3_EMPTY = () => matchMedia('(max-width: 820px)').matches
  ? `<div class="s3-empty">${ic('hand', 18)}<span><b>Bir eşyaya dokun:</b> sürükleyerek taşı, buradan döndür ve rengini değiştir. Boş yeri kaydırınca oda döner.</span></div>`
  : `<div class="s3-empty">${ic('hand', 18)}<span><b>Bir eşyaya tıkla:</b> sürükleyerek taşı, döndürme ve renk ayarları burada açılır. Boş alanı sürükle: oda döner · tekerlek: yakınlaş.</span></div>`;
function createHost() {
  const host = document.createElement('div'); host.className = 's3';
  host.innerHTML = `<div class="s3-vp"><div class="s3-canvas"></div>
    <div class="s3-load"><span class="s3-spin"></span><b>3B oda hazırlanıyor…</b><small>Işık, gölge ve malzemeler hesaplanıyor</small></div>
    <div class="s3-top"><span class="s3-hint">${ic('hand', 15)}<span>Eşyaya dokun · sürükleyip döndür</span></span>
      <span class="s3-tools">
        <button class="s3-btn s3-addbtn" data-s3="drawer" data-c="add" title="Odaya eşya ekle">${ic('plus', 17)}<span>Eşya ekle</span></button>
        <button class="s3-btn" data-s3="drawer" data-c="light" title="Işık ayarları">${ic('bulb')}</button>
        <button class="s3-btn" data-s3="view" title="Kamera açısını değiştir">${ic('cube')}</button>
        <button class="s3-btn" data-s3="night" title="Gündüz / gece">${ic('moon')}</button>
        <button class="s3-btn" data-s3="shot" title="Görüntüyü indir">${ic('shot')}</button>
        <button class="s3-btn" data-s3="reset" title="Görünümü sıfırla">${ic('reset')}</button></span></div>
    <div class="s3-view-l"></div>
    <button class="s3-sum" data-s3="drawer" data-c="list"></button>
    <div class="s3-drawer" hidden></div></div>
    <div class="s3-panel">${S3_EMPTY()}</div>`;
  host.addEventListener('input', e => {
    if (e.target.dataset.s3r === 'rot' || e.target.dataset.s3r === 'rot-num') { // serbest açı: 0–359° (slider veya sayısal giriş)
      const g = R3.sel; if (!g?.userData.item.rot) return;
      const deg = ((Math.round(+e.target.value || 0) % 360) + 360) % 360;
      g.rotation.y = deg * Math.PI / 180; placeRing(g); syncRotUI(g);
      R3.dirty = true; kick(); persist(); return;
    }
    if (e.target.dataset.s3r !== 'bright') return;
    R3.bright = e.target.value / 100; applyExposure(); saveLight();
    const l = R3.host.querySelector('.s3-bright-v'); if (l) l.textContent = '%' + e.target.value;
  });
  return host;
}

function setupRenderer(host) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  // netlik: ekranın gerçek piksel yoğunluğunda çiz (retina/telefon ekranlarında bulanıklık olmasın)
  R3.dpr = Math.min(devicePixelRatio || 1, 2);
  r.setPixelRatio(R3.dpr);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = DAY.exp; r.outputColorSpace = THREE.SRGBColorSpace;
  R3.maxAniso = r.capabilities.getMaxAnisotropy();
  host.querySelector('.s3-canvas').appendChild(r.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#1A1D24');
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = DAY.env;
  const cam = new THREE.PerspectiveCamera(42, 1.5, .05, 80);
  const ctl = new OrbitControls(cam, r.domElement); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.enablePan = false; ctl.rotateSpeed = .6; ctl.zoomSpeed = .8;
  ctl.minPolarAngle = .35; ctl.maxPolarAngle = 1.52; ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity; // 360° serbest dönüş
  ctl.addEventListener('change', () => { R3.dirty = true; });
  ctl.addEventListener('start', () => { host.classList.add('used'); });
  const ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 64), new THREE.MeshBasicMaterial({ color: '#FACC15', transparent: true, opacity: .88, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .012; ring.visible = false; ring.userData.noPick = true; ring.renderOrder = 2; scene.add(ring);
  // 3B tuval üstü serbest döndürme tutamacı (0°–360° elle çevir)
  const rotHandle = new THREE.Group();
  const rhStem = new THREE.Mesh(new THREE.BoxGeometry(.03, .016, .28), new THREE.MeshBasicMaterial({ color: '#38BDF8', depthTest: false }));
  rhStem.position.set(0, .02, .14); rhStem.renderOrder = 3; rotHandle.add(rhStem);
  const rhKnob = new THREE.Mesh(new THREE.SphereGeometry(.095, 20, 16), new THREE.MeshBasicMaterial({ color: '#38BDF8', depthTest: false }));
  rhKnob.position.set(0, .05, .3); rhKnob.renderOrder = 4; rotHandle.add(rhKnob);
  rotHandle.visible = false; scene.add(rotHandle);
  Object.assign(R3, { renderer: r, scene, camera: cam, controls: ctl, ring, rotHandle, host });
  if (EffectComposer) {
    try {
      const comp = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
      comp.setPixelRatio(R3.dpr);
      comp.addPass(new RenderPass(scene, cam));
      const ao = new GTAOPass(scene, cam, 4, 4);
      ao.output = GTAOPass.OUTPUT.Default; ao.blendIntensity = 1;
      ao.updateGtaoMaterial({ radius: .5, distanceExponent: 1.5, thickness: 1.4, scale: 1.15, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 7, radiusExponent: 1, rotation: 2 * Math.PI, samples: 16 });
      comp.addPass(ao); comp.addPass(new OutputPass());
      R3.composer = comp; R3.ao = ao;
    } catch (e) { console.warn('AO kapalı', e); R3.composer = null; }
  }
  const ro = new ResizeObserver(() => resize()); ro.observe(host); ro.observe(host.querySelector('.s3-canvas'));
  // tuval ekran dışına kaydırılınca nabız çizimini durdur, geri gelince devam et
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(es => { R3.onScreen = es[0].isIntersecting; if (R3.onScreen) kick(); }).observe(host.querySelector('.s3-canvas'));
  }
  r.domElement.addEventListener('webglcontextlost', ev => {
    ev.preventDefault();
    R3.running = false;
    console.warn('[MOU 3B] WebGL bağlamı askıya alındı, kurtarma bekleniyor…');
  });
  r.domElement.addEventListener('webglcontextrestored', () => {
    console.info('[MOU 3B] WebGL bağlamı kurtarıldı, sahne yenileniyor.');
    TEX.clear(); THUMBS.clear();
    if (R3.c && R3.cat) { R3.built = null; build(R3.c.o, R3.cat); }
    kick();
  });
  bindPointer(r.domElement);
  host.addEventListener('click', e => { const b = e.target.closest('[data-s3]'); if (b) { e.stopPropagation(); e.preventDefault(); uiAction(b.dataset.s3, b); } });
  document.addEventListener('keydown', e => { if (!R3.sel || !R3.host.isConnected || /input|textarea|select/i.test(e.target.tagName)) return; if (e.key === 'Escape') select(null); if (e.key === 'Delete') uiAction('del'); if (e.key.toLowerCase() === 'r') uiAction('rot', { dataset: { c: e.shiftKey ? '-15' : '15' } }); });
}
function resize() {
  // ölçü tuvalin kutusundan: mobilde panel tuvalin altına aktığı için host daha uzun olabilir
  const h = R3.host, cw = h.querySelector('.s3-canvas') || h, w = cw.clientWidth, hh = cw.clientHeight; if (!w || !hh) return;
  R3.renderer.setSize(w, hh, false); R3.composer?.setSize(w, hh); R3.camera.aspect = w / hh; R3.camera.updateProjectionMatrix();
  if (R3.c && !h.classList.contains('used')) frame(R3.c);
  R3.dirty = true; kick();
}
function frame(c) {
  const cam = R3.camera, ctl = R3.controls, { W, D } = c;
  const hf = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
  // dar/dikey ekranda odanın tamamını sığdırmak yerine merkezi kadrajla (fazla tavan görünmesin)
  const fitW = cam.aspect < 1.15 ? W / 2 * .8 : W / 2 + .25;
  const need = fitW / Math.tan(hf / 2), dist = clamp(need, 2.2, 22);
  ctl.target.set(0, c.o.room === 'Balkon' ? .9 : Math.min(1.25, c.H * .38), -D * .12);
  cam.position.set(W * .1, Math.min(1.85, c.H * .58), -D / 2 + dist * .98);
  ctl.minDistance = 1.4; ctl.maxDistance = dist + 5; ctl.update(); R3.dirty = true;
}

/* ---------- seçim ve dokunma ---------- */
const ray = () => R3._ray ||= new THREE.Raycaster();
function pick(ev) {
  const r = R3.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  const rc = ray(); rc.setFromCamera(v, R3.camera);
  const hits = rc.intersectObjects(R3.furn.children.concat(R3.c?.ops || []), true);
  for (const h of hits) { if (h.object.userData.noPick) continue; let o = h.object; while (o && !o.userData.owner && !o.userData.item) o = o.parent; const own = o?.userData.owner || (o?.userData.item ? o : null); if (own && own.visible) return own; }
  return null;
}
function floorPoint(ev, h = 0) {
  const r = R3.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  const rc = ray(); rc.setFromCamera(v, R3.camera); const p = new THREE.Vector3();
  return rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -h), p) ? p : null;
}
function bindPointer(el) {
  let down = null, drag = null, hoverT = 0;
  const hitRotHandle = ev => {
    if (!R3.rotHandle?.visible || !R3.sel?.userData.item?.rot) return false;
    const r = R3.renderer.domElement.getBoundingClientRect(), v = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    const rc = ray(); rc.setFromCamera(v, R3.camera);
    return rc.intersectObject(R3.rotHandle, true).length > 0;
  };
  el.addEventListener('pointerdown', e => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (hitRotHandle(e)) {
      drag = { it: R3.sel, rotDrag: true, moved: false };
      R3.controls.enabled = false;
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      return;
    }
    const it = R3.sel && pick(e) === R3.sel ? R3.sel : null;
    if (it && it.userData.item.opening) {
      // pencere / kapı: imleç hangi duvara giderse oraya kayar (4 duvar serbest)
      const hit = wallHit(e), an = opAnchor(it);
      if (hit) { drag = { it, op: true, side: an.side, off: { a: hit.side === an.side ? hit.along - an.a : 0, y: it.userData.op.kind === 'win' ? hit.y - an.y : 0 }, moved: false }; R3.controls.enabled = false; try { el.setPointerCapture(e.pointerId); } catch (_) {} }
    } else if (it && it.userData.item.move) {
      // sürükleme düzlemi eşyanın tutulduğu yükseklikte: imleç eşyayla birlikte, kayma olmadan ilerler
      const bb = new THREE.Box3().setFromObject(it), u = it.userData.item, h = u.wall || u.ceil ? (bb.min.y + bb.max.y) / 2 : clamp((bb.min.y + bb.max.y) / 2, 0, 1);
      const p = floorPoint(e, h); if (p) { drag = { it, h, off: it.position.clone().sub(p), moved: false }; R3.controls.enabled = false; try { el.setPointerCapture(e.pointerId); } catch (_) {} }
    }
  }, true); // yakalama evresi: sürükleme başlarsa kamera dönmesin
  el.addEventListener('pointermove', e => {
    if (drag?.rotDrag) {
      const p = floorPoint(e, drag.it.position.y || 0); if (!p) return;
      drag.it.rotation.y = Math.atan2(p.x - drag.it.position.x, p.z - drag.it.position.z);
      drag.moved = true; placeRing(drag.it); syncRotUI(drag.it); R3.dirty = true; kick(); return;
    }
    if (drag?.op) {
      const hit = wallHit(e);
      if (hit) { const off = hit.side === drag.side ? drag.off : { a: 0, y: drag.off.y }; if (moveOp(drag.it, hit, off)) { drag.side = hit.side; drag.off = off; drag.moved = true; } }
      return;
    }
    if (drag) {
      const p = floorPoint(e, drag.h); if (!p) return; const c = R3.c, n = p.add(drag.off), box = new THREE.Box3().setFromObject(drag.it), hx = (box.max.x - box.min.x) / 2, hz = (box.max.z - box.min.z) / 2;
      const wall = drag.it.userData.item.wall; // duvar eşyası yalnızca kendi duvarı boyunca kayar
      if (wall !== 'left' && wall !== 'right') drag.it.position.x = clamp(n.x, -c.W / 2 + hx, c.W / 2 - hx);
      if (wall !== 'back' && wall !== 'front') drag.it.position.z = clamp(n.z, -c.D / 2 + hz, c.D / 2 - hz);
      drag.moved = true; placeRing(drag.it); R3.dirty = true; kick(); return;
    }
    if (e.pointerType === 'mouse' && performance.now() - hoverT > 50) {
      hoverT = performance.now();
      if (hitRotHandle(e)) { el.style.cursor = 'ew-resize'; return; }
      const h = pick(e); el.style.cursor = h ? (h === R3.sel && h.userData.item.move ? 'move' : 'pointer') : 'grab'; setHover(h);
    }
  });
  const end = e => {
    if (drag) { R3.controls.enabled = true; if (drag.moved) { down = null; drag = null; persist(); return; } drag = null; }
    if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
    if (moved < 7 && dt < 600) {
      const h = pick(e);
      // pencere/kapı seçiliyken boş bir duvar noktasına dokunmak onu oraya taşır
      if (!h && R3.sel?.userData.item.opening) { const hit = wallHit(e); if (hit && moveOp(R3.sel, hit, { a: 0, y: 0 })) { persist(); return; } }
      select(h);
    }
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', () => { down = null; if (drag) { drag = null; R3.controls.enabled = true; } });
  el.addEventListener('pointerleave', () => setHover(null));
}
function tintItem(g, on, col = '#FF7A45', k = .14) {
  g.traverse(o => { if (!o.isMesh || o.userData.noPick) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { if (!m.emissive || m.userData.onI !== undefined) return; if (m.userData.e0 === undefined) { m.userData.e0 = m.emissive.getHex(); m.userData.ei0 = m.emissiveIntensity; } if (on) { m.emissive.set(col); m.emissiveIntensity = m.userData.ei0 > .3 ? m.userData.ei0 : k; } else { m.emissive.setHex(m.userData.e0); m.emissiveIntensity = m.userData.ei0; } }); });
  R3.dirty = true;
}
function setHover(h) {
  if (R3.hov === h) return;
  if (R3.hov && R3.hov !== R3.sel) tintItem(R3.hov, false);
  R3.hov = h; if (h && h !== R3.sel) tintItem(h, true, '#FFB089', .08); kick();
}
function placeRing(g) {
  const box = new THREE.Box3().setFromObject(g), cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, r = Math.max(.3, Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2 + .12);
  R3.ring.position.set(cx, .012, cz); R3.ring.scale.setScalar(r); R3.ring.visible = box.min.y < .4;
  if (R3.rotHandle) {
    const showH = R3.ring.visible && !!g.userData.item?.rot;
    R3.rotHandle.visible = showH;
    if (showH) {
      const ang = g.rotation.y || 0;
      R3.rotHandle.position.set(cx + Math.sin(ang) * r, .012, cz + Math.cos(ang) * r);
      R3.rotHandle.rotation.y = ang;
    }
  }
}
function select(g) {
  if (R3.sel && R3.sel !== g) tintItem(R3.sel, false);
  R3.sel = g; const panel = R3.host.querySelector('.s3-panel');
  if (!g) { R3.ring.visible = false; if (R3.rotHandle) R3.rotHandle.visible = false; panel.classList.remove('sel'); panel.innerHTML = S3_EMPTY(); kick(); return; }
  tintItem(g, true, '#FACC15', .11); placeRing(g);
  const sy = g.scale.y; anim(g.scale, 'y', sy * 1.04, 140); setTimeout(() => anim(g.scale, 'y', sy, 220), 150);
  renderPanel(); kick();
  R3.host.classList.add('used');
}
function renderPanel() {
  const g = R3.sel; if (!g) return;
  const it = g.userData.item, panel = R3.host.querySelector('.s3-panel');
  const lo = it.price[0], hi = it.price[1];
  const isCustomSw = it.sw?.cur && !it.sw.colors.includes(it.sw.cur);
  const ralInfo = it.sw?.ralLabel || (it.sw?.cur && window.MOU_RAL?.BY_HEX[it.sw.cur.toUpperCase()]?.label) || '';
  const sw = it.sw ? `<div class="s3-sw"><span>${esc3(it.sw.label)}${ralInfo ? ` · <em style="font-style:normal;color:#FFB089">${esc3(ralInfo)}</em>` : ''}</span><div>${it.sw.colors.map(cl => `<button data-s3="sw" data-c="${esc3(cl)}" style="background:${esc3(cl)}" class="${(it.sw.cur || '') === cl ? 'on' : ''}" aria-label="${esc3(cl)}"></button>`).join('')}${isCustomSw ? `<button data-s3="sw" data-c="${esc3(it.sw.cur)}" style="background:${esc3(it.sw.cur)}" class="on" title="${esc3(ralInfo || it.sw.cur)}" aria-label="${esc3(ralInfo || it.sw.cur)}"></button>` : ''}<button data-s3="ral" class="s3-ral-btn" title="213 Resmi RAL Classic kodundan seç">+ RAL</button></div></div>` : '';
  // 1. satır: ad · fiyat · işlemler · kapat   2. satır: renk + döndürme
  const rot = it.rot ? `<div class="s3-rot"><span>Açı <em class="s3-rot-v">${degOf(g)}°</em> <input type="number" class="s3-rot-num" min="0" max="359" step="1" value="${degOf(g)}" data-s3r="rot-num" aria-label="Açı derece"></span>
      <input type="range" min="0" max="359" step="1" value="${degOf(g)}" data-s3r="rot" aria-label="Döndürme açısı" title="Sürükle, derece yaz ya da mavi 3B tutamacı çevir">
      <div class="s3-rot-b"><button data-s3="rot" data-c="-15" class="s3-a" title="15° sola">−15°</button><button data-s3="rot" data-c="-1" class="s3-a" title="1° sola">−1°</button><button data-s3="rot" data-c="1" class="s3-a" title="1° sağa">+1°</button><button data-s3="rot" data-c="15" class="s3-a" title="15° sağa">+15°</button><button data-s3="rot" data-c="90" class="s3-a" title="Çeyrek tur">${ic('rot', 14)}90°</button></div></div>` : '';
  panel.innerHTML = `<div class="s3-r1">
      <div class="s3-ph"><b>${esc3(it.name)}</b><span>${esc3(it.desc)}</span></div>
      <div class="s3-price"><span>Tahmini</span><b>${fmt(lo)} – ${fmt(hi)} ₺</b></div>
      <div class="s3-acts">${it.opening ? '' : `<button data-s3="buy" class="s3-a" style="background:#059669;color:#fff;border-color:#059669;font-weight:700" title="Bu ürünü LAZIM Market sepetine ekle">🛒 Sepete Ekle</button>`}${it.tog ? `<button data-s3="tog" class="s3-a ${it.tog.on ? 'on' : ''}">${ic(it.tog.light ? 'bolt' : 'hand', 15)}${esc3(it.tog.labels[it.tog.on ? 1 : 0])}</button>` : ''}${g.userData.cat && !CAT_BY[g.userData.cat]?.one ? `<button data-s3="dup" class="s3-a">${ic('copy', 15)}Kopyala</button>` : ''}${it.opening ? '' : `<button data-s3="del" class="s3-a">${ic('del', 15)}Kaldır</button>`}</div>
      <button class="s3-x" data-s3="close" aria-label="Seçimi kapat" title="Seçimi kapat (Esc)">${ic('x', 16)}</button>
    </div>
    ${sw || rot ? `<div class="s3-r2">${sw}${rot}</div>` : ''}
    ${it.opening ? `<p class="s3-tip">Sürükle ya da herhangi bir duvara dokun: ${it.opening === 'win' ? 'pencere' : 'kapı'} oraya taşınır, başka duvara da geçebilir.</p>` : it.move ? '<p class="s3-tip">Eşyayı odada sürükleyerek taşı.</p>' : ''}`;
  panel.hidden = false; panel.classList.add('sel');
  showPanel(panel);
}
// panel ekranın altında kaldıysa, kullanıcı fareyi/parmağı bırakınca nazikçe görünür yap (sürüklemeyi bozmadan)
function showPanel(panel) {
  if (matchMedia('(max-width: 820px)').matches) return; // telefonda sayfayı kendiliğinden kaydırma
  const go = () => { const r = panel.getBoundingClientRect(), d = r.bottom - innerHeight + 12; if (d > 0 && r.top > 60) scrollBy({ top: Math.min(d, r.top - 60), behavior: 'smooth' }); };
  if (R3.ptrDown) addEventListener('pointerup', () => setTimeout(go, 60), { once: true, capture: true }); else setTimeout(go, 60);
}
addEventListener('pointerdown', () => { R3.ptrDown = true; }, true);
addEventListener('pointerup', () => { R3.ptrDown = false; }, true);
addEventListener('pointercancel', () => { R3.ptrDown = false; }, true);
function applySwatch(g, col, ralLabel = '') {
  const it = g?.userData?.item; if (!it?.sw || !col) return;
  it.sw.cur = col;
  it.sw.ralLabel = ralLabel || (window.MOU_RAL?.BY_HEX[col.toUpperCase()]?.label || '');
  it.sw.mats.forEach(m => { if (it.sw.rug) m.map = texRug(it.sw.rug.kind, [col, ...it.sw.rug.cols.slice(1)]); else { m.color.set(col); if (it.sw.emis) m.emissive.set(col); } m.needsUpdate = true; });
  if (it.sw.emis) (g.userData.lights || []).forEach(L => L.color.set(col));
}
function flushUndo() {
  if (!R3.undo) return;
  const old = R3.undo; R3.undo = null;
  if (!old.visible && old.userData?.cat) {
    const idx = R3.items.indexOf(old);
    if (idx >= 0) R3.items.splice(idx, 1);
    disposeGroup(old);
  }
}
function uiAction(a, el) {
  const g = R3.sel, it = g?.userData.item, arg = el?.dataset?.c;
  if (a === 'night') { setTod(R3.night ? (R3.dayTod || 'ogle') : 'gece'); return; }
  if (a === 'reset') { R3.view = 0; frame(R3.c); select(null); return; }
  if (a === 'view') { setView((R3.view + 1) % VIEWS.length); return; }
  if (a === 'shot') { shot(); return; }
  if (a === 'drawer') { R3.drawer = R3.drawer === arg ? null : arg; renderDrawer(); return; }
  if (a === 'dclose') { R3.drawer = null; renderDrawer(); return; }
  if (a === 'dtab') { R3.drawer = arg; renderDrawer(); return; }
  if (a === 'ccat') { R3.ccat = arg; renderDrawer(); return; }
  if (a === 'add') { addFromCatalog(arg); return; }
  if (a === 'tod') { setTod(arg); return; }
  if (a === 'kt') { R3.kt = arg; applyKelvin(); saveLight(); renderDrawer(); kick(); return; }
  if (a === 'lamps') { const on = arg === '1'; R3.items.forEach(x => { const t = x.userData.item.tog; if (t?.light) t.set(on); }); if (R3.sel) renderPanel(); renderDrawer(); kick(); window.toast?.(on ? 'Tüm lambalar açıldı' : 'Tüm lambalar kapatıldı', 'bolt'); return; }
  if (a === 'pickli') { const x = R3.items[+arg]; if (x) select(x); renderDrawer(); return; }
  if (a === 'delli') { const x = R3.items[+arg]; if (x) { select(x); uiAction('del'); } return; }
  if (a === 'resetroom') { resetRoom(); return; }
  if (!g) return;
  if (a === 'close') select(null);
  if (a === 'sw') { applySwatch(g, arg, ''); renderPanel(); persist(); R3.dirty = true; kick(); }
  if (a === 'ral') { window.openRalFor3D?.(it.sw?.cur || it.sw?.colors?.[0] || '#EFE9DC', `${it.name} (${it.sw?.label || 'Renk'})`); return; }
  if (a === 'tog') { it.tog.set(!it.tog.on, anim); renderPanel(); kick(); }
  if (a === 'rot' && it.rot) {
    const step = (+arg || 15) * Math.PI / 180, ms = Math.abs(+arg) >= 45 ? 380 : 160;
    R3.anims = R3.anims.filter(x => !(x.obj === g.rotation && x.prop === 'y')); // üst üste basınca açı kaymasın
    const to = (g.userData.rotTo ?? g.rotation.y) + step; g.userData.rotTo = to;
    anim(g.rotation, 'y', to, ms); clearTimeout(g.userData.rotT);
    g.userData.rotT = setTimeout(() => { g.rotation.y = to; delete g.userData.rotTo; placeRing(g); syncRotUI(g); persist(); kick(); }, ms + 20);
    const l = R3.host.querySelector('.s3-rot-v'), inp = R3.host.querySelector('[data-s3r="rot"]'), dg = ((Math.round(to * 180 / Math.PI) % 360) + 360) % 360;
    if (l) l.textContent = dg + '°'; if (inp) inp.value = dg;
  }
  if (a === 'buy' && !it.opening) {
    const unitPrice = Math.max(250, Math.round(((Number(it.price?.[0]) || 0) + (Number(it.price?.[1]) || 0)) / 2) || 2500);
    const ralLabel = it.sw?.ralLabel || (it.sw?.cur && window.MOU_RAL?.BY_HEX[it.sw.cur.toUpperCase()]?.label) || '';
    const itemPayload = {
      id: `studio-${g.userData.cat || it.key || 'item'}-${(it.sw?.cur || 'std').replace('#', '')}`,
      name: it.name || '3B Tasarım Ürünü',
      desc: it.desc || '3B Oda Stüdyosundan seçilen tasarım ürünü',
      price: unitPrice,
      ralCode: ralLabel,
      seller: 'LAZIM Tasarım Mağazası',
      delivery: '3–5 İş Günü · Adrese Teslim',
      emoji: '🛋️',
    };
    try {
      window.parent && window.parent !== window && window.parent.postMessage({ type: 'STUDIO_ADD_TO_CART', item: itemPayload }, location.origin);
    } catch (_) {}
    window.toast?.(`"${itemPayload.name}" sepete gönderildi`, 'check');
    return;
  }
  if (a === 'dup') { const n = addFromCatalog(g.userData.cat, null, false, g); if (n && it.sw?.cur) { applySwatch(n, it.sw.cur, it.sw.ralLabel || ''); persist(); } }
  if (a === 'del' && !it.opening) {
    flushUndo();
    g.visible = false; const removed = g; select(null);
    window.toast?.(`${it.name} kaldırıldı`, 'trash');
    R3.undo = removed; showUndo(); persist();
  }
}
function showUndo() {
  let u = R3.host.querySelector('.s3-undo'); if (!u) { u = document.createElement('button'); u.className = 's3-undo'; R3.host.querySelector('.s3-canvas').after(u); u.addEventListener('click', e => { e.stopPropagation(); clearTimeout(R3.undoT); if (R3.undo) { R3.undo.visible = true; R3.undo = null; persist(); kick(); } u.classList.remove('show'); }); }
  u.innerHTML = `${ic('undo', 15)}Geri al`; u.classList.add('show'); clearTimeout(R3.undoT); R3.undoT = setTimeout(() => { u.classList.remove('show'); flushUndo(); }, 5000);
}

/* ---------- ışık: günün saati, lamba rengi, parlaklık ---------- */
function saveLight() { try { localStorage.setItem(LIGHT_KEY, JSON.stringify({ tod: R3.tod, kt: R3.kt, bright: R3.bright })); } catch (e) {} }
function applyExposure() { if (R3.renderer) { R3.renderer.toneMappingExposure = TOD[R3.tod].exp * R3.bright; kick(); } }
function applyKelvin(list = R3.items) {
  const { c: col, e: glowCol } = KTEMP[R3.kt];
  list.forEach(g => {
    if (g.userData.fixedCol) return;
    (g.userData.lights || []).forEach(L => { if (!L.userData.fixedCol) L.color.set(col); });
    g.traverse(o => { if (!o.isMesh) return; const m = o.material; if (m && m.userData?.onI !== undefined && !m.userData.fixedCol && m.emissive) m.emissive.set(glowCol); });
  });
}
function setTod(k, quiet) {
  if (!TOD[k] || !R3.c) return;
  const P = TOD[k], c = R3.c, L = c.L, on = P.night;
  R3.tod = k; R3.night = on; if (!on) R3.dayTod = k;
  L.sun.intensity = P.sun; L.sun.color.set(P.sunC); L.hemi.intensity = P.hemi; L.hemi.color.set(P.hemiC); L.fill.intensity = P.fill; L.bounce.intensity = P.bounce;
  // alçak güneş = uzun, yumuşak gölgeler
  const [sx, sy, sz] = c.sunP; L.sun.position.set(sx * (2 - P.elev), sy * P.elev + .6, sz * (2 - P.elev) * .9);
  R3.scene.environmentIntensity = P.env; applyExposure();
  if (c.night !== on) { c.night = on; c.views.forEach(v => { v.material.map = texView(v.userData.view === 1 ? (c.o.style === 'Japandi' || c.o.style === 'Bohem' ? 'garden' : 'city') : v.userData.view === 'garden' ? 'garden' : 'city', on); v.material.needsUpdate = true; }); }
  R3.items.forEach(g => { const t = g.userData.item.tog; if (t?.light) t.set(P.lamps); });
  const b = R3.host.querySelector('[data-s3="night"]'); if (b) b.innerHTML = ic(on ? 'sun' : 'moon');
  R3.host.classList.toggle('night', on);
  if (!quiet) { saveLight(); window.toast?.(`${P.label} ışığı${P.lamps ? ' · lambalar yandı' : ''}`, on ? 'moon' : 'sun'); }
  if (R3.sel) renderPanel(); renderDrawer(); kick();
}
function setNight(on) { setTod(on ? 'gece' : (R3.dayTod || 'ogle'), true); }

/* ---------- kamera açıları ---------- */
const VIEWS = ['Perspektif', 'Kuş bakışı', 'Göz hizası', 'Köşeden'];
function setView(n) {
  R3.view = n; const c = R3.c, cam = R3.camera, ctl = R3.controls, { W, D } = c;
  ctl.minPolarAngle = .35; ctl.minAzimuthAngle = -Infinity; ctl.maxAzimuthAngle = Infinity;
  if (n === 0) frame(c);
  else {
    const from = cam.position.clone(), fromT = ctl.target.clone();
    let p, t;
    if (n === 1) { ctl.minPolarAngle = 0; t = new THREE.Vector3(0, 0, 0); p = new THREE.Vector3(0, Math.max(W, D) * (cam.aspect < 1.1 ? 1.75 : 1.25) + 1, .02); ctl.maxDistance = 14; }
    if (n === 2) { t = new THREE.Vector3(0, 1.05, -D * .25); p = new THREE.Vector3(-W * .12, 1.55, D / 2 - .35); }
    if (n === 3) { t = new THREE.Vector3(-W * .05, .9, -D * .1); p = new THREE.Vector3(W / 2 - .3, 2.25, D / 2 - .3); }
    // yumuşak geçiş
    const t0 = performance.now(), ms = 650;
    const step = () => { const k = ease(clamp((performance.now() - t0) / ms, 0, 1)); cam.position.lerpVectors(from, p, k); ctl.target.lerpVectors(fromT, t, k); ctl.update(); R3.dirty = true; if (k < 1) requestAnimationFrame(step); else kick(); };
    cam.position.copy(from); step(); setTimeout(() => { cam.position.copy(p); ctl.target.copy(t); ctl.update(); kick(); }, ms + 80);
  }
  R3.host.classList.add('used');
  const l = R3.host.querySelector('.s3-view-l'); l.textContent = VIEWS[n]; l.classList.remove('show'); void l.offsetWidth; l.classList.add('show');
  clearTimeout(R3.viewT); R3.viewT = setTimeout(() => l.classList.remove('show'), 1400);
  kick();
}
function shot() {
  const sel = R3.sel; if (sel) tintItem(sel, false); R3.ring.visible = false; if (R3.rotHandle) R3.rotHandle.visible = false; draw();
  const a = document.createElement('a'); a.download = `mimar-oguz-uzun-${R3.c.o.room.toLocaleLowerCase('tr-TR').replace(/\s+/g, '-')}.jpg`;
  a.href = R3.renderer.domElement.toDataURL('image/jpeg', .92); document.body.appendChild(a); a.click(); a.remove();
  if (sel) { tintItem(sel, true); placeRing(sel); } kick();
  window.toast?.('Tasarım görüntüsü indirildi', 'check');
}

/* ---------- katalogdan eşya ekleme ---------- */
const boxOf = g => new THREE.Box3().setFromObject(g);
function freeSpot(g, entry) {
  const c = R3.c, { W, D } = c, at = entry.at || 'floor';
  g.position.set(0, 0, 0); g.updateMatrixWorld(true);
  const b0 = boxOf(g), hx = (b0.max.x - b0.min.x) / 2, hz = (b0.max.z - b0.min.z) / 2, ox = (b0.max.x + b0.min.x) / 2, oz = (b0.max.z + b0.min.z) / 2;
  if (at === 'room') return [0, 0];
  const others = R3.items.filter(o => o.visible && o !== g).map(o => [o, boxOf(o)]).filter(([o, b]) => {
    if (o.userData.item.key === 'rug') return false;
    if (at === 'ceil') return b.min.y > 1.4; if (at === 'wall') return b.min.y > .7 && b.max.y < c.H - .1; return b.min.y < .5;
  }).map(([, b]) => b);
  const score = (x, z) => {
    let ov = 0; const ax0 = x + ox - hx, ax1 = x + ox + hx, az0 = z + oz - hz, az1 = z + oz + hz;
    others.forEach(b => { const ix = Math.min(ax1, b.max.x) - Math.max(ax0, b.min.x), iz = Math.min(az1, b.max.z) - Math.max(az0, b.min.z); if (ix > 0 && iz > 0) ov += ix * iz; });
    return ov * 10 + Math.hypot(x, z - D * .05) * .05;
  };
  if (entry.rug) return [0, 0];
  let best = [0, 0], bs = Infinity;
  if (at === 'wall') {
    // arka duvar (balkonda sol duvar) boyunca, başka duvar eşyasıyla çakışmayan yer
    const left = c.o.room === 'Balkon', half = left ? hz : hx, len = left ? D : W;
    for (let s = -len / 2 + half + .15; s <= len / 2 - half - .15; s += .1) {
      let ov = 0;
      others.forEach(b => { const near = left ? b.min.x < -W / 2 + .5 : b.min.z < -D / 2 + .5; if (!near) return; const i = Math.min(s + half, left ? b.max.z : b.max.x) - Math.max(s - half, left ? b.min.z : b.min.x); if (i > 0) ov += i; });
      const sc = ov * 10 + Math.abs(s) * .02; if (sc < bs) { bs = sc; best = left ? [-W / 2 + .03, s] : [s, -D / 2 + .03]; }
    }
    return best;
  }
  if (entry.hug && at === 'floor') {
    // duvara yaslanan eşya: arka, sol ve sağ duvar boyunca dene; sırtı duvara gelecek şekilde döndür
    let rot = 0;
    // pencere ve kapı önleri: eşya pencere denizliğinden yüksekse oraya konmasın
    const holes = c.win.map(([side, cx, y0, ww]) => side === 'back' ? { min: { x: cx - ww / 2, z: -D / 2 }, max: { x: cx + ww / 2, z: -D / 2 + .6 }, y0 } : side === 'left' ? { min: { x: -W / 2, z: cx - ww / 2 }, max: { x: -W / 2 + .6, z: cx + ww / 2 }, y0 } : { min: { x: W / 2 - .6, z: cx - ww / 2 }, max: { x: W / 2, z: cx + ww / 2 }, y0 });
    if (c.o.room === 'Balkon') holes.push({ min: { x: -W / 2, z: -.3 }, max: { x: -W / 2 + .8, z: .7 }, y0: 0 });
    for (const ry of c.o.room === 'Balkon' ? [Math.PI / 2, -Math.PI / 2] : [0, Math.PI / 2, -Math.PI / 2]) {
      g.rotation.y = ry; g.updateMatrixWorld(true);
      const b = boxOf(g), hx2 = (b.max.x - b.min.x) / 2, hz2 = (b.max.z - b.min.z) / 2, ox2 = (b.max.x + b.min.x) / 2, oz2 = (b.max.z + b.min.z) / 2;
      const obst = others.concat(holes.filter(h => b.max.y > h.y0 + .05));
      const sc2 = (x, z) => { let ov = 0; obst.forEach(o => { const ix = Math.min(x + ox2 + hx2, o.max.x) - Math.max(x + ox2 - hx2, o.min.x), iz = Math.min(z + oz2 + hz2, o.max.z) - Math.max(z + oz2 - hz2, o.min.z); if (ix > 0 && iz > 0) ov += ix * iz; }); return ov * 10 + (z + oz2 + hz2 > D / 2 - .7 ? 3 : 0) + (ry ? .25 : 0); };
      const line = ry === 0 ? { z: -D / 2 - b.min.z + .02 } : ry > 0 ? { x: -W / 2 - b.min.x + .02 } : { x: W / 2 - b.max.x - .02 };
      if (line.z !== undefined) { for (let x = -W / 2 - b.min.x + .05; x <= W / 2 - b.max.x - .05; x += .1) { const s = sc2(x, line.z) + Math.abs(x) * .03; if (s < bs) { bs = s; best = [x, line.z]; rot = ry; } } }
      else { for (let z = -D / 2 - b.min.z + .05; z <= D / 2 - b.max.z - .05; z += .1) { const s = sc2(line.x, z) + Math.abs(z + D * .1) * .03; if (s < bs) { bs = s; best = [line.x, z]; rot = ry; } } }
    }
    g.rotation.y = rot; return best;
  }
  // serbest eşya: boş, kameranın önünü kapatmayan ve odanın ortasına yakın yer
  for (let x = -W / 2 + hx - ox + .05; x <= W / 2 - hx - ox - .05; x += .15) for (let z = -D / 2 + hz - oz + .05; z <= D / 2 - hz - oz - .05; z += .15) { const s = score(x, z) + (z + oz + hz > D / 2 - .6 ? 1.5 : 0); if (s < bs) { bs = s; best = [x, z]; } }
  return best;
}
function addFromCatalog(k, rec, silent, near) {
  const entry = CAT_BY[k]; if (!entry || !R3.c) return null;
  if (entry.one) { const ex = R3.items.find(o => o.userData.cat === k && o.visible); if (ex) { if (!silent) { select(ex); window.toast?.(`${ex.userData.item.name} zaten odada`, 'bolt'); } return ex; } }
  const g = entry.make(R3.c), it = g.userData.item, at = entry.at || 'floor';
  g.userData.cat = k;
  if (at === 'floor') { it.move = true; it.rot = true; }
  if (at === 'ceil') { it.move = true; it.ceil = true; }
  if (at === 'wall') { it.move = true; it.rot = false; it.wall = R3.c.o.room === 'Balkon' ? 'left' : 'back'; }
  if (rec) { g.position.set(rec.x, rec.y || 0, rec.z); g.rotation.y = rec.ry || 0; if (rec.c) applySwatch(g, rec.c, rec.rl || ''); }
  else {
    if (at === 'wall') { g.position.y = entry.y || 1.6; if (it.wall === 'left') g.rotation.y = Math.PI / 2; }
    let [x, z] = freeSpot(g, entry);
    if (near) { x = near.position.x + .35; z = near.position.z + .35; g.rotation.y = near.rotation.y; }
    g.position.x = x; g.position.z = z;
    if (near) { // kopya oda dışına taşmasın
      g.updateMatrixWorld(true); const b = boxOf(g), { W, D } = R3.c;
      if (b.max.x > W / 2) g.position.x -= b.max.x - W / 2; if (b.min.x < -W / 2) g.position.x += -W / 2 - b.min.x;
      if (b.max.z > D / 2) g.position.z -= b.max.z - D / 2; if (b.min.z < -D / 2) g.position.z += -D / 2 - b.min.z;
    }
  }
  R3.furn.add(g); R3.items.push(g); applyKelvin([g]);
  if (it.tog?.light && TOD[R3.tod].lamps) it.tog.set(true);
  if (!silent) {
    select(g); persist(); window.toast?.(`${it.name} odaya eklendi`, 'plus');
    if (matchMedia('(max-width: 820px)').matches) R3.host.querySelector('.s3-canvas').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  kick(); return g;
}

/* ---------- oda düzenini sakla / geri yükle ---------- */
const readLayouts = () => { try { return JSON.parse(localStorage.getItem(LAYOUT_KEY)) || {}; } catch (e) { return {}; } };
const layoutKey = () => R3.c.o.room + '|' + R3.c.o.style + (R3.c.cad ? '|cad-' + Math.round(R3.c.W * 100) + 'x' + Math.round(R3.c.D * 100) : '');
function persist() {
  updateSum(); if (R3.drawer === 'list') renderDrawer();
  clearTimeout(R3.saveT); R3.saveT = setTimeout(() => {
    if (!R3.c) return;
    const all = readLayouts(), mod = {}, add = [];
    R3.items.forEach(g => {
      const u = g.userData, p = g.position, r = { x: +p.x.toFixed(3), z: +p.z.toFixed(3), ry: +g.rotation.y.toFixed(3) };
      if (u.item.sw?.cur) { r.c = u.item.sw.cur; if (u.item.sw.ralLabel) r.rl = u.item.sw.ralLabel; }
      if (u.cat) { if (g.visible) add.push({ k: u.cat, y: +p.y.toFixed(3), ...r }); return; }
      const p0 = u.p0; if (!g.visible) { mod[u.idx] = { h: 1 }; return; }
      if (r.c || Math.abs(p.x - p0[0]) > .002 || Math.abs(p.z - p0[1]) > .002 || Math.abs(g.rotation.y - p0[2]) > .002) mod[u.idx] = r;
    });
    const os = opsSnap(R3.c), ops = JSON.stringify(os) !== R3.c.ops0 ? os : null;
    const k = layoutKey(); if (!add.length && !Object.keys(mod).length && !ops) delete all[k]; else all[k] = ops ? { mod, add, ops } : { mod, add };
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(all)); } catch (e) {}
  }, 250);
}
function restoreLayout() {
  const L = readLayouts()[layoutKey()]; if (!L) return;
  Object.entries(L.mod || {}).forEach(([i, r]) => { const g = R3.defaults[i]; if (!g) return; if (r.h) { g.visible = false; return; } g.position.x = r.x; g.position.z = r.z; g.rotation.y = r.ry; if (r.c) applySwatch(g, r.c, r.rl || ''); });
  (L.add || []).forEach(r => addFromCatalog(r.k, r, true));
  // taşınmış pencere / kapılar
  const c = R3.c, O = L.ops;
  if (O && Array.isArray(O.w) && O.w.length === c.win.length && Array.isArray(O.d) && O.d.length === c.doors.length) {
    const okSide = s => !!c.wallMesh[s];
    O.w.forEach(([s, a, y], i) => { if (okSide(s)) { c.win[i][0] = s; c.win[i][1] = +a; c.win[i][2] = +y; } });
    O.d.forEach(([s, a], i) => { if (okSide(s)) { c.doors[i].side = s; c.doors[i].pos = +a; } });
    refreshWalls(c);
  }
  c.ops.forEach(g => placeOp(c, g));
}
function resetRoom() {
  const all = readLayouts(); delete all[layoutKey()]; try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(all)); } catch (e) {}
  R3.built = null; const o = R3.c.o; build(o, R3.cat); window.toast?.('Oda ilk hâline döndü', 'reset');
}
const fmtB = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' Mn' : n < 10000 ? (Math.round(n / 100) / 10).toString().replace('.', ',') + ' B' : Math.round(n / 1000) + ' B';
function roomSum() { const v = R3.items.filter(g => g.visible); return { v, lo: v.reduce((s, g) => s + g.userData.item.price[0], 0), hi: v.reduce((s, g) => s + g.userData.item.price[1], 0) }; }
function updateSum() {
  const el = R3.host?.querySelector('.s3-sum'); if (!el || !R3.c) return;
  const { v, lo, hi } = roomSum(); el.innerHTML = `${ic('sofa', 15)}<b>${v.length} parça</b><span>${fmtB(lo)}–${fmtB(hi)} ₺</span>`;
}

/* ---------- yan çekmece: ekle / odadakiler / ışık ---------- */
const THUMBS = new Map();
function thumbKit() {
  if (R3.tk) return R3.tk;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(220, 220, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(), pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), .04).texture; sc.environmentIntensity = .75;
  sc.add(new THREE.HemisphereLight('#ffffff', '#b8a890', 1.3)); const d = new THREE.DirectionalLight('#fff4e6', 2.4); d.position.set(2, 4, 3); sc.add(d);
  return R3.tk = { r, sc, cam: new THREE.PerspectiveCamera(28, 1, .05, 60) };
}
function makeThumb(e) {
  const key = e.k + '|' + R3.c.o.style; if (THUMBS.has(key)) return THUMBS.get(key);
  const { r, sc, cam } = thumbKit(), g = e.make(R3.c); sc.add(g); g.updateMatrixWorld(true);
  g.traverse(o => { if (o.isLight) o.intensity = 0; });
  const t = g.userData.item.tog; if (t?.light) t.set(true); g.traverse(o => { if (o.isLight) o.intensity = 0; });
  // oda boyu eşyada (gizli LED) tüm odayı değil tek bir duvar koşusunu yakından göster
  const b = boxOf(e.at === 'room' ? g.children[0] : g), ctr = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()), rad = Math.max(sz.x, sz.y, sz.z) * (e.at === 'room' ? .32 : .62) + .05;
  const dir = e.at === 'wall' ? new THREE.Vector3(.35, .15, 1) : e.at === 'ceil' ? new THREE.Vector3(.9, -.35, 1.3) : e.at === 'room' ? new THREE.Vector3(.5, -.45, 1) : new THREE.Vector3(1, .75, 1.35);
  cam.position.copy(ctr).addScaledVector(dir.normalize(), rad / Math.sin(cam.fov * Math.PI / 360)); cam.lookAt(ctr);
  r.render(sc, cam); const src = r.domElement.toDataURL('image/png');
  const res = { src, price: g.userData.item.price.slice(), desc: g.userData.item.desc };
  sc.remove(g); disposeGroup(g); THUMBS.set(key, res); return res;
}
function queueThumbs() {
  clearTimeout(R3.thT);
  const step = () => {
    const card = R3.host?.querySelector('.s3-card:not(.ready)'); if (!card) return;
    try { const e = CAT_BY[card.dataset.c], t = makeThumb(e); fillCard(card, t); } catch (err) { console.warn('küçük görsel', err); card.classList.add('ready'); }
    R3.thT = setTimeout(step, 16);
  };
  R3.thT = setTimeout(step, 30);
}
function fillCard(card, t) { card.classList.add('ready'); card.querySelector('.s3-th').innerHTML = `<img src="${t.src}" alt="">`; card.querySelector('small').textContent = `${fmtB(t.price[0])}–${fmtB(t.price[1])} ₺`; card.title = t.desc || ''; }
function renderDrawer() {
  const d = R3.host?.querySelector('.s3-drawer'); if (!d) return;
  R3.host.querySelectorAll('[data-s3="drawer"]').forEach(b => b.classList.toggle('on', b.dataset.c === R3.drawer));
  if (!R3.drawer || !R3.c) { d.hidden = true; R3.host.classList.remove('has-drawer'); return; }
  d.hidden = false; R3.host.classList.add('has-drawer');
  const tabs = [['add', 'Eşya ekle'], ['list', 'Odadakiler'], ['light', 'Işık']];
  let body = '';
  if (R3.drawer === 'add') {
    const cat = CATALOG.find(x => x.id === R3.ccat) || CATALOG[0];
    body = `<div class="s3-cats">${CATALOG.map(x => `<button data-s3="ccat" data-c="${esc3(x.id)}" class="${x === cat ? 'on' : ''}">${esc3(x.label)}</button>`).join('')}</div>
      <div class="s3-grid">${cat.items.map(e => { const t = THUMBS.get(e.k + '|' + R3.c.o.style); return `<button class="s3-card ${t ? 'ready' : ''}" data-s3="add" data-c="${esc3(e.k)}" ${t ? `title="${esc3(t.desc)}"` : ''}><span class="s3-th">${t ? `<img src="${t.src}" alt="">` : '<i class="s3-spin"></i>'}</span><b>${esc3(e.n)}</b><small>${t ? `${fmtB(t.price[0])}–${fmtB(t.price[1])} ₺` : '…'}</small></button>`; }).join('')}</div>
      <p class="s3-note">Dokun, eşya odada boş bir yere yerleşsin. Sonra sürükleyip döndürebilir, RAL koduyla rengini değiştirebilirsin.</p>`;
  } else if (R3.drawer === 'list') {
    const { v, lo, hi } = roomSum();
    body = `<div class="s3-list">${v.map(g => { const it = g.userData.item, i = R3.items.indexOf(g), rl = it.sw?.ralLabel; return `<div class="s3-li ${g === R3.sel ? 'on' : ''}" data-s3="pickli" data-c="${i}"><span><b>${esc3(it.name)}${rl ? ` · <em style="font-style:normal;color:#FFB089;font-size:11px">${esc3(rl)}</em>` : ''}</b><small>${fmt(it.price[0])} – ${fmt(it.price[1])} ₺</small></span><button class="s3-x" data-s3="delli" data-c="${i}" aria-label="Kaldır">${ic('del', 15)}</button></div>`; }).join('') || '<p class="s3-note">Odada eşya yok. “Eşya ekle”den başla.</p>'}</div>
      <div class="s3-tot"><span>Toplam · ${v.length} parça</span><b>${fmt(lo)} – ${fmt(hi)} ₺</b></div>
      <button class="s3-a s3-wide" data-s3="resetroom">${ic('reset', 15)}Odayı ilk hâline döndür</button>`;
  } else {
    const lamps = R3.items.filter(g => g.visible && g.userData.item.tog?.light), onN = lamps.filter(g => g.userData.item.tog.on).length;
    body = `<div class="s3-sec"><span>Günün saati</span><div class="s3-seg s3-seg4">${Object.entries(TOD).map(([k, t]) => `<button data-s3="tod" data-c="${k}" class="${R3.tod === k ? 'on' : ''}">${ic(t.icon, 17)}${t.label}</button>`).join('')}</div></div>
      <div class="s3-sec"><span>Lamba ışık rengi</span><div class="s3-seg">${Object.entries(KTEMP).map(([k, t]) => `<button data-s3="kt" data-c="${k}" class="${R3.kt === k ? 'on' : ''}"><i style="background:${t.c}"></i>${t.label}<small>${t.k}</small></button>`).join('')}</div></div>
      <div class="s3-sec"><span>Lambalar <em>${onN}/${lamps.length} açık</em></span><div class="s3-seg"><button data-s3="lamps" data-c="1">${ic('bolt', 15)}Hepsini aç</button><button data-s3="lamps" data-c="0">Hepsini kapat</button></div></div>
      <div class="s3-sec"><span>Parlaklık <em class="s3-bright-v">%${Math.round(R3.bright * 100)}</em></span><input type="range" min="60" max="150" step="5" value="${Math.round(R3.bright * 100)}" data-s3r="bright" aria-label="Parlaklık"></div>
      <p class="s3-note">Gün batımı ve gecede lambalar kendiliğinden yanar. Aydınlatma eklemek için “Eşya ekle → Aydınlatma”: ray spot, avize, aplik, gizli LED…</p>`;
  }
  d.innerHTML = `<div class="s3-dh"><div class="s3-tabs">${tabs.map(([k, l]) => `<button data-s3="dtab" data-c="${k}" class="${R3.drawer === k ? 'on' : ''}">${l}</button>`).join('')}</div><button class="s3-x" data-s3="dclose" aria-label="Kapat">${ic('x', 16)}</button></div><div class="s3-db">${body}</div>`;
  if (R3.drawer === 'add') queueThumbs();
}

/* ---------- oda kurulumu ---------- */
function disposeGroup(g) {
  g.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
      if (m.userData?.ownTex) { m.map?.dispose(); m.bumpMap?.dispose(); }
      m.dispose();
    });
  });
  g.parent?.remove(g);
}
function build(o, cat) {
  const st = cat.STYLES[o.style] || cat.STYLES['Modern'];
  const cad = o.cadSpec?.active && o.cadSpec.room === o.room ? o.cadSpec : null;
  const [defW, defD, defH] = ROOM_DIM[o.room] || ROOM_DIM['Salon'];
  const [W, D, H] = cad ? [clamp(cad.W, 1.5, 25), clamp(cad.D, 1.5, 25), clamp(cad.H, 2.0, 5.0)] : [defW, defD, defH];
  const c = { o, st, W, D, H, cad, wallCol: cat.WALLS[o.wall] || '#EEEEEE', fl: cat.FLOORS[o.floor] || cat.FLOORS['Meşe parke'], night: R3.night, views: [], win: [] };
  if (R3.roomG) disposeGroup(R3.roomG);
  select(null); R3.undo = null;
  const roomG = new THREE.Group(), F = new THREE.Group();
  const fill = (ROOMS3D[o.room] || ROOMS3D['Salon'])(c, F);
  if (cad && o.room !== 'Balkon') c.win = Array.isArray(cad.win) ? cad.win.map(w => w.slice()) : [];
  roomG.add(buildShell(c)); roomG.add(lights(c));
  // CAD üzerinde 2B mimari tefriş yerleştirilmişse ve kullanıcı "CAD Tefrişiyle" aktarmışsa birebir o eşyaları yerleştir, yoksa oda varsayılanını kur
  if (cad?.useCadFurn && Array.isArray(cad.furn3d) && cad.furn3d.length) {
    cad.furn3d.forEach(f => {
      const entry = CAT_BY[f.cat];
      if (!entry) return;
      const g = entry.make(c);
      g.userData.cat = f.cat;
      g.position.set(clamp(f.x, -W / 2 + .2, W / 2 - .2), entry.at === 'wall' ? (entry.y || 1.6) : 0, clamp(f.z, -D / 2 + .2, D / 2 - .2));
      g.rotation.y = f.ry || 0;
      F.add(g);
    });
    // Tavan aydınlatması da ekle
    place(F, pendant(c, st.pend, st.pend === 'chandelier' ? .55 : .42), 0, 0);
  } else {
    fill();
  }
  // CAD dar odalarda eşyaların duvar dışına taşmasını engelle
  if (cad) {
    F.children.forEach(g => {
      if (!g.userData?.item || !g.userData.item.move) return;
      g.updateMatrixWorld(true);
      const b = boxOf(g), hx = Math.min(W / 2 - .05, (b.max.x - b.min.x) / 2), hz = Math.min(D / 2 - .05, (b.max.z - b.min.z) / 2);
      g.position.x = clamp(g.position.x, -W / 2 + hx + .04, W / 2 - hx - .04);
      g.position.z = clamp(g.position.z, -D / 2 + hz + .04, D / 2 - hz - .04);
    });
  }
  roomG.add(F); R3.scene.add(roomG);
  R3.roomG = roomG; R3.furn = F; R3.c = c;
  R3.items = F.children.filter(g => g.userData.item);
  R3.defaults = R3.items.slice();
  R3.defaults.forEach((g, i) => { g.userData.idx = i; g.userData.p0 = [g.position.x, g.position.z, g.rotation.y]; });
  R3.built = { room: o.room, style: o.style, cadRev: cad?.rev || 0 }; R3.cat = cat;
  c.ops0 = JSON.stringify(opsSnap(c));
  // pencerenin önündeki perdeyi pencereye bağla: pencere taşınınca perde de gelir
  c.ops.forEach(g => {
    const op = g.userData.op; if (op.kind !== 'win') return; const [side, cx, y0, , hh] = op.w;
    const ct = F.children.find(x => x.userData.item?.key === 'curt' && !x.userData.linked && Math.abs((side === 'back' ? x.position.x : x.position.z) - cx) < .4
      && (side === 'back' ? Math.abs(x.position.z + D / 2) < .3 : side === 'left' ? Math.abs(x.position.x + W / 2) < .3 : Math.abs(x.position.x - W / 2) < .3));
    if (ct) { ct.userData.linked = true; op.curt = ct; op.curtDy = ct.position.y - (y0 + hh / 2); }
  });
  try { restoreLayout(); } catch (e) { console.warn('kayıtlı düzen yüklenemedi', e); }
  applyKelvin();
  R3.view = 0; frame(c);
  setTod(R3.tod, true);
  updateSum(); renderDrawer();
  kick();
}
function applyLight(o, cat) {
  const c = R3.c;
  if (o.wall !== c.o.wall) { c.wallCol = cat.WALLS[o.wall]; c.wallMats.forEach((m, i) => m.color.set(i ? hexShade(c.wallCol, .08) : c.wallCol)); }
  if (o.floor !== c.o.floor) { const fm = floorMaterial(cat.FLOORS[o.floor], o.floor); setRepeat(fm, c.W, c.D); R3.roomG.traverse(x => { if (x.userData.floor) { x.material.dispose(); x.material = fm; } }); }
  c.o = o; R3.cat = cat; kick();
}

window.Studio3D = {
  ready: false,
  mount(container, o, cat) {
    if (!R3.hostEl) R3.hostEl = createHost();
    const host = R3.hostEl;
    if (host.parentNode !== container) container.appendChild(host);
    R3.host = host;
    R3.want = { o: { ...o }, cat };
    if (R3.busy) return R3.busy;
    R3.busy = (async () => {
      while (R3.want) {
        const { o: o2, cat: k } = R3.want; R3.want = null;
        const cadRev = (o2.cadSpec?.active && o2.cadSpec.room === o2.room) ? (o2.cadSpec.rev || 1) : 0;
        const rebuild = !R3.built || R3.built.room !== o2.room || R3.built.style !== o2.style || R3.built.cadRev !== cadRev;
        if (rebuild) host.classList.add('loading');
        await loadLib();
        if (!R3.renderer) setupRenderer(host);
        resize();
        if (rebuild) { await new Promise(r => setTimeout(r, 40)); build(o2, k); }
        else applyLight(o2, k);
        host.classList.remove('loading');
      }
      kick();
    })().finally(() => { R3.busy = null; });
    return R3.busy;
  },
  preload() { return loadLib(); },
  // başka cihazdan gelen kayıtlı düzen / ışık ayarını uygula
  reloadSaved(keys = []) {
    if (keys.includes(LIGHT_KEY)) {
      let p = {}; try { p = JSON.parse(localStorage.getItem(LIGHT_KEY)) || {}; } catch (e) { /* */ }
      if (KTEMP[p.kt]) R3.kt = p.kt;
      R3.bright = clamp(+p.bright || 1, .6, 1.5);
      if (R3.c) { applyKelvin(); if (TOD[p.tod] && p.tod !== R3.tod) setTod(p.tod, true); else applyExposure(); renderDrawer(); kick(); }
      else if (TOD[p.tod]) { R3.tod = p.tod; R3.night = TOD[p.tod].night; }
    }
    if (keys.includes(LAYOUT_KEY) && R3.c && R3.host?.isConnected) {
      const prevIdx = R3.sel ? R3.items.indexOf(R3.sel) : -1;
      clearTimeout(R3.saveT); R3.built = null; build(R3.c.o, R3.cat);
      if (prevIdx >= 0 && R3.items[prevIdx] && R3.items[prevIdx].visible) select(R3.items[prevIdx]);
      kick();
    }
  },
  applySelectedColor(hex, ralLabel = '') {
    if (!R3.sel || !hex) return false;
    applySwatch(R3.sel, hex, ralLabel);
    renderPanel();
    persist();
    R3.dirty = true;
    kick();
    return true;
  },
  snapshot(w = 720) {
    if (!R3.renderer || !R3.host?.isConnected) return null;
    const sel = R3.sel; if (sel) tintItem(sel, false); R3.ring.visible = false; if (R3.rotHandle) R3.rotHandle.visible = false;
    draw();
    const src = R3.renderer.domElement, h = Math.round(w * 260 / 400), [c, x] = cv(w, h), sa = src.width / src.height, ta = w / h;
    let sw = src.width, sh = src.height, sx = 0, sy = 0; if (sa > ta) { sw = sh * ta; sx = (src.width - sw) / 2; } else { sh = sw / ta; sy = (src.height - sh) / 2; }
    x.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
    if (sel) { tintItem(sel, true, '#FACC15', .11); placeRing(sel); }
    kick(); return c.toDataURL('image/jpeg', .82);
  },
  getSceneCartItems() {
    const out = [];
    let total = 0;
    (R3.items || []).forEach((g, idx) => {
      const it = g?.userData?.item;
      if (!g?.visible || !it || it.opening) return;
      const unitPrice = Math.max(250, Math.round(((Number(it.price?.[0]) || 0) + (Number(it.price?.[1]) || 0)) / 2) || 2500);
      const ralLabel = it.sw?.ralLabel || (it.sw?.cur && window.MOU_RAL?.BY_HEX[it.sw.cur.toUpperCase()]?.label) || '';
      total += unitPrice;
      out.push({
        id: `studio-${g.userData.cat || it.key || idx}-${(it.sw?.cur || 'std').replace('#', '')}`,
        name: it.name || '3B Tasarım Ürünü',
        desc: it.desc || '3B Oda Stüdyosundan seçilen tasarım ürünü',
        price: unitPrice,
        ralCode: ralLabel,
        seller: 'LAZIM Tasarım Mağazası',
        delivery: '3–5 İş Günü · Adrese Teslim',
        emoji: '🛋️',
      });
    });
    return { items: out, total, count: out.length };
  },
  downloadHdRender() {
    if (!R3.renderer || !R3.host?.isConnected) return false;
    const sel = R3.sel;
    if (sel) tintItem(sel, false);
    R3.ring.visible = false;
    if (R3.rotHandle) R3.rotHandle.visible = false;
    draw();
    try {
      const dataUrl = R3.renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `lazim-3b-render-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (_) {}
    if (sel) { tintItem(sel, true, '#FACC15', .11); placeRing(sel); }
    kick();
    return true;
  },
};
window.Studio3D.ready = true;document.dispatchEvent(new Event('studio3d-ready'));
