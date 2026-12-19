/* =====================================================================
   PB MOBILE CHEAT  —  esp + panel  (pbmobile.ch / pbmobile.app)
   Diload oleh Tampermonkey (pbcheat.user.js). Semua logika cheat di sini.

   Cara kerja (tanpa akses closure game):
   - Hook THREE.WebGLRenderer.prototype.render -> dapet scene + camera
   - Entity player = Group THREE bernama "chara" di scene (cari tiap 1.5s)
   - Nama/HP/musuh-teman = hook HUDO.nicks() (dipanggil game tiap frame)
   - Kepala = bone "Bone_Head" (otomatis ikut kalau lagi jongkok)
   ===================================================================== */
(function () {
  'use strict';
  if (window.PB_CHEAT && window.PB_CHEAT.__v2) return;

  /* ============================ KONFIG ============================ */
  var DEF = {
    esp: true,          // ESP on/off global
    box: true,          // kotak ESP
    hpbar: true,        // bar HP di samping kotak
    names: true,        // nama di atas kotak
    dist: true,         // jarak di bawah kotak
    snap: false,        // garis dari tengah bawah layar ke musuh
    showEnemy: true,    //esp musuh
    showAlly: true,     // esp teman
    aim: false,         // aim assist (bonus)
    aimFov: 30,         // derajat FOV aim assist
    maxDist: 300,       // jarak maksimum ESP (meter)
    boxAlpha: 0.95,
    px: null, py: null  // posisi panel
  };
  var cfg = JSON.parse(JSON.stringify(DEF));
  try { Object.assign(cfg, JSON.parse(localStorage.getItem('pbcheat_cfg') || '{}')); } catch (e) {}
  function save() { try { localStorage.setItem('pbcheat_cfg', JSON.stringify(cfg)); } catch (e) {} }

  /* ======================== UTIL / DOM DASAR ======================= */
  var isGame = function () { return /\/jogo|game\.html/.test(location.pathname); };

  var cv = document.createElement('canvas');
  cv.id = 'pbcheatCv';
  cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:4500;';
  document.documentElement.appendChild(cv);
  var ctx = cv.getContext('2d');

  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', resize); resize();

  /* ========================= PANEL CONTROL ========================= */
  var panel = document.createElement('div');
  panel.id = 'pbcheatPanel';
  panel.style.cssText = 'position:fixed;z-index:6000;font:12px Tahoma,Arial,sans-serif;color:#e9eef6;' +
    'background:linear-gradient(#1d2433f5,#121722f5);border:1px solid #4a5a75;border-radius:8px;' +
    'box-shadow:0 8px 28px #000c;min-width:210px;user-select:none;' +
    (cfg.px != null ? 'left:' + cfg.px + 'px;top:' + cfg.py + 'px;' : 'right:12px;top:60px;');
  panel.innerHTML =
    '<div class="pbh" style="display:flex;align-items:center;gap:8px;padding:7px 10px;cursor:move;' +
      'background:linear-gradient(#3d5c8e,#22385c);border-radius:8px 8px 0 0;">' +
      '<b style="flex:1;font:700 12px Tahoma;color:#ffd34a;letter-spacing:1px;text-shadow:0 1px 0 #000">PB CHEAT</b>' +
      '<i class="pbmin" style="font-style:normal;cursor:pointer;padding:0 5px;color:#bcd">–</i>' +
      '<i class="pbx" style="font-style:normal;cursor:pointer;padding:0 5px;color:#f9a">×</i></div>' +
    '<div class="pbb" style="padding:8px 10px 10px;"></div>';
  document.documentElement.appendChild(panel);

  var body = panel.querySelector('.pbb');
  var ROWS = [
    ['esp', 'ESP (semua)'],
    ['box', '  Kotak'],
    ['hpbar', '  Bar HP'],
    ['names', '  Nama'],
    ['dist', '  Jarak'],
    ['snap', '  Snapline'],
    ['showEnemy', '  Musuh'],
    ['showAlly', '  Teman'],
    ['aim', 'Aim Assist'],
    ['_sep', null],
    ['_aimfov', 'FOV Aim'],
    ['_maxdist', 'Jarak ESP']
  ];
  var rowEls = {};
  ROWS.forEach(function (r) {
    if (r[1] === null) {
      var sp = document.createElement('div');
      sp.style.cssText = 'border-top:1px solid #3a4a66;margin:6px 0;';
      body.appendChild(sp); rowEls[r[0]] = sp; return;
    }
    if (r[0] === '_aimfov' || r[0] === '_maxdist') {
      var d = document.createElement('div');
      d.style.cssText = 'display:flex;align-items:center;gap:6px;margin:4px 0;';
      var lab = document.createElement('span');
      lab.style.cssText = 'flex:1;color:#9fb0c8;';
      lab.textContent = r[1];
      var val = document.createElement('b');
      val.style.cssText = 'color:#ffd34a;min-width:38px;text-align:right;';
      var inp = document.createElement('input');
      inp.type = 'range';
      inp.min = r[0] === '_aimfov' ? 10 : 50;
      inp.max = r[0] === '_aimfov' ? 90 : 500;
      inp.step = r[0] === '_aimfov' ? 5 : 25;
      inp.value = r[0] === '_aimfov' ? cfg.aimFov : cfg.maxDist;
      inp.style.cssText = 'width:80px;accent-color:#4b74b3;';
      val.textContent = inp.value + (r[0] === '_aimfov' ? '°' : 'm');
      inp.oninput = function () {
        if (r[0] === '_aimfov') { cfg.aimFov = +inp.value; val.textContent = inp.value + '°'; }
        else { cfg.maxDist = +inp.value; val.textContent = inp.value + 'm'; }
        save();
      };
      d.appendChild(lab); d.appendChild(inp); d.appendChild(val);
      body.appendChild(d); rowEls[r[0]] = { inp: inp, val: val }; return;
    }
    var row = document.createElement('label');
    row.style.cssText = 'display:flex;align-items:center;gap:7px;padding:3px 0;cursor:pointer;';
    var ck = document.createElement('input');
    ck.type = 'checkbox'; ck.checked = !!cfg[r[0]];
    ck.style.cssText = 'accent-color:#2fa36a;width:14px;height:14px;cursor:pointer;';
    var tx = document.createElement('span');
    tx.textContent = r[1];
    tx.style.color = r[0][0] === ' ' ? '#c6cfdc' : '#fff';
    ck.onchange = function () { cfg[r[0]] = ck.checked; save(); refreshRowColors(); };
    row.appendChild(ck); row.appendChild(tx);
    body.appendChild(row);
    rowEls[r[0]] = { ck: ck, tx: tx };
  });
  var foot = document.createElement('div');
  foot.style.cssText = 'margin-top:7px;padding-top:6px;border-top:1px solid #3a4a66;color:#7d8898;font-size:10px;';
  foot.innerHTML = 'M panel · J ESP · K aim &nbsp;|&nbsp; ent: <b id="pbEntN" style="color:#9fd4ff">0</b>';
  body.appendChild(foot);
  var entNEl = panel.querySelector('#pbEntN');

  function refreshRowColors() {
    ROWS.forEach(function (r) {
      if (!rowEls[r[0]] || !rowEls[r[0]].ck) return;
      var on = !!cfg[r[0]];
      rowEls[r[0]].tx.style.color = on ? (r[0][0] === ' ' ? '#e9eef6' : '#7dffb0') : '#7d8898';
    });
  }
  refreshRowColors();

  // hide sub-opsi kalau induknya mati
  function syncSub() {
    var dim = !cfg.esp;
    ['box', 'hpbar', 'names', 'dist', 'snap', 'showEnemy', 'showAlly'].forEach(function (k) {
      var el = rowEls[k]; if (el) el.tx.style.opacity = dim ? .45 : 1;
    });
  }
  var _origRefresh = refreshRowColors;
  refreshRowColors = function () { _origRefresh(); syncSub(); };
  refreshRowColors();

  var minimized = false;
  panel.querySelector('.pbmin').onclick = function () {
    minimized = !minimized;
    body.style.display = minimized ? 'none' : '';
    this.textContent = minimized ? '+' : '–';
  };
  panel.querySelector('.pbx').onclick = function () { panel.style.display = 'none'; };

  // drag panel
  (function () {
    var h = panel.querySelector('.pbh'), sx, sy, ox, oy, dr = false;
    h.addEventListener('pointerdown', function (e) {
      if (e.target.classList.contains('pbx') || e.target.classList.contains('pbmin')) return;
      dr = true; sx = e.clientX; sy = e.clientY;
      var r = panel.getBoundingClientRect(); ox = r.left; oy = r.top;
      panel.style.left = ox + 'px'; panel.style.top = oy + 'px'; panel.style.right = 'auto';
      h.setPointerCapture(e.pointerId);
    });
    h.addEventListener('pointermove', function (e) {
      if (!dr) return;
      cfg.px = Math.max(0, Math.min(innerWidth - 60, ox + e.clientX - sx));
      cfg.py = Math.max(0, Math.min(innerHeight - 30, oy + e.clientY - sy));
      panel.style.left = cfg.px + 'px'; panel.style.top = cfg.py + 'px'; save();
    });
    h.addEventListener('pointerup', function () { dr = false; });
  })();

  // hotkey
  addEventListener('keydown', function (e) {
    if (/INPUT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return;
    if (e.code === 'KeyM') { panel.style.display = panel.style.display === 'none' ? '' : 'none'; }
    else if (e.code === 'KeyJ') { cfg.esp = !cfg.esp; rowEls.esp.ck.checked = cfg.esp; save(); refreshRowColors(); }
    else if (e.code === 'KeyK') { cfg.aim = !cfg.aim; rowEls.aim.ck.checked = cfg.aim; save(); refreshRowColors(); }
  });

  /* ====================== JEMBATAN KE GAME (HOOK) ================== */
  var st = {
    cam: null, scene: null,
    nicks: [], nickT: 0,
    ents: new Map(),      // obj chara -> { headBone, lastNick }
    lastScan: 0,
    hooked: false, nickHooked: false
  };

  function hookTHREE(T) {
    if (st.hooked || !T || !T.WebGLRenderer || !T.Vector3) return;
    st.hooked = true;
    var origRender = T.WebGLRenderer.prototype.render;
    T.WebGLRenderer.prototype.render = function (sc, cm) {
      if (sc && sc.isScene && cm && cm.isCamera && cm.isPerspectiveCamera) { st.scene = sc; st.cam = cm; }
      var r = origRender.apply(this, arguments);
      try { onFrame(); } catch (e) { }
      return r;
    };
    // cadangan camera (dipake project() buat nick) kalau-kalau render gak kepeg
    var op = T.Vector3.prototype.project;
    T.Vector3.prototype.project = function (c) {
      if (c && c.isPerspectiveCamera) st.cam = st.cam || c;
      return op.apply(this, arguments);
    };
  }

  function hookHUDO() {
    if (st.nickHooked || !window.HUDO || typeof HUDO.nicks !== 'function') return;
    st.nickHooked = true;
    var orig = HUDO.nicks;
    HUDO.nicks = function (arr) {
      st.nicks = arr || []; st.nickT = performance.now();
      return orig.apply(this, arguments);
    };
  }

  (function poll() {
    hookTHREE(window.THREE);
    hookHUDO();
    if (!(st.hooked && st.nickHooked)) setTimeout(poll, 500);
  })();

  /* ========================= CARI ENTITY =========================== */
  var _v = null;
  function scanEnts() {
    var sc = st.scene; if (!sc) return;
    var found = [];
    sc.traverse(function (o) { if (o.name === 'chara') found.push(o); });
    var alive = new Set(found);
    st.ents.forEach(function (meta, o) { if (!alive.has(o)) st.ents.delete(o); });
    found.forEach(function (o) {
      if (!st.ents.has(o)) st.ents.set(o, { bone: undefined, nick: null });
    });
  }

  function headBone(o) {
    var meta = st.ents.get(o);
    if (meta.bone === null) return null;
    if (meta.bone === undefined) {
      meta.bone = null;
      o.traverse(function (c) {
        if (!meta.bone && c.isBone && /head$/i.test(c.name) && !/gear|attach|cap/i.test(c.name)) meta.bone = c;
      });
      if (!meta.bone) o.traverse(function (c) {
        if (!meta.bone && c.isBone && /spine3|chest|neck/i.test(c.name)) meta.bone = c;
      });
    }
    return meta.bone;
  }

  /* ============================ GAMBAR ============================= */
  var V = null, M4 = null;
  function vecs() {
    if (!V && window.THREE && THREE.Vector3) { V = new THREE.Vector3(); V.a = new THREE.Vector3(); V.b = new THREE.Vector3(); V.d = new THREE.Vector3(); }
    return V;
  }

  function onFrame() {
    if (!cfg.esp || !isGame()) { if (cv.width) ctx.clearRect(0, 0, innerWidth, innerHeight); return; }
    var cam = st.cam; if (!cam || !st.scene) return;
    var v = vecs(); if (!v) return;
    var W = innerWidth, H = innerHeight;
    ctx.clearRect(0, 0, W, H);

    var now = performance.now();
    if (now - st.lastScan > 1500 || st.ents.size === 0) { st.lastScan = now; scanEnts(); }

    var pos = cam.getWorldPosition(v.d.clone());
    var tanF = Math.tan((cam.fov || 70) * Math.PI / 360);
    var ppmBase = (H / 2) / tanF;   // pixel per meter pada jarak 1m

    // pass 1: proyeksi semua entitas + deteksi "aku"
    var me = null, meD = 1e9;
    st.ents.forEach(function (meta, o) {
      meta._me = false;
      o.getWorldPosition(v.a);
      var dxz = Math.hypot(v.a.x - pos.x, v.a.z - pos.z);
      if (dxz < meD) { meD = dxz; me = o; }
      meta._foot = v.a.clone();
      var hb = headBone(o);
      if (hb) hb.getWorldPosition(v.b); else v.b.copy(v.a).y += 1.65;
      meta._head = v.b.clone();
    });
    if (me && meD < 1.6) st.ents.get(me)._me = true;

    // pass 2: merge data nick (nama / HP / musuh-teman)
    var freshNick = now - st.nickT < 1000;
    st.ents.forEach(function (meta) { meta.nick = null; });
    if (freshNick) {
      st.nicks.forEach(function (nk) {
        if (!nk) return;
        var best = null, bd = 90 * 90;
        st.ents.forEach(function (meta, o) {
          if (meta._me) return;
          var s = proj(meta._head, cam, v, W, H);
          if (!s) return;
          var dd = (s.x - nk.x) * (s.x - nk.x) + (s.y - nk.y) * (s.y - nk.y) * 0.35;
          if (dd < bd) { bd = dd; best = meta; }
        });
        if (best) best.nick = nk;
      });
    }

    // pass 3: gambar
    var snapPts = [];
    st.ents.forEach(function (meta, o) {
      if (meta._me) return;
      var nk = meta.nick;
      var isEnemy = nk ? !!nk.enemy : null;
      if (isEnemy === true && !cfg.showEnemy) return;
      if (isEnemy === false && !cfg.showAlly) return;
      if (isEnemy === null && !(cfg.showEnemy && cfg.showAlly)) return;

      var dist = meta._foot.distanceTo(pos);
      if (dist > cfg.maxDist) return;

      var sf = proj(meta._foot, cam, v, W, H);
      var sh = proj(meta._head, cam, v, W, H);
      if (!sf && !sh) return;
      // kalau satu di belakang kamera, pakai yang lain + estimasi
      if (!sf) { sf = sh; } if (!sh) { sh = { x: sf.x, y: sf.y - 60 }; }

      var col = isEnemy ? '#ff5050' : isEnemy === false ? '#54c8ff' : '#ffd34a';
      var boxH = Math.max(16, Math.abs(sf.y - sh.y));
      var boxW = Math.min(boxH * 0.55, Math.max(10, 0.6 * ppmBase / Math.max(1, dist)));
      var x = sf.x - boxW / 2, y = Math.min(sh.y, sf.y), w = boxW, h = boxH;

      if (cfg.box) {
        ctx.globalAlpha = cfg.boxAlpha;
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.2, Math.min(2.4, 90 / Math.max(6, dist)));
        ctx.shadowColor = '#000'; ctx.shadowBlur = 3;
        ctx.strokeRect(x, y, w, h);
        ctx.shadowBlur = 0;
      }
      if (cfg.hpbar && nk && nk.bar && typeof nk.bar.pct === 'number') {
        var pct = Math.max(0, Math.min(1, nk.bar.pct / 100));
        var bw = Math.max(3, w * 0.14), bx = x + w + 3, by = y;
        ctx.globalAlpha = .9;
        ctx.fillStyle = '#000a'; ctx.fillRect(bx, by, bw, h);
        ctx.fillStyle = pct > .5 ? '#57e06e' : pct > .25 ? '#ffd23d' : '#ff5050';
        ctx.fillRect(bx, by + h * (1 - pct), bw, h * pct);
        ctx.strokeStyle = '#0009'; ctx.lineWidth = 1; ctx.strokeRect(bx + .5, by + .5, bw - 1, h - 1);
      }
      if (cfg.names && nk && nk.name) {
        ctx.globalAlpha = 1;
        var fs = Math.max(10, Math.min(15, 900 / Math.max(8, dist)));
        ctx.font = '700 ' + fs + 'px Tahoma,Arial';
        ctx.textAlign = 'center';
        ctx.fillStyle = col; ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
        ctx.fillText(nk.name, x + w / 2, y - 5);
        ctx.shadowBlur = 0;
      }
      if (cfg.dist) {
        ctx.globalAlpha = .9;
        ctx.font = '700 ' + Math.max(9, Math.min(12, 700 / Math.max(8, dist))) + 'px Tahoma,Arial';
        ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 3;
        ctx.fillText(Math.round(dist) + 'm', x + w / 2, y + h + 13);
        ctx.shadowBlur = 0;
      }
      if (cfg.snap) snapPts.push([x + w / 2, y + h, col, dist]);
      ctx.globalAlpha = 1;
    });

    if (cfg.snap && snapPts.length) {
      snapPts.sort(function (a, b) { return b[3] - a[3]; });
      snapPts.forEach(function (p) {
        ctx.globalAlpha = .55; ctx.strokeStyle = p[2]; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(W / 2, H); ctx.lineTo(p[0], p[1]); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }

    // aim assist: dilakukan DI render hook (sebelum GL render) -- lihat aimAssist()
    if (entNEl) entNEl.textContent = String(st.ents.size);
  }

  function proj(p, cam, v, W, H) {
    v.a.copy(p).project(cam);
    if (v.a.z > 1 || v.a.z < -1) return null;
    return { x: (v.a.x + 1) / 2 * W, y: (1 - v.a.y) / 2 * H };
  }

  /* ========================= AIM ASSIST ============================ */
  // dipanggil tiap render (camera masih state frame ini, sebelum GL draw)
  function aimAssist() {
    if (!cfg.aim || !cfg.esp || !st.cam || !isGame()) return;
    var cam = st.cam, v = vecs(); if (!v) return;
    var pos = cam.getWorldPosition(v.d.clone());
    var fwd = v.a; cam.getWorldDirection(fwd);
    var best = null, bestA = cfg.aimFov * Math.PI / 180, fresh = performance.now() - st.nickT < 1000;
    st.ents.forEach(function (meta, o) {
      if (meta._me || !meta._head) return;
      if (fresh && meta.nick && !meta.nick.enemy) return;
      var to = v.b.copy(meta._head).sub(pos);
      var d = to.length(); if (d > cfg.maxDist || d < .5) return;
      to.divideScalar(d);
      var ang = Math.acos(Math.max(-1, Math.min(1, to.dot(fwd))));
      if (ang < bestA) { bestA = ang; best = to; }
    });
    if (!best) return;
    // slerp(quaternion, lookAt) halus
    var m = new THREE.Matrix4().lookAt(pos, pos.clone().add(best), cam.up);
    var q = new THREE.Quaternion().setFromRotationMatrix(m);
    cam.quaternion.slerp(q, 0.4);
    cam.updateMatrixWorld(true);
  }

  // selipkan aim ke render hook: patch ulang setelah hookTHREE
  (function () {
    var t = setInterval(function () {
      if (!st.hooked || !window.THREE) return;
      clearInterval(t);
      var proto = THREE.WebGLRenderer.prototype, orig = proto.render;
      proto.render = function (sc, cm) {
        if (cm && cm.isPerspectiveCamera && sc && sc.isScene) { st.scene = sc; st.cam = cm; aimAssist(); }
        return orig.call(this, sc, cm);
      };
    }, 300);
  })();

  /* ======================= STATUS TOAST (debug) ==================== */
  window.PB_CHEAT = {
    __v2: true, cfg: cfg, st: st,
    save: save, panel: panel,
    version: '2.0.0'
  };
})();
