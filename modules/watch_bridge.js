/* FitCraft Smartwatch Live Bridge Module (OPPO Watch X2 & Standard BLE 0x180D) */
(function (global) {
  'use strict';

  const HR_SERVICE_UUID = 0x180d;
  const HR_MEASUREMENT_UUID = 0x2a37;
  const BATTERY_SERVICE_UUID = 0x180f;
  const BATTERY_LEVEL_UUID = 0x2a19;
  const DEVICE_INFO_SERVICE_UUID = 0x180a;
  const WATCH_BRIDGE_VERSION = 'v20261243';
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
    if (typeof wp.coexistMode !== 'boolean') wp.coexistMode = true;
    if (typeof wp.ttsVoiceEnabled !== 'boolean') wp.ttsVoiceEnabled = true;
    if (typeof wp.ttsPreCue !== 'boolean') wp.ttsPreCue = true;
    if (!wp.webhook || typeof wp.webhook !== 'object') wp.webhook = {};
    if (typeof wp.webhook.enabled !== 'boolean') wp.webhook.enabled = false;
    if (!wp.webhook.provider) wp.webhook.provider = 'pushplus';
    if (typeof wp.webhook.tokenOrUrl !== 'string') wp.webhook.tokenOrUrl = '';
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

  function mapSportToCardioMeta(sportLabel, avgHr) {
    const s = String(sportLabel || '').toLowerCase();
    if (/run|跑/.test(s)) return { sportId: (Number(avgHr) || 0) >= 155 ? 'fast_run' : 'jogging', category: 'run_walk' };
    if (/cycl|bik|骑/.test(s)) return { sportId: 'outdoor_cycling', category: 'outdoor_water' };
    if (/swim|泳/.test(s)) return { sportId: 'swimming', category: 'outdoor_water' };
    if (/walk|步|走/.test(s)) return { sportId: 'brisk_walk', category: 'run_walk' };
    if (/hik|山|徒步/.test(s)) return { sportId: 'hiking', category: 'run_walk' };
    if (/badminton|羽/.test(s)) return { sportId: 'badminton', category: 'ball' };
    if (/volleyball|排球/.test(s)) return { sportId: 'volleyball', category: 'ball' };
    if (/basketball|篮球/.test(s)) return { sportId: 'basketball', category: 'ball' };
    if (/tennis|网球/.test(s)) return { sportId: 'tennis', category: 'ball' };
    if (/ping|乒乓/.test(s)) return { sportId: 'table_tennis', category: 'ball' };
    if (/football|soccer|足/.test(s)) return { sportId: 'football', category: 'ball' };
    if (/rope|跳绳/.test(s)) return { sportId: 'jump_rope', category: 'home_hiit' };
    if (/row|划船/.test(s)) return { sportId: 'rowing_machine', category: 'gym_machine' };
    if (/ellip|椭圆/.test(s)) return { sportId: 'elliptical', category: 'gym_machine' };
    if (/stair|爬楼|楼梯/.test(s)) return { sportId: 'stair_master', category: 'gym_machine' };
    if (/yoga|pilates|瑜伽|普拉提/.test(s)) return { sportId: 'yoga_pilates', category: 'home_hiit' };
    return { sportId: 'home_hiit', category: 'home_hiit' };
  }

  function parseIsoDateMs(rawDate) {
    if (!rawDate) return NaN;
    const norm = String(rawDate).trim().replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/, '$1T$2');
    const dt = new Date(norm);
    return isNaN(dt.getTime()) ? NaN : dt.getTime();
  }

  function parseTcxText(xmlText) {
    const raw = String(xmlText || '');
    if (!raw.trim() || (!/<TrainingCenterDatabase/i.test(raw) && !/<Activity[\s>]/i.test(raw))) {
      return { ok: false, error: '未识别到有效的 TCX XML 运动记录结构' };
    }
    const sportMatch = raw.match(/<Activity[^>]*Sport=["']([^"']+)["']/i);
    const sportRaw = (sportMatch ? sportMatch[1] : 'Other').slice(0, 32);
    const sportMap = { Running: '跑步', Biking: '骑行', Cycling: '骑行', Swimming: '游泳', Walking: '健走', Hiking: '登山徒步', Other: '综合训练' };
    const sportLabel = sportMap[sportRaw] || sportRaw;

    const idMatch = raw.match(/<Id>\s*([^<]+?)\s*<\/Id>/i) || raw.match(/StartTime=["']([^"']+)["']/i);
    let dateStr = formatDateYMD(new Date());
    if (idMatch) {
      const ms = parseIsoDateMs(idMatch[1]);
      if (!isNaN(ms)) dateStr = formatDateYMD(new Date(ms));
    }

    const summaryXml = raw.replace(/<Track\b[^>]*>[\s\S]*?<\/Track>/gi, '');
    const sumTags = function (src, tagName) {
      const re = new RegExp('<' + tagName + '>\\s*([\\d.]+)\\s*<\\/' + tagName + '>', 'gi');
      let m, sum = 0;
      while ((m = re.exec(src)) !== null) sum += Number(m[1]) || 0;
      return sum;
    };

    let totalSec = sumTags(summaryXml, 'TotalTimeSeconds');
    let distMeters = sumTags(summaryXml, 'DistanceMeters');
    const calories = Math.round(sumTags(summaryXml, 'Calories'));

    // Fallback duration from Trackpoint <Time> span when Lap TotalTimeSeconds is absent
    if (totalSec <= 0) {
      let firstTpMs = 0, lastTpMs = 0;
      const trackRe = /<Track\b[^>]*>([\s\S]*?)<\/Track>/gi;
      let tr;
      while ((tr = trackRe.exec(raw)) !== null) {
        const timeRe = /<Time>\s*([^<]+?)\s*<\/Time>/gi;
        let tm;
        while ((tm = timeRe.exec(tr[1])) !== null) {
          const ms = parseIsoDateMs(tm[1]);
          if (!isNaN(ms)) {
            if (!firstTpMs || ms < firstTpMs) firstTpMs = ms;
            if (ms > lastTpMs) lastTpMs = ms;
          }
        }
      }
      if (firstTpMs > 0 && lastTpMs > firstTpMs) totalSec = (lastTpMs - firstTpMs) / 1000;
    }

    // Fallback distance from max cumulative Trackpoint <DistanceMeters> (never sum!)
    if (distMeters <= 0) {
      const distRe = /<DistanceMeters>\s*([\d.]+)\s*<\/DistanceMeters>/gi;
      let dm, maxDist = 0;
      while ((dm = distRe.exec(raw)) !== null) {
        const v = Number(dm[1]) || 0;
        if (v > maxDist) maxDist = v;
      }
      distMeters = maxDist;
    }

    // Summary HR values (iterative, no Math.max.apply)
    let m;
    let lapAvgSum = 0, lapAvgCount = 0;
    const avgRe = /<AverageHeartRateBpm[^>]*>[\s\S]*?<Value>\s*(\d+(?:\.\d+)?)\s*<\/Value>/gi;
    while ((m = avgRe.exec(summaryXml)) !== null) {
      const v = Number(m[1]) || 0;
      if (v >= 35 && v <= 235) { lapAvgSum += v; lapAvgCount++; }
    }

    let lapMaxHr = 0;
    const maxRe = /<MaximumHeartRateBpm[^>]*>[\s\S]*?<Value>\s*(\d+(?:\.\d+)?)\s*<\/Value>/gi;
    while ((m = maxRe.exec(summaryXml)) !== null) {
      const v = Number(m[1]) || 0;
      if (v >= 35 && v <= 235 && v > lapMaxHr) lapMaxHr = v;
    }

    let tpHrSum = 0, tpHrCount = 0, tpHrMax = 0;
    const tpRe = /<HeartRateBpm[^>]*>[\s\S]*?<Value>\s*(\d+(?:\.\d+)?)\s*<\/Value>/gi;
    while ((m = tpRe.exec(raw)) !== null) {
      const v = Number(m[1]);
      if (v >= 35 && v <= 235) {
        tpHrSum += v;
        tpHrCount++;
        if (v > tpHrMax) tpHrMax = v;
      }
    }

    const avgHr = lapAvgCount > 0
      ? Math.round(lapAvgSum / lapAvgCount)
      : (tpHrCount > 0 ? Math.round(tpHrSum / tpHrCount) : 0);
    const maxHr = lapMaxHr > 0 ? Math.round(lapMaxHr) : Math.round(tpHrMax);

    const durationMin = Math.max(1, Math.round(totalSec / 60));
    if (totalSec <= 0 && tpHrCount === 0 && calories <= 0 && distMeters <= 0) {
      return { ok: false, error: 'TCX 文件中未找到有效运动时长或心率数据' };
    }
    const meta = mapSportToCardioMeta(sportLabel, avgHr);

    return {
      ok: true,
      format: 'TCX',
      date: dateStr,
      sport: sportLabel,
      cardioKey: meta.sportId,
      cardioCategory: meta.category,
      durationMin: durationMin,
      distanceKm: distMeters > 0 ? round1(distMeters / 1000) : 0,
      calories: calories,
      avgHr: avgHr,
      maxHr: maxHr,
      sampleCount: tpHrCount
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

    // Streaming O(1) accumulators (Session=18, Lap=19, Record=20)
    let sessCount = 0, sessTimerSec = 0, sessDistM = 0, sessKcal = 0, sessHrWeightSum = 0, sessHrWeightDen = 0, sessMaxHr = 0, sessStartTs = 0, sessSportId = null;
    let lapCount = 0, lapTimerSec = 0, lapDistM = 0, lapKcal = 0, lapHrWeightSum = 0, lapHrWeightDen = 0, lapMaxHr = 0, lapStartTs = 0, lapSportId = null;
    let recHrSum = 0, recHrCount = 0, recHrMax = 0, recMaxDist = 0, firstTs = 0, lastTs = 0;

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

    const recordTs = function (ts) {
      if (ts && ts !== 0xffffffff && ts > 100000000) {
        if (!firstTs || ts < firstTs) firstTs = ts;
        if (ts > lastTs) lastTs = ts;
      }
    };

    let guard = 0;
    while (offset < dataEnd && guard < 200000) {
      guard++;
      const hdr = dv.getUint8(offset++);
      const isCompressedTs = (hdr & 0x80) !== 0;
      const isDefinition = !isCompressedTs && (hdr & 0x40) !== 0;
      const hasDevFields = isDefinition && (hdr & 0x20) !== 0;
      const localNum = isCompressedTs ? ((hdr >> 5) & 0x03) : (hdr & 0x0f);

      if (isCompressedTs && lastTs > 0) {
        const tsOff = hdr & 0x1f;
        const curLow = lastTs & 0x1f;
        lastTs = (lastTs & ~0x1f) + tsOff + (tsOff < curLow ? 32 : 0);
      }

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
        const gm = def.globalMsgNum;
        const rec = (gm === 18 || gm === 19 || gm === 20) ? {} : null;
        for (let i = 0; i < def.fields.length; i++) {
          const f = def.fields[i];
          if (rec) rec[f.num] = readBaseVal(offset, f.size, f.baseType, def.littleEndian);
          offset += f.size;
        }
        offset += def.devBytes;
        if (offset > dataEnd) break;

        if (gm === 18) { // Session
          sessCount++;
          const st = (rec[2] && rec[2] !== 0xffffffff && rec[2] > 100000000) ? rec[2] : ((rec[253] && rec[253] !== 0xffffffff && rec[253] > 100000000) ? rec[253] : 0);
          if (st && (!sessStartTs || st < sessStartTs)) sessStartTs = st;
          const sp = rec[5];
          if (sp !== null && sp !== undefined && sp !== 0xff && (sessSportId === null || (sessSportId === 0 && sp > 0))) sessSportId = sp;
          const tSec = (rec[8] && rec[8] !== 0xffffffff) ? rec[8] / 1000 : ((rec[7] && rec[7] !== 0xffffffff) ? rec[7] / 1000 : 0);
          sessTimerSec += tSec;
          if (rec[9] && rec[9] !== 0xffffffff) sessDistM += rec[9] / 100;
          if (rec[11] && rec[11] !== 0xffff) sessKcal += rec[11];
          const hrW = Math.max(1, tSec);
          if (rec[16] && rec[16] !== 0xff && rec[16] >= 35 && rec[16] <= 235) { sessHrWeightSum += rec[16] * hrW; sessHrWeightDen += hrW; }
          if (rec[17] && rec[17] !== 0xff && rec[17] >= 35 && rec[17] <= 235 && rec[17] > sessMaxHr) sessMaxHr = rec[17];
        } else if (gm === 19) { // Lap fallback
          lapCount++;
          const st = (rec[2] && rec[2] !== 0xffffffff && rec[2] > 100000000) ? rec[2] : ((rec[253] && rec[253] !== 0xffffffff && rec[253] > 100000000) ? rec[253] : 0);
          if (st && (!lapStartTs || st < lapStartTs)) lapStartTs = st;
          const sp = rec[25];
          if (sp !== null && sp !== undefined && sp !== 0xff && (lapSportId === null || (lapSportId === 0 && sp > 0))) lapSportId = sp;
          const tSec = (rec[8] && rec[8] !== 0xffffffff) ? rec[8] / 1000 : ((rec[7] && rec[7] !== 0xffffffff) ? rec[7] / 1000 : 0);
          lapTimerSec += tSec;
          if (rec[9] && rec[9] !== 0xffffffff) lapDistM += rec[9] / 100;
          if (rec[11] && rec[11] !== 0xffff) lapKcal += rec[11];
          const hrW = Math.max(1, tSec);
          if (rec[15] && rec[15] !== 0xff && rec[15] >= 35 && rec[15] <= 235) { lapHrWeightSum += rec[15] * hrW; lapHrWeightDen += hrW; }
          if (rec[16] && rec[16] !== 0xff && rec[16] >= 35 && rec[16] <= 235 && rec[16] > lapMaxHr) lapMaxHr = rec[16];
        } else if (gm === 20) { // Record
          const hr = rec[3];
          if (hr && hr !== 0xff && hr >= 35 && hr <= 235) {
            recHrSum += hr;
            recHrCount++;
            if (hr > recHrMax) recHrMax = hr;
          }
          if (rec[5] && rec[5] !== 0xffffffff) {
            const dM = rec[5] / 100;
            if (dM > recMaxDist) recMaxDist = dM;
          }
          recordTs(rec[253]);
        }
      }
    }

    if (sessCount === 0 && lapCount === 0 && recHrCount === 0) {
      return { ok: false, error: 'FIT 文件中未解析到运动摘要 (Session/Lap) 或心率记录' };
    }

    const useSess = sessCount > 0;
    const useLap = !useSess && lapCount > 0;
    const sportId = useSess ? (sessSportId !== null ? sessSportId : 0) : (useLap ? (lapSportId !== null ? lapSportId : 0) : 0);
    const sportLabel = FIT_SPORT_LABELS[sportId] || 'OPPO手表运动';

    const rawStart = useSess ? (sessStartTs || firstTs) : (useLap ? (lapStartTs || firstTs) : firstTs);
    const dateStr = rawStart > 100000000
      ? formatDateYMD(new Date((rawStart + FIT_EPOCH_UNIX) * 1000))
      : formatDateYMD(new Date());

    const recSpanSec = Math.max(0, lastTs - firstTs);
    const timerSec = useSess ? (sessTimerSec || recSpanSec) : (useLap ? (lapTimerSec || recSpanSec) : recSpanSec);
    const distMeters = useSess ? (sessDistM || recMaxDist) : (useLap ? (lapDistM || recMaxDist) : recMaxDist);
    const calories = Math.round(useSess ? sessKcal : (useLap ? lapKcal : 0));
    const avgHr = (useSess && sessHrWeightDen > 0)
      ? Math.round(sessHrWeightSum / sessHrWeightDen)
      : ((useLap && lapHrWeightDen > 0)
        ? Math.round(lapHrWeightSum / lapHrWeightDen)
        : (recHrCount > 0 ? Math.round(recHrSum / recHrCount) : 0));
    const maxHr = (useSess && sessMaxHr > 0)
      ? Math.round(sessMaxHr)
      : ((useLap && lapMaxHr > 0) ? Math.round(lapMaxHr) : Math.round(recHrMax));
    const meta = mapSportToCardioMeta(sportLabel, avgHr);

    return {
      ok: true,
      format: 'FIT',
      date: dateStr,
      sport: sportLabel,
      cardioKey: meta.sportId,
      cardioCategory: meta.category,
      durationMin: Math.max(1, Math.round(timerSec / 60)),
      distanceKm: distMeters > 0 ? round1(distMeters / 1000) : 0,
      calories: calories,
      avgHr: avgHr,
      maxHr: maxHr,
      sampleCount: recHrCount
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
    contactLost: false,
    rrWindow: [],
    currentHrvMs: 0,
    samples: [],        // [{ ts, bpm }]
    sampleSum: 0,
    sampleMax: 0,
    sampleMin: 999,
    zonesSec: [0, 0, 0, 0, 0],
    simTimer: null,
    connectSeq: 0,
    manualDisconnect: false,
    reconnectTimer: null,
    reconnectAttempts: 0,
    onGattDisconnected: null,
    onHrValueChanged: null,
    restPeakBpm: 0,
    restStartedAt: 0,
    restReadyNotified: false,
    modalTab: 'live',   // 'live' | 'import' | 'guide'
    pendingFileRecord: null,
    fileError: '',
    lastError: '',
    bleAvailability: null,
    knownDevices: [],
    lastScanResult: null,
    showManualHrBox: false,
    lastNotifyDiag: null,
    pendingRestAlertId: '',
    pendingRestAlertEndAt: 0,
    pendingRestAlertSwSent: false,
    swFiredAlertIds: Object.create(null),
    delayedTestTimer: null,
    delayedTestLeftSec: 0,
    swListenerBound: false,
    swStatus: { version: '', supportsSchedule: null, outdated: false, checkedAt: 0 },
    lastVibrateResult: null,
    lastTtsResult: null,
    lastWebhookResult: null,
    lastPreCueAlertId: '',
    ttsFiredAlertIds: Object.create(null),
    webhookFiredAlertIds: Object.create(null),
    boundCtx: null
  };

  function isBleSupported() {
    return typeof navigator !== 'undefined' && Boolean(navigator.bluetooth && typeof navigator.bluetooth.requestDevice === 'function');
  }

  function diagnoseBleEnvironment(envOverride) {
    const ov = envOverride || {};
    const ua = String(ov.userAgent !== undefined ? ov.userAgent : (typeof navigator !== 'undefined' ? (navigator.userAgent || '') : ''));
    const isSecure = ov.isSecureContext !== undefined
      ? Boolean(ov.isSecureContext)
      : (typeof window === 'undefined' ? true : window.isSecureContext !== false);
    const bt = ov.bluetooth !== undefined
      ? ov.bluetooth
      : (typeof navigator !== 'undefined' ? navigator.bluetooth : null);
    const hasBle = Boolean(bt && typeof bt.requestDevice === 'function');
    const hasGetDevices = Boolean(bt && typeof bt.getDevices === 'function');
    const hasGetAvailability = Boolean(bt && typeof bt.getAvailability === 'function');
    const availability = ov.availability !== undefined ? ov.availability : rt.bleAvailability;

    let browserKey = 'other';
    let browserLabel = '当前浏览器';
    let canBle = hasBle;
    if (/MicroMessenger/i.test(ua)) {
      browserKey = 'wechat';
      browserLabel = '微信内置浏览器';
      canBle = false;
    } else if (/HeyTapBrowser|OppoBrowser/i.test(ua)) {
      browserKey = 'oppo';
      browserLabel = 'OPPO 自带浏览器';
      canBle = false;
    } else if (/Quark|UCBrowser|MQQBrowser|Baidu|MiuiBrowser|HuaweiBrowser|VivoBrowser/i.test(ua)) {
      browserKey = 'cn_webview';
      browserLabel = '国产/系统浏览器';
      canBle = hasBle;
    } else if (/iPhone|iPad|iPod/i.test(ua)) {
      browserKey = 'ios';
      browserLabel = 'iOS Safari / WebKit';
      canBle = false;
    } else if (/EdgA|Edg\//i.test(ua)) {
      browserKey = 'edge';
      browserLabel = 'Microsoft Edge';
      canBle = hasBle;
    } else if (/Chrome|CriOS/i.test(ua)) {
      browserKey = 'chrome';
      browserLabel = 'Chrome';
      canBle = hasBle;
    }

    let ok = true;
    let blocker = '';
    if (!isSecure) {
      ok = false;
      blocker = '当前不是 HTTPS 安全页面，浏览器已禁用蓝牙。请访问 https://wnne6818-tech.github.io/fitcraft/。';
    } else if (!hasBle || !canBle) {
      ok = false;
      blocker = browserLabel + '不支持网页蓝牙（Web Bluetooth）。请改用安卓 Chrome 或 Edge 打开 FitCraft 体验蓝牙心率；当前页面下的「表盘震动提醒 + 60秒体检 + FIT/TCX导入」仍可直接使用。';
    } else if (availability === false) {
      ok = false;
      blocker = '检测到手机蓝牙未开启，或浏览器缺少「附近设备 / 位置信息」权限。请先打开系统蓝牙与定位开关。';
    }

    return {
      ok: ok,
      isSecure: isSecure,
      hasBle: hasBle,
      hasGetDevices: hasGetDevices,
      hasGetAvailability: hasGetAvailability,
      availability: availability,
      browserKey: browserKey,
      browserLabel: browserLabel,
      blocker: blocker
    };
  }

  function shortUuidLabel(uuid) {
    const s = String(uuid || '').toLowerCase();
    const m = s.match(/^0000([0-9a-f]{4})-0000-1000-8000-00805f9b34fb$/);
    if (m) return '0x' + m[1];
    return s.length > 12 ? s.slice(0, 8) + '…' : s;
  }

  function recordKnownDevice(device) {
    if (!device) return false;
    const key = device.id || device.name || '';
    if (!key) return false;
    const existingIdx = rt.knownDevices.findIndex(function (d) {
      return (d.id && device.id && d.id === device.id) || (!d.id && !device.id && d.name === device.name);
    });
    if (existingIdx >= 0) {
      rt.knownDevices[existingIdx] = device;
      return false;
    }
    rt.knownDevices.unshift(device);
    if (rt.knownDevices.length > 5) rt.knownDevices = rt.knownDevices.slice(0, 5);
    return true;
  }

  function refreshBleDiagnostics(ctx) {
    if (typeof navigator === 'undefined' || !navigator.bluetooth) return;
    const bt = navigator.bluetooth;
    if (typeof bt.getAvailability === 'function') {
      try {
        Promise.resolve(bt.getAvailability()).then(function (avail) {
          const val = typeof avail === 'boolean' ? avail : null;
          if (val !== rt.bleAvailability) {
            rt.bleAvailability = val;
            if (rt.modalTab === 'live') refreshModalIfOpen(ctx);
          }
        }).catch(function () {});
      } catch (e) {}
    }
    if (typeof bt.getDevices === 'function') {
      try {
        Promise.resolve(bt.getDevices()).then(function (devs) {
          if (!Array.isArray(devs) || !devs.length) return;
          let changed = false;
          devs.forEach(function (d) {
            if (recordKnownDevice(d)) changed = true;
          });
          if (changed && rt.modalTab === 'live') refreshModalIfOpen(ctx);
        }).catch(function () {});
      } catch (e) {}
    }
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

  let notifyTagSeq = 0;
  function makeUniqueTag(prefix) {
    notifyTagSeq++;
    return String(prefix || 'fitcraft-watch') + '-' + Date.now() + '-' + notifyTagSeq;
  }

  function bindSwMessageListener() {
    if (rt.swListenerBound) return;
    if (typeof navigator === 'undefined' || !navigator.serviceWorker || typeof navigator.serviceWorker.addEventListener !== 'function') return;
    rt.swListenerBound = true;
    try {
      navigator.serviceWorker.addEventListener('message', function (ev) {
        const data = ev && ev.data;
        if (data && data.type === 'FITCRAFT_WATCH_NOTIFY_FIRED' && data.id) {
          rt.swFiredAlertIds[String(data.id)] = true;
          if (data.slot === 'test') {
            if (rt.delayedTestTimer) {
              clearInterval(rt.delayedTestTimer);
              rt.delayedTestTimer = null;
            }
            rt.delayedTestLeftSec = 0;
            const firedOk = data.ok !== false;
            rt.lastNotifyDiag = {
              ok: firedOk,
              channel: 'sw-scheduled',
              permission: getNotifyStatus(),
              swState: 'active',
              tag: String(data.tag || ''),
              visibleInQueue: firedOk ? true : false,
              error: firedOk ? '' : String(data.error || 'showNotification 失败'),
              ts: Date.now()
            };
            if (rt.modalTab === 'live' && rt.boundCtx) refreshModalIfOpen(rt.boundCtx);
          }
        }
      });
    } catch (e) {}
  }

  function isUsableSwReg(reg) {
    if (!reg || typeof reg.showNotification !== 'function') return false;
    if ('active' in reg) return Boolean(reg.active);
    return true;
  }

  function ensureActiveSwRegistration() {
    if (typeof navigator === 'undefined' || !navigator.serviceWorker) return Promise.resolve(null);
    const waitReady = function () {
      if (!navigator.serviceWorker.ready) return Promise.resolve(null);
      return Promise.race([
        navigator.serviceWorker.ready.catch(function () { return null; }),
        new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 1400); })
      ]).then(function (reg) {
        return isUsableSwReg(reg) ? reg : null;
      }).catch(function () { return null; });
    };
    if (typeof navigator.serviceWorker.getRegistration === 'function') {
      return Promise.resolve(navigator.serviceWorker.getRegistration()).then(function (reg) {
        if (isUsableSwReg(reg)) return reg;
        if (!reg && typeof navigator.serviceWorker.register === 'function' && typeof location !== 'undefined' &&
            (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
          return Promise.resolve(navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })).catch(function () { return null; }).then(function (newReg) {
            return isUsableSwReg(newReg) ? newReg : waitReady();
          });
        }
        return waitReady();
      }).catch(function () { return waitReady(); });
    }
    return waitReady();
  }

  function getActiveSwWorker() {
    if (typeof navigator === 'undefined' || !navigator.serviceWorker) return Promise.resolve(null);
    const ctrl = navigator.serviceWorker.controller;
    if (ctrl && typeof ctrl.postMessage === 'function') return Promise.resolve(ctrl);
    return ensureActiveSwRegistration().then(function (reg) {
      if (reg && reg.active && typeof reg.active.postMessage === 'function') return reg.active;
      return null;
    }).catch(function () { return null; });
  }

  function postToActiveSw(msg, opts) {
    const o = opts || {};
    const expectAck = o.expectAck !== false;
    const timeoutMs = Math.max(80, Number(o.timeoutMs) || 400);
    if (typeof navigator === 'undefined' || !navigator.serviceWorker) {
      return Promise.resolve({ ok: false, acked: false, version: '' });
    }
    bindSwMessageListener();
    return getActiveSwWorker().then(function (worker) {
      if (!worker) return { ok: false, acked: false, version: '' };
      if (expectAck && typeof MessageChannel === 'function') {
        return new Promise(function (resolve) {
          let settled = false;
          let ch;
          try {
            ch = new MessageChannel();
          } catch (e) {
            try { worker.postMessage(msg); } catch (e2) {}
            resolve({ ok: false, acked: false, version: 'no-port' });
            return;
          }
          const finish = function (res) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            try { ch.port1.close(); } catch (e) {}
            resolve(res);
          };
          const timer = setTimeout(function () {
            finish({ ok: false, acked: false, version: 'outdated' });
          }, timeoutMs);
          ch.port1.onmessage = function (ev) {
            const d = ev && ev.data;
            finish({
              ok: true,
              acked: Boolean(d && d.ack),
              version: (d && d.version) || '',
              data: d
            });
          };
          try {
            worker.postMessage(msg, [ch.port2]);
          } catch (e) {
            try { worker.postMessage(msg); } catch (e2) {}
            finish({ ok: false, acked: false, version: 'no-port' });
          }
        });
      }
      try {
        worker.postMessage(msg);
        return { ok: true, acked: false, version: '' };
      } catch (e) {
        return { ok: false, acked: false, version: '' };
      }
    }).catch(function () { return { ok: false, acked: false, version: '' }; });
  }

  function triggerBestEffortSwUpdate() {
    if (typeof navigator === 'undefined' || !navigator.serviceWorker || typeof navigator.serviceWorker.getRegistration !== 'function') return;
    try {
      Promise.resolve(navigator.serviceWorker.getRegistration()).then(function (reg) {
        if (reg && typeof reg.update === 'function') reg.update().catch(function () {});
      }).catch(function () {});
    } catch (e) {}
  }

  function scheduleSwWatchNotification(slot, id, delayMs, title, body, tag) {
    return postToActiveSw({
      type: 'FITCRAFT_SCHEDULE_WATCH_NOTIFY',
      slot: String(slot || 'rest'),
      id: String(id || Date.now()),
      delayMs: Math.max(0, Math.min(300000, Math.round(Number(delayMs) || 0))),
      title: String(title || '⌚ FitCraft 提醒'),
      body: String(body || ''),
      tag: String(tag || makeUniqueTag('fitcraft-sw'))
    }, { expectAck: true, timeoutMs: 400 }).then(function (res) {
      if (!res || !res.acked) {
        rt.swStatus = {
          version: (res && res.version && res.version !== 'outdated') ? res.version : '旧版/未响应',
          supportsSchedule: false,
          outdated: true,
          checkedAt: Date.now()
        };
        triggerBestEffortSwUpdate();
        return false;
      }
      rt.swStatus = {
        version: res.version || ('fitcraft-' + WATCH_BRIDGE_VERSION),
        supportsSchedule: true,
        outdated: false,
        checkedAt: Date.now()
      };
      return true;
    });
  }

  function cancelSwWatchNotification(slot) {
    return postToActiveSw({
      type: 'FITCRAFT_CANCEL_WATCH_NOTIFY',
      slot: String(slot || 'rest')
    }, { expectAck: false });
  }

  function probeSwVersion(ctx) {
    if (typeof navigator === 'undefined' || !navigator.serviceWorker) return Promise.resolve(rt.swStatus);
    const prevKey = JSON.stringify([rt.swStatus.version, rt.swStatus.supportsSchedule, rt.swStatus.outdated]);
    return postToActiveSw({ type: 'FITCRAFT_PING_SW' }, { expectAck: true, timeoutMs: 400 }).then(function (res) {
      if (res && res.acked) {
        rt.swStatus = {
          version: res.version || ('fitcraft-' + WATCH_BRIDGE_VERSION),
          supportsSchedule: true,
          outdated: false,
          checkedAt: Date.now()
        };
      } else {
        rt.swStatus = {
          version: (res && res.version && res.version !== 'outdated') ? res.version : '旧版/未响应',
          supportsSchedule: false,
          outdated: true,
          checkedAt: Date.now()
        };
        triggerBestEffortSwUpdate();
      }
      const nextKey = JSON.stringify([rt.swStatus.version, rt.swStatus.supportsSchedule, rt.swStatus.outdated]);
      if (prevKey !== nextKey && rt.modalTab === 'live') refreshModalIfOpen(ctx);
      return rt.swStatus;
    });
  }

  function forceUpdateSw(ctx) {
    if (ctx && ctx.showToast) ctx.showToast('正在刷新最新后台服务 ' + WATCH_BRIDGE_VERSION + '…');
    const reloadSoon = function () {
      if (typeof location !== 'undefined' && typeof location.reload === 'function') {
        setTimeout(function () { location.reload(); }, 350);
      }
    };
    if (typeof navigator === 'undefined' || !navigator.serviceWorker) {
      reloadSoon();
      return Promise.resolve(false);
    }
    const doUpdate = (typeof navigator.serviceWorker.getRegistrations === 'function')
      ? Promise.resolve(navigator.serviceWorker.getRegistrations()).then(function (regs) {
          return Promise.all((regs || []).map(function (r) {
            return r && typeof r.update === 'function' ? Promise.resolve(r.update()).catch(function () {}) : null;
          }));
        })
      : (typeof navigator.serviceWorker.getRegistration === 'function'
        ? Promise.resolve(navigator.serviceWorker.getRegistration()).then(function (r) {
            return r && typeof r.update === 'function' ? Promise.resolve(r.update()).catch(function () {}) : null;
          })
        : Promise.resolve());
    return doUpdate.catch(function () {}).then(function () {
      reloadSoon();
      return true;
    });
  }

  function testPhoneVibration(ctx) {
    const supported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
    let ok = false;
    if (supported) {
      try { ok = Boolean(navigator.vibrate([260, 100, 260, 100, 320])); } catch (e) { ok = false; }
    }
    rt.lastVibrateResult = { supported: supported, ok: ok, ts: Date.now() };
    if (rt.modalTab === 'live') refreshModalIfOpen(ctx);
    if (ctx && ctx.showToast) {
      if (!supported) ctx.showToast('当前浏览器不支持网页震动 API（navigator.vibrate）');
      else if (ok) ctx.showToast('已发送手机马达震动指令！若手机没震，请检查系统是否静音/勿扰或关闭了触摸振动');
      else ctx.showToast('震动指令被浏览器拦截（请确保从页面按钮直接点击触发）');
    }
    return rt.lastVibrateResult;
  }

  function sendWatchNotification(title, body, opts) {
    const o = opts || {};
    bindSwMessageListener();
    const perm = getNotifyStatus();
    if (perm !== 'granted') {
      rt.lastNotifyDiag = {
        ok: false,
        channel: 'blocked',
        permission: perm,
        swState: 'n/a',
        tag: '',
        visibleInQueue: false,
        error: '浏览器未授予通知权限',
        ts: Date.now()
      };
      return Promise.resolve(false);
    }
    const tag = o.tag || makeUniqueTag('fitcraft-watch');
    const payload = {
      body: String(body || ''),
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: tag,
      renotify: true,
      requireInteraction: Boolean(o.requireInteraction),
      vibrate: [300, 100, 300, 100, 400],
      silent: false,
      timestamp: Date.now()
    };
    const fallbackCtor = function (prevErr) {
      try {
        new Notification(title, payload);
        rt.lastNotifyDiag = {
          ok: true,
          channel: 'ctor',
          permission: 'granted',
          swState: 'fallback',
          tag: tag,
          visibleInQueue: null,
          error: '',
          ts: Date.now()
        };
        return true;
      } catch (e) {
        rt.lastNotifyDiag = {
          ok: false,
          channel: 'failed',
          permission: 'granted',
          swState: prevErr ? 'inactive' : 'unavailable',
          tag: tag,
          visibleInQueue: false,
          error: (e && e.message) || (prevErr && prevErr.message) || '当前环境不支持直接弹窗通知',
          ts: Date.now()
        };
        return false;
      }
    };
    return ensureActiveSwRegistration().then(function (reg) {
      if (!reg) return fallbackCtor(null);
      const closeOld = (typeof reg.getNotifications === 'function')
        ? Promise.resolve(reg.getNotifications()).then(function (list) {
            (list || []).forEach(function (n) {
              if (n && String(n.tag || '').indexOf('fitcraft-') === 0 && n.tag !== tag && typeof n.close === 'function') {
                n.close();
              }
            });
          }).catch(function () {})
        : Promise.resolve();
      return closeOld.then(function () {
        return reg.showNotification(title, payload);
      }).then(function () {
        if (typeof reg.getNotifications !== 'function') return null;
        return Promise.resolve(reg.getNotifications({ tag: tag })).then(function (list) {
          return Array.isArray(list) ? list.length > 0 : null;
        }).catch(function () { return null; });
      }).then(function (visible) {
        rt.lastNotifyDiag = {
          ok: true,
          channel: 'sw',
          permission: 'granted',
          swState: (reg.active && reg.active.state) || 'active',
          tag: tag,
          visibleInQueue: visible,
          error: '',
          ts: Date.now()
        };
        return true;
      }).catch(function (err) {
        return fallbackCtor(err);
      });
    }).catch(function (err) {
      return fallbackCtor(err);
    });
  }

  function scheduleDelayedWatchTest(ctx, delaySec) {
    bindSwMessageListener();
    const sec = Math.max(1, Math.min(30, Math.round(Number(delaySec) || 5)));
    const startCountdown = function () {
      if (rt.delayedTestTimer) {
        clearInterval(rt.delayedTestTimer);
        rt.delayedTestTimer = null;
      }
      const brief = getNextSetBrief(ctx && ctx.appState && ctx.appState.activeWorkout, ctx && ctx.EXERCISE_MAP);
      const testId = 'test-' + Date.now() + '-' + (++notifyTagSeq);
      const tag = 'fitcraft-test-' + testId;
      const title = '⌚ FitCraft 锁屏手表测试';
      const body = '锁屏状态下收到这条震动＝通道完全正常！' + brief;
      rt.delayedTestLeftSec = sec;
      let swAcked = false;
      const swPromise = scheduleSwWatchNotification('test', testId, sec * 1000, title, body, tag).then(function (ok) {
        swAcked = Boolean(ok);
        if (ctx && ctx.showToast) {
          ctx.showToast(swAcked
            ? ('✅ 后台 SW 已接单！' + sec + ' 秒后推送，请立刻按电源键锁屏观察手表')
            : ('⚠️ 后台 SW 仍是旧版，已自动切页面定时兜底（测试期间请暂勿杀掉页面，建议点「刷新后台服务」）'));
        }
        if (rt.modalTab === 'live') refreshModalIfOpen(ctx);
        return swAcked;
      });
      if (rt.modalTab === 'live') refreshModalIfOpen(ctx);
      rt.delayedTestTimer = setInterval(function () {
        rt.delayedTestLeftSec = Math.max(0, rt.delayedTestLeftSec - 1);
        if (rt.delayedTestLeftSec <= 0) {
          clearInterval(rt.delayedTestTimer);
          rt.delayedTestTimer = null;
          if (!swAcked && !rt.swFiredAlertIds[testId]) {
            sendWatchNotification(title, body, { tag: tag }).then(function () {
              if (rt.modalTab === 'live') refreshModalIfOpen(ctx);
            });
          }
        }
        if (rt.modalTab === 'live') refreshModalIfOpen(ctx);
      }, 1000);
      return swPromise;
    };
    if (getNotifyStatus() !== 'granted') {
      return requestNotificationPermission(ctx).then(function (p) {
        return p === 'granted' ? startCountdown() : false;
      });
    }
    return startCountdown();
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
        if (ctx && ctx.showToast) ctx.showToast('通知权限已开启！请确保手机「欢太健康/OPPO健康」已允许同步 Chrome 与 FitCraft 通知到 OPPO Watch X2');
      } else {
        if (ctx && ctx.showToast) ctx.showToast('通知权限未授予，请在浏览器网站设置中允许通知');
      }
      refreshModalIfOpen(ctx);
      return perm;
    }).catch(function () { return 'denied'; });
  }

  function resetSessionBuffers() {
    rt.samples = [];
    rt.sampleSum = 0;
    rt.sampleMax = 0;
    rt.sampleMin = 999;
    rt.zonesSec = [0, 0, 0, 0, 0];
    rt.rrWindow = [];
    rt.currentHrvMs = 0;
    rt.contactLost = false;
    rt.restPeakBpm = 0;
    rt.restStartedAt = 0;
    rt.restReadyNotified = false;
    rt.showManualHrBox = false;
    onRestTimerPaused();
  }

  function snapshotSessionBuffers() {
    return {
      samples: rt.samples.slice(),
      sampleSum: rt.sampleSum,
      sampleMax: rt.sampleMax,
      sampleMin: rt.sampleMin,
      zonesSec: rt.zonesSec.slice(),
      rrWindow: rt.rrWindow.slice(),
      currentHrvMs: rt.currentHrvMs
    };
  }

  function restoreSessionBuffers(snap) {
    if (!snap || typeof snap !== 'object') return;
    rt.samples = Array.isArray(snap.samples) ? snap.samples.slice() : [];
    rt.sampleSum = Number(snap.sampleSum) || 0;
    rt.sampleMax = Number(snap.sampleMax) || 0;
    rt.sampleMin = Number(snap.sampleMin) || 999;
    rt.zonesSec = Array.isArray(snap.zonesSec) && snap.zonesSec.length === 5 ? snap.zonesSec.slice() : [0, 0, 0, 0, 0];
    rt.rrWindow = Array.isArray(snap.rrWindow) ? snap.rrWindow.slice() : [];
    rt.currentHrvMs = Number(snap.currentHrvMs) || 0;
  }

  function updateMediaSessionMeta(title, body) {
    try {
      if (typeof navigator !== 'undefined' && navigator.mediaSession && typeof MediaMetadata === 'function') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: String(title || 'FitCraft 训练提醒'),
          artist: String(body || '组间计时进行中'),
          album: 'FitCraft'
        });
      }
    } catch (e) {}
  }

  function speakCoachVoice(text, opts) {
    const clean = String(text || '').replace(/×/g, '乘').replace(/kg/gi, '公斤').replace(/[•·]/g, '，').trim();
    const synth = (typeof window !== 'undefined' && window.speechSynthesis) || (typeof global !== 'undefined' && global.speechSynthesis) || null;
    const Utter = (typeof window !== 'undefined' && window.SpeechSynthesisUtterance) || (typeof global !== 'undefined' && global.SpeechSynthesisUtterance) || null;
    if (!synth || typeof synth.speak !== 'function' || typeof Utter !== 'function') {
      rt.lastTtsResult = { supported: false, ok: false, error: '当前浏览器不支持语音播报 (SpeechSynthesis)', ts: Date.now() };
      return Promise.resolve(false);
    }
    try {
      if (typeof synth.cancel === 'function') synth.cancel();
      const u = new Utter(clean);
      u.lang = 'zh-CN';
      u.rate = clamp(Number(opts && opts.rate) || 1.05, 0.75, 1.5);
      u.pitch = 1.0;
      synth.speak(u);
      rt.lastTtsResult = { supported: true, ok: true, text: clean, error: '', ts: Date.now() };
      return Promise.resolve(true);
    } catch (e) {
      rt.lastTtsResult = { supported: true, ok: false, text: clean, error: (e && e.message) || '语音播报调用失败', ts: Date.now() };
      return Promise.resolve(false);
    }
  }

  function sendWebhookPush(title, body, cfg) {
    const c = cfg || {};
    const provider = String(c.provider || 'pushplus');
    const raw = String(c.tokenOrUrl || '').trim();
    if (!raw) {
      rt.lastWebhookResult = { ok: false, provider: provider, error: '请先填写推送 Token 或完整 URL', ts: Date.now() };
      return Promise.resolve(false);
    }
    const fetchFn = (typeof fetch === 'function') ? fetch : null;
    if (!fetchFn) {
      rt.lastWebhookResult = { ok: false, provider: provider, error: '当前环境不支持网络请求', ts: Date.now() };
      return Promise.resolve(false);
    }
    const t = String(title || 'FitCraft 提醒');
    const b = String(body || '');
    let url = '';
    let fetchOpts = null;

    if (provider === 'pushplus') {
      url = 'https://www.pushplus.plus/send?token=' + encodeURIComponent(raw) + '&title=' + encodeURIComponent(t) + '&content=' + encodeURIComponent(b);
      fetchOpts = { method: 'GET', mode: 'no-cors' };
    } else if (provider === 'serverchan') {
      url = 'https://sctapi.ftqq.com/' + encodeURIComponent(raw) + '.send';
      fetchOpts = { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'title=' + encodeURIComponent(t) + '&desp=' + encodeURIComponent(b) };
    } else if (provider === 'bark') {
      const base = /^https?:\/\//i.test(raw) ? raw.replace(/\/+$/, '') : ('https://api.day.app/' + raw.replace(/^\/+|\/+$/g, ''));
      url = base + '/' + encodeURIComponent(t) + '/' + encodeURIComponent(b);
      fetchOpts = { method: 'GET', mode: 'no-cors' };
    } else if (provider === 'custom_get') {
      if (!/^https?:\/\//i.test(raw)) {
        rt.lastWebhookResult = { ok: false, provider: provider, error: '自定义 Webhook 须以 http:// 或 https:// 开头', ts: Date.now() };
        return Promise.resolve(false);
      }
      url = raw.replace(/\{title\}/g, encodeURIComponent(t)).replace(/\{body\}/g, encodeURIComponent(b));
      if (url === raw) url += (raw.indexOf('?') === -1 ? '?' : '&') + 'title=' + encodeURIComponent(t) + '&body=' + encodeURIComponent(b);
      fetchOpts = { method: 'GET', mode: 'no-cors' };
    } else {
      if (!/^https?:\/\//i.test(raw)) {
        rt.lastWebhookResult = { ok: false, provider: provider, error: '自定义 Webhook 须以 http:// 或 https:// 开头', ts: Date.now() };
        return Promise.resolve(false);
      }
      url = raw;
      fetchOpts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: t, content: b, msgtype: 'text', text: { content: t + '\n' + b } }) };
    }

    return Promise.resolve(fetchFn(url, fetchOpts)).then(function (res) {
      const isOpaque = Boolean(res && res.type === 'opaque');
      const ok = !res || isOpaque || res.ok !== false;
      rt.lastWebhookResult = {
        ok: ok,
        provider: provider,
        note: isOpaque ? '已发出（请查看微信/手机通知确认）' : '',
        error: ok ? '' : ('HTTP ' + (res && res.status)),
        ts: Date.now()
      };
      return ok;
    }).catch(function (err) {
      const hint = provider === 'custom_post' ? '（若接口不支持浏览器 CORS，请改用自定义 GET 或 PushPlus/Server酱/Bark）' : '';
      rt.lastWebhookResult = { ok: false, provider: provider, error: ((err && err.message) || '网络推送失败') + hint, ts: Date.now() };
      return false;
    });
  }

  function onRestTimerTick(ctx, remainSec) {
    if (!ctx || !ctx.appState) return;
    const sec = Math.round(Number(remainSec) || 0);
    if (sec <= 5 && sec >= 3) {
      ensureWatchState(ctx.appState);
      const wp = ctx.appState.watchPrefs;
      const cueKey = rt.pendingRestAlertId || (ctx.uiState && ctx.uiState.timer && String(ctx.uiState.timer.endAt || 'timer')) || 'timer';
      if (wp.ttsVoiceEnabled && wp.ttsPreCue && rt.lastPreCueAlertId !== cueKey) {
        rt.lastPreCueAlertId = cueKey;
        const modeLbl = (ctx.uiState && ctx.uiState.timer && ctx.uiState.timer.modeLabel) || '';
        const isStretch = modeLbl.indexOf('拉伸') !== -1 || modeLbl.indexOf('热身') !== -1;
        speakCoachVoice(isStretch ? '还剩5秒，准备换边' : '还剩5秒，准备下一组');
      }
    }
  }

  function onRestTimerPaused() {
    const hadPending = Boolean(rt.pendingRestAlertId);
    rt.pendingRestAlertId = '';
    rt.pendingRestAlertEndAt = 0;
    rt.pendingRestAlertSwSent = false;
    rt.lastPreCueAlertId = '';
    if (hadPending || (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.controller)) {
      cancelSwWatchNotification('rest');
    }
  }

  function onRestTimerStarted(ctx) {
    rt.restStartedAt = Date.now();
    rt.restPeakBpm = rt.currentBpm || 0;
    rt.restReadyNotified = false;
    rt.lastPreCueAlertId = '';
    if (ctx && ctx.appState && ctx.uiState && ctx.uiState.timer && ctx.uiState.timer.running) {
      ensureWatchState(ctx.appState);
      const endAt = ctx.uiState.timer.endAt || (Date.now() + (Number(ctx.uiState.timer.remainSec) || 60) * 1000);
      const delayMs = Math.max(1000, endAt - Date.now());
      const alertId = 'rest-' + Date.now() + '-' + (++notifyTagSeq);
      rt.pendingRestAlertId = alertId;
      rt.pendingRestAlertEndAt = endAt;
      rt.pendingRestAlertSwSent = false;
      const modeLbl = ctx.uiState.timer.modeLabel || '';
      const isStretch = modeLbl.indexOf('拉伸') !== -1 || modeLbl.indexOf('热身') !== -1;
      const title = isStretch ? '🧘 拉伸/热身计时结束' : '⏱ 组间休息结束 · 开下一组';
      const body = isStretch ? '可换边或进入下一动作' : getNextSetBrief(ctx.appState.activeWorkout, ctx.EXERCISE_MAP);
      updateMediaSessionMeta(title, body);
      if (ctx.appState.watchPrefs.notifyOnRestDone && getNotifyStatus() === 'granted' && delayMs <= 300000) {
        const tag = 'fitcraft-rest-' + alertId;
        scheduleSwWatchNotification('rest', alertId, delayMs + 400, title, body, tag).then(function (ok) {
          if (rt.pendingRestAlertId === alertId && ok) rt.pendingRestAlertSwSent = true;
        });
      }
    }
  }

  function onRestTimerFinished(ctx) {
    const alertId = rt.pendingRestAlertId;
    const endAt = rt.pendingRestAlertEndAt;
    const swSent = rt.pendingRestAlertSwSent;
    rt.pendingRestAlertId = '';
    rt.pendingRestAlertEndAt = 0;
    rt.pendingRestAlertSwSent = false;
    rt.lastPreCueAlertId = '';
    if (alertId || swSent) cancelSwWatchNotification('rest');
    if (ctx && ctx.appState) {
      ensureWatchState(ctx.appState);
      const wp = ctx.appState.watchPrefs;
      const modeLbl = (ctx.uiState && ctx.uiState.timer && ctx.uiState.timer.modeLabel) || '';
      const isStretch = modeLbl.indexOf('拉伸') !== -1 || modeLbl.indexOf('热身') !== -1;
      const brief = isStretch ? '可换边或进入下一动作' : getNextSetBrief(ctx.appState.activeWorkout, ctx.EXERCISE_MAP);
      const finTitle = isStretch ? '🧘 拉伸/热身计时结束' : '⏱ 组间休息结束 · 开下一组';
      const hrNote = rt.connected && rt.currentBpm > 0 ? (' · 当前心率 ' + rt.currentBpm + ' bpm') : '';
      const dedupKey = alertId || (endAt ? ('end-' + endAt) : '');
      if (wp.ttsVoiceEnabled && (!dedupKey || !rt.ttsFiredAlertIds[dedupKey])) {
        if (dedupKey) rt.ttsFiredAlertIds[dedupKey] = true;
        speakCoachVoice(isStretch ? '拉伸计时结束，可换边或进入下一动作' : ('休息结束，' + brief));
      }
      if (wp.webhook && wp.webhook.enabled && wp.webhook.tokenOrUrl && (!dedupKey || !rt.webhookFiredAlertIds[dedupKey])) {
        if (dedupKey) rt.webhookFiredAlertIds[dedupKey] = true;
        sendWebhookPush(finTitle, brief + hrNote, wp.webhook);
      }
      updateMediaSessionMeta(finTitle, brief);
    }
    if (alertId && (rt.swFiredAlertIds[alertId] || (swSent && endAt > 0 && Date.now() - endAt >= 1500))) {
      return;
    }
    if (!ctx || !ctx.appState) return;
    ensureWatchState(ctx.appState);
    if (!ctx.appState.watchPrefs.notifyOnRestDone) return;
    const tag = 'fitcraft-rest-' + (alertId || (Date.now() + '-' + (++notifyTagSeq)));
    const modeLbl = (ctx.uiState && ctx.uiState.timer && ctx.uiState.timer.modeLabel) || '';
    if (modeLbl.indexOf('拉伸') !== -1 || modeLbl.indexOf('热身') !== -1) {
      sendWatchNotification('🧘 拉伸/热身计时结束', '可换边或进入下一动作', { tag: tag });
      return;
    }
    const brief = getNextSetBrief(ctx.appState.activeWorkout, ctx.EXERCISE_MAP);
    const hrNote = rt.connected && rt.currentBpm > 0 ? (' · 当前心率 ' + rt.currentBpm + ' bpm') : '';
    sendWatchNotification('⏱ 组间休息结束 · 开下一组', brief + hrNote, { tag: tag });
  }

  function handleIncomingBeat(bpm, rrMs, ctx) {
    const now = Date.now();
    const prevTs = rt.lastBeatAt || now;
    const dtSec = clamp((now - prevTs) / 1000, 0, 5);
    const bVal = Math.round(bpm);
    rt.currentBpm = bVal;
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
      rt.samples.push({ ts: now, bpm: bVal });
      rt.sampleSum += bVal;
      if (bVal > rt.sampleMax) rt.sampleMax = bVal;
      if (bVal < rt.sampleMin) rt.sampleMin = bVal;
      if (rt.samples.length > 7200) {
        const dropped = rt.samples.shift();
        rt.sampleSum = Math.max(0, rt.sampleSum - (dropped ? dropped.bpm : 0));
      }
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
            sendWatchNotification('💚 心率就绪 (' + rt.currentBpm + ' bpm)', brief, { tag: makeUniqueTag('fitcraft-hr') });
          }
        }
      }
    }

    syncLiveDOM(ctx);
  }

  function clearReconnectTimer() {
    if (rt.reconnectTimer) {
      clearTimeout(rt.reconnectTimer);
      rt.reconnectTimer = null;
    }
  }

  function detachDeviceListeners() {
    if (rt.hrChar && rt.onHrValueChanged) {
      try { rt.hrChar.removeEventListener('characteristicvaluechanged', rt.onHrValueChanged); } catch (e) {}
    }
    rt.onHrValueChanged = null;
    if (rt.device && rt.onGattDisconnected) {
      try { rt.device.removeEventListener('gattserverdisconnected', rt.onGattDisconnected); } catch (e) {}
    }
    rt.onGattDisconnected = null;
  }

  function disconnectWatch(ctx, silent) {
    rt.connectSeq++;
    rt.manualDisconnect = true;
    clearReconnectTimer();
    if (rt.simTimer) {
      clearInterval(rt.simTimer);
      rt.simTimer = null;
    }
    const oldChar = rt.hrChar;
    const oldDevice = rt.device;
    // Update flags BEFORE disconnecting to prevent synchronous gattserverdisconnected double-toast
    rt.connected = false;
    rt.connecting = false;
    rt.simulated = false;
    rt.contactLost = false;
    rt.batteryPct = null;
    rt.currentBpm = 0;
    rt.lastBeatAt = 0;
    detachDeviceListeners();
    rt.hrChar = null;
    rt.device = null;
    rt.server = null;
    if (oldChar) {
      try { oldChar.stopNotifications().catch(function () {}); } catch (e) {}
    }
    if (oldDevice && oldDevice.gatt && oldDevice.gatt.connected) {
      try { oldDevice.gatt.disconnect(); } catch (e) {}
    }
    syncLiveDOM(ctx);
    refreshModalIfOpen(ctx);
    if (!silent && ctx && ctx.showToast) ctx.showToast('已断开手表心率连接');
  }

  function attachGattServer(device, seq, ctx, mode) {
    return device.gatt.connect().then(function (server) {
      if (seq !== rt.connectSeq) {
        try { if (device.gatt && device.gatt.connected) device.gatt.disconnect(); } catch (e) {}
        return false;
      }
      rt.server = server;
      // Optional battery level
      server.getPrimaryService(BATTERY_SERVICE_UUID).then(function (bSvc) {
        return bSvc.getCharacteristic(BATTERY_LEVEL_UUID);
      }).then(function (bChar) {
        return bChar.readValue();
      }).then(function (dv) {
        if (seq === rt.connectSeq && dv && dv.byteLength >= 1) {
          rt.batteryPct = dv.getUint8(0);
          syncLiveDOM(rt.boundCtx || ctx);
          refreshModalIfOpen(rt.boundCtx || ctx);
        }
      }).catch(function () {});
      return server.getPrimaryService(HR_SERVICE_UUID).catch(function () {
        const probe = (typeof server.getPrimaryServices === 'function')
          ? server.getPrimaryServices().catch(function () { return []; })
          : Promise.resolve([]);
        return probe.then(function (svcs) {
          const uuids = Array.isArray(svcs)
            ? svcs.slice(0, 6).map(function (s) { return shortUuidLabel(s && s.uuid); }).filter(Boolean)
            : [];
          rt.lastScanResult = {
            mode: mode || 'filtered',
            deviceName: rt.deviceName,
            status: 'missing_hr_service',
            servicesFound: uuids,
            advice: '已成功连上该蓝牙设备（证明手机浏览器蓝牙权限正常），但它当前未广播标准心率服务 (0x180D)。原因：手表处于普通连接模式，尚未在手表端开启「心率广播」。',
            ts: Date.now()
          };
          const e = new Error('已连上「' + rt.deviceName + '」，但未检测到标准心率广播(0x180D)（检测到 ' + uuids.length + ' 个其它服务）。请先在 OPPO Watch X2 开启「心率广播」后再试。');
          e.isMissingHrService = true;
          throw e;
        });
      });
    }).then(function (hrSvc) {
      if (seq !== rt.connectSeq || !hrSvc) return false;
      return hrSvc.getCharacteristic(HR_MEASUREMENT_UUID);
    }).then(function (hrChar) {
      if (seq !== rt.connectSeq || !hrChar) return false;
      rt.hrChar = hrChar;
      rt.onHrValueChanged = function (ev) {
        if (seq !== rt.connectSeq) return;
        const parsed = parseHeartRateMeasurement(ev.target && ev.target.value);
        if (parsed) {
          rt.contactLost = Boolean(parsed.contactSupported && !parsed.contactDetected);
          handleIncomingBeat(parsed.bpm, parsed.rrMs, rt.boundCtx || ctx);
        }
      };
      hrChar.addEventListener('characteristicvaluechanged', rt.onHrValueChanged);
      return hrChar.startNotifications();
    }).then(function (started) {
      if (seq !== rt.connectSeq || started === false) return false;
      rt.connected = true;
      rt.connecting = false;
      rt.simulated = false;
      rt.reconnectAttempts = 0;
      rt.lastError = '';
      rt.lastScanResult = {
        mode: mode || 'filtered',
        deviceName: rt.deviceName,
        status: 'connected',
        servicesFound: ['0x180d'],
        advice: '',
        ts: Date.now()
      };
      recordKnownDevice(device);
      if (ctx && ctx.appState) {
        ensureWatchState(ctx.appState);
        ctx.appState.watchPrefs.lastDeviceName = rt.deviceName;
        if (ctx.persistState) ctx.persistState();
      }
      syncLiveDOM(rt.boundCtx || ctx);
      refreshModalIfOpen(rt.boundCtx || ctx);
      if (ctx && ctx.showToast) ctx.showToast('⌚ 已直连「' + rt.deviceName + '」实时心率！');
      return true;
    }).catch(function (err) {
      if (seq !== rt.connectSeq) return false;
      if (err && err.isMissingHrService) {
        try { if (device.gatt && device.gatt.connected) device.gatt.disconnect(); } catch (e) {}
      }
      rt.connecting = false;
      rt.connected = false;
      let msg;
      if (err && err.isMissingHrService) {
        msg = err.message;
      } else if (err && err.name === 'NotFoundError') {
        msg = '未选择设备（若列表为空请检查安卓定位与 Chrome「附近设备」权限；若能看到其它设备但无手表，请先在 OPPO Watch X2 开启「心率广播」）';
        rt.lastScanResult = {
          mode: mode || 'filtered',
          deviceName: '',
          status: 'not_found',
          servicesFound: [],
          advice: '若扫描列表 0 个设备：请打开安卓定位(GPS)并在 Chrome 权限中开启「附近设备 + 位置信息」。若能看到周围设备但看不到手表：说明手表连着欢太健康且未开启「心率广播」，或需使用「蓝牙诊断扫描」查看「未知设备」。',
          ts: Date.now()
        };
      } else {
        msg = '连接失败：' + ((err && err.message) || '请检查手机蓝牙与定位权限');
        rt.lastScanResult = {
          mode: mode || 'filtered',
          deviceName: rt.deviceName || '',
          status: 'gatt_error',
          servicesFound: [],
          advice: '连接被中断或拒绝。若手机同时连着欢太健康/OPPO健康，部分固件可能限制同手机双路 BLE 连接；可重试一次或先在欢太健康确认手表状态，也可直接使用「表盘震动提醒 + 抬腕记心率」。',
          ts: Date.now()
        };
      }
      rt.lastError = msg;
      syncLiveDOM(rt.boundCtx || ctx);
      refreshModalIfOpen(rt.boundCtx || ctx);
      if (ctx && ctx.showToast) ctx.showToast(msg);
      return false;
    });
  }

  function bindDeviceAndAttach(device, seq, ctx, mode) {
    detachDeviceListeners();
    rt.device = device;
    rt.deviceName = device.name || 'OPPO Watch / 未知蓝牙设备';
    rt.onGattDisconnected = function () {
      if (seq !== rt.connectSeq || rt.manualDisconnect) return;
      rt.connected = false;
      rt.currentBpm = 0;
      syncLiveDOM(rt.boundCtx || ctx);
      refreshModalIfOpen(rt.boundCtx || ctx);
      if (rt.reconnectAttempts < 3 && rt.device) {
        const delays = [2000, 5000, 10000];
        const delay = delays[rt.reconnectAttempts++];
        clearReconnectTimer();
        if (ctx && ctx.showToast) ctx.showToast('手表蓝牙暂时断开，' + Math.round(delay / 1000) + ' 秒后自动重连 (' + rt.reconnectAttempts + '/3)…');
        rt.reconnectTimer = setTimeout(function () {
          if (seq !== rt.connectSeq || rt.manualDisconnect || !rt.device) return;
          rt.connecting = true;
          syncLiveDOM(rt.boundCtx || ctx);
          attachGattServer(rt.device, seq, rt.boundCtx || ctx, mode);
        }, delay);
      } else if (ctx && ctx.showToast) {
        ctx.showToast('手表蓝牙心率连接已断开');
      }
    };
    device.addEventListener('gattserverdisconnected', rt.onGattDisconnected);
    return attachGattServer(device, seq, ctx, mode);
  }

  function connectBleWatch(ctx, opts) {
    const o = opts || {};
    const acceptAll = Boolean(o.acceptAll);
    const mode = acceptAll ? 'all' : 'filtered';
    rt.boundCtx = ctx;
    rt.lastError = '';
    const diag = diagnoseBleEnvironment();
    if (!diag.ok) {
      rt.lastError = diag.blocker;
      rt.lastScanResult = {
        mode: mode,
        deviceName: '',
        status: 'env_blocked',
        servicesFound: [],
        advice: diag.blocker,
        ts: Date.now()
      };
      refreshModalIfOpen(ctx);
      if (ctx && ctx.showToast) ctx.showToast(diag.blocker);
      return Promise.resolve(false);
    }
    if (rt.connected || rt.simTimer) disconnectWatch(ctx, true);
    const seq = ++rt.connectSeq;
    rt.manualDisconnect = false;
    rt.reconnectAttempts = 0;
    rt.connecting = true;
    syncLiveDOM(ctx);
    refreshModalIfOpen(ctx);

    const hrOnly = Boolean(o.hrOnly);
    const reqOpts = acceptAll
      ? {
          acceptAllDevices: true,
          optionalServices: [HR_SERVICE_UUID, BATTERY_SERVICE_UUID, DEVICE_INFO_SERVICE_UUID]
        }
      : (hrOnly
        ? {
            filters: [{ services: [HR_SERVICE_UUID] }],
            optionalServices: [HR_SERVICE_UUID, BATTERY_SERVICE_UUID, DEVICE_INFO_SERVICE_UUID]
          }
        : {
            filters: [
              { services: [HR_SERVICE_UUID] },
              { namePrefix: 'OPPO' },
              { namePrefix: 'Watch' },
              { namePrefix: 'OnePlus' },
              { namePrefix: 'OWW' }
            ],
            optionalServices: [HR_SERVICE_UUID, BATTERY_SERVICE_UUID, DEVICE_INFO_SERVICE_UUID]
          });

    return navigator.bluetooth.requestDevice(reqOpts).then(function (device) {
      if (seq !== rt.connectSeq) return false;
      return bindDeviceAndAttach(device, seq, ctx, mode);
    }).catch(function (err) {
      if (seq !== rt.connectSeq) return false;
      rt.connecting = false;
      rt.connected = false;
      let msg;
      if (err && err.name === 'NotFoundError') {
        msg = '未选择设备（若列表为空请检查安卓定位与 Chrome「附近设备」权限；若能看到其它设备但无手表，请先在 OPPO Watch X2 开启「心率广播」）';
        rt.lastScanResult = {
          mode: mode,
          deviceName: '',
          status: 'not_found',
          servicesFound: [],
          advice: '若扫描列表 0 个设备：请打开安卓定位(GPS)并在 Chrome 权限中开启「附近设备 + 位置信息」。若能看到周围设备但看不到手表：说明手表连着欢太健康且未开启「心率广播」，或需使用「蓝牙诊断扫描」查看「未知设备」。',
          ts: Date.now()
        };
      } else {
        msg = '连接失败：' + ((err && err.message) || '请检查手机蓝牙与定位权限');
        rt.lastScanResult = {
          mode: mode,
          deviceName: '',
          status: 'gatt_error',
          servicesFound: [],
          advice: '浏览器调用蓝牙扫描失败，请确认系统蓝牙已开启、页面位于 HTTPS 环境且未被省电策略限制。',
          ts: Date.now()
        };
      }
      rt.lastError = msg;
      syncLiveDOM(rt.boundCtx || ctx);
      refreshModalIfOpen(rt.boundCtx || ctx);
      if (ctx && ctx.showToast) ctx.showToast(msg);
      return false;
    });
  }

  function reconnectKnownDevice(deviceId, ctx) {
    rt.boundCtx = ctx;
    rt.lastError = '';
    const dev = rt.knownDevices.find(function (d) { return d && d.id === deviceId; }) || rt.knownDevices[0];
    if (!dev || !dev.gatt) {
      if (ctx && ctx.showToast) ctx.showToast('未找到已授权设备记录，请重新点击搜索连接');
      return Promise.resolve(false);
    }
    if (rt.connected || rt.simTimer) disconnectWatch(ctx, true);
    const seq = ++rt.connectSeq;
    rt.manualDisconnect = false;
    rt.reconnectAttempts = 0;
    rt.connecting = true;
    syncLiveDOM(ctx);
    refreshModalIfOpen(ctx);
    return bindDeviceAndAttach(dev, seq, ctx, 'known');
  }

  function startSimulatedStream(ctx) {
    rt.boundCtx = ctx;
    if (rt.connected || rt.simTimer) disconnectWatch(ctx, true);
    rt.manualDisconnect = false;
    rt.connected = true;
    rt.connecting = false;
    rt.simulated = true;
    rt.contactLost = false;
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
    if (ctx && ctx.showToast) ctx.showToast('已开启 OPPO Watch X2 模拟心率流（仅用于演示，不覆盖真实热量）');
  }

  // ==================================================================
  // 6. Session Summary & Mini SVG Sparkline
  // ==================================================================
  function summarizeSessionForWorkout(profile, durationMin, appState) {
    if (!rt.samples.length) return null;
    let sum = 0, max = 0, min = 999, realBleCount = 0;
    for (let i = 0; i < rt.samples.length; i++) {
      const s = rt.samples[i];
      const b = s.bpm;
      sum += b;
      if (b > max) max = b;
      if (b < min) min = b;
      if (!s.manual) realBleCount++;
    }
    const avgHr = Math.round(sum / rt.samples.length);
    const recSpanMin = rt.samples.length >= 2 ? (rt.samples[rt.samples.length - 1].ts - rt.samples[0].ts) / 60000 : 0;
    const rawDur = Number(durationMin) || 15;
    const effHrMin = Math.min(rawDur, recSpanMin >= 5 ? Math.max(15, Math.round(recSpanMin + 5)) : Math.min(rawDur, 180));
    const keytelKcal = computeKeytelKcal(
      profile && profile.gender,
      profile && profile.weight,
      profile && profile.age,
      avgHr,
      effHrMin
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
      isSimulated: Boolean(rt.simulated),
      isManualOnly: Boolean(!rt.simulated && rt.samples.length > 0 && realBleCount === 0),
      useHrKcal: Boolean(!rt.simulated && wp.useHrKcal && realBleCount >= 10 && keytelKcal > 0),
      sparkline: spark
    };
  }

  function renderHrSparklineSvg(bpmList, color) {
    const pts = (bpmList || []).slice(-36);
    if (pts.length < 2) return '<span class="fs-12 text-muted">等待更多心率采样…</span>';
    const W = 160, H = 34, pad = 3;
    let rawLo = pts[0], rawHi = pts[0];
    for (let i = 1; i < pts.length; i++) {
      if (pts[i] < rawLo) rawLo = pts[i];
      if (pts[i] > rawHi) rawHi = pts[i];
    }
    const lo = rawLo - 4;
    const hi = rawHi + 4;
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
  // 7. Live Header Pill, Manual Wrist-HR Fallback & Active Workout Strip
  // ==================================================================
  function logManualHeartRate(bpm, ctx) {
    const bVal = Math.round(Number(bpm));
    if (!isFinite(bVal) || bVal < 40 || bVal > 220) {
      if (ctx && ctx.showToast) ctx.showToast('请输入合理心率值（40–220 bpm）');
      return false;
    }
    const now = Date.now();
    rt.currentBpm = bVal;
    rt.lastBeatAt = now;
    const appState = ctx && ctx.appState;
    if (appState) ensureWatchState(appState);
    if (appState && appState.activeWorkout) {
      rt.samples.push({ ts: now, bpm: bVal, manual: true });
      rt.sampleSum += bVal;
      if (bVal > rt.sampleMax) rt.sampleMax = bVal;
      if (bVal < rt.sampleMin) rt.sampleMin = bVal;
      if (rt.samples.length > 7200) {
        const dropped = rt.samples.shift();
        rt.sampleSum = Math.max(0, rt.sampleSum - (dropped ? dropped.bpm : 0));
      }
    }
    rt.showManualHrBox = false;
    refreshLiveStrip(ctx);
    syncLiveDOM(ctx);
    if (ctx && ctx.showToast) {
      const maxHr = getMaxHr(appState && appState.profile && appState.profile.age);
      const restHr = getRestingHr(appState);
      const readyTarget = getReadyHrTarget(maxHr, restHr, (appState && appState.watchPrefs && appState.watchPrefs.hrReadyPct) || 65);
      const z = getHrZone(bVal, maxHr, restHr);
      ctx.showToast('已速记心率 ' + bVal + ' bpm · ' + z.name + (bVal <= readyTarget ? '（💚 已在就绪区）' : ('（恢复目标 ≤' + readyTarget + '）')));
    }
    return true;
  }

  function getStripLiveMeta(avgHr, maxSample) {
    const parts = [rt.deviceName || 'OPPO Watch X2'];
    if (avgHr > 0) parts.push('均 ' + avgHr + ' / 峰 ' + maxSample + ' bpm');
    if (rt.currentHrvMs > 0) parts.push('HRV ' + rt.currentHrvMs + ' ms');
    if (rt.contactLost) parts.push('⚠️ 未紧贴手腕');
    else if (rt.connected && !rt.simulated && rt.lastBeatAt > 0 && Date.now() - rt.lastBeatAt > 12000) parts.push('⚠️ 信号暂中断');
    return parts.join(' · ');
  }

  function renderLiveWorkoutStripInner(ctx) {
    const appState = ctx && ctx.appState;
    if (!appState) return '';
    ensureWatchState(appState);
    const maxHr = getMaxHr(appState.profile && appState.profile.age);
    const restHr = getRestingHr(appState);
    const readyTarget = getReadyHrTarget(maxHr, restHr, appState.watchPrefs.hrReadyPct);
    const z = rt.currentBpm > 0 ? getHrZone(rt.currentBpm, maxHr, restHr) : null;
    const avgHr = rt.samples.length ? Math.round(rt.sampleSum / rt.samples.length) : 0;
    const maxSample = rt.sampleMax || 0;
    const isReady = rt.currentBpm > 0 && rt.currentBpm <= readyTarget;

    if (!rt.connected) {
      const wp = appState.watchPrefs || {};
      const coexist = wp.coexistMode !== false;
      const notifyReady = getNotifyStatus() === 'granted';
      const hasManual = rt.samples.length > 0;
      const modeNote = coexist
        ? ('🤝 OPPO健康共存' + (wp.ttsVoiceEnabled ? ' · 🎧 语音开' : '') + (notifyReady ? ' · 🔔 通知已开' : ''))
        : (notifyReady ? '🔔 表盘提醒已就绪' : '表盘震动提醒可用 · 蓝牙未连');
      const summaryHtml = hasManual
        ? ('<div class="flex flex-wrap items-center gap-1">' +
             '<strong>⌚ ' + (rt.currentBpm || avgHr) + ' bpm</strong>' +
             (z ? '<span class="badge" style="background:' + z.color + ';color:#fff;border:none;">' + esc(z.name) + '</span>' : '') +
             '<span class="badge badge-primary">抬腕速记</span>' +
             '<span class="text-muted tabular">均 ' + avgHr + ' / 峰 ' + maxSample + ' bpm（' + rt.samples.length + '次）</span>' +
           '</div>')
        : ('<strong>⌚ OPPO Watch X2</strong>' +
           '<span class="text-muted"> · ' + modeNote + '</span>');
      const manualBoxHtml = rt.showManualHrBox
        ? ('<div class="watch-manual-row">' +
             '<span class="fs-12 text-muted">看一眼手表速记：</span>' +
             [110, 125, 140, 155, 170].map(function (v) {
               return '<button type="button" class="btn btn-xs btn-secondary" data-watch-manual-bpm="' + v + '">' + v + '</button>';
             }).join('') +
             '<input type="number" id="input-watch-manual-bpm" min="40" max="220" class="input input-sm" placeholder="bpm" style="width:74px;"/>' +
             '<button type="button" class="btn btn-xs btn-primary" id="btn-watch-manual-hr-save">记录</button>' +
           '</div>')
        : '';
      return (
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="fs-12" style="min-width:0;">' + summaryHtml + '</div>' +
          '<div class="flex flex-wrap gap-1">' +
            '<button type="button" class="btn btn-xs btn-primary" id="btn-watch-toggle-manual-hr">❤️ 抬腕记心率</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-watch-strip-open" data-open-watch-bridge="live">' + (coexist ? '🔔 提醒/语音' : '排查 / 联动') + '</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-watch-quick-connect">' + (coexist ? '📡 0x180D心率带' : '📡 连蓝牙心率') + '</button>' +
          '</div>' +
        '</div>' +
        manualBoxHtml
      );
    }

    const recentBpms = rt.samples.slice(-36).map(function (s) { return s.bpm; });
    return (
      '<div class="flex flex-wrap items-center justify-between gap-2">' +
        '<div class="flex items-center gap-3" style="min-width:0;">' +
          '<div id="watch-strip-bpm-wrap" class="watch-bpm-badge" style="color:' + (z ? z.color : 'var(--primary)') + ';">' +
            '<span class="watch-heart-pulse">❤️</span>' +
            '<span id="watch-strip-bpm" class="fs-24 fw-700 tabular">' + (rt.currentBpm || '--') + '</span>' +
            '<span class="fs-11 text-muted">bpm</span>' +
          '</div>' +
          '<div class="fs-12" style="min-width:0;">' +
            '<div class="flex flex-wrap items-center gap-1">' +
              '<span id="watch-strip-zone" class="badge" style="background:' + (z ? z.color : 'var(--primary)') + ';color:#fff;border:none;">' + (z ? esc(z.name) : '采样中') + '</span>' +
              '<span id="watch-strip-ready" class="badge ' + (isReady ? 'badge-success' : 'badge-warning') + '">' + (isReady ? ('💚 就绪 ≤' + readyTarget) : ('恢复目标 ≤' + readyTarget)) + '</span>' +
              (rt.batteryPct !== null ? '<span class="badge">🔋 ' + rt.batteryPct + '%</span>' : '') +
            '</div>' +
            '<div id="watch-strip-meta" class="text-muted tabular mt-1">' + esc(getStripLiveMeta(avgHr, maxSample)) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="flex items-center gap-2">' +
          '<div id="watch-strip-spark" class="watch-spark-wrap">' + renderHrSparklineSvg(recentBpms, z && z.color) + '</div>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-watch-strip-open" data-open-watch-bridge="live">⌚ 面板</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderLiveWorkoutStrip(ctx) {
    const appState = ctx && ctx.appState;
    if (!appState) return '';
    ensureWatchState(appState);
    const maxHr = getMaxHr(appState.profile && appState.profile.age);
    const restHr = getRestingHr(appState);
    const z = rt.currentBpm > 0 ? getHrZone(rt.currentBpm, maxHr, restHr) : null;
    const styleAttr = rt.connected ? (' style="border-color:' + (z ? z.color : 'var(--primary)') + ';"') : '';
    return (
      '<div id="watch-live-strip" data-connected="' + String(rt.connected) + '" class="watch-live-strip' + (rt.connected ? ' connected' : '') + ' mb-3"' + styleAttr + '>' +
        renderLiveWorkoutStripInner(ctx) +
      '</div>'
    );
  }

  function refreshLiveStrip(ctx) {
    const strip = typeof document !== 'undefined' ? document.getElementById('watch-live-strip') : null;
    if (!strip || !ctx || !ctx.appState) return;
    strip.setAttribute('data-connected', String(rt.connected));
    strip.classList.toggle('connected', rt.connected);
    if (rt.connected) {
      const maxHr = getMaxHr(ctx.appState.profile && ctx.appState.profile.age);
      const restHr = getRestingHr(ctx.appState);
      const z = rt.currentBpm > 0 ? getHrZone(rt.currentBpm, maxHr, restHr) : null;
      strip.style.borderColor = z ? z.color : 'var(--primary)';
    } else {
      strip.style.borderColor = '';
    }
    strip.innerHTML = renderLiveWorkoutStripInner(ctx);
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
        : (rt.connecting ? '连接中…' : '⌚ 手表');
    }
    const strip = typeof document !== 'undefined' ? document.getElementById('watch-live-strip') : null;
    if (strip && ctx && ctx.appState) {
      if (strip.getAttribute('data-connected') !== String(rt.connected)) {
        refreshLiveStrip(ctx);
      } else if (rt.connected) {
        ensureWatchState(ctx.appState);
        const maxHr = getMaxHr(ctx.appState.profile && ctx.appState.profile.age);
        const restHr = getRestingHr(ctx.appState);
        const readyTarget = getReadyHrTarget(maxHr, restHr, ctx.appState.watchPrefs.hrReadyPct);
        const z = rt.currentBpm > 0 ? getHrZone(rt.currentBpm, maxHr, restHr) : null;
        const avgHr = rt.samples.length ? Math.round(rt.sampleSum / rt.samples.length) : 0;
        const isReady = rt.currentBpm > 0 && rt.currentBpm <= readyTarget;
        const accent = z ? z.color : 'var(--primary)';
        strip.style.borderColor = accent;
        const bpmWrap = document.getElementById('watch-strip-bpm-wrap');
        if (bpmWrap) bpmWrap.style.color = accent;
        const bpmEl = document.getElementById('watch-strip-bpm');
        if (bpmEl) bpmEl.textContent = String(rt.currentBpm || '--');
        const zoneEl = document.getElementById('watch-strip-zone');
        if (zoneEl) { zoneEl.textContent = z ? z.name : '采样中'; zoneEl.style.background = accent; }
        const readyEl = document.getElementById('watch-strip-ready');
        if (readyEl) {
          readyEl.className = 'badge ' + (isReady ? 'badge-success' : 'badge-warning');
          readyEl.textContent = isReady ? ('💚 就绪 ≤' + readyTarget) : ('恢复目标 ≤' + readyTarget);
        }
        const metaEl = document.getElementById('watch-strip-meta');
        if (metaEl) metaEl.textContent = getStripLiveMeta(avgHr, rt.sampleMax || 0);
        const sparkEl = document.getElementById('watch-strip-spark');
        if (sparkEl) sparkEl.innerHTML = renderHrSparklineSvg(rt.samples.slice(-36).map(function (s) { return s.bpm; }), z && z.color);
      }
    }
    const modalLive = typeof document !== 'undefined' ? document.getElementById('watch-modal-live-readout') : null;
    if (modalLive && ctx && ctx.appState) {
      const maxHr = getMaxHr(ctx.appState.profile && ctx.appState.profile.age);
      const restHr = getRestingHr(ctx.appState);
      const z = rt.currentBpm > 0 ? getHrZone(rt.currentBpm, maxHr, restHr) : null;
      const warnTag = rt.contactLost
        ? '<span class="badge badge-warning">⚠️ 未紧贴手腕</span>'
        : ((rt.connected && !rt.simulated && rt.lastBeatAt > 0 && Date.now() - rt.lastBeatAt > 12000) ? '<span class="badge badge-warning">⚠️ 信号暂中断</span>' : '');
      modalLive.innerHTML =
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<div class="fs-12 text-muted">' + (rt.connected ? ('已连接：' + esc(rt.deviceName) + (rt.batteryPct !== null ? (' · 电量 ' + rt.batteryPct + '%') : '')) : '当前未连接蓝牙心率设备') + '</div>' +
            '<div class="flex flex-wrap items-baseline gap-2 mt-1">' +
              '<span class="fs-24 fw-700 tabular" style="color:' + (z ? z.color : 'var(--foreground)') + ';">' + (rt.currentBpm > 0 ? (rt.currentBpm + ' bpm') : '-- bpm') + '</span>' +
              (z ? '<span class="badge" style="background:' + z.color + ';color:#fff;border:none;">' + esc(z.name) + ' (' + z.hrrPct + '% HRR)</span>' : '') +
              (rt.currentHrvMs > 0 ? '<span class="badge badge-primary">HRV ' + rt.currentHrvMs + ' ms</span>' : '') +
              warnTag +
            '</div>' +
          '</div>' +
          '<div>' + renderHrSparklineSvg(rt.samples.slice(-36).map(function (s) { return s.bpm; }), z && z.color) + '</div>' +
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
    const todaySleep = (appState.sleepLogs || []).find(function (s) { return s.date === today; });
    const maxHr = getMaxHr(appState.profile && appState.profile.age);
    const restHr = getRestingHr(appState);
    const readyTarget = getReadyHrTarget(maxHr, restHr, wp.hrReadyPct);
    const z = rt.currentBpm > 0 ? getHrZone(rt.currentBpm, maxHr, restHr) : null;
    const diag = diagnoseBleEnvironment();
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
      let actionBtnsHtml = '';
      const bleConnectLabel = wp.coexistMode
        ? '📡 连标准心率广播 / 心率带 (0x180D)'
        : '📡 搜索连接 OPPO Watch X2 (BLE)';
      if (!rt.connected) {
        actionBtnsHtml =
          '<button type="button" class="btn btn-sm btn-primary" id="btn-watch-ble-connect"' + (rt.connecting ? ' disabled' : '') + '>' + (rt.connecting ? '⏳ 正在扫描蓝牙设备…' : bleConnectLabel) + '</button>' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-watch-ble-connect-all"' + (rt.connecting ? ' disabled' : '') + '>🔍 蓝牙诊断扫描（含未知设备）</button>' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-watch-sim-start">🧪 模拟心率流体验</button>';
      } else if (rt.simulated) {
        actionBtnsHtml =
          '<button type="button" class="btn btn-sm btn-primary" id="btn-watch-ble-connect">' + (wp.coexistMode ? '📡 切换连 0x180D 心率带' : '📡 切换连接真实手表 (BLE)') + '</button>' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-watch-sim-stop">⏹ 停止模拟心率流</button>';
      } else {
        actionBtnsHtml =
          '<button type="button" class="btn btn-sm btn-danger" id="btn-watch-ble-disconnect">断开实时心率</button>';
      }

      const knownBtnsHtml = (!rt.connected && rt.knownDevices.length > 0)
        ? ('<div class="flex flex-wrap items-center gap-1">' +
             '<span class="fs-12 text-muted">已授权设备：</span>' +
             rt.knownDevices.map(function (dev) {
               const dLabel = esc(dev.name || '已授权蓝牙设备');
               return '<button type="button" class="btn btn-xs btn-secondary" data-watch-known-id="' + esc(dev.id || '') + '"' + (rt.connecting ? ' disabled' : '') + '>🔁 重连 ' + dLabel + '</button>';
             }).join('') +
           '</div>')
        : '';

      const adapterTxt = diag.availability === true ? '可用' : (diag.availability === false ? '未开或受限' : '待测');
      const envPillsHtml =
        '<div class="watch-env-pills fs-11">' +
          '<span class="badge ' + (diag.isSecure ? 'badge-success' : 'badge-warning') + '">' + (diag.isSecure ? '✅ HTTPS' : '❌ 非HTTPS') + '</span>' +
          '<span class="badge">' + esc(diag.browserLabel) + '</span>' +
          '<span class="badge ' + (diag.hasBle ? 'badge-success' : 'badge-warning') + '">' + (diag.hasBle ? '✅ BLE API' : '❌ 无BLE API') + '</span>' +
          '<span class="badge ' + (diag.availability === false ? 'badge-warning' : '') + '">适配器：' + adapterTxt + '</span>' +
        '</div>';

      const scan = rt.lastScanResult;
      const showDiagBox = Boolean(rt.lastError || (scan && scan.status !== 'connected'));
      let diagBoxHtml = '';
      if (showDiagBox) {
        const svcTxt = scan && Array.isArray(scan.servicesFound) && scan.servicesFound.length > 0
          ? ('已识别服务 (' + scan.servicesFound.length + ')：' + scan.servicesFound.join(', '))
          : (scan && scan.status === 'missing_hr_service' ? '已识别服务：0 个（未暴露 0x180D）' : '');
        diagBoxHtml =
          '<div class="watch-diag-box fs-12">' +
            (rt.lastError ? '<div class="fw-600" style="color:var(--error);">⚠️ ' + esc(rt.lastError) + '</div>' : '') +
            (scan && scan.status !== 'connected'
              ? '<div class="text-muted mt-1">诊断状态：<code>' + esc(scan.status) + '</code>' +
                (scan.deviceName ? (' · 设备：' + esc(scan.deviceName)) : '') +
                (svcTxt ? (' · ' + esc(svcTxt)) : '') +
                (scan.advice ? ('<div class="mt-1">' + esc(scan.advice) + '</div>') : '') +
                '</div>'
              : '') +
          '</div>';
      }

      const openTroubleshoot = Boolean(showDiagBox);
      const troubleshootHtml =
        '<details class="watch-troubleshoot fs-12"' + (openTroubleshoot ? ' open' : '') + '>' +
          '<summary class="fw-600" style="cursor:pointer;">❓ 搜不到 OPPO Watch X2？排除『手机已连手表』的 3 步排查</summary>' +
          '<ol style="margin:8px 0 0 0;padding-left:18px;line-height:1.6;" class="text-muted">' +
            '<li><strong>为什么「手机连着手表」会搜不到（且单独断开也没用）：</strong>手机连着欢太健康/OPPO健康时走私有通道且停止 BLE 对外广播；Chrome Web Bluetooth 只扫主动广播的 BLE 外设，不会列出系统已配对设备。而且就算断开手机连接，手表默认也不会发标准心率服务(<code>0x180D</code>)。</li>' +
            '<li><strong>必须在手表端开启「心率广播」：</strong>在 OPPO Watch X2 打开系统「心率广播」（或全智能手表安装 BLE 心率广播工具如 <em>Heart for Bluetooth</em>）。注意：部分广播使用随机 MAC 会显示为 <strong>「未知设备」</strong>，点上方「蓝牙诊断扫描」尝试连接它。</li>' +
            '<li><strong>10 秒区分是「手表未广播」还是「安卓权限拦截」：</strong>点「蓝牙诊断扫描（含未知设备）」——若列表 <strong>0 个设备（连周围耳机/电视都没有）</strong>，请打开手机下拉栏 <strong>位置信息(GPS)</strong> 并在「设置→应用管理→Chrome→权限」开启 <strong>附近设备 + 位置信息</strong>；若能看到周边设备但看不到手表或连上报错，则说明手表未发 <code>0x180D</code> 或同手机欢太健康通道互斥（可改用上方 <strong>表盘震动提醒 + 训练页「抬腕记心率」+ FIT 导入</strong>）。</li>' +
          '</ol>' +
        '</details>';

      const lockBtnTxt = rt.delayedTestLeftSec > 0
        ? ('⏳ ' + rt.delayedTestLeftSec + '秒后推送，请立刻锁屏…')
        : '🔒 5秒后测试（点完立刻锁屏）';
      const lockBtnShort = rt.delayedTestLeftSec > 0
        ? ('⏳ ' + rt.delayedTestLeftSec + 's 锁屏…')
        : '🔒 5秒锁屏测';
      const hasVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
      const isStandalone = (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        (typeof navigator !== 'undefined' && Boolean(navigator.standalone));
      const swStateTxt = rt.swStatus.supportsSchedule === true
        ? ('已就绪(' + esc(rt.swStatus.version || WATCH_BRIDGE_VERSION) + ')')
        : (rt.swStatus.outdated ? '旧版待刷新' : '待检测');
      const notifyEnvHtml =
        '<div class="watch-env-pills fs-11">' +
          '<span class="badge">版本 ' + esc(WATCH_BRIDGE_VERSION) + '</span>' +
          '<span class="badge ' + (notifyPerm === 'granted' ? 'badge-success' : 'badge-warning') + '">通知权限: ' + esc(notifyPerm) + '</span>' +
          '<span class="badge ' + (rt.swStatus.outdated ? 'badge-warning' : (rt.swStatus.supportsSchedule === true ? 'badge-success' : '')) + '">后台SW: ' + swStateTxt + '</span>' +
          '<span class="badge ' + (hasVibrate ? 'badge-success' : 'badge-warning') + '">手机震动API: ' + (hasVibrate ? '支持' : '不支持') + '</span>' +
          '<span class="badge">运行形态: ' + esc(isStandalone ? '桌面PWA(FitCraft)' : diag.browserLabel) + '</span>' +
        '</div>' +
        (rt.swStatus.outdated
          ? '<div class="watch-diag-box fs-12 mt-1">⚠️ 检测到浏览器仍在运行旧版后台服务（<code>' + esc(rt.swStatus.version || '旧版') + '</code>），旧版无法在锁屏时定时唤醒通知（已自动启用页面定时兜底）。<div class="mt-1"><button type="button" class="btn btn-xs btn-primary" id="btn-watch-force-update-sw">🔄 立即更新后台服务并刷新</button></div></div>'
          : '');
      const vibDiag = rt.lastVibrateResult;
      const vibrateDiagHtml = vibDiag
        ? ('<div class="fs-12 pt-1" style="color:' + (vibDiag.ok ? 'var(--primary)' : 'var(--error)') + ';">' +
            (vibDiag.ok
              ? '📳 浏览器已向手机马达发出震动指令。若手机仍没震，请关闭静音/勿扰并检查系统「触感与提示音 / 振动」总开关。'
              : (vibDiag.supported ? '❌ 震动指令被浏览器拦截（请直接点击按钮重试）。' : '❌ 当前浏览器不支持网页震动 API（navigator.vibrate）。')) +
          '</div>')
        : '';
      const nDiag = rt.lastNotifyDiag;
      let notifyDiagHtml = '';
      if (rt.delayedTestLeftSec > 0) {
        notifyDiagHtml = '<div class="fs-12 text-primary pt-1">⏳ 已预约 ' + rt.delayedTestLeftSec + ' 秒后推送，<strong>' + (rt.swStatus.outdated ? '因 SW 仍是旧版，测试期间请先保持页面打开' : '请立刻按电源键锁屏') + '</strong>观察手机与手表是否震动！</div>';
      } else if (nDiag) {
        const chLabel = nDiag.channel === 'sw'
          ? ('SW ' + esc(nDiag.swState || 'active'))
          : (nDiag.channel === 'sw-scheduled' ? 'SW 后台定时' : (nDiag.channel === 'ctor' ? '页面直弹' : esc(nDiag.channel)));
        const qTxt = nDiag.visibleInQueue === true ? ' · 队列可见' : (nDiag.visibleInQueue === false ? ' · 队列为空' : '');
        notifyDiagHtml = nDiag.ok
          ? ('<div class="fs-12 pt-1" style="color:var(--primary);">✅ 已投递至系统通知接口（' + chLabel + qTxt + '）。<strong>请拉下手机顶部通知栏看有没有收到：</strong>没有＝ColorOS 关闭了 Chrome/FitCraft 通知或静音了「网站/Sites」渠道；有但手表不震＝OPPO 健康未开亮屏推送或未勾选对应 App。</div>')
          : ('<div class="fs-12 pt-1" style="color:var(--error);">❌ 浏览器未能发出通知（' + esc(nDiag.error || '权限或后台服务未就绪') + '）。</div>');
      }
      const openNotifyHelp = Boolean(nDiag || vibDiag || rt.delayedTestLeftSec > 0 || rt.swStatus.outdated);
      const notifyTroubleshootHtml =
        '<details class="watch-troubleshoot fs-12" id="watch-notify-troubleshoot"' + (openNotifyHelp ? ' open' : '') + '>' +
          '<summary class="fw-600" style="cursor:pointer;">❓ 手机震了但手表不震 / 手机手表都没震？4 步排查</summary>' +
          '<ol style="margin:8px 0 0 0;padding-left:18px;line-height:1.6;" class="text-muted">' +
            '<li><strong>先用「📳 测手机马达」+「🔔 立即发系统通知」定位断在哪一环：</strong>若连手机马达都不震，检查静音/勿扰/系统振动开关；若通知栏里没弹 FitCraft，去 ColorOS <strong>设置 → 通知与状态栏 → 通知管理 → Chrome / Edge / FitCraft</strong>，打开 <strong>「允许通知」</strong>，再点进 <strong>「网站 / Sites」</strong> 打开 <strong>「横幅」与「振动」</strong>、关闭 <strong>「静默通知」</strong>（Android 8+ 静音渠道不会震动也不推手表）。</li>' +
            '<li><strong>头号原因：OPPO 健康默认「手机亮屏时不推手表」：</strong>先确认上面能收到系统通知，再点 <strong>「🔒 5秒后测试（点完立刻锁屏）」</strong> 后马上息屏测一次！想亮屏也震，请去 <strong>OPPO 健康（欢太健康）→ 设备 → 消息通知</strong> 开启 <strong>「手机亮屏使用时推送通知」</strong>。</li>' +
            '<li><strong>桌面安装版（PWA）应用名可能是 <code>FitCraft</code> 而非 <code>Chrome</code>：</strong>在 <strong>OPPO 健康 → 设备 → 消息通知 → 同步手机通知</strong> 里，把 <strong>Chrome（或 Edge）</strong> 和 <strong>FitCraft</strong> 两个都打开！</li>' +
            '<li><strong>检查 OPPO 健康权限与手表勿扰：</strong>手机系统设置确认 <strong>OPPO 健康</strong> 拥有 <strong>「通知使用权」</strong> 且允许后台运行；手表下滑快捷栏确认未开启 <strong>勿扰 / 睡眠 / 影院模式</strong>。</li>' +
          '</ol>' +
        '</details>';

      const whCfg = wp.webhook || { enabled: false, provider: 'pushplus', tokenOrUrl: '' };
      const ttsDiag = rt.lastTtsResult;
      const ttsDiagHtml = ttsDiag
        ? ('<div class="fs-12 pt-1" style="color:' + (ttsDiag.ok ? 'var(--primary)' : 'var(--error)') + ';">' +
            (ttsDiag.ok ? ('🎧 语音教练已触发播报：「' + esc(ttsDiag.text || '') + '」') : ('❌ ' + esc(ttsDiag.error || '语音播报不可用'))) +
          '</div>')
        : '';
      const whDiag = rt.lastWebhookResult;
      const whDiagHtml = whDiag
        ? ('<div class="fs-12 pt-1" style="color:' + (whDiag.ok ? 'var(--primary)' : 'var(--error)') + ';">' +
            (whDiag.ok ? ('✅ 推送已发出' + (whDiag.note ? ('（' + esc(whDiag.note) + '）') : '，请留意微信/手机通知！')) : ('❌ 推送失败：' + esc(whDiag.error || '请检查 Token 或网络'))) +
          '</div>')
        : '';

      const readyNowCard =
        '<div class="card" style="background:var(--secondary);padding:10px 12px;">' +
          '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
            '<div class="fw-600 fs-13">🤝 OPPO 健康共存模式（推荐 · 防蓝牙抢占）</div>' +
            '<label class="flex items-center gap-1 fs-12" style="cursor:pointer;">' +
              '<input type="checkbox" id="watch-chk-coexist"' + (wp.coexistMode ? ' checked' : '') + '/>' +
              '<span>开启共存</span>' +
            '</label>' +
          '</div>' +
          '<div class="fs-12 text-muted mb-2" style="line-height:1.5;">保持 OPPO 健康独占连接手表主蓝牙，避免断开后表盘通知中断；网页蓝牙按钮自动收紧为<strong>仅扫标准 <code>0x180D</code> 心率广播 / 独立心率带</strong>。</div>' +
          '<div class="space-y-1 fs-12">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<span>🔔 <strong>表盘震动提醒</strong> · ' + (notifyPerm === 'granted' ? '<span class="text-primary">通知已授权</span>' : '未授权通知') + '</span>' +
              '<div class="flex flex-wrap gap-1">' +
                (notifyPerm !== 'granted'
                  ? '<button type="button" class="btn btn-xs btn-primary" id="btn-watch-ready-req-notify">开启通知</button>'
                  : '<button type="button" class="btn btn-xs btn-secondary" id="btn-watch-ready-test-notify">立即测试</button>') +
                '<button type="button" class="btn btn-xs btn-primary" id="btn-watch-ready-lock-notify">' + lockBtnShort + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<span>🩺 <strong>60秒体检联动</strong> · 静息心率/HRV/血氧自动调配重</span>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-watch-tab="import">去录入</button>' +
            '</div>' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<span>📂 <strong>FIT / TCX 导入</strong> · 运动结束后一键同步记录</span>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-watch-tab="import">去导入</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      return (
        '<div class="space-y-3" id="watch-bridge-modal-root">' +
          tabsHtml +
          readyNowCard +
          '<div class="card" style="background:var(--secondary);padding:12px;" id="watch-modal-live-readout">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<div>' +
                '<div class="fs-12 text-muted">' + (rt.connected ? ('已连接：' + esc(rt.deviceName) + (rt.batteryPct !== null ? (' · 电量 ' + rt.batteryPct + '%') : '')) : '当前未连接蓝牙心率设备（支持 OPPO Watch X2 心率广播及任意 BLE 心率带）') + '</div>' +
                '<div class="flex flex-wrap items-baseline gap-2 mt-1">' +
                  '<span class="fs-24 fw-700 tabular" style="color:' + (z ? z.color : 'var(--foreground)') + ';">' + (rt.currentBpm > 0 ? (rt.currentBpm + ' bpm') : '-- bpm') + '</span>' +
                  (z ? '<span class="badge" style="background:' + z.color + ';color:#fff;border:none;">' + esc(z.name) + ' (' + z.hrrPct + '% HRR)</span>' : '') +
                  (rt.currentHrvMs > 0 ? '<span class="badge badge-primary">HRV ' + rt.currentHrvMs + ' ms</span>' : '') +
                '</div>' +
              '</div>' +
              '<div>' + renderHrSparklineSvg(rt.samples.slice(-36).map(function (s) { return s.bpm; }), z && z.color) + '</div>' +
            '</div>' +
          '</div>' +

          envPillsHtml +
          (!diag.ok && !rt.lastError ? '<div class="watch-diag-box fs-12" style="color:var(--error);">⚠️ ' + esc(diag.blocker) + '</div>' : '') +
          knownBtnsHtml +
          '<div class="flex flex-wrap gap-2">' + actionBtnsHtml + '</div>' +
          diagBoxHtml +
          troubleshootHtml +

          '<div class="card" style="padding:12px;">' +
            '<div class="fw-600 fs-13 mb-2">🔔 组间休息 & 🎧 耳机语音教练 & ⌚ 手表震动提醒</div>' +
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
                '<span>🎧 蓝牙耳机语音教练（结束播报下一组动作与配重）</span>' +
                '<input type="checkbox" id="watch-chk-tts"' + (wp.ttsVoiceEnabled ? ' checked' : '') + '/>' +
              '</label>' +
              '<label class="flex items-center justify-between gap-2" style="cursor:pointer;">' +
                '<span>⏱ 倒计时剩 5 秒语音预提醒</span>' +
                '<input type="checkbox" id="watch-chk-tts-precue"' + (wp.ttsPreCue ? ' checked' : '') + '/>' +
              '</label>' +
              '<label class="flex items-center justify-between gap-2" style="cursor:pointer;">' +
                '<span>训练保存时优先用实测心率（Keytel 公式）算热量</span>' +
                '<input type="checkbox" id="watch-chk-hr-kcal"' + (wp.useHrKcal ? ' checked' : '') + '/>' +
              '</label>' +
              '<div class="pt-1">' +
                '<div class="flex justify-between fs-12 mb-1"><span>心率就绪阈值（Karvonen 储备心率）</span><strong id="watch-ready-pct-label" class="tabular text-primary">' + wp.hrReadyPct + '% HRR（≤ ' + readyTarget + ' bpm）</strong></div>' +
                '<input type="range" id="watch-range-ready-pct" min="50" max="80" step="5" value="' + wp.hrReadyPct + '" style="width:100%;accent-color:var(--primary);"/>' +
              '</div>' +
              notifyEnvHtml +
              '<div class="flex flex-wrap items-center gap-2 pt-1">' +
                (notifyPerm !== 'granted'
                  ? '<button type="button" class="btn btn-xs btn-primary" id="btn-watch-req-notify">🔓 开启浏览器通知权限</button>'
                  : '<span class="badge badge-success">✅ 浏览器通知已授权</span>') +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-watch-test-tts">🔊 试听语音教练</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-watch-test-vibrate">📳 测手机马达</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-watch-test-notify">🔔 立即发系统通知</button>' +
                '<button type="button" class="btn btn-xs btn-primary" id="btn-watch-test-lock-notify">' + lockBtnTxt + '</button>' +
              '</div>' +
              ttsDiagHtml +
              vibrateDiagHtml +
              notifyDiagHtml +
              notifyTroubleshootHtml +
              '<details class="watch-troubleshoot fs-12" id="watch-webhook-panel"' + (whCfg.enabled || whDiag ? ' open' : '') + '>' +
                '<summary class="fw-600" style="cursor:pointer;">💬 可选：微信 / Webhook 推送桥接（借微信白名单震手表）</summary>' +
                '<div class="space-y-2 mt-2">' +
                  '<div class="text-muted" style="line-height:1.5;">如果手机系统拦截浏览器通知转发，可填写 <strong>PushPlus / Server酱 / Bark</strong> 或自定义 Webhook；休息结束将直接推送到微信/手机并触发 OPPO Watch X2 震动。</div>' +
                  '<label class="flex items-center justify-between gap-2" style="cursor:pointer;">' +
                    '<span>启用休息结束 Webhook 推送</span>' +
                    '<input type="checkbox" id="watch-chk-webhook"' + (whCfg.enabled ? ' checked' : '') + '/>' +
                  '</label>' +
                  '<div class="grid grid-2" style="gap:8px;">' +
                    '<select id="watch-webhook-provider" class="select input-sm">' +
                      '<option value="pushplus"' + (whCfg.provider === 'pushplus' ? ' selected' : '') + '>PushPlus（微信推送）</option>' +
                      '<option value="serverchan"' + (whCfg.provider === 'serverchan' ? ' selected' : '') + '>Server酱（微信推送）</option>' +
                      '<option value="bark"' + (whCfg.provider === 'bark' ? ' selected' : '') + '>Bark（Key 或 URL）</option>' +
                      '<option value="custom_post"' + (whCfg.provider === 'custom_post' ? ' selected' : '') + '>自定义 POST Webhook</option>' +
                      '<option value="custom_get"' + (whCfg.provider === 'custom_get' ? ' selected' : '') + '>自定义 GET Webhook</option>' +
                    '</select>' +
                    '<input type="password" id="watch-webhook-key" class="input input-sm" placeholder="填入 Token 或 https:// URL" value="' + esc(whCfg.tokenOrUrl || '') + '"/>' +
                  '</div>' +
                  '<div class="flex flex-wrap items-center gap-2">' +
                    '<button type="button" class="btn btn-xs btn-secondary" id="btn-watch-test-webhook">📤 发送测试推送</button>' +
                  '</div>' +
                  whDiagHtml +
                '</div>' +
              '</details>' +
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
              '<div class="form-group"><label class="form-label" for="watch-ci-sleep">昨晚睡眠 (小时)</label><input id="watch-ci-sleep" type="number" step="0.1" min="1" max="16" class="input input-sm" placeholder="如 7.5" value="' + esc(todaySleep && todaySleep.durationHours ? todaySleep.durationHours : '') + '"/></div>' +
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
          '<div class="fw-700 mb-1">① 训练中 BLE 实时心率直连（排除「手机已连手表」误区）</div>' +
          '<ol style="margin:0;padding-left:18px;" class="text-muted">' +
            '<li><strong>先理解为什么搜不到：</strong>手机已连着欢太健康/OPPO健康时，手表走私有通道且不对外发送 BLE 心率广播；Chrome Web Bluetooth <strong>不会列出系统已配对设备</strong>。仅断开手机蓝牙也没有用——必须在手表端开启「心率广播」。</li>' +
            '<li><strong>开启手表心率广播：</strong>在 OPPO Watch X2 上打开系统「心率广播」；若当前版本暂未自带，可在手表端（全智能安卓底座）安装标准 BLE 心率广播工具（如 <em>Heart for Bluetooth</em>）并保持开启。部分广播使用随机 MAC，在「蓝牙诊断扫描」里会显示为 <strong>「未知设备」</strong>。</li>' +
            '<li><strong>安卓权限自检：</strong>使用 <strong>Chrome 或 Edge</strong> 打开 FitCraft（HTTPS）→ 点「蓝牙诊断扫描（含未知设备）」。若列表为 <strong>0 个设备</strong>，请打开手机 <strong>位置信息(GPS)</strong> 并赋予 Chrome「附近设备 + 位置信息」权限；若连上提示缺少 <code>0x180D</code>，即代表手机权限正常、只需开启手表心率广播（若同手机通道互斥，可用 <strong>表盘震动提醒 + 训练页「抬腕记心率」</strong>）。</li>' +
            '<li><strong>兼容设备：</strong>同时兼容任意标准 BLE <code>0x180D</code> 心率带/臂带（迈金、高驰、佳明、Polar、迪卡侬等）。</li>' +
          '</ol>' +
        '</div>' +
        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="fw-700 mb-1">② 组间倒计时 & 心率就绪震动推到手表表盘（零门槛必开！）</div>' +
          '<ol style="margin:0;padding-left:18px;" class="text-muted">' +
            '<li><strong>允许通知 + 勿静音渠道：</strong>在「实时心率 & 手表提醒」页开启浏览器通知权限；在手机 <strong>设置 → 应用管理 → Chrome（或 Edge / FitCraft）→ 通知管理 → 网站/Sites</strong> 确认开启响铃震动与横幅、关闭「静默通知」。</li>' +
            '<li><strong>OPPO 健康双勾选 + 亮屏推送：</strong>打开 <strong>欢太健康 / OPPO 健康 App → 设备 → OPPO Watch X2 → 消息通知</strong>，把 <strong>Chrome / Edge</strong> 和桌面安装的 <strong>FitCraft</strong> 都打开；并开启 <strong>「手机亮屏使用时推送通知」</strong>（关闭「仅在手机息屏时推送」）。</li>' +
            '<li><strong>先测「🔒 5秒后测试（点完立刻锁屏）」：</strong>点完马上按电源键锁屏，确认手机息屏时手表立刻震动。训练期间组间倒计时已支持后台 Service Worker 定时推送，锁屏放兜里也能收到下一组目标重量×次数！</li>' +
            '<li><strong>确认手表未开勿扰：</strong>手表下滑快捷栏确认未开启勿扰 / 睡眠 / 影院模式，且 OPPO 健康拥有手机「通知使用权」与后台运行权限。</li>' +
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
    bindSwMessageListener();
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
    refreshBleDiagnostics(ctx);
    probeSwVersion(ctx);
  }

  function updateReadyPctLabel(ctx) {
    if (typeof document === 'undefined' || !ctx || !ctx.appState) return;
    const lbl = document.getElementById('watch-ready-pct-label');
    if (!lbl) return;
    ensureWatchState(ctx.appState);
    const maxHr = getMaxHr(ctx.appState.profile && ctx.appState.profile.age);
    const restHr = getRestingHr(ctx.appState);
    const pct = ctx.appState.watchPrefs.hrReadyPct;
    const tgt = getReadyHrTarget(maxHr, restHr, pct);
    lbl.textContent = pct + '% HRR（≤ ' + tgt + ' bpm）';
  }

  // ==================================================================
  // 9. Event Delegation (Click, Input & Change)
  // ==================================================================
  function handleClick(target, ctx) {
    if (!target || !ctx) return false;
    const id = target.id || '';
    if (id === 'btn-watch-bridge' || id === 'btn-watch-drawer-open' || id === 'btn-watch-strip-open' || target.hasAttribute('data-open-watch-bridge')) {
      openWatchModal(ctx, target.getAttribute('data-open-watch-bridge') || 'live');
      return true;
    }
    if (id === 'btn-watch-quick-connect') {
      ensureWatchState(ctx.appState);
      const hrOnly = Boolean(ctx.appState.watchPrefs && ctx.appState.watchPrefs.coexistMode);
      const diag = diagnoseBleEnvironment();
      if (!diag.ok) {
        openWatchModal(ctx, 'live');
        if (ctx.showToast) ctx.showToast(diag.blocker);
      } else {
        connectBleWatch(ctx, { acceptAll: false, hrOnly: hrOnly }).then(function (ok) {
          if (!ok) openWatchModal(ctx, 'live');
        });
      }
      return true;
    }
    if (id === 'btn-watch-toggle-manual-hr') {
      rt.showManualHrBox = !rt.showManualHrBox;
      refreshLiveStrip(ctx);
      return true;
    }
    if (target.hasAttribute('data-watch-manual-bpm')) {
      logManualHeartRate(Number(target.getAttribute('data-watch-manual-bpm')), ctx);
      return true;
    }
    if (id === 'btn-watch-manual-hr-save') {
      const el = typeof document !== 'undefined' ? document.getElementById('input-watch-manual-bpm') : null;
      logManualHeartRate(el ? el.value : '', ctx);
      return true;
    }
    if (target.hasAttribute('data-watch-known-id')) {
      reconnectKnownDevice(target.getAttribute('data-watch-known-id'), ctx);
      return true;
    }
    if (target.hasAttribute('data-watch-tab')) {
      rt.modalTab = target.getAttribute('data-watch-tab') || 'live';
      refreshModalIfOpen(ctx);
      return true;
    }
    if (id === 'btn-watch-ble-connect') {
      ensureWatchState(ctx.appState);
      connectBleWatch(ctx, { acceptAll: false, hrOnly: Boolean(ctx.appState.watchPrefs && ctx.appState.watchPrefs.coexistMode) });
      return true;
    }
    if (id === 'btn-watch-ble-connect-all') {
      connectBleWatch(ctx, { acceptAll: true });
      return true;
    }
    if (id === 'btn-watch-ble-disconnect' || id === 'btn-watch-sim-stop') {
      disconnectWatch(ctx, false);
      return true;
    }
    if (id === 'btn-watch-sim-start') {
      startSimulatedStream(ctx);
      return true;
    }
    if (id === 'btn-watch-req-notify' || id === 'btn-watch-ready-req-notify') {
      requestNotificationPermission(ctx);
      return true;
    }
    if (id === 'btn-watch-test-tts') {
      const brief = getNextSetBrief(ctx.appState && ctx.appState.activeWorkout, ctx.EXERCISE_MAP);
      speakCoachVoice('耳机语音教练已就绪。休息结束，' + brief).then(function (ok) {
        if (rt.modalTab === 'live') refreshModalIfOpen(ctx);
        if (ctx && ctx.showToast) ctx.showToast(ok ? '已触发语音教练试听，请检查手机/耳机媒体音量' : '当前浏览器不支持 SpeechSynthesis 语音播报');
      });
      return true;
    }
    if (id === 'btn-watch-test-webhook') {
      ensureWatchState(ctx.appState);
      const provEl = typeof document !== 'undefined' ? document.getElementById('watch-webhook-provider') : null;
      const keyEl = typeof document !== 'undefined' ? document.getElementById('watch-webhook-key') : null;
      const wh = ctx.appState.watchPrefs.webhook;
      if (provEl) wh.provider = provEl.value || 'pushplus';
      if (keyEl) wh.tokenOrUrl = String(keyEl.value || '').trim();
      if (ctx.persistState) ctx.persistState();
      const brief = getNextSetBrief(ctx.appState && ctx.appState.activeWorkout, ctx.EXERCISE_MAP);
      sendWebhookPush('⌚ FitCraft 测试提醒', '推送通道已打通！' + brief, wh).then(function (ok) {
        if (rt.modalTab === 'live') refreshModalIfOpen(ctx);
        if (ctx && ctx.showToast) ctx.showToast(ok ? '测试推送已发出，请留意微信/手机与手表震动' : ('推送失败：' + ((rt.lastWebhookResult && rt.lastWebhookResult.error) || '请检查配置')));
      });
      return true;
    }
    if (id === 'btn-watch-test-vibrate') {
      testPhoneVibration(ctx);
      return true;
    }
    if (id === 'btn-watch-force-update-sw') {
      forceUpdateSw(ctx);
      return true;
    }
    if (id === 'btn-watch-test-lock-notify' || id === 'btn-watch-ready-lock-notify') {
      scheduleDelayedWatchTest(ctx, 5);
      return true;
    }
    if (id === 'btn-watch-test-notify' || id === 'btn-watch-ready-test-notify') {
      const sendTest = function () {
        const brief = getNextSetBrief(ctx.appState && ctx.appState.activeWorkout, ctx.EXERCISE_MAP);
        sendWatchNotification('⌚ FitCraft ↔ OPPO Watch X2 测试', '连接成功！' + brief, { tag: makeUniqueTag('fitcraft-test') }).then(function (ok) {
          if (rt.modalTab === 'live') refreshModalIfOpen(ctx);
          if (ctx.showToast) ctx.showToast(ok ? '已投递到手机通知栏！若手机震但手表不震，请点「5秒锁屏测」并看 4 步排查' : '通知发送失败：请先刷新页面激活后台服务并允许浏览器通知');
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
      const gv = function (elId) { const el = document.getElementById(elId); return el ? String(el.value || '').trim() : ''; };
      const rhrRaw = gv('watch-ci-rhr');
      const hrvRaw = gv('watch-ci-hrv');
      const spo2Raw = gv('watch-ci-spo2');
      const tempRaw = gv('watch-ci-temp');
      const stepsRaw = gv('watch-ci-steps');
      const sleepRaw = gv('watch-ci-sleep');

      if (!rhrRaw && !hrvRaw && !spo2Raw && !stepsRaw && !sleepRaw && tempRaw === '') {
        if (ctx.showToast) ctx.showToast('请至少填写一项 60 秒体检指标');
        return true;
      }

      const checkRange = function (raw, lo, hi, label) {
        if (raw === '') return null;
        const v = Number(raw);
        if (!isFinite(v) || v < lo || v > hi) {
          if (ctx.showToast) ctx.showToast('数值超出合理范围：' + label + '需 ' + lo + '–' + hi);
          return undefined;
        }
        return v;
      };
      const rhr = checkRange(rhrRaw, 35, 120, '静息心率 (bpm) ');
      if (rhr === undefined) return true;
      const hrv = checkRange(hrvRaw, 10, 200, 'HRV 变异性 (ms) ');
      if (hrv === undefined) return true;
      const spo2 = checkRange(spo2Raw, 80, 100, '血氧 SpO2 (%) ');
      if (spo2 === undefined) return true;
      const temp = checkRange(tempRaw, -3, 3, '腕温偏差 (°C) ');
      if (temp === undefined) return true;
      const steps = checkRange(stepsRaw, 0, 100000, '今日步数 ');
      if (steps === undefined) return true;
      const sleepHrs = checkRange(sleepRaw, 1, 16, '昨晚睡眠 (小时) ');
      if (sleepHrs === undefined) return true;

      appState.habits = appState.habits || {};
      const h = appState.habits[today] = Object.assign({ steps: 0, waterMl: 0, mobilityDone: false }, appState.habits[today] || {});
      if (rhr !== null) h.restingHr = Math.round(rhr);
      if (hrv !== null) h.hrvMs = Math.round(hrv);
      if (spo2 !== null) h.spo2 = Math.round(spo2);
      if (temp !== null) h.wristTempDelta = round1(temp);
      if (steps !== null) h.steps = Math.round(steps);
      h.watchUpdatedAt = Date.now();

      if (sleepHrs !== null) {
        appState.sleepLogs = appState.sleepLogs || [];
        const existIdx = appState.sleepLogs.findIndex(function (s) { return s.date === today; });
        const slObj = {
          id: existIdx >= 0 ? appState.sleepLogs[existIdx].id : ('sl_w_' + Date.now()),
          date: today,
          bedtime: existIdx >= 0 ? appState.sleepLogs[existIdx].bedtime : '23:15',
          wakeTime: existIdx >= 0 ? appState.sleepLogs[existIdx].wakeTime : '07:00',
          durationHours: round1(sleepHrs),
          quality: sleepHrs >= 7.5 ? 4 : (sleepHrs >= 6.5 ? 3 : 2),
          energy: (hrv !== null && hrv >= 55) ? 4 : 3,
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
      const sig = [pr.format, pr.date, pr.sport, pr.durationMin, pr.calories, pr.distanceKm, pr.avgHr].join('|');
      if ((appState.workouts || []).some(function (w) { return w && w.watchFileSig === sig; })) {
        if (ctx.showToast) ctx.showToast('该条手表运动记录已导入过，无需重复导入');
        rt.pendingFileRecord = null;
        refreshModalIfOpen(ctx);
        return true;
      }
      const profile = appState.profile || {};
      const kcal = pr.calories > 0
        ? pr.calories
        : (pr.avgHr > 0 ? computeKeytelKcal(profile.gender, profile.weight, profile.age, pr.avgHr, pr.durationMin) : Math.round(pr.durationMin * 7));
      const intKey = pr.avgHr >= 150 ? 'vigorous' : (pr.avgHr >= 125 ? 'moderate' : 'light');
      const intLabelMap = { light: '轻松休闲', moderate: '中等对抗 / 常规', vigorous: '高强度竞技 / 冲刺' };
      const meta = mapSportToCardioMeta(pr.sport, pr.avgHr);
      const newW = {
        id: 'w_watch_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
        watchFileSig: sig,
        type: 'cardio',
        date: pr.date,
        title: '⌚ ' + pr.sport + '（OPPO Watch X2 ' + pr.format + '）',
        durationMin: pr.durationMin,
        caloriesBurned: kcal,
        exercises: [],
        cardio: [{
          id: 'cw_' + Date.now(),
          sportId: pr.cardioKey || meta.sportId,
          category: pr.cardioCategory || meta.category,
          name: pr.sport,
          minutes: pr.durationMin,
          intensity: intKey,
          intensityLabel: intLabelMap[intKey],
          kcal: kcal,
          avgHr: pr.avgHr || 0,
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
      const cBefore = (global.FitCraftCultivation && global.FitCraftCultivation.computeSummary) ? global.FitCraftCultivation.computeSummary(appState) : null;
      appState.workouts.push(newW);
      const cSuffix = (global.FitCraftCultivation && global.FitCraftCultivation.formatImportToastSuffix) ? global.FitCraftCultivation.formatImportToastSuffix(cBefore, appState, newW.id) : '';
      rt.pendingFileRecord = null;
      rt.fileError = '';
      if (ctx.persistState) ctx.persistState();
      if (ctx.closeModal) ctx.closeModal();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('⌚ 已导入「' + pr.sport + '」（' + pr.durationMin + '分钟 · -' + kcal + ' kcal）' + cSuffix);
      return true;
    }
    return false;
  }

  function handleInput(target, ctx) {
    if (!target || !ctx || !ctx.appState) return false;
    if (target.id === 'watch-range-ready-pct') {
      ensureWatchState(ctx.appState);
      ctx.appState.watchPrefs.hrReadyPct = clamp(Math.round(Number(target.value) || 65), 50, 80);
      updateReadyPctLabel(ctx);
      syncLiveDOM(ctx);
      return true;
    }
    if (target.id === 'watch-webhook-key') {
      ensureWatchState(ctx.appState);
      ctx.appState.watchPrefs.webhook.tokenOrUrl = String(target.value || '').trim();
      return true;
    }
    return false;
  }

  function handleChange(target, ctx) {
    if (!target || !ctx || !ctx.appState) return false;
    const id = target.id || '';
    if (id === 'watch-chk-notify-rest' || id === 'watch-chk-notify-hr' || id === 'watch-chk-hr-kcal' || id === 'watch-range-ready-pct' ||
        id === 'watch-chk-coexist' || id === 'watch-chk-tts' || id === 'watch-chk-tts-precue' || id === 'watch-chk-webhook' ||
        id === 'watch-webhook-provider' || id === 'watch-webhook-key') {
      ensureWatchState(ctx.appState);
      const wp = ctx.appState.watchPrefs;
      if (id === 'watch-chk-notify-rest') wp.notifyOnRestDone = Boolean(target.checked);
      else if (id === 'watch-chk-notify-hr') wp.notifyOnHrReady = Boolean(target.checked);
      else if (id === 'watch-chk-hr-kcal') wp.useHrKcal = Boolean(target.checked);
      else if (id === 'watch-range-ready-pct') wp.hrReadyPct = clamp(Math.round(Number(target.value) || 65), 50, 80);
      else if (id === 'watch-chk-coexist') { wp.coexistMode = Boolean(target.checked); refreshModalIfOpen(ctx); refreshLiveStrip(ctx); }
      else if (id === 'watch-chk-tts') { wp.ttsVoiceEnabled = Boolean(target.checked); refreshLiveStrip(ctx); }
      else if (id === 'watch-chk-tts-precue') wp.ttsPreCue = Boolean(target.checked);
      else if (id === 'watch-chk-webhook') wp.webhook.enabled = Boolean(target.checked);
      else if (id === 'watch-webhook-provider') wp.webhook.provider = target.value || 'pushplus';
      else if (id === 'watch-webhook-key') wp.webhook.tokenOrUrl = String(target.value || '').trim();
      if (ctx.persistState) ctx.persistState();
      updateReadyPctLabel(ctx);
      syncLiveDOM(ctx);
      return true;
    }
    if (id === 'input-watch-workout-file' && target.files && target.files[0]) {
      const file = target.files[0];
      if (file.size > 15 * 1024 * 1024) {
        rt.pendingFileRecord = null;
        rt.fileError = '文件超过 15MB 限制，请选择单条运动导出的 .FIT 或 .TCX 文件';
        target.value = '';
        refreshModalIfOpen(ctx);
        return true;
      }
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
      reader.onerror = function () {
        rt.pendingFileRecord = null;
        rt.fileError = '文件读取失败，请重试';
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
    const titleTxt = hrSummary.isManualOnly
      ? ('⌚ 抬腕速记心率复盘（共 ' + hrSummary.sampleCount + ' 次记录，不覆盖公式热量）')
      : ('⌚ ' + esc(hrSummary.deviceName || 'OPPO Watch X2') + ' 心率复盘');
    return (
      '<div class="card" style="background:var(--secondary);padding:12px;">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<div class="fs-12 text-muted">' + titleTxt + '</div>' +
            '<div class="fw-700 fs-14 tabular mt-1">平均 ' + hrSummary.avgHr + ' bpm · 峰值 ' + hrSummary.maxHr + ' bpm' + (hrSummary.avgHrvMs > 0 ? (' · HRV ' + hrSummary.avgHrvMs + ' ms') : '') + '</div>' +
            (hrSummary.isSimulated
              ? '<div class="fs-12 text-muted mt-1">🧪 模拟心率流演示记录（未覆盖真实训练热量）</div>'
              : (hrSummary.isManualOnly
                ? '<div class="fs-12 text-muted mt-1">📝 基于训练中抬腕速记心率统计，已保留公式热量</div>'
                : (hrSummary.useHrKcal ? '<div class="fs-12 text-primary mt-1">✓ 已采用实测心率 Keytel 公式计算本次热量消耗</div>' : ''))) +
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
    mapSportToCardioMeta: mapSportToCardioMeta,
    parseTcxText: parseTcxText,
    parseFitArrayBuffer: parseFitArrayBuffer,
    isBleSupported: isBleSupported,
    diagnoseBleEnvironment: diagnoseBleEnvironment,
    getNotifyStatus: getNotifyStatus,
    getNotificationDiag: function () { return rt.lastNotifyDiag; },
    probeSwVersion: probeSwVersion,
    forceUpdateSw: forceUpdateSw,
    testPhoneVibration: testPhoneVibration,
    sendWatchNotification: sendWatchNotification,
    speakCoachVoice: speakCoachVoice,
    sendWebhookPush: sendWebhookPush,
    scheduleDelayedWatchTest: scheduleDelayedWatchTest,
    onRestTimerTick: onRestTimerTick,
    onRestTimerStarted: onRestTimerStarted,
    onRestTimerPaused: onRestTimerPaused,
    onRestTimerFinished: onRestTimerFinished,
    resetSessionBuffers: resetSessionBuffers,
    snapshotSessionBuffers: snapshotSessionBuffers,
    restoreSessionBuffers: restoreSessionBuffers,
    summarizeSessionForWorkout: summarizeSessionForWorkout,
    connectBleWatch: connectBleWatch,
    reconnectKnownDevice: reconnectKnownDevice,
    logManualHeartRate: logManualHeartRate,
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
    handleInput: handleInput,
    handleChange: handleChange,
    getRuntime: function () { return rt; }
  };
  bindSwMessageListener();
})(typeof window !== 'undefined' ? window : globalThis);
