(function (g) {
  'use strict';

  function round1(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function localDateStr(dt) {
    const d = dt instanceof Date ? dt : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function shiftDateStr(baseStr, deltaDays) {
    const parts = String(baseStr || localDateStr()).split('-').map(Number);
    const dt = new Date(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1);
    dt.setDate(dt.getDate() + Number(deltaDays || 0));
    return localDateStr(dt);
  }

  function daysBetweenDates(startStr, endStr) {
    if (!startStr || !endStr) return 0;
    const sp = String(startStr).split('-').map(Number);
    const ep = String(endStr).split('-').map(Number);
    const sDt = new Date(sp[0], (sp[1] || 1) - 1, sp[2] || 1);
    const eDt = new Date(ep[0], (ep[1] || 1) - 1, ep[2] || 1);
    return Math.round((eDt.getTime() - sDt.getTime()) / 86400000);
  }

  // ==================================================================
  // 0. State Normalization (ensureProState)
  // ==================================================================
  function ensureProState(st) {
    if (!st || typeof st !== 'object') return;
    if (!st.groceryChecks || typeof st.groceryChecks !== 'object') {
      st.groceryChecks = {};
    }
    if (!Array.isArray(st.groceryCustomItems)) {
      st.groceryCustomItems = [];
    }
    const defMeso = {
      enabled: false,
      name: '6周渐进肌肥大周期',
      totalWeeks: 6,
      deloadEvery: 4,
      startDate: localDateStr(),
      autoDeloadOnFatigue: true,
      manualDeloadWeek: false
    };
    if (!st.mesocycle || typeof st.mesocycle !== 'object') {
      st.mesocycle = Object.assign({}, defMeso);
    } else {
      st.mesocycle = Object.assign({}, defMeso, st.mesocycle);
      st.mesocycle.totalWeeks = clamp(Number(st.mesocycle.totalWeeks) || 6, 4, 8);
      st.mesocycle.deloadEvery = clamp(Number(st.mesocycle.deloadEvery) || 4, 3, 6);
      if (!st.mesocycle.startDate) st.mesocycle.startDate = localDateStr();
    }

    const defCycle = {
      enabled: false,
      lastPeriodStart: shiftDateStr(localDateStr(), -7),
      cycleLength: 28,
      periodLength: 5,
      autoAdjustCalories: true,
      autoAdjustWeights: true
    };
    if (!st.cycleMode || typeof st.cycleMode !== 'object') {
      st.cycleMode = Object.assign({}, defCycle);
    } else {
      st.cycleMode = Object.assign({}, defCycle, st.cycleMode);
      st.cycleMode.cycleLength = clamp(Number(st.cycleMode.cycleLength) || 28, 21, 45);
      st.cycleMode.periodLength = clamp(Number(st.cycleMode.periodLength) || 5, 2, 10);
      if (!st.cycleMode.lastPeriodStart) st.cycleMode.lastPeriodStart = defCycle.lastPeriodStart;
    }
  }

  // ==================================================================
  // Feature 2: Set Types (Working / Warmup / Drop / Superset)
  // ==================================================================
  const SET_TYPES = {
    working: {
      id: 'working',
      code: '正',
      label: '正式组（计入容量与 1RM）',
      shortLabel: '正式组',
      countsEffective: true,
      counts1RM: true,
      badgeClass: 'set-type-working'
    },
    warmup: {
      id: 'warmup',
      code: 'W',
      label: '热身组（仅记录动作，不计入正式容量、1RM 与疲劳）',
      shortLabel: '热身组 W',
      countsEffective: false,
      counts1RM: false,
      badgeClass: 'set-type-warmup'
    },
    drop: {
      id: 'drop',
      code: 'D',
      label: '递减组（计入有效容量，不参与最大 1RM 估算）',
      shortLabel: '递减组 D',
      countsEffective: true,
      counts1RM: false,
      badgeClass: 'set-type-drop'
    },
    superset: {
      id: 'superset',
      code: 'S',
      label: '超级组（短歇配对组，计入容量与 1RM）',
      shortLabel: '超级组 S',
      countsEffective: true,
      counts1RM: true,
      badgeClass: 'set-type-superset'
    }
  };

  const SET_TYPE_ORDER = ['working', 'warmup', 'drop', 'superset'];

  function normalizeSetType(val) {
    return SET_TYPES[val] ? val : 'working';
  }

  function nextSetType(cur) {
    const idx = SET_TYPE_ORDER.indexOf(normalizeSetType(cur));
    return SET_TYPE_ORDER[(idx + 1) % SET_TYPE_ORDER.length];
  }

  function isEffectiveSet(s) {
    return Boolean(s && s.done && normalizeSetType(s.setType) !== 'warmup');
  }

  function is1RMSet(s) {
    const t = normalizeSetType(s && s.setType);
    return Boolean(s && s.done && t !== 'warmup' && t !== 'drop');
  }

  // ==================================================================
  // Feature 1: Last Performance Ghost & Double Progression
  // ==================================================================
  function getLastExercisePerformance(workouts, exerciseId, opts) {
    const options = opts || {};
    if (!exerciseId || !Array.isArray(workouts) || workouts.length === 0) return null;
    const sorted = workouts.slice().sort(function (a, b) {
      const cmp = String(b.date || '').localeCompare(String(a.date || ''));
      if (cmp !== 0) return cmp;
      return String(b.id || '').localeCompare(String(a.id || ''));
    });

    let hasRealLogForEx = false;
    for (let i = 0; i < sorted.length; i++) {
      const w = sorted[i];
      if (String(w.id || '').indexOf('demo_w_') === 0) continue;
      const found = (w.exercises || []).find(function (it) {
        return it.exerciseId === exerciseId && (it.sets || []).some(isEffectiveSet);
      });
      if (found) {
        hasRealLogForEx = true;
        break;
      }
    }

    for (let i = 0; i < sorted.length; i++) {
      const w = sorted[i];
      if (options.excludeId && w.id === options.excludeId) continue;
      if (hasRealLogForEx && String(w.id || '').indexOf('demo_w_') === 0) continue;
      const item = (w.exercises || []).find(function (it) {
        return it.exerciseId === exerciseId && (it.sets || []).some(isEffectiveSet);
      });
      if (!item) continue;

      const workingSets = (item.sets || []).filter(isEffectiveSet).map(function (s) {
        return {
          weight: Number(s.weight) || 0,
          reps: Number(s.reps) || 0,
          rpe: Number(s.rpe) || 8,
          setType: normalizeSetType(s.setType)
        };
      });
      if (!workingSets.length) continue;

      let topSet = workingSets[0];
      workingSets.forEach(function (s) {
        if (s.weight > topSet.weight || (s.weight === topSet.weight && s.reps > topSet.reps)) {
          topSet = s;
        }
      });
      const avgRpe = round1(workingSets.reduce(function (sum, s) { return sum + (s.rpe || 8); }, 0) / workingSets.length);
      const compactSets = workingSets.slice(0, 4).map(function (s) {
        return (s.weight > 0 ? (s.weight + 'kg') : '自重') + '×' + s.reps;
      }).join(' / ') + (workingSets.length > 4 ? ' …' : '');

      const summaryText = (topSet.weight > 0 ? (topSet.weight + 'kg') : '徒手') + ' × ' + topSet.reps + '次 (RPE ' + (topSet.rpe || avgRpe) + ') · 共 ' + workingSets.length + ' 组 [' + compactSets + ']';
      return {
        date: w.date || '',
        sets: workingSets,
        topSet: topSet,
        avgRpe: avgRpe,
        compactSets: compactSets,
        summaryText: summaryText
      };
    }
    return null;
  }

  function parseRepTargetBounds(repStr, fallbackStr) {
    const pick = function (raw) {
      const mRange = String(raw || '').match(/(\d+)\s*[-–~]\s*(\d+)/);
      if (mRange) return { min: Number(mRange[1]), max: Number(mRange[2]), isRange: true };
      const mSingle = String(raw || '').match(/(\d+)/);
      if (mSingle) return { min: Number(mSingle[1]), max: Number(mSingle[1]), isRange: false };
      return null;
    };
    const primary = pick(repStr);
    const fb = pick(fallbackStr);
    if (primary && !primary.isRange && fb && fb.isRange && primary.min >= fb.min && primary.max <= fb.max) {
      return fb;
    }
    return primary || fb || { min: 8, max: 12, isRange: true };
  }

  function getProgressionStep(ex, baseWeight) {
    const eq = (ex && ex.equipment) || 'machine';
    if (eq === 'dumbbell') return baseWeight < 10 ? 1 : 2;
    if (eq === 'machine' || eq === 'cable') return baseWeight < 30 ? 2.5 : 5;
    const isLower = ex && (ex.muscle === 'legs' || ex.pattern === 'squat' || ex.pattern === 'hinge');
    if ((eq === 'barbell' || eq === 'smith') && isLower && baseWeight >= 80) return 5;
    return 2.5;
  }

  function evaluateDoubleProgression(lastPerf, exercise, targetRepsRaw) {
    if (!lastPerf || !lastPerf.sets || !lastPerf.sets.length || !exercise) {
      return { shouldIncrease: false };
    }
    if (exercise.equipment === 'bodyweight' || exercise.equipment === 'cardio_eq' ||
        exercise.muscle === 'warmup' || exercise.muscle === 'stretch' || exercise.muscle === 'cardio') {
      return { shouldIncrease: false };
    }

    const bounds = parseRepTargetBounds(targetRepsRaw, exercise.defaultReps);
    const maxReps = Math.max(1, bounds.max);
    const allHitCeiling = lastPerf.sets.every(function (s) {
      return Number(s.reps) >= maxReps;
    });
    const baseWeight = Number(lastPerf.topSet && lastPerf.topSet.weight) || 0;
    const topRpe = Number(lastPerf.topSet && lastPerf.topSet.rpe) || 8;
    const rpeEasyEnough = lastPerf.avgRpe <= 8.5 || topRpe <= 8;

    if (!allHitCeiling || !rpeEasyEnough || baseWeight <= 0) {
      return {
        shouldIncrease: false,
        baseWeight: baseWeight,
        maxReps: maxReps,
        minReps: bounds.min
      };
    }

    const stepKg = getProgressionStep(exercise, baseWeight);
    const suggestedWeight = Math.round((baseWeight + stepKg) * 100) / 100;
    return {
      shouldIncrease: true,
      baseWeight: baseWeight,
      suggestedWeight: suggestedWeight,
      stepKg: stepKg,
      minReps: bounds.min,
      maxReps: maxReps,
      badgeText: '建议 +' + stepKg + 'kg → ' + suggestedWeight + 'kg',
      reason: '上次全组达成目标上限 ' + maxReps + ' 次且平均 RPE ' + lastPerf.avgRpe + ' ≤ 8.5'
    };
  }

  // ==================================================================
  // Feature 3: Barcode & Nutrition Label OCR Scanner
  // ==================================================================
  const BARCODE_FOOD_PRESETS = [
    { barcode: '6901285991219', name: '蒙牛纯牛奶 (250ml)', servingGrams: 250, kcal100: 64, p100: 3.2, c100: 4.8, f100: 3.6, category: 'dairy' },
    { barcode: '6907992512037', name: '伊利脱脂纯牛奶 (250ml)', servingGrams: 250, kcal100: 35, p100: 3.3, c100: 4.9, f100: 0.2, category: 'dairy' },
    { barcode: '6921168509256', name: '农夫山泉东方树叶 (无糖茶 500ml)', servingGrams: 500, kcal100: 0, p100: 0, c100: 0, f100: 0, category: 'dairy' },
    { barcode: '6901939612026', name: '元气森林白桃气泡水 (0糖0脂 480ml)', servingGrams: 480, kcal100: 0, p100: 0, c100: 0, f100: 0, category: 'dairy' },
    { barcode: '6928804011142', name: '三得利无糖乌龙茶 (500ml)', servingGrams: 500, kcal100: 0, p100: 0, c100: 0, f100: 0, category: 'dairy' },
    { barcode: '6923644278114', name: '蒙牛特仑苏低脂牛奶 (250ml)', servingGrams: 250, kcal100: 49, p100: 3.6, c100: 5.0, f100: 1.5, category: 'dairy' },
    { barcode: '6925303771284', name: '薄荷健康即食鸡胸肉 (原味 100g)', servingGrams: 100, kcal100: 112, p100: 23.0, c100: 1.5, f100: 1.5, category: 'protein' },
    { barcode: '6970281910051', name: '鲨鱼菲特奥尔良即食鸡胸 (100g)', servingGrams: 100, kcal100: 121, p100: 22.8, c100: 2.2, f100: 2.1, category: 'protein' },
    { barcode: '6920459905121', name: '简爱 0%蔗糖高蛋白希腊酸奶 (135g)', servingGrams: 135, kcal100: 84, p100: 8.5, c100: 4.5, f100: 3.5, category: 'dairy' },
    { barcode: '6903148091029', name: '桂格即食纯燕麦片 (袋装)', servingGrams: 40, kcal100: 375, p100: 13.5, c100: 62.0, f100: 7.2, category: 'carb' },
    { barcode: '6923450656181', name: '桃李全麦切片吐司 (包装)', servingGrams: 80, kcal100: 255, p100: 9.8, c100: 45.0, f100: 3.6, category: 'carb' },
    { barcode: '6902890198017', name: '乐事原味薯片 (70g 袋)', servingGrams: 70, kcal100: 540, p100: 6.2, c100: 53.0, f100: 33.5, category: 'snack' },
    { barcode: '6901668002883', name: '奥利奥原味夹心饼干 (97g)', servingGrams: 97, kcal100: 484, p100: 5.0, c100: 69.0, f100: 21.0, category: 'snack' },
    { barcode: '6921211112013', name: '旺旺黑豆无糖豆浆 (250ml)', servingGrams: 250, kcal100: 34, p100: 3.0, c100: 2.2, f100: 1.4, category: 'dairy' },
    { barcode: '6901028182294', name: '达利园全麦欧包 (紫薯芋泥 100g)', servingGrams: 100, kcal100: 245, p100: 8.2, c100: 46.5, f100: 2.8, category: 'carb' },
    { barcode: '6921317905014', name: '东方甄选黑椒即食牛肉丸 (100g)', servingGrams: 100, kcal100: 148, p100: 21.5, c100: 3.5, f100: 5.2, category: 'protein' },
    { barcode: '6907992501123', name: '安慕希高蛋白希腊酸奶 (205g)', servingGrams: 205, kcal100: 96, p100: 4.5, c100: 11.8, f100: 3.4, category: 'dairy' },
    { barcode: '6948939610017', name: '7-11 黑椒鸡肉蛋白便当 (盒装)', servingGrams: 380, kcal100: 152, p100: 11.5, c100: 18.0, f100: 3.8, category: 'takeout' },
    { barcode: '6924187822016', name: '每日坚果综合包 (25g 小袋)', servingGrams: 25, kcal100: 560, p100: 15.0, c100: 24.0, f100: 45.0, category: 'fat' },
    { barcode: '6901424200105', name: '魔芋爽/素毛肚低卡零食 (18g)', servingGrams: 18, kcal100: 122, p100: 2.5, c100: 10.2, f100: 7.5, category: 'snack' }
  ];

  function parseNutritionLabelText(rawText) {
    const text = String(rawText || '')
      .replace(/：/g, ':')
      .replace(/，/g, ',')
      .replace(/（/g, '(')
      .replace(/）/g, ')')
      .replace(/克/g, 'g')
      .replace(/毫升/g, 'ml')
      .trim();
    if (!text) {
      return { ok: false, error: '请先输入或粘贴包装营养成分表文字' };
    }

    // Check per serving vs per 100g
    const hasPer100 = /每\s*100\s*(?:g|ml)|per\s*100\s*(?:g|ml)|\/\s*100\s*(?:g|ml)/i.test(text);
    const servingMatch = text.match(/(?:每份|每袋|每瓶|每盒|每罐|每支|per\s*serving|serving\s*size)[^\d\n]{0,12}(\d+(?:\.\d+)?)\s*(?:g|ml)/i);
    const netMatch = text.match(/(?:净含量|净重|规格|net\s*wt\.?)\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(?:g|ml)/i);
    const servingGrams = servingMatch
      ? clamp(Math.round(Number(servingMatch[1])), 5, 2000)
      : (netMatch ? clamp(Math.round(Number(netMatch[1])), 5, 2000) : 100);

    const perServingMode = !hasPer100 && Boolean(servingMatch && Number(servingMatch[1]) > 0 && Number(servingMatch[1]) !== 100);
    const scaleTo100 = perServingMode ? (100 / Number(servingMatch[1])) : 1;

    // Extract kcal / kJ
    let kcalVal = null;
    const kcalMatch = text.match(/(?:能量|热量|calories?|energy)[^\d\n]{0,18}(\d+(?:\.\d+)?)\s*(?:kcal|千卡|大卡)/i) ||
                      text.match(/(\d+(?:\.\d+)?)\s*(?:kcal|千卡|大卡)/i);
    const kjMatch = text.match(/(?:能量|热量|energy)[^\d\n]{0,18}(\d+(?:\.\d+)?)\s*(?:kJ|千焦)/i) ||
                    text.match(/(\d+(?:\.\d+)?)\s*(?:kJ|千焦)/i);

    let convertedFromKj = false;
    if (kcalMatch) {
      kcalVal = Number(kcalMatch[1]);
    } else if (kjMatch) {
      kcalVal = Math.round(Number(kjMatch[1]) / 4.184);
      convertedFromKj = true;
    }

    const extractNutrient = function (re) {
      const m = text.match(re);
      return m ? Number(m[1]) : 0;
    };

    const pRaw = extractNutrient(/(?:蛋白质|蛋白|protein)[^\d\n]{0,15}(\d+(?:\.\d+)?)\s*g/i);
    const fRaw = extractNutrient(/(?:总脂肪|脂肪|fat)[^\d\n]{0,15}(\d+(?:\.\d+)?)\s*g/i);
    const cRaw = extractNutrient(/(?:碳水化合物|碳水|carbohydrates?|carbs?)[^\d\n]{0,15}(\d+(?:\.\d+)?)\s*g/i);

    if (kcalVal === null && pRaw === 0 && fRaw === 0 && cRaw === 0) {
      return { ok: false, error: '未识别到能量(kJ/kcal)或蛋白/脂肪/碳水数值，请检查格式' };
    }

    const p100 = round1(pRaw * scaleTo100);
    const f100 = round1(fRaw * scaleTo100);
    const c100 = round1(cRaw * scaleTo100);
    const kcal100 = kcalVal !== null
      ? Math.round(kcalVal * scaleTo100)
      : Math.round(p100 * 4 + c100 * 4 + f100 * 9);

    let inferredName = '';
    const nameMatch = text.match(/(?:品名|食品名称|名称|产品)\s*[:：]\s*([^\n,;，；]{2,28})/);
    if (nameMatch) inferredName = nameMatch[1].trim();

    return {
      ok: true,
      name: inferredName,
      grams: servingGrams,
      kcal100: clamp(kcal100, 0, 950),
      p100: clamp(p100, 0, 100),
      c100: clamp(c100, 0, 100),
      f100: clamp(f100, 0, 100),
      convertedFromKj: convertedFromKj,
      perServingNormalized: perServingMode,
      note: (convertedFromKj ? '已自动将千焦(kJ)换算为千卡(kcal)；' : '') +
            (perServingMode ? ('已按每份 ' + servingMatch[1] + 'g 自动折算为每 100g 数值') : '已按每 100g/100ml 解析')
    };
  }

  async function lookupBarcodeProduct(rawCode) {
    const code = String(rawCode || '').replace(/[^\dA-Za-z-]/g, '').trim();
    if (!code) {
      return { found: false, source: 'empty', error: '请输入条形码数字（如 6901285991219）' };
    }

    const localMatch = BARCODE_FOOD_PRESETS.find(function (item) {
      return item.barcode === code;
    });
    if (localMatch) {
      return {
        found: true,
        source: 'local_preset',
        product: Object.assign({}, localMatch)
      };
    }

    if (typeof fetch !== 'function') {
      return { found: false, source: 'offline', error: '当前本地库暂无该条码，且运行环境不支持联网查询，请手动微调营养值' };
    }

    try {
      let timerId = null;
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      if (ctrl && typeof setTimeout === 'function') {
        timerId = setTimeout(function () { ctrl.abort(); }, 6000);
      }
      const res = await fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json', {
        signal: ctrl ? ctrl.signal : undefined
      });
      if (timerId) clearTimeout(timerId);
      if (!res || !res.ok) {
        throw new Error('HTTP ' + (res ? res.status : '503'));
      }
      const data = await res.json();
      if (!data || data.status !== 1 || !data.product) {
        return { found: false, source: 'openfoodfacts', error: 'OpenFoodFacts 暂无条码 ' + code + ' 数据，可切到「成分表 OCR」粘贴包装文字' };
      }
      const p = data.product;
      const nut = p.nutriments || {};
      const kcal = nut['energy-kcal_100g'] !== undefined
        ? Math.round(Number(nut['energy-kcal_100g']))
        : (nut['energy-kj_100g'] !== undefined ? Math.round(Number(nut['energy-kj_100g']) / 4.184) : Math.round((Number(nut.energy_100g) || 0) / 4.184));
      return {
        found: true,
        source: 'openfoodfacts',
        product: {
          barcode: code,
          name: String(p.product_name_zh || p.product_name || ('条码食品 ' + code)).trim(),
          servingGrams: clamp(parseInt(String(p.serving_quantity || 100), 10) || 100, 10, 2000),
          kcal100: clamp(kcal || 0, 0, 950),
          p100: round1(Number(nut.proteins_100g) || 0),
          c100: round1(Number(nut.carbohydrates_100g) || 0),
          f100: round1(Number(nut.fat_100g) || 0),
          category: 'snack'
        }
      };
    } catch (err) {
      return {
        found: false,
        source: 'offline_fallback',
        error: '条码 ' + code + ' 未命中本地常见包装食库（离线或外部接口不可达），可切至成分表解析或直接编辑营养值'
      };
    }
  }

  function renderLabelScannerModalBody(labelState, cfg, foodCategories) {
    const ls = labelState || {};
    const tab = ls.tab === 'barcode' ? 'barcode' : 'label';
    const cats = foodCategories || {
      protein: '优质蛋白', carb: '主食碳水', dairy: '乳品饮品',
      fat: '健康脂肪', veg: '蔬菜菌菇', fruit: '水果', takeout: '家常菜与外食', snack: '零食快餐'
    };
    const grams = Math.max(1, Number(ls.grams) || 100);
    const ratio = grams / 100;
    const prevKcal = Math.round((Number(ls.kcal100) || 0) * ratio);
    const prevP = round1((Number(ls.p100) || 0) * ratio);
    const prevC = round1((Number(ls.c100) || 0) * ratio);
    const prevF = round1((Number(ls.f100) || 0) * ratio);

    return (
      '<div id="label-scanner-modal-root" class="space-y-3">' +
        '<div class="pill-row">' +
          '<button type="button" class="pill' + (tab === 'label' ? ' active' : '') + '" data-label-tab="label">🧾 成分表 OCR / 文字解析</button>' +
          '<button type="button" class="pill' + (tab === 'barcode' ? ' active' : '') + '" data-label-tab="barcode">🏷️ 扫条码 / 输入条码查热量</button>' +
        '</div>' +

        (tab === 'label'
          ? '<div class="card" style="background:var(--secondary);padding:12px;">' +
              '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
                '<div class="fw-600 fs-13">方式 A：拍照 / 上传包装营养成分表</div>' +
                '<label class="btn btn-xs btn-primary" style="cursor:pointer;">📷 拍成分表 (AI 识别)<input id="input-label-photo" type="file" accept="image/*" capture="environment" style="display:none;"/></label>' +
              '</div>' +
              '<div class="fs-12 text-muted mb-2">' +
                ((cfg && cfg.hasApiKey)
                  ? '已配置视觉模型（' + esc(cfg.model) + '），上传包装背面「营养成分表」照片将自动读取每 100g 数据并换算千焦→千卡。'
                  : '未配置 AI Key 也没关系！下方支持<strong>离线成分表文字极速解析</strong>（自动识别千焦 kJ → 千卡 kcal 及每份折算）。') +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label" for="label-ocr-raw-text">方式 B：离线粘贴成分表文字（如：每100克 能量 1850千焦 蛋白质 12g 脂肪 8.5g 碳水化合物 52g）</label>' +
                '<textarea id="label-ocr-raw-text" class="input" rows="3" placeholder="示例：能量 680kJ 蛋白质 9.2g 脂肪 2.4g 碳水 22g 净含量 150g">' + esc(ls.rawText || '') + '</textarea>' +
              '</div>' +
              '<div class="flex justify-end mt-2">' +
                '<button type="button" class="btn btn-sm btn-secondary" id="btn-parse-label-text">⚡ 一键提取并换算为每 100g</button>' +
              '</div>' +
            '</div>'
          : '<div class="card" style="background:var(--secondary);padding:12px;">' +
              '<div class="fw-600 fs-13 mb-2">输入包装条形码（内置 ' + BARCODE_FOOD_PRESETS.length + ' 款常见健身包装食品 + 联网库）</div>' +
              '<div class="flex flex-wrap gap-2 mb-2">' +
                '<button type="button" class="btn btn-xs btn-primary" id="btn-start-camera-barcode">📷 摄像头实时扫码</button>' +
                '<button type="button" class="btn btn-xs btn-danger hidden" id="btn-stop-camera-barcode">停止摄像头</button>' +
                '<label class="btn btn-xs btn-secondary" style="cursor:pointer;">🖼 拍条码照片识码<input id="input-barcode-photo" type="file" accept="image/*" capture="environment" style="display:none;"/></label>' +
              '</div>' +
              '<div id="barcode-camera-wrap" class="barcode-camera-wrap hidden">' +
                '<video id="barcode-camera-video" playsinline muted autoplay></video>' +
                '<div class="barcode-scan-line"></div>' +
                '<div class="barcode-camera-hint" id="barcode-camera-status">请将商品条形码对准红线框内...</div>' +
              '</div>' +
              '<div class="flex gap-2">' +
                '<input id="label-barcode-input" type="text" class="input tabular" placeholder="如 6901285991219" value="' + esc(ls.barcode || '') + '"/>' +
                '<button type="button" class="btn btn-sm btn-primary" id="btn-lookup-barcode"' + (ls.loading ? ' disabled' : '') + '>' + (ls.loading ? '查询中...' : '查询条码') + '</button>' +
              '</div>' +
              '<div class="fs-12 text-muted mt-2 mb-1">常见扫码速填：</div>' +
              '<div class="pill-row pill-wrap" style="gap:6px;">' +
                BARCODE_FOOD_PRESETS.slice(0, 8).map(function (b) {
                  return '<button type="button" class="pill" style="font-size:11px;padding:4px 8px;" data-barcode-preset="' + esc(b.barcode) + '">' + esc(b.name.split(' (')[0]) + '</button>';
                }).join('') +
              '</div>' +
            '</div>') +

        (ls.error ? '<div class="fs-12 text-error" style="padding:8px 10px;border-radius:8px;background:rgba(239,68,68,0.09);border:1px solid rgba(239,68,68,0.35);">' + esc(ls.error) + '</div>' : '') +
        (ls.note ? '<div class="fs-12 text-primary" style="padding:8px 10px;border-radius:8px;background:var(--accent);">✅ ' + esc(ls.note) + '</div>' : '') +

        '<div class="card" style="padding:12px;">' +
          '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
            '<div class="fw-600 fs-13">核对食物营养参数</div>' +
            '<div class="fs-12 fw-600 text-primary tabular" id="label-live-preview">当前份量 ' + grams + 'g ≈ ' + prevKcal + ' kcal (P ' + prevP + 'g / C ' + prevC + 'g / F ' + prevF + 'g)</div>' +
          '</div>' +
          '<div class="grid grid-2" style="gap:8px;">' +
            '<div class="form-group"><label class="form-label" for="label-food-name">食物名称*</label><input id="label-food-name" type="text" class="input input-sm" placeholder="如：即食低脂鸡胸" value="' + esc(ls.name || '') + '"/></div>' +
            '<div class="form-group"><label class="form-label" for="label-food-cat">分类</label>' +
              '<select id="label-food-cat" class="select">' +
                Object.keys(cats).filter(function (k) { return k !== 'all'; }).map(function (k) {
                  return '<option value="' + k + '"' + ((ls.category || 'snack') === k ? ' selected' : '') + '>' + esc(cats[k]) + '</option>';
                }).join('') +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="grid grid-3 kpi-grid-2 mt-2" style="gap:8px;">' +
            '<div class="form-group"><label class="form-label" for="label-food-grams">食用份量 (g)</label><input id="label-food-grams" type="number" inputmode="numeric" min="1" max="2500" step="5" class="input input-sm tabular" value="' + grams + '"/></div>' +
            '<div class="form-group"><label class="form-label" for="label-food-kcal">热量 (kcal/100g)</label><input id="label-food-kcal" type="number" inputmode="decimal" min="0" max="950" class="input input-sm tabular" value="' + (Number(ls.kcal100) || 0) + '"/></div>' +
            '<div class="form-group"><label class="form-label" for="label-food-p">蛋白 (g/100g)</label><input id="label-food-p" type="number" inputmode="decimal" min="0" max="100" step="0.1" class="input input-sm tabular" value="' + (Number(ls.p100) || 0) + '"/></div>' +
            '<div class="form-group"><label class="form-label" for="label-food-c">碳水 (g/100g)</label><input id="label-food-c" type="number" inputmode="decimal" min="0" max="100" step="0.1" class="input input-sm tabular" value="' + (Number(ls.c100) || 0) + '"/></div>' +
            '<div class="form-group"><label class="form-label" for="label-food-f">脂肪 (g/100g)</label><input id="label-food-f" type="number" inputmode="decimal" min="0" max="100" step="0.1" class="input input-sm tabular" value="' + (Number(ls.f100) || 0) + '"/></div>' +
          '</div>' +
        '</div>' +
        '<div class="modal-sticky-footer modal-sticky-footer-actions">' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-label-save-only">仅存为自定义食物库</button>' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-label-save-and-log">✓ 保存并立即记入当前餐次</button>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // Feature 4: Weekly Smart Grocery Shopping List
  // ==================================================================
  const GROCERY_AISLES = {
    protein: { label: '🥩 肉蛋水产与豆制品', order: 1 },
    veg: { label: '🥬 新鲜蔬菜与菌菇', order: 2 },
    carb: { label: '🍚 主食谷物与薯类', order: 3 },
    fruit_dairy: { label: '🥛 水果与乳品饮品', order: 4 },
    fat_other: { label: '🥑 坚果油脂与调味', order: 5 }
  };

  function resolveGroceryAisle(category) {
    if (category === 'protein') return 'protein';
    if (category === 'veg') return 'veg';
    if (category === 'carb') return 'carb';
    if (category === 'fruit' || category === 'dairy') return 'fruit_dairy';
    return 'fat_other';
  }

  function getShoppingHint(food, grams) {
    const nm = String((food && food.name) || '');
    if (/米饭（熟）|杂粮饭（熟）|二米饭/.test(nm)) {
      return '约需生米 ' + Math.round(grams * 0.43) + 'g';
    }
    if (/熟|水煮|清炖|清蒸/.test(nm) && (food.category === 'protein')) {
      return '约需生鲜 ' + Math.round(grams * 1.28) + 'g';
    }
    if (/全蛋/.test(nm)) {
      return '约 ' + Math.max(1, Math.round(grams / 55)) + ' 个鸡蛋';
    }
    if (/牛奶|豆浆|酸奶/.test(nm)) {
      return '约 ' + Math.max(1, Math.round(grams / 250)) + ' 盒/袋';
    }
    return '';
  }

  function buildWeeklyGroceryList(ctx, opts) {
    const options = opts || {};
    const appState = ctx.appState || {};
    const MEAL_TEMPLATES = ctx.MEAL_TEMPLATES || [];
    const FOOD_MAP = ctx.FOOD_MAP || {};
    const adaptMealTemplate = ctx.adaptMealTemplate;
    const getDietPlanRecommendations = ctx.getDietPlanRecommendations;
    const getEffectiveTargets = ctx.getEffectiveTargets;
    const today = ctx.getLocalDateStr ? ctx.getLocalDateStr() : localDateStr();

    const days = clamp(Number(options.days) || 7, 1, 7);
    const source = options.source || 'recommended';
    const scaleToTarget = options.scaleToTarget !== false;

    const aggregated = Object.create(null);
    const sourceTemplatesUsed = [];
    const addFoodQty = function (foodId, customFood, grams) {
      const fid = foodId || ('custom:' + ((customFood && customFood.name) || '自定义'));
      const gAmt = Math.max(1, Math.round(Number(grams) || 0));
      const fd = FOOD_MAP[foodId] || customFood || (ctx.findFoodById && ctx.findFoodById(foodId));
      if (!fd || gAmt <= 0) return;
      if (!aggregated[fid]) {
        aggregated[fid] = {
          id: fid,
          name: fd.name || fid,
          category: fd.category || 'snack',
          aisle: resolveGroceryAisle(fd.category),
          grams: 0,
          daysCount: 0,
          lastFood: fd
        };
      }
      aggregated[fid].grams += gAmt;
      aggregated[fid].daysCount += 1;
    };

    if (source === 'recent') {
      const cutoff = shiftDateStr(today, -(days - 1));
      const nLogs = appState.nutritionLogs || {};
      Object.keys(nLogs).forEach(function (dStr) {
        if (dStr < cutoff || dStr > today) return;
        (nLogs[dStr] || []).forEach(function (e) {
          addFoodQty(e.foodId, e.customFood, e.grams);
        });
      });
    } else {
      let tpls = [];
      if (source === 'active' && appState.activeDietPlanId) {
        const found = MEAL_TEMPLATES.find(function (t) { return t.id === appState.activeDietPlanId; });
        if (found) tpls = [found];
      }
      if (!tpls.length && typeof getDietPlanRecommendations === 'function') {
        const rec = getDietPlanRecommendations(today);
        if (rec && Array.isArray(rec.ranked) && rec.ranked.length) {
          tpls = rec.ranked.slice(0, 3).map(function (r) { return r.tpl; });
        }
      }
      if (!tpls.length && MEAL_TEMPLATES.length) {
        tpls = MEAL_TEMPLATES.slice(0, 3);
      }

      const targets = typeof getEffectiveTargets === 'function' ? getEffectiveTargets(today) : { targetCalories: 2000 };
      const prefs = (appState.dietPrefs || {});
      const needSnack = prefs.snackMode !== 'none';

      for (let d = 0; d < days; d++) {
        const tpl = tpls[d % tpls.length];
        if (!tpl) continue;
        if (sourceTemplatesUsed.indexOf(tpl.name) === -1) sourceTemplatesUsed.push(tpl.name);
        if (typeof adaptMealTemplate === 'function') {
          const adapted = adaptMealTemplate(tpl, targets, needSnack, scaleToTarget);
          (adapted.items || []).forEach(function (it) {
            addFoodQty(it.foodId, null, it.grams);
          });
        } else {
          (tpl.items || []).forEach(function (it) {
            addFoodQty(it.foodId, null, it.grams);
          });
        }
      }
    }

    const checks = appState.groceryChecks || {};
    const aislesMap = Object.create(null);
    Object.keys(GROCERY_AISLES).forEach(function (ak) {
      aislesMap[ak] = { key: ak, label: GROCERY_AISLES[ak].label, order: GROCERY_AISLES[ak].order, items: [] };
    });

    const allItems = Object.keys(aggregated).map(function (k) {
      const it = aggregated[k];
      return {
        id: it.id,
        name: it.name,
        aisle: it.aisle,
        grams: it.grams,
        displayWeight: it.grams >= 1000 ? (round1(it.grams / 1000) + ' kg (' + it.grams + 'g)') : (it.grams + ' g'),
        hint: getShoppingHint(it.lastFood, it.grams),
        checked: Boolean(checks[it.id])
      };
    }).sort(function (a, b) { return b.grams - a.grams; });

    allItems.forEach(function (item) {
      const bucket = aislesMap[item.aisle] || aislesMap.fat_other;
      bucket.items.push(item);
    });

    const aisles = Object.keys(aislesMap).map(function (ak) { return aislesMap[ak]; })
      .filter(function (a) { return a.items.length > 0; })
      .sort(function (a, b) { return a.order - b.order; });

    const doneCount = allItems.filter(function (i) { return i.checked; }).length;
    return {
      source: source,
      days: days,
      scaleToTarget: scaleToTarget,
      sourceTemplates: sourceTemplatesUsed,
      aisles: aisles,
      totalItems: allItems.length,
      doneCount: doneCount
    };
  }

  function formatGroceryPlainText(groceryData, customItems) {
    const lines = ['【FitCraft ' + (groceryData.days || 7) + '天智能采购清单】'];
    (groceryData.aisles || []).forEach(function (a) {
      lines.push('\n' + a.label);
      a.items.forEach(function (it) {
        lines.push((it.checked ? '[x] ' : '[ ] ') + it.name + ' —— ' + it.displayWeight + (it.hint ? ('（' + it.hint + '）') : ''));
      });
    });
    const cust = Array.isArray(customItems) ? customItems : [];
    if (cust.length) {
      lines.push('\n🛍️ 个人加购项');
      cust.forEach(function (c) {
        lines.push((c.checked ? '[x] ' : '[ ] ') + c.name + (c.qty ? (' —— ' + c.qty) : ''));
      });
    }
    return lines.join('\n');
  }

  function renderGroceryListModalBody(groceryData, appState, uiGrocery) {
    const g = groceryData || { aisles: [], totalItems: 0, doneCount: 0, sourceTemplates: [] };
    const ug = uiGrocery || { source: 'recommended', days: 7, scaleToTarget: true };
    const customItems = (appState && appState.groceryCustomItems) || [];
    const customDone = customItems.filter(function (c) { return c.checked; }).length;
    const totalAll = g.totalItems + customItems.length;
    const doneAll = g.doneCount + customDone;
    const pct = totalAll > 0 ? Math.round((doneAll / totalAll) * 100) : 0;

    return (
      '<div id="grocery-modal-root" class="space-y-3">' +
        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<div class="pill-row">' +
              '<button type="button" class="pill' + (ug.source === 'recommended' ? ' active' : '') + '" data-grocery-source="recommended">轮换推荐食谱</button>' +
              '<button type="button" class="pill' + (ug.source === 'active' ? ' active' : '') + '" data-grocery-source="active">当前常用食谱</button>' +
              '<button type="button" class="pill' + (ug.source === 'recent' ? ' active' : '') + '" data-grocery-source="recent">按近7天真实吃法</button>' +
            '</div>' +
            '<div class="pill-row">' +
              '<button type="button" class="pill' + (Number(ug.days) === 3 ? ' active' : '') + '" data-grocery-days="3">3天</button>' +
              '<button type="button" class="pill' + (Number(ug.days) === 5 ? ' active' : '') + '" data-grocery-days="5">5天</button>' +
              '<button type="button" class="pill' + (Number(ug.days) === 7 ? ' active' : '') + '" data-grocery-days="7">7天</button>' +
            '</div>' +
          '</div>' +
          '<div class="flex flex-wrap items-center justify-between gap-2 mt-2">' +
            '<label class="flex items-center gap-1 fs-12" style="cursor:pointer;"><input type="checkbox" id="grocery-scale-toggle"' + (ug.scaleToTarget !== false ? ' checked' : '') + '/> 按个人每日热量配额自动等比缩放采购量</label>' +
            '<div class="fs-12 fw-600 text-primary tabular">已购 ' + doneAll + ' / ' + totalAll + ' 项 (' + pct + '%)</div>' +
          '</div>' +
          '<div class="progress-track mt-1"><div class="progress-fill" style="width:' + pct + '%;background:var(--primary);"></div></div>' +
          (g.sourceTemplates && g.sourceTemplates.length ? '<div class="fs-12 text-muted mt-1">来源食谱：' + esc(g.sourceTemplates.map(function (n) { return n.split('（')[0]; }).join('、')) + '</div>' : '') +
        '</div>' +

        (g.aisles.length === 0
          ? '<div class="fs-13 text-muted" style="padding:18px;text-align:center;background:var(--secondary);border-radius:10px;">该模式下暂无食材清单（可先记录几天饮食，或切换为「轮换推荐食谱」自动生成一周菜单清单）。</div>'
          : '<div class="space-y-3">' +
              g.aisles.map(function (a) {
                return (
                  '<div class="grocery-aisle">' +
                    '<div class="fw-600 fs-13 mb-2">' + esc(a.label) + ' <span class="fs-12 text-muted">(' + a.items.length + '种)</span></div>' +
                    '<div class="space-y-1">' +
                      a.items.map(function (it) {
                        return (
                          '<button type="button" class="grocery-row' + (it.checked ? ' checked' : '') + '" data-toggle-grocery-item="' + esc(it.id) + '">' +
                            '<span class="fs-14">' + (it.checked ? '✅' : '⬜') + '</span>' +
                            '<span class="grocery-name">' + esc(it.name) + (it.hint ? (' <span class="fs-12 text-muted">(' + esc(it.hint) + ')</span>') : '') + '</span>' +
                            '<span class="tabular fw-600 fs-12">' + esc(it.displayWeight) + '</span>' +
                          '</button>'
                        );
                      }).join('') +
                    '</div>' +
                  '</div>'
                );
              }).join('') +
            '</div>') +

        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="fw-600 fs-13 mb-2">🛍️ 手动加购 / 居家常备 (' + customItems.length + '项)</div>' +
          (customItems.length
            ? '<div class="space-y-1 mb-2">' +
                customItems.map(function (c) {
                  return (
                    '<div class="flex items-center gap-2">' +
                      '<button type="button" class="grocery-row' + (c.checked ? ' checked' : '') + '" style="flex:1;" data-toggle-grocery-custom="' + esc(c.id) + '">' +
                        '<span class="fs-14">' + (c.checked ? '✅' : '⬜') + '</span>' +
                        '<span class="grocery-name">' + esc(c.name) + '</span>' +
                        '<span class="fs-12 text-muted tabular">' + esc(c.qty || '') + '</span>' +
                      '</button>' +
                      '<button type="button" class="btn btn-xs btn-danger" data-del-grocery-custom="' + esc(c.id) + '">删</button>' +
                    '</div>'
                  );
                }).join('') +
              '</div>'
            : '') +
          '<div class="flex flex-wrap gap-2">' +
            '<input id="grocery-custom-name" type="text" class="input input-sm" style="flex:2;min-width:130px;" placeholder="加购项（如 零卡辣椒酱 / 保鲜袋）"/>' +
            '<input id="grocery-custom-qty" type="text" class="input input-sm" style="flex:1;min-width:90px;" placeholder="数量（如 2瓶）"/>' +
            '<button type="button" class="btn btn-sm btn-primary" id="btn-add-grocery-custom">+ 加一项</button>' +
          '</div>' +
        '</div>' +

        '<div class="modal-sticky-footer flex flex-wrap justify-between items-center gap-2">' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-reset-grocery-checks">全部重置未买</button>' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-copy-grocery-list">📋 复制清单发微信备忘</button>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // Feature 5: Consistency Heatmap (91d/364d) + Shareable Report Card
  // ==================================================================
  function buildConsistencyHeatmapData(ctx, rangeDays) {
    const appState = ctx.appState || {};
    const getDayNutritionSummary = ctx.getDayNutritionSummary;
    const getEffectiveTargets = ctx.getEffectiveTargets;
    const today = ctx.getLocalDateStr ? ctx.getLocalDateStr() : localDateStr();
    const totalDays = rangeDays === 364 ? 364 : 91;

    const workoutDates = Object.create(null);
    (appState.workouts || []).forEach(function (w) {
      if (w && w.date) workoutDates[w.date] = true;
    });

    const nLogs = appState.nutritionLogs || {};
    const cells = [];
    let workoutDays = 0;
    let nutrHitDays = 0;
    let bothHitDays = 0;
    let activeDays = 0;

    // Align start to Monday so grid columns form tidy Mon-Sun weeks
    const rawStart = shiftDateStr(today, -(totalDays - 1));
    const startParts = rawStart.split('-').map(Number);
    const startDt = new Date(startParts[0], startParts[1] - 1, startParts[2]);
    const dowMon0 = (startDt.getDay() + 6) % 7;
    const alignedStart = shiftDateStr(rawStart, -dowMon0);
    const fullDays = daysBetweenDates(alignedStart, today) + 1;

    for (let i = 0; i < fullDays; i++) {
      const d = shiftDateStr(alignedStart, i);
      const inRange = d >= rawStart && d <= today;
      const hasW = Boolean(workoutDates[d]);
      let hasN = false;
      if (nLogs[d] && nLogs[d].length && typeof getDayNutritionSummary === 'function') {
        const sum = getDayNutritionSummary(d);
        const tgt = typeof getEffectiveTargets === 'function' ? getEffectiveTargets(d) : { targetCalories: 2000 };
        const calLimit = Math.max(1200, (tgt.targetCalories || 2000) * 1.15);
        if (sum && sum.kcal >= 400 && sum.kcal <= calLimit) hasN = true;
      }
      let level = 0;
      if (hasW && hasN) level = 3;
      else if (hasW) level = 2;
      else if (hasN) level = 1;

      if (inRange) {
        if (hasW) workoutDays++;
        if (hasN) nutrHitDays++;
        if (hasW && hasN) bothHitDays++;
        if (level > 0) activeDays++;
      }

      const dtParts = d.split('-').map(Number);
      const dtObj = new Date(dtParts[0], dtParts[1] - 1, dtParts[2]);
      const col = Math.floor(i / 7);
      const row = i % 7;
      cells.push({
        date: d,
        inRange: inRange,
        level: level,
        hasW: hasW,
        hasN: hasN,
        col: col,
        row: row,
        monthLabel: (dtParts[2] <= 7 && row === 0) ? (dtParts[1] + '月') : '',
        dow: (dtObj.getDay() + 6) % 7
      });
    }

    // Compute streaks strictly within totalDays ending today (allow today unlogged if yesterday active)
    let curStreak = 0;
    const inRangeCells = cells.filter(function (c) { return c.inRange; });
    for (let i = inRangeCells.length - 1; i >= 0; i--) {
      if (inRangeCells[i].level > 0) {
        curStreak++;
      } else if (i === inRangeCells.length - 1) {
        continue;
      } else {
        break;
      }
    }
    let longestStreak = 0;
    let run = 0;
    inRangeCells.forEach(function (c) {
      if (c.level > 0) {
        run++;
        if (run > longestStreak) longestStreak = run;
      } else {
        run = 0;
      }
    });

    const cols = cells.length ? (cells[cells.length - 1].col + 1) : 13;
    return {
      rangeDays: totalDays,
      cols: cols,
      cells: cells,
      activeDays: activeDays,
      bothHitDays: bothHitDays,
      workoutDays: workoutDays,
      nutrHitDays: nutrHitDays,
      currentStreak: curStreak,
      longestStreak: longestStreak
    };
  }

  function renderHeatmapCardHtml(heatmapData, rangeDays) {
    const hd = heatmapData || { cols: 13, cells: [], activeDays: 0, bothHitDays: 0, workoutDays: 0, nutrHitDays: 0, currentStreak: 0, longestStreak: 0 };
    const rDays = rangeDays === 364 ? 364 : 91;
    const cellSize = rDays === 364 ? 11 : 18;
    const gap = rDays === 364 ? 3 : 4;
    const padL = 24;
    const padT = 18;
    const width = Math.max(320, padL + hd.cols * (cellSize + gap) + 12);
    const height = padT + 7 * (cellSize + gap) + 10;
    const levelColors = {
      0: 'var(--secondary)',
      1: '#99f6e4',
      2: '#14b8a6',
      3: '#0f766e'
    };
    const dowLabels = ['一', '', '三', '', '五', '', '日'];

    let svgParts = [
      '<svg width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="打卡一致性热力图">'
    ];
    for (let r = 0; r < 7; r++) {
      if (dowLabels[r]) {
        svgParts.push('<text x="2" y="' + (padT + r * (cellSize + gap) + cellSize - 3) + '" font-size="10" fill="var(--muted-foreground)">' + dowLabels[r] + '</text>');
      }
    }
    hd.cells.forEach(function (c) {
      const x = padL + c.col * (cellSize + gap);
      const y = padT + c.row * (cellSize + gap);
      if (c.monthLabel) {
        svgParts.push('<text x="' + x + '" y="11" font-size="10" fill="var(--muted-foreground)">' + esc(c.monthLabel) + '</text>');
      }
      const op = c.inRange ? '1' : '0.35';
      const title = c.date + ' · ' + (c.level === 3 ? '训练+饮食双达标' : (c.level === 2 ? '完成训练' : (c.level === 1 ? '饮食达标' : '未记录')));
      svgParts.push('<rect x="' + x + '" y="' + y + '" width="' + cellSize + '" height="' + cellSize + '" rx="3" fill="' + levelColors[c.level] + '" opacity="' + op + '"><title>' + esc(title) + '</title></rect>');
    });
    svgParts.push('</svg>');

    return (
      '<div class="card" id="consistency-heatmap-card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">🟩 训练 &amp; 饮食双达标热力图</h3>' +
            '<p class="card-sub">一眼回溯近 ' + rDays + ' 天的训练自律度与饮食热量达标率（含最长连击统计）</p>' +
          '</div>' +
          '<div class="pill-row">' +
            '<button type="button" class="pill' + (rDays === 91 ? ' active' : '') + '" data-heatmap-days="91">近 91 天 (1季度)</button>' +
            '<button type="button" class="pill' + (rDays === 364 ? ' active' : '') + '" data-heatmap-days="364">近 364 天 (全年)</button>' +
          '</div>' +
        '</div>' +
        '<div class="grid grid-4 kpi-grid-2 mb-3" style="gap:8px;">' +
          '<div style="padding:8px 10px;border-radius:8px;background:var(--secondary);"><div class="fs-12 text-muted">有效打卡天数</div><div class="fs-18 fw-700 tabular">' + hd.activeDays + ' 天</div></div>' +
          '<div style="padding:8px 10px;border-radius:8px;background:var(--secondary);"><div class="fs-12 text-muted">训练+饮食双达标</div><div class="fs-18 fw-700 tabular text-primary">' + hd.bothHitDays + ' 天</div></div>' +
          '<div style="padding:8px 10px;border-radius:8px;background:var(--secondary);"><div class="fs-12 text-muted">当前连续自律</div><div class="fs-18 fw-700 tabular">' + hd.currentStreak + ' 天</div></div>' +
          '<div style="padding:8px 10px;border-radius:8px;background:var(--secondary);"><div class="fs-12 text-muted">历史最长连击</div><div class="fs-18 fw-700 tabular">' + hd.longestStreak + ' 天</div></div>' +
        '</div>' +
        '<div class="heatmap-scroll">' + svgParts.join('') + '</div>' +
        '<div class="flex flex-wrap items-center justify-between gap-2 fs-12 text-muted mt-2">' +
          '<span>训练 ' + hd.workoutDays + ' 天 · 饮食达标 ' + hd.nutrHitDays + ' 天</span>' +
          '<div class="flex items-center gap-2">' +
            '<span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:var(--secondary);border:1px solid var(--card-border);"></i> 空</span>' +
            '<span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#99f6e4;"></i> 饮食</span>' +
            '<span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#14b8a6;"></i> 训练</span>' +
            '<span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#0f766e;"></i> 双达标</span>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function buildShareReportCardSvg(review, adaptive, heatmapData, profile, goalLabel) {
    const rev = review || { days: 7, current: {}, weightStart: 70, weightEnd: 70, weightChange: 0, highlights: [] };
    const c = rev.current || {};
    const adap = adaptive || { observedTdee: 2200, staticTdee: 2200, suggestedOffset: 0 };
    const hd = heatmapData || { activeDays: 0, bothHitDays: 0, currentStreak: 0, longestStreak: 0, cells: [] };
    const prof = profile || {};
    const gLbl = goalLabel || '增肌减脂重组';

    const wChangeStr = (rev.weightChange > 0 ? '+' : '') + rev.weightChange + ' kg';
    const prTxt = (c.prNames && c.prNames.length) ? ('PR 突破: ' + c.prNames.slice(0, 2).join(' / ')) : '稳扎稳打推进渐进超负荷';
    const hlTxt = (rev.highlights && rev.highlights[0]) ? rev.highlights[0] : '坚持训练与饮食平衡，自律即复利';

    // Mini 13x7 heatmap inside card
    const miniCells = (hd.cells || []).slice(-91);
    const cols = Math.max(1, Math.ceil(miniCells.length / 7));
    const cellW = 14;
    const cellGap = 4;
    const hmLeft = 56;
    const hmTop = 685;
    const colorMap = { 0: '#1e293b', 1: '#5eead4', 2: '#14b8a6', 3: '#10b981' };

    const hmRects = miniCells.map(function (cell, idx) {
      const col = Math.floor(idx / 7);
      const row = idx % 7;
      return '<rect x="' + (hmLeft + col * (cellW + cellGap)) + '" y="' + (hmTop + row * (cellW + cellGap)) + '" width="' + cellW + '" height="' + cellW + '" rx="3" fill="' + (colorMap[cell.level] || '#1e293b') + '"/>';
    }).join('');

    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 720 960">' +
        '<defs>' +
          '<linearGradient id="fcBgGrad" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#042f2e"/>' +
            '<stop offset="55%" stop-color="#0f172a"/>' +
            '<stop offset="100%" stop-color="#064e3b"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect width="720" height="960" rx="28" fill="url(#fcBgGrad)"/>' +
        '<rect x="28" y="28" width="664" height="904" rx="22" fill="none" stroke="#14b8a6" stroke-opacity="0.35" stroke-width="2"/>' +

        '<text x="56" y="88" font-family="system-ui, sans-serif" font-size="20" font-weight="700" fill="#5eead4">FITCRAFT · 个人训练饮食战报</text>' +
        '<text x="56" y="136" font-family="system-ui, sans-serif" font-size="38" font-weight="800" fill="#ffffff">' + rev.days + ' 天周期复盘报告</text>' +
        '<text x="56" y="172" font-family="system-ui, sans-serif" font-size="18" fill="#94a3b8">' + esc((c.startDate || '') + ' ~ ' + (c.endDate || '')) + '  |  目标：' + esc(gLbl) + '</text>' +

        // 4 KPI Boxes
        '<rect x="56" y="208" width="292" height="132" rx="16" fill="#0f172a" fill-opacity="0.72" stroke="#334155"/>' +
        '<text x="76" y="242" font-family="system-ui, sans-serif" font-size="16" fill="#94a3b8">力量训练总容量</text>' +
        '<text x="76" y="288" font-family="system-ui, sans-serif" font-size="34" font-weight="800" fill="#ffffff">' + (c.totalVolKg || 0) + ' kg</text>' +
        '<text x="76" y="320" font-family="system-ui, sans-serif" font-size="15" fill="#5eead4">' + (c.strengthSessions || 0) + ' 次 · ' + (c.totalSets || 0) + ' 组有效组</text>' +

        '<rect x="372" y="208" width="292" height="132" rx="16" fill="#0f172a" fill-opacity="0.72" stroke="#334155"/>' +
        '<text x="392" y="242" font-family="system-ui, sans-serif" font-size="16" fill="#94a3b8">有氧与球类运动</text>' +
        '<text x="392" y="288" font-family="system-ui, sans-serif" font-size="34" font-weight="800" fill="#ffffff">' + (c.cardioMin || 0) + ' 分钟</text>' +
        '<text x="392" y="320" font-family="system-ui, sans-serif" font-size="15" fill="#5eead4">' + (c.cardioSessions || 0) + ' 次 · 消耗 ' + (c.cardioKcal || 0) + ' kcal</text>' +

        '<rect x="56" y="362" width="292" height="132" rx="16" fill="#0f172a" fill-opacity="0.72" stroke="#334155"/>' +
        '<text x="76" y="396" font-family="system-ui, sans-serif" font-size="16" fill="#94a3b8">体重与体成分轨迹</text>' +
        '<text x="76" y="442" font-family="system-ui, sans-serif" font-size="34" font-weight="800" fill="#ffffff">' + esc(wChangeStr) + '</text>' +
        '<text x="76" y="474" font-family="system-ui, sans-serif" font-size="15" fill="#5eead4">' + rev.weightStart + 'kg → ' + rev.weightEnd + 'kg</text>' +

        '<rect x="372" y="362" width="292" height="132" rx="16" fill="#0f172a" fill-opacity="0.72" stroke="#334155"/>' +
        '<text x="392" y="396" font-family="system-ui, sans-serif" font-size="16" fill="#94a3b8">蛋白达标与动态 TDEE</text>' +
        '<text x="392" y="442" font-family="system-ui, sans-serif" font-size="34" font-weight="800" fill="#ffffff">' + (c.proteinHitPct || 0) + '%</text>' +
        '<text x="392" y="474" font-family="system-ui, sans-serif" font-size="15" fill="#5eead4">真实 TDEE 约 ' + adap.observedTdee + ' kcal</text>' +

        // Highlights Box
        '<rect x="56" y="520" width="608" height="118" rx="16" fill="#0f172a" fill-opacity="0.72" stroke="#14b8a6" stroke-opacity="0.4"/>' +
        '<text x="78" y="556" font-family="system-ui, sans-serif" font-size="17" font-weight="700" fill="#5eead4">🏆 周期亮点与里程碑</text>' +
        '<text x="78" y="590" font-family="system-ui, sans-serif" font-size="16" fill="#f8fafc">' + esc(hlTxt.slice(0, 42)) + '</text>' +
        '<text x="78" y="618" font-family="system-ui, sans-serif" font-size="15" fill="#cbd5e1">' + esc(prTxt.slice(0, 45)) + '</text>' +

        // Heatmap Footer Section
        '<text x="56" y="668" font-family="system-ui, sans-serif" font-size="17" font-weight="700" fill="#5eead4">🟩 自律热力足迹（当前连击 ' + hd.currentStreak + ' 天 · 历史最长 ' + hd.longestStreak + ' 天 · 双达标 ' + hd.bothHitDays + ' 天）</text>' +
        hmRects +
        '<text x="' + (hmLeft + cols * (cellW + cellGap) + 22) + '" y="730" font-family="system-ui, sans-serif" font-size="16" fill="#cbd5e1">睡眠均长：' + (c.avgSleepHours || '--') + ' h</text>' +
        '<text x="' + (hmLeft + cols * (cellW + cellGap) + 22) + '" y="762" font-family="system-ui, sans-serif" font-size="16" fill="#cbd5e1">日均摄入：' + (c.avgInKcal || 0) + ' kcal</text>' +
        '<text x="' + (hmLeft + cols * (cellW + cellGap) + 22) + '" y="794" font-family="system-ui, sans-serif" font-size="16" fill="#cbd5e1">当前体重：' + (prof.weight || rev.weightEnd) + ' kg</text>' +

        '<text x="56" y="896" font-family="system-ui, sans-serif" font-size="14" fill="#64748b">Generated locally by FitCraft · 坚持记录即是力量</text>' +
      '</svg>'
    );
  }

  function renderShareCardModalBody(svgStr, reviewDays) {
    return (
      '<div class="space-y-3">' +
        '<div class="fs-12 text-muted">以下战报卡片由本机实时渲染生成（含近 ' + (reviewDays || 7) + ' 天训练/有氧/蛋白/体重与近 91 天自律热力足迹），可直接保存 PNG 发朋友圈或健身群。</div>' +
        '<div id="share-card-svg-preview" style="display:flex;justify-content:center;background:#020617;padding:12px;border-radius:12px;overflow:auto;">' +
          svgStr +
        '</div>' +
        '<div class="modal-sticky-footer flex flex-wrap justify-between items-center gap-2">' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-copy-share-text">📋 复制文字战报</button>' +
          '<div class="modal-sticky-footer-actions">' +
            '<button type="button" class="btn btn-sm btn-secondary" id="btn-download-share-svg">⬇ 下载矢量 SVG</button>' +
            '<button type="button" class="btn btn-sm btn-primary" id="btn-download-share-png">🖼 导出高清 PNG 战报图</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // Feature 6: Apple Health / Huawei Health / Garmin CSV Importer
  // ==================================================================
  function parseCsvRows(rawText) {
    const clean = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!clean) return [];
    const lines = clean.split('\n').filter(function (l) { return l.trim().length > 0; });
    return lines.map(function (line) {
      const cols = [];
      let cur = '';
      let inQuote = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuote && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuote = !inQuote;
          }
        } else if (ch === ',' && !inQuote) {
          cols.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cols.push(cur.trim());
      return cols;
    });
  }

  function normalizeCsvDate(raw) {
    const s = String(raw || '').trim();
    const m = s.match(/(\d{4})[-/年.](\d{1,2})[-/月.](\d{1,2})/);
    if (!m) return '';
    return m[1] + '-' + String(Number(m[2])).padStart(2, '0') + '-' + String(Number(m[3])).padStart(2, '0');
  }

  function normalizeDurationHours(raw, colHeader) {
    const s = String(raw || '').trim();
    if (!s) return 0;
    const hm = s.match(/(\d+)\s*(?:h|小时|时)\s*(\d+)\s*(?:m|分|min)?/i);
    if (hm) return round1(Number(hm[1]) + Number(hm[2]) / 60);
    const colon = s.match(/^(\d{1,2}):(\d{2})$/);
    if (colon) return round1(Number(colon[1]) + Number(colon[2]) / 60);
    const num = Number(s.replace(/[^\d.]/g, ''));
    if (!isFinite(num) || num <= 0) return 0;
    const isMinHeader = /分|min|minute/i.test(String(colHeader || '')) || /分|min/i.test(s);
    if (isMinHeader || num > 24) return round1(num / 60);
    return round1(num);
  }

  function parseHealthCsvText(csvText) {
    const rows = parseCsvRows(csvText);
    if (rows.length < 2) {
      return { ok: false, error: 'CSV 至少需要 1 行表头和 1 行数据', records: [] };
    }
    const headers = rows[0].map(function (h) { return h.toLowerCase(); });
    const findCol = function (re) {
      for (let i = 0; i < headers.length; i++) {
        if (re.test(headers[i])) return i;
      }
      return -1;
    };

    const colDate = findCol(/date|日期|time|时间|day/);
    const colSteps = findCol(/step|步数/);
    const colSleep = findCol(/sleep|睡眠|时长|duration/);
    const colBed = findCol(/bed|入睡|上床/);
    const colWake = findCol(/wake|起床|醒来/);
    const colHr = findCol(/hr|heart|心率|静息/);
    const colWeight = findCol(/weight|体重/);
    const colBf = findCol(/fat|体脂/);

    if (colDate === -1) {
      return { ok: false, error: '未检测到「日期 / date」列，请检查表头是否包含 date 或 日期', records: [] };
    }

    const records = [];
    for (let r = 1; r < rows.length; r++) {
      const line = rows[r];
      const date = normalizeCsvDate(line[colDate]);
      if (!date) continue;

      const rec = { date: date };
      if (colSteps !== -1 && line[colSteps] !== undefined) {
        const steps = Math.round(Number(String(line[colSteps]).replace(/,/g, '')) || 0);
        if (steps > 0 && steps < 150000) rec.steps = steps;
      }
      if (colSleep !== -1 && line[colSleep] !== undefined) {
        const sh = normalizeDurationHours(line[colSleep], headers[colSleep]);
        if (sh > 0 && sh <= 18) rec.sleepHours = sh;
      }
      if (colBed !== -1 && /^\d{1,2}:\d{2}/.test(line[colBed] || '')) {
        rec.bedtime = line[colBed].slice(0, 5);
      }
      if (colWake !== -1 && /^\d{1,2}:\d{2}/.test(line[colWake] || '')) {
        rec.wakeTime = line[colWake].slice(0, 5);
      }
      if (colHr !== -1 && line[colHr] !== undefined) {
        const hr = Math.round(Number(line[colHr]) || 0);
        if (hr >= 30 && hr <= 150) rec.restingHr = hr;
      }
      if (colWeight !== -1 && line[colWeight] !== undefined) {
        const wt = round1(Number(line[colWeight]) || 0);
        if (wt >= 25 && wt <= 250) rec.weight = wt;
      }
      if (colBf !== -1 && line[colBf] !== undefined) {
        const bf = round1(Number(String(line[colBf]).replace(/%/g, '')) || 0);
        if (bf >= 3 && bf <= 60) rec.bodyFat = bf;
      }

      if (rec.steps || rec.sleepHours || rec.restingHr || rec.weight || rec.bodyFat) {
        records.push(rec);
      }
    }

    if (!records.length) {
      return { ok: false, error: '未解析到有效的步数/睡眠/体重数据行，请确认数值格式（如日期 2026-12-18）', records: [] };
    }
    records.sort(function (a, b) { return a.date.localeCompare(b.date); });
    return { ok: true, records: records, count: records.length };
  }

  function applyImportedHealthRecords(appState, parsed, getLocalDateStr) {
    if (!parsed || !parsed.records || !parsed.records.length) return { habits: 0, sleeps: 0, bodies: 0 };
    if (!appState.habits) appState.habits = {};
    if (!Array.isArray(appState.sleepLogs)) appState.sleepLogs = [];
    if (!Array.isArray(appState.bodyLogs)) appState.bodyLogs = [];

    let habitCount = 0;
    let sleepCount = 0;
    let bodyCount = 0;
    let latestWeightRec = null;

    parsed.records.forEach(function (rec) {
      if (rec.steps || rec.sleepHours || rec.restingHr) {
        const prevH = appState.habits[rec.date] || { waterMl: 0, steps: 0, sleepHours: 7.5 };
        if (rec.steps) prevH.steps = rec.steps;
        if (rec.sleepHours) prevH.sleepHours = rec.sleepHours;
        if (rec.restingHr) prevH.restingHr = rec.restingHr;
        appState.habits[rec.date] = prevH;
        habitCount++;
      }

      if (rec.sleepHours) {
        const idx = appState.sleepLogs.findIndex(function (s) { return s.date === rec.date; });
        const existing = idx !== -1 ? appState.sleepLogs[idx] : {};
        const item = Object.assign({
          id: existing.id || ('slp_imp_' + rec.date + '_' + sleepCount),
          date: rec.date,
          bedtime: rec.bedtime || existing.bedtime || '23:15',
          wakeTime: rec.wakeTime || existing.wakeTime || '07:00',
          durationHours: rec.sleepHours,
          quality: existing.quality || (rec.sleepHours >= 7 ? 4 : 3),
          awakenings: existing.awakenings || 0,
          napMin: existing.napMin || 0,
          energy: existing.energy || (rec.sleepHours >= 7 ? 4 : 3),
          factors: existing.factors || [],
          note: (existing.note ? existing.note + ' · ' : '') + '手表健康导入' + (rec.restingHr ? ('(静息HR ' + rec.restingHr + ')') : '')
        });
        if (idx !== -1) appState.sleepLogs[idx] = item;
        else appState.sleepLogs.push(item);
        sleepCount++;
      }

      if (rec.weight || rec.bodyFat) {
        const idxB = appState.bodyLogs.findIndex(function (b) { return b.date === rec.date; });
        const exB = idxB !== -1 ? appState.bodyLogs[idxB] : {};
        const bRec = Object.assign({
          id: exB.id || ('body_imp_' + rec.date + '_' + bodyCount),
          date: rec.date,
          weight: rec.weight || exB.weight || appState.profile.weight,
          bodyFat: rec.bodyFat || exB.bodyFat || '',
          waist: exB.waist || '',
          hip: exB.hip || '',
          chest: exB.chest || '',
          arm: exB.arm || '',
          thigh: exB.thigh || '',
          note: exB.note || '手表健康导入'
        });
        if (idxB !== -1) appState.bodyLogs[idxB] = bRec;
        else appState.bodyLogs.push(bRec);
        bodyCount++;
        if (rec.weight && (!latestWeightRec || rec.date >= latestWeightRec.date)) {
          latestWeightRec = rec;
        }
      }
    });

    if (latestWeightRec && appState.profile) {
      let newestLogDate = latestWeightRec.date;
      (appState.bodyLogs || []).forEach(function (b) {
        if (b && b.date && b.date > newestLogDate) newestLogDate = b.date;
      });
      if (latestWeightRec.date >= newestLogDate) {
        appState.profile.weight = latestWeightRec.weight;
        if (latestWeightRec.bodyFat) appState.profile.bodyFat = latestWeightRec.bodyFat;
      }
    }

    return { habits: habitCount, sleeps: sleepCount, bodies: bodyCount };
  }

  function getSampleHealthCsvTemplate() {
    return [
      'date,steps,sleep_hours,resting_hr,weight,body_fat',
      shiftDateStr(localDateStr(), -2) + ',9420,7.5,58,72.1,18.4',
      shiftDateStr(localDateStr(), -1) + ',11280,460min,57,71.9,18.3',
      localDateStr() + ',8350,7h 45m,56,71.7,18.2'
    ].join('\n');
  }

  function renderHealthImportModalBody(importState) {
    const hs = importState || {};
    const parsed = hs.parsed;
    return (
      '<div class="space-y-3">' +
        '<div class="fs-12 text-muted" style="line-height:1.6;">支持从 Apple 健康 / 华为运动健康 / 佳明导出的 CSV（自动识别 <strong>日期、步数 steps、睡眠时长 sleep_hours/min/h:m、静息心率 resting_hr、体重 weight、体脂 body_fat</strong>）。全过程仅在本地解析，不上传任何第三方服务器。</div>' +
        '<div class="flex flex-wrap gap-2">' +
          '<label class="btn btn-sm btn-primary" style="cursor:pointer;">📂 选择本地 CSV 文件<input id="input-health-csv-file" type="file" accept=".csv,text/csv,text/plain" style="display:none;"/></label>' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-download-health-template">⬇ 下载示例 CSV 模板</button>' +
        '</div>' +
        '<div class="form-group">' +
          '<label class="form-label" for="health-csv-paste">或直接粘贴 CSV 内容</label>' +
          '<textarea id="health-csv-paste" class="input tabular" rows="5" placeholder="date,steps,sleep_hours,resting_hr,weight\n2026-12-17,9800,7.5,58,72.1">' + esc(hs.rawText || '') + '</textarea>' +
        '</div>' +
        '<div class="flex justify-end">' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-parse-health-csv">🔍 解析并预览数据</button>' +
        '</div>' +
        (hs.error ? '<div class="fs-12 text-error" style="padding:8px 10px;border-radius:8px;background:rgba(239,68,68,0.09);border:1px solid rgba(239,68,68,0.35);">' + esc(hs.error) + '</div>' : '') +
        (parsed && parsed.ok && parsed.records.length
          ? '<div class="card" style="background:var(--secondary);padding:10px;">' +
              '<div class="fw-600 fs-13 mb-2">✅ 已识别 ' + parsed.records.length + ' 条健康记录（预览前 6 条）</div>' +
              '<div class="table-wrap"><table><thead><tr><th>日期</th><th>步数</th><th>睡眠(h)</th><th>静息心率</th><th>体重(kg)</th><th>体脂%</th></tr></thead><tbody>' +
                parsed.records.slice(0, 6).map(function (r) {
                  return '<tr>' +
                    '<td class="tabular">' + esc(r.date) + '</td>' +
                    '<td class="tabular">' + (r.steps || '--') + '</td>' +
                    '<td class="tabular">' + (r.sleepHours || '--') + '</td>' +
                    '<td class="tabular">' + (r.restingHr || '--') + '</td>' +
                    '<td class="tabular">' + (r.weight || '--') + '</td>' +
                    '<td class="tabular">' + (r.bodyFat || '--') + '</td>' +
                  '</tr>';
                }).join('') +
              '</tbody></table></div>' +
            '</div>' +
            '<div class="modal-sticky-footer flex flex-wrap items-center justify-between gap-2">' +
              '<span class="fs-12 text-muted">共 ' + parsed.records.length + ' 条记录将安全合并到本机档案</span>' +
              '<button type="button" class="btn btn-sm btn-primary" id="btn-confirm-health-import">✓ 确认合并写入工作台</button>' +
            '</div>'
          : '') +
      '</div>'
    );
  }

  // ==================================================================
  // Feature 7: Mesocycle & Auto-Deload Scheduler
  // ==================================================================
  function computeMesocycleStatus(ctx) {
    const appState = (ctx && ctx.appState) || {};
    const cfg = appState.mesocycle || { enabled: false, totalWeeks: 6, deloadEvery: 4, startDate: localDateStr(), autoDeloadOnFatigue: true, manualDeloadWeek: false };
    const today = (ctx && ctx.getLocalDateStr) ? ctx.getLocalDateStr() : localDateStr();
    const totalWeeks = clamp(Number(cfg.totalWeeks) || 6, 4, 8);
    const deloadEvery = clamp(Number(cfg.deloadEvery) || 4, 3, 6);
    const startStr = cfg.startDate || today;
    const elapsedDays = Math.max(0, daysBetweenDates(startStr, today));
    const currentWeek = (Math.floor(elapsedDays / 7) % totalWeeks) + 1;

    let readiness = 85;
    if (ctx && g.FitCraftInsights && g.FitCraftInsights.computeMuscleRecoveryAndReadiness) {
      readiness = g.FitCraftInsights.computeMuscleRecoveryAndReadiness(ctx).readiness;
    }

    const weeks = [];
    for (let w = 1; w <= totalWeeks; w++) {
      const isSchedDeload = (w === totalWeeks) || (w % deloadEvery === 0);
      let phase = 'accumulation';
      let label = '线性累进周';
      let mult = 1.0;
      let rpe = '8–8.5';
      if (isSchedDeload) {
        phase = 'deload';
        label = '主动减载周';
        mult = 0.80;
        rpe = '6–6.5';
      } else if (w === 1) {
        phase = 'adaptation';
        label = '技术适应周';
        mult = 0.96;
        rpe = '7.5';
      } else if (w === totalWeeks - 1) {
        phase = 'peak';
        label = '冲击峰值周';
        mult = 1.025;
        rpe = '8.5–9';
      }
      weeks.push({ week: w, phase: phase, label: label, mult: mult, rpe: rpe, isSchedDeload: isSchedDeload, isCurrent: w === currentWeek });
    }

    const curWeekObj = weeks[currentWeek - 1] || weeks[0];
    const fatigueTriggered = Boolean(cfg.enabled && cfg.autoDeloadOnFatigue && readiness < 55);
    const manualTriggered = Boolean(cfg.enabled && cfg.manualDeloadWeek);
    const isDeload = Boolean(cfg.enabled && (curWeekObj.isSchedDeload || fatigueTriggered || manualTriggered));

    let reason = curWeekObj.label + '（RPE ' + curWeekObj.rpe + '）';
    if (manualTriggered) reason = '已手动开启减载周（重量 -20% / 组数 60%）';
    else if (fatigueTriggered) reason = '准备度 ' + readiness + ' 分 < 55 分，自动触发疲劳保护减载';
    else if (curWeekObj.isSchedDeload) reason = '周期第 ' + currentWeek + ' 周为计划减载周（重量 -20% / 组数 60%）';

    return {
      enabled: Boolean(cfg.enabled),
      name: cfg.name || (totalWeeks + '周渐进周期'),
      totalWeeks: totalWeeks,
      deloadEvery: deloadEvery,
      startDate: startStr,
      currentWeek: currentWeek,
      phase: isDeload ? 'deload' : curWeekObj.phase,
      phaseLabel: isDeload ? '主动减载周' : curWeekObj.label,
      isDeload: isDeload,
      fatigueTriggered: fatigueTriggered,
      manualTriggered: manualTriggered,
      weightMult: isDeload ? 0.80 : curWeekObj.mult,
      setFactor: isDeload ? 0.60 : 1.0,
      rpeTarget: isDeload ? '6–6.5' : curWeekObj.rpe,
      readiness: readiness,
      reason: reason,
      weeks: weeks
    };
  }

  function renderMesocycleCardHtml(mesoStatus, mesoCfg) {
    const ms = mesoStatus || {};
    const cfg = mesoCfg || {};
    return (
      '<div class="card" id="mesocycle-card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">📅 多周大周期与自动减载周（Mesocycle &amp; Deload）</h3>' +
            '<p class="card-sub">自动安排适应周 / 累进周 / 峰值周 / 减载周；遇减载周或准备度 &lt; 55 分时自动降低打卡配重 -20% 并精简 40% 组数</p>' +
          '</div>' +
          '<span class="badge ' + (ms.enabled ? (ms.isDeload ? 'badge-warning' : 'badge-primary') : '') + '">' +
            (ms.enabled ? ('进行中 · 第 ' + ms.currentWeek + '/' + ms.totalWeeks + ' 周 · ' + esc(ms.phaseLabel)) : '未开启（默认标准模式）') +
          '</span>' +
        '</div>' +
        '<div class="grid grid-4 kpi-grid-2" style="gap:10px;align-items:end;">' +
          '<div class="form-group">' +
            '<label class="form-label" for="meso-weeks">周期长度</label>' +
            '<select id="meso-weeks" class="select">' +
              [4, 5, 6, 8].map(function (w) {
                return '<option value="' + w + '"' + (Number(cfg.totalWeeks) === w ? ' selected' : '') + '>' + w + ' 周大周期</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label" for="meso-start-date">周期开始日期</label>' +
            '<input id="meso-start-date" type="date" class="input tabular" value="' + esc(cfg.startDate || localDateStr()) + '"/>' +
          '</div>' +
          '<div class="form-group" style="justify-content:flex-end;">' +
            '<label class="flex items-center gap-1 fs-12" style="cursor:pointer;padding:7px 9px;border:1px solid var(--card-border);border-radius:8px;">' +
              '<input id="meso-enabled" type="checkbox"' + (cfg.enabled ? ' checked' : '') + '/> <span>启用周期调度</span>' +
            '</label>' +
          '</div>' +
          '<div class="form-group" style="justify-content:flex-end;">' +
            '<label class="flex items-center gap-1 fs-12" style="cursor:pointer;padding:7px 9px;border:1px solid var(--card-border);border-radius:8px;">' +
              '<input id="meso-auto-fatigue" type="checkbox"' + (cfg.autoDeloadOnFatigue !== false ? ' checked' : '') + '/> <span>疲劳自动减载</span>' +
            '</label>' +
          '</div>' +
        '</div>' +

        '<div class="meso-week-grid mt-3">' +
          (ms.weeks || []).map(function (wk) {
            return (
              '<div class="meso-week-card' + (wk.isCurrent ? ' active' : '') + (wk.isSchedDeload ? ' is-deload' : '') + '">' +
                '<div class="fs-12 fw-700">W' + wk.week + '</div>' +
                '<div class="fs-12">' + esc(wk.label) + '</div>' +
                '<div class="fs-12 text-muted tabular">RPE ' + esc(wk.rpe) + '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>' +

        '<div class="flex flex-wrap items-center justify-between gap-2 mt-3">' +
          '<div class="fs-12 text-muted">' + (ms.enabled ? ('当前指令：' + esc(ms.reason)) : '勾选「启用周期调度」并保存后即可在训练打卡自动接管配重') + '</div>' +
          '<div class="flex flex-wrap gap-2">' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-toggle-manual-deload">' + (cfg.manualDeloadWeek ? '结束本周手动减载' : '🛌 本周手动一键减载') + '</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-reset-mesocycle">重置回第 1 周</button>' +
            '<button type="button" class="btn btn-sm btn-primary" id="btn-save-mesocycle">保存周期设置</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // Feature 8: Female Cycle Adaptive Training & Nutrition Mode
  // ==================================================================
  function computeCyclePhase(cycleCfg, dateStr) {
    const cfg = cycleCfg || {};
    const targetDate = dateStr || localDateStr();
    const len = clamp(Number(cfg.cycleLength) || 28, 21, 45);
    const pLen = clamp(Number(cfg.periodLength) || 5, 2, 10);
    const lastStart = cfg.lastPeriodStart || shiftDateStr(targetDate, -7);

    const diff = daysBetweenDates(lastStart, targetDate);
    const rawMod = ((diff % len) + len) % len;
    const cycleDay = rawMod + 1;
    const daysUntilNext = len - rawMod;
    const nextPeriodDate = shiftDateStr(targetDate, daysUntilNext);

    const ovuStart = Math.max(pLen + 4, Math.round(len * 0.45));
    const ovuEnd = ovuStart + 3;
    const lateLutStart = Math.max(ovuEnd + 3, len - 6);

    let phase = 'follicular';
    let label = '卵泡期（力量黄金窗口）';
    let shortLabel = '卵泡期';
    let weightMult = 1.00;
    let kcalDelta = 0;
    let carbHint = '正常高效率利用碳水';
    let workoutAdvice = '代谢与神经兴奋度处于高点，适合正常冲刺大重量与高容量训练。';

    if (cycleDay <= pLen) {
      phase = 'menstrual';
      label = '行经期（经期恢复保护）';
      shortLabel = '经期';
      weightMult = 0.90;
      kcalDelta = 100;
      carbHint = '适量补充含铁食物（瘦牛肉/菠菜+维C）与温热汤饮';
      workoutAdvice = '建议下调负重约 -10%，避开高腹压最大重量硬拉/深蹲，可用轻中强度上肢或散步拉伸替代。';
    } else if (cycleDay < ovuStart) {
      phase = 'follicular';
      label = '卵泡期（体能爬坡期）';
      shortLabel = '卵泡期';
      weightMult = 1.00;
      kcalDelta = 0;
      carbHint = '胰岛素敏感度佳，适合稳步推进减脂或标准增肌配额';
      workoutAdvice = '体能充沛恢复快，是冲击个人最佳 PR 与提升组数的最佳时段。';
    } else if (cycleDay <= ovuEnd) {
      phase = 'ovulatory';
      label = '排卵期（注意膝踝韧带保护）';
      shortLabel = '排卵期';
      weightMult = 1.00;
      kcalDelta = 0;
      carbHint = '保持充足蛋白与电解质补水';
      workoutAdvice = '力量峰值仍在，但雌激素高峰易使韧带松弛，下蹲跳/球类急停务必充分热身防膝内扣。';
    } else if (cycleDay < lateLutStart) {
      phase = 'luteal_early';
      label = '黄体前期（温和维持期）';
      shortLabel = '黄体前期';
      weightMult = 0.97;
      kcalDelta = 100;
      carbHint = '静息代谢略升高，适当留出 +100 kcal 优质碳水缓释饥饿';
      workoutAdvice = '耐力与体感可能略微下降，配重微调 -3%，以稳态有氧与标准容量为主。';
    } else {
      phase = 'luteal_late';
      label = '黄体后期 / PMS 缓冲期';
      shortLabel = '黄体后期';
      weightMult = 0.92;
      kcalDelta = 150;
      carbHint = '主动留出 +150 kcal 缓冲额度（优先黑巧/香蕉/燕麦控食欲），水肿属正常潴留不必焦虑';
      workoutAdvice = '疲劳感易提前出现，建议降低 -8% 负重或减少 1 组力竭，多做普拉提/气排球/散步减压。';
    }

    return {
      enabled: Boolean(cfg.enabled),
      cycleDay: cycleDay,
      cycleLength: len,
      periodLength: pLen,
      phase: phase,
      label: label,
      shortLabel: shortLabel,
      weightMult: weightMult,
      kcalDelta: kcalDelta,
      carbHint: carbHint,
      workoutAdvice: workoutAdvice,
      nextPeriodDate: nextPeriodDate,
      daysUntilNext: daysUntilNext
    };
  }

  function renderCycleModeCardHtml(cyclePhase, cycleCfg) {
    const cp = cyclePhase || {};
    const cfg = cycleCfg || {};
    const phases = [
      { id: 'menstrual', label: '行经期 (-10%/-100+kcal)' },
      { id: 'follicular', label: '卵泡期 (满血冲PR)' },
      { id: 'ovulatory', label: '排卵期 (护膝防拉伤)' },
      { id: 'luteal_late', label: '黄体期 (+100~150 kcal)' }
    ];
    return (
      '<div class="card" id="cycle-mode-card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">🌸 女性生理周期训练与热量自适应（可选）</h3>' +
            '<p class="card-sub">根据生理周期阶段自动调节每日热量缓冲（+100~150 kcal 抗食欲波动）并温和保护经期/黄体期训练配重</p>' +
          '</div>' +
          '<span class="badge ' + (cp.enabled ? 'badge-primary' : '') + '">' +
            (cp.enabled ? ('周期第 ' + cp.cycleDay + '/' + cp.cycleLength + ' 天 · ' + esc(cp.shortLabel)) : '未启用（可选功能）') +
          '</span>' +
        '</div>' +
        '<div class="grid grid-4 kpi-grid-2" style="gap:10px;align-items:end;">' +
          '<div class="form-group">' +
            '<label class="form-label" for="cycle-last-start">最近一次经期首日</label>' +
            '<input id="cycle-last-start" type="date" class="input tabular" value="' + esc(cfg.lastPeriodStart || localDateStr()) + '"/>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label" for="cycle-length">平均周期天数</label>' +
            '<input id="cycle-length" type="number" min="21" max="45" class="input tabular" value="' + (Number(cfg.cycleLength) || 28) + '"/>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label" for="cycle-period-len">行经天数</label>' +
            '<input id="cycle-period-len" type="number" min="2" max="10" class="input tabular" value="' + (Number(cfg.periodLength) || 5) + '"/>' +
          '</div>' +
          '<div class="form-group">' +
            '<button type="button" class="btn btn-sm btn-secondary" style="width:100%;" id="btn-cycle-period-today">标记今天来姨妈</button>' +
          '</div>' +
        '</div>' +

        '<div class="flex flex-wrap gap-3 mt-2 fs-12">' +
          '<label class="flex items-center gap-1" style="cursor:pointer;"><input id="cycle-enabled" type="checkbox"' + (cfg.enabled ? ' checked' : '') + '/> 启用生理周期自适应</label>' +
          '<label class="flex items-center gap-1" style="cursor:pointer;"><input id="cycle-auto-kcal" type="checkbox"' + (cfg.autoAdjustCalories !== false ? ' checked' : '') + '/> 经期/黄体期自动+100~150 kcal缓冲</label>' +
          '<label class="flex items-center gap-1" style="cursor:pointer;"><input id="cycle-auto-weight" type="checkbox"' + (cfg.autoAdjustWeights !== false ? ' checked' : '') + '/> 自动微调训练推荐负重</label>' +
        '</div>' +

        '<div class="cycle-phase-strip mt-3">' +
          phases.map(function (ph) {
            const isCur = cp.phase === ph.id || (cp.phase === 'luteal_early' && ph.id === 'luteal_late');
            return '<div class="cycle-phase-pill' + (isCur && cp.enabled ? ' active' : '') + '">' + esc(ph.label) + '</div>';
          }).join('') +
        '</div>' +

        (cp.enabled
          ? '<div class="mt-3 p-2 fs-12" style="padding:10px 12px;border-radius:8px;background:var(--accent);line-height:1.6;">' +
              '<div><strong>' + esc(cp.label) + '</strong> · 预计下次经期：' + esc(cp.nextPeriodDate) + '（约 ' + cp.daysUntilNext + ' 天后）</div>' +
              '<div>🏋️ 训练建议：' + esc(cp.workoutAdvice) + '</div>' +
              '<div>🥗 饮食提示：' + esc(cp.carbHint) + (cp.kcalDelta > 0 ? ('（已自动追加 +' + cp.kcalDelta + ' kcal 热量缓冲）') : '') + '</div>' +
            '</div>'
          : '') +

        '<div class="flex justify-end mt-3">' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-save-cycle-mode">保存周期模式设置</button>' +
        '</div>' +
      '</div>'
    );
  }

  g.FitCraftPro = {
    ensureProState: ensureProState,
    SET_TYPES: SET_TYPES,
    normalizeSetType: normalizeSetType,
    nextSetType: nextSetType,
    isEffectiveSet: isEffectiveSet,
    is1RMSet: is1RMSet,
    getLastExercisePerformance: getLastExercisePerformance,
    evaluateDoubleProgression: evaluateDoubleProgression,
    BARCODE_FOOD_PRESETS: BARCODE_FOOD_PRESETS,
    parseNutritionLabelText: parseNutritionLabelText,
    lookupBarcodeProduct: lookupBarcodeProduct,
    renderLabelScannerModalBody: renderLabelScannerModalBody,
    buildWeeklyGroceryList: buildWeeklyGroceryList,
    formatGroceryPlainText: formatGroceryPlainText,
    renderGroceryListModalBody: renderGroceryListModalBody,
    buildConsistencyHeatmapData: buildConsistencyHeatmapData,
    renderHeatmapCardHtml: renderHeatmapCardHtml,
    buildShareReportCardSvg: buildShareReportCardSvg,
    renderShareCardModalBody: renderShareCardModalBody,
    parseHealthCsvText: parseHealthCsvText,
    applyImportedHealthRecords: applyImportedHealthRecords,
    getSampleHealthCsvTemplate: getSampleHealthCsvTemplate,
    renderHealthImportModalBody: renderHealthImportModalBody,
    computeMesocycleStatus: computeMesocycleStatus,
    renderMesocycleCardHtml: renderMesocycleCardHtml,
    computeCyclePhase: computeCyclePhase,
    renderCycleModeCardHtml: renderCycleModeCardHtml
  };
})(window);
