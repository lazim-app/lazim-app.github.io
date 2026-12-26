import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { REAL_GLB_MODELS } from './studioCatalog';
import { buildExtraFurnitureModel } from './studioExtraBuilders';
import { computePigmentChroma, isLuminousRal } from '../../data/ralPalette';

const TEX_CACHE = new Map();
const GLB_CACHE = new Map();
const GRAY_MAP_CACHE = new WeakMap();
let gltfLoader = null;

// Sobel height-to-normal generator: her prosedürel kumaş/ahşap/mermer yüzeyine gerçek tangent-space normalMap üretir
function heightCanvasToNormalTex(srcCanvas, strength = 1.8, repeatX = 1, repeatY = 1) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const sCtx = srcCanvas.getContext('2d');
  const src = sCtx.getImageData(0, 0, w, h).data;
  const [nCanvas, nCtx] = makeCanvas(w, h);
  const dstImg = nCtx.createImageData(w, h);
  const dst = dstImg.data;
  const sample = (x, y) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const i = (y * w + x) * 4;
      dst[i] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[i + 3] = 255;
    }
  }
  nCtx.putImageData(dstImg, 0, 0);
  const tex = new THREE.CanvasTexture(nCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// GLB dokularının renk değiştirilirken çamurlaşmasını engelleyen parlaklık koruyucu gri doku üretici
function getNeutralLuminanceMap(origTex) {
  if (!origTex || !origTex.image) return null;
  if (GRAY_MAP_CACHE.has(origTex)) return GRAY_MAP_CACHE.get(origTex);
  try {
    const img = origTex.image;
    const w = Math.min(512, img.width || img.naturalWidth || 256);
    const h = Math.min(512, img.height || img.naturalHeight || 256);
    const [c, ctx] = makeCanvas(w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    let sumLum = 0;
    for (let i = 0; i < d.length; i += 4) {
      sumLum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    }
    const avg = Math.max(24, sumLum / (d.length / 4));
    const gain = 228 / avg;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // Orijinal kumaş kıvrım & dikiş kontrastını koruyarak nötr beyaza normalize et
      const v = Math.max(115, Math.min(255, Math.round(lum * gain)));
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
    ctx.putImageData(id, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = origTex.wrapS;
    tex.wrapT = origTex.wrapT;
    tex.repeat.copy(origTex.repeat);
    tex.offset.copy(origTex.offset);
    tex.flipY = origTex.flipY;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    GRAY_MAP_CACHE.set(origTex, tex);
    return tex;
  } catch {
    return null;
  }
}

// Zemin temas AO gölgesi (sonradan eklenen 1 veya 20 mobilyanın tamamının zemine gerçekçi oturmasını sağlar)
function getContactShadowTexture() {
  if (TEX_CACHE.has('contact:ao')) return TEX_CACHE.get('contact:ao');
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, 'rgba(18, 15, 12, 0.52)');
  g.addColorStop(0.34, 'rgba(18, 15, 12, 0.34)');
  g.addColorStop(0.68, 'rgba(18, 15, 12, 0.14)');
  g.addColorStop(1, 'rgba(18, 15, 12, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  TEX_CACHE.set('contact:ao', tex);
  return tex;
}

// Mimari duvar-zemin birleşim hattı için sıfır-maliyetli çevre gölgeleme (AO) dokusu
function getFloorAoTexture() {
  if (TEX_CACHE.has('room:floor-ao')) return TEX_CACHE.get('room:floor-ao');
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const edge = 36;
  const gTop = ctx.createLinearGradient(0, 0, 0, edge);
  gTop.addColorStop(0, 'rgba(20, 16, 12, 0.62)');
  gTop.addColorStop(0.45, 'rgba(20, 16, 12, 0.24)');
  gTop.addColorStop(1, 'rgba(20, 16, 12, 0.0)');
  ctx.fillStyle = gTop;
  ctx.fillRect(0, 0, 256, edge);

  const gBot = ctx.createLinearGradient(0, 256, 0, 256 - edge);
  gBot.addColorStop(0, 'rgba(20, 16, 12, 0.62)');
  gBot.addColorStop(0.45, 'rgba(20, 16, 12, 0.24)');
  gBot.addColorStop(1, 'rgba(20, 16, 12, 0.0)');
  ctx.fillStyle = gBot;
  ctx.fillRect(0, 256 - edge, 256, edge);

  const gLeft = ctx.createLinearGradient(0, 0, edge, 0);
  gLeft.addColorStop(0, 'rgba(20, 16, 12, 0.62)');
  gLeft.addColorStop(0.45, 'rgba(20, 16, 12, 0.24)');
  gLeft.addColorStop(1, 'rgba(20, 16, 12, 0.0)');
  ctx.fillStyle = gLeft;
  ctx.fillRect(0, 0, edge, 256);

  const gRight = ctx.createLinearGradient(256, 0, 256 - edge, 0);
  gRight.addColorStop(0, 'rgba(20, 16, 12, 0.62)');
  gRight.addColorStop(0.45, 'rgba(20, 16, 12, 0.24)');
  gRight.addColorStop(1, 'rgba(20, 16, 12, 0.0)');
  ctx.fillStyle = gRight;
  ctx.fillRect(256 - edge, 0, edge, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  TEX_CACHE.set('room:floor-ao', tex);
  return tex;
}

// Sıvalı mat duvarlar için mikro pürüz normal haritası
function getWallPlasterNormal() {
  if (TEX_CACHE.has('wall:plaster-n')) return TEX_CACHE.get('wall:plaster-n');
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 53 + (i % 7) * 11) % 128;
    const y = (i * 97 + (i % 5) * 13) % 128;
    const v = 114 + ((i * 29) % 28);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const nTex = heightCanvasToNormalTex(c, 0.85, 6, 4);
  TEX_CACHE.set('wall:plaster-n', nTex);
  return nTex;
}

// Mimari iç mekân IBL ışık kubbesi (pencere softbox + tavan yansıması + sıcak zemin bounce)
export function createArchitecturalEnvScene() {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#282A30');

  const addPanel = (w, h, color, intensity, pos, rot) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const col = new THREE.Color(color).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Ana pencere gün ışığı softbox'ı (-X tarafı)
  addPanel(7, 5, '#FFF5E4', 3.8, [-9, 2.5, 0], [0, Math.PI / 2, 0]);
  // Tavan yumuşak gökyüzü dolgusu
  addPanel(14, 14, '#EEF4FF', 1.65, [0, 8, 0], [Math.PI / 2, 0, 0]);
  // Karşı duvar stüdyo yumuşak yansıması
  addPanel(10, 6, '#E8ECF4', 1.15, [9, 2.2, 0], [0, -Math.PI / 2, 0]);
  // Ön ve arka yumuşak stüdyo doldurma panelleri
  addPanel(12, 6, '#F4EEE6', 0.9, [0, 2.5, -9], [0, 0, 0]);
  addPanel(10, 5, '#DCE4F0', 0.72, [0, 2.4, 9], [0, Math.PI, 0]);
  // Sıcak ahşap/kum zemin sekme ışığı (bounce)
  addPanel(16, 16, '#C8B89E', 0.52, [0, -4.5, 0], [-Math.PI / 2, 0, 0]);
  // İnce sıcak vurgu şeridi (pirinç/mermer parlamaları için)
  addPanel(2.4, 5.5, '#FFE4BC', 2.4, [-6.5, 3.2, 6.2], [0, Math.PI * 0.74, 0]);

  return envScene;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function finalizeTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// Zeminde RAL rengi seçildiğinde ahşap/mermer/seramik damarlarını koruyup kahverengi çamurlaşmayı önleyen nötr gri doku üretici
function createNeutralGrainCanvas(srcCanvas, targetAvg = 236) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const [nc, nCtx] = makeCanvas(w, h);
  nCtx.drawImage(srcCanvas, 0, 0);
  const img = nCtx.getImageData(0, 0, w, h);
  const d = img.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) {
    sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  }
  const avg = Math.max(28, sum / (d.length / 4));
  const gain = targetAvg / avg;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const centered = targetAvg + (lum * gain - targetAvg) * 0.78;
    const v = Math.max(145, Math.min(255, Math.round(centered)));
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  nCtx.putImageData(img, 0, 0);
  return nc;
}

function getTrueRalPigmentMetrics(hex = '#EFECE3', label = '') {
  const validHex = /^#[0-9a-fA-F]{6}$/.test(String(hex || '')) ? hex : '#EFECE3';
  const chroma = computePigmentChroma(validHex);
  const luminous = isLuminousRal(validHex, label);
  // Nötr beyaz/krem/gri/siyah tonlarda (chroma <= 0.09) sıfır müdahale; doygun RAL kodlarında kroma koruma
  const chromaBoost = chroma <= 0.09 ? 0.0 : Math.min(0.44, (chroma - 0.09) * 0.5 + (luminous ? 0.14 : 0.0));
  const fluorescence = luminous ? 0.28 : 0.0;
  return { validHex, chromaBoost, fluorescence };
}

// Özel GLSL True-RAL Pigment & 3B Önce/Sonra Bölünmüş Kıyaslama Shader'ı
export function applyTrueRalPigmentShader(mat, {
  hex = '#EFECE3',
  label = '',
  prevHex = '',
  prevLabel = '',
  compareActive = false,
  kind = 'wall',
} = {}) {
  const cur = getTrueRalPigmentMetrics(hex, label);
  const prv = getTrueRalPigmentMetrics(prevHex || cur.validHex, prevLabel);
  const uniforms = {
    uPigmentColor: { value: new THREE.Color(cur.validHex) },
    uPrevColor: { value: new THREE.Color(prv.validHex) },
    uCompareActive: { value: compareActive ? 1.0 : 0.0 },
    uChromaBoost: { value: cur.chromaBoost },
    uPrevChromaBoost: { value: prv.chromaBoost },
    uFluorescence: { value: cur.fluorescence },
    uPrevFluorescence: { value: prv.fluorescence },
  };
  mat.userData.trueRalUniforms = uniforms;
  mat.customProgramCacheKey = () => `lazim-true-ral-v1-${kind}`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vLazimWorldPos;'
      )
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvLazimWorldPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;'
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vLazimWorldPos;
uniform vec3 uPigmentColor;
uniform vec3 uPrevColor;
uniform float uCompareActive;
uniform float uChromaBoost;
uniform float uPrevChromaBoost;
uniform float uFluorescence;
uniform float uPrevFluorescence;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float lzActiveChroma = uChromaBoost;
float lzActiveFluor = uFluorescence;
vec3 lzActiveBase = uPigmentColor;
if ( uCompareActive > 0.5 && vLazimWorldPos.x < -0.014 ) {
  float baseLum = max( 0.025, dot( uPigmentColor, vec3( 0.2126, 0.7152, 0.0722 ) ) );
  float curLum = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  float grainRatio = clamp( curLum / baseLum, 0.52, 1.16 );
  diffuseColor.rgb = clamp( uPrevColor * grainRatio, 0.0, 1.0 );
  lzActiveChroma = uPrevChromaBoost;
  lzActiveFluor = uPrevFluorescence;
  lzActiveBase = uPrevColor;
}`
      )
      .replace(
        'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;',
        `vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
if ( lzActiveChroma > 0.001 ) {
  vec3 softDiff = totalDiffuse / ( 1.0 + max( vec3( 0.0 ), totalDiffuse - vec3( 0.68 ) ) * ( 0.48 * lzActiveChroma ) );
  float softLum = dot( softDiff, vec3( 0.2126, 0.7152, 0.0722 ) );
  vec3 chromaVec = softDiff - vec3( softLum );
  totalDiffuse = max( vec3( 0.0 ), vec3( softLum ) + chromaVec * ( 1.0 + lzActiveChroma ) );
}
if ( lzActiveFluor > 0.001 ) {
  float dayEnergy = clamp( dot( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3( 0.3333 ) ) * 0.9 + 0.16, 0.10, 1.15 );
  totalEmissiveRadiance += lzActiveBase * ( lzActiveFluor * dayEnergy );
}`
      )
      .replace(
        '#include <opaque_fragment>',
        `if ( uCompareActive > 0.5 && abs( vLazimWorldPos.x ) <= 0.015 ) {
  float lineMask = smoothstep( 0.015, 0.004, abs( vLazimWorldPos.x ) );
  outgoingLight = mix( outgoingLight, vec3( 0.96, 0.93, 1.0 ), lineMask * 0.92 );
}
#include <opaque_fragment>`
      );
  };
  return mat;
}

function getTvOnTexture() {
  if (TEX_CACHE.has('tv:on')) return TEX_CACHE.get('tv:on');
  const [c, ctx] = makeCanvas(512, 288);
  const g = ctx.createLinearGradient(0, 0, 512, 288);
  g.addColorStop(0, '#1B2234');
  g.addColorStop(0.55, '#3E332A');
  g.addColorStop(1, '#B5854E');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 288);
  // Subtle architectural gallery screen saver
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  ctx.beginPath();
  ctx.arc(380, 110, 95, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F5E6D3';
  ctx.font = 'bold 42px Inter, system-ui, sans-serif';
  ctx.fillText('LAZIM', 44, 152);
  ctx.fillStyle = 'rgba(245,230,211,0.72)';
  ctx.font = '600 16px Inter, system-ui, sans-serif';
  ctx.fillText('3B MİMARİ TASARIM STÜDYOSU', 46, 184);
  const tex = finalizeTex(c, 1, 1, true);
  TEX_CACHE.set('tv:on', tex);
  return tex;
}

export function getFloorMaterial(finishId, roomW = 5.6, roomD = 4.5, floorHex = '', opts = {}) {
  const mapCacheKey = `floor-maps:${finishId}:${Math.round(roomW)}x${Math.round(roomD)}`;
  let maps = TEX_CACHE.get(mapCacheKey);

  if (!maps) {
    const [c, ctx] = makeCanvas(512, 512);
    let roughness = 0.42;
    let metalness = 0.04;
    let naturalHex = '#C8A272';
    const repX = Math.max(1, roomW / 1.8);
    const repY = Math.max(1, roomD / 1.8);

    if (finishId === 'oak_herringbone' || finishId === 'walnut' || finishId === 'natural_oak' || finishId === 'white_ash') {
      const isWalnut = finishId === 'walnut';
      const isAsh = finishId === 'white_ash';
      const isNat = finishId === 'natural_oak';
      naturalHex = isWalnut ? '#6E4B32' : isAsh ? '#E3DACB' : isNat ? '#D4B384' : '#C8A272';
      ctx.fillStyle = naturalHex;
      ctx.fillRect(0, 0, 512, 512);
      const tones = isWalnut
        ? ['#6A472E', '#7A5438', '#5E3E27', '#845D40', '#734E33']
        : isAsh
          ? ['#E7DFD2', '#DDD3C2', '#ECE5DA', '#D6CCB9', '#E2D9C9']
          : isNat
            ? ['#D7B88B', '#CBA778', '#DEC096', '#C49E6E', '#D1B082']
            : ['#CFA97A', '#C39B6A', '#D6B489', '#BC9362', '#C9A273'];
      const pw = isNat ? 96 : 64;
      const ph = isNat ? 20 : 16;
      for (let y = 0; y < 512; y += ph) {
        const off = ((y / ph) % 2) * (pw / 2);
        for (let x = -pw; x < 512 + pw; x += pw) {
          ctx.fillStyle = tones[Math.abs((x * 13 + y * 7) | 0) % tones.length];
          ctx.fillRect(x + off, y, pw - 1.5, ph - 1.2);
          ctx.fillStyle = isAsh ? 'rgba(90,78,62,0.05)' : 'rgba(40,22,10,0.06)';
          ctx.fillRect(x + off, y + 4, pw - 2, 1.5);
          ctx.fillRect(x + off, y + 10, pw - 2, 1);
        }
      }
      roughness = isWalnut ? 0.36 : isAsh ? 0.5 : 0.44;
    } else if (finishId === 'marble' || finishId === 'dark_marble') {
      const isDark = finishId === 'dark_marble';
      naturalHex = isDark ? '#24272D' : '#F2F0EB';
      ctx.fillStyle = naturalHex;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 18; i++) {
        ctx.strokeStyle = isDark
          ? (i % 3 === 0 ? 'rgba(213,176,129,0.26)' : 'rgba(235,235,240,0.2)')
          : (i % 3 === 0 ? 'rgba(181,152,115,0.16)' : 'rgba(120,124,132,0.15)');
        ctx.lineWidth = 1 + (i % 3) * 1.4;
        ctx.beginPath();
        let x = (i * 47) % 512;
        let y = 0;
        ctx.moveTo(x, y);
        for (let s = 0; s < 8; s++) {
          x += ((s * 31 + i * 17) % 90) - 42;
          y += 68;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(180,175,168,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 254, 254);
      ctx.strokeRect(257, 1, 254, 254);
      ctx.strokeRect(1, 257, 254, 254);
      ctx.strokeRect(257, 257, 254, 254);
      roughness = 0.16;
      metalness = 0.08;
    } else if (finishId === 'travertine') {
      naturalHex = '#DBD0BE';
      ctx.fillStyle = naturalHex;
      ctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 6) {
        ctx.fillStyle = y % 12 === 0 ? 'rgba(140,118,90,0.08)' : 'rgba(255,250,242,0.12)';
        ctx.fillRect(0, y, 512, 3);
      }
      ctx.strokeStyle = 'rgba(120,108,92,0.24)';
      ctx.lineWidth = 2;
      for (let x = 0; x <= 512; x += 256) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke(); }
      for (let y = 0; y <= 512; y += 128) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
      roughness = 0.48;
    } else if (finishId === 'terrazzo') {
      naturalHex = '#E4DDD2';
      ctx.fillStyle = naturalHex;
      ctx.fillRect(0, 0, 512, 512);
      const chips = ['#B5854E', '#7A7E8C', '#C68B73', '#495057', '#FAF8F5', '#89A083'];
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = chips[i % chips.length];
        const cx = (i * 97) % 512;
        const cy = (i * 151) % 512;
        const r = 2 + (i % 6);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + r, cy + r * 0.4);
        ctx.lineTo(cx + r * 0.3, cy + r * 1.2);
        ctx.closePath();
        ctx.fill();
      }
      roughness = 0.32;
    } else if (finishId === 'hexagon_tile') {
      naturalHex = '#D5D2CA';
      ctx.fillStyle = naturalHex;
      ctx.fillRect(0, 0, 512, 512);
      const r = 34;
      const dx = r * 1.5;
      const dy = r * Math.sqrt(3);
      const palette = ['#DDDAD3', '#C8C5BC', '#E5E2DA', '#BDBAB0'];
      let idx = 0;
      for (let row = -1; row < 12; row++) {
        for (let col = -1; col < 12; col++) {
          const cx = col * dx;
          const cy = row * dy + (col % 2 ? dy / 2 : 0);
          ctx.beginPath();
          for (let a = 0; a < 6; a++) {
            const ang = (Math.PI / 3) * a;
            const px = cx + (r - 1.5) * Math.cos(ang);
            const py = cy + (r - 1.5) * Math.sin(ang);
            if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = palette[(idx++ * 7) % palette.length];
          ctx.fill();
          ctx.strokeStyle = 'rgba(70,72,78,0.28)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      roughness = 0.3;
    } else if (finishId === 'carpet_floor') {
      naturalHex = '#CCC4B8';
      ctx.fillStyle = naturalHex;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(60,52,44,0.06)';
        ctx.fillRect((i * 71) % 512, (i * 113) % 512, 4, 2);
      }
      roughness = 0.94;
    } else if (finishId === 'ceramic') {
      naturalHex = '#CFCAC2';
      ctx.fillStyle = naturalHex;
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = 'rgba(85,82,78,0.28)';
      ctx.lineWidth = 3;
      for (let x = 0; x <= 512; x += 128) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, x); ctx.lineTo(512, x); ctx.stroke();
      }
      roughness = 0.28;
    } else {
      naturalHex = '#979A9F';
      ctx.fillStyle = naturalHex;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)';
        ctx.fillRect((i * 83) % 512, (i * 137) % 512, 24, 18);
      }
      roughness = 0.52;
    }

    const isWood = finishId === 'oak_herringbone' || finishId === 'walnut' || finishId === 'natural_oak' || finishId === 'white_ash';
    const isMarble = finishId === 'marble' || finishId === 'dark_marble';
    const isCeramic = finishId === 'ceramic' || finishId === 'terrazzo' || finishId === 'hexagon_tile' || finishId === 'travertine';
    const isCarpet = finishId === 'carpet_floor';
    const normalStrength = isWood ? 0.65 : isMarble ? 0.25 : isCeramic ? 0.4 : isCarpet ? 0.75 : 0.9;

    const map = finalizeTex(c, repX, repY, true);
    const neutralCanvas = createNeutralGrainCanvas(c, 238);
    const neutralMap = finalizeTex(neutralCanvas, repX, repY, true);
    const normalMap = heightCanvasToNormalTex(c, normalStrength, repX, repY);
    maps = { map, neutralMap, normalMap, roughness, metalness, naturalHex, isWood, isMarble, isCeramic, isCarpet };
    TEX_CACHE.set(mapCacheKey, maps);
  }

  const hasCustomRal = Boolean(floorHex && /^#[0-9a-fA-F]{6}$/.test(floorHex));
  const floorSheen = opts.floorSheen || 'satin';

  let roughness = maps.roughness;
  let clearcoat = 0.06;
  let clearcoatRoughness = 0.65;
  let envMapIntensity = 0.88;
  let specularIntensity = 0.5;
  if (maps.isMarble) {
    clearcoat = 0.42;
    clearcoatRoughness = 0.16;
    envMapIntensity = 1.15;
    specularIntensity = 0.68;
  } else if (maps.isWood) {
    clearcoat = 0.22;
    clearcoatRoughness = 0.36;
    envMapIntensity = 0.92;
    specularIntensity = 0.45;
  } else if (maps.isCeramic) {
    clearcoat = 0.28;
    clearcoatRoughness = 0.24;
    envMapIntensity = 1.0;
    specularIntensity = 0.55;
  } else if (maps.isCarpet) {
    clearcoat = 0.0;
    clearcoatRoughness = 1.0;
    envMapIntensity = 0.42;
    specularIntensity = 0.18;
  }

  if (hasCustomRal) {
    if (floorSheen === 'matte') {
      roughness = 0.82;
      clearcoat = 0.04;
      clearcoatRoughness = 0.72;
      envMapIntensity = 0.42;
      specularIntensity = 0.22;
    } else if (floorSheen === 'epoxy') {
      roughness = 0.16;
      clearcoat = 0.62;
      clearcoatRoughness = 0.1;
      envMapIntensity = 1.05;
      specularIntensity = 0.78;
    } else {
      // satin (varsayılan)
      roughness = Math.min(roughness, 0.44);
      clearcoat = 0.24;
      clearcoatRoughness = 0.3;
      envMapIntensity = 0.68;
      specularIntensity = 0.38;
    }
  }

  const matOpts = {
    map: hasCustomRal ? maps.neutralMap : maps.map,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(maps.isWood ? 0.45 : maps.isMarble ? 0.22 : 0.38, maps.isWood ? 0.45 : maps.isMarble ? 0.22 : 0.38),
    roughness,
    metalness: hasCustomRal ? 0.02 : maps.metalness,
    clearcoat,
    clearcoatRoughness,
    envMapIntensity,
    specularIntensity,
  };
  if (hasCustomRal) {
    matOpts.color = new THREE.Color(floorHex);
  }
  const mat = new THREE.MeshPhysicalMaterial(matOpts);
  if (hasCustomRal || opts.compareFloor) {
    applyTrueRalPigmentShader(mat, {
      hex: hasCustomRal ? floorHex : maps.naturalHex,
      label: opts.floorColorLabel || '',
      prevHex: opts.prevFloorHex || maps.naturalHex,
      prevLabel: opts.prevFloorLabel || 'Doğal Doku',
      compareActive: Boolean(opts.compareFloor),
      kind: 'floor',
    });
  }
  return mat;
}

function getFabricPbrMaps(fabricType = 'linen') {
  const key = `fab-pbr:${fabricType}`;
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);

  const [c, ctx] = makeCanvas(256, 256);
  const [hc, hCtx] = makeCanvas(256, 256);
  ctx.fillStyle = '#F7F7F7';
  ctx.fillRect(0, 0, 256, 256);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, 256, 256);

  if (fabricType === 'leather') {
    // Organik ince deri gözenekleri
    for (let i = 0; i < 2400; i++) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      const r = 1.2 + (i % 3) * 0.7;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      hCtx.fillStyle = i % 2 ? 'rgba(220,220,220,0.22)' : 'rgba(40,40,40,0.22)';
      hCtx.beginPath(); hCtx.arc(x, y, r, 0, Math.PI * 2); hCtx.fill();
    }
  } else if (fabricType === 'boucle') {
    // Yumuşak bukle ilmek dokusu
    for (let i = 0; i < 2800; i++) {
      const x = (i * 41) % 256;
      const y = (i * 73) % 256;
      const r = 1.6 + (i % 3) * 0.8;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.075)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      hCtx.fillStyle = i % 2 ? 'rgba(245,245,245,0.34)' : 'rgba(30,30,30,0.32)';
      hCtx.beginPath(); hCtx.arc(x, y, r, 0, Math.PI * 2); hCtx.fill();
    }
  } else if (fabricType === 'velvet') {
    // Kadife hav yönü + ince mikro lifler
    for (let i = 0; i < 3200; i++) {
      const x = (i * 37) % 256;
      const y = (i * 89) % 256;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(x, y, 5, 1.5);
      hCtx.fillStyle = i % 2 ? 'rgba(205,205,205,0.25)' : 'rgba(65,65,65,0.25)';
      hCtx.fillRect(x, y, 4, 1.5);
    }
  } else {
    // Çapraz dokuma keten örgüsü
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const alt = ((x + y) / 4) % 2 === 0;
        ctx.fillStyle = alt ? 'rgba(0,0,0,0.065)' : 'rgba(255,255,255,0.05)';
        ctx.fillRect(x, y, 3, 2);
        hCtx.fillStyle = alt ? 'rgba(220,220,220,0.32)' : 'rgba(50,50,50,0.32)';
        hCtx.fillRect(x, y, 3, 2);
      }
    }
  }

  const rep = fabricType === 'leather' ? 4 : 6;
  const map = finalizeTex(c, rep, rep, true);
  const normalMap = heightCanvasToNormalTex(hc, fabricType === 'boucle' ? 2.4 : fabricType === 'velvet' ? 1.35 : 1.75, rep, rep);
  const roughnessMap = finalizeTex(hc, rep, rep, false);
  const pack = { map, normalMap, roughnessMap };
  TEX_CACHE.set(key, pack);
  return pack;
}

export function getFabricMaterial(hex = '#D6CFC4', fabricType = 'velvet') {
  const { map, normalMap, roughnessMap } = getFabricPbrMaps(fabricType);
  const isLeather = fabricType === 'leather';
  const isVelvet = fabricType === 'velvet';
  const isBoucle = fabricType === 'boucle';
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    map,
    normalMap,
    normalScale: new THREE.Vector2(isVelvet ? 0.55 : isBoucle ? 0.95 : 0.72, isVelvet ? 0.55 : isBoucle ? 0.95 : 0.72),
    roughnessMap,
    roughness: isLeather ? 0.34 : isVelvet ? 0.72 : isBoucle ? 0.92 : 0.86,
    metalness: isLeather ? 0.05 : 0.01,
    sheen: isVelvet ? 0.92 : isBoucle ? 0.62 : isLeather ? 0.14 : 0.45,
    sheenRoughness: isVelvet ? 0.42 : isBoucle ? 0.72 : 0.65,
    sheenColor: new THREE.Color('#FAF6F0'),
    clearcoat: isLeather ? 0.24 : 0,
    clearcoatRoughness: 0.38,
    envMapIntensity: isLeather ? 1.25 : 1.12,
  });
  mat.userData.pbrKind = 'fabric';
  return mat;
}

function getWoodPbrMaps() {
  if (TEX_CACHE.has('wood-pbr:pack')) return TEX_CACHE.get('wood-pbr:pack');
  const [c, ctx] = makeCanvas(256, 256);
  const [hc, hCtx] = makeCanvas(256, 256);
  ctx.fillStyle = '#F6F4F0';
  ctx.fillRect(0, 0, 256, 256);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.14) * 0.5 + 0.5;
    ctx.fillStyle = y % 4 === 0
      ? `rgba(40,24,10,${(0.05 + wave * 0.055).toFixed(3)})`
      : `rgba(255,255,255,${(0.03 + wave * 0.03).toFixed(3)})`;
    ctx.fillRect(0, y, 256, 1.6);
    const hv = Math.round(108 + wave * 42);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(0, y, 256, 1.6);
  }
  const map = finalizeTex(c, 2, 2, true);
  const normalMap = heightCanvasToNormalTex(hc, 1.4, 2, 2);
  const roughnessMap = finalizeTex(hc, 2, 2, false);
  const pack = { map, normalMap, roughnessMap };
  TEX_CACHE.set('wood-pbr:pack', pack);
  return pack;
}

export function getWoodMaterial(hex = '#9C734B', roughness = 0.44) {
  const { map, normalMap, roughnessMap } = getWoodPbrMaps();
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap,
    roughness,
    metalness: 0.03,
    clearcoat: 0.14,
    clearcoatRoughness: 0.36,
    envMapIntensity: 1.08,
  });
  mat.userData.pbrKind = 'wood';
  return mat;
}

export function getMarbleMaterial(hex = '#EFECE6') {
  let pack = TEX_CACHE.get('marble-pbr:pack');
  if (!pack) {
    const [c, ctx] = makeCanvas(256, 256);
    const [hc, hCtx] = makeCanvas(256, 256);
    ctx.fillStyle = '#F7F6F3';
    ctx.fillRect(0, 0, 256, 256);
    hCtx.fillStyle = '#909090';
    hCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 14; i++) {
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(175,148,112,0.18)' : 'rgba(110,115,125,0.16)';
      ctx.lineWidth = 1 + (i % 3) * 0.9;
      hCtx.strokeStyle = 'rgba(120,120,120,0.45)';
      hCtx.lineWidth = 1.2;
      ctx.beginPath(); hCtx.beginPath();
      let x = (i * 37) % 256;
      let y = 0;
      ctx.moveTo(x, y); hCtx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += ((s * 29 + i * 13) % 58) - 27;
        y += 46;
        ctx.lineTo(x, y); hCtx.lineTo(x, y);
      }
      ctx.stroke(); hCtx.stroke();
    }
    pack = {
      map: finalizeTex(c, 1.5, 1.5, true),
      normalMap: heightCanvasToNormalTex(hc, 0.7, 1.5, 1.5),
    };
    TEX_CACHE.set('marble-pbr:pack', pack);
  }
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    map: pack.map,
    normalMap: pack.normalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.2,
    metalness: 0.04,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.32,
  });
  mat.userData.pbrKind = 'stone';
  return mat;
}

export function getDarkMetalMaterial(hex = '#262930') {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    roughness: 0.34,
    metalness: 0.78,
    clearcoat: 0.12,
    envMapIntensity: 1.35,
  });
  mat.userData.pbrKind = 'metal';
  return mat;
}

export function getGlassMaterial(hex = '#DDE8EE') {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    roughness: 0.06,
    metalness: 0.05,
    transmission: 0.84,
    ior: 1.52,
    thickness: 0.04,
    transparent: true,
    opacity: 0.92,
    envMapIntensity: 1.48,
  });
  mat.userData.pbrKind = 'glass';
  return mat;
}

export function getBrassMaterial() {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D5B081'),
    roughness: 0.24,
    metalness: 0.88,
    clearcoat: 0.16,
    envMapIntensity: 1.42,
  });
  mat.userData.pbrKind = 'metal';
  return mat;
}

export function getWallMaterial(hex = '#EFECE3', wallFinish = 'matte', opts = {}) {
  const sheen = opts.wallSheen || 'eggshell';
  const sheenPresets = {
    matte: { roughness: 0.92, specularIntensity: 0.16, clearcoat: 0.0, clearcoatRoughness: 0.85, envMapIntensity: 0.32 },
    eggshell: { roughness: 0.76, specularIntensity: 0.25, clearcoat: 0.05, clearcoatRoughness: 0.56, envMapIntensity: 0.44 },
    satin: { roughness: 0.48, specularIntensity: 0.44, clearcoat: 0.18, clearcoatRoughness: 0.32, envMapIntensity: 0.66 },
    gloss: { roughness: 0.22, specularIntensity: 0.74, clearcoat: 0.48, clearcoatRoughness: 0.14, envMapIntensity: 0.92 },
  };
  const sp = sheenPresets[sheen] || sheenPresets.eggshell;

  let map = null;
  if (wallFinish === 'wallpaper') {
    let wpTex = TEX_CACHE.get('wall:wallpaper-map');
    if (!wpTex) {
      const [c, ctx] = makeCanvas(128, 128);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = 'rgba(0,0,0,0.045)';
      for (let x = 0; x < 128; x += 6) ctx.fillRect(x, 0, 1.5, 128);
      for (let y = 0; y < 128; y += 10) ctx.fillRect(0, y, 128, 1);
      wpTex = finalizeTex(c, 8, 5, true);
      TEX_CACHE.set('wall:wallpaper-map', wpTex);
    }
    map = wpTex;
  }

  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    map,
    normalMap: wallFinish === 'wallpaper' ? null : getWallPlasterNormal(),
    normalScale: new THREE.Vector2(0.14, 0.14),
    roughness: wallFinish === 'wallpaper' ? Math.max(0.82, sp.roughness) : sp.roughness,
    metalness: 0.01,
    specularIntensity: sp.specularIntensity,
    clearcoat: wallFinish === 'wallpaper' ? 0.0 : sp.clearcoat,
    clearcoatRoughness: sp.clearcoatRoughness,
    envMapIntensity: sp.envMapIntensity,
  });

  applyTrueRalPigmentShader(mat, {
    hex,
    label: opts.wallLabel || '',
    prevHex: opts.prevWallHex || hex,
    prevLabel: opts.prevWallLabel || '',
    compareActive: Boolean(opts.compareWall),
    kind: 'wall',
  });
  return mat;
}

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

function getWindowBackdropTexture(isOpen = false, lightMode = 'day') {
  const key = `win:sky:${lightMode}:${isOpen ? 'open' : 'closed'}`;
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (lightMode === 'night') {
    g.addColorStop(0, '#040712');
    g.addColorStop(0.55, '#0B1326');
    g.addColorStop(0.8, '#131C30');
    g.addColorStop(1, '#090D14');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,248,225,0.92)';
    ctx.beginPath(); ctx.arc(192, 54, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (let i = 0; i < 30; i++) {
      const sx = (i * 53 + 17) % 244 + 6;
      const sy = (i * 29 + 11) % 130 + 8;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2.5 : 1.5, i % 5 === 0 ? 2.5 : 1.5);
    }
    ctx.fillStyle = 'rgba(10,16,22,0.92)';
    ctx.beginPath(); ctx.arc(46, 214, 44, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(134, 224, 52, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(218, 212, 46, 0, Math.PI * 2); ctx.fill();
  } else if (lightMode === 'sunset') {
    g.addColorStop(0, '#3C2D4A');
    g.addColorStop(0.32, '#B85B38');
    g.addColorStop(0.62, '#F49D4C');
    g.addColorStop(0.8, '#FFD88F');
    g.addColorStop(1, '#4C3626');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const sg = ctx.createRadialGradient(90, 165, 8, 90, 165, 82);
    sg.addColorStop(0, 'rgba(255,250,224,0.98)');
    sg.addColorStop(0.45, 'rgba(255,180,82,0.65)');
    sg.addColorStop(1, 'rgba(255,130,50,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(90, 165, 82, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(54,38,28,0.75)';
    ctx.beginPath(); ctx.arc(42, 220, 46, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(135, 228, 48, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(216, 216, 44, 0, Math.PI * 2); ctx.fill();
  } else if (lightMode === 'morning') {
    g.addColorStop(0, '#96CCF5');
    g.addColorStop(0.48, '#DCEFFF');
    g.addColorStop(0.75, '#FFF2DC');
    g.addColorStop(1, '#9CB790');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const mg = ctx.createRadialGradient(175, 130, 10, 175, 130, 74);
    mg.addColorStop(0, 'rgba(255,250,232,0.95)');
    mg.addColorStop(1, 'rgba(255,235,195,0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(175, 130, 74, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(96,132,92,0.48)';
    ctx.beginPath(); ctx.arc(46, 212, 42, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(130, 220, 48, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(214, 210, 44, 0, Math.PI * 2); ctx.fill();
  } else {
    g.addColorStop(0, isOpen ? '#59ACEF' : '#78B9EE');
    g.addColorStop(0.55, isOpen ? '#CBE8FF' : '#D4EAFC');
    g.addColorStop(0.74, '#DDE8D5');
    g.addColorStop(1, '#8EAD82');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.beginPath(); ctx.ellipse(72, 54, 48, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(185, 76, 56, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(98,128,92,0.45)';
    ctx.beginPath(); ctx.arc(46, 212, 42, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(130, 220, 48, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(214, 210, 44, 0, Math.PI * 2); ctx.fill();
  }
  const tex = finalizeTex(c, 1, 1, true);
  TEX_CACHE.set(key, tex);
  return tex;
}

function tagSurface(obj, surfaceType) {
  obj.userData.surfaceType = surfaceType;
  obj.traverse((ch) => { if (ch.isMesh && !ch.userData.itemId) ch.userData.surfaceType = surfaceType; });
}

function tagInteractive(obj, id) {
  obj.userData.itemId = id;
  obj.traverse((ch) => { if (ch.isMesh) ch.userData.itemId = id; });
}

// Mimari oda kabuğu + 4 duvar akıllı kesit + gerçek etkileşimli Kapı, Pencere, Perde ve Tavan Aydınlatması
export function buildArchitecturalRoom({
  width, depth, height, wallHex, wallLabel = '', wallFinish, wallSheen = 'eggshell',
  floorFinish, floorHex = '', floorColorLabel = '', floorSheen = 'satin',
  prevWallHex = '', prevWallLabel = '', prevFloorHex = '', prevFloorLabel = '',
  compareTarget = null,
  ceilingType, ceilingHex = '#F7F5F0', ceilingLight = 1.0,
  archState = {}, lightMode = 'day', showGrid = false,
}) {
  const g = new THREE.Group();
  g.name = 'room-shell';
  const t = 0.16;
  const nightBoost = lightMode === 'night' ? 2.1 : lightMode === 'sunset' ? 1.15 : 0.35;

  const floorMat = getFloorMaterial(floorFinish, width, depth, floorHex, {
    floorColorLabel,
    floorSheen,
    prevFloorHex,
    prevFloorLabel,
    compareFloor: compareTarget === 'floor',
  });
  const wallMat = getWallMaterial(wallHex, wallFinish, {
    wallLabel,
    wallSheen,
    prevWallHex,
    prevWallLabel,
    compareWall: compareTarget === 'wall',
  });
  const outerPlasterMat = new THREE.MeshStandardMaterial({ color: lightMode === 'night' ? '#363A46' : '#BEB7AA', roughness: 0.88, metalness: 0.02 });
  const studioPlinthMat = new THREE.MeshStandardMaterial({ color: lightMode === 'night' ? '#1E222D' : '#CBC4B8', roughness: 0.92, metalness: 0.01 });
  const trimMat = new THREE.MeshStandardMaterial({ color: ceilingHex || '#F7F5F0', roughness: 0.55, metalness: 0.04 });
  const darkFrameMat = new THREE.MeshStandardMaterial({ color: '#22242C', roughness: 0.38, metalness: 0.65 });
  const brassMat = getBrassMaterial();

  // Subtle architectural studio ground plinth (beyaz boşluk hissini kaldırır, zemine derinlik verir)
  addMesh(g, new THREE.BoxGeometry(width + 2.2, 0.05, depth + 2.2), studioPlinthMat, 0, -0.145, 0, false, true);

  // Floor slab (tıklanınca Zemin sekmesi açılır)
  const floorMesh = addMesh(g, new THREE.BoxGeometry(width + t * 2, 0.12, depth + t * 2), floorMat, 0, -0.06, 0, false, true);
  tagSurface(floorMesh, 'floor');

  // Mimari duvar-zemin birleşim hattı AO gölgeleme katmanı (raycast dışı)
  const aoPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({
      map: getFloorAoTexture(),
      transparent: true,
      opacity: lightMode === 'night' ? 0.34 : 0.24,
      depthWrite: false,
    })
  );
  aoPlane.rotation.x = -Math.PI / 2;
  aoPlane.position.y = 0.003;
  aoPlane.renderOrder = 1;
  aoPlane.raycast = () => {};
  g.add(aoPlane);

  // Pencereden zemine vuran gerçekçi gün / sabah / altın saat ışık huzmesi
  if (!archState.curtainClosed && (lightMode === 'morning' || lightMode === 'sunset')) {
    const beamCol = lightMode === 'sunset' ? '#FFB562' : '#FFF3D4';
    const beamOp = lightMode === 'sunset' ? 0.24 : 0.16;
    const patchW = lightMode === 'sunset' ? width * 0.52 : width * 0.34;
    const beamMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(patchW, Math.min(2.05, depth * 0.5)),
      new THREE.MeshBasicMaterial({ color: beamCol, transparent: true, opacity: beamOp, depthWrite: false })
    );
    beamMesh.rotation.x = -Math.PI / 2;
    beamMesh.position.set(-width / 2 + patchW / 2 + 0.12, 0.006, 0);
    g.add(beamMesh);
  }

  // Optional 1m x 1m real-scale placement grid (IKEA tarzı ölçü kılavuzu)
  if (showGrid) {
    const gridMat = new THREE.LineBasicMaterial({ color: lightMode === 'night' ? '#E6C79C' : '#8D673D', transparent: true, opacity: 0.45 });
    const pts = [];
    const halfW = width / 2;
    const halfD = depth / 2;
    for (let x = -Math.floor(halfW); x <= Math.floor(halfW); x += 0.5) {
      pts.push(new THREE.Vector3(x, 0.008, -halfD), new THREE.Vector3(x, 0.008, halfD));
    }
    for (let z = -Math.floor(halfD); z <= Math.floor(halfD); z += 0.5) {
      pts.push(new THREE.Vector3(-halfW, 0.008, z), new THREE.Vector3(halfW, 0.008, z));
    }
    const gridGeo = new THREE.BufferGeometry().setFromPoints(pts);
    g.add(new THREE.LineSegments(gridGeo, gridMat));
  }

  // --- 4 DUVAR GRUBU (akıllı 360° kamera kesiti için) ---
  const backWallGroup = new THREE.Group();
  addMesh(backWallGroup, new THREE.BoxGeometry(width + t * 2, height, t), wallMat, 0, height / 2, -depth / 2 - t / 2, true, true);
  addMesh(backWallGroup, new THREE.BoxGeometry(width + t * 2, 0.03, t + 0.01), outerPlasterMat, 0, height + 0.015, -depth / 2 - t / 2, false, true);
  addMesh(backWallGroup, new THREE.BoxGeometry(width, 0.1, 0.025), trimMat, 0, 0.05, -depth / 2 + 0.012, false, true);

  // Wall finish details on back wall
  if (wallFinish === 'fluted') {
    const slatMat = getWoodMaterial('#A98055', 0.5);
    const span = Math.min(width * 0.52, 2.8);
    const count = Math.floor(span / 0.075);
    for (let i = 0; i < count; i++) {
      const sx = -span / 2 + i * 0.075 + 0.037;
      addMesh(backWallGroup, new THREE.BoxGeometry(0.035, height - 0.14, 0.028), slatMat, sx, height / 2 + 0.03, -depth / 2 + 0.016, true, true);
    }
  } else if (wallFinish === 'boiserie') {
    const frameW = Math.min(1.35, (width - 0.8) / 3);
    const frameH = height * 0.56;
    for (let i = -1; i <= 1; i++) {
      const cx = i * (frameW + 0.22);
      const cy = height * 0.52;
      const cz = -depth / 2 + 0.015;
      addMesh(backWallGroup, new THREE.BoxGeometry(frameW, 0.032, 0.022), wallMat, cx, cy + frameH / 2, cz, false, true);
      addMesh(backWallGroup, new THREE.BoxGeometry(frameW, 0.032, 0.022), wallMat, cx, cy - frameH / 2, cz, false, true);
      addMesh(backWallGroup, new THREE.BoxGeometry(0.032, frameH, 0.022), wallMat, cx - frameW / 2, cy, cz, false, true);
      addMesh(backWallGroup, new THREE.BoxGeometry(0.032, frameH, 0.022), wallMat, cx + frameW / 2, cy, cz, false, true);
    }
  }
  tagSurface(backWallGroup, 'wall');
  g.add(backWallGroup);

  const leftWallGroup = new THREE.Group();
  addMesh(leftWallGroup, new THREE.BoxGeometry(t, height, depth), wallMat, -width / 2 - t / 2, height / 2, 0, true, true);
  addMesh(leftWallGroup, new THREE.BoxGeometry(t + 0.01, 0.03, depth), outerPlasterMat, -width / 2 - t / 2, height + 0.015, 0, false, true);
  addMesh(leftWallGroup, new THREE.BoxGeometry(0.025, 0.1, depth), trimMat, -width / 2 + 0.012, 0.05, 0, false, true);
  tagSurface(leftWallGroup, 'wall');

  // --- ETKİLEŞİMLİ PENCERE (arch:window) ---
  const winW = Math.min(2.1, depth * 0.52);
  const winH = Math.min(1.95, height * 0.72);
  const winY = height * 0.54;
  const wx = -width / 2 + 0.015;
  const winGroup = new THREE.Group();
  const skyMat = new THREE.MeshBasicMaterial({ map: getWindowBackdropTexture(archState.windowOpen, lightMode) });
  addMesh(winGroup, new THREE.PlaneGeometry(winW - 0.08, winH - 0.08), skyMat, wx - 0.005, winY, 0, false, false).rotation.y = Math.PI / 2;
  // Outer fixed frame
  addMesh(winGroup, new THREE.BoxGeometry(0.05, 0.06, winW), darkFrameMat, wx, winY + winH / 2, 0, false, true);
  addMesh(winGroup, new THREE.BoxGeometry(0.05, 0.06, winW), darkFrameMat, wx, winY - winH / 2, 0, false, true);
  addMesh(winGroup, new THREE.BoxGeometry(0.05, winH, 0.06), darkFrameMat, wx, winY, -winW / 2, false, true);
  addMesh(winGroup, new THREE.BoxGeometry(0.05, winH, 0.06), darkFrameMat, wx, winY, winW / 2, false, true);
  addMesh(winGroup, new THREE.BoxGeometry(0.035, winH, 0.035), darkFrameMat, wx, winY, 0, false, true);
  // Hinged right window casement (gerçek açılır pencere kanadı!)
  const sashW = winW / 2 - 0.05;
  const winPivot = new THREE.Group();
  winPivot.position.set(wx + 0.02, winY, winW / 2 - 0.03);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#DCEEFF', transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.1 });
  addMesh(winPivot, new THREE.BoxGeometry(0.02, winH - 0.1, sashW), glassMat, 0, 0, -sashW / 2, false, false);
  addMesh(winPivot, new THREE.BoxGeometry(0.035, 0.04, sashW), darkFrameMat, 0, (winH - 0.1) / 2, -sashW / 2, false, false);
  addMesh(winPivot, new THREE.BoxGeometry(0.035, 0.04, sashW), darkFrameMat, 0, -(winH - 0.1) / 2, -sashW / 2, false, false);
  addMesh(winPivot, new THREE.BoxGeometry(0.035, winH - 0.1, 0.035), darkFrameMat, 0, 0, -sashW, false, false);
  addMesh(winPivot, new THREE.BoxGeometry(0.06, 0.11, 0.02), brassMat, 0.03, 0, -sashW + 0.03, false, false);
  winPivot.rotation.y = archState.windowOpen ? -0.78 : 0;
  winGroup.add(winPivot);
  tagInteractive(winGroup, 'arch:window');
  leftWallGroup.add(winGroup);

  // --- ETKİLEŞİMLİ PERDE (arch:curtain) ---
  const curtGroup = new THREE.Group();
  const curtMat = getFabricMaterial(archState.curtainHex || '#EFEAE0', 'linen');
  addMesh(curtGroup, new THREE.CylinderGeometry(0.013, 0.013, winW + 0.85, 12), brassMat, wx + 0.08, height - 0.16, 0, false, false).rotation.x = Math.PI / 2;
  const closed = !!archState.curtainClosed;
  const panelSpan = closed ? (winW / 2 + 0.24) : 0.34;
  const leftCurt = addMesh(curtGroup, new RoundedBoxGeometry(0.075, height - 0.18, panelSpan, 3, 0.03), curtMat, wx + 0.08, (height - 0.18) / 2 + 0.02, closed ? -panelSpan / 2 : -winW / 2 - 0.18, true, true);
  const rightCurt = addMesh(curtGroup, new RoundedBoxGeometry(0.075, height - 0.18, panelSpan, 3, 0.03), curtMat, wx + 0.08, (height - 0.18) / 2 + 0.02, closed ? panelSpan / 2 : winW / 2 + 0.18, true, true);
  tagInteractive(curtGroup, 'arch:curtain');
  leftWallGroup.add(curtGroup);
  g.add(leftWallGroup);

  // Right wall (+X) — tam yükseklik arka yarısı sabit + ön yarısı kamera kesitli
  const rightBackGroup = new THREE.Group();
  const rightHalfD = depth * 0.52;
  addMesh(rightBackGroup, new THREE.BoxGeometry(t, height, rightHalfD), wallMat, width / 2 + t / 2, height / 2, -depth / 2 + rightHalfD / 2, true, true);
  addMesh(rightBackGroup, new THREE.BoxGeometry(t + 0.01, 0.03, rightHalfD), outerPlasterMat, width / 2 + t / 2, height + 0.015, -depth / 2 + rightHalfD / 2, false, true);
  addMesh(rightBackGroup, new THREE.BoxGeometry(0.025, 0.1, rightHalfD), trimMat, width / 2 - 0.012, 0.05, -depth / 2 + rightHalfD / 2, false, true);
  tagSurface(rightBackGroup, 'wall');

  // --- ETKİLEŞİMLİ KAPI (arch:door) ---
  const doorGroup = new THREE.Group();
  const dx = width / 2 - 0.015;
  const dz = -depth * 0.25;
  const doorW = 0.86;
  const doorH = 2.08;
  addMesh(doorGroup, new THREE.BoxGeometry(0.07, doorH + 0.06, 0.05), trimMat, dx, (doorH + 0.06) / 2, dz - doorW / 2 - 0.025, true, true);
  addMesh(doorGroup, new THREE.BoxGeometry(0.07, doorH + 0.06, 0.05), trimMat, dx, (doorH + 0.06) / 2, dz + doorW / 2 + 0.025, true, true);
  addMesh(doorGroup, new THREE.BoxGeometry(0.07, 0.06, doorW + 0.1), trimMat, dx, doorH + 0.03, dz, true, true);
  const doorPivot = new THREE.Group();
  doorPivot.position.set(dx - 0.015, 0, dz - doorW / 2);
  const leafMat = new THREE.MeshStandardMaterial({ color: '#EAE5DC', roughness: 0.55 });
  addMesh(doorPivot, new RoundedBoxGeometry(0.045, doorH, doorW, 2, 0.008), leafMat, 0, doorH / 2, doorW / 2, true, true);
  addMesh(doorPivot, new THREE.BoxGeometry(0.052, 0.72, 0.56), trimMat, 0, 1.5, doorW / 2, false, true);
  addMesh(doorPivot, new THREE.BoxGeometry(0.052, 0.65, 0.56), trimMat, 0, 0.58, doorW / 2, false, true);
  addMesh(doorPivot, new THREE.BoxGeometry(0.09, 0.024, 0.12), brassMat, -0.04, 1.0, doorW - 0.11, false, false);
  doorPivot.rotation.y = archState.doorOpen ? -1.3 : 0;
  doorGroup.add(doorPivot);
  tagInteractive(doorGroup, 'arch:door');
  rightBackGroup.add(doorGroup);
  g.add(rightBackGroup);

  const rightFrontGroup = new THREE.Group();
  const rightFrontD = depth - rightHalfD;
  addMesh(rightFrontGroup, new THREE.BoxGeometry(t, height, rightFrontD), wallMat, width / 2 + t / 2, height / 2, depth / 2 - rightFrontD / 2, true, true);
  addMesh(rightFrontGroup, new THREE.BoxGeometry(t + 0.01, 0.03, rightFrontD), outerPlasterMat, width / 2 + t / 2, height + 0.015, depth / 2 - rightFrontD / 2, false, true);
  addMesh(rightFrontGroup, new THREE.BoxGeometry(0.025, 0.1, rightFrontD), trimMat, width / 2 - 0.012, 0.05, depth / 2 - rightFrontD / 2, false, true);
  tagSurface(rightFrontGroup, 'wall');
  g.add(rightFrontGroup);

  // Front wall (+Z) — 360° dönüşte arka/sol açıdan bakıldığında görünür, önden bakarken otomatik kesitlenir
  const frontWallGroup = new THREE.Group();
  addMesh(frontWallGroup, new THREE.BoxGeometry(width + t * 2, height, t), wallMat, 0, height / 2, depth / 2 + t / 2, true, true);
  addMesh(frontWallGroup, new THREE.BoxGeometry(width + t * 2, 0.03, t + 0.01), outerPlasterMat, 0, height + 0.015, depth / 2 + t / 2, false, true);
  addMesh(frontWallGroup, new THREE.BoxGeometry(width, 0.1, 0.025), trimMat, 0, 0.05, depth / 2 - 0.012, false, true);
  tagSurface(frontWallGroup, 'wall');
  g.add(frontWallGroup);

  // --- TAVAN & GİZLİ LED / KARTONPİYER / AHŞAP KİRİŞ / ÇITA / KASET / RAY SPOT ---
  const ceilingGroup = new THREE.Group();
  const ceilGlow = Math.max(0, Number(ceilingLight ?? 1)) * nightBoost;
  if (ceilingType === 'cove_led') {
    const ledMat = new THREE.MeshStandardMaterial({
      color: '#FFF5E4',
      emissive: '#FFD8A8',
      emissiveIntensity: 1.5 * ceilGlow,
      roughness: 0.3,
    });
    ledMat.userData.isLed = true;
    addMesh(ceilingGroup, new THREE.BoxGeometry(width, 0.14, 0.24), trimMat, 0, height - 0.07, -depth / 2 + 0.12, false, false);
    addMesh(ceilingGroup, new THREE.BoxGeometry(width - 0.2, 0.02, 0.04), ledMat, 0, height - 0.145, -depth / 2 + 0.22, false, false);
    addMesh(ceilingGroup, new THREE.BoxGeometry(0.24, 0.14, depth), trimMat, -width / 2 + 0.12, height - 0.07, 0, false, false);
    addMesh(ceilingGroup, new THREE.BoxGeometry(0.04, 0.02, depth - 0.2), ledMat, -width / 2 + 0.22, height - 0.145, 0, false, false);
    if (ceilGlow > 0.05) {
      const coveLight = new THREE.PointLight('#FFE7C4', 2.4 * ceilGlow, 9, 2);
      coveLight.position.set(0, height - 0.25, -depth / 2 + 0.65);
      ceilingGroup.add(coveLight);
    }
  } else if (ceilingType === 'cornice') {
    addMesh(ceilingGroup, new THREE.BoxGeometry(width, 0.09, 0.08), trimMat, 0, height - 0.045, -depth / 2 + 0.04, false, false);
    addMesh(ceilingGroup, new THREE.BoxGeometry(0.08, 0.09, depth), trimMat, -width / 2 + 0.04, height - 0.045, 0, false, false);
    if (ceilGlow > 0.05) {
      const spotLight = new THREE.PointLight('#FFF0D4', 2.0 * ceilGlow, 8, 2);
      spotLight.position.set(0, height - 0.2, 0);
      ceilingGroup.add(spotLight);
    }
  } else if (ceilingType === 'wood_beams') {
    const beamMat = getWoodMaterial('#7E5838', 0.55);
    const beamCount = Math.max(3, Math.round(depth / 1.1));
    for (let i = 0; i < beamCount; i++) {
      const bz = -depth / 2 + 0.45 + (i * (depth - 0.9)) / Math.max(1, beamCount - 1);
      addMesh(ceilingGroup, new THREE.BoxGeometry(width - 0.08, 0.14, 0.12), beamMat, 0, height - 0.07, bz, true, false);
    }
    if (ceilGlow > 0.05) {
      const bLight = new THREE.PointLight('#FFECD0', 1.8 * ceilGlow, 8, 2);
      bLight.position.set(0, height - 0.22, 0);
      ceilingGroup.add(bLight);
    }
  } else if (ceilingType === 'slat_ceiling') {
    const slatMat = getWoodMaterial('#A77F54', 0.48);
    const slatCount = Math.min(26, Math.floor(width / 0.2));
    for (let i = 0; i < slatCount; i++) {
      const sx = -width / 2 + 0.15 + (i * (width - 0.3)) / Math.max(1, slatCount - 1);
      addMesh(ceilingGroup, new THREE.BoxGeometry(0.05, 0.06, depth * 0.42), slatMat, sx, height - 0.03, -depth * 0.28, false, false);
    }
    if (ceilGlow > 0.05) {
      const sLight = new THREE.PointLight('#FFEED6', 1.9 * ceilGlow, 8, 2);
      sLight.position.set(0, height - 0.2, -depth * 0.2);
      ceilingGroup.add(sLight);
    }
  } else if (ceilingType === 'coffered') {
    for (const bx of [-width * 0.22, width * 0.22]) {
      addMesh(ceilingGroup, new THREE.BoxGeometry(0.14, 0.12, depth * 0.52), trimMat, bx, height - 0.06, -depth * 0.24, false, false);
    }
    addMesh(ceilingGroup, new THREE.BoxGeometry(width, 0.12, 0.14), trimMat, 0, height - 0.06, -depth * 0.24, false, false);
    addMesh(ceilingGroup, new THREE.BoxGeometry(width, 0.12, 0.16), trimMat, 0, height - 0.06, -depth / 2 + 0.08, false, false);
    if (ceilGlow > 0.05) {
      const cLight = new THREE.PointLight('#FFF2DC', 2.2 * ceilGlow, 9, 2);
      cLight.position.set(0, height - 0.22, -depth * 0.15);
      ceilingGroup.add(cLight);
    }
  } else if (ceilingType === 'track_light') {
    addMesh(ceilingGroup, new THREE.BoxGeometry(width * 0.68, 0.035, 0.045), darkFrameMat, 0, height - 0.025, -depth * 0.18, false, false);
    const spotGlowMat = new THREE.MeshStandardMaterial({ color: '#FFF5E4', emissive: '#FFD9A0', emissiveIntensity: 1.8 * ceilGlow });
    spotGlowMat.userData.isLed = true;
    for (let i = -2; i <= 2; i++) {
      const sx = i * (width * 0.14);
      addMesh(ceilingGroup, new THREE.CylinderGeometry(0.038, 0.044, 0.12, 12), darkFrameMat, sx, height - 0.1, -depth * 0.18, false, false);
      addMesh(ceilingGroup, new THREE.CylinderGeometry(0.032, 0.032, 0.015, 12), spotGlowMat, sx, height - 0.16, -depth * 0.18, false, false);
    }
    if (ceilGlow > 0.05) {
      const tLight = new THREE.PointLight('#FFF0D4', 2.5 * ceilGlow, 9, 2);
      tLight.position.set(0, height - 0.25, -depth * 0.15);
      ceilingGroup.add(tLight);
    }
  } else {
    addMesh(ceilingGroup, new THREE.BoxGeometry(width, 0.05, 0.06), trimMat, 0, height - 0.025, -depth / 2 + 0.03, false, false);
    addMesh(ceilingGroup, new THREE.BoxGeometry(0.06, 0.05, depth), trimMat, -width / 2 + 0.03, height - 0.025, 0, false, false);
  }
  if (lightMode === 'night' && ceilGlow > 0.05) {
    const nightFill = new THREE.PointLight('#FFC97A', 3.4, 10, 1.8);
    nightFill.position.set(0, height - 0.35, 0);
    ceilingGroup.add(nightFill);
  }
  tagSurface(ceilingGroup, 'ceiling');
  g.add(ceilingGroup);

  g.userData.archRefs = { winPivot, doorPivot, leftCurt, rightCurt };
  g.userData.wallGroups = {
    back: backWallGroup,
    left: leftWallGroup,
    rightBack: rightBackGroup,
    rightFront: rightFrontGroup,
    front: frontWallGroup,
    width,
    depth,
  };
  return g;
}

// 360° dönüşte kameranın önünü kapatan duvarı otomatik gizle, odaya bakan tüm duvarları %100 görünür tut
export function updateRoomCutaway(roomRoot, camera, is2d = false) {
  if (!roomRoot || !camera) return;
  const shell = roomRoot.children?.[0];
  const wg = shell?.userData?.wallGroups;
  if (!wg) return;
  if (is2d) {
    wg.back.visible = true;
    wg.left.visible = true;
    wg.rightBack.visible = true;
    wg.rightFront.visible = true;
    wg.front.visible = true;
    return;
  }
  const cx = camera.position.x;
  const cz = camera.position.z;
  const hideFront = cz > wg.depth * 0.22;
  const hideBack = cz < -wg.depth * 0.28;
  const hideLeft = cx < -wg.width * 0.28;
  const hideRightFront = cx > wg.width * 0.16;
  const hideRightBack = cx > wg.width * 0.62 && cz < -wg.depth * 0.1;

  wg.front.visible = !hideFront;
  wg.back.visible = !hideBack;
  wg.left.visible = !hideLeft;
  wg.rightFront.visible = !hideRightFront;
  wg.rightBack.visible = !hideRightBack;
}

// Yüksek kaliteli mimari mobilya modelleri + gerçek etkileşimli parçalar (kapak, çekmece, TV ekranı, lamba)
export function buildFurnitureMesh(itemData, roomHeight = 2.85) {
  const g = new THREE.Group();
  const { type, color = '#D6CFC4', fabricType = 'linen', isOpen = false, isOn = true, lightLevel = 1 } = itemData;
  const fabMat = getFabricMaterial(color, fabricType);
  const accentFab = getFabricMaterial('#B5854E', 'linen');
  const creamFab = getFabricMaterial('#F2EDE4', 'linen');
  const woodMat = getWoodMaterial('#8D643E');
  const brassMat = getBrassMaterial();
  const darkMetal = new THREE.MeshStandardMaterial({ color: '#22242C', roughness: 0.35, metalness: 0.72 });
  const marbleMat = new THREE.MeshPhysicalMaterial({ color: '#F3F0EA', roughness: 0.16, metalness: 0.05, clearcoat: 0.55 });
  const tintMats = [fabMat];
  const interactive = {};

  if (type === 'sofa') {
    addMesh(g, new RoundedBoxGeometry(2.22, 0.22, 0.94, 4, 0.05), fabMat, 0, 0.25, 0);
    for (let i = -1; i <= 1; i++) {
      addMesh(g, new RoundedBoxGeometry(0.64, 0.17, 0.72, 4, 0.07), fabMat, i * 0.65, 0.44, 0.07);
      const back = addMesh(g, new RoundedBoxGeometry(0.63, 0.42, 0.2, 4, 0.08), fabMat, i * 0.65, 0.68, -0.27);
      back.rotation.x = -0.15;
    }
    addMesh(g, new RoundedBoxGeometry(2.22, 0.48, 0.16, 4, 0.06), fabMat, 0, 0.54, -0.39);
    for (const s of [-1, 1]) {
      addMesh(g, new RoundedBoxGeometry(0.18, 0.44, 0.94, 4, 0.07), fabMat, s * 1.02, 0.45, 0);
      for (const sz of [-0.36, 0.36]) {
        addMesh(g, new THREE.CylinderGeometry(0.018, 0.012, 0.16, 12), brassMat, s * 0.96, 0.08, sz);
      }
    }
    const p1 = addMesh(g, new RoundedBoxGeometry(0.38, 0.36, 0.12, 4, 0.06), accentFab, -0.72, 0.66, -0.14);
    p1.rotation.set(-0.22, 0.28, 0.08);
    const p2 = addMesh(g, new RoundedBoxGeometry(0.38, 0.36, 0.12, 4, 0.06), creamFab, 0.72, 0.66, -0.14);
    p2.rotation.set(-0.22, -0.24, -0.08);
  } else if (type === 'lsofa') {
    addMesh(g, new RoundedBoxGeometry(2.68, 0.22, 0.94, 4, 0.05), fabMat, 0, 0.24, -0.38);
    addMesh(g, new RoundedBoxGeometry(0.96, 0.22, 1.72, 4, 0.05), fabMat, -0.86, 0.24, 0.02);
    for (let i = 0; i < 3; i++) {
      addMesh(g, new RoundedBoxGeometry(0.82, 0.16, 0.74, 4, 0.07), fabMat, -0.86 + i * 0.86, 0.43, -0.3);
      addMesh(g, new RoundedBoxGeometry(0.8, 0.4, 0.2, 4, 0.08), fabMat, -0.86 + i * 0.86, 0.66, -0.64).rotation.x = -0.15;
    }
    addMesh(g, new RoundedBoxGeometry(0.84, 0.16, 0.82, 4, 0.07), fabMat, -0.86, 0.43, 0.45);
    addMesh(g, new RoundedBoxGeometry(2.68, 0.48, 0.16, 4, 0.06), fabMat, 0, 0.54, -0.78);
    addMesh(g, new RoundedBoxGeometry(0.18, 0.42, 0.94, 4, 0.06), fabMat, 1.25, 0.44, -0.38);
    addMesh(g, new RoundedBoxGeometry(0.18, 0.42, 1.72, 4, 0.06), fabMat, -1.26, 0.44, 0.02);
  } else if (type === 'armchair') {
    addMesh(g, new RoundedBoxGeometry(0.78, 0.22, 0.78, 4, 0.07), fabMat, 0, 0.31, 0);
    addMesh(g, new RoundedBoxGeometry(0.64, 0.14, 0.64, 4, 0.06), fabMat, 0, 0.46, 0.04);
    addMesh(g, new RoundedBoxGeometry(0.76, 0.48, 0.16, 4, 0.07), fabMat, 0, 0.64, -0.31).rotation.x = -0.16;
    for (const s of [-1, 1]) {
      addMesh(g, new RoundedBoxGeometry(0.11, 0.34, 0.74, 4, 0.05), fabMat, s * 0.35, 0.48, 0);
      for (const sz of [-0.28, 0.28]) {
        addMesh(g, new THREE.CylinderGeometry(0.02, 0.013, 0.22, 12), woodMat, s * 0.3, 0.11, sz);
      }
    }
  } else if (type === 'coffeeTable') {
    const topMat = marbleMat.clone();
    topMat.color.set(color);
    tintMats[0] = topMat;
    addMesh(g, new THREE.CylinderGeometry(0.56, 0.56, 0.045, 48), topMat, 0, 0.4, 0);
    addMesh(g, new THREE.CylinderGeometry(0.57, 0.57, 0.018, 48), brassMat, 0, 0.378, 0);
    addMesh(g, new THREE.CylinderGeometry(0.28, 0.32, 0.36, 36), woodMat, 0, 0.19, 0);
    addMesh(g, new RoundedBoxGeometry(0.24, 0.032, 0.17, 2, 0.005), new THREE.MeshStandardMaterial({ color: '#2B2D38', roughness: 0.7 }), -0.15, 0.44, 0.04);
    addMesh(g, new RoundedBoxGeometry(0.21, 0.028, 0.15, 2, 0.005), new THREE.MeshStandardMaterial({ color: '#D5B081', roughness: 0.6 }), -0.14, 0.47, 0.04).rotation.y = 0.2;
    addMesh(g, new THREE.SphereGeometry(0.07, 20, 14), brassMat, 0.18, 0.47, -0.06);
  } else if (type === 'diningTable') {
    const tblMat = getWoodMaterial(color, 0.42);
    tintMats[0] = tblMat;
    addMesh(g, new RoundedBoxGeometry(1.85, 0.055, 0.94, 3, 0.015), tblMat, 0, 0.74, 0);
    for (const s of [-0.68, 0.68]) {
      addMesh(g, new RoundedBoxGeometry(0.08, 0.72, 0.62, 3, 0.02), darkMetal, s, 0.36, 0);
    }
    for (const sx of [-0.48, 0.48]) {
      for (const sz of [-0.64, 0.64]) {
        const ch = new THREE.Group();
        addMesh(ch, new RoundedBoxGeometry(0.46, 0.08, 0.45, 3, 0.03), creamFab, 0, 0.45, 0);
        addMesh(ch, new RoundedBoxGeometry(0.44, 0.38, 0.07, 3, 0.03), creamFab, 0, 0.68, -0.2);
        for (const lx of [-0.18, 0.18]) for (const lz of [-0.18, 0.18]) {
          addMesh(ch, new THREE.CylinderGeometry(0.014, 0.01, 0.44, 10), woodMat, lx, 0.22, lz);
        }
        ch.position.set(sx, 0, sz);
        ch.rotation.y = sz > 0 ? Math.PI : 0;
        g.add(ch);
      }
    }
  } else if (type === 'bed') {
    addMesh(g, new RoundedBoxGeometry(1.84, 0.3, 2.12, 4, 0.05), fabMat, 0, 0.22, 0);
    addMesh(g, new RoundedBoxGeometry(1.94, 1.12, 0.14, 4, 0.05), fabMat, 0, 0.62, -1.01);
    addMesh(g, new RoundedBoxGeometry(1.74, 0.22, 1.96, 4, 0.06), creamFab, 0, 0.45, 0.03);
    addMesh(g, new RoundedBoxGeometry(1.78, 0.18, 1.25, 4, 0.06), accentFab, 0, 0.5, 0.4);
    for (const s of [-0.44, 0.44]) {
      addMesh(g, new RoundedBoxGeometry(0.68, 0.16, 0.42, 4, 0.07), creamFab, s, 0.62, -0.72).rotation.x = 0.25;
    }
  } else if (type === 'wardrobe') {
    // Gerçek içi raflı + sürgülü açılır gardırop!
    const cabMat = new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.05 });
    const innerWood = getWoodMaterial('#B58C60', 0.6);
    tintMats[0] = cabMat;
    // Hollow shell (back, left, right, top, bottom + shelves)
    addMesh(g, new THREE.BoxGeometry(2.18, 2.26, 0.05), cabMat, 0, 1.13, -0.28);
    addMesh(g, new THREE.BoxGeometry(0.05, 2.26, 0.6), cabMat, -1.07, 1.13, 0);
    addMesh(g, new THREE.BoxGeometry(0.05, 2.26, 0.6), cabMat, 1.07, 1.13, 0);
    addMesh(g, new THREE.BoxGeometry(2.18, 0.05, 0.6), cabMat, 0, 2.24, 0);
    addMesh(g, new THREE.BoxGeometry(2.18, 0.08, 0.6), cabMat, 0, 0.04, 0);
    // Interior shelves & brass hanging rod
    addMesh(g, new THREE.BoxGeometry(0.03, 2.16, 0.52), innerWood, 0, 1.12, -0.02);
    for (const sy of [0.55, 1.05, 1.55]) {
      addMesh(g, new THREE.BoxGeometry(1.02, 0.03, 0.5), innerWood, 0.53, sy, -0.02);
    }
    addMesh(g, new THREE.CylinderGeometry(0.012, 0.012, 1.0, 10), brassMat, -0.53, 1.85, 0).rotation.z = Math.PI / 2;
    // Sliding doors
    const leftDoor = new THREE.Group();
    addMesh(leftDoor, new RoundedBoxGeometry(1.05, 2.16, 0.03, 2, 0.008), cabMat, 0, 1.13, 0.28);
    addMesh(leftDoor, new THREE.CylinderGeometry(0.012, 0.012, 0.45, 10), brassMat, 0.44, 1.12, 0.31);
    leftDoor.position.x = -0.53;
    g.add(leftDoor);

    const rightDoor = new THREE.Group();
    addMesh(rightDoor, new RoundedBoxGeometry(1.05, 2.16, 0.03, 2, 0.008), cabMat, 0, 1.13, 0.315);
    addMesh(rightDoor, new THREE.CylinderGeometry(0.012, 0.012, 0.45, 10), brassMat, -0.44, 1.12, 0.345);
    rightDoor.position.x = isOpen ? -0.32 : 0.53;
    g.add(rightDoor);
    interactive.slideDoor = rightDoor;
  } else if (type === 'tvUnit') {
    const unitMat = getWoodMaterial(color, 0.45);
    tintMats[0] = unitMat;
    addMesh(g, new RoundedBoxGeometry(2.08, 0.42, 0.44, 3, 0.02), unitMat, 0, 0.31, 0);
    // Pull-out center drawer
    const drawer = new THREE.Group();
    addMesh(drawer, new RoundedBoxGeometry(0.76, 0.24, 0.38, 2, 0.01), unitMat, 0, 0.31, 0.04);
    addMesh(drawer, new THREE.BoxGeometry(0.22, 0.018, 0.03), brassMat, 0, 0.33, 0.24);
    drawer.position.z = isOpen ? 0.24 : 0;
    g.add(drawer);
    interactive.drawer = drawer;

    for (const sx of [-0.88, 0.88]) for (const sz of [-0.16, 0.16]) {
      addMesh(g, new THREE.CylinderGeometry(0.015, 0.012, 0.12, 10), brassMat, sx, 0.06, sz);
    }
    // 65" OLED TV (gerçek açılır-kapanır ekran!)
    addMesh(g, new THREE.BoxGeometry(1.48, 0.86, 0.035), darkMetal, 0, 1.1, -0.06);
    const screenMat = new THREE.MeshStandardMaterial({
      color: isOn ? '#FFFFFF' : '#11141B',
      map: isOn ? getTvOnTexture() : null,
      emissive: isOn ? '#E6C79C' : '#000000',
      emissiveMap: isOn ? getTvOnTexture() : null,
      emissiveIntensity: isOn ? 0.85 : 0,
      roughness: isOn ? 0.25 : 0.08,
      metalness: isOn ? 0.1 : 0.55,
    });
    const screenMesh = addMesh(g, new THREE.PlaneGeometry(1.42, 0.8), screenMat, 0, 1.1, -0.04, false, false);
    const tvLight = new THREE.PointLight('#F5E6D3', isOn ? 1.2 : 0, 3.5, 2);
    tvLight.position.set(0, 1.1, 0.25);
    g.add(tvLight);
    interactive.tvScreenMat = screenMat;
    interactive.tvLight = tvLight;
    interactive.tvScreenMesh = screenMesh;
  } else if (type === 'chandelier') {
    const topY = roomHeight;
    const drop = 0.68;
    const lvl = isOn ? lightLevel : 0;
    addMesh(g, new THREE.CylinderGeometry(0.08, 0.08, 0.03, 20), brassMat, 0, topY - 0.015, 0, false, false);
    addMesh(g, new THREE.CylinderGeometry(0.004, 0.004, drop, 8), darkMetal, 0, topY - drop / 2, 0, false, false);
    const ringMat = new THREE.MeshStandardMaterial({ color, emissive: '#FFE4BC', emissiveIntensity: 1.2 * lvl, roughness: 0.25, metalness: 0.7 });
    tintMats[0] = ringMat;
    addMesh(g, new THREE.TorusGeometry(0.36, 0.018, 16, 48), ringMat, 0, topY - drop, 0, false, false).rotation.x = Math.PI / 2;
    addMesh(g, new THREE.TorusGeometry(0.24, 0.014, 16, 40), ringMat, 0.05, topY - drop - 0.14, 0, false, false).rotation.set(Math.PI / 2 + 0.18, 0.1, 0);
    const pt = new THREE.PointLight('#FFE2B8', 4.5 * lvl, 8, 2);
    pt.position.set(0, topY - drop - 0.08, 0);
    g.add(pt);
    interactive.pointLight = pt;
    interactive.baseIntensity = 4.5;
    interactive.emissiveMat = ringMat;
    interactive.baseEmissive = 1.2;
  } else if (type === 'floorLamp') {
    const lvl = isOn ? lightLevel : 0;
    addMesh(g, new THREE.CylinderGeometry(0.16, 0.18, 0.028, 32), brassMat, 0, 0.014, 0);
    addMesh(g, new THREE.CylinderGeometry(0.013, 0.013, 1.44, 12), brassMat, 0, 0.74, 0);
    const shadeMat = new THREE.MeshStandardMaterial({ color: '#F7F0E4', emissive: '#FFDCA8', emissiveIntensity: 1.0 * lvl, roughness: 0.85, side: THREE.DoubleSide });
    addMesh(g, new THREE.CylinderGeometry(0.16, 0.22, 0.3, 32, 1, true), shadeMat, 0, 1.5, 0, false, false);
    const pt = new THREE.PointLight('#FFD7A0', 3.2 * lvl, 5.5, 2);
    pt.position.set(0, 1.46, 0);
    g.add(pt);
    interactive.pointLight = pt;
    interactive.baseIntensity = 3.2;
    interactive.emissiveMat = shadeMat;
    interactive.baseEmissive = 1.0;
  } else if (type === 'tableLamp') {
    const lvl = isOn ? lightLevel : 0;
    addMesh(g, new THREE.SphereGeometry(0.1, 24, 18), brassMat, 0, 0.11, 0);
    addMesh(g, new THREE.CylinderGeometry(0.012, 0.012, 0.18, 10), brassMat, 0, 0.26, 0);
    const shadeMat = new THREE.MeshStandardMaterial({ color: '#F7F0E4', emissive: '#FFDCA8', emissiveIntensity: 1.0 * lvl, roughness: 0.85, side: THREE.DoubleSide });
    addMesh(g, new THREE.CylinderGeometry(0.11, 0.16, 0.2, 28, 1, true), shadeMat, 0, 0.42, 0, false, false);
    const pt = new THREE.PointLight('#FFD7A0', 2.4 * lvl, 4.5, 2);
    pt.position.set(0, 0.4, 0);
    g.add(pt);
    interactive.pointLight = pt;
    interactive.baseIntensity = 2.4;
    interactive.emissiveMat = shadeMat;
    interactive.baseEmissive = 1.0;
  } else if (type === 'kitchenCabinet') {
    const cabMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.04 });
    tintMats[0] = cabMat;
    addMesh(g, new RoundedBoxGeometry(2.58, 0.86, 0.62, 2, 0.01), cabMat, 0, 0.43, 0);
    addMesh(g, new THREE.BoxGeometry(2.6, 0.045, 0.64), marbleMat, 0, 0.88, 0);
    addMesh(g, new RoundedBoxGeometry(2.58, 0.78, 0.36, 2, 0.01), cabMat, 0, 1.84, -0.13);
    // Pull-out kitchen drawer!
    const drawer = new THREE.Group();
    addMesh(drawer, new RoundedBoxGeometry(0.84, 0.26, 0.56, 2, 0.01), cabMat, -0.78, 0.64, 0.05);
    addMesh(drawer, new THREE.BoxGeometry(0.24, 0.018, 0.03), brassMat, -0.78, 0.68, 0.34);
    drawer.position.z = isOpen ? 0.32 : 0;
    g.add(drawer);
    interactive.drawer = drawer;
    addMesh(g, new THREE.BoxGeometry(0.56, 0.02, 0.4), darkMetal, 0.35, 0.91, 0);
    addMesh(g, new THREE.CylinderGeometry(0.014, 0.014, 0.24, 12), brassMat, 0.35, 1.02, -0.22);
    addMesh(g, new THREE.BoxGeometry(2.4, 0.015, 0.03), new THREE.MeshStandardMaterial({ color: '#FFF4E0', emissive: '#FFD8A0', emissiveIntensity: 1.5 }), 0, 1.44, -0.12, false, false);
  } else if (type === 'kitchenIsland') {
    const cabMat = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.05 });
    tintMats[0] = cabMat;
    addMesh(g, new RoundedBoxGeometry(1.78, 0.88, 0.82, 3, 0.015), cabMat, 0, 0.44, 0);
    addMesh(g, new THREE.BoxGeometry(1.82, 0.05, 0.86), marbleMat, 0, 0.9, 0);
  } else if (type === 'bathVanity') {
    const vanMat = getWoodMaterial(color, 0.45);
    tintMats[0] = vanMat;
    addMesh(g, new RoundedBoxGeometry(1.18, 0.56, 0.5, 3, 0.015), vanMat, 0, 0.58, 0);
    const drawer = new THREE.Group();
    addMesh(drawer, new RoundedBoxGeometry(1.06, 0.22, 0.44, 2, 0.01), vanMat, 0, 0.68, 0.05);
    addMesh(drawer, new THREE.BoxGeometry(0.28, 0.018, 0.03), brassMat, 0, 0.7, 0.28);
    drawer.position.z = isOpen ? 0.26 : 0;
    g.add(drawer);
    interactive.drawer = drawer;
    addMesh(g, new THREE.BoxGeometry(1.2, 0.04, 0.52), marbleMat, 0, 0.88, 0);
    addMesh(g, new THREE.CylinderGeometry(0.22, 0.16, 0.13, 32), new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.12, clearcoat: 0.8 }), 0, 0.96, 0.02);
    addMesh(g, new THREE.CylinderGeometry(0.012, 0.012, 0.2, 10), brassMat, 0, 1.0, -0.18);
    addMesh(g, new THREE.CylinderGeometry(0.42, 0.42, 0.025, 40), new THREE.MeshStandardMaterial({ color: '#DCE4EC', roughness: 0.08, metalness: 0.9 }), 0, 1.54, -0.22).rotation.x = Math.PI / 2;
    const mirrorLed = new THREE.MeshStandardMaterial({ color: '#FFF6E5', emissive: '#FFE0B2', emissiveIntensity: isOn ? 1.4 : 0.05 });
    addMesh(g, new THREE.TorusGeometry(0.43, 0.012, 12, 40), mirrorLed, 0, 1.54, -0.24);
    interactive.emissiveMat = mirrorLed;
    interactive.baseEmissive = 1.4;
  } else if (type === 'rug') {
    addMesh(g, new RoundedBoxGeometry(2.6, 0.018, 1.8, 2, 0.008), fabMat, 0, 0.009, 0, false, true);
  } else if (type === 'plant') {
    const potMat = new THREE.MeshStandardMaterial({ color: '#DFD7CA', roughness: 0.65 });
    addMesh(g, new THREE.CylinderGeometry(0.2, 0.15, 0.34, 24), potMat, 0, 0.17, 0);
    addMesh(g, new THREE.CylinderGeometry(0.018, 0.025, 0.95, 8), woodMat, 0, 0.72, 0);
    const leafMat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, side: THREE.DoubleSide });
    tintMats[0] = leafMat;
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39;
      const y = 0.62 + (i / 16) * 0.72;
      const lf = addMesh(g, new THREE.SphereGeometry(0.14, 12, 8), leafMat, Math.cos(a) * 0.18, y, Math.sin(a) * 0.18);
      lf.scale.set(1.2, 0.28, 0.85);
      lf.rotation.set(0.35, a, 0.2);
    }
  } else if (type === 'wallArt') {
    addMesh(g, new THREE.BoxGeometry(1.12, 0.86, 0.035), brassMat, 0, 1.62, 0, true, false);
    addMesh(g, new THREE.BoxGeometry(1.04, 0.78, 0.04), new THREE.MeshStandardMaterial({ color: '#F6F2EB', roughness: 0.9 }), 0, 1.62, 0.004, false, false);
    addMesh(g, new THREE.CircleGeometry(0.2, 32), new THREE.MeshStandardMaterial({ color, roughness: 0.8 }), -0.14, 1.66, 0.026, false, false);
    addMesh(g, new THREE.PlaneGeometry(0.32, 0.44), new THREE.MeshStandardMaterial({ color: '#2B2D38', roughness: 0.8 }), 0.18, 1.56, 0.026, false, false);
  } else if (type === 'curtain') {
    addMesh(g, new THREE.CylinderGeometry(0.014, 0.014, 2.24, 12), brassMat, 0, 2.68, 0).rotation.z = Math.PI / 2;
    const span = isOpen ? 0.36 : 1.05;
    const leftP = addMesh(g, new RoundedBoxGeometry(span, 2.66, 0.12, 3, 0.04), fabMat, isOpen ? -0.88 : -0.53, 1.33, 0);
    const rightP = addMesh(g, new RoundedBoxGeometry(span, 2.66, 0.12, 3, 0.04), fabMat, isOpen ? 0.88 : 0.53, 1.33, 0);
    interactive.curtainLeft = leftP;
    interactive.curtainRight = rightP;
  } else if (type === 'pouf') {
    addMesh(g, new THREE.CylinderGeometry(0.27, 0.27, 0.06, 28), brassMat, 0, 0.03, 0);
    addMesh(g, new THREE.CylinderGeometry(0.29, 0.28, 0.36, 28), fabMat, 0, 0.24, 0);
  } else if (type === 'sideTable') {
    addMesh(g, new THREE.CylinderGeometry(0.23, 0.23, 0.035, 28), marbleMat, 0, 0.54, 0);
    addMesh(g, new THREE.CylinderGeometry(0.022, 0.022, 0.52, 16), brassMat, 0, 0.26, 0);
    addMesh(g, new THREE.CylinderGeometry(0.18, 0.19, 0.024, 24), brassMat, 0, 0.012, 0);
    tintMats[0] = marbleMat;
  } else if (type === 'singleBed') {
    addMesh(g, new RoundedBoxGeometry(1.12, 0.26, 2.02, 3, 0.04), fabMat, 0, 0.18, 0);
    addMesh(g, new RoundedBoxGeometry(1.16, 0.96, 0.1, 4, 0.04), fabMat, 0, 0.54, -0.98);
    addMesh(g, new RoundedBoxGeometry(1.04, 0.2, 1.92, 4, 0.06), creamFab, 0, 0.38, 0.02);
    addMesh(g, new RoundedBoxGeometry(0.62, 0.12, 0.36, 3, 0.05), accentFab, 0, 0.52, -0.68);
  } else if (type === 'consoleTable') {
    const cMat = getWoodMaterial(color);
    tintMats[0] = cMat;
    addMesh(g, new RoundedBoxGeometry(1.35, 0.045, 0.38, 2, 0.01), marbleMat, 0, 0.8, 0);
    addMesh(g, new RoundedBoxGeometry(1.26, 0.14, 0.34, 2, 0.01), cMat, 0, 0.7, 0);
    for (const sx of [-0.58, 0.58]) {
      for (const sz of [-0.14, 0.14]) {
        addMesh(g, new THREE.CylinderGeometry(0.016, 0.012, 0.64, 12), brassMat, sx, 0.32, sz);
      }
    }
  } else if (type === 'desk') {
    const dMat = getWoodMaterial(color);
    tintMats[0] = dMat;
    addMesh(g, new RoundedBoxGeometry(1.5, 0.045, 0.72, 2, 0.012), dMat, 0, 0.74, 0);
    for (const sx of [-0.68, 0.68]) {
      addMesh(g, new THREE.BoxGeometry(0.05, 0.72, 0.64), darkMetal, sx, 0.36, 0);
    }
    // Widescreen monitor on desk
    addMesh(g, new THREE.BoxGeometry(0.04, 0.16, 0.04), darkMetal, 0, 0.84, -0.2);
    addMesh(g, new RoundedBoxGeometry(0.68, 0.38, 0.025, 2, 0.008), darkMetal, 0, 1.02, -0.2);
    addMesh(g, new THREE.PlaneGeometry(0.64, 0.34), new THREE.MeshBasicMaterial({ map: getTvOnTexture() }), 0, 1.02, -0.186, false, false);
  } else if (type === 'officeChair') {
    addMesh(g, new THREE.CylinderGeometry(0.24, 0.24, 0.04, 16), darkMetal, 0, 0.04, 0);
    addMesh(g, new THREE.CylinderGeometry(0.028, 0.028, 0.42, 12), darkMetal, 0, 0.25, 0);
    addMesh(g, new RoundedBoxGeometry(0.52, 0.09, 0.48, 3, 0.03), fabMat, 0, 0.48, 0);
    addMesh(g, new RoundedBoxGeometry(0.48, 0.52, 0.08, 3, 0.03), fabMat, 0, 0.78, -0.22);
    for (const sx of [-0.26, 0.26]) {
      addMesh(g, new THREE.BoxGeometry(0.04, 0.22, 0.34), darkMetal, sx, 0.6, 0);
    }
  } else if (type === 'bookshelf') {
    const bMat = getWoodMaterial(color);
    tintMats[0] = bMat;
    for (const sx of [-0.52, 0.52]) {
      for (const sz of [-0.16, 0.16]) {
        addMesh(g, new THREE.BoxGeometry(0.03, 2.04, 0.03), darkMetal, sx, 1.02, sz);
      }
    }
    const bookCols = ['#B5854E', '#313D4B', '#89A083', '#C68B73', '#EFECE3'];
    for (let r = 0; r < 5; r++) {
      const sy = 0.24 + r * 0.42;
      addMesh(g, new THREE.BoxGeometry(1.06, 0.03, 0.34), bMat, 0, sy, 0);
      for (let b = 0; b < 5; b++) {
        addMesh(g, new THREE.BoxGeometry(0.045, 0.22 + (b % 3) * 0.03, 0.18), new THREE.MeshStandardMaterial({ color: bookCols[(r + b) % bookCols.length], roughness: 0.7 }), -0.34 + b * 0.06, sy + 0.13, -0.02);
      }
    }
  } else if (type === 'dresser') {
    const drMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45 });
    tintMats[0] = drMat;
    addMesh(g, new RoundedBoxGeometry(1.24, 0.78, 0.46, 2, 0.015), drMat, 0, 0.48, 0);
    for (const sx of [-0.54, 0.54]) {
      for (const sz of [-0.16, 0.16]) addMesh(g, new THREE.CylinderGeometry(0.016, 0.012, 0.1, 10), brassMat, sx, 0.05, sz);
    }
    const topDrawer = new THREE.Group();
    addMesh(topDrawer, new RoundedBoxGeometry(1.16, 0.21, 0.4, 2, 0.01), drMat, 0, 0.72, 0.04);
    addMesh(topDrawer, new THREE.BoxGeometry(0.28, 0.02, 0.03), brassMat, 0, 0.72, 0.255);
    topDrawer.position.z = isOpen ? 0.26 : 0;
    g.add(topDrawer);
    interactive.drawer = topDrawer;
    addMesh(g, new THREE.BoxGeometry(0.28, 0.02, 0.03), brassMat, 0, 0.48, 0.245);
    addMesh(g, new THREE.BoxGeometry(0.28, 0.02, 0.03), brassMat, 0, 0.25, 0.245);
  } else if (type === 'shoeCabinet') {
    const sMat = new THREE.MeshStandardMaterial({ color, roughness: 0.48 });
    tintMats[0] = sMat;
    addMesh(g, new RoundedBoxGeometry(1.18, 2.06, 0.4, 2, 0.015), sMat, 0, 1.03, 0);
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.56, 0, 0.2);
    addMesh(doorPivot, new RoundedBoxGeometry(0.56, 1.98, 0.03, 2, 0.008), sMat, 0.28, 1.03, 0.015);
    addMesh(doorPivot, new THREE.BoxGeometry(0.02, 0.26, 0.03), brassMat, 0.5, 1.05, 0.04);
    doorPivot.rotation.y = isOpen ? -1.1 : 0;
    g.add(doorPivot);
    interactive.swingDoor = doorPivot;
    addMesh(g, new THREE.BoxGeometry(0.02, 0.26, 0.03), brassMat, 0.06, 1.05, 0.22);
  } else if (type === 'pendantTriple') {
    const on = isOn !== false;
    const lvl = on ? lightLevel : 0;
    addMesh(g, new THREE.BoxGeometry(1.02, 0.04, 0.14), brassMat, 0, roomHeight - 0.02, 0, false, false);
    const globeMat = new THREE.MeshStandardMaterial({ color: '#FFF8EE', emissive: '#FFDBA4', emissiveIntensity: 1.6 * lvl, roughness: 0.22 });
    for (const sx of [-0.36, 0, 0.36]) {
      addMesh(g, new THREE.CylinderGeometry(0.006, 0.006, 0.62, 8), darkMetal, sx, roomHeight - 0.34, 0, false, false);
      addMesh(g, new THREE.SphereGeometry(0.11, 20, 16), globeMat, sx, roomHeight - 0.68, 0, false, false);
    }
    const pLight = new THREE.PointLight('#FFE7C2', 3.4 * lvl, 9, 2);
    pLight.position.set(0, roomHeight - 0.8, 0);
    g.add(pLight);
    interactive.pointLight = pLight;
    interactive.emissiveMat = globeMat;
    interactive.baseIntensity = 3.4;
    interactive.baseEmissive = 1.6;
  } else if (type === 'wallSconce') {
    const on = isOn !== false;
    const lvl = on ? lightLevel : 0;
    addMesh(g, new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), brassMat, 0, 1.68, 0).rotation.x = Math.PI / 2;
    const glowMat = new THREE.MeshStandardMaterial({ color: '#FFF7E8', emissive: '#FFD89C', emissiveIntensity: 1.7 * lvl, roughness: 0.25 });
    addMesh(g, new THREE.CylinderGeometry(0.038, 0.038, 0.34, 16), glowMat, 0, 1.68, 0.06);
    const wLight = new THREE.PointLight('#FFE4B8', 2.2 * lvl, 6, 2);
    wLight.position.set(0, 1.68, 0.22);
    g.add(wLight);
    interactive.pointLight = wLight;
    interactive.emissiveMat = glowMat;
    interactive.baseIntensity = 2.2;
    interactive.baseEmissive = 1.7;
  } else if (type === 'fridge') {
    const fMat = new THREE.MeshStandardMaterial({ color, roughness: 0.26, metalness: 0.58 });
    tintMats[0] = fMat;
    addMesh(g, new RoundedBoxGeometry(0.9, 1.9, 0.68, 3, 0.02), fMat, 0, 0.95, 0);
    const fDoor = new THREE.Group();
    fDoor.position.set(0.44, 0, 0.34);
    addMesh(fDoor, new RoundedBoxGeometry(0.43, 1.84, 0.04, 2, 0.01), fMat, -0.22, 0.95, 0.02);
    addMesh(fDoor, new THREE.BoxGeometry(0.02, 0.52, 0.03), darkMetal, -0.38, 1.08, 0.05);
    fDoor.rotation.y = isOpen ? 1.05 : 0;
    g.add(fDoor);
    interactive.swingDoor = fDoor;
    addMesh(g, new THREE.BoxGeometry(0.02, 0.52, 0.03), darkMetal, -0.06, 1.08, 0.37);
  } else if (type === 'diningChair') {
    addMesh(g, new RoundedBoxGeometry(0.48, 0.07, 0.46, 3, 0.02), fabMat, 0, 0.46, 0);
    addMesh(g, new RoundedBoxGeometry(0.46, 0.36, 0.06, 3, 0.025), fabMat, 0, 0.68, -0.2);
    for (const sx of [-0.2, 0.2]) {
      for (const sz of [-0.19, 0.19]) addMesh(g, new THREE.CylinderGeometry(0.016, 0.012, 0.45, 10), woodMat, sx, 0.225, sz);
    }
  } else if (type === 'barStool') {
    addMesh(g, new RoundedBoxGeometry(0.4, 0.07, 0.38, 3, 0.025), fabMat, 0, 0.72, 0);
    addMesh(g, new RoundedBoxGeometry(0.38, 0.22, 0.05, 3, 0.02), fabMat, 0, 0.84, -0.16);
    for (const sx of [-0.16, 0.16]) {
      for (const sz of [-0.15, 0.15]) addMesh(g, new THREE.CylinderGeometry(0.012, 0.01, 0.7, 10), brassMat, sx, 0.35, sz);
    }
    addMesh(g, new THREE.TorusGeometry(0.16, 0.01, 8, 24), brassMat, 0, 0.26, 0).rotation.x = Math.PI / 2;
  } else if (type === 'showerCabin') {
    const trayMat = new THREE.MeshStandardMaterial({ color: '#F3F2EE', roughness: 0.25 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#E2F1FA', transparent: true, opacity: 0.32, roughness: 0.08 });
    const profMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.6 });
    tintMats[0] = profMat;
    addMesh(g, new RoundedBoxGeometry(1.08, 0.08, 1.08, 2, 0.01), trayMat, 0, 0.04, 0);
    addMesh(g, new THREE.BoxGeometry(1.06, 2.02, 0.02), glassMat, 0, 1.08, 0.52, false, false);
    addMesh(g, new THREE.BoxGeometry(0.02, 2.02, 1.06), glassMat, 0.52, 1.08, 0, false, false);
    addMesh(g, new THREE.BoxGeometry(1.08, 0.04, 0.04), profMat, 0, 2.09, 0.52);
    addMesh(g, new THREE.BoxGeometry(0.04, 0.04, 1.08), profMat, 0.52, 2.09, 0);
    addMesh(g, new THREE.CylinderGeometry(0.014, 0.014, 1.75, 10), profMat, -0.44, 1.02, -0.44);
    addMesh(g, new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20), profMat, -0.26, 1.92, -0.44);
  } else if (type === 'bathtub') {
    const tubMat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.16, clearcoat: 0.6 });
    tintMats[0] = tubMat;
    addMesh(g, new RoundedBoxGeometry(1.7, 0.56, 0.8, 5, 0.14), tubMat, 0, 0.28, 0);
    addMesh(g, new RoundedBoxGeometry(1.52, 0.06, 0.64, 4, 0.08), new THREE.MeshStandardMaterial({ color: '#DDE6EC', roughness: 0.2 }), 0, 0.54, 0);
    addMesh(g, new THREE.CylinderGeometry(0.02, 0.02, 0.78, 12), brassMat, 0.76, 0.39, -0.34);
    addMesh(g, new THREE.BoxGeometry(0.18, 0.03, 0.03), brassMat, 0.68, 0.76, -0.34);
  } else if (type === 'wcUnit') {
    const cerMat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.15, clearcoat: 0.65 });
    tintMats[0] = cerMat;
    addMesh(g, new RoundedBoxGeometry(0.4, 0.38, 0.52, 4, 0.09), cerMat, 0, 0.36, 0.02);
    addMesh(g, new RoundedBoxGeometry(0.38, 0.04, 0.44, 3, 0.02), cerMat, 0, 0.56, 0.04);
    addMesh(g, new THREE.BoxGeometry(0.22, 0.14, 0.025), brassMat, 0, 1.02, -0.26);
  } else if (type === 'floorMirror') {
    const frMat = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.72 });
    tintMats[0] = frMat;
    addMesh(g, new RoundedBoxGeometry(0.72, 1.82, 0.045, 3, 0.015), frMat, 0, 0.91, 0);
    const mGlass = new THREE.MeshPhysicalMaterial({ color: '#E8F0F6', roughness: 0.06, metalness: 0.85, clearcoat: 0.9 });
    addMesh(g, new THREE.PlaneGeometry(0.64, 1.74), mGlass, 0, 0.91, 0.025, false, false);
  } else if (type === 'fireplace') {
    const on = isOn !== false;
    const lvl = on ? lightLevel : 0;
    const fpMat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.2, clearcoat: 0.4 });
    tintMats[0] = fpMat;
    addMesh(g, new RoundedBoxGeometry(1.34, 1.04, 0.34, 3, 0.02), fpMat, 0, 0.52, 0);
    addMesh(g, new THREE.BoxGeometry(0.86, 0.48, 0.24), darkMetal, 0, 0.38, 0.06);
    const flameMat = new THREE.MeshStandardMaterial({ color: '#FF9233', emissive: '#FF6A00', emissiveIntensity: 2.2 * lvl, roughness: 0.3 });
    flameMat.userData.isLed = true;
    addMesh(g, new THREE.BoxGeometry(0.74, 0.16, 0.08), flameMat, 0, 0.26, 0.15, false, false);
    const fpLight = new THREE.PointLight('#FF9642', 2.6 * lvl, 6, 2);
    fpLight.position.set(0, 0.42, 0.35);
    g.add(fpLight);
    interactive.pointLight = fpLight;
    interactive.emissiveMat = flameMat;
    interactive.baseIntensity = 2.6;
    interactive.baseEmissive = 2.2;
  } else {
    buildExtraFurnitureModel(type, g, {
      color,
      fabricType,
      roomH: roomHeight,
      isOn,
      lightLevel,
      tintMats,
      interactive,
      getFabricMaterial,
      getWoodMaterial,
      getBrassMaterial,
      getMarbleMaterial,
      getDarkMetalMaterial,
      getGlassMaterial,
    });
  }

  g.userData.tintMats = tintMats;
  g.userData.interactive = interactive;
  finalizePbrGroup(g, type);
  return g;
}

const NO_CONTACT_SHADOW_TYPES = new Set([
  'rug', 'curtain', 'wallArt', 'wallSconce', 'wall_shelf', 'wall_clock',
  'chandelier', 'pendantTriple', 'spot_light', 'led_strip', 'headboard',
]);

// Tüm mobilyalara (ilk açılış veya sonradan eklenen 1–20+ parça) tutarlı PBR ışık yansıması ve temas gölgesi uygula
function finalizePbrGroup(g, type) {
  g.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (m.envMapIntensity === undefined || m.envMapIntensity < 1.0) {
          m.envMapIntensity = (m.metalness ?? 0) > 0.5 ? 1.35 : 1.12;
        }
      });
    }
  });
  if (!NO_CONTACT_SHADOW_TYPES.has(type) && g.children.length > 0) {
    const box = new THREE.Box3().setFromObject(g);
    const sz = box.getSize(new THREE.Vector3());
    const ctr = box.getCenter(new THREE.Vector3());
    if (sz.x > 0.1 && sz.z > 0.1 && box.min.y < 0.25) {
      const aoMat = new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(sz.x * 1.18, sz.z * 1.18), aoMat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(ctr.x, 0.004, ctr.z);
      plane.userData.isContactShadow = true;
      plane.renderOrder = 1;
      g.add(plane);
    }
  }
}

// Canlı renk + kumaş/yüzey güncellemesi (GLB modellerini bozmadan veya silmeden gerçekçiliği %100 korur!)
export function applyPbrColorAndSurface(obj, color, fabricType = 'velvet', surfaceFinish = 'satin', defaultColor = '') {
  if (!obj) return;
  const isCustomColor = Boolean(color && defaultColor && color.toLowerCase() !== defaultColor.toLowerCase());

  // 1) Prosedürel PBR materyalleri
  (obj.userData.tintMats || []).forEach((m) => {
    if (!m) return;
    if (color && m.color) m.color.set(color);
    if (m.userData?.pbrKind === 'fabric') {
      const { map, normalMap, roughnessMap } = getFabricPbrMaps(fabricType);
      m.map = map;
      m.normalMap = normalMap;
      m.roughnessMap = roughnessMap;
      const isLeather = fabricType === 'leather';
      const isVelvet = fabricType === 'velvet';
      const isBoucle = fabricType === 'boucle';
      m.roughness = isLeather ? 0.34 : isVelvet ? 0.72 : isBoucle ? 0.92 : 0.86;
      m.metalness = isLeather ? 0.05 : 0.01;
      if ('sheen' in m) m.sheen = isVelvet ? 0.92 : isBoucle ? 0.62 : isLeather ? 0.14 : 0.45;
      if ('sheenRoughness' in m) m.sheenRoughness = isVelvet ? 0.42 : isBoucle ? 0.72 : 0.65;
      if ('clearcoat' in m) m.clearcoat = isLeather ? 0.24 : 0;
      m.needsUpdate = true;
    } else if (surfaceFinish && (m.userData?.pbrKind === 'wood' || m.userData?.pbrKind === 'stone' || m.userData?.pbrKind === 'metal')) {
      if (surfaceFinish === 'matte') {
        m.roughness = Math.min(0.85, (m.userData.pbrKind === 'metal' ? 0.46 : 0.72));
        if ('clearcoat' in m) m.clearcoat = 0.02;
      } else if (surfaceFinish === 'glossy') {
        m.roughness = m.userData.pbrKind === 'metal' ? 0.14 : 0.16;
        if ('clearcoat' in m) m.clearcoat = 0.65;
      } else {
        m.roughness = m.userData.pbrKind === 'metal' ? 0.26 : m.userData.pbrKind === 'stone' ? 0.22 : 0.42;
        if ('clearcoat' in m) m.clearcoat = m.userData.pbrKind === 'stone' ? 0.42 : 0.16;
      }
      m.needsUpdate = true;
    }
  });

  // 2) Gerçek GLB modelleri (kıvrım, dikiş ve normalMap'i koruyarak gerçekçi renk/kumaş uygula)
  (obj.userData.glbTintMats || []).forEach((m) => {
    if (!m) return;
    if (isCustomColor) {
      if (m.userData.origMap) {
        const neutral = getNeutralLuminanceMap(m.userData.origMap);
        if (neutral) m.map = neutral;
      }
      m.color?.set(color);
    } else if (m.userData.origMap) {
      m.map = m.userData.origMap;
      if (m.userData.origColor) m.color?.copy(m.userData.origColor);
    }
    const isLeather = fabricType === 'leather';
    const isVelvet = fabricType === 'velvet';
    const isBoucle = fabricType === 'boucle';
    m.roughness = isLeather ? 0.34 : isVelvet ? 0.74 : isBoucle ? 0.92 : 0.84;
    if ('sheen' in m) m.sheen = isVelvet ? 0.92 : isBoucle ? 0.6 : isLeather ? 0.12 : 0.42;
    if ('clearcoat' in m) m.clearcoat = isLeather ? 0.26 : 0;
    m.envMapIntensity = 1.18;
    m.needsUpdate = true;
  });
}

// Eşya etkileşim durumlarını anında (canlı animasyonlu) güncelle
export function applyItemInteractiveState(obj, it, lampMult = 1) {
  const inter = obj?.userData?.interactive;
  if (!inter) return;
  if (inter.pointLight) {
    const lvl = it.isOn === false ? 0 : (it.lightLevel ?? 1) * lampMult;
    inter.pointLight.intensity = (inter.baseIntensity || 3) * lvl;
  }
  if (inter.emissiveMat) {
    const lvl = it.isOn === false ? 0 : (it.lightLevel ?? 1) * Math.max(0.6, lampMult);
    inter.emissiveMat.emissiveIntensity = (inter.baseEmissive || 1) * lvl;
  }
  if (inter.tvScreenMat) {
    const on = it.isOn !== false;
    inter.tvScreenMat.color.set(on ? '#FFFFFF' : '#11141B');
    inter.tvScreenMat.map = on ? getTvOnTexture() : null;
    inter.tvScreenMat.emissive.set(on ? '#E6C79C' : '#000000');
    inter.tvScreenMat.emissiveMap = on ? getTvOnTexture() : null;
    inter.tvScreenMat.emissiveIntensity = on ? 0.85 : 0;
    inter.tvScreenMat.needsUpdate = true;
    if (inter.tvLight) inter.tvLight.intensity = on ? 1.2 : 0;
  }
  if (inter.slideDoor) {
    inter.slideDoor.userData.targetX = it.isOpen ? -0.32 : 0.53;
  }
  if (inter.drawer) {
    inter.drawer.userData.targetZ = it.isOpen ? 0.28 : 0;
  }
  if (inter.swingDoor) {
    inter.swingDoor.userData.targetRotY = it.isOpen ? (it.type === 'fridge' ? 1.05 : -1.1) : 0;
  }
}

// Her karede kapak / çekmece / kapı / pencere yumuşak animasyonlarını ilerlet
export function stepStudioAnimations(itemsGroup) {
  if (!itemsGroup) return;
  itemsGroup.children.forEach((obj) => {
    const inter = obj?.userData?.interactive;
    if (!inter) return;
    if (inter.slideDoor && inter.slideDoor.userData.targetX !== undefined) {
      inter.slideDoor.position.x += (inter.slideDoor.userData.targetX - inter.slideDoor.position.x) * 0.16;
    }
    if (inter.drawer && inter.drawer.userData.targetZ !== undefined) {
      inter.drawer.position.z += (inter.drawer.userData.targetZ - inter.drawer.position.z) * 0.16;
    }
    if (inter.swingDoor && inter.swingDoor.userData.targetRotY !== undefined) {
      inter.swingDoor.rotation.y += (inter.swingDoor.userData.targetRotY - inter.swingDoor.rotation.y) * 0.16;
    }
  });
}

// Gerçek lisanslı .glb PBR modeli (arka planda kademeli yüklenir)
export function tryUpgradeWithRealGlb(group, type, targetSize, onDone) {
  const url = REAL_GLB_MODELS[type];
  if (!url) return;

  if (!GLB_CACHE.has(type)) {
    const promise = new Promise((resolve) => {
      try {
        if (!gltfLoader) gltfLoader = new GLTFLoader();
        gltfLoader.load(url, (gltf) => resolve(gltf?.scene || null), undefined, () => resolve(null));
      } catch {
        resolve(null);
      }
    });
    GLB_CACHE.set(type, promise);
  }

  GLB_CACHE.get(type).then((tpl) => {
    if (!tpl || !group || group.userData.disposed || group.userData.glbUpgraded) return;
    group.userData.glbUpgraded = true;
    const clone = tpl.clone(true);
    const glbTintMats = [];
    clone.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      o.userData.itemId = group.userData.itemId;
      if (o.material) {
        const cm = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
        o.material = cm;
        const arr = Array.isArray(cm) ? cm : [cm];
        arr.forEach((m) => {
          m.envMapIntensity = (m.metalness ?? 0) > 0.5 ? 1.38 : 1.18;
          if (m.color && (m.metalness ?? 0) < 0.35 && !m.emissiveMap) {
            m.userData.origMap = m.map || null;
            m.userData.origColor = m.color.clone();
            glbTintMats.push(m);
          }
        });
      }
    });
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const sz = box.getSize(new THREE.Vector3());
    const ctr = box.getCenter(new THREE.Vector3());
    const [tw, th] = targetSize || [1, 1, 1];
    const scale = (type === 'plant' || type === 'tableLamp')
      ? (sz.y > 0.001 ? th / sz.y : 1)
      : (sz.x > 0.001 ? tw / sz.x : 1);

    const wrap = new THREE.Group();
    wrap.userData.isGlbRoot = true;
    clone.position.set(-ctr.x, -box.min.y, -ctr.z);
    wrap.scale.setScalar(scale);
    wrap.add(clone);

    group.children.forEach((ch) => {
      if (!ch.isLight && !ch.userData.isGlbRoot && !ch.userData.isContactShadow) ch.visible = false;
    });
    group.add(wrap);
    if (glbTintMats.length) group.userData.glbTintMats = glbTintMats;
    onDone?.();
  }).catch(() => {});
}
