import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { clampItemToRoom, getRotatedHalfExtents } from '../src/components/studio/studioBounds.js';
import {
  computeEdgeMap,
  analyzeArchitecturalPhoto,
  rasterizeBarrierMasks,
  clearRectPaint,
  smartEdgeFloodFill,
  paintSmartBrush,
  fillPolygonMask,
  compositeTrueRalPhoto,
  enhancePixelsAiHd,
  computeEnhancedDimensions,
} from '../src/components/studio/photoEnhanceEngine.js';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('Cloud sync fix: studioDesignsService uses real user_studio_projects columns (user_id, layouts_3d, studio_config) and per-user cache', () => {
  const src = read('src/services/studioDesignsService.js');
  assert.doesNotMatch(src, /owner_id/, 'Must NOT query nonexistent owner_id column');
  assert.doesNotMatch(src, /studio_3d_data/, 'Must NOT query nonexistent studio_3d_data column');
  assert.match(src, /\.eq\('user_id',\s*user\.id\)/, 'Must filter by real user_id column matching RLS');
  assert.match(src, /layouts_3d/, 'Must persist 3D designs in real layouts_3d jsonb column');
  assert.match(src, /studio_config/, 'Must populate real studio_config jsonb column');
  assert.match(src, /USER_STORAGE_PREFIX/, 'Must scope local cache per signed-in user');
  assert.match(src, /unsyncedLocal/, 'Must auto-sync previously local-only PC designs to Supabase');
});

test('3D bounds fix: rotated sofa never penetrates walls and wallArt snaps flush with zero gap', () => {
  const room = { width: 6.8, depth: 5.4 };
  const sofaMeta = { type: 'sofa', size: [2.25, 0.84, 0.96] };

  // Dragging sofa far past right wall (+X) at 0° rotation
  const c0 = clampItemToRoom({ type: 'sofa', x: 5.0, z: 0, rot: 0, scale: 1 }, sofaMeta, room);
  const ext0 = getRotatedHalfExtents(sofaMeta, 1, 0);
  assert.ok(c0.x + ext0.halfX <= room.width / 2 - 0.015, `Sofa right edge ${c0.x + ext0.halfX} clipped past ${room.width / 2}`);

  // Rotating sofa 90° near back wall (-Z)
  const c90 = clampItemToRoom({ type: 'sofa', x: 0, z: -5.0, rot: Math.PI / 2, scale: 1 }, sofaMeta, room);
  const ext90 = getRotatedHalfExtents(sofaMeta, 1, Math.PI / 2);
  assert.ok(c90.z - ext90.halfZ >= -room.depth / 2 + 0.015, `Rotated sofa back edge ${c90.z - ext90.halfZ} clipped past ${-room.depth / 2}`);

  // Wall-mounted painting (wallArt) must sit flush on back wall (no 31 cm floating gap!)
  const artMeta = { type: 'wallArt', size: [1.1, 0.85, 0.05], wallMount: true };
  const art = clampItemToRoom({ type: 'wallArt', x: 0, z: -2.66, rot: 0, scale: 1 }, artMeta, room);
  const gapFromBackWall = Math.abs(art.z - (-room.depth / 2));
  assert.ok(gapFromBackWall <= 0.035, `Expected flush wallArt (~0.029m), got ${gapFromBackWall}m gap`);
  assert.equal(art.rot, 0);

  // Resizing room to 8.5x6.5 keeps wallArt glued to the expanded back wall
  const resizedArt = clampItemToRoom({ type: 'wallArt', x: 0, z: art.z, rot: 0, scale: 1 }, artMeta, { width: 8.5, depth: 6.5 });
  assert.ok(Math.abs(resizedArt.z - (-3.25)) <= 0.035, 'wallArt must track resized wall flush');
});

test('3D toolbar declutter: single-row clean bar with light/tools dropdowns and no Alışveriş Listesi', () => {
  const src = read('src/components/studio/ProStudio3D.jsx');
  assert.match(src, /lz-pro3d-toolbar-clean/, 'Expected decluttered toolbar class');
  assert.match(src, /aria-label="Işık Modları"/, 'Expected clean light modes dropdown menu');
  assert.match(src, /aria-label="Stüdyo Araçları"/, 'Expected clean studio tools dropdown menu');
  assert.match(src, /refreshSavedDesigns/, 'Expected cloud refresh when opening Tasarımlarım');
  assert.doesNotMatch(src, /Alışveriş Listesi/, 'Out-of-scope Alışveriş Listesi button must be removed from 3D toolbar');
});

test('Photo Redesign ultra craftsmanship & 2x AI/HD enhancement engine works accurately', () => {
  // Synthetic 20x10 image: left half white wall (240), right half dark sofa (30)
  const w = 20;
  const h = 10;
  const orig = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const v = x < 10 ? 240 : 30;
      orig[i] = v; orig[i + 1] = v; orig[i + 2] = v; orig[i + 3] = 255;
    }
  }
  const edges = computeEdgeMap(orig, w, h);
  assert.ok(edges[5 * w + 10] > 40, 'Sobel edge map must detect strong wall-to-sofa boundary');

  const layer = new Uint8ClampedArray(w * h * 4);
  const painted = smartEdgeFloodFill({
    origData: orig,
    layerData: layer,
    edgeMap: edges,
    w,
    h,
    startX: 3,
    startY: 5,
    targetRgb: [0, 181, 26],
    tolerance: 28,
    edgeBarrier: 38,
    featherPx: 1,
  });
  assert.ok(painted > 40, 'Flood fill must paint left wall');
  assert.equal(layer[(5 * w + 15) * 4 + 3], 0, 'Sobel barrier must prevent paint from spilling onto dark sofa');

  // Smart brush with edgeProtect must not spill onto dark sofa
  const brushLayer = new Uint8ClampedArray(w * h * 4);
  paintSmartBrush({
    origData: orig,
    layerData: brushLayer,
    edgeMap: edges,
    w,
    h,
    x: 8,
    y: 5,
    radius: 5,
    hardness: 0.6,
    edgeProtect: true,
    targetRgb: [0, 181, 26],
    seedRgb: [240, 240, 240],
  });
  assert.ok(brushLayer[(5 * w + 7) * 4 + 3] > 180, 'Brush must paint wall pixel');
  assert.equal(brushLayer[(5 * w + 12) * 4 + 3], 0, 'Edge-protected brush must not spill onto sofa');

  // Polygon mask straight fill
  const polyLayer = new Uint8ClampedArray(w * h * 4);
  const polyCount = fillPolygonMask({
    layerData: polyLayer,
    w,
    h,
    points: [{ x: 2, y: 2 }, { x: 8, y: 2 }, { x: 8, y: 8 }, { x: 2, y: 8 }],
    targetRgb: [0, 181, 26],
  });
  assert.ok(polyCount >= 36, 'Polygon mask must fill rectangle cleanly');
  assert.equal(polyLayer[(5 * w + 5) * 4 + 1], 181);

  // True-RAL composite + AI HD pixel sharpening + 2x dimension cap
  const out = new Uint8ClampedArray(w * h * 4);
  compositeTrueRalPhoto({ origData: orig, layerData: polyLayer, outData: out, w, h, opacity: 0.9, sheen: 'eggshell' });
  assert.ok(out[(5 * w + 5) * 4 + 1] > 140, 'Composite must keep RAL 6038 vivid green');

  const enhanced = enhancePixelsAiHd(out, w, h, { sharpness: 0.75, clarity: 0.25, denoise: 0.2 });
  assert.equal(enhanced.length, out.length);

  const d1 = computeEnhancedDimensions(1100, 700, 2, 2400);
  assert.deepEqual(d1, { width: 2200, height: 1400, scale: 2 });
  const dCap = computeEnhancedDimensions(2000, 1500, 2, 2400);
  assert.equal(dCap.width, 2400, 'Large photos must be safely capped at 2400px');

  const photoUi = read('src/components/studio/PhotoRedesignStudio.jsx');
  assert.match(photoUi, /AI Netleştir &amp; İndir/, 'Expected AI Enhance & Download button');
  assert.match(photoUi, /Kenar Koruması/, 'Expected edge protection toggle');
  assert.match(photoUi, /Boyacı Bandı \(Cetvel\)/, 'Expected real drag-and-drop Boyacı Bandı (Cetvel) tool');
  assert.match(photoUi, /Tablo \/ Saat Koru/, 'Expected dedicated Tablo / Saat Koru shield tool');
});

test('Architectural Photo Engine: stops at faint ceiling kestirme, baseboard, wall Tablo & Clock (even with 1px pinhole), and obeys Boyacı Bandı + Shield', () => {
  const w = 160;
  const h = 140;
  const orig = new Uint8ClampedArray(w * h * 4);
  const setPx = (x, y, r, g, b) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const i = (y * w + x) * 4;
    orig[i] = r; orig[i + 1] = g; orig[i + 2] = b; orig[i + 3] = 255;
  };

  // 1. White ceiling (y: 0..21) -> RGB(247, 246, 243)
  // 2. Shaded cream wall (y: 22..97) -> smooth 34-unit window shading left->right (232 -> 198), only ~14-unit step at ceiling kestirme!
  // 3. White baseboard süpürgelik (y: 98..103) -> RGB(246, 244, 239)
  // 4. Warm wood floor with horizontal plank seams (y: 104..139) -> RGB(194, 156, 112) + darker 1px plank seams at y=115, 127
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (y <= 21) {
        setPx(x, y, 247, 246, 243);
      } else if (y <= 97) {
        const shade = Math.round((x / (w - 1)) * 34); // 0..34 smooth gradient across wall!
        setPx(x, y, 233 - shade, 229 - shade, 222 - shade);
      } else if (y <= 103) {
        setPx(x, y, 246, 244, 239);
      } else {
        const isSeam = y === 115 || y === 127;
        setPx(x, y, isSeam ? 158 : 194, isSeam ? 122 : 156, isSeam ? 82 : 112);
      }
    }
  }

  // 5. Framed Tablo on wall (x: 34..64, y: 38..68) WITH a 1-pixel specular pinhole gap at (49, 38) & (49, 39)!
  for (let y = 38; y <= 68; y++) {
    for (let x = 34; x <= 64; x++) {
      const onBorder = x <= 35 || x >= 63 || y <= 39 || y >= 67;
      if (onBorder) setPx(x, y, 52, 54, 60);
      else setPx(x, y, 250, 249, 246); // bright white mat inside painting!
    }
  }
  // Create a 1px pinhole right through the top frame matching the exact wall color!
  const wallAt49 = 233 - Math.round((49 / (w - 1)) * 34);
  setPx(49, 38, wallAt49, wallAt49 - 4, wallAt49 - 11);
  setPx(49, 39, wallAt49, wallAt49 - 4, wallAt49 - 11);

  // 6. Round Wall Clock (center: 112, 54, r: 15) with thin rim + 1px pinhole + clock hands inside
  const cx = 112;
  const cy = 54;
  for (let y = cy - 16; y <= cy + 16; y++) {
    for (let x = cx - 16; x <= cx + 16; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= 15.4 && d >= 13.4) {
        setPx(x, y, 92, 86, 78);
      } else if (d < 13.4) {
        setPx(x, y, 248, 247, 244);
      }
    }
  }
  // Clock hands inside dial
  for (let k = 0; k < 10; k++) setPx(cx, cy - k, 40, 42, 48);
  for (let k = 0; k < 8; k++) setPx(cx + k, cy, 40, 42, 48);
  // 1px pinhole in clock rim at top (cx, cy - 14 & cy - 15)
  const wallAtCx = 233 - Math.round((cx / (w - 1)) * 34);
  setPx(cx, cy - 15, wallAtCx, wallAtCx - 4, wallAtCx - 11);
  setPx(cx, cy - 14, wallAtCx, wallAtCx - 4, wallAtCx - 11);

  const arch = analyzeArchitecturalPhoto(orig, w, h);

  // A) Click wall in Sıkı Kestirme mode (tolerance: 18, edgeBarrier: 26)
  const wallLayer = new Uint8ClampedArray(w * h * 4);
  const wallPainted = smartEdgeFloodFill({
    origData: orig,
    layerData: wallLayer,
    archAnalysis: arch,
    surfaceMode: 'wall',
    w,
    h,
    startX: 16,
    startY: 55,
    targetRgb: [137, 160, 131],
    tolerance: 18,
    edgeBarrier: 26,
    featherPx: 1,
  });

  // Must paint across the 34-unit shaded wall (both left x=10 and far right x=148!)
  assert.ok(wallPainted > 7000, `Expected full shaded wall coverage, got ${wallPainted}`);
  assert.ok(wallLayer[(55 * w + 148) * 4 + 3] > 200, 'Must reach far-right shaded side of the same wall');

  // ZERO bleed onto ceiling (y=10), floor (y=120), inside Tablo (50, 52), or inside Clock (112, 50)!
  assert.equal(wallLayer[(10 * w + 50) * 4 + 3], 0, 'Must NOT bleed across ceiling kestirme');
  assert.equal(wallLayer[(120 * w + 50) * 4 + 3], 0, 'Must NOT bleed across baseboard onto floor');
  assert.equal(wallLayer[(52 * w + 50) * 4 + 3], 0, 'Must NOT paint inside Tablo even with 1px frame pinhole');
  assert.equal(wallLayer[(50 * w + 116) * 4 + 3], 0, 'Must NOT paint inside Wall Clock even with 1px rim pinhole');

  // B) Click floor in Zemin Kaplama mode: must cross plank seams (y=115, 127) and stop at baseboard (y<=103)
  const floorLayer = new Uint8ClampedArray(w * h * 4);
  smartEdgeFloodFill({
    origData: orig,
    layerData: floorLayer,
    archAnalysis: arch,
    surfaceMode: 'floor',
    w,
    h,
    startX: 80,
    startY: 110,
    targetRgb: [200, 160, 112],
    tolerance: 18,
    edgeBarrier: 26,
    featherPx: 1,
  });
  assert.ok(floorLayer[(133 * w + 80) * 4 + 3] > 200, 'Floor mode must jump across thin wood plank seams');
  assert.equal(floorLayer[(85 * w + 80) * 4 + 3], 0, 'Floor mode must NOT climb past baseboard onto wall');

  // C) Boyacı Bandı (tapeMask) & Tablo/Saat Koru (shieldMask) on a ZERO-contrast uniform white canvas
  const flatWhite = new Uint8ClampedArray(60 * 60 * 4).fill(245);
  const { tapeMask, shieldMask } = rasterizeBarrierMasks(
    60,
    60,
    [{ x1: 0, y1: 20, x2: 59, y2: 20 }], // horizontal Boyacı Bandı across y=20
    [{ x1: 22, y1: 30, x2: 38, y2: 46 }] // protected Tablo/Saat box in middle of wall
  );
  const tapedLayer = new Uint8ClampedArray(60 * 60 * 4);
  smartEdgeFloodFill({
    origData: flatWhite,
    layerData: tapedLayer,
    tapeMask,
    shieldMask,
    surfaceMode: 'wall',
    w: 60,
    h: 60,
    startX: 10,
    startY: 35,
    targetRgb: [120, 60, 220],
    tolerance: 24,
    edgeBarrier: 34,
  });
  assert.ok(tapedLayer[(35 * 60 + 10) * 4 + 3] > 200, 'Area below Boyacı Bandı must be painted');
  assert.equal(tapedLayer[(10 * 60 + 10) * 4 + 3], 0, 'Boyacı Bandı must block 100% of paint even with zero image contrast');
  assert.equal(tapedLayer[(38 * 60 + 30) * 4 + 3], 0, 'Tablo/Saat Koru shield must stay 100% unpainted');

  // Pre-existing paint inside a newly drawn shield must be erased by clearRectPaint
  tapedLayer[(38 * 60 + 30) * 4 + 3] = 255;
  const cleared = clearRectPaint(tapedLayer, 60, 60, { x1: 22, y1: 30, x2: 38, y2: 46 });
  assert.ok(cleared > 0);
  assert.equal(tapedLayer[(38 * 60 + 30) * 4 + 3], 0);
});
