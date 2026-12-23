/* =========================================================================
   Lazım — Profesyonel Mimari CAD & BIM Röleve İş İstasyonu v2.0
   Birim: Santimetre (cm) · Çoklu Mahal · OSNAP · 50 Adım Undo/Redo · Cetvel
   Dış Duvar + İç Bölme Duvarı + Lazer Metre + Mimari Tefriş + MEP Tesisat
   Canlı 2B + 3B İzometrik Maket Bölünmüş Görünüm · AutoCAD DXF & A3 Pafta
   ========================================================================= */
(function (global) {
  'use strict';

  const clamp = (v, min, max) => Math.max(min, Math.min(max, Number(v) || 0));
  const round1 = v => Math.round((Number(v) || 0) * 10) / 10;
  const uid = () => Math.random().toString(36).slice(2, 9);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));

  // Oda Şablonları (cm)
  const ROOM_TEMPLATES = {
    'Salon': { w: 620, d: 480, h: 285, wallT: 20, shape: 'rect', cutW: 200, cutD: 160, cutCorner: 'tr' },
    'Mutfak': { w: 440, d: 340, h: 280, wallT: 20, shape: 'rect', cutW: 140, cutD: 120, cutCorner: 'tr' },
    'Banyo': { w: 280, d: 220, h: 270, wallT: 15, shape: 'rect', cutW: 90, cutD: 80, cutCorner: 'tr' },
    'Yatak Odası': { w: 460, d: 380, h: 280, wallT: 20, shape: 'rect', cutW: 150, cutD: 130, cutCorner: 'tl' },
    'Çocuk Odası': { w: 380, d: 320, h: 275, wallT: 15, shape: 'rect', cutW: 120, cutD: 100, cutCorner: 'tr' },
    'Balkon': { w: 420, d: 180, h: 265, wallT: 15, shape: 'rect', cutW: 120, cutD: 70, cutCorner: 'tr' },
  };

  // 2B Mimari Tefriş Kütüphanesi (Neufert Standart Ölçüleri - cm + 3B Katalog Eşleşmesi)
  const FURN_LIB = [
    { kind: 'sofa3', label: 'Üçlü Kanepe', w: 225, d: 95, h: 84, cat3d: 'sofa3', group: 'Oturma' },
    { kind: 'lsofa', label: 'L-Köşe Koltuk', w: 275, d: 172, h: 84, cat3d: 'lsofa', group: 'Oturma' },
    { kind: 'arm', label: 'Berjer Koltuk', w: 82, d: 82, h: 88, cat3d: 'arm', group: 'Oturma' },
    { kind: 'ct', label: 'Orta Sehpa', w: 115, d: 62, h: 42, cat3d: 'ct', group: 'Oturma' },
    { kind: 'tv', label: 'TV Ünitesi', w: 190, d: 42, h: 55, cat3d: 'tv', group: 'Oturma' },
    { kind: 'dining', label: '6\'lı Yemek Masası', w: 180, d: 92, h: 76, cat3d: 'dining', group: 'Yemek' },
    { kind: 'bed', label: 'Çift Kişilik Yatak', w: 180, d: 210, h: 62, cat3d: 'bed', group: 'Yatak' },
    { kind: 'kbed', label: 'Tek Kişilik Yatak', w: 95, d: 195, h: 58, cat3d: 'kbed', group: 'Yatak' },
    { kind: 'ward', label: 'Gardırop', w: 160, d: 60, h: 225, cat3d: 'ward', group: 'Depolama' },
    { kind: 'desk', label: 'Çalışma Masası', w: 120, d: 60, h: 75, cat3d: 'desk', group: 'Çalışma' },
    { kind: 'counter', label: 'Mutfak Tezgâhı', w: 240, d: 60, h: 90, cat3d: null, group: 'Islak Hacim' },
    { kind: 'fridge', label: 'Buzdolabı', w: 74, d: 68, h: 195, cat3d: null, group: 'Islak Hacim' },
    { kind: 'wc', label: 'Klozet', w: 40, d: 65, h: 78, cat3d: null, group: 'Islak Hacim' },
    { kind: 'shower', label: 'Duşakabin / Küvet', w: 90, d: 120, h: 200, cat3d: null, group: 'Islak Hacim' },
    { kind: 'chair', label: 'Sandalye', w: 45, d: 50, h: 90, cat3d: null, group: 'Yemek' },
    { kind: 'night', label: 'Komodin', w: 50, d: 40, h: 55, cat3d: null, group: 'Yatak' },
    { kind: 'dresser', label: 'Şifonyer', w: 100, d: 50, h: 90, cat3d: null, group: 'Depolama' },
    { kind: 'shelf', label: 'Kitaplık', w: 90, d: 35, h: 200, cat3d: null, group: 'Depolama' },
    { kind: 'sink', label: 'Lavabo', w: 60, d: 45, h: 85, cat3d: null, group: 'Islak Hacim' },
    { kind: 'washer', label: 'Çamaşır Makinesi', w: 60, d: 60, h: 85, cat3d: null, group: 'Islak Hacim' },
    { kind: 'dish', label: 'Bulaşık Makinesi', w: 60, d: 60, h: 85, cat3d: null, group: 'Islak Hacim' },
    { kind: 'oven', label: 'Ocak + Fırın', w: 60, d: 60, h: 90, cat3d: null, group: 'Islak Hacim' },
  ];
  const FURN_BY = Object.fromEntries(FURN_LIB.map(f => [f.kind, f]));

  // Elektrik & Mekanik Tesisat (MEP) Sembol Kütüphanesi
  const MEP_LIB = [
    { kind: 'priz', label: 'Topraklı Priz', code: 'P', col: '#F59E0B', elev: 30 },
    { kind: 'anahtar', label: 'Aydınlatma Anahtarı', code: 'A', col: '#38BDF8', elev: 110 },
    { kind: 'tavan_isik', label: 'Tavan Aydınlatma Sortisi', code: 'L', col: '#FDE047', elev: 280 },
    { kind: 'data_tv', label: 'TV / Fiber Data Hattı', code: 'TV', col: '#A78BFA', elev: 45 },
    { kind: 'su_gider', label: 'Temiz / Pis Su Tesisatı', code: 'SU', col: '#2DD4BF', elev: 40 },
    { kind: 'radyator', label: 'Radyatör / Petek Hattı', code: 'RD', col: '#FB7185', elev: 60 },
  ];
  const MEP_BY = Object.fromEntries(MEP_LIB.map(m => [m.kind, m]));

  const LAYERS = [
    { id: 'walls', label: 'Dış & İç Bölme Duvarlar', col: '#CBD5E1' },
    { id: 'openings', label: 'Doğrama (Kapı / Pencere)', col: '#38BDF8' },
    { id: 'columns', label: 'Taşıyıcı Kolonlar', col: '#F87171' },
    { id: 'furniture', label: '2B Mimari Tefriş', col: '#A78BFA' },
    { id: 'mep', label: 'Elektrik & Mekanik (MEP)', col: '#F59E0B' },
    { id: 'dims', label: 'Ölçü Okları & Açılar', col: '#2FD6B0' },
  ];

  // SVG İkonlar
  const IC = {
    sel: '<path d="m4 4 6.5 16 2.6-6.4L19.5 11z"/>',
    wall: '<path d="M3 6h18v4H3zM3 14h18v4H3z"/>',
    part: '<path d="M4 5v14M20 5v14M4 12h16" stroke-dasharray="3 2"/>',
    tape: '<path d="M3 17 17 3l4 4L7 21zM9 11l2 2M12 8l2 2M6 14l2 2"/>',
    door: '<path d="M5 20V4h10v16M15 20a10 10 0 0 0 5-8.6"/>',
    win: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M12 5v14M3 12h18"/>',
    col: '<rect x="5" y="5" width="14" height="14"/><path d="M5 5l14 14M19 5 5 19"/>',
    undo: '<path d="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="m15 14 5-5-5-5M20 9H9a5 5 0 0 0 0 10h3"/>',
    split: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
    fs: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
  };
  const svgIc = (k, s = 14) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[k] || ''}</svg>`;

  function buildPointsFromParams(p) {
    const W = clamp(p.w, 120, 2500);
    const D = clamp(p.d, 120, 2500);
    if (p.shape === 'lshape') {
      const cw = clamp(p.cutW, 40, W - 80);
      const cd = clamp(p.cutD, 40, D - 80);
      const corner = p.cutCorner || 'tr';
      if (corner === 'tr') return [[0, 0], [W - cw, 0], [W - cw, cd], [W, cd], [W, D], [0, D]];
      if (corner === 'tl') return [[cw, 0], [W, 0], [W, D], [0, D], [0, cd], [cw, cd]];
      if (corner === 'br') return [[0, 0], [W, 0], [W, D - cd], [W - cw, D - cd], [W - cw, D], [0, D]];
      return [[0, 0], [W, 0], [W, D], [cw, D], [cw, D - cd], [0, D - cd]];
    }
    if (p.shape === 'niche') {
      const nw = clamp(p.cutW, 50, W - 80);
      const nd = clamp(p.cutD, 25, Math.min(180, D - 80));
      const x0 = Math.round((W - nw) / 2);
      return [[0, 0], [x0, 0], [x0, -nd], [x0 + nw, -nd], [x0 + nw, 0], [W, 0], [W, D], [0, D]];
    }
    return [[0, 0], [W, 0], [W, D], [0, D]];
  }

  function defaultPlan(room = 'Salon', codeIdx = 1) {
    const t = ROOM_TEMPLATES[room] || ROOM_TEMPLATES['Salon'];
    const pts = buildPointsFromParams(t);
    const openings = room === 'Balkon'
      ? [{ id: uid(), type: 'door', kind: 'glass', wallIdx: 3, offset: 45, width: 90, height: 210, sill: 0, swing: 'in-left' }]
      : [
          { id: uid(), type: 'window', kind: 'double', wallIdx: 0, offset: Math.max(30, Math.round(t.w / 2 - 80)), width: Math.min(160, t.w - 80), height: 145, sill: 80, swing: 'in-left' },
          { id: uid(), type: 'door', kind: 'single', wallIdx: 1, offset: Math.max(25, Math.round(t.d - 135)), width: 90, height: 210, sill: 0, swing: 'in-left' },
        ];
    const columns = room === 'Salon' ? [{ id: uid(), x: 0, y: 0, w: 30, d: 55, rot: 0, label: 'K1' }] : [];
    return {
      id: 'm_' + uid(),
      mahalCode: 'M0' + codeIdx,
      title: room,
      projectCode: 'LZM-RLV-' + new Date().getFullYear(),
      room,
      shape: t.shape,
      w: t.w,
      d: t.d,
      h: t.h,
      wallT: t.wallT,
      cutW: t.cutW,
      cutD: t.cutD,
      cutCorner: t.cutCorner,
      snap: 5,
      ortho: true,
      osnap: true,
      points: pts,
      openings,
      columns,
      partitions: [],
      furniture: [],
      mep: [],
      measures: [],
    };
  }

  function sanitizePlan(raw, fallbackRoom = 'Salon') {
    const def = defaultPlan(fallbackRoom);
    if (!raw || typeof raw !== 'object') return def;
    const pts = Array.isArray(raw.points) && raw.points.length >= 3
      ? raw.points.map(p => [round1(clamp(p?.[0], -5000, 8000)), round1(clamp(p?.[1], -5000, 8000))])
      : def.points;
    const wallCount = pts.length;
    const openings = Array.isArray(raw.openings)
      ? raw.openings.filter(o => o && (o.type === 'door' || o.type === 'window')).map(o => ({
          id: String(o.id || uid()),
          type: o.type,
          kind: o.kind || (o.type === 'door' ? 'single' : 'double'),
          wallIdx: ((parseInt(o.wallIdx, 10) || 0) % wallCount + wallCount) % wallCount,
          offset: Math.max(0, Number(o.offset) || 20),
          width: clamp(o.width, 40, 600),
          height: clamp(o.height, 40, 340),
          sill: o.type === 'window' ? clamp(o.sill ?? 80, 0, 240) : 0,
          swing: o.swing || 'in-left',
        }))
      : def.openings;
    const columns = Array.isArray(raw.columns)
      ? raw.columns.filter(c => c && typeof c === 'object').map((c, idx) => ({
          id: String(c.id || uid()),
          x: round1(clamp(c.x, -5000, 8000)),
          y: round1(clamp(c.y, -5000, 8000)),
          w: clamp(c.w || 30, 15, 300),
          d: clamp(c.d || 50, 15, 300),
          rot: clamp(c.rot ?? 0, -180, 360),
          label: String(c.label || ('K' + (idx + 1))).slice(0, 8),
        }))
      : def.columns;
    const partitions = Array.isArray(raw.partitions)
      ? raw.partitions.filter(p => p && Array.isArray(p.a) && Array.isArray(p.b)).map((p, idx) => ({
          id: String(p.id || uid()),
          a: [round1(p.a[0]), round1(p.a[1])],
          b: [round1(p.b[0]), round1(p.b[1])],
          t: clamp(p.t || 12, 8, 40),
          h: clamp(p.h || raw.h || 280, 60, 500),
          label: String(p.label || ('B' + (idx + 1))).slice(0, 8),
        }))
      : [];
    const furniture = Array.isArray(raw.furniture)
      ? raw.furniture.filter(f => f && FURN_BY[f.kind]).map(f => {
          const tpl = FURN_BY[f.kind];
          return {
            id: String(f.id || uid()),
            kind: f.kind,
            label: String(f.label || tpl.label),
            x: round1(Number(f.x) || 100),
            y: round1(Number(f.y) || 100),
            w: clamp(f.w || tpl.w, 25, 600),
            d: clamp(f.d || tpl.d, 25, 600),
            h: clamp(f.h || tpl.h, 20, 300),
            rot: Number(f.rot) || 0,
          };
        })
      : [];
    const mep = Array.isArray(raw.mep)
      ? raw.mep.filter(m => m && MEP_BY[m.kind]).map(m => ({
          id: String(m.id || uid()),
          kind: m.kind,
          x: round1(Number(m.x) || 50),
          y: round1(Number(m.y) || 50),
          elev: clamp(m.elev ?? MEP_BY[m.kind].elev, 0, 400),
          note: String(m.note || '').slice(0, 30),
        }))
      : [];
    const measures = Array.isArray(raw.measures)
      ? raw.measures.filter(ms => ms && Array.isArray(ms.a) && Array.isArray(ms.b)).map(ms => ({
          id: String(ms.id || uid()),
          a: [round1(ms.a[0]), round1(ms.a[1])],
          b: [round1(ms.b[0]), round1(ms.b[1])],
        }))
      : [];
    const room = ROOM_TEMPLATES[raw.room] ? raw.room : def.room;
    return {
      id: String(raw.id || def.id),
      mahalCode: String(raw.mahalCode || 'M01').slice(0, 6),
      title: String(raw.title || room).slice(0, 28),
      projectCode: String(raw.projectCode || def.projectCode),
      room,
      shape: ['rect', 'lshape', 'niche', 'custom'].includes(raw.shape) ? raw.shape : 'rect',
      w: clamp(raw.w || def.w, 120, 2500),
      d: clamp(raw.d || def.d, 120, 2500),
      h: clamp(raw.h || def.h, 200, 500),
      wallT: clamp(raw.wallT || def.wallT, 10, 60),
      cutW: clamp(raw.cutW || def.cutW, 30, 2000),
      cutD: clamp(raw.cutD || def.cutD, 25, 2000),
      cutCorner: ['tr', 'tl', 'br', 'bl'].includes(raw.cutCorner) ? raw.cutCorner : 'tr',
      snap: [1, 5, 10].includes(Number(raw.snap)) ? Number(raw.snap) : 5,
      ortho: raw.ortho !== false,
      osnap: raw.osnap !== false,
      north: ((Math.round(Number(raw.north) || 0) % 360) + 360) % 360,
      points: pts,
      openings,
      columns,
      partitions,
      furniture,
      mep,
      measures,
    };
  }

  // Geometri & Metraj
  function polySignedArea(pts) {
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
      s += x1 * y2 - x2 * y1;
    }
    return s / 2;
  }
  const ensureClockwise = pts => (polySignedArea(pts) < 0 ? [...pts].reverse() : pts);

  function getWalls(pts) {
    const walls = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      const ux = len > 0.001 ? dx / len : 1, uy = len > 0.001 ? dy / len : 0;
      walls.push({ idx: i, a, b, dx, dy, len, ux, uy, nx: uy, ny: -ux, ang: Math.atan2(dy, dx) });
    }
    return walls;
  }

  function getCornerAngles(pts) {
    const n = pts.length, out = [];
    for (let i = 0; i < n; i++) {
      const prev = pts[(i - 1 + n) % n], cur = pts[i], next = pts[(i + 1) % n];
      const v1x = prev[0] - cur[0], v1y = prev[1] - cur[1];
      const v2x = next[0] - cur[0], v2y = next[1] - cur[1];
      // Saat yönü poligonda iç açı: v2'den v1'e saat yönü açısı
      let a1 = Math.atan2(v1y, v1x), a2 = Math.atan2(v2y, v2x);
      let diff = a1 - a2;
      while (diff <= 0) diff += Math.PI * 2;
      const deg = Math.round(diff * 180 / Math.PI);
      out.push({ idx: i, pt: cur, aStart: a2, aEnd: a2 + diff, deg });
    }
    return out;
  }

  function polyBounds(pts) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    return { minX, maxX, minY, maxY, w: Math.max(10, maxX - minX), d: Math.max(10, maxY - minY), cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }

  function computeMetrics(plan) {
    const pts = ensureClockwise(plan.points);
    const walls = getWalls(pts);
    const rawAreaCm2 = Math.abs(polySignedArea(pts));
    const perimCm = walls.reduce((s, w) => s + w.len, 0);
    const partLenCm = (plan.partitions || []).reduce((s, p) => s + Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), 0);
    const partFootCm2 = (plan.partitions || []).reduce((s, p) => s + Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) * (p.t || 12), 0);
    const partWallCm2 = (plan.partitions || []).reduce((s, p) => s + 2 * Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) * (p.h || plan.h), 0);
    const colAreaCm2 = plan.columns.reduce((s, c) => s + c.w * c.d, 0);
    const netFloorM2 = Math.max(0.5, (rawAreaCm2 - colAreaCm2 - partFootCm2) / 10000);
    const grossFloorM2 = (rawAreaCm2 + perimCm * plan.wallT + 4 * plan.wallT * plan.wallT) / 10000;
    const doorWidthsCm = plan.openings.filter(o => o.type === 'door').reduce((s, o) => s + o.width, 0);
    const openingAreaCm2 = plan.openings.reduce((s, o) => s + o.width * o.height, 0);
    const colExtraSkirtCm = plan.columns.reduce((s, c) => s + (c.w + c.d), 0);
    const skirtM = Math.max(0, (perimCm + partLenCm * 2 + colExtraSkirtCm - doorWidthsCm) / 100);
    const grossWallM2 = (perimCm * plan.h + partWallCm2) / 10000;
    const netWallM2 = Math.max(1, (perimCm * plan.h + partWallCm2 - openingAreaCm2) / 10000);
    const bounds = polyBounds(pts);
    return {
      walls,
      bounds,
      netFloorM2: round1(netFloorM2),
      grossFloorM2: round1(grossFloorM2),
      perimM: round1(perimCm / 100),
      partM: round1(partLenCm / 100),
      skirtM: round1(skirtM),
      grossWallM2: round1(grossWallM2),
      netWallM2: round1(netWallM2),
      ceilingM2: round1(netFloorM2),
      doorCount: plan.openings.filter(o => o.type === 'door').length,
      winCount: plan.openings.filter(o => o.type === 'window').length,
      colCount: plan.columns.length,
      furnCount: (plan.furniture || []).length,
      mepCount: (plan.mep || []).length,
    };
  }

  // 3B Stüdyo Verisi Üretici (İç Bölme Duvarları ve 2B Tefriş Konumları Dahil!)
  function to3DSpec(plan, useCadFurn = false) {
    const pts = ensureClockwise(plan.points);
    const m = computeMetrics(plan);
    const b = m.bounds;
    const W = clamp(b.w / 100, 1.5, 25);
    const D = clamp(b.d / 100, 1.5, 25);
    const H = clamp(plan.h / 100, 2.0, 5.0);

    const win = [], doors = [];
    for (const op of plan.openings) {
      const wall = m.walls[op.wallIdx]; if (!wall) continue;
      const off = clamp(op.offset, 5, Math.max(10, wall.len - op.width - 5));
      const midX = wall.a[0] + wall.ux * (off + op.width / 2);
      const midY = wall.a[1] + wall.uy * (off + op.width / 2);
      const x3 = (midX - b.cx) / 100, z3 = (midY - b.cy) / 100;
      const ww = clamp(op.width / 100, 0.4, 5.0), hh = clamp(op.height / 100, 0.4, H - 0.15);
      const y0 = op.type === 'window' ? clamp(op.sill / 100, 0.05, H - hh - 0.1) : 0;
      const horiz = Math.abs(wall.dx) >= Math.abs(wall.dy);
      let side = 'back', cPos = x3;
      if (horiz) {
        side = midY <= b.cy ? 'back' : 'front';
        cPos = clamp(x3, -W / 2 + ww / 2 + 0.08, W / 2 - ww / 2 - 0.08);
      } else {
        side = midX <= b.cx ? 'left' : 'right';
        cPos = clamp(z3, -D / 2 + ww / 2 + 0.08, D / 2 - ww / 2 - 0.08);
      }
      if (op.type === 'window' && side !== 'front') win.push([side, +cPos.toFixed(3), +y0.toFixed(3), +ww.toFixed(3), +hh.toFixed(3)]);
      else if (op.type === 'door' && side !== 'front') doors.push({ side, pos: +cPos.toFixed(3), w: +ww.toFixed(3), h: +hh.toFixed(3), kind: op.kind || 'single' });
    }

    const columns3d = plan.columns.map(col => ({
      x: +(((col.x + col.w / 2) - b.cx) / 100).toFixed(3),
      z: +(((col.y + col.d / 2) - b.cy) / 100).toFixed(3),
      w: +(col.w / 100).toFixed(3),
      d: +(col.d / 100).toFixed(3),
      label: col.label,
    }));

    if (plan.shape === 'lshape') {
      const cw = clamp(plan.cutW, 40, b.w - 80) / 100, cd = clamp(plan.cutD, 40, b.d - 80) / 100;
      const cr = plan.cutCorner || 'tr';
      const cx = (cr === 'tr' || cr === 'br') ? (W / 2 - cw / 2) : (-W / 2 + cw / 2);
      const cz = (cr === 'tr' || cr === 'tl') ? (-D / 2 + cd / 2) : (D / 2 - cd / 2);
      columns3d.push({ x: +cx.toFixed(3), z: +cz.toFixed(3), w: +cw.toFixed(3), d: +cd.toFixed(3), isLBlock: true });
    }

    const partitions3d = (plan.partitions || []).map(pt => {
      const dx = pt.b[0] - pt.a[0], dy = pt.b[1] - pt.a[1];
      const len = Math.hypot(dx, dy) / 100;
      return {
        cx: +((((pt.a[0] + pt.b[0]) / 2) - b.cx) / 100).toFixed(3),
        cz: +((((pt.a[1] + pt.b[1]) / 2) - b.cy) / 100).toFixed(3),
        len: +len.toFixed(3),
        t: +((pt.t || 12) / 100).toFixed(3),
        h: +((pt.h || plan.h) / 100).toFixed(3),
        ang: +Math.atan2(dy, dx).toFixed(4),
      };
    }).filter(p => p.len >= 0.15);

    const furn3d = (plan.furniture || []).filter(f => FURN_BY[f.kind]?.cat3d).map(f => ({
      cat: FURN_BY[f.kind].cat3d,
      x: +((f.x - b.cx) / 100).toFixed(3),
      z: +((f.y - b.cy) / 100).toFixed(3),
      ry: +((-f.rot * Math.PI) / 180).toFixed(4),
    }));

    return {
      active: true,
      useCadFurn: !!(useCadFurn && furn3d.length),
      W: +W.toFixed(3),
      D: +D.toFixed(3),
      H: +H.toFixed(3),
      wallT: +(plan.wallT / 100).toFixed(3),
      shape: plan.shape,
      netM2: m.netFloorM2,
      netWallM2: m.netWallM2,
      skirtM: m.skirtM,
      win,
      doors,
      columns: columns3d,
      partitions: partitions3d,
      furn3d,
      pointsM: pts.map(p => [+((p[0] - b.cx) / 100).toFixed(3), +((p[1] - b.cy) / 100).toFixed(3)]),
      summary: `${plan.mahalCode} ${plan.title} · ${Math.round(b.w)}×${Math.round(b.d)} cm · H:${Math.round(plan.h)} cm · Net ${m.netFloorM2} m²`,
    };
  }

  /* =========================================================
     AutoCAD (.DXF) Çok Katmanlı Mühendislik Çıktısı
     Katmanlar: WALLS, PARTITIONS, OPENINGS, COLUMNS, FURNITURE, MEP, DIMENSIONS, INFO
     ========================================================= */
  function exportDXF(plan) {
    const pts = ensureClockwise(plan.points);
    const m = computeMetrics(plan);
    const lines = [];
    const push = (...a) => a.forEach(x => lines.push(String(x)));
    const maxY = m.bounds.maxY;
    const cy = y => round1(maxY - y);

    push(0, 'SECTION', 2, 'HEADER', 9, '$INSUNITS', 70, 5, 0, 'ENDSEC');
    push(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, 8);
    [['WALLS', 7], ['PARTITIONS', 6], ['OPENINGS', 4], ['COLUMNS', 1], ['FURNITURE', 5], ['MEP', 3], ['DIMENSIONS', 2], ['INFO', 8]].forEach(([name, col]) => {
      push(0, 'LAYER', 2, name, 70, 0, 62, col, 6, 'CONTINUOUS');
    });
    push(0, 'ENDTAB', 0, 'ENDSEC');
    push(0, 'SECTION', 2, 'ENTITIES');

    const dxfLine = (layer, x1, y1, x2, y2) => push(0, 'LINE', 8, layer, 10, round1(x1), 20, cy(y1), 30, 0, 11, round1(x2), 21, cy(y2), 31, 0);
    const dxfCircle = (layer, x, y, r) => push(0, 'CIRCLE', 8, layer, 10, round1(x), 20, cy(y), 30, 0, 40, round1(r));
    const dxfText = (layer, x, y, h, txt) => push(0, 'TEXT', 8, layer, 10, round1(x), 20, cy(y), 30, 0, 40, h, 1, String(txt).replace(/[ğĞ]/g, 'G').replace(/[üÜ]/g, 'U').replace(/[şŞ]/g, 'S').replace(/[ıİ]/g, 'I').replace(/[öÖ]/g, 'O').replace(/[çÇ]/g, 'C').replace(/[^\x20-\x7E]/g, ' '));

    m.walls.forEach(w => {
      dxfLine('WALLS', w.a[0], w.a[1], w.b[0], w.b[1]);
      dxfLine('WALLS', w.a[0] + w.nx * plan.wallT, w.a[1] + w.ny * plan.wallT, w.b[0] + w.nx * plan.wallT, w.b[1] + w.ny * plan.wallT);
      dxfText('DIMENSIONS', (w.a[0] + w.b[0]) / 2 + w.nx * (plan.wallT + 22) - 16, (w.a[1] + w.b[1]) / 2 + w.ny * (plan.wallT + 22), 10, `${Math.round(w.len)} cm`);
    });

    (plan.partitions || []).forEach(pt => {
      const dx = pt.b[0] - pt.a[0], dy = pt.b[1] - pt.a[1], l = Math.hypot(dx, dy) || 1;
      const nx = (dy / l) * (pt.t / 2), ny = (-dx / l) * (pt.t / 2);
      dxfLine('PARTITIONS', pt.a[0] - nx, pt.a[1] - ny, pt.b[0] - nx, pt.b[1] - ny);
      dxfLine('PARTITIONS', pt.a[0] + nx, pt.a[1] + ny, pt.b[0] + nx, pt.b[1] + ny);
      dxfLine('PARTITIONS', pt.a[0] - nx, pt.a[1] - ny, pt.a[0] + nx, pt.a[1] + ny);
      dxfLine('PARTITIONS', pt.b[0] - nx, pt.b[1] - ny, pt.b[0] + nx, pt.b[1] + ny);
    });

    plan.openings.forEach((op, idx) => {
      const w = m.walls[op.wallIdx]; if (!w) return;
      const off = clamp(op.offset, 0, Math.max(0, w.len - op.width));
      const p1 = [w.a[0] + w.ux * off, w.a[1] + w.uy * off];
      const p2 = [p1[0] + w.ux * op.width, p1[1] + w.uy * op.width];
      dxfLine('OPENINGS', p1[0], p1[1], p2[0], p2[1]);
      dxfLine('OPENINGS', p1[0] + w.nx * plan.wallT, p1[1] + w.ny * plan.wallT, p2[0] + w.nx * plan.wallT, p2[1] + w.ny * plan.wallT);
      if (op.type === 'door') {
        const leaf = [p1[0] - w.nx * op.width, p1[1] - w.ny * op.width];
        dxfLine('OPENINGS', p1[0], p1[1], leaf[0], leaf[1]);
        dxfText('OPENINGS', (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, 8, `K${idx + 1} ${op.width}/${op.height}`);
      } else {
        dxfText('OPENINGS', (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, 8, `P${idx + 1} ${op.width}/${op.height}`);
      }
    });

    plan.columns.forEach(c => {
      dxfLine('COLUMNS', c.x, c.y, c.x + c.w, c.y);
      dxfLine('COLUMNS', c.x + c.w, c.y, c.x + c.w, c.y + c.d);
      dxfLine('COLUMNS', c.x + c.w, c.y + c.d, c.x, c.y + c.d);
      dxfLine('COLUMNS', c.x, c.y + c.d, c.x, c.y);
      dxfLine('COLUMNS', c.x, c.y, c.x + c.w, c.y + c.d);
      dxfText('COLUMNS', c.x + 4, c.y + c.d / 2, 8, `${c.label} ${c.w}x${c.d}`);
    });

    (plan.furniture || []).forEach(f => {
      const hw = f.w / 2, hd = f.d / 2, rad = (f.rot * Math.PI) / 180;
      const cos = Math.cos(rad), sin = Math.sin(rad);
      const crn = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, ly]) => [f.x + lx * cos - ly * sin, f.y + lx * sin + ly * cos]);
      for (let i = 0; i < 4; i++) dxfLine('FURNITURE', crn[i][0], crn[i][1], crn[(i + 1) % 4][0], crn[(i + 1) % 4][1]);
      dxfText('FURNITURE', f.x - 16, f.y, 7, `${f.label} (${f.w}x${f.d})`);
    });

    (plan.mep || []).forEach(mp => {
      const def = MEP_BY[mp.kind];
      dxfCircle('MEP', mp.x, mp.y, 10);
      dxfText('MEP', mp.x - 6, mp.y, 7, `${def.code} h:${mp.elev}`);
    });

    (plan.measures || []).forEach(ms => {
      dxfLine('DIMENSIONS', ms.a[0], ms.a[1], ms.b[0], ms.b[1]);
      dxfText('DIMENSIONS', (ms.a[0] + ms.b[0]) / 2, (ms.a[1] + ms.b[1]) / 2, 9, `${Math.round(Math.hypot(ms.b[0] - ms.a[0], ms.b[1] - ms.a[1]))} cm`);
    });

    dxfText('INFO', m.bounds.minX, m.bounds.maxY + 65, 13, `MIMAR OGUZ UZUN - ${plan.mahalCode} ${plan.title} ROLEVE PAFTASI`);
    dxfText('INFO', m.bounds.minX, m.bounds.maxY + 88, 9, `NET ALAN: ${m.netFloorM2} m2 | NET DUVAR: ${m.netWallM2} m2 | SUPURGELIK: ${m.skirtM} mt | H: ${plan.h} cm`);

    push(0, 'ENDSEC', 0, 'EOF');
    return lines.join('\r\n');
  }

  /* =========================================================
     Antetli Mühendislik & Mimari Pafta (.SVG & A3 PDF Yazdırma)
     ========================================================= */
  function exportBlueprintSVG(plan, wallColorInfo = {}) {
    const pts = ensureClockwise(plan.points);
    const m = computeMetrics(plan);
    const b = m.bounds;
    const pad = 120;
    const vbX = b.minX - pad, vbY = b.minY - pad;
    const vbW = Math.max(540, b.w + pad * 2), vbH = Math.max(420, b.d + pad * 2 + 115);
    const polyStr = pts.map(p => `${round1(p[0])},${round1(p[1])}`).join(' ');

    const wallsSvg = m.walls.map(w => {
      const ox1 = w.a[0] + w.nx * plan.wallT, oy1 = w.a[1] + w.ny * plan.wallT;
      const ox2 = w.b[0] + w.nx * plan.wallT, oy2 = w.b[1] + w.ny * plan.wallT;
      const dOff = plan.wallT + 32;
      const dx1 = w.a[0] + w.nx * dOff, dy1 = w.a[1] + w.ny * dOff;
      const dx2 = w.b[0] + w.nx * dOff, dy2 = w.b[1] + w.ny * dOff;
      const mx = (dx1 + dx2) / 2 + w.nx * 14, my = (dy1 + dy2) / 2 + w.ny * 14;
      return `
        <polygon points="${w.a[0]},${w.a[1]} ${w.b[0]},${w.b[1]} ${ox2},${oy2} ${ox1},${oy1}" fill="#1E293B" stroke="#0F172A" stroke-width="1.5"/>
        <line x1="${ox1}" y1="${oy1}" x2="${dx1}" y2="${dy1}" stroke="#94A3B8" stroke-width="0.8"/>
        <line x1="${ox2}" y1="${oy2}" x2="${dx2}" y2="${dy2}" stroke="#94A3B8" stroke-width="0.8"/>
        <line x1="${dx1}" y1="${dy1}" x2="${dx2}" y2="${dy2}" stroke="#0F172A" stroke-width="1.1"/>
        <text x="${round1(mx)}" y="${round1(my)}" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="700" fill="#0F172A">${Math.round(w.len)} cm</text>`;
    }).join('');

    const partSvg = (plan.partitions || []).map(pt => {
      const dx = pt.b[0] - pt.a[0], dy = pt.b[1] - pt.a[1], l = Math.hypot(dx, dy) || 1;
      const nx = (dy / l) * (pt.t / 2), ny = (-dx / l) * (pt.t / 2);
      return `<polygon points="${pt.a[0] - nx},${pt.a[1] - ny} ${pt.b[0] - nx},${pt.b[1] - ny} ${pt.b[0] + nx},${pt.b[1] + ny} ${pt.a[0] + nx},${pt.a[1] + ny}" fill="#475569" stroke="#0F172A" stroke-width="1.2"/>`;
    }).join('');

    let dIdx = 0, wIdx = 0;
    const opSvg = plan.openings.map(op => {
      const w = m.walls[op.wallIdx]; if (!w) return '';
      const off = clamp(op.offset, 0, Math.max(0, w.len - op.width));
      const p1 = [w.a[0] + w.ux * off, w.a[1] + w.uy * off];
      const p2 = [p1[0] + w.ux * op.width, p1[1] + w.uy * op.width];
      const q2 = [p2[0] + w.nx * plan.wallT, p2[1] + w.ny * plan.wallT];
      const q1 = [p1[0] + w.nx * plan.wallT, p1[1] + w.ny * plan.wallT];
      if (op.type === 'window') {
        wIdx++;
        const m1 = [(p1[0] + q1[0]) / 2, (p1[1] + q1[1]) / 2], m2 = [(p2[0] + q2[0]) / 2, (p2[1] + q2[1]) / 2];
        return `<polygon points="${p1[0]},${p1[1]} ${p2[0]},${p2[1]} ${q2[0]},${q2[1]} ${q1[0]},${q1[1]}" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.4"/>
          <line x1="${m1[0]}" y1="${m1[1]}" x2="${m2[0]}" y2="${m2[1]}" stroke="#0284C7" stroke-width="2"/>
          <text x="${(m1[0] + m2[0]) / 2}" y="${(m1[1] + m2[1]) / 2 - 10}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700" fill="#0369A1">P${wIdx} (${op.width}/${op.height})</text>`;
      }
      dIdx++;
      const hinge = (op.swing === 'in-right' || op.swing === 'out-right') ? p2 : p1;
      const nSign = (op.swing === 'out-left' || op.swing === 'out-right') ? 1 : -1;
      const tip = [hinge[0] + nSign * w.nx * op.width, hinge[1] + nSign * w.ny * op.width];
      const other = (op.swing === 'in-right' || op.swing === 'out-right') ? p1 : p2;
      return `<polygon points="${p1[0]},${p1[1]} ${p2[0]},${p2[1]} ${q2[0]},${q2[1]} ${q1[0]},${q1[1]}" fill="#FFFFFF" stroke="#B45309" stroke-width="1.2"/>
        <line x1="${hinge[0]}" y1="${hinge[1]}" x2="${tip[0]}" y2="${tip[1]}" stroke="#D97706" stroke-width="2.2"/>
        <line x1="${tip[0]}" y1="${tip[1]}" x2="${other[0]}" y2="${other[1]}" stroke="#D97706" stroke-width="1" stroke-dasharray="4 4"/>
        <text x="${(p1[0] + p2[0]) / 2}" y="${(p1[1] + p2[1]) / 2 - 10}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700" fill="#B45309">K${dIdx} (${op.width}/${op.height})</text>`;
    }).join('');

    const colSvg = plan.columns.map(c => `
      <g transform="rotate(${c.rot || 0} ${c.x + c.w / 2} ${c.y + c.d / 2})">
        <rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.d}" fill="url(#hatch)" stroke="#0F172A" stroke-width="2"/>
        <line x1="${c.x}" y1="${c.y}" x2="${c.x + c.w}" y2="${c.y + c.d}" stroke="#0F172A" stroke-width="1"/>
        <text x="${c.x + c.w / 2}" y="${c.y + c.d / 2}" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700" fill="#B91C1C">${esc(c.label)}</text>
      </g>`).join('');

    const furnSvg = (plan.furniture || []).map(f => `
      <g transform="translate(${f.x} ${f.y}) rotate(${f.rot || 0})">
        <rect x="${-f.w / 2}" y="${-f.d / 2}" width="${f.w}" height="${f.d}" rx="4" fill="#F1F5F9" stroke="#475569" stroke-width="1.3"/>
        <text x="0" y="0" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono, monospace" font-size="9.5" fill="#334155">${esc(f.label)} (${f.w}×${f.d})</text>
      </g>`).join('');

    const mepSvg = (plan.mep || []).map(mp => {
      const def = MEP_BY[mp.kind];
      return `<g transform="translate(${mp.x} ${mp.y})">
        <circle cx="0" cy="0" r="11" fill="#FFFBEB" stroke="#D97706" stroke-width="1.5"/>
        <text x="0" y="1" text-anchor="middle" dominant-baseline="middle" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700" fill="#92400E">${esc(def.code)}</text>
      </g>`;
    }).join('');

    const measSvg = (plan.measures || []).map(ms => {
      const l = Math.round(Math.hypot(ms.b[0] - ms.a[0], ms.b[1] - ms.a[1]));
      return `<g><line x1="${ms.a[0]}" y1="${ms.a[1]}" x2="${ms.b[0]}" y2="${ms.b[1]}" stroke="#0D9488" stroke-width="1.2" stroke-dasharray="5 3"/>
        <text x="${(ms.a[0] + ms.b[0]) / 2}" y="${(ms.a[1] + ms.b[1]) / 2 - 6}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700" fill="#0F766E">${l} cm</text></g>`;
    }).join('');

    const ty = b.maxY + 78;
    const dateStr = new Date().toLocaleDateString('tr-TR');
    const ralText = wallColorInfo.label ? `${wallColorInfo.label} (${wallColorInfo.hex || ''})` : 'Standart';

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${round1(vbX)} ${round1(vbY)} ${round1(vbW)} ${round1(vbH)}" width="1400" height="${Math.round(1400 * vbH / vbW)}">
  <defs>
    <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
      <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#E2E8F0" stroke-width="0.8"/>
    </pattern>
    <pattern id="hatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
      <rect width="8" height="8" fill="#E2E8F0"/><line x1="0" y1="0" x2="0" y2="8" stroke="#334155" stroke-width="2"/>
    </pattern>
  </defs>
  <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="#FFFFFF"/>
  <rect x="${vbX + 10}" y="${vbY + 10}" width="${vbW - 20}" height="${vbH - 20}" fill="url(#grid)" stroke="#0F172A" stroke-width="2.2"/>
  <!-- Kuzey Oku -->
  <g transform="translate(${vbX + vbW - 48}, ${vbY + 46})">
    <circle cx="0" cy="0" r="18" fill="#FFF" stroke="#0F172A" stroke-width="1.4"/>
    <polygon points="0,-13 5,8 0,4 -5,8" fill="#0F172A"/>
    <text x="0" y="-22" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700" fill="#0F172A">K</text>
  </g>
  <polygon points="${polyStr}" fill="#F8FAFC" stroke="#1E293B" stroke-width="1"/>
  ${furnSvg}
  ${partSvg}
  ${wallsSvg}
  ${colSvg}
  ${opSvg}
  ${mepSvg}
  ${measSvg}
  <text x="${round1(b.cx)}" y="${round1(b.cy - 8)}" text-anchor="middle" font-family="Georgia, serif" font-size="16" font-weight="700" fill="#0F172A">${esc(plan.mahalCode)} · ${esc(plan.title.toUpperCase())}</text>
  <text x="${round1(b.cx)}" y="${round1(b.cy + 12)}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" fill="#475569">NET: ${m.netFloorM2} m² · TAVAN H: ${plan.h} cm</text>
  <g transform="translate(${vbX + 20}, ${ty})">
    <rect x="0" y="0" width="${vbW - 40}" height="92" fill="#0F172A" rx="6"/>
    <text x="18" y="25" font-family="Georgia, serif" font-size="15" font-weight="700" fill="#FFFFFF">LAZIM — MİMARİ RÖLEVE, TEFRİŞ &amp; METRAJ PAFTASI</text>
    <text x="18" y="46" font-family="JetBrains Mono, monospace" font-size="10.5" fill="#FDBA74">PROJE: ${esc(plan.projectCode)} · MAHAL: ${esc(plan.mahalCode)} ${esc(plan.title)} · ÖLÇEK: 1/50 · BOYA: ${esc(ralText)} · TARİH: ${esc(dateStr)}</text>
    <text x="18" y="66" font-family="JetBrains Mono, monospace" font-size="10.5" fill="#CBD5E1">NET ZEMİN: ${m.netFloorM2} m² | BRÜT: ${m.grossFloorM2} m² | NET DUVAR: ${m.netWallM2} m² | SÜPÜRGELİK: ${m.skirtM} mt | İÇ BÖLME: ${m.partM} mt</text>
    <text x="18" y="83" font-family="JetBrains Mono, monospace" font-size="10" fill="#5EEAD4">DOĞRAMA: ${m.doorCount} Kapı, ${m.winCount} Pencere | TAŞIYICI KOLON: ${m.colCount} | TEFRİŞ: ${m.furnCount} Eleman | ELEKTRİK/TESİSAT (MEP): ${m.mepCount} Nokta</text>
  </g>
</svg>`;
  }

  function printArchitecturalSheet(plan, wallColorInfo = {}) {
    const svg = exportBlueprintSVG(plan, wallColorInfo);
    const m = computeMetrics(plan);
    let dNo = 0, wNo = 0;
    const pozRows = plan.openings.map(op => {
      const code = op.type === 'door' ? `K${++dNo}` : `P${++wNo}`;
      return `<tr><td><b>${code}</b></td><td>${op.type === 'door' ? 'Kapı' : 'Pencere'} (${esc(op.kind)})</td><td>${op.width} × ${op.height} cm</td><td>${op.type === 'window' ? `Parapet: ${op.sill} cm` : esc(op.swing)}</td></tr>`;
    }).join('');
    const w = global.open('', '_blank', 'width=1120,height=820');
    if (!w) { global.toast?.('Açılır pencere engellendi; lütfen tarayıcıdan izin verin'); return; }
    w.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"/><title>${esc(plan.mahalCode)} ${esc(plan.title)} — Mimari Röleve Paftası</title>
      <style>
        body { font-family: 'Segoe UI', system-ui, sans-serif; margin: 0; padding: 20px; color: #0F172A; background: #fff; }
        .sheet { max-width: 1100px; margin: 0 auto; border: 2px solid #0F172A; padding: 18px; }
        .svg-box svg { width: 100%; height: auto; display: block; }
        .tables { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { border: 1px solid #CBD5E1; padding: 6px 9px; text-align: left; }
        th { background: #0F172A; color: #fff; font-size: 11px; text-transform: uppercase; }
        .print-bar { display: flex; justify-content: flex-end; gap: 10px; margin-bottom: 12px; }
        .print-bar button { padding: 9px 18px; background: #F2542D; color: #fff; border: none; border-radius: 8px; font-weight: 700; cursor: pointer; }
        @media print { .print-bar { display: none; } body { padding: 0; } }
      </style></head><body>
      <div class="print-bar"><button onclick="window.print()">A3 / A4 PDF Olarak Yazdır</button></div>
      <div class="sheet">
        <div class="svg-box">${svg}</div>
        <div class="tables">
          <div>
            <table><thead><tr><th colspan="2">Mahal Metraj &amp; Keşif Özeti (${esc(plan.mahalCode)} · ${esc(plan.title)})</th></tr></thead>
            <tbody>
              <tr><td>Net Zemin Kaplama Alanı</td><td><b>${m.netFloorM2} m²</b></td></tr>
              <tr><td>Brüt İnşaat Alanı</td><td>${m.grossFloorM2} m²</td></tr>
              <tr><td>Net Boya / Kaplama Duvar Alanı</td><td><b>${m.netWallM2} m²</b></td></tr>
              <tr><td>Süpürgelik Net Metretülü</td><td><b>${m.skirtM} mt</b></td></tr>
              <tr><td>Tavan Yüksekliği / Duvar Kalınlığı</td><td>${plan.h} cm / ${plan.wallT} cm</td></tr>
              <tr><td>Tefriş &amp; MEP Tesisat Noktası</td><td>${m.furnCount} Tefriş · ${m.mepCount} Tesisat</td></tr>
            </tbody></table>
          </div>
          <div>
            <table><thead><tr><th>Poz</th><th>Doğrama Tipi</th><th>Ölçü (En×Boy)</th><th>Detay</th></tr></thead>
            <tbody>${pozRows || '<tr><td colspan="4">Kayıtlı doğrama bulunmuyor.</td></tr>'}</tbody></table>
          </div>
        </div>
      </div></body></html>`);
    w.document.close();
  }

  /* =========================================================
     İş İstasyonu Durumu (STATE) & 50 Adım Undo/Redo
     ========================================================= */
  const STATE = {
    host: null,
    canvas: null,
    ctx: null,
    canvas3d: null,
    ctx3d: null,
    project: { rooms: [], activeId: null },
    plan: null,
    layers: { walls: true, openings: true, columns: true, furniture: true, mep: true, dims: true },
    history: [],
    future: [],
    viewMode: 'split', // '2d' | 'split'
    fullscreen: false,
    inspectorTab: 'props', // 'props' | 'lib' | 'layers'
    tool: 'select', // select | draw | partition | tape | door | window | column
    sel: null,
    zoom: 1,
    panX: 0,
    panY: 0,
    cursorCm: [0, 0],
    snapHit: null, // { x, y, kind: 'end'|'mid'|'align'|'grid', guideX, guideY }
    draftPts: [],
    dimHitBoxes: [], // [{ idx, x, y, w, h, len }]
    drag: null,
    iso: { yaw: 0.68, pitch: 0.56, zoom: 1, wire: false },
    onChange: null,
    onSync3D: null,
    onSyncCalc: null,
    getWallInfo: null,
    ro: null,
  };

  function pushHistory() {
    if (!STATE.plan) return;
    STATE.history.push(clone(STATE.plan));
    if (STATE.history.length > 50) STATE.history.shift();
    STATE.future = [];
    updateUndoButtons();
  }

  function undo() {
    if (!STATE.history.length || !STATE.plan) return;
    STATE.future.push(clone(STATE.plan));
    STATE.plan = STATE.history.pop();
    syncPlanIntoProject();
    STATE.sel = null;
    updateUndoButtons();
    notifyUpdate(true);
    global.toast?.('Geri alındı (Undo)');
  }

  function redo() {
    if (!STATE.future.length || !STATE.plan) return;
    STATE.history.push(clone(STATE.plan));
    STATE.plan = STATE.future.pop();
    syncPlanIntoProject();
    STATE.sel = null;
    updateUndoButtons();
    notifyUpdate(true);
    global.toast?.('İleri alındı (Redo)');
  }

  function updateUndoButtons() {
    const u = STATE.host?.querySelector('[data-cad="undo"]');
    const r = STATE.host?.querySelector('[data-cad="redo"]');
    if (u) u.disabled = STATE.history.length === 0;
    if (r) r.disabled = STATE.future.length === 0;
  }

  function syncPlanIntoProject() {
    if (!STATE.plan) return;
    const idx = STATE.project.rooms.findIndex(r => r.id === STATE.plan.id);
    if (idx >= 0) STATE.project.rooms[idx] = STATE.plan;
    else STATE.project.rooms.push(STATE.plan);
    STATE.project.activeId = STATE.plan.id;
  }

  // Koordinat Dönüşümleri & OSNAP Motoru
  const snapGrid = v => { const s = STATE.plan?.snap || 5; return Math.round(v / s) * s; };
  const screenToCm = (sx, sy) => [(sx - STATE.panX) / STATE.zoom, (sy - STATE.panY) / STATE.zoom];
  const cmToScreen = (cx, cy) => [cx * STATE.zoom + STATE.panX, cy * STATE.zoom + STATE.panY];

  function computeOsnap(rawX, rawY, anchorPt = null) {
    const P = STATE.plan;
    let x = snapGrid(rawX), y = snapGrid(rawY), kind = 'grid', guideX = null, guideY = null;
    if (P?.osnap) {
      const tol = 13 / Math.max(0.35, STATE.zoom);
      const pts = ensureClockwise(P.points);
      const walls = getWalls(pts);
      let bestD = tol;

      // 1. Uç noktalar (Endpoint)
      const endpoints = [...pts];
      (P.partitions || []).forEach(pt => { endpoints.push(pt.a, pt.b); });
      for (const ep of endpoints) {
        const d = Math.hypot(rawX - ep[0], rawY - ep[1]);
        if (d < bestD) { bestD = d; x = ep[0]; y = ep[1]; kind = 'end'; }
      }
      // 2. Orta noktalar (Midpoint)
      if (kind === 'grid') {
        const mids = walls.map(w => [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]);
        (P.partitions || []).forEach(pt => mids.push([(pt.a[0] + pt.b[0]) / 2, (pt.a[1] + pt.b[1]) / 2]));
        for (const mp of mids) {
          const d = Math.hypot(rawX - mp[0], rawY - mp[1]);
          if (d < bestD) { bestD = d; x = round1(mp[0]); y = round1(mp[1]); kind = 'mid'; }
        }
      }
      // 3. Akıllı Hiza Kılavuzları (Smart Alignment Guides)
      if (kind === 'grid') {
        const alignTol = 7 / Math.max(0.4, STATE.zoom);
        for (const ep of endpoints) {
          if (Math.abs(rawX - ep[0]) < alignTol) { x = ep[0]; guideX = ep[0]; kind = 'align'; }
          if (Math.abs(rawY - ep[1]) < alignTol) { y = ep[1]; guideY = ep[1]; kind = 'align'; }
        }
      }
    }
    if (anchorPt && P?.ortho) {
      if (Math.abs(x - anchorPt[0]) >= Math.abs(y - anchorPt[1])) y = anchorPt[1];
      else x = anchorPt[0];
    }
    return { x, y, kind, guideX, guideY };
  }

  function fitView() {
    if (!STATE.canvas || !STATE.plan) return;
    const rect = STATE.canvas.getBoundingClientRect();
    const w = Math.max(260, (rect.width || 700) - 30), h = Math.max(240, (rect.height || 500) - 30);
    const b = polyBounds(STATE.plan.points);
    const padCm = Math.max(95, STATE.plan.wallT * 3 + 65);
    STATE.zoom = clamp(Math.min(w / (b.w + padCm * 2), h / (b.d + padCm * 2)), 0.22, 2.5);
    STATE.panX = 24 + w / 2 - b.cx * STATE.zoom;
    STATE.panY = 24 + h / 2 - b.cy * STATE.zoom;
    hideDimEditor();
    drawAll();
    updateStatusBar();
  }

  function distToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    if (l2 === 0) return { dist: Math.hypot(px - ax, py - ay), t: 0 };
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
    return { dist: Math.hypot(px - (ax + t * dx), py - (ay + t * dy)), t };
  }

  // 2B Mimari Tefriş Çizici (Detaylı Neufert Plan Sembolleri)
  function drawFurniture2D(x, f, isSel) {
    const [sx, sy] = cmToScreen(f.x, f.y);
    const w = f.w * STATE.zoom, d = f.d * STATE.zoom;
    x.save();
    x.translate(sx, sy);
    x.rotate((f.rot * Math.PI) / 180);

    x.fillStyle = isSel ? 'rgba(242, 84, 45, 0.28)' : 'rgba(167, 139, 250, 0.13)';
    x.strokeStyle = isSel ? '#FF8A4C' : '#A78BFA';
    x.lineWidth = isSel ? 2.1 : 1.3;
    x.beginPath();
    x.rect(-w / 2, -d / 2, w, d);
    x.fill();
    x.stroke();

    // Türe özel teknik iç çizgiler (sırtlık, yastık, evye, ocak, sandalye)
    x.lineWidth = 1;
    x.strokeStyle = isSel ? '#FDBA74' : 'rgba(196, 181, 253, 0.72)';
    if (f.kind === 'sofa3' || f.kind === 'lsofa' || f.kind === 'arm') {
      const back = Math.min(d * 0.22, 18 * STATE.zoom);
      x.strokeRect(-w / 2 + 2, -d / 2 + 2, w - 4, back);
      const arm = Math.min(w * 0.1, 16 * STATE.zoom);
      x.strokeRect(-w / 2 + 2, -d / 2 + back + 2, arm, d - back - 4);
      x.strokeRect(w / 2 - arm - 2, -d / 2 + back + 2, arm, d - back - 4);
    } else if (f.kind === 'bed' || f.kind === 'kbed') {
      const head = Math.min(d * 0.08, 12 * STATE.zoom);
      x.strokeRect(-w / 2, -d / 2, w, head);
      const pw = f.kind === 'bed' ? w * 0.36 : w * 0.62, pd = Math.min(d * 0.18, 34 * STATE.zoom);
      if (f.kind === 'bed') {
        x.strokeRect(-w * 0.42, -d / 2 + head + 4, pw, pd);
        x.strokeRect(w * 0.06, -d / 2 + head + 4, pw, pd);
      } else {
        x.strokeRect(-pw / 2, -d / 2 + head + 4, pw, pd);
      }
      x.beginPath(); x.moveTo(-w / 2, -d * 0.08); x.lineTo(w / 2, -d * 0.08); x.stroke();
    } else if (f.kind === 'counter') {
      // Evye + 4'lü Ocak gözü
      x.strokeRect(-w * 0.35, -d * 0.3, w * 0.24, d * 0.6);
      const ox = w * 0.22;
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        x.beginPath(); x.arc(ox + dx * d * 0.16, dy * d * 0.16, Math.max(2, 5.5 * STATE.zoom), 0, Math.PI * 2); x.stroke();
      }
    } else if (f.kind === 'dining') {
      for (const cx of [-w * 0.28, 0, w * 0.28]) {
        x.strokeRect(cx - 16 * STATE.zoom, -d / 2 - 10 * STATE.zoom, 32 * STATE.zoom, 8 * STATE.zoom);
        x.strokeRect(cx - 16 * STATE.zoom, d / 2 + 2 * STATE.zoom, 32 * STATE.zoom, 8 * STATE.zoom);
      }
    } else if (f.kind === 'ward') {
      x.beginPath(); x.moveTo(-w / 2 + 6, 0); x.lineTo(w / 2 - 6, 0); x.stroke();
    } else if (f.kind === 'shower') {
      x.beginPath(); x.moveTo(-w / 2, -d / 2); x.lineTo(w / 2, d / 2); x.moveTo(w / 2, -d / 2); x.lineTo(-w / 2, d / 2); x.stroke();
      x.beginPath(); x.arc(0, 0, Math.max(2.5, 5 * STATE.zoom), 0, Math.PI * 2); x.stroke();
    } else if (f.kind === 'wc') {
      x.strokeRect(-w / 2 + 2, -d / 2 + 2, w - 4, d * 0.28);
      x.beginPath(); x.ellipse(0, d * 0.12, w * 0.38, d * 0.32, 0, 0, Math.PI * 2); x.stroke();
    } else if (f.kind === 'sink') {
      x.beginPath(); x.ellipse(0, d * 0.08, w * 0.34, d * 0.3, 0, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(0, -d * 0.3, Math.max(1.5, 2.5 * STATE.zoom), 0, Math.PI * 2); x.stroke();
    } else if (f.kind === 'washer' || f.kind === 'dish') {
      x.beginPath(); x.arc(0, d * 0.06, Math.min(w, d) * 0.32, 0, Math.PI * 2); x.stroke();
      if (f.kind === 'dish') { x.beginPath(); x.moveTo(-w * 0.2, d * 0.06); x.lineTo(w * 0.2, d * 0.06); x.stroke(); }
    } else if (f.kind === 'oven') {
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { x.beginPath(); x.arc(dx * w * 0.2, dy * d * 0.2, Math.min(w, d) * 0.13, 0, Math.PI * 2); x.stroke(); }
    } else if (f.kind === 'chair') {
      x.strokeRect(-w / 2 + 2, -d / 2 + 2, w - 4, Math.min(d * 0.2, 9 * STATE.zoom));
    } else if (f.kind === 'shelf' || f.kind === 'dresser') {
      const n = f.kind === 'shelf' ? 3 : 2;
      for (let i = 1; i < n; i++) { x.beginPath(); x.moveTo(-w / 2 + (w * i) / n, -d / 2 + 2); x.lineTo(-w / 2 + (w * i) / n, d / 2 - 2); x.stroke(); }
    }

    if (w > 34) {
      x.fillStyle = '#E9D5FF';
      x.font = '600 10px "JetBrains Mono", monospace';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(f.label, 0, 0);
    }
    x.restore();
  }

  // Üst ve Sol Ölçekli Mimari Cetveller (Graduated Rulers) + Crosshair
  function drawRulers(x, W, H) {
    const R = 24;
    x.fillStyle = '#070A10';
    x.fillRect(0, 0, W, R);
    x.fillRect(0, 0, R, H);
    x.strokeStyle = '#1E293B';
    x.lineWidth = 1;
    x.beginPath(); x.moveTo(0, R); x.lineTo(W, R); x.moveTo(R, 0); x.lineTo(R, H); x.stroke();

    const step = STATE.zoom > 1.2 ? 50 : STATE.zoom > 0.5 ? 100 : 200;
    const [minCx, minCy] = screenToCm(R, R);
    const [maxCx, maxCy] = screenToCm(W, H);
    x.fillStyle = '#64748B';
    x.font = '500 9.5px "JetBrains Mono", monospace';

    x.textAlign = 'center';
    for (let gx = Math.floor(minCx / step) * step; gx <= maxCx; gx += step) {
      const [sx] = cmToScreen(gx, 0);
      if (sx < R) continue;
      x.strokeStyle = '#334155';
      x.beginPath(); x.moveTo(sx, R - 7); x.lineTo(sx, R); x.stroke();
      x.fillText(`${gx}`, sx, 10);
    }

    x.textAlign = 'right';
    for (let gy = Math.floor(minCy / step) * step; gy <= maxCy; gy += step) {
      const [, sy] = cmToScreen(0, gy);
      if (sy < R) continue;
      x.strokeStyle = '#334155';
      x.beginPath(); x.moveTo(R - 7, sy); x.lineTo(R, sy); x.stroke();
      x.save();
      x.translate(11, sy);
      x.rotate(-Math.PI / 2);
      x.textAlign = 'center';
      x.fillText(`${gy}`, 0, 0);
      x.restore();
    }

    // Sol üst köşe kutusu (cm)
    x.fillStyle = '#0F1623';
    x.fillRect(0, 0, R, R);
    x.fillStyle = '#FF8A4C';
    x.font = '700 9px "JetBrains Mono", monospace';
    x.textAlign = 'center';
    x.fillText('cm', R / 2, R / 2 + 3);

    // İmleç cetvel işaretçisi
    if (STATE.snapHit) {
      const [csx, csy] = cmToScreen(STATE.snapHit.x, STATE.snapHit.y);
      x.fillStyle = '#FF7A45';
      if (csx > R) x.fillRect(csx - 1, 0, 2, R);
      if (csy > R) x.fillRect(0, csy - 1, R, 2);
    }
  }

  // Ana 2B CAD Çizimi
  function drawCanvas2D() {
    const cv = STATE.canvas, x = STATE.ctx, P = STATE.plan;
    if (!cv || !x || !P) return;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    x.save();
    x.scale(dpr, dpr);

    x.fillStyle = '#090D14';
    x.fillRect(0, 0, W, H);

    // Ölçekli Milimetrik Izgara
    const [minCx, minCy] = screenToCm(0, 0), [maxCx, maxCy] = screenToCm(W, H);
    const minorStep = STATE.zoom >= 0.65 ? 10 : 25;
    x.lineWidth = 1;
    for (let gx = Math.floor(minCx / minorStep) * minorStep; gx <= maxCx; gx += minorStep) {
      const [sx] = cmToScreen(gx, 0);
      x.strokeStyle = gx % 100 === 0 ? 'rgba(148,163,184,0.18)' : gx % 50 === 0 ? 'rgba(148,163,184,0.09)' : 'rgba(148,163,184,0.038)';
      x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx, H); x.stroke();
    }
    for (let gy = Math.floor(minCy / minorStep) * minorStep; gy <= maxCy; gy += minorStep) {
      const [, sy] = cmToScreen(0, gy);
      x.strokeStyle = gy % 100 === 0 ? 'rgba(148,163,184,0.18)' : gy % 50 === 0 ? 'rgba(148,163,184,0.09)' : 'rgba(148,163,184,0.038)';
      x.beginPath(); x.moveTo(0, sy); x.lineTo(W, sy); x.stroke();
    }

    const pts = ensureClockwise(P.points);
    const m = computeMetrics(P);
    STATE.dimHitBoxes = [];

    // Oda zemin alanı
    if (pts.length >= 3) {
      x.beginPath();
      pts.forEach((p, i) => { const [sx, sy] = cmToScreen(p[0], p[1]); if (i === 0) x.moveTo(sx, sy); else x.lineTo(sx, sy); });
      x.closePath();
      x.fillStyle = 'rgba(22, 32, 48, 0.76)';
      x.fill();
    }

    // 2B Mimari Tefriş Katmanı
    if (STATE.layers.furniture) {
      (P.furniture || []).forEach(f => drawFurniture2D(x, f, STATE.sel?.kind === 'furniture' && STATE.sel.id === f.id));
    }

    // İç Bölme Duvarları
    if (STATE.layers.walls) {
      (P.partitions || []).forEach(pt => {
        const isSel = STATE.sel?.kind === 'partition' && STATE.sel.id === pt.id;
        const dx = pt.b[0] - pt.a[0], dy = pt.b[1] - pt.a[1], len = Math.hypot(dx, dy) || 1;
        const nx = (dy / len) * (pt.t / 2), ny = (-dx / len) * (pt.t / 2);
        const crn = [
          cmToScreen(pt.a[0] - nx, pt.a[1] - ny),
          cmToScreen(pt.b[0] - nx, pt.b[1] - ny),
          cmToScreen(pt.b[0] + nx, pt.b[1] + ny),
          cmToScreen(pt.a[0] + nx, pt.a[1] + ny),
        ];
        x.beginPath();
        crn.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
        x.closePath();
        x.fillStyle = isSel ? 'rgba(242,84,45,0.5)' : '#475569';
        x.fill();
        x.strokeStyle = isSel ? '#FF8A4C' : '#94A3B8';
        x.lineWidth = isSel ? 2 : 1.3;
        x.stroke();

        if (STATE.layers.dims && len >= 20) {
          const [mx, my] = cmToScreen((pt.a[0] + pt.b[0]) / 2, (pt.a[1] + pt.b[1]) / 2);
          x.fillStyle = '#E2E8F0';
          x.font = '600 10px "JetBrains Mono", monospace';
          x.textAlign = 'center';
          x.fillText(`${pt.label}: ${Math.round(len)} cm`, mx, my - 8);
        }
      });
    }

    // Dış Duvarlar + Ölçü Okları
    if (STATE.layers.walls) {
      m.walls.forEach(w => {
        const isSel = STATE.sel?.kind === 'wall' && STATE.sel.idx === w.idx;
        const [ax, ay] = cmToScreen(w.a[0], w.a[1]), [bx, by] = cmToScreen(w.b[0], w.b[1]);
        const [oax, oay] = cmToScreen(w.a[0] + w.nx * P.wallT, w.a[1] + w.ny * P.wallT);
        const [obx, oby] = cmToScreen(w.b[0] + w.nx * P.wallT, w.b[1] + w.ny * P.wallT);

        x.beginPath();
        x.moveTo(ax, ay); x.lineTo(bx, by); x.lineTo(obx, oby); x.lineTo(oax, oay); x.closePath();
        x.fillStyle = isSel ? 'rgba(242, 84, 45, 0.5)' : '#2B394E';
        x.fill();
        x.lineWidth = isSel ? 2.2 : 1.5;
        x.strokeStyle = isSel ? '#FF8A4C' : '#CBD5E1';
        x.stroke();

        if (STATE.layers.dims && w.len >= 15) {
          const dimOff = P.wallT + 27 / Math.max(0.55, STATE.zoom);
          const [d1x, d1y] = cmToScreen(w.a[0] + w.nx * dimOff, w.a[1] + w.ny * dimOff);
          const [d2x, d2y] = cmToScreen(w.b[0] + w.nx * dimOff, w.b[1] + w.ny * dimOff);
          x.strokeStyle = isSel ? '#FFB089' : 'rgba(47, 214, 176, 0.78)';
          x.lineWidth = 1.1;
          x.beginPath();
          x.moveTo(oax, oay); x.lineTo(d1x, d1y);
          x.moveTo(obx, oby); x.lineTo(d2x, d2y);
          x.moveTo(d1x, d1y); x.lineTo(d2x, d2y);
          x.stroke();

          for (const [tx, ty] of [[d1x, d1y], [d2x, d2y]]) {
            x.beginPath(); x.moveTo(tx - 4, ty + 4); x.lineTo(tx + 4, ty - 4); x.stroke();
          }

          const mx = (d1x + d2x) / 2, my = (d1y + d2y) / 2;
          const txt = `${Math.round(w.len)} cm`;
          x.font = '700 10.5px "JetBrains Mono", monospace';
          const tw = x.measureText(txt).width + 12;
          x.fillStyle = isSel ? '#F2542D' : '#0B111B';
          x.beginPath();
          x.roundRect ? x.roundRect(mx - tw / 2, my - 9, tw, 18, 5) : x.rect(mx - tw / 2, my - 9, tw, 18);
          x.fill();
          x.strokeStyle = isSel ? '#FFB089' : 'rgba(47, 214, 176, 0.55)';
          x.stroke();
          x.fillStyle = '#F8FAFC';
          x.textAlign = 'center';
          x.textBaseline = 'middle';
          x.fillText(txt, mx, my);
          STATE.dimHitBoxes.push({ idx: w.idx, x: mx, y: my, w: tw, h: 18, len: Math.round(w.len) });
        }
      });
    }

    // Köşe İç Açı Yayları (90° Gönye Sembolü & Açı Derecesi)
    if (STATE.layers.dims && pts.length >= 3) {
      getCornerAngles(pts).forEach(ca => {
        const [cx, cy] = cmToScreen(ca.pt[0], ca.pt[1]);
        x.save();
        x.strokeStyle = ca.deg === 90 ? 'rgba(56,189,248,0.45)' : '#FBBF24';
        x.lineWidth = 1.1;
        x.beginPath();
        x.arc(cx, cy, 15, ca.aStart, ca.aEnd);
        x.stroke();
        if (ca.deg !== 90) {
          const midA = (ca.aStart + ca.aEnd) / 2;
          x.fillStyle = '#FBBF24';
          x.font = '700 9.5px "JetBrains Mono", monospace';
          x.textAlign = 'center';
          x.fillText(`${ca.deg}°`, cx + Math.cos(midA) * 26, cy + Math.sin(midA) * 26);
        }
        x.restore();
      });
    }

    // Taşıyıcı Kolonlar
    if (STATE.layers.columns) {
      P.columns.forEach(c => {
        const isSel = STATE.sel?.kind === 'column' && STATE.sel.id === c.id;
        const [sx, sy] = cmToScreen(c.x + c.w / 2, c.y + c.d / 2);
        const sw = c.w * STATE.zoom, sd = c.d * STATE.zoom;
        x.save();
        x.translate(sx, sy);
        x.rotate(((c.rot || 0) * Math.PI) / 180);
        x.fillStyle = isSel ? 'rgba(242, 84, 45, 0.36)' : 'rgba(248, 113, 113, 0.18)';
        x.fillRect(-sw / 2, -sd / 2, sw, sd);
        x.strokeStyle = isSel ? '#FF8A4C' : '#F87171';
        x.lineWidth = isSel ? 2.2 : 1.6;
        x.strokeRect(-sw / 2, -sd / 2, sw, sd);
        x.beginPath(); x.moveTo(-sw / 2, -sd / 2); x.lineTo(sw / 2, sd / 2); x.moveTo(sw / 2, -sd / 2); x.lineTo(-sw / 2, sd / 2);
        x.strokeStyle = 'rgba(248, 113, 113, 0.45)'; x.lineWidth = 1; x.stroke();
        x.fillStyle = '#FCA5A5'; x.font = '700 9.5px "JetBrains Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(`${c.label}`, 0, 0);
        x.restore();
      });
    }

    // Doğramalar (Kapı: Tek / Çift / Sürgülü, Pencere: Çift / Fransız / Vasistas)
    if (STATE.layers.openings) {
      let dNo = 0, wNo = 0;
      P.openings.forEach(op => {
        const w = m.walls[op.wallIdx]; if (!w) return;
        const isSel = STATE.sel?.kind === 'opening' && STATE.sel.id === op.id;
        const off = clamp(op.offset, 0, Math.max(0, w.len - op.width));
        const p1 = [w.a[0] + w.ux * off, w.a[1] + w.uy * off];
        const p2 = [p1[0] + w.ux * op.width, p1[1] + w.uy * op.width];
        const q2 = [p2[0] + w.nx * P.wallT, p2[1] + w.ny * P.wallT];
        const q1 = [p1[0] + w.nx * P.wallT, p1[1] + w.ny * P.wallT];
        const [s1x, s1y] = cmToScreen(p1[0], p1[1]), [s2x, s2y] = cmToScreen(p2[0], p2[1]);
        const [sq2x, sq2y] = cmToScreen(q2[0], q2[1]), [sq1x, sq1y] = cmToScreen(q1[0], q1[1]);

        x.beginPath(); x.moveTo(s1x, s1y); x.lineTo(s2x, s2y); x.lineTo(sq2x, sq2y); x.lineTo(sq1x, sq1y); x.closePath();
        x.fillStyle = op.type === 'window' ? '#0C4A6E' : '#162032';
        x.fill();
        x.lineWidth = isSel ? 2.4 : 1.5;
        x.strokeStyle = isSel ? '#FF8A4C' : (op.type === 'window' ? '#38BDF8' : '#FBBF24');
        x.stroke();

        if (op.type === 'window') {
          wNo++;
          x.beginPath(); x.moveTo((s1x + sq1x) / 2, (s1y + sq1y) / 2); x.lineTo((s2x + sq2x) / 2, (s2y + sq2y) / 2);
          x.strokeStyle = '#7DD3FC'; x.lineWidth = 2; x.stroke();
          if (STATE.layers.dims) {
            x.fillStyle = '#7DD3FC'; x.font = '700 9.5px "JetBrains Mono", monospace'; x.textAlign = 'center';
            x.fillText(`P${wNo} (${op.width}/${op.height})`, (s1x + s2x) / 2 - w.nx * 14, (s1y + s2y) / 2 - w.ny * 14);
          }
        } else {
          dNo++;
          if (op.kind === 'sliding') {
            x.strokeStyle = '#FBBF24'; x.lineWidth = 2.2;
            x.beginPath(); x.moveTo(s1x, s1y); x.lineTo((s1x + s2x) / 2, (s1y + s2y) / 2); x.stroke();
          } else if (op.kind === 'double') {
            const half = op.width / 2;
            const nSign = (op.swing === 'out-left' || op.swing === 'out-right') ? 1 : -1;
            const [t1x, t1y] = cmToScreen(p1[0] + nSign * w.nx * half, p1[1] + nSign * w.ny * half);
            const [t2x, t2y] = cmToScreen(p2[0] + nSign * w.nx * half, p2[1] + nSign * w.ny * half);
            x.strokeStyle = '#FBBF24'; x.lineWidth = 2.2;
            x.beginPath(); x.moveTo(s1x, s1y); x.lineTo(t1x, t1y); x.moveTo(s2x, s2y); x.lineTo(t2x, t2y); x.stroke();
          } else {
            const rightHinge = op.swing === 'in-right' || op.swing === 'out-right';
            const nSign = (op.swing === 'out-left' || op.swing === 'out-right') ? 1 : -1;
            const hxCm = rightHinge ? p2[0] : p1[0], hyCm = rightHinge ? p2[1] : p1[1];
            const [hsx, hsy] = cmToScreen(hxCm, hyCm);
            const [tsx, tsy] = cmToScreen(hxCm + nSign * w.nx * op.width, hyCm + nSign * w.ny * op.width);
            const [osx, osy] = rightHinge ? [s1x, s1y] : [s2x, s2y];
            x.strokeStyle = isSel ? '#FF8A4C' : '#FBBF24'; x.lineWidth = 2.3;
            x.beginPath(); x.moveTo(hsx, hsy); x.lineTo(tsx, tsy); x.stroke();
            const rPx = op.width * STATE.zoom, a1 = Math.atan2(osy - hsy, osx - hsx), a2 = Math.atan2(tsy - hsy, tsx - hsx);
            let diff = a2 - a1; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
            x.save(); x.setLineDash([4, 4]); x.lineWidth = 1.1; x.strokeStyle = 'rgba(251,191,36,0.7)';
            x.beginPath(); x.arc(hsx, hsy, rPx, a1, a1 + diff, diff < 0); x.stroke(); x.restore();
          }
          if (STATE.layers.dims) {
            x.fillStyle = '#FDE68A'; x.font = '700 9.5px "JetBrains Mono", monospace'; x.textAlign = 'center';
            x.fillText(`K${dNo}`, (s1x + s2x) / 2, (s1y + s2y) / 2);
          }
        }
      });
    }

    // Elektrik & Tesisat (MEP) Sembolleri
    if (STATE.layers.mep) {
      (P.mep || []).forEach(mp => {
        const def = MEP_BY[mp.kind];
        const isSel = STATE.sel?.kind === 'mep' && STATE.sel.id === mp.id;
        const [sx, sy] = cmToScreen(mp.x, mp.y);
        x.beginPath();
        x.arc(sx, sy, isSel ? 12 : 9.5, 0, Math.PI * 2);
        x.fillStyle = '#0F172A';
        x.fill();
        x.lineWidth = isSel ? 2.4 : 1.7;
        x.strokeStyle = isSel ? '#FF8A4C' : def.col;
        x.stroke();
        x.fillStyle = def.col;
        x.font = '700 9px "JetBrains Mono", monospace';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText(def.code, sx, sy + 0.5);
      });
    }

    // Serbest Lazer Metre / Çapraz Kontrol Ölçüleri
    if (STATE.layers.dims) {
      (P.measures || []).forEach(ms => {
        const isSel = STATE.sel?.kind === 'measure' && STATE.sel.id === ms.id;
        const [ax, ay] = cmToScreen(ms.a[0], ms.a[1]), [bx, by] = cmToScreen(ms.b[0], ms.b[1]);
        const len = Math.round(Math.hypot(ms.b[0] - ms.a[0], ms.b[1] - ms.a[1]));
        x.save();
        x.setLineDash([5, 3]);
        x.strokeStyle = isSel ? '#FF8A4C' : '#38BDF8';
        x.lineWidth = isSel ? 2 : 1.4;
        x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke();
        x.restore();
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        x.fillStyle = '#0C4A6E';
        x.fillRect(mx - 26, my - 9, 52, 18);
        x.fillStyle = '#E0F2FE';
        x.font = '700 10px "JetBrains Mono", monospace';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText(`${len} cm`, mx, my);
      });
    }

    // Köşe Tutamaçları
    pts.forEach((p, idx) => {
      const [sx, sy] = cmToScreen(p[0], p[1]);
      const isSel = STATE.sel?.kind === 'vertex' && STATE.sel.idx === idx;
      x.beginPath(); x.arc(sx, sy, isSel ? 6.5 : 4.2, 0, Math.PI * 2);
      x.fillStyle = isSel ? '#F2542D' : '#2FD6B0'; x.fill();
      x.lineWidth = 1.4; x.strokeStyle = '#090D14'; x.stroke();
    });

    // Mahal Merkez Künyesi
    if (pts.length >= 3 && STATE.tool === 'select') {
      const [cx, cy] = cmToScreen(m.bounds.cx, m.bounds.cy);
      x.fillStyle = 'rgba(248,250,252,0.88)';
      x.font = '700 13px "Plus Jakarta Sans", sans-serif';
      x.textAlign = 'center';
      x.fillText(`${P.mahalCode} · ${P.title.toUpperCase()}`, cx, cy - 8);
      x.fillStyle = 'rgba(47,214,176,0.9)';
      x.font = '600 11px "JetBrains Mono", monospace';
      x.fillText(`NET ${m.netFloorM2} m² · H:${P.h} cm`, cx, cy + 9);
    }

    // Aktif Çizim Taslağı (Dış Duvar Poligonu / İç Bölme Duvarı / Lazer Metre)
    if (['draw', 'partition', 'tape'].includes(STATE.tool) && STATE.draftPts.length && STATE.snapHit) {
      const col = STATE.tool === 'tape' ? '#38BDF8' : STATE.tool === 'partition' ? '#FBBF24' : '#2FD6B0';
      x.strokeStyle = col;
      x.lineWidth = 2;
      x.beginPath();
      STATE.draftPts.forEach((p, i) => { const [sx, sy] = cmToScreen(p[0], p[1]); if (i === 0) x.moveTo(sx, sy); else x.lineTo(sx, sy); });
      const [csx, csy] = cmToScreen(STATE.snapHit.x, STATE.snapHit.y);
      x.lineTo(csx, csy);
      x.stroke();

      const last = STATE.draftPts[STATE.draftPts.length - 1];
      const segLen = Math.round(Math.hypot(STATE.snapHit.x - last[0], STATE.snapHit.y - last[1]));
      const ang = Math.round(Math.atan2(STATE.snapHit.y - last[1], STATE.snapHit.x - last[0]) * 180 / Math.PI);
      x.fillStyle = '#0F172A';
      x.fillRect(csx + 12, csy - 24, 108, 20);
      x.strokeStyle = col;
      x.strokeRect(csx + 12, csy - 24, 108, 20);
      x.fillStyle = '#fff';
      x.font = '700 11px "JetBrains Mono", monospace';
      x.textAlign = 'left';
      x.textBaseline = 'middle';
      x.fillText(`${segLen} cm ∠${ang}°`, csx + 18, csy - 14);
    }

    // OSNAP Yakalama Sembolü & Akıllı Hiza Kılavuz Çizgileri
    if (STATE.snapHit) {
      const sh = STATE.snapHit;
      const [sx, sy] = cmToScreen(sh.x, sh.y);
      if (sh.guideX !== null) {
        const [gx] = cmToScreen(sh.guideX, 0);
        x.save(); x.setLineDash([4, 4]); x.strokeStyle = 'rgba(56,189,248,0.45)'; x.beginPath(); x.moveTo(gx, 24); x.lineTo(gx, H); x.stroke(); x.restore();
      }
      if (sh.guideY !== null) {
        const [, gy] = cmToScreen(0, sh.guideY);
        x.save(); x.setLineDash([4, 4]); x.strokeStyle = 'rgba(56,189,248,0.45)'; x.beginPath(); x.moveTo(24, gy); x.lineTo(W, gy); x.stroke(); x.restore();
      }
      if (sh.kind === 'end') {
        x.strokeStyle = '#22C55E'; x.lineWidth = 2; x.strokeRect(sx - 5, sy - 5, 10, 10);
      } else if (sh.kind === 'mid') {
        x.strokeStyle = '#38BDF8'; x.lineWidth = 2;
        x.beginPath(); x.moveTo(sx, sy - 6); x.lineTo(sx + 6, sy + 5); x.lineTo(sx - 6, sy + 5); x.closePath(); x.stroke();
      }
    }

    drawNorthAndScale(x, W, H, P);
    // Mimari Cetveller (En üstte çizilir)
    drawRulers(x, W, H);
    x.restore();
  }

  // Kuzey oku (sağ alt) + grafik ölçek çubuğu (sol alt): her mimari planda bulunur
  function drawNorthAndScale(x, W, H, P) {
    const z = STATE.zoom;
    // ölçek: ekranda 70–150 px tutan yuvarlak bir uzunluk seç
    const steps = [10, 20, 25, 50, 100, 200, 250, 500, 1000];
    const len = steps.find(s => s * z >= 70) || steps[steps.length - 1], px = len * z;
    const sx = 38, sy = H - 22;
    x.save();
    x.fillStyle = 'rgba(7,10,16,.72)'; x.fillRect(sx - 8, sy - 22, px + 16, 32);
    for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#0B0F17' : '#E2E8F0'; x.fillRect(sx + (px / 4) * i, sy - 4, px / 4, 6); }
    x.strokeStyle = '#E2E8F0'; x.lineWidth = 1; x.strokeRect(sx, sy - 4, px, 6);
    x.fillStyle = '#CBD5E1'; x.font = '600 10px "JetBrains Mono", monospace'; x.textBaseline = 'alphabetic';
    x.textAlign = 'left'; x.fillText('0', sx - 2, sy - 8);
    x.textAlign = 'right'; x.fillText(len >= 100 ? `${len / 100} m` : `${len} cm`, sx + px + 2, sy - 8);
    // kuzey oku
    const cx = W - 44, cy = H - 48, r = 17, a = ((P.north || 0) * Math.PI) / 180;
    x.fillStyle = 'rgba(7,10,16,.72)'; x.beginPath(); x.arc(cx, cy, r + 9, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(203,213,225,.5)'; x.beginPath(); x.arc(cx, cy, r + 3, 0, Math.PI * 2); x.stroke();
    x.translate(cx, cy); x.rotate(a);
    x.beginPath(); x.moveTo(0, -r); x.lineTo(7, 7); x.lineTo(0, 3); x.closePath(); x.fillStyle = '#FF7A45'; x.fill();
    x.beginPath(); x.moveTo(0, -r); x.lineTo(-7, 7); x.lineTo(0, 3); x.closePath(); x.fillStyle = '#E2E8F0'; x.fill();
    x.restore();
    // "K" harfi okun ucunda, dönmeden okunaklı kalsın
    x.save(); x.fillStyle = '#FFB089'; x.font = '800 10.5px "JetBrains Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('K', cx + Math.sin(a) * (r + 15), cy - Math.cos(a) * (r + 15)); x.restore();
  }

  /* =========================================================
     Canlı 3B İzometrik / Aksonometrik Mimari Maket Görünümü (60 FPS)
     ========================================================= */
  function drawCanvas3DMaquette() {
    const cv = STATE.canvas3d, x = STATE.ctx3d, P = STATE.plan;
    if (!cv || !x || !P || STATE.viewMode !== 'split') return;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    x.save();
    x.scale(dpr, dpr);

    // Koyu Mühendislik Stüdyosu Arka Planı
    const bg = x.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0B111D');
    bg.addColorStop(1, '#121C2D');
    x.fillStyle = bg;
    x.fillRect(0, 0, W, H);

    const pts = ensureClockwise(P.points);
    const m = computeMetrics(P);
    const b = m.bounds;
    const maxDim = Math.max(b.w, b.d, P.h) || 500;
    const scale = (Math.min(W, H) * 0.62 / maxDim) * STATE.iso.zoom;
    const cyaw = Math.cos(STATE.iso.yaw), syaw = Math.sin(STATE.iso.yaw);
    const cpitch = Math.cos(STATE.iso.pitch), spitch = Math.sin(STATE.iso.pitch);
    const wi = STATE.getWallInfo ? STATE.getWallInfo() : { hex: '#E2E8F0' };
    const wallHex = wi.hex || '#E2E8F0';

    // 3B Nokta (cm: X sağa, Y derinlik, Z yükseklik yukarı) -> 2B Ekran + Derinlik
    const proj = (X, Y, Z) => {
      const rx = (X - b.cx) * cyaw - (Y - b.cy) * syaw;
      const ry = (X - b.cx) * syaw + (Y - b.cy) * cyaw;
      const sx = W / 2 + rx * scale;
      const sy = H * 0.58 + (ry * spitch - (Z - P.h * 0.35) * cpitch) * scale;
      return [sx, sy, ry];
    };

    // Zemin Poligonu
    x.beginPath();
    pts.forEach((p, i) => { const [sx, sy] = proj(p[0], p[1], 0); if (i === 0) x.moveTo(sx, sy); else x.lineTo(sx, sy); });
    x.closePath();
    x.fillStyle = STATE.iso.wire ? 'rgba(47,214,176,0.06)' : '#1E293B';
    x.fill();
    x.strokeStyle = '#2FD6B0';
    x.lineWidth = 1.5;
    x.stroke();

    // Zemin üzerinde 100 cm teknik ızgara çizgileri
    x.strokeStyle = 'rgba(148,163,184,0.12)';
    x.lineWidth = 0.8;
    for (let gx = Math.ceil(b.minX / 100) * 100; gx < b.maxX; gx += 100) {
      const [x1, y1] = proj(gx, b.minY, 0), [x2, y2] = proj(gx, b.maxY, 0);
      x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
    }
    for (let gy = Math.ceil(b.minY / 100) * 100; gy < b.maxY; gy += 100) {
      const [x1, y1] = proj(b.minX, gy, 0), [x2, y2] = proj(b.maxX, gy, 0);
      x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke();
    }

    // Ressam Algoritması (Painter's Algorithm) ile 3B Elemanları Derinliğe Göre Sırala
    const faces = [];
    const pushQuad = (p3d, fill, stroke, alpha = 1) => {
      const sc = p3d.map(q => proj(q[0], q[1], q[2]));
      const depth = sc.reduce((s, q) => s + q[2], 0) / sc.length;
      faces.push({ sc, depth, fill, stroke, alpha });
    };

    const pushBox3D = (cx, cy, w, d, z0, z1, rotDeg, fillTop, fillSide, stroke) => {
      const rad = ((rotDeg || 0) * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
      const hw = w / 2, hd = d / 2;
      const crn = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, ly]) => [cx + lx * cos - ly * sin, cy + lx * sin + ly * cos]);
      for (let i = 0; i < 4; i++) {
        const a = crn[i], b2 = crn[(i + 1) % 4];
        pushQuad([[a[0], a[1], z0], [b2[0], b2[1], z0], [b2[0], b2[1], z1], [a[0], a[1], z1]], fillSide, stroke);
      }
      pushQuad(crn.map(c2 => [c2[0], c2[1], z1]), fillTop, stroke);
    };

    // 1. 3B Tefriş Hacimleri
    if (STATE.layers.furniture) {
      (P.furniture || []).forEach(f => {
        pushBox3D(f.x, f.y, f.w, f.d, 0, f.h || 75, f.rot, 'rgba(167,139,250,0.48)', 'rgba(139,92,246,0.34)', '#C4B5FD');
      });
    }

    // 2. 3B Kolonlar
    if (STATE.layers.columns) {
      P.columns.forEach(c => {
        pushBox3D(c.x + c.w / 2, c.y + c.d / 2, c.w, c.d, 0, P.h, c.rot || 0, 'rgba(248,113,113,0.55)', 'rgba(220,38,38,0.38)', '#FCA5A5');
      });
    }

    // 3. 3B İç Bölme Duvarları
    if (STATE.layers.walls) {
      (P.partitions || []).forEach(pt => {
        const len = Math.hypot(pt.b[0] - pt.a[0], pt.b[1] - pt.a[1]);
        const angDeg = (Math.atan2(pt.b[1] - pt.a[1], pt.b[0] - pt.a[0]) * 180) / Math.PI;
        pushBox3D((pt.a[0] + pt.b[0]) / 2, (pt.a[1] + pt.b[1]) / 2, len, pt.t || 12, 0, pt.h || P.h, angDeg, wallHex, 'rgba(148,163,184,0.65)', '#CBD5E1');
      });
    }

    // 4. 3B Dış Duvarlar (Ön kameraya bakan duvarları ArchiCAD Kesit Modunda yarı saydam alçak göster ki içerisi net görünsün!)
    if (STATE.layers.walls) {
      m.walls.forEach(w => {
        // Duvar dış normali kameraya (+ry) bakıyorsa kesit (cutaway) uygula
        const nCam = w.nx * syaw + w.ny * cyaw;
        const isFrontCut = nCam > 0.28 && !STATE.iso.wire;
        const wallH = isFrontCut ? Math.min(45, P.h * 0.16) : P.h;
        const alpha = isFrontCut ? 0.42 : 0.92;
        const aOut = [w.a[0] + w.nx * P.wallT, w.a[1] + w.ny * P.wallT];
        const bOut = [w.b[0] + w.nx * P.wallT, w.b[1] + w.ny * P.wallT];

        pushQuad([[w.a[0], w.a[1], 0], [w.b[0], w.b[1], 0], [w.b[0], w.b[1], wallH], [w.a[0], w.a[1], wallH]], wallHex, '#64748B', alpha);
        pushQuad([[aOut[0], aOut[1], 0], [bOut[0], bOut[1], 0], [bOut[0], bOut[1], wallH], [aOut[0], aOut[1], wallH]], 'rgba(100,116,139,0.75)', '#475569', alpha);
        pushQuad([[w.a[0], w.a[1], wallH], [w.b[0], w.b[1], wallH], [bOut[0], bOut[1], wallH], [aOut[0], aOut[1], wallH]], '#F8FAFC', '#94A3B8', alpha);

        // Duvar üzerindeki kapı/pencereleri 3B yüzeyde çiz
        if (!isFrontCut && STATE.layers.openings) {
          P.openings.filter(o => o.wallIdx === w.idx).forEach(op => {
            const off = clamp(op.offset, 0, Math.max(0, w.len - op.width));
            const p1 = [w.a[0] + w.ux * off, w.a[1] + w.uy * off];
            const p2 = [p1[0] + w.ux * op.width, p1[1] + w.uy * op.width];
            const z0 = op.type === 'window' ? op.sill : 0;
            const z1 = Math.min(P.h - 5, z0 + op.height);
            pushQuad(
              [[p1[0] - w.nx * 1.5, p1[1] - w.ny * 1.5, z0], [p2[0] - w.nx * 1.5, p2[1] - w.ny * 1.5, z0], [p2[0] - w.nx * 1.5, p2[1] - w.ny * 1.5, z1], [p1[0] - w.nx * 1.5, p1[1] - w.ny * 1.5, z1]],
              op.type === 'window' ? 'rgba(56,189,248,0.45)' : 'rgba(251,191,36,0.42)',
              op.type === 'window' ? '#7DD3FC' : '#FBBF24',
              0.98
            );
          });
        }
      });
    }

    faces.sort((a, b2) => a.depth - b2.depth);
    faces.forEach(f => {
      x.save();
      x.globalAlpha = STATE.iso.wire ? 0.16 : f.alpha;
      x.beginPath();
      f.sc.forEach(([sx, sy], i) => (i ? x.lineTo(sx, sy) : x.moveTo(sx, sy)));
      x.closePath();
      x.fillStyle = f.fill;
      x.fill();
      x.globalAlpha = STATE.iso.wire ? 0.9 : Math.min(1, f.alpha + 0.15);
      x.strokeStyle = f.stroke;
      x.lineWidth = STATE.iso.wire ? 1.2 : 1;
      x.stroke();
      x.restore();
    });

    x.restore();
  }

  function drawAll() {
    drawCanvas2D();
    drawCanvas3DMaquette();
  }

  // Tuval Üzeri Hızlı Duvar Ölçü Kutusu
  function showDimEditor(box) {
    const pop = STATE.host?.querySelector('#cad-dim-float');
    if (!pop) return;
    pop.style.left = `${box.x}px`;
    pop.style.top = `${box.y}px`;
    pop.dataset.wallIdx = String(box.idx);
    const inp = pop.querySelector('input');
    inp.value = String(box.len);
    pop.hidden = false;
    setTimeout(() => { inp.focus(); inp.select(); }, 20);
  }
  function hideDimEditor() {
    const pop = STATE.host?.querySelector('#cad-dim-float');
    if (pop) pop.hidden = true;
  }
  function applyWallLength(wallIdx, newLenCm) {
    const P = STATE.plan; if (!P) return;
    const len = clamp(newLenCm, 30, 4000);
    const walls = getWalls(ensureClockwise(P.points));
    const w = walls[wallIdx];
    if (!w) return;
    pushHistory();
    P.shape = 'custom';
    const nextIdx = (w.idx + 1) % P.points.length;
    P.points[nextIdx] = [round1(w.a[0] + w.ux * len), round1(w.a[1] + w.uy * len)];
    hideDimEditor();
    notifyUpdate(true);
    global.toast?.(`Duvar #${w.idx + 1}: ${Math.round(len)} cm olarak ayarlandı`, 'check');
  }

  // Hit-Test (Tüm Katmanlar)
  function hitTest(cx, cy) {
    const P = STATE.plan; if (!P) return null;
    const tol = 13 / Math.max(0.35, STATE.zoom);

    for (let i = 0; i < P.points.length; i++) {
      if (Math.hypot(cx - P.points[i][0], cy - P.points[i][1]) <= tol) return { kind: 'vertex', idx: i };
    }
    if (STATE.layers.mep) {
      for (const mp of P.mep || []) {
        if (Math.hypot(cx - mp.x, cy - mp.y) <= Math.max(tol, 14)) return { kind: 'mep', id: mp.id };
      }
    }
    if (STATE.layers.columns) {
      for (const col of P.columns) {
        if (cx >= col.x - 4 && cx <= col.x + col.w + 4 && cy >= col.y - 4 && cy <= col.y + col.d + 4) return { kind: 'column', id: col.id };
      }
    }
    if (STATE.layers.furniture) {
      for (let i = (P.furniture || []).length - 1; i >= 0; i--) {
        const f = P.furniture[i];
        const rad = (-f.rot * Math.PI) / 180, dx = cx - f.x, dy = cy - f.y;
        const lx = dx * Math.cos(rad) - dy * Math.sin(rad), ly = dx * Math.sin(rad) + dy * Math.cos(rad);
        if (Math.abs(lx) <= f.w / 2 + 4 && Math.abs(ly) <= f.d / 2 + 4) return { kind: 'furniture', id: f.id };
      }
    }
    if (STATE.layers.openings) {
      const walls = getWalls(ensureClockwise(P.points));
      for (const op of P.openings) {
        const w = walls[op.wallIdx]; if (!w) continue;
        const p1x = w.a[0] + w.ux * op.offset, p1y = w.a[1] + w.uy * op.offset;
        const d = distToSegment(cx, cy, p1x, p1y, p1x + w.ux * op.width, p1y + w.uy * op.width);
        if (d.dist <= Math.max(tol, P.wallT + 7)) return { kind: 'opening', id: op.id };
      }
    }
    if (STATE.layers.walls) {
      for (const pt of P.partitions || []) {
        const d = distToSegment(cx, cy, pt.a[0], pt.a[1], pt.b[0], pt.b[1]);
        if (d.dist <= Math.max(tol, (pt.t || 12) + 5)) return { kind: 'partition', id: pt.id };
      }
      const walls = getWalls(ensureClockwise(P.points));
      for (const w of walls) {
        const d = distToSegment(cx, cy, w.a[0], w.a[1], w.b[0], w.b[1]);
        if (d.dist <= Math.max(tol, P.wallT + 6)) return { kind: 'wall', idx: w.idx, t: d.t };
      }
    }
    if (STATE.layers.dims) {
      for (const ms of P.measures || []) {
        const d = distToSegment(cx, cy, ms.a[0], ms.a[1], ms.b[0], ms.b[1]);
        if (d.dist <= tol) return { kind: 'measure', id: ms.id };
      }
    }
    return null;
  }

  // AutoCAD Tarzı Komut Satırı Çözümleyicisi
  function executeCommandInput(raw) {
    const cmd = String(raw || '').trim();
    if (!cmd || !STATE.plan) return;
    const P = STATE.plan;
    const up = cmd.toLocaleUpperCase('tr-TR');

    if (up === 'C' || up === 'KAPAT') {
      if (STATE.tool === 'draw' && STATE.draftPts.length >= 3) finishPolygonDraw();
      return;
    }
    if (up === 'SIĞDIR' || up === 'FIT') { fitView(); return; }
    if (up === 'KAPI') { setTool('door'); return; }
    if (up === 'PENCERE') { setTool('window'); return; }
    if (up === 'KOLON') { setTool('column'); return; }
    if (up === 'GERİ' || up === 'UNDO') { undo(); return; }

    // "520x380" hızlı oda ölçüsü
    const rectM = cmd.match(/^(\d{2,4})\s*[xX*]\s*(\d{2,4})$/);
    if (rectM) {
      pushHistory();
      P.shape = 'rect';
      P.w = clamp(rectM[1], 120, 2500);
      P.d = clamp(rectM[2], 120, 2500);
      applyParametricShape(false);
      fitView();
      global.toast?.(`Oda ölçüsü ${P.w}×${P.d} cm olarak güncellendi`, 'check');
      return;
    }

    // Çizim sırasında uzunluk ("450") veya kutupsal ("320<45") veya bağıl ("300,200") girişi
    if (['draw', 'partition', 'tape'].includes(STATE.tool) && STATE.draftPts.length) {
      const last = STATE.draftPts[STATE.draftPts.length - 1];
      let nx = null, ny = null;
      const polarM = cmd.match(/^(-?\d+(?:\.\d+)?)\s*<\s*(-?\d+(?:\.\d+)?)$/);
      const relM = cmd.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
      const lenM = cmd.match(/^(\d+(?:\.\d+)?)$/);

      if (polarM) {
        const L = Number(polarM[1]), rad = (Number(polarM[2]) * Math.PI) / 180;
        nx = round1(last[0] + Math.cos(rad) * L); ny = round1(last[1] + Math.sin(rad) * L);
      } else if (relM) {
        nx = round1(last[0] + Number(relM[1])); ny = round1(last[1] + Number(relM[2]));
      } else if (lenM) {
        const L = Number(lenM[1]);
        const target = STATE.snapHit ? [STATE.snapHit.x, STATE.snapHit.y] : STATE.cursorCm;
        let dx = target[0] - last[0], dy = target[1] - last[1];
        if (Math.hypot(dx, dy) < 1) { dx = 1; dy = 0; }
        const u = Math.hypot(dx, dy);
        nx = round1(last[0] + (dx / u) * L); ny = round1(last[1] + (dy / u) * L);
      }
      if (nx !== null && ny !== null) {
        commitDraftPoint(nx, ny);
        return;
      }
    }

    // Seçili duvar varsa doğrudan uzunluğunu değiştir
    if (STATE.sel?.kind === 'wall' && /^\d{2,4}$/.test(cmd)) {
      applyWallLength(STATE.sel.idx, Number(cmd));
      return;
    }
    global.toast?.('Komut ipucu: Çizimde uzunluk (450), açı (320<45) veya oda boyutu (540x380) yazıp Enter\'a basın');
  }

  function finishPolygonDraw() {
    const P = STATE.plan;
    if (!P || STATE.draftPts.length < 3) return;
    pushHistory();
    P.shape = 'custom';
    P.points = ensureClockwise(STATE.draftPts.slice());
    P.openings = [];
    STATE.draftPts = [];
    setTool('select');
    fitView();
    notifyUpdate(true);
    global.toast?.('Özel mimari poligon oda kapatıldı', 'check');
  }

  function commitDraftPoint(cx, cy) {
    const P = STATE.plan;
    if (!P) return;
    if (STATE.tool === 'draw') {
      if (STATE.draftPts.length >= 3) {
        const first = STATE.draftPts[0];
        if (Math.hypot(cx - first[0], cy - first[1]) <= Math.max(15, 16 / STATE.zoom)) {
          finishPolygonDraw();
          return;
        }
      }
      STATE.draftPts.push([cx, cy]);
      renderInspector();
      drawAll();
    } else if (STATE.tool === 'partition') {
      if (!STATE.draftPts.length) {
        STATE.draftPts.push([cx, cy]);
        drawAll();
      } else {
        const a = STATE.draftPts[0];
        if (Math.hypot(cx - a[0], cy - a[1]) >= 20) {
          pushHistory();
          const pt = { id: uid(), a, b: [cx, cy], t: 12, h: P.h, label: 'B' + ((P.partitions?.length || 0) + 1) };
          P.partitions.push(pt);
          STATE.draftPts = [];
          STATE.sel = { kind: 'partition', id: pt.id };
          setTool('select');
          notifyUpdate(true);
          global.toast?.(`${pt.label} iç bölme duvarı eklendi`, 'check');
        }
      }
    } else if (STATE.tool === 'tape') {
      if (!STATE.draftPts.length) {
        STATE.draftPts.push([cx, cy]);
        drawAll();
      } else {
        const a = STATE.draftPts[0];
        if (Math.hypot(cx - a[0], cy - a[1]) >= 10) {
          pushHistory();
          const ms = { id: uid(), a, b: [cx, cy] };
          P.measures.push(ms);
          STATE.draftPts = [];
          STATE.sel = { kind: 'measure', id: ms.id };
          setTool('select');
          notifyUpdate(true);
          global.toast?.(`Röleve kontrol ölçüsü (${Math.round(Math.hypot(cx - a[0], cy - a[1]))} cm) eklendi`, 'check');
        }
      }
    }
  }

  function applyParametricShape(recordHist = true) {
    const P = STATE.plan;
    if (!P || P.shape === 'custom') return;
    if (recordHist) pushHistory();
    P.points = buildPointsFromParams(P);
    const wc = P.points.length;
    const walls = getWalls(P.points);
    P.openings.forEach(o => {
      o.wallIdx = o.wallIdx % wc;
      const wall = walls[o.wallIdx];
      if (wall && o.offset + o.width > wall.len - 5) o.offset = Math.max(5, Math.round(wall.len - o.width - 5));
    });
    notifyUpdate(true);
  }

  function notifyUpdate(rebuildUI = true) {
    if (!STATE.plan) return;
    STATE.plan.points = ensureClockwise(STATE.plan.points);
    const b = polyBounds(STATE.plan.points);
    if (STATE.plan.shape === 'custom') {
      STATE.plan.w = Math.round(b.w);
      STATE.plan.d = Math.round(b.d);
    }
    syncPlanIntoProject();
    STATE.onChange?.(STATE.plan, STATE.project);
    renderMahalTabs();
    renderMetricsBar();
    updateStatusBar();
    if (rebuildUI) renderInspector();
    else renderIssueBadge(STATE.issues = planIssues(STATE.plan));
    drawAll();
  }

  function updateStatusBar() {
    const zEl = STATE.host?.querySelector('#cad-zoom-lbl');
    if (zEl) zEl.textContent = '%' + Math.round(STATE.zoom * 100);
    const cEl = STATE.host?.querySelector('#cad-coords');
    if (cEl && STATE.snapHit) {
      const snapNames = { end: 'UÇ NOKTA', mid: 'ORTA NOKTA', align: 'HİZA', grid: `${STATE.plan?.snap || 5}cm IZGARA` };
      cEl.innerHTML = `X: <b>${Math.round(STATE.snapHit.x)}</b> · Y: <b>${Math.round(STATE.snapHit.y)}</b> cm · [${snapNames[STATE.snapHit.kind]}]`;
    }
  }

  function renderMahalTabs() {
    const bar = STATE.host?.querySelector('#cad-mahals');
    const sumEl = STATE.host?.querySelector('#cad-proj-sum');
    if (!bar) return;
    let totalM2 = 0;
    bar.innerHTML = STATE.project.rooms.map(r => {
      const m = computeMetrics(r);
      totalM2 += m.netFloorM2;
      const on = r.id === STATE.plan?.id;
      return `<button type="button" class="cad-mtab ${on ? 'active' : ''}" data-cad="switchMahal" data-arg="${esc(r.id)}">
        <span>${esc(r.mahalCode)} · ${esc(r.title)}</span><small>${m.netFloorM2} m²</small>
        ${STATE.project.rooms.length > 1 ? `<span class="cad-x" data-cad="delMahal" data-arg="${esc(r.id)}" title="Mahali Sil">×</span>` : ''}
      </button>`;
    }).join('') + `<button type="button" class="cad-madd" data-cad="addMahal">+ Yeni Mahal</button>`;
    if (sumEl) sumEl.textContent = `Toplam Proje: ${round1(totalM2)} m² (${STATE.project.rooms.length} Mahal)`;
  }

  function renderMetricsBar() {
    const el = STATE.host?.querySelector('#cad-metrics');
    if (!el || !STATE.plan) return;
    const m = computeMetrics(STATE.plan);
    el.innerHTML = `
      <div><span>Net Zemin Alanı</span><b>${m.netFloorM2} m²</b></div>
      <div><span>Brüt İnşaat Alanı</span><b>${m.grossFloorM2} m²</b></div>
      <div><span>Net Boya Duvar</span><b>${m.netWallM2} m²</b></div>
      <div><span>Süpürgelik</span><b>${m.skirtM} mt</b></div>
      <div><span>Doğrama (K / P)</span><b>${m.doorCount}K · ${m.winCount}P</b></div>
      <div><span>Tefriş &amp; MEP</span><b>${m.furnCount}T · ${m.mepCount}E</b></div>`;
  }

  /* =========================================================
     Otomatik Plan Kontrolü: mimar olmayan kullanıcı için hataları ve önerileri yakalar
     ========================================================= */
  function pointInPoly(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-9) + xi) inside = !inside;
    }
    return inside;
  }
  // döndürülmüş dikdörtgenin 4 köşesi (cx, cy merkez)
  function boxCorners(cx, cy, w, d, rotDeg) {
    const r = (rotDeg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([lx, ly]) => [cx + lx * c - ly * s, cy + lx * s + ly * c]);
  }
  // iki dışbükey çokgen çakışıyor mu (ayırıcı eksen testi); tol: bu kadar cm'lik değme sayılmaz
  function polysOverlap(A, B, tol = 1) {
    for (const P of [A, B]) {
      for (let i = 0; i < P.length; i++) {
        const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length];
        const nx = y1 - y2, ny = x2 - x1, l = Math.hypot(nx, ny) || 1;
        const proj = Q => Q.map(([qx, qy]) => (qx * nx + qy * ny) / l);
        const a = proj(A), b = proj(B);
        if (Math.max(...a) - tol <= Math.min(...b) || Math.max(...b) - tol <= Math.min(...a)) return false;
      }
    }
    return true;
  }
  function planIssues(P) {
    const out = [], add = (lvl, msg, hint, sel) => out.push({ lvl, msg, hint, sel: sel || null });
    const pts = ensureClockwise(P.points), walls = getWalls(pts), m = computeMetrics(P);
    const wet = P.room === 'Banyo', balcony = P.room === 'Balkon';
    const floorM2 = Math.abs(polySignedArea(pts)) / 10000;

    // Tavan yüksekliği
    if (!balcony) {
      if (P.h < 240) add('err', `Tavan yüksekliği ${Math.round(P.h)} cm: çok basık.`, 'Yaşam alanlarında en az 260 cm hedefleyin; banyo/koridorda asma tavanla 240 cm\'e kadar inilebilir.', null);
      else if (P.h < 260 && !wet) add('warn', `Tavan yüksekliği ${Math.round(P.h)} cm: biraz düşük.`, 'Oturma ve yatak odalarında 260 cm ve üzeri ferah hissettirir.', null);
    }
    // Duvarlar
    walls.forEach(w => { if (w.len < 30) add('warn', `Duvar #${w.idx + 1} sadece ${Math.round(w.len)} cm.`, 'Çok kısa duvar parçaları çizim hatası olabilir; köşe noktasını sürükleyip birleştirin.', { kind: 'wall', idx: w.idx }); });

    // Kapı / pencere numaraları poz cetveliyle aynı
    let dNo = 0, wNo = 0;
    const ops = P.openings.map(op => ({ op, code: op.type === 'door' ? `K${++dNo}` : `P${++wNo}`, w: walls[op.wallIdx] }));
    const doors = ops.filter(o => o.op.type === 'door'), wins = ops.filter(o => o.op.type === 'window');
    if (!doors.length) add('warn', 'Bu mahalde hiç kapı yok.', 'Odaya nereden girileceğini belirtmek için bir duvarı seçip "+ Kapı Ekle"ye basın.', null);
    if (!wins.length && !balcony) add(wet ? 'info' : 'warn', 'Pencere yok: doğal ışık ve havalandırma alamaz.', wet ? 'Penceresiz banyoda mutlaka aspiratör (havalandırma) planlayın.' : 'Bir duvarı seçip "+ Pencere Ekle" ile pencere koyun.', null);
    const glassM2 = wins.reduce((s, o) => s + (o.op.width * o.op.height) / 10000, 0);
    if (wins.length && !wet && floorM2 > 0 && glassM2 / floorM2 < 0.1) add('warn', `Pencere alanı zeminin %${Math.round((glassM2 / floorM2) * 100)}'i: oda karanlık kalabilir.`, 'Ferah ve aydınlık bir oda için pencere alanı zeminin en az %10–12\'si kadar olmalı. Pencereyi genişletin veya ikinci pencere ekleyin.', wins[0] ? { kind: 'opening', id: wins[0].op.id } : null);

    ops.forEach(({ op, code, w }) => {
      const sel = { kind: 'opening', id: op.id }, name = `${code} ${op.type === 'door' ? 'kapısı' : 'penceresi'}`;
      if (!w) return;
      if (op.offset + op.width > w.len + 0.5) add('err', `${name} duvarın dışına taşıyor.`, `Duvar ${Math.round(w.len)} cm; genişliği veya köşe mesafesini küçültün.`, sel);
      else if (op.offset < 10 || w.len - (op.offset + op.width) < 10) add('warn', `${name} köşeye çok yakın.`, 'Kasa ve pervaz için köşeden en az 10 cm boşluk bırakın.', sel);
      if (op.type === 'door') {
        const min = wet ? 70 : 80;
        if (op.width < min) add(op.width < 65 ? 'err' : 'warn', `${name} ${Math.round(op.width)} cm: dar.`, `Rahat geçiş için ${wet ? 'banyoda en az 70' : 'iç kapılarda en az 80–90'} cm önerilir.`, sel);
        if (op.height < 200) add('warn', `${name} yüksekliği ${Math.round(op.height)} cm: alçak.`, 'Standart kapı yüksekliği 205–210 cm\'dir.', sel);
      } else {
        if (op.sill + op.height > P.h - 5) add('err', `${name} tavana taşıyor.`, `Parapet (${Math.round(op.sill)}) + yükseklik (${Math.round(op.height)}) tavandan (${Math.round(P.h)}) büyük olamaz.`, sel);
        if (op.sill < 70 && op.kind !== 'french' && !wet) add('info', `${name} parapeti ${Math.round(op.sill)} cm: alçak.`, 'Üst katlarda düşme riskine karşı korkuluk veya emniyet camı düşünün (80–90 cm güvenli kabul edilir).', sel);
      }
    });
    // Aynı duvarda üst üste binen doğramalar
    for (let i = 0; i < ops.length; i++) for (let j = i + 1; j < ops.length; j++) {
      const a = ops[i].op, b = ops[j].op;
      if (a.wallIdx === b.wallIdx && a.offset < b.offset + b.width && b.offset < a.offset + a.width) add('err', `${ops[i].code} ile ${ops[j].code} aynı duvarda üst üste biniyor.`, 'Birinin köşe mesafesini değiştirerek ayırın.', { kind: 'opening', id: b.id });
    }

    // Tefriş
    const furn = (P.furniture || []).map(f => ({ f, poly: boxCorners(f.x, f.y, f.w, f.d, f.rot || 0) }));
    const cols = (P.columns || []).map(c => ({ c, poly: boxCorners(c.x + c.w / 2, c.y + c.d / 2, c.w, c.d, c.rot || 0) }));
    furn.forEach(({ f, poly }) => {
      const sel = { kind: 'furniture', id: f.id };
      // köşeyi 2 cm içeri çekerek duvara tam yaslanmayı hata saymayalım
      const outside = poly.some(([px, py]) => { const dx = f.x - px, dy = f.y - py, l = Math.hypot(dx, dy) || 1; return !pointInPoly(px + (dx / l) * 2, py + (dy / l) * 2, pts); });
      if (outside) add('err', `${f.label} duvarın içine / dışına taşıyor.`, 'Eşyayı sürükleyerek odanın içine alın.', sel);
    });
    for (let i = 0; i < furn.length; i++) for (let j = i + 1; j < furn.length; j++) {
      if (polysOverlap(furn[i].poly, furn[j].poly, 2)) add('warn', `${furn[i].f.label} ile ${furn[j].f.label} üst üste.`, 'İki eşya aynı yerde duruyor; birini kaydırın.', { kind: 'furniture', id: furn[j].f.id });
    }
    furn.forEach(({ f, poly }) => cols.forEach(({ c, poly: cp }) => { if (polysOverlap(poly, cp, 1)) add('err', `${f.label}, ${c.label} kolonunun üstünde.`, 'Taşıyıcı kolon kaldırılamaz; eşyayı kolondan uzaklaştırın.', { kind: 'furniture', id: f.id }); }));

    // Kapı açılma alanı ve pencere önü
    ops.forEach(({ op, code, w }) => {
      if (!w) return;
      const off = clamp(op.offset, 0, Math.max(0, w.len - op.width));
      const p1 = [w.a[0] + w.ux * off, w.a[1] + w.uy * off], p2 = [p1[0] + w.ux * op.width, p1[1] + w.uy * op.width];
      const inX = -w.nx, inY = -w.ny; // oda içine doğru
      if (op.type === 'door') {
        if (op.kind === 'sliding' || /^out/.test(op.swing)) return;
        const depth = op.kind === 'double' ? op.width / 2 : op.width;
        const zone = [p1, p2, [p2[0] + inX * depth, p2[1] + inY * depth], [p1[0] + inX * depth, p1[1] + inY * depth]];
        furn.forEach(({ f, poly }) => { if (polysOverlap(zone, poly, 2)) add('warn', `${f.label}, ${code} kapısının açılmasını engelliyor.`, 'Kapı kanadı tam açılamaz. Eşyayı kaydırın ya da kapının açılış yönünü değiştirin.', { kind: 'furniture', id: f.id }); });
      } else {
        const zone = [p1, p2, [p2[0] + inX * 35, p2[1] + inY * 35], [p1[0] + inX * 35, p1[1] + inY * 35]];
        furn.forEach(({ f, poly }) => { if ((f.h || 0) > op.sill + 10 && polysOverlap(zone, poly, 2)) add('info', `${f.label}, ${code} penceresinin önünü kapatıyor.`, 'Uzun eşyalar ışığı keser ve pencere açılmaz; alçak bir eşya veya başka bir yer düşünün.', { kind: 'furniture', id: f.id }); });
      }
    });

    // Elektrik tesisatı önerileri (yalnızca hiç MEP yoksa bilgi olarak)
    if (!(P.mep || []).length && !balcony) add('info', 'Elektrik tesisatı işaretlenmemiş.', '"Tefriş & MEP" sekmesinden priz, anahtar ve tavan ışığı ekleyin; usta keşfi çok kolaylaşır.', null);
    else if (!wet && !balcony && (P.mep || []).filter(x => x.kind === 'priz').length < Math.max(2, Math.round(floorM2 / 6))) add('info', 'Priz sayısı az olabilir.', `${floorM2.toFixed(1)} m² için yaklaşık ${Math.max(2, Math.round(floorM2 / 6))} priz önerilir (her duvara en az bir tane).`, null);
    return out;
  }
  function renderIssueBadge(list) {
    const b = STATE.host?.querySelector('#cad-chk-badge'); if (!b) return;
    const err = list.filter(i => i.lvl === 'err').length, warn = list.filter(i => i.lvl === 'warn').length;
    b.className = 'cad-badge' + (err ? ' err' : !warn ? ' ok' : '');
    b.textContent = err + warn ? String(err + warn) : '✓';
  }

  function renderInspector() {
    const box = STATE.host?.querySelector('#cad-ibody');
    if (!box || !STATE.plan) return;
    const P = STATE.plan;
    const m = computeMetrics(P);

    STATE.host.querySelectorAll('[data-itab]').forEach(b => b.classList.toggle('active', b.dataset.itab === STATE.inspectorTab));
    const issues = planIssues(P); STATE.issues = issues; renderIssueBadge(issues);

    // SEKME 4: Otomatik Plan Kontrolü + Nasıl kullanılır
    if (STATE.inspectorTab === 'check') {
      const order = { err: 0, warn: 1, info: 2 }, sorted = issues.map((it, i) => ({ ...it, i })).sort((a, b) => order[a.lvl] - order[b.lvl]);
      const errN = issues.filter(i => i.lvl === 'err').length, warnN = issues.filter(i => i.lvl === 'warn').length;
      box.innerHTML = `
        <div class="cad-block">
          <div class="cad-sec-h"><span>Otomatik Plan Kontrolü</span><span>${errN} hata · ${warnN} uyarı</span></div>
          ${sorted.length ? sorted.map(it => `<button type="button" class="cad-issue ${it.lvl}" data-cad="issue" data-arg="${it.i}"><i>${it.lvl === 'err' ? '!' : it.lvl === 'warn' ? '!' : 'i'}</i><span>${esc(it.msg)}<small>${esc(it.hint)}</small></span></button>`).join('')
            : '<div class="cad-ok"><b>Her şey yolunda.</b><br>Ölçüler, kapı-pencere yerleşimi ve eşya düzeninde bir sorun görünmüyor.</div>'}
          <p style="font-size:11px;color:#64748B;margin-top:6px;line-height:1.45">Bir maddeye tıklayınca ilgili duvar / kapı / eşya seçilir, düzeltmek için ölçüleri açılır. Kontroller genel iyi uygulama önerileridir; resmi ruhsat projesi yerine geçmez.</p>
        </div>
        <div class="cad-block">
          <div class="cad-sec-h"><span>Nasıl Kullanılır</span></div>
          <div class="cad-keys">
            <kbd>Tıkla</kbd><span>Duvar, kapı, pencere veya eşyayı seç</span>
            <kbd>Sürükle</kbd><span>Seçili köşeyi / eşyayı taşı · boş yerde ekranı kaydır</span>
            <kbd>Tekerlek</kbd><span>Yakınlaş / uzaklaş</span>
            <kbd>Çift tık</kbd><span>Duvar uzunluğunu santim olarak yaz</span>
            <kbd>V</kbd><span>Seç aracı</span>
            <kbd>L</kbd><span>Dış duvar çiz (Esc bitirir)</span>
            <kbd>B</kbd><span>İç bölme duvarı</span>
            <kbd>D / W</kbd><span>Kapı / pencere yerleştir</span>
            <kbd>K</kbd><span>Kolon</span>
            <kbd>M</kbd><span>Lazer metre ile ölç</span>
            <kbd>R</kbd><span>Seçili eşyayı 90° döndür (Shift+R: 15°)</span>
            <kbd>Ctrl+D</kbd><span>Seçili eşyayı çoğalt</span>
            <kbd>Delete</kbd><span>Seçileni sil</span>
            <kbd>Ctrl+Z / Y</kbd><span>Geri al / ileri al</span>
            <kbd>F</kbd><span>Planı ekrana sığdır</span>
          </div>
        </div>`;
      return;
    }

    // SEKME 2: 2B Mimari Tefriş & MEP Elektrik/Tesisat Kütüphanesi
    if (STATE.inspectorTab === 'lib') {
      box.innerHTML = `
        <div class="cad-block">
          <div class="cad-sec-h"><span>2B Mimari Tefriş Blokları (Neufert)</span><span>Tıkla Ekle</span></div>
          <div class="cad-lib-grid">
            ${FURN_LIB.map(f => `<button type="button" class="cad-lib-btn" data-cad="addFurn" data-arg="${f.kind}"><b>+ ${esc(f.label)}</b><small>${f.w}×${f.d} cm · ${esc(f.group)}</small></button>`).join('')}
          </div>
        </div>
        <div class="cad-block">
          <div class="cad-sec-h"><span>Elektrik &amp; Mekanik Tesisat (MEP)</span><span>Usta Planı</span></div>
          <div class="cad-lib-grid">
            ${MEP_LIB.map(mp => `<button type="button" class="cad-lib-btn" data-cad="addMep" data-arg="${mp.kind}"><b>[${esc(mp.code)}] ${esc(mp.label)}</b><small>Kot h: ${mp.elev} cm</small></button>`).join('')}
          </div>
        </div>`;
      return;
    }

    // SEKME 3: Katmanlar (Layers), Doğrama Poz Cetveli & CAD Çıktıları
    if (STATE.inspectorTab === 'layers') {
      let dNo = 0, wNo = 0;
      const pozRows = P.openings.map(op => {
        const code = op.type === 'door' ? `K${++dNo}` : `P${++wNo}`;
        return `<tr><td><b>${code}</b></td><td>${op.type === 'door' ? 'Kapı' : 'Pencere'}</td><td>${op.width}/${op.height}</td><td>${op.type === 'window' ? 'p:' + op.sill : op.kind}</td></tr>`;
      }).join('');
      box.innerHTML = `
        <div class="cad-block">
          <div class="cad-sec-h"><span>CAD Katman Yöneticisi (Layers)</span></div>
          ${LAYERS.map(l => `<div class="cad-layer-row"><span><i style="background:${l.col}"></i>${esc(l.label)}</span><label class="cad-chk"><input type="checkbox" data-layer="${l.id}" ${STATE.layers[l.id] ? 'checked' : ''}/>Görünür</label></div>`).join('')}
        </div>
        <div class="cad-block">
          <div class="cad-sec-h"><span>Doğrama Poz Cetveli</span><span>cm</span></div>
          <table class="cad-poz-tbl">
            <thead><tr><th>POZ</th><th>TÜR</th><th>EN/BOY</th><th>DETAY</th></tr></thead>
            <tbody>${pozRows || '<tr><td colspan="4" style="color:#64748B">Henüz kapı/pencere yok</td></tr>'}</tbody>
          </table>
        </div>
        <div class="cad-block">
          <div class="cad-sec-h"><span>Mühendislik &amp; KOSGEB Pafta Çıktısı</span></div>
          <div style="display:grid;gap:7px">
            <button type="button" class="btn btn-brand btn-sm btn-block" data-cad="printPdf">A3 / A4 Antetli PDF Pafta Yazdır</button>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px">
              <button type="button" class="btn btn-dark btn-sm" data-cad="dxf">AutoCAD (.DXF)</button>
              <button type="button" class="btn btn-dark btn-sm" data-cad="svg">Vektör Pafta (.SVG)</button>
            </div>
          </div>
        </div>`;
      return;
    }

    // SEKME 1: Seçili Nesne Denetçisi & Parametrik Röleve Ölçüleri
    let selHtml = '';
    if (['draw', 'partition', 'tape'].includes(STATE.tool)) {
      const titles = { draw: 'Serbest Poligon Duvar Çizimi', partition: 'İç Bölme Duvarı Çizimi', tape: 'Lazer Metre Kontrol Ölçüsü' };
      selHtml = `<div class="cad-sel-card">
        <div class="cad-sec-h"><span>${titles[STATE.tool]}</span><button type="button" class="cad-mini danger" data-cad="cancelDraw">İptal (Esc)</button></div>
        <p style="font-size:12px;color:#CBD5E1;line-height:1.45">Tuvale tıklayın veya aşağıdaki <b>KOMUT</b> satırına doğrudan santimetre uzunluk (ör. <code>420</code> veya <code>300&lt;45</code>) yazıp Enter'a basın.</p>
        ${STATE.tool === 'draw' && STATE.draftPts.length >= 3 ? `<button type="button" class="btn btn-brand btn-sm btn-block" style="margin-top:9px" data-cad="finishDraw">Poligonu Kapat (${STATE.draftPts.length} Köşe)</button>` : ''}
      </div>`;
    } else if (STATE.sel?.kind === 'wall') {
      const w = m.walls[STATE.sel.idx];
      if (w) {
        selHtml = `<div class="cad-sel-card">
          <div class="cad-sec-h"><span>Dış Duvar #${w.idx + 1}</span><button type="button" class="cad-mini" data-cad="desel">Kapat</button></div>
          <label class="field"><span>Kesin Duvar Uzunluğu (cm)</span>
            <div style="display:flex;gap:6px"><input type="number" id="cad-wall-len" min="30" max="4000" value="${Math.round(w.len)}"/><button type="button" class="btn btn-brand btn-sm" data-cad="setWallLen">Uygula</button></div>
          </label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:9px">
            <button type="button" class="cad-tbtn" data-cad="addOpOnWall" data-arg="door">+ Kapı Ekle</button>
            <button type="button" class="cad-tbtn" data-cad="addOpOnWall" data-arg="window">+ Pencere Ekle</button>
          </div>
        </div>`;
      }
    } else if (STATE.sel?.kind === 'partition') {
      const pt = (P.partitions || []).find(p => p.id === STATE.sel.id);
      if (pt) {
        const curLen = Math.round(Math.hypot(pt.b[0] - pt.a[0], pt.b[1] - pt.a[1]));
        selHtml = `<div class="cad-sel-card">
          <div class="cad-sec-h"><span>İç Bölme Duvarı (${esc(pt.label)})</span><button type="button" class="cad-mini danger" data-cad="delSel">Sil</button></div>
          <div class="calc-grid">
            <label class="field"><span>Uzunluk (cm)</span><input type="number" min="20" max="3000" data-part="len" value="${curLen}"/></label>
            <label class="field"><span>Kalınlık (cm)</span><input type="number" min="8" max="40" data-part="t" value="${pt.t}"/></label>
            <label class="field wide"><span>Duvar Yüksekliği (cm · Yarım/Tam Duvar)</span><input type="number" min="60" max="500" data-part="h" value="${pt.h}"/></label>
          </div>
        </div>`;
      }
    } else if (STATE.sel?.kind === 'opening') {
      const op = P.openings.find(x => x.id === STATE.sel.id);
      if (op) {
        const w = m.walls[op.wallIdx];
        selHtml = `<div class="cad-sel-card">
          <div class="cad-sec-h"><span>${op.type === 'door' ? 'Kapı Doğraması' : 'Pencere Doğraması'}</span><button type="button" class="cad-mini danger" data-cad="delSel">Sil</button></div>
          <div class="calc-grid">
            <label class="field"><span>Tip</span><select data-op="kind">
              ${op.type === 'door'
                ? `<option value="single" ${op.kind === 'single' ? 'selected' : ''}>Tek Kanat</option><option value="double" ${op.kind === 'double' ? 'selected' : ''}>Çift Kanat</option><option value="sliding" ${op.kind === 'sliding' ? 'selected' : ''}>Sürgülü</option>`
                : `<option value="double" ${op.kind === 'double' ? 'selected' : ''}>Çift Açılım</option><option value="french" ${op.kind === 'french' ? 'selected' : ''}>Fransız Cam</option><option value="vent" ${op.kind === 'vent' ? 'selected' : ''}>Vasistas</option>`}
            </select></label>
            <label class="field"><span>Köşe Mesafesi (cm)</span><input type="number" min="0" max="${w ? Math.round(w.len) : 2000}" data-op="offset" value="${Math.round(op.offset)}"/></label>
            <label class="field"><span>Genişlik (cm)</span><input type="number" min="40" max="500" data-op="width" value="${Math.round(op.width)}"/></label>
            <label class="field"><span>Yükseklik (cm)</span><input type="number" min="40" max="340" data-op="height" value="${Math.round(op.height)}"/></label>
            ${op.type === 'window'
              ? `<label class="field wide"><span>Parapet / Denizlik Yüksekliği (cm)</span><input type="number" min="0" max="220" data-op="sill" value="${Math.round(op.sill)}"/></label>`
              : `<label class="field wide"><span>Kanat Açılış Yönü</span><select data-op="swing">
                  <option value="in-left" ${op.swing === 'in-left' ? 'selected' : ''}>İçe · Sol Menteşe</option>
                  <option value="in-right" ${op.swing === 'in-right' ? 'selected' : ''}>İçe · Sağ Menteşe</option>
                  <option value="out-left" ${op.swing === 'out-left' ? 'selected' : ''}>Dışa · Sol Menteşe</option>
                  <option value="out-right" ${op.swing === 'out-right' ? 'selected' : ''}>Dışa · Sağ Menteşe</option>
                </select></label>`}
          </div>
        </div>`;
      }
    } else if (STATE.sel?.kind === 'column') {
      const col = P.columns.find(x => x.id === STATE.sel.id);
      if (col) {
        selHtml = `<div class="cad-sel-card">
          <div class="cad-sec-h"><span>Betonarme Kolon (${esc(col.label)})</span><button type="button" class="cad-mini danger" data-cad="delSel">Sil</button></div>
          <div class="calc-grid">
            <label class="field"><span>Poz Adı</span><input type="text" maxlength="6" data-col="label" value="${esc(col.label)}"/></label>
            <label class="field"><span>Açı (°)</span><input type="number" step="15" data-col="rot" value="${Math.round(col.rot || 0)}"/></label>
            <label class="field"><span>En (cm)</span><input type="number" min="15" max="300" data-col="w" value="${Math.round(col.w)}"/></label>
            <label class="field"><span>Boy (cm)</span><input type="number" min="15" max="300" data-col="d" value="${Math.round(col.d)}"/></label>
          </div>
        </div>`;
      }
    } else if (STATE.sel?.kind === 'furniture') {
      const f = (P.furniture || []).find(x => x.id === STATE.sel.id);
      if (f) {
        selHtml = `<div class="cad-sel-card">
          <div class="cad-sec-h"><span>Tefriş: ${esc(f.label)}</span><button type="button" class="cad-mini danger" data-cad="delSel">Sil</button></div>
          <div class="calc-grid">
            <label class="field"><span>Genişlik (cm)</span><input type="number" min="25" max="600" data-furn="w" value="${Math.round(f.w)}"/></label>
            <label class="field"><span>Derinlik (cm)</span><input type="number" min="25" max="600" data-furn="d" value="${Math.round(f.d)}"/></label>
            <label class="field"><span>Yön Açısı (° · istediğin değer)</span><input type="number" step="1" data-furn="rot" value="${Math.round(f.rot)}"/></label>
            <div style="display:flex;align-items:end"><button type="button" class="cad-tbtn" style="width:100%;justify-content:center" data-cad="rotSel">90° Döndür (R)</button></div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:6px;margin-top:8px">
            <button type="button" class="cad-tbtn" style="justify-content:center" data-cad="rotSel" data-arg="-15">−15°</button>
            <button type="button" class="cad-tbtn" style="justify-content:center" data-cad="rotSel" data-arg="15">+15°</button>
            <button type="button" class="cad-tbtn teal" style="justify-content:center" data-cad="dupSel">Çoğalt (Ctrl+D)</button>
          </div>
        </div>`;
      }
    } else if (STATE.sel?.kind === 'mep') {
      const mp = (P.mep || []).find(x => x.id === STATE.sel.id);
      if (mp) {
        selHtml = `<div class="cad-sel-card">
          <div class="cad-sec-h"><span>${esc(MEP_BY[mp.kind].label)}</span><button type="button" class="cad-mini danger" data-cad="delSel">Sil</button></div>
          <label class="field"><span>Yerden Kot Yüksekliği h (cm)</span><input type="number" min="0" max="400" data-mep="elev" value="${mp.elev}"/></label>
        </div>`;
      }
    } else if (STATE.sel?.kind === 'measure') {
      selHtml = `<div class="cad-sel-card"><div class="cad-sec-h"><span>Lazer Metre Ölçüsü</span><button type="button" class="cad-mini danger" data-cad="delSel">Ölçüyü Sil</button></div></div>`;
    }

    box.innerHTML = `
      ${selHtml}
      <div class="cad-block">
        <div class="cad-sec-h"><span>Mahal Kimliği &amp; Geometrisi</span><span>cm</span></div>
        <div class="calc-grid" style="margin-bottom:10px">
          <label class="field"><span>Mahal Adı</span><input type="text" data-meta="title" value="${esc(P.title)}"/></label>
          <label class="field"><span>Oda Sınıfı</span><select data-meta="room">${Object.keys(ROOM_TEMPLATES).map(r => `<option ${P.room === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
        </div>
        <div class="cad-shapes">
          ${[['rect', 'Dikdörtgen'], ['lshape', 'L-Tipi Mahal'], ['niche', 'Nişli Mahal'], ['custom', 'Serbest Poligon']].map(([k, l]) => `<button type="button" class="${P.shape === k ? 'active' : ''}" data-cad="shape" data-arg="${k}">${l}</button>`).join('')}
        </div>
      </div>

      <div class="cad-block">
        <div class="cad-sec-h"><span>Parametrik Röleve Ölçüleri</span></div>
        <div class="calc-grid">
          <label class="field"><span>En A (cm)</span><input type="number" min="120" max="2500" data-p="w" value="${Math.round(P.w)}" ${P.shape === 'custom' ? 'disabled' : ''}/></label>
          <label class="field"><span>Boy B (cm)</span><input type="number" min="120" max="2500" data-p="d" value="${Math.round(P.d)}" ${P.shape === 'custom' ? 'disabled' : ''}/></label>
          <label class="field"><span>Tavan H (cm)</span><input type="number" min="200" max="500" data-p="h" value="${Math.round(P.h)}"/></label>
          <label class="field"><span>Duvar d (cm)</span><input type="number" min="10" max="60" data-p="wallT" value="${Math.round(P.wallT)}"/></label>
          <label class="field wide"><span>Kuzey Yönü (° · planda kuzey oku, güneş/ışık için)</span><input type="number" min="0" max="359" step="5" data-north="1" value="${Math.round(P.north || 0)}"/></label>
          ${P.shape === 'lshape' || P.shape === 'niche' ? `
            <label class="field"><span>${P.shape === 'lshape' ? 'Kesit Eni C' : 'Niş Eni'} (cm)</span><input type="number" min="30" max="2000" data-p="cutW" value="${Math.round(P.cutW)}"/></label>
            <label class="field"><span>${P.shape === 'lshape' ? 'Kesit Boyu D' : 'Niş Derinliği'} (cm)</span><input type="number" min="25" max="2000" data-p="cutD" value="${Math.round(P.cutD)}"/></label>
            ${P.shape === 'lshape' ? `<label class="field wide"><span>L Kesit Yönü</span><select data-p="cutCorner">
              <option value="tr" ${P.cutCorner === 'tr' ? 'selected' : ''}>Sağ Üst Köşe</option>
              <option value="tl" ${P.cutCorner === 'tl' ? 'selected' : ''}>Sol Üst Köşe</option>
              <option value="br" ${P.cutCorner === 'br' ? 'selected' : ''}>Sağ Alt Köşe</option>
              <option value="bl" ${P.cutCorner === 'bl' ? 'selected' : ''}>Sol Alt Köşe</option>
            </select></label>` : ''}
          ` : ''}
        </div>
      </div>

      <div class="cad-block">
        <div class="cad-sec-h"><span>Canlı 3B Sahne &amp; Pafta Aktarımı</span></div>
        <button type="button" class="btn btn-brand btn-block" data-cad="sync3d" style="margin-bottom:7px">Fotogerçekçi 3B Odaya Aktar →</button>
        ${(P.furniture || []).some(f => FURN_BY[f.kind]?.cat3d) ? `<button type="button" class="cad-tbtn teal" style="width:100%;justify-content:center;margin-bottom:7px" data-cad="sync3dFurn">CAD Tefriş Yerleşimiyle 3B Kur →</button>` : ''}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          <button type="button" class="cad-tbtn" style="justify-content:center" data-cad="syncCalc">Metraj → Hesap</button>
          <button type="button" class="cad-tbtn" style="justify-content:center" data-cad="printPdf">PDF Pafta Yazdır</button>
          <button type="button" class="cad-tbtn" style="justify-content:center" data-cad="dxf">AutoCAD .DXF</button>
          <button type="button" class="cad-tbtn" style="justify-content:center" data-cad="svg">Teknik .SVG</button>
        </div>
      </div>`;
  }

  function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function setTool(t) {
    STATE.tool = t;
    STATE.draftPts = [];
    hideDimEditor();
    STATE.host?.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
    renderInspector();
    drawAll();
  }

  function bind2DEvents(cv) {
    let panDrag = null;

    cv.addEventListener('wheel', e => {
      e.preventDefault();
      const rect = cv.getBoundingClientRect(), mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const [wx, wy] = screenToCm(mx, my);
      STATE.zoom = clamp(STATE.zoom * (e.deltaY < 0 ? 1.13 : 0.88), 0.18, 4.5);
      STATE.panX = mx - wx * STATE.zoom;
      STATE.panY = my - wy * STATE.zoom;
      hideDimEditor();
      updateStatusBar();
      drawAll();
    }, { passive: false });

    cv.addEventListener('dblclick', e => {
      const rect = cv.getBoundingClientRect(), sx = e.clientX - rect.left, sy = e.clientY - rect.top;
      const [cx, cy] = screenToCm(sx, sy);
      const hit = hitTest(cx, cy);
      if (hit?.kind === 'wall') {
        const box = STATE.dimHitBoxes.find(b => b.idx === hit.idx);
        if (box) showDimEditor(box);
      }
    });

    cv.addEventListener('pointerdown', e => {
      const rect = cv.getBoundingClientRect(), sx = e.clientX - rect.left, sy = e.clientY - rect.top;
      const [rawCx, rawCy] = screenToCm(sx, sy);
      const anchor = STATE.draftPts.length ? STATE.draftPts[STATE.draftPts.length - 1] : null;
      STATE.snapHit = computeOsnap(rawCx, rawCy, ['draw', 'partition', 'tape'].includes(STATE.tool) ? anchor : null);

      if (e.button === 1 || e.button === 2) {
        panDrag = { sx, sy, px: STATE.panX, py: STATE.panY };
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
        return;
      }

      const P = STATE.plan; if (!P) return;

      // Ölçü kutusuna doğrudan tıklandı mı?
      if (STATE.tool === 'select') {
        const dBox = STATE.dimHitBoxes.find(b => Math.abs(sx - b.x) <= b.w / 2 + 4 && Math.abs(sy - b.y) <= b.h / 2 + 4);
        if (dBox) {
          STATE.sel = { kind: 'wall', idx: dBox.idx };
          renderInspector();
          drawAll();
          showDimEditor(dBox);
          return;
        }
      }
      hideDimEditor();

      if (['draw', 'partition', 'tape'].includes(STATE.tool)) {
        commitDraftPoint(STATE.snapHit.x, STATE.snapHit.y);
        return;
      }

      if (STATE.tool === 'column') {
        pushHistory();
        const col = { id: uid(), x: snapGrid(rawCx - 15), y: snapGrid(rawCy - 25), w: 30, d: 50, rot: 0, label: 'K' + (P.columns.length + 1) };
        P.columns.push(col);
        STATE.sel = { kind: 'column', id: col.id };
        setTool('select');
        notifyUpdate(true);
        global.toast?.(`${col.label} taşıyıcı kolonu eklendi`, 'plus');
        return;
      }

      if (STATE.tool === 'door' || STATE.tool === 'window') {
        const walls = getWalls(ensureClockwise(P.points));
        let best = null, bestD = Infinity;
        for (const w of walls) {
          const d = distToSegment(rawCx, rawCy, w.a[0], w.a[1], w.b[0], w.b[1]);
          if (d.dist < bestD) { bestD = d.dist; best = { w, t: d.t }; }
        }
        if (best && best.w.len >= 60) {
          pushHistory();
          const isDoor = STATE.tool === 'door';
          const width = Math.min(isDoor ? 90 : 150, Math.round(best.w.len - 20));
          const offset = snapGrid(clamp(best.t * best.w.len - width / 2, 5, best.w.len - width - 5));
          const op = { id: uid(), type: isDoor ? 'door' : 'window', kind: isDoor ? 'single' : 'double', wallIdx: best.w.idx, offset, width, height: isDoor ? 210 : 145, sill: isDoor ? 0 : 80, swing: 'in-left' };
          P.openings.push(op);
          STATE.sel = { kind: 'opening', id: op.id };
          setTool('select');
          notifyUpdate(true);
          global.toast?.(`${isDoor ? 'Kapı' : 'Pencere'} yerleştirildi`, 'plus');
        } else global.toast?.('En az 60 cm uzunluğunda bir duvara tıklayın');
        return;
      }

      const hit = hitTest(rawCx, rawCy);
      STATE.sel = hit ? (hit.kind === 'wall' ? { kind: 'wall', idx: hit.idx } : hit) : null;
      renderInspector();
      drawAll();

      if (!hit) {
        panDrag = { sx, sy, px: STATE.panX, py: STATE.panY };
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
        return;
      }

      if (['vertex', 'column', 'opening', 'furniture', 'mep', 'partition'].includes(hit.kind)) {
        pushHistory();
        if (hit.kind === 'vertex') STATE.drag = { kind: 'vertex', idx: hit.idx };
        else if (hit.kind === 'column') { const col = P.columns.find(c => c.id === hit.id); if (col) STATE.drag = { kind: 'column', col, ox: rawCx - col.x, oy: rawCy - col.y }; }
        else if (hit.kind === 'furniture') { const f = P.furniture.find(c => c.id === hit.id); if (f) STATE.drag = { kind: 'furniture', f, ox: rawCx - f.x, oy: rawCy - f.y }; }
        else if (hit.kind === 'mep') { const mp = P.mep.find(c => c.id === hit.id); if (mp) STATE.drag = { kind: 'mep', mp, ox: rawCx - mp.x, oy: rawCy - mp.y }; }
        else if (hit.kind === 'partition') { const pt = P.partitions.find(c => c.id === hit.id); if (pt) STATE.drag = { kind: 'partition', pt, a0: [...pt.a], b0: [...pt.b], sx: rawCx, sy: rawCy }; }
        else if (hit.kind === 'opening') { const op = P.openings.find(o => o.id === hit.id); if (op) STATE.drag = { kind: 'opening', op }; }
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    cv.addEventListener('pointermove', e => {
      const rect = cv.getBoundingClientRect(), sx = e.clientX - rect.left, sy = e.clientY - rect.top;
      const [rawCx, rawCy] = screenToCm(sx, sy);
      STATE.cursorCm = [rawCx, rawCy];
      const anchor = STATE.draftPts.length ? STATE.draftPts[STATE.draftPts.length - 1] : null;
      STATE.snapHit = computeOsnap(rawCx, rawCy, ['draw', 'partition', 'tape'].includes(STATE.tool) ? anchor : null);
      updateStatusBar();

      if (panDrag) {
        STATE.panX = panDrag.px + (sx - panDrag.sx);
        STATE.panY = panDrag.py + (sy - panDrag.sy);
        hideDimEditor();
        drawCanvas2D();
        return;
      }

      if (STATE.drag && STATE.plan) {
        const P = STATE.plan;
        if (STATE.drag.kind === 'vertex') {
          P.shape = 'custom';
          P.points[STATE.drag.idx] = [STATE.snapHit.x, STATE.snapHit.y];
          notifyUpdate(false);
        } else if (STATE.drag.kind === 'column') {
          STATE.drag.col.x = snapGrid(rawCx - STATE.drag.ox);
          STATE.drag.col.y = snapGrid(rawCy - STATE.drag.oy);
          notifyUpdate(false);
        } else if (STATE.drag.kind === 'furniture') {
          STATE.drag.f.x = snapGrid(rawCx - STATE.drag.ox);
          STATE.drag.f.y = snapGrid(rawCy - STATE.drag.oy);
          notifyUpdate(false);
        } else if (STATE.drag.kind === 'mep') {
          STATE.drag.mp.x = snapGrid(rawCx - STATE.drag.ox);
          STATE.drag.mp.y = snapGrid(rawCy - STATE.drag.oy);
          notifyUpdate(false);
        } else if (STATE.drag.kind === 'partition') {
          const dx = snapGrid(rawCx - STATE.drag.sx), dy = snapGrid(rawCy - STATE.drag.sy);
          STATE.drag.pt.a = [STATE.drag.a0[0] + dx, STATE.drag.a0[1] + dy];
          STATE.drag.pt.b = [STATE.drag.b0[0] + dx, STATE.drag.b0[1] + dy];
          notifyUpdate(false);
        } else if (STATE.drag.kind === 'opening') {
          const w = getWalls(ensureClockwise(P.points))[STATE.drag.op.wallIdx];
          if (w) {
            const d = distToSegment(rawCx, rawCy, w.a[0], w.a[1], w.b[0], w.b[1]);
            STATE.drag.op.offset = snapGrid(clamp(d.t * w.len - STATE.drag.op.width / 2, 0, Math.max(0, w.len - STATE.drag.op.width)));
            notifyUpdate(false);
          }
        }
        return;
      }
      drawCanvas2D();
    });

    const endDrag = () => {
      panDrag = null;
      if (STATE.drag) { STATE.drag = null; notifyUpdate(true); }
    };
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);
    cv.addEventListener('contextmenu', e => e.preventDefault());
  }

  function bind3DMaquetteEvents(cv3) {
    let orb = null;
    cv3.addEventListener('pointerdown', e => {
      orb = { x: e.clientX, y: e.clientY, yaw: STATE.iso.yaw, pitch: STATE.iso.pitch };
      try { cv3.setPointerCapture(e.pointerId); } catch (_) {}
    });
    cv3.addEventListener('pointermove', e => {
      if (!orb) return;
      STATE.iso.yaw = orb.yaw + (e.clientX - orb.x) * 0.009;
      STATE.iso.pitch = clamp(orb.pitch + (e.clientY - orb.y) * 0.007, 0.2, 1.35);
      drawCanvas3DMaquette();
    });
    const up = () => { orb = null; };
    cv3.addEventListener('pointerup', up);
    cv3.addEventListener('pointercancel', up);
    cv3.addEventListener('wheel', e => {
      e.preventDefault();
      STATE.iso.zoom = clamp(STATE.iso.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.45, 2.6);
      drawCanvas3DMaquette();
    }, { passive: false });
  }

  function deleteSelected() {
    const P = STATE.plan, s = STATE.sel;
    if (!P || !s) return;
    if (['opening', 'column', 'partition', 'furniture', 'mep', 'measure'].includes(s.kind)) {
      pushHistory();
      if (s.kind === 'opening') P.openings = P.openings.filter(x => x.id !== s.id);
      if (s.kind === 'column') P.columns = P.columns.filter(x => x.id !== s.id);
      if (s.kind === 'partition') P.partitions = P.partitions.filter(x => x.id !== s.id);
      if (s.kind === 'furniture') P.furniture = P.furniture.filter(x => x.id !== s.id);
      if (s.kind === 'mep') P.mep = P.mep.filter(x => x.id !== s.id);
      if (s.kind === 'measure') P.measures = P.measures.filter(x => x.id !== s.id);
      STATE.sel = null;
      notifyUpdate(true);
    }
  }

  // Seçili eşyayı / kolonu / tesisat noktasını 30 cm kaydırarak kopyala
  function duplicateSelected() {
    const P = STATE.plan, s = STATE.sel; if (!P || !s) return;
    const list = s.kind === 'furniture' ? P.furniture : s.kind === 'column' ? P.columns : s.kind === 'mep' ? P.mep : null;
    const src = list?.find(x => x.id === s.id);
    if (!src) { global.toast?.('Çoğaltmak için önce bir eşya, kolon veya tesisat noktası seçin'); return; }
    pushHistory();
    const cp = { ...clone(src), id: uid(), x: src.x + 30, y: src.y + 30 };
    if (s.kind === 'column') cp.label = 'K' + (P.columns.length + 1);
    list.push(cp);
    STATE.sel = { kind: s.kind, id: cp.id };
    notifyUpdate(true);
    global.toast?.('Kopyası oluşturuldu: sürükleyerek yerleştirin', 'plus');
  }

  // Klavye Kısayolları (Ctrl+Z, Ctrl+Y, Ctrl+D, Delete, R, F, V, L, B, M, D, W, K, Escape)
  function bindGlobalKeys() {
    if (global._mouCadKeysBound) return;
    global._mouCadKeysBound = true;
    document.addEventListener('keydown', e => {
      if (!STATE.host || !STATE.host.isConnected) return;
      const inInput = /input|textarea|select/i.test(e.target?.tagName || '');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !inInput) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !inInput) { e.preventDefault(); redo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && !inInput) { e.preventDefault(); duplicateSelected(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return; // tarayıcı kısayolları (Ctrl+L, Ctrl+W…) araç değiştirmesin
      if (e.key === 'Escape') {
        hideDimEditor();
        if (['draw', 'partition', 'tape'].includes(STATE.tool)) { STATE.draftPts = []; setTool('select'); return; }
        if (STATE.fullscreen) { toggleFullscreen(false); return; }
        STATE.sel = null; renderInspector(); drawAll();
        return;
      }
      if (inInput) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); return; }
      const k = e.key.toLowerCase();
      if (k === 'r' && STATE.sel?.kind === 'furniture') {
        const f = STATE.plan?.furniture?.find(x => x.id === STATE.sel.id);
        if (f) { pushHistory(); f.rot = (((f.rot + (e.shiftKey ? 15 : 90)) % 360) + 360) % 360; notifyUpdate(true); }
        return;
      }
      if (k === 'f') { fitView(); return; }
      const toolMap = { v: 'select', l: 'draw', b: 'partition', m: 'tape', d: 'door', w: 'window', k: 'column' };
      if (toolMap[k]) setTool(toolMap[k]);
    });
  }

  // Tam ekran: tarayıcının gerçek tam ekranı (F11 gibi, sekme ve adres çubuğu gizlenir) + CAD alanının tüm ekranı kaplaması
  function toggleFullscreen(force) {
    STATE.fullscreen = typeof force === 'boolean' ? force : !STATE.fullscreen;
    const d = document, root = d.documentElement;
    const fsEl = d.fullscreenElement || d.webkitFullscreenElement;
    if (STATE.fullscreen && !fsEl) {
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req) { try { const pr = req.call(root, { navigationUI: 'hide' }); pr?.catch?.(() => {}); } catch (_) {} }
    } else if (!STATE.fullscreen && fsEl) {
      const ex = d.exitFullscreen || d.webkitExitFullscreen;
      if (ex) { try { const pr = ex.call(d); pr?.catch?.(() => {}); } catch (_) {} }
    }
    if (!global._mouCadFsBound) {
      global._mouCadFsBound = true;
      const onFs = () => {
        // kullanıcı Esc / F11 ile tarayıcı tam ekranından çıkarsa CAD de normale dönsün
        if (!(d.fullscreenElement || d.webkitFullscreenElement) && STATE.fullscreen) toggleFullscreen(false);
        else setTimeout(() => fitView(), 60);
      };
      d.addEventListener('fullscreenchange', onFs);
      d.addEventListener('webkitfullscreenchange', onFs);
    }
    const ide = STATE.host?.querySelector('.cad-ide');
    if (ide) ide.classList.toggle('is-fs', STATE.fullscreen);
    document.body.classList.toggle('cad-fs-on', STATE.fullscreen);
    const btn = STATE.host?.querySelector('[data-cad="fs"]');
    if (btn) btn.classList.toggle('active', STATE.fullscreen);
    setTimeout(() => fitView(), 40);
  }

  function mount(container, planData, callbacks = {}) {
    if (!container) return;
    const initPlan = sanitizePlan(planData, callbacks.defaultRoom || 'Salon');
    if (callbacks.project && Array.isArray(callbacks.project.rooms) && callbacks.project.rooms.length) {
      STATE.project = {
        rooms: callbacks.project.rooms.map(r => sanitizePlan(r, r.room || 'Salon')),
        activeId: callbacks.project.activeId || initPlan.id,
      };
      const found = STATE.project.rooms.find(r => r.id === STATE.project.activeId) || STATE.project.rooms[0];
      STATE.plan = found;
    } else {
      STATE.plan = initPlan;
      STATE.project = { rooms: [initPlan], activeId: initPlan.id };
    }

    // başka sekmeden dönüldüyse eski tam ekran durumu takılı kalmasın
    if (!document.body.classList.contains('cad-fs-on')) STATE.fullscreen = false;
    STATE.onChange = callbacks.onChange || null;
    STATE.onSync3D = callbacks.onSync3D || null;
    STATE.onSyncCalc = callbacks.onSyncCalc || null;
    STATE.getWallInfo = callbacks.getWallInfo || null;
    STATE.host = container;
    STATE.sel = null;
    STATE.tool = 'select';
    STATE.draftPts = [];
    STATE.history = [];
    STATE.future = [];
    bindGlobalKeys();

    container.innerHTML = `
      <div class="cad-ide ${STATE.fullscreen ? 'is-fs' : ''}">
        <!-- Çoklu Mahal (Oda) Proje Sekmeleri -->
        <div class="cad-mahal-bar">
          <div class="cad-mahals" id="cad-mahals"></div>
          <div class="cad-top-right">
            <span id="cad-proj-sum" style="font-family:var(--mono);font-size:11.5px;color:#94A3B8;margin-right:6px"></span>
            <button type="button" class="cad-tbtn teal ${STATE.viewMode === 'split' ? 'active' : ''}" data-cad="toggleSplit" title="2B Plan + Canlı 3B İzometrik Maket">${svgIc('split')}2B + 3B Canlı Maket</button>
            <button type="button" class="cad-tbtn ${STATE.fullscreen ? 'active' : ''}" data-cad="fs" title="Tam Ekran CAD Çalışma Alanı">${svgIc('fs')}Tam Ekran</button>
          </div>
        </div>

        <!-- Profesyonel CAD Araç Şeridi (Ribbon) -->
        <div class="cad-ribbon">
          <div class="cad-tgroup">
            <button type="button" class="cad-tbtn" data-cad="undo" disabled title="Geri Al (Ctrl+Z)">${svgIc('undo')}</button>
            <button type="button" class="cad-tbtn" data-cad="redo" disabled title="İleri Al (Ctrl+Y)">${svgIc('redo')}</button>
            <i class="cad-sep"></i>
            <button type="button" class="cad-tbtn active" data-tool="select">${svgIc('sel')}Seç<kbd>V</kbd></button>
            <button type="button" class="cad-tbtn" data-tool="draw">${svgIc('wall')}Dış Duvar<kbd>L</kbd></button>
            <button type="button" class="cad-tbtn" data-tool="partition">${svgIc('part')}İç Bölme<kbd>B</kbd></button>
            <button type="button" class="cad-tbtn" data-tool="tape">${svgIc('tape')}Lazer Metre<kbd>M</kbd></button>
            <i class="cad-sep"></i>
            <button type="button" class="cad-tbtn" data-tool="door">${svgIc('door')}Kapı<kbd>D</kbd></button>
            <button type="button" class="cad-tbtn" data-tool="window">${svgIc('win')}Pencere<kbd>W</kbd></button>
            <button type="button" class="cad-tbtn" data-tool="column">${svgIc('col')}Kolon<kbd>K</kbd></button>
          </div>
          <div class="cad-tgroup">
            <label class="cad-chk" title="Uç nokta, orta nokta ve hiza yakalama"><input type="checkbox" id="cad-osnap" ${STATE.plan.osnap ? 'checked' : ''}/>OSNAP</label>
            <label class="cad-chk" title="90 derece dik açı kilidi"><input type="checkbox" id="cad-ortho" ${STATE.plan.ortho ? 'checked' : ''}/>90° ORTHO</label>
            <select id="cad-snap" class="cad-sel-mini" title="Izgara yakalama adımı">
              <option value="1" ${STATE.plan.snap === 1 ? 'selected' : ''}>1 cm</option>
              <option value="5" ${STATE.plan.snap === 5 ? 'selected' : ''}>5 cm</option>
              <option value="10" ${STATE.plan.snap === 10 ? 'selected' : ''}>10 cm</option>
            </select>
            <button type="button" class="cad-tbtn" data-cad="zoomOut">−</button>
            <span id="cad-zoom-lbl" style="font-family:var(--mono);font-size:11.5px;min-width:42px;text-align:center">%100</span>
            <button type="button" class="cad-tbtn" data-cad="zoomIn">+</button>
            <button type="button" class="cad-tbtn" data-cad="fit">Sığdır</button>
          </div>
        </div>

        <!-- Çalışma Alanı (2B Plan + Bölünmüş Canlı 3B Maket + Sağ Mühendislik Denetçisi) -->
        <div class="cad-main">
          <div class="cad-work">
            <div class="cad-vp-grid ${STATE.viewMode === 'split' ? 'split' : ''}" id="cad-vp-grid">
              <div class="cad-vp">
                <canvas id="cad-canvas"></canvas>
                <div class="cad-vp-tag"><i></i>2B RÖLEVE &amp; TEFRİŞ PLANI (1:50)</div>
                <form class="cad-dim-float" id="cad-dim-float" hidden>
                  <input type="number" min="30" max="4000" step="1" aria-label="Duvar uzunluğu cm"/>
                  <button type="submit">cm ✓</button>
                </form>
              </div>
              <div class="cad-vp" id="cad-vp3d" ${STATE.viewMode === 'split' ? '' : 'hidden'}>
                <canvas id="cad-canvas3d"></canvas>
                <div class="cad-vp-tag"><i style="background:#FF8A4C"></i>3B AKSONOMETRİK KESİT MAKETİ</div>
                <div class="cad-vp3d-tools">
                  <button type="button" class="cad-tbtn" data-cad="wire3d">Tel / Katı</button>
                  <button type="button" class="cad-tbtn" data-cad="reset3d">Açı Sıfırla</button>
                </div>
              </div>
            </div>

            <!-- AutoCAD Tarzı Komut & Koordinat Çubuğu -->
            <div class="cad-cmdbar">
              <form class="cad-cmd-left" id="cad-cmd-form">
                <span>KOMUT &gt;</span>
                <input id="cad-cmd-inp" class="cad-cmd-inp" type="text" placeholder="Ölçü veya komut girin: 450, 320<45, 540x380, KAPI, KAPAT…" autocomplete="off"/>
              </form>
              <div class="cad-status-pills">
                <span id="cad-coords">X: <b>0</b> · Y: <b>0</b> cm</span>
              </div>
            </div>

            <!-- Canlı Metraj Özeti -->
            <div class="cad-metrics" id="cad-metrics"></div>
          </div>

          <!-- Sağ Denetçi (Özellikler | Tefriş & Tesisat | Katman & Poz) -->
          <aside class="cad-inspector-wrap">
            <div class="cad-itabs">
              <button type="button" class="cad-itab active" data-itab="props">Özellik &amp; Ölçü</button>
              <button type="button" class="cad-itab" data-itab="lib">Tefriş &amp; MEP</button>
              <button type="button" class="cad-itab" data-itab="layers">Katman &amp; Poz</button>
              <button type="button" class="cad-itab" data-itab="check" title="Planı otomatik kontrol et: hatalar ve öneriler">Kontrol<span class="cad-badge" id="cad-chk-badge"></span></button>
            </div>
            <div class="cad-ibody" id="cad-ibody"></div>
          </aside>
        </div>
      </div>`;

    STATE.canvas = container.querySelector('#cad-canvas');
    STATE.ctx = STATE.canvas.getContext('2d');
    STATE.canvas3d = container.querySelector('#cad-canvas3d');
    STATE.ctx3d = STATE.canvas3d.getContext('2d');
    bind2DEvents(STATE.canvas);
    bind3DMaquetteEvents(STATE.canvas3d);

    if (STATE.ro) STATE.ro.disconnect();
    STATE.ro = new ResizeObserver(() => drawAll());
    STATE.ro.observe(STATE.canvas);
    STATE.ro.observe(STATE.canvas3d);

    // Doğrudan duvar üstü ölçü formu
    container.querySelector('#cad-dim-float').addEventListener('submit', e => {
      e.preventDefault();
      const pop = e.currentTarget;
      const idx = parseInt(pop.dataset.wallIdx, 10);
      const val = Number(pop.querySelector('input').value);
      if (Number.isFinite(idx) && val >= 30) applyWallLength(idx, val);
    });

    // AutoCAD Komut Satırı Formu
    container.querySelector('#cad-cmd-form').addEventListener('submit', e => {
      e.preventDefault();
      const inp = container.querySelector('#cad-cmd-inp');
      executeCommandInput(inp.value);
      inp.value = '';
    });

    if (container._cadBound) {
      renderMahalTabs();
      renderMetricsBar();
      renderInspector();
      updateUndoButtons();
      requestAnimationFrame(() => fitView());
      return;
    }
    container._cadBound = true;

    container.addEventListener('click', e => {
      const itab = e.target.closest('[data-itab]');
      if (itab) { e.preventDefault(); STATE.inspectorTab = itab.dataset.itab; renderInspector(); return; }
      const tb = e.target.closest('[data-tool]');
      if (tb) { e.preventDefault(); setTool(tb.dataset.tool); return; }
      const b = e.target.closest('[data-cad]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      const act = b.dataset.cad, arg = b.dataset.arg, P = STATE.plan;

      if (act === 'undo') undo();
      if (act === 'redo') redo();
      if (act === 'fs') toggleFullscreen();
      if (act === 'toggleSplit') {
        STATE.viewMode = STATE.viewMode === 'split' ? '2d' : 'split';
        const g = container.querySelector('#cad-vp-grid'), v3 = container.querySelector('#cad-vp3d');
        if (g) g.classList.toggle('split', STATE.viewMode === 'split');
        if (v3) v3.hidden = STATE.viewMode !== 'split';
        b.classList.toggle('active', STATE.viewMode === 'split');
        setTimeout(() => fitView(), 30);
      }
      if (act === 'wire3d') { STATE.iso.wire = !STATE.iso.wire; drawCanvas3DMaquette(); }
      if (act === 'reset3d') { STATE.iso = { yaw: 0.68, pitch: 0.56, zoom: 1, wire: false }; drawCanvas3DMaquette(); }
      if (act === 'zoomIn') { STATE.zoom = clamp(STATE.zoom * 1.18, 0.18, 4.5); updateStatusBar(); drawCanvas2D(); }
      if (act === 'zoomOut') { STATE.zoom = clamp(STATE.zoom / 1.18, 0.18, 4.5); updateStatusBar(); drawCanvas2D(); }
      if (act === 'fit') fitView();
      if (act === 'desel') { STATE.sel = null; renderInspector(); drawAll(); }
      if (act === 'delSel') deleteSelected();
      if (act === 'rotSel' && STATE.sel?.kind === 'furniture') {
        const f = P.furniture.find(x => x.id === STATE.sel.id);
        if (f) { pushHistory(); f.rot = (((f.rot + (Number(arg) || 90)) % 360) + 360) % 360; notifyUpdate(true); }
      }
      if (act === 'dupSel') duplicateSelected();
      if (act === 'issue') {
        const it = STATE.issues?.[Number(arg)];
        if (it?.sel) { STATE.sel = it.sel; STATE.inspectorTab = 'props'; renderInspector(); drawAll(); }
        else if (it) { STATE.inspectorTab = 'props'; renderInspector(); }
      }
      if (act === 'cancelDraw') { STATE.draftPts = []; if (P.points.length < 3) P.shape = 'rect'; setTool('select'); }
      if (act === 'finishDraw') finishPolygonDraw();

      // Çoklu Mahal Yönetimi
      if (act === 'switchMahal') {
        const target = STATE.project.rooms.find(r => r.id === arg);
        if (target && target.id !== P.id) {
          STATE.plan = target;
          STATE.project.activeId = target.id;
          STATE.sel = null;
          STATE.history = []; STATE.future = []; updateUndoButtons();
          fitView();
          notifyUpdate(true);
        }
      }
      if (act === 'addMahal') {
        const roomNames = Object.keys(ROOM_TEMPLATES);
        const nextRoom = roomNames[STATE.project.rooms.length % roomNames.length];
        const np = defaultPlan(nextRoom, STATE.project.rooms.length + 1);
        STATE.project.rooms.push(np);
        STATE.plan = np;
        STATE.project.activeId = np.id;
        STATE.sel = null;
        STATE.history = []; STATE.future = []; updateUndoButtons();
        fitView();
        notifyUpdate(true);
        global.toast?.(`${np.mahalCode} · ${np.title} mahali projeye eklendi`, 'plus');
      }
      if (act === 'delMahal' && STATE.project.rooms.length > 1) {
        STATE.project.rooms = STATE.project.rooms.filter(r => r.id !== arg);
        if (STATE.plan.id === arg) STATE.plan = STATE.project.rooms[0];
        STATE.project.activeId = STATE.plan.id;
        STATE.sel = null;
        fitView();
        notifyUpdate(true);
      }

      // Tefriş & MEP Kütüphanesi Ekleme
      if (act === 'addFurn' && FURN_BY[arg]) {
        pushHistory();
        const tpl = FURN_BY[arg], bnd = polyBounds(P.points);
        const offset = (P.furniture.length % 4) * 25;
        const item = { id: uid(), kind: tpl.kind, label: tpl.label, x: snapGrid(bnd.cx + offset - 20), y: snapGrid(bnd.cy + offset - 20), w: tpl.w, d: tpl.d, h: tpl.h, rot: 0 };
        P.furniture.push(item);
        STATE.sel = { kind: 'furniture', id: item.id };
        STATE.inspectorTab = 'props';
        notifyUpdate(true);
        global.toast?.(`${tpl.label} plana yerleştirildi (Sürükleyin veya R ile döndürün)`, 'plus');
      }
      if (act === 'addMep' && MEP_BY[arg]) {
        pushHistory();
        const tpl = MEP_BY[arg], bnd = polyBounds(P.points);
        const mp = { id: uid(), kind: tpl.kind, x: snapGrid(bnd.minX + 35 + (P.mep.length * 30) % Math.max(60, bnd.w - 60)), y: snapGrid(bnd.minY + 25), elev: tpl.elev, note: '' };
        P.mep.push(mp);
        STATE.sel = { kind: 'mep', id: mp.id };
        STATE.inspectorTab = 'props';
        notifyUpdate(true);
        global.toast?.(`${tpl.label} eklendi`, 'plus');
      }

      if (act === 'shape') {
        if (arg === 'custom') { P.shape = 'custom'; setTool('draw'); global.toast?.('Tuvalde köşelere tıklayın veya KOMUT çubuğuna ölçü yazın'); }
        else { P.shape = arg; setTool('select'); applyParametricShape(true); fitView(); }
      }
      if (act === 'setWallLen' && STATE.sel?.kind === 'wall') {
        const val = Number(container.querySelector('#cad-wall-len')?.value);
        if (val >= 30) applyWallLength(STATE.sel.idx, val);
      }
      if (act === 'addOpOnWall' && STATE.sel?.kind === 'wall') {
        const w = getWalls(ensureClockwise(P.points))[STATE.sel.idx];
        if (w && w.len >= 50) {
          pushHistory();
          const isDoor = arg === 'door', width = Math.min(isDoor ? 90 : 140, Math.round(w.len - 10));
          const op = { id: uid(), type: arg, kind: isDoor ? 'single' : 'double', wallIdx: w.idx, offset: Math.max(5, Math.round((w.len - width) / 2)), width, height: isDoor ? 210 : 145, sill: isDoor ? 0 : 80, swing: 'in-left' };
          P.openings.push(op);
          STATE.sel = { kind: 'opening', id: op.id };
          notifyUpdate(true);
        }
      }
      if (['sync3d', 'sync3dFurn', 'syncCalc'].includes(act) && STATE.fullscreen) toggleFullscreen(false); // başka sekmeye geçerken tam ekrandan çık
      if (act === 'sync3d') STATE.onSync3D?.(to3DSpec(P, false), P, STATE.project);
      if (act === 'sync3dFurn') STATE.onSync3D?.(to3DSpec(P, true), P, STATE.project);
      if (act === 'syncCalc') STATE.onSyncCalc?.(computeMetrics(P), P, STATE.project);
      if (act === 'dxf') {
        downloadBlob(exportDXF(P), `lazim-${P.mahalCode.toLowerCase()}-${P.title.toLocaleLowerCase('tr-TR').replace(/\s+/g, '-')}.dxf`, 'application/dxf');
        global.toast?.('Çok katmanlı AutoCAD (.DXF) dosyası indirildi', 'check');
      }
      if (act === 'svg') {
        downloadBlob(exportBlueprintSVG(P, STATE.getWallInfo ? STATE.getWallInfo() : {}), `lazim-${P.mahalCode.toLowerCase()}-pafta.svg`, 'image/svg+xml');
        global.toast?.('Antetli Vektör Pafta (.SVG) indirildi', 'check');
      }
      if (act === 'printPdf') {
        printArchitecturalSheet(P, STATE.getWallInfo ? STATE.getWallInfo() : {});
      }
    });

    container.addEventListener('change', e => {
      const t = e.target, P = STATE.plan; if (!P) return;
      if (t.dataset.layer) { STATE.layers[t.dataset.layer] = t.checked; drawAll(); return; }
      if (t.id === 'cad-ortho') { P.ortho = t.checked; STATE.onChange?.(P, STATE.project); return; }
      if (t.id === 'cad-osnap') { P.osnap = t.checked; STATE.onChange?.(P, STATE.project); return; }
      if (t.id === 'cad-snap') { P.snap = Number(t.value) || 5; STATE.onChange?.(P, STATE.project); return; }
      if (t.dataset.meta === 'room') {
        pushHistory();
        const tpl = ROOM_TEMPLATES[t.value] || ROOM_TEMPLATES['Salon'];
        P.room = t.value; P.title = t.value;
        if (P.shape !== 'custom') { P.w = tpl.w; P.d = tpl.d; P.h = tpl.h; P.wallT = tpl.wallT; applyParametricShape(false); fitView(); }
        else notifyUpdate(true);
      }
    });

    container.addEventListener('input', e => {
      const t = e.target, P = STATE.plan; if (!P) return;
      if (t.dataset.meta === 'title') { P.title = t.value.slice(0, 28); notifyUpdate(false); return; }
      if (t.dataset.north) { P.north = ((Math.round(Number(t.value) || 0) % 360) + 360) % 360; notifyUpdate(false); return; }
      if (t.dataset.p) {
        const k = t.dataset.p;
        if (k === 'cutCorner') P.cutCorner = t.value;
        else P[k] = clamp(t.value, 10, 3000);
        if (k !== 'h' && k !== 'wallT') applyParametricShape(false);
        else notifyUpdate(false);
        return;
      }
      if (t.dataset.part && STATE.sel?.kind === 'partition') {
        const pt = P.partitions.find(x => x.id === STATE.sel.id); if (!pt) return;
        const k = t.dataset.part;
        if (k === 'len') {
          const newL = clamp(t.value, 20, 3000), dx = pt.b[0] - pt.a[0], dy = pt.b[1] - pt.a[1], l = Math.hypot(dx, dy) || 1;
          pt.b = [round1(pt.a[0] + (dx / l) * newL), round1(pt.a[1] + (dy / l) * newL)];
        } else pt[k] = clamp(t.value, 8, 500);
        notifyUpdate(false);
        return;
      }
      if (t.dataset.op && STATE.sel?.kind === 'opening') {
        const op = P.openings.find(x => x.id === STATE.sel.id); if (!op) return;
        const k = t.dataset.op;
        if (k === 'swing' || k === 'kind') op[k] = t.value;
        else op[k] = clamp(t.value, 0, 3000);
        notifyUpdate(false);
        return;
      }
      if (t.dataset.col && STATE.sel?.kind === 'column') {
        const col = P.columns.find(x => x.id === STATE.sel.id); if (!col) return;
        const k = t.dataset.col;
        if (k === 'label') col.label = t.value.slice(0, 8);
        else if (k === 'rot') col.rot = Number(t.value) || 0;
        else col[k] = clamp(t.value, 15, 300);
        notifyUpdate(false);
        return;
      }
      if (t.dataset.furn && STATE.sel?.kind === 'furniture') {
        const f = P.furniture.find(x => x.id === STATE.sel.id); if (!f) return;
        const k = t.dataset.furn;
        if (k === 'rot') f.rot = Number(t.value) || 0;
        else f[k] = clamp(t.value, 25, 600);
        notifyUpdate(false);
        return;
      }
      if (t.dataset.mep && STATE.sel?.kind === 'mep') {
        const mp = P.mep.find(x => x.id === STATE.sel.id); if (!mp) return;
        mp.elev = clamp(t.value, 0, 400);
        notifyUpdate(false);
      }
    });

    renderMahalTabs();
    renderMetricsBar();
    renderInspector();
    updateUndoButtons();
    requestAnimationFrame(() => fitView());
  }

  global.MOU_CAD = {
    ROOM_TEMPLATES,
    FURN_LIB,
    MEP_LIB,
    LAYERS,
    defaultPlan,
    sanitizePlan,
    computeMetrics,
    to3DSpec,
    exportDXF,
    exportBlueprintSVG,
    printArchitecturalSheet,
    mount,
  };
})(window);
