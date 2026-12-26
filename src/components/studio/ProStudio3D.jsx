import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  Search, Plus, RotateCw, Copy, Trash2, Undo2, Camera, ShoppingCart,
  Sun, Sunrise, Sunset, Moon, Box, Grid, RefreshCw, FileCheck2, Power, DoorOpen,
  Lightbulb, Tv, Blinds, X, Palette, ChevronDown, ChevronRight,
  Save, FolderOpen, Move3d, Sparkles, HelpCircle, Columns2, SlidersHorizontal, Cloud,
} from 'lucide-react';
import {
  STUDIO_CATEGORIES, MODEL_CATALOG, RAL_SWATCHES, WALL_FINISHES,
  FLOOR_FINISHES, CEILING_TYPES, ROOM_PRESETS,
} from './studioCatalog';
import {
  buildArchitecturalRoom, updateRoomCutaway, buildFurnitureMesh, applyItemInteractiveState,
  stepStudioAnimations, tryUpgradeWithRealGlb, applyPbrColorAndSurface, createArchitecturalEnvScene,
} from './studioPbrEngine';
import { clampItemToRoom } from './studioBounds';
import { RAL_CLASSIC_213, searchRalColors, computeHexLrv, isLuminousRal } from '../../data/ralPalette';
import RalPaletteModal from './RalPaletteModal';
import { addToCart } from '../../services/marketService';
import { useAuth } from '../../context/AuthContext';
import { listSavedDesigns, saveStudioDesign, deleteStudioDesign, readLocalDesigns } from '../../services/studioDesignsService';

let uidSeq = 1;
const nextId = () => `it-${Date.now()}-${uidSeq++}`;

const LIGHT_MODES = {
  morning: {
    bg: '#DCE1E6',
    exposure: 1.0,
    envInt: 0.68,
    sunPos: [-7.4, 3.8, 2.8],
    sunInt: 2.35,
    sunCol: '#FFE7C2',
    hemiSky: '#F0F7FF',
    hemiGnd: '#CFC8BC',
    hemiInt: 0.74,
    fillCol: '#DCEBFF',
    fillInt: 0.38,
    winCol: '#FFF3DC',
    winInt: 2.45,
    bloomStrength: 0,
    bloomThreshold: 1.85,
    lampMult: 0.18,
    label: 'Sabah',
  },
  day: {
    bg: '#D7D1C6',
    exposure: 1.02,
    envInt: 0.74,
    sunPos: [-3.2, 9.2, 3.4],
    sunInt: 2.55,
    sunCol: '#FFFFFF',
    hemiSky: '#FFFFFF',
    hemiGnd: '#D5CDC0',
    hemiInt: 0.78,
    fillCol: '#EDF4FF',
    fillInt: 0.44,
    winCol: '#F7FAFF',
    winInt: 2.65,
    bloomStrength: 0,
    bloomThreshold: 1.85,
    lampMult: 0.12,
    label: 'Öğle',
  },
  sunset: {
    bg: '#BFA288',
    exposure: 0.98,
    envInt: 0.42,
    sunPos: [-9.2, 1.8, 0.8],
    sunInt: 3.35,
    sunCol: '#FF8C3B',
    hemiSky: '#FFBE7B',
    hemiGnd: '#4A3428',
    hemiInt: 0.42,
    fillCol: '#FFAE66',
    fillInt: 0.2,
    winCol: '#FFAE63',
    winInt: 2.85,
    bloomStrength: 0,
    bloomThreshold: 1.85,
    lampMult: 1.0,
    label: 'Altın Saat',
  },
  night: {
    bg: '#0B0E17',
    exposure: 0.98,
    envInt: 0.09,
    sunPos: [-4.2, 6.2, 3.2],
    sunInt: 0.16,
    sunCol: '#4C6CA8',
    hemiSky: '#131B2E',
    hemiGnd: '#0A0C12',
    hemiInt: 0.16,
    fillCol: '#243252',
    fillInt: 0.05,
    winCol: '#3A5380',
    winInt: 0.75,
    bloomStrength: 0.12,
    bloomThreshold: 1.85,
    lampMult: 2.15,
    label: 'Akşam',
  },
};

const CEILING_COLORS = [
  { name: 'Saf Beyaz', hex: '#F7F5F0' },
  { name: 'Krem Beyaz', hex: '#EFECE3' },
  { name: 'Açık Gri', hex: '#DCE0E3' },
  { name: 'Sıcak Bej', hex: '#E6DBC5' },
  { name: 'Antrasit', hex: '#383E42' },
];

const FABRIC_TYPES = [
  { id: 'velvet', label: 'Kadife' },
  { id: 'linen', label: 'Keten' },
  { id: 'boucle', label: 'Bukle' },
  { id: 'leather', label: 'Deri' },
];

const SURFACE_FINISHES = [
  { id: 'matte', label: 'Mat' },
  { id: 'satin', label: 'Saten' },
  { id: 'glossy', label: 'Parlak' },
];

const WALL_SHEENS = [
  { id: 'matte', label: 'Tam Mat' },
  { id: 'eggshell', label: 'İpek Mat' },
  { id: 'satin', label: 'Saten' },
  { id: 'gloss', label: 'Parlak' },
];

const FLOOR_SHEENS = [
  { id: 'matte', label: 'Mat' },
  { id: 'satin', label: 'İpek Saten' },
  { id: 'epoxy', label: 'Parlak Epoksi' },
];

const INSPECTOR_TABS = [
  { id: 'room', label: 'Oda' },
  { id: 'wall', label: 'Duvar' },
  { id: 'floor', label: 'Zemin' },
  { id: 'ceiling', label: 'Tavan' },
  { id: 'item', label: 'Eşya' },
];

const ROOM_SIZE_PRESETS = [
  { id: 'small', label: 'Küçük', sub: '4.0×3.5 m', width: 4.0, depth: 3.5, height: 2.8 },
  { id: 'medium', label: 'Orta', sub: '5.6×4.5 m', width: 5.6, depth: 4.5, height: 2.85 },
  { id: 'wide', label: 'Geniş', sub: '6.8×5.4 m', width: 6.8, depth: 5.4, height: 2.95 },
  { id: 'large', label: 'Büyük', sub: '8.5×6.5 m', width: 8.5, depth: 6.5, height: 3.05 },
];

const STUDIO_GUIDE_KEY = 'lazim_studio_guide_seen_v1';

const STUDIO_GUIDE_STEPS = [
  {
    id: 'handles',
    badge: '3B Sahne & Duvar Tutamaçları',
    title: 'Duvarları Sürükleyerek Odayı Büyüt / Daralt',
    desc: 'Odanın dış kenarlarındaki mor-beyaz tutamaçları tutup çekerek duvarları 10 cm adımlarla genişletip daraltabilirsin. Duvar, zemin veya eşyalara tıklayarak da doğrudan seçim yapabilirsin.',
  },
  {
    id: 'left',
    badge: 'Sol Katalog Paneli',
    title: '103 Ürünlük Mobilya & Dekor Kütüphanesi',
    desc: 'Soldaki kategorileri aç, beğendiğin koltuk, masa veya aydınlatmaya tıkla ya da doğrudan 3B odaya sürükleyip bırak.',
  },
  {
    id: 'toolbar',
    badge: 'Üst Araç Çubuğu',
    title: '3B/2B Görünüm, Işık Modları & Teklif Al',
    desc: 'Üst çubuktan 3B / 2B Plan geçişi yap, Sabah–Akşam ışığını ve HD Işık modunu değiştir, tasarımını kaydet veya ustalardan Teklif Al.',
  },
  {
    id: 'right',
    badge: 'Sağ Ayar Paneli',
    title: 'Hazır Oda Boyutları, 213 RAL Rengi & Kaplamalar',
    desc: 'Oda sekmesinden tek tıkla Küçük–Büyük boyut seç veya cm değeri gir; Duvar, Zemin, Tavan ve Eşya sekmelerinden RAL boya ve kaplama uygula.',
  },
];

function getCameraPoseForRoom(cfg, mode = '3d') {
  const span = Math.max(cfg?.width || 6.8, cfg?.depth || 5.4);
  const maxDist = Math.max(18, span * 2.8);
  if (mode === '2d') {
    return {
      pos: [0, Math.max(9.6, span * 1.65), 0.01],
      target: [0, 0, 0],
      maxDist,
    };
  }
  const scale = Math.max(1.0, span / 5.6);
  return {
    pos: [6.05 * scale, 3.95 * (0.85 + 0.15 * scale), 6.45 * scale],
    target: [-0.15, 0.9, -0.2],
    maxDist,
  };
}

function syncWallHandles(group, cfg) {
  if (!group || !cfg) return;
  const hw = cfg.width / 2;
  const hd = cfg.depth / 2;
  const offset = 0.36;
  group.children.forEach((h) => {
    const dir = h.userData?.wallHandle;
    if (dir === 'east') h.position.set(hw + offset, 0.07, 0);
    else if (dir === 'west') h.position.set(-hw - offset, 0.07, 0);
    else if (dir === 'south') h.position.set(0, 0.07, hd + offset);
    else if (dir === 'north') h.position.set(0, 0.07, -hd - offset);
  });
}

const LAMP_TYPES = new Set(['chandelier', 'pendantTriple', 'floorLamp', 'tableLamp', 'wallSconce', 'spot_light', 'led_strip', 'fireplace']);
const OPENABLE_TYPES = new Set(['wardrobe', 'kitchenCabinet', 'bathVanity', 'curtain', 'dresser', 'shoeCabinet', 'fridge']);
const SEATING_TYPES = new Set([
  'sofa', 'lsofa', 'armchair', 'pouf', 'officeChair', 'diningChair', 'barStool',
  'single_armchair', 'sofa_2', 'sofa_4', 'u_sofa', 'corner_sofa', 'modular_sofa', 'chester_sofa',
  'rocking_chair', 'relax_chair', 'tv_recliner', 'bench', 'lounger',
  'kanepe', 'cekyat', 'sofa_bed', 'loveseat_2', 'sofa_3_classic', 'daily_bed', 'daybed', 'divan',
  'arm_chair_dining', 'armless_chair', 'study_chair', 'exec_chair',
  'bed', 'singleBed', 'bed_base', 'headboard', 'rug', 'curtain', 'floor_cushion',
]);

function makePresetItems(presetName) {
  const p = ROOM_PRESETS[presetName] || ROOM_PRESETS.Salon;
  return (p.items || []).map((it) => {
    const meta = MODEL_CATALOG.find(m => m.type === it.type) || MODEL_CATALOG[0];
    const clamped = clampItemToRoom(
      { type: it.type, x: it.x, z: it.z, rot: it.rot || 0, scale: 1 },
      meta,
      p
    );
    return {
      id: nextId(),
      type: it.type,
      name: meta.name,
      price: meta.price,
      x: clamped.x,
      z: clamped.z,
      rot: clamped.rot,
      scale: 1,
      color: it.color || meta.defaultColor,
      fabricType: 'linen',
      isOpen: false,
      isOn: true,
      lightLevel: 1,
    };
  });
}

export default function ProStudio3D({ initialRoom = 'Salon', onToast }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const controlsRef = useRef(null);
  const sunRef = useRef(null);
  const hemiRef = useRef(null);
  const fillRef = useRef(null);
  const windowLightRef = useRef(null);
  const composerRef = useRef(null);
  const bloomPassRef = useRef(null);
  const roomGroupRef = useRef(null);
  const wallHandlesGroupRef = useRef(null);
  const handleBaseMatRef = useRef(null);
  const itemsGroupRef = useRef(null);
  const ringRef = useRef(null);
  const meshMapRef = useRef(new Map());
  const dragStateRef = useRef(null);
  const wallDragRef = useRef(null);
  const activeUntilRef = useRef(0);
  const bumpRender = useCallback((ms = 1400) => {
    activeUntilRef.current = Math.max(activeUntilRef.current, performance.now() + ms);
  }, []);

  const startPreset = ROOM_PRESETS[initialRoom] ? initialRoom : 'Salon';
  const [roomName, setRoomName] = useState(startPreset);
  const [roomCfg, setRoomCfg] = useState(() => {
    const p = ROOM_PRESETS[startPreset];
    return {
      width: p.width,
      depth: p.depth,
      height: p.height,
      wallHex: p.wallHex,
      wallLabel: p.wallLabel,
      wallFinish: p.wallFinish,
      wallSheen: 'eggshell',
      floorFinish: p.floorFinish,
      floorHex: '',
      floorColorLabel: 'Doğal Doku',
      floorSheen: 'satin',
      ceilingType: p.ceilingType,
      ceilingHex: '#F7F5F0',
      ceilingLabel: 'RAL 9010 · Saf Beyaz',
      ceilingLight: 1.0,
    };
  });
  const [archState, setArchState] = useState({
    doorOpen: false,
    windowOpen: false,
    curtainClosed: false,
    curtainHex: '#EFEAE0',
  });
  const [items, setItems] = useState(() => makePresetItems(startPreset));
  const [history, setHistory] = useState([]);
  const [selectedId, setSelectedId] = useState(null); // item id or 'arch:door' | 'arch:window' | 'arch:curtain'
  const [selectedSurface, setSelectedSurface] = useState(null); // 'wall' | 'floor' | 'ceiling' | null
  const [rightTab, setRightTab] = useState('wall'); // 'room' | 'wall' | 'floor' | 'ceiling' | 'item'
  const surfacePulseRef = useRef({ surface: null, until: 0 });
  const [ralSearch, setRalSearch] = useState('');
  const [ralModalTarget, setRalModalTarget] = useState(null); // null | 'wall' | 'floor' | 'ceiling' | 'item' | 'curtain'
  const [prevWall, setPrevWall] = useState(() => {
    const p = ROOM_PRESETS[startPreset];
    return { hex: p.wallHex, label: p.wallLabel };
  });
  const [prevFloor, setPrevFloor] = useState(() => {
    const p = ROOM_PRESETS[startPreset];
    const ff = FLOOR_FINISHES.find((f) => f.id === p.floorFinish);
    return { hex: ff?.color || '#C8A272', label: `${ff?.label || 'Parke'} (Doğal)` };
  });
  const [compareTarget, setCompareTarget] = useState(null); // null | 'wall' | 'floor'
  const [viewMode, setViewMode] = useState('3d');
  const [lightMode, setLightMode] = useState('day');
  const [sceneReadyTick, setSceneReadyTick] = useState(0);
  const [openCats, setOpenCats] = useState({});
  const [subCatFilter, setSubCatFilter] = useState({});
  const [searchQ, setSearchQ] = useState('');
  const [showGrid, setShowGrid] = useState(false);
  const [highQuality, setHighQuality] = useState(() => (typeof window !== 'undefined' ? window.innerWidth > 960 : true));
  const [wallResizing, setWallResizing] = useState(null);
  const [guideStep, setGuideStep] = useState(() => {
    try {
      return localStorage.getItem(STUDIO_GUIDE_KEY) ? -1 : 0;
    } catch {
      return 0;
    }
  });
  const guideOpenRef = useRef(guideStep >= 0);
  guideOpenRef.current = guideStep >= 0;
  const guideStepRef = useRef(guideStep);
  guideStepRef.current = guideStep;
  const [handlePins, setHandlePins] = useState([]);
  const closeGuide = useCallback(() => {
    setGuideStep(-1);
    setHandlePins([]);
    try { localStorage.setItem(STUDIO_GUIDE_KEY, '1'); } catch {}
  }, []);
  const openGuide = useCallback(() => setGuideStep(0), []);
  useEffect(() => {
    if (guideStep === 3) setRightTab('room');
  }, [guideStep]);
  useEffect(() => {
    if (guideStep !== 0) {
      setHandlePins([]);
      return undefined;
    }
    const updatePins = () => {
      const cam = cameraRef.current;
      const el = mountRef.current;
      const cfg = roomCfgRef.current;
      if (!cam || !el || !cfg) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w < 10 || h < 10) return;
      cam.updateMatrixWorld();
      const defs = [
        { id: 'south', pos: [0, 0.14, cfg.depth / 2 + 0.36], label: '↕ Derinliği Daralt / Genişlet' },
        { id: 'east', pos: [cfg.width / 2 + 0.36, 0.14, 0], label: '↔ Genişliği Daralt / Genişlet' },
      ];
      const next = defs.map((d) => {
        const v = new THREE.Vector3(...d.pos).project(cam);
        const rawX = (v.x * 0.5 + 0.5) * w;
        const rawY = (-v.y * 0.5 + 0.5) * h;
        return {
          id: d.id,
          x: Math.max(95, Math.min(w - 95, Math.round(rawX))),
          y: Math.max(64, Math.min(h - 28, Math.round(rawY))),
          label: d.label,
        };
      });
      setHandlePins(next);
    };
    const t = setTimeout(updatePins, 180);
    const raf = requestAnimationFrame(updatePins);
    window.addEventListener('resize', updatePins);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePins);
    };
  }, [guideStep, roomCfg.width, roomCfg.depth, sceneReadyTick]);
  const [mobileOrbit, setMobileOrbit] = useState(false);
  const [savedDesigns, setSavedDesigns] = useState(() => readLocalDesigns(user));
  const [designsLoading, setDesignsLoading] = useState(false);
  const [designsModalOpen, setDesignsModalOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState(null); // null | 'light' | 'tools'
  const toolbarRef = useRef(null);
  const [designTitle, setDesignTitle] = useState('');
  const [savePromptOpen, setSavePromptOpen] = useState(false);
  const [savingDesign, setSavingDesign] = useState(false);

  const refreshSavedDesigns = useCallback(async () => {
    setDesignsLoading(true);
    try {
      const res = await listSavedDesigns(user);
      if (res?.data) setSavedDesigns(res.data);
    } catch {} finally {
      setDesignsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    setSavedDesigns(readLocalDesigns(user));
    refreshSavedDesigns();
  }, [user, refreshSavedDesigns]);

  useEffect(() => {
    if (!openMenu) return undefined;
    const onDocDown = (e) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    const onEsc = (e) => { if (e.key === 'Escape') setOpenMenu(null); };
    document.addEventListener('pointerdown', onDocDown);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('pointerdown', onDocDown);
      window.removeEventListener('keydown', onEsc);
    };
  }, [openMenu]);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const roomCfgRef = useRef(roomCfg);
  roomCfgRef.current = roomCfg;
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const lightModeRef = useRef(lightMode);
  lightModeRef.current = lightMode;
  const highQualityRef = useRef(highQuality);
  highQualityRef.current = highQuality;

  const isArchSelected = Boolean(selectedId && String(selectedId).startsWith('arch:'));
  const selectedItem = useMemo(() => (isArchSelected ? null : items.find(i => i.id === selectedId) || null), [items, selectedId, isArchSelected]);
  const selectedMeta = useMemo(() => selectedItem ? MODEL_CATALOG.find(m => m.type === selectedItem.type) : null, [selectedItem]);

  const groupedCatalog = useMemo(() => {
    const q = searchQ.trim().toLocaleLowerCase('tr-TR');
    return STUDIO_CATEGORIES.map((cat) => {
      const allInCat = MODEL_CATALOG.filter((m) => m.category === cat.id);
      const subcategories = Array.from(new Set(allInCat.map((m) => m.subcategory).filter(Boolean)));
      const activeSub = !q ? (subCatFilter[cat.id] || '') : '';
      const catItems = allInCat.filter((m) => {
        if (activeSub && m.subcategory !== activeSub) return false;
        if (q && !`${m.name} ${m.desc} ${m.subcategory || ''} ${cat.label}`.toLocaleLowerCase('tr-TR').includes(q)) return false;
        return true;
      });
      return { ...cat, items: catItems, totalCount: allInCat.length, subcategories, activeSub };
    }).filter((g) => (!q || g.items.length > 0));
  }, [searchQ, subCatFilter]);

  const filteredRals = useMemo(() => {
    const q = ralSearch.trim();
    if (!q) return RAL_SWATCHES;
    return searchRalColors(q, 'all').slice(0, 21).map((c) => ({ code: c.ral, name: c.name, hex: c.hex }));
  }, [ralSearch]);

  const areaM2 = +(roomCfg.width * roomCfg.depth).toFixed(1);
  const totalFurnitureCost = useMemo(() => items.reduce((s, it) => s + (Number(it.price) || 0), 0), [items]);
  const totalEstCost = Math.round(totalFurnitureCost + areaM2 * 1650);

  const pushHistory = useCallback((prevItems) => {
    setHistory(h => [...h.slice(-19), prevItems]);
  }, []);

  const selectTarget = useCallback((id) => {
    setSelectedId(id);
    setSelectedSurface(null);
    if (id) setRightTab('item');
  }, []);

  const applyWallColor = useCallback((hex, label) => {
    if (!hex) return;
    const norm = String(hex).toUpperCase();
    setRoomCfg((prev) => {
      if (String(prev.wallHex || '').toUpperCase() !== norm) {
        setPrevWall({ hex: prev.wallHex, label: prev.wallLabel });
      }
      return { ...prev, wallHex: norm, wallLabel: label };
    });
  }, []);

  const applyFloorColor = useCallback((hex, label) => {
    setRoomCfg((prev) => {
      const ff = FLOOR_FINISHES.find((f) => f.id === prev.floorFinish);
      const curHex = prev.floorHex || ff?.color || '#C8A272';
      const curLbl = prev.floorHex ? prev.floorColorLabel : `${ff?.label || 'Zemin'} (Doğal)`;
      const norm = hex ? String(hex).toUpperCase() : '';
      if (String(curHex).toUpperCase() !== (norm || String(ff?.color || '').toUpperCase())) {
        setPrevFloor({ hex: curHex, label: curLbl });
      }
      return { ...prev, floorHex: norm, floorColorLabel: label || 'Doğal Doku' };
    });
  }, []);

  const applyPreset = (name) => {
    const p = ROOM_PRESETS[name];
    if (!p) return;
    pushHistory(itemsRef.current);
    setRoomName(name);
    setCompareTarget(null);
    setPrevWall({ hex: p.wallHex, label: p.wallLabel });
    const ff = FLOOR_FINISHES.find((f) => f.id === p.floorFinish);
    setPrevFloor({ hex: ff?.color || '#C8A272', label: `${ff?.label || 'Zemin'} (Doğal)` });
    setRoomCfg({
      width: p.width,
      depth: p.depth,
      height: p.height,
      wallHex: p.wallHex,
      wallLabel: p.wallLabel,
      wallFinish: p.wallFinish,
      wallSheen: 'eggshell',
      floorFinish: p.floorFinish,
      floorHex: '',
      floorColorLabel: 'Doğal Doku',
      floorSheen: 'satin',
      ceilingType: p.ceilingType,
      ceilingHex: '#F7F5F0',
      ceilingLabel: 'RAL 9010 · Saf Beyaz',
      ceilingLight: 1.0,
    });
    setItems(makePresetItems(name));
    setSelectedId(null);
    const cam = cameraRef.current;
    const ctl = controlsRef.current;
    if (cam && ctl) {
      const pose = getCameraPoseForRoom(p, viewModeRef.current);
      cam.position.set(...pose.pos);
      ctl.target.set(...pose.target);
      ctl.maxDistance = pose.maxDist;
      ctl.update();
    }
  };

  const applyRoomSizePreset = (preset) => {
    setRoomCfg((c) => {
      const next = { ...c, width: preset.width, depth: preset.depth, height: preset.height };
      const cam = cameraRef.current;
      const ctl = controlsRef.current;
      if (cam && ctl) {
        const pose = getCameraPoseForRoom(next, viewModeRef.current);
        cam.position.set(...pose.pos);
        ctl.target.set(...pose.target);
        ctl.maxDistance = pose.maxDist;
        ctl.update();
      }
      return next;
    });
    bumpRender(1400);
  };

  const addModelAt = useCallback((type, x = 0, z = 0) => {
    const meta = MODEL_CATALOG.find(m => m.type === type);
    if (!meta) return;
    const cfg = roomCfgRef.current;
    const clamped = clampItemToRoom({ type: meta.type, x, z, rot: 0, scale: 1 }, meta, cfg);
    const newItem = {
      id: nextId(),
      type: meta.type,
      name: meta.name,
      price: meta.price,
      x: clamped.x,
      z: clamped.z,
      rot: clamped.rot,
      scale: 1,
      color: meta.defaultColor,
      fabricType: 'linen',
      isOpen: false,
      isOn: true,
      lightLevel: 1,
    };
    pushHistory(itemsRef.current);
    setItems(prev => [...prev, newItem]);
    selectTarget(newItem.id);
    onToast?.(`"${meta.name}" odaya eklendi. Sürükleyip taşıyabilirsin.`, false);
  }, [pushHistory, selectTarget, onToast]);

  const updateSelected = useCallback((patch) => {
    const id = selectedIdRef.current;
    if (!id || String(id).startsWith('arch:')) return;
    const cfg = roomCfgRef.current;
    setItems(prev => prev.map((it) => {
      if (it.id !== id) return it;
      const merged = { ...it, ...patch };
      if ('x' in patch || 'z' in patch || 'rot' in patch || 'scale' in patch) {
        const meta = MODEL_CATALOG.find((m) => m.type === merged.type);
        const clamped = clampItemToRoom(merged, meta, cfg);
        return { ...merged, x: clamped.x, z: clamped.z, rot: meta?.wallMount ? clamped.rot : merged.rot };
      }
      return merged;
    }));
  }, []);

  const duplicateSelected = useCallback(() => {
    const it = itemsRef.current.find(x => x.id === selectedIdRef.current);
    if (!it) return;
    pushHistory(itemsRef.current);
    const meta = MODEL_CATALOG.find((m) => m.type === it.type);
    const clamped = clampItemToRoom({ ...it, x: it.x + 0.45, z: it.z + 0.35 }, meta, roomCfgRef.current);
    const copy = { ...it, id: nextId(), x: clamped.x, z: clamped.z, rot: clamped.rot };
    setItems(prev => [...prev, copy]);
    selectTarget(copy.id);
  }, [pushHistory, selectTarget]);

  const deleteSelected = useCallback(() => {
    const id = selectedIdRef.current;
    if (!id || String(id).startsWith('arch:')) return;
    pushHistory(itemsRef.current);
    setItems(prev => prev.filter(x => x.id !== id));
    setSelectedId(null);
    setRightTab('room');
  }, [pushHistory]);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (!h.length) return h;
      const last = h[h.length - 1];
      setItems(last);
      setSelectedId(null);
      return h.slice(0, -1);
    });
  }, []);

  const resetCamera = useCallback((mode = viewMode) => {
    const cam = cameraRef.current;
    const ctl = controlsRef.current;
    if (!cam || !ctl) return;
    const pose = getCameraPoseForRoom(roomCfgRef.current, mode);
    cam.position.set(...pose.pos);
    ctl.target.set(...pose.target);
    ctl.maxDistance = pose.maxDist;
    ctl.enableRotate = mode !== '2d';
    ctl.update();
  }, [viewMode]);

  // Initialize Three.js WebGL Stage
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isMobileInit = typeof window !== 'undefined' && window.innerWidth <= 960;
    const renderer = new THREE.WebGLRenderer({ antialias: !isMobileInit, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileInit ? 1.35 : 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Khronos PBR Neutral Tone Mapping: doygun/fosforlu RAL pigmentlerini (ör. RAL 6038) AgX gibi beyaza soldurmaz
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = LIGHT_MODES.day.exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(LIGHT_MODES.day.bg);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environmentIntensity = LIGHT_MODES.day.envInt;
    sceneRef.current = scene;
    // İlk açılıştaki donmayı önlemek için mimari stüdyo PMREM çevre haritasını sahne çizildikten sonra üret
    const pmremTimer = setTimeout(() => {
      try {
        if (!sceneRef.current) return;
        const envScene = createArchitecturalEnvScene();
        const envRT = pmrem.fromScene(envScene, 0.04);
        scene.environment = envRT.texture;
        envScene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) obj.material.dispose();
        });
        bumpRender(900);
      } catch {}
    }, 120);

    const initPose = getCameraPoseForRoom(roomCfgRef.current, viewModeRef.current);
    const camera = new THREE.PerspectiveCamera(38, Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight), 0.1, 80);
    camera.position.set(...initPose.pos);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 2.4;
    controls.maxDistance = initPose.maxDist;
    controls.target.set(...initPose.target);
    controls.update();
    controls.addEventListener('change', () => bumpRender(900));
    controlsRef.current = controls;

    const hemi = new THREE.HemisphereLight(LIGHT_MODES.day.hemiSky, LIGHT_MODES.day.hemiGnd, LIGHT_MODES.day.hemiInt);
    scene.add(hemi);
    hemiRef.current = hemi;

    const sun = new THREE.DirectionalLight(LIGHT_MODES.day.sunCol, LIGHT_MODES.day.sunInt);
    sun.position.set(...LIGHT_MODES.day.sunPos);
    sun.castShadow = true;
    const smSize = isMobileInit ? 1024 : 2048;
    sun.shadow.mapSize.set(smSize, smSize);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 24;
    sun.shadow.camera.left = -6.2;
    sun.shadow.camera.right = 6.2;
    sun.shadow.camera.top = 6.2;
    sun.shadow.camera.bottom = -6.2;
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 3.5;
    scene.add(sun);
    sunRef.current = sun;

    const fill = new THREE.DirectionalLight(LIGHT_MODES.day.fillCol, LIGHT_MODES.day.fillInt);
    fill.position.set(5, 4, -3);
    scene.add(fill);
    fillRef.current = fill;

    // Pencereden içeri yayılan gerçekçi yumuşak alan ışığı (RectAreaLight)
    let windowLight = null;
    try {
      RectAreaLightUniformsLib.init();
      const initCfg = roomCfgRef.current;
      const winW = Math.min(2.0, initCfg.depth * 0.48);
      const winH = Math.min(1.85, initCfg.height * 0.68);
      windowLight = new THREE.RectAreaLight(LIGHT_MODES.day.winCol, LIGHT_MODES.day.winInt, winW, winH);
      windowLight.position.set(-initCfg.width / 2 + 0.14, initCfg.height * 0.54, 0);
      windowLight.lookAt(0, initCfg.height * 0.42, 0);
      scene.add(windowLight);
      windowLightRef.current = windowLight;
    } catch {}

    // Masaüstü uyarlanabilir HDR Post-Processing (RenderPass + hafif UnrealBloomPass + OutputPass)
    let composer = null;
    let bloomPass = null;
    let composerTarget = null;
    if (!isMobileInit && renderer.capabilities.isWebGL2) {
      try {
        const initW = Math.max(1, container.clientWidth);
        const initH = Math.max(1, container.clientHeight);
        composerTarget = new THREE.WebGLRenderTarget(initW, initH, {
          type: THREE.HalfFloatType,
          samples: 4,
        });
        composer = new EffectComposer(renderer, composerTarget);
        composer.setPixelRatio(renderer.getPixelRatio());
        composer.setSize(initW, initH);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(
          new THREE.Vector2(initW, initH),
          LIGHT_MODES.day.bloomStrength,
          0.18,
          LIGHT_MODES.day.bloomThreshold
        );
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());
        composerRef.current = composer;
        bloomPassRef.current = bloomPass;
      } catch {
        composerRef.current = null;
        bloomPassRef.current = null;
      }
    }

    const roomGroup = new THREE.Group();
    scene.add(roomGroup);
    roomGroupRef.current = roomGroup;

    // 4 kenarda sürüklenebilir mimari duvar genişletme/daraltma tutamaçları
    const wallHandlesGroup = new THREE.Group();
    wallHandlesGroup.name = 'wall-resize-handles';
    const handleBaseMat = new THREE.MeshStandardMaterial({
      color: '#6D28D9',
      roughness: 0.35,
      metalness: 0.15,
      emissive: '#3B0764',
      emissiveIntensity: 0.25,
    });
    handleBaseMatRef.current = handleBaseMat;
    const handleCapMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    const handleDefs = [
      { dir: 'east', axis: 'width', sign: 1, geo: new THREE.BoxGeometry(0.16, 0.08, 0.92), barGeo: new THREE.BoxGeometry(0.06, 0.09, 0.42) },
      { dir: 'west', axis: 'width', sign: -1, geo: new THREE.BoxGeometry(0.16, 0.08, 0.92), barGeo: new THREE.BoxGeometry(0.06, 0.09, 0.42) },
      { dir: 'south', axis: 'depth', sign: 1, geo: new THREE.BoxGeometry(0.92, 0.08, 0.16), barGeo: new THREE.BoxGeometry(0.42, 0.09, 0.06) },
      { dir: 'north', axis: 'depth', sign: -1, geo: new THREE.BoxGeometry(0.92, 0.08, 0.16), barGeo: new THREE.BoxGeometry(0.42, 0.09, 0.06) },
    ];
    handleDefs.forEach((def) => {
      const hg = new THREE.Group();
      hg.userData = { wallHandle: def.dir, axis: def.axis, sign: def.sign };
      const body = new THREE.Mesh(def.geo, handleBaseMat);
      body.userData = { wallHandle: def.dir, axis: def.axis, sign: def.sign };
      const bar = new THREE.Mesh(def.barGeo, handleCapMat);
      bar.position.y = 0.008;
      bar.userData = { wallHandle: def.dir, axis: def.axis, sign: def.sign };
      hg.add(body, bar);
      wallHandlesGroup.add(hg);
    });
    syncWallHandles(wallHandlesGroup, roomCfgRef.current);
    scene.add(wallHandlesGroup);
    wallHandlesGroupRef.current = wallHandlesGroup;

    const itemsGroup = new THREE.Group();
    scene.add(itemsGroup);
    itemsGroupRef.current = itemsGroup;
    meshMapRef.current.clear();
    setSceneReadyTick(t => t + 1);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 0.96, 64),
      new THREE.MeshBasicMaterial({ color: '#D5B081', transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.015;
    ring.visible = false;
    scene.add(ring);
    ringRef.current = ring;

    // Raycasting: Pick furniture OR interactive room elements (door, window, curtain)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    const getPointerNDC = (ev) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const pickTarget = (ev) => {
      getPointerNDC(ev);
      raycaster.setFromCamera(pointer, camera);
      const handleHits = raycaster.intersectObjects(wallHandlesGroup.children, true);
      if (handleHits.length > 0) {
        const ud = handleHits[0].object.userData;
        if (ud?.wallHandle) {
          return { kind: 'wallHandle', dir: ud.wallHandle, axis: ud.axis, sign: ud.sign };
        }
      }
      const targets = [...itemsGroup.children, ...roomGroup.children];
      const hits = raycaster.intersectObjects(targets, true);
      for (const h of hits) {
        // Gizli kesitli duvarlara tıklamayı yok say
        let vis = true;
        let p = h.object;
        while (p) {
          if (p.visible === false) { vis = false; break; }
          p = p.parent;
        }
        if (!vis) continue;
        let cur = h.object;
        while (cur) {
          if (cur.userData?.itemId) return { kind: 'item', id: cur.userData.itemId };
          if (cur.userData?.surfaceType) return { kind: 'surface', surface: cur.userData.surfaceType };
          cur = cur.parent;
        }
      }
      return null;
    };

    const hitFloor = (ev) => {
      getPointerNDC(ev);
      raycaster.setFromCamera(pointer, camera);
      const out = new THREE.Vector3();
      return raycaster.ray.intersectPlane(floorPlane, out) ? out : null;
    };

    const onPointerDown = (ev) => {
      if (ev.button !== 0) return;
      const hit = pickTarget(ev);
      if (hit?.kind === 'wallHandle') {
        const pt = hitFloor(ev);
        if (pt) {
          const cfg = roomCfgRef.current;
          const startVal = hit.axis === 'width' ? cfg.width : cfg.depth;
          controls.enabled = false;
          wallDragRef.current = {
            axis: hit.axis,
            sign: hit.sign,
            startVal,
            startPtX: pt.x,
            startPtZ: pt.z,
            lastVal: startVal,
          };
          setWallResizing({ width: cfg.width, depth: cfg.depth, axis: hit.axis });
          bumpRender(2000);
        }
        return;
      }
      if (hit?.kind === 'item') {
        selectTarget(hit.id);
        if (!String(hit.id).startsWith('arch:')) {
          const mesh = meshMapRef.current.get(hit.id);
          const pt = hitFloor(ev);
          if (mesh && pt) {
            controls.enabled = false;
            dragStateRef.current = {
              id: hit.id,
              startX: mesh.position.x,
              startZ: mesh.position.z,
              startPtX: pt.x,
              startPtZ: pt.z,
              targetX: mesh.position.x,
              targetZ: mesh.position.z,
              nx: +mesh.position.x.toFixed(2),
              nz: +mesh.position.z.toFixed(2),
              moved: false,
              snapshot: itemsRef.current,
            };
          }
        }
      } else if (hit?.kind === 'surface') {
        setSelectedId(null);
        setSelectedSurface(hit.surface);
        setRightTab(hit.surface);
        surfacePulseRef.current = { surface: hit.surface, until: performance.now() + 1400 };
      } else {
        setSelectedId(null);
        setSelectedSurface(null);
      }
    };

    const onPointerMove = (ev) => {
      const wd = wallDragRef.current;
      if (wd) {
        const pt = hitFloor(ev);
        if (!pt) return;
        const delta = (wd.axis === 'width' ? pt.x - wd.startPtX : pt.z - wd.startPtZ) * wd.sign * 2;
        const maxVal = wd.axis === 'width' ? 12.0 : 10.0;
        const snapped = Math.round((wd.startVal + delta) * 10) / 10;
        const nextVal = Math.max(2.0, Math.min(maxVal, +snapped.toFixed(1)));
        if (nextVal !== wd.lastVal) {
          wd.lastVal = nextVal;
          const cfg = roomCfgRef.current;
          const nextW = wd.axis === 'width' ? nextVal : cfg.width;
          const nextD = wd.axis === 'depth' ? nextVal : cfg.depth;
          setRoomCfg((c) => ({ ...c, [wd.axis]: nextVal }));
          setWallResizing({ width: nextW, depth: nextD, axis: wd.axis });
        }
        bumpRender(1500);
        return;
      }
      const dr = dragStateRef.current;
      if (!dr) {
        const hov = pickTarget(ev);
        if (hov?.kind === 'wallHandle') {
          renderer.domElement.style.cursor = hov.axis === 'width' ? 'ew-resize' : 'ns-resize';
        } else {
          renderer.domElement.style.cursor = '';
        }
        return;
      }
      const pt = hitFloor(ev);
      const mesh = meshMapRef.current.get(dr.id);
      if (!pt || !mesh) return;
      const cfg = roomCfgRef.current;
      const curItem = itemsRef.current.find((x) => x.id === dr.id);
      const meta = curItem ? MODEL_CATALOG.find((m) => m.type === curItem.type) : null;
      // Kontrollü, dengeli taşıma hızı + döndürülmüş gerçek mobilya ölçüsüne göre duvar çarpışma kilidi
      const dx = (pt.x - dr.startPtX) * 0.82;
      const dz = (pt.z - dr.startPtZ) * 0.82;
      const clamped = clampItemToRoom(
        {
          type: curItem?.type,
          x: dr.startX + dx,
          z: dr.startZ + dz,
          rot: curItem?.rot || 0,
          scale: curItem?.scale || 1,
        },
        meta,
        cfg
      );
      dr.targetX = clamped.x;
      dr.targetZ = clamped.z;
      dr.targetRot = clamped.rot;
      dr.moved = true;
      dr.nx = clamped.x;
      dr.nz = clamped.z;
      dr.nrot = clamped.rot;
      if (meta?.wallMount) {
        mesh.rotation.y = clamped.rot;
      }
    };

    const onPointerUp = () => {
      if (wallDragRef.current) {
        controls.enabled = true;
        wallDragRef.current = null;
        setWallResizing(null);
        renderer.domElement.style.cursor = '';
        return;
      }
      const dr = dragStateRef.current;
      if (!dr) return;
      controls.enabled = true;
      if (dr.moved) {
        const mesh = meshMapRef.current.get(dr.id);
        if (mesh) {
          mesh.position.x = dr.nx;
          mesh.position.z = dr.nz;
          if (Number.isFinite(dr.nrot)) mesh.rotation.y = dr.nrot;
        }
        pushHistory(dr.snapshot);
        setItems(prev => prev.map((it) => (
          it.id === dr.id
            ? { ...it, x: dr.nx, z: dr.nz, rot: Number.isFinite(dr.nrot) ? dr.nrot : it.rot }
            : it
        )));
      }
      dragStateRef.current = null;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      renderer.setSize(w, h, false);
      if (composerRef.current) {
        composerRef.current.setPixelRatio(renderer.getPixelRatio());
        composerRef.current.setSize(w, h);
      }
      if (bloomPassRef.current) {
        bloomPassRef.current.resolution.set(w, h);
      }
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastDraw = 0;
    bumpRender(2200);
    const animate = (ts = 0) => {
      rafId = requestAnimationFrame(animate);
      const isGuideSpotlight = guideOpenRef.current && guideStepRef.current === 0;
      const isBusy = Boolean(dragStateRef.current) || Boolean(surfacePulseRef.current.surface) || isGuideSpotlight || ts < activeUntilRef.current;
      // Boşta ~12 FPS, etkileşim/animasyonda tam 60 FPS (mobil pil ve kaydırma akıcılığı)
      if (!isBusy && ts - lastDraw < 85) return;
      lastDraw = ts;
      if (handleBaseMatRef.current) {
        if (isGuideSpotlight) {
          handleBaseMatRef.current.emissive.set('#A855F7');
          handleBaseMatRef.current.emissiveIntensity = 0.55 + Math.sin(ts * 0.006) * 0.35;
        } else if (handleBaseMatRef.current.emissiveIntensity !== 0.25) {
          handleBaseMatRef.current.emissive.set('#3B0764');
          handleBaseMatRef.current.emissiveIntensity = 0.25;
        }
      }
      stepStudioAnimations(itemsGroup);
      // Yumuşak ağırlıklı eşya sürükleme interpolasyonu
      const dr = dragStateRef.current;
      if (dr && dr.moved) {
        const mesh = meshMapRef.current.get(dr.id);
        if (mesh) {
          mesh.position.x += (dr.targetX - mesh.position.x) * 0.22;
          mesh.position.z += (dr.targetZ - mesh.position.z) * 0.22;
          if (ringRef.current) {
            ringRef.current.position.x = mesh.position.x;
            ringRef.current.position.z = mesh.position.z;
          }
        }
      }
      // Tıklanan duvar/zemin/tavan üzerinde kısa altın vurgu parıltısı
      const pulse = surfacePulseRef.current;
      if (pulse.surface && roomGroup.children[0]) {
        const now = performance.now();
        const rem = Math.max(0, (pulse.until - now) / 1400);
        const glow = rem > 0 ? Math.sin(rem * Math.PI) * 0.16 : 0;
        roomGroup.children[0].traverse((ch) => {
          if (ch.isMesh && ch.userData?.surfaceType === pulse.surface && ch.material && 'emissive' in ch.material && !ch.material.userData?.isLed) {
            if (glow > 0.002) {
              ch.material.emissive.set('#D5B081');
              ch.material.emissiveIntensity = glow;
            } else {
              ch.material.emissive.set('#000000');
              ch.material.emissiveIntensity = 0;
            }
          }
        });
        if (rem <= 0) pulse.surface = null;
      }
      updateRoomCutaway(roomGroup, camera, viewModeRef.current === '2d');
      controls.update();
      if (highQualityRef.current && composerRef.current && lightModeRef.current === 'night') {
        composerRef.current.render();
      } else {
        renderer.render(scene, camera);
      }
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(pmremTimer);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      if (windowLightRef.current) {
        windowLightRef.current.dispose?.();
        windowLightRef.current = null;
      }
      if (bloomPassRef.current) {
        bloomPassRef.current.dispose?.();
        bloomPassRef.current = null;
      }
      if (composerRef.current) {
        composerRef.current.dispose?.();
        composerRef.current = null;
      }
      if (composerTarget) composerTarget.dispose();
      handleDefs.forEach((def) => { def.geo.dispose(); def.barGeo.dispose(); });
      handleBaseMat.dispose();
      handleBaseMatRef.current = null;
      handleCapMat.dispose();
      wallHandlesGroupRef.current = null;
      pmrem.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, [pushHistory, selectTarget, bumpRender]);

  // Rebuild architectural room shell whenever roomCfg, archState, lightMode, showGrid or compareTarget changes
  useEffect(() => {
    const rg = roomGroupRef.current;
    if (!rg) return;
    while (rg.children.length) rg.remove(rg.children[0]);
    rg.add(buildArchitecturalRoom({
      ...roomCfg,
      prevWallHex: prevWall.hex,
      prevWallLabel: prevWall.label,
      prevFloorHex: prevFloor.hex,
      prevFloorLabel: prevFloor.label,
      compareTarget,
      archState,
      lightMode,
      showGrid,
    }));
    if (windowLightRef.current) {
      const wl = windowLightRef.current;
      wl.width = Math.min(2.0, roomCfg.depth * 0.48);
      wl.height = Math.min(1.85, roomCfg.height * 0.68);
      wl.position.set(-roomCfg.width / 2 + 0.14, roomCfg.height * 0.54, 0);
      wl.lookAt(0, roomCfg.height * 0.42, 0);
    }
    if (sunRef.current) {
      const halfExtent = Math.max(6.2, Math.max(roomCfg.width, roomCfg.depth) * 0.78 + 1.4);
      const sc = sunRef.current.shadow.camera;
      sc.left = -halfExtent;
      sc.right = halfExtent;
      sc.top = halfExtent;
      sc.bottom = -halfExtent;
      sc.far = Math.max(24, halfExtent * 3.8);
      sc.updateProjectionMatrix();
    }
    if (controlsRef.current) {
      controlsRef.current.maxDistance = Math.max(18, Math.max(roomCfg.width, roomCfg.depth) * 2.8);
    }
    syncWallHandles(wallHandlesGroupRef.current, roomCfg);
    if (cameraRef.current) updateRoomCutaway(rg, cameraRef.current, viewModeRef.current === '2d');
    bumpRender(1500);
  }, [roomCfg, prevWall.hex, prevWall.label, prevFloor.hex, prevFloor.label, compareTarget, archState, lightMode, showGrid, bumpRender]);

  // Keep furniture clamped inside walls & wall-mounted decor (tablo vb.) glued flush to walls on room resize
  useEffect(() => {
    setItems((prev) => {
      let changed = false;
      const next = prev.map((it) => {
        const meta = MODEL_CATALOG.find((m) => m.type === it.type);
        const clamped = clampItemToRoom(it, meta, roomCfg);
        if (
          Math.abs(clamped.x - it.x) > 0.002 ||
          Math.abs(clamped.z - it.z) > 0.002 ||
          (meta?.wallMount && Math.abs(clamped.rot - (it.rot || 0)) > 0.01)
        ) {
          changed = true;
          return { ...it, x: clamped.x, z: clamped.z, rot: meta?.wallMount ? clamped.rot : it.rot };
        }
        return it;
      });
      return changed ? next : prev;
    });
  }, [roomCfg.width, roomCfg.depth]);

  // Update realistic lighting mode (sun angle, shadow direction, sky, hemisphere & lamp glow)
  useEffect(() => {
    const m = LIGHT_MODES[lightMode] || LIGHT_MODES.day;
    const curtainFactor = lightMode === 'night' ? 1.0 : (archState.curtainClosed ? 0.58 : (archState.windowOpen ? 1.15 : 1.0));
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(m.bg);
      sceneRef.current.environmentIntensity = m.envInt * curtainFactor;
    }
    if (rendererRef.current) rendererRef.current.toneMappingExposure = m.exposure;
    if (sunRef.current) {
      sunRef.current.position.set(...m.sunPos);
      sunRef.current.intensity = m.sunInt * curtainFactor;
      sunRef.current.color.set(m.sunCol);
    }
    if (hemiRef.current) {
      hemiRef.current.color.set(m.hemiSky);
      hemiRef.current.groundColor.set(m.hemiGnd);
      hemiRef.current.intensity = m.hemiInt * (lightMode === 'night' ? 1.0 : (archState.curtainClosed ? 0.78 : 1.0));
    }
    if (fillRef.current) {
      fillRef.current.color.set(m.fillCol);
      fillRef.current.intensity = m.fillInt;
    }
    if (windowLightRef.current) {
      windowLightRef.current.color.set(m.winCol);
      windowLightRef.current.intensity = m.winInt * (lightMode === 'night' ? 1.0 : (archState.curtainClosed ? 0.45 : (archState.windowOpen ? 1.2 : 1.0)));
    }
    if (bloomPassRef.current) {
      bloomPassRef.current.strength = m.bloomStrength;
      bloomPassRef.current.threshold = m.bloomThreshold;
    }
    // Re-apply indoor lamp intensities when switching Day / Golden Hour / Night
    itemsRef.current.forEach((it) => {
      const obj = meshMapRef.current.get(it.id);
      if (obj) applyItemInteractiveState(obj, it, m.lampMult);
    });
    bumpRender(1500);
  }, [lightMode, archState.curtainClosed, archState.windowOpen, bumpRender]);

  // Sync HD Işık / Akıcı toggle with window RectAreaLight and pixel density
  useEffect(() => {
    if (windowLightRef.current) {
      windowLightRef.current.visible = highQuality;
    }
    if (rendererRef.current) {
      const pr = Math.min(window.devicePixelRatio || 1, highQuality ? 2 : 1.25);
      rendererRef.current.setPixelRatio(pr);
      if (composerRef.current) {
        composerRef.current.setPixelRatio(pr);
      }
    }
    bumpRender(1200);
  }, [highQuality, bumpRender]);

  // Switch 2D / 3D camera
  useEffect(() => {
    resetCamera(viewMode);
  }, [viewMode, resetCamera]);

  // Sync furniture items to Three.js scene
  useEffect(() => {
    const ig = itemsGroupRef.current;
    if (!ig) return;
    const map = meshMapRef.current;
    const activeIds = new Set(items.map(i => i.id));

    for (const [id, obj] of map.entries()) {
      if (!activeIds.has(id)) {
        obj.userData.disposed = true;
        ig.remove(obj);
        map.delete(id);
      }
    }

    items.forEach((it) => {
      let obj = map.get(it.id);
      const meta = MODEL_CATALOG.find(m => m.type === it.type);
      const needsRebuild = !obj
        || (it.type === 'curtain' && obj.userData.isOpen !== it.isOpen);

      if (needsRebuild) {
        if (obj) {
          obj.userData.disposed = true;
          ig.remove(obj);
        }
        obj = buildFurnitureMesh(it, roomCfg.height);
        obj.userData.itemId = it.id;
        obj.userData.color = it.color;
        obj.userData.fabricType = it.fabricType || 'velvet';
        obj.userData.surfaceFinish = it.surfaceFinish || 'satin';
        obj.userData.isOpen = it.isOpen;
        obj.traverse((ch) => { if (ch.isMesh && !ch.userData.isContactShadow) ch.userData.itemId = it.id; });
        ig.add(obj);
        map.set(it.id, obj);

        // Hem PC hem mobilde gerçekçi GLB modelleri kademeli yükle (ilk açılışı dondurmadan!)
        if (meta?.hasGlb) {
          const delayMs = 450 + (items.indexOf(it) % 6) * 320;
          setTimeout(() => {
            if (obj.userData.disposed) return;
            tryUpgradeWithRealGlb(obj, it.type, meta.size, () => {
              const latest = itemsRef.current.find((x) => x.id === it.id) || it;
              applyPbrColorAndSurface(
                obj,
                latest.color,
                latest.fabricType || 'velvet',
                latest.surfaceFinish || 'satin',
                meta.defaultColor || ''
              );
              bumpRender(1400);
            });
          }, delayMs);
        }
      }

      obj.position.set(it.x, 0, it.z);
      obj.rotation.y = it.rot || 0;
      obj.scale.setScalar(it.scale || 1);

      const curFab = it.fabricType || 'velvet';
      const curSurf = it.surfaceFinish || 'satin';
      if (obj.userData.color !== it.color || obj.userData.fabricType !== curFab || obj.userData.surfaceFinish !== curSurf) {
        obj.userData.color = it.color;
        obj.userData.fabricType = curFab;
        obj.userData.surfaceFinish = curSurf;
        applyPbrColorAndSurface(obj, it.color, curFab, curSurf, meta?.defaultColor || '');
      }
      const lampMult = (LIGHT_MODES[lightModeRef.current] || LIGHT_MODES.day).lampMult;
      applyItemInteractiveState(obj, it, lampMult);
    });
    bumpRender(1400);
  }, [items, roomCfg.height, sceneReadyTick, bumpRender]);

  // Selection ring on floor
  useEffect(() => {
    const ring = ringRef.current;
    if (!ring) return;
    if (!selectedId || String(selectedId).startsWith('arch:')) {
      ring.visible = false;
      return;
    }
    const obj = meshMapRef.current.get(selectedId);
    if (!obj) { ring.visible = false; return; }
    const box = new THREE.Box3().setFromObject(obj);
    const sz = box.getSize(new THREE.Vector3());
    const ctr = box.getCenter(new THREE.Vector3());
    ring.position.set(ctr.x, 0.016, ctr.z);
    ring.scale.setScalar(Math.max(0.45, Math.max(sz.x, sz.z) / 2 + 0.14));
    ring.visible = true;
  }, [selectedId, items]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      if (guideOpenRef.current) return;
      if (/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName)) return;
      if (e.key === 'Escape') setSelectedId(null);
      if (e.key === 'Delete' && selectedIdRef.current && !String(selectedIdRef.current).startsWith('arch:')) deleteSelected();
      if (e.key.toLowerCase() === 'r' && selectedIdRef.current && !String(selectedIdRef.current).startsWith('arch:')) {
        const cur = itemsRef.current.find(x => x.id === selectedIdRef.current);
        if (cur) updateSelected({ rot: cur.rot + (e.shiftKey ? -Math.PI / 12 : Math.PI / 12) });
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deleteSelected, updateSelected, undo]);

  const handleCanvasDrop = (ev) => {
    ev.preventDefault();
    const type = ev.dataTransfer.getData('text/plain');
    if (!type || !rendererRef.current || !cameraRef.current) return;
    const rect = rendererRef.current.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((ev.clientX - rect.left) / rect.width) * 2 - 1,
      -((ev.clientY - rect.top) / rect.height) * 2 + 1
    );
    const rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, cameraRef.current);
    const pt = new THREE.Vector3();
    const hit = rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), pt);
    addModelAt(type, hit ? pt.x : 0, hit ? pt.z : 0);
  };

  const downloadHdRender = () => {
    const r = rendererRef.current;
    const s = sceneRef.current;
    const c = cameraRef.current;
    if (!r || !s || !c) return;
    const wasRing = ringRef.current?.visible;
    const wasHandles = wallHandlesGroupRef.current?.visible;
    if (ringRef.current) ringRef.current.visible = false;
    if (wallHandlesGroupRef.current) wallHandlesGroupRef.current.visible = false;
    if (highQualityRef.current && composerRef.current && lightModeRef.current === 'night') {
      composerRef.current.render();
    } else {
      r.render(s, c);
    }
    const a = document.createElement('a');
    a.href = r.domElement.toDataURL('image/png');
    a.download = `lazim-3b-render-${roomName.toLowerCase()}-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (ringRef.current && wasRing) ringRef.current.visible = true;
    if (wallHandlesGroupRef.current && wasHandles !== false) wallHandlesGroupRef.current.visible = true;
    onToast?.('Temiz yüksek çözünürlüklü 3B render PNG olarak indirildi.', false);
  };

  const addAllRoomToCart = () => {
    if (!items.length) { onToast?.('Sahnede sepete eklenecek ürün bulunmuyor.', false); return; }
    items.forEach((it) => {
      const meta = MODEL_CATALOG.find(m => m.type === it.type);
      addToCart({
        id: `studio3d-${it.type}-${String(it.color || '').replace('#', '')}`,
        name: it.name,
        desc: meta?.desc || 'LAZIM 3B Stüdyo tasarım ürünü',
        price: it.price || 2500,
        seller: 'LAZIM Tasarım Mağazası',
        delivery: '3–5 İş Günü · Adrese Teslim',
        emoji: meta?.emoji || '🛋️',
      });
    });
    onToast?.(`${items.length} tasarım ürünü (≈ ${totalFurnitureCost.toLocaleString('tr-TR')} ₺) sepete eklendi!`, true);
  };

  const captureThumb = () => {
    const r = rendererRef.current;
    const s = sceneRef.current;
    const c = cameraRef.current;
    if (!r || !s || !c) return '';
    try {
      const wasRing = ringRef.current?.visible;
      const wasHandles = wallHandlesGroupRef.current?.visible;
      const compareMats = [];
      roomGroupRef.current?.traverse((ch) => {
        const u = ch.material?.userData?.trueRalUniforms;
        if (u && u.uCompareActive?.value > 0.5) {
          compareMats.push(u);
          u.uCompareActive.value = 0.0;
        }
      });
      if (ringRef.current) ringRef.current.visible = false;
      if (wallHandlesGroupRef.current) wallHandlesGroupRef.current.visible = false;
      if (highQualityRef.current && composerRef.current && lightModeRef.current === 'night') {
        composerRef.current.render();
      } else {
        r.render(s, c);
      }
      const dataUrl = r.domElement.toDataURL('image/jpeg', 0.65);
      compareMats.forEach((u) => { u.uCompareActive.value = 1.0; });
      if (ringRef.current && wasRing) ringRef.current.visible = true;
      if (wallHandlesGroupRef.current && wasHandles !== false) wallHandlesGroupRef.current.visible = true;
      return dataUrl;
    } catch { return ''; }
  };

  const handleSaveDesign = async () => {
    setSavingDesign(true);
    const title = designTitle.trim() || `${roomName} · ${new Date().toLocaleDateString('tr-TR')}`;
    const res = await saveStudioDesign({
      title,
      roomName,
      roomCfg,
      archState,
      items,
      thumbnail: captureThumb(),
    }, user);
    setSavingDesign(false);
    setSavePromptOpen(false);
    setDesignTitle('');
    setSavedDesigns(res.list || readLocalDesigns(user));
    if (res.error) {
      onToast?.(`Tasarım cihazına kaydedildi (bulut uyarısı: ${res.error})`, false);
    } else if (res.synced) {
      onToast?.(`"${title}" hesabına bulutla kaydedildi! Telefonundan da görebilirsin.`, false);
    } else {
      onToast?.(`"${title}" bu cihaza kaydedildi. Tüm cihazlardan erişmek için hesabına giriş yap.`, false);
    }
  };

  const handleLoadDesign = (d) => {
    if (!d) return;
    pushHistory(itemsRef.current);
    setRoomName(d.roomName || 'Salon');
    if (d.roomCfg) setRoomCfg(d.roomCfg);
    if (d.archState) setArchState(d.archState);
    if (Array.isArray(d.items)) setItems(d.items);
    setSelectedId(null);
    setDesignsModalOpen(false);
    bumpRender(1600);
    onToast?.(`"${d.title}" yüklendi ve düzenlemeye hazır.`, false);
  };

  const handleDeleteDesign = async (id) => {
    const res = await deleteStudioDesign(id, user);
    setSavedDesigns(res.list || []);
    onToast?.('Kayıtlı tasarım silindi.', false);
  };

  const sendToQuote = () => {
    const r = rendererRef.current;
    const s = sceneRef.current;
    const c = cameraRef.current;
    let previewImage = null;
    if (r && s && c) {
      const wasRing = ringRef.current?.visible;
      if (ringRef.current) ringRef.current.visible = false;
      r.render(s, c);
      try { previewImage = r.domElement.toDataURL('image/jpeg', 0.84); } catch {}
      if (ringRef.current && wasRing) ringRef.current.visible = true;
    }
    const sheet = {
      generatedAt: new Date().toISOString(),
      sourceTab: 'pro-studio-3d',
      serviceMode: 'cad',
      room: roomName,
      style: 'Modern',
      floor: FLOOR_FINISHES.find(f => f.id === roomCfg.floorFinish)?.label || 'Meşe Parke',
      previewImage,
      render3dImage: previewImage,
      netM2: areaM2,
      wallM2: +((roomCfg.width + roomCfg.depth) * 2 * roomCfg.height * 0.85).toFixed(1),
      dimensions: { w: Math.round(roomCfg.width * 100), d: Math.round(roomCfg.depth * 100), h: Math.round(roomCfg.height * 100) },
      ralPrimary: roomCfg.wallLabel,
      ralColors: [
        {
          role: 'Duvar Boyası',
          label: roomCfg.wallLabel,
          hex: roomCfg.wallHex,
          sheen: WALL_SHEENS.find((s) => s.id === (roomCfg.wallSheen || 'eggshell'))?.label || 'İpek Mat',
          lrv: computeHexLrv(roomCfg.wallHex),
        },
        ...(roomCfg.floorHex ? [{
          role: 'Zemin RAL / Epoksi',
          label: roomCfg.floorColorLabel,
          hex: roomCfg.floorHex,
          sheen: FLOOR_SHEENS.find((s) => s.id === (roomCfg.floorSheen || 'satin'))?.label || 'İpek Saten',
          lrv: computeHexLrv(roomCfg.floorHex),
        }] : []),
      ],
    };
    try { sessionStorage.setItem('lazim_pending_tech_sheet', JSON.stringify(sheet)); } catch {
      const { previewImage: _p, render3dImage: _r, ...light } = sheet;
      try { sessionStorage.setItem('lazim_pending_tech_sheet', JSON.stringify(light)); } catch {}
    }
    navigate('/ilanlar?new=1&from=studio');
  };

  return (
    <div className={`lz-pro3d-shell ${guideStep >= 0 ? 'is-guide-locked' : ''}`}>
      {/* SOL PANEL: 10 KATEGORİLİ + ALT KATEGORİLİ ÜRÜN KÜTÜPHANESİ */}
      <aside className={`lz-pro3d-left ${guideStep === 1 ? 'lz-pro3d-guide-focus' : ''}`}>
        <div className="lz-pro3d-pane-head">
          <strong>Ürün Kütüphanesi ({MODEL_CATALOG.length})</strong>
          <small>Kategori &amp; alt kategori seç, tıkla veya 3B odaya sürükle</small>
        </div>

        <div className="lz-pro3d-search">
          <Search size={14} color="#8A8378" />
          <input
            type="text"
            placeholder="Chester, zigon, vitrin, avize ara…"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
          />
          {searchQ && (
            <button
              type="button"
              onClick={() => setSearchQ('')}
              style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#8A8378', padding: 0, display: 'grid', placeItems: 'center' }}
              aria-label="Aramayı temizle"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="lz-pro3d-catalog">
          {groupedCatalog.map((cat) => {
            const isExpanded = Boolean(searchQ.trim()) || Boolean(openCats[cat.id]);
            return (
              <div key={cat.id} className="lz-pro3d-acc">
                <button
                  type="button"
                  className={`lz-pro3d-acc-head ${isExpanded ? 'open' : ''}`}
                  aria-expanded={isExpanded}
                  onClick={() => setOpenCats((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                    <span style={{ fontSize: 15, flex: 'none' }}>{cat.icon}</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cat.label}</span>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#7A7E8C', fontSize: 11, flex: 'none' }}>
                    <span className="lz-pro3d-acc-cnt">{searchQ.trim() ? cat.items.length : cat.totalCount}</span>
                    {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </span>
                </button>

                {isExpanded && (
                  <div className="lz-pro3d-acc-body">
                    {!searchQ.trim() && cat.subcategories.length > 1 && (
                      <div className="lz-pro3d-subchips">
                        <button
                          type="button"
                          className={!cat.activeSub ? 'on' : ''}
                          onClick={() => setSubCatFilter((p) => ({ ...p, [cat.id]: '' }))}
                        >
                          Tümü
                        </button>
                        {cat.subcategories.map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            className={cat.activeSub === sc ? 'on' : ''}
                            onClick={() => setSubCatFilter((p) => ({ ...p, [cat.id]: sc }))}
                          >
                            {sc}
                          </button>
                        ))}
                      </div>
                    )}
                    {cat.items.map((m) => (
                      <div
                        key={m.type}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('text/plain', m.type)}
                        onClick={() => addModelAt(m.type, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 1.1)}
                        className="lz-pro3d-cat-card"
                        title={`${m.desc} — Eklemek için tıkla veya sahneye sürükle`}
                      >
                        <span className="lz-pro3d-cat-ic" style={{ background: `${m.defaultColor}33`, border: `1px solid ${m.defaultColor}66` }}>
                          {m.emoji}
                        </span>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <strong>{m.name}</strong>
                          <small>{Math.round(m.size[0] * 100)}×{Math.round(m.size[2] * 100)} cm · {m.price.toLocaleString('tr-TR')} ₺</small>
                        </div>
                        <span className="lz-pro3d-add-ic"><Plus size={14} /></span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {groupedCatalog.length === 0 && (
            <div style={{ textAlign: 'center', padding: '18px 8px', fontSize: 12.5, color: '#7A7E8C' }}>
              "{searchQ}" için ürün bulunamadı.
            </div>
          )}
        </div>
      </aside>

      {/* ORTA PANEL: GENİŞ, AYDINLIK 3B / 2B ODA SAHNESİ */}
      <section className="lz-pro3d-center">
        <div ref={toolbarRef} className={`lz-pro3d-toolbar lz-pro3d-toolbar-clean ${guideStep === 2 ? 'lz-pro3d-guide-focus' : ''}`}>
          {/* 1. SOL GRUP: 3B/2B & TEK AÇILIR IŞIK SEÇİCİSİ */}
          <div className="lz-pro3d-tbar-left">
            <div className="lz-pro3d-tgroup">
              <button type="button" className={viewMode === '3d' ? 'on' : ''} onClick={() => setViewMode('3d')} title="360° 3B Görünüm">
                <Box size={14} /> 3B
              </button>
              <button type="button" className={viewMode === '2d' ? 'on' : ''} onClick={() => setViewMode('2d')} title="Üstten 2B Plan">
                <Grid size={14} /> 2B
              </button>
            </div>

            <div className="lz-pro3d-drop-wrap">
              <button
                type="button"
                className={`lz-pro3d-drop-btn ${openMenu === 'light' ? 'on' : ''}`}
                aria-expanded={openMenu === 'light'}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((m) => (m === 'light' ? null : 'light'))}
                title="Gün ışığı ve akşam aydınlatma modunu seç"
              >
                {lightMode === 'morning' && <Sunrise size={14} />}
                {lightMode === 'day' && <Sun size={14} />}
                {lightMode === 'sunset' && <Sunset size={14} />}
                {lightMode === 'night' && <Moon size={14} />}
                <span>{LIGHT_MODES[lightMode]?.label || 'Öğle'}</span>
                <ChevronDown size={13} />
              </button>
              {openMenu === 'light' && (
                <div className="lz-pro3d-drop-menu" role="menu" aria-label="Işık Modları">
                  {[
                    { id: 'morning', label: 'Sabah', sub: 'Yumuşak doğal gün ışığı', Icon: Sunrise },
                    { id: 'day', label: 'Öğle', sub: 'Net mimari stüdyo ışığı', Icon: Sun },
                    { id: 'sunset', label: 'Altın Saat', sub: 'Sıcak gün batımı tonu', Icon: Sunset },
                    { id: 'night', label: 'Akşam', sub: 'İç mekân lambaları & LED', Icon: Moon },
                  ].map(({ id, label, sub, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={lightMode === id}
                      className={`lz-pro3d-drop-item ${lightMode === id ? 'on' : ''}`}
                      onClick={() => { setLightMode(id); setOpenMenu(null); }}
                    >
                      <Icon size={15} />
                      <div>
                        <strong>{label}</strong>
                        <small>{sub}</small>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 2. ORTA GRUP: HIZLI İŞLEMLER & ARAÇLAR MENÜSÜ */}
          <div className="lz-pro3d-tbar-mid">
            <button type="button" className="lz-pro3d-icon-btn" onClick={undo} disabled={!history.length} title="Son işlemi geri al (Ctrl+Z)">
              <Undo2 size={14} /> <span>Geri Al</span>
            </button>
            <button type="button" className="lz-pro3d-icon-btn" onClick={() => resetCamera(viewMode)} title="Kamerayı başlangıç açısına döndür">
              <RefreshCw size={14} /> <span>Sıfırla</span>
            </button>

            <div className="lz-pro3d-drop-wrap">
              <button
                type="button"
                className={`lz-pro3d-drop-btn ${openMenu === 'tools' ? 'on' : ''}`}
                aria-expanded={openMenu === 'tools'}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((m) => (m === 'tools' ? null : 'tools'))}
                title="Izgara, HD Işık, Render ve Rehber"
              >
                <SlidersHorizontal size={14} />
                <span>Araçlar</span>
                <ChevronDown size={13} />
              </button>
              {openMenu === 'tools' && (
                <div className="lz-pro3d-drop-menu" role="menu" aria-label="Stüdyo Araçları">
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={showGrid}
                    className={`lz-pro3d-drop-item ${showGrid ? 'on' : ''}`}
                    onClick={() => { setShowGrid((v) => !v); setOpenMenu(null); }}
                  >
                    <Grid size={15} />
                    <div>
                      <strong>Ölçü Izgarası (50 cm)</strong>
                      <small>{showGrid ? 'Açık — gizlemek için tıkla' : 'Zemin hizalama kılavuzu'}</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={highQuality}
                    className={`lz-pro3d-drop-item ${highQuality ? 'on' : ''}`}
                    onClick={() => { setHighQuality((v) => !v); bumpRender(1200); setOpenMenu(null); }}
                  >
                    <Sparkles size={15} />
                    <div>
                      <strong>{highQuality ? 'HD Işık (Açık)' : 'Akıcı Mod'}</strong>
                      <small>Pencere yansıması &amp; yüksek keskinlik</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="lz-pro3d-drop-item"
                    onClick={() => { setOpenMenu(null); downloadHdRender(); }}
                  >
                    <Camera size={15} />
                    <div>
                      <strong>HD PNG Render İndir</strong>
                      <small>Temiz yüksek çözünürlüklü görüntü</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="lz-pro3d-drop-item"
                    aria-label="Stüdyo Rehberi"
                    onClick={() => { setOpenMenu(null); openGuide(); }}
                  >
                    <HelpCircle size={15} />
                    <div>
                      <strong>Kullanım Rehberi</strong>
                      <small>4 adımlı hızlı stüdyo tanıtımı</small>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 3. SAĞ GRUP: YALNIZCA 3 NET ANA AKSİYON */}
          <div className="lz-pro3d-tbar-right">
            <button type="button" className="lz-pro3d-pill" onClick={() => { setDesignTitle(`${roomName} Tasarımım`); setSavePromptOpen(true); }} title="Tasarımı hesabına kaydet">
              <Save size={13} /> Kaydet
            </button>
            <button
              type="button"
              className="lz-pro3d-pill"
              onClick={() => { setDesignsModalOpen(true); refreshSavedDesigns(); }}
              title="Kayıtlı tasarımlarımı buluttan aç"
            >
              <FolderOpen size={13} /> Tasarımlarım ({savedDesigns.length})
            </button>
            <button type="button" className="lz-pro3d-pill gold" onClick={sendToQuote} title="Bu tasarımla ustalardan teklif iste">
              <FileCheck2 size={13} /> Teklif Al
            </button>
          </div>
        </div>

        <div
          className={`lz-pro3d-viewport ${mobileOrbit ? 'orbit-unlocked' : 'orbit-scroll-safe'} ${guideStep === 0 ? 'lz-pro3d-guide-focus' : ''}`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleCanvasDrop}
        >
          <div ref={mountRef} style={{ position: 'absolute', inset: 0 }} />
          <button
            type="button"
            className={`lz-pro3d-mob-orbit-btn ${mobileOrbit ? 'on' : ''}`}
            onClick={() => setMobileOrbit(v => !v)}
          >
            <Move3d size={14} /> {mobileOrbit ? 'Kaydırmaya Dön' : '3B’yi Döndür'}
          </button>
          {wallResizing && (
            <div className="lz-pro3d-resize-badge" role="status">
              Genişlik: {Math.round(wallResizing.width * 100)} cm × Derinlik: {Math.round(wallResizing.depth * 100)} cm · {(wallResizing.width * wallResizing.depth).toFixed(1)} m²
            </div>
          )}
          {guideStep === 0 && handlePins.map((pin) => (
            <div
              key={pin.id}
              className="lz-pro3d-handle-pin"
              style={{ left: `${pin.x}px`, top: `${pin.y}px` }}
              aria-hidden="true"
            >
              <span className="lz-pro3d-handle-tag">{pin.label}</span>
              <span className="lz-pro3d-handle-arrow" />
              <span className="lz-pro3d-handle-ring" />
            </div>
          ))}
          {compareTarget && !wallResizing && guideStep < 0 && (
            <div className="lz-pro3d-compare-hud" role="status" aria-label="3B Önce ve Sonra RAL Kıyaslama">
              <span className="lz-pro3d-compare-side">
                <i style={{ background: compareTarget === 'wall' ? prevWall.hex : prevFloor.hex }} />
                <span>Sol (Önceki): <strong>{compareTarget === 'wall' ? prevWall.label : prevFloor.label}</strong></span>
              </span>
              <span className="lz-pro3d-compare-sep">|</span>
              <span className="lz-pro3d-compare-side">
                <i style={{ background: compareTarget === 'wall' ? roomCfg.wallHex : (roomCfg.floorHex || '#C8A272') }} />
                <span>Sağ (Seçilen): <strong>{compareTarget === 'wall' ? roomCfg.wallLabel : roomCfg.floorColorLabel}</strong></span>
              </span>
              <button type="button" onClick={() => setCompareTarget(null)} className="lz-pro3d-compare-close">
                Kapat
              </button>
            </div>
          )}
          {selectedSurface && !wallResizing && !compareTarget && (
            <div className="lz-pro3d-surface-badge" role="status">
              <span className="lz-pro3d-surface-dot" />
              {selectedSurface === 'wall' && 'Duvar seçildi — Sağdan RAL boya veya kaplama uygula'}
              {selectedSurface === 'floor' && 'Zemin seçildi — Sağdan parke, mermer veya seramik seç'}
              {selectedSurface === 'ceiling' && 'Tavan seçildi — Sağdan renk, tip ve ışık seviyesi ayarla'}
            </div>
          )}
        </div>

        <div className="lz-pro3d-statusbar">
          <span>
            <button
              type="button"
              className="lz-pro3d-dim-trigger"
              onClick={() => setRightTab('room')}
              title="Oda ölçülerini değiştir"
            >
              <strong>{roomName}</strong> · {Math.round(roomCfg.width * 100)}×{Math.round(roomCfg.depth * 100)}×{Math.round(roomCfg.height * 100)} cm ({areaM2} m²)
            </button>
            {' '}· Duvar tutamaçlarını sürükle veya ölçüyü değiştir
          </span>
          <span><strong>{items.length} Parça</strong> · ≈ {totalEstCost.toLocaleString('tr-TR')} ₺</span>
        </div>
      </section>

      {/* SAĞ PANEL: 5 SEKMELİ SADE AYAR PANELİ (ODA · DUVAR · ZEMİN · TAVAN · EŞYA) */}
      <aside className={`lz-pro3d-right ${guideStep === 3 ? 'lz-pro3d-guide-focus' : ''}`}>
        <div className="lz-pro3d-rtabs" role="tablist" aria-label="Stüdyo Ayar Sekmeleri">
          {INSPECTOR_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={rightTab === t.id}
              className={rightTab === t.id ? 'on' : ''}
              onClick={() => setRightTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* 1. ODA SEKMESİ */}
        {rightTab === 'room' && (
          <div className="lz-pro3d-inspector">
            <div className="lz-pro3d-sec">
              <label>Hazır Oda Şablonu</label>
              <div className="lz-pro3d-rooms">
                {Object.keys(ROOM_PRESETS).map((r) => (
                  <button key={r} type="button" className={roomName === r ? 'on' : ''} onClick={() => applyPreset(r)}>
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="lz-pro3d-sec">
              <label>Oda Ölçüleri ({areaM2} m²) — Hazır Boyut veya Kaydır</label>
              <div className="lz-pro3d-size-presets">
                {ROOM_SIZE_PRESETS.map((sp) => {
                  const active = Math.abs(roomCfg.width - sp.width) < 0.05 && Math.abs(roomCfg.depth - sp.depth) < 0.05;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      className={active ? 'on' : ''}
                      onClick={() => applyRoomSizePreset(sp)}
                    >
                      <strong>{sp.label}</strong>
                      <small>{sp.sub}</small>
                    </button>
                  );
                })}
              </div>
              <div className="lz-pro3d-dim">
                <div className="lz-pro3d-dim-head">
                  <span>Genişlik</span>
                  <div className="lz-pro3d-num">
                    <input
                      type="number"
                      aria-label="Oda genişliği (cm)"
                      min={200}
                      max={1200}
                      step={5}
                      value={Math.round(roomCfg.width * 100)}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v >= 200 && v <= 1200) setRoomCfg(c => ({ ...c, width: v / 100 }));
                      }}
                    />
                    <span>cm</span>
                  </div>
                </div>
                <input type="range" min={200} max={1000} step={10} value={Math.round(roomCfg.width * 100)} onChange={e => setRoomCfg(c => ({ ...c, width: Number(e.target.value) / 100 }))} />
              </div>
              <div className="lz-pro3d-dim">
                <div className="lz-pro3d-dim-head">
                  <span>Derinlik</span>
                  <div className="lz-pro3d-num">
                    <input
                      type="number"
                      aria-label="Oda derinliği (cm)"
                      min={200}
                      max={1000}
                      step={5}
                      value={Math.round(roomCfg.depth * 100)}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v >= 200 && v <= 1000) setRoomCfg(c => ({ ...c, depth: v / 100 }));
                      }}
                    />
                    <span>cm</span>
                  </div>
                </div>
                <input type="range" min={200} max={900} step={10} value={Math.round(roomCfg.depth * 100)} onChange={e => setRoomCfg(c => ({ ...c, depth: Number(e.target.value) / 100 }))} />
              </div>
              <div className="lz-pro3d-dim">
                <div className="lz-pro3d-dim-head">
                  <span>Tavan Yüksekliği</span>
                  <div className="lz-pro3d-num">
                    <input
                      type="number"
                      aria-label="Tavan yüksekliği (cm)"
                      min={220}
                      max={420}
                      step={5}
                      value={Math.round(roomCfg.height * 100)}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v >= 220 && v <= 420) setRoomCfg(c => ({ ...c, height: v / 100 }));
                      }}
                    />
                    <span>cm</span>
                  </div>
                </div>
                <input type="range" min={220} max={400} step={5} value={Math.round(roomCfg.height * 100)} onChange={e => setRoomCfg(c => ({ ...c, height: Number(e.target.value) / 100 }))} />
              </div>
            </div>

            <div className="lz-pro3d-sec">
              <label>Oda Yapı Elemanları (Etkileşimli)</label>
              <div className="lz-pro3d-chips">
                <button type="button" onClick={() => selectTarget('arch:door')}><DoorOpen size={12} style={{ verticalAlign: -2, marginRight: 4 }} />Kapı ({archState.doorOpen ? 'Açık' : 'Kapalı'})</button>
                <button type="button" onClick={() => selectTarget('arch:window')}>Pencere ({archState.windowOpen ? 'Açık' : 'Kapalı'})</button>
                <button type="button" onClick={() => selectTarget('arch:curtain')}><Blinds size={12} style={{ verticalAlign: -2, marginRight: 4 }} />Perde ({archState.curtainClosed ? 'Kapalı' : 'Açık'})</button>
              </div>
            </div>
          </div>
        )}

        {/* 2. DUVAR SEKMESİ (BOYA + RAL + ÖZEL RENK + KAPLAMA) */}
        {rightTab === 'wall' && (
          <div className="lz-pro3d-inspector">
            <div className="lz-pro3d-sec">
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Duvar Boyası (RAL)</span>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', color: '#8D673D', textTransform: 'none', letterSpacing: 0 }}>
                  <Palette size={12} /> Özel Renk
                  <input
                    type="color"
                    value={roomCfg.wallHex}
                    onChange={(e) => applyWallColor(e.target.value, `Özel (${e.target.value.toUpperCase()})`)}
                    style={{ width: 20, height: 20, border: 'none', padding: 0, background: 'none', cursor: 'pointer' }}
                  />
                </label>
              </label>

              <div className="lz-pro3d-search" style={{ marginBottom: 4 }}>
                <Search size={13} color="#8A8378" />
                <input
                  type="text"
                  placeholder="RAL kodu veya ad ara (ör. 9010, Adaçayı)…"
                  value={ralSearch}
                  onChange={e => setRalSearch(e.target.value)}
                />
              </div>

              <div className="lz-pro3d-swatches">
                {filteredRals.map((sw) => (
                  <button
                    key={sw.code}
                    type="button"
                    title={`${sw.code} · ${sw.name}`}
                    className={roomCfg.wallHex === sw.hex ? 'on' : ''}
                    style={{ background: sw.hex }}
                    onClick={() => applyWallColor(sw.hex, `${sw.code} · ${sw.name}`)}
                  />
                ))}
              </div>
              <div className="lz-pro3d-coord" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <i style={{ width: 16, height: 16, borderRadius: 5, background: roomCfg.wallHex, border: '1px solid rgba(0,0,0,.2)', display: 'inline-block', flex: 'none' }} />
                <strong style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{roomCfg.wallLabel}</strong>
              </div>

              {/* Gerçek RAL Kartela Referansı (Işıksız %100 Saf Boya) vs Önceki Renk & 3B Kıyaslama */}
              <div className="lz-ral-truth-card">
                <div className="lz-ral-truth-swatches" title="Sol: Önceki Renk · Sağ: %100 Saf RAL Kartela Referansı">
                  <div className="lz-ral-truth-pane" style={{ background: prevWall.hex }}>
                    <span>Önceki</span>
                  </div>
                  <div className="lz-ral-truth-pane" style={{ background: roomCfg.wallHex }}>
                    <span>Saf Kartela</span>
                  </div>
                </div>
                <div className="lz-ral-truth-meta">
                  <span className="lz-ral-lrv-pill">LRV %{computeHexLrv(roomCfg.wallHex)}</span>
                  {isLuminousRal(roomCfg.wallHex, roomCfg.wallLabel) && (
                    <span className="lz-ral-fluor-pill">Fosforlu Pigment</span>
                  )}
                  <button
                    type="button"
                    className={`lz-ral-split-btn ${compareTarget === 'wall' ? 'on' : ''}`}
                    onClick={() => setCompareTarget((t) => (t === 'wall' ? null : 'wall'))}
                    title="3B duvarı ortadan ikiye bölerek önceki renk ile yeni RAL rengini aynı ışıkta kıyasla"
                  >
                    <Columns2 size={12} /> {compareTarget === 'wall' ? 'Kıyaslama Açık' : 'Önce / Sonra Kıyasla'}
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="lz-pro3d-ral-open-btn"
                onClick={() => setRalModalTarget('wall')}
              >
                <Palette size={14} /> RAL Kartelası ({RAL_CLASSIC_213.length})
              </button>
            </div>

            <div className="lz-pro3d-sec">
              <label>Boya Parlaklığı (Yüzey Yansıması)</label>
              <div className="lz-pro3d-chips">
                {WALL_SHEENS.map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    className={(roomCfg.wallSheen || 'eggshell') === ws.id ? 'on' : ''}
                    onClick={() => setRoomCfg((c) => ({ ...c, wallSheen: ws.id }))}
                  >
                    {ws.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="lz-pro3d-sec">
              <label>Duvar Kaplaması</label>
              <div className="lz-pro3d-chips">
                {WALL_FINISHES.map((wf) => (
                  <button key={wf.id} type="button" className={roomCfg.wallFinish === wf.id ? 'on' : ''} onClick={() => setRoomCfg(c => ({ ...c, wallFinish: wf.id }))}>
                    {wf.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 3. ZEMİN SEKMESİ (12 KAPLAMA + RAL TONLAMA) */}
        {rightTab === 'floor' && (
          <div className="lz-pro3d-inspector">
            <div className="lz-pro3d-sec">
              <label>Zemin Kaplaması ({FLOOR_FINISHES.length} Çeşit)</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {FLOOR_FINISHES.map((ff) => (
                  <button
                    key={ff.id}
                    type="button"
                    className={`lz-pro3d-floor-btn ${roomCfg.floorFinish === ff.id ? 'on' : ''}`}
                    onClick={() => setRoomCfg(c => ({ ...c, floorFinish: ff.id, floorHex: '', floorColorLabel: 'Doğal Doku' }))}
                  >
                    <i style={{ width: 22, height: 22, borderRadius: 7, background: ff.color, border: '1px solid rgba(0,0,0,.18)', display: 'inline-block', flex: 'none' }} />
                    <span>{ff.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="lz-pro3d-sec">
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Zemin Renk Tonu / RAL Epoksi</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {roomCfg.floorHex && (
                    <button
                      type="button"
                      onClick={() => { applyFloorColor('', 'Doğal Doku'); if (compareTarget === 'floor') setCompareTarget(null); }}
                      style={{ border: 'none', background: 'none', color: '#6D28D9', fontSize: 11, fontWeight: 700, cursor: 'pointer', textTransform: 'none' }}
                    >
                      Doğala Dön
                    </button>
                  )}
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer', color: '#4C1D95', textTransform: 'none', letterSpacing: 0 }}>
                    <Palette size={12} /> Özel
                    <input
                      type="color"
                      value={roomCfg.floorHex || '#C8A272'}
                      onChange={(e) => applyFloorColor(e.target.value, `Özel (${e.target.value.toUpperCase()})`)}
                      style={{ width: 18, height: 18, border: 'none', padding: 0, background: 'none', cursor: 'pointer' }}
                    />
                  </label>
                </span>
              </label>
              <div className="lz-pro3d-coord" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <i style={{ width: 16, height: 16, borderRadius: 5, background: roomCfg.floorHex || (FLOOR_FINISHES.find(f => f.id === roomCfg.floorFinish)?.color || '#C69E6B'), border: '1px solid rgba(0,0,0,.2)', display: 'inline-block', flex: 'none' }} />
                <strong style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{roomCfg.floorColorLabel || 'Doğal Doku'}</strong>
              </div>

              <div className="lz-ral-truth-card">
                <div className="lz-ral-truth-swatches" title="Sol: Önceki Zemin · Sağ: Seçilen Saf Zemin / RAL Referansı">
                  <div className="lz-ral-truth-pane" style={{ background: prevFloor.hex }}>
                    <span>Önceki</span>
                  </div>
                  <div
                    className="lz-ral-truth-pane"
                    style={{ background: roomCfg.floorHex || (FLOOR_FINISHES.find(f => f.id === roomCfg.floorFinish)?.color || '#C8A272') }}
                  >
                    <span>{roomCfg.floorHex ? 'Saf Kartela' : 'Doğal Ton'}</span>
                  </div>
                </div>
                <div className="lz-ral-truth-meta">
                  <span className="lz-ral-lrv-pill">
                    LRV %{computeHexLrv(roomCfg.floorHex || (FLOOR_FINISHES.find(f => f.id === roomCfg.floorFinish)?.color || '#C8A272'))}
                  </span>
                  {roomCfg.floorHex && isLuminousRal(roomCfg.floorHex, roomCfg.floorColorLabel) && (
                    <span className="lz-ral-fluor-pill">Fosforlu Pigment</span>
                  )}
                  <button
                    type="button"
                    className={`lz-ral-split-btn ${compareTarget === 'floor' ? 'on' : ''}`}
                    onClick={() => setCompareTarget((t) => (t === 'floor' ? null : 'floor'))}
                    title="3B zemini ortadan ikiye bölerek önceki zemin ile yeni RAL rengini kıyasla"
                  >
                    <Columns2 size={12} /> {compareTarget === 'floor' ? 'Kıyaslama Açık' : 'Önce / Sonra Kıyasla'}
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="lz-pro3d-ral-open-btn"
                onClick={() => setRalModalTarget('floor')}
              >
                <Palette size={14} /> RAL Kartelası ({RAL_CLASSIC_213.length})
              </button>
            </div>

            <div className="lz-pro3d-sec">
              <label>Zemin Yüzey Parlaklığı</label>
              <div className="lz-pro3d-chips">
                {FLOOR_SHEENS.map((fs) => (
                  <button
                    key={fs.id}
                    type="button"
                    className={(roomCfg.floorSheen || 'satin') === fs.id ? 'on' : ''}
                    onClick={() => setRoomCfg((c) => ({ ...c, floorSheen: fs.id }))}
                  >
                    {fs.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4. TAVAN SEKMESİ (7 MODEL + 213 RAL + IŞIK) */}
        {rightTab === 'ceiling' && (
          <div className="lz-pro3d-inspector">
            <div className="lz-pro3d-sec">
              <label>Tavan Modeli ({CEILING_TYPES.length} Çeşit)</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {CEILING_TYPES.map((ct) => (
                  <button
                    key={ct.id}
                    type="button"
                    className={`lz-pro3d-floor-btn ${roomCfg.ceilingType === ct.id ? 'on' : ''}`}
                    onClick={() => setRoomCfg(c => ({ ...c, ceilingType: ct.id }))}
                  >
                    <span>{ct.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="lz-pro3d-sec">
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Tavan Boyası (RAL)</span>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', color: '#8D673D', textTransform: 'none', letterSpacing: 0 }}>
                  <Palette size={12} /> Özel Renk
                  <input
                    type="color"
                    value={roomCfg.ceilingHex || '#F7F5F0'}
                    onChange={(e) => setRoomCfg(c => ({ ...c, ceilingHex: e.target.value, ceilingLabel: `Özel (${e.target.value.toUpperCase()})` }))}
                    style={{ width: 20, height: 20, border: 'none', padding: 0, background: 'none', cursor: 'pointer' }}
                  />
                </label>
              </label>
              <div className="lz-pro3d-swatches" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
                {CEILING_COLORS.map((cc) => (
                  <button
                    key={cc.hex}
                    type="button"
                    title={cc.name}
                    className={roomCfg.ceilingHex === cc.hex ? 'on' : ''}
                    style={{ background: cc.hex }}
                    onClick={() => setRoomCfg(c => ({ ...c, ceilingHex: cc.hex, ceilingLabel: cc.name }))}
                  />
                ))}
              </div>
              <div className="lz-pro3d-coord" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <i style={{ width: 16, height: 16, borderRadius: 5, background: roomCfg.ceilingHex || '#F7F5F0', border: '1px solid rgba(0,0,0,.2)', display: 'inline-block', flex: 'none' }} />
                <strong style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{roomCfg.ceilingLabel || 'Saf Beyaz'}</strong>
              </div>
              <button
                type="button"
                className="lz-pro3d-ral-open-btn"
                onClick={() => setRalModalTarget('ceiling')}
              >
                <Palette size={14} /> RAL Kartelası ({RAL_CLASSIC_213.length})
              </button>
            </div>

            <div className="lz-pro3d-sec">
              <label>Tavan LED / Spot Işık Seviyesi (%{Math.round((roomCfg.ceilingLight ?? 1) * 100)})</label>
              <input
                type="range"
                min={0}
                max={150}
                value={Math.round((roomCfg.ceilingLight ?? 1) * 100)}
                onChange={e => setRoomCfg(c => ({ ...c, ceilingLight: Number(e.target.value) / 100 }))}
              />
            </div>
          </div>
        )}

        {/* 5. EŞYA & YAPI ELEMANI ETKİLEŞİM SEKMESİ */}
        {rightTab === 'item' && (
          <div className="lz-pro3d-inspector">
            {!selectedId && (
              <div style={{ padding: '24px 12px', textAlign: 'center', color: '#6B6F7E', fontSize: 13, lineHeight: 1.55 }}>
                3B odadaki herhangi bir <strong>mobilya, lamba, TV, dolap, kapı, pencere veya perdeye</strong> tıklayarak buradan gerçek zamanlı kontrol edebilirsin.
              </div>
            )}

            {/* KAPI KONTROLÜ */}
            {selectedId === 'arch:door' && (
              <>
                <div className="lz-pro3d-pane-head" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div><strong>Oda Kapısı</strong><small>Menteşeli Ahşap İç Kapı</small></div>
                  <button type="button" className="btn btn-sm" onClick={() => setSelectedId(null)}><X size={14} /></button>
                </div>
                <button
                  type="button"
                  className="lz-btn-gold"
                  style={{ width: '100%', borderRadius: 11, padding: '11px 14px', fontSize: 13.5 }}
                  onClick={() => setArchState(s => ({ ...s, doorOpen: !s.doorOpen }))}
                >
                  <DoorOpen size={16} /> {archState.doorOpen ? 'Kapıyı Kapat' : 'Kapıyı Aç'}
                </button>
              </>
            )}

            {/* PENCERE KONTROLÜ */}
            {selectedId === 'arch:window' && (
              <>
                <div className="lz-pro3d-pane-head" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div><strong>Salon Penceresi</strong><small>Açılır Cam Kanat</small></div>
                  <button type="button" className="btn btn-sm" onClick={() => setSelectedId(null)}><X size={14} /></button>
                </div>
                <button
                  type="button"
                  className="lz-btn-gold"
                  style={{ width: '100%', borderRadius: 11, padding: '11px 14px', fontSize: 13.5 }}
                  onClick={() => setArchState(s => ({ ...s, windowOpen: !s.windowOpen }))}
                >
                  {archState.windowOpen ? 'Pencereyi Kapat' : 'Pencereyi Aç'}
                </button>
              </>
            )}

            {/* PERDE KONTROLÜ */}
            {selectedId === 'arch:curtain' && (
              <>
                <div className="lz-pro3d-pane-head" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div><strong>Pencere Perdesi</strong><small>Keten Fon &amp; Tül</small></div>
                  <button type="button" className="btn btn-sm" onClick={() => setSelectedId(null)}><X size={14} /></button>
                </div>
                <button
                  type="button"
                  className="lz-btn-gold"
                  style={{ width: '100%', borderRadius: 11, padding: '11px 14px', fontSize: 13.5 }}
                  onClick={() => setArchState(s => ({ ...s, curtainClosed: !s.curtainClosed }))}
                >
                  <Blinds size={16} /> {archState.curtainClosed ? 'Perdeyi Aç' : 'Perdeyi Kapat'}
                </button>
                <div className="lz-pro3d-sec">
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>Perde Rengi (RAL)</span>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', color: '#8D673D', textTransform: 'none', letterSpacing: 0 }}>
                      <Palette size={12} /> Özel
                      <input
                        type="color"
                        value={archState.curtainHex || '#EFEAE0'}
                        onChange={(e) => setArchState(s => ({ ...s, curtainHex: e.target.value }))}
                        style={{ width: 20, height: 20, border: 'none', padding: 0, background: 'none', cursor: 'pointer' }}
                      />
                    </label>
                  </label>
                  <div className="lz-pro3d-swatches">
                    {RAL_SWATCHES.slice(0, 14).map((sw) => (
                      <button
                        key={sw.code}
                        type="button"
                        title={`${sw.code} · ${sw.name}`}
                        className={archState.curtainHex === sw.hex ? 'on' : ''}
                        style={{ background: sw.hex }}
                        onClick={() => setArchState(s => ({ ...s, curtainHex: sw.hex }))}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    className="lz-pro3d-ral-open-btn"
                    onClick={() => setRalModalTarget('curtain')}
                  >
                    <Palette size={14} /> RAL Kartelası ({RAL_CLASSIC_213.length})
                  </button>
                </div>
              </>
            )}

            {/* MOBİLYA / LAMBA / TV / DOLAP KONTROLLERİ */}
            {selectedItem && (
              <>
                <div className="lz-pro3d-pane-head" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <strong>{selectedItem.name}</strong>
                    <small>{Number(selectedItem.price || 0).toLocaleString('tr-TR')} ₺</small>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={() => setSelectedId(null)} aria-label="Seçimi kapat">
                    <X size={14} />
                  </button>
                </div>

                {/* LAMBA ETKİLEŞİMİ: AÇ/KAPAT + IŞIK SEVİYESİ */}
                {LAMP_TYPES.has(selectedItem.type) && (
                  <div className="lz-pro3d-sec">
                    <label>Aydınlatma Kontrolü</label>
                    <button
                      type="button"
                      className="lz-btn-gold"
                      style={{ width: '100%', borderRadius: 10, padding: '9px 12px', fontSize: 13 }}
                      onClick={() => updateSelected({ isOn: selectedItem.isOn === false ? true : false })}
                    >
                      <Lightbulb size={15} /> {selectedItem.isOn === false ? 'Işığı Aç' : 'Işığı Kapat'}
                    </button>
                    {selectedItem.isOn !== false && (
                      <div style={{ marginTop: 6 }}>
                        <small style={{ fontSize: 11.5, color: '#525665' }}>Işık Seviyesi: <strong>%{Math.round((selectedItem.lightLevel ?? 1) * 100)}</strong></small>
                        <input
                          type="range"
                          min={20}
                          max={160}
                          value={Math.round((selectedItem.lightLevel ?? 1) * 100)}
                          onChange={e => updateSelected({ lightLevel: Number(e.target.value) / 100 })}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* TV ETKİLEŞİMİ: TV AÇ/KAPAT + ÇEKMECE */}
                {selectedItem.type === 'tvUnit' && (
                  <div className="lz-pro3d-sec">
                    <label>TV &amp; Ünite Kontrolü</label>
                    <button
                      type="button"
                      className="lz-btn-gold"
                      style={{ width: '100%', borderRadius: 10, padding: '9px 12px', fontSize: 13 }}
                      onClick={() => updateSelected({ isOn: selectedItem.isOn === false ? true : false })}
                    >
                      <Tv size={15} /> {selectedItem.isOn === false ? 'Televizyonu Aç' : 'Televizyonu Kapat'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ width: '100%', marginTop: 6 }}
                      onClick={() => updateSelected({ isOpen: !selectedItem.isOpen })}
                    >
                      {selectedItem.isOpen ? 'Çekmeceyi Kapat' : 'Çekmeceyi Aç'}
                    </button>
                  </div>
                )}

                {/* DOLAP / ÇEKMECE / PERDE AÇ-KAPAT */}
                {OPENABLE_TYPES.has(selectedItem.type) && (
                  <div className="lz-pro3d-sec">
                    <label>{selectedItem.type === 'curtain' ? 'Perde Kontrolü' : 'Kapak & Çekmece'}</label>
                    <button
                      type="button"
                      className="lz-btn-gold"
                      style={{ width: '100%', borderRadius: 10, padding: '9px 12px', fontSize: 13 }}
                      onClick={() => updateSelected({ isOpen: !selectedItem.isOpen })}
                    >
                      <DoorOpen size={15} />{' '}
                      {selectedItem.type === 'curtain'
                        ? (selectedItem.isOpen ? 'Perdeyi Kapat' : 'Perdeyi Aç')
                        : selectedItem.type === 'wardrobe'
                          ? (selectedItem.isOpen ? 'Kapakları Kapat' : 'Kapakları Aç')
                          : (selectedItem.isOpen ? 'Çekmeceyi Kapat' : 'Çekmeceyi Aç')}
                    </button>
                    {selectedItem.type === 'bathVanity' && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ width: '100%', marginTop: 6 }}
                        onClick={() => updateSelected({ isOn: selectedItem.isOn === false ? true : false })}
                      >
                        <Power size={13} /> {selectedItem.isOn === false ? 'Ayna Işığını Aç' : 'Ayna Işığını Kapat'}
                      </button>
                    )}
                  </div>
                )}

                {/* KUMAŞ DOKUSU (TÜM DÖŞEMELİ MOBİLYALAR) */}
                {(SEATING_TYPES.has(selectedItem.type) || selectedMeta?.materialGroup === 'fabric') && (
                  <div className="lz-pro3d-sec">
                    <label>Kumaş Dokusu (PBR)</label>
                    <div className="lz-pro3d-chips">
                      {FABRIC_TYPES.map((ft) => (
                        <button
                          key={ft.id}
                          type="button"
                          className={(selectedItem.fabricType || 'velvet') === ft.id ? 'on' : ''}
                          onClick={() => updateSelected({ fabricType: ft.id })}
                        >
                          {ft.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* YÜZEY KAPLAMASI (AHŞAP / MERMER / METAL) */}
                {selectedMeta?.materialGroup && selectedMeta.materialGroup !== 'fabric' && selectedMeta.materialGroup !== 'glass' && (
                  <div className="lz-pro3d-sec">
                    <label>Yüzey Parlaklığı (PBR)</label>
                    <div className="lz-pro3d-chips">
                      {SURFACE_FINISHES.map((sf) => (
                        <button
                          key={sf.id}
                          type="button"
                          className={(selectedItem.surfaceFinish || 'satin') === sf.id ? 'on' : ''}
                          onClick={() => updateSelected({ surfaceFinish: sf.id })}
                        >
                          {sf.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* DÖNDÜRME & ÖLÇEK */}
                <div className="lz-pro3d-sec">
                  <label>Döndürme ({Math.round(((selectedItem.rot * 180) / Math.PI) % 360)}°)</label>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={Math.round((selectedItem.rot * 180) / Math.PI)}
                    onChange={(e) => updateSelected({ rot: (Number(e.target.value) * Math.PI) / 180 })}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={() => updateSelected({ rot: selectedItem.rot - Math.PI / 4 })}>-45°</button>
                    <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={() => updateSelected({ rot: selectedItem.rot + Math.PI / 4 })}>+45°</button>
                    <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={() => updateSelected({ rot: selectedItem.rot + Math.PI / 2 })}><RotateCw size={12} /> 90°</button>
                  </div>
                </div>

                <div className="lz-pro3d-sec">
                  <label>Boyut (%{Math.round((selectedItem.scale || 1) * 100)})</label>
                  <input
                    type="range"
                    min={70}
                    max={140}
                    value={Math.round((selectedItem.scale || 1) * 100)}
                    onChange={(e) => updateSelected({ scale: Number(e.target.value) / 100 })}
                  />
                </div>

                <div className="lz-pro3d-sec">
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>Eşya Rengi (RAL)</span>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer', color: '#8D673D', textTransform: 'none', letterSpacing: 0 }}>
                      <Palette size={12} /> Özel Renk
                      <input
                        type="color"
                        value={selectedItem.color || '#D6CFC4'}
                        onChange={(e) => updateSelected({ color: e.target.value })}
                        style={{ width: 20, height: 20, border: 'none', padding: 0, background: 'none', cursor: 'pointer' }}
                      />
                    </label>
                  </label>
                  <div className="lz-pro3d-swatches">
                    {RAL_SWATCHES.slice(0, 14).map((sw) => (
                      <button
                        key={sw.code}
                        type="button"
                        title={`${sw.code} · ${sw.name}`}
                        className={selectedItem.color === sw.hex ? 'on' : ''}
                        style={{ background: sw.hex }}
                        onClick={() => updateSelected({ color: sw.hex })}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    className="lz-pro3d-ral-open-btn"
                    onClick={() => setRalModalTarget('item')}
                  >
                    <Palette size={14} /> RAL Kartelası ({RAL_CLASSIC_213.length})
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 'auto' }}>
                  <button
                    type="button"
                    className="lz-btn-gold"
                    style={{ width: '100%', borderRadius: 10, padding: '9px 12px', fontSize: 12.5 }}
                    onClick={() => {
                      addToCart({
                        id: `studio3d-${selectedItem.type}`,
                        name: selectedItem.name,
                        desc: selectedMeta?.desc || 'LAZIM 3B Stüdyo ürünü',
                        price: selectedItem.price || 2500,
                        seller: 'LAZIM Tasarım Mağazası',
                        delivery: '3–5 İş Günü',
                        emoji: selectedMeta?.emoji || '🛋️',
                      });
                      onToast?.(`"${selectedItem.name}" sepete eklendi!`, true);
                    }}
                  >
                    <ShoppingCart size={14} /> Sepete Ekle
                  </button>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button type="button" className="btn btn-sm" onClick={duplicateSelected}><Copy size={13} /> Kopyala</button>
                    <button type="button" className="btn btn-sm" style={{ color: '#B91C1C' }} onClick={deleteSelected}><Trash2 size={13} /> Kaldır</button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </aside>

      {guideStep >= 0 && STUDIO_GUIDE_STEPS[guideStep] && (
        <>
          <div className="lz-pro3d-guide-backdrop" aria-hidden="true" />
          <div
            className={`lz-pro3d-guide-card ${guideStep === 0 ? 'is-top' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label="3B Stüdyo Hızlı Rehber"
          >
            <div className="lz-pro3d-guide-head">
              <div className="lz-pro3d-guide-meta">
                <span className="lz-pro3d-guide-count">{guideStep + 1} / {STUDIO_GUIDE_STEPS.length}</span>
                <span className="lz-pro3d-guide-badge">{STUDIO_GUIDE_STEPS[guideStep].badge}</span>
              </div>
            </div>
            <h3 className="lz-pro3d-guide-title">{STUDIO_GUIDE_STEPS[guideStep].title}</h3>
            <p className="lz-pro3d-guide-desc">{STUDIO_GUIDE_STEPS[guideStep].desc}</p>
            <div className="lz-pro3d-guide-dots" role="tablist" aria-label="Rehber adımları">
              {STUDIO_GUIDE_STEPS.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  role="tab"
                  aria-selected={guideStep === idx}
                  aria-label={`Adım ${idx + 1}: ${st.badge}`}
                  className={guideStep === idx ? 'on' : ''}
                  onClick={() => setGuideStep(idx)}
                />
              ))}
            </div>
            <div className="lz-pro3d-guide-actions">
              <button type="button" className="lz-pro3d-guide-skip" onClick={closeGuide}>
                Atla
              </button>
              <div className="lz-pro3d-guide-nav">
                {guideStep > 0 && (
                  <button type="button" className="lz-pro3d-guide-sec" onClick={() => setGuideStep((s) => Math.max(0, s - 1))}>
                    Geri
                  </button>
                )}
                {guideStep < STUDIO_GUIDE_STEPS.length - 1 ? (
                  <button type="button" className="lz-pro3d-guide-pri" onClick={() => setGuideStep((s) => Math.min(STUDIO_GUIDE_STEPS.length - 1, s + 1))}>
                    İleri
                  </button>
                ) : (
                  <button type="button" className="lz-pro3d-guide-pri" onClick={closeGuide}>
                    Anladım, Başla
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      <RalPaletteModal
        open={Boolean(ralModalTarget)}
        onClose={() => setRalModalTarget(null)}
        activeHex={
          ralModalTarget === 'ceiling' ? roomCfg.ceilingHex
            : ralModalTarget === 'floor' ? (roomCfg.floorHex || (FLOOR_FINISHES.find(f => f.id === roomCfg.floorFinish)?.color || '#C69E6B'))
              : ralModalTarget === 'curtain' ? archState.curtainHex
                : ralModalTarget === 'item' ? (selectedItem?.color || '#D6CFC4')
                  : roomCfg.wallHex
        }
        activeLabel={
          ralModalTarget === 'ceiling' ? roomCfg.ceilingLabel
            : ralModalTarget === 'floor' ? roomCfg.floorColorLabel
              : ralModalTarget === 'wall' ? roomCfg.wallLabel
                : ''
        }
        onSelect={(c) => {
          const lbl = c.label || `${c.ral || ''} · ${c.name}`;
          if (ralModalTarget === 'wall') {
            applyWallColor(c.hex, lbl);
          } else if (ralModalTarget === 'ceiling') {
            setRoomCfg((prev) => ({ ...prev, ceilingHex: c.hex, ceilingLabel: lbl }));
          } else if (ralModalTarget === 'floor') {
            applyFloorColor(c.hex, lbl);
          } else if (ralModalTarget === 'curtain') {
            setArchState((prev) => ({ ...prev, curtainHex: c.hex }));
          } else if (ralModalTarget === 'item') {
            updateSelected({ color: c.hex });
          }
        }}
      />

      {/* KAYDETME PENCERESİ */}
      {savePromptOpen && (
        <div className="modal-bg" onClick={() => setSavePromptOpen(false)} style={{ zIndex: 120 }}>
          <div className="modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 17 }}>Tasarımı Kaydet</h3>
              <button type="button" className="btn btn-sm" onClick={() => setSavePromptOpen(false)}><X size={15} /></button>
            </div>
            <div className="field" style={{ marginBottom: 14 }}>
              <label>Tasarım Adı</label>
              <input
                type="text"
                value={designTitle}
                onChange={e => setDesignTitle(e.target.value)}
                placeholder="Örn: Ferah Salon Tasarımım"
                autoFocus
              />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-sm" onClick={() => setSavePromptOpen(false)}>Vazgeç</button>
              <button type="button" className="lz-btn-gold" disabled={savingDesign} onClick={handleSaveDesign}>
                <Save size={14} /> {savingDesign ? 'Kaydediliyor…' : 'Kaydet'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KAYITLI TASARIMLARIM MODAL */}
      {designsModalOpen && (
        <div className="modal-bg" onClick={() => setDesignsModalOpen(false)} style={{ zIndex: 120 }}>
          <div className="modal" style={{ maxWidth: 680 }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 18 }}>Tasarımlarım ({savedDesigns.length})</h3>
                <small style={{ color: '#6B6F7E' }}>
                  {user && !user.isDemo
                    ? 'Hesabına kayıtlı tasarımlar tüm telefon ve bilgisayarlarından eşitlenir.'
                    : 'Tüm cihazlarından erişmek için hesabına giriş yap; şu an yalnızca bu cihazdaki kayıtlar gösteriliyor.'}
                </small>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button type="button" className="btn btn-sm" onClick={refreshSavedDesigns} disabled={designsLoading} title="Buluttan yenile">
                  <RefreshCw size={14} />
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setDesignsModalOpen(false)}><X size={15} /></button>
              </div>
            </div>
            {designsLoading && savedDesigns.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '28px 12px', color: '#6B6F7E', fontSize: 13.5 }}>
                Kayıtlı tasarımlar hesabından yükleniyor…
              </div>
            ) : savedDesigns.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '28px 12px', color: '#6B6F7E', fontSize: 13.5 }}>
                Henüz kayıtlı tasarımın yok. Üst çubuktaki <strong>Kaydet</strong> butonuyla ilk tasarımını sakla.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
                {savedDesigns.map((d) => (
                  <div key={d.id} style={{ border: '1px solid #E6E0D6', borderRadius: 14, overflow: 'hidden', background: '#FAF8F4', display: 'flex', flexDirection: 'column' }}>
                    {d.thumbnail ? (
                      <img src={d.thumbnail} alt={d.title} style={{ width: '100%', height: 120, objectFit: 'cover' }} />
                    ) : (
                      <div style={{ height: 100, display: 'grid', placeItems: 'center', background: '#ECE6DC', color: '#8D673D', fontSize: 12, fontWeight: 700 }}>{d.roomName}</div>
                    )}
                    <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <strong style={{ fontSize: 13.5, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.title}</strong>
                        <span className={`lz-pro3d-sync-pill ${d.synced ? 'ok' : ''}`} title={d.synced ? 'Hesabında buluta kaydedildi (PC & Mobil ortak)' : 'Yalnızca bu cihazda kayıtlı'}>
                          <Cloud size={11} /> {d.synced ? 'Bulut' : 'Yerel'}
                        </span>
                      </div>
                      <small style={{ color: '#6B6F7E' }}>{d.roomName} · {(d.items || []).length} parça</small>
                      <div style={{ display: 'flex', gap: 6, marginTop: 'auto' }}>
                        <button type="button" className="lz-btn-gold" style={{ flex: 1, padding: '7px 10px', fontSize: 12 }} onClick={() => handleLoadDesign(d)}>Yükle</button>
                        <button type="button" className="btn btn-sm" style={{ color: '#B91C1C' }} onClick={() => handleDeleteDesign(d.id)} aria-label="Sil"><Trash2 size={13} /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
