/* FitCraft Module: Pure SVG Charts & Anatomical/Posture Diagrams */
(function (g) {
  'use strict';

  function create(deps) {
    const d = deps || {};
    const round1 = d.round1 || function (v) { return Math.round((Number(v) || 0) * 10) / 10; };
    const clamp = d.clamp || function (v, min, max) { return Math.max(min, Math.min(max, v)); };
    const escapeHtml = d.escapeHtml || function (s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    };
    const getLocalDateStr = d.getLocalDateStr || function () {
      const dt = new Date();
      return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
    };
    const addDaysStr = d.addDaysStr || function (baseStr, delta) {
      const p = String(baseStr || getLocalDateStr()).split('-').map(Number);
      const dt = new Date(p[0] || 2026, (p[1] || 1) - 1, p[2] || 1);
      dt.setDate(dt.getDate() + Number(delta || 0));
      return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
    };
    const getWeekdayIndex = d.getWeekdayIndex || function (dateStr) {
      const p = String(dateStr || getLocalDateStr()).split('-').map(Number);
      const wd = new Date(p[0] || 2026, (p[1] || 1) - 1, p[2] || 1).getDay();
      return wd === 0 ? 6 : wd - 1;
    };

    function renderCalorieRingSvg(consumed, target) {
      const cons = Math.max(0, Number(consumed) || 0);
      const tgt = Math.max(0, Number(target) || 0);
      const r = 40;
      const c = 2 * Math.PI * r;
      const pct = tgt > 0 ? clamp(cons / tgt, 0, 1.2) : 0;
      const dash = Math.min(pct, 1) * c;
      const color = cons > tgt + 150 ? 'var(--error)' : (tgt > 0 && cons >= tgt * 0.85 ? 'var(--success)' : 'var(--primary)');
      const remain = Math.round(tgt - cons);
      return '<svg width="104" height="104" viewBox="0 0 104 104" aria-label="热量圆环">' +
        '<circle cx="52" cy="52" r="' + r + '" fill="none" stroke="var(--secondary)" stroke-width="10"/>' +
        '<circle cx="52" cy="52" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + dash.toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 52 52)"/>' +
        '<text x="52" y="49" text-anchor="middle" fill="var(--foreground)" font-size="14" font-weight="700">' + Math.round(pct * 100) + '%</text>' +
        '<text x="52" y="66" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + (remain >= 0 ? '余' + remain : '超' + Math.abs(remain)) + '</text>' +
        '</svg>';
    }

    function renderSleepChartSvg(sleepLogs, targetHours) {
      const tgt = Number(targetHours) || 7.5;
      const sorted = (sleepLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
      if (sorted.length === 0) {
        return '<div class="text-muted fs-13" style="padding:36px 0;text-align:center;">暂无睡眠记录，请在右侧表单完成今日首次睡眠打卡。</div>';
      }
      const recent = sorted.slice(-14);
      const maxVal = Math.max(10, tgt + 1.5, Math.ceil(Math.max.apply(null, recent.map(function (r) { return Number(r.durationHours) || 0; })) + 1));

      const W = 640, H = 230, padL = 44, padR = 20, padT = 24, padB = 34;
      const innerW = W - padL - padR;
      const innerH = H - padT - padB;
      const yFor = function (v) { return padT + innerH - (v / maxVal) * innerH; };

      let grid = '';
      for (let gIdx = 0; gIdx <= 4; gIdx++) {
        const val = round1((maxVal * gIdx) / 4);
        const y = yFor(val);
        grid += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--card-border)" stroke-dasharray="3 3"/>';
        grid += '<text x="' + (padL - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" fill="var(--muted-foreground)" font-size="12">' + val + 'h</text>';
      }

      const ty = yFor(tgt);
      const targetLine = '<line x1="' + padL + '" y1="' + ty.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + ty.toFixed(1) + '" stroke="var(--primary)" stroke-width="1.6" stroke-dasharray="6 4"/>' +
        '<text x="' + (W - padR) + '" y="' + (ty - 6).toFixed(1) + '" text-anchor="end" fill="var(--primary)" font-size="12" font-weight="600">目标 ' + tgt + 'h</text>';

      const slotW = innerW / recent.length;
      const barW = Math.min(34, Math.max(14, slotW * 0.56));
      let bars = '';
      recent.forEach(function (r, idx) {
        const hrs = Number(r.durationHours) || 0;
        const x = padL + idx * slotW + (slotW - barW) / 2;
        const y = yFor(hrs);
        const h = Math.max(2, padT + innerH - y);
        const fill = hrs >= tgt - 0.1 ? 'var(--success)' : (hrs >= 6.5 ? 'var(--warning)' : 'var(--danger)');
        bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="5" fill="' + fill + '" fill-opacity="0.88"><title>' +
          escapeHtml(r.date) + '：' + hrs + 'h（' + escapeHtml(r.bedtime || '--') + '→' + escapeHtml(r.wakeTime || '--') + '，质量 ' + (r.quality || 3) + '/5★）</title></rect>';
        if (recent.length <= 10 || idx % 2 === 0 || idx === recent.length - 1) {
          bars += '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + Math.max(14, y - 5).toFixed(1) + '" text-anchor="middle" fill="var(--foreground)" font-size="12" font-weight="600">' + hrs + '</text>';
        }
        if (recent.length <= 8 || idx % 2 === 0 || idx === recent.length - 1) {
          bars += '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + escapeHtml(String(r.date || '').slice(5)) + '</text>';
        }
      });

      return '<svg class="svg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="近14天睡眠时长趋势图">' +
        grid + bars + targetLine +
        '</svg>';
    }

    function renderPostureBarsSvg(diag) {
      const items = [
        { label: '头前倾', val: clamp(diag.metrics.headForwardDeg, 0, 35), max: 35, warn: 15, bad: 22, unit: '°' },
        { label: '圆肩前移', val: clamp(diag.metrics.roundedShoulderDeg, 0, 30), max: 30, warn: 13, bad: 20, unit: '°' },
        { label: '骨盆前移', val: clamp(diag.metrics.pelvicForwardPct, 0, 15), max: 15, warn: 5.5, bad: 8.5, unit: '%' },
        { label: '膝超伸', val: clamp(Math.max(0, -diag.metrics.kneeHyperExtDeg), 0, 18), max: 18, warn: 5, bad: 10, unit: '°' },
        { label: '高低肩', val: clamp(diag.metrics.shoulderTiltDeg, 0, 10), max: 10, warn: 2.2, bad: 4.5, unit: '°' },
        { label: '脊柱侧偏', val: clamp(diag.metrics.spineDeviationPct, 0, 15), max: 15, warn: 5.5, bad: 10, unit: '%' }
      ];
      const W = 560, rowH = 30, padL = 78, padR = 54, padT = 10;
      const H = padT * 2 + items.length * rowH;
      const barMaxW = W - padL - padR;
      let out = '';
      items.forEach(function (it, idx) {
        const y = padT + idx * rowH;
        const pct = clamp(it.val / it.max, 0, 1);
        const warnX = padL + (it.warn / it.max) * barMaxW;
        const color = it.val >= it.bad ? 'var(--danger)' : (it.val >= it.warn ? 'var(--warning)' : 'var(--success)');
        out += '<text x="' + (padL - 8) + '" y="' + (y + 18) + '" text-anchor="end" fill="var(--foreground)" font-size="12" font-weight="600">' + it.label + '</text>';
        out += '<rect x="' + padL + '" y="' + (y + 6) + '" width="' + barMaxW + '" height="14" rx="7" fill="var(--secondary)"/>';
        out += '<rect x="' + padL + '" y="' + (y + 6) + '" width="' + Math.max(4, pct * barMaxW).toFixed(1) + '" height="14" rx="7" fill="' + color + '" fill-opacity="0.88"/>';
        out += '<line x1="' + warnX.toFixed(1) + '" y1="' + (y + 3) + '" x2="' + warnX.toFixed(1) + '" y2="' + (y + 23) + '" stroke="var(--muted-foreground)" stroke-width="1.2" stroke-dasharray="3 2"/>';
        out += '<text x="' + (W - 6) + '" y="' + (y + 18) + '" text-anchor="end" fill="' + color + '" font-size="12" font-weight="700">' + it.val + it.unit + '</text>';
      });
      return '<svg class="svg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="体态六维量化指标条形图">' + out + '</svg>';
    }

    function renderWeightChartSvg(bodyLogs, targetWeight) {
      const CalcEngine = d.CalcEngine;
      const sorted = (bodyLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
      if (sorted.length === 0) {
        return '<div class="text-muted fs-13" style="padding:36px 0;text-align:center;">暂无体重记录，请前往「维度与备份」或右侧快捷记录今日体重。</div>';
      }
      const recent = sorted.slice(-21);
      const trendAll = (CalcEngine && CalcEngine.ewmaTrend)
        ? CalcEngine.ewmaTrend(sorted, 0.2).slice(-recent.length)
        : ((CalcEngine && CalcEngine.movingAverage)
            ? CalcEngine.movingAverage(sorted, 7).slice(-recent.length)
            : sorted.slice(-recent.length).map(function (pt) { return { date: pt.date, avg: pt.weight }; }));
      const values = recent.map(function (x) { return x.weight; });
      if (targetWeight) values.push(Number(targetWeight));
      const minV = Math.floor(Math.min.apply(null, values) - 1);
      const maxV = Math.ceil(Math.max.apply(null, values) + 1);
      const span = Math.max(2, maxV - minV);

      const W = 640, H = 230, padL = 46, padR = 20, padT = 20, padB = 34;
      const innerW = W - padL - padR;
      const innerH = H - padT - padB;
      const xFor = function (i) {
        if (recent.length === 1) return padL + innerW / 2;
        return padL + (i / (recent.length - 1)) * innerW;
      };
      const yFor = function (v) {
        return padT + innerH - ((v - minV) / span) * innerH;
      };

      let grid = '';
      for (let gIdx = 0; gIdx <= 4; gIdx++) {
        const val = round1(minV + (span * gIdx) / 4);
        const y = yFor(val);
        grid += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--card-border)" stroke-dasharray="3 3"/>';
        grid += '<text x="' + (padL - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" fill="var(--muted-foreground)" font-size="12">' + val + '</text>';
      }

      let targetLine = '';
      if (targetWeight) {
        const ty = yFor(Number(targetWeight));
        targetLine = '<line x1="' + padL + '" y1="' + ty.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + ty.toFixed(1) + '" stroke="var(--success)" stroke-width="1.5" stroke-dasharray="6 4"/>' +
          '<text x="' + (W - padR) + '" y="' + (ty - 6).toFixed(1) + '" text-anchor="end" fill="var(--success)" font-size="12">目标 ' + targetWeight + 'kg</text>';
      }

      let trendPath = '';
      trendAll.forEach(function (pt, idx) {
        const x = xFor(idx).toFixed(1);
        const y = yFor(pt.avg).toFixed(1);
        trendPath += (idx === 0 ? 'M' : 'L') + x + ' ' + y + ' ';
      });

      let rawLine = '';
      recent.forEach(function (pt, idx) {
        const x = xFor(idx).toFixed(1);
        const y = yFor(pt.weight).toFixed(1);
        rawLine += (idx === 0 ? 'M' : 'L') + x + ' ' + y + ' ';
      });

      let dots = '';
      let xLabels = '';
      const step = Math.max(1, Math.ceil(recent.length / 6));
      recent.forEach(function (pt, idx) {
        const x = xFor(idx);
        const y = yFor(pt.weight);
        const trVal = trendAll[idx] ? trendAll[idx].avg : pt.weight;
        dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.5" fill="var(--chart-2)" stroke="var(--card)" stroke-width="1.5" class="weight-pt" data-date="' + escapeHtml(pt.date) + '" data-weight="' + pt.weight + '" data-ma="' + trVal + '"><title>' + escapeHtml(pt.date) + '：原始 ' + pt.weight + 'kg（EWMA 趋势 ' + trVal + 'kg）</title></circle>';
        if (idx % step === 0 || idx === recent.length - 1) {
          xLabels += '<text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + escapeHtml(String(pt.date || '').slice(5)) + '</text>';
        }
      });

      return '<svg class="svg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="体重与EWMA指数平滑趋势图">' +
        grid + targetLine +
        '<path d="' + rawLine + '" fill="none" stroke="var(--chart-2)" stroke-width="1.5" stroke-opacity="0.4"/>' +
        '<path d="' + trendPath + '" fill="none" stroke="var(--primary)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' +
        dots + xLabels +
        '</svg>';
    }

    function renderCalorieBarChartSvg(daysData, targetCalories) {
      const W = 640, H = 220, padL = 48, padR = 18, padT = 20, padB = 34;
      const innerW = W - padL - padR;
      const innerH = H - padT - padB;
      const maxVal = Math.max(targetCalories * 1.2, Math.max.apply(null, daysData.map(function (it) { return it.kcal; })) * 1.15, 2200);
      const yFor = function (v) { return padT + innerH - (v / maxVal) * innerH; };

      let grid = '';
      [0, 0.5, 1].forEach(function (ratio) {
        const val = Math.round(maxVal * ratio);
        const y = yFor(val);
        grid += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--card-border)" stroke-dasharray="3 3"/>';
        grid += '<text x="' + (padL - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" fill="var(--muted-foreground)" font-size="12">' + val + '</text>';
      });

      const ty = yFor(targetCalories);
      const targetLine = '<line x1="' + padL + '" y1="' + ty.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + ty.toFixed(1) + '" stroke="var(--primary)" stroke-width="1.6" stroke-dasharray="5 4"/>' +
        '<text x="' + (W - padR) + '" y="' + (ty - 5).toFixed(1) + '" text-anchor="end" fill="var(--primary)" font-size="12">目标 ' + targetCalories + '</text>';

      const slotW = innerW / daysData.length;
      const barW = Math.min(38, slotW * 0.56);
      let bars = '';
      daysData.forEach(function (it, idx) {
        const cx = padL + idx * slotW + slotW / 2;
        const x = cx - barW / 2;
        const h = Math.max(2, (it.kcal / maxVal) * innerH);
        const y = padT + innerH - h;
        let color = 'var(--secondary)';
        if (it.kcal > 0) {
          const diff = it.kcal - targetCalories;
          if (Math.abs(diff) <= 180) color = 'var(--success)';
          else if (diff > 180) color = 'var(--error)';
          else color = 'var(--warning)';
        }
        bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="5" fill="' + color + '"><title>' + escapeHtml(it.date) + '：' + it.kcal + ' kcal</title></rect>';
        if (it.kcal > 0) {
          bars += '<text x="' + cx.toFixed(1) + '" y="' + Math.max(padT + 10, y - 5).toFixed(1) + '" text-anchor="middle" fill="var(--foreground)" font-size="12">' + it.kcal + '</text>';
        }
        bars += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + escapeHtml(String(it.date || '').slice(5)) + '</text>';
      });

      return '<svg class="svg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="近7天热量摄入柱状图">' +
        grid + bars + targetLine + '</svg>';
    }

    function renderWorkoutHeatmapSvg(workouts) {
      const dayAgg = Object.create(null);
      (workouts || []).forEach(function (w) {
        if (!dayAgg[w.date]) dayAgg[w.date] = { sets: 0, cardioMin: 0, cardioKcal: 0 };
        const agg = dayAgg[w.date];
        const totalSets = (w.exercises || []).reduce(function (s, ex) {
          return s + (ex.sets || []).filter(function (x) { return x.done; }).length;
        }, 0);
        agg.sets += totalSets;
        (w.cardio || []).forEach(function (c) {
          agg.cardioMin += Number(c.minutes) || 0;
          agg.cardioKcal += Number(c.kcal) || 0;
        });
        if (w.type === 'cardio' && (w.cardio || []).length === 0) {
          agg.cardioMin += Number(w.durationMin) || 0;
          agg.cardioKcal += Number(w.caloriesBurned) || 0;
        }
      });

      const map = Object.create(null);
      Object.keys(dayAgg).forEach(function (dateStr) {
        const agg = dayAgg[dateStr];
        const strengthLvl = agg.sets >= 14 ? 3 : (agg.sets >= 6 ? 2 : (agg.sets > 0 ? 1 : 0));
        const cardioLvl = (agg.cardioMin >= 60 || agg.cardioKcal >= 400) ? 3 : ((agg.cardioMin >= 30 || agg.cardioKcal >= 200) ? 2 : ((agg.cardioMin > 0 || agg.cardioKcal > 0) ? 1 : 0));
        map[dateStr] = Math.max(strengthLvl, cardioLvl);
      });

      const today = getLocalDateStr();
      const todayIdx = getWeekdayIndex(today);
      const startOffset = -(7 * 7 + todayIdx);
      const dayNames = ['一', '二', '三', '四', '五', '六', '日'];
      const cellSize = 22, gap = 6, padL = 28, padT = 18;
      const W = padL + 8 * (cellSize + gap) + 12;
      const H = padT + 7 * (cellSize + gap) + 10;

      let labels = '';
      for (let r = 0; r < 7; r++) {
        if (r === 0 || r === 2 || r === 4 || r === 6) {
          labels += '<text x="12" y="' + (padT + r * (cellSize + gap) + 15) + '" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + dayNames[r] + '</text>';
        }
      }

      let cells = '';
      for (let col = 0; col < 8; col++) {
        for (let row = 0; row < 7; row++) {
          const offset = startOffset + col * 7 + row;
          const dStr = addDaysStr(today, offset);
          const isFuture = dStr > today;
          const lvl = isFuture ? -1 : (map[dStr] || 0);
          const agg = dayAgg[dStr];
          let fill = 'var(--secondary)';
          let op = '1';
          if (lvl === -1) { fill = 'var(--secondary)'; op = '0.35'; }
          else if (lvl === 1) { fill = 'var(--chart-4)'; op = '0.55'; }
          else if (lvl === 2) { fill = 'var(--primary)'; op = '0.8'; }
          else if (lvl === 3) { fill = 'var(--primary)'; op = '1'; }
          const x = padL + col * (cellSize + gap);
          const y = padT + row * (cellSize + gap);
          const stroke = dStr === today ? 'stroke="var(--foreground)" stroke-width="1.8"' : '';
          const cardioHint = agg && agg.cardioMin > 0 ? (' · 有氧 ' + agg.cardioMin + '分') : '';
          cells += '<rect x="' + x + '" y="' + y + '" width="' + cellSize + '" height="' + cellSize + '" rx="4" fill="' + fill + '" fill-opacity="' + op + '" ' + stroke + '><title>' + dStr + (lvl > 0 ? '：已完成训练（强度 ' + lvl + '/3' + cardioHint + '）' : (isFuture ? '：未到日期' : '：休息/未打卡')) + '</title></rect>';
        }
      }
      return '<svg class="svg-chart" style="max-width:340px" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="8周训练坚持热力图">' + labels + cells + '</svg>';
    }

    function renderMacroDonutSvg(proteinG, carbsG, fatG, totalKcal) {
      const pCal = proteinG * 4, cCal = carbsG * 4, fCal = fatG * 9;
      const sum = Math.max(1, pCal + cCal + fCal);
      const r = 52;
      const circ = 2 * Math.PI * r;
      const pLen = (pCal / sum) * circ;
      const cLen = (cCal / sum) * circ;
      const fLen = (fCal / sum) * circ;
      return '<svg width="144" height="144" viewBox="0 0 144 144" role="img" aria-label="三大营养素占比图">' +
        '<circle cx="72" cy="72" r="' + r + '" fill="none" stroke="var(--secondary)" stroke-width="16"/>' +
        '<circle cx="72" cy="72" r="' + r + '" fill="none" stroke="var(--chart-1)" stroke-width="16" stroke-dasharray="' + pLen.toFixed(1) + ' ' + circ.toFixed(1) + '" transform="rotate(-90 72 72)"/>' +
        '<circle cx="72" cy="72" r="' + r + '" fill="none" stroke="var(--chart-2)" stroke-width="16" stroke-dasharray="' + cLen.toFixed(1) + ' ' + circ.toFixed(1) + '" stroke-dashoffset="-' + pLen.toFixed(1) + '" transform="rotate(-90 72 72)"/>' +
        '<circle cx="72" cy="72" r="' + r + '" fill="none" stroke="var(--chart-3)" stroke-width="16" stroke-dasharray="' + fLen.toFixed(1) + ' ' + circ.toFixed(1) + '" stroke-dashoffset="-' + (pLen + cLen).toFixed(1) + '" transform="rotate(-90 72 72)"/>' +
        '<text x="72" y="68" text-anchor="middle" fill="var(--foreground)" font-size="18" font-weight="700">' + totalKcal + '</text>' +
        '<text x="72" y="86" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">kcal/日</text>' +
        '</svg>';
    }

    function renderMuscleMapSvg(weeklyVol, activeMuscle) {
      const colorFor = function (muscle) {
        const sets = weeklyVol[muscle] || 0;
        if (sets === 0) return 'var(--secondary)';
        if (sets <= 5) return 'var(--chart-4)';
        if (sets <= 14) return 'var(--primary)';
        return 'var(--warning)';
      };
      const strokeFor = function (muscle) {
        return activeMuscle === muscle ? 'stroke="var(--foreground)" stroke-width="2.4"' : 'stroke="var(--border)" stroke-width="1"';
      };
      return '<svg class="svg-chart" viewBox="0 0 380 265" role="img" aria-label="正背面人体肌群热力交互图">' +
        '<text x="95" y="18" text-anchor="middle" fill="var(--muted-foreground)" font-size="12" font-weight="600">正面肌群</text>' +
        '<text x="285" y="18" text-anchor="middle" fill="var(--muted-foreground)" font-size="12" font-weight="600">背面肌群</text>' +
        '<circle cx="95" cy="40" r="14" fill="var(--secondary)" stroke="var(--border)"/>' +
        '<ellipse cx="62" cy="68" rx="12" ry="11" class="muscle-zone" data-muscle-pick="shoulders" fill="' + colorFor('shoulders') + '" ' + strokeFor('shoulders') + '><title>肩部：本周 ' + weeklyVol.shoulders + ' 组（点击筛选）</title></ellipse>' +
        '<ellipse cx="128" cy="68" rx="12" ry="11" class="muscle-zone" data-muscle-pick="shoulders" fill="' + colorFor('shoulders') + '" ' + strokeFor('shoulders') + '><title>肩部：本周 ' + weeklyVol.shoulders + ' 组（点击筛选）</title></ellipse>' +
        '<path d="M72 62 Q95 56 118 62 L116 92 Q95 96 74 92 Z" class="muscle-zone" data-muscle-pick="chest" fill="' + colorFor('chest') + '" ' + strokeFor('chest') + '><title>胸部：本周 ' + weeklyVol.chest + ' 组（点击筛选）</title></path>' +
        '<rect x="46" y="79" width="14" height="44" rx="6" class="muscle-zone" data-muscle-pick="arms" fill="' + colorFor('arms') + '" ' + strokeFor('arms') + '><title>手臂：本周 ' + weeklyVol.arms + ' 组（点击筛选）</title></rect>' +
        '<rect x="130" y="79" width="14" height="44" rx="6" class="muscle-zone" data-muscle-pick="arms" fill="' + colorFor('arms') + '" ' + strokeFor('arms') + '><title>手臂：本周 ' + weeklyVol.arms + ' 组（点击筛选）</title></rect>' +
        '<rect x="77" y="95" width="36" height="44" rx="6" class="muscle-zone" data-muscle-pick="core" fill="' + colorFor('core') + '" ' + strokeFor('core') + '><title>核心腹肌：本周 ' + weeklyVol.core + ' 组（点击筛选）</title></rect>' +
        '<rect x="70" y="144" width="21" height="76" rx="8" class="muscle-zone" data-muscle-pick="legs" fill="' + colorFor('legs') + '" ' + strokeFor('legs') + '><title>臀腿：本周 ' + weeklyVol.legs + ' 组（点击筛选）</title></rect>' +
        '<rect x="99" y="144" width="21" height="76" rx="8" class="muscle-zone" data-muscle-pick="legs" fill="' + colorFor('legs') + '" ' + strokeFor('legs') + '><title>臀腿：本周 ' + weeklyVol.legs + ' 组（点击筛选）</title></rect>' +
        '<circle cx="285" cy="40" r="14" fill="var(--secondary)" stroke="var(--border)"/>' +
        '<ellipse cx="252" cy="68" rx="12" ry="11" class="muscle-zone" data-muscle-pick="shoulders" fill="' + colorFor('shoulders') + '" ' + strokeFor('shoulders') + '><title>肩部：本周 ' + weeklyVol.shoulders + ' 组</title></ellipse>' +
        '<ellipse cx="318" cy="68" rx="12" ry="11" class="muscle-zone" data-muscle-pick="shoulders" fill="' + colorFor('shoulders') + '" ' + strokeFor('shoulders') + '><title>肩部：本周 ' + weeklyVol.shoulders + ' 组</title></ellipse>' +
        '<path d="M262 60 L308 60 L303 118 L285 128 L267 118 Z" class="muscle-zone" data-muscle-pick="back" fill="' + colorFor('back') + '" ' + strokeFor('back') + '><title>背部：本周 ' + weeklyVol.back + ' 组（点击筛选）</title></path>' +
        '<rect x="236" y="79" width="14" height="44" rx="6" class="muscle-zone" data-muscle-pick="arms" fill="' + colorFor('arms') + '" ' + strokeFor('arms') + '><title>手臂：本周 ' + weeklyVol.arms + ' 组</title></rect>' +
        '<rect x="320" y="79" width="14" height="44" rx="6" class="muscle-zone" data-muscle-pick="arms" fill="' + colorFor('arms') + '" ' + strokeFor('arms') + '><title>手臂：本周 ' + weeklyVol.arms + ' 组</title></rect>' +
        '<path d="M265 132 Q285 125 305 132 L308 158 Q285 162 262 158 Z" class="muscle-zone" data-muscle-pick="legs" fill="' + colorFor('legs') + '" ' + strokeFor('legs') + '><title>臀腿：本周 ' + weeklyVol.legs + ' 组</title></path>' +
        '<rect x="261" y="162" width="21" height="58" rx="8" class="muscle-zone" data-muscle-pick="legs" fill="' + colorFor('legs') + '" ' + strokeFor('legs') + '><title>臀腿：本周 ' + weeklyVol.legs + ' 组</title></rect>' +
        '<rect x="288" y="162" width="21" height="58" rx="8" class="muscle-zone" data-muscle-pick="legs" fill="' + colorFor('legs') + '" ' + strokeFor('legs') + '><title>臀腿：本周 ' + weeklyVol.legs + ' 组</title></rect>' +
        '<text x="190" y="252" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">点击任意肌群区域即可筛选动作与查看本周完成组数</text>' +
        '</svg>';
    }

    function renderExerciseDiagramSvg(pattern) {
      const defs = '<defs><marker id="arrowHead" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="var(--primary)"/></marker></defs>';
      const bg = '<rect x="0" y="0" width="320" height="160" rx="10" fill="var(--secondary)"/>';
      let body = '';
      if (pattern === 'push') {
        body = '<rect x="65" y="108" width="190" height="12" rx="4" fill="var(--border)"/>' +
          '<line x1="95" y1="95" x2="210" y2="95" stroke="var(--foreground)" stroke-width="8" stroke-linecap="round"/>' +
          '<circle cx="226" cy="92" r="11" fill="var(--foreground)"/>' +
          '<line x1="175" y1="95" x2="175" y2="48" stroke="var(--chart-2)" stroke-width="6" stroke-linecap="round"/>' +
          '<g class="anim-el anim-push">' +
            '<line x1="145" y1="48" x2="205" y2="48" stroke="var(--primary)" stroke-width="6" stroke-linecap="round"/>' +
            '<circle cx="145" cy="48" r="6" fill="var(--primary)"/>' +
            '<circle cx="205" cy="48" r="6" fill="var(--primary)"/>' +
          '</g>' +
          '<line x1="125" y1="84" x2="125" y2="42" stroke="var(--primary)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<text x="160" y="144" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">沉肩收紧肩胛 · 肘与躯干呈45°-60°垂直推起</text>';
      } else if (pattern === 'pull') {
        body = '<line x1="80" y1="24" x2="240" y2="24" stroke="var(--border)" stroke-width="6" stroke-linecap="round"/>' +
          '<g class="anim-el anim-pull">' +
            '<line x1="125" y1="24" x2="195" y2="24" stroke="var(--primary)" stroke-width="5" stroke-linecap="round"/>' +
            '<circle cx="160" cy="50" r="10" fill="var(--foreground)"/>' +
            '<line x1="160" y1="62" x2="160" y2="104" stroke="var(--foreground)" stroke-width="8" stroke-linecap="round"/>' +
            '<polyline points="126,24 138,52 156,68" fill="none" stroke="var(--chart-2)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<polyline points="194,24 182,52 164,68" fill="none" stroke="var(--chart-2)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
          '</g>' +
          '<line x1="108" y1="42" x2="108" y2="86" stroke="var(--primary)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<line x1="212" y1="42" x2="212" y2="86" stroke="var(--primary)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<text x="160" y="144" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">先下沉肩胛骨 · 手肘向腰侧拉动发力</text>';
      } else if (pattern === 'squat') {
        body = '<line x1="50" y1="124" x2="270" y2="124" stroke="var(--border)" stroke-width="3"/>' +
          '<g class="anim-el anim-squat">' +
            '<circle cx="176" cy="36" r="11" fill="var(--foreground)"/>' +
            '<polyline points="172,49 144,82 180,82 174,104" fill="none" stroke="var(--foreground)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<line x1="158" y1="47" x2="188" y2="47" stroke="var(--primary)" stroke-width="5" stroke-linecap="round"/>' +
          '</g>' +
          '<line x1="115" y1="54" x2="115" y2="96" stroke="var(--primary)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<line x1="220" y1="96" x2="220" y2="54" stroke="var(--success)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<text x="160" y="144" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">膝盖顺脚尖打开 · 保持背部平直全掌蹬起</text>';
      } else if (pattern === 'hinge') {
        body = '<line x1="50" y1="124" x2="270" y2="124" stroke="var(--border)" stroke-width="3"/>' +
          '<line x1="138" y1="88" x2="144" y2="122" stroke="var(--foreground)" stroke-width="7" stroke-linecap="round"/>' +
          '<g class="anim-el anim-hinge">' +
            '<circle cx="195" cy="52" r="11" fill="var(--foreground)"/>' +
            '<line x1="184" y1="58" x2="140" y2="86" stroke="var(--foreground)" stroke-width="7" stroke-linecap="round"/>' +
            '<line x1="176" y1="64" x2="176" y2="100" stroke="var(--chart-2)" stroke-width="5" stroke-linecap="round"/>' +
            '<circle cx="176" cy="104" r="8" fill="var(--primary)"/>' +
          '</g>' +
          '<line x1="124" y1="78" x2="88" y2="78" stroke="var(--primary)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<text x="160" y="144" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">屈髋推臀向后 · 重物贴腿下放脊柱中立</text>';
      } else if (pattern === 'lunge') {
        body = '<line x1="40" y1="124" x2="280" y2="124" stroke="var(--border)" stroke-width="3"/>' +
          '<g class="anim-el anim-lunge">' +
            '<circle cx="155" cy="36" r="11" fill="var(--foreground)"/>' +
            '<line x1="155" y1="49" x2="152" y2="84" stroke="var(--foreground)" stroke-width="7" stroke-linecap="round"/>' +
            '<polyline points="152,84 195,86 195,112" fill="none" stroke="var(--chart-2)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<polyline points="152,84 115,104 92,96" fill="none" stroke="var(--muted-foreground)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
          '</g>' +
          '<line x1="226" y1="64" x2="226" y2="106" stroke="var(--primary)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<text x="160" y="144" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">前腿大小腿呈约90° · 垂直下蹲稳住骨盆</text>';
      } else if (pattern === 'isolation') {
        body = '<circle cx="145" cy="42" r="11" fill="var(--foreground)"/>' +
          '<line x1="145" y1="55" x2="145" y2="120" stroke="var(--foreground)" stroke-width="7" stroke-linecap="round"/>' +
          '<polyline points="148,66 155,95" fill="none" stroke="var(--chart-2)" stroke-width="5" stroke-linecap="round"/>' +
          '<g class="anim-el anim-iso">' +
            '<line x1="155" y1="95" x2="195" y2="95" stroke="var(--chart-2)" stroke-width="5" stroke-linecap="round"/>' +
            '<circle cx="198" cy="95" r="7" fill="var(--primary)"/>' +
          '</g>' +
          '<path d="M188,108 A40,40 0 0,0 192,66" fill="none" stroke="var(--primary)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<text x="160" y="144" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">锁定近端关节 · 顶峰收缩停顿1秒慢放</text>';
      } else if (pattern === 'core') {
        body = '<line x1="40" y1="118" x2="280" y2="118" stroke="var(--border)" stroke-width="3"/>' +
          '<g class="anim-el anim-core">' +
            '<circle cx="228" cy="84" r="10" fill="var(--foreground)"/>' +
            '<line x1="82" y1="106" x2="216" y2="90" stroke="var(--foreground)" stroke-width="7" stroke-linecap="round"/>' +
            '<polyline points="205,92 205,116 226,116" fill="none" stroke="var(--chart-2)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
          '</g>' +
          '<line x1="150" y1="70" x2="150" y2="94" stroke="var(--primary)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<text x="160" y="144" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">头肩髋踝成一线 · 肚脐内收保持均匀呼吸</text>';
      } else if (pattern === 'warmup') {
        body = '<circle cx="160" cy="40" r="11" fill="var(--foreground)"/>' +
          '<line x1="160" y1="53" x2="160" y2="104" stroke="var(--foreground)" stroke-width="7" stroke-linecap="round"/>' +
          '<line x1="160" y1="104" x2="140" y2="124" stroke="var(--muted-foreground)" stroke-width="6" stroke-linecap="round"/>' +
          '<line x1="160" y1="104" x2="180" y2="124" stroke="var(--muted-foreground)" stroke-width="6" stroke-linecap="round"/>' +
          '<g class="anim-el anim-warmup">' +
            '<line x1="112" y1="68" x2="208" y2="68" stroke="var(--warning)" stroke-width="6" stroke-linecap="round"/>' +
            '<circle cx="112" cy="68" r="6" fill="var(--warning)"/>' +
            '<circle cx="208" cy="68" r="6" fill="var(--warning)"/>' +
          '</g>' +
          '<path d="M98,86 A32,32 0 0,1 114,44" fill="none" stroke="var(--primary)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<path d="M222,44 A32,32 0 0,1 206,86" fill="none" stroke="var(--primary)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<text x="160" y="146" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">动态由小到大活动关节 · 微微出汗切勿力竭</text>';
      } else if (pattern === 'stretch') {
        body = '<line x1="40" y1="122" x2="280" y2="122" stroke="var(--border)" stroke-width="3"/>' +
          '<circle cx="106" cy="78" r="10" fill="var(--foreground)"/>' +
          '<g class="anim-el anim-stretch">' +
            '<path d="M116,84 Q165,70 218,96" fill="none" stroke="var(--primary)" stroke-width="7" stroke-linecap="round"/>' +
            '<line x1="114" y1="88" x2="72" y2="118" stroke="var(--chart-2)" stroke-width="6" stroke-linecap="round"/>' +
            '<line x1="218" y1="96" x2="256" y2="118" stroke="var(--chart-2)" stroke-width="6" stroke-linecap="round"/>' +
          '</g>' +
          '<line x1="138" y1="54" x2="188" y2="54" stroke="var(--primary)" stroke-width="2.5" marker-end="url(#arrowHead)"/>' +
          '<text x="160" y="146" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">慢呼气静态延展 30 秒 · 轻微酸爽切忌弹震硬拉</text>';
      } else {
        body = '<path d="M45,98 Q85,48 125,92 T205,82 T275,58" fill="none" stroke="var(--primary)" stroke-width="3.5" stroke-linecap="round"/>' +
          '<circle cx="125" cy="92" r="5" fill="var(--chart-2)"/>' +
          '<circle cx="205" cy="82" r="5" fill="var(--chart-2)"/>' +
          '<circle cx="275" cy="58" r="6" fill="var(--success)"/>' +
          '<circle cx="45" cy="98" r="7" fill="var(--primary)" class="anim-el anim-cardio"/>' +
          '<text x="160" y="144" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">稳定节奏呼吸 · 维持目标心率区间输出</text>';
      }
      return '<svg class="svg-chart" viewBox="0 0 320 160" role="img" aria-label="动作发力动态演示图">' + defs + bg + body + '</svg>';
    }

    function renderStrengthProgressSvg(workouts, exerciseId, exMeta, bodyWeightKg) {
      const CalcEngine = d.CalcEngine;
      const points = [];
      (workouts || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).forEach(function (w) {
        let maxWt = 0, max1RM = 0;
        (w.exercises || []).forEach(function (item) {
          if (item.exerciseId !== exerciseId) return;
          (item.sets || []).forEach(function (s) {
            if (!s.done) return;
            const wt = Number(s.weight) || 0;
            const rp = Number(s.reps) || 0;
            const est = (CalcEngine && CalcEngine.estimateEffective1RM)
              ? CalcEngine.estimateEffective1RM(wt, rp, exMeta, bodyWeightKg).avg
              : ((CalcEngine && CalcEngine.estimate1RM) ? CalcEngine.estimate1RM(wt, rp).avg : wt);
            if (wt > maxWt) maxWt = wt;
            if (est > max1RM) max1RM = est;
          });
        });
        if (max1RM > 0) points.push({ date: w.date, weight: maxWt, e1rm: max1RM });
      });
      if (points.length === 0) {
        return '<div class="text-muted fs-13" style="padding:28px 0;text-align:center;">该动作暂无已完成打卡记录，完成一次训练后即可查看进步曲线。</div>';
      }
      const W = 600, H = 200, padL = 46, padR = 20, padT = 18, padB = 32;
      const innerW = W - padL - padR, innerH = H - padT - padB;
      const allVals = points.flatMap(function (p) { return [p.weight, p.e1rm]; });
      const minV = Math.max(0, Math.floor(Math.min.apply(null, allVals) - 5));
      const maxV = Math.ceil(Math.max.apply(null, allVals) + 5);
      const span = Math.max(5, maxV - minV);
      const xFor = function (i) { return points.length === 1 ? padL + innerW / 2 : padL + (i / (points.length - 1)) * innerW; };
      const yFor = function (v) { return padT + innerH - ((v - minV) / span) * innerH; };

      let grid = '';
      for (let gIdx = 0; gIdx <= 3; gIdx++) {
        const val = Math.round(minV + (span * gIdx) / 3);
        const y = yFor(val);
        grid += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--card-border)" stroke-dasharray="3 3"/>';
        grid += '<text x="' + (padL - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" fill="var(--muted-foreground)" font-size="12">' + val + '</text>';
      }
      let p1 = '', p2 = '', dots = '', xlabs = '';
      const isBw = exMeta && exMeta.equipment === 'bodyweight';
      points.forEach(function (pt, idx) {
        const x = xFor(idx);
        const y1 = yFor(pt.e1rm);
        const y2 = yFor(pt.weight);
        p1 += (idx === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y1.toFixed(1) + ' ';
        p2 += (idx === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y2.toFixed(1) + ' ';
        dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y1.toFixed(1) + '" r="4.5" fill="var(--primary)"><title>' + escapeHtml(pt.date) + (isBw ? ' 折算总负荷1RM: ' : ' 预估1RM: ') + pt.e1rm + 'kg</title></circle>';
        dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="4" fill="var(--chart-2)"><title>' + escapeHtml(pt.date) + (isBw ? ' 附加负重: ' : ' 最大重量: ') + pt.weight + 'kg</title></circle>';
        xlabs += '<text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + escapeHtml(String(pt.date || '').slice(5)) + '</text>';
      });
      return '<svg class="svg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="力量进步曲线">' +
        grid +
        '<path d="' + p2 + '" fill="none" stroke="var(--chart-2)" stroke-width="2" stroke-dasharray="4 3"/>' +
        '<path d="' + p1 + '" fill="none" stroke="var(--primary)" stroke-width="2.6"/>' +
        dots + xlabs + '</svg>';
    }

    function renderCircumferenceChartSvg(bodyLogs) {
      const sorted = (bodyLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
      if (sorted.length < 1) {
        return '<div class="text-muted fs-13" style="padding:28px 0;text-align:center;">记录至少 1 条围度后即可查看变化对比。</div>';
      }
      const first = sorted[0];
      const last = sorted[sorted.length - 1];
      const fields = [
        { key: 'waist', label: '腰围' },
        { key: 'hip', label: '臀围' },
        { key: 'chest', label: '胸围' },
        { key: 'thigh', label: '大腿围' },
        { key: 'arm', label: '臂围' }
      ].filter(function (f) { return Number(first[f.key]) > 0 && Number(last[f.key]) > 0; });
      if (fields.length === 0) {
        return '<div class="text-muted fs-13" style="padding:28px 0;text-align:center;">请填写腰/臀/胸/臂/腿围度以生成对比柱状图。</div>';
      }
      const W = 560, H = 200, padL = 42, padR = 16, padT = 22, padB = 34;
      const innerW = W - padL - padR, innerH = H - padT - padB;
      const maxV = Math.ceil(Math.max.apply(null, fields.flatMap(function (f) { return [Number(first[f.key]), Number(last[f.key])]; })) * 1.1);
      const yFor = function (v) { return padT + innerH - (v / maxV) * innerH; };
      let grid = '';
      [0, 0.5, 1].forEach(function (r) {
        const val = Math.round(maxV * r);
        const y = yFor(val);
        grid += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--card-border)" stroke-dasharray="3 3"/>';
        grid += '<text x="' + (padL - 6) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" fill="var(--muted-foreground)" font-size="12">' + val + '</text>';
      });
      const slotW = innerW / fields.length;
      let bars = '';
      fields.forEach(function (f, idx) {
        const v1 = Number(first[f.key]), v2 = Number(last[f.key]);
        const cx = padL + idx * slotW + slotW / 2;
        const bw = Math.min(22, slotW * 0.28);
        const h1 = (v1 / maxV) * innerH, h2 = (v2 / maxV) * innerH;
        bars += '<rect x="' + (cx - bw - 2).toFixed(1) + '" y="' + (padT + innerH - h1).toFixed(1) + '" width="' + bw + '" height="' + h1.toFixed(1) + '" rx="4" fill="var(--chart-6)" fill-opacity="0.65"><title>初始 ' + f.label + '：' + v1 + 'cm</title></rect>';
        bars += '<rect x="' + (cx + 2).toFixed(1) + '" y="' + (padT + innerH - h2).toFixed(1) + '" width="' + bw + '" height="' + h2.toFixed(1) + '" rx="4" fill="var(--primary)"><title>最新 ' + f.label + '：' + v2 + 'cm</title></rect>';
        const diff = round1(v2 - v1);
        const diffStr = (diff > 0 ? '+' : '') + diff;
        bars += '<text x="' + cx.toFixed(1) + '" y="' + Math.max(14, padT + innerH - Math.max(h1, h2) - 5).toFixed(1) + '" text-anchor="middle" fill="var(--foreground)" font-size="12">' + diffStr + 'cm</text>';
        bars += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + f.label + '</text>';
      });
      return '<svg class="svg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="围度初始与最新对比图">' + grid + bars + '</svg>';
    }

    return {
      renderCalorieRingSvg: renderCalorieRingSvg,
      renderSleepChartSvg: renderSleepChartSvg,
      renderPostureBarsSvg: renderPostureBarsSvg,
      renderWeightChartSvg: renderWeightChartSvg,
      renderCalorieBarChartSvg: renderCalorieBarChartSvg,
      renderWorkoutHeatmapSvg: renderWorkoutHeatmapSvg,
      renderMacroDonutSvg: renderMacroDonutSvg,
      renderMuscleMapSvg: renderMuscleMapSvg,
      renderExerciseDiagramSvg: renderExerciseDiagramSvg,
      renderStrengthProgressSvg: renderStrengthProgressSvg,
      renderCircumferenceChartSvg: renderCircumferenceChartSvg
    };
  }

  g.FitCraftCharts = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);
