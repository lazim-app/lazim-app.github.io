import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload, Wand2, Paintbrush, Eraser, Undo2, RotateCcw,
  Download, FileCheck2, SplitSquareHorizontal, Sun, Sparkles, Palette,
  Layers, Sofa, FlipHorizontal, Trash2, ZoomIn, ZoomOut, Hand,
  Pentagon, ShieldCheck, Shield, Ruler, Check, X, Eye, EyeOff,
} from 'lucide-react';
import { RAL_CLASSIC_213, computeHexLrv } from '../../data/ralPalette';
import RalPaletteModal from './RalPaletteModal';
import {
  PHOTO_FLOOR_TEXTURES, PHOTO_DECOR_CATALOG,
  getFloorTextureImageData, drawPhotoDecorItem,
} from './photoDecorEngine';
import {
  analyzeArchitecturalPhoto,
  rasterizeBarrierMasks,
  clearRectPaint,
  smartEdgeFloodFill,
  paintSmartBrush,
  fillPolygonMask,
  compositeTrueRalPhoto,
  enhancePhotoAiHd,
  computeEnhancedDimensions,
} from './photoEnhanceEngine';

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
  { code: 'RAL 6038', name: 'Fosforlu Yeşil', hex: '#00B51A' },
];

const WAND_PRESETS = [
  { id: 'strict', label: 'Sıkı Kestirme', tolerance: 18, barrier: 26, desc: 'Tavan, süpürgelik & tablo/saat koruması maksimum' },
  { id: 'balanced', label: 'Dengeli', tolerance: 24, barrier: 34, desc: 'Gölgeli duvarlar için dengeli yayılım' },
  { id: 'wide', label: 'Geniş Yüzey', tolerance: 33, barrier: 44, desc: 'Dokulu zemin ve parçalı duvarlar için' },
];

const PHOTO_SHEENS = [
  { id: 'matte', label: 'Tam Mat' },
  { id: 'eggshell', label: 'İpek Mat' },
  { id: 'satin', label: 'Saten' },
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

function createSampleRoomDataUrl(variant = 'salon') {
  const c = document.createElement('canvas');
  c.width = 1100;
  c.height = 700;
  const ctx = c.getContext('2d');

  // Arka duvar
  const backGrad = ctx.createLinearGradient(180, 70, 920, 464);
  if (variant === 'mutfak') {
    backGrad.addColorStop(0, '#EAE6DE');
    backGrad.addColorStop(1, '#D5D0C6');
  } else if (variant === 'yatak') {
    backGrad.addColorStop(0, '#ECE7DF');
    backGrad.addColorStop(1, '#D2CBC0');
  } else {
    backGrad.addColorStop(0, '#ECE8E0');
    backGrad.addColorStop(1, '#D6D0C5');
  }
  ctx.fillStyle = backGrad;
  ctx.fillRect(180, 70, 740, 394);

  // Sol duvar
  const leftGrad = ctx.createLinearGradient(0, 0, 180, 0);
  leftGrad.addColorStop(0, '#C5C0B7');
  leftGrad.addColorStop(1, '#DBD6CD');
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(180, 70); ctx.lineTo(180, 480); ctx.lineTo(0, 620); ctx.closePath();
  ctx.fill();

  // Sağ duvar
  const rightGrad = ctx.createLinearGradient(920, 0, 1100, 0);
  rightGrad.addColorStop(0, '#D3CEC4');
  rightGrad.addColorStop(1, '#B7B1A6');
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(1100, 0); ctx.lineTo(920, 70); ctx.lineTo(920, 480); ctx.lineTo(1100, 620); ctx.closePath();
  ctx.fill();

  // Beyaz tavan + gerçekçi tavan kestirme gölge çizgisi
  ctx.fillStyle = '#FAF9F6';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(1100, 0); ctx.lineTo(920, 70); ctx.lineTo(180, 70); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(85, 78, 68, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(180, 70); ctx.lineTo(920, 70); ctx.lineTo(1100, 0);
  ctx.stroke();

  // Duvar köşe kırılım çizgileri
  ctx.strokeStyle = 'rgba(92, 85, 75, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(180, 70); ctx.lineTo(180, 480); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(920, 70); ctx.lineTo(920, 480); ctx.stroke();

  // Zemin (ahşap parke)
  const floorGrad = ctx.createLinearGradient(0, 480, 0, 700);
  floorGrad.addColorStop(0, '#C7A377');
  floorGrad.addColorStop(1, '#9E784E');
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.moveTo(180, 480); ctx.lineTo(920, 480); ctx.lineTo(1100, 620); ctx.lineTo(1100, 700); ctx.lineTo(0, 700); ctx.lineTo(0, 620); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,45,20,0.16)';
  ctx.lineWidth = 1.4;
  for (let i = 1; i < 8; i++) {
    const y = 480 + i * 28;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1100, y); ctx.stroke();
  }

  // Arka ve yan süpürgelikler
  ctx.fillStyle = '#F6F4EF';
  ctx.fillRect(180, 464, 740, 16);
  ctx.strokeStyle = 'rgba(90, 82, 70, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(180, 464, 740, 16);
  ctx.beginPath(); ctx.moveTo(0, 620); ctx.lineTo(180, 480); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(920, 480); ctx.lineTo(1100, 620); ctx.stroke();

  // Sol pencere
  ctx.fillStyle = '#E6F2FA';
  ctx.beginPath();
  ctx.moveTo(32, 120); ctx.lineTo(145, 145); ctx.lineTo(145, 395); ctx.lineTo(32, 435); ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; ctx.stroke();
  ctx.strokeStyle = 'rgba(100,110,125,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();

  if (variant === 'mutfak') {
    ctx.fillStyle = '#F8F7F4';
    ctx.fillRect(260, 140, 560, 115);
    ctx.strokeStyle = '#B8B2A6'; ctx.lineWidth = 2; ctx.strokeRect(260, 140, 560, 115);
    ctx.fillStyle = '#3F444A';
    ctx.fillRect(240, 345, 600, 18);
    ctx.fillStyle = '#EFECE6';
    ctx.fillRect(250, 363, 580, 117);
    ctx.strokeStyle = '#B8B2A6'; ctx.strokeRect(250, 363, 580, 117);
  } else if (variant === 'yatak') {
    ctx.fillStyle = '#6E5A49';
    ctx.fillRect(360, 300, 380, 130);
    ctx.fillStyle = '#FAF8F5';
    ctx.fillRect(330, 405, 440, 115);
    ctx.fillStyle = '#D6C7B2';
    ctx.fillRect(330, 465, 440, 65);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(485, 140, 130, 115);
    ctx.strokeStyle = '#333'; ctx.lineWidth = 4; ctx.strokeRect(485, 140, 130, 115);
    ctx.fillStyle = '#C99B72'; ctx.beginPath(); ctx.arc(550, 198, 32, 0, Math.PI * 2); ctx.fill();
  } else {
    // 1. Çerçeveli Mimari Tablo
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(430, 135, 170, 130);
    ctx.strokeStyle = '#2B2E34'; ctx.lineWidth = 5; ctx.strokeRect(430, 135, 170, 130);
    ctx.fillStyle = '#D89B6A'; ctx.fillRect(455, 160, 65, 80);
    ctx.fillStyle = '#5F7464'; ctx.beginPath(); ctx.arc(545, 200, 28, 0, Math.PI * 2); ctx.fill();

    // 2. Duvarda Asılı Yuvarlak Duvar Saati (Tablo & Saat koruma doğrulaması için)
    const cx = 720;
    const cy = 188;
    const cr = 42;
    ctx.fillStyle = '#FAF9F5';
    ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4A433B';
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.stroke();
    // Saat kadran çizgileri + akrep & yelkovan
    ctx.strokeStyle = '#2B2E34';
    ctx.lineWidth = 2;
    for (let hIdx = 0; hIdx < 12; hIdx++) {
      const ang = (hIdx * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * (cr - 10), cy + Math.sin(ang) * (cr - 10));
      ctx.lineTo(cx + Math.cos(ang) * (cr - 5), cy + Math.sin(ang) * (cr - 5));
      ctx.stroke();
    }
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 16, cy + 6); ctx.stroke();

    // Koltuk & Orta Sehpa
    ctx.fillStyle = '#4A5568';
    ctx.beginPath(); ctx.roundRect(310, 340, 480, 125, 16); ctx.fill();
    ctx.fillStyle = '#5A677D';
    ctx.beginPath(); ctx.roundRect(340, 395, 420, 55, 10); ctx.fill();
    ctx.fillStyle = '#D8A273'; ctx.beginPath(); ctx.roundRect(355, 355, 62, 52, 10); ctx.fill();
    ctx.fillStyle = '#E6DFD3'; ctx.beginPath(); ctx.roundRect(685, 355, 62, 52, 10); ctx.fill();
    ctx.fillStyle = '#B8895A';
    ctx.beginPath(); ctx.ellipse(550, 535, 125, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7C5835';
    ctx.fillRect(465, 555, 10, 40); ctx.fillRect(625, 555, 10, 40);
  }

  return c.toDataURL('image/png');
}

export default function PhotoRedesignStudio({ onToast }) {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const stageScrollRef = useRef(null);
  const canvasRef = useRef(null);
  const origCanvasRef = useRef(null);
  const paintLayerRef = useRef(null);
  const archAnalysisRef = useRef(null);
  const historyRef = useRef([]);
  const brushSeedRgbRef = useRef(null);
  const lastBrushPtRef = useRef(null);
  const panStartRef = useRef(null);
  const dragBoxStartRef = useRef(null); // Boyacı Bandı / Nesne Koru / Hızlı Kutu Sürükleme için

  const [hasImage, setHasImage] = useState(false);
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [roomType, setRoomType] = useState('Salon');
  const [studioTab, setStudioTab] = useState('surface'); // 'surface' | 'decor' | 'light'
  const [surfaceMode, setSurfaceMode] = useState('wall'); // 'wall' | 'floor'
  const [selectedFloorTex, setSelectedFloorTex] = useState(PHOTO_FLOOR_TEXTURES[0]);
  const [selectedRal, setSelectedRal] = useState(RAL_PAINTS[7]); // Adaçayı Yeşili default
  const [customHex, setCustomHex] = useState('#89A083');

  // 'wand' | 'tape' | 'shield' | 'polygon' | 'brush' | 'eraser' | 'pan'
  const [tool, setTool] = useState('wand');
  const [wandPreset, setWandPreset] = useState('strict');
  const [tolerance, setTolerance] = useState(18);
  const [edgeBarrier, setEdgeBarrier] = useState(26);
  const [featherPx, setFeatherPx] = useState(1);
  const [brushSize, setBrushSize] = useState(22);
  const [brushHardness, setBrushHardness] = useState(0.68);
  const [edgeProtect, setEdgeProtect] = useState(true);
  const [paintSheen, setPaintSheen] = useState('eggshell');
  const [opacity, setOpacity] = useState(0.88);
  const [zoom, setZoom] = useState(1);

  // Boyacı Bandı (tapeLines: [{ id, x1, y1, x2, y2 }]) & Tablo/Saat Kalkanı (shieldRects: [{ id, x1, y1, x2, y2 }])
  const [tapeLines, setTapeLines] = useState([]);
  const [shieldRects, setShieldRects] = useState([]);
  const [showGuides, setShowGuides] = useState(true);
  const [tapeAnchor, setTapeAnchor] = useState(null); // 2-tıkla bant modu desteği
  const [liveDragPreview, setLiveDragPreview] = useState(null); // { kind: 'tape'|'shield'|'polyRect', x1, y1, x2, y2 }

  const [polyPoints, setPolyPoints] = useState([]);
  const [hoverPt, setHoverPt] = useState(null);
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

  // AI / HD Netleştirme & İndirme Modalı
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiProcessing, setAiProcessing] = useState(false);
  const [aiSharpness, setAiSharpness] = useState(72);
  const [aiResult, setAiResult] = useState(null);
  const [aiPreviewSplit, setAiPreviewSplit] = useState(50);

  const selectedDecor = decorItems.find((d) => d.id === selectedDecorId) || null;
  const activeColorHex = selectedRal?.hex || customHex;
  const activeColorLabel = surfaceMode === 'floor'
    ? `Zemin · ${selectedFloorTex.label}`
    : (selectedRal ? `${selectedRal.code} · ${selectedRal.name}` : `Özel Renk (${customHex.toUpperCase()})`);

  // Bant ve Koruma Kalkanı piksel maskelerini hızlı önbellekte tut (<2ms)
  const barrierMasks = useMemo(() => {
    if (!imgSize.w || !imgSize.h) return { tapeMask: null, shieldMask: null };
    return rasterizeBarrierMasks(imgSize.w, imgSize.h, tapeLines, shieldRects);
  }, [imgSize.w, imgSize.h, tapeLines, shieldRects]);

  const applyWandPreset = (presetId) => {
    const p = WAND_PRESETS.find((it) => it.id === presetId);
    if (!p) return;
    setWandPreset(p.id);
    setTolerance(p.tolerance);
    setEdgeBarrier(p.barrier);
  };

  const renderCleanCompositeToCanvas = useCallback((targetCanvas, { includeSplit = false, includeOverlays = false } = {}) => {
    const orig = origCanvasRef.current;
    const layer = paintLayerRef.current;
    if (!targetCanvas || !orig || !layer || !orig.width || !orig.height) return;

    const w = orig.width;
    const h = orig.height;
    if (targetCanvas.width !== w || targetCanvas.height !== h) {
      targetCanvas.width = w;
      targetCanvas.height = h;
    }

    const vctx = targetCanvas.getContext('2d');
    const origData = orig.getContext('2d').getImageData(0, 0, w, h).data;
    const layerData = layer.getContext('2d').getImageData(0, 0, w, h).data;
    const out = vctx.createImageData(w, h);
    const splitX = includeSplit && compareMode ? Math.round((splitPct / 100) * w) : -1;

    compositeTrueRalPhoto({
      origData,
      layerData,
      shieldMask: barrierMasks.shieldMask,
      outData: out.data,
      w,
      h,
      opacity,
      sheen: paintSheen,
      compareMode: includeSplit && compareMode,
      splitX,
    });
    vctx.putImageData(out, 0, 0);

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
      tmp.getContext('2d').drawImage(targetCanvas, 0, 0);
      vctx.save();
      if (includeSplit && compareMode) {
        vctx.beginPath();
        vctx.rect(splitX, 0, w - splitX, h);
        vctx.clip();
      }
      vctx.filter = filterParts.join(' ');
      vctx.drawImage(tmp, 0, 0);
      vctx.restore();
    }

    if (decorItems.length > 0) {
      vctx.save();
      if (includeSplit && compareMode) {
        vctx.beginPath();
        vctx.rect(splitX, 0, w - splitX, h);
        vctx.clip();
      }
      decorItems.forEach((it) => {
        drawPhotoDecorItem(vctx, it, includeOverlays && !compareMode && it.id === selectedDecorId);
      });
      vctx.restore();
    }

    // Yalnızca düzenleme ekranında görünen yardımcı rehberler (indirilen fotoğrafta asla çıkmaz!)
    if (includeOverlays && !compareMode && showGuides) {
      const scaleW = Math.max(1, w / 900);

      // 1. Tablo / Saat Koruma Kalkanları (Yeşil Kalkan Kutuları)
      if (shieldRects.length > 0) {
        vctx.save();
        shieldRects.forEach((rc, idx) => {
          const rx = Math.min(rc.x1, rc.x2);
          const ry = Math.min(rc.y1, rc.y2);
          const rw = Math.abs(rc.x2 - rc.x1);
          const rh = Math.abs(rc.y2 - rc.y1);
          vctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
          vctx.fillRect(rx, ry, rw, rh);
          vctx.strokeStyle = '#059669';
          vctx.lineWidth = Math.max(2, 2.2 * scaleW);
          vctx.setLineDash([6, 4]);
          vctx.strokeRect(rx, ry, rw, rh);
          vctx.setLineDash([]);
          // Küçük kalkan etiketi
          const tag = `🛡️ Koru #${idx + 1}`;
          vctx.font = `700 ${Math.round(11 * scaleW)}px system-ui, sans-serif`;
          const tw = vctx.measureText(tag).width + 10 * scaleW;
          const th = 18 * scaleW;
          vctx.fillStyle = 'rgba(5, 150, 105, 0.92)';
          vctx.fillRect(rx, Math.max(0, ry - th), tw, th);
          vctx.fillStyle = '#FFFFFF';
          vctx.fillText(tag, rx + 5 * scaleW, Math.max(th - 5 * scaleW, ry - 5 * scaleW));
        });
        vctx.restore();
      }

      // 2. Mavi Boyacı Bantları (Kestirme Sınır Çizgileri)
      if (tapeLines.length > 0) {
        vctx.save();
        tapeLines.forEach((ln) => {
          vctx.strokeStyle = 'rgba(37, 99, 235, 0.88)';
          vctx.lineWidth = Math.max(4, 5 * scaleW);
          vctx.lineCap = 'round';
          vctx.beginPath();
          vctx.moveTo(ln.x1, ln.y1);
          vctx.lineTo(ln.x2, ln.y2);
          vctx.stroke();

          vctx.strokeStyle = '#FFFFFF';
          vctx.lineWidth = Math.max(1.2, 1.5 * scaleW);
          vctx.setLineDash([6, 5]);
          vctx.beginPath();
          vctx.moveTo(ln.x1, ln.y1);
          vctx.lineTo(ln.x2, ln.y2);
          vctx.stroke();
          vctx.setLineDash([]);

          // Uç tutamaç noktaları
          [
            [ln.x1, ln.y1],
            [ln.x2, ln.y2],
          ].forEach(([px, py]) => {
            vctx.fillStyle = '#1D4ED8';
            vctx.strokeStyle = '#FFFFFF';
            vctx.lineWidth = 2;
            vctx.beginPath();
            vctx.arc(px, py, Math.max(4, 4.5 * scaleW), 0, Math.PI * 2);
            vctx.fill();
            vctx.stroke();
          });
        });
        vctx.restore();
      }
    }

    // 3. Canlı Sürükleme Önizlemesi (Boyacı Bandı, Koruma Kalkanı veya Hızlı Dikdörtgen Boyama)
    if (includeOverlays && liveDragPreview) {
      const { kind, x1, y1, x2, y2 } = liveDragPreview;
      const scaleW = Math.max(1, w / 900);
      vctx.save();
      if (kind === 'tape') {
        vctx.strokeStyle = 'rgba(37, 99, 235, 0.94)';
        vctx.lineWidth = Math.max(4.5, 5.5 * scaleW);
        vctx.lineCap = 'round';
        vctx.beginPath();
        vctx.moveTo(x1, y1);
        vctx.lineTo(x2, y2);
        vctx.stroke();
        vctx.strokeStyle = '#FFFFFF';
        vctx.lineWidth = 1.6;
        vctx.setLineDash([6, 5]);
        vctx.beginPath();
        vctx.moveTo(x1, y1);
        vctx.lineTo(x2, y2);
        vctx.stroke();
      } else if (kind === 'shield') {
        const rx = Math.min(x1, x2);
        const ry = Math.min(y1, y2);
        const rw = Math.abs(x2 - x1);
        const rh = Math.abs(y2 - y1);
        vctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
        vctx.fillRect(rx, ry, rw, rh);
        vctx.strokeStyle = '#059669';
        vctx.lineWidth = Math.max(2.2, 2.5 * scaleW);
        vctx.setLineDash([6, 4]);
        vctx.strokeRect(rx, ry, rw, rh);
      } else if (kind === 'polyRect') {
        const rx = Math.min(x1, x2);
        const ry = Math.min(y1, y2);
        const rw = Math.abs(x2 - x1);
        const rh = Math.abs(y2 - y1);
        const [cr, cg, cb] = hexToRgb(surfaceMode === 'floor' ? selectedFloorTex.hex : activeColorHex);
        vctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, 0.42)`;
        vctx.fillRect(rx, ry, rw, rh);
        vctx.strokeStyle = '#7C3AED';
        vctx.lineWidth = Math.max(2, 2.4 * scaleW);
        vctx.strokeRect(rx, ry, rw, rh);
      }
      vctx.restore();
    }

    // 2-Tıkla Boyacı Bandı Başlangıç Noktası Önizlemesi
    if (includeOverlays && tool === 'tape' && tapeAnchor && hoverPt) {
      const scaleW = Math.max(1, w / 900);
      vctx.save();
      vctx.strokeStyle = 'rgba(37, 99, 235, 0.9)';
      vctx.lineWidth = Math.max(4, 5 * scaleW);
      vctx.lineCap = 'round';
      vctx.beginPath();
      vctx.moveTo(tapeAnchor.x, tapeAnchor.y);
      vctx.lineTo(hoverPt.x, hoverPt.y);
      vctx.stroke();
      vctx.strokeStyle = '#FFFFFF';
      vctx.lineWidth = 1.5;
      vctx.setLineDash([6, 5]);
      vctx.beginPath();
      vctx.moveTo(tapeAnchor.x, tapeAnchor.y);
      vctx.lineTo(hoverPt.x, hoverPt.y);
      vctx.stroke();
      vctx.restore();
    }

    // 4. Köşe Seç (Çokgen) Canlı Boya Dolgu Önizlemesi + Numaralı Köşe İğneleri
    if (includeOverlays && tool === 'polygon' && polyPoints.length > 0) {
      const scaleW = Math.max(1, w / 900);
      const [cr, cg, cb] = hexToRgb(surfaceMode === 'floor' ? selectedFloorTex.hex : activeColorHex);
      vctx.save();
      vctx.beginPath();
      vctx.moveTo(polyPoints[0].x, polyPoints[0].y);
      for (let i = 1; i < polyPoints.length; i++) {
        vctx.lineTo(polyPoints[i].x, polyPoints[i].y);
      }
      if (hoverPt) vctx.lineTo(hoverPt.x, hoverPt.y);
      if (polyPoints.length >= 2) {
        vctx.closePath();
        vctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, 0.38)`;
        vctx.fill();
      }
      vctx.strokeStyle = '#6D28D9';
      vctx.lineWidth = Math.max(2.2, 2.5 * scaleW);
      vctx.setLineDash([7, 5]);
      vctx.stroke();
      vctx.setLineDash([]);

      polyPoints.forEach((pt, idx) => {
        const pinR = (idx === 0 ? 9 : 7) * scaleW;
        vctx.fillStyle = idx === 0 ? '#16A34A' : '#6D28D9';
        vctx.strokeStyle = '#FFFFFF';
        vctx.lineWidth = 2.2;
        vctx.beginPath();
        vctx.arc(pt.x, pt.y, pinR, 0, Math.PI * 2);
        vctx.fill();
        vctx.stroke();

        vctx.fillStyle = '#FFFFFF';
        vctx.font = `800 ${Math.round(10 * scaleW)}px system-ui, sans-serif`;
        vctx.textAlign = 'center';
        vctx.textBaseline = 'middle';
        vctx.fillText(String(idx + 1), pt.x, pt.y);
      });
      vctx.restore();
    }

    // 5. Fırça / Silgi Canlı İmleç Halkası
    if (includeOverlays && (tool === 'brush' || tool === 'eraser') && hoverPt && studioTab === 'surface') {
      vctx.save();
      vctx.strokeStyle = tool === 'eraser' ? '#EF4444' : '#7C3AED';
      vctx.lineWidth = 2;
      vctx.setLineDash([4, 3]);
      vctx.beginPath();
      vctx.arc(hoverPt.x, hoverPt.y, brushSize, 0, Math.PI * 2);
      vctx.stroke();
      vctx.restore();
    }

    if (includeSplit && compareMode) {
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
  }, [
    compareMode, splitPct, opacity, paintSheen, lightPreset, brightness, warmth,
    decorItems, selectedDecorId, tool, polyPoints, hoverPt, brushSize, studioTab,
    barrierMasks, showGuides, shieldRects, tapeLines, liveDragPreview, tapeAnchor,
    surfaceMode, selectedFloorTex.hex, activeColorHex,
  ]);

  const composite = useCallback(() => {
    renderCleanCompositeToCanvas(canvasRef.current, { includeSplit: true, includeOverlays: true });
  }, [renderCleanCompositeToCanvas]);

  useEffect(() => {
    if (hasImage) composite();
  }, [hasImage, composite]);

  const loadImageSrc = useCallback((src, defaultRoom) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));

      const orig = origCanvasRef.current || document.createElement('canvas');
      orig.width = w;
      orig.height = h;
      const octx = orig.getContext('2d');
      octx.drawImage(img, 0, 0, w, h);
      origCanvasRef.current = orig;

      // LAB + Scharr + Kestirme + Tablo/Saat Detay analizini bir kez önbelleğe hesapla
      const origPixels = octx.getImageData(0, 0, w, h).data;
      archAnalysisRef.current = analyzeArchitecturalPhoto(origPixels, w, h);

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
      setPolyPoints([]);
      setTapeLines([]);
      setShieldRects([]);
      setTapeAnchor(null);
      setLiveDragPreview(null);
      setZoom(1);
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
        onToast?.('Fotoğraf analiz edildi! Kestirme korumalı Akıllı Yüzey, Boyacı Bandı veya Tablo/Saat Koru ile boyayabilirsin.', false);
      }
    };
    reader.readAsDataURL(file);
    ev.target.value = '';
  };

  const pushHistory = () => {
    const layer = paintLayerRef.current;
    if (!layer) return;
    const snap = layer.getContext('2d').getImageData(0, 0, layer.width, layer.height);
    historyRef.current = [...historyRef.current.slice(-14), snap];
    setHistoryCount(historyRef.current.length);
  };

  const registerUsedColor = () => {
    setUsedColors((prev) => {
      if (prev.some(c => c.hex === activeColorHex)) return prev;
      return [...prev, { label: activeColorLabel, hex: activeColorHex, code: selectedRal?.code || customHex }];
    });
  };

  const getCanvasPoint = (ev, clampToBounds = false) => {
    const view = canvasRef.current;
    if (!view) return null;
    const rect = view.getBoundingClientRect();
    let x = Math.floor(((ev.clientX - rect.left) / Math.max(1, rect.width)) * view.width);
    let y = Math.floor(((ev.clientY - rect.top) / Math.max(1, rect.height)) * view.height);
    if (clampToBounds) {
      x = Math.max(0, Math.min(view.width - 1, x));
      y = Math.max(0, Math.min(view.height - 1, y));
      return { x, y };
    }
    if (x < 0 || y < 0 || x >= view.width || y >= view.height) return null;
    return { x, y };
  };

  const snapTapeEndpoint = (p1, p2, shiftKey = false) => {
    if (!p1 || !p2) return p2;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const angDeg = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI);
    // Shift basılıysa veya çizgi yatay/dikeye çok yakınsa (<3°) jilet gibi düzle
    if (shiftKey) {
      if (angDeg < 22.5 || angDeg > 157.5) return { x: p2.x, y: p1.y };
      if (angDeg > 67.5 && angDeg < 112.5) return { x: p1.x, y: p2.y };
    } else {
      if (angDeg < 2.6 || angDeg > 177.4) return { x: p2.x, y: p1.y };
      if (angDeg > 87.4 && angDeg < 92.6) return { x: p1.x, y: p2.y };
    }
    return p2;
  };

  const floodFillWall = (startX, startY) => {
    const orig = origCanvasRef.current;
    const layer = paintLayerRef.current;
    if (!orig || !layer) return;

    pushHistory();
    const w = orig.width;
    const h = orig.height;
    const origData = orig.getContext('2d').getImageData(0, 0, w, h).data;
    const lctx = layer.getContext('2d');
    const layerImg = lctx.getImageData(0, 0, w, h);
    const floorTexData = surfaceMode === 'floor' ? getFloorTextureImageData(selectedFloorTex.id, w, h) : null;

    const painted = smartEdgeFloodFill({
      origData,
      layerData: layerImg.data,
      archAnalysis: archAnalysisRef.current,
      edgeMap: archAnalysisRef.current?.edgeMap,
      tapeMask: barrierMasks.tapeMask,
      shieldMask: barrierMasks.shieldMask,
      surfaceMode,
      protectObjects: edgeProtect,
      w,
      h,
      startX,
      startY,
      targetRgb: hexToRgb(activeColorHex),
      floorTexData,
      tolerance,
      edgeBarrier: edgeProtect ? edgeBarrier : 88,
      featherPx,
    });

    if (painted > 0) {
      lctx.putImageData(layerImg, 0, 0);
      registerUsedColor();
      composite();
    }
  };

  const applyPolygonPoints = useCallback((pts, isErase = false) => {
    const layer = paintLayerRef.current;
    if (!layer || !Array.isArray(pts) || pts.length < 3) {
      onToast?.('Düz alan boyamak için en az 3 köşe seç veya kutu sürükle.', false);
      return;
    }
    pushHistory();
    const w = layer.width;
    const h = layer.height;
    const lctx = layer.getContext('2d');
    const layerImg = lctx.getImageData(0, 0, w, h);
    const floorTexData = !isErase && surfaceMode === 'floor' ? getFloorTextureImageData(selectedFloorTex.id, w, h) : null;
    const painted = fillPolygonMask({
      layerData: layerImg.data,
      shieldMask: barrierMasks.shieldMask,
      w,
      h,
      points: pts,
      isEraser: isErase,
      targetRgb: hexToRgb(activeColorHex),
      floorTexData,
    });
    if (painted > 0) {
      lctx.putImageData(layerImg, 0, 0);
      if (!isErase) registerUsedColor();
    }
    setPolyPoints([]);
    setTimeout(() => composite(), 0);
  }, [activeColorHex, barrierMasks.shieldMask, composite, onToast, selectedFloorTex.id, surfaceMode]);

  // Klavye kısayolları: Enter -> Çokgeni boya, Escape -> Aktif çizimi iptal et
  useEffect(() => {
    if (!hasImage) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setPolyPoints([]);
        setTapeAnchor(null);
        setLiveDragPreview(null);
      } else if (e.key === 'Enter' && tool === 'polygon' && polyPoints.length >= 3) {
        e.preventDefault();
        applyPolygonPoints(polyPoints, false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasImage, tool, polyPoints, applyPolygonPoints]);

  const paintBrushSegment = (x0, y0, x1, y1) => {
    const orig = origCanvasRef.current;
    const layer = paintLayerRef.current;
    if (!orig || !layer) return;
    const w = layer.width;
    const h = layer.height;
    const origData = orig.getContext('2d').getImageData(0, 0, w, h).data;
    const lctx = layer.getContext('2d');
    const layerImg = lctx.getImageData(0, 0, w, h);
    const floorTexData = tool !== 'eraser' && surfaceMode === 'floor' ? getFloorTextureImageData(selectedFloorTex.id, w, h) : null;
    const targetRgb = hexToRgb(activeColorHex);

    const dist = Math.hypot(x1 - x0, y1 - y0);
    const step = Math.max(2, Math.round(brushSize * 0.28));
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let s = 0; s <= steps; s++) {
      const t = steps === 0 ? 1 : s / steps;
      const px = Math.round(x0 + (x1 - x0) * t);
      const py = Math.round(y0 + (y1 - y0) * t);
      paintSmartBrush({
        origData,
        layerData: layerImg.data,
        edgeMap: archAnalysisRef.current?.edgeMap,
        tapeMask: barrierMasks.tapeMask,
        shieldMask: barrierMasks.shieldMask,
        w,
        h,
        x: px,
        y: py,
        radius: brushSize,
        hardness: brushHardness,
        edgeProtect: edgeProtect && tool !== 'eraser',
        tolerance: Math.max(20, tolerance + 4),
        isEraser: tool === 'eraser',
        targetRgb,
        floorTexData,
        seedRgb: brushSeedRgbRef.current,
      });
    }
    lctx.putImageData(layerImg, 0, 0);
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
    onToast?.(`"${meta.label}" fotoğrafa eklendi. Sürükleyip konumlandırabilirsin.`, false);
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

  const commitShieldRect = (x1, y1, x2, y2) => {
    const rw = Math.abs(x2 - x1);
    const rh = Math.abs(y2 - y1);
    if (rw < 8 || rh < 8) return;
    const rect = { id: `sh-${Date.now()}`, x1, y1, x2, y2 };
    // Eğer tablonun/saatin üstüne önceden boya taşmışsa anında temizle!
    const layer = paintLayerRef.current;
    if (layer) {
      pushHistory();
      const lctx = layer.getContext('2d');
      const img = lctx.getImageData(0, 0, layer.width, layer.height);
      if (clearRectPaint(img.data, layer.width, layer.height, rect) > 0) {
        lctx.putImageData(img, 0, 0);
      }
    }
    setShieldRects((prev) => [...prev, rect]);
    setShowGuides(true);
    onToast?.('Tablo / nesne koruma kalkanına alındı! Üzerine boya değmeyecek.', false);
  };

  const handlePointerDown = (ev) => {
    if (!hasImage) return;
    if (tool === 'pan') {
      const sc = stageScrollRef.current;
      if (sc) {
        panStartRef.current = { cx: ev.clientX, cy: ev.clientY, sl: sc.scrollLeft, st: sc.scrollTop };
      }
      return;
    }
    const pt = getCanvasPoint(ev);
    if (!pt) return;
    const hitDec = hitTestDecor(pt.x, pt.y);
    if (hitDec) {
      setSelectedDecorId(hitDec.id);
      setStudioTab('decor');
      dragDecorRef.current = { id: hitDec.id, ox: hitDec.x - pt.x, oy: hitDec.y - pt.y };
      return;
    }
    if (selectedDecorId) setSelectedDecorId(null);
    if (studioTab === 'decor') return;

    // 1. Mavi Boyacı Bandı (Cetvel): Bas-sürükle-bırak VEYA 2-tık
    if (tool === 'tape') {
      if (tapeAnchor) {
        const snapped = snapTapeEndpoint(tapeAnchor, pt, ev.shiftKey);
        if (Math.hypot(snapped.x - tapeAnchor.x, snapped.y - tapeAnchor.y) >= 8) {
          setTapeLines((prev) => [...prev, { id: `tp-${Date.now()}`, x1: tapeAnchor.x, y1: tapeAnchor.y, x2: snapped.x, y2: snapped.y }]);
          setShowGuides(true);
        }
        setTapeAnchor(null);
        return;
      }
      dragBoxStartRef.current = { kind: 'tape', x1: pt.x, y1: pt.y };
      setLiveDragPreview({ kind: 'tape', x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
      try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch {}
      return;
    }

    // 2. Tablo / Saat Koruma Kalkanı: Bas-sürükle kutu
    if (tool === 'shield') {
      dragBoxStartRef.current = { kind: 'shield', x1: pt.x, y1: pt.y };
      setLiveDragPreview({ kind: 'shield', x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
      try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch {}
      return;
    }

    // 3. Köşe Seç (Düz Alan): Hem hızlı kutu sürükleme hem köşe-köşe tıklama!
    if (tool === 'polygon') {
      if (polyPoints.length === 0) {
        dragBoxStartRef.current = { kind: 'polyRect', x1: pt.x, y1: pt.y };
      } else if (polyPoints.length >= 3) {
        const first = polyPoints[0];
        const view = canvasRef.current;
        const rect = view?.getBoundingClientRect();
        const pxScale = view && rect ? view.width / Math.max(1, rect.width) : 1;
        const closeRadius = Math.max(18, Math.round(24 * pxScale));
        if (Math.hypot(pt.x - first.x, pt.y - first.y) <= closeRadius) {
          applyPolygonPoints(polyPoints, false);
          return;
        }
      }
      return;
    }

    if (tool === 'wand') {
      floodFillWall(pt.x, pt.y);
    } else {
      pushHistory();
      const orig = origCanvasRef.current;
      if (orig) {
        const px = orig.getContext('2d').getImageData(pt.x, pt.y, 1, 1).data;
        brushSeedRgbRef.current = [px[0], px[1], px[2]];
      }
      lastBrushPtRef.current = pt;
      setIsDrawing(true);
      paintBrushSegment(pt.x, pt.y, pt.x, pt.y);
    }
  };

  const handlePointerMove = (ev) => {
    if (panStartRef.current && stageScrollRef.current) {
      const p = panStartRef.current;
      stageScrollRef.current.scrollLeft = p.sl - (ev.clientX - p.cx);
      stageScrollRef.current.scrollTop = p.st - (ev.clientY - p.cy);
      return;
    }
    const pt = getCanvasPoint(ev, Boolean(dragBoxStartRef.current));
    if (pt) setHoverPt(pt);

    const dragStart = dragBoxStartRef.current;
    if (dragStart && pt) {
      if (dragStart.kind === 'tape') {
        const end = snapTapeEndpoint({ x: dragStart.x1, y: dragStart.y1 }, pt, ev.shiftKey);
        setLiveDragPreview({ kind: 'tape', x1: dragStart.x1, y1: dragStart.y1, x2: end.x, y2: end.y });
      } else if (dragStart.kind === 'shield') {
        setLiveDragPreview({ kind: 'shield', x1: dragStart.x1, y1: dragStart.y1, x2: pt.x, y2: pt.y });
      } else if (dragStart.kind === 'polyRect') {
        if (Math.hypot(pt.x - dragStart.x1, pt.y - dragStart.y1) >= 14) {
          setLiveDragPreview({ kind: 'polyRect', x1: dragStart.x1, y1: dragStart.y1, x2: pt.x, y2: pt.y });
        }
      }
      return;
    }

    const dd = dragDecorRef.current;
    if (dd && pt) {
      setDecorItems((prev) => prev.map((it) => (it.id === dd.id ? { ...it, x: pt.x + dd.ox, y: pt.y + dd.oy } : it)));
      return;
    }
    if (!isDrawing || (tool !== 'brush' && tool !== 'eraser') || !pt) return;
    const prev = lastBrushPtRef.current || pt;
    paintBrushSegment(prev.x, prev.y, pt.x, pt.y);
    lastBrushPtRef.current = pt;
  };

  const handlePointerUp = (ev) => {
    const dragStart = dragBoxStartRef.current;
    if (dragStart) {
      const pt = getCanvasPoint(ev, true) || hoverPt || { x: dragStart.x1, y: dragStart.y1 };
      const dist = Math.hypot(pt.x - dragStart.x1, pt.y - dragStart.y1);

      if (dragStart.kind === 'tape') {
        const end = snapTapeEndpoint({ x: dragStart.x1, y: dragStart.y1 }, pt, ev?.shiftKey);
        if (dist >= 10) {
          setTapeLines((prev) => [
            ...prev,
            { id: `tp-${Date.now()}`, x1: dragStart.x1, y1: dragStart.y1, x2: end.x, y2: end.y },
          ]);
          setShowGuides(true);
          setTapeAnchor(null);
        } else {
          // Kullanıcı sürüklemek yerine tek dokunduysa 2. nokta için başlangıcı sabitle!
          setTapeAnchor({ x: dragStart.x1, y: dragStart.y1 });
        }
      } else if (dragStart.kind === 'shield') {
        if (dist >= 12) {
          commitShieldRect(dragStart.x1, dragStart.y1, pt.x, pt.y);
        } else {
          // Tek tık yapıldıysa tıklanan yerde pratik 90x90 px saat/priz koruma kutusu oluştur
          const r = Math.max(24, Math.round((imgSize.w || 800) * 0.045));
          commitShieldRect(dragStart.x1 - r, dragStart.y1 - r, dragStart.x1 + r, dragStart.y1 + r);
        }
      } else if (dragStart.kind === 'polyRect') {
        if (dist >= 18 && polyPoints.length === 0) {
          // Hızlı dikdörtgen sürükleme -> Anında boya!
          applyPolygonPoints(
            [
              { x: dragStart.x1, y: dragStart.y1 },
              { x: pt.x, y: dragStart.y1 },
              { x: pt.x, y: pt.y },
              { x: dragStart.x1, y: pt.y },
            ],
            false
          );
        } else {
          setPolyPoints((prev) => [...prev, { x: dragStart.x1, y: dragStart.y1 }]);
        }
      }

      dragBoxStartRef.current = null;
      setLiveDragPreview(null);
      return;
    }

    // Çokgen modunda 2., 3., 4. köşe tıklamaları
    if (tool === 'polygon' && polyPoints.length > 0 && ev?.type === 'pointerup') {
      const pt = getCanvasPoint(ev);
      if (pt) {
        const last = polyPoints[polyPoints.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 4) {
          setPolyPoints((prev) => [...prev, pt]);
        }
      }
    }

    panStartRef.current = null;
    dragDecorRef.current = null;
    lastBrushPtRef.current = null;
    brushSeedRgbRef.current = null;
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
    setPolyPoints([]);
    setTapeLines([]);
    setShieldRects([]);
    setTapeAnchor(null);
    setLiveDragPreview(null);
    setLightPreset('none');
    setBrightness(100);
    setWarmth(0);
    setDecorItems([]);
    setSelectedDecorId(null);
    setUsedColors([]);
    setCompareMode(false);
    composite();
  };

  const buildCleanCanvas = () => {
    const c = document.createElement('canvas');
    renderCleanCompositeToCanvas(c, { includeSplit: false, includeOverlays: false });
    return c;
  };

  const runAiEnhancePreview = useCallback((sharpVal = aiSharpness) => {
    if (!hasImage) return;
    setAiProcessing(true);
    setTimeout(() => {
      try {
        const clean = buildCleanCanvas();
        const origDataUrl = clean.toDataURL('image/png');
        const enhanced = enhancePhotoAiHd(clean, {
          scale: 2,
          sharpness: sharpVal / 100,
          clarity: 0.26,
          denoise: 0.24,
        });
        if (enhanced) {
          setAiResult({
            dataUrl: enhanced.dataUrl,
            origDataUrl,
            width: enhanced.width,
            height: enhanced.height,
            origW: clean.width,
            origH: clean.height,
            scale: enhanced.scale,
          });
        }
      } catch {} finally {
        setAiProcessing(false);
      }
    }, 30);
  }, [hasImage, aiSharpness, renderCleanCompositeToCanvas]);

  const openAiDownloadModal = () => {
    if (!hasImage) return;
    setAiModalOpen(true);
    setAiPreviewSplit(50);
    runAiEnhancePreview(aiSharpness);
  };

  const triggerDownloadUrl = (url, suffix) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = `lazim-oda-yenileme-${suffix}-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleSendToQuote = () => {
    const clean = buildCleanCanvas();
    const previewImage = clean ? clean.toDataURL('image/jpeg', 0.84) : null;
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

  const switchTool = (nextTool) => {
    setTool(nextTool);
    setPolyPoints([]);
    setTapeAnchor(null);
    setLiveDragPreview(null);
  };

  const targetDims = imgSize.w ? computeEnhancedDimensions(imgSize.w, imgSize.h, 2, 2400) : null;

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
        {/* LEFT: PRECISION PHOTO CANVAS WORKSPACE */}
        <div className="lz-photo-card" style={{ padding: 0, overflow: 'hidden' }}>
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
              <div className="lz-photo-zoom-bar" aria-label="Yakınlaştırma Kontrolleri">
                <button
                  type="button"
                  className="lz-photo-zbtn"
                  onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
                  disabled={zoom <= 1}
                  title="Uzaklaştır"
                >
                  <ZoomOut size={13} />
                </button>
                <button
                  type="button"
                  className="lz-photo-zval"
                  onClick={() => setZoom(1)}
                  title="Ekrana sığdır (%100)"
                >
                  %{Math.round(zoom * 100)}
                </button>
                <button
                  type="button"
                  className="lz-photo-zbtn"
                  onClick={() => setZoom((z) => Math.min(4, +(z + 0.5).toFixed(1)))}
                  disabled={zoom >= 4}
                  title="Detay işçilik için yakınlaştır (%400'e kadar)"
                >
                  <ZoomIn size={13} />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    className={`lz-photo-zbtn ${tool === 'pan' ? 'on' : ''}`}
                    onClick={() => switchTool(tool === 'pan' ? 'brush' : 'pan')}
                    title="Yakınlaştırılmış fotoğrafı kaydır"
                  >
                    <Hand size={13} />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Her Aracın Çalışma Prensibini Anında Gösteren Canlı Rehber & Bant/Kalkan Yönetimi */}
          {hasImage && studioTab === 'surface' && (
            <div
              className={`lz-photo-coach-bar ${tool === 'tape' ? 'is-tape' : tool === 'shield' ? 'is-shield' : ''}`}
              role="status"
            >
              <span>
                {tool === 'wand' && (
                  <>
                    <strong>🪄 Akıllı Yüzey:</strong> {surfaceMode === 'floor' ? 'Zemine' : 'Duvara'} <strong>tek tıkla</strong>; tavan kestirmesi, süpürgelik ve tablo/saat kenarlarında otomatik durur.
                  </>
                )}
                {tool === 'tape' && (
                  <>
                    <strong>📏 Boyacı Bandı (Cetvel):</strong> Tavan veya süpürgelik boyunca <strong>basılı tutup düz çizgi çek</strong> (veya 2 uca tıkla) — boya bu mavi bandı asla geçmez!
                  </>
                )}
                {tool === 'shield' && (
                  <>
                    <strong>🛡️ Tablo / Saat Koru:</strong> Duvardaki tablo, saat veya pencere üzerine <strong>basılı tutup kutu çek</strong> — kalkan içine boya değmez ve taşan boya silinir.
                  </>
                )}
                {tool === 'polygon' && (
                  <>
                    <strong>📐 Köşe Seç ({polyPoints.length} köşe):</strong> Hızlıca <strong>kutu sürükle</strong> ya da köşelere sırayla tıklayıp yeşil <strong>1</strong> noktasına veya <strong>Alanı Boya</strong> butonuna bas.
                  </>
                )}
                {tool === 'brush' && (
                  <>
                    <strong>🖌️ Kestirme Fırçası:</strong> Köşe ve detayları boya; kenar koruması, boyacı bantları ve korunan tablolar aktif kalır.
                  </>
                )}
                {tool === 'eraser' && (
                  <>
                    <strong>🧽 Silgi:</strong> İstenmeyen boyayı orijinal fotoğrafa zarar vermeden temizle.
                  </>
                )}
                {tool === 'pan' && (
                  <>
                    <strong>✋ Kaydırma Modu:</strong> Yakınlaştırılmış fotoğrafı sürükleyerek gez.
                  </>
                )}
              </span>

              <div className="lz-photo-badge-strip">
                {tool === 'polygon' && polyPoints.length > 0 && (
                  <>
                    <button type="button" className="btn btn-brand btn-sm" disabled={polyPoints.length < 3} onClick={() => applyPolygonPoints(polyPoints, false)}>
                      <Check size={13} /> Alanı Boya
                    </button>
                    <button type="button" className="btn btn-sm" disabled={polyPoints.length < 3} onClick={() => applyPolygonPoints(polyPoints, true)}>
                      <Eraser size={13} /> Alanı Sil
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => setPolyPoints((p) => p.slice(0, -1))}>
                      Geri
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => setPolyPoints([])}>
                      İptal
                    </button>
                  </>
                )}

                {tapeLines.length > 0 && (
                  <>
                    <button
                      type="button"
                      className="lz-photo-mini-pill tape"
                      onClick={() => setTapeLines((p) => p.slice(0, -1))}
                      title="Son çekilen mavi boyacı bandını kaldır"
                    >
                      📏 Bant ({tapeLines.length}) · Sonuncuyu Sök
                    </button>
                    {tapeLines.length > 1 && (
                      <button type="button" className="lz-photo-mini-pill" onClick={() => setTapeLines([])}>
                        Tüm Bantları Sök
                      </button>
                    )}
                  </>
                )}

                {shieldRects.length > 0 && (
                  <button
                    type="button"
                    className="lz-photo-mini-pill shield"
                    onClick={() => setShieldRects((p) => p.slice(0, -1))}
                    title="Son eklenen tablo/saat koruma kalkanını kaldır"
                  >
                    🛡️ Koruma ({shieldRects.length}) · Sonuncuyu Kaldır
                  </button>
                )}

                {(tapeLines.length > 0 || shieldRects.length > 0) && (
                  <button
                    type="button"
                    className="lz-photo-mini-pill"
                    onClick={() => setShowGuides((v) => !v)}
                    title="Bant ve koruma çizgilerini ekranda gizle/göster (indirirken zaten gizlenir)"
                  >
                    {showGuides ? <EyeOff size={12} /> : <Eye size={12} />} {showGuides ? 'Çizgileri Gizle' : 'Çizgileri Göster'}
                  </button>
                )}
              </div>
            </div>
          )}

          {!hasImage ? (
            <div className="lz-photo-dropzone">
              <div style={{
                width: 60, height: 60, borderRadius: 18, margin: '0 auto 14px',
                background: 'linear-gradient(135deg,#F3E8FF,#E9D5FF)', color: '#6D28D9',
                display: 'grid', placeItems: 'center',
              }}>
                <Upload size={26} />
              </div>
              <h2 className="lz-photo-drop-title">
                Odanın Fotoğrafını Yükle, Kestirme Hassasiyetiyle Boya &amp; AI ile Netleştir
              </h2>
              <p className="lz-photo-drop-desc">
                Tavan kestirmesi ve süpürgelik algılayan <strong>Akıllı Yüzey</strong>, sürükle-bırak <strong>Boyacı Bandı (Cetvel)</strong>,
                <strong> Tablo / Saat Koruma Kalkanı</strong> ve <strong>2x AI/HD Netleştirme</strong> ile profesyonel sonuç al.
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
                  Veya Hemen Örnek Odada Dene (Tablo, Saat &amp; Kestirme Testi)
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-sm" onClick={() => loadImageSrc(createSampleRoomDataUrl('salon'), 'Salon')}>
                    🛋️ Örnek Salon
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => loadImageSrc(createSampleRoomDataUrl('mutfak'), 'Mutfak')}>
                    🍳 Örnek Mutfak
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => loadImageSrc(createSampleRoomDataUrl('yatak'), 'Yatak Odası')}>
                    🛏️ Örnek Yatak Odası
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ position: 'relative', background: '#0F172A', padding: 10 }}>
              <div
                ref={stageScrollRef}
                className="lz-photo-stage-scroll"
                style={{ overflow: zoom > 1 ? 'auto' : 'hidden', maxHeight: '62vh', borderRadius: 10 }}
              >
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={() => { if (!dragBoxStartRef.current) { handlePointerUp(); setHoverPt(null); } }}
                  onDoubleClick={() => { if (tool === 'polygon' && polyPoints.length >= 3) applyPolygonPoints(polyPoints, false); }}
                  style={{
                    width: `${Math.round(zoom * 100)}%`,
                    maxHeight: zoom > 1 ? 'none' : '60vh',
                    objectFit: 'contain',
                    display: 'block',
                    margin: '0 auto',
                    borderRadius: 10,
                    touchAction: tool === 'pan' ? 'auto' : 'none',
                    cursor: tool === 'pan' ? 'grab' : (tool === 'brush' || tool === 'eraser') ? 'none' : 'crosshair',
                  }}
                />
              </div>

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
                    style={{ flex: 1, minWidth: 0, accentColor: '#A855F7' }}
                    aria-label="Önce ve sonra karşılaştırma kaydırıcısı"
                  />
                  <span style={{ fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap' }}>Sonra</span>
                </div>
              )}

              {imgSize.w > 0 && (
                <div className="lz-photo-canvas-meta">
                  <span>
                    {imgSize.w}×{imgSize.h} px · Zoom %{Math.round(zoom * 100)}
                    {tapeLines.length > 0 ? ` · ${tapeLines.length} Bant` : ''}
                    {shieldRects.length > 0 ? ` · ${shieldRects.length} Koruma` : ''}
                  </span>
                  <span>Aktif: <strong style={{ color: '#fff' }}>{activeColorLabel}</strong></span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT: PRECISION CONTROLS PANEL */}
        <div className="lz-photo-card" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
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
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button type="button" className={`btn btn-sm ${surfaceMode === 'wall' ? 'btn-brand' : ''}`} onClick={() => setSurfaceMode('wall')}>
                  🎨 Duvar Boyası
                </button>
                <button type="button" className={`btn btn-sm ${surfaceMode === 'floor' ? 'btn-brand' : ''}`} onClick={() => setSurfaceMode('floor')}>
                  🪵 Zemin Kaplama
                </button>
              </div>

              {/* 6 Profesyonel Boyacı & Maskeleme Aracı */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 800, color: '#4C1D95', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                    Boyama &amp; Kestirme Araçları
                  </span>
                  <button
                    type="button"
                    className={`lz-photo-edge-toggle ${edgeProtect ? 'on' : ''}`}
                    onClick={() => setEdgeProtect((v) => !v)}
                    title="Tavan kestirmesi, süpürgelik ve tablo/saat kenarlarına taşmayı önler"
                  >
                    <ShieldCheck size={12} /> Kenar Koruması: {edgeProtect ? 'Açık' : 'Kapalı'}
                  </button>
                </div>

                <div className="lz-photo-tools-grid">
                  <button
                    type="button"
                    className={`lz-photo-tool-btn ${tool === 'wand' ? 'on' : ''}`}
                    onClick={() => switchTool('wand')}
                    title="Tavan kestirmesi, süpürgelik ve tablo/saat korumalı tek tık yüzey boyama"
                  >
                    <Wand2 size={14} /> Akıllı Yüzey
                  </button>
                  <button
                    type="button"
                    className={`lz-photo-tool-btn is-tape ${tool === 'tape' ? 'on' : ''}`}
                    onClick={() => switchTool('tape')}
                    title="Basılı tutup düz çizgi çek: Boyanın asla geçemeyeceği mavi boyacı bandı (Cetvel)"
                  >
                    <Ruler size={14} /> Boyacı Bandı (Cetvel)
                  </button>
                  <button
                    type="button"
                    className={`lz-photo-tool-btn is-shield ${tool === 'shield' ? 'on' : ''}`}
                    onClick={() => switchTool('shield')}
                    title="Tablo, saat, TV veya pencere üstüne kutu çekerek boyaya karşı kilitle"
                  >
                    <Shield size={14} /> Tablo / Saat Koru
                  </button>
                  <button
                    type="button"
                    className={`lz-photo-tool-btn ${tool === 'polygon' ? 'on' : ''}`}
                    onClick={() => switchTool('polygon')}
                    title="Kutu sürükleyerek veya 4 köşeye tıklayarak düz duvar/zemin boya"
                  >
                    <Pentagon size={14} /> Köşe Seç (Düz Alan)
                  </button>
                  <button
                    type="button"
                    className={`lz-photo-tool-btn ${tool === 'brush' ? 'on' : ''}`}
                    onClick={() => switchTool('brush')}
                    title="Kenar ve bant korumalı yumuşak kestirme fırçası"
                  >
                    <Paintbrush size={14} /> Kestirme Fırçası
                  </button>
                  <button
                    type="button"
                    className={`lz-photo-tool-btn ${tool === 'eraser' ? 'on' : ''}`}
                    onClick={() => switchTool('eraser')}
                    title="Taşan kenarları hassasça temizle"
                  >
                    <Eraser size={14} /> Silgi
                  </button>
                </div>

                {tool === 'wand' && (
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <div className="lz-photo-preset-row" role="group" aria-label="Kestirme Hassasiyet Modu">
                      {WAND_PRESETS.map((pr) => (
                        <button
                          key={pr.id}
                          type="button"
                          className={`lz-photo-preset-pill ${wandPreset === pr.id ? 'on' : ''}`}
                          onClick={() => applyWandPreset(pr.id)}
                          title={pr.desc}
                        >
                          {pr.label}
                        </button>
                      ))}
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475569', marginBottom: 3 }}>
                        <span>Yüzey Yayılım Hassasiyeti</span><strong>{tolerance}</strong>
                      </div>
                      <input
                        type="range"
                        min={8}
                        max={48}
                        value={tolerance}
                        onChange={(e) => {
                          setWandPreset('custom');
                          setTolerance(Number(e.target.value));
                        }}
                        style={{ width: '100%', accentColor: '#7C3AED' }}
                      />
                    </div>
                  </div>
                )}

                {(tool === 'brush' || tool === 'eraser') && (
                  <div style={{ marginTop: 9, display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475569', marginBottom: 3 }}>
                        <span>Fırça / Silgi Boyutu</span><strong>{brushSize} px</strong>
                      </div>
                      <input type="range" min={4} max={70} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} style={{ width: '100%', accentColor: '#7C3AED' }} />
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475569', marginBottom: 3 }}>
                        <span>Fırça Sertliği (Yumuşak ↔ Keskin)</span><strong>%{Math.round(brushHardness * 100)}</strong>
                      </div>
                      <input type="range" min={15} max={98} value={Math.round(brushHardness * 100)} onChange={(e) => setBrushHardness(Number(e.target.value) / 100)} style={{ width: '100%', accentColor: '#7C3AED' }} />
                    </div>
                  </div>
                )}

                <div style={{ marginTop: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475569', marginBottom: 3 }}>
                    <span>Boya Örtücülüğü (Doku &amp; Gölge Koruma)</span>
                    <strong>%{Math.round(opacity * 100)}</strong>
                  </div>
                  <input
                    type="range" min={40} max={98} value={Math.round(opacity * 100)}
                    onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                    style={{ width: '100%', accentColor: '#7C3AED' }}
                  />
                </div>
              </div>

              {surfaceMode === 'wall' ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 800, color: '#4C1D95', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                      RAL Duvar Rengi
                    </span>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: '#5B21B6', fontWeight: 700, cursor: 'pointer' }}>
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
                            border: isSel ? '2.5px solid #6D28D9' : '1px solid rgba(15,23,42,.18)',
                            boxShadow: isSel ? '0 0 0 2px #FFF, 0 0 0 4px #6D28D9' : 'none',
                          }}
                        />
                      );
                    })}
                  </div>
                  <div style={{
                    marginTop: 8, padding: '7px 10px', borderRadius: 10, background: '#FAF8FF',
                    border: '1px solid #DDD2F5', fontSize: 12, display: 'flex', alignItems: 'center', gap: 8,
                  }}>
                    <span style={{ width: 16, height: 16, borderRadius: 5, background: activeColorHex, border: '1px solid rgba(0,0,0,.2)', flex: 'none' }} />
                    <strong style={{ color: '#1A0B33', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeColorLabel}</strong>
                    <span className="lz-ral-lrv-pill">LRV %{computeHexLrv(activeColorHex)}</span>
                  </div>

                  <div className="lz-pro3d-chips" style={{ marginTop: 8 }}>
                    {PHOTO_SHEENS.map((sh) => (
                      <button key={sh.id} type="button" className={paintSheen === sh.id ? 'on' : ''} onClick={() => setPaintSheen(sh.id)}>
                        {sh.label}
                      </button>
                    ))}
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
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#4C1D95', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>
                    Perspektifli Zemin Kaplama (Zemine Tıkla veya Köşe Seç)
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
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#4C1D95', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8 }}>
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
                <div style={{ padding: 11, borderRadius: 12, background: '#FAF8FF', border: '1px solid #DDD2F5', display: 'flex', flexDirection: 'column', gap: 9 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <strong style={{ fontSize: 12.5, color: '#1A0B33' }}>{selectedDecor.label}</strong>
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
                    <input type="range" min={45} max={200} value={Math.round((selectedDecor.scale || 1) * 100)} onChange={(e) => updateSelectedDecor({ scale: Number(e.target.value) / 100 })} style={{ width: '100%', accentColor: '#7C3AED' }} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#475569' }}>
                      <span>Döndür</span><strong>{selectedDecor.rot || 0}°</strong>
                    </div>
                    <input type="range" min={-45} max={45} value={selectedDecor.rot || 0} onChange={(e) => updateSelectedDecor({ rot: Number(e.target.value) })} style={{ width: '100%', accentColor: '#7C3AED' }} />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5 }}>
                    {RAL_PAINTS.slice(0, 7).map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => updateSelectedDecor({ color: p.hex })}
                        style={{
                          width: '100%', aspectRatio: '1', borderRadius: 6, background: p.hex, cursor: 'pointer',
                          border: selectedDecor.color === p.hex ? '2px solid #6D28D9' : '1px solid rgba(0,0,0,.18)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 12, color: '#5B4B75', background: '#FAF8FF', border: '1px solid #E6DDF7', borderRadius: 10, padding: '9px 11px' }}>
                  Eklediğin eşyayı fotoğraf üzerinde sürükleyip taşıyabilir, boyutunu ve rengini değiştirebilirsin.
                </div>
              )}
            </>
          )}

          {studioTab === 'light' && (
            <>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#4C1D95', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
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
                        border: lightPreset === p.id ? '1.5px solid #5B21B6' : '1px solid #DDD2F5',
                        background: lightPreset === p.id ? '#5B21B6' : '#FAF8FF',
                        color: lightPreset === p.id ? '#FFFFFF' : '#2E1065',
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
                  <input type="range" min={75} max={130} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} style={{ width: '100%', accentColor: '#7C3AED' }} />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#475569' }}>
                    <span>Işık Sıcaklığı (Soğuk ↔ Sıcak)</span><strong>{warmth > 0 ? `+${warmth}` : warmth}</strong>
                  </div>
                  <input type="range" min={-20} max={30} value={warmth} onChange={(e) => setWarmth(Number(e.target.value))} style={{ width: '100%', accentColor: '#7C3AED' }} />
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#4C1D95', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 6 }}>
                  Oda &amp; Usta Notu
                </div>
                <select
                  value={roomType}
                  onChange={(e) => setRoomType(e.target.value)}
                  style={{
                    width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid #DDD2F5',
                    fontSize: 13, marginBottom: 8, background: '#fff', color: '#1A0B33',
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
                    width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid #DDD2F5',
                    fontSize: 12.5, resize: 'vertical', fontFamily: 'inherit', color: '#1A0B33',
                  }}
                />
              </div>
            </>
          )}

          {/* Alt Aksiyonlar: AI Netleştir & İndir + Ustadan Teklif Al */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 8, borderTop: '1px solid #E6DDF7' }}>
            <button
              type="button"
              className="btn btn-brand"
              disabled={!hasImage}
              onClick={openAiDownloadModal}
            >
              <Sparkles size={15} /> AI Netleştir &amp; İndir {targetDims ? `(${targetDims.width}×${targetDims.height})` : ''}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!hasImage}
              onClick={handleSendToQuote}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              <FileCheck2 size={14} /> Bu Tasarım İçin Ustadan Teklif Al
            </button>
            <div style={{ fontSize: 11.5, color: '#5B4B75', display: 'flex', alignItems: 'center', gap: 5 }}>
              <ShieldCheck size={13} color="#6D28D9" /> Kestirme algılama, mavi boyacı bandı, tablo/saat kalkanı ve 2x AI/HD netleştirme.
            </div>
          </div>
        </div>
      </div>

      {/* 2x AI / HD NETLEŞTİRME & İNDİRME ÖNİZLEME MODALI */}
      {aiModalOpen && (
        <div className="modal-bg" role="dialog" aria-modal="true" aria-label="AI Netleştirme ve İndirme" onClick={() => setAiModalOpen(false)} style={{ zIndex: 130 }}>
          <div className="modal lz-ai-dl-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, color: '#1A0B33' }}>✨ AI / HD Fotoğraf Netleştirme &amp; İndir</h3>
                <small style={{ color: '#5B4B75' }}>
                  {aiResult
                    ? `Çözünürlük: ${aiResult.origW}×${aiResult.origH} px → ${aiResult.width}×${aiResult.height} px (${aiResult.scale}x Süper Netlik)`
                    : '2x süper çözünürlük, kenar korumalı gürültü giderme ve mikro-kontrast hazırlanıyor…'}
                </small>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setAiModalOpen(false)} aria-label="Kapat">
                <X size={15} />
              </button>
            </div>

            {aiProcessing || !aiResult ? (
              <div style={{ padding: '44px 16px', textAlign: 'center', color: '#4C1D95', fontWeight: 700 }}>
                ✨ Yapay zekâ kenar keskinleştirme ve 2x HD yükseltme uygulanıyor…
              </div>
            ) : (
              <>
                <div className="lz-ai-dl-compare">
                  <img src={aiResult.dataUrl} alt="2x AI Netleştirilmiş Önizleme" className="lz-ai-dl-img" />
                  <div className="lz-ai-dl-orig-clip" style={{ width: `${aiPreviewSplit}%` }}>
                    <img src={aiResult.origDataUrl} alt="Standart Önizleme" className="lz-ai-dl-img" />
                  </div>
                  <div className="lz-ai-dl-divider" style={{ left: `${aiPreviewSplit}%` }} />
                  <span className="lz-ai-dl-tag left">Standart</span>
                  <span className="lz-ai-dl-tag right">✨ 2x AI Net</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 10 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: '#5B4B75', whiteSpace: 'nowrap' }}>Önizleme Çizgisi</span>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={aiPreviewSplit}
                    onChange={(e) => setAiPreviewSplit(Number(e.target.value))}
                    style={{ flex: 1, accentColor: '#7C3AED' }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, marginBottom: 14 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#1A0B33', whiteSpace: 'nowrap' }}>AI Netleştirme Gücü: %{aiSharpness}</span>
                  <input
                    type="range"
                    min={20}
                    max={110}
                    value={aiSharpness}
                    onChange={(e) => setAiSharpness(Number(e.target.value))}
                    onMouseUp={(e) => runAiEnhancePreview(Number(e.target.value))}
                    onTouchEnd={(e) => runAiEnhancePreview(Number(e.target.value))}
                    style={{ flex: 1, accentColor: '#7C3AED' }}
                  />
                  <button type="button" className="btn btn-sm" onClick={() => runAiEnhancePreview(aiSharpness)}>
                    Uygula
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      triggerDownloadUrl(aiResult.origDataUrl, 'standart');
                      setAiModalOpen(false);
                      onToast?.('Standart yenilenmiş oda fotoğrafı PNG olarak indirildi.', false);
                    }}
                  >
                    <Download size={14} /> Standart İndir ({aiResult.origW}×{aiResult.origH})
                  </button>
                  <button
                    type="button"
                    className="btn btn-brand"
                    onClick={() => {
                      triggerDownloadUrl(aiResult.dataUrl, 'ai-2x-hd');
                      setAiModalOpen(false);
                      onToast?.(`2x AI/HD Netleştirilmiş fotoğraf (${aiResult.width}×${aiResult.height} px) indirildi!`, false);
                    }}
                  >
                    <Sparkles size={15} /> 2x AI Netleştirilmiş İndir ({aiResult.width}×{aiResult.height})
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <RalPaletteModal
        open={ralModalOpen}
        onClose={() => setRalModalOpen(false)}
        activeHex={activeColorHex}
        activeLabel={activeColorLabel}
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
