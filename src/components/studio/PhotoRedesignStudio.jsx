import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload, Wand2, Paintbrush, Eraser, Undo2, RotateCcw,
  Download, FileCheck2, ShoppingCart, SplitSquareHorizontal, Sun, Sparkles, Palette,
  Layers, Sofa, FlipHorizontal, Trash2,
} from 'lucide-react';
import { addToCart } from '../../services/marketService';
import { RAL_CLASSIC_213 } from '../../data/ralPalette';
import RalPaletteModal from './RalPaletteModal';
import {
  PHOTO_FLOOR_TEXTURES, PHOTO_DECOR_CATALOG,
  getFloorTextureImageData, drawPhotoDecorItem,
} from './photoDecorEngine';

const RAL_PAINTS = [
  { code: 'RAL 9010', name: 'Saf Beyaz', hex: '#F3F1EB' },
  { code: 'RAL 9001', name: 'Krem Beyaz', hex: '#EFECE3' },
  { code: 'RAL 1015', name: 'Açık Fildişi', hex: '#E6DBC5' },
  { code: 'RAL 7035', name: 'Açık Gri', hex: '#CBD0CC' },
  { code: 'RAL 7044', name: 'İpek Grisi', hex: '#BDBAB0' },
  { code: 'RAL 7030', name: 'Taş Grisi', hex: '#939388' },
  { code: 'RAL 7016', name: 'Antrasit Gri', hex: '#383E42' },
  { code: 'RAL 6021', name: 'Adaçayı Yeşili', hex: '#89A083' },
  { code: 'RAL 6011', name: 'Rezeda Yeşili', hex: '#6B8068' },
  { code: 'RAL 5014', name: 'Güvercin Mavisi', hex: '#6D8498' },
  { code: 'RAL 5008', name: 'Gri Lacivert', hex: '#313D4B' },
  { code: 'RAL 3012', name: 'Sıcak Terracotta', hex: '#C68B73' },
  { code: 'RAL 1001', name: 'Kum Beji', hex: '#D0B894' },
  { code: 'RAL 8001', name: 'Toprak Kehribar', hex: '#9D6B43' },
];

const ROOM_TYPES = ['Salon', 'Yatak Odası', 'Mutfak', 'Banyo', 'Çalışma Odası', 'Antre / Hol'];

const LIGHT_PRESETS = [
  { id: 'none', label: 'Orijinal Işık', filter: 'none' },
  { id: 'scandi', label: 'İskandinav Ferah', filter: 'brightness(1.07) contrast(1.03) saturate(0.94)' },
  { id: 'warm', label: 'Sıcak Gün Batımı', filter: 'brightness(1.04) contrast(1.05) sepia(0.14) saturate(1.12)' },
  { id: 'modern', label: 'Modern Netlik', filter: 'brightness(1.02) contrast(1.12) saturate(1.06)' },
  { id: 'japandi', label: 'Japandi Doğal', filter: 'brightness(1.03) contrast(0.98) sepia(0.08) saturate(0.88)' },
];

function hexToRgb(hex) {
  const clean = String(hex || '#E6DBC5').replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Generate an instant sample interior room canvas so users can test immediately before uploading
function createSampleRoomDataUrl(variant = 'salon') {
  const c = document.createElement('canvas');
  c.width = 1100;
  c.height = 700;
  const ctx = c.getContext('2d');

  // Back wall with subtle architectural daylight gradient
  const backGrad = ctx.createLinearGradient(0, 0, 1100, 480);
  if (variant === 'mutfak') {
    backGrad.addColorStop(0, '#E8E4DC');
    backGrad.addColorStop(1, '#D3CEC4');
  } else if (variant === 'yatak') {
    backGrad.addColorStop(0, '#EAE5DD');
    backGrad.addColorStop(1, '#CFC8BC');
  } else {
    backGrad.addColorStop(0, '#EFECE6');
    backGrad.addColorStop(1, '#D5D0C6');
  }
  ctx.fillStyle = backGrad;
  ctx.fillRect(180, 70, 740, 410);

  // Left angled wall
  const leftGrad = ctx.createLinearGradient(0, 0, 180, 0);
  leftGrad.addColorStop(0, '#C6C1B8');
  leftGrad.addColorStop(1, '#DCD7CE');
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(180, 70); ctx.lineTo(180, 480); ctx.lineTo(0, 620); ctx.closePath();
  ctx.fill();

  // Right angled wall
  const rightGrad = ctx.createLinearGradient(920, 0, 1100, 0);
  rightGrad.addColorStop(0, '#D4CFC5');
  rightGrad.addColorStop(1, '#B8B2A7');
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(1100, 0); ctx.lineTo(920, 70); ctx.lineTo(920, 480); ctx.lineTo(1100, 620); ctx.closePath();
  ctx.fill();

  // Ceiling
  ctx.fillStyle = '#F7F5F0';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(1100, 0); ctx.lineTo(920, 70); ctx.lineTo(180, 70); ctx.closePath();
  ctx.fill();

  // Oak wood floor with subtle planks
  const floorGrad = ctx.createLinearGradient(0, 480, 0, 700);
  floorGrad.addColorStop(0, '#C7A377');
  floorGrad.addColorStop(1, '#9E784E');
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.moveTo(180, 480); ctx.lineTo(920, 480); ctx.lineTo(1100, 620); ctx.lineTo(1100, 700); ctx.lineTo(0, 700); ctx.lineTo(0, 620); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,45,20,0.16)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 8; i++) {
    const y = 480 + i * 28;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1100, y); ctx.stroke();
  }

  // Baseboard (süpürgelik)
  ctx.fillStyle = '#F4F2EC';
  ctx.fillRect(180, 464, 740, 16);

  // Window on left wall
  ctx.fillStyle = '#E6F2FA';
  ctx.beginPath();
  ctx.moveTo(32, 120); ctx.lineTo(145, 145); ctx.lineTo(145, 395); ctx.lineTo(32, 435); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; ctx.stroke();

  if (variant === 'mutfak') {
    // Upper cabinets
    ctx.fillStyle = '#F8F7F4';
    ctx.fillRect(260, 140, 560, 115);
    ctx.strokeStyle = '#D6D2C9'; ctx.lineWidth = 2; ctx.strokeRect(260, 140, 560, 115);
    // Countertop & lower cabinets
    ctx.fillStyle = '#3F444A';
    ctx.fillRect(240, 345, 600, 18);
    ctx.fillStyle = '#EFECE6';
    ctx.fillRect(250, 363, 580, 117);
    ctx.strokeStyle = '#D0CCC2'; ctx.strokeRect(250, 363, 580, 117);
  } else if (variant === 'yatak') {
    // Headboard + bed
    ctx.fillStyle = '#6E5A49';
    ctx.fillRect(360, 300, 380, 130);
    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(330, 405, 440, 115);
    ctx.fillStyle = '#D6C7B2';
    ctx.fillRect(330, 465, 440, 65);
    // Framed art
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(485, 140, 130, 115);
    ctx.strokeStyle = '#333'; ctx.lineWidth = 4; ctx.strokeRect(485, 140, 130, 115);
    ctx.fillStyle = '#C99B72'; ctx.beginPath(); ctx.arc(550, 198, 32, 0, Math.PI * 2); ctx.fill();
  } else {
    // Framed wall art
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(465, 135, 170, 130);
    ctx.strokeStyle = '#2B2E34'; ctx.lineWidth = 5; ctx.strokeRect(465, 135, 170, 130);
    ctx.fillStyle = '#D89B6A'; ctx.fillRect(490, 160, 65, 80);
    ctx.fillStyle = '#5F7464'; ctx.beginPath(); ctx.arc(580, 200, 28, 0, Math.PI * 2); ctx.fill();

    // Sofa
    ctx.fillStyle = '#4A5568';
    ctx.beginPath(); ctx.roundRect(310, 340, 480, 125, 16); ctx.fill();
    ctx.fillStyle = '#5A677D';
    ctx.beginPath(); ctx.roundRect(340, 395, 420, 55, 10); ctx.fill();
    // Cushions
    ctx.fillStyle = '#D8A273'; ctx.beginPath(); ctx.roundRect(355, 355, 62, 52, 10); ctx.fill();
    ctx.fillStyle = '#E6DFD3'; ctx.beginPath(); ctx.roundRect(685, 355, 62, 52, 10); ctx.fill();
    // Coffee table
    ctx.fillStyle = '#B8895A';
    ctx.beginPath(); ctx.ellipse(550, 535, 125, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7C5835';
    ctx.fillRect(465, 555, 10, 40); ctx.fillRect(625, 555, 10, 40);
  }

  return c.toDataURL('image/jpeg', 0.92);
}

export default function PhotoRedesignStudio({ onToast }) {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);
  const origCanvasRef = useRef(null);
  const paintLayerRef = useRef(null); // stores RGBA painted pixels (alpha > 0 means painted)
  const historyRef = useRef([]);

  const [hasImage, setHasImage] = useState(false);
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [roomType, setRoomType] = useState('Salon');
  const [studioTab, setStudioTab] = useState('surface'); // 'surface' | 'decor' | 'light'
  const [surfaceMode, setSurfaceMode] = useState('wall'); // 'wall' | 'floor'
  const [selectedFloorTex, setSelectedFloorTex] = useState(PHOTO_FLOOR_TEXTURES[0]);
  const [selectedRal, setSelectedRal] = useState(RAL_PAINTS[7]); // Adaçayı Yeşili default
  const [customHex, setCustomHex] = useState('#89A083');
  const [tool, setTool] = useState('wand'); // 'wand' | 'brush' | 'eraser'
  const [tolerance, setTolerance] = useState(30);
  const [brushSize, setBrushSize] = useState(28);
  const [opacity, setOpacity] = useState(0.84);
  const [lightPreset, setLightPreset] = useState('none');
  const [brightness, setBrightness] = useState(100);
  const [warmth, setWarmth] = useState(0);
  const [compareMode, setCompareMode] = useState(false);
  const [splitPct, setSplitPct] = useState(50);
  const [historyCount, setHistoryCount] = useState(0);
  const [usedColors, setUsedColors] = useState([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [notes, setNotes] = useState('');
  const [ralModalOpen, setRalModalOpen] = useState(false);
  const [decorItems, setDecorItems] = useState([]);
  const [selectedDecorId, setSelectedDecorId] = useState(null);
  const dragDecorRef = useRef(null);

  const selectedDecor = decorItems.find((d) => d.id === selectedDecorId) || null;
  const activeColorHex = selectedRal?.hex || customHex;
  const activeColorLabel = surfaceMode === 'floor'
    ? `Zemin · ${selectedFloorTex.label}`
    : (selectedRal ? `${selectedRal.code} · ${selectedRal.name}` : `Özel Renk (${customHex})`);

  // Composite original photo + luminance-preserving painted layer + decor overlays + lighting + Before/After split
  const composite = useCallback(() => {
    const view = canvasRef.current;
    const orig = origCanvasRef.current;
    const layer = paintLayerRef.current;
    if (!view || !orig || !layer || !orig.width || !orig.height) return;

    const w = orig.width;
    const h = orig.height;
    if (view.width !== w || view.height !== h) {
      view.width = w;
      view.height = h;
    }

    const vctx = view.getContext('2d');
    const octx = orig.getContext('2d');
    const lctx = layer.getContext('2d');

    const origData = octx.getImageData(0, 0, w, h);
    const layerData = lctx.getImageData(0, 0, w, h);
    const out = vctx.createImageData(w, h);

    const od = origData.data;
    const ld = layerData.data;
    const dd = out.data;

    const splitX = compareMode ? Math.round((splitPct / 100) * w) : -1;

    for (let y = 0; y < h; y++) {
      const rowOffset = y * w;
      for (let x = 0; x < w; x++) {
        const i = (rowOffset + x) * 4;
        const r0 = od[i];
        const g0 = od[i + 1];
        const b0 = od[i + 2];

        const aPaint = ld[i + 3];
        if (aPaint > 0 && (!compareMode || x >= splitX)) {
          const lum = (0.299 * r0 + 0.587 * g0 + 0.114 * b0) / 255;
          const shade = Math.min(1.18, Math.max(0.22, lum * 1.12 + 0.04));
          const tr = Math.min(255, ld[i] * shade);
          const tg = Math.min(255, ld[i + 1] * shade);
          const tb = Math.min(255, ld[i + 2] * shade);

          const alpha = (aPaint / 255) * opacity;
          dd[i] = Math.round(r0 * (1 - alpha) + tr * alpha);
          dd[i + 1] = Math.round(g0 * (1 - alpha) + tg * alpha);
          dd[i + 2] = Math.round(b0 * (1 - alpha) + tb * alpha);
          dd[i + 3] = 255;
        } else {
          dd[i] = r0;
          dd[i + 1] = g0;
          dd[i + 2] = b0;
          dd[i + 3] = 255;
        }
      }
    }

    vctx.putImageData(out, 0, 0);

    // Apply lighting preset + brightness/warmth sliders non-destructively
    const preset = LIGHT_PRESETS.find(p => p.id === lightPreset);
    const filterParts = [];
    if (preset && preset.filter !== 'none') filterParts.push(preset.filter);
    if (brightness !== 100) filterParts.push(`brightness(${(brightness / 100).toFixed(2)})`);
    if (warmth > 0) filterParts.push(`sepia(${(warmth / 100).toFixed(2)}) saturate(${(1 + warmth / 120).toFixed(2)})`);
    if (warmth < 0) filterParts.push(`hue-rotate(${Math.round(warmth * 0.6)}deg) saturate(${(1 - warmth / 150).toFixed(2)})`);
    if (filterParts.length > 0) {
      const tmp = document.createElement('canvas');
      tmp.width = w;
      tmp.height = h;
      tmp.getContext('2d').drawImage(view, 0, 0);
      vctx.save();
      if (compareMode) {
        vctx.beginPath();
        vctx.rect(splitX, 0, w - splitX, h);
        vctx.clip();
      }
      vctx.filter = filterParts.join(' ');
      vctx.drawImage(tmp, 0, 0);
      vctx.restore();
    }

    // Draw interactive furniture & decor overlays on the renovated side
    if (decorItems.length > 0) {
      vctx.save();
      if (compareMode) {
        vctx.beginPath();
        vctx.rect(splitX, 0, w - splitX, h);
        vctx.clip();
      }
      decorItems.forEach((it) => {
        drawPhotoDecorItem(vctx, it, !compareMode && it.id === selectedDecorId);
      });
      vctx.restore();
    }

    // Draw clean Before / After divider line
    if (compareMode) {
      vctx.save();
      vctx.strokeStyle = '#FFFFFF';
      vctx.lineWidth = Math.max(2, Math.round(w / 360));
      vctx.shadowColor = 'rgba(0,0,0,0.45)';
      vctx.shadowBlur = 6;
      vctx.beginPath();
      vctx.moveTo(splitX, 0);
      vctx.lineTo(splitX, h);
      vctx.stroke();
      vctx.restore();
    }
  }, [compareMode, splitPct, opacity, lightPreset, brightness, warmth, decorItems, selectedDecorId]);

  useEffect(() => {
    if (hasImage) composite();
  }, [hasImage, composite]);

  const loadImageSrc = useCallback((src, defaultRoom) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1150;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));

      const orig = origCanvasRef.current || document.createElement('canvas');
      orig.width = w;
      orig.height = h;
      orig.getContext('2d').drawImage(img, 0, 0, w, h);
      origCanvasRef.current = orig;

      const layer = paintLayerRef.current || document.createElement('canvas');
      layer.width = w;
      layer.height = h;
      layer.getContext('2d').clearRect(0, 0, w, h);
      paintLayerRef.current = layer;

      historyRef.current = [];
      setHistoryCount(0);
      setUsedColors([]);
      setDecorItems([]);
      setSelectedDecorId(null);
      setBrightness(100);
      setWarmth(0);
      setCompareMode(false);
      setImgSize({ w, h });
      if (defaultRoom) setRoomType(defaultRoom);
      setHasImage(true);
      setTimeout(() => composite(), 0);
    };
    img.src = src;
  }, [composite]);

  const handleFileChange = (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast?.('Lütfen geçerli bir fotoğraf dosyası (JPG, PNG, WEBP) seçin.', false);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        loadImageSrc(reader.result);
        onToast?.('Oda fotoğrafı yüklendi! Boyamak istediğin duvara tek tıkla dokun.', false);
      }
    };
    reader.readAsDataURL(file);
    ev.target.value = '';
  };

  const pushHistory = () => {
    const layer = paintLayerRef.current;
    if (!layer) return;
    const snap = layer.getContext('2d').getImageData(0, 0, layer.width, layer.height);
    historyRef.current = [...historyRef.current.slice(-11), snap];
    setHistoryCount(historyRef.current.length);
  };

  const registerUsedColor = () => {
    setUsedColors((prev) => {
      if (prev.some(c => c.hex === activeColorHex)) return prev;
      return [...prev, { label: activeColorLabel, hex: activeColorHex, code: selectedRal?.code || customHex }];
    });
  };

  const getCanvasPoint = (ev) => {
    const view = canvasRef.current;
    if (!view) return null;
    const rect = view.getBoundingClientRect();
    const x = Math.floor(((ev.clientX - rect.left) / rect.width) * view.width);
    const y = Math.floor(((ev.clientY - rect.top) / rect.height) * view.height);
    if (x < 0 || y < 0 || x >= view.width || y >= view.height) return null;
    return { x, y };
  };

  // Fast non-recursive edge-aware flood fill for walls/surfaces
  const floodFillWall = (startX, startY) => {
    const orig = origCanvasRef.current;
    const layer = paintLayerRef.current;
    if (!orig || !layer) return;

    pushHistory();
    const w = orig.width;
    const h = orig.height;
    const od = orig.getContext('2d').getImageData(0, 0, w, h).data;
    const lctx = layer.getContext('2d');
    const layerImg = lctx.getImageData(0, 0, w, h);
    const ld = layerImg.data;

    const startIdx = (startY * w + startX) * 4;
    const sr = od[startIdx];
    const sg = od[startIdx + 1];
    const sb = od[startIdx + 2];

    const [tr, tg, tb] = hexToRgb(activeColorHex);
    const floorTexData = surfaceMode === 'floor' ? getFloorTextureImageData(selectedFloorTex.id, w, h) : null;
    const tolSq = (tolerance * 1.65) * (tolerance * 1.65) * 3;
    const stepTolSq = (tolerance * 0.95) * (tolerance * 0.95) * 3;

    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;
    const startPos = startY * w + startX;
    visited[startPos] = 1;
    queue[tail++] = startPos;

    let painted = 0;
    while (head < tail) {
      const pos = queue[head++];
      const pi = pos * 4;
      if (floorTexData) {
        ld[pi] = floorTexData[pi];
        ld[pi + 1] = floorTexData[pi + 1];
        ld[pi + 2] = floorTexData[pi + 2];
      } else {
        ld[pi] = tr;
        ld[pi + 1] = tg;
        ld[pi + 2] = tb;
      }
      ld[pi + 3] = 255;
      painted++;

      const cx = pos % w;
      const cy = (pos - cx) / w;
      const cr = od[pi];
      const cg = od[pi + 1];
      const cb = od[pi + 2];

      const neighbors = [
        cx > 0 ? pos - 1 : -1,
        cx < w - 1 ? pos + 1 : -1,
        cy > 0 ? pos - w : -1,
        cy < h - 1 ? pos + w : -1,
      ];

      for (let k = 0; k < 4; k++) {
        const np = neighbors[k];
        if (np < 0 || visited[np]) continue;
        const ni = np * 4;
        const nr = od[ni];
        const ng = od[ni + 1];
        const nb = od[ni + 2];

        const dStart = (nr - sr) ** 2 + (ng - sg) ** 2 + (nb - sb) ** 2;
        if (dStart > tolSq) continue;
        const dLocal = (nr - cr) ** 2 + (ng - cg) ** 2 + (nb - cb) ** 2;
        if (dLocal > stepTolSq) continue;

        visited[np] = 1;
        queue[tail++] = np;
      }
    }

    if (painted > 0) {
      lctx.putImageData(layerImg, 0, 0);
      registerUsedColor();
      composite();
    }
  };

  const paintBrushStroke = (x, y) => {
    const layer = paintLayerRef.current;
    if (!layer) return;
    const lctx = layer.getContext('2d');
    if (tool !== 'eraser' && surfaceMode === 'floor') {
      const w = layer.width;
      const h = layer.height;
      const texData = getFloorTextureImageData(selectedFloorTex.id, w, h);
      const img = lctx.getImageData(0, 0, w, h);
      const ld = img.data;
      const rSq = brushSize * brushSize;
      const x0 = Math.max(0, x - brushSize);
      const x1 = Math.min(w - 1, x + brushSize);
      const y0 = Math.max(0, y - brushSize);
      const y1 = Math.min(h - 1, y + brushSize);
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          if ((px - x) ** 2 + (py - y) ** 2 <= rSq) {
            const idx = (py * w + px) * 4;
            ld[idx] = texData[idx];
            ld[idx + 1] = texData[idx + 1];
            ld[idx + 2] = texData[idx + 2];
            ld[idx + 3] = 255;
          }
        }
      }
      lctx.putImageData(img, 0, 0);
      composite();
      return;
    }
    lctx.save();
    if (tool === 'eraser') {
      lctx.globalCompositeOperation = 'destination-out';
      lctx.fillStyle = 'rgba(0,0,0,1)';
    } else {
      lctx.globalCompositeOperation = 'source-over';
      lctx.fillStyle = activeColorHex;
    }
    lctx.beginPath();
    lctx.arc(x, y, brushSize, 0, Math.PI * 2);
    lctx.fill();
    lctx.restore();
    if (tool === 'brush') registerUsedColor();
    composite();
  };

  const hitTestDecor = (px, py) => {
    for (let i = decorItems.length - 1; i >= 0; i--) {
      const it = decorItems[i];
      const hw = (it.w * (it.scale || 1)) / 2 + 8;
      const hh = (it.h * (it.scale || 1)) / 2 + 8;
      if (px >= it.x - hw && px <= it.x + hw && py >= it.y - hh && py <= it.y + hh) {
        return it;
      }
    }
    return null;
  };

  const addDecorItem = (meta) => {
    if (!hasImage || !imgSize.w) {
      onToast?.('Önce bir oda fotoğrafı yükle veya örnek oda seç.', false);
      return;
    }
    const id = `dec-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    const scaleBase = Math.min(1.15, Math.max(0.65, imgSize.w / 1000));
    const item = {
      id,
      type: meta.type,
      label: meta.label,
      w: meta.w,
      h: meta.h,
      x: Math.round(imgSize.w * 0.5),
      y: Math.round(imgSize.h * (meta.type === 'chandelier' ? 0.2 : meta.type === 'wallArt' || meta.type === 'mirror' ? 0.34 : 0.68)),
      scale: +scaleBase.toFixed(2),
      rot: 0,
      flipX: false,
      color: meta.defaultColor,
      opacity: 0.96,
    };
    setDecorItems((prev) => [...prev, item]);
    setSelectedDecorId(id);
    setStudioTab('decor');
    onToast?.(`"${meta.label}" fotoğrafa eklendi. Parmağınla/fareyle sürükleyip konumlandırabilirsin.`, false);
  };

  const updateSelectedDecor = (patch) => {
    if (!selectedDecorId) return;
    setDecorItems((prev) => prev.map((it) => (it.id === selectedDecorId ? { ...it, ...patch } : it)));
  };

  const deleteSelectedDecor = () => {
    if (!selectedDecorId) return;
    setDecorItems((prev) => prev.filter((it) => it.id !== selectedDecorId));
    setSelectedDecorId(null);
  };

  const handlePointerDown = (ev) => {
    if (!hasImage) return;
    const pt = getCanvasPoint(ev);
    if (!pt) return;
    // Önce yerleştirilmiş mobilya/dekor katmanı kontrolü (sürükleyip taşıma)
    const hitDec = hitTestDecor(pt.x, pt.y);
    if (hitDec) {
      setSelectedDecorId(hitDec.id);
      setStudioTab('decor');
      dragDecorRef.current = { id: hitDec.id, ox: hitDec.x - pt.x, oy: hitDec.y - pt.y };
      return;
    }
    if (selectedDecorId) setSelectedDecorId(null);
    if (studioTab === 'decor') return; // Mobilya sekmesindeyken boş alana dokununca yanlışlıkla boyamasın
    if (tool === 'wand') {
      floodFillWall(pt.x, pt.y);
    } else {
      pushHistory();
      setIsDrawing(true);
      paintBrushStroke(pt.x, pt.y);
    }
  };

  const handlePointerMove = (ev) => {
    const dd = dragDecorRef.current;
    if (dd) {
      const pt = getCanvasPoint(ev);
      if (!pt) return;
      setDecorItems((prev) => prev.map((it) => (it.id === dd.id ? { ...it, x: pt.x + dd.ox, y: pt.y + dd.oy } : it)));
      return;
    }
    if (!isDrawing || tool === 'wand') return;
    const pt = getCanvasPoint(ev);
    if (pt) paintBrushStroke(pt.x, pt.y);
  };

  const handlePointerUp = () => {
    dragDecorRef.current = null;
    setIsDrawing(false);
  };

  const handleUndo = () => {
    const layer = paintLayerRef.current;
    if (!layer || !historyRef.current.length) return;
    const prev = historyRef.current[historyRef.current.length - 1];
    historyRef.current = historyRef.current.slice(0, -1);
    layer.getContext('2d').putImageData(prev, 0, 0);
    setHistoryCount(historyRef.current.length);
    composite();
  };

  const handleReset = () => {
    const layer = paintLayerRef.current;
    if (!layer) return;
    pushHistory();
    layer.getContext('2d').clearRect(0, 0, layer.width, layer.height);
    setLightPreset('none');
    setBrightness(100);
    setWarmth(0);
    setDecorItems([]);
    setSelectedDecorId(null);
    setUsedColors([]);
    setCompareMode(false);
    composite();
  };

  const handleDownload = () => {
    const view = canvasRef.current;
    if (!view) return;
    const prevCompare = compareMode;
    if (prevCompare) setCompareMode(false);
    setTimeout(() => {
      const a = document.createElement('a');
      a.href = view.toDataURL('image/png');
      a.download = `lazim-oda-yenileme-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onToast?.('Yenilenmiş oda fotoğrafı PNG olarak indirildi.', false);
    }, 30);
  };

  const handleSendToQuote = () => {
    const view = canvasRef.current;
    const previewImage = view ? view.toDataURL('image/jpeg', 0.82) : null;
    const ralList = usedColors.length
      ? usedColors.map(c => ({ role: 'Duvar Boyası', code: c.code, label: c.label, hex: c.hex }))
      : [{ role: 'Duvar Boyası', code: selectedRal?.code || customHex, label: activeColorLabel, hex: activeColorHex }];

    const sheet = {
      generatedAt: new Date().toISOString(),
      sourceTab: 'photo-redesign',
      serviceMode: 'service',
      room: roomType,
      style: LIGHT_PRESETS.find(p => p.id === lightPreset)?.label || 'Modern',
      previewImage,
      render3dImage: previewImage,
      netM2: 24,
      wallM2: 58,
      ralColors: ralList,
      ralPrimary: ralList[0].label,
      notes: notes.trim(),
    };
    try {
      sessionStorage.setItem('lazim_pending_tech_sheet', JSON.stringify(sheet));
    } catch {
      const { previewImage: _p, render3dImage: _r, ...light } = sheet;
      try { sessionStorage.setItem('lazim_pending_tech_sheet', JSON.stringify(light)); } catch {}
    }
    navigate('/ilanlar?new=1&from=studio');
  };

  const handleAddPaintToCart = () => {
    addToCart(
      {
        id: `paint-${(selectedRal?.code || customHex).replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`,
        name: `LAZIM Silinebilir Mat İç Cephe Boyası 15L (${activeColorLabel})`,
        desc: `${roomType} yenileme çalışmasından seçilen özel RAL tonu`,
        price: 2450,
        seller: 'LAZIM Boya & Yapı Market',
        delivery: '1–2 İş Günü · Adrese Teslim',
        emoji: '🎨',
      },
      { ralCode: activeColorLabel }
    );
    onToast?.(`"${activeColorLabel}" 15L boya paketi LAZIM Market sepetine eklendi!`, true);
  };

  return (
    <div className="lz-photo-wrap">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />

      <div className="lz-photo-studio-grid">
        {/* LEFT: PHOTO CANVAS WORKSPACE */}
        <div className="lz-photo-card" style={{ padding: 0, overflow: 'hidden' }}>
          {/* Top workspace bar */}
          <div className="lz-photo-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-brand btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} /> {hasImage ? 'Başka Fotoğraf' : 'Oda Fotoğrafı Yükle'}
              </button>
              {hasImage && (
                <>
                  <button
                    type="button"
                    className={`btn btn-sm ${compareMode ? 'btn-ok' : ''}`}
                    onClick={() => setCompareMode(v => !v)}
                    title="Orijinal fotoğraf ile yenilenmiş halini yan yana kaydırarak karşılaştır"
                  >
                    <SplitSquareHorizontal size={14} /> {compareMode ? 'Kapat' : 'Önce / Sonra'}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={handleUndo} disabled={historyCount === 0}>
                    <Undo2 size={14} /> Geri Al
                  </button>
                  <button type="button" className="btn btn-sm" onClick={handleReset}>
                    <RotateCcw size={14} /> Sıfırla
                  </button>
                </>
              )}
            </div>
            {hasImage && (
              <div style={{ fontSize: 12, color: '#64748B', fontWeight: 600 }}>
                {tool === 'wand' ? '✨ Boyamak istediğin duvara tek tıkla dokun' : tool === 'brush' ? '🖌️ Basılı tutarak istediğin alanı boya' : '🧽 Boyalı alanı sil'}
              </div>
            )}
          </div>

          {/* Main canvas area or upload dropzone */}
          {!hasImage ? (
            <div className="lz-photo-dropzone">
              <div style={{
                width: 60, height: 60, borderRadius: 18, margin: '0 auto 14px',
                background: 'linear-gradient(135deg,#FBF5EC,#F2E3CC)', color: '#B5854E',
                display: 'grid', placeItems: 'center',
              }}>
                <Upload size={26} />
              </div>
              <h2 className="lz-photo-drop-title">
                Odanın Fotoğrafını Yükle, Anında Boya ve Yenile
              </h2>
              <p className="lz-photo-drop-desc">
                Fotoğrafın doğrudan cihazında işlenir. Duvara tek tıkla dokun, gerçek gölgeleri koruyarak
                213 RAL rengini dene, <strong>Önce / Sonra</strong> karşılaştır ve ustadan teklif al.
              </p>

              <button
                type="button"
                className="btn btn-brand lz-photo-upload-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={16} /> Telefon veya Bilgisayardan Fotoğraf Seç
              </button>

              <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid #E2E8F0' }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#64748B', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 10 }}>
                  Veya Hemen Örnek Odada Dene
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => loadImageSrc(createSampleRoomDataUrl('salon'), 'Salon')}
                  >
                    🛋️ Örnek Salon
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => loadImageSrc(createSampleRoomDataUrl('mutfak'), 'Mutfak')}
                  >
                    🍳 Örnek Mutfak
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => loadImageSrc(createSampleRoomDataUrl('yatak'), 'Yatak Odası')}
                  >
                    🛏️ Örnek Yatak Odası
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ position: 'relative', background: '#0F172A', padding: 10 }}>
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                style={{
                  width: '100%', maxHeight: '60vh', objectFit: 'contain', display: 'block',
                  margin: '0 auto', borderRadius: 10, touchAction: 'none',
                  cursor: tool === 'wand' ? 'crosshair' : 'cell',
                }}
              />
              {compareMode && (
                <div style={{
                  marginTop: 10, display: 'flex', alignItems: 'center', gap: 8,
                  background: 'rgba(255,255,255,.08)', padding: '8px 10px', borderRadius: 10, color: '#fff',
                }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap' }}>Önce</span>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={splitPct}
                    onChange={(e) => setSplitPct(Number(e.target.value))}
                    style={{ flex: 1, minWidth: 0, accentColor: '#C59A6B' }}
                    aria-label="Önce ve sonra karşılaştırma kaydırıcısı"
                  />
                  <span style={{ fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap' }}>Sonra</span>
                </div>
              )}
              {imgSize.w > 0 && (
                <div className="lz-photo-canvas-meta">
                  <span>{imgSize.w}×{imgSize.h} px · Cihaz İçi İşleme</span>
                  <span>Aktif: <strong style={{ color: '#fff' }}>{activeColorLabel}</strong></span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT: 3-SEKMELİ ETKİLEŞİMLİ FOTOĞRAF STÜDYOSU PANELİ */}
        <div className="lz-photo-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="lz-pro3d-rtabs" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            <button type="button" className={studioTab === 'surface' ? 'on' : ''} onClick={() => setStudioTab('surface')}>
              <Layers size={13} /> Duvar &amp; Zemin
            </button>
            <button type="button" className={studioTab === 'decor' ? 'on' : ''} onClick={() => setStudioTab('decor')}>
              <Sofa size={13} /> Mobilya ({decorItems.length})
            </button>
            <button type="button" className={studioTab === 'light' ? 'on' : ''} onClick={() => setStudioTab('light')}>
              <Sun size={13} /> Işık &amp; Teklif
            </button>
          </div>

          {studioTab === 'surface' && (
            <>
              {/* Duvar Boyası vs Zemin Kaplaması seçimi */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${surfaceMode === 'wall' ? 'btn-brand' : ''}`}
                  onClick={() => setSurfaceMode('wall')}
                >
                  🎨 Duvar Boyası
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${surfaceMode === 'floor' ? 'btn-brand' : ''}`}
                  onClick={() => setSurfaceMode('floor')}
                >
                  🪵 Zemin Kaplama
                </button>
              </div>

              {/* Tool selection */}
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 7 }}>
                  Uygulama Aracı
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${tool === 'wand' ? 'btn-brand' : ''}`}
                    onClick={() => setTool('wand')}
                    title="Yüzeye tek tıkla otomatik uygula"
                  >
                    <Wand2 size={14} /> Alan Seç
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${tool === 'brush' ? 'btn-brand' : ''}`}
                    onClick={() => setTool('brush')}
                    title="Fırça ile detaylı alan boya"
                  >
                    <Paintbrush size={14} /> Fırça
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${tool === 'eraser' ? 'btn-brand' : ''}`}
                    onClick={() => setTool('eraser')}
                    title="Taşan yerleri sil"
                  >
                    <Eraser size={14} /> Silgi
                  </button>
                </div>

                {tool === 'wand' ? (
                  <div style={{ marginTop: 9 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475569', marginBottom: 4 }}>
                      <span>Yüzey Algılama Hassasiyeti</span>
                      <strong>{tolerance}</strong>
                    </div>
                    <input
                      type="range" min={10} max={65} value={tolerance}
                      onChange={(e) => setTolerance(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#C59A6B' }}
                    />
                  </div>
                ) : (
                  <div style={{ marginTop: 9 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475569', marginBottom: 4 }}>
                      <span>Fırça / Silgi Boyutu</span>
                      <strong>{brushSize} px</strong>
                    </div>
                    <input
                      type="range" min={8} max={70} value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#C59A6B' }}
                    />
                  </div>
                )}

                <div style={{ marginTop: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475569', marginBottom: 4 }}>
                    <span>Yoğunluk (Gölge Koruma)</span>
                    <strong>%{Math.round(opacity * 100)}</strong>
                  </div>
                  <input
                    type="range" min={35} max={96} value={Math.round(opacity * 100)}
                    onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                    style={{ width: '100%', accentColor: '#C59A6B' }}
                  />
                </div>
              </div>

              {surfaceMode === 'wall' ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                      RAL Duvar Rengi
                    </span>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: '#8D673D', fontWeight: 700, cursor: 'pointer' }}>
                      Özel Renk
                      <input
                        type="color"
                        value={activeColorHex}
                        onChange={(e) => { setSelectedRal(null); setCustomHex(e.target.value); }}
                        style={{ width: 22, height: 22, border: 'none', padding: 0, background: 'none', cursor: 'pointer' }}
                      />
                    </label>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 7 }}>
                    {RAL_PAINTS.map((p) => {
                      const isSel = selectedRal?.code === p.code;
                      return (
                        <button
                          key={p.code}
                          type="button"
                          title={`${p.code} · ${p.name}`}
                          onClick={() => { setSelectedRal(p); setCustomHex(p.hex); }}
                          style={{
                            width: '100%', aspectRatio: '1', borderRadius: 10, background: p.hex, cursor: 'pointer',
                            border: isSel ? '2.5px solid #C59A6B' : '1px solid rgba(15,23,42,.18)',
                            boxShadow: isSel ? '0 0 0 2px #FFF, 0 0 0 4px #C59A6B' : 'none',
                          }}
                        />
                      );
                    })}
                  </div>
                  <div style={{
                    marginTop: 8, padding: '7px 10px', borderRadius: 10, background: '#FAF8F4',
                    border: '1px solid #E6E0D6', fontSize: 12, display: 'flex', alignItems: 'center', gap: 8,
                  }}>
                    <span style={{ width: 16, height: 16, borderRadius: 5, background: activeColorHex, border: '1px solid rgba(0,0,0,.2)', flex: 'none' }} />
                    <strong style={{ color: '#1B1D24', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeColorLabel}</strong>
                  </div>

                  <button
                    type="button"
                    className="lz-pro3d-ral-open-btn"
                    style={{ marginTop: 8 }}
                    onClick={() => setRalModalOpen(true)}
                  >
                    <Palette size={14} /> RAL Kartelası ({RAL_CLASSIC_213.length})
                  </button>
                </div>
              ) : (
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>
                    Zemin Kaplama Dokusu (Zemine Tıkla veya Fırçala)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {PHOTO_FLOOR_TEXTURES.map((ft) => (
                      <button
                        key={ft.id}
                        type="button"
                        className={`lz-pro3d-floor-btn ${selectedFloorTex.id === ft.id ? 'on' : ''}`}
                        onClick={() => setSelectedFloorTex(ft)}
                      >
                        <i style={{ width: 22, height: 22, borderRadius: 6, background: ft.hex, border: '1px solid rgba(0,0,0,.2)', display: 'inline-block', flex: 'none' }} />
                        <span>{ft.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {studioTab === 'decor' && (
            <>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>
                  Fotoğrafına Mobilya &amp; Dekor Yerleştir
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
                  {PHOTO_DECOR_CATALOG.map((m) => (
                    <button
                      key={m.type}
                      type="button"
                      className="lz-pro3d-cat-card"
                      style={{ cursor: 'pointer', textAlign: 'left', padding: '7px 8px' }}
                      onClick={() => addDecorItem(m)}
                    >
                      <span className="lz-pro3d-cat-ic" style={{ width: 28, height: 28, fontSize: 15 }}>{m.emoji}</span>
                      <strong style={{ fontSize: 11.5 }}>{m.label}</strong>
                    </button>
                  ))}
                </div>
              </div>

              {selectedDecor ? (
                <div style={{ padding: 11, borderRadius: 12, background: '#FAF8F4', border: '1px solid #E6E0D6', display: 'flex', flexDirection: 'column', gap: 9 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <strong style={{ fontSize: 12.5, color: '#1B1D24' }}>{selectedDecor.label}</strong>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button type="button" className="btn btn-sm" style={{ padding: '4px 7px' }} onClick={() => updateSelectedDecor({ flipX: !selectedDecor.flipX })} title="Yatay çevir">
                        <FlipHorizontal size={13} />
                      </button>
                      <button type="button" className="btn btn-sm" style={{ padding: '4px 7px', color: '#B91C1C' }} onClick={deleteSelectedDecor} title="Kaldır">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#475569' }}>
                      <span>Boyut</span><strong>%{Math.round((selectedDecor.scale || 1) * 100)}</strong>
                    </div>
                    <input type="range" min={45} max={200} value={Math.round((selectedDecor.scale || 1) * 100)} onChange={(e) => updateSelectedDecor({ scale: Number(e.target.value) / 100 })} style={{ width: '100%', accentColor: '#C59A6B' }} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#475569' }}>
                      <span>Döndür</span><strong>{selectedDecor.rot || 0}°</strong>
                    </div>
                    <input type="range" min={-45} max={45} value={selectedDecor.rot || 0} onChange={(e) => updateSelectedDecor({ rot: Number(e.target.value) })} style={{ width: '100%', accentColor: '#C59A6B' }} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5 }}>
                    {RAL_PAINTS.slice(0, 7).map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => updateSelectedDecor({ color: p.hex })}
                        style={{
                          width: '100%', aspectRatio: '1', borderRadius: 6, background: p.hex, cursor: 'pointer',
                          border: selectedDecor.color === p.hex ? '2px solid #C59A6B' : '1px solid rgba(0,0,0,.18)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 12, color: '#64748B', background: '#FAF8F4', border: '1px solid #ECE6DC', borderRadius: 10, padding: '9px 11px' }}>
                  Eklediğin eşyayı fotoğraf üzerinde sürükleyip taşıyabilir, boyutunu ve rengini değiştirebilirsin.
                </div>
              )}
            </>
          )}

          {studioTab === 'light' && (
            <>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sun size={13} /> Işık &amp; Atmosfer
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {LIGHT_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setLightPreset(p.id)}
                      style={{
                        padding: '6px 10px', borderRadius: 9, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                        border: lightPreset === p.id ? '1.5px solid #1B1D24' : '1px solid #E2E8F0',
                        background: lightPreset === p.id ? '#1B1D24' : '#FAF8F4',
                        color: lightPreset === p.id ? '#F5E6D3' : '#334155',
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475569' }}>
                    <span>Parlaklık</span><strong>%{brightness}</strong>
                  </div>
                  <input type="range" min={75} max={130} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} style={{ width: '100%', accentColor: '#C59A6B' }} />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475569' }}>
                    <span>Işık Sıcaklığı (Soğuk ↔ Sıcak)</span><strong>{warmth > 0 ? `+${warmth}` : warmth}</strong>
                  </div>
                  <input type="range" min={-20} max={30} value={warmth} onChange={(e) => setWarmth(Number(e.target.value))} style={{ width: '100%', accentColor: '#C59A6B' }} />
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>
                  Oda &amp; Usta Notu
                </div>
                <select
                  value={roomType}
                  onChange={(e) => setRoomType(e.target.value)}
                  style={{
                    width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid #CBD5E1',
                    fontSize: 13, marginBottom: 8, background: '#fff', color: '#0F172A',
                  }}
                >
                  {ROOM_TYPES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Örn: Tavanlar da boyansın, 2 kat silinebilir mat boya…"
                  style={{
                    width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid #CBD5E1',
                    fontSize: 12.5, resize: 'vertical', fontFamily: 'inherit',
                  }}
                />
              </div>
            </>
          )}

          {/* Action buttons (her sekmede altta hazır) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6, borderTop: '1px solid #E6E0D6' }}>
            <button
              type="button"
              className="btn btn-brand"
              disabled={!hasImage}
              onClick={handleSendToQuote}
            >
              <FileCheck2 size={15} /> Bu Tasarım İçin Ustadan Teklif Al
            </button>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="btn btn-ok btn-sm"
                onClick={handleAddPaintToCart}
              >
                <ShoppingCart size={14} /> Boyayı Sepete At
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!hasImage}
                onClick={handleDownload}
              >
                <Download size={14} /> PNG İndir
              </button>
            </div>
            <div style={{ fontSize: 11.5, color: '#64748B', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={12} color="#B5854E" /> Duvar boyası, zemin kaplama, mobilya yerleştirme ve ışık ayarı tek ekranda.
            </div>
          </div>
        </div>
      </div>

      <RalPaletteModal
        open={ralModalOpen}
        onClose={() => setRalModalOpen(false)}
        activeHex={activeColorHex}
        onSelect={(c) => {
          if (c.code) {
            setSelectedRal({ code: c.ral, name: c.name, hex: c.hex });
            setCustomHex(c.hex);
          } else {
            setSelectedRal(null);
            setCustomHex(c.hex);
          }
        }}
      />
    </div>
  );
}
