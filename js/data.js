/* 《芽斗士：萤野狂潮》 — 原创游戏数据
 * 所有角色、武器、敌人、文案与数值均为本作原创设计。
 */
window.BUD = window.BUD || {};
(function (B) {
  'use strict';

  B.TITLE = '芽斗士';
  B.SUBTITLE = '萤野狂潮';
  B.VERSION = '4.3.0';

  /* ---------------- v4.12 规则口径：生命显示（基础10.0，内部1点=0.1）与动态物价 ---------------- */
  B.HP_UNIT = 10;
  B.BASE_HP_DISPLAY = 10;
  B.fmtHp = function (v) { return (Number(v || 0) / 10).toFixed(1); };
  B.priceAt = function (base, wave) {
    const w = Math.max(1, Math.round(Number(wave) || 1));
    return Math.max(1, Math.round(base * (1 + 0.05 * (w - 1))));
  };
  B.shopInflation = function (wave) { return 1 + 0.05 * Math.max(0, (Math.round(Number(wave) || 1)) - 1); };

  // 2.4 画质档位：只影响渲染精度、环境粒子与光影层，不影响战斗数值。
  B.GRAPHICS = {
    standard: { label: '标准', super: 1, min: 1, max: 1.25, particles: 0.55, atmosphere: false, desc: '流畅优先 · 标准光影与环境粒子' },
    high: { label: '高', super: 1.25, min: 1.25, max: 2, particles: 0.85, atmosphere: true, desc: '高分辨率地表 · 流动光雾 · 景深粒子' },
    ultra: { label: '极致', super: 1.5, min: 1.5, max: 2, particles: 1.15, atmosphere: true, desc: '2× 内部分辨率 · 最密氛围层与光束' }
  };
  B.GRAPHICS_ORDER = ['standard', 'high', 'ultra'];
  // v3.0 手机横屏档位：DPR 在不超采样到桌面之上的前提下按设备档位封顶。
  B.MOBILE_QUALITY = {
    low: { label: '流畅', quality: 'standard', dprMin: 0.5, dprMax: 0.66 },
    balanced: { label: '均衡', quality: 'standard', dprMin: 0.6, dprMax: 0.78 },
    high: { label: '清晰', quality: 'high', dprMin: 0.72, dprMax: 0.95 }
  };
  B.MOBILE_QUALITY_ORDER = ['low', 'balanced', 'high'];

  /* ---------------- 品质与基础属性 ---------------- */
  B.TIERS = [
    { name: '普通', short: 'Ⅰ', color: '#cbd8d5', bg: '#21312e', glow: 'rgba(203,216,213,.25)' },
    { name: '精良', short: 'Ⅱ', color: '#64f0c2', bg: '#103c33', glow: 'rgba(100,240,194,.28)' },
    { name: '稀有', short: 'Ⅲ', color: '#79aaff', bg: '#162b52', glow: 'rgba(121,170,255,.32)' },
    { name: '传说', short: 'Ⅳ', color: '#ffd166', bg: '#49350f', glow: 'rgba(255,209,102,.35)' }
  ];

  B.WEAPON_TIER_DMG = [1, 1.55, 2.4, 3.8];
  B.WEAPON_TIER_CD = [1, 0.94, 0.88, 0.8];
  B.WEAPON_PRICES = [10, 20, 34, 56];
  B.ITEM_PRICES = [14, 26, 44, 68];

  B.BASE_STATS = {
    maxHp: 100, damage: 0, attackSpeed: 0, crit: 5, critDmg: 50, armor: 0,
    speed: 0, dodge: 0, lifesteal: 0, regen: 0, range: 0, pickup: 140,
    harvest: 0, luck: 0
  };

  B.STAT_ORDER = [
    'maxHp', 'damage', 'attackSpeed', 'crit', 'critDmg', 'armor', 'speed',
    'dodge', 'lifesteal', 'regen', 'range', 'pickup', 'harvest', 'luck'
  ];

  B.STAT_META = {
    maxHp: { name: '生命', glyph: '心', color: '#ff8fa2', unit: '', signed: true, desc: '最大生命值' },
    damage: { name: '攻击', glyph: '刃', color: '#ffb05c', unit: '%', signed: true, desc: '提高所有武器的伤害' },
    attackSpeed: { name: '攻速', glyph: '羽', color: '#62e6d1', unit: '%', signed: true, desc: '缩短武器攻击间隔' },
    crit: { name: '暴击率', glyph: '星', color: '#ffd76a', unit: '%', signed: true, desc: '触发暴击的几率' },
    critDmg: { name: '暴击伤害', glyph: '芒', color: '#ff9d55', unit: '%', signed: true, desc: '暴击时额外造成的伤害' },
    armor: { name: '护甲', glyph: '盾', color: '#a9c4d4', unit: '', signed: true, desc: '减少受到的伤害' },
    speed: { name: '移速', glyph: '靴', color: '#89e7ff', unit: '%', signed: true, desc: '移动速度' },
    dodge: { name: '闪避', glyph: '影', color: '#c3a8ff', unit: '%', signed: true, desc: '完全躲开一次伤害的几率（上限 30%）' },
    lifesteal: { name: '吸血', glyph: '露', color: '#ff7f9d', unit: '%', signed: true, desc: '每次命中按几率回复1点生命（上限 12%）' },
    regen: { name: '再生', glyph: '芽', color: '#7ef2a1', unit: '/秒', signed: true, desc: '每秒恢复的生命' },
    range: { name: '射程', glyph: '镜', color: '#8ad7ff', unit: '%', signed: true, desc: '提高武器攻击距离' },
    pickup: { name: '拾取', glyph: '萤', color: '#ffe085', unit: '', signed: true, desc: '自动吸引灵砂与灵光的范围' },
    harvest: { name: '收获', glyph: '穗', color: '#ffd166', unit: '%', signed: true, desc: '提高获得的灵砂数量（上限 +100%）' },
    luck: { name: '幸运', glyph: '运', color: '#b0f36e', unit: '', signed: true, desc: '提高高稀有度商品出现的概率' }
  };

  B.formatStatDelta = function (key, value) {
    const m = B.STAT_META[key];
    if (!m) return '';
    let v = Math.round(value * 10) / 10;
    if (key === 'maxHp') v = Math.round(v) / B.HP_UNIT;
    if (key === 'maxHp') v = Math.round(v * 10) / 10;
    const sign = v > 0 ? '+' : '';
    return `${m.name} ${sign}${v}${m.unit}`;
  };

  B.statsToText = function (stats) {
    return B.STAT_ORDER.filter(k => stats[k]).map(k => B.formatStatDelta(k, stats[k])).join(' · ');
  };

  /* ---------------- 难度 ---------------- */
  B.DIFFICULTIES = [
    {
      id: 'normal', name: '新芽', tag: '初见萤野', color: '#7cf2bd',
      desc: '标准难度，适合第一次踏入萤野。',
      hp: 1, dmg: 1, spawn: 1, gold: 1
    },
    {
      id: 'thorn', name: '荆棘', tag: '逆风生长', color: '#ffb454',
      desc: '敌人会逐波变强，攻势也更加凶猛。',
      hp: 1.22, dmg: 1.12, spawn: 1.08, gold: 1.0
    },
    {
      id: 'nightmare', name: '梦魇', tag: '以芽之名', color: '#ff7c9c',
      desc: '为最老练的芽斗士准备的终极试炼。',
      hp: 1.48, dmg: 1.28, spawn: 1.18, gold: 1.05
    },
    {
      id: 'doom', name: '炼狱', tag: '荆棘之上', color: '#e2784f',
      desc: '五档危险时代：敌潮更密、生命更厚，容错极低。',
      hp: 1.72, dmg: 1.4, spawn: 1.28, gold: 1.1
    },
    {
      id: 'chaos', name: '混沌', tag: '芽界尽头', color: '#c983ff',
      desc: '最高危险等级：为极限构筑与操作准备的终局试炼。',
      hp: 2.05, dmg: 1.58, spawn: 1.4, gold: 1.15
    }
  ];

  /* ---------------- 芽斗士 ---------------- */
  B.CHARACTERS = [
    {
      id: 'aya', name: '阿芽', title: '初生新芽', badge: '均衡', affinity: 'rapid', special: {"startGold":5}, ruleText: '起步余裕：开局灵砂+5',
      blurb: '刚刚破土的小小冒险家，什么都会一点，也什么都不怕。',
      style: '远近皆宜，适合第一次踏入萤野。',
      stats: { maxHp: 10, harvest: 10, attackSpeed: 5 },
      weapon: 'star_gun',
      palette: { body: '#7ce6a0', dark: '#2fa67b', light: '#d7ffd9', leaf: '#b5f36c', accent: '#ffcf70', cheek: '#ff8fa7' },
      seal: '芽'
    },
    {
      id: 'lili', name: '栗栗', title: '铁壳守卫', badge: '坚韧', affinity: 'blade', special: {"allowedTypes":["melee"]}, ruleText: '近战专精：只能装备近战武器',
      blurb: '把整个秋天都背在身上的栗子骑士，脚步慢，却从不后退。',
      style: '贴近敌群，用生命与护甲换输出。',
      stats: { maxHp: 30, armor: 3, speed: -8, attackSpeed: -5 },
      weapon: 'thorn_axe',
      palette: { body: '#c98554', dark: '#7e442d', light: '#ffe4b5', leaf: '#ecb95c', accent: '#ffb454', cheek: '#ff9a9a' },
      seal: '栗'
    },
    {
      id: 'ying', name: '萤萤', title: '追光旅人', badge: '灵动', affinity: 'element', special: {"maxWeapons":4}, ruleText: '轻装夜行：武器栏只有4格',
      blurb: '尾巴上挂着一盏小灯的夜行萤火，轻盈、敏锐，喜欢先发制人。',
      style: '保持距离，靠移速与闪避戏耍虫群。',
      stats: { speed: 15, dodge: 8, crit: 6, maxHp: -10 },
      weapon: 'fire_staff',
      palette: { body: '#9d96ff', dark: '#5148c9', light: '#f1ecff', leaf: '#ffe480', accent: '#ffe480', cheek: '#ff9dd6' },
      seal: '萤'
    },
    {
      id: 'bao', name: '苞苞', title: '孢雾学者', badge: '灵巧', affinity: 'rapid', special: {"allowedTypes":["ranged"],"rerollDiscount":1}, ruleText: '孢学博士：只能装备远程武器 · 商店刷新-1灵砂',
      blurb: '总在鼓捣花苞和孢子的年轻学者，相信知识与好装备一样重要。',
      style: '贴身喷射，享受攻速与成长滚雪球。',
      stats: { attackSpeed: 10, range: 10, regen: 1, luck: 15 },
      weapon: 'spore_spray',
      palette: { body: '#ffbd66', dark: '#c97537', light: '#fff0bf', leaf: '#ff8a75', accent: '#ff7f6e', cheek: '#ff768b' },
      seal: '苞'
    },
    {
      id: 'jue', name: '老蕨', title: '逐雷猎手', badge: '爆发', affinity: 'element', special: {"maxWeapons":1,"weaponDamageMult":1.35}, ruleText: '独臂雷猎：只能携带1把武器 · 全武器伤害+35%',
      blurb: '在雷雨里走了半辈子的老蕨猎人，身子骨脆，却出手如雷。',
      style: '远程点杀，别让危险的家伙靠近。',
      stats: { damage: 20, maxHp: -15, critDmg: 25, harvest: -10 },
      weapon: 'thunder_crossbow',
      palette: { body: '#43c7b4', dark: '#1b766d', light: '#d9fff1', leaf: '#f4d16e', accent: '#f4d16e', cheek: '#ff8f7e' },
      seal: '蕨'
    },
    {
      id: 'ouou', name: '藕藕', title: '莲心守望', badge: '续航', affinity: 'trick', special: {"allowedSchools":["trick","control","element"]}, ruleText: '水源术士：只能装备诡兵/控场/元素流派武器',
      blurb: '在水泽边守着最后一盏灯的白藕精灵，慢慢来，但从不放弃。',
      style: '把战场变成莲泽：贴近敌群，用减速与恢复打持久战。',
      stats: { maxHp: 20, regen: 1, attackSpeed: -4, speed: -5 },
      weapon: 'lotus_arc',
      palette: { body: '#8fe3cc', dark: '#2f8f80', light: '#e2fff4', leaf: '#c8f78a', accent: '#ffd48a', cheek: '#ffa8b6' },
      seal: '藕',
      trait: { id: 'lotus', name: '莲叶泽', desc: '受到伤害时在脚下展开半径 140 的莲叶水泽 3 秒：其中敌人移速 -20%，自己每秒回复 1.5 生命。冷却 8 秒。' }
    },
    {
      id: 'zhusun', name: '竹荪', title: '空谷唤灵', badge: '召唤', affinity: 'rapid', special: {"maxWeapons":3}, ruleText: '竹偶师：武器栏只有3格（留给竹灵）',
      blurb: '披着网纱裙的竹林小巫师，一吹竹哨，就会有小竹灵从地里钻出来。',
      style: '召唤竹灵并肩作战，自己保持安全距离，让细密竹箭织成网。',
      stats: { attackSpeed: 8, range: 10, maxHp: -12, harvest: -10 },
      weapon: 'bamboo_repeater',
      palette: { body: '#e8e2b8', dark: '#7b8f5f', light: '#fcffe2', leaf: '#b9ed82', accent: '#ffdb8a', cheek: '#ffc0a1' },
      seal: '竹',
      trait: { id: 'summon', name: '竹灵', desc: '每 14 秒在身旁唤醒一株竹灵（最多 2 株、持续 10 秒）；每株每 1.4 秒向 420 范围内的最近敌人射出一支穿透竹箭，伤害为当前基础伤害的 80%。' }
    },
    {
      id: 'songzhen', name: '松针', title: '琥珀猎匠', badge: '控场', affinity: 'control', special: {"startGold":8,"healDiscount":2}, ruleText: '琥珀收藏家：开局灵砂+8 · 药草茶-2灵砂',
      blurb: '总把猎物封在金色树脂里的老猎手，最懂得等待猎物露出破绽。',
      style: '先控再打：用封茧、减速与定身困住敌人，再把它们逐个击碎。',
      stats: { damage: 10, critDmg: 20, maxHp: -10, speed: -5 },
      weapon: 'amber_cocoon',
      palette: { body: '#d4b36e', dark: '#86613d', light: '#ffecc0', leaf: '#ffe18b', accent: '#ffc868', cheek: '#ffad9a' },
      seal: '松',
      trait: { id: 'resin', name: '凝脂', desc: '对处于减速、定身、眩晕或封茧状态的敌人造成的伤害 +15%。' }
    }
  ];

  /* ---------------- v4.5 角色体系：每人 1 被动特性 + 1 主动专属技能（F / 手机技能钮） ---------------- */
  const CHAR_PASSIVE_EXTRA = {
    aya: { id: 'sunny', name: '向阳新芽', desc: '生命 ≥70% 时，攻速 +8%、移速 +5%。' },
    lili: { id: 'ironhide', name: '铁栗壳', desc: '每损失 20% 最大生命，获得 +2 护甲（最多 +6）。' },
    ying: { id: 'firetail', name: '萤尾', desc: '移速 +6%；闪避触发后 2 秒内攻速 +15%。' },
    bao: { id: 'sporefeed', name: '孢粉回养', desc: '击杀处于减速/控制状态的敌人，回复 1.5% 最大生命（每秒最多一次）。' },
    jue: { id: 'thundercharge', name: '蓄雷', desc: '每第 5 次暴击，在目标附近引下一道 50% 攻击的小雷击（1 秒内置冷却）。' }
  };
  for (const ch of B.CHARACTERS) if (CHAR_PASSIVE_EXTRA[ch.id] && !ch.trait) ch.trait = CHAR_PASSIVE_EXTRA[ch.id];
  const CHAR_SKILLS = {
    aya: { id: 'aya', name: '新芽破晓', cd: 24, color: '#a4f5c8', desc: '回复 15% 最大生命；6 秒内攻速 +25%、移速 +15%。' },
    lili: { id: 'lili', name: '铁壳壁垒', cd: 24, color: '#ffe0a8', desc: '获得 25% 最大生命的护盾 5 秒；期间减伤 20%，并震退周围敌人。' },
    ying: { id: 'ying', name: '逐光闪', cd: 16, color: '#9fe8ff', desc: '短暂无敌、刷新灵闪；2.5 秒内移速 +50%、闪避 +35%，并释放 170 范围流萤爆。' },
    bao: { id: 'bao', name: '孢雾花海', cd: 20, color: '#b9f58b', desc: '释放 200 范围孢雾，立即造成伤害并使敌人减速 3 秒；自己 5 秒内每秒回复 1.5% 最大生命。' },
    jue: { id: 'jue', name: '九霄引雷', cd: 18, color: '#ffe36b', desc: '向 500 范围内最多 5 个敌人落雷：每道 90% 攻击伤害并眩晕 0.6 秒（首领减半）。' },
    ouou: { id: 'ouou', name: '莲心庇佑', cd: 22, color: '#b9f6e1', desc: '4 秒内减伤 25%、每秒回复 2% 最大生命；立刻展开莲叶泽并重置其冷却。' },
    zhusun: { id: 'zhusun', name: '空谷回响', cd: 22, color: '#c8f58a', desc: '召唤 2 株强化竹灵 12 秒（不占普通上限，伤害 +20%），并令所有竹灵立刻齐射。' },
    songzhen: { id: 'songzhen', name: '琥珀时囚', cd: 18, color: '#ffd07a', desc: '封茧 500 范围内最多 4 个敌人 1.5 秒（首领 0.4 秒），破茧造成 90% 攻击伤害。' }
  };
  for (const ch of B.CHARACTERS) if (CHAR_SKILLS[ch.id]) ch.skill = CHAR_SKILLS[ch.id];

  /* ---------------- 武器图标 ---------------- */
  const stroke = 'stroke="#061713" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  const shadow = '<ellipse cx="32" cy="56" rx="19" ry="4.5" fill="#03110e" opacity=".38"/>';
  const star4 = '<path d="M55 13l1.7 4.1 4.2 1.5-4 2.3.7 4.3-3.8-2.5-4 2.1 1-4.2-3.3-3.1 4.5-.6z" fill="#ffe58a" stroke="none"/>';
  B.WEAPON_ICONS = {
    star_gun: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M10 39c1-11 28-15 41-4l8-5 2 11-12 3c-10 7-28 7-39 1z" fill="#72e7b1"/><path d="M48 34l14-8 2 6-10 8z" fill="#dcffeb"/><circle cx="22" cy="38" r="4" fill="#0b3b2b"/><path d="M24 44l6 10-7 2-6-10z" fill="#3ca783"/><path d="M12 39c6-6 18-8 29-4" fill="none" stroke="#d9ffea" stroke-width="2"/></g>${star4}</svg>`,
    sling_shot: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M31 56c2-10 3-19 1-27C29 22 20 17 17 8" fill="none" stroke="#b97843" stroke-width="7"/><path d="M32 29c1-9 10-15 15-21" fill="none" stroke="#b97843" stroke-width="7"/><path d="M18 12l14 14 14-18" fill="none" stroke="#fff0c2" stroke-width="2.5"/><circle cx="32" cy="28" r="9" fill="#f5c15a"/><path d="M27 27l5-7 6 5-3 6z" fill="#9be370"/><path d="M26 24c1-8 5-11 9-11" fill="none" stroke="#62b96c" stroke-width="3"/></g><circle cx="47" cy="10" r="2.5" fill="#ffe58a"/><circle cx="12" cy="23" r="1.8" fill="#ffe58a"/></svg>`,
    fire_staff: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M14 56L42 21" stroke="#b67845" stroke-width="7"/><path d="M35 26c-7-2-7-10-5-14" fill="none" stroke="#7ee7a8" stroke-width="4"/><circle cx="46" cy="16" r="12" fill="#ffe276"/><circle cx="46" cy="16" r="7" fill="#fff9d7" stroke="none"/><path d="M46 1v4M61 16h-4M57 5l-3 3M35 5l3 3M61 27l-3-3" fill="none" stroke="#ffe993" stroke-width="2.5"/></g><circle cx="22" cy="39" r="2" fill="#ffe993"/><circle cx="30" cy="15" r="2.5" fill="#7ee7a8"/></svg>`,
    spore_spray: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M13 31c0-9 10-14 20-12l14 3 3 11 6 4-5 9-14 1c-10 6-24 1-24-16z" fill="#77d18c"/><path d="M49 31l11-3 1 8-8 4z" fill="#e4ffc2"/><path d="M21 43l-2 13 8 0 3-11z" fill="#418a66"/><circle cx="27" cy="30" r="7" fill="#d6ffb1" stroke="none"/><path d="M27 23c4 0 5 6 0 8-4-1-4-6 0-8z" fill="#9bdf74" stroke="none"/></g><circle cx="59" cy="23" r="3" fill="#b9ffad"/><circle cx="56" cy="14" r="2" fill="#e1ffb2"/><circle cx="48" cy="15" r="1.6" fill="#b9ffad"/></svg>`,
    frost_needle: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M9 54L53 10l3 8-40 42z" fill="#9cecff"/><path d="M18 42L48 12" stroke="#effdff" stroke-width="2.5"/><path d="M18 39l-7 2 5 6 6-3z" fill="#4f9fdf"/><path d="M51 48l5-7 4 7-4 7z" fill="#bfefff" stroke-width="2.3"/><path d="M50 9l7 1-1 7-7-1z" fill="#e6fbff" stroke-width="2.3"/></g><path d="M55 35l1.5 4 4 1.5-4 1.5L55 46l-1.5-4-4-1.5 4-1.5z" fill="#e6fbff"/></svg>`,
    thunder_crossbow: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M13 12c-4 14-1 28 8 37M13 12c15-4 28 0 37 8" fill="none" stroke="#b7824a" stroke-width="6"/><path d="M15 15c13 8 23 19 31 34" fill="none" stroke="#ffe8b2" stroke-width="2.5"/><path d="M50 11L12 51" stroke="#dbe9ec" stroke-width="4"/><path d="M15 48l-9 10 12-4 4-4z" fill="#7cc9ef"/><path d="M53 9l-4 12 8-2z" fill="#d8f4ff"/></g><path d="M39 21l-9 14h8l-4 12 13-17h-8l5-9z" fill="#ffe36b" stroke="#6d4710" stroke-width="1.5" stroke-linejoin="round"/><circle cx="53" cy="45" r="2.2" fill="#ffe36b"/></svg>`,
    seed_bomb: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M32 22c-12 0-21 9-20 21 1 9 9 13 20 13s19-4 20-13c1-12-8-21-20-21z" fill="#ff9f4a"/><path d="M16 38c2-9 8-13 16-14" fill="none" stroke="#ffe2a8" stroke-width="3"/><path d="M32 23c0-7 5-12 12-13-1 7-4 12-12 13z" fill="#8edb70"/><path d="M33 22c4-4 8-5 11-5" fill="none" stroke="#d8ffbb" stroke-width="2"/><path d="M32 11c2-6 9-6 11 1" fill="none" stroke="#7a5436" stroke-width="3"/></g><path d="M44 6l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#ffe25f"/><path d="M22 42l4 4-4 4-4-4z" fill="#ffd16b"/><circle cx="37" cy="33" r="2.4" fill="#6b3d22"/></svg>`,
    thorn_axe: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M11 56L44 16" stroke="#a56a3e" stroke-width="7"/><path d="M34 25c6-12 18-15 27-9l-6 9c4 7 2 15-4 21-8-5-15-12-17-21z" fill="#75e7a7"/><path d="M48 25c4 5 3 10-1 15" fill="none" stroke="#e4ffe0" stroke-width="2.5"/><path d="M23 32l-8-2 3 8z" fill="#cbdc66"/><path d="M33 41c4 6 7 8 13 8" fill="none" stroke="#429777" stroke-width="3"/></g><circle cx="19" cy="46" r="2.5" fill="#ffd56e"/></svg>`,
    stone_hammer: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M16 55L39 21" stroke="#a56e43" stroke-width="8"/><path d="M26 17l19-12 18 19-17 19-17-8z" fill="#95a8a5"/><path d="M34 20l14-9 10 12-13 11z" fill="#c1d1c8"/><path d="M29 21c4-5 9-8 13-8" fill="none" stroke="#e5f4df" stroke-width="3"/><path d="M51 28c4 0 8 3 10 6l-8 8c-2-4-4-8-8-9z" fill="#84cf96"/><path d="M23 38l7-5M20 45l5-5" stroke="#6d4730" stroke-width="2"/></g><circle cx="41" cy="26" r="2.2" fill="#6d7e7b"/></svg>`,
    thorn_dagger: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M14 53L45 15l7 14-31 30z" fill="#d6f6e2"/><path d="M21 43L47 16" stroke="#fcffed" stroke-width="2.5"/><path d="M23 46L41 24" stroke="#72e5a0" stroke-width="3"/><path d="M18 45l-8 2 7 6 7-3M43 13l6 8-7 0" fill="#d381ce"/><path d="M14 53l-5 5 9-2" fill="#9f62d0"/></g><path d="M43 16l5 10-11-3z" fill="#ff7497" stroke="none"/><circle cx="38" cy="31" r="1.8" fill="#7edda2"/></svg>`,
    long_spear: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M8 58L47 15" stroke="#aa7444" stroke-width="6"/><path d="M44 17L58 5 56 23 48 26z" fill="#b9f2c9"/><path d="M44 18L57 6" stroke="#f2ffe0" stroke-width="2.5"/><path d="M40 22c8 1 11 6 11 12" fill="none" stroke="#ffb55d" stroke-width="4"/><path d="M20 43l-7-2 4 7z" fill="#69d59b"/><path d="M15 51l-6 5 7 2z" fill="#69d59b"/></g><circle cx="49" cy="18" r="2.2" fill="#ffe278"/></svg>`,
    leaf_blade: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M33 7c16 3 24 15 20 28-3 10-13 15-23 12-5-2-6-8-1-10 9-3 13-11 8-19-3-4-3-8-4-11z" fill="#78e9a5"/><path d="M31 55c-14-3-22-13-20-25 2-9 11-15 20-12 5 2 6 8 1 10-7 3-11 11-6 18 3 4 4 7 5 9z" fill="#d5e866"/><path d="M44 13c7 5 10 12 9 20M17 49c-1-6 2-13 6-17" fill="none" stroke="#f0ffdd" stroke-width="2.5"/></g><circle cx="32" cy="31" r="4.5" fill="#ffd464"/><path d="M8 24l6-4M51 49l6-5M55 29l4 2" fill="none" stroke="#bff7d4" stroke-width="2.5" stroke-linecap="round"/></svg>`
    ,
    orbit_blades: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><ellipse cx="32" cy="32" rx="24" ry="17" fill="none" stroke="rgba(157,238,255,.45)" stroke-width="2.5" stroke-dasharray="4 5"/><path d="M31 5c11 2 18 10 18 20-6-5-13-5-19 0-6-5-12-5-18 0 0-10 8-18 19-20z" fill="#90eeff"/><path d="M31 59c-11-2-18-10-18-20 6 5 13 5 19 0 6 5 12 5 18 0 0 10-8 18-19 20z" fill="#b5a4ff"/><circle cx="32" cy="32" r="6" fill="#ffd76a"/><path d="M32 20v24M20 32h24" stroke="#ffffff" stroke-width="2" opacity=".65"/></g></svg>`,
    flame_bell: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M32 13c7 0 12 8 12 18v8l6 7H14l6-7v-8c0-10 5-18 12-18z" fill="#ffbd67"/><path d="M24 46h16" stroke="#9d4d2d" stroke-width="4"/><circle cx="32" cy="54" r="4" fill="#ffe27a"/><path d="M20 28c4-6 9-8 15-7" fill="none" stroke="#ffe8b6" stroke-width="2.5"/><path d="M32 1c7 5 9 10 6 15-2-4-5-6-8-7-2 4-2 7 1 11-7-3-9-11 1-19z" fill="#ff7b62"/></g><circle cx="14" cy="19" r="2.4" fill="#ffe27a"/><circle cx="51" cy="21" r="1.8" fill="#ffe27a"/></svg>`,
    spore_mortar: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M15 51c0-14 10-29 27-34l12 20C43 45 31 49 23 55z" fill="#c9a4f0"/><path d="M39 18l17 18-9 8-16-17z" fill="#6ed3c7"/><ellipse cx="48" cy="38" rx="10" ry="6" transform="rotate(38 48 38)" fill="#4e3a68"/><path d="M18 53l-7 5 8 3z" fill="#7f689d"/></g><circle cx="56" cy="18" r="5" fill="#b8f17a"/><circle cx="50" cy="10" r="3" fill="#e5ffa3"/><circle cx="59" cy="7" r="2.2" fill="#b8f17a"/><circle cx="44" cy="14" r="1.6" fill="#d4ffae"/></svg>`,
    aurora_bow: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M14 9c28 3 41 22 37 48" fill="none" stroke="#b9824c" stroke-width="6"/><path d="M15 14C7 28 13 43 26 53" fill="none" stroke="#e7ffde" stroke-width="2.5"/><path d="M18 13L50 51" stroke="#9df3ff" stroke-width="3"/><path d="M49 51l9 2-6-8" fill="#cba3ff" stroke-width="2.2"/><path d="M26 20c7-7 17-10 27-8-4 5-9 8-17 10 6 1 11 0 17-2-5 8-14 11-24 8" fill="#8ef3d1" stroke="none" opacity=".9"/></g><circle cx="53" cy="52" r="3" fill="#ffe27a"/></svg>`,
    void_orb: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><circle cx="32" cy="33" r="18" fill="#312058"/><circle cx="32" cy="33" r="11" fill="#8e6df1"/><circle cx="32" cy="33" r="4" fill="#fff1b0" stroke="none"/><ellipse cx="32" cy="33" rx="27" ry="11" fill="none" stroke="#cf9cff" stroke-width="3" transform="rotate(-24 32 33)"/><ellipse cx="32" cy="33" rx="25" ry="9" fill="none" stroke="#7be7ff" stroke-width="2" transform="rotate(32 32 33)"/></g><path d="M11 14l3 5 5 2-4 4 1 6-5-3-6 3 1-6-4-4 6-2z" fill="#ffe27a"/><circle cx="55" cy="10" r="2" fill="#b8f4ff"/></svg>`,
    snare_seed: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><ellipse cx="32" cy="39" rx="15" ry="18" fill="#b6e878"/><path d="M32 22c0-9 5-14 12-17-1 8-4 13-12 17z" fill="#79d69e"/><path d="M28 25c-7-4-12-2-16 3 7 3 13 2 16-3z" fill="#d6e970"/><path d="M20 39c4 5 8 6 13 3M42 45c-8 8-16 8-23 2" fill="none" stroke="#da9a59" stroke-width="3"/></g><circle cx="26" cy="38" r="2.2" fill="#6c4621"/><path d="M19 18c3 6 8 9 14 9M43 22c-4 4-8 6-13 6" fill="none" stroke="#8ee6a4" stroke-width="2.5" stroke-linecap="round"/><path d="M49 49l5 1-2 5-5-2z" fill="#9ce6ae"/></svg>`
  };

  // v2.5 六把新武器图标
  Object.assign(B.WEAPON_ICONS, {
    star_scatter: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M9 34c7-10 26-15 42-7l5 12-10 10c-16 4-31 2-38-5z" fill="#f59dbb"/><path d="M48 29l13-4-2 11-9 5z" fill="#ffe4c0"/><circle cx="22" cy="35" r="5" fill="#642651"/><path d="M24 43l-2 12 8-2 2-11z" fill="#ad557d"/><path d="M13 34c6-5 16-8 27-7" fill="none" stroke="#fff0da" stroke-width="2.5"/></g><path d="M52 10l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#ffe27a"/><path d="M59 28l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z" fill="#ffe27a"/><circle cx="47" cy="48" r="1.8" fill="#ffe27a"/></svg>`,
    gale_whip: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M12 55c11-4 22-8 17-18-4-8-3-19 16-24 7-2 10 2 12 6" fill="none" stroke="#9be58d" stroke-width="6"/><path d="M45 14c10-3 15 4 12 11-2 5-8 8-14 6" fill="none" stroke="#d9ffc0" stroke-width="3"/><path d="M34 24l-6-7-1 10 M26 34l9 4-8 4 M45 10l4-6 M53 13l6-2" fill="none" stroke="#3d8f69" stroke-width="2.6"/><path d="M11 55l-4 4 8-1z" fill="#a1653e"/></g><path d="M48 38c5 2 10 0 13-5M38 40c2 4 6 6 11 5" fill="none" stroke="#b9ffce" stroke-width="2.2" opacity=".8"/></svg>`,
    thunder_staff: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M14 57L38 20" stroke="#a76d43" stroke-width="7"/><path d="M37 22c-8-4-6-14 1-18 4 5 4 10 1 14" fill="#9fdf8e"/><path d="M29 11l-8-5M25 20l-10 1M46 11l7-5M49 20l10 1" fill="none" stroke="#ffe680" stroke-width="2.6"/></g><path d="M45 9l-12 19h10l-8 18 19-25h-11l8-12z" fill="#ffe36b" stroke="#68460c" stroke-width="1.8" stroke-linejoin="round"/><circle cx="49" cy="48" r="2.2" fill="#ffe47a"/><circle cx="16" cy="33" r="2" fill="#b6f59e"/></svg>`,
    amber_hive: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M14 25l16-9 20 11-1 23-17 9-19-11z" fill="#e9a94e"/><path d="M14 25l19 10 16-8M33 35v24M21 32l1 17 11 6 12-9 1-18M27 26l6 10 9-5" fill="none" stroke="#8c4d23" stroke-width="2.2"/><path d="M32 7l5 5 7-2M52 14l4 4" fill="none" stroke="#ffe28a" stroke-width="2.2"/></g><ellipse cx="33" cy="30" rx="5" ry="3.6" fill="#ffe58a" stroke="#5e3a1a" stroke-width="1.8"/><path d="M28 29l-5-3 5 5M38 29l5-3-5 5" fill="rgba(255,240,180,.7)"/><circle cx="8" cy="46" r="2.2" fill="#ffd76e"/><circle cx="56" cy="42" r="1.9" fill="#ffe28a"/></svg>`,
    star_fern_ballista: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M12 52L52 13" stroke="#a77245" stroke-width="7"/><path d="M22 30c8-20 26-25 40-14" fill="none" stroke="#7ad69c" stroke-width="6"/><path d="M22 30c9 11 19 14 28 11" fill="none" stroke="#a6ef9e" stroke-width="3"/><path d="M41 15l-2 15-8-7" fill="#c8f4a1"/><path d="M25 25l-8 2 5 8 8-3z" fill="#5c9d7d"/><path d="M22 44l-8 10M29 47l-3 9" ${stroke}/></g><path d="M54 10l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#ffe47f"/><circle cx="15" cy="27" r="2.2" fill="#9cf3b4"/></svg>`,
    mirror_shield: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M32 6l20 8v19c0 13-10 21-20 26-10-5-20-13-20-26V14z" fill="#81d9de"/><path d="M32 12l14 6v15c0 9-7 15-14 19-7-4-14-10-14-19V18z" fill="#c4f2ee" opacity=".72"/><path d="M22 18l20 28M42 18L22 46" fill="none" stroke="#f6ffff" stroke-width="3"/><path d="M15 31l-4 1 4 2M49 31l4 1-4 2" fill="#ffe37f"/></g><path d="M23 25l3-3 3 3-3 3z" fill="#ffffff"/><circle cx="32" cy="39" r="2.5" fill="#ffd76a"/></svg>`
  });

  // v4.0 新武器图标
  Object.assign(B.WEAPON_ICONS, {
    lotus_arc: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M13 51C20 24 42 12 57 15" fill="none" stroke="#b9844e" stroke-width="6"/><path d="M13 51L56 16" stroke="#e8ffdc" stroke-width="2.5"/><path d="M32 44c-12-3-19-13-18-22 7 2 15 8 18 22z" fill="#ffd5e2"/><path d="M33 43c1-12 8-21 17-25 1 8-3 19-17 25z" fill="#8ae9c0"/><path d="M31 46c-5 4-12 4-16 1 4-4 10-5 16-1z" fill="#c9f69d"/></g><circle cx="39" cy="26" r="3" fill="#ffe78a"/><path d="M51 48l3 3M46 52l3 3" stroke="#a8f5d9" stroke-width="2.5" stroke-linecap="round"/></svg>`,
    bamboo_repeater: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M14 24l34-9 7 12-34 15z" fill="#74d397"/><path d="M20 21v16M30 18v16M41 15v20" stroke="#d9ffb5" stroke-width="2.4"/><path d="M49 19l10-5-2 8-7 4z" fill="#e8ffb0"/><path d="M33 43l3 14M25 41l-4 10M43 42l5 11" stroke="#b9854b" stroke-width="3.5"/><path d="M27 38c0-8 5-14 12-16" fill="none" stroke="#a6f5a6" stroke-width="2.5"/></g><circle cx="52" cy="35" r="2.3" fill="#ffe27b"/></svg>`,
    mycelium_mine: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><circle cx="32" cy="36" r="17" fill="#ba9be8"/><path d="M32 19v-8M23 22l-6-7M41 22l6-7M15 36h-6M49 36h6M20 47l-6 5M44 47l6 5M27 53l-3 6M37 53l3 6" stroke="#d6ffbb" stroke-width="3"/><circle cx="26" cy="33" r="4" fill="#6b4b9e"/><circle cx="38" cy="33" r="4" fill="#6b4b9e"/><path d="M25 43c4 3 10 3 14 0" fill="none" stroke="#4e326f" stroke-width="2.5"/></g><circle cx="17" cy="16" r="2.2" fill="#ffe27a"/></svg>`,
    amber_cocoon: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M32 6c13 0 21 10 21 24 0 16-9 28-21 28S11 46 11 30C11 16 19 6 32 6z" fill="#e9aa48"/><path d="M23 17c7-4 15-3 20 2" fill="none" stroke="#ffe8a4" stroke-width="3"/><path d="M25 27c4-5 10-5 14 0v14c-4 5-10 5-14 0z" fill="#8a5b2e" opacity=".75"/><circle cx="27" cy="32" r="1.8" fill="#ffe590"/><circle cx="37" cy="32" r="1.8" fill="#ffe590"/><path d="M32 25v-7M26 27l-6-6M38 27l6-6" stroke="#a36c2e" stroke-width="2.5"/></g><path d="M51 12l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#ffe27a"/></svg>`,
    tumble_seed: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><circle cx="34" cy="36" r="16" fill="#c6e56e"/><path d="M26 31c2-9 10-14 19-11-1 7-7 13-19 11z" fill="#7bd599"/><path d="M20 40l-8 1M17 32l-6-3M49 46l7 3" stroke="#d4ffae" stroke-width="2.5"/><path d="M25 42c5 5 12 6 18 2M21 26c5-7 12-10 20-10" fill="none" stroke="#fdffd9" stroke-width="2.4"/></g><path d="M11 49l3 2M9 42l4 1" stroke="#a6f5d1" stroke-width="2.4" stroke-linecap="round"/><circle cx="51" cy="22" r="2" fill="#ffe27b"/></svg>`,
    echo_shell: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M14 27c0-11 10-19 22-19 13 0 22 8 22 19 0 8-5 15-14 20l-4 12H22l-2-13c-4-5-6-11-6-19z" fill="#8fe3dc"/><path d="M22 28c0-8 7-14 15-14s14 5 14 14c0 7-5 12-14 16-8-4-15-9-15-16z" fill="#cdf5ea"/><path d="M30 30c0-4 4-8 8-8s6 3 6 8c0 4-3 7-8 9-4-2-6-5-6-9z" fill="#4aa6a4"/><path d="M8 19c-3 5-3 11 0 17M5 15c-5 8-5 19 0 27" fill="none" stroke="#ffe48a" stroke-width="2.3"/></g></svg>`,
    golden_dew: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M15 27c0-7 6-11 15-11h11c7 0 11 5 11 11v16c0 5-4 8-10 8H25c-6 0-10-3-10-8z" fill="#e7bd53"/><path d="M51 32l11-9 2 7-12 8z" fill="#ffe58b"/><path d="M38 15c0-8 9-10 13-3l3 6c-7 3-13 2-16-3z" fill="#8fe39d"/><path d="M25 32c5-3 11-2 15 2" fill="none" stroke="#fff3b6" stroke-width="2.5"/></g><path d="M54 44c5 6 7 9 7 12a7 7 0 0 1-14 0c0-3 2-6 7-12z" fill="#9cecff" stroke="#061713" stroke-width="2"/><circle cx="17" cy="17" r="2" fill="#fff0a2"/></svg>`,
    bronze_gong: `<svg viewBox="0 0 64 64" aria-hidden="true">${shadow}<g ${stroke}><path d="M13 12l10 4M51 12l-10 4" stroke="#a56d3d" stroke-width="6"/><path d="M17 17c0-5 6-8 15-8s15 3 15 8l5 28c-7 7-13 10-20 10s-13-3-20-10z" fill="#cfa25a"/><path d="M30 22c-4 0-7 4-7 10s3 12 9 12 9-6 9-12-3-10-9-10z" fill="#75502e"/><circle cx="32" cy="34" r="4" fill="#ffd36c"/><path d="M22 44c6 4 14 4 20 0" fill="none" stroke="#ffe6a2" stroke-width="2.4"/></g><path d="M50 24c5 5 5 14 0 19M55 19c8 8 8 21 0 29" fill="none" stroke="#ffe494" stroke-width="2.5"/><circle cx="10" cy="34" r="2.2" fill="#ffe494"/></svg>`
  });

  /* ---------------- 武器 ---------------- */
  B.WEAPONS = [
    {
      id: 'star_gun', name: '星弹枪', type: 'ranged', tag: '速射', color: '#76f1bd',
      desc: '轻巧的连发星弹，会自动追踪最近的敌人并贯穿目标。传说Ⅳ时一次射出两发。',
      dmg: 10, cd: 0.45, range: 500, crit: 3, knockback: 12, count: 1,
      sfx: 'shoot_gun', rankHint: '稳定输出'
    },
    {
      id: 'sling_shot', name: '松果弹弓', type: 'ranged', tag: '弹射', color: '#ffd166',
      desc: '沉重的松果砸中敌人后会弹向附近目标，越升级弹射次数越多。',
      dmg: 15, cd: 0.74, range: 430, crit: 5, knockback: 40, count: 1,
      sfx: 'shoot_sling', rankHint: '弹射清场'
    },
    {
      id: 'fire_staff', name: '萤火法杖', type: 'ranged', tag: '追踪·范围', color: '#ffe276',
      desc: '放飞一团缓慢追踪的萤火，命中时在小范围内炸开。',
      dmg: 18, cd: 0.92, range: 540, crit: 6, knockback: 12, count: 1,
      sfx: 'shoot_staff', rankHint: '自动追踪'
    },
    {
      id: 'spore_spray', name: '孢雾喷射', type: 'ranged', tag: '近战速射', color: '#9fe876',
      desc: '朝最近的敌人喷出一束孢雾，距离短，但贴脸时伤害惊人。',
      dmg: 5, cd: 0.36, range: 245, crit: 2, knockback: 6, count: 4,
      sfx: 'shoot_spray', rankHint: '近身压制'
    },
    {
      id: 'frost_needle', name: '霜晶飞针', type: 'ranged', tag: '穿透·减速', color: '#93eaff',
      desc: '极快的冰晶飞针可以贯穿多个敌人，并让它们短暂减速。',
      dmg: 12, cd: 0.58, range: 620, crit: 8, knockback: 10, count: 1,
      sfx: 'shoot_frost', rankHint: '穿透控场'
    },
    {
      id: 'thunder_crossbow', name: '雷鸣弩', type: 'ranged', tag: '连锁闪电', color: '#ffe36b',
      desc: '命中目标后召来闪电，在附近敌人之间跳跃。',
      dmg: 22, cd: 1.05, range: 540, crit: 5, knockback: 25, count: 1,
      sfx: 'shoot_thunder', rankHint: '连锁爆发'
    },
    {
      id: 'seed_bomb', name: '爆裂果', type: 'ranged', tag: '爆炸·范围', color: '#ffa65c',
      desc: '把熟透的爆裂果抛向敌群，落地时炸伤一片。',
      dmg: 22, cd: 1.25, range: 460, crit: 5, knockback: 80, count: 1,
      sfx: 'shoot_bomb', rankHint: '范围爆破'
    },
    {
      id: 'thorn_axe', name: '棘轮斧', type: 'melee', tag: '扇形横扫', color: '#93ee9d',
      desc: '挥出一记大范围横扫，同时劈中身前的所有敌人。',
      dmg: 16, cd: 0.62, range: 136, crit: 8, knockback: 45, count: 1,
      sfx: 'slash', rankHint: '近战横扫'
    },
    {
      id: 'stone_hammer', name: '岩壳重锤', type: 'melee', tag: '重击·眩晕', color: '#b7c9c5',
      desc: '缓慢而沉重的一锤，击退并眩晕范围内的敌人。',
      dmg: 34, cd: 1.25, range: 132, crit: 3, knockback: 175, count: 1,
      sfx: 'hammer', rankHint: '重击控制'
    },
    {
      id: 'thorn_dagger', name: '荆棘短匕', type: 'melee', tag: '高速·流血', color: '#ff8fac',
      desc: '出手极快，暴击率高，并会让命中的敌人持续流血。',
      dmg: 8, cd: 0.28, range: 108, crit: 16, knockback: 10, count: 1,
      sfx: 'stab', rankHint: '高频暴击'
    },
    {
      id: 'long_spear', name: '长青长枪', type: 'melee', tag: '直线贯穿', color: '#c2efb6',
      desc: '向目标方向笔直刺出，贯穿路径上的所有敌人。',
      dmg: 20, cd: 0.78, range: 235, crit: 10, knockback: 55, count: 1,
      sfx: 'spear', rankHint: '直线贯穿'
    },
    {
      id: 'leaf_blade', name: '回旋叶刃', type: 'ranged', tag: '回旋切割', color: '#ccef78',
      desc: '旋转的叶刃飞出后会折返，沿途切割两次。',
      dmg: 15, cd: 0.9, range: 430, crit: 8, knockback: 20, count: 1,
      sfx: 'boomerang', rankHint: '往返切割'
    },
    {
      id: 'orbit_blades', name: '星环刃', type: 'orbit', tag: '环绕切割', color: '#9deeff',
      desc: '召来星环刃绕身旋转，持续切割贴近的敌人。品质越高，刃数与轨道越大。',
      dmg: 9, cd: 0.42, range: 84, crit: 5, knockback: 26, count: 2,
      sfx: 'orbit', rankHint: '无死角护身'
    },
    {
      id: 'flame_bell', name: '炎铃', type: 'aura', tag: '灼烧光环', color: '#ffb15c',
      desc: '摇响古铃，灼伤身周的所有敌人，并让他们持续燃烧。',
      dmg: 13, cd: 1.05, range: 124, crit: 4, knockback: 50, count: 1,
      sfx: 'bell', rankHint: '近身灼烧'
    },
    {
      id: 'spore_mortar', name: '孢云迫击炮', type: 'ranged', tag: '毒云持续伤害', color: '#b8e676',
      desc: '抛射孢子弹，落点炸开并留下一片毒云，持续侵蚀并减速其中的敌人。',
      dmg: 15, cd: 1.85, range: 480, crit: 4, knockback: 45, count: 1,
      sfx: 'shoot_mortar', rankHint: '区域封锁'
    },
    {
      id: 'aurora_bow', name: '极光长弓', type: 'ranged', tag: '贯穿·远射·减速', color: '#94f0e2',
      desc: '射出一道贯穿敌人的极光箭，飞行越远伤害越高，并让命中的敌人减速。',
      dmg: 30, cd: 1.38, range: 680, crit: 10, knockback: 32, count: 1,
      sfx: 'shoot_bow', rankHint: '远程狙击'
    },
    {
      id: 'void_orb', name: '星渊魔球', type: 'ranged', tag: '牵引聚怪·范围', color: '#b599ff',
      desc: '向敌群掷出缓慢的星渊魔球，在落点把附近敌人牵引到中心并炸开。',
      dmg: 16, cd: 1.65, range: 500, crit: 4, knockback: 110, count: 1,
      sfx: 'shoot_void', rankHint: '聚怪控场'
    },
    {
      id: 'snare_seed', name: '缠藤种', type: 'ranged', tag: '定身陷阱', color: '#a9ed85',
      desc: '把缠藤种抛向敌人，落地后藤蔓破土而出，将范围内的敌人短暂定住。',
      dmg: 18, cd: 1.95, range: 390, crit: 3, knockback: 20, count: 1,
      sfx: 'shoot_snare', rankHint: '群体定身'
    },
    {
      id: 'star_scatter', name: '碎星霰炮', type: 'ranged', tag: '扇形·近距爆发', color: '#ffa5c0',
      desc: '一口气喷出五枚碎星，近距离覆盖扇形区域；品质越高，弹丸越多。',
      dmg: 8, cd: 1.05, range: 310, crit: 4, knockback: 28, count: 5,
      sfx: 'shoot_spray', rankHint: '近距扇形爆发'
    },
    {
      id: 'gale_whip', name: '荆风长鞭', type: 'melee', tag: '中距·流血', color: '#bde98b',
      desc: '甩出一条带刺长鞭横扫中距离的敌人，并让它们持续流血。',
      dmg: 22, cd: 0.9, range: 240, crit: 8, knockback: 50, count: 1,
      sfx: 'slash', rankHint: '中距横扫'
    },
    {
      id: 'thunder_staff', name: '落雷木杖', type: 'ranged', tag: '延迟雷击·范围', color: '#ffe278',
      desc: '在敌人头顶召来落雷，短暂延迟后炸开；传说品质会同时劈下两束。',
      dmg: 68, cd: 2.6, range: 480, crit: 6, knockback: 35, count: 1,
      sfx: 'shoot_thunder', rankHint: '延迟落雷'
    },
    {
      id: 'amber_hive', name: '琥珀蜂巢', type: 'ranged', tag: '追踪蜂群·小范围', color: '#ffc76e',
      desc: '放出琥珀色的追踪蜂群，蜂群会分头追向不同敌人并叮出小范围爆炸。',
      dmg: 9, cd: 1.25, range: 400, crit: 3, knockback: 10, count: 3,
      sfx: 'shoot_staff', rankHint: '追踪蜂群'
    },
    {
      id: 'star_fern_ballista', name: '星蕨弩炮', type: 'ranged', tag: '重箭·贯穿', color: '#8de7b2',
      desc: '弩炮吐出一根高速星蕨重箭，贯穿一条直线上的多个敌人。',
      dmg: 24, cd: 1.35, range: 620, crit: 9, knockback: 70, count: 1,
      sfx: 'shoot_bow', rankHint: '远程贯穿'
    },
    {
      id: 'mirror_shield', name: '镜棱短盾', type: 'melee', tag: '盾击·格挡', color: '#9ee9ea',
      desc: '用镜棱短盾猛击身前的敌人；盾牌在武器栏中时，还能削弱敌方弹幕伤害。',
      dmg: 26, cd: 1.35, range: 150, crit: 6, knockback: 100, count: 1,
      sfx: 'hammer', rankHint: '盾击格挡'
    },
    {
      id: 'lotus_arc', name: '莲丝弓', type: 'ranged', tag: '连丝·传导', color: '#8ee8ca',
      desc: '莲丝箭命中后会把目标与附近的另一名敌人连在一起，一端受伤，另一端也逃不掉。',
      dmg: 13, cd: 0.8, range: 520, crit: 5, knockback: 15, count: 1,
      sfx: 'shoot_bow', rankHint: '连丝传导'
    },
    {
      id: 'bamboo_repeater', name: '竹节速射筒', type: 'ranged', tag: '节拍·连射', color: '#b7ed82',
      desc: '轻巧竹筒连发笋弹；每第 3 次开火会追加一簇穿透笋箭，越打越有节奏。',
      dmg: 8, cd: 0.42, range: 460, crit: 2, knockback: 8, count: 1,
      sfx: 'shoot_gun', rankHint: '三连节拍'
    },
    {
      id: 'mycelium_mine', name: '孢丝地雷', type: 'ranged', tag: '陷阱·减速', color: '#c29ef0',
      desc: '把一枚孢丝雷丢在敌人脚边，等它靠近才炸开；爆炸后的菌雾会拖慢整片敌群。',
      dmg: 30, cd: 2.0, range: 380, crit: 4, knockback: 80, count: 1,
      sfx: 'click', rankHint: '预判陷阱'
    },
    {
      id: 'amber_cocoon', name: '琥珀封茧', type: 'ranged', tag: '封茧·易伤', color: '#ffd07a',
      desc: '喷出一枚琥珀弹，把目标封在树脂里一瞬间；茧中的敌人更脆弱，破茧时碎片还会划伤周围。',
      dmg: 14, cd: 1.7, range: 500, crit: 5, knockback: 0, count: 1,
      sfx: 'shoot_gun', rankHint: '单体控制'
    },
    {
      id: 'tumble_seed', name: '风滚籽', type: 'ranged', tag: '成长·穿透', color: '#cde66a',
      desc: '沿直线滚出的孢籽，每穿过一个敌人就更大更痛；滚到尽头或撞上掩体时炸开。',
      dmg: 18, cd: 1.3, range: 520, crit: 4, knockback: 35, count: 1,
      sfx: 'shoot_bomb', rankHint: '滚动叠伤'
    },
    {
      id: 'echo_shell', name: '回声贝', type: 'ranged', tag: '回声·延迟', color: '#8fe4de',
      desc: '贝壳弹在目标身上留下回响，1.2 秒后同一处再次震响；回响不重复触发其它效果。',
      dmg: 12, cd: 0.95, range: 500, crit: 4, knockback: 10, count: 1,
      sfx: 'shoot_gun', rankHint: '延迟复现'
    },
    {
      id: 'golden_dew', name: '金露喷壶', type: 'ranged', tag: '水雾·续航', color: '#ffe293',
      desc: '朝敌人脚下泼出一团金露雾：雾会持续侵蚀并减速敌人，而你站在雾里会慢慢回复生命。',
      dmg: 10, cd: 1.5, range: 310, crit: 0, knockback: 0, count: 1,
      sfx: 'shoot_spray', rankHint: '区域续航'
    },
    {
      id: 'bronze_gong', name: '铜钲螺', type: 'aura', tag: '音波·蓄韵', color: '#ffd582',
      desc: '摇响铜钲螺，音波震伤周围敌人；每击杀 4 名敌人，下一声音波会变成更大的音爆。',
      dmg: 8, cd: 1.6, range: 240, crit: 0, knockback: 90, count: 1,
      sfx: 'bell', rankHint: '音韵爆发'
    }
  ];

  /* ---------------- v4.5 武器流派特质（8 派 × 4 把，按不同基础武器种类计数，2/4 件羁绊） ---------------- */
  B.WEAPON_SCHOOLS = {
    blade: { name: '锋刃', glyph: '刃', color: '#ff9db0', two: '暴击率 +5%', four: '暴击命中触发 60% 攻击的刃风（0.8 秒冷却）' },
    blunt: { name: '重击', glyph: '锤', color: '#b7c9c5', two: '击退距离与眩晕时长 +15%', four: '对受控目标伤害 +15%，强击回盾 2（1 秒冷却）' },
    rapid: { name: '速射', glyph: '速', color: '#76f1bd', two: '攻击速度 +8%', four: '对同一目标第 6 次命中追加 60% 伤害小弹（同目标 2 秒冷却）' },
    element: { name: '元素', glyph: '元', color: '#ffe276', two: '对燃烧/减速/眩晕目标伤害 +10%', four: '元素异常伤害 +15%，命中异常目标触发小范围余焰（2 秒冷却）' },
    trick: { name: '诡兵', glyph: '诡', color: '#8ee8ca', two: '诡兵武器伤害 +10%', four: '命中施加 2 秒破绽，诡兵对其伤害 +12%' },
    blast: { name: '爆破', glyph: '爆', color: '#ffa65c', two: '爆破武器范围伤害 +10%', four: '爆破命中引发 70 范围余波（2.5 秒冷却）' },
    control: { name: '控场', glyph: '缚', color: '#93eaff', two: '眩晕时长 +20%', four: '对受控目标伤害 +15%（与凝脂合计最多 +25%）' },
    spirit: { name: '灵息', glyph: '灵', color: '#b5f3a8', two: '治疗与主动护盾效果 +25%', four: '专属主动技能冷却 -15%' }
  };
  const WEAPON_SCHOOL_BY_ID = {
    thorn_axe: 'blade', thorn_dagger: 'blade', long_spear: 'blade', gale_whip: 'blade',
    stone_hammer: 'blunt', sling_shot: 'blunt', mirror_shield: 'blunt', star_fern_ballista: 'blunt',
    star_gun: 'rapid', spore_spray: 'rapid', star_scatter: 'rapid', bamboo_repeater: 'rapid',
    fire_staff: 'element', thunder_crossbow: 'element', flame_bell: 'element', thunder_staff: 'element',
    leaf_blade: 'trick', orbit_blades: 'trick', lotus_arc: 'trick', echo_shell: 'trick',
    seed_bomb: 'blast', spore_mortar: 'blast', amber_hive: 'blast', tumble_seed: 'blast',
    frost_needle: 'control', snare_seed: 'control', mycelium_mine: 'control', amber_cocoon: 'control',
    aurora_bow: 'spirit', void_orb: 'spirit', golden_dew: 'spirit', bronze_gong: 'spirit'
  };
  B.WEAPONS.forEach(w => { w.school = WEAPON_SCHOOL_BY_ID[w.id] || 'blade'; });
  B.weaponSchoolCounts = function (inventory) {
    const seen = new Set(), counts = {};
    for (const w of (inventory || [])) {
      if (!w || seen.has(w.id)) continue;
      seen.add(w.id);
      const def = B.WEAPON_BY_ID[w.id];
      if (def && def.school) counts[def.school] = (counts[def.school] || 0) + 1;
    }
    return counts;
  };
  B.weaponSchoolTier = function (count) { return count >= 4 ? 4 : (count >= 2 ? 2 : 0); };

  B.weaponNumbers = function (w, tier) {
    const dm = B.WEAPON_TIER_DMG[tier] || 1;
    const cm = B.WEAPON_TIER_CD[tier] || 1;
    let count = w.count || 1;
    if ((w.id === 'star_gun' || w.id === 'fire_staff' || w.id === 'leaf_blade' || w.id === 'seed_bomb') && tier === 3) count += 1;
    if (w.id === 'spore_spray') count += tier;
    if (w.id === 'star_scatter') count += tier;
    if ((w.id === 'amber_hive' || w.id === 'thunder_staff') && tier === 3) count += 1;
    if (w.id === 'orbit_blades') count = 2 + (tier >= 2 ? 1 : 0) + (tier >= 3 ? 1 : 0);
    if ((w.id === 'spore_mortar' || w.id === 'void_orb') && tier === 3) count += 1;
    const dmg = Math.round(w.dmg * dm * 10) / 10;
    const cd = Math.round(w.cd * cm * 100) / 100;
    let range = w.range;
    if (w.id === 'thorn_axe') range += tier * 8;
    if (w.id === 'stone_hammer') range += tier * 7;
    if (w.id === 'thorn_dagger') range += tier * 4;
    if (w.id === 'long_spear') range += tier * 24;
    if (w.id === 'orbit_blades') range += tier * 8;
    if (w.id === 'flame_bell') range += tier * 10;
    if (w.id === 'gale_whip') range += tier * 14;
    if (w.id === 'mirror_shield') range += tier * 10;
    // 星环刃是持续旋转的，每秒伤害应按照“每片刃每圈命中一次”估算。
    const dps = w.id === 'orbit_blades'
      ? dmg * count * (9.2 + tier * 0.45) / (Math.PI * 2)
      : dmg * count / cd;
    return { dmg, cd, count, range, dps: Math.round(dps * 10) / 10 };
  };

  /* ---------------- 物品 ---------------- */
  B.ITEMS = [
    {"id":"leaf_charm","name":"嫩叶护符","tier":0,"glyph":"叶","color":"#60d99a","stats":{"maxHp":8,"regen":1.5},"flavor":"叶脉里还藏着晨露的凉意。","set":"growth","art":"leafCharm","contract":false},
    {"id":"pebble","name":"圆润小石","tier":0,"glyph":"石","color":"#a4b4b1","stats":{"damage":4},"flavor":"被溪水打磨了一百年的小石头。","set":"hunt","art":"pebble","contract":false},
    {"id":"feather","name":"蜂鸟绒羽","tier":0,"glyph":"羽","color":"#6ee6d1","stats":{"attackSpeed":4},"flavor":"轻得几乎没有重量。","set":"hunt","art":"feather","contract":false},
    {"id":"straw_boots","name":"草编小靴","tier":0,"glyph":"靴","color":"#e5c268","stats":{"speed":6},"flavor":"踩在苔藓上几乎没有声音。","set":"hunt","art":"boot","contract":false},
    {"id":"clover","name":"四叶草","tier":0,"glyph":"幸","color":"#a5ed75","stats":{"luck":12},"flavor":"据说找到它的人，货架都会变得更亮。","set":"fortune","art":"clover","contract":false},
    {"id":"stardust","name":"星尘香囊","tier":0,"glyph":"穗","color":"#ffd56c","stats":{"harvest":9},"flavor":"闻起来像夏夜的打谷场。","set":"fortune","art":"pouch","contract":false},
    {"id":"nut_shell","name":"果壳圆盾","tier":0,"glyph":"盾","color":"#bd8b63","stats":{"armor":4},"flavor":"虽然不大，但挡下一颗松果绰绰有余。","set":"guard","art":"acornShield","contract":false},
    {"id":"fox_tooth","name":"狐牙挂坠","tier":0,"glyph":"牙","color":"#ffb568","stats":{"crit":3},"flavor":"锋利的尖端总是指向敌人的破绽。","set":"hunt","art":"fang","contract":false},
    {"id":"guide_firefly","name":"引路流萤","tier":0,"glyph":"萤","color":"#ffe084","stats":{"pickup":25},"flavor":"它总能把散落的灵砂带回你身边。","set":"fortune","art":"lantern","contract":false},
    {"id":"sweet_berry","name":"蜜露浆果","tier":0,"glyph":"莓","color":"#ff83a7","stats":{"maxHp":15,"regen":1},"flavor":"甜得让伤口都忘记了疼。","set":"growth","art":"berries","contract":false},
    {"id":"pine_resin","name":"松脂护手","tier":0,"glyph":"脂","color":"#d69a57","stats":{"damage":2,"attackSpeed":2},"flavor":"握柄更稳了，出手也更快了。","set":"hunt","art":"glove","contract":false},
    {"id":"dew_leaf","name":"晨露嫩叶","tier":0,"glyph":"露","color":"#8cebdf","stats":{"regen":2,"maxHp":7},"flavor":"清清凉凉，神清气爽。","set":"growth","art":"dewLeaf","contract":false},
    {"id":"ember_shard","name":"淬火星屑","tier":1,"glyph":"烬","color":"#ff925b","stats":{"damage":7,"crit":2},"flavor":"余温尚存的星屑，握久了会微微发烫。","set":"arcane","art":"shard","contract":false},
    {"id":"light_mantle","name":"轻羽披肩","tier":1,"glyph":"羽","color":"#68ead5","stats":{"attackSpeed":7,"speed":3},"flavor":"风会记得每一个披着它奔跑的人。","set":"hunt","art":"cape","contract":false},
    {"id":"thorn_heart","name":"荆棘之心","tier":1,"glyph":"棘","color":"#ff8b9a","stats":{"armor":3,"damage":6},"flavor":"越疼，越要挺直了腰生长。","set":"guard","art":"thornHeart","contract":false},
    {"id":"dew_vine","name":"汲露藤","tier":1,"glyph":"藤","color":"#74df98","stats":{"lifesteal":6,"maxHp":22},"flavor":"细细的藤蔓会悄悄接住洒落的生命。","set":"growth","art":"vine","contract":false},
    {"id":"moon_watch","name":"月银怀表","tier":1,"glyph":"钟","color":"#b9d8e8","stats":{"attackSpeed":9},"flavor":"指针逆着走时，你的动作却快了一拍。","set":"arcane","art":"pocketWatch","contract":false},
    {"id":"hunter_badge","name":"猎手徽记","tier":1,"glyph":"猎","color":"#ffd36a","stats":{"crit":4,"critDmg":14},"flavor":"只有正中靶心的人才能得到它。","set":"hunt","art":"medal","contract":false},
    {"id":"honey_flask","name":"蜜露瓶","tier":1,"glyph":"蜜","color":"#ffd267","stats":{"regen":4.5,"maxHp":18},"flavor":"每一口都像在暖洋洋的午后打了个盹。","set":"growth","art":"flask","contract":false},
    {"id":"far_scope","name":"远望镜","tier":1,"glyph":"镜","color":"#7edff4","stats":{"range":12,"damage":4},"flavor":"看得更远，也就打得更准。","set":"arcane","art":"spyglass","contract":false},
    {"id":"gold_sprout","name":"金芽叶","tier":1,"glyph":"金","color":"#ffd166","stats":{"harvest":16,"luck":8},"flavor":"每片叶子都闪着小财迷的光。","set":"fortune","art":"sprout","contract":false},
    {"id":"serpent_scale","name":"羽蛇鳞","tier":1,"glyph":"鳞","color":"#73e6cf","stats":{"dodge":6,"speed":5},"flavor":"滑不留手，连风都抓不住。","set":"guard","art":"scale","contract":false},
    {"id":"sturdy_root","name":"盘根甲","tier":1,"glyph":"根","color":"#c89b6a","stats":{"maxHp":30,"armor":4},"flavor":"老树盘了几百年的根，扎实得很。","set":"guard","art":"root","contract":false},
    {"id":"molten_core","name":"熔核碎晶","tier":2,"glyph":"核","color":"#ff755c","stats":{"damage":18},"flavor":"小心，它还在轻轻跳动。","set":"arcane","art":"geode","contract":false},
    {"id":"storm_crown","name":"风暴羽冠","tier":2,"glyph":"冠","color":"#70b5ff","stats":{"attackSpeed":13,"crit":3},"flavor":"雷声是它的加冕礼。","set":"hunt","art":"stormCrown","contract":false},
    {"id":"elder_heart","name":"巨木之心","tier":2,"glyph":"木","color":"#76d795","stats":{"maxHp":55,"armor":8},"flavor":"缓慢、沉稳，仿佛能听见年轮的声音。","set":"growth","art":"trunkHeart","contract":false},
    {"id":"blood_thorn","name":"血棘藤","tier":2,"glyph":"血","color":"#ef6685","stats":{"lifesteal":6,"damage":12},"flavor":"它以伤害为食，再把生机还给你。","set":"growth","art":"briar","contract":false},
    {"id":"star_compass","name":"星轨罗盘","tier":2,"glyph":"罗","color":"#b29cff","stats":{"pickup":75,"harvest":16},"flavor":"不论灵砂落在哪里，它都能找到路。","set":"fortune","art":"compass","contract":false},
    {"id":"twin_meteor","name":"双生流星","tier":2,"glyph":"星","color":"#ff9e67","stats":{"crit":8,"critDmg":28},"flavor":"两颗星约好了一起坠落。","set":"arcane","art":"twinMeteor","contract":false},
    {"id":"hourglass","name":"时之沙漏","tier":2,"glyph":"时","color":"#ffdb79","stats":{"attackSpeed":15,"speed":5},"flavor":"沙子往下流，你的步伐却越来越快。","set":"hunt","art":"hourglass","contract":false},
    {"id":"everleaf","name":"不落之叶","tier":2,"glyph":"叶","color":"#65e6a2","stats":{"dodge":16,"maxHp":20},"flavor":"它从秋天开始就没有落下来过。","set":"guard","art":"everLeaf","contract":false},
    {"id":"cornucopia","name":"丰饶之角","tier":2,"glyph":"角","color":"#ffd062","stats":{"harvest":31,"luck":18},"flavor":"里面总有掏不完的好东西。","set":"fortune","art":"horn","contract":false},
    {"id":"mist_cloak","name":"雾隐斗篷","tier":2,"glyph":"雾","color":"#abc7df","stats":{"dodge":10,"speed":10,"armor":3},"flavor":"披上它，连影子都要找你好一会儿。","set":"guard","art":"hood","contract":false},
    {"id":"bud_crown","name":"星芽王冠","tier":3,"glyph":"王","color":"#ffd267","stats":{"maxHp":30,"damage":12,"attackSpeed":8,"luck":12},"flavor":"只有被萤野认可的芽斗士才能戴上它。","set":"growth","art":"budCrown","contract":false},
    {"id":"dawn_prism","name":"曦光棱镜","tier":3,"glyph":"曦","color":"#ffb563","stats":{"damage":22,"crit":6},"flavor":"第一缕晨光被折成了一道锋利的线。","set":"arcane","art":"prism","contract":false},
    {"id":"eternal_vine","name":"永生藤蔓","tier":3,"glyph":"生","color":"#74e899","stats":{"regen":10.5,"lifesteal":7,"maxHp":45},"flavor":"枯木逢春，伤口也会悄悄愈合。","set":"growth","art":"vineLoop","contract":false},
    {"id":"echo_heart","name":"回响之心","tier":3,"glyph":"心","color":"#68e6d2","stats":{"attackSpeed":23,"range":14},"flavor":"心跳每响一次，武器就轻快一分。","set":"hunt","art":"wingedHeart","contract":false},
    {"id":"lucky_clover","name":"幸运转运草","tier":3,"glyph":"运","color":"#b9ee70","stats":{"luck":39,"harvest":24,"crit":6},"flavor":"连风都忍不住把好运吹向你。","set":"fortune","art":"luckyClover","contract":false},
    {"id":"world_tree_seed","name":"世界树之种","tier":3,"glyph":"世","color":"#ffd36a","stats":{"maxHp":65,"armor":9,"regen":6},"flavor":"只要它还活着，萤野就永远不会荒芜。","set":"guard","art":"worldSeed","contract":false},
    {"id":"amber_marble","name":"琥珀弹珠","tier":0,"glyph":"珠","color":"#e8b65c","stats":{"damage":2,"critDmg":6},"flavor":"里面封着一粒远古的火星。","set":"arcane","art":"amberOrb","contract":false},
    {"id":"copper_coin","name":"好运铜钱","tier":0,"glyph":"钱","color":"#d9b25f","stats":{"harvest":6,"luck":4},"flavor":"正面是好运，反面也是。","set":"fortune","art":"coin","contract":false},
    {"id":"wind_chime","name":"风铃","tier":1,"glyph":"铃","color":"#77e0d1","stats":{"attackSpeed":7,"speed":3},"flavor":"风一过，脚步也轻了。","set":"hunt","art":"windChime","contract":false},
    {"id":"moss_vest","name":"苔藓背甲","tier":1,"glyph":"苔","color":"#7bd790","stats":{"maxHp":32,"regen":3},"flavor":"晒一晒太阳，它还会继续长大。","set":"growth","art":"vest","contract":false},
    {"id":"rune_lens","name":"符文镜片","tier":1,"glyph":"符","color":"#84b9ff","stats":{"range":12,"crit":3},"flavor":"透过它，敌人的破绽像星图一样展开。","set":"arcane","art":"runeLens","contract":false},
    {"id":"meteor_core","name":"星陨核","tier":2,"glyph":"陨","color":"#8a9cff","stats":{"damage":11,"critDmg":27},"flavor":"握久了，掌心会留下一小片星空。","set":"arcane","art":"meteorCore","contract":false},
    {"id":"ward_bell","name":"镇魂铃","tier":2,"glyph":"镇","color":"#b8cde0","stats":{"armor":11,"maxHp":40},"flavor":"铃声响起，所有疼痛都退后一步。","set":"guard","art":"bell","contract":false},
    {"id":"blood_vine","name":"血藤护符","tier":2,"glyph":"藤","color":"#f1708e","stats":{"lifesteal":5,"damage":10,"maxHp":15},"flavor":"每一滴血，都会长成新的护甲。","set":"growth","art":"bloodVine","contract":false},
    {"id":"prism_crown","name":"极光王冠","tier":3,"glyph":"极","color":"#9dd6ff","stats":{"damage":17,"range":17,"crit":4},"flavor":"戴上它，连远方都变得触手可及。","set":"arcane","art":"prismCrown","contract":false},
    {"id":"phoenix_down","name":"不死鸟绒","tier":3,"glyph":"凤","color":"#ffb466","stats":{"maxHp":60,"regen":8.5,"lifesteal":6},"flavor":"它并不燃烧，只是在等下一次起飞。","set":"growth","art":"flameFeather","contract":false},
    {"id":"revive_ember","name":"回生火种","tier":3,"glyph":"回","color":"#ff8f63","stats":{"maxHp":35,"regen":4},"special":"revive","specialShort":"消耗自身：致命伤害时以 40% 生命重生","flavor":"只要还有一点火星，故事就没有结束。","set":"growth","art":"emberEgg","contract":false},
    {"id":"thorn_mail","name":"荆棘王甲","tier":3,"glyph":"棘","color":"#e58ca2","stats":{"armor":11,"maxHp":45},"special":"thorns","specialShort":"受伤时释放反伤冲击波","flavor":"想拥抱它的人，都得付出一点代价。","set":"guard","art":"thornMail","contract":false},
    {"id":"blood_honey","name":"血蜜罐","tier":1,"glyph":"罐","color":"#ff7a78","stats":{"maxHp":30,"regen":4,"speed":-8},"flavor":"甜得发苦。喝一口就不想挪步，但伤口确实不疼了。","contract":true,"art":"honeyPot","set":"growth"},
    {"id":"thorn_blood_contract","name":"荆棘血契","tier":2,"glyph":"契","color":"#e76285","stats":{"damage":18,"lifesteal":4,"maxHp":-25},"flavor":"以一滴心头血落笔，换来更锋利的每一击。","contract":true,"art":"scroll","set":"growth"},
    {"id":"reverse_flute","name":"逆风短笛","tier":2,"glyph":"笛","color":"#61d9c1","stats":{"attackSpeed":18,"crit":4,"range":-25},"flavor":"逆着风也能吹响；声音越急，能触及的地方越短。","contract":true,"art":"flute","set":"hunt"},
    {"id":"glass_feather","name":"玻璃蜂鸟羽","tier":3,"glyph":"玻","color":"#b8f3ff","stats":{"attackSpeed":20,"crit":8,"critDmg":25,"maxHp":-40},"flavor":"像蜂鸟振翅时留下的残影，轻盈、锋利，也一碰就碎。","contract":true,"art":"glassFeather","set":"hunt"},
    {"id":"star_reading_book","name":"贪读星典","tier":2,"glyph":"典","color":"#a596ff","stats":{"damage":18,"range":12,"attackSpeed":-12},"flavor":"翻页越快，星图越清晰；只是施法的节奏会被书页拖慢。","contract":true,"art":"book","set":"arcane"},
    {"id":"eclipse_lens","name":"日蚀镜片","tier":3,"glyph":"蚀","color":"#ffb45b","stats":{"damage":30,"crit":6,"dodge":-12},"flavor":"能把光聚成一线，也让你忘了躲开阴影。","contract":true,"art":"eclipseLens","set":"arcane"},
    {"id":"heavy_rock_armor","name":"重岩心甲","tier":2,"glyph":"岩","color":"#b7a28a","stats":{"armor":14,"maxHp":60,"attackSpeed":-15,"speed":-8},"flavor":"每一步都像踩在山上。敌人很难破开它，你也很难追上敌人。","contract":true,"art":"stoneArmor","set":"guard"},
    {"id":"doom_beetle_shell","name":"镇厄龟甲","tier":2,"glyph":"龟","color":"#8ecdc2","stats":{"armor":12,"maxHp":60,"regen":1,"luck":-40},"flavor":"它不带来好运，只把坏运气挡在壳外。","contract":true,"art":"tortoise","set":"guard"},
    {"id":"greed_cornucopia","name":"贪婪聚宝盆","tier":2,"glyph":"贪","color":"#ffc857","stats":{"harvest":45,"luck":20,"crit":-10},"flavor":"它总能涌出更多灵砂，前提是你别指望它帮你打中要害。","contract":true,"art":"treasureBowl","set":"fortune"},
    {"id":"gold_shackles","name":"黄金镣铐","tier":3,"glyph":"镣","color":"#ffd36a","stats":{"harvest":70,"pickup":70,"speed":-12,"dodge":-10},"flavor":"沉甸甸的黄金拖慢了脚步，却也把整片萤野的财气都锁在你身边。","contract":true,"art":"shackles","set":"fortune"}
  ];

  /* ---------------- 奇物共鸣：同一套系的奇物达到 3 / 6 件时获得额外加成 ---------------- */
  B.ITEM_SETS = {
    growth: {
      id: 'growth', name: '林息', glyph: '生', color: '#7ef2a1',
      desc: '生生不息 · 回复与生命',
      tiers: [
        { count: 3, stats: { regen: 1 }, short: '再生 +1/秒' },
        { count: 6, stats: { maxHp: 30 }, short: '最大生命 +30' }
      ]
    },
    hunt: {
      id: 'hunt', name: '猎风', glyph: '风', color: '#64e6d1',
      desc: '追风逐影 · 攻速与暴击',
      tiers: [
        { count: 3, stats: { attackSpeed: 6 }, short: '攻速 +6%' },
        { count: 6, stats: { crit: 5, speed: 5 }, short: '暴击率 +5% · 移速 +5%' }
      ]
    },
    arcane: {
      id: 'arcane', name: '星辉', glyph: '星', color: '#79aaff',
      desc: '引星入体 · 攻击与射程',
      tiers: [
        { count: 3, stats: { range: 8 }, short: '射程 +8%' },
        { count: 6, stats: { damage: 10 }, short: '攻击 +10%' }
      ]
    },
    guard: {
      id: 'guard', name: '磐石', glyph: '盾', color: '#a9c4d4',
      desc: '稳如磐石 · 护甲与闪避',
      tiers: [
        { count: 3, stats: { armor: 2 }, short: '护甲 +2' },
        { count: 6, stats: { dodge: 4 }, short: '闪避 +4%' }
      ]
    },
    fortune: {
      id: 'fortune', name: '藏金', glyph: '金', color: '#ffd166',
      desc: '财源滚滚 · 收获与拾取',
      tiers: [
        { count: 3, stats: { pickup: 35 }, short: '拾取范围 +35' },
        { count: 6, stats: { harvest: 20 }, short: '收获 +20%' }
      ]
    }
  };

  B.ITEM_SET_MAP = {
    leaf_charm: 'growth',
    pebble: 'hunt',
    feather: 'hunt',
    straw_boots: 'hunt',
    clover: 'fortune',
    stardust: 'fortune',
    nut_shell: 'guard',
    fox_tooth: 'hunt',
    guide_firefly: 'fortune',
    sweet_berry: 'growth',
    pine_resin: 'hunt',
    dew_leaf: 'growth',
    ember_shard: 'arcane',
    light_mantle: 'hunt',
    thorn_heart: 'guard',
    dew_vine: 'growth',
    moon_watch: 'arcane',
    hunter_badge: 'hunt',
    honey_flask: 'growth',
    far_scope: 'arcane',
    gold_sprout: 'fortune',
    serpent_scale: 'guard',
    sturdy_root: 'guard',
    molten_core: 'arcane',
    storm_crown: 'hunt',
    elder_heart: 'growth',
    blood_thorn: 'growth',
    star_compass: 'fortune',
    twin_meteor: 'arcane',
    hourglass: 'hunt',
    everleaf: 'guard',
    cornucopia: 'fortune',
    mist_cloak: 'guard',
    bud_crown: 'growth',
    dawn_prism: 'arcane',
    eternal_vine: 'growth',
    echo_heart: 'hunt',
    lucky_clover: 'fortune',
    world_tree_seed: 'guard',
    amber_marble: 'arcane',
    copper_coin: 'fortune',
    wind_chime: 'hunt',
    moss_vest: 'growth',
    rune_lens: 'arcane',
    meteor_core: 'arcane',
    ward_bell: 'guard',
    blood_vine: 'growth',
    prism_crown: 'arcane',
    phoenix_down: 'growth',
    revive_ember: 'growth',
    thorn_mail: 'guard',
    blood_honey: 'growth',
    thorn_blood_contract: 'growth',
    reverse_flute: 'hunt',
    glass_feather: 'hunt',
    star_reading_book: 'arcane',
    eclipse_lens: 'arcane',
    heavy_rock_armor: 'guard',
    doom_beetle_shell: 'guard',
    greed_cornucopia: 'fortune',
    gold_shackles: 'fortune'
  };
  const itemLookup = {};
  for (const item of B.ITEMS) {
    item.set = B.ITEM_SET_MAP[item.id] || 'arcane';
    itemLookup[item.id] = item;
  }
  B.itemById = (id) => itemLookup[id];
  B.getSetState = function (itemIds) {
    const counts = {};
    for (const id of itemIds || []) {
      const it = itemLookup[id];
      if (it) counts[it.set] = (counts[it.set] || 0) + 1;
    }
    return Object.keys(B.ITEM_SETS).map(sid => {
      const def = B.ITEM_SETS[sid], count = counts[sid] || 0;
      const active = def.tiers.filter(t => count >= t.count);
      const next = def.tiers.find(t => count < t.count) || null;
      return { id: sid, def, count, active, next };
    });
  };

  B.itemTierDesc = function (item) {
    let text = B.statsToText(item.stats);
    if (item.specialShort) text += (text ? ' · ' : '') + item.specialShort;
    return text;
  };

  /* ---------------- 奇物预算与双刃契约（2.4） ---------------- */
  // 统一估价：用于每次平衡改动后重算奇物强度，不直接参与战斗。
  B.ITEM_WEIGHTS = {
    maxHp: 0.25, damage: 2, attackSpeed: 2, crit: 2.5, critDmg: 0.5,
    armor: 2, speed: 1.2, dodge: 1.8, lifesteal: 2, regen: 3,
    range: 0.8, pickup: 0.3, harvest: 0.8, luck: 0.6
  };
  B.ITEM_TIER_BUDGET = [
    { min: 5, max: 9, label: '普通' },
    { min: 14, max: 22, label: '精良' },
    { min: 28, max: 42, label: '稀有' },
    { min: 48, max: 68, label: '传说' }
  ];
  B.ITEM_EFFECT_SCORE = { revive_ember: 35, thorn_mail: 22 };
  B.itemStatSplits = function (stats) {
    const pos = [], neg = [];
    for (const k of B.STAT_ORDER) {
      if (!stats[k]) continue;
      (stats[k] > 0 ? pos : neg).push({ key: k, value: stats[k] });
    }
    return { pos, neg };
  };
  B.itemScore = function (item) {
    const s = B.itemStatSplits(item.stats);
    return s.pos.reduce((a, e) => a + e.value * B.ITEM_WEIGHTS[e.key], 0)
      - s.neg.reduce((a, e) => a + Math.abs(e.value) * B.ITEM_WEIGHTS[e.key], 0);
  };
  B.itemBudget = function (item) {
    const s = B.itemStatSplits(item.stats);
    const pos = s.pos.reduce((a, e) => a + e.value * B.ITEM_WEIGHTS[e.key], 0);
    const neg = s.neg.reduce((a, e) => a + Math.abs(e.value) * B.ITEM_WEIGHTS[e.key], 0);
    return { pos, neg, net: pos - neg, total: pos - neg + (B.ITEM_EFFECT_SCORE[item.id] || 0) };
  };
  B.itemBudgetCheck = function (item) {
    const b = B.itemBudget(item), band = B.ITEM_TIER_BUDGET[item.tier], splits = B.itemStatSplits(item.stats);
    if (item.contract) {
      return splits.pos.length > 0 && splits.neg.length > 0 && b.pos >= band.min && b.pos <= band.max * 1.4 + 0.01;
    }
    const total = b.net + (B.ITEM_EFFECT_SCORE[item.id] || 0);
    return total >= band.min - 0.01 && total <= band.max + 0.01;
  };

  /* ---------------- 灵光升级 ---------------- */
  B.UPGRADES = [
    { id: 'hp', name: '强健根茎', glyph: '心', color: '#ff8fa2', stat: 'maxHp', base: 8, per: 2, text: v => `最大生命 +${v}`, flavor: '把根扎得更深一点。' },
    { id: 'damage', name: '锐意生长', glyph: '刃', color: '#ffb05c', stat: 'damage', base: 5, per: 1, text: v => `攻击 +${v}%`, flavor: '每一片新叶，都是一把小小的刃。' },
    { id: 'attackSpeed', name: '疾风嫩叶', glyph: '羽', color: '#62e6d1', stat: 'attackSpeed', base: 6, per: 1, text: v => `攻速 +${v}%`, flavor: '风从叶尖掠过，动作也轻快起来。' },
    { id: 'crit', name: '星眸', glyph: '星', color: '#ffd76a', stat: 'crit', base: 3, per: 1, text: v => `暴击率 +${v}%`, flavor: '在千万道缝隙里，一眼看见破绽。' },
    { id: 'critDmg', name: '破晓一击', glyph: '芒', color: '#ff9d55', stat: 'critDmg', base: 18, per: 4, text: v => `暴击伤害 +${v}%`, flavor: '把所有的光，凝聚在一次出手里。' },
    { id: 'armor', name: '木盾', glyph: '盾', color: '#a9c4d4', stat: 'armor', base: 2, per: 1, text: v => `护甲 +${v}`, flavor: '老树的皮，比想象中更可靠。' },
    { id: 'speed', name: '轻足', glyph: '靴', color: '#89e7ff', stat: 'speed', base: 5, per: 1, text: v => `移速 +${v}%`, flavor: '再快一点，就能追上萤火。' },
    { id: 'dodge', name: '幻影步', glyph: '影', color: '#c3a8ff', stat: 'dodge', base: 4, per: 1, text: v => `闪避 +${v}%`, flavor: '像一阵风，从敌人的指缝里溜走。' },
    { id: 'lifesteal', name: '汲露', glyph: '露', color: '#ff7f9d', stat: 'lifesteal', base: 2, per: 1, text: v => `吸血 +${v}%`, flavor: '每一滴露水，都不该被浪费。' },
    { id: 'regen', name: '回春', glyph: '芽', color: '#7ef2a1', stat: 'regen', base: 1, per: 0.5, text: v => `每秒回复 +${v}`, flavor: '慢慢来，生命会自己找到出路。' },
    { id: 'range', name: '远望', glyph: '镜', color: '#8ad7ff', stat: 'range', base: 8, per: 1, text: v => `射程 +${v}%`, flavor: '站得更远，才能看清整片原野。' },
    { id: 'pickup', name: '引萤', glyph: '萤', color: '#ffe085', stat: 'pickup', base: 30, per: 4, text: v => `拾取范围 +${v}`, flavor: '流萤会替你把散落的星光带回来。' },
    { id: 'harvest', name: '丰收', glyph: '穗', color: '#ffd166', stat: 'harvest', base: 12, per: 2, text: v => `收获 +${v}%`, flavor: '这是一个值得庆祝的季节。' }
  ];

  B.upgradeValue = function (u, level) {
    const raw = u.base + Math.max(0, level - 1) * u.per;
    return Math.round(raw * 10) / 10;
  };

  /* ---------------- v2.6 灵光升级品级 ---------------- */
  B.UPGRADE_GRADES = [
    { key: 'common', label: 'Ⅰ', name: '普通', color: '#c5d5ce', mult: 1 },
    { key: 'fine', label: 'Ⅱ', name: '精良', color: '#8ff0b2', mult: 1.35 },
    { key: 'rare', label: 'Ⅲ', name: '稀有', color: '#8bd2ff', mult: 1.8 },
    { key: 'legend', label: 'Ⅳ', name: '传说', color: '#ffdb7c', mult: 2.4 }
  ];
  B.UPGRADE_GRADE_ODDS = [
    { maxPicks: 4, odds: [65, 28, 6, 1] },
    { maxPicks: 8, odds: [46, 36, 15, 3] },
    { maxPicks: 12, odds: [30, 39, 25, 6] },
    { maxPicks: Infinity, odds: [18, 34, 33, 15] }
  ];
  B.UPGRADE_CATEGORIES = [
    { id: 'offense', name: '输出', stats: ['damage', 'attackSpeed', 'crit', 'critDmg', 'range'] },
    { id: 'survival', name: '生存', stats: ['maxHp', 'armor', 'regen', 'dodge', 'lifesteal', 'speed'] },
    { id: 'utility', name: '功能', stats: ['pickup', 'harvest'] }
  ];
  // v5 平衡（手机 v3.5.0 / 电脑 v4.6.0-preview1 共用同一组表值）：
  // UPGRADE_STAT_BUDGETS 只限制升级卡的累计贡献；UPGRADE_STAT_CAPS 是所有来源加完后的最终面板硬上限。
  B.UPGRADE_STAT_BUDGETS = { damage: 80, attackSpeed: 80, crit: 30, critDmg: 100, armor: 24, dodge: 20, lifesteal: 8, regen: 5, range: 80, harvest: 50, maxHp: 80, speed: 30, pickup: 100 };
  B.UPGRADE_STAT_CAPS = { damage: 150, attackSpeed: 120, crit: 60, critDmg: 200, armor: 40, dodge: 30, lifesteal: 12, regen: 8, range: 120, harvest: 100, maxHp: 260, speed: 45, pickup: 240, luck: 60 };
  B.UPGRADE_CARD_VALUES = {
    damage: [4, 5, 6, 7], attackSpeed: [4, 5, 6, 7], crit: [1, 1.5, 2, 2.5], critDmg: [8, 10, 12, 15], range: [4, 5, 6, 7],
    maxHp: [8, 10, 12, 15], armor: [1, 1.5, 2, 2.5], speed: [3, 4, 5, 6], dodge: [1, 1.5, 2, 2.5], lifesteal: [0.5, 0.75, 1, 1.25],
    regen: [0.25, 0.5, 0.75, 1], pickup: [10, 15, 20, 25], harvest: [4, 5, 6, 8]
  };
  B.roundUpgradeValue = function (stat, value) {
    if (stat === 'regen') return Math.max(0.5, Math.round(value * 2) / 2);
    return Math.max(1, Math.round(value));
  };
  B.upgradeGradeGain = function (u, level, gradeIndex) {
    const row = B.UPGRADE_CARD_VALUES[u.stat] || [u.base, u.base, u.base, u.base];
    return B.roundUpgradeValue(u.stat, row[Math.max(0, Math.min(3, gradeIndex | 0))]);
  };
  B.rollUpgradeGrade = function (picks) {
    const row = B.UPGRADE_GRADE_ODDS.find(r => picks <= r.maxPicks) || B.UPGRADE_GRADE_ODDS[B.UPGRADE_GRADE_ODDS.length - 1];
    let roll = Math.random() * 100;
    for (let i = 0; i < row.odds.length; i++) { roll -= row.odds[i]; if (roll <= 0) return i; }
    return 0;
  };
  B.upgradeCategoryFor = function (stat) {
    return B.UPGRADE_CATEGORIES.find(c => c.stats.includes(stat)) || B.UPGRADE_CATEGORIES[0];
  };

  /* ---------------- v2.7 灵光机制 ---------------- */
  B.MECHANIC_SLOTS = 4;
  B.MECHANICS = [
    {
      id: 'echo', name: '回锋', glyph: '回', color: '#9de8c0', tag: '近战追击', flavor: '刀光未落，回声已至。',
      desc: [
        '近战命中叠 1 层回锋（3 层满）。满层后的下一次近战命中放出 180 长回波，贯穿敌人并造成 60% 基础伤害。空挥不计层。',
        '回锋 2 层即满；回波伤害提高到 90% 基础伤害，并附加 2 秒流血（每秒 20% 基础伤害）。回波不再次触发回锋。'
      ]
    },
    {
      id: 'cloudpiercer', name: '穿云', glyph: '穿', color: '#a9e9ff', tag: '远程点杀', flavor: '云层之上，总有一箭先到。',
      desc: [
        '每第 5 次远程开火追加一支穿云箭，射向射程内最远且有射界的敌人：贯穿 5 人、速度 1200，造成 160% 基础伤害。',
        '改为每第 4 次开火；贯穿 8 人；首次命中精英或首领时星爆（半径 90），额外造成 80% 基础伤害。'
      ]
    },
    {
      id: 'frostheart', name: '霜芯', glyph: '霜', color: '#b4ecff', tag: '暴击控制', flavor: '一点寒芒，封住整片夏夜。',
      desc: [
        '暴击给敌人贴 3 秒霜芯（移速 -20%）。带霜芯的敌人死亡时冰晶爆裂，对半径 90 内敌人造成 65% 基础伤害。',
        '霜芯持续 4.5 秒、减速 30%；爆裂半径 130、伤害 90% 基础伤害，并让存活敌人再减速 25% 持续 1 秒。'
      ]
    },
    {
      id: 'ember', name: '烬染', glyph: '烬', color: '#ffb36e', tag: '燃烧扩散', flavor: '火种不灭，只换一根柴。',
      desc: [
        '燃烧中的敌人死亡时，把剩余燃烧（保留 1.5–4 秒）以 70% 的燃烧 DPS 传给半径 180 内最近的 2 名敌人。',
        '传递 3 名敌人、90% 燃烧 DPS，并点燃半径 150 内最多 2 名未燃烧的敌人 2 秒（50% 原 DPS）。'
      ]
    },
    {
      id: 'backlash', name: '逆鳞', glyph: '鳞', color: '#ff9e9e', tag: '受击反击', flavor: '荆棘被折断的地方，会长出更锋利的刺。',
      desc: [
        '实际失去生命后 1 秒内，下一次武器命中必定暴击，并在自身位置释放半径 120 的荆棘冲击：80% 基础伤害。冷却 4 秒。',
        '冷却降到 3 秒；冲击半径 160、伤害 120% 基础伤害；普通敌人眩晕 0.35 秒（首领 0.1 秒）。'
      ]
    },
    {
      id: 'dash_nova', name: '踏影', glyph: '影', color: '#c6b6ff', tag: '灵闪追击', flavor: '脚边落下的影子，比风更快。',
      desc: [
        '灵闪结束时在落点释放半径 110 的斩环，造成 70% 基础伤害。',
        '斩环半径 140、伤害 100% 基础伤害；命中的敌人流血 1.2 秒（每秒 25% 基础伤害）；灵闪冷却缩短 20%。'
      ]
    },
    {
      id: 'overbloom', name: '溢光', glyph: '溢', color: '#bff6bd', tag: '治疗转护盾', flavor: '多出来的光，会替你挡下一击。',
      desc: [
        '治疗溢出量的 50% 转为辉光护膜，上限为 15% 最大生命、持续 8 秒，优先吸收伤害。',
        '溢出转化率 75%，上限提高到 25% 最大生命、持续 12 秒；护膜存在时移速 +10%。'
      ]
    },
    {
      id: 'firefly', name: '流萤脉冲', glyph: '萤', color: '#ffe08a', tag: '拾取清场', flavor: '攒够了星火，就还给整片原野。',
      desc: [
        '每拾取 12 个掉落物释放半径 150 的流萤脉冲：造成 60% 基础伤害并把全场掉落物吸到身边（1.5 秒冷却）。',
        '每 9 个掉落物即可触发；半径 200、伤害 90% 基础伤害；每次脉冲回复 2% 最大生命。'
      ]
    }
  ];
  B.MECHANIC_BY_ID = Object.fromEntries(B.MECHANICS.map(m => [m.id, m]));

  /* ---------------- 敌人 ---------------- */
  B.ENEMIES = {
    crawler: { name: '紫芽虫', hp: 24, dmg: 8, speed: 86, radius: 17, xp: 3, gold: 1, xpOrbs: 1, color: '#a35ae0' },
    hopper: { name: '赤翅蚜', hp: 16, dmg: 7, speed: 128, radius: 13, xp: 4, gold: 1, xpOrbs: 1, color: '#ff7f7b' },
    shell: { name: '铁壳菇', hp: 68, dmg: 12, speed: 56, radius: 25, xp: 7, gold: 2, xpOrbs: 2, dmgReduction: 0.18, color: '#b8a796' },
    spitter: { name: '喷孢花', hp: 38, dmg: 9, speed: 52, radius: 20, xp: 7, gold: 2, xpOrbs: 2, color: '#a779df', ranged: true },
    bomber: { name: '爆爆菇', hp: 30, dmg: 14, speed: 100, radius: 19, xp: 6, gold: 2, xpOrbs: 1, color: '#ff7059' },
    boss_crown: { name: '腐冠巨像', hp: 950, dmg: 22, speed: 62, radius: 72, xp: 80, gold: 40, xpOrbs: 1, boss: true, color: '#d65b9d', dmgReduction: 0.08 },
    boss_final: { name: '凋零之王', hp: 8500, dmg: 30, speed: 68, radius: 86, xp: 140, gold: 70, xpOrbs: 1, boss: true, color: '#e16e72', dmgReduction: 0.12 },
    guard_ram: { name: '凿垣甲虫', hp: 52, dmg: 10, speed: 54, radius: 23, xp: 6, gold: 1, xpOrbs: 2, dmgReduction: 0.12, color: '#d58b59', guardRole: 'ram' },
    guard_leaper: { name: '越垣蛾', hp: 24, dmg: 8, speed: 126, radius: 15, xp: 5, gold: 1, xpOrbs: 1, color: '#7ea4ff', guardRole: 'leaper' },
    guard_thief: { name: '窃晶虫', hp: 26, dmg: 5, speed: 138, radius: 14, xp: 4, gold: 1, xpOrbs: 1, color: '#ffd66e', guardRole: 'thief' },
    roller: { name: '滚轮蜣螂', hp: 70, dmg: 16, speed: 68, radius: 24, xp: 8, gold: 2, xpOrbs: 2, color: '#d6ac70', dmgReduction: 0.08, ability: 'roller' },
    splitter: { name: '裂芽球', hp: 46, dmg: 9, speed: 95, radius: 22, xp: 6, gold: 1, xpOrbs: 2, color: '#cf72d9', ability: 'split' },
    splitlet: { name: '小裂芽', hp: 18, dmg: 5, speed: 125, radius: 10, xp: 1, gold: 0, xpOrbs: 1, color: '#e28be0' },
    shieldbug: { name: '盾背螳螂', hp: 85, dmg: 14, speed: 64, radius: 26, xp: 10, gold: 2, xpOrbs: 2, color: '#7ad9b3', dmgReduction: 0.08, ability: 'shield' },
    shaman: { name: '孢菌巫医', hp: 60, dmg: 8, speed: 72, radius: 22, xp: 10, gold: 2, xpOrbs: 2, color: '#9ed78c', ability: 'shaman' },
    drift: { name: '雾伞灵', hp: 55, dmg: 8, speed: 46, radius: 22, xp: 8, gold: 2, xpOrbs: 2, color: '#b79cff', ranged: true, ability: 'drift' },
    moth_dancer: { name: '铃翅舞蛾', hp: 15, dmg: 7, speed: 152, radius: 12, xp: 3, gold: 1, xpOrbs: 1, color: '#ff9be6' },
    tide_skater: { name: '踏涟水黾', hp: 24, dmg: 8, speed: 138, radius: 15, xp: 4, gold: 1, xpOrbs: 1, color: '#7fe9ff' },
    briar_binder: { name: '根须缚者', hp: 42, dmg: 10, speed: 54, radius: 19, xp: 7, gold: 2, xpOrbs: 2, color: '#8de4a3', ranged: true },
    spore_abbess: { name: '孢伞巫后', hp: 60, dmg: 9, speed: 50, radius: 22, xp: 9, gold: 2, xpOrbs: 2, color: '#d3a0e8', ability: 'shaman' },
    cinder_ram: { name: '烬壳冲角', hp: 62, dmg: 15, speed: 80, radius: 24, xp: 8, gold: 2, xpOrbs: 2, dmgReduction: 0.08, color: '#ff9a64', ability: 'roller' },
    prism_lizard: { name: '棱镜蜥', hp: 55, dmg: 11, speed: 64, radius: 23, xp: 8, gold: 2, xpOrbs: 2, dmgReduction: 0.08, color: '#8ce5cf', ability: 'shield' },
    burrow_maw: { name: '潜壤钩吻', hp: 70, dmg: 16, speed: 72, radius: 24, xp: 9, gold: 2, xpOrbs: 2, color: '#d7a477', ability: 'burrow' },
    starfall_moth: { name: '星屑天蛾', hp: 46, dmg: 11, speed: 55, radius: 22, xp: 9, gold: 2, xpOrbs: 2, color: '#ffe7a1', ability: 'starfall' },
    fork_spore: { name: '三叉孢塔', hp: 64, dmg: 10, speed: 46, radius: 21, xp: 8, gold: 2, xpOrbs: 2, color: '#d38bff', ranged: true, ability: 'volley' },
    shade_moth: { name: '瞬影蛾', hp: 38, dmg: 9, speed: 96, radius: 16, xp: 7, gold: 2, xpOrbs: 1, color: '#8a7bff', ability: 'blink' },
    thunder_beetle: { name: '雷鼓虫', hp: 72, dmg: 12, speed: 58, radius: 23, xp: 10, gold: 2, xpOrbs: 2, dmgReduction: 0.06, color: '#ffd85e', ability: 'discharge' },
    boss_mother_umbrella: { name: '菌母·千伞', hp: 1300, dmg: 23, speed: 48, radius: 82, xp: 90, gold: 45, xpOrbs: 1, boss: true, color: '#c98de8', dmgReduction: 0.08 },
    boss_cinder_rhino: { name: '熔核巨犀', hp: 1550, dmg: 27, speed: 68, radius: 86, xp: 100, gold: 50, xpOrbs: 1, boss: true, color: '#ff8a5e', dmgReduction: 0.10 },
    boss_mirage_mother: { name: '镜湖蜃母', hp: 1250, dmg: 22, speed: 58, radius: 80, xp: 90, gold: 45, xpOrbs: 1, boss: true, color: '#85e7fa', dmgReduction: 0.08 },
    boss_star_moth: { name: '星蚀天蛾', hp: 1350, dmg: 24, speed: 62, radius: 82, xp: 95, gold: 48, xpOrbs: 1, boss: true, color: '#f7c7ff', dmgReduction: 0.08 }
  };

  B.ENEMY_COLORS = {
    crawler: ['#b56bed', '#62318b', '#f2b7ff', '#ffe27a'],
    hopper: ['#ff947a', '#bf4445', '#ffd6b7', '#8af1ef'],
    shell: ['#cbb598', '#6f5a48', '#f1dfbd', '#b787db'],
    spitter: ['#c48af2', '#684090', '#f0c7ff', '#ffeb8a'],
    bomber: ['#ff7c67', '#a63b39', '#ffd2b0', '#ffe073'],
    boss_crown: ['#d86baa', '#62284f', '#f6b6d5', '#ffd369'],
    boss_final: ['#e37475', '#5e243c', '#ffc0a6', '#ffe27a'],
    guard_ram: ['#e2b17c', '#8a4b32', '#ffe2b5', '#ffd16e'],
    guard_leaper: ['#9bb7ff', '#4855a2', '#e1ebff', '#aef9ff'],
    guard_thief: ['#ffe27b', '#9b6b21', '#fff4c1', '#fff9e1'],
    roller: ['#e6c394', '#8f5e36', '#fff0c8', '#ffd47a'],
    splitter: ['#e2a0ef', '#7f359d', '#f8d3ff', '#ffe27e'],
    splitlet: ['#f0b6f3', '#9d4bb2', '#fff0ff', '#ffe27e'],
    shieldbug: ['#a4efc9', '#377e67', '#e1ffdd', '#ffe27e'],
    shaman: ['#c7e6a0', '#5d864d', '#f0ffd0', '#ffd77a'],
    drift: ['#d5bdff', '#69519c', '#f1e5ff', '#ffe8a3'],
    moth_dancer: ['#ffb0ec', '#a457b5', '#ffe6fb', '#ffe27e'],
    tide_skater: ['#9fefff', '#3b8ba4', '#e6fbff', '#ffe27e'],
    briar_binder: ['#a4eab3', '#3d8063', '#eedfc0', '#ffcf72'],
    spore_abbess: ['#d9b0ef', '#7b4a98', '#f6e5ff', '#d8ff92'],
    cinder_ram: ['#ffae75', '#a74f3c', '#fff0c9', '#ffe54f'],
    prism_lizard: ['#9aeeda', '#3f8d80', '#e7fff6', '#9edbff'],
    burrow_maw: ['#eac39a', '#8e5c3e', '#fff0cd', '#ffcf75'],
    starfall_moth: ['#fff0b1', '#b77a56', '#fffbe4', '#b9e8ff'],
    fork_spore: ['#d69bf7', '#733f96', '#f5dcff', '#ffe27a'],
    shade_moth: ['#b7adff', '#4d449a', '#eeeaff', '#9ff3ff'],
    thunder_beetle: ['#ffe27c', '#9a6a1f', '#fff7c4', '#9eeaff'],
    boss_mother_umbrella: ['#dca6f1', '#613a87', '#f8e8ff', '#d6ff81'],
    boss_cinder_rhino: ['#ffae7a', '#7e3027', '#fff0c4', '#ffe052'],
    boss_mirage_mother: ['#9fefff', '#296b8b', '#ecfcff', '#c9a5ff'],
    boss_star_moth: ['#ffe0ff', '#7b5b9f', '#fff5ff', '#bde8ff']
  };

  B.ELITE_AFFIXES = {
    armored: { name: '甲化', color: '#c3d7d3', glyph: '甲', desc: '减伤 30%；首次降至 35% 生命时甲壳碎裂并硬直 1.2 秒。' },
    gale: { name: '疾风', color: '#ffe39a', glyph: '风', desc: '移动速度 +35%，高速冲散阵型。' },
    blight: { name: '腐孢', color: '#b9f58b', glyph: '孢', desc: '每 4 秒留下 2.5 秒毒雾；死亡时爆出孢子圈。' },
    caller: { name: '唤群', color: '#ffc77f', glyph: '召', desc: '每 6 秒召唤 2 只当波基础小怪，最多额外 4 只。' },
    storm: { name: '雷引', color: '#ffe36b', glyph: '雷', desc: '每 5 秒在玩家位置标出雷圈，0.95 秒后落雷。' }
  };
  B.ELITE_AFFIX_ORDER = ['armored', 'gale', 'blight', 'caller', 'storm'];
  B.getSpawnPool = function (wave, biome) {
    let pool;
    if (wave <= 1) pool = [['crawler', 1]];
    else if (wave === 2) pool = [['crawler', 0.68], ['hopper', 0.32]];
    else if (wave === 3) pool = [['crawler', 0.44], ['hopper', 0.23], ['shell', 0.12], ['roller', 0.1], ['moth_dancer', 0.06], ['tide_skater', 0.05]];
    else if (wave === 4) pool = [['crawler', 0.3], ['hopper', 0.19], ['shell', 0.11], ['spitter', 0.1], ['roller', 0.08], ['splitter', 0.07], ['moth_dancer', 0.05], ['tide_skater', 0.04], ['briar_binder', 0.06]];
    else if (wave <= 7) pool = [['crawler', 0.23], ['hopper', 0.16], ['shell', 0.12], ['spitter', 0.09], ['bomber', 0.07], ['roller', 0.07], ['splitter', 0.05], ['shieldbug', 0.03], ['moth_dancer', 0.04], ['tide_skater', 0.035], ['briar_binder', 0.05], ['spore_abbess', 0.025], ['prism_lizard', 0.03]];
    else if (wave <= 12) pool = [['crawler', 0.19], ['hopper', 0.13], ['shell', 0.13], ['spitter', 0.09], ['bomber', 0.08], ['roller', 0.06], ['splitter', 0.04], ['shieldbug', 0.04], ['shaman', 0.03], ['moth_dancer', 0.035], ['tide_skater', 0.035], ['briar_binder', 0.05], ['spore_abbess', 0.04], ['cinder_ram', 0.035], ['prism_lizard', 0.04]];
    else pool = [['crawler', 0.16], ['hopper', 0.11], ['shell', 0.12], ['spitter', 0.09], ['bomber', 0.08], ['roller', 0.07], ['splitter', 0.04], ['shieldbug', 0.045], ['shaman', 0.035], ['drift', 0.015], ['moth_dancer', 0.035], ['tide_skater', 0.03], ['briar_binder', 0.04], ['spore_abbess', 0.04], ['cinder_ram', 0.04], ['prism_lizard', 0.035]];
    if (wave >= 4) pool.push(['burrow_maw', 0.03]);
    if (wave >= 6) pool.push(['starfall_moth', 0.03]);
    if (wave >= 5) pool.push(['fork_spore', 0.03]);
    if (wave >= 8) pool.push(['shade_moth', 0.03]);
    if (wave >= 10) pool.push(['thunder_beetle', 0.03]);
    // 按世界给招牌新怪小幅加权（不改变守卫刷怪池，守卫不调用此函数）。
    if (biome) {
      const favorite = { meadow: ['briar_binder', 'moth_dancer'], grove: ['spore_abbess', 'briar_binder'], ember: ['cinder_ram', 'prism_lizard'], lake: ['tide_skater', 'prism_lizard'], sky: ['moth_dancer', 'tide_skater'] }[biome];
      if (favorite) {
        const add = pool.filter(([id]) => favorite.includes(id));
        for (const p of add) pool.push([p[0], p[1] * 0.5]);
      }
    }
    return pool;
  };

  /* ---------------- 五幅世界 / 生态区与波次 ---------------- */
  B.BIOMES = {
    meadow: {
      name: '萤光草甸', tag: '初醒原野', subtitle: '流萤初醒，虫群自暗处涌来。',
      desc: '流萤初醒的广袤草甸。巨菇与苔石错落成天然掩体，适合第一次踏入萤野的芽斗士。',
      coverText: '巨型萤菇、苔石、空心木桩', modsText: '风平浪静 · 无额外修正', mods: {},
      top: '#103e36', bottom: '#071b23', moss: '#1b5a4b', glow: '#70f0bd',
      fog: 'rgba(93,225,175,.11)', stone: '#355650', line: '#74e4b1', firefly: '#ffe48c'
    },
    grove: {
      name: '幽蓝菌林', tag: '蓝伞秘境', subtitle: '巨大的菌伞下，回荡着细碎的孢子低语。',
      desc: '荧光晶簇与巨型菌伞把林地切成弯弯曲曲的小径，灵光在这片秘境里格外丰沛。',
      coverText: '蓝伞巨菇、辉晶簇、空心木桩', modsText: '灵光丰沛 · 灵光获取 +12%', mods: { xpMul: 1.12 },
      top: '#272052', bottom: '#0b0e25', moss: '#343263', glow: '#ad97ff',
      fog: 'rgba(148,120,255,.12)', stone: '#494379', line: '#b4a0ff', firefly: '#8fe9ff'
    },
    ember: {
      name: '烬星荒原', tag: '余烬焦土', subtitle: '大地余温未散，最后的凋零在此集结。',
      desc: '炽热的玄武岩柱与焦黑树桩矗立在荒原上，余烬让你的每一次出手都更加滚烫。',
      coverText: '玄武岩柱、焦木桩', modsText: '余烬灼心 · 攻击 +8%', mods: { stats: { damage: 8 } },
      top: '#4b2823', bottom: '#180f19', moss: '#63342c', glow: '#ffae68',
      fog: 'rgba(255,144,83,.10)', stone: '#7e5040', line: '#ffb36d', firefly: '#ffe28d'
    },
    lake: {
      name: '镜湖水庭', tag: '月下镜湖', subtitle: '月光落在镜湖上，廊亭与石灯把水色剪成一段段归途。',
      desc: '水面如镜的石庭，临水廊亭、石灯与垂柳错落。绕着廊柱穿行，让孢弹落进湖光里。',
      coverText: '临水廊亭、石灯、垂柳', modsText: '镜水赐福 · 灵砂获取 +15%', mods: { goldMul: 1.15 },
      top: '#16444d', bottom: '#071c2e', moss: '#23556a', glow: '#8fe7ff',
      fog: 'rgba(120,212,255,.11)', stone: '#4e6a80', line: '#a9e7ff', firefly: '#ffe3a0'
    },
    sky: {
      name: '云顶残垣', tag: '天风遗迹', subtitle: '云海之上的破碎星台，风声穿过断柱与星门。',
      desc: '悬浮在云海上的古老星台。断柱与星门残拱之间，天风把星屑吹成旋转的光带。',
      coverText: '断柱、星门残拱', modsText: '云巅之风 · 暴击率 +4%、移速 +6%', mods: { stats: { crit: 4, speed: 6 } },
      top: '#2c2c62', bottom: '#11162f', moss: '#44407a', glow: '#ffc89c',
      fog: 'rgba(255,192,220,.10)', stone: '#6d6697', line: '#ffd19c', firefly: '#ffe5b0'
    }
  };

  // 守卫模式专属地图：不进入普通冒险的选图列表，但沿用共同的世界/地表接口。
  B.BIOMES.sanctum = {
    name: '三垣圣庭', tag: '守卫专属', subtitle: '月桂灵种在圣庭中心沉睡，三道星环是它最后的篱笆。',
    desc: '守卫模式的专属圣庭：中央是灵种，外篱、中垣、心苑三道防线环绕四周，八座塔基座藏在星纹之间。',
    coverText: '三垣防线、八座塔基', modsText: '守卫模式 · 外篱 / 中垣 / 心苑', mods: {},
    top: '#143d45', bottom: '#081b27', moss: '#1c5c5c', glow: '#7fe7d1',
    fog: 'rgba(112,226,209,.10)', stone: '#4d7381', line: '#ffe1a0', firefly: '#ffe9a6'
  };

  /* ---------------- 守卫模式「三垣守卫」 ----------------
   * 小怪从四座门径向接近心核；友方与玩家可以自由穿过防线，
   * 建筑防线只挡敌人。塔基座坐标与防线半径均以 (800, 486) 为圆心。
   */
  B.GUARD = {
    name: '三垣守卫', mapId: 'sanctum', totalWaves: 15, bossWaves: [5, 10, 15],
    center: { x: 800, y: 486 },
    core: { name: '灵种·萤核', maxHp: 1500 },
    lineMaxLevel: 5, towerMaxLevel: 3,
    lines: [
      {
        id: 'outer', name: '外篱·棘影篱', short: '外篱', radius: 320, maxHp: 700, reduction: 0, color: '#ffd27c',
        desc: '最外层的荆棘篱，便宜、面积大；升级后荆棘会反伤并拖慢凿墙的敌人。',
        upgradeCosts: [18, 30, 48, 72, 110],
        traits: { 3: '荆棘反伤：攻击外篱的敌人受到反噬', 5: '棘影：反噬同时减速敌人' }
      },
      {
        id: 'mid', name: '中垣·回响廊', short: '中垣', radius: 212, maxHp: 1600, reduction: 0.15, color: '#8fe7ff',
        desc: '回响廊有更高耐久与减伤；升级后强化所有防护塔的火力。',
        upgradeCosts: [24, 40, 62, 94, 140],
        traits: { 3: '回响：所有防护塔伤害 +12%', 5: '共鸣：塔伤 +22%、射程 +10%' }
      },
      {
        id: 'inner', name: '心苑·月桂圣域', short: '心苑', radius: 116, maxHp: 3000, reduction: 0.30, color: '#ff9db5',
        desc: '环绕灵种的最后圣域，基础耐久最高、减伤最强；升级后直接庇护灵种。',
        upgradeCosts: [32, 54, 84, 124, 180],
        traits: { 3: '圣佑：灵种受到的伤害 -15%', 5: '重生：每波清场后灵种回复 3%' }
      }
    ],
    gates: [
      { id: 0, name: '北门', x: 800, y: 148, color: '#ffe08a' },
      { id: 1, name: '东门', x: 1504, y: 486, color: '#ffb87a' },
      { id: 2, name: '南门', x: 800, y: 842, color: '#9ee7ff' },
      { id: 3, name: '西门', x: 96, y: 486, color: '#d7a9ff' }
    ],
    towerSlots: [
      { ring: 'outer', x: 985, y: 671, unlockWave: 1 }, { ring: 'outer', x: 615, y: 671, unlockWave: 1 },
      { ring: 'outer', x: 615, y: 301, unlockWave: 1 }, { ring: 'outer', x: 985, y: 301, unlockWave: 1 },
      { ring: 'inner', x: 800, y: 322, unlockWave: 1 }, { ring: 'inner', x: 800, y: 650, unlockWave: 1 },
      { ring: 'inner', x: 964, y: 486, unlockWave: 4 }, { ring: 'inner', x: 636, y: 486, unlockWave: 4 }
    ],
    towers: {
      arrow: {
        name: '萤弩花塔', glyph: '弩', color: '#ffe08a', cost: 17, upgradeCosts: [16, 28],
        desc: '单体速射，优先瞄准逼近防线的敌人；3 级箭矢可穿透两个目标。'
      },
      bomb: {
        name: '落星菇塔', glyph: '菇', color: '#ffae78', cost: 24, upgradeCosts: [20, 36],
        desc: '向最密集的敌群投出孢子爆弹，范围伤害；3 级留下短暂的灼烧。'
      },
      frost: {
        name: '霜铃塔', glyph: '霜', color: '#9beaff', cost: 21, upgradeCosts: [18, 32],
        desc: '周期性释放冰雾，伤害并减速附近敌人；3 级使已减速的敌人冻结。'
      },
      spring: {
        name: '萤泉塔', glyph: '泉', color: '#8df0b4', cost: 22, upgradeCosts: [19, 34],
        desc: '不攻击；定期修复耐久最低的防线，并让附近的塔更快开火。'
      }
    },
    bosses: {
      5: { kind: 'boss_crown', name: '撞门兽·角蛮', special: 'ram', specialName: '裂垣冲撞', hpScale: 0.95, desc: '用沉重冲撞击穿当前防线。' },
      10: { kind: 'boss_crown', name: '蚀环蛛后·墨络', special: 'acid', specialName: '蚀环吐息', hpScale: 1.0, desc: '喷吐蚀雾，让防线在数秒内承受更多伤害。' },
      15: { kind: 'boss_final', name: '噬核古兽·饕芽', special: 'devour', specialName: '吞晶脉冲', hpScale: 0.32, desc: '周期性震退并夺走灵晶；血量越低攻势越猛。' }
    }
  };

  B.MAP_IDS = ['meadow', 'grove', 'ember', 'lake', 'sky'];

  /* ---------------- 地图天象与首领变招 ----------------
   * 每幅世界周期性触发一种天象；数值随波次成长。
   * buff: 短暂加成；spore/tide 为持续区域；lava/meteor 为延迟爆发区域。
   */
  B.MAP_EVENTS = {
    meadow: {
      kind: 'buff', name: '萤风', desc: '暖风卷起萤火：短暂提升攻击与攻速。风平浪静，却不代表没有馈赠。',
      interval: 19, first: 11, duration: 6, buff: { damage: 16, attackSpeed: 16 }, color: '#ffe38b',
      boss: { name: '群萤相', kind: 'summon', count: 2, interval: 8.5, desc: '每隔数秒召来两只虫群，逼你离开安全角落。' }
    },
    grove: {
      kind: 'spore', name: '孢雨', desc: '紫色孢云成片坠落，先预警后持续侵蚀并减速站在其中的你。',
      interval: 16, first: 9, warn: 1.5, dur: 2.6, radius: 62, count: 4, tick: 0.55,
      playerDmg: 4, playerDmgWave: 0.55, color: '#d59bff',
      boss: { name: '腐孢相', kind: 'spore', count: 3, interval: 8.5, desc: '首领每隔数秒在玩家周围降下孢雨。' }
    },
    ember: {
      kind: 'lava', name: '熔岩', desc: '地脉在预警圈中喷发：灼伤你也重创敌人，可以把追兵引进余烬。',
      interval: 16, first: 9, warn: 1.15, dur: 0.5, radius: 76, count: 4,
      playerDmg: 14, playerDmgWave: 1.25, enemyDmg: 24, enemyDmgWave: 2.4, color: '#ff9b61',
      boss: { name: '熔核相', kind: 'lava', count: 3, interval: 8.5, desc: '首领每隔数秒让玩家脚下的地脉熔裂。' }
    },
    lake: {
      kind: 'tide', name: '月潮', desc: '月潮漫上石庭，水域会持续侵蚀并明显拖慢你的脚步；落地前有蓝光预警。',
      interval: 17, first: 10, warn: 1.0, dur: 3.2, radius: 92, count: 3, tick: 0.85,
      playerDmg: 2.5, playerDmgWave: 0.35, color: '#8fe7ff',
      boss: { name: '月潮相', kind: 'tide', count: 2, interval: 8.5, desc: '首领每隔数秒在玩家周围掀起滞步月潮。' }
    },
    sky: {
      kind: 'meteor', name: '星陨', desc: '星台标记落点，随后坠星砸下：伤及你，也会砸伤附近虫群。',
      interval: 16, first: 9, warn: 1.4, dur: 0.5, radius: 72, count: 3,
      playerDmg: 11, playerDmgWave: 1.05, enemyDmg: 26, enemyDmgWave: 2.8, color: '#ffd6a1',
      boss: { name: '星坠相', kind: 'meteor', count: 2, interval: 8.5, desc: '首领每隔数秒召来星屑砸向玩家附近。' }
    }
  };

  B.OBSTACLE_TYPES = {
    giant_mushroom: { name: '巨型萤菇', color: '#ffd079', glow: '#ffe59a' },
    mossy_rock: { name: '苔石', color: '#86a38b', glow: '#a9e1bd' },
    hollow_log: { name: '空心木桩', color: '#b2855a', glow: '#eac58e' },
    glow_shroom: { name: '蓝伞巨菇', color: '#8f88ff', glow: '#b9f7ff' },
    crystal_cluster: { name: '辉晶簇', color: '#86ebff', glow: '#d2b5ff' },
    basalt_spire: { name: '玄武岩柱', color: '#756165', glow: '#ff965e' },
    charred_stump: { name: '焦木桩', color: '#7a5140', glow: '#ffb267' },
    pavilion: { name: '临水廊亭', color: '#5db9b2', glow: '#ffd387' },
    stone_lantern: { name: '石灯', color: '#b7c8d2', glow: '#ffe38a' },
    willow: { name: '垂柳', color: '#78c89b', glow: '#d9ffaf' },
    broken_column: { name: '断柱', color: '#c2c4df', glow: '#ffd38f' },
    star_arch: { name: '星门残拱', color: '#a3a7d8', glow: '#a7c7ff' }
  };

  B.MAP_LAYOUTS = {
    meadow: [
      { type: 'giant_mushroom', x: 390, y: 330, r: 42 }, { type: 'giant_mushroom', x: 1210, y: 330, r: 42 },
      { type: 'mossy_rock', x: 600, y: 275, r: 30 }, { type: 'mossy_rock', x: 1000, y: 275, r: 30 },
      { type: 'hollow_log', x: 300, y: 630, r: 32 }, { type: 'mossy_rock', x: 565, y: 710, r: 32 },
      { type: 'mossy_rock', x: 1035, y: 710, r: 32 }, { type: 'giant_mushroom', x: 1300, y: 630, r: 42 },
      { type: 'giant_mushroom', x: 800, y: 185, r: 30 }, { type: 'mossy_rock', x: 470, y: 540, r: 23 },
      { type: 'mossy_rock', x: 1130, y: 540, r: 23 }, { type: 'giant_mushroom', x: 800, y: 770, r: 28 }
    ],
    grove: [
      { type: 'glow_shroom', x: 360, y: 385, r: 48 }, { type: 'glow_shroom', x: 1240, y: 385, r: 48 },
      { type: 'crystal_cluster', x: 640, y: 280, r: 28 }, { type: 'glow_shroom', x: 800, y: 245, r: 34 },
      { type: 'crystal_cluster', x: 960, y: 280, r: 28 }, { type: 'hollow_log', x: 300, y: 680, r: 32 },
      { type: 'glow_shroom', x: 570, y: 700, r: 38 }, { type: 'glow_shroom', x: 1030, y: 700, r: 38 },
      { type: 'hollow_log', x: 1300, y: 680, r: 32 }, { type: 'glow_shroom', x: 800, y: 175, r: 28 },
      { type: 'crystal_cluster', x: 470, y: 545, r: 21 }, { type: 'crystal_cluster', x: 1130, y: 545, r: 21 },
      { type: 'hollow_log', x: 800, y: 780, r: 28 }
    ],
    ember: [
      { type: 'basalt_spire', x: 380, y: 300, r: 32 }, { type: 'basalt_spire', x: 1220, y: 300, r: 32 },
      { type: 'charred_stump', x: 600, y: 285, r: 28 }, { type: 'charred_stump', x: 1000, y: 285, r: 28 },
      { type: 'basalt_spire', x: 330, y: 640, r: 34 }, { type: 'basalt_spire', x: 1270, y: 640, r: 34 },
      { type: 'charred_stump', x: 560, y: 720, r: 30 }, { type: 'charred_stump', x: 1040, y: 720, r: 30 },
      { type: 'basalt_spire', x: 800, y: 175, r: 24 }, { type: 'charred_stump', x: 470, y: 545, r: 22 },
      { type: 'charred_stump', x: 1130, y: 545, r: 22 }, { type: 'basalt_spire', x: 800, y: 780, r: 26 }
    ],
    lake: [
      { type: 'pavilion', x: 335, y: 410, r: 58 }, { type: 'pavilion', x: 1265, y: 410, r: 58 },
      { type: 'stone_lantern', x: 610, y: 290, r: 27 }, { type: 'stone_lantern', x: 990, y: 290, r: 27 },
      { type: 'stone_lantern', x: 585, y: 720, r: 27 }, { type: 'stone_lantern', x: 1015, y: 720, r: 27 },
      { type: 'willow', x: 340, y: 690, r: 34 }, { type: 'willow', x: 1260, y: 690, r: 34 },
      { type: 'stone_lantern', x: 800, y: 190, r: 24 }, { type: 'willow', x: 470, y: 550, r: 25 },
      { type: 'willow', x: 1130, y: 550, r: 25 }, { type: 'stone_lantern', x: 800, y: 770, r: 24 }
    ],
    sky: [
      { type: 'broken_column', x: 360, y: 300, r: 31 }, { type: 'star_arch', x: 620, y: 260, r: 43 },
      { type: 'star_arch', x: 980, y: 260, r: 43 }, { type: 'broken_column', x: 1240, y: 300, r: 31 },
      { type: 'broken_column', x: 300, y: 660, r: 31 }, { type: 'star_arch', x: 590, y: 720, r: 43 },
      { type: 'star_arch', x: 1010, y: 720, r: 43 }, { type: 'broken_column', x: 1300, y: 660, r: 31 },
      { type: 'star_arch', x: 800, y: 175, r: 30 }, { type: 'broken_column', x: 470, y: 550, r: 24 },
      { type: 'broken_column', x: 1130, y: 550, r: 24 }, { type: 'star_arch', x: 800, y: 785, r: 30 }
    ]
  };

  B.getMapObstacles = function (mapId) {
    return (B.MAP_LAYOUTS[mapId] || []).map((o, i) => ({
      uid: i + 1, type: o.type, x: o.x, y: o.y, r: o.r,
      maxHp: Math.round(38 + o.r * 2.05), hp: Math.round(38 + o.r * 2.05),
      hitFlash: 0, dead: false, seed: i * 1.618 + 0.7
    }));
  };

  // v2.6「长夜渐深」：波次坚持时间逐步延长，最高 90 秒。
  B.WAVE_DURATIONS = [18, 20, 22, 24, 26, 28, 30, 32, 34, 40, 44, 48, 52, 56, 60, 66, 72, 78, 84, 90];
  B.TOTAL_WAVES = B.WAVE_DURATIONS.length;
  B.getBiome = function (wave) { return wave <= 7 ? 'meadow' : (wave <= 13 ? 'grove' : 'ember'); };
  B.waveDuration = function (wave) { return B.WAVE_DURATIONS[Math.min(wave - 1, B.WAVE_DURATIONS.length - 1)]; };
  // 怪物伤害与射速倍率：仅冒险模式（守卫模式拥有独立防线与首领节奏）。
  // v5 敌人成长：HP / 伤害 / 数量三条曲线在同一处维护，手机与电脑保持一致。
  B.enemyHpMult = function (wave) { const n = Math.max(0, (wave || 1) - 1); return 1 + 0.26 * n + 0.032 * n * n; };
  B.enemyDamageMult = function (wave) { const n = Math.max(0, (wave || 1) - 1); return 1 + 0.07 * n + 0.0035 * n * n; };
  B.enemyRateMult = function (wave) { const n = Math.max(0, (wave || 1) - 1); return Math.min(2.05, 1 + 0.033 * n + 0.001 * n * n); };
  B.enemyActiveCapMax = function (profile) { return profile === 'low' ? 96 : (profile === 'balanced' ? 112 : 124); };
  B.isBossWave = function (wave) { return wave === 10 || wave === 20 || (wave > 20 && wave % 5 === 0); };
  B.isHordeWave = function (wave) { return wave >= 5 && wave <= 19 && (wave - 5) % 4 === 0; };
  B.WAVE_THEMES = {"3":{"name":"疾行虫潮","kinds":["hopper","moth_dancer","tide_skater","roller"]},"7":{"name":"甲壳包围","kinds":["shell","shieldbug","roller","prism_lizard"]},"11":{"name":"孢子伏击","kinds":["spitter","briar_binder","spore_abbess","drift","fork_spore"]},"15":{"name":"焦土冲锋","kinds":["cinder_ram","roller","prism_lizard","burrow_maw","thunder_beetle"]},"19":{"name":"百兽夜行","kinds":["shaman","starfall_moth","cinder_ram","briar_binder","spitter","roller","prism_lizard","fork_spore","shade_moth","thunder_beetle"]}};

  /* 野外事件：每波按概率抽取一个，在波次中段触发一次，与五界天象并存。 */
  B.FIELD_EVENTS = [
  {
    "id": "goldspring",
    "name": "灵砂泉眼",
    "desc": "地脉涌出一汪灵砂，散落一批可拾取的灵砂。",
    "color": "#ffd76a",
    "weight": 3,
    "minWave": 2
  },
  {
    "id": "starfall",
    "name": "星屑垂落",
    "desc": "星屑凝成灵光，额外获得一批经验。",
    "color": "#a9d8ff",
    "weight": 2,
    "minWave": 2
  },
  {
    "id": "dew",
    "name": "月露回春",
    "desc": "温润月露洒落，为芽斗士回复最大生命的 12%。",
    "color": "#8ff2c0",
    "weight": 2,
    "minWave": 3
  },
  {
    "id": "swarm",
    "name": "虫潮裂隙",
    "desc": "荒野裂开一道细缝，额外涌出一小波虫群。",
    "color": "#ff9db0",
    "weight": 2,
    "minWave": 4
  },
  {
    "id": "hunt",
    "name": "精英巡猎",
    "desc": "一只精英敌人提前现身，击败它可获得更多灵光与灵砂。",
    "color": "#ffcf75",
    "weight": 1,
    "minWave": 6
  }
];
  B.FIELD_EVENT_BY_ID = Object.fromEntries(B.FIELD_EVENTS.map(e => [e.id, e]));
  B.bossIdForWave = function (wave) { return wave === 10 ? 'boss_crown' : (wave === 20 || (wave > 20 && wave % 10 === 0) ? 'boss_final' : null); };
  B.BOSSES_BY_BIOME = { meadow: 'boss_crown', grove: 'boss_mother_umbrella', ember: 'boss_cinder_rhino', lake: 'boss_mirage_mother', sky: 'boss_star_moth' };
  B.bossForWave = function (wave, mapId) {
    if (wave === 20 || (wave > 20 && wave % 10 === 0)) return 'boss_final';
    if (wave === 10 || (wave > 20 && wave % 5 === 0)) return B.BOSSES_BY_BIOME[mapId] || 'boss_crown';
    return null;
  };

  // 守卫模式波次生成器：有限数量的敌人 + 可选首领；返回的队列会被 UI 用于下一波预览。
  B.buildGuardWave = function (wave, difficulty) {
    const G = B.GUARD;
    const diff = difficulty || { spawn: 1 };
    const main = (wave - 1) % 4;
    const second = (main + (wave % 2 ? 1 : 3)) % 4;
    const third = (main + 2) % 4;
    const waveGates = wave >= 8 ? [main, second, third] : [main, second];
    const count = Math.max(8, Math.round((8 + wave * 2.4) * (diff.spawn || 1)));
    const interval = Math.max(0.34, 0.82 - wave * 0.022);
    const queue = [];
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      let kind;
      if (wave === 1) kind = r < 0.72 ? 'crawler' : 'hopper';
      else if (wave <= 3) kind = r < 0.40 ? 'crawler' : (r < 0.66 ? 'hopper' : (r < 0.9 ? 'guard_ram' : 'shell'));
      else if (wave <= 6) kind = r < 0.29 ? 'crawler' : (r < 0.49 ? 'hopper' : (r < 0.74 ? 'guard_ram' : (r < 0.88 ? 'shell' : 'guard_leaper')));
      else if (wave <= 10) kind = r < 0.25 ? 'crawler' : (r < 0.43 ? 'hopper' : (r < 0.68 ? 'guard_ram' : (r < 0.82 ? 'shell' : 'guard_leaper')));
      else kind = r < 0.2 ? 'crawler' : (r < 0.35 ? 'hopper' : (r < 0.61 ? 'guard_ram' : (r < 0.77 ? 'shell' : 'guard_leaper')));
      const gateRoll = Math.random();
      const gate = gateRoll < 0.68 ? main : (gateRoll < 0.88 ? second : waveGates[Math.floor(Math.random() * waveGates.length)]);
      const elite = wave >= 3 && Math.random() < Math.min(0.14, 0.018 * wave);
      queue.push({ t: +(0.65 + i * interval + Math.random() * 0.22).toFixed(2), kind, gate, elite });
    }
    const thieves = wave >= 6 ? (wave >= 11 ? 2 : 1) : 0;
    for (let i = 0; i < thieves; i++) {
      queue.push({
        t: +(3.2 + i * 5.4 + Math.random() * 1.2).toFixed(2), kind: 'guard_thief',
        gate: i ? third : second, elite: false
      });
    }
    const bossCfg = G.bosses[wave] || null;
    if (bossCfg) {
      queue.push({
        t: wave >= 15 ? 3.6 : (wave >= 10 ? 2.8 : 2.2), kind: bossCfg.kind, gate: main,
        elite: false, boss: true, name: bossCfg.name, special: bossCfg.special,
        specialName: bossCfg.specialName, hpScale: bossCfg.hpScale
      });
    }
    queue.sort((a, b) => a.t - b.t);
    const counts = {};
    for (const q of queue) counts[q.kind] = (counts[q.kind] || 0) + 1;
    return {
      wave, total: queue.length, queue, mainGate: main, gateIds: waveGates,
      gates: waveGates.map(g => G.gates[g].name),
      counts, boss: bossCfg, thieves
    };
  };

  /* ---------------- 帮助文案 ---------------- */
  B.CONTROLS = [
    ['W A S D / 方向键', '移动芽斗士，走位躲避虫群与孢子弹。'],
    ['空格 / Shift', '灵闪：向移动方向冲刺一小段，并在瞬间不会受伤。冷却 2.8 秒。'],
    ['P / Esc', '暂停或继续冒险。'],
    ['鼠标左键', '在营地、灵光选择、补给站中挑选与购买。'],
    ['V', '冒险中切换 2D 俯视 / 3D 第一人称；3D 下点击画面锁定鼠标，移动鼠标转头，Esc 释放鼠标并暂停。']
  ];

  B.GUIDE_SECTIONS = [
    {
      icon: '战', title: '自动战斗', lines: [
        '你只需专心移动。装备的每把武器都会自动瞄准并攻击射程内最近的敌人。',
        '贴近敌人会受到伤害。受伤后有短暂的无敌时间，善用「灵闪」穿过弹幕与包围。',
        '守卫模式「三垣守卫」：无倒计时，手动迎击 15 波；灵晶升级三环防线或建四类防护塔，灵砂仍用于补给站。'
      ]
    },
    {
      icon: '波', title: '二十波守备', lines: [
        '每波有倒计时，最长达 90 秒；归零进补给站，第 10、20 波首领需击败。倒下可用「重试本波」，地图建筑更多。',
        '五幅世界各有「天象」与首领相位（群萤相、腐孢相、熔核相、月潮相、星坠相）；HUD 会预报倒计时，先看预警圈再走位。'
      ]
    },
    {
      icon: '长', title: '战斗之外', lines: [
        '击败敌人掉落灵光与灵砂；灵光三选一，属性分 Ⅰ–Ⅳ 品级，每第 3 次改为「机制三选一」。',
        '灵砂可在补给站购买武器、奇物、治疗药草，或刷新货架。两把同名同品质的武器会自动合成更高品质（最高传说Ⅳ）。'
      ]
    },
    {
      icon: '属', title: '关键属性', lines: [
        '攻击：提高所有武器伤害。攻速：缩短攻击间隔。暴击率/暴击伤害：爆发来源。',
        '护甲：按比例减伤。闪避：完全躲开一次伤害（上限 30%）。吸血：每次命中按几率恢复 1 点生命（上限 12%）。',
        '收获：增加灵砂获得量（上限 +100%）。幸运：提高高稀有度商品出现概率。拾取：扩大自动吸取范围。'
      ]
    },
    {
      icon: '掩', title: '掩体与穿行', lines: [
        '每幅世界的巨菇、廊亭、断柱都会真实遮挡身影，也会挡下双方弹幕；自动瞄准不会锁定被挡住、没有射界的目标。',
        '掩体有耐久与裂痕：玩家误射、敌方弹幕和精英啃噬都会磨损它，首领靠近则直接碾碎；星环、炎铃等灵能武器可越过掩体。'
      ]
    },
    {
      icon: '兵', title: '武器与奇物', lines: [
        '32 种武器涵盖速射、弹射、穿透、回旋、盾击、落雷、蜂群、莲丝、地雷、封茧与回声等；8 位芽斗士各有专属特性。',
        '61 件奇物分五套，同套 3 / 6 件触发共鸣；10 件双刃契约有红色代价，同名第 4 件起仅生效 50%。商店点击共鸣可「祈愿」指定套系。',
        '回生火种、荆棘王甲另有特殊效果；HUD 的「册」可随时查看本局构筑，冒险图鉴可查看全部资料。'
      ]
    },
    {
      icon: '视', title: '第一人称视角', lines: [
        '冒险中按 V 可在原版 2D 俯视与 3D 第一人称之间切换，自动瞄准、自动攻击与所有数值规则保持不变。',
        '3D 中 WASD 相对镜头方向移动；点击画面锁定鼠标后可转头观察，Esc 退出鼠标锁定并暂停；点「继续冒险」重新锁定。',
        '3D 首期只支持冒险模式，三垣守卫保持 2D；若设备不支持 WebGL 或切换失败，会自动留在 2D。'
      ]
    }
  ];
})(window.BUD);
