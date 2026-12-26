/* FitCraft Module: First-Principles Training & Diet v2 Engine (v20261237)
   - P0-2: Compact Workout Meta Banner & Collapsible Exercise Action Menu
   - P1-3: Intra-Workout Real-Time Autoregulation (RPE/Reps live adjustment)
   - P1-4: Time-Budget Dynamic Workout Compressor (30 / 45 / full)
   - P1-5: loadMode True Effective Load (per_side x2 / bw_plus +BW) & Plan Write-Back
   - P1-6: Per-Meal 14-Day Frequent Combo Quick-Log & Overeat 3-Day Smooth Spread
*/
(function (global) {
  'use strict';

  function round1(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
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
    const d = dt instanceof Date && !isNaN(dt.getTime()) ? dt : new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function parseDateMs(dateStr) {
    const p = String(dateStr || '').split('-').map(Number);
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return NaN;
    return new Date(p[0], p[1] - 1, p[2]).getTime();
  }

  // ==================================================================
  // 1. State Normalization
  // ==================================================================
  function ensureV2State(st, todayStr) {
    if (!st || typeof st !== 'object') return st;
    if (!st.overeatSpreads || typeof st.overeatSpreads !== 'object' || Array.isArray(st.overeatSpreads)) {
      st.overeatSpreads = {};
    }
    const baseMs = parseDateMs(todayStr || localDateStr());
    if (!isNaN(baseMs)) {
      const cutoffMs = baseMs - 14 * 86400000;
      Object.keys(st.overeatSpreads).forEach(function (k) {
        const ms = parseDateMs(k);
        if (isNaN(ms) || ms < cutoffMs) {
          delete st.overeatSpreads[k];
        }
      });
    }
    return st;
  }

  // ==================================================================
  // 2. P0-2: Workout UI De-Clutter Renderers
  // ==================================================================
  function renderWorkoutCompactBannersHtml(assessCtx, mesoStatus, cyclePhase, awTimeBudgetMin) {
    const pills = [];
    const detailRows = [];
    const actionBtns = [];
    const budgetMin = Number(awTimeBudgetMin) || 0;

    if (budgetMin > 0) {
      pills.push('<span class="badge badge-primary">⚡ ' + budgetMin + '分缩课</span>');
      detailRows.push('<div>⚡ <strong>时间预算模式：</strong>当前已按 ' + budgetMin + ' 分钟自动精简动作并配对超级组，保住核心刺激。</div>');
    }
    if (assessCtx) {
      const wtLbl = assessCtx.weightKg ? (assessCtx.weightKg + 'kg 配重基准') : '智能配重基准';
      pills.push('<span class="badge">⚖️ ' + esc(wtLbl) + '</span>');
      detailRows.push('<div>⚖️ <strong>智能配重基准：</strong>' + esc(assessCtx.summaryText) + '（已结合体成分、体态与伤痛风险自动调参）</div>');
      actionBtns.push('<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="calculator">改体重/体脂</button>');
      actionBtns.push('<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="plans">改训练经验</button>');
    }
    if (mesoStatus) {
      pills.push('<span class="badge ' + (mesoStatus.isDeload ? 'badge-warning' : 'badge-primary') + '">' + (mesoStatus.isDeload ? '🛌 减载周' : ('📅 W' + mesoStatus.currentWeek + '/' + mesoStatus.totalWeeks)) + '</span>');
      detailRows.push('<div>' + (mesoStatus.isDeload ? '🛌 <strong>周期减载周已生效：</strong>' : '📅 <strong>大周期第 ' + mesoStatus.currentWeek + '/' + mesoStatus.totalWeeks + ' 周：</strong>') + esc(mesoStatus.reason) + '</div>');
      actionBtns.push('<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="plans">调周期</button>');
    }
    if (cyclePhase) {
      pills.push('<span class="badge badge-warning">🌸 ' + esc(cyclePhase.shortLabel) + '</span>');
      detailRows.push('<div>🌸 <strong>生理周期自适应（第 ' + cyclePhase.cycleDay + ' 天 · ' + esc(cyclePhase.shortLabel) + '）：</strong>' + esc(cyclePhase.workoutAdvice) + '</div>');
      actionBtns.push('<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="calculator">调经期设置</button>');
    }

    if (!pills.length) return '';
    return (
      '<details class="aw-meta-summary mb-2">' +
        '<summary>' +
          '<div class="flex flex-wrap items-center gap-1" style="min-width:0;flex:1;">' + pills.join('') + '</div>' +
          '<span class="fs-11 text-muted" style="flex-shrink:0;">详情 ▾</span>' +
        '</summary>' +
        '<div class="aw-meta-summary-body fs-12">' +
          '<div class="space-y-1">' + detailRows.join('') + '</div>' +
          (actionBtns.length ? '<div class="flex flex-wrap gap-1 mt-2">' + actionBtns.join('') + '</div>' : '') +
        '</div>' +
      '</details>'
    );
  }

  function renderExActionMenuHtml(item, ex, exIdx, exCount) {
    if (!item || !ex) return '';
    const canRecalc = ex.equipment !== 'bodyweight' && ex.equipment !== 'cardio_eq';
    const canBarbell = ex.equipment === 'barbell' || ex.equipment === 'machine' || ex.equipment === 'smith';
    const menuItems = [
      '<button type="button" class="btn btn-xs btn-secondary aw-menu-btn" data-vg-open-ex="' + exIdx + '">📖 科学精讲与语音</button>',
      '<button type="button" class="btn btn-xs btn-secondary aw-menu-btn" data-open-ex-note="' + esc(item.exerciseId) + '">🏷 器械/座位备注</button>',
      '<button type="button" class="btn btn-xs btn-secondary aw-menu-btn" data-open-form-coach="' + esc(item.exerciseId) + '">📷 AI动作纠错</button>'
    ];
    if (exCount > 1) {
      menuItems.push('<button type="button" class="btn btn-xs btn-secondary aw-menu-btn" data-pair-superset="' + exIdx + '">' + (item.supersetGroup ? ('✕ 解绑' + esc(item.supersetGroup)) : '🔗 绑超级组') + '</button>');
    }
    if (canRecalc) {
      menuItems.push('<button type="button" class="btn btn-xs btn-secondary aw-menu-btn" data-recalc-ex-weight="' + exIdx + '">⚖️ 重算重量</button>');
    }
    if (canBarbell) {
      menuItems.push('<button type="button" class="btn btn-xs btn-secondary aw-menu-btn" data-open-barbell-for="' + exIdx + '">🏋️ 配片/热身</button>');
    }
    menuItems.push('<button type="button" class="btn btn-xs btn-secondary aw-menu-btn" data-move-aw-ex="' + exIdx + ':-1"' + (exIdx === 0 ? ' disabled' : '') + '>↑ 上移</button>');
    menuItems.push('<button type="button" class="btn btn-xs btn-secondary aw-menu-btn" data-move-aw-ex="' + exIdx + ':1"' + (exIdx === exCount - 1 ? ' disabled' : '') + '>↓ 下移</button>');
    menuItems.push('<button type="button" class="btn btn-xs btn-danger aw-menu-btn" data-del-aw-ex="' + exIdx + '">🗑 删除动作</button>');

    return (
      '<div class="flex flex-wrap items-center gap-1" style="flex-shrink:0;max-width:100%;">' +
        '<button type="button" class="btn btn-xs btn-secondary" data-vg-speak-ex="' + exIdx + '">🎙️ 要点</button>' +
        '<button type="button" class="btn btn-xs btn-secondary" data-swap-aw-ex="' + exIdx + '">🔄 换平替</button>' +
        '<details class="aw-ex-more-menu">' +
          '<summary class="btn btn-xs btn-secondary">··· 更多</summary>' +
          '<div class="aw-ex-more-popover">' + menuItems.join('') + '</div>' +
        '</details>' +
      '</div>'
    );
  }

  // ==================================================================
  // 3. P1-3: Intra-Workout Real-Time Autoregulation
  // ==================================================================
  function parseRepRange(targetReps, fallbackReps) {
    const raw = String(targetReps || '');
    const m = raw.match(/(\d+)\s*[-–~]\s*(\d+)/);
    if (m) {
      const a = Number(m[1]) || fallbackReps || 10;
      const b = Number(m[2]) || a;
      return { lo: Math.min(a, b), hi: Math.max(a, b) };
    }
    const single = parseInt(raw, 10) || Number(fallbackReps) || 10;
    return { lo: single, hi: single };
  }

  function getWeightStep(weight, ex) {
    const eq = (ex && ex.equipment) || '';
    const isDb = eq === 'dumbbell' || eq === 'kettlebell';
    if (isDb) return weight >= 20 ? 2 : 1;
    return weight < 20 ? 1.25 : 2.5;
  }

  function roundToStep(val, step) {
    const s = step > 0 ? step : 2.5;
    return Math.round((Math.round(val / s) * s) * 100) / 100;
  }

  function evaluateIntraSetAutoreg(item, sIdx, ex, exIdx) {
    if (!item || !Array.isArray(item.sets) || sIdx < 0 || sIdx >= item.sets.length) return null;
    const st = item.sets[sIdx];
    if (!st || !st.done || (st.setType && st.setType !== 'working')) return null;
    const w = Number(st.weight) || 0;
    if (w <= 0) return null;

    let remainCount = 0;
    for (let i = sIdx + 1; i < item.sets.length; i++) {
      const ns = item.sets[i];
      if (ns && !ns.done && (!ns.setType || ns.setType === 'working')) remainCount++;
    }
    if (remainCount <= 0) return null;

    const reps = Number(st.reps) || 0;
    const rpe = Number(st.rpe) || 0;
    const rng = parseRepRange(item.targetReps, reps || 10);
    const eq = (ex && ex.equipment) || '';
    const isDb = eq === 'dumbbell' || eq === 'kettlebell';
    const minW = isDb ? 1 : 2.5;
    const step = getWeightStep(w, ex);

    const fScore = (typeof st.formScore === 'number' && st.formScore > 0) ? st.formScore : 0;
    const fDanger = Number(st.formDangerCount) || 0;
    if ((fScore > 0 && fScore < 72) || fDanger >= 2) {
      let nextW = roundToStep(w * 0.95, step);
      if (nextW >= w) nextW = Math.round((w - step) * 100) / 100;
      nextW = Math.max(minW, nextW);
      if (nextW < w) {
        const pctTxt = Math.round(((w - nextW) / w) * 100);
        const issuePart = st.formTopIssueText ? ('（' + st.formTopIssueText + '）') : '';
        return {
          direction: 'down',
          exIdx: typeof exIdx === 'number' ? exIdx : 0,
          exerciseId: item.exerciseId,
          fromIdx: sIdx + 1,
          curWeight: w,
          suggestedWeight: nextW,
          remainCount: remainCount,
          formGuarded: true,
          reason: 'AI动作纠错检测到本组动作均分 ' + (fScore || '--') + ' 分' + issuePart + '，建议保质微降约 ' + pctTxt + '% 先把动作打稳防伤'
        };
      }
    }

    if (rpe >= 9.5 || (reps > 0 && reps <= rng.lo - 2)) {
      const dropPct = (rpe >= 10 || (reps > 0 && reps <= rng.lo - 3)) ? 0.075 : 0.05;
      let nextW = roundToStep(w * (1 - dropPct), step);
      if (nextW >= w) nextW = Math.round((w - step) * 100) / 100;
      nextW = Math.max(minW, nextW);
      if (nextW >= w) return null;
      const pctTxt = Math.round(((w - nextW) / w) * 100);
      const why = rpe >= 9.5
        ? ('刚完成组 RPE ' + rpe + '（接近力竭）')
        : ('实测 ' + reps + ' 次低于目标下限 ' + rng.lo + ' 次');
      return {
        direction: 'down',
        exIdx: typeof exIdx === 'number' ? exIdx : 0,
        exerciseId: item.exerciseId,
        fromIdx: sIdx + 1,
        curWeight: w,
        suggestedWeight: nextW,
        remainCount: remainCount,
        reason: why + '，建议降重约 ' + pctTxt + '% 保住动作质量与有效组'
      };
    }

    if (rpe > 0 && rpe <= 6.5 && reps >= rng.hi && (fScore === 0 || fScore >= 82)) {
      const incRaw = Math.max(step, roundToStep(w * 0.05, step));
      const inc = Math.min(5, incRaw);
      const nextW = Math.round((w + inc) * 100) / 100;
      if (nextW <= w) return null;
      return {
        direction: 'up',
        exIdx: typeof exIdx === 'number' ? exIdx : 0,
        exerciseId: item.exerciseId,
        fromIdx: sIdx + 1,
        curWeight: w,
        suggestedWeight: nextW,
        remainCount: remainCount,
        reason: '刚完成组 RPE ' + rpe + ' 且轻松达到 ' + reps + ' 次，建议微增 +' + round1(nextW - w) + 'kg 保持渐进超负荷'
      };
    }

    return null;
  }

  function renderAutoregBannerHtml(autoreg, exIdx, currentExerciseId) {
    if (!autoreg || !autoreg.remainCount) return '';
    if (currentExerciseId && autoreg.exerciseId && autoreg.exerciseId !== currentExerciseId) return '';
    const isUp = autoreg.direction === 'up';
    return (
      '<div class="aw-autoreg-bar ' + (isUp ? 'is-up' : 'is-down') + '" id="aw-autoreg-bar-' + exIdx + '">' +
        '<div class="fs-12" style="flex:1;min-width:160px;line-height:1.45;">' +
          '<strong>' + (isUp ? '📈 组间自调节建议（加负荷）' : '🛡️ 组间自调节建议（护状态）') + '：</strong>' +
          esc(autoreg.reason) +
        '</div>' +
        '<div class="flex flex-wrap gap-1">' +
          '<button type="button" class="btn btn-xs btn-primary" data-apply-autoreg="' + exIdx + '">一键调剩余 ' + autoreg.remainCount + ' 组 → ' + autoreg.suggestedWeight + 'kg</button>' +
          '<button type="button" class="btn btn-xs btn-ghost" data-dismiss-autoreg="' + exIdx + '">保持原重</button>' +
        '</div>' +
      '</div>'
    );
  }

  function applyAutoregSuggestion(ctx, exIdx) {
    const aw = ctx && ctx.appState && ctx.appState.activeWorkout;
    const ar = ctx && ctx.uiState && ctx.uiState.awAutoreg && ctx.uiState.awAutoreg[exIdx];
    if (!aw || !ar || !aw.exercises[exIdx]) return false;
    const item = aw.exercises[exIdx];
    if (ar.exerciseId && item.exerciseId !== ar.exerciseId) {
      delete ctx.uiState.awAutoreg[exIdx];
      if (ctx.renderApp) ctx.renderApp();
      return false;
    }
    let changed = 0;
    for (let i = Math.max(0, ar.fromIdx); i < (item.sets || []).length; i++) {
      const s = item.sets[i];
      if (s && !s.done && (!s.setType || s.setType === 'working')) {
        s.weight = ar.suggestedWeight;
        changed++;
      }
    }
    delete ctx.uiState.awAutoreg[exIdx];
    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) {
      ctx.showToast('已将剩余 ' + changed + ' 组调整为 ' + ar.suggestedWeight + 'kg（' + (ar.direction === 'up' ? '顺势增重' : '保质降重') + '）');
    }
    return true;
  }

  // ==================================================================
  // 4. P1-4: Time-Budget Dynamic Workout Compressor (30 / 45 / 0)
  // ==================================================================
  function exercisePriorityScore(item, ex) {
    if (!ex) return 1;
    const pat = String(ex.pattern || '');
    const eq = String(ex.equipment || '');
    const hasSec = Array.isArray(ex.secondaryMuscles) && ex.secondaryMuscles.length > 0;
    const isCompoundPat = pat === 'squat' || pat === 'hinge' || pat === 'push' || pat === 'pull' || pat === 'lunge';
    const isCompound = (isCompoundPat && (hasSec || pat === 'squat' || pat === 'hinge')) ||
      ex.type === 'compound' || /compound|复合/.test(String(ex.category || ''));
    if (isCompound && (eq === 'barbell' || eq === 'smith')) return 4;
    if (isCompound && (eq === 'dumbbell' || eq === 'machine' || eq === 'bodyweight' || eq === 'cable')) return 3;
    if (isCompound || isCompoundPat) return 2.5;
    if (pat === 'core') return 1.5;
    return 1;
  }

  function compressExercisesForBudget(exercises, budgetMin, EXERCISE_MAP) {
    const list = Array.isArray(exercises) ? exercises : [];
    const b = Number(budgetMin) || 0;
    if ((b !== 30 && b !== 45) || list.length === 0) {
      return { compressed: false, budgetMin: 0, exercises: list, originalCount: list.length, keptCount: list.length, pairedCount: 0, summaryText: '' };
    }

    const cloned = list.map(function (it, idx) {
      const copy = Object.assign({}, it, {
        sets: Array.isArray(it.sets) ? it.sets.map(function (s) { return Object.assign({}, s); }) : []
      });
      const ex = EXERCISE_MAP && EXERCISE_MAP[it.exerciseId];
      return { idx: idx, score: exercisePriorityScore(it, ex), rest: Number(ex && ex.restSec) || 60, muscle: (ex && ex.muscle) || '', item: copy };
    });

    const maxKeep = b === 45 ? 5 : Math.min(4, Math.max(2, list.length));
    const chosenIdxs = new Set(
      cloned.slice()
        .sort(function (a, c) { return c.score !== a.score ? c.score - a.score : (c.rest !== a.rest ? c.rest - a.rest : a.idx - c.idx); })
        .slice(0, maxKeep)
        .map(function (x) { return x.idx; })
    );

    const keptEntries = cloned.filter(function (x) { return chosenIdxs.has(x.idx); });
    const out = keptEntries.map(function (entry, pos) {
      const it = entry.item;
      const isCore = entry.score >= 3;
      const targetSets = b === 45
        ? (isCore ? Math.max(3, Math.min(4, it.sets.length)) : Math.min(3, it.sets.length))
        : ((entry.score >= 4 || (pos === 0 && isCore)) ? Math.min(3, it.sets.length) : Math.min(2, it.sets.length));
      if (it.sets.length > targetSets) {
        it.sets = it.sets.slice(0, Math.max(1, targetSets));
      }
      delete it.supersetGroup;
      return it;
    });

    let pairedCount = 0;
    if (b === 45 && out.length >= 3) {
      const i1 = out.length - 2, i2 = out.length - 1;
      const m1 = keptEntries[i1].muscle, m2 = keptEntries[i2].muscle;
      if (m1 !== m2) {
        out[i1].supersetGroup = 'A';
        out[i2].supersetGroup = 'A';
        pairedCount = 1;
      }
    } else if (b === 30 && out.length >= 2) {
      const letters = ['A', 'B'];
      let lIdx = 0;
      let start = out.length >= 3 ? 1 : 0;
      while (start + 1 < out.length && lIdx < letters.length) {
        if (keptEntries[start].muscle !== keptEntries[start + 1].muscle) {
          out[start].supersetGroup = letters[lIdx];
          out[start + 1].supersetGroup = letters[lIdx];
          pairedCount++;
          lIdx++;
          start += 2;
        } else {
          start += 1;
        }
      }
    }

    return {
      compressed: true,
      budgetMin: b,
      exercises: out,
      originalCount: list.length,
      keptCount: out.length,
      pairedCount: pairedCount,
      summaryText: b + '分' + (b === 30 ? '极速' : '高效') + '缩课：保留 ' + out.length + '/' + list.length + ' 动作' + (pairedCount > 0 ? (' · 自动配对 ' + pairedCount + ' 组超级组') : '')
    };
  }

  function renderTimeBudgetBarHtml(currentBudget) {
    const cur = Number(currentBudget) || 0;
    const opts = [
      { v: 0, label: '完整版' },
      { v: 45, label: '⏱ 45分高效' },
      { v: 30, label: '⚡ 30分极速' }
    ];
    return (
      '<div class="flex flex-wrap items-center gap-1" role="group" aria-label="今日时间预算">' +
        '<span class="fs-11 text-muted">时间预算：</span>' +
        opts.map(function (o) {
          return '<button type="button" class="pill' + (cur === o.v ? ' active' : '') + '" style="padding:3px 9px;font-size:11px;" data-set-time-budget="' + o.v + '">' + o.label + '</button>';
        }).join('') +
      '</div>'
    );
  }

  // ==================================================================
  // 5. P1-5: loadMode True Volume/1RM & Write-Back Edits to Plan
  // ==================================================================
  function computeEffectiveLoadKg(weight, exerciseId, exerciseNotes, bodyWeightKg) {
    const w = Math.max(0, Number(weight) || 0);
    const mode = (exerciseNotes && exerciseNotes[exerciseId] && exerciseNotes[exerciseId].loadMode) || 'total';
    if (mode === 'per_side') {
      return { effectiveKg: round1(w * 2), mode: 'per_side', badge: '总负荷口径：单侧×2' };
    }
    if (mode === 'bw_plus') {
      const bw = clamp(Number(bodyWeightKg) || 70, 30, 220);
      return { effectiveKg: round1(bw + w), mode: 'bw_plus', badge: '总负荷口径：体重' + round1(bw) + 'kg+负重' };
    }
    return { effectiveKg: w, mode: 'total', badge: '' };
  }

  function diffWorkoutVsPlan(aw, planObj, EXERCISE_MAP) {
    if (!aw || !aw.sourcePlanId || typeof aw.sourceDayIdx !== 'number' || aw.sourceDayIdx < 0) {
      return { changed: false };
    }
    const dayObj = planObj && Array.isArray(planObj.days) ? planObj.days[aw.sourceDayIdx] : null;
    if (!dayObj || !Array.isArray(aw.exercises) || aw.exercises.length === 0) {
      return { changed: false };
    }

    const baseExs = Array.isArray(dayObj.exercises) ? dayObj.exercises : [];
    const snapshot = aw.exercises.map(function (item) {
      const workSets = (item.sets || []).filter(function (s) { return !s.setType || s.setType !== 'warmup'; });
      const setsCnt = Math.max(1, workSets.length || (item.sets || []).length || 3);
      const refSet = workSets[0] || (item.sets && item.sets[0]) || {};
      const exMeta = EXERCISE_MAP && EXERCISE_MAP[item.exerciseId];
      return {
        exerciseId: item.exerciseId,
        sets: setsCnt,
        reps: item.targetReps || (exMeta && exMeta.defaultReps) || String(refSet.reps || 10),
        rpe: Number(refSet.rpe) || 8,
        note: item.coachCue || ''
      };
    });

    const baseSig = baseExs.map(function (e) { return e.exerciseId + ':' + (Number(e.sets) || 3); }).join('|');
    const curSig = snapshot.map(function (e) { return e.exerciseId + ':' + e.sets; }).join('|');
    if (baseSig === curSig) return { changed: false };

    const baseIds = baseExs.map(function (e) { return e.exerciseId; });
    const curIds = snapshot.map(function (e) { return e.exerciseId; });
    const swappedCnt = curIds.filter(function (id) { return baseIds.indexOf(id) === -1; }).length;
    const setDelta = snapshot.reduce(function (s, x) { return s + x.sets; }, 0) - baseExs.reduce(function (s, x) { return s + (Number(x.sets) || 3); }, 0);
    const parts = [];
    if (swappedCnt > 0) parts.push('动作变更 ' + swappedCnt + ' 处');
    if (snapshot.length !== baseExs.length) parts.push('动作数 ' + baseExs.length + '→' + snapshot.length);
    if (setDelta !== 0) parts.push('总组数 ' + (setDelta > 0 ? '+' : '') + setDelta);

    return {
      changed: true,
      applied: false,
      planId: planObj.id,
      dayIdx: aw.sourceDayIdx,
      planName: planObj.name || planObj.id,
      dayName: dayObj.dayName || ('第' + (aw.sourceDayIdx + 1) + '天'),
      isCompressed: Boolean(aw.timeBudgetMin),
      timeBudgetMin: Number(aw.timeBudgetMin) || 0,
      summary: parts.join(' · ') || '动作顺序或组数有调整',
      exercisesSnapshot: snapshot
    };
  }

  function renderFinishWritebackCardHtml(wb) {
    if (!wb || !wb.changed) return '';
    return (
      '<div class="card" id="finish-writeback-card" style="background:var(--secondary);padding:12px;">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div style="flex:1;min-width:170px;">' +
            '<div class="fs-13 fw-600">📋 检测到本次实战改动了课表</div>' +
            '<div class="fs-12 text-muted mt-1">' + esc(wb.planName) + ' · ' + esc(wb.dayName) + '（' + esc(wb.summary) + '）' +
              (wb.isCompressed ? '<span class="text-warning"> · 提示：本次为 ' + wb.timeBudgetMin + ' 分缩课模式，建议仅临时使用</span>' : '') +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-sm ' + (wb.applied ? 'btn-secondary' : 'btn-primary') + '" id="btn-writeback-workout-plan"' + (wb.applied ? ' disabled' : '') + '>' +
            (wb.applied ? '✅ 已同步更新到课表' : '💾 同步本次改动到我的课表') +
          '</button>' +
        '</div>' +
      '</div>'
    );
  }

  function applyWritebackToPlan(ctx) {
    const wb = ctx && ctx.uiState && ctx.uiState.lastFinishedWriteback;
    const st = ctx && ctx.appState;
    if (!wb || !wb.changed || wb.applied || !st) return false;
    const planObj = ctx.getPlanWithOverrides ? ctx.getPlanWithOverrides(wb.planId) : null;
    const baseDay = planObj && planObj.days && planObj.days[wb.dayIdx];
    if (!baseDay) return false;

    st.planOverrides = st.planOverrides || {};
    st.planOverrides[wb.planId] = st.planOverrides[wb.planId] || {};
    const snap = cloneDaySnapshot(baseDay);
    snap.exercises = wb.exercisesSnapshot.map(function (it) { return Object.assign({}, it); });
    st.planOverrides[wb.planId][wb.dayIdx] = snap;
    wb.applied = true;
    if (ctx.persistState) ctx.persistState();
    const btn = typeof document !== 'undefined' ? document.getElementById('btn-writeback-workout-plan') : null;
    if (btn) {
      btn.textContent = '✅ 已同步更新到课表';
      btn.disabled = true;
      btn.classList.remove('btn-primary');
      btn.classList.add('btn-secondary');
    }
    if (ctx.showToast) ctx.showToast('已同步更新「' + wb.dayName + '」课表模板，下次加载直接生效');
    return true;
  }

  // ==================================================================
  // 6. P1-6: Per-Meal 14-Day Quick Repeat & Overeat 3-Day Smooth Spread
  // ==================================================================
  function extractFrequentMealCombos(nutritionLogs, mealKey, curDateStr, getEntryMacros, maxItems) {
    const logs = nutritionLogs && typeof nutritionLogs === 'object' ? nutritionLogs : {};
    const limit = Math.max(1, Number(maxItems) || 3);
    const curMs = parseDateMs(curDateStr || localDateStr());
    const minMs = !isNaN(curMs) ? curMs - 14 * 86400000 : 0;

    const allDates = Object.keys(logs).filter(function (d) { return d !== curDateStr; }).sort().reverse();
    let candDates = allDates.filter(function (d) {
      const ms = parseDateMs(d);
      return !isNaN(ms) && ms >= minMs && (isNaN(curMs) || ms < curMs);
    });
    if (candDates.length === 0) candDates = allDates.slice(0, 14);

    const map = Object.create(null);
    candDates.forEach(function (d) {
      const arr = Array.isArray(logs[d]) ? logs[d].filter(function (e) { return e && e.meal === mealKey && e.foodId; }) : [];
      if (!arr.length) return;
      const sig = arr.map(function (e) {
        return e.foodId + ':' + Math.round(Number(e.grams) || 0) + ':' + (e.oilLevel || 'clean');
      }).sort().join('|');
      if (!map[sig]) {
        let totK = 0, totP = 0;
        const names = [];
        const items = arr.map(function (e) {
          const m = getEntryMacros ? getEntryMacros(e) : { kcal: 0, p: 0, name: e.foodId };
          totK += Number(m.kcal) || 0;
          totP += Number(m.p) || 0;
          names.push(String(m.name || e.foodId).split('（')[0]);
          return {
            foodId: e.foodId,
            grams: Math.max(1, Math.round(Number(e.grams) || 100)),
            oilLevel: e.oilLevel || 'clean',
            meal: mealKey
          };
        });
        const label = names.slice(0, 2).join('+') + (names.length > 2 ? ('等' + names.length + '项') : '');
        map[sig] = { sig: sig, count: 0, latestDate: d, items: items, totalKcal: Math.round(totK), totalP: round1(totP), label: label };
      }
      map[sig].count += 1;
      if (d > map[sig].latestDate) map[sig].latestDate = d;
    });

    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) {
        if (b.count !== a.count) return b.count - a.count;
        return a.latestDate < b.latestDate ? 1 : -1;
      })
      .slice(0, limit);
  }

  function renderMealQuickRepeatHtml(mealKey, combos) {
    if (!Array.isArray(combos) || !combos.length) return '';
    return (
      '<div class="meal-quick-repeat mb-2">' +
        '<span class="fs-11 text-muted">⚡ 常吃速记：</span>' +
        combos.map(function (cb, idx) {
          return '<button type="button" class="pill" style="padding:3px 8px;font-size:11px;" data-repeat-meal-combo="' + esc(mealKey) + ':' + idx + '" title="近14天出现 ' + cb.count + ' 次 · 约 ' + cb.totalKcal + ' kcal / 蛋白 ' + cb.totalP + 'g">⚡ ' + esc(cb.label) + ' (' + cb.totalKcal + 'kcal' + (cb.count > 1 ? ('·' + cb.count + '次') : '') + ')</button>';
        }).join('') +
      '</div>'
    );
  }

  function computeOvereatSpreadPatch(overageKcal, sourceDateStr, addDaysStr) {
    const ov = Math.round(Number(overageKcal) || 0);
    if (ov < 250 || !sourceDateStr || typeof addDaysStr !== 'function') return null;
    const perDayAbs = Math.min(250, Math.max(80, Math.round(ov / 3 / 10) * 10));
    const perDay = -perDayAbs;
    const extraSteps = Math.min(3000, Math.max(1000, Math.round((ov / 3) * 8 / 500) * 500));
    const now = Date.now();
    const schedule = [1, 2, 3].map(function (d) {
      return {
        date: addDaysStr(sourceDateStr, d),
        deltaKcal: perDay,
        sourceDate: sourceDateStr,
        totalOverage: ov,
        days: 3,
        extraSteps: extraSteps,
        createdAt: now
      };
    });
    return { days: 3, perDayDelta: perDay, extraSteps: extraSteps, schedule: schedule };
  }

  function applySpreadToTargets(targets, appState, dateStr) {
    if (!targets || !appState || !appState.overeatSpreads) return targets;
    const entry = appState.overeatSpreads[dateStr];
    if (!entry || typeof entry !== 'object') return targets;
    const rawDelta = Math.max(-250, Math.min(0, Math.round(Number(entry.deltaKcal) || 0)));
    if (rawDelta >= 0) return targets;
    const curKcal = Number(targets.targetCalories) || 0;
    const nextKcal = Math.max(1200, curKcal + rawDelta);
    const appliedDelta = nextKcal - curKcal;
    if (appliedDelta >= 0) return targets;

    targets.targetCalories = nextKcal;
    targets.carbsG = Math.max(50, Math.round((Number(targets.carbsG) || 0) + (appliedDelta * 0.7) / 4));
    targets.fatG = Math.max(25, Math.round((Number(targets.fatG) || 0) + (appliedDelta * 0.3) / 9));
    // Protein target MUST remain 100% untouched to preserve lean mass
    targets.overeatSpreadDelta = appliedDelta;
    targets.overeatSpreadInfo = entry;
    targets.schedBadges = Array.isArray(targets.schedBadges) ? targets.schedBadges.slice() : [];
    targets.schedBadges.push('🧯 聚餐平摊 ' + appliedDelta + ' kcal');
    return targets;
  }

  function hasActiveSpreadFromDate(appState, sourceDateStr) {
    const spreads = appState && appState.overeatSpreads;
    if (!spreads) return false;
    return Object.keys(spreads).some(function (k) {
      return spreads[k] && spreads[k].sourceDate === sourceDateStr;
    });
  }

  function renderOvereatSpreadBarHtml(remainCal, targets, appState, dStr, addDaysStr) {
    const overage = remainCal < 0 ? Math.abs(Math.round(remainCal)) : 0;
    const spreadFromToday = hasActiveSpreadFromDate(appState, dStr);
    const activeToday = targets && Number(targets.overeatSpreadDelta) < 0 && targets.overeatSpreadInfo;
    const parts = [];

    if (activeToday) {
      parts.push(
        '<div class="nutr-overeat-bar mt-2" id="nutr-overeat-spread-bar">' +
          '<span class="fs-12">🧯 今日已启用聚餐平摊（来源 ' + esc(activeToday.sourceDate) + '）：预算温和下调 <strong class="text-warning tabular">' + targets.overeatSpreadDelta + ' kcal</strong>（蛋白质目标保留不动） · 建议多走 <strong>+' + (activeToday.extraSteps || 1500) + ' 步</strong></span>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-clear-overeat-spread" data-clear-overeat-spread="' + esc(activeToday.sourceDate) + '" data-spread-source="' + esc(activeToday.sourceDate) + '">✕ 撤销平摊</button>' +
        '</div>'
      );
    }
    if (spreadFromToday) {
      if (!activeToday || activeToday.sourceDate !== dStr) {
        const barId = parts.length === 0 ? 'nutr-overeat-spread-bar' : 'nutr-overeat-today-bar';
        const btnIdAttr = parts.length === 0 ? ' id="btn-clear-overeat-spread"' : '';
        parts.push(
          '<div class="nutr-overeat-bar mt-2" id="' + barId + '">' +
            '<span class="fs-12">✅ 今日超标热量已平摊至未来 3 天（蛋白质目标不动，避免次日极端节食）</span>' +
            '<button type="button" class="btn btn-xs btn-secondary"' + btnIdAttr + ' data-clear-overeat-spread="' + esc(dStr) + '" data-spread-source="' + esc(dStr) + '">✕ 撤销平摊</button>' +
          '</div>'
        );
      }
    } else if (overage >= 250) {
      const patch = computeOvereatSpreadPatch(overage, dStr, addDaysStr);
      if (patch) {
        const barId = parts.length === 0 ? 'nutr-overeat-spread-bar' : 'nutr-overeat-new-bar';
        parts.push(
          '<div class="nutr-overeat-bar is-alert mt-2" id="' + barId + '">' +
            '<span class="fs-12">🧯 今日超出预算 <strong class="text-error tabular">+' + overage + ' kcal</strong>？不用焦虑断食，一键平摊至未来 3 天（每天仅 <strong class="tabular">' + patch.perDayDelta + ' kcal</strong>，或加走 +' + patch.extraSteps + ' 步）</span>' +
            '<button type="button" class="btn btn-xs btn-primary" id="btn-apply-overeat-spread" data-spread-overage="' + overage + '" data-spread-date="' + esc(dStr) + '">🧯 一键 3 天无痛平摊</button>' +
          '</div>'
        );
      }
    }
    return parts.join('');
  }

  // ==================================================================
  // 6.5 Overtime Flex Schedule (Rest-Day Makeup, Plan Day Swap & Copy)
  // ==================================================================
  function cloneDaySnapshot(day) {
    const d = day || {};
    return {
      title: d.title || (d.isRest ? '休息恢复' : '训练日'),
      isRest: Boolean(d.isRest),
      warmup: d.warmup || '',
      cardioTip: d.cardioTip || '',
      stretch: d.stretch || '',
      exercises: Array.isArray(d.exercises) ? d.exercises.map(function (e) { return Object.assign({}, e); }) : []
    };
  }

  function shortDayTitle(title) {
    const s = String(title || '').replace(/[（(][^）)]*[）)]/g, '').trim() || '训练';
    return s.length > 10 ? s.slice(0, 10) : s;
  }

  function renderDashRestFlexBtnHtml(todayPlanDay, activeWorkout) {
    if (!activeWorkout && todayPlanDay && todayPlanDay.isRest) {
      return '<button type="button" class="btn btn-sm btn-secondary" data-goto-tab="workout">🔄 调休补练</button>';
    }
    return '';
  }

  function renderWorkoutIdleTodayActionHtml(plan, todayIdx, currentBudget) {
    if (!plan || !Array.isArray(plan.days) || plan.days.length === 0) return '';
    const idx = Math.max(0, Math.min(plan.days.length - 1, Number(todayIdx) || 0));
    const todayPlan = plan.days[idx] || plan.days[0];
    const trainDays = plan.days.map(function (d, i) { return { d: d, i: i }; }).filter(function (x) { return x.d && !x.d.isRest; });

    if (todayPlan && todayPlan.isRest) {
      return (
        '<div class="mt-3 space-y-2">' +
          (trainDays.length > 0 ? renderTimeBudgetBarHtml(currentBudget) : '') +
          (trainDays.length > 0
            ? '<div class="fs-11 text-muted fw-600">🔄 加班调休 · 直接补练本方案训练日（按今天打卡，不改下周课表）：</div>' +
              '<div class="flex flex-wrap gap-1">' +
                trainDays.map(function (x) {
                  return '<button type="button" class="btn btn-xs btn-primary" data-start-plan-day="' + esc(plan.id) + ':' + x.i + '">练 ' + esc(x.d.dayName) + '·' + esc(shortDayTitle(x.d.title)) + '</button>';
                }).join('') +
              '</div>'
            : '<div class="fs-12 text-muted">当前方案暂无训练日，可点「+ 创建空白训练」或去课表添加。</div>') +
          '<div class="flex flex-wrap gap-1">' +
            '<button type="button" class="btn btn-xs btn-secondary" data-goto-plan-day="' + idx + '">⇄ 去课表对调本周排班</button>' +
          '</div>' +
        '</div>'
      );
    }

    const otherTrainDays = trainDays.filter(function (x) { return x.i !== idx; });
    return (
      '<div class="mt-3 space-y-2">' +
        renderTimeBudgetBarHtml(currentBudget) +
        '<div><button type="button" class="btn btn-sm btn-primary" id="btn-load-today-workout">一键加载今日方案开始训练</button></div>' +
        (otherTrainDays.length > 0
          ? '<details class="aw-flex-pick">' +
              '<summary class="fs-11 text-muted">🔄 临时换练计划里其他天？点此切换 ▾</summary>' +
              '<div class="flex flex-wrap gap-1 mt-2">' +
                otherTrainDays.map(function (x) {
                  return '<button type="button" class="pill" style="padding:3px 8px;font-size:11px;" data-start-plan-day="' + esc(plan.id) + ':' + x.i + '">' + esc(x.d.dayName) + '·' + esc(shortDayTitle(x.d.title)) + '</button>';
                }).join('') +
              '</div>' +
            '</details>'
          : '') +
      '</div>'
    );
  }

  function renderPlanDayFlexToolsHtml(plan, selectedDayIdx, planOverrides) {
    if (!plan || !Array.isArray(plan.days) || !plan.days[selectedDayIdx]) return '';
    const curDay = plan.days[selectedDayIdx];
    const otherDays = plan.days.map(function (d, i) { return { d: d, i: i }; }).filter(function (x) { return x.i !== selectedDayIdx; });
    const otherTrainDays = otherDays.filter(function (x) { return x.d && !x.d.isRest; });
    const smartSwap = (curDay.isRest
      ? otherDays.find(function (x) { return x.d && !x.d.isRest; })
      : otherDays.find(function (x) { return x.d && x.d.isRest; })) || otherDays[0];
    const smartSwapIdx = smartSwap ? smartSwap.i : -1;
    const hasOv = Boolean(planOverrides && planOverrides[plan.id] && Object.keys(planOverrides[plan.id]).length > 0);

    return (
      '<div class="plan-flex-box" id="plan-flex-tools">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
          '<span class="fs-12 fw-600">🔄 加班调休 · 课表对调 / 套用方案</span>' +
          (hasOv ? '<button type="button" class="btn btn-xs btn-ghost" data-plan-reset-overrides="' + esc(plan.id) + '">↺ 恢复本周默认排班</button>' : '') +
        '</div>' +
        '<div class="plan-flex-row mb-2">' +
          '<select class="input input-sm" id="v2-plan-swap-target" aria-label="选择要对调的星期">' +
            otherDays.map(function (x) {
              return '<option value="' + x.i + '"' + (x.i === smartSwapIdx ? ' selected' : '') + '>' + esc(x.d.dayName) + ' · ' + esc(x.d.title) + (x.d.isRest ? ' (休)' : ' (练)') + '</option>';
            }).join('') +
          '</select>' +
          '<button type="button" class="btn btn-xs btn-primary" data-plan-swap-days="' + esc(plan.id) + ':' + selectedDayIdx + '">⇄ 与该天对调课表</button>' +
        '</div>' +
        (otherTrainDays.length > 0
          ? '<div class="plan-flex-row">' +
              '<select class="input input-sm" id="v2-plan-copy-source" aria-label="选择要套用的训练日">' +
                otherTrainDays.map(function (x) {
                  return '<option value="' + x.i + '">' + esc(x.d.dayName) + ' · ' + esc(x.d.title) + ' · ' + ((x.d.exercises && x.d.exercises.length) || 0) + '动作</option>';
                }).join('') +
              '</select>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-plan-copy-day="' + esc(plan.id) + ':' + selectedDayIdx + '">📋 套用该日训练方案</button>' +
            '</div>'
          : '') +
        '<div class="fs-11 text-muted mt-2" style="line-height:1.45;">提示：对调课表会互换两天的训练/休息安排及碳循环高/低碳日；若只想今天临时补练而不改下周排班，可直接点其他训练日再点「加载到训练打卡」。</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // 7. Unified Click Handler
  // ==================================================================
  function handleClick(target, ctx) {
    if (!target || !ctx) return false;
    const id = target.id || '';

    if (target.hasAttribute('data-apply-autoreg')) {
      const exIdx = Number(target.getAttribute('data-apply-autoreg'));
      applyAutoregSuggestion(ctx, exIdx);
      return true;
    }
    if (target.hasAttribute('data-dismiss-autoreg')) {
      const exIdx = Number(target.getAttribute('data-dismiss-autoreg'));
      if (ctx.uiState && ctx.uiState.awAutoreg) delete ctx.uiState.awAutoreg[exIdx];
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.hasAttribute('data-set-time-budget')) {
      const b = Number(target.getAttribute('data-set-time-budget')) || 0;
      if (ctx.uiState) ctx.uiState.workoutTimeBudget = (b === 30 || b === 45) ? b : 0;
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) {
        ctx.showToast(b > 0 ? ('已切换「' + b + ' 分钟缩课模式」，加载课表时自动保留核心并配对超级组') : '已切换回「完整版课表」');
      }
      return true;
    }
    if (id === 'btn-writeback-workout-plan') {
      applyWritebackToPlan(ctx);
      return true;
    }
    if (target.hasAttribute('data-repeat-meal-combo')) {
      const parts = String(target.getAttribute('data-repeat-meal-combo') || '').split(':');
      const mealKey = parts[0] || 'lunch';
      const idx = Number(parts[1]) || 0;
      const dStr = (ctx.uiState && ctx.uiState.nutritionDate) || (ctx.getLocalDateStr ? ctx.getLocalDateStr() : localDateStr());
      const combos = extractFrequentMealCombos(ctx.appState && ctx.appState.nutritionLogs, mealKey, dStr, ctx.getEntryMacros, 3);
      const combo = combos[idx];
      if (!combo || !ctx.appState) return true;
      ctx.appState.nutritionLogs = ctx.appState.nutritionLogs || {};
      ctx.appState.nutritionLogs[dStr] = ctx.appState.nutritionLogs[dStr] || [];
      const addedIds = [];
      combo.items.forEach(function (it, i) {
        const entryId = 'nl_rep_' + Date.now() + '_' + i + '_' + Math.random().toString(36).slice(2, 5);
        addedIds.push(entryId);
        ctx.appState.nutritionLogs[dStr].push({
          id: entryId,
          meal: mealKey,
          foodId: it.foodId,
          grams: it.grams,
          oilLevel: it.oilLevel || 'clean'
        });
      });
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) {
        ctx.showToast('已复刻「' + combo.label + '」（约 ' + combo.totalKcal + ' kcal）', {
          undoLabel: '撤销',
          onUndo: function () {
            const list = (ctx.appState.nutritionLogs && ctx.appState.nutritionLogs[dStr]) || [];
            ctx.appState.nutritionLogs[dStr] = list.filter(function (e) { return addedIds.indexOf(e.id) === -1; });
            if (ctx.persistState) ctx.persistState();
            if (ctx.renderApp) ctx.renderApp();
            if (ctx.showToast) ctx.showToast('已撤销刚才复刻的常吃餐');
          }
        });
      }
      return true;
    }
    if (id === 'btn-apply-overeat-spread') {
      const ov = Number(target.getAttribute('data-spread-overage')) || 0;
      const dStr = target.getAttribute('data-spread-date') || (ctx.uiState && ctx.uiState.nutritionDate) || localDateStr();
      const patch = computeOvereatSpreadPatch(ov, dStr, ctx.addDaysStr);
      if (!patch || !ctx.appState) return true;
      ensureV2State(ctx.appState, dStr);
      patch.schedule.forEach(function (row) {
        ctx.appState.overeatSpreads[row.date] = row;
        if (ctx.appState.deletedIds) delete ctx.appState.deletedIds['spread:' + row.date];
      });
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('已将 +' + ov + ' kcal 无痛平摊至未来 3 天（每天 ' + patch.perDayDelta + ' kcal，蛋白目标不变）');
      return true;
    }
    if (id === 'btn-clear-overeat-spread' || target.hasAttribute('data-clear-overeat-spread')) {
      const src = target.getAttribute('data-spread-source') || target.getAttribute('data-clear-overeat-spread') || '';
      if (!ctx.appState || !ctx.appState.overeatSpreads) return true;
      const backup = {};
      const delNow = Date.now();
      Object.keys(ctx.appState.overeatSpreads).forEach(function (k) {
        const entry = ctx.appState.overeatSpreads[k];
        if (!src || (entry && entry.sourceDate === src)) {
          backup[k] = entry;
          delete ctx.appState.overeatSpreads[k];
          ctx.appState.deletedIds = ctx.appState.deletedIds || {};
          ctx.appState.deletedIds['spread:' + k] = delNow;
        }
      });
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) {
        ctx.showToast('已撤销聚餐热量平摊', {
          undoLabel: '恢复',
          onUndo: function () {
            ctx.appState.overeatSpreads = ctx.appState.overeatSpreads || {};
            Object.assign(ctx.appState.overeatSpreads, backup);
            if (ctx.appState.deletedIds) {
              Object.keys(backup).forEach(function (k) { delete ctx.appState.deletedIds['spread:' + k]; });
            }
            if (ctx.persistState) ctx.persistState();
            if (ctx.renderApp) ctx.renderApp();
          }
        });
      }
      return true;
    }

    if (target.hasAttribute('data-goto-plan-day')) {
      const dIdx = Math.max(0, Math.min(6, Number(target.getAttribute('data-goto-plan-day')) || 0));
      if (ctx.uiState && ctx.appState) {
        ctx.uiState.activeTab = 'plans';
        ctx.uiState.previewPlanId = ctx.appState.activePlanId;
        ctx.uiState.selectedPlanDayIdx = dIdx;
      }
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.hasAttribute('data-plan-swap-days')) {
      const parts = String(target.getAttribute('data-plan-swap-days') || '').split(':');
      const pid = parts[0];
      const dayA = Number(parts[1]);
      const sel = typeof document !== 'undefined' ? document.getElementById('v2-plan-swap-target') : null;
      const dayB = sel ? Number(sel.value) : NaN;
      const plan = ctx.getPlanWithOverrides ? ctx.getPlanWithOverrides(pid) : null;
      if (!ctx.appState || !plan || !plan.days || isNaN(dayA) || isNaN(dayB) || dayA === dayB || dayA < 0 || dayB < 0 || dayA >= plan.days.length || dayB >= plan.days.length) return true;
      const dA = plan.days[dayA];
      const dB = plan.days[dayB];
      const prevRaw = JSON.stringify((ctx.appState.planOverrides && ctx.appState.planOverrides[pid]) || null);
      ctx.appState.planOverrides = ctx.appState.planOverrides || {};
      ctx.appState.planOverrides[pid] = ctx.appState.planOverrides[pid] || {};
      ctx.appState.planOverrides[pid][dayA] = cloneDaySnapshot(dB);
      ctx.appState.planOverrides[pid][dayB] = cloneDaySnapshot(dA);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) {
        ctx.showToast('已对调「' + dA.dayName + ' · ' + dA.title + '」与「' + dB.dayName + ' · ' + dB.title + '」', {
          undoLabel: '撤销',
          onUndo: function () {
            const parsed = JSON.parse(prevRaw);
            ctx.appState.planOverrides = ctx.appState.planOverrides || {};
            if (parsed === null) delete ctx.appState.planOverrides[pid];
            else ctx.appState.planOverrides[pid] = parsed;
            if (ctx.persistState) ctx.persistState();
            if (ctx.renderApp) ctx.renderApp();
          }
        });
      }
      return true;
    }
    if (target.hasAttribute('data-plan-copy-day')) {
      const parts = String(target.getAttribute('data-plan-copy-day') || '').split(':');
      const pid = parts[0];
      const destIdx = Number(parts[1]);
      const sel = typeof document !== 'undefined' ? document.getElementById('v2-plan-copy-source') : null;
      const srcIdx = sel ? Number(sel.value) : NaN;
      const plan = ctx.getPlanWithOverrides ? ctx.getPlanWithOverrides(pid) : null;
      if (!ctx.appState || !plan || !plan.days || isNaN(destIdx) || isNaN(srcIdx) || destIdx === srcIdx || !plan.days[srcIdx] || !plan.days[destIdx] || plan.days[srcIdx].isRest) return true;
      const srcDay = plan.days[srcIdx];
      const destDay = plan.days[destIdx];
      const prevRaw = JSON.stringify((ctx.appState.planOverrides && ctx.appState.planOverrides[pid]) || null);
      const snap = cloneDaySnapshot(srcDay);
      snap.isRest = false;
      ctx.appState.planOverrides = ctx.appState.planOverrides || {};
      ctx.appState.planOverrides[pid] = ctx.appState.planOverrides[pid] || {};
      ctx.appState.planOverrides[pid][destIdx] = snap;
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) {
        ctx.showToast('已将「' + srcDay.dayName + ' · ' + srcDay.title + '」整套方案套用到「' + destDay.dayName + '」', {
          undoLabel: '撤销',
          onUndo: function () {
            const parsed = JSON.parse(prevRaw);
            ctx.appState.planOverrides = ctx.appState.planOverrides || {};
            if (parsed === null) delete ctx.appState.planOverrides[pid];
            else ctx.appState.planOverrides[pid] = parsed;
            if (ctx.persistState) ctx.persistState();
            if (ctx.renderApp) ctx.renderApp();
          }
        });
      }
      return true;
    }
    if (target.hasAttribute('data-plan-reset-overrides')) {
      const pid = target.getAttribute('data-plan-reset-overrides');
      if (!pid || !ctx.appState) return true;
      const prevRaw = JSON.stringify((ctx.appState.planOverrides && ctx.appState.planOverrides[pid]) || {});
      ctx.appState.planOverrides = ctx.appState.planOverrides || {};
      ctx.appState.planOverrides[pid] = {};
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) {
        ctx.showToast('已恢复本方案默认周一～周日排班', {
          undoLabel: '撤销',
          onUndo: function () {
            ctx.appState.planOverrides = ctx.appState.planOverrides || {};
            ctx.appState.planOverrides[pid] = JSON.parse(prevRaw);
            if (ctx.persistState) ctx.persistState();
            if (ctx.renderApp) ctx.renderApp();
          }
        });
      }
      return true;
    }

    return false;
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function' && typeof document.querySelectorAll === 'function' && !global.__fitcraftV2MenuBound) {
    global.__fitcraftV2MenuBound = true;
    document.addEventListener('click', function (ev) {
      const t = ev && ev.target;
      if (!t || typeof t.closest !== 'function') return;
      const inMenu = t.closest('details.aw-ex-more-menu');
      const clickedAction = t.closest('.aw-menu-btn');
      const openMenus = document.querySelectorAll('details.aw-ex-more-menu[open]');
      for (let i = 0; i < openMenus.length; i++) {
        const el = openMenus[i];
        if (!inMenu || el !== inMenu || Boolean(clickedAction)) {
          el.removeAttribute('open');
        }
      }
    });
  }

  global.FitCraftV2 = {
    ensureV2State: ensureV2State,
    renderWorkoutCompactBannersHtml: renderWorkoutCompactBannersHtml,
    renderExActionMenuHtml: renderExActionMenuHtml,
    evaluateIntraSetAutoreg: evaluateIntraSetAutoreg,
    renderAutoregBannerHtml: renderAutoregBannerHtml,
    applyAutoregSuggestion: applyAutoregSuggestion,
    compressExercisesForBudget: compressExercisesForBudget,
    renderTimeBudgetBarHtml: renderTimeBudgetBarHtml,
    computeEffectiveLoadKg: computeEffectiveLoadKg,
    diffWorkoutVsPlan: diffWorkoutVsPlan,
    renderFinishWritebackCardHtml: renderFinishWritebackCardHtml,
    applyWritebackToPlan: applyWritebackToPlan,
    extractFrequentMealCombos: extractFrequentMealCombos,
    renderMealQuickRepeatHtml: renderMealQuickRepeatHtml,
    computeOvereatSpreadPatch: computeOvereatSpreadPatch,
    applySpreadToTargets: applySpreadToTargets,
    renderOvereatSpreadBarHtml: renderOvereatSpreadBarHtml,
    renderDashRestFlexBtnHtml: renderDashRestFlexBtnHtml,
    renderWorkoutIdleTodayActionHtml: renderWorkoutIdleTodayActionHtml,
    renderPlanDayFlexToolsHtml: renderPlanDayFlexToolsHtml,
    handleClick: handleClick
  };
})(typeof window !== 'undefined' ? window : globalThis);
