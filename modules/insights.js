(function (g) {
  'use strict';

  const PHOTO_STORAGE_KEY = 'fitcraft_progress_photos_v1';

  const HABIT_SLOTS = {
    morning: '早晨',
    pre_workout: '练前',
    post_workout: '练后',
    bedtime: '睡前',
    anytime: '全天随时'
  };

  const DEFAULT_HABIT_CONFIG = [
    { id: 'hab_creatine', name: '一水肌酸 5g（日常储备）', slot: 'post_workout', category: 'supplement', source: 'preset' },
    { id: 'hab_whey', name: '优质蛋白 / 乳清蛋白达标', slot: 'post_workout', category: 'supplement', source: 'preset' },
    { id: 'hab_vitd_fish', name: '维生素 D3 + 深海鱼油', slot: 'morning', category: 'supplement', source: 'preset' },
    { id: 'hab_magnesium', name: '甘氨酸镁 200-400mg（助眠）', slot: 'bedtime', category: 'supplement', source: 'preset' },
    { id: 'hab_foam_stretch', name: '泡沫轴松解 / 拉伸 10 分钟', slot: 'anytime', category: 'recovery', source: 'preset' }
  ];

  const DEFAULT_FAVORITE_MEALS = [
    {
      id: 'fav_breakfast_protein',
      name: '健身高蛋白快手早餐',
      items: [
        { foodId: 'boiled_egg', grams: 110 },
        { foodId: 'whole_wheat_bread', grams: 76 },
        { foodId: 'skim_milk', grams: 250 }
      ]
    },
    {
      id: 'fav_post_workout',
      name: '练后碳蛋快充组合',
      items: [
        { foodId: 'whey_protein', grams: 30 },
        { foodId: 'banana', grams: 120 }
      ]
    }
  ];

  const INJURY_PARTS = {
    shoulder: {
      label: '肩部 / 肩袖',
      muscles: ['shoulders', 'chest'],
      patterns: ['push'],
      keywords: ['卧推', '推举', '推肩', '侧平举', '飞鸟', '夹胸', '臂屈伸', '下拉', '引体', '气排球', '排球', '羽毛球', '网球', '游泳'],
      cue: '练前做足肩胛后缩与弹力带外旋激活；控制离心下放幅度，感到肩前弹响或刺痛立即减重或替换动作。'
    },
    wrist: {
      label: '手腕',
      muscles: ['arms', 'chest', 'shoulders'],
      patterns: [],
      keywords: ['弯举', '卧推', '臂屈伸', '下压', '俯卧撑', '推肩', '气排球', '排球', '羽毛球', '网球', '乒乓'],
      cue: '建议佩戴护腕保持腕关节中立位，勿过度向后折腕，可用曲杆/对握哑铃替代直杆。'
    },
    elbow: {
      label: '肘部',
      muscles: ['arms'],
      patterns: [],
      keywords: ['臂屈伸', '碎颅', '弯举', '下压', '引体', '双杠', '羽毛球', '网球'],
      cue: '先做 2 组超轻重量高次数让肘关节充分充血；推拉顶点微屈肘切勿锁死，避免过大重量做碎颅者。'
    },
    lower_back: {
      label: '下背 / 腰椎',
      muscles: ['back', 'legs', 'core'],
      patterns: ['hinge', 'squat'],
      keywords: ['硬拉', '深蹲', '划船', '山羊挺身', '罗马尼亚'],
      cue: '全程做好 360° 腹式核心绷紧勿反弓塌腰，可优先选用有胸垫/靠墙支撑或固定器械动作减轻腰椎剪力。'
    },
    knee: {
      label: '膝盖',
      muscles: ['legs'],
      patterns: ['squat', 'lunge'],
      keywords: ['深蹲', '分腿蹲', '腿举', '腿屈伸', '跑', '跳', '气排球', '排球', '篮球', '羽毛球', '足球', '登山'],
      cue: '下蹲保持膝盖与脚尖同向、勿内扣；弹跳球类或跑跳建议控制单场时间并充分松解股四头肌与髂胫束。'
    },
    ankle: {
      label: '脚踝',
      muscles: ['legs'],
      patterns: ['squat', 'lunge'],
      keywords: ['深蹲', '分腿蹲', '提踵', '跑', '跳', '气排球', '排球', '篮球', '羽毛球', '足球', '登山'],
      cue: '练前做 2 分钟踝关节背屈松解；参与球类/跑跳运动建议佩戴护踝并避免在过硬地面突然急停。'
    },
    neck: {
      label: '颈椎',
      muscles: ['shoulders', 'back'],
      patterns: [],
      keywords: ['推举', '推肩', '卷腹', '仰卧', '颈前', '引体', '划船'],
      cue: '发力时保持微收下巴、颈椎中立延长，切勿仰头顶杠或用斜方肌上束/脖子猛借力。'
    },
    hip: {
      label: '髋关节',
      muscles: ['legs'],
      patterns: ['hinge', 'squat', 'lunge'],
      keywords: ['深蹲', '硬拉', '分腿', '臀推', '哈克', '高脚杯'],
      cue: '下肢训练前务必完成 90/90 髋关节灵活性激活，调整合适站距与脚尖外展角以防髋前撞击。'
    }
  };

  function ensureExtendedState(st) {
    if (!st || typeof st !== 'object') return;
    if (!Array.isArray(st.habitConfig)) {
      st.habitConfig = DEFAULT_HABIT_CONFIG.map(function (h) { return Object.assign({}, h); });
    }
    if (!st.habitChecks || typeof st.habitChecks !== 'object') st.habitChecks = {};
    if (!Array.isArray(st.injuryLogs)) st.injuryLogs = [];
    if (!Array.isArray(st.favoriteMeals)) {
      st.favoriteMeals = DEFAULT_FAVORITE_MEALS.map(function (m) {
        return { id: m.id, name: m.name, items: m.items.map(function (x) { return Object.assign({}, x); }) };
      });
    }
    if (!Number(st.cardioWeeklyGoalMin) || Number(st.cardioWeeklyGoalMin) < 15) st.cardioWeeklyGoalMin = 150;
    if (!Array.isArray(st.postureWarmupIds)) st.postureWarmupIds = [];
    if (!Array.isArray(st.postureWarmupCustom)) st.postureWarmupCustom = [];
    if (st.profile && (st.profile.adaptiveKcalOffset === undefined || !isFinite(Number(st.profile.adaptiveKcalOffset)))) {
      st.profile.adaptiveKcalOffset = 0;
    }
    if (g.FitCraftPro && g.FitCraftPro.ensureProState) {
      g.FitCraftPro.ensureProState(st);
    }
  }

  function safeRound1(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function safeClamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function safeEscape(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function calcPeriodStatsSlice(ctx, startDate, endDate) {
    const { appState, EXERCISE_MAP, CalcEngine, getDayNutritionSummary } = ctx;
    const workouts = (appState.workouts || []).filter(function (w) {
      return w.date >= startDate && w.date <= endDate;
    });
    let strengthSessions = 0;
    let totalSets = 0;
    let totalVolKg = 0;
    let cardioSessions = 0;
    let cardioMin = 0;
    let cardioKcal = 0;
    let totalBurned = 0;
    const cardioSportMins = Object.create(null);
    const max1RmByEx = Object.create(null);

    workouts.forEach(function (w) {
      totalBurned += Number(w.caloriesBurned) || 0;
      let wSets = 0;
      (w.exercises || []).forEach(function (item) {
        let best1 = 0;
        (item.sets || []).forEach(function (s) {
          if (!s.done || s.setType === 'warmup') return;
          wSets += 1;
          const wt = Number(s.weight) || 0;
          const rp = Number(s.reps) || 0;
          totalVolKg += wt * rp;
          if (s.setType !== 'drop') {
            const est = CalcEngine.estimate1RM(wt, rp).avg;
            if (est > best1) best1 = est;
          }
        });
        if (best1 > 0) {
          max1RmByEx[item.exerciseId] = Math.max(max1RmByEx[item.exerciseId] || 0, best1);
        }
      });
      if (wSets > 0) strengthSessions += 1;
      totalSets += wSets;

      const cList = w.cardio || [];
      if (cList.length > 0 || w.type === 'cardio') cardioSessions += 1;
      cList.forEach(function (c) {
        const m = Number(c.minutes) || 0;
        const k = Number(c.kcal) || 0;
        cardioMin += m;
        cardioKcal += k;
        const nm = c.name || '有氧运动';
        cardioSportMins[nm] = (cardioSportMins[nm] || 0) + m;
      });
    });

    // Check nutrition logged days across [startDate..endDate]
    const nLogs = appState.nutritionLogs || {};
    let nutrDays = 0;
    let totalInKcal = 0;
    let totalInP = 0;
    let proteinHitDays = 0;
    const targetP = (ctx.getEffectiveTargets(endDate) || {}).proteinG || 120;
    Object.keys(nLogs).forEach(function (d) {
      if (d < startDate || d > endDate) return;
      const sum = getDayNutritionSummary(d);
      if (sum && sum.kcal > 0) {
        nutrDays += 1;
        totalInKcal += sum.kcal;
        totalInP += sum.p;
        if (sum.p >= targetP * 0.85) proteinHitDays += 1;
      }
    });

    // Sleep logs in slice
    const sleeps = (appState.sleepLogs || []).filter(function (s) {
      return s.date >= startDate && s.date <= endDate;
    });
    const sleepDays = sleeps.length;
    const avgSleepHours = sleepDays > 0
      ? safeRound1(sleeps.reduce(function (acc, s) { return acc + (Number(s.durationHours) || 0); }, 0) / sleepDays)
      : 0;
    const targetSleep = Number((appState.sleepPrefs || {}).targetHours) || 7.5;
    const sleepDebt = safeRound1(sleeps.reduce(function (acc, s) {
      return acc + Math.max(0, targetSleep - (Number(s.durationHours) || 0));
    }, 0));

    // Habit adherence
    const habitsCfg = appState.habitConfig || [];
    const habitChecks = appState.habitChecks || {};
    let habitSlotsPossible = 0;
    let habitSlotsDone = 0;
    if (habitsCfg.length > 0) {
      Object.keys(habitChecks).forEach(function (d) {
        if (d < startDate || d > endDate) return;
        const checkedArr = habitChecks[d] || [];
        habitSlotsPossible += habitsCfg.length;
        habitsCfg.forEach(function (h) {
          if (checkedArr.indexOf(h.id) !== -1) habitSlotsDone += 1;
        });
      });
    }

    const topSports = Object.keys(cardioSportMins).map(function (name) {
      return { name: name, minutes: cardioSportMins[name] };
    }).sort(function (a, b) { return b.minutes - a.minutes; });

    // Historical PR hits in window compared to workouts strictly before startDate
    const priorBest = Object.create(null);
    (appState.workouts || []).forEach(function (w) {
      if (w.date >= startDate) return;
      (w.exercises || []).forEach(function (item) {
        (item.sets || []).forEach(function (s) {
          if (!s.done || s.setType === 'warmup' || s.setType === 'drop') return;
          const est = CalcEngine.estimate1RM(s.weight, s.reps).avg;
          if (est > (priorBest[item.exerciseId] || 0)) priorBest[item.exerciseId] = est;
        });
      });
    });
    const prNames = [];
    Object.keys(max1RmByEx).forEach(function (exId) {
      if (priorBest[exId] > 0 && max1RmByEx[exId] > priorBest[exId]) {
        const ex = EXERCISE_MAP[exId];
        prNames.push((ex ? ex.name : exId) + ' (' + max1RmByEx[exId] + 'kg)');
      }
    });

    return {
      startDate: startDate,
      endDate: endDate,
      workoutCount: workouts.length,
      strengthSessions: strengthSessions,
      totalSets: totalSets,
      totalVolKg: Math.round(totalVolKg),
      cardioSessions: cardioSessions,
      cardioMin: cardioMin,
      cardioKcal: cardioKcal,
      totalBurned: totalBurned,
      topSports: topSports,
      prNames: prNames,
      nutrDays: nutrDays,
      avgInKcal: nutrDays > 0 ? Math.round(totalInKcal / nutrDays) : 0,
      avgInP: nutrDays > 0 ? safeRound1(totalInP / nutrDays) : 0,
      proteinHitPct: nutrDays > 0 ? Math.round((proteinHitDays / nutrDays) * 100) : 0,
      sleepDays: sleepDays,
      avgSleepHours: avgSleepHours,
      sleepDebt: sleepDebt,
      habitPct: habitSlotsPossible > 0 ? Math.round((habitSlotsDone / habitSlotsPossible) * 100) : 0,
      habitSlotsDone: habitSlotsDone,
      habitSlotsPossible: habitSlotsPossible
    };
  }

  function computeAdaptiveTDEE(ctx) {
    const { appState, CalcEngine, getDayNutritionSummary, getLocalDateStr, addDaysStr } = ctx;
    const prof = appState.profile || {};
    const staticT = CalcEngine.calculateTargets(Object.assign({}, prof, { adaptiveKcalOffset: 0 }), true);
    const staticTdee = staticT.tdee;
    const goalKey = prof.goal || 'recomp';
    const goalDelta = (GOAL_PRESETS_LOCAL[goalKey] && GOAL_PRESETS_LOCAL[goalKey].delta) || -150;

    const today = getLocalDateStr();
    const cutoff = addDaysStr(today, -27);
    const nLogs = appState.nutritionLogs || {};
    const validIntakeDays = [];
    Object.keys(nLogs).sort().forEach(function (d) {
      if (d < cutoff || d > today) return;
      const sum = getDayNutritionSummary(d);
      if (sum && sum.kcal >= 500) validIntakeDays.push({ date: d, kcal: sum.kcal });
    });

    const weights = (appState.bodyLogs || []).filter(function (b) {
      return b.date >= cutoff && b.date <= today && Number(b.weight) > 20;
    }).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });

    const avgIntake = validIntakeDays.length > 0
      ? Math.round(validIntakeDays.reduce(function (s, x) { return s + x.kcal; }, 0) / validIntakeDays.length)
      : 0;

    if (validIntakeDays.length < 4 || weights.length < 2) {
      return {
        enoughData: false,
        staticTdee: staticTdee,
        observedTdee: staticTdee,
        avgIntake: avgIntake,
        intakeDays: validIntakeDays.length,
        weightPoints: weights.length,
        spanDays: 0,
        weightDeltaKg: 0,
        weeklySlopeKg: 0,
        suggestedOffset: 0,
        currentOffset: Number(prof.adaptiveKcalOffset) || 0,
        statusLabel: '数据积累中',
        recommendation: '连续记录至少 4 天有效饮食（≥500 kcal）及跨度 5 天以上体重后，自动反推你的真实日代谢消耗并给出校准建议。'
      };
    }

    const firstDate = weights[0].date;
    const lastDate = weights[weights.length - 1].date;
    const spanMs = new Date(lastDate + 'T00:00:00').getTime() - new Date(firstDate + 'T00:00:00').getTime();
    const spanDays = Math.max(1, Math.round(spanMs / 86400000));
    if (spanDays < 5) {
      return {
        enoughData: false,
        staticTdee: staticTdee,
        observedTdee: staticTdee,
        avgIntake: avgIntake,
        intakeDays: validIntakeDays.length,
        weightPoints: weights.length,
        spanDays: spanDays,
        weightDeltaKg: 0,
        weeklySlopeKg: 0,
        suggestedOffset: 0,
        currentOffset: Number(prof.adaptiveKcalOffset) || 0,
        statusLabel: '跨度不足 5 天',
        recommendation: '当前已有 ' + validIntakeDays.length + ' 天饮食与 ' + weights.length + ' 次体重记录（跨度 ' + spanDays + ' 天），再持续打卡 2–3 天即可启动动态 TDEE 反推。'
      };
    }

    // Use EWMA exponential trend weight (alpha=0.2) to suppress daily water/sodium noise
    let ewmaSeries = [];
    if (CalcEngine && typeof CalcEngine.ewmaTrend === 'function') {
      ewmaSeries = CalcEngine.ewmaTrend(weights, 0.2);
    } else {
      let ew = Number(weights[0].weight);
      ewmaSeries = weights.map(function (b, idx) {
        const w = Number(b.weight);
        ew = idx === 0 ? w : (0.2 * w + 0.8 * ew);
        return { date: b.date, avg: safeRound1(ew) };
      });
    }
    const ewmaStart = ewmaSeries[0].avg;
    const ewmaEnd = ewmaSeries[ewmaSeries.length - 1].avg;
    const weightDeltaKg = safeRound1(ewmaEnd - ewmaStart);
    const weeklySlopeKg = safeRound1((weightDeltaKg / spanDays) * 7);

    // Confidence scoring & damping so short windows do not swing wildly
    let confidenceScore = 48;
    let confidenceLabel = '初步估算（满14天更准）';
    let confidenceWeight = 0.5;
    if (spanDays >= 14 && validIntakeDays.length >= 10 && weights.length >= 6) {
      confidenceScore = 92;
      confidenceLabel = '高置信度';
      confidenceWeight = 1.0;
    } else if (spanDays >= 10 && weights.length >= 4) {
      confidenceScore = 72;
      confidenceLabel = '中置信度';
      confidenceWeight = 0.75;
    }

    const dailyEnergyBalance = (weightDeltaKg * 7700) / spanDays;
    const rawObserved = Math.round(avgIntake - dailyEnergyBalance);
    const observedTdee = safeClamp(rawObserved, staticTdee - 500, staticTdee + 500);
    const tdeeDiff = observedTdee - staticTdee;

    // Goal pace comparison -> confidence-damped offset rounded to 25 kcal step, clamp [-350, +350]
    const rawTarget = observedTdee + goalDelta;
    const staticGoalTarget = staticTdee + goalDelta;
    const rawOffset = (rawTarget - staticGoalTarget) * confidenceWeight;
    const steppedOffset = safeClamp(Math.round(rawOffset / 25) * 25, -350, 350);

    let statusLabel = '估算精准 · ' + confidenceLabel;
    let recommendation = '基于 EWMA 趋势（' + ewmaStart + ' → ' + ewmaEnd + ' kg），你的实际代谢消耗（约 ' + observedTdee + ' kcal）与公式预估（' + staticTdee + ' kcal）高度接近，保持当前饮食配额即可稳定推进。';
    if (Math.abs(steppedOffset) >= 75) {
      statusLabel = (steppedOffset < 0 ? '实际代谢偏低 / 降重偏慢' : '实际消耗偏高 / 代谢活跃') + ' · ' + confidenceLabel;
      recommendation = steppedOffset < 0
        ? '近 ' + spanDays + ' 天均摄入 ' + avgIntake + ' kcal，EWMA 趋势变化 ' + (weightDeltaKg > 0 ? '+' : '') + weightDeltaKg + ' kg（约 ' + weeklySlopeKg + ' kg/周），反推实际 TDEE 约 ' + observedTdee + ' kcal。已按 ' + confidenceScore + '% 置信度阻尼平滑，建议下调每日目标 ' + steppedOffset + ' kcal。'
        : '近 ' + spanDays + ' 天日常活动与球类消耗较高，反推实际 TDEE 约 ' + observedTdee + ' kcal（高于公式 ' + tdeeDiff + ' kcal）。已按 ' + confidenceScore + '% 置信度阻尼平滑，建议上调 +' + steppedOffset + ' kcal 以保肌肉并防过度疲劳。';
    }

    return {
      enoughData: true,
      staticTdee: staticTdee,
      observedTdee: observedTdee,
      avgIntake: avgIntake,
      intakeDays: validIntakeDays.length,
      weightPoints: weights.length,
      spanDays: spanDays,
      ewmaStart: ewmaStart,
      ewmaEnd: ewmaEnd,
      confidenceScore: confidenceScore,
      confidenceLabel: confidenceLabel,
      weightDeltaKg: weightDeltaKg,
      weeklySlopeKg: weeklySlopeKg,
      suggestedOffset: steppedOffset,
      currentOffset: Number(prof.adaptiveKcalOffset) || 0,
      statusLabel: statusLabel,
      recommendation: recommendation
    };
  }

  const GOAL_PRESETS_LOCAL = {
    mild_cut: { delta: -300 },
    std_cut: { delta: -500 },
    recomp: { delta: -150 },
    lean_bulk: { delta: 250 },
    fast_bulk: { delta: 400 }
  };

  function computePeriodReview(ctx, days) {
    const { getLocalDateStr, addDaysStr, appState } = ctx;
    const span = days === 30 ? 30 : 7;
    const today = getLocalDateStr();
    const curStart = addDaysStr(today, -(span - 1));
    const prevEnd = addDaysStr(curStart, -1);
    const prevStart = addDaysStr(prevEnd, -(span - 1));

    const current = calcPeriodStatsSlice(ctx, curStart, today);
    const previous = calcPeriodStatsSlice(ctx, prevStart, prevEnd);
    const volDelta = current.totalVolKg - previous.totalVolKg;
    const volPct = previous.totalVolKg > 0 ? Math.round((volDelta / previous.totalVolKg) * 100) : null;

    // Weight start & end within period (fallback to nearest available bodyLog)
    const logs = (appState.bodyLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
    const inPeriodWeights = logs.filter(function (b) { return b.date >= curStart && b.date <= today; });
    const weightStart = inPeriodWeights[0] ? Number(inPeriodWeights[0].weight) : (logs[0] ? Number(logs[0].weight) : Number(appState.profile.weight));
    const weightEnd = inPeriodWeights.length ? Number(inPeriodWeights[inPeriodWeights.length - 1].weight) : (logs.length ? Number(logs[logs.length - 1].weight) : Number(appState.profile.weight));
    const weightChange = safeRound1(weightEnd - weightStart);

    const highlights = [];
    if (current.prNames.length > 0) highlights.push('刷新 ' + current.prNames.length + ' 项力量 1RM 纪录：' + current.prNames.slice(0, 3).join('、'));
    if (current.cardioMin >= (appState.cardioWeeklyGoalMin || 150) * (span / 7)) highlights.push('有氧/球类累计 ' + current.cardioMin + ' 分钟，达到周期有氧目标');
    if (current.nutrDays >= Math.round(span * 0.7) && current.proteinHitPct >= 75) highlights.push('蛋白质达标率 ' + current.proteinHitPct + '%，有效保护肌肉量');
    if (current.sleepDays > 0 && current.sleepDebt <= 1.5 * (span / 7)) highlights.push('睡眠时长稳定（均长 ' + current.avgSleepHours + 'h），恢复节奏良好');
    if (highlights.length === 0) highlights.push('已完成 ' + current.workoutCount + ' 次训练（含 ' + current.cardioSessions + ' 次有氧/球类），保持当前打卡连续性就是最大复利！');

    const improvements = [];
    if (current.nutrDays > 0 && current.proteinHitPct < 75) improvements.push('蛋白质达标率偏低（' + current.proteinHitPct + '%），建议每餐先保证掌心大小瘦肉/鱼蛋豆后再吃主食。');
    if (current.sleepDebt >= 2.5 * (span / 7)) improvements.push('周期累计睡眠亏空 ' + current.sleepDebt + 'h，高强度练腿或打球前夜尽量提前 30 分钟熄灯。');
    if (current.cardioMin < (appState.cardioWeeklyGoalMin || 150) * 0.5 * (span / 7)) improvements.push('有氧与球类活动偏少（' + current.cardioMin + ' 分钟），可穿插 1-2 次气排球或练后 25 分钟爬坡快走。');
    if (current.strengthSessions === 0) improvements.push('周期内暂无力量训练记录，建议每周安排 2-4 次基础抗阻保持瘦体重。');

    return {
      days: span,
      current: current,
      previous: previous,
      volDelta: volDelta,
      volPct: volPct,
      weightStart: weightStart,
      weightEnd: weightEnd,
      weightChange: weightChange,
      highlights: highlights,
      improvements: improvements
    };
  }

  function buildPlainTextReport(review, adaptive) {
    const c = review.current;
    const lines = [
      '【FitCraft ' + review.days + '天健身复盘总结】(' + c.startDate + ' ~ ' + c.endDate + ')',
      '• 力量训练：' + c.strengthSessions + ' 次 / ' + c.totalSets + ' 组 / 总容量 ' + c.totalVolKg + ' kg' + (review.volPct !== null ? (' (环比 ' + (review.volDelta >= 0 ? '+' : '') + review.volPct + '%)') : ''),
      '• 有氧/球类：' + c.cardioSessions + ' 次 / ' + c.cardioMin + ' 分钟 / 消耗 ' + c.cardioKcal + ' kcal' + (c.topSports.length ? ('（主项：' + c.topSports.slice(0, 2).map(function (x) { return x.name + x.minutes + '分'; }).join('、') + '）') : ''),
      '• 饮食与蛋白：记录 ' + c.nutrDays + ' 天，日均 ' + c.avgInKcal + ' kcal / 蛋白 ' + c.avgInP + 'g（蛋白达标率 ' + c.proteinHitPct + '%）',
      '• 体重变化：' + review.weightStart + ' kg → ' + review.weightEnd + ' kg（' + (review.weightChange > 0 ? '+' : '') + review.weightChange + ' kg）',
      '• 睡眠恢复：记录 ' + c.sleepDays + ' 晚，均长 ' + c.avgSleepHours + 'h（累计欠睡 ' + c.sleepDebt + 'h）',
      '• 动态TDEE校准：反推实际 TDEE 约 ' + adaptive.observedTdee + ' kcal（静态 ' + adaptive.staticTdee + ' kcal），建议校准 ' + (adaptive.suggestedOffset >= 0 ? '+' : '') + adaptive.suggestedOffset + ' kcal',
      '• 下周建议：' + (review.improvements[0] || adaptive.recommendation)
    ];
    return lines.join('\n');
  }

  async function generateAICoachReview(review, adaptive, FoodPhotoAI) {
    const cfg = FoodPhotoAI && FoodPhotoAI.getConfig ? FoodPhotoAI.getConfig() : { hasApiKey: false };
    const reportTxt = buildPlainTextReport(review, adaptive);
    if (!cfg || !cfg.hasApiKey || (FoodPhotoAI.isBlockedDirectZhipu && FoodPhotoAI.isBlockedDirectZhipu(cfg))) {
      return {
        source: 'offline',
        text: '【智能离线教练复盘】\n' +
          '1. 周期表现：' + review.highlights.join('；') + '。\n' +
          '2. 代谢与热量：' + adaptive.recommendation + '\n' +
          '3. 优先改进：' + (review.improvements.length ? review.improvements.join('；') : '整体节奏非常扎实，下周期保持渐进超负荷即可！')
      };
    }

    const prompt = '你是一位兼具 NSCA-CSCS 与运动营养背景的中文健身教练。请根据下方用户的 ' + review.days + ' 天真实训练/饮食/睡眠/体重数据，写出一段简明实用、分 3 点（本周亮点、潜在瓶颈、下周精准执行指令）的教练复盘点评，总字数控制在 220 字以内：\n\n' + reportTxt;
    try {
      if (FoodPhotoAI && typeof FoodPhotoAI.requestVisionText === 'function') {
        const resp = await FoodPhotoAI.requestVisionText(prompt, '', '');
        const txt = String((resp && resp.text) || '').trim();
        if (!txt) throw new Error('空响应');
        return { source: 'ai', text: txt };
      }
      let url = cfg.endpoint || '';
      if (!/chat\/completions/.test(url)) url = url.replace(/\/+$/, '') + '/chat/completions';
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + cfg.apiKey
        },
        body: JSON.stringify({
          model: cfg.model || 'gpt-4o-mini',
          temperature: 0.4,
          max_tokens: 450,
          messages: [
            { role: 'system', content: '你是科学健身教练，语言简洁专业有温度，直接输出要点。' },
            { role: 'user', content: prompt }
          ]
        })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!content) throw new Error('空响应');
      return { source: 'ai', text: String(content).trim() };
    } catch (err) {
      return {
        source: 'offline_fallback',
        text: '【智能离线教练复盘（AI接口暂不可用：' + (err && err.message ? err.message : '网络受限') + '）】\n' +
          '1. 周期表现：' + review.highlights.join('；') + '。\n' +
          '2. 代谢与热量：' + adaptive.recommendation + '\n' +
          '3. 优先改进：' + (review.improvements.length ? review.improvements.join('；') : '保持当前训练分化与睡眠作息！')
      };
    }
  }

  // ------------------------------------------------------------------
  // 2. Muscle Recovery & Training Readiness Engine
  // ------------------------------------------------------------------
  const RECOVERY_GROUP_META = {
    chest: { label: '胸部', recoverHours: 56 },
    back: { label: '背部', recoverHours: 60 },
    shoulders: { label: '肩部', recoverHours: 48 },
    quads: { label: '股四头肌 / 大腿前侧', recoverHours: 68 },
    posterior: { label: '臀部 / 腘绳后链', recoverHours: 72 },
    arms: { label: '手臂（二/三头）', recoverHours: 42 },
    core: { label: '核心腰腹', recoverHours: 36 }
  };

  function computeMuscleRecoveryAndReadiness(ctx) {
    const { appState, EXERCISE_MAP, getLocalDateStr, addDaysStr } = ctx;
    const today = getLocalDateStr();
    const todayMs = new Date(today + 'T18:00:00').getTime();

    const fatigue = { chest: 0, back: 0, shoulders: 0, quads: 0, posterior: 0, arms: 0, core: 0 };
    const lastWorkedDaysAgo = Object.create(null);

    const cutoff = addDaysStr(today, -4);
    (appState.workouts || []).forEach(function (w) {
      if (w.date < cutoff || w.date > today) return;
      const wMs = new Date(w.date + 'T18:00:00').getTime();
      // Minimum 6h if logged today so freshly completed workouts clearly show load
      const hoursAgo = Math.max(6, Math.round((todayMs - wMs) / 3600000));
      const daysAgo = Math.max(0, Math.round((todayMs - wMs) / 86400000));

      function addGroupLoad(grp, loadAmt) {
        const meta = RECOVERY_GROUP_META[grp];
        if (!meta || loadAmt <= 0) return;
        const remainRatio = Math.max(0, 1 - hoursAgo / meta.recoverHours);
        fatigue[grp] += loadAmt * remainRatio;
        if (lastWorkedDaysAgo[grp] === undefined || daysAgo < lastWorkedDaysAgo[grp]) {
          lastWorkedDaysAgo[grp] = daysAgo;
        }
      }

      (w.exercises || []).forEach(function (item) {
        const ex = EXERCISE_MAP[item.exerciseId];
        if (!ex) return;
        const doneSets = (item.sets || []).filter(function (s) { return s.done && s.setType !== 'warmup'; });
        if (doneSets.length === 0) return;
        const avgRpe = doneSets.reduce(function (s, x) { return s + (Number(x.rpe) || 8); }, 0) / doneSets.length;
        const rpeMult = avgRpe >= 9 ? 1.2 : (avgRpe >= 8 ? 1.0 : 0.85);
        const baseLoad = doneSets.length * 10 * rpeMult;

        if (ex.muscle === 'legs') {
          if (ex.pattern === 'hinge') {
            addGroupLoad('posterior', baseLoad);
            addGroupLoad('quads', baseLoad * 0.35);
          } else {
            addGroupLoad('quads', baseLoad);
            addGroupLoad('posterior', baseLoad * 0.55);
          }
        } else if (fatigue[ex.muscle] !== undefined) {
          addGroupLoad(ex.muscle, baseLoad);
        }

        (ex.secondaryMuscles || []).forEach(function (sec) {
          if (sec === 'legs') {
            addGroupLoad('quads', baseLoad * 0.35);
            addGroupLoad('posterior', baseLoad * 0.35);
          } else if (fatigue[sec] !== undefined) {
            addGroupLoad(sec, baseLoad * 0.42);
          }
        });
      });

      // Cardio & ball-sports impact
      (w.cardio || []).forEach(function (c) {
        const mins = Number(c.minutes) || 0;
        if (mins <= 0) return;
        const factor = c.intensity === 'vigorous' ? 1.25 : (c.intensity === 'light' ? 0.65 : 1.0);
        const cat = c.category || '';
        const nm = c.name || '';
        if (cat === 'ball' || /排球|羽|篮|网|足|壁球/.test(nm)) {
          addGroupLoad('quads', (mins / 60) * 32 * factor);
          addGroupLoad('posterior', (mins / 60) * 24 * factor);
          addGroupLoad('shoulders', (mins / 60) * 22 * factor);
          addGroupLoad('core', (mins / 60) * 15 * factor);
        } else if (cat === 'run_walk' || cat === 'gym_machine' || /跑|走|单车|跳绳|爬楼/.test(nm)) {
          addGroupLoad('quads', (mins / 45) * 30 * factor);
          addGroupLoad('posterior', (mins / 45) * 22 * factor);
        } else if (/游泳|划船/.test(nm)) {
          addGroupLoad('back', (mins / 40) * 28 * factor);
          addGroupLoad('shoulders', (mins / 40) * 24 * factor);
        }
      });
    });

    const muscles = Object.keys(RECOVERY_GROUP_META).map(function (grp) {
      const score = Math.round(safeClamp(100 - fatigue[grp], 15, 100));
      let status = '已满血恢复';
      let color = '#16a34a';
      if (score < 50) { status = '高疲劳 · 建议休整'; color = '#dc2626'; }
      else if (score < 80) { status = '恢复中 · 可轻中训练'; color = '#d97706'; }
      return {
        id: grp,
        label: RECOVERY_GROUP_META[grp].label,
        score: score,
        status: status,
        color: color,
        daysAgo: lastWorkedDaysAgo[grp]
      };
    });

    const avgMuscleRecovery = muscles.reduce(function (s, m) { return s + m.score; }, 0) / muscles.length;

    // Sleep component (35%)
    const sleepsSorted = (appState.sleepLogs || []).slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
    const latestSleep = sleepsSorted[0];
    let sleepScore = 82;
    let sleepDetail = '暂无昨晚睡眠记录（按默认 82 分计）';
    if (latestSleep) {
      const targetH = Number((appState.sleepPrefs || {}).targetHours) || 7.5;
      const hrs = Number(latestSleep.durationHours) || 7;
      const q = Number(latestSleep.quality) || 3;
      sleepScore = safeClamp(Math.round((hrs / targetH) * 65 + (q / 5) * 35), 25, 100);
      sleepDetail = '最近睡眠 ' + hrs + 'h（质量 ' + q + '/5 星）';
    }

    // Active injury penalty (15% bucket)
    const activeInjuries = (appState.injuryLogs || []).filter(function (inj) { return inj.status !== 'recovered'; });
    const maxPain = activeInjuries.reduce(function (mx, inj) { return Math.max(mx, Number(inj.severity) || 3); }, 0);
    const injuryHealthScore = activeInjuries.length === 0 ? 100 : safeClamp(100 - maxPain * 8 - activeInjuries.length * 6, 20, 95);

    // Watch biometric adjustment (OPPO Watch X2 60s check-in: HRV, SpO2, RHR, wrist temp)
    let watchBioDelta = 0;
    const watchNotes = [];
    const hMap = appState.habits || {};
    const hDates = Object.keys(hMap).sort().reverse();
    const parseYmdMs = function (ds) {
      const p = String(ds || '').split('-').map(Number);
      return (p.length === 3 && p[0] > 2000) ? Date.UTC(p[0], p[1] - 1, p[2]) : NaN;
    };
    const todayUtc = parseYmdMs(today);
    let latestBio = null;
    let latestBioIdx = -1;
    for (let hi = 0; hi < hDates.length; hi++) {
      if (hDates[hi] > today) continue;
      const rec = hMap[hDates[hi]];
      if (rec && (rec.hrvMs || rec.spo2 || rec.restingHr || (rec.wristTempDelta !== undefined && rec.wristTempDelta !== ''))) {
        const recUtc = parseYmdMs(hDates[hi]);
        const gapDays = (!isNaN(todayUtc) && !isNaN(recUtc)) ? Math.round((todayUtc - recUtc) / 86400000) : 99;
        if (gapDays >= 0 && gapDays <= 2) { latestBio = rec; latestBioIdx = hi; break; }
      }
    }
    if (latestBio) {
      if (Number(latestBio.spo2) > 0 && Number(latestBio.spo2) < 95) {
        watchBioDelta -= 10;
        watchNotes.push('⌚ 手表血氧偏低（' + latestBio.spo2 + '% < 95%），建议今日降载并优先低强度恢复。');
      }
      if (Number(latestBio.hrvMs) > 0 && Number(latestBio.hrvMs) < 35) {
        watchBioDelta -= 8;
        watchNotes.push('⌚ 手表 HRV 偏低（' + latestBio.hrvMs + ' ms），交感神经压力偏高，建议主项控 RPE≤7.5。');
      } else if (Number(latestBio.hrvMs) >= 65) {
        watchBioDelta += 4;
      }
      if (Number(latestBio.restingHr) > 0) {
        const rhrVals = hDates.slice(latestBioIdx + 1, latestBioIdx + 8).map(function (d) { return Number(hMap[d] && hMap[d].restingHr) || 0; }).filter(function (v) { return v >= 35 && v <= 120; });
        const rhrBase = rhrVals.length >= 2 ? (rhrVals.reduce(function (a, b) { return a + b; }, 0) / rhrVals.length) : 0;
        if (rhrBase > 0 && Number(latestBio.restingHr) >= rhrBase + 7) {
          watchBioDelta -= 8;
          watchNotes.push('⌚ 静息心率较近7日基线偏高（' + latestBio.restingHr + ' vs ' + Math.round(rhrBase) + ' bpm），注意恢复与补水。');
        }
      }
      if (Math.abs(Number(latestBio.wristTempDelta) || 0) >= 0.8) {
        watchBioDelta -= 6;
        watchNotes.push('⌚ 手表腕温波动明显（' + (Number(latestBio.wristTempDelta) > 0 ? '+' : '') + latestBio.wristTempDelta + '°C），请留意身体状态。');
      }
    }

    const readiness = Math.round(safeClamp(avgMuscleRecovery * 0.50 + sleepScore * 0.35 + injuryHealthScore * 0.15 + watchBioDelta, 20, 100));
    let readinessTier = '状态饱满 · 可正常冲击渐进重量';
    let tierBadge = 'badge-success';
    if (readiness < 60) {
      readinessTier = '疲劳偏高 · 建议减组降重或改练低冲击有氧';
      tierBadge = 'badge-danger';
    } else if (readiness < 80) {
      readinessTier = '中等恢复 · 保持标准技术控制 RPE≤8';
      tierBadge = 'badge-warning';
    }

    const advice = [];
    const lowMuscles = muscles.filter(function (m) { return m.score < 65; }).map(function (m) { return m.label.split(' ')[0]; });
    if (lowMuscles.length > 0) {
      advice.push('当前「' + lowMuscles.join('、') + '」尚在超量恢复期，今日优先安排其他已恢复达 80%+ 的肌群。');
    } else {
      advice.push('全身主要肌群恢复度均在理想区间，今日按课表正常执行即可。');
    }
    if (latestSleep && Number(latestSleep.durationHours) < 6.5) {
      advice.push('最近一晚睡眠不足 6.5h，建议今日主项工作组减少 1-2 组或重量下调 5%，预防中枢疲劳受伤。');
    }
    if (activeInjuries.length > 0) {
      const partNames = activeInjuries.map(function (x) { return (INJURY_PARTS[x.part] && INJURY_PARTS[x.part].label) || x.part; }).join('、');
      advice.push('存在关注中的部位不适（' + partNames + '），训练打卡页已为您开启护关节提醒。');
    }
    watchNotes.forEach(function (wn) { advice.push(wn); });

    return {
      readiness: readiness,
      readinessTier: readinessTier,
      tierBadge: tierBadge,
      avgMuscleRecovery: Math.round(avgMuscleRecovery),
      sleepScore: sleepScore,
      sleepDetail: sleepDetail,
      injuryHealthScore: injuryHealthScore,
      activeInjuryCount: activeInjuries.length,
      watchBioDelta: watchBioDelta,
      muscles: muscles,
      advice: advice
    };
  }

  function renderRecoveryBodySvg(muscles) {
    const scoreMap = Object.create(null);
    (muscles || []).forEach(function (m) { scoreMap[m.id] = m; });
    const colOf = function (id) { return (scoreMap[id] && scoreMap[id].color) || '#16a34a'; };
    const txtOf = function (id) { return (scoreMap[id] ? scoreMap[id].score : 100) + '%'; };

    return (
      '<svg class="svg-chart" style="max-width:480px;" viewBox="0 0 460 250" role="img" aria-label="前后面肌群恢复状态图">' +
        // Front silhouette (cx = 115)
        '<text x="115" y="18" text-anchor="middle" fill="var(--muted-foreground)" font-size="12" font-weight="600">正面肌群恢复度</text>' +
        '<circle cx="115" cy="40" r="14" fill="var(--secondary)" stroke="var(--border)" stroke-width="1.5"/>' +
        // Shoulders (front)
        '<ellipse cx="82" cy="70" rx="13" ry="10" fill="' + colOf('shoulders') + '" fill-opacity="0.82"/>' +
        '<ellipse cx="148" cy="70" rx="13" ry="10" fill="' + colOf('shoulders') + '" fill-opacity="0.82"/>' +
        // Chest
        '<rect x="94" y="60" width="42" height="26" rx="7" fill="' + colOf('chest') + '" fill-opacity="0.85"/>' +
        '<text x="115" y="77" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">' + txtOf('chest') + '</text>' +
        // Core
        '<rect x="97" y="90" width="36" height="44" rx="6" fill="' + colOf('core') + '" fill-opacity="0.85"/>' +
        '<text x="115" y="116" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">' + txtOf('core') + '</text>' +
        // Arms
        '<rect x="66" y="84" width="14" height="48" rx="6" fill="' + colOf('arms') + '" fill-opacity="0.85"/>' +
        '<rect x="150" y="84" width="14" height="48" rx="6" fill="' + colOf('arms') + '" fill-opacity="0.85"/>' +
        // Quads
        '<rect x="91" y="140" width="21" height="68" rx="8" fill="' + colOf('quads') + '" fill-opacity="0.85"/>' +
        '<rect x="118" y="140" width="21" height="68" rx="8" fill="' + colOf('quads') + '" fill-opacity="0.85"/>' +
        '<text x="115" y="178" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">' + txtOf('quads') + '</text>' +
        '<text x="48" y="112" text-anchor="end" fill="var(--muted-foreground)" font-size="12">臂 ' + txtOf('arms') + '</text>' +
        '<text x="182" y="74" text-anchor="start" fill="var(--muted-foreground)" font-size="12">肩 ' + txtOf('shoulders') + '</text>' +

        // Back silhouette (cx = 345)
        '<text x="345" y="18" text-anchor="middle" fill="var(--muted-foreground)" font-size="12" font-weight="600">背面肌群恢复度</text>' +
        '<circle cx="345" cy="40" r="14" fill="var(--secondary)" stroke="var(--border)" stroke-width="1.5"/>' +
        '<ellipse cx="312" cy="70" rx="13" ry="10" fill="' + colOf('shoulders') + '" fill-opacity="0.82"/>' +
        '<ellipse cx="378" cy="70" rx="13" ry="10" fill="' + colOf('shoulders') + '" fill-opacity="0.82"/>' +
        // Back
        '<path d="M320 60 L370 60 L362 114 L328 114 Z" fill="' + colOf('back') + '" fill-opacity="0.85"/>' +
        '<text x="345" y="92" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">' + txtOf('back') + '</text>' +
        // Arms back
        '<rect x="296" y="84" width="14" height="48" rx="6" fill="' + colOf('arms') + '" fill-opacity="0.85"/>' +
        '<rect x="380" y="84" width="14" height="48" rx="6" fill="' + colOf('arms') + '" fill-opacity="0.85"/>' +
        // Posterior (glutes + hamstrings)
        '<rect x="321" y="120" width="48" height="30" rx="10" fill="' + colOf('posterior') + '" fill-opacity="0.88"/>' +
        '<rect x="321" y="152" width="21" height="56" rx="8" fill="' + colOf('posterior') + '" fill-opacity="0.82"/>' +
        '<rect x="348" y="152" width="21" height="56" rx="8" fill="' + colOf('posterior') + '" fill-opacity="0.82"/>' +
        '<text x="345" y="140" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">' + txtOf('posterior') + '</text>' +
        '<text x="278" y="92" text-anchor="end" fill="var(--muted-foreground)" font-size="12">背 ' + txtOf('back') + '</text>' +
        '<text x="412" y="158" text-anchor="start" fill="var(--muted-foreground)" font-size="12">臀腿后链</text>' +
      '</svg>'
    );
  }

  // ------------------------------------------------------------------
  // 3. Habit Streaks & Posture-Linked Habits
  // ------------------------------------------------------------------
  function computeHabitStreak(habitChecks, habitId, todayStr, addDaysStrFn) {
    const map = habitChecks || {};
    let streak = 0;
    const isCheckedOn = function (d) {
      return Array.isArray(map[d]) && map[d].indexOf(habitId) !== -1;
    };
    let cursor = isCheckedOn(todayStr) ? todayStr : addDaysStrFn(todayStr, -1);
    for (let i = 0; i < 90; i++) {
      if (!isCheckedOn(cursor)) break;
      streak += 1;
      cursor = addDaysStrFn(cursor, -1);
    }
    return streak;
  }

  function buildPostureHabitItems(postureDiag) {
    if (!postureDiag || !Array.isArray(postureDiag.detected)) return [];
    const mapping = {
      head_forward: { id: 'hab_pos_chin_tuck', name: '体态：靠墙收下巴 + 枕下肌松解 (5分钟)', slot: 'anytime' },
      rounded_shoulders: { id: 'hab_pos_pec_pull', name: '体态：胸小肌拉伸 + 弹力带面拉', slot: 'pre_workout' },
      winged_scapula: { id: 'hab_pos_serratus', name: '体态：靠墙天使 / 肩胛前引激活', slot: 'pre_workout' },
      pelvic_anterior: { id: 'hab_pos_pelvic', name: '体态：髂腰肌拉伸 + 死虫骨盆后倾', slot: 'anytime' },
      shoulder_imbalance: { id: 'hab_pos_asym', name: '体态：单侧上斜方松解 + YTW 稳定', slot: 'pre_workout' },
      knee_hyperextension: { id: 'hab_pos_calf', name: '体态：小腿三头肌松解 + 腘绳激活', slot: 'anytime' },
      leg_alignment: { id: 'hab_pos_glute_med', name: '体态：迷你带侧卧蚌式 + 足底抓地', slot: 'pre_workout' },
      possible_scoliosis: { id: 'hab_pos_deadbug', name: '体态：对称核心死虫式 + 胸椎温和延展', slot: 'anytime' }
    };
    const out = [];
    postureDiag.detected.forEach(function (d) {
      const m = mapping[d.id || d.key];
      if (m) {
        out.push({ id: m.id, name: m.name, slot: m.slot, category: 'posture', source: 'posture' });
      }
    });
    return out;
  }

  // ------------------------------------------------------------------
  // 4. Injury Log & Workout Guardrail Matcher
  // ------------------------------------------------------------------
  function getWorkoutInjuryWarnings(injuryLogs, exercises, cardioList, exerciseMap) {
    const active = (injuryLogs || []).filter(function (inj) { return inj.status !== 'recovered'; });
    if (active.length === 0) return [];

    const warnings = [];
    active.forEach(function (inj) {
      const partMeta = INJURY_PARTS[inj.part];
      if (!partMeta) return;
      const hitNames = [];

      (exercises || []).forEach(function (item) {
        const ex = exerciseMap && exerciseMap[item.exerciseId];
        if (!ex) return;
        const nameMatch = partMeta.keywords.some(function (kw) { return ex.name.indexOf(kw) !== -1; });
        const muscleMatch = partMeta.muscles.indexOf(ex.muscle) !== -1;
        const patternMatch = partMeta.patterns.indexOf(ex.pattern) !== -1;
        if (nameMatch || (muscleMatch && (patternMatch || Number(inj.severity) >= 5))) {
          if (hitNames.indexOf(ex.name) === -1) hitNames.push(ex.name);
        }
      });

      (cardioList || []).forEach(function (c) {
        const cName = c.name || '';
        if (partMeta.keywords.some(function (kw) { return cName.indexOf(kw) !== -1; })) {
          if (hitNames.indexOf(cName) === -1) hitNames.push(cName);
        }
      });

      if (hitNames.length > 0) {
        warnings.push({
          injuryId: inj.id,
          part: inj.part,
          partLabel: partMeta.label,
          severity: Number(inj.severity) || 3,
          hitNames: hitNames.slice(0, 4),
          cue: inj.note ? (partMeta.cue + '（个人备注：' + inj.note + '）') : partMeta.cue
        });
      }
    });
    return warnings;
  }

  // ------------------------------------------------------------------
  // 5. Local Privacy Progress Photo Store + Before/After Slider
  // ------------------------------------------------------------------
  const PHOTO_IDB_NAME = 'fitcraft_privacy_media_v1';
  const PHOTO_IDB_STORE = 'progress_photos';

  const ProgressPhotoStore = {
    _cache: null,
    _db: null,
    _backend: 'localStorage',
    _initPromise: null,
    _readLegacy: function () {
      try {
        const raw = localStorage.getItem(PHOTO_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        return [];
      }
    },
    _ensureCache: function () {
      if (!Array.isArray(this._cache)) {
        this._cache = this._readLegacy();
      }
      return this._cache;
    },
    _openDb: function () {
      const self = this;
      if (self._db) return Promise.resolve(self._db);
      if (typeof indexedDB === 'undefined' || !indexedDB.open) return Promise.resolve(null);
      return new Promise(function (resolve) {
        try {
          const req = indexedDB.open(PHOTO_IDB_NAME, 1);
          req.onupgradeneeded = function (ev) {
            const db = ev.target.result;
            if (!db.objectStoreNames.contains(PHOTO_IDB_STORE)) {
              db.createObjectStore(PHOTO_IDB_STORE, { keyPath: 'id' });
            }
          };
          req.onsuccess = function (ev) {
            self._db = ev.target.result;
            resolve(self._db);
          };
          req.onerror = function () { resolve(null); };
        } catch (e) {
          resolve(null);
        }
      });
    },
    init: function (onReady) {
      const self = this;
      if (self._initPromise) {
        return self._initPromise.then(function () { if (onReady) onReady(self.getStats()); return self.getStats(); });
      }
      self._ensureCache();
      if (typeof indexedDB === 'undefined' || !indexedDB.open) {
        self._backend = 'localStorage';
        self._initPromise = Promise.resolve();
        if (onReady) onReady(self.getStats());
        return self._initPromise;
      }
      self._initPromise = self._openDb().then(function (db) {
        if (!db) {
          self._backend = 'localStorage';
          if (onReady) onReady(self.getStats());
          return;
        }
        return new Promise(function (resolve) {
          try {
            const tx = db.transaction([PHOTO_IDB_STORE], 'readwrite');
            const store = tx.objectStore(PHOTO_IDB_STORE);
            const getAllReq = store.getAll();
            getAllReq.onsuccess = function () {
              const idbRows = Array.isArray(getAllReq.result) ? getAllReq.result : [];
              const legacyRows = self._readLegacy();
              if (legacyRows.length > 0) {
                const seen = Object.create(null);
                idbRows.forEach(function (r) { if (r && r.id) seen[r.id] = true; });
                legacyRows.forEach(function (lr) {
                  if (lr && lr.id && !seen[lr.id]) {
                    idbRows.push(lr);
                    try { store.put(lr); } catch (e) {}
                  }
                });
                try { localStorage.removeItem(PHOTO_STORAGE_KEY); } catch (e) {}
              }
              idbRows.sort(function (a, b) {
                return String(b.date || '').localeCompare(String(a.date || '')) || String(b.id || '').localeCompare(String(a.id || ''));
              });
              self._cache = idbRows;
              self._backend = 'IndexedDB';
              if (onReady) onReady(self.getStats());
              resolve();
            };
            getAllReq.onerror = function () {
              self._backend = 'localStorage';
              if (onReady) onReady(self.getStats());
              resolve();
            };
          } catch (e) {
            self._backend = 'localStorage';
            if (onReady) onReady(self.getStats());
            resolve();
          }
        });
      });
      return self._initPromise;
    },
    getStats: function () {
      const list = this._ensureCache();
      let chars = 0;
      list.forEach(function (p) { chars += (p && p.dataUrl ? String(p.dataUrl).length : 0); });
      return {
        backend: this._backend,
        count: list.length,
        kb: Math.round((chars / 1024) * 10) / 10
      };
    },
    load: function () {
      return this._ensureCache().slice();
    },
    save: function (list) {
      const arr = Array.isArray(list) ? list.slice() : [];
      this._cache = arr;
      if (this._backend === 'IndexedDB' && this._db) {
        try {
          const tx = this._db.transaction([PHOTO_IDB_STORE], 'readwrite');
          const store = tx.objectStore(PHOTO_IDB_STORE);
          store.clear();
          arr.forEach(function (item) { if (item && item.id) store.put(item); });
          return { ok: true };
        } catch (e) {}
      }
      try {
        localStorage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(arr));
        return { ok: true };
      } catch (e) {
        return { ok: false, error: '浏览器本地存储空间已满，请先删除几张旧进度照' };
      }
    },
    add: function (item) {
      const list = this._ensureCache().slice();
      list.unshift(item);
      this._cache = list;
      if (this._backend === 'IndexedDB' && this._db) {
        try {
          const tx = this._db.transaction([PHOTO_IDB_STORE], 'readwrite');
          tx.objectStore(PHOTO_IDB_STORE).put(item);
          return { ok: true, list: list };
        } catch (e) {}
      }
      const res = this.save(list);
      return { ok: res.ok, error: res.error, list: list };
    },
    remove: function (id) {
      const list = this._ensureCache().filter(function (p) { return p.id !== id; });
      this._cache = list;
      if (this._backend === 'IndexedDB' && this._db) {
        try {
          const tx = this._db.transaction([PHOTO_IDB_STORE], 'readwrite');
          tx.objectStore(PHOTO_IDB_STORE).delete(id);
          return list;
        } catch (e) {}
      }
      this.save(list);
      return list;
    },
    compressImageFile: function (file) {
      return new Promise(function (resolve, reject) {
        if (!file) { reject(new Error('未选择图片')); return; }
        const reader = new FileReader();
        reader.onerror = function () { reject(new Error('读取图片失败')); };
        reader.onload = function (ev) {
          const img = new Image();
          img.onerror = function () { reject(new Error('图片格式无法解码')); };
          img.onload = function () {
            const maxSide = 720;
            let w = img.width || 480;
            let h = img.height || 640;
            if (w > maxSide || h > maxSide) {
              const scale = maxSide / Math.max(w, h);
              w = Math.round(w * scale);
              h = Math.round(h * scale);
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
            resolve({ dataUrl: dataUrl, width: w, height: h });
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    }
  };

  function findBodyLogForDate(bodyLogs, dateStr) {
    const sorted = (bodyLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
    const exact = sorted.find(function (b) { return b.date === dateStr; });
    if (exact) return exact;
    let nearest = null;
    sorted.forEach(function (b) { if (b.date <= dateStr) nearest = b; });
    return nearest || sorted[0] || {};
  }

  function renderProgressPhotoWall(photos, bodyLogs, uiPhotoState) {
    const st = uiPhotoState || { angle: 'all', beforeId: '', afterId: '', sliderPct: 50, date: '', uploadAngle: 'front', note: '' };
    const angleLabels = { all: '全部角度', front: '正面', side: '侧面', back: '背面' };
    const allPhotos = (photos || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
    const filtered = st.angle === 'all'
      ? allPhotos
      : allPhotos.filter(function (p) { return p.angle === st.angle; });

    let beforePhoto = filtered.find(function (p) { return p.id === st.beforeId; }) || allPhotos.find(function (p) { return p.id === st.beforeId; });
    let afterPhoto = filtered.find(function (p) { return p.id === st.afterId; }) || allPhotos.find(function (p) { return p.id === st.afterId; });
    if (filtered.length >= 2) {
      if (!beforePhoto) beforePhoto = filtered[0];
      if (!afterPhoto || afterPhoto.id === beforePhoto.id) afterPhoto = filtered[filtered.length - 1];
    } else if (filtered.length === 1) {
      beforePhoto = filtered[0];
      afterPhoto = null;
    }

    const pct = safeClamp(Number(st.sliderPct) || 50, 0, 100);
    let deltaHtml = '';
    if (beforePhoto && afterPhoto) {
      const bMetric = beforePhoto.weight ? beforePhoto : findBodyLogForDate(bodyLogs, beforePhoto.date);
      const aMetric = afterPhoto.weight ? afterPhoto : findBodyLogForDate(bodyLogs, afterPhoto.date);
      const wDiff = (bMetric.weight && aMetric.weight) ? safeRound1(aMetric.weight - bMetric.weight) : null;
      const waistDiff = (bMetric.waist && aMetric.waist) ? safeRound1(aMetric.waist - bMetric.waist) : null;
      const bfDiff = (bMetric.bodyFat && aMetric.bodyFat) ? safeRound1(aMetric.bodyFat - bMetric.bodyFat) : null;
      deltaHtml = '<div class="grid grid-3 mt-3" style="gap:8px">' +
        '<div class="card" style="background:var(--secondary);padding:10px;"><div class="fs-12 text-muted">体重对比</div><div class="fs-14 fw-700 tabular">' + (bMetric.weight || '--') + ' → ' + (aMetric.weight || '--') + ' kg' + (wDiff !== null ? (' (' + (wDiff > 0 ? '+' : '') + wDiff + ')') : '') + '</div></div>' +
        '<div class="card" style="background:var(--secondary);padding:10px;"><div class="fs-12 text-muted">腰围对比</div><div class="fs-14 fw-700 tabular">' + (bMetric.waist || '--') + ' → ' + (aMetric.waist || '--') + ' cm' + (waistDiff !== null ? (' (' + (waistDiff > 0 ? '+' : '') + waistDiff + ')') : '') + '</div></div>' +
        '<div class="card" style="background:var(--secondary);padding:10px;"><div class="fs-12 text-muted">体脂率对比</div><div class="fs-14 fw-700 tabular">' + (bMetric.bodyFat || '--') + '% → ' + (aMetric.bodyFat || '--') + '%' + (bfDiff !== null ? (' (' + (bfDiff > 0 ? '+' : '') + bfDiff + '%)') : '') + '</div></div>' +
      '</div>';
    }

    return (
      '<div class="card" id="progress-photo-wall-card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">📸 身材变化对比墙（进度照 + 维度联动）</h3>' +
            '<p class="card-sub">自动压缩后仅存在当前设备本地（不同步上传云端/JSON 备份，保护隐私）· 支持左右滑块对比任意两天身材</p>' +
          '</div>' +
          '<span class="badge badge-primary tabular">已存 ' + allPhotos.length + ' 张</span>' +
        '</div>' +

        '<div class="card mb-3" style="background:var(--secondary);padding:12px;">' +
          '<div class="grid grid-4" style="gap:8px;align-items:end;">' +
            '<div class="form-group"><label class="form-label" for="photo-wall-date">拍摄日期</label><input id="photo-wall-date" type="date" class="input input-sm tabular" value="' + safeEscape(st.date || '') + '"/></div>' +
            '<div class="form-group"><label class="form-label" for="photo-wall-angle">拍摄角度</label>' +
              '<select id="photo-wall-angle" class="select" style="padding:5px 8px;font-size:12px;">' +
                '<option value="front"' + (st.uploadAngle === 'front' ? ' selected' : '') + '>正面放松/收紧</option>' +
                '<option value="side"' + (st.uploadAngle === 'side' ? ' selected' : '') + '>侧面</option>' +
                '<option value="back"' + (st.uploadAngle === 'back' ? ' selected' : '') + '>背面</option>' +
              '</select>' +
            '</div>' +
            '<div class="form-group"><label class="form-label" for="photo-wall-note">备注（选填）</label><input id="photo-wall-note" type="text" placeholder="如：晨起空腹第4周" class="input input-sm" value="' + safeEscape(st.note || '') + '"/></div>' +
            '<div><label class="btn btn-sm btn-primary" style="width:100%;text-align:center;cursor:pointer;">+ 上传进度照<input id="input-progress-photo" type="file" accept="image/*" style="display:none;"/></label></div>' +
          '</div>' +
        '</div>' +

        '<div class="flex flex-wrap items-center justify-between gap-2 mb-3">' +
          '<div class="pill-row">' +
            Object.keys(angleLabels).map(function (ak) {
              return '<button type="button" class="pill' + (st.angle === ak ? ' active' : '') + '" data-photo-angle-filter="' + ak + '">' + angleLabels[ak] + '</button>';
            }).join('') +
          '</div>' +
          (filtered.length >= 2
            ? '<div class="flex flex-wrap items-center gap-2 fs-12">' +
                '<span>对比：<strong>' + safeEscape(beforePhoto ? beforePhoto.date : '') + '</strong> vs <strong>' + safeEscape(afterPhoto ? afterPhoto.date : '') + '</strong></span>' +
              '</div>'
            : '') +
        '</div>' +

        (filtered.length === 0
          ? '<div class="fs-13 text-muted" style="padding:26px;text-align:center;background:var(--secondary);border-radius:10px;">还没有该角度的进度照。建议每 2 周早晨空腹在相同光线下拍摄正面/侧面照，上传 2 张即可开启左右滑块对比！</div>'
          : (beforePhoto && afterPhoto
              ? '<div class="photo-compare-wrap">' +
                  '<img src="' + safeEscape(beforePhoto.dataUrl) + '" alt="对比前 ' + safeEscape(beforePhoto.date) + '" class="photo-compare-img"/>' +
                  '<div class="photo-compare-after" id="photo-compare-after-layer" style="clip-path:inset(0 ' + (100 - pct) + '% 0 0);">' +
                    '<img src="' + safeEscape(afterPhoto.dataUrl) + '" alt="对比后 ' + safeEscape(afterPhoto.date) + '" class="photo-compare-img"/>' +
                  '</div>' +
                  '<div class="photo-compare-divider" id="photo-compare-divider" style="left:' + pct + '%;"><div class="photo-compare-knob">↔</div></div>' +
                  '<span class="photo-compare-label left">Before · ' + safeEscape(beforePhoto.date) + '</span>' +
                  '<span class="photo-compare-label right">After · ' + safeEscape(afterPhoto.date) + '</span>' +
                '</div>' +
                '<input id="photo-compare-slider" type="range" min="0" max="100" value="' + pct + '" class="photo-compare-range" aria-label="进度照对比滑块"/>' +
                deltaHtml
              : '<div class="fs-12 text-muted mb-2">已上传 1 张照片，再上传第 2 张不同日期照片即可解锁左右拖动对比滑块。</div>') +
            '<div class="grid grid-4 mt-3" style="gap:10px;">' +
              filtered.map(function (p) {
                const isB = beforePhoto && beforePhoto.id === p.id;
                const isA = afterPhoto && afterPhoto.id === p.id;
                return (
                  '<div class="card" style="padding:8px;background:var(--secondary);">' +
                    '<img src="' + safeEscape(p.dataUrl) + '" alt="' + safeEscape(p.date) + '" style="width:100%;height:120px;object-fit:cover;border-radius:6px;background:#0f172a;"/>' +
                    '<div class="fs-12 fw-600 mt-1 tabular">' + safeEscape(p.date) + ' · ' + (angleLabels[p.angle] || '') + '</div>' +
                    '<div class="fs-12 text-muted tabular">' + (p.weight ? p.weight + 'kg' : '') + (p.waist ? ' · 腰' + p.waist + 'cm' : '') + '</div>' +
                    (p.note ? '<div class="fs-12 text-muted">' + safeEscape(p.note) + '</div>' : '') +
                    '<div class="flex flex-wrap gap-1 mt-2">' +
                      '<button type="button" class="btn btn-xs ' + (isB ? 'btn-primary' : 'btn-secondary') + '" data-photo-set-before="' + safeEscape(p.id) + '">设为前</button>' +
                      '<button type="button" class="btn btn-xs ' + (isA ? 'btn-primary' : 'btn-secondary') + '" data-photo-set-after="' + safeEscape(p.id) + '">设为后</button>' +
                      '<button type="button" class="btn btn-xs btn-danger" data-del-progress-photo="' + safeEscape(p.id) + '">删</button>' +
                    '</div>' +
                  '</div>'
                );
              }).join('') +
            '</div>'
        ) +
      '</div>'
    );
  }

  // ------------------------------------------------------------------
  // 6. Barbell Plate Calculator & Warmup Ramp Generator
  // ------------------------------------------------------------------
  const PLATE_DENOMS = [25, 20, 15, 10, 5, 2.5, 1.25];
  const PLATE_CLASS_MAP = {
    25: 'plate-25',
    20: 'plate-20',
    15: 'plate-15',
    10: 'plate-10',
    5: 'plate-5',
    2.5: 'plate-2-5',
    1.25: 'plate-1-25'
  };

  function calculateBarbellPlates(targetKg, barKg) {
    const bar = Math.max(0, Number(barKg) || 20);
    const target = Math.max(bar, Number(targetKg) || bar);
    const perSideTarget = (target - bar) / 2;
    let rem = perSideTarget;
    const perSide = [];
    const counts = Object.create(null);

    PLATE_DENOMS.forEach(function (w) {
      while (rem + 1e-6 >= w) {
        perSide.push(w);
        counts[w] = (counts[w] || 0) + 1;
        rem = Math.round((rem - w) * 100) / 100;
      }
    });

    const perSideSum = perSide.reduce(function (s, x) { return s + x; }, 0);
    const actualTotal = safeRound1(bar + perSideSum * 2);
    const summaryParts = [];
    PLATE_DENOMS.forEach(function (w) {
      if (counts[w]) summaryParts.push(w + 'kg × ' + counts[w]);
    });

    return {
      targetKg: target,
      barKg: bar,
      perSide: perSide,
      perSideWeight: safeRound1(perSideSum),
      actualTotal: actualTotal,
      remainderPerSide: safeRound1(rem),
      summaryText: summaryParts.length ? summaryParts.join(' + ') : '仅空杆（无需挂片）'
    };
  }

  function generateWarmupRamp(workingKg, barKg) {
    const bar = Math.max(5, Number(barKg) || 20);
    const work = Math.max(bar, Number(workingKg) || 60);
    const roundTo2_5 = function (val) {
      return Math.max(bar, Math.round(val / 2.5) * 2.5);
    };
    const steps = [{ label: '热身第1组（空杆）', weight: bar, reps: 12, restSec: 45 }];
    if (work >= bar + 15) {
      const w50 = roundTo2_5(work * 0.5);
      if (w50 > bar) steps.push({ label: '热身第2组 (~50%)', weight: w50, reps: 8, restSec: 60 });
    }
    if (work >= bar + 25) {
      const w70 = roundTo2_5(work * 0.7);
      if (w70 > steps[steps.length - 1].weight) steps.push({ label: '热身第3组 (~70%)', weight: w70, reps: 5, restSec: 75 });
    }
    if (work >= bar + 40) {
      const w85 = roundTo2_5(work * 0.85);
      if (w85 > steps[steps.length - 1].weight && w85 < work) steps.push({ label: '神经激活 (~85%)', weight: w85, reps: 2, restSec: 90 });
    }
    steps.push({ label: '正式工作组 (100%)', weight: safeRound1(work), reps: 8, restSec: 120, isWorking: true });
    return steps;
  }

  function renderBarbellToolModalBody(barbellState, exerciseName) {
    const st = barbellState || { targetKg: 60, barKg: 20, exIdx: -1 };
    const calc = calculateBarbellPlates(st.targetKg, st.barKg);
    const ramp = generateWarmupRamp(calc.actualTotal, calc.barKg);
    const discsHtml = calc.perSide.map(function (w) {
      const cls = PLATE_CLASS_MAP[w] || 'plate-5';
      return '<div class="plate-disc ' + cls + '">' + w + '</div>';
    }).join('');

    return (
      '<div class="space-y-3" id="barbell-tool-root">' +
        (exerciseName ? '<div class="fs-13 fw-600 text-primary">当前关联动作：' + safeEscape(exerciseName) + '</div>' : '') +
        '<div class="grid grid-2" style="gap:10px;align-items:end;">' +
          '<div class="form-group">' +
            '<label class="form-label" for="barbell-target-kg">目标总重量 (kg，含杠铃杆)</label>' +
            '<input id="barbell-target-kg" type="number" min="10" max="400" step="2.5" class="input tabular" value="' + calc.targetKg + '"/>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">杠铃杆规格</label>' +
            '<div class="pill-row">' +
              [20, 15, 10].map(function (bk) {
                const lbl = bk === 20 ? '20kg 标准杆' : (bk === 15 ? '15kg 女子杆' : '10kg 曲杆/史密斯');
                return '<button type="button" class="pill' + (calc.barKg === bk ? ' active' : '') + '" data-barbell-preset="' + bk + '">' + lbl + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="plate-bar-wrap" aria-label="单边杠铃配片示意图">' +
          '<div class="plate-shaft"></div>' +
          '<div class="plate-collar"></div>' +
          (discsHtml || '<span class="fs-12 text-muted" style="padding:0 12px;">空杆无配片</span>') +
          '<div class="plate-sleeve"></div>' +
        '</div>' +

        '<div class="card" style="background:var(--secondary);padding:10px 12px;">' +
          '<div class="fs-13 fw-600">单边挂片：<span class="text-primary">' + safeEscape(calc.summaryText) + '</span></div>' +
          '<div class="fs-12 text-muted mt-1 tabular">每边合计 ' + calc.perSideWeight + ' kg + 杠重 ' + calc.barKg + ' kg = 实际总重 <strong>' + calc.actualTotal + ' kg</strong>' + (calc.remainderPerSide > 0 ? ('（最细片 1.25kg 无法整除，误差约 ' + safeRound1(calc.remainderPerSide * 2) + ' kg）') : '') + '</div>' +
        '</div>' +

        '<div class="card" style="padding:12px;">' +
          '<div class="flex items-center justify-between gap-2 mb-2">' +
            '<div class="fs-13 fw-600">渐进热身递增组建议（基于 ' + calc.actualTotal + ' kg）</div>' +
            (st.exIdx >= 0 ? '<button type="button" class="btn btn-xs btn-primary" id="btn-apply-barbell-warmup">+ 插入热身组到当前动作</button>' : '') +
          '</div>' +
          '<div class="table-wrap"><table><thead><tr><th>阶段</th><th>配重 (kg)</th><th>单边挂片</th><th>建议次数</th></tr></thead><tbody>' +
            ramp.map(function (r) {
              const rp = calculateBarbellPlates(r.weight, calc.barKg);
              return '<tr style="' + (r.isWorking ? 'background:var(--accent);font-weight:600;' : '') + '">' +
                '<td>' + safeEscape(r.label) + '</td>' +
                '<td class="tabular fw-600">' + r.weight + ' kg</td>' +
                '<td class="fs-12 text-muted">' + safeEscape(rp.summaryText) + '</td>' +
                '<td class="tabular">' + r.reps + ' 次</td>' +
              '</tr>';
            }).join('') +
          '</tbody></table></div>' +
        '</div>' +
      '</div>'
    );
  }

  // ------------------------------------------------------------------
  // 7. Cardio 4-Week Trend & Distribution SVG
  // ------------------------------------------------------------------
  function renderCardioTrendSvg(workouts, weeklyGoalMin, helpers) {
    const today = helpers.getLocalDateStr();
    const todayIdx = helpers.getWeekdayIndex(today);
    const thisMon = helpers.addDaysStr(today, -todayIdx);

    const weeks = [];
    for (let w = 3; w >= 0; w--) {
      const start = helpers.addDaysStr(thisMon, -w * 7);
      const end = helpers.addDaysStr(start, 6);
      let mins = 0;
      let kcal = 0;
      (workouts || []).forEach(function (wk) {
        if (wk.date < start || wk.date > end) return;
        (wk.cardio || []).forEach(function (c) {
          mins += Number(c.minutes) || 0;
          kcal += Number(c.kcal) || 0;
        });
      });
      weeks.push({ label: w === 0 ? '本周' : ('前' + w + '周'), range: start.slice(5), mins: mins, kcal: kcal });
    }

    const goal = Math.max(30, Number(weeklyGoalMin) || 150);
    const maxMin = Math.max(goal * 1.15, Math.max.apply(null, weeks.map(function (x) { return x.mins; })) * 1.15, 60);
    const W = 460, H = 160, padL = 42, padR = 16, padT = 18, padB = 30;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const yFor = function (v) { return padT + innerH - (v / maxMin) * innerH; };
    const goalY = yFor(goal);

    let bars = '';
    const slotW = innerW / 4;
    weeks.forEach(function (wk, i) {
      const bw = 38;
      const x = padL + i * slotW + (slotW - bw) / 2;
      const y = yFor(wk.mins);
      const h = Math.max(2, padT + innerH - y);
      const fill = wk.mins >= goal ? 'var(--success)' : 'var(--chart-4)';
      bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw + '" height="' + h.toFixed(1) + '" rx="6" fill="' + fill + '" fill-opacity="0.88"><title>' + wk.label + '（' + wk.range + '）：' + wk.mins + '分钟 / ' + wk.kcal + 'kcal</title></rect>';
      bars += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + Math.max(12, y - 4).toFixed(1) + '" text-anchor="middle" fill="var(--foreground)" font-size="12" font-weight="600">' + wk.mins + '分</text>';
      bars += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + wk.label + '</text>';
    });

    const svg =
      '<svg class="svg-chart" style="max-width:460px;" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="近4周有氧时长趋势图">' +
        '<line x1="' + padL + '" y1="' + (padT + innerH) + '" x2="' + (W - padR) + '" y2="' + (padT + innerH) + '" stroke="var(--card-border)"/>' +
        '<line x1="' + padL + '" y1="' + goalY.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + goalY.toFixed(1) + '" stroke="var(--warning)" stroke-dasharray="4 4" stroke-width="1.5"/>' +
        '<text x="' + (padL - 4) + '" y="' + (goalY + 4).toFixed(1) + '" text-anchor="end" fill="var(--warning)" font-size="12">' + goal + '</text>' +
        bars +
      '</svg>';

    // Sport distribution over last 28 days
    const cutoff28 = helpers.addDaysStr(today, -27);
    const bySport = Object.create(null);
    let total28 = 0;
    (workouts || []).forEach(function (wk) {
      if (wk.date < cutoff28 || wk.date > today) return;
      (wk.cardio || []).forEach(function (c) {
        const m = Number(c.minutes) || 0;
        if (m <= 0) return;
        const nm = c.name || '有氧运动';
        bySport[nm] = (bySport[nm] || 0) + m;
        total28 += m;
      });
    });
    const distArr = Object.keys(bySport).map(function (k) { return { name: k, mins: bySport[k] }; }).sort(function (a, b) { return b.mins - a.mins; });
    const distHtml = distArr.length === 0
      ? '<div class="fs-12 text-muted">近 28 天暂无有氧或球类分布数据。</div>'
      : '<div class="space-y-2">' + distArr.slice(0, 5).map(function (item) {
          const pct = Math.round((item.mins / Math.max(1, total28)) * 100);
          return '<div><div class="flex justify-between fs-12 tabular"><span>' + safeEscape(item.name) + '</span><span>' + item.mins + ' 分钟 (' + pct + '%)</span></div><div class="progress-track mt-1"><div class="progress-fill" style="width:' + pct + '%;background:var(--chart-4)"></div></div></div>';
        }).join('') + '</div>';

    return { svg: svg, distHtml: distHtml, thisWeekMin: weeks[3].mins, weeks: weeks };
  }

  // ------------------------------------------------------------------
  // 8. Master Insights & Recovery Tab Renderer
  // ------------------------------------------------------------------
  function renderInsightsTab(ctx) {
    const { appState, uiState, getLocalDateStr, addDaysStr } = ctx;
    ensureExtendedState(appState);
    const sub = uiState.insightsSub || 'review';
    const reviewDays = uiState.reviewDays === 30 ? 30 : 7;
    const today = getLocalDateStr();

    const readinessInfo = computeMuscleRecoveryAndReadiness(ctx);
    const habitsCfg = appState.habitConfig || [];
    const todayChecked = (appState.habitChecks && appState.habitChecks[today]) || [];
    const doneHabitCount = habitsCfg.filter(function (h) { return todayChecked.indexOf(h.id) !== -1; }).length;
    const activeInjuries = (appState.injuryLogs || []).filter(function (x) { return x.status !== 'recovered'; });

    const bannerHtml =
      '<div class="card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">科学复盘、恢复准备度与个人状态中心</h3>' +
            '<p class="card-sub">打通训练容量、有氧/球类负荷、睡眠、体态、补剂打卡与关节健康的全维管理</p>' +
          '</div>' +
          '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="body">📸 身材进度照对比墙 →</button>' +
        '</div>' +
        '<div class="grid grid-4 kpi-grid-2" style="gap:10px;">' +
          '<div style="padding:10px 12px;border-radius:10px;background:var(--secondary);">' +
            '<div class="fs-12 text-muted">今日训练准备度</div>' +
            '<div class="fs-24 fw-700 tabular mt-1">' + readinessInfo.readiness + ' <span class="fs-12 fw-600 text-muted">/ 100</span></div>' +
            '<div class="mt-1"><span class="badge ' + readinessInfo.tierBadge + '">' + safeEscape(readinessInfo.readinessTier.split(' · ')[0]) + '</span></div>' +
          '</div>' +
          '<div style="padding:10px 12px;border-radius:10px;background:var(--secondary);">' +
            '<div class="fs-12 text-muted">肌群平均恢复</div>' +
            '<div class="fs-24 fw-700 tabular mt-1">' + readinessInfo.avgMuscleRecovery + '%</div>' +
            '<div class="fs-12 text-muted mt-1">' + safeEscape(readinessInfo.sleepDetail) + '</div>' +
          '</div>' +
          '<div style="padding:10px 12px;border-radius:10px;background:var(--secondary);">' +
            '<div class="fs-12 text-muted">今日补剂与微习惯</div>' +
            '<div class="fs-24 fw-700 tabular mt-1">' + doneHabitCount + ' <span class="fs-12 fw-600 text-muted">/ ' + habitsCfg.length + ' 项</span></div>' +
            '<div class="progress-track mt-1"><div class="progress-fill" style="width:' + Math.round((doneHabitCount / Math.max(1, habitsCfg.length)) * 100) + '%;background:var(--primary)"></div></div>' +
          '</div>' +
          '<div style="padding:10px 12px;border-radius:10px;background:var(--secondary);">' +
            '<div class="fs-12 text-muted">活跃关节不适提醒</div>' +
            '<div class="fs-24 fw-700 tabular mt-1">' + activeInjuries.length + ' <span class="fs-12 fw-600 text-muted">处</span></div>' +
            '<div class="fs-12 text-muted mt-1">' + (activeInjuries.length ? '训练打卡时将自动触发护关节提示' : '关节状态良好，保持充分热身') + '</div>' +
          '</div>' +
        '</div>' +

        '<div class="pill-row mt-3">' +
          '<button type="button" class="pill' + (sub === 'review' ? ' active' : '') + '" data-insights-sub="review">📊 周报与动态TDEE</button>' +
          '<button type="button" class="pill' + (sub === 'recovery' ? ' active' : '') + '" data-insights-sub="recovery">💪 肌群恢复与准备度</button>' +
          '<button type="button" class="pill' + (sub === 'habits' ? ' active' : '') + '" data-insights-sub="habits">💊 补剂与微习惯 (' + doneHabitCount + '/' + habitsCfg.length + ')</button>' +
          '<button type="button" class="pill' + (sub === 'injuries' ? ' active' : '') + '" data-insights-sub="injuries">🩹 伤痛与护关节日志 (' + activeInjuries.length + ')</button>' +
          '<button type="button" class="pill' + (sub === 'pr_wall' ? ' active' : '') + '" data-insights-sub="pr_wall">🏆 力量PR与等级</button>' +
        '</div>' +
      '</div>';

    let bodyHtml = '';
    if (sub === 'review') {
      const review = computePeriodReview(ctx, reviewDays);
      const adaptive = computeAdaptiveTDEE(ctx);
      const cur = review.current;
      const hmDays = uiState.heatmapDays === 364 ? 364 : 91;
      const heatmapHtml = (g.FitCraftPro && g.FitCraftPro.buildConsistencyHeatmapData && g.FitCraftPro.renderHeatmapCardHtml)
        ? g.FitCraftPro.renderHeatmapCardHtml(g.FitCraftPro.buildConsistencyHeatmapData(ctx, hmDays), hmDays)
        : '';
      bodyHtml =
        '<div class="space-y-4">' +
          '<div class="card">' +
            '<div class="card-header">' +
              '<div>' +
                '<h3 class="card-title">' + review.days + ' 天周期训练与营养复盘</h3>' +
                '<p class="card-sub">' + cur.startDate + ' 至 ' + cur.endDate + '</p>' +
              '</div>' +
              '<div class="flex flex-wrap gap-2 items-center">' +
                '<div class="pill-row">' +
                  '<button type="button" class="pill' + (reviewDays === 7 ? ' active' : '') + '" data-review-days="7">近 7 天周报</button>' +
                  '<button type="button" class="pill' + (reviewDays === 30 ? ' active' : '') + '" data-review-days="30">近 30 天月报</button>' +
                '</div>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-weekly-checkin">📋 30秒周检</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-share-card">🎴 战报卡片</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-print-report">🖨️ 打印/PDF月报</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-copy-period-report">复制文字战报</button>' +
                '<button type="button" class="btn btn-xs btn-primary" id="btn-gen-ai-coach-review"' + (uiState.aiReviewLoading ? ' disabled' : '') + '>' + (uiState.aiReviewLoading ? '生成中...' : '🤖 生成教练总结') + '</button>' +
              '</div>' +
            '</div>' +

            '<div class="grid grid-4" style="gap:10px;">' +
              '<div style="padding:10px 12px;border-radius:8px;background:var(--secondary);">' +
                '<div class="fs-12 text-muted">力量训练</div>' +
                '<div class="fs-20 fw-700 tabular mt-1">' + cur.strengthSessions + ' 次 · ' + cur.totalSets + ' 组</div>' +
                '<div class="fs-12 text-muted tabular">总容量 ' + cur.totalVolKg + ' kg' + (review.volPct !== null ? (' (' + (review.volDelta >= 0 ? '+' : '') + review.volPct + '%)') : '') + '</div>' +
              '</div>' +
              '<div style="padding:10px 12px;border-radius:8px;background:var(--secondary);">' +
                '<div class="fs-12 text-muted">有氧 / 球类</div>' +
                '<div class="fs-20 fw-700 tabular mt-1">' + cur.cardioMin + ' 分钟</div>' +
                '<div class="fs-12 text-muted tabular">' + cur.cardioSessions + ' 次 · -' + cur.cardioKcal + ' kcal</div>' +
              '</div>' +
              '<div style="padding:10px 12px;border-radius:8px;background:var(--secondary);">' +
                '<div class="fs-12 text-muted">饮食与蛋白达标</div>' +
                '<div class="fs-20 fw-700 tabular mt-1">' + cur.avgInKcal + ' kcal/日</div>' +
                '<div class="fs-12 text-muted tabular">蛋白均值 ' + cur.avgInP + 'g · 达标率 ' + cur.proteinHitPct + '%</div>' +
              '</div>' +
              '<div style="padding:10px 12px;border-radius:8px;background:var(--secondary);">' +
                '<div class="fs-12 text-muted">体重与睡眠</div>' +
                '<div class="fs-20 fw-700 tabular mt-1">' + (review.weightChange > 0 ? '+' : '') + review.weightChange + ' kg</div>' +
                '<div class="fs-12 text-muted tabular">均睡 ' + (cur.avgSleepHours || '--') + 'h · 欠睡 ' + cur.sleepDebt + 'h</div>' +
              '</div>' +
            '</div>' +

            '<div class="grid grid-2 mt-3" style="gap:12px;">' +
              '<div class="card" style="background:var(--secondary);padding:12px;">' +
                '<div class="fw-600 fs-13 text-success mb-1">✅ 本周期亮点</div>' +
                '<ul class="fs-12" style="margin:0;padding-left:18px;line-height:1.7;">' +
                  review.highlights.map(function (x) { return '<li>' + safeEscape(x) + '</li>'; }).join('') +
                '</ul>' +
              '</div>' +
              '<div class="card" style="background:var(--secondary);padding:12px;">' +
                '<div class="fw-600 fs-13 text-warning mb-1">🎯 优化建议</div>' +
                '<ul class="fs-12" style="margin:0;padding-left:18px;line-height:1.7;">' +
                  (review.improvements.length
                    ? review.improvements.map(function (x) { return '<li>' + safeEscape(x) + '</li>'; }).join('')
                    : '<li>各维度表现非常均衡，下周期继续保持稳步渐进！</li>') +
                '</ul>' +
              '</div>' +
            '</div>' +

            (uiState.aiReviewText
              ? '<div class="card mt-3" style="background:var(--accent);padding:12px;white-space:pre-line;"><div class="fs-13" style="line-height:1.6;">' + safeEscape(uiState.aiReviewText) + '</div></div>'
              : '') +
          '</div>' +

          heatmapHtml +

          // Adaptive TDEE Calibration Card
          '<div class="card" id="adaptive-tdee-card">' +
            '<div class="card-header">' +
              '<div>' +
                '<h3 class="card-title">⚖️ 动态热量校准引擎（EWMA 趋势反推 TDEE）</h3>' +
                '<p class="card-sub">依据近 28 天摄入与 EWMA 指数平滑体重趋势（1 kg ≈ 7700 kcal）动态反推，含置信度阻尼防水分波动误判</p>' +
              '</div>' +
              '<span class="badge ' + (adaptive.enoughData ? 'badge-primary' : '') + '">' + safeEscape(adaptive.statusLabel) + '</span>' +
            '</div>' +
            '<div class="grid grid-3" style="gap:10px;">' +
              '<div style="padding:10px 12px;border-radius:8px;background:var(--secondary);"><div class="fs-12 text-muted">静态公式 TDEE</div><div class="fs-20 fw-700 tabular">' + adaptive.staticTdee + ' kcal</div></div>' +
              '<div style="padding:10px 12px;border-radius:8px;background:var(--secondary);"><div class="fs-12 text-muted">反推真实 TDEE</div><div class="fs-20 fw-700 tabular text-primary">' + adaptive.observedTdee + ' kcal</div><div class="fs-12 text-muted">样本：' + adaptive.intakeDays + '天饮食 / ' + adaptive.weightPoints + '次体重' + (adaptive.confidenceScore ? (' · 置信 ' + adaptive.confidenceScore + '%') : '') + '</div></div>' +
              '<div style="padding:10px 12px;border-radius:8px;background:var(--secondary);"><div class="fs-12 text-muted">当前应用校准值</div><div class="fs-20 fw-700 tabular">' + (adaptive.currentOffset >= 0 ? '+' : '') + adaptive.currentOffset + ' kcal</div><div class="fs-12 text-muted">推荐偏移：' + (adaptive.suggestedOffset >= 0 ? '+' : '') + adaptive.suggestedOffset + ' kcal</div></div>' +
            '</div>' +
            '<div class="fs-13 mt-3" style="line-height:1.6;">' + safeEscape(adaptive.recommendation) + '</div>' +
            '<div class="flex flex-wrap gap-2 mt-3">' +
              (adaptive.enoughData && adaptive.suggestedOffset !== adaptive.currentOffset
                ? '<button type="button" class="btn btn-sm btn-primary" id="btn-apply-adaptive-offset" data-offset="' + adaptive.suggestedOffset + '">一键采纳推荐校准（' + (adaptive.suggestedOffset >= 0 ? '+' : '') + adaptive.suggestedOffset + ' kcal）</button>'
                : '') +
              (adaptive.currentOffset !== 0
                ? '<button type="button" class="btn btn-sm btn-secondary" id="btn-reset-adaptive-offset">重置回静态公式 (0 kcal)</button>'
                : '') +
            '</div>' +
          '</div>' +
          ((g.FitCraftSuite && g.FitCraftSuite.computeGoalForecastAndPlateau && g.FitCraftSuite.renderGoalForecastCardHtml)
            ? g.FitCraftSuite.renderGoalForecastCardHtml(g.FitCraftSuite.computeGoalForecastAndPlateau(ctx, adaptive))
            : '') +
          ((g.FitCraftPostureAnatomy && g.FitCraftPostureAnatomy.renderReviewAnatomySummaryHtml)
            ? g.FitCraftPostureAnatomy.renderReviewAnatomySummaryHtml(ctx, reviewDays)
            : '') +
        '</div>';
    } else if (sub === 'recovery') {
      const volMrvHtml = (g.FitCraftFP && g.FitCraftFP.computeEffectiveMuscleVolume && g.FitCraftFP.renderVolumeMrvCardHtml)
        ? g.FitCraftFP.renderVolumeMrvCardHtml(g.FitCraftFP.computeEffectiveMuscleVolume(ctx.appState.workouts, ctx.EXERCISE_MAP, ctx.getLocalDateStr(), ctx.addDaysStr))
        : '';
      const anatomyStatsHtml = (g.FitCraftPostureAnatomy && g.FitCraftPostureAnatomy.renderPeriodAnatomyStatsCardHtml)
        ? g.FitCraftPostureAnatomy.renderPeriodAnatomyStatsCardHtml(ctx)
        : '';
      bodyHtml =
        '<div class="split-layout">' +
          '<div class="card">' +
            '<div class="card-header">' +
              '<div><h3 class="card-title">肌群疲劳恢复度人体图</h3><p class="card-sub">综合近 4 天力量组数/RPE、球类与跑跳有氧冲击自动衰减计算</p></div>' +
              '<span class="badge ' + readinessInfo.tierBadge + '">综合准备度 ' + readinessInfo.readiness + ' 分</span>' +
            '</div>' +
            renderRecoveryBodySvg(readinessInfo.muscles) +
            '<div class="flex flex-wrap gap-3 fs-12 text-muted mt-2" style="justify-content:center;">' +
              '<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#16a34a"></i> 80–100% 满血可冲</span>' +
              '<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#d97706"></i> 50–79% 恢复中</span>' +
              '<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#dc2626"></i> &lt;50% 高疲劳休整</span>' +
            '</div>' +
          '</div>' +

          '<div class="card">' +
            '<div class="card-header">' +
              '<div><h3 class="card-title">各部位恢复明细与今日训练处方</h3><p class="card-sub">' + safeEscape(readinessInfo.readinessTier) + '</p></div>' +
            '</div>' +
            '<div class="space-y-2 mb-3">' +
              readinessInfo.muscles.map(function (m) {
                return '<div>' +
                  '<div class="flex justify-between fs-12 tabular">' +
                    '<span class="fw-600">' + safeEscape(m.label) + (m.daysAgo !== undefined ? (' · ' + (m.daysAgo === 0 ? '今天练过' : (m.daysAgo + '天前练过'))) : '') + '</span>' +
                    '<span><strong>' + m.score + '%</strong> · ' + safeEscape(m.status) + '</span>' +
                  '</div>' +
                  '<div class="progress-track mt-1"><div class="progress-fill" style="width:' + m.score + '%;background:' + m.color + '"></div></div>' +
                '</div>';
              }).join('') +
            '</div>' +
            '<div class="card" style="background:var(--secondary);padding:12px;">' +
              '<div class="fw-600 fs-13 mb-1">💡 今日状态与减载建议</div>' +
              '<ul class="fs-12" style="margin:0;padding-left:18px;line-height:1.7;">' +
                readinessInfo.advice.map(function (a) { return '<li>' + safeEscape(a) + '</li>'; }).join('') +
              '</ul>' +
            '</div>' +
          '</div>' +
        '</div>' +
        volMrvHtml +
        anatomyStatsHtml;
    } else if (sub === 'habits') {
      const slotOrder = ['morning', 'pre_workout', 'post_workout', 'bedtime', 'anytime'];
      bodyHtml =
        '<div class="card">' +
          '<div class="card-header">' +
            '<div><h3 class="card-title">💊 补剂与日常微习惯清单（今日 ' + doneHabitCount + ' / ' + habitsCfg.length + '）</h3><p class="card-sub">支持肌酸、蛋白粉、维生素、体态矫正与泡沫轴拉伸等每天勾选打卡与连续天数统计</p></div>' +
            '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="posture">从体态评估同步矫正微习惯 →</button>' +
          '</div>' +
          '<div class="space-y-2 mb-4">' +
            (habitsCfg.length === 0
              ? '<div class="fs-13 text-muted" style="padding:18px;text-align:center;">暂无微习惯项目，请在下方添加。</div>'
              : habitsCfg.map(function (h) {
                  const checked = todayChecked.indexOf(h.id) !== -1;
                  const streak = computeHabitStreak(appState.habitChecks, h.id, today, addDaysStr);
                  return (
                    '<div class="flex items-center justify-between gap-2" style="padding:10px 12px;border-radius:10px;border:1px solid var(--card-border);background:' + (checked ? 'var(--accent)' : 'var(--secondary)') + ';">' +
                      '<button type="button" data-toggle-habit="' + safeEscape(h.id) + '" style="flex:1;text-align:left;border:none;background:transparent;cursor:pointer;display:flex;align-items:center;gap:10px;min-width:0;">' +
                        '<span class="fs-16">' + (checked ? '✅' : '⬜') + '</span>' +
                        '<div style="min-width:0;">' +
                          '<div class="fs-13 fw-600">' + safeEscape(h.name) + '</div>' +
                          '<div class="fs-12 text-muted">' + safeEscape(HABIT_SLOTS[h.slot] || '随时') + ' · 连续坚持 <strong class="tabular">' + streak + '</strong> 天</div>' +
                        '</div>' +
                      '</button>' +
                      '<button type="button" class="btn btn-xs btn-danger" data-del-habit="' + safeEscape(h.id) + '">移除</button>' +
                    '</div>'
                  );
                }).join('')) +
          '</div>' +

          '<div class="card" style="background:var(--secondary);padding:12px;">' +
            '<div class="fs-13 fw-600 mb-2">+ 新增自定义补剂 / 习惯项</div>' +
            '<div class="grid grid-3" style="gap:8px;align-items:end;">' +
              '<div class="form-group"><label class="form-label" for="new-habit-name">名称*</label><input id="new-habit-name" type="text" class="input input-sm" placeholder="如：电解质水 500ml / 靠墙站立 5 分钟"/></div>' +
              '<div class="form-group"><label class="form-label" for="new-habit-slot">执行时段</label>' +
                '<select id="new-habit-slot" class="select" style="padding:5px 8px;font-size:12px;">' +
                  slotOrder.map(function (sk) {
                    return '<option value="' + sk + '">' + HABIT_SLOTS[sk] + '</option>';
                  }).join('') +
                '</select>' +
              '</div>' +
              '<div><button type="button" class="btn btn-sm btn-primary" style="width:100%;" id="btn-add-habit">添加习惯</button></div>' +
            '</div>' +
          '</div>' +
        '</div>';
    } else if (sub === 'injuries') {
      const sortedInj = (appState.injuryLogs || []).slice().sort(function (a, b) {
        if (a.status !== b.status) return a.status === 'active' ? -1 : (b.status === 'active' ? 1 : 0);
        return (b.date || '').localeCompare(a.date || '');
      });
      bodyHtml =
        '<div class="split-layout">' +
          '<div class="card">' +
            '<div class="card-header"><div><h3 class="card-title">🩹 新增伤痛 / 不适部位记录</h3><p class="card-sub">记录后在「训练打卡」中若选中相关发力或球类动作，将自动弹出黄色护关节提醒</p></div></div>' +
            '<div class="space-y-3">' +
              '<div class="grid grid-2" style="gap:8px;">' +
                '<div class="form-group"><label class="form-label" for="inj-part">不适部位</label>' +
                  '<select id="inj-part" class="select">' +
                    Object.keys(INJURY_PARTS).map(function (pk) {
                      return '<option value="' + pk + '">' + INJURY_PARTS[pk].label + '</option>';
                    }).join('') +
                  '</select>' +
                '</div>' +
                '<div class="form-group"><label class="form-label" for="inj-severity">疼痛/不适等级 (1–10)</label><input id="inj-severity" type="number" min="1" max="10" value="4" class="input tabular"/></div>' +
              '</div>' +
              '<div class="grid grid-2" style="gap:8px;">' +
                '<div class="form-group"><label class="form-label" for="inj-date">记录日期</label><input id="inj-date" type="date" value="' + today + '" class="input tabular"/></div>' +
                '<div class="form-group"><label class="form-label" for="inj-trigger">诱发动作 / 场景</label><input id="inj-trigger" type="text" placeholder="如：卧推底端 / 气排球扣杀" class="input"/></div>' +
              '</div>' +
              '<div class="form-group"><label class="form-label" for="inj-note">缓解处理 / 备注</label><input id="inj-note" type="text" placeholder="如：佩戴护肘 + 控制离心降重10%" class="input"/></div>' +
              '<button type="button" class="btn btn-primary" id="btn-save-injury-log">保存关节记录</button>' +
            '</div>' +
          '</div>' +

          '<div class="card">' +
            '<div class="card-header"><div><h3 class="card-title">关节健康档案 (' + sortedInj.length + ' 条)</h3><p class="card-sub">标记为「已康复」后不再在训练中触发提醒</p></div></div>' +
            (sortedInj.length === 0
              ? '<div class="fs-13 text-muted" style="padding:24px;text-align:center;">暂无不适记录，继续保持科学热身与渐进负荷！</div>'
              : '<div class="space-y-2">' +
                  sortedInj.map(function (inj) {
                    const pMeta = INJURY_PARTS[inj.part] || { label: inj.part, cue: '' };
                    const isRec = inj.status === 'recovered';
                    return (
                      '<div class="card" style="padding:10px 12px;background:var(--secondary);">' +
                        '<div class="flex flex-wrap items-center justify-between gap-2">' +
                          '<div>' +
                            '<span class="badge ' + (isRec ? 'badge-success' : 'badge-warning') + '">' + (isRec ? '已康复' : ('不适 ' + inj.severity + '/10')) + '</span> ' +
                            '<strong class="fs-13">' + safeEscape(pMeta.label) + '</strong>' +
                            '<span class="fs-12 text-muted" style="margin-left:6px;">' + safeEscape(inj.date || '') + '</span>' +
                          '</div>' +
                          '<div class="flex gap-1">' +
                            '<button type="button" class="btn btn-xs btn-secondary" data-toggle-injury-status="' + safeEscape(inj.id) + '">' + (isRec ? '重新激活' : '标记已康复') + '</button>' +
                            '<button type="button" class="btn btn-xs btn-danger" data-del-injury="' + safeEscape(inj.id) + '">删</button>' +
                          '</div>' +
                        '</div>' +
                        (inj.trigger ? '<div class="fs-12 mt-1">诱发：' + safeEscape(inj.trigger) + '</div>' : '') +
                        (inj.note ? '<div class="fs-12 text-muted mt-1">处理：' + safeEscape(inj.note) + '</div>' : '') +
                      '</div>'
                    );
                  }).join('') +
                '</div>') +
          '</div>' +
        '</div>';
    } else if (sub === 'pr_wall') {
      bodyHtml = (g.FitCraftSuite && g.FitCraftSuite.computeStrengthStandards && g.FitCraftSuite.renderPrWallSubtabHtml)
        ? g.FitCraftSuite.renderPrWallSubtabHtml(g.FitCraftSuite.computeStrengthStandards(ctx), ctx.appState.profile)
        : '<div class="card fs-13 text-muted">力量 PR 模块加载中...</div>';
    }

    return '<div class="space-y-4">' + bannerHtml + bodyHtml + '</div>';
  }

  // ------------------------------------------------------------------
  // 9. Auto Weight Prescription Engine (Body Weight + Assessment)
  // ------------------------------------------------------------------
  const EXERCISE_WEIGHT_PROFILES = {
    // Barbell (10)
    barbell_bench_press: { ratio1RM: 1.05, min: 20, step: 2.5, bodyRegion: 'upper', unit: '杠铃总重' },
    incline_barbell_press: { ratio1RM: 0.90, min: 20, step: 2.5, bodyRegion: 'upper', unit: '杠铃总重' },
    barbell_row: { ratio1RM: 0.92, min: 20, step: 2.5, bodyRegion: 'upper', unit: '杠铃总重' },
    barbell_back_squat: { ratio1RM: 1.35, min: 20, step: 2.5, bodyRegion: 'lower', unit: '杠铃总重' },
    barbell_front_squat: { ratio1RM: 1.10, min: 20, step: 2.5, bodyRegion: 'lower', unit: '杠铃总重' },
    romanian_deadlift: { ratio1RM: 1.25, min: 20, step: 2.5, bodyRegion: 'lower', unit: '杠铃总重' },
    barbell_deadlift: { ratio1RM: 1.60, min: 20, step: 2.5, bodyRegion: 'lower', unit: '杠铃总重' },
    ohp_barbell: { ratio1RM: 0.68, min: 20, step: 2.5, bodyRegion: 'upper', unit: '杠铃总重' },
    ez_bar_curl: { ratio1RM: 0.48, min: 10, step: 2.5, bodyRegion: 'upper', unit: '曲杆总重' },
    incline_skull_crusher: { ratio1RM: 0.42, min: 10, step: 2.5, bodyRegion: 'upper', unit: '曲杆总重' },

    // Dumbbell (16)
    dumbbell_bench_press: { ratio1RM: 0.42, min: 4, bodyRegion: 'upper', unit: '单只哑铃' },
    incline_dumbbell_press: { ratio1RM: 0.38, min: 4, bodyRegion: 'upper', unit: '单只哑铃' },
    single_arm_db_row: { ratio1RM: 0.42, min: 4, bodyRegion: 'upper', unit: '单只哑铃' },
    wall_supported_db_row: { ratio1RM: 0.32, min: 4, bodyRegion: 'upper', unit: '单只哑铃' },
    goblet_squat: { ratio1RM: 0.46, min: 6, bodyRegion: 'lower', unit: '单只高脚杯哑铃' },
    db_romanian_deadlift: { ratio1RM: 0.38, min: 4, bodyRegion: 'lower', unit: '单只哑铃' },
    single_leg_rdl: { ratio1RM: 0.24, min: 4, bodyRegion: 'lower', unit: '单只哑铃' },
    bulgarian_split_squat: { ratio1RM: 0.28, min: 4, bodyRegion: 'lower', unit: '单只哑铃' },
    standing_calf_raise: { ratio1RM: 0.35, min: 4, bodyRegion: 'lower', unit: '单只哑铃' },
    db_shoulder_press: { ratio1RM: 0.31, min: 3, bodyRegion: 'upper', unit: '单只哑铃' },
    db_lateral_raise: { ratio1RM: 0.17, min: 2, bodyRegion: 'upper', unit: '单只哑铃' },
    single_arm_db_lateral_raise: { ratio1RM: 0.16, min: 2, bodyRegion: 'upper', unit: '单只哑铃' },
    reverse_db_fly: { ratio1RM: 0.16, min: 2, bodyRegion: 'upper', unit: '单只哑铃' },
    db_bicep_curl: { ratio1RM: 0.24, min: 2, bodyRegion: 'upper', unit: '单只哑铃' },
    hammer_curl: { ratio1RM: 0.26, min: 3, bodyRegion: 'upper', unit: '单只哑铃' },
    db_overhead_tricep: { ratio1RM: 0.30, min: 4, bodyRegion: 'upper', unit: '双手单只哑铃' },

    // Machine / Cable (24)
    cable_chest_fly: { ratio1RM: 0.30, min: 5, step: 2.5, bodyRegion: 'upper', unit: '单边绳索' },
    pec_deck_fly: { ratio1RM: 0.72, min: 10, step: 5, bodyRegion: 'upper', unit: '配重片' },
    chest_press_machine: { ratio1RM: 0.95, min: 15, step: 5, bodyRegion: 'upper', unit: '配重片' },
    shoulder_press_machine: { ratio1RM: 0.65, min: 10, step: 5, bodyRegion: 'upper', unit: '配重片' },
    lat_pulldown: { ratio1RM: 0.92, min: 15, step: 5, bodyRegion: 'upper', unit: '配重片' },
    neutral_grip_pulldown: { ratio1RM: 0.92, min: 15, step: 5, bodyRegion: 'upper', unit: '配重片' },
    underhand_lat_pulldown: { ratio1RM: 0.90, min: 15, step: 5, bodyRegion: 'upper', unit: '配重片' },
    single_arm_cable_pulldown: { ratio1RM: 0.44, min: 7.5, step: 2.5, bodyRegion: 'upper', unit: '单侧配重' },
    seated_cable_row: { ratio1RM: 0.88, min: 15, step: 5, bodyRegion: 'upper', unit: '配重片' },
    chest_supported_row_machine: { ratio1RM: 0.85, min: 15, step: 5, bodyRegion: 'upper', unit: '配重片' },
    single_arm_machine_row: { ratio1RM: 0.45, min: 10, step: 2.5, bodyRegion: 'upper', unit: '单侧配重' },
    flared_elbow_row: { ratio1RM: 0.68, min: 10, step: 2.5, bodyRegion: 'upper', unit: '配重片' },
    face_pull: { ratio1RM: 0.36, min: 5, step: 2.5, bodyRegion: 'upper', unit: '绳索配重' },
    leg_press: { ratio1RM: 2.30, min: 20, step: 5, bodyRegion: 'lower', unit: '倒蹬总重' },
    hack_squat_machine: { ratio1RM: 1.40, min: 20, step: 5, bodyRegion: 'lower', unit: '哈克配重' },
    leg_extension_machine: { ratio1RM: 0.85, min: 10, step: 5, bodyRegion: 'lower', unit: '配重片' },
    seated_leg_curl_machine: { ratio1RM: 0.72, min: 10, step: 5, bodyRegion: 'lower', unit: '配重片' },
    cable_lateral_raise: { ratio1RM: 0.14, min: 2.5, step: 2.5, bodyRegion: 'upper', unit: '单侧绳索' },
    cable_y_lateral_raise: { ratio1RM: 0.13, min: 2.5, step: 2.5, bodyRegion: 'upper', unit: '单侧绳索' },
    tricep_rope_pushdown: { ratio1RM: 0.48, min: 5, step: 2.5, bodyRegion: 'upper', unit: '绳索配重' },
    cable_bar_pushdown: { ratio1RM: 0.52, min: 5, step: 2.5, bodyRegion: 'upper', unit: '绳索配重' },
    cable_bicep_curl: { ratio1RM: 0.45, min: 5, step: 2.5, bodyRegion: 'upper', unit: '绳索配重' },
    seated_cable_bicep_curl: { ratio1RM: 0.36, min: 5, step: 2.5, bodyRegion: 'upper', unit: '绳索配重' },
    cable_crunch: { ratio1RM: 0.65, min: 10, step: 2.5, bodyRegion: 'upper', unit: '绳索配重' }
  };

  const SPINAL_LOAD_EX_IDS = new Set([
    'barbell_back_squat', 'barbell_front_squat', 'barbell_deadlift',
    'romanian_deadlift', 'ohp_barbell', 'barbell_row'
  ]);

  const STRENGTH_GROUPS = [
    { id: 'push', label: '胸·水平推', short: '胸推', anchorId: 'barbell_bench_press', hint: '卧推 / 夹胸 / 臂屈伸' },
    { id: 'ohp', label: '肩·垂直推', short: '推肩', anchorId: 'ohp_barbell', hint: '推肩 / 侧平举' },
    { id: 'pull', label: '背·拉', short: '背拉', anchorId: 'lat_pulldown', hint: '下拉 / 划船 / 后束 / 弯举' },
    { id: 'squat', label: '腿·蹲', short: '腿蹲', anchorId: 'barbell_back_squat', hint: '深蹲 / 倒蹬 / 腿屈伸 / 提踵' },
    { id: 'hinge', label: '髋·后链', short: '后链', anchorId: 'barbell_deadlift', hint: '硬拉 / RDL / 腿弯举' }
  ];
  const STRENGTH_GROUP_MAP = Object.create(null);
  STRENGTH_GROUPS.forEach(function (gItem) { STRENGTH_GROUP_MAP[gItem.id] = gItem; });

  function getStrengthGroup(ex) {
    if (!ex) return 'other';
    const id = String(ex.id || '');
    const nm = String(ex.name || '');
    if (ex.muscle === 'chest') return 'push';
    if (ex.muscle === 'back') return 'pull';
    if (ex.muscle === 'legs') {
      if (ex.pattern === 'hinge' || /deadlift|rdl|curl|thrust|硬拉|弯举|臀推/i.test(id + nm)) return 'hinge';
      return 'squat';
    }
    if (ex.muscle === 'shoulders') {
      if (/reverse|rear|face_pull|后束|面拉/i.test(id + nm)) return 'pull';
      return 'ohp';
    }
    if (ex.muscle === 'arms') {
      if (/tricep|pushdown|skull|overhead_tricep|dip|三头|下压|臂屈伸|碎颅/i.test(id + nm)) return 'push';
      return 'pull';
    }
    if (ex.muscle === 'core') return 'core';
    return 'other';
  }

  function normalizeStrengthCalibsMap(appState, EXERCISE_MAP) {
    const out = Object.create(null);
    if (!appState || typeof appState !== 'object') return out;
    const rawMap = appState.strengthCalibs;
    if (rawMap && typeof rawMap === 'object') {
      Object.keys(rawMap).forEach(function (k) {
        const c = rawMap[k];
        if (!c || !c.exerciseId || !(Number(c.est1RM) > 0)) return;
        const ex = EXERCISE_MAP && EXERCISE_MAP[c.exerciseId];
        out[c.exerciseId] = {
          exerciseId: String(c.exerciseId),
          group: c.group || getStrengthGroup(ex),
          weight: Number(c.weight) || 0,
          reps: Math.max(1, Math.round(Number(c.reps) || 1)),
          est1RM: safeRound1(Number(c.est1RM)),
          updatedAt: Number(c.updatedAt) || 0
        };
      });
    }
    // Backward compatibility with legacy single strengthCalib
    const leg = appState.strengthCalib;
    if (leg && leg.exerciseId && Number(leg.est1RM) > 0 && !out[leg.exerciseId]) {
      const exL = EXERCISE_MAP && EXERCISE_MAP[leg.exerciseId];
      out[leg.exerciseId] = {
        exerciseId: String(leg.exerciseId),
        group: getStrengthGroup(exL),
        weight: Number(leg.weight) || 0,
        reps: Math.max(1, Math.round(Number(leg.reps) || 1)),
        est1RM: safeRound1(Number(leg.est1RM)),
        updatedAt: Number(leg.updatedAt) || 0
      };
    }
    return out;
  }

  function pickGroupAnchorCalib(calibsMap, groupId, EXERCISE_MAP) {
    if (!calibsMap || !groupId) return null;
    let best = null;
    Object.keys(calibsMap).forEach(function (exId) {
      const c = calibsMap[exId];
      if (!c || !(c.est1RM > 0)) return;
      const ex = EXERCISE_MAP && EXERCISE_MAP[exId];
      const grp = c.group || getStrengthGroup(ex);
      if (grp !== groupId) return;
      const isComp = ex && ex.pattern !== 'isolation' && ex.muscle !== 'arms' ? 1 : 0;
      const bestComp = best && EXERCISE_MAP && EXERCISE_MAP[best.exerciseId] && EXERCISE_MAP[best.exerciseId].pattern !== 'isolation' && EXERCISE_MAP[best.exerciseId].muscle !== 'arms' ? 1 : 0;
      if (!best || (isComp > bestComp) || (isComp === bestComp && (c.updatedAt || 0) >= (best.updatedAt || 0))) {
        best = c;
      }
    });
    return best;
  }

  function extractStrengthCalibsFromHistory(appState, EXERCISE_MAP, CalcEngine) {
    const bestByGroup = Object.create(null);
    if (!appState || !CalcEngine) return bestByGroup;
    (appState.workouts || []).forEach(function (w) {
      if (!w || String(w.id || '').indexOf('demo_w_') === 0) return;
      (w.exercises || []).forEach(function (item) {
        const ex = EXERCISE_MAP && EXERCISE_MAP[item.exerciseId];
        if (!ex) return;
        const prof = getExerciseWeightProfile(ex);
        if (prof.isBodyweight) return;
        const grp = getStrengthGroup(ex);
        if (!STRENGTH_GROUP_MAP[grp]) return;
        const isComp = ex.pattern !== 'isolation' && ex.muscle !== 'arms' ? 1 : 0;
        (item.sets || []).forEach(function (s) {
          if (!s.done || s.setType === 'warmup' || s.setType === 'drop') return;
          const wt = Number(s.weight) || 0;
          const rp = Number(s.reps) || 0;
          if (wt <= 0 || rp <= 0) return;
          const est = CalcEngine.estimate1RM(wt, rp).avg;
          if (!(est > 0)) return;
          const cur = bestByGroup[grp];
          const curComp = cur ? cur._isComp : -1;
          if (!cur || isComp > curComp || (isComp === curComp && est > cur.est1RM)) {
            bestByGroup[grp] = {
              exerciseId: ex.id,
              group: grp,
              weight: wt,
              reps: rp,
              est1RM: safeRound1(est),
              updatedAt: Date.now(),
              _isComp: isComp
            };
          }
        });
      });
    });
    const result = Object.create(null);
    Object.keys(bestByGroup).forEach(function (grp) {
      const r = bestByGroup[grp];
      delete r._isComp;
      result[r.exerciseId] = r;
    });
    return result;
  }

  function getExerciseWeightProfile(ex) {
    if (!ex || ex.equipment === 'bodyweight' || ex.equipment === 'cardio_eq' ||
        ex.muscle === 'warmup' || ex.muscle === 'stretch' || ex.muscle === 'cardio') {
      return { isBodyweight: true, unit: '徒手/自重' };
    }
    if (EXERCISE_WEIGHT_PROFILES[ex.id]) {
      return Object.assign({ isBodyweight: false }, EXERCISE_WEIGHT_PROFILES[ex.id]);
    }
    const isLower = ex.muscle === 'legs';
    if (ex.equipment === 'barbell') {
      return { isBodyweight: false, ratio1RM: isLower ? 1.2 : 0.85, min: 20, step: 2.5, bodyRegion: isLower ? 'lower' : 'upper', unit: '杠铃总重' };
    }
    if (ex.equipment === 'dumbbell') {
      return { isBodyweight: false, ratio1RM: isLower ? 0.35 : 0.28, min: 3, bodyRegion: isLower ? 'lower' : 'upper', unit: '单只哑铃' };
    }
    return { isBodyweight: false, ratio1RM: isLower ? 0.90 : 0.65, min: 10, step: 5, bodyRegion: isLower ? 'lower' : 'upper', unit: '配重片' };
  }

  function roundToGymIncrement(rawKg, equip, minKg, stepOverride) {
    const floor = Number(minKg) || (equip === 'barbell' ? 20 : (equip === 'dumbbell' ? 2 : 5));
    const val = Math.max(floor, Number(rawKg) || floor);
    let step = stepOverride;
    if (!step) {
      if (equip === 'barbell') step = 2.5;
      else if (equip === 'dumbbell') step = val < 10 ? 1 : 2;
      else step = val < 30 ? 2.5 : 5;
    }
    const rounded = Math.round(val / step) * step;
    return Math.max(floor, Math.round(rounded * 100) / 100);
  }

  function computeAssessmentWeightContext(ctx) {
    const appState = ctx.appState || {};
    const uiState = ctx.uiState || {};
    const prof = appState.profile || {};
    const logs = (appState.bodyLogs || []).slice().sort(function (a, b) {
      return (b.date || '').localeCompare(a.date || '');
    });
    const latestBody = logs.find(function (b) { return Number(b.weight) > 20; }) || null;
    const latestBfLog = logs.find(function (b) { return Number(b.bodyFat) >= 5 && Number(b.bodyFat) <= 55; }) || null;

    const rawWeight = Number(prof.weight) || (latestBody ? Number(latestBody.weight) : 70) || 70;
    const weightKg = safeClamp(safeRound1(rawWeight), 30, 250);
    const gender = prof.gender === 'female' ? 'female' : 'male';
    const heightCm = Number(prof.height) || 0;
    const age = Number(prof.age) || 28;
    const goal = prof.goal || 'recomp';
    const level = (appState.matcherPrefs && appState.matcherPrefs.level) || 'intermediate';

    const rawBf = Number(prof.bodyFat) || (latestBfLog ? Number(latestBfLog.bodyFat) : 0);
    const hasBf = isFinite(rawBf) && rawBf >= 5 && rawBf <= 55;
    const bf = hasBf ? safeRound1(rawBf) : null;

    const refBf = gender === 'female' ? 0.25 : 0.18;
    let effWeight = weightKg;
    if (bf !== null) {
      const lbm = weightKg * (1 - bf / 100);
      effWeight = safeClamp(lbm / (1 - refBf), weightKg * 0.68, weightKg * 1.12);
    } else if (heightCm >= 130 && heightCm <= 220) {
      const hM = heightCm / 100;
      const bmi = weightKg / (hM * hM);
      if (bmi > 28) {
        const refCapWt = 28 * hM * hM;
        effWeight = refCapWt + (weightKg - refCapWt) * 0.35;
      }
    }

    const genderUpperFactor = gender === 'female' ? 0.62 : 1.0;
    const genderLowerFactor = gender === 'female' ? 0.75 : 1.0;
    const levelMap = {
      beginner: { factor: 0.65, label: '新手' },
      intermediate: { factor: 1.0, label: '中级' },
      advanced: { factor: 1.30, label: '进阶' }
    };
    const lvlInfo = levelMap[level] || levelMap.intermediate;

    let ageFactor = 1.0;
    if (age < 18) ageFactor = 0.85;
    else if (age >= 65) ageFactor = 0.75;
    else if (age >= 55) ageFactor = 0.84;
    else if (age >= 45) ageFactor = 0.92;

    const goalFactor = goal === 'std_cut' ? 0.95 : 1.0;

    const postureSorted = (appState.postureLogs || []).slice().sort(function (a, b) {
      return (b.date || '').localeCompare(a.date || '');
    });
    const latestPosture = postureSorted[0] || null;
    const postureChecks = (uiState.posture && uiState.posture.selfChecks) ||
      (latestPosture && latestPosture.selfChecks) || {};

    const readinessInfo = computeMuscleRecoveryAndReadiness(ctx);
    const muscleScoreMap = Object.create(null);
    (readinessInfo.muscles || []).forEach(function (m) {
      muscleScoreMap[m.id] = m.score;
    });

    const strengthCalibs = normalizeStrengthCalibsMap(appState, ctx.EXERCISE_MAP);
    const calibratedGroups = STRENGTH_GROUPS.filter(function (gr) { return Boolean(pickGroupAnchorCalib(strengthCalibs, gr.id, ctx.EXERCISE_MAP)); });

    const summaryParts = [
      '体重 ' + weightKg + 'kg',
      gender === 'female' ? '女性' : '男性',
      bf !== null ? ('体脂 ' + bf + '%') : (heightCm ? ('身高 ' + heightCm + 'cm') : '默认体成分'),
      lvlInfo.label + '水平',
      '准备度 ' + readinessInfo.readiness + '分'
    ];
    if (calibratedGroups.length > 0) {
      summaryParts.push('已校准 ' + calibratedGroups.length + '/5 条动作链');
    }

    return {
      weightKg: weightKg,
      strengthCalibs: strengthCalibs,
      calibratedGroups: calibratedGroups.map(function (gr) { return gr.id; }),
      effWeight: safeRound1(effWeight),
      gender: gender,
      heightCm: heightCm,
      age: age,
      bf: bf,
      goal: goal,
      level: level,
      levelLabel: lvlInfo.label,
      levelFactor: lvlInfo.factor,
      genderUpperFactor: genderUpperFactor,
      genderLowerFactor: genderLowerFactor,
      ageFactor: ageFactor,
      goalFactor: goalFactor,
      postureChecks: postureChecks,
      readiness: readinessInfo.readiness,
      muscleScoreMap: muscleScoreMap,
      summaryText: summaryParts.join(' · ')
    };
  }

  function getRealPersonalBestMeta(appState, exerciseId, CalcEngine) {
    let best1RM = 0;
    let lastTs = 0;
    (appState.workouts || []).forEach(function (w) {
      if (String(w.id || '').indexOf('demo_w_') === 0) return;
      let wTs = Number(w.finishedAt || w.startedAt || 0) || 0;
      if (!wTs) {
        const m = String(w.id || '').match(/(\d{13})/);
        if (m) wTs = Number(m[1]);
      }
      if (!wTs && w.date) {
        const p = String(w.date).split('-').map(Number);
        if (p.length === 3 && p[0] > 2000) wTs = new Date(p[0], p[1] - 1, p[2]).getTime();
      }
      (w.exercises || []).forEach(function (item) {
        if (item.exerciseId !== exerciseId) return;
        let hasValid = false;
        (item.sets || []).forEach(function (s) {
          if (!s.done || s.setType === 'warmup' || s.setType === 'drop') return;
          const wt = Number(s.weight) || 0;
          const rp = Number(s.reps) || 0;
          if (wt <= 0 || rp <= 0) return;
          hasValid = true;
          const est = CalcEngine.estimate1RM(wt, rp).avg;
          if (est > best1RM) best1RM = est;
        });
        if (hasValid && wTs > lastTs) lastTs = wTs;
      });
    });
    return { best1RM: best1RM, lastTs: lastTs };
  }

  function getRealPersonalBest1RM(appState, exerciseId, CalcEngine) {
    return getRealPersonalBestMeta(appState, exerciseId, CalcEngine).best1RM;
  }

  function recommendExerciseWeight(ctx, exerciseId, targetReps, targetRpe, opts) {
    const options = opts || {};
    const EXERCISE_MAP = ctx.EXERCISE_MAP || {};
    const ex = EXERCISE_MAP[exerciseId];
    const aCtx = options.assessmentCtx || computeAssessmentWeightContext(ctx);
    const prof = getExerciseWeightProfile(ex);

    if (prof.isBodyweight) {
      return {
        weight: 0,
        assessmentWeight: 0,
        unit: '徒手/自重',
        source: 'bodyweight',
        modifiers: [],
        summary: '徒手自重（无需配重）',
        assessmentCtx: aCtx
      };
    }

    const reps = Math.max(1, parseInt(String(targetReps), 10) || parseInt(String(ex.defaultReps), 10) || 10);
    const rpe = safeClamp(Number(targetRpe) || 8, 6, 10);
    const effReps = reps + Math.max(0, 10 - rpe);
    const invEpley = 1 / (1 + effReps / 30);

    const genderFactor = prof.bodyRegion === 'lower' ? aCtx.genderLowerFactor : aCtx.genderUpperFactor;
    const assess1RM = aCtx.effWeight * prof.ratio1RM * genderFactor * aCtx.levelFactor * aCtx.ageFactor * aCtx.goalFactor;

    const exGroup = getStrengthGroup(ex);
    const groupMeta = STRENGTH_GROUP_MAP[exGroup] || null;
    const calibsMap = aCtx.strengthCalibs || normalizeStrengthCalibsMap(ctx.appState, EXERCISE_MAP);
    const exactCalib = (options.preferCalib !== false && calibsMap[exerciseId]) ? calibsMap[exerciseId] : null;
    const groupCalib = (!exactCalib && options.preferCalib !== false && STRENGTH_GROUP_MAP[exGroup])
      ? pickGroupAnchorCalib(calibsMap, exGroup, EXERCISE_MAP)
      : null;

    let calib1RM = 0;
    let calibRefName = '';
    if (exactCalib) {
      calib1RM = exactCalib.est1RM;
      calibRefName = ex ? ex.name.split('（')[0] : exerciseId;
    } else if (groupCalib) {
      const refEx = EXERCISE_MAP[groupCalib.exerciseId];
      const refProf = getExerciseWeightProfile(refEx);
      calibRefName = refEx ? refEx.name.split('（')[0] : groupCalib.exerciseId;
      if (!refProf.isBodyweight && refProf.ratio1RM > 0) {
        const refGenderF = refProf.bodyRegion === 'lower' ? aCtx.genderLowerFactor : aCtx.genderUpperFactor;
        const refAssess1RM = Math.max(1, aCtx.effWeight * refProf.ratio1RM * refGenderF * aCtx.levelFactor * aCtx.ageFactor * aCtx.goalFactor);
        const rawScale = safeClamp(groupCalib.est1RM / refAssess1RM, 0.45, 2.2);
        const isAccessory = ex.pattern === 'isolation' || ex.muscle === 'arms' || /calf|raise|fly|提踵|侧平举|夹胸/i.test(String(ex.id || ''));
        const effScale = isAccessory ? (1 + (rawScale - 1) * 0.75) : rawScale;
        calib1RM = assess1RM * effScale;
      }
    }

    const realBestMeta = (options.preferHistory !== false && ctx.CalcEngine)
      ? getRealPersonalBestMeta(ctx.appState, exerciseId, ctx.CalcEngine)
      : { best1RM: 0, lastTs: 0 };
    const realBest1RM = realBestMeta.best1RM;
    const groupCalibTs = Number(groupCalib && groupCalib.updatedAt) || 0;
    const groupCalibIsNewer = Boolean(groupCalib && groupCalibTs > 0 && groupCalibTs >= realBestMeta.lastTs);
    let base1RM = assess1RM;
    let source = 'assessment';
    if (exactCalib) {
      base1RM = calib1RM;
      source = 'calibrated_exact';
    } else if (groupCalib && calib1RM > 0 && (options.preferHistory === false || realBest1RM <= 0 || groupCalibIsNewer)) {
      base1RM = calib1RM;
      source = 'calibrated_group';
    } else if (realBest1RM > 0) {
      base1RM = realBest1RM;
      source = 'history';
    }

    const modifiers = [];

    // 1. Active injury protection
    let injMod = 1.0;
    const injWarnings = getWorkoutInjuryWarnings(ctx.appState.injuryLogs, [{ exerciseId: exerciseId }], [], EXERCISE_MAP);
    if (injWarnings.length > 0) {
      const maxSev = injWarnings.reduce(function (mx, w) { return Math.max(mx, Number(w.severity) || 3); }, 0);
      if (maxSev >= 7) { injMod = 0.75; modifiers.push('伤痛保护 -25%'); }
      else if (maxSev >= 4) { injMod = 0.85; modifiers.push('伤痛保护 -15%'); }
      else { injMod = 0.92; modifiers.push('伤痛保护 -8%'); }
    }

    // 2. Posture safety compensation limiter (pick strictest applicable rule)
    let postureMod = 1.0;
    let postureLabel = '';
    const pc = aCtx.postureChecks || {};
    const applyPostureRule = function (factor, label) {
      if (factor < postureMod) {
        postureMod = factor;
        postureLabel = label;
      }
    };
    if ((Number(pc.possible_scoliosis) || 0) >= 1 && SPINAL_LOAD_EX_IDS.has(ex.id)) {
      applyPostureRule(0.80, '脊柱筛查护腰 -20%');
    }
    if ((Number(pc.pelvic_anterior) || 0) >= 2 &&
        (ex.pattern === 'hinge' || ex.pattern === 'squat' || ex.id === 'barbell_row' || ex.id === 'ohp_barbell')) {
      applyPostureRule(0.90, '骨盆前倾控腰 -10%');
    }
    if (((Number(pc.rounded_shoulders) || 0) >= 2 || (Number(pc.winged_scapula) || 0) >= 2 || (Number(pc.head_forward) || 0) >= 2) &&
        ex.pattern === 'push' && (ex.muscle === 'chest' || ex.muscle === 'shoulders')) {
      applyPostureRule(0.90, '圆肩/肩胛护肩 -10%');
    }
    if (((Number(pc.knee_hyperextension) || 0) >= 2 || (Number(pc.leg_alignment) || 0) >= 2) &&
        (ex.pattern === 'squat' || ex.pattern === 'lunge')) {
      applyPostureRule(0.90, '下肢力线控膝 -10%');
    }
    if ((Number(pc.shoulder_imbalance) || 0) >= 2 &&
        ex.equipment === 'barbell' && (ex.pattern === 'push' || ex.pattern === 'squat')) {
      applyPostureRule(0.92, '高低肩控对称 -8%');
    }
    if (postureLabel) modifiers.push(postureLabel);

    // 3. Muscle fatigue & readiness limiter
    let recoveryMod = 1.0;
    const recGrp = ex.muscle === 'legs' ? (ex.pattern === 'hinge' ? 'posterior' : 'quads') : ex.muscle;
    const grpScore = aCtx.muscleScoreMap[recGrp] !== undefined ? aCtx.muscleScoreMap[recGrp] : 100;
    if (aCtx.readiness < 60 || grpScore < 50) {
      recoveryMod = 0.90;
      modifiers.push('疲劳减载 -10%');
    } else if (aCtx.readiness < 75 || grpScore < 65) {
      recoveryMod = 0.95;
      modifiers.push('恢复微调 -5%');
    }

    // 4. Mesocycle & Auto-Deload modulator
    let mesoMod = 1.0;
    if (g.FitCraftPro && g.FitCraftPro.computeMesocycleStatus && ctx.appState && ctx.appState.mesocycle && ctx.appState.mesocycle.enabled) {
      const meso = g.FitCraftPro.computeMesocycleStatus(ctx);
      if (meso.isDeload) {
        mesoMod = 0.80;
        modifiers.push('周期减载 -20%');
      } else if (meso.weightMult < 1) {
        mesoMod = meso.weightMult;
        modifiers.push('周期适应 ' + Math.round((meso.weightMult - 1) * 100) + '%');
      } else if (meso.weightMult > 1 && injMod === 1.0 && recoveryMod === 1.0) {
        mesoMod = meso.weightMult;
        modifiers.push('峰值冲击 +2.5%');
      }
    }

    // 5. Female Cycle Adaptive modulator
    let cycleMod = 1.0;
    if (g.FitCraftPro && g.FitCraftPro.computeCyclePhase && ctx.appState && ctx.appState.cycleMode && ctx.appState.cycleMode.enabled && ctx.appState.cycleMode.autoAdjustWeights) {
      const cyc = g.FitCraftPro.computeCyclePhase(ctx.appState.cycleMode, ctx.getLocalDateStr ? ctx.getLocalDateStr() : undefined);
      if (cyc.weightMult < 1) {
        cycleMod = cyc.weightMult;
        modifiers.push(cyc.shortLabel + '护航 ' + Math.round((cyc.weightMult - 1) * 100) + '%');
      }
    }

    const totalMod = safeClamp(injMod * postureMod * recoveryMod * mesoMod * cycleMod, 0.55, 1.05);
    const weight = roundToGymIncrement(base1RM * invEpley * totalMod, ex.equipment, prof.min, prof.step);
    const assessmentWeight = roundToGymIncrement(assess1RM * invEpley * totalMod, ex.equipment, prof.min, prof.step);

    const basisLabel = source === 'calibrated_exact'
      ? ('精确1RM ' + exactCalib.est1RM + 'kg')
      : (source === 'calibrated_group'
          ? ((groupMeta ? groupMeta.short : '同链') + '联动(' + calibRefName + ' ' + groupCalib.est1RM + 'kg)')
          : (source === 'history' ? '历史1RM校准' : (aCtx.weightKg + 'kg·' + aCtx.levelLabel)));
    const summary = basisLabel + ' · ' + reps + '次@RPE' + rpe + (modifiers.length ? (' · ' + modifiers.join(' / ')) : '');

    return {
      weight: weight,
      assessmentWeight: assessmentWeight,
      unit: prof.unit,
      source: source,
      group: exGroup,
      groupShort: groupMeta ? groupMeta.short : '',
      modifiers: modifiers,
      summary: summary,
      assessmentCtx: aCtx
    };
  }

  g.FitCraftInsights = {
    HABIT_SLOTS: HABIT_SLOTS,
    DEFAULT_HABIT_CONFIG: DEFAULT_HABIT_CONFIG,
    DEFAULT_FAVORITE_MEALS: DEFAULT_FAVORITE_MEALS,
    INJURY_PARTS: INJURY_PARTS,
    EXERCISE_WEIGHT_PROFILES: EXERCISE_WEIGHT_PROFILES,
    ensureExtendedState: ensureExtendedState,
    computePeriodReview: computePeriodReview,
    computeAdaptiveTDEE: computeAdaptiveTDEE,
    buildPlainTextReport: buildPlainTextReport,
    generateAICoachReview: generateAICoachReview,
    computeMuscleRecoveryAndReadiness: computeMuscleRecoveryAndReadiness,
    renderRecoveryBodySvg: renderRecoveryBodySvg,
    computeHabitStreak: computeHabitStreak,
    buildPostureHabitItems: buildPostureHabitItems,
    getWorkoutInjuryWarnings: getWorkoutInjuryWarnings,
    ProgressPhotoStore: ProgressPhotoStore,
    renderProgressPhotoWall: renderProgressPhotoWall,
    calculateBarbellPlates: calculateBarbellPlates,
    generateWarmupRamp: generateWarmupRamp,
    renderBarbellToolModalBody: renderBarbellToolModalBody,
    renderCardioTrendSvg: renderCardioTrendSvg,
    renderInsightsTab: renderInsightsTab,
    computeAssessmentWeightContext: computeAssessmentWeightContext,
    STRENGTH_GROUPS: STRENGTH_GROUPS,
    getStrengthGroup: getStrengthGroup,
    pickGroupAnchorCalib: pickGroupAnchorCalib,
    extractStrengthCalibsFromHistory: extractStrengthCalibsFromHistory,
    recommendExerciseWeight: recommendExerciseWeight
  };
})(window);
