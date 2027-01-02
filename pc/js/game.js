/* 《芽斗士：萤野狂潮》 — 核心玩法与数值逻辑
 * 渲染方法位于 render.js，界面绑定位于 ui.js。
 */
(function (B) {
  'use strict';

  const W = 1600;
  const H = 900;
  const TAU = Math.PI * 2;
  const ARENA = { x: 42, y: 106, w: 1516, h: 756 };
  const SAVE_KEY = 'budbound_save_v1';
  const WEAPON_BY_ID = Object.fromEntries(B.WEAPONS.map(w => [w.id, w]));
  const ITEM_BY_ID = Object.fromEntries(B.ITEMS.map(i => [i.id, i]));
  const CHAR_BY_ID = Object.fromEntries(B.CHARACTERS.map(c => [c.id, c]));
  const DIFF_BY_ID = Object.fromEntries(B.DIFFICULTIES.map(d => [d.id, d]));
  const GUARD_LINE_HP_MULT = [1, 1.28, 1.6, 1.98, 2.42];
  const GUARD_CORE_RADIUS = 46;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
  function angleDiff(a, b) {
    let d = (a - b) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  }
  function weightedPick(pool) {
    let total = 0;
    for (const item of pool) total += item[1];
    let r = Math.random() * total;
    for (const item of pool) {
      r -= item[1];
      if (r <= 0) return item[0];
    }
    return pool[pool.length - 1][0];
  }
  function shuffle(array) {
    const a = array.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function xpForLevel(level) {
    const l = Math.max(0, level - 1);
    // v5 节奏：前 10 级保持原有成长速度，11 级起逐步拉高升级经验，把一局选牌压回约 18–22 次。
    const late = 1 + 0.6 * Math.max(0, level - 10);
    return Math.round((22 + 16 * l + 2.3 * Math.pow(l, 1.55)) * late);
  }

  class Game {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cb = callbacks || {};
      const fit0 = Math.min((window.innerWidth || 1600) / W, (window.innerHeight || 900) / H);
      this.fitScale = fit0;
      this.quality = 'high';
      this.dpr = this.computeDpr(fit0);
      canvas.width = Math.round(W * this.dpr);
      canvas.height = Math.round(H * this.dpr);

      this.state = 'home';
      this.time = 0;
      this.worldTime = 0;
      this.lastFrame = performance.now();
      this.run = null;
      this.shop = null;
      this.levelActor = 1;
      this.carriedLocks = [];
      this.overlayReturn = 'wave';
      this.boss = null;
      this.uid = 1;
      this.enemies = [];
      this.projectiles = [];
      this.eProjectiles = [];
      this.pickups = [];
      this.zones = [];
      this.tethers = [];
      this.mines = [];
      this.echoQueue = [];
      this.hazards = [];
      this.guardGems = [];
      this.obstacles = [];
      this.fx = [];
      this.floatTexts = [];
      this.particles = [];
      this.shake = 0;
      this.hurtFlash = 0;
      this.hitStop = 0; this.hitStopCd = 0; this.swingSeq = 0; this._swingHits = new Map();
      this.levelFlash = 0;
      this.biome = 'meadow';
      this.groundCache = {};
      this.homeBgCanvas = null;
      this.homeHeroId = B.CHARACTERS[0].id;
      this.weaponImages = {};
      this.keys = Object.create(null);
      this.meta = this.loadMeta();
      if (B.GRAPHICS[this.meta.graphics]) this.quality = this.meta.graphics;
      this.applyResolution();
      this.homeHeroId = this.meta.lastChar || B.CHARACTERS[0].id;
      this.fireflies = this.makeFireflies();
      this.preloadWeaponImages();
      this.bindInput();
      this.loopBound = this.loop.bind(this);
      this.lastFrame = performance.now();
      requestAnimationFrame(this.loopBound);
    }

    computeDpr(scale) {
      const preset = B.GRAPHICS[this.quality] || B.GRAPHICS.high;
      const base = (window.devicePixelRatio || 1) * scale;
      return Math.min(preset.max, Math.max(preset.min, base * preset.super));
    }

    applyResolution() {
      const next = this.computeDpr(this.fitScale || 1);
      if (Math.abs(next - this.dpr) > 0.01) {
        this.dpr = next;
        this.canvas.width = Math.round(W * next);
        this.canvas.height = Math.round(H * next);
        this.groundCache = {};
        this._vignetteCanvas = null;
      }
    }

    setResolutionScale(scale) {
      this.fitScale = scale;
      this.applyResolution();
    }

    setQuality(key) {
      if (!B.GRAPHICS[key] || this.quality === key) return false;
      this.quality = key;
      this.meta.graphics = key;
      this.saveMeta();
      this.applyResolution();
      return true;
    }

    cycleQuality() {
      const order = B.GRAPHICS_ORDER || ['standard', 'high', 'ultra'];
      const i = order.indexOf(this.quality);
      const next = order[(i + 1) % order.length];
      this.setQuality(next);
      return next;
    }

    /* ---------------- 存档 ---------------- */
    loadMeta() {
      const base = {
        bestWave: 0, runs: 0, wins: 0, totalKills: 0, totalGold: 0,
        bestKills: 0, bestTime: 0, winsBy: {}, sound: true,
        lastChar: 'aya', lastDiff: 'normal', lastMap: 'meadow', lastMode: 'adventure',
        guardWins: 0, guardBestWave: 0, guardBestStars: 0, graphics: 'high'
      };
      try {
        const raw = window.localStorage.getItem(SAVE_KEY);
        if (raw) Object.assign(base, JSON.parse(raw));
      } catch (err) { /* 无痕模式或 file:// 禁用本地存储时仍可游玩 */ }
      if (!base.winsBy || typeof base.winsBy !== 'object') base.winsBy = {};
      return base;
    }

    saveMeta() {
      try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(this.meta)); } catch (err) { /* ignore */ }
    }

    setSound(on) {
      this.meta.sound = !!on;
      B.audio.setEnabled(!!on);
      this.saveMeta();
    }

    /* ---------------- 输入 ---------------- */
    bindInput() {
      window.addEventListener('keydown', (ev) => {
        const code = ev.code;
        if (this.state === 'wave' && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
          ev.preventDefault();
        }
        if (ev.repeat) return;
        this.keys[code] = true;
        if (this.state === 'wave' && (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight')) {
          this.tryDash();
        }
        if (this.state === 'wave' && !ev.repeat && (code === 'Enter' || code === 'Numpad0') && this.run && this.run.mode === 'coop') {
          ev.preventDefault(); this.castAllySkill();
        }
      });
      window.addEventListener('keyup', (ev) => { this.keys[ev.code] = false; });
      window.addEventListener('blur', () => { this.keys = Object.create(null); });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.state === 'wave') this.pause();
      });
    }

    getMoveInput() {
      let x = 0, y = 0;
      const k = this.keys;
      const arrowsSolo = !(this.run && this.run.ally);
      if (k.KeyA || (arrowsSolo && k.ArrowLeft)) x -= 1;
      if (k.KeyD || (arrowsSolo && k.ArrowRight)) x += 1;
      if (k.KeyW || (arrowsSolo && k.ArrowUp)) y -= 1;
      if (k.KeyS || (arrowsSolo && k.ArrowDown)) y += 1;
      const len = Math.hypot(x, y);
      if (len > 0) { x /= len; y /= len; }
      if (len > 0 && this.view3d && this.view3d.active) {
        const yaw = this.view3d.yaw || 0;
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const rx = x * c - y * s, ry = x * s + y * c;
        x = rx; y = ry;
      }
      return { x, y, len };
    }

    tryDash() {
      if (this.state !== 'wave' || !this.run || this.run.dead) return;
      const run = this.run, p = run.player;
      if (run.dashCd > 0 || p.dashTime > 0) return;
      const mv = this.getMoveInput();
      let dx = mv.x, dy = mv.y;
      if (mv.len === 0) {
        if (this.view3d && this.view3d.active) {
          dx = Math.sin(this.view3d.yaw || 0); dy = -Math.cos(this.view3d.yaw || 0);
        } else {
          dx = p.lastMoveX; dy = p.lastMoveY;
          if (!dx && !dy) { dx = Math.cos(p.facing); dy = Math.sin(p.facing); }
        }
      }
      p.dashX = dx; p.dashY = dy;
      p.dashTime = 0.19;
      run.dashCd = 2.8 * (run.mechanics && run.mechanics.dash_nova >= 2 ? 0.8 : 1);
      run.invuln = Math.max(run.invuln, 0.3);
      this.addFxRing(p.x, p.y, 14, 52, 0.32, '#c9ffee');
      this.addBurst(p.x, p.y, 8, run.character.palette.light, 150);
      B.audio.sfx('dash');
    }

    /* ---------------- 状态切换 ---------------- */
    emitState() { if (this.cb.onState) this.cb.onState(this.state, this); }

    setState(next, force) {
      const changed = this.state !== next;
      this.state = next;
      if (changed || force) this.emitState();
    }

    pause() {
      if (this.state !== 'wave' || !this.run) return;
      this.setState('paused');
    }

    resume() {
      if (this.state !== 'paused') return;
      this.setState('wave');
    }

    abandonRun() {
      if (!this.run) { this.setState('home'); return; }
      this.finalizeRun('abandon');
      this.run = null;
      this.shop = null;
      this.boss = null;
      this.enemies = [];
      this.projectiles = [];
      this.eProjectiles = [];
      this.pickups = [];
      this.keys = Object.create(null);
      this.setState('home');
    }

    finalizeRun(result) {
      const run = this.run;
      if (!run) return;
      const meta = this.meta;
      if (!this._runFinalizeBaseline) {
        this._runFinalizeBaseline = {
          totalKills: meta.totalKills || 0, totalGold: meta.totalGold || 0,
          bestKills: meta.bestKills || 0, bestTime: meta.bestTime || 0,
          wins: meta.wins || 0, winsBy: Object.assign({}, meta.winsBy || {}),
          guardWins: meta.guardWins || 0, guardBestWave: meta.guardBestWave || 0, guardBestStars: meta.guardBestStars || 0
        };
      }
      const base = this._runFinalizeBaseline;
      // 每次结算都从本局开始前的记录重新计算，重试后不会重复累计击败 / 灵砂 / 胜场。
      meta.totalKills = base.totalKills; meta.totalGold = base.totalGold;
      meta.bestKills = base.bestKills; meta.bestTime = base.bestTime;
      meta.wins = base.wins; meta.winsBy = Object.assign({}, base.winsBy);
      meta.guardWins = base.guardWins; meta.guardBestWave = base.guardBestWave; meta.guardBestStars = base.guardBestStars;
      run.recorded = true;
      meta.totalKills = (meta.totalKills || 0) + (run.totalKills || 0);
      meta.totalGold = (meta.totalGold || 0) + (run.totalGold || 0);
      meta.bestKills = Math.max(meta.bestKills || 0, run.totalKills || 0);
      meta.bestTime = Math.max(meta.bestTime || 0, run.timePlayed || 0);
      if (run.mode === 'guard') {
        const frac = run.guard ? run.guard.core.hp / Math.max(1, run.guard.core.maxHp) : 0;
        const stars = result === 'victory' ? (frac >= 0.8 ? 3 : (frac >= 0.4 ? 2 : 1)) : 0;
        run.guardStars = stars;
        meta.guardWins = (meta.guardWins || 0) + (result === 'victory' ? 1 : 0);
        meta.guardBestWave = Math.max(meta.guardBestWave || 0, Math.min(B.GUARD.totalWaves, run.wave || 0));
        meta.guardBestStars = Math.max(meta.guardBestStars || 0, stars);
      } else if (result === 'victory') {
        meta.wins = (meta.wins || 0) + 1;
        meta.winsBy = meta.winsBy || {};
        const id = run.difficulty.id;
        meta.winsBy[id] = (meta.winsBy[id] || 0) + 1;
      }
      this.saveMeta();
    }

    /* ---------------- 创建一局 ---------------- */
    startRun(characterId, difficultyId, mapId, mode, coopCharacterId) {
      if (this.view3d && this.view3d.active) this.view3d.deactivate();
      const character = CHAR_BY_ID[characterId] || B.CHARACTERS[0];
      const difficulty = DIFF_BY_ID[difficultyId] || B.DIFFICULTIES[0];
      const guardMode = mode === 'guard';
      const endlessMode = mode === 'endless';
      const coopMode = mode === 'coop';
      const chosenMap = guardMode ? B.GUARD.mapId : (B.BIOMES[mapId] ? mapId : (B.BIOMES[this.meta.lastMap] ? this.meta.lastMap : 'meadow'));
      this.meta.runs = (this.meta.runs || 0) + 1;
      this.meta.lastChar = character.id;
      this.meta.lastDiff = difficulty.id;
      if (!guardMode) this.meta.lastMap = chosenMap;
      this.meta.lastMode = guardMode ? 'guard' : (endlessMode ? 'endless' : (coopMode ? 'coop' : 'adventure'));
      this.saveMeta();
      this.homeHeroId = character.id;
      this.carriedLocks = [];
      this.retrySnapshot = null;
      this._runFinalizeBaseline = null;
      this.uid = 1;
      this.enemies = [];
      this.projectiles = [];
      this.eProjectiles = [];
      this.pickups = [];
      this.zones = [];
      this.hazards = [];
      this.guardGems = [];
      this.obstacles = [];
      this.fx = [];
      this.floatTexts = [];
      this.particles = [];
      this.boss = null;
      this.shake = 0;
      this.hurtFlash = 0;
      this.hitStop = 0; this.hitStopCd = 0; this.swingSeq = 0; this._swingHits = new Map();
      this.shop = null;
      this.worldTime = 0;
      this.keys = Object.create(null);

      const run = {
        character, difficulty, mapId: chosenMap, mode: guardMode ? 'guard' : (endlessMode ? 'endless' : (coopMode ? 'coop' : 'adventure')), result: null, recorded: false, dead: false, shopOwner: 1,
        retryCount: 0,
        level: 1, xp: 0, xpNext: xpForLevel(1), pendingLevels: 0, upgradePicks: 0, upgradePityIV: 0, statDraftCount: 0,
        mechanics: {}, mechanicCd: { backlash: 0, dash_nova: 0, firefly: 0 },
        mechanicReady: { backlash: 0 },
        mechanicCounters: { echo: 0, cloudpiercer: 0, firefly: 0, overbloomAccum: 0, overbloomTick: 0 },
        shield: 0, shieldTime: 0, lastAttackBase: 8,
        levelChoices: [],
        gold: 12 + ((character.special && character.special.startGold) || 0), hp: 1, maxHp: 1, stats: {}, selectedWeapon: 0,
        statBonus: {}, items: [], inventory: [],
        wave: 1, waveTime: 0, waveDuration: B.waveDuration(1),
        traitCd: 0, resonance: 0, summons: [], summonCd: 0.8,
        weaponCopies: {}, activeSkillCd: 0, activeSkillCdMax: 0, skillBuffTime: 0,
        skillGuardTime: 0, skillGuardFactor: 1, skillRegenTime: 0, skillRegenRate: 0, firetailTime: 0, rapidTrack: null,
        waveKills: 0, totalKills: 0,
        waveGold: 0, totalGold: 0, waveXp: 0, totalXp: 0,
        goldRemainder: 0,
        wishSet: null, eventBuff: null, eventBuffTime: 0, hazardCd: 0, fieldEvent: null,
        damageDealt: 0, timePlayed: 0, wavesCleared: 0,
        dashCd: 0, invuln: 0.9, spawnTimer: 0.55,
        bossSpawned: false, bossWarned: false, overtime: false,
        eliteSchedule: [], waveEndTimer: 0, lastSummary: null,
        player: {
          x: W / 2, y: H / 2 + 20, r: 17, vx: 0, vy: 0,
          facing: -Math.PI / 2, aimAngle: -Math.PI / 2, aimTime: 0,
          lastMoveX: 0, lastMoveY: -1, dashX: 1, dashY: 0, dashTime: 0,
          walkT: 0, hitFlash: 0, trail: []
        }
      };
      if (coopMode) run.ally = { x: W / 2 + 72, y: H / 2 + 48, r: 15, vx: 0, vy: 0, walkT: 0, facing: -Math.PI / 2, aimAngle: -Math.PI / 2, aimTime: 0, lastMoveX: 0, lastMoveY: -1 };
      this.run = run;
      this.recalcStats(false);
      run.hp = run.maxHp;
      this.acquireWeapon(character.weapon, 0, true);
      if (coopMode) this.initCoopRun(coopCharacterId);
      if (guardMode) {
        this.initGuardRun();
        this.enterGuardPrep(true);
        return;
      }
      this.beginWave();
    }

    /* ---------------- v4.18 本地双人：P2 独立角色/装备/经济/升级 ---------------- */
    withActor(owner, fn) {
      const run = this.run, p2 = run && run.ally;
      if (owner !== 2 || !p2 || this._actorOwner === 2) return fn();
      const keys = ['character','stats','statBonus','inventory','items','gold','weaponCopies','level','xp','xpNext','pendingLevels','upgradePicks','statDraftCount','upgradePityIV','levelChoices','levelChoiceRerolls','mechanics','mechanicCd','mechanicReady','mechanicCounters','shield','shieldTime','maxHp','hp','lastAttackBase','activeSkillCd','activeSkillCdMax','skillBuffTime','skillGuardTime','skillGuardFactor','skillRegenTime','skillRegenRate','firetailTime','rapidTrack','invuln','dashCd','traitCd','summons','summonCd'];
      const saved = { player: run.player };
      for (const k of keys) { saved[k] = run[k]; if (Object.prototype.hasOwnProperty.call(p2, k)) run[k] = p2[k]; }
      run.player = p2;
      this._actorOwner = 2;
      try { return fn(); }
      finally {
        for (const k of keys) if (Object.prototype.hasOwnProperty.call(p2, k)) p2[k] = run[k];
        for (const k of keys) run[k] = saved[k];
        run.player = saved.player;
        this._actorOwner = 0;
      }
    }

    initCoopRun(coopCharacterId) {
      const run = this.run, a = run.ally;
      if (!a) return;
      let ch2 = CHAR_BY_ID[coopCharacterId];
      if (!ch2) ch2 = B.CHARACTERS.find(c => c.id !== run.character.id) || run.character;
      Object.assign(a, {
        character: ch2, level: 1, xp: 0, xpNext: xpForLevel(1), pendingLevels: 0, upgradePicks: 0, upgradePityIV: 0, statDraftCount: 0,
        statBonus: {}, stats: {}, maxHp: 1, hp: 0, gold: 12, items: [], inventory: [], weaponCopies: {}, levelChoices: [], levelChoiceRerolls: 0,
        mechanics: {}, mechanicCd: { backlash: 0, dash_nova: 0, firefly: 0 }, mechanicReady: { backlash: 0 },
        mechanicCounters: { echo: 0, cloudpiercer: 0, firefly: 0, overbloomAccum: 0, overbloomTick: 0 },
        shield: 0, shieldTime: 0, lastAttackBase: 8, activeSkillCd: 0, activeSkillCdMax: 0, skillBuffTime: 0, skillGuardTime: 0,
        skillGuardFactor: 1, skillRegenTime: 0, skillRegenRate: 0, firetailTime: 0, rapidTrack: null, pendingWeapon: null, facing: -Math.PI / 2, aimAngle: -Math.PI / 2,
        invuln: 0, dashCd: 0, traitCd: 0, downed: false, downTimer: 0, reviveProgress: 0,
        summons: [], summonCd: 0.8
      });
      const w = { uid: this.uid++, id: ch2.weapon, tier: 0, cd: .12, allyCd: .12, flash: 1, targetAngle: 0 };
      a.inventory.push(w); a.weaponCopies[ch2.weapon] = 1;
      this.withActor(2, () => { this.recalcStats(false); this.run.hp = this.run.maxHp; });
    }

    addAllyXp(value) {
      const a = this.run && this.run.ally;
      if (!a) return;
      const mapMods = (B.BIOMES[this.run.mapId] && B.BIOMES[this.run.mapId].mods) || {};
      a.xp += value * (mapMods.xpMul || 1);
      while (a.xp >= a.xpNext) { a.xp -= a.xpNext; a.level++; a.pendingLevels++; a.xpNext = xpForLevel(a.level); }
    }

    rollP2Choices(isReroll) {
      const run = this.run, a = run && run.ally;
      if (!a) return;
      this.withActor(2, () => this.rollLevelChoices(!!isReroll));
    }

    castAllySkill() {
      const run = this.run, a = run && run.ally;
      if (!run || !a || a.downed || this.state !== 'wave' || !a.character || !a.character.skill) return false;
      let ok = false;
      this.withActor(2, () => { ok = this.castCharacterSkill(); });
      if (ok) this.addFloatText(a.x, a.y - 54, `P2 · ${a.character.skill.name}`, a.character.skill.color || '#ffe28a', 20);
      return ok;
    }

    openAllyLevelUp(returnTo) {
      const run = this.run, a = run && run.ally;
      if (!a || !a.pendingLevels) return false;
      this.overlayReturn = returnTo || 'shop';
      this.levelActor = 2;
      a.levelChoiceRerolls = 0;
      this.withActor(2, () => { this.run.levelChoiceRerolls = 0; this.rollLevelChoices(false); });
      this.levelFlash = 1;
      this.setState('levelup');
      B.audio.sfx('levelup');
      return true;
    }

    recalcStats(healDelta) {
      const run = this.run;
      if (!run) return;
      const oldMax = run.maxHp || 0;
      const s = Object.assign({}, B.BASE_STATS);
      let hpFlat = 100;
      const addStats = (obj, weight) => {
        if (!obj) return;
        const w = weight == null ? 1 : weight;
        for (const key in obj) {
          if (key === 'maxHp') hpFlat += obj[key] * w;
          else s[key] = (s[key] || 0) + obj[key] * w;
        }
      };
      if (run.character && run.character.stats) addStats(run.character.stats);
      addStats(run.statBonus);
      const itemCounts = {};
      for (const itemId of run.items) itemCounts[itemId] = (itemCounts[itemId] || 0) + 1;
      const seenItems = {};
      for (const itemId of run.items) {
        const item = ITEM_BY_ID[itemId];
        if (!item) continue;
        seenItems[itemId] = (seenItems[itemId] || 0) + 1;
        // 同名奇物：前 3 件全额生效，第 4 件起每件只提供 50% 属性（负属性同样衰减）。
        const stackWeight = (itemCounts[itemId] > 3 && seenItems[itemId] > 3) ? 0.5 : 1;
        addStats(item.stats, stackWeight);
      }
      // 奇物共鸣：同套系 3 / 6 件时追加额外属性。
      const setState = B.getSetState(run.items);
      for (const set of setState) {
        for (const bonus of set.active) addStats(bonus.stats);
      }
      // 地图赐福：只修改玩家面板与掉落，不改变敌人基础数据。
      const mapMods = (B.BIOMES[run.mapId] && B.BIOMES[run.mapId].mods) || {};
      if (mapMods.stats) addStats(mapMods.stats);
      if (run.eventBuff) addStats(run.eventBuff);
      // v5 最终面板硬上限：在角色、升级卡、奇物、共鸣、地图赐福全部相加之后统一生效。
      // 仅限制正收益；负面属性仍保留其原有下限（例如低移速装备的代价不会被“封顶”掉）。
      const cap = B.UPGRADE_STAT_CAPS;
      s.maxHp = Math.min(cap.maxHp, Math.max(10, Math.round(hpFlat)));
      s.regen = clamp(s.regen, 0, cap.regen);
      s.speed = clamp(s.speed, -60, cap.speed);
      s.attackSpeed = clamp(s.attackSpeed, -70, cap.attackSpeed);
      s.pickup = clamp(s.pickup, 20, cap.pickup);
      s.damage = clamp(s.damage, 0, cap.damage);
      s.crit = clamp(s.crit, 0, cap.crit);
      s.critDmg = clamp(s.critDmg, 0, cap.critDmg);
      s.armor = clamp(s.armor, 0, cap.armor);
      s.dodge = clamp(s.dodge, -25, cap.dodge);
      s.lifesteal = clamp(s.lifesteal, 0, cap.lifesteal);
      s.range = clamp(s.range, -30, cap.range);
      s.harvest = clamp(s.harvest, 0, cap.harvest);
      s.luck = clamp(s.luck, -100, cap.luck);
      run.stats = s;
      run.maxHp = s.maxHp;
      if (!run.hp || run.hp <= 0) run.hp = oldMax ? Math.min(run.hp || 1, s.maxHp) : s.maxHp;
      if (healDelta && s.maxHp > oldMax) run.hp += (s.maxHp - oldMax);
      if (run.hp > s.maxHp) run.hp = s.maxHp;
    }

    /* ---------------- 波次开始 ---------------- */
    beginWave() {
      const run = this.run;
      if (!run) return;
      const wave = run.wave;
      this.retrySnapshot = JSON.stringify(run);
      run.waveTime = 0;
      run.waveDuration = B.waveDuration(wave);
      const hadBuff = !!run.eventBuff;
      run.eventBuff = null;
      run.eventBuffTime = 0;
      const mapEvent = B.MAP_EVENTS[run.mapId] || B.MAP_EVENTS.meadow;
      run.hazardCd = mapEvent.first;
      run.fieldEvent = null;
      if (wave >= 2 && run.mode !== 'guard' && !B.isBossWave(wave) && B.FIELD_EVENTS && B.FIELD_EVENTS.length && Math.random() < 0.72) {
        const fpool = B.FIELD_EVENTS.filter(ev => wave >= (ev.minWave || 1) && !(ev.id === 'swarm' && run.horde));
        if (fpool.length) {
          let ftotal = 0; for (const ev of fpool) ftotal += ev.weight || 1;
          let froll = Math.random() * ftotal, chosen = fpool[0];
          for (const ev of fpool) { froll -= ev.weight || 1; if (froll <= 0) { chosen = ev; break; } }
          run.fieldEvent = { id: chosen.id, at: run.waveDuration * rand(0.28, 0.66), done: false };
        }
      }
      this.hazards = [];
      run.waveKills = 0;
      run.waveGold = 0;
      run.waveXp = 0;
      run.spawnTimer = 0.55;
      run.bossSpawned = false;
      run.bossWarned = false;
      run.horde = B.isHordeWave(wave);
      run.overtime = false;
      run.dashCd = 0;
      run.invuln = 0.9;
      run.eliteSchedule =
        wave === 6 ? [{ t: 5.5, done: false }] :
        wave === 11 ? [{ t: 6, done: false }] :
        wave === 15 || wave === 18 ? [{ t: 5, done: false }, { t: 12, done: false }] : [];
      if (run.mode === 'endless' && wave > 20) run.eliteSchedule = [{ t: run.waveDuration * .22, done: false }, { t: run.waveDuration * .52, done: false }, { t: run.waveDuration * .8, done: false }];
      const p = run.player;
      p.x = W / 2; p.y = H / 2 + 18; p.vx = 0; p.vy = 0;
      p.dashTime = 0; p.trail = []; p.aimTime = 0; p.facing = -Math.PI / 2;
      p.aimAngle = -Math.PI / 2;
      if (run.ally) { const a = run.ally; a.x = p.x + 72; a.y = p.y + 30; a.vx = 0; a.vy = 0; a.walkT = 0; a.aimTime = 0; a.facing = -Math.PI / 2; a.aimAngle = -Math.PI / 2; if (a.downed || !(a.hp > 0)) { a.downed = false; a.hp = Math.max(1, Math.ceil(a.maxHp * .5)); } a.downTimer = 0; a.reviveProgress = 0; a.invuln = 1.2; }
      if (run.ally && run.ally.inventory) run.ally.inventory.forEach(w => { w.allyCd = 0.25; w.flash = 0; w.cd = 0; });
      this.enemies = [];
      this.projectiles = [];
      this.eProjectiles = [];
      this.pickups = [];
      this.zones = [];
      this.tethers = [];
      this.mines = [];
      this.echoQueue = [];
      this.hazards = [];
      this.fx = [];
      this.floatTexts = [];
      this.particles = [];
      this.boss = null;
      this.shake = 0;
      this.hurtFlash = 0;
      this.hitStop = 0; this.hitStopCd = 0;
      this.worldTime = 0;
      run.summons = [];
      run.summonCd = 0.8;
      run.traitCd = Math.max(0, run.traitCd || 0);
      run.activeSkillCd = 0; run.activeSkillCdMax = 0; run.skillBuffTime = 0; run.skillGuardTime = 0; run.skillGuardFactor = 1;
      run.skillRegenTime = 0; run.skillRegenRate = 0; run.firetailTime = 0; run.rapidTrack = null;
      for (const k of ['sporefeed', 'thundercharge', 'school_blade', 'school_blast', 'school_element']) run.mechanicCd[k] = 0;
      run.inventory.forEach((w, i) => {
        w.cd = 0.15 + Math.random() * 0.22;
        w.allyCd = 0.25 + i * 0.09;
        w.flash = 0;
        w.orbitAngle = (w.orbitAngle || 0) + i * 0.6;
        w.orbitHitTimes = new Map();
      });
      this.biome = B.BIOMES[run.mapId] ? run.mapId : 'meadow';
      this.obstacles = B.getMapObstacles(this.biome).map(o => ({ ...o, sortY: o.y + o.r * 0.45 }));
      if (hadBuff) this.recalcStats(false);
      if ((this.meta.bestWave || 0) < wave) { this.meta.bestWave = wave; this.saveMeta(); }
      this.setState('wave');
      const biome = B.BIOMES[this.biome];
      const wTheme = B.WAVE_THEMES && B.WAVE_THEMES[wave];
      const sub = B.isBossWave(wave) ? `${biome.name} · 首领正在苏醒…` : (run.horde ? `${biome.name} · 兽潮来袭 · 大量敌人正在聚集` : (wTheme ? `${biome.name} · ${wTheme.name} · 敌人组合发生变化` : biome.subtitle));
      if (this.cb.onBanner) this.cb.onBanner(`第 ${wave} 波`, sub, B.isBossWave(wave) ? 'boss' : ((run.horde || wTheme) ? 'danger' : 'wave'));
      B.audio.sfx('waveStart');
      if (this.cb.onHud) this.cb.onHud(this);
    }

    startNextWave() {
      if (this.state !== 'shop' || !this.shop || !this.run) return;
      if (this.run.mode === 'guard') {
        // 守卫模式的补给站只是整备页签；返回整备，不推进波次，也保留当前货架。
        this.setState('guardprep');
        return;
      }
      this.carriedLocks = this.shop.offers.filter(o => o.locked && !o.bought);
      this.run.wave = this.shop.nextWave;
      this.shop = null;
      this.beginWave();
    }

    finishWave() {
      if (this.state !== 'wave' || !this.run) return;
      const run = this.run;
      this.collectAllPickups(true);
      for (const e of this.enemies) {
        if (!e.dead && e.spawnT <= 0) this.addBurst(e.x, e.y, e.boss ? 28 : 4, e.def.color, 125);
      }
      this.enemies = [];
      this.projectiles = [];
      this.eProjectiles = [];
      this.zones = [];
      this.hazards = [];
      this.boss = null;
      if (run.eventBuff || run.eventBuffTime > 0) {
        run.eventBuff = null; run.eventBuffTime = 0;
        this.recalcStats(false);
      }
      this.addFxRing(run.player.x, run.player.y, 18, 150, 0.55, '#baffd9');
      const endTheme = B.WAVE_THEMES && B.WAVE_THEMES[run.wave];
      const bonus = 5 + Math.floor((run.wave - 1) * 1.2) + (run.horde ? 4 + Math.floor(run.wave / 2) : 0) + (endTheme ? 2 : 0);
      this.addGold(bonus, true);
      run.wavesCleared = run.wave;
      run.lastSummary = {
        wave: run.wave, kills: run.waveKills, gold: run.waveGold,
        xp: run.waveXp, time: run.waveTime, bonus
      };
      run.waveEndTimer = 0.95;
      this.saveMeta();
      this.setState('waveend');
      if (this.cb.onBanner) this.cb.onBanner('波次肃清', `第 ${run.wave} 波完成 · 灵砂 +${run.waveGold} · 波末奖励 +${bonus}`, 'clear');
      B.audio.sfx('waveClear');
    }

    proceedAfterWave() {
      const run = this.run;
      if (!run) return;
      if (run.mode === 'guard') {
        if (run.pendingLevels > 0) { this.openLevelUp('guardprep'); return; }
        this.enterGuardPrep(true);
        return;
      }
      // v4.12：所有升级统一在波末处理；最终波也要先把待选灵光选完再结算。
      const finalWave = run.mode !== 'endless' && run.wave >= B.TOTAL_WAVES;
      if (run.pendingLevels > 0) { this.openLevelUp(finalWave ? 'victory' : 'shop'); return; }
      if (run.mode === 'coop' && run.ally && run.ally.pendingLevels > 0) { this.openAllyLevelUp(finalWave ? 'victory' : 'shop'); return; }
      if (finalWave) { this.endRun('victory'); return; }
      this.enterShop();
    }

    /* ---------------- 守卫模式：三垣守卫 ---------------- */
    initGuardRun() {
      const run = this.run, G = B.GUARD;
      run.guard = {
        lines: G.lines.map(def => ({
          id: def.id, name: def.name, short: def.short, radius: def.radius, color: def.color,
          level: 1, baseHp: def.maxHp, maxHp: Math.round(def.maxHp), hp: Math.round(def.maxHp),
          reduction: def.reduction, corrodeTime: 0, hitFlash: 0, rebuilt: false
        })),
        core: { hp: G.core.maxHp, maxHp: G.core.maxHp, hitFlash: 0 },
        crystals: 20, crystalsEarned: 20,
        towers: G.towerSlots.map(() => ({ kind: null, level: 0, cd: 0, disabled: 0 })),
        wavePlan: null, queue: [], spawnCursor: 0, spawned: 0, waveTotal: 0, active: false,
        playerRevivedThisWave: false, linesBroken: 0
      };
    }

    enterGuardPrep(fresh) {
      const run = this.run;
      if (!run || run.mode !== 'guard' || !run.guard) return;
      const gg = run.guard;
      if (fresh || !gg.wavePlan || gg.wavePlan.wave !== run.wave) {
        gg.wavePlan = B.buildGuardWave(run.wave, run.difficulty);
      }
      if (fresh) this.shop = null;
      gg.active = false;
      this.setState('guardprep');
    }

    openGuardShop() {
      const run = this.run;
      if (!run || run.mode !== 'guard' || this.state !== 'guardprep') return false;
      if (this.shop) this.setState('shop');
      else this.enterShop();
      return true;
    }

    startGuardWave() {
      const run = this.run;
      if (!run || run.mode !== 'guard' || this.state !== 'guardprep') return false;
      this.beginGuardWave();
      return true;
    }

    beginGuardWave() {
      const run = this.run, gg = run.guard, G = B.GUARD, p = run.player;
      if (!gg) return;
      const plan = gg.wavePlan || B.buildGuardWave(run.wave, run.difficulty);
      gg.wavePlan = plan;
      this.retrySnapshot = JSON.stringify(run);
      this.shop = null;
      run.waveTime = 0; run.waveDuration = 1;
      run.waveKills = 0; run.waveGold = 0; run.waveXp = 0;
      run.invuln = 1.2; run.dashCd = 0; run.overtime = false;
      run.bossSpawned = false; run.bossWarned = false; run.waveEndTimer = 0;
      p.x = G.center.x; p.y = G.center.y + 148; p.vx = p.vy = 0; p.dashTime = 0; p.trail = [];
      p.aimTime = 0; p.facing = -Math.PI / 2; p.aimAngle = -Math.PI / 2;
      this.enemies = []; this.projectiles = []; this.eProjectiles = []; this.pickups = [];
      this.zones = []; this.hazards = []; this.guardGems = [];
      this.fx = []; this.floatTexts = []; this.particles = []; this.boss = null;
      this.obstacles = []; this.shake = 0; this.hurtFlash = 0; this.worldTime = 0;
      run.inventory.forEach((w, i) => {
        w.cd = 0.15 + Math.random() * 0.22; w.flash = 0;
        w.orbitAngle = (w.orbitAngle || 0) + i * 0.6; w.orbitHitTimes = new Map();
      });
      gg.towers.forEach(t => { t.disabled = 0; t.cd = t.kind ? 0.25 : 0; });
      gg.lines.forEach(l => { l.hitFlash = 0; l.corrodeTime = 0; l.rebuilt = false; });
      gg.core.hitFlash = 0;
      gg.queue = plan.queue.slice();
      gg.spawnCursor = 0; gg.spawned = 0; gg.waveTotal = plan.total; gg.active = true;
      gg.playerRevivedThisWave = false;
      this.biome = G.mapId;
      this.setState('wave');
      const gate = G.gates[plan.mainGate];
      const sub = `${gate.name}主攻 · 敌潮共 ${plan.total} 只${plan.boss ? ` · ${plan.boss.name}正在逼近` : ''}`;
      if (this.cb.onBanner) this.cb.onBanner(`第 ${run.wave} 波 · 守卫灵种`, sub, plan.boss ? 'boss' : 'wave');
      B.audio.sfx('waveStart');
      if (this.cb.onHud) this.cb.onHud(this);
    }

    updateGuardWave(dt) {
      const run = this.run, gg = run.guard;
      if (!run || !gg) return;
      run.waveTime += dt;
      this.updateGuardLines(dt);
      this.updatePlayer(dt);
      if (this.state !== 'wave') return;
      this.updateGuardSpawning(dt);
      if (this.state !== 'wave') return;
      this.updateOrbitWeapons(dt);
      if (this.state !== 'wave') return;
      this.updateWeapons(dt);
      if (this.state !== 'wave') return;
      this.updateEnemies(dt);
      if (this.state !== 'wave') return;
      this.updateProjectiles(dt);
      if (this.state !== 'wave') return;
      this.updateZones(dt);
      if (this.state !== 'wave') return;
      this.updateEnemyProjectiles(dt);
      if (this.state !== 'wave') return;
      this.updateGuardTowers(dt);
      if (this.state !== 'wave') return;
      this.updateGuardGems(dt);
      if (this.state !== 'wave') return;
      this.updatePickups(dt);
      if (this.state !== 'wave') return;
      this.updateParticles(dt);
      this.updateFx(dt);
      this.updateFloatTexts(dt);
      if (this.state !== 'wave') return;
      if (gg.active && gg.spawnCursor >= gg.queue.length && this.enemies.length === 0) this.finishGuardWave();
    }

    finishGuardWave() {
      const run = this.run, gg = run.guard, G = B.GUARD;
      if (!run || run.mode !== 'guard' || !gg || this.state !== 'wave') return;
      const cleared = run.wave;
      this.settleGuardGems();
      this.collectAllPickups(true);
      for (const e of this.enemies) {
        if (!e.dead) this.addBurst(e.x, e.y, 4, e.def.color, 125);
      }
      this.enemies = []; this.projectiles = []; this.eProjectiles = []; this.zones = [];
      this.hazards = []; this.boss = null; gg.active = false;
      for (const line of gg.lines) {
        if (line.hp <= 0) { line.hp = Math.max(1, Math.round(line.maxHp * 0.25)); line.rebuilt = true; }
        else line.hp = Math.min(line.maxHp, line.hp + Math.round(line.maxHp * 0.10));
        line.corrodeTime = 0; line.hitFlash = 0;
      }
      if (gg.lines[2].level >= 5 && gg.core.hp > 0) {
        gg.core.hp = Math.min(gg.core.maxHp, gg.core.hp + Math.ceil(gg.core.maxHp * 0.03));
      }
      this.addFxRing(run.player.x, run.player.y, 18, 150, 0.55, '#ffe6a0');
      const bonus = 4 + Math.floor(cleared * 1.1);
      this.addGold(bonus, true);
      run.wavesCleared = cleared;
      run.lastSummary = {
        wave: cleared, kills: run.waveKills, gold: run.waveGold,
        xp: run.waveXp, time: run.waveTime, bonus
      };
      if (cleared >= G.totalWaves) {
        this.saveMeta();
        this.endRun('victory');
        return;
      }
      run.wave = cleared + 1;
      run.waveEndTimer = 0.85;
      this.setState('waveend');
      if (this.cb.onBanner) this.cb.onBanner('防线守住了！', `第 ${cleared} 波肃清 · 留存灵晶 ${gg.crystals} · 准备下一波`, 'clear');
      B.audio.sfx('waveClear');
    }

    settleGuardGems() {
      const run = this.run, gg = run.guard;
      if (!gg || !this.guardGems.length) { this.guardGems = []; return 0; }
      const total = this.guardGems.reduce((s, g) => s + g.value, 0);
      const gain = Math.floor(total * 0.6);
      gg.crystals += gain; gg.crystalsEarned += gain;
      this.guardGems = [];
      if (total > 0 && this.cb.onToast) this.cb.onToast(`未拾取的灵晶回收：${total} × 60% = +${gain}`, 'info');
      return gain;
    }

    updateGuardGems(dt) {
      const run = this.run, gg = run.guard, p = run.player;
      const magnet = Math.max(85, 70 + (run.stats.pickup || 0) * 0.35);
      for (let i = this.guardGems.length - 1; i >= 0; i--) {
        const g = this.guardGems[i];
        g.age = (g.age || 0) + dt;
        const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1;
        if (g.pulled || d < magnet) {
          g.pulled = true;
          const desired = Math.min(760, 240 + g.age * 260 + Math.max(0, magnet - d) * 3.5);
          const k = Math.min(1, dt * 8);
          g.vx = (g.vx || 0) + (dx / d * desired - (g.vx || 0)) * k;
          g.vy = (g.vy || 0) + (dy / d * desired - (g.vy || 0)) * k;
          if (d < p.r + 14) {
            gg.crystals += g.value; gg.crystalsEarned += g.value;
            this.addFloatText(p.x + rand(-8, 8), p.y - 32, `+${g.value} 灵晶`, '#ffe08a', 17);
            this.addBurst(g.x, g.y, 3, '#ffe08a', 90);
            B.audio.sfx('gold');
            this.guardGems.splice(i, 1);
            continue;
          }
        } else {
          g.vx = (g.vx || 0) * Math.pow(0.02, dt);
          g.vy = (g.vy || 0) * Math.pow(0.02, dt);
        }
        g.x = clamp(g.x + (g.vx || 0) * dt, ARENA.x + 18, ARENA.x + ARENA.w - 18);
        g.y = clamp(g.y + (g.vy || 0) * dt, ARENA.y + 18, ARENA.y + ARENA.h - 18);
      }
    }

    dropGuardGems(e) {
      if (!e) return;
      let value = 1, kind = 'chip';
      if (e.boss) { value = 12; kind = 'radiant'; }
      else if (e.guardRole === 'thief') { value = e.guardCarry || 1; kind = value >= 4 ? 'star' : 'chip'; }
      else if (e.elite) { value = 4; kind = 'star'; }
      if (e.guardCarry && e.guardRole !== 'thief') { value += e.guardCarry; if (value >= 4) kind = 'star'; }
      e.guardCarry = 0;
      if (value <= 0) return;
      this.guardGems.push({
        x: clamp(e.x + rand(-10, 10), ARENA.x + 20, ARENA.x + ARENA.w - 20),
        y: clamp(e.y + rand(-10, 10), ARENA.y + 20, ARENA.y + ARENA.h - 20),
        value, kind, age: 0, seed: Math.random() * 10,
        vx: rand(-50, 50), vy: rand(-50, 50), pulled: false
      });
      if (this.guardGems.length > 130) this.guardGems.splice(0, this.guardGems.length - 130);
    }

    guardEnemyLineDamage(e) {
      let d = e.dmg * (e.elite ? 1.25 : 0.78) + 1.5;
      if (e.guardRole === 'ram') d *= 2.05;
      else if (e.guardRole === 'leaper') d *= 0.9;
      if (e.boss) d *= (e.kind === 'boss_final' ? 3.6 : 3.2);
      return d;
    }

    updateGuardLines(dt) {
      const gg = this.run && this.run.guard;
      if (!gg) return;
      for (const line of gg.lines) {
        if (line.hitFlash > 0) line.hitFlash = Math.max(0, line.hitFlash - dt * 4.5);
        if (line.corrodeTime > 0) line.corrodeTime = Math.max(0, line.corrodeTime - dt);
      }
      if (gg.core.hitFlash > 0) gg.core.hitFlash = Math.max(0, gg.core.hitFlash - dt * 4.5);
    }

    breakGuardLine(index) {
      const run = this.run, gg = run && run.guard, G = B.GUARD;
      const line = gg && gg.lines[index];
      if (!line) return;
      line.hp = 0; line.hitFlash = 0; line.corrodeTime = 0; gg.linesBroken++;
      const a = Math.atan2(run.player.y - G.center.y, run.player.x - G.center.x);
      this.addFxRing(G.center.x, G.center.y, line.radius * 0.95, line.radius * 1.12, 0.65, line.color);
      this.addBurst(G.center.x + Math.cos(a) * line.radius, G.center.y + Math.sin(a) * line.radius, 16, line.color, 240);
      this.shake = Math.max(this.shake, 12);
      B.audio.sfx('explode');
      if (this.cb.onToast) this.cb.onToast(`防线崩解：${line.name} 被攻破了！`, 'warn');
    }

    damageGuardLine(index, amount, source) {
      const run = this.run, gg = run && run.guard, G = B.GUARD;
      const line = gg && gg.lines[index];
      if (!line || line.hp <= 0 || amount <= 0) return 0;
      const actual = Math.max(1, Math.round(amount * (1 - line.reduction) * (line.corrodeTime > 0 ? 1.3 : 1)));
      line.hp = Math.max(0, line.hp - actual);
      line.hitFlash = Math.max(line.hitFlash || 0, 0.75);
      const ang = source ? Math.atan2(source.y - G.center.y, source.x - G.center.x) : Math.random() * TAU;
      const px = G.center.x + Math.cos(ang) * line.radius;
      const py = G.center.y + Math.sin(ang) * line.radius;
      if (Math.random() < 0.6) this.addBurst(px, py, source && source.boss ? 5 : 2, line.color, 100);
      if (source && source.boss) this.addFloatText(px + rand(-8, 8), py - 10, `-${actual}`, line.color, 19);
      // 外篱 Lv3：反伤；Lv5：反伤并减速。
      if (line.id === 'outer' && line.level >= 3 && source && !source.dead) {
        this.hitEnemy(source, Math.max(1, actual * 0.35), {
          trueDamage: true, noCrit: true, noLifesteal: true, silent: true, source: 'outer_thorns'
        });
        if (!source.dead && line.level >= 5) {
          source.slowTime = Math.max(source.slowTime || 0, 1.4);
          source.slowFactor = Math.min(source.slowFactor || 1, 0.74);
        }
      }
      if (line.hp <= 0) this.breakGuardLine(index);
      return actual;
    }

    damageGuardCore(amount, source) {
      const run = this.run, gg = run && run.guard, G = B.GUARD;
      if (!gg || gg.core.hp <= 0) return false;
      let mult = 1;
      if (gg.lines[2].level >= 3) mult *= 0.85;
      const actual = Math.max(1, Math.round(amount * mult));
      gg.core.hp = Math.max(0, gg.core.hp - actual);
      gg.core.hitFlash = 0.85;
      this.shake = Math.max(this.shake, 5);
      this.addFxRing(G.center.x, G.center.y, GUARD_CORE_RADIUS * 0.55, GUARD_CORE_RADIUS + 42, 0.4, '#ff9db5');
      this.addFloatText(G.center.x + rand(-10, 10), G.center.y - 52, `-${actual}`, '#ffb3c2', 23);
      if (gg.core.hp <= 0) {
        this.endRun('defeat');
        return true;
      }
      return false;
    }

    guardLineUpgradeCost(index) {
      const gg = this.run && this.run.guard, def = B.GUARD.lines[index];
      if (!gg || !def) return Infinity;
      const line = gg.lines[index];
      if (line.level >= B.GUARD.lineMaxLevel) return Infinity;
      return def.upgradeCosts[line.level - 1];
    }

    guardRepairCost(index) {
      const gg = this.run && this.run.guard;
      if (!gg || !gg.lines[index]) return Infinity;
      const line = gg.lines[index];
      if (line.hp >= line.maxHp) return 0;
      const full = line.id === 'outer' ? 18 : (line.id === 'mid' ? 26 : 40);
      return Math.max(1, Math.ceil((1 - line.hp / line.maxHp) * full));
    }

    upgradeGuardLine(index) {
      const run = this.run, gg = run && run.guard, G = B.GUARD;
      if (!run || run.mode !== 'guard' || this.state !== 'guardprep' || !gg) return false;
      const line = gg.lines[index], def = G.lines[index];
      if (!line || line.level >= G.lineMaxLevel) return false;
      const cost = G.lines[index].upgradeCosts[line.level - 1];
      if (gg.crystals < cost) { if (this.cb.onToast) this.cb.onToast('灵晶不足，无法升级防线。', 'warn'); return false; }
      gg.crystals -= cost; line.level++;
      line.maxHp = Math.round(def.maxHp * GUARD_LINE_HP_MULT[line.level - 1]);
      line.hp = line.maxHp;
      if (this.cb.onToast) this.cb.onToast(`${line.name} 升至 Lv.${line.level} · 耐久 ${line.maxHp}`, 'merge');
      B.audio.sfx('merge');
      this.emitState();
      return true;
    }

    repairGuardLine(index) {
      const run = this.run, gg = run && run.guard;
      if (!run || run.mode !== 'guard' || this.state !== 'guardprep' || !gg) return false;
      const line = gg.lines[index];
      if (!line || line.hp >= line.maxHp) return false;
      const cost = this.guardRepairCost(index);
      if (gg.crystals < cost) { if (this.cb.onToast) this.cb.onToast('灵晶不足，无法修复防线。', 'warn'); return false; }
      gg.crystals -= cost; line.hp = line.maxHp;
      if (this.cb.onToast) this.cb.onToast(`${line.name} 已修复 · 消耗 ${cost} 灵晶`, 'heal');
      B.audio.sfx('heal');
      this.emitState();
      return true;
    }

    buildGuardTower(slotIndex, kind) {
      const run = this.run, gg = run && run.guard, G = B.GUARD;
      if (!run || run.mode !== 'guard' || this.state !== 'guardprep' || !gg) return false;
      const slot = G.towerSlots[slotIndex], tw = gg.towers[slotIndex], def = G.towers[kind];
      if (!slot || !tw || !def || tw.kind) return false;
      if (run.wave < slot.unlockWave) { if (this.cb.onToast) this.cb.onToast(`这座塔基将在第 ${slot.unlockWave} 波前解锁。`, 'warn'); return false; }
      if (gg.crystals < def.cost) { if (this.cb.onToast) this.cb.onToast('灵晶不足，无法建造防护塔。', 'warn'); return false; }
      gg.crystals -= def.cost;
      tw.kind = kind; tw.level = 1; tw.cd = 0.35; tw.disabled = 0;
      if (this.cb.onToast) this.cb.onToast(`建造 ${def.name} · 消耗 ${def.cost} 灵晶`, 'good');
      B.audio.sfx('buy');
      this.emitState();
      return true;
    }

    upgradeGuardTower(slotIndex) {
      const run = this.run, gg = run && run.guard, G = B.GUARD;
      if (!run || run.mode !== 'guard' || this.state !== 'guardprep' || !gg) return false;
      const tw = gg.towers[slotIndex];
      if (!tw || !tw.kind) return false;
      if (tw.level >= G.towerMaxLevel) { if (this.cb.onToast) this.cb.onToast('这座塔已经满级。', 'info'); return false; }
      const def = G.towers[tw.kind];
      const cost = def.upgradeCosts[tw.level - 1];
      if (gg.crystals < cost) { if (this.cb.onToast) this.cb.onToast('灵晶不足，无法升级防护塔。', 'warn'); return false; }
      gg.crystals -= cost; tw.level++; tw.cd = Math.min(tw.cd || 0.4, 0.4);
      if (this.cb.onToast) this.cb.onToast(`${def.name} 升至 Lv.${tw.level}`, 'merge');
      B.audio.sfx('merge');
      this.emitState();
      return true;
    }

    updateGuardSpawning(dt) {
      const run = this.run, gg = run.guard, G = B.GUARD;
      while (gg.spawnCursor < gg.queue.length && gg.queue[gg.spawnCursor].t <= run.waveTime) {
        const entry = gg.queue[gg.spawnCursor++];
        const gate = G.gates[entry.gate] || G.gates[0];
        const angle = Math.atan2(gate.y - G.center.y, gate.x - G.center.x);
        const side = rand(-72, 72), out = rand(-6, 26);
        const x = clamp(gate.x + Math.cos(angle + Math.PI / 2) * side + Math.cos(angle) * out, ARENA.x + 30, ARENA.x + ARENA.w - 30);
        const y = clamp(gate.y + Math.sin(angle + Math.PI / 2) * side + Math.sin(angle) * out, ARENA.y + 30, ARENA.y + ARENA.h - 30);
        const e = this.spawnEnemy(entry.kind, x, y, {
          spawnT: entry.boss ? 1.05 : rand(0.5, 0.78), elite: entry.elite,
          guardEntry: entry, name: entry.name, bossSpecial: entry.special, bossSpecialName: entry.specialName,
          hpScale: entry.hpScale
        });
        if (e) {
          e.guardRole = e.def.guardRole || e.guardRole || null;
          e.guardGate = entry.gate;
          gg.spawned++;
          if (entry.boss) {
            this.boss = e;
            this.shake = Math.max(this.shake, 11);
            if (this.cb.onBanner) this.cb.onBanner(e.name, `攻城首领 · ${e.guardBossSpecialName || '击退它，守住灵种！'}`, 'boss');
            B.audio.sfx('boss');
          }
        }
      }
    }

    updateGuardEnemyMovement(e, dt) {
      const run = this.run, p = run.player, gg = run.guard, G = B.GUARD;
      if (e.guardRole === 'thief') { this.updateGuardThief(e, dt); return; }
      const pd = Math.hypot(p.x - e.x, p.y - e.y);
      if (e.guardAggro) { if (pd > 225) e.guardAggro = false; }
      else if (pd < 130) { e.guardAggro = true; e.guardAtWall = false; e.attackTimer = Math.min(e.attackTimer, 0.45); }
      if (e.guardAggro) { this.updateEnemyMovement(e, dt); return; }
      const intact = [];
      for (let i = 0; i < 3; i++) if (gg.lines[i].hp > 0) intact.push(i);
      let idx = intact.length ? intact[0] : -1;
      if (e.guardRole === 'leaper') idx = intact.length > 1 ? intact[1] : -1;
      const targetRadius = (idx >= 0 ? gg.lines[idx].radius : GUARD_CORE_RADIUS) + e.r * 0.38;
      const a = Math.atan2(e.y - G.center.y, e.x - G.center.x);
      const tx = G.center.x + Math.cos(a) * targetRadius;
      const ty = G.center.y + Math.sin(a) * targetRadius;
      const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
      if (d > 3) {
        const sp = e.speed * (e.slowTime > 0 ? e.slowFactor : 1);
        e.x = clamp(e.x + dx / d * Math.min(d, sp * dt), ARENA.x + 18, ARENA.x + ARENA.w - 18);
        e.y = clamp(e.y + dy / d * Math.min(d, sp * dt), ARENA.y + 18, ARENA.y + ARENA.h - 18);
      }
      const atWall = d < 8 + e.r * 0.12;
      if (!atWall) e.guardAtWall = false;
      else if (!e.guardAtWall) { e.guardAtWall = true; e.attackTimer = Math.min(e.attackTimer, rand(0.3, 0.65)); }
      if (atWall) {
        e.attackTimer -= dt;
        if (e.attackTimer <= 0) {
          const baseInterval = e.guardRole === 'ram' ? 1.28 : (e.guardRole === 'leaper' ? 0.86 : 0.98);
          e.attackTimer = baseInterval + rand(0, 0.18);
          if (idx >= 0) this.damageGuardLine(idx, this.guardEnemyLineDamage(e), e);
          else this.damageGuardCore(this.guardEnemyLineDamage(e) * (e.guardRole === 'leaper' ? 1.15 : 1), e);
        }
      }
    }

    updateGuardThief(e, dt) {
      const run = this.run, gg = run.guard, G = B.GUARD, p = run.player;
      const slow = e.slowTime > 0 ? e.slowFactor : 1;
      let target = e.guardGemTarget;
      if (target && !this.guardGems.includes(target)) target = null;
      if (e.guardCarry > 0 || !target) {
        if (!e.guardCarry) {
          let best = null, bd = 1e9;
          for (const g of this.guardGems) { const d = Math.hypot(g.x - e.x, g.y - e.y); if (d < bd) { bd = d; best = g; } }
          if (best) target = best;
        }
        if (!target) {
          const gate = G.gates[e.guardGate == null ? 0 : e.guardGate] || G.gates[0];
          const dx = gate.x - e.x, dy = gate.y - e.y, d = Math.hypot(dx, dy) || 1;
          e.x += dx / d * e.speed * slow * dt; e.y += dy / d * e.speed * slow * dt;
          if (d < 28) {
            e.dead = true;
            this.addBurst(e.x, e.y, 5, '#ffe08a', 90);
            if (e.guardCarry > 0) {
              if (this.cb.onToast) this.cb.onToast(`窃晶虫带走了 ${e.guardCarry} 灵晶！`, 'warn');
              e.guardCarry = 0;
            }
          }
          return;
        }
      }
      if (target) {
        e.guardGemTarget = target;
        const dx = target.x - e.x, dy = target.y - e.y, d = Math.hypot(dx, dy) || 1;
        e.x += dx / d * e.speed * slow * dt; e.y += dy / d * e.speed * slow * dt;
        if (d < e.r + 18) {
          e.guardCarry = (e.guardCarry || 0) + target.value;
          this.guardGems.splice(this.guardGems.indexOf(target), 1);
          e.guardGemTarget = null;
          this.addFloatText(e.x, e.y - e.r - 12, '窃晶！', '#ffe08a', 18);
          B.audio.sfx('gold');
        }
      }
    }

    triggerGuardBossSpecial(e) {
      const run = this.run, gg = run.guard, G = B.GUARD, p = run.player;
      if (!e || !e.boss) return;
      const idx = gg.lines.findIndex(l => l.hp > 0);
      const line = idx >= 0 ? gg.lines[idx] : null;
      const special = e.guardBossSpecial || 'devour';
      if (special === 'ram') {
        if (line) this.damageGuardLine(idx, this.guardEnemyLineDamage(e) * 2.1, e);
        else this.damageGuardCore(this.guardEnemyLineDamage(e) * 1.8, e);
        this.addFxRing(e.x, e.y, e.r, e.r + 145, 0.55, '#ffb36b');
        this.shake = Math.max(this.shake, 13);
        this.addFloatText(e.x, e.y - e.r - 34, '裂垣冲撞！', '#ffd38a', 23);
      } else if (special === 'acid') {
        if (line) {
          line.corrodeTime = Math.max(line.corrodeTime, 6);
          this.damageGuardLine(idx, this.guardEnemyLineDamage(e) * 0.8, e);
        } else this.damageGuardCore(this.guardEnemyLineDamage(e) * 0.8, e);
        const liveTowers = [];
        for (let i = 0; i < gg.towers.length; i++) if (gg.towers[i].kind) liveTowers.push(i);
        if (liveTowers.length) {
          const ti = liveTowers[Math.floor(Math.random() * liveTowers.length)];
          gg.towers[ti].disabled = Math.max(gg.towers[ti].disabled || 0, 3.2);
          const slotX = G.towerSlots[ti].x, slotY = G.towerSlots[ti].y;
          this.addFxRing(slotX, slotY, 12, 58, 0.5, '#d59bff'); this.addBurst(slotX, slotY, 8, '#d59bff', 150);
        }
        this.addFxRing(e.x, e.y, e.r, e.r + 120, 0.5, '#d59bff');
        this.addFloatText(e.x, e.y - e.r - 34, '蚀环吐息！', '#e4b8ff', 23);
      } else {
        const steal = Math.min(gg.crystals, Math.max(2, Math.round(gg.crystals * 0.1)));
        gg.crystals -= steal;
        if (Math.hypot(p.x - e.x, p.y - e.y) < 225) this.damagePlayer(e.dmg * 1.15, e);
        this.addFxRing(e.x, e.y, e.r * 0.6, 260, 0.55, '#ffd6a1');
        this.shake = Math.max(this.shake, 10);
        this.addFloatText(e.x, e.y - e.r - 34, steal > 0 ? `吞晶脉冲！ -${steal} 灵晶` : '吞晶脉冲！', '#ffe08a', 23);
      }
      B.audio.sfx('hazard');
    }

    updateGuardBoss(e, dt) {
      const run = this.run, p = run.player, gg = run.guard, G = B.GUARD;
      if (!e.guardBossSpecial) e.guardBossSpecial = (G.bosses[run.wave] || {}).special || 'devour';
      if (!e.guardBossSpecialName) e.guardBossSpecialName = (G.bosses[run.wave] || {}).specialName || '攻城技';
      const intact = [];
      for (let i = 0; i < 3; i++) if (gg.lines[i].hp > 0) intact.push(i);
      const idx = intact.length ? intact[0] : -1;
      const targetRadius = (idx >= 0 ? gg.lines[idx].radius : GUARD_CORE_RADIUS) + e.r * 0.32;
      const a = Math.atan2(e.y - G.center.y, e.x - G.center.x);
      const tx = G.center.x + Math.cos(a) * targetRadius, ty = G.center.y + Math.sin(a) * targetRadius;
      const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
      if (d > 4) {
        const sp = e.speed * (e.slowTime > 0 ? e.slowFactor : 1) * (e.enraged ? 1.22 : 1);
        e.x = clamp(e.x + dx / d * Math.min(d, sp * dt), ARENA.x + 30, ARENA.x + ARENA.w - 30);
        e.y = clamp(e.y + dy / d * Math.min(d, sp * dt), ARENA.y + 30, ARENA.y + ARENA.h - 30);
      }
      e.guardAttackTimer = (e.guardAttackTimer == null ? 1.2 : e.guardAttackTimer) - dt;
      if (d < 13 && e.guardAttackTimer <= 0) {
        e.guardAttackTimer = e.enraged ? 1.02 : 1.32;
        if (idx >= 0) this.damageGuardLine(idx, this.guardEnemyLineDamage(e), e);
        else this.damageGuardCore(this.guardEnemyLineDamage(e) * 1.15, e);
        if (this.state !== 'wave' || e.dead) return;
      }
      e.guardSpecialTimer = (e.guardSpecialTimer == null ? 4.6 : e.guardSpecialTimer) - dt;
      if (e.guardSpecialTimer <= 0) {
        e.guardSpecialTimer = e.enraged ? 5.2 : 7.2;
        this.triggerGuardBossSpecial(e);
        if (this.state !== 'wave' || e.dead) return;
      }
      if (!e.guardEnraged && e.hp / e.maxHp <= 0.5) {
        e.guardEnraged = true; e.enraged = true;
        e.guardSpecialTimer = Math.min(e.guardSpecialTimer, 2.4);
        this.shake = Math.max(this.shake, 12);
        this.addFxRing(e.x, e.y, e.r, e.r + 135, 0.55, '#ff8976');
        if (this.cb.onBanner) this.cb.onBanner(`${e.name} · 狂暴`, `半血狂暴 · ${e.guardBossSpecialName || '攻城技'}更快了`, 'danger');
        B.audio.sfx('boss');
      }
    }

    nearestGuardClusterTarget(x, y, range, radius) {
      let best = null, bestScore = -1;
      for (const e of this.enemies) {
        if (e.dead || e.spawnT > 0) continue;
        if (Math.hypot(e.x - x, e.y - y) > range) continue;
        let score = 0;
        for (const o of this.enemies) {
          if (o.dead || o.spawnT > 0) continue;
          if (Math.hypot(o.x - e.x, o.y - e.y) <= radius) score += 1;
        }
        if (e.boss) score += 1.2;
        if (score > bestScore) { bestScore = score; best = e; }
      }
      return best;
    }

    updateGuardTowers(dt) {
      const run = this.run, gg = run.guard, G = B.GUARD;
      if (!gg) return;
      const dmgMult = (1 + (run.wave - 1) * 0.06) * (gg.lines[1].level >= 3 ? (gg.lines[1].level >= 5 ? 1.22 : 1.12) : 1);
      const rangeMult = gg.lines[1].level >= 5 ? 1.10 : 1;
      for (let i = 0; i < gg.towers.length; i++) {
        const tw = gg.towers[i], slot = G.towerSlots[i], def = tw.kind && G.towers[tw.kind];
        if (!tw.kind || !def || tw.level <= 0) continue;
        if (tw.disabled > 0) { tw.disabled = Math.max(0, tw.disabled - dt); continue; }
        // 萤泉塔 Lv2+ 给范围内的其它塔攻速光环。
        let speedBonus = 1;
        for (let j = 0; j < gg.towers.length; j++) {
          const other = gg.towers[j];
          if (j === i || !other.kind) continue;
          const od = G.towers[other.kind];
          if (!od || other.kind !== 'spring' || other.level < 2) continue;
          if (Math.hypot(slot.x - G.towerSlots[j].x, slot.y - G.towerSlots[j].y) <= 195) speedBonus += other.level >= 3 ? 0.26 : 0.16;
        }
        speedBonus = Math.min(1.55, speedBonus);
        tw.cd = (tw.cd || 0) - dt * speedBonus;
        if (tw.cd > 0) continue;
        const level = tw.level;
        if (tw.kind === 'arrow') {
          tw.cd = [0.58, 0.50, 0.44][level - 1];
          const target = this.nearestEnemy(slot.x, slot.y, 360 * rangeMult, null, true);
          if (!target) { tw.cd = 0.18; continue; }
          const dmg = [16, 28, 42][level - 1] * dmgMult;
          const opts = { critChance: 0.08 + level * 0.02, critMult: 1.6, noLifesteal: true, source: 'tower_arrow' };
          this.hitEnemy(target, dmg, opts);
          this.fx.push({ type: 'lightning', x1: slot.x, y1: slot.y - 12, x2: target.x, y2: target.y, life: 0.15, maxLife: 0.15, color: def.color, seed: Math.random() * 100 });
          if (level >= 3) {
            const second = this.nearestEnemy(target.x, target.y, 190, new Set([target.uid]), true);
            if (second) {
              this.hitEnemy(second, dmg * 0.6, opts);
              this.fx.push({ type: 'lightning', x1: slot.x, y1: slot.y - 12, x2: second.x, y2: second.y, life: 0.14, maxLife: 0.14, color: def.color, seed: Math.random() * 100 });
            }
          }
        } else if (tw.kind === 'bomb') {
          tw.cd = [2.6, 2.25, 1.95][level - 1];
          const target = this.nearestGuardClusterTarget(slot.x, slot.y, 440 * rangeMult, 92);
          if (!target) { tw.cd = 0.22; continue; }
          const dmg = [22, 36, 52][level - 1] * dmgMult;
          const radius = [86, 98, 112][level - 1] * rangeMult;
          this.fx.push({ type: 'explosion', x: target.x, y: target.y, r: radius, life: 0.36, maxLife: 0.36, width: 11, color: def.color });
          this.addFxRing(target.x, target.y, radius * 0.25, radius, 0.4, def.color);
          this.addBurst(target.x, target.y, 7, def.color, 170);
          B.audio.sfx('explode');
          for (const e of this.enemies) {
            if (e.dead || e.spawnT > 0) continue;
            if (Math.hypot(e.x - target.x, e.y - target.y) > radius + e.r * 0.35) continue;
            this.hitEnemy(e, dmg, { noCrit: true, noLifesteal: true, source: 'tower_bomb' });
          }
          if (level >= 3) {
            this.zones.push({
              type: 'toxin', x: target.x, y: target.y, r: radius * 0.8, life: 2.4, maxLife: 2.4,
              dps: dmg * 0.28, tick: 0.24, color: def.color, seed: Math.random() * 10
            });
          }
        } else if (tw.kind === 'frost') {
          tw.cd = [2.9, 2.55, 2.2][level - 1];
          const radius = [180, 202, 226][level - 1] * rangeMult;
          const dmg = [7, 11, 16][level - 1] * dmgMult;
          for (const e of this.enemies) {
            if (e.dead || e.spawnT > 0) continue;
            if (Math.hypot(e.x - slot.x, e.y - slot.y) > radius + e.r * 0.45) continue;
            const wasSlowed = (e.slowTime || 0) > 0;
            this.hitEnemy(e, dmg, { noCrit: true, noLifesteal: true, source: 'tower_frost' });
            if (e.dead) continue;
            if (e.boss) {
              e.slowTime = Math.max(e.slowTime || 0, 2.0); e.slowFactor = Math.min(e.slowFactor || 1, 0.82);
            } else {
              e.slowTime = Math.max(e.slowTime || 0, 2.2 + level * 0.2);
              e.slowFactor = Math.min(e.slowFactor || 1, level >= 3 ? 0.56 : 0.64);
              if (level >= 3 && wasSlowed && e.stun <= 0) e.stun = 0.8;
            }
          }
          this.addFxRing(slot.x, slot.y, radius * 0.22, radius, 0.45, def.color);
          B.audio.sfx('shoot_frost');
        } else if (tw.kind === 'spring') {
          tw.cd = [4.6, 4.0, 3.4][level - 1];
          let targetLine = null, lowest = 1;
          for (const line of gg.lines) {
            if (line.hp <= 0) continue;
            const frac = line.hp / line.maxHp;
            if (frac < lowest) { lowest = frac; targetLine = line; }
          }
          if (!targetLine || lowest >= 0.999) { tw.cd = 0.45; continue; }
          const heal = Math.ceil(targetLine.maxHp * [0.045, 0.065, 0.09][level - 1]);
          targetLine.hp = Math.min(targetLine.maxHp, targetLine.hp + heal);
          this.addFxRing(slot.x, slot.y, 18, 188, 0.5, def.color);
          this.addFloatText(slot.x, slot.y - 38, `+${heal} 防线`, '#8df0b4', 18);
          B.audio.sfx('heal');
        }
      }
    }

    /* ---------------- 经验、金币与升级 ---------------- */
    addGold(value, ignoreMultiplier) {
      const run = this.run;
      if (!run) return 0;
      let gain = value;
      if (!ignoreMultiplier) {
        const mapMods = (B.BIOMES[run.mapId] && B.BIOMES[run.mapId].mods) || {};
        gain = Math.round(value * (1 + run.stats.harvest / 100) * run.difficulty.gold * (mapMods.goldMul || 1));
      }
      gain = Math.max(0, Math.round(gain));
      run.gold += gain;
      run.waveGold += gain;
      run.totalGold += gain;
      return gain;
    }

    addXp(value, silent) {
      const run = this.run;
      if (!run) return;
      const mapMods = (B.BIOMES[run.mapId] && B.BIOMES[run.mapId].mods) || {};
      value *= (mapMods.xpMul || 1);
      run.xp += value;
      run.waveXp += value;
      run.totalXp += value;
      while (run.xp >= run.xpNext) {
        run.xp -= run.xpNext;
        run.level++;
        run.pendingLevels++;
        run.xpNext = xpForLevel(run.level);
      }
      // v4.12：战斗中获得等级只累计待选灵光；不再中途弹升级，统一在波末选择。
    }

    healPlayer(amount, silent) {
      const run = this.run;
      if (!run || run.dead) return 0;
      if (B.weaponSchoolCounts(run.inventory).spirit >= 2) amount *= 1.25;
      const before = run.hp;
      run.hp = Math.min(run.maxHp, run.hp + amount);
      const got = run.hp - before;
      if (run.mechanics && run.mechanics.overbloom && amount > got) this.addOverbloomShield(amount - got);
      if (!silent && got >= 0.5) {
        this.addFloatText(run.player.x, run.player.y - 30, `+${B.fmtHp(got)}`, '#9dffb0', 22);
      }
      return got;
    }

    mechanicEligible(id) {
      const run = this.run;
      if (!run) return false;
      const inv = run.inventory || [];
      if (id === 'echo') return inv.some(w => (WEAPON_BY_ID[w.id] || {}).type === 'melee');
      if (id === 'cloudpiercer') return inv.some(w => (WEAPON_BY_ID[w.id] || {}).type === 'ranged');
      if (id === 'frostheart') {
        const wc = Math.max(0, ...inv.map(w => (WEAPON_BY_ID[w.id] || {}).crit || 0));
        return (run.stats.crit || 0) + wc >= 15;
      }
      if (id === 'ember') return inv.some(w => w.id === 'fire_staff' || w.id === 'flame_bell');
      if (id === 'overbloom') return (run.stats.regen || 0) > 0;
      return true;
    }

    rollMechanicChoices() {
      const run = this.run;
      if (!run) return null;
      if (!run.mechanics) run.mechanics = {};
      const ownedCount = Object.keys(run.mechanics).filter(k => (run.mechanics[k] || 0) > 0).length;
      const pool = [];
      for (const m of B.MECHANICS) {
        const rank = run.mechanics[m.id] || 0;
        if (rank >= 2) continue;
        if (rank === 0 && ownedCount >= B.MECHANIC_SLOTS) continue;
        if (!this.mechanicEligible(m.id)) continue;
        pool.push({ m, rank });
      }
      if (pool.length < 3) return null;
      const chosen = [];
      const fresh = pool.filter(x => x.rank === 0);
      if (fresh.length && ownedCount < B.MECHANIC_SLOTS) chosen.push(fresh[Math.floor(Math.random() * fresh.length)]);
      const rest = shuffle(pool.filter(x => !chosen.includes(x)));
      while (chosen.length < 3 && rest.length) chosen.push(rest.shift());
      return chosen.map(({ m, rank }) => {
        const next = rank + 1, label = next === 1 ? 'Ⅰ' : 'Ⅱ';
        return {
          kind: 'mechanic', id: m.id, name: m.name, glyph: m.glyph, color: m.color,
          tag: m.tag, rank: next, rankLabel: label, isNew: rank === 0,
          text: m.desc[next - 1], desc: m.desc[next - 1], title: `${m.name} · ${label}`,
          upgradeText: next < 2 ? `升阶后：${m.desc[next]}` : '已达最高阶 · Ⅱ',
          flavor: m.flavor
        };
      });
    }

    applyMechanicChoice(choice) {
      const run = this.run;
      const m = B.MECHANIC_BY_ID[choice.id];
      if (!run || !m) return;
      const next = Math.min(2, (run.mechanics[choice.id] || 0) + 1);
      run.mechanics[choice.id] = next;
      this.addFxRing(run.player.x, run.player.y, 16, 78, 0.42, m.color);
      this.addFloatText(run.player.x, run.player.y - 42, `${m.name} ${next === 1 ? 'Ⅰ' : 'Ⅱ'}`, m.color, 24);
      B.audio.sfx('merge');
    }

    rollLevelChoices(isReroll) {
      const run = this.run;
      if (!run) return;
      const totalNext = (run.upgradePicks || 0) + 1;
      if (totalNext % 3 === 0) {
        const mech = this.rollMechanicChoices();
        if (mech) { run.levelChoices = mech; return; }
      }
      if (run.statDraftCount == null) run.statDraftCount = run.upgradePicks || 0;
      const picks = (run.statDraftCount || 0) + 1;
      const statValue = stat => run.stats[stat] == null ? (stat === 'maxHp' ? run.maxHp : 0) : run.stats[stat];
      // v5：属性牌必须同时受“升级卡累计预算”和“最终面板硬上限”约束。
      // 两个余量都至少够一张最低品级的牌，才不会发出实际已无收益的废卡。
      const eligible = u => {
        const budget = B.UPGRADE_STAT_BUDGETS[u.stat];
        const cap = B.UPGRADE_STAT_CAPS[u.stat];
        if (budget == null || cap == null) return false;
        const minGain = (B.UPGRADE_CARD_VALUES[u.stat] || [u.base])[0] || 0;
        return (run.statBonus[u.stat] || 0) + minGain <= budget + 0.001 && statValue(u.stat) + minGain <= cap + 0.001;
      };
      const pool = B.UPGRADES.filter(eligible);
      const chosen = [], chosenIds = new Set();
      // 每个类别优先提供一张，帮助玩家在输出 / 生存 / 功能之间直接比较；满层类别不足时再从其他类别补足。
      for (const cat of B.UPGRADE_CATEGORIES) {
        if (chosen.length >= 3) break;
        const cand = pool.filter(u => cat.stats.includes(u.stat) && !chosenIds.has(u.id));
        if (cand.length) { const u = cand[Math.floor(Math.random() * cand.length)]; chosen.push(u); chosenIds.add(u.id); }
      }
      let guard = 0;
      while (chosen.length < 3 && guard++ < 20) {
        const cand = pool.filter(u => !chosenIds.has(u.id));
        if (!cand.length) break;
        const u = cand[Math.floor(Math.random() * cand.length)]; chosen.push(u); chosenIds.add(u.id);
      }
      if (!chosen.length) { run.levelChoices = []; return; }
      const grades = chosen.map(() => B.rollUpgradeGrade(picks));
      // 品级保底：第 4 次至少 Ⅱ，第 9 次至少 Ⅲ；第 13 次起连续 4 次没有 Ⅳ，则下一次必出 Ⅳ（旧为 3 次）。
      if (picks >= 4 && !grades.some(g => g >= 1)) grades[Math.floor(Math.random() * grades.length)] = 1;
      if (picks >= 9 && !grades.some(g => g >= 2)) grades[Math.floor(Math.random() * grades.length)] = 2;
      if (picks >= 13 && (run.upgradePityIV || 0) >= 4 && !grades.some(g => g >= 3)) grades[Math.floor(Math.random() * grades.length)] = 3;
      if (picks >= 13 && !isReroll) {
        if (grades.some(g => g >= 3)) run.upgradePityIV = 0;
        else run.upgradePityIV = Math.min(4, (run.upgradePityIV || 0) + 1);
      }
      run.levelChoices = chosen.map((u, i) => {
        const gradeIndex = grades[i], grade = B.UPGRADE_GRADES[gradeIndex];
        // 单卡值只由品级决定，不再随 run.level 增长，也不再乘旧版品级倍率。
        const rawGain = B.upgradeGradeGain(u, run.level, gradeIndex);
        const cur = statValue(u.stat);
        const budget = B.UPGRADE_STAT_BUDGETS[u.stat];
        const cap = B.UPGRADE_STAT_CAPS[u.stat];
        const budgetRemain = Math.max(0, budget - (run.statBonus[u.stat] || 0));
        const capRemain = Math.max(0, cap - cur);
        const applied = Math.max(0, Math.round(Math.min(rawGain, budgetRemain, capRemain) * 10) / 10);
        if (applied <= 0) return null;
        const after = Math.min(cap, Math.round((cur + applied) * 10) / 10);
        const overflow = Math.max(0, Math.round((rawGain - applied) * 10) / 10);
        const meta = B.STAT_META[u.stat];
        const fmt = v => `${Math.round((u.stat === 'maxHp' ? v / B.HP_UNIT : v) * 10) / 10}${meta.unit}`;
        const cat = B.upgradeCategoryFor(u.stat);
        return {
          id: u.id, name: u.name, glyph: u.glyph, color: u.color, stat: u.stat,
          grade: gradeIndex, gradeLabel: grade.label, gradeName: grade.name, gradeColor: grade.color, gradeKey: grade.key, mult: grade.mult,
          category: cat.id, categoryName: cat.name, baseValue: rawGain, rawValue: rawGain, value: applied,
          before: cur, after, beforeText: fmt(cur), afterText: fmt(after),
          text: `${meta.name} ${fmt(cur)} → ${fmt(after)}`,
          formulaText: overflow > 0 ? `品级固定 +${fmt(rawGain)} · 上限保护实际 +${fmt(applied)}` : `品级固定值 +${fmt(rawGain)}`,
          overflow, flavor: u.flavor
        };
      }).filter(Boolean);
    }

    openLevelUp(returnTo) {
      const run = this.run;
      if (!run) return;
      this.overlayReturn = returnTo || 'wave';
      this.levelActor = 1;
      run.levelChoiceRerolls = 0;
      this.rollLevelChoices();
      this.levelFlash = 1;
      this.setState('levelup');
      B.audio.sfx('levelup');
    }

    chooseUpgrade(index) {
      const run = this.run;
      if (this.state !== 'levelup' || !run) return;
      if (this.levelActor === 2 && run.ally) {
        const a = run.ally, choice = a.levelChoices[index];
        if (!choice) return;
        this.withActor(2, () => {
          const own = this.run;
          if (choice.kind === 'mechanic') this.applyMechanicChoice(choice);
          else {
            own.statBonus[choice.stat] = (own.statBonus[choice.stat] || 0) + choice.value;
            own.statDraftCount = (own.statDraftCount || 0) + 1;
            this.recalcStats(choice.stat === 'maxHp');
          }
          own.upgradePicks = (own.upgradePicks || 0) + 1;
          own.pendingLevels = Math.max(0, own.pendingLevels - 1);
          own.levelChoices = [];
          if (own.pendingLevels > 0) { own.levelChoiceRerolls = 0; this.rollLevelChoices(false); }
        });
        if (a.pendingLevels > 0) { B.audio.sfx('levelup'); this.emitState(); return; }
        this.afterUpgradeSelection();
        return;
      }
      const choice = run.levelChoices[index];
      if (!choice) return;
      if (choice.kind === 'mechanic') {
        this.applyMechanicChoice(choice);
      } else {
        run.statBonus[choice.stat] = (run.statBonus[choice.stat] || 0) + choice.value;
        run.statDraftCount = (run.statDraftCount || 0) + 1;
        this.recalcStats(choice.stat === 'maxHp');
      }
      run.upgradePicks = (run.upgradePicks || 0) + 1;
      run.pendingLevels = Math.max(0, run.pendingLevels - 1);
      run.levelChoices = [];
      if (run.pendingLevels > 0) {
        run.levelChoiceRerolls = 0;
        this.rollLevelChoices(false);
        this.emitState();
        B.audio.sfx('levelup');
        return;
      }
      this.afterUpgradeSelection();
    }

    afterUpgradeSelection() {
      const run = this.run;
      if (!run) return;
      if (run.mode === 'coop' && run.ally && run.ally.pendingLevels > 0) { this.openAllyLevelUp(this.overlayReturn); return; }
      this.levelActor = 1;
      if (this.overlayReturn === 'shop') {
        this.enterShop();
      } else if (this.overlayReturn === 'guardprep') {
        this.enterGuardPrep(true);
      } else if (this.overlayReturn === 'victory') {
        this.endRun('victory');
      } else {
        this.setState('wave');
      }
      if (this.cb.onHud) this.cb.onHud(this);
    }

    levelRerollCost(wave, rerolls) {
      const w = Math.max(1, Math.round(Number(wave) || 1));
      return 2 + Math.floor(w / 3) + Math.max(0, rerolls || 0) * (1 + Math.floor(w / 6));
    }

    rerollLevelUp() {
      const run = this.run;
      if (!run || this.state !== 'levelup') return false;
      if (this.levelActor === 2 && run.ally) {
        let ok = false;
        this.withActor(2, () => {
          const own = this.run;
          if (own.pendingLevels <= 0) return;
          const cost = this.levelRerollCost(own.wave, own.levelChoiceRerolls || 0);
          if (own.gold < cost) { if (this.cb.onToast) this.cb.onToast(`P2 灵砂不足，刷新灵光需要 ${cost}。`, 'warn'); return; }
          own.gold -= cost; own.levelChoiceRerolls = (own.levelChoiceRerolls || 0) + 1;
          this.rollLevelChoices(true); ok = true;
        });
        if (ok) { this.emitState(); B.audio.sfx('click'); }
        return ok;
      }
      const cost = this.levelRerollCost(run.wave, run.levelChoiceRerolls || 0);
      if (run.gold < cost) {
        if (this.cb.onToast) this.cb.onToast(`灵砂不足，刷新灵光需要 ${cost}。`, 'warn');
        return false;
      }
      run.gold -= cost;
      run.levelChoiceRerolls = (run.levelChoiceRerolls || 0) + 1;
      this.rollLevelChoices(true);
      this.emitState();
      B.audio.sfx('click');
      return true;
    }

    /* ---------------- 武器与装备 ---------------- */
    canAcquireWeapon(id, tier) {
      const run = this.run;
      if (!run) return false;
      const def = WEAPON_BY_ID[id], sp = run.character && run.character.special || {};
      if (!def) return false;
      if (sp.allowedTypes && !sp.allowedTypes.includes(def.type)) return false;
      if (sp.allowedSchools && !sp.allowedSchools.includes(def.school)) return false;
      const cap = sp.maxWeapons || 6;
      if (run.inventory.length < cap) return true;
      return run.inventory.some(w => w.id === id && w.tier === tier && w.tier < 3);
    }

    acquireWeapon(id, tier, quiet) {
      const run = this.run;
      if (!run) return { merged: false, tier };
      const def = WEAPON_BY_ID[id];
      if (!def) return { merged: false, tier };
      if (!run.weaponCopies) run.weaponCopies = {};
      const copies = (run.weaponCopies[id] || 0) + 1;
      run.weaponCopies[id] = copies;
      run.inventory.push({
        uid: this.uid++, id, tier: clamp(tier || 0, 0, 3), cd: 0.12, flash: 1, targetAngle: 0
      });
      let merged = false;
      let topTier = tier || 0;
      let guard = 0;
      while (guard++ < 12) {
        let pair = null;
        outer: for (let i = 0; i < run.inventory.length; i++) {
          for (let j = i + 1; j < run.inventory.length; j++) {
            const a = run.inventory[i], b = run.inventory[j];
            if (a.id === b.id && a.tier === b.tier && a.tier < 3) { pair = [i, j]; break outer; }
          }
        }
        if (!pair) break;
        const a = run.inventory[pair[0]];
        const newTier = a.tier + 1;
        run.inventory.splice(pair[1], 1);
        run.inventory.splice(pair[0], 1);
        run.inventory.push({
          uid: this.uid++, id, tier: newTier, cd: 0.15, flash: 1, targetAngle: 0
        });
        merged = true;
        topTier = Math.max(topTier, newTier);
      }
      if (merged && !quiet && this.cb.onToast) {
        this.cb.onToast(`${def.name} 合成为 ${B.TIERS[topTier].name} ${B.TIERS[topTier].short}！`, 'merge');
      }
      if (!quiet && (copies === 2 || copies === 4) && this.cb.onToast) {
        this.cb.onToast(`${def.name} 同名专精 ${copies === 4 ? '★★' : '★'}：该武器本体伤害 ${copies === 4 ? '+10%' : '+5%'}`, 'merge');
      }
      return { merged, tier: topTier };
    }

    addItem(itemId) {
      const run = this.run;
      const item = ITEM_BY_ID[itemId];
      if (!run || !item) return false;
      const before = {};
      for (const s of B.getSetState(run.items)) before[s.id] = s.active.length;
      run.items.push(itemId);
      this.recalcStats(true);
      let activated = false;
      for (const s of B.getSetState(run.items)) {
        if (s.active.length > (before[s.id] || 0)) {
          activated = true;
          const tier = s.active[s.active.length - 1];
          if (this.cb.onToast) {
            this.cb.onToast(`奇物共鸣 · ${s.def.name} ${tier.count}件：${tier.short}`, 'merge');
          }
        }
      }
      if (activated) B.audio.sfx('merge');
      return true;
    }

    /* ---------------- 商店 ---------------- */
    shopTierWeights(clearedWave, luck) {
      const t = Math.max(1, clearedWave);
      const w = [
        Math.max(0.08, 0.82 - t * 0.05),
        Math.min(0.48, 0.18 + t * 0.02),
        t >= 3 ? 0.04 + (t - 3) * 0.035 : 0,
        t >= 8 ? 0.01 + (t - 8) * 0.015 : 0
      ];
      if (luck) {
        w[2] = Math.max(0, w[2] + luck * 0.0016);
        w[3] = Math.max(0, w[3] + luck * 0.0012);
      }
      const total = w.reduce((a, b) => a + b, 0);
      return w.map(x => x / total);
    }

    rollTier(clearedWave, luck) {
      const w = this.shopTierWeights(clearedWave, luck);
      let r = Math.random();
      for (let i = 0; i < 4; i++) { r -= w[i]; if (r <= 0) return i; }
      return 0;
    }

    rollOffer(clearedWave, exclusions, forceKind, allowEcho) {
      const run = this.run;
      const luck = run.stats.luck || 0;
      const full = run.inventory.length >= ((run.character && run.character.special && run.character.special.maxWeapons) || 6);
      const ownedMatch = run.inventory.filter(w => w.tier < 3 && this.canAcquireWeapon(w.id, w.tier));
      // v4.5 回响：每间补给站最多触发一次，同种买得越多、越常出现同品级可合成武器。
      if (allowEcho && !this._echoTried && forceKind !== 'item') {
        this._echoTried = true;
        const e = [], seenEcho = new Set();
        for (const w of run.inventory) {
          if (seenEcho.has(w.id) || w.tier >= 3 || exclusions.weaponBases.has(w.id) || !WEAPON_BY_ID[w.id]) continue;
          seenEcho.add(w.id);
          e.push(w.id);
        }
        if (e.length) {
          const copies = id => (run.weaponCopies && run.weaponCopies[id]) || 1;
          const maxCopies = Math.max(...e.map(copies));
          const chance = Math.min(0.85, 0.40 + 0.12 * Math.max(0, maxCopies - 1));
          if (Math.random() < chance) {
            let total = 0; for (const id of e) total += copies(id);
            let r = Math.random() * total, picked = e[0];
            for (const id of e) { r -= copies(id); if (r <= 0) { picked = id; break; } }
            const tiers = [...new Set(run.inventory.filter(w => w.id === picked && w.tier < 3).map(w => w.tier))].sort((a, b) => a - b);
            const tier = tiers[randInt(0, tiers.length - 1)];
            exclusions.weaponBases.add(picked);
            return { uid: this.uid++, kind: 'weapon', baseId: picked, tier, price: B.priceAt(B.WEAPON_PRICES[tier], clearedWave + 1), bought: false, locked: false, echo: true, echoChance: chance };
          }
        }
      }
      let kind = forceKind || (Math.random() < 0.42 ? 'weapon' : 'item');
      if (kind === 'weapon') {
        if (exclusions.weaponBases.size >= B.WEAPONS.length) kind = 'item';
        else if (full && ownedMatch.length === 0) kind = 'item';
      }
      if (kind === 'weapon') {
        let baseId = null;
        let fixedTier = null;
        if (full) {
          // 武器栏已满时，只出售能够立刻合成的那一把（同名、同品质）。
          const mergeChoices = ownedMatch.filter(w => !exclusions.weaponBases.has(w.id));
          if (!mergeChoices.length) kind = 'item';
          else {
            const pick = mergeChoices[randInt(0, mergeChoices.length - 1)];
            baseId = pick.id;
            fixedTier = pick.tier;
          }
        } else {
          const maxOwnedCopies = ownedMatch.length ? Math.max(...ownedMatch.map(w => (run.weaponCopies && run.weaponCopies[w.id]) || 1)) : 0;
          if (ownedMatch.length && Math.random() < Math.min(0.68, 0.22 + 0.08 * maxOwnedCopies)) {
            const choices = shuffle(ownedMatch.filter(w => !exclusions.weaponBases.has(w.id)));
            if (choices.length) baseId = choices[0].id;
          }
          if (!baseId) {
            const choices = B.WEAPONS.filter(w => !exclusions.weaponBases.has(w.id));
            if (!choices.length) kind = 'item';
            else {
              // 平滑权重：已拥有同名 1 份 1.5、2 份 1.9、3 份 2.3…上限 3.0；未拥有 1.0。
              const weights = choices.map(w => { const n = (run.weaponCopies && run.weaponCopies[w.id]) || 0; return n > 0 && ownedMatch.some(o => o.id === w.id) ? Math.min(3, 1.5 + 0.4 * (n - 1)) : 1; });
              let totalW = weights.reduce((a, b) => a + b, 0), rr = Math.random() * totalW, pi = 0;
              for (let i = 0; i < choices.length; i++) { rr -= weights[i]; if (rr <= 0) { pi = i; break; } }
              baseId = choices[pi].id;
              if (ownedMatch.some(o => o.id === baseId) && Math.random() < 0.40) {
                const ts = [...new Set(run.inventory.filter(w => w.id === baseId && w.tier < 3).map(w => w.tier))].sort((a, b) => a - b);
                if (ts.length) fixedTier = ts[randInt(0, ts.length - 1)];
              }
            }
          }
        }
        if (kind === 'weapon' && baseId) {
          const tier = fixedTier == null ? this.rollTier(clearedWave, luck) : fixedTier;
          exclusions.weaponBases.add(baseId);
          return {
            uid: this.uid++, kind: 'weapon', baseId, tier,
            price: B.priceAt(B.WEAPON_PRICES[tier], clearedWave + 1), bought: false, locked: false
          };
        }
      }
      let items = B.ITEMS.filter(i => !exclusions.items.has(i.id));
      if (!items.length) items = B.ITEMS.slice();
      let tier = this.rollTier(clearedWave, luck);
      let pool = items.filter(i => i.tier === tier);
      let guard = 0;
      while (!pool.length && guard++ < 5) { tier = (tier + 1) % 4; pool = items.filter(i => i.tier === tier); }
      const item = pool[randInt(0, pool.length - 1)];
      exclusions.items.add(item.id);
      return {
        uid: this.uid++, kind: 'item', baseId: item.id, tier: item.tier,
        price: B.priceAt(B.ITEM_PRICES[item.tier], clearedWave + 1), bought: false, locked: false
      };
    }

    makeExclusions(offers) {
      const ex = { weaponBases: new Set(), items: new Set() };
      for (const o of offers) {
        if (!o || o.bought) continue;
        if (o.kind === 'weapon') ex.weaponBases.add(o.baseId);
        else ex.items.add(o.baseId);
      }
      return ex;
    }

    applyWishOffer(offers, clearedWave) {
      const run = this.run, setId = run && run.wishSet;
      if (!setId || !B.ITEM_SETS[setId]) return false;
      const hasWish = offers.some(o => o && !o.bought && o.kind === 'item' && ITEM_BY_ID[o.baseId] && ITEM_BY_ID[o.baseId].set === setId);
      if (hasWish) return true;
      let slot = -1;
      for (let i = offers.length - 1; i >= 0; i--) {
        const o = offers[i];
        if (o && !o.locked && !o.bought && o.kind === 'item') { slot = i; break; }
      }
      if (slot < 0) {
        for (let i = offers.length - 1; i >= 0; i--) {
          const o = offers[i];
          if (o && !o.locked && !o.bought) { slot = i; break; }
        }
      }
      if (slot < 0) return false;
      const used = new Set(offers.filter((o, i) => o && i !== slot && o.kind === 'item').map(o => o.baseId));
      let pool = B.ITEMS.filter(it => it.set === setId && !used.has(it.id));
      if (!pool.length) pool = B.ITEMS.filter(it => it.set === setId);
      if (!pool.length) return false;
      const wantTier = this.rollTier(clearedWave, run.stats.luck || 0);
      let tierPool = pool.filter(it => it.tier === wantTier);
      if (!tierPool.length) {
        const sorted = pool.slice().sort((a, b) => Math.abs(a.tier - wantTier) - Math.abs(b.tier - wantTier));
        const nearest = sorted[0].tier;
        tierPool = sorted.filter(it => it.tier === nearest);
      }
      const item = tierPool[randInt(0, tierPool.length - 1)];
      offers[slot] = {
        uid: this.uid++, kind: 'item', baseId: item.id, tier: item.tier,
        price: B.priceAt(B.ITEM_PRICES[item.tier], clearedWave + 1), bought: false, locked: false, wish: true
      };
      return true;
    }

    generateShop(nextWave, clearedWave) {
      const run = this.run;
      const offers = [];
      if (this.carriedLocks && this.carriedLocks.length) {
        for (const o of this.carriedLocks.slice(0, 4)) {
          if (o.kind === 'weapon' && !this.canAcquireWeapon(o.baseId, o.tier)) continue;
          offers.push({ ...o, locked: true, bought: false });
        }
      }
      this.carriedLocks = [];
      const ex = this.makeExclusions(offers);
      this._echoTried = false;
      let guard = 0;
      while (offers.length < 4 && guard++ < 100) {
        const idx = offers.length;
        let forceKind = null;
        if (idx === 0 && clearedWave <= 2) forceKind = 'weapon';
        if (idx === 3) forceKind = 'item';
        const offer = this.rollOffer(clearedWave, ex, forceKind, true);
        offers.push(offer);
      }
      this.applyWishOffer(offers, clearedWave);
      // 保证每间补给站至少有一件买得起的东西，避免早期因为运气差而卡死。
      if (offers.length && offers.every(o => o.price > this.run.gold)) {
        let slot = offers.findIndex(o => !o.locked && !o.wish);
        if (slot < 0) slot = offers.findIndex(o => !o.locked);
        if (slot >= 0) {
          const ex2 = this.makeExclusions(offers.filter((_, i) => i !== slot));
          const item = B.ITEMS.find(it => it.tier === 0 && !ex2.items.has(it.id));
          if (item) {
            offers[slot] = {
              uid: this.uid++, kind: 'item', baseId: item.id, tier: 0,
              price: B.priceAt(B.ITEM_PRICES[0], nextWave), bought: false, locked: false
            };
          } else {
            const w = B.WEAPONS.find(wp => !ex2.weaponBases.has(wp.id));
            if (w) {
              offers[slot] = {
                uid: this.uid++, kind: 'weapon', baseId: w.id, tier: 0,
                price: B.priceAt(B.WEAPON_PRICES[0], nextWave), bought: false, locked: false
              };
            }
          }
        }
      }
      return {
        nextWave, clearedWave, offers,
        rerolls: 0, rerollCost: 3, healUsed: false, healPrice: 5
      };
    }

    enterShop() {
      const run = this.run;
      if (!run) return;
      const guard = run.mode === 'guard';
      this.shop = this.generateShop(guard ? run.wave : run.wave + 1, guard ? Math.max(0, run.wave - 1) : run.wave);
      run.shopOwner = 1;
      this.setState('shop');
    }

    shopRerollCost(run) {
      const base = 3 + ((this.shop && this.shop.rerolls) || 0) * 2;
      const disc = (run.character && run.character.special && run.character.special.rerollDiscount) || 0;
      return Math.max(1, base - disc);
    }

    shopHealPrice(run) {
      const disc = (run.character && run.character.special && run.character.special.healDiscount) || 0;
      return Math.max(1, ((this.shop && this.shop.healPrice) || 5) - disc);
    }

    buyOffer(index, owner) {
      const run = this.run;
      if (!run || owner !== 2 || !run.ally) return this._buyOfferActive(index, false);
      let ok = false;
      this.withActor(2, () => { ok = this._buyOfferActive(index, true); });
      if (ok) this.emitState();
      return ok;
    }

    _buyOfferActive(index, silent) {
      if (this.state !== 'shop' || !this.shop || !this.run) return false;
      const run = this.run, offer = this.shop.offers[index];
      if (!offer || offer.bought) return false;
      if (run.gold < offer.price) {
        if (this.cb.onToast) this.cb.onToast('灵砂不够，再去击败一些敌人吧。', 'warn');
        return false;
      }
      if (offer.kind === 'weapon' && !this.canAcquireWeapon(offer.baseId, offer.tier)) {
        const sp = (run.character && run.character.special) || {};
        const cap = sp.maxWeapons || 6;
        if (this.cb.onToast) {
          const limit = run.inventory.length >= cap ? `武器栏已满（${cap}/${cap}）` : '当前职业无法装备此武器';
          this.cb.onToast(`${limit}。购买同名同品质武器即可自动合成，或先看看奇物。`, 'warn');
        }
        return false;
      }
      run.gold -= offer.price;
      offer.bought = true;
      offer.locked = false;
      if (offer.kind === 'weapon') {
        const def = WEAPON_BY_ID[offer.baseId];
        const res = this.acquireWeapon(offer.baseId, offer.tier, false);
        if (this.cb.onToast && !res.merged) this.cb.onToast(`获得武器：${def.name} ${B.TIERS[offer.tier].short}`, 'good');
        B.audio.sfx(res.merged ? 'merge' : 'buy');
      } else {
        const item = ITEM_BY_ID[offer.baseId];
        this.addItem(offer.baseId);
        if (this.cb.onToast) this.cb.onToast(`获得奇物：${item.name}`, 'good');
        B.audio.sfx('buy');
      }
      if (!silent) this.emitState();
      return true;
    }

    rerollShop(owner) {
      const run = this.run;
      if (!run || owner !== 2 || !run.ally) return this._rerollShopActive(false);
      let ok = false;
      this.withActor(2, () => { ok = this._rerollShopActive(true); });
      if (ok) this.emitState();
      return ok;
    }

    _rerollShopActive(silent) {
      if (this.state !== 'shop' || !this.shop || !this.run) return false;
      const shop = this.shop, run = this.run;
      const rerollCost = this.shopRerollCost(run);
      if (run.gold < rerollCost) {
        if (this.cb.onToast) this.cb.onToast('灵砂不够刷新货架了。', 'warn');
        return false;
      }
      run.gold -= rerollCost;
      shop.rerolls++;
      shop.rerollCost = this.shopRerollCost(run);
      const kept = [];
      const ex = { weaponBases: new Set(), items: new Set() };
      for (let i = 0; i < 4; i++) {
        const o = shop.offers[i];
        if (o && o.locked && !o.bought) {
          kept[i] = o;
          if (o.kind === 'weapon') ex.weaponBases.add(o.baseId); else ex.items.add(o.baseId);
        }
      }
      const next = [];
      this._echoTried = false;
      for (let i = 0; i < 4; i++) next[i] = kept[i] || this.rollOffer(shop.clearedWave, ex, null, true);
      this.applyWishOffer(next, shop.clearedWave);
      shop.offers = next;
      B.audio.sfx('click');
      if (!silent) this.emitState();
      return true;
    }

    toggleLock(index) {
      if (this.state !== 'shop' || !this.shop) return;
      const o = this.shop.offers[index];
      if (!o || o.bought) return;
      o.locked = !o.locked;
      B.audio.sfx('click');
      this.emitState();
    }

    buyHeal(owner) {
      const run = this.run;
      if (!run || owner !== 2 || !run.ally) return this._buyHealActive(false);
      let ok = false;
      this.withActor(2, () => { ok = this._buyHealActive(true); });
      if (ok) this.emitState();
      return ok;
    }

    _buyHealActive(silent) {
      if (this.state !== 'shop' || !this.shop || !this.run) return false;
      const shop = this.shop, run = this.run;
      if (shop.healUsed) return false;
      const healPrice = this.shopHealPrice(run);
      if (run.gold < healPrice) {
        if (this.cb.onToast) this.cb.onToast('灵砂不够买药草茶了。', 'warn');
        return false;
      }
      if (run.hp >= run.maxHp) {
        if (this.cb.onToast) this.cb.onToast('生命已经满满的啦。', 'info');
        return false;
      }
      run.gold -= healPrice;
      shop.healUsed = true;
      const heal = Math.ceil(run.maxHp * 0.25);
      const got = this.healPlayer(heal, true);
      if (this.cb.onToast) this.cb.onToast(`药草茶清香四溢，生命 +${B.fmtHp(got)}`, 'heal');
      B.audio.sfx('heal');
      if (!silent) this.emitState();
      return true;
    }

    /* ---------------- 主循环 ---------------- */
    loop(now) {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.update(dt);
      if (this.view3d && this.view3d.active) this.view3d.render();
      else this.render();
      requestAnimationFrame(this.loopBound);
    }

    update(dt) {
      this.time += dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - 34 * dt);
      if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - 3.0 * dt);
      if (this.levelFlash > 0) this.levelFlash = Math.max(0, this.levelFlash - 2.5 * dt);
      if (this.hitStopCd > 0) this.hitStopCd = Math.max(0, this.hitStopCd - dt);
      if (this.hitStop > 0 && this.state === 'wave' && this.run) {
        this.hitStop = Math.max(0, this.hitStop - dt);
        this.updateParticles(dt);
        this.updateFx(dt);
        this.updateFloatTexts(dt);
        if (this.cb.onHud) this.cb.onHud(this);
        return;
      }
      if (this.state === 'wave' && this.run) {
        this.worldTime += dt;
        this.run.timePlayed += dt;
        this.updateMechanics(dt);
        if (this.run.mode === 'guard') this.updateGuardWave(dt);
        else this.updateWave(dt);
      } else if (this.state === 'waveend' && this.run) {
        this.worldTime += dt;
        this.run.waveEndTimer -= dt;
        this.updateParticles(dt);
        this.updateFx(dt);
        this.updateFloatTexts(dt);
        if (this.run.waveEndTimer <= 0 && this.state === 'waveend') this.proceedAfterWave();
      }
      if (this.cb.onHud) this.cb.onHud(this);
    }

    updateWave(dt) {
      const run = this.run;
      run.waveTime += dt;
      this.updateObstacles(dt);
      this.updatePlayer(dt);
      if (this.state !== 'wave') return;
      this.updateAlly(dt);
      this.updateWaveExtras(dt);
      if (this.state !== 'wave') return;
      this.updateSpawning(dt);
      if (this.state !== 'wave') return;
      this.updateOrbitWeapons(dt);
      if (this.state !== 'wave') return;
      this.updateWeapons(dt);
      if (this.state !== 'wave') return;
      this.updateEnemies(dt);
      if (this.state !== 'wave') return;
      this.updateMapHazards(dt);
      if (this.state !== 'wave') return;
      this.updateProjectiles(dt);
      if (this.state !== 'wave') return;
      this.updateZones(dt);
      if (this.state !== 'wave') return;
      this.updateEnemyProjectiles(dt);
      if (this.state !== 'wave') return;
      this.updatePickups(dt);
      this.updateParticles(dt);
      this.updateFx(dt);
      this.updateFloatTexts(dt);
      if (this.state !== 'wave') return;
      if (run.waveTime >= run.waveDuration) {
        const bossAlive = this.boss && !this.boss.dead;
        if (!bossAlive) { this.finishWave(); return; }
        if (!run.overtime) {
          run.overtime = true;
          const bossName = this.boss ? this.boss.name : '首领';
          if (this.cb.onBanner) this.cb.onBanner(`${bossName} · 狂暴`, '倒计时结束，击败首领才能结束这一波', 'danger');
        }
      }
    }

    updatePlayer(dt) {
      const run = this.run, p = run.player;
      run.invuln = Math.max(0, run.invuln - dt);
      run.dashCd = Math.max(0, run.dashCd - dt);
      run.traitCd = Math.max(0, (run.traitCd || 0) - dt);
      p.aimTime = Math.max(0, p.aimTime - dt);
      p.hitFlash = Math.max(0, p.hitFlash - dt * 4);
      if (run.stats.regen > 0) {
        const regenAmt = run.stats.regen * dt, regenBefore = run.hp;
        run.hp = Math.min(run.maxHp, run.hp + regenAmt);
        const regenGain = run.hp - regenBefore;
        if (run.mechanics && run.mechanics.overbloom && regenAmt - regenGain > 0.000001) {
          if (!run.mechanicCounters) run.mechanicCounters = {};
          run.mechanicCounters.overbloomAccum = (run.mechanicCounters.overbloomAccum || 0) + (regenAmt - regenGain);
        }
      }
      const mv = this.getMoveInput();
      if (mv.len > 0) { p.lastMoveX = mv.x; p.lastMoveY = mv.y; }
      let speed = 250 * Math.max(0.45, 1 + run.stats.speed / 100);
      const moveTrait = run.character && run.character.trait;
      if (moveTrait && moveTrait.id === 'sunny' && run.hp >= run.maxHp * 0.7) speed *= 1.05;
      if (moveTrait && moveTrait.id === 'firetail') speed *= 1.06;
      if (run.character && run.character.skill && run.character.skill.id === 'ying' && (run.skillBuffTime || 0) > 0) speed *= 1.5;
      if (run.shield > 0 && run.mechanics && run.mechanics.overbloom >= 2) speed *= 1.1;
      let hazardSlow = 1;
      for (const h of this.hazards) {
        if ((h.kind === 'tide' || h.kind === 'spore') && h.t >= h.warn && h.t <= h.warn + h.dur &&
          Math.hypot(p.x - h.x, p.y - h.y) < h.r) {
          hazardSlow = Math.min(hazardSlow, h.kind === 'tide' ? 0.68 : 0.80);
        }
      }
      speed *= hazardSlow;
      let dashEnded = false;
      if (p.dashTime > 0) {
        p.dashTime -= dt;
        p.vx = p.dashX * 840;
        p.vy = p.dashY * 840;
        if (Math.random() < 0.85) p.trail.push({ x: p.x, y: p.y, life: 0.28, maxLife: 0.28 });
        if (p.dashTime <= 0) { p.vx *= 0.35; p.vy *= 0.35; dashEnded = true; }
      } else {
        const k = Math.min(1, dt * 13);
        p.vx += (mv.x * speed - p.vx) * k;
        p.vy += (mv.y * speed - p.vy) * k;
        if (mv.len === 0) {
          const fr = Math.pow(0.0008, dt);
          p.vx *= fr; p.vy *= fr;
        }
        if (mv.len > 0) p.walkT += dt * (Math.hypot(p.vx, p.vy) / Math.max(1, speed));
      }
      // 分小步移动并解算掩体碰撞：冲刺速度很快，这样不会“穿进”建筑。
      const moveX = p.vx * dt, moveY = p.vy * dt;
      const moveSteps = Math.max(1, Math.ceil(Math.hypot(moveX, moveY) / 9));
      for (let s = 0; s < moveSteps; s++) {
        p.x += moveX / moveSteps;
        p.y += moveY / moveSteps;
        p.x = clamp(p.x, ARENA.x + 38, ARENA.x + ARENA.w - 38);
        p.y = clamp(p.y, ARENA.y + 36, ARENA.y + ARENA.h - 36);
        this.resolvePlayerObstacles(p);
      }
      if (dashEnded && run.mechanics && run.mechanics.dash_nova) this.triggerDashNova(p, run.mechanics.dash_nova);
      if (mv.len > 0 && p.aimTime <= 0) p.facing = Math.atan2(mv.y, mv.x);
      for (const t of p.trail) t.life -= dt;
      if (p.trail.length) p.trail = p.trail.filter(t => t.life > 0);
    }

    /* ---------------- 掩体与遮挡建筑 ---------------- */
    segmentCircleDistance(x1, y1, x2, y2, cx, cy) {
      const dx = x2 - x1, dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      let t = len2 > 0 ? ((cx - x1) * dx + (cy - y1) * dy) / len2 : 0;
      t = clamp(t, 0, 1);
      const px = x1 + dx * t - cx, py = y1 + dy * t - cy;
      return Math.hypot(px, py);
    }

    hasLineOfSight(x1, y1, x2, y2) {
      for (const o of this.obstacles) {
        if (o.dead) continue;
        if (this.segmentCircleDistance(x1, y1, x2, y2, o.x, o.y) < o.r * 0.80) return false;
      }
      return true;
    }

    freePoint(x, y, pad) {
      let px = x, py = y;
      for (let pass = 0; pass < 3; pass++) {
        let moved = false;
        for (const o of this.obstacles) {
          if (o.dead) continue;
          const dx = px - o.x, dy = py - o.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const minD = o.r + (pad || 18);
          if (d < minD) {
            px = o.x + dx / d * (minD + 0.5);
            py = o.y + dy / d * (minD + 0.5);
            moved = true;
          }
        }
        if (!moved) break;
      }
      return {
        x: clamp(px, ARENA.x + 24, ARENA.x + ARENA.w - 24),
        y: clamp(py, ARENA.y + 24, ARENA.y + ARENA.h - 24)
      };
    }

    resolvePlayerObstacles(p) {
      let collided = false;
      for (const o of this.obstacles) {
        if (o.dead) continue;
        const dx = p.x - o.x, dy = p.y - o.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const minD = o.r * 0.90 + p.r * 0.84;
        if (d < minD) {
          const nx = dx / d, ny = dy / d;
          p.x = o.x + nx * minD;
          p.y = o.y + ny * minD;
          // 去掉指向掩体内部的速度分量，保留沿墙滑动的分量。
          const vn = p.vx * nx + p.vy * ny;
          if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; }
          collided = true;
        }
      }
      return collided;
    }

    damageObstacle(o, amount, source) {
      if (!o || o.dead || !(amount > 0)) return false;
      if (o.hp == null) { o.maxHp = o.maxHp || Math.round(38 + o.r * 2.05); o.hp = o.maxHp; }
      o.hp = Math.max(0, o.hp - amount);
      o.hitFlash = Math.max(o.hitFlash || 0, 0.8);
      if (Math.random() < 0.32 && this.particles.length < 380) {
        this.particles.push({
          x: o.x + rand(-o.r * 0.45, o.r * 0.45), y: o.y + rand(-o.r * 0.6, 0),
          vx: rand(-36, 36), vy: rand(-82, -28), life: rand(0.24, 0.5), maxLife: 0.5,
          size: rand(1.4, 3), color: (B.OBSTACLE_TYPES[o.type] || {}).color || '#d6e6dc', drag: 1.1
        });
      }
      if (o.hp <= 0) {
        this.shatterObstacle(o, source);
        return true;
      }
      return false;
    }

    updateObstacles(dt) {
      for (const o of this.obstacles) {
        if (o.hitFlash > 0) o.hitFlash = Math.max(0, o.hitFlash - dt * 5.5);
      }
    }

    shatterObstacle(o, source) {
      if (!o || o.dead) return;
      o.dead = true;
      o.hp = 0;
      const info = B.OBSTACLE_TYPES[o.type] || { name: '掩体', color: '#c8e2d8' };
      this.addBurst(o.x, o.y - o.r * 0.4, 18, info.color, 230);
      this.addBurst(o.x, o.y, 8, '#f3fff5', 160);
      this.addFxRing(o.x, o.y, o.r * 0.4, o.r * 1.65, 0.45, info.glow || info.color);
      this.shake = Math.max(this.shake, 8);
      B.audio.sfx('hammer');
      const breaker = source && source.name ? source.name : (typeof source === 'string' ? source : '');
      const verb = source && source.boss ? '碾碎' : '击碎';
      const message = breaker ? (breaker === '你' ? `你${verb}了掩体「${info.name}」` : `${breaker} ${verb}了掩体「${info.name}」`) : `掩体「${info.name}」被${verb}了`;
      if (this.cb.onToast) this.cb.onToast(message, 'warn');
    }

    /* ---------------- 五界天象 ---------------- */
    getMapEvent() {
      return B.MAP_EVENTS[this.biome] || B.MAP_EVENTS.meadow;
    }

    spawnHazardZones(ev, count, opts) {
      opts = opts || {};
      const run = this.run, p = run.player;
      if (!run || !ev || !ev.kind || ev.kind === 'buff') return;
      for (let i = 0; i < count; i++) {
        let x, y;
        if (i === 0 && !opts.boss) { x = p.x; y = p.y; }
        else {
          const a = Math.random() * TAU;
          const d = rand(opts.boss ? 76 : 64, opts.boss ? 288 : 336);
          x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d;
        }
        const r = ev.radius + (i % 2 ? rand(-4, 4) : 0);
        x = clamp(x, ARENA.x + r * 0.42, ARENA.x + ARENA.w - r * 0.42);
        y = clamp(y, ARENA.y + r * 0.42, ARENA.y + ARENA.h - r * 0.42);
        this.hazards.push({
          kind: ev.kind, x, y, r, t: 0, warn: ev.warn, dur: ev.dur,
          tick: 0.16 + i * 0.07, tickEvery: ev.tick || 0.6,
          playerDmg: ev.playerDmg + (ev.playerDmgWave || 0) * run.wave,
          enemyDmg: ev.enemyDmg ? ev.enemyDmg + (ev.enemyDmgWave || 0) * run.wave : 0,
          color: ev.color, seed: Math.random() * 10,
          source: opts.boss ? 'boss' : 'map', burst: false
        });
      }
    }

    triggerMapEvent() {
      const run = this.run;
      if (!run) return;
      const ev = this.getMapEvent();
      if (ev.kind === 'buff') {
        run.eventBuff = Object.assign({}, ev.buff);
        run.eventBuffTime = ev.duration;
        this.recalcStats(false);
        if (this.cb.onToast) this.cb.onToast(`天象 · ${ev.name}！攻击与攻速短暂提升。`, 'merge');
        B.audio.sfx('bless');
        return;
      }
      this.spawnHazardZones(ev, ev.count, {});
      if (this.cb.onToast) this.cb.onToast(`天象 · ${ev.name}！离开脚下的预警圈。`, 'warn');
      B.audio.sfx('hazard');
    }

    dropEventPickups(type, total, n) {
      const p = this.run.player;
      let left = total;
      for (let i = 0; i < n && left > 0; i++) {
        const value = Math.min(left, Math.max(1, Math.floor(total / n) + (i < total % n ? 1 : 0)));
        const a = Math.random() * TAU, d = rand(24, 96);
        this.dropPickup(type, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, value);
        left -= value;
      }
    }

    triggerFieldEvent() {
      const run = this.run;
      if (!run || !run.fieldEvent) return;
      const ev = (B.FIELD_EVENT_BY_ID && B.FIELD_EVENT_BY_ID[run.fieldEvent.id]) || null;
      if (!ev) return;
      const p = run.player;
      if (ev.id === 'goldspring') {
        const total = Math.round(12 + run.wave * 2.2);
        const n = Math.min(8, 4 + Math.floor(run.wave / 5));
        this.dropEventPickups('gold', total, n);
        this.addFxRing(p.x, p.y, 12, 92, 0.5, ev.color);
        this.addBurst(p.x, p.y, 14, ev.color, 130);
        B.audio.sfx('bless');
      } else if (ev.id === 'starfall') {
        const total = Math.round(8 + run.wave * 1.4);
        const n = Math.min(8, 4 + Math.floor(run.wave / 6));
        this.dropEventPickups('xp', total, n);
        this.addFxRing(p.x, p.y, 12, 86, 0.48, ev.color);
        B.audio.sfx('bless');
      } else if (ev.id === 'dew') {
        const h1 = this.healPlayer(Math.ceil(run.maxHp * 0.12), true);
        let h2 = 0;
        if (run.ally && !run.ally.downed) h2 = this.withActor(2, () => this.healPlayer(Math.ceil(run.maxHp * 0.12), true));
        if (h1 >= 0.5) this.addFloatText(p.x, p.y - 34, `+${B.fmtHp(h1)}`, '#9dffb0', 22);
        if (h2 >= 0.5) this.addFloatText(run.ally.x, run.ally.y - 30, `+${B.fmtHp(h2)}`, '#9dffb0', 22);
        this.addFxRing(p.x, p.y, 12, 100, 0.55, ev.color);
        if (this.cb.onToast) this.cb.onToast(`野外事件 · ${ev.name}：露水回复了生命。`, 'heal');
        this.addFloatText(p.x, p.y - 54, ev.name, ev.color, 17);
        return;
      } else if (ev.id === 'swarm') {
        const pool = this.themedSpawnPool(run.wave, run.mapId);
        const cap = this.activeEnemyCap(run.wave);
        const n = Math.min(Math.max(0, cap - this.enemies.length), 4 + Math.floor(run.wave / 5));
        for (let i = 0; i < n; i++) {
          const pos = this.randomEdgePoint(46, 180);
          const kind = weightedPick(pool);
          this.spawnEnemy(kind, pos.x, pos.y, { spawnT: rand(0.55, 0.82) });
        }
        this.addFxRing(p.x, p.y, 20, 150, 0.5, ev.color);
        B.audio.sfx('hazard');
      } else if (ev.id === 'hunt') {
        const all = this.themedSpawnPool(run.wave, run.mapId);
        const filt = all.filter(pp => pp[0] !== 'spitter' && pp[0] !== 'bomber' && pp[0] !== 'fork_spore');
        const kind = weightedPick(filt.length ? filt : all) || 'crawler';
        const pos = this.randomEdgePoint(56, 280);
        const e = this.spawnEnemy(kind, pos.x, pos.y, { elite: true, spawnT: 1.0 });
        if (e) {
          e.fieldElite = true;
          e.xpValue = Math.round(e.xpValue * 1.4);
          e.goldValue = Math.round(e.goldValue * 1.8);
          this.addFxRing(pos.x, pos.y, 26, 130, 0.5, ev.color);
        }
        B.audio.sfx('hazard');
      }
      if (this.cb.onToast) this.cb.onToast(`野外事件 · ${ev.name}：${ev.desc}`, (ev.id === 'swarm' || ev.id === 'hunt') ? 'warn' : 'merge');
      this.addFloatText(p.x, p.y - 54, ev.name, ev.color, 17);
    }

    updateMapHazards(dt) {
      const run = this.run;
      if (!run) return;
      const ev = this.getMapEvent();
      if (run.eventBuffTime > 0) {
        run.eventBuffTime -= dt;
        if (run.eventBuffTime <= 0) {
          run.eventBuffTime = 0;
          run.eventBuff = null;
          this.recalcStats(false);
          if (this.cb.onToast) this.cb.onToast('萤风渐息，加护消散。', 'info');
        }
      }
      for (let i = this.hazards.length - 1; i >= 0; i--) {
        const h = this.hazards[i];
        const prev = h.t;
        h.t += dt;
        if (h.kind === 'lava' || h.kind === 'meteor') {
          if (prev < h.warn && h.t >= h.warn) {
            this.burstHazard(h);
            if (this.state !== 'wave') return;
          }
        } else if (h.t >= h.warn && h.t <= h.warn + h.dur) {
          h.tick -= dt;
          if (h.tick <= 0) {
            h.tick += h.tickEvery || 0.6;
            const p = run.player;
            if (Math.hypot(p.x - h.x, p.y - h.y) < h.r) {
              this.damagePlayer(h.playerDmg, null);
              if (this.state !== 'wave') return;
            }
            const a = run.ally;
            if (a && !a.downed && Math.hypot(a.x - h.x, a.y - h.y) < h.r) this.damageAlly(h.playerDmg, null);
          }
        }
        if (h.t >= h.warn + h.dur) this.hazards.splice(i, 1);
      }
      run.hazardCd -= dt;
      if (run.hazardCd <= 0) {
        this.triggerMapEvent();
        run.hazardCd = ev.interval;
      }
      if (run.fieldEvent && !run.fieldEvent.done && run.mode !== 'guard' && run.waveTime >= run.fieldEvent.at) {
        run.fieldEvent.done = true;
        run.fieldEvent.doneAt = run.waveTime;
        this.triggerFieldEvent();
        if (this.state !== 'wave') return;
      }
    }

    burstHazard(h) {
      const run = this.run, p = run.player;
      this.fx.push({ type: 'explosion', x: h.x, y: h.y, r: h.r, life: 0.38, maxLife: 0.38, width: 12, color: h.color });
      this.addFxRing(h.x, h.y, h.r * 0.25, h.r * 1.15, 0.4, h.color);
      this.addBurst(h.x, h.y, 8, h.color, 180);
      this.shake = Math.max(this.shake, 3.2);
      B.audio.sfx('explode');
      // 熔岩/星陨会同时重创范围内的敌人，也能打断虫群围攻。
      if (h.enemyDmg) {
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          if (Math.hypot(e.x - h.x, e.y - h.y) > h.r + e.r * 0.4) continue;
          this.hitEnemy(e, h.enemyDmg, { noCrit: true, noLifesteal: true, source: h.kind });
          if (this.state !== 'wave') return;
        }
      }
      if (Math.hypot(p.x - h.x, p.y - h.y) < h.r - 2) {
        this.damagePlayer(h.playerDmg, null);
      }
      const a = this.run && this.run.ally;
      if (a && !a.downed && Math.hypot(a.x - h.x, a.y - h.y) < h.r - 2) this.damageAlly(h.playerDmg, null);
    }

    /* ---------------- 敌人生成 ---------------- */
    bossSpawnPoint(minDist, maxDist) {
      const p = this.run.player;
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * TAU;
        const d = rand(minDist, maxDist);
        const x = clamp(p.x + Math.cos(a) * d, ARENA.x + 92, ARENA.x + ARENA.w - 92);
        const y = clamp(p.y + Math.sin(a) * d, ARENA.y + 92, ARENA.y + ARENA.h - 92);
        const fp = this.freePoint(x, y, 74);
        if (Math.hypot(fp.x - p.x, fp.y - p.y) >= minDist * 0.82) return fp;
      }
      return this.randomEdgePoint(74, 320);
    }

    randomEdgePoint(pad, minDistFromPlayer) {
      const inset = pad == null ? 34 : pad;
      const ax = ARENA.x + inset, ay = ARENA.y + inset;
      const aw = ARENA.w - inset * 2, ah = ARENA.h - inset * 2;
      let best = null, bestDist = -1;
      for (let i = 0; i < 10; i++) {
        const side = randInt(0, 3);
        let x, y;
        if (side === 0) { x = ax; y = rand(ay, ay + ah); }
        else if (side === 1) { x = ax + aw; y = rand(ay, ay + ah); }
        else if (side === 2) { x = rand(ax, ax + aw); y = ay; }
        else { x = rand(ax, ax + aw); y = ay + ah; }
        const fp = this.freePoint(x, y, 24);
        x = fp.x; y = fp.y;
        const p = this.run ? this.run.player : { x: W / 2, y: H / 2 };
        const d = Math.hypot(x - p.x, y - p.y);
        if (d > bestDist) { bestDist = d; best = { x, y }; }
        if (!minDistFromPlayer || d >= minDistFromPlayer) return { x, y };
      }
      return best;
    }

    activeEnemyCap(wave) {
      // v5：PC 与清晰档允许更高的同屏压力；流畅/均衡手机按档位封顶，防止特效与 AI 过载。
      const profile = this.mobile ? this.mobileProfile : 'high';
      return Math.min(B.enemyActiveCapMax(profile), 28 + Math.floor(4.8 * wave) + (this.run && this.run.horde ? 14 : 0));
    }

    themedSpawnPool(wave, mapId) {
      const pool = B.getSpawnPool(wave, mapId);
      const th = B.WAVE_THEMES && B.WAVE_THEMES[wave];
      if (!th) return pool;
      // Brotato式主题波：把对应敌人权重拉高，其它敌人降低，形成可辨认的波次组合。
      return pool.map(([id, w]) => [id, w * (th.kinds.includes(id) ? 2.6 : .78)]);
    }

    updateSpawning(dt) {
      const run = this.run;
      const wave = run.wave;
      const dur = run.waveDuration;
      const diff = run.difficulty;
      const bossId = B.bossForWave(wave, run.mapId);
      const bossAt = dur * (wave === 20 ? 0.4 : 0.42);
      if (bossId && !run.bossWarned && run.waveTime >= bossAt - 2.6) {
        run.bossWarned = true;
        if (this.cb.onBanner) this.cb.onBanner('大地在颤抖…', '首领即将降临', 'danger');
        B.audio.sfx('boss');
        this.shake = Math.max(this.shake, 5);
      }
      if (bossId && !run.bossSpawned && run.waveTime >= bossAt) {
        const pos = this.bossSpawnPoint(360, 450);
        const e = this.spawnEnemy(bossId, pos.x, pos.y, { spawnT: 1.05 });
        run.bossSpawned = true;
        this.boss = e;
        this.shake = Math.max(this.shake, 13);
        if (this.cb.onBanner) this.cb.onBanner(e.name, '首领降临 · 击败它才能平息此波', 'boss');
        B.audio.sfx('boss');
      }
      for (const ev of run.eliteSchedule) {
        if (!ev.done && run.waveTime >= ev.t) {
          ev.done = true;
          const pool = this.themedSpawnPool(wave, run.mapId);
          const kind = weightedPick(pool.filter(p => p[0] !== 'spitter' && p[0] !== 'bomber')) || pool[0][0];
          const pos = this.randomEdgePoint(52, 260);
          const e = this.spawnEnemy(kind, pos.x, pos.y, { elite: true, spawnT: 0.95 });
          if (this.cb.onToast) this.cb.onToast(`精英敌人出现：${e.name}`, 'warn');
        }
      }
      if (run.waveTime >= dur - 0.25) return;
      const ramp = clamp((wave - 1) / 5, 0, 1);
      const spawnScale = 1 + (diff.spawn - 1) * ramp;
      const interval = Math.max(0.30, 1.08 - 0.024 * (wave - 1)) / B.enemyRateMult(wave) / spawnScale * (run.horde ? .72 : 1);
      const cap = this.activeEnemyCap(wave);
      run.spawnTimer -= dt;
      let guard = 0;
      while (run.spawnTimer <= 0 && guard++ < 4) {
        run.spawnTimer += interval * (this.boss ? 1.22 : 1);
        if (this.enemies.length < cap) this.spawnPack();
      }
    }

    spawnPack() {
      const run = this.run, wave = run.wave;
      const cap = this.activeEnemyCap(wave);
      const space = cap - this.enemies.length;
      if (space <= 0) return;
      const n = Math.min(space, 1 + Math.floor((wave - 1) / 3) + (Math.random() < 0.45 ? 1 : 0) + (run.horde ? 1 : 0));
      const pool = this.themedSpawnPool(wave, run.mapId);
      // 在主角周围一圈稍远的位置撕开裂隙，让第一波很快就有事可做。
      // 如果主角贴着墙角，则退回边缘生成，避免把怪物直接刷在脸上。
      const pp = run.player;
      let base = null;
      for (let attempt = 0; attempt < 8; attempt++) {
        const a = Math.random() * TAU;
        const d = rand(315, 460);
        const bx = clamp(pp.x + Math.cos(a) * d, ARENA.x + 46, ARENA.x + ARENA.w - 46);
        const by = clamp(pp.y + Math.sin(a) * d, ARENA.y + 46, ARENA.y + ARENA.h - 46);
        const fp = this.freePoint(bx, by, 28);
        if (Math.hypot(fp.x - pp.x, fp.y - pp.y) >= 235) { base = fp; break; }
      }
      if (!base) base = this.randomEdgePoint(42, 180);
      for (let i = 0; i < n; i++) {
        const kind = weightedPick(pool);
        const ang = Math.random() * TAU;
        const dist = i === 0 ? 0 : rand(22, 72);
        const x = clamp(base.x + Math.cos(ang) * dist, ARENA.x + 30, ARENA.x + ARENA.w - 30);
        const y = clamp(base.y + Math.sin(ang) * dist, ARENA.y + 30, ARENA.y + ARENA.h - 30);
        this.spawnEnemy(kind, x, y, { spawnT: rand(0.55, 0.78) });
      }
    }

    spawnEnemy(kind, x, y, opts) {
      opts = opts || {};
      const def = B.ENEMIES[kind];
      if (!def) return null;
      const run = this.run, wave = run.wave;
      const ramp = clamp((wave - 1) / 5, 0, 1);
      const diffHp = 1 + (run.difficulty.hp - 1) * ramp;
      const diffDmg = 1 + (run.difficulty.dmg - 1) * ramp;
      const hpMult = B.enemyHpMult(wave) * diffHp;
      const adventure = run.mode !== 'guard';
      const enemyRate = adventure ? B.enemyRateMult(wave) : 1;
      const dmgMult = (adventure ? B.enemyDamageMult(wave) : (1 + 0.045 * (wave - 1))) * diffDmg;
      // 出怪密度可以涨到 2 倍，但敌人施法/远程读条频率只小幅加快，避免高波弹幕不可读。
      const attackRate = Math.min(1.5, enemyRate);
      let hp = def.hp * hpMult;
      let dmg = def.dmg * dmgMult;
      let r = def.radius;
      let speed = def.speed * (1 + Math.min(0.08, 0.004 * (wave - 1)));
      let xp = def.xp, gold = def.gold;
      if (opts.elite) { hp *= 4.8; dmg *= 1.35; r *= 1.3; speed *= 1.04; xp *= 3; gold *= 3; }
      let affixId = null;
      if (opts.elite && !opts.bossSpecial) {
        if (!run.eliteSpawned) run.eliteSpawned = 0;
        affixId = opts.affix || B.ELITE_AFFIX_ORDER[run.eliteSpawned % B.ELITE_AFFIX_ORDER.length];
        run.eliteSpawned++;
      }
      if (opts.hpScale) hp *= opts.hpScale;
      if (run.mode === 'coop') { hp *= 1.4; dmg *= 1.15; }
      const spawnT = opts.spawnT == null ? 0.6 : opts.spawnT;
      const e = {
        uid: this.uid++, kind, def, name: opts.name ? (opts.elite ? `精英·${opts.name}` : opts.name) : (opts.elite ? `精英·${def.name}` : def.name),
        x, y, r, hp, maxHp: hp, dmg, speed, xpValue: xp, goldValue: gold,
        dmgReduction: def.dmgReduction || 0, elite: !!opts.elite, boss: !!def.boss,
        ranged: !!def.ranged, ability: def.ability || null, spawnT, spawnDur: Math.max(0.2, spawnT),
        hitFlash: 0, slowTime: 0, slowFactor: 1, stun: 0,
        bleedTime: 0, bleedDps: 0, bleedAccum: 0,
        burnTime: 0, burnDps: 0, burnAccum: 0, lastDx: 0, lastDy: 0,
        attackTimer: def.boss ? Math.max(1.15, 1.7 / attackRate) : (def.ranged && adventure ? Math.max(1.1, rand(0.8, 2.1) / attackRate) : rand(0.8, 2.1)),
        castT: 0, castType: '', castCount: 0, enraged: false,
        seed: Math.random() * 20, phase: 1
      };
      if (run.mode === 'guard') {
        e.guardRole = def.guardRole || null;
        e.guardCarry = 0; e.guardAggro = false; e.guardAtWall = false; e.guardGemTarget = null;
      }
      if (affixId && B.ELITE_AFFIXES[affixId]) {
        const af = B.ELITE_AFFIXES[affixId];
        e.affix = affixId; e.affixName = af.name; e.affixCd = affixId === 'caller' ? 4 : (affixId === 'storm' ? rand(2.6, 4.2) : rand(2, 4));
        e.name = `精英·${def.name}·${af.name}`;
        if (affixId === 'gale') e.speed *= 1.35;
        if (affixId === 'armored') e.dmgReduction = Math.min(0.85, (e.dmgReduction || 0) + 0.30);
      }
      if (e.boss && run.mode === 'guard') {
        e.guardBossSpecial = opts.bossSpecial || 'ram';
        e.guardBossSpecialName = opts.bossSpecialName || '攻城技';
        e.guardAttackTimer = 1.2;
        e.guardSpecialTimer = rand(4.2, 5.8);
        e.guardEnraged = false;
        e.variant = null;
      } else if (e.boss) {
        const ev = this.getMapEvent();
        e.variant = ev.boss;
        e.variantId = this.biome;
        e.name = `${def.name} · ${ev.boss.name}`;
        e.variantTimer = Math.max(4.2, 6.2 / attackRate);
      }
      if (!e.boss) {
        const fp = this.freePoint(e.x, e.y, r * 0.78 + 8);
        e.x = fp.x; e.y = fp.y;
      }
      e.x = clamp(e.x, ARENA.x + r * 0.6, ARENA.x + ARENA.w - r * 0.6);
      e.y = clamp(e.y, ARENA.y + r * 0.6, ARENA.y + ARENA.h - r * 0.6);
      this.enemies.push(e);
      if (e.boss) this.boss = e;
      return e;
    }

    /* ---------------- 玩家武器 ---------------- */
    nearestEnemy(x, y, maxDist, excludeSet, ignoreCover) {
      const limit = maxDist == null ? Infinity : maxDist * maxDist;
      let bestBoss = null, bestBossD2 = limit;
      let bestOther = null, bestD2 = limit;
      for (const e of this.enemies) {
        if (e.dead || e.spawnT > 0) continue;
        if (excludeSet && excludeSet.has(e.uid)) continue;
        if (!ignoreCover && !this.hasLineOfSight(x, y, e.x, e.y)) continue;
        const dx = e.x - x, dy = e.y - y;
        const d2 = dx * dx + dy * dy;
        if (e.boss) {
          if (d2 < bestBossD2) { bestBossD2 = d2; bestBoss = e; }
        } else if (d2 < bestD2) {
          bestD2 = d2; bestOther = e;
        }
      }
      // 首领进入射程时优先集火，避免被不断出现的小怪分散火力。
      return bestBoss || bestOther;
    }

    weaponBaseMult(run, def) {
      const copies = (run.weaponCopies && run.weaponCopies[def.id]) || 1;
      let m = copies >= 4 ? 1.10 : (copies >= 2 ? 1.05 : 1);
      const sc = B.weaponSchoolCounts(run.inventory);
      if (def.school === 'trick' && sc.trick >= 2) m *= 1.10;
      if (def.school === 'blast' && sc.blast >= 2) m *= 1.10;
      // Brotato式本命流派：每位芽斗士初始武器所属流派，其武器伤害额外 +15%。
      if (run.character && run.character.affinity === def.school) m *= 1.15;
      if (run.character && run.character.special && run.character.special.weaponDamageMult) m *= run.character.special.weaponDamageMult;
      return m;
    }

    weaponSpeedFactor(run) {
      let f = Math.max(0.3, 1 + (run.stats.attackSpeed || 0) / 100);
      const sc = B.weaponSchoolCounts(run.inventory), trait = run.character && run.character.trait;
      if (sc.rapid >= 2) f += 0.08;
      if (trait && trait.id === 'sunny' && run.hp >= run.maxHp * 0.7) f += 0.08;
      if (trait && trait.id === 'firetail' && (run.firetailTime || 0) > 0) f += 0.15;
      if (run.character && run.character.skill && run.character.skill.id === 'aya' && (run.skillBuffTime || 0) > 0) f += 0.25;
      return Math.max(0.3, f);
    }

    updateAlly(dt) {
      const run = this.run, a = run && run.ally;
      if (!a) return;
      a.invuln = Math.max(0, (a.invuln || 0) - dt);
      a.hitFlash = Math.max(0, (a.hitFlash || 0) - dt * 3.2);
      a.skillBuffTime = Math.max(0, (a.skillBuffTime || 0) - dt);
      a.skillGuardTime = Math.max(0, (a.skillGuardTime || 0) - dt);
      a.activeSkillCd = Math.max(0, (a.activeSkillCd || 0) - dt);
      a.traitCd = Math.max(0, (a.traitCd || 0) - dt);
      a.firetailTime = Math.max(0, (a.firetailTime || 0) - dt);
      a.lotusTime = Math.max(0, (a.lotusTime || 0) - dt);
      if (a.mechanicCd) for (const k of ['backlash', 'dash_nova', 'firefly', 'sporefeed', 'thundercharge', 'school_blade', 'school_blast', 'school_element', 'school_blunt']) a.mechanicCd[k] = Math.max(0, (a.mechanicCd[k] || 0) - dt);
      if (a.downed) {
        a.vx = 0; a.vy = 0;
        a.downTimer = (a.downTimer || 0) + dt;
        const near = Math.hypot(run.player.x - a.x, run.player.y - a.y) < 96;
        if (near && !run.dead) {
          a.reviveProgress = (a.reviveProgress || 0) + dt;
          if (a.reviveProgress >= 2) this.reviveAlly(.35);
        } else a.reviveProgress = 0;
        if (a.downed && a.downTimer >= 15) this.reviveAlly(.35);
        return;
      }
      if (a.hp > 0 && a.stats && a.stats.regen > 0) a.hp = Math.min(a.maxHp, a.hp + a.stats.regen * dt);
      if (a.hp > 0 && a.lotusTime > 0) a.hp = Math.min(a.maxHp, a.hp + (a.maxHp * .015) * dt);
      const k = this.keys;
      let ix = 0, iy = 0;
      if (k.ArrowLeft) ix -= 1; if (k.ArrowRight) ix += 1; if (k.ArrowUp) iy -= 1; if (k.ArrowDown) iy += 1;
      if (!ix && !iy) {
        const dx = run.player.x - a.x, dy = run.player.y - a.y, d = Math.hypot(dx, dy);
        if (d > 150) { ix = dx / d; iy = dy / d; }
      }
      const len = Math.hypot(ix, iy); if (len > 0) { ix /= len; iy /= len; }
      let speed = 238 * Math.max(0.5, 1 + ((a.stats && a.stats.speed) || 0) / 100);
      const tr2 = a.character && a.character.trait;
      if (tr2 && tr2.id === 'sunny' && a.hp >= a.maxHp * .7) speed *= 1.05;
      if (tr2 && tr2.id === 'firetail') speed *= 1.06;
      const mk = Math.min(1, dt * 12);
      a.vx += (ix * speed - a.vx) * mk; a.vy += (iy * speed - a.vy) * mk;
      if (!len) { a.vx *= Math.pow(0.001, dt); a.vy *= Math.pow(0.001, dt); }
      const mx = a.vx * dt, my = a.vy * dt, steps = Math.max(1, Math.ceil(Math.hypot(mx, my) / 9));
      for (let s = 0; s < steps; s++) {
        a.x = clamp(a.x + mx / steps, ARENA.x + 38, ARENA.x + ARENA.w - 38);
        a.y = clamp(a.y + my / steps, ARENA.y + 36, ARENA.y + ARENA.h - 36);
        this.resolvePlayerObstacles(a);
      }
      if (len) { a.walkT += dt * (Math.hypot(a.vx, a.vy) / Math.max(1, speed)); a.facing = Math.atan2(iy, ix); }
      a.aimTime = Math.max(0, (a.aimTime || 0) - dt);
      // v4.18：P2 使用自己的角色、武器栏、属性、金币与升级；仅共享战场与敌人目标。
      this.withActor(2, () => {
        const own = this.run;
        for (const w of own.inventory) {
          const def = WEAPON_BY_ID[w.id]; if (!def || def.type === 'orbit') continue;
          w.flash = Math.max(0, (w.flash || 0) - dt * 6.5);
          w.allyCd = Math.max(0, (w.allyCd == null ? 0.3 : w.allyCd) - dt);
          if (w.allyCd > 0) continue;
          const nums = B.weaponNumbers(def, w.tier), range = nums.range * (1 + (own.stats.range || 0) / 100);
          const target = this.nearestEnemy(a.x, a.y, range + 16, null, def.type === 'aura');
          if (!target) continue;
          const angle = Math.atan2(target.y - a.y, target.x - a.x);
          a.aimAngle = angle; a.aimTime = .4;
          w.allyCd = Math.max(.08, nums.cd / this.weaponSpeedFactor(own)) * 1.12;
          w.flash = 1;
          const controlled = !!(target.slowTime > 0 || target.frostTime > 0 || target.stun > 0 || target.rootTime > 0 || target.shellTime > 0);
          const resin = !!(own.character && own.character.trait && own.character.trait.id === 'resin' && controlled);
          if (resin) own.stats.damage = (own.stats.damage || 0) + 15;
          try { this.fireWeapon(def, w, target, range, nums, angle); }
          finally { if (resin) own.stats.damage = (own.stats.damage || 0) - 15; }
        }
      });
    }

    getCoopTarget(x, y) {
      const run = this.run, p = run.player, a = run.ally;
      if (!a || a.downed || run.mode !== 'coop') return p;
      if (run.dead) return a;
      const d1 = Math.hypot(p.x - x, p.y - y), d2 = Math.hypot(a.x - x, a.y - y);
      return d2 < d1 ? a : p;
    }

    downAlly() {
      const run = this.run, a = run && run.ally;
      if (!a || a.downed) return;
      a.hp = 0; a.downed = true; a.downTimer = 0; a.reviveProgress = 0; a.vx = 0; a.vy = 0;
      this.addFxRing(a.x, a.y, 14, 74, .52, '#ffbf8a');
      this.addFloatText(a.x, a.y - 42, 'P2 倒地', '#ffbf8a', 22);
      if (this.cb.onBanner) this.cb.onBanner(`${a.character.name} 倒地`, 'P1 靠近2秒可唤醒 · 15秒后自行复苏', 'danger');
      B.audio.sfx('lose');
    }

    reviveAlly(frac) {
      const run = this.run, a = run && run.ally;
      if (!a || !a.downed) return;
      a.downed = false; a.downTimer = 0; a.reviveProgress = 0;
      a.hp = Math.max(1, Math.ceil(a.maxHp * (frac == null ? .35 : frac)));
      a.invuln = 2.4;
      a.x = clamp(run.player.x + 64, ARENA.x + 38, ARENA.x + ARENA.w - 38);
      a.y = clamp(run.player.y + 28, ARENA.y + 36, ARENA.y + ARENA.h - 36);
      this.addFxRing(a.x, a.y, 12, 100, .56, '#baffd9');
      this.addBurst(a.x, a.y, 16, '#baffd9', 170);
      if (this.cb.onBanner) this.cb.onBanner('芽灵重燃', `${a.character.name} 已重新站起`, 'clear');
      B.audio.sfx('levelup');
    }

    damageAlly(amount, source) {
      const run = this.run, a = run && run.ally;
      if (!run || !a || a.downed || run.dead || this.state !== 'wave' || a.invuln > 0) return false;
      if (source && this.eProjectiles && this.eProjectiles.includes(source) && a.inventory) {
        const shield = a.inventory.find(w => w.id === 'mirror_shield');
        if (shield) amount *= Math.max(.62, .82 - (shield.tier || 0) * .05);
      }
      const dodgeBonus = (a.character && a.character.skill && a.character.skill.id === 'ying' && (a.skillBuffTime || 0) > 0) ? .35 : 0;
      const dodge = Math.min(.75, (a.stats.dodge || 0) / 100 + dodgeBonus);
      if (Math.random() < dodge) {
        a.invuln = .3; a.firetailTime = 2;
        this.addFloatText(a.x, a.y - 34, '闪避', '#cfdbff', 24);
        this.addFxRing(a.x, a.y, 16, 44, .25, '#cfdbff');
        return false;
      }
      let armor = a.stats.armor || 0;
      if (a.character && a.character.trait && a.character.trait.id === 'ironhide') {
        armor += Math.min(6, Math.floor(Math.max(0, 1 - a.hp / Math.max(1, a.maxHp)) / .2) * 2);
      }
      const reduction = Math.min(.75, Math.max(0, armor) / (Math.max(0, armor) + 28));
      let dmg = Math.max(1, Math.round(amount * (1 - reduction)));
      if ((a.skillGuardTime || 0) > 0) dmg = Math.max(1, Math.round(dmg * (a.skillGuardFactor || 1)));
      let absorbed = 0;
      if (a.shield > 0) {
        absorbed = Math.min(a.shield, dmg); a.shield = Math.max(0, a.shield - absorbed); dmg -= absorbed;
        if (absorbed > 0) this.addFloatText(a.x, a.y - 34, `P2 护膜 -${B.fmtHp(absorbed)}`, '#bff4ff', 19);
        if (a.shield <= 0) { a.shield = 0; a.shieldTime = 0; }
      }
      if (dmg <= 0) { a.invuln = .7; return true; }
      a.hp -= dmg; a.invuln = .7; a.hitFlash = 1;
      this.shake = Math.max(this.shake, 7);
      this.addFloatText(a.x + rand(-6, 6), a.y - 34, `-${B.fmtHp(dmg)}`, '#ff90a5', 24);
      this.addBurst(a.x, a.y - 4, 6, '#ff7f98', 130);
      B.audio.sfx('hurt');
      if (a.hp > 0 && a.character && a.character.trait && a.character.trait.id === 'lotus' && (a.traitCd || 0) <= 0) {
        a.traitCd = 8; a.lotusTime = 3;
        this.addFxRing(a.x, a.y, 14, 140, .5, '#b9f6e1');
        this.addFloatText(a.x, a.y - 54, 'P2 莲叶泽', '#b9f6e1', 19);
      }
      if (a.hp <= 0) {
        const ember = a.items.indexOf('revive_ember');
        if (ember >= 0) {
          a.items.splice(ember, 1);
          this.withActor(2, () => this.recalcStats(false));
          a.hp = Math.max(1, Math.ceil(a.maxHp * .4)); a.invuln = 2.2;
          this.addFxRing(a.x, a.y, 20, 180, .8, '#ffb469');
          if (this.cb.onBanner) this.cb.onBanner('P2 回生火种', '余烬重燃 · P2 以 40% 生命重生', 'clear');
        } else this.downAlly();
      }
      return true;
    }

    nearestEnemyInAim(p, range, aimAngle, cone) {
      const c = Math.cos(cone || 0.28), sn = Math.sin(cone || 0.28);
      const fx = Math.cos(aimAngle), fy = Math.sin(aimAngle);
      let best = null, bestScore = Infinity;
      for (const e of this.enemies) {
        if (!e || e.dead || e.spawnT > 0) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
        if (d > range + (e.r || 0)) continue;
        const dot = (dx * fx + dy * fy) / d;
        const cross = Math.abs(dx * fy - dy * fx) / d;
        if (dot < c || cross > sn + (e.r || 0) / Math.max(1, d)) continue;
        const score = (1 - dot) * 130 + d * 0.06;
        if (score < bestScore) { bestScore = score; best = e; }
      }
      return best;
    }

    updateWeapons(dt) {
      const run = this.run, p = run.player;
      const manual3d = !!(this.view3d && this.view3d.active && run.mode !== 'guard' && run.mode !== 'coop');
      const selected = Math.max(0, Math.min(run.inventory.length - 1, run.selectedWeapon || 0));
      for (let wi = 0; wi < run.inventory.length; wi++) {
        const w = run.inventory[wi];
        const def = WEAPON_BY_ID[w.id];
        if (!def || def.type === 'orbit') continue;
        w.cd -= dt;
        w.flash = Math.max(0, w.flash - dt * 6.5);
        if (w.cd > 0) continue;
        const nums = B.weaponNumbers(def, w.tier);
        let range = nums.range * (1 + (run.stats.range || 0) / 100);
        let angle, target;
        if (manual3d) {
          const pulsed = (this.view3d.manualFirePulseUntil || 0) > performance.now();
          if (wi !== selected || (!this.view3d.manualFireHeld && !pulsed)) continue;
          angle = (this.view3d.yaw || 0) - Math.PI / 2;
          target = this.nearestEnemyInAim(p, range + 16, angle, 0.34);
        } else {
          target = this.nearestEnemy(p.x, p.y, range + 16, null, def.type === 'aura');
          if (target) angle = Math.atan2(target.y - p.y, target.x - p.x);
        }
        if (!target) continue;
        // v4.16：3D 鼠标主动攻击使用武器自身固定节拍，不受攻速属性/流派加速影响；2D 自动攻击仍受攻速影响。
        const cd = manual3d ? Math.max(0.08, nums.cd) : Math.max(0.08, nums.cd / this.weaponSpeedFactor(run));
        w.cd = cd;
        w.flash = 1;
        w.attackSeq = (w.attackSeq || 0) + 1;
        if (manual3d) this.view3d.manualFirePulseUntil = 0;
        w.targetAngle = angle;
        p.aimAngle = angle;
        p.aimTime = 0.4;
        this.fireWeapon(def, w, target, range, nums, angle);
      }
    }

    fireWeapon(def, w, target, range, nums, angle) {
      const run = this.run, p = run.player;
      const sc = B.weaponSchoolCounts(run.inventory);
      const dmgBase = nums.dmg * (1 + (run.stats.damage || 0) / 100) * this.weaponBaseMult(run, def);
      const critChance = Math.min(0.95, ((run.stats.crit || 0) + (def.crit || 0)) / 100 + (sc.blade >= 2 ? 0.05 : 0));
      const critMult = 1.5 + (run.stats.critDmg || 0) / 100;
      const kb = def.knockback || 0;
      const tier = w.tier;
      const ox = p.x + Math.cos(angle) * 22;
      const oy = p.y + Math.sin(angle) * 22;
      B.audio.sfx(def.sfx);
      run.lastAttackBase = dmgBase;
      if (def.type === 'ranged' && run.mechanics && run.mechanics.cloudpiercer) {
        if (!run.mechanicCounters) run.mechanicCounters = {};
        const cpRank = run.mechanics.cloudpiercer;
        run.mechanicCounters.cloudpiercer = (run.mechanicCounters.cloudpiercer || 0) + 1;
        if (run.mechanicCounters.cloudpiercer >= (cpRank >= 2 ? 4 : 5)) {
          run.mechanicCounters.cloudpiercer = 0;
          this.fireCloudPiercer(target, range, dmgBase, cpRank);
        }
      }

      if (def.id === 'star_gun') {
        const count = tier === 3 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const a = angle + (count === 2 ? (i === 0 ? -0.055 : 0.055) : 0);
          this.spawnProjectile({
            x: ox, y: oy, angle: a, speed: 1050, radius: 6, damage: dmgBase,
            critChance, critMult, pierce: 1 + (tier >= 1 ? 1 : 0) + (tier >= 2 ? 1 : 0), knockback: kb,
            color: def.color, kind: 'star', life: range / 1050 + 0.12, weaponId: def.id
          });
        }
      } else if (def.id === 'sling_shot') {
        const count = tier === 3 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const a = angle + (i === 0 ? 0 : 0.17);
          this.spawnProjectile({
            x: ox, y: oy, angle: a, speed: 840, radius: 9, damage: dmgBase,
            critChance, critMult, pierce: 0, bounces: 1 + tier, knockback: kb,
            color: def.color, kind: 'acorn', life: range / 840 + 0.5, weaponId: def.id
          });
        }
      } else if (def.id === 'fire_staff') {
        const count = tier === 3 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          this.spawnProjectile({
            x: ox, y: oy, angle: angle + (count === 2 ? (i === 0 ? -0.16 : 0.16) : 0),
            speed: 570, radius: 10, damage: dmgBase, critChance, critMult,
            pierce: 0, knockback: 0, color: def.color, kind: 'fireball',
            homing: true, turnRate: 4.2, targetUid: target ? target.uid : null,
            splash: 48 + tier * 8, life: range / 570 + 1.0, weaponId: def.id
          });
        }
      } else if (def.id === 'spore_spray') {
        const count = nums.count;
        for (let i = 0; i < count; i++) {
          const a = angle + (i - (count - 1) / 2) * 0.145 + rand(-0.035, 0.035);
          this.spawnProjectile({
            x: ox, y: oy, angle: a, speed: rand(530, 620), radius: 7, damage: dmgBase,
            critChance, critMult, pierce: tier >= 2 ? 1 : 0, knockback: kb,
            color: def.color, kind: 'spore', life: (range / 570) * rand(0.86, 1.06), weaponId: def.id
          });
        }
      } else if (def.id === 'frost_needle') {
        this.spawnProjectile({
          x: ox, y: oy, angle, speed: 1320, radius: 5, damage: dmgBase,
          critChance, critMult, pierce: 3 + tier, knockback: kb,
          color: def.color, kind: 'frost', life: range / 1320 + 0.08, weaponId: def.id,
          slowTime: 1.0 + tier * 0.16
        });
      } else if (def.id === 'thunder_crossbow') {
        this.spawnProjectile({
          x: ox, y: oy, angle, speed: 1500, radius: 7, damage: dmgBase,
          critChance, critMult, pierce: 0, knockback: kb, chain: 2 + tier,
          color: def.color, kind: 'bolt', life: range / 1500 + 0.1, weaponId: def.id
        });
      } else if (def.id === 'seed_bomb') {
        const count = tier === 3 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          let tx = target.x, ty = target.y;
          if (i === 1) {
            const second = this.nearestEnemy(p.x, p.y, range + 40, new Set([target.uid]));
            if (second) { tx = second.x; ty = second.y; }
            else { tx += rand(-55, 55); ty += rand(-55, 55); }
          }
          tx = clamp(tx, ARENA.x + 20, ARENA.x + ARENA.w - 20);
          ty = clamp(ty, ARENA.y + 20, ARENA.y + ARENA.h - 20);
          this.spawnProjectile({
            x: p.x, y: p.y, sx: p.x, sy: p.y, tx, ty, t: 0,
            dur: Math.hypot(tx - p.x, ty - p.y) / 560 + 0.18, arcH: 110,
            radius: 12, damage: dmgBase, critChance, critMult, splash: 82 + tier * 10,
            knockback: kb, color: def.color, kind: 'lob', effect: 'bomb', weaponId: def.id
          });
        }
      } else if (def.id === 'star_scatter') {
        const count = nums.count;
        for (let i = 0; i < count; i++) {
          const a = angle + (i - (count - 1) / 2) * 0.105 + rand(-0.028, 0.028);
          this.spawnProjectile({
            x: ox, y: oy, angle: a, speed: rand(630, 770), radius: 6, damage: dmgBase,
            critChance, critMult, pierce: tier >= 2 ? 1 : 0, knockback: kb,
            color: def.color, kind: 'star', life: (range / 700) * rand(0.88, 1.08), weaponId: def.id
          });
        }
      } else if (def.id === 'thunder_staff') {
        const used = new Set();
        for (let i = 0; i < nums.count; i++) {
          let pick = target;
          if (i > 0) pick = this.nearestEnemy(p.x, p.y, range + 40, used) || target;
          used.add(pick.uid);
          const tx = clamp(pick.x + rand(-10, 10), ARENA.x + 20, ARENA.x + ARENA.w - 20);
          const ty = clamp(pick.y + rand(-10, 10), ARENA.y + 20, ARENA.y + ARENA.h - 20);
          this.spawnProjectile({
            x: p.x, y: p.y, sx: p.x, sy: p.y, tx, ty, t: 0,
            dur: Math.hypot(tx - p.x, ty - p.y) / 620 + 0.24, arcH: 190,
            radius: 11, damage: dmgBase, critChance, critMult, splash: 78 + tier * 8,
            knockback: kb, color: def.color, kind: 'lob', effect: 'lightning', weaponId: def.id
          });
        }
      } else if (def.id === 'amber_hive') {
        const used = new Set();
        for (let i = 0; i < nums.count; i++) {
          let pick = target;
          if (i > 0) pick = this.nearestEnemy(p.x, p.y, range + 40, used) || target;
          used.add(pick.uid);
          this.spawnProjectile({
            x: ox, y: oy, angle: angle + rand(-0.25, 0.25), speed: rand(440, 540), radius: 8, damage: dmgBase,
            critChance, critMult, pierce: 0, knockback: kb, color: def.color,
            kind: 'fireball', homing: true, turnRate: 4.8, targetUid: pick.uid,
            splash: 42 + tier * 6, life: range / 470 + 1.0, weaponId: def.id
          });
        }
      } else if (def.id === 'star_fern_ballista') {
        this.spawnProjectile({
          x: ox, y: oy, angle, speed: 1700, radius: 8, damage: dmgBase,
          critChance, critMult, pierce: 4 + tier, knockback: kb,
          color: def.color, kind: 'star', life: range / 1700 + 0.16, weaponId: def.id
        });
      } else if (def.id === 'flame_bell') {
        const radius = range;
        this.fx.push({ type: 'aura', x: p.x, y: p.y, r: radius, life: 0.45, maxLife: 0.45, color: def.color });
        this.addFxRing(p.x, p.y, 16, radius, 0.4, '#ffbd67');
        this.shake = Math.max(this.shake, 1.6);
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
          if (d > radius + e.r) continue;
          this.hitEnemy(e, dmgBase, {
            critChance, critMult, knockback: kb, dirx: dx / d, diry: dy / d, source: def.id
          });
          if (!e.dead) {
            e.burnTime = Math.max(e.burnTime || 0, 2.4 + tier * 0.3);
            e.burnDps = Math.max(e.burnDps || 0, dmgBase * (0.28 + tier * 0.035));
          }
        }
        this.addBurst(p.x, p.y, 6, '#ffc56d', 110);
      } else if (def.id === 'spore_mortar') {
        const count = nums.count;
        const used = new Set();
        for (let i = 0; i < count; i++) {
          let pick = target;
          if (i > 0) pick = this.nearestEnemy(p.x, p.y, range + 30, used) || target;
          used.add(pick.uid);
          const tx = clamp(pick.x + rand(-12, 12), ARENA.x + 20, ARENA.x + ARENA.w - 20);
          const ty = clamp(pick.y + rand(-12, 12), ARENA.y + 20, ARENA.y + ARENA.h - 20);
          this.spawnProjectile({
            x: p.x, y: p.y, sx: p.x, sy: p.y, tx, ty, t: 0,
            dur: Math.hypot(tx - p.x, ty - p.y) / 520 + 0.22, arcH: 125,
            radius: 11, damage: dmgBase, critChance, critMult, splash: 62 + tier * 8,
            knockback: kb, color: def.color, kind: 'lob', effect: 'toxin', weaponId: def.id,
            cloudRadius: 66 + tier * 9, cloudTime: 2.7 + tier * 0.45,
            cloudDps: dmgBase * (0.30 + tier * 0.035)
          });
        }
      } else if (def.id === 'snare_seed') {
        const tx = clamp(target.x, ARENA.x + 20, ARENA.x + ARENA.w - 20);
        const ty = clamp(target.y, ARENA.y + 20, ARENA.y + ARENA.h - 20);
        this.spawnProjectile({
          x: p.x, y: p.y, sx: p.x, sy: p.y, tx, ty, t: 0,
          dur: Math.hypot(tx - p.x, ty - p.y) / 560 + 0.2, arcH: 105,
          radius: 11, damage: dmgBase, critChance, critMult, splash: 68 + tier * 9,
          knockback: kb, color: def.color, kind: 'lob', effect: 'snare', weaponId: def.id,
          rootTime: 1.35 + tier * 0.24
        });
      } else if (def.id === 'void_orb') {
        const count = nums.count;
        const used = new Set();
        for (let i = 0; i < count; i++) {
          let pick = target;
          if (i > 0) pick = this.nearestEnemy(p.x, p.y, range + 30, used) || target;
          used.add(pick.uid);
          this.spawnProjectile({
            x: ox, y: oy, angle, speed: 360, radius: 15, damage: dmgBase,
            critChance, critMult, pierce: 0, knockback: kb, color: def.color,
            kind: 'void', homing: true, turnRate: 2.7, targetUid: pick.uid,
            effectRadius: 116 + tier * 12, life: range / 360 + 1.1, weaponId: def.id
          });
        }
      } else if (def.id === 'aurora_bow') {
        const pr = this.spawnProjectile({
          x: ox, y: oy, angle, speed: 1550, radius: 6, damage: dmgBase,
          critChance, critMult, pierce: 5 + tier * 2, knockback: kb,
          color: def.color, kind: 'aurora', life: range / 1550 + 0.2, weaponId: def.id,
          startX: p.x, startY: p.y, maxRange: range, slowTime: 1.3 + tier * 0.18
        });
        pr.travel = 0;
      } else if (def.id === 'leaf_blade') {
        const count = tier === 3 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const a = angle + (count === 2 ? (i === 0 ? -0.24 : 0.24) : 0);
          const pr = this.spawnProjectile({
            x: ox, y: oy, angle: a, speed: 720, radius: 12, damage: dmgBase,
            critChance, critMult, pierce: 0, knockback: kb, color: def.color,
            kind: 'boomerang', life: 1.45, weaponId: def.id
          });
          pr.vx = Math.cos(a) * 720;
          pr.vy = Math.sin(a) * 720;
          pr.outTime = Math.min(0.34, Math.max(0.22, range / 720 * 0.68));
        }
      } else if (def.id === 'lotus_arc') {
        this.spawnProjectile({
          x: ox, y: oy, angle, speed: 1250, radius: 7, damage: dmgBase,
          critChance, critMult, pierce: 0, knockback: kb, color: def.color,
          kind: 'lotus_arrow', life: range / 1250 + 0.16, weaponId: def.id,
          tether: true, linkRange: tier >= 3 ? 220 : 170, linkTime: 2.2,
          linkRate: tier >= 3 ? 0.30 : 0.20, linkCount: tier >= 3 ? 2 : 1
        });
      } else if (def.id === 'bamboo_repeater') {
        w.charge = (w.charge || 0) + 1;
        const volley = w.charge >= 3;
        if (volley) w.charge = 0;
        this.spawnProjectile({
          x: ox, y: oy, angle, speed: 1120, radius: 5, damage: dmgBase,
          critChance, critMult, pierce: 1, knockback: kb, color: def.color,
          kind: 'bamboo', life: range / 1120 + 0.14, weaponId: def.id
        });
        if (volley) {
          const extra = tier >= 3 ? 4 : 3;
          for (let i = 0; i < extra; i++) {
            const a = angle + (i - (extra - 1) / 2) * 0.14;
            const isCenter = i === Math.floor(extra / 2);
            this.spawnProjectile({
              x: ox, y: oy, angle: a, speed: 1180, radius: 5,
              damage: dmgBase * (tier >= 3 && isCenter ? 1.1 : 0.65),
              critChance, critMult, pierce: 1, knockback: kb * 0.8, color: def.color,
              kind: 'bamboo_volley', life: range / 1180 + 0.14, weaponId: def.id
            });
          }
          this.addFxRing(ox, oy, 6, 34, 0.2, '#d8ff9d');
        }
      } else if (def.id === 'mycelium_mine') {
        const mx = clamp(target.x + rand(-14, 14), ARENA.x + 24, ARENA.x + ARENA.w - 24);
        const my = clamp(target.y + rand(-14, 14), ARENA.y + 24, ARENA.y + ARENA.h - 24);
        if (this.mines.length >= 3) this.mines.shift();
        this.mines.push({
          x: mx, y: my, arm: 0.8, life: 4.2, r: 70, splash: tier >= 3 ? 110 : 90,
          damage: dmgBase, color: def.color, weaponId: def.id, knockback: kb, tier, seed: Math.random() * 10
        });
        this.addFxRing(mx, my, 6, 30, 0.28, def.color);
      } else if (def.id === 'amber_cocoon') {
        this.spawnProjectile({
          x: ox, y: oy, angle, speed: 1020, radius: 9, damage: dmgBase,
          critChance, critMult, pierce: 0, knockback: 0, color: def.color,
          kind: 'amber', life: range / 1020 + 0.2, weaponId: def.id,
          shellTime: tier >= 3 ? 1.5 : 1.0, shellBossTime: tier >= 3 ? 0.5 : 0.35,
          shellVuln: tier >= 3 ? 1.2 : 1.15,
          shellRadius: tier >= 3 ? 90 : 70
        });
      } else if (def.id === 'tumble_seed') {
        this.spawnProjectile({
          x: ox, y: oy, angle, speed: 720, radius: 11, damage: dmgBase,
          critChance, critMult, pierce: 99, knockback: kb, color: def.color,
          kind: 'tumble', life: range / 620 + 0.55, weaponId: def.id,
          baseDamage: dmgBase, splash: tier >= 3 ? 120 : 90, maxRange: range,
          maxStacks: tier >= 3 ? 8 : 5, stacks: 0, splashRate: tier >= 3 ? 0.8 : 0.6
        });
      } else if (def.id === 'echo_shell') {
        this.spawnProjectile({
          x: ox, y: oy, angle, speed: 1280, radius: 7, damage: dmgBase,
          critChance, critMult, pierce: 0, knockback: kb, color: def.color,
          kind: 'echo_shell', life: range / 1280 + 0.16, weaponId: def.id,
          echoRadius: tier >= 3 ? 110 : 80, echoRate: tier >= 3 ? 0.55 : 0.40
        });
      } else if (def.id === 'golden_dew') {
        const tx = clamp(target.x + rand(-14, 14), ARENA.x + 20, ARENA.x + ARENA.w - 20);
        const ty = clamp(target.y + rand(-14, 14), ARENA.y + 20, ARENA.y + ARENA.h - 20);
        this.spawnProjectile({
          x: p.x, y: p.y, sx: p.x, sy: p.y, tx, ty, t: 0,
          dur: Math.hypot(tx - p.x, ty - p.y) / 560 + 0.2, arcH: 86,
          radius: 10, damage: dmgBase, critChance, critMult, splash: 0, knockback: 0,
          color: def.color, kind: 'lob', effect: 'dew', weaponId: def.id,
          cloudRadius: tier >= 3 ? 160 : 130, cloudTime: tier >= 3 ? 4 : 3,
          cloudDps: dmgBase * 0.6, cloudHeal: tier >= 3 ? 2.5 : 1.5
        });
      } else if (def.id === 'bronze_gong') {
        const threshold = tier >= 3 ? 3 : 4;
        const mega = (run.resonance || 0) >= threshold;
        if (mega) run.resonance -= threshold;
        const radius = range * (mega ? (tier >= 3 ? 1.8 : 1.5) : 1);
        const mult = mega ? (tier >= 3 ? 2.6 : 2.2) : 1;
        this.fx.push({ type: 'aura', x: p.x, y: p.y, r: radius, life: 0.45, maxLife: 0.45, color: def.color });
        this.addFxRing(p.x, p.y, 14, radius, mega ? 0.5 : 0.36, mega ? '#fff0a5' : def.color);
        this.addBurst(p.x, p.y, mega ? 18 : 6, def.color, mega ? 190 : 110);
        this.shake = Math.max(this.shake, mega ? 8 : 2.2);
        B.audio.sfx('bell');
        if (mega) {
          this.addFloatText(p.x, p.y - 44, '铜钲 · 大音爆', '#ffe38b', 24);
        }
        for (const e of this.enemies.slice()) {
          if (e.dead || e.spawnT > 0) continue;
          const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
          if (d > radius + e.r) continue;
          this.hitEnemy(e, dmgBase * mult, {
            critChance, critMult, knockback: kb * (mega ? 1.8 : 1), dirx: dx / d, diry: dy / d, source: def.id
          });
          if (mega && !e.dead) e.stun = Math.max(e.stun || 0, e.boss ? 0.15 : 0.4);
          if (this.state !== 'wave') return;
        }
      } else if (def.type === 'melee') {
        this.doMelee(def, w, target, range, dmgBase, critChance, critMult, angle);
      }
    }

    doMelee(def, w, target, range, dmgBase, critChance, critMult, angle) {
      const run = this.run, p = run.player, tier = w.tier;
      const kb = def.knockback || 0;
      const swingId = ++this.swingSeq;
      const optsBase = { critChance, critMult, weaponId: def.id, swingId };
      if (def.id === 'thorn_axe') {
        const range2 = range + 8;
        const arc = 2.04 + tier * 0.07;
        this.fx.push({ type: 'slash', x: p.x, y: p.y, dir: angle, arc, radius: range2, life: 0.2, maxLife: 0.2, width: 20, color: '#c9f59c' });
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          if (!this.hasLineOfSight(p.x, p.y, e.x, e.y)) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d > range2 + e.r) continue;
          const a = Math.atan2(e.y - p.y, e.x - p.x);
          if (Math.abs(angleDiff(a, angle)) > arc / 2 + Math.atan2(e.r, Math.max(1, d))) continue;
          this.hitEnemy(e, dmgBase, { ...optsBase, knockback: kb, dirx: Math.cos(angle), diry: Math.sin(angle), source: def.id });
        }
        B.audio.sfx('slash');
      } else if (def.id === 'stone_hammer') {
        const range2 = range + 7;
        const stun = 0.7 + tier * 0.16;
        this.fx.push({ type: 'explosion', x: p.x + Math.cos(angle) * 40, y: p.y + Math.sin(angle) * 40, r: range2, life: 0.3, maxLife: 0.3, width: 8, color: '#d9e7e1', soft: true });
        this.shake = Math.max(this.shake, 5);
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          if (!this.hasLineOfSight(p.x, p.y, e.x, e.y)) continue;
          const dx = e.x - p.x, dy = e.y - p.y;
          if (Math.hypot(dx, dy) > range2 + e.r) continue;
          const len = Math.hypot(dx, dy) || 1;
          this.hitEnemy(e, dmgBase, {
            ...optsBase, knockback: kb * (1 + tier * 0.14), dirx: dx / len, diry: dy / len,
            stun: e.boss ? 0.12 : stun, source: def.id
          });
        }
        this.addBurst(p.x + Math.cos(angle) * 40, p.y + Math.sin(angle) * 40, 8, '#e4eee6', 170);
        B.audio.sfx('hammer');
      } else if (def.id === 'thorn_dagger') {
        const range2 = range + 4;
        const arc = 1.08 + tier * 0.04;
        this.fx.push({ type: 'slash', x: p.x, y: p.y, dir: angle, arc, radius: range2, life: 0.15, maxLife: 0.15, width: 10, color: '#ffb1c5' });
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          if (!this.hasLineOfSight(p.x, p.y, e.x, e.y)) continue;
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d > range2 + e.r) continue;
          const a = Math.atan2(e.y - p.y, e.x - p.x);
          if (Math.abs(angleDiff(a, angle)) > arc / 2 + Math.atan2(e.r, Math.max(1, d))) continue;
          this.hitEnemy(e, dmgBase, { ...optsBase, knockback: kb, dirx: Math.cos(angle), diry: Math.sin(angle), source: def.id });
          if (!e.dead) {
            e.bleedTime = Math.max(e.bleedTime, 2.2 + tier * 0.35);
            e.bleedDps = Math.max(e.bleedDps || 0, dmgBase * 0.34);
          }
        }
        B.audio.sfx('stab');
      } else if (def.id === 'long_spear') {
        const len = range + tier * 2;
        const halfW = 21 + tier * 4;
        this.fx.push({ type: 'thrust', x: p.x, y: p.y, dir: angle, length: len, width: halfW * 2, life: 0.18, maxLife: 0.18, color: '#d6ffd0' });
        const cx = Math.cos(angle), sy = Math.sin(angle);
        const hitAny = [];
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          if (!this.hasLineOfSight(p.x, p.y, e.x, e.y)) continue;
          const dx = e.x - p.x, dy = e.y - p.y;
          const along = dx * cx + dy * sy;
          const perp = Math.abs(-dx * sy + dy * cx);
          if (along < -e.r || along > len + e.r || perp > halfW + e.r * 0.8) continue;
          this.hitEnemy(e, dmgBase, { ...optsBase, knockback: kb, dirx: cx, diry: sy, source: def.id });
          hitAny.push(e);
        }
        B.audio.sfx('spear');
      } else if (def.id === 'gale_whip') {
        const range2 = range + 10;
        const arc = 1.62 + tier * 0.06;
        this.fx.push({ type: 'slash', x: p.x, y: p.y, dir: angle, arc, radius: range2, life: 0.22, maxLife: 0.22, width: 15, color: '#c9f28c' });
        const targets = [];
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          if (!this.hasLineOfSight(p.x, p.y, e.x, e.y)) continue;
          const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
          if (d > range2 + e.r) continue;
          const a = Math.atan2(dy, dx);
          if (Math.abs(angleDiff(a, angle)) > arc / 2 + Math.atan2(e.r, Math.max(1, d))) continue;
          targets.push({ e, d });
        }
        targets.sort((a, b) => a.d - b.d);
        for (const { e } of targets.slice(0, 5)) {
          this.hitEnemy(e, dmgBase, { ...optsBase, knockback: kb, dirx: Math.cos(angle), diry: Math.sin(angle), source: def.id });
          if (!e.dead) {
            e.bleedTime = Math.max(e.bleedTime || 0, 2.3 + tier * 0.28);
            e.bleedDps = Math.max(e.bleedDps || 0, dmgBase * 0.28);
          }
        }
        this.addBurst(p.x + Math.cos(angle) * 70, p.y + Math.sin(angle) * 70, 5, '#c9f28c', 110);
        B.audio.sfx('slash');
      } else if (def.id === 'mirror_shield') {
        const range2 = range + 10;
        const arc = 1.95 + tier * 0.05;
        const stun = 0.28 + tier * 0.06;
        this.fx.push({ type: 'slash', x: p.x, y: p.y, dir: angle, arc, radius: range2, life: 0.2, maxLife: 0.2, width: 18, color: '#c7f6f1' });
        this.addFxRing(p.x + Math.cos(angle) * 28, p.y + Math.sin(angle) * 28, 12, range2 * 0.7, 0.25, '#c7f6f1');
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          if (!this.hasLineOfSight(p.x, p.y, e.x, e.y)) continue;
          const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
          if (d > range2 + e.r) continue;
          const a = Math.atan2(dy, dx);
          if (Math.abs(angleDiff(a, angle)) > arc / 2 + Math.atan2(e.r, Math.max(1, d))) continue;
          this.hitEnemy(e, dmgBase, { ...optsBase, knockback: kb, stun: e.boss ? 0.12 : stun, dirx: dx / (d || 1), diry: dy / (d || 1), source: def.id });
        }
        this.shake = Math.max(this.shake, 2.2);
        B.audio.sfx('hammer');
      }
      this.afterMeleeSwing(swingId, def, angle, dmgBase, critChance, critMult);
    }

    updateOrbitWeapons(dt) {
      const run = this.run, p = run.player;
      for (const w of run.inventory) {
        const def = WEAPON_BY_ID[w.id];
        if (!def || def.type !== 'orbit') continue;
        w.cd -= dt;
        w.flash = Math.max(0, w.flash - dt * 5.5);
        if (!w.orbitHitTimes) w.orbitHitTimes = new Map();
        if (w.orbitHitTimes.size > 600) w.orbitHitTimes.clear();
        const nums = B.weaponNumbers(def, w.tier);
        const speedFactor = this.weaponSpeedFactor(run);
        const hitInterval = Math.max(0.12, nums.cd / speedFactor);
        const spin = (9.2 + w.tier * 0.45) * Math.min(1.85, 0.82 + speedFactor * 0.18);
        w.orbitAngle = (w.orbitAngle || 0) + spin * dt;
        const orbitR = nums.range * (1 + (run.stats.range || 0) / 100);
        w.orbitRadius = orbitR;
        const count = nums.count;
        const dmgBase = nums.dmg * (1 + (run.stats.damage || 0) / 100) * this.weaponBaseMult(run, def);
        const critChance = Math.min(0.95, ((run.stats.crit || 0) + (def.crit || 0)) / 100 + (B.weaponSchoolCounts(run.inventory).blade >= 2 ? 0.05 : 0));
        const critMult = 1.5 + (run.stats.critDmg || 0) / 100;
        for (let i = 0; i < count; i++) {
          const a = w.orbitAngle + i * TAU / count;
          const bx = p.x + Math.cos(a) * orbitR;
          const by = p.y + Math.sin(a) * orbitR;
          w['orbitX' + i] = bx;
          w['orbitY' + i] = by;
          for (const e of this.enemies) {
            if (e.dead || e.spawnT > 0) continue;
            const dx = e.x - bx, dy = e.y - by;
            const rr = 15 + e.r * 0.86;
            if (dx * dx + dy * dy > rr * rr) continue;
            const hitKey = i + ':' + e.uid;
            const last = w.orbitHitTimes.get(hitKey);
            const now = this.worldTime;
            if (last != null && now - last < hitInterval) continue;
            w.orbitHitTimes.set(hitKey, now);
            const d = Math.hypot(dx, dy) || 1;
            this.hitEnemy(e, dmgBase, {
              critChance, critMult, knockback: def.knockback || 0,
              dirx: dx / d, diry: dy / d, source: def.id
            });
            w.flash = 1;
            B.audio.sfx('orbit');
            if (this.particles.length < 390) {
              this.particles.push({
                x: bx, y: by, vx: rand(-50, 50), vy: rand(-50, 50),
                life: 0.22, maxLife: 0.22, size: rand(1.4, 2.6), color: def.color, drag: 1.5
              });
            }
            if (this.state !== 'wave') return;
          }
        }
      }
    }

    updateZones(dt) {
      if (!this.zones.length) return;
      for (let zi = this.zones.length - 1; zi >= 0; zi--) {
        const z = this.zones[zi];
        z.life -= dt;
        z.tick -= dt;
        if (z.type === 'dew' || z.type === 'lotus' || z.type === 'mire') {
          const player = this.run.player;
          if (z.heal && Math.hypot(player.x - z.x, player.y - z.y) <= z.r) this.healPlayer(z.heal * dt, true);
          for (const e of this.enemies) {
            if (e.dead || e.spawnT > 0) continue;
            if (Math.hypot(e.x - z.x, e.y - z.y) > z.r * 0.86 + e.r * 0.3) continue;
            e.slowTime = Math.max(e.slowTime || 0, 0.32);
            e.slowFactor = Math.min(e.slowFactor || 1, z.type === 'lotus' ? 0.80 : (z.type === 'mire' ? 0.70 : 0.85));
          }
          if ((z.type === 'dew' || (z.type === 'mire' && z.dps > 0)) && z.tick <= 0) {
            z.tick += 0.5;
            for (const e of this.enemies.slice()) {
              if (e.dead || e.spawnT > 0) continue;
              if (Math.hypot(e.x - z.x, e.y - z.y) > z.r * 0.86 + e.r * 0.3) continue;
              this.hitEnemy(e, z.dps * 0.5, { noCrit: true, noLifesteal: true, mechanicDerived: true, source: z.type === 'dew' ? 'golden_dew' : 'mycelium_mine', silent: true });
              if (this.state !== 'wave') return;
            }
          }
        }
        if (z.type === 'toxin' && z.tick <= 0) {
          z.tick += 0.42;
          for (const e of this.enemies) {
            if (e.dead || e.spawnT > 0) continue;
            const dx = e.x - z.x, dy = e.y - z.y;
            if (dx * dx + dy * dy > (z.r + e.r * 0.55) * (z.r + e.r * 0.55)) continue;
            if (!e.boss) {
              e.slowTime = Math.max(e.slowTime || 0, 0.85);
              e.slowFactor = Math.min(e.slowFactor || 1, 0.82);
            }
            this.hitEnemy(e, z.dps * 0.42, { noCrit: true, source: 'toxin', silent: false });
            if (this.state !== 'wave') return;
          }
          if (this.particles.length < 360) {
            for (let k = 0; k < 2; k++) {
              const a = Math.random() * TAU, rr = Math.random() * z.r * 0.85;
              this.particles.push({
                x: z.x + Math.cos(a) * rr, y: z.y + Math.sin(a) * rr * 0.65,
                vx: rand(-10, 10), vy: rand(-34, -14), life: rand(0.35, 0.65), maxLife: 0.65,
                size: rand(1.6, 3.4), color: '#bdf07a', drag: 0.8
              });
            }
          }
        }
        if (z.life <= 0) this.zones.splice(zi, 1);
      }
    }

    /* ---------------- v4 新武器 / 角色特性的额外状态 ---------------- */
    updateWaveExtras(dt) {
      this.updateSummons(dt);
      if (this.run && this.run.ally && !this.run.ally.downed) this.withActor(2, () => this.updateSummons(dt));
      this.updateMines(dt);
      // 莲丝：目标死亡、离开或时间耗尽就断开。
      for (let i = this.tethers.length - 1; i >= 0; i--) {
        const t = this.tethers[i];
        t.time -= dt;
        const a = this.enemies.find(e => e.uid === t.a && !e.dead);
        const b = this.enemies.find(e => e.uid === t.b && !e.dead);
        if (a && b && t.rate >= 0.3) {
          for (const e of [a, b]) { e.slowTime = Math.max(e.slowTime || 0, 0.32); e.slowFactor = Math.min(e.slowFactor || 1, 0.85); }
        }
        if (t.time <= 0 || !a || !b) this.tethers.splice(i, 1);
      }
      // 回声贝：在世界时间 1.2 秒后结算；暂停 / 商店不推进世界时间，所以不会丢伤害。
      for (let i = this.echoQueue.length - 1; i >= 0; i--) {
        const q = this.echoQueue[i];
        if (this.worldTime < q.at) continue;
        this.echoQueue.splice(i, 1);
        const target = this.enemies.find(e => e.uid === q.uid && !e.dead);
        const x = target ? target.x : q.x, y = target ? target.y : q.y;
        for (const e of this.enemies.slice()) {
          if (e.dead || e.spawnT > 0) continue;
          if (Math.hypot(e.x - x, e.y - y) > q.r + e.r * 0.4) continue;
          this.hitEnemy(e, q.damage * (e.boss ? 0.7 : 1), {
            mechanicDerived: true, noCrit: true, noLifesteal: true, source: 'echo_shell'
          });
          if (this.state !== 'wave') return;
        }
        this.addFxRing(x, y, 10, q.r, 0.36, q.color || '#8fe4de');
        this.addBurst(x, y, 6, q.color || '#8fe4de', 90);
      }
    }

    updateSummons(dt) {
      const run = this.run;
      if (!run) return;
      if (!run.summons) run.summons = [];
      for (let i = run.summons.length - 1; i >= 0; i--) {
        if (run.summons[i].life <= 0) run.summons.splice(i, 1);
      }
      const trait = run.character.trait;
      if (!trait || trait.id !== 'summon') { run.summons.length = 0; return; }
      const p = run.player;
      run.summonCd = Math.max(0, (run.summonCd || 0) - dt);
      if (run.summonCd <= 0 && run.summons.length < 2) {
        const side = run.summons.length ? 1 : -1;
        const x = clamp(p.x + side * (104 + run.summons.length * 18), ARENA.x + 24, ARENA.x + ARENA.w - 24);
        const y = clamp(p.y + 46, ARENA.y + 24, ARENA.y + ARENA.h - 24);
        run.summons.push({ x, y, life: 10, maxLife: 10, cd: 0.55, phase: Math.random() * TAU });
        run.summonCd = 14;
        this.addFxRing(x, y, 8, 44, 0.34, '#c8f58a');
        B.audio.sfx('levelup');
      }
      for (const s of run.summons) {
        s.life -= dt; s.cd -= dt; s.phase += dt;
        const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1;
        if (d > 150) { s.x += dx / d * 90 * dt; s.y += dy / d * 90 * dt; }
        if (s.cd > 0) continue;
        const target = this.nearestEnemy(s.x, s.y, 420, null, false);
        if (!target) continue;
        s.cd = 1.4;
        const angle = Math.atan2(target.y - s.y, target.x - s.x);
        s.angle = angle;
        this.spawnProjectile({
          x: s.x, y: s.y, angle, speed: 1100, radius: 5,
          damage: Math.max(4, (run.lastAttackBase || 8) * 0.8 * (s.strong ? 1.2 : 1)),
          critChance: 0, critMult: 1.5, pierce: 1, knockback: 8,
          color: '#c8f58a', kind: 'bamboo', life: 420 / 1100 + 0.16,
          weaponId: 'trait_bamboo', mechanicDerived: true
        });
      }
    }

    updateMines(dt) {
      for (let i = this.mines.length - 1; i >= 0; i--) {
        const m = this.mines[i];
        m.arm -= dt; m.life -= dt;
        if (m.arm <= 0) {
          let triggered = null;
          for (const e of this.enemies) {
            if (e.dead || e.spawnT > 0) continue;
            if (Math.hypot(e.x - m.x, e.y - m.y) <= m.r + e.r * 0.35) { triggered = e; break; }
          }
          if (triggered) {
            this.explodeArea(m.x, m.y, m.splash, m.damage, {
              color: m.color, weaponId: m.weaponId, knockback: m.knockback, mechanicDerived: true
            });
            this.zones.push({
              type: 'mire', x: m.x, y: m.y, r: m.tier >= 3 ? 90 : 70,
              life: m.tier >= 3 ? 3 : 2, maxLife: m.tier >= 3 ? 3 : 2,
              tick: 0.15, dps: m.tier >= 3 ? m.damage * 0.35 : 0,
              heal: 0, slowFactor: 0.7, color: '#c3a4ea', seed: Math.random() * 10
            });
            this.addFxRing(m.x, m.y, 12, m.splash, 0.42, m.color);
            this.addBurst(m.x, m.y, 8, m.color, 160);
            this.shake = Math.max(this.shake, 3.5);
            B.audio.sfx('explode');
            this.mines.splice(i, 1);
            if (this.state !== 'wave') return;
            continue;
          }
        }
        if (m.life <= 0) this.mines.splice(i, 1);
      }
    }

    projectileOwned(pr, fn) {
      if (pr && pr.owner === 2 && this._actorOwner !== 2) return this.withActor(2, fn);
      return fn();
    }

    explodeAreaOwned(pr, ...args) {
      if (pr && pr.owner === 2 && this._actorOwner !== 2) return this.withActor(2, () => this.explodeArea(...args));
      return this.explodeArea(...args);
    }

    spawnProjectile(o) {
      const p = Object.assign({
        x: 0, y: 0, vx: 0, vy: 0, angle: 0, speed: 600, radius: 6, damage: 1,
        critChance: 0.05, critMult: 1.5, pierce: 0, knockback: 0, bounce: 0,
        bounces: 0, color: '#fff', kind: 'star', life: 1, hitSet: new Set(),
        speedCur: 0, dead: false, weaponId: '', fresh: 0.04, owner: this._actorOwner === 2 ? 2 : 1
      }, o);
      if (!p.speedCur) p.speedCur = p.speed || 600;
      if (!p.vx && !p.vy && p.kind !== 'lob') {
        p.vx = Math.cos(p.angle) * p.speedCur;
        p.vy = Math.sin(p.angle) * p.speedCur;
      }
      if (p.kind === 'boomerang') { p.hitTimes = new Map(); p.age = 0; p.outTime = 0.3; p.speedCur = p.speed || 720; p.speed = p.speedCur; }
      this.projectiles.push(p);
      return p;
    }

    updateProjectiles(dt) {
      const run = this.run, p = run.player;
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        if (pr.dead) { this.projectiles.splice(i, 1); continue; }
        if (pr.kind === 'lob') {
          pr.t += dt;
          const k = clamp(pr.t / pr.dur, 0, 1);
          pr.x = lerp(pr.sx, pr.tx, k);
          pr.y = lerp(pr.sy, pr.ty, k);
          pr.z = Math.sin(Math.PI * k) * pr.arcH;
          if (pr.t >= pr.dur) {
            this.projectileOwned(pr, () => this.resolveLob(pr));
            pr.dead = true;
          }
        } else {
          pr.life -= dt;
          if (pr.fresh > 0) pr.fresh -= dt;
          if (pr.travel != null) pr.travel += Math.hypot(pr.vx, pr.vy) * dt;
          // 记录本帧起点，用扫掠判定避免高速弹丸在低帧率下“跳过”小目标。
          pr.prevX = pr.x; pr.prevY = pr.y;
          if (pr.kind === 'boomerang') {
            pr.age += dt;
            const dx = p.x - pr.x, dy = p.y - pr.y, d = Math.hypot(dx, dy) || 1;
            if (pr.age < pr.outTime) {
              pr.x += pr.vx * dt; pr.y += pr.vy * dt;
            } else {
              const sp = pr.speedCur || 720;
              pr.vx += (dx / d * sp - pr.vx) * Math.min(1, dt * 9);
              pr.vy += (dy / d * sp - pr.vy) * Math.min(1, dt * 9);
              pr.x += pr.vx * dt; pr.y += pr.vy * dt;
              if (pr.age > pr.outTime + 0.15 && d < 28) pr.dead = true;
            }
          } else if (pr.homing) {
            let target = null;
            if (pr.targetUid) target = this.enemies.find(e => e.uid === pr.targetUid && !e.dead && e.spawnT <= 0);
            if (!target) target = this.nearestEnemy(pr.x, pr.y, 460, pr.hitSet);
            if (target) {
              pr.targetUid = target.uid;
              const targetAngle = Math.atan2(target.y - pr.y, target.x - pr.x);
              const cur = Math.atan2(pr.vy, pr.vx);
              const na = cur + clamp(angleDiff(targetAngle, cur), -1, 1) * Math.min(1, dt * (pr.turnRate || 4));
              const sp = Math.hypot(pr.vx, pr.vy) || pr.speed || 570;
              pr.vx = Math.cos(na) * sp; pr.vy = Math.sin(na) * sp;
              pr.angle = na;
            }
            pr.x += pr.vx * dt; pr.y += pr.vy * dt;
          } else {
            pr.x += pr.vx * dt; pr.y += pr.vy * dt;
          }
          if (pr.kind === 'boomerang' || (pr.kind === 'spore' && Math.random() < dt * 24)) {
            if (pr.kind === 'spore' && this.particles.length < 380) {
              this.particles.push({ x: pr.x, y: pr.y, vx: rand(-10, 10), vy: rand(-10, 10), life: 0.22, maxLife: 0.22, size: rand(1.4, 3), color: pr.color, drag: 2 });
            }
          }
          if (pr.x < ARENA.x - 60 || pr.x > ARENA.x + ARENA.w + 60 || pr.y < ARENA.y - 60 || pr.y > ARENA.y + ARENA.h + 60) {
            if (pr.kind === 'tumble') {
              this.explodeAreaOwned(pr, pr.x, pr.y, pr.splash || 90, pr.damage * (pr.splashRate || 0.6), {
                color: pr.color, weaponId: pr.weaponId, mechanicDerived: true, noCrit: true, noLifesteal: true
              });
            }
            pr.dead = true;
          }
          const hitCover = !pr.dead && pr.fresh <= 0 ? this.projectileHitsCover(pr) : null;
          if (hitCover) {
            this.addBurst(pr.x, pr.y, 3, pr.color || '#e8fff5', 90);
            this.fx.push({ type: 'ring', x: pr.x, y: pr.y, r0: 4, r1: 22, life: 0.18, maxLife: 0.18, color: pr.color || '#e8fff5' });
            this.damageObstacle(hitCover, Math.max(0.6, pr.damage * 0.28), '你');
            if (pr.kind === 'tumble') {
              this.explodeAreaOwned(pr, pr.x, pr.y, pr.splash || 90, pr.damage * (pr.splashRate || 0.6), {
                color: pr.color, weaponId: pr.weaponId, mechanicDerived: true, noCrit: true, noLifesteal: true
              });
            }
            pr.dead = true;
          }
          if (!pr.dead) this.checkProjectileHits(pr);
          if (!pr.dead && pr.kind === 'tumble' && pr.travel >= (pr.maxRange || 520)) {
            this.explodeAreaOwned(pr, pr.x, pr.y, pr.splash || 90, pr.damage * (pr.splashRate || 0.6), {
              color: pr.color, weaponId: pr.weaponId, mechanicDerived: true, noCrit: true, noLifesteal: true
            });
            this.addFxRing(pr.x, pr.y, 8, pr.splash || 90, 0.34, '#d8f08b');
            pr.dead = true;
          }
          if (pr.life <= 0 && !pr.dead) {
            if (pr.kind === 'fireball') {
              this.explodeAreaOwned(pr, pr.x, pr.y, pr.splash, pr.damage, {
                critChance: pr.critChance, critMult: pr.critMult, knockback: 20,
                color: '#ffe276', weaponId: pr.weaponId
              });
            } else if (pr.kind === 'void') {
              this.projectileOwned(pr, () => this.resolveVoid(pr));
            }
            pr.dead = true;
          }
        }
        if (pr.dead) this.projectiles.splice(i, 1);
      }
    }

    checkProjectileHits(pr) {
      if (pr.dead) return;
      const enemies = this.enemies;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.dead || e.spawnT > 0) continue;
        if (pr.kind === 'boomerang') {
          const last = pr.hitTimes.get(e.uid);
          if (last != null && pr.age - last < 0.3) continue;
        } else if (pr.hitSet.has(e.uid)) continue;
        const dx = e.x - pr.x, dy = e.y - pr.y;
        const rr = pr.radius + e.r;
        const px = pr.prevX == null ? pr.x : pr.prevX;
        const py = pr.prevY == null ? pr.y : pr.prevY;
        if (this.segmentCircleDistance(px, py, pr.x, pr.y, e.x, e.y) > rr) continue;
        this.onProjectileHit(pr, e, dx, dy);
        if (pr.dead) return;
      }
    }

    onProjectileHit(pr, e, dx, dy) {
      if (pr.owner === 2 && this._actorOwner !== 2) return this.withActor(2, () => this.onProjectileHit(pr, e, dx, dy));
      const len = Math.hypot(dx, dy) || 1;
      const nx = dx / len, ny = dy / len;
      let hitDamage = pr.damage;
      if (pr.kind === 'aurora') {
        const t = clamp((pr.travel || 0) / Math.max(1, pr.maxRange || 600), 0, 1);
        hitDamage *= 1 + t * 0.6;
        this.fx.push({ type: 'ring', x: e.x, y: e.y, r0: 4, r1: 30, life: 0.2, maxLife: 0.2, color: '#8ff4ec' });
      }
      const hitOpts = {
        critChance: pr.critChance, critMult: pr.critMult, knockback: pr.knockback || 0,
        dirx: nx, diry: ny, source: pr.kind, weaponId: pr.weaponId
      };
      if (pr.mechanicDerived) { hitOpts.mechanicDerived = true; hitOpts.noCrit = true; hitOpts.noLifesteal = true; }
      this.hitEnemy(e, hitDamage, hitOpts);
      if (pr.kind === 'lotus_arrow' && !e.dead) {
        const linked = [];
        for (const other of this.enemies) {
          if (other.dead || other.spawnT > 0 || other.uid === e.uid) continue;
          const d = Math.hypot(other.x - e.x, other.y - e.y);
          if (d <= (pr.linkRange || 170) + other.r * 0.4) linked.push({ other, d });
        }
        linked.sort((a, b) => a.d - b.d);
        for (const { other } of linked.slice(0, pr.linkCount || 1)) {
          this.tethers.push({ a: e.uid, b: other.uid, time: pr.linkTime || 2.2, rate: pr.linkRate || 0.2, color: pr.color || '#8ee8ca' });
          this.addFxRing(other.x, other.y, 6, 26, 0.26, '#d8fff3');
        }
        while (this.tethers.length > 2) this.tethers.shift();
        if (linked.length) this.addFxRing(e.x, e.y, 6, 28, 0.28, '#c8f6e2');
      }
      if (pr.kind === 'amber' && !e.dead) {
        e.shellTime = Math.max(e.shellTime || 0, e.boss ? (pr.shellBossTime || 0.35) : (pr.shellTime || 1.0));
        e.shellVuln = pr.shellVuln || 1.15;
        e.shellRadius = pr.shellRadius || 70;
        e.shellBase = pr.shellBase || pr.damage || hitDamage;
        this.addFxRing(e.x, e.y, 10, 34, 0.28, '#ffd27c');
        this.addFloatText(e.x, e.y - e.r - 20, '琥珀封茧', '#ffe49a', 16);
      }
      if (pr.kind === 'echo_shell' && !pr.echoQueued) {
        pr.echoQueued = true;
        this.echoQueue.push({
          uid: e.uid, x: e.x, y: e.y, r: pr.echoRadius || 80,
          damage: pr.damage * (pr.echoRate || 0.40), at: this.worldTime + 1.2,
          color: pr.color || '#8fe4de'
        });
        this.addFxRing(e.x, e.y, 6, 26, 0.24, '#b9fff5');
      }
      if (pr.kind === 'tumble') {
        pr.stacks = Math.min(pr.maxStacks || 5, (pr.stacks || 0) + 1);
        pr.damage = pr.baseDamage * (1 + pr.stacks * 0.12);
        pr.radius = 11 + pr.stacks * 0.8;
        pr.speedCur *= 0.96; pr.vx *= 0.96; pr.vy *= 0.96;
        pr.hitSet.add(e.uid);
        if (pr.stacks % 2 === 0) this.addFloatText(e.x, e.y - e.r - 10, `风滚 ×${pr.stacks}`, '#e4f79c', 16);
        return;
      }
      if (pr.cloudBurst && !pr.cloudBurstDone && (e.elite || e.boss)) {
        pr.cloudBurstDone = true;
        this.explodeArea(e.x, e.y, 90, (pr.cloudBase || pr.damage) * 0.8, { color: '#b8efff', weaponId: 'cloudpiercer', mechanicDerived: true, knockback: 50 });
      }
      if ((pr.kind === 'frost' || pr.kind === 'aurora') && !e.dead) {
        e.slowTime = Math.max(e.slowTime, e.boss ? 0.5 : (pr.slowTime || 1.1));
        e.slowFactor = e.boss ? 0.82 : 0.58;
      }
      if (pr.kind === 'thunder') {
        this.chainLightning(e, pr.damage * 0.55, pr.chain || 2, pr.critChance, pr.critMult);
        pr.dead = true;
        return;
      }
      if (pr.kind === 'fireball') {
        this.explodeAreaOwned(pr, pr.x, pr.y, pr.splash || 52, pr.damage, {
          critChance: pr.critChance, critMult: pr.critMult, excludeUid: e.uid,
          knockback: 20, color: '#ffe276', weaponId: pr.weaponId
        });
        pr.dead = true;
        return;
      }
      if (pr.kind === 'void') {
        pr.excludeUid = e.uid;
        this.projectileOwned(pr, () => this.resolveVoid(pr));
        pr.dead = true;
        return;
      }
      if (pr.kind === 'boomerang') {
        pr.hitTimes.set(e.uid, pr.age);
        return;
      }
      pr.hitSet.add(e.uid);
      if (pr.kind === 'acorn') {
        if (pr.bounces > 0) {
          pr.bounces--;
          const next = this.nearestEnemy(e.x, e.y, 260, pr.hitSet);
          if (next) {
            const a = Math.atan2(next.y - e.y, next.x - e.x);
            const sp = pr.speed || Math.hypot(pr.vx, pr.vy) || 840;
            pr.vx = Math.cos(a) * sp; pr.vy = Math.sin(a) * sp; pr.angle = a;
            pr.life = Math.max(pr.life, 0.24);
            this.addFxRing(e.x, e.y, 8, 24, 0.2, '#ffe4a3');
            return;
          }
        }
        pr.dead = true;
        return;
      }
      if (pr.pierce > 0) { pr.pierce--; return; }
      pr.dead = true;
    }

    projectileHitsCover(pr) {
      for (const o of this.obstacles) {
        if (o.dead) continue;
        const rr = o.r * 0.86 + (pr.radius || 6);
        const px = pr.prevX == null ? pr.x : pr.prevX;
        const py = pr.prevY == null ? pr.y : pr.prevY;
        if (this.segmentCircleDistance(px, py, pr.x, pr.y, o.x, o.y) < rr) return o;
      }
      return null;
    }

    resolveLob(pr) {
      const x = pr.tx, y = pr.ty;
      if (pr.effect === 'lightning') {
        this.explodeArea(x, y, pr.splash, pr.damage, {
          critChance: pr.critChance, critMult: pr.critMult, knockback: pr.knockback,
          color: pr.color || '#ffe278', weaponId: pr.weaponId
        });
        const arcs = [];
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          const dd = Math.hypot(e.x - x, e.y - y);
          if (dd > 180 + e.r) continue;
          arcs.push({ e, dd });
        }
        arcs.sort((a, b) => a.dd - b.dd);
        for (const { e } of arcs.slice(0, 2)) {
          this.fx.push({ type: 'lightning', x1: x, y1: y, x2: e.x, y2: e.y, life: 0.17, maxLife: 0.17, color: '#ffe278', seed: Math.random() * 100 });
          this.hitEnemy(e, pr.damage * 0.35, { critChance: pr.critChance, critMult: pr.critMult, noLifesteal: true, source: pr.weaponId });
        }
        this.fx.push({ type: 'explosion', x, y, r: pr.splash, life: 0.32, maxLife: 0.32, width: 9, color: '#ffe278', soft: true });
        this.addFxRing(x, y, 16, pr.splash + 15, 0.42, '#ffe991');
        this.addBurst(x, y, 12, '#ffe991', 190);
        this.shake = Math.max(this.shake, 4);
        B.audio.sfx('explode');
      } else if (pr.effect === 'toxin') {
        this.explodeArea(x, y, pr.splash, pr.damage, {
          critChance: pr.critChance, critMult: pr.critMult, knockback: pr.knockback,
          color: '#a6e66e', weaponId: pr.weaponId
        });
        this.zones.push({
          type: 'toxin', x, y, r: pr.cloudRadius, life: pr.cloudTime, maxLife: pr.cloudTime,
          dps: pr.cloudDps, tick: 0.2, color: '#a6e66e', seed: Math.random() * 10
        });
        this.addFxRing(x, y, 22, pr.cloudRadius, 0.5, '#b8f17a');
        this.addBurst(x, y, 8, '#b8f17a', 140);
      } else if (pr.effect === 'snare') {
        this.explodeArea(x, y, pr.splash, pr.damage, {
          critChance: pr.critChance, critMult: pr.critMult, knockback: pr.knockback,
          color: '#a9ed85', weaponId: pr.weaponId
        });
        const rootR = pr.splash + 12;
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          if (Math.hypot(e.x - x, e.y - y) > rootR + e.r * 0.45) continue;
          if (e.boss) {
            e.slowTime = Math.max(e.slowTime || 0, 1.7);
            e.slowFactor = Math.min(e.slowFactor || 1, 0.62);
          } else {
            e.stun = Math.max(e.stun || 0, pr.rootTime || 1.4);
          }
        }
        this.fx.push({ type: 'snare', x, y, r: rootR, life: 0.72, maxLife: 0.72, color: '#a9ed85', seed: Math.random() * 10 });
        this.addFxRing(x, y, 14, rootR, 0.42, '#baf07c');
        this.addBurst(x, y, 10, '#baf07c', 150);
      } else if (pr.effect === 'dew') {
        this.zones.push({
          type: 'dew', x, y, r: pr.cloudRadius || 130, life: pr.cloudTime || 3,
          maxLife: pr.cloudTime || 3, dps: pr.cloudDps || 6, tick: 0.15,
          heal: pr.cloudHeal || 1.5, slowFactor: 0.85, color: '#ffe293',
          seed: Math.random() * 10
        });
        this.addFxRing(x, y, 16, pr.cloudRadius || 130, 0.5, '#ffe9a8');
        this.addBurst(x, y, 8, '#ffe9a8', 130);
        B.audio.sfx('heal');
      } else {
        this.explodeArea(x, y, pr.splash, pr.damage, {
          critChance: pr.critChance, critMult: pr.critMult, knockback: pr.knockback,
          color: '#ffb05c', weaponId: pr.weaponId
        });
      }
    }

    resolveVoid(pr) {
      const x = pr.x, y = pr.y, radius = pr.effectRadius || 124;
      this.fx.push({ type: 'vortex', x, y, r: radius, life: 0.48, maxLife: 0.48, color: pr.color || '#b599ff' });
      this.addFxRing(x, y, radius, 16, 0.44, '#c7b1ff');
      this.addBurst(x, y, 12, '#b599ff', 200);
      this.shake = Math.max(this.shake, 5);
      B.audio.sfx('explode');
      const victims = [];
      for (const e of this.enemies) {
        if (e.dead || e.spawnT > 0) continue;
        const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
        if (d > radius + e.r * 0.55) continue;
        const pull = e.boss ? 0.12 : Math.min(0.62, 0.36 + 0.2 * (1 - d / radius));
        e.x -= dx * pull; e.y -= dy * pull;
        if (!e.boss) {
          const fp = this.freePoint(e.x, e.y, e.r * 0.7 + 4);
          e.x = fp.x; e.y = fp.y;
        }
        victims.push(e);
      }
      for (const e of victims) {
        if (e.dead) continue;
        if (pr.excludeUid && e.uid === pr.excludeUid) continue;
        this.hitEnemy(e, pr.damage * 0.9, {
          critChance: pr.critChance, critMult: pr.critMult, knockback: 0, source: 'void'
        });
        if (this.state !== 'wave') return;
      }
    }

    chainLightning(from, baseDmg, jumps, critChance, critMult) {
      let current = from;
      const visited = new Set([from.uid]);
      for (let j = 0; j < jumps; j++) {
        let next = null, bestD2 = 235 * 235;
        for (const e of this.enemies) {
          if (e.dead || e.spawnT > 0 || visited.has(e.uid)) continue;
          const dx = e.x - current.x, dy = e.y - current.y, d2 = dx * dx + dy * dy;
          if (d2 < bestD2) { bestD2 = d2; next = e; }
        }
        if (!next) break;
        visited.add(next.uid);
        this.fx.push({ type: 'lightning', x1: current.x, y1: current.y, x2: next.x, y2: next.y, life: 0.17, maxLife: 0.17, color: '#ffe36b', seed: Math.random() * 100 });
        this.hitEnemy(next, baseDmg, { critChance, critMult, source: 'chain', silent: false });
        current = next;
      }
    }

    explodeArea(x, y, radius, baseDmg, opts) {
      opts = opts || {};
      this.fx.push({ type: 'explosion', x, y, r: radius, life: 0.36, maxLife: 0.36, width: 12, color: opts.color || '#ffb05c' });
      this.addBurst(x, y, 10, opts.color || '#ffb05c', 230);
      this.shake = Math.max(this.shake, 3.6);
      B.audio.sfx('explode');
      for (const e of this.enemies) {
        if (e.dead || e.spawnT > 0 || (opts.excludeUid && e.uid === opts.excludeUid)) continue;
        const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
        if (d > radius + e.r * 0.65) continue;
        const hitOpts = {
          critChance: opts.critChance, critMult: opts.critMult, source: opts.weaponId || 'explosion',
          knockback: (opts.knockback || 40) * 0.8, dirx: dx / d, diry: dy / d
        };
        if (opts.mechanicDerived) { hitOpts.mechanicDerived = true; hitOpts.noCrit = true; hitOpts.noLifesteal = true; }
        this.hitEnemy(e, baseDmg, hitOpts);
      }
    }

    /* ---------------- v2.7 灵光机制与打击反馈 ---------------- */
    isDirectWeaponHit(opts) {
      if (!opts || opts.mechanicDerived || !opts.weaponId) return null;
      return WEAPON_BY_ID[opts.weaponId] || null;
    }

    addHitStop(seconds, boss) {
      if (!seconds || seconds <= 0 || this.hitStopCd > 0) return;
      this.hitStop = Math.max(this.hitStop, seconds * (boss ? 0.5 : 1));
      this.hitStopCd = 0.12;
    }

    emitWeaponHitFeedback(e, actual, crit, opts, shieldBlocked) {
      const def = opts.weaponId ? WEAPON_BY_ID[opts.weaponId] : null;
      if (!def) return;
      const id = def.id;
      let snd = 'impact_light', shake = 0.5, stop = 0, ring = 12, burst = 3, heavy = false;
      if (def.type === 'melee') {
        if (id === 'stone_hammer' || id === 'mirror_shield') {
          snd = 'impact_heavy'; heavy = true; shake = id === 'stone_hammer' ? 3.0 : 2.2; stop = id === 'stone_hammer' ? 0.04 : 0.03; ring = 32; burst = 7;
        } else if (id === 'long_spear' || id === 'thorn_dagger') {
          snd = 'impact_thrust'; shake = 0.7; ring = 16; burst = 4;
        } else if (id === 'gale_whip') {
          snd = 'impact_light'; shake = 1.25; stop = 0.012; ring = 30; burst = 5; heavy = true;
        } else {
          snd = 'impact_light'; shake = 0.85; ring = 20; burst = 4;
        }
      } else {
        if (id === 'star_fern_ballista' || id === 'thunder_crossbow') {
          snd = 'impact_heavy'; heavy = true; shake = 1.8; stop = id === 'star_fern_ballista' ? 0.018 : 0; ring = 24; burst = 5;
        } else if (['seed_bomb', 'spore_mortar', 'thunder_staff', 'void_orb', 'fire_staff'].includes(id)) {
          snd = 'impact_pop'; shake = 1.4; stop = 0.012; ring = 22; burst = 5;
        } else if (id === 'amber_hive') {
          snd = 'impact_pop'; shake = 0.55; ring = 11; burst = 3;
        } else {
          snd = 'impact_light'; shake = 0.5; ring = 11; burst = 3;
        }
      }
      if (shieldBlocked) { snd = 'impact_blocked'; stop = 0; shake = 0.4; ring = 16; burst = 3; heavy = false; }
      if (this.fx.length < 170) {
        this.addFxRing(e.x, e.y, 3, e.r + ring, 0.16 + (heavy ? 0.07 : 0), shieldBlocked ? '#c8f4df' : def.color);
      }
      if (this.particles.length < 345) this.addBurst(e.x, e.y - 3, burst, def.color, heavy ? 190 : 105);
      if (crit && !shieldBlocked) {
        if (this.fx.length < 185) this.addFxRing(e.x, e.y, 5, e.r + 27, 0.22, '#ffe27a');
        B.audio.sfx('impact_crit');
      }
      B.audio.sfx(snd);
      if (stop > 0) this.addHitStop(stop, e.boss);
      this.shake = Math.max(this.shake, shake + (crit ? 0.4 : 0));
    }

    castCharacterSkill() {
      const run = this.run;
      if (!run || this.state !== 'wave' || run.dead || !run.character || !run.character.skill) return false;
      if ((run.activeSkillCd || 0) > 0) return false;
      const sk = run.character.skill, p = run.player, sc = B.weaponSchoolCounts(run.inventory);
      const cd = sk.cd * (sc.spirit >= 4 ? 0.85 : 1);
      run.activeSkillCd = cd; run.activeSkillCdMax = cd;
      const power = 1 + 0.03 * Math.max(0, (run.level || 1) - 1);
      const base = Math.max(12, run.lastAttackBase || 12) * power;
      const spirit = sc.spirit >= 2 ? 1.25 : 1;
      if (sk.id === 'aya') {
        this.healPlayer(run.maxHp * 0.15, false);
        run.skillBuffTime = 6;
      } else if (sk.id === 'lili') {
        run.skillGuardTime = 5; run.skillGuardFactor = 0.8;
        run.shield = Math.max(run.shield || 0, run.maxHp * 0.25 * spirit);
        run.shieldTime = Math.max(run.shieldTime || 0, 5);
        this.explodeArea(p.x, p.y, 170, base * 0.5, { color: '#ffe0a8', mechanicDerived: true, weaponId: 'skill_lili' });
      } else if (sk.id === 'ying') {
        run.invuln = Math.max(run.invuln || 0, 0.6); run.skillBuffTime = 2.5; run.dashCd = 0;
        this.explodeArea(p.x, p.y, 170, base * 1.2, { color: '#9fe8ff', mechanicDerived: true, weaponId: 'skill_ying' });
      } else if (sk.id === 'bao') {
        this.explodeArea(p.x, p.y, 200, base * 0.8, { color: '#b9f58b', mechanicDerived: true, weaponId: 'skill_bao' });
        for (const e of this.enemies) if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) <= 220 + e.r * 0.5) {
          e.slowTime = Math.max(e.slowTime || 0, 3); e.slowFactor = Math.min(e.slowFactor || 1, 0.8);
        }
        run.skillRegenTime = 5; run.skillRegenRate = run.maxHp * 0.015 * spirit;
      } else if (sk.id === 'jue') {
        const list = this.enemies.filter(e => !e.dead && e.spawnT <= 0 && Math.hypot(e.x - p.x, e.y - p.y) <= 500)
          .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, 5);
        if (!list.length) this.addFxRing(p.x, p.y, 20, 130, 0.45, '#ffe36b');
        for (const e of list) {
          this.addFxRing(e.x, e.y, e.r + 10, e.r + 95, 0.35, '#ffe36b');
          this.explodeArea(e.x, e.y, 90, base * 0.9, { color: '#ffe36b', mechanicDerived: true, weaponId: 'skill_jue' });
          if (!e.dead) e.stun = Math.max(e.stun || 0, e.boss ? 0.3 : 0.6);
        }
      } else if (sk.id === 'ouou') {
        run.skillGuardTime = 4; run.skillGuardFactor = 0.75;
        run.skillRegenTime = 4; run.skillRegenRate = run.maxHp * 0.02 * spirit;
        run.traitCd = 0;
        this.zones.push({ type: 'lotus', x: p.x, y: p.y, r: 140, life: 3, maxLife: 3, tick: 0, heal: 1.5 * spirit, slowFactor: 0.8, color: '#8fe3cc', seed: Math.random() * 10 });
      } else if (sk.id === 'zhusun') {
        if (!run.summons) run.summons = [];
        for (let i = 0; i < 2; i++) {
          const side = i ? 1 : -1;
          run.summons.push({ x: clamp(p.x + side * (104 + i * 18), ARENA.x + 24, ARENA.x + ARENA.w - 24), y: clamp(p.y + 46, ARENA.y + 24, ARENA.y + ARENA.h - 24), life: 12, maxLife: 12, cd: 0.08 + i * 0.14, phase: Math.random() * TAU, strong: true });
        }
        for (const s of run.summons) s.cd = Math.min(s.cd || 0, 0.08);
      } else if (sk.id === 'songzhen') {
        const list = this.enemies.filter(e => !e.dead && e.spawnT <= 0 && Math.hypot(e.x - p.x, e.y - p.y) <= 500).slice(0, 4);
        for (const e of list) {
          e.shellTime = Math.max(e.shellTime || 0, e.boss ? 0.4 : 1.5); e.shellVuln = Math.max(e.shellVuln || 1, 1.15); e.shellBase = base * 0.9;
          this.addFxRing(e.x, e.y, e.r + 4, e.r + 46, 0.3, '#ffd07a');
        }
      }
      this.addFxRing(p.x, p.y, 18, 128, 0.45, sk.color || '#ffe28a');
      this.addBurst(p.x, p.y, 14, sk.color || '#ffe28a', 170);
      this.addFloatText(p.x, p.y - 58, sk.name, sk.color || '#ffe28a', 21);
      B.audio.sfx('levelup');
      return true;
    }

    updateMechanics(dt) {
      const run = this.run;
      if (!run) return;
      const cds = run.mechanicCd || (run.mechanicCd = {});
      for (const k of ['backlash', 'dash_nova', 'firefly']) cds[k] = Math.max(0, (cds[k] || 0) - dt);
      for (const k of ['sporefeed', 'thundercharge', 'school_blade', 'school_blast', 'school_element', 'school_blunt']) cds[k] = Math.max(0, (cds[k] || 0) - dt);
      run.activeSkillCd = Math.max(0, (run.activeSkillCd || 0) - dt);
      run.skillBuffTime = Math.max(0, (run.skillBuffTime || 0) - dt);
      run.skillGuardTime = Math.max(0, (run.skillGuardTime || 0) - dt);
      run.firetailTime = Math.max(0, (run.firetailTime || 0) - dt);
      if ((run.skillRegenTime || 0) > 0) {
        run.skillRegenTime = Math.max(0, run.skillRegenTime - dt);
        if ((run.skillRegenRate || 0) > 0) this.healPlayer(run.skillRegenRate * dt, true);
      }
      const ready = run.mechanicReady || (run.mechanicReady = {});
      if (ready.backlash > 0) ready.backlash = Math.max(0, ready.backlash - dt);
      if (run.shield > 0) {
        run.shieldTime = Math.max(0, (run.shieldTime || 0) - dt);
        if (run.shieldTime <= 0) { run.shield = 0; run.shieldTime = 0; }
      }
      const cc = run.mechanicCounters || (run.mechanicCounters = {});
      cc.overbloomTick = (cc.overbloomTick || 0) - dt;
      if (cc.overbloomTick <= 0) {
        cc.overbloomTick = 0.25;
        if ((cc.overbloomAccum || 0) > 0) {
          const amt = cc.overbloomAccum; cc.overbloomAccum = 0;
          this.addOverbloomShield(amt);
        }
      }
    }

    addOverbloomShield(amount) {
      const run = this.run;
      const rank = run && run.mechanics ? run.mechanics.overbloom : 0;
      if (!rank || amount <= 0) return;
      const cap = run.maxHp * (rank >= 2 ? 0.25 : 0.15);
      const before = run.shield || 0;
      if (before >= cap) return;
      const add = Math.min(cap - before, amount * (rank >= 2 ? 0.75 : 0.5));
      if (add <= 0) return;
      run.shield = before + add;
      run.shieldTime = rank >= 2 ? 12 : 8;
    }

    triggerBacklash(baseDmg, rank) {
      const run = this.run, p = run.player, radius = rank >= 2 ? 160 : 120;
      this.fx.push({ type: 'explosion', x: p.x, y: p.y, r: radius, life: 0.34, maxLife: 0.34, width: 10, color: '#ffad9e' });
      this.addFxRing(p.x, p.y, 16, radius, 0.38, '#ffd0c6');
      if (this.particles.length < 345) this.addBurst(p.x, p.y, 9, '#ffad9e', 190);
      this.shake = Math.max(this.shake, 4.2);
      B.audio.sfx('impact_heavy');
      const victims = this.enemies.filter(o => !o.dead && Math.hypot(o.x - p.x, o.y - p.y) <= radius + o.r * 0.55);
      for (const o of victims) {
        if (o.dead) continue;
        this.hitEnemy(o, baseDmg * (rank >= 2 ? 1.2 : 0.8), { mechanicDerived: true, noCrit: true, noLifesteal: true, source: 'backlash' });
        if (rank >= 2 && !o.dead) o.stun = Math.max(o.stun || 0, o.boss ? 0.1 : 0.35);
      }
    }

    triggerEchoWave(angle, baseDmg, rank) {
      const run = this.run, p = run.player, len = 180, halfW = 13;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      this.fx.push({ type: 'thrust', x: p.x, y: p.y, dir: angle, length: len, width: halfW * 2, life: 0.18, maxLife: 0.18, color: '#9de8c0' });
      this.addFxRing(p.x + cos * 96, p.y + sin * 96, 8, 58, 0.22, '#bdf4d5');
      if (this.particles.length < 345) this.addBurst(p.x + cos * 86, p.y + sin * 86, 5, '#9de8c0', 150);
      B.audio.sfx('impact_light');
      const victims = [];
      for (const e of this.enemies) {
        if (e.dead || e.spawnT > 0) continue;
        const dx = e.x - p.x, dy = e.y - p.y;
        const along = dx * cos + dy * sin, perp = Math.abs(-dx * sin + dy * cos);
        if (along < -e.r || along > len + e.r || perp > halfW + e.r * 0.8) continue;
        if (!this.hasLineOfSight(p.x, p.y, e.x, e.y)) continue;
        victims.push(e);
      }
      for (const e of victims) {
        if (e.dead) continue;
        this.hitEnemy(e, baseDmg * (rank >= 2 ? 0.9 : 0.6), { mechanicDerived: true, noCrit: true, noLifesteal: true, knockback: 40, dirx: cos, diry: sin, source: 'echo' });
        if (rank >= 2 && !e.dead) { e.bleedTime = Math.max(e.bleedTime || 0, 2); e.bleedDps = Math.max(e.bleedDps || 0, baseDmg * 0.2); }
      }
    }

    afterMeleeSwing(swingId, def, angle, dmgBase, critChance, critMult) {
      const hits = this._swingHits.get(swingId) || 0;
      this._swingHits.delete(swingId);
      const run = this.run;
      if (!run || !run.mechanics || !run.mechanics.echo || hits <= 0) return;
      const rank = run.mechanics.echo, need = rank >= 2 ? 2 : 3;
      if (!run.mechanicCounters) run.mechanicCounters = {};
      const cur = run.mechanicCounters.echo || 0;
      if (cur >= need) {
        run.mechanicCounters.echo = 0;
        this.triggerEchoWave(angle, dmgBase, rank);
      } else {
        run.mechanicCounters.echo = Math.min(need, cur + 1);
        if (run.mechanicCounters.echo === need) {
          this.addFloatText(run.player.x, run.player.y - 46, '回锋已满', '#9de8c0', 16);
          B.audio.sfx('impact_crit');
        }
      }
    }

    triggerFrostBurst(e, rank, baseDmg) {
      const radius = rank >= 2 ? 130 : 90;
      this.fx.push({ type: 'explosion', x: e.x, y: e.y, r: radius, life: 0.32, maxLife: 0.32, width: 8, color: '#aeeaff' });
      this.addFxRing(e.x, e.y, 8, radius, 0.32, '#c6f4ff');
      if (this.particles.length < 345) this.addBurst(e.x, e.y, 8, '#b4ecff', 160);
      B.audio.sfx('impact_pop');
      this.shake = Math.max(this.shake, 1.8);
      const victims = this.enemies.filter(o => !o.dead && o !== e && Math.hypot(o.x - e.x, o.y - e.y) <= radius + o.r * 0.6);
      for (const o of victims) {
        if (o.dead) continue;
        o.frostTime = 0;
        this.hitEnemy(o, baseDmg * (rank >= 2 ? 0.9 : 0.65), { mechanicDerived: true, noCrit: true, noLifesteal: true, source: 'frostheart' });
        if (rank >= 2 && !o.dead) {
          const prev = o.slowTime > 0 ? (o.slowFactor || 1) : 1;
          o.slowTime = Math.max(o.slowTime || 0, 1);
          o.slowFactor = Math.min(prev, o.boss ? 0.84 : 0.75);
        }
      }
    }

    spreadEmber(e, burnTime, burnDps) {
      const run = this.run;
      const rank = run.mechanics.ember;
      const dur = Math.min(4, Math.max(1.5, burnTime));
      const ratio = rank >= 2 ? 0.9 : 0.7;
      const targets = this.enemies
        .filter(o => !o.dead && o.spawnT <= 0 && o !== e && Math.hypot(o.x - e.x, o.y - e.y) <= 180)
        .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))
        .slice(0, rank >= 2 ? 3 : 2);
      for (const o of targets) {
        o.burnTime = Math.max(o.burnTime || 0, dur);
        o.burnDps = Math.max(o.burnDps || 0, burnDps * ratio);
        this.addBurst(o.x, o.y, 2, '#ffb36e', 80);
      }
      if (rank >= 2) {
        const extra = this.enemies
          .filter(o => !o.dead && o.spawnT <= 0 && o !== e && (o.burnTime || 0) <= 0 && Math.hypot(o.x - e.x, o.y - e.y) <= 150)
          .slice(0, 2);
        for (const o of extra) { o.burnTime = 2; o.burnDps = Math.max(o.burnDps || 0, burnDps * 0.5); }
      }
      this.addFxRing(e.x, e.y, 14, 180, 0.3, '#ffb36e');
      if (this.floatTexts.length < 70) this.addFloatText(e.x, e.y - e.r - 18, '烬染', '#ffb36e', 15);
    }

    triggerDashNova(p, rank) {
      const run = this.run;
      const radius = rank >= 2 ? 140 : 110;
      const base = run.lastAttackBase || 8;
      this.fx.push({ type: 'explosion', x: p.x, y: p.y, r: radius, life: 0.28, maxLife: 0.28, width: 8, color: '#c6b6ff' });
      this.addFxRing(p.x, p.y, 12, radius, 0.3, '#d6ccff');
      if (this.particles.length < 345) this.addBurst(p.x, p.y, 7, '#c6b6ff', 150);
      B.audio.sfx('impact_light');
      this.shake = Math.max(this.shake, 2.0);
      const victims = this.enemies.filter(o => !o.dead && Math.hypot(o.x - p.x, o.y - p.y) <= radius + o.r * 0.55);
      for (const o of victims) {
        if (o.dead) continue;
        this.hitEnemy(o, base * (rank >= 2 ? 1 : 0.7), { mechanicDerived: true, noCrit: true, noLifesteal: true, source: 'dash_nova' });
        if (rank >= 2 && !o.dead) { o.bleedTime = Math.max(o.bleedTime || 0, 1.2); o.bleedDps = Math.max(o.bleedDps || 0, base * 0.25); }
      }
    }

    countMechanicPickup() {
      const run = this.run;
      if (!run || !run.mechanics || !run.mechanics.firefly) return;
      if (!run.mechanicCounters) run.mechanicCounters = {};
      if (!run.mechanicCd) run.mechanicCd = {};
      run.mechanicCounters.firefly = (run.mechanicCounters.firefly || 0) + 1;
      const rank = run.mechanics.firefly, need = rank >= 2 ? 9 : 12;
      if (run.mechanicCounters.firefly >= need && (run.mechanicCd.firefly || 0) <= 0) {
        run.mechanicCounters.firefly = 0;
        run.mechanicCd.firefly = 1.5;
        this.fireFireflyPulse(rank);
      }
    }

    fireFireflyPulse(rank) {
      const run = this.run, p = run.player, radius = rank >= 2 ? 200 : 150;
      const base = run.lastAttackBase || 8;
      this.fx.push({ type: 'explosion', x: p.x, y: p.y, r: radius, life: 0.34, maxLife: 0.34, width: 9, color: '#ffe08a' });
      this.addFxRing(p.x, p.y, 16, radius, 0.4, '#ffedb0');
      if (this.particles.length < 345) this.addBurst(p.x, p.y, 9, '#ffe08a', 180);
      B.audio.sfx('impact_pop');
      this.shake = Math.max(this.shake, 2.2);
      const victims = this.enemies.filter(o => !o.dead && Math.hypot(o.x - p.x, o.y - p.y) <= radius + o.r * 0.55);
      for (const o of victims) {
        if (o.dead) continue;
        this.hitEnemy(o, base * (rank >= 2 ? 0.9 : 0.6), { mechanicDerived: true, noCrit: true, noLifesteal: true, source: 'firefly' });
      }
      if (rank >= 2) this.healPlayer(run.maxHp * 0.02, true);
      const list = this.pickups.slice();
      this.pickups = [];
      for (const pk of list) {
        if (pk.dead) continue;
        pk.dead = true;
        if (pk.type === 'gold') this.addGold(pk.value);
        else this.addXp(pk.value, true);
        this.countMechanicPickup();
      }
    }

    fireCloudPiercer(target, range, baseDmg, rank) {
      const run = this.run, p = run.player;
      let pick = target, best = -1;
      for (const e of this.enemies) {
        if (e.dead || e.spawnT > 0) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d > range || d <= best || !this.hasLineOfSight(p.x, p.y, e.x, e.y)) continue;
        best = d; pick = e;
      }
      if (!pick) return;
      const angle = Math.atan2(pick.y - p.y, pick.x - p.x);
      this.spawnProjectile({
        x: p.x + Math.cos(angle) * 22, y: p.y + Math.sin(angle) * 22, angle, speed: 1200, radius: 9,
        damage: baseDmg * 1.6, critChance: 0, critMult: 1.5, pierce: rank >= 2 ? 8 : 5, knockback: 45,
        color: '#b8efff', kind: 'star', life: range / 1200 + 0.28, weaponId: 'cloudpiercer',
        mechanicDerived: true, cloudBurst: rank >= 2, cloudBurstDone: false, cloudBase: baseDmg
      });
      this.addFxRing(p.x, p.y, 8, 44, 0.22, '#d6f8ff');
      B.audio.sfx('shoot_bow');
    }

    applyWeaponSchoolOnHit(e, actual, crit, opts, directDef) {
      const run = this.run;
      if (!run || !directDef || opts.mechanicDerived || e.dead) return;
      const sc = B.weaponSchoolCounts(run.inventory), cds = run.mechanicCd || (run.mechanicCd = {});
      const school = directDef.school;
      if (crit && sc.blade >= 4 && (cds.school_blade || 0) <= 0) {
        cds.school_blade = 0.8;
        this.explodeArea(e.x, e.y, 150, actual * 0.6, { color: '#ff9db0', mechanicDerived: true, weaponId: 'school_blade', excludeUid: e.uid });
      }
      if (sc.trick >= 4 && school === 'trick') e.trickMarkUntil = (this.worldTime || 0) + 2;
      if (sc.rapid >= 4 && school === 'rapid') {
        const now = this.worldTime || 0;
        if (!run.rapidTrack || run.rapidTrack.uid !== e.uid || run.rapidTrack.expire < now) run.rapidTrack = { uid: e.uid, count: 0, expire: now + 3 };
        run.rapidTrack.count++;
        if (run.rapidTrack.count >= 6) {
          run.rapidTrack.count = 0; run.rapidTrack.expire = now + 3;
          this.hitEnemy(e, actual * 0.6, { mechanicDerived: true, noCrit: true, noLifesteal: true, source: 'school_rapid' });
        }
      }
      if (sc.element >= 4 && (cds.school_element || 0) <= 0 && (e.burnTime > 0 || (e.slowTime || 0) > 0 || e.stun > 0 || e.shellTime > 0)) {
        cds.school_element = 2;
        this.explodeArea(e.x, e.y, 100, actual * 0.35, { color: '#ffe276', mechanicDerived: true, weaponId: 'school_element', excludeUid: e.uid });
      }
      if (sc.blast >= 4 && school === 'blast' && (cds.school_blast || 0) <= 0) {
        cds.school_blast = 2.5;
        this.explodeArea(e.x, e.y, 70, actual * 0.2, { color: '#ffa65c', mechanicDerived: true, weaponId: 'school_blast', excludeUid: e.uid });
      }
      if (sc.blunt >= 4 && (cds.school_blunt || 0) <= 0 && ((e.stun || 0) > 0 || (e.slowTime || 0) > 0 || (e.shellTime || 0) > 0)) {
        cds.school_blunt = 1;
        run.shield = Math.max(run.shield || 0, 2); run.shieldTime = Math.max(run.shieldTime || 0, 2);
      }
      if (crit && run.character && run.character.trait && run.character.trait.id === 'thundercharge' && (cds.thundercharge || 0) <= 0) {
        const c = run.mechanicCounters || (run.mechanicCounters = {});
        c.thundercharge = (c.thundercharge || 0) + 1;
        if (c.thundercharge >= 5) {
          c.thundercharge = 0; cds.thundercharge = 1;
          this.explodeArea(e.x, e.y, 90, actual * 0.5, { color: '#ffe36b', mechanicDerived: true, weaponId: 'school_thunder' });
          this.addFxRing(e.x, e.y, e.r + 3, e.r + 50, 0.25, '#ffe36b');
        }
      }
    }

    hitEnemy(e, baseDmg, opts) {
      opts = opts || {};
      if (!e || e.dead) return 0;
      if (opts.mechanicDerived) { opts.noCrit = true; opts.noLifesteal = true; opts.mechanicDerived = true; }
      const run = this.run;
      const directDef = this.isDirectWeaponHit(opts);
      if (opts.swingId) {
        if (!this._swingHits) this._swingHits = new Map();
        this._swingHits.set(opts.swingId, (this._swingHits.get(opts.swingId) || 0) + 1);
      }
      const forcedCrit = !!(directDef && run && run.mechanics && run.mechanics.backlash > 0 && run.mechanicReady && run.mechanicReady.backlash > 0 && !opts.noCrit);
      let dmg = baseDmg;
      let crit = false;
      let shieldBlocked = false;
      if (e.def.ability === 'shield' && !opts.trueDamage && !opts.ignoreShield && e.stun <= 0 && this.run && this.run.player) {
        const p = this.run.player;
        const attackAngle = Math.atan2(p.y - e.y, p.x - e.x);
        const faceAngle = Math.atan2(e.lastDy || 0, e.lastDx || -1);
        if (Math.abs(angleDiff(attackAngle, faceAngle)) < 1.08) { dmg *= 0.35; shieldBlocked = true; }
      }
      if (forcedCrit) {
        crit = true;
        dmg *= opts.critMult || 1.5;
      } else if (!opts.noCrit && opts.critChance && Math.random() < opts.critChance) {
        crit = true;
        dmg *= opts.critMult || 1.5;
      }
      if (run && e.shellTime > 0) dmg *= (e.shellVuln || 1.15);
      if (run && directDef && !opts.mechanicDerived) {
        const sc = B.weaponSchoolCounts(run.inventory), defSchool = directDef.school;
        const controlled = e.stun > 0 || (e.slowTime || 0) > 0 || (e.shellTime || 0) > 0;
        if (controlled) {
          let ctrl = 0;
          if (run.character && run.character.trait && run.character.trait.id === 'resin') ctrl += 0.15;
          if (sc.control >= 4) ctrl += 0.15;
          if (ctrl > 0) dmg *= 1 + Math.min(0.25, ctrl);
        }
        if (sc.element >= 2 && (e.burnTime > 0 || (e.slowTime || 0) > 0 || e.stun > 0 || e.shellTime > 0)) dmg *= sc.element >= 4 ? 1.15 : 1.10;
        if (sc.trick >= 4 && defSchool === 'trick' && (e.trickMarkUntil || 0) > (this.worldTime || 0)) dmg *= 1.12;
        if (sc.blunt >= 4 && controlled) dmg *= 1.15;
      }
      if (!opts.trueDamage) dmg *= (1 - (e.dmgReduction || 0));
      const actual = Math.max(1, Math.round(dmg));
      e.hp -= actual;
      e.hitFlash = 0.13;
      if (run && e.elite && e.affix === 'armored' && !e.affixBroken && e.hp > 0 && e.hp <= e.maxHp * 0.35) {
        e.affixBroken = true; e.dmgReduction = Math.max(0, (e.dmgReduction || 0) - 0.30);
        e.stun = Math.max(e.stun || 0, 1.2);
        this.addFxRing(e.x, e.y, e.r + 5, e.r + 62, 0.45, '#e6f6ff');
        this.addFloatText(e.x, e.y - e.r - 24, '甲壳碎裂 · 破甲硬直', '#e6f6ff', 17);
        B.audio.sfx('hammer');
      }
      if (run && e.boss && e.kind === 'boss_final' && e.hp > 0) {
        const frac = e.hp / e.maxHp, nextPhase = frac <= 0.33 ? 3 : (frac <= 0.66 ? 2 : 1);
        if (nextPhase > (e.phase || 1)) {
          e.phase = nextPhase; e.attackTimer = Math.min(e.attackTimer || 1, 0.55);
          if (e.variantTimer != null) e.variantTimer = Math.min(e.variantTimer, 1.6);
          this.addFxRing(e.x, e.y, e.r, e.r + 150, 0.65, nextPhase === 3 ? '#ff7b82' : '#ffcf78');
          this.addBurst(e.x, e.y, 26, nextPhase === 3 ? '#ff7b82' : '#ffcf78', 240);
          this.shake = Math.max(this.shake, 13);
          if (this.cb.onBanner) this.cb.onBanner(`凋零之王 · ${nextPhase === 3 ? '核心形态' : '裂甲形态'}`, nextPhase === 3 ? '最后的枯萎显露真核' : '裂甲剥落，藤根狂涌', 'danger');
          B.audio.sfx('boss');
        }
      }
      // 莲丝传导：只有直接武器伤害会传导，且被传导的二次伤害标记为 mechanicDerived，不会再次传导或触发机制。
      if (run && this.tethers && this.tethers.length && !opts.mechanicDerived && opts.weaponId) {
        for (const t of this.tethers.slice()) {
          const otherUid = t.a === e.uid ? t.b : (t.b === e.uid ? t.a : null);
          if (otherUid == null) continue;
          const other = this.enemies.find(x => x.uid === otherUid && !x.dead);
          if (!other) continue;
          this.hitEnemy(other, actual * t.rate, {
            mechanicDerived: true, noCrit: true, noLifesteal: true, source: 'lotus_arc', silent: false
          });
          this.addFxRing(other.x, other.y, 4, 18, 0.18, t.color || '#8ee8ca');
          if (other.dead) t.time = 0;
        }
      }
      if (crit && directDef && run && run.mechanics && run.mechanics.frostheart && e.hp > 0) {
        const fr = run.mechanics.frostheart;
        e.frostTime = fr >= 2 ? 4.5 : 3;
        e.frostRank = fr;
        e.frostBase = baseDmg;
        const prevSlow = e.slowTime > 0 ? (e.slowFactor || 1) : 1;
        const frostFactor = e.boss ? (fr >= 2 ? 0.82 : 0.86) : (fr >= 2 ? 0.70 : 0.80);
        e.slowFactor = Math.min(prevSlow, frostFactor);
        e.slowTime = Math.max(e.slowTime || 0, e.frostTime);
        if (!opts.silent) this.addFloatText(e.x, e.y - e.r - 20, fr >= 2 ? '霜芯 Ⅱ' : '霜芯', '#b4ecff', 15);
      }
      if (shieldBlocked) {
        this.addBurst(e.x, e.y - 2, 3, '#d8ffe7', 80);
        if (!opts.silent) this.addFloatText(e.x + rand(-4, 4), e.y - e.r - 14, '盾格挡', '#c8f4df', 14);
      }
      if (run) {
        run.damageDealt = (run.damageDealt || 0) + actual;
        if (opts.knockback && opts.dirx != null && !e.boss) {
          let push = opts.knockback * (e.elite ? 0.55 : 1) * (e.stun > 0 ? 1.25 : 1);
          if (directDef && B.weaponSchoolCounts(run.inventory).blunt >= 2) push *= 1.15;
          e.x += opts.dirx * push;
          e.y += opts.diry * push;
        }
        if (opts.stun && !e.boss) {
          let st = opts.stun;
          if (directDef) {
            const sc = B.weaponSchoolCounts(run.inventory);
            if (sc.control >= 2) st *= 1.2;
            if (sc.blunt >= 2) st *= 1.15;
          }
          e.stun = Math.max(e.stun || 0, st);
        }
        if (!opts.noLifesteal && run.stats.lifesteal > 0 && Math.random() < Math.min(0.25, run.stats.lifesteal / 100)) {
          this.healPlayer(1, true);
          if (Math.random() < 0.26) this.addFloatText(run.player.x, run.player.y - 28, '+1', '#9dffb0', 15);
        }
      }
      if (!opts.silent) {
        this.addFloatText(e.x + rand(-6, 6), e.y - e.r - 4, `${actual}${crit ? '!' : ''}`,
          crit ? '#ffe27a' : '#f2fff5', crit ? 28 : (actual >= 26 ? 22 : 16));
        if (crit) B.audio.sfx('crit'); else B.audio.sfx('hit');
      }
      if (!crit && this.particles.length < 360) {
        const num = Math.min(4, 1 + Math.floor(actual / 30));
        for (let i = 0; i < num; i++) {
          this.particles.push({
            x: e.x, y: e.y - 4, vx: rand(-80, 80), vy: rand(-100, 30),
            life: rand(0.18, 0.36), maxLife: 0.36, size: rand(1.6, 3.2), color: e.def.color, drag: 1.8
          });
        }
      }
      if (!opts.silent && directDef) this.emitWeaponHitFeedback(e, actual, crit, opts, shieldBlocked);
      if (forcedCrit && run && run.mechanics && run.mechanics.backlash) {
        const rank = run.mechanics.backlash;
        if (run.mechanicReady) run.mechanicReady.backlash = 0;
        if (!run.mechanicCd) run.mechanicCd = {};
        run.mechanicCd.backlash = rank >= 2 ? 3 : 4;
        this.triggerBacklash(baseDmg, rank);
      }
      if (directDef && !opts.mechanicDerived) this.applyWeaponSchoolOnHit(e, actual, crit, opts, directDef);
      if (e.hp <= 0) this.killEnemy(e);
      else if (e.boss && e.kind === 'boss_final' && this.run.mode !== 'guard' && !e.enraged && e.hp / e.maxHp <= 0.5) {
        e.enraged = true;
        e.attackTimer = Math.min(e.attackTimer, 0.55);
        this.shake = Math.max(this.shake, 12);
        this.addFxRing(e.x, e.y, e.r, e.r + 110, 0.55, '#ff8976');
        if (this.cb.onBanner) this.cb.onBanner('凋零之王 · 狂暴', '最后的枯萎正在吞噬荒原', 'danger');
        B.audio.sfx('boss');
      }
      return actual;
    }

    killEnemy(e) {
      if (e.dead) return;
      e.dead = true;
      e.hp = 0;
      const run = this.run;
      const frostTime = e.frostTime || 0, frostBase = e.frostBase || (run ? run.lastAttackBase : 8) || 8;
      const burnTime = e.burnTime || 0, burnDps = e.burnDps || 0;
      e.frostTime = 0;
      if (burnTime > 0) { e.burnTime = 0; e.burnDps = 0; e.burnAccum = 0; }
      if (run) {
        const wasControlled = (e.stun || 0) > 0 || (e.slowTime || 0) > 0 || (e.shellTime || 0) > 0;
        if (run.character && run.character.trait && run.character.trait.id === 'sporefeed' && wasControlled && !(run.mechanicCd && (run.mechanicCd.sporefeed || 0) > 0)) {
          if (!run.mechanicCd) run.mechanicCd = {};
          run.mechanicCd.sporefeed = 1;
          this.healPlayer(run.maxHp * 0.015, true);
        }
        run.waveKills++;
        run.totalKills++;
        if (e.elite && e.affix === 'blight' && run.mode !== 'guard') {
          this.hazards.push({ kind: 'meteor', x: e.x, y: e.y, r: 90, t: 0, warn: 0.7, dur: 0.05, tick: 0, tickEvery: 1, playerDmg: e.dmg * 0.9, enemyDmg: 0, color: '#b9f58b' });
        }
        if (e.kind === 'starfall_moth' && run.mode !== 'guard') {
          for (let i = 0; i < 8; i++) this.fireEnemyBullet(e.x, e.y, i * TAU / 8, 260, e.dmg * 0.45, '#ffe7a1', 8);
          this.addFxRing(e.x, e.y, 12, 96, 0.34, '#ffe7a1');
        }
        if (e.kind === 'thunder_beetle' && run.mode !== 'guard') {
          for (let i = 0; i < 6; i++) this.fireEnemyBullet(e.x, e.y, i * TAU / 6 + e.seed, 170, e.dmg * 0.32, '#ffe98a', 6);
          this.addFxRing(e.x, e.y, 10, 76, 0.3, '#ffe98a');
        }
        if (run.inventory && run.inventory.some(w => w.id === 'bronze_gong')) {
          run.resonance = (run.resonance || 0) + 1;
        }
      }
      const def = e.def;
      const color = def.color;
      this.addBurst(e.x, e.y, e.boss ? 26 : (e.elite ? 12 : 5), color, e.boss ? 280 : 130);
      this.fx.push({ type: 'death', x: e.x, y: e.y, r: e.r, life: e.boss ? 0.7 : 0.34, maxLife: e.boss ? 0.7 : 0.34, color });
      if (e.boss) {
        this.shake = Math.max(this.shake, 19);
        B.audio.sfx('explode');
        this.addFxRing(e.x, e.y, e.r * 0.5, e.r + 170, 0.8, '#ffe2a6');
        if (this.boss === e) this.boss = null;
      } else {
        this.shake = Math.max(this.shake, e.elite ? 7 : 1.3);
        B.audio.sfx('kill');
      }
      if (e.kind === 'bomber' && !e.boss) {
        this.fx.push({ type: 'explosion', x: e.x, y: e.y, r: 84, life: 0.36, maxLife: 0.36, width: 8, color: '#ff8765' });
        const p = run.player;
        if (Math.hypot(p.x - e.x, p.y - e.y) < 86) this.damagePlayer(e.dmg * 0.8, e);
      }
      // 随着波次推进，经验与灵砂的产出效率逐渐降低，避免后期经济失控。
      const wave = Math.max(1, run.wave);
      const xpFactor = wave <= 5 ? 0.85 : (wave <= 10 ? 0.5 : 0.32);
      const xpTotal = Math.max(1, Math.round(e.xpValue * xpFactor));
      const xpOrbs = e.boss ? 8 : Math.min(4, Math.max(1, def.xpOrbs || 1));
      for (let i = 0; i < xpOrbs; i++) {
        const v = Math.floor(xpTotal / xpOrbs) + (i < xpTotal % xpOrbs ? 1 : 0);
        if (v > 0) this.dropPickup('xp', e.x + rand(-13, 13), e.y + rand(-13, 13), v);
      }
      let goldTotal = 0;
      if (e.boss) {
        goldTotal = Math.max(1, Math.round(e.goldValue * 0.85));
      } else {
        const eff = 0.52 - Math.min(0.16, (wave - 1) * 0.008);
        run.goldRemainder = (run.goldRemainder || 0) + e.goldValue * eff * rand(0.86, 1.12);
        goldTotal = Math.floor(run.goldRemainder);
        run.goldRemainder -= goldTotal;
      }
      const gOrbs = goldTotal > 4 ? 1 : Math.max(1, Math.min(3, goldTotal));
      for (let i = 0; i < gOrbs && goldTotal > 0; i++) {
        const v = Math.floor(goldTotal / gOrbs) + (i < goldTotal % gOrbs ? 1 : 0);
        if (v > 0) this.dropPickup('gold', e.x + rand(-12, 12), e.y + rand(-12, 12), v);
      }
      if (run.mode === 'guard') this.dropGuardGems(e);
      if (e.kind === 'splitter' && run.mode !== 'guard' && this.state === 'wave') {
        for (let i = 0; i < 2; i++) {
          const child = this.spawnEnemy('splitlet', e.x + rand(-18, 18), e.y + rand(-18, 18), { spawnT: 0.34 + i * 0.08 });
          if (child) { child.attackTimer = rand(0.3, 0.7); }
        }
      }
      if (run && run.mechanics) {
        if (frostTime > 0 && run.mechanics.frostheart) this.triggerFrostBurst(e, run.mechanics.frostheart, frostBase);
        if (burnTime > 0 && run.mechanics.ember) this.spreadEmber(e, burnTime, burnDps);
      }
    }

    dropPickup(type, x, y, value) {
      if (!this.run) return;
      x = clamp(x, ARENA.x + 20, ARENA.x + ARENA.w - 20);
      y = clamp(y, ARENA.y + 20, ARENA.y + ARENA.h - 20);
      const ang = Math.random() * TAU;
      const sp = rand(25, 100);
      this.pickups.push({
        type, x, y, value, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        r: type === 'gold' ? 6 + Math.min(6, Math.log2(Math.max(1, value)) * 1.5) : 5.5,
        age: 0, seed: Math.random() * 10, pull: false, dead: false
      });
    }

    collectPickup(p, silent, ownerIndex, quiet) {
      if (p.dead) return;
      p.dead = true;
      const owner = ownerIndex === 2 && this.run.ally ? 2 : 1;
      const grant = () => {
        if (p.type === 'gold') { this.addGold(p.value); if (!quiet) B.audio.sfx('gold'); }
        else this.addXp(p.value, silent);
        if (owner === 2) this.countMechanicPickup();
        else this.countMechanicPickup();
      };
      if (owner === 2) this.withActor(2, grant); else grant();
      if (this.particles.length < 380) {
        this.addBurst(p.x, p.y, 2, p.type === 'gold' ? '#ffe083' : '#90fff0', 70);
      }
    }

    collectAllPickups(silent) {
      const run = this.run;
      if (!run) return;
      const list = this.pickups.slice();
      this.pickups = [];
      for (const p of list) {
        let owner = 1;
        if (run.ally) {
          const d1 = Math.hypot(p.x - run.player.x, p.y - run.player.y);
          const d2 = Math.hypot(p.x - run.ally.x, p.y - run.ally.y);
          owner = d2 < d1 ? 2 : 1;
        }
        this.collectPickup(p, true, owner, true);
      }
    }

    updatePickups(dt) {
      const run = this.run, p = run.player, a = run.ally;
      const magnet = Math.max(45, run.stats.pickup || 100);
      const magnet2 = magnet * magnet;
      const aMagnet = a ? Math.max(45, (a.stats && a.stats.pickup) || 100) : 0;
      const aMagnet2 = aMagnet * aMagnet;
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const pk = this.pickups[i];
        if (!pk) continue;
        if (pk.dead) { this.pickups.splice(i, 1); continue; }
        pk.age += dt;
        const d1x = p.x - pk.x, d1y = p.y - pk.y, d12 = d1x * d1x + d1y * d1y;
        const d2x = a ? a.x - pk.x : 0, d2y = a ? a.y - pk.y : 0, d22 = a ? d2x * d2x + d2y * d2y : Infinity;
        let owner = pk.pull && pk.owner ? pk.owner : 0;
        if (!owner) {
          const can1 = d12 < magnet2, can2 = !!a && d22 < aMagnet2;
          if (can1 && can2) owner = d12 <= d22 ? 1 : 2;
          else if (can1) owner = 1;
          else if (can2) owner = 2;
          if (owner) { pk.pull = true; pk.owner = owner; }
        }
        if (owner) {
          const dx = owner === 2 ? d2x : d1x, dy = owner === 2 ? d2y : d1y;
          const d = Math.sqrt(owner === 2 ? d22 : d12) || 1;
          const mag = owner === 2 ? aMagnet : magnet;
          const own = owner === 2 ? a : p;
          const desired = 300 + Math.min(800, pk.age * 170) + Math.max(0, mag - d) * 4;
          const k = Math.min(1, dt * 9);
          pk.vx += (dx / d * desired - pk.vx) * k;
          pk.vy += (dy / d * desired - pk.vy) * k;
          if (d < own.r + pk.r + 8) {
            this.collectPickup(pk, false, owner);
            this.pickups.splice(i, 1);
            continue;
          }
        } else {
          const fr = Math.pow(0.015, dt);
          pk.vx *= fr; pk.vy *= fr;
        }
        pk.x += pk.vx * dt; pk.y += pk.vy * dt;
        pk.x = clamp(pk.x, ARENA.x + 14, ARENA.x + ARENA.w - 14);
        pk.y = clamp(pk.y, ARENA.y + 14, ARENA.y + ARENA.h - 14);
        if (pk.age > 80) { // 不会永久堆积在场上
          const owner = a && d22 < d12 ? 2 : 1;
          this.collectPickup(pk, false, owner, true);
          this.pickups.splice(i, 1);
        }
      }
    }

    /* ---------------- 敌人行为 ---------------- */
    updateEnemies(dt) {
      const run = this.run, p = run.player;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.dead) { this.enemies.splice(i, 1); continue; }
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (e.spawnT > 0) {
          e.spawnT -= dt;
          if (e.spawnT <= 0) {
            e.spawnT = 0;
            this.addBurst(e.x, e.y, e.boss ? 22 : (e.elite ? 10 : 4), e.def.color, 110);
          }
          continue;
        }
        if (e.slowTime > 0) {
          e.slowTime -= dt;
          if (e.slowTime <= 0) { e.slowTime = 0; e.slowFactor = 1; }
        }
        if (e.frostTime > 0) e.frostTime = Math.max(0, e.frostTime - dt);
        if (e.shellTime > 0) {
          e.shellTime -= dt;
          if (e.shellTime <= 0) {
            e.shellTime = 0;
            if (this.state === 'wave') {
              this.explodeArea(e.x, e.y, e.shellRadius || 70, (e.shellBase || run.lastAttackBase || 8) * 0.35, {
                color: '#ffd07a', weaponId: 'amber_cocoon', mechanicDerived: true
              });
              this.addFxRing(e.x, e.y, 8, e.shellRadius || 70, 0.34, '#ffe09a');
              if (e.dead) { this.enemies.splice(i, 1); continue; }
            }
          }
        }
        if (e.stun > 0) {
          e.stun -= dt;
        } else if (e.boss) {
          if (run.mode === 'guard') this.updateGuardBoss(e, dt);
          else this.updateBoss(e, dt);
        } else {
          const abilityHandled = run.mode !== 'guard' && this.updateEnemyAbilities(e, dt);
          if (!abilityHandled) {
            if (run.mode === 'guard') this.updateGuardEnemyMovement(e, dt);
            else this.updateEnemyMovement(e, dt);
          }
        }
        if (e.dead) { this.enemies.splice(i, 1); continue; }
        if (this.state !== 'wave') break;
        if (e.bleedTime > 0) {
          e.bleedTime -= dt;
          e.bleedAccum = (e.bleedAccum || 0) + e.bleedDps * dt;
          if (e.bleedAccum >= 1) {
            const amt = Math.floor(e.bleedAccum);
            e.bleedAccum -= amt;
            this.hitEnemy(e, amt, { noCrit: true, silent: true, noLifesteal: true, trueDamage: true });
            if (e.dead) { this.enemies.splice(i, 1); continue; }
          }
        }
      if (e.burnTime > 0) {
          e.burnTime -= dt;
          e.burnAccum = (e.burnAccum || 0) + e.burnDps * dt;
          if (e.burnAccum >= 1) {
            const amt = Math.floor(e.burnAccum);
            e.burnAccum -= amt;
            this.hitEnemy(e, amt, { noCrit: true, silent: true, noLifesteal: true, trueDamage: true });
            if (e.dead) { this.enemies.splice(i, 1); continue; }
          }
          if (Math.random() < dt * 9 && this.particles.length < 370) {
            this.particles.push({
              x: e.x + rand(-e.r * 0.5, e.r * 0.5), y: e.y - rand(2, e.r),
              vx: rand(-12, 12), vy: rand(-55, -25), life: rand(0.25, 0.5), maxLife: 0.5,
              size: rand(1.5, 3.2), color: '#ffb35e', drag: 1.2, glow: true
            });
          }
        }
        const cdx = p.x - e.x, cdy = p.y - e.y;
        const rr = e.r * (e.boss ? 0.64 : 0.76) + p.r;
        if (cdx * cdx + cdy * cdy < rr * rr) {
          this.damagePlayer(e.dmg, e);
          if (run.dead || this.state !== 'wave') break;
        }
        const ally = run.ally;
        if (ally && !ally.downed) {
          const adx = ally.x - e.x, ady = ally.y - e.y;
          const arr = e.r * (e.boss ? .64 : .76) + ally.r;
          if (adx * adx + ady * ady < arr * arr) this.damageAlly(e.dmg, e);
        }
      }
    }

    updateEliteAffix(e, dt) {
      if (!e.elite || !e.affix || e.affix === 'armored' || e.affix === 'gale') return;
      const run = this.run, p = this.getCoopTarget(e.x, e.y);
      e.affixCd = (e.affixCd == null ? 3 : e.affixCd) - dt;
      if (e.affix === 'blight' && e.affixCd <= 0) {
        e.affixCd = 4;
        this.hazards.push({ kind: 'spore', x: e.x, y: e.y, r: 68, t: 0, warn: 0.55, dur: 2.5, tick: 0, tickEvery: 0.6, playerDmg: e.dmg * 0.35, color: '#b9f58b' });
      } else if (e.affix === 'caller' && e.affixCd <= 0) {
        e.affixCd = 6;
        let owned = 0;
        for (const o of this.enemies) if (o.spawnedBy === e.uid && !o.dead) owned++;
        for (let i = 0; i < 2 && owned < 4; i++) {
          const kid = this.spawnEnemy(Math.random() < 0.5 ? 'crawler' : 'hopper', e.x + rand(-22, 22), e.y + rand(-22, 22), { spawnT: 0.5 });
          if (kid) { kid.spawnedBy = e.uid; kid.xpValue = Math.max(1, Math.round(kid.xpValue * 0.35)); kid.goldValue = 0; owned++; }
        }
        this.addFxRing(e.x, e.y, e.r + 4, e.r + 48, 0.36, '#ffc77f');
      } else if (e.affix === 'storm' && e.affixCd <= 0) {
        if (Math.hypot(p.x - e.x, p.y - e.y) > 640) return;
        e.affixCd = 5;
        this.hazards.push({ kind: 'meteor', x: p.x, y: p.y, r: 78, t: 0, warn: 0.95, dur: 0.05, tick: 0, tickEvery: 1, playerDmg: e.dmg * 0.9, enemyDmg: 0, color: '#ffe36b' });
        this.addFxRing(e.x, e.y, e.r + 4, e.r + 28, 0.25, '#ffe36b');
      }
    }

    updateEnemyAbilities(e, dt) {
      const run = this.run, p = this.getCoopTarget(e.x, e.y);
      this.updateEliteAffix(e, dt);
      if (e.ability === 'burrow') {
        e.burrowCd = (e.burrowCd == null ? rand(2.6, 4.2) : e.burrowCd) - dt;
        if (e.burrowCd <= 0) {
          e.burrowCd = 5.0;
          this.hazards.push({ kind: 'meteor', x: p.x, y: p.y, r: 82, t: 0, warn: 0.85, dur: 0.05, tick: 0, tickEvery: 1, playerDmg: e.dmg * 0.9, enemyDmg: 0, color: '#ffcf75' });
          this.addFloatText(e.x, e.y - e.r - 18, '潜壤伏击！', '#ffcf75', 16);
        }
        return false;
      }
      if (e.ability === 'starfall') {
        e.starCd = (e.starCd == null ? rand(3, 5) : e.starCd) - dt;
        if (e.starCd <= 0) {
          e.starCd = 6.0;
          this.hazards.push({ kind: 'meteor', x: p.x, y: p.y, r: 65, t: 0, warn: 0.9, dur: 0.05, tick: 0, tickEvery: 1, playerDmg: e.dmg * 0.7, enemyDmg: 0, color: '#ffe7a1' });
          this.addFxRing(e.x, e.y, 12, 48, 0.3, '#ffe7a1');
        }
        return false;
      }
      if (e.ability === 'roller') {
        if (e.chargeState === 1) {
          e.chargeTimer -= dt;
          if (e.chargeTimer <= 0) {
            e.chargeState = 2; e.chargeTimer = 0.72;
            const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
            e.chargeVx = dx / d * 285; e.chargeVy = dy / d * 285;
            this.addFxRing(e.x, e.y, e.r, e.r + 34, 0.28, '#ffd58a');
            B.audio.sfx('dash');
          }
          return true;
        }
        if (e.chargeState === 2) {
          e.chargeTimer -= dt;
          const slow = e.slowTime > 0 ? e.slowFactor : 1;
          e.x += e.chargeVx * slow * dt; e.y += e.chargeVy * slow * dt;
          e.lastDx = e.chargeVx; e.lastDy = e.chargeVy;
          let hit = false;
          const pad = e.r * 0.7 + 8;
          const nx = clamp(e.x, ARENA.x + pad, ARENA.x + ARENA.w - pad);
          const ny = clamp(e.y, ARENA.y + pad, ARENA.y + ARENA.h - pad);
          if (nx !== e.x || ny !== e.y) { e.x = nx; e.y = ny; hit = true; }
          if (!hit) {
            for (const ob of this.obstacles) {
              if (ob.dead) continue;
              const ox = e.x - ob.x, oy = e.y - ob.y;
              const od = Math.hypot(ox, oy) || 0.01;
              const md = ob.r * 0.88 + e.r * 0.78;
              if (od < md) {
                e.x = ob.x + ox / od * md; e.y = ob.y + oy / od * md;
                hit = true;
                this.damageObstacle(ob, e.dmg * 1.5, e.name);
                break;
              }
            }
          }
          if (hit || e.chargeTimer <= 0) {
            e.chargeState = 0; e.chargeCd = hit ? 4.5 : 3.2;
            if (hit) e.stun = Math.max(e.stun || 0, 1.05);
            e.chargeVx = 0; e.chargeVy = 0;
            this.addBurst(e.x, e.y, 8, '#ffd28a', 150);
            if (hit) B.audio.sfx('hammer');
          }
          return true;
        }
        e.chargeCd = (e.chargeCd == null ? rand(1.2, 2.4) : e.chargeCd) - dt;
        if (e.chargeCd <= 0) {
          e.chargeState = 1; e.chargeTimer = 0.82;
          this.addFxRing(e.x, e.y, e.r, e.r + 30, 0.42, '#ffd58a');
          this.addFloatText(e.x, e.y - e.r - 18, '蓄力！', '#ffd58a', 16);
          return true;
        }
        return false;
      }
      if (e.ability === 'shaman') {
        e.healTimer = (e.healTimer == null ? rand(1.8, 3.0) : e.healTimer) - dt;
        if (e.healTimer <= 0) {
          e.healTimer = 5.0;
          let healed = 0;
          for (const o of this.enemies) {
            if (o === e || o.dead || o.spawnT > 0 || o.boss) continue;
            if (Math.hypot(o.x - e.x, o.y - e.y) > 210) continue;
            if (o.hp >= o.maxHp) continue;
            o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.12);
            o.slowTime = 0; o.stun = 0;
            healed++;
            this.addBurst(o.x, o.y, 3, '#b9f4a2', 70);
          }
          this.addFxRing(e.x, e.y, 18, 210, 0.52, '#a9ed91');
          if (healed) this.addFloatText(e.x, e.y - e.r - 18, `治愈 ×${healed}`, '#baf4a6', 16);
          B.audio.sfx('heal');
        }
        if (e.kind === 'spore_abbess') {
          // 孢伞巫后：除了治疗同伴，还会扇射孢弹逼玩家走位。
          e.sporeCd = (e.sporeCd == null ? rand(1.6, 2.6) : e.sporeCd) - dt;
          if (e.sporeCd <= 0) {
            e.sporeCd = 5.8;
            const dx = p.x - e.x, dy = p.y - e.y;
            if (Math.hypot(dx, dy) < 560) {
              const a0 = Math.atan2(dy, dx);
              for (let i = -2; i <= 2; i++) this.fireEnemyBullet(e.x, e.y, a0 + i * 0.2, 190 + run.wave * 2, e.dmg * 0.45, '#d8ff92', 7);
              this.addFxRing(e.x, e.y, e.r + 2, e.r + 56, 0.34, '#d8ff92');
            }
          }
        }
        return false;
      }
      if (e.ability === 'volley') {
        // 三叉孢塔：保持中距离，向目标扇形喷出三枚孢弹。
        e.volleyCd = (e.volleyCd == null ? rand(1.2, 2.0) : e.volleyCd) - dt;
        if (e.volleyCd <= 0) {
          e.volleyCd = Math.max(2.6, 3.6 / B.enemyRateMult(run.wave));
          const dx = p.x - e.x, dy = p.y - e.y;
          if (Math.hypot(dx, dy) < 700) {
            const a0 = Math.atan2(dy, dx);
            for (let i = -1; i <= 1; i++) this.fireEnemyBullet(e.x, e.y, a0 + i * 0.22, 220 + run.wave * 2, e.dmg * 0.52, '#ffd27a', 7);
            this.addFxRing(e.x, e.y, 10, 34, 0.24, '#ffd27a');
          }
        }
        return false;
      }
      if (e.ability === 'blink') {
        // 瞬影蛾：先示警 0.5 秒，再闪现到目标附近；闪现期间不移动。
        if (e.blinkState === 1) {
          e.blinkT -= dt;
          if (e.blinkT <= 0) {
            this.addFxRing(e.x, e.y, e.r + 2, e.r + 28, 0.26, '#cfd0ff');
            const a = Math.random() * TAU, d = rand(120, 186);
            const tx = p.x + Math.cos(a) * d, ty = p.y + Math.sin(a) * d;
            const fp = this.freePoint(tx, ty, e.r * 0.8 + 8);
            e.x = clamp(fp.x, ARENA.x + e.r + 12, ARENA.x + ARENA.w - e.r - 12);
            e.y = clamp(fp.y, ARENA.y + e.r + 12, ARENA.y + ARENA.h - e.r - 12);
            e.blinkState = 0;
            e.blinkCd = rand(3.4, 4.8);
            this.addFxRing(e.x, e.y, 8, e.r + 36, 0.36, '#b7adff');
            this.addBurst(e.x, e.y, 6, '#b7adff', 110);
          }
          return true;
        }
        e.blinkCd = (e.blinkCd == null ? rand(2.2, 3.4) : e.blinkCd) - dt;
        if (e.blinkCd <= 0) {
          e.blinkState = 1; e.blinkT = 0.5;
          this.addFxRing(e.x, e.y, e.r + 2, e.r + 22, 0.3, '#b7adff');
          this.addFloatText(e.x, e.y - e.r - 18, '瞬影！', '#cfd0ff', 15);
        }
        return false;
      }
      if (e.ability === 'discharge') {
        // 雷鼓虫：短暂蓄雷后向四周释放一圈雷弹，蓄雷期间原地不动。
        if (e.dischargeState === 1) {
          e.dischargeT -= dt;
          if (e.dischargeT <= 0) {
            e.dischargeState = 0;
            e.dischargeCd = rand(4.2, 5.4);
            const n = 8, spd = 185 + run.wave * 2;
            for (let i = 0; i < n; i++) this.fireEnemyBullet(e.x, e.y, i * TAU / n + run.waveTime * 0.3, spd, e.dmg * 0.5, '#ffe98a', 7);
            this.addFxRing(e.x, e.y, e.r + 4, e.r + 58, 0.36, '#ffe98a');
            this.shake = Math.max(this.shake, 2.2);
          }
          return true;
        }
        e.dischargeCd = (e.dischargeCd == null ? rand(2.0, 3.0) : e.dischargeCd) - dt;
        if (e.dischargeCd <= 0 && Math.hypot(p.x - e.x, p.y - e.y) < 300) {
          e.dischargeState = 1; e.dischargeT = 0.7;
          this.addFxRing(e.x, e.y, e.r + 4, e.r + 26, 0.3, '#ffe98a');
          this.addFloatText(e.x, e.y - e.r - 18, '蓄雷！', '#ffe98a', 15);
          return true;
        }
        return false;
      }
      return false;
    }

    updateEnemyMovement(e, dt) {
      const run = this.run, p = this.getCoopTarget(e.x, e.y);
      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const slow = e.slowTime > 0 ? e.slowFactor : 1;
      let sp = e.speed * slow;
      let vx = 0, vy = 0;
      if (e.kind === 'spitter' || e.kind === 'drift' || e.kind === 'briar_binder' || e.kind === 'fork_spore') {
        if (dist > 330) { vx = dx / dist; vy = dy / dist; }
        else if (dist < 235) { vx = -dx / dist; vy = -dy / dist; }
        else { vx = -dy / dist * 0.5; vy = dx / dist * 0.5; }
        if (e.ability !== 'volley') {
          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            const rate = run.mode === 'guard' ? 1 : B.enemyRateMult(run.wave);
            e.attackTimer = Math.max(1.1, rand(2.15, 2.85) / rate);
            if (dist < 680) {
              const a = Math.atan2(dy, dx);
              this.fireEnemyBullet(e.x, e.y, a, 235 + run.wave * 4, e.dmg * 0.62, e.def.color, 8);
              this.addFxRing(e.x, e.y, 10, 32, 0.22, e.def.color);
            }
          }
        }
      } else {
        vx = dx / dist; vy = dy / dist;
        if (e.kind === 'hopper' || e.kind === 'moth_dancer' || e.kind === 'tide_skater') {
          const wob = Math.sin(this.worldTime * 7.5 + e.seed) * 0.42;
          vx += -dy / dist * wob; vy += dx / dist * wob;
        } else if (e.kind === 'bomber') {
          sp *= 1 + 0.18 * Math.sin(this.worldTime * 8 + e.seed);
        }
      }
      e.x += vx * sp * dt;
      e.y += vy * sp * dt;
      e.lastDx = vx; e.lastDy = vy;
      const pad = e.r * 0.7 + 8;
      e.x = clamp(e.x, ARENA.x + pad, ARENA.x + ARENA.w - pad);
      e.y = clamp(e.y, ARENA.y + pad, ARENA.y + ARENA.h - pad);
      // 绕开掩体：碰到圆形掩体后沿切线滑行，而不是原地顶墙。
      for (const ob of this.obstacles) {
        if (ob.dead) continue;
        // 雾伞灵与瞬影蛾是漂浮/闪现类敌人，可越过掩体。
        if (e.ability === 'drift' || e.ability === 'blink') continue;
        const ox = e.x - ob.x, oy = e.y - ob.y;
        const od = Math.hypot(ox, oy) || 0.001;
        const md = ob.r * 0.88 + e.r * 0.78;
        if (od < md) {
          const nx = ox / od, ny = oy / od;
          e.x = ob.x + nx * md;
          e.y = ob.y + ny * md;
          if (e.elite) this.damageObstacle(ob, ob.maxHp * 0.11 * dt + e.dmg * 0.45 * dt, e.name);
          else if (e.kind === 'bomber') this.damageObstacle(ob, ob.maxHp * 0.045 * dt, e.name);
          const tx = -ny, ty = nx;
          const sign = (tx * vx + ty * vy) >= 0 ? 1 : -1;
          const slide = sp * dt * 0.95 * sign;
          e.x += tx * slide; e.y += ty * slide;
          e.x = clamp(e.x, ARENA.x + pad, ARENA.x + ARENA.w - pad);
          e.y = clamp(e.y, ARENA.y + pad, ARENA.y + ARENA.h - pad);
        }
      }
      // 轻柔的分离力，避免小怪全部重叠成一个点。
      if (!e.boss) {
        for (const o of this.enemies) {
          if (o === e || o.dead || o.spawnT > 0 || o.boss) continue;
          const ox = e.x - o.x, oy = e.y - o.y;
          const md = (e.r + o.r) * 0.72;
          if (Math.abs(ox) > md || Math.abs(oy) > md) continue;
          const d2 = ox * ox + oy * oy;
          if (d2 > 0.01 && d2 < md * md) {
            const d = Math.sqrt(d2), push = (md - d) * 0.22;
            e.x += ox / d * push; e.y += oy / d * push;
          }
        }
      }
    }

    updateBoss(e, dt) {
      const run = this.run, p = this.getCoopTarget(e.x, e.y);
      const rate = B.enemyRateMult(run.wave);
      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const overtime = Math.max(0, run.waveTime - run.waveDuration);
      if (!e.enraged && overtime > 0) {
        e.enraged = true;
        e.attackTimer = Math.min(e.attackTimer, 0.5);
        e.summonTimer = 0.8;
        this.shake = Math.max(this.shake, 12);
        this.addFxRing(e.x, e.y, e.r, e.r + 110, 0.55, '#ff8976');
        B.audio.sfx('boss');
      }
      if (e.enraged) {
        // 狂暴阶段持续召唤小怪，直到被击败。
        e.summonTimer = (e.summonTimer || 0) - dt;
        if (e.summonTimer <= 0) {
          e.summonTimer = 4.5;
          this.summonAdds(e, 3);
        }
      }
      if (e.variant) {
        e.variantTimer = (e.variantTimer == null ? 6.2 : e.variantTimer) - dt;
        if (e.variantTimer <= 0) {
          e.variantTimer = Math.max(4.2, (e.variant.interval || 8.5) / rate);
          this.triggerBossVariant(e);
          if (this.state !== 'wave') return;
        }
      }
      if (e.castT > 0) {
        e.castT -= dt;
        if (e.castT <= 0) {
          e.castT = 0;
          this.bossCast(e);
        }
        return;
      }
      const phase = e.phase || 1;
      const sp = e.speed * (e.slowTime > 0 ? e.slowFactor : 1) * (e.enraged ? 1.28 : 1) * (1 + Math.min(1.9, overtime * 0.055)) * (e.kind === 'boss_final' ? (phase >= 3 ? 1.22 : (phase === 2 ? 1.1 : 1)) : 1);
      if (dist > 140) {
        e.x += dx / dist * sp * dt;
        e.y += dy / dist * sp * dt;
      }
      const pad = e.r * 0.68;
      e.x = clamp(e.x, ARENA.x + pad, ARENA.x + ARENA.w - pad);
      e.y = clamp(e.y, ARENA.y + pad, ARENA.y + ARENA.h - pad);
      // 首领不会被普通掩体挡住，靠近后会直接碾碎它们。
      for (const ob of this.obstacles) {
        if (ob.dead) continue;
        if (Math.hypot(e.x - ob.x, e.y - ob.y) < e.r * 0.72 + ob.r * 0.9) {
          this.shatterObstacle(ob, e);
        }
      }
      e.attackTimer -= dt;
      if (e.attackTimer <= 0) {
        e.castType = (e.kind === 'boss_final' || e.kind === 'boss_cinder_rhino') ? (e.castCount % 2 === 0 ? 'ring' : 'fan') : 'ring';
        e.castT = e.kind === 'boss_final' ? (phase >= 3 ? 0.46 : 0.62) : 0.75;
        e.castCount++;
        e.attackTimer = Math.max(1.0, (e.kind === 'boss_final' ? (phase >= 3 ? 1.65 : (phase === 2 ? 1.9 : 2.15)) : 2.75) * (e.enraged ? 0.7 : 1) / rate);
      }
    }

    triggerBossVariant(e) {
      if (!e || !e.variant) return;
      const ev = B.MAP_EVENTS[e.variantId] || this.getMapEvent();
      const v = e.variant;
      if (v.kind === 'summon') {
        this.summonAdds(e, v.count || 2);
      } else {
        this.spawnHazardZones(ev, v.count || Math.max(2, Math.floor(ev.count * 0.6)), { boss: true });
      }
      this.addFxRing(e.x, e.y, e.r * 0.85, e.r + 135, 0.5, ev.color || '#ffd6a1');
      this.addFloatText(e.x, e.y - e.r - 26, `${v.name} · ${ev.name}`, ev.color || '#ffd6a1', 19);
      this.shake = Math.max(this.shake, 4);
      B.audio.sfx('hazard');
    }

    bossCast(e) {
      const run = this.run, p = this.getCoopTarget(e.x, e.y);
      const ang = Math.atan2(p.y - e.y, p.x - e.x);
      const color = e.def.color;
      const dmg = e.dmg * 0.5;
      const phase = e.phase || 1;
      if (e.kind === 'boss_mother_umbrella') {
        // 菌母：外圈孢子弹幕 + 内圈慢弹
        for (let i = 0; i < 14; i++) this.fireEnemyBullet(e.x, e.y, i * TAU / 14 + e.castCount * 0.2, 195, dmg * 0.9, color, 9);
        for (let i = 0; i < 8; i++) this.fireEnemyBullet(e.x, e.y, i * TAU / 8 - e.castCount * 0.25, 145, dmg * 0.75, '#d9ff91', 8);
        if (e.castCount % 3 === 0) this.summonAdds(e, 2);
      } else if (e.kind === 'boss_cinder_rhino') {
        // 熔核巨犀：交替扇形冲锋弹与震地环
        if (e.castCount % 2 === 0) {
          for (let i = -3; i <= 3; i++) this.fireEnemyBullet(e.x, e.y, ang + i * 0.14, 320, dmg, color, 9);
        } else {
          for (let i = 0; i < 12; i++) this.fireEnemyBullet(e.x, e.y, i * TAU / 12 + e.castCount * 0.24, 215, dmg, '#ffbd6d', 9);
        }
        if (e.castCount % 4 === 0) this.summonAdds(e, 2);
      } else if (e.kind === 'boss_mirage_mother') {
        // 镜湖蜃母：交错水刃环
        for (let i = 0; i < 12; i++) this.fireEnemyBullet(e.x, e.y, i * TAU / 12 + e.castCount * 0.2, 225, dmg * 0.9, color, 8);
        for (let i = 0; i < 12; i++) this.fireEnemyBullet(e.x, e.y, i * TAU / 12 - e.castCount * 0.2, 175, dmg * 0.72, '#c9a5ff', 7);
        if (e.castCount % 3 === 0) this.summonAdds(e, 2);
      } else if (e.kind === 'boss_star_moth') {
        // 星蚀天蛾：星尘扇 + 六角星环
        for (let i = -3; i <= 3; i++) this.fireEnemyBullet(e.x, e.y, ang + i * 0.13, 315, dmg * 0.9, color, 9);
        for (let i = 0; i < 6; i++) this.fireEnemyBullet(e.x, e.y, i * TAU / 6 + e.castCount * 0.3, 190, dmg * 0.8, '#bde8ff', 8);
        if (e.castCount % 3 === 0) this.summonAdds(e, 2);
      } else {
        const count = e.kind === 'boss_final' ? (e.enraged ? 20 : (phase >= 3 ? 22 : (phase === 2 ? 18 : 16))) : 12;
        if (e.castType === 'fan') {
          const fan = phase >= 3 ? 4 : 2;
          for (let i = -fan; i <= fan; i++) this.fireEnemyBullet(e.x, e.y, ang + i * 0.17, 305, dmg, color, 9);
        } else {
          for (let i = 0; i < count; i++) {
            const a = ang + i * TAU / count + e.castCount * 0.27;
            this.fireEnemyBullet(e.x, e.y, a, e.kind === 'boss_final' ? 235 : 212, dmg, color, 9);
          }
          if (e.enraged || (e.kind === 'boss_final' && phase >= 2)) {
            const n2 = Math.floor(count / 2);
            for (let i = 0; i < n2; i++) {
              const a = ang + i * TAU / n2 + e.castCount * 0.31;
              this.fireEnemyBullet(e.x, e.y, a, 170, dmg, '#ffb26f', 8);
            }
          }
        }
        if (e.castCount % 3 === 0) this.summonAdds(e, e.kind === 'boss_final' ? 3 : 2);
      }
      this.addFxRing(e.x, e.y, e.r * 0.85, e.r + 66, 0.36, color);
      this.shake = Math.max(this.shake, 4);
    }

    summonAdds(e, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const d = e.r + rand(24, 56);
        const x = clamp(e.x + Math.cos(a) * d, ARENA.x + 36, ARENA.x + ARENA.w - 36);
        const y = clamp(e.y + Math.sin(a) * d, ARENA.y + 36, ARENA.y + ARENA.h - 36);
        const kind = Math.random() < 0.55 ? 'crawler' : 'hopper';
        this.spawnEnemy(kind, x, y, { spawnT: 0.45 });
        this.addFxRing(x, y, 8, 30, 0.28, '#d491ff');
      }
    }

    fireEnemyBullet(x, y, angle, speed, dmg, color, r) {
      this.eProjectiles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        r: r || 8, dmg, color: color || '#ff876f', life: 6.5, age: 0,
        seed: Math.random() * 10
      });
    }

    updateEnemyProjectiles(dt) {
      const p = this.run.player;
      for (let i = this.eProjectiles.length - 1; i >= 0; i--) {
        const b = this.eProjectiles[i];
        b.age += dt;
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.life <= 0 || b.x < ARENA.x - 40 || b.x > ARENA.x + ARENA.w + 40 || b.y < ARENA.y - 40 || b.y > ARENA.y + ARENA.h + 40) {
          this.eProjectiles.splice(i, 1);
          continue;
        }
        let blockedBy = null;
        for (const ob of this.obstacles) {
          if (ob.dead) continue;
          const bx = b.x - ob.x, by = b.y - ob.y;
          const br = ob.r * 0.87 + b.r * 0.8;
          if (bx * bx + by * by < br * br) { blockedBy = ob; break; }
        }
        if (blockedBy) {
          this.addBurst(b.x, b.y, 3, b.color || '#ff9b85', 85);
          this.fx.push({ type: 'ring', x: b.x, y: b.y, r0: 4, r1: 22, life: 0.18, maxLife: 0.18, color: b.color || '#ff9b85' });
          this.damageObstacle(blockedBy, Math.max(0.8, b.dmg * 0.75), '虫群弹幕');
          this.eProjectiles.splice(i, 1);
          continue;
        }
        let hitP1 = false;
        if (this.run.invuln <= 0) {
          const dx = p.x - b.x, dy = p.y - b.y, rr = p.r + b.r - 2;
          if (dx * dx + dy * dy < rr * rr) {
            hitP1 = true;
            this.damagePlayer(b.dmg, b);
            this.eProjectiles.splice(i, 1);
            if (this.run.dead || this.state !== 'wave') return;
          }
        }
        const ally = this.run.ally;
        if (!hitP1 && ally && !ally.downed && (this.run.mode === 'coop') && (ally.invuln || 0) <= 0) {
          const adx = ally.x - b.x, ady = ally.y - b.y, arr = ally.r + b.r - 2;
          if (adx * adx + ady * ady < arr * arr) {
            this.damageAlly(b.dmg, b);
            this.eProjectiles.splice(i, 1);
            if (this.state !== 'wave') return;
          }
        }
      }
    }

    /* ---------------- 受伤与结束 ---------------- */
    damagePlayer(amount, source) {
      const run = this.run;
      if (!run || run.dead || this.state !== 'wave' || run.invuln > 0) return false;
      const p = run.player;
      if (source && this.eProjectiles && this.eProjectiles.includes(source) && run.inventory) {
        const shield = run.inventory.find(w => w.id === 'mirror_shield');
        if (shield) {
          amount *= Math.max(0.62, 0.82 - (shield.tier || 0) * 0.05);
          this.addFxRing(p.x, p.y, 14, 38, 0.22, '#baf6ef');
        }
      }
      const dodgeBonus = (run.character && run.character.skill && run.character.skill.id === 'ying' && (run.skillBuffTime || 0) > 0) ? 0.35 : 0;
      const dodge = Math.min(0.75, (run.stats.dodge || 0) / 100 + dodgeBonus);
      if (Math.random() < dodge) {
        run.invuln = 0.3;
        run.firetailTime = 2;
        this.addFloatText(p.x, p.y - 34, '闪避', '#cfdbff', 24);
        this.addFxRing(p.x, p.y, 16, 44, 0.25, '#cfdbff');
        B.audio.sfx('dodge');
        return false;
      }
      let armor = run.stats.armor || 0;
      if (run.character && run.character.trait && run.character.trait.id === 'ironhide') {
        armor += Math.min(6, Math.floor(Math.max(0, 1 - run.hp / Math.max(1, run.maxHp)) / 0.2) * 2);
      }
      const reduction = Math.min(0.75, Math.max(0, armor) / (Math.max(0, armor) + 28));
      let dmg = Math.max(1, Math.round(amount * (1 - reduction)));
      if ((run.skillGuardTime || 0) > 0) dmg = Math.max(1, Math.round(dmg * (run.skillGuardFactor || 1)));
      let absorbed = 0;
      if (run.shield > 0) {
        absorbed = Math.min(run.shield, dmg);
        run.shield = Math.max(0, run.shield - absorbed);
        dmg -= absorbed;
        if (absorbed > 0) {
          this.addFxRing(p.x, p.y, 16, 46, 0.24, '#bff4ff');
          this.addFloatText(p.x, p.y - 34, `护膜 -${B.fmtHp(absorbed)}`, '#bff4ff', 19);
          if (run.shield <= 0) { run.shield = 0; run.shieldTime = 0; }
        }
      }
      if (dmg <= 0) {
        run.invuln = 0.7;
        this.hurtFlash = Math.max(this.hurtFlash, 0.35);
        B.audio.sfx('impact_blocked');
        return true;
      }
      run.hp -= dmg;
      run.invuln = 0.7;
      this.hurtFlash = 1;
      if (run.hp > 0 && run.character && run.character.trait && run.character.trait.id === 'lotus' && (run.traitCd || 0) <= 0) {
        run.traitCd = 8;
        this.zones.push({
          type: 'lotus', x: p.x, y: p.y, r: 140, life: 3, maxLife: 3,
          tick: 0, heal: 1.5, slowFactor: 0.80, color: '#8fe3cc', seed: Math.random() * 10
        });
        this.addFxRing(p.x, p.y, 14, 140, 0.5, '#b9f6e1');
        this.addFloatText(p.x, p.y - 52, '莲叶泽', '#b9f6e1', 19);
      }
      this.shake = Math.max(this.shake, 9);
      p.hitFlash = 1;
      this.addFloatText(p.x + rand(-6, 6), p.y - 34, `-${B.fmtHp(dmg)}`, '#ff90a5', 27);
      this.addBurst(p.x, p.y - 4, 7, '#ff7f98', 150);
      B.audio.sfx('hurt');
      if (run.hp > 0 && run.mechanics && run.mechanics.backlash && (run.mechanicCd ? (run.mechanicCd.backlash || 0) : 0) <= 0) {
        if (!run.mechanicReady) run.mechanicReady = { backlash: 0 };
        run.mechanicReady.backlash = 1.0;
        this.addFxRing(p.x, p.y, 12, 34, 0.26, '#ff9e9e');
      }
      if (run.items.includes('thorn_mail')) this.thornNova(dmg);
      if (run.hp <= 0) {
        const emberIndex = run.items.indexOf('revive_ember');
        if (emberIndex >= 0) {
          // 回生火种：消耗自身并重燃，移除后重新计算一次面板。
          run.items.splice(emberIndex, 1);
          this.recalcStats(false);
          run.invuln = 2.2;
          run.hp = Math.max(1, Math.ceil(run.maxHp * 0.4));
          this.eProjectiles = [];
          this.addFxRing(p.x, p.y, 20, 220, 0.9, '#ffb469');
          this.addBurst(p.x, p.y, 36, '#ffd27a', 260);
          this.shake = Math.max(this.shake, 15);
          this.explodeArea(p.x, p.y, 175, Math.max(16, run.maxHp * 0.35), {
            color: '#ffb36b', knockback: 170, critChance: 0.08, critMult: 1.5, weaponId: 'revive_ember'
          });
          if (this.cb.onBanner) this.cb.onBanner('回生火种', '余烬重燃 · 以 40% 生命重生', 'clear');
          B.audio.sfx('levelup');
          return true;
        }
        if (run.mode === 'guard' && run.guard && !run.guard.playerRevivedThisWave) {
          // 守卫模式的失败核心是灵种：每波第一次倒下，灵种会献出 6% 生命让芽斗士重燃。
          run.guard.playerRevivedThisWave = true;
          run.hp = Math.max(1, Math.ceil(run.maxHp * 0.5));
          run.invuln = 2.4;
          p.x = B.GUARD.center.x; p.y = B.GUARD.center.y + 126; p.vx = p.vy = 0;
          this.eProjectiles = [];
          this.addFxRing(p.x, p.y, 20, 190, 0.8, '#ffe6a0');
          this.addBurst(p.x, p.y, 24, '#ffe6a0', 230);
          this.shake = Math.max(this.shake, 12);
          if (this.cb.onBanner) this.cb.onBanner('灵种庇护', '灵种献出 6% 生命 · 芽斗士以 50% 生命重燃（每波一次）', 'clear');
          this.damageGuardCore(Math.ceil(run.guard.core.maxHp * 0.06), null);
          B.audio.sfx('levelup');
          return true;
        }
        if (run.mode === 'coop' && run.ally && !run.ally.downed) {
          // v4.19 本地双人：P2 尚能动时会挡下致命伤害并倒地，给 P1 一次续战机会。
          run.hp = Math.max(1, Math.ceil(run.maxHp * .35));
          run.invuln = 2.4;
          this.downAlly();
          this.addFxRing(p.x, p.y, 20, 120, .55, '#fff0a8');
          if (this.cb.onBanner) this.cb.onBanner('P2 献身护主', 'P1 以 35% 生命继续 · P2 倒地，可靠近唤醒或等15秒复苏', 'danger');
          return true;
        }
        run.hp = 0;
        run.dead = true;
        this.addBurst(p.x, p.y, 30, run.character.palette.light, 220);
        this.shake = 20;
        this.endRun('defeat');
      }
      return true;
    }

    thornNova(hitDmg) {
      const run = this.run, p = run.player;
      const radius = 142;
      this.fx.push({ type: 'explosion', x: p.x, y: p.y, r: radius, life: 0.38, maxLife: 0.38, width: 11, color: '#ff9bb6' });
      this.addFxRing(p.x, p.y, 16, radius, 0.4, '#ffc2d0');
      this.addBurst(p.x, p.y, 10, '#ff9bb6', 190);
      this.shake = Math.max(this.shake, 6);
      B.audio.sfx('explode');
      const base = 18 + (run.maxHp * 0.12) + (hitDmg || 0) * 1.3;
      for (const e of this.enemies) {
        if (e.dead || e.spawnT > 0) continue;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
        if (d > radius + e.r * 0.5) continue;
        this.hitEnemy(e, base * (1 + (run.stats.damage || 0) / 100), {
          critChance: 0.1, critMult: 1.5 + (run.stats.critDmg || 0) / 100,
          knockback: 120, dirx: dx / d, diry: dy / d, source: 'thorn_mail'
        });
        if (this.state !== 'wave') return;
      }
    }

    retryWave() {
      const current = this.run;
      if (!current || this.state !== 'end' || current.result !== 'defeat' || !this.retrySnapshot) return false;
      let snap;
      try { snap = JSON.parse(this.retrySnapshot); } catch (err) { return false; }
      snap.retryCount = (snap.retryCount || 0) + 1;
      snap.hp = snap.maxHp; snap.dead = false; snap.result = null; snap.recorded = false; snap.guardStars = 0;
      this.run = snap;
      this.shop = null; this.boss = null; this.enemies = []; this.eProjectiles = []; this.projectiles = [];
      this.pickups = []; this.zones = []; this.hazards = []; this.guardGems = []; this.obstacles = [];
      this.fx = []; this.floatTexts = []; this.particles = []; this.keys = Object.create(null);
      this.shake = 0; this.hurtFlash = 0; this.hitStop = 0; this.hitStopCd = 0; this.levelFlash = 0; this.overlayReturn = 'wave';
      this.biome = snap.mode === 'guard' ? B.GUARD.mapId : snap.mapId;
      if (snap.mode === 'guard') this.beginGuardWave();
      else this.beginWave();
      return true;
    }

    endRun(result) {
      const run = this.run;
      if (!run) return;
      if (this.state === 'end') return;
      run.result = result;
      this.finalizeRun(result);
      this.keys = Object.create(null);
      this.boss = null;
      this.setState('end');
      B.audio.sfx(result === 'victory' ? 'win' : 'lose');
    }

    /* ---------------- 粒子与飘字 ---------------- */
    addFxRing(x, y, r0, r1, life, color, extra) {
      this.fx.push(Object.assign({ type: 'ring', x, y, r0, r1, life, maxLife: life, color: color || '#ffffff' }, extra || {}));
    }

    addBurst(x, y, count, color, speed) {
      if (this.particles.length > 430) return;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU, sp = rand(0.25, 1) * (speed || 120);
        const life = rand(0.22, 0.55);
        this.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 12,
          life, maxLife: life, size: rand(1.8, 4.4), color, drag: 2.2, glow: i % 3 === 0
        });
      }
      if (this.particles.length > 460) this.particles.splice(0, this.particles.length - 460);
    }

    addFloatText(x, y, text, color, size) {
      if (this.floatTexts.length > 90) this.floatTexts.shift();
      this.floatTexts.push({
        x, y, text, color: color || '#fff', size: size || 18,
        life: 0.75, maxLife: 0.75, vy: -44, vx: rand(-8, 8)
      });
    }

    updateParticles(dt) {
      for (const p of this.particles) {
        p.life -= dt;
        const fr = Math.pow(0.05, dt * (p.drag || 1));
        p.vx *= fr; p.vy *= fr; p.vy += 30 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      if (this.particles.length) this.particles = this.particles.filter(p => p.life > 0);
    }

    updateFx(dt) {
      for (const f of this.fx) f.life -= dt;
      if (this.fx.length) this.fx = this.fx.filter(f => f.life > 0);
    }

    updateFloatTexts(dt) {
      for (const f of this.floatTexts) {
        f.life -= dt;
        f.y += f.vy * dt;
        f.x += f.vx * dt;
        f.vy *= Math.pow(0.12, dt);
      }
      if (this.floatTexts.length) this.floatTexts = this.floatTexts.filter(f => f.life > 0);
    }
  }

  B.Game = Game;
  B.ARENA = ARENA;
  B.W = W;
  B.H = H;
  B.TAU = TAU;
  B.WEAPON_BY_ID = WEAPON_BY_ID;
  B.ITEM_BY_ID = ITEM_BY_ID;
  B.CHAR_BY_ID = CHAR_BY_ID;
  B.DIFF_BY_ID = DIFF_BY_ID;
  B.helpers = { clamp, lerp, rand, randInt, angleDiff, weightedPick, shuffle, xpForLevel };
})(window.BUD);
