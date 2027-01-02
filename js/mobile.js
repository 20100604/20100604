/* 芽斗士：萤野狂潮 · v3.0 手机横屏触控层
   桌面版继续使用 ui.js 内的完整 1600×900 界面；本文件只在触屏 / ?mobile=1 时接管输入、HUD 和菜单。 */
(function (B) {
  'use strict';

  const $ = id => document.getElementById(id);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmtTime = sec => {
    sec = Math.max(0, Math.ceil(sec || 0));
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  };
  const typeLabel = { ranged: '远程', melee: '近战', orbit: '环绕', aura: '光环' };
  const profileOrder = ['low', 'balanced', 'high'];

  function wantsMobile() {
    const q = new URLSearchParams(location.search).get('mobile');
    if (q === '1') return true;
    if (q === '0') return false;
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return (coarse || (navigator.maxTouchPoints || 0) > 0) &&
      Math.min(window.screen.width || window.innerWidth, window.screen.height || window.innerHeight) <= 1024;
  }

  function statsHtml(stats) {
    return Object.entries(stats || {}).map(([k, v]) => {
      const m = B.STAT_META[k];
      if (!m) return '';
      const shown = k === 'maxHp' ? (v / B.HP_UNIT).toFixed(1) : v;
      return `<span class="${v > 0 ? 'm-pos' : 'm-neg'}">${k === 'maxHp' ? '额外生命' : m.name} ${shown > 0 ? '+' : ''}${shown}${m.unit}</span>`;
    }).join('');
  }

  class TouchPad {
    constructor(mobile, game) {
      this.mobile = mobile; this.game = game;
      this.zone = $('m-stick-zone'); this.base = $('m-stick-base'); this.knob = $('m-stick-knob');
      this.dash = $('m-dash'); this.dashCd = $('m-dash-cd'); this.dashLabel = $('m-dash-label');
      this.pointerId = null; this.cx = 0; this.cy = 0; this.radius = 54;
      this.onDown = this.onDown.bind(this); this.onMove = this.onMove.bind(this);
      this.onUp = this.onUp.bind(this); this.onDash = this.onDash.bind(this);
      this.zone.addEventListener('pointerdown', this.onDown);
      this.zone.addEventListener('pointermove', this.onMove);
      this.zone.addEventListener('pointerup', this.onUp);
      this.zone.addEventListener('pointercancel', this.onUp);
      this.zone.addEventListener('lostpointercapture', this.onUp);
      this.zone.addEventListener('contextmenu', e => e.preventDefault());
      this.dash.addEventListener('pointerdown', this.onDash);
      this.dash.addEventListener('pointerup', () => this.dash.classList.remove('pressed'));
      this.dash.addEventListener('pointercancel', () => this.dash.classList.remove('pressed'));
      this.dash.addEventListener('pointerleave', () => this.dash.classList.remove('pressed'));
      this.dash.addEventListener('contextmenu', e => e.preventDefault());
    }

    reset() {
      this.pointerId = null;
      this.game.touchMove.x = 0; this.game.touchMove.y = 0;
      if (this.base) this.base.classList.remove('show');
      if (this.dash) this.dash.classList.remove('pressed');
    }

    onDown(e) {
      if (this.game.state !== 'wave' || this.mobile.isPortraitRaw()) return;
      if (this.pointerId !== null) return;
      e.preventDefault();
      this.pointerId = e.pointerId;
      // 摇杆圆心必须固定为这次按下的位置；否则会以屏幕左上角为原点，手指往哪拖都会偏向右下。
      // 强制横屏时画面整体旋转了 90°，这里换算到旋转后画面的本地坐标。
      const pt = this.mobile.toLocalPoint(e.clientX, e.clientY);
      this.cx = pt.x; this.cy = pt.y;
      this.radius = [46, 54, 64][this.mobile.settings.stick] || 54;
      this.base.style.width = this.base.style.height = `${this.radius * 2}px`;
      this.base.style.left = `${pt.x - this.radius}px`;
      this.base.style.top = `${pt.y - this.radius}px`;
      this.base.classList.add('show');
      this.knob.style.transform = 'translate(-50%, -50%)';
      try { this.zone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      this.update(e);
    }

    onMove(e) {
      if (e.pointerId !== this.pointerId) return;
      e.preventDefault();
      this.update(e);
    }

    onUp(e) {
      if (this.pointerId === null || (e && e.pointerId !== undefined && e.pointerId !== this.pointerId)) return;
      this.pointerId = null;
      this.game.touchMove.x = 0; this.game.touchMove.y = 0;
      this.base.classList.remove('show');
      this.knob.style.transform = 'translate(-50%, -50%)';
    }

    update(e) {
      const pt = this.mobile.toLocalPoint(e.clientX, e.clientY);
      const dx = pt.x - this.cx, dy = pt.y - this.cy;
      const r = this.radius, travel = r * 0.72, dead = r * 0.14;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.001) { this.game.touchMove.x = 0; this.game.touchMove.y = 0; return; }
      const nx = dx / dist, ny = dy / dist;
      const mag = clamp((dist - dead) / (travel - dead), 0, 1);
      this.game.touchMove.x = nx * mag; this.game.touchMove.y = ny * mag;
      const kd = Math.min(dist, travel);
      this.knob.style.transform = `translate(calc(-50% + ${(nx * kd).toFixed(1)}px), calc(-50% + ${(ny * kd).toFixed(1)}px))`;
    }

    onDash(e) {
      e.preventDefault();
      if (this.game.state !== 'wave' || this.mobile.isPortraitRaw()) return;
      this.dash.classList.add('pressed');
      this.game.tryDash();
    }

    updateDash(run) {
      if (!this.dash) return;
      const cd = run.dashCd || 0;
      const max = 2.8 * (run.mechanics && run.mechanics.dash_nova >= 2 ? 0.8 : 1);
      this.dash.classList.toggle('ready', cd <= 0.04);
      this.dash.style.setProperty('--cd', `${clamp(cd / max, 0, 1) * 100}%`);
      const text = cd > 0.04 ? `${cd.toFixed(1)}s` : '灵闪';
      if (this.dashLabel.textContent !== text) this.dashLabel.textContent = text;
    }
  }

  class Mobile {
    constructor(app) {
      this.app = app; this.game = app.game;
      this.root = null; this.screen = null; this.modal = null;
      this.settings = this.loadSettings();
      this.modalOpen = false; this.guardTab = 'lines'; this.confirmAbandon = false;
      this.installPrompt = null; this._portrait = null; this._lastHudAt = 0;
      this._sig = {}; this.screenType = ''; this.lastState = '';
      this._resizeTimer = 0;
      this.launchOpen = false; this._launchDismissed = false;
      this.forceLandscape = false; this.forceDir = 'left'; this._pausedByPortrait = false;
    }

    loadSettings() {
      const def = { lefty: false, stick: 1, profile: '', orientation: 'landscape', ver: B.VERSION };
      try {
        const raw = JSON.parse(localStorage.getItem('budbound-mobile-settings') || '{}');
        // 版本升级时重新按新设备的性能策略选择默认画质；旧版手动选择的均衡 / 清晰档不让它继续拖慢手机。
        const sameVer = raw.ver === B.VERSION;
        return { lefty: !!raw.lefty, stick: [0, 1, 2].includes(raw.stick) ? raw.stick : 1, profile: sameVer && profileOrder.includes(raw.profile) ? raw.profile : '', orientation: raw.orientation === 'portrait' ? 'portrait' : 'landscape', ver: B.VERSION };
      } catch (err) { return def; }
    }

    saveSettings() {
      this.settings.ver = B.VERSION;
      try { localStorage.setItem('budbound-mobile-settings', JSON.stringify(this.settings)); } catch (err) { /* ignore */ }
    }

    attach() {
      document.body.classList.add('mobile');
      this.game.mobile = true;
      this.buildRoot();
      this.bind();
      this.touch = new TouchPad(this, this.game);
      this.chooseInitialProfile();
      this.applySettings();
      this.hookFeedback();
      this.registerSW();
      this.updateOrientation(true);
      this.onState(this.game.state, this.game);
      this.maybeShowLaunchGate();
      this.startPerfWatch();
      return this;
    }

    buildRoot() {
      const root = $('mobile-root');
      this.root = root; root.classList.remove('hidden');
      root.innerHTML = `
        <div id="m-hud" class="m-hud hidden" aria-live="off">
          <div class="mh-left">
            <div class="mh-avatar" id="mh-avatar"></div>
            <div class="mh-vitals">
              <div class="mh-title"><b id="mh-name">芽斗士</b><span id="mh-level">Lv.1</span></div>
              <div class="mh-bar hp"><i id="mh-hp-fill"></i><span id="mh-hp-text"></span></div>
              <div class="mh-bar xp"><i id="mh-xp-fill"></i></div>
            </div>
            <div class="mh-res"><span id="mh-gold"></span><span id="mh-crystal" class="hidden"></span></div>
          </div>
          <div class="mh-center">
            <div class="mh-wave"><span id="mh-wave"></span><b id="mh-timer"></b></div>
            <div class="mh-wavebar"><i id="mh-wfill"></i></div>
            <div class="mh-sub"><span id="mh-hazard"></span></div>
          </div>
          <button id="mh-pause" class="mh-btn" type="button" aria-label="暂停">Ⅱ</button>
          <div id="mh-mech" class="mh-mech"></div>
        </div>
        <div id="m-boss" class="m-boss hidden"><div class="mb-title"><span id="m-boss-name"></span><span id="m-boss-hp"></span></div><div class="mb-bar"><i id="m-boss-fill"></i></div></div>
        <div id="m-guard" class="m-guard hidden"></div>
        <div id="m-touch" class="m-touch hidden">
          <div id="m-stick-zone" class="m-stick-zone" aria-label="移动区"></div>
          <div id="m-stick-base" class="m-stick-base"><i id="m-stick-knob"></i></div>
          <button id="m-skill" class="m-skill hidden" type="button" data-mact="skill" aria-label="专属技能"><b id="m-skill-name">专属技能</b><small id="m-skill-cd">就绪</small></button>
          <button id="m-dash" class="m-dash" type="button" aria-label="灵闪"><span class="m-dash-glyph">闪</span><small id="m-dash-label">灵闪</small><b id="m-dash-cd"></b></button>
        </div>
        <div id="m-banner" class="m-banner"></div>
        <div id="m-screen" class="m-screen hidden"></div>
        <div id="m-modal" class="m-modal hidden"></div>
        <div id="m-toast" class="m-toast-stack" aria-live="polite"></div>
        <div id="m-rotate" class="m-rotate hidden"></div>
        <div id="m-launch" class="m-launch hidden">
          <span class="ml-badge">手机触控版 · v${B.VERSION}</span>
          <div class="ml-icon">${B.avatarSvg(B.CHARACTERS[0], 'compact')}</div>
          <h2>横屏全屏，进入萤野</h2>
          <p>点一下开始，游戏会切换到全屏并锁定横屏。</p>
          <button class="ml-start" type="button" data-mact="immersiveStart">横屏全屏开始 <i>→</i></button>
          <button class="ml-skip" type="button" data-mact="immersiveSkip">暂不全屏，直接进入</button>
          <small class="ml-note">iPhone 或部分浏览器不允许网页自动进入全屏时，请点浏览器分享菜单 →「添加到主屏幕」，再从主屏幕打开。</small>
        </div>`;
      this.hud = $('m-hud'); this.screen = $('m-screen'); this.modal = $('m-modal'); this.rotate = $('m-rotate');
      this.bossEl = $('m-boss'); this.guardEl = $('m-guard'); this.bannerEl = $('m-banner'); this.touchEl = $('m-touch'); this.toastEl = $('m-toast');
      this.skillBtn = $('m-skill');
      this.launch = $('m-launch');
    }

    bind() {
      this.root.addEventListener('click', ev => {
        const btn = ev.target.closest('[data-mact]');
        if (btn) { ev.preventDefault(); this.action(btn.dataset.mact, btn.dataset); return; }
        const tab = ev.target.closest('[data-mtab]');
        if (tab) { this.guardTab = tab.dataset.mtab; this.render(); }
      });
      $('mh-pause').addEventListener('click', () => { if (this.game.state === 'wave') this.game.pause(); });
      window.addEventListener('resize', () => {
        clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => {
          this.syncForceLandscapeWithViewport();
          this.app.fitStage();
          if (this.updateOrientation()) this.render();
        }, 160);
      });
      window.addEventListener('orientationchange', () => setTimeout(() => {
        this.syncForceLandscapeWithViewport();
        this.app.fitStage();
        if (this.updateOrientation()) this.render();
      }, 220));
      window.addEventListener('pageshow', ev => { if (ev.persisted) { this.touch.reset(); this.render(); } });
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.touch.reset(); });
      window.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); this.installPrompt = ev; if (this.screenType === 'home') this.render(); });
      window.addEventListener('keydown', ev => { if (ev.code === 'Escape' && this.modalOpen) { this.closeModal(); ev.preventDefault(); } });
      const fsChange = () => {
        if (this.launchOpen && this.isFullscreen()) { this._launchDismissed = true; this.hideLaunchGate(); return; }
        if (this.screenType === 'home' || this.screenType === 'paused') this.render();
      };
      document.addEventListener('fullscreenchange', fsChange);
      document.addEventListener('webkitfullscreenchange', fsChange);
    }

    hookFeedback() {
      const app = this.app;
      const banner = app.showBanner.bind(app);
      app.showBanner = (title, sub, type) => { banner(title, sub, type); this.showBanner(title, sub, type); };
      const toast = app.showToast.bind(app);
      app.showToast = (message, type) => { toast(message, type); this.showToast(message, type); };
    }

    registerSW() {
      if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
      navigator.serviceWorker.register('./sw.js').catch(() => { /* 本地 file:// 或旧浏览器静默降级 */ });
    }

    chooseInitialProfile() {
      let p = this.settings.profile;
      if (!p) {
        const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
        // 手机先保证流畅：只有确认 8GB+ 内存且 8 线程以上才从均衡起步，其余一律流畅档。
        p = (mem >= 8 && cores >= 8) ? 'balanced' : 'low';
      }
      this.settings.profile = p;
      this.saveSettings();
      this.applyProfile(true);
    }

    applyProfile(recalc) {
      const mq = B.MOBILE_QUALITY[this.settings.profile] || B.MOBILE_QUALITY.balanced;
      this.game.mobile = true; this.game.mobileProfile = this.settings.profile;
      this.game.quality = mq.quality;
      if (recalc) this.app.fitStage();
    }

    applySettings() {
      if (!this.root) return;
      this.root.classList.toggle('lefty', !!this.settings.lefty);
      this.root.dataset.stick = ['small', 'mid', 'big'][this.settings.stick] || 'mid';
    }

    isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }

    isStandaloneMode() {
      try { return window.matchMedia('(display-mode: fullscreen), (display-mode: standalone), (display-mode: minimal-ui)').matches; }
      catch (err) { return false; }
    }

    orientationPref() { return this.settings.orientation === 'portrait' ? 'portrait' : 'landscape'; }

    shouldShowLaunchGate() {
      if (this._launchDismissed) return false;
      if (this.orientationPref() === 'portrait') return false;
      if (this.isStandaloneMode() || this.app.isFullscreen()) return false;
      try { if (sessionStorage.getItem('budbound-launch-skipped') === '1') return false; } catch (err) { /* ignore */ }
      return true;
    }

    maybeShowLaunchGate() {
      if (!this.launch) return;
      if (!this.shouldShowLaunchGate()) { this.launchOpen = false; this.launch.classList.add('hidden'); return; }
      this.launchOpen = true;
      this.launch.classList.remove('hidden');
      this.updateOrientation(true);
    }

    hideLaunchGate() {
      if (!this.launch) return;
      this.launchOpen = false;
      this.launch.classList.add('hidden');
      if (this.touch) this.touch.reset();
      this.updateOrientation(true);
      this.render();
    }

    requestImmersive() {
      let p;
      try { p = this.app.enterImmersive ? this.app.enterImmersive() : Promise.resolve({ fullscreen: false, landscape: false, supported: false }); }
      catch (err) { p = Promise.resolve({ fullscreen: false, landscape: false, supported: false }); }
      // 某些 App 内置浏览器既不支持 Fullscreen，也不会结算 requestFullscreen Promise；
      // 最多等 1.4 秒，仍锁在竖屏就自动启用“强制横屏”，免得一直卡在入口。
      let settled = false;
      const fallbackTimer = setTimeout(() => {
        if (!settled && !this.forceLandscape && this.orientationPref() === 'landscape' && window.innerHeight > window.innerWidth * 1.04) this.enableForceLandscape('left', true);
      }, 1400);
      return Promise.resolve(p).then(res => {
        settled = true; clearTimeout(fallbackTimer);
        if (!this.forceLandscape && this.orientationPref() === 'landscape' && window.innerHeight > window.innerWidth * 1.04 && (!res || !res.fullscreen || res.landscape === false)) {
          this.enableForceLandscape('left', true);
          return;
        }
        if (!res || !res.fullscreen) this.showToast('浏览器未允许自动全屏：请从浏览器菜单选「添加到主屏幕」，或直接把手机横过来。', 'info');
        else if (res.landscape === false) this.showToast('已进入全屏；当前浏览器不支持自动锁定横屏，请把手机横过来。', 'info');
        this.render();
      }).catch(() => {
        settled = true; clearTimeout(fallbackTimer);
        if (!this.forceLandscape && this.orientationPref() === 'landscape' && window.innerHeight > window.innerWidth * 1.04) this.enableForceLandscape('left', true);
      });
    }

    beginImmersive() {
      this._launchDismissed = true;
      const p = this.requestImmersive();
      this.hideLaunchGate();
      return p;
    }

    retryImmersive() {
      this._launchDismissed = true;
      return this.requestImmersive();
    }

    skipLaunchGate() {
      this._launchDismissed = true;
      try { sessionStorage.setItem('budbound-launch-skipped', '1'); } catch (err) { /* ignore */ }
      this.hideLaunchGate();
    }

    // 浏览器锁竖屏时（特别是微信 / QQ 等 App 的内置浏览器）无法用 Screen Orientation API 旋转，
    // 于是把 #viewport 与 #mobile-root 一起旋转 90° 当作横屏画面；用户只要把手机横过来即可。
    toLocalPoint(clientX, clientY) {
      if (!this.forceLandscape) return { x: clientX, y: clientY };
      const W = window.innerWidth, H = window.innerHeight;
      if (this.forceDir === 'right') return { x: H - clientY, y: clientX };
      return { x: clientY, y: W - clientX };
    }

    applyForceLandscapeGeometry() {
      if (!this.forceLandscape) return;
      const W = Math.max(1, window.innerWidth), H = Math.max(1, window.innerHeight);
      const st = document.documentElement.style;
      st.setProperty('--vl-width', H + 'px'); st.setProperty('--vl-height', W + 'px');
      if (this.forceDir === 'right') { st.setProperty('--vl-left', '0px'); st.setProperty('--vl-top', H + 'px'); }
      else { st.setProperty('--vl-left', W + 'px'); st.setProperty('--vl-top', '0px'); }
      document.body.dataset.vlDir = this.forceDir; this.root.dataset.vlDir = this.forceDir;
    }

    enableForceLandscape(dir, showNote) {
      this.forceLandscape = true; this.forceDir = dir === 'right' ? 'right' : 'left';
      document.body.classList.add('force-landscape'); this.root.classList.add('force-landscape');
      this.applyForceLandscapeGeometry();
      if (this.touch) this.touch.reset();
      this.app.fitStage();
      this.updateOrientation(true);
      this.render();
      if (showNote) this.showToast(this.forceDir === 'right' ? '已强制横屏：请把手机顺时针转过去（顶部朝右）。' : '已强制横屏：请把手机逆时针转过去（顶部朝左）。', 'info');
      if (this._pausedByPortrait && this.game.state === 'paused') {
        this._pausedByPortrait = false;
        this.game.resume();
      }
    }

    setForceDirection(dir) {
      if (!this.forceLandscape) return;
      this.forceDir = dir === 'right' ? 'right' : 'left';
      this.applyForceLandscapeGeometry();
      if (this.touch) this.touch.reset();
      this.app.fitStage();
      this.render();
      this.showToast(this.forceDir === 'right' ? '横屏方向：顶部朝右（顺时针）。' : '横屏方向：顶部朝左（逆时针）。', 'info');
    }

    disableForceLandscape() {
      if (!this.forceLandscape) return;
      this.forceLandscape = false;
      document.body.classList.remove('force-landscape'); this.root.classList.remove('force-landscape');
      delete document.body.dataset.vlDir; delete this.root.dataset.vlDir;
      const st = document.documentElement.style;
      for (const k of ['--vl-left', '--vl-top', '--vl-width', '--vl-height']) st.removeProperty(k);
      if (this.touch) this.touch.reset();
      this.app.fitStage();
      this.updateOrientation(true);
      this.render();
    }

    syncForceLandscapeWithViewport() {
      if (!this.forceLandscape) return;
      if (window.innerHeight <= window.innerWidth * 1.04) { this.disableForceLandscape(); return; }
      this.applyForceLandscapeGeometry();
    }

    copyPageUrl() {
      const url = location.origin + location.pathname;
      const done = () => this.showToast('网址已复制。请粘贴到手机系统浏览器（Chrome / 手机浏览器）打开。', 'info');
      const legacy = () => {
        let ta = null;
        try {
          ta = document.createElement('textarea'); ta.value = url; ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
          document.body.appendChild(ta); ta.focus(); ta.select();
          if (document.execCommand('copy')) done(); else this.showToast('复制失败：请点右上角「…」→「在浏览器打开」。', 'warn');
        } catch (err) { this.showToast('复制失败：请长按地址栏手动复制网址。', 'warn'); }
        if (ta) ta.remove();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done).catch(legacy);
      else legacy();
    }

    isPhysicalPortrait() { return window.innerHeight > window.innerWidth * 1.04; }

    isOrientationBlocked() {
      if (this.forceLandscape) return false;
      const pp = this.isPhysicalPortrait();
      return this.orientationPref() === 'portrait' ? !pp : pp;
    }

    // 触控层也用它判断“当前方向是否可用”；竖屏模式下物理竖屏是有效方向。
    isPortraitRaw() { return this.isOrientationBlocked(); }

    setOrientationPreference(pref) {
      pref = pref === 'portrait' ? 'portrait' : 'landscape';
      if (this.orientationPref() === pref) return;
      const resume = this._pausedByPortrait && this.game.state === 'paused';
      if (this.forceLandscape) {
        this.forceLandscape = false;
        document.body.classList.remove('force-landscape'); this.root.classList.remove('force-landscape');
        delete document.body.dataset.vlDir; delete this.root.dataset.vlDir;
        const st0 = document.documentElement.style;
        for (const k of ['--vl-left', '--vl-top', '--vl-width', '--vl-height']) st0.removeProperty(k);
      }
      this.settings.orientation = pref; this.saveSettings();
      this.updateOrientation(true);
      this.app.fitStage();
      this.render();
      this.showToast(pref === 'portrait' ? '屏幕方向：竖屏（视野较窄，切回横屏更开阔）。' : '屏幕方向：横屏（如浏览器锁竖屏，可点“强制横屏”）。', 'info');
      if (resume && !this.isOrientationBlocked()) { this._pausedByPortrait = false; this.game.resume(); }
    }

    updateRotateGate() {
      if (!this.rotate) return;
      const pref = this.orientationPref(), physicalPortrait = this.isPhysicalPortrait();
      const key = pref + ':' + (physicalPortrait ? 'portrait' : 'landscape');
      if (this._rotateGateKey === key) return;
      this._rotateGateKey = key;
      if (pref === 'portrait') {
        this.rotate.innerHTML = `<div class="mr-icon">↻</div><b>请竖屏游玩</b><span>当前是竖屏模式。请把手机竖过来；也可以切回横屏模式。</span><div class="mr-actions"><button class="mr-force" type="button" data-mact="orientationLandscape">切回横屏模式</button></div><small class="mr-note">屏幕方向可以在主页或暂停设置里随时切换。</small>`;
        return;
      }
      this.rotate.innerHTML = `<div class="mr-icon">↻</div><b>请横屏游玩</b>
        <span>把手机横过来。系统自动旋转无效时，点下面的“强制横屏”或“采用竖屏模式”。</span>
        <div class="mr-actions">
          <button class="mr-force" type="button" data-mact="forceLandscape" data-dir="left">强制横屏 · 顶部朝左</button>
          <button class="mr-force alt" type="button" data-mact="forceLandscape" data-dir="right">强制横屏 · 顶部朝右</button>
          <button class="mr-force alt" type="button" data-mact="orientationPortrait">采用竖屏模式（不用横屏）</button>
          <div class="mr-links">
            <button class="mr-link" type="button" data-mact="immersiveRetry">再试全屏并锁定横屏</button>
            <button class="mr-link" type="button" data-mact="copyLink">复制网址</button>
          </div>
        </div>
        <small class="mr-note">如果是在微信 / QQ 等 App 的内置浏览器中打开，它会锁住竖屏：可点右上角「…」→「在浏览器打开」，或直接采用竖屏模式。安装到主屏幕可获得全屏。</small>`;
    }

    updateOrientation(force) {
      if (!this.root) return false;
      const blocked = this.isOrientationBlocked();
      const pp = this.orientationPref() === 'portrait' && this.isPhysicalPortrait();
      const prevPP = document.body.classList.contains('portrait-play');
      if (pp !== prevPP) {
        document.body.classList.toggle('portrait-play', pp);
        this.root.classList.toggle('portrait-play', pp);
      }
      this.updateRotateGate();
      if (!force && blocked === this._portrait && pp === prevPP) return false;
      this._portrait = blocked;
      this.root.classList.toggle('portrait', blocked);
      this.rotate.classList.toggle('hidden', !blocked || this.launchOpen);
      if (blocked) {
        this.touch.reset();
        if (this.game.state === 'wave') { this._pausedByPortrait = true; this.game.pause(); }
      }
      this.touchEl.classList.toggle('hidden', blocked || this.game.state !== 'wave');
      if (pp !== prevPP) this.app.fitStage();
      return true;
    }

    onState(state, game) {
      this.lastState = state;
      if (state === 'wave') this._pausedByPortrait = false;
      if (this.modalOpen) this.closeModal();
      if (state !== 'wave') this.touch && this.touch.reset();
      if (state === 'guardprep' && this.prevState !== 'guardprep') this.guardTab = 'lines';
      if (state === 'paused') this.confirmAbandon = false;
      this.prevState = state;
      this.render();
    }

    render() {
      if (!this.root) return;
      const state = this.game.state, app = this.app;
      let kind = '';
      if (app.setupOpen) kind = 'setup';
      else if (state === 'home') kind = 'home';
      else if (['shop', 'guardprep', 'levelup', 'paused', 'end'].includes(state)) kind = state;
      this.screenType = kind;
      this.screen.classList.toggle('hidden', !kind);
      this.screen.dataset.kind = kind || 'battle';
      if (kind) {
        // 重绘不重置横向选择行的滚动位置：否则滑到第 6 位角色点选后，会被弹回最左侧、看不到刚选的角色。
        const pickScroll = kind === 'setup' ? [...this.screen.querySelectorAll('.m-pick-row')].map(e => e.scrollLeft) : null;
        if (kind === 'home') this.screen.innerHTML = this.htmlHome();
        else if (kind === 'setup') this.screen.innerHTML = this.htmlSetup();
        else if (kind === 'shop') this.screen.innerHTML = this.htmlShop();
        else if (kind === 'guardprep') this.screen.innerHTML = this.htmlGuard();
        else if (kind === 'levelup') this.screen.innerHTML = this.htmlLevelup();
        else if (kind === 'paused') this.screen.innerHTML = this.htmlPaused();
        else if (kind === 'end') this.screen.innerHTML = this.htmlEnd();
        if (pickScroll) this.screen.querySelectorAll('.m-pick-row').forEach((row, i) => { if (pickScroll[i]) row.scrollLeft = pickScroll[i]; });
        this.screen.scrollTop = 0;
      }
      const inBattle = state === 'wave' || state === 'waveend';
      this.hud.classList.toggle('hidden', !inBattle);
      this.bossEl.classList.toggle('hidden', true);
      this.guardEl.classList.toggle('hidden', true);
      this.touchEl.classList.toggle('hidden', this._portrait || state !== 'wave');
      this.applySettings();
      this.screen.querySelectorAll('.m-scroll').forEach(e => { e.scrollTop = 0; });
      if (state === 'wave' || state === 'waveend') this.updateHud(this.game, true);
    }

    action(act, d) {
      const app = this.app, game = this.game, run = game.run;
      if (act === 'start') { app.openSetup('home'); this.render(); return; }
      if (act === 'guard') { app.openSetup('home', 'guard'); this.render(); return; }
      if (act === 'endless') { app.openSetup('home', 'endless'); this.render(); return; }
      if (act === 'back') { app.backFromSetup(); this.render(); return; }
      if (act === 'guide') { this.openGuide(); return; }
      if (act === 'skill') { if (game.castCharacterSkill()) this.updateHud(game, true); return; }
      if (act === 'fullscreen') { if (this.app.toggleFullscreen) this.app.toggleFullscreen(); setTimeout(() => { if (this.screenType === 'home' || this.screenType === 'paused') this.render(); }, 320); return; }
      if (act === 'immersiveStart') { this.beginImmersive(); return; }
      if (act === 'immersiveSkip') { this.skipLaunchGate(); return; }
      if (act === 'forceLandscape') { this.enableForceLandscape(d.dir || 'left', true); return; }
      if (act === 'flipLandscape') { this.setForceDirection(this.forceDir === 'left' ? 'right' : 'left'); return; }
      if (act === 'exitForceLandscape') { this.disableForceLandscape(); return; }
      if (act === 'immersiveRetry') { this.retryImmersive(); return; }
      if (act === 'copyLink') { this.copyPageUrl(); return; }
      if (act === 'orientationToggle') { this.setOrientationPreference(this.orientationPref() === 'portrait' ? 'landscape' : 'portrait'); return; }
      if (act === 'orientationPortrait') { this.setOrientationPreference('portrait'); return; }
      if (act === 'orientationLandscape') { this.setOrientationPreference('landscape'); return; }
      if (act === 'closeModal') { this.closeModal(); return; }
      if (act === 'char') { app.selectedChar = d.id; app.syncSelections(); this.render(); return; }
      if (act === 'diff') { app.selectedDiff = d.id; app.syncSelections(); this.render(); return; }
      if (act === 'map') { app.selectedMap = d.id; app.syncSelections(); this.render(); return; }
      if (act === 'embark') { app.embark(); this.onState(game.state, game); return; }
      if (act === 'upgrade') { game.chooseUpgrade(Number(d.i)); this.onState(game.state, game); return; }
      if (act === 'levelupReroll') { if (game.rerollLevelUp()) this.onState(game.state, game); return; }
      if (act === 'buy') { game.buyOffer(Number(d.i)); this.render(); return; }
      if (act === 'lock') { game.toggleLock(Number(d.i)); this.render(); return; }
      if (act === 'reroll') { game.rerollShop(); this.render(); return; }
      if (act === 'heal') { game.buyHeal(); this.render(); return; }
      if (act === 'next') { if (game.state === 'shop') game.startNextWave(); this.onState(game.state, game); return; }
      if (act === 'resume') { game.resume(); this.render(); return; }
      if (act === 'pauseSound') { app.toggleSound(); app.updateSoundUI(); this.render(); return; }
      if (act === 'quality') { const i = profileOrder.indexOf(this.settings.profile); this.settings.profile = profileOrder[(i + 1) % profileOrder.length]; this.saveSettings(); this.applyProfile(true); this.render(); return; }
      if (act === 'lefty') { this.settings.lefty = !this.settings.lefty; this.saveSettings(); this.applySettings(); this.render(); return; }
      if (act === 'stick') { this.settings.stick = (this.settings.stick + 1) % 3; this.saveSettings(); this.applySettings(); this.render(); return; }
      if (act === 'abandonAsk') { this.confirmAbandon = true; this.render(); return; }
      if (act === 'cancelAbandon') { this.confirmAbandon = false; this.render(); return; }
      if (act === 'abandonYes') { this.confirmAbandon = false; game.abandonRun(); this.onState(game.state, game); return; }
      if (act === 'retry') { game.retryWave(); this.onState(game.state, game); return; }
      if (act === 'again' && run) { game.startRun(run.character.id, run.difficulty.id, run.mapId, run.mode); this.onState(game.state, game); return; }
      if (act === 'change' && run) { app.selectedChar = run.character.id; app.selectedDiff = run.difficulty.id; if (run.mode !== 'guard') app.selectedMap = run.mapId; app.openSetup('end', run.mode === 'guard' ? 'guard' : (run.mode === 'endless' ? 'endless' : 'adventure')); this.render(); return; }
      if (act === 'home' && run) { game.abandonRun(); this.onState(game.state, game); return; }
      if (act === 'guardTab') { this.guardTab = d.tab; this.render(); return; }
      if (act === 'towerKind') { app.guardSelectedTower = d.kind; this.render(); return; }
      if (act === 'guardLineUp') { game.upgradeGuardLine(Number(d.i)); this.render(); return; }
      if (act === 'guardLineFix') { game.repairGuardLine(Number(d.i)); this.render(); return; }
      if (act === 'guardSlot') { const gg = game.run.guard, i = Number(d.i), tw = gg.towers[i]; if (!tw) return; if (tw.kind) game.upgradeGuardTower(i); else game.buildGuardTower(i, app.guardSelectedTower || 'arrow'); this.render(); return; }
      if (act === 'guardShop') { if (game.openGuardShop()) this.onState(game.state, game); return; }
      if (act === 'guardStart') { game.startGuardWave(); this.onState(game.state, game); return; }
      if (act === 'install') { if (this.installPrompt) { this.installPrompt.prompt(); this.installPrompt = null; this.render(); } return; }
    }

    /* ---------------- 手机页面 ---------------- */
    htmlHome() {
      const m = this.game.meta;
      const best = m.bestWave || 0, wins = m.wins || 0, guardBest = m.guardBestWave || 0;
      const install = this.installPrompt ? `<button class="m-pill" data-mact="install">＋ 安装到主屏幕</button>` : '';
      const hero = B.CHAR_BY_ID[m.lastChar] || B.CHAR_BY_ID[this.app.homeHeroId] || B.CHARACTERS[0];
      const weapon = B.WEAPON_BY_ID[hero.weapon];
      const traitName = hero.trait ? hero.trait.name : (hero.badge || '芽斗士');
      const soundLabel = m.sound === false ? '♪ 关' : '♪ 开';
      return `<section class="m-page m-home">
        <header class="m-home-top">
          <div class="m-home-mark"><span class="m-home-seal">芽</span><div><b>芽斗士：萤野狂潮</b><small>BUD KNIGHTS · GLOWFIELD HORDE</small></div></div>
          <div class="m-home-top-right"><span class="m-home-ver">v${B.VERSION}</span><button class="m-pill m-home-sound" type="button" data-mact="pauseSound" aria-label="切换声音">${soundLabel}</button></div>
        </header>
        <div class="m-home-copy">
          <div class="m-home-brand"><div class="m-home-hero">${B.avatarSvg(hero)}</div><div class="m-home-title"><span class="m-kicker">萤野狂潮</span><h1>芽斗士</h1><p>${this.orientationPref() === 'portrait' ? '竖屏触控' : '横屏触控'} · 8 位芽斗士 · 32 把武器</p></div></div>
          <div class="m-home-feature"><span class="m-home-feature-kicker">上次同行的芽斗士 · ${esc(hero.name)}</span><b>${esc(hero.title || hero.badge || '')}</b><small>${esc(traitName)}${weapon ? ' · 初始武器 ' + esc(weapon.name) : ''}</small></div>
          <div class="m-home-stats">
            <span><small>冒险最佳</small><b>${best}<i>/20 波</i></b></span>
            <span><small>凯旋</small><b>${wins}<i>次</i></b></span>
            <span><small>守卫最佳</small><b>${guardBest}<i>/15 波</i></b></span>
          </div>
        </div>
        <div class="m-home-actions">
          <button class="m-btn primary m-big m-home-start" data-mact="start"><span>开始冒险</span><small>选择芽斗士 · 踏入萤野 · 20 波</small></button>
          <button class="m-btn m-big m-home-guard" data-mact="guard"><span>守卫灵种</span><small>三垣守卫 · 15 波攻城战</small></button>
          <button class="m-btn m-big m-home-endless" data-mact="endless"><span>∞ 无尽试炼</span><small>无限波次 · 每 5 波循环首领</small></button>
          <div class="m-home-links"><button class="m-pill" data-mact="guide">玩法指南</button><button class="m-pill" data-mact="fullscreen">${this.isFullscreen() ? '退出全屏' : '全屏模式'}</button><button class="m-pill" data-mact="orientationToggle">方向：${this.orientationPref() === 'portrait' ? '竖屏' : '横屏'}</button>${install}</div>
        </div>
        <div class="m-home-foot">自动瞄准自动攻击 · 双手只需移动与灵闪 · 离线可玩</div>
      </section>`;
    }

    htmlSetup() {
      const app = this.app, guard = app.selectedMode === 'guard', endless = app.selectedMode === 'endless';
      const ch = B.CHAR_BY_ID[app.selectedChar] || B.CHARACTERS[0];
      const diff = B.DIFF_BY_ID[app.selectedDiff] || B.DIFFICULTIES[0];
      const map = guard ? B.BIOMES[B.GUARD.mapId] : (B.BIOMES[app.selectedMap] || B.BIOMES.meadow);
      const chars = B.CHARACTERS.map(c => `<button class="m-pick m-char ${c.id === ch.id ? 'on' : ''}" type="button" data-mact="char" data-id="${c.id}"><span class="m-char-art">${B.avatarSvg(c, 'compact')}</span><span class="m-char-info"><b>${esc(c.name)}<em>${esc(c.title || c.badge || '')}</em></b><span class="m-char-stats">${statsHtml(c.stats)}</span></span></button>`).join('');
      const diffs = B.DIFFICULTIES.map(d => `<button class="m-pick ${d.id === diff.id ? 'on' : ''}" type="button" data-mact="diff" data-id="${d.id}"><b>${esc(d.name)}</b><small>${esc(d.tag || '')}</small></button>`).join('');
      const maps = guard ? '' : `<section class="m-setup-group"><label>世界</label><div class="m-pick-row">${B.MAP_IDS.map(id => { const b = B.BIOMES[id]; return `<button class="m-pick m-map-pick ${id === app.selectedMap ? 'on' : ''}" type="button" data-mact="map" data-id="${id}" style="--mt:${b.top};--mb:${b.bottom};--ml:${b.line};--mg:${b.glow}"><span class="m-map-thumb"><i></i></span><b>${esc(b.name)}</b><small>${esc((b.subtitle || '').split(' · ')[0])}</small></button>`; }).join('')}</div></section>`;
      const hint = guard ? '守卫整备：进入后先布置防线与防护塔，再迎击敌潮。' : `${ch.ruleText ? '【' + ch.ruleText + '】 ' : ''}${ch.style || ''} ${diff.desc || ''}${endless ? ' 无尽试炼：没有终点波次，20波后每5波循环域主、每10波终焉首领。' : ''}`;
      const chWeapon = B.WEAPON_BY_ID[ch.weapon], chSchool = chWeapon && B.WEAPON_SCHOOLS[chWeapon.school];
      const chStage = `<div class="m-char-stage" style="--ca:${ch.palette.accent};--cb:${ch.palette.body}">
        <div class="m-cs-hero"><div class="m-cs-art">${B.avatarSvg(ch)}</div><div><span class="m-kicker">芽斗士档案 · ${esc(ch.title || '')}</span><h3>${esc(ch.name)}</h3><p>${esc(ch.blurb || ch.style || '')}</p><div class="m-cs-stats"><span class="m-pos">基础生命 ${B.BASE_HP_DISPLAY}.0</span>${statsHtml(ch.stats)}</div>${ch.ruleText ? `<div class="m-cs-rule">✦ ${esc(ch.ruleText)}</div>` : ''}</div></div>
        ${ch.skill ? `<article class="m-cs-skill active"><div class="m-cs-skill-head"><span>${esc(ch.skill.name.slice(0,1))}</span><div><i>专属主动技能 · F / 技能钮</i><b>${esc(ch.skill.name)}</b></div><em>${ch.skill.cd}s 冷却</em></div><p>${esc(ch.skill.desc)}</p></article>` : ''}
        ${ch.trait ? `<article class="m-cs-skill passive"><div class="m-cs-skill-head"><span>${esc(ch.trait.name.slice(0,1))}</span><div><i>固有被动技能 · 不可替换</i><b>${esc(ch.trait.name)}</b></div><em>全程生效</em></div><p>${esc(ch.trait.desc)}</p></article>` : ''}
        <div class="m-cs-weapon"><span>${chWeapon ? B.WEAPON_ICONS[chWeapon.id] || '' : ''}</span><div><i>初始武器</i><b>${esc(chWeapon ? chWeapon.name : '')}</b><small>${esc(chWeapon ? chWeapon.tag : '')}${chSchool ? ' · ' + chSchool.glyph + chSchool.name + '流派' : ''}</small></div></div>
      </div>`;
      return `<section class="m-page m-setup">
        <header class="m-bar"><button class="m-back" type="button" data-mact="back">‹ 返回</button><div><span class="m-kicker">${guard ? '三垣守卫 · 整备准备' : (endless ? '无尽试炼 · 无限波次' : '准备出发')}</span><b>${guard ? '守卫灵种' : (endless ? '踏入无尽试炼' : '踏入萤野')}</b></div><span class="m-note">${guard ? (this.orientationPref() === 'portrait' ? '竖屏触控' : '横屏触控') : (endless ? '∞ 波次 · 循环首领' : '20 波 · 最长 90 秒')}</span></header>
        <div class="m-setup-body">
          <section class="m-setup-group"><label>芽斗士</label><div class="m-pick-row">${chars}</div></section>
          <div class="m-setup-two">
            <section class="m-setup-group"><label>难度</label><div class="m-pick-row">${diffs}</div></section>
            ${maps}
          </div>
          ${chStage}
          <p class="m-hint">${esc(hint)}</p>
        </div>
        <footer class="m-foot"><span class="m-selection"><b>${esc(ch.name)}</b> · ${esc(diff.name)} · ${esc(map.name)}</span><button class="m-btn primary" type="button" data-mact="embark">${guard ? '进入守卫整备' : (endless ? '踏入无尽试炼' : '踏入萤野')} <i>→</i></button></footer>
      </section>`;
    }

    offerHtml(o, i) {
      const run = this.game.run, ti = B.TIERS[o.tier] || B.TIERS[0];
      let name, kind, desc, icon, stats, subtitle;
      let extra = '';
      if (o.kind === 'weapon') {
        const def = B.WEAPON_BY_ID[o.baseId], nums = B.weaponNumbers(def, o.tier);
        name = def.name; kind = `${typeLabel[def.type] || '武器'} · ${ti.name}`; desc = def.desc;
        icon = B.WEAPON_ICONS[o.baseId] || '';
        stats = `<span>DPS <b>${nums.dps}</b></span><span>伤害 <b>${nums.dmg}</b></span><span>间隔 <b>${nums.cd}s</b></span><span>数量 <b>×${nums.count}</b></span>`;
        subtitle = `${def.tag || ''}`;
        const sd = B.WEAPON_SCHOOLS[def.school], scount = B.weaponSchoolCounts(run.inventory)[def.school] || 0;
        const copies = (run.weaponCopies && run.weaponCopies[o.baseId]) || 0;
        extra = `<div class="m-offer-school" style="--sc:${sd.color}"><b>${sd.glyph} ${sd.name} ${scount}/4</b><span>${scount >= 4 ? '4件羁绊已激活' : (scount >= 2 ? '2件已激活' : sd.two)}</span>${o.echo ? '<em>✦ 回响 · 同名同阶可合成</em>' : ''}${copies >= 2 ? `<i>同名专精 ${copies >= 4 ? '★★' : '★'}</i>` : ''}</div>`;
      } else {
        const item = B.ITEM_BY_ID[o.baseId], setDef = B.ITEM_SETS[item.set];
        name = item.name; kind = `奇物 · ${setDef.name} · ${ti.name}`; desc = item.specialShort || item.flavor || '';
        icon = B.itemArtSvg(item, 'small'); stats = statsHtml(item.stats);
        subtitle = item.contract ? '双刃契约' : '整局生效';
      }
      const goldOk = run.gold >= o.price;
      const can = o.kind !== 'weapon' || this.game.canAcquireWeapon(o.baseId, o.tier);
      const merge = o.kind === 'weapon' && run.inventory.some(w => w.id === o.baseId && w.tier === o.tier && w.tier < 3);
      const disabled = o.bought || !goldOk || !can;
      const sp = (run.character && run.character.special) || {};
      const wdef = o.kind === 'weapon' ? B.WEAPON_BY_ID[o.baseId] : null;
      const restricted = !!(wdef && ((sp.allowedTypes && !sp.allowedTypes.includes(wdef.type)) || (sp.allowedSchools && !sp.allowedSchools.includes(wdef.school))));
      const label = o.bought ? '已购买' : !goldOk ? '灵砂不足' : !can ? (restricted ? '职业无法装备' : '武器栏已满') : merge ? '购买并升阶' : '购买';
      const lock = o.bought ? '' : `<button class="m-lock ${o.locked ? 'on' : ''}" type="button" data-mact="lock" data-i="${i}">${o.locked ? '已锁' : '锁定'}</button>`;
      return `<article class="m-offer" style="--tier:${ti.color}">
        <div class="m-offer-top"><span class="m-tier">${ti.short} ${ti.name}</span><span>${esc(kind)}</span>${lock}</div>
        <div class="m-offer-main"><div class="m-offer-art">${icon}</div><div class="m-offer-info"><b class="m-offer-name">${esc(name)}</b><small>${esc(subtitle)}</small><p>${esc(desc)}</p>${extra}<div class="m-offer-stats">${stats}</div></div></div>
        <button class="m-btn ${merge ? 'primary' : ''} m-buy" type="button" data-mact="buy" data-i="${i}" ${disabled ? 'disabled' : ''}>${label} <b>✦ ${o.price}</b></button>
      </article>`;
    }

    htmlShop() {
      const game = this.game, s = game.shop, run = game.run;
      if (!s) return '';
      const guard = run.mode === 'guard';
      const healPrice = game.shopHealPrice(run), rerollPrice = game.shopRerollCost(run);
      const healLabel = s.healUsed ? '药草茶已饮' : `药草茶 +25% · ✦${healPrice}`;
      const wcap = (run.character.special && run.character.special.maxWeapons) || 6;
      return `<section class="m-page m-shop">
        <header class="m-bar"><div><span class="m-kicker">${guard ? '守卫补给站' : '森间补给站'}</span><b>${guard ? `第 ${run.wave} 波整备` : `第 ${s.nextWave || run.wave + 1} 波前`}</b></div><span class="m-note">生命 ${B.fmtHp(run.hp)}/${B.fmtHp(run.maxHp)} · 物价 ×${B.shopInflation(s.nextWave || run.wave + 1).toFixed(2)} · 武器 ${run.inventory.length}/${wcap}</span><span class="m-gold">✦ ${run.gold}</span></header>
        <div class="m-offer-strip">${s.offers.map((o, i) => this.offerHtml(o, i)).join('')}</div>
        <footer class="m-foot m-shop-foot"><button class="m-pill" type="button" data-mact="reroll">刷新货架 <b>✦${rerollPrice}</b></button><button class="m-pill" type="button" data-mact="heal" ${s.healUsed || run.hp >= run.maxHp ? 'disabled' : ''}>${healLabel}</button><button class="m-btn primary" type="button" data-mact="next">${guard ? '返回守卫整备' : `前往第 ${s.nextWave || run.wave + 1} 波`} <i>→</i></button></footer>
      </section>`;
    }

    htmlLevelup() {
      const run = this.game.run;
      if (!run) return '';
      const rrCost = this.game.levelRerollCost(run.wave, run.levelChoiceRerolls || 0);
      const isMech = run.levelChoices[0] && run.levelChoices[0].kind === 'mechanic';
      const cards = run.levelChoices.map((c, i) => {
        if (c.kind === 'mechanic') return `<button class="m-upcard m-mech-card" type="button" data-mact="upgrade" data-i="${i}" style="--accent:${c.color}">
          <span class="m-up-badge">机制 · ${c.rankLabel} 阶</span><span class="m-up-seal">${c.glyph}</span><span class="m-up-tag">${esc(c.tag)}</span><strong>${esc(c.name)}</strong><span class="m-up-desc">${esc(c.desc)}</span><span class="m-up-next">${esc(c.upgradeText)}</span><span class="m-up-pick">${c.isNew ? '习得这项机制' : '升至 Ⅱ 阶'} <i>→</i></span></button>`;
        return `<button class="m-upcard" type="button" data-mact="upgrade" data-i="${i}" style="--accent:${c.gradeColor}">
          <span class="m-up-badge">${c.gradeLabel} ${esc(c.gradeName)}</span><span class="m-up-seal">${c.glyph}</span><span class="m-up-tag">${esc(c.categoryName)} · 灵光加成</span><strong>${esc(c.name)}</strong><span class="m-up-effect">${esc(c.text)}</span><span class="m-up-formula">${esc(c.formulaText)}</span><span class="m-up-pick">选择这项灵光 <i>→</i></span></button>`;
      }).join('');
      return `<section class="m-page m-level">
        <header class="m-level-head"><div><span class="m-kicker">波末灵光 · Lv.${run.level}</span><h2>${isMech ? '灵光演化' : '灵光乍现'}</h2><p>${isMech ? '选择一项机制赠予你的芽斗士。' : '三选一，轻点卡牌即可选择。'} · 波末待选 ×${run.pendingLevels}</p></div><span class="m-note">点击整张卡牌选择</span></header>
        <div class="m-level-tools"><button class="m-pill m-level-reroll" type="button" data-mact="levelupReroll" ${run.gold < rrCost ? 'disabled' : ''}>↻ 刷新灵光 <b>✦${rrCost}</b></button><span>本波灵砂刷新 · 不消耗选择次数</span></div>
        <div class="m-upcards">${cards}</div>
      </section>`;
    }

    htmlGuard() {
      const game = this.game, run = game.run, gg = run && run.guard, G = B.GUARD;
      if (!gg) return '';
      const plan = gg.wavePlan;
      const tabs = [['lines', '防线'], ['towers', '防护塔'], ['threat', '下一波']].map(([id, label]) => `<button class="m-tab ${this.guardTab === id ? 'on' : ''}" type="button" data-mact="guardTab" data-tab="${id}">${label}</button>`).join('');
      let body = '';
      if (this.guardTab === 'lines') {
        body = gg.lines.map((line, i) => {
          const def = G.lines[i], maxed = line.level >= G.lineMaxLevel;
          const upCost = game.guardLineUpgradeCost(i), fixCost = game.guardRepairCost(i);
          const pct = clamp(line.hp / Math.max(1, line.maxHp) * 100, 0, 100);
          const canUp = !maxed && gg.crystals >= upCost, canFix = line.hp < line.maxHp && gg.crystals >= fixCost;
          return `<article class="m-gline" style="--lc:${line.color}"><div class="m-gline-head"><b>${esc(line.name)}</b><span>Lv.${line.level}/${G.lineMaxLevel}</span><em>${Math.ceil(line.hp)}/${line.maxHp}</em></div><div class="m-gline-bar"><i style="width:${pct.toFixed(1)}%"></i></div><div class="m-gline-actions"><button class="m-btn small" type="button" data-mact="guardLineUp" data-i="${i}" ${canUp ? '' : 'disabled'}>${maxed ? '已满级' : `升级 Lv.${line.level + 1} · ◆${upCost}`}</button><button class="m-btn small" type="button" data-mact="guardLineFix" data-i="${i}" ${canFix ? '' : 'disabled'}>${line.hp >= line.maxHp ? '完好' : `修复 · ◆${fixCost}`}</button></div><p class="m-gline-desc">${esc(def.desc)}</p></article>`;
        }).join('');
      } else if (this.guardTab === 'towers') {
        const selKind = this.app.guardSelectedTower || 'arrow';
        const kinds = Object.entries(G.towers).map(([kind, def]) => `<button class="m-tkind ${kind === selKind ? 'on' : ''}" type="button" data-mact="towerKind" data-kind="${kind}" style="--tc:${def.color}"><b>${def.glyph}</b><span>${esc(def.name)}</span><small>◆${def.cost}</small></button>`).join('');
        const slots = gg.towers.map((tw, i) => {
          const slot = G.towerSlots[i], locked = run.wave < slot.unlockWave;
          if (tw.kind) { const def = G.towers[tw.kind], maxed = tw.level >= G.towerMaxLevel, cost = maxed ? 0 : def.upgradeCosts[tw.level - 1]; return `<button class="m-slot built" type="button" data-mact="guardSlot" data-i="${i}" style="--sc:${def.color}" ${maxed ? 'disabled' : ''}><b>${def.glyph}</b><span>${esc(def.name)} · Lv.${tw.level}</span><small>${maxed ? '已满级' : `◆${cost} 升级`}</small></button>`; }
          const def = G.towers[selKind];
          return `<button class="m-slot" type="button" data-mact="guardSlot" data-i="${i}" ${locked ? 'disabled' : ''}><b>＋</b><span>${locked ? `第 ${slot.unlockWave} 波解锁` : `建 ${esc(def.name)}`}</span><small>◆${def.cost}</small></button>`;
        }).join('');
        body = `<div class="m-tower-kinds">${kinds}</div><p class="m-hint">${esc(G.towers[selKind].desc)}</p><div class="m-slots">${slots}</div>`;
      } else {
        const gates = plan ? plan.gates : [], counts = plan ? plan.counts : {};
        const names = { crawler: '紫芽虫', hopper: '赤翅蚜', shell: '铁壳菇', guard_ram: '凿垣甲虫', guard_leaper: '越垣蛾', guard_thief: '窃晶虫' };
        body = `<article class="m-threat"><h3>第 ${run.wave} 波敌潮</h3><p>主攻：${esc(gates[0] || '—')}${gates.length > 1 ? ` · 侧翼：${esc(gates.slice(1).join(' / '))}` : ''}</p><p>共 <b>${plan ? plan.total : 0}</b> 只${plan && plan.boss ? ` · 首领：<b>${esc(plan.boss.name)}</b>` : ''}</p><div class="m-threat-counts">${Object.entries(counts).filter(([k]) => names[k]).map(([k, n]) => `<span>${names[k]} ×${n}</span>`).join('')}</div><p class="m-hint">${esc(plan && plan.boss ? plan.boss.desc : '清场后回到整备；未破防线复愈 10%，已破防线以 25% 重立。')}</p></article>`;
      }
      return `<section class="m-page m-guardpage">
        <header class="m-bar"><div><span class="m-kicker">三垣守卫</span><b>第 ${run.wave} / ${G.totalWaves} 波整备</b></div><span class="m-note">灵种 ${Math.ceil(gg.core.hp)}/${gg.core.maxHp}</span><span class="m-gold">◆ ${gg.crystals}</span></header>
        <div class="m-guard-main"><div class="m-tabs">${tabs}</div><div class="m-guard-body">${body}</div></div>
        <footer class="m-foot"><button class="m-pill" type="button" data-mact="guardShop">补给站</button><button class="m-btn primary" type="button" data-mact="guardStart">迎击第 ${run.wave} 波${plan && plan.boss ? ' · 首领' : ''} <i>→</i></button></footer>
      </section>`;
    }

    htmlPaused() {
      const game = this.game, run = game.run;
      const prof = (B.MOBILE_QUALITY[this.settings.profile] || B.MOBILE_QUALITY.balanced).label;
      const sound = game.meta.sound !== false ? '开' : '关';
      const lefty = this.settings.lefty ? '左手' : '右手';
      const stick = ['小', '中', '大'][this.settings.stick];
      const confirm = this.confirmAbandon ? `<div class="m-confirm"><p>确定放弃本局并回到营地？</p><button class="m-btn small" type="button" data-mact="cancelAbandon">继续战斗</button><button class="m-btn small danger" type="button" data-mact="abandonYes">确认放弃</button></div>` : '';
      return `<section class="m-page m-pause">
        <div class="m-pause-panel">
          <div class="m-pause-head"><span class="m-kicker">林间小憩</span><h2>冒险已暂停</h2>${run ? `<p>第 ${run.wave} 波 · ${esc(run.character.name)} · 生命 ${B.fmtHp(run.hp)}/${B.fmtHp(run.maxHp)}</p>` : ''}</div>
          <div class="m-pause-actions"><button class="m-btn primary" type="button" data-mact="resume">继续冒险 <i>→</i></button><button class="m-btn" type="button" data-mact="guide">玩法指南</button></div>
          <div class="m-settings">
            <button class="m-pill" type="button" data-mact="pauseSound">声音：${sound}</button><button class="m-pill" type="button" data-mact="quality">画质：${prof}</button><button class="m-pill" type="button" data-mact="fullscreen">${this.isFullscreen() ? '退出全屏' : '全屏模式'}</button><button class="m-pill" type="button" data-mact="orientationToggle">方向：${this.orientationPref() === 'portrait' ? '竖屏' : '横屏'}</button><button class="m-pill" type="button" data-mact="lefty">操作：${lefty}</button><button class="m-pill" type="button" data-mact="stick">摇杆：${stick}</button>${this.forceLandscape ? `<button class="m-pill" type="button" data-mact="flipLandscape">横屏方向：${this.forceDir === 'left' ? '左' : '右'}</button><button class="m-pill" type="button" data-mact="exitForceLandscape">退出强制横屏</button>` : ''}
          </div>
          ${confirm}
          <div class="m-pause-foot"><button class="m-linkbtn" type="button" data-mact="abandonAsk">回到营地</button><span>画质只影响清晰度与粒子，不影响战斗数值。</span></div>
        </div>
      </section>`;
    }

    htmlEnd() {
      const run = this.game.run; if (!run) return '';
      const win = run.result === 'victory', guard = run.mode === 'guard';
      const title = guard ? (win ? '灵种长明' : '星环黯淡') : (win ? '萤野重归宁静' : '萤火暂熄');
      const sub = guard ? (win ? '十五波敌潮退去，三垣的灯仍然亮着。' : '灵种熄灭了，但种子还在土里。') : (win ? '凋零之王倒下了，第一缕晨光落在你的叶尖。' : '别灰心，下一片叶子会在春天重新发芽。');
      const time = fmtTime(run.timePlayed || 0);
      return `<section class="m-page m-end">
        <div class="m-end-panel">
          <span class="m-kicker">${guard ? (win ? '守卫成功' : '守卫失败') : (win ? '凯旋' : '挑战结束')} · ${esc(run.difficulty.name || '')}</span>
          <h2>${title}</h2><p>${esc(sub)}${run.retryCount > 0 ? ` · 已重试 ${run.retryCount} 次` : ''}</p>
          <div class="m-end-stats"><div><span>抵达波次</span><b>${run.wave}${guard ? '/15' : '/20'}</b></div><div><span>击败敌人</span><b>${run.totalKills || 0}</b></div><div><span>战斗时间</span><b>${time}</b></div><div><span>携带奇物</span><b>${run.items.length}</b></div></div>
          <div class="m-end-actions">${!win ? `<button class="m-btn primary" type="button" data-mact="retry">重试本波 <i>→</i></button>` : ''}<button class="m-btn ${win ? 'primary' : ''}" type="button" data-mact="again">再战一场</button><button class="m-btn" type="button" data-mact="change">更换芽斗士</button><button class="m-pill" type="button" data-mact="home">回到营地</button></div>
        </div>
      </section>`;
    }

    /* ---------------- 手机 HUD ---------------- */
    updateHud(game, force) {
      if (!this.root) return;
      if (!force && performance.now() - this._lastHudAt < 95) return;
      const state = game.state;
      if (state !== 'wave' && state !== 'waveend') return;
      const run = game.run; if (!run) return;
      this._lastHudAt = performance.now();
      const sig = this._sig;
      if (this._avatarId !== run.character.id) {
        this._avatarId = run.character.id;
        $('mh-avatar').innerHTML = B.avatarSvg(run.character, 'compact');
        $('mh-name').textContent = run.character.name;
      }
      const hpPct = clamp(run.hp / Math.max(1, run.maxHp) * 100, 0, 100);
      $('mh-hp-fill').style.width = hpPct.toFixed(1) + '%';
      $('mh-hp-text').textContent = `${B.fmtHp(run.hp)} / ${B.fmtHp(run.maxHp)}${run.shield > 0.05 ? ` · 护膜 ${B.fmtHp(run.shield)}` : ''}`;
      $('mh-level').textContent = `Lv.${run.level}${run.pendingLevels > 0 ? ` · 待选×${run.pendingLevels}` : ''}`;
      $('mh-xp-fill').style.width = clamp(run.xp / Math.max(1, run.xpNext) * 100, 0, 100).toFixed(1) + '%';
      $('mh-gold').textContent = `✦ ${run.gold}`;
      if (this.skillBtn && run.character.skill) {
        const sk = run.character.skill, sccd = Math.max(0, run.activeSkillCd || 0);
        const slabel = `${sccd > 0 ? sccd.toFixed(1) + 's' : '就绪'}`;
        this.skillBtn.classList.remove('hidden'); this.skillBtn.classList.toggle('ready', sccd <= 0);
        if (this._skillSig !== sk.name + '|' + slabel) {
          this._skillSig = sk.name + '|' + slabel;
          $('m-skill-name').textContent = sk.name;
          $('m-skill-cd').textContent = slabel;
          this.skillBtn.title = `${sk.name}：${sk.desc}`;
        }
      }
      const guard = run.mode === 'guard' && run.guard;
      $('mh-crystal').classList.toggle('hidden', !guard);
      if (guard) $('mh-crystal').textContent = `◆ ${run.guard.crystals}`;
      const total = run.mode === 'endless' ? '∞' : (guard ? B.GUARD.totalWaves : B.TOTAL_WAVES);
      $('mh-wave').textContent = `第 ${run.wave} / ${total} 波`;
      let timer = '', prog = 0, hazard = '';
      if (guard) {
        const gg = run.guard, remain = Math.max(0, gg.waveTotal - gg.spawned + game.enemies.filter(e => !e.dead).length);
        timer = game.state === 'guardprep' ? '整备' : `敌潮剩 ${remain}`;
        prog = gg.waveTotal > 0 ? clamp((gg.waveTotal - remain) / gg.waveTotal, 0, 1) : 0;
      } else {
        const remaining = Math.max(0, run.waveDuration - run.waveTime);
        timer = fmtTime(remaining); prog = clamp(run.waveTime / Math.max(1, run.waveDuration), 0, 1);
        const mapEvent = B.MAP_EVENTS[game.biome] || B.MAP_EVENTS.meadow;
        if (run.eventBuffTime > 0) hazard = `天象 · ${mapEvent.name} ${Math.ceil(run.eventBuffTime)}s`;
        else if ((game.hazards || []).length) hazard = `天象 · ${mapEvent.name}${(game.hazards || []).some(h => h.t >= h.warn) ? ' · 注意脚下' : ' · 预警'}`;
        else if (run.hazardCd > 0) hazard = `天象 · ${mapEvent.name} ${Math.ceil(run.hazardCd)}s`;
        if (run.fieldEvent && !run.fieldEvent.done) {
          const fe = (B.FIELD_EVENT_BY_ID || {})[run.fieldEvent.id];
          if (fe) {
            const eventText = `事件 · ${fe.name} ${Math.max(0, Math.ceil(run.fieldEvent.at - run.waveTime))}s`;
            hazard = hazard ? `${hazard} ｜ ${eventText}` : eventText;
          }
        }
      }
      $('mh-timer').textContent = timer;
      $('mh-timer').classList.toggle('guard', !!guard);
      $('mh-timer').classList.toggle('overtime', !!run.overtime);
      $('mh-wfill').style.width = (prog * 100).toFixed(1) + '%';
      $('mh-hazard').textContent = hazard;
      let mi = 0;
      if (guard) {
        const coreFrac = run.guard.core.hp / Math.max(1, run.guard.core.maxHp);
        mi = coreFrac < 0.35 ? 2 : (coreFrac < 0.65 ? 1 : 0);
      } else if (game.boss && !game.boss.dead) {
        mi = game.boss.enraged ? 2 : (game.boss.hp / Math.max(1, game.boss.maxHp) < 0.5 ? 1 : 0);
      } else {
        const frac = run.waveTime / Math.max(0.1, run.waveDuration);
        mi = frac >= 0.8 ? 2 : (frac >= 0.55 ? 1 : 0);
      }
      B.audio.setIntensity(mi);
      // 护甲/boss/guard 低频 DOM 更新
      let extraSig = '';
      if (game.boss && !game.boss.dead) {
        this.bossEl.classList.remove('hidden');
        $('m-boss-name').textContent = game.boss.name;
        $('m-boss-hp').textContent = `${Math.ceil(game.boss.hp)} / ${game.boss.maxHp}`;
        $('m-boss-fill').style.width = clamp(game.boss.hp / Math.max(1, game.boss.maxHp) * 100, 0, 100).toFixed(1) + '%';
      } else this.bossEl.classList.add('hidden');
      if (guard) {
        this.guardEl.classList.remove('hidden');
        extraSig = ggSig(run.guard);
        if (this._guardSig !== extraSig) {
          this._guardSig = extraSig;
          this.guardEl.innerHTML = `<div class="mg-core"><span>灵种</span><div class="mg-bar"><i style="width:${clamp(run.guard.core.hp / run.guard.core.maxHp * 100, 0, 100).toFixed(1)}%"></i></div><b>${Math.ceil(run.guard.core.hp)}</b></div><div class="mg-lines">${run.guard.lines.map(l => `<span class="mg-line" style="--lc:${l.color}"><i>${l.short}</i><em style="width:${clamp(l.hp / Math.max(1, l.maxHp) * 100, 0, 100).toFixed(1)}%"></em></span>`).join('')}</div>`;
        }
      } else this.guardEl.classList.add('hidden');
      // 机制徽章
      const owned = B.MECHANICS.filter(m => (run.mechanics || {})[m.id]);
      const cds = run.mechanicCd || {}, counts = run.mechanicCounters || {};
      const mechSig = owned.map(m => `${m.id}${run.mechanics[m.id]}:${m.id === 'echo' ? counts.echo || 0 : ''}:${m.id === 'cloudpiercer' ? counts.cloudpiercer || 0 : ''}:${m.id === 'firefly' ? counts.firefly || 0 : ''}:${Math.ceil((cds[m.id] || 0) * 10)}`).join('|');
      if (mechSig !== this._mechSig) {
        this._mechSig = mechSig;
        $('mh-mech').innerHTML = owned.map(m => {
          const rank = run.mechanics[m.id];
          let tray = '';
          if (m.id === 'echo') tray = `${Math.min(rank >= 2 ? 2 : 3, counts.echo || 0)}/${rank >= 2 ? 2 : 3}`;
          else if (m.id === 'cloudpiercer') tray = `${Math.min(rank >= 2 ? 4 : 5, counts.cloudpiercer || 0)}/${rank >= 2 ? 4 : 5}`;
          else if (m.id === 'firefly') tray = `${Math.min(rank >= 2 ? 9 : 12, counts.firefly || 0)}/${rank >= 2 ? 9 : 12}`;
          else if (m.id === 'overbloom' && run.shield > 0.5) tray = `盾${Math.ceil(run.shield)}`;
          return `<span class="mh-mech-chip" style="--mc:${m.color}" title="${m.name} · ${m.tag}"><i>${m.glyph}</i><em>${rank === 1 ? 'Ⅰ' : 'Ⅱ'}</em>${tray ? `<small>${tray}</small>` : ''}</span>`;
        }).join('');
      }
      this.touch.updateDash(run);
    }

    /* ---------------- 横幅、提示、指南 ---------------- */
    showBanner(title, sub, type) {
      if (!this.bannerEl) return;
      const el = this.bannerEl;
      el.className = `m-banner show ${type || ''}`;
      el.innerHTML = `<small>${type === 'boss' || type === 'danger' ? '首领来袭' : type === 'clear' ? '整备完成' : '萤野冒险'}</small><b>${esc(title)}</b><span>${esc(sub || '')}</span>`;
      clearTimeout(this._bannerTimer);
      this._bannerTimer = setTimeout(() => el.classList.remove('show'), type === 'boss' ? 2900 : 2200);
    }

    showToast(message, type) {
      if (!this.toastEl) return;
      const node = document.createElement('div');
      node.className = `m-toast ${type || 'info'}`;
      node.textContent = message;
      this.toastEl.appendChild(node);
      requestAnimationFrame(() => node.classList.add('show'));
      setTimeout(() => { node.classList.remove('show'); setTimeout(() => node.remove(), 260); }, 2300);
      while (this.toastEl.children.length > 3) this.toastEl.firstElementChild.remove();
    }

    openGuide() {
      const secs = (B.GUIDE_SECTIONS || []).map(s => `<section class="m-guide-sec"><h3>${s.icon} ${esc(s.title)}</h3>${s.lines.map(l => `<p>${l}</p>`).join('')}</section>`).join('');
      this.modal.innerHTML = `<div class="m-modal-panel"><header><b>玩法指南</b><button class="m-pill" type="button" data-mact="closeModal">关闭 ✕</button></header><div class="m-modal-scroll"><section class="m-guide-touch"><h3>手机触控操作（横屏 / 竖屏）</h3><p><b>左拇指</b>在左侧触控区任意位置按下并拖动：移动芽斗士；松开即停（竖屏时触控区在左下半屏）。</p><p><b>右拇指</b>点右下角「闪」：向当前移动方向灵闪，带短暂无敌。</p><p><b>屏幕方向</b>：主页或暂停设置里点「方向：横屏 / 竖屏」。横屏视野更开阔；竖屏时冒险舞台位于上方、触控区在下半屏。若当前方向与手机朝向不一致会自动暂停并提示；内置浏览器锁竖屏时也可用「强制横屏」。</p><p>自动瞄准、自动攻击、自动拾取。右上角「Ⅱ」暂停。</p></section>${secs}<section class="m-guide-sec"><h3>安装与离线</h3><p>Android Chrome 菜单「安装应用」；iPhone Safari 分享菜单「添加到主屏幕」。以上需要在 HTTPS 站点访问。</p></section></div></div>`;
      this.modal.classList.remove('hidden'); this.modalOpen = true;
    }

    closeModal() {
      this.modal.classList.add('hidden'); this.modal.innerHTML = ''; this.modalOpen = false;
    }

    /* ---------------- 性能守护 ---------------- */
    startPerfWatch() {
      this._perf = { ts: 0, ema: 0, slow: 0 };
      this._perfBound = t => {
        if (this.game.state === 'wave' && !document.hidden) {
          if (this._perf.ts) {
            const d = t - this._perf.ts;
            this._perf.ema = this._perf.ema ? this._perf.ema * 0.92 + d * 0.08 : d;
            if (this._perf.ema > 24) { this._perf.slow++; if (this._perf.slow > 60) { this.lowerProfile(); this._perf.slow = 0; } }
            else this._perf.slow = 0;
          }
          this._perf.ts = t;
        } else this._perf.ts = 0;
        if (this.root) requestAnimationFrame(this._perfBound);
      };
      requestAnimationFrame(this._perfBound);
    }

    lowerProfile() {
      const i = profileOrder.indexOf(this.settings.profile);
      if (i <= 0) return;
      this.settings.profile = profileOrder[i - 1];
      this.saveSettings(); this.applyProfile(true);
      this.showToast(`检测到帧率偏低，已切换到「${B.MOBILE_QUALITY[this.settings.profile].label}」画质。`, 'info');
    }
  }

  function ggSig(gg) {
    return gg.core.hp + '|' + gg.core.maxHp + '|' + gg.lines.map(l => l.hp + '|' + l.maxHp + '|' + l.level).join(',');
  }

  B.Mobile = { attach(app) { if (!wantsMobile()) return null; const m = new Mobile(app); app.mobile = m; m.attach(); return m; } };
})(window.BUD);
