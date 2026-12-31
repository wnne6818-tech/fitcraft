/* FitCraft Module: 12-Skin Theme Engine, Smart Modes & 青莲渡 Branding (v20261255)
   - 8 classic/modern skins: Classic Light, Classic Dark, Cyber Neon, Iron Forge, Obsidian Gold, Aurora Glass, Tactical Stealth, Aero Daylight
   - 4 Zhetian cultivation skins: Nine Dragons Bronze, Lotus Ink Wash, Astral Starway, Ancient Saint Body
   - Smart modes: Day/Night auto-switch, Workout-Day fire theme, one-click Zhetian preset, 青莲渡 dynamic branding/splash, CloudSync sync toggle, PWA theme-color sync
*/
(function (global) {
  'use strict';

  const THEMES = [
    {
      id: 'light',
      name: '经典浅色',
      shortLabel: '☀️ 浅色',
      en: 'Classic Light',
      tag: '原版极简',
      isDark: false,
      themeColor: '#0d9488',
      swatches: ['#f7f8fa', '#ffffff', '#0d9488', '#2563eb', '#16a34a'],
      previewBg: 'linear-gradient(135deg,#f7f8fa,#e2e8f0)',
      previewAccent: 'linear-gradient(135deg,#0d9488,#0f766e)'
    },
    {
      id: 'dark',
      name: '经典深色',
      shortLabel: '🌙 深色',
      en: 'Classic Dark',
      tag: '原版深色',
      isDark: true,
      themeColor: '#0b0f14',
      swatches: ['#0b0f14', '#131922', '#14b8a6', '#3b82f6', '#22c55e'],
      previewBg: 'linear-gradient(135deg,#0b0f14,#131922)',
      previewAccent: 'linear-gradient(135deg,#14b8a6,#0d9488)'
    },
    {
      id: 'cyber',
      name: '赛博霓虹',
      shortLabel: '⚡ 赛博',
      en: 'Cyber Neon',
      tag: 'OLED 科技',
      isDark: true,
      themeColor: '#070814',
      swatches: ['#070814', '#0e1327', '#00e5ff', '#7c3aed', '#ff2e93'],
      previewBg: 'linear-gradient(135deg,#070814,#11183a)',
      previewAccent: 'linear-gradient(135deg,#06b6d4,#6366f1)'
    },
    {
      id: 'ember',
      name: '熔岩战神',
      shortLabel: '🔥 熔岩',
      en: 'Iron Forge',
      tag: '力量热血',
      isDark: true,
      themeColor: '#0c0a09',
      swatches: ['#0c0a09', '#161210', '#ff571a', '#dc2626', '#f59e0b'],
      previewBg: 'linear-gradient(135deg,#0c0a09,#23140e)',
      previewAccent: 'linear-gradient(135deg,#ff6b1a,#dc2626)'
    },
    {
      id: 'obsidian_gold',
      name: '黑金殿堂',
      shortLabel: '🏆 黑金',
      en: 'Obsidian Gold',
      tag: '纯黑省电',
      isDark: true,
      themeColor: '#050507',
      swatches: ['#050507', '#101014', '#f5c451', '#d49b27', '#a8a29e'],
      previewBg: 'linear-gradient(135deg,#050507,#18150c)',
      previewAccent: 'linear-gradient(135deg,#f8d477,#d49b27)'
    },
    {
      id: 'aurora',
      name: '极光玻璃',
      shortLabel: '🌌 极光',
      en: 'Aurora Glass',
      tag: '磨砂通透',
      isDark: true,
      themeColor: '#06111e',
      swatches: ['#06111e', '#0f1c2e', '#38bdf8', '#818cf8', '#2dd4bf'],
      previewBg: 'linear-gradient(135deg,#06111e,#122946)',
      previewAccent: 'linear-gradient(135deg,#0ea5e9,#6366f1)'
    },
    {
      id: 'tactical',
      name: '战术夜视',
      shortLabel: '🎯 战术',
      en: 'Tactical Stealth',
      tag: '硬核 HUD',
      isDark: true,
      themeColor: '#090e0b',
      swatches: ['#090e0b', '#111914', '#a3e635', '#22c55e', '#facc15'],
      previewBg: 'linear-gradient(135deg,#090e0b,#15241a)',
      previewAccent: 'linear-gradient(135deg,#a3e635,#65a30d)'
    },
    {
      id: 'aero_light',
      name: '极昼竞速',
      shortLabel: '💠 极昼',
      en: 'Aero Daylight',
      tag: '日间高亮',
      isDark: false,
      themeColor: '#2563eb',
      swatches: ['#eef3fb', '#ffffff', '#2563eb', '#06b6d4', '#f97316'],
      previewBg: 'linear-gradient(135deg,#eef3fb,#dbeafe)',
      previewAccent: 'linear-gradient(135deg,#2563eb,#06b6d4)'
    },
    {
      id: 'zt_bronze',
      group: 'zhetian',
      name: '九龙青铜',
      shortLabel: '🐉 青铜',
      en: 'Nine Dragons Bronze',
      tag: '遮天 · 荒古玄金',
      isDark: true,
      themeColor: '#0a0d0d',
      swatches: ['#0a0d0d', '#111716', '#e5b954', '#1c6b60', '#dc2626'],
      previewBg: 'linear-gradient(135deg,#0a0d0d,#142523)',
      previewAccent: 'linear-gradient(135deg,#f3d27a,#b88424)'
    },
    {
      id: 'zt_lotus',
      group: 'zhetian',
      name: '苦海青莲',
      shortLabel: '🪷 青莲',
      en: 'Lotus Ink Wash',
      tag: '遮天 · 水墨宣纸',
      isDark: false,
      themeColor: '#1e6b63',
      swatches: ['#f4efe3', '#fcfaf3', '#1e6b63', '#b8860b', '#b91c1c'],
      previewBg: 'linear-gradient(135deg,#f4efe3,#e5dcc6)',
      previewAccent: 'linear-gradient(135deg,#1e6b63,#b8860b)'
    },
    {
      id: 'zt_starway',
      group: 'zhetian',
      name: '星空古路',
      shortLabel: '🌌 星空',
      en: 'Astral Starway',
      tag: '遮天 · 紫微帝星',
      isDark: true,
      themeColor: '#090714',
      swatches: ['#090714', '#120e22', '#9333ea', '#f5d076', '#e879f9'],
      previewBg: 'linear-gradient(135deg,#090714,#221445)',
      previewAccent: 'linear-gradient(135deg,#9333ea,#d97706)'
    },
    {
      id: 'zt_saint',
      group: 'zhetian',
      name: '荒古圣体',
      shortLabel: '⚡ 圣体',
      en: 'Ancient Saint Body',
      tag: '遮天 · 金色气血',
      isDark: true,
      themeColor: '#0d0908',
      swatches: ['#0d0908', '#17110e', '#f59e0b', '#b91c1c', '#fcd34d'],
      previewBg: 'linear-gradient(135deg,#0d0908,#2a160c)',
      previewAccent: 'linear-gradient(135deg,#f59e0b,#b91c1c)'
    }
  ];

  const THEME_MAP = Object.create(null);
  THEMES.forEach(function (t) { THEME_MAP[t.id] = t; });

  const FIRE_THEME_IDS = ['ember', 'zt_saint', 'zt_bronze', 'zt_starway', 'cyber', 'tactical', 'obsidian_gold', 'aurora', 'dark'];
  const DAY_HOURS = [5, 6, 7, 8, 9, 10, 11];
  const NIGHT_HOURS = [16, 17, 18, 19, 20, 21, 22, 23];

  const DEFAULT_PREFS = {
    autoDayNight: false,
    dayTheme: 'aero_light',
    nightTheme: 'aurora',
    dayStartHour: 7,
    nightStartHour: 19,
    workoutFireEnabled: false,
    workoutFireTheme: 'ember',
    brandingMode: 'auto_zhetian',
    splashEnabled: true,
    syncToCloud: true,
    updatedAt: 0
  };

  const BRAND_MODES = ['auto_zhetian', 'always_zhetian', 'classic'];

  const BRAND_CATALOG = {
    classic: {
      brandTitle: 'FitCraft 增肌减脂工作台',
      docTitle: 'FitCraft · 增肌减脂个人健身工作台',
      faviconHref: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect width='24' height='24' rx='6' fill='%230d9488'/%3E%3Cpath d='M6 8v8M18 8v8M6 12h12' stroke='%23fff' stroke-width='2.4' stroke-linecap='round'/%3E%3C/svg%3E",
      brandIconSvg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5h11M6.5 17.5h11M4 10v4M20 10v4M7 8v8M17 8v8M12 6.5v11"/></svg>',
      drawerTitle: '全部工作台模块',
      demoTitle: '当前为 7 天示例体验模式',
      demoOnboardBtn: '🚀 60秒快速建档',
      demoClearBtn: '清空示例，开始我的真实记录',
      moreNav: { ico: '⋯', lbl: '更多' },
      fallbackPill: '工作台',
      goalMarkerFrom: ' · 日需灵气 ',
      goalMarkerTo: ' · 每日目标 ',
      desktopTabs: {
        dashboard: '总览仪表盘',
        workout: '训练打卡',
        nutrition: '饮食账本',
        insights: '复盘与恢复',
        calculator: '热量与评估',
        plans: '方案推荐',
        exercises: '动作百科',
        sleep: '睡眠恢复',
        posture: '体态评估',
        air_volleyball: '🏐 气排球',
        body: '维度与备份'
      },
      pillTabs: {
        dashboard: '总览',
        workout: '训练打卡',
        nutrition: '饮食账本',
        insights: '复盘与恢复',
        calculator: '热量与评估',
        plans: '方案推荐',
        exercises: '动作百科',
        sleep: '睡眠恢复',
        posture: '体态评估',
        air_volleyball: '气排球',
        body: '维度与备份'
      },
      mobileTabs: {
        dashboard: { ico: '🏠', lbl: '总览' },
        workout: { ico: '🏋️', lbl: '训练' },
        nutrition: { ico: '🥗', lbl: '饮食' },
        insights: { ico: '📊', lbl: '复盘' }
      },
      drawerTabs: {
        calculator: '🔥 热量与评估',
        plans: '📋 方案推荐',
        exercises: '📖 动作百科',
        sleep: '😴 睡眠恢复',
        posture: '🧍 体态评估',
        air_volleyball: '🏐 气排球',
        body: '📏 维度与备份'
      }
    },
    zhetian: {
      brandTitle: '青莲渡',
      docTitle: '青莲渡 · 肉身问道台',
      faviconHref: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Crect width='24' height='24' rx='5.5' fill='%23f5efe2'/%3E%3Crect x='2' y='2' width='20' height='20' rx='4' fill='none' stroke='%231e6b63' stroke-width='1.8'/%3E%3Ccircle cx='12' cy='6.8' r='1.4' fill='%23c2342c'/%3E%3Cpath d='M12 9.2c2.1 2.4 2.4 4.8 0 7.2-2.4-2.4-2.1-4.8 0-7.2z' fill='%231e6b63'/%3E%3Cpath d='M6.8 12c2.1.3 3.5 1.7 4.1 3.9-2.2.1-3.7-1.3-4.1-3.9zM17.2 12c-2.1.3-3.5 1.7-4.1 3.9 2.2.1 3.7-1.3 4.1-3.9z' fill='%23b88928'/%3E%3C/svg%3E",
      brandIconSvg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><circle cx="12" cy="7.6" r="1.15" fill="currentColor" stroke="none"/><path d="M12 9.8c1.9 2.2 2.2 4.3 0 6.5-2.2-2.2-1.9-4.3 0-6.5z" fill="currentColor" fill-opacity="0.22"/><path d="M7.2 12.2c1.9.3 3.2 1.5 3.8 3.6-2 .1-3.4-1.2-3.8-3.6z"/><path d="M16.8 12.2c-1.9.3-3.2 1.5-3.8 3.6 2 .1 3.4-1.2 3.8-3.6z"/><path d="M7.8 18h8.4"/></svg>',
      drawerTitle: '青莲渡 · 秘境全览',
      demoTitle: '当前为七日演武示例',
      demoOnboardBtn: '🪷 六十息筑基建档',
      demoClearBtn: '散去示例，开启真实修行',
      moreNav: { ico: '⋯', lbl: '秘境' },
      fallbackPill: '道台',
      goalMarkerFrom: ' · 每日目标 ',
      goalMarkerTo: ' · 日需灵气 ',
      desktopTabs: {
        dashboard: '道台总览',
        workout: '苦修打卡',
        nutrition: '灵膳账本',
        insights: '悟道复盘',
        calculator: '灵气测算',
        plans: '帝经课表',
        exercises: '招式典籍',
        sleep: '吐纳养神',
        posture: '正骨塑形',
        air_volleyball: '🏐 气排球',
        body: '肉身玉简'
      },
      pillTabs: {
        dashboard: '道台',
        workout: '苦修打卡',
        nutrition: '灵膳账本',
        insights: '悟道复盘',
        calculator: '灵气测算',
        plans: '帝经课表',
        exercises: '招式典籍',
        sleep: '吐纳养神',
        posture: '正骨塑形',
        air_volleyball: '气排球',
        body: '肉身玉简'
      },
      mobileTabs: {
        dashboard: { ico: '🪷', lbl: '道台' },
        workout: { ico: '🏋️', lbl: '苦修' },
        nutrition: { ico: '🥗', lbl: '灵膳' },
        insights: { ico: '📊', lbl: '悟道' }
      },
      drawerTabs: {
        calculator: '🔥 灵气测算',
        plans: '📜 帝经课表',
        exercises: '📖 招式典籍',
        sleep: '🌙 吐纳养神',
        posture: '🧘 正骨塑形',
        air_volleyball: '🏐 气排球',
        body: '📏 肉身玉简'
      }
    }
  };

  function pad2(n) {
    const v = Math.max(0, Math.floor(Number(n) || 0));
    return v < 10 ? ('0' + v) : String(v);
  }

  function clampHour(v, fallback) {
    const n = Math.floor(Number(v));
    if (!isFinite(n)) return fallback;
    return Math.max(0, Math.min(23, n));
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeThemeId(id, fallback) {
    const k = String(id || '');
    if (THEME_MAP[k]) return k;
    const fb = String(fallback || 'light');
    return THEME_MAP[fb] ? fb : 'light';
  }

  function normalizeBrandingMode(mode) {
    const m = String(mode || '');
    return BRAND_MODES.indexOf(m) >= 0 ? m : 'auto_zhetian';
  }

  function ensureThemeState(st) {
    if (!st || typeof st !== 'object') return Object.assign({}, DEFAULT_PREFS);
    st.theme = normalizeThemeId(st.theme, 'light');
    const p = (st.themePrefs && typeof st.themePrefs === 'object') ? st.themePrefs : {};
    const norm = {
      autoDayNight: Boolean(p.autoDayNight),
      dayTheme: normalizeThemeId(p.dayTheme, 'aero_light'),
      nightTheme: normalizeThemeId(p.nightTheme, 'aurora'),
      dayStartHour: clampHour(p.dayStartHour !== undefined ? p.dayStartHour : DEFAULT_PREFS.dayStartHour, DEFAULT_PREFS.dayStartHour),
      nightStartHour: clampHour(p.nightStartHour !== undefined ? p.nightStartHour : DEFAULT_PREFS.nightStartHour, DEFAULT_PREFS.nightStartHour),
      workoutFireEnabled: Boolean(p.workoutFireEnabled),
      workoutFireTheme: normalizeThemeId(p.workoutFireTheme, 'ember'),
      brandingMode: normalizeBrandingMode(p.brandingMode),
      splashEnabled: p.splashEnabled !== false,
      syncToCloud: p.syncToCloud !== false,
      updatedAt: Number(p.updatedAt) || 0
    };
    st.themePrefs = norm;
    return norm;
  }

  function resolveEffectiveTheme(ctx, nowDate) {
    const st = (ctx && ctx.appState && typeof ctx.appState === 'object') ? ctx.appState : {};
    const prefs = ensureThemeState(st);
    const todayStr = (ctx && typeof ctx.getLocalDateStr === 'function') ? ctx.getLocalDateStr() : '';
    const isTodayTraining = Boolean(ctx && typeof ctx.isDayTrainedInPlan === 'function' && ctx.isDayTrainedInPlan(todayStr));
    const hasActiveWorkout = Boolean(st.activeWorkout);

    let id = normalizeThemeId(st.theme, 'light');
    let reason = 'manual';
    let reasonLabel = '🎨 手动固定主题';

    if (prefs.workoutFireEnabled && (hasActiveWorkout || isTodayTraining)) {
      id = normalizeThemeId(prefs.workoutFireTheme, 'ember');
      reason = hasActiveWorkout ? 'workout_active' : 'workout_day';
      reasonLabel = hasActiveWorkout ? '🔥 训练打卡中自动切热血主题' : '🔥 今日训练日自动切热血主题';
    } else if (prefs.autoDayNight) {
      const dt = (nowDate && typeof nowDate.getHours === 'function') ? nowDate : new Date();
      const hour = dt.getHours();
      const dayH = prefs.dayStartHour;
      const nightH = prefs.nightStartHour;
      const isDay = dayH < nightH
        ? (hour >= dayH && hour < nightH)
        : (hour >= dayH || hour < nightH);
      id = isDay
        ? normalizeThemeId(prefs.dayTheme, 'aero_light')
        : normalizeThemeId(prefs.nightTheme, 'aurora');
      reason = isDay ? 'auto_day' : 'auto_night';
      reasonLabel = isDay
        ? ('☀️ 日间自动（' + pad2(dayH) + ':00–' + pad2(nightH) + ':00）')
        : ('🌙 夜间自动（' + pad2(nightH) + ':00–' + pad2(dayH) + ':00）');
    }

    return {
      id: id,
      theme: THEME_MAP[id],
      reason: reason,
      reasonLabel: reasonLabel,
      isTodayTraining: isTodayTraining,
      hasActiveWorkout: hasActiveWorkout,
      prefs: prefs
    };
  }

  function isZhetianBrandActive(ctx, nowDate, preResolved) {
    const res = preResolved || resolveEffectiveTheme(ctx, nowDate);
    const mode = res.prefs.brandingMode;
    if (mode === 'always_zhetian') return true;
    if (mode === 'classic') return false;
    return Boolean(res.theme && res.theme.group === 'zhetian');
  }

  function getTabLabel(tabId, ctx) {
    const isZt = isZhetianBrandActive(ctx);
    const pack = isZt ? BRAND_CATALOG.zhetian : BRAND_CATALOG.classic;
    return pack.pillTabs[tabId] || pack.fallbackPill;
  }

  function syncBrandingDOM(ctx, preResolved) {
    if (typeof document === 'undefined') return false;
    const isZt = isZhetianBrandActive(ctx, undefined, preResolved);
    const pack = isZt ? BRAND_CATALOG.zhetian : BRAND_CATALOG.classic;
    const getById = document.getElementById ? function (id) { return document.getElementById(id); } : function () { return null; };
    const qAll = document.querySelectorAll ? function (sel) { return document.querySelectorAll(sel) || []; } : function () { return []; };

    const brandEl = getById('brand-title');
    if (brandEl) brandEl.textContent = pack.brandTitle;

    if (typeof document.title === 'string' || 'title' in document) {
      document.title = pack.docTitle;
    }

    const favEl = getById('app-favicon');
    if (favEl && favEl.setAttribute) favEl.setAttribute('href', pack.faviconHref);

    const iconEl = getById('brand-icon');
    if (iconEl && pack.brandIconSvg) iconEl.innerHTML = pack.brandIconSvg;

    qAll('#main-nav [data-tab]').forEach(function (btn) {
      const tab = btn.getAttribute('data-tab');
      if (pack.desktopTabs[tab]) btn.textContent = pack.desktopTabs[tab];
    });

    qAll('#mobile-bottom-nav [data-tab]').forEach(function (btn) {
      const tab = btn.getAttribute('data-tab');
      const spec = pack.mobileTabs[tab];
      if (!spec) return;
      const icoEl = btn.querySelector ? btn.querySelector('.mobile-nav-ico') : null;
      const lblEl = btn.querySelector ? btn.querySelector('.mobile-nav-lbl') : null;
      if (icoEl) icoEl.textContent = spec.ico;
      if (lblEl) lblEl.textContent = spec.lbl;
    });

    const moreBtn = getById('btn-mobile-more-nav');
    if (moreBtn) {
      const mIco = moreBtn.querySelector ? moreBtn.querySelector('.mobile-nav-ico') : null;
      const mLbl = moreBtn.querySelector ? moreBtn.querySelector('.mobile-nav-lbl') : null;
      if (mIco) mIco.textContent = pack.moreNav.ico;
      if (mLbl) mLbl.textContent = pack.moreNav.lbl;
    }

    qAll('#mobile-more-drawer [data-tab]').forEach(function (btn) {
      const tab = btn.getAttribute('data-tab');
      if (pack.drawerTabs[tab]) btn.textContent = pack.drawerTabs[tab];
    });

    const drawerTitle = getById('mobile-more-drawer-title');
    if (drawerTitle) drawerTitle.textContent = pack.drawerTitle;

    const demoTitle = getById('demo-mode-title');
    if (demoTitle) demoTitle.textContent = pack.demoTitle;
    const demoOb = getById('btn-open-onboarding-banner');
    if (demoOb) demoOb.textContent = pack.demoOnboardBtn;
    const demoClr = getById('btn-clear-demo');
    if (demoClr) demoClr.textContent = pack.demoClearBtn;

    const goalEl = getById('header-goal-summary');
    if (goalEl && typeof goalEl.textContent === 'string' && goalEl.textContent.indexOf(pack.goalMarkerFrom) !== -1) {
      goalEl.textContent = goalEl.textContent.replace(pack.goalMarkerFrom, pack.goalMarkerTo);
    }

    const activeTab = (ctx && ctx.uiState && ctx.uiState.activeTab) || '';
    const mobPill = getById('mobile-active-page-pill');
    if (mobPill && activeTab) {
      mobPill.textContent = pack.pillTabs[activeTab] || pack.fallbackPill;
    }
    return isZt;
  }

  function applyTheme(ctx, nowDate) {
    const res = resolveEffectiveTheme(ctx, nowDate);
    if (typeof document !== 'undefined' && document.documentElement) {
      const root = document.documentElement;
      if (res.theme.isDark) root.setAttribute('data-theme', 'dark');
      else root.removeAttribute('data-theme');

      if (res.id === 'light' || res.id === 'dark') root.removeAttribute('data-skin');
      else root.setAttribute('data-skin', res.id);

      const lbl = document.getElementById ? document.getElementById('theme-toggle-label') : null;
      if (lbl) lbl.textContent = res.theme.shortLabel;

      const themeMeta = document.querySelector ? document.querySelector('meta[name="theme-color"]') : null;
      if (themeMeta && themeMeta.setAttribute) {
        themeMeta.setAttribute('content', res.theme.themeColor);
      }

      syncBrandingDOM(ctx, res);
    }
    return res;
  }

  function applyManualSkin(skinId, ctx) {
    if (!ctx || !ctx.appState) return null;
    const picked = normalizeThemeId(skinId, 'light');
    const before = resolveEffectiveTheme(ctx);
    const prefs = before.prefs;
    ctx.appState.theme = picked;
    prefs.updatedAt = Date.now();
    let pausedAuto = false;
    if (prefs.autoDayNight) {
      prefs.autoDayNight = false;
      pausedAuto = true;
    }
    if (prefs.workoutFireEnabled && (before.hasActiveWorkout || before.isTodayTraining)) {
      prefs.workoutFireEnabled = false;
      pausedAuto = true;
    }
    const res = applyTheme(ctx);
    if (typeof ctx.persistState === 'function') ctx.persistState();
    if (typeof ctx.showToast === 'function') {
      const name = THEME_MAP[picked].name;
      ctx.showToast(pausedAuto
        ? ('已切换至「' + name + '」（已暂关自动换肤，可在主题设置中重新开启）')
        : ('已切换主题：' + name));
    }
    return res;
  }

  function isDarkActive(ctx, nowDate) {
    return Boolean(resolveEffectiveTheme(ctx, nowDate).theme.isDark);
  }

  function buildThemeOptionsHtml(ids, selectedId) {
    return ids.map(function (tid) {
      const t = THEME_MAP[tid];
      if (!t) return '';
      return '<option value="' + esc(t.id) + '"' + (t.id === selectedId ? ' selected' : '') + '>' + esc(t.shortLabel + ' ' + t.name) + '</option>';
    }).join('');
  }

  function buildHourOptionsHtml(hours, selectedHour) {
    const list = hours.indexOf(selectedHour) >= 0 ? hours : hours.concat([selectedHour]).sort(function (a, b) { return a - b; });
    return list.map(function (h) {
      return '<option value="' + h + '"' + (h === selectedHour ? ' selected' : '') + '>' + pad2(h) + ':00</option>';
    }).join('');
  }

  function renderSkinCardsHtml(list, activeId) {
    return list.map(function (t) {
      const isActive = activeId === t.id;
      const dots = t.swatches.slice(0, 4).map(function (hex) {
        return '<span class="theme-skin-dot" style="background:' + esc(hex) + ';"></span>';
      }).join('');
      return (
        '<button type="button" class="theme-skin-card' + (isActive ? ' active' : '') + '" data-pick-theme="' + esc(t.id) + '" aria-pressed="' + (isActive ? 'true' : 'false') + '">' +
          '<div class="theme-skin-preview" style="background:' + esc(t.previewBg) + ';">' +
            '<div class="theme-skin-preview-bar" style="background:' + esc(t.previewAccent) + ';"></div>' +
            '<div class="theme-skin-preview-dots">' + dots + '</div>' +
          '</div>' +
          '<div class="theme-skin-meta">' +
            '<div class="theme-skin-name">' + esc(t.shortLabel.split(' ')[0] + ' ' + t.name) + '</div>' +
            '<div class="theme-skin-tag-row">' +
              '<span class="theme-skin-tag">' + esc(t.tag) + '</span>' +
              (isActive ? '<span class="theme-skin-cur">✓ 当前</span>' : '') +
            '</div>' +
          '</div>' +
        '</button>'
      );
    }).join('');
  }

  function renderThemeModalBody(ctx) {
    const res = resolveEffectiveTheme(ctx);
    const prefs = res.prefs;
    const allIds = THEMES.map(function (t) { return t.id; });
    const classicThemes = THEMES.filter(function (t) { return t.group !== 'zhetian'; });
    const zhetianThemes = THEMES.filter(function (t) { return t.group === 'zhetian'; });
    const quickDarkLabel = res.theme.isDark ? '切回经典浅色' : '切回经典深色';
    const dayHint = (res.hasActiveWorkout || res.isTodayTraining)
      ? ('今日判定：' + (res.hasActiveWorkout ? '训练打卡中' : '训练日') + '（开启即刻生效）')
      : '今日判定：休息日（开始训练打卡时自动切换）';

    return (
      '<div id="theme-picker-root" class="space-y-3">' +
        '<div class="theme-status-bar">' +
          '<div class="min-w-0">' +
            '<div class="fs-13 fw-700">' + esc(res.theme.shortLabel.split(' ')[0] + ' ' + res.theme.name) + ' <span class="text-muted fw-500">· ' + esc(res.theme.en) + '</span></div>' +
            '<div class="fs-12 text-muted mt-05">' + esc(res.reasonLabel) + '</div>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-1">' +
            '<span class="badge tabular" title="PWA 手机顶栏主题色">' +
              '<span class="theme-color-chip" style="background:' + esc(res.theme.themeColor) + ';"></span>' +
              esc(res.theme.themeColor.toUpperCase()) +
            '</span>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-theme-quick-dark">' + esc(quickDarkLabel) + '</button>' +
          '</div>' +
        '</div>' +

        '<div class="space-y-2">' +
          '<div class="theme-group-header">' +
            '<span class="fs-12 fw-700">✨ 经典与现代主题（8 套）</span>' +
          '</div>' +
          '<div class="theme-skin-grid" role="group" aria-label="选择经典与现代皮肤">' +
            renderSkinCardsHtml(classicThemes, res.id) +
          '</div>' +
        '</div>' +

        '<div class="space-y-2">' +
          '<div class="theme-group-header">' +
            '<span class="fs-12 fw-700">🐉 《遮天》修行国风专题（4 套）</span>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-theme-preset-zhetian">☀️🌙 一键设「青莲昼 / 青铜夜 / 圣体练」</button>' +
          '</div>' +
          '<div class="theme-skin-grid" role="group" aria-label="选择遮天国风皮肤">' +
            renderSkinCardsHtml(zhetianThemes, res.id) +
          '</div>' +
        '</div>' +

        '<div class="card theme-smart-card">' +
          '<div class="fw-700 fs-13 mb-2">⚙️ 智能联动与同步</div>' +
          '<div class="space-y-2">' +
            '<div class="theme-smart-row">' +
              '<div class="flex items-center justify-between gap-2">' +
                '<div class="min-w-0">' +
                  '<div class="fw-600 fs-13">🌅 日夜自动切换</div>' +
                  '<div class="fs-12 text-muted">按本地时间自动切换白天/夜间皮肤</div>' +
                '</div>' +
                '<button type="button" class="btn btn-xs ' + (prefs.autoDayNight ? 'btn-primary' : 'btn-secondary') + '" id="btn-theme-toggle-daynight">' +
                  (prefs.autoDayNight ? '已开启' : '未开启') +
                '</button>' +
              '</div>' +
              '<div class="theme-select-grid mt-2">' +
                '<label class="theme-field"><span class="fs-12 text-muted">日间皮肤</span>' +
                  '<select class="select input-sm" id="theme-day-select">' + buildThemeOptionsHtml(allIds, prefs.dayTheme) + '</select>' +
                '</label>' +
                '<label class="theme-field"><span class="fs-12 text-muted">夜间皮肤</span>' +
                  '<select class="select input-sm" id="theme-night-select">' + buildThemeOptionsHtml(allIds, prefs.nightTheme) + '</select>' +
                '</label>' +
                '<label class="theme-field"><span class="fs-12 text-muted">日间开始</span>' +
                  '<select class="select input-sm" id="theme-day-hour">' + buildHourOptionsHtml(DAY_HOURS, prefs.dayStartHour) + '</select>' +
                '</label>' +
                '<label class="theme-field"><span class="fs-12 text-muted">夜间开始</span>' +
                  '<select class="select input-sm" id="theme-night-hour">' + buildHourOptionsHtml(NIGHT_HOURS, prefs.nightStartHour) + '</select>' +
                '</label>' +
              '</div>' +
            '</div>' +

            '<div class="theme-smart-row">' +
              '<div class="flex items-center justify-between gap-2">' +
                '<div class="min-w-0">' +
                  '<div class="fw-600 fs-13">🔥 训练日自动切热血主题</div>' +
                  '<div class="fs-12 text-muted">' + esc(dayHint) + '</div>' +
                '</div>' +
                '<button type="button" class="btn btn-xs ' + (prefs.workoutFireEnabled ? 'btn-primary' : 'btn-secondary') + '" id="btn-theme-toggle-fire">' +
                  (prefs.workoutFireEnabled ? '已开启' : '未开启') +
                '</button>' +
              '</div>' +
              '<div class="mt-2">' +
                '<label class="theme-field"><span class="fs-12 text-muted">热血主题</span>' +
                  '<select class="select input-sm" id="theme-fire-select">' + buildThemeOptionsHtml(FIRE_THEME_IDS, prefs.workoutFireTheme) + '</select>' +
                '</label>' +
              '</div>' +
            '</div>' +

            '<div class="theme-smart-row">' +
              '<div class="flex flex-wrap items-center justify-between gap-2">' +
                '<div class="min-w-0">' +
                  '<div class="fw-600 fs-13">🪷 名称、标签与开屏联动（青莲渡 · 方案 A）</div>' +
                  '<div class="fs-12 text-muted">当前生效：' + (isZhetianBrandActive(ctx, undefined, res) ? '青莲渡 · 道台标签' : 'FitCraft · 经典标签') + '</div>' +
                '</div>' +
                '<div class="flex flex-wrap items-center gap-1">' +
                  '<button type="button" class="btn btn-xs ' + (prefs.splashEnabled ? 'btn-primary' : 'btn-secondary') + '" id="btn-theme-toggle-splash">' +
                    (prefs.splashEnabled ? '开屏仪式:开' : '开屏仪式:关') +
                  '</button>' +
                  '<button type="button" class="btn btn-xs btn-secondary" id="btn-zt-preview-splash">🪷 预览青莲渡开屏</button>' +
                '</div>' +
              '</div>' +
              '<div class="mt-2">' +
                '<label class="theme-field"><span class="fs-12 text-muted">名称与标签模式</span>' +
                  '<select class="select input-sm" id="theme-brand-mode-select">' +
                    '<option value="auto_zhetian"' + (prefs.brandingMode === 'auto_zhetian' ? ' selected' : '') + '>跟随遮天皮肤自动切换（默认）</option>' +
                    '<option value="always_zhetian"' + (prefs.brandingMode === 'always_zhetian' ? ' selected' : '') + '>全皮肤固定「青莲渡」</option>' +
                    '<option value="classic"' + (prefs.brandingMode === 'classic' ? ' selected' : '') + '>全皮肤保持经典原名</option>' +
                  '</select>' +
                '</label>' +
              '</div>' +
            '</div>' +

            '<div class="theme-smart-row">' +
              '<div class="flex items-center justify-between gap-2">' +
                '<div class="min-w-0">' +
                  '<div class="fw-600 fs-13">☁️ CloudSync 跨端同步主题偏好</div>' +
                  '<div class="fs-12 text-muted">关闭后本机保留独立皮肤，不被云端覆盖</div>' +
                '</div>' +
                '<button type="button" class="btn btn-xs ' + (prefs.syncToCloud ? 'btn-primary' : 'btn-secondary') + '" id="btn-theme-toggle-cloud">' +
                  (prefs.syncToCloud ? '跨端同步:开' : '仅本机:关') +
                '</button>' +
              '</div>' +
            '</div>' +

            '<div class="theme-smart-row flex flex-wrap items-center justify-between gap-2">' +
              '<span class="fs-12 text-muted">📱 PWA 状态栏 / 顶栏色已自动联动</span>' +
              '<span class="badge tabular">' +
                '<span class="theme-color-chip" style="background:' + esc(res.theme.themeColor) + ';"></span>' +
                'theme-color: ' + esc(res.theme.themeColor) +
              '</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function refreshModalBody(ctx) {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const mb = document.getElementById('modal-body');
    if (mb && document.getElementById('theme-picker-root')) {
      mb.innerHTML = renderThemeModalBody(ctx);
    }
  }

  function openThemeModal(ctx) {
    if (!ctx || typeof ctx.openModal !== 'function') return false;
    ctx.openModal(
      '🎨 主题皮肤与智能联动（12 套）',
      '8 套经典/现代皮肤 + 4 套《遮天》国风皮肤，即时预览无刷新切换',
      renderThemeModalBody(ctx)
    );
    return true;
  }

  function handleClick(target, ctx) {
    if (!target || !ctx || !ctx.appState) return false;
    const id = target.id || '';
    const hasPick = typeof target.hasAttribute === 'function' && target.hasAttribute('data-pick-theme');

    if (hasPick) {
      applyManualSkin(target.getAttribute('data-pick-theme'), ctx);
      refreshModalBody(ctx);
      return true;
    }

    if (id === 'btn-theme-preset-zhetian') {
      const prefs = ensureThemeState(ctx.appState);
      prefs.autoDayNight = true;
      prefs.dayTheme = 'zt_lotus';
      prefs.nightTheme = 'zt_bronze';
      prefs.workoutFireEnabled = true;
      prefs.workoutFireTheme = 'zt_saint';
      ctx.appState.theme = 'zt_bronze';
      prefs.updatedAt = Date.now();
      applyTheme(ctx);
      if (typeof ctx.persistState === 'function') ctx.persistState();
      refreshModalBody(ctx);
      if (typeof ctx.showToast === 'function') {
        ctx.showToast('已启用《遮天》智能换肤：白天苦海青莲 / 夜晚九龙青铜 / 训练日荒古圣体');
      }
      return true;
    }

    if (id === 'btn-theme-quick-dark') {
      const cur = resolveEffectiveTheme(ctx);
      const prefs = cur.prefs;
      const nextId = cur.theme.isDark ? 'light' : 'dark';
      ctx.appState.theme = nextId;
      prefs.autoDayNight = false;
      prefs.workoutFireEnabled = false;
      prefs.updatedAt = Date.now();
      applyTheme(ctx);
      if (typeof ctx.persistState === 'function') ctx.persistState();
      refreshModalBody(ctx);
      if (typeof ctx.showToast === 'function') ctx.showToast('已切换至' + THEME_MAP[nextId].name);
      return true;
    }

    if (id === 'btn-theme-toggle-daynight') {
      const prefs = ensureThemeState(ctx.appState);
      prefs.autoDayNight = !prefs.autoDayNight;
      prefs.updatedAt = Date.now();
      const res = applyTheme(ctx);
      if (typeof ctx.persistState === 'function') ctx.persistState();
      refreshModalBody(ctx);
      if (typeof ctx.showToast === 'function') {
        ctx.showToast(prefs.autoDayNight ? ('已开启日夜自动切换，当前应用：' + res.theme.name) : '已关闭日夜自动切换');
      }
      return true;
    }

    if (id === 'btn-theme-toggle-fire') {
      const prefs = ensureThemeState(ctx.appState);
      prefs.workoutFireEnabled = !prefs.workoutFireEnabled;
      prefs.updatedAt = Date.now();
      const res = applyTheme(ctx);
      if (typeof ctx.persistState === 'function') ctx.persistState();
      refreshModalBody(ctx);
      if (typeof ctx.showToast === 'function') {
        ctx.showToast(prefs.workoutFireEnabled
          ? ('已开启训练日热血换肤，当前应用：' + res.theme.name)
          : '已关闭训练日热血换肤');
      }
      return true;
    }

    if (id === 'btn-theme-toggle-splash') {
      const prefs = ensureThemeState(ctx.appState);
      prefs.splashEnabled = !prefs.splashEnabled;
      prefs.updatedAt = Date.now();
      if (typeof ctx.persistState === 'function') ctx.persistState();
      refreshModalBody(ctx);
      if (typeof ctx.showToast === 'function') {
        ctx.showToast(prefs.splashEnabled ? '已开启青莲渡开屏仪式（冷启动 1.25 秒可轻触跳过）' : '已关闭开屏仪式，下次直接进入道台');
      }
      return true;
    }

    if (id === 'btn-theme-toggle-cloud') {
      const prefs = ensureThemeState(ctx.appState);
      prefs.syncToCloud = !prefs.syncToCloud;
      prefs.updatedAt = Date.now();
      if (typeof ctx.persistState === 'function') ctx.persistState();
      refreshModalBody(ctx);
      if (typeof ctx.showToast === 'function') {
        ctx.showToast(prefs.syncToCloud ? '已开启 CloudSync 跨端同步主题偏好' : '已设为仅本机保留主题（不被云端覆盖）');
      }
      return true;
    }

    return false;
  }

  function handleChange(target, ctx) {
    if (!target || !ctx || !ctx.appState) return false;
    const id = target.id || '';
    if (['theme-day-select', 'theme-night-select', 'theme-day-hour', 'theme-night-hour', 'theme-fire-select', 'theme-brand-mode-select'].indexOf(id) === -1) {
      return false;
    }
    const prefs = ensureThemeState(ctx.appState);
    if (id === 'theme-day-select') prefs.dayTheme = normalizeThemeId(target.value, 'aero_light');
    else if (id === 'theme-night-select') prefs.nightTheme = normalizeThemeId(target.value, 'aurora');
    else if (id === 'theme-day-hour') prefs.dayStartHour = clampHour(target.value, 7);
    else if (id === 'theme-night-hour') prefs.nightStartHour = clampHour(target.value, 19);
    else if (id === 'theme-fire-select') prefs.workoutFireTheme = normalizeThemeId(target.value, 'ember');
    else if (id === 'theme-brand-mode-select') prefs.brandingMode = normalizeBrandingMode(target.value);
    prefs.updatedAt = Date.now();
    applyTheme(ctx);
    if (typeof ctx.persistState === 'function') ctx.persistState();
    refreshModalBody(ctx);
    if (id === 'theme-brand-mode-select' && typeof ctx.showToast === 'function') {
      const labels = { auto_zhetian: '跟随遮天皮肤自动切换', always_zhetian: '全皮肤固定「青莲渡」', classic: '全皮肤保持经典原名' };
      ctx.showToast('已切换名称模式：' + (labels[prefs.brandingMode] || prefs.brandingMode));
    }
    return true;
  }

  global.FitCraftThemes = {
    VERSION: 'v20261252',
    THEMES: THEMES,
    THEME_MAP: THEME_MAP,
    FIRE_THEME_IDS: FIRE_THEME_IDS,
    BRAND_CATALOG: BRAND_CATALOG,
    DEFAULT_PREFS: DEFAULT_PREFS,
    normalizeThemeId: normalizeThemeId,
    ensureThemeState: ensureThemeState,
    resolveEffectiveTheme: resolveEffectiveTheme,
    isZhetianBrandActive: isZhetianBrandActive,
    getTabLabel: getTabLabel,
    syncBrandingDOM: syncBrandingDOM,
    applyTheme: applyTheme,
    applyManualSkin: applyManualSkin,
    isDarkActive: isDarkActive,
    renderThemeModalBody: renderThemeModalBody,
    openThemeModal: openThemeModal,
    handleClick: handleClick,
    handleChange: handleChange
  };
})(typeof window !== 'undefined' ? window : globalThis);
