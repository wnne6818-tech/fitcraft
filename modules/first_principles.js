/* FitCraft Module: First-Principles Core Engine (v20261224)
   - Single-Source-of-Truth State Migration (tdeeOffset -> adaptiveKcalOffset, carbCycling -> carbCycle)
   - Cooking Oil Modifiers, Dietary Fiber & Satiety, Per-Meal MPS Protein Threshold
   - 7-Day Rolling Calorie Bank Engine & Card
   - Effective Sets & MEV/MAV/MRV Weekly Volume Landmarks
   - Concurrent Cardio/Ball-Sport vs Leg Day Guard
   - Dashboard "Now Focus" Single-Action Card
   - Single-Hand Active Workout Focus Mode + RIR Quick Pills + Superset Labels
   - Macro-Fit Meal Solver ("剩预算吃什么")
   - 60-Second Onboarding Wizard
   - 30-Second Weekly Check-in Ritual
   - Exercise Equipment Spec & Seat/Pin Notes
   - Local 7-Day Rolling Auto-Snapshot Store (IndexedDB + localStorage fallback)
*/
(function (g) {
  'use strict';

  function round1(v) { return Math.round((Number(v) || 0) * 10) / 10; }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function localDateStr(dt) {
    const d = dt instanceof Date ? dt : new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function addDaysStr(baseStr, delta) {
    const p = String(baseStr || localDateStr()).split('-').map(Number);
    const dt = new Date(p[0] || 2026, (p[1] || 1) - 1, p[2] || 1);
    dt.setDate(dt.getDate() + Number(delta || 0));
    return localDateStr(dt);
  }
  function weekdayIdxOf(dateStr) {
    const p = String(dateStr || localDateStr()).split('-').map(Number);
    const wd = new Date(p[0] || 2026, (p[1] || 1) - 1, p[2] || 1).getDay();
    return wd === 0 ? 6 : wd - 1;
  }

  // ==================================================================
  // 1. State Normalization & Legacy Single-Source-of-Truth Migrations
  // ==================================================================
  function ensureFpState(st) {
    if (!st || typeof st !== 'object') return st;
    if (!st.profile || typeof st.profile !== 'object') st.profile = {};

    // Migrate dead profile.tdeeOffset -> canonical profile.adaptiveKcalOffset
    if (st.profile.tdeeOffset !== undefined) {
      const legacyOff = Number(st.profile.tdeeOffset) || 0;
      const curOff = Number(st.profile.adaptiveKcalOffset) || 0;
      if (legacyOff !== 0 && curOff === 0) {
        st.profile.adaptiveKcalOffset = clamp(legacyOff, -450, 450);
      }
      delete st.profile.tdeeOffset;
    }
    if (st.profile.adaptiveKcalOffset === undefined || !isFinite(Number(st.profile.adaptiveKcalOffset))) {
      st.profile.adaptiveKcalOffset = 0;
    }

    // Migrate legacy profile.carbCycling -> unified st.carbCycle (prevent double-stacking)
    if (st.profile.carbCycling === true) {
      st.carbCycle = Object.assign({
        enabled: true,
        mode: 'plan_auto',
        highCarbDeltaKcal: 250,
        lowCarbDeltaKcal: -200,
        conserveWeekly: true,
        customDays: ['med', 'high', 'low', 'med', 'high', 'low', 'low']
      }, st.carbCycle || {}, { enabled: true });
      st.profile.carbCycling = false;
    }

    if (!st.exerciseNotes || typeof st.exerciseNotes !== 'object') st.exerciseNotes = {};
    if (typeof st.lastCheckinDate !== 'string') st.lastCheckinDate = '';
    if (!Array.isArray(st.checkinHistory)) st.checkinHistory = [];
    st.onboardingDone = Boolean(st.onboardingDone);
    if (!st.strengthCalibs || typeof st.strengthCalibs !== 'object') st.strengthCalibs = {};
    if (st.strengthCalib && typeof st.strengthCalib === 'object' && st.strengthCalib.exerciseId && Number(st.strengthCalib.est1RM) > 0) {
      if (!st.strengthCalibs[st.strengthCalib.exerciseId]) st.strengthCalibs[st.strengthCalib.exerciseId] = st.strengthCalib;
    }
    delete st.strengthCalib;
    if (g.FitCraftV2 && typeof g.FitCraftV2.ensureV2State === 'function') g.FitCraftV2.ensureV2State(st);
    return st;
  }

  // ==================================================================
  // 2. Cooking Oil Modifiers, Dietary Fiber, Satiety & Meal MPS Check
  // ==================================================================
  const OIL_MODIFIERS = {
    clean: { id: 'clean', label: '水煮/清蒸/原味 (+0 kcal)', kcal: 0, f: 0, short: '' },
    home: { id: 'home', label: '家常清炒 (+60 kcal / +6.5g 脂)', kcal: 60, f: 6.5, short: '清炒' },
    takeout: { id: 'takeout', label: '外食/外卖重油 (+160 kcal / +17.5g 脂)', kcal: 160, f: 17.5, short: '重油' }
  };

  function getOilModifier(level) {
    return OIL_MODIFIERS[level] || OIL_MODIFIERS.clean;
  }

  function estimateFoodFiberPer100g(food) {
    if (!food) return 0;
    const nm = String(food.name || '');
    const cat = food.category || '';
    if (/燕麦|奇亚籽|亚麻籽|黑豆|黄豆|红豆|绿豆|鹰嘴豆|魔芋|海带|木耳|香菇|金针菇/.test(nm)) return 7.5;
    if (/杏仁|核桃|花生|腰果|开心果|芝麻|牛油果|西兰花|芹菜|菠菜|秋葵/.test(nm)) return 4.2;
    if (/糙米|全麦|杂粮|红薯|紫薯|玉米|荞麦|土豆|山药|南瓜|毛豆|豆腐/.test(nm)) return 2.8;
    if (cat === 'veg') return 2.8;
    if (cat === 'fruit') return 2.2;
    if (cat === 'takeout') return 1.5;
    if (cat === 'carb') return 0.8;
    if (cat === 'snack') return 1.0;
    return 0.2;
  }

  function computeDayFiberAndSatiety(entries, findFoodById, targetKcal) {
    const list = Array.isArray(entries) ? entries : [];
    let totalFiber = 0, totalP = 0, totalKcal = 0, vegGrams = 0;
    list.forEach(function (e) {
      const fd = findFoodById ? findFoodById(e.foodId) : null;
      if (!fd) return;
      const gAmt = Number(e.grams) || 0;
      const ratio = gAmt / 100;
      totalFiber += estimateFoodFiberPer100g(fd) * ratio;
      totalP += (Number(fd.p) || 0) * ratio;
      totalKcal += Math.round((Number(fd.kcal) || 0) * ratio) + (Number(e.oilKcal) || 0);
      if (fd.category === 'veg') vegGrams += gAmt;
    });
    const fiberG = round1(totalFiber);
    const targetFiberG = Math.max(20, Math.round(((Number(targetKcal) || 2000) / 1000) * 14));
    const fibPct = clamp(fiberG / Math.max(1, targetFiberG), 0, 1.2);
    const proRatio = totalKcal > 0 ? clamp((totalP * 4) / totalKcal / 0.28, 0, 1.2) : 0;
    const vegScore = clamp(vegGrams / 400, 0, 1.0);
    const satietyScore = totalKcal > 0
      ? clamp(Math.round((Math.min(1, fibPct) * 40 + Math.min(1, proRatio) * 40 + vegScore * 20)), 15, 100)
      : 0;
    let label = '待记录', tone = 'muted', tip = '记录饮食后自动估算膳食纤维与减脂饱腹度评分。';
    if (totalKcal > 0) {
      if (satietyScore >= 75) { label = '高饱腹 · 抗饿极佳'; tone = 'success'; tip = '蛋白与膳食纤维密度优秀，减脂期不易馋嘴反弹。'; }
      else if (satietyScore >= 52) { label = '中等饱腹'; tone = 'warning'; tip = '可再加 150-200g 绿叶菜/菌菇或豆制品拉高饱腹感。'; }
      else { label = '偏低 · 易提前饥饿'; tone = 'error'; tip = '精制碳水/油脂占比偏高，优先补一份瘦肉蛋白与深色蔬菜。'; }
    }
    return { fiberG: fiberG, targetFiberG: targetFiberG, vegGrams: Math.round(vegGrams), satietyScore: satietyScore, label: label, tone: tone, tip: tip };
  }

  function computeMealMpsStatus(mealKey, mealP) {
    if (mealKey === 'snack') return null;
    const p = Number(mealP) || 0;
    if (p <= 0) return { code: 'empty', label: '', cls: '' };
    if (p >= 25) return { code: 'hit', label: '✅ MPS 达标', cls: 'badge-success' };
    return { code: 'low', label: '⚡ 建议 ≥25g 蛋白', cls: 'badge-warning' };
  }

  // ==================================================================
  // 3. 7-Day Rolling Calorie Bank Engine
  // ==================================================================
  function computeWeeklyRollingBudget(ctx, refDateStr) {
    const today = refDateStr || (ctx && ctx.getLocalDateStr ? ctx.getLocalDateStr() : localDateStr());
    const wd = weekdayIdxOf(today);
    const mon = addDaysStr(today, -wd);
    const getTgt = ctx.getEffectiveTargets;
    const getSum = ctx.getDayNutritionSummary;

    let weeklyBudget = 0;
    let consumedSoFar = 0;
    let pastLoggedIntake = 0;
    let pastLoggedTarget = 0;
    let remainingTargetTotal = 0;
    let todayIntake = 0;
    let loggedDays = 0;
    let remainingDays = 0;
    const days = [];

    for (let i = 0; i < 7; i++) {
      const ds = addDaysStr(mon, i);
      const t = getTgt ? getTgt(ds) : { targetCalories: 2000 };
      const sum = getSum ? getSum(ds) : { kcal: 0 };
      const tgtK = Number(t.targetCalories) || 2000;
      const inK = Math.max(0, Number(sum.kcal) || 0);
      weeklyBudget += tgtK;
      consumedSoFar += inK;
      if (ds < today) {
        if (inK > 0) {
          pastLoggedIntake += inK;
          pastLoggedTarget += tgtK;
          loggedDays += 1;
        }
      } else if (ds === today) {
        todayIntake = inK;
        remainingTargetTotal += tgtK;
        remainingDays += 1;
      } else {
        remainingTargetTotal += tgtK;
        remainingDays += 1;
      }
      days.push({ date: ds, idx: i, target: tgtK, intake: inK, isToday: ds === today, isPast: ds < today });
    }

    const effRemDays = Math.max(1, remainingDays);
    const varianceFromPlan = loggedDays > 0 ? Math.round(pastLoggedIntake - pastLoggedTarget) : 0;
    const remainingBudget = Math.max(0, Math.round(remainingTargetTotal - todayIntake - varianceFromPlan));
    const suggestedDailyKcal = remainingDays > 0
      ? Math.max(0, Math.round((remainingTargetTotal - varianceFromPlan) / effRemDays))
      : Math.round(weeklyBudget / 7);
    const pctUsed = clamp(Math.round((consumedSoFar / Math.max(1, weeklyBudget)) * 100), 0, 130);

    let advice = '本周刚起步，按每日预算平稳执行即可。';
    if (loggedDays > 0 && remainingDays > 0) {
      if (varianceFromPlan > 180) {
        const perDayCut = Math.round(varianceFromPlan / effRemDays);
        advice = '本周已累计多吃约 +' + varianceFromPlan + ' kcal，剩余 ' + effRemDays + ' 天每天温和微调 -' + perDayCut + ' kcal（约 ' + suggestedDailyKcal + ' kcal/天）即可追平，切勿极端节食！';
      } else if (varianceFromPlan < -200) {
        advice = '本周尚有 ' + Math.abs(varianceFromPlan) + ' kcal 结余空间，剩余 ' + effRemDays + ' 天可安心维持在约 ' + suggestedDailyKcal + ' kcal/天（保持高蛋白）。';
      } else {
        advice = '本周总能量节奏极稳（偏差 ' + (varianceFromPlan >= 0 ? '+' : '') + varianceFromPlan + ' kcal），按原计划推进即可。';
      }
    } else if (remainingDays === 0) {
      advice = '本周 7 天已结束，周总差额 ' + (varianceFromPlan >= 0 ? '+' : '') + varianceFromPlan + ' kcal。';
    }

    return {
      monday: mon,
      sunday: addDaysStr(mon, 6),
      weeklyBudget: weeklyBudget,
      consumedSoFar: consumedSoFar,
      remainingBudget: remainingBudget,
      loggedDays: loggedDays,
      remainingDays: remainingDays,
      varianceFromPlan: varianceFromPlan,
      suggestedDailyKcal: suggestedDailyKcal,
      pctUsed: pctUsed,
      advice: advice,
      days: days
    };
  }

  function renderWeeklyRollingCardHtml(roll) {
    if (!roll) return '';
    const vCls = roll.varianceFromPlan > 180 ? 'badge-warning' : (roll.varianceFromPlan < -200 ? 'badge-primary' : 'badge-success');
    const vTxt = roll.loggedDays === 0 ? '待记录' : ('偏差 ' + (roll.varianceFromPlan >= 0 ? '+' : '') + roll.varianceFromPlan + ' kcal');
    const dayLabels = ['一', '二', '三', '四', '五', '六', '日'];
    return (
      '<div class="card" id="nutr-weekly-rolling-card">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
          '<div>' +
            '<div class="fw-600 fs-13">📊 本周 7 天滚动热量余额（' + esc(roll.monday.slice(5)) + ' ~ ' + esc(roll.sunday.slice(5)) + '）</div>' +
            '<div class="fs-12 text-muted">热力学本质看 7 天总能量差：允许单日小波动，本周配平即稳稳达标</div>' +
          '</div>' +
          '<span class="badge ' + vCls + ' tabular">' + esc(vTxt) + '</span>' +
        '</div>' +
        '<div class="flex flex-wrap items-center justify-between gap-2 fs-12 tabular mb-1">' +
          '<span>已用 <strong>' + roll.consumedSoFar + '</strong> / 周总预算 <strong>' + roll.weeklyBudget + ' kcal</strong></span>' +
          '<span class="text-primary">剩余可吃 <strong>' + roll.remainingBudget + ' kcal</strong>' + (roll.remainingDays > 0 ? (' · 均值约 ' + roll.suggestedDailyKcal + ' kcal/天') : '') + '</span>' +
        '</div>' +
        '<div class="progress-track mb-2"><div class="progress-fill" style="width:' + Math.min(100, roll.pctUsed) + '%;background:' + (roll.pctUsed > 105 ? 'var(--error)' : 'var(--primary)') + ';"></div></div>' +
        '<div class="rolling-bank-bar">' +
          roll.days.map(function (dy) {
            const st = dy.intake === 0 ? (dy.isToday ? 'today' : 'empty') : (Math.abs(dy.intake - dy.target) <= 200 ? 'ok' : (dy.intake > dy.target ? 'over' : 'under'));
            return '<div class="rolling-day-pill status-' + st + '" title="' + esc(dy.date) + '：' + dy.intake + '/' + dy.target + ' kcal">' +
              '<span>周' + dayLabels[dy.idx] + '</span><strong>' + (dy.intake > 0 ? dy.intake : '--') + '</strong>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="fs-12 text-muted mt-2" style="line-height:1.5;">' + esc(roll.advice) + '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // 4. Effective Sets & MEV / MAV / MRV Volume Landmarks
  // ==================================================================
  const VOLUME_LANDMARKS = {
    chest: { label: '胸部', mev: 8, mav: 14, mrv: 20 },
    back: { label: '背部', mev: 10, mav: 16, mrv: 22 },
    legs: { label: '臀腿', mev: 8, mav: 14, mrv: 20 },
    shoulders: { label: '肩部', mev: 8, mav: 14, mrv: 20 },
    arms: { label: '手臂', mev: 6, mav: 12, mrv: 18 },
    core: { label: '核心', mev: 6, mav: 10, mrv: 16 }
  };

  function computeEffectiveMuscleVolume(workouts, exerciseMap, todayStr, addDaysFn) {
    const today = todayStr || localDateStr();
    const cutoff = (addDaysFn || addDaysStr)(today, -6);
    const counts = { chest: 0, back: 0, legs: 0, shoulders: 0, arms: 0, core: 0 };
    const junk = { chest: 0, back: 0, legs: 0, shoulders: 0, arms: 0, core: 0 };
    (workouts || []).forEach(function (w) {
      if (!w || w.date < cutoff || w.date > today) return;
      (w.exercises || []).forEach(function (item) {
        const ex = exerciseMap && exerciseMap[item.exerciseId];
        if (!ex) return;
        let eff = 0, low = 0;
        (item.sets || []).forEach(function (s) {
          if (!s.done || s.setType === 'warmup') return;
          const rpe = s.rpe !== undefined && s.rpe !== '' ? Number(s.rpe) : 8;
          if (!isFinite(rpe) || rpe >= 7) eff += 1;
          else low += 1;
        });
        if (counts[ex.muscle] !== undefined) {
          counts[ex.muscle] += eff;
          junk[ex.muscle] += low;
        }
        (ex.secondaryMuscles || []).forEach(function (sec) {
          if (counts[sec] !== undefined) counts[sec] += round1(eff * 0.5);
        });
      });
    });

    const groups = Object.keys(VOLUME_LANDMARKS).map(function (k) {
      const lm = VOLUME_LANDMARKS[k];
      const val = round1(counts[k]);
      const low = junk[k];
      let status = 'below_mev', label = '低于 MEV（刺激不足）', color = 'var(--muted-foreground)', badge = '';
      if (val > lm.mrv) { status = 'over_mrv'; label = '超过 MRV（警惕过度疲劳）'; color = 'var(--error)'; badge = 'badge-warning'; }
      else if (val >= lm.mav) { status = 'high_mrv'; label = '高容量区间（接近上限）'; color = 'var(--warning)'; badge = 'badge-warning'; }
      else if (val >= lm.mev) { status = 'optimal_mav'; label = '黄金生长区间 (MEV–MAV)'; color = 'var(--success)'; badge = 'badge-success'; }
      const pct = clamp(Math.round((val / lm.mrv) * 100), 0, 100);
      return { id: k, label: lm.label, sets: val, junkSets: low, mev: lm.mev, mav: lm.mav, mrv: lm.mrv, pct: pct, status: status, statusLabel: label, color: color, badge: badge };
    });
    const totalEff = round1(groups.reduce(function (s, x) { return s + x.sets; }, 0));
    const totalJunk = groups.reduce(function (s, x) { return s + x.junkSets; }, 0);
    return { groups: groups, totalEff: totalEff, totalJunk: totalJunk, windowLabel: cutoff.slice(5) + ' ~ ' + today.slice(5) };
  }

  function renderVolumeMrvCardHtml(volData) {
    if (!volData) return '';
    return (
      '<div class="card mt-3" id="insights-volume-mrv-card">' +
        '<div class="card-header">' +
          '<div><h3 class="card-title">📈 近 7 天有效刺激组（MEV / MAV / MRV 容量灯）</h3><p class="card-sub">仅计入 RPE ≥ 7（保留余力 RIR ≤ 3）的正式/递减/超级组，辅肌按 0.5 组折算 · ' + esc(volData.windowLabel) + '</p></div>' +
          '<span class="badge badge-primary tabular">有效刺激 ' + volData.totalEff + ' 组' + (volData.totalJunk > 0 ? (' · 轻组 ' + volData.totalJunk) : '') + '</span>' +
        '</div>' +
        '<div class="grid grid-2" style="gap:12px;">' +
          volData.groups.map(function (gr) {
            const mevPct = Math.round((gr.mev / gr.mrv) * 100);
            const mavPct = Math.round((gr.mav / gr.mrv) * 100);
            return '<div style="padding:10px 12px;border-radius:8px;background:var(--secondary);">' +
              '<div class="flex flex-wrap items-center justify-between gap-1 fs-12 tabular mb-1">' +
                '<span class="fw-600">' + esc(gr.label) + '：' + gr.sets + ' 组</span>' +
                '<span class="badge ' + gr.badge + '">' + esc(gr.statusLabel) + '</span>' +
              '</div>' +
              '<div class="mrv-bar-track">' +
                '<div class="mrv-bar-fill" style="width:' + gr.pct + '%;background:' + gr.color + ';"></div>' +
                '<i class="mrv-tick" style="left:' + mevPct + '%;" title="最低有效 MEV ' + gr.mev + '组"></i>' +
                '<i class="mrv-tick" style="left:' + mavPct + '%;" title="最佳生长 MAV ' + gr.mav + '组"></i>' +
              '</div>' +
              '<div class="flex justify-between fs-11 text-muted tabular mt-1">' +
                '<span>0</span><span>MEV ' + gr.mev + '</span><span>MAV ' + gr.mav + '</span><span>MRV ' + gr.mrv + '</span>' +
              '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // 5. Concurrent Cardio / Ball-Sport vs Leg Day Guard
  // ==================================================================
  function evaluateConcurrentGuard(appState, planObj, todayStr, weekdayIdx, addDaysFn) {
    if (!appState || !planObj || !Array.isArray(planObj.days)) return { triggered: false };
    const todayDay = planObj.days[weekdayIdx];
    if (!todayDay || todayDay.isRest) return { triggered: false };
    const isLegDay = /腿|下肢|臀|硬拉|深蹲|leg|lower/i.test(String(todayDay.title || ''));
    if (!isLegDay) return { triggered: false };

    const today = todayStr || localDateStr();
    const minDate = (addDaysFn || addDaysStr)(today, -2);
    let heavyMin = 0;
    let hasVigorousShort = false;
    const sportNames = [];
    (appState.workouts || []).forEach(function (w) {
      if (!w || w.date < minDate || w.date > today) return;
      (w.cardio || []).forEach(function (c) {
        const nm = String(c.name || '');
        const cat = String(c.category || '');
        const mins = Number(c.minutes) || 0;
        const hitLower = cat === 'ball' || cat === 'run_walk' || /气排球|排球|篮球|羽毛球|足球|网球|跑|跳绳|爬楼|登山|HIIT/i.test(nm);
        if (!hitLower || mins <= 0) return;
        heavyMin += mins;
        if (c.intensity === 'vigorous' && mins >= 25) hasVigorousShort = true;
        if (nm && sportNames.indexOf(nm) === -1) sportNames.push(nm);
      });
    });
    if (heavyMin < 40 && !hasVigorousShort) return { triggered: false };

    // Find nearest non-rest non-leg upper day to swap with
    let swapDayIdx = -1;
    for (let offset = 1; offset <= 6; offset++) {
      const idx = (weekdayIdx + offset) % 7;
      const cand = planObj.days[idx];
      if (cand && !cand.isRest && !/腿|下肢|臀|硬拉|深蹲|leg|lower/i.test(String(cand.title || ''))) {
        swapDayIdx = idx;
        break;
      }
    }
    if (swapDayIdx === -1) return { triggered: false };

    return {
      triggered: true,
      heavyMin: heavyMin,
      cardioSummary: sportNames.slice(0, 2).join('、') + ' 共 ' + heavyMin + ' 分钟',
      todayDayIdx: weekdayIdx,
      swapDayIdx: swapDayIdx,
      todayTitle: todayDay.title,
      swapDayName: planObj.days[swapDayIdx].dayName,
      swapTitle: planObj.days[swapDayIdx].title
    };
  }

  function renderConcurrentGuardBannerHtml(guard) {
    if (!guard || !guard.triggered) return '';
    return (
      '<div class="notice-banner warning concurrent-guard-banner" id="concurrent-guard-banner">' +
        '<div style="min-width:0;flex:1;">' +
          '<strong>⚠️ 并发训练防撞提醒：</strong>近 48h 已完成下肢高冲击活动（' + esc(guard.cardioSummary) + '），今日原计划为「<strong>' + esc(guard.todayTitle) + '</strong>」。建议对调至「' + esc(guard.swapDayName + ' · ' + guard.swapTitle) + '」避免膝踝过载与力量下降。' +
        '</div>' +
        '<button type="button" class="btn btn-xs btn-primary" id="btn-swap-leg-upper-day" data-swap-pair="' + guard.todayDayIdx + ':' + guard.swapDayIdx + '">一键对调课表</button>' +
      '</div>'
    );
  }

  // ==================================================================
  // 6. Dashboard "Now Focus" Single-Action Card
  // ==================================================================
  function renderNowFocusCardHtml(opts) {
    const o = opts || {};
    const hour = typeof o.hour === 'number' ? o.hour : new Date().getHours();
    let title = '', desc = '', ctaHtml = '', badge = '此刻聚焦';
    if (o.hasActiveWorkout) {
      badge = '训练进行中';
      title = '继续完成「' + esc(o.activeWorkoutTitle || '当前训练') + '」';
      desc = '保持节奏，勾选完成每一组并记录 RIR 余力，结束后系统自动刷新准备度。';
      ctaHtml = '<button type="button" class="btn btn-sm btn-primary" data-goto-tab="workout">回到训练打卡 →</button>';
    } else if (hour < 10 && !o.hasTodayWeight) {
      badge = '晨间 10 秒';
      title = '空腹记录今日体重与昨晚睡眠';
      desc = '晨起排便后数据波动最小，用于更新 EWMA 趋势体重与真实动态 TDEE。';
      ctaHtml = '<button type="button" class="btn btn-sm btn-primary" data-goto-tab="body">去录体重/围度</button><button type="button" class="btn btn-sm btn-secondary" data-goto-tab="sleep">记睡眠</button>';
    } else if ((hour >= 11 && hour <= 14 || hour >= 17 && hour <= 20) && o.proGap >= 20) {
      badge = '餐点补给';
      title = '距今日蛋白目标还差 ' + Math.round(o.proGap) + 'g（剩余 ' + Math.max(0, Math.round(o.remainKcal)) + ' kcal）';
      desc = '先确保这一餐达到 ≥25g 优质蛋白合成阈值（MPS），可直接使用反向拼餐器精准凑数。';
      ctaHtml = '<button type="button" class="btn btn-sm btn-primary" id="btn-dash-open-solver">🧩 剩预算拼餐</button><button type="button" class="btn btn-sm btn-secondary" data-goto-tab="nutrition">记一餐</button>';
    } else if (o.todayIsTrain && !o.hasTodayWorkout && hour < 21) {
      badge = '今日开练';
      title = '今日计划：「' + esc(o.todayPlanTitle || '力量训练') + '」';
      desc = '准备度 ' + (o.readiness || 100) + ' 分。开启专注大卡片模式，健身房单手也能秒勾选。';
      ctaHtml = '<button type="button" class="btn btn-sm btn-primary" id="btn-now-start-workout">🏋️ 立即开练</button>';
    } else if (hour >= 21) {
      badge = '夜间恢复';
      title = '准备进入睡前放松与修复（建议 ' + esc(o.recommendedBedtime || '23:00') + ' 上床）';
      desc = '睡眠是最强的合法增肌补剂。顺手勾选今晚恢复微习惯，远离蓝光与咖啡因。';
      ctaHtml = '<button type="button" class="btn btn-sm btn-primary" data-goto-tab="sleep">查看睡眠计划</button>';
    } else {
      badge = '稳步推进';
      title = o.hasTodayWorkout ? '今日训练已达成，注意补水与蛋白恢复' : '主动恢复日 · 保持 8000 步与饮水节奏';
      desc = '连续记录 14 天以上即可获得高置信度 EWMA 动态 TDEE 校准。';
      ctaHtml = '<button type="button" class="btn btn-sm btn-primary" data-goto-tab="nutrition">看饮食余额</button>';
    }

    return (
      '<div class="card now-focus-card" id="dash-now-focus-card">' +
        '<div class="flex flex-wrap items-center justify-between gap-3">' +
          '<div style="min-width:0;flex:1;">' +
            '<div class="flex flex-wrap items-center gap-2 mb-1">' +
              '<span class="badge badge-primary">⚡ ' + esc(badge) + '</span>' +
              (o.checkinDue ? '<button type="button" class="badge badge-warning" id="btn-open-weekly-checkin" style="cursor:pointer;border:none;">📋 本周 30 秒周检待完成</button>' : '<button type="button" class="btn btn-xs btn-ghost" id="btn-open-weekly-checkin">📋 30秒周检</button>') +
              (o.showOnboardingBtn ? '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-onboarding">🚀 60秒建档</button>' : '') +
            '</div>' +
            '<div class="fw-700" style="font-size:15px;">' + title + '</div>' +
            '<div class="fs-12 text-muted mt-1" style="line-height:1.5;">' + esc(desc) + '</div>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2">' + ctaHtml + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // 7. Single-Hand Active Workout Focus Card Mode + RIR Pills + Superset
  // ==================================================================
  function getSupersetLabels(exercises) {
    const out = {};
    const groupCounts = {};
    const groupPos = {};
    (exercises || []).forEach(function (it) {
      if (it && it.supersetGroup) groupCounts[it.supersetGroup] = (groupCounts[it.supersetGroup] || 0) + 1;
    });
    (exercises || []).forEach(function (it, idx) {
      const gName = it && it.supersetGroup;
      if (gName && groupCounts[gName] >= 2) {
        groupPos[gName] = (groupPos[gName] || 0) + 1;
        out[idx] = gName + groupPos[gName];
      }
    });
    return out;
  }

  function renderActiveWorkoutFocusCardHtml(aw, uiState, EXERCISE_MAP, exerciseNotes, paCtx) {
    const exList = (aw && aw.exercises) || [];
    if (!exList.length) {
      return '<div class="card aw-focus-card" id="aw-focus-mode-card"><div class="fs-13 text-muted" style="text-align:center;padding:24px 0;">请先在下方添加一个动作后再开启专注打卡模式。</div></div>';
    }
    const ssLabels = getSupersetLabels(exList);
    const focusExIdx = clamp(Number(uiState.awFocusExIdx) || 0, 0, exList.length - 1);
    const item = exList[focusExIdx];
    const ex = EXERCISE_MAP[item.exerciseId] || { name: item.exerciseId, equipment: 'machine', restSec: 90 };
    const sets = item.sets || [];
    let sIdx = sets.findIndex(function (s) { return !s.done; });
    if (sIdx === -1) sIdx = Math.max(0, sets.length - 1);
    const st = sets[sIdx] || { weight: 0, reps: 10, rpe: 8, setType: 'working', done: false };
    const rpeVal = Number(st.rpe) || 8;
    const noteObj = (exerciseNotes && exerciseNotes[item.exerciseId]) || null;
    const loadMap = { total: '总重量', per_side: '单侧/每边', bw_plus: '自重+负重' };
    const specTxt = noteObj
      ? [noteObj.loadMode && loadMap[noteObj.loadMode], noteObj.seatPin, noteObj.note].filter(Boolean).join(' · ')
      : '';
    const doneCnt = sets.filter(function (s) { return s.done; }).length;
    const allDone = sets.length > 0 && doneCnt === sets.length;

    const rirOptions = [
      { rpe: 7, lbl: '余3 (RPE7)' },
      { rpe: 8, lbl: '余2 (RPE8)' },
      { rpe: 9, lbl: '余1 (RPE9)' },
      { rpe: 10, lbl: '力竭 (10)' }
    ];

    return (
      '<div class="card aw-focus-card" id="aw-focus-mode-card">' +
        '<div class="pill-row mb-3">' +
          exList.map(function (it, idx) {
            const em = EXERCISE_MAP[it.exerciseId];
            const shortNm = (em ? em.name : it.exerciseId).split('（')[0].slice(0, 7);
            const dCnt = (it.sets || []).filter(function (x) { return x.done; }).length;
            const ssTag = ssLabels[idx] ? ('[' + ssLabels[idx] + '] ') : '';
            return '<button type="button" class="pill' + (idx === focusExIdx ? ' active' : '') + '" data-focus-ex-pick="' + idx + '">' + esc(ssTag + shortNm) + ' ' + dCnt + '/' + (it.sets || []).length + '</button>';
          }).join('') +
        '</div>' +

        '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
          '<div>' +
            '<div class="flex flex-wrap items-center gap-2">' +
              (ssLabels[focusExIdx] ? '<span class="superset-badge">超级组 ' + esc(ssLabels[focusExIdx]) + '</span>' : '') +
              '<h3 class="card-title">' + (focusExIdx + 1) + '. ' + esc(ex.name) + '</h3>' +
            '</div>' +
            (specTxt ? '<div class="fs-12 text-primary mt-1" style="overflow-wrap:anywhere;">🏷 器械备忘：' + esc(specTxt) + '</div>' : '') +
          '</div>' +
          '<div class="flex flex-wrap gap-1">' +
            '<button type="button" class="btn btn-xs btn-secondary" data-vg-speak-ex="' + focusExIdx + '">🎙️ 语音要点</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" data-vg-open-ex="' + focusExIdx + '">📖 科学精讲</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" data-open-form-coach="' + esc(item.exerciseId) + '">📷 AI纠错</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" data-swap-aw-ex="' + focusExIdx + '">🔄 换平替</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" data-open-ex-note="' + esc(item.exerciseId) + '">🏷 器械备注</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" data-open-ex="' + esc(item.exerciseId) + '">看动作要点</button>' +
          '</div>' +
        '</div>' +

        ((g.FitCraftPostureAnatomy && g.FitCraftPostureAnatomy.renderWorkoutExAnatomyAndPostureHtml)
          ? g.FitCraftPostureAnatomy.renderWorkoutExAnatomyAndPostureHtml(ex, focusExIdx, paCtx)
          : '') +

        ((g.FitCraftV2 && g.FitCraftV2.renderAutoregBannerHtml && uiState && uiState.awAutoreg && uiState.awAutoreg[focusExIdx])
          ? g.FitCraftV2.renderAutoregBannerHtml(uiState.awAutoreg[focusExIdx], focusExIdx, item.exerciseId)
          : '') +

        (sets.length === 0
          ? '<div style="background:var(--secondary);border-radius:12px;padding:18px;text-align:center;">' +
              '<div class="fs-13 text-muted mb-3">当前动作还没有训练组，点击下方按钮立即添加第一组。</div>' +
              '<button type="button" class="btn btn-primary aw-focus-big-btn" data-add-set="' + focusExIdx + '">+ 添加一组</button>' +
            '</div>'
          : '<div style="background:var(--secondary);border-radius:12px;padding:16px;text-align:center;">' +
              '<div class="fs-12 text-muted mb-2">' + (allDone ? '🎉 本动作全部组已完成！' : ('当前专注：第 <strong>' + (sIdx + 1) + '</strong> / ' + sets.length + ' 组' + (st.setType === 'warmup' ? '（热身W）' : (st.setType === 'drop' ? '（递减D）' : '')))) + '</div>' +
              '<div class="grid grid-2" style="gap:12px;margin-bottom:14px;">' +
                '<div>' +
                  '<div class="fs-12 text-muted">重量 (kg)</div>' +
                  '<div class="fs-24 fw-700 tabular mt-1" id="aw-focus-weight-val">' + st.weight + '</div>' +
                  '<div class="flex justify-center gap-2 mt-2">' +
                    '<button type="button" class="btn btn-sm btn-secondary aw-focus-step-btn" data-focus-weight-delta="' + focusExIdx + ':' + sIdx + ':-2.5">-2.5</button>' +
                    '<button type="button" class="btn btn-sm btn-secondary aw-focus-step-btn" data-focus-weight-delta="' + focusExIdx + ':' + sIdx + ':2.5">+2.5</button>' +
                  '</div>' +
                '</div>' +
                '<div>' +
                  '<div class="fs-12 text-muted">次数 (次)</div>' +
                  '<div class="fs-24 fw-700 tabular mt-1" id="aw-focus-reps-val">' + st.reps + '</div>' +
                  '<div class="flex justify-center gap-2 mt-2">' +
                    '<button type="button" class="btn btn-sm btn-secondary aw-focus-step-btn" data-focus-reps-delta="' + focusExIdx + ':' + sIdx + ':-1">-1</button>' +
                    '<button type="button" class="btn btn-sm btn-secondary aw-focus-step-btn" data-focus-reps-delta="' + focusExIdx + ':' + sIdx + ':1">+1</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              '<div class="fs-12 text-muted mb-1">主观余力 RIR 快选（自动映射 RPE，决定有效刺激组）</div>' +
              '<div class="rir-pill-row mb-3">' +
                rirOptions.map(function (ro) {
                  const active = Math.abs(rpeVal - ro.rpe) < 0.4;
                  return '<button type="button" class="pill' + (active ? ' active' : '') + '" data-set-rir="' + focusExIdx + ':' + sIdx + ':' + ro.rpe + '">' + ro.lbl + '</button>';
                }).join('') +
              '</div>' +

              '<button type="button" class="btn btn-primary aw-focus-big-btn" data-focus-complete-set="' + focusExIdx + ':' + sIdx + '">' +
                (st.done ? '✓ 已完成（点此切换下个未完成动作）' : ('✓ 完成第 ' + (sIdx + 1) + ' 组（' + st.weight + 'kg × ' + st.reps + '）')) +
              '</button>' +
            '</div>') +
      '</div>'
    );
  }

  // ==================================================================
  // 8. Macro-Fit Meal Solver ("剩预算吃什么")
  // ==================================================================
  function solveMacroFitMeals(remainKcal, remainP, remainC, remainF, allFoods) {
    const hasK = remainKcal !== undefined && remainKcal !== null && remainKcal !== '' && isFinite(Number(remainKcal));
    const hasP = remainP !== undefined && remainP !== null && remainP !== '' && isFinite(Number(remainP));
    const hasF = remainF !== undefined && remainF !== null && remainF !== '' && isFinite(Number(remainF));
    const rawK = hasK ? Math.round(Number(remainKcal)) : 400;
    if (rawK < 80) {
      return [];
    }
    const rk = Math.max(80, rawK);
    const rp = Math.max(0, hasP ? Math.round(Number(remainP)) : 30);
    const rf = Math.max(0, hasF ? Math.round(Number(remainF)) : 12);
    const foods = Array.isArray(allFoods) ? allFoods : [];
    const pick = function (ids, cat) {
      const list = foods.filter(function (f) { return ids.indexOf(f.id) !== -1; });
      if (list.length) return list;
      return foods.filter(function (f) { return f.category === cat && Number(f.kcal) > 0; }).slice(0, 6);
    };
    const proteins = pick(['chicken_breast', 'shrimp_peeled', 'basa_fish', 'beef_shank', 'boiled_egg', 'egg_white', 'whey_protein', 'soft_tofu', 'tuna_water'], 'protein');
    const carbs = pick(['white_rice', 'brown_rice', 'sweet_potato', 'corn_cob', 'whole_wheat_bread', 'oatmeal_dry', 'soba_noodles'], 'carb');
    const vegs = pick(['broccoli', 'lettuce', 'cucumber', 'spinach', 'tomato'], 'veg');

    const strategies = [
      { title: '高蛋白稳饱腹正餐', proIdx: 0, carbIdx: 0, vegIdx: 0, tag: '均衡推荐' },
      { title: '极简低碳快手补蛋白', proIdx: 1 % proteins.length, carbIdx: -1, vegIdx: Math.min(1, vegs.length - 1), tag: '控卡低脂' },
      { title: '高纤维抗饿轻食拼盘', proIdx: 2 % proteins.length, carbIdx: Math.min(2, carbs.length - 1), vegIdx: Math.min(2, vegs.length - 1), tag: '高饱腹' }
    ];

    const combos = strategies.map(function (st) {
      const pFood = proteins[st.proIdx] || foods[0];
      const vFood = vegs[st.vegIdx] || null;
      const cFood = st.carbIdx >= 0 ? carbs[st.carbIdx] : null;
      if (!pFood) return null;

      const items = [];
      let pGrams = clamp(Math.round(((rp * (cFood ? 0.85 : 0.95)) / Math.max(1, Number(pFood.p) || 18)) * 100 / 10) * 10, 30, 300);
      if (/whey|蛋白粉/.test(pFood.name)) pGrams = clamp(Math.round(rp / Math.max(1, pFood.p) * 100 / 5) * 5, 20, 60);
      const pKcal = Math.round((Number(pFood.kcal) || 0) * pGrams / 100);
      if (pKcal > rk * 0.92) {
        pGrams = Math.max(20, Math.round((rk * 0.85) / Math.max(1, Number(pFood.kcal) || 100) * 100 / 5) * 5);
      }
      items.push({ foodId: pFood.id, name: pFood.name, grams: pGrams, kcal: Math.round(pFood.kcal * pGrams / 100), p: round1(pFood.p * pGrams / 100), c: round1(pFood.c * pGrams / 100), f: round1(pFood.f * pGrams / 100) });

      let usedK = items[0].kcal;
      if (vFood && rk - usedK >= 40) {
        const vg = 150;
        const vk = Math.round(vFood.kcal * vg / 100);
        items.push({ foodId: vFood.id, name: vFood.name, grams: vg, kcal: vk, p: round1(vFood.p * vg / 100), c: round1(vFood.c * vg / 100), f: round1(vFood.f * vg / 100) });
        usedK += vk;
      }
      if (cFood && rk - usedK >= 60) {
        const leftK = Math.max(0, rk - usedK);
        const cg = clamp(Math.round((leftK / Math.max(1, cFood.kcal)) * 100 / 10) * 10, 30, 260);
        const ck = Math.round(cFood.kcal * cg / 100);
        items.push({ foodId: cFood.id, name: cFood.name, grams: cg, kcal: ck, p: round1(cFood.p * cg / 100), c: round1(cFood.c * cg / 100), f: round1(cFood.f * cg / 100) });
      }
      const totK = items.reduce(function (s, x) { return s + x.kcal; }, 0);
      const totP = round1(items.reduce(function (s, x) { return s + x.p; }, 0));
      const totC = round1(items.reduce(function (s, x) { return s + x.c; }, 0));
      const totF = round1(items.reduce(function (s, x) { return s + x.f; }, 0));
      return {
        title: st.title,
        tag: st.tag,
        items: items,
        totK: totK,
        totP: totP,
        totC: totC,
        totF: totF,
        fatOk: totF <= rf + 6
      };
    }).filter(Boolean);

    return combos;
  }

  function renderMacroSolverModalBody(rem, combos, mealKey, MEAL_NAMES) {
    const mk = mealKey || 'dinner';
    const mealLabel = (MEAL_NAMES && MEAL_NAMES[mk]) || '晚餐';
    return (
      '<div class="space-y-3" id="macro-solver-root">' +
        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="fs-13 fw-600 tabular">当前剩余预算：' + Math.max(0, Math.round(rem.kcal)) + ' kcal · 蛋白缺口 ' + Math.max(0, Math.round(rem.p)) + 'g · 脂肪上限约 ' + Math.max(0, Math.round(rem.f)) + 'g</div>' +
          '<div class="fs-12 text-muted mt-1">系统自动从 181 种内置食物中反向组合出 3 套精准贴合剩余配额的方案，一键填入【' + esc(mealLabel) + '】。</div>' +
        '</div>' +
        (combos.length === 0
          ? '<div class="card" style="padding:14px;text-align:center;"><div class="fw-600 fs-13">今日剩余热量预算已不足 80 kcal</div><div class="fs-12 text-muted mt-1">无需强行加餐；如确有明显饥饿感或蛋白缺口较大，可补充 1 个水煮蛋白、黄瓜/生菜或明日按正常节奏恢复。</div></div>'
          : combos.map(function (cb, idx) {
          return '<div class="card" style="padding:12px;">' +
            '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
              '<div class="flex items-center gap-2"><span class="badge badge-primary">' + esc(cb.tag) + '</span><span class="fw-600 fs-13">' + esc(cb.title) + '</span></div>' +
              '<span class="fs-12 fw-700 tabular text-primary">' + cb.totK + ' kcal · P ' + cb.totP + 'g / C ' + cb.totC + 'g / F ' + cb.totF + 'g</span>' +
            '</div>' +
            '<div class="space-y-1 fs-12 mb-2">' +
              cb.items.map(function (it) {
                return '<div class="flex justify-between tabular"><span>' + esc(it.name) + '</span><strong>' + it.grams + 'g (' + it.kcal + ' kcal)</strong></div>';
              }).join('') +
            '</div>' +
            '<div class="flex justify-end"><button type="button" class="btn btn-sm btn-primary" data-commit-solver-combo="' + idx + '">+ 一键填入【' + esc(mealLabel) + '】</button></div>' +
          '</div>';
        }).join('')) +
        '<div class="modal-sticky-footer modal-sticky-footer-actions">' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-close-modal-inner">关闭</button>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // 9. 60-Second Onboarding Wizard
  // ==================================================================
  function renderOnboardingWizardModalBody(profile, dietPrefs, matcherPrefs) {
    const p = profile || {};
    const dp = dietPrefs || {};
    const mp = matcherPrefs || {};
    return (
      '<div class="space-y-3" id="onboarding-wizard-root">' +
        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="fw-600 fs-13 mb-2">第 1 步：身体数据与核心目标</div>' +
          '<div class="grid grid-3 kpi-grid-2" style="gap:8px;">' +
            '<div class="form-group"><label class="form-label" for="ob-gender">性别</label><select id="ob-gender" class="select"><option value="male"' + (p.gender === 'male' ? ' selected' : '') + '>男</option><option value="female"' + (p.gender === 'female' ? ' selected' : '') + '>女</option></select></div>' +
            '<div class="form-group"><label class="form-label" for="ob-age">年龄</label><input id="ob-age" type="number" min="14" max="85" class="input input-sm tabular" value="' + (p.age || 28) + '"/></div>' +
            '<div class="form-group"><label class="form-label" for="ob-height">身高(cm)</label><input id="ob-height" type="number" min="130" max="220" class="input input-sm tabular" value="' + (p.height || 175) + '"/></div>' +
            '<div class="form-group"><label class="form-label" for="ob-weight">体重(kg)</label><input id="ob-weight" type="number" min="35" max="200" step="0.1" class="input input-sm tabular" value="' + (p.weight || 72) + '"/></div>' +
            '<div class="form-group"><label class="form-label" for="ob-target-weight">目标体重(kg)</label><input id="ob-target-weight" type="number" min="35" max="200" step="0.1" class="input input-sm tabular" value="' + (p.targetWeight || 68) + '"/></div>' +
            '<div class="form-group"><label class="form-label" for="ob-goal">阶段目标</label><select id="ob-goal" class="select">' +
              '<option value="std_cut"' + (p.goal === 'std_cut' ? ' selected' : '') + '>标准减脂</option>' +
              '<option value="mild_cut"' + (p.goal === 'mild_cut' ? ' selected' : '') + '>温和减脂</option>' +
              '<option value="recomp"' + ((!p.goal || p.goal === 'recomp') ? ' selected' : '') + '>增肌减脂重组</option>' +
              '<option value="lean_bulk"' + (p.goal === 'lean_bulk' ? ' selected' : '') + '>精瘦增肌</option>' +
            '</select></div>' +
          '</div>' +
        '</div>' +
        '<div class="card" style="padding:12px;">' +
          '<div class="fw-600 fs-13 mb-2">第 2 步：训练环境与器械偏好</div>' +
          '<div class="grid grid-3 kpi-grid-2" style="gap:8px;">' +
            '<div class="form-group"><label class="form-label" for="ob-equip">训练场地</label><select id="ob-equip" class="select"><option value="gym"' + ((!mp.equipment || mp.equipment === 'gym') ? ' selected' : '') + '>商用健身房</option><option value="dumbbell"' + (mp.equipment === 'dumbbell' ? ' selected' : '') + '>居家哑铃</option><option value="bodyweight"' + (mp.equipment === 'bodyweight' ? ' selected' : '') + '>徒手自重</option></select></div>' +
            '<div class="form-group"><label class="form-label" for="ob-days">每周训练天数</label><select id="ob-days" class="select"><option value="3"' + (Number(mp.daysPerWeek) === 3 ? ' selected' : '') + '>3 天</option><option value="4"' + ((!mp.daysPerWeek || Number(mp.daysPerWeek) === 4) ? ' selected' : '') + '>4 天</option><option value="5"' + (Number(mp.daysPerWeek) === 5 ? ' selected' : '') + '>5 天</option><option value="6"' + (Number(mp.daysPerWeek) === 6 ? ' selected' : '') + '>6 天</option></select></div>' +
            '<div class="form-group"><label class="form-label" for="ob-level">训练经验</label><select id="ob-level" class="select"><option value="beginner"' + (mp.level === 'beginner' ? ' selected' : '') + '>新手(&lt;6个月)</option><option value="intermediate"' + ((!mp.level || mp.level === 'intermediate') ? ' selected' : '') + '>中阶(0.5–2年)</option><option value="advanced"' + (mp.level === 'advanced' ? ' selected' : '') + '>高阶(2年+)</option></select></div>' +
          '</div>' +
        '</div>' +
        '<div class="card" style="padding:12px;">' +
          '<div class="fw-600 fs-13 mb-2">第 3 步：饮食习惯（自动匹配卫健委地区食谱）</div>' +
          '<div class="grid grid-2" style="gap:8px;">' +
            '<div class="form-group"><label class="form-label" for="ob-region">地区口味</label><select id="ob-region" class="select"><option value="auto">智能综合推荐</option><option value="north"' + (dp.region === 'north' ? ' selected' : '') + '>华北</option><option value="east"' + (dp.region === 'east' ? ' selected' : '') + '>华东</option><option value="south"' + (dp.region === 'south' ? ' selected' : '') + '>华南</option><option value="southwest"' + (dp.region === 'southwest' ? ' selected' : '') + '>西南</option><option value="northeast"' + (dp.region === 'northeast' ? ' selected' : '') + '>东北</option><option value="northwest"' + (dp.region === 'northwest' ? ' selected' : '') + '>西北</option><option value="central"' + (dp.region === 'central' ? ' selected' : '') + '>华中</option><option value="fitness"' + (dp.region === 'fitness' ? ' selected' : '') + '>标准备餐</option></select></div>' +
            '<div class="form-group"><label class="form-label" for="ob-flavor">烹调偏好</label><select id="ob-flavor" class="select"><option value="balanced"' + (dp.flavor === 'balanced' ? ' selected' : '') + '>均衡家常</option><option value="light"' + (dp.flavor === 'light' ? ' selected' : '') + '>清淡少油</option><option value="quick"' + (dp.flavor === 'quick' ? ' selected' : '') + '>上班族快手</option><option value="spicy"' + (dp.flavor === 'spicy' ? ' selected' : '') + '>香辣开胃</option></select></div>' +
          '</div>' +
        '</div>' +
        '<div class="modal-sticky-footer modal-sticky-footer-actions">' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-onboarding-skip">跳过，先看工作台</button>' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-onboarding-finish">✓ 完成建档并匹配课表</button>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // 10. 30-Second Weekly Check-in Ritual
  // ==================================================================
  function renderWeeklyCheckinModalBody(review7, adaptive, forecast) {
    const cur = (review7 && review7.current) || { proteinHitPct: 0, prNames: [], strengthSessions: 0, cardioMin: 0 };
    const ad = adaptive || { enoughData: false, suggestedOffset: 0, currentOffset: 0, confidenceLabel: '数据积累中', observedTdee: 0 };
    const fc = forecast || { waistDelta: null, weeklyRateKg: 0, isRecomp: false, isPlateau: false };
    return (
      '<div class="space-y-3" id="weekly-checkin-root">' +
        '<div class="grid grid-2 kpi-grid-2" style="gap:10px;">' +
          '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-12 text-muted">EWMA 趋势斜率</div><div class="fs-20 fw-700 tabular mt-1">' + (fc.weeklyRateKg > 0 ? '+' : '') + fc.weeklyRateKg + ' kg/周</div><div class="fs-12 text-muted">' + esc(ad.confidenceLabel || '趋势追踪') + '</div></div>' +
          '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-12 text-muted">腰围变化 / 状态</div><div class="fs-20 fw-700 tabular mt-1">' + (fc.waistDelta !== null ? ((fc.waistDelta > 0 ? '+' : '') + fc.waistDelta + ' cm') : '--') + '</div><div class="fs-12 text-muted">' + (fc.isRecomp ? '✨ 黄金重组期' : (fc.isPlateau ? '⚠ 疑似平台期' : '节奏正常')) + '</div></div>' +
          '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-12 text-muted">近 7 天训练</div><div class="fs-20 fw-700 tabular mt-1">' + cur.strengthSessions + ' 练 / ' + cur.cardioMin + ' 分</div><div class="fs-12 text-muted">破纪录 ' + (cur.prNames ? cur.prNames.length : 0) + ' 项</div></div>' +
          '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-12 text-muted">蛋白达标率</div><div class="fs-20 fw-700 tabular mt-1">' + cur.proteinHitPct + '%</div><div class="fs-12 text-muted">推荐偏移 ' + (ad.suggestedOffset >= 0 ? '+' : '') + ad.suggestedOffset + ' kcal</div></div>' +
        '</div>' +
        '<div class="card" style="padding:12px;">' +
          '<div class="fw-600 fs-13 mb-2">请选择本周教练决策（完成后记入周检历史）：</div>' +
          '<div class="space-y-2">' +
            '<button type="button" class="btn btn-sm btn-secondary" style="width:100%;justify-content:flex-start;" id="btn-checkin-keep">✓ 维持当前热量与课表，继续稳步执行</button>' +
            '<button type="button" class="btn btn-sm btn-primary" style="width:100%;justify-content:flex-start;" id="btn-checkin-apply-tdee" data-offset="' + (ad.suggestedOffset || 0) + '">⚖️ 应用动态热量校准（' + ((ad.suggestedOffset || 0) >= 0 ? '+' : '') + (ad.suggestedOffset || 0) + ' kcal）</button>' +
            '<button type="button" class="btn btn-sm btn-secondary" style="width:100%;justify-content:flex-start;" id="btn-checkin-deload">🛌 下周进入主动减载周（重量 -20% 恢复神经疲劳）</button>' +
          '</div>' +
        '</div>' +
        '<div class="modal-sticky-footer modal-sticky-footer-actions">' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-close-modal-inner">稍后再检</button>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // 11. Exercise Equipment Spec & Seat/Pin Notes Modal
  // ==================================================================
  function renderExerciseNoteModalBody(ex, noteObj) {
    const n = noteObj || { loadMode: 'total', seatPin: '', note: '' };
    return (
      '<div class="space-y-3" id="ex-note-modal-root" data-ex-id="' + esc(ex.id) + '">' +
        '<div class="form-group"><label class="form-label" for="ex-note-load-mode">器械计量口径（防止单边/双边记混）</label>' +
          '<select id="ex-note-load-mode" class="select">' +
            '<option value="total"' + ((!n.loadMode || n.loadMode === 'total') ? ' selected' : '') + '>双边总重量（如插销片总重/杠铃含杆）</option>' +
            '<option value="per_side"' + (n.loadMode === 'per_side' ? ' selected' : '') + '>单侧 / 每边配重（如哑铃单手/悍马单侧）</option>' +
            '<option value="bw_plus"' + (n.loadMode === 'bw_plus' ? ' selected' : '') + '>自重 + 附加负重</option>' +
          '</select>' +
        '</div>' +
        '<div class="form-group"><label class="form-label" for="ex-note-seat-pin">座椅 / 滑轮档位</label><input id="ex-note-seat-pin" type="text" class="input" placeholder="如：座椅第 3 格 · 胸垫第 2 孔 · 滑轮最高档" value="' + esc(n.seatPin || '') + '"/></div>' +
        '<div class="form-group"><label class="form-label" for="ex-note-text">个人动作备注</label><textarea id="ex-note-text" class="input" rows="2" placeholder="如：双绳索比单滑轮轻一半；手腕戴护腕更稳">' + esc(n.note || '') + '</textarea></div>' +
        '<div class="modal-sticky-footer modal-sticky-footer-actions">' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-save-ex-note">✓ 保存器械备忘</button>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // 12. Local 7-Day Rolling Auto-Snapshot Store (IndexedDB + Fallback)
  // ==================================================================
  const SNAP_DB = 'fitcraft_snapshots_v1';
  const SNAP_STORE = 'snapshots';
  const SNAP_LS_KEY = 'fitcraft_snapshots_v1_ls';
  const MAX_SNAPS = 7;

  const LocalSnapshotStore = {
    _cache: [],
    _backend: 'localStorage',
    _db: null,
    _initPromise: null,
    _openDb: function () {
      return new Promise(function (resolve, reject) {
        if (typeof indexedDB === 'undefined' || !indexedDB.open) {
          reject(new Error('no_idb'));
          return;
        }
        try {
          const req = indexedDB.open(SNAP_DB, 1);
          req.onupgradeneeded = function (ev) {
            const db = ev.target.result;
            if (!db.objectStoreNames.contains(SNAP_STORE)) {
              db.createObjectStore(SNAP_STORE, { keyPath: 'id' });
            }
          };
          req.onsuccess = function (ev) { resolve(ev.target.result); };
          req.onerror = function () { reject(req.error || new Error('idb_err')); };
        } catch (e) {
          reject(e);
        }
      });
    },
    init: function (onReady) {
      const self = this;
      if (self._initPromise) return self._initPromise;
      self._initPromise = self._openDb().then(function (db) {
        self._db = db;
        self._backend = 'IndexedDB';
        return new Promise(function (resolve) {
          try {
            const tx = db.transaction(SNAP_STORE, 'readonly');
            const req = tx.objectStore(SNAP_STORE).getAll();
            req.onsuccess = function () {
              const rows = Array.isArray(req.result) ? req.result : [];
              const mergedMap = {};
              rows.concat(self._cache || []).forEach(function (r) {
                if (r && r.id && (!mergedMap[r.id] || (r.ts || 0) >= (mergedMap[r.id].ts || 0))) {
                  mergedMap[r.id] = r;
                }
              });
              const merged = Object.keys(mergedMap).map(function (k) { return mergedMap[k]; });
              merged.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
              self._cache = merged.slice(0, MAX_SNAPS);
              if (onReady) onReady(self._cache);
              resolve(self._cache);
            };
            req.onerror = function () { resolve(self._cache); };
          } catch (e) { resolve(self._cache); }
        });
      }).catch(function () {
        self._backend = 'localStorage';
        try {
          const raw = g.localStorage && g.localStorage.getItem(SNAP_LS_KEY);
          const rows = raw ? JSON.parse(raw) : [];
          const mergedMap = {};
          (Array.isArray(rows) ? rows : []).concat(self._cache || []).forEach(function (r) {
            if (r && r.id && (!mergedMap[r.id] || (r.ts || 0) >= (mergedMap[r.id].ts || 0))) mergedMap[r.id] = r;
          });
          self._cache = Object.keys(mergedMap).map(function (k) { return mergedMap[k]; }).sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }).slice(0, 1);
        } catch (e) { self._cache = []; }
        if (onReady) onReady(self._cache);
        return self._cache;
      });
      return self._initPromise;
    },
    list: function () {
      return this._cache.slice();
    },
    getById: function (id) {
      return this._cache.find(function (s) { return s.id === id; }) || null;
    },
    capture: function (appState, label, force) {
      if (!appState || typeof appState !== 'object') return false;
      const dateStr = localDateStr();
      const autoId = 'auto_' + dateStr;
      const id = force ? ('manual_' + Date.now()) : autoId;
      if (!force && this._cache.some(function (s) { return s.id === autoId; })) return false;
      let serialized = '';
      try { serialized = JSON.stringify(appState); } catch (e) { return false; }
      const kb = round1(serialized.length / 1024);
      const rec = {
        id: id,
        date: dateStr,
        ts: Date.now(),
        label: label || (force ? '手动快照' : '每日自动快照'),
        workouts: (appState.workouts || []).length,
        kb: kb,
        payload: serialized
      };
      this._cache = [rec].concat(this._cache.filter(function (s) { return s.id !== id; }));
      const maxKeep = this._backend === 'IndexedDB' ? MAX_SNAPS : 1;
      const pruned = this._cache.slice(maxKeep);
      this._cache = this._cache.slice(0, maxKeep);

      if (this._db) {
        try {
          const tx = this._db.transaction(SNAP_STORE, 'readwrite');
          const store = tx.objectStore(SNAP_STORE);
          store.put(rec);
          pruned.forEach(function (old) { store.delete(old.id); });
        } catch (e) {}
      } else if (serialized.length <= 300000) {
        try {
          if (g.localStorage) g.localStorage.setItem(SNAP_LS_KEY, JSON.stringify(this._cache));
        } catch (e) {}
      }
      return true;
    }
  };

  function renderSnapshotsCardHtml(snapshots, backend) {
    const list = Array.isArray(snapshots) ? snapshots : [];
    return (
      '<div class="card" id="body-snapshots-card" style="background:var(--secondary);padding:12px;">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
          '<div><div class="fw-600 fs-13">🕒 本地 7 天滚动防呆快照</div><div class="fs-12 text-muted">每日自动备份一份，防误删或同步覆盖（' + esc(backend || 'localStorage') + '）</div></div>' +
          '<button type="button" class="btn btn-xs btn-primary" id="btn-create-snapshot">+ 立即拍快照</button>' +
        '</div>' +
        (list.length === 0
          ? '<div class="fs-12 text-muted">暂无历史快照，点击上方按钮可随时保存一份回滚点。</div>'
          : '<div class="space-y-1">' + list.map(function (sn) {
              const dt = sn.ts ? new Date(sn.ts) : null;
              const tm = dt ? (String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0')) : '';
              return '<div class="flex flex-wrap items-center justify-between gap-2 fs-12 tabular" style="padding:6px 8px;border-radius:7px;background:var(--card);border:1px solid var(--card-border);">' +
                '<span><strong>' + esc(sn.date) + ' ' + tm + '</strong> · ' + esc(sn.label) + '（' + sn.workouts + ' 次训练 · ' + sn.kb + ' KB）</span>' +
                '<button type="button" class="btn btn-xs btn-secondary" data-restore-snapshot="' + esc(sn.id) + '">回滚到此</button>' +
              '</div>';
            }).join('') + '</div>') +
      '</div>'
    );
  }


  // ==================================================================
  // 13. 1RM Calibration Card Status & Output Helpers
  // ==================================================================
  function renderRmGroupChipsHtml(strengthCalibs, activeExId, INSIGHTS, EXERCISE_MAP) {
    const groups = (INSIGHTS && INSIGHTS.STRENGTH_GROUPS) || [];
    const pick = INSIGHTS && INSIGHTS.pickGroupAnchorCalib;
    const getGrp = INSIGHTS && INSIGHTS.getStrengthGroup;
    const activeGrp = (getGrp && activeExId && EXERCISE_MAP && EXERCISE_MAP[activeExId]) ? getGrp(EXERCISE_MAP[activeExId]) : '';
    const map = strengthCalibs || {};
    return '<div class="grid grid-3 kpi-grid-2 mb-2" style="gap:6px;">' +
      groups.map(function (gr) {
        const anchor = pick ? pick(map, gr.id, EXERCISE_MAP) : null;
        const isAct = activeGrp === gr.id;
        return '<button type="button" data-rm-group="' + esc(gr.id) + '" style="text-align:left;padding:7px 9px;border-radius:8px;cursor:pointer;border:1px solid ' + (isAct ? 'var(--primary)' : (anchor ? 'var(--success)' : 'var(--card-border)')) + ';background:' + (isAct ? 'var(--accent)' : 'var(--secondary)') + ';">' +
          '<div class="flex items-center justify-between gap-1 fs-12 fw-600"><span>' + esc(gr.label) + '</span><span>' + (anchor ? '✅' : '○') + '</span></div>' +
          '<div class="fs-11 text-muted tabular mt-1">' + (anchor ? ('1RM ' + anchor.est1RM + 'kg') : '按体重推算') + '</div>' +
        '</button>';
      }).join('') +
    '</div>';
  }

  function renderRmCalibStatusHtml(strengthCalibs, activeExId, INSIGHTS, EXERCISE_MAP) {
    const map = strengthCalibs && typeof strengthCalibs === 'object' ? strengthCalibs : {};
    const keys = Object.keys(map).filter(function (k) { return map[k] && Number(map[k].est1RM) > 0; });
    const curCal = activeExId && map[activeExId] && Number(map[activeExId].est1RM) > 0 ? map[activeExId] : null;
    const groups = (INSIGHTS && INSIGHTS.STRENGTH_GROUPS) || [];
    const pick = INSIGHTS && INSIGHTS.pickGroupAnchorCalib;
    const hitCnt = groups.filter(function (gr) { return pick && pick(map, gr.id, EXERCISE_MAP); }).length;
    const exName = curCal && EXERCISE_MAP && EXERCISE_MAP[activeExId] ? EXERCISE_MAP[activeExId].name.split('（')[0] : activeExId;
    return (
      '<div class="fs-12">' +
        (curCal
          ? '<span class="badge badge-success">✅ ' + esc(exName) + '：1RM ' + curCal.est1RM + 'kg</span> '
          : '<span class="text-muted">仅联动同动作链，跨链独立互不干扰（已校准 ' + hitCnt + '/5 链）</span>') +
      '</div>' +
      '<div class="flex flex-wrap gap-1">' +
        '<button type="button" class="btn btn-xs btn-secondary" id="btn-import-rm-from-history">导入历史实测</button>' +
        (curCal ? '<button type="button" class="btn btn-xs btn-secondary" id="btn-remove-cur-rm-calib">清除此动作</button>' : '') +
        (keys.length > 0 ? '<button type="button" class="btn btn-xs btn-secondary" id="btn-reset-rm-calib">全部重置</button>' : '') +
      '</div>'
    );
  }

  function render1RMOutputHtml(weight, reps, CalcEngine) {
    const res = CalcEngine.estimate1RM(weight, reps);
    const pcts = [
      { p: 95, reps: '2次', label: '最大力量峰值' },
      { p: 85, reps: '5-6次', label: '复合力量增长' },
      { p: 75, reps: '8-10次', label: '黄金肌肥大区间' },
      { p: 65, reps: '12-15次', label: '代谢泵感/耐力' }
    ];
    return (
      '<div class="flex items-center justify-between p-2 mb-2" style="background:var(--secondary);padding:10px 12px;border-radius:8px;">' +
        '<div><div class="fs-12 text-muted">综合预估 1RM（Epley &amp; Brzycki/Lombardi 均值）</div><div class="fs-20 fw-700 text-primary tabular">' + res.avg + ' kg</div></div>' +
        '<div class="fs-12 text-muted tabular">Epley: ' + res.epley + 'kg · Brzycki: ' + res.brzycki + 'kg</div>' +
      '</div>' +
      '<div class="table-wrap"><table><thead><tr><th>强度</th><th>参考重量</th><th>推荐次数</th><th>训练侧重</th></tr></thead><tbody>' +
        pcts.map(function (row) {
          const wt = round1(res.avg * row.p / 100);
          return '<tr><td class="tabular fw-600">' + row.p + '%</td><td class="tabular">' + wt + ' kg</td><td>' + row.reps + '</td><td class="text-muted">' + row.label + '</td></tr>';
        }).join('') +
      '</tbody></table></div>'
    );
  }

  function renderRmEstimatorCardHtml(strengthCalibs, uiState, allExercises, EXERCISE_MAP, INSIGHTS) {
    const map = strengthCalibs && typeof strengthCalibs === 'object' ? strengthCalibs : {};
    const rmExId = uiState.rmExerciseId || 'barbell_bench_press';
    const curCal = map[rmExId] && Number(map[rmExId].est1RM) > 0 ? map[rmExId] : null;
    const rmW = curCal ? curCal.weight : uiState.rmWeight;
    const rmR = curCal ? curCal.reps : uiState.rmReps;
    const weightedEx = (allExercises || []).filter(function (e) { return e.equipment !== 'bodyweight' && e.equipment !== 'cardio_eq' && e.muscle !== 'cardio' && e.muscle !== 'warmup' && e.muscle !== 'stretch'; });
    return '<div class="card" id="rm-estimator-card">' +
      '<div class="card-header">' +
        '<div><h3 class="card-title">分动作链 1RM 力量校准与配重推算</h3><p class="card-sub">胸推 / 推肩 / 背拉 / 腿蹲 / 后链 5 条动作链独立计算，绝不拿卧推硬套深蹲或下拉</p></div>' +
      '</div>' +
      '<div id="rm-group-chips">' + renderRmGroupChipsHtml(map, rmExId, INSIGHTS, EXERCISE_MAP) + '</div>' +
      '<div class="form-group mb-2"><label class="form-label" for="rm-ex-select">当前校准动作（改重量/次数实时联动所属动作链）</label><select id="rm-ex-select" class="select">' +
        weightedEx.map(function (ex) {
          const mark = map[ex.id] && map[ex.id].est1RM > 0 ? (' [1RM ' + map[ex.id].est1RM + 'kg]') : '';
          return '<option value="' + esc(ex.id) + '"' + (ex.id === rmExId ? ' selected' : '') + '>' + esc(ex.name + mark) + '</option>';
        }).join('') +
      '</select></div>' +
      '<div class="grid grid-2 kpi-grid-2" style="gap:10px">' +
        '<div class="form-group"><label class="form-label" for="rm-weight">完成重量 (kg)</label><input id="rm-weight" type="number" min="2" max="400" step="2.5" value="' + esc(rmW) + '" class="input tabular"/></div>' +
        '<div class="form-group"><label class="form-label" for="rm-reps">完成次数 (1-20次)</label><input id="rm-reps" type="number" min="1" max="20" step="1" value="' + esc(rmR) + '" class="input tabular"/></div>' +
      '</div>' +
      '<div class="flex flex-wrap items-center justify-between gap-2 mt-2" id="rm-calib-status">' + renderRmCalibStatusHtml(map, rmExId, INSIGHTS, EXERCISE_MAP) + '</div>' +
      '<div id="rm-output" class="mt-3"></div>' +
    '</div>';
  }


  function handleRmClick(target, ctx) {
    const id = target.id;
    const appState = ctx.appState, uiState = ctx.uiState, INSIGHTS = ctx.INSIGHTS, EXERCISE_MAP = ctx.EXERCISE_MAP, CalcEngine = ctx.CalcEngine;
    const prefill = function (exId, preferCalib) {
      uiState.rmExerciseId = exId;
      const cal = appState.strengthCalibs && appState.strengthCalibs[exId];
      if (cal) { uiState.rmWeight = cal.weight; uiState.rmReps = cal.reps; }
      else if (INSIGHTS.recommendExerciseWeight) {
        const r = INSIGHTS.recommendExerciseWeight(ctx.buildInsightsContext(), exId, 8, 8, { preferHistory: false, preferCalib: preferCalib });
        if (r && r.weight > 0) { uiState.rmWeight = r.weight; uiState.rmReps = 8; }
      }
    };
    if (target.hasAttribute('data-rm-group')) {
      const gid = target.getAttribute('data-rm-group');
      const gMeta = (INSIGHTS.STRENGTH_GROUPS || []).find(function (gr) { return gr.id === gid; });
      const anc = INSIGHTS.pickGroupAnchorCalib ? INSIGHTS.pickGroupAnchorCalib(appState.strengthCalibs, gid, EXERCISE_MAP) : null;
      prefill((anc && anc.exerciseId) || (gMeta && gMeta.anchorId) || 'barbell_bench_press', false);
      ctx.renderApp(); return true;
    }
    if (target.hasAttribute('data-open-ex-calib')) {
      prefill(target.getAttribute('data-open-ex-calib'), true);
      uiState.activeTab = 'calculator'; ctx.renderApp();
      const card = typeof document !== 'undefined' ? document.getElementById('rm-estimator-card') : null;
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return true;
    }
    if (id === 'btn-import-rm-from-history') {
      const imported = INSIGHTS.extractStrengthCalibsFromHistory ? INSIGHTS.extractStrengthCalibsFromHistory(appState, EXERCISE_MAP, CalcEngine) : {};
      const keys = Object.keys(imported);
      if (!keys.length) { ctx.showToast('暂无真实历史力量记录可导入（示例记录不计入）'); return true; }
      appState.strengthCalibs = Object.assign({}, appState.strengthCalibs || {}, imported);
      if (appState.activeWorkout) ctx.recalc(false, -1);
      ctx.persistState(); ctx.renderApp();
      ctx.showToast('已从真实历史记录导入 ' + keys.length + ' 条动作链力量基准'); return true;
    }
    if (id === 'btn-remove-cur-rm-calib') {
      const exId = uiState.rmExerciseId || 'barbell_bench_press';
      const grp = INSIGHTS.getStrengthGroup ? INSIGHTS.getStrengthGroup(EXERCISE_MAP[exId]) : '';
      if (appState.strengthCalibs && appState.strengthCalibs[exId]) {
        delete appState.strengthCalibs[exId];
        if (ctx.recordDeletion) ctx.recordDeletion('cal:' + exId);
        if (appState.activeWorkout) ctx.recalc(false, -1, grp);
        ctx.persistState(); ctx.renderApp();
        ctx.showToast('已清除该动作 1RM 校准，所属链将回退至同链其他基准或体重推算');
      }
      return true;
    }
    if (id === 'btn-reset-rm-calib') {
      if (ctx.recordDeletion && appState.strengthCalibs) {
        Object.keys(appState.strengthCalibs).forEach(function (k) { ctx.recordDeletion('cal:' + k); });
      }
      appState.strengthCalibs = {};
      if (appState.activeWorkout) ctx.recalc(false, -1);
      ctx.persistState(); ctx.renderApp();
      ctx.showToast('已清空全部动作链校准，恢复按体重与评估自动推算'); return true;
    }
    return false;
  }


  function bindRmHandlers(ctx) {
    const appState = ctx.appState, uiState = ctx.uiState, INSIGHTS = ctx.INSIGHTS, EXERCISE_MAP = ctx.EXERCISE_MAP, CalcEngine = ctx.CalcEngine;
    const refresh1RM = function (commit) {
      const exEl = document.getElementById('rm-ex-select');
      const wEl = document.getElementById('rm-weight');
      const rEl = document.getElementById('rm-reps');
      if (!wEl || !rEl) return;
      const exId = (exEl && exEl.value) || uiState.rmExerciseId || 'barbell_bench_press';
      const w = wEl.value, r = rEl.value;
      uiState.rmExerciseId = exId; uiState.rmWeight = w; uiState.rmReps = r;
      const outEl = document.getElementById('rm-output');
      if (outEl) outEl.innerHTML = render1RMOutputHtml(w, r, CalcEngine);
      if (commit) {
        const est = CalcEngine.estimate1RM(w, r).avg;
        if (est > 0) {
          const grp = INSIGHTS.getStrengthGroup ? INSIGHTS.getStrengthGroup(EXERCISE_MAP[exId]) : 'other';
          appState.strengthCalibs = appState.strengthCalibs || {};
          appState.strengthCalibs[exId] = { exerciseId: exId, group: grp, weight: Number(w) || 0, reps: Math.max(1, Math.round(Number(r) || 1)), est1RM: est, updatedAt: Date.now() };
          if (appState.activeWorkout) ctx.recalc(false, -1, grp);
          ctx.persistState();
        }
        const stEl = document.getElementById('rm-calib-status');
        if (stEl) stEl.innerHTML = renderRmCalibStatusHtml(appState.strengthCalibs, exId, INSIGHTS, EXERCISE_MAP);
        const chipsEl = document.getElementById('rm-group-chips');
        if (chipsEl) chipsEl.innerHTML = renderRmGroupChipsHtml(appState.strengthCalibs, exId, INSIGHTS, EXERCISE_MAP);
      }
    };
    ['rm-weight', 'rm-reps'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', function () { refresh1RM(true); });
    });
    const rmExEl = document.getElementById('rm-ex-select');
    if (rmExEl) rmExEl.addEventListener('change', function () {
      const nextId = rmExEl.value;
      uiState.rmExerciseId = nextId;
      const cal = appState.strengthCalibs && appState.strengthCalibs[nextId];
      if (cal) { uiState.rmWeight = cal.weight; uiState.rmReps = cal.reps; }
      else if (INSIGHTS.recommendExerciseWeight) {
        const rec = INSIGHTS.recommendExerciseWeight(ctx.buildInsightsContext(), nextId, 8, 8, { preferHistory: false, preferCalib: false });
        if (rec && rec.weight > 0) { uiState.rmWeight = rec.weight; uiState.rmReps = 8; }
      }
      ctx.renderApp();
    });
    refresh1RM(false);
  }

  g.FitCraftFP = {
    OIL_MODIFIERS: OIL_MODIFIERS,
    VOLUME_LANDMARKS: VOLUME_LANDMARKS,
    ensureFpState: ensureFpState,
    getOilModifier: getOilModifier,
    estimateFoodFiberPer100g: estimateFoodFiberPer100g,
    computeDayFiberAndSatiety: computeDayFiberAndSatiety,
    computeMealMpsStatus: computeMealMpsStatus,
    computeWeeklyRollingBudget: computeWeeklyRollingBudget,
    renderWeeklyRollingCardHtml: renderWeeklyRollingCardHtml,
    computeEffectiveMuscleVolume: computeEffectiveMuscleVolume,
    renderVolumeMrvCardHtml: renderVolumeMrvCardHtml,
    evaluateConcurrentGuard: evaluateConcurrentGuard,
    renderConcurrentGuardBannerHtml: renderConcurrentGuardBannerHtml,
    renderNowFocusCardHtml: renderNowFocusCardHtml,
    getSupersetLabels: getSupersetLabels,
    renderActiveWorkoutFocusCardHtml: renderActiveWorkoutFocusCardHtml,
    solveMacroFitMeals: solveMacroFitMeals,
    renderMacroSolverModalBody: renderMacroSolverModalBody,
    renderOnboardingWizardModalBody: renderOnboardingWizardModalBody,
    renderWeeklyCheckinModalBody: renderWeeklyCheckinModalBody,
    renderExerciseNoteModalBody: renderExerciseNoteModalBody,
    LocalSnapshotStore: LocalSnapshotStore,
    renderSnapshotsCardHtml: renderSnapshotsCardHtml,
    renderRmGroupChipsHtml: renderRmGroupChipsHtml,
    renderRmCalibStatusHtml: renderRmCalibStatusHtml,
    render1RMOutputHtml: render1RMOutputHtml,
    renderRmEstimatorCardHtml: renderRmEstimatorCardHtml,
    handleRmClick: handleRmClick,
    bindRmHandlers: bindRmHandlers
  };
})(typeof window !== 'undefined' ? window : globalThis);
