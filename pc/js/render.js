/* 《芽斗士：萤野狂潮》 — Canvas 画面绘制（原创程序化美术） */
(function (B) {
  'use strict';
  const W = B.W, H = B.H, ARENA = B.ARENA, TAU = B.TAU;
  const { clamp, lerp, rand } = B.helpers;
  const COVER_TOP = {
    giant_mushroom: 1.42, glow_shroom: 1.42, mossy_rock: 1.1, hollow_log: 0.86,
    crystal_cluster: 2.45, basalt_spire: 2.9, charred_stump: 1.08, pavilion: 1.82,
    stone_lantern: 1.9, willow: 1.98, broken_column: 2.12, star_arch: 1.98
  };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeOutBack(t) { t = clamp(t, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function hexRgb(hex) {
    if (typeof hex !== 'string') return [255, 255, 255];
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    if (isNaN(n)) return [255, 255, 255];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) { const c = hexRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
  function roundRectPath(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  function ellipse(g, x, y, rx, ry) {
    g.beginPath();
    g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU);
  }
  function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0.01, r), 0, TAU); }
  function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  function leafPath(g, bx, by, len, width, angle) {
    g.save();
    g.translate(bx, by);
    g.rotate(angle);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.25, -width, len * 0.78, -width, len, 0);
    g.bezierCurveTo(len * 0.78, width, len * 0.25, width, 0, 0);
    g.closePath();
    g.restore();
  }
  function drawLeaf(g, bx, by, len, width, angle, fill, stroke, sw) {
    leafPath(g, bx, by, len, width, angle);
    g.fillStyle = fill; g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = sw || 2; g.stroke(); }
  }
  // 预先绘制一次柔光贴图，之后用 drawImage 缩放复用。
  // 这比每帧创建大量径向渐变快得多，在集成显卡上也能保持流畅。
  const glowCache = new Map();
  function getGlowSprite(color) {
    let c = glowCache.get(color);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = 96; c.height = 96;
    const sg = c.getContext('2d');
    const grd = sg.createRadialGradient(48, 48, 0, 48, 48, 48);
    grd.addColorStop(0, rgba(color, 1));
    grd.addColorStop(0.45, rgba(color, 0.45));
    grd.addColorStop(1, rgba(color, 0));
    sg.fillStyle = grd;
    sg.fillRect(0, 0, 96, 96);
    glowCache.set(color, c);
    return c;
  }
  function glow(g, x, y, r, color, alpha) {
    const sp = getGlowSprite(color);
    const prev = g.globalAlpha;
    g.globalAlpha = prev * clamp(alpha, 0, 1);
    g.drawImage(sp, x - r, y - r, r * 2, r * 2);
    g.globalAlpha = prev;
  }

  function gazeToTarget(game, e) {
    const run = game && game.run;
    const p = run && (game.getCoopTarget ? game.getCoopTarget(e.x, e.y) : run.player);
    if (!p) return { x: 0, y: 0 };
    const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (d < 12 || d > 650) return { x: 0, y: 0 };
    return { x: dx / d, y: dy / d };
  }

  Object.assign(B.Game.prototype, {

    /* =========================================================
     *  资源缓存
     * ========================================================= */
    preloadWeaponImages() {
      for (const w of B.WEAPONS) {
        try {
          const img = new Image();
          // 独立 SVG 作为 data URI 载入 <img> 时必须带 xmlns，否则会被浏览器当作空图。
          const svg = String(B.WEAPON_ICONS[w.id] || '').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
          this.weaponImages[w.id] = img;
        } catch (err) { /* ignore */ }
      }
    },

    makeFireflies() {
      const rng = mulberry32(73417);
      const arr = [];
      for (let i = 0; i < 54; i++) {
        arr.push({
          x: 55 + rng() * (W - 110), y: 90 + rng() * (H - 120),
          ph: rng() * TAU, sp: 0.3 + rng() * 0.95, r: 1.1 + rng() * 1.7,
          ax: 14 + rng() * 42, ay: 10 + rng() * 28
        });
      }
      return arr;
    },

    getGroundCanvas(biomeKey) {
      const cacheScale = Math.max(1, Math.min(2, this.dpr || 1));
      const cacheKey = biomeKey + '@' + Math.round(cacheScale * 100);
      if (this.groundCache[cacheKey]) return this.groundCache[cacheKey];
      const c = document.createElement('canvas');
      c.width = Math.round(W * cacheScale); c.height = Math.round(H * cacheScale);
      const g = c.getContext('2d');
      g.scale(cacheScale, cacheScale);
      const pal = B.BIOMES[biomeKey];
      const groundSeeds = { meadow: 202601, grove: 202602, ember: 202603, lake: 204401, sky: 205502, sanctum: 202707 };
      const rng = mulberry32(groundSeeds[biomeKey] || 202601);
      if (biomeKey === 'lake') {
        this.renderLakeGround(g, pal, rng);
        this.groundCache[cacheKey] = c;
        return c;
      }
      if (biomeKey === 'sky') {
        this.renderSkyGround(g, pal, rng);
        this.groundCache[cacheKey] = c;
        return c;
      }
      if (biomeKey === 'sanctum') {
        this.renderSanctumGround(g, pal, rng);
        this.groundCache[cacheKey] = c;
        return c;
      }
      const base = g.createLinearGradient(0, 0, 0, H);
      base.addColorStop(0, pal.top); base.addColorStop(0.55, pal.bottom); base.addColorStop(1, '#050d12');
      g.fillStyle = base; g.fillRect(0, 0, W, H);

      // 大块柔和的地衣光斑
      for (let i = 0; i < 14; i++) {
        const x = rng() * W, y = rng() * H, r = 120 + rng() * 260;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, rgba(pal.glow, 0.04 + rng() * 0.035));
        gr.addColorStop(1, rgba(pal.glow, 0));
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }

      // 苔藓与草屑肌理
      for (let i = 0; i < 2200; i++) {
        const x = rng() * W, y = rng() * H;
        const kind = rng();
        g.globalAlpha = 0.04 + rng() * 0.12;
        if (kind < 0.42) {
          g.fillStyle = pal.moss;
          ellipse(g, x, y, 2 + rng() * 18, 1 + rng() * 5); g.fill();
        } else if (kind < 0.8) {
          g.strokeStyle = rng() < 0.6 ? pal.moss : pal.glow;
          g.lineWidth = 1 + rng() * 1.4;
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + (rng() - 0.5) * 6, y - 4 - rng() * 9, x + (rng() - 0.5) * 12, y - 6 - rng() * 13);
          g.stroke();
        } else {
          g.fillStyle = pal.glow;
          circle(g, x, y, 0.6 + rng() * 1.5); g.fill();
        }
      }
      g.globalAlpha = 1;

      // 模糊的树根与地貌纹路
      g.save();
      g.strokeStyle = pal.stone; g.globalAlpha = 0.15; g.lineWidth = 2.2; g.lineCap = 'round';
      for (let i = 0; i < 11; i++) {
        let x = 60 + rng() * (W - 120), y = 100 + rng() * (H - 140);
        g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 4; k++) {
          const nx = x + (rng() - 0.5) * 260, ny = y + (rng() - 0.5) * 160;
          g.quadraticCurveTo(x + (rng() - 0.5) * 90, y + (rng() - 0.5) * 90, nx, ny);
          x = nx; y = ny;
        }
        g.stroke();
      }
      g.restore();

      // 中央的古老叶脉符阵
      g.save();
      g.translate(W / 2, H / 2 + 10);
      g.strokeStyle = pal.line;
      g.globalAlpha = 0.095; g.lineWidth = 2.3;
      circle(g, 0, 0, 204); g.stroke();
      g.globalAlpha = 0.06; g.lineWidth = 1.5;
      circle(g, 0, 0, 174); g.stroke();
      circle(g, 0, 0, 128); g.stroke();
      g.setLineDash([4, 15]); g.globalAlpha = 0.14; g.lineWidth = 2;
      circle(g, 0, 0, 240); g.stroke();
      g.setLineDash([]);
      for (let i = 0; i < 16; i++) {
        g.save();
        g.rotate(i * TAU / 16);
        g.globalAlpha = 0.06 + (i % 2) * 0.025;
        leafPath(g, 0, -138, i % 2 === 0 ? 54 : 38, i % 2 === 0 ? 9 : 7, -Math.PI / 2);
        g.stroke();
        g.restore();
      }
      g.globalAlpha = 0.09;
      for (let i = 0; i < 8; i++) {
        g.save(); g.rotate(i * TAU / 8 + TAU / 16);
        g.beginPath(); g.moveTo(0, -22); g.lineTo(0, -118); g.stroke(); g.restore();
      }
      circle(g, 0, 0, 22); g.stroke();
      g.restore();

      // 场边的蘑菇、花朵与蕨叶
      const edgeSpots = [];
      for (let i = 0; i < 22; i++) {
        const side = i % 4;
        const t = (0.06 + rng() * 0.88);
        let x, y;
        if (side === 0) { x = ARENA.x + 32 + rng() * 16; y = ARENA.y + 58 + t * (ARENA.h - 102); }
        else if (side === 1) { x = ARENA.x + ARENA.w - 32 - rng() * 16; y = ARENA.y + 58 + t * (ARENA.h - 102); }
        else if (side === 2) { x = ARENA.x + 58 + t * (ARENA.w - 116); y = ARENA.y + 28 + rng() * 14; }
        else { x = ARENA.x + 58 + t * (ARENA.w - 116); y = ARENA.y + ARENA.h - 25 - rng() * 13; }
        edgeSpots.push({ x, y, type: rng() < 0.5 ? 'mushroom' : 'flower', s: 0.75 + rng() * 0.8, hue: i % 3 });
      }
      for (const s of edgeSpots) this.drawGroundPlant(g, pal, s.x, s.y, s.type, s.s, s.hue, rng);

      // 细碎落花
      for (let i = 0; i < 56; i++) {
        const x = ARENA.x + 70 + rng() * (ARENA.w - 140), y = ARENA.y + 70 + rng() * (ARENA.h - 140);
        g.fillStyle = i % 3 === 0 ? pal.glow : pal.stone;
        g.globalAlpha = 0.12 + rng() * 0.2;
        ellipse(g, x, y, 2 + rng() * 2, 1 + rng() * 1.3); g.fill();
      }
      g.globalAlpha = 1;

      // 边界：暗影、描边与荧光内线
      g.save();
      g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 26; g.shadowOffsetY = 7;
      roundRectPath(g, ARENA.x, ARENA.y, ARENA.w, ARENA.h, 76);
      g.fillStyle = 'rgba(0,0,0,.01)'; g.fill();
      g.restore();
      roundRectPath(g, ARENA.x, ARENA.y, ARENA.w, ARENA.h, 76);
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 22; g.stroke();
      g.strokeStyle = '#071412'; g.lineWidth = 9; g.stroke();
      g.strokeStyle = rgba(pal.line, 0.48); g.lineWidth = 2.6; g.stroke();
      roundRectPath(g, ARENA.x + 9, ARENA.y + 9, ARENA.w - 18, ARENA.h - 18, 68);
      g.strokeStyle = rgba(pal.glow, 0.15); g.lineWidth = 1.3; g.stroke();

      // 四角的叶形角饰
      for (const [cx, cy, rot] of [[ARENA.x + 70, ARENA.y + 70, -0.8], [ARENA.x + ARENA.w - 70, ARENA.y + 70, -2.35 + TAU / 2], [ARENA.x + 70, ARENA.y + ARENA.h - 70, 0.8], [ARENA.x + ARENA.w - 70, ARENA.y + ARENA.h - 70, 2.35]]) {
        g.save(); g.translate(cx, cy); g.rotate(rot);
        g.strokeStyle = rgba(pal.line, 0.35); g.fillStyle = rgba(pal.line, 0.07); g.lineWidth = 2;
        leafPath(g, 0, 0, 80, 21, 0); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(0, 0); g.lineTo(68, 0); g.stroke();
        g.restore();
      }

      // 暗角
      const vg = g.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 980);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(0.68, 'rgba(0,0,0,.10)');
      vg.addColorStop(1, 'rgba(0,0,0,.62)');
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
      this.groundCache[cacheKey] = c;
      return c;
    },

    drawGroundVignette(g) {
      const vg = g.createRadialGradient(W / 2, H / 2, 300, W / 2, H / 2, 980);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(0.68, 'rgba(0,0,0,.10)');
      vg.addColorStop(1, 'rgba(0,0,0,.62)');
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
    },

    drawGroundFrame(g, pal, cornerType) {
      g.save();
      g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 26; g.shadowOffsetY = 7;
      roundRectPath(g, ARENA.x, ARENA.y, ARENA.w, ARENA.h, 76);
      g.fillStyle = 'rgba(0,0,0,.01)'; g.fill();
      g.restore();
      roundRectPath(g, ARENA.x, ARENA.y, ARENA.w, ARENA.h, 76);
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 22; g.stroke();
      g.strokeStyle = '#071412'; g.lineWidth = 9; g.stroke();
      g.strokeStyle = rgba(pal.line, 0.50); g.lineWidth = 2.6; g.stroke();
      roundRectPath(g, ARENA.x + 9, ARENA.y + 9, ARENA.w - 18, ARENA.h - 18, 68);
      g.strokeStyle = rgba(pal.glow, 0.16); g.lineWidth = 1.3; g.stroke();
      const corners = [
        [ARENA.x + 72, ARENA.y + 72, 0.8], [ARENA.x + ARENA.w - 72, ARENA.y + 72, -0.8],
        [ARENA.x + 72, ARENA.y + ARENA.h - 72, -0.8], [ARENA.x + ARENA.w - 72, ARENA.y + ARENA.h - 72, 0.8]
      ];
      for (const [cx, cy, rot] of corners) {
        g.save(); g.translate(cx, cy); g.rotate(rot);
        g.strokeStyle = rgba(pal.line, 0.34); g.fillStyle = rgba(pal.line, 0.07); g.lineWidth = 2;
        if (cornerType === 'lotus') {
          for (let i = 0; i < 5; i++) {
            const a = -1.15 + i * 0.575;
            drawLeaf(g, 0, 12, 46 - Math.abs(i - 2) * 6, 9.5, a, rgba(pal.line, 0.055), rgba(pal.line, 0.31), 1.6);
          }
          g.fillStyle = rgba(pal.glow, 0.18); circle(g, 0, 12, 8); g.fill();
        } else if (cornerType === 'star') {
          for (const rr of [34, 48]) { g.globalAlpha = 0.5; circle(g, 0, 0, rr); g.stroke(); g.globalAlpha = 1; }
          g.fillStyle = rgba(pal.line, 0.09);
          g.beginPath();
          for (let i = 0; i < 8; i++) { const rr = i % 2 === 0 ? 23 : 7, a = i * Math.PI / 4 - Math.PI / 2; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          g.closePath(); g.fill(); g.stroke();
          g.beginPath(); g.ellipse(0, 0, 58, 20, 0.55, 0, TAU); g.stroke();
          circle(g, 50, -10, 3.2); g.fillStyle = rgba(pal.line, 0.3); g.fill();
        } else {
          g.save(); g.rotate(-1.6);
          leafPath(g, 0, 0, 80, 21, 0); g.fill(); g.stroke();
          g.beginPath(); g.moveTo(0, 0); g.lineTo(68, 0); g.stroke();
          g.restore();
        }
        g.restore();
      }
    },

    renderLakeGround(g, pal, rng) {
      const base = g.createLinearGradient(0, 0, 0, H);
      base.addColorStop(0, '#0e3945'); base.addColorStop(0.52, '#0c3544'); base.addColorStop(1, '#051827');
      g.fillStyle = base; g.fillRect(0, 0, W, H);
      // 月光倒影：纵向的柔光带与漂浮光斑
      g.save(); g.globalCompositeOperation = 'screen';
      for (let i = 0; i < 10; i++) {
        const x = 250 + rng() * 1100, y = 170 + rng() * 640, r = 130 + rng() * 230;
        glow(g, x, y, r, i % 3 === 0 ? '#d9fbff' : pal.glow, 0.045 + rng() * 0.04);
      }
      for (let i = 0; i < 22; i++) {
        const x = 180 + rng() * 1240, w = 5 + rng() * 24;
        const gr = g.createLinearGradient(0, 130, 0, 850);
        gr.addColorStop(0, rgba(pal.glow, 0)); gr.addColorStop(0.45, rgba(pal.glow, 0.025 + rng() * 0.04)); gr.addColorStop(1, rgba(pal.glow, 0));
        g.fillStyle = gr; g.fillRect(x - w / 2, 130, w, 720);
      }
      g.restore();
      // 细密水纹
      for (let i = 0; i < 280; i++) {
        const x = ARENA.x + 20 + rng() * (ARENA.w - 40), y = ARENA.y + 20 + rng() * (ARENA.h - 40);
        const rx = 9 + rng() * 46, ry = rx * (0.18 + rng() * 0.12);
        g.strokeStyle = i % 4 === 0 ? rgba('#e3fbff', 0.10 + rng() * 0.12) : rgba(pal.glow, 0.035 + rng() * 0.09);
        g.lineWidth = 0.8 + rng() * 1.2;
        g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.stroke();
        if (i % 5 === 0) { g.beginPath(); g.ellipse(x + rx * 0.6, y + ry * 0.5, rx * 0.42, ry * 0.55, 0, 0, TAU); g.stroke(); }
      }
      // 荷叶与莲花
      for (let i = 0; i < 36; i++) {
        const x = ARENA.x + 46 + rng() * (ARENA.w - 92), y = ARENA.y + 42 + rng() * (ARENA.h - 84);
        if (Math.hypot(x - 800, y - 480) < 175) continue;
        const r = 9 + rng() * 16;
        g.save(); g.translate(x, y); g.rotate(rng() * TAU); g.globalAlpha = 0.62 + rng() * 0.24;
        g.fillStyle = i % 3 === 0 ? '#276c68' : '#2c837a';
        g.strokeStyle = 'rgba(162,235,214,.28)'; g.lineWidth = 1.2;
        g.beginPath(); g.ellipse(0, 0, r, r * 0.62, 0, 0.25, TAU); g.lineTo(0, 0); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(200,250,230,.2)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 0.86, 0); g.stroke();
        if (i % 4 === 0) {
          g.fillStyle = 'rgba(255,180,198,.68)';
          for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; drawLeaf(g, 0, 0, r * 0.7, r * 0.23, a, k % 2 === 0 ? '#ffb7c8' : '#ffe1b6', null); }
          g.fillStyle = '#ffe48e'; circle(g, 0, 0, r * 0.14); g.fill();
        }
        g.restore();
      }
      // 中心：水中月台与莲纹阵
      g.save(); g.translate(W / 2, H / 2 + 10);
      g.strokeStyle = pal.line;
      for (const [rr, a, lw] of [[226, 0.09, 2.3], [196, 0.065, 1.6], [156, 0.06, 1.4], [104, 0.08, 2]]) {
        g.globalAlpha = a; g.lineWidth = lw; circle(g, 0, 0, rr); g.stroke();
      }
      g.globalAlpha = 0.11; g.lineWidth = 2;
      g.setLineDash([3, 13]); circle(g, 0, 0, 248); g.stroke(); g.setLineDash([]);
      for (let i = 0; i < 12; i++) {
        g.save(); g.rotate(i * TAU / 12);
        drawLeaf(g, 0, -128, i % 2 === 0 ? 58 : 43, i % 2 === 0 ? 13 : 9, -Math.PI / 2, rgba(pal.line, 0.035), rgba(pal.line, 0.14), 1.8);
        g.restore();
      }
      g.globalAlpha = 0.15; g.lineWidth = 2.2;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, 0, 112 - i * 24, 54 - i * 12, 0.12, 0.1, Math.PI - 0.1); g.stroke(); }
      g.globalAlpha = 0.12; circle(g, 0, 0, 24); g.stroke();
      g.restore();
      // 岸边芦苇
      for (let i = 0; i < 36; i++) {
        const side = i % 2;
        const x = side === 0 ? ARENA.x + 32 + rng() * 24 : ARENA.x + ARENA.w - 32 - rng() * 24;
        const y = ARENA.y + 120 + rng() * (ARENA.h - 240);
        g.strokeStyle = rgba('#6cc2b0', 0.26 + rng() * 0.25); g.lineWidth = 1.5 + rng() * 1.3; g.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          g.beginPath(); g.moveTo(x + k * 4, y); g.quadraticCurveTo(x + k * 7 + (side ? -10 : 10), y - 24 - rng() * 14, x + k * 8 + (side ? -16 : 16), y - 36 - rng() * 22); g.stroke();
        }
      }
      this.drawGroundFrame(g, pal, 'lotus');
      this.drawGroundVignette(g);
    },

    renderSkyGround(g, pal, rng) {
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#1c234d'); sky.addColorStop(0.5, '#141b3d'); sky.addColorStop(1, '#080d21');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      // 外层星海与云气
      for (let i = 0; i < 230; i++) {
        const x = rng() * W, y = rng() * H, r = 0.5 + rng() * 1.6;
        g.fillStyle = rgba(i % 5 === 0 ? '#ffdca9' : '#d7e5ff', 0.18 + rng() * 0.55);
        circle(g, x, y, r); g.fill();
        if (i % 29 === 0) {
          g.strokeStyle = 'rgba(255,225,178,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.moveTo(x, y - 7); g.lineTo(x, y + 7); g.stroke();
        }
      }
      g.save(); g.globalCompositeOperation = 'screen';
      for (let i = 0; i < 5; i++) {
        const x = 200 + i * 310 + rng() * 120, y = 180 + rng() * 540;
        glow(g, x, y, 230 + rng() * 150, i % 2 ? '#ffbd9e' : '#a68cff', 0.07 + rng() * 0.03);
      }
      g.restore();
      for (let i = 0; i < 20; i++) {
        const x = rng() * W, y = H - 30 - rng() * 120, w = 80 + rng() * 150;
        g.fillStyle = rgba(i % 2 ? '#c9c9f4' : '#e2cff3', 0.035 + rng() * 0.045);
        ellipse(g, x, y, w, w * 0.18, 0); g.fill();
      }
      // 浮空星台
      g.save(); roundRectPath(g, ARENA.x + 4, ARENA.y + 4, ARENA.w - 8, ARENA.h - 8, 74); g.clip();
      const floor = g.createLinearGradient(0, ARENA.y, 0, ARENA.y + ARENA.h);
      floor.addColorStop(0, '#30336e'); floor.addColorStop(0.45, '#212552'); floor.addColorStop(1, '#131735');
      g.fillStyle = floor; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 16; i++) {
        const x = ARENA.x + rng() * ARENA.w, y = ARENA.y + rng() * ARENA.h, r = 90 + rng() * 220;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, rgba(i % 3 === 0 ? '#ffcf9d' : pal.glow, 0.035 + rng() * 0.035)); gr.addColorStop(1, rgba(pal.glow, 0));
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // 星盘网格与星座
      g.save(); g.translate(W / 2, H / 2 + 8);
      g.strokeStyle = pal.line;
      for (const [rr, a, lw] of [[318, 0.08, 2], [270, 0.07, 1.5], [212, 0.10, 2.4], [146, 0.07, 1.3], [72, 0.10, 2]]) {
        g.globalAlpha = a; g.lineWidth = lw; circle(g, 0, 0, rr); g.stroke();
      }
      g.globalAlpha = 0.10; g.lineWidth = 1.6;
      for (let i = 0; i < 24; i++) { g.save(); g.rotate(i * TAU / 24); g.beginPath(); g.moveTo(0, -72); g.lineTo(0, -318); g.stroke(); g.restore(); }
      g.globalAlpha = 0.15; g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + TAU / 16, rr = i % 2 === 0 ? 192 : 74; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.closePath(); g.stroke();
      circle(g, 0, 0, 34); g.stroke();
      for (let i = 0; i < 28; i++) {
        const a = rng() * TAU, rr = 50 + rng() * 270;
        g.fillStyle = rgba('#ffe0a7', 0.22 + rng() * 0.4); circle(g, Math.cos(a) * rr, Math.sin(a) * rr, 1 + rng() * 1.8); g.fill();
      }
      g.globalAlpha = 0.14; g.strokeStyle = '#e3d6ff'; g.lineWidth = 1.4;
      for (let i = 0; i < 7; i++) {
        const a = rng() * TAU;
        g.beginPath(); g.ellipse(0, 0, 250 + rng() * 70, 120 + rng() * 90, a, 0.1, 2.8); g.stroke();
      }
      g.restore();
      // 散落云絮
      for (let i = 0; i < 28; i++) {
        const x = ARENA.x + 30 + rng() * (ARENA.w - 60), y = (i % 2 === 0 ? ARENA.y + 22 + rng() * 42 : ARENA.y + ARENA.h - 24 - rng() * 36);
        g.fillStyle = rgba(i % 3 === 0 ? '#ffd8d8' : '#d7d4ff', 0.035 + rng() * 0.06);
        ellipse(g, x, y, 45 + rng() * 80, 7 + rng() * 10); g.fill();
      }
      g.restore();
      this.drawGroundFrame(g, pal, 'star');
      this.drawGroundVignette(g);
    },

    renderSanctumGround(g, pal, rng) {
      const cx = B.GUARD.center.x, cy = B.GUARD.center.y;
      const base = g.createLinearGradient(0, 0, 0, H);
      base.addColorStop(0, '#0d303b'); base.addColorStop(0.5, '#0b2d3a'); base.addColorStop(1, '#061521');
      g.fillStyle = base; g.fillRect(0, 0, W, H);
      g.save(); g.globalCompositeOperation = 'screen';
      for (let i = 0; i < 10; i++) {
        const x = 220 + rng() * 1160, y = 170 + rng() * 640, r = 180 + rng() * 280;
        glow(g, x, y, r, i % 3 === 0 ? '#ffe8ad' : pal.glow, 0.035 + rng() * 0.035);
      }
      g.restore();
      // 星尘与石庭水光
      for (let i = 0; i < 360; i++) {
        const x = ARENA.x + rng() * ARENA.w, y = ARENA.y + rng() * ARENA.h;
        g.fillStyle = rgba(i % 5 === 0 ? '#ffe3a3' : '#b2f3ff', 0.08 + rng() * 0.35);
        circle(g, x, y, 0.6 + rng() * 1.6); g.fill();
      }
      for (let i = 0; i < 110; i++) {
        const x = ARENA.x + rng() * ARENA.w, y = ARENA.y + rng() * ARENA.h, rx = 14 + rng() * 50;
        g.strokeStyle = rgba(i % 3 === 0 ? '#ffe5a8' : pal.glow, 0.025 + rng() * 0.045);
        g.lineWidth = 1 + rng() * 1.2; g.beginPath(); g.ellipse(x, y, rx, rx * 0.24, -0.1, 0, TAU); g.stroke();
      }
      // 中央月桂石台：静态纹路，动态防线、灵种与塔会在其上描画。
      g.save(); g.translate(cx, cy);
      const dais = g.createRadialGradient(0, 0, 35, 0, 0, 356);
      dais.addColorStop(0, 'rgba(66,125,132,.52)'); dais.addColorStop(0.55, 'rgba(31,82,97,.44)'); dais.addColorStop(1, 'rgba(12,37,49,.05)');
      g.fillStyle = dais; circle(g, 0, 0, 356); g.fill();
      for (const [r, a, lw] of [[356, .30, 3], [340, .16, 1.4], [320, .20, 2.2], [286, .11, 1.4], [260, .14, 1.6], [212, .22, 2.4], [188, .10, 1.4], [164, .14, 1.5], [116, .24, 2.6], [98, .13, 1.4], [64, .22, 2.2]]) {
        g.strokeStyle = rgba(pal.line, a); g.lineWidth = lw;
        g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
      }
      g.strokeStyle = rgba(pal.line, .10); g.lineWidth = 1.3;
      for (let i = 0; i < 32; i++) {
        const a = i * TAU / 32;
        g.beginPath(); g.moveTo(Math.cos(a) * 66, Math.sin(a) * 66); g.lineTo(Math.cos(a) * (i % 4 === 0 ? 340 : 320), Math.sin(a) * (i % 4 === 0 ? 340 : 320)); g.stroke();
      }
      g.strokeStyle = rgba('#ffe1a0', .18); g.lineWidth = 2.2; g.setLineDash([7, 12]);
      circle(g, 0, 0, 273); g.stroke(); g.setLineDash([]);
      for (let i = 0; i < 8; i++) {
        g.save(); g.rotate(i * TAU / 8 + 0.15);
        drawLeaf(g, 0, -120, 46, 10, -Math.PI / 2, rgba(pal.line, 0.045), rgba(pal.line, 0.22), 1.5);
        drawLeaf(g, 0, -318, 30, 7, -Math.PI / 2, rgba(pal.line, 0.045), rgba(pal.line, 0.18), 1.2);
        g.restore();
      }
      // 四座城门的方向刻记
      for (const gate of B.GUARD.gates) {
        const a = Math.atan2(gate.y - cy, gate.x - cx), r0 = 326;
        const gx = Math.cos(a) * r0, gy = Math.sin(a) * r0;
        g.save(); g.translate(gx, gy); g.rotate(a);
        g.fillStyle = rgba(gate.color, 0.14); g.strokeStyle = rgba(gate.color, 0.6); g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(20, 0); g.lineTo(0, -15); g.lineTo(-22, 0); g.lineTo(0, 15); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = rgba(gate.color, 0.5); g.lineWidth = 1.7;
        g.beginPath(); g.moveTo(22, -12); g.lineTo(22, 12); g.moveTo(-4, -7); g.lineTo(9, 0); g.lineTo(-4, 7); g.stroke();
        g.restore();
      }
      g.restore();
      this.drawGroundFrame(g, pal, 'star');
      this.drawGroundVignette(g);
    },

    drawGroundPlant(g, pal, x, y, type, s, hue, rng) {
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      if (type === 'mushroom') {
        g.fillStyle = 'rgba(0,0,0,.28)';
        ellipse(g, 0, 4, 13, 4); g.fill();
        g.fillStyle = hue === 0 ? '#d7d0ae' : (hue === 1 ? '#c6b8e2' : '#e4bc99');
        g.strokeStyle = '#071412'; g.lineWidth = 2.2;
        roundRectPath(g, -3.5, -9, 7, 15, 3.5); g.fill(); g.stroke();
        g.fillStyle = hue === 0 ? rgbMix(pal.glow, '#ffffff', 0.1) : (hue === 1 ? '#8d76c3' : '#d17c69');
        g.beginPath(); g.ellipse(0, -9, 14, 8, 0, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = rgba('#ffffff', 0.34);
        circle(g, -5, -12, 1.8); g.fill(); circle(g, 4, -10, 1.3); g.fill();
      } else {
        g.strokeStyle = paletteLine(pal); g.globalAlpha = 0.75; g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, 5); g.quadraticCurveTo(2, -8, 0, -18); g.stroke();
        g.fillStyle = paletteFlower(hue); g.globalAlpha = 0.85;
        for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5 - Math.PI / 2;
          ellipse(g, Math.cos(a) * 5, -19 + Math.sin(a) * 5, 4.2, 3.2); g.fill();
        }
        g.fillStyle = '#ffe48c'; circle(g, 0, -19, 2.6); g.fill();
        drawLeaf(g, 0, -2, 14, 4.5, 0.45, pal.moss, rgba(pal.line, 0.33), 1.1);
        drawLeaf(g, 0, 1, 12, 4, 2.65, pal.moss, rgba(pal.line, 0.33), 1.1);
      }
      g.restore();
    },

    getVignette() {
      const cacheScale = Math.max(1, Math.min(2, this.dpr || 1));
      const cacheKey = 'vignette@' + Math.round(cacheScale * 100);
      if (this._vignetteCanvas && this._vignetteKey === cacheKey) return this._vignetteCanvas;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      c.width = Math.round(W * cacheScale); c.height = Math.round(H * cacheScale);
      const g = c.getContext('2d');
      g.scale(cacheScale, cacheScale);
      const vg = g.createRadialGradient(W / 2, H / 2, 360, W / 2, H / 2, 1010);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(0.72, 'rgba(0,0,0,.13)');
      vg.addColorStop(1, 'rgba(0,0,0,.55)');
      g.fillStyle = vg; g.fillRect(0, 0, W, H);
      this._vignetteCanvas = c;
      this._vignetteKey = cacheKey;
      return c;
    },

    buildHomeBg() {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      const rng = mulberry32(88123);
      let gr = g.createLinearGradient(0, 0, 300, H);
      gr.addColorStop(0, '#071922'); gr.addColorStop(0.55, '#0a242a'); gr.addColorStop(1, '#071315');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);

      // 月亮与暖色月晕
      let moon = g.createRadialGradient(1165, 330, 60, 1165, 330, 560);
      moon.addColorStop(0, 'rgba(255,233,164,.33)');
      moon.addColorStop(0.35, 'rgba(255,216,128,.13)');
      moon.addColorStop(1, 'rgba(255,216,128,0)');
      g.fillStyle = moon; g.fillRect(500, 0, 1200, 900);
      g.save();
      g.shadowColor = 'rgba(255,227,147,.7)'; g.shadowBlur = 50;
      g.fillStyle = '#ffe8a8'; circle(g, 1165, 330, 148); g.fill();
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(225,185,108,.22)';
      circle(g, 1108, 291, 27); g.fill(); circle(g, 1224, 372, 19); g.fill(); circle(g, 1190, 260, 13); g.fill(); circle(g, 1090, 355, 12); g.fill();
      g.fillStyle = 'rgba(255,248,212,.22)';
      circle(g, 1128, 350, 63); g.fill();
      g.restore();

      // 星星
      for (let i = 0; i < 120; i++) {
        const x = rng() * W, y = rng() * 610;
        const a = 0.15 + rng() * 0.55;
        g.fillStyle = `rgba(214,244,227,${a})`;
        const r = 0.5 + rng() * 1.5;
        circle(g, x, y, r); g.fill();
        if (rng() < 0.08) {
          g.strokeStyle = `rgba(255,241,190,${a * 0.7})`; g.lineWidth = 1;
          g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.moveTo(x, y - 5); g.lineTo(x, y + 5); g.stroke();
        }
      }

      // 远山与雾带
      const hill = (y0, color, amp, seed, alpha) => {
        const r = mulberry32(seed);
        g.beginPath(); g.moveTo(0, H);
        g.lineTo(0, y0);
        let x = 0, y = y0;
        while (x < W) {
          const nx = x + 140 + r() * 170;
          const ny = y0 + (r() - 0.5) * amp - 10;
          g.quadraticCurveTo((x + nx) / 2, y + (r() - 0.5) * amp, nx, ny);
          x = nx; y = ny;
        }
        g.lineTo(W, H); g.closePath();
        g.fillStyle = color; g.globalAlpha = alpha == null ? 1 : alpha; g.fill(); g.globalAlpha = 1;
      };
      hill(500, '#102f34', 90, 901, 0.88);
      hill(570, '#0c252b', 110, 902, 0.94);
      hill(650, '#081a1e', 100, 903, 1);
      gr = g.createLinearGradient(0, 520, 0, 780);
      gr.addColorStop(0, 'rgba(126,210,190,0)'); gr.addColorStop(0.55, 'rgba(120,204,194,.09)'); gr.addColorStop(1, 'rgba(7,20,23,0)');
      g.fillStyle = gr; g.fillRect(0, 500, W, 320);

      // 远处山脊上的蕨树与菌伞剪影
      g.save();
      g.strokeStyle = '#071619'; g.fillStyle = '#071619'; g.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        const x = 870 + rng() * 690, y = 630 + rng() * 65, s = 0.65 + rng() * 1.2;
        g.save(); g.translate(x, y); g.scale(s, s);
        g.lineWidth = 6;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-4, -45, 2, -92); g.stroke();
        for (let k = 0; k < 4; k++) {
          const yy = -30 - k * 16;
          drawLeaf(g, 0, yy, 31 - k * 4, 8, -0.38 - k * 0.04, '#071619');
          drawLeaf(g, 0, yy, 29 - k * 4, 7, Math.PI + 0.38 + k * 0.04, '#071619');
        }
        g.restore();
      }
      g.restore();

      // 近景草坡
      g.beginPath(); g.moveTo(0, H); g.lineTo(0, 740);
      g.bezierCurveTo(260, 680, 510, 780, 790, 746);
      g.bezierCurveTo(990, 720, 1060, 678, 1220, 696);
      g.bezierCurveTo(1390, 712, 1480, 680, 1600, 714);
      g.lineTo(1600, H); g.closePath();
      gr = g.createLinearGradient(0, 660, 0, H);
      gr.addColorStop(0, '#0b2720'); gr.addColorStop(1, '#051310');
      g.fillStyle = gr; g.fill();

      // 草坡上的花、石、蘑菇
      for (let i = 0; i < 80; i++) {
        const x = rng() * W, y = 735 + rng() * 130;
        this.drawGroundPlant(g, B.BIOMES.meadow, x, y, rng() < 0.38 ? 'mushroom' : 'flower', 0.75 + rng() * 0.9, Math.floor(rng() * 3), rng);
      }
      // 发光植物
      for (let i = 0; i < 22; i++) {
        const x = 850 + rng() * 730, y = 675 + rng() * 100;
        glow(g, x, y, 30 + rng() * 30, i % 3 === 0 ? '#ffe18d' : '#85f7d2', 0.15);
        g.fillStyle = '#ffe89a'; g.globalAlpha = 0.7;
        circle(g, x, y, 1.5 + rng() * 2); g.fill(); g.globalAlpha = 1;
      }
      // 前景长草
      g.strokeStyle = '#04100d'; g.lineCap = 'round';
      for (let i = 0; i < 90; i++) {
        const x = rng() * W, base = H - rng() * 30;
        const len = 30 + rng() * 80, lean = (rng() - 0.5) * 32;
        g.lineWidth = 2 + rng() * 3.5;
        g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + lean * 0.3, base - len * 0.5, x + lean, base - len); g.stroke();
      }
      // 左上角的暗角让 DOM 文案清晰
      let dark = g.createLinearGradient(0, 0, 830, 0);
      dark.addColorStop(0, 'rgba(3,13,17,.76)'); dark.addColorStop(0.55, 'rgba(3,13,17,.28)'); dark.addColorStop(1, 'rgba(3,13,17,0)');
      g.fillStyle = dark; g.fillRect(0, 0, 900, H);
      dark = g.createLinearGradient(0, H - 180, 0, H);
      dark.addColorStop(0, 'rgba(2,10,11,0)'); dark.addColorStop(1, 'rgba(2,10,11,.8)');
      g.fillStyle = dark; g.fillRect(0, H - 180, W, 180);
      return c;
    },

    /* =========================================================
     *  渲染入口：标题场景 / 战斗场景
     * ========================================================= */
    render() {
      const g = this.ctx;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, this.canvas.width, this.canvas.height);
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      if (this.state === 'home' || !this.run) {
        this.renderHomeScene(g);
      } else {
        this.renderArena(g);
      }
    },

    renderHomeScene(g) {
      if (!this.homeBgCanvas) this.homeBgCanvas = this.buildHomeBg();
      g.drawImage(this.homeBgCanvas, 0, 0);
      const t = this.time;

      // 缓缓飘动的光雾
      g.save();
      g.globalCompositeOperation = 'screen';
      for (let i = 0; i < 3; i++) {
        const x = 900 + i * 215 + Math.sin(t * 0.07 + i * 1.7) * 75;
        const y = 500 + i * 45 + Math.cos(t * 0.09 + i) * 34;
        glow(g, x, y, 290, i === 1 ? '#ffd88b' : '#6bf0d2', 0.055);
      }
      g.restore();

      // 萤火虫
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        const x = f.x + Math.sin(t * f.sp + f.ph) * f.ax;
        const y = f.y - 25 + Math.cos(t * f.sp * 0.76 + f.ph) * f.ay;
        const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.1 * f.sp + f.ph * 2));
        g.fillStyle = rgba('#ffe799', a * 0.15); circle(g, x, y, f.r * 4); g.fill();
        g.fillStyle = rgba('#fff2b4', a); circle(g, x, y, f.r); g.fill();
      }
      g.restore();

      // 主角身后的光
      const hx = 1150, hy = 588 + Math.sin(t * 1.45) * 5;
      g.save();
      g.globalCompositeOperation = 'screen';
      glow(g, hx, hy - 10, 280, '#ffe298', 0.14);
      g.restore();

      // 主角
      const ch = B.CHAR_BY_ID[this.homeHeroId] || B.CHARACTERS[0];
      // 脚下的土丘小径
      g.save();
      g.fillStyle = 'rgba(5,20,18,.6)'; ellipse(g, hx, hy + 66, 112, 23); g.fill();
      g.restore();
      this.drawHeroSprite(g, ch, hx, hy, 3.25, { gx: -0.48, gy: 0.05, home: true, time: t });

      // 右侧草丛里探头的小家伙
      g.save();
      g.globalAlpha = 0.58;
      g.translate(1390, 674); g.scale(.86, .86);
      g.fillStyle = 'rgba(0,0,0,.25)'; ellipse(g, 0, 15, 20, 7); g.fill();
      g.fillStyle = '#7e4c9e'; ellipse(g, 0, 0, 17, 16); g.fill();
      g.fillStyle = '#ffe27a'; circle(g, 6, -3, 3); g.fill();
      g.fillStyle = '#201024'; circle(g, 7, -3, 1.4); g.fill();
      g.restore();
      g.save();
      g.globalAlpha = 0.43;
      g.translate(1460, 700); g.scale(.7, .7);
      g.fillStyle = '#a95648'; ellipse(g, 0, 0, 16, 13); g.fill();
      g.fillStyle = '#ffd278'; circle(g, 5, -2, 2.6); g.fill();
      g.restore();

      // 底部慢飘的飞絮
      for (let i = 0; i < 18; i++) {
        const p = (t * (0.012 + (i % 5) * 0.003) + i * 0.087) % 1;
        const x = 760 + i * 49 + Math.sin(p * TAU * 2 + i) * 40;
        const y = H - p * 300 - 20;
        g.fillStyle = rgba(i % 3 === 0 ? '#d9fbad' : '#ffe4a0', 0.45 * (1 - p));
        g.save(); g.translate(x, y); g.rotate(p * 5 + i); drawLeaf(g, 0, 0, 9, 2.8, 0, g.fillStyle); g.restore();
      }
      g.fillStyle = 'rgba(0,0,0,0)';
    },

    renderArena(g) {
      const run = this.run;
      if (!run) return;
      const pal = B.BIOMES[this.biome];
      const wt = this.worldTime;
      const t = this.time;
      g.drawImage(this.getGroundCanvas(this.biome), 0, 0, W, H);
      this.drawBiomeLife(g, pal, wt);
      this.drawWorldThemeDetails(g, pal, wt);

      // 雾光（屏幕空间，不受震屏影响）
      g.save();
      g.globalCompositeOperation = 'screen';
      for (let i = 0; i < 4; i++) {
        const x = 260 + i * 350 + Math.sin(t * 0.055 + i * 1.2) * 110;
        const y = 270 + (i % 2) * 310 + Math.cos(t * 0.07 + i) * 50;
        glow(g, x, y, 330, pal.glow, 0.035);
      }
      g.restore();

      if (this.quality !== 'standard') {
        this.drawQualityBackdrop(g, pal, t);
      }

      // 远处的流萤
      g.save();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.fireflies.length; i++) {
        const f = this.fireflies[i];
        const x = f.x + Math.sin(t * f.sp + f.ph) * f.ax;
        const y = f.y + Math.cos(t * f.sp * 0.7 + f.ph) * f.ay;
        if (x < 20 || x > W - 20 || y < 20 || y > H - 20) continue;
        const a = 0.12 + 0.36 * (0.5 + 0.5 * Math.sin(t * 2.2 * f.sp + f.ph));
        g.fillStyle = rgba(pal.firefly, a * 0.16); circle(g, x, y, f.r * 3.3); g.fill();
        g.fillStyle = rgba(pal.firefly, a); circle(g, x, y, f.r); g.fill();
      }
      g.restore();

      const sx = this.shake > 0 ? (Math.random() * 2 - 1) * this.shake : 0;
      const sy = this.shake > 0 ? (Math.random() * 2 - 1) * this.shake : 0;
      g.save();
      g.translate(sx, sy);
      if (this.quality !== 'standard') this.drawGroundFlora(g, pal, wt);

      // 拾取物（在角色脚下层）
      for (const pk of this.pickups) this.drawPickup(g, pk, wt);
      if (run.mode === 'guard') {
        this.drawGuardGems(g, wt);
        this.drawGuardScene(g, wt);
      }
      this.drawZones(g, wt);
      this.drawHazards(g, wt);
      this.drawV4GroundFx(g, wt);

      // 冲刺残影
      for (const tr of run.player.trail) {
        const a = Math.max(0, tr.life / tr.maxLife);
        g.globalAlpha = a * 0.3;
        g.fillStyle = run.character.palette.body;
        ellipse(g, tr.x, tr.y, 14 + (1 - a) * 8, 16 + (1 - a) * 8); g.fill();
      }
      g.globalAlpha = 1;

      // 按脚底 y 坐标排序：角色、敌人与遮挡建筑共享同一层深度。
      const drawList = [];
      for (const e of this.enemies) {
        if (!e.dead) drawList.push({ sortY: e.y + e.r * 0.55, kind: 'enemy', e });
      }
      for (const ob of this.obstacles) {
        if (!ob.dead) drawList.push({ sortY: ob.sortY || (ob.y + ob.r * 0.45), kind: 'obstacle', ob });
      }
      const heroSortY = run.player.y + 16;
      drawList.push({ sortY: heroSortY, kind: 'player' });
      drawList.sort((a, b) => a.sortY - b.sortY);
      let heroHidden = false;
      for (const item of drawList) {
        if (item.kind === 'enemy') {
          this.drawEnemySprite(g, item.e, wt);
        } else if (item.kind === 'obstacle') {
          const ob = item.ob;
          const pp = run.player;
          const behind = item.sortY > heroSortY && Math.abs(pp.x - ob.x) < ob.r * 1.25 &&
            pp.y > ob.y - ob.r * 2.85 && pp.y < ob.y + ob.r * 0.8;
          this.drawObstacle(g, ob, wt);
          if (behind) heroHidden = true;
        } else {
          this.drawPlayerAndWeapons(g, wt);
        }
      }
      if (run.ally) this.drawAlly(g, wt);
      if (heroHidden) this.drawHeroOcclusionHint(g, run.player, run.character.palette, wt);
      this.drawSummons(g, wt);
      if (run.ally && run.ally.summons && run.ally.summons.length) this.drawSummons(g, wt, run.ally.summons);
      this.drawV4Links(g, wt);

      // 弹幕
      for (const pr of this.projectiles) this.drawProjectile(g, pr, wt);
      for (const b of this.eProjectiles) this.drawEnemyProjectile(g, b, wt);

      // 特效层
      this.drawFxLayer(g);
      this.drawParticles(g);
      this.drawFloatTexts(g);
      g.restore();

      if (this.quality !== 'standard') this.drawAmbientMotes(g, pal, t, 'front');
      // 屏幕后处理
      g.drawImage(this.getVignette(), 0, 0, W, H);
      if (this.quality !== 'standard') this.drawColorGrade(g, pal);
      const hpFrac = run.maxHp > 0 ? run.hp / run.maxHp : 1;
      if (this.state === 'wave' && hpFrac < 0.32 && !run.dead) {
        const pulse = 0.12 + 0.09 * Math.sin(t * 6.5);
        const gr = g.createRadialGradient(W / 2, H / 2, 360, W / 2, H / 2, 900);
        gr.addColorStop(0, 'rgba(255,40,70,0)');
        gr.addColorStop(1, `rgba(255,45,80,${(0.32 - hpFrac) * pulse * 5.5})`);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
      }
      if (this.hurtFlash > 0) {
        const a = Math.min(1, this.hurtFlash);
        g.fillStyle = `rgba(255,54,82,${a * 0.11})`; g.fillRect(0, 0, W, H);
        g.save();
        g.strokeStyle = `rgba(255,104,124,${a * 0.5})`;
        g.lineWidth = 12 + a * 18;
        g.strokeRect(6, 6, W - 12, H - 12);
        g.restore();
      }
    },

    /* ---------------- 2.4 画质层：光幕、环境粒子、景深与地面细部 ---------------- */
    ensureAtmosphere() {
      if (this._ambient) return;
      const r = mulberry32(74113);
      const array = [];
      for (let i = 0; i < 96; i++) {
        array.push({
          x: r() * W, y: r() * H, s: 0.5 + r() * 1.2, phase: r() * TAU, speed: 0.3 + r() * 0.8,
          drift: r() * 2 - 1, rot: r() * TAU, back: i < 64
        });
      }
      this._ambient = array;
      const f = mulberry32(55301);
      const flora = [];
      for (let i = 0; i < 48; i++) {
        flora.push({
          x: ARENA.x + 24 + f() * (ARENA.w - 48), y: ARENA.y + 30 + f() * (ARENA.h - 50),
          s: 0.7 + f() * 1.6, phase: f() * TAU, blades: 2 + Math.floor(f() * 3), hue: f()
        });
      }
      this._flora = flora;
    },

    drawQualityBackdrop(g, pal, t) {
      this.ensureAtmosphere();
      const preset = B.GRAPHICS[this.quality] || B.GRAPHICS.high;
      // 柔和斜光：用渐变多边形模拟体积光，不依赖昂贵的逐像素模糊。
      g.save();
      g.globalCompositeOperation = 'screen';
      const beamColor = pal.line || pal.glow;
      const beams = this.quality === 'ultra' ? 4 : 3;
      for (let i = 0; i < beams; i++) {
        const x = 90 + i * 340 + Math.sin(t * 0.045 + i * 1.6) * 62;
        const width = 95 + i * 24;
        const grd = g.createLinearGradient(0, 0, 320 + i * 100, 820);
        grd.addColorStop(0, rgba(beamColor, 0.105));
        grd.addColorStop(0.5, rgba(beamColor, 0.035));
        grd.addColorStop(1, rgba(beamColor, 0));
        g.fillStyle = grd;
        g.beginPath();
        g.moveTo(x, -40); g.lineTo(x + width, -40);
        g.lineTo(x + width + 460, H + 80); g.lineTo(x + 235, H + 80);
        g.closePath(); g.fill();
      }
      // 远景大颗粒：慢速漂浮的光尘，建立第一层景深。
      const count = Math.round(48 * preset.particles);
      for (let i = 0; i < count; i++) {
        const p = this._ambient[i];
        if (!p.back) continue;
        const x = ((p.x + t * p.speed * 12 + Math.sin(t * 0.23 + p.phase) * 20 * p.drift) % (W + 80) + W + 80) % (W + 80) - 40;
        const y = ((p.y + Math.cos(t * 0.17 + p.phase) * 24) % (H + 80) + H + 80) % (H + 80) - 40;
        const a = 0.08 + 0.1 * (0.5 + 0.5 * Math.sin(t * 0.7 + p.phase));
        g.fillStyle = rgba(pal.firefly || pal.glow, a);
        circle(g, x, y, 1.2 + p.s * 1.4); g.fill();
      }
      g.restore();
      this.drawAmbientMotes(g, pal, t, 'back');
    },

    drawAmbientMotes(g, pal, t, layer) {
      this.ensureAtmosphere();
      const preset = B.GRAPHICS[this.quality] || B.GRAPHICS.high;
      if (!preset.atmosphere) return;
      const theme = { meadow: 'leaf', grove: 'spore', ember: 'ember', lake: 'rain', sky: 'star', sanctum: 'gold' }[this.biome] || 'spore';
      const count = Math.min(96, Math.round(72 * preset.particles));
      const lightColors = { leaf: pal.line || pal.glow, spore: pal.firefly || pal.glow, ember: '#ffc478', rain: '#b8edff', star: '#ffe9b0', gold: '#ffe2a0' };
      const color = lightColors[theme] || pal.firefly || '#ffe2a0';
      g.save();
      if (theme === 'spore' || theme === 'ember' || theme === 'star' || theme === 'gold') g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < count; i++) {
        const p = this._ambient[i];
        if ((layer === 'back') !== p.back) continue;
        const x = ((p.x + t * p.speed * 24 * (theme === 'rain' ? 0.4 : 1) + Math.sin(t * 0.35 + p.phase) * 42 * p.drift) % (W + 100) + W + 100) % (W + 100) - 50;
        const yRaw = theme === 'ember' ? p.y - t * p.speed * 38 : p.y + t * p.speed * (theme === 'rain' ? 150 : 10);
        const y = ((yRaw % (H + 100)) + H + 100) % (H + 100) - 50;
        const a = (layer === 'back' ? 0.22 : 0.15) * (0.6 + 0.4 * Math.sin(t * 1.1 + p.phase));
        const s = p.s * (layer === 'back' ? 0.8 : 1.35);
        if (theme === 'leaf') {
          g.save(); g.translate(x, y); g.rotate(p.rot + Math.sin(t * 0.9 + p.phase) * 0.55 + t * 0.18 * p.drift);
          g.fillStyle = rgba(p.hue > 0.6 ? color : pal.glow, a * 0.85);
          g.beginPath(); g.ellipse(0, 0, 5.5 + s * 3.2, 2.1 + s * 1.2, 0, 0, TAU); g.fill();
          g.restore();
        } else if (theme === 'rain') {
          g.strokeStyle = rgba(color, a * 1.15); g.lineWidth = 1 + s * 0.35;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4.5, y + 13 + s * 7); g.stroke();
        } else if (theme === 'star') {
          g.fillStyle = rgba(color, a * 1.05);
          g.beginPath(); g.moveTo(x, y - 2.5 - s); g.lineTo(x + 1.1 + s * 0.4, y); g.lineTo(x, y + 2.5 + s); g.lineTo(x - 1.1 - s * 0.4, y); g.closePath(); g.fill();
        } else if (theme === 'gold') {
          g.save(); g.translate(x, y); g.rotate(Math.PI / 4 + t * 0.15 * p.drift);
          g.fillStyle = rgba(color, a * 0.9); g.fillRect(-1.4 * s, -1.4 * s, 2.8 * s, 2.8 * s); g.restore();
        } else {
          g.fillStyle = rgba(color, a * (theme === 'ember' ? 1.35 : 0.8));
          circle(g, x, y, (theme === 'ember' ? 1.3 : 1.7) + s * 1.2); g.fill();
          if (theme === 'spore' || theme === 'ember') { g.fillStyle = rgba(color, a * 0.18); circle(g, x, y, (theme === 'ember' ? 4 : 6) + s * 3); g.fill(); }
        }
      }
      g.restore();
    },

    // v5 真实感第一遍：每幅世界独有的地表微光 / 空气生命；不增加全屏渐变，手机流畅档也只画少量形状。
    drawWorldThemeDetails(g, pal, wt) {
      // v4.10：低对比主题地标细节，铺在地表/动态生物层之下，不参与碰撞也不遮挡预警。
      const b = this.biome, t = this.time;
      g.save();
      g.globalCompositeOperation = 'lighter';
      const px = (i, m = 1407) => 80 + ((i * 733 + m) % 1440);
      const py = (i, m = 587) => 80 + ((i * 419 + m) % 740);
      if (b === 'meadow') {
        g.globalAlpha = 0.19; g.strokeStyle = pal.line; g.lineWidth = 1.3;
        for (let i = 0; i < 12; i++) { const x = px(i), y = py(i + 3), s = 6 + (i % 3) * 3; g.beginPath(); g.arc(x, y, s, 0, TAU); g.stroke(); }
        for (let i = 0; i < 26; i++) {
          const x = px(i + 40), y = py(i + 20); g.fillStyle = i % 3 ? '#fff1b4' : '#ffd3de';
          for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + i; circle(g, x + Math.cos(a) * 3.5, y + Math.sin(a) * 2.5, 1.6); g.fill(); }
        }
      } else if (b === 'grove') {
        g.globalAlpha = 0.18; g.strokeStyle = pal.glow; g.lineWidth = 1.4;
        for (let i = 0; i < 10; i++) {
          const x = px(i, 500), y = py(i, 310), r = 14 + (i % 4) * 6;
          g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, y, r * .48, 0, TAU); g.stroke();
          for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + i; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r + 11), y + Math.sin(a) * (r + 11)); g.stroke(); }
        }
      } else if (b === 'ember') {
        g.globalAlpha = 0.24; g.strokeStyle = pal.glow; g.lineWidth = 1.6; g.lineCap = 'round';
        for (let i = 0; i < 12; i++) {
          let x = px(i, 170), y = py(i, 590); g.beginPath(); g.moveTo(x, y);
          for (let k = 0; k < 3; k++) { x += 14 + (i + k) % 24; y += ((i * 7 + k * 13) % 25) - 12; g.lineTo(x, y); } g.stroke();
        }
        g.fillStyle = '#ffcf7b'; for (let i = 0; i < 18; i++) { g.globalAlpha = .22 + .1 * Math.sin(t * 2 + i); circle(g, px(i + 77), py(i + 5), 1.6 + (i % 3) * .8); g.fill(); }
      } else if (b === 'lake') {
        g.globalAlpha = 0.18; g.strokeStyle = '#bdf3ff'; g.lineWidth = 1.2;
        for (let i = 0; i < 12; i++) { const x = px(i, 880), y = py(i, 140), r = 9 + (i % 4) * 5; g.beginPath(); g.ellipse(x, y, r, r * .42, 0, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(x, y, r * 1.55, r * .65, 0, 0, TAU); g.stroke(); }
        g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 8; i++) { const x = px(i + 50, 660), y = py(i + 12, 200); g.globalAlpha = .26; g.fillStyle = '#4b9f86'; g.beginPath(); g.ellipse(x, y, 11, 6, i * .6, 0, TAU); g.fill(); g.globalAlpha = .4; g.fillStyle = '#ffdca0'; circle(g, x + 2, y - 1, 2); g.fill(); }
      } else if (b === 'sky') {
        g.globalAlpha = 0.20; g.strokeStyle = '#ffe6ae'; g.lineWidth = 1;
        for (let i = 0; i < 7; i++) { const x = px(i, 900), y = py(i, 390), x2 = px(i + 1, 60), y2 = py(i + 2, 180); g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); circle(g, x2, y2, 2.3); g.fill(); }
        g.strokeStyle = pal.line; for (let i = 0; i < 5; i++) { const x = px(i, 300), y = py(i, 700), r = 17 + i * 4; g.save(); g.translate(x, y); g.rotate(t * .05 + i); g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * TAU / 4; g.moveTo(Math.cos(a) * r, Math.sin(a) * r * .65); g.lineTo(Math.cos(a + .35) * r * .4, Math.sin(a + .35) * r * .3); } g.stroke(); g.restore(); }
      }
      g.restore();
    },

    drawBiomeLife(g, pal, wt) {
      const A = B.ARENA, low = this.mobile, n = low ? 12 : 22, t = wt;
      g.save();
      if (this.biome === 'meadow') {
        for (let i = 0; i < n; i++) {
          const x = A.x + 28 + ((i * 181 + 17) % (A.w - 56)), y = A.y + 26 + ((i * 113 + i * i * 7) % (A.h - 52));
          const a = 0.12 + 0.28 * (0.5 + 0.5 * Math.sin(t * 1.05 + i * 1.7));
          g.fillStyle = 'rgba(226,255,210,' + a.toFixed(3) + ')';
          g.beginPath(); g.ellipse(x, y, 1.8 + (i % 3) * .45, 0.9 + (i % 2) * .3, 0, 0, TAU); g.fill();
          if (i % 4 === 0) { g.strokeStyle = 'rgba(139,234,183,' + (a * .8).toFixed(3) + ')'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 7, y + 5); g.quadraticCurveTo(x, y - 7, x + 7, y + 5); g.stroke(); }
        }
      } else if (this.biome === 'grove') {
        for (let i = 0; i < n; i++) {
          const x = A.x + 36 + ((i * 197 + 31) % (A.w - 72)), y = A.y + 20 + ((i * 137 + i * i * 9) % (A.h - 40));
          const a = .10 + .26 * (.5 + .5 * Math.sin(t * 1.2 + i));
          g.fillStyle = 'rgba(175,205,255,' + a.toFixed(3) + ')';
          g.beginPath(); g.ellipse(x, y - ((t * (7 + i % 4)) % 22), 1.4 + (i % 3) * .5, 1.2 + (i % 4) * .35, i * .7, 0, TAU); g.fill();
          if (i % 5 === 0) { g.strokeStyle = 'rgba(172,147,255,' + (a * .55).toFixed(3) + ')'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x + 16, y + 10, 12 + (i % 4) * 2, 5 + (i % 3), 0, 0, TAU); g.stroke(); }
        }
      } else if (this.biome === 'ember') {
        for (let i = 0; i < n; i++) {
          const x = A.x + 42 + ((i * 211 + 13) % (A.w - 84)), base = A.y + 40 + ((i * 149 + i * i * 5) % (A.h - 80));
          const rise = (t * (11 + (i % 5) * 4) + i * 23) % 90, y = base - rise, a = (1 - rise / 90) * (.22 + .24 * (0.5 + 0.5 * Math.sin(t * 3 + i)));
          g.fillStyle = i % 3 === 0 ? 'rgba(255,224,164,' + a.toFixed(3) + ')' : 'rgba(255,126,84,' + a.toFixed(3) + ')';
          g.beginPath(); g.arc(x + Math.sin(t * .9 + i) * 7, y, 1.4 + (i % 3) * .6, 0, TAU); g.fill();
          if (i % 6 === 0) { g.strokeStyle = 'rgba(255,132,79,' + (a * .55).toFixed(3) + ')'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x - 18, base + 15); g.lineTo(x - 5, base + 12); g.lineTo(x + 6, base + 16); g.lineTo(x + 22, base + 10); g.stroke(); }
        }
      } else if (this.biome === 'lake') {
        for (let i = 0; i < Math.min(n, 14); i++) {
          const x = A.x + 55 + ((i * 223 + 21) % (A.w - 110)), y = A.y + 45 + ((i * 151 + i * i * 3) % (A.h - 90));
          const p = (t * .16 + i * .17) % 1, a = (1 - p) * .22;
          g.strokeStyle = 'rgba(171,233,255,' + a.toFixed(3) + ')'; g.lineWidth = 1.1;
          g.beginPath(); g.ellipse(x, y, 12 + p * 24, 4 + p * 8, 0, 0, TAU); g.stroke();
          if (i % 3 === 0) { g.strokeStyle = 'rgba(218,251,255,.16)'; g.beginPath(); g.moveTo(x - 36, y + 16); g.quadraticCurveTo(x, y + 10 + Math.sin(t + i) * 3, x + 36, y + 16); g.stroke(); }
        }
      } else if (this.biome === 'sky') {
        for (let i = 0; i < Math.min(n, 12); i++) {
          const x = A.x + ((i * 251 + 70) % A.w), y = A.y + ((i * 173 + 90) % A.h), a = .035 + .04 * (0.5 + 0.5 * Math.sin(t * .5 + i));
          g.fillStyle = 'rgba(5,24,40,' + a.toFixed(3) + ')'; g.beginPath(); g.ellipse(x + Math.sin(t * .15 + i) * 24, y, 95 + (i % 3) * 30, 24 + (i % 4) * 8, -.15, 0, TAU); g.fill();
          if (i % 3 === 0) { g.fillStyle = 'rgba(255,241,194,' + ((.2 + .25 * (0.5 + 0.5 * Math.sin(t * 1.7 + i))) ).toFixed(3) + ')'; g.beginPath(); g.arc(A.x + 100 + (i * 277) % (A.w - 200), A.y + 80 + (i * 131) % (A.h - 160), 1.6, 0, TAU); g.fill(); }
        }
      }
      g.restore();
    },

    drawGroundFlora(g, pal, wt) {
      this.ensureAtmosphere();
      if (!this._flora) return;
      g.save();
      g.lineCap = 'round';
      for (const f of this._flora) {
        const sway = Math.sin(wt * 0.75 + f.phase) * 2.6;
        g.strokeStyle = rgba(f.hue > 0.68 ? (pal.line || pal.glow) : pal.glow, 0.18 + f.hue * 0.13);
        g.lineWidth = 1.05 + f.s * 0.52;
        for (let b = 0; b < f.blades; b++) {
          const dx = (b - (f.blades - 1) / 2) * 3.2;
          const hgt = 6 + f.s * (5 + b * 1.2);
          g.beginPath();
          g.moveTo(f.x + dx, f.y + 4);
          g.quadraticCurveTo(f.x + dx + sway + dx * 0.6, f.y - hgt * 0.55, f.x + dx + sway * 1.3 + dx * 1.1, f.y - hgt);
          g.stroke();
        }
      }
      g.restore();
    },

    drawColorGrade(g, pal) {
      g.save();
      const grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, rgba(pal.glow || '#ffe2a0', 0.035));
      grad.addColorStop(0.46, 'rgba(0,0,0,0)');
      grad.addColorStop(1, rgba(pal.bottom || '#06151d', 0.16));
      g.fillStyle = grad; g.fillRect(0, 0, W, H);
      g.restore();
    },

    drawV4GroundFx(g, wt) {
      if (!this.mines) return;
      for (const m of this.mines) {
        const fade = clamp(m.life / 0.5, 0, 1);
        const ready = m.arm <= 0;
        g.save(); g.globalAlpha = fade;
        g.fillStyle = rgba(m.color || '#b99be8', ready ? 0.08 : 0.035);
        circle(g, m.x, m.y, m.splash || 90); g.fill();
        g.strokeStyle = rgba(m.color || '#b99be8', ready ? 0.62 : 0.34); g.lineWidth = ready ? 2.4 : 1.8;
        if (!ready) g.setLineDash([5, 7]);
        g.lineDashOffset = -wt * 18;
        circle(g, m.x, m.y, m.r); g.stroke();
        g.setLineDash([]);
        g.fillStyle = rgba(m.color || '#b99be8', ready ? 0.88 : 0.5);
        circle(g, m.x, m.y, 8 + Math.sin(wt * 5 + (m.seed || 0)) * 1.5); g.fill();
        g.strokeStyle = rgba('#e7ffd9', ready ? 0.55 : 0.26); g.lineWidth = 1.7;
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 + wt * (ready ? 0.6 : 0.2);
          line(g, m.x + Math.cos(a) * 10, m.y + Math.sin(a) * 10, m.x + Math.cos(a) * 17, m.y + Math.sin(a) * 17);
        }
        g.restore();
      }
    },

    drawSummons(g, wt, list) {
      const run = this.run;
      const summons = list || (run && run.summons);
      if (!summons || !summons.length) return;
      for (const s of summons) {
        const fade = Math.min(1, s.life / 0.6);
        const bob = Math.sin(s.phase * 2.2) * 3;
        g.save(); g.globalAlpha = fade;
        g.fillStyle = 'rgba(0,0,0,.28)'; ellipse(g, s.x, s.y + 16, 13, 5); g.fill();
        g.translate(s.x, s.y + bob);
        g.fillStyle = '#b7d982'; g.strokeStyle = '#244e35'; g.lineWidth = 2.4;
        roundRectPath(g, -5, -2, 10, 24, 5); g.fill(); g.stroke();
        g.strokeStyle = '#e3ffa4'; g.lineWidth = 2.2;
        line(g, -2, -8, 0, -21); line(g, 3, 0, 7, -15);
        g.fillStyle = '#d9f49d'; drawLeaf(g, -8, -17, 16, 6, -0.8, '#d9f49d', '#2d5c38', 1.4);
        g.fillStyle = '#8bdd93'; drawLeaf(g, 8, -16, 15, 5.5, -0.2, '#8bdd93', '#2d5c38', 1.4);
        g.fillStyle = '#0d2b20'; circle(g, -4, 3, 2); g.fill(); circle(g, 4, 3, 2); g.fill();
        g.fillStyle = '#ffe27a'; circle(g, 0, 9, 2); g.fill();
        g.restore();
      }
    },

    drawV4Links(g, wt) {
      if (this.tethers) {
        for (const t of this.tethers) {
          const a = this.enemies.find(e => e.uid === t.a && !e.dead);
          const b = this.enemies.find(e => e.uid === t.b && !e.dead);
          if (!a || !b) continue;
          const fade = clamp(t.time / 0.45, 0, 1);
          const mx = (a.x + b.x) / 2 + Math.sin(wt * 2.3 + t.a) * 15;
          const my = (a.y + b.y) / 2 + Math.cos(wt * 1.8 + t.b) * 12;
          g.save(); g.globalAlpha = fade; g.globalCompositeOperation = 'screen';
          g.strokeStyle = rgba(t.color || '#8ee8ca', 0.22 + 0.1 * Math.sin(wt * 8));
          g.lineWidth = 4.5; g.beginPath(); g.moveTo(a.x, a.y - 4); g.quadraticCurveTo(mx, my, b.x, b.y - 4); g.stroke();
          g.strokeStyle = 'rgba(236,255,247,.62)'; g.lineWidth = 1.35;
          g.beginPath(); g.moveTo(a.x, a.y - 4); g.quadraticCurveTo(mx, my, b.x, b.y - 4); g.stroke();
          g.fillStyle = t.color || '#8ee8ca'; circle(g, a.x, a.y - 4, 3.2); g.fill(); circle(g, b.x, b.y - 4, 3.2); g.fill();
          g.restore();
        }
      }
      for (const e of this.enemies) {
        if (e.dead || !(e.shellTime > 0)) continue;
        const fade = clamp(e.shellTime / 0.25, 0, 1);
        g.save(); g.globalAlpha = fade;
        g.fillStyle = 'rgba(239,172,66,.36)'; g.strokeStyle = '#ffe39a'; g.lineWidth = 3;
        ellipse(g, e.x, e.y - 3, e.r * 1.15, e.r * 1.42); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,246,189,.65)'; ellipse(g, e.x - e.r * 0.32, e.y - e.r * 0.52, e.r * 0.22, e.r * 0.38); g.fill();
        g.restore();
      }
    },

    drawZones(g, wt) {
      for (const z of this.zones) {
        const age = z.maxLife - z.life;
        const fade = Math.min(1, z.life / 0.5);
        g.save();
        g.globalCompositeOperation = 'screen';
        for (let i = 0; i < 8; i++) {
          const a = i * 2.399 + z.seed;
          const rr = z.r * (0.15 + 0.62 * ((i * 0.37 + 0.18) % 1));
          const cx = z.x + Math.cos(a + wt * 0.18) * rr;
          const cy = z.y + Math.sin(a + wt * 0.18) * rr * 0.62;
          const pulse = 0.55 + 0.25 * Math.sin(wt * 2.2 + i * 1.7);
          g.fillStyle = rgba(z.color || '#a6e66e', 0.09 * fade * pulse);
          ellipse(g, cx, cy, z.r * 0.46, z.r * 0.30); g.fill();
        }
        g.restore();
        g.save();
        g.globalAlpha = (0.40 + 0.16 * Math.sin(wt * 2.6 + z.seed)) * fade;
        g.strokeStyle = z.color || '#a6e66e'; g.lineWidth = 2.3; g.setLineDash([5, 9]);
        g.lineDashOffset = -wt * 20;
        g.beginPath(); g.ellipse(z.x, z.y, z.r, z.r * 0.66, 0, 0, TAU); g.stroke();
        g.setLineDash([]);
        for (let i = 0; i < 4; i++) {
          const a = i * 1.57 + wt * 0.55 + z.seed, rr = z.r * (0.25 + 0.15 * i);
          g.fillStyle = rgba('#d7ffb0', 0.38 * fade);
          circle(g, z.x + Math.cos(a) * rr, z.y + Math.sin(a) * rr * 0.6, 2.2 + (i % 2)); g.fill();
        }
        g.restore();
      }
    },

    drawHazards(g, wt) {
      if (!this.hazards || !this.hazards.length) return;
      for (const h of this.hazards) {
        const active = h.t >= h.warn;
        const fade = active ? clamp((h.warn + h.dur - h.t) / 0.3, 0, 1) : 1;
        const pulse = 0.5 + 0.5 * Math.sin(wt * 8 + h.seed * 3);
        g.save();
        if (!active) {
          // 预警：虚线边界 + 进度环 + 渐渐明亮的地面
          g.fillStyle = rgba(h.color, 0.045 + pulse * 0.035);
          circle(g, h.x, h.y, h.r); g.fill();
          g.strokeStyle = rgba(h.color, 0.6 + pulse * 0.28);
          g.lineWidth = 4; g.setLineDash([10, 8]); g.lineDashOffset = -wt * 28;
          circle(g, h.x, h.y, h.r); g.stroke();
          g.setLineDash([]);
          g.strokeStyle = rgba('#fff8e8', 0.72); g.lineWidth = 2.4;
          g.beginPath(); g.arc(h.x, h.y, h.r * 0.82, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(h.t / h.warn, 0, 1)); g.stroke();
          g.strokeStyle = rgba(h.color, 0.28); g.lineWidth = 1.6;
          circle(g, h.x, h.y, h.r * 0.48 + Math.sin(wt * 5 + h.seed) * 4); g.stroke();
          if (h.kind === 'meteor' || h.kind === 'lava') {
            // 坠落/喷发前的中心警示星与短线
            g.strokeStyle = rgba(h.color, 0.7); g.lineWidth = 2.2;
            for (let i = 0; i < 4; i++) {
              const a = i * Math.PI / 2 + wt * 0.6;
              g.beginPath(); g.moveTo(h.x + Math.cos(a) * 8, h.y + Math.sin(a) * 8);
              g.lineTo(h.x + Math.cos(a) * (16 + pulse * 5), h.y + Math.sin(a) * (16 + pulse * 5)); g.stroke();
            }
          }
        } else if (h.kind === 'spore') {
          g.save(); g.globalCompositeOperation = 'screen';
          glow(g, h.x, h.y, h.r * 1.35, h.color, 0.17 * fade);
          g.restore();
          g.fillStyle = rgba(h.color, 0.14 * fade);
          circle(g, h.x, h.y, h.r); g.fill();
          for (let i = 0; i < 7; i++) {
            const a = h.seed + i * 2.399 + wt * 0.25;
            const rr = h.r * (0.18 + 0.58 * ((i * 0.31) % 1));
            g.fillStyle = rgba(i % 2 ? '#e4b8ff' : h.color, 0.14 * fade);
            ellipse(g, h.x + Math.cos(a) * rr, h.y + Math.sin(a) * rr * 0.7, h.r * 0.5, h.r * 0.45); g.fill();
          }
          g.strokeStyle = rgba('#ffe9ff', 0.55 * fade); g.lineWidth = 2.4; g.setLineDash([6, 9]); g.lineDashOffset = -wt * 34;
          circle(g, h.x, h.y, h.r); g.stroke(); g.setLineDash([]);
          for (let i = 0; i < 4; i++) {
            const a = wt * 1.6 + i * 1.57 + h.seed;
            g.fillStyle = rgba('#f6e2ff', 0.65 * fade);
            circle(g, h.x + Math.cos(a) * h.r * 0.52, h.y + Math.sin(a) * h.r * 0.4, 2 + (i % 2)); g.fill();
          }
        } else if (h.kind === 'lava' || h.kind === 'meteor') {
          g.fillStyle = rgba(h.color, 0.25 * fade);
          circle(g, h.x, h.y, h.r); g.fill();
          g.save(); g.globalCompositeOperation = 'screen';
          glow(g, h.x, h.y, h.r * 1.45, h.color, 0.36 * fade);
          g.restore();
          g.strokeStyle = rgba('#fff4db', 0.85 * fade); g.lineWidth = 5;
          circle(g, h.x, h.y, h.r * (0.9 + 0.08 * pulse)); g.stroke();
          g.strokeStyle = rgba(h.color, 0.72 * fade); g.lineWidth = 2.5;
          circle(g, h.x, h.y, h.r * 1.1); g.stroke();
          if (h.kind === 'lava') {
            g.strokeStyle = rgba('#ffde9c', 0.85 * fade); g.lineWidth = 2.5;
            for (let i = 0; i < 6; i++) {
              const a = i * TAU / 6 + h.seed, r1 = h.r * (0.18 + (i % 3) * 0.1), r2 = h.r * (0.76 + (i % 2) * 0.14);
              g.beginPath(); g.moveTo(h.x + Math.cos(a) * r1, h.y + Math.sin(a) * r1);
              g.lineTo(h.x + Math.cos(a + 0.2) * (r1 + r2) * 0.5, h.y + Math.sin(a + 0.2) * (r1 + r2) * 0.5);
              g.lineTo(h.x + Math.cos(a - 0.08) * r2, h.y + Math.sin(a - 0.08) * r2); g.stroke();
            }
          } else {
            g.fillStyle = rgba('#fff8df', 0.65 * fade);
            for (let i = 0; i < 4; i++) {
              const a = i * Math.PI / 4 + h.seed;
              g.beginPath(); g.moveTo(h.x + Math.cos(a) * h.r * 0.95, h.y + Math.sin(a) * h.r * 0.95);
              g.lineTo(h.x + Math.cos(a + Math.PI / 2) * h.r * 0.25, h.y + Math.sin(a + Math.PI / 2) * h.r * 0.25);
              g.lineTo(h.x - Math.cos(a) * h.r * 0.38, h.y - Math.sin(a) * h.r * 0.38); g.closePath(); g.fill();
            }
          }
        } else if (h.kind === 'tide') {
          g.save(); g.globalCompositeOperation = 'screen';
          glow(g, h.x, h.y, h.r * 1.32, h.color, 0.13 * fade);
          g.restore();
          g.fillStyle = rgba(h.color, 0.11 * fade);
          ellipse(g, h.x, h.y, h.r, h.r * 0.76); g.fill();
          g.strokeStyle = rgba('#d9fbff', 0.55 * fade); g.lineWidth = 2.4; g.setLineDash([12, 9]); g.lineDashOffset = wt * 22;
          ellipse(g, h.x, h.y, h.r, h.r * 0.76); g.stroke(); g.setLineDash([]);
          for (let i = 0; i < 4; i++) {
            const rr = h.r * (0.25 + 0.2 * i) + Math.sin(wt * 2 + i + h.seed) * 4;
            g.strokeStyle = rgba(i % 2 ? '#d5f8ff' : h.color, (0.28 + 0.12 * i) * fade); g.lineWidth = 2.2;
            g.beginPath(); g.ellipse(h.x, h.y, rr, rr * 0.6, 0, 0.15 + i * 0.5, Math.PI * 1.25 + i * 0.5); g.stroke();
          }
          g.fillStyle = rgba('#fff5d1', 0.55 * fade);
          for (let i = 0; i < 3; i++) {
            circle(g, h.x + Math.cos(wt + i * 2.1 + h.seed) * h.r * 0.44, h.y + Math.sin(wt + i * 2.1 + h.seed) * h.r * 0.3, 2.2); g.fill();
          }
        }
        g.restore();
      }
    },

    drawGuardGems(g, wt) {
      if (!this.guardGems || !this.guardGems.length) return;
      for (const gem of this.guardGems) {
        const color = gem.kind === 'radiant' ? '#ffb0e0' : (gem.kind === 'star' ? '#ffe08a' : '#9ff3ff');
        const size = gem.kind === 'radiant' ? 12 : (gem.kind === 'star' ? 9 : 6);
        const bob = Math.sin(wt * 3 + gem.seed) * 2;
        g.save();
        g.translate(gem.x, gem.y + bob);
        g.fillStyle = 'rgba(0,0,0,.22)'; ellipse(g, 0, 12 - bob, size * 0.9, size * 0.32); g.fill();
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, size * 3.1, color, 0.3 + 0.08 * Math.sin(wt * 4 + gem.seed)); g.restore();
        g.rotate(wt * 0.8 + gem.seed);
        g.fillStyle = color; g.strokeStyle = '#fff9e6'; g.lineWidth = 1.3;
        g.beginPath(); g.moveTo(0, -size * 1.25); g.lineTo(size * 0.82, 0); g.lineTo(0, size * 1.25); g.lineTo(-size * 0.82, 0); g.closePath();
        g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.7)';
        g.beginPath(); g.moveTo(0, -size); g.lineTo(size * 0.34, -size * 0.1); g.lineTo(0, 0); g.closePath(); g.fill();
        g.restore();
      }
    },

    drawGuardScene(g, wt) {
      const run = this.run, gg = run && run.guard, G = B.GUARD;
      if (!gg) return;
      const cx = G.center.x, cy = G.center.y;
      // 三道防线
      for (const line of gg.lines) {
        g.save();
        if (line.hp > 0) {
          const ratio = clamp(line.hp / line.maxHp, 0, 1);
          const flash = line.hitFlash || 0;
          g.save(); g.globalCompositeOperation = 'lighter';
          g.strokeStyle = rgba(line.color, 0.085 + flash * 0.16); g.lineWidth = 19 + flash * 8;
          g.beginPath(); g.arc(cx, cy, line.radius, 0, TAU); g.stroke();
          g.restore();
          g.strokeStyle = rgba(line.color, 0.62 + flash * 0.3); g.lineWidth = 6 + flash * 2.5;
          if (ratio < 0.55) g.setLineDash([26 - ratio * 18, 7 + (1 - ratio) * 10, 11, 6]);
          g.lineDashOffset = -wt * (ratio < .55 ? 12 : 0);
          g.beginPath(); g.arc(cx, cy, line.radius, 0, TAU); g.stroke();
          g.setLineDash([]);
          g.strokeStyle = rgba('#fff9e8', 0.36 + flash * 0.28); g.lineWidth = 1.7;
          g.beginPath(); g.arc(cx, cy, line.radius - 5, 0, TAU); g.stroke();
          if (line.corrodeTime > 0) {
            g.strokeStyle = rgba('#d59bff', 0.5 + 0.22 * Math.sin(wt * 7)); g.lineWidth = 6; g.setLineDash([6, 14]); g.lineDashOffset = wt * 35;
            g.beginPath(); g.arc(cx, cy, line.radius + 5, 0, TAU); g.stroke(); g.setLineDash([]);
          }
          for (let i = 0; i < 6; i++) {
            const a = wt * 0.25 + i * TAU / 6;
            g.fillStyle = rgba('#fff5d5', 0.5 + 0.2 * Math.sin(wt * 2 + i));
            circle(g, cx + Math.cos(a) * line.radius, cy + Math.sin(a) * line.radius, 2.2); g.fill();
          }
        } else {
          g.strokeStyle = rgba(line.color, 0.16); g.lineWidth = 2.2; g.setLineDash([3, 16]); g.lineDashOffset = wt * 8;
          g.beginPath(); g.arc(cx, cy, line.radius, 0, TAU); g.stroke(); g.setLineDash([]);
          for (let i = 0; i < 10; i++) {
            const a = i * TAU / 10 + 0.2;
            g.fillStyle = rgba(line.color, 0.18); ellipse(g, cx + Math.cos(a) * line.radius, cy + Math.sin(a) * line.radius, 5, 2.5); g.fill();
          }
        }
        g.restore();
      }
      // 塔基与防护塔
      for (let i = 0; i < gg.towers.length; i++) {
        const slot = G.towerSlots[i], tw = gg.towers[i];
        const unlocked = run.wave >= slot.unlockWave;
        g.save();
        g.fillStyle = 'rgba(0,0,0,.25)'; ellipse(g, slot.x, slot.y + 10, 23, 9); g.fill();
        g.fillStyle = unlocked ? 'rgba(8,33,38,.78)' : 'rgba(6,19,24,.45)';
        circle(g, slot.x, slot.y, 22); g.fill();
        g.strokeStyle = unlocked ? 'rgba(255,225,162,.45)' : 'rgba(156,191,194,.18)'; g.lineWidth = 2.1; circle(g, slot.x, slot.y, 22); g.stroke();
        g.strokeStyle = unlocked ? 'rgba(143,234,220,.3)' : 'rgba(143,234,220,.08)'; g.lineWidth = 1.4; circle(g, slot.x, slot.y, 15); g.stroke();
        g.restore();
        if (tw.kind) {
          this.drawGuardTower(g, slot, tw, B.GUARD.towers[tw.kind], wt);
        } else if (unlocked) {
          g.save(); g.translate(slot.x, slot.y); g.strokeStyle = 'rgba(255,228,166,.55)'; g.lineWidth = 2.3;
          g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.moveTo(0, -6); g.lineTo(0, 6); g.stroke(); g.restore();
        }
      }
      // 灵种·萤核
      const core = gg.core, frac = clamp(core.hp / Math.max(1, core.maxHp), 0, 1);
      g.save(); g.translate(cx, cy);
      g.save(); g.globalCompositeOperation = 'lighter';
      glow(g, 0, 0, 92, core.hitFlash > 0 ? '#ff9db5' : '#ffe5a0', 0.22 + 0.05 * Math.sin(wt * 2.3) + core.hitFlash * 0.2);
      g.restore();
      g.fillStyle = 'rgba(6,28,31,.86)'; circle(g, 0, 0, 42); g.fill();
      g.strokeStyle = rgba('#ffe2a2', 0.68); g.lineWidth = 3; circle(g, 0, 0, 42); g.stroke();
      g.strokeStyle = rgba(core.hitFlash > 0 ? '#ff9db5' : '#94f0cb', 0.8); g.lineWidth = 3.2;
      g.beginPath(); g.arc(0, 0, 52, -Math.PI / 2, -Math.PI / 2 + TAU * frac); g.stroke();
      drawLeaf(g, 0, 15, 37, 14, -Math.PI / 2 - 0.58 + Math.sin(wt * 1.4) * 0.04, '#8fe9ad', '#11372e', 2.5);
      drawLeaf(g, 0, 15, 37, 14, -Math.PI / 2 + 0.58 - Math.sin(wt * 1.4) * 0.04, '#b4f4b3', '#11372e', 2.5);
      g.fillStyle = '#ffedb2'; circle(g, 0, 4, 12 + Math.sin(wt * 2.6) * 1.4); g.fill();
      g.fillStyle = '#fff9e3'; circle(g, -3, 0, 4.2); g.fill();
      g.fillStyle = rgba('#72d8a4', 0.8); circle(g, 4, 8, 3.2); g.fill();
      g.restore();
    },

    drawGuardTower(g, slot, tw, def, wt) {
      if (!def) return;
      const lvl = tw.level, bob = Math.sin(wt * 2.1 + slot.x * 0.02) * 1.3;
      g.save();
      g.translate(slot.x, slot.y);
      if (tw.disabled > 0) g.globalAlpha = 0.42;
      g.lineJoin = 'round'; g.lineCap = 'round';
      g.fillStyle = 'rgba(0,0,0,.24)'; ellipse(g, 0, 12, 19, 6); g.fill();
      if (tw.kind === 'arrow') {
        g.strokeStyle = '#3d7b5c'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 13); g.lineTo(0, -2 + bob); g.stroke();
        g.fillStyle = '#9fe58d'; drawLeaf(g, 0, 7, 19, 7, -0.35, '#7fd995', '#143e31', 1.8); drawLeaf(g, 0, 8, 15, 6, -Math.PI + 0.45, '#b4ec91', '#143e31', 1.8);
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -14 + bob, 30, def.color, 0.28); g.restore();
        g.fillStyle = def.color; g.strokeStyle = '#2d3422'; g.lineWidth = 2.1;
        for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - Math.PI / 2; ellipse(g, Math.cos(a) * 8, -14 + bob + Math.sin(a) * 8, 6, 5); g.fill(); g.stroke(); }
        g.fillStyle = '#fff9cc'; circle(g, 0, -14 + bob, 5); g.fill();
        g.strokeStyle = '#a56a28'; g.lineWidth = 2; g.beginPath(); g.moveTo(-13, -16 + bob); g.lineTo(15, -18 + bob); g.stroke();
      } else if (tw.kind === 'bomb') {
        g.strokeStyle = '#855c46'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 13); g.lineTo(0, 1 + bob); g.stroke();
        g.fillStyle = '#ffa46b'; g.strokeStyle = '#2f1d1d'; g.lineWidth = 2.3;
        g.beginPath(); g.moveTo(-18, -6 + bob); g.bezierCurveTo(-19, -27 + bob, 19, -27 + bob, 18, -6 + bob); g.quadraticCurveTo(0, 2 + bob, -18, -6 + bob); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#ffe1a0'; circle(g, -7, -13 + bob, 3); g.fill(); circle(g, 6, -10 + bob, 2.3); g.fill(); circle(g, 1, -18 + bob, 2.4); g.fill();
        g.fillStyle = '#ffe08a'; circle(g, 0, 7, 5); g.fill();
      } else if (tw.kind === 'frost') {
        g.strokeStyle = '#527f91'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 13); g.lineTo(0, 0 + bob); g.stroke();
        g.fillStyle = '#9beaff'; g.strokeStyle = '#1d3a4b'; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(-15, -1 + bob); g.quadraticCurveTo(-15, -22 + bob, 0, -26 + bob); g.quadraticCurveTo(15, -22 + bob, 15, -1 + bob); g.quadraticCurveTo(0, 4 + bob, -15, -1 + bob); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(-5, -8 + bob); g.lineTo(-5, -17 + bob); g.moveTo(5, -7 + bob); g.lineTo(5, -16 + bob); g.stroke();
        g.fillStyle = '#e5fbff'; circle(g, 0, 5, 4); g.fill();
        g.fillStyle = '#c0f5ff'; circle(g, 19, -9 + bob, 2); g.fill(); circle(g, -20, -15 + bob, 1.8); g.fill();
      } else if (tw.kind === 'spring') {
        g.fillStyle = '#397b69'; g.fillRect(-4, -8, 8, 22);
        g.fillStyle = '#59b789'; ellipse(g, 0, -10 + bob, 24, 16); g.fill();
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -13 + bob, 38, def.color, 0.32); g.restore();
        g.fillStyle = '#a9f5bd'; circle(g, -9, -14 + bob, 6); g.fill(); circle(g, 8, -18 + bob, 5); g.fill(); circle(g, 2, -8 + bob, 7); g.fill();
        g.fillStyle = '#e1ffc2'; circle(g, -2, -20 + bob, 3.4); g.fill();
        g.fillStyle = 'rgba(165,244,196,.5)'; ellipse(g, 0, 1, 18, 5); g.fill();
      }
      // 等级钉：三颗小金点
      for (let i = 0; i < lvl; i++) {
        g.fillStyle = '#ffe08a'; circle(g, (i - (lvl - 1) / 2) * 8, -43 + bob, 2.5); g.fill();
      }
      if (tw.disabled > 0) {
        g.strokeStyle = 'rgba(213,155,255,.8)'; g.lineWidth = 2.2; g.setLineDash([4, 5]); circle(g, 0, -4, 27); g.stroke(); g.setLineDash([]);
      }
      g.restore();
    },

    drawAlly(g, wt) {
      const run = this.run, a = run.ally, ch = a.character || run.character;
      if (!a) return;
      const moving = Math.hypot(a.vx, a.vy) > 16;
      const bob = moving ? Math.sin(a.walkT * TAU * 3.2) * 1.6 : Math.sin(this.time * 2.1 + 1.3) * .8;
      g.save();
      g.globalAlpha = a.downed ? .48 : .92;
      g.strokeStyle = 'rgba(255,225,154,.32)'; g.lineWidth = 2;
      g.beginPath(); g.arc(a.x, a.y + 8, 24 + Math.sin(this.time * 2.5) * 2, 0, TAU); g.stroke();
      const aim = a.aimTime > 0 ? a.aimAngle : a.facing;
      this.drawHeroSprite(g, ch, a.x, a.y + bob, .92, { gx: Math.cos(aim), gy: Math.sin(aim), time: this.time });
      const held2 = (a.inventory || []).find(w => { const d = B.WEAPON_BY_ID[w.id]; return d && d.type !== 'orbit'; });
      if (held2) this.drawHeldWeapon(g, a, held2, aim, wt);
      g.globalCompositeOperation = 'source-over'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const held2Def = held2 && B.WEAPON_BY_ID[held2.id];
      const hpHtml = B.fmtHp(a.hp == null ? a.maxHp : a.hp) + '/' + B.fmtHp(a.maxHp || 1);
      const label = a.downed ? `P2 倒地 · ${Math.max(0, 15 - (a.downTimer || 0)).toFixed(1)}s` : `P2 · ${held2Def ? held2Def.name : '芽灵'} · ♥${hpHtml} · ✦${a.gold || 0}`;
      g.font = '900 11px "Microsoft YaHei", sans-serif';
      const lw = Math.max(78, Math.ceil(g.measureText(label).width) + 16);
      g.fillStyle = 'rgba(5,22,21,.85)';
      g.beginPath(); g.roundRect ? g.roundRect(a.x - lw / 2, a.y - 57, lw, 20, 8) : g.rect(a.x - lw / 2, a.y - 57, lw, 20); g.fill();
      g.fillStyle = a.downed ? '#ffbf8a' : '#ffe29a'; g.fillText(label, a.x, a.y - 47);
      if (!a.downed) {
        const bw = 72, bx = a.x - bw / 2, by = a.y - 33, frac = clamp((a.hp || 0) / Math.max(1, a.maxHp || 1), 0, 1);
        g.fillStyle = 'rgba(5,22,21,.8)'; g.fillRect(bx - 1, by - 1, bw + 2, 6);
        g.fillStyle = frac < .35 ? '#ff819a' : '#8cf0ba'; g.fillRect(bx, by, bw * frac, 4);
      } else if ((a.reviveProgress || 0) > 0) {
        const bw = 72, bx = a.x - bw / 2, by = a.y - 33;
        g.fillStyle = 'rgba(5,22,21,.8)'; g.fillRect(bx - 1, by - 1, bw + 2, 6);
        g.fillStyle = '#ffe29a'; g.fillRect(bx, by, bw * clamp((a.reviveProgress || 0) / 2, 0, 1), 4);
      }
      g.restore();
    },

    drawHeroOcclusionHint(g, p, pal, wt) {
      const x = p.x, y = p.y - 12;
      g.save();
      g.globalCompositeOperation = 'lighter';
      glow(g, x, y, 42, pal.light, 0.2 + 0.06 * Math.sin(wt * 5));
      g.restore();
      g.save();
      g.globalAlpha = 0.66 + 0.18 * Math.sin(wt * 6);
      g.strokeStyle = pal.light; g.lineWidth = 2.3;
      g.setLineDash([5, 5]); g.lineDashOffset = -wt * 15;
      circle(g, x, p.y - 4, 20); g.stroke();
      g.setLineDash([]);
      g.fillStyle = pal.light;
      g.beginPath(); g.moveTo(x - 7, p.y - 39); g.lineTo(x + 7, p.y - 39); g.lineTo(x, p.y - 30); g.closePath(); g.fill();
      g.restore();
    },

    /* =========================================================
     *  主角绘制
     * ========================================================= */
    drawPlayerAndWeapons(g, wt) {
      const run = this.run, p = run.player, ch = run.character;
      const pal = ch.palette;
      const moving = Math.hypot(p.vx, p.vy) > 16;
      let gazeX = Math.cos(p.facing), gazeY = Math.sin(p.facing);
      if (p.aimTime > 0) { gazeX = Math.cos(p.aimAngle); gazeY = Math.sin(p.aimAngle); }
      const bob = moving ? Math.sin(p.walkT * TAU * 3.2) * 1.9 : Math.sin(this.time * 2.1) * 0.9;
      let alpha = 1;
      if (run.invuln > 0 && p.dashTime <= 0) {
        alpha = 0.62 + 0.38 * Math.abs(Math.sin(this.time * 33));
      }
      const inv = run.inventory;
      const rack = inv.filter(w => (B.WEAPON_BY_ID[w.id] || {}).type !== 'orbit');
      const held = rack[0] || null;
      const heldAim = p.aimTime > 0 ? p.aimAngle : p.facing;
      const heldBehind = !!held && Math.sin(heldAim) < -0.25;
      if (held && heldBehind) this.drawHeldWeapon(g, p, held, heldAim, wt);
      g.save();
      g.globalAlpha = alpha;
      this.drawHeroSprite(g, ch, p.x, p.y + bob, 1.16, { gx: gazeX, gy: gazeY, time: this.time });
      g.restore();
      if (held && !heldBehind) this.drawHeldWeapon(g, p, held, heldAim, wt);

      if (p.dashTime > 0) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        glow(g, p.x, p.y, 70, pal.light, 0.3);
        g.restore();
      }

      // 环绕主角的武器
      const floaters = held ? rack.slice(1) : rack;
      const n = floaters.length;
      if (n > 0) {
        for (let i = 0; i < n; i++) {
          const w = floaters[i];
          const baseA = p.facing;
          const ang = baseA + (i - (n - 1) / 2) * 0.64 + Math.sin(wt * 1.6 + i * 1.7) * 0.045 - Math.PI;
          const rad = 43;
          const wx = p.x + Math.cos(ang) * rad;
          const wy = p.y - 2 + Math.sin(ang) * rad * 0.85;
          const aim = w.flash > 0 ? w.targetAngle : p.aimAngle;
          if (w.flash > 0) {
            g.save();
            g.globalCompositeOperation = 'lighter';
            glow(g, wx, wy, 28, (B.WEAPON_BY_ID[w.id] || {}).color || '#fff', 0.32 * w.flash);
            g.restore();
          }
          this.drawWeaponSprite(g, w.id, wx, wy, 29, aim, 0.98);
        }
      }
      // 星环刃：沿真实轨道位置绘制，与伤害判定同步。
      for (const w of inv) {
        const def = B.WEAPON_BY_ID[w.id];
        if (!def || def.type !== 'orbit') continue;
        const nums = B.weaponNumbers(def, w.tier);
        const orbitR = w.orbitRadius || nums.range * (1 + (run.stats.range || 0) / 100);
        const count = nums.count;
        const flash = w.flash || 0;
        for (let i = 0; i < count; i++) {
          const a = (w.orbitAngle || 0) + i * TAU / count;
          const bx = p.x + Math.cos(a) * orbitR;
          const by = p.y + Math.sin(a) * orbitR;
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.strokeStyle = rgba(def.color, 0.16 + flash * 0.24);
          g.lineWidth = 4 + flash * 3;
          g.lineCap = 'round';
          g.beginPath(); g.arc(p.x, p.y, orbitR, a - 0.55, a + 0.06); g.stroke();
          glow(g, bx, by, 26 + flash * 10, def.color, 0.18 + flash * 0.28);
          g.restore();
          this.drawWeaponSprite(g, w.id, bx, by, 27, a + Math.PI / 2, 0.98);
        }
      }
    },

    drawHeldWeapon(g, p, w, aim, wt) {
      const def = B.WEAPON_BY_ID[w.id];
      if (!def) return;
      const recoil = w.flash || 0;
      const side = def.id === 'mirror_shield' ? -1 : 1;
      const reach = 24 - recoil * 4.5;
      const hx = p.x + Math.cos(aim) * reach + Math.cos(aim + Math.PI / 2) * side * 9;
      const hy = p.y - 3 + Math.sin(aim) * reach + Math.sin(aim + Math.PI / 2) * side * 8;
      const sway = Math.sin(wt * 2.4 + p.walkT * 2) * 0.045;
      const angle = aim - 0.07 + sway - recoil * 0.15 * side;
      g.save();
      g.globalCompositeOperation = 'lighter';
      glow(g, hx, hy, 30 + recoil * 26, def.color, 0.13 + recoil * 0.25);
      g.restore();
      this.drawWeaponSprite(g, w.id, hx, hy, 35 + (w.tier || 0) * 1.8, angle, 0.99);
      if (recoil > 0.42) {
        g.save();
        g.globalAlpha = Math.min(0.5, recoil * 0.36);
        g.strokeStyle = def.color; g.lineWidth = 2.2; g.lineCap = 'round';
        g.beginPath();
        g.moveTo(hx + Math.cos(aim) * 12, hy + Math.sin(aim) * 12);
        g.lineTo(hx + Math.cos(aim) * 28, hy + Math.sin(aim) * 28);
        g.stroke();
        g.restore();
      }
    },

    drawWeaponSprite(g, id, x, y, size, angle, alpha) {
      const img = this.weaponImages[id];
      if (!img || !img.complete || !img.naturalWidth) return;
      g.save();
      g.globalAlpha *= alpha == null ? 1 : alpha;
      g.translate(x, y);
      g.rotate(angle + Math.PI / 4);
      g.drawImage(img, -size / 2, -size / 2, size, size);
      g.restore();
    },

    /* =========================================================
     *  遮挡建筑 / 掩体
     * ========================================================= */
    drawObstacle(g, o, t) {
      const r = o.r, info = B.OBSTACLE_TYPES[o.type] || { name: '掩体', color: '#b9d5cb' };
      const sway = Math.sin(t * 0.85 + o.seed) * 0.015;
      const dark = '#071412';
      g.save();
      g.translate(o.x, o.y);
      g.lineJoin = 'round'; g.lineCap = 'round';
      // 地面投影
      g.fillStyle = 'rgba(0,0,0,.36)';
      ellipse(g, 0, r * 0.52, r * 1.13, r * 0.36); g.fill();

      switch (o.type) {
        case 'giant_mushroom': {
          g.save(); g.rotate(sway);
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -r * 0.55, r * 1.85, '#ffd27a', 0.16); g.restore();
          // 菇柄
          const stem = g.createLinearGradient(0, r * 0.5, 0, -r * 0.28);
          stem.addColorStop(0, '#7d6659'); stem.addColorStop(0.6, '#d4c2a6'); stem.addColorStop(1, '#f4e2bf');
          g.fillStyle = stem; g.strokeStyle = dark; g.lineWidth = Math.max(3, r * 0.075);
          g.beginPath(); g.moveTo(-r * 0.25, r * 0.52);
          g.quadraticCurveTo(-r * 0.37, r * 0.08, -r * 0.19, -r * 0.25);
          g.lineTo(r * 0.19, -r * 0.25);
          g.quadraticCurveTo(r * 0.33, r * 0.08, r * 0.28, r * 0.52);
          g.closePath(); g.fill(); g.stroke();
          g.strokeStyle = 'rgba(92,62,46,.4)'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(-r * 0.04, r * 0.4); g.quadraticCurveTo(-r * 0.14, r * 0.08, -r * 0.05, -r * 0.15); g.stroke();
          // 菌褶
          g.fillStyle = 'rgba(80,48,37,.55)'; ellipse(g, 0, -r * 0.18, r * 0.76, r * 0.18); g.fill();
          // 伞盖
          const cap = g.createLinearGradient(0, -r * 1.16, 0, r * 0.06);
          cap.addColorStop(0, '#fff2b6'); cap.addColorStop(0.42, '#f6bd5f'); cap.addColorStop(1, '#ad6035');
          g.fillStyle = cap; g.strokeStyle = dark; g.lineWidth = Math.max(3, r * 0.085);
          g.beginPath(); g.moveTo(-r * 1.12, -r * 0.12);
          g.bezierCurveTo(-r * 0.92, -r * 1.12, r * 0.82, -r * 1.18, r * 1.12, -r * 0.12);
          g.quadraticCurveTo(r * 0.64, r * 0.08, 0, r * 0.04);
          g.quadraticCurveTo(-r * 0.64, r * 0.08, -r * 1.12, -r * 0.12);
          g.closePath(); g.fill(); g.stroke();
          g.strokeStyle = 'rgba(255,247,196,.45)'; g.lineWidth = r * 0.075;
          g.beginPath(); g.arc(-r * 0.23, -r * 0.15, r * 0.7, Math.PI * 1.05, Math.PI * 1.42); g.stroke();
          g.fillStyle = 'rgba(255,248,211,.88)';
          for (const [sx, sy, sp] of [[-0.52, -0.48, 0.16], [0.14, -0.7, 0.18], [0.56, -0.32, 0.13], [-0.16, -0.25, 0.085]]) {
            ellipse(g, sx * r, sy * r, sp * r, sp * r * 0.68); g.fill();
          }
          // 柄脚小草
          g.strokeStyle = '#7cd491'; g.lineWidth = Math.max(2, r * 0.055);
          for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * r * 0.3, r * 0.48); g.quadraticCurveTo(k * r * 0.46, r * 0.3, k * r * 0.4, r * 0.12); g.stroke(); }
          g.restore();
          break;
        }
        case 'glow_shroom': {
          g.save(); g.rotate(sway * 1.2);
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -r * 0.6, r * 1.95, '#8feaff', 0.2); g.restore();
          const stem = g.createLinearGradient(0, r * 0.5, 0, -r * 0.3);
          stem.addColorStop(0, '#3c3981'); stem.addColorStop(0.55, '#b4b1ec'); stem.addColorStop(1, '#e9ecff');
          g.fillStyle = stem; g.strokeStyle = '#080b1b'; g.lineWidth = Math.max(3, r * 0.075);
          g.beginPath(); g.moveTo(-r * 0.23, r * 0.52);
          g.quadraticCurveTo(-r * 0.36, r * 0.08, -r * 0.18, -r * 0.26);
          g.lineTo(r * 0.18, -r * 0.26);
          g.quadraticCurveTo(r * 0.32, r * 0.08, r * 0.28, r * 0.52); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = 'rgba(38,26,83,.6)'; ellipse(g, 0, -r * 0.18, r * 0.77, r * 0.19); g.fill();
          const cap = g.createLinearGradient(0, -r * 1.2, 0, r * 0.07);
          cap.addColorStop(0, '#bffaff'); cap.addColorStop(0.4, '#7567ee'); cap.addColorStop(1, '#292369');
          g.fillStyle = cap; g.strokeStyle = '#080b1b'; g.lineWidth = Math.max(3, r * 0.085);
          g.beginPath(); g.moveTo(-r * 1.13, -r * 0.12);
          g.bezierCurveTo(-r * 0.9, -r * 1.18, r * 0.84, -r * 1.2, r * 1.13, -r * 0.12);
          g.quadraticCurveTo(r * 0.63, r * 0.06, 0, r * 0.04);
          g.quadraticCurveTo(-r * 0.63, r * 0.06, -r * 1.13, -r * 0.12);
          g.closePath(); g.fill(); g.stroke();
          g.strokeStyle = 'rgba(215,250,255,.4)'; g.lineWidth = r * 0.07;
          g.beginPath(); g.arc(-r * 0.2, -r * 0.18, r * 0.72, Math.PI * 1.02, Math.PI * 1.42); g.stroke();
          for (const [sx, sy, sp] of [[-0.52, -0.5, 0.12], [0.1, -0.72, 0.14], [0.53, -0.33, 0.09], [-0.1, -0.29, 0.07]]) {
            g.fillStyle = 'rgba(219,250,255,.82)'; ellipse(g, sx * r, sy * r, sp * r, sp * r * 0.66); g.fill();
          }
          for (let i = 0; i < 5; i++) {
            const a = t * 0.5 + i * 1.37 + o.seed;
            g.fillStyle = rgba('#a5f7ff', 0.35 + 0.3 * Math.sin(t * 2 + i));
            circle(g, Math.cos(a) * r * 1.15, -r * 0.55 + Math.sin(a * 1.4) * r * 0.8, 1.8 + (i % 2)); g.fill();
          }
          g.restore();
          break;
        }
        case 'mossy_rock': {
          g.fillStyle = 'rgba(2,13,12,.35)'; ellipse(g, 0, r * 0.46, r * 1.13, r * 0.34); g.fill();
          const rock = g.createLinearGradient(-r * 0.6, -r, r * 0.6, r * 0.6);
          rock.addColorStop(0, '#b9c8ae'); rock.addColorStop(0.45, '#6f8d80'); rock.addColorStop(1, '#314b47');
          g.fillStyle = rock; g.strokeStyle = dark; g.lineWidth = Math.max(3, r * 0.12);
          g.beginPath(); g.moveTo(-r * 1.02, r * 0.46); g.lineTo(-r * 0.95, -r * 0.08); g.lineTo(-r * 0.68, -r * 0.67);
          g.lineTo(-r * 0.18, -r * 0.96); g.lineTo(r * 0.43, -r * 0.82); g.lineTo(r * 0.9, -r * 0.4);
          g.lineTo(r * 1.02, r * 0.2); g.lineTo(r * 0.55, r * 0.58); g.lineTo(-r * 0.34, r * 0.64); g.closePath();
          g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.10)';
          g.beginPath(); g.moveTo(-r * 0.62, -r * 0.48); g.lineTo(-r * 0.16, -r * 0.8); g.lineTo(r * 0.26, -r * 0.68); g.lineTo(-r * 0.1, -r * 0.25); g.lineTo(-r * 0.68, -r * 0.12); g.closePath(); g.fill();
          g.fillStyle = 'rgba(107,183,123,.7)'; ellipse(g, -r * 0.42, -r * 0.59, r * 0.25, r * 0.12); g.fill();
          g.fillStyle = 'rgba(127,210,142,.62)'; ellipse(g, r * 0.22, -r * 0.76, r * 0.3, r * 0.12); g.fill();
          ellipse(g, r * 0.58, -r * 0.32, r * 0.17, r * 0.09); g.fill();
          g.strokeStyle = 'rgba(33,62,54,.55)'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(-r * 0.2, -r * 0.2); g.lineTo(r * 0.1, r * 0.08); g.lineTo(r * 0.02, r * 0.38); g.stroke();
          g.fillStyle = '#ffe99a'; circle(g, -r * 0.55, -r * 0.27, r * 0.075); g.fill(); circle(g, r * 0.55, -r * 0.56, r * 0.06); g.fill();
          break;
        }
        case 'hollow_log': {
          g.save(); g.rotate(-0.12 + sway * 0.8);
          const bark = g.createLinearGradient(0, -r * 0.46, 0, r * 0.5);
          bark.addColorStop(0, '#c29362'); bark.addColorStop(0.42, '#9f704a'); bark.addColorStop(1, '#56372a');
          g.fillStyle = bark; g.strokeStyle = dark; g.lineWidth = Math.max(3, r * 0.11);
          roundRectPath(g, -r * 1.05, -r * 0.43, r * 2.1, r * 0.9, r * 0.4); g.fill(); g.stroke();
          g.fillStyle = '#c59a6c'; ellipse(g, -r * 0.98, 0, r * 0.15, r * 0.42); g.fill(); g.stroke();
          g.fillStyle = '#3e2821'; ellipse(g, r * 0.97, 0, r * 0.28, r * 0.43); g.fill(); g.stroke();
          g.fillStyle = '#1c1214'; ellipse(g, r * 0.98, 0, r * 0.16, r * 0.27); g.fill();
          g.strokeStyle = 'rgba(52,32,23,.58)'; g.lineWidth = Math.max(1.6, r * 0.045);
          for (let i = 0; i < 5; i++) {
            const yy = -r * 0.27 + i * r * 0.13;
            g.beginPath(); g.moveTo(-r * 0.8, yy); g.quadraticCurveTo(-r * 0.18, yy - r * 0.06, r * 0.52, yy + r * 0.04); g.stroke();
          }
          g.strokeStyle = 'rgba(87,57,37,.6)'; g.lineWidth = 2;
          for (const rr of [0.07, 0.11]) { g.beginPath(); g.ellipse(-r * 0.985, 0, r * rr, r * rr * 2.4, 0, 0, TAU); g.stroke(); }
          g.fillStyle = 'rgba(91,165,120,.9)'; roundRectPath(g, -r * 0.55, -r * 0.54, r * 1.04, r * 0.2, r * 0.1); g.fill();
          g.fillStyle = '#ffeaa6'; ellipse(g, r * 0.27, -r * 0.58, r * 0.11, r * 0.07); g.fill(); ellipse(g, -r * 0.27, -r * 0.58, r * 0.07, r * 0.05); g.fill();
          g.restore();
          break;
        }
        case 'crystal_cluster': {
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -r * 0.75, r * 1.8, '#8de8ff', 0.18); g.restore();
          const shards = [
            [-0.52, 0.9, -0.32, 0.33, '#9a7fe9', '#efdcff'],
            [0.48, 1.18, 0.3, 0.3, '#7fd1f1', '#e3fbff'],
            [0.02, 2.25, -0.05 + sway, 0.4, '#80e7ff', '#f4fdff'],
            [-0.15, 1.55, 0.22, 0.28, '#9a8bf6', '#e8ddff'],
            [0.63, 0.68, 0.55, 0.23, '#69cde7', '#ccfbff']
          ];
          for (const [sx, h, tilt, w, c1, c2] of shards) {
            g.save(); g.translate(sx * r, r * 0.46); g.rotate(tilt);
            const cg = g.createLinearGradient(0, 0, 0, -h * r);
            cg.addColorStop(0, '#353270'); cg.addColorStop(0.36, c1); cg.addColorStop(1, c2);
            g.fillStyle = cg; g.strokeStyle = '#070c1c'; g.lineWidth = Math.max(2.5, r * 0.085);
            g.beginPath(); g.moveTo(0, 0); g.lineTo(-w * r * 0.9, -h * r * 0.36); g.lineTo(-w * r * 0.3, -h * r * 0.9);
            g.lineTo(w * r * 0.26, -h * r); g.lineTo(w * r * 0.86, -h * r * 0.56); g.lineTo(w * r * 0.7, 0); g.closePath();
            g.fill(); g.stroke();
            g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = Math.max(1.4, r * 0.04);
            g.beginPath(); g.moveTo(-w * r * 0.28, -h * r * 0.18); g.lineTo(-w * r * 0.14, -h * r * 0.79); g.stroke();
            g.restore();
          }
          break;
        }
        case 'basalt_spire': {
          const shards = [
            [-0.5, 1.45, -0.12, 0.38], [0.48, 1.9, 0.14, 0.42], [0.02, 2.62, 0.02 + sway, 0.5]
          ];
          for (const [sx, h, tilt, w] of shards) {
            g.save(); g.translate(sx * r, r * 0.55); g.rotate(tilt);
            const sg = g.createLinearGradient(0, 0, 0, -h * r);
            sg.addColorStop(0, '#2d242d'); sg.addColorStop(0.45, '#5a454b'); sg.addColorStop(1, '#9a7b73');
            g.fillStyle = sg; g.strokeStyle = dark; g.lineWidth = Math.max(3, r * 0.09);
            g.beginPath(); g.moveTo(-w * r * 0.9, 0); g.lineTo(-w * r * 0.7, -h * r * 0.63); g.lineTo(-w * r * 0.25, -h * r);
            g.lineTo(w * r * 0.18, -h * r * 0.9); g.lineTo(w * r * 0.68, -h * r * 0.68); g.lineTo(w * r, 0); g.closePath();
            g.fill(); g.stroke();
            g.strokeStyle = 'rgba(255,179,104,.82)'; g.lineWidth = Math.max(1.6, r * 0.055);
            g.beginPath(); g.moveTo(-w * r * 0.1, -h * r * 0.08); g.lineTo(-w * r * 0.36, -h * r * 0.38); g.lineTo(-w * r * 0.08, -h * r * 0.56);
            g.lineTo(w * r * 0.2, -h * r * 0.78); g.moveTo(-w * r * 0.08, -h * r * 0.56); g.lineTo(w * r * 0.3, -h * r * 0.42); g.stroke();
            g.strokeStyle = 'rgba(255,225,162,.45)'; g.lineWidth = Math.max(1, r * 0.025);
            g.beginPath(); g.moveTo(-w * r * 0.5, -h * r * 0.22); g.lineTo(-w * r * 0.46, -h * r * 0.56); g.stroke();
            g.restore();
          }
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, -r * 0.1, -r * 1.25, r * 1.4, '#ff9a61', 0.12); g.restore();
          break;
        }
        case 'charred_stump': {
          g.save(); g.rotate(sway * 0.5);
          const trunk = g.createLinearGradient(0, r * 0.6, 0, -r * 0.8);
          trunk.addColorStop(0, '#3b2725'); trunk.addColorStop(0.55, '#6e4736'); trunk.addColorStop(1, '#372326');
          g.fillStyle = trunk; g.strokeStyle = dark; g.lineWidth = Math.max(3, r * 0.1);
          g.beginPath(); g.moveTo(-r * 0.84, r * 0.52); g.quadraticCurveTo(-r * 0.7, r * 0.1, -r * 0.62, -r * 0.38);
          g.lineTo(-r * 0.4, -r * 0.74); g.lineTo(-r * 0.18, -r * 0.48); g.lineTo(r * 0.05, -r * 0.84);
          g.lineTo(r * 0.3, -r * 0.5); g.lineTo(r * 0.5, -r * 0.68); g.lineTo(r * 0.64, -r * 0.28);
          g.quadraticCurveTo(r * 0.8, r * 0.2, r * 0.92, r * 0.52); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#24181e'; ellipse(g, 0, -r * 0.41, r * 0.42, r * 0.14); g.fill();
          g.strokeStyle = 'rgba(255,172,91,.86)'; g.lineWidth = Math.max(1.8, r * 0.065);
          g.beginPath(); g.moveTo(-r * 0.25, -r * 0.15); g.lineTo(-r * 0.1, r * 0.05); g.lineTo(-r * 0.23, r * 0.25);
          g.moveTo(r * 0.25, -r * 0.1); g.lineTo(r * 0.12, r * 0.16); g.lineTo(r * 0.3, r * 0.34); g.stroke();
          g.strokeStyle = 'rgba(23,15,20,.55)'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(-r * 0.47, r * 0.2); g.quadraticCurveTo(-r * 0.35, r * 0.05, -r * 0.43, -r * 0.15); g.stroke();
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -r * 0.52, r * 1.35, '#ff9f5d', 0.16); g.restore();
          g.restore();
          break;
        }
        case 'pavilion': {
          g.save(); g.rotate(sway * 0.3);
          // 石台
          g.fillStyle = '#5d7280'; g.strokeStyle = dark; g.lineWidth = 4;
          ellipse(g, 0, r * 0.45, r * 1.18, r * 0.34); g.fill(); g.stroke();
          g.fillStyle = '#8196a1'; ellipse(g, 0, r * 0.36, r * 1.0, r * 0.27); g.fill(); g.stroke();
          g.strokeStyle = 'rgba(214,242,244,.34)'; g.lineWidth = 2;
          g.beginPath(); g.ellipse(0, r * 0.32, r * 0.82, r * 0.19, 0, 0.1, Math.PI - 0.1); g.stroke();
          // 朱红廊柱
          for (const sx of [-0.58, -0.19, 0.19, 0.58]) {
            const px = sx * r, pw = r * 0.1;
            const pg = g.createLinearGradient(px - pw, 0, px + pw, 0);
            pg.addColorStop(0, '#7f352f'); pg.addColorStop(0.5, '#df6757'); pg.addColorStop(1, '#6d2b2c');
            g.fillStyle = pg; g.strokeStyle = '#1a0c14'; g.lineWidth = 2.4;
            roundRectPath(g, px - pw, -r * 0.6, pw * 2, r * 1.04, pw * 0.55); g.fill(); g.stroke();
            g.fillStyle = '#ffd77e'; roundRectPath(g, px - pw * 1.25, -r * 0.59, pw * 2.5, r * 0.085, 2); g.fill();
          }
          // 横梁
          g.fillStyle = '#983e36'; g.strokeStyle = '#1a0c14'; g.lineWidth = 2.8;
          roundRectPath(g, -r * 0.63, -r * 0.72, r * 1.26, r * 0.17, r * 0.055); g.fill(); g.stroke();
          g.fillStyle = '#ffdb86'; for (let i = -2; i <= 2; i++) { circle(g, i * r * 0.2, -r * 0.635, r * 0.036); g.fill(); }
          // 檐下灯笼
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -r * 0.2, r * 0.68, '#ffd782', 0.25); g.restore();
          g.fillStyle = 'rgba(23,13,16,.55)'; roundRectPath(g, -r * 0.08, -r * 0.3, r * 0.16, r * 0.24, r * 0.06); g.fill();
          g.fillStyle = '#ffe494'; ellipse(g, 0, -r * 0.19, r * 0.1, r * 0.15); g.fill();
          g.fillStyle = 'rgba(255,208,106,.7)'; ellipse(g, 0, -r * 0.19, r * 0.045, r * 0.1); g.fill();
          // 青瓦屋顶
          const roof = g.createLinearGradient(0, -r * 1.36, 0, -r * 0.58);
          roof.addColorStop(0, '#80dfd3'); roof.addColorStop(0.45, '#3c8fa1'); roof.addColorStop(1, '#1d405c');
          g.fillStyle = roof; g.strokeStyle = dark; g.lineWidth = 4;
          g.beginPath(); g.moveTo(-r * 1.35, -r * 0.6);
          g.quadraticCurveTo(-r * 1.15, -r * 0.8, -r * 0.78, -r * 0.97);
          g.quadraticCurveTo(-r * 0.38, -r * 1.23, 0, -r * 1.38);
          g.quadraticCurveTo(r * 0.38, -r * 1.23, r * 0.78, -r * 0.97);
          g.quadraticCurveTo(r * 1.15, -r * 0.8, r * 1.35, -r * 0.6);
          g.quadraticCurveTo(r * 0.68, -r * 0.73, 0, -r * 0.69);
          g.quadraticCurveTo(-r * 0.68, -r * 0.73, -r * 1.35, -r * 0.6); g.closePath(); g.fill(); g.stroke();
          // 翘角
          g.strokeStyle = '#ffd37c'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(-r * 1.35, -r * 0.6); g.quadraticCurveTo(-r * 1.48, -r * 0.66, -r * 1.45, -r * 0.8); g.stroke();
          g.beginPath(); g.moveTo(r * 1.35, -r * 0.6); g.quadraticCurveTo(r * 1.48, -r * 0.66, r * 1.45, -r * 0.8); g.stroke();
          g.strokeStyle = 'rgba(224,255,248,.32)'; g.lineWidth = 2.2;
          for (const k of [-0.94, -0.62, -0.3, 0.0, 0.3, 0.62, 0.94]) {
            g.beginPath(); g.moveTo(k * r * 0.18, -r * 1.31 + Math.abs(k) * r * 0.25); g.quadraticCurveTo(k * r * 0.55, -r * 1.04, k * r * 0.92, -r * 0.69); g.stroke();
          }
          g.fillStyle = '#ffd77e'; circle(g, 0, -r * 1.39, r * 0.075); g.fill();
          roundRectPath(g, -r * 0.035, -r * 1.58, r * 0.07, r * 0.17, r * 0.035); g.fill();
          g.restore();
          break;
        }
        case 'stone_lantern': {
          g.save(); g.rotate(sway * 0.4);
          const stone = g.createLinearGradient(-r * 0.6, 0, r * 0.6, 0);
          stone.addColorStop(0, '#dbe6eb'); stone.addColorStop(0.52, '#98aab6'); stone.addColorStop(1, '#596f80');
          g.fillStyle = stone; g.strokeStyle = dark; g.lineWidth = Math.max(2.8, r * 0.11);
          roundRectPath(g, -r * 0.75, r * 0.36, r * 1.5, r * 0.25, r * 0.07); g.fill(); g.stroke();
          roundRectPath(g, -r * 0.2, -r * 0.5, r * 0.4, r * 0.92, r * 0.08); g.fill(); g.stroke();
          roundRectPath(g, -r * 0.56, -r * 0.72, r * 1.12, r * 0.25, r * 0.07); g.fill(); g.stroke();
          // 灯火小窗
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -r * 1.02, r * 1.5, '#ffe387', 0.32); g.restore();
          g.fillStyle = '#ffe99f'; g.strokeStyle = dark; g.lineWidth = Math.max(2.4, r * 0.085);
          roundRectPath(g, -r * 0.44, -r * 1.18, r * 0.88, r * 0.48, r * 0.07); g.fill(); g.stroke();
          g.strokeStyle = 'rgba(92,63,36,.6)'; g.lineWidth = 1.8;
          g.beginPath(); g.moveTo(0, -r * 1.16); g.lineTo(0, -r * 0.72); g.moveTo(-r * 0.22, -r * 1.16); g.lineTo(-r * 0.22, -r * 0.72); g.moveTo(r * 0.22, -r * 1.16); g.lineTo(r * 0.22, -r * 0.72); g.stroke();
          // 伞顶
          g.fillStyle = '#6b8796'; g.strokeStyle = dark; g.lineWidth = Math.max(2.6, r * 0.09);
          g.beginPath(); g.moveTo(-r * 0.8, -r * 1.16); g.quadraticCurveTo(-r * 0.42, -r * 1.4, 0, -r * 1.56);
          g.quadraticCurveTo(r * 0.42, -r * 1.4, r * 0.8, -r * 1.16); g.quadraticCurveTo(r * 0.32, -r * 1.25, 0, -r * 1.23);
          g.quadraticCurveTo(-r * 0.32, -r * 1.25, -r * 0.8, -r * 1.16); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#ffd67d'; circle(g, 0, -r * 1.64, r * 0.1); g.fill();
          g.restore();
          break;
        }
        case 'willow': {
          g.save(); g.rotate(sway * 0.8);
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -r * 1.2, r * 1.9, '#bcffc2', 0.11); g.restore();
          const trunk = g.createLinearGradient(-r * 0.2, 0, r * 0.3, 0);
          trunk.addColorStop(0, '#5a4035'); trunk.addColorStop(0.55, '#a4795d'); trunk.addColorStop(1, '#4c342e');
          g.fillStyle = trunk; g.strokeStyle = dark; g.lineWidth = Math.max(3, r * 0.085);
          g.beginPath(); g.moveTo(-r * 0.26, r * 0.52); g.quadraticCurveTo(-r * 0.12, r * 0.08, -r * 0.16, -r * 0.4);
          g.quadraticCurveTo(-r * 0.2, -r * 0.9, r * 0.06, -r * 1.22);
          g.quadraticCurveTo(r * 0.3, -r * 0.9, r * 0.24, -r * 0.35); g.quadraticCurveTo(r * 0.16, r * 0.08, r * 0.3, r * 0.52); g.closePath(); g.fill(); g.stroke();
          // 树冠与垂枝
          for (let k = 0; k < 16; k++) {
            const bx = (k - 7.5) * r * 0.13;
            const topY = -r * 1.15 - Math.sin(k * 1.7 + o.seed) * r * 0.12 - Math.abs(k - 7.5) * r * 0.042;
            const len = r * (1.12 + 0.27 * Math.sin(k * 2.1 + o.seed));
            const bend = Math.sin(t * 1.15 + o.seed + k * 0.7) * r * 0.075 + (k - 7.5) * r * 0.018;
            g.strokeStyle = rgba(k % 3 === 0 ? '#b2e895' : (k % 3 === 1 ? '#6cc58f' : '#479f7e'), 0.72);
            g.lineWidth = Math.max(1.6, r * 0.048);
            g.beginPath(); g.moveTo(bx * 0.3, -r * 0.44);
            g.quadraticCurveTo(bx * 1.15, topY, bx + bend, topY + len); g.stroke();
            for (let j = 0; j < 4; j++) {
              const kk = 0.3 + j * 0.19;
              const px = (1 - kk) * (1 - kk) * bx * 0.3 + 2 * (1 - kk) * kk * bx * 1.15 + kk * kk * (bx + bend);
              const py = (1 - kk) * (1 - kk) * -r * 0.44 + 2 * (1 - kk) * kk * topY + kk * kk * (topY + len);
              g.fillStyle = rgba(k % 2 ? '#a6e58c' : '#66bd8b', 0.72);
              ellipse(g, px + (j % 2 ? r * 0.06 : -r * 0.06), py, r * 0.1, r * 0.047); g.fill();
            }
          }
          // 树冠柔叶团
          for (let k = 0; k < 7; k++) {
            const a = k * 0.9 + o.seed, sx = Math.cos(a) * r * 0.46, sy = -r * 1.36 + Math.sin(a * 1.3) * r * 0.16;
            g.fillStyle = rgba(k % 2 ? '#80d39b' : '#58b488', 0.5); ellipse(g, sx, sy, r * 0.35, r * 0.16); g.fill();
          }
          g.restore();
          break;
        }
        case 'broken_column': {
          g.save(); g.rotate(sway * 0.25);
          const marble = g.createLinearGradient(-r * 0.65, 0, r * 0.65, 0);
          marble.addColorStop(0, '#e2e4f6'); marble.addColorStop(0.48, '#aeb1d5'); marble.addColorStop(1, '#63648f');
          g.fillStyle = marble; g.strokeStyle = dark; g.lineWidth = Math.max(3, r * 0.1);
          roundRectPath(g, -r * 0.98, r * 0.32, r * 1.96, r * 0.28, r * 0.07); g.fill(); g.stroke();
          roundRectPath(g, -r * 0.8, r * 0.08, r * 1.6, r * 0.28, r * 0.06); g.fill(); g.stroke();
          g.beginPath(); g.moveTo(-r * 0.6, r * 0.12); g.lineTo(-r * 0.58, -r * 1.5);
          g.lineTo(-r * 0.26, -r * 1.82); g.lineTo(r * 0.08, -r * 1.62); g.lineTo(r * 0.4, -r * 1.9);
          g.lineTo(r * 0.62, -r * 1.46); g.lineTo(r * 0.66, r * 0.12); g.closePath();
          g.fill(); g.stroke();
          g.strokeStyle = 'rgba(56,56,100,.38)'; g.lineWidth = Math.max(1.6, r * 0.045);
          for (const k of [-0.32, -0.12, 0.12, 0.32]) {
            g.beginPath(); g.moveTo(k * r, r * 0.02); g.lineTo(k * r * 0.88, -r * 1.5); g.stroke();
          }
          g.strokeStyle = '#ffd28b'; g.lineWidth = Math.max(1.8, r * 0.058);
          g.beginPath(); g.moveTo(-r * 0.1, -r * 1.35); g.lineTo(r * 0.12, -r * 1.08); g.lineTo(-r * 0.02, -r * 0.84); g.lineTo(r * 0.2, -r * 0.54); g.stroke();
          g.strokeStyle = 'rgba(255,246,204,.42)'; g.lineWidth = Math.max(1.4, r * 0.04);
          g.beginPath(); g.moveTo(-r * 0.48, -r * 0.12); g.lineTo(-r * 0.46, -r * 1.4); g.stroke();
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, r * 0.05, -r * 1.5, r * 0.6, '#ffd798', 0.14); g.restore();
          g.restore();
          break;
        }
        case 'star_arch': {
          g.save(); g.rotate(sway * 0.3);
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -r * 0.62, r * 1.75, '#9bbcff', 0.18); g.restore();
          const gate = g.createLinearGradient(-r * 0.8, 0, r * 0.8, 0);
          gate.addColorStop(0, '#d9d7f4'); gate.addColorStop(0.45, '#989bc8'); gate.addColorStop(1, '#5a5a8d');
          // 两侧门柱
          for (const sx of [-0.72, 0.72]) {
            g.fillStyle = gate; g.strokeStyle = dark; g.lineWidth = Math.max(3, r * 0.085);
            roundRectPath(g, sx * r - r * 0.2, -r * 0.82, r * 0.4, r * 1.4, r * 0.08); g.fill(); g.stroke();
            roundRectPath(g, sx * r - r * 0.3, r * 0.32, r * 0.6, r * 0.26, r * 0.07); g.fill(); g.stroke();
            g.fillStyle = 'rgba(255,215,141,.8)'; roundRectPath(g, sx * r - r * 0.09, -r * 0.55, r * 0.18, r * 0.56, r * 0.04); g.fill();
          }
          // 拱券
          g.strokeStyle = dark; g.lineWidth = r * 0.36;
          g.beginPath(); g.moveTo(-r * 0.72, -r * 0.82); g.quadraticCurveTo(0, -r * 2.05, r * 0.72, -r * 0.82); g.stroke();
          g.strokeStyle = '#9fa4d1'; g.lineWidth = r * 0.25;
          g.beginPath(); g.moveTo(-r * 0.72, -r * 0.82); g.quadraticCurveTo(0, -r * 2.05, r * 0.72, -r * 0.82); g.stroke();
          g.strokeStyle = 'rgba(244,241,255,.45)'; g.lineWidth = r * 0.065;
          g.beginPath(); g.moveTo(-r * 0.58, -r * 0.91); g.quadraticCurveTo(0, -r * 1.95, r * 0.58, -r * 0.91); g.stroke();
          // 星门光幕
          g.save();
          const portal = g.createLinearGradient(0, -r * 1.35, 0, r * 0.42);
          portal.addColorStop(0, 'rgba(124,191,255,.28)'); portal.addColorStop(0.55, 'rgba(164,116,255,.17)'); portal.addColorStop(1, 'rgba(93,195,255,.08)');
          g.fillStyle = portal; g.strokeStyle = 'rgba(184,220,255,.45)'; g.lineWidth = 2.2;
          g.beginPath(); g.ellipse(0, -r * 0.38, r * 0.5, r * 0.88, 0, 0, TAU); g.fill(); g.stroke();
          for (let k = 0; k < 3; k++) {
            g.strokeStyle = `rgba(206,230,255,${0.26 - k * 0.06})`; g.lineWidth = 1.6;
            g.beginPath(); g.ellipse(0, -r * 0.38, r * (0.32 - k * 0.07), r * (0.66 - k * 0.13), t * 0.15 + k * 0.55, 0.2, Math.PI * 1.45); g.stroke();
          }
          g.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 5; k++) {
            const a = t * 0.6 + k * 1.3 + o.seed, rr = r * (0.14 + (k % 3) * 0.12);
            g.fillStyle = 'rgba(242,236,255,.72)'; circle(g, Math.cos(a) * rr, -r * 0.38 + Math.sin(a * 1.3) * rr * 1.5, 1.5 + (k % 2)); g.fill();
          }
          g.restore();
          g.restore();
          break;
        }
        default: {
          g.fillStyle = info.color || '#8ca79d'; g.strokeStyle = dark; g.lineWidth = 4;
          ellipse(g, 0, 0, r, r * 0.8); g.fill(); g.stroke();
        }
      }
      // 受损：裂纹、受击微光与耐久条
      if (o.maxHp && o.hp < o.maxHp) {
        const frac = clamp(1 - o.hp / o.maxHp, 0, 1);
        g.save();
        g.globalAlpha = Math.min(0.92, 0.4 + frac * 0.55);
        g.strokeStyle = 'rgba(5,12,15,.92)'; g.lineCap = 'round'; g.lineJoin = 'round';
        const cracks = 1 + Math.floor(frac * 4);
        for (let i = 0; i < cracks; i++) {
          const a = o.seed * 1.9 + i * 2.05;
          let px = Math.cos(a) * r * 0.22, py = -r * (0.34 + 0.32 * (i % 3));
          g.lineWidth = Math.max(1.7, r * 0.06);
          g.beginPath(); g.moveTo(px, py);
          for (let k = 0; k < 3; k++) {
            px += Math.sin(o.seed + i * 2.3 + k * 1.9) * r * 0.3;
            py += r * 0.23;
            g.lineTo(px, py);
          }
          g.stroke();
        }
        g.restore();
      }
      if (o.hitFlash > 0) {
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, 0, -r * 0.42, r * 1.55, info.glow || info.color, 0.22 * o.hitFlash);
        g.restore();
      }
      g.restore();
      if (!o.dead && o.maxHp && o.hp < o.maxHp) this.drawObstacleHealth(g, o);
    },

    drawObstacleHealth(g, o) {
      const w = Math.max(38, o.r * 1.06), h = 6;
      const x = o.x - w / 2, y = o.y - o.r * (COVER_TOP[o.type] || 1.6) - 17;
      g.save();
      roundRectPath(g, x - 2.5, y - 2.5, w + 5, h + 5, h / 2 + 2.5);
      g.fillStyle = 'rgba(3,12,14,.84)'; g.fill();
      g.strokeStyle = 'rgba(190,229,212,.28)'; g.lineWidth = 1.1; g.stroke();
      const frac = clamp(o.hp / o.maxHp, 0, 1);
      if (frac > 0) {
        roundRectPath(g, x, y, Math.max(2.5, w * frac), h, h / 2);
        g.fillStyle = frac > 0.55 ? '#9fe7ad' : (frac > 0.28 ? '#ffd16f' : '#ff987e');
        g.fill();
      }
      // 一颗小“砖”形标记，提示这是可被击破的掩体
      g.fillStyle = 'rgba(237,255,246,.8)';
      roundRectPath(g, x - 7, y - 5, 12, 9, 2); g.fill();
      g.fillStyle = 'rgba(4,20,19,.72)';
      g.fillRect(x - 4.5, y - 3.5, 2, 2.5); g.fillRect(x - 1.5, y - 3.5, 2, 2.5); g.fillRect(x - 4.5, y, 2, 1.5); g.fillRect(x - 1.5, y, 2, 1.5);
      g.restore();
    },

    drawAyaRealistic(g, ch, t, opts) {
      // v5 Alpha 去AI化代表角色：阿芽写实芽灵，去掉大黑眼/腮红/厚黑描边，改为湿润种荚表皮、叶脉、根须和不对称双叶。
      const gx = clamp((opts && opts.gx) || 0, -1, 1), gy = clamp((opts && opts.gy) || 0, -1, 1);
      const blink = Math.abs(Math.sin(t * .83 + 1.3)) > .992 ? .18 : 1;
      g.save();
      g.translate(0, 20); g.rotate(Math.sin(t * 1.65) * .015); g.translate(0, -20);
      g.fillStyle = 'rgba(0,0,0,.34)'; ellipse(g, 0, 20, 18, 5.6); g.fill();
      g.strokeStyle = '#35442d'; g.lineWidth = 3.7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-7, 16); g.quadraticCurveTo(-12, 20, -15, 20); g.moveTo(7, 16); g.quadraticCurveTo(13, 19, 15, 19); g.stroke();
      g.strokeStyle = 'rgba(141,156,113,.55)'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(-8, 17); g.quadraticCurveTo(-11, 19, -13, 19); g.moveTo(8, 17); g.quadraticCurveTo(12, 18, 14, 18); g.stroke();
      const grd = g.createLinearGradient(0, -19, 0, 18);
      grd.addColorStop(0, '#c4c39d'); grd.addColorStop(.35, '#8c9e70'); grd.addColorStop(1, '#3c4936');
      g.fillStyle = grd; g.strokeStyle = '#2a3324'; g.lineWidth = 1.9;
      g.beginPath(); g.moveTo(-4, -16); g.bezierCurveTo(-12, -15, -15, -5, -13.6, 3.5); g.bezierCurveTo(-12, 13, -5, 18.3, 4.5, 17.7); g.bezierCurveTo(12.5, 17, 16, 7, 14.2, -2.6); g.bezierCurveTo(12.1, -12.4, 5.4, -17, -4, -16); g.closePath(); g.fill(); g.stroke();
      g.save(); g.globalAlpha *= .28; g.strokeStyle = '#eadbb0'; g.lineWidth = .9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-8, -10); g.quadraticCurveTo(-11, 0, -9, 10); g.moveTo(-2.5, -13); g.quadraticCurveTo(-4, 2, -1, 13); g.moveTo(4, -13); g.quadraticCurveTo(8, 0, 6, 11); g.moveTo(9.5, -7); g.quadraticCurveTo(11, 1, 10, 8); g.stroke(); g.restore();
      g.save(); g.globalAlpha *= .35; g.fillStyle = '#34452d'; g.beginPath(); g.ellipse(-8.5, 7.5, 4.4, 7.5, -.5, 0, TAU); g.fill(); g.restore();
      g.strokeStyle = '#4e6540'; g.lineWidth = 2.55;
      g.beginPath(); g.moveTo(0, -15); g.quadraticCurveTo(-.5, -22, -1.6, -26.5); g.stroke();
      g.beginPath(); g.moveTo(-1, -25); g.bezierCurveTo(-8, -25, -16, -29.5, -21, -38); g.bezierCurveTo(-10, -37, -3, -32, -.4, -25.3); g.closePath(); g.fillStyle = '#7c945f'; g.strokeStyle = '#2e3d2a'; g.lineWidth = 1.35; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-.6, -25); g.bezierCurveTo(6, -25.8, 15.5, -31.4, 19.8, -40); g.bezierCurveTo(9.6, -37.7, 2.9, -31.4, -.5, -25.2); g.closePath(); g.fillStyle = '#9aaa6e'; g.fill(); g.stroke();
      g.strokeStyle = 'rgba(48,62,39,.7)'; g.lineWidth = .8;
      g.beginPath(); g.moveTo(-2.3, -26); g.quadraticCurveTo(-10, -30, -17, -35); g.moveTo(-.7, -26); g.quadraticCurveTo(8, -30, 15.5, -36.5); g.moveTo(-11, -31); g.lineTo(-12, -35); g.moveTo(8, -31); g.lineTo(10, -35); g.stroke();
      g.fillStyle = 'rgba(218,227,183,.82)'; g.beginPath(); g.ellipse(10.2, -38.8, 1.4, 1.9, .4, 0, TAU); g.fill();
      const ex = gx * 1.25, ey = gy * 1.05;
      g.fillStyle = '#1b2118'; g.beginPath(); g.ellipse(-5.1 + ex, -2.3 + ey, 2.05, 3.15 * blink, .12, 0, TAU); g.fill(); g.beginPath(); g.ellipse(5.4 + ex, -2.1 + ey, 2.05, 3.15 * blink, -.12, 0, TAU); g.fill();
      if (blink > .5) {
        g.fillStyle = 'rgba(151,121,73,.62)'; g.beginPath(); g.ellipse(-4.9 + ex, -1 + ey, 1.15, 1.45, .12, 0, TAU); g.fill(); g.beginPath(); g.ellipse(5.2 + ex, -.8 + ey, 1.15, 1.45, -.12, 0, TAU); g.fill();
        g.fillStyle = 'rgba(244,239,214,.94)'; circle(g, -5.65 + ex, -3.4 + ey, .62); g.fill(); circle(g, 4.85 + ex, -3.2 + ey, .62); g.fill();
      }
      g.strokeStyle = '#3c4e35'; g.lineWidth = .95; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-7.5 + ex, -7 + ey); g.quadraticCurveTo(-4.3 + ex, -8.3 + ey, -2.2 + ex, -7 + ey); g.moveTo(2.8 + ex, -6.9 + ey); g.quadraticCurveTo(5.2 + ex, -8.2 + ey, 7.7 + ex, -7.2 + ey); g.stroke();
      g.strokeStyle = '#293226'; g.lineWidth = 1.15; g.beginPath(); g.moveTo(-1.8, 5.1); g.quadraticCurveTo(0, 6.2, 2, 5); g.stroke();
      g.fillStyle = 'rgba(202,183,130,.78)'; circle(g, -5.4, 10.4, .62); g.fill(); circle(g, 3.8, 13.7, .45); g.fill();
      g.restore();
    },

    drawHeroSprite(g, ch, x, y, s, opts) {
      opts = opts || {};
      const pal = ch.palette;
      const t = opts.time || 0;
      const gx = clamp(opts.gx == null ? -0.3 : opts.gx, -1, 1);
      const gy = clamp(opts.gy == null ? 0 : opts.gy, -1, 1);
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      // v3.6 角色微动画：以脚底为轴的呼吸摇摆 + 偶发眨眼（只改绘制，不改命中框）。
      const idleT = t * 1.8 + ((ch.id && ch.id.charCodeAt(0)) || 0);
      const blink = Math.abs(Math.sin(t * 0.83 + ((ch.id && ch.id.charCodeAt(1)) || 0) * 0.7)) > 0.992 ? 0.16 : 1;
      g.translate(0, 20); g.rotate(Math.sin(idleT) * 0.018); g.translate(0, -20);

      // 影子
      g.fillStyle = 'rgba(0,0,0,.34)';
      ellipse(g, 0, 20, 18, 6.2); g.fill();

      // 不同角色的背后装饰
      if (ch.id === 'ying') {
        g.save();
        g.fillStyle = 'rgba(200,240,255,.23)'; g.strokeStyle = 'rgba(172,236,255,.68)'; g.lineWidth = 1.8;
        g.save(); g.translate(-15, -4); g.rotate(-0.42); ellipse(g, 0, 0, 8, 17); g.fill(); g.stroke(); g.restore();
        g.save(); g.translate(15, -4); g.rotate(0.42); ellipse(g, 0, 0, 8, 17); g.fill(); g.stroke(); g.restore();
        g.restore();
      }
      if (ch.id === 'bao') {
        const petalAngles = [-2.74, -2.15, -1.57, -1.0, -0.4];
        for (let i = 0; i < petalAngles.length; i++) {
          drawLeaf(g, 0, -13, i === 2 ? 29 : 25, 10, petalAngles[i], i % 2 === 0 ? pal.leaf : pal.accent, '#061713', 2.1);
        }
      }
      if (ch.id === 'jue') {
        drawLeaf(g, -1, -15, 22, 5.5, -2.25, pal.leaf, '#061713', 1.9);
        drawLeaf(g, 0, -16, 25, 6, -1.78, pal.dark, '#061713', 1.9);
        drawLeaf(g, 2, -15, 20, 5.2, -1.16, pal.leaf, '#061713', 1.9);
      }
      // v4.3 三位新芽斗士的专属轮廓：荷叶水环 / 竹荪菌裙 / 松针披风。
      if (ch.id === 'ouou') {
        g.save(); g.strokeStyle = 'rgba(202,251,221,.28)'; g.lineWidth = 2.6;
        g.beginPath(); g.ellipse(0, 15, 29 + Math.sin(t * 1.7) * 1.8, 9.5, 0, 0, TAU); g.stroke();
        drawLeaf(g, -2, -12, 29, 11, -2.36, pal.leaf, '#061713', 1.9);
        drawLeaf(g, 3, -12, 27, 10, -0.72, pal.leaf, '#061713', 1.9);
        g.restore();
      }
      if (ch.id === 'zhusun') {
        g.save();
        g.fillStyle = 'rgba(249,255,226,.25)'; g.strokeStyle = 'rgba(126,154,92,.8)'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(-17, 4); g.quadraticCurveTo(-22, 17, -25, 22);
        for (let i = 0; i < 5; i++) g.quadraticCurveTo(-22 + i * 11, 27 + (i % 2) * 2, -17 + i * 8.5, 22 - i * 1.2);
        g.quadraticCurveTo(22, 17, 17, 4); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(126,154,92,.52)'; g.lineWidth = 1;
        for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-15 + i * 7, 7); g.quadraticCurveTo(-14 + i * 7, 16, -17 + i * 8.5, 22 - i * 1.2); g.stroke(); }
        g.restore();
      }
      if (ch.id === 'songzhen') {
        g.save();
        for (let i = -2; i <= 2; i++) drawLeaf(g, 0, -13, 27 - Math.abs(i) * 3, 4.2, -1.57 + i * 0.38, i % 2 ? pal.dark : pal.leaf, '#061713', 1.6);
        g.fillStyle = 'rgba(255,217,126,.25)'; g.strokeStyle = 'rgba(255,222,145,.75)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(15, 11); g.quadraticCurveTo(25, 5, 21, -2); g.quadraticCurveTo(17, 5, 15, 11); g.closePath(); g.fill(); g.stroke();
        g.restore();
      }

      // 脚
      g.fillStyle = pal.dark; g.strokeStyle = '#061713'; g.lineWidth = 2.3;
      ellipse(g, -8.5, 17, 5.2, 3.9); g.fill(); g.stroke();
      ellipse(g, 8.5, 17, 5.2, 3.9); g.fill(); g.stroke();

      // 圆滚滚的身体
      const grd = g.createLinearGradient(0, -18, 0, 18);
      grd.addColorStop(0, pal.light); grd.addColorStop(0.34, pal.body); grd.addColorStop(1, pal.dark);
      g.fillStyle = grd; g.strokeStyle = '#061713'; g.lineWidth = 2.6;
      ellipse(g, 0, 0, 18, 19); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.17)';
      ellipse(g, 0, 7, 11, 9); g.fill();
      g.fillStyle = 'rgba(255,255,255,.2)';
      ellipse(g, -7.4, -10, 6, 3.3); g.fill();
      // v4.3 材质小纹：莲藕节、竹节亮环、松脂琥珀斑。
      if (ch.id === 'ouou') {
        g.save(); g.strokeStyle = 'rgba(31,105,91,.38)'; g.lineWidth = 1.7;
        g.beginPath(); g.arc(-7, 2, 11, -1.05, 1.0); g.stroke();
        g.beginPath(); g.arc(8, 6, 7, -0.7, 1.25); g.stroke();
        g.fillStyle = 'rgba(255,241,205,.3)'; for (let i = 0; i < 3; i++) { circle(g, -10 + i * 3.3, 8 + (i % 2) * 1.7, 1.15); g.fill(); }
        g.restore();
      } else if (ch.id === 'zhusun') {
        g.save(); g.strokeStyle = 'rgba(116,131,79,.55)'; g.lineWidth = 1.35;
        for (const y of [-7, 5]) { g.beginPath(); g.moveTo(-14, y - 1.2); g.quadraticCurveTo(0, y + 2.2, 14, y - 1.2); g.stroke(); }
        g.strokeStyle = 'rgba(255,255,231,.38)'; g.lineWidth = 1.3;
        g.beginPath(); g.moveTo(-11, -9.2); g.quadraticCurveTo(0, -6.4, 11, -9.2); g.stroke();
        g.restore();
      } else if (ch.id === 'songzhen') {
        g.save();
        g.fillStyle = 'rgba(255,224,141,.42)'; g.strokeStyle = 'rgba(111,71,36,.55)'; g.lineWidth = 1.2;
        for (const [ax, ay, r] of [[-8, 5, 3.2], [6, 9, 2.2], [10, -1, 1.6]]) { g.beginPath(); g.arc(ax, ay, r, 0, TAU); g.fill(); g.stroke(); }
        g.strokeStyle = 'rgba(109,73,41,.42)'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(-13, -7); g.lineTo(-5, -10); g.moveTo(8, -10); g.lineTo(14, -7); g.stroke();
        g.restore();
      }

      // 头饰 / 嫩芽 / 帽子
      if (ch.id === 'aya') {
        g.strokeStyle = '#368c60'; g.lineWidth = 2.5;
        g.beginPath(); g.moveTo(0, -16); g.quadraticCurveTo(-1, -23, 0, -27); g.stroke();
        drawLeaf(g, 0, -26, 15, 6.3, -2.55, pal.leaf, '#061713', 2.1);
        drawLeaf(g, 0, -26, 16, 6.5, -0.62, pal.leaf, '#061713', 2.1);
        g.fillStyle = pal.accent; circle(g, 4, -29, 2.1); g.fill();
      } else if (ch.id === 'lili') {
        g.fillStyle = '#b77c43'; g.strokeStyle = '#061713'; g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(-20, -4); g.quadraticCurveTo(-21, -20, -5, -25);
        g.lineTo(-8.5, -33); g.lineTo(0.5, -26); g.lineTo(7, -34); g.lineTo(9, -25);
        g.quadraticCurveTo(21, -19, 20, -4);
        g.quadraticCurveTo(11, -12, 0, -9); g.quadraticCurveTo(-10, -12, -20, -4); g.closePath();
        g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,222,170,.45)'; g.lineWidth = 2;
        g.beginPath(); g.arc(-6, -13, 10, Math.PI * 1.05, Math.PI * 1.55); g.stroke();
        g.fillStyle = '#6b3f2c'; roundRectPath(g, -2.5, -35, 5, 9, 2.5); g.fill();
      } else if (ch.id === 'ying') {
        g.strokeStyle = pal.dark; g.lineWidth = 2.3;
        g.beginPath(); g.moveTo(-5, -16); g.quadraticCurveTo(-10, -26, -12, -31); g.stroke();
        g.beginPath(); g.moveTo(5, -16); g.quadraticCurveTo(11, -26, 14, -30); g.stroke();
        g.fillStyle = 'rgba(255,228,128,.23)'; circle(g, -12, -32, 7); g.fill(); circle(g, 14, -31, 7); g.fill();
        g.fillStyle = pal.accent; circle(g, -12, -32, 3.5); g.fill(); circle(g, 14, -31, 3.5); g.fill();
        g.fillStyle = 'rgba(255,250,210,.9)'; circle(g, -13.3, -33.2, 1.1); g.fill(); circle(g, 12.8, -32.3, 1.1); g.fill();
      } else if (ch.id === 'bao') {
        g.strokeStyle = '#3d8a58'; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(0, -18); g.quadraticCurveTo(2, -26, 2, -30); g.stroke();
        drawLeaf(g, 2, -29, 13, 5.2, -0.9, '#8ee0a0', '#061713', 1.9);
        drawLeaf(g, 2, -28, 12, 5.0, -2.46, '#8ee0a0', '#061713', 1.9);
      } else if (ch.id === 'jue') {
        g.fillStyle = pal.accent; g.strokeStyle = '#061713'; g.lineWidth = 1.8;
        drawLeaf(g, 5, -18, 16, 5, -0.2, pal.accent, '#061713', 1.8);
      } else if (ch.id === 'ouou') {
        g.strokeStyle = '#3c8878'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, -18); g.quadraticCurveTo(-1, -25, 0, -29); g.stroke();
        drawLeaf(g, -2, -26, 19, 8, -2.55, pal.leaf, '#061713', 2.0);
        drawLeaf(g, 2, -26, 19, 8, -0.58, pal.leaf, '#061713', 2.0);
        g.fillStyle = '#ffe3b1'; g.strokeStyle = '#061713'; g.lineWidth = 1.4;
        g.beginPath(); g.ellipse(0, -29, 6.2, 3.6, 0, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = 'rgba(206,144,82,.75)'; for (let i = -1; i <= 1; i++) { circle(g, i * 2.4, -29, 0.65); g.fill(); }
      } else if (ch.id === 'zhusun') {
        g.strokeStyle = '#748e54'; g.lineWidth = 2.1; g.beginPath(); g.moveTo(0, -18); g.quadraticCurveTo(1, -25, 1, -29); g.stroke();
        drawLeaf(g, 0, -22, 17, 6.1, -1.57, pal.leaf, '#061713', 1.9);
        g.fillStyle = 'rgba(249,255,228,.52)'; g.strokeStyle = 'rgba(126,154,92,.8)'; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(-12, -20); g.quadraticCurveTo(0, -31, 12, -20); g.quadraticCurveTo(0, -24, -12, -20); g.closePath(); g.fill(); g.stroke();
      } else if (ch.id === 'songzhen') {
        for (let i = -1; i <= 1; i++) drawLeaf(g, i * 3, -21, 13, 4.3, -1.57 + i * 0.46, i === 0 ? pal.leaf : pal.accent, '#061713', 1.7);
        g.fillStyle = '#ffd16f'; g.strokeStyle = '#5e4528'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -22); g.lineTo(4.2, -27); g.lineTo(0, -31); g.lineTo(-4.2, -27); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,224,.75)'; circle(g, -1.1, -28, 1.05); g.fill();
      }

      // 眼睛（随视线轻微移动）
      const ex = gx * 2.5, ey = gy * 2.1;
      g.fillStyle = '#061612';
      ellipse(g, -7 + ex, -2 + ey, 3.35, 4.9 * blink); g.fill();
      ellipse(g, 7 + ex, -2 + ey, 3.35, 4.9 * blink); g.fill();
      g.fillStyle = '#fff';
      if (blink > 0.5) {
        circle(g, -8.1 + ex, -4 + ey, 1.3); g.fill();
        circle(g, 5.9 + ex, -4 + ey, 1.3); g.fill();
      }
      if (ch.id === 'ying') {
        g.fillStyle = '#fff4b3'; circle(g, -5.9 + ex, 0.1 + ey, 0.8); g.fill(); circle(g, 8.1 + ex, 0.1 + ey, 0.8); g.fill();
      }

      // 腮红
      g.globalAlpha *= 0.5; g.fillStyle = pal.cheek;
      ellipse(g, -11.5 + ex * 0.3, 5 + ey * 0.3, 3.2, 2); g.fill();
      ellipse(g, 11.5 + ex * 0.3, 5 + ey * 0.3, 3.2, 2); g.fill();
      g.globalAlpha /= 0.5;

      // 眉毛
      if (ch.id === 'lili' || ch.id === 'jue') {
        g.strokeStyle = ch.id === 'lili' ? '#4d2c20' : '#0d3c34'; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(-11 + ex, -10 + ey); g.lineTo(-4.5 + ex, -8 + ey); g.stroke();
        g.beginPath(); g.moveTo(11 + ex, -10 + ey); g.lineTo(4.5 + ex, -8 + ey); g.stroke();
      }

      // 嘴巴
      g.strokeStyle = '#061612'; g.lineWidth = 1.95; g.fillStyle = '#061612';
      if (ch.id === 'jue') {
        g.beginPath(); g.moveTo(-3, 8 + ey * 0.2); g.quadraticCurveTo(0, 7, 3, 8 + ey * 0.2); g.stroke();
      } else {
        g.beginPath(); g.moveTo(-3, 7.2 + ey * 0.25); g.quadraticCurveTo(0, 10.5 + ey * 0.25, 3, 7.2 + ey * 0.25); g.stroke();
        if (ch.id === 'lili') {
          g.beginPath(); g.moveTo(1.1, 8.6); g.lineTo(2.2, 11.2); g.lineTo(3.2, 8.7); g.closePath(); g.fill();
        }
      }
      g.restore();
    },

    /* =========================================================
     *  敌人绘制
     * ========================================================= */
    drawBrotatoBoss(g, e, pal, t) {
      /* Brotato 式六位首领重绘：超大圆豆体、亮眼、粗描边与专属王冠/菌盖/巨角/星翅。 */
      const r = e.r, kind = e.kind, K = '#061713';
      const lw = Math.max(4, r * 0.058);
      const enr = e.enraged || (kind === 'boss_final' && (e.phase || 1) >= 3);
      const breathe = 1 + Math.sin(t * 2.4 + e.seed) * 0.02;
      const grad = (cy, ry, a, b, c) => {
        const grd = g.createLinearGradient(0, cy - ry, 0, cy + ry);
        grd.addColorStop(0, a || pal[2]); grd.addColorStop(0.42, b || pal[0]); grd.addColorStop(1, c || pal[1]);
        return grd;
      };
      const gaze = gazeToTarget(this, e);
      const eye = (x, y, rx, ry) => {
        g.fillStyle = '#fffdf2'; g.strokeStyle = K; g.lineWidth = Math.max(2.2, r * 0.036);
        ellipse(g, x, y, rx, ry); g.fill(); g.stroke();
        const prx = Math.max(1.5, rx * 0.45), pry = Math.max(1.7, ry * 0.48);
        const px = x + gaze.x * rx * 0.16, py = y + gaze.y * ry * 0.14 + Math.min(0.5, ry * 0.02);
        g.fillStyle = '#12171d'; ellipse(g, px, py, prx, pry); g.fill();
        g.fillStyle = '#fff'; circle(g, px - prx * 0.36, py - pry * 0.35, Math.max(1.6, prx * 0.4)); g.fill();
        if (prx > 2.2) { g.fillStyle = 'rgba(255,255,255,.7)'; circle(g, px + prx * 0.34, py + pry * 0.32, Math.max(0.9, prx * 0.15)); g.fill(); }
      };
      const brows = (y, color, tilt) => {
        g.strokeStyle = color || K; g.lineWidth = Math.max(3, r * 0.062); g.lineCap = 'round';
        g.beginPath(); g.moveTo(-r * 0.56, y - (tilt || 0) * r); g.lineTo(-r * 0.14, y + r * 0.09); g.stroke();
        g.beginPath(); g.moveTo(r * 0.56, y - (tilt || 0) * r); g.lineTo(r * 0.14, y + r * 0.09); g.stroke();
      };
      const feet = (cy, spread, rx, ry) => {
        g.fillStyle = pal[1]; g.strokeStyle = K; g.lineWidth = lw * 0.75;
        for (const sx of [-1, 1]) { ellipse(g, sx * spread, cy, rx, ry); g.fill(); g.stroke(); }
      };
      const star4 = (x, y, rad, col) => {
        g.fillStyle = col;
        g.beginPath(); g.moveTo(x, y - rad); g.lineTo(x + rad * .32, y - rad * .32); g.lineTo(x + rad, y); g.lineTo(x + rad * .32, y + rad * .32); g.lineTo(x, y + rad); g.lineTo(x - rad * .32, y + rad * .32); g.lineTo(x - rad, y); g.lineTo(x - rad * .32, y - rad * .32); g.closePath(); g.fill();
      };
      g.save();
      g.fillStyle = 'rgba(0,0,0,.38)'; ellipse(g, 0, r * 0.98, r * 1.05, r * 0.3); g.fill();
      if (enr || e.elite) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, r * 1.75, enr ? '#ff7a6a' : pal[3], 0.18 + 0.05 * Math.sin(t * 4)); g.restore(); }
      g.scale(breathe, breathe);

      if (kind === 'boss_crown') {
        feet(r * 0.92, r * 0.62, r * 0.32, r * 0.19);
        g.fillStyle = pal[1]; g.strokeStyle = K; g.lineWidth = lw * 0.85;
        for (const sx of [-1, 1]) { ellipse(g, sx * r * 0.94, r * 0.18, r * 0.18, r * 0.34); g.fill(); g.stroke(); }
        g.fillStyle = grad(0, r * 0.98); g.strokeStyle = K; g.lineWidth = lw;
        ellipse(g, 0, r * 0.02, r * 0.94, r * 0.98); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.16)'; ellipse(g, -r * 0.34, -r * 0.4, r * 0.3, r * 0.2); g.fill();
        for (const [px, py, pr] of [[-0.62, 0.5, 0.11], [0.64, 0.36, 0.09], [0.48, 0.72, 0.07], [-0.38, 0.76, 0.06]]) { g.fillStyle = pal[2]; circle(g, px * r, py * r, pr * r); g.fill(); }
        // 巨型荆棘王冠
        g.fillStyle = grad(-r * 0.92, r * 0.45, pal[2], pal[0], pal[1]); g.strokeStyle = K; g.lineWidth = lw;
        g.beginPath();
        g.moveTo(-r * .72, -r * .68); g.lineTo(-r * .92, -r * 1.26); g.lineTo(-r * .45, -r * 1.0);
        g.lineTo(-r * .32, -r * 1.48); g.lineTo(-r * .08, -r * 1.06); g.lineTo(r * .14, -r * 1.56); g.lineTo(r * .35, -r * 1.02);
        g.lineTo(r * .78, -r * 1.3); g.lineTo(r * .72, -r * .66); g.quadraticCurveTo(0, -r * .84, -r * .72, -r * .68); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = pal[3];
        for (const [px, py, pr] of [[-0.66, -0.92, 0.07], [0.14, -1.07, 0.075], [0.55, -0.88, 0.055]]) { circle(g, px * r, py * r, pr * r); g.fill(); }
        eye(-r * .33, -r * .08, r * .24, r * .3); eye(r * .33, -r * .08, r * .24, r * .3);
        brows(-r * .32, pal[1], .12);
        g.fillStyle = '#331224'; g.strokeStyle = K; g.lineWidth = lw * 0.78;
        g.beginPath(); g.moveTo(-r * .42, r * .34); g.quadraticCurveTo(0, r * .24, r * .42, r * .34); g.quadraticCurveTo(0, r * .72, -r * .42, r * .34); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#fff2c4';
        for (const sx of [-0.26, -0.08, 0.1, 0.28]) { g.beginPath(); g.moveTo(sx * r - r * .07, r * .4); g.lineTo(sx * r, r * .56); g.lineTo(sx * r + r * .07, r * .4); g.closePath(); g.fill(); }
      } else if (kind === 'boss_final') {
        // 鹿角与金裂
        g.strokeStyle = K; g.lineWidth = r * .14; g.lineCap = 'round';
        for (const sx of [-1, 1]) {
          g.beginPath(); g.moveTo(sx * r * .36, -r * .58); g.quadraticCurveTo(sx * r * .78, -r * 1.0, sx * r * .68, -r * 1.5); g.moveTo(sx * r * .58, -r * 1.04); g.lineTo(sx * r * 1.04, -r * 1.14); g.moveTo(sx * r * .68, -r * 1.34); g.lineTo(sx * r * 1.0, -r * 1.56); g.stroke();
        }
        g.strokeStyle = '#f4c36b'; g.lineWidth = r * .075;
        for (const sx of [-1, 1]) {
          g.beginPath(); g.moveTo(sx * r * .36, -r * .58); g.quadraticCurveTo(sx * r * .78, -r * 1.0, sx * r * .68, -r * 1.5); g.moveTo(sx * r * .58, -r * 1.04); g.lineTo(sx * r * 1.04, -r * 1.14); g.moveTo(sx * r * .68, -r * 1.34); g.lineTo(sx * r * 1.0, -r * 1.56); g.stroke();
        }
        feet(r * 0.92, r * 0.64, r * 0.32, r * 0.19);
        g.fillStyle = grad(0, r * 0.98, enr ? '#ffd5a1' : pal[2], enr ? '#ff8a6e' : pal[0], enr ? '#8f1f3f' : pal[1]); g.strokeStyle = K; g.lineWidth = lw;
        ellipse(g, 0, r * 0.02, r * 0.94, r * 0.98); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.14)'; ellipse(g, -r * 0.34, -r * 0.38, r * 0.3, r * 0.18); g.fill();
        g.strokeStyle = 'rgba(255,213,115,.72)'; g.lineWidth = Math.max(2, r * .035); g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(-r * .12, -r * .82); g.lineTo(-r * .2, -r * .56); g.lineTo(-r * .05, -r * .38); g.lineTo(-r * .18, -r * .16); g.lineTo(-r * .03, r * .04); g.lineTo(-r * .12, r * .22);
        g.moveTo(r * .62, -r * .34); g.lineTo(r * .78, -r * .14); g.lineTo(r * .7, r * .08);
        g.moveTo(-r * .72, r * .14); g.lineTo(-r * .82, r * .36); g.lineTo(-r * .7, r * .52);
        g.stroke();
        // 独眼王：一只巨型金色竖瞳
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -r * .06, r * .5, '#ffd76a', .28 + .09 * Math.sin(t * 4)); g.restore();
        const ecx = gaze.x * r * .42 * .12, ecy = -r * .08 + gaze.y * r * .35 * .10;
        g.fillStyle = '#fffdf2'; g.strokeStyle = K; g.lineWidth = lw;
        ellipse(g, 0, -r * .08, r * .42, r * .35); g.fill(); g.stroke();
        g.fillStyle = '#9a6413'; g.strokeStyle = '#2b1908'; g.lineWidth = Math.max(1.6, r * .028);
        ellipse(g, ecx, ecy, r * .25, r * .25); g.fill(); g.stroke();
        g.fillStyle = '#170d1d'; ellipse(g, ecx, ecy, r * .07, r * .22); g.fill();
        g.fillStyle = '#fff'; circle(g, ecx - r * .085, ecy - r * .10, r * .06); g.fill();
        g.fillStyle = pal[3]; for (const sx of [-1, 1]) { ellipse(g, sx * r * .5, -r * .22, r * .07, r * .1); g.fill(); }
        brows(-r * .36, pal[1], .13);
        g.fillStyle = '#2a0c1c'; g.strokeStyle = K; g.lineWidth = lw * 0.8;
        g.beginPath(); g.moveTo(-r * .36, r * .36); g.quadraticCurveTo(0, r * .27, r * .36, r * .36); g.quadraticCurveTo(0, r * .72, -r * .36, r * .36); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#fff0c3'; for (const sx of [-0.22, -0.06, 0.1, 0.24]) { g.beginPath(); g.moveTo(sx * r - r * .06, r * .4); g.lineTo(sx * r, r * .55); g.lineTo(sx * r + r * .06, r * .4); g.closePath(); g.fill(); }
      } else if (kind === 'boss_mother_umbrella') {
        // 伞盖下的小伞群
        for (const [px, py, pr] of [[-r * 1.02, -r * .32, .26], [r * 1.02, -r * .32, .26], [-r * .86, r * .34, .2], [r * .86, r * .34, .2]]) {
          g.strokeStyle = K; g.lineWidth = lw * .62; g.beginPath(); g.moveTo(px, py + pr * r * .4); g.lineTo(px, py + pr * r * 1.5); g.stroke();
          g.fillStyle = pal[0]; g.strokeStyle = K; g.lineWidth = lw * .62;
          g.beginPath(); g.ellipse(px, py + pr * r * .4, pr * r, pr * r * .58, 0, Math.PI, TAU); g.closePath(); g.fill(); g.stroke();
        }
        feet(r * 0.94, r * 0.5, r * 0.32, r * 0.18);
        g.fillStyle = grad(r * .32, r * .7, '#f0e4ef', pal[2], pal[1]); g.strokeStyle = K; g.lineWidth = lw;
        ellipse(g, 0, r * .32, r * .62, r * .68); g.fill(); g.stroke();
        g.fillStyle = grad(-r * .18, r * .86); g.strokeStyle = K; g.lineWidth = lw;
        g.beginPath(); g.ellipse(0, -r * .14, r * 1.14, r * .84, 0, Math.PI, TAU); g.quadraticCurveTo(0, r * .12, -r * 1.14, -r * .14); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.22)'; ellipse(g, -r * .42, -r * .68, r * .32, r * .15); g.fill();
        g.fillStyle = pal[3]; for (const [px, py, pr] of [[-0.62, -0.48, 0.12], [-0.1, -0.68, 0.11], [0.5, -0.5, 0.1], [0.7, -0.14, 0.075], [-0.8, -0.1, 0.07]]) { circle(g, px * r, py * r, pr * r); g.fill(); }
        g.fillStyle = 'rgba(255,247,227,.7)'; for (const px of [-0.84, -0.42, 0, 0.42, 0.84]) { g.beginPath(); g.moveTo(px * r - r * .08, -r * .02); g.quadraticCurveTo(px * r, r * .14, px * r + r * .08, -r * .02); g.closePath(); g.fill(); }
        eye(-r * .25, r * .27, r * .23, r * .28); eye(r * .25, r * .27, r * .23, r * .28);
        brows(r * .02, pal[1], .05);
        g.fillStyle = '#3c1e4a'; ellipse(g, 0, r * .63, r * .11, r * .085); g.fill();
        // 金色小冠
        g.fillStyle = '#ffd76a'; g.strokeStyle = K; g.lineWidth = lw * .56;
        g.beginPath(); g.moveTo(-r * .3, -r * 1.02); g.lineTo(-r * .36, -r * 1.28); g.lineTo(-r * .15, -r * 1.15); g.lineTo(0, -r * 1.38); g.lineTo(r * .15, -r * 1.15); g.lineTo(r * .36, -r * 1.28); g.lineTo(r * .3, -r * 1.02); g.closePath(); g.fill(); g.stroke();
      } else if (kind === 'boss_cinder_rhino') {
        for (const [fx, fy, fr] of [[-r * .62, -r * .8, .34], [-r * .22, -r * .96, .3], [r * .2, -r * 1.0, .34], [r * .58, -r * .84, .3]]) {
          g.save(); g.translate(fx, fy); g.rotate((fx / r) * .35 + Math.sin(t * 8 + fx) * .07);
          g.fillStyle = enr ? '#ffda8a' : '#ffc76e'; g.strokeStyle = K; g.lineWidth = lw * .56;
          g.beginPath(); g.moveTo(0, r * .34); g.quadraticCurveTo(-r * .34, r * .06, 0, -r * .48); g.quadraticCurveTo(r * .34, r * .06, 0, r * .34); g.closePath(); g.fill(); g.stroke(); g.restore();
        }
        feet(r * 0.9, r * 0.58, r * 0.33, r * 0.19);
        g.fillStyle = grad(0, r * 0.98, enr ? '#ffd98a' : pal[2], pal[0], enr ? '#8f2e2c' : pal[1]); g.strokeStyle = K; g.lineWidth = lw;
        ellipse(g, 0, r * .04, r * .94, r * .96); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.16)'; ellipse(g, -r * .34, -r * .38, r * .32, r * .18); g.fill();
        g.fillStyle = grad(-r * .92, r * .36, '#ffe8b0', '#ffd27a', pal[2]); g.strokeStyle = K; g.lineWidth = lw;
        g.beginPath(); g.moveTo(-r * .3, -r * .38); g.quadraticCurveTo(-r * .12, -r * .74, 0, -r * 1.28); g.quadraticCurveTo(r * .14, -r * .74, r * .3, -r * .38); g.quadraticCurveTo(0, -r * .24, -r * .3, -r * .38); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.moveTo(-r * .08, -r * .54); g.quadraticCurveTo(-r * .02, -r * .9, r * .02, -r * 1.08); g.quadraticCurveTo(r * .08, -r * .82, r * .04, -r * .54); g.closePath(); g.fill();
        g.fillStyle = pal[2]; g.strokeStyle = K; g.lineWidth = lw * .62;
        g.beginPath(); g.moveTo(-r * .36, r * .22); g.quadraticCurveTo(0, r * .12, r * .36, r * .22); g.quadraticCurveTo(0, r * .52, -r * .36, r * .22); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#fff4d6'; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .2, r * .28); g.lineTo(sx * r * .13, r * .5); g.lineTo(sx * r * .05, r * .28); g.closePath(); g.fill(); }
        eye(-r * .34, -r * .1, r * .25, r * .31, '#ffb347'); eye(r * .34, -r * .1, r * .25, r * .31, '#ffb347');
        brows(-r * .38, pal[1], .14);
        g.strokeStyle = 'rgba(255,230,150,.62)'; g.lineWidth = Math.max(2, r * .032); g.lineJoin = 'round';
        g.beginPath(); g.moveTo(-r * .7, r * .3); g.lineTo(-r * .56, r * .5); g.lineTo(-r * .66, r * .66); g.moveTo(r * .62, r * .34); g.lineTo(r * .74, r * .5); g.stroke();
        g.fillStyle = '#ffd76a'; g.strokeStyle = K; g.lineWidth = lw * .56;
        g.beginPath(); g.moveTo(-r * .36, -r * .88); g.lineTo(-r * .4, -r * 1.12); g.lineTo(-r * .17, -r * .98); g.lineTo(0, -r * 1.22); g.lineTo(r * .17, -r * .98); g.lineTo(r * .4, -r * 1.12); g.lineTo(r * .36, -r * .88); g.closePath(); g.fill(); g.stroke();
        if (enr) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, r * .1, r * 1.4, '#ff945e', .22 + .1 * Math.sin(t * 12)); g.restore(); }
      } else if (kind === 'boss_mirage_mother') {
        // 水母触须
        g.strokeStyle = K; g.lineWidth = r * .22; g.lineCap = 'round';
        for (let i = -2; i <= 2; i++) {
          const bx = i * r * .36, sw = Math.sin(t * 2.2 + i * 1.1) * r * .16;
          g.beginPath(); g.moveTo(bx, r * .22); g.quadraticCurveTo(bx + sw, r * .72, bx + i * r * .05 - sw, r * 1.16); g.stroke();
        }
        g.strokeStyle = pal[2]; g.lineWidth = r * .13;
        for (let i = -2; i <= 2; i++) {
          const bx = i * r * .36, sw = Math.sin(t * 2.2 + i * 1.1) * r * .16;
          g.beginPath(); g.moveTo(bx, r * .22); g.quadraticCurveTo(bx + sw, r * .72, bx + i * r * .05 - sw, r * 1.16); g.stroke();
        }
        // 泡泡与王冠
        g.fillStyle = 'rgba(193,244,255,.45)'; for (const [px, py, pr] of [[-r * 1.04, -r * .44, .1], [r * 1.02, -r * .24, .075], [r * .82, r * .58, .06], [-r * .9, r * .44, .07]]) { circle(g, px, py, pr * r); g.fill(); }
        g.fillStyle = '#ffd76a'; g.strokeStyle = K; g.lineWidth = lw * .52;
        g.beginPath(); g.moveTo(-r * .28, -r * 1.0); g.lineTo(-r * .34, -r * 1.24); g.lineTo(-r * .14, -r * 1.11); g.lineTo(0, -r * 1.32); g.lineTo(r * .14, -r * 1.11); g.lineTo(r * .34, -r * 1.24); g.lineTo(r * .28, -r * 1.0); g.closePath(); g.fill(); g.stroke();
        // 钟形伞盖
        g.fillStyle = grad(-r * .1, r * .9, pal[2], pal[0], pal[1], '#2a6e8c'); g.strokeStyle = K; g.lineWidth = lw;
        g.beginPath(); g.ellipse(0, -r * .08, r * 1.0, r * .92, 0, Math.PI, TAU);
        g.quadraticCurveTo(r * .74, r * .16, r * .46, r * .04); g.quadraticCurveTo(r * .24, r * .32, 0, r * .12); g.quadraticCurveTo(-r * .24, r * .32, -r * .46, r * .04); g.quadraticCurveTo(-r * .74, r * .16, -r * 1.0, -r * .08); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.26)'; ellipse(g, -r * .4, -r * .48, r * .3, r * .17); g.fill();
        g.fillStyle = 'rgba(255,255,255,.16)'; ellipse(g, -r * .66, -r * .22, r * .12, r * .22); g.fill();
        eye(-r * .3, -r * .1, r * .25, r * .3, pal[3]); eye(r * .3, -r * .1, r * .25, r * .3, pal[3]);
        brows(-r * .34, pal[1], .04);
        g.fillStyle = '#12384c'; ellipse(g, 0, r * .06, r * .1, r * .075); g.fill();
        g.fillStyle = pal[2]; g.strokeStyle = K; g.lineWidth = lw * .55;
        g.beginPath(); g.moveTo(-r * .3, -r * .72); g.lineTo(-r * .34, -r * .92); g.lineTo(-r * .14, -r * .8); g.lineTo(0, -r * .98); g.lineTo(r * .14, -r * .8); g.lineTo(r * .34, -r * .92); g.lineTo(r * .3, -r * .72); g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(200,248,255,.5)'; g.lineWidth = Math.max(2, r * .03); ellipse(g, 0, r * .2, r * 1.36, r * .28); g.stroke();
      } else if (kind === 'boss_star_moth') {
        const flap = .9 + .1 * Math.sin(t * 9 + e.seed);
        for (const sx of [-1, 1]) {
          g.save(); g.translate(sx * r * .46, -r * .1); g.rotate(sx * .52); g.scale(1, flap);
          g.fillStyle = rgba(pal[2], .34); g.strokeStyle = rgba('#ffd9ff', .9); g.lineWidth = Math.max(3, r * .035);
          ellipse(g, sx * r * .62, -r * .34, r * .72, r * 1.2); g.fill(); g.stroke();
          ellipse(g, sx * r * 1.0, r * .42, r * .46, r * .8); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,231,161,.9)';
          for (const [px, py, rad] of [[.72, -.5, .12], [.86, -.05, .09], [.52, .08, .07], [1.0, .42, .1]]) star4(sx * px * r, py * r, rad * r, 'rgba(255,236,170,.9)');
          g.restore();
        }
        // 羽毛触角
        g.strokeStyle = K; g.lineWidth = r * .1; g.lineCap = 'round';
        for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .28, -r * .62); g.quadraticCurveTo(sx * r * .5, -r * 1.12, sx * r * .74, -r * 1.3); g.stroke(); }
        g.strokeStyle = pal[2]; g.lineWidth = r * .055;
        for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .28, -r * .62); g.quadraticCurveTo(sx * r * .5, -r * 1.12, sx * r * .74, -r * 1.3); g.stroke(); }
        for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * r * .74, -r * 1.3, r * .14, 0, TAU); g.fillStyle = '#ffe9a0'; g.fill(); g.strokeStyle = K; g.lineWidth = lw * .4; g.stroke(); }
        feet(r * .94, r * .36, r * .22, r * .15);
        g.fillStyle = grad(0, r * .94); g.strokeStyle = K; g.lineWidth = lw;
        ellipse(g, 0, r * .04, r * .74, r * .94); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.22)'; ellipse(g, -r * .24, -r * .34, r * .24, r * .2); g.fill();
        // 星冠
        g.fillStyle = '#ffd76a'; g.strokeStyle = K; g.lineWidth = lw * .55;
        g.beginPath(); g.moveTo(-r * .32, -r * .76); g.lineTo(-r * .38, -r * .98); g.lineTo(-r * .16, -r * .86); g.lineTo(0, -r * 1.06); g.lineTo(r * .16, -r * .86); g.lineTo(r * .38, -r * .98); g.lineTo(r * .32, -r * .76); g.closePath(); g.fill(); g.stroke();
        star4(0, -r * .42, r * .16, '#fff2a8');
        eye(-r * .3, -r * .1, r * .26, r * .31, pal[3]); eye(r * .3, -r * .1, r * .26, r * .31, pal[3]);
        brows(-r * .34, pal[1], .04);
        g.fillStyle = '#3d2542'; ellipse(g, 0, r * .38, r * .12, r * .1); g.fill();
        for (const [px, py, rad] of [[-r * 1.18, -r * .9, .12], [r * 1.22, -r * .64, .1], [r * 1.34, r * .16, .08], [-r * 1.3, r * .06, .07], [r * .92, -r * 1.28, .07]]) star4(px, py, rad * r, '#fff0b0');
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, r * 1.6, '#ffe7a1', .14 + .04 * Math.sin(t * 4)); g.restore();
      }
      g.restore();
    },

    drawBrotatoEnemy(g, e, pal, t) {
      /* Brotato 式怪物全量重绘：25 种普通/精英怪各有独立剪影与标志物。
       * 粗深色描边、三段高光渐变、白眼白 + 大黑瞳 + 单个主高光；视线跟随玩家。 */
      const r = e.r, kind = e.kind, K = '#061713';
      const lw = Math.max(2.5, r * 0.145);
      const isFly = kind === 'hopper' || kind === 'moth_dancer' || kind === 'tide_skater' || kind === 'starfall_moth' || kind === 'guard_leaper' || kind === 'shade_moth';
      const isMush = kind === 'spitter' || kind === 'bomber' || kind === 'shaman' || kind === 'drift' || kind === 'briar_binder' || kind === 'spore_abbess' || kind === 'fork_spore';
      const isShell = kind === 'shell' || kind === 'roller' || kind === 'shieldbug' || kind === 'prism_lizard' || kind === 'guard_ram' || kind === 'cinder_ram';
      const squash = 1 + Math.sin(t * 4.6 + e.seed) * 0.045;
      const bob = isFly ? Math.sin(t * 4.6 + e.seed) * r * 0.11 : 0;
      const bodyGrad = (cy, ry, a, b, c) => {
        const grd = g.createLinearGradient(0, cy - ry, 0, cy + ry);
        grd.addColorStop(0, a || pal[2]); grd.addColorStop(0.42, b || pal[0]); grd.addColorStop(1, c || pal[1]);
        return grd;
      };
      const gaze = gazeToTarget(this, e);
      const eye = (x, y, rx, ry, half) => {
        g.fillStyle = '#fffdf2'; g.strokeStyle = K; g.lineWidth = Math.max(1.7, r * 0.075);
        ellipse(g, x, y, rx, ry); g.fill(); g.stroke();
        const prx = Math.max(1.35, rx * 0.45), pry = Math.max(1.5, ry * 0.48);
        const px = x + gaze.x * rx * 0.16, py = y + gaze.y * ry * 0.14 + Math.min(0.35, ry * 0.02);
        g.fillStyle = '#12171d'; ellipse(g, px, py, prx, pry); g.fill();
        g.fillStyle = '#fff'; circle(g, px - prx * 0.36, py - pry * 0.35, Math.max(0.95, prx * 0.4)); g.fill();
        if (prx > 2.0) { g.fillStyle = 'rgba(255,255,255,.68)'; circle(g, px + prx * 0.34, py + pry * 0.32, Math.max(0.7, prx * 0.15)); g.fill(); }
        if (half) {
          g.save();
          g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.clip();
          const lidY = y - ry * 0.32;
          g.fillStyle = pal[0];
          g.beginPath(); g.ellipse(x, lidY, rx * 1.08, ry * 0.64, 0, Math.PI, Math.PI * 2); g.closePath(); g.fill();
          g.strokeStyle = K; g.lineWidth = Math.max(1.4, r * 0.06);
          g.beginPath(); g.moveTo(x - rx * 1.1, lidY); g.lineTo(x + rx * 1.1, lidY); g.stroke();
          g.restore();
        }
      };
      const brows = (y, color, tilt) => {
        g.strokeStyle = color || K; g.lineWidth = Math.max(2, r * 0.11); g.lineCap = 'round';
        g.beginPath(); g.moveTo(-r * 0.55, y - (tilt || 0) * r); g.lineTo(-r * 0.14, y + r * 0.08); g.stroke();
        g.beginPath(); g.moveTo(r * 0.55, y - (tilt || 0) * r); g.lineTo(r * 0.14, y + r * 0.08); g.stroke();
      };
      const feet = (cy, spread, rx, ry) => {
        g.fillStyle = pal[1]; g.strokeStyle = K; g.lineWidth = lw * 0.72;
        for (const sx of [-1, 1]) { ellipse(g, sx * spread, cy, rx, ry); g.fill(); g.stroke(); }
      };
      const star4 = (x, y, rad, col) => {
        g.fillStyle = col;
        g.beginPath(); g.moveTo(x, y - rad); g.lineTo(x + rad * .32, y - rad * .32); g.lineTo(x + rad, y); g.lineTo(x + rad * .32, y + rad * .32); g.lineTo(x, y + rad); g.lineTo(x - rad * .32, y + rad * .32); g.lineTo(x - rad, y); g.lineTo(x - rad * .32, y - rad * .32); g.closePath(); g.fill();
      };
      g.save();
      g.fillStyle = 'rgba(0,0,0,.31)'; ellipse(g, 0, r * 1.0, r * 0.98, r * 0.28); g.fill();
      g.translate(0, bob);
      g.scale(1 + (1 - squash) * 0.45, squash);

      if (isFly) {
        const wcol = kind === 'starfall_moth' ? '#ffeaa8' : kind === 'moth_dancer' ? '#ffd4ee' : kind === 'shade_moth' ? '#cbbfff' : kind === 'guard_leaper' ? '#c5d7ff' : kind === 'tide_skater' ? '#c8f7ff' : '#c9f6ff';
        const flap = 0.84 + 0.16 * Math.sin(t * 22 + e.seed);
        g.save();
        g.lineWidth = Math.max(1.6, r * 0.085); g.strokeStyle = rgba(wcol, 0.9); g.fillStyle = rgba(wcol, 0.38);
        for (const sx of [-1, 1]) {
          g.save(); g.translate(sx * r * 0.48, -r * 0.3); g.rotate(sx * 0.58); g.scale(1, flap);
          ellipse(g, sx * r * 0.52, -r * 0.34, r * 0.64, r * 1.0); g.fill(); g.stroke();
          if (kind === 'moth_dancer' || kind === 'starfall_moth' || kind === 'shade_moth' || kind === 'guard_leaper') { ellipse(g, sx * r * 0.86, r * 0.28, r * 0.38, r * 0.62); g.fill(); g.stroke(); }
          g.restore();
        }
        if (kind === 'starfall_moth') {
          for (const [px, py, rad] of [[-r * .86, -r * .48, r * .16], [r * .86, -r * .48, r * .16], [-r * .64, r * .02, r * .11], [r * .64, r * .02, r * .11]]) star4(px, py, rad, '#fff3b0');
        } else if (kind === 'moth_dancer') {
          g.fillStyle = '#ff8fc7';
          for (const [px, py] of [[-r * .86, -r * .45], [r * .86, -r * .45], [-r * .62, r * .05], [r * .62, r * .05]]) { circle(g, px, py, r * .12); g.fill(); }
        } else if (kind === 'shade_moth') {
          g.fillStyle = 'rgba(229,220,255,.6)';
          for (const [px, py] of [[-r * .86, -r * .4], [r * .86, -r * .4]]) { circle(g, px, py, r * .09); g.fill(); }
        }
        g.restore();
        if (kind === 'tide_skater') {
          g.strokeStyle = 'rgba(169,236,255,.65)'; g.lineWidth = Math.max(1.5, r * .085);
          ellipse(g, 0, r * .95, r * 1.18, r * .26); g.stroke();
          ellipse(g, 0, r * .95, r * .8, r * .16); g.stroke();
          g.strokeStyle = '#0c3e4c'; g.lineWidth = Math.max(1.6, r * .09); g.lineCap = 'round';
          for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(sx * r * .45, r * (.18 + k * .16)); g.quadraticCurveTo(sx * r * .88, r * (.32 + k * .22), sx * r * .98, r * (.62 + k * .16)); g.stroke(); }
        } else if (kind === 'guard_leaper') {
          g.strokeStyle = K; g.lineWidth = Math.max(2, r * .13); g.lineCap = 'round';
          for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .46, r * .48); g.lineTo(sx * r * .72, r * .9); g.lineTo(sx * r * .98, r * .94); g.stroke(); }
        } else {
          g.strokeStyle = '#3a2a2a'; g.lineWidth = Math.max(1.4, r * .075); g.lineCap = 'round';
          for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .42, r * .52); g.lineTo(sx * r * .56, r * .8); g.stroke(); }
        }
        // 触角
        g.strokeStyle = K; g.lineWidth = Math.max(2, r * .1); g.lineCap = 'round';
        for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .28, -r * .64); g.quadraticCurveTo(sx * r * .48, -r * 1.12, sx * r * .66, -r * (kind === 'tide_skater' ? 1.02 : 1.28)); g.stroke(); }
        g.fillStyle = pal[3]; g.strokeStyle = K; g.lineWidth = Math.max(1.2, r * .05);
        for (const sx of [-1, 1]) { circle(g, sx * r * .66, -r * (kind === 'tide_skater' ? 1.02 : 1.28), Math.max(2, r * .15)); g.fill(); g.stroke(); }
        if (kind === 'shade_moth') {
          g.strokeStyle = 'rgba(205,196,255,.85)'; g.lineWidth = Math.max(1.2, r * .06);
          for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(sx * r * (.42 + k * .1), -r * .88); g.lineTo(sx * r * (.62 + k * .08), -r * 1.0); g.stroke(); }
          for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(k * r * .3, r * .86); g.quadraticCurveTo(k * r * .42 + Math.sin(t * 5 + k) * r * .1, r * 1.12, k * r * .28, r * 1.30); g.stroke(); }
        }
        // 身体
        const brx = r * (kind === 'tide_skater' ? .88 : (kind === 'starfall_moth' || kind === 'shade_moth' ? .84 : .82));
        const bry = r * (kind === 'tide_skater' ? .62 : .88);
        g.fillStyle = bodyGrad(r * .1, bry); ellipse(g, 0, r * .1, brx, bry); g.fill();
        g.strokeStyle = K; g.lineWidth = lw; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.2)'; ellipse(g, -brx * .32, -bry * .34, brx * .32, bry * .2); g.fill();
        if (kind === 'hopper') {
          g.fillStyle = pal[1]; g.strokeStyle = K; g.lineWidth = lw * .7;
          g.beginPath(); g.moveTo(r * .68, r * .46); g.lineTo(r * 1.16, r * .7); g.lineTo(r * .72, r * .76); g.closePath(); g.fill(); g.stroke();
        }
        if (kind === 'starfall_moth') {
          star4(-r * .1, -r * .62, r * .16, '#fff4b0');
        }
        const half = kind === 'shade_moth';
        eye(-r * .3, -r * .08, r * .255, r * .31, half); eye(r * .3, -r * .08, r * .255, r * .31, half);
        if (kind === 'moth_dancer') {
          g.fillStyle = '#2e1230'; ellipse(g, 0, r * .42, r * .13, r * .15); g.fill(); g.strokeStyle = K; g.lineWidth = Math.max(1.4, r * .06); g.stroke();
        } else if (kind === 'tide_skater') {
          g.fillStyle = '#12303c'; ellipse(g, 0, r * .42, r * .09, r * .08); g.fill();
        } else if (kind === 'starfall_moth' || kind === 'hopper') {
          g.strokeStyle = '#3a1f2d'; g.lineWidth = Math.max(1.6, r * .095); g.lineCap = 'round';
          g.beginPath(); g.arc(0, r * .32, r * .15, 0.18, Math.PI - 0.18); g.stroke();
        } else if (kind === 'shade_moth') {
          g.strokeStyle = '#241b3c'; g.lineWidth = Math.max(1.6, r * .095); g.lineCap = 'round';
          g.beginPath(); g.moveTo(-r * .12, r * .42); g.quadraticCurveTo(0, r * .5, r * .14, r * .4); g.stroke();
        } else {
          g.strokeStyle = '#3a1f2d'; g.lineWidth = Math.max(1.6, r * .095); g.lineCap = 'round';
          g.beginPath(); g.arc(0, r * .34, r * .15, 0.18, Math.PI - 0.18); g.stroke();
        }
        if (kind === 'guard_leaper') {
          g.strokeStyle = K; g.lineWidth = Math.max(2, r * .1); g.lineCap = 'round';
          g.beginPath(); g.moveTo(-r * .6, -r * .82); g.quadraticCurveTo(0, -r * 1.08, r * .6, -r * .82); g.stroke();
          g.fillStyle = '#ffd76a'; g.strokeStyle = K; g.lineWidth = Math.max(1.4, r * .06); circle(g, 0, -r * 1.0, r * .16); g.fill(); g.stroke();
        } else if (kind === 'starfall_moth') {
          star4(-r * 1.08, r * .12, r * .15, '#ffe27a'); star4(r * 1.1, -r * .12, r * .12, '#b9e8ff'); star4(r * .98, r * .56, r * .09, '#fff4b0');
        } else if (kind === 'moth_dancer') {
          g.fillStyle = pal[3]; circle(g, 0, -r * .56, r * .12); g.fill();
        }
      } else if (isMush) {
        if (kind === 'spitter') {
          for (let i = 0; i < 8; i++) {
            const a = i * TAU / 8 + Math.sin(t * 1.8 + e.seed) * .06;
            g.save(); g.rotate(a);
            g.fillStyle = i % 2 === 0 ? pal[0] : pal[2]; g.strokeStyle = K; g.lineWidth = Math.max(1.8, r * 0.1);
            ellipse(g, r * .72, 0, r * .46, r * .3); g.fill(); g.stroke();
            g.fillStyle = 'rgba(255,255,255,.2)'; ellipse(g, r * .82, -r * .1, r * .17, r * .08); g.fill();
            g.restore();
          }
          g.fillStyle = bodyGrad(0, r * .68); ellipse(g, 0, 0, r * .64, r * .68); g.fill();
          g.strokeStyle = K; g.lineWidth = lw; g.stroke();
          g.fillStyle = 'rgba(255,255,255,.16)'; ellipse(g, -r * .22, -r * .3, r * .28, r * .14); g.fill();
          eye(-r * .24, -r * .18, r * .23, r * .27); eye(r * .24, -r * .18, r * .23, r * .27);
          g.fillStyle = '#271139'; ellipse(g, 0, r * .3, r * .3, r * .24); g.fill(); g.strokeStyle = K; g.lineWidth = lw * .72; g.stroke();
          g.fillStyle = pal[2]; ellipse(g, 0, r * .33, r * .17, r * .13); g.fill();
          if (e.attackTimer < .5) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, r * .3, r * 1.1, pal[3], .22 + .1 * Math.sin(t * 16)); g.restore(); }
        } else if (kind === 'bomber') {
          feet(r * .8, r * .42, r * .22, r * .15);
          g.fillStyle = bodyGrad(r * .32, r * .62); ellipse(g, 0, r * .32, r * .6, r * .62); g.fill();
          g.strokeStyle = K; g.lineWidth = lw; g.stroke();
          g.fillStyle = bodyGrad(-r * .18, r * .68); g.strokeStyle = K; g.lineWidth = lw;
          g.beginPath(); g.ellipse(0, -r * .18, r * 1.02, r * .68, 0, Math.PI, TAU); g.quadraticCurveTo(0, -r * .02, -r * 1.02, -r * .18); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = pal[2];
          for (const [px, py, pr] of [[-0.52, -0.4, 0.13], [0.14, -0.58, 0.12], [0.56, -0.34, 0.1], [-0.08, -0.3, 0.07]]) { circle(g, px * r, py * r, pr * r); g.fill(); }
          g.strokeStyle = '#7a4528'; g.lineWidth = Math.max(2.2, r * .13); g.lineCap = 'round';
          g.beginPath(); g.moveTo(0, -r * .86); g.quadraticCurveTo(r * .2, -r * 1.2, r * .46, -r * 1.1); g.stroke();
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, r * .46, -r * 1.12, r * .62, pal[3], .6 + .22 * Math.sin(t * 14)); g.restore();
          g.fillStyle = '#fff6b2'; circle(g, r * .46, -r * 1.12, Math.max(2, r * .16 + Math.sin(t * 15) * r * .05)); g.fill();
          eye(-r * .25, r * .28, r * .24, r * .28); eye(r * .25, r * .28, r * .24, r * .28);
          brows(r * .08, pal[1], .08);
          g.fillStyle = '#4c1a25'; ellipse(g, 0, r * .58, r * .13, r * .09); g.fill();
        } else if (kind === 'drift') {
          g.save();
          g.strokeStyle = pal[1]; g.lineWidth = Math.max(2, r * .14); g.lineCap = 'round';
          for (let i = -1.5; i <= 1.5; i++) { g.beginPath(); g.moveTo(i * r * .42, r * .28); g.quadraticCurveTo(i * r * .42 + Math.sin(t * 2.4 + i) * r * .16, r * .82, i * r * .42 + Math.cos(t * 2 + i) * r * .12, r * 1.13); g.stroke(); }
          g.fillStyle = bodyGrad(-r * .1, r * 1.05); g.strokeStyle = K; g.lineWidth = lw;
          g.beginPath(); g.ellipse(0, -r * .08, r * .9, r * .88, 0, Math.PI, TAU);
          g.quadraticCurveTo(r * .68, r * .12, r * .42, r * .02); g.quadraticCurveTo(r * .22, r * .3, 0, r * .12); g.quadraticCurveTo(-r * .22, r * .3, -r * .42, r * .02); g.quadraticCurveTo(-r * .68, r * .12, -r * .9, -r * .08); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.26)'; ellipse(g, -r * .34, -r * .48, r * .26, r * .14); g.fill();
          eye(-r * .28, -r * .14, r * .25, r * .29); eye(r * .28, -r * .14, r * .25, r * .29);
          g.fillStyle = '#2a1e46'; ellipse(g, 0, r * .02, r * .11, r * .08); g.fill();
          g.restore();
        } else if (kind === 'briar_binder') {
          g.strokeStyle = '#245d42'; g.lineWidth = Math.max(2.2, r * .13); g.lineCap = 'round';
          g.beginPath(); g.moveTo(-r * .3, r * .5); g.quadraticCurveTo(-r * 1.1, r * .9, -r * 1.14, r * .28); g.quadraticCurveTo(-r * 1.16, -r * .1, -r * .78, -r * .28); g.stroke();
          g.beginPath(); g.moveTo(r * .32, r * .5); g.quadraticCurveTo(r * 1.1, r * .9, r * 1.1, r * .24); g.quadraticCurveTo(r * 1.1, -r * .16, r * .76, -r * .36); g.stroke();
          g.fillStyle = pal[2]; g.strokeStyle = K; g.lineWidth = lw * .7;
          for (const [px, py, rot] of [[-r * .82, -r * .28, -.5], [r * .82, -r * .32, .5], [-r * 1.02, r * .42, -1.0], [r * 1.0, r * .36, 1.0]]) {
            g.save(); g.translate(px, py); g.rotate(rot); ellipse(g, 0, 0, r * .3, r * .15); g.fill(); g.stroke(); g.restore();
          }
          g.fillStyle = bodyGrad(r * .08, r * .86); g.strokeStyle = K; g.lineWidth = lw;
          ellipse(g, 0, r * .08, r * .82, r * .86); g.fill(); g.stroke();
          g.strokeStyle = '#2f7a56'; g.lineWidth = Math.max(2, r * .11); g.lineCap = 'round';
          g.beginPath(); g.moveTo(-r * .12, -r * .74); g.quadraticCurveTo(r * .12, -r * 1.04, r * .02, -r * 1.3); g.stroke();
          g.beginPath(); g.moveTo(r * .02, -r * 1.08); g.quadraticCurveTo(r * .34, -r * 1.16, r * .4, -r * .92); g.stroke();
          eye(-r * .28, -r * .08, r * .24, r * .29); eye(r * .28, -r * .08, r * .24, r * .29);
          brows(r * .28, '#1f5a3d', .03);
          g.strokeStyle = '#1d4b33'; g.lineWidth = Math.max(1.8, r * .1); g.lineCap = 'round';
          g.beginPath(); g.moveTo(-r * .14, r * .42); g.quadraticCurveTo(0, r * .36, r * .14, r * .42); g.stroke();
        } else if (kind === 'shaman') {
          feet(r * .86, r * .4, r * .23, r * .15);
          g.strokeStyle = K; g.lineWidth = Math.max(2.4, r * .13); g.lineCap = 'round';
          g.beginPath(); g.moveTo(r * .86, r * .5); g.lineTo(r * 1.02, -r * .62); g.stroke();
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, r * 1.02, -r * .76, r * .55, pal[3], .45 + .1 * Math.sin(t * 5)); g.restore();
          g.fillStyle = pal[3]; g.strokeStyle = K; g.lineWidth = lw * .66; circle(g, r * 1.02, -r * .76, r * .22); g.fill(); g.stroke();
          g.fillStyle = bodyGrad(r * .32, r * .62); ellipse(g, 0, r * .32, r * .6, r * .62); g.fill();
          g.strokeStyle = K; g.lineWidth = lw; g.stroke();
          g.fillStyle = bodyGrad(-r * .2, r * .68); g.strokeStyle = K; g.lineWidth = lw;
          g.beginPath(); g.ellipse(0, -r * .18, r * 1.02, r * .7, 0, Math.PI, TAU); g.quadraticCurveTo(0, -r * .02, -r * 1.02, -r * .18); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = pal[2];
          for (const [px, py, pr] of [[-0.5, -0.44, 0.12], [0.2, -0.6, 0.11], [0.58, -0.34, 0.09], [-0.06, -0.32, 0.065]]) { circle(g, px * r, py * r, pr * r); g.fill(); }
          g.fillStyle = '#b7ef9c'; g.strokeStyle = K; g.lineWidth = lw * .66;
          g.beginPath(); g.moveTo(0, -r * .88); g.quadraticCurveTo(r * .1, -r * 1.12, r * .3, -r * 1.14); g.quadraticCurveTo(r * .26, -r * .9, 0, -r * .88); g.closePath(); g.fill(); g.stroke();
          eye(-r * .24, r * .28, r * .23, r * .27); eye(r * .24, r * .28, r * .23, r * .27);
          g.fillStyle = '#203a25'; ellipse(g, 0, r * .6, r * .11, r * .08); g.fill();
          g.fillStyle = '#c9ff9d'; g.strokeStyle = K; g.lineWidth = Math.max(1.2, r * .05); circle(g, 0, -r * .34, r * .13); g.fill(); g.stroke();
        } else if (kind === 'spore_abbess') {
          feet(r * .86, r * .38, r * .22, r * .15);
          g.save(); g.strokeStyle = 'rgba(255,246,206,.8)'; g.lineWidth = Math.max(2.6, r * .1);
          g.beginPath(); g.ellipse(0, -r * 1.36, r * .46, r * .13, 0, 0, TAU); g.stroke(); g.restore();
          g.fillStyle = bodyGrad(r * .34, r * .6); ellipse(g, 0, r * .34, r * .58, r * .62); g.fill();
          g.strokeStyle = K; g.lineWidth = lw; g.stroke();
          g.fillStyle = '#f5e9ff'; g.strokeStyle = K; g.lineWidth = lw * .7;
          for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .52, -r * .38); g.quadraticCurveTo(sx * r * .86, r * .12, sx * r * .7, r * .62); g.quadraticCurveTo(sx * r * .62, r * .28, sx * r * .4, -r * .1); g.closePath(); g.fill(); g.stroke(); }
          g.fillStyle = bodyGrad(-r * .2, r * .7); g.strokeStyle = K; g.lineWidth = lw;
          g.beginPath(); g.ellipse(0, -r * .18, r * 1.02, r * .72, 0, Math.PI, TAU); g.quadraticCurveTo(0, -r * .02, -r * 1.02, -r * .18); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = pal[2];
          for (const [px, py, pr] of [[-0.56, -0.42, 0.11], [-0.12, -0.62, 0.1], [0.34, -0.52, 0.09], [0.62, -0.3, 0.07]]) { circle(g, px * r, py * r, pr * r); g.fill(); }
          g.fillStyle = '#ffdd76'; g.strokeStyle = K; g.lineWidth = lw * .66;
          g.beginPath(); g.moveTo(0, -r * .66); g.lineTo(r * .14, -r * .5); g.lineTo(0, -r * .34); g.lineTo(-r * .14, -r * .5); g.closePath(); g.fill(); g.stroke();
          eye(-r * .24, r * .26, r * .23, r * .27); eye(r * .24, r * .26, r * .23, r * .27);
          brows(r * .07, pal[1], .04);
          g.fillStyle = '#3a1e4a'; ellipse(g, 0, r * .58, r * .11, r * .08); g.fill();
        } else if (kind === 'fork_spore') {
          for (const dx of [-0.46, 0, 0.46]) {
            const tx = dx * r, ty = -r * (.86 + (dx === 0 ? .16 : 0));
            g.strokeStyle = K; g.lineWidth = Math.max(4, r * .3); g.lineCap = 'round';
            g.beginPath(); g.moveTo(dx * r * .5, -r * .5); g.lineTo(tx, ty); g.stroke();
            g.strokeStyle = '#ffd27a'; g.lineWidth = Math.max(2.4, r * .18);
            g.beginPath(); g.moveTo(dx * r * .5, -r * .5); g.lineTo(tx, ty); g.stroke();
            g.fillStyle = '#ffe39a'; g.strokeStyle = K; g.lineWidth = Math.max(1.6, r * .08);
            ellipse(g, tx, ty, r * .26, r * .16); g.fill(); g.stroke();
          }
          if (e.volleyCd != null && e.volleyCd < .6) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -r * .9, r * 1.4, '#ffd27a', .28 + .1 * Math.sin(t * 20)); g.restore(); }
          g.fillStyle = bodyGrad(r * .12, r * .9); ellipse(g, 0, r * .12, r * .82, r * .9); g.fill();
          g.strokeStyle = K; g.lineWidth = lw; g.stroke();
          g.fillStyle = 'rgba(255,255,255,.18)'; ellipse(g, -r * .28, -r * .28, r * .26, r * .15); g.fill();
          g.fillStyle = pal[3];
          for (const [px, py, pr] of [[-0.5, 0.34, 0.1], [0.48, 0.24, 0.11], [0.34, 0.62, 0.07]]) { circle(g, px * r, py * r, pr * r); g.fill(); }
          eye(-r * .28, -r * .04, r * .25, r * .3); eye(r * .28, -r * .04, r * .25, r * .3);
          g.fillStyle = '#34183f'; ellipse(g, 0, r * .46, r * .12, r * .1); g.fill();
        }
      } else if (isShell) {
        if (kind === 'guard_ram' || kind === 'cinder_ram') {
          if (kind === 'cinder_ram') {
            for (const [fx, fy, fr] of [[-r * .55, -r * .85, .28], [0, -r * 1.08, .34], [r * .55, -r * .85, .28]]) {
              g.save(); g.translate(fx, fy); g.rotate((fx / r) * .35 + Math.sin(t * 8 + fx) * .06);
              g.fillStyle = '#ffd76a'; g.strokeStyle = K; g.lineWidth = lw * .66;
              g.beginPath(); g.moveTo(0, r * .3); g.quadraticCurveTo(-r * .36, r * .06, 0, -r * .5); g.quadraticCurveTo(r * .36, r * .06, 0, r * .3); g.closePath(); g.fill(); g.stroke(); g.restore();
            }
          }
          feet(r * .86, r * .5, r * .25, r * .16);
          g.fillStyle = bodyGrad(r * .1, r * .88); ellipse(g, 0, r * .1, r * .84, r * .88); g.fill();
          g.strokeStyle = K; g.lineWidth = lw; g.stroke();
          g.fillStyle = 'rgba(255,255,255,.17)'; ellipse(g, -r * .3, -r * .34, r * .3, r * .17); g.fill();
          g.fillStyle = pal[2]; g.strokeStyle = K; g.lineWidth = lw * .6;
          g.beginPath(); g.moveTo(-r * .3, -r * .55); g.quadraticCurveTo(0, -r * .78, r * .3, -r * .55); g.quadraticCurveTo(0, -r * .42, -r * .3, -r * .55); g.closePath(); g.fill(); g.stroke();
          const hornCol = kind === 'cinder_ram' ? '#ffe38a' : '#f0d7a6';
          for (const sx of [-1, 1]) {
            g.lineCap = 'round';
            g.strokeStyle = K; g.lineWidth = Math.max(4, r * .34);
            g.beginPath(); g.moveTo(sx * r * .36, -r * .5); g.quadraticCurveTo(sx * r * 1.0, -r * .98, sx * r * 1.06, -r * .28); g.quadraticCurveTo(sx * r * 1.02, r * .06, sx * r * .8, r * .02); g.stroke();
            g.strokeStyle = hornCol; g.lineWidth = Math.max(2.2, r * .2);
            g.beginPath(); g.moveTo(sx * r * .36, -r * .5); g.quadraticCurveTo(sx * r * 1.0, -r * .98, sx * r * 1.06, -r * .28); g.quadraticCurveTo(sx * r * 1.02, r * .06, sx * r * .8, r * .02); g.stroke();
          }
          eye(-r * .29, -r * .1, r * .25, r * .3); eye(r * .29, -r * .1, r * .25, r * .3);
          brows(r * .24, pal[1], .06);
          g.fillStyle = '#2a1414'; ellipse(g, 0, r * .42, r * .12, r * .09); g.fill();
          if (kind === 'cinder_ram') {
            g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, r * 1.5, '#ffb45e', .18 + (e.chargeState === 1 ? .3 + .15 * Math.sin(t * 18) : 0)); g.restore();
            if (e.chargeState === 1) { g.strokeStyle = 'rgba(255,226,120,.85)'; g.lineWidth = Math.max(2, r * .08); g.setLineDash([r * .25, r * .2]); circle(g, 0, r * .1, r * 1.2); g.stroke(); g.setLineDash([]); }
          }
        } else if (kind === 'shell') {
          feet(r * .88, r * .5, r * .25, r * .15);
          g.fillStyle = bodyGrad(r * .28, r * .74); ellipse(g, 0, r * .28, r * .74, r * .76); g.fill();
          g.strokeStyle = K; g.lineWidth = lw; g.stroke();
          g.fillStyle = bodyGrad(-r * .25, r * .8); g.strokeStyle = K; g.lineWidth = lw;
          g.beginPath(); g.ellipse(0, -r * .16, r * 1.04, r * .8, 0, Math.PI, TAU); g.quadraticCurveTo(0, r * .08, -r * 1.04, -r * .16); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.2)'; ellipse(g, -r * .34, -r * .68, r * .3, r * .13); g.fill();
          g.strokeStyle = 'rgba(70,47,35,.6)'; g.lineWidth = Math.max(2, r * .09); g.beginPath();
          for (let i = 0; i < 28; i++) { const a = i * .36, rr = r * (.08 + i * .022); const px = Math.cos(a) * rr * 1.05, py = -r * .2 + Math.sin(a) * rr * .66; if (i === 0) g.moveTo(px, py); else g.lineTo(px, py); }
          g.stroke();
          g.fillStyle = pal[3];
          for (const [px, py, pr] of [[-0.52, -0.42, 0.11], [0.42, -0.48, 0.09], [0.6, -0.1, 0.07], [-0.2, -0.64, 0.06]]) { circle(g, px * r, py * r, pr * r); g.fill(); }
          eye(-r * .26, r * .26, r * .24, r * .28); eye(r * .26, r * .26, r * .24, r * .28);
          g.strokeStyle = '#3d2a22'; g.lineWidth = Math.max(1.8, r * .1); g.lineCap = 'round';
          g.beginPath(); g.moveTo(-r * .12, r * .64); g.quadraticCurveTo(0, r * .46, r * .12, r * .64); g.stroke();
        } else if (kind === 'roller') {
          feet(r * .86, r * .46, r * .24, r * .15);
          g.save(); g.rotate(Math.sin(t * 3 + e.seed) * .08);
          g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = r * .36; ellipse(g, 0, r * .12, r * 1.04, r * 1.04); g.stroke();
          g.strokeStyle = K; g.lineWidth = r * .3; ellipse(g, 0, r * .12, r * 1.02, r * 1.02); g.stroke();
          g.strokeStyle = pal[2]; g.lineWidth = r * .2; ellipse(g, 0, r * .12, r * 1.02, r * 1.02); g.stroke();
          g.strokeStyle = pal[3]; g.lineWidth = Math.max(1.6, r * .075); g.setLineDash([r * .34, r * .28]); ellipse(g, 0, r * .12, r * 1.02, r * 1.02); g.stroke(); g.setLineDash([]);
          g.restore();
          g.fillStyle = bodyGrad(r * .08, r * .82); ellipse(g, 0, r * .08, r * .78, r * .82); g.fill();
          g.strokeStyle = K; g.lineWidth = lw; g.stroke();
          g.strokeStyle = 'rgba(67,42,24,.6)'; g.lineWidth = Math.max(2, r * .09); g.lineCap = 'round';
          g.beginPath(); g.moveTo(0, -r * .68); g.quadraticCurveTo(r * .08, -r * .1, 0, r * .34); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.2)'; ellipse(g, -r * .34, -r * .36, r * .26, r * .15); g.fill();
          eye(-r * .27, -r * .06, r * .24, r * .28); eye(r * .27, -r * .06, r * .24, r * .28);
          g.strokeStyle = '#3a2419'; g.lineWidth = Math.max(1.8, r * .1); g.lineCap = 'round';
          g.beginPath(); g.moveTo(-r * .12, r * .5); g.quadraticCurveTo(0, r * .58, r * .12, r * .5); g.stroke();
          if (e.chargeState === 1) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, r * 1.5, '#ffd58a', .28 + .12 * Math.sin(t * 18)); g.restore(); }
        } else if (kind === 'shieldbug') {
          feet(r * .88, r * .48, r * .24, r * .15);
          g.fillStyle = bodyGrad(r * .1, r * .86); ellipse(g, 0, r * .1, r * .8, r * .86); g.fill();
          g.strokeStyle = K; g.lineWidth = lw; g.stroke();
          g.fillStyle = pal[2]; g.strokeStyle = K; g.lineWidth = lw * .8;
          for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .64, -r * .5); g.quadraticCurveTo(sx * r * 1.0, -r * .98, sx * r * 1.1, -r * 1.08); g.quadraticCurveTo(sx * r * .88, -r * .8, sx * r * .64, -r * .5); g.closePath(); g.fill(); g.stroke(); }
          eye(-r * .28, -r * .06, r * .245, r * .29); eye(r * .28, -r * .06, r * .245, r * .29);
          brows(r * .28, '#174c3f', .04);
          g.fillStyle = '#2f7c63'; ellipse(g, 0, r * .36, r * .1, r * .07); g.fill();
          g.fillStyle = bodyGrad(r * .72, r * .32, pal[2], pal[0], pal[1]); g.strokeStyle = K; g.lineWidth = lw;
          g.beginPath(); g.moveTo(0, r * 1.02); g.quadraticCurveTo(-r * .34, r * .88, -r * .7, r * .5); g.quadraticCurveTo(-r * .3, r * .42, 0, r * .54); g.quadraticCurveTo(r * .3, r * .42, r * .7, r * .5); g.quadraticCurveTo(r * .34, r * .88, 0, r * 1.02); g.closePath(); g.fill(); g.stroke();
          g.strokeStyle = 'rgba(15,62,48,.6)'; g.lineWidth = Math.max(1.5, r * .075); g.lineCap = 'round';
          g.beginPath(); g.moveTo(0, r * .62); g.lineTo(0, r * .94); g.moveTo(-r * .38, r * .57); g.lineTo(-r * .14, r * .72); g.moveTo(r * .38, r * .57); g.lineTo(r * .14, r * .72); g.stroke();
        } else if (kind === 'prism_lizard') {
          g.strokeStyle = K; g.lineWidth = r * .22; g.lineCap = 'round';
          g.beginPath(); g.moveTo(-r * .68, r * .34); g.quadraticCurveTo(-r * 1.16, r * .58, -r * 1.04, r * .88); g.stroke();
          g.strokeStyle = pal[0]; g.lineWidth = r * .12;
          g.beginPath(); g.moveTo(-r * .68, r * .34); g.quadraticCurveTo(-r * 1.16, r * .58, -r * 1.04, r * .88); g.stroke();
          g.fillStyle = bodyGrad(r * .12, r * .86); ellipse(g, 0, r * .14, r * .8, r * .86); g.fill();
          g.strokeStyle = K; g.lineWidth = lw; g.stroke();
          for (let i = -1; i <= 1; i++) {
            const cxp = i * r * .42, hh = i === 0 ? r * .98 : r * .72;
            g.fillStyle = i === 0 ? '#c7f6ff' : (i < 0 ? '#ffe5a0' : '#e5c8ff'); g.strokeStyle = K; g.lineWidth = lw * .74;
            g.beginPath(); g.moveTo(cxp - r * .2, -r * .3); g.lineTo(cxp, -r * .3 - hh); g.lineTo(cxp + r * .2, -r * .3); g.closePath(); g.fill(); g.stroke();
            g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(cxp - r * .06, -r * .38); g.lineTo(cxp, -r * .32 - hh * .68); g.lineTo(cxp + r * .02, -r * .38); g.closePath(); g.fill();
          }
          g.fillStyle = 'rgba(255,255,255,.18)'; ellipse(g, -r * .3, -r * .1, r * .26, r * .15); g.fill();
          eye(-r * .28, -r * .02, r * .24, r * .29); eye(r * .28, -r * .02, r * .24, r * .29);
          brows(r * .32, '#174c57', .04);
          g.fillStyle = '#173a44'; ellipse(g, 0, r * .52, r * .12, r * .1); g.fill();
        }
      } else {
        // bug family: crawler / splitter / splitlet / guard_thief / burrow_maw / thunder_beetle
        g.strokeStyle = K; g.lineWidth = Math.max(2, r * .15); g.lineCap = 'round';
        for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(sx * r * .62, r * .35 + k * r * .28); g.lineTo(sx * r * .98, r * .55 + k * r * .32); g.stroke(); }
        g.strokeStyle = K; g.lineWidth = Math.max(2, r * .1); g.lineCap = 'round';
        for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .28, -r * .64); g.quadraticCurveTo(sx * r * .48, -r * 1.1, sx * r * .66, -r * 1.28); g.stroke(); }
        g.fillStyle = pal[3]; g.strokeStyle = K; g.lineWidth = Math.max(1.2, r * .05);
        for (const sx of [-1, 1]) { circle(g, sx * r * .66, -r * 1.28, Math.max(2, r * .15)); g.fill(); g.stroke(); }
        g.fillStyle = bodyGrad(r * .02, r * .94); ellipse(g, 0, r * .02, r * .9, r * .94); g.fill();
        g.strokeStyle = K; g.lineWidth = lw; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.18)'; ellipse(g, -r * .3, -r * .42, r * .3, r * .2); g.fill();
        if (kind === 'splitter') {
          g.strokeStyle = 'rgba(62,22,76,.7)'; g.lineWidth = Math.max(1.8, r * .1); g.lineJoin = 'round';
          g.beginPath(); g.moveTo(-r * .26, -r * .7); g.lineTo(-r * .08, -r * .52); g.lineTo(-r * .2, -r * .36); g.lineTo(r * .02, -r * .18); g.stroke();
          g.fillStyle = pal[2]; g.strokeStyle = K; g.lineWidth = lw * .6;
          for (const sx of [-1, 1]) { ellipse(g, sx * r * .64, r * .16, r * .13, r * .2); g.fill(); g.stroke(); }
        } else if (kind === 'splitlet') {
          g.fillStyle = pal[2]; circle(g, r * .18, r * .48, r * .09); g.fill();
        } else if (kind === 'guard_thief') {
          g.fillStyle = '#1c2d2c'; g.strokeStyle = K; g.lineWidth = lw * .66;
          roundRectPath(g, -r * .64, -r * .32, r * 1.28, r * .44, r * .2); g.fill(); g.stroke();
          g.fillStyle = pal[3]; g.strokeStyle = K; g.lineWidth = lw * .55;
          g.beginPath(); g.moveTo(0, -r * .68); g.lineTo(r * .16, -r * .46); g.lineTo(0, -r * .24); g.lineTo(-r * .16, -r * .46); g.closePath(); g.fill(); g.stroke();
        } else if (kind === 'burrow_maw') {
          g.fillStyle = pal[2]; g.strokeStyle = K; g.lineWidth = lw * .6;
          for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .72, r * .34); g.lineTo(sx * r * 1.02, r * .56); g.lineTo(sx * r * .68, r * .62); g.closePath(); g.fill(); g.stroke(); }
        } else if (kind === 'thunder_beetle') {
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, r * (e.dischargeState === 1 ? 1.95 : 1.25), '#ffe98a', e.dischargeState === 1 ? .28 + .1 * Math.sin(t * 22) : .07); g.restore();
          g.strokeStyle = 'rgba(112,75,20,.7)'; g.lineWidth = Math.max(2, r * .09); g.lineCap = 'round';
          g.beginPath(); g.moveTo(0, -r * .72); g.quadraticCurveTo(r * .1, 0, 0, r * .6); g.stroke();
          g.fillStyle = pal[3]; g.strokeStyle = K; g.lineWidth = lw * .55;
          for (const sx of [-1, 1]) {
            g.beginPath(); g.moveTo(sx * r * .56, -r * .34); g.lineTo(sx * r * .32, -r * .02); g.lineTo(sx * r * .56, r * .02); g.lineTo(sx * r * .32, r * .38); g.lineTo(sx * r * .64, r * .08); g.lineTo(sx * r * .44, r * .02); g.closePath(); g.fill(); g.stroke();
          }
        }
        if (kind === 'burrow_maw') {
          eye(-r * .26, -r * .44, r * .2, r * .24); eye(r * .26, -r * .44, r * .2, r * .24);
          g.fillStyle = '#2b1620'; g.strokeStyle = K; g.lineWidth = lw; ellipse(g, 0, r * .38, r * .52, r * .3); g.fill(); g.stroke();
          g.fillStyle = '#fff4d8'; g.strokeStyle = K; g.lineWidth = lw * .4;
          for (const sx of [-1, 1]) {
            g.beginPath(); g.moveTo(sx * r * .34, r * .16); g.lineTo(sx * r * .24, r * .4); g.lineTo(sx * r * .12, r * .2); g.closePath(); g.fill(); g.stroke();
            g.beginPath(); g.moveTo(sx * r * .34, r * .58); g.lineTo(sx * r * .22, r * .36); g.lineTo(sx * r * .1, r * .56); g.closePath(); g.fill(); g.stroke();
          }
          g.fillStyle = 'rgba(255,225,170,.32)'; ellipse(g, -r * .32, r * .3, r * .18, r * .08); g.fill();
        } else if (kind === 'splitter' || kind === 'splitlet') {
          const ee = kind === 'splitlet' ? r * .29 : r * .25;
          eye(-r * .3, -r * .08, ee, ee * 1.2); eye(r * .3, -r * .08, ee, ee * 1.2);
          if (kind === 'splitter') { g.strokeStyle = '#4d1e5a'; g.lineWidth = Math.max(1.8, r * .1); g.lineCap = 'round'; g.beginPath(); g.arc(0, r * .34, r * .15, .15, Math.PI - .15); g.stroke(); }
          else { g.fillStyle = '#4d1e5a'; ellipse(g, 0, r * .36, r * .09, r * .07); g.fill(); g.fillStyle = '#fff4d8'; g.beginPath(); g.moveTo(-r * .07, r * .34); g.lineTo(0, r * .48); g.lineTo(r * .07, r * .34); g.closePath(); g.fill(); }
        } else if (kind === 'guard_thief') {
          eye(-r * .3, -r * .12, r * .25, r * .3); eye(r * .3, -r * .12, r * .25, r * .3);
          g.fillStyle = '#4f3920'; ellipse(g, 0, r * .44, r * .11, r * .08); g.fill();
        } else if (kind === 'thunder_beetle') {
          eye(-r * .3, -r * .1, r * .25, r * .3); eye(r * .3, -r * .1, r * .25, r * .3);
          brows(r * .3, '#6b4a17', .04);
          g.strokeStyle = '#5f4216'; g.lineWidth = Math.max(1.8, r * .1); g.lineCap = 'round';
          g.beginPath(); g.moveTo(-r * .12, r * .45); g.quadraticCurveTo(0, r * .52, r * .12, r * .45); g.stroke();
        } else {
          eye(-r * .32, -r * .12, r * .26, r * .32); eye(r * .32, -r * .12, r * .26, r * .32);
          g.fillStyle = pal[2]; circle(g, r * .43, r * .45, r * .12); g.fill(); circle(g, -r * .37, r * .46, r * .1); g.fill();
          g.fillStyle = '#2a1233'; ellipse(g, 0, r * .42, r * .2, r * .13); g.fill();
          g.fillStyle = '#fff4d8';
          for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .13, r * .44); g.lineTo(sx * r * .06, r * .62); g.lineTo(0, r * .46); g.closePath(); g.fill(); }
        }
        g.fillStyle = rgba(pal[3], .28);
        ellipse(g, -r * .56, r * .32, r * .11, r * .07); g.fill();
        ellipse(g, r * .56, r * .32, r * .11, r * .07); g.fill();
      }

      // 新能力的前摇视觉提示
      if (e.blinkState === 1) {
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, r * 2.2, '#b7adff', .24 + .1 * Math.sin(t * 22)); g.restore();
        g.strokeStyle = 'rgba(221,214,255,.85)'; g.lineWidth = Math.max(2, r * .09);
        g.setLineDash([r * .28, r * .22]); g.lineDashOffset = -t * 60; circle(g, 0, 0, r * 1.18); g.stroke(); g.setLineDash([]);
      }
      if (e.dischargeState === 1) {
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, r * 2.15, '#ffe98a', .26 + .08 * Math.sin(t * 22)); g.restore();
        g.strokeStyle = 'rgba(255,236,140,.9)'; g.lineWidth = Math.max(1.8, r * .08); g.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const a = t * 5 + i * TAU / 3;
          g.beginPath(); g.moveTo(Math.cos(a) * r * .84, Math.sin(a) * r * .84); g.lineTo(Math.cos(a + .25) * r * 1.2, Math.sin(a + .25) * r * 1.2); g.lineTo(Math.cos(a - .1) * r * 1.36, Math.sin(a - .1) * r * 1.36); g.stroke();
        }
      }
      g.restore();
    },

    drawEnemySprite(g, e, t) {
      const r = e.r;
      const pal = B.ENEMY_COLORS[e.kind] || ['#d983c2', '#6a2e68', '#ffd7ef', '#ffe27a'];
      const spawnProgress = e.spawnT > 0 ? 1 - clamp(e.spawnT / e.spawnDur, 0, 1) : 1;

      if (e.spawnT > 0) {
        g.save();
        g.translate(e.x, e.y + r * 0.6);
        g.scale(1, 0.5);
        g.strokeStyle = rgba('#baffdf', 0.25 + 0.5 * spawnProgress);
        g.lineWidth = 3.5;
        g.setLineDash([5, 7]);
        g.lineDashOffset = -t * 40;
        circle(g, 0, 0, (r + 15) * (0.82 + 0.18 * spawnProgress)); g.stroke();
        g.setLineDash([]);
        g.fillStyle = rgba('#baffdf', 0.06 + 0.05 * spawnProgress);
        circle(g, 0, 0, r + 10); g.fill();
        g.restore();
      }

      g.save();
      g.translate(e.x, e.y);
      if (e.spawnT > 0) {
        const sc = 0.55 + 0.45 * easeOutBack(spawnProgress);
        g.scale(sc, sc);
        g.globalAlpha = 0.3 + 0.7 * spawnProgress;
      }
      if (e.elite) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        glow(g, 0, 0, r * 2.2, '#ffd56e', 0.22 + 0.06 * Math.sin(t * 4 + e.seed));
        g.restore();
        g.strokeStyle = 'rgba(255,216,112,.65)'; g.lineWidth = 2.4;
        ellipse(g, 0, r * 0.72, r * 1.12, r * 0.34); g.stroke();
      }
      if (e.boss) this.drawBrotatoBoss(g, e, pal, t);
      else this.drawBrotatoEnemy(g, e, pal, t);
      if (e.affix && B.ELITE_AFFIXES && B.ELITE_AFFIXES[e.affix]) {
        const af = B.ELITE_AFFIXES[e.affix];
        g.save();
        g.font = '900 12px "Microsoft YaHei", "PingFang SC", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineJoin = 'round'; g.lineWidth = 3.4; g.strokeStyle = 'rgba(4,18,18,.9)';
        g.strokeText(af.name, 0, -r - 20); g.fillStyle = af.color; g.fillText(af.name, 0, -r - 20);
        g.restore();
      }
      if (e.guardRole) {
        const glyph = { ram: '凿', leaper: '越', thief: '晶' }[e.guardRole] || '卫';
        g.save();
        g.font = '900 13px "Microsoft YaHei", "PingFang SC", sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.strokeStyle = 'rgba(4,18,18,.88)'; g.lineWidth = 3.4; g.strokeText(glyph, -r * 0.72, -r * 0.76);
        g.fillStyle = e.guardRole === 'thief' ? '#ffe28a' : '#e7f9ff'; g.fillText(glyph, -r * 0.72, -r * 0.76);
        g.restore();
      }
      if (e.ability) {
        const glyph = { roller: '滚', splitter: '裂', shield: '盾', shaman: '医', drift: '雾', burrow: '潜', starfall: '星', split: '裂', volley: '叉', blink: '影', discharge: '雷' }[e.ability];
        if (glyph) {
          g.save();
          g.font = '900 13px "Microsoft YaHei", "PingFang SC", sans-serif';
          g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
          g.strokeStyle = 'rgba(4,18,18,.88)'; g.lineWidth = 3.4; g.strokeText(glyph, -r * 0.72, -r * 0.76);
          g.fillStyle = e.ability === 'shield' ? '#d8fff1' : '#ffe8b5'; g.fillText(glyph, -r * 0.72, -r * 0.76);
          g.restore();
        }
      }
      if (e.elite && !e.boss) this.drawEliteCrown(g, 0, -r - 26 + Math.sin(t * 3 + e.seed) * 2, 0.78);
      if (e.hitFlash > 0) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = `rgba(255,255,255,${Math.min(0.65, e.hitFlash * 4.5)})`;
        ellipse(g, 0, 0, r * 0.92, r * 1.02); g.fill();
        g.restore();
      }
      if (e.slowTime > 0) {
        g.save();
        g.strokeStyle = 'rgba(154,237,255,.68)'; g.lineWidth = 2.3;
        g.setLineDash([4, 6]); g.lineDashOffset = t * 22;
        ellipse(g, 0, r * 0.74, r * 1.08, r * 0.38); g.stroke();
        g.restore();
      }
      if (e.stun > 0) {
        g.save();
        g.fillStyle = '#ffe584';
        for (let i = 0; i < 3; i++) {
          const a = t * 4 + i * TAU / 3;
          circle(g, Math.cos(a) * r * 0.72, -r - 10 + Math.sin(a) * 4, 2.3); g.fill();
        }
        g.restore();
      }
      if (e.bleedTime > 0) {
        g.fillStyle = 'rgba(255,95,130,.85)';
        for (let i = 0; i < 2; i++) {
          const yy = -r - 3 - ((t * 26 + i * 15) % 24) + i * 5;
          circle(g, r * 0.38 + i * 5 - 3, yy, 1.7); g.fill();
        }
      }
      if (e.boss && e.castT > 0) {
        g.save();
        const a = 0.3 + 0.3 * Math.sin(t * 24);
        g.strokeStyle = rgba(e.enraged ? '#ff9c72' : pal[3], a + 0.3); g.lineWidth = 4;
        g.setLineDash([10, 9]); g.lineDashOffset = t * 80;
        circle(g, 0, 0, r + 18 + (e.castT * 8)); g.stroke();
        g.restore();
      }
      g.restore();

      if (e.spawnT <= 0 && !e.boss) this.drawEnemyHealthBar(g, e);
    },

    drawEnemyHealthBar(g, e) {
      if (!e.elite && e.hp >= e.maxHp) return;
      const w = e.elite ? 58 : (e.kind === 'shell' ? 42 : 32);
      const h = e.elite ? 5.5 : 4;
      const x = e.x - w / 2, y = e.y - e.r - (e.elite ? 22 : 10);
      roundRectPath(g, x - 1, y - 1, w + 2, h + 2, (h + 2) / 2); g.fillStyle = 'rgba(3,12,14,.78)'; g.fill();
      const frac = clamp(e.hp / e.maxHp, 0, 1);
      if (frac > 0) {
        roundRectPath(g, x, y, Math.max(3, w * frac), h, h / 2);
        g.fillStyle = e.elite ? '#ffd369' : (e.kind === 'shell' ? '#d0b892' : '#ff92ae'); g.fill();
      }
    },

    drawEliteCrown(g, x, y, s) {
      g.save(); g.translate(x, y); g.scale(s, s);
      g.fillStyle = '#ffd466'; g.strokeStyle = '#5a360d'; g.lineWidth = 2.2; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(-12, 5); g.lineTo(-15, -7); g.lineTo(-6, -2); g.lineTo(0, -11); g.lineTo(6, -2); g.lineTo(15, -7); g.lineTo(12, 5); g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = '#fff3b0'; circle(g, 0, 0, 2); g.fill();
      g.restore();
    },

    drawCrawlerReal(g, e, pal, t) {
      // v5 Alpha 2D同步：写实去AI化的腐木象鼻虫。湿甲壳分节、六足、苔背、小复眼；去掉荧光大眼/粗黑描边。
      const r = Math.max(14, e.r || 17), wob = Math.sin(t * 4.5 + e.seed) * .035;
      g.save(); g.scale(1 + wob, 1 - wob);
      g.fillStyle = 'rgba(0,0,0,.28)'; ellipse(g, 0, r * .86, r * .93, r * .28); g.fill();
      const legMat = '#342e25';
      g.strokeStyle = legMat; g.lineWidth = 2.15; g.lineCap = 'round';
      for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
        const yy = -r * .42 + k * r * .37;
        g.beginPath(); g.moveTo(sx * r * .48, yy); g.lineTo(sx * r * .74, yy + r * .16); g.lineTo(sx * r * .88, yy + r * .29); g.stroke();
        g.fillStyle = '#4e4537'; circle(g, sx * r * .74, yy + r * .16, 1.35); g.fill();
      }
      g.strokeStyle = '#3d3529'; g.lineWidth = 1.4;
      for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * r * .22, -r * .78); g.quadraticCurveTo(sx * r * .34, -r * 1.16, sx * r * .42, -r * 1.32); g.stroke(); }
      const grd = g.createLinearGradient(0, -r, 0, r);
      grd.addColorStop(0, '#75654d'); grd.addColorStop(.42, '#554a39'); grd.addColorStop(1, '#2e2b23');
      g.fillStyle = grd; g.strokeStyle = '#24251f'; g.lineWidth = 1.5;
      ellipse(g, 0, r * .08, r * .62, r * .88); g.fill(); g.stroke();
      // 背甲分节
      for (let i = 0; i < 3; i++) {
        const yy = -r * .28 + i * r * .33;
        g.fillStyle = i === 0 ? '#6d5d47' : (i === 1 ? '#514637' : '#3b342a');
        g.strokeStyle = 'rgba(25,24,20,.65)'; g.lineWidth = 1.0;
        g.beginPath(); g.ellipse(0, yy, r * (.48 + i * .035), r * .26, 0, 0, TAU); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(222,198,152,.18)'; g.lineWidth = .85;
        g.beginPath(); g.arc(-r * .1, yy - 1, r * .3, Math.PI * 1.05, Math.PI * 1.72); g.stroke();
      }
      // 苔背与小伞菌
      g.fillStyle = 'rgba(83,102,69,.72)'; ellipse(g, r * .25, r * .1, r * .23, r * .16); g.fill();
      g.fillStyle = '#887f6c'; g.beginPath(); g.arc(-r * .26, r * .34, r * .105, Math.PI, TAU); g.fill();
      g.strokeStyle = '#756850'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-r * .26, r * .34); g.lineTo(-r * .29, r * .47); g.stroke();
      // 头部
      g.fillStyle = '#463f32'; g.strokeStyle = '#24251f'; g.lineWidth = 1.3;
      ellipse(g, 0, -r * .76, r * .36, r * .3); g.fill(); g.stroke();
      for (const sx of [-1, 1]) {
        g.fillStyle = '#191b15'; ellipse(g, sx * r * .17, -r * .83, r * .065, r * .085); g.fill();
        g.fillStyle = 'rgba(211,178,117,.9)'; circle(g, sx * r * .17 + r * .015, -r * .85, r * .022); g.fill();
        g.strokeStyle = '#777061'; g.lineWidth = 1.35; g.beginPath(); g.moveTo(sx * r * .1, -r * .95); g.lineTo(sx * r * .2, -r * 1.08); g.stroke();
      }
      g.fillStyle = 'rgba(218,200,162,.16)'; ellipse(g, -r * .16, -r * .12, r * .15, r * .3); g.fill();
      g.restore();
    },

    drawCrawler(g, e, pal, t) {
      const r = 17;
      const wob = Math.sin(t * 5 + e.seed) * 0.055;
      g.save();
      g.scale(1 + wob, 1 - wob);
      g.fillStyle = 'rgba(0,0,0,.32)'; ellipse(g, 0, r * 0.86, r * 0.95, r * 0.34); g.fill();
      g.strokeStyle = pal[1]; g.lineWidth = 3.2; g.lineCap = 'round';
      for (const sx of [-1, 1]) {
        for (const k of [0, 1]) {
          g.beginPath(); g.moveTo(sx * r * 0.54, r * 0.36 + k * 3);
          g.lineTo(sx * (r * 0.86 + k * 3), r * 0.68 + k * 7); g.stroke();
        }
      }
      // 触角
      g.strokeStyle = pal[1]; g.lineWidth = 2.7;
      g.beginPath(); g.moveTo(-r * 0.3, -r * 0.68); g.quadraticCurveTo(-r * 0.52, -r * 1.1, -r * 0.75, -r * 1.36); g.stroke();
      g.beginPath(); g.moveTo(r * 0.3, -r * 0.68); g.quadraticCurveTo(r * 0.52, -r * 1.1, r * 0.75, -r * 1.36); g.stroke();
      g.fillStyle = pal[3]; circle(g, -r * 0.75, -r * 1.36, 3.2); g.fill(); circle(g, r * 0.75, -r * 1.36, 3.2); g.fill();
      g.fillStyle = '#061713'; circle(g, -r * 0.75, -r * 1.36, 1.2); g.fill(); circle(g, r * 0.75, -r * 1.36, 1.2); g.fill();
      // 身体
      const grd = g.createLinearGradient(0, -r, 0, r);
      grd.addColorStop(0, pal[2]); grd.addColorStop(0.35, pal[0]); grd.addColorStop(1, pal[1]);
      g.fillStyle = grd; g.strokeStyle = '#061713'; g.lineWidth = 2.5;
      ellipse(g, 0, 0, r * 0.9, r); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.16)'; ellipse(g, -r * 0.32, -r * 0.45, r * 0.3, r * 0.2); g.fill();
      // 眼睛
      g.fillStyle = pal[3]; ellipse(g, -r * 0.34, -r * 0.12, 3.7, 4.4); g.fill(); ellipse(g, r * 0.34, -r * 0.12, 3.7, 4.4); g.fill();
      g.fillStyle = '#2d153d'; ellipse(g, -r * 0.33, -r * 0.08, 1.5, 2.5); g.fill(); ellipse(g, r * 0.35, -r * 0.08, 1.5, 2.5); g.fill();
      g.strokeStyle = '#2d153d'; g.lineWidth = 2.1;
      g.beginPath(); g.moveTo(-r * 0.58, -r * 0.45); g.lineTo(-r * 0.18, -r * 0.3); g.stroke();
      g.beginPath(); g.moveTo(r * 0.58, -r * 0.45); g.lineTo(r * 0.18, -r * 0.3); g.stroke();
      g.fillStyle = '#2a1233'; ellipse(g, 0, r * 0.38, r * 0.2, r * 0.12); g.fill();
      g.fillStyle = '#f8e4ff';
      g.beginPath(); g.moveTo(-r * 0.13, r * 0.42); g.lineTo(-r * 0.06, r * 0.58); g.lineTo(0, r * 0.44); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(r * 0.13, r * 0.42); g.lineTo(r * 0.06, r * 0.58); g.lineTo(0, r * 0.44); g.closePath(); g.fill();
      g.restore();
    },

    drawHopper(g, e, pal, t) {
      const r = 14;
      const flap = 0.72 + 0.26 * Math.sin(t * 24 + e.seed);
      g.save();
      g.fillStyle = 'rgba(0,0,0,.27)'; ellipse(g, 0, r * 1.06, r * 1.05, r * 0.32); g.fill();
      // 翅膀
      g.fillStyle = 'rgba(190,243,255,.34)'; g.strokeStyle = 'rgba(179,240,255,.68)'; g.lineWidth = 1.5;
      g.save(); g.translate(-r * 0.52, -r * 0.25); g.rotate(-0.55); g.scale(1, flap); ellipse(g, -r * 0.4, -r * 0.28, r * 0.55, r * 1.02); g.fill(); g.stroke(); g.restore();
      g.save(); g.translate(r * 0.52, -r * 0.25); g.rotate(0.55); g.scale(1, flap); ellipse(g, r * 0.4, -r * 0.28, r * 0.55, r * 1.02); g.fill(); g.stroke(); g.restore();
      // 尾刺
      g.fillStyle = pal[1]; g.strokeStyle = '#061713'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-r * 0.78, 1); g.lineTo(-r * 1.4, r * 0.22); g.lineTo(-r * 0.72, r * 0.4); g.closePath(); g.fill(); g.stroke();
      // 身体
      const grd = g.createLinearGradient(0, -r, 0, r);
      grd.addColorStop(0, pal[2]); grd.addColorStop(0.4, pal[0]); grd.addColorStop(1, pal[1]);
      g.fillStyle = grd; g.strokeStyle = '#061713'; g.lineWidth = 2.4;
      ellipse(g, 0, 0, r * 1.04, r * 0.78); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.19)'; ellipse(g, -r * 0.26, -r * 0.38, r * 0.32, r * 0.15); g.fill();
      // 眼睛
      g.fillStyle = pal[3]; circle(g, -r * 0.25, -r * 0.05, 4.5); g.fill(); circle(g, r * 0.42, -r * 0.12, 4.0); g.fill();
      g.fillStyle = '#17212c'; circle(g, -r * 0.2, -r * 0.03, 2); g.fill(); circle(g, r * 0.46, -r * 0.1, 1.8); g.fill();
      g.strokeStyle = '#4e2327'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-r * 0.58, -r * 0.43); g.lineTo(-r * 0.05, -r * 0.29); g.stroke();
      g.fillStyle = '#4e1a27'; ellipse(g, r * 0.15, r * 0.3, r * 0.12, r * 0.08); g.fill();
      g.restore();
    },

    drawShell(g, e, pal, t) {
      const r = 25;
      g.save();
      g.fillStyle = 'rgba(0,0,0,.31)'; ellipse(g, 0, r * 0.9, r * 1.02, r * 0.34); g.fill();
      // 小脚
      g.fillStyle = '#3f312c';
      for (const sx of [-1, 1]) {
        ellipse(g, sx * r * 0.58, r * 0.74, r * 0.26, r * 0.16); g.fill();
      }
      // 身体（菇柄）
      const bg = g.createLinearGradient(0, -r * 0.2, 0, r);
      bg.addColorStop(0, pal[2]); bg.addColorStop(1, '#a89078');
      g.fillStyle = bg; g.strokeStyle = '#061713'; g.lineWidth = 2.6;
      ellipse(g, 0, r * 0.32, r * 0.6, r * 0.52); g.fill(); g.stroke();
      // 眼睛
      g.fillStyle = pal[3]; circle(g, -r * 0.24, r * 0.3, 3.2); g.fill(); circle(g, r * 0.24, r * 0.3, 3.2); g.fill();
      g.fillStyle = '#2a213d'; circle(g, -r * 0.22, r * 0.31, 1.4); g.fill(); circle(g, r * 0.26, r * 0.31, 1.4); g.fill();
      g.strokeStyle = '#3d2e29'; g.lineWidth = 2.1;
      g.beginPath(); g.moveTo(-r * 0.46, r * 0.15); g.lineTo(-r * 0.12, r * 0.24); g.stroke();
      g.beginPath(); g.moveTo(r * 0.46, r * 0.15); g.lineTo(r * 0.12, r * 0.24); g.stroke();
      // 厚厚的壳盖
      const cg = g.createLinearGradient(0, -r, 0, r * 0.3);
      cg.addColorStop(0, '#e5d2ac'); cg.addColorStop(0.45, pal[0]); cg.addColorStop(1, pal[1]);
      g.fillStyle = cg; g.strokeStyle = '#061713'; g.lineWidth = 2.7;
      ellipse(g, 0, -r * 0.24, r * 1.04, r * 0.73); g.fill(); g.stroke();
      // 螺旋纹
      g.strokeStyle = 'rgba(70,47,35,.55)'; g.lineWidth = 2.2;
      g.beginPath();
      for (let i = 0; i < 34; i++) {
        const a = i * 0.32, rr = 2 + i * 0.37;
        const px = Math.cos(a) * rr * 1.1, py = -r * 0.25 + Math.sin(a) * rr * 0.69;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
      // 紫色斑点
      g.fillStyle = pal[3];
      for (const [px, py, pr] of [[-0.52, -0.5, 0.11], [0.42, -0.55, 0.09], [0.6, -0.17, 0.075], [-0.22, -0.72, 0.06]]) {
        circle(g, px * r, py * r, pr * r); g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,.25)'; ellipse(g, -r * 0.37, -r * 0.62, r * 0.24, r * 0.1); g.fill();
      g.restore();
    },

    drawSpitter(g, e, pal, t) {
      const r = 20;
      const charge = e.attackTimer < 0.5 ? 1 - clamp(e.attackTimer / 0.5, 0, 1) : 0;
      g.save();
      g.fillStyle = 'rgba(0,0,0,.3)'; ellipse(g, 0, r * 0.92, r * 1.03, r * 0.34); g.fill();
      // 根须小脚
      g.strokeStyle = '#3d7d61'; g.lineWidth = 3.2; g.lineCap = 'round';
      for (const sx of [-1, 1]) {
        g.beginPath(); g.moveTo(sx * r * 0.28, r * 0.72); g.quadraticCurveTo(sx * r * 0.6, r * 0.86, sx * r * 0.66, r * 1.02); g.stroke();
      }
      // 花瓣
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8 + Math.sin(t * 1.8 + e.seed) * 0.06;
        g.save();
        g.rotate(a);
        g.fillStyle = i % 2 === 0 ? pal[0] : pal[2];
        g.strokeStyle = '#1d122c'; g.lineWidth = 2.1;
        ellipse(g, r * 0.73, -r * 0.04, r * 0.46, r * 0.3); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.16)'; ellipse(g, r * 0.82, -r * 0.12, r * 0.19, r * 0.09); g.fill();
        g.restore();
      }
      // 中心花盘
      const cg = g.createRadialGradient(-r * 0.2, -r * 0.25, 1, 0, 0, r * 0.68);
      cg.addColorStop(0, pal[2]); cg.addColorStop(0.5, pal[0]); cg.addColorStop(1, pal[1]);
      g.fillStyle = cg; g.strokeStyle = '#160e24'; g.lineWidth = 2.5;
      circle(g, 0, 0, r * 0.64); g.fill(); g.stroke();
      // 喷射口（也是它的脸）
      g.fillStyle = '#271139'; ellipse(g, 0, r * 0.12, r * 0.33 + charge * 3, r * 0.3 + charge * 3); g.fill();
      g.fillStyle = charge > 0 ? '#ffe46e' : '#9065bc';
      ellipse(g, 0, r * 0.12, r * 0.2 + charge * 2.6, r * 0.18 + charge * 2.6); g.fill();
      g.fillStyle = pal[3]; circle(g, -r * 0.24, -r * 0.24, 3.1); g.fill(); circle(g, r * 0.24, -r * 0.24, 3.1); g.fill();
      g.fillStyle = '#22102f'; circle(g, -r * 0.23, -r * 0.22, 1.6); g.fill(); circle(g, r * 0.25, -r * 0.22, 1.6); g.fill();
      if (charge > 0) {
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, 0, r * 0.1, r * 1.25, pal[3], 0.16 + charge * 0.3);
        g.restore();
      }
      g.restore();
    },

    drawBomber(g, e, pal, t) {
      const r = 20;
      const pulse = 1 + Math.sin(t * 8 + e.seed) * 0.04;
      g.save();
      g.scale(pulse, pulse);
      g.fillStyle = 'rgba(0,0,0,.31)'; ellipse(g, 0, r * 0.88, r * 1.02, r * 0.34); g.fill();
      // 菇柄身体
      const bg = g.createLinearGradient(0, 0, 0, r);
      bg.addColorStop(0, pal[2]); bg.addColorStop(1, '#c38f76');
      g.fillStyle = bg; g.strokeStyle = '#061713'; g.lineWidth = 2.5;
      ellipse(g, 0, r * 0.32, r * 0.62, r * 0.6); g.fill(); g.stroke();
      // 眼睛
      g.fillStyle = '#fff5cb'; ellipse(g, -r * 0.25, r * 0.32, 4.2, 4.8); g.fill(); ellipse(g, r * 0.25, r * 0.32, 4.2, 4.8); g.fill();
      g.fillStyle = '#332033'; circle(g, -r * 0.2, r * 0.34, 2); g.fill(); circle(g, r * 0.3, r * 0.34, 2); g.fill();
      g.strokeStyle = '#4e2727'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(-r * 0.52, r * 0.16); g.lineTo(-r * 0.08, r * 0.29); g.stroke();
      g.beginPath(); g.moveTo(r * 0.52, r * 0.16); g.lineTo(r * 0.08, r * 0.29); g.stroke();
      g.fillStyle = '#4c1a25'; ellipse(g, 0, r * 0.62, r * 0.13, r * 0.08); g.fill();
      // 红色伞盖
      const cg = g.createLinearGradient(0, -r, 0, r * 0.25);
      cg.addColorStop(0, pal[2]); cg.addColorStop(0.36, pal[0]); cg.addColorStop(1, pal[1]);
      g.fillStyle = cg; g.strokeStyle = '#061713'; g.lineWidth = 2.7;
      g.beginPath(); g.ellipse(0, -r * 0.22, r * 1.04, r * 0.72, 0, Math.PI, TAU); g.quadraticCurveTo(0, -r * 0.02, -r * 1.04, -r * 0.22); g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = pal[2];
      for (const [px, py, pr] of [[-0.55, -0.43, 0.13], [0.15, -0.63, 0.12], [0.57, -0.35, 0.1], [-0.1, -0.33, 0.07]]) {
        circle(g, px * r, py * r, pr * r); g.fill();
      }
      // 引信
      g.strokeStyle = '#824d2d'; g.lineWidth = 3; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, -r * 0.93); g.quadraticCurveTo(r * 0.2, -r * 1.25, r * 0.45, -r * 1.12); g.stroke();
      g.save(); g.globalCompositeOperation = 'lighter';
      glow(g, r * 0.46, -r * 1.14, r * 0.54, pal[3], 0.6 + 0.25 * Math.sin(t * 14));
      g.fillStyle = '#fff6b2'; circle(g, r * 0.46, -r * 1.14, 2.8 + Math.sin(t * 15) * 0.8); g.fill();
      g.restore();
      g.restore();
    },

    drawBoss(g, e, pal, t) {
      const r = e.r;
      const final = e.kind === 'boss_final';
      const enr = e.enraged || (final && (e.phase || 1) >= 3);
      const c1 = enr && final ? '#ff9a77' : pal[0];
      const c2 = enr && final ? '#701f3d' : pal[1];
      const c3 = pal[2], c4 = pal[3];
      const breathe = 1 + Math.sin(t * 2.4 + e.seed) * 0.018;

      g.save();
      g.scale(breathe, breathe);
      // 巨大阴影
      g.fillStyle = 'rgba(0,0,0,.4)'; ellipse(g, 0, r * 0.88, r * 1.08, r * 0.35); g.fill();
      if (enr || e.elite) {
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, 0, 0, r * 1.9, enr ? '#ff6c6c' : c4, 0.18 + 0.05 * Math.sin(t * 4)); g.restore();
      }
      // 根须与触手
      g.strokeStyle = c2; g.lineWidth = r * 0.105; g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = (i < 2 ? 0.55 : -0.55) + (i % 2 === 0 ? 2.46 : -2.46) + 0;
        const wave = Math.sin(t * 1.9 + i * 1.5 + e.seed) * r * 0.15;
        g.save(); g.rotate(i * TAU / 4 + 0.62);
        g.beginPath(); g.moveTo(r * 0.6, r * 0.25);
        g.quadraticCurveTo(r * 0.98, r * 0.5 + wave, r * 1.22, r * 0.68 + wave);
        g.stroke();
        g.restore();
      }
      // 主体
      const grd = g.createRadialGradient(-r * 0.28, -r * 0.35, r * 0.1, 0, 0, r * 1.02);
      grd.addColorStop(0, c3); grd.addColorStop(0.3, c1); grd.addColorStop(0.82, c2); grd.addColorStop(1, '#2c102f');
      g.fillStyle = grd; g.strokeStyle = '#160916'; g.lineWidth = Math.max(3.5, r * 0.058);
      ellipse(g, 0, 0, r * 0.88, r * 0.96); g.fill(); g.stroke();
      // 肚皮亮斑
      g.fillStyle = 'rgba(255,255,255,.09)'; ellipse(g, 0, r * 0.25, r * 0.56, r * 0.48); g.fill();
      // 头冠 / 鹿角
      if (final) {
        g.save();
        g.strokeStyle = '#2a132b'; g.lineWidth = r * 0.13; g.lineCap = 'round';
        for (const sx of [-1, 1]) {
          g.beginPath();
          g.moveTo(sx * r * 0.38, -r * 0.63);
          g.quadraticCurveTo(sx * r * 0.72, -r * 1.1, sx * r * 0.62, -r * 1.55);
          g.moveTo(sx * r * 0.55, -r * 1.03);
          g.lineTo(sx * r * 0.98, -r * 1.17);
          g.moveTo(sx * r * 0.62, -r * 1.35);
          g.lineTo(sx * r * 0.9, -r * 1.6);
          g.stroke();
        }
        g.restore();
        // 金色裂隙
        g.strokeStyle = rgba(c4, 0.62 + 0.2 * Math.sin(t * 3.2)); g.lineWidth = r * 0.045; g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(-r * 0.1, -r * 0.82); g.lineTo(-r * 0.18, -r * 0.5); g.lineTo(-r * 0.04, -r * 0.32);
        g.lineTo(-r * 0.13, -r * 0.05); g.lineTo(r * 0.02, r * 0.16); g.lineTo(-r * 0.02, r * 0.4);
        g.moveTo(r * 0.47, -r * 0.34); g.lineTo(r * 0.63, -r * 0.12); g.lineTo(r * 0.57, r * 0.13);
        g.moveTo(-r * 0.56, r * 0.05); g.lineTo(-r * 0.66, r * 0.26); g.lineTo(-r * 0.56, r * 0.46);
        g.stroke();
      } else {
        // 腐冠巨像：巨大的荆棘王冠
        g.save();
        g.fillStyle = c1; g.strokeStyle = '#160916'; g.lineWidth = Math.max(3, r * 0.05); g.lineJoin = 'round';
        g.beginPath();
        const baseY = -r * 0.68;
        g.moveTo(-r * 0.62, baseY);
        g.lineTo(-r * 0.83, -r * 1.16); g.lineTo(-r * 0.42, -r * 0.93);
        g.lineTo(-r * 0.31, -r * 1.34); g.lineTo(-r * 0.08, -r * 0.98);
        g.lineTo(r * 0.13, -r * 1.41); g.lineTo(r * 0.33, -r * 0.95);
        g.lineTo(r * 0.72, -r * 1.2); g.lineTo(r * 0.62, baseY);
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = c4;
        circle(g, -r * 0.42, -r * 0.95, r * 0.055); g.fill();
        circle(g, r * 0.13, -r * 1.03, r * 0.05); g.fill();
        circle(g, r * 0.5, -r * 0.92, r * 0.043); g.fill();
        g.restore();
      }
      // 眼睛
      const ey = -r * 0.11 + Math.sin(t * 2) * 2;
      if (final) {
        // 独眼王
        const eyeGlow = 0.28 + 0.12 * Math.sin(t * 4) + (enr ? 0.2 : 0);
        g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, ey, r * 0.52, c4, eyeGlow); g.restore();
        g.fillStyle = c4; ellipse(g, 0, ey, r * 0.32, r * 0.25); g.fill();
        g.strokeStyle = '#2a0e1c'; g.lineWidth = r * 0.05; ellipse(g, 0, ey, r * 0.32, r * 0.25); g.stroke();
        g.fillStyle = '#1b0b17'; ellipse(g, 0, ey, r * 0.095, r * 0.22); g.fill();
        g.fillStyle = '#fff2c2'; circle(g, -r * 0.09, ey - r * 0.08, r * 0.045); g.fill();
        // 两只小副眼
        g.fillStyle = enr ? '#ffb57e' : c4;
        ellipse(g, -r * 0.46, -r * 0.28, r * 0.075, r * 0.12); g.fill();
        ellipse(g, r * 0.46, -r * 0.28, r * 0.075, r * 0.12); g.fill();
        g.fillStyle = '#1b0b17'; ellipse(g, -r * 0.45, -r * 0.27, r * 0.03, r * 0.1); g.fill(); ellipse(g, r * 0.45, -r * 0.27, r * 0.03, r * 0.1); g.fill();
      } else {
        for (const sx of [-1, 1]) {
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, sx * r * 0.32, ey, r * 0.32, c4, 0.3); g.restore();
          g.fillStyle = c4; ellipse(g, sx * r * 0.32, ey, r * 0.19, r * 0.15); g.fill();
          g.strokeStyle = '#2a1023'; g.lineWidth = r * 0.04; ellipse(g, sx * r * 0.32, ey, r * 0.19, r * 0.15); g.stroke();
          g.fillStyle = '#260e20'; ellipse(g, sx * r * 0.32 + sx * r * 0.015, ey, r * 0.045, r * 0.13); g.fill();
        }
        g.fillStyle = c4; ellipse(g, 0, -r * 0.38, r * 0.065, r * 0.095); g.fill();
        g.fillStyle = '#260e20'; ellipse(g, 0, -r * 0.38, r * 0.02, r * 0.07); g.fill();
      }
      // 愤怒的眉毛
      g.strokeStyle = c2; g.lineWidth = r * 0.075; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-r * 0.57, -r * 0.39); g.quadraticCurveTo(-r * 0.3, -r * 0.37, -r * 0.13, -r * 0.25); g.stroke();
      g.beginPath(); g.moveTo(r * 0.57, -r * 0.39); g.quadraticCurveTo(r * 0.3, -r * 0.37, r * 0.13, -r * 0.25); g.stroke();
      // 大嘴与尖牙
      const charge = e.castT > 0 ? 1 : 0;
      g.fillStyle = '#230b1c'; g.strokeStyle = '#120714'; g.lineWidth = r * 0.045;
      g.beginPath();
      g.moveTo(-r * 0.34, r * 0.32);
      g.quadraticCurveTo(0, r * (0.42 + charge * 0.06), r * 0.34, r * 0.32);
      g.quadraticCurveTo(0, r * 0.69, -r * 0.34, r * 0.32);
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = c3;
      for (const sx of [-0.23, -0.08, 0.08, 0.23]) {
        g.beginPath(); g.moveTo(sx * r - r * 0.05, r * 0.37); g.lineTo(sx * r, r * 0.5); g.lineTo(sx * r + r * 0.05, r * 0.37); g.closePath(); g.fill();
      }
      if (charge) {
        g.save(); g.globalCompositeOperation = 'lighter';
        glow(g, 0, r * 0.42, r * 0.7, enr ? '#ff986e' : c4, 0.35 + 0.25 * Math.sin(t * 20)); g.restore();
      }
      // 身体斑点
      g.fillStyle = rgba(c4, 0.22);
      circle(g, -r * 0.56, r * 0.44, r * 0.065); g.fill(); circle(g, r * 0.57, r * 0.36, r * 0.052); g.fill(); circle(g, r * 0.68, -r * 0.06, r * 0.036); g.fill();
      g.restore();
    },

    /* =========================================================
     *  弹幕、拾取物、特效
     * ========================================================= */
    drawProjectile(g, pr, t) {
      switch (pr.kind) {
        case 'star': {
          g.save(); g.globalCompositeOperation = 'lighter';
          g.strokeStyle = rgba(pr.color, 0.25); g.lineWidth = 5; g.lineCap = 'round';
          g.beginPath(); g.moveTo(pr.x - pr.vx * 0.035, pr.y - pr.vy * 0.035); g.lineTo(pr.x, pr.y); g.stroke();
          glow(g, pr.x, pr.y, 18, pr.color, 0.34);
          g.restore();
          g.save(); g.translate(pr.x, pr.y); g.rotate(t * 12 + pr.x * 0.02);
          g.fillStyle = pr.color; g.strokeStyle = '#f4fff4'; g.lineWidth = 1.3;
          g.beginPath();
          for (let i = 0; i < 8; i++) { const rr = i % 2 === 0 ? 8 : 2.4; const a = i * Math.PI / 4; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          g.closePath(); g.fill(); g.stroke(); g.restore();
          break;
        }
        case 'acorn': {
          g.save(); g.translate(pr.x, pr.y); g.rotate(Math.atan2(pr.vy, pr.vx) + Math.PI / 2);
          g.fillStyle = 'rgba(0,0,0,.22)'; ellipse(g, 3, 5, 7, 4); g.fill();
          g.fillStyle = '#e2a651'; g.strokeStyle = '#4c2d16'; g.lineWidth = 2;
          ellipse(g, 0, 1, 7.5, 9.5); g.fill(); g.stroke();
          g.fillStyle = '#8d5b31'; roundRectPath(g, -7, -8, 14, 7, 4); g.fill(); g.stroke();
          g.strokeStyle = '#b98756'; g.lineWidth = 1.6; line(g, 0, -12, 0, -7);
          g.fillStyle = 'rgba(255,255,255,.3)'; ellipse(g, -2.5, 0, 2, 4); g.fill();
          g.restore();
          break;
        }
        case 'fireball': {
          g.save(); g.globalCompositeOperation = 'lighter';
          glow(g, pr.x, pr.y, 30, pr.color, 0.46);
          for (let i = 0; i < 3; i++) {
            const d = 1 - i * 0.035;
            g.fillStyle = rgba(pr.color, 0.18 - i * 0.045);
            circle(g, pr.x - pr.vx * 0.035 * d, pr.y - pr.vy * 0.035 * d, 10 - i * 2.5); g.fill();
          }
          g.restore();
          g.fillStyle = '#fff6c2'; circle(g, pr.x, pr.y, 5.8); g.fill();
          g.fillStyle = pr.color; circle(g, pr.x - pr.vx * 0.008, pr.y - pr.vy * 0.008, 4.2); g.fill();
          g.fillStyle = '#fff'; circle(g, pr.x - 1.5, pr.y - 1.8, 1.8); g.fill();
          break;
        }
        case 'spore': {
          g.save(); g.globalCompositeOperation = 'lighter';
          g.fillStyle = rgba(pr.color, 0.21); circle(g, pr.x, pr.y, pr.radius + 5); g.fill();
          g.restore();
          g.fillStyle = rgba(pr.color, 0.88); circle(g, pr.x, pr.y, pr.radius); g.fill();
          g.fillStyle = 'rgba(246,255,216,.85)'; circle(g, pr.x - 1.8, pr.y - 1.8, pr.radius * 0.35); g.fill();
          break;
        }
        case 'frost': {
          const ang = Math.atan2(pr.vy, pr.vx);
          g.save(); g.translate(pr.x, pr.y); g.rotate(ang);
          g.globalCompositeOperation = 'lighter';
          g.strokeStyle = rgba(pr.color, 0.36); g.lineWidth = 6; g.lineCap = 'round';
          g.beginPath(); g.moveTo(-pr.vx * 0.045, 0); g.lineTo(0, 0); g.stroke();
          g.strokeStyle = '#eaffff'; g.lineWidth = 2.2;
          g.beginPath(); g.moveTo(-16, 0); g.lineTo(8, 0); g.stroke();
          g.fillStyle = pr.color;
          g.beginPath(); g.moveTo(12, 0); g.lineTo(2, -5); g.lineTo(4, 0); g.lineTo(2, 5); g.closePath(); g.fill();
          g.strokeStyle = 'rgba(210,252,255,.78)'; g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(-5, 0); g.lineTo(-9, -5); g.moveTo(-5, 0); g.lineTo(-9, 5); g.stroke();
          g.restore();
          break;
        }
        case 'bolt': {
          const ang = Math.atan2(pr.vy, pr.vx);
          g.save(); g.translate(pr.x, pr.y); g.rotate(ang);
          g.fillStyle = 'rgba(255,227,106,.18)'; g.beginPath(); g.moveTo(16, 0); g.lineTo(-18, -9); g.lineTo(-12, 0); g.lineTo(-18, 9); g.closePath(); g.fill();
          g.fillStyle = '#ffe36b'; g.strokeStyle = '#734a12'; g.lineWidth = 1.8;
          g.beginPath(); g.moveTo(18, 0); g.lineTo(-7, -7); g.lineTo(-2, -2); g.lineTo(-14, 0); g.lineTo(-2, 2); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#fffbd4'; circle(g, 5, -1.2, 1.8); g.fill();
          g.restore();
          break;
        }
        case 'boomerang': {
          g.save(); g.translate(pr.x, pr.y); g.rotate(pr.age * 19);
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 28, pr.color, 0.22); g.restore();
          g.fillStyle = '#7be8a0'; g.strokeStyle = '#163e2b'; g.lineWidth = 1.8;
          g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(16, -3, 4, 15); g.quadraticCurveTo(-3, 4, -10, 0); g.quadraticCurveTo(-4, -8, 0, -14); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#d3e869';
          g.beginPath(); g.moveTo(-2, 15); g.quadraticCurveTo(-17, 4, -11, -10); g.quadraticCurveTo(-3, -1, 3, 2); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#ffd464'; circle(g, 0, 1, 3.2); g.fill();
          g.restore();
          break;
        }
        case 'void': {
          g.save(); g.globalCompositeOperation = 'lighter';
          glow(g, pr.x, pr.y, 42, pr.color, 0.36);
          g.strokeStyle = rgba(pr.color, 0.24); g.lineWidth = 8; g.lineCap = 'round';
          g.beginPath(); g.moveTo(pr.x - pr.vx * 0.1, pr.y - pr.vy * 0.1); g.lineTo(pr.x, pr.y); g.stroke();
          g.restore();
          g.save(); g.translate(pr.x, pr.y);
          const orb = g.createRadialGradient(-4, -5, 1, 0, 0, 17);
          orb.addColorStop(0, '#fbf1ff'); orb.addColorStop(0.28, pr.color); orb.addColorStop(0.66, '#3d2268'); orb.addColorStop(1, '#0f091d');
          g.fillStyle = orb; circle(g, 0, 0, 16); g.fill();
          g.strokeStyle = 'rgba(239,220,255,.65)'; g.lineWidth = 2.2;
          g.beginPath(); g.ellipse(0, 0, 26, 10, t * 1.15, 0, TAU); g.stroke();
          g.strokeStyle = 'rgba(126,224,255,.48)'; g.lineWidth = 1.6;
          g.beginPath(); g.ellipse(0, 0, 22, 8, -t * 1.5, 0, TAU); g.stroke();
          g.fillStyle = '#fff4c0'; circle(g, 0, 0, 3.4); g.fill();
          g.restore();
          break;
        }
        case 'aurora': {
          const ang = Math.atan2(pr.vy, pr.vx);
          const tail = 108;
          g.save(); g.globalCompositeOperation = 'lighter';
          const gr = g.createLinearGradient(pr.x - Math.cos(ang) * tail, pr.y - Math.sin(ang) * tail, pr.x, pr.y);
          gr.addColorStop(0, 'rgba(135,140,255,0)'); gr.addColorStop(0.45, 'rgba(115,228,255,.28)'); gr.addColorStop(1, 'rgba(255,223,170,.9)');
          g.strokeStyle = gr; g.lineWidth = 8; g.lineCap = 'round';
          g.beginPath(); g.moveTo(pr.x - Math.cos(ang) * tail, pr.y - Math.sin(ang) * tail); g.lineTo(pr.x, pr.y); g.stroke();
          g.strokeStyle = 'rgba(240,255,255,.7)'; g.lineWidth = 2;
          g.beginPath(); g.moveTo(pr.x - Math.cos(ang) * 52, pr.y - Math.sin(ang) * 52); g.lineTo(pr.x, pr.y); g.stroke();
          g.restore();
          g.save(); g.translate(pr.x, pr.y); g.rotate(ang);
          g.fillStyle = '#effeff'; g.strokeStyle = '#2c6380'; g.lineWidth = 1.8;
          g.beginPath(); g.moveTo(19, 0); g.lineTo(-4, -7); g.lineTo(-1, 0); g.lineTo(-4, 7); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = '#ffe2a0'; circle(g, 7, -7, 2); g.fill();
          g.fillStyle = 'rgba(205,180,255,.9)'; circle(g, -10, 3, 1.6); g.fill();
          g.restore();
          break;
        }
        case 'lotus_arrow': {
          g.save(); g.translate(pr.x, pr.y); g.rotate(pr.angle || Math.atan2(pr.vy, pr.vx));
          g.globalCompositeOperation = 'lighter';
          g.strokeStyle = 'rgba(143,235,211,.45)'; g.lineWidth = 6; g.beginPath(); g.moveTo(-30, 0); g.lineTo(0, 0); g.stroke();
          g.globalCompositeOperation = 'source-over';
          g.strokeStyle = '#d9fff3'; g.lineWidth = 2.3; g.beginPath(); g.moveTo(-15, 0); g.lineTo(10, 0); g.stroke();
          g.fillStyle = '#8ee8ca'; drawLeaf(g, 12, 0, 12, 4, -0.5, '#8ee8ca', '#245f52', 1.4);
          g.fillStyle = '#ffd3e3'; drawLeaf(g, -9, 0, 8, 3.2, 0.8, '#ffd3e3', '#8a4c62', 1.2);
          g.restore();
          break;
        }
        case 'bamboo': case 'bamboo_volley': {
          g.save(); g.translate(pr.x, pr.y); g.rotate(pr.angle || Math.atan2(pr.vy, pr.vx));
          g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 16, pr.color, 0.28); g.restore();
          g.save(); g.translate(pr.x, pr.y); g.rotate(pr.angle || Math.atan2(pr.vy, pr.vx));
          g.strokeStyle = '#476d3f'; g.lineWidth = 5.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-12, 0); g.lineTo(9, 0); g.stroke();
          g.strokeStyle = pr.kind === 'bamboo_volley' ? '#d7f8a1' : '#a8ea85'; g.lineWidth = 2.6;
          g.beginPath(); g.moveTo(-8, 0); g.lineTo(10, 0); g.moveTo(-3, -2.2); g.lineTo(-3, 2.2); g.moveTo(3, -2.2); g.lineTo(3, 2.2); g.stroke();
          g.fillStyle = '#e7ffb5'; g.beginPath(); g.moveTo(15, 0); g.lineTo(8, -4); g.lineTo(10, 0); g.lineTo(8, 4); g.closePath(); g.fill();
          g.restore();
          break;
        }
        case 'amber': {
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, pr.x, pr.y, 24, '#ffd27c', 0.38); g.restore();
          g.fillStyle = '#dca047'; g.strokeStyle = '#6a411d'; g.lineWidth = 2;
          ellipse(g, pr.x, pr.y, 8.4, 10.5); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,238,177,.78)'; ellipse(g, pr.x - 2.5, pr.y - 3, 2.4, 4.2); g.fill();
          break;
        }
        case 'echo_shell': {
          g.save(); g.translate(pr.x, pr.y); g.rotate(t * 5);
          g.fillStyle = '#8fe4de'; g.strokeStyle = '#245d5d'; g.lineWidth = 2;
          ellipse(g, 0, 0, 10, 7.5); g.fill(); g.stroke();
          g.strokeStyle = '#e6fff5'; g.lineWidth = 1.7; g.beginPath(); g.arc(0, 0, 5.2, 0.2, Math.PI * 1.6); g.stroke();
          g.restore();
          g.save(); g.globalAlpha = 0.38 + Math.sin(t * 11) * 0.13; g.strokeStyle = '#b6fff5'; g.lineWidth = 2;
          g.beginPath(); g.arc(pr.x, pr.y, 13 + Math.sin(t * 8) * 2, 0, TAU); g.stroke(); g.restore();
          break;
        }
        case 'tumble': {
          const rr = pr.radius || 11;
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, pr.x, pr.y, rr * 2.5, pr.color, 0.25); g.restore();
          g.save(); g.translate(pr.x, pr.y); g.rotate(t * 4 + pr.x * 0.01);
          g.fillStyle = '#b8d966'; g.strokeStyle = '#355823'; g.lineWidth = 2.4;
          circle(g, 0, 0, rr); g.fill(); g.stroke();
          g.strokeStyle = '#f1ffb9'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, rr * 0.64, 0.2, 2.4); g.stroke();
          g.fillStyle = '#6fb673'; drawLeaf(g, 1, -rr * 0.8, rr * 0.85, rr * 0.36, -0.7, '#6fb673', '#2e532b', 1.4);
          g.restore();
          if (pr.stacks > 1) { g.save(); g.font = '800 13px "Microsoft YaHei", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#e8ffad'; g.fillText('×' + pr.stacks, pr.x, pr.y - rr - 8); g.restore(); }
          break;
        }
        case 'lob': {
          g.save();
          g.fillStyle = 'rgba(0,0,0,.28)'; ellipse(g, pr.tx, pr.ty, 18, 6); g.fill();
          const k = clamp(pr.t / pr.dur, 0, 1);
          const px = lerp(pr.sx, pr.tx, k), py = lerp(pr.sy, pr.ty, k) - Math.sin(Math.PI * k) * pr.arcH;
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, px, py, 28, pr.color, 0.38); g.restore();
          g.save(); g.translate(px, py); g.rotate(pr.t * 9);
          if (pr.effect === 'toxin') {
            g.fillStyle = '#a9dd79'; g.strokeStyle = '#31512d'; g.lineWidth = 2.4;
            circle(g, 0, 0, 11); g.fill(); g.stroke();
            g.fillStyle = 'rgba(233,255,171,.55)'; circle(g, -3.5, -4, 3.8); g.fill();
            g.fillStyle = '#5b8c58'; circle(g, 4, 3, 2.1); g.fill(); circle(g, -4, 4, 1.5); g.fill(); circle(g, 4, -4, 1.4); g.fill();
            g.strokeStyle = '#6c9f5e'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 14, -0.5, 1.1); g.stroke();
          } else if (pr.effect === 'snare') {
            g.fillStyle = '#b6e878'; g.strokeStyle = '#36522c'; g.lineWidth = 2.4;
            ellipse(g, 0, 1, 10, 13); g.fill(); g.stroke();
            g.fillStyle = '#f4e38b'; ellipse(g, -3, -3, 3.6, 2.2); g.fill();
            g.fillStyle = '#7bc98f'; drawLeaf(g, 2, -11, 13, 4.5, -0.9, '#7bc98f', '#2e532b', 1.5);
            g.strokeStyle = '#77c28f'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-7, 0); g.quadraticCurveTo(-16, 8, -13, 16); g.stroke();
          } else {
            g.fillStyle = '#ff9f4a'; g.strokeStyle = '#532b17'; g.lineWidth = 2.4;
            circle(g, 0, 0, 12); g.fill(); g.stroke();
            g.fillStyle = '#ffd074'; ellipse(g, -3.5, -4, 4, 2.7); g.fill();
            g.fillStyle = '#8bd772'; drawLeaf(g, 4, -10, 12, 4.5, -0.8, '#8bd772', '#2e532b', 1.5);
          }
          g.restore();
          g.restore();
          break;
        }
        default: {
          g.fillStyle = pr.color || '#fff'; circle(g, pr.x, pr.y, pr.radius || 5); g.fill();
        }
      }
    },

    drawEnemyProjectile(g, b, t) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      glow(g, b.x, b.y, b.r * 2.8, b.color, 0.26);
      g.restore();
      g.fillStyle = rgba(b.color, 0.95); circle(g, b.x, b.y, b.r); g.fill();
      g.fillStyle = 'rgba(20,8,28,.76)'; circle(g, b.x, b.y, b.r * 0.48); g.fill();
      g.fillStyle = '#fff0b0'; circle(g, b.x - b.r * 0.25, b.y - b.r * 0.28, b.r * 0.22); g.fill();
      g.strokeStyle = rgba('#fff4da', 0.45); g.lineWidth = 1.5;
      g.beginPath(); g.arc(b.x, b.y, b.r + 2 + Math.sin(t * 9 + b.seed) * 1, 0, TAU); g.stroke();
    },

    drawPickup(g, pk, t) {
      const bob = Math.sin(t * 3.1 + pk.seed) * 2.2;
      const x = pk.x, y = pk.y + bob;
      g.save();
      g.fillStyle = 'rgba(0,0,0,.22)'; ellipse(g, pk.x, pk.y + 5, pk.r * 0.85, pk.r * 0.35); g.fill();
      g.globalCompositeOperation = 'lighter';
      glow(g, x, y, pk.r * 3.1, pk.type === 'gold' ? '#ffe183' : '#83fff0', 0.22);
      g.globalCompositeOperation = 'source-over';
      if (pk.type === 'gold') {
        g.translate(x, y); g.rotate(Math.sin(t * 2 + pk.seed) * 0.15);
        g.fillStyle = '#ffdc70'; g.strokeStyle = '#724b16'; g.lineWidth = 1.8;
        g.beginPath(); g.moveTo(0, -pk.r); g.lineTo(pk.r * 0.78, 0); g.lineTo(0, pk.r); g.lineTo(-pk.r * 0.78, 0); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#fff5bd'; g.beginPath(); g.moveTo(-pk.r * 0.25, -pk.r * 0.45); g.lineTo(pk.r * 0.15, -pk.r * 0.15); g.lineTo(-pk.r * 0.35, pk.r * 0.15); g.closePath(); g.fill();
      } else {
        g.translate(x, y); g.rotate(t * 1.3 + pk.seed);
        g.fillStyle = '#9dfff0'; g.strokeStyle = '#165951'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(0, -pk.r); g.lineTo(pk.r * 0.72, 0); g.lineTo(0, pk.r); g.lineTo(-pk.r * 0.72, 0); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#f2fffc'; circle(g, -pk.r * 0.16, -pk.r * 0.22, pk.r * 0.23); g.fill();
      }
      g.restore();
    },

    drawFxLayer(g) {
      for (const f of this.fx) {
        const k = clamp(1 - f.life / f.maxLife, 0, 1);
        const alpha = 1 - k;
        if (f.type === 'slash') {
          const rad = f.radius * (0.78 + 0.22 * easeOutCubic(k));
          g.save();
          g.translate(f.x, f.y);
          g.rotate(f.dir);
          g.globalAlpha = alpha;
          g.fillStyle = rgba(f.color, 0.16);
          g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, rad, -f.arc / 2, f.arc / 2); g.closePath(); g.fill();
          g.strokeStyle = rgba(f.color, 0.95); g.lineWidth = (f.width || 16) * (1 - k * 0.68); g.lineCap = 'round';
          g.beginPath(); g.arc(0, 0, rad, -f.arc * 0.48, f.arc * 0.48); g.stroke();
          g.strokeStyle = rgba('#ffffff', 0.72); g.lineWidth = Math.max(1.2, (f.width || 16) * 0.16 * (1 - k));
          g.beginPath(); g.arc(0, 0, rad - 5, -f.arc * 0.39, f.arc * 0.39); g.stroke();
          g.restore();
        } else if (f.type === 'explosion') {
          const rad = f.r * (f.soft ? 0.55 + 0.45 * easeOutCubic(k) : 0.28 + 0.72 * easeOutCubic(k));
          g.save();
          g.translate(f.x, f.y);
          g.globalAlpha = alpha;
          g.fillStyle = rgba(f.color, 0.15);
          circle(g, 0, 0, rad); g.fill();
          g.globalCompositeOperation = 'lighter';
          glow(g, 0, 0, rad * 1.15, f.color, 0.27 * alpha);
          g.strokeStyle = rgba(f.color, 0.9); g.lineWidth = Math.max(1, (f.width || 10) * (1 - k));
          circle(g, 0, 0, rad); g.stroke();
          g.strokeStyle = rgba('#fff8dc', 0.6); g.lineWidth = Math.max(1, (f.width || 10) * 0.26 * (1 - k));
          circle(g, 0, 0, rad * 0.68); g.stroke();
          g.restore();
        } else if (f.type === 'ring') {
          const rad = lerp(f.r0, f.r1, easeOutCubic(k));
          g.save();
          g.globalAlpha = alpha;
          g.strokeStyle = f.color; g.lineWidth = Math.max(1, 2.8 * (1 - k) + 0.6);
          circle(g, f.x, f.y, rad); g.stroke();
          g.globalAlpha = alpha * 0.25; circle(g, f.x, f.y, rad * 0.76); g.stroke();
          g.restore();
        } else if (f.type === 'death') {
          const rad = f.r * (0.5 + 0.85 * easeOutCubic(k));
          g.save(); g.translate(f.x, f.y); g.globalAlpha = alpha;
          g.strokeStyle = rgba(f.color, 0.8); g.lineWidth = 2;
          circle(g, 0, 0, rad); g.stroke();
          g.fillStyle = rgba(f.color, 0.16); circle(g, 0, 0, rad); g.fill();
          for (let i = 0; i < 3; i++) {
            const a = i * TAU / 3 + 0.7;
            g.fillStyle = rgba('#ffffff', 0.65 * alpha);
            circle(g, Math.cos(a) * rad, Math.sin(a) * rad, 2.2 * alpha + 0.5); g.fill();
          }
          g.restore();
        } else if (f.type === 'lightning') {
          g.save();
          g.globalAlpha = alpha;
          const dx = f.x2 - f.x1, dy = f.y2 - f.y1, len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          const pts = [[f.x1, f.y1]];
          const segs = 6;
          for (let i = 1; i < segs; i++) {
            const kk = i / segs;
            const off = Math.sin(f.seed * 12 + i * 7.3) * 12 * Math.sin(kk * Math.PI);
            pts.push([f.x1 + dx * kk + nx * off, f.y1 + dy * kk + ny * off]);
          }
          pts.push([f.x2, f.y2]);
          g.lineJoin = 'round'; g.lineCap = 'round';
          for (const [lw, col] of [[8, rgba('#ffe36b', 0.22)], [3.8, '#ffe36b'], [1.5, '#fffbe0']]) {
            g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
            pts.forEach((p, i) => i === 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]));
            g.stroke();
          }
          g.restore();
        } else if (f.type === 'thrust') {
          const kk = 0.6 + 0.4 * easeOutCubic(k);
          const len = f.length * kk;
          const ex = f.x + Math.cos(f.dir) * len, ey = f.y + Math.sin(f.dir) * len;
          g.save(); g.globalAlpha = alpha;
          g.strokeStyle = rgba(f.color, 0.24); g.lineWidth = (f.width || 40) * (1 - k * 0.7); g.lineCap = 'round';
          line(g, f.x, f.y, ex, ey);
          g.strokeStyle = rgba('#ffffff', 0.8); g.lineWidth = Math.max(2, (f.width || 40) * 0.15 * (1 - k));
          line(g, f.x + Math.cos(f.dir) * 12, f.y + Math.sin(f.dir) * 12, ex, ey);
          g.fillStyle = rgba('#f4ffe8', 0.8);
          g.save(); g.translate(ex, ey); g.rotate(f.dir); g.beginPath(); g.moveTo(18, 0); g.lineTo(-10, -9); g.lineTo(-3, 0); g.lineTo(-10, 9); g.closePath(); g.fill(); g.restore();
          g.restore();
        } else if (f.type === 'aura') {
          const rad = f.r * (0.34 + 0.66 * easeOutCubic(k));
          g.save(); g.translate(f.x, f.y); g.globalAlpha = alpha;
          g.fillStyle = rgba(f.color, 0.07);
          circle(g, 0, 0, rad); g.fill();
          g.save(); g.globalCompositeOperation = 'lighter';
          glow(g, 0, 0, rad * 1.12, f.color, 0.25 * alpha);
          g.restore();
          g.strokeStyle = rgba(f.color, 0.92); g.lineWidth = Math.max(1.4, 8 * (1 - k));
          circle(g, 0, 0, rad); g.stroke();
          g.strokeStyle = rgba('#fff0bc', 0.62); g.lineWidth = Math.max(1, 2.4 * (1 - k));
          circle(g, 0, 0, rad * 0.72); g.stroke();
          for (let i = 0; i < 12; i++) {
            const a = i * TAU / 12 + k * 0.9 + 0.3;
            drawLeaf(g, Math.cos(a) * rad * 0.83, Math.sin(a) * rad * 0.83, 16 * (1 - k) + 3, 4.2, a, rgba('#ffd07a', 0.55 * alpha), null);
          }
          g.restore();
        } else if (f.type === 'vortex') {
          const rad = f.r * (0.56 + 0.44 * easeOutCubic(k));
          g.save(); g.translate(f.x, f.y); g.globalAlpha = alpha;
          g.save(); g.globalCompositeOperation = 'lighter';
          glow(g, 0, 0, rad * 1.15, f.color, 0.24 * alpha);
          g.restore();
          g.lineWidth = 3.2; g.lineCap = 'round';
          for (let i = 0; i < 4; i++) {
            const q = 1 - i * 0.17;
            g.strokeStyle = rgba(i % 2 === 0 ? '#d6c2ff' : '#86bfff', 0.78 * alpha);
            g.beginPath(); g.ellipse(0, 0, rad * 0.92 * q, rad * 0.54 * q, i * 0.75 + k * 1.2, 0.25, Math.PI * 1.45); g.stroke();
          }
          g.fillStyle = rgba('#ffffff', 0.22 * alpha); circle(g, 0, 0, rad * 0.16); g.fill();
          g.restore();
        } else if (f.type === 'snare') {
          const rad = f.r * (0.44 + 0.56 * easeOutCubic(k));
          g.save(); g.translate(f.x, f.y); g.globalAlpha = alpha;
          g.strokeStyle = rgba(f.color, 0.86); g.lineWidth = Math.max(2, 4.2 * (1 - k * 0.6)); g.lineCap = 'round';
          for (let i = 0; i < 9; i++) {
            const a = i * TAU / 9 + 0.2 + (f.seed || 0);
            const c1 = a + Math.sin(i * 3.1 + k * 4) * 0.42;
            const ex = Math.cos(a) * rad, ey = Math.sin(a) * rad;
            g.beginPath(); g.moveTo(0, 0);
            g.bezierCurveTo(Math.cos(c1) * rad * 0.3, Math.sin(c1) * rad * 0.3, Math.cos(c1) * rad * 0.62, Math.sin(c1) * rad * 0.62, ex, ey); g.stroke();
            g.fillStyle = rgba(i % 2 ? '#d6f19a' : '#83cf89', 0.8 * alpha);
            ellipse(g, ex * 0.86 + Math.sin(c1) * 8, ey * 0.86 + Math.cos(c1) * 8, 8, 3.5); g.fill();
          }
          g.strokeStyle = rgba('#e7ffc0', 0.55); g.lineWidth = 2; g.setLineDash([5, 7]);
          g.beginPath(); g.ellipse(0, 0, rad, rad * 0.72, 0, 0, TAU); g.stroke(); g.setLineDash([]);
          g.restore();
        }
      }
    },

    drawParticles(g) {
      for (const p of this.particles) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        g.globalAlpha = a * (p.glow ? 0.9 : 0.8);
        g.fillStyle = p.color;
        if (p.glow) {
          g.globalCompositeOperation = 'lighter';
          circle(g, p.x, p.y, p.size * (0.5 + a * 0.6) * 1.8); g.fill();
          g.globalCompositeOperation = 'source-over';
        }
        circle(g, p.x, p.y, p.size * (0.45 + a * 0.55)); g.fill();
      }
      g.globalAlpha = 1;
    },

    drawFloatTexts(g) {
      g.save();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      for (const f of this.floatTexts) {
        const a = clamp(f.life / 0.24, 0, 1);
        g.globalAlpha = a;
        g.font = `900 ${f.size}px "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif`;
        g.strokeStyle = 'rgba(4,15,15,.88)'; g.lineWidth = Math.max(2.5, f.size * 0.19);
        g.strokeText(f.text, f.x, f.y);
        g.fillStyle = f.color; g.fillText(f.text, f.x, f.y);
      }
      g.restore();
    }
  });

  function rgbMix(a, b, t) {
    const ca = hexRgb(a), cb = hexRgb(b);
    return `rgb(${Math.round(lerp(ca[0], cb[0], t))},${Math.round(lerp(ca[1], cb[1], t))},${Math.round(lerp(ca[2], cb[2], t))})`;
  }
  function paletteLine(pal) { return pal.line; }
  function paletteFlower(hue) { return hue === 0 ? '#ffd77a' : (hue === 1 ? '#ceb1ff' : '#ff9e9f'); }
})(window.BUD);
