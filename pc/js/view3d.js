/* 《芽斗士：萤野狂潮》v4 · 3D 第一人称视角（只读渲染层）
 * 规则、碰撞、敌我坐标、伤害与掉落全部以 game.js 的 2D 模拟为准；
 * 本文件只负责把同一份 run 画成第一人称、处理相机/鼠标并绘制 2D 准星覆盖层。
 */
(function (B) {
  'use strict';
  if (!window.THREE) { B.View3D = null; return; }
  const W = B.W, H = B.H, ARENA = B.ARENA, TAU = B.TAU;
  const S = 1 / 40;          // 1 米 = 40 个 2D 世界像素 → 场地 40 × 22.5 米
  const EYE = 1.65;
  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
  const X3 = x => (x - W / 2) * S;
  const Z3 = y => (y - H / 2) * S;
  const tmpColor = new THREE.Color();
  const VIEW_KEY = 'budbound-pc-view-settings-v1';
  const VIEW_DEFAULTS = { fov: 78, sensitivity: 1, invertY: false, bob: true, shake: 1, quality: 'high', crosshair: 'ring', crosshairColor: 'mint', lookMode: 'line', smoothing: true, lookVersion: 2, lineLength: 'medium', showLookLine: true };

  /* v4.15 第一人称攻击动作库：10 类动作 × 6 种节奏/幅度 = 60 个命名动作，按武器 id + 品级自动选取。 */
  const ATTACK_LIBRARY = [];
  const ATTACK_KINDS = [
    ['slash', '斩叶'], ['chop', '落锤'], ['thrust', '穿叶刺'], ['spin', '旋叶轮'], ['shot', '星弹击'],
    ['burst', '三连萤火'], ['cast', '灵光吟唱'], ['swing', '缠藤鞭'], ['ring', '铜钲回响'], ['lob', '抛种抛物线']
  ];
  const ATTACK_STEPS = ['初式', '轻式', '连式', '蓄式', '回式', '终式'];
  for (const [kind, name] of ATTACK_KINDS) for (let i = 0; i < 6; i++) {
    ATTACK_LIBRARY.push({ id: kind + '_' + (i + 1), name: name + '·' + ATTACK_STEPS[i], kind,
      amp: 0.72 + i * 0.1, twist: 0.25 + (i % 3) * 0.1, lift: 0.02 + i * 0.009, dur: 0.16 + i * 0.032 });
  }
  function attackActionFor(def, w) {
    const sig = [...def.id].reduce((a, c) => a + (c.charCodeAt(0) || 0), 0);
    return ATTACK_LIBRARY[(sig * 7 + (w.tier || 0) * 11 + (w.attackSeq || 0)) % ATTACK_LIBRARY.length];
  }
  B.VIEW_ATTACK_ACTIONS = ATTACK_LIBRARY;

  function makeGlowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.28, 'rgba(255,255,255,.85)');
    gr.addColorStop(0.62, 'rgba(255,255,255,.22)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  function basicMat(color, opacity, additive) {
    return new THREE.MeshBasicMaterial({
      color, transparent: opacity != null, opacity: opacity == null ? 1 : opacity,
      depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: THREE.DoubleSide
    });
  }
  const PROC_MAPS = {};
  function proceduralMap(kind) {
    if (PROC_MAPS[kind]) return PROC_MAPS[kind];
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#d5d2c8'; g.fillRect(0, 0, 128, 128);
    let seed = kind.length * 7919 + 13;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    if (kind === 'wood') {
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = `rgba(${55 + rnd() * 30},${38 + rnd() * 20},${22 + rnd() * 20},${.08 + rnd() * .18})`;
        g.lineWidth = .5 + rnd() * 2.2; const x = rnd() * 128; g.beginPath(); g.moveTo(x, 0);
        g.bezierCurveTo(x + (rnd() - .5) * 12, 40, x + (rnd() - .5) * 18, 86, x + (rnd() - .5) * 14, 128); g.stroke();
      }
      for (let i = 0; i < 3; i++) { const x = rnd() * 128, y = rnd() * 128; g.strokeStyle = 'rgba(68,43,23,.28)'; g.beginPath(); g.ellipse(x, y, 3 + rnd() * 6, 5 + rnd() * 8, .2, 0, TAU); g.stroke(); }
    } else if (kind === 'moss') {
      for (let i = 0; i < 480; i++) { g.fillStyle = `rgba(${54 + rnd() * 45},${83 + rnd() * 55},${49 + rnd() * 35},${.12 + rnd() * .32})`; g.beginPath(); g.arc(rnd() * 128, rnd() * 128, .6 + rnd() * 2.8, 0, TAU); g.fill(); }
    } else if (kind === 'chitin') {
      for (let i = 0; i < 34; i++) { g.strokeStyle = `rgba(42,31,25,${.12 + rnd() * .22})`; g.lineWidth = .5 + rnd(); g.beginPath(); const x = rnd() * 128, y = rnd() * 128; g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 28, y + (rnd() - .5) * 28); g.stroke(); }
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(215,169,107,${.04 + rnd() * .1})`; g.beginPath(); g.arc(rnd() * 128, rnd() * 128, 1 + rnd() * 5, 0, TAU); g.fill(); }
    } else if (kind === 'cap') {
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(246,236,209,${.12 + rnd() * .25})`; g.beginPath(); g.arc(rnd() * 128, rnd() * 128, 1 + rnd() * 4.5, 0, TAU); g.fill(); }
      for (let i = 0; i < 22; i++) { g.fillStyle = `rgba(94,69,52,${.05 + rnd() * .1})`; g.beginPath(); g.arc(rnd() * 128, rnd() * 128, 2 + rnd() * 6, 0, TAU); g.fill(); }
    } else if (kind === 'metal') {
      for (let i = 0; i < 55; i++) { g.strokeStyle = `rgba(${rnd() > .45 ? '225,204,161' : '37,49,40'},${.06 + rnd() * .18})`; g.lineWidth = .4 + rnd() * 1.3; const x = rnd() * 128, y = rnd() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 34, y + (rnd() - .5) * 6); g.stroke(); }
    } else if (kind === 'stone') {
      for (let i = 0; i < 180; i++) { const v = rnd() > .5 ? 230 : 50; g.fillStyle = `rgba(${v},${v},${v - 8},${.025 + rnd() * .08})`; g.beginPath(); g.arc(rnd() * 128, rnd() * 128, .7 + rnd() * 5, 0, TAU); g.fill(); }
      for (let i = 0; i < 12; i++) { g.strokeStyle = `rgba(45,42,35,${.12 + rnd() * .18})`; g.lineWidth = .6 + rnd(); g.beginPath(); const x = rnd() * 128, y = rnd() * 128; g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 40, y + (rnd() - .5) * 30); g.stroke(); }
    } else {
      for (let i = 0; i < 260; i++) { const v = rnd() > .5 ? 30 : 245; g.fillStyle = `rgba(${v},${v},${v - 10},${.03 + rnd() * .06})`; g.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 3, 1 + rnd() * 2); }
    }
    g.strokeStyle = 'rgba(0,0,0,.035)'; g.lineWidth = 1;
    for (let i = 0; i < 8; i++) { const y = rnd() * 128; g.beginPath(); g.moveTo(0, y); g.lineTo(128, y + (rnd() - .5) * 10); g.stroke(); }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 2; tex.userData = { keep: true };
    PROC_MAPS[kind] = tex; return tex;
  }
  function naturalMat(kind, color, emissive, roughness, metalness) {
    const m = new THREE.MeshStandardMaterial({ color, map: proceduralMap(kind), roughness: roughness == null ? .8 : roughness, metalness: metalness == null ? .05 : metalness });
    if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = .22; }
    return m;
  }
  function lamMat(color, emissive) {
    // Brotato式卡通：圆润鲜艳、哑光平涂，不再用写实灰阶材质。
    const m = new THREE.MeshLambertMaterial({ color });
    if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = 0.45; }
    return m;
  }
  function mesh(geo, mat, x, y, z, sx, sy, sz) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (sx != null) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
    return m;
  }
  function disposeObject(obj) {
    if (!obj) return;
    obj.traverse(o => {
      if (o.geometry && !(o.geometry.userData && o.geometry.userData.keep)) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m.userData && m.userData.keep) continue;
          const keepMap = !!(m.map && m.map.userData && m.map.userData.keep);
          if (m.map && !keepMap) m.map.dispose();
          m.dispose();
        }
      }
    });
  }

  class View3D {
    constructor(game, ui) {
      this.game = game; this.ui = ui;
      this.active = false; this.ready = false; this.failed = false; this.locked = false;
      this.yaw = 0; this.pitch = -0.04; this.keys = { q: false, e: false };
      this.targetYaw = 0; this.targetPitch = -0.04; this.lookModeActive = 'pointer';
      this.pointerNX = 0; this.pointerNY = 0; this.rightDown = false;
      this.lookX = 0; this.lookY = 0; this.lookInside = true;
      this.fallbackFromPointer = false; this._ignoreUnlock = false; this._modeHintUntil = 0; this._lastRenderAt = 0;
      this.canvas = ui.gameCanvas3d; this.overlay = ui.view3dOverlay;
      this.octx = this.overlay ? this.overlay.getContext('2d') : null;
      this.enemyMap = new Map(); this.propMap = new Map();
      this.enemyGeo = {}; this.enemyMat = new Map();
      this.groundTexCache = {};
      this.builtBiome = ''; this.builtWave = -1;
      this.hazardMeshes = []; this.zoneMeshes = []; this.mineMeshes = [];
      this._target = null; this._targetAt = 0; this._viewWeapon = '';
      this.settings = this.loadSettings();
      this.bind();
    }

    available() { return !!(window.THREE && this.canvas && this.overlay); }

    loadSettings() {
      const s = Object.assign({}, VIEW_DEFAULTS);
      try {
        const raw = JSON.parse(localStorage.getItem(VIEW_KEY) || '{}');
        if (raw && typeof raw === 'object') {
          if (typeof raw.fov === 'number') s.fov = clamp(raw.fov, 60, 100);
          if (typeof raw.sensitivity === 'number') s.sensitivity = clamp(raw.sensitivity, 0.35, 2.5);
          if (typeof raw.invertY === 'boolean') s.invertY = raw.invertY;
          if (typeof raw.bob === 'boolean') s.bob = raw.bob;
          if (typeof raw.shake === 'number') s.shake = clamp(raw.shake, 0, 1.5);
          if (['low', 'medium', 'high'].includes(raw.quality)) s.quality = raw.quality;
          if (['ring', 'dot', 'cross'].includes(raw.crosshair)) s.crosshair = raw.crosshair;
          if (['mint', 'gold', 'cyan', 'white'].includes(raw.crosshairColor)) s.crosshairColor = raw.crosshairColor;
          if (['line', 'pointer', 'free', 'drag'].includes(raw.lookMode)) s.lookMode = raw.lookMode;
          if (typeof raw.smoothing === 'boolean') s.smoothing = raw.smoothing;
          if (['short', 'medium', 'long'].includes(raw.lineLength)) s.lineLength = raw.lineLength;
          if (typeof raw.showLookLine === 'boolean') s.showLookLine = raw.showLookLine;
          if (raw.lookVersion !== 2) s.lookMode = 'line';
        }
      } catch (err) { /* localStorage 不可用时使用默认值 */ }
      return s;
    }
    saveSettings() { try { localStorage.setItem(VIEW_KEY, JSON.stringify(this.settings)); } catch (err) { /* ignore */ } }
    setSettings(patch) {
      if (!patch) return;
      const s = this.settings;
      if (typeof patch.fov === 'number') s.fov = clamp(patch.fov, 60, 100);
      if (typeof patch.sensitivity === 'number') s.sensitivity = clamp(patch.sensitivity, 0.35, 2.5);
      if (typeof patch.invertY === 'boolean') s.invertY = patch.invertY;
      if (typeof patch.bob === 'boolean') s.bob = patch.bob;
      if (typeof patch.shake === 'number') s.shake = clamp(patch.shake, 0, 1.5);
      if (['low', 'medium', 'high'].includes(patch.quality)) s.quality = patch.quality;
      if (['ring', 'dot', 'cross'].includes(patch.crosshair)) s.crosshair = patch.crosshair;
      if (['mint', 'gold', 'cyan', 'white'].includes(patch.crosshairColor)) s.crosshairColor = patch.crosshairColor;
      if (['line', 'pointer', 'free', 'drag'].includes(patch.lookMode)) s.lookMode = patch.lookMode;
      if (typeof patch.smoothing === 'boolean') s.smoothing = patch.smoothing;
      if (['short', 'medium', 'long'].includes(patch.lineLength)) s.lineLength = patch.lineLength;
      if (typeof patch.showLookLine === 'boolean') s.showLookLine = patch.showLookLine;
      s.lookVersion = 2;
      if ('lookMode' in patch) { this.fallbackFromPointer = false; this.pointerNX = 0; this.pointerNY = 0; if (s.lookMode !== 'pointer') this.releasePointer(); }
      this.saveSettings(); this.applySettings();
    }
    resetSettings() { this.settings = Object.assign({}, VIEW_DEFAULTS); this.saveSettings(); this.applySettings(); }
    applySettings() {
      if (!this.renderer || !this.camera) return;
      const s = this.settings, dpr = window.devicePixelRatio || 1;
      const ratio = s.quality === 'low' ? Math.min(dpr, 0.8) : (s.quality === 'medium' ? Math.min(dpr, 1.15) : Math.min(dpr, 1.5));
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(W, H, false);
      this.camera.fov = s.fov; this.camera.updateProjectionMatrix();
      if (this.atmo) this.atmo.visible = s.quality !== 'low';
    }

    effectiveLookMode() { return this.settings.lookMode === 'pointer' && this.fallbackFromPointer ? 'free' : this.settings.lookMode; }

    bind() {
      document.addEventListener('pointerlockchange', () => {
        const was = this.locked;
        this.locked = document.pointerLockElement === this.canvas;
        if (this.locked) { this._ignoreUnlock = false; this.fallbackFromPointer = false; this.targetYaw = this.yaw; this.targetPitch = this.pitch; return; }
        if (this._ignoreUnlock) { this._ignoreUnlock = false; return; }
        if (was && this.active && this.game.state === 'wave' && this.settings.lookMode === 'pointer') {
          if (this.game.pause) this.game.pause();
          this.notify('鼠标已解锁 · 已自动暂停；点击「继续冒险」会重新锁定鼠标。');
        }
      });
      document.addEventListener('pointerlockerror', () => {
        if (!this.active || this.settings.lookMode !== 'pointer') return;
        this.fallbackFromPointer = true; this._modeHintUntil = performance.now() / 1000 + 6;
        this.notify('当前浏览器不允许锁定鼠标 · 已切换自由鼠标：把鼠标移向屏幕边缘即可转头。');
      });
      document.addEventListener('mousemove', ev => {
        if (!this.active) return;
        const mode = this.effectiveLookMode();
        if (mode === 'line') {
          this.lookX = (ev.clientX / Math.max(1, innerWidth) - 0.5) * 2;
          this.lookY = (ev.clientY / Math.max(1, innerHeight) - 0.5) * 2;
          this.lookInside = true;
          return;
        }
        if (mode === 'free') {
          this.pointerNX = (ev.clientX / Math.max(1, innerWidth) - 0.5) * 2;
          this.pointerNY = (ev.clientY / Math.max(1, innerHeight) - 0.5) * 2;
          return;
        }
        if (mode === 'pointer' && !this.locked) return;
        if (mode === 'drag' && !this.rightDown) return;
        const sens = 0.0021 * (this.settings.sensitivity || 1);
        this.targetYaw += (ev.movementX || 0) * sens;
        this.targetPitch = clamp(this.targetPitch - (ev.movementY || 0) * sens * (this.settings.invertY ? -1 : 1), -1.4, 1.4);
      });
      this.canvas.addEventListener('mousedown', ev => { if (ev.button === 2 && this.active && this.effectiveLookMode() === 'drag') { this.rightDown = true; ev.preventDefault(); } });
      this.canvas.addEventListener('mousedown', ev => { if (ev.button === 0 && this.active && this.game.state === 'wave') { this.manualFireHeld = true; this.manualFirePulseUntil = performance.now() + 180; ev.preventDefault(); } });
      window.addEventListener('mouseup', ev => { if (ev.button === 2) this.rightDown = false; if (ev.button === 0) this.manualFireHeld = false; });
      this.canvas.addEventListener('contextmenu', ev => { if (this.active && this.effectiveLookMode() === 'drag') ev.preventDefault(); });
      document.addEventListener('mouseleave', () => { this.lookInside = false; });
      document.addEventListener('mouseenter', () => { if (this.active) this.lookInside = true; });
      this.canvas.addEventListener('click', () => {
        if (this.active && this.game.state === 'wave' && !this.locked && this.effectiveLookMode() === 'pointer') this.lockPointer();
      });
      window.addEventListener('keydown', ev => {
        if (!this.active) return;
        if (ev.code === 'KeyQ') this.keys.q = true;
        if (ev.code === 'KeyE') this.keys.e = true;
        if (this.game.state === 'wave' && /^Digit[1-6]$/.test(ev.code)) {
          const idx = Number(ev.code.slice(5)) - 1, inv = this.game.run && this.game.run.inventory;
          if (inv && idx >= 0 && idx < inv.length) { this.game.run.selectedWeapon = idx; ev.preventDefault(); }
        }
      });
      window.addEventListener('keyup', ev => {
        if (ev.code === 'KeyQ') this.keys.q = false;
        if (ev.code === 'KeyE') this.keys.e = false;
      });
      window.addEventListener('blur', () => {
        this.keys.q = false; this.keys.e = false; this.rightDown = false; this.manualFireHeld = false;
        if (this.active && this.game.state === 'wave') { if (this.game.pause) this.game.pause(); }
        this.releasePointer();
      });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.keys.q = false; this.keys.e = false; this.rightDown = false; this.manualFireHeld = false;
          if (this.active && this.game.state === 'wave') { if (this.game.pause) this.game.pause(); }
          this.releasePointer();
        }
      });
      this.canvas.addEventListener('webglcontextlost', ev => {
        ev.preventDefault(); this.failed = true; this._contextLost = true;
      });
      this.canvas.addEventListener('wheel', ev => {
        if (!this.active || this.game.state !== 'wave') return;
        const run = this.game.run, inv = run && run.inventory;
        if (!inv || inv.length < 2) return;
        ev.preventDefault();
        run.selectedWeapon = ((run.selectedWeapon || 0) + (ev.deltaY > 0 ? 1 : inv.length - 1)) % inv.length;
      }, { passive: false });
    }

    lockPointer() {
      if (this.effectiveLookMode() !== 'pointer') return;
      if (document.pointerLockElement === this.canvas) return;
      try {
        const p = this.canvas.requestPointerLock && this.canvas.requestPointerLock();
        if (p && p.catch) p.catch(() => {});
      } catch (err) { /* pointerlockerror 会切到自由鼠标回退 */ }
    }
    releasePointer() {
      if (document.pointerLockElement === this.canvas) {
        this._ignoreUnlock = true;
        try { document.exitPointerLock(); } catch (err) { this._ignoreUnlock = false; }
      }
    }

    activate() {
      if (this.failed) { this.notify('3D 画面当前不可用，请继续使用 2D 俯视。'); return false; }
      if (!this.available()) { this.notify('当前环境不支持 WebGL，继续使用 2D 俯视。'); return false; }
      const run = this.game.run;
      if (!run || run.mode === 'guard' || run.mode === 'coop') { this.notify('3D 第一人称开放于冒险与无尽单人模式；三垣守卫和本地双人芽灵使用 2D。'); return false; }
      try { this.ensure(); this.syncWorld(true); } catch (err) { console.warn('[view3d] init failed', err); this.failed = true; this.notify('3D 初始化失败，继续使用 2D 俯视。'); return false; }
      this.active = true;
      this.yaw = 0; this.pitch = -0.04; this.targetYaw = 0; this.targetPitch = -0.04;
      this.fallbackFromPointer = false; this.pointerNX = 0; this.pointerNY = 0; this.rightDown = false; this._lastRenderAt = 0;
      this.lookX = 0; this.lookY = 0; this.lookInside = true;
      this.manualFireHeld = false;
      if (run.inventory && run.inventory.length) run.selectedWeapon = Math.max(0, Math.min(run.inventory.length - 1, run.selectedWeapon || 0));
      this.enterYaw(); this.targetYaw = this.yaw; this.targetPitch = this.pitch;
      this._modeHintUntil = performance.now() / 1000 + 5.4;
      this.canvas.classList.remove('hidden'); this.overlay.classList.remove('hidden');
      if (this.ui.canvas) this.ui.canvas.classList.add('hidden');
      return true;
    }
    deactivate() {
      this.active = false; this.releasePointer();
      if (this.canvas) this.canvas.classList.add('hidden');
      if (this.overlay) this.overlay.classList.add('hidden');
      if (this.ui.canvas) this.ui.canvas.classList.remove('hidden');
      this.rightDown = false;
      this.manualFireHeld = false;
      if (this.octx) this.octx.clearRect(0, 0, W, H);
    }
    enterYaw() {
      const run = this.game.run, p = run && run.player;
      if (!p) { this.yaw = 0; return; }
      const t = this.game.nearestEnemy(p.x, p.y, 760, null, true);
      if (t) this.yaw = Math.atan2(t.x - p.x, -(t.y - p.y));
    }
    onState(state) {
      if (!this.active) return;
      if (state === 'home' || state === 'end' || !this.game.run || this.game.run.mode === 'guard') { this.deactivate(); return; }
      if (state !== 'wave') this.releasePointer();
    }
    notify(msg) { if (this.game.cb.onToast) this.game.cb.onToast(msg, 'info'); }

    ensure() {
      if (this.ready) return;
      if (!this.available()) throw new Error('no three/canvas');
      this.canvas.width = W; this.canvas.height = H;
      this.overlay.width = W; this.overlay.height = H;
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.setSize(W, H, false);
      if ('outputEncoding' in this.renderer) this.renderer.outputEncoding = THREE.sRGBEncoding;
      if ('toneMapping' in this.renderer) this.renderer.toneMapping = THREE.NoToneMapping != null ? THREE.NoToneMapping : THREE.LinearToneMapping;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(this.settings.fov, W / H, 0.12, 110);
      this.camera.rotation.order = 'YXZ';
      this.scene.add(this.camera);
      this.hemi = new THREE.HemisphereLight(0xb9eee2, 0x0a1c17, 0.95);
      this.scene.add(this.hemi);
      this.sun = new THREE.DirectionalLight(0xffe5b0, 1.05);
      this.sun.position.set(-8, 13, 7); this.scene.add(this.sun);
      this.rim = new THREE.DirectionalLight(0x6fe9d2, 0.55);
      this.rim.position.set(11, 5, -12); this.scene.add(this.rim);
      // 参考图的手持武器有温润的月光高光：给第一人称武器加一盏短距离近景补光。
      this.viewFill = new THREE.PointLight(0xffe8bd, .55, 2.8);
      this.viewFill.position.set(.15, .02, .15);
      this.camera.add(this.viewFill);
      this.worldGroup = new THREE.Group();
      this.dynamicGroup = new THREE.Group();
      this.scene.add(this.worldGroup, this.dynamicGroup);
      this.glowTexture = makeGlowTexture(); this.glowTexture.userData = { keep: true };
      this.createClouds();
      this.createAtmosphere();
      this.weaponGroup = new THREE.Group();
      this.camera.add(this.weaponGroup);
      this.applySettings();
      this.ready = true;
    }

    createCloud(size, opacity) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(3), 3));
      const mat = new THREE.PointsMaterial({
        size, map: this.glowTexture, transparent: true, opacity,
        depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending, sizeAttenuation: true
      });
      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      this.dynamicGroup.add(points);
      return points;
    }
    createClouds() {
      this.playerCloud = this.createCloud(0.28, 0.95);
      this.enemyCloud = this.createCloud(0.30, 0.95);
      this.pickupCloud = this.createCloud(0.30, 0.9);
      this.particleCloud = this.createCloud(0.20, 0.8);
      this.effectCloud = this.createCloud(0.34, 0.75);
    }
    setCloud(points, positions, colors) {
      const geo = points.geometry;
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setDrawRange(0, positions.length / 3);
      points.visible = positions.length > 0;
    }
    createAtmosphere() {
      const rng = (seed => { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })(94117);
      const base = []; const cols = [];
      for (let i = 0; i < 128; i++) {
        const x = (rng() - 0.5) * 36, y = 0.15 + rng() * 4.2, z = (rng() - 0.5) * 20;
        base.push({ x, y, z, ph: rng() * TAU, sp: 0.15 + rng() * 0.35, r: 0.3 + rng() * 0.7 });
        const c = new THREE.Color(i % 4 === 0 ? '#fff1a8' : (i % 3 === 0 ? '#9be7ff' : '#c9ff9e'));
        cols.push(c.r, c.g, c.b);
      }
      this.atmoBase = base;
      this.atmo = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({
        size: 0.15, map: this.glowTexture, transparent: true, opacity: 0.8,
        depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending, sizeAttenuation: true
      }));
      this.atmo.frustumCulled = false;
      this.atmo.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(base.length * 3), 3));
      this.atmo.geometry.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      this.scene.add(this.atmo);
    }

    clearWorld() {
      for (const entry of this.enemyMap.values()) { this.dynamicGroup.remove(entry.group); disposeObject(entry.group); }
      this.enemyMap.clear();
      for (const entry of this.propMap.values()) { /* worldGroup 会被清空 */ }
      this.propMap.clear();
      for (const group of this.worldGroup.children.slice()) { this.worldGroup.remove(group); disposeObject(group); }
      for (const group of [this.hazardMeshes, this.zoneMeshes, this.mineMeshes]) {
        for (const entry of group) { this.dynamicGroup.remove(entry.group); disposeObject(entry.group); }
        group.length = 0;
      }
    }
    makeWorld() {
      const g = this.game, run = g.run;
      if (!run) return;
      this.clearWorld();
      const biome = g.biome || run.mapId || 'meadow';
      const pal = B.BIOMES[biome] || B.BIOMES.meadow;
      this.builtBiome = biome; this.builtWave = run.wave;
      this.scene.background = new THREE.Color(pal.bottom || '#07191b');
      this.scene.fog = new THREE.FogExp2(pal.bottom || '#07191b', biome === 'grove' ? 0.025 : (biome === 'sky' ? 0.017 : 0.020));
      this.hemi.color.set(pal.top || '#9fe7cb'); this.hemi.groundColor.set(pal.bottom || '#07191b');
      // 地表：复用原版程序化地表贴图，精确保持 2D 坐标对应
      let tex = this.groundTexCache[biome];
      if (!tex) {
        tex = new THREE.CanvasTexture(g.getGroundCanvas(biome));
        if ('encoding' in tex) tex.encoding = THREE.sRGBEncoding;
        tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
        tex.userData = { keep: true };
        this.groundTexCache[biome] = tex;
      }
      // v4.14：真正分块地表（6×3 chunks，共享材质/贴图，每块可单独做微起伏与裁剪 UV）。
      const GCOLS = 6, GROWS = 3, totalW = W * S, totalH = H * S, chunkW = totalW / GCOLS, chunkH = totalH / GROWS;
      const groundMat = new THREE.MeshBasicMaterial({ map: tex });
      for (let gr = 0; gr < GROWS; gr++) for (let gc = 0; gc < GCOLS; gc++) {
        const geo = new THREE.PlaneGeometry(chunkW, chunkH, 6, 4);
        const gp = geo.attributes.position, uv = geo.attributes.uv;
        for (let i = 0; i < gp.count; i++) {
          const lx = gp.getX(i), ly = gp.getY(i);
          const wx = -totalW / 2 + (gc + .5) * chunkW + lx, wz = totalH / 2 - (gr + .5) * chunkH + ly;
          gp.setZ(i, (Math.sin(wx * .62 + wz * .41) + Math.sin(wx * .21 - wz * .93) * .6) * .018);
          uv.setXY(i, (gc + (lx / chunkW + .5)) / GCOLS, (gr + (ly / chunkH + .5)) / GROWS);
        }
        gp.needsUpdate = true; uv.needsUpdate = true; geo.computeVertexNormals();
        const chunk = new THREE.Mesh(geo, groundMat);
        chunk.position.set(-totalW / 2 + (gc + .5) * chunkW, 0, totalH / 2 - (gr + .5) * chunkH);
        chunk.rotation.x = -Math.PI / 2;
        chunk.userData.chunk = [gc, gr];
        this.worldGroup.add(chunk);
      }
      this.addWorldScenery(biome, pal);
      this.addWorldAtmosphere(biome, pal);
      // 边界微光
      const borderPts = [
        X3(ARENA.x), 0.035, Z3(ARENA.y), X3(ARENA.x + ARENA.w), 0.035, Z3(ARENA.y),
        X3(ARENA.x + ARENA.w), 0.035, Z3(ARENA.y), X3(ARENA.x + ARENA.w), 0.035, Z3(ARENA.y + ARENA.h),
        X3(ARENA.x + ARENA.w), 0.035, Z3(ARENA.y + ARENA.h), X3(ARENA.x), 0.035, Z3(ARENA.y + ARENA.h),
        X3(ARENA.x), 0.035, Z3(ARENA.y + ARENA.h), X3(ARENA.x), 0.035, Z3(ARENA.y)
      ];
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(borderPts, 3));
      this.worldGroup.add(new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ color: pal.line || '#9de8c0', transparent: true, opacity: 0.6 })));
      // 掩体：低多边形程序化，位置/半径来自原碰撞圆
      for (const o of g.obstacles) {
        if (o.dead) continue;
        const prop = this.buildProp(o, pal);
        prop.position.set(X3(o.x), 0, Z3(o.y));
        prop.rotation.y = (o.seed || 0) * 1.31;
        this.worldGroup.add(prop);
        this.propMap.set(o.uid, { group: prop, ob: o });
      }
      this.atmo.material.color.set('#ffffff');
    }

    addWorldScenery(biome, pal) {
      // v4.9：按世界铺实例化的草叶/花、菌伞、碎石或星屑；只读装饰，不占碰撞。
      const g = this.game;
      const q = this.settings.quality || 'high';
      const density = q === 'low' ? 0.45 : (q === 'medium' ? 0.72 : 1);
      const rng = (seed => { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })(biome.length * 7717 + 1337);
      const dummy = new THREE.Object3D();
      const addInstanced = (geo, color, count, makeMatrix, emissive) => {
        if (count < 1) return null;
        const mat = lamMat(color, emissive || null);
        const inst = new THREE.InstancedMesh(geo, mat, count);
        for (let i = 0; i < count; i++) {
          makeMatrix(dummy, i);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.frustumCulled = false;
        this.worldGroup.add(inst);
        return inst;
      };
      const valid = (x, z) => {
        if (x < ARENA.x + 14 || x > ARENA.x + ARENA.w - 14 || z < ARENA.y + 14 || z > ARENA.y + ARENA.h - 14) return false;
        for (const o of g.obstacles) {
          if (o.dead) continue;
          if (Math.hypot(x - o.x, z - o.y) < o.r + 12) return false;
        }
        return true;
      };
      const placeRandom = (fill) => {
        const pts = [];
        let guard = 0;
        while (pts.length < fill.count && guard++ < fill.count * 12) {
          const x = ARENA.x + 20 + rng() * (ARENA.w - 40), y = ARENA.y + 20 + rng() * (ARENA.h - 40);
          if (valid(x, y)) pts.push([x, y]);
        }
        return pts;
      };
      const yScale = q === 'low' ? 0.7 : 1;
      if (biome === 'ember') {
        const rubble = placeRandom({ count: Math.round(100 * density) });
        addInstanced(new THREE.ConeGeometry(0.12, 0.26, 4), pal.stone || '#7e5040', rubble.length, (d, i) => {
          const [x, y] = rubble[i], s = 0.55 + rng() * 0.9;
          d.position.set(X3(x), 0.12 * s, Z3(y)); d.rotation.set(0, rng() * TAU, 0); d.scale.set(s, s * yScale, s);
        });
        const sparks = placeRandom({ count: Math.round(42 * density) });
        addInstanced(new THREE.SphereGeometry(0.045, 5, 4), pal.glow || '#ff9b61', sparks.length, (d, i) => {
          const [x, y] = sparks[i]; d.position.set(X3(x), 0.045 + rng() * 0.05, Z3(y)); d.rotation.set(0, 0, 0); d.scale.setScalar(0.6 + rng() * 0.8);
        }, pal.glow || '#ff9b61');
      } else if (biome === 'lake' || biome === 'sky') {
        const isLake = biome === 'lake';
        const reeds = placeRandom({ count: Math.round((isLake ? 105 : 70) * density) });
        addInstanced(new THREE.ConeGeometry(isLake ? 0.055 : 0.07, isLake ? 0.55 : 0.4, 4), isLake ? (pal.line || '#a9e7ff') : '#b9a6ef', reeds.length, (d, i) => {
          const [x, y] = reeds[i], s = 0.6 + rng() * 0.8;
          d.position.set(X3(x), 0.28 * s * yScale, Z3(y)); d.rotation.set(isLake ? (rng() - .5) * .2 : rng() * .6, rng() * TAU, isLake ? (rng() - .5) * .25 : rng() * .6); d.scale.set(s, s * yScale, s);
        });
        const pads = placeRandom({ count: Math.round((isLake ? 68 : 32) * density) });
        const padGeo = isLake ? new THREE.CircleGeometry(0.14, 9) : new THREE.OctahedronGeometry(0.075, 0);
        addInstanced(padGeo, isLake ? '#62c4a0' : (pal.glow || '#ffd19c'), pads.length, (d, i) => {
          const [x, y] = pads[i], s = 0.65 + rng() * 0.9;
          if (isLake) { d.position.set(X3(x), 0.018 + rng() * .01, Z3(y)); d.rotation.set(-Math.PI / 2, 0, rng() * TAU); d.scale.set(s, s * .62, 1); }
          else { d.position.set(X3(x), 0.12 + rng() * .08, Z3(y)); d.rotation.set(rng() * TAU, rng() * TAU, rng() * TAU); d.scale.setScalar(s * .8); }
        }, isLake ? null : (pal.glow || '#ffd19c'));
      } else if (biome === 'grove') {
        const shrooms = placeRandom({ count: Math.round(62 * density) });
        addInstanced(new THREE.SphereGeometry(0.1, 7, 4, 0, TAU, 0, Math.PI / 2), pal.glow || '#ad97ff', shrooms.length, (d, i) => {
          const [x, y] = shrooms[i], s = 0.55 + rng() * 0.9;
          d.position.set(X3(x), 0.13 * s * yScale, Z3(y)); d.rotation.set(0, rng() * TAU, 0); d.scale.set(1, .55, 1).multiplyScalar(s); d.scale.y = s * .55 * yScale;
        }, pal.glow || '#ad97ff');
        const stems = placeRandom({ count: Math.round(52 * density) });
        addInstanced(new THREE.ConeGeometry(0.03, 0.3, 4), '#75b8a0', stems.length, (d, i) => {
          const [x, y] = stems[i], s = .5 + rng(); d.position.set(X3(x), 0.13 * s * yScale, Z3(y)); d.rotation.set(0, rng() * TAU, (rng() - .5) * .25); d.scale.set(s, s * yScale, s);
        });
      } else {
        const blades = placeRandom({ count: Math.round(360 * density) });
        addInstanced(new THREE.ConeGeometry(0.035, 0.34, 3), '#5fae8c', blades.length, (d, i) => {
          const [x, y] = blades[i], s = 0.55 + rng() * 0.9;
          d.position.set(X3(x), 0.13 * s * yScale, Z3(y)); d.rotation.set((rng() - .5) * .2, rng() * TAU, (rng() - .5) * .28); d.scale.set(s, s * yScale, s);
        });
        const flowers = placeRandom({ count: Math.round(95 * density) });
        addInstanced(new THREE.SphereGeometry(0.055, 5, 4), pal.firefly || '#ffe48c', flowers.length, (d, i) => {
          const [x, y] = flowers[i], s = .55 + rng() * .8;
          d.position.set(X3(x), 0.16 + rng() * .05, Z3(y)); d.rotation.set(0, rng() * TAU, 0); d.scale.set(s, s * .8, s);
        }, pal.firefly || '#ffe48c');
      }
    }

    addWorldAtmosphere(biome, pal) {
      // v4.20 参考“月光林间写实”图：大月亮、体积月光、星点、水光和花草层次。
      const glow = pal.glow || '#b6f5df';
      const coolMoon = biome === 'grove' || biome === 'sky';
      const moonColor = coolMoon ? '#ded0ff' : '#fff3c4';
      const moonAt = [8.2, 12.8, -25];
      const haloMat = basicMat(coolMoon ? '#bca4ff' : '#ffe5a8', .065, true); haloMat.fog = false;
      const moonMat = basicMat(moonColor, .96); moonMat.fog = false;
      const halo = mesh(new THREE.SphereGeometry(2.55, 20, 14), haloMat, moonAt[0], moonAt[1], moonAt[2], 1, 1, 1);
      const moon = mesh(new THREE.SphereGeometry(1.38, 24, 16), moonMat, moonAt[0], moonAt[1], moonAt[2], 1, 1, 1);
      this.worldGroup.add(halo, moon);
      const beamMat = basicMat(coolMoon ? '#cdb9ff' : '#b6f3dd', .027, true); beamMat.fog = false; beamMat.side = THREE.DoubleSide;
      const beam = mesh(new THREE.CylinderGeometry(.42, 4.8, 19, 22, 1, true), beamMat, 3.4, 6.2, -8.5, 1, 1, 1);
      beam.rotation.z = -.30; beam.rotation.x = .18; beam.renderOrder = 1;
      this.worldGroup.add(beam);
      const starGeo = new THREE.BufferGeometry(); const starPos = [];
      const sr = (seed => { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; })(biome.length * 913 + 27);
      for (let i = 0; i < 105; i++) starPos.push((sr() - .5) * 62, 4.8 + sr() * 13, -22 - sr() * 20);
      starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
      const starMat = new THREE.PointsMaterial({ size: .11, map: this.glowTexture, color: coolMoon ? '#d5ccff' : '#fff2c8', transparent: true, opacity: .72, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false });
      const stars = new THREE.Points(starGeo, starMat); stars.frustumCulled = false;
      this.worldGroup.add(stars);
      // 潮湿地面的椭圆反光与小水洼（贴地、加色、不写深度）。
      const puddleMat = basicMat(biome === 'ember' ? '#ffbd82' : (coolMoon ? '#c4b4ff' : '#a8e9db'), .07, true);
      for (let i = 0; i < 12; i++) {
        const px = ARENA.x + 110 + ((i * 431) % 1230), py = ARENA.y + 90 + ((i * 277 + 180) % 630);
        if (Math.hypot(px - W / 2, py - H / 2) < 125) continue;
        const p = mesh(new THREE.CircleGeometry(1, 16), puddleMat, X3(px), .028, Z3(py), 1.2 + (i % 4) * .45, .42 + (i % 3) * .12, 1);
        p.rotation.x = -Math.PI / 2; this.worldGroup.add(p);
      }
      // 高草/蕨叶簇：单 draw call 的实例化装饰，靠近掩体但避开碰撞圆心。
      if (biome === 'meadow' || biome === 'grove') {
        const count = this.settings.quality === 'low' ? 60 : 150;
        const grassMat = lamMat(biome === 'grove' ? '#5baf9a' : '#76c58a');
        const grassGeo = new THREE.ConeGeometry(.045, .62, 4);
        const grass = new THREE.InstancedMesh(grassGeo, grassMat, count);
        const dm = new THREE.Object3D(); let placed = 0, guard = 0;
        while (placed < count && guard++ < count * 10) {
          const x = ARENA.x + 28 + sr() * (ARENA.w - 56), y = ARENA.y + 28 + sr() * (ARENA.h - 56);
          let blocked = false;
          for (const o of this.game.obstacles) { if (!o.dead && Math.hypot(x - o.x, y - o.y) < o.r + 8) { blocked = true; break; } }
          if (blocked || Math.hypot(x - W / 2, y - H / 2) < 46) continue;
          const sc = .65 + sr() * .85;
          dm.position.set(X3(x), .31 * sc, Z3(y)); dm.rotation.set((sr() - .5) * .28, sr() * TAU, (sr() - .5) * .36); dm.scale.set(sc, sc, sc); dm.updateMatrix();
          grass.setMatrixAt(placed++, dm.matrix);
        }
        grass.count = placed; grass.instanceMatrix.needsUpdate = true; grass.frustumCulled = false;
        this.worldGroup.add(grass);
      }
    }

    buildProp(o, pal) {
      const grp = new THREE.Group();
      const R = o.r * S;
      const type = o.type;
      const main = B.OBSTACLE_TYPES[type] && B.OBSTACLE_TYPES[type].color || pal.line;
      const stone = pal.stone || '#586e62';
      const wood = type === 'charred_stump' ? '#3c2b29' : '#9b7651';
      const add = (m) => { grp.add(m); return m; };
      const shadow = mesh(new THREE.CircleGeometry(1, 14), basicMat('#020a09', 0.3), 0, 0.016, 0, R * 1.15);
      shadow.rotation.x = -Math.PI / 2; add(shadow);
      if (type === 'giant_mushroom' || type === 'glow_shroom') {
        add(mesh(new THREE.CylinderGeometry(R * 0.2, R * 0.3, R * 2.1, 8), lamMat('#c8b99a'), 0, R * 1.05, 0));
        const cap = add(mesh(new THREE.SphereGeometry(R * 1.12, 12, 6, 0, TAU, 0, Math.PI / 2), lamMat(main, main), 0, R * 2.0, 0, 1, 0.48, 1));
        for (let i = 0; i < 4; i++) {
          const a = i * 1.6 + 0.4;
          add(mesh(new THREE.SphereGeometry(R * 0.13, 6, 4), basicMat(type === 'glow_shroom' ? '#d5eeff' : '#fff0a6', 0.95), Math.cos(a) * R * 0.62, R * 2.22, Math.sin(a) * R * 0.62));
        }
      } else if (type === 'mossy_rock') {
        const r1 = add(mesh(new THREE.DodecahedronGeometry(R, 0), lamMat(main), 0, R * 0.62, 0, 1.15, 0.88, 1.0));
        add(mesh(new THREE.DodecahedronGeometry(R * 0.62, 0), lamMat(pal.moss || main), R * 0.65, R * 0.36, R * 0.14));
        add(mesh(new THREE.SphereGeometry(R * 0.5, 7, 4), lamMat('#568e67'), -R * 0.38, R * 1.05, -R * 0.1, 1, 0.28, 1));
      } else if (type === 'hollow_log' || type === 'charred_stump') {
        const log = add(mesh(new THREE.CylinderGeometry(R * 0.46, R * 0.53, R * 2.35, 10), lamMat(wood), 0, R * 0.57, 0));
        log.rotation.z = Math.PI / 2;
        add(mesh(new THREE.CircleGeometry(R * 0.42, 10), basicMat('#1f1715'), -R * 1.18, R * 0.57, 0)).rotation.y = -Math.PI / 2;
        add(mesh(new THREE.ConeGeometry(R * 0.22, R * 0.8, 5), lamMat(pal.moss || main), R * 0.3, R * 1.16, 0));
      } else if (type === 'crystal_cluster') {
        add(mesh(new THREE.DodecahedronGeometry(R * 0.62, 0), lamMat(pal.stone || main), 0, R * 0.28, 0, 1.1, 0.55, 1));
        for (let i = 0; i < 4; i++) {
          const a = i * 1.57 + 0.4, r = i === 0 ? 0 : R * 0.46;
          const m = add(mesh(new THREE.ConeGeometry(R * (i === 0 ? 0.36 : 0.24), R * (i === 0 ? 3.1 : 2.1), 5), lamMat(main, main), Math.cos(a) * r, R * (i === 0 ? 1.5 : 0.95), Math.sin(a) * r));
          m.rotation.z = Math.cos(a) * 0.16; m.rotation.x = Math.sin(a) * 0.16;
        }
      } else if (type === 'basalt_spire' || type === 'broken_column') {
        const h = type === 'basalt_spire' ? 3.3 : 2.7;
        add(mesh(new THREE.CylinderGeometry(R * 0.45, R * 0.62, R * h, 6), lamMat(main), 0, R * h / 2, 0));
        add(mesh(new THREE.ConeGeometry(R * 0.55, R * 0.7, 5), lamMat(main), 0, R * (h + 0.2), 0));
        add(mesh(new THREE.CylinderGeometry(R * 0.55, R * 0.62, R * 0.22, 6), lamMat(pal.stone || main), 0, R * 0.11, 0));
      } else if (type === 'pavilion') {
        add(mesh(new THREE.BoxGeometry(R * 1.9, R * 0.12, R * 1.5), lamMat(pal.stone || '#5c827c'), 0, R * 0.07, 0));
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(mesh(new THREE.CylinderGeometry(R * 0.075, R * 0.105, R * 1.85, 6), lamMat('#a98258'), sx * R * 0.68, R * 1.03, sz * R * 0.48));
        add(mesh(new THREE.ConeGeometry(R * 1.18, R * 0.82, 4), lamMat(pal.line || '#61bdb4'), 0, R * 2.25, 0)).rotation.y = Math.PI / 4;
        add(mesh(new THREE.SphereGeometry(R * 0.12, 6, 4), basicMat('#ffe59a', 1), 0, R * 2.75, 0));
      } else if (type === 'stone_lantern') {
        add(mesh(new THREE.CylinderGeometry(R * 0.37, R * 0.48, R * 0.22, 6), lamMat(stone), 0, R * 0.11, 0));
        add(mesh(new THREE.CylinderGeometry(R * 0.18, R * 0.25, R * 1.15, 6), lamMat(stone), 0, R * 0.73, 0));
        add(mesh(new THREE.CylinderGeometry(R * 0.38, R * 0.38, R * 0.72, 6), lamMat(stone), 0, R * 1.72, 0));
        add(mesh(new THREE.CylinderGeometry(R * 0.24, R * 0.31, R * 0.48, 6), basicMat('#ffe6a0', 0.95), 0, R * 1.74, 0));
        add(mesh(new THREE.ConeGeometry(R * 0.55, R * 0.45, 6), lamMat(stone), 0, R * 2.28, 0));
      } else if (type === 'willow') {
        add(mesh(new THREE.CylinderGeometry(R * 0.2, R * 0.3, R * 1.9, 7), lamMat('#7c6345'), 0, R * 0.95, 0));
        for (let i = 0; i < 6; i++) {
          const a = i * 1.047;
          add(mesh(new THREE.ConeGeometry(R * 0.46, R * 1.7, 6), lamMat(i % 2 ? '#69b98e' : '#89d8a4'), Math.cos(a) * R * 0.48, R * 2.45, Math.sin(a) * R * 0.48)).rotation.z = Math.cos(a) * -0.35;
        }
        add(mesh(new THREE.SphereGeometry(R * 0.9, 8, 5), lamMat(main), 0, R * 2.55, 0, 1, 0.56, 1));
      } else if (type === 'star_arch') {
        add(mesh(new THREE.CylinderGeometry(R * 0.26, R * 0.34, R * 2.2, 6), lamMat(main), -R * 0.86, R * 1.1, 0));
        add(mesh(new THREE.CylinderGeometry(R * 0.26, R * 0.34, R * 2.2, 6), lamMat(main), R * 0.86, R * 1.1, 0));
        add(mesh(new THREE.BoxGeometry(R * 2.2, R * 0.32, R * 0.36), lamMat(main), 0, R * 2.25, 0));
        add(mesh(new THREE.SphereGeometry(R * 0.19, 7, 5), basicMat('#ffe7a4', 0.95), 0, R * 2.25, -R * 0.2));
      } else {
        add(mesh(new THREE.DodecahedronGeometry(R, 0), lamMat(main), 0, R * 0.6, 0));
      }
      // v4.16 地图白模精修：掩体的底脚、环带、背光/附加构件，不参与碰撞与2D判定。
      if (type === 'giant_mushroom' || type === 'glow_shroom') {
        add(mesh(new THREE.TorusGeometry(R * .34, R * .07, 5, 14), lamMat(pal.stone || '#807b6d'), 0, R * .07, 0)).rotation.x = Math.PI / 2;
        add(mesh(new THREE.TorusGeometry(R * .86, R * .045, 4, 16), basicMat(type === 'glow_shroom' ? '#b8efff' : '#ffe8a6', .55), 0, R * 1.99, 0)).rotation.x = Math.PI / 2;
        for (let i = 0; i < 3; i++) add(mesh(new THREE.SphereGeometry(R * .09, 5, 4), basicMat('#fff4c0', .85), Math.cos(i * 2.1) * R * .85, R * 1.86, Math.sin(i * 2.1) * R * .6));
      } else if (type === 'mossy_rock') {
        for (let i = 0; i < 3; i++) add(mesh(new THREE.DodecahedronGeometry(R * (i ? .22 : .3), 0), lamMat(pal.moss || main), R * (i - 1) * .95, R * .16, R * (i === 1 ? .55 : .28)));
        add(mesh(new THREE.TorusGeometry(R * .78, R * .05, 4, 12), lamMat('#608b6c'), 0, R * .16, 0, 1, .36, 1)).rotation.x = Math.PI / 2;
      } else if (type === 'hollow_log' || type === 'charred_stump') {
        for (let i = 0; i < 3; i++) add(mesh(new THREE.SphereGeometry(R * .16, 6, 4), lamMat(i % 2 ? '#8dbf88' : '#b5d99f'), R * (i * .7 - .65), R * (1.08 + (i === 1 ? .15 : 0)), R * (i === 1 ? -.24 : -.08)));
        add(mesh(new THREE.TorusGeometry(R * .4, R * .035, 4, 10), lamMat('#6c5942'), -R * 1.2, R * .57, 0)).rotation.y = Math.PI / 2;
      } else if (type === 'crystal_cluster') {
        add(mesh(new THREE.SphereGeometry(R * .19, 7, 5), basicMat(pal.glow || main, .8, true), 0, R * 1.3, 0));
        for (let i = 0; i < 3; i++) add(mesh(new THREE.SphereGeometry(R * .075, 5, 4), basicMat('#eaffff', .8), Math.cos(i * 2.1 + .4) * R * .6, R * .35, Math.sin(i * 2.1 + .4) * R * .6));
      } else if (type === 'basalt_spire' || type === 'broken_column') {
        const h = type === 'basalt_spire' ? 3.3 : 2.7;
        for (let i = 0; i < 2; i++) add(mesh(new THREE.TorusGeometry(R * (.5 - i * .05), R * .04, 4, 8), lamMat(pal.line || main), 0, R * (1.2 + i * .95), 0)).rotation.x = Math.PI / 2;
        add(mesh(new THREE.ConeGeometry(R * .24, R * .45, 4), lamMat(pal.stone || main), R * .62, R * .22, R * .22)).rotation.z = -.5;
      } else if (type === 'pavilion') {
        for (const sx of [-1, 1]) add(mesh(new THREE.SphereGeometry(R * .11, 6, 4), basicMat('#ffe6a0', .9), sx * R * .72, R * 1.85, R * .42));
        add(mesh(new THREE.TorusGeometry(R * 1.02, R * .04, 4, 4), lamMat(pal.line || '#61bdb4'), 0, R * 1.82, 0)).rotation.x = Math.PI / 2;
      } else if (type === 'stone_lantern') {
        add(mesh(new THREE.TorusGeometry(R * .48, R * .06, 4, 12), lamMat(stone), 0, R * .24, 0)).rotation.x = Math.PI / 2;
        add(mesh(new THREE.SphereGeometry(R * .4, 7, 5), basicMat('#ffe6a0', .18, true), 0, R * 1.72, 0, 1, 1.25, 1));
      } else if (type === 'willow') {
        for (let i = 0; i < 5; i++) { const a = i * 1.26; add(mesh(new THREE.ConeGeometry(R * .1, R * (.8 + (i % 2) * .3), 4), lamMat(i % 2 ? '#9de7b6' : '#6fc391'), Math.cos(a) * R * .9, R * (2.25 - (i % 2) * .18), Math.sin(a) * R * .58)).rotation.z = Math.cos(a) * .3; }
      } else if (type === 'star_arch') {
        for (let i = 0; i < 5; i++) add(mesh(new THREE.SphereGeometry(R * .075, 5, 4), basicMat('#fff0b3', .88), R * (i - 2) * .42, R * (1.55 + Math.sin(i * 1.9) * .3), R * .2));
        add(mesh(new THREE.TorusGeometry(R * .5, R * .035, 4, 18), basicMat('#ffe6a2', .38), 0, R * 2.18, 0)).rotation.x = Math.PI / 2;
      }
      return grp;
    }

    enemyMaterial(e) {
      const key = (e.def.color || '#9de8c0') + (e.elite ? 'e' : '') + (e.boss ? 'b' : '');
      if (this.enemyMat.has(key)) return this.enemyMat.get(key);
      const m = lamMat(e.def.color || '#9de8c0', e.boss ? '#ffd27c' : null);
      m.userData = { keep: true };
      this.enemyMat.set(key, m); return m;
    }
    enemyGeoFor(key) {
      if (this.enemyGeo[key]) return this.enemyGeo[key];
      let g;
      if (key === 'n_ico') g = new THREE.IcosahedronGeometry(1, 0);
      else if (key === 'n_cone') g = new THREE.ConeGeometry(1, 2, 7);
      else if (key === 'n_octa') g = new THREE.OctahedronGeometry(1, 0);
      else if (key === 'n_dodeca') g = new THREE.DodecahedronGeometry(1, 0);
      else if (key === 'n_dodeca1') g = new THREE.DodecahedronGeometry(1, 1);
      else if (key === 'n_sphere') g = new THREE.SphereGeometry(1, 9, 6);
      else if (key === 'n_cap') g = new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2);
      else if (key === 'n_cyl') g = new THREE.CylinderGeometry(0.6, 0.85, 1, 6);
      else if (key === 'n_torus') g = new THREE.TorusGeometry(1, 0.12, 5, 16);
      else if (key === 'n_box') g = new THREE.BoxGeometry(1, 1, 1);
      else g = new THREE.TetrahedronGeometry(1, 0);
      g.userData = Object.assign({}, g.userData, { keep: true });
      this.enemyGeo[key] = g; return g;
    }
    makeCrawlerReal(e) {
      // v5 Alpha：写实去AI化的代表敌人「腐木象鼻虫」。湿甲壳、木屑、苔背、小眼，取消发光胸核。
      const grp = new THREE.Group(), R = e.r * S, k = e.kind;
      const refs = { body: null, bodyBaseY: 0, limbs: [], wings: [], aura: null, shield: null, hat: null, core: null, shadow: null };
      const body = new THREE.Group(); grp.add(body); refs.body = body; refs.bodyBaseY = 0;
      const chitin = naturalMat('chitin', '#43392d', '#2a1e15', .6, .08);
      const shell = naturalMat('chitin', '#302a23', '#241914', .76, .04);
      const legMat = naturalMat('chitin', '#3d3328', '#271b13', .8, .03);
      const moss = naturalMat('moss', '#606f51', null, .95, .01);
      body.add(mesh(new THREE.SphereGeometry(R * .78, 16, 10), chitin, 0, R * .74, R * .34, 1.0, .72, 1.38));
      body.add(mesh(new THREE.SphereGeometry(R * .55, 14, 9), shell, 0, R * .68, -R * .36, 1.06, .83, .95));
      body.add(mesh(new THREE.SphereGeometry(R * .34, 12, 8), shell, 0, R * .62, -R * .86, 1.08, .9, .9));
      for (let i = 0; i < 3; i++) {
        body.add(mesh(new THREE.SphereGeometry(R * .46, 12, 6, 0, TAU, 0, Math.PI * .56), chitin, 0, R * (1.03 - i * .035), R * (.55 - i * .4), 1.0, .42, .78));
        const ring = mesh(new THREE.TorusGeometry(R * .42, R * .02, 5, 14), shell, 0, R * (.78 - i * .025), R * (.62 - i * .4), 1, 1, 1);
        ring.rotation.x = 1.42; body.add(ring);
      }
      for (let i = 0; i < 6; i++) {
        const side = i < 3 ? -1 : 1, row = i % 3;
        const leg = new THREE.Group(); leg.position.set(side * R * .38, R * .58, (-.48 + row * .48) * R); leg.rotation.z = side * .72;
        leg.add(mesh(new THREE.CylinderGeometry(R * .065, R * .09, R * .95, 6), legMat, 0, -R * .48, 0));
        leg.add(mesh(new THREE.SphereGeometry(R * .085, 7, 5), legMat, 0, -R * .94, 0));
        body.add(leg); refs.limbs.push(leg);
      }
      for (const sx of [-1, 1]) {
        const ant = mesh(new THREE.CylinderGeometry(R * .022, R * .036, R * .62, 5), legMat, sx * R * .17, R * .95, -R * 1.12, 1, 1, 1);
        ant.rotation.x = -.68; ant.rotation.z = sx * .45; body.add(ant);
        const eye = mesh(new THREE.SphereGeometry(R * .095, 9, 6), naturalMat('chitin', '#141411', '#3b2d1f', .18, .12), sx * R * .235, R * .73, -R * 1.06, 1.0, 1.0, .68);
        body.add(eye);
        body.add(mesh(new THREE.SphereGeometry(R * .024, 5, 4), basicMat('#d8b474', .8), sx * R * .25, R * .76, -R * 1.14));
        const mand = mesh(new THREE.ConeGeometry(R * .07, R * .3, 5), legMat, sx * R * .13, R * .47, -R * 1.2, 1, 1, 1);
        mand.rotation.x = Math.PI / 2; mand.rotation.z = sx * .25; body.add(mand);
      }
      body.add(mesh(new THREE.SphereGeometry(R * .28, 10, 5), moss, R * .32, R * 1.0, R * .28, 1, .22, .75));
      body.add(mesh(new THREE.SphereGeometry(R * .17, 8, 5), moss, -R * .3, R * .95, R * .58, 1, .25, .9));
      const cap = mesh(new THREE.SphereGeometry(R * .22, 10, 5, 0, TAU, 0, Math.PI * .52), naturalMat('cap', '#b6a789', null, .78, 0), -R * .18, R * 1.12, R * .16, 1, .46, 1);
      body.add(cap);
      body.add(mesh(new THREE.CylinderGeometry(R * .04, R * .06, R * .28, 6), naturalMat('wood', '#7c5a3c', null, .9, 0), -R * .18, R * 1.0, R * .16));
      const shadow = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), basicMat('#010b09', .34));
      shadow.position.y = .006; shadow.scale.set(R * 1.2, .006, R * .98); grp.add(shadow); refs.shadow = shadow;
      grp.userData = { refs, kind: k, bob: (e.uid % 10) * .3 };
      return grp;
    }

    makeMotherUmbrellaReal(e) {
      // v5 Alpha：幽菌林域主「千伞母」写实写生——层层菌盖/菌褶/潮湿根须，不用紫色霓虹胸核。
      const grp = new THREE.Group(), R = e.r * S, k = e.kind;
      const refs = { body: null, bodyBaseY: 0, limbs: [], wings: [], aura: null, shield: null, hat: null, core: null, shadow: null };
      const body = new THREE.Group(); grp.add(body); refs.body = body; refs.bodyBaseY = 0;
      const stemMat = naturalMat('wood', '#887e6b', null, .9, .01);
      const capMat = naturalMat('cap', '#9d9183', '#867b74', .76, .02);
      const capMat2 = naturalMat('cap', '#b2a595', '#8f8179', .8, .02);
      const capDark = naturalMat('cap', '#6f6258', null, .84, .02);
      const gillMat = naturalMat('cap', '#c3b59f', null, .93, .01);
      const rootMat = naturalMat('wood', '#514a3e', null, .94, .01);
      const moss = naturalMat('moss', '#5f7057', null, .96, .01);
      body.add(mesh(new THREE.CylinderGeometry(R * .25, R * .46, R * 2.12, 14), stemMat, 0, R * 1.06, 0, 1, 1, 1));
      for (let i = 0; i < 4; i++) { const ring = mesh(new THREE.TorusGeometry(R * (.31 + i * .025), R * .04, 6, 16), rootMat, 0, R * (.25 + i * .44), 0, 1, 1, 1); ring.rotation.x = Math.PI / 2; body.add(ring); }
      const mainCap = mesh(new THREE.SphereGeometry(R * 2.02, 24, 12, 0, TAU, 0, Math.PI * .52), capMat, 0, R * 2.06, 0, 1, .54, 1);
      body.add(mainCap);
      const capRim = mesh(new THREE.TorusGeometry(R * 1.88, R * .075, 6, 24), capDark, 0, R * 2.0, 0, 1, 1, 1); capRim.rotation.x = Math.PI / 2; body.add(capRim);
      body.add(mesh(new THREE.CylinderGeometry(R * 1.77, R * 1.25, R * .18, 24), gillMat, 0, R * 1.98, 0, 1, 1, 1));
      for (let i = 0; i < 18; i++) {
        const a = i * TAU / 18;
        const gill = mesh(new THREE.BoxGeometry(R * .045, R * .055, R * 1.31), capDark, Math.sin(a) * R * .76, R * 1.965, Math.cos(a) * R * .76, 1, 1, 1);
        gill.rotation.y = a; body.add(gill);
      }
      for (const s of [-1, 1]) {
        body.add(mesh(new THREE.CylinderGeometry(R * .14, R * .24, R * .78, 10), stemMat, s * R * .98, R * 1.44, R * .1, 1, 1, 1));
        const cap = mesh(new THREE.SphereGeometry(R * .78, 18, 9, 0, TAU, 0, Math.PI * .52), capMat2, s * R * 1.05, R * 1.87, R * .12, 1, .5, 1);
        body.add(cap);
        const subRim = mesh(new THREE.TorusGeometry(R * .72, R * .035, 5, 16), capDark, s * R * 1.05, R * 1.855, R * .12, 1, 1, 1); subRim.rotation.x = Math.PI / 2; body.add(subRim);
      }
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 + .2, rr = R * (1.15 + (i % 2) * .35);
        const sac = mesh(new THREE.SphereGeometry(R * .095, 8, 5), i % 3 ? gillMat : capMat2, Math.sin(a) * rr, R * 1.79, Math.cos(a) * rr, 1, 1.05, 1);
        body.add(sac);
      }
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + .3;
        const tendril = new THREE.Group(); tendril.position.set(Math.sin(a) * R * .32, R * .28, Math.cos(a) * R * .32); tendril.rotation.y = a; tendril.rotation.z = Math.sin(a) * .64;
        tendril.add(mesh(new THREE.CylinderGeometry(R * .055, R * .085, R * .9, 6), rootMat, 0, R * .35, R * .42, 1, 1, 1)).rotation.x = .72;
        tendril.add(mesh(new THREE.SphereGeometry(R * .11, 8, 5), rootMat, 0, R * .66, R * .74, 1, .7, 1));
        body.add(tendril); refs.limbs.push(tendril);
      }
      body.add(mesh(new THREE.SphereGeometry(R * 1.2, 14, 5), moss, R * .68, R * 2.12, R * .25, .9, .12, .7));
      body.add(mesh(new THREE.SphereGeometry(R * .8, 12, 5), moss, -R * 1.05, R * 1.83, -R * .22, .85, .18, 1));
      const crown = mesh(new THREE.TorusGeometry(R * .42, R * .035, 6, 16), naturalMat('metal', '#8b7553', null, .45, .55), 0, R * 2.95, 0, 1, 1, 1); crown.rotation.x = Math.PI / 2; body.add(crown);
      const shadow = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), basicMat('#010a08', .38));
      shadow.position.y = .006; shadow.scale.set(R * 1.95, .006, R * 1.55); grp.add(shadow); refs.shadow = shadow;
      grp.userData = { refs, kind: k, bob: 0 };
      return grp;
    }

    makeEnemy(e) {
      // v4.9 ModelFactory：按种类拆分身体 / 翼 / 足 / 盾 / 菌盖 / 光环；共享缓存几何与材质，程序化动画。
      const grp = new THREE.Group(), R = e.r * S, k = e.kind, boss = !!e.boss;
      const mat = this.enemyMaterial(e), refs = { body: null, bodyBaseY: 0, limbs: [], wings: [], aura: null, shield: null, hat: null };
      const add = (key, x, y, z, sx, sy, sz, material, rx, ry, rz) => {
        const m = new THREE.Mesh(this.enemyGeoFor(key), material || mat);
        m.position.set(x, y, z); m.scale.set(sx, sy, sz == null ? sx : sz);
        if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
        grp.add(m); return m;
      };
      const eyeMat = basicMat(boss ? '#ffe27a' : '#fff5c8', 1);
      let bodyKey = 'n_dodeca', bx = R * 1.05, by = R * 1.05, bz = R * 1.0, bodyY = R * 1.05;
      const moth = k === 'hopper' || k === 'moth_dancer' || k === 'starfall_moth' || k === 'tide_skater' || k === 'shade_moth';
      const crawler = k === 'crawler' || k === 'burrow_maw' || k === 'splitter' || k === 'splitlet' || k === 'thunder_beetle';
      const flower = k === 'spitter' || k === 'briar_binder' || k === 'drift' || k === 'fork_spore';
      const shroom = k === 'shaman' || k === 'spore_abbess';
      if (moth) { bodyKey = 'n_cone'; bx = R * .82; by = R * 1.5; bz = R * .72; bodyY = R * 1.0; }
      else if (crawler) { bodyKey = 'n_ico'; bx = R * 1.05; by = R * .78; bz = R * 1.3; bodyY = R * .8; }
      else if (flower) { bodyKey = 'n_octa'; bx = R * .95; by = R * 1.2; bz = R * .95; bodyY = R * .95; }
      else if (k === 'bomber') { bodyKey = 'n_sphere'; bx = R * 1.1; by = R * 1.05; bz = R * 1.1; bodyY = R * 1.0; }
      else if (k === 'prism_lizard' || k === 'shieldbug') { bodyKey = 'n_dodeca'; bx = R * 1.08; by = R * .95; bz = R * 1.05; bodyY = R * .95; }
      else if (boss) { bodyKey = 'n_dodeca1'; bx = R * 1.18; by = R * 1.16; bz = R * 1.12; bodyY = R * 1.1; }
      let body = add(bodyKey, 0, bodyY, 0, bx, by, bz, mat);
      if (shroom) {
        body.scale.set(R * .72, R * 1.15, R * .72); body.position.y = R * .9;
        const hat = add('n_cap', 0, R * 1.55, 0, R * 1.25, R * .78, R * 1.25, lamMat(k === 'spore_abbess' ? '#e2b5f0' : '#b7dba2', '#7a5fae'));
        refs.hat = hat;
      }
      refs.body = body; refs.bodyBaseY = body.position.y;
      // 眼睛与标志性特征
      const eyeY = shroom ? R * 1.08 : (moth ? R * 1.15 : bodyY + R * .2);
      for (const sx of [-1, 1]) add('n_sphere', sx * R * .32, eyeY, -bz * .83, R * .155, R * .155, R * .12, eyeMat);
      // 3D 敌人也需要瞳孔与高光：否则两只纯亮色球会显得空洞，且和 2D 大黑瞳不统一。
      const pupilMat = basicMat('#12171d', 1), eyeGlintMat = basicMat('#ffffff', 1);
      refs.glints = [];
      for (const sx of [-1, 1]) {
        add('n_sphere', sx * R * .32, eyeY, -bz * .83 - R * .105, R * .075, R * .09, R * .05, pupilMat);
        const gl = add('n_sphere', sx * R * .32 - R * .025, eyeY + R * .03, -bz * .83 - R * .155, R * .022, R * .022, R * .02, eyeGlintMat);
        refs.glints.push(gl);
      }
      if (crawler) {
        for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) {
          const l = add('n_cyl', sx * R * .92, R * .28, (i - 1) * R * .48, R * .12, R * .55, R * .12, mat, 0, 0, sx * .85);
          refs.limbs.push(l);
        }
        for (const sx of [-1, 1]) add('n_cone', sx * R * .26, R * 1.55, -R * .85, R * .07, R * .42, R * .07, eyeMat, -0.35, 0, sx * .3);
      }
      if (moth) {
        const wingMat = lamMat(k === 'moth_dancer' ? '#ffd1f2' : (k === 'starfall_moth' ? '#fff0b1' : (e.def.color || '#9de8c0')), k === 'starfall_moth' ? '#ffe27a' : null);
        for (const sx of [-1, 1]) {
          const w = add('n_octa', sx * R * 1.05, R * 1.25, R * .15, R * .75, R * 1.0, R * .16, wingMat, 0, 0, sx * .62);
          refs.wings.push({ mesh: w, baseZ: sx * .62, side: sx });
        }
      }
      if (k === 'roller' || k === 'cinder_ram') {
        add('n_torus', 0, bodyY, 0, R * 1.05, R * 1.05, R * 1.05, basicMat('#ffd58a', .5), Math.PI / 2, 0, 0);
        if (k === 'cinder_ram') add('n_cone', 0, R * .85, -R * 1.15, R * .26, R * .62, R * .26, lamMat('#ffd27c', '#ff9b61'), -Math.PI / 2, 0, 0);
      }
      if (k === 'bomber') {
        add('n_cone', R * .18, R * 2.05, R * .05, R * .12, R * .42, R * .12, lamMat('#9b6a48', '#ffb86a'), 0, 0, -.25);
        add('n_sphere', R * .25, R * 2.25, R * .05, R * .16, R * .16, R * .16, basicMat('#ffe7a0', 1));
      }
      if (k === 'thunder_beetle') add('n_sphere', 0, R * 1.42, -R * 0.15, R * 0.42, R * 0.32, R * 0.42, basicMat('#ffe98a', 0.9));
      if (k === 'fork_spore') { for (let i = -1; i <= 1; i++) add('n_cone', i * R * 0.36, R * 1.55, -R * 0.7, R * 0.12, R * 0.34, R * 0.12, lamMat('#ffd27a', '#ffb65e')); }
      if (k === 'shieldbug' || k === 'prism_lizard') {
        const sh = add('n_octa', 0, R * 1.02, -R * .82, R * .88, R * 1.15, R * .22, lamMat(k === 'prism_lizard' ? '#b7f6ee' : '#c8f3de', '#80d7db'));
        refs.shield = sh;
      }
      if (flower || k === 'drift') {
        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4 + .4;
          const petal = add('n_cone', Math.cos(a) * R * .72, R * 1.35, Math.sin(a) * R * .72, R * .22, R * .4, R * .22, lamMat(k === 'briar_binder' ? '#a4e8ae' : k === 'drift' ? '#d5bdff' : '#e5b8f2', e.def.color), 0, 0, Math.cos(a) * -.45);
          refs.limbs.push(petal);
        }
        if (k === 'drift') for (let i = 0; i < 4; i++) refs.limbs.push(add('n_cone', (i - 1.5) * R * .25, R * .25, R * .25, R * .09, R * .7, R * .09, basicMat('#e7d8ff', .65)));
      }
      if (k === 'splitter' || k === 'splitlet') add('n_sphere', 0, bodyY, -R * .86, R * .30, R * .30, R * .2, basicMat('#fff0ff', .92));
      if (boss) {
        if (k === 'boss_mother_umbrella') {
          add('n_cap', 0, R * 1.85, 0, R * 1.55, R * .9, R * 1.55, lamMat('#e2b5f0', '#b27be0'));
          for (let i = 0; i < 5; i++) { const a = i * TAU / 5; add('n_sphere', Math.cos(a) * R * .9, R * 2.26, Math.sin(a) * R * .62, R * .15, R * .12, R * .15, basicMat('#f6e5ff', .95)); }
        } else {
          const wingMat = lamMat(e.def.color || '#b98752', '#6b4e3d');
          for (const sx of [-1, 1]) refs.wings.push({ mesh: add('n_octa', sx * R * 1.35, R * 1.7, R * .15, R * .7, R * 1.35, R * .22, wingMat, 0, 0, sx * -.55), baseZ: sx * -.55, side: sx });
        }
        if (k === 'boss_cinder_rhino') add('n_cone', 0, R * 1.08, -R * 1.35, R * .4, R * .9, R * .4, lamMat('#ffe077', '#ff9b61'), -Math.PI / 2, 0, 0);
        if (k === 'boss_mirage_mother') {
          for (let i = 0; i < 2; i++) { const ring = add('n_torus', 0, R * (1.5 + i * .24), 0, R * (1.45 - i * .22), R * (1.45 - i * .22), R * 1.2, basicMat(i ? '#c9a5ff' : '#a9e7ff', .55), Math.PI / 2 + i * .2, 0, i * .3); refs.limbs.push(ring); }
        }
        if (k === 'boss_star_moth') { add('n_octa', 0, R * 1.25, -R * .78, R * .5, R * .7, R * .35, basicMat('#ffe58a', .95)); }
        if (k === 'boss_final') for (const sx of [-1, 1]) add('n_cone', sx * R * .57, R * 2.2, 0, R * .15, R * .75, R * .15, lamMat('#4b2b3d', '#ff947a'), 0, 0, sx * -.35);
      }
      if (e.elite || boss) {
        const crownMat = lamMat(boss ? '#e7a84b' : '#ffd36f', '#ffbb4a');
        for (let i = -1; i <= 1; i++) add('n_cone', i * R * .34, R * (boss ? 2.35 : 1.78), 0, R * .14, R * (boss ? .55 : .38), R * .14, crownMat);
        refs.aura = add('n_torus', 0, R * .08, 0, R * 1.45, R * 1.45, R * 1.45, basicMat('#ffd56e', .58), Math.PI / 2, 0, 0);
      }
      // v4.15 第三遍外显：脚下接触影 + 随呼吸明灭的胸核，精英/首领更醒目。
      const shadow = add('n_sphere', 0, .006, 0, R * 1.38, .006, R * 1.08, basicMat('#010b0a', .34));
      refs.shadow = shadow;
      const core = add('n_sphere', 0, bodyY + R * .07, -R * .78, R * (boss ? .27 : .16), R * (boss ? .27 : .16), R * .14, basicMat(boss ? '#fff0a8' : '#ffefbd', .9));
      refs.core = core;
      // 精英词缀外显：甲化=银甲片 / 疾风=风环 / 腐孢=绿囊 / 唤群=号角 / 雷引=电环
      if (e.elite && e.affix) {
        const af = B.ELITE_AFFIXES && B.ELITE_AFFIXES[e.affix];
        const ac = af ? af.color : '#ffd56e';
        if (e.affix === 'armored') for (const sx of [-1, 1]) add('n_box', sx * R * .68, bodyY + R * .35, R * .12, R * .36, R * .7, R * .95, lamMat('#bfd5d1', '#d7ffff'), 0, 0, sx * -.2);
        if (e.affix === 'gale') add('n_torus', 0, R * 2.05, R * .1, R * .9, R * .9, R * .9, basicMat(ac, .75), Math.PI / 2, 0, 0);
        if (e.affix === 'blight') add('n_sphere', 0, R * 2.0, R * .1, R * .36, R * .28, R * .36, lamMat('#b9f58b', '#8edc78'));
        if (e.affix === 'caller') add('n_cone', 0, R * 2.15, R * .05, R * .16, R * .5, R * .16, basicMat(ac, .95), 0, 0, .25);
        if (e.affix === 'storm') add('n_torus', 0, R * 2.05, 0, R * .62, R * .62, R * .62, basicMat(ac, .8), 0, 0, .4);
      }
      grp.userData = { refs, kind: k, bob: (e.uid % 10) * 0.3 };
      return grp;
    }
    syncEnemies(now, run) {
      const seen = new Set();
      const p = run.player;
      for (const e of this.game.enemies) {
        if (e.dead || e.spawnT > 0) continue;
        seen.add(e.uid);
        let ent = this.enemyMap.get(e.uid);
        if (!ent) { const group = this.makeEnemy(e); this.dynamicGroup.add(group); ent = { group, kind: e.kind }; this.enemyMap.set(e.uid, ent); }
        const g = ent.group, refs = g.userData.refs, t = now * 2.2 + e.seed;
        g.position.set(X3(e.x), Math.sin(now * 2.2 + e.uid) * 0.04 * (e.boss ? 0.5 : 1), Z3(e.y));
        g.rotation.y = Math.atan2(-(p.x - e.x), -(p.y - e.y));
        if (refs) {
          if (refs.body) {
            refs.body.position.y = refs.bodyBaseY + Math.sin(t * 1.4) * (e.boss ? .025 : .035) * e.r * S;
            refs.body.rotation.z = (e.chargeState === 1 ? -.10 : Math.sin(t * 1.6) * (e.kind === 'bomber' ? .09 : .035));
            refs.body.rotation.x = (e.ability === 'roller' && e.chargeState === 1 ? .12 : 0);
          }
          for (let i = 0; i < refs.wings.length; i++) {
            const w = refs.wings[i], flap = Math.sin(now * (e.kind === 'starfall_moth' || e.kind === 'boss_star_moth' ? 5.2 : 8) + i * 1.2) * (e.kind === 'boss_star_moth' ? .25 : .38);
            w.mesh.rotation.z = w.baseZ + w.side * flap;
          }
          for (let i = 0; i < refs.limbs.length; i++) {
            const l = refs.limbs[i];
            l.rotation.x = Math.sin(now * (e.ability === 'roller' && e.chargeState === 2 ? 15 : 7) + i * 1.6) * .26;
            if (e.kind === 'boss_mirage_mother') l.rotation.z += 0.01;
          }
          if (refs.aura) refs.aura.rotation.z = now * .65;
          if (refs.shield) refs.shield.position.z = -e.r * S * (.82 + (e.ability === 'shield' ? .06 : 0));
          // v4.14 第二遍动作：施法前摇仰身、眩晕摇晃、Boss 阶段光环呼吸；远处隐藏小部件做 LOD。
          const castWind = e.castT > 0 ? Math.sin(Math.min(1, e.castT * 1.8) * Math.PI) : 0;
          if (castWind > 0) { g.rotation.x = -castWind * .09; g.position.y += castWind * .025; }
          else g.rotation.x = 0;
          g.rotation.z = (e.stun || 0) > 0 ? Math.sin(now * 10 + e.uid) * .09 : 0;
          // v4.16：冲锋类敌人显式前摇/突进姿态；施法时胸核转暖并增亮。
          const cs = e.chargeState || 0;
          if (cs === 1) { g.rotation.x = .13 + Math.sin(now * 28 + e.uid) * .018; g.position.y -= .025; }
          else if (cs === 2) { g.rotation.x = .23; g.rotation.z = Math.sin(now * 19 + e.uid) * .045; g.position.y += .02; }
          if (refs.aura) refs.aura.material.opacity = .46 + .12 * Math.sin(now * 3 + e.uid) + (e.boss ? Math.min(.18, ((e.phase || 1) - 1) * .07) : 0);
          const far = !e.boss && Math.hypot(e.x - p.x, e.y - p.y) > 640;
          if (refs.core) {
            refs.core.material.opacity = .56 + .32 * Math.sin(now * 4.4 + e.uid * 1.7) + (e.castT > 0 ? .16 : 0);
            refs.core.material.color.set(e.castT > 0 ? '#ffa66b' : (cs ? '#ffe27a' : '#ffefbd'));
            refs.core.visible = !far || e.elite || e.boss;
          }
          if (refs.shadow) { const R = e.r * S; refs.shadow.scale.set(R * (1.3 + .04 * Math.sin(now * 2 + e.uid)), .006, R * 1.03); }
          for (const w of refs.wings) w.mesh.visible = !far;
          for (const l of refs.limbs) l.visible = !far || refs.limbs.length < 6;
          if (refs.glints) for (const gl of refs.glints) gl.visible = !far;
          if (refs.shield) refs.shield.visible = !far;
        }
        const shell = e.shellTime > 0 ? 1 + Math.sin(now * 9) * .02 : 1;
        const hit = 1 + Math.min(0.18, (e.hitFlash || 0) * 0.9);
        g.scale.setScalar(shell * hit);
      }
      for (const [uid, ent] of this.enemyMap) {
        if (seen.has(uid)) continue;
        this.dynamicGroup.remove(ent.group); disposeObject(ent.group); this.enemyMap.delete(uid);
      }
    }

    syncWorld(force) {
      const g = this.game, run = g.run;
      if (!run) return;
      // v4.9：世界按 biome 缓存，不再每波重建；切图/重新进入由 force 或 biome 变化触发。
      if (force || !this.scene || this.builtBiome !== (g.biome || run.mapId)) this.makeWorld();
      for (const entry of this.propMap.values()) entry.group.visible = !entry.ob.dead;
    }

    ensureDiscs(pool, count) {
      while (pool.length < count) {
        const group = new THREE.Group();
        const fillMat = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
        const ringMat = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
        const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 32), fillMat);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 36), ringMat);
        group.add(fill, ring);
        group.rotation.x = -Math.PI / 2;
        group.userData = { fill, ring };
        this.dynamicGroup.add(group);
        pool.push({ group, fill, ring });
      }
    }
    syncDiscs(pool, items, optsFn) {
      this.ensureDiscs(pool, items.length);
      for (let i = 0; i < pool.length; i++) {
        const entry = pool[i];
        if (i >= items.length) { entry.group.visible = false; continue; }
        const o = optsFn(items[i], i);
        entry.group.visible = !!o;
        if (!o) continue;
        entry.group.position.x = X3(o.x); entry.group.position.y = o.height == null ? 0.045 : o.height; entry.group.position.z = Z3(o.z);
        entry.group.scale.setScalar((o.r || 1) * S);
        entry.fill.material.color.set(o.color || '#9de8c0'); entry.fill.material.opacity = o.fill == null ? 0.1 : o.fill;
        entry.ring.material.color.set(o.color || '#9de8c0'); entry.ring.material.opacity = o.ring == null ? 0.6 : o.ring;
        entry.fill.visible = o.fill !== 0; entry.ring.visible = o.ring !== 0;
      }
    }
    syncGroundEffects(now) {
      const g = this.game;
      this.syncDiscs(this.hazardMeshes, g.hazards || [], h => {
        const active = h.t >= h.warn;
        const fade = active ? clamp((h.warn + h.dur - h.t) / 0.3, 0, 1) : 1;
        const pulse = 0.5 + 0.5 * Math.sin(now * 8 + (h.seed || 0) * 3);
        return {
          x: h.x, z: h.y, r: h.r, color: h.color || '#ffb16e',
          fill: active ? 0.12 * fade : (0.035 + pulse * 0.04),
          ring: active ? 0.55 * fade : (0.5 + pulse * 0.28), height: 0.05
        };
      });
      const zones = (g.zones || []).filter(z => z.type !== 'toxin' || true);
      this.syncDiscs(this.zoneMeshes, zones, z => {
        const fade = Math.min(1, z.life / 0.5);
        const active = z.type === 'lotus' || z.type === 'dew';
        return {
          x: z.x, z: z.y, r: z.r, color: z.color || (z.type === 'dew' ? '#ffe293' : (z.type === 'lotus' ? '#8fe3cc' : '#a6e66e')),
          fill: (z.type === 'dew' || z.type === 'lotus' ? 0.16 : 0.09) * fade,
          ring: (active ? 0.65 : 0.42) * fade, height: 0.055
        };
      });
      this.syncDiscs(this.mineMeshes, g.mines || [], m => ({
        x: m.x, z: m.y, r: m.r, color: m.color || '#b99be8',
        fill: (m.arm <= 0 ? 0.1 : 0.035), ring: m.arm <= 0 ? 0.65 : 0.35, height: 0.06
      }));
    }

    cloudFrom(cloud, list, mapFn) {
      const pos = [], col = [];
      for (const it of list) {
        const p = mapFn(it); if (!p) continue;
        pos.push(p.x, p.y, p.z);
        tmpColor.set(p.color || '#ffffff');
        col.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
      this.setCloud(cloud, pos, col);
    }
    syncClouds(now) {
      const g = this.game, run = g.run;
      this.cloudFrom(this.playerCloud, g.projectiles || [], pr => {
        if (pr.dead) return null;
        const h = pr.kind === 'lob' ? 0.25 + (pr.z || 0) * S : (pr.kind === 'tumble' ? 0.35 : 0.72);
        return { x: X3(pr.x), y: h, z: Z3(pr.y), color: pr.color || '#fff' };
      });
      this.cloudFrom(this.enemyCloud, g.eProjectiles || [], b => ({ x: X3(b.x), y: 0.75, z: Z3(b.y), color: b.color || '#ff9a86' }));
      this.cloudFrom(this.pickupCloud, g.pickups || [], pk => ({
        x: X3(pk.x), y: 0.28 + Math.sin(now * 2.5 + (pk.x || 0) * 0.02) * 0.05, z: Z3(pk.y),
        color: pk.type === 'gold' ? '#ffe07a' : (pk.type === 'crystal' ? '#9deaff' : '#b6ffd0')
      }));
      this.cloudFrom(this.particleCloud, g.particles || [], p => ({
        x: X3(p.x), y: 0.2 + Math.min(3.0, (p.y || 0) * 0.012 + (p.size || 2) * 0.015), z: Z3(p.y), color: p.color || '#fff'
      }));
      const fx = [];
      for (const s of (run.summons || [])) fx.push({ x: X3(s.x), y: 0.85, z: Z3(s.y), color: '#d8ff9c' });
      for (const t of (g.tethers || [])) {
        const a = g.enemies.find(e => e.uid === t.a && !e.dead), b = g.enemies.find(e => e.uid === t.b && !e.dead);
        if (!a || !b) continue;
        for (let i = 0; i <= 4; i++) { const k = i / 4; fx.push({ x: X3(a.x + (b.x - a.x) * k), y: 0.75 + Math.sin(k * Math.PI) * 0.3, z: Z3(a.y + (b.y - a.y) * k), color: t.color || '#9ff4dc' }); }
      }
      this.setCloud(this.effectCloud, fx.flatMap(p => [p.x, p.y, p.z]), fx.flatMap(p => { tmpColor.set(p.color); return [tmpColor.r, tmpColor.g, tmpColor.b]; }));
      // 萤火：缓慢漂浮，呼应原版主视觉
      const arr = this.atmo.geometry.attributes.position.array;
      for (let i = 0; i < this.atmoBase.length; i++) {
        const a = this.atmoBase[i];
        arr[i * 3] = a.x + Math.sin(now * a.sp + a.ph) * 0.75;
        arr[i * 3 + 1] = a.y + Math.sin(now * a.sp * 0.7 + a.ph) * 0.22;
        arr[i * 3 + 2] = a.z + Math.cos(now * a.sp * 0.8 + a.ph) * 0.5;
      }
      this.atmo.geometry.attributes.position.needsUpdate = true;
      this.atmo.material.opacity = 0.58 + Math.sin(now * 1.3) * 0.12;
    }

    syncSummons(now) {
      const run = this.game.run;
      if (!this.summonMeshes) this.summonMeshes = [];
      for (let i = 0; i < 2; i++) {
        if (!this.summonMeshes[i]) {
          const grp = new THREE.Group();
          grp.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.75, 6), lamMat('#b9e080'), 0, 0.48, 0));
          grp.add(mesh(new THREE.ConeGeometry(0.22, 0.5, 6), lamMat('#d8f59c'), 0, 0.95, 0));
          grp.add(mesh(new THREE.SphereGeometry(0.09, 6, 4), basicMat('#fffaaf', 1), -0.08, 0.68, -0.06));
          grp.add(mesh(new THREE.SphereGeometry(0.09, 6, 4), basicMat('#fffaaf', 1), 0.08, 0.68, -0.06));
          grp.visible = false; this.dynamicGroup.add(grp); this.summonMeshes[i] = grp;
        }
      }
      const list = run.summons || [];
      for (let i = 0; i < this.summonMeshes.length; i++) {
        const grp = this.summonMeshes[i];
        if (!list[i]) { grp.visible = false; continue; }
        grp.visible = true; grp.position.set(X3(list[i].x), Math.sin(now * 2.2 + list[i].phase) * 0.04, Z3(list[i].y));
        grp.scale.setScalar(Math.min(1, list[i].life / 0.5) * 0.72);
      }
    }
    syncWeaponModel(now) {
      const run = this.game.run, inv = run && run.inventory;
      if (!inv || !inv.length) { this.weaponGroup.visible = false; return; }
      const sel = Math.max(0, Math.min(inv.length - 1, run.selectedWeapon || 0));
      const w = inv[sel] || inv[0], def = B.WEAPON_BY_ID[w.id];
      if (!def) { this.weaponGroup.visible = false; return; }
      const key = def.id + ':' + (w.tier || 0) + ':' + (run.character.palette.body || '');
      if (this._viewWeapon !== key) {
        this._viewWeapon = key;
        this._weaponSwitchAt = now;
        while (this.weaponGroup.children.length) { const c = this.weaponGroup.children.pop(); disposeObject(c); }
        const color = def.color || '#9cffd4';
        const bodyMat = lamMat(run.character.palette.body || '#7ce6a0');
        this.weaponGroup.add(mesh(new THREE.SphereGeometry(0.13, 8, 6), bodyMat, 0, 0, 0, 1.3, 1.0, 0.8));
        this.weaponGroup.add(mesh(new THREE.CylinderGeometry(0.026, 0.036, 0.42, 6), bodyMat, -0.04, 0.08, 0.16)).rotation.x = -0.8;
        let m;
        if (def.type === 'melee') {
          m = mesh(new THREE.BoxGeometry(0.055, 0.08, 0.82), lamMat(color, color), 0.02, 0.04, -0.23);
          this.weaponGroup.add(m);
          this.weaponGroup.add(mesh(new THREE.ConeGeometry(0.075, 0.22, 4), lamMat('#d7ffe8'), 0.02, 0.04, -0.74)).rotation.x = -Math.PI / 2;
          this.weaponGroup.add(mesh(new THREE.BoxGeometry(0.16, 0.05, 0.06), lamMat('#d6a267'), 0.02, 0.04, -0.33));
        } else if (def.type === 'aura' || def.type === 'orbit') {
          m = mesh(new THREE.TorusGeometry(0.23, 0.038, 6, 18), lamMat(color, color), 0.01, 0.13, -0.08);
          this.weaponGroup.add(m);
          this.weaponGroup.add(mesh(new THREE.SphereGeometry(0.075, 6, 4), basicMat('#fff1a8', 0.95), 0.01, 0.13, -0.08));
        } else {
          m = mesh(new THREE.CylinderGeometry(0.05, 0.085, 0.92, 7), lamMat(color, color), 0.01, 0.06, -0.26);
          m.rotation.x = Math.PI / 2;
          this.weaponGroup.add(m);
          this.weaponGroup.add(mesh(new THREE.SphereGeometry(0.07, 6, 4), basicMat('#fff1a8', 0.95), 0.01, 0.06, -0.75));
          this.weaponGroup.add(mesh(new THREE.TorusGeometry(0.14, 0.025, 5, 12), lamMat('#c9ff9a'), 0.13, 0.13, -0.18)).rotation.y = 0.6;
        }
        // v4.12 3D-A：10 类代表武器的第一人称专属剪影（弓/杖/弩/盾/重锤/铜锣等不再同形）。
        const acMat = lamMat(def.color || '#9cffd4', def.color || '#9cffd4');
        if (def.id === 'lotus_arc' || def.id === 'aurora_bow') {
          this.weaponGroup.add(mesh(new THREE.TorusGeometry(0.2, 0.03, 5, 16, Math.PI * 1.25), acMat, 0.01, 0.02, -0.43)).rotation.z = 1.2;
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), lamMat('#e7ffd5'), 0.06, 0.02, -0.43, 1, 1, 1)).rotation.z = .16;
        } else if (def.id === 'fire_staff' || def.id === 'thunder_staff') {
          const isFire = def.id === 'fire_staff';
          const shaft = mesh(new THREE.CylinderGeometry(.033, .047, 1.04, 8), naturalMat('wood', '#6d5137', null, .83, .02), .02, .02, -.22, 1, 1, 1); shaft.rotation.x = Math.PI / 2; this.weaponGroup.add(shaft);
          for (let bi = 0; bi < 4; bi++) {
            const bind = mesh(new THREE.TorusGeometry(.044, .009, 6, 12), naturalMat('metal', '#8a785b', null, .5, .5), .02, .02, -.48 + bi * .18, 1, 1, 1);
            bind.rotation.x = 0; bind.rotation.y = Math.PI / 2; this.weaponGroup.add(bind);
          }
          this.weaponGroup.add(mesh(new THREE.SphereGeometry(.05, 10, 7), naturalMat('wood', '#5d4831', null, .86, .01), -.025, .045, -.25, 1, 1.35, 1));
          const bowl = mesh(new THREE.ConeGeometry(.11, .17, 14, 1, true), naturalMat('cap', isFire ? '#9e8059' : '#879a9c', null, .78, .01), .02, .095, -.74, 1, 1, 1);
          bowl.rotation.x = Math.PI; this.weaponGroup.add(bowl);
          const bowlRim = mesh(new THREE.TorusGeometry(.105, .012, 6, 16), naturalMat('metal', '#887354', null, .48, .55), .02, .098, -.74, 1, 1, 1); bowlRim.rotation.x = Math.PI / 2; this.weaponGroup.add(bowlRim);
          const lamp = mesh(new THREE.SphereGeometry(.064, 12, 9), naturalMat('cap', isFire ? '#c6a672' : '#b0ccd0', isFire ? '#a56f34' : '#6b99a6', .56, .01), .02, .06, -.74, 1, 1.08, 1);
          this.weaponGroup.add(lamp);
          for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + .25; const frond = mesh(new THREE.ConeGeometry(.014, .095, 4), naturalMat('cap', isFire ? '#8d7251' : '#8ca5a7', null, .9, .01), .02 + Math.cos(a) * .086, .085 + Math.sin(a) * .03, -.74 + Math.sin(a) * .04, 1, 1, 1); frond.rotation.z = Math.cos(a) * .8; this.weaponGroup.add(frond); }
        } else if (def.id === 'thunder_crossbow' || def.id === 'star_fern_ballista') {
          this.weaponGroup.add(mesh(new THREE.BoxGeometry(0.12, 0.08, 0.56), lamMat('#8b5b40'), 0.02, 0.02, -0.38, 1, 1, 1));
          for (const sx of [-1, 1]) this.weaponGroup.add(mesh(new THREE.ConeGeometry(0.045, 0.4, 4), acMat, 0.02 + sx * .14, .03, -.54, 1, 1, 1)).rotation.z = sx * .82;
        } else if (def.id === 'mirror_shield') {
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.24, .24, .035, 14), lamMat('#91e6e0', '#aeefff'), .02, .01, -.52, 1, 1, 1)).rotation.x = Math.PI / 2;
          this.weaponGroup.add(mesh(new THREE.TorusGeometry(.24, .025, 5, 16), lamMat('#ffe39a'), .02, .01, -.53, 1, 1, 1));
        } else if (def.id === 'stone_hammer') {
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.035, .045, .78, 6), lamMat('#9a7450'), .02, .04, -.22, 1, 1, 1)).rotation.x = Math.PI / 2;
          this.weaponGroup.add(mesh(new THREE.DodecahedronGeometry(.17, 0), lamMat('#aab8b1'), .02, .04, -.7, 1.15, 1.0, .85));
        } else if (def.id === 'bronze_gong') {
          this.weaponGroup.add(mesh(new THREE.TorusGeometry(.24, .045, 6, 18), lamMat('#ffd582', '#d69a50'), .01, .1, -.2, 1, 1, 1));
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.2, .2, .045, 14), lamMat('#a66d48'), .01, .1, -.2, 1, 1, 1)).rotation.x = Math.PI / 2;
        } else if (def.id === 'bamboo_repeater') {
          for (let i = 0; i < 3; i++) this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.04, .05, .68, 6), lamMat('#86d397', '#aef0a9'), -.05 + i * .055, .07, -.34, 1, 1, 1)).rotation.x = Math.PI / 2;
        } else if (def.id === 'golden_dew') {
          this.weaponGroup.add(mesh(new THREE.BoxGeometry(.22, .2, .26), lamMat('#ffd98a', '#b98945'), .01, .05, -.2, 1, 1, 1));
          this.weaponGroup.add(mesh(new THREE.ConeGeometry(.07, .35, 7), lamMat('#ffefc1', '#ffe4a3'), .15, .07, -.36, 1, 1, 1)).rotation.z = -Math.PI / 2;
        } else if (def.id === 'amber_cocoon') {
          this.weaponGroup.add(mesh(new THREE.SphereGeometry(.17, 9, 6), basicMat('#ffd67a', .85), .01, .05, -.38, 1, 1.15, 1.05));
          this.weaponGroup.add(mesh(new THREE.TorusGeometry(.18, .028, 5, 15), lamMat('#a96d37'), .01, .05, -.38, 1, 1, 1)).rotation.x = Math.PI / 2;
        } else if (def.id === 'star_gun') {
          this.weaponGroup.add(mesh(new THREE.OctahedronGeometry(.07, 0), basicMat('#fff0a3', .95), .01, .06, -.74, 1, 1, 1));
        } else if (def.id === 'sling_shot') {
          for (const sx of [-1, 1]) this.weaponGroup.add(mesh(new THREE.ConeGeometry(.035, .34, 5), lamMat('#d9aa6a'), .01 + sx * .11, .12, -.3, 1, 1, 1)).rotation.z = sx * .65;
          this.weaponGroup.add(mesh(new THREE.TorusGeometry(.12, .02, 5, 12), lamMat('#b08050'), .01, .12, -.25, 1, 1, 1)).rotation.x = 1.1;
        } else if (def.id === 'spore_spray') {
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.085, .11, .5, 8), lamMat('#8fcf7e'), .01, .06, -.3, 1, 1, 1)).rotation.x = Math.PI / 2;
          for (let i = -1; i <= 1; i++) this.weaponGroup.add(mesh(new THREE.TorusGeometry(.115, .016, 4, 12), lamMat('#d3f6b0'), .01, .06 + i * .07, -.56, 1, 1, 1));
        } else if (def.id === 'frost_needle') {
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.022, .03, 1.0, 5), lamMat('#aeeeff', '#9feaff'), .01, .06, -.3, 1, 1, 1)).rotation.x = Math.PI / 2;
          this.weaponGroup.add(mesh(new THREE.ConeGeometry(.05, .26, 4), basicMat('#dffaff', .95), .01, .06, -.84, 1, 1, 1)).rotation.x = -Math.PI / 2;
        } else if (def.id === 'seed_bomb') {
          this.weaponGroup.add(mesh(new THREE.SphereGeometry(.16, 8, 6), lamMat('#d9905c', '#b55a3e'), .01, .07, -.15, 1, 1, 1));
          this.weaponGroup.add(mesh(new THREE.ConeGeometry(.04, .2, 5), lamMat('#6fa85f'), .06, .24, -.15, 1, 1, 1)).rotation.z = -.4;
        } else if (def.id === 'thorn_axe') {
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.03, .035, .92, 6), lamMat('#9a704a'), .01, .04, -.22, 1, 1, 1)).rotation.x = Math.PI / 2;
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.17, .24, .07, 5), lamMat('#a9e7a3', '#d1ffcc'), .02, .09, -.62, 1, 1, 1)).rotation.y = .5;
        } else if (def.id === 'thorn_dagger') {
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.035, .045, .26, 5), lamMat('#704f3a'), .02, .03, -.08, 1, 1, 1)).rotation.x = Math.PI / 2;
          this.weaponGroup.add(mesh(new THREE.ConeGeometry(.065, .5, 4), lamMat('#ffb5c8', '#ff8fa9'), .02, .03, -.42, 1, 1, 1)).rotation.x = -Math.PI / 2;
        } else if (def.id === 'long_spear') {
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.022, .027, 1.2, 5), lamMat('#d9c39a'), .02, .04, -.28, 1, 1, 1)).rotation.x = Math.PI / 2;
          this.weaponGroup.add(mesh(new THREE.ConeGeometry(.07, .28, 5), lamMat('#bff3bd', '#c7ffd3'), .02, .04, -.94, 1, 1, 1)).rotation.x = -Math.PI / 2;
        } else if (def.id === 'leaf_blade') {
          this.weaponGroup.add(mesh(new THREE.OctahedronGeometry(.22, 0), lamMat('#d7f4a0', '#a8db7a'), .01, .06, -.55, .8, .24, 1.35));
        } else if (def.id === 'orbit_blades') {
          for (const sx of [-1, 1]) this.weaponGroup.add(mesh(new THREE.TorusGeometry(.14, .018, 4, 12), lamMat('#c7ef8c', '#e4ffb4'), .01 + sx * .11, .15, -.25, 1, 1, 1));
        } else if (def.id === 'flame_bell') {
          this.weaponGroup.add(mesh(new THREE.ConeGeometry(.2, .34, 10), lamMat('#ffc468', '#ff8e58'), .01, .16, -.32, 1, 1, 1));
          this.weaponGroup.add(mesh(new THREE.SphereGeometry(.065, 7, 5), basicMat('#ffe799', .95), .01, .08, -.32, 1, 1, 1));
        } else if (def.id === 'spore_mortar') {
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.18, .12, .56, 9), lamMat('#9fae6a'), .01, .08, -.28, 1, 1, 1)).rotation.x = Math.PI / 2;
          this.weaponGroup.add(mesh(new THREE.TorusGeometry(.18, .035, 5, 14), lamMat('#d7e98a'), .01, .08, -.55, 1, 1, 1));
        } else if (def.id === 'void_orb') {
          this.weaponGroup.add(mesh(new THREE.SphereGeometry(.15, 9, 6), lamMat('#8457d8', '#b58cff'), .01, .12, -.18, 1, 1, 1));
          for (let i = 0; i < 2; i++) this.weaponGroup.add(mesh(new THREE.TorusGeometry(.21 + i * .04, .02, 4, 16), basicMat(i ? '#ffdf9f' : '#b99eff', .7), .01, .12, -.18, 1, 1, 1)).rotation.set(i ? 1.1 : .4, .5, 0);
        } else if (def.id === 'snare_seed') {
          this.weaponGroup.add(mesh(new THREE.SphereGeometry(.12, 8, 5), lamMat('#b7e78b', '#8dcc85'), .01, .08, -.2, 1, 1, 1));
          for (const sx of [-1, 1]) this.weaponGroup.add(mesh(new THREE.ConeGeometry(.04, .32, 4), lamMat('#6da870'), .01 + sx * .1, .02, -.38, 1, 1, 1)).rotation.z = sx * .6;
        } else if (def.id === 'star_scatter') {
          for (let i = 0; i < 4; i++) this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.042, .05, .7, 6), lamMat('#f59dbb', '#ffb8d2'), -.12 + i * .075, .06 + (i % 2) * .025, -.3, 1, 1, 1)).rotation.x = Math.PI / 2;
        } else if (def.id === 'gale_whip') {
          this.weaponGroup.add(mesh(new THREE.TorusGeometry(.25, .022, 4, 16), lamMat('#b2e69c'), .01, .12, -.3, 1, 1, 1)).rotation.y = 1.1;
          this.weaponGroup.add(mesh(new THREE.ConeGeometry(.05, .26, 4), lamMat('#e4ffc8', '#b5e28d'), .01, .12, -.58, 1, 1, 1)).rotation.x = -Math.PI / 2;
        } else if (def.id === 'amber_hive') {
          this.weaponGroup.add(mesh(new THREE.DodecahedronGeometry(.15, 0), lamMat('#e6ad55', '#ffd386'), .01, .08, -.25, 1.05, 1.05, 1.05));
          for (let i = 0; i < 3; i++) this.weaponGroup.add(mesh(new THREE.SphereGeometry(.035, 5, 4), basicMat('#ffe799', .9), -.1 + i * .085, .22, -.25, 1, 1, 1));
        } else if (def.id === 'mycelium_mine') {
          this.weaponGroup.add(mesh(new THREE.CylinderGeometry(.19, .19, .07, 10), lamMat('#b499e8', '#d9c1ff'), .01, .08, -.3, 1, 1, 1));
          for (let i = 0; i < 6; i++) { const a = i * TAU / 6; this.weaponGroup.add(mesh(new THREE.ConeGeometry(.03, .13, 4), lamMat('#d5ffbb'), .01 + Math.cos(a) * .18, .08 + Math.sin(a) * .18, -.3, 1, 1, 1)); }
        } else if (def.id === 'tumble_seed') {
          this.weaponGroup.add(mesh(new THREE.SphereGeometry(.15, 8, 6), lamMat('#c5df67', '#9fbb4f'), .01, .08, -.2, 1, 1, 1));
          for (let i = 0; i < 3; i++) this.weaponGroup.add(mesh(new THREE.ConeGeometry(.045, .19, 4), lamMat('#d9ff98'), -.1 + i * .1, .2, -.22, 1, 1, 1)).rotation.z = (i - 1) * .42;
        } else if (def.id === 'echo_shell') {
          this.weaponGroup.add(mesh(new THREE.SphereGeometry(.16, 9, 6), lamMat('#8fe4df', '#b2fff2'), .01, .08, -.25, 1, 1, .8));
          for (let i = 0; i < 2; i++) this.weaponGroup.add(mesh(new THREE.TorusGeometry(.17 + i * .04, .02, 4, 14), basicMat('#ffefb0', .7), .01, .1, -.36 - i * .04, 1, 1, 1)).rotation.x = .4;
        }
        // v4.4：同类型武器不再共用同一外形——按武器 id 给每把武器加专属的瞄具 / 刃饰 / 光环纹。
        const sig = [...def.id].reduce((a, c) => a + (c.charCodeAt(0) || 0), 0);
        const accentMat = lamMat(run.character.palette.accent || '#ffd36a', run.character.palette.accent || '#ffd36a');
        if (def.type === 'ranged') {
          this.weaponGroup.add(mesh(new THREE.TorusGeometry(0.046 + (sig % 3) * 0.008, 0.011, 5, 10), accentMat, 0.02, 0.105 + (sig % 2) * 0.018, -0.24));
          for (let i = 0; i < 2; i++) this.weaponGroup.add(mesh(new THREE.SphereGeometry(0.02, 5, 4), accentMat, 0.06 + i * 0.04, 0.055 + (sig % 4) * 0.008, -0.55 - i * 0.07));
        } else if (def.type === 'melee') {
          for (let i = 0; i < 2; i++) this.weaponGroup.add(mesh(new THREE.ConeGeometry(0.035 + (sig % 2) * 0.01, 0.18, 4), accentMat, 0.095 - i * 0.14, 0.045, -0.37)).rotation.x = Math.PI / 2;
        } else {
          this.weaponGroup.add(mesh(new THREE.TorusGeometry(0.17 + (sig % 3) * 0.018, 0.012, 5, 15), accentMat, 0.01, 0.09, -0.13)).rotation.x = 0.85;
          this.weaponGroup.add(mesh(new THREE.SphereGeometry(0.032, 6, 4), accentMat, 0.07, 0.19, -0.08));
        }
        // v3.6：第一人称视模不再只有武器——加上随角色配色的叶袖与托枪的小手，并把袖扣做成会发光的小露珠。
        const palette = run.character.palette || {};
        const sleeveMat = lamMat(palette.dark || '#347d70');
        const handMat = lamMat(palette.light || '#d7ffd9');
        const armL = mesh(new THREE.CylinderGeometry(0.04, 0.075, 0.42, 7), sleeveMat, -0.3, -0.39, -0.28, 1, 1, 0.8);
        armL.rotation.z = -0.65; armL.rotation.x = 1.15; this.weaponGroup.add(armL);
        const armR = mesh(new THREE.CylinderGeometry(0.035, 0.065, 0.36, 7), sleeveMat, 0.15, -0.36, -0.22, 1, 1, 0.8);
        armR.rotation.z = 0.42; armR.rotation.x = 1.1; this.weaponGroup.add(armR);
        this.weaponGroup.add(mesh(new THREE.SphereGeometry(0.085, 7, 5), handMat, -0.075, -0.08, 0.07, 1.15, 0.85, 1));
        this.weaponGroup.add(mesh(new THREE.SphereGeometry(0.07, 7, 5), handMat, 0.1, -0.09, 0.03, 1.1, 0.8, 1));
        // v4.14：握持手的拇指/指节与袖口亮扣，随武器后坐和挥击一起运动。
        this.weaponGroup.add(mesh(new THREE.SphereGeometry(.034, 6, 4), handMat, -.14, -.035, .03, 1.2, .85, 1));
        this.weaponGroup.add(mesh(new THREE.SphereGeometry(.03, 6, 4), handMat, .145, -.045, -.01, 1.15, .82, 1));
        for (let fi = 0; fi < 3; fi++) this.weaponGroup.add(mesh(new THREE.SphereGeometry(.019, 5, 4), handMat, -.075 + fi * .036, -.17, .1, 1, 1.25, 1));
        this.weaponGroup.add(mesh(new THREE.SphereGeometry(0.025, 5, 4), basicMat(palette.accent || '#ffd36a', 0.95), -0.2, -0.12, 0.1));
        this._weaponMuzzle = mesh(new THREE.SphereGeometry(1, 6, 4), basicMat('#fff3b8', .95), 0.01, 0.06, def.type === 'melee' ? -0.83 : -0.9, 1, 1, 1);
        this._weaponMuzzleBase = def.type === 'melee' ? .065 : .045;
        this._weaponRigDef = def;
        this._weaponAction = attackActionFor(def, w);
        if (w.tier > 0) {
          const tc = (B.TIERS[w.tier] && B.TIERS[w.tier].color) || def.color || '#ffe29a';
          this.weaponGroup.add(mesh(new THREE.TorusGeometry(.19 + w.tier * .025, .014, 5, 16), lamMat(tc, tc), 0, .06, -.14, 1, 1, 1));
          for (let ti = 0; ti < Math.min(4, w.tier + 1); ti++) this.weaponGroup.add(mesh(new THREE.SphereGeometry(.022, 5, 4), basicMat(tc, .9), .02 + (ti - 1) * .085, .16 + (ti % 2) * .035, -.12, 1, 1, 1));
        }
        this.weaponGroup.add(this._weaponMuzzle);
      }
      this.weaponGroup.visible = this.game.state === 'wave';
      const step = this.game.run.player.walkT || 0;
      const bob = Math.sin(step * 11) * 0.012;
      const flash = w.flash || 0;
      this.weaponGroup.scale.setScalar(0.62);
      const wt = this._weaponRigDef ? this._weaponRigDef.type : 'ranged';
      const breath = Math.sin(now * 1.8) * .012;
      const moving = Math.min(1, Math.hypot(this.game.run.player.vx || 0, this.game.run.player.vy || 0) / 260);
      const sway = Math.sin(step * 5.5) * .013 * moving;
      let rx = 0, ry = 0, rz = breath, ox = sway, oy = 0, oz = 0;
      const sw = this._weaponSwitchAt ? Math.max(0, 1 - (now - this._weaponSwitchAt) / .22) : 0;
      if (sw > 0) { oy -= sw * sw * .34; rx += sw * .52; rz += sw * .16; }
      if (wt === 'melee') { rx = -flash * .38; ry = flash * .28; rz += flash * .18; oy += flash * .04; oz -= flash * .05; }
      else if (wt === 'aura' || wt === 'orbit') { oy += Math.sin(now * 2.4) * .016; rz += Math.sin(now * 1.4) * .025; }
      else { rx = -flash * .065; oz -= flash * .07; ox -= flash * .012; oy -= flash * .015; }
      // 动作库驱动每一步：不同武器/品级轮换斩、劈、刺、旋、射击、法杖、抛种等 60 种幅度与节奏。
      const act = this._weaponRigDef ? attackActionFor(this._weaponRigDef, w) : this._weaponAction;
      if (act && flash > 0.001) {
        const e = Math.sin(Math.min(1, flash) * Math.PI) * act.amp;
        if (act.kind === 'slash') { rz += e * .52 * act.twist; rx += e * .16; ox -= e * .04; }
        else if (act.kind === 'chop') { rx -= e * .52; oy -= e * .055 * act.amp; }
        else if (act.kind === 'thrust') { oz -= e * .28; ox += e * .06; }
        else if (act.kind === 'spin') { rz += flash * TAU * (0.35 + act.twist * .5); }
        else if (act.kind === 'shot') { oz -= e * .09; rx -= e * .12; ox -= e * .025; }
        else if (act.kind === 'burst') { rz += Math.sin(flash * Math.PI * 10) * .055 * e; oy -= e * .04; }
        else if (act.kind === 'cast') { oy += e * .16 * act.amp; rz += Math.sin(flash * Math.PI * 2) * .22; }
        else if (act.kind === 'swing') { rz += e * .7 * act.amp; ry += e * .35; }
        else if (act.kind === 'ring') { rz += e * .55 * act.twist; oy += e * .08; }
        else if (act.kind === 'lob') { oy += e * .2 * act.amp; rx -= e * .26; }
      }
      this.weaponGroup.position.set(0.47 - flash * 0.012 + ox, -0.4 + bob - flash * 0.015 + oy, -1.08 + oz);
      this.weaponGroup.rotation.set(rx, ry, rz);
      if (this._weaponMuzzle) {
        this._weaponMuzzle.visible = flash > 0.02;
        this._weaponMuzzle.scale.setScalar(this._weaponMuzzleBase * (0.45 + flash * 1.9));
      }
    }

    drawOverlay(now) {
      const g = this.octx; if (!g) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, W, H);
      if (this.game.hurtFlash > 0) { g.fillStyle = `rgba(255,56,86,${Math.min(1, this.game.hurtFlash) * 0.10})`; g.fillRect(0, 0, W, H); }
      const cx = W / 2, cy = H / 2;
      const crossColors = { mint: 'rgba(224,255,239,.82)', gold: 'rgba(255,226,150,.9)', cyan: 'rgba(133,235,255,.88)', white: 'rgba(255,255,255,.9)' };
      const crossColor = crossColors[this.settings.crosshairColor] || crossColors.mint;
      g.strokeStyle = crossColor; g.lineWidth = 2.2; g.fillStyle = crossColor;
      if (this.settings.crosshair === 'dot') {
        g.beginPath(); g.arc(cx, cy, 4.2, 0, TAU); g.fill();
        g.globalAlpha = .38; g.beginPath(); g.arc(cx, cy, 9, 0, TAU); g.stroke(); g.globalAlpha = 1;
      } else if (this.settings.crosshair === 'cross') {
        g.beginPath(); g.moveTo(cx - 18, cy); g.lineTo(cx - 5, cy); g.moveTo(cx + 5, cy); g.lineTo(cx + 18, cy);
        g.moveTo(cx, cy - 18); g.lineTo(cx, cy - 5); g.moveTo(cx, cy + 5); g.lineTo(cx, cy + 18); g.stroke();
        g.beginPath(); g.arc(cx, cy, 1.8, 0, TAU); g.fill();
      } else {
        g.beginPath(); g.arc(cx, cy, 10, 0, TAU); g.stroke();
        g.beginPath(); g.moveTo(cx - 20, cy); g.lineTo(cx - 5, cy); g.moveTo(cx + 5, cy); g.lineTo(cx + 20, cy);
        g.moveTo(cx, cy - 20); g.lineTo(cx, cy - 5); g.moveTo(cx, cy + 5); g.lineTo(cx, cy + 20); g.stroke();
        g.fillStyle = 'rgba(255,234,156,.95)'; g.beginPath(); g.arc(cx, cy, 2.5, 0, TAU); g.fill();
      }

      // v4.10 单线视线：中心 → 光标的萤光笔；线的方向控制目标 yaw/pitch，线长随偏离中心增大。
      if (this.effectiveLookMode() === 'line' && this.game.state === 'wave') {
        const mag = Math.hypot(this.lookX, this.lookY), dead = 0.10;
        if (this.settings.showLookLine !== false && this.lookInside) {
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.strokeStyle = 'rgba(138,235,196,.28)'; g.lineWidth = 1.5;
          g.beginPath(); g.arc(cx, cy, 12, 0, TAU); g.stroke();
          if (mag > dead) {
            const ux = this.lookX / mag, uy = this.lookY / mag;
            const maxLen = this.settings.lineLength === 'short' ? 170 : (this.settings.lineLength === 'long' ? 310 : 240);
            const len = Math.min(maxLen, 28 + (mag - dead) / (1 - dead) * maxLen);
            const ex = cx + ux * len, ey = cy + uy * len;
            const gr = g.createLinearGradient(cx, cy, ex, ey);
            gr.addColorStop(0, 'rgba(180,255,222,.12)'); gr.addColorStop(.45, 'rgba(160,247,211,.5)'); gr.addColorStop(1, 'rgba(255,230,158,.92)');
            g.strokeStyle = gr; g.lineWidth = 2.4; g.lineCap = 'round';
            g.beginPath(); g.moveTo(cx + ux * 14, cy + uy * 14); g.lineTo(ex, ey); g.stroke();
            g.fillStyle = 'rgba(255,232,167,.95)'; g.beginPath(); g.arc(ex, ey, 4.2, 0, TAU); g.fill();
            const ang = Math.atan2(uy, ux);
            g.save(); g.translate(ex, ey); g.rotate(ang);
            g.fillStyle = 'rgba(255,230,158,.8)'; g.beginPath(); g.moveTo(10, 0); g.lineTo(-4, 5.5); g.lineTo(-1, 0); g.lineTo(-4, -5.5); g.closePath(); g.fill(); g.restore();
          }
          g.restore();
        }
      }

      const run = this.game.run, p = run && run.player;
      if (p) {
        if (!this._target || now - this._targetAt > 0.12) {
          this._target = this.game.nearestEnemy(p.x, p.y, 760, null, true);
          this._targetAt = now;
        }
        const t = this._target;
        if (t && !t.dead) {
          const v = new THREE.Vector3(X3(t.x), t.boss ? t.r * S * 2.1 : t.r * S * 1.6, Z3(t.y));
          const cam = v.clone().applyMatrix4(this.camera.matrixWorldInverse);
          const screen = v.clone().project(this.camera);
          const sx = (screen.x * 0.5 + 0.5) * W, sy = (-screen.y * 0.5 + 0.5) * H;
          const visible = cam.z < -0.15 && sx > 30 && sx < W - 30 && sy > 30 && sy < H - 30;
          if (visible) {
            const d = Math.max(1, cam.length());
            const rad = clamp((t.r * S * 1.55) / d * 920, 16, 90);
            g.strokeStyle = 'rgba(255,223,124,.9)'; g.lineWidth = 2.4;
            g.beginPath(); g.arc(sx, sy, rad, 0, TAU); g.stroke();
            for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
              g.beginPath(); g.moveTo(sx + Math.cos(a) * (rad + 4), sy + Math.sin(a) * (rad + 4));
              g.lineTo(sx + Math.cos(a) * (rad + 12), sy + Math.sin(a) * (rad + 12)); g.stroke();
            }
            g.fillStyle = 'rgba(255,239,188,.9)'; g.font = '700 16px "Microsoft YaHei", sans-serif'; g.textAlign = 'center';
            g.fillText(t.name || '目标', sx, sy - rad - 14);
          } else {
            const rel = Math.atan2(t.x - p.x, -(t.y - p.y)) - this.yaw;
            const ax = cx + Math.sin(rel) * 245, ay = cy - Math.cos(rel) * 205;
            g.save(); g.translate(ax, ay); g.rotate(rel);
            g.fillStyle = 'rgba(255,223,124,.9)'; g.beginPath(); g.moveTo(0, -17); g.lineTo(10, 8); g.lineTo(0, 3); g.lineTo(-10, 8); g.closePath(); g.fill(); g.restore();
          }
        }
        // 飘字：投影到屏幕，保留清晰中文字体
        g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const f of this.game.floatTexts.slice(-32)) {
          const v = new THREE.Vector3(X3(f.x), 0.65, Z3(f.y));
          const cs = v.clone().applyMatrix4(this.camera.matrixWorldInverse);
          if (cs.z > -0.1) continue;
          const sp = v.project(this.camera);
          const x = (sp.x * 0.5 + 0.5) * W, y = (-sp.y * 0.5 + 0.5) * H;
          if (x < -100 || x > W + 100 || y < -50 || y > H + 50) continue;
          const size = Math.min(34, Math.max(16, (f.size || 18) * 1.15));
          g.globalAlpha = clamp(f.life / 0.24, 0, 1);
          g.font = `900 ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`;
          g.lineWidth = Math.max(3, size * 0.18); g.strokeStyle = 'rgba(3,14,14,.88)'; g.strokeText(f.text, x, y);
          g.fillStyle = f.color || '#f2fff5'; g.fillText(f.text, x, y);
        }
        g.globalAlpha = 1;
      }
      // v4.15 第一人称主动武器栏：1–6 / 滚轮选武器，按住左键朝准星方向攻击。
      if (this.game.state === 'wave' && this.game.run) {
        const run = this.game.run, inv = run.inventory || [], sel = Math.max(0, Math.min(inv.length - 1, run.selectedWeapon || 0));
        const boxW = 470, boxH = 62 + inv.length * 27, bx = 26, by = H - 48 - boxH;
        const heldW = inv[sel], heldDef = heldW && B.WEAPON_BY_ID[heldW.id];
        const heldAct = heldDef && heldW ? attackActionFor(heldDef, heldW) : null;
        g.save();
        g.fillStyle = 'rgba(4,20,20,.78)'; g.strokeStyle = 'rgba(180,239,214,.24)'; g.lineWidth = 1.4;
        g.beginPath(); g.roundRect ? g.roundRect(bx, by, boxW, boxH, 14) : g.rect(bx, by, boxW, boxH); g.fill(); g.stroke();
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.font = '800 15px "Microsoft YaHei", sans-serif'; g.fillStyle = '#e9fff2';
        g.fillText('第一人称 · 主动攻击', bx + 16, by + 23);
        g.font = '600 13px "Microsoft YaHei", sans-serif'; g.fillStyle = '#8bc8b3';
        g.fillText(heldAct ? `当前动作 · ${heldAct.name} · 固定武器节拍（不受攻速影响）` : '1–6 / 滚轮选武器 · 按住鼠标左键开火或挥砍', bx + 16, by + 45);
        inv.forEach((w, i) => {
          const def = B.WEAPON_BY_ID[w.id], y = by + 67 + i * 27, active = i === sel;
          g.fillStyle = active ? 'rgba(255,225,154,.16)' : 'rgba(255,255,255,.025)';
          if (g.roundRect) { g.beginPath(); g.roundRect(bx + 10, y - 12, boxW - 20, 24, 6); g.fill(); } else g.fillRect(bx + 10, y - 12, boxW - 20, 24);
          g.fillStyle = active ? '#ffe29a' : '#6a9a8d'; g.font = '800 13px "Microsoft YaHei", sans-serif'; g.fillText(String(i + 1), bx + 20, y);
          g.fillStyle = active ? '#f7fff7' : '#a2c8b9'; g.font = active ? '800 15px "Microsoft YaHei", sans-serif' : '600 14px "Microsoft YaHei", sans-serif';
          g.fillText((def ? def.name : w.id) + '  ' + (B.TIERS[w.tier] ? B.TIERS[w.tier].short : ''), bx + 44, y);
          if (active) { g.fillStyle = '#ffe29a'; g.textAlign = 'right'; g.font = '700 12px "Microsoft YaHei", sans-serif'; g.fillText(w.cd > 0.03 ? `冷却 ${w.cd.toFixed(1)}s` : '就绪 · 左键', bx + boxW - 18, y); g.textAlign = 'left'; }
        });
        g.restore();
      }
      if (this.game.state === 'wave' && ((!this.locked && this.effectiveLookMode() === 'pointer') || now < this._modeHintUntil)) {
        const lm = this.effectiveLookMode();
        const msg = lm === 'line' ? '萤光视线 · 移动鼠标：线指向哪里就看向哪里 · 中心停 · Esc 暂停 · V 回 2D'
          : (lm === 'pointer' ? '鼠标待锁定 · 点击画面重试（Esc 暂停并释放）· V 切回 2D'
          : (lm === 'free' ? '自由鼠标 · 光标移向屏幕边缘转头 · Esc 暂停 · V 切回 2D' : '右键按住拖动转头 · 松开停止 · Esc 暂停 · V 切回 2D'));
        g.font = '700 21px "Microsoft YaHei", sans-serif'; g.textAlign = 'center';
        const tw = g.measureText(msg).width + 50;
        g.fillStyle = 'rgba(4,20,20,.72)'; g.fillRect(cx - tw / 2, H - 92, tw, 42);
        g.fillStyle = 'rgba(219,250,234,.95)'; g.fillText(msg, cx, H - 65);
      }
      if (this.failed && this._contextLost) {
        g.fillStyle = 'rgba(4,16,16,.8)'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#e6fff5'; g.font = '700 30px "Microsoft YaHei", sans-serif'; g.textAlign = 'center'; g.fillText('3D 渲染已中断，请按 V 切回 2D 继续', cx, cy);
      }
    }

    render() {
      if (!this.active || !this.ready) return;
      const game = this.game, run = game.run;
      if (!run) { this.deactivate(); return; }
      if (this._contextLost) { this.failed = true; this.deactivate(); this.notify('3D 画面已中断，已切回 2D 继续。'); return; }
      const now = performance.now() / 1000;
      const dt = clamp(now - (this._lastRenderAt || now), 0.001, 0.05); this._lastRenderAt = now;
      // 自由鼠标回退：光标越靠近屏幕边缘，转角速度越快；中心 12% 死区避免漂移。
      if (this.effectiveLookMode() === 'free' && this.game.state === 'wave') {
        const dz = v => Math.sign(v) * Math.max(0, Math.abs(v) - 0.12) / 0.88;
        this.targetYaw += dz(this.pointerNX) * 2.6 * dt;
        this.targetPitch = clamp(this.targetPitch - dz(this.pointerNY) * 1.8 * dt * (this.settings.invertY ? -1 : 1), -1.4, 1.4);
      }
      if (this.effectiveLookMode() === 'line' && this.lookInside && this.game.state === 'wave') {
        const dead = 0.10, expo = 1.35, cap = 2.8, pitchCap = 1.9;
        const resp = v => Math.sign(v) * Math.pow(Math.max(0, Math.abs(v) - dead) / (1 - dead), expo);
        const sens = this.settings.sensitivity || 1;
        this.targetYaw += resp(this.lookX) * cap * sens * dt;
        this.targetPitch = clamp(this.targetPitch - resp(this.lookY) * pitchCap * sens * dt * (this.settings.invertY ? -1 : 1), -1.4, 1.4);
      }
      // Q / E 作为无鼠标锁定时的替代转头
      if (this.keys.q) this.targetYaw -= 1.7 * dt;
      if (this.keys.e) this.targetYaw += 1.7 * dt;
      const smoothK = this.settings.smoothing ? (1 - Math.exp(-dt * 22)) : 1;
      const dyaw = Math.atan2(Math.sin(this.targetYaw - this.yaw), Math.cos(this.targetYaw - this.yaw));
      this.yaw += dyaw * smoothK;
      this.pitch += (this.targetPitch - this.pitch) * smoothK;
      this.syncWorld(false);
      this.syncEnemies(now, run);
      this.syncGroundEffects(now);
      this.syncClouds(now);
      this.syncSummons(now);
      this.syncWeaponModel(now);
      const p = run.player;
      const moving = Math.hypot(p.vx, p.vy);
      const bob = this.settings.bob ? Math.sin(now * 7.5) * Math.min(0.025, moving / 2500) : 0;
      this.camera.position.set(X3(p.x), EYE + bob, Z3(p.y));
      this.camera.rotation.set(this.pitch, -this.yaw, 0);
      if (game.shake > 0 && game.state === 'wave' && this.settings.shake > 0) {
        this.camera.position.x += (Math.random() - 0.5) * game.shake * 0.0028 * this.settings.shake;
        this.camera.position.y += (Math.random() - 0.5) * game.shake * 0.0028 * this.settings.shake;
      }
      this.camera.fov = this.settings.fov; this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld(true);
      this.renderer.render(this.scene, this.camera);
      this.drawOverlay(now);
    }
  }

  B.View3D = View3D;
})(window.BUD);
