import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { clampItemToRoom, getRotatedHalfExtents } from '../src/components/studio/studioBounds.js';
import {
  computeEdgeMap,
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
  assert.match(photoUi, /Cetvel/, 'Expected polygon straight-edge ruler tool');
});
