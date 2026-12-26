// LAZIM Fotoğraftan Yenile — Ultra İnce İşçilik Maskeleme & 2x AI/HD Netleştirme Motoru

/**
 * Sobel parlaklık gradyan kenar haritası (0–255).
 * Süpürgelik, kapı kasası, tablo ve mobilya silüetlerini algılayıp boyanın taşmasını önler.
 */
export function computeEdgeMap(rgba, w, h) {
  const lum = new Float32Array(w * h);
  for (let i = 0, p = 0; i < lum.length; i++, p += 4) {
    lum[i] = 0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2];
  }
  const edge = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const idx = row + x;
      const gx =
        -lum[idx - w - 1] + lum[idx - w + 1] -
        2 * lum[idx - 1] + 2 * lum[idx + 1] -
        lum[idx + w - 1] + lum[idx + w + 1];
      const gy =
        -lum[idx - w - 1] - 2 * lum[idx - w] - lum[idx - w + 1] +
        lum[idx + w - 1] + 2 * lum[idx + w] + lum[idx + w + 1];
      const mag = Math.sqrt(gx * gx + gy * gy) * 0.35;
      edge[idx] = mag > 255 ? 255 : Math.round(mag);
    }
  }
  return edge;
}

/**
 * Algısal renk uzaklığı (parlaklık gölge geçişlerine daha toleranslı, renk/ton değişimine daha hassas).
 */
function perceptualDistSq(r1, g1, b1, r2, g2, b2) {
  const y1 = 0.299 * r1 + 0.587 * g1 + 0.114 * b1;
  const y2 = 0.299 * r2 + 0.587 * g2 + 0.114 * b2;
  const cb1 = -0.169 * r1 - 0.331 * g1 + 0.5 * b1;
  const cb2 = -0.169 * r2 - 0.331 * g2 + 0.5 * b2;
  const cr1 = 0.5 * r1 - 0.419 * g1 - 0.081 * b1;
  const cr2 = 0.5 * r2 - 0.419 * g2 - 0.081 * b2;
  const dy = (y1 - y2) * 0.82;
  const dcb = (cb1 - cb2) * 1.45;
  const dcr = (cr1 - cr2) * 1.45;
  return dy * dy + dcb * dcb + dcr * dcr;
}

/**
 * Kenar-Duyarlı Akıllı Alan Seçimi + 2px Kenar Yumuşatma (Anti-Aliased Feathering).
 */
export function smartEdgeFloodFill({
  origData,
  layerData,
  edgeMap,
  w,
  h,
  startX,
  startY,
  targetRgb,
  floorTexData = null,
  tolerance = 28,
  edgeBarrier = 42,
  featherPx = 2,
}) {
  if (startX < 0 || startY < 0 || startX >= w || startY >= h) return 0;
  const edges = edgeMap || computeEdgeMap(origData, w, h);

  const startPos = startY * w + startX;
  const sIdx = startPos * 4;
  const sr = origData[sIdx];
  const sg = origData[sIdx + 1];
  const sb = origData[sIdx + 2];

  const tolSq = (tolerance * 1.55) * (tolerance * 1.55);
  const stepTolSq = (tolerance * 0.92) * (tolerance * 0.92);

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

    const pi = pos * 4;
    const cr = origData[pi];
    const cg = origData[pi + 1];
    const cb = origData[pi + 2];

    const neighbors = [
      cx > 0 ? pos - 1 : -1,
      cx < w - 1 ? pos + 1 : -1,
      cy > 0 ? pos - w : -1,
      cy < h - 1 ? pos + w : -1,
    ];

    for (let k = 0; k < 4; k++) {
      const np = neighbors[k];
      if (np < 0 || mask[np]) continue;
      if (edges[np] > edgeBarrier) continue;
      const ni = np * 4;
      const nr = origData[ni];
      const ng = origData[ni + 1];
      const nb = origData[ni + 2];

      if (perceptualDistSq(nr, ng, nb, sr, sg, sb) > tolSq) continue;
      if (perceptualDistSq(nr, ng, nb, cr, cg, cb) > stepTolSq) continue;

      mask[np] = 255;
      queue[tail++] = np;
    }
  }

  if (painted === 0) return 0;

  // Küçük 1px gürültü deliklerini kapat (morphological close on bounding box) + pürüzsüz kenar yumuşatma
  const pad = Math.max(2, featherPx + 1);
  const bx0 = Math.max(1, minX - pad);
  const bx1 = Math.min(w - 2, maxX + pad);
  const by0 = Math.max(1, minY - pad);
  const by1 = Math.min(h - 2, maxY + pad);

  const softMask = new Uint8Array(mask);
  if (featherPx > 0) {
    const rad = Math.min(3, Math.max(1, Math.round(featherPx)));
    for (let y = by0; y <= by1; y++) {
      const row = y * w;
      for (let x = bx0; x <= bx1; x++) {
        const p = row + x;
        const center = mask[p];
        // Yalnızca kenar komşularında yumuşat (iç pikseller tam 255 kalsın)
        const hasDiff =
          mask[p - 1] !== center || mask[p + 1] !== center ||
          mask[p - w] !== center || mask[p + w] !== center;
        if (!hasDiff) continue;
        let acc = 0;
        let cnt = 0;
        for (let dy = -rad; dy <= rad; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          const nrow = ny * w;
          for (let dx = -rad; dx <= rad; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            acc += mask[nrow + nx];
            cnt++;
          }
        }
        softMask[p] = Math.round(acc / Math.max(1, cnt));
      }
    }
  }

  const [tr, tg, tb] = targetRgb;
  for (let y = by0; y <= by1; y++) {
    const row = y * w;
    for (let x = bx0; x <= bx1; x++) {
      const p = row + x;
      const a = softMask[p];
      if (a <= 6) continue;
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
 * Yumuşak & Kenar Korumalı Akıllı Fırça / Silgi.
 * edgeProtect = true iken fırça darbesinin başladığı yüzey rengine benzer pikselleri boyar,
 * kapı kasası / mobilya / süpürgelik kenarlarına taşmaz.
 */
export function paintSmartBrush({
  origData,
  layerData,
  edgeMap,
  w,
  h,
  x,
  y,
  radius = 24,
  hardness = 0.65,
  edgeProtect = true,
  tolerance = 32,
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
  const tolSq = (tolerance * 1.45) * (tolerance * 1.45);
  const softStart = Math.max(0.05, Math.min(0.98, hardness));
  const [tr, tg, tb] = targetRgb;

  let affected = 0;
  for (let py = y0; py <= y1; py++) {
    const row = py * w;
    for (let px = x0; px <= x1; px++) {
      const dx = px - x;
      const dy = py - y;
      const dSq = dx * dx + dy * dy;
      if (dSq > rSq) continue;

      const distNorm = Math.sqrt(dSq) / r;
      let falloff = 1.0;
      if (distNorm > softStart) {
        const t = (distNorm - softStart) / Math.max(0.02, 1 - softStart);
        falloff = Math.max(0, 1 - t * t * (3 - 2 * t)); // smoothstep
      }

      const p = row + px;
      const pi = p * 4;

      if (edgeProtect && !isEraser) {
        const cDist = perceptualDistSq(origData[pi], origData[pi + 1], origData[pi + 2], seed[0], seed[1], seed[2]);
        if (cDist > tolSq) continue;
        const simWeight = 1 - (cDist / tolSq) * 0.65;
        const edgePenalty = edgeMap && edgeMap[p] > 55 ? 0.3 : 1.0;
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
 * Düz Kenarlı Mimari Çokgen (Cetvel) Maske Boyama / Silme.
 * Süpürgelik, tavan köşesi, pencere kasası boyunca jilet keskinliğinde pürüzsüz boyama sağlar.
 */
export function fillPolygonMask({
  layerData,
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

  // 2x2 alt-piksel anti-aliasing ile tırtıksız düz mimari çizgiler
  const [tr, tg, tb] = targetRgb;
  let painted = 0;
  for (let y = by0; y <= by1; y++) {
    const row = y * w;
    for (let x = bx0; x <= bx1; x++) {
      let hits = 0;
      if (insidePoly(x + 0.25, y + 0.25)) hits++;
      if (insidePoly(x + 0.75, y + 0.25)) hits++;
      if (insidePoly(x + 0.25, y + 0.75)) hits++;
      if (insidePoly(x + 0.75, y + 0.75)) hits++;
      if (hits === 0) continue;
      painted++;
      const cov = hits / 4;
      const pi = (row + x) * 4;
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
 * Gerçekçi Gölge, Doku ve True-RAL Kroma Korumalı Fotoğraf Boya Birleştirici.
 */
export function compositeTrueRalPhoto({
  origData,
  layerData,
  outData,
  w,
  h,
  opacity = 0.88,
  sheen = 'eggshell', // 'matte' | 'eggshell' | 'satin'
  compareMode = false,
  splitX = -1,
}) {
  const sheenSpec = sheen === 'satin' ? 0.16 : sheen === 'matte' ? 0.02 : 0.08;
  for (let y = 0; y < h; y++) {
    const rowOffset = y * w;
    for (let x = 0; x < w; x++) {
      const i = (rowOffset + x) * 4;
      const r0 = origData[i];
      const g0 = origData[i + 1];
      const b0 = origData[i + 2];
      const aPaint = layerData[i + 3];

      if (aPaint > 0 && (!compareMode || x >= splitX)) {
        const lum = (0.299 * r0 + 0.587 * g0 + 0.114 * b0) / 255;
        // Orijinal gölge-ışık kontrastını ve duvar dokusunu korurken doygun RAL rengini soldurmaz
        const pr = layerData[i];
        const pg = layerData[i + 1];
        const pb = layerData[i + 2];
        const chroma = (Math.max(pr, pg, pb) - Math.min(pr, pg, pb)) / 255;

        // Koyu köşelerde gölgeyi koru, parlak alanlarda True-RAL kroma patlamasını önle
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
 * (Güvenli bellek tavanı: max 2400px uzun kenar; saf piksel tamponu üzerinde de birim test edilebilir).
 */
export function enhancePixelsAiHd(rgba, w, h, { sharpness = 0.68, clarity = 0.24, denoise = 0.22 } = {}) {
  const out = new Uint8ClampedArray(rgba.length);
  const blur3 = new Float32Array(w * h * 3);

  // 1. 3x3 Gaussian yumuşatma tamponu (hem kenar korumalı denoise hem unsharp mask için)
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

  // 2. Kenar korumalı denoise + Halo-Free Unsharp Mask + Lokal Mikro-Kontrast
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

      // Düşük genlikli kumlanmayı temizle, gerçek kenarları keskinleştir (halo sınırıyla)
      let val;
      if (detailMag < 14) {
        val = orig * (1 - denoiseAmt) + bl * denoiseAmt;
      } else {
        const clampedDiff = Math.max(-38, Math.min(38, diff));
        val = orig + clampedDiff * sharpGain;
      }

      // Hafif S-eğrisi mikro-kontrast (stüdyo netliği)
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
