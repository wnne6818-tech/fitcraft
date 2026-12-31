/* FitCraft Module: Auto Cloud Sync (GitHub Private Gist), Record-Level Merge & Offline QR Generator */
(function (g) {
  'use strict';

  const CLOUD_SYNC_KEY = 'fitcraft_cloud_sync_cfg_v1';
  const CLOUD_SYNC_FILE = 'fitcraft-cloud-sync-v1.json';
  const CLOUD_SYNC_DESC = 'FitCraft 增肌减脂工作台 · 手机与电脑私有云同步';
  const CLOUD_TOKEN_SETUP_URL = 'https://github.com/settings/tokens/new?scopes=gist&description=FitCraft%20Cloud%20Sync';

  function formatSyncTime(ts) {
    if (!ts) return '尚未同步';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '尚未同步';
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return mm + '-' + dd + ' ' + hh + ':' + mi + ':' + ss;
  }

  function encodeBase64Url(str) {
    const bytes = unescape(encodeURIComponent(str));
    return btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeBase64Url(b64) {
    let norm = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
    while (norm.length % 4) norm += '=';
    return decodeURIComponent(escape(atob(norm)));
  }

  // ==================================================================
  // Pure-JS ISO 18004 QR Code Generator (Byte Mode, ECC-L, Ver 1-12)
  // ==================================================================
  const QR_EXP = new Array(512);
  const QR_LOG = new Array(256);
  (function initQrGf() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      QR_EXP[i] = x;
      QR_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) QR_EXP[i] = QR_EXP[i - 255];
    QR_LOG[0] = 0;
  })();

  function qrPolyMul(p, q) {
    const res = new Array(p.length + q.length - 1).fill(0);
    for (let i = 0; i < p.length; i++) {
      for (let j = 0; j < q.length; j++) {
        if (p[i] && q[j]) {
          res[i + j] ^= QR_EXP[QR_LOG[p[i]] + QR_LOG[q[j]]];
        }
      }
    }
    return res;
  }

  function qrRsCompute(data, ecLen) {
    let gen = [1];
    for (let i = 0; i < ecLen; i++) {
      gen = qrPolyMul(gen, [1, QR_EXP[i]]);
    }
    const rem = new Array(ecLen).fill(0);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      rem.shift();
      rem.push(0);
      if (factor !== 0) {
        for (let j = 0; j < ecLen; j++) {
          rem[j] ^= QR_EXP[QR_LOG[gen[j + 1]] + QR_LOG[factor]];
        }
      }
    }
    return rem;
  }

  // [totalCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
  const QR_SPEC_L = [
    null,
    [26, 7, 1, 19, 0, 0],
    [44, 10, 1, 34, 0, 0],
    [70, 15, 1, 55, 0, 0],
    [100, 20, 1, 80, 0, 0],
    [134, 26, 1, 108, 0, 0],
    [172, 18, 2, 68, 0, 0],
    [196, 20, 2, 78, 0, 0],
    [242, 24, 2, 97, 0, 0],
    [292, 30, 2, 116, 0, 0],
    [346, 18, 2, 68, 2, 69],
    [404, 20, 4, 81, 0, 0],
    [466, 24, 2, 92, 2, 93]
  ];

  const QR_ALIGN = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58]
  ];

  function utf8Bytes(str) {
    const encoded = unescape(encodeURIComponent(String(str || '')));
    const out = [];
    for (let i = 0; i < encoded.length; i++) out.push(encoded.charCodeAt(i) & 0xff);
    return out;
  }

  function qrBchVersionBits(ver) {
    let rem = ver << 12;
    const poly = 0x1f25;
    for (let i = 17; i >= 12; i--) {
      if ((rem >> i) & 1) rem ^= poly << (i - 12);
    }
    return (ver << 12) | rem;
  }

  function encodeQrMatrix(text) {
    const bytes = utf8Bytes(text);
    let ver = 0;
    for (let v = 1; v <= 12; v++) {
      const sp = QR_SPEC_L[v];
      const totalData = sp[2] * sp[3] + sp[4] * sp[5];
      const headerBytes = v <= 9 ? 2 : 3;
      if (bytes.length + headerBytes <= totalData) {
        ver = v;
        break;
      }
    }
    if (!ver) return null;

    const sp = QR_SPEC_L[ver];
    const ecPerBlock = sp[1];
    const g1Blocks = sp[2], g1Data = sp[3];
    const g2Blocks = sp[4], g2Data = sp[5];
    const totalData = g1Blocks * g1Data + g2Blocks * g2Data;

    const bits = [];
    const pushBits = function (val, len) {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, ver <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
    const maxDataBits = totalData * 8;
    const termLen = Math.min(4, maxDataBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCodewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCodewords.push(b);
    }
    const padBytes = [0xec, 0x11];
    let pIdx = 0;
    while (dataCodewords.length < totalData) {
      dataCodewords.push(padBytes[pIdx % 2]);
      pIdx++;
    }

    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < g1Blocks; i++) {
      const blk = dataCodewords.slice(offset, offset + g1Data);
      offset += g1Data;
      dataBlocks.push(blk);
      ecBlocks.push(qrRsCompute(blk, ecPerBlock));
    }
    for (let i = 0; i < g2Blocks; i++) {
      const blk = dataCodewords.slice(offset, offset + g2Data);
      offset += g2Data;
      dataBlocks.push(blk);
      ecBlocks.push(qrRsCompute(blk, ecPerBlock));
    }

    const finalBytes = [];
    const maxBlockLen = Math.max(g1Data, g2Data);
    for (let c = 0; c < maxBlockLen; c++) {
      for (let b = 0; b < dataBlocks.length; b++) {
        if (c < dataBlocks[b].length) finalBytes.push(dataBlocks[b][c]);
      }
    }
    for (let c = 0; c < ecPerBlock; c++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        finalBytes.push(ecBlocks[b][c]);
      }
    }

    const finalBits = [];
    for (let i = 0; i < finalBytes.length; i++) {
      for (let j = 7; j >= 0; j--) finalBits.push((finalBytes[i] >> j) & 1);
    }
    const remBits = (ver >= 2 && ver <= 6) ? 7 : 0;
    for (let i = 0; i < remBits; i++) finalBits.push(0);

    const size = ver * 4 + 17;
    const mat = [];
    const reserved = [];
    for (let r = 0; r < size; r++) {
      mat.push(new Array(size).fill(0));
      reserved.push(new Array(size).fill(false));
    }

    const setMod = function (r, c, v, isRes) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      mat[r][c] = v ? 1 : 0;
      if (isRes) reserved[r][c] = true;
    };

    const drawFinder = function (tr, tc) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const rr = tr + dr, cc = tc + dc;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = inOuter && (
            dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
          );
          setMod(rr, cc, dark ? 1 : 0, true);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const centers = QR_ALIGN[ver] || [];
    for (let i = 0; i < centers.length; i++) {
      for (let j = 0; j < centers.length; j++) {
        const cr = centers[i], cc = centers[j];
        if ((i === 0 && j === 0) || (i === 0 && j === centers.length - 1) || (i === centers.length - 1 && j === 0)) {
          continue;
        }
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setMod(cr + dr, cc + dc, dark ? 1 : 0, true);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      const dark = i % 2 === 0 ? 1 : 0;
      if (!reserved[6][i]) setMod(6, i, dark, true);
      if (!reserved[i][6]) setMod(i, 6, dark, true);
    }

    // Dark module
    setMod(size - 8, 8, 1, true);

    // Reserve format info cells
    for (let i = 0; i <= 8; i++) {
      if (!reserved[8][i]) setMod(8, i, 0, true);
      if (!reserved[i][8]) setMod(i, 8, 0, true);
    }
    for (let i = size - 8; i < size; i++) {
      if (!reserved[8][i]) setMod(8, i, 0, true);
    }
    for (let i = size - 7; i < size; i++) {
      if (!reserved[i][8]) setMod(i, 8, 0, true);
    }

    // Version info for Ver >= 7
    if (ver >= 7) {
      const vb = qrBchVersionBits(ver);
      for (let i = 0; i < 18; i++) {
        const bit = (vb >> i) & 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        setMod(r, c, bit, true);
        setMod(c, r, bit, true);
      }
    }

    // Zigzag data placement with Mask 0: (r + c) % 2 === 0
    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? (size - 1 - step) : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!reserved[r][c]) {
            const rawBit = bitIdx < finalBits.length ? finalBits[bitIdx++] : 0;
            const masked = ((r + c) % 2 === 0) ? (rawBit ^ 1) : rawBit;
            mat[r][c] = masked;
          }
        }
      }
      upward = !upward;
    }

    // Format info for ECC-L + Mask 0 = 0x77c4 (15 bits, MSB first)
    const fmt = 0x77c4;
    const fmtBit = function (idx) { return (fmt >> idx) & 1; };
    for (let i = 0; i <= 5; i++) mat[8][i] = fmtBit(14 - i);
    mat[8][7] = fmtBit(8);
    mat[8][8] = fmtBit(7);
    mat[7][8] = fmtBit(6);
    for (let i = 9; i <= 14; i++) mat[14 - i][8] = fmtBit(14 - i);
    for (let i = 0; i <= 6; i++) mat[size - 1 - i][8] = fmtBit(14 - i);
    for (let i = 0; i <= 7; i++) mat[8][size - 8 + i] = fmtBit(7 - i);

    return mat;
  }

  function renderQrCodeSvg(text, displaySize) {
    const px = Number(displaySize) || 168;
    const mat = encodeQrMatrix(text);
    if (!mat) {
      return '<div class="fs-12 text-muted" style="padding:12px;text-align:center;border:1px dashed var(--border);border-radius:8px;">当前配对链接过长（超过二维码容量），请直接点击上方复制按钮。</div>';
    }
    const quiet = 4;
    const n = mat.length + quiet * 2;
    const paths = [];
    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat.length; c++) {
        if (mat[r][c]) {
          paths.push('M' + (c + quiet) + ',' + (r + quiet) + 'h1v1h-1z');
        }
      }
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" width="' + px + '" height="' + px + '" role="img" aria-label="手机扫码配对二维码" style="display:block;shape-rendering:crispEdges;background:#ffffff;border-radius:8px;">' +
        '<rect width="' + n + '" height="' + n + '" fill="#ffffff"/>' +
        '<path d="' + paths.join('') + '" fill="#0f172a"/>' +
      '</svg>'
    );
  }

  // ==================================================================
  // Smart Record-Level Bidirectional Merge (Tombstone-Aware)
  // ==================================================================
  function mergeArrayByKey(localArr, remoteArr, keyFn, deletedMap, localTs, remoteTs) {
    const map = Object.create(null);
    const localList = Array.isArray(localArr) ? localArr : [];
    const remoteList = Array.isArray(remoteArr) ? remoteArr : [];
    const del = deletedMap || {};
    const preferLocal = localTs >= remoteTs;

    const put = function (item, fromLocal) {
      if (!item || typeof item !== 'object') return;
      const key = String(keyFn(item) || '');
      if (!key) return;
      const idStr = item.id ? String(item.id) : '';
      if ((idStr && del[idStr]) || del[key]) return;
      const prev = map[key];
      if (!prev) {
        map[key] = { item: item, fromLocal: fromLocal };
        return;
      }
      const prevTs = Number(prev.item.updatedAt) || (prev.fromLocal ? localTs : remoteTs);
      const curTs = Number(item.updatedAt) || (fromLocal ? localTs : remoteTs);
      if (curTs > prevTs || (curTs === prevTs && fromLocal === preferLocal)) {
        map[key] = { item: item, fromLocal: fromLocal };
      }
    };

    remoteList.forEach(function (it) { put(it, false); });
    localList.forEach(function (it) { put(it, true); });
    return Object.keys(map).map(function (k) { return map[k].item; });
  }

  function mergeStates(localState, remoteState) {
    const loc = localState && typeof localState === 'object' ? localState : {};
    const rem = remoteState && typeof remoteState === 'object' ? remoteState : {};
    const localTs = Number(loc.updatedAt) || 0;
    const remoteTs = Number(rem.updatedAt) || 0;
    const preferLocal = localTs >= remoteTs;
    const newer = preferLocal ? loc : rem;
    const older = preferLocal ? rem : loc;

    // 1. Merge deletion tombstones (keep 30 days)
    const now = Date.now();
    const cutoff = now - 30 * 24 * 3600 * 1000;
    const deletedIds = {};
    [rem.deletedIds, loc.deletedIds].forEach(function (src) {
      if (!src || typeof src !== 'object') return;
      Object.keys(src).forEach(function (id) {
        const ts = Number(src[id]) || now;
        if (ts < cutoff) return;
        if (!deletedIds[id] || ts > deletedIds[id]) deletedIds[id] = ts;
      });
    });

    const byId = function (x) { return x && x.id; };
    const byDate = function (x) { return x && (x.date || x.id); };

    const merged = Object.assign({}, older, newer);
    merged.deletedIds = deletedIds;

    merged.workouts = mergeArrayByKey(loc.workouts, rem.workouts, byId, deletedIds, localTs, remoteTs)
      .sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
    merged.bodyLogs = mergeArrayByKey(loc.bodyLogs, rem.bodyLogs, byDate, deletedIds, localTs, remoteTs)
      .sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
    merged.sleepLogs = mergeArrayByKey(loc.sleepLogs, rem.sleepLogs, byDate, deletedIds, localTs, remoteTs)
      .sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
    merged.postureLogs = mergeArrayByKey(loc.postureLogs, rem.postureLogs, byId, deletedIds, localTs, remoteTs)
      .sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
    if (Array.isArray(loc.localPostureLogs) || Array.isArray(rem.localPostureLogs)) {
      merged.localPostureLogs = mergeArrayByKey(loc.localPostureLogs, rem.localPostureLogs, byId, deletedIds, localTs, remoteTs)
        .sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); });
    }
    if ((loc.airVolleyball && typeof loc.airVolleyball === 'object') || (rem.airVolleyball && typeof rem.airVolleyball === 'object')) {
      const lAv = (loc.airVolleyball && typeof loc.airVolleyball === 'object') ? loc.airVolleyball : {};
      const rAv = (rem.airVolleyball && typeof rem.airVolleyball === 'object') ? rem.airVolleyball : {};
      const lAvTs = Number(lAv.updatedAt) || localTs;
      const rAvTs = Number(rAv.updatedAt) || remoteTs;
      const avLocalNewer = lAvTs > rAvTs || (lAvTs === rAvTs && preferLocal);
      const newerAv = avLocalNewer ? lAv : rAv;
      const olderAv = avLocalNewer ? rAv : lAv;
      const lCm = (lAv.cloudMedia && typeof lAv.cloudMedia === 'object') ? lAv.cloudMedia : {};
      const rCm = (rAv.cloudMedia && typeof rAv.cloudMedia === 'object') ? rAv.cloudMedia : {};
      const lCmTs = Number(lCm.updatedAt) || lAvTs;
      const rCmTs = Number(rCm.updatedAt) || rAvTs;
      const cmLocalNewer = lCmTs > rCmTs || (lCmTs === rCmTs && avLocalNewer);
      merged.airVolleyball = {
        updatedAt: Math.max(lAvTs, rAvTs),
        schedule: Object.assign({ fixedWeekdays: [3, 6], upcomingDates: [], preMatchHours: 24, lastPreMatchSwapDate: '' }, olderAv.schedule || {}, newerAv.schedule || {}),
        cloudMedia: Object.assign(
          { mode: 'none', baseUrl: '', querySuffix: '', autoPlayNext: true, sortMode: 'filename_num', lastPlayedLessonId: '', updatedAt: 0 },
          cmLocalNewer ? rCm : lCm,
          cmLocalNewer ? lCm : rCm,
          { updatedAt: Math.max(lCmTs, rCmTs) }
        ),
        lessons: mergeArrayByKey(lAv.lessons, rAv.lessons, byId, deletedIds, lAvTs, rAvTs)
          .sort(function (a, b) { return (Number(a.order) || 0) - (Number(b.order) || 0); }),
        matchLogs: mergeArrayByKey(lAv.matchLogs, rAv.matchLogs, byId, deletedIds, lAvTs, rAvTs)
          .sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); }),
        reviewLogs: mergeArrayByKey(lAv.reviewLogs, rAv.reviewLogs, byId, deletedIds, lAvTs, rAvTs)
          .sort(function (a, b) { return String(a.date || '').localeCompare(String(b.date || '')); }),
        courtFocusIds: (Array.isArray(newerAv.courtFocusIds) ? newerAv.courtFocusIds : (Array.isArray(olderAv.courtFocusIds) ? olderAv.courtFocusIds : []))
          .filter(function (fid, idx, arr) { return typeof fid === 'string' && fid && !deletedIds[fid] && arr.indexOf(fid) === idx; })
          .slice(0, 3)
      };
    }
    merged.customFoods = mergeArrayByKey(loc.customFoods, rem.customFoods, byId, deletedIds, localTs, remoteTs);
    merged.customExercises = mergeArrayByKey(loc.customExercises, rem.customExercises, byId, deletedIds, localTs, remoteTs);
    merged.customPlans = mergeArrayByKey(loc.customPlans, rem.customPlans, byId, deletedIds, localTs, remoteTs);
    merged.favoriteMeals = mergeArrayByKey(loc.favoriteMeals, rem.favoriteMeals, byId, deletedIds, localTs, remoteTs);
    merged.injuryLogs = mergeArrayByKey(loc.injuryLogs, rem.injuryLogs, byId, deletedIds, localTs, remoteTs);
    merged.habitConfig = mergeArrayByKey(loc.habitConfig, rem.habitConfig, byId, deletedIds, localTs, remoteTs);

    // 2. Nutrition logs per date
    const nLogs = {};
    const nDates = new Set(Object.keys(rem.nutritionLogs || {}).concat(Object.keys(loc.nutritionLogs || {})));
    nDates.forEach(function (dStr) {
      const mergedDay = mergeArrayByKey(
        (loc.nutritionLogs && loc.nutritionLogs[dStr]) || [],
        (rem.nutritionLogs && rem.nutritionLogs[dStr]) || [],
        byId,
        deletedIds,
        localTs,
        remoteTs
      );
      if (mergedDay.length) nLogs[dStr] = mergedDay;
    });
    merged.nutritionLogs = nLogs;

    // 3. Daily habits (steps, waterMl, sleepHours, mobilityDone, watch biometrics)
    const habits = {};
    const hDates = new Set(Object.keys(rem.habits || {}).concat(Object.keys(loc.habits || {})));
    hDates.forEach(function (dStr) {
      const lh = (loc.habits && loc.habits[dStr]) || {};
      const rh = (rem.habits && rem.habits[dStr]) || {};
      const prefH = preferLocal ? lh : rh;
      const othH = preferLocal ? rh : lh;
      const lWatchTs = Number(lh.watchUpdatedAt) || 0;
      const rWatchTs = Number(rh.watchUpdatedAt) || 0;
      const watchPref = lWatchTs > rWatchTs ? lh : (rWatchTs > lWatchTs ? rh : prefH);
      const watchOth = watchPref === lh ? rh : lh;
      const item = {
        waterMl: Math.max(Number(lh.waterMl) || 0, Number(rh.waterMl) || 0),
        steps: Math.max(Number(lh.steps) || 0, Number(rh.steps) || 0),
        sleepHours: (prefH.sleepHours !== undefined && prefH.sleepHours !== null && Number(prefH.sleepHours) > 0)
          ? Number(prefH.sleepHours)
          : (Number(othH.sleepHours) || 7.5),
        mobilityDone: Boolean(lh.mobilityDone || rh.mobilityDone)
      };
      if (watchPref.restingHr || watchOth.restingHr) item.restingHr = Number(watchPref.restingHr || watchOth.restingHr);
      if (watchPref.hrvMs || watchOth.hrvMs) item.hrvMs = Number(watchPref.hrvMs || watchOth.hrvMs);
      if (watchPref.spo2 || watchOth.spo2) item.spo2 = Number(watchPref.spo2 || watchOth.spo2);
      if (watchPref.wristTempDelta !== undefined && watchPref.wristTempDelta !== '') {
        item.wristTempDelta = Number(watchPref.wristTempDelta);
      } else if (watchOth.wristTempDelta !== undefined && watchOth.wristTempDelta !== '') {
        item.wristTempDelta = Number(watchOth.wristTempDelta);
      }
      if (lWatchTs || rWatchTs) item.watchUpdatedAt = Math.max(lWatchTs, rWatchTs);
      habits[dStr] = item;
    });
    merged.habits = habits;

    // 4. Habit checks (union)
    const hc = {};
    const hcDates = new Set(Object.keys(rem.habitChecks || {}).concat(Object.keys(loc.habitChecks || {})));
    hcDates.forEach(function (dStr) {
      const set = new Set(
        ((rem.habitChecks && rem.habitChecks[dStr]) || []).concat((loc.habitChecks && loc.habitChecks[dStr]) || [])
      );
      if (set.size > 0) hc[dStr] = Array.from(set);
    });
    merged.habitChecks = hc;

    // 5. Simple sets / ID lists
    merged.favoriteExerciseIds = Array.from(new Set(
      (rem.favoriteExerciseIds || []).concat(loc.favoriteExerciseIds || [])
    )).filter(function (id) { return !deletedIds[id]; });
    merged.pinnedFoodIds = Array.from(new Set(
      (rem.pinnedFoodIds || []).concat(loc.pinnedFoodIds || [])
    )).filter(function (id) { return !deletedIds[id]; });

    // 6. Maps (newer wins per key)
    merged.groceryChecks = Object.assign({}, older.groceryChecks || {}, newer.groceryChecks || {});
    merged.planOverrides = Object.assign({}, older.planOverrides || {}, newer.planOverrides || {});
    merged.exerciseNotes = Object.assign({}, older.exerciseNotes || {}, newer.exerciseNotes || {});
    merged.watchPrefs = Object.assign({}, older.watchPrefs || {}, newer.watchPrefs || {});
    const locTp = (loc.themePrefs && typeof loc.themePrefs === 'object') ? loc.themePrefs : {};
    const remTp = (rem.themePrefs && typeof rem.themePrefs === 'object') ? rem.themePrefs : {};
    if (locTp.syncToCloud === false) {
      merged.theme = loc.theme || 'light';
      merged.themePrefs = Object.assign({}, locTp);
    } else {
      const locThemeTs = Number(locTp.updatedAt) || localTs;
      const remThemeTs = Number(remTp.updatedAt) || remoteTs;
      const themeLocalNewer = locThemeTs > remThemeTs || (locThemeTs === remThemeTs && preferLocal);
      const newerTp = themeLocalNewer ? locTp : remTp;
      const olderTp = themeLocalNewer ? remTp : locTp;
      merged.theme = (themeLocalNewer ? loc.theme : rem.theme) || (themeLocalNewer ? rem.theme : loc.theme) || 'light';
      merged.themePrefs = Object.assign({}, olderTp, newerTp);
    }
    const mergedSpreads = {};
    const lSp = (loc.overeatSpreads && typeof loc.overeatSpreads === 'object') ? loc.overeatSpreads : {};
    const rSp = (rem.overeatSpreads && typeof rem.overeatSpreads === 'object') ? rem.overeatSpreads : {};
    Array.from(new Set(Object.keys(rSp).concat(Object.keys(lSp)))).forEach(function (k) {
      const delTs = Number(deletedIds['spread:' + k]) || 0;
      const keepSp = function (entry) {
        if (!entry || typeof entry !== 'object') return null;
        if (delTs > 0 && (Number(entry.createdAt) || 0) <= delTs) return null;
        return entry;
      };
      const a = keepSp(lSp[k]), b = keepSp(rSp[k]);
      if (a && b) {
        const aTs = Number(a.createdAt) || localTs;
        const bTs = Number(b.createdAt) || remoteTs;
        mergedSpreads[k] = (aTs > bTs || (aTs === bTs && preferLocal)) ? a : b;
      } else if (a || b) {
        mergedSpreads[k] = a || b;
      }
    });
    merged.overeatSpreads = mergedSpreads;
    const mergedCals = {};
    const pullCalMap = function (st) {
      const m = Object.assign({}, (st && st.strengthCalibs) || {});
      if (st && st.strengthCalib && st.strengthCalib.exerciseId && Number(st.strengthCalib.est1RM) > 0 && !m[st.strengthCalib.exerciseId]) {
        m[st.strengthCalib.exerciseId] = st.strengthCalib;
      }
      return m;
    };
    const lCals = pullCalMap(loc);
    const rCals = pullCalMap(rem);
    Array.from(new Set(Object.keys(rCals).concat(Object.keys(lCals)))).forEach(function (k) {
      const delTs = Math.max(Number(deletedIds['cal:' + k]) || 0, Number(deletedIds[k]) || 0);
      const keepEntry = function (entry) {
        if (!entry || !(Number(entry.est1RM) > 0)) return null;
        if (delTs > 0 && (Number(entry.updatedAt) || 0) <= delTs) return null;
        return entry;
      };
      const a = keepEntry(lCals[k]), b = keepEntry(rCals[k]);
      if (a && b) mergedCals[k] = (Number(a.updatedAt) || 0) >= (Number(b.updatedAt) || 0) ? a : b;
      else if (a || b) mergedCals[k] = a || b;
    });
    merged.strengthCalibs = mergedCals;
    delete merged.strengthCalib;
    merged.checkinHistory = mergeArrayByKey(loc.checkinHistory, rem.checkinHistory, byDate, deletedIds, localTs, remoteTs)
      .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); })
      .slice(0, 24);

    merged.isDemoMode = Boolean(loc.isDemoMode && rem.isDemoMode);
    merged.updatedAt = Math.max(localTs, remoteTs, now);
    return merged;
  }

  function create(deps) {
    let cfg = loadCfg();
    let status = 'idle';
    let lastError = '';
    let dirty = false;
    let pushTimer = null;
    let lastCheckAt = 0;

    function defaultCfg() {
      return {
        enabled: false,
        token: '',
        gistId: '',
        autoSync: true,
        ownerLogin: '',
        lastSyncAt: 0,
        lastRemoteUpdatedAt: 0
      };
    }

    function loadCfg() {
      try {
        const raw = window.localStorage.getItem(CLOUD_SYNC_KEY);
        if (!raw) return defaultCfg();
        return Object.assign(defaultCfg(), JSON.parse(raw));
      } catch (e) {
        return defaultCfg();
      }
    }

    function saveCfg() {
      try {
        window.localStorage.setItem(CLOUD_SYNC_KEY, JSON.stringify(cfg));
      } catch (e) {}
    }

    function getConfig() {
      return Object.assign({}, cfg);
    }

    function getRuntime() {
      return {
        status: status,
        lastError: lastError,
        dirty: dirty
      };
    }

    function setStatus(nextStatus, errMsg) {
      status = nextStatus;
      if (errMsg !== undefined) lastError = errMsg;
      updateStatusUI();
    }

    function updateStatusUI() {
      const dot = document.getElementById('header-sync-dot');
      const txt = document.getElementById('header-sync-text');
      if (dot && txt) {
        dot.className = 'sync-dot';
        if (!cfg.enabled) {
          txt.textContent = '云同步';
        } else if (status === 'busy') {
          dot.classList.add('busy');
          txt.textContent = '同步中';
        } else if (status === 'pending') {
          dot.classList.add('pending');
          txt.textContent = '待上传';
        } else if (status === 'error') {
          dot.classList.add('error');
          txt.textContent = '同步异常';
        } else if (status === 'offline') {
          txt.textContent = '离线';
        } else {
          dot.classList.add('ok');
          txt.textContent = '已同步';
        }
      }
      const inlineBadge = document.getElementById('body-sync-status-line');
      if (inlineBadge) {
        inlineBadge.textContent = getStatusSummaryText();
      }
    }

    function getStatusSummaryText() {
      if (!cfg.enabled) return '未开启云端同步（当前仅本机保存）';
      if (status === 'busy') return '正在与 GitHub 私有云端同步...';
      if (status === 'pending') return '检测到本地新记录，即将自动上传...';
      if (status === 'offline') return '当前处于离线状态，联网后将自动同步';
      if (status === 'error') return '上次同步失败：' + (lastError || '请检查网络或 Token 权限');
      return '已开启自动云同步 · 上次同步 ' + formatSyncTime(cfg.lastSyncAt) + (cfg.ownerLogin ? ' (@' + cfg.ownerLogin + ')' : '');
    }

    function recordDeletion(id) {
      if (!id) return;
      const st = deps.getState();
      if (!st) return;
      if (!st.deletedIds || typeof st.deletedIds !== 'object') st.deletedIds = {};
      st.deletedIds[String(id)] = Date.now();
    }

    function apiHeaders(token) {
      return {
        'Accept': 'application/vnd.github+json',
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json'
      };
    }

    async function ghFetch(path, options, tokenOverride) {
      const tok = tokenOverride || cfg.token;
      if (!tok) throw new Error('缺少 GitHub Token');
      if (typeof fetch !== 'function') throw new Error('当前环境不支持网络请求');
      const opts = Object.assign({ cache: 'no-store' }, options || {});
      opts.headers = Object.assign(apiHeaders(tok), opts.headers || {});
      const res = await fetch('https://api.github.com' + path, opts);
      let data = null;
      try {
        data = await res.json();
      } catch (e) {}
      if (!res.ok) {
        if (res.status === 401) throw new Error('Token 无效或已过期，请重新生成勾选 gist 权限的 Token');
        if (res.status === 403) throw new Error('权限不足或触发速率限制，请确认 Token 已勾选 gist 权限');
        if (res.status === 404) throw new Error('未找到对应的私有 Gist，请留空 Gist ID 让系统自动创建');
        throw new Error((data && data.message) ? data.message : ('HTTP ' + res.status));
      }
      return data;
    }

    function buildUploadPayload() {
      const appState = deps.getState();
      if (!appState.updatedAt) appState.updatedAt = Date.now();
      return Object.assign({}, appState, {
        _syncMeta: {
          app: 'FitCraft',
          schemaVersion: 2,
          updatedAt: appState.updatedAt
        }
      });
    }

    function parseRemoteStateFromGist(gistObj) {
      if (!gistObj || !gistObj.files) return null;
      const fileObj = gistObj.files[CLOUD_SYNC_FILE] || gistObj.files[Object.keys(gistObj.files)[0]];
      if (!fileObj || !fileObj.content) return null;
      const parsed = JSON.parse(fileObj.content);
      if (!parsed || typeof parsed !== 'object' || !parsed.profile) return null;
      const metaTs = (parsed._syncMeta && Number(parsed._syncMeta.updatedAt)) || 0;
      const gistTs = gistObj.updated_at ? Date.parse(gistObj.updated_at) : 0;
      const remoteTs = Number(parsed.updatedAt) || metaTs || gistTs || 0;
      delete parsed._syncMeta;
      parsed.updatedAt = remoteTs;
      return { state: parsed, updatedAt: remoteTs };
    }

    function applyRemoteState(remoteState) {
      const blank = deps.createBlankState();
      const merged = Object.assign({}, blank, remoteState);
      merged.profile = Object.assign({}, blank.profile, remoteState.profile || {});
      merged.matcherPrefs = Object.assign({}, blank.matcherPrefs, remoteState.matcherPrefs || {});
      merged.dietPrefs = Object.assign({}, blank.dietPrefs, remoteState.dietPrefs || {});
      merged.sleepPrefs = Object.assign({}, blank.sleepPrefs, remoteState.sleepPrefs || {});
      if (!Array.isArray(merged.sleepLogs)) merged.sleepLogs = [];
      if (!Array.isArray(merged.postureLogs)) merged.postureLogs = [];
      if (!Array.isArray(merged.localPostureLogs)) merged.localPostureLogs = [];
      if (!Array.isArray(merged.workouts)) merged.workouts = [];
      if (!Array.isArray(merged.bodyLogs)) merged.bodyLogs = [];
      if (!Array.isArray(merged.customFoods)) merged.customFoods = [];
      if (!merged.nutritionLogs || typeof merged.nutritionLogs !== 'object') merged.nutritionLogs = {};
      if (!merged.habits || typeof merged.habits !== 'object') merged.habits = {};
      deps.normalizeState(merged);
      deps.setState(merged);
      dirty = false;
      deps.persistState({ skipCloudPush: true, keepUpdatedAt: true });
      if (deps.afterApplyRemote) deps.afterApplyRemote();
    }

    async function pushToGist(gistId, token) {
      const payload = buildUploadPayload();
      const files = {};
      files[CLOUD_SYNC_FILE] = { content: JSON.stringify(payload, null, 2) };
      const updated = await ghFetch('/gists/' + encodeURIComponent(gistId), {
        method: 'PATCH',
        body: JSON.stringify({ description: CLOUD_SYNC_DESC, files: files })
      }, token);
      dirty = false;
      cfg.lastSyncAt = Date.now();
      cfg.lastRemoteUpdatedAt = payload.updatedAt;
      if (updated && updated.owner && updated.owner.login) cfg.ownerLogin = updated.owner.login;
      saveCfg();
      return updated;
    }

    async function createPrivateGist(token) {
      const payload = buildUploadPayload();
      const files = {};
      files[CLOUD_SYNC_FILE] = { content: JSON.stringify(payload, null, 2) };
      const created = await ghFetch('/gists', {
        method: 'POST',
        body: JSON.stringify({
          description: CLOUD_SYNC_DESC,
          public: false,
          files: files
        })
      }, token);
      dirty = false;
      cfg.gistId = created.id;
      cfg.lastSyncAt = Date.now();
      cfg.lastRemoteUpdatedAt = payload.updatedAt;
      if (created && created.owner && created.owner.login) cfg.ownerLogin = created.owner.login;
      saveCfg();
      return created;
    }

    function parsePairingInput(rawInput) {
      const text = String(rawInput || '').trim();
      if (!text) return { token: '', gistId: '' };
      let encoded = '';
      const hashIdx = text.indexOf('#sync=');
      if (hashIdx !== -1) {
        encoded = text.slice(hashIdx + 6).split(/[&#\s]/)[0];
      } else if (text.indexOf('FITCRAFT_SYNC:') === 0) {
        encoded = text.slice('FITCRAFT_SYNC:'.length).trim();
      }
      if (encoded) {
        try {
          const obj = JSON.parse(decodeBase64Url(encoded));
          if (obj && obj.t) {
            return { token: String(obj.t).trim(), gistId: String(obj.g || '').trim() };
          }
        } catch (e) {}
      }
      return { token: text, gistId: '' };
    }

    function buildPairingCode() {
      if (!cfg.enabled || !cfg.token || !cfg.gistId) return '';
      return 'FITCRAFT_SYNC:' + encodeBase64Url(JSON.stringify({ t: cfg.token, g: cfg.gistId }));
    }

    function buildPairingUrl() {
      if (!cfg.enabled || !cfg.token || !cfg.gistId) return '';
      const encoded = encodeBase64Url(JSON.stringify({ t: cfg.token, g: cfg.gistId }));
      const base = (window.location && window.location.origin && window.location.origin !== 'null')
        ? (window.location.origin + window.location.pathname)
        : 'https://wnne6818-tech.github.io/fitcraft/';
      return base + '#sync=' + encoded;
    }

    async function connect(rawTokenOrCode, optionalGistId) {
      const parsed = parsePairingInput(rawTokenOrCode);
      const token = parsed.token;
      let gistId = String(optionalGistId || '').trim() || parsed.gistId;
      if (!token) throw new Error('请输入 GitHub Token 或手机配对口令');

      setStatus('busy', '');
      try {
        let existingGist = null;
        if (gistId) {
          existingGist = await ghFetch('/gists/' + encodeURIComponent(gistId), { method: 'GET' }, token);
        } else {
          const list = await ghFetch('/gists?per_page=50', { method: 'GET' }, token);
          const found = (list || []).find(function (item) {
            return item && item.files && item.files[CLOUD_SYNC_FILE];
          });
          if (found) {
            gistId = found.id;
            existingGist = await ghFetch('/gists/' + encodeURIComponent(gistId), { method: 'GET' }, token);
          }
        }

        cfg.enabled = true;
        cfg.token = token;
        cfg.autoSync = true;

        if (!existingGist) {
          await createPrivateGist(token);
          setStatus('ok', '');
          return { action: 'created', gistId: cfg.gistId };
        }

        cfg.gistId = existingGist.id;
        if (existingGist.owner && existingGist.owner.login) cfg.ownerLogin = existingGist.owner.login;
        saveCfg();

        const remote = parseRemoteStateFromGist(existingGist);
        const appState = deps.getState();
        const localTs = Number(appState.updatedAt) || 0;
        let action = 'synced';
        if (remote && appState.isDemoMode && !remote.state.isDemoMode) {
          applyRemoteState(remote.state);
          cfg.lastSyncAt = Date.now();
          cfg.lastRemoteUpdatedAt = remote.updatedAt;
          saveCfg();
          action = 'pulled';
        } else if (remote && !appState.isDemoMode && !remote.state.isDemoMode) {
          const combined = mergeStates(appState, remote.state);
          applyRemoteState(combined);
          await pushToGist(cfg.gistId, token);
          action = 'merged';
        } else if (remote && remote.updatedAt > localTs) {
          applyRemoteState(remote.state);
          cfg.lastSyncAt = Date.now();
          cfg.lastRemoteUpdatedAt = remote.updatedAt;
          saveCfg();
          action = 'pulled';
        } else {
          await pushToGist(cfg.gistId, token);
          action = 'pushed';
        }
        setStatus('ok', '');
        return { action: action, gistId: cfg.gistId };
      } catch (err) {
        setStatus('error', err.message || '连接失败');
        throw err;
      }
    }

    async function syncNow(direction, opts) {
      const options = opts || {};
      const dir = direction || 'auto';
      if (!cfg.enabled || !cfg.token || !cfg.gistId) return { action: 'disabled' };
      if (status === 'busy') return { action: 'busy' };
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setStatus('offline', '网络已断开');
        return { action: 'offline' };
      }

      if (pushTimer) {
        clearTimeout(pushTimer);
        pushTimer = null;
      }
      lastCheckAt = Date.now();
      setStatus('busy', '');

      try {
        if (dir === 'push') {
          await pushToGist(cfg.gistId, cfg.token);
          setStatus('ok', '');
          if (!options.silent) deps.showToast('已将本机数据覆盖上传到云端');
          return { action: 'pushed' };
        }

        const gistObj = await ghFetch('/gists/' + encodeURIComponent(cfg.gistId), { method: 'GET' }, cfg.token);
        if (gistObj && gistObj.owner && gistObj.owner.login) cfg.ownerLogin = gistObj.owner.login;
        const remote = parseRemoteStateFromGist(gistObj);

        if (dir === 'pull') {
          if (!remote) throw new Error('云端 Gist 中尚未保存有效的 FitCraft 数据');
          applyRemoteState(remote.state);
          cfg.lastSyncAt = Date.now();
          cfg.lastRemoteUpdatedAt = remote.updatedAt;
          saveCfg();
          setStatus('ok', '');
          if (!options.silent) deps.showToast('已从云端拉取最新数据并刷新本机');
          return { action: 'pulled' };
        }

        // Auto bidirectional smart sync
        const appState = deps.getState();
        const localTs = Number(appState.updatedAt) || 0;
        if (!remote) {
          await pushToGist(cfg.gistId, cfg.token);
          setStatus('ok', '');
          if (!options.silent) deps.showToast('已初始化云端同步数据');
          return { action: 'pushed' };
        }

        const shouldPullDemo = appState.isDemoMode && !remote.state.isDemoMode;
        const shouldPushRealOverDemo = !appState.isDemoMode && remote.state.isDemoMode;
        const remoteMoved = remote.updatedAt > (cfg.lastRemoteUpdatedAt || 0);

        if (shouldPullDemo) {
          applyRemoteState(remote.state);
          cfg.lastSyncAt = Date.now();
          cfg.lastRemoteUpdatedAt = remote.updatedAt;
          saveCfg();
          setStatus('ok', '');
          if (options.fromPairing) deps.showToast('手机云同步配对成功，已自动拉取云端最新记录！');
          else if (!options.silent) deps.showToast('已从云端自动拉取另一端的新数据');
          return { action: 'pulled' };
        }

        if (dirty && remoteMoved && !shouldPushRealOverDemo) {
          const combined = mergeStates(appState, remote.state);
          applyRemoteState(combined);
          await pushToGist(cfg.gistId, cfg.token);
          setStatus('ok', '');
          if (!options.silent) deps.showToast('已智能合并手机与电脑双端记录并同步！');
          return { action: 'merged' };
        }

        if (!shouldPushRealOverDemo && remote.updatedAt > localTs + 1500) {
          applyRemoteState(remote.state);
          cfg.lastSyncAt = Date.now();
          cfg.lastRemoteUpdatedAt = remote.updatedAt;
          saveCfg();
          setStatus('ok', '');
          if (options.fromPairing) deps.showToast('手机云同步配对成功，已自动拉取云端最新记录！');
          else if (!options.silent) deps.showToast('已从云端自动拉取另一端的新数据');
          return { action: 'pulled' };
        }

        if (shouldPushRealOverDemo || dirty || localTs > remote.updatedAt + 1500) {
          await pushToGist(cfg.gistId, cfg.token);
          setStatus('ok', '');
          if (options.fromPairing) deps.showToast('云同步配对成功，已同步本机数据到云端！');
          else if (!options.silent) deps.showToast('已同步最新记录到云端');
          return { action: 'pushed' };
        }

        cfg.lastSyncAt = Date.now();
        cfg.lastRemoteUpdatedAt = remote.updatedAt;
        saveCfg();
        setStatus('ok', '');
        if (options.fromPairing) deps.showToast('云同步配对成功，当前已是最新数据！');
        else if (!options.silent) deps.showToast('当前已是云端最新数据');
        return { action: 'noop' };
      } catch (err) {
        setStatus('error', err.message || '同步失败');
        if (!options.silent) deps.showToast('云同步失败：' + (err.message || '请稍后重试'));
        return { action: 'error', error: err.message };
      }
    }

    function schedulePush() {
      if (!cfg.enabled || !cfg.autoSync) return;
      dirty = true;
      setStatus('pending', '');
      if (pushTimer) clearTimeout(pushTimer);
      pushTimer = setTimeout(function () {
        pushTimer = null;
        syncNow('auto', { silent: true });
      }, 2200);
    }

    function setAutoSync(flag) {
      cfg.autoSync = !!flag;
      saveCfg();
      updateStatusUI();
    }

    function disconnect() {
      if (pushTimer) {
        clearTimeout(pushTimer);
        pushTimer = null;
      }
      cfg = defaultCfg();
      dirty = false;
      saveCfg();
      setStatus('idle', '');
    }

    function isEncryptedPairingInput(raw) {
      const s = String(raw || '').trim();
      return s.indexOf('#sync_enc=') !== -1 || s.indexOf('FITCRAFT_SYNC_ENC:') === 0;
    }

    function bytesToB64Url(bytes) {
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function b64UrlToBytes(b64) {
      let norm = String(b64 || '').replace(/-/g, '+').replace(/_/g, '/');
      while (norm.length % 4) norm += '=';
      const bin = atob(norm);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }

    async function derivePinKey(pin, saltBytes) {
      const subtle = (typeof g.crypto !== 'undefined' && g.crypto.subtle) ? g.crypto.subtle : null;
      if (!subtle) throw new Error('当前环境不支持 WebCrypto 加密');
      const enc = new TextEncoder();
      const baseKey = await subtle.importKey('raw', enc.encode(String(pin || '')), 'PBKDF2', false, ['deriveKey']);
      return subtle.deriveKey(
        { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    }

    async function encryptPairingPayload(token, gistId, pin) {
      const cleanPin = String(pin || '').trim();
      if (!/^\d{4,6}$/.test(cleanPin)) throw new Error('请输入 4–6 位数字 PIN 码');
      const subtle = (typeof g.crypto !== 'undefined' && g.crypto.subtle) ? g.crypto.subtle : null;
      if (!subtle) throw new Error('当前浏览器不支持原生 AES-GCM 加密');
      const salt = g.crypto.getRandomValues(new Uint8Array(16));
      const iv = g.crypto.getRandomValues(new Uint8Array(12));
      const key = await derivePinKey(cleanPin, salt);
      const plain = new TextEncoder().encode(JSON.stringify({ t: String(token || ''), g: String(gistId || '') }));
      const ctBuf = await subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, plain);
      const env = { v: 1, s: bytesToB64Url(salt), iv: bytesToB64Url(iv), ct: bytesToB64Url(new Uint8Array(ctBuf)) };
      return 'FITCRAFT_SYNC_ENC:' + encodeBase64Url(JSON.stringify(env));
    }

    async function decryptPairingPayload(rawInput, pin) {
      const text = String(rawInput || '').trim();
      let encoded = '';
      const hashIdx = text.indexOf('#sync_enc=');
      if (hashIdx !== -1) encoded = text.slice(hashIdx + 10).split(/[&#\s]/)[0];
      else if (text.indexOf('FITCRAFT_SYNC_ENC:') === 0) encoded = text.slice('FITCRAFT_SYNC_ENC:'.length).trim();
      if (!encoded) throw new Error('加密配对码格式无效');
      try {
        const env = JSON.parse(decodeBase64Url(encoded));
        const salt = b64UrlToBytes(env.s);
        const iv = b64UrlToBytes(env.iv);
        const ct = b64UrlToBytes(env.ct);
        const key = await derivePinKey(String(pin || '').trim(), salt);
        const plainBuf = await g.crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ct);
        const obj = JSON.parse(new TextDecoder().decode(plainBuf));
        if (!obj || !obj.t) throw new Error('empty');
        return { token: String(obj.t).trim(), gistId: String(obj.g || '').trim() };
      } catch (e) {
        throw new Error('PIN 码错误或加密配对码已损坏');
      }
    }

    function checkUrlPairingHash() {
      try {
        if (!window.location || !window.location.hash) return false;
        const h = window.location.hash;
        if (h.indexOf('#sync_enc=') === 0) {
          const encCode = 'FITCRAFT_SYNC_ENC:' + h.slice(10).split(/[&#\s]/)[0];
          if (window.history && typeof window.history.replaceState === 'function') {
            window.history.replaceState(null, '', window.location.pathname + (window.location.search || ''));
          }
          if (typeof deps.onEncryptedPairingHash === 'function') {
            deps.onEncryptedPairingHash(encCode);
          }
          return true;
        }
        if (h.indexOf('#sync=') !== 0) return false;
        const parsed = parsePairingInput(h);
        if (window.history && typeof window.history.replaceState === 'function') {
          window.history.replaceState(null, '', window.location.pathname + (window.location.search || ''));
        }
        if (!parsed.token || !parsed.gistId) return false;
        cfg.enabled = true;
        cfg.token = parsed.token;
        cfg.gistId = parsed.gistId;
        cfg.autoSync = true;
        saveCfg();
        updateStatusUI();
        syncNow('auto', { fromPairing: true, silent: false });
        return true;
      } catch (e) {
        return false;
      }
    }

    function initAutoListeners() {
      updateStatusUI();
      const paired = checkUrlPairingHash();
      if (!paired && cfg.enabled && cfg.autoSync) {
        syncNow('auto', { silent: true });
      }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('hashchange', function () {
          checkUrlPairingHash();
        });
        window.addEventListener('online', function () {
          if (cfg.enabled && cfg.autoSync) syncNow('auto', { silent: true });
        });
        window.addEventListener('offline', function () {
          if (cfg.enabled) setStatus('offline', '当前离线');
        });
        window.addEventListener('focus', function () {
          if (cfg.enabled && cfg.autoSync && Date.now() - lastCheckAt > 15000) {
            syncNow('auto', { silent: true });
          }
        });
      }
      if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'visible' && cfg.enabled && cfg.autoSync && Date.now() - lastCheckAt > 15000) {
            syncNow('auto', { silent: true });
          }
        });
      }
      if (typeof setInterval === 'function') {
        setInterval(function () {
          if (cfg.enabled && cfg.autoSync && status !== 'busy' && (!document.visibilityState || document.visibilityState === 'visible')) {
            syncNow('auto', { silent: true });
          }
        }, 60000);
      }
    }

    return {
      getConfig: getConfig,
      getRuntime: getRuntime,
      getStatusSummaryText: getStatusSummaryText,
      updateStatusUI: updateStatusUI,
      parsePairingInput: parsePairingInput,
      isEncryptedPairingInput: isEncryptedPairingInput,
      encryptPairingPayload: encryptPairingPayload,
      decryptPairingPayload: decryptPairingPayload,
      buildPairingCode: buildPairingCode,
      buildPairingUrl: buildPairingUrl,
      recordDeletion: recordDeletion,
      connect: connect,
      syncNow: syncNow,
      schedulePush: schedulePush,
      setAutoSync: setAutoSync,
      disconnect: disconnect,
      checkUrlPairingHash: checkUrlPairingHash,
      initAutoListeners: initAutoListeners
    };
  }

  function renderModalBody(CloudSync, uiState, escapeHtmlFn) {
    const esc = escapeHtmlFn || function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (ch) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]; }); };
    const cfg = CloudSync.getConfig();
    const rt = CloudSync.getRuntime();
    const pairingUrl = CloudSync.buildPairingUrl();
    const pairingCode = CloudSync.buildPairingCode();

    if (!cfg.enabled) {
      const unlockCardHtml = uiState.pendingEncPairing
        ? '<div class="card" id="cloud-pin-unlock-card" style="padding:12px;border-color:var(--primary);background:var(--accent);">' +
            '<div class="fw-600 fs-13 text-primary mb-1">🔒 检测到 PIN 加密配对码</div>' +
            '<div class="fs-12 text-muted mb-2">请输入生成配对链接时设置的 4–6 位数字 PIN 码，本地 AES-256-GCM 解密后自动连接云端同步。</div>' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<input id="cloud-unlock-pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="输入 4–6 位 PIN" class="input input-sm tabular" style="width:150px;"/>' +
              '<button type="button" class="btn btn-sm btn-primary" id="btn-cloud-unlock-pair">🔓 解锁并连接</button>' +
              '<button type="button" class="btn btn-sm btn-secondary" id="btn-cloud-cancel-unlock">取消</button>' +
            '</div>' +
          '</div>'
        : '';
      return '<div class="space-y-3">' +
        unlockCardHtml +
        '<div class="card" style="background:var(--secondary);padding:12px;">' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<span class="badge badge-primary">0 费用 · 私有加密存储</span>' +
            '<span class="fw-600 fs-13">手机 &amp; 电脑自动云端同步（基于你自己的 GitHub 私有 Gist）</span>' +
          '</div>' +
          '<div class="fs-12 text-muted mt-1" style="line-height:1.6;">开启后，你的训练打卡、饮食账本、体重维度与方案偏好将自动同步到你自己的 <strong>GitHub 私有 Gist</strong>（外人不可见，不经第三方服务器），且可在电脑端一键生成<strong>手机配对链接</strong>，手机点开即可秒配对同步。</div>' +
        '</div>' +

        '<div class="card" style="padding:12px;">' +
          '<div class="fw-600 fs-13 mb-2">只需 2 步完成首次配置（约 30 秒）</div>' +
          '<ol style="margin:0;padding-left:18px;line-height:1.8;" class="fs-12 text-muted">' +
            '<li>点击下方按钮打开 GitHub 授权页（已自动仅勾选最低权限 <code>gist</code>），建议有效期选 <strong>No expiration</strong> 或 1 年，点击页面底部绿色 <strong>Generate token</strong> 并复制生成的 <code>ghp_...</code> 密钥；</li>' +
            '<li>将密钥粘贴到下方输入框，点击「连接并开启自动云同步」即可（若另一台设备已配置好，也可直接粘贴它的「配对口令」）。</li>' +
          '</ol>' +
          '<div class="mt-2">' +
            '<a href="' + CLOUD_TOKEN_SETUP_URL + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-primary">第 1 步：一键打开 GitHub 生成 gist 专用 Token ↗</a>' +
          '</div>' +
        '</div>' +

        '<div class="card" style="padding:12px;">' +
          '<div class="form-group mb-2">' +
            '<label class="form-label" for="cloud-sync-token">第 2 步：粘贴 GitHub Token（或另一台设备的配对口令 / 配对链接）*</label>' +
            '<input id="cloud-sync-token" type="password" autocomplete="off" placeholder="ghp_xxxxxxxxxxxx 或 FITCRAFT_SYNC:..." class="input"/>' +
          '</div>' +
          '<div class="form-group mb-3">' +
            '<label class="form-label" for="cloud-sync-gist-id">已有私有 Gist ID（选填，留空自动查找或新建）</label>' +
            '<input id="cloud-sync-gist-id" type="text" autocomplete="off" placeholder="留空即可：系统会自动识别你的云端档案，首次自动创建私有 Gist" class="input"/>' +
          '</div>' +
          (rt.lastError ? '<div class="fs-12 text-error mb-2">上次连接提示：' + esc(rt.lastError) + '</div>' : '') +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<span class="fs-12 text-muted">Token 仅保存在本机浏览器，不会写入 JSON 备份文件</span>' +
            '<button type="button" class="btn btn-sm btn-primary" id="btn-cloud-connect"' + (rt.status === 'busy' ? ' disabled' : '') + '>' + (rt.status === 'busy' ? '正在连接...' : '连接并开启自动云同步') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }

    const statusBadgeClass = rt.status === 'error' ? 'badge-warning' : (rt.status === 'ok' ? 'badge-success' : 'badge-primary');
    const statusLabel = rt.status === 'busy' ? '同步中...' : (rt.status === 'pending' ? '待自动上传' : (rt.status === 'error' ? '同步异常' : (rt.status === 'offline' ? '离线' : '已连接 · 正常')));

    return '<div class="space-y-3">' +
      '<div class="card" style="background:var(--secondary);padding:12px;">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<span class="badge ' + statusBadgeClass + '">' + statusLabel + '</span>' +
            (cfg.ownerLogin ? '<span class="fw-600 fs-13">@' + esc(cfg.ownerLogin) + '</span>' : '') +
            '<span class="fs-12 text-muted tabular">上次同步：' + formatSyncTime(cfg.lastSyncAt) + '</span>' +
          '</div>' +
          '<a href="https://gist.github.com/' + encodeURIComponent(cfg.gistId) + '" target="_blank" rel="noopener noreferrer" class="btn btn-xs btn-secondary">查看私有 Gist ↗</a>' +
        '</div>' +
        '<div class="fs-12 text-muted mt-1 tabular">云端档案 ID：<code>' + esc(cfg.gistId) + '</code> · 文件：<code>' + CLOUD_SYNC_FILE + '</code></div>' +
        (rt.lastError ? '<div class="fs-12 text-error mt-1">错误信息：' + esc(rt.lastError) + '</div>' : '') +
      '</div>' +

      '<div class="card" style="padding:12px;">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
          '<label class="flex items-center gap-2 fs-13 fw-600" style="cursor:pointer;">' +
            '<input id="chk-cloud-autosync" type="checkbox"' + (cfg.autoSync ? ' checked' : '') + '/>' +
            '<span>开启全自动同步（修改记录 2 秒后自动上传 · 切回页面自动拉取）</span>' +
          '</label>' +
        '</div>' +
        '<div class="flex flex-wrap gap-2 mt-2">' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-cloud-sync-now"' + (rt.status === 'busy' ? ' disabled' : '') + '>' + (rt.status === 'busy' ? '同步中...' : '立即双向智能同步') + '</button>' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-cloud-force-push"' + (rt.status === 'busy' ? ' disabled' : '') + '>以本机覆盖云端</button>' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-cloud-force-pull"' + (rt.status === 'busy' ? ' disabled' : '') + '>从云端拉取覆盖本机</button>' +
        '</div>' +
      '</div>' +

      '<div class="card" style="padding:12px;border-color:var(--primary);">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<div class="fw-600 fs-13 text-primary">手机一键配对（免手敲 Token，秒同步）</div>' +
            '<div class="fs-12 text-muted mt-1">把下方「一键配对链接」通过微信文件传输助手发到手机，用手机浏览器（Safari / Chrome / Edge）打开即可自动绑定并拉取全部数据。</div>' +
          '</div>' +
        '</div>' +
        '<div class="flex flex-wrap gap-2 mt-2">' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-copy-pairing-url">复制手机一键配对链接</button>' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-copy-pairing-code">复制配对口令</button>' +
        '</div>' +
        (pairingUrl && renderQrCodeSvg
          ? '<div class="qr-pair-box mt-2" id="cloud-pairing-qr-box">' +
              renderQrCodeSvg(pairingUrl, 168) +
              '<div class="fs-12 text-muted">手机相机或扫码工具扫一扫即可免手敲自动配对（纯本地离线生成）</div>' +
            '</div>'
          : '') +
        '<div class="mt-2 pt-2" style="border-top:1px dashed var(--card-border);">' +
          '<div class="fs-12 fw-600 mb-1">🔒 可选：生成 PIN 加密配对链接（防链接泄露）</div>' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<input id="cloud-pair-pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="设 4–6 位数字 PIN" class="input input-sm tabular" style="width:150px;"/>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-gen-encrypted-pair">生成加密配对链接</button>' +
          '</div>' +
          (uiState.encPairingUrl
            ? '<div class="mt-2 space-y-2" id="cloud-enc-pair-result">' +
                '<div class="flex flex-wrap items-center gap-2">' +
                  '<input id="cloud-enc-pair-url" type="text" readonly class="input input-sm tabular" style="flex:1;min-width:180px;" value="' + esc(uiState.encPairingUrl) + '"/>' +
                  '<button type="button" class="btn btn-xs btn-primary" id="btn-copy-enc-pair-url">复制加密链接</button>' +
                '</div>' +
                (renderQrCodeSvg ? '<div class="qr-pair-box">' + renderQrCodeSvg(uiState.encPairingUrl, 148) + '<div class="fs-12 text-muted">扫码后需输入刚才设置的 PIN 码才可解锁 Token</div></div>' : '') +
              '</div>'
            : '') +
        '</div>' +
        '<div class="form-group mt-2">' +
          '<label class="form-label" for="cloud-pairing-preview">手机配对链接预览（点开后会自动隐藏地址栏参数，请勿公开分享）</label>' +
          '<input id="cloud-pairing-preview" type="text" readonly class="input input-sm tabular" value="' + esc(pairingUrl) + '" data-pairing-code="' + esc(pairingCode) + '"/>' +
        '</div>' +
      '</div>' +

      '<div class="flex flex-wrap items-center justify-between gap-2 pt-2" style="border-top:1px solid var(--card-border);padding-top:12px;">' +
        '<span class="fs-12 text-muted">断开仅清除本机凭据，不会删除云端或本机健身记录</span>' +
        '<button type="button" class="btn btn-sm btn-danger" id="btn-cloud-disconnect">断开本机云同步</button>' +
      '</div>' +
    '</div>';
  }


  g.FitCraftCloudSync = {
    CLOUD_SYNC_KEY: CLOUD_SYNC_KEY,
    CLOUD_SYNC_FILE: CLOUD_SYNC_FILE,
    CLOUD_SYNC_DESC: CLOUD_SYNC_DESC,
    CLOUD_TOKEN_SETUP_URL: CLOUD_TOKEN_SETUP_URL,
    formatSyncTime: formatSyncTime,
    encodeBase64Url: encodeBase64Url,
    decodeBase64Url: decodeBase64Url,
    encodeQrMatrix: encodeQrMatrix,
    renderQrCodeSvg: renderQrCodeSvg,
    renderModalBody: renderModalBody,
    mergeStates: mergeStates,
    create: create
  };
})(typeof window !== 'undefined' ? window : globalThis);
