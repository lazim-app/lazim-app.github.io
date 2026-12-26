// LAZIM 3B Stüdyo — Döndürmeye Duyarlı (Rotated AABB) Oda Sınır Kilidi & Duvar Mıknatısı (Wall-Snap)

const WALL_MOUNT_FALLBACK_TYPES = new Set([
  'wallArt', 'wallSconce', 'wall_shelf', 'wall_clock', 'curtain', 'ac_unit',
]);

export function isWallMountedItem(type, meta) {
  return Boolean(meta?.wallMount || WALL_MOUNT_FALLBACK_TYPES.has(type));
}

export function getRotatedHalfExtents(meta, scale = 1, rot = 0) {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const w = (meta?.size?.[0] || 0.7) * s;
  const d = (meta?.size?.[2] || 0.7) * s;
  const c = Math.abs(Math.cos(rot || 0));
  const sn = Math.abs(Math.sin(rot || 0));
  return {
    halfX: (w * c + d * sn) / 2,
    halfZ: (w * sn + d * c) / 2,
    width: w,
    depth: d,
  };
}

/**
 * Eşyayı oda duvarlarının tam içine kilitle:
 * - Duvara monte ürünler (Tablo, Aplik, Saat, Raf vb.) en yakın duvara sıfır boşlukla yapışır
 *   ve duvara göre otomatik içe döner.
 * - Zemin/ayakta duran mobilyalar döndürülmüş gerçek ölçüsüyle (Rotated AABB) sınırlanır;
 *   hiçbir köşesi duvarın içine geçemez.
 */
export function clampItemToRoom(item, meta, roomCfg) {
  const roomW = Number(roomCfg?.width) || 6.8;
  const roomD = Number(roomCfg?.depth) || 5.4;
  const halfRoomW = roomW / 2;
  const halfRoomD = roomD / 2;
  const scale = Number.isFinite(item?.scale) && item.scale > 0 ? item.scale : 1;
  const rot = Number.isFinite(item?.rot) ? item.rot : 0;
  const x = Number.isFinite(item?.x) ? item.x : 0;
  const z = Number.isFinite(item?.z) ? item.z : 0;

  if (isWallMountedItem(item?.type, meta)) {
    const itemW = (meta?.size?.[0] || 1.0) * scale;
    const itemThickness = (meta?.size?.[2] || 0.05) * scale;
    const flushOffset = Math.max(0.02, itemThickness / 2 + 0.004);
    const halfSpan = itemW / 2 + 0.06;

    // En yakın iç duvarı bul
    const distBack = Math.abs(z - (-halfRoomD));
    const distFront = Math.abs(z - halfRoomD);
    const distLeft = Math.abs(x - (-halfRoomW));
    const distRight = Math.abs(x - halfRoomW);
    const minDist = Math.min(distBack, distFront, distLeft, distRight);

    const clampLateralX = (vx) => {
      const lim = Math.max(0, halfRoomW - halfSpan);
      return Math.max(-lim, Math.min(lim, vx));
    };
    const clampLateralZ = (vz) => {
      const lim = Math.max(0, halfRoomD - halfSpan);
      return Math.max(-lim, Math.min(lim, vz));
    };

    if (minDist === distBack) {
      return {
        x: +clampLateralX(x).toFixed(3),
        z: +(-halfRoomD + flushOffset).toFixed(3),
        rot: 0,
        wall: 'back',
      };
    }
    if (minDist === distFront) {
      return {
        x: +clampLateralX(x).toFixed(3),
        z: +(halfRoomD - flushOffset).toFixed(3),
        rot: +Math.PI.toFixed(4),
        wall: 'front',
      };
    }
    if (minDist === distLeft) {
      return {
        x: +(-halfRoomW + flushOffset).toFixed(3),
        z: +clampLateralZ(z).toFixed(3),
        rot: +(Math.PI / 2).toFixed(4),
        wall: 'left',
      };
    }
    return {
      x: +(halfRoomW - flushOffset).toFixed(3),
      z: +clampLateralZ(z).toFixed(3),
      rot: +(-Math.PI / 2).toFixed(4),
      wall: 'right',
    };
  }

  // Zemin/ayakta duran eşyalar için döndürülmüş gerçek AABB sınır kilidi (duvara 2 cm temiz pay)
  const { halfX, halfZ } = getRotatedHalfExtents(meta, scale, rot);
  const clearance = 0.02;
  const maxX = Math.max(0, halfRoomW - halfX - clearance);
  const maxZ = Math.max(0, halfRoomD - halfZ - clearance);

  return {
    x: +Math.max(-maxX, Math.min(maxX, x)).toFixed(3),
    z: +Math.max(-maxZ, Math.min(maxZ, z)).toFixed(3),
    rot,
    wall: null,
  };
}
