/* FitCraft Module: Full Suite Upgrades (#1 Camera Barcode, #2 Exercise Picker & Custom, #3 Custom Foods Mgr, #6 NL/Voice Meal UI, #7 Carb Cycling & Calorie Bank, #8 PR Wall & DOTS, #9 Goal Forecast & Plateau Breaker, #10 Custom Plan Builder & Share Code, #11 Printable Monthly Report) */
(function (g) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function round1(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function localDateStr(dateInput) {
    const d = dateInput ? new Date(dateInput) : new Date();
    if (isNaN(d.getTime())) return localDateStr();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function addDaysStr(dateStr, delta) {
    const p = String(dateStr || localDateStr()).split('-').map(Number);
    const d = new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
    d.setDate(d.getDate() + delta);
    return localDateStr(d);
  }

  function encodeB64Url(str) {
    return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeB64Url(b64) {
    let norm = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
    while (norm.length % 4) norm += '=';
    return decodeURIComponent(escape(atob(norm)));
  }

  const DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

  function ensureSuiteState(st) {
    if (!st || typeof st !== 'object') return st;
    if (!Array.isArray(st.customExercises)) st.customExercises = [];
    if (!Array.isArray(st.favoriteExerciseIds)) st.favoriteExerciseIds = [];
    if (!Array.isArray(st.pinnedFoodIds)) st.pinnedFoodIds = [];
    if (!Array.isArray(st.customPlans)) st.customPlans = [];
    if (!st.deletedIds || typeof st.deletedIds !== 'object') st.deletedIds = {};
    if (!st.carbCycle || typeof st.carbCycle !== 'object') {
      st.carbCycle = {
        enabled: false,
        mode: 'train_split',
        dayTypes: ['med', 'low', 'high', 'low', 'med', 'high', 'low'],
        highCarbDeltaKcal: 250,
        lowCarbDeltaKcal: -200
      };
    } else if (!Array.isArray(st.carbCycle.dayTypes) || st.carbCycle.dayTypes.length !== 7) {
      st.carbCycle.dayTypes = ['med', 'low', 'high', 'low', 'med', 'high', 'low'];
    }
    if (!st.calorieBank || typeof st.calorieBank !== 'object') {
      st.calorieBank = {
        enabled: false,
        eventDayIdx: 5,
        reserveKcal: 500,
        spreadDays: 5
      };
    }
    return st;
  }

  // ==================================================================
  // #1 Live Camera Barcode Scanner (getUserMedia + BarcodeDetector)
  // ==================================================================
  const CameraBarcodeScanner = (function () {
    let stream = null;
    let pollId = null;
    let active = false;

    function isLiveSupported() {
      return Boolean(
        typeof navigator !== 'undefined' &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === 'function' &&
        typeof g.BarcodeDetector === 'function'
      );
    }

    function stop() {
      active = false;
      if (pollId) {
        clearInterval(pollId);
        pollId = null;
      }
      if (stream) {
        try {
          stream.getTracks().forEach(function (t) {
            if (t && typeof t.stop === 'function') t.stop();
          });
        } catch (e) {}
        stream = null;
      }
      if (typeof document !== 'undefined') {
        const video = document.getElementById('barcode-camera-video');
        if (video) {
          try { video.srcObject = null; } catch (e) {}
        }
        const wrap = document.getElementById('barcode-camera-wrap');
        if (wrap && wrap.classList) wrap.classList.add('hidden');
        const stopBtn = document.getElementById('btn-stop-camera-barcode');
        if (stopBtn && stopBtn.classList) stopBtn.classList.add('hidden');
      }
    }

    async function start(onDetected, onStatus) {
      stop();
      const setMsg = function (msg) {
        if (typeof document !== 'undefined') {
          const el = document.getElementById('barcode-camera-status');
          if (el) el.textContent = msg;
        }
        if (typeof onStatus === 'function') onStatus(msg);
      };
      if (!isLiveSupported()) {
        setMsg('当前浏览器暂不支持原生实时扫码，可点击「拍条码照片识码」或手动输入条形码');
        return { ok: false, reason: 'unsupported' };
      }
      try {
        const wrap = document.getElementById('barcode-camera-wrap');
        const stopBtn = document.getElementById('btn-stop-camera-barcode');
        const video = document.getElementById('barcode-camera-video');
        if (!video) return { ok: false, reason: 'no_video' };
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        video.srcObject = stream;
        if (wrap && wrap.classList) wrap.classList.remove('hidden');
        if (stopBtn && stopBtn.classList) stopBtn.classList.remove('hidden');
        if (typeof video.play === 'function') {
          await video.play().catch(function () {});
        }
        active = true;
        setMsg('正在识别条形码，请保持清晰对焦...');
        const detector = new g.BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128']
        });
        pollId = setInterval(async function () {
          if (!active || !video || video.readyState < 2) return;
          try {
            const codes = await detector.detect(video);
            if (codes && codes.length && codes[0].rawValue) {
              const raw = String(codes[0].rawValue).trim();
              stop();
              if (typeof onDetected === 'function') onDetected(raw);
            }
          } catch (e) {}
        }, 250);
        return { ok: true };
      } catch (err) {
        stop();
        const msg = '无法开启摄像头：' + ((err && err.message) || '权限被拒绝或设备无摄像头');
        setMsg(msg);
        return { ok: false, reason: 'error', message: msg };
      }
    }

    return {
      isLiveSupported: isLiveSupported,
      start: start,
      stop: stop
    };
  })();

  // ==================================================================
  // #2 Searchable Exercise Picker & Custom Exercise CRUD
  // ==================================================================
  function filterPickerExercises(allExercises, filters, favIds) {
    const f = filters || { search: '', filter: 'all' };
    const q = String(f.search || '').trim().toLowerCase();
    const favSet = new Set(Array.isArray(favIds) ? favIds : []);
    return (allExercises || []).filter(function (ex) {
      if (!ex) return false;
      if (f.filter === 'fav' && !favSet.has(ex.id)) return false;
      else if (f.filter === 'custom' && !ex.isCustom) return false;
      else if (f.filter && f.filter !== 'all' && f.filter !== 'fav' && f.filter !== 'custom' && ex.muscle !== f.filter) return false;
      if (q) {
        const hay = (String(ex.name || '') + ' ' + String(ex.enName || '') + ' ' + String(ex.muscle || '') + ' ' + String(ex.equipment || '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }).sort(function (a, b) {
      const af = favSet.has(a.id) ? 1 : 0;
      const bf = favSet.has(b.id) ? 1 : 0;
      if (bf !== af) return bf - af;
      return (b.isCustom ? 1 : 0) - (a.isCustom ? 1 : 0);
    });
  }

  function renderExercisePickerResultsHtml(allExercises, filters, favIds, muscleLabels, equipLabels) {
    const list = filterPickerExercises(allExercises, filters, favIds);
    const favSet = new Set(Array.isArray(favIds) ? favIds : []);
    const mLabels = muscleLabels || {};
    const eLabels = equipLabels || {};
    if (!list.length) {
      return '<div class="fs-13 text-muted" style="padding:20px;text-align:center;background:var(--secondary);border-radius:10px;">未找到匹配动作，可尝试清空关键词或点击下方「新建自定义动作」。</div>';
    }
    return '<div class="fs-12 text-muted mb-2">匹配 <strong>' + list.length + '</strong> 个动作（收藏与自定义动作优先置顶）</div>' +
      '<div class="space-y-2">' +
      list.slice(0, 60).map(function (ex) {
        const isFav = favSet.has(ex.id);
        return '<div class="card" style="padding:9px 11px;background:var(--secondary);">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<div style="min-width:0;flex:1;">' +
              '<div class="flex flex-wrap items-center gap-1">' +
                '<strong class="fs-13">' + esc(ex.name) + '</strong>' +
                (ex.isCustom ? '<span class="badge badge-primary">自定义</span>' : '') +
              '</div>' +
              '<div class="fs-12 text-muted mt-1">' + esc(mLabels[ex.muscle] || ex.muscle) + ' · ' + esc(eLabels[ex.equipment] || ex.equipment) + ' · 默认 ' + (ex.defaultSets || 3) + '×' + esc(ex.defaultReps || '8-12') + '</div>' +
            '</div>' +
            '<div class="flex items-center gap-1" style="flex-shrink:0;">' +
              '<button type="button" class="btn btn-xs ' + (isFav ? 'btn-primary' : 'btn-secondary') + '" data-toggle-fav-ex="' + esc(ex.id) + '" title="收藏常用动作">' + (isFav ? '★' : '☆') + '</button>' +
              '<button type="button" class="btn btn-xs btn-primary" data-picker-select-ex="' + esc(ex.id) + '">+ 选用</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('') +
      '</div>';
  }

  function renderExercisePickerModalBody(allExercises, filters, favIds, muscleLabels, equipLabels) {
    const f = filters || { search: '', filter: 'all' };
    const mLabels = muscleLabels || {};
    const chips = [
      { id: 'all', label: '全部' },
      { id: 'fav', label: '★ 收藏' },
      { id: 'custom', label: '我的自定义' },
      { id: 'chest', label: mLabels.chest || '胸部' },
      { id: 'back', label: mLabels.back || '背部' },
      { id: 'legs', label: mLabels.legs || '腿臀' },
      { id: 'shoulders', label: mLabels.shoulders || '肩部' },
      { id: 'arms', label: mLabels.arms || '手臂' },
      { id: 'core', label: mLabels.core || '核心' }
    ];
    return (
      '<div class="space-y-3" id="ex-picker-modal-root">' +
        '<div class="form-group">' +
          '<input id="ex-picker-search" type="search" class="input" placeholder="输入中文名、英文或器械搜索动作（如：卧推、哑铃、高位下拉）..." value="' + esc(f.search || '') + '"/>' +
        '</div>' +
        '<div class="pill-row">' +
          chips.map(function (c) {
            return '<button type="button" class="pill' + ((f.filter || 'all') === c.id ? ' active' : '') + '" data-ex-picker-filter="' + esc(c.id) + '">' + esc(c.label) + '</button>';
          }).join('') +
        '</div>' +
        '<div id="ex-picker-results-slot">' + renderExercisePickerResultsHtml(allExercises, f, favIds, muscleLabels, equipLabels) + '</div>' +
        '<div class="modal-sticky-footer flex flex-wrap items-center justify-between gap-2">' +
          '<span class="fs-12 text-muted">找不到健身房特色器械动作？可随时自建</span>' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-open-custom-ex-from-picker">+ 新建自定义动作</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderCustomExerciseModalBody(customExercises, muscleLabels, equipLabels, editingExId) {
    const mLabels = muscleLabels || { chest: '胸部', back: '背部', legs: '腿臀', shoulders: '肩部', arms: '手臂', core: '核心' };
    const eLabels = equipLabels || { machine: '固定器械', barbell: '杠铃', dumbbell: '哑铃', cable: '龙门架/绳索', smith: '史密斯架', bodyweight: '徒手自重' };
    const list = Array.isArray(customExercises) ? customExercises : [];
    return (
      '<div class="space-y-3">' +
        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="fw-600 fs-13 mb-2">新增健身房特色 / 自建动作</div>' +
          '<div class="grid grid-2 kpi-grid-2" style="gap:8px;">' +
            '<div class="form-group" style="grid-column:1/-1;"><label class="form-label" for="ce-name">动作名称*</label><input id="ce-name" type="text" class="input input-sm" placeholder="如：悍马机斜上胸推、单臂绳索划船"/></div>' +
            '<div class="form-group"><label class="form-label" for="ce-muscle">主要肌群</label><select id="ce-muscle" class="select">' +
              ['chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'warmup', 'stretch'].map(function (mk) {
                return '<option value="' + mk + '">' + esc(mLabels[mk] || mk) + '</option>';
              }).join('') +
            '</select></div>' +
            '<div class="form-group"><label class="form-label" for="ce-equip">器械类型</label><select id="ce-equip" class="select">' +
              ['machine', 'barbell', 'dumbbell', 'cable', 'smith', 'bodyweight'].map(function (ek) {
                return '<option value="' + ek + '">' + esc(eLabels[ek] || ek) + '</option>';
              }).join('') +
            '</select></div>' +
            '<div class="form-group"><label class="form-label" for="ce-sets">默认组数</label><input id="ce-sets" type="number" inputmode="numeric" min="1" max="10" value="3" class="input input-sm tabular"/></div>' +
            '<div class="form-group"><label class="form-label" for="ce-reps">默认次数范围</label><input id="ce-reps" type="text" value="10-12" class="input input-sm tabular"/></div>' +
            '<div class="form-group"><label class="form-label" for="ce-rest">组间休息(秒)</label><input id="ce-rest" type="number" inputmode="numeric" min="15" max="300" value="90" class="input input-sm tabular"/></div>' +
            '<div class="form-group"><label class="form-label" for="ce-tip">动作要点(选填)</label><input id="ce-tip" type="text" placeholder="如：顶峰收缩1秒，肩胛收紧" class="input input-sm"/></div>' +
          '</div>' +
        '</div>' +
        (list.length
          ? '<div class="card" style="padding:12px;"><div class="fw-600 fs-13 mb-2">我的自定义动作 (' + list.length + '个)</div><div class="space-y-2">' +
              list.map(function (ex) {
                if (editingExId && editingExId === ex.id) {
                  return '<div class="space-y-2" style="padding:9px;background:var(--accent);border-radius:8px;border:1px solid var(--primary);">' +
                    '<div class="grid grid-2 kpi-grid-2" style="gap:6px;">' +
                      '<div class="form-group" style="grid-column:1/-1;"><label class="form-label" for="ce-edit-name">名称</label><input id="ce-edit-name" type="text" class="input input-sm" value="' + esc(ex.name) + '"/></div>' +
                      '<div class="form-group"><label class="form-label" for="ce-edit-muscle">肌群</label><select id="ce-edit-muscle" class="select">' +
                        ['chest', 'back', 'legs', 'shoulders', 'arms', 'core', 'warmup', 'stretch'].map(function (mk) {
                          return '<option value="' + mk + '"' + (ex.muscle === mk ? ' selected' : '') + '>' + esc(mLabels[mk] || mk) + '</option>';
                        }).join('') +
                      '</select></div>' +
                      '<div class="form-group"><label class="form-label" for="ce-edit-equip">器械</label><select id="ce-edit-equip" class="select">' +
                        ['machine', 'barbell', 'dumbbell', 'cable', 'smith', 'bodyweight'].map(function (ek) {
                          return '<option value="' + ek + '"' + (ex.equipment === ek ? ' selected' : '') + '>' + esc(eLabels[ek] || ek) + '</option>';
                        }).join('') +
                      '</select></div>' +
                      '<div class="form-group"><label class="form-label" for="ce-edit-sets">组数</label><input id="ce-edit-sets" type="number" min="1" max="10" class="input input-sm tabular" value="' + (Number(ex.defaultSets) || 3) + '"/></div>' +
                      '<div class="form-group"><label class="form-label" for="ce-edit-reps">次数</label><input id="ce-edit-reps" type="text" class="input input-sm tabular" value="' + esc(ex.defaultReps || '10-12') + '"/></div>' +
                      '<div class="form-group" style="grid-column:1/-1;"><label class="form-label" for="ce-edit-rest">休息(秒)</label><input id="ce-edit-rest" type="number" min="15" max="300" class="input input-sm tabular" value="' + (Number(ex.restSec) || 90) + '"/></div>' +
                    '</div>' +
                    '<div class="flex justify-end gap-1">' +
                      '<button type="button" class="btn btn-xs btn-secondary" data-cancel-edit-ce="1">取消</button>' +
                      '<button type="button" class="btn btn-xs btn-primary" data-save-edit-ce="' + esc(ex.id) + '">保存修改</button>' +
                    '</div>' +
                  '</div>';
                }
                return '<div class="flex items-center justify-between gap-2" style="padding:7px 9px;background:var(--secondary);border-radius:8px;">' +
                  '<div style="min-width:0;flex:1;"><div class="fs-13 fw-600">' + esc(ex.name) + '</div><div class="fs-12 text-muted">' + esc(mLabels[ex.muscle] || ex.muscle) + ' · ' + esc(eLabels[ex.equipment] || ex.equipment) + ' · ' + ex.defaultSets + '×' + esc(ex.defaultReps) + '</div></div>' +
                  '<div class="flex gap-1">' +
                    '<button type="button" class="btn btn-xs btn-primary" data-add-ex-workout="' + esc(ex.id) + '">练</button>' +
                    '<button type="button" class="btn btn-xs btn-secondary" data-edit-custom-ex="' + esc(ex.id) + '">编辑</button>' +
                    '<button type="button" class="btn btn-xs btn-danger" data-del-custom-ex="' + esc(ex.id) + '">删</button>' +
                  '</div>' +
                '</div>';
              }).join('') +
            '</div></div>'
          : '') +
        '<div class="modal-sticky-footer modal-sticky-footer-actions">' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-save-custom-exercise">✓ 保存自定义动作</button>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // #3 Custom Food Library Manager (Edit / Delete / Pin)
  // ==================================================================
  function renderCustomFoodManagerModalBody(customFoods, pinnedIds, foodCategories, editingId) {
    const list = Array.isArray(customFoods) ? customFoods : [];
    const pinSet = new Set(Array.isArray(pinnedIds) ? pinnedIds : []);
    const cats = foodCategories || {};
    const sorted = list.slice().sort(function (a, b) {
      return (pinSet.has(b.id) ? 1 : 0) - (pinSet.has(a.id) ? 1 : 0);
    });
    return (
      '<div class="space-y-3" id="custom-food-mgr-root">' +
        '<div class="fs-12 text-muted">集中管理所有手动添加、拍照识图与扫码保存的自定义食物；置顶后会优先出现在「饮食账本」快捷芯片中。</div>' +
        (sorted.length === 0
          ? '<div class="card fs-13 text-muted" style="text-align:center;padding:24px;background:var(--secondary);">暂无自定义食物，点击下方按钮即可新增。</div>'
          : '<div class="space-y-2">' +
              sorted.map(function (cf) {
                const isPinned = pinSet.has(cf.id);
                if (editingId === cf.id) {
                  return '<div class="card" style="padding:10px;border-color:var(--primary);background:var(--secondary);">' +
                    '<div class="grid grid-2 kpi-grid-2" style="gap:8px;">' +
                      '<div class="form-group" style="grid-column:1/-1;"><label class="form-label" for="cfm-edit-name">名称</label><input id="cfm-edit-name" type="text" class="input input-sm" value="' + esc(cf.name) + '"/></div>' +
                      '<div class="form-group"><label class="form-label" for="cfm-edit-kcal">热量(kcal/100g)</label><input id="cfm-edit-kcal" type="number" inputmode="decimal" min="0" class="input input-sm tabular" value="' + (Number(cf.kcal) || 0) + '"/></div>' +
                      '<div class="form-group"><label class="form-label" for="cfm-edit-p">蛋白(g/100g)</label><input id="cfm-edit-p" type="number" inputmode="decimal" min="0" step="0.1" class="input input-sm tabular" value="' + (Number(cf.p) || 0) + '"/></div>' +
                      '<div class="form-group"><label class="form-label" for="cfm-edit-c">碳水(g/100g)</label><input id="cfm-edit-c" type="number" inputmode="decimal" min="0" step="0.1" class="input input-sm tabular" value="' + (Number(cf.c) || 0) + '"/></div>' +
                      '<div class="form-group"><label class="form-label" for="cfm-edit-f">脂肪(g/100g)</label><input id="cfm-edit-f" type="number" inputmode="decimal" min="0" step="0.1" class="input input-sm tabular" value="' + (Number(cf.f) || 0) + '"/></div>' +
                    '</div>' +
                    '<div class="flex justify-end gap-2 mt-2">' +
                      '<button type="button" class="btn btn-xs btn-secondary" data-cancel-edit-cf="1">取消</button>' +
                      '<button type="button" class="btn btn-xs btn-primary" data-save-edit-cf="' + esc(cf.id) + '">保存修改</button>' +
                    '</div>' +
                  '</div>';
                }
                return '<div class="card" style="padding:9px 11px;background:var(--secondary);">' +
                  '<div class="flex flex-wrap items-center justify-between gap-2">' +
                    '<div style="min-width:0;flex:1;">' +
                      '<div class="flex flex-wrap items-center gap-1">' +
                        (isPinned ? '<span class="badge badge-primary">置顶</span>' : '') +
                        '<strong class="fs-13">' + esc(cf.name) + '</strong>' +
                        '<span class="fs-12 text-muted">(' + esc(cats[cf.category] || '自定义') + ')</span>' +
                      '</div>' +
                      '<div class="fs-12 text-muted tabular mt-1">' + (Number(cf.kcal) || 0) + ' kcal/100g · 蛋' + (Number(cf.p) || 0) + 'g / 碳' + (Number(cf.c) || 0) + 'g / 脂' + (Number(cf.f) || 0) + 'g</div>' +
                    '</div>' +
                    '<div class="flex gap-1" style="flex-shrink:0;">' +
                      '<button type="button" class="btn btn-xs ' + (isPinned ? 'btn-primary' : 'btn-secondary') + '" data-toggle-pin-food="' + esc(cf.id) + '">' + (isPinned ? '已置顶' : '置顶') + '</button>' +
                      '<button type="button" class="btn btn-xs btn-secondary" data-edit-custom-food="' + esc(cf.id) + '">编辑</button>' +
                      '<button type="button" class="btn btn-xs btn-danger" data-del-custom-food="' + esc(cf.id) + '">删</button>' +
                    '</div>' +
                  '</div>' +
                '</div>';
              }).join('') +
            '</div>') +
        '<div class="modal-sticky-footer flex flex-wrap items-center justify-between gap-2">' +
          '<span class="fs-12 text-muted">共 ' + sorted.length + ' 项自定义食物</span>' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-open-custom-food">+ 新增自定义食物</button>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // #6 Natural Language / Voice Meal Modal Renderer
  // ==================================================================
  function renderNlMealModalBody(nlState, mealNames, aiCfg) {
    const ns = nlState || { meal: 'lunch', text: '', items: [], note: '', modeUsed: 'offline', loading: false, listening: false };
    const mNames = mealNames || { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' };
    const items = Array.isArray(ns.items) ? ns.items : [];
    let totK = 0, totP = 0, totC = 0, totF = 0;
    items.forEach(function (it) {
      const r = (Math.max(0, Number(it.grams) || 0)) / 100;
      totK += (Number(it.kcal100) || 0) * r;
      totP += (Number(it.p100) || 0) * r;
      totC += (Number(it.c100) || 0) * r;
      totF += (Number(it.f100) || 0) * r;
    });
    totK = Math.round(totK); totP = round1(totP); totC = round1(totC); totF = round1(totF);
    const samples = [
      '中午吃了半碗米饭、150克卤牛肉、一盘清炒生菜，喝了1杯无糖拿铁',
      '早餐2个水煮蛋、2片全麦面包、250ml低脂牛奶和1根香蕉',
      '晚上吃了200g去皮鸡胸肉、1个红薯、1份西兰花'
    ];
    return (
      '<div class="space-y-3" id="nl-meal-modal-root">' +
        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
            '<span class="badge badge-primary">' + (aiCfg && aiCfg.hasApiKey ? ('AI 语义拆餐已就绪 · ' + esc(aiCfg.model)) : '免 Key 离线中文拆餐') + '</span>' +
            '<select id="nl-meal-select" class="select" style="width:auto;min-width:100px;padding:4px 8px;font-size:12px;">' +
              ['breakfast', 'lunch', 'dinner', 'snack'].map(function (mk) {
                return '<option value="' + mk + '"' + ((ns.meal || 'lunch') === mk ? ' selected' : '') + '>' + esc(mNames[mk] || mk) + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label" for="nl-meal-input">用一句话描述刚吃的东西（也支持点击麦克风语音输入）</label>' +
            '<textarea id="nl-meal-input" class="input" rows="3" placeholder="例如：中午吃了半碗米饭、150g卤牛肉、一份清炒生菜、一杯无糖冰美式">' + esc(ns.text || '') + '</textarea>' +
          '</div>' +
          '<div class="flex flex-wrap items-center justify-between gap-2 mt-2">' +
            '<div class="flex flex-wrap gap-1">' +
              '<button type="button" class="btn btn-xs ' + (ns.listening ? 'btn-danger' : 'btn-secondary') + '" id="btn-nl-voice-start">' + (ns.listening ? '🛑 停止录音' : '🎤 语音输入') + '</button>' +
            '</div>' +
            '<button type="button" class="btn btn-sm btn-primary" id="btn-nl-parse"' + (ns.loading ? ' disabled' : '') + '>' + (ns.loading ? '拆餐估算中...' : '⚡ 智能拆分为食材清单') + '</button>' +
          '</div>' +
          '<div class="pill-row pill-wrap mt-2" style="gap:6px;">' +
            samples.map(function (s, idx) {
              return '<button type="button" class="pill" style="font-size:11px;padding:3px 8px;" data-nl-sample="' + idx + '">示例' + (idx + 1) + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        (ns.note ? '<div class="fs-12 text-muted" style="padding:8px 10px;background:var(--accent);border-radius:8px;">' + esc(ns.note) + '</div>' : '') +
        (items.length > 0
          ? '<div class="space-y-2">' +
              '<div class="fs-12 fw-600 tabular" id="nl-meal-live-total">已拆分 ' + items.length + ' 项 · 合计约 <span class="text-primary">' + totK + ' kcal</span>（P ' + totP + 'g / C ' + totC + 'g / F ' + totF + 'g）</div>' +
              items.map(function (it, idx) {
                const r = (Number(it.grams) || 0) / 100;
                return '<div class="card" style="padding:9px 10px;background:var(--secondary);">' +
                  '<div class="flex flex-wrap items-center justify-between gap-2 mb-1">' +
                    '<div class="flex flex-wrap items-center gap-1">' +
                      '<span class="badge badge-primary">#' + (idx + 1) + '</span>' +
                      (it.portionHint ? '<span class="badge">' + esc(it.portionHint) + '</span>' : '') +
                      '<span class="fs-12 fw-600 tabular text-primary" data-nl-row-kcal="' + idx + '">' + Math.round((Number(it.kcal100) || 0) * r) + ' kcal</span>' +
                    '</div>' +
                    '<button type="button" class="btn btn-xs btn-danger" data-nl-del-item="' + idx + '">删</button>' +
                  '</div>' +
                  '<div class="grid grid-3 kpi-grid-2" style="gap:6px;">' +
                    '<div class="form-group"><label class="form-label">食物</label><input type="text" class="input input-sm" data-nl-field="name" data-nl-idx="' + idx + '" value="' + esc(it.name) + '"/></div>' +
                    '<div class="form-group"><label class="form-label">重量(g)</label><input type="number" inputmode="numeric" min="5" max="2500" step="5" class="input input-sm tabular" data-nl-field="grams" data-nl-idx="' + idx + '" value="' + (Number(it.grams) || 100) + '"/></div>' +
                    '<div class="form-group"><label class="form-label">kcal/100g</label><input type="number" inputmode="decimal" min="0" max="900" class="input input-sm tabular" data-nl-field="kcal100" data-nl-idx="' + idx + '" value="' + (Number(it.kcal100) || 0) + '"/></div>' +
                  '</div>' +
                '</div>';
              }).join('') +
            '</div>'
          : '') +
        '<div class="modal-sticky-footer flex flex-wrap items-center justify-between gap-2">' +
          '<span class="fs-12 text-muted">确认后将批量记入【' + esc(mNames[ns.meal || 'lunch'] || '午餐') + '】</span>' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-nl-meal-commit"' + (items.length === 0 ? ' disabled' : '') + '>✓ 确认入账（约 ' + totK + ' kcal）</button>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // #7 Carb Cycling & Weekly Calorie Bank
  // ==================================================================
  function computeNutritionScheduleAdjustment(appState, dateStr, planObj, weekdayIdx) {
    ensureSuiteState(appState);
    const cc = appState.carbCycle;
    const cb = appState.calorieBank;
    let kcalDelta = 0, carbDeltaG = 0, fatDeltaG = 0;
    let carbTier = 'med', carbLabel = '';
    let bankDeltaKcal = 0, bankLabel = '';
    const badges = [];

    let weeklyNetKcal = 0;
    let weeklyBalanced = false;
    if (cc && cc.enabled) {
      const getTierForIdx = function (dIdx) {
        if (cc.mode === 'manual_week') {
          return (cc.dayTypes && cc.dayTypes[dIdx]) || 'med';
        }
        const dy = planObj && planObj.days && planObj.days[dIdx];
        if (!dy || dy.isRest) return 'low';
        if (/腿|下肢|臀|硬拉|深蹲|leg|lower/i.test(String(dy.title || ''))) return 'high';
        return 'med';
      };
      let highCount = 0, lowCount = 0;
      for (let i = 0; i < 7; i++) {
        const ti = getTierForIdx(i);
        if (ti === 'high') highCount++;
        else if (ti === 'low') lowCount++;
      }
      const highDelta = Math.abs(Number(cc.highCarbDeltaKcal) || 250);
      let lowDelta = -Math.abs(Number(cc.lowCarbDeltaKcal) || 200);
      if (cc.conserveWeekly !== false && highCount > 0 && lowCount > 0) {
        lowDelta = -clamp(Math.round((highCount * highDelta) / lowCount), 50, 450);
        weeklyBalanced = true;
      }
      weeklyNetKcal = highCount * highDelta + lowCount * lowDelta;

      const tier = getTierForIdx(weekdayIdx);
      carbTier = tier;
      if (tier === 'high') {
        kcalDelta += highDelta;
        carbDeltaG += Math.round(highDelta / 4);
        carbLabel = '高碳日 +' + highDelta + ' kcal';
        badges.push('🍚 ' + carbLabel);
      } else if (tier === 'low') {
        kcalDelta += lowDelta;
        carbDeltaG += Math.round((lowDelta * 0.8) / 4);
        fatDeltaG += Math.round((lowDelta * 0.2) / 9);
        carbLabel = '低碳日 ' + lowDelta + ' kcal';
        badges.push('🥦 ' + carbLabel);
      } else {
        carbLabel = '中碳日 ±0 kcal';
        badges.push('⚖️ ' + carbLabel);
      }
      if (weeklyBalanced) {
        badges.push('周守恒净差 ' + (weeklyNetKcal >= 0 ? '+' : '') + weeklyNetKcal);
      }
    }

    if (cb && cb.enabled) {
      const evIdx = clamp(Number(cb.eventDayIdx) || 5, 0, 6);
      const reserve = clamp(Number(cb.reserveKcal) || 500, 100, 1500);
      const spreadDays = clamp(Number(cb.spreadDays) || 5, 2, 6);
      if (weekdayIdx === evIdx) {
        bankDeltaKcal = reserve;
        bankLabel = '聚餐预留 +' + reserve + ' kcal';
        badges.push('🎉 ' + bankLabel);
      } else {
        const nonEvent = [];
        for (let i = 0; i < 7; i++) {
          if (i !== evIdx) nonEvent.push(i);
        }
        if (nonEvent.slice(0, spreadDays).indexOf(weekdayIdx) !== -1) {
          bankDeltaKcal = -Math.round(reserve / spreadDays);
          bankLabel = '热量银行分摊 ' + bankDeltaKcal + ' kcal';
          badges.push('🏦 ' + bankLabel);
        }
      }
      kcalDelta += bankDeltaKcal;
      carbDeltaG += Math.round((bankDeltaKcal * 0.65) / 4);
      fatDeltaG += Math.round((bankDeltaKcal * 0.35) / 9);
    }

    return {
      kcalDelta: kcalDelta,
      carbDeltaG: carbDeltaG,
      fatDeltaG: fatDeltaG,
      carbTier: carbTier,
      carbLabel: carbLabel,
      bankDeltaKcal: bankDeltaKcal,
      bankLabel: bankLabel,
      weeklyNetKcal: weeklyNetKcal,
      weeklyBalanced: weeklyBalanced,
      badges: badges
    };
  }

  function renderCarbCycleBankCardHtml(appState, todayAdj) {
    ensureSuiteState(appState);
    const cc = appState.carbCycle;
    const cb = appState.calorieBank;
    const tierLabels = { low: '低碳', med: '中碳', high: '高碳' };
    return (
      '<div class="card" id="carb-cycle-bank-card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">🔄 碳水循环 &amp; 周热量银行（聚餐不破戒）</h3>' +
            '<p class="card-sub">全站唯一碳循环引擎：自动按周热量守恒配平高/低碳日，或将周末聚餐预算平摊至工作日微扣</p>' +
          '</div>' +
          (todayAdj && todayAdj.badges && todayAdj.badges.length
            ? '<div class="flex flex-wrap gap-1">' + todayAdj.badges.map(function (b) { return '<span class="badge badge-primary">' + esc(b) + '</span>'; }).join('') + '</div>'
            : '<span class="badge">未启用</span>') +
        '</div>' +
        '<div class="grid grid-2" style="gap:12px;">' +
          '<div class="card" style="background:var(--secondary);padding:12px;">' +
            '<div class="flex flex-wrap items-center justify-between gap-1">' +
              '<label class="flex items-center gap-2 fw-600 fs-13" style="cursor:pointer;">' +
                '<input id="cc-enabled" type="checkbox"' + (cc.enabled ? ' checked' : '') + '/> 启用碳水循环' +
              '</label>' +
              (todayAdj && todayAdj.weeklyBalanced ? '<span class="badge badge-success">周热量守恒已自动配平</span>' : '') +
            '</div>' +
            '<div class="grid grid-3 kpi-grid-2 mt-2" style="gap:8px;">' +
              '<div class="form-group"><label class="form-label" for="cc-mode">分配模式</label><select id="cc-mode" class="select">' +
                '<option value="train_split"' + (cc.mode !== 'manual_week' ? ' selected' : '') + '>自动(练腿高/休低)</option>' +
                '<option value="manual_week"' + (cc.mode === 'manual_week' ? ' selected' : '') + '>按周一~日手动</option>' +
              '</select></div>' +
              '<div class="form-group"><label class="form-label" for="cc-high-delta">高碳增量(kcal)</label><input id="cc-high-delta" type="number" inputmode="numeric" step="50" class="input input-sm tabular" value="' + (Number(cc.highCarbDeltaKcal) || 250) + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="cc-low-delta">低碳参考(kcal)</label><input id="cc-low-delta" type="number" inputmode="numeric" step="50" class="input input-sm tabular" value="' + (Number(cc.lowCarbDeltaKcal) || -200) + '"/></div>' +
            '</div>' +
            '<div class="pill-row pill-wrap mt-2" style="gap:5px;">' +
              DAY_NAMES.map(function (dn, idx) {
                const t = (cc.dayTypes && cc.dayTypes[idx]) || 'med';
                return '<button type="button" class="pill' + (t === 'high' ? ' active' : '') + '" style="font-size:11px;padding:3px 8px;" data-cycle-day-type="' + idx + '">' + dn + ':' + tierLabels[t] + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="card" style="background:var(--secondary);padding:12px;">' +
            '<label class="flex items-center gap-2 fw-600 fs-13" style="cursor:pointer;">' +
              '<input id="cb-enabled" type="checkbox"' + (cb.enabled ? ' checked' : '') + '/> 启用聚餐「周热量银行」' +
            '</label>' +
            '<div class="grid grid-3 kpi-grid-2 mt-2" style="gap:8px;">' +
              '<div class="form-group"><label class="form-label" for="cb-event-day">聚餐/放纵日</label><select id="cb-event-day" class="select">' +
                DAY_NAMES.map(function (dn, idx) {
                  return '<option value="' + idx + '"' + (Number(cb.eventDayIdx) === idx ? ' selected' : '') + '>' + dn + '</option>';
                }).join('') +
              '</select></div>' +
              '<div class="form-group"><label class="form-label" for="cb-reserve">预留热量(kcal)</label><input id="cb-reserve" type="number" inputmode="numeric" min="100" max="1500" step="50" class="input input-sm tabular" value="' + (Number(cb.reserveKcal) || 500) + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="cb-spread">分摊扣减天数</label><input id="cb-spread" type="number" inputmode="numeric" min="2" max="6" step="1" class="input input-sm tabular" value="' + (Number(cb.spreadDays) || 5) + '"/></div>' +
            '</div>' +
            '<div class="fs-12 text-muted mt-2">工作日每天自动预扣约 <strong>' + Math.round((Number(cb.reserveKcal) || 500) / Math.max(1, Number(cb.spreadDays) || 5)) + ' kcal</strong>，在 <strong>' + DAY_NAMES[clamp(Number(cb.eventDayIdx) || 5, 0, 6)] + '</strong> 自动解锁 +<strong>' + (Number(cb.reserveKcal) || 500) + ' kcal</strong>。</div>' +
          '</div>' +
        '</div>' +
        '<div class="flex justify-end mt-3">' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-save-carb-bank">保存碳循环与热量银行设置</button>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // #8 Strength PR Hall of Fame & Relative Strength Standards + DOTS
  // ==================================================================
  const CORE_LIFTS = [
    { id: 'barbell_bench_press', label: '杠铃平板卧推', big3: true, m: [0.5, 0.75, 1.0, 1.25, 1.5], f: [0.3, 0.45, 0.65, 0.85, 1.1] },
    { id: 'barbell_back_squat', label: '杠铃深蹲', big3: true, m: [0.75, 1.0, 1.35, 1.7, 2.05], f: [0.5, 0.75, 1.0, 1.3, 1.6] },
    { id: 'barbell_deadlift', altId: 'romanian_deadlift', label: '硬拉 / 罗马尼亚硬拉', big3: true, m: [1.0, 1.25, 1.65, 2.05, 2.5], f: [0.65, 0.9, 1.25, 1.6, 1.95] },
    { id: 'db_shoulder_press', label: '坐姿哑铃推举(单手×2参考)', big3: false, m: [0.22, 0.3, 0.4, 0.5, 0.62], f: [0.12, 0.18, 0.25, 0.32, 0.42] },
    { id: 'barbell_row', label: '杠铃俯身划船', big3: false, m: [0.45, 0.65, 0.85, 1.05, 1.3], f: [0.28, 0.42, 0.58, 0.75, 0.95] },
    { id: 'lat_pulldown', label: '高位下拉', big3: false, m: [0.45, 0.65, 0.85, 1.05, 1.25], f: [0.3, 0.45, 0.62, 0.8, 1.0] }
  ];

  const TIER_NAMES = ['入门', '新手', '进阶', '熟练', '强悍', '精英'];

  function calcDotsScore(totalKg, bwKg, gender) {
    const bw = clamp(Number(bwKg) || 70, 40, 210);
    if (!totalKg || totalKg <= 0) return 0;
    const c = gender === 'female'
      ? [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706]
      : [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.0000010930];
    const denom = c[0] + c[1] * bw + c[2] * bw * bw + c[3] * Math.pow(bw, 3) + c[4] * Math.pow(bw, 4);
    if (denom <= 0) return 0;
    return round1(totalKg * (500 / denom));
  }

  function computeStrengthStandards(ctx) {
    const appState = (ctx && ctx.appState) || {};
    const CalcEngine = ctx && ctx.CalcEngine;
    const exMap = (ctx && ctx.EXERCISE_MAP) || {};
    const profile = appState.profile || {};
    const bw = Math.max(30, Number(profile.weight) || 70);
    const gender = profile.gender === 'female' ? 'female' : 'male';
    const workouts = (appState.workouts || []).slice().sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });

    const v2 = (typeof window !== 'undefined' && window.FitCraftV2) || (typeof global !== 'undefined' && global.FitCraftV2) || null;
    const statsById = Object.create(null);
    const milestones = [];

    workouts.forEach(function (w) {
      (w.exercises || []).forEach(function (item) {
        const eid = item.exerciseId;
        if (!statsById[eid]) {
          statsById[eid] = { id: eid, name: (exMap[eid] && exMap[eid].name) || eid, best1RM: 0, bestWeight: 0, bestReps: 0, bestDate: '' };
        }
        let sessionMax1RM = 0, sessionWt = 0, sessionReps = 0, sessionSuffix = '';
        (item.sets || []).forEach(function (s) {
          if (!s.done || s.setType === 'warmup' || s.setType === 'drop') return;
          const wt = Number(s.weight) || 0;
          const reps = Number(s.reps) || 0;
          const effObj = (v2 && v2.computeEffectiveLoadKg) ? v2.computeEffectiveLoadKg(wt, eid, appState.exerciseNotes, bw) : { effectiveKg: wt, mode: 'total' };
          const effW = effObj.effectiveKg;
          const est = CalcEngine ? CalcEngine.estimate1RM(effW, reps).avg : effW * (1 + reps / 30);
          if (est > sessionMax1RM) {
            sessionMax1RM = round1(est);
            sessionWt = wt;
            sessionReps = reps;
            sessionSuffix = effObj.mode === 'per_side' ? '×2' : (effObj.mode === 'bw_plus' ? '+体重' : '');
          }
        });
        if (sessionMax1RM > statsById[eid].best1RM) {
          if (statsById[eid].best1RM > 0) {
            milestones.push({
              date: w.date,
              name: statsById[eid].name,
              prev1RM: statsById[eid].best1RM,
              new1RM: sessionMax1RM,
              detail: sessionWt + 'kg' + sessionSuffix + ' × ' + sessionReps + '次'
            });
          }
          statsById[eid].best1RM = sessionMax1RM;
          statsById[eid].bestWeight = sessionWt;
          statsById[eid].bestReps = sessionReps;
          statsById[eid].bestDate = w.date;
        }
      });
    });

    let big3Total = 0;
    const coreRows = CORE_LIFTS.map(function (cl) {
      const s1 = statsById[cl.id];
      const s2 = cl.altId ? statsById[cl.altId] : null;
      const picked = (!s1 && s2) ? s2 : (s1 && s2 ? (s2.best1RM > s1.best1RM ? s2 : s1) : s1);
      const best1RM = picked ? picked.best1RM : 0;
      const ratio = best1RM > 0 ? round1(best1RM / bw * 10) / 10 : 0;
      const exactRatio = best1RM > 0 ? best1RM / bw : 0;
      const thresholds = gender === 'female' ? cl.f : cl.m;
      let tierIdx = 0;
      for (let i = 0; i < thresholds.length; i++) {
        if (exactRatio >= thresholds[i]) tierIdx = i + 1;
      }
      const nextTargetRatio = tierIdx < thresholds.length ? thresholds[tierIdx] : thresholds[thresholds.length - 1];
      const prevRatio = tierIdx === 0 ? 0 : thresholds[tierIdx - 1];
      const pctToNext = tierIdx >= thresholds.length
        ? 100
        : clamp(Math.round(((exactRatio - prevRatio) / Math.max(0.05, nextTargetRatio - prevRatio)) * 100), 0, 100);
      if (cl.big3 && best1RM > 0) big3Total += best1RM;
      return {
        id: cl.id,
        label: cl.label,
        big3: cl.big3,
        best1RM: best1RM,
        bestWeight: picked ? picked.bestWeight : 0,
        bestReps: picked ? picked.bestReps : 0,
        bestDate: picked ? picked.bestDate : '',
        ratio: exactRatio.toFixed(2),
        tierIdx: tierIdx,
        tierName: best1RM > 0 ? TIER_NAMES[tierIdx] : '待测试',
        nextTargetKg: Math.round(nextTargetRatio * bw * 2) / 2,
        pctToNext: best1RM > 0 ? pctToNext : 0
      };
    });

    big3Total = round1(big3Total);
    const dots = calcDotsScore(big3Total, bw, gender);
    const topOthers = Object.keys(statsById)
      .map(function (k) { return statsById[k]; })
      .filter(function (s) { return s.best1RM > 0 && !CORE_LIFTS.some(function (cl) { return cl.id === s.id || cl.altId === s.id; }); })
      .sort(function (a, b) { return b.best1RM - a.best1RM; })
      .slice(0, 8);

    return {
      bw: bw,
      gender: gender,
      big3Total: big3Total,
      dots: dots,
      coreRows: coreRows,
      topOthers: topOthers,
      milestones: milestones.reverse().slice(0, 12)
    };
  }

  function renderPrWallSubtabHtml(prData, profile) {
    const pd = prData || { bw: 70, big3Total: 0, dots: 0, coreRows: [], topOthers: [], milestones: [] };
    const tierColors = ['badge', 'badge', 'badge badge-primary', 'badge badge-success', 'badge badge-warning', 'badge badge-primary'];
    return (
      '<div class="space-y-4" id="pr-wall-root">' +
        '<div class="card">' +
          '<div class="card-header">' +
            '<div><h3 class="card-title">🏆 力量 PR 荣誉墙 &amp; 相对力量等级</h3><p class="card-sub">按当前体重 ' + pd.bw + 'kg 与性别（' + (pd.gender === 'female' ? '女' : '男') + '）自动评定 6 大核心动作实力段位与 DOTS 力量分</p></div>' +
            '<span class="badge badge-primary tabular">DOTS ' + pd.dots + ' 分</span>' +
          '</div>' +
          '<div class="grid grid-3 kpi-grid-2" style="gap:10px;">' +
            '<div style="padding:12px;border-radius:10px;background:var(--secondary);"><div class="fs-12 text-muted">三大项估算总成绩</div><div class="fs-24 fw-700 tabular text-primary">' + pd.big3Total + ' kg</div><div class="fs-12 text-muted tabular">约为体重 ' + (pd.big3Total / Math.max(1, pd.bw)).toFixed(2) + ' 倍</div></div>' +
            '<div style="padding:12px;border-radius:10px;background:var(--secondary);"><div class="fs-12 text-muted">DOTS 相对力量分</div><div class="fs-24 fw-700 tabular">' + pd.dots + '</div><div class="fs-12 text-muted">250+ 进阶 · 350+ 强悍</div></div>' +
            '<div style="padding:12px;border-radius:10px;background:var(--secondary);"><div class="fs-12 text-muted">累计破纪录次数</div><div class="fs-24 fw-700 tabular">' + pd.milestones.length + ' 次</div><div class="fs-12 text-muted">正式组自动刷新 1RM</div></div>' +
          '</div>' +
        '</div>' +
        '<div class="grid grid-2" style="gap:12px;">' +
          pd.coreRows.map(function (r) {
            return '<div class="card" style="padding:12px;">' +
              '<div class="flex items-center justify-between gap-2">' +
                '<div class="fw-600 fs-14">' + esc(r.label) + (r.big3 ? ' <span class="badge" style="font-size:10px;">三大项</span>' : '') + '</div>' +
                '<span class="pr-tier-badge ' + (tierColors[r.tierIdx] || 'badge') + '">' + esc(r.tierName) + '</span>' +
              '</div>' +
              '<div class="flex items-baseline justify-between gap-2 mt-2 tabular">' +
                '<div class="fs-20 fw-700">' + (r.best1RM > 0 ? (r.best1RM + ' kg') : '暂无记录') + '</div>' +
                '<div class="fs-12 text-muted">' + (r.best1RM > 0 ? (r.bestWeight + 'kg × ' + r.bestReps + ' · ' + r.ratio + '×BW') : ('下一档目标 ' + r.nextTargetKg + 'kg')) + '</div>' +
              '</div>' +
              '<div class="progress-track mt-2"><div class="progress-fill" style="width:' + r.pctToNext + '%;background:var(--primary);"></div></div>' +
              '<div class="flex justify-between fs-12 text-muted mt-1 tabular"><span>' + (r.bestDate || '完成正式组后自动点亮') + '</span><span>目标 ' + r.nextTargetKg + 'kg (' + r.pctToNext + '%)</span></div>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="split-layout">' +
          '<div class="card">' +
            '<h4 class="card-title mb-2">其他高频动作历史最佳 1RM</h4>' +
            (pd.topOthers.length
              ? '<div class="space-y-1">' + pd.topOthers.map(function (o) {
                  return '<div class="flex items-center justify-between fs-13 tabular" style="padding:6px 8px;background:var(--secondary);border-radius:7px;"><span>' + esc(o.name) + '</span><strong>' + o.best1RM + ' kg <span class="fs-12 text-muted">(' + o.bestWeight + '×' + o.bestReps + ')</span></strong></div>';
                }).join('') + '</div>'
              : '<div class="fs-12 text-muted">完成更多力量动作打卡后自动汇总排行榜</div>') +
          '</div>' +
          '<div class="card">' +
            '<h4 class="card-title mb-2">破纪录里程碑时间轴</h4>' +
            (pd.milestones.length
              ? '<div class="space-y-1">' + pd.milestones.map(function (m) {
                  return '<div class="fs-12 tabular" style="padding:6px 8px;background:var(--secondary);border-radius:7px;"><span class="badge badge-success">PR</span> <strong>' + esc(m.name) + '</strong>：' + m.prev1RM + ' → <strong class="text-primary">' + m.new1RM + ' kg</strong>（' + esc(m.detail) + ' · ' + esc(m.date) + '）</div>';
                }).join('') + '</div>'
              : '<div class="fs-12 text-muted">每次打破同一动作历史最高预估 1RM 时，将自动记录到此里程碑墙！</div>') +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // #9 Goal ETA Forecast & Plateau Breaker Assistant
  // ==================================================================
  function computeGoalForecastAndPlateau(ctx, adaptive) {
    const appState = (ctx && ctx.appState) || {};
    const profile = appState.profile || {};
    const today = (ctx && ctx.getLocalDateStr) ? ctx.getLocalDateStr() : localDateStr();
    const curW = Number(profile.weight) || 70;
    const targetW = Number(profile.targetWeight) || curW;
    const diffKg = round1(targetW - curW);
    const wantCut = diffKg < -0.2;
    const wantBulk = diffKg > 0.2;

    const logs = (appState.bodyLogs || []).slice()
      .filter(function (b) { return b && b.date && Number(b.weight) > 0; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    const recent = logs.slice(-21);
    const toEpochDays = function (dStr) {
      const p = dStr.split('-').map(Number);
      return Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1) / 86400000;
    };

    let weeklyRateKg = 0;
    let spanDays = 0;
    if (recent.length >= 2) {
      const x0 = toEpochDays(recent[0].date);
      spanDays = Math.max(1, toEpochDays(recent[recent.length - 1].date) - x0);
      let sx = 0, sy = 0, sxx = 0, sxy = 0;
      recent.forEach(function (b) {
        const x = toEpochDays(b.date) - x0;
        const y = Number(b.weight);
        sx += x; sy += y; sxx += x * x; sxy += x * y;
      });
      const n = recent.length;
      const denom = n * sxx - sx * sx;
      if (denom > 0) {
        weeklyRateKg = round1(((n * sxy - sx * sy) / denom) * 7);
      }
    }

    const startW = logs.length ? Number(logs[0].weight) : curW;
    const totalNeeded = Math.abs(targetW - startW);
    const doneProg = Math.abs(curW - startW);
    const progPct = (!wantCut && !wantBulk) ? 100 : (totalNeeded > 0.1 ? clamp(Math.round((doneProg / totalNeeded) * 100), 0, 100) : 0);

    // Cross-check waist circumference to avoid mislabeling body recomp as a plateau
    const waistLogs = recent.filter(function (b) { return Number(b.waist) > 30; });
    const waistDelta = waistLogs.length >= 2
      ? round1(Number(waistLogs[waistLogs.length - 1].waist) - Number(waistLogs[0].waist))
      : null;

    const movingRightWay = (wantCut && weeklyRateKg < -0.05) || (wantBulk && weeklyRateKg > 0.05);
    const isRecomp = wantCut && Math.abs(weeklyRateKg) < 0.1 && waistDelta !== null && waistDelta <= -1.0;
    const isPlateau = !isRecomp && (wantCut || wantBulk) && recent.length >= 4 && spanDays >= 10 && Math.abs(weeklyRateKg) < 0.1 && Math.abs(diffKg) >= 1.2;

    let etaText = '已达成目标体重';
    let etaDays = 0;
    if (wantCut || wantBulk) {
      if (movingRightWay) {
        etaDays = clamp(Math.round((Math.abs(diffKg) / Math.abs(weeklyRateKg)) * 7), 1, 730);
        etaText = addDaysStr(today, etaDays) + '（约 ' + Math.max(1, Math.round(etaDays / 7)) + ' 周）';
      } else {
        const defaultWeekly = wantCut ? 0.5 : 0.3;
        etaDays = Math.round((Math.abs(diffKg) / defaultWeekly) * 7);
        etaText = '按推荐速率约 ' + addDaysStr(today, etaDays) + '（需稳步趋势数据）';
      }
    }

    return {
      curW: curW,
      targetW: targetW,
      diffKg: diffKg,
      wantCut: wantCut,
      wantBulk: wantBulk,
      weeklyRateKg: weeklyRateKg,
      waistDelta: waistDelta,
      isRecomp: isRecomp,
      spanDays: spanDays,
      sampleCount: recent.length,
      progPct: progPct,
      etaText: etaText,
      etaDays: etaDays,
      isPlateau: isPlateau,
      adaptiveOffset: adaptive ? adaptive.currentOffset : (Number(profile.adaptiveKcalOffset) || 0)
    };
  }

  function renderGoalForecastCardHtml(fc) {
    if (!fc) return '';
    const paceLabel = fc.weeklyRateKg === 0 ? '持平' : ((fc.weeklyRateKg > 0 ? '+' : '') + fc.weeklyRateKg + ' kg/周');
    const badgeCls = fc.isRecomp ? 'badge-success' : (fc.isPlateau ? 'badge-warning' : 'badge-success');
    const badgeTxt = fc.isRecomp ? '✨ 黄金重组期' : (fc.isPlateau ? '疑似平台期' : (fc.diffKg === 0 ? '已达标' : '推进中'));
    return (
      '<div class="card" id="goal-forecast-card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">📈 目标体重达标预测 &amp; 平台期破局助手</h3>' +
            '<p class="card-sub">依据近 ' + fc.spanDays + ' 天（' + fc.sampleCount + ' 次）体重线性趋势与腰围交叉校验' + (fc.waistDelta !== null ? (' · 腰围变化 ' + (fc.waistDelta > 0 ? '+' : '') + fc.waistDelta + ' cm') : '') + '</p>' +
          '</div>' +
          '<span class="badge ' + badgeCls + '">' + badgeTxt + '</span>' +
        '</div>' +
        (fc.isRecomp
          ? '<div class="mb-3" style="padding:10px 12px;border-radius:8px;background:var(--accent);border:1px solid var(--success);font-size:12px;">✨ <strong>黄金重组期（非平台期）：</strong>体重稳住但腰围缩小 ' + Math.abs(fc.waistDelta) + ' cm，说明你正在同步减脂增肌，<strong>无需削减热量</strong>！</div>'
          : '') +
        '<div class="grid grid-3 kpi-grid-2" style="gap:10px;">' +
          '<div style="padding:10px 12px;border-radius:8px;background:var(--secondary);"><div class="fs-12 text-muted">当前 → 目标体重</div><div class="fs-20 fw-700 tabular">' + fc.curW + ' → ' + fc.targetW + ' kg</div><div class="fs-12 text-muted tabular">还差 ' + Math.abs(fc.diffKg) + ' kg</div></div>' +
          '<div style="padding:10px 12px;border-radius:8px;background:var(--secondary);"><div class="fs-12 text-muted">近期周均速率</div><div class="fs-20 fw-700 tabular text-primary">' + paceLabel + '</div><div class="fs-12 text-muted">减脂理想 0.3~0.7 kg/周</div></div>' +
          '<div style="padding:10px 12px;border-radius:8px;background:var(--secondary);"><div class="fs-12 text-muted">预计达标日期</div><div class="fs-14 fw-700 tabular mt-1">' + esc(fc.etaText) + '</div></div>' +
        '</div>' +
        '<div class="forecast-milestone-bar mt-3">' +
          '<div class="flex justify-between fs-12 tabular mb-1"><span class="text-muted">阶段进度</span><span class="fw-600 text-primary">' + fc.progPct + '%</span></div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + fc.progPct + '%;background:var(--primary);"></div></div>' +
        '</div>' +
        '<div class="mt-3 p-2" style="background:var(--secondary);border-radius:10px;padding:10px 12px;">' +
          '<div class="fw-600 fs-13 mb-2">' + (fc.isPlateau ? '⚠️ 检测到体重已停滞 ≥10 天且腰围未明显缩小，点击一键破局（写入真实热量校准偏移）：' : '💡 备选调整工具（修改后立即生效至每日热量预算）：') + '</div>' +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" class="btn btn-xs btn-primary" id="btn-plateau-kcal">' + (fc.wantBulk ? '每日 +150 kcal 推高盈余' : '每日 -150 kcal 微调缺口') + '</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-plateau-steps">+ 添加「日增 2000 步」微习惯</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-plateau-refeed">启用减载/回补 3 天缓冲</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // #10 Custom Plan Builder & Share Code Export/Import
  // ==================================================================
  function encodePlanShareCode(planObj) {
    if (!planObj) return '';
    const slim = {
      name: String(planObj.name || '我的自定义课表').slice(0, 40),
      subtitle: String(planObj.subtitle || '').slice(0, 80),
      equipStyle: planObj.equipStyle || 'gym',
      days: (planObj.days || []).slice(0, 7).map(function (d, i) {
        return {
          dayName: DAY_NAMES[i] || d.dayName,
          title: String(d.title || (d.isRest ? '休息日' : '训练日')).slice(0, 36),
          isRest: Boolean(d.isRest),
          exercises: (d.exercises || []).slice(0, 12).map(function (ex) {
            return { id: ex.exerciseId, s: Number(ex.sets) || 3, r: String(ex.reps || '8-12'), rpe: Number(ex.rpe) || 8, rest: Number(ex.restSec) || 90 };
          })
        };
      })
    };
    return 'FITCRAFT_PLAN:' + encodeB64Url(JSON.stringify(slim));
  }

  function decodePlanShareCode(rawCode, exMap) {
    const txt = String(rawCode || '').trim();
    const idx = txt.indexOf('FITCRAFT_PLAN:');
    if (idx === -1) return { ok: false, error: '未识别到 FITCRAFT_PLAN: 课表口令前缀' };
    try {
      const payload = txt.slice(idx + 'FITCRAFT_PLAN:'.length).split(/\s/)[0];
      const obj = JSON.parse(decodeB64Url(payload));
      if (!obj || !obj.name || !Array.isArray(obj.days)) return { ok: false, error: '课表口令数据结构不完整' };
      const map = exMap || {};
      const days = DAY_NAMES.map(function (dn, i) {
        const src = obj.days[i] || { isRest: true, title: '主动恢复日', exercises: [] };
        const exs = (Array.isArray(src.exercises) ? src.exercises : [])
          .filter(function (e) { return e && map[e.id]; })
          .slice(0, 24)
          .map(function (e) {
            return {
              exerciseId: e.id,
              sets: clamp(Number(e.s) || 3, 1, 10),
              reps: String(e.r || '8-12').slice(0, 16),
              rpe: clamp(Number(e.rpe) || 8, 5, 10),
              restSec: clamp(Number(e.rest) || 90, 30, 300),
              note: ''
            };
          });
        return {
          dayName: dn,
          title: String(src.title || (src.isRest ? '休息日' : '训练日')).trim().slice(0, 40) || (src.isRest ? '休息日' : '训练日'),
          isRest: Boolean(src.isRest && exs.length === 0),
          warmup: '5分钟轻有氧 + 对应关节动态热身',
          cardioTip: '视精力搭配 20–30 分钟中低强度有氧',
          stretch: '目标肌群静态拉伸 2 组 × 30 秒',
          exercises: exs
        };
      });
      const trainDays = days.filter(function (d) { return !d.isRest; }).length || 3;
      return {
        ok: true,
        plan: {
          id: 'cp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          name: String(obj.name).trim().slice(0, 60) || '自定义导入课表',
          subtitle: String(obj.subtitle || '通过口令导入的个人定制课表').trim().slice(0, 120),
          isCustom: true,
          equipLabel: '自定义导入',
          rationale: '通过 FITCRAFT_PLAN 口令一键导入，可在方案页自由增删动作或微调休息日。',
          progressionRule: '遵循双渐进超负荷：目标次数区间全部稳定达标且 RPE≤8 时，下次小幅加重 2.5%。',
          cardioStrategy: '配合每周 150 分钟中低强度有氧或球类运动，提升心肺恢复能力。',
          match: { goals: ['std_cut', 'recomp', 'lean_bulk', 'fast_bulk'], levels: ['beginner', 'intermediate', 'advanced'], days: [trainDays], equip: ['gym', 'gym_machine', 'gym_free', 'dumbbell', 'home_no_eq'] },
          days: days
        }
      };
    } catch (e) {
      return { ok: false, error: '口令解码失败，请确认完整复制无截断' };
    }
  }

  function renderCustomPlanBuilderModalBody(allPlans) {
    const plans = Array.isArray(allPlans) ? allPlans : [];
    const defaultTitles = ['上肢力量', '下肢/核心', '休息恢复', '推力/胸肩', '拉力/背二头', '气排球/有氧', '休息恢复'];
    return (
      '<div class="space-y-3">' +
        '<div class="grid grid-2 kpi-grid-2" style="gap:8px;">' +
          '<div class="form-group" style="grid-column:1/-1;"><label class="form-label" for="cp-name">新课表名称*</label><input id="cp-name" type="text" class="input input-sm" placeholder="如：4天上下肢 + 周六气排球"/></div>' +
          '<div class="form-group"><label class="form-label" for="cp-copy-from">可选：复制现有方案动作作为起点</label><select id="cp-copy-from" class="select">' +
            '<option value="">从空白课表开始</option>' +
            plans.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="form-group"><label class="form-label" for="cp-subtitle">简介/说明</label><input id="cp-subtitle" type="text" class="input input-sm" placeholder="如：偏固定器械护肩版本"/></div>' +
        '</div>' +
        '<div class="card" style="background:var(--secondary);padding:10px;">' +
          '<div class="fw-600 fs-13 mb-2">自定义周一至周日安排（若复制现有方案可留空沿用原日程）</div>' +
          '<div class="space-y-2">' +
            DAY_NAMES.map(function (dn, idx) {
              const isRestDef = idx === 2 || idx === 6;
              return '<div class="flex items-center gap-2">' +
                '<span class="fs-12 fw-600" style="width:36px;flex-shrink:0;">' + dn + '</span>' +
                '<input type="text" class="input input-sm" id="cp-day-title-' + idx + '" value="' + defaultTitles[idx] + '"/>' +
                '<label class="fs-12" style="white-space:nowrap;"><input type="checkbox" id="cp-day-rest-' + idx + '"' + (isRestDef ? ' checked' : '') + '/> 休</label>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="modal-sticky-footer modal-sticky-footer-actions">' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-save-custom-plan">✓ 创建并启用新课表</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderPlanShareModalBody(currentPlan) {
    const code = currentPlan ? encodePlanShareCode(currentPlan) : '';
    return (
      '<div class="space-y-3">' +
        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="fw-600 fs-13 mb-1">导出当前课表分享口令：' + esc((currentPlan && currentPlan.name) || '') + '</div>' +
          '<textarea id="plan-export-code-box" class="input tabular" rows="4" readonly>' + esc(code) + '</textarea>' +
          '<div class="flex justify-end mt-2"><button type="button" class="btn btn-sm btn-secondary" id="btn-copy-plan-code">📋 复制课表口令发给训练搭子</button></div>' +
        '</div>' +
        '<div class="card" style="padding:12px;">' +
          '<div class="fw-600 fs-13 mb-1">导入好友 / 教练分享的课表口令</div>' +
          '<textarea id="plan-import-code-input" class="input tabular" rows="3" placeholder="粘贴 FITCRAFT_PLAN:... 开头的口令"></textarea>' +
        '</div>' +
        '<div class="modal-sticky-footer modal-sticky-footer-actions">' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-import-plan-code">✓ 解析并导入为我的自定义课表</button>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // #11 Printable / Save-as-PDF Monthly Coach Report
  // ==================================================================
  function buildMonthlyCoachReportHtml(ctx, review, adaptive, prData, forecast) {
    const appState = (ctx && ctx.appState) || {};
    const profile = appState.profile || {};
    const cur = (review && review.current) || {};
    const pLogs = (appState.postureLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
    const postureDelta = pLogs.length >= 2
      ? (pLogs[0].overallScore + ' → ' + pLogs[pLogs.length - 1].overallScore + ' 分')
      : (pLogs.length === 1 ? (pLogs[0].overallScore + ' 分') : '暂无记录');
    return (
      '<div class="print-report-sheet">' +
        '<div class="flex items-center justify-between gap-2 pb-2" style="border-bottom:2px solid #0d9488;padding-bottom:10px;margin-bottom:14px;">' +
          '<div>' +
            '<h2 style="margin:0;font-size:20px;">FitCraft 月度训练与营养复盘报告</h2>' +
            '<div style="font-size:12px;color:#475569;margin-top:4px;">统计周期：' + esc(cur.startDate || '') + ' 至 ' + esc(cur.endDate || '') + ' · 体重 ' + (profile.weight || '--') + 'kg → 目标 ' + (profile.targetWeight || '--') + 'kg</div>' +
          '</div>' +
          '<div style="text-align:right;font-size:12px;color:#0f766e;font-weight:700;">DOTS ' + ((prData && prData.dots) || 0) + ' 分</div>' +
        '</div>' +
        '<div class="grid grid-4 kpi-grid-2" style="gap:8px;margin-bottom:14px;">' +
          '<div style="padding:10px;border:1px solid #cbd5e1;border-radius:8px;"><div style="font-size:11px;color:#475569;">力量训练</div><div style="font-size:18px;font-weight:700;">' + (cur.strengthSessions || 0) + ' 次 / ' + (cur.totalSets || 0) + ' 组</div><div style="font-size:11px;color:#475569;">容量 ' + (cur.totalVolKg || 0) + ' kg</div></div>' +
          '<div style="padding:10px;border:1px solid #cbd5e1;border-radius:8px;"><div style="font-size:11px;color:#475569;">有氧 / 球类</div><div style="font-size:18px;font-weight:700;">' + (cur.cardioMin || 0) + ' 分钟</div><div style="font-size:11px;color:#475569;">-' + (cur.cardioKcal || 0) + ' kcal</div></div>' +
          '<div style="padding:10px;border:1px solid #cbd5e1;border-radius:8px;"><div style="font-size:11px;color:#475569;">饮食达标</div><div style="font-size:18px;font-weight:700;">' + (cur.avgInKcal || 0) + ' kcal/日</div><div style="font-size:11px;color:#475569;">蛋白达标率 ' + (cur.proteinHitPct || 0) + '%</div></div>' +
          '<div style="padding:10px;border:1px solid #cbd5e1;border-radius:8px;"><div style="font-size:11px;color:#475569;">体重 &amp; 睡眠</div><div style="font-size:18px;font-weight:700;">' + ((review && review.weightChange > 0 ? '+' : '') + ((review && review.weightChange) || 0)) + ' kg</div><div style="font-size:11px;color:#475569;">均睡 ' + (cur.avgSleepHours || '--') + 'h · 体态 ' + esc(postureDelta) + '</div></div>' +
        '</div>' +
        '<div style="padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:12px;">' +
          '<div style="font-weight:700;font-size:13px;margin-bottom:6px;">动态 TDEE 与目标达标预测</div>' +
          '<div style="font-size:12px;line-height:1.6;">静态 TDEE：' + ((adaptive && adaptive.staticTdee) || '--') + ' kcal ｜ 反推真实 TDEE：<strong>' + ((adaptive && adaptive.observedTdee) || '--') + ' kcal</strong> ｜ 预计达标：<strong>' + esc((forecast && forecast.etaText) || '--') + '</strong>（近期速率 ' + ((forecast && forecast.weeklyRateKg) || 0) + ' kg/周）</div>' +
        '</div>' +
        '<div style="padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:12px;">' +
          '<div style="font-weight:700;font-size:13px;margin-bottom:6px;">核心力量 PR 概览（三大项总计 ' + ((prData && prData.big3Total) || 0) + ' kg）</div>' +
          '<table style="width:100%;border-collapse:collapse;font-size:12px;">' +
            '<thead><tr><th style="text-align:left;padding:4px 6px;border-bottom:1px solid #cbd5e1;">动作</th><th style="text-align:left;padding:4px 6px;border-bottom:1px solid #cbd5e1;">最佳 1RM</th><th style="text-align:left;padding:4px 6px;border-bottom:1px solid #cbd5e1;">倍数</th><th style="text-align:left;padding:4px 6px;border-bottom:1px solid #cbd5e1;">等级</th></tr></thead><tbody>' +
            ((prData && prData.coreRows) || []).map(function (r) {
              return '<tr><td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;">' + esc(r.label) + '</td><td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;">' + (r.best1RM > 0 ? (r.best1RM + ' kg') : '--') + '</td><td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;">' + r.ratio + '×BW</td><td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;">' + esc(r.tierName) + '</td></tr>';
            }).join('') +
            '</tbody></table>' +
        '</div>' +
        '<div class="grid grid-2" style="gap:10px;">' +
          '<div style="padding:10px;border:1px solid #cbd5e1;border-radius:8px;"><div style="font-weight:700;font-size:13px;margin-bottom:4px;">✅ 周期亮点</div><ul style="margin:0;padding-left:18px;font-size:12px;line-height:1.6;">' + ((review && review.highlights) || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
          '<div style="padding:10px;border:1px solid #cbd5e1;border-radius:8px;"><div style="font-weight:700;font-size:13px;margin-bottom:4px;">🎯 下月建议</div><ul style="margin:0;padding-left:18px;font-size:12px;line-height:1.6;">' + (((review && review.improvements && review.improvements.length) ? review.improvements : ['各维度表现均衡，下月继续保持稳步渐进！']).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('')) + '</ul></div>' +
        '</div>' +
      '</div>'
    );
  }

  function buildStandalonePrintableDoc(innerHtml, dateStr) {
    return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"/><title>FitCraft 月度复盘报告 ' + esc(dateStr) + '</title>' +
      '<style>body{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;color:#0f172a;max-width:860px;margin:24px auto;padding:0 16px;background:#fff;}' +
      '.grid{display:grid;}.grid-4{grid-template-columns:repeat(4,1fr);}.grid-2{grid-template-columns:repeat(2,1fr);}.flex{display:flex;}.items-center{align-items:center;}.justify-between{justify-content:space-between;}' +
      '@media print{body{margin:0;max-width:none;}}</style></head><body>' + innerHtml + '</body></html>';
  }

  function renderPrintReportModalBody(reportInnerHtml) {
    return (
      '<div class="space-y-3">' +
        '<div class="fs-12 text-muted">点击「打印 / 另存为 PDF」即可调用系统打印面板导出整洁的 A4 复盘报告，也可直接下载离线 HTML 报告留档发教练。</div>' +
        '<div id="print-report-preview" style="background:#ffffff;color:#0f172a;padding:16px;border-radius:10px;border:1px solid var(--card-border);">' +
          reportInnerHtml +
        '</div>' +
        '<div class="modal-sticky-footer modal-sticky-footer-actions">' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-download-html-report">⬇ 下载离线报告 HTML</button>' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-trigger-print-report">🖨️ 打印 / 另存为 PDF</button>' +
        '</div>' +
      '</div>'
    );
  }

  g.FitCraftSuite = {
    DAY_NAMES: DAY_NAMES,
    ensureSuiteState: ensureSuiteState,
    CameraBarcodeScanner: CameraBarcodeScanner,
    filterPickerExercises: filterPickerExercises,
    renderExercisePickerResultsHtml: renderExercisePickerResultsHtml,
    renderExercisePickerModalBody: renderExercisePickerModalBody,
    renderCustomExerciseModalBody: renderCustomExerciseModalBody,
    renderCustomFoodManagerModalBody: renderCustomFoodManagerModalBody,
    renderNlMealModalBody: renderNlMealModalBody,
    computeNutritionScheduleAdjustment: computeNutritionScheduleAdjustment,
    renderCarbCycleBankCardHtml: renderCarbCycleBankCardHtml,
    calcDotsScore: calcDotsScore,
    computeStrengthStandards: computeStrengthStandards,
    renderPrWallSubtabHtml: renderPrWallSubtabHtml,
    computeGoalForecastAndPlateau: computeGoalForecastAndPlateau,
    renderGoalForecastCardHtml: renderGoalForecastCardHtml,
    encodePlanShareCode: encodePlanShareCode,
    decodePlanShareCode: decodePlanShareCode,
    renderCustomPlanBuilderModalBody: renderCustomPlanBuilderModalBody,
    renderPlanShareModalBody: renderPlanShareModalBody,
    buildMonthlyCoachReportHtml: buildMonthlyCoachReportHtml,
    buildStandalonePrintableDoc: buildStandalonePrintableDoc,
    renderPrintReportModalBody: renderPrintReportModalBody
  };
})(typeof window !== 'undefined' ? window : globalThis);
