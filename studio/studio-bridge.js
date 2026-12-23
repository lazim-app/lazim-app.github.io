(function () {
  var params = new URLSearchParams(location.search);
  if (params.get('embed') === '1') {
    try { localStorage.setItem('mou-intro-v1', '1'); } catch (e) {}
    document.body.classList.add('is-embed');
    var wantTab = params.get('tab') || 'studio';
    window.addEventListener('load', function () {
      try {
        if (typeof view !== 'undefined') view = 'tasarla';
        if (typeof tasarlaTab !== 'undefined') tasarlaTab = wantTab;
        if (typeof render === 'function') render();
      } catch (e) { console.warn('embed init', e); }
    });
  }

  function captureCanvas(canvas, maxW) {
    try {
      if (!canvas || !canvas.width || !canvas.height) return null;
      var scale = Math.min(1, (maxW || 820) / canvas.width);
      var out = document.createElement('canvas');
      out.width = Math.max(1, Math.round(canvas.width * scale));
      out.height = Math.max(1, Math.round(canvas.height * scale));
      var ctx = out.getContext('2d');
      ctx.fillStyle = '#0F1623';
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(canvas, 0, 0, out.width, out.height);
      return out.toDataURL('image/jpeg', 0.8);
    } catch (e) {
      return null;
    }
  }

  function collectRalColors(raw) {
    var list = [];
    var seen = new Set();
    var addColor = function (role, val) {
      if (!val) return;
      var resolved = window.MOU_RAL && window.MOU_RAL.resolve ? window.MOU_RAL.resolve(val) : null;
      var code = resolved ? (resolved.code || resolved.label || val) : String(val);
      var hex = resolved ? (resolved.hex || '#EAE5DC') : (/^#/.test(val) ? val : '#EAE5DC');
      var label = resolved ? (resolved.label || code) : String(val);
      var key = role + '|' + label;
      if (seen.has(key)) return;
      seen.add(key);
      list.push({ role: role, code: code, label: label, hex: hex });
    };

    if (raw.studio && raw.studio.wall) addColor('Duvar Boyası', raw.studio.wall);

    try {
      var layouts = JSON.parse(localStorage.getItem('mou-3d-v1') || '{}');
      var room = (raw.studio && raw.studio.room) || 'Salon';
      var style = (raw.studio && raw.studio.style) || 'Modern';
      var cur = layouts[room + '|' + style] || Object.values(layouts)[0];
      if (cur) {
        Object.values(cur.mod || {}).forEach(function (m) {
          if (m && (m.rl || m.c)) addColor('Mobilya / Doğrama', m.rl || m.c);
        });
        (cur.add || []).forEach(function (a) {
          if (a && (a.rl || a.c)) addColor('Eklenen Parça', a.rl || a.c);
        });
      }
    } catch (e) {}

    return list;
  }

  function buildTechSheet() {
    var raw = {};
    // Önce canlı hafızadaki tasarımı kullan (henüz diske yazılmamış son seçimler kaybolmasın)
    try {
      if (typeof S !== 'undefined' && S && typeof S === 'object') raw = JSON.parse(JSON.stringify(S));
    } catch (e) {}
    if (!raw || !raw.studio) {
      try { raw = JSON.parse(localStorage.getItem('oguz-uzun-ev-v1') || '{}'); } catch (e) { raw = {}; }
    }
    var studio = raw.studio || {};
    var cadPlan = null;
    try {
      cadPlan = raw.cadPlan || (window.MOU_CAD && window.MOU_CAD.defaultPlan ? window.MOU_CAD.defaultPlan(studio.room || 'Salon') : null);
    } catch (e) {}
    var metrics = null;
    try {
      metrics = (cadPlan && window.MOU_CAD && window.MOU_CAD.computeMetrics) ? window.MOU_CAD.computeMetrics(cadPlan) : null;
      if (metrics && !(Number(metrics.netM2) > 0)) metrics = null;
    } catch (e) { metrics = null; }

    var cadCanvas = document.getElementById('cad-canvas');
    var cadImage = captureCanvas(cadCanvas, 840);
    var render3dImage = null;
    try {
      if (window.Studio3D && typeof window.Studio3D.snapshot === 'function') {
        render3dImage = window.Studio3D.snapshot(680);
      }
    } catch (e) {}

    var ralColors = [];
    try { ralColors = collectRalColors(raw); } catch (e) { ralColors = []; }
    var netM2 = metrics ? Number(Number(metrics.netM2).toFixed(1)) : Number(studio.area || 24);
    var wallM2 = metrics && metrics.netWallM2 ? Number(Number(metrics.netWallM2).toFixed(1)) : Number((netM2 * 2.4).toFixed(1));
    var perimM = metrics && metrics.perimM ? Number(Number(metrics.perimM).toFixed(1)) : Number((Math.sqrt(netM2) * 4).toFixed(1));
    var wCm = metrics && metrics.bounds ? Math.round(metrics.bounds.w) : Math.round(Math.sqrt(netM2) * 100);
    var dCm = metrics && metrics.bounds ? Math.round(metrics.bounds.d) : Math.round(Math.sqrt(netM2) * 100);
    var hCm = cadPlan && cadPlan.h ? Math.round(cadPlan.h) : 280;

    return {
      generatedAt: new Date().toISOString(),
      sourceTab: (typeof tasarlaTab !== 'undefined' ? tasarlaTab : 'studio'),
      serviceMode: 'cad',
      room: (typeof tasarlaTab !== 'undefined' && tasarlaTab === 'cad' && cadPlan && cadPlan.room) ? cadPlan.room : (studio.room || (cadPlan && cadPlan.room) || 'Salon'),
      style: studio.style || 'Modern',
      floor: studio.floor || 'Meşe parke',
      previewImage: (typeof tasarlaTab !== 'undefined' && tasarlaTab === 'cad') ? (cadImage || render3dImage) : (render3dImage || cadImage),
      cadImage: cadImage,
      render3dImage: render3dImage,
      netM2: netM2,
      wallM2: wallM2,
      perimM: perimM,
      dimensions: { w: wCm, d: dCm, h: hCm },
      openings: {
        doors: cadPlan && Array.isArray(cadPlan.doors) ? cadPlan.doors.length : 1,
        windows: cadPlan && Array.isArray(cadPlan.windows) ? cadPlan.windows.length : 1,
        partitions: cadPlan && Array.isArray(cadPlan.partitions) ? cadPlan.partitions.length : 0,
      },
      ralColors: ralColors,
      ralPrimary: ralColors[0] ? ralColors[0].label : (studio.wall || 'RAL 9010 · Saf Beyaz'),
      studio: studio,
      cadPlan: cadPlan,
    };
  }

  // 3B / CAD yerel kayıt yapıldığında üst React uygulamasına haber ver -> Bulut Senkron
  var origSet = Storage.prototype.setItem;
  var applyingCloud = false;
  Storage.prototype.setItem = function (k, v) {
    origSet.call(this, k, v);
    if (!applyingCloud && (k === 'oguz-uzun-ev-v1' || k === 'mou-3d-v1' || k === 'mou-3d-light-v1')) {
      try { window.parent && window.parent !== window && window.parent.postMessage({ type: 'STUDIO_DIRTY', key: k }, location.origin); } catch (e) {}
    }
  };

  // Kullanıcı etkileşimdeyken başka cihazdan gelen güncellemeyi elinin altından çekme
  var lastUserAct = 0;
  ['pointerdown', 'pointermove', 'input', 'keydown'].forEach(function (evName) {
    window.addEventListener(evName, function (e) {
      if (evName === 'pointermove' && !e.buttons) return;
      lastUserAct = Date.now();
    }, { passive: true, capture: true });
  });

  window.addEventListener('message', function (ev) {
    if (ev.origin !== location.origin) return;
    var d = ev.data || {};
    if (d.type === 'CLOUD_STATE_UPDATED') {
      if (Date.now() - lastUserAct < 4000) return;
      applyingCloud = true;
      try {
        if (typeof load === 'function' && typeof S !== 'undefined') { S = load(); }
        if (typeof render === 'function') render();
        if (window.Studio3D && typeof window.Studio3D.reloadSaved === 'function') {
          window.Studio3D.reloadSaved(['mou-3d-v1', 'mou-3d-light-v1']);
        }
      } catch (e) {}
      setTimeout(function () { applyingCloud = false; }, 120);
    }
    if (d.type === 'SET_STUDIO_TAB' && d.tab) {
      try {
        if (typeof view !== 'undefined') view = 'tasarla';
        if (typeof tasarlaTab !== 'undefined') tasarlaTab = d.tab;
        if (typeof render === 'function') render();
      } catch (e) {}
    }
    if (d.type === 'APPLY_STUDIO_PRESET' && d.preset) {
      try {
        if (typeof S !== 'undefined' && S.studio) {
          if (d.preset.room) S.studio.room = d.preset.room;
          if (d.preset.style) S.studio.style = d.preset.style;
          if (d.preset.wall) S.studio.wall = d.preset.wall;
          if (d.preset.floor) S.studio.floor = d.preset.floor;
          S.studio.cadSpec = null;
          if (typeof save === 'function') save();
        }
        if (typeof view !== 'undefined') view = 'tasarla';
        if (typeof tasarlaTab !== 'undefined') tasarlaTab = 'studio';
        if (typeof render === 'function') render();
      } catch (e) {}
    }
    if (d.type === 'GET_STUDIO_SNAPSHOT') {
      var sheet = null;
      try { sheet = buildTechSheet(); } catch (e) { sheet = null; }
      // Son çare: görsel olmadan en azından oda / RAL bilgisini gönder
      if (!sheet) {
        try {
          var st = (typeof S !== 'undefined' && S && S.studio) ? S.studio : {};
          sheet = { serviceMode: 'cad', room: st.room || 'Salon', style: st.style || 'Modern', netM2: Number(st.area || 24), wallM2: Number(((st.area || 24) * 2.4).toFixed(1)), ralPrimary: st.wall || 'RAL 9010 · Saf Beyaz', ralColors: st.wall ? [{ role: 'Duvar Boyası', label: st.wall, hex: '#EAE5DC' }] : [] };
        } catch (e2) { sheet = null; }
      }
      try { ev.source && ev.source.postMessage({ type: 'STUDIO_SNAPSHOT', payload: sheet }, location.origin); } catch (e3) {}
    }
    if (d.type === 'GET_STUDIO_CART_SUMMARY') {
      var summary = { items: [], total: 0, count: 0 };
      try {
        if (window.Studio3D && typeof window.Studio3D.getSceneCartItems === 'function') {
          summary = window.Studio3D.getSceneCartItems();
        }
      } catch (e4) {}
      try { ev.source && ev.source.postMessage({ type: 'STUDIO_CART_SUMMARY', payload: summary }, location.origin); } catch (e5) {}
    }
    if (d.type === 'DOWNLOAD_STUDIO_RENDER') {
      try {
        if (window.Studio3D && typeof window.Studio3D.downloadHdRender === 'function') {
          window.Studio3D.downloadHdRender();
        }
      } catch (e6) {}
    }
  });
})();
