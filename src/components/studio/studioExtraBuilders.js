import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

function addM(parent, geo, mat, x = 0, y = 0, z = 0, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

// Tüm 65 yeni model için gerçekçi, birbirinden mimari olarak farklı 3B oluşturucular
export function buildExtraFurnitureModel(type, g, ctx) {
  const {
    color,
    fabricType,
    roomH,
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
  } = ctx;

  const fabMat = () => {
    const m = getFabricMaterial(color, fabricType || 'velvet');
    tintMats[0] = m;
    return m;
  };
  const woodMat = (c = color) => {
    const m = getWoodMaterial(c, 0.42);
    if (c === color) tintMats[0] = m;
    return m;
  };
  const stoneMat = (c = color) => {
    const m = getMarbleMaterial(c);
    if (c === color) tintMats[0] = m;
    return m;
  };
  const brass = getBrassMaterial();
  const darkMetal = getDarkMetalMaterial();
  const oakLeg = getWoodMaterial('#7A5638', 0.44);
  const pillowMat = getFabricMaterial('#F2ECE2', 'linen');

  // Helper: 4 tapered legs
  const addLegs = (xs, zs, h = 0.16, rTop = 0.022, rBot = 0.015, mat = brass) => {
    xs.forEach((lx) => zs.forEach((lz) => {
      addM(g, new THREE.CylinderGeometry(rTop, rBot, h, 12), mat, lx, h / 2, lz);
    }));
  };

  // =========================================================================
  // A. KOLTUK & OTURMA GRUPLARI
  // =========================================================================
  if (type === 'single_armchair') {
    const fm = fabMat();
    addM(g, new RoundedBoxGeometry(0.9, 0.22, 0.84, 4, 0.06), fm, 0, 0.27, 0);
    addM(g, new RoundedBoxGeometry(0.68, 0.16, 0.68, 4, 0.06), fm, 0, 0.42, 0.04);
    addM(g, new RoundedBoxGeometry(0.76, 0.46, 0.18, 4, 0.06), fm, 0, 0.62, -0.32);
    addM(g, new RoundedBoxGeometry(0.14, 0.34, 0.8, 4, 0.05), fm, -0.39, 0.45, 0);
    addM(g, new RoundedBoxGeometry(0.14, 0.34, 0.8, 4, 0.05), fm, 0.39, 0.45, 0);
    addM(g, new RoundedBoxGeometry(0.36, 0.3, 0.11, 4, 0.04), pillowMat, 0, 0.56, -0.16);
    addLegs([-0.36, 0.36], [-0.32, 0.32], 0.16, 0.022, 0.014, oakLeg);
    return true;
  }

  if (type === 'sofa_2' || type === 'loveseat_2') {
    const w = type === 'sofa_2' ? 1.65 : 1.54;
    const fm = fabMat();
    addM(g, new RoundedBoxGeometry(w, 0.22, 0.88, 4, 0.05), fm, 0, 0.27, 0);
    [-w * 0.21, w * 0.21].forEach((cx) => {
      addM(g, new RoundedBoxGeometry(w * 0.4, 0.15, 0.72, 4, 0.05), fm, cx, 0.42, 0.04);
      addM(g, new RoundedBoxGeometry(w * 0.38, 0.38, 0.17, 4, 0.05), fm, cx, 0.64, -0.27);
    });
    addM(g, new RoundedBoxGeometry(w, 0.44, 0.14, 4, 0.05), fm, 0, 0.56, -0.38);
    addM(g, new RoundedBoxGeometry(0.14, 0.36, 0.86, 4, 0.05), fm, -w / 2 + 0.07, 0.48, 0);
    addM(g, new RoundedBoxGeometry(0.14, 0.36, 0.86, 4, 0.05), fm, w / 2 - 0.07, 0.48, 0);
    addLegs([-w / 2 + 0.14, w / 2 - 0.14], [-0.34, 0.34], 0.16, 0.022, 0.014, type === 'sofa_2' ? brass : oakLeg);
    return true;
  }

  if (type === 'sofa_4') {
    const w = 2.85;
    const fm = fabMat();
    addM(g, new RoundedBoxGeometry(w, 0.22, 0.94, 4, 0.05), fm, 0, 0.27, 0);
    [-0.96, -0.32, 0.32, 0.96].forEach((cx) => {
      addM(g, new RoundedBoxGeometry(0.61, 0.16, 0.76, 4, 0.05), fm, cx, 0.42, 0.04);
      addM(g, new RoundedBoxGeometry(0.58, 0.38, 0.18, 4, 0.05), fm, cx, 0.64, -0.29);
    });
    addM(g, new RoundedBoxGeometry(w, 0.46, 0.14, 4, 0.05), fm, 0, 0.58, -0.4);
    addM(g, new RoundedBoxGeometry(0.15, 0.38, 0.92, 4, 0.05), fm, -w / 2 + 0.075, 0.48, 0);
    addM(g, new RoundedBoxGeometry(0.15, 0.38, 0.92, 4, 0.05), fm, w / 2 - 0.075, 0.48, 0);
    addLegs([-1.28, 0, 1.28], [-0.36, 0.36], 0.16, 0.022, 0.015, brass);
    return true;
  }

  if (type === 'u_sofa') {
    const fm = fabMat();
    // Main back section (3.2m wide)
    addM(g, new RoundedBoxGeometry(3.2, 0.26, 0.94, 4, 0.05), fm, 0, 0.25, -0.52);
    addM(g, new RoundedBoxGeometry(3.2, 0.46, 0.18, 4, 0.05), fm, 0, 0.58, -0.9);
    [-0.96, -0.32, 0.32, 0.96].forEach((cx) => {
      addM(g, new RoundedBoxGeometry(0.61, 0.14, 0.76, 4, 0.05), fm, cx, 0.42, -0.48);
      addM(g, new RoundedBoxGeometry(0.58, 0.36, 0.16, 4, 0.05), fm, cx, 0.63, -0.74);
    });
    // Left & right chaise wings
    [-1.12, 1.12].forEach((wx) => {
      addM(g, new RoundedBoxGeometry(0.96, 0.26, 1.12, 4, 0.05), fm, wx, 0.25, 0.46);
      addM(g, new RoundedBoxGeometry(0.92, 0.14, 1.08, 4, 0.05), fm, wx, 0.42, 0.46);
      const armX = wx < 0 ? wx - 0.42 : wx + 0.42;
      addM(g, new RoundedBoxGeometry(0.14, 0.36, 1.98, 4, 0.05), fm, armX, 0.46, 0.0);
    });
    addLegs([-1.48, -0.72, 0.72, 1.48], [-0.88, 0.92], 0.12, 0.022, 0.018, darkMetal);
    return true;
  }

  if (type === 'corner_sofa') {
    const fm = fabMat();
    // Back wing
    addM(g, new RoundedBoxGeometry(2.55, 0.26, 0.92, 4, 0.05), fm, 0, 0.25, -0.8);
    addM(g, new RoundedBoxGeometry(2.55, 0.46, 0.18, 4, 0.05), fm, 0, 0.58, -1.17);
    // Right 90° wing with full backrest
    addM(g, new RoundedBoxGeometry(0.92, 0.26, 1.65, 4, 0.05), fm, 0.81, 0.25, 0.44);
    addM(g, new RoundedBoxGeometry(0.18, 0.46, 1.65, 4, 0.05), fm, 1.18, 0.58, 0.44);
    // Seat cushions
    [-0.82, -0.04, 0.78].forEach((cx) => addM(g, new RoundedBoxGeometry(0.75, 0.14, 0.74, 4, 0.05), fm, cx, 0.42, -0.76));
    [0.06, 0.82].forEach((cz) => addM(g, new RoundedBoxGeometry(0.74, 0.14, 0.74, 4, 0.05), fm, 0.78, 0.42, cz));
    // End arms
    addM(g, new RoundedBoxGeometry(0.14, 0.36, 0.9, 4, 0.05), fm, -1.21, 0.48, -0.8);
    addM(g, new RoundedBoxGeometry(0.9, 0.36, 0.14, 4, 0.05), fm, 0.81, 0.48, 1.2);
    addLegs([-1.15, 0, 1.15], [-1.14, -0.44, 1.14], 0.12, 0.02, 0.016, oakLeg);
    return true;
  }

  if (type === 'modular_sofa') {
    const fm = fabMat();
    // 3 deep low-profile chunky architectural modules with visible channel seams
    [-0.88, 0, 0.88].forEach((mx) => {
      addM(g, new RoundedBoxGeometry(0.84, 0.34, 1.08, 5, 0.09), fm, mx, 0.22, 0);
      addM(g, new RoundedBoxGeometry(0.84, 0.36, 0.26, 5, 0.09), fm, mx, 0.52, -0.41);
    });
    // Low bolster pillows
    [-0.95, 0.95].forEach((px) => {
      const bol = addM(g, new THREE.CylinderGeometry(0.09, 0.09, 0.72, 18), pillowMat, px, 0.47, 0.04);
      bol.rotation.x = Math.PI / 2;
    });
    addLegs([-1.2, 0, 1.2], [-0.44, 0.44], 0.05, 0.03, 0.03, darkMetal);
    return true;
  }

  if (type === 'chester_sofa') {
    const fm = fabMat();
    // Base + deep tufted rolled back + scrolled arms
    addM(g, new RoundedBoxGeometry(2.12, 0.24, 0.9, 4, 0.05), fm, 0, 0.26, 0);
    [-0.64, 0, 0.64].forEach((cx) => addM(g, new RoundedBoxGeometry(0.62, 0.15, 0.72, 4, 0.06), fm, cx, 0.42, 0.05));
    addM(g, new RoundedBoxGeometry(2.14, 0.46, 0.22, 5, 0.08), fm, 0, 0.56, -0.35);
    // Rolled arms (cylinders)
    [-1.04, 1.04].forEach((ax) => {
      addM(g, new RoundedBoxGeometry(0.2, 0.36, 0.88, 4, 0.06), fm, ax, 0.48, 0);
      const roll = addM(g, new THREE.CylinderGeometry(0.13, 0.13, 0.9, 18), fm, ax, 0.67, 0);
      roll.rotation.x = Math.PI / 2;
    });
    // Diamond tufting buttons along backrest
    const btnMat = getFabricMaterial('#23262B', 'velvet');
    [-0.78, -0.39, 0, 0.39, 0.78].forEach((bx) => {
      [0.5, 0.64].forEach((by) => {
        addM(g, new THREE.SphereGeometry(0.018, 10, 10), btnMat, bx, by, -0.235, false, false);
      });
    });
    addLegs([-0.96, 0.96], [-0.34, 0.34], 0.14, 0.032, 0.018, oakLeg);
    return true;
  }

  if (type === 'rocking_chair') {
    const fm = fabMat();
    // Curved rocker runners on left & right
    [-0.31, 0.31].forEach((rx) => {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(rx, 0.13, -0.45),
        new THREE.Vector3(rx, 0.01, 0),
        new THREE.Vector3(rx, 0.14, 0.46)
      );
      addM(g, new THREE.TubeGeometry(curve, 24, 0.02, 10, false), oakLeg);
      addM(g, new THREE.CylinderGeometry(0.016, 0.016, 0.32, 10), oakLeg, rx, 0.22, -0.22);
      addM(g, new THREE.CylinderGeometry(0.016, 0.016, 0.32, 10), oakLeg, rx, 0.22, 0.22);
      addM(g, new RoundedBoxGeometry(0.06, 0.04, 0.64, 3, 0.015), oakLeg, rx, 0.56, 0.02);
    });
    addM(g, new RoundedBoxGeometry(0.6, 0.14, 0.58, 4, 0.05), fm, 0, 0.4, 0.03);
    const back = addM(g, new RoundedBoxGeometry(0.58, 0.52, 0.13, 4, 0.05), fm, 0, 0.7, -0.22);
    back.rotation.x = -0.18;
    return true;
  }

  if (type === 'relax_chair' || type === 'tv_recliner') {
    const fm = fabMat();
    const isTv = type === 'tv_recliner';
    addM(g, new RoundedBoxGeometry(isTv ? 0.92 : 0.78, 0.26, 0.76, 4, 0.07), fm, 0, 0.26, -0.04);
    addM(g, new RoundedBoxGeometry(isTv ? 0.68 : 0.64, 0.16, 0.64, 4, 0.06), fm, 0, 0.44, 0.02);
    const back = addM(g, new RoundedBoxGeometry(isTv ? 0.74 : 0.68, 0.62, 0.2, 5, 0.08), fm, 0, 0.74, -0.34);
    back.rotation.x = -0.26;
    // Headrest pillow
    addM(g, new RoundedBoxGeometry(0.52, 0.18, 0.14, 4, 0.06), pillowMat, 0, 0.94, -0.34);
    // Plush arms
    [-1, 1].forEach((s) => {
      addM(g, new RoundedBoxGeometry(isTv ? 0.18 : 0.13, 0.34, 0.78, 4, 0.07), fm, s * (isTv ? 0.4 : 0.36), 0.48, -0.02);
    });
    // Extended footrest / ottoman
    const legRest = addM(g, new RoundedBoxGeometry(0.62, 0.13, 0.38, 4, 0.05), fm, 0, 0.34, 0.46);
    legRest.rotation.x = isTv ? 0.48 : 0.32;
    addM(g, new THREE.CylinderGeometry(0.32, 0.34, 0.04, 24), darkMetal, 0, 0.02, -0.04);
    addM(g, new THREE.CylinderGeometry(0.045, 0.045, 0.16, 14), darkMetal, 0, 0.1, -0.04);
    return true;
  }

  if (type === 'bench') {
    const fm = fabMat();
    addM(g, new RoundedBoxGeometry(1.32, 0.13, 0.44, 4, 0.05), fm, 0, 0.39, 0);
    addM(g, new RoundedBoxGeometry(1.35, 0.04, 0.45, 3, 0.01), oakLeg, 0, 0.31, 0);
    addLegs([-0.58, 0.58], [-0.17, 0.17], 0.3, 0.02, 0.016, brass);
    addM(g, new THREE.BoxGeometry(1.16, 0.022, 0.022), brass, 0, 0.12, 0);
    return true;
  }

  if (type === 'lounger') {
    const fm = fabMat();
    // Ergonomic S-curve chaise longue
    addM(g, new RoundedBoxGeometry(0.72, 0.16, 0.86, 5, 0.07), fm, 0, 0.38, 0.25);
    const back = addM(g, new RoundedBoxGeometry(0.72, 0.16, 0.68, 5, 0.07), fm, 0, 0.58, -0.42);
    back.rotation.x = 0.62;
    const knee = addM(g, new RoundedBoxGeometry(0.72, 0.14, 0.38, 5, 0.06), fm, 0, 0.3, 0.68);
    knee.rotation.x = -0.35;
    addM(g, new THREE.CylinderGeometry(0.075, 0.075, 0.6, 18), pillowMat, 0, 0.78, -0.58).rotation.z = Math.PI / 2;
    addLegs([-0.3, 0.3], [-0.45, 0.58], 0.28, 0.018, 0.014, brass);
    return true;
  }

  // =========================================================================
  // B. KANEPE & YATAKLI MOBİLYALAR
  // =========================================================================
  if (type === 'kanepe' || type === 'sofa_3_classic') {
    const w = type === 'kanepe' ? 2.1 : 2.28;
    const fm = fabMat();
    addM(g, new RoundedBoxGeometry(w, 0.06, 0.86, 3, 0.015), oakLeg, 0, 0.2, 0);
    addM(g, new RoundedBoxGeometry(w - 0.06, 0.18, 0.82, 4, 0.05), fm, 0, 0.32, 0);
    [-w * 0.3, 0, w * 0.3].forEach((cx) => {
      addM(g, new RoundedBoxGeometry(w * 0.28, 0.14, 0.72, 4, 0.05), fm, cx, 0.44, 0.04);
      addM(g, new RoundedBoxGeometry(w * 0.28, 0.36, 0.16, 4, 0.05), fm, cx, 0.64, -0.28);
    });
    addM(g, new RoundedBoxGeometry(w, 0.42, 0.12, 4, 0.04), fm, 0, 0.54, -0.39);
    addM(g, new RoundedBoxGeometry(0.11, 0.32, 0.84, 4, 0.04), fm, -w / 2 + 0.06, 0.46, 0);
    addM(g, new RoundedBoxGeometry(0.11, 0.32, 0.84, 4, 0.04), fm, w / 2 - 0.06, 0.46, 0);
    addLegs([-w / 2 + 0.14, w / 2 - 0.14], [-0.34, 0.34], 0.17, 0.022, 0.014, oakLeg);
    return true;
  }

  if (type === 'cekyat' || type === 'sofa_bed') {
    const fm = fabMat();
    const isBed = type === 'sofa_bed';
    // Storage base box + click-clack mattress back + pull-out seam
    addM(g, new RoundedBoxGeometry(2.06, 0.28, 0.88, 3, 0.03), fm, 0, 0.2, 0);
    addM(g, new RoundedBoxGeometry(1.98, 0.16, 0.78, 4, 0.05), fm, 0, 0.41, 0.04);
    const back = addM(g, new RoundedBoxGeometry(1.98, 0.44, 0.16, 4, 0.05), fm, 0, 0.64, -0.33);
    back.rotation.x = -0.14;
    if (isBed) {
      // Pull-out trundle front drawer
      addM(g, new RoundedBoxGeometry(1.94, 0.16, 0.06, 3, 0.02), fm, 0, 0.18, 0.45);
      addM(g, new THREE.BoxGeometry(0.28, 0.02, 0.03), brass, 0, 0.2, 0.49);
    }
    [-0.98, 0.98].forEach((ax) => addM(g, new RoundedBoxGeometry(0.12, 0.34, 0.86, 4, 0.04), fm, ax, 0.44, 0));
    [-0.58, 0.58].forEach((px) => addM(g, new RoundedBoxGeometry(0.42, 0.32, 0.12, 4, 0.05), pillowMat, px, 0.58, -0.16));
    addLegs([-0.92, 0.92], [-0.36, 0.36], 0.06, 0.025, 0.02, darkMetal);
    return true;
  }

  if (type === 'daily_bed' || type === 'daybed' || type === 'divan') {
    const fm = fabMat();
    const isDaybed = type === 'daybed';
    const isDivan = type === 'divan';
    // Frame platform
    addM(g, new RoundedBoxGeometry(2.0, 0.12, 0.9, 3, 0.02), isDaybed ? oakLeg : fm, 0, 0.24, 0);
    // Mattress
    addM(g, new RoundedBoxGeometry(1.92, 0.18, 0.84, 5, 0.06), fm, 0, 0.39, 0);
    if (!isDaybed) {
      // Back rail & side rails
      addM(g, new RoundedBoxGeometry(2.0, 0.42, 0.09, 4, 0.03), fm, 0, 0.55, -0.43);
      [-0.96, 0.96].forEach((sx) => {
        addM(g, new RoundedBoxGeometry(0.09, 0.36, 0.88, 4, 0.03), fm, sx, 0.5, 0);
        if (isDivan) {
          addM(g, new THREE.CylinderGeometry(0.08, 0.08, 0.86, 16), fm, sx, 0.69, 0).rotation.x = Math.PI / 2;
        }
      });
    }
    // Bolster cushions
    [-0.82, 0.82].forEach((bx) => {
      addM(g, new THREE.CylinderGeometry(0.095, 0.095, 0.72, 18), pillowMat, bx, 0.54, 0).rotation.x = Math.PI / 2;
    });
    if (!isDaybed) {
      [-0.4, 0.4].forEach((px) => addM(g, new RoundedBoxGeometry(0.46, 0.32, 0.14, 4, 0.05), pillowMat, px, 0.58, -0.26));
    }
    addLegs([-0.88, 0.88], [-0.36, 0.36], 0.18, 0.022, 0.015, isDaybed ? oakLeg : brass);
    return true;
  }

  // =========================================================================
  // C. MASA ÇEŞİTLERİ
  // =========================================================================
  if (type === 'round_table') {
    const wm = woodMat();
    addM(g, new THREE.CylinderGeometry(0.62, 0.62, 0.045, 36), wm, 0, 0.74, 0);
    // Fluted architectural pedestal base
    addM(g, new THREE.CylinderGeometry(0.24, 0.32, 0.7, 24), wm, 0, 0.36, 0);
    addM(g, new THREE.CylinderGeometry(0.35, 0.36, 0.03, 28), brass, 0, 0.015, 0);
    return true;
  }

  if (type === 'rect_table' || type === 'square_table' || type === 'extendable_table') {
    const wm = woodMat();
    const w = type === 'square_table' ? 1.05 : type === 'extendable_table' ? 2.1 : 1.9;
    const d = type === 'square_table' ? 1.05 : 0.94;
    addM(g, new RoundedBoxGeometry(w, 0.048, d, 3, 0.015), wm, 0, 0.74, 0);
    if (type === 'extendable_table') {
      // Visible center extension leaf seam
      addM(g, new THREE.BoxGeometry(0.42, 0.05, d + 0.004), getWoodMaterial('#8C633B', 0.38), 0, 0.741, 0);
    }
    addM(g, new THREE.BoxGeometry(w - 0.24, 0.06, d - 0.22), darkMetal, 0, 0.69, 0);
    addLegs([-w / 2 + 0.14, w / 2 - 0.14], [-d / 2 + 0.12, d / 2 - 0.12], 0.71, 0.026, 0.02, darkMetal);
    return true;
  }

  if (type === 'exec_desk') {
    const wm = woodMat();
    // Main executive top + L return cabinet + leather blotter
    addM(g, new RoundedBoxGeometry(1.95, 0.055, 0.86, 3, 0.015), wm, -0.04, 0.75, -0.22);
    addM(g, new RoundedBoxGeometry(0.7, 0.72, 0.82, 3, 0.02), wm, 0.62, 0.36, -0.22);
    // L-return side credenza
    addM(g, new RoundedBoxGeometry(0.55, 0.68, 1.05, 3, 0.02), wm, 0.68, 0.34, 0.18);
    // Modesty panel & brass trim
    addM(g, new THREE.BoxGeometry(1.22, 0.48, 0.03), wm, -0.34, 0.46, -0.58);
    addM(g, new RoundedBoxGeometry(0.66, 0.008, 0.42, 2, 0.003), getFabricMaterial('#23201E', 'leather'), -0.25, 0.782, -0.18);
    addLegs([-0.92], [-0.56, 0.12], 0.72, 0.028, 0.024, darkMetal);
    return true;
  }

  if (type === 'meeting_table') {
    const wm = woodMat();
    // Large racetrack boardroom table + cable grommet + 6 sleek chairs
    addM(g, new RoundedBoxGeometry(2.55, 0.055, 1.16, 6, 0.24), wm, 0, 0.74, 0);
    addM(g, new THREE.BoxGeometry(0.9, 0.01, 0.16), darkMetal, 0, 0.77, 0);
    [-0.78, 0.78].forEach((px) => {
      addM(g, new THREE.CylinderGeometry(0.11, 0.14, 0.7, 18), darkMetal, px, 0.36, 0);
      addM(g, new THREE.CylinderGeometry(0.28, 0.28, 0.025, 22), brass, px, 0.015, 0);
    });
    const chMat = getFabricMaterial('#3B3F46', 'leather');
    [-0.76, 0, 0.76].forEach((cx) => {
      [-0.74, 0.74].forEach((cz) => {
        const sgn = cz > 0 ? 1 : -1;
        addM(g, new RoundedBoxGeometry(0.46, 0.06, 0.44, 3, 0.02), chMat, cx, 0.46, cz);
        addM(g, new RoundedBoxGeometry(0.44, 0.36, 0.05, 3, 0.02), chMat, cx, 0.67, cz + sgn * 0.2);
        addM(g, new THREE.CylinderGeometry(0.02, 0.02, 0.44, 10), darkMetal, cx, 0.22, cz);
      });
    });
    return true;
  }

  if (type === 'kitchen_table') {
    const wm = woodMat();
    addM(g, new RoundedBoxGeometry(1.22, 0.042, 0.78, 3, 0.015), wm, 0, 0.74, 0);
    addLegs([-0.54, 0.54], [-0.32, 0.32], 0.72, 0.022, 0.016, oakLeg);
    const seatM = getFabricMaterial('#EAE2D6', 'linen');
    [-0.36, 0.36].forEach((cx) => {
      addM(g, new RoundedBoxGeometry(0.42, 0.05, 0.42, 3, 0.02), seatM, cx, 0.45, 0.54);
      addM(g, new RoundedBoxGeometry(0.4, 0.34, 0.04, 3, 0.02), oakLeg, cx, 0.65, 0.74);
    });
    return true;
  }

  if (type === 'bar_table') {
    const wm = woodMat();
    addM(g, new RoundedBoxGeometry(1.3, 0.048, 0.56, 3, 0.015), wm, 0, 1.03, 0);
    addLegs([-0.58, 0.58], [-0.22, 0.22], 1.01, 0.02, 0.018, darkMetal);
    // Brass footrest bar
    addM(g, new THREE.CylinderGeometry(0.012, 0.012, 1.18, 10), brass, 0, 0.28, 0).rotation.z = Math.PI / 2;
    return true;
  }

  if (type === 'vanity_table' || type === 'vanity_bedroom') {
    const wm = woodMat();
    addM(g, new RoundedBoxGeometry(1.15, 0.16, 0.46, 3, 0.015), wm, 0, 0.72, 0);
    [-0.28, 0.28].forEach((dx) => addM(g, new THREE.BoxGeometry(0.14, 0.018, 0.02), brass, dx, 0.72, 0.24));
    addLegs([-0.52, 0.52], [-0.18, 0.18], 0.64, 0.018, 0.014, brass);
    // Illuminated round Hollywood mirror
    const mFrame = addM(g, new THREE.TorusGeometry(0.28, 0.022, 14, 36), brass, 0, 1.12, -0.18);
    const mGlass = new THREE.MeshPhysicalMaterial({ color: '#E8F0F6', roughness: 0.06, metalness: 0.88, clearcoat: 0.9 });
    addM(g, new THREE.CircleGeometry(0.265, 32), mGlass, 0, 1.12, -0.175, false, false);
    addM(g, new THREE.CylinderGeometry(0.016, 0.016, 0.08, 10), brass, 0, 0.82, -0.18);
    if (type === 'vanity_bedroom') {
      // Velvet stool tucked in front
      addM(g, new THREE.CylinderGeometry(0.19, 0.19, 0.42, 22), getFabricMaterial('#D5B081', 'velvet'), 0, 0.21, 0.36);
    }
    return true;
  }

  if (type === 'coffee_table_dining') {
    const wm = woodMat();
    addM(g, new RoundedBoxGeometry(1.2, 0.045, 0.68, 3, 0.015), wm, 0, 0.42, 0);
    addM(g, new RoundedBoxGeometry(1.12, 0.03, 0.6, 3, 0.01), wm, 0, 0.16, 0);
    addLegs([-0.54, 0.54], [-0.28, 0.28], 0.4, 0.024, 0.018, wm);
    return true;
  }

  // =========================================================================
  // D. SEHPA ÇEŞİTLERİ
  // =========================================================================
  if (type === 'nesting_tables') {
    const wm = woodMat();
    const tiers = [
      { r: 0.26, h: 0.52, x: -0.2, z: -0.06 },
      { r: 0.22, h: 0.44, x: 0.12, z: 0.04 },
      { r: 0.18, h: 0.36, x: 0.34, z: 0.12 },
    ];
    tiers.forEach((t) => {
      addM(g, new THREE.CylinderGeometry(t.r, t.r, 0.028, 28), wm, t.x, t.h, t.z);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        addM(g, new THREE.CylinderGeometry(0.012, 0.01, t.h, 10), brass, t.x + Math.cos(a) * (t.r - 0.05), t.h / 2, t.z + Math.sin(a) * (t.r - 0.05));
      }
    });
    return true;
  }

  if (type === 'c_table') {
    const wm = woodMat();
    addM(g, new RoundedBoxGeometry(0.44, 0.03, 0.34, 3, 0.01), wm, 0, 0.59, 0);
    // True C-shaped cantilever steel frame
    addM(g, new THREE.BoxGeometry(0.026, 0.58, 0.026), darkMetal, -0.18, 0.29, -0.13);
    addM(g, new THREE.BoxGeometry(0.026, 0.58, 0.026), darkMetal, 0.18, 0.29, -0.13);
    addM(g, new THREE.BoxGeometry(0.39, 0.022, 0.32), darkMetal, 0, 0.012, 0);
    return true;
  }

  if (type === 'round_coffee_table') {
    const wm = woodMat();
    addM(g, new THREE.CylinderGeometry(0.46, 0.46, 0.04, 36), wm, 0, 0.38, 0);
    addM(g, new THREE.CylinderGeometry(0.38, 0.38, 0.03, 32), wm, 0, 0.14, 0);
    addM(g, new THREE.CylinderGeometry(0.24, 0.24, 0.36, 24), wm, 0, 0.19, 0);
    return true;
  }

  if (type === 'glass_table') {
    const gm = getGlassMaterial(color);
    tintMats[0] = gm;
    addM(g, new RoundedBoxGeometry(1.1, 0.022, 0.66, 3, 0.008), gm, 0, 0.41, 0, false, true);
    // Sculpted crossed brass base
    const b1 = addM(g, new THREE.BoxGeometry(0.96, 0.026, 0.026), brass, 0, 0.21, 0);
    b1.rotation.z = 0.36;
    const b2 = addM(g, new THREE.BoxGeometry(0.96, 0.026, 0.026), brass, 0, 0.21, 0);
    b2.rotation.z = -0.36;
    addLegs([-0.46, 0.46], [-0.26, 0.26], 0.4, 0.014, 0.014, brass);
    return true;
  }

  if (type === 'marble_table') {
    const sm = stoneMat();
    // Monolithic architectural plinth marble coffee table
    addM(g, new RoundedBoxGeometry(1.18, 0.06, 0.72, 4, 0.018), sm, 0, 0.33, 0);
    addM(g, new RoundedBoxGeometry(0.84, 0.3, 0.44, 4, 0.02), sm, 0, 0.15, 0);
    return true;
  }

  if (type === 'wood_coffee_table') {
    const wm = woodMat();
    addM(g, new RoundedBoxGeometry(1.2, 0.075, 0.65, 4, 0.02), wm, 0, 0.34, 0);
    addM(g, new RoundedBoxGeometry(0.14, 0.31, 0.52, 3, 0.015), wm, -0.44, 0.155, 0);
    addM(g, new RoundedBoxGeometry(0.14, 0.31, 0.52, 3, 0.015), wm, 0.44, 0.155, 0);
    return true;
  }

  if (type === 'serving_cart') {
    const gm = getGlassMaterial('#E8F1F4');
    tintMats[0] = brass;
    // Two glass shelves + brass rail frame + 4 caster wheels
    addM(g, new RoundedBoxGeometry(0.7, 0.018, 0.4, 2, 0.006), gm, 0, 0.72, 0, false, true);
    addM(g, new RoundedBoxGeometry(0.7, 0.018, 0.4, 2, 0.006), gm, 0, 0.26, 0, false, true);
    addLegs([-0.34, 0.34], [-0.19, 0.19], 0.74, 0.012, 0.012, brass);
    // Push handle
    addM(g, new THREE.CylinderGeometry(0.012, 0.012, 0.4, 12), brass, 0.38, 0.79, 0).rotation.x = Math.PI / 2;
    [-0.34, 0.34].forEach((wx) => [-0.19, 0.19].forEach((wz) => {
      addM(g, new THREE.CylinderGeometry(0.036, 0.036, 0.02, 16), darkMetal, wx, 0.036, wz).rotation.x = Math.PI / 2;
    }));
    return true;
  }

  // =========================================================================
  // E. SANDALYE & OTURMA ELEMANLARI
  // =========================================================================
  if (type === 'arm_chair_dining' || type === 'armless_chair') {
    const fm = fabMat();
    const hasArms = type === 'arm_chair_dining';
    addM(g, new RoundedBoxGeometry(hasArms ? 0.5 : 0.44, 0.07, 0.46, 4, 0.025), fm, 0, 0.46, 0);
    addM(g, new RoundedBoxGeometry(hasArms ? 0.5 : 0.42, 0.34, 0.07, 4, 0.025), fm, 0, 0.67, -0.2);
    if (hasArms) {
      [-0.26, 0.26].forEach((ax) => {
        addM(g, new RoundedBoxGeometry(0.05, 0.05, 0.42, 3, 0.018), oakLeg, ax, 0.65, -0.02);
        addM(g, new THREE.CylinderGeometry(0.016, 0.016, 0.2, 10), oakLeg, ax, 0.55, 0.16);
      });
    }
    addLegs([-0.2, 0.2], [-0.19, 0.19], 0.43, 0.018, 0.013, oakLeg);
    return true;
  }

  if (type === 'study_chair' || type === 'exec_chair') {
    const fm = fabMat();
    const isExec = type === 'exec_chair';
    // 5-star base + gas lift
    addM(g, new THREE.CylinderGeometry(0.026, 0.026, 0.36, 12), darkMetal, 0, 0.26, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const arm = addM(g, new THREE.BoxGeometry(0.32, 0.025, 0.032), darkMetal, Math.cos(a) * 0.15, 0.07, Math.sin(a) * 0.15);
      arm.rotation.y = -a;
      addM(g, new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), darkMetal, Math.cos(a) * 0.29, 0.028, Math.sin(a) * 0.29);
    }
    addM(g, new RoundedBoxGeometry(isExec ? 0.56 : 0.48, 0.09, isExec ? 0.52 : 0.46, 4, 0.035), fm, 0, 0.46, 0);
    addM(g, new RoundedBoxGeometry(isExec ? 0.54 : 0.46, isExec ? 0.66 : 0.48, 0.09, 4, 0.035), fm, 0, isExec ? 0.84 : 0.74, -0.22);
    if (isExec) {
      addM(g, new RoundedBoxGeometry(0.38, 0.15, 0.1, 4, 0.04), fm, 0, 1.16, -0.21);
    }
    [-1, 1].forEach((s) => {
      addM(g, new RoundedBoxGeometry(0.055, 0.04, 0.32, 3, 0.015), darkMetal, s * (isExec ? 0.3 : 0.26), 0.64, -0.02);
      addM(g, new THREE.BoxGeometry(0.03, 0.18, 0.03), darkMetal, s * (isExec ? 0.3 : 0.26), 0.54, 0.04);
    });
    return true;
  }

  if (type === 'stool') {
    const wm = woodMat();
    addM(g, new THREE.CylinderGeometry(0.18, 0.18, 0.045, 28), wm, 0, 0.44, 0);
    addLegs([-0.11, 0.11], [-0.11, 0.11], 0.43, 0.018, 0.014, wm);
    addM(g, new THREE.BoxGeometry(0.24, 0.02, 0.02), brass, 0, 0.15, 0);
    addM(g, new THREE.BoxGeometry(0.02, 0.02, 0.24), brass, 0, 0.15, 0);
    return true;
  }

  // =========================================================================
  // F. YATAK ODASI
  // =========================================================================
  if (type === 'bed_base') {
    const fm = fabMat();
    addM(g, new RoundedBoxGeometry(1.64, 0.3, 2.02, 4, 0.03), fm, 0, 0.23, 0);
    addLegs([-0.74, 0.74], [-0.92, 0.92], 0.08, 0.024, 0.02, darkMetal);
    return true;
  }

  if (type === 'headboard') {
    const fm = fabMat();
    // Vertical channeled velvet headboard
    addM(g, new RoundedBoxGeometry(1.84, 1.2, 0.08, 3, 0.02), fm, 0, 0.6, -0.02);
    for (let i = -3; i <= 3; i++) {
      addM(g, new RoundedBoxGeometry(0.23, 1.14, 0.07, 4, 0.03), fm, i * 0.25, 0.6, 0.03);
    }
    return true;
  }

  if (type === 'nightstand') {
    const wm = woodMat();
    addM(g, new RoundedBoxGeometry(0.54, 0.4, 0.42, 3, 0.015), wm, 0, 0.32, 0);
    addM(g, new THREE.BoxGeometry(0.48, 0.16, 0.02), wm, 0, 0.41, 0.21);
    addM(g, new THREE.BoxGeometry(0.48, 0.16, 0.02), wm, 0, 0.23, 0.21);
    addM(g, new THREE.BoxGeometry(0.12, 0.016, 0.02), brass, 0, 0.41, 0.23);
    addM(g, new THREE.BoxGeometry(0.12, 0.016, 0.02), brass, 0, 0.23, 0.23);
    addLegs([-0.22, 0.22], [-0.16, 0.16], 0.12, 0.016, 0.012, brass);
    return true;
  }

  if (type === 'wardrobe_hinged') {
    const wm = woodMat();
    addM(g, new RoundedBoxGeometry(2.0, 2.24, 0.6, 3, 0.015), wm, 0, 1.12, 0);
    [-0.74, -0.25, 0.25, 0.74].forEach((dx) => {
      addM(g, new RoundedBoxGeometry(0.47, 2.14, 0.024, 2, 0.008), wm, dx, 1.13, 0.305);
      addM(g, new THREE.BoxGeometry(0.016, 0.68, 0.022), brass, dx + (dx < 0 ? 0.18 : -0.18), 1.12, 0.325);
    });
    return true;
  }

  // =========================================================================
  // G. DEPOLAMA & TV ÜNİTELERİ
  // =========================================================================
  if (type === 'wall_shelf') {
    const wm = woodMat();
    const bookColors = ['#8D4931', '#313D4B', '#6B8068', '#D5B081', '#E5DDD0'];
    [1.15, 1.5, 1.85].forEach((sy, idx) => {
      addM(g, new RoundedBoxGeometry(1.18, 0.036, 0.24, 3, 0.008), wm, 0, sy, 0);
      // Decorative books & mini ceramics
      for (let b = 0; b < 4; b++) {
        addM(g, new THREE.BoxGeometry(0.04, 0.19, 0.15), getFabricMaterial(bookColors[(idx + b) % bookColors.length], 'linen'), -0.42 + idx * 0.26 + b * 0.05, sy + 0.115, 0);
      }
    });
    return true;
  }

  if (type === 'console_storage' || type === 'buffet') {
    const wm = woodMat();
    const w = type === 'buffet' ? 1.95 : 1.8;
    addM(g, new RoundedBoxGeometry(w, 0.64, 0.45, 3, 0.015), wm, 0, 0.48, 0);
    addM(g, new RoundedBoxGeometry(w + 0.02, 0.032, 0.47, 3, 0.01), getMarbleMaterial('#F0EDE6'), 0, 0.815, 0);
    // Fluted door panels + brass pulls
    const doors = 4;
    for (let i = 0; i < doors; i++) {
      const dx = -w / 2 + (w / doors) * (i + 0.5);
      addM(g, new RoundedBoxGeometry(w / doors - 0.03, 0.56, 0.022, 2, 0.008), wm, dx, 0.48, 0.23);
      addM(g, new THREE.BoxGeometry(0.016, 0.22, 0.02), brass, dx, 0.52, 0.25);
    }
    addLegs([-w / 2 + 0.14, 0, w / 2 - 0.14], [-0.17, 0.17], 0.16, 0.018, 0.014, brass);
    return true;
  }

  if (type === 'vitrine') {
    const wm = woodMat();
    const gm = getGlassMaterial('#EAF2F5');
    addM(g, new RoundedBoxGeometry(1.04, 2.0, 0.42, 3, 0.015), wm, 0, 1.0, 0);
    // Recessed display interior with glass shelves & warm LED
    addM(g, new THREE.BoxGeometry(0.92, 1.38, 0.34), getWoodMaterial('#242220', 0.6), 0, 1.24, 0.03);
    [0.85, 1.22, 1.58].forEach((sy) => addM(g, new THREE.BoxGeometry(0.9, 0.016, 0.32), gm, 0, sy, 0.03, false, true));
    addM(g, new THREE.BoxGeometry(0.94, 1.4, 0.016), gm, 0, 1.24, 0.21, false, false);
    // Warm top display LED strip
    const ledM = new THREE.MeshStandardMaterial({ color: '#FFE5B8', emissive: '#FFCC7A', emissiveIntensity: 1.5 });
    addM(g, new THREE.BoxGeometry(0.86, 0.016, 0.03), ledM, 0, 1.9, 0.05, false, false);
    addM(g, new THREE.BoxGeometry(0.018, 0.36, 0.022), brass, 0.42, 1.22, 0.225);
    return true;
  }

  if (type === 'storage_cabinet' || type === 'builtin_wardrobe') {
    const wm = woodMat();
    const isBuilt = type === 'builtin_wardrobe';
    const w = isBuilt ? 2.4 : 0.95;
    const h = isBuilt ? Math.max(2.55, (roomH || 2.85) - 0.06) : 1.95;
    const d = isBuilt ? 0.6 : 0.48;
    addM(g, new RoundedBoxGeometry(w, h, d, 3, 0.012), wm, 0, h / 2, 0);
    const cols = isBuilt ? 4 : 2;
    for (let i = 0; i < cols; i++) {
      const dx = -w / 2 + (w / cols) * (i + 0.5);
      addM(g, new RoundedBoxGeometry(w / cols - 0.025, h * 0.72, 0.02, 2, 0.006), wm, dx, h * 0.38, d / 2 + 0.01);
      addM(g, new THREE.BoxGeometry(0.016, 0.52, 0.022), brass, dx + (i % 2 === 0 ? 0.14 : -0.14), h * 0.42, d / 2 + 0.025);
      if (isBuilt) {
        // Upper mezzanine doors
        addM(g, new RoundedBoxGeometry(w / cols - 0.025, h * 0.24, 0.02, 2, 0.006), wm, dx, h * 0.87, d / 2 + 0.01);
      }
    }
    return true;
  }

  // =========================================================================
  // H. AYDINLATMA (Yeni Spot & Lineer LED)
  // =========================================================================
  if (type === 'spot_light' || type === 'led_strip') {
    const on = isOn !== false;
    const lvl = on ? lightLevel : 0;
    const baseY = Math.max(2.2, (roomH || 2.85) - 0.08);
    const bodyMat = getDarkMetalMaterial(color);
    tintMats[0] = bodyMat;
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#FFF6E0',
      emissive: '#FFD699',
      emissiveIntensity: 2.2 * lvl,
      roughness: 0.2,
    });
    if (type === 'spot_light') {
      addM(g, new THREE.BoxGeometry(1.05, 0.032, 0.055), bodyMat, 0, baseY, 0, false, false);
      [-0.36, 0, 0.36].forEach((sx) => {
        const can = addM(g, new THREE.CylinderGeometry(0.042, 0.048, 0.13, 18), bodyMat, sx, baseY - 0.1, 0, false, false);
        can.rotation.z = sx === 0 ? 0 : sx < 0 ? 0.22 : -0.22;
        addM(g, new THREE.CircleGeometry(0.038, 16), glowMat, sx, baseY - 0.165, 0, false, false).rotation.x = Math.PI / 2;
      });
    } else {
      // Suspended architectural linear LED bar
      const barY = baseY - 0.36;
      addM(g, new THREE.BoxGeometry(1.5, 0.045, 0.065), bodyMat, 0, barY, 0, false, false);
      addM(g, new THREE.BoxGeometry(1.46, 0.016, 0.05), glowMat, 0, barY - 0.026, 0, false, false);
      [-0.55, 0.55].forEach((wx) => addM(g, new THREE.CylinderGeometry(0.004, 0.004, 0.36, 8), darkMetal, wx, barY + 0.18, 0, false, false));
    }
    const pt = new THREE.PointLight('#FFE2B5', 2.8 * lvl, 7.5, 2);
    pt.position.set(0, baseY - 0.38, 0);
    g.add(pt);
    interactive.pointLight = pt;
    interactive.emissiveMat = glowMat;
    interactive.baseIntensity = 2.8;
    interactive.baseEmissive = 2.2;
    return true;
  }

  // =========================================================================
  // I. DEKORASYON & AKSESUAR
  // =========================================================================
  if (type === 'planter_pot') {
    const sm = stoneMat();
    addM(g, new THREE.CylinderGeometry(0.21, 0.15, 0.48, 28), sm, 0, 0.24, 0);
    addM(g, new THREE.TorusGeometry(0.205, 0.018, 12, 28), sm, 0, 0.48, 0).rotation.x = Math.PI / 2;
    addM(g, new THREE.CylinderGeometry(0.18, 0.18, 0.04, 22), getWoodMaterial('#463222', 0.9), 0, 0.45, 0);
    return true;
  }

  if (type === 'decor_object') {
    const sm = stoneMat();
    // Sculptural travertine plinth + brass architectural arch + ceramic sphere
    addM(g, new RoundedBoxGeometry(0.32, 0.06, 0.16, 3, 0.012), sm, 0, 0.03, 0);
    addM(g, new THREE.TorusGeometry(0.11, 0.022, 16, 32, Math.PI), brass, 0, 0.06, 0);
    addM(g, new THREE.SphereGeometry(0.058, 20, 20), sm, 0, 0.12, 0);
    return true;
  }

  if (type === 'vase') {
    const sm = stoneMat();
    addM(g, new THREE.CylinderGeometry(0.08, 0.14, 0.52, 26), sm, 0, 0.26, 0);
    addM(g, new THREE.CylinderGeometry(0.065, 0.08, 0.14, 22), sm, 0, 0.58, 0);
    // Dried pampas stems
    const reedMat = getFabricMaterial('#D9CBB5', 'linen');
    [-0.04, 0, 0.04].forEach((ox, idx) => {
      const stem = addM(g, new THREE.CylinderGeometry(0.005, 0.005, 0.34, 8), oakLeg, ox, 0.72, (idx - 1) * 0.02);
      stem.rotation.z = ox * 3.2;
      addM(g, new THREE.SphereGeometry(0.045, 12, 12), reedMat, ox * 2.2, 0.86, (idx - 1) * 0.03);
    });
    return true;
  }

  if (type === 'wall_clock') {
    const dialMat = getDarkMetalMaterial(color);
    tintMats[0] = dialMat;
    const cy = 1.65;
    addM(g, new THREE.CylinderGeometry(0.28, 0.28, 0.035, 36), dialMat, 0, cy, 0).rotation.x = Math.PI / 2;
    addM(g, new THREE.TorusGeometry(0.28, 0.014, 12, 36), brass, 0, cy, 0.015);
    // Hour & minute brass hands
    addM(g, new THREE.BoxGeometry(0.014, 0.14, 0.01), brass, 0, cy + 0.05, 0.025);
    const minH = addM(g, new THREE.BoxGeometry(0.01, 0.19, 0.01), brass, 0.06, cy + 0.02, 0.028);
    minH.rotation.z = -1.1;
    addM(g, new THREE.SphereGeometry(0.018, 12, 12), brass, 0, cy, 0.03);
    return true;
  }

  if (type === 'floor_cushion') {
    const fm = fabMat();
    addM(g, new RoundedBoxGeometry(0.66, 0.16, 0.66, 6, 0.07), fm, 0, 0.08, 0);
    addM(g, new THREE.SphereGeometry(0.022, 12, 12), brass, 0, 0.162, 0, false, false);
    return true;
  }

  // =========================================================================
  // J. MUTFAK & BANYO
  // =========================================================================
  if (type === 'countertop' || type === 'kitchen_sink') {
    const w = type === 'countertop' ? 1.6 : 0.9;
    const cabMat = woodMat(type === 'countertop' ? '#EAE6DE' : color);
    const topMat = stoneMat(type === 'countertop' ? color : '#F0EDE6');
    addM(g, new RoundedBoxGeometry(w, 0.86, 0.6, 3, 0.012), cabMat, 0, 0.43, 0);
    addM(g, new RoundedBoxGeometry(w + 0.02, 0.045, 0.64, 3, 0.01), topMat, 0, 0.885, 0);
    addM(g, new THREE.BoxGeometry(w, 0.24, 0.02), topMat, 0, 1.02, -0.3);
    if (type === 'kitchen_sink') {
      const steel = getDarkMetalMaterial('#9EA5AE');
      addM(g, new THREE.BoxGeometry(0.56, 0.02, 0.42), steel, 0, 0.91, 0.02);
      // Gooseneck faucet
      addM(g, new THREE.CylinderGeometry(0.014, 0.016, 0.24, 12), brass, 0, 1.02, -0.2);
      addM(g, new THREE.TorusGeometry(0.065, 0.012, 10, 20, Math.PI), brass, 0, 1.14, -0.135).rotation.y = Math.PI / 2;
    } else {
      [-0.4, 0.4].forEach((dx) => addM(g, new THREE.BoxGeometry(0.24, 0.018, 0.02), brass, dx, 0.72, 0.31));
    }
    return true;
  }

  if (type === 'oven_unit') {
    const bodyMat = getDarkMetalMaterial(color);
    tintMats[0] = bodyMat;
    addM(g, new RoundedBoxGeometry(0.64, 2.14, 0.62, 3, 0.012), getWoodMaterial('#EAE6DE', 0.4), 0, 1.07, 0);
    // Built-in black glass oven cavity at chest height
    addM(g, new RoundedBoxGeometry(0.58, 0.6, 0.04, 3, 0.01), bodyMat, 0, 1.18, 0.3);
    addM(g, new THREE.BoxGeometry(0.46, 0.36, 0.02), getGlassMaterial('#1E222A'), 0, 1.12, 0.325, false, false);
    addM(g, new THREE.BoxGeometry(0.48, 0.022, 0.03), brass, 0, 1.36, 0.335);
    // Warm glowing interior indicator
    const glow = new THREE.MeshStandardMaterial({ color: '#FF9E44', emissive: '#FF7B1A', emissiveIntensity: 0.9 });
    addM(g, new THREE.BoxGeometry(0.36, 0.02, 0.01), glow, 0, 1.44, 0.325, false, false);
    return true;
  }

  if (type === 'cooktop_unit') {
    const bodyMat = getDarkMetalMaterial(color);
    tintMats[0] = bodyMat;
    addM(g, new RoundedBoxGeometry(0.94, 0.88, 0.62, 3, 0.012), getWoodMaterial('#EAE6DE', 0.4), 0, 0.44, 0);
    addM(g, new RoundedBoxGeometry(0.96, 0.04, 0.64, 3, 0.01), getMarbleMaterial('#F0EDE6'), 0, 0.9, 0);
    // Induction glass cooktop + 4 glowing burner rings
    addM(g, new THREE.BoxGeometry(0.74, 0.015, 0.5), bodyMat, 0, 0.925, 0);
    [[-0.18, -0.11], [0.18, -0.11], [-0.18, 0.11], [0.18, 0.11]].forEach(([bx, bz]) => {
      addM(g, new THREE.TorusGeometry(0.085, 0.008, 8, 22), brass, bx, 0.935, bz).rotation.x = Math.PI / 2;
    });
    // Overhead chimney hood
    addM(g, new THREE.BoxGeometry(0.88, 0.08, 0.48), bodyMat, 0, 1.78, -0.06);
    addM(g, new THREE.BoxGeometry(0.3, 0.48, 0.28), bodyMat, 0, 2.04, -0.16);
    return true;
  }

  if (type === 'dishwasher') {
    const steel = getDarkMetalMaterial(color);
    tintMats[0] = steel;
    addM(g, new RoundedBoxGeometry(0.6, 0.85, 0.6, 3, 0.012), steel, 0, 0.425, 0);
    addM(g, new THREE.BoxGeometry(0.56, 0.11, 0.025), darkMetal, 0, 0.77, 0.3);
    addM(g, new THREE.BoxGeometry(0.28, 0.024, 0.025), brass, 0, 0.77, 0.32);
    return true;
  }

  if (type === 'bath_cabinet') {
    const wm = woodMat();
    addM(g, new RoundedBoxGeometry(0.54, 1.84, 0.38, 3, 0.012), wm, 0, 0.92, 0);
    // Open towel niche in the middle
    addM(g, new THREE.BoxGeometry(0.46, 0.42, 0.34), getWoodMaterial('#2E2A26', 0.6), 0, 1.02, 0.03);
    // Folded spa towels
    addM(g, new RoundedBoxGeometry(0.32, 0.08, 0.24, 4, 0.03), pillowMat, 0, 0.86, 0.04);
    addM(g, new RoundedBoxGeometry(0.3, 0.08, 0.24, 4, 0.03), getFabricMaterial('#D5B081', 'linen'), 0, 0.94, 0.04);
    addM(g, new THREE.BoxGeometry(0.016, 0.26, 0.02), brass, 0.2, 0.48, 0.2);
    addM(g, new THREE.BoxGeometry(0.016, 0.26, 0.02), brass, 0.2, 1.54, 0.2);
    return true;
  }

  return false;
}
