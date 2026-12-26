// LAZIM Fotoğraftan Yenile — Profesyonel Mimari Yüzey, Kestirme, Nesne Koruma & 2x AI/HD Motoru

/**
 * RGB -> Algısal L-A-B benzeri kanal dönüşümü + 3x3 gürültü süzgeci.
 * L: Parlaklık (0..255), A: Kırmızı-Yeşil (-128..128), B: Mavi-Sarı (-128..128).
 * Sıva pürüzü ve JPEG kumlanmasını bastırırken gerçek kestirme ve çerçeve sınırlarını korur.
 */
function buildSmoothedOpponentChannels(rgba, w, h) {
  const n = w * h;
  const rawL = new Float32Array(n);
  const rawA = new Float32Array(n);
  const rawB = new Float32Array(n);

  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];
    rawL[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    rawA[i] = 0.5 * r - 0.4187 * g - 0.0813 * b;
    rawB[i] = -0.1687 * r - 0.3313 * g + 0.5 * b;
  }

  if (w < 5 || h < 5) {
    return { sL: rawL, sA: rawA, sB: rawB, rawL };
  }

  const sL = new Float32Array(n);
  const sA = new Float32Array(n);
  const sB = new Float32Array(n);

  // Kenar koruyucu 3x3 bilateral-benzeri hızlı süzgeç (ince çerçeve ve kestirmeleri bulandırmaz)
  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;
      const cIdx = y * w + x;
      const cL = rawL[cIdx];
      const cA = rawA[cIdx];
      const cB = rawB[cIdx];

      let sumW = 2.5;
      let accL = cL * 2.5;
      let accA = cA * 2.5;
      let accB = cB * 2.5;

      const rows = [ym * w, y * w, yp * w];
      const cols = [xm, x, xp];
      for (let ry = 0; ry < 3; ry++) {
        const rOff = rows[ry];
        for (let cx = 0; cx < 3; cx++) {
          if (ry === 1 && cx === 1) continue;
          const ni = rOff + cols[cx];
          const dL = rawL[ni] - cL;
          const dA = rawA[ni] - cA;
          const dB = rawB[ni] - cB;
          const distSq = dL * dL + 2.2 * (dA * dA + dB * dB);
          // 10 birime kadar sıva/sensör gürültüsünü yumuşat, keskin kenarlarda ağırlığı düşür
          const wgt = distSq < 80 ? 1.0 : distSq < 260 ? 0.32 : 0.04;
          sumW += wgt;
          accL += rawL[ni] * wgt;
          accA += rawA[ni] * wgt;
          accB += rawB[ni] * wgt;
        }
      }

      sL[cIdx] = accL / sumW;
      sA[cIdx] = accA / sumW;
      sB[cIdx] = accB / sumW;
    }
  }

  return { sL, sA, sB, rawL };
}

/**
 * 1–2 piksellik yansıma deliklerini (tablo çerçevesi, saat kasası, kestirme boşluğu) kapatan yönlü köprüleme.
 * Kenarları kalınlaştırmaz; yalnızca iki güçlü kenar pikseli arasında kalan 1–2 px boşluğu mühürler.
 */
function sealContourPinholes(edge, w, h) {
  if (w < 6 || h < 6) return edge;
  const sealed = new Uint8Array(edge);

  for (let y = 2; y < h - 2; y++) {
    const row = y * w;
    for (let x = 2; x < w - 2; x++) {
      const i = row + x;
      const cur = edge[i];
      if (cur >= 64) continue;

      // 1px boşluk köprüsü (4 ana yön + 2 köşegen)
      const h1 = Math.min(edge[i - 1], edge[i + 1]);
      const v1 = Math.min(edge[i - w], edge[i + w]);
      const d1 = Math.min(edge[i - w - 1], edge[i + w + 1]);
      const d2 = Math.min(edge[i - w + 1], edge[i + w - 1]);

      // 2px boşluk köprüsü (parlama nedeniyle çerçevede oluşan 2 piksellik kopukluklar)
      const h2 = Math.max(
        Math.min(edge[i - 2], edge[i + 1]),
        Math.min(edge[i - 1], edge[i + 2])
      );
      const v2 = Math.max(
        Math.min(edge[i - 2 * w], edge[i + w]),
        Math.min(edge[i - w], edge[i + 2 * w])
      );

      const best1 = Math.max(h1, v1, d1, d2);
      const best2 = Math.max(h2, v2);
      let bridged = cur;
      if (best1 >= 26) bridged = Math.max(bridged, Math.round(best1 * 0.92));
      if (best2 >= 32) bridged = Math.max(bridged, Math.round(best2 * 0.85));
      sealed[i] = bridged > 255 ? 255 : bridged;
    }
  }

  return sealed;
}

/**
 * Tam Mimari Fotoğraf Analizi:
 * - edgeMap: Renkli Scharr + Çok Ölçekli Kestirme Kırılımı + 2px Çerçeve Delik Mühürleme (0..255)
 * - horizCrease: Tavan kestirmesi & süpürgelik gibi yatay mimari kırılım haritası (0..255)
 * - objectDetail: Duvar içi yüksek detaylı nesne (tablo, saat, priz, klima, TV) yoğunluk haritası (0..255)
 * - sL, sA, sB: Gürültüsü süzülmüş algısal renk kanalları
 */
export function analyzeArchitecturalPhoto(rgba, w, h) {
  const n = w * h;
  const { sL, sA, sB, rawL } = buildSmoothedOpponentChannels(rgba, w, h);
  const rawEdge = new Uint8Array(n);
  const horizCrease = new Uint8Array(n);
  const fineEnergy = new Float32Array(n);

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    const yUp2 = Math.max(0, y - 2) * w;
    const yDn2 = Math.min(h - 1, y + 2) * w;
    const yUp3 = Math.max(0, y - 3) * w;
    const yDn3 = Math.min(h - 1, y + 3) * w;

    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      const xLt2 = Math.max(0, x - 2);
      const xRt2 = Math.min(w - 1, x + 2);
      const xLt3 = Math.max(0, x - 3);
      const xRt3 = Math.min(w - 1, x + 3);

      // 1. İnce Ölçek Scharr Gradyanı (L + A + B renk kanalları birlikte)
      const gxL =
        (-3 * sL[idx - w - 1] + 3 * sL[idx - w + 1] -
          10 * sL[idx - 1] + 10 * sL[idx + 1] -
          3 * sL[idx + w - 1] + 3 * sL[idx + w + 1]) / 16;
      const gyL =
        (-3 * sL[idx - w - 1] - 10 * sL[idx - w] - 3 * sL[idx - w + 1] +
          3 * sL[idx + w - 1] + 10 * sL[idx + w] + 3 * sL[idx + w + 1]) / 16;

      const gxA =
        (-3 * sA[idx - w - 1] + 3 * sA[idx - w + 1] -
          10 * sA[idx - 1] + 10 * sA[idx + 1] -
          3 * sA[idx + w - 1] + 3 * sA[idx + w + 1]) / 16;
      const gyA =
        (-3 * sA[idx - w - 1] - 10 * sA[idx - w] - 3 * sA[idx - w + 1] +
          3 * sA[idx + w - 1] + 10 * sA[idx + w] + 3 * sA[idx + w + 1]) / 16;

      const gxB =
        (-3 * sB[idx - w - 1] + 3 * sB[idx - w + 1] -
          10 * sB[idx - 1] + 10 * sB[idx + 1] -
          3 * sB[idx + w - 1] + 3 * sB[idx + w + 1]) / 16;
      const gyB =
        (-3 * sB[idx - w - 1] - 10 * sB[idx - w] - 3 * sB[idx - w + 1] +
          3 * sB[idx + w - 1] + 10 * sB[idx + w] + 3 * sB[idx + w + 1]) / 16;

      const fineMagL = Math.hypot(gxL, gyL);
      const fineMagC = Math.hypot(gxA, gyA) + Math.hypot(gxB, gyB);
      const fineMag = Math.max(fineMagL, fineMagC * 1.85) + fineMagC * 0.45;

      // 2. Orta Ölçek & Kırılım (Crease): Yalnızca zayıf tavan kestirmesi / köşe geçişlerini güçlendirir;
      // koyu mobilya/çerçeve etrafında 3px boyasız hale (halo) oluşturmamak için ±2px yarıçap ve tavan sınırıyla uygulanır!
      const medDxL = Math.min(26, Math.abs(sL[row + xRt2] - sL[row + xLt2]));
      const medDyL = Math.min(26, Math.abs(sL[yDn2 + x] - sL[yUp2 + x]));
      const medDxC = Math.min(24, Math.abs(sA[row + xRt2] - sA[row + xLt2]) + Math.abs(sB[row + xRt2] - sB[row + xLt2]));
      const medDyC = Math.min(24, Math.abs(sA[yDn2 + x] - sA[yUp2 + x]) + Math.abs(sB[yDn2 + x] - sB[yUp2 + x]));

      const creaseY = Math.min(28, Math.abs(sL[yUp2 + x] + sL[yDn2 + x] - 2 * sL[idx]));
      const creaseX = Math.min(28, Math.abs(sL[row + xLt2] + sL[row + xRt2] - 2 * sL[idx]));
      const creaseC = Math.min(
        24,
        Math.abs(sB[yUp2 + x] + sB[yDn2 + x] - 2 * sB[idx]) +
        Math.abs(sA[yUp2 + x] + sA[yDn2 + x] - 2 * sA[idx])
      );

      const subtleCornerBoost =
        Math.min(
          34,
          Math.max(medDxL, medDyL) * 0.48 +
          Math.max(medDxC, medDyC) * 0.88 +
          Math.max(creaseX, creaseY) * 0.78 +
          creaseC * 0.85
        );

      const combined = fineMag * 1.42 + subtleCornerBoost;

      rawEdge[idx] = combined > 255 ? 255 : Math.round(combined);

      // Yatay mimari hat gücü (tavan kestirmesi & süpürgelik tespiti: dikey gradyan >> yatay gradyan)
      const hStrength =
        Math.max(0, Math.abs(gyL) * 1.5 + ( Math.abs(gyA) + Math.abs(gyB) ) * 2.0 - Math.abs(gxL) * 0.45) +
        medDyL * 0.65 +
        medDyC * 1.15 +
        creaseY * 0.95;
      horizCrease[idx] = hStrength > 255 ? 255 : Math.round(hStrength);

      // Nesne iç detay enerjisi (saat rakamları/akrep-yelkovan, tablo içi çizgiler, priz/klima detayları)
      const rawStep =
        Math.abs(rawL[idx + 1] - rawL[idx - 1]) +
        Math.abs(rawL[idx + w] - rawL[idx - w]) +
        fineMagC * 1.6;
      fineEnergy[idx] = rawStep;
    }
  }

  // Yatay kestirme sürekliliği: yan yana 5px boyunca devam eden zayıf tavan/süpürgelik çizgilerini güçlendir
  if (w >= 10 && h >= 10) {
    const reinforcedH = new Uint8Array(horizCrease);
    for (let y = 2; y < h - 2; y++) {
      const row = y * w;
      for (let x = 3; x < w - 3; x++) {
        const i = row + x;
        const avgSpan = (
          horizCrease[i - 3] + horizCrease[i - 2] + horizCrease[i - 1] +
          horizCrease[i] +
          horizCrease[i + 1] + horizCrease[i + 2] + horizCrease[i + 3]
        ) / 7;
        if (avgSpan >= 14) {
          const boost = Math.min(255, Math.round(Math.max(horizCrease[i], avgSpan * 1.45)));
          reinforcedH[i] = boost;
          if (boost > rawEdge[i]) rawEdge[i] = boost;
        }
      }
    }
    horizCrease.set(reinforcedH);
  }

  const edgeMap = sealContourPinholes(rawEdge, w, h);

  // Integral Image (Summed-Area Table) ile O(1) hızda 11x11 yerel nesne detay yoğunluğu (Tablo/Saat Koruması)
  const objectDetail = new Uint8Array(n);
  if (w >= 12 && h >= 12) {
    const satW = w + 1;
    const sat = new Float64Array((w + 1) * (h + 1));
    for (let y = 1; y <= h; y++) {
      let rowSum = 0;
      const srcRow = (y - 1) * w;
      const dstRow = y * satW;
      const prevRow = (y - 1) * satW;
      for (let x = 1; x <= w; x++) {
        rowSum += fineEnergy[srcRow + x - 1];
        sat[dstRow + x] = sat[prevRow + x] + rowSum;
      }
    }
    const rad = 5; // 11x11 pencere
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - rad);
      const y1 = Math.min(h, y + rad + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - rad);
        const x1 = Math.min(w, x + rad + 1);
        const area = Math.max(1, (x1 - x0) * (y1 - y0));
        const sum = sat[y1 * satW + x1] - sat[y0 * satW + x1] - sat[y1 * satW + x0] + sat[y0 * satW + x0];
        const meanEnergy = (sum / area) * 1.45;
        objectDetail[y * w + x] = meanEnergy > 255 ? 255 : Math.round(meanEnergy);
      }
    }
  }

  return { edgeMap, horizCrease, objectDetail, sL, sA, sB };
}

/**
 * Geriye dönük uyumlu çok kanallı mimari kenar haritası (0–255).
 */
export function computeEdgeMap(rgba, w, h) {
  return analyzeArchitecturalPhoto(rgba, w, h).edgeMap;
}

/**
 * Kullanıcının çektiği Boyacı Bantlarını (tapeLines) ve Tablo/Saat Koruma Kutularını (shieldRects)
 * hızlı piksel maskelerine dönüştürür (tapeMask: 0/255, shieldMask: 0/255).
 */
export function rasterizeBarrierMasks(w, h, tapeLines = [], shieldRects = []) {
  const n = Math.max(1, w * h);
  const tapeMask = new Uint8Array(n);
  const shieldMask = new Uint8Array(n);

  // 1. Boyacı Bandı: 3px kalınlığında su geçirmez düz çizgi bariyeri
  if (Array.isArray(tapeLines)) {
    for (const ln of tapeLines) {
      if (!ln || typeof ln.x1 !== 'number') continue;
      const dx = ln.x2 - ln.x1;
      const dy = ln.y2 - ln.y1;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 1.5));
      const halfThick = Math.max(1, Math.round(ln.thickness || 2));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const cx = Math.round(ln.x1 + dx * t);
        const cy = Math.round(ln.y1 + dy * t);
        for (let oy = -halfThick; oy <= halfThick; oy++) {
          const py = cy + oy;
          if (py < 0 || py >= h) continue;
          const row = py * w;
          for (let ox = -halfThick; ox <= halfThick; ox++) {
            const px = cx + ox;
            if (px < 0 || px >= w) continue;
            tapeMask[row + px] = 255;
          }
        }
      }
    }
  }

  // 2. Tablo / Saat / Pencere Koruma Kalkanı: dikdörtgen içini tamamen boyaya kapatır
  if (Array.isArray(shieldRects)) {
    for (const rc of shieldRects) {
      if (!rc) continue;
      const x0 = Math.max(0, Math.floor(Math.min(rc.x1, rc.x2)));
      const x1 = Math.min(w - 1, Math.ceil(Math.max(rc.x1, rc.x2)));
      const y0 = Math.max(0, Math.floor(Math.min(rc.y1, rc.y2)));
      const y1 = Math.min(h - 1, Math.ceil(Math.max(rc.y1, rc.y2)));
      for (let y = y0; y <= y1; y++) {
        const row = y * w;
        for (let x = x0; x <= x1; x++) {
          shieldMask[row + x] = 255;
        }
      }
    }
  }

  return { tapeMask, shieldMask };
}

/**
 * Algısal L-A-B renk uzaklığı karesi.
 */
function opponentDistSq(L1, A1, B1, L2, A2, B2, lumWeight = 0.78, chromaWeight = 1.95) {
  const dL = (L1 - L2) * lumWeight;
  const dA = (A1 - A2) * chromaWeight;
  const dB = (B1 - B2) * chromaWeight;
  return dL * dL + dA * dA + dB * dB;
}

function perceptualDistSq(r1, g1, b1, r2, g2, b2) {
  const y1 = 0.299 * r1 + 0.587 * g1 + 0.114 * b1;
  const y2 = 0.299 * r2 + 0.587 * g2 + 0.114 * b2;
  const cb1 = -0.169 * r1 - 0.331 * g1 + 0.5 * b1;
  const cb2 = -0.169 * r2 - 0.331 * g2 + 0.5 * b2;
  const cr1 = 0.5 * r1 - 0.419 * g1 - 0.081 * b1;
  const cr2 = 0.5 * r2 - 0.419 * g2 - 0.081 * b2;
  const dy = (y1 - y2) * 0.82;
  const dcb = (cb1 - cb2) * 1.65;
  const dcr = (cr1 - cr2) * 1.65;
  return dy * dy + dcb * dcb + dcr * dcr;
}

/**
 * Mimari Kestirme, Süpürgelik, Tablo/Saat Korumalı & Boyacı Bandı Duyarlı Akıllı Yüzey Seçimi.
 * - Düz duvardaki yumuşak pencere ışığı gradyanını (adaptif adım takibiyle) kesintisiz boyar.
 * - Tavan kestirmesi, süpürgelik, duvar köşesi ve tablo/saat çerçevelerinde anında durur.
 * - surfaceMode === 'floor' iken ince parke/derz çizgilerini aşar ama süpürgelikten duvara tırmanmaz.
 */
export function smartEdgeFloodFill({
  origData,
  layerData,
  edgeMap,
  archAnalysis = null,
  tapeMask = null,
  shieldMask = null,
  surfaceMode = 'wall', // 'wall' | 'floor'
  protectObjects = true,
  w,
  h,
  startX,
  startY,
  targetRgb,
  floorTexData = null,
  tolerance = 20,
  edgeBarrier = 32,
  featherPx = 1,
}) {
  if (startX < 0 || startY < 0 || startX >= w || startY >= h) return 0;

  const startPos = startY * w + startX;
  if (shieldMask && shieldMask[startPos]) return 0;
  if (tapeMask && tapeMask[startPos]) return 0;

  const arch = archAnalysis || analyzeArchitecturalPhoto(origData, w, h);
  const edges = edgeMap || arch.edgeMap;
  const { horizCrease, objectDetail, sL, sA, sB } = arch;

  const seedL = sL[startPos];
  const seedA = sA[startPos];
  const seedB = sB[startPos];
  const seedDetail = objectDetail[startPos];

  // Duvar modunda yumuşak pencere gölgesine geniş zarf tanı (lumWeight düşük), ama renk kaymasına ve kestirme sıçramasına çok sıkı ol!
  const isFloor = surfaceMode === 'floor';
  const globalTol = tolerance * (isFloor ? 1.48 : 1.26);
  const globalTolSq = globalTol * globalTol;
  const lumWeightGlobal = isFloor ? 0.52 : 0.38; // Uzun duvardaki 50–65 birimlik yumuşak ışık/gölge geçişini kesmez
  const chromaWeightGlobal = isFloor ? 1.85 : 2.15;

  // 1px komşu adımı + 3px yönlü açıklık (JPEG bulanıklığındaki 2–3px yayılı tavan kestirmesini yakalayan kilit!)
  const maxStep = Math.max(4.2, tolerance * (isFloor ? 0.62 : 0.36));
  const stepTolSq = maxStep * maxStep;
  const spanStep = Math.max(6.8, tolerance * (isFloor ? 0.92 : 0.52));
  const spanTolSq = spanStep * spanStep;

  // Tıklanan nokta pürüzsüz bir duvar/tavan yüzeyiyse, yüksek detaylı nesnelere (tablo içi, saat kadranı) sızmayı engelle
  const objectGuardActive = protectObjects && !isFloor && seedDetail < 26;
  const objectDetailLimit = Math.max(38, seedDetail * 2.4 + 26);

  const mask = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  mask[startPos] = 255;
  queue[tail++] = startPos;

  let painted = 0;
  let minX = startX;
  let maxX = startX;
  let minY = startY;
  let maxY = startY;

  while (head < tail) {
    const pos = queue[head++];
    painted++;
    const cx = pos % w;
    const cy = (pos - cx) / w;
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;

    const cL = sL[pos];
    const cA = sA[pos];
    const cB = sB[pos];

    // k=0: sol, k=1: sağ, k=2: yukarı (tavan yönü), k=3: aşağı (zemin yönü)
    const dirs = [
      cx > 0 ? pos - 1 : -1,
      cx < w - 1 ? pos + 1 : -1,
      cy > 0 ? pos - w : -1,
      cy < h - 1 ? pos + w : -1,
    ];

    for (let k = 0; k < 4; k++) {
      const np = dirs[k];
      if (np < 0 || mask[np]) continue;
      if (tapeMask && tapeMask[np]) continue;
      if (shieldMask && shieldMask[np]) continue;

      const isVerticalMove = k >= 2;
      const isUpwardMove = k === 2;

      // Tavan kestirmesi ve süpürgelikte yatay kırılım varsa dikey geçiş bariyerini sıkılaştır
      let localBarrier = edgeBarrier;
      if (isVerticalMove && horizCrease[np] >= 16) {
        localBarrier = Math.round(edgeBarrier * (isFloor && isUpwardMove ? 0.52 : 0.62));
      }

      const nEdge = edges[np];
      let blockedByEdge = nEdge > localBarrier;
      let isPlankSeam = false;

      // Zemin modunda ince 1–2px parke/fayans derz çizgisi testi:
      // Çizginin 2–3px ötesi hâlâ aynı zemin rengindeyse bu süpürgelik/duvar değil parke derzidir; geçişe izin ver!
      if (isFloor) {
        const dxDir = k === 0 ? -1 : k === 1 ? 1 : 0;
        const dyDir = k === 2 ? -1 : k === 3 ? 1 : 0;
        for (let look = 2; look <= 3; look++) {
          const bx = cx + dxDir * look;
          const by = cy + dyDir * look;
          if (bx < 0 || bx >= w || by < 0 || by >= h) continue;
          const beyond = by * w + bx;
          if ((tapeMask && tapeMask[beyond]) || (shieldMask && shieldMask[beyond])) continue;
          const beyondSeedDist = opponentDistSq(sL[beyond], sA[beyond], sB[beyond], seedL, seedA, seedB, lumWeightGlobal, chromaWeightGlobal);
          const beyondCurDist = opponentDistSq(sL[beyond], sA[beyond], sB[beyond], cL, cA, cB, 0.85, 2.0);
          if (beyondSeedDist <= globalTolSq * 0.92 && beyondCurDist <= stepTolSq * 1.55) {
            isPlankSeam = true;
            blockedByEdge = false;
            break;
          }
        }
      }

      if (blockedByEdge) continue;

      // Tablo / Saat / Priz iç detay yoğunluğu koruması
      if (objectGuardActive && objectDetail[np] > objectDetailLimit && nEdge > localBarrier * 0.45) {
        continue;
      }

      const nL = sL[np];
      const nA = sA[np];
      const nB = sB[np];

      // 1. Genel yüzey zarfı kontrolü (ince parke derz çizgisinin tam üstündeyken esnet, derzden çıkınca tekrar sıkı tut)
      if (!isPlankSeam && opponentDistSq(nL, nA, nB, seedL, seedA, seedB, lumWeightGlobal, chromaWeightGlobal) > globalTolSq) {
        continue;
      }

      // 2. Sıkı komşu adımı kontrolü (zeminde derz pikseline girerken veya derzden bir sonraki parkeye çıkarken 2px gerideki parkeye bak)
      if (!isPlankSeam) {
        let bestStepDist = opponentDistSq(nL, nA, nB, cL, cA, cB, 0.92, 2.15);
        if (isFloor) {
          const backX = k === 0 ? cx + 1 : k === 1 ? cx - 1 : cx;
          const backY = k === 2 ? cy + 1 : k === 3 ? cy - 1 : cy;
          if (backX >= 0 && backX < w && backY >= 0 && backY < h) {
            const backPos = backY * w + backX;
            if (mask[backPos]) {
              const jumpDist = opponentDistSq(nL, nA, nB, sL[backPos], sA[backPos], sB[backPos], 0.92, 2.15);
              if (jumpDist < bestStepDist) bestStepDist = jumpDist;
            }
          }
        }
        if (bestStepDist > (isFloor ? stepTolSq * 1.65 : stepTolSq)) {
          continue;
        }
      }

      // 3. 3px yönlü geri-bakış kontrolü: JPEG bulanıklığında 2–3 piksele yayılmış tavan kestirmesini yakalar!
      if (!isFloor) {
        const backX = k === 0 ? cx + 2 : k === 1 ? cx - 2 : cx;
        const backY = k === 2 ? cy + 2 : k === 3 ? cy - 2 : cy;
        if (backX >= 0 && backX < w && backY >= 0 && backY < h) {
          const backPos = backY * w + backX;
          if (mask[backPos]) {
            const spanDist = opponentDistSq(nL, nA, nB, sL[backPos], sA[backPos], sB[backPos], 0.92, 2.15);
            if (spanDist > spanTolSq) continue;
          }
        }
      }

      mask[np] = 255;
      queue[tail++] = np;
    }
  }

  if (painted === 0) return 0;

  const pad = Math.max(2, featherPx + 1);
  const bx0 = Math.max(1, minX - pad);
  const bx1 = Math.min(w - 2, maxX + pad);
  const by0 = Math.max(1, minY - pad);
  const by1 = Math.min(h - 2, maxY + pad);

  // Yalnızca 1–2 piksellik mikro sıva beneklerini doldur (tablo, saat, priz gibi >4px boşluklara ASLA dokunma!)
  if (w >= 8 && h >= 8) {
    for (let y = by0; y <= by1; y++) {
      const row = y * w;
      for (let x = bx0; x <= bx1; x++) {
        const p = row + x;
        if (mask[p]) continue;
        if ((tapeMask && tapeMask[p]) || (shieldMask && shieldMask[p])) continue;
        const surrounded =
          (mask[p - 1] ? 1 : 0) + (mask[p + 1] ? 1 : 0) +
          (mask[p - w] ? 1 : 0) + (mask[p + w] ? 1 : 0) +
          (mask[p - w - 1] ? 1 : 0) + (mask[p - w + 1] ? 1 : 0) +
          (mask[p + w - 1] ? 1 : 0) + (mask[p + w + 1] ? 1 : 0);
        if (surrounded >= 7 && edges[p] <= edgeBarrier) {
          mask[p] = 255;
        }
      }
    }
  }

  // Kenar-duyarlı (bilateral) anti-aliasing: Boyacı bandı veya keskin kestirme çizgisinin ötesine ASLA taşmaz
  const softMask = new Uint8Array(mask);
  if (featherPx > 0) {
    const rad = Math.min(2, Math.max(1, Math.round(featherPx)));
    for (let y = by0; y <= by1; y++) {
      const row = y * w;
      for (let x = bx0; x <= bx1; x++) {
        const p = row + x;
        if ((tapeMask && tapeMask[p]) || (shieldMask && shieldMask[p])) {
          softMask[p] = 0;
          continue;
        }
        const center = mask[p];
        if (center === 0 && edges[p] > edgeBarrier * 0.85) {
          // Keskin kenarın dış tarafına boya sızdırma (sıfır halo!)
          softMask[p] = 0;
          continue;
        }
        const hasDiff =
          mask[p - 1] !== center || mask[p + 1] !== center ||
          mask[p - w] !== center || mask[p + w] !== center;
        if (!hasDiff) continue;

        let acc = 0;
        let wSum = 0;
        const cL = sL[p];
        for (let dy = -rad; dy <= rad; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          const nrow = ny * w;
          for (let dx = -rad; dx <= rad; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            const np = nrow + nx;
            if ((tapeMask && tapeMask[np]) || (shieldMask && shieldMask[np])) continue;
            const sim = Math.abs(sL[np] - cL) < 14 ? 1.0 : 0.2;
            acc += mask[np] * sim;
            wSum += sim;
          }
        }
        softMask[p] = wSum > 0 ? Math.round(acc / wSum) : center;
      }
    }
  }

  const [tr, tg, tb] = targetRgb;
  for (let y = Math.max(0, minY - 1); y <= Math.min(h - 1, maxY + 1); y++) {
    const row = y * w;
    for (let x = Math.max(0, minX - 1); x <= Math.min(w - 1, maxX + 1); x++) {
      const p = row + x;
      if ((tapeMask && tapeMask[p]) || (shieldMask && shieldMask[p])) continue;
      const a = softMask[p];
      if (a <= 8) continue;
      const pi = p * 4;
      const prevA = layerData[pi + 3];
      const nextA = Math.max(prevA, a);
      const blend = a / 255;
      const srcR = floorTexData ? floorTexData[pi] : tr;
      const srcG = floorTexData ? floorTexData[pi + 1] : tg;
      const srcB = floorTexData ? floorTexData[pi + 2] : tb;
      if (prevA === 0) {
        layerData[pi] = srcR;
        layerData[pi + 1] = srcG;
        layerData[pi + 2] = srcB;
      } else {
        layerData[pi] = Math.round(layerData[pi] * (1 - blend) + srcR * blend);
        layerData[pi + 1] = Math.round(layerData[pi + 1] * (1 - blend) + srcG * blend);
        layerData[pi + 2] = Math.round(layerData[pi + 2] * (1 - blend) + srcB * blend);
      }
      layerData[pi + 3] = nextA;
    }
  }

  return painted;
}

/**
 * Yumuşak, Kenar Korumalı & Boyacı Bandı / Nesne Kalkanı Duyarlı Kestirme Fırçası ve Silgi.
 * Boyacı bandının olduğu yerde fırça merkeziyle piksel arasında bant varsa karşı tarafa boya geçirmez!
 */
export function paintSmartBrush({
  origData,
  layerData,
  edgeMap,
  tapeMask = null,
  shieldMask = null,
  w,
  h,
  x,
  y,
  radius = 24,
  hardness = 0.65,
  edgeProtect = true,
  tolerance = 26,
  isEraser = false,
  targetRgb = [137, 160, 131],
  floorTexData = null,
  seedRgb = null,
}) {
  const r = Math.max(2, Math.round(radius));
  const rSq = r * r;
  const x0 = Math.max(0, x - r);
  const x1 = Math.min(w - 1, x + r);
  const y0 = Math.max(0, y - r);
  const y1 = Math.min(h - 1, y + r);

  const seed = seedRgb || (() => {
    const ci = (Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4;
    return [origData[ci], origData[ci + 1], origData[ci + 2]];
  })();
  const tolSq = (tolerance * 1.25) * (tolerance * 1.25);
  const softStart = Math.max(0.05, Math.min(0.98, hardness));
  const [tr, tg, tb] = targetRgb;

  // Fırça merkezinden hedef piksele giderken boyacı bandı kesiyor mu kontrolü (bant arkasına fırça taşmasını engeller!)
  const crossesTape = (tx, ty) => {
    if (!tapeMask) return false;
    const steps = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y)));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const sx = Math.round(x + (tx - x) * t);
      const sy = Math.round(y + (ty - y) * t);
      if (sx >= 0 && sx < w && sy >= 0 && sy < h && tapeMask[sy * w + sx]) {
        return true;
      }
    }
    return false;
  };

  let affected = 0;
  for (let py = y0; py <= y1; py++) {
    const row = py * w;
    for (let px = x0; px <= x1; px++) {
      const dx = px - x;
      const dy = py - y;
      const dSq = dx * dx + dy * dy;
      if (dSq > rSq) continue;

      const p = row + px;
      if (!isEraser && shieldMask && shieldMask[p]) continue;
      if (!isEraser && tapeMask && (tapeMask[p] || crossesTape(px, py))) continue;

      const distNorm = Math.sqrt(dSq) / r;
      let falloff = 1.0;
      if (distNorm > softStart) {
        const t = (distNorm - softStart) / Math.max(0.02, 1 - softStart);
        falloff = Math.max(0, 1 - t * t * (3 - 2 * t));
      }

      const pi = p * 4;

      if (edgeProtect && !isEraser) {
        const cDist = perceptualDistSq(origData[pi], origData[pi + 1], origData[pi + 2], seed[0], seed[1], seed[2]);
        if (cDist > tolSq) continue;
        const simWeight = 1 - (cDist / tolSq) * 0.65;
        // Piksel rengi hâlâ tıklanan duvar rengiyle birebir aynıysa (cDist çok küçük), mobilya kenarına sıfıra kadar boya!
        const edgePenalty = cDist > tolSq * 0.12 && edgeMap && edgeMap[p] > 48 ? 0.18 : 1.0;
        falloff *= simWeight * edgePenalty;
      }

      if (falloff <= 0.01) continue;
      affected++;

      if (isEraser) {
        const curA = layerData[pi + 3];
        const nextA = Math.max(0, Math.round(curA * (1 - falloff)));
        layerData[pi + 3] = nextA;
      } else {
        const srcR = floorTexData ? floorTexData[pi] : tr;
        const srcG = floorTexData ? floorTexData[pi + 1] : tg;
        const srcB = floorTexData ? floorTexData[pi + 2] : tb;
        const addA = Math.round(falloff * 255);
        const prevA = layerData[pi + 3];
        if (prevA === 0) {
          layerData[pi] = srcR;
          layerData[pi + 1] = srcG;
          layerData[pi + 2] = srcB;
          layerData[pi + 3] = addA;
        } else {
          layerData[pi] = Math.round(layerData[pi] * (1 - falloff) + srcR * falloff);
          layerData[pi + 1] = Math.round(layerData[pi + 1] * (1 - falloff) + srcG * falloff);
          layerData[pi + 2] = Math.round(layerData[pi + 2] * (1 - falloff) + srcB * falloff);
          layerData[pi + 3] = Math.min(255, Math.max(prevA, addA));
        }
      }
    }
  }
  return affected;
}

/**
 * Düz Kenarlı Mimari Çokgen / Dikdörtgen Maske Boyama veya Silme (Koruma Kalkanı Duyarlı).
 */
export function fillPolygonMask({
  layerData,
  shieldMask = null,
  w,
  h,
  points,
  isEraser = false,
  targetRgb = [137, 160, 131],
  floorTexData = null,
}) {
  if (!Array.isArray(points) || points.length < 3) return 0;

  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  for (const pt of points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  const bx0 = Math.max(0, Math.floor(minX) - 1);
  const bx1 = Math.min(w - 1, Math.ceil(maxX) + 1);
  const by0 = Math.max(0, Math.floor(minY) - 1);
  const by1 = Math.min(h - 1, Math.ceil(maxY) + 1);

  const insidePoly = (px, py) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const xi = points[i].x;
      const yi = points[i].y;
      const xj = points[j].x;
      const yj = points[j].y;
      const intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-6) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const [tr, tg, tb] = targetRgb;
  let painted = 0;
  for (let y = by0; y <= by1; y++) {
    const row = y * w;
    for (let x = bx0; x <= bx1; x++) {
      const p = row + x;
      if (!isEraser && shieldMask && shieldMask[p]) continue;
      let hits = 0;
      if (insidePoly(x + 0.25, y + 0.25)) hits++;
      if (insidePoly(x + 0.75, y + 0.25)) hits++;
      if (insidePoly(x + 0.25, y + 0.75)) hits++;
      if (insidePoly(x + 0.75, y + 0.75)) hits++;
      if (hits === 0) continue;
      painted++;
      const cov = hits / 4;
      const pi = p * 4;
      if (isEraser) {
        layerData[pi + 3] = Math.max(0, Math.round(layerData[pi + 3] * (1 - cov)));
      } else {
        const srcR = floorTexData ? floorTexData[pi] : tr;
        const srcG = floorTexData ? floorTexData[pi + 1] : tg;
        const srcB = floorTexData ? floorTexData[pi + 2] : tb;
        const a = Math.round(cov * 255);
        layerData[pi] = Math.round(layerData[pi] * (1 - cov) + srcR * cov);
        layerData[pi + 1] = Math.round(layerData[pi + 1] * (1 - cov) + srcG * cov);
        layerData[pi + 2] = Math.round(layerData[pi + 2] * (1 - cov) + srcB * cov);
        layerData[pi + 3] = Math.max(layerData[pi + 3], a);
      }
    }
  }
  return painted;
}

/**
 * Bir dikdörtgen bölgedeki mevcut boyayı anında temizler (Tablo / Saat Koruma Kalkanı çizildiğinde).
 */
export function clearRectPaint(layerData, w, h, rect) {
  if (!layerData || !rect) return 0;
  const x0 = Math.max(0, Math.floor(Math.min(rect.x1, rect.x2)));
  const x1 = Math.min(w - 1, Math.ceil(Math.max(rect.x1, rect.x2)));
  const y0 = Math.max(0, Math.floor(Math.min(rect.y1, rect.y2)));
  const y1 = Math.min(h - 1, Math.ceil(Math.max(rect.y1, rect.y2)));
  let cleared = 0;
  for (let y = y0; y <= y1; y++) {
    const row = y * w;
    for (let x = x0; x <= x1; x++) {
      const pi = (row + x) * 4;
      if (layerData[pi + 3] > 0) {
        layerData[pi + 3] = 0;
        cleared++;
      }
    }
  }
  return cleared;
}

/**
 * Gerçekçi Gölge, Doku ve True-RAL Kroma Korumalı Fotoğraf Boya Birleştirici.
 */
export function compositeTrueRalPhoto({
  origData,
  layerData,
  shieldMask = null,
  outData,
  w,
  h,
  opacity = 0.88,
  sheen = 'eggshell',
  compareMode = false,
  splitX = -1,
}) {
  const sheenSpec = sheen === 'satin' ? 0.16 : sheen === 'matte' ? 0.02 : 0.08;
  for (let y = 0; y < h; y++) {
    const rowOffset = y * w;
    for (let x = 0; x < w; x++) {
      const p = rowOffset + x;
      const i = p * 4;
      const r0 = origData[i];
      const g0 = origData[i + 1];
      const b0 = origData[i + 2];
      const aPaint = shieldMask && shieldMask[p] ? 0 : layerData[i + 3];

      if (aPaint > 0 && (!compareMode || x >= splitX)) {
        const lum = (0.299 * r0 + 0.587 * g0 + 0.114 * b0) / 255;
        const pr = layerData[i];
        const pg = layerData[i + 1];
        const pb = layerData[i + 2];
        const chroma = (Math.max(pr, pg, pb) - Math.min(pr, pg, pb)) / 255;

        const shadeBase = Math.min(1.16, Math.max(0.24, lum * 1.08 + 0.08));
        const highlightLift = Math.max(0, lum - 0.78) * sheenSpec * 255 * (1 - chroma * 0.45);

        const tr = Math.min(255, pr * shadeBase + highlightLift);
        const tg = Math.min(255, pg * shadeBase + highlightLift);
        const tb = Math.min(255, pb * shadeBase + highlightLift);

        const alpha = (aPaint / 255) * opacity;
        outData[i] = Math.round(r0 * (1 - alpha) + tr * alpha);
        outData[i + 1] = Math.round(g0 * (1 - alpha) + tg * alpha);
        outData[i + 2] = Math.round(b0 * (1 - alpha) + tb * alpha);
        outData[i + 3] = 255;
      } else {
        outData[i] = r0;
        outData[i + 1] = g0;
        outData[i + 2] = b0;
        outData[i + 3] = 255;
      }
    }
  }
}

/**
 * 2x Süper Çözünürlük + Kenar Korumalı Gürültü Azaltma + Mikro-Kontrast + Halo-Free Unsharp Mask
 */
export function enhancePixelsAiHd(rgba, w, h, { sharpness = 0.68, clarity = 0.24, denoise = 0.22 } = {}) {
  const out = new Uint8ClampedArray(rgba.length);
  const blur3 = new Float32Array(w * h * 3);

  for (let y = 0; y < h; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < w - 1 ? x + 1 : w - 1;

      const idx00 = (ym * w + xm) * 4;
      const idx01 = (ym * w + x) * 4;
      const idx02 = (ym * w + xp) * 4;
      const idx10 = (y * w + xm) * 4;
      const idx11 = (y * w + x) * 4;
      const idx12 = (y * w + xp) * 4;
      const idx20 = (yp * w + xm) * 4;
      const idx21 = (yp * w + x) * 4;
      const idx22 = (yp * w + xp) * 4;

      const bIdx = (y * w + x) * 3;
      for (let c = 0; c < 3; c++) {
        blur3[bIdx + c] = (
          rgba[idx00 + c] + 2 * rgba[idx01 + c] + rgba[idx02 + c] +
          2 * rgba[idx10 + c] + 4 * rgba[idx11 + c] + 2 * rgba[idx12 + c] +
          rgba[idx20 + c] + 2 * rgba[idx21 + c] + rgba[idx22 + c]
        ) / 16;
      }
    }
  }

  const sharpGain = Math.max(0, Math.min(1.4, sharpness)) * 1.35;
  const clarityGain = Math.max(0, Math.min(0.6, clarity));
  const denoiseAmt = Math.max(0, Math.min(0.5, denoise));

  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    const bIdx = p * 3;
    const dr = rgba[i] - blur3[bIdx];
    const dg = rgba[i + 1] - blur3[bIdx + 1];
    const db = rgba[i + 2] - blur3[bIdx + 2];
    const detailMag = Math.abs(dr) + Math.abs(dg) + Math.abs(db);

    for (let c = 0; c < 3; c++) {
      const orig = rgba[i + c];
      const bl = blur3[bIdx + c];
      const diff = orig - bl;

      let val;
      if (detailMag < 14) {
        val = orig * (1 - denoiseAmt) + bl * denoiseAmt;
      } else {
        const clampedDiff = Math.max(-38, Math.min(38, diff));
        val = orig + clampedDiff * sharpGain;
      }

      if (clarityGain > 0.01) {
        const norm = val / 255;
        const sCurve = norm + clarityGain * 0.22 * Math.sin(Math.PI * (2 * norm - 1)) * (norm * (1 - norm) * 4);
        val = sCurve * 255;
      }

      out[i + c] = val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
    }
    out[i + 3] = rgba[i + 3];
  }

  return out;
}

export function computeEnhancedDimensions(srcW, srcH, scale = 2, maxEdge = 2400) {
  const safeW = Math.max(1, Math.round(srcW || 1));
  const safeH = Math.max(1, Math.round(srcH || 1));
  const desiredMax = Math.max(safeW, safeH) * Math.max(1, scale);
  const effScale = desiredMax > maxEdge ? maxEdge / Math.max(safeW, safeH) : Math.max(1, scale);
  return {
    width: Math.max(1, Math.round(safeW * effScale)),
    height: Math.max(1, Math.round(safeH * effScale)),
    scale: +effScale.toFixed(2),
  };
}

export function enhancePhotoAiHd(sourceCanvas, opts = {}) {
  if (!sourceCanvas || !sourceCanvas.width || !sourceCanvas.height) return null;
  const { width, height, scale } = computeEnhancedDimensions(
    sourceCanvas.width,
    sourceCanvas.height,
    opts.scale ?? 2,
    opts.maxEdge ?? 2400
  );

  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const ctx = outCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, 0, 0, width, height);

  const imgData = ctx.getImageData(0, 0, width, height);
  const enhanced = enhancePixelsAiHd(imgData.data, width, height, opts);
  imgData.data.set(enhanced);
  ctx.putImageData(imgData, 0, 0);

  return {
    canvas: outCanvas,
    dataUrl: outCanvas.toDataURL('image/png'),
    width,
    height,
    scale,
  };
}
