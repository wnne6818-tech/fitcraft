/* FitCraft Smartwatch Live Bridge Module (OPPO Watch X2 & Standard BLE 0x180D) */
(function (global) {
  'use strict';

  const HR_SERVICE_UUID = 0x180d;
  const HR_MEASUREMENT_UUID = 0x2a37;
  const BATTERY_SERVICE_UUID = 0x180f;
  const BATTERY_LEVEL_UUID = 0x2a19;
  const FIT_EPOCH_UNIX = 631065600; // 1989-12-31T00:00:00Z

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

  function round1(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function formatDateYMD(dateObj) {
    const d = dateObj instanceof Date && !isNaN(dateObj.getTime()) ? dateObj : new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  // ==================================================================
  // 1. State Normalization
  // ==================================================================
  function ensureWatchState(st) {
    if (!st || typeof st !== 'object') return;
    if (!st.watchPrefs || typeof st.watchPrefs !== 'object') st.watchPrefs = {};
    const wp = st.watchPrefs;
    if (!wp.model) wp.model = 'oppo_watch_x2';
    if (typeof wp.notifyOnRestDone !== 'boolean') wp.notifyOnRestDone = true;
    if (typeof wp.notifyOnHrReady !== 'boolean') wp.notifyOnHrReady = true;
    if (!Number(wp.hrReadyPct)) wp.hrReadyPct = 65;
    wp.hrReadyPct = clamp(Math.round(Number(wp.hrReadyPct)), 50, 80);
    if (typeof wp.useHrKcal !== 'boolean') wp.useHrKcal = true;
    if (wp.restingHrOverride === undefined) wp.restingHrOverride = '';
    if (wp.lastDeviceName === undefined) wp.lastDeviceName = '';
  }

  // ==================================================================
  // 2. Heart Rate Zones (Karvonen HRR), HRV (RMSSD) & Keytel Calories
  // ==================================================================
  function getMaxHr(age) {
    const a = clamp(Number(age) || 28, 12, 90);
    return Math.round(208 - 0.7 * a); // Tanaka et al. (2001)
  }

  function getRestingHr(appState) {
    const wp = (appState && appState.watchPrefs) || {};
    const ov = Number(wp.restingHrOverride);
    if (ov >= 35 && ov <= 110) return Math.round(ov);
    const habits = (appState && appState.habits) || {};
    const dates = Object.keys(habits).sort().reverse();
    for (let i = 0; i < dates.length; i++) {
      const r = Number(habits[dates[i]] && habits[dates[i]].restingHr);
      if (r >= 35 && r <= 110) return Math.round(r);
    }
    return 60;
  }

  function getHrZone(bpm, maxHr, restHr) {
    const b = Number(bpm) || 0;
    const mx = Math.max(120, Number(maxHr) || 188);
    const rs = clamp(Number(restHr) || 60, 35, mx - 40);
    const hrrPct = Math.round(((b - rs) / Math.max(40, mx - rs)) * 100);
    if (hrrPct < 60) return { zone: 1, name: 'Z1 热身恢复', short: 'Z1', color: '#64748b', hrrPct: Math.max(0, hrrPct) };
    if (hrrPct < 70) return { zone: 2, name: 'Z2 燃脂有氧', short: 'Z2', color: '#10b981', hrrPct: hrrPct };
    if (hrrPct < 80) return { zone: 3, name: 'Z3 有氧耐力', short: 'Z3', color: '#3b82f6', hrrPct: hrrPct };
    if (hrrPct < 90) return { zone: 4, name: 'Z4 乳酸阈值', short: 'Z4', color: '#f59e0b', hrrPct: hrrPct };
    return { zone: 5, name: 'Z5 无氧极限', short: 'Z5', color: '#ef4444', hrrPct: Math.min(115, hrrPct) };
  }

  function getReadyHrTarget(maxHr, restHr, readyPct) {
    const mx = Math.max(120, Number(maxHr) || 188);
    const rs = clamp(Number(restHr) || 60, 35, mx - 40);
    const pct = clamp(Number(readyPct) || 65, 50, 80);
    return Math.round(rs + (mx - rs) * (pct / 100));
  }

  function computeKeytelKcal(gender, weightKg, age, avgHr, durationMin) {
    const hr = Number(avgHr) || 0;
    const mins = Number(durationMin) || 0;
    const wt = clamp(Number(weightKg) || 70, 30, 220);
    const a = clamp(Number(age) || 28, 12, 90);
    if (hr < 55 || mins <= 0) return 0;
    const kcalPerMin = gender === 'female'
      ? (-20.4022 + 0.4472 * hr - 0.1263 * wt + 0.074 * a) / 4.184
      : (-55.0969 + 0.6309 * hr + 0.1988 * wt + 0.2017 * a) / 4.184;
    return Math.max(0, Math.round(Math.max(1.2, kcalPerMin) * mins));
  }

  function computeRmssdMs(rrList) {
    if (!Array.isArray(rrList) || rrList.length < 4) return 0;
    let sumSq = 0;
    let count = 0;
    for (let i = 1; i < rrList.length; i++) {
      const prev = rrList[i - 1], cur = rrList[i];
      if (prev < 300 || prev > 2000 || cur < 300 || cur > 2000) continue;
      if (Math.abs(cur - prev) / prev > 0.25) continue; // filter motion artifacts
      const diff = cur - prev;
      sumSq += diff * diff;
      count++;
    }
    if (count < 3) return 0;
    return Math.round(Math.sqrt(sumSq / count));
  }

  // ==================================================================
  // 3. Bluetooth SIG 0x2A37 Heart Rate Measurement Parser
  // ==================================================================
  function parseHeartRateMeasurement(dataView) {
    if (!dataView || dataView.byteLength < 2) return null;
    const flags = dataView.getUint8(0);
    const is16Bit = (flags & 0x01) !== 0;
    const contactSupported = (flags & 0x04) !== 0;
    const contactDetected = (flags & 0x02) !== 0;
    const hasEnergy = (flags & 0x08) !== 0;
    const hasRR = (flags & 0x10) !== 0;

    let offset = 1;
    let bpm = 0;
    if (is16Bit) {
      if (offset + 2 > dataView.byteLength) return null;
      bpm = dataView.getUint16(offset, true);
      offset += 2;
    } else {
      bpm = dataView.getUint8(offset);
      offset += 1;
    }

    let energyKj = null;
    if (hasEnergy && offset + 2 <= dataView.byteLength) {
      energyKj = dataView.getUint16(offset, true);
      offset += 2;
    }

    const rrMs = [];
    if (hasRR) {
      while (offset + 2 <= dataView.byteLength) {
        const raw = dataView.getUint16(offset, true);
        offset += 2;
        const ms = Math.round((raw * 1000) / 1024);
        if (ms >= 300 && ms <= 2000) rrMs.push(ms);
      }
    }

    if (bpm < 30 || bpm > 240) return null;
    return { bpm: bpm, contactSupported: contactSupported, contactDetected: contactDetected, energyKj: energyKj, rrMs: rrMs };
  }

  // ==================================================================
  // 4. OPPO Health .TCX (XML) & .FIT (Binary) Zero-Dep Parsers
  // ==================================================================
  const FIT_SPORT_LABELS = {
    0: '综合运动', 1: '跑步', 2: '骑行', 4: '健身器材', 5: '游泳',
    10: '力量训练', 11: '健走', 15: '椭圆机/划船', 17: '登山徒步',
    21: '网球', 22: '羽毛球', 23: '乒乓球', 24: '篮球', 25: '排球'
  };

  function mapSportToCardioKey(sportLabel) {
    const s = String(sportLabel || '').toLowerCase();
    if (/run|跑/.test(s)) return 'running';
    if (/cycl|bik|骑/.test(s)) return 'cycling';
    if (/swim|泳/.test(s)) return 'swimming';
    if (/walk|步|走/.test(s)) return 'brisk_walk';
    if (/hik|山|徒步/.test(s)) return 'hiking';
    if (/badminton|羽/.test(s)) return 'badminton';
    if (/volleyball|排球/.test(s)) return 'volleyball';
    if (/basketball|篮球/.test(s)) return 'basketball';
    if (/rope|跳绳/.test(s)) return 'jump_rope';
    if (/row|划船/.test(s)) return 'rowing';
    return 'hiit_circuit';
  }

  function parseTcxText(xmlText) {
    const raw = String(xmlText || '');
    if (!raw.trim() || (!/<TrainingCenterDatabase/i.test(raw) && !/<Activity[\s>]/i.test(raw))) {
      return { ok: false, error: '未识别到有效的 TCX XML 运动记录结构' };
    }
    const sportMatch = raw.match(/<Activity[^>]*Sport=["']([^"']+)["']/i);
    const sportRaw = sportMatch ? sportMatch[1] : 'Other';
    const sportMap = { Running: '跑步', Biking: '骑行', Cycling: '骑行', Swimming: '游泳', Walking: '健走', Hiking: '登山徒步', Other: '综合训练' };
    const sportLabel = sportMap[sportRaw] || sportRaw;

    const idMatch = raw.match(/<Id>\s*([^<]+?)\s*<\/Id>/i) || raw.match(/StartTime=["']([^"']+)["']/i);
    let dateStr = formatDateYMD(new Date());
    if (idMatch) {
      const dt = new Date(idMatch[1]);
      if (!isNaN(dt.getTime())) dateStr = formatDateYMD(dt);
    }

    const sumTags = function (tagName) {
      const re = new RegExp('<' + tagName + '>\\s*([\\d.]+)\\s*<\\/' + tagName + '>', 'gi');
      let m, sum = 0;
      while ((m = re.exec(raw)) !== null) sum += Number(m[1]) || 0;
      return sum;
    };

    const totalSec = sumTags('TotalTimeSeconds');
    const distMeters = sumTags('DistanceMeters');
    const calories = Math.round(sumTags('Calories'));

    // Extract HR values from lap summaries or trackpoints
    const avgHrMatches = [];
    let m;
    const avgRe = /<AverageHeartRateBpm[^>]*>[\s\S]*?<Value>\s*(\d+(?:\.\d+)?)\s*<\/Value>/gi;
    while ((m = avgRe.exec(raw)) !== null) avgHrMatches.push(Number(m[1]));

    const maxHrMatches = [];
    const maxRe = /<MaximumHeartRateBpm[^>]*>[\s\S]*?<Value>\s*(\d+(?:\.\d+)?)\s*<\/Value>/gi;
    while ((m = maxRe.exec(raw)) !== null) maxHrMatches.push(Number(m[1]));

    const tpHrs = [];
    const tpRe = /<HeartRateBpm[^>]*>[\s\S]*?<Value>\s*(\d+(?:\.\d+)?)\s*<\/Value>/gi;
    while ((m = tpRe.exec(raw)) !== null) {
      const v = Number(m[1]);
      if (v >= 35 && v <= 235) tpHrs.push(v);
    }

    const avgHr = avgHrMatches.length
      ? Math.round(avgHrMatches.reduce(function (a, b) { return a + b; }, 0) / avgHrMatches.length)
      : (tpHrs.length ? Math.round(tpHrs.reduce(function (a, b) { return a + b; }, 0) / tpHrs.length) : 0);
    const maxHr = maxHrMatches.length
      ? Math.round(Math.max.apply(null, maxHrMatches))
      : (tpHrs.length ? Math.round(Math.max.apply(null, tpHrs)) : 0);

    const durationMin = Math.max(1, Math.round(totalSec / 60));
    if (totalSec <= 0 && tpHrs.length === 0 && calories <= 0) {
      return { ok: false, error: 'TCX 文件中未找到有效运动时长或心率数据' };
    }

    return {
      ok: true,
      format: 'TCX',
      date: dateStr,
      sport: sportLabel,
      cardioKey: mapSportToCardioKey(sportLabel),
      durationMin: durationMin,
      distanceKm: distMeters > 0 ? round1(distMeters / 1000) : 0,
      calories: calories,
      avgHr: avgHr,
      maxHr: maxHr,
      sampleCount: tpHrs.length
    };
  }

  function parseFitArrayBuffer(arrayBuffer) {
    if (!arrayBuffer || arrayBuffer.byteLength < 14) {
      return { ok: false, error: 'FIT 文件过短或为空' };
    }
    const dv = new DataView(arrayBuffer);
    const headerSize = dv.getUint8(0);
    if (headerSize < 12 || headerSize > arrayBuffer.byteLength) {
      return { ok: false, error: 'FIT 文件头长度异常' };
    }
    const magic = String.fromCharCode(dv.getUint8(8), dv.getUint8(9), dv.getUint8(10), dv.getUint8(11));
    if (magic !== '.FIT') {
      return { ok: false, error: '不是标准的 .FIT 运动记录文件（缺少 .FIT 标识）' };
    }
    const dataSize = dv.getUint32(4, true);
    const dataEnd = Math.min(arrayBuffer.byteLength, headerSize + dataSize);

    const localDefs = {};
    let offset = headerSize;
    let session = null;
    const recordHrs = [];
    let firstTs = 0, lastTs = 0;

    const readBaseVal = function (pos, size, baseType, littleEndian) {
      if (pos + size > dataEnd) return null;
      const bt = baseType & 0x1f;
      if (bt === 0 || bt === 2 || bt === 10) return size >= 1 ? dv.getUint8(pos) : null;
      if (bt === 1) return size >= 1 ? dv.getInt8(pos) : null;
      if (bt === 3 && size >= 2) return dv.getInt16(pos, littleEndian);
      if ((bt === 4 || bt === 11) && size >= 2) return dv.getUint16(pos, littleEndian);
      if (bt === 5 && size >= 4) return dv.getInt32(pos, littleEndian);
      if ((bt === 6 || bt === 12) && size >= 4) return dv.getUint32(pos, littleEndian);
      if (bt === 8 && size >= 4) return dv.getFloat32(pos, littleEndian);
      return null;
    };

    let guard = 0;
    while (offset < dataEnd && guard < 200000) {
      guard++;
      const hdr = dv.getUint8(offset++);
      const isCompressedTs = (hdr & 0x80) !== 0;
      const isDefinition = !isCompressedTs && (hdr & 0x40) !== 0;
      const hasDevFields = isDefinition && (hdr & 0x20) !== 0;
      const localNum = isCompressedTs ? ((hdr >> 5) & 0x03) : (hdr & 0x0f);

      if (isDefinition) {
        if (offset + 5 > dataEnd) break;
        offset += 1; // reserved
        const arch = dv.getUint8(offset++); // 0=LE, 1=BE
        const littleEndian = arch === 0;
        const globalMsgNum = dv.getUint16(offset, littleEndian);
        offset += 2;
        const numFields = dv.getUint8(offset++);
        const fields = [];
        for (let i = 0; i < numFields; i++) {
          if (offset + 3 > dataEnd) break;
          fields.push({ num: dv.getUint8(offset), size: dv.getUint8(offset + 1), baseType: dv.getUint8(offset + 2) });
          offset += 3;
        }
        let devBytes = 0;
        if (hasDevFields && offset < dataEnd) {
          const numDev = dv.getUint8(offset++);
          for (let j = 0; j < numDev; j++) {
            if (offset + 3 > dataEnd) break;
            devBytes += dv.getUint8(offset + 1);
            offset += 3;
          }
        }
        localDefs[localNum] = { globalMsgNum: globalMsgNum, littleEndian: littleEndian, fields: fields, devBytes: devBytes };
      } else {
        const def = localDefs[localNum];
        if (!def) break;
        const rec = {};
        for (let i = 0; i < def.fields.length; i++) {
          const f = def.fields[i];
          if (def.globalMsgNum === 18 || def.globalMsgNum === 20) {
            rec[f.num] = readBaseVal(offset, f.size, f.baseType, def.littleEndian);
          }
          offset += f.size;
        }
        offset += def.devBytes;
        if (offset > dataEnd) break;

        if (def.globalMsgNum === 18) { // Session
          session = rec;
        } else if (def.globalMsgNum === 20) { // Record
          const hr = rec[3];
          if (hr && hr !== 0xff && hr >= 35 && hr <= 235) recordHrs.push(hr);
          const ts = rec[253];
          if (ts && ts !== 0xffffffff && ts > 100000000) {
            if (!firstTs || ts < firstTs) firstTs = ts;
            if (ts > lastTs) lastTs = ts;
          }
        }
      }
    }

    if (!session && recordHrs.length === 0) {
      return { ok: false, error: 'FIT 文件中未解析到运动摘要 (Session) 或心率记录' };
    }

    const s = session || {};
    const sportId = (s[5] !== null && s[5] !== undefined && s[5] !== 0xff) ? s[5] : 0;
    const sportLabel = FIT_SPORT_LABELS[sportId] || 'OPPO手表运动';

    const rawStart = (s[2] && s[2] !== 0xffffffff) ? s[2] : (s[253] && s[253] !== 0xffffffff ? s[253] : firstTs);
    const dateStr = rawStart > 100000000
      ? formatDateYMD(new Date((rawStart + FIT_EPOCH_UNIX) * 1000))
      : formatDateYMD(new Date());

    const timerSec = (s[8] && s[8] !== 0xffffffff) ? s[8] / 1000 : ((s[7] && s[7] !== 0xffffffff) ? s[7] / 1000 : Math.max(0, lastTs - firstTs));
    const distMeters = (s[9] && s[9] !== 0xffffffff) ? s[9] / 100 : 0;
    const calories = (s[11] && s[11] !== 0xffff) ? Math.round(s[11]) : 0;
    const avgHr = (s[16] && s[16] !== 0xff) ? s[16] : (recordHrs.length ? Math.round(recordHrs.reduce(function (a, b) { return a + b; }, 0) / recordHrs.length) : 0);
    const maxHr = (s[17] && s[17] !== 0xff) ? s[17] : (recordHrs.length ? Math.max.apply(null, recordHrs) : 0);

    return {
      ok: true,
      format: 'FIT',
      date: dateStr,
      sport: sportLabel,
      cardioKey: mapSportToCardioKey(sportLabel),
      durationMin: Math.max(1, Math.round(timerSec / 60)),
      distanceKm: distMeters > 0 ? round1(distMeters / 1000) : 0,
      calories: calories,
      avgHr: avgHr,
      maxHr: maxHr,
      sampleCount: recordHrs.length
    };
  }

  // ==================================================================
  // 5. Live BLE + Watch Notification Bridge Runtime
  // ==================================================================
  const rt = {
    connected: false,
    connecting: false,
    simulated: false,
    device: null,
    server: null,
    hrChar: null,
    deviceName: '',
    batteryPct: null,
    currentBpm: 0,
    lastBeatAt: 0,
    rrWindow: [],
    currentHrvMs: 0,
    samples: [],        // [{ ts, bpm }]
    zonesSec: [0, 0, 0, 0, 0],
    simTimer: null,
    restPeakBpm: 0,
    restStartedAt: 0,
    restReadyNotified: false,
    modalTab: 'live',   // 'live' | 'import' | 'guide'
    pendingFileRecord: null,
    fileError: '',
    lastError: '',
    boundCtx: null
  };

  function isBleSupported() {
    return typeof navigator !== 'undefined' && Boolean(navigator.bluetooth && typeof navigator.bluetooth.requestDevice === 'function');
  }

  function getNotifyStatus() {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission || 'default';
  }

  function getNextSetBrief(aw, EXERCISE_MAP) {
    if (!aw || !Array.isArray(aw.exercises)) return '准备进入下一组训练';
    for (let i = 0; i < aw.exercises.length; i++) {
      const it = aw.exercises[i];
      const sets = it.sets || [];
      const sIdx = sets.findIndex(function (s) { return !s.done; });
      if (sIdx !== -1) {
        const st = sets[sIdx];
        const ex = (EXERCISE_MAP && EXERCISE_MAP[it.exerciseId]) || { name: it.exerciseId };
        const shortName = String(ex.name || it.exerciseId).split('（')[0];
        const wtTxt = Number(st.weight) > 0 ? (st.weight + 'kg × ' + st.reps + '次') : ('徒手 × ' + st.reps + '次');
        return '下一组：' + shortName + ' 第' + (sIdx + 1) + '组（' + wtTxt + '）';
      }
    }
    return '本课表动作已全部完成，记得点击「完成并保存训练」！';
  }

  function sendWatchNotification(title, body, opts) {
    const o = opts || {};
    if (getNotifyStatus() !== 'granted') return Promise.resolve(false);
    const payload = {
      body: String(body || ''),
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: o.tag || 'fitcraft-watch-alert',
      renotify: true,
      vibrate: [220, 100, 220],
      silent: false
    };
    if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.ready) {
      return navigator.serviceWorker.ready.then(function (reg) {
        if (reg && typeof reg.showNotification === 'function') {
          return reg.showNotification(title, payload).then(function () { return true; });
        }
        new Notification(title, payload);
        return true;
      }).catch(function () {
        try { new Notification(title, payload); return true; } catch (e) { return false; }
      });
    }
    try {
      new Notification(title, payload);
      return Promise.resolve(true);
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  function requestNotificationPermission(ctx) {
    if (typeof Notification === 'undefined') {
      if (ctx && ctx.showToast) ctx.showToast('当前浏览器不支持系统通知推送');
      return Promise.resolve('unsupported');
    }
    if (Notification.permission === 'granted') {
      return Promise.resolve('granted');
    }
    return Notification.requestPermission().then(function (perm) {
      if (perm === 'granted') {
        if (ctx && ctx.showToast) ctx.showToast('通知权限已开启！请确保手机「欢太健康/OPPO健康」已允许同步 Chrome 通知到 OPPO Watch X2');
      } else {
        if (ctx && ctx.showToast) ctx.showToast('通知权限未授予，请在浏览器网站设置中允许通知');
      }
      refreshModalIfOpen(ctx);
      return perm;
    }).catch(function () { return 'denied'; });
  }

  function resetSessionBuffers() {
    rt.samples = [];
    rt.zonesSec = [0, 0, 0, 0, 0];
    rt.rrWindow = [];
    rt.currentHrvMs = 0;
    rt.restPeakBpm = 0;
    rt.restStartedAt = 0;
    rt.restReadyNotified = false;
  }

  function onRestTimerStarted() {
    rt.restStartedAt = Date.now();
    rt.restPeakBpm = rt.currentBpm || 0;
    rt.restReadyNotified = false;
  }

  function onRestTimerFinished(ctx) {
    if (!ctx || !ctx.appState) return;
    ensureWatchState(ctx.appState);
    if (!ctx.appState.watchPrefs.notifyOnRestDone) return;
    const brief = getNextSetBrief(ctx.appState.activeWorkout, ctx.EXERCISE_MAP);
    const hrNote = rt.connected && rt.currentBpm > 0 ? (' · 当前心率 ' + rt.currentBpm + ' bpm') : '';
    sendWatchNotification('⏱ 组间休息结束 · 开下一组', brief + hrNote, { tag: 'fitcraft-rest-done' });
  }

  function handleIncomingBeat(bpm, rrMs, ctx) {
    const now = Date.now();
    const prevTs = rt.lastBeatAt || now;
    const dtSec = clamp((now - prevTs) / 1000, 0, 5);
    rt.currentBpm = Math.round(bpm);
    rt.lastBeatAt = now;

    if (Array.isArray(rrMs) && rrMs.length) {
      rrMs.forEach(function (v) { rt.rrWindow.push(v); });
      if (rt.rrWindow.length > 24) rt.rrWindow = rt.rrWindow.slice(-24);
      const rmssd = computeRmssdMs(rt.rrWindow);
      if (rmssd > 0) rt.currentHrvMs = rmssd;
    }

    const appState = ctx && ctx.appState;
    const maxHr = getMaxHr(appState && appState.profile && appState.profile.age);
    const restHr = getRestingHr(appState);
    const z = getHrZone(rt.currentBpm, maxHr, restHr);

    if (appState && appState.activeWorkout) {
      rt.samples.push({ ts: now, bpm: rt.currentBpm });
      if (rt.samples.length > 7200) rt.samples.shift();
      if (dtSec > 0 && z.zone >= 1 && z.zone <= 5) {
        rt.zonesSec[z.zone - 1] += dtSec;
      }

      // Smart Heart-Rate Recovery Ready Alert during active rest timer
      const uiState = ctx && ctx.uiState;
      const wp = (appState && appState.watchPrefs) || {};
      if (uiState && uiState.timer && uiState.timer.running) {
        if (rt.currentBpm > rt.restPeakBpm) rt.restPeakBpm = rt.currentBpm;
        const readyTarget = getReadyHrTarget(maxHr, restHr, wp.hrReadyPct || 65);
        const restElapsed = (now - (rt.restStartedAt || now)) / 1000;
        if (!rt.restReadyNotified && restElapsed >= 15 && rt.restPeakBpm >= readyTarget + 6 && rt.currentBpm <= readyTarget) {
          rt.restReadyNotified = true;
          const brief = getNextSetBrief(appState.activeWorkout, ctx.EXERCISE_MAP);
          if (ctx.showToast) ctx.showToast('💚 心率已回落至 ' + rt.currentBpm + ' bpm（就绪区），可开下一组！');
          if (wp.notifyOnHrReady) {
            sendWatchNotification('💚 心率就绪 (' + rt.currentBpm + ' bpm)', brief, { tag: 'fitcraft-hr-ready' });
          }
        }
      }
    }

    syncLiveDOM(ctx);
  }

  function disconnectWatch(ctx, silent) {
    if (rt.simTimer) {
      clearInterval(rt.simTimer);
      rt.simTimer = null;
    }
    if (rt.hrChar) {
      try { rt.hrChar.stopNotifications().catch(function () {}); } catch (e) {}
      rt.hrChar = null;
    }
    if (rt.device && rt.device.gatt && rt.device.gatt.connected) {
      try { rt.device.gatt.disconnect(); } catch (e) {}
    }
    rt.connected = false;
    rt.connecting = false;
    rt.simulated = false;
    rt.device = null;
    rt.server = null;
    rt.batteryPct = null;
    rt.currentBpm = 0;
    rt.lastBeatAt = 0;
    syncLiveDOM(ctx);
    refreshModalIfOpen(ctx);
    if (!silent && ctx && ctx.showToast) ctx.showToast('已断开手表心率连接');
  }

  function connectBleWatch(ctx) {
    rt.boundCtx = ctx;
    rt.lastError = '';
    if (!isBleSupported()) {
      rt.lastError = '当前浏览器未开启 Web Bluetooth API。请使用安卓 Chrome / Edge，或点击下方「模拟实时心率」体验联动效果。';
      refreshModalIfOpen(ctx);
      if (ctx && ctx.showToast) ctx.showToast('当前浏览器不支持 Web Bluetooth，建议使用安卓 Chrome/Edge');
      return Promise.resolve(false);
    }
    if (rt.connected) disconnectWatch(ctx, true);
    rt.connecting = true;
    refreshModalIfOpen(ctx);

    return navigator.bluetooth.requestDevice({
      filters: [{ services: [HR_SERVICE_UUID] }],
      optionalServices: [BATTERY_SERVICE_UUID]
    }).then(function (device) {
      rt.device = device;
      rt.deviceName = device.name || 'OPPO Watch / 蓝牙心率设备';
      device.addEventListener('gattserverdisconnected', function () {
        if (!rt.connected) return;
        rt.connected = false;
        rt.currentBpm = 0;
        syncLiveDOM(rt.boundCtx || ctx);
        refreshModalIfOpen(rt.boundCtx || ctx);
        if (ctx && ctx.showToast) ctx.showToast('手表蓝牙心率连接已断开');
      });
      return device.gatt.connect();
    }).then(function (server) {
      rt.server = server;
      // Optional battery level
      server.getPrimaryService(BATTERY_SERVICE_UUID).then(function (bSvc) {
        return bSvc.getCharacteristic(BATTERY_LEVEL_UUID);
      }).then(function (bChar) {
        return bChar.readValue();
      }).then(function (dv) {
        if (dv && dv.byteLength >= 1) {
          rt.batteryPct = dv.getUint8(0);
          syncLiveDOM(rt.boundCtx || ctx);
          refreshModalIfOpen(rt.boundCtx || ctx);
        }
      }).catch(function () {});
      return server.getPrimaryService(HR_SERVICE_UUID);
    }).then(function (hrSvc) {
      return hrSvc.getCharacteristic(HR_MEASUREMENT_UUID);
    }).then(function (hrChar) {
      rt.hrChar = hrChar;
      hrChar.addEventListener('characteristicvaluechanged', function (ev) {
        const parsed = parseHeartRateMeasurement(ev.target && ev.target.value);
        if (parsed) handleIncomingBeat(parsed.bpm, parsed.rrMs, rt.boundCtx || ctx);
      });
      return hrChar.startNotifications();
    }).then(function () {
      rt.connected = true;
      rt.connecting = false;
      rt.simulated = false;
      if (ctx && ctx.appState) {
        ensureWatchState(ctx.appState);
        ctx.appState.watchPrefs.lastDeviceName = rt.deviceName;
        if (ctx.persistState) ctx.persistState();
      }
      syncLiveDOM(ctx);
      refreshModalIfOpen(ctx);
      if (ctx && ctx.showToast) ctx.showToast('⌚ 已直连「' + rt.deviceName + '」实时心率！');
      return true;
    }).catch(function (err) {
      rt.connecting = false;
      rt.connected = false;
      const msg = (err && err.name === 'NotFoundError')
        ? '未选择设备（请先在 OPPO Watch X2 开启「心率广播」，再重试扫描）'
        : ('连接失败：' + ((err && err.message) || '请检查手机蓝牙与定位权限'));
      rt.lastError = msg;
      refreshModalIfOpen(ctx);
      if (ctx && ctx.showToast) ctx.showToast(msg);
      return false;
    });
  }

  function startSimulatedStream(ctx) {
    rt.boundCtx = ctx;
    if (rt.connected) disconnectWatch(ctx, true);
    rt.connected = true;
    rt.connecting = false;
    rt.simulated = true;
    rt.deviceName = 'OPPO Watch X2 (模拟流)';
    rt.batteryPct = 86;
    rt.lastError = '';
    let phase = 0;
    const emit = function () {
      phase++;
      const uiState = (rt.boundCtx || ctx) && (rt.boundCtx || ctx).uiState;
      const inRest = uiState && uiState.timer && uiState.timer.running;
      // Simulate working set HR climbing to ~146, dropping during rest to ~118
      const base = inRest ? Math.max(112, 148 - (phase % 25) * 2) : (126 + Math.round(Math.sin(phase * 0.45) * 18 + (phase % 5)));
      const rr = Math.round(60000 / Math.max(60, base)) + ((phase % 2 === 0) ? 14 : -14);
      handleIncomingBeat(base, [rr], rt.boundCtx || ctx);
    };
    emit();
    rt.simTimer = setInterval(emit, 1200);
    syncLiveDOM(ctx);
    refreshModalIfOpen(ctx);
    if (ctx && ctx.showToast) ctx.showToast('已开启 OPPO Watch X2 模拟心率流（可前往「训练打卡」体验实时联动）');
  }

  // ==================================================================
  // 6. Session Summary & Mini SVG Sparkline
  // ==================================================================
  function summarizeSessionForWorkout(profile, durationMin, appState) {
    if (!rt.samples.length) return null;
    let sum = 0, max = 0, min = 999;
    rt.samples.forEach(function (s) {
      sum += s.bpm;
      if (s.bpm > max) max = s.bpm;
      if (s.bpm < min) min = s.bpm;
    });
    const avgHr = Math.round(sum / rt.samples.length);
    const keytelKcal = computeKeytelKcal(
      profile && profile.gender,
      profile && profile.weight,
      profile && profile.age,
      avgHr,
      durationMin
    );
    const step = Math.max(1, Math.floor(rt.samples.length / 32));
    const spark = [];
    for (let i = 0; i < rt.samples.length; i += step) spark.push(rt.samples[i].bpm);
    const wp = (appState && appState.watchPrefs) || {};
    return {
      deviceName: rt.deviceName || wp.lastDeviceName || 'OPPO Watch X2',
      avgHr: avgHr,
      maxHr: max,
      minHr: min === 999 ? avgHr : min,
      sampleCount: rt.samples.length,
      avgHrvMs: rt.currentHrvMs || 0,
      zonesSec: rt.zonesSec.map(function (sec) { return Math.round(sec); }),
      keytelKcal: keytelKcal,
      useHrKcal: Boolean(wp.useHrKcal && rt.samples.length >= 10 && keytelKcal > 0),
      sparkline: spark
    };
  }

  function renderHrSparklineSvg(bpmList, color) {
    const pts = (bpmList || []).slice(-36);
    if (pts.length < 2) return '<span class="fs-12 text-muted">等待更多心率采样…</span>';
    const W = 160, H = 34, pad = 3;
    const lo = Math.min.apply(null, pts) - 4;
    const hi = Math.max.apply(null, pts) + 4;
    const span = Math.max(12, hi - lo);
    const poly = pts.map(function (v, idx) {
      const x = pad + (idx / (pts.length - 1)) * (W - pad * 2);
      const y = H - pad - ((v - lo) / span) * (H - pad * 2);
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    return '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-label="实时心率趋势" style="display:block;max-width:100%;">' +
      '<polyline fill="none" stroke="' + (color || 'var(--primary)') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="' + poly + '"/>' +
    '</svg>';
  }

  // ==================================================================
  // 7. Live Header Pill & Active Workout Strip Renderer
  // ==================================================================
  function renderLiveWorkoutStrip(ctx) {
    const appState = ctx && ctx.appState;
    if (!appState) return '';
    ensureWatchState(appState);
    const maxHr = getMaxHr(appState.profile && appState.profile.age);
    const restHr = getRestingHr(appState);
    const readyTarget = getReadyHrTarget(maxHr, restHr, appState.watchPrefs.hrReadyPct);
    const z = rt.currentBpm > 0 ? getHrZone(rt.currentBpm, maxHr, restHr) : null;
    const avgHr = rt.samples.length ? Math.round(rt.samples.reduce(function (a, b) { return a + b.bpm; }, 0) / rt.samples.length) : 0;
    const maxSample = rt.samples.length ? Math.max.apply(null, rt.samples.map(function (s) { return s.bpm; })) : 0;
    const isReady = rt.currentBpm > 0 && rt.currentBpm <= readyTarget;

    if (!rt.connected) {
      return (
        '<div id="watch-live-strip" class="watch-live-strip mb-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<div class="fs-12">' +
              '<strong>⌚ OPPO Watch X2 实时联动</strong>' +
              '<span class="text-muted"> · 连接蓝牙心率广播获取秒级心率、组间心率就绪提示与精准消耗</span>' +
            '</div>' +
            '<div class="flex flex-wrap gap-1">' +
              '<button type="button" class="btn btn-xs btn-primary" id="btn-watch-quick-connect">📡 连接手表心率</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-watch-bridge">设置 / 教程</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div id="watch-live-strip" class="watch-live-strip connected mb-3" style="border-color:' + (z ? z.color : 'var(--primary)') + ';">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="flex items-center gap-3" style="min-width:0;">' +
            '<div class="watch-bpm-badge" style="color:' + (z ? z.color : 'var(--primary)') + ';">' +
              '<span class="watch-heart-pulse">❤️</span>' +
              '<span class="fs-24 fw-700 tabular">' + (rt.currentBpm || '--') + '</span>' +
              '<span class="fs-11 text-muted">bpm</span>' +
            '</div>' +
            '<div class="fs-12" style="min-width:0;">' +
              '<div class="flex flex-wrap items-center gap-1">' +
                '<span class="badge" style="background:' + (z ? z.color : 'var(--primary)') + ';color:#fff;border:none;">' + (z ? esc(z.name) : '采样中') + '</span>' +
                '<span class="badge ' + (isReady ? 'badge-success' : 'badge-warning') + '">' + (isReady ? ('💚 就绪 ≤' + readyTarget) : ('恢复目标 ≤' + readyTarget)) + '</span>' +
                (rt.batteryPct !== null ? '<span class="badge">🔋 ' + rt.batteryPct + '%</span>' : '') +
              '</div>' +
              '<div class="text-muted tabular mt-1">' +
                esc(rt.deviceName) +
                (avgHr > 0 ? (' · 均 ' + avgHr + ' / 峰 ' + maxSample + ' bpm') : '') +
                (rt.currentHrvMs > 0 ? (' · HRV ' + rt.currentHrvMs + ' ms') : '') +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="flex items-center gap-2">' +
            '<div class="watch-spark-wrap">' + renderHrSparklineSvg(rt.samples.map(function (s) { return s.bpm; }), z && z.color) + '</div>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-watch-bridge">⌚ 面板</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function syncLiveDOM(ctx) {
    const dot = typeof document !== 'undefined' ? document.getElementById('header-watch-dot') : null;
    const txt = typeof document !== 'undefined' ? document.getElementById('header-watch-text') : null;
    if (dot) {
      dot.classList.toggle('connected', rt.connected);
      dot.classList.toggle('connecting', rt.connecting);
    }
    if (txt) {
      txt.textContent = rt.connected
        ? (rt.currentBpm > 0 ? ('❤️ ' + rt.currentBpm) : '已连手表')
        : (rt.connecting ? '连接中…' : '手表');
    }
    const strip = typeof document !== 'undefined' ? document.getElementById('watch-live-strip') : null;
    if (strip && ctx) {
      strip.outerHTML = renderLiveWorkoutStrip(ctx);
    }
    const modalLive = typeof document !== 'undefined' ? document.getElementById('watch-modal-live-readout') : null;
    if (modalLive && ctx && ctx.appState) {
      const maxHr = getMaxHr(ctx.appState.profile && ctx.appState.profile.age);
      const restHr = getRestingHr(ctx.appState);
      const z = rt.currentBpm > 0 ? getHrZone(rt.currentBpm, maxHr, restHr) : null;
      modalLive.innerHTML =
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<div class="fs-12 text-muted">' + (rt.connected ? ('已连接：' + esc(rt.deviceName) + (rt.batteryPct !== null ? (' · 电量 ' + rt.batteryPct + '%') : '')) : '当前未连接蓝牙心率设备') + '</div>' +
            '<div class="flex items-baseline gap-2 mt-1">' +
              '<span class="fs-24 fw-700 tabular" style="color:' + (z ? z.color : 'var(--foreground)') + ';">' + (rt.currentBpm > 0 ? (rt.currentBpm + ' bpm') : '-- bpm') + '</span>' +
              (z ? '<span class="badge" style="background:' + z.color + ';color:#fff;border:none;">' + esc(z.name) + ' (' + z.hrrPct + '% HRR)</span>' : '') +
              (rt.currentHrvMs > 0 ? '<span class="badge badge-primary">HRV ' + rt.currentHrvMs + ' ms</span>' : '') +
            '</div>' +
          '</div>' +
          '<div>' + renderHrSparklineSvg(rt.samples.map(function (s) { return s.bpm; }), z && z.color) + '</div>' +
        '</div>';
    }
  }

  // ==================================================================
  // 8. Watch Bridge Modal Body (3 Sub-Tabs)
  // ==================================================================
  function renderWatchModalBody(ctx) {
    const appState = ctx.appState;
    ensureWatchState(appState);
    const wp = appState.watchPrefs;
    const today = ctx.getLocalDateStr ? ctx.getLocalDateStr() : formatDateYMD(new Date());
    const todayHab = (appState.habits && appState.habits[today]) || {};
    const maxHr = getMaxHr(appState.profile && appState.profile.age);
    const restHr = getRestingHr(appState);
    const readyTarget = getReadyHrTarget(maxHr, restHr, wp.hrReadyPct);
    const z = rt.currentBpm > 0 ? getHrZone(rt.currentBpm, maxHr, restHr) : null;
    const bleOk = isBleSupported();
    const notifyPerm = getNotifyStatus();
    const tab = rt.modalTab || 'live';

    const tabsHtml =
      '<div class="pill-row mb-3">' +
        '<button type="button" class="pill' + (tab === 'live' ? ' active' : '') + '" data-watch-tab="live">💓 实时心率 & 手表提醒</button>' +
        '<button type="button" class="pill' + (tab === 'import' ? ' active' : '') + '" data-watch-tab="import">⌚ 60秒体检 & FIT/TCX</button>' +
        '<button type="button" class="pill' + (tab === 'guide' ? ' active' : '') + '" data-watch-tab="guide">📖 OPPO Watch X2 教程</button>' +
      '</div>';

    if (tab === 'live') {
      const zonesPreview = [
        { l: 'Z1 热身', lo: restHr, hi: getReadyHrTarget(maxHr, restHr, 60), c: '#64748b' },
        { l: 'Z2 燃脂', lo: getReadyHrTarget(maxHr, restHr, 60), hi: getReadyHrTarget(maxHr, restHr, 70), c: '#10b981' },
        { l: 'Z3 有氧', lo: getReadyHrTarget(maxHr, restHr, 70), hi: getReadyHrTarget(maxHr, restHr, 80), c: '#3b82f6' },
        { l: 'Z4 阈值', lo: getReadyHrTarget(maxHr, restHr, 80), hi: getReadyHrTarget(maxHr, restHr, 90), c: '#f59e0b' },
        { l: 'Z5 极限', lo: getReadyHrTarget(maxHr, restHr, 90), hi: maxHr, c: '#ef4444' }
      ];
      return (
        '<div class="space-y-3" id="watch-bridge-modal-root">' +
          tabsHtml +
          '<div class="card" style="background:var(--secondary);padding:12px;" id="watch-modal-live-readout">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<div>' +
                '<div class="fs-12 text-muted">' + (rt.connected ? ('已连接：' + esc(rt.deviceName) + (rt.batteryPct !== null ? (' · 电量 ' + rt.batteryPct + '%') : '')) : '当前未连接蓝牙心率设备（支持 OPPO Watch X2 心率广播及任意 BLE 心率带）') + '</div>' +
                '<div class="flex items-baseline gap-2 mt-1">' +
                  '<span class="fs-24 fw-700 tabular" style="color:' + (z ? z.color : 'var(--foreground)') + ';">' + (rt.currentBpm > 0 ? (rt.currentBpm + ' bpm') : '-- bpm') + '</span>' +
                  (z ? '<span class="badge" style="background:' + z.color + ';color:#fff;border:none;">' + esc(z.name) + ' (' + z.hrrPct + '% HRR)</span>' : '') +
                  (rt.currentHrvMs > 0 ? '<span class="badge badge-primary">HRV ' + rt.currentHrvMs + ' ms</span>' : '') +
                '</div>' +
              '</div>' +
              '<div>' + renderHrSparklineSvg(rt.samples.map(function (s) { return s.bpm; }), z && z.color) + '</div>' +
            '</div>' +
          '</div>' +

          (rt.lastError ? '<div class="fs-12" style="color:var(--error);padding:8px 10px;border-radius:8px;background:rgba(239,68,68,0.1);">⚠️ ' + esc(rt.lastError) + '</div>' : '') +

          '<div class="flex flex-wrap gap-2">' +
            (!rt.connected
              ? '<button type="button" class="btn btn-sm btn-primary" id="btn-watch-ble-connect"' + (rt.connecting ? ' disabled' : '') + '>' + (rt.connecting ? '⏳ 正在扫描蓝牙设备…' : '📡 搜索连接 OPPO Watch X2 (BLE)') + '</button>'
              : '<button type="button" class="btn btn-sm btn-danger" id="btn-watch-ble-disconnect">断开实时心率</button>') +
            (!rt.simulated
              ? '<button type="button" class="btn btn-sm btn-secondary" id="btn-watch-sim-start">🧪 模拟心率流体验</button>'
              : '<button type="button" class="btn btn-sm btn-secondary" id="btn-watch-ble-disconnect">停止模拟流</button>') +
          '</div>' +

          '<div class="fs-12 text-muted">' +
            (bleOk ? '✅ 当前浏览器支持 Web Bluetooth（BLE 0x180D），可直接连接手表蓝牙心率广播。' : 'ℹ️ 当前浏览器未开放 Web Bluetooth（安卓推荐 Chrome / Edge，也可先点「模拟心率流」体验或使用下方通知/文件联动）。') +
          '</div>' +

          '<div class="card" style="padding:12px;">' +
            '<div class="fw-600 fs-13 mb-2">🔔 组间休息 & 心率就绪推送到 OPPO Watch X2 震动</div>' +
            '<div class="space-y-2 fs-13">' +
              '<label class="flex items-center justify-between gap-2" style="cursor:pointer;">' +
                '<span>组间倒计时结束推送「下一组重量×次数」到手表</span>' +
                '<input type="checkbox" id="watch-chk-notify-rest"' + (wp.notifyOnRestDone ? ' checked' : '') + '/>' +
              '</label>' +
              '<label class="flex items-center justify-between gap-2" style="cursor:pointer;">' +
                '<span>组间心率回落至就绪区时提前震动提醒开组</span>' +
                '<input type="checkbox" id="watch-chk-notify-hr"' + (wp.notifyOnHrReady ? ' checked' : '') + '/>' +
              '</label>' +
              '<label class="flex items-center justify-between gap-2" style="cursor:pointer;">' +
                '<span>训练保存时优先用实测心率（Keytel 公式）算热量</span>' +
                '<input type="checkbox" id="watch-chk-hr-kcal"' + (wp.useHrKcal ? ' checked' : '') + '/>' +
              '</label>' +
              '<div class="pt-1">' +
                '<div class="flex justify-between fs-12 mb-1"><span>心率就绪阈值（Karvonen 储备心率）</span><strong class="tabular text-primary">' + wp.hrReadyPct + '% HRR（≤ ' + readyTarget + ' bpm）</strong></div>' +
                '<input type="range" id="watch-range-ready-pct" min="50" max="80" step="5" value="' + wp.hrReadyPct + '" style="width:100%;accent-color:var(--primary);"/>' +
              '</div>' +
              '<div class="flex flex-wrap items-center gap-2 pt-1">' +
                (notifyPerm !== 'granted'
                  ? '<button type="button" class="btn btn-xs btn-primary" id="btn-watch-req-notify">🔓 开启浏览器通知权限</button>'
                  : '<span class="badge badge-success">✅ 浏览器通知已授权</span>') +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-watch-test-notify">⌚ 发送测试震动到手表</button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="card" style="background:var(--secondary);padding:10px 12px;">' +
            '<div class="fs-12 fw-600 mb-2">你的 Karvonen 5 区间（静息 ' + restHr + ' · 预测最大 ' + maxHr + ' bpm）</div>' +
            '<div class="watch-zone-grid">' +
              zonesPreview.map(function (zp) {
                return '<div class="watch-zone-chip" style="border-left:3px solid ' + zp.c + ';"><strong>' + zp.l + '</strong><span class="tabular text-muted">' + zp.lo + '–' + zp.hi + '</span></div>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }

    if (tab === 'import') {
      const pr = rt.pendingFileRecord;
      return (
        '<div class="space-y-3" id="watch-bridge-modal-root">' +
          tabsHtml +
          '<div class="card" style="padding:12px;">' +
            '<div class="fw-600 fs-13 mb-1">🩺 OPPO Watch X2「60秒体检 / 晨起数据」快录（' + esc(today) + '）</div>' +
            '<div class="fs-12 text-muted mb-2">录入后直接联动 FitCraft「就绪度评分」与「训练自动配重减载」（血氧 &lt;95% 或 HRV &lt;35ms 将自动提示控强度）。</div>' +
            '<div class="grid grid-3 kpi-grid-2" style="gap:8px;">' +
              '<div class="form-group"><label class="form-label" for="watch-ci-rhr">静息心率 (bpm)</label><input id="watch-ci-rhr" type="number" min="35" max="120" class="input input-sm" placeholder="如 56" value="' + esc(todayHab.restingHr || '') + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="watch-ci-hrv">HRV 变异性 (ms)</label><input id="watch-ci-hrv" type="number" min="10" max="200" class="input input-sm" placeholder="如 62" value="' + esc(todayHab.hrvMs || '') + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="watch-ci-spo2">血氧 SpO2 (%)</label><input id="watch-ci-spo2" type="number" min="80" max="100" class="input input-sm" placeholder="如 98" value="' + esc(todayHab.spo2 || '') + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="watch-ci-temp">腕温偏差 (°C)</label><input id="watch-ci-temp" type="number" step="0.1" min="-3" max="3" class="input input-sm" placeholder="如 0.1" value="' + esc(todayHab.wristTempDelta !== undefined ? todayHab.wristTempDelta : '') + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="watch-ci-steps">今日步数</label><input id="watch-ci-steps" type="number" min="0" max="100000" class="input input-sm" placeholder="如 8500" value="' + esc(todayHab.steps || '') + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="watch-ci-sleep">昨晚睡眠 (小时)</label><input id="watch-ci-sleep" type="number" step="0.1" min="1" max="16" class="input input-sm" placeholder="如 7.5" value=""/></div>' +
            '</div>' +
            '<div class="mt-2"><button type="button" class="btn btn-sm btn-primary" id="btn-watch-save-checkin">✅ 保存 60 秒体检并联动就绪度/配重</button></div>' +
          '</div>' +

          '<div class="card" style="padding:12px;">' +
            '<div class="fw-600 fs-13 mb-1">📂 导入 OPPO 健康导出的 .FIT / .TCX 运动记录</div>' +
            '<div class="fs-12 text-muted mb-2">纯本地解析（不上传云端），自动读取运动类型、时长、平均/峰值心率、距离与热量消耗，一键同步进今日训练与热量账本。</div>' +
            '<input type="file" id="input-watch-workout-file" accept=".fit,.tcx,.xml" class="input input-sm"/>' +
            (rt.fileError ? '<div class="fs-12 mt-2" style="color:var(--error);">⚠️ ' + esc(rt.fileError) + '</div>' : '') +
            (pr
              ? '<div class="card mt-2" style="background:var(--secondary);padding:10px 12px;">' +
                  '<div class="flex flex-wrap items-center justify-between gap-2">' +
                    '<div>' +
                      '<div class="fw-600 fs-13">' + esc(pr.sport) + ' <span class="badge badge-primary">' + esc(pr.format) + '</span> <span class="fs-12 text-muted">' + esc(pr.date) + '</span></div>' +
                      '<div class="fs-12 text-muted tabular mt-1">时长 ' + pr.durationMin + ' 分钟' + (pr.distanceKm > 0 ? (' · 距离 ' + pr.distanceKm + ' km') : '') + (pr.avgHr > 0 ? (' · 均心率 ' + pr.avgHr + ' / 峰 ' + pr.maxHr + ' bpm') : '') + ' · 消耗 ' + pr.calories + ' kcal</div>' +
                    '</div>' +
                    '<button type="button" class="btn btn-sm btn-primary" id="btn-watch-commit-file">一键导入训练记录</button>' +
                  '</div>' +
                '</div>'
              : '') +
          '</div>' +
        '</div>'
      );
    }

    // Tab 3: OPPO Watch X2 Step-by-Step Setup Guide
    return (
      '<div class="space-y-3 fs-13" style="line-height:1.65;" id="watch-bridge-modal-root">' +
        tabsHtml +
        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="fw-700 mb-1">① 训练中 BLE 实时心率直连（OPPO Watch X2）</div>' +
          '<ol style="margin:0;padding-left:18px;" class="text-muted">' +
            '<li><strong>开启手表心率广播：</strong>在 OPPO Watch X2 上打开系统「心率广播 / 心率推送」；若当前国行 ColorOS Watch 版本暂未自带，可在手表端（全智能安卓底座）安装任意标准 BLE 心率广播小工具（如 <em>Heart for Bluetooth</em> / BLE HR Broadcaster）并开启广播。</li>' +
            '<li><strong>手机端直连：</strong>在安卓手机使用 <strong>Chrome 或 Edge</strong> 打开 FitCraft（HTTPS 网址）→ 点「搜索连接 OPPO Watch X2 (BLE)」→ 选中手表名称即可 1 秒实时显示心率曲线与 5 区间。</li>' +
            '<li><strong>兼容设备：</strong>同时兼容任意标准 BLE 0x180D 心率带/臂带（迈金、高驰、佳明、Polar、迪卡侬等）。</li>' +
          '</ol>' +
        '</div>' +
        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="fw-700 mb-1">② 组间倒计时 & 心率就绪震动推到手表表盘（零门槛必开！）</div>' +
          '<ol style="margin:0;padding-left:18px;" class="text-muted">' +
            '<li>在「实时心率 & 手表提醒」页点击 <strong>开启浏览器通知权限</strong>。</li>' +
            '<li>打开手机 <strong>欢太健康 / OPPO 健康 App</strong> → 设备 → OPPO Watch X2 → <strong>消息通知</strong> → 勾选开启 <strong>Chrome / Edge</strong>（以及系统浏览器）。</li>' +
            '<li>点「发送测试震动到手表」确认表盘立刻弹出提醒——以后每组打完歇息结束或心率回落就绪，手表会自动震动并显示下一组目标重量×次数！</li>' +
          '</ol>' +
        '</div>' +
        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="fw-700 mb-1">③ OPPO 健康导出 .FIT / .TCX 与 60 秒体检联动</div>' +
          '<ol style="margin:0;padding-left:18px;" class="text-muted">' +
            '<li><strong>单条运动导入：</strong>打开手机 OPPO 健康 / 欢太健康 → 运动 → 点进某次跑步/球类/力量记录 → 右上角菜单选择 <strong>导出 FIT 文件（或 TCX）</strong> → 切回本弹窗「60秒体检 & FIT/TCX」上传即可。</li>' +
            '<li><strong>每日 60 秒体检：</strong>早上在 OPPO Watch X2 测完 60 秒体检，把静息心率、HRV、血氧顺手填入，FitCraft 会自动计入就绪度并在疲劳偏高时保护性减载推荐配重。</li>' +
          '</ol>' +
        '</div>' +
      '</div>'
    );
  }

  function refreshModalIfOpen(ctx) {
    if (typeof document === 'undefined' || !ctx) return;
    const root = document.getElementById('watch-bridge-modal-root');
    const mb = document.getElementById('modal-body');
    if (root && mb) {
      mb.innerHTML = renderWatchModalBody(ctx);
    }
  }

  function openWatchModal(ctx, initialTab) {
    rt.boundCtx = ctx;
    if (initialTab) rt.modalTab = initialTab;
    const drw = typeof document !== 'undefined' ? document.getElementById('mobile-more-drawer') : null;
    if (drw) drw.classList.add('hidden');
    ensureWatchState(ctx.appState);
    if (ctx.openModal) {
      ctx.openModal(
        '⌚ OPPO Watch X2 实时联动中心',
        'BLE 实时心率 · 表盘震动提醒 · 60秒体检就绪度联动 · .FIT/.TCX 解析导入',
        renderWatchModalBody(ctx)
      );
    }
  }

  // ==================================================================
  // 9. Event Delegation (Click & Change)
  // ==================================================================
  function handleClick(target, ctx) {
    if (!target || !ctx) return false;
    const id = target.id || '';
    if (id === 'btn-watch-bridge' || id === 'btn-open-watch-bridge') {
      openWatchModal(ctx, 'live');
      return true;
    }
    if (id === 'btn-watch-quick-connect') {
      if (isBleSupported()) connectBleWatch(ctx);
      else openWatchModal(ctx, 'live');
      return true;
    }
    if (target.hasAttribute('data-watch-tab')) {
      rt.modalTab = target.getAttribute('data-watch-tab') || 'live';
      refreshModalIfOpen(ctx);
      return true;
    }
    if (id === 'btn-watch-ble-connect') {
      connectBleWatch(ctx);
      return true;
    }
    if (id === 'btn-watch-ble-disconnect') {
      disconnectWatch(ctx, false);
      return true;
    }
    if (id === 'btn-watch-sim-start') {
      startSimulatedStream(ctx);
      return true;
    }
    if (id === 'btn-watch-req-notify') {
      requestNotificationPermission(ctx);
      return true;
    }
    if (id === 'btn-watch-test-notify') {
      const sendTest = function () {
        const brief = getNextSetBrief(ctx.appState && ctx.appState.activeWorkout, ctx.EXERCISE_MAP);
        sendWatchNotification('⌚ FitCraft ↔ OPPO Watch X2 测试', '连接成功！' + brief, { tag: 'fitcraft-test-' + Date.now() }).then(function (ok) {
          if (ctx.showToast) ctx.showToast(ok ? '已发送测试通知！请看 OPPO Watch X2 表盘是否震动' : '通知发送被拦截，请检查浏览器通知权限');
        });
      };
      if (getNotifyStatus() !== 'granted') {
        requestNotificationPermission(ctx).then(function (p) { if (p === 'granted') sendTest(); });
      } else {
        sendTest();
      }
      return true;
    }
    if (id === 'btn-watch-save-checkin') {
      const appState = ctx.appState;
      const today = ctx.getLocalDateStr ? ctx.getLocalDateStr() : formatDateYMD(new Date());
      const gv = function (elId) { const el = document.getElementById(elId); return el ? el.value : ''; };
      const rhr = Number(gv('watch-ci-rhr'));
      const hrv = Number(gv('watch-ci-hrv'));
      const spo2 = Number(gv('watch-ci-spo2'));
      const tempRaw = gv('watch-ci-temp');
      const steps = Number(gv('watch-ci-steps'));
      const sleepHrs = Number(gv('watch-ci-sleep'));

      if (!rhr && !hrv && !spo2 && !steps && !sleepHrs && tempRaw === '') {
        if (ctx.showToast) ctx.showToast('请至少填写一项 60 秒体检指标');
        return true;
      }
      appState.habits = appState.habits || {};
      const h = appState.habits[today] = Object.assign({ steps: 0, waterMl: 0, mobilityDone: false }, appState.habits[today] || {});
      if (rhr >= 35 && rhr <= 120) h.restingHr = Math.round(rhr);
      if (hrv >= 10 && hrv <= 200) h.hrvMs = Math.round(hrv);
      if (spo2 >= 80 && spo2 <= 100) h.spo2 = Math.round(spo2);
      if (tempRaw !== '' && isFinite(Number(tempRaw))) h.wristTempDelta = round1(clamp(Number(tempRaw), -3, 3));
      if (steps > 0) h.steps = Math.round(steps);
      h.watchUpdatedAt = Date.now();

      if (sleepHrs >= 1 && sleepHrs <= 16) {
        appState.sleepLogs = appState.sleepLogs || [];
        const existIdx = appState.sleepLogs.findIndex(function (s) { return s.date === today; });
        const slObj = {
          id: existIdx >= 0 ? appState.sleepLogs[existIdx].id : ('sl_w_' + Date.now()),
          date: today,
          bedtime: existIdx >= 0 ? appState.sleepLogs[existIdx].bedtime : '23:15',
          wakeTime: existIdx >= 0 ? appState.sleepLogs[existIdx].wakeTime : '07:00',
          durationHours: round1(sleepHrs),
          quality: sleepHrs >= 7.5 ? 4 : (sleepHrs >= 6.5 ? 3 : 2),
          energy: hrv >= 55 ? 4 : 3,
          awakenings: 0,
          napMin: 0,
          note: 'OPPO Watch X2 同步'
        };
        if (existIdx >= 0) appState.sleepLogs[existIdx] = slObj;
        else appState.sleepLogs.push(slObj);
      }

      if (appState.activeWorkout && ctx.recalc) ctx.recalc(false, -1);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('⌚ 已保存 OPPO Watch X2 体检数据，就绪度与推荐配重已同步更新！');
      refreshModalIfOpen(ctx);
      return true;
    }
    if (id === 'btn-watch-commit-file' && rt.pendingFileRecord) {
      const pr = rt.pendingFileRecord;
      const appState = ctx.appState;
      const profile = appState.profile || {};
      const kcal = pr.calories > 0
        ? pr.calories
        : (pr.avgHr > 0 ? computeKeytelKcal(profile.gender, profile.weight, profile.age, pr.avgHr, pr.durationMin) : Math.round(pr.durationMin * 7));
      const newW = {
        id: 'w_watch_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        type: 'cardio',
        date: pr.date,
        title: '⌚ ' + pr.sport + '（OPPO Watch X2 ' + pr.format + '）',
        durationMin: pr.durationMin,
        caloriesBurned: kcal,
        exercises: [],
        cardio: [{
          id: 'cw_' + Date.now(),
          sportId: pr.cardioKey,
          name: pr.sport,
          minutes: pr.durationMin,
          intensity: pr.avgHr >= 150 ? 'high' : (pr.avgHr >= 125 ? 'moderate' : 'low'),
          kcal: kcal,
          distanceKm: pr.distanceKm || 0
        }],
        hrSummary: pr.avgHr > 0 ? {
          deviceName: 'OPPO Watch X2 (' + pr.format + ')',
          avgHr: pr.avgHr,
          maxHr: pr.maxHr || pr.avgHr,
          sampleCount: pr.sampleCount || 0
        } : null,
        note: '从 OPPO 健康 ' + pr.format + ' 文件导入' + (pr.distanceKm > 0 ? (' · ' + pr.distanceKm + 'km') : '')
      };
      appState.workouts = appState.workouts || [];
      appState.workouts.push(newW);
      rt.pendingFileRecord = null;
      rt.fileError = '';
      if (ctx.persistState) ctx.persistState();
      if (ctx.closeModal) ctx.closeModal();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('⌚ 已导入「' + pr.sport + '」（' + pr.durationMin + '分钟 · -' + kcal + ' kcal）');
      return true;
    }
    return false;
  }

  function handleChange(target, ctx) {
    if (!target || !ctx || !ctx.appState) return false;
    const id = target.id || '';
    if (id === 'watch-chk-notify-rest' || id === 'watch-chk-notify-hr' || id === 'watch-chk-hr-kcal' || id === 'watch-range-ready-pct') {
      ensureWatchState(ctx.appState);
      const wp = ctx.appState.watchPrefs;
      if (id === 'watch-chk-notify-rest') wp.notifyOnRestDone = Boolean(target.checked);
      else if (id === 'watch-chk-notify-hr') wp.notifyOnHrReady = Boolean(target.checked);
      else if (id === 'watch-chk-hr-kcal') wp.useHrKcal = Boolean(target.checked);
      else if (id === 'watch-range-ready-pct') wp.hrReadyPct = clamp(Math.round(Number(target.value) || 65), 50, 80);
      if (ctx.persistState) ctx.persistState();
      refreshModalIfOpen(ctx);
      syncLiveDOM(ctx);
      return true;
    }
    if (id === 'input-watch-workout-file' && target.files && target.files[0]) {
      const file = target.files[0];
      const name = String(file.name || '').toLowerCase();
      rt.fileError = '';
      rt.pendingFileRecord = null;
      const reader = new FileReader();
      reader.onload = function (ev) {
        const res = name.endsWith('.fit')
          ? parseFitArrayBuffer(ev.target.result)
          : parseTcxText(ev.target.result);
        if (res && res.ok) {
          rt.pendingFileRecord = res;
          rt.fileError = '';
        } else {
          rt.pendingFileRecord = null;
          rt.fileError = (res && res.error) || '文件解析失败，请确认导出为标准 .FIT 或 .TCX';
        }
        refreshModalIfOpen(ctx);
      };
      if (name.endsWith('.fit')) reader.readAsArrayBuffer(file);
      else reader.readAsText(file);
      target.value = '';
      return true;
    }
    return false;
  }

  function renderWorkoutHistoryHrBadge(w) {
    const h = w && w.hrSummary;
    if (!h || !(Number(h.avgHr) > 0)) return '';
    return '<span class="badge badge-danger" style="margin-left:4px;">❤️ 均' + Math.round(h.avgHr) + (h.maxHr ? ('/峰' + Math.round(h.maxHr)) : '') + ' bpm</span>';
  }

  function renderFinishModalHrCard(hrSummary) {
    if (!hrSummary || !(hrSummary.avgHr > 0)) return '';
    return (
      '<div class="card" style="background:var(--secondary);padding:12px;">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<div class="fs-12 text-muted">⌚ ' + esc(hrSummary.deviceName || 'OPPO Watch X2') + ' 心率复盘</div>' +
            '<div class="fw-700 fs-14 tabular mt-1">平均 ' + hrSummary.avgHr + ' bpm · 峰值 ' + hrSummary.maxHr + ' bpm' + (hrSummary.avgHrvMs > 0 ? (' · HRV ' + hrSummary.avgHrvMs + ' ms') : '') + '</div>' +
            (hrSummary.useHrKcal ? '<div class="fs-12 text-primary mt-1">✓ 已采用实测心率 Keytel 公式计算本次热量消耗</div>' : '') +
          '</div>' +
          '<div>' + renderHrSparklineSvg(hrSummary.sparkline || [], '#ef4444') + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  global.FitCraftWatch = {
    HR_SERVICE_UUID: HR_SERVICE_UUID,
    HR_MEASUREMENT_UUID: HR_MEASUREMENT_UUID,
    ensureWatchState: ensureWatchState,
    getMaxHr: getMaxHr,
    getRestingHr: getRestingHr,
    getHrZone: getHrZone,
    getReadyHrTarget: getReadyHrTarget,
    computeKeytelKcal: computeKeytelKcal,
    computeRmssdMs: computeRmssdMs,
    parseHeartRateMeasurement: parseHeartRateMeasurement,
    parseTcxText: parseTcxText,
    parseFitArrayBuffer: parseFitArrayBuffer,
    isBleSupported: isBleSupported,
    getNotifyStatus: getNotifyStatus,
    sendWatchNotification: sendWatchNotification,
    onRestTimerStarted: onRestTimerStarted,
    onRestTimerFinished: onRestTimerFinished,
    resetSessionBuffers: resetSessionBuffers,
    summarizeSessionForWorkout: summarizeSessionForWorkout,
    connectBleWatch: connectBleWatch,
    disconnectWatch: disconnectWatch,
    startSimulatedStream: startSimulatedStream,
    handleIncomingBeat: handleIncomingBeat,
    renderLiveWorkoutStrip: renderLiveWorkoutStrip,
    renderWatchModalBody: renderWatchModalBody,
    renderWorkoutHistoryHrBadge: renderWorkoutHistoryHrBadge,
    renderFinishModalHrCard: renderFinishModalHrCard,
    openWatchModal: openWatchModal,
    syncLiveDOM: syncLiveDOM,
    handleClick: handleClick,
    handleChange: handleChange,
    getRuntime: function () { return rt; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
