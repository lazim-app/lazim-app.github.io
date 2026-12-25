import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('Phase A: ProStudio3D wires AgX tone mapping, RectAreaLight, architectural IBL, and desktop Bloom post-processing', () => {
  const src = read('src/components/studio/ProStudio3D.jsx');
  assert.match(src, /THREE\.AgXToneMapping/, 'Expected AgXToneMapping');
  assert.match(src, /RectAreaLightUniformsLib\.init\(\)/, 'Expected RectAreaLightUniformsLib.init()');
  assert.match(src, /new THREE\.RectAreaLight\(/, 'Expected window RectAreaLight');
  assert.match(src, /new EffectComposer\(/, 'Expected EffectComposer');
  assert.match(src, /new RenderPass\(/, 'Expected RenderPass');
  assert.match(src, /new UnrealBloomPass\(/, 'Expected UnrealBloomPass');
  assert.match(src, /new OutputPass\(/, 'Expected OutputPass');
  assert.match(src, /createArchitecturalEnvScene\(/, 'Expected custom architectural env scene');
  assert.match(src, /bloomPassRef\.current\.strength/, 'Expected light mode bloom sync');
  assert.match(src, /highQuality/, 'Expected HD light / smooth quality toggle');
  assert.doesNotMatch(src, /RoomEnvironment/, 'RoomEnvironment should be replaced by createArchitecturalEnvScene');
});

test('Phase A: studioPbrEngine upgrades contact shadows, floor AO, physical floor clearcoat, wall plaster normal, and env scene', () => {
  const src = read('src/components/studio/studioPbrEngine.js');
  assert.match(src, /rgba\(18, 15, 12, 0\.52\)/, 'Expected stronger dual-stage contact shadow core');
  assert.match(src, /function getFloorAoTexture\(/, 'Expected getFloorAoTexture helper');
  assert.match(src, /aoPlane\.raycast = \(\) => \{\}/, 'Floor AO overlay must not block raycasting');
  assert.match(src, /new THREE\.MeshPhysicalMaterial\(matOpts\)/, 'Expected MeshPhysicalMaterial for floors');
  assert.match(src, /clearcoat/, 'Expected clearcoat on floor materials');
  assert.match(src, /function getWallPlasterNormal\(/, 'Expected plaster micro-grain normal map for matte walls');
  assert.match(src, /export function createArchitecturalEnvScene\(/, 'Expected exported createArchitecturalEnvScene');
});

test('Phase A: app.css adds non-blocking studio viewport vignette and compact toolbar styling', () => {
  const css = read('src/styles/app.css');
  assert.match(css, /\.lz-pro3d-viewport::after\s*\{[\s\S]*pointer-events:\s*none;/, 'Expected non-blocking vignette overlay');
  assert.match(css, /radial-gradient\(ellipse at center, transparent 62%/, 'Expected subtle radial studio vignette');
});

test('Room sizing: larger default Salon, draggable wall handles, dynamic shadows/camera, and quick size presets', () => {
  const catalog = read('src/components/studio/studioCatalog.js');
  assert.match(catalog, /Salon:\s*\{[\s\S]*?width:\s*6\.8,[\s\S]*?depth:\s*5\.4,[\s\S]*?height:\s*2\.95,/, 'Expected larger default Salon preset');

  const studio = read('src/components/studio/ProStudio3D.jsx');
  assert.match(studio, /wallHandlesGroupRef/, 'Expected wallHandlesGroupRef');
  assert.match(studio, /wallHandle/, 'Expected interactive wallHandle raycasting');
  assert.match(studio, /ROOM_SIZE_PRESETS/, 'Expected quick ROOM_SIZE_PRESETS');
  assert.match(studio, /function getCameraPoseForRoom\(/, 'Expected dynamic camera scaling helper');
  assert.match(studio, /sc\.updateProjectionMatrix\(\)/, 'Expected dynamic shadow camera update');

  const css = read('src/styles/app.css');
  assert.match(css, /\.lz-pro3d-resize-badge/, 'Expected resize badge styling');
  assert.match(css, /\.lz-pro3d-size-presets/, 'Expected quick size presets styling');
});

test('Studio onboarding: enlarged 4-step guide strictly locks background until Skip or Finish', () => {
  const studio = read('src/components/studio/ProStudio3D.jsx');
  assert.match(studio, /STUDIO_GUIDE_KEY/, 'Expected localStorage key for guide persistence');
  assert.match(studio, /STUDIO_GUIDE_STEPS/, 'Expected 4-step studio guide array');
  assert.match(studio, /closeGuide/, 'Expected closeGuide handler');
  assert.match(studio, /openGuide/, 'Expected openGuide handler');
  assert.match(studio, /is-guide-locked/, 'Expected background lock class while guide is open');
  assert.match(studio, /guideOpenRef\.current/, 'Expected keydown guard while guide is open');
  assert.match(studio, /aria-label="Stüdyo Rehberi"/, 'Expected toolbar reopen guide button');
  assert.match(studio, /lz-pro3d-guide-focus/, 'Expected zone highlight class');
  assert.match(studio, /handlePins/, 'Expected projected 3D handle callout pins');
  assert.match(studio, /Derinliği Daralt \/ Genişlet/, 'Expected depth resize callout label');
  assert.match(studio, /Genişliği Daralt \/ Genişlet/, 'Expected width resize callout label');
  assert.doesNotMatch(studio, /lz-pro3d-guide-backdrop"[^>]*onClick=/, 'Backdrop click must not dismiss guide');

  const css = read('src/styles/app.css');
  assert.match(css, /\.lz-pro3d-guide-card[\s\S]*?560px/, 'Expected enlarged 560px guide card');
  assert.match(css, /\.lz-pro3d-guide-card\.is-top/, 'Expected top-positioned Step 1 card so handles stay visible');
  assert.match(css, /\.lz-pro3d-handle-pin/, 'Expected pulsing handle callout pin CSS');
  assert.match(css, /\.lz-pro3d-shell\.is-guide-locked[\s\S]*?pointer-events:\s*none\s*!important/, 'Expected background pointer lock');
  assert.match(css, /\.lz-pro3d-guide-focus[\s\S]*?pointer-events:\s*none\s*!important/, 'Expected highlighted zone pointer lock');
});
