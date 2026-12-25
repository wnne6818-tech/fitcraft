/* FitCraft Module: 8-Skin Theme Engine & Smart Modes (v20261243)
   - 8 skins: Classic Light, Classic Dark, Cyber Neon, Iron Forge, Obsidian Gold, Aurora Glass, Tactical Stealth, Aero Daylight
   - Smart modes: Day/Night auto-switch, Workout-Day fire theme, CloudSync cross-device sync toggle, PWA theme-color sync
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
    }
  ];

  const THEME_MAP = Object.create(null);
  THEMES.forEach(function (t) { THEME_MAP[t.id] = t; });

  const FIRE_THEME_IDS = ['ember', 'cyber', 'tactical', 'obsidian_gold', 'aurora', 'dark'];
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
    syncToCloud: true,
    updatedAt: 0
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

  function renderThemeModalBody(ctx) {
    const res = resolveEffectiveTheme(ctx);
    const prefs = res.prefs;
    const allIds = THEMES.map(function (t) { return t.id; });
    const quickDarkLabel = res.theme.isDark ? '切回经典浅色' : '切回经典深色';
    const dayHint = (res.hasActiveWorkout || res.isTodayTraining)
      ? ('今日判定：' + (res.hasActiveWorkout ? '训练打卡中' : '训练日') + '（开启即刻生效）')
      : '今日判定：休息日（开始训练打卡时自动切换）';

    const cardsHtml = THEMES.map(function (t) {
      const isActive = res.id === t.id;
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

        '<div class="theme-skin-grid" role="group" aria-label="选择工作台皮肤">' +
          cardsHtml +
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
      '🎨 主题皮肤与智能联动（8 套）',
      '精选 6 套酷炫新皮肤 + 保留原版经典浅色/深色，即时预览无刷新切换',
      renderThemeModalBody(ctx)
    );
    return true;
  }

  function handleClick(target, ctx) {
    if (!target || !ctx || !ctx.appState) return false;
    const id = target.id || '';
    const hasPick = typeof target.hasAttribute === 'function' && target.hasAttribute('data-pick-theme');

    if (hasPick) {
      const picked = normalizeThemeId(target.getAttribute('data-pick-theme'), 'light');
      const prefs = ensureThemeState(ctx.appState);
      const before = resolveEffectiveTheme(ctx);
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
      applyTheme(ctx);
      if (typeof ctx.persistState === 'function') ctx.persistState();
      refreshModalBody(ctx);
      if (typeof ctx.showToast === 'function') {
        const name = THEME_MAP[picked].name;
        ctx.showToast(pausedAuto
          ? ('已切换至「' + name + '」（已暂关自动换肤，可在下方重新开启）')
          : ('已切换主题：' + name));
      }
      return true;
    }

    if (id === 'btn-theme-quick-dark') {
      const prefs = ensureThemeState(ctx.appState);
      const cur = resolveEffectiveTheme(ctx);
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
    if (['theme-day-select', 'theme-night-select', 'theme-day-hour', 'theme-night-hour', 'theme-fire-select'].indexOf(id) === -1) {
      return false;
    }
    const prefs = ensureThemeState(ctx.appState);
    if (id === 'theme-day-select') prefs.dayTheme = normalizeThemeId(target.value, 'aero_light');
    else if (id === 'theme-night-select') prefs.nightTheme = normalizeThemeId(target.value, 'aurora');
    else if (id === 'theme-day-hour') prefs.dayStartHour = clampHour(target.value, 7);
    else if (id === 'theme-night-hour') prefs.nightStartHour = clampHour(target.value, 19);
    else if (id === 'theme-fire-select') prefs.workoutFireTheme = normalizeThemeId(target.value, 'ember');
    prefs.updatedAt = Date.now();
    applyTheme(ctx);
    if (typeof ctx.persistState === 'function') ctx.persistState();
    refreshModalBody(ctx);
    return true;
  }

  global.FitCraftThemes = {
    VERSION: 'v20261243',
    THEMES: THEMES,
    THEME_MAP: THEME_MAP,
    DEFAULT_PREFS: DEFAULT_PREFS,
    normalizeThemeId: normalizeThemeId,
    ensureThemeState: ensureThemeState,
    resolveEffectiveTheme: resolveEffectiveTheme,
    applyTheme: applyTheme,
    isDarkActive: isDarkActive,
    renderThemeModalBody: renderThemeModalBody,
    openThemeModal: openThemeModal,
    handleClick: handleClick,
    handleChange: handleChange
  };
})(typeof window !== 'undefined' ? window : globalThis);
