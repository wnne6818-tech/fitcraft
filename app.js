    (function () {
      'use strict';

      // =========================================================
      // 1. Utilities & Safe Storage Adapter
      // =========================================================
      const STORAGE_KEY = 'fitcraft_workbench_v1';
      let memoryStore = null;
      let isStorageFallback = false;

      function getLocalDateStr(dateInput) {
        const d = dateInput ? new Date(dateInput) : new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return y + '-' + m + '-' + day;
      }

      function addDaysStr(dateStr, delta) {
        const parts = dateStr.split('-').map(Number);
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        d.setDate(d.getDate() + delta);
        return getLocalDateStr(d);
      }

      function getWeekdayIndex(dateStr) {
        const parts = dateStr.split('-').map(Number);
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        const day = d.getDay(); // 0 Sun..6 Sat -> 0 Mon..6 Sun
        return day === 0 ? 6 : day - 1;
      }

      function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
      }

      function round1(val) {
        return Math.round(val * 10) / 10;
      }

      function escapeHtml(str) {
        return String(str == null ? '' : str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function generateId(prefix) {
        return (prefix || 'id') + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      }

      let lastQuotaWarnAt = 0;

      const StorageAdapter = {
        load() {
          try {
            const raw = window.localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            return JSON.parse(raw);
          } catch (e) {
            isStorageFallback = true;
            return memoryStore ? JSON.parse(memoryStore) : null;
          }
        },
        save(data) {
          const serialized = JSON.stringify(data);
          memoryStore = serialized;
          try {
            window.localStorage.setItem(STORAGE_KEY, serialized);
          } catch (e) {
            isStorageFallback = true;
            if (e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014) && (Date.now() - lastQuotaWarnAt > 15000)) {
              lastQuotaWarnAt = Date.now();
              try {
                if (typeof showToast === 'function' && document.getElementById('toast-box')) {
                  showToast('本机浏览器存储空间已满，建议前往「维度与备份」导出 JSON 或清理旧进度照');
                }
              } catch (ignoreErr) {}
            }
          }
        },
        clear() {
          memoryStore = null;
          try {
            window.localStorage.removeItem(STORAGE_KEY);
          } catch (e) {
            isStorageFallback = true;
          }
        }
      };

      function getLocalStorageUsageStats() {
        let mainBytes = 0;
        let photosBytes = 0;
        let totalBytes = 0;
        try {
          const knownKeys = [
            STORAGE_KEY,
            'fitcraft_cloud_sync_cfg_v1',
            'fitcraft_vision_cfg_v1',
            'fitcraft_progress_photos_v1'
          ];
          knownKeys.forEach(function (k) {
            const val = window.localStorage.getItem(k);
            const sz = val ? val.length : 0;
            totalBytes += sz;
            if (k === STORAGE_KEY) mainBytes = sz;
            else if (k === 'fitcraft_progress_photos_v1') photosBytes = sz;
          });
        } catch (e) {}
        const mainKb = round1(mainBytes / 1024);
        const photosKb = round1(photosBytes / 1024);
        const totalKb = round1(totalBytes / 1024);
        const pctOf5Mb = clamp(Math.round((totalBytes / (5 * 1024 * 1024)) * 100), 0, 100);
        return { mainKb: mainKb, photosKb: photosKb, totalKb: totalKb, pctOf5Mb: pctOf5Mb };
      }

      // =========================================================
      // 2. Calculation Engine (BMR / TDEE / Navy BF / 1RM / Macros)
      // =========================================================
      const GOAL_PRESETS = {
        mild_cut: { id: 'mild_cut', label: '温和减脂 (-300 kcal)', delta: -300, defaultPro: 2.0, defaultFatPct: 25 },
        std_cut: { id: 'std_cut', label: '标准减脂 (-500 kcal)', delta: -500, defaultPro: 2.2, defaultFatPct: 25 },
        recomp: { id: 'recomp', label: '增肌减脂重组 (-150 kcal)', delta: -150, defaultPro: 2.1, defaultFatPct: 26 },
        lean_bulk: { id: 'lean_bulk', label: '干净增肌 (+250 kcal)', delta: 250, defaultPro: 1.9, defaultFatPct: 25 },
        fast_bulk: { id: 'fast_bulk', label: '高效增肌 (+400 kcal)', delta: 400, defaultPro: 1.8, defaultFatPct: 25 }
      };

      const ACTIVITY_LEVELS = [
        { value: 1.2, label: '1.2 · 久坐办公（几乎不运动）' },
        { value: 1.375, label: '1.375 · 轻度活动（每周运动 1-3 天）' },
        { value: 1.55, label: '1.55 · 中度活动（每周训练 3-5 天）' },
        { value: 1.725, label: '1.725 · 高度活跃（每周高强度 6-7 天）' },
        { value: 1.9, label: '1.9 · 极高强度（体力劳动+每日双练）' }
      ];

      const CalcEngine = {
        mifflinBMR(profile) {
          const w = Math.max(30, Number(profile.weight) || 70);
          const h = Math.max(120, Number(profile.height) || 170);
          const a = clamp(Number(profile.age) || 28, 14, 90);
          const s = profile.gender === 'female' ? -161 : 5;
          return Math.round(10 * w + 6.25 * h - 5 * a + s);
        },
        katchBMR(profile) {
          const w = Math.max(30, Number(profile.weight) || 70);
          const bf = Number(profile.bodyFat);
          if (!bf || bf <= 3 || bf >= 60) return null;
          const lbm = w * (1 - bf / 100);
          return Math.round(370 + 21.6 * lbm);
        },
        navyBodyFat(gender, heightCm, waistCm, neckCm, hipCm) {
          const h = Number(heightCm);
          const w = Number(waistCm);
          const n = Number(neckCm);
          const hp = Number(hipCm);
          if (!h || !w || !n) return null;
          if (gender === 'female') {
            if (!hp || (w + hp - n) <= 0) return null;
            const res = 495 / (1.29579 - 0.35004 * Math.log10(w + hp - n) + 0.22100 * Math.log10(h)) - 450;
            return isFinite(res) ? clamp(round1(res), 8, 55) : null;
          } else {
            if ((w - n) <= 0) return null;
            const res = 495 / (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) - 450;
            return isFinite(res) ? clamp(round1(res), 4, 50) : null;
          }
        },
        bmiInfo(weightKg, heightCm) {
          const hM = Math.max(1.2, (Number(heightCm) || 170) / 100);
          const w = Math.max(30, Number(weightKg) || 70);
          const bmi = round1(w / (hM * hM));
          let label = '标准范围';
          let tone = 'success';
          if (bmi < 18.5) { label = '偏瘦'; tone = 'warning'; }
          else if (bmi >= 28) { label = '肥胖区间'; tone = 'error'; }
          else if (bmi >= 24) { label = '偏重/肌肉偏多'; tone = 'warning'; }
          return { bmi, label, tone };
        },
        calculateTargets(profile, isTrainingDay) {
          const mifflin = this.mifflinBMR(profile);
          const katch = this.katchBMR(profile);
          const useKatch = profile.bmrFormula === 'katch' && katch !== null;
          const bmr = useKatch ? katch : mifflin;
          const activity = Number(profile.activity) || 1.55;
          const tdee = Math.round(bmr * activity);
          const goalCfg = GOAL_PRESETS[profile.goal] || GOAL_PRESETS.recomp;
          const adaptiveKcalOffset = Math.max(-450, Math.min(450, Number(profile.adaptiveKcalOffset) || 0));
          let targetCalories = Math.max(1200, Math.round(tdee + goalCfg.delta + adaptiveKcalOffset));
          if (profile.carbCycling) {
            targetCalories = Math.round(targetCalories * (isTrainingDay ? 1.1 : 0.9));
          }
          const w = Math.max(30, Number(profile.weight) || 70);
          const proPerKg = clamp(Number(profile.proteinPerKg) || goalCfg.defaultPro, 1.2, 2.8);
          const fatPct = clamp(Number(profile.fatPct) || goalCfg.defaultFatPct, 15, 45);
          const proteinG = Math.round(w * proPerKg);
          const fatG = Math.round((targetCalories * (fatPct / 100)) / 9);
          const remainCal = Math.max(120, targetCalories - proteinG * 4 - fatG * 9);
          const carbsG = Math.round(remainCal / 4);
          const waterMl = Math.round(w * 35);

          // Timeline estimate (7700 kcal ≈ 1 kg tissue)
          const diffKg = round1((Number(profile.targetWeight) || w) - w);
          let etaText = '当前已处于目标体重附近';
          if (Math.abs(diffKg) >= 0.5) {
            const dailyDiff = goalCfg.delta;
            if ((diffKg < 0 && dailyDiff < 0) || (diffKg > 0 && dailyDiff > 0)) {
              const daysNeeded = Math.round(Math.abs(diffKg * 7700 / dailyDiff));
              const weeks = round1(daysNeeded / 7);
              const etaDate = addDaysStr(getLocalDateStr(), daysNeeded);
              etaText = '约 ' + weeks + ' 周（预计 ' + etaDate + ' 达成）';
            } else {
              etaText = '当前热量方向与目标体重方向不一致，请调整目标模式';
            }
          }

          return {
            mifflin, katch, bmr, tdee, targetCalories, adaptiveKcalOffset,
            proteinG, fatG, carbsG, waterMl, etaText,
            lbm: profile.bodyFat ? round1(w * (1 - Number(profile.bodyFat) / 100)) : null,
            fatMass: profile.bodyFat ? round1(w * (Number(profile.bodyFat) / 100)) : null
          };
        },
        estimate1RM(weight, reps) {
          const w = Number(weight) || 0;
          const r = Number(reps) || 0;
          if (w <= 0 || r <= 0) return { epley: 0, brzycki: 0, avg: 0 };
          if (r === 1) return { epley: round1(w), brzycki: round1(w), avg: round1(w) };
          const epley = w * (1 + r / 30);
          const brzycki = r < 37 ? (w * 36) / (37 - r) : epley;
          const avg = (epley + brzycki) / 2;
          return { epley: round1(epley), brzycki: round1(brzycki), avg: round1(avg) };
        },
        movingAverage(points, windowSize) {
          const size = windowSize || 7;
          return points.map(function (pt, idx) {
            const start = Math.max(0, idx - size + 1);
            const slice = points.slice(start, idx + 1);
            const sum = slice.reduce(function (acc, x) { return acc + x.weight; }, 0);
            return { date: pt.date, avg: round1(sum / slice.length) };
          });
        }
      };


      const {
        MUSCLE_LABELS, EQUIP_LABELS, DIFF_LABELS, EXERCISES,
        ALLOW_INLINE_YT_EMBED, ALLOW_INLINE_BILI_EMBED, EXERCISE_VIDEOS, EXERCISE_MAP,
        GLOSSARY_CAT_LABELS, FITNESS_GLOSSARY, GLOSSARY_MAP,
        PLANS, CARDIO_CATEGORIES, CARDIO_INTENSITIES, CARDIO_SPORTS, CARDIO_SPORT_MAP,
        FOOD_CATEGORIES, FOODS, FOOD_MAP, MEAL_NAMES, REGION_LABELS, NHC_GUIDE_DATA,
        MEAL_TEMPLATES, SEASON_LABELS, DIET_FLAVOR_LABELS, DIET_STAPLE_LABELS,
        DIET_SNACK_LABELS, DIET_TEMPLATE_META
      } = window.FitCraftData;
      const INSIGHTS = window.FitCraftInsights || {};
      const PRO = window.FitCraftPro || {};

      // =========================================================
      // 6. Demo Seed Generator & State Initialization
      // =========================================================
      const DEFAULT_SLEEP_PREFS = {
        wakeTarget: '07:00',
        chronotype: 'balanced',
        workoutSlot: 'evening',
        issue: 'none',
        caffeineHabit: 'moderate'
      };

      const SLEEP_CHRONOTYPES = {
        early: { label: '早睡早起型（百灵鸟）', desc: '22:00 前易困，清晨精力最充沛' },
        balanced: { label: '常规作息型', desc: '23:00 左右入睡，07:00 左右起床' },
        late: { label: '偏晚睡型（夜猫子）', desc: '深夜思维活跃，习惯 00:00 后入睡' }
      };

      const SLEEP_WORKOUT_SLOTS = {
        morning: { label: '早晨训练（06:30-10:00）' },
        afternoon: { label: '午间/下午训练（12:00-17:30）' },
        evening: { label: '傍晚训练（17:30-20:30）' },
        late_night: { label: '晚间训练（20:30 以后）' }
      };

      const SLEEP_ISSUES = {
        none: { label: '整体良好，追求更高修复效率' },
        hard_fall_asleep: { label: '入睡困难（躺床超 30 分钟睡不着）' },
        wake_midnight: { label: '易醒多梦 / 半夜醒来难再入睡' },
        short_sleep: { label: '熬夜加班 / 总时长长期不足 7 小时' },
        morning_fatigue: { label: '睡够时间但晨起依然困倦乏力' }
      };

      const SLEEP_CAFFEINE_LEVELS = {
        none: { label: '基本不喝咖啡/氮泵/浓茶' },
        light: { label: '轻度（仅上午 1 杯咖啡/茶）' },
        moderate: { label: '中度（1-2 杯咖啡或练前氮泵）' },
        heavy: { label: '重度（下午/晚间也常喝咖啡或高咖啡因氮泵）' }
      };

      const SLEEP_FACTOR_LABELS = {
        late_caffeine: { label: '午后/晚间咖啡因', type: 'neg' },
        late_workout: { label: '睡前2h内高强度练', type: 'neg' },
        late_screen: { label: '睡前刷手机蓝光', type: 'neg' },
        heavy_dinner: { label: '睡前大餐/夜宵', type: 'neg' },
        stress: { label: '焦虑/压力偏大', type: 'neg' },
        alcohol: { label: '晚间饮酒', type: 'neg' },
        good_winddown: { label: '睡前放松仪式', type: 'pos' },
        morning_sun: { label: '晨起户外光照', type: 'pos' }
      };

      function ensureSleepState(st) {
        if (!st || typeof st !== 'object') return st;
        if (!Array.isArray(st.sleepLogs)) st.sleepLogs = [];
        st.sleepPrefs = Object.assign({}, DEFAULT_SLEEP_PREFS, st.sleepPrefs || {});
        return st;
      }

      // Posture Assessment & Correction Knowledge Base (inspired by GitHub alcoholWipe/posture-assessment, body_posture_analysis & NASM-CES)
      const POSTURE_PROBLEMS = {
        head_forward: {
          id: 'head_forward',
          name: '头前引 / 乌龟颈（上交叉倾向）',
          en: 'Forward Head Posture (FHP)',
          metricLabel: '头前倾角（正常 < 15°）',
          cause: '长期低头看手机/电脑导致颈前表浅肌缩短、深层颈屈肌与下斜方肌被拉长抑制',
          tightMuscles: ['胸锁乳突肌', '枕下肌群', '上斜方肌', '胸小肌'],
          weakMuscles: ['深层颈屈肌（颈长肌）', '中下斜方肌', '菱形肌'],
          gymWarning: '练卧推、推肩和划船时容易不自觉抬头探颈，导致颈后酸胀与肩峰受压；建议全组微收双下巴贴稳靠背。',
          biliBv: 'BV1DfhyzzErf',
          biliTitle: '全身功能性筛查与跟练④——头前移',
          biliUp: '凯圣王',
          stretches: [
            { name: '颈部水平后缩（Chin Tuck 靠墙收下巴）', sets: '3组 × 15次（每次保持5秒）', sec: 45, cue: '背部贴墙，水平向后平移下巴挤出轻微双下巴，切勿低头或抬头。' },
            { name: '门框胸大肌/胸小肌松解拉伸', sets: '每侧 3组 × 30秒', sec: 30, cue: '屈肘 90° 扶门框缓慢前探，主动沉肩不耸肩，缓解前侧拉扯。', exId: 'st_chest_doorway' }
          ],
          strengths: [
            { name: '仰卧深层颈屈肌微点头激活', sets: '3组 × 10次（每次保持5秒）', sec: 45, cue: '仰卧轻点下巴（极小幅度做“Yes”动作），手指轻触颈侧确认胸锁乳突肌不鼓起。' },
            { name: '俯卧 Y-T-W 肩胛稳定训练', sets: '每姿势 3组 × 10次（顶峰停3秒）', sec: 60, cue: '拇指朝上、靠肩胛骨向后下方收紧抬起双臂约 5cm，严禁耸肩借力。' }
          ]
        },
        rounded_shoulders: {
          id: 'rounded_shoulders',
          name: '圆肩含胸 / 肱骨前移',
          en: 'Rounded Shoulders & Humeral Anterior Glide',
          metricLabel: '肩峰前移/圆肩角（正常 < 15°）',
          cause: '久坐伏案或“只练胸不练背”导致胸小肌与肩内旋肌过紧，胸椎屈曲僵硬、肩袖外旋与背肌薄弱',
          tightMuscles: ['胸大肌', '胸小肌', '背阔肌（内旋纤维）', '肩胛下肌'],
          weakMuscles: ['中下斜方肌', '菱形肌', '冈下肌/小圆肌（肩外旋）'],
          gymWarning: '卧推下放底端容易“肩前顶”引发肩峰撞击！练胸前务必先做胸椎伸展 + 弹力带外旋，卧推落点不过度靠近锁骨。',
          biliBv: 'BV1ExYxzTEWy',
          biliTitle: '【全身功能性筛查与跟练②——肱骨前移】',
          biliUp: '凯圣王',
          stretches: [
            { name: '门框/墙角胸小肌深度拉伸', sets: '每侧 3组 × 30秒', sec: 30, cue: '肘部略高于肩呈 120° 贴墙角，身体微转向对侧打开胸前链。', exId: 'st_chest_doorway' },
            { name: '泡沫轴胸椎伸展 / 猫牛式开胸', sets: '3组 × 10次慢呼吸', sec: 45, cue: '把泡沫轴垫在中上背，双手抱头吸气打开胸廓，腰椎保持稳定不折腰。', exId: 'wu_cat_cow' }
          ],
          strengths: [
            { name: '绳索面拉（外旋优先版）', sets: '3组 × 15次（轻重量停顿2秒）', sec: 45, cue: '拉向额头两侧同时主动做“举手投降”外旋，重点激活肩后束与肩袖。', exId: 'face_pull' },
            { name: '靠墙天使（Wall Angels）', sets: '3组 × 12次', sec: 45, cue: '臀、上背、后脑勺贴墙，双臂呈 W→Y 沿墙缓慢上滑，保持手背尽量贴墙且不顶腰。' }
          ]
        },
        winged_scapula: {
          id: 'winged_scapula',
          name: '翼状肩胛（肩胛骨内侧翘起）',
          en: 'Scapular Winging',
          metricLabel: '推墙测试肩胛贴合度',
          cause: '前锯肌与下斜方肌失活导致肩胛骨无法紧贴胸廓，抬手或卧推时肩胛内缘向后翘起',
          tightMuscles: ['胸小肌', '肩胛提肌'],
          weakMuscles: ['前锯肌', '下斜方肌'],
          gymWarning: '卧推、双杠臂屈伸与推肩时肩胛稳定性下降，极易肩前痛；建议把肩胛俯卧撑纳入每次推日热身第 1 个动作。',
          biliBv: 'BV1gYXAYYEzj',
          biliTitle: '翼状肩胛调整详解',
          biliUp: '凯圣王',
          stretches: [
            { name: '筋膜球松解胸小肌（锁骨外下方）', sets: '每侧 60 秒', sec: 60, cue: '靠墙用筋膜球轻压喙突外下方痛点，配合缓慢深呼吸释放前侧拉力。' }
          ],
          strengths: [
            { name: '肩胛俯卧撑 / 靠墙推墙前引', sets: '3组 × 15次（顶峰保持2秒）', sec: 45, cue: '全程锁定直臂，只做肩胛骨向两侧肋骨方向“推开贴紧”的前引动作。', exId: 'scapular_push_up' },
            { name: '弹力带前锯肌靠墙上滑（Wall Slide）', sets: '3组 × 12次', sec: 45, cue: '前臂套迷你弹力带贴墙向上推滑，感受腋下肋骨外侧酸胀发力。' }
          ]
        },
        pelvic_anterior: {
          id: 'pelvic_anterior',
          name: '骨盆前倾 / 下交叉综合征（塌腰凸腹）',
          en: 'Anterior Pelvic Tilt (APT)',
          metricLabel: '骨盆前移偏移（正常 < 6%）',
          cause: '长期久坐导致髂腰肌与股直肌缩短紧张、竖脊肌代偿僵硬，同时臀大肌与深层腹横肌处于抑制状态',
          tightMuscles: ['髂腰肌', '股直肌', '下背竖脊肌'],
          weakMuscles: ['臀大肌', '腹横肌（深层核心）', '腘绳肌'],
          gymWarning: '深蹲、硬拉与站姿推举时极易过度反弓塌腰压迫腰椎！训练前务必做“收肋骨+轻微骨盆后倾”腹压激活。',
          biliBv: 'BV1nv4y177sQ',
          biliTitle: '【体态康复系列②】骨盆前倾的自我筛查与解决方案！！！！',
          biliUp: '凯圣王',
          stretches: [
            { name: '跪姿弓步髂腰肌拉伸（骨盆后倾锁定）', sets: '每侧 3组 × 30秒', sec: 30, cue: '先夹紧后侧臀部做骨盆后倾，再极小幅度前移重心，拉伸感在大腿根前侧而非顶腰。', exId: 'st_quad_hipflexor' },
            { name: '婴儿式 / 跪姿下背放松呼吸', sets: '3组 × 30秒', sec: 30, cue: '臀部坐向脚跟，吸气把气体撑向后腰两侧，舒缓紧张竖脊肌。' }
          ],
          strengths: [
            { name: '死虫式（腰椎紧贴地面抗伸展）', sets: '3组 × 10次/侧', sec: 45, cue: '呼气时把肋骨下压、下背死死压实地面，再缓慢伸出对侧手脚，腰离地立即缩回幅度。', exId: 'dead_bug' },
            { name: '骨盆后倾臀桥（防顶腰版）', sets: '3组 × 15次（顶峰夹臀2秒）', sec: 45, cue: '先卷尾骨离开地面再推髋，顶部肩-髋-膝成一条直线，切忌挺肚顶腰。', exId: 'glute_bridge' }
          ]
        },
        shoulder_imbalance: {
          id: 'shoulder_imbalance',
          name: '高低肩 / 骨盆侧倾（左右不对称）',
          en: 'Shoulder & Pelvic Asymmetry',
          metricLabel: '肩/髋水平倾斜角（正常 < 2.5°）',
          cause: '长期单肩背包、惯用手侧倾用鼠标或习惯性单腿站立，导致一侧上斜方肌/腰方肌过紧、对侧下斜方肌/臀中肌薄弱',
          tightMuscles: ['偏高侧上斜方肌', '偏高髋侧腰方肌'],
          weakMuscles: ['偏低侧下斜方肌/前锯肌', '偏低髋侧臀中肌'],
          gymWarning: '双侧杠铃深蹲/卧推易出现“歪杠”代偿；建议短期增加单臂哑铃划船、保加利亚分腿蹲等单侧动作平衡左右力线。',
          biliBv: 'BV1UX4y1S7oh',
          biliTitle: '【体态康复系列①】高低肩深度解析，自我手法调整！！',
          biliUp: '凯圣王',
          stretches: [
            { name: '偏高侧上斜方肌拉伸', sets: '偏高侧 3组 × 30秒', sec: 30, cue: '坐直将偏高侧手压在臀下固定沉肩，对侧手轻引头部向对侧耳贴肩方向倾倒。' },
            { name: '腰方肌站姿扶墙侧弯拉伸', sets: '偏高髋侧 3组 × 30秒', sec: 30, cue: '一手扶墙、紧张侧手臂举过头向对侧侧弯，骨盆保持中立不旋转。' }
          ],
          strengths: [
            { name: '单侧俯卧 Y 字（强化偏低侧下斜方肌）', sets: '偏低侧 3组 × 12次', sec: 45, cue: '俯卧沉肩，用肩胛下沉内收力量轻抬手臂，杜绝颈部代偿。' },
            { name: '侧卧髋外展 / 弹力带蚌式开合（臀中肌）', sets: '薄弱侧 3组 × 15次', sec: 45, cue: '骨盆垂直地面不向后翻倒，慢速抬腿感受臀外侧酸胀。' }
          ]
        },
        knee_hyperextension: {
          id: 'knee_hyperextension',
          name: '膝关节超伸（站立锁死反弓）',
          en: 'Knee Hyperextension (Genu Recurvatum)',
          metricLabel: '膝超伸角（正常 > -5°）',
          cause: '长期站立习惯把膝盖向后顶死省力，导致小腿与腘绳肌张力异常、股四头肌离心控制与臀肌支撑不足',
          tightMuscles: ['腓肠肌/小腿三头肌', '腘绳肌止点紧张'],
          weakMuscles: ['股四头肌（股内侧肌离心控制）', '臀大肌', '臀中肌'],
          gymWarning: '倒蹬机腿举、哈克深蹲与硬拉顶峰严禁彻底锁死膝关节！始终保留 3°–5° 微屈承重缓冲。',
          biliBv: 'BV1v4411M7fY',
          biliTitle: '最详细的小腿拉伸和热身教学｜减缓疲劳与改善小腿紧张',
          biliUp: '一拳超人张正阳',
          stretches: [
            { name: '小腿腓肠肌与比目鱼肌双层拉伸', sets: '每侧 3组 × 30秒', sec: 30, cue: '先直膝再屈膝推墙拉伸，释放小腿后侧对膝关节的向后拉扯力。', exId: 'st_calf_release' }
          ],
          strengths: [
            { name: '靠墙静蹲（膝关节微屈离心稳定）', sets: '3组 × 35–45秒', sec: 45, cue: '膝盖对准第二脚趾不内扣，背部贴墙，建立股四头肌安全承重模式。' },
            { name: '单腿微蹲控制（15°–20°小幅度）', sets: '每侧 3组 × 12次', sec: 45, cue: '支撑腿站起时主动停在微屈 5°，彻底戒掉站立锁膝习惯。' }
          ]
        },
        leg_alignment: {
          id: 'leg_alignment',
          name: 'X/O 型腿倾向 / 足弓塌陷（膝内扣）',
          en: 'Knee Valgus / Foot Pronation',
          metricLabel: '下肢力线与过顶深蹲膝轨迹',
          cause: '臀中肌/髋外旋肌无力加上足底内在肌松弛（扁平足/足外翻），导致深蹲或走路时膝盖向内塌陷',
          tightMuscles: ['大腿内收肌群', '阔筋膜张肌（TFL）', '腓骨长短肌'],
          weakMuscles: ['臀中肌/髋外旋肌', '胫骨后肌', '足底内在肌'],
          gymWarning: '深蹲、箭步蹲与保加利亚蹲时务必“脚掌三点抓地 + 膝盖顺第 2-3 脚趾方向主动外展”，禁止膝盖内扣！',
          biliBv: 'BV1at421P7g4',
          biliTitle: 'X型腿详解',
          biliUp: '凯圣王',
          stretches: [
            { name: '青蛙趴 / 内收肌动态松解', sets: '3组 × 30秒', sec: 30, cue: '双膝打开屈膝 90°，缓慢前后移动髋部放松大腿内侧紧张。' }
          ],
          strengths: [
            { name: '弹力带侧走（怪物走 · 臀中肌强化）', sets: '每侧 3组 × 12步', sec: 45, cue: '弹力带套于双膝上方，半蹲保持膝盖外撑对抗弹力带，不让膝盖内扣。' },
            { name: '缩足抓地训练（Short Foot 足弓激活）', sets: '3组 × 15次（保持5秒）', sec: 45, cue: '赤脚站立，大脚趾球与脚跟压地，主动将足弓向上拱起但不蜷曲脚趾。' }
          ]
        },
        possible_scoliosis: {
          id: 'possible_scoliosis',
          name: '疑似脊柱侧弯 / 躯干明显侧偏',
          en: 'Possible Scoliosis (Medical Screening Alert)',
          metricLabel: '脊柱侧向偏移 / 亚当斯前屈测试',
          cause: '可能由功能性代偿或结构性脊柱侧弯引起，体表自测仅作初筛',
          tightMuscles: [],
          weakMuscles: [],
          isMedicalAlert: true,
          gymWarning: '⚠️ 安全红线：疑似脊柱侧弯不建议自行盲目做大重量脊柱纵向压缩（大重量背蹲/硬拉）或随意单侧拉伸，请先前往三甲医院康复医学科/骨科拍摄站立位全脊柱 X 光片评估 Cobb 角，并在专业物理治疗师指导下制定施罗特（Schroth）等针对性矫正方案。',
          biliBv: 'BV1HQ4y147Lx',
          biliTitle: '给自己做个评估【训练开始的第一步】',
          biliUp: '凯圣王',
          stretches: [
            { name: '对称性呼吸放松（避免单侧暴力掰腰）', sets: '每日 5 分钟', sec: 60, cue: '保持温和对称的胸廓扩展深呼吸，在明确侧弯分型前不做盲目不对称负重。' }
          ],
          strengths: [
            { name: '安全中立位核心稳定（死虫式/鸟狗式）', sets: '3组 × 10次（无痛前提）', sec: 45, cue: '在脊柱中立、无任何麻木或刺痛的前提下轻度建立核心保护，尽快完成线下医学评估。', exId: 'dead_bug' }
          ]
        }
      };

      const POSTURE_SELF_CHECKS = [
        { key: 'head_forward', title: '1. 贴墙测试 · 头前引 / 乌龟颈', how: '脚跟距墙 5cm，臀部与上背自然贴墙站直：看后脑勺能否轻松自然贴墙？', opts: ['轻松贴墙（正常）', '需刻意用力才能贴（轻度）', '贴墙困难或下巴被迫上扬（明显）'] },
        { key: 'rounded_shoulders', title: '2. 自然垂手测试 · 圆肩含胸', how: '放松自然站立双臂垂于体侧：观察大拇指朝向与侧面耳-肩是否对齐？', opts: ['拇指朝前、耳肩对齐（正常）', '拇指偏内约 45°（轻度圆肩）', '手背几乎朝前、明显驼背（明显）'] },
        { key: 'winged_scapula', title: '3. 推墙测试 · 翼状肩胛', how: '双手撑墙轻推或手背贴腰时，请旁人/侧镜看肩胛骨内侧缘是否明显翘起？', opts: ['紧贴背部无翘起（正常）', '轻度边缘突起（轻度）', '明显像翅膀般翘起且推胸易肩痛（明显）'] },
        { key: 'pelvic_anterior', title: '4. 贴墙腰隙测试 · 骨盆前倾', how: '臀部与上背贴墙站立，把手掌平伸进腰后缝隙：能塞进多少？', opts: ['刚好 1 个手掌厚（正常）', '能轻松塞进 1 个拳头（轻度前倾）', '超 1 拳、小腹前凸且久站腰酸（明显）'] },
        { key: 'shoulder_imbalance', title: '5. 正镜水平测试 · 高低肩 / 骨盆侧倾', how: '自然放松正对镜子，观察双侧锁骨/肩峰与裤腰左右是否水平？', opts: ['基本水平对称（正常）', '一侧略高约 1–2cm（轻度）', '肉眼明显一高一低或长短腿感（明显）'] },
        { key: 'knee_hyperextension', title: '6. 侧面站姿测试 · 膝关节超伸', how: '自然放松站立照侧面镜：膝盖是否习惯性向后顶死反弓成“C”形？', opts: ['髋-膝-踝呈直线微松（正常）', '偶尔习惯锁膝后顶（轻度）', '明显反弓超伸、小腿前倾紧张（明显）'] },
        { key: 'leg_alignment', title: '7. 并腿/深蹲测试 · X/O型腿与足弓', how: '自然并腿站立或徒手深蹲：是否膝内扣（X腿）、膝间距大（O腿）或足弓塌陷？', opts: ['下肢力线直、深蹲不内扣（正常）', '疲劳时轻微膝内扣或足弓偏低（轻度）', '明显 X/O 腿或扁平足内翻（明显）'] },
        { key: 'possible_scoliosis', title: '8. 亚当斯前屈初筛 · 脊柱侧弯排查', how: '双脚并拢直膝慢慢弯腰 90° 双臂自然下垂，请旁人从背后看左右背部是否等高？', opts: ['左右背部平整对称（正常）', '轻微高低差，无疼痛（建议复查）', '一侧背部明显隆起“剃刀背”（务必就医）'] }
      ];

      const DEFAULT_POSTURE_SELF_CHECKS = {
        head_forward: 0,
        rounded_shoulders: 0,
        winged_scapula: 0,
        pelvic_anterior: 0,
        shoulder_imbalance: 0,
        knee_hyperextension: 0,
        leg_alignment: 0,
        possible_scoliosis: 0
      };

      function ensurePostureState(st) {
        if (!st || typeof st !== 'object') return st;
        if (!Array.isArray(st.postureLogs)) st.postureLogs = [];
        return st;
      }

      function createBlankState() {
        const st = {
          version: 1,
          theme: 'light',
          isDemoMode: false,
          profile: {
            gender: 'male',
            age: 28,
            height: 175,
            weight: 74,
            targetWeight: 70,
            bodyFat: 18.5,
            activity: 1.55,
            goal: 'recomp',
            bmrFormula: 'mifflin',
            carbCycling: false,
            proteinPerKg: 2.0,
            fatPct: 25,
            adaptiveKcalOffset: 0
          },
          activePlanId: 'ul_gym_4',
          planOverrides: {},
          matcherPrefs: {
            goal: 'recomp',
            level: 'intermediate',
            days: 4,
            equip: 'gym'
          },
          activeDietPlanId: '',
          dietPrefs: {
            region: 'auto',
            flavor: 'balanced',
            staple: 'mixed',
            snackMode: 'auto',
            scaleToTarget: true
          },
          sleepPrefs: Object.assign({}, DEFAULT_SLEEP_PREFS),
          sleepLogs: [],
          postureLogs: [],
          workouts: [],
          activeWorkout: null,
          nutritionLogs: {},
          customFoods: [],
          bodyLogs: [],
          habits: {}
        };
        if (INSIGHTS.ensureExtendedState) INSIGHTS.ensureExtendedState(st);
        if (PRO.ensureProState) PRO.ensureProState(st);
        return st;
      }

      function createDemoState() {
        const today = getLocalDateStr();
        const state = createBlankState();
        state.isDemoMode = true;

        // 7-day body logs (gentle downward trend from 75.2 to 74.0)
        const weights = [75.2, 74.9, 75.0, 74.6, 74.5, 74.2, 74.0];
        const waists = [85.0, 84.8, 84.8, 84.5, 84.3, 84.1, 83.9];
        const bfs = [19.4, 19.2, 19.2, 18.9, 18.8, 18.6, 18.5];
        for (let i = 0; i < 7; i++) {
          const d = addDaysStr(today, -(6 - i));
          state.bodyLogs.push({
            id: 'demo_b_' + i,
            date: d,
            weight: weights[i],
            bodyFat: bfs[i],
            waist: waists[i],
            hip: 96.5 - i * 0.1,
            chest: 99.0 + (i >= 4 ? 0.2 : 0),
            arm: 34.5,
            thigh: 56.2,
            note: i === 0 ? '初始起点打卡' : (i === 6 ? '早晨空腹状态不错' : '')
          });
        }

        // 4 historical workouts over last 10 days
        state.workouts = [
          {
            id: 'demo_w_1',
            date: addDaysStr(today, -9),
            title: '上肢 A（力量推拉基础）',
            durationMin: 56,
            caloriesBurned: 310,
            exercises: [
              { exerciseId: 'barbell_bench_press', sets: [{ weight: 60, reps: 8, rpe: 8, done: true }, { weight: 60, reps: 8, rpe: 8, done: true }, { weight: 60, reps: 7, rpe: 8.5, done: true }] },
              { exerciseId: 'lat_pulldown', sets: [{ weight: 50, reps: 10, rpe: 8, done: true }, { weight: 50, reps: 10, rpe: 8, done: true }, { weight: 50, reps: 10, rpe: 8, done: true }] },
              { exerciseId: 'db_shoulder_press', sets: [{ weight: 16, reps: 10, rpe: 8, done: true }, { weight: 16, reps: 10, rpe: 8, done: true }, { weight: 16, reps: 9, rpe: 8.5, done: true }] },
              { exerciseId: 'db_lateral_raise', sets: [{ weight: 8, reps: 15, rpe: 8, done: true }, { weight: 8, reps: 15, rpe: 8.5, done: true }, { weight: 8, reps: 14, rpe: 9, done: true }] },
              { exerciseId: 'tricep_rope_pushdown', sets: [{ weight: 22.5, reps: 12, rpe: 8, done: true }, { weight: 22.5, reps: 12, rpe: 8, done: true }, { weight: 22.5, reps: 12, rpe: 8.5, done: true }] }
            ],
            cardio: [{ name: '爬坡快走', minutes: 20, met: 5.5, kcal: 136 }]
          },
          {
            id: 'demo_w_2',
            date: addDaysStr(today, -7),
            title: '下肢 A（深蹲主导+核心）',
            durationMin: 60,
            caloriesBurned: 350,
            exercises: [
              { exerciseId: 'barbell_back_squat', sets: [{ weight: 80, reps: 8, rpe: 8, done: true }, { weight: 80, reps: 8, rpe: 8, done: true }, { weight: 80, reps: 7, rpe: 8.5, done: true }] },
              { exerciseId: 'romanian_deadlift', sets: [{ weight: 70, reps: 10, rpe: 8, done: true }, { weight: 70, reps: 10, rpe: 8, done: true }, { weight: 70, reps: 10, rpe: 8, done: true }] },
              { exerciseId: 'leg_press', sets: [{ weight: 120, reps: 12, rpe: 8, done: true }, { weight: 120, reps: 12, rpe: 8, done: true }] },
              { exerciseId: 'hanging_leg_raise', sets: [{ weight: 0, reps: 12, rpe: 8, done: true }, { weight: 0, reps: 12, rpe: 8, done: true }, { weight: 0, reps: 10, rpe: 8.5, done: true }] }
            ],
            cardio: []
          },
          {
            id: 'demo_w_3',
            date: addDaysStr(today, -3),
            title: '上肢 B（上斜+背部厚度+手臂）',
            durationMin: 58,
            caloriesBurned: 325,
            exercises: [
              { exerciseId: 'incline_dumbbell_press', sets: [{ weight: 22, reps: 10, rpe: 8, done: true }, { weight: 22, reps: 10, rpe: 8, done: true }, { weight: 22, reps: 10, rpe: 8.5, done: true }] },
              { exerciseId: 'barbell_row', sets: [{ weight: 55, reps: 10, rpe: 8, done: true }, { weight: 55, reps: 10, rpe: 8, done: true }, { weight: 55, reps: 9, rpe: 8.5, done: true }] },
              { exerciseId: 'cable_chest_fly', sets: [{ weight: 15, reps: 15, rpe: 8, done: true }, { weight: 15, reps: 14, rpe: 8.5, done: true }] },
              { exerciseId: 'face_pull', sets: [{ weight: 17.5, reps: 15, rpe: 8, done: true }, { weight: 17.5, reps: 15, rpe: 8, done: true }] },
              { exerciseId: 'db_bicep_curl', sets: [{ weight: 12, reps: 12, rpe: 8, done: true }, { weight: 12, reps: 11, rpe: 8.5, done: true }] }
            ],
            cardio: [{ name: '爬坡快走', minutes: 20, met: 5.5, kcal: 136 }]
          },
          {
            id: 'demo_w_4',
            date: addDaysStr(today, -1),
            title: '上肢 A（渐进加重量）',
            durationMin: 62,
            caloriesBurned: 340,
            exercises: [
              { exerciseId: 'barbell_bench_press', sets: [{ weight: 62.5, reps: 8, rpe: 8, done: true }, { weight: 62.5, reps: 8, rpe: 8.5, done: true }, { weight: 62.5, reps: 8, rpe: 9, done: true }] },
              { exerciseId: 'lat_pulldown', sets: [{ weight: 52.5, reps: 10, rpe: 8, done: true }, { weight: 52.5, reps: 10, rpe: 8, done: true }, { weight: 52.5, reps: 10, rpe: 8.5, done: true }] },
              { exerciseId: 'db_shoulder_press', sets: [{ weight: 18, reps: 10, rpe: 8, done: true }, { weight: 18, reps: 9, rpe: 8.5, done: true }, { weight: 18, reps: 9, rpe: 9, done: true }] },
              { exerciseId: 'db_lateral_raise', sets: [{ weight: 9, reps: 14, rpe: 8.5, done: true }, { weight: 9, reps: 14, rpe: 8.5, done: true }, { weight: 9, reps: 13, rpe: 9, done: true }] },
              { exerciseId: 'tricep_rope_pushdown', sets: [{ weight: 25, reps: 12, rpe: 8, done: true }, { weight: 25, reps: 12, rpe: 8.5, done: true }] }
            ],
            cardio: [{ name: '功率车有氧', minutes: 15, met: 7.0, kcal: 130 }]
          }
        ];

        // Nutrition logs for past 6 days + today (so 7-day bar chart shines!)
        const sampleDays = [
          { offset: -6, entries: [{ meal: 'breakfast', foodId: 'boiled_egg', grams: 110 }, { meal: 'breakfast', foodId: 'oatmeal_dry', grams: 50 }, { meal: 'breakfast', foodId: 'skim_milk', grams: 250 }, { meal: 'lunch', foodId: 'shaxian_chicken_rice', grams: 450 }, { meal: 'dinner', foodId: 'basa_fish', grams: 200 }, { meal: 'dinner', foodId: 'sweet_potato', grams: 200 }, { meal: 'dinner', foodId: 'broccoli', grams: 200 }, { meal: 'snack', foodId: 'whey_protein', grams: 30 }] },
          { offset: -5, entries: [{ meal: 'breakfast', foodId: 'whole_wheat_bread', grams: 76 }, { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 }, { meal: 'breakfast', foodId: 'soy_milk', grams: 300 }, { meal: 'lunch', foodId: 'beef_shank', grams: 180 }, { meal: 'lunch', foodId: 'white_rice', grams: 200 }, { meal: 'lunch', foodId: 'spinach', grams: 200 }, { meal: 'dinner', foodId: 'shrimp_peeled', grams: 200 }, { meal: 'dinner', foodId: 'corn_cob', grams: 180 }, { meal: 'snack', foodId: 'greek_yogurt', grams: 150 }, { meal: 'snack', foodId: 'almonds', grams: 20 }] },
          { offset: -4, entries: [{ meal: 'breakfast', foodId: 'steamed_meat_bao', grams: 200 }, { meal: 'breakfast', foodId: 'soy_milk', grams: 300 }, { meal: 'lunch', foodId: 'salad_chicken_bowl', grams: 420 }, { meal: 'dinner', foodId: 'chicken_breast', grams: 180 }, { meal: 'dinner', foodId: 'white_rice', grams: 180 }, { meal: 'dinner', foodId: 'broccoli', grams: 200 }, { meal: 'snack', foodId: 'whey_protein', grams: 30 }, { meal: 'snack', foodId: 'banana', grams: 110 }] },
          { offset: -3, entries: [{ meal: 'breakfast', foodId: 'boiled_egg', grams: 110 }, { meal: 'breakfast', foodId: 'oatmeal_dry', grams: 60 }, { meal: 'breakfast', foodId: 'skim_milk', grams: 250 }, { meal: 'lunch', foodId: 'beef_noodle_clear', grams: 550 }, { meal: 'lunch', foodId: 'beef_shank', grams: 120 }, { meal: 'dinner', foodId: 'salmon', grams: 150 }, { meal: 'dinner', foodId: 'brown_rice', grams: 160 }, { meal: 'dinner', foodId: 'asparagus', grams: 150 }, { meal: 'snack', foodId: 'whey_protein', grams: 30 }] },
          { offset: -2, entries: [{ meal: 'breakfast', foodId: 'whole_wheat_bread', grams: 76 }, { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 }, { meal: 'breakfast', foodId: 'latte_unsweetened', grams: 350 }, { meal: 'lunch', foodId: 'chicken_breast', grams: 200 }, { meal: 'lunch', foodId: 'white_rice', grams: 200 }, { meal: 'lunch', foodId: 'broccoli', grams: 200 }, { meal: 'dinner', foodId: 'malatang_clean', grams: 500 }, { meal: 'snack', foodId: 'apple', grams: 180 }, { meal: 'snack', foodId: 'mixed_nuts', grams: 25 }] },
          { offset: -1, entries: [{ meal: 'breakfast', foodId: 'boiled_egg', grams: 110 }, { meal: 'breakfast', foodId: 'oatmeal_dry', grams: 50 }, { meal: 'breakfast', foodId: 'skim_milk', grams: 250 }, { meal: 'lunch', foodId: 'beef_shank', grams: 180 }, { meal: 'lunch', foodId: 'white_rice', grams: 200 }, { meal: 'lunch', foodId: 'broccoli', grams: 200 }, { meal: 'lunch', foodId: 'olive_oil', grams: 8 }, { meal: 'dinner', foodId: 'shrimp_peeled', grams: 200 }, { meal: 'dinner', foodId: 'sweet_potato', grams: 200 }, { meal: 'dinner', foodId: 'spinach', grams: 200 }, { meal: 'snack', foodId: 'whey_protein', grams: 30 }, { meal: 'snack', foodId: 'banana', grams: 100 }] },
          { offset: 0, entries: [{ meal: 'breakfast', foodId: 'boiled_egg', grams: 110 }, { meal: 'breakfast', foodId: 'oatmeal_dry', grams: 50 }, { meal: 'breakfast', foodId: 'skim_milk', grams: 250 }, { meal: 'lunch', foodId: 'chicken_breast', grams: 180 }, { meal: 'lunch', foodId: 'brown_rice', grams: 160 }, { meal: 'lunch', foodId: 'broccoli', grams: 200 }, { meal: 'lunch', foodId: 'olive_oil', grams: 5 }] }
        ];

        sampleDays.forEach(function (sd) {
          const dStr = addDaysStr(today, sd.offset);
          state.nutritionLogs[dStr] = sd.entries.map(function (item, idx) {
            return { id: 'demo_n_' + dStr + '_' + idx, meal: item.meal, foodId: item.foodId, grams: item.grams };
          });
        });

        // 7-day sleep logs (synced with habits)
        const demoSleeps = [
          { offset: -6, bedtime: '23:30', wakeTime: '07:00', durationHours: 7.5, quality: 4, awakenings: 0, napMin: 0, energy: 4, factors: ['good_winddown'], note: '按时关灯，入睡较快' },
          { offset: -5, bedtime: '00:15', wakeTime: '06:55', durationHours: 6.7, quality: 3, awakenings: 1, napMin: 20, energy: 3, factors: ['late_screen', 'stress'], note: '睡前刷手机偏晚，次日午休补觉20分钟' },
          { offset: -4, bedtime: '23:10', wakeTime: '07:10', durationHours: 8.0, quality: 5, awakenings: 0, napMin: 0, energy: 5, factors: ['good_winddown', 'morning_sun'], note: '下肢训练后深度恢复，精力充沛' },
          { offset: -3, bedtime: '23:45', wakeTime: '07:05', durationHours: 7.3, quality: 4, awakenings: 1, napMin: 15, energy: 4, factors: ['late_workout'], note: '傍晚加练有点兴奋，洗热水澡后睡着' },
          { offset: -2, bedtime: '00:30', wakeTime: '06:50', durationHours: 6.3, quality: 2, awakenings: 2, napMin: 25, energy: 3, factors: ['late_caffeine', 'late_screen'], note: '下午4点喝了冰美式，入睡明显推迟' },
          { offset: -1, bedtime: '23:12', wakeTime: '07:00', durationHours: 7.8, quality: 4, awakenings: 0, napMin: 0, energy: 4, factors: ['good_winddown', 'morning_sun'], note: '戒掉午后咖啡后睡眠明显更稳' },
          { offset: 0, bedtime: '23:25', wakeTime: '06:55', durationHours: 7.5, quality: 4, awakenings: 0, napMin: 0, energy: 4, factors: ['good_winddown'], note: '晨起状态良好，准备今日训练' }
        ];
        demoSleeps.forEach(function (sl, idx) {
          const dStr = addDaysStr(today, sl.offset);
          state.sleepLogs.push({
            id: 'demo_s_' + idx,
            date: dStr,
            bedtime: sl.bedtime,
            wakeTime: sl.wakeTime,
            durationHours: sl.durationHours,
            quality: sl.quality,
            awakenings: sl.awakenings,
            napMin: sl.napMin,
            energy: sl.energy,
            factors: sl.factors.slice(),
            note: sl.note
          });
          state.habits[dStr] = Object.assign({ waterMl: 2000, steps: 8000, sleepHours: sl.durationHours }, state.habits[dStr] || {}, { sleepHours: sl.durationHours });
        });

        // Demo posture assessment history (baseline vs re-check)
        state.postureLogs = [
          {
            id: 'demo_p_0',
            date: addDaysStr(today, -14),
            overallScore: 72,
            source: 'combined',
            metrics: { headForwardDeg: 21.5, roundedShoulderDeg: 18.0, pelvicForwardPct: 7.2, kneeHyperExtDeg: -3.0, shoulderTiltDeg: 2.8, pelvicTiltDeg: 1.5, spineDeviationPct: 2.0 },
            selfChecks: { head_forward: 2, rounded_shoulders: 1, winged_scapula: 0, pelvic_anterior: 1, shoulder_imbalance: 1, knee_hyperextension: 0, leg_alignment: 0, possible_scoliosis: 0 },
            issues: ['head_forward', 'rounded_shoulders', 'pelvic_anterior', 'shoulder_imbalance'],
            note: '久坐办公初测：头前引和轻度圆肩较明显'
          },
          {
            id: 'demo_p_1',
            date: addDaysStr(today, -1),
            overallScore: 84,
            source: 'combined',
            metrics: { headForwardDeg: 16.2, roundedShoulderDeg: 13.5, pelvicForwardPct: 5.4, kneeHyperExtDeg: -2.0, shoulderTiltDeg: 1.8, pelvicTiltDeg: 1.1, spineDeviationPct: 1.4 },
            selfChecks: { head_forward: 1, rounded_shoulders: 1, winged_scapula: 0, pelvic_anterior: 0, shoulder_imbalance: 0, knee_hyperextension: 0, leg_alignment: 0, possible_scoliosis: 0 },
            issues: ['head_forward', 'rounded_shoulders'],
            note: '坚持两周胸小肌拉伸+面拉+靠墙收下巴后明显改善'
          }
        ];

        // Today habits
        state.habits[today] = { waterMl: 1500, steps: 6400, sleepHours: 7.5 };
        state.habits[addDaysStr(today, -1)] = { waterMl: 2500, steps: 9200, sleepHours: 7.8 };
        if (INSIGHTS.ensureExtendedState) INSIGHTS.ensureExtendedState(state);
        if (PRO.ensureProState) PRO.ensureProState(state);
        state.habitChecks[today] = ['hab_creatine', 'hab_whey'];
        state.habitChecks[addDaysStr(today, -1)] = ['hab_creatine', 'hab_whey', 'hab_vitd_fish'];
        state.habitChecks[addDaysStr(today, -2)] = ['hab_creatine', 'hab_whey'];
        return state;
      }

      let appState = StorageAdapter.load();
      if (!appState || typeof appState !== 'object' || !appState.profile) {
        appState = createDemoState();
        StorageAdapter.save(appState);
      } else {
        ensureSleepState(appState);
        ensurePostureState(appState);
        if (INSIGHTS.ensureExtendedState) INSIGHTS.ensureExtendedState(appState);
        if (PRO.ensureProState) PRO.ensureProState(appState);
      }

      // Runtime UI state (not persisted)
      const uiState = {
        activeTab: 'dashboard',
        calculatorPreview: null,
        selectedPlanPreview: appState.activePlanId || 'ul_gym_4',
        selectedPlanDayIdx: getWeekdayIndex(getLocalDateStr()),
        planCategoryFilter: 'all',
        exFilters: { muscle: 'all', equipment: 'all', difficulty: 'all', search: '' },
        exViewMode: 'exercises',
        glossaryFilters: { category: 'all', search: '' },
        nutritionDate: getLocalDateStr(),
        foodAddMode: 'search',
        foodCategory: 'all',
        foodSearch: '',
        foodNameLookup: { loading: false, query: '', result: null, error: '' },
        selectedFoodId: 'chicken_breast',
        selectedFoodGrams: 180,
        selectedMeal: 'dinner',
        historyExId: 'barbell_bench_press',
        workoutHistoryFilter: 'all',
        cardioDraft: {
          category: 'ball',
          sportId: 'air_volleyball',
          intensity: 'moderate',
          minutes: 60,
          date: getLocalDateStr(),
          distanceKm: '',
          avgHr: '',
          note: '',
          customName: '',
          customMet: 5.5
        },
        recipeFilters: { region: 'all', season: 'all', kcalTier: 'all', snackFilter: 'all', importMode: 'replace', scaleToTarget: false },
        sleepDraft: {
          date: getLocalDateStr(),
          bedtime: '23:15',
          wakeTime: '07:00',
          quality: 4,
          awakenings: 0,
          napMin: 0,
          energy: 4,
          factors: ['good_winddown'],
          note: ''
        },
        posture: {
          view: 'side', // 'side' | 'front'
          photoDataUrl: '',
          photoBase64: '',
          photoMimeType: 'image/jpeg',
          useDemoSilhouette: true,
          sidePoints: {
            ear: { x: 0.56, y: 0.14 },
            shoulder: { x: 0.50, y: 0.25 },
            hip: { x: 0.52, y: 0.52 },
            knee: { x: 0.49, y: 0.74 },
            ankle: { x: 0.50, y: 0.92 }
          },
          frontPoints: {
            lShoulder: { x: 0.36, y: 0.25 },
            rShoulder: { x: 0.64, y: 0.265 },
            lHip: { x: 0.41, y: 0.52 },
            rHip: { x: 0.59, y: 0.525 },
            lAnkle: { x: 0.44, y: 0.91 },
            rAnkle: { x: 0.56, y: 0.91 }
          },
          activePointKey: 'ear',
          selfChecks: { head_forward: 1, rounded_shoulders: 1, winged_scapula: 0, pelvic_anterior: 0, shoulder_imbalance: 0, knee_hyperextension: 0, leg_alignment: 0, possible_scoliosis: 0 },
          note: '',
          aiLoading: false,
          aiReport: '',
          aiError: ''
        },
        photoScan: {
          dataUrl: '',
          base64: '',
          mimeType: 'image/jpeg',
          colorStats: null,
          scene: 'chinese_box',
          meal: 'lunch',
          recognizing: false,
          modeUsed: '',
          note: '',
          error: '',
          showConfig: false,
          testing: false,
          testResult: null,
          items: []
        },
        navyWaist: 84,
        navyNeck: 38,
        navyHip: 95,
        rmWeight: 60,
        rmReps: 8,
        timer: {
          visible: false,
          running: false,
          totalSec: 90,
          remainSec: 90,
          endAt: 0,
          autoStartOnSet: true,
          vibrateEnabled: true,
          modeLabel: '组间休息倒计时',
          intervalId: null,
          finished: false
        },
        insightsSub: 'review',
        reviewDays: 7,
        aiReviewText: '',
        aiReviewLoading: false,
        photoWall: {
          angle: 'all',
          beforeId: '',
          afterId: '',
          sliderPct: 50,
          date: getLocalDateStr(),
          uploadAngle: 'front',
          note: ''
        },
        barbellTool: { targetKg: 60, barKg: 20, exIdx: -1 },
        editingWorkoutId: '',
        editingFoodEntryId: '',
        heatmapDays: 91,
        labelScan: {
          tab: 'label',
          barcode: '',
          rawText: '',
          loading: false,
          error: '',
          note: '',
          name: '',
          grams: 100,
          kcal100: 0,
          p100: 0,
          c100: 0,
          f100: 0,
          category: 'snack'
        },
        grocery: {
          source: 'recommended',
          days: 7,
          scaleToTarget: true
        },
        healthImport: {
          rawText: '',
          parsed: null,
          error: ''
        }
      };

      function persistState(opts) {
        const options = opts || {};
        if (!options.keepUpdatedAt) {
          appState.updatedAt = Date.now();
        }
        StorageAdapter.save(appState);
        updateTopNotices();
        if (!options.skipCloudPush && typeof CloudSync !== 'undefined') {
          CloudSync.schedulePush();
        }
      }

      // =========================================================
      // 6B. Auto Cloud Sync Engine (GitHub Private Gist)
      // =========================================================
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

      const CloudSync = (function () {
        let cfg = loadCfg();
        let status = cfg.enabled ? 'ok' : 'idle'; // idle | ok | busy | pending | error | offline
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
          if (!appState.updatedAt) appState.updatedAt = Date.now();
          return Object.assign({}, appState, {
            _syncMeta: {
              app: 'FitCraft',
              schemaVersion: 1,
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
          const blank = createBlankState();
          const merged = Object.assign({}, blank, remoteState);
          merged.profile = Object.assign({}, blank.profile, remoteState.profile || {});
          merged.matcherPrefs = Object.assign({}, blank.matcherPrefs, remoteState.matcherPrefs || {});
          merged.dietPrefs = Object.assign({}, blank.dietPrefs, remoteState.dietPrefs || {});
          merged.sleepPrefs = Object.assign({}, blank.sleepPrefs, remoteState.sleepPrefs || {});
          if (!Array.isArray(merged.sleepLogs)) merged.sleepLogs = [];
          if (!Array.isArray(merged.postureLogs)) merged.postureLogs = [];
          if (!Array.isArray(merged.workouts)) merged.workouts = [];
          if (!Array.isArray(merged.bodyLogs)) merged.bodyLogs = [];
          if (!Array.isArray(merged.customFoods)) merged.customFoods = [];
          if (!merged.nutritionLogs || typeof merged.nutritionLogs !== 'object') merged.nutritionLogs = {};
          if (!merged.habits || typeof merged.habits !== 'object') merged.habits = {};
          if (INSIGHTS.ensureExtendedState) INSIGHTS.ensureExtendedState(merged);
          if (PRO.ensureProState) PRO.ensureProState(merged);
          appState = merged;
          dirty = false;
          persistState({ skipCloudPush: true, keepUpdatedAt: true });
          applyTheme();
          renderApp();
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
            const localTs = Number(appState.updatedAt) || 0;
            let action = 'synced';
            if (remote && ((appState.isDemoMode && !remote.state.isDemoMode) || remote.updatedAt > localTs)) {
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
              if (!options.silent) showToast('已将本机数据覆盖上传到云端');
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
              if (!options.silent) showToast('已从云端拉取最新数据并刷新本机');
              return { action: 'pulled' };
            }

            // Auto bidirectional sync
            const localTs = Number(appState.updatedAt) || 0;
            if (!remote) {
              await pushToGist(cfg.gistId, cfg.token);
              setStatus('ok', '');
              if (!options.silent) showToast('已初始化云端同步数据');
              return { action: 'pushed' };
            }

            const shouldPullDemo = appState.isDemoMode && !remote.state.isDemoMode;
            const shouldPushRealOverDemo = !appState.isDemoMode && remote.state.isDemoMode;

            if (shouldPullDemo || (!shouldPushRealOverDemo && remote.updatedAt > localTs + 1500)) {
              applyRemoteState(remote.state);
              cfg.lastSyncAt = Date.now();
              cfg.lastRemoteUpdatedAt = remote.updatedAt;
              saveCfg();
              setStatus('ok', '');
              if (options.fromPairing) showToast('手机云同步配对成功，已自动拉取云端最新记录！');
              else if (!options.silent) showToast('已从云端自动拉取另一端的新数据');
              return { action: 'pulled' };
            }

            if (shouldPushRealOverDemo || dirty || localTs > remote.updatedAt + 1500) {
              await pushToGist(cfg.gistId, cfg.token);
              setStatus('ok', '');
              if (options.fromPairing) showToast('云同步配对成功，已同步本机数据到云端！');
              else if (!options.silent) showToast('已同步最新记录到云端');
              return { action: 'pushed' };
            }

            cfg.lastSyncAt = Date.now();
            cfg.lastRemoteUpdatedAt = remote.updatedAt;
            saveCfg();
            setStatus('ok', '');
            if (options.fromPairing) showToast('云同步配对成功，当前已是最新数据！');
            else if (!options.silent) showToast('当前已是云端最新数据');
            return { action: 'noop' };
          } catch (err) {
            setStatus('error', err.message || '同步失败');
            if (!options.silent) showToast('云同步失败：' + (err.message || '请稍后重试'));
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

        function checkUrlPairingHash() {
          try {
            if (!window.location || !window.location.hash) return false;
            const h = window.location.hash;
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
          buildPairingCode: buildPairingCode,
          buildPairingUrl: buildPairingUrl,
          connect: connect,
          syncNow: syncNow,
          schedulePush: schedulePush,
          setAutoSync: setAutoSync,
          disconnect: disconnect,
          checkUrlPairingHash: checkUrlPairingHash,
          initAutoListeners: initAutoListeners
        };
      })();

      // =========================================================
      // 6C. Diet Photo Recognition Engine (Offline Smart Estimate + AI Vision API)
      // =========================================================
      const VISION_CFG_KEY = 'fitcraft_vision_cfg_v1';
      const VISION_PROVIDERS = {
        qwen: {
          label: '阿里云百炼 · 通义千问 VL（国内直连 · 浏览器可用 · 推荐）',
          url: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
          model: 'qwen3-vl-plus',
          keyHint: '填写阿里云百炼 API Key（sk-...），新用户含免费额度',
          setupUrl: 'https://bailian.console.aliyun.com/',
          corsDirect: true
        },
        siliconflow: {
          label: '硅基流动 SiliconFlow（国内直连 · 浏览器可用）',
          url: 'https://api.siliconflow.cn/v1/chat/completions',
          model: 'Qwen/Qwen3-VL-32B-Instruct',
          keyHint: '填写硅基流动 API Key（sk-...）',
          setupUrl: 'https://cloud.siliconflow.cn/',
          corsDirect: true
        },
        doubao: {
          label: '火山引擎 · 豆包视觉（国内直连 · 浏览器可用）',
          url: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
          model: 'doubao-1-5-vision-pro-32k-250115',
          keyHint: '填写火山方舟 API Key（模型名也可填接入点 ep-...）',
          setupUrl: 'https://console.volcengine.com/ark',
          corsDirect: true
        },
        gemini: {
          label: 'Google Gemini（免费额度高 · 浏览器可用 · 需可访问谷歌）',
          url: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
          model: 'gemini-2.5-flash',
          keyHint: '填写 Google AI Studio API Key（AIza...）',
          setupUrl: 'https://aistudio.google.com/apikey',
          corsDirect: true
        },
        openrouter: {
          label: 'OpenRouter（聚合多模型 · 浏览器可用）',
          url: 'https://openrouter.ai/api/v1/chat/completions',
          model: 'google/gemini-2.5-flash',
          keyHint: '填写 OpenRouter API Key（sk-or-...）',
          setupUrl: 'https://openrouter.ai/keys',
          corsDirect: true
        },
        zhipu: {
          label: '智谱开放平台（⚠️ 官方接口拦截浏览器跨域，需填转发代理）',
          url: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
          model: 'glm-4v-flash',
          keyHint: '填写智谱 API Key（注意：直连官方域名会被浏览器 CORS 拦截）',
          setupUrl: 'https://open.bigmodel.cn/',
          corsDirect: false,
          corsWarning: '实测智谱官方域名 open.bigmodel.cn 在浏览器预检（OPTIONS）缺少 CORS 响应头，纯网页无法直连，会触发 Failed to fetch 报错。推荐改用「阿里云百炼 · 通义千问 VL」「硅基流动」「火山豆包」或「Google Gemini」（均已实测支持浏览器直连）；若使用智谱 Key，请将下方接口地址改为支持跨域的转发代理地址。'
        },
        custom: {
          label: '自定义 OpenAI 兼容视觉接口',
          url: 'https://api.openai.com/v1/chat/completions',
          model: 'gpt-4o-mini',
          keyHint: '填写对应服务商的 API Key（接口需允许浏览器 CORS 跨域）',
          setupUrl: '',
          corsDirect: true
        }
      };

      const PHOTO_SCENES = {
        chinese_box: { label: '中式快餐 / 外卖盒饭 / 食堂打菜', hint: '自动包含主食、肉蛋主菜、配菜及隐形烹调油估算' },
        fitness_bowl: { label: '健身轻食 / 减脂便当 / 沙拉碗', hint: '偏向高蛋白低脂肉蛋、杂粮薯类与水煮/烤时蔬' },
        home_dishes: { label: '家常小炒 / 米饭配菜', hint: '偏向米饭 + 番茄炒蛋/炒肉片/清炒时蔬组合' },
        noodle_soup: { label: '粉面 / 饺子 / 汤面主食', hint: '自动区分汤面/粉面主食与配肉青菜重量' },
        breakfast_set: { label: '早餐蛋奶 / 燕麦全麦包', hint: '偏向鸡蛋、牛奶/豆浆、全麦主食与水果组合' }
      };

      const FoodPhotoAI = (function () {
        let cfg = loadCfg();

        function defaultCfg() {
          return {
            provider: 'qwen',
            apiKey: '',
            model: VISION_PROVIDERS.qwen.model,
            endpoint: VISION_PROVIDERS.qwen.url
          };
        }

        function cleanApiKey(raw) {
          return String(raw || '').trim().replace(/^Bearer\s+/i, '').replace(/[\r\n\t\s]+/g, '');
        }

        function normalizeEndpoint(rawUrl, provider) {
          const preset = VISION_PROVIDERS[provider] || VISION_PROVIDERS.qwen;
          let u = String(rawUrl || '').trim();
          if (!u) return preset.url;
          if (provider === 'gemini') return u;
          u = u.replace(/\/+$/, '');
          if (!/\/chat\/completions(\?.*)?$/i.test(u)) {
            if (/\/v\d+(?:beta)?$/i.test(u) || /\/compatible-mode\/v1$/i.test(u) || /\/paas\/v4$/i.test(u)) {
              u = u + '/chat/completions';
            }
          }
          return u;
        }

        function detectKeyProviderHint(apiKey, provider) {
          const k = cleanApiKey(apiKey);
          if (!k) return '';
          if (k.indexOf('AIza') === 0 && provider !== 'gemini') {
            return '检测到该 Key 以 AIza 开头（Google Gemini 密钥格式），请将「视觉服务商」切换为 Google Gemini 后再保存。';
          }
          if (k.indexOf('sk-or-') === 0 && provider !== 'openrouter') {
            return '检测到该 Key 以 sk-or- 开头（OpenRouter 密钥格式），请将「视觉服务商」切换为 OpenRouter 后再保存。';
          }
          if (provider === 'gemini' && k.indexOf('sk-') === 0) {
            return '检测到该 Key 以 sk- 开头（通常为阿里云百炼 / 硅基流动 / OpenAI 密钥），而当前选择的是 Google Gemini，请确认服务商是否选对。';
          }
          return '';
        }

        function isBlockedDirectZhipu(endpoint) {
          return /https?:\/\/open\.bigmodel\.cn\b/i.test(String(endpoint || ''));
        }

        function loadCfg() {
          try {
            const raw = localStorage.getItem(VISION_CFG_KEY);
            if (!raw) return defaultCfg();
            const parsed = JSON.parse(raw);
            const provider = VISION_PROVIDERS[parsed.provider] ? parsed.provider : 'qwen';
            const preset = VISION_PROVIDERS[provider];
            const apiKey = cleanApiKey(parsed.apiKey);
            const model = (typeof parsed.model === 'string' && parsed.model.trim()) ? parsed.model.trim() : preset.model;
            const endpoint = normalizeEndpoint(parsed.endpoint, provider);
            // If user never entered an API key and only had the old default 'zhipu', migrate smoothly to 'qwen'
            if (!apiKey && provider === 'zhipu') {
              return defaultCfg();
            }
            return {
              provider: provider,
              apiKey: apiKey,
              model: model,
              endpoint: endpoint
            };
          } catch (e) {
            return defaultCfg();
          }
        }

        function saveConfig(next) {
          const provider = VISION_PROVIDERS[next.provider] ? next.provider : cfg.provider;
          const preset = VISION_PROVIDERS[provider];
          cfg = {
            provider: provider,
            apiKey: cleanApiKey(next.apiKey),
            model: String(next.model || '').trim() || preset.model,
            endpoint: normalizeEndpoint(next.endpoint, provider)
          };
          try { localStorage.setItem(VISION_CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
          return getConfig();
        }

        function clearConfig() {
          cfg = defaultCfg();
          try { localStorage.removeItem(VISION_CFG_KEY); } catch (e) {}
          return getConfig();
        }

        function getConfig() {
          return Object.assign({}, cfg, { hasApiKey: Boolean(cfg.apiKey) });
        }

        function diagnoseVisionError(err, activeCfg) {
          const c = activeCfg || cfg;
          const rawMsg = String((err && err.message) || err || '未知错误');
          const lower = rawMsg.toLowerCase();

          if (err && err.name === 'AbortError') {
            return '请求超时（超过 45 秒未响应），请检查网络连接或更换响应更快的模型。';
          }
          if (lower.indexOf('failed to fetch') !== -1 || lower.indexOf('networkerror') !== -1 || lower.indexOf('load failed') !== -1) {
            if (isBlockedDirectZhipu(c.endpoint) || c.provider === 'zhipu') {
              return '浏览器跨域（CORS）被拦截：智谱官方域名 open.bigmodel.cn 缺少预检 CORS 响应头，网页无法直接请求。建议切换为「阿里云百炼 · 通义千问 VL」「硅基流动」「火山豆包」或「Google Gemini」（均已实测支持浏览器直连）。';
            }
            if (c.provider === 'gemini' || /generativelanguage\.googleapis\.com/i.test(c.endpoint)) {
              return '无法连接 Google Gemini 接口（Failed to fetch）：当前网络可能无法直连谷歌，请开启代理，或切换为国内直连的「阿里云百炼 · 通义千问 VL」/「硅基流动」。';
            }
            return '网络请求失败或被浏览器 CORS 跨域拦截（' + rawMsg + '）。请检查接口地址是否正确、网络是否通畅，且该服务商允许浏览器直接调用。';
          }
          if (rawMsg.indexOf('HTTP 401') !== -1 || rawMsg.indexOf('HTTP 403') !== -1 || lower.indexOf('invalid api key') !== -1 || lower.indexOf('incorrect api key') !== -1 || lower.indexOf('api_key_invalid') !== -1 || lower.indexOf('unauthorized') !== -1) {
            const hint = detectKeyProviderHint(c.apiKey, c.provider);
            return '密钥鉴权失败（' + rawMsg + '）：请确认 API Key 复制完整无多余字符、未过期，且与所选服务商匹配。' + (hint ? ' ' + hint : '');
          }
          if (rawMsg.indexOf('HTTP 404') !== -1 || lower.indexOf('model_not_found') !== -1 || lower.indexOf('does not exist') !== -1 || lower.indexOf('not found') !== -1) {
            return '接口或模型名「' + c.model + '」不可用（' + rawMsg + '）：请在服务商控制台核对支持图片识别的模型 ID（如阿里云百炼填 qwen3-vl-plus 或 qwen-vl-plus；火山豆包填您的推理接入点 ep-...）。';
          }
          if (rawMsg.indexOf('HTTP 429') !== -1 || lower.indexOf('quota') !== -1 || lower.indexOf('rate limit') !== -1 || lower.indexOf('insufficient') !== -1) {
            return '请求频率超限或账户余额/免费额度不足（' + rawMsg + '），请稍后重试或在控制台检查额度。';
          }
          return rawMsg;
        }

        function fetchWithTimeout(url, options, timeoutMs) {
          const ms = timeoutMs || 45000;
          if (typeof AbortController === 'undefined') {
            return fetch(url, options);
          }
          const controller = new AbortController();
          const timer = setTimeout(function () { controller.abort(); }, ms);
          const merged = Object.assign({}, options, { signal: controller.signal });
          return fetch(url, merged).finally(function () { clearTimeout(timer); });
        }

        function matchFoodByName(name) {
          const clean = String(name || '').trim().toLowerCase();
          if (!clean) return null;
          const allFoods = getAllFoods();
          // 1. Direct substring match
          let best = allFoods.find(function (f) {
            const base = f.name.split('（')[0].toLowerCase();
            return clean === base || clean === f.name.toLowerCase() || clean.indexOf(base) !== -1 || base.indexOf(clean) !== -1;
          });
          if (best) return best;

          // 2. Common Chinese dish keyword aliases
          const aliases = [
            { kw: ['米饭', '白饭', '大米'], id: 'white_rice' },
            { kw: ['杂粮', '糙米', '二米饭', '黑米'], id: 'brown_rice' },
            { kw: ['红薯', '地瓜', '番薯'], id: 'sweet_potato' },
            { kw: ['玉米', '玉米棒'], id: 'corn' },
            { kw: ['土豆', '马铃薯'], id: 'potato' },
            { kw: ['馒头', '花卷'], id: 'mantou' },
            { kw: ['全麦面包', '吐司', '全麦'], id: 'whole_wheat_bread' },
            { kw: ['燕麦', '麦片'], id: 'oats' },
            { kw: ['面条', '拉面', '牛肉面', '汤面', '拌面'], id: 'beef_noodle_clear' },
            { kw: ['鸡胸', '鸡肉'], id: 'chicken_breast' },
            { kw: ['鸡腿', '卤鸡腿', '烤鸡腿'], id: 'chicken_thigh' },
            { kw: ['牛肉', '牛腱', '牛腩', '肥牛'], id: 'beef_shank' },
            { kw: ['猪里脊', '瘦肉', '炒肉', '肉片', '猪肉'], id: 'pork_tenderloin' },
            { kw: ['虾仁', '大虾', '基围虾', '白灼虾'], id: 'shrimp' },
            { kw: ['三文鱼'], id: 'salmon' },
            { kw: ['巴沙鱼', '鲈鱼', '草鱼', '清蒸鱼', '鱼肉'], id: 'basa_fish' },
            { kw: ['番茄炒蛋', '西红柿炒蛋'], id: 'stir_fry_tomato_egg' },
            { kw: ['荷包蛋', '煎蛋'], id: 'fried_egg' },
            { kw: ['鸡蛋', '水煮蛋', '茶叶蛋', '卤蛋'], id: 'boiled_egg' },
            { kw: ['豆腐', '北豆腐', '卤豆腐'], id: 'tofu_firm' },
            { kw: ['西兰花'], id: 'broccoli' },
            { kw: ['菠菜'], id: 'spinach' },
            { kw: ['生菜', '油麦菜', '青菜', '小白菜', '上海青', '菜心', '时蔬'], id: 'baby_bokchoy' },
            { kw: ['黄瓜', '拍黄瓜'], id: 'cucumber' },
            { kw: ['番茄', '西红柿', '圣女果'], id: 'tomato' },
            { kw: ['牛奶', '纯牛奶', '低脂奶'], id: 'lowfat_milk' },
            { kw: ['豆浆'], id: 'soy_milk' },
            { kw: ['酸奶'], id: 'greek_yogurt' },
            { kw: ['苹果'], id: 'apple' },
            { kw: ['香蕉'], id: 'banana' },
            { kw: ['烹调油', '炒菜油', '食用油', '油脂', '橄榄油'], id: 'olive_oil' }
          ];
          for (let i = 0; i < aliases.length; i++) {
            const group = aliases[i];
            if (group.kw.some(function (k) { return clean.indexOf(k) !== -1; })) {
              const found = findFoodById(group.id);
              if (found) return found;
            }
          }
          return null;
        }

        function makePhotoUid(prefix) {
          return (prefix || 'p') + '_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
        }

        function buildItemFromFood(foodId, grams, portionHint, confidence) {
          const fd = findFoodById(foodId) || FOODS[0];
          return {
            id: makePhotoUid('pi'),
            name: fd.name.split('（')[0],
            matchedFoodId: fd.id,
            grams: Math.max(5, Math.round(grams / 5) * 5),
            kcal100: Number(fd.kcal) || 0,
            p100: Number(fd.p) || 0,
            c100: Number(fd.c) || 0,
            f100: Number(fd.f) || 0,
            portionHint: portionHint || '',
            confidence: confidence || '中'
          };
        }

        function computeItemMacros(item) {
          const g = Math.max(0, Number(item.grams) || 0);
          const ratio = g / 100;
          return {
            grams: g,
            kcal: Math.round((Number(item.kcal100) || 0) * ratio),
            p: round1((Number(item.p100) || 0) * ratio),
            c: round1((Number(item.c100) || 0) * ratio),
            f: round1((Number(item.f100) || 0) * ratio)
          };
        }

        function computeItemsSummary(items) {
          const list = Array.isArray(items) ? items : [];
          let kcal = 0, p = 0, c = 0, f = 0, totalGrams = 0;
          list.forEach(function (it) {
            const m = computeItemMacros(it);
            kcal += m.kcal;
            p += m.p;
            c += m.c;
            f += m.f;
            totalGrams += m.grams;
          });
          return {
            count: list.length,
            totalGrams: Math.round(totalGrams),
            kcal: Math.round(kcal),
            p: round1(p),
            c: round1(c),
            f: round1(f)
          };
        }

        function analyzeOfflineByImage(colorStats, scene) {
          const st = colorStats || { greenPct: 0.18, warmPct: 0.30, whitePct: 0.28, redPct: 0.12 };
          const sc = PHOTO_SCENES[scene] ? scene : 'chinese_box';
          const items = [];
          const vegGrams = clamp(Math.round((110 + st.greenPct * 260) / 10) * 10, 90, 260);
          const riceGrams = clamp(Math.round((130 + st.whitePct * 210) / 10) * 10, 120, 260);
          const meatGrams = clamp(Math.round((95 + st.warmPct * 180) / 10) * 10, 80, 200);

          if (sc === 'fitness_bowl') {
            items.push(buildItemFromFood('chicken_breast', clamp(meatGrams + 15, 110, 200), '约 1 掌心主蛋白', '离线估算'));
            items.push(buildItemFromFood(st.warmPct > 0.28 ? 'sweet_potato' : 'brown_rice', clamp(riceGrams - 20, 110, 200), '约 1 拳头复合碳水', '离线估算'));
            items.push(buildItemFromFood('broccoli', clamp(vegGrams + 10, 120, 240), '约 1.5–2 拳绿叶时蔬', '离线估算'));
            if (st.whitePct > 0.18) {
              items.push(buildItemFromFood('boiled_egg', 55, '约 1 个水煮蛋', '离线估算'));
            }
          } else if (sc === 'home_dishes') {
            items.push(buildItemFromFood('white_rice', riceGrams, '约 1 中碗熟米饭', '离线估算'));
            if (st.redPct >= 0.10) {
              items.push(buildItemFromFood('stir_fry_tomato_egg', 170, '约半盘番茄炒蛋', '离线估算'));
            }
            items.push(buildItemFromFood('pork_tenderloin', meatGrams, '约 1 份瘦肉/禽肉主菜', '离线估算'));
            items.push(buildItemFromFood('spinach', vegGrams, '约 1 份清炒时蔬', '离线估算'));
            items.push(buildItemFromFood('olive_oil', 10, '家常炒菜烹调油估算', '离线估算'));
          } else if (sc === 'noodle_soup') {
            items.push(buildItemFromFood('beef_noodle_clear', clamp(Math.round((420 + st.whitePct * 180) / 10) * 10, 400, 560), '约 1 标准碗粉面含汤', '离线估算'));
            items.push(buildItemFromFood('beef_shank', clamp(Math.round(meatGrams * 0.65 / 10) * 10, 50, 120), '碗内肉片/加肉估算', '离线估算'));
            items.push(buildItemFromFood('baby_bokchoy', clamp(Math.round(vegGrams * 0.7 / 10) * 10, 70, 160), '碗内烫青菜估算', '离线估算'));
          } else if (sc === 'breakfast_set') {
            items.push(buildItemFromFood('boiled_egg', 110, '约 2 个鸡蛋', '离线估算'));
            items.push(buildItemFromFood('whole_wheat_bread', 75, '约 2 片全麦主食', '离线估算'));
            items.push(buildItemFromFood('lowfat_milk', 250, '约 1 盒牛奶/豆浆', '离线估算'));
            if (st.redPct > 0.08 || st.greenPct > 0.14) {
              items.push(buildItemFromFood('apple', 150, '约 1 个水果/配菜', '离线估算'));
            }
          } else {
            items.push(buildItemFromFood('white_rice', riceGrams, '约 1 盒/1 中碗米饭', '离线估算'));
            items.push(buildItemFromFood(st.redPct > 0.14 ? 'chicken_thigh' : 'pork_tenderloin', meatGrams, '约 1 份主菜肉类', '离线估算'));
            items.push(buildItemFromFood(st.greenPct >= 0.16 ? 'baby_bokchoy' : 'broccoli', vegGrams, '约 1–1.5 份蔬菜', '离线估算'));
            items.push(buildItemFromFood('olive_oil', 12, '外卖/快餐隐形烹调油估算', '离线估算'));
          }

          return {
            modeUsed: 'offline',
            note: '当前为「免密钥离线视觉估算」：已结合照片色域比例（绿蔬 ' + Math.round(st.greenPct * 100) + '% · 肉菜 ' + Math.round(st.warmPct * 100) + '% · 浅色主食 ' + Math.round(st.whitePct * 100) + '%）与所选餐盘场景生成候选清单，您可在下方一键切换食材或微调克重；如需 AI 逐项精准看图识别，点击右上角配置 AI 视觉密钥即可。',
            items: items
          };
        }

        function parseVisionJsonResponse(rawText) {
          let txt = String(rawText || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
          const fenced = txt.match(/```(?:json)?\s*([\s\S]*?)```/i);
          if (fenced && fenced[1]) txt = fenced[1].trim();
          let parsed = null;
          try {
            parsed = JSON.parse(txt);
          } catch (e) {
            const objMatch = txt.match(/\{[\s\S]*\}/);
            const arrMatch = txt.match(/\[[\s\S]*\]/);
            const candidate = (objMatch ? objMatch[0] : (arrMatch ? arrMatch[0] : '')).replace(/,\s*([}\]])/g, '$1');
            if (candidate) parsed = JSON.parse(candidate);
          }
          if (!parsed) throw new Error('模型返回内容无法解析为 JSON，请重试或更换视觉模型');
          const rawList = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.items) ? parsed.items : (Array.isArray(parsed.foods) ? parsed.foods : []));
          if (!rawList.length) throw new Error('未能从照片中识别出明确食物，请换一张更清晰的餐盘俯拍图');

          const normalized = rawList.map(function (it) {
            const rawName = String(it.name || it.food || '未命名食物').trim();
            const matched = matchFoodByName(rawName);
            const grams = clamp(Math.round(Number(it.grams || it.weight || 100) || 100), 5, 2500);
            const hasKcal = it.kcal100 !== undefined && it.kcal100 !== null && !isNaN(Number(it.kcal100)) && Number(it.kcal100) >= 0;
            const kcal100 = hasKcal ? Math.round(Number(it.kcal100)) : (matched ? matched.kcal : 120);
            const p100 = (it.p100 !== undefined && !isNaN(Number(it.p100))) ? round1(Number(it.p100)) : (matched ? matched.p : 6);
            const c100 = (it.c100 !== undefined && !isNaN(Number(it.c100))) ? round1(Number(it.c100)) : (matched ? matched.c : 15);
            const f100 = (it.f100 !== undefined && !isNaN(Number(it.f100))) ? round1(Number(it.f100)) : (matched ? matched.f : 4);
            return {
              id: makePhotoUid('pi'),
              name: rawName,
              matchedFoodId: matched ? matched.id : '',
              grams: grams,
              kcal100: kcal100,
              p100: p100,
              c100: c100,
              f100: f100,
              portionHint: String(it.portionHint || it.portion || '').trim(),
              confidence: String(it.confidence || 'AI 识别').trim()
            };
          });
          return {
            note: String((!Array.isArray(parsed) && parsed.note) || 'AI 已识别出照片中的食物种类与大致克重，请核对分量并按需微调。').trim(),
            items: normalized
          };
        }

        async function callOpenAICompatible(activeCfg, messages, allowRetryNoTemp) {
          const url = normalizeEndpoint(activeCfg.endpoint, activeCfg.provider);
          const model = activeCfg.model || (VISION_PROVIDERS[activeCfg.provider] && VISION_PROVIDERS[activeCfg.provider].model) || 'qwen3-vl-plus';
          const isZhipu = activeCfg.provider === 'zhipu' || /bigmodel\.cn/i.test(url);

          async function sendOnce(includeTemp) {
            const payload = {
              model: model,
              messages: messages
            };
            if (includeTemp && !isZhipu) {
              payload.temperature = 0.2;
            }
            const res = await fetchWithTimeout(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + activeCfg.apiKey
              },
              body: JSON.stringify(payload)
            }, 45000);
            const data = await res.json().catch(function () { return {}; });
            return { res: res, data: data };
          }

          let out = await sendOnce(true);
          if (!out.res.ok && out.res.status === 400 && allowRetryNoTemp && !isZhipu) {
            out = await sendOnce(false);
          }
          if (!out.res.ok) {
            const detail = (out.data && out.data.error && out.data.error.message) || (out.data && out.data.message) || '';
            throw new Error('HTTP ' + out.res.status + (detail ? ('：' + detail) : ''));
          }
          const msg = out.data && out.data.choices && out.data.choices[0] && out.data.choices[0].message;
          const content = msg && msg.content;
          let text = Array.isArray(content)
            ? content.map(function (c) { return c.text || ''; }).join('\n')
            : String(content || '');
          if (!text.trim() && msg && msg.reasoning_content) {
            text = String(msg.reasoning_content);
          }
          return text;
        }

        async function callGeminiAPI(activeCfg, parts, jsonMode) {
          const urlTemplate = activeCfg.endpoint || VISION_PROVIDERS.gemini.url;
          const model = activeCfg.model || 'gemini-2.5-flash';
          const url = urlTemplate.replace('{model}', encodeURIComponent(model)) +
            (urlTemplate.indexOf('?') === -1 ? '?key=' : '&key=') + encodeURIComponent(activeCfg.apiKey);

          async function sendOnce(withJsonMime) {
            const genCfg = { temperature: 0.2 };
            if (withJsonMime) genCfg.responseMimeType = 'application/json';
            const res = await fetchWithTimeout(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: parts }],
                generationConfig: genCfg
              })
            }, 45000);
            const data = await res.json().catch(function () { return {}; });
            return { res: res, data: data };
          }

          let out = await sendOnce(Boolean(jsonMode));
          if (!out.res.ok && out.res.status === 400 && jsonMode) {
            out = await sendOnce(false);
          }
          if (!out.res.ok) {
            const detail = (out.data && out.data.error && out.data.error.message) || '';
            throw new Error('HTTP ' + out.res.status + (detail ? ('：' + detail) : ''));
          }
          const respParts = out.data && out.data.candidates && out.data.candidates[0] && out.data.candidates[0].content && out.data.candidates[0].content.parts;
          if (!Array.isArray(respParts)) return '';
          const nonThought = respParts.filter(function (p) { return !p.thought && p.text; });
          const chosen = nonThought.length ? nonThought : respParts;
          return chosen.map(function (p) { return p.text || ''; }).join('\n');
        }

        async function testConnection(overrideCfg) {
          const activeCfg = overrideCfg ? {
            provider: VISION_PROVIDERS[overrideCfg.provider] ? overrideCfg.provider : cfg.provider,
            apiKey: cleanApiKey(overrideCfg.apiKey),
            model: String(overrideCfg.model || '').trim() || (VISION_PROVIDERS[overrideCfg.provider] || VISION_PROVIDERS.qwen).model,
            endpoint: normalizeEndpoint(overrideCfg.endpoint, overrideCfg.provider || cfg.provider)
          } : getConfig();

          if (!activeCfg.apiKey) {
            return { ok: false, message: '请先填写 API Key 再进行连接测试。' };
          }
          const keyHint = detectKeyProviderHint(activeCfg.apiKey, activeCfg.provider);
          if (keyHint) {
            return { ok: false, message: keyHint };
          }
          try {
            if (activeCfg.provider === 'gemini') {
              await callGeminiAPI(activeCfg, [{ text: 'Reply OK' }], false);
            } else {
              await callOpenAICompatible(activeCfg, [{ role: 'user', content: '只回复 OK' }], true);
            }
            return {
              ok: true,
              message: '连接测试通过！模型「' + activeCfg.model + '」正常响应，现在拍照或上传图片即可直接 AI 识图。'
            };
          } catch (err) {
            return {
              ok: false,
              message: diagnoseVisionError(err, activeCfg)
            };
          }
        }

        async function analyzeWithAI(base64, mimeType, scene) {
          const activeCfg = getConfig();
          if (!activeCfg.apiKey) throw new Error('尚未配置 AI 视觉 API Key');
          const keyHint = detectKeyProviderHint(activeCfg.apiKey, activeCfg.provider);
          if (keyHint) throw new Error(keyHint);

          const sceneLabel = (PHOTO_SCENES[scene] && PHOTO_SCENES[scene].label) || '中式日常餐食';
          const prompt = [
            '你是一名专业中国注册营养师与健身饮食分析师。请仔细识别这张餐食照片中的每一种食物（用餐场景参考：' + sceneLabel + '），并结合餐盘/碗/筷子比例估算每种食物的可食部克重（g）及每 100g 的营养成分。',
            '如果属于中式炒菜/外卖，请适当评估烹调油或将油脂体现在对应菜品的每 100g 热量中，避免严重低估。',
            '请严格只输出纯 JSON，不要包含任何多余解释，JSON 结构如下：',
            '{"note":"一句话总结这顿饭的营养特点与热量估算依据","items":[{"name":"食物中文名","grams":150,"kcal100":130,"p100":10.5,"c100":15.0,"f100":3.2,"portionHint":"约1中碗/1掌心","confidence":"高"}]}'
          ].join('\n');

          let rawText = '';
          try {
            if (activeCfg.provider === 'gemini') {
              rawText = await callGeminiAPI(activeCfg, [
                { text: prompt },
                { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64 } }
              ], true);
            } else {
              rawText = await callOpenAICompatible(activeCfg, [{
                role: 'user',
                content: [
                  { type: 'text', text: prompt },
                  { type: 'image_url', image_url: { url: 'data:' + (mimeType || 'image/jpeg') + ';base64,' + base64 } }
                ]
              }], true);
            }
          } catch (err) {
            throw new Error(diagnoseVisionError(err, activeCfg));
          }

          const parsed = parseVisionJsonResponse(rawText);
          return {
            modeUsed: 'ai',
            note: parsed.note,
            items: parsed.items
          };
        }

        function compressImageFile(file) {
          return new Promise(function (resolve, reject) {
            if (!file) { reject(new Error('未选择图片文件')); return; }
            const reader = new FileReader();
            reader.onerror = function () { reject(new Error('读取照片失败，请重试')); };
            reader.onload = function (ev) {
              const rawDataUrl = ev.target && ev.target.result;
              if (!rawDataUrl) { reject(new Error('图片数据为空')); return; }
              const img = new Image();
              img.onerror = function () { reject(new Error('无法解码图片，请选择 JPG/PNG/WebP 照片')); };
              img.onload = function () {
                try {
                  const maxSide = 1024;
                  let w = img.naturalWidth || img.width || 640;
                  let h = img.naturalHeight || img.height || 480;
                  if (w > maxSide || h > maxSide) {
                    const scale = maxSide / Math.max(w, h);
                    w = Math.max(1, Math.round(w * scale));
                    h = Math.max(1, Math.round(h * scale));
                  }
                  const canvas = document.createElement('canvas');
                  canvas.width = w;
                  canvas.height = h;
                  const ctx = canvas.getContext('2d');
                  ctx.drawImage(img, 0, 0, w, h);
                  const compressedUrl = canvas.toDataURL('image/jpeg', 0.82);
                  const base64 = compressedUrl.split(',')[1] || '';

                  // Sample 48x48 pixels for offline color distribution estimate
                  const sCanvas = document.createElement('canvas');
                  sCanvas.width = 48;
                  sCanvas.height = 48;
                  const sCtx = sCanvas.getContext('2d');
                  sCtx.drawImage(img, 0, 0, 48, 48);
                  const pixels = sCtx.getImageData(0, 0, 48, 48).data;
                  let green = 0, warm = 0, white = 0, red = 0, total = 48 * 48;
                  for (let i = 0; i < pixels.length; i += 4) {
                    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
                    if (g > r + 14 && g > b + 12 && g > 55) green++;
                    else if (r > 185 && g > 180 && b > 165 && Math.abs(r - g) < 28) white++;
                    else if (r > 150 && r > g + 35 && r > b + 40) red++;
                    else if (r > 105 && g > 65 && b < r - 18) warm++;
                  }
                  resolve({
                    dataUrl: compressedUrl,
                    base64: base64,
                    mimeType: 'image/jpeg',
                    colorStats: {
                      greenPct: round1(green / total * 100) / 100,
                      warmPct: round1(warm / total * 100) / 100,
                      whitePct: round1(white / total * 100) / 100,
                      redPct: round1(red / total * 100) / 100
                    }
                  });
                } catch (err) {
                  reject(new Error('压缩图片失败：' + err.message));
                }
              };
              img.src = rawDataUrl;
            };
            reader.readAsDataURL(file);
          });
        }

        async function analyzeCurrentPhoto() {
          const ps = uiState.photoScan;
          if (!ps.base64 && !ps.dataUrl) {
            const offline = analyzeOfflineByImage(ps.colorStats, ps.scene);
            ps.modeUsed = offline.modeUsed;
            ps.note = offline.note;
            ps.error = cfg.apiKey ? '请先点击上方「拍照识图」或「从相册选图」上传餐食照片，再由 AI 看图识别；以下先展示场景估算模板供参考。' : '';
            ps.items = offline.items;
            return offline;
          }
          ps.recognizing = true;
          ps.error = '';
          const bodyEl = document.getElementById('modal-body');
          if (bodyEl && document.getElementById('photo-food-modal-root')) {
            bodyEl.innerHTML = renderPhotoFoodModalBody();
          }

          try {
            let result;
            if (cfg.apiKey) {
              result = await analyzeWithAI(ps.base64, ps.mimeType, ps.scene);
            } else {
              result = analyzeOfflineByImage(ps.colorStats, ps.scene);
            }
            ps.modeUsed = result.modeUsed;
            ps.note = result.note;
            ps.items = result.items;
            ps.error = '';
            return result;
          } catch (err) {
            const fallback = analyzeOfflineByImage(ps.colorStats, ps.scene);
            ps.modeUsed = 'offline';
            ps.items = fallback.items;
            ps.note = fallback.note;
            ps.error = 'AI 识别失败：' + (err.message || '网络/密钥异常') + '（已暂用离线估算清单兜底，您可点右上角检查配置或直接手动微调）';
            return fallback;
          } finally {
            ps.recognizing = false;
            const bodyAfter = document.getElementById('modal-body');
            if (bodyAfter && document.getElementById('photo-food-modal-root')) {
              bodyAfter.innerHTML = renderPhotoFoodModalBody();
            }
          }
        }

        function commitPhotoItemsToLog(dateStr, mealKey, items) {
          const dStr = dateStr || uiState.nutritionDate || getLocalDateStr();
          const meal = MEAL_NAMES[mealKey] ? mealKey : 'lunch';
          const valid = (Array.isArray(items) ? items : []).filter(function (it) {
            return String(it.name || '').trim() && Number(it.grams) > 0;
          });
          if (!valid.length) {
            showToast('请至少保留一项克重大于 0 的食物再入账');
            return { added: 0, kcal: 0 };
          }

          if (!appState.nutritionLogs[dStr]) appState.nutritionLogs[dStr] = [];
          if (!Array.isArray(appState.customFoods)) appState.customFoods = [];
          let addedKcal = 0;

          valid.forEach(function (it) {
            const cleanName = String(it.name || '').trim();
            const grams = Math.max(1, Math.round(Number(it.grams) || 0));
            const kcal100 = Math.max(0, Math.round(Number(it.kcal100) || 0));
            const p100 = Math.max(0, round1(Number(it.p100) || 0));
            const c100 = Math.max(0, round1(Number(it.c100) || 0));
            const f100 = Math.max(0, round1(Number(it.f100) || 0));

            let targetFoodId = '';
            if (it.matchedFoodId) {
              const matched = findFoodById(it.matchedFoodId);
              if (
                matched &&
                Math.abs((Number(matched.kcal) || 0) - kcal100) <= 1 &&
                Math.abs((Number(matched.p) || 0) - p100) <= 0.2 &&
                Math.abs((Number(matched.c) || 0) - c100) <= 0.2 &&
                Math.abs((Number(matched.f) || 0) - f100) <= 0.2 &&
                cleanName === matched.name.split('（')[0]
              ) {
                targetFoodId = matched.id;
              }
            }

            if (!targetFoodId) {
              const existingCustom = appState.customFoods.find(function (cf) {
                return cf.name === cleanName &&
                  Math.abs((Number(cf.kcal) || 0) - kcal100) <= 1 &&
                  Math.abs((Number(cf.p) || 0) - p100) <= 0.2 &&
                  Math.abs((Number(cf.c) || 0) - c100) <= 0.2 &&
                  Math.abs((Number(cf.f) || 0) - f100) <= 0.2;
              });
              if (existingCustom) {
                targetFoodId = existingCustom.id;
              } else {
                targetFoodId = makePhotoUid('cf_photo');
                appState.customFoods.push({
                  id: targetFoodId,
                  name: cleanName,
                  category: 'fast',
                  kcal: kcal100,
                  p: p100,
                  c: c100,
                  f: f100,
                  portions: [{ label: grams + 'g（拍照入账）', grams: grams }]
                });
              }
            }

            appState.nutritionLogs[dStr].push({
              id: makePhotoUid('n'),
              meal: meal,
              foodId: targetFoodId,
              grams: grams
            });
            addedKcal += Math.round(kcal100 * grams / 100);
          });

          appState.isDemoMode = false;
          persistState();
          closeModal();
          renderApp();
          showToast('拍照识图入账成功：已添加 ' + valid.length + ' 项到' + MEAL_NAMES[meal] + '（共约 ' + addedKcal + ' kcal）');
          return { added: valid.length, kcal: addedKcal };
        }

        async function lookupFoodByNameWithAI(foodName) {
          const cleanName = String(foodName || '').trim();
          if (!cleanName) throw new Error('请输入食物名称');
          const activeCfg = getConfig();
          if (!activeCfg.apiKey) throw new Error('尚未配置 AI API Key');
          const keyHint = detectKeyProviderHint(activeCfg.apiKey, activeCfg.provider);
          if (keyHint) throw new Error(keyHint);
          if (isBlockedDirectZhipu(activeCfg)) throw new Error('智谱官方接口缺少浏览器 CORS 响应头，网页端直连会被拦截');

          const prompt = [
            '你是一名中国注册营养师。请根据《中国食物成分表》为食物/菜品「' + cleanName + '」估算每 100g 可食部的热量和三大营养素，以及常见 1 份重量（克或毫升）。',
            '严格只输出纯 JSON，不要任何解释文字：',
            '{"name":"标准中文食物名","kcal":150,"p":10.5,"c":15.0,"f":5.2,"defaultGrams":150,"portionHint":"约1碗/1份 150g","note":"简要营养估算说明"}'
          ].join('\n');

          let rawText = '';
          try {
            if (activeCfg.provider === 'gemini') {
              rawText = await callGeminiAPI(activeCfg, [{ text: prompt }], true);
            } else {
              rawText = await callOpenAICompatible(activeCfg, [{ role: 'user', content: prompt }], true);
            }
          } catch (err) {
            throw new Error(diagnoseVisionError(err, activeCfg));
          }

          let txt = String(rawText || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
          const fenced = txt.match(/```(?:json)?\s*([\s\S]*?)```/i);
          if (fenced && fenced[1]) txt = fenced[1].trim();
          let obj = null;
          try {
            obj = JSON.parse(txt);
          } catch (e) {
            const m = txt.match(/\{[\s\S]*\}/);
            if (m) obj = JSON.parse(m[0].replace(/,\s*([}\]])/g, '$1'));
          }
          if (!obj || typeof obj !== 'object') throw new Error('AI 未返回有效 JSON 格式，已切回离线智能估算');
          return {
            name: String(obj.name || cleanName).trim() || cleanName,
            kcal: clamp(Math.round(Number(obj.kcal ?? obj.kcal100) || 120), 0, 900),
            p: clamp(round1(Number(obj.p ?? obj.p100) || 0), 0, 100),
            c: clamp(round1(Number(obj.c ?? obj.c100) || 0), 0, 100),
            f: clamp(round1(Number(obj.f ?? obj.f100) || 0), 0, 100),
            defaultGrams: clamp(Math.round(Number(obj.defaultGrams || obj.grams) || 150), 5, 2500),
            portionHint: String(obj.portionHint || '常见 1 份'),
            note: String(obj.note || ('AI 根据「' + cleanName + '」智能检索每 100g 营养估算')),
            source: 'ai'
          };
        }

        async function analyzeNutritionLabel(base64, mimeType) {
          const activeCfg = getConfig();
          if (!activeCfg.apiKey) throw new Error('尚未配置 AI API Key');
          const keyHint = detectKeyProviderHint(activeCfg.apiKey, activeCfg.provider);
          if (keyHint) throw new Error(keyHint);
          if (isBlockedDirectZhipu(activeCfg)) throw new Error('智谱官方接口缺少浏览器 CORS 响应头，网页端直连会被拦截');

          const prompt = [
            '你是一位食品安全与营养标签 OCR 识别专家。请读取这张包装食品背面的「营养成分表」和品名，提取每 100g/100ml 对应的热量和三大营养素；如果原表按「每份」标示，请自动折算成每 100g/100ml，并把能量从千焦(kJ)换算成千卡(kcal，1 kcal = 4.184 kJ)。',
            '严格只输出纯 JSON，不要其他解释：',
            '{"name":"产品名称(如未看清填包装食品)","grams":100,"kcal100":150,"p100":12.0,"c100":18.0,"f100":3.5,"note":"简要说明换算过程"}'
          ].join('\n');

          let rawText = '';
          try {
            if (activeCfg.provider === 'gemini') {
              rawText = await callGeminiAPI(activeCfg, [
                { text: prompt },
                { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64 } }
              ], true);
            } else {
              rawText = await callOpenAICompatible(activeCfg, [{
                role: 'user',
                content: [
                  { type: 'text', text: prompt },
                  { type: 'image_url', image_url: { url: 'data:' + (mimeType || 'image/jpeg') + ';base64,' + base64 } }
                ]
              }], true);
            }
          } catch (err) {
            throw new Error(diagnoseVisionError(err, activeCfg));
          }

          let txt = String(rawText || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
          const fenced = txt.match(/```(?:json)?\s*([\s\S]*?)```/i);
          if (fenced && fenced[1]) txt = fenced[1].trim();
          let obj = null;
          try {
            obj = JSON.parse(txt);
          } catch (e) {
            const m = txt.match(/\{[\s\S]*\}/);
            if (m) obj = JSON.parse(m[0].replace(/,\s*([}\]])/g, '$1'));
          }
          if (!obj || typeof obj !== 'object') throw new Error('成分表返回格式无效，可手动核对或改用下方文字解析');
          const kcal100 = obj.kcal100 !== undefined
            ? Math.round(Number(obj.kcal100) || 0)
            : (obj.kj100 !== undefined ? Math.round((Number(obj.kj100) || 0) / 4.184) : 0);
          return {
            name: String(obj.name || '包装食品').trim() || '包装食品',
            grams: clamp(Math.round(Number(obj.grams) || 100), 5, 2500),
            kcal100: clamp(kcal100, 0, 950),
            p100: clamp(round1(Number(obj.p100) || 0), 0, 100),
            c100: clamp(round1(Number(obj.c100) || 0), 0, 100),
            f100: clamp(round1(Number(obj.f100) || 0), 0, 100),
            note: String(obj.note || 'AI 已识别包装营养成分表并折算为每 100g 数值')
          };
        }

        return {
          getConfig: getConfig,
          saveConfig: saveConfig,
          clearConfig: clearConfig,
          cleanApiKey: cleanApiKey,
          normalizeEndpoint: normalizeEndpoint,
          detectKeyProviderHint: detectKeyProviderHint,
          isBlockedDirectZhipu: isBlockedDirectZhipu,
          diagnoseVisionError: diagnoseVisionError,
          testConnection: testConnection,
          matchFoodByName: matchFoodByName,
          buildItemFromFood: buildItemFromFood,
          computeItemMacros: computeItemMacros,
          computeItemsSummary: computeItemsSummary,
          analyzeOfflineByImage: analyzeOfflineByImage,
          parseVisionJsonResponse: parseVisionJsonResponse,
          analyzeWithAI: analyzeWithAI,
          analyzeNutritionLabel: analyzeNutritionLabel,
          lookupFoodByNameWithAI: lookupFoodByNameWithAI,
          compressImageFile: compressImageFile,
          analyzeCurrentPhoto: analyzeCurrentPhoto,
          commitPhotoItemsToLog: commitPhotoItemsToLog
        };
      })();

      // =========================================================
      // 7. Helper Lookups & Business Logic
      // =========================================================
      function getAllFoods() {
        return FOODS.concat(appState.customFoods || []);
      }

      function findFoodById(id) {
        if (FOOD_MAP[id]) return FOOD_MAP[id];
        return (appState.customFoods || []).find(function (f) { return f.id === id; }) || null;
      }

      function searchFoodsByName(query, categoryFilter) {
        const list = getAllFoods();
        const cat = categoryFilter || 'all';
        const q = String(query || '').trim().toLowerCase();
        const terms = q ? q.split(/[\s,，、/]+/).filter(Boolean) : [];
        const scored = [];
        for (let i = 0; i < list.length; i++) {
          const food = list[i];
          if (cat !== 'all' && food.category !== cat) continue;
          if (!q) {
            scored.push({ food: food, score: 1 });
            continue;
          }
          const fname = String(food.name || '').toLowerCase();
          const aliases = Array.isArray(food.aliases) ? food.aliases : [];
          const catName = String(FOOD_CATEGORIES[food.category] || '').toLowerCase();
          const haystack = fname + ' ' + aliases.map(function (a) { return String(a || '').toLowerCase(); }).join(' ') + ' ' + catName;
          let score = 0;
          if (fname === q || aliases.some(function (a) { return String(a).toLowerCase() === q; })) score = 100;
          else if (fname.indexOf(q) === 0) score = 85;
          else if (aliases.some(function (a) { return String(a).toLowerCase().indexOf(q) === 0; })) score = 80;
          else if (fname.indexOf(q) !== -1) score = 68;
          else if (aliases.some(function (a) { return String(a).toLowerCase().indexOf(q) !== -1; })) score = 60;
          else if (terms.length > 1 && terms.every(function (t) { return haystack.indexOf(t) !== -1; })) score = 50;
          else if (q.length >= 2) {
            let hits = 0;
            for (let c = 0; c < q.length; c++) {
              if (haystack.indexOf(q[c]) !== -1) hits++;
            }
            if (hits >= Math.max(2, Math.ceil(q.length * 0.65))) {
              score = 15 + hits * 4;
            }
          }
          if (score > 0) scored.push({ food: food, score: score });
        }
        if (!q) return scored.map(function (x) { return x.food; });
        scored.sort(function (a, b) {
          if (b.score !== a.score) return b.score - a.score;
          return (a.food.name || '').length - (b.food.name || '').length;
        });
        return scored.map(function (x) { return x.food; });
      }

      function estimateFoodByNameOffline(rawName) {
        const clean = String(rawName || '').trim() || '未知食物';
        // Check if library has a high-confidence match first
        const matches = searchFoodsByName(clean, 'all');
        if (matches.length && (matches[0].name.toLowerCase().indexOf(clean.toLowerCase()) !== -1 ||
            (matches[0].aliases || []).some(function (a) { return String(a).toLowerCase() === clean.toLowerCase(); }))) {
          const m = matches[0];
          const dg = (m.portions && m.portions[0] && m.portions[0].grams) || 150;
          return {
            name: clean,
            kcal: m.kcal,
            p: m.p,
            c: m.c,
            f: m.f,
            defaultGrams: dg,
            portionHint: (m.portions && m.portions[0] && m.portions[0].label) || (dg + 'g'),
            note: '参考内置库相似食材「' + m.name + '」数值，可按实际份量微调',
            source: 'offline'
          };
        }

        // Rule-based Chinese nutrition estimator
        let kcal = 140, p = 7.0, c = 15.0, f = 5.5, dg = 180, tag = '家常混合餐食';
        if (/西瓜|草莓|蜜瓜|哈密瓜|柚|梨|桃|橙|橘|猕猴桃|番茄|圣女果/.test(clean)) {
          kcal = 42; p = 0.7; c = 10.2; f = 0.2; dg = 200; tag = '新鲜水果';
        } else if (/榴莲/.test(clean)) {
          kcal = 147; p = 2.6; c = 28.3; f = 3.3; dg = 150; tag = '高能量水果';
        } else if (/芒果|葡萄|提子|樱桃|车厘子|香蕉|菠萝|冬枣|水果/.test(clean)) {
          kcal = 68; p = 0.9; c = 16.5; f = 0.3; dg = 160; tag = '常见水果';
        } else if (/青菜|油麦菜|生菜|菠菜|西兰花|芹菜|冬瓜|萝卜|木耳|蘑菇|菌|黄瓜|白菜/.test(clean)) {
          kcal = 28; p = 1.8; c = 4.2; f = 0.5; dg = 180; tag = '蔬菜菌菇';
        } else if (/美式|黑咖|无糖茶|乌龙|零度|苏打水|纯净水/.test(clean)) {
          kcal = 2; p = 0.1; c = 0.3; f = 0.0; dg = 350; tag = '零卡/低卡饮品';
        } else if (/奶茶|拿铁|奶绿|柠檬茶|可乐|雪碧|果汁|酸奶|牛奶|豆浆|饮/.test(clean)) {
          kcal = 52; p = 1.8; c = 8.2; f = 1.4; dg = 350; tag = '饮品乳制品';
        } else if (/牛排|牛肉|牛腱|猪里脊|瘦肉|鸡胸|鸡腿|鸭|虾|鱼|蟹|贝|蚝/.test(clean)) {
          kcal = 152; p = 21.0; c = 2.0; f = 6.5; dg = 140; tag = '高蛋白肉蛋水产';
        } else if (/排骨|五花|猪蹄|肥牛|扣肉|腊肉|香肠|烤肠|午餐肉/.test(clean)) {
          kcal = 275; p = 15.0; c = 4.5; f = 22.0; dg = 140; tag = '较高脂肪肉类';
        } else if (/蛋|煎蛋|炒蛋|鸡蛋/.test(clean)) {
          kcal = 158; p = 12.0; c = 1.8; f = 11.2; dg = 110; tag = '蛋类';
        } else if (/米饭|糙米|红薯|紫薯|玉米|土豆|山药|粥/.test(clean)) {
          kcal = 98; p = 2.4; c = 21.5; f = 0.4; dg = 160; tag = '主食碳水';
        } else if (/面|粉|米线|馄饨|饺子|包子|馒头|花卷|饼|三明治|饭团/.test(clean)) {
          kcal = 178; p = 6.5; c = 28.0; f = 4.5; dg = 250; tag = '面食/粉类';
        } else if (/汉堡|披萨|薯条|炸鸡|鸡排|热狗/.test(clean)) {
          kcal = 278; p = 12.5; c = 25.0; f = 14.0; dg = 180; tag = '西式快餐';
        } else if (/蛋糕|饼干|薯片|巧克力|甜品|蛋挞|面包|吐司|欧包|贝果|坚果|核桃|杏仁/.test(clean)) {
          kcal = 365; p = 7.5; c = 45.0; f = 17.0; dg = 60; tag = '烘焙/零食坚果';
        }

        // Cooking method adjustments
        if (/油炸|炸|锅包|酥|干煸|油焖|脆皮/.test(clean)) {
          kcal = Math.min(880, Math.round(kcal * 1.32));
          f = round1(f + 8.5);
          tag += '·偏高油烹调';
        } else if (/红烧|糖醋|回锅|可乐|酱烧|黄焖|干锅|香锅|辣子|水煮/.test(clean)) {
          kcal = Math.min(880, Math.round(kcal * 1.18));
          f = round1(f + 4.5);
          tag += '·酱汁/浓油烹调';
        } else if (/炒|煎/.test(clean)) {
          kcal = Math.min(880, Math.round(kcal * 1.10));
          f = round1(f + 3.0);
          tag += '·炒/煎';
        } else if (/清蒸|水煮|白灼|清炖|凉拌|蒸|烫|煮/.test(clean)) {
          kcal = Math.max(8, Math.round(kcal * 0.92));
          f = round1(Math.max(0.1, f - 1.5));
          tag += '·清淡烹调';
        }

        return {
          name: clean,
          kcal: kcal,
          p: round1(p),
          c: round1(c),
          f: round1(f),
          defaultGrams: dg,
          portionHint: '常见 1 份约 ' + dg + 'g',
          note: '离线智能规则按「' + tag + '」估算每 100g 数值（可在下方直接微调）',
          source: 'offline'
        };
      }

      function getEntryMacros(entry) {
        const food = findFoodById(entry.foodId);
        if (!food) return { name: '未知食物', kcal: 0, p: 0, c: 0, f: 0 };
        const ratio = (Number(entry.grams) || 0) / 100;
        return {
          name: food.name,
          kcal: Math.round(food.kcal * ratio),
          p: round1(food.p * ratio),
          c: round1(food.c * ratio),
          f: round1(food.f * ratio)
        };
      }

      function getDayNutritionSummary(dateStr) {
        const list = appState.nutritionLogs[dateStr] || [];
        const totals = { kcal: 0, p: 0, c: 0, f: 0, count: list.length };
        list.forEach(function (entry) {
          const m = getEntryMacros(entry);
          totals.kcal += m.kcal;
          totals.p += m.p;
          totals.c += m.c;
          totals.f += m.f;
        });
        totals.p = round1(totals.p);
        totals.c = round1(totals.c);
        totals.f = round1(totals.f);
        return totals;
      }

      function computeItemsTotals(items) {
        const totals = { kcal: 0, p: 0, c: 0, f: 0 };
        (items || []).forEach(function (it) {
          const food = findFoodById(it.foodId);
          if (!food) return;
          const ratio = (Number(it.grams) || 0) / 100;
          totals.kcal += Math.round(food.kcal * ratio);
          totals.p += food.p * ratio;
          totals.c += food.c * ratio;
          totals.f += food.f * ratio;
        });
        totals.p = round1(totals.p);
        totals.c = round1(totals.c);
        totals.f = round1(totals.f);
        return totals;
      }

      function computeTemplateTotals(tpl) {
        return computeItemsTotals((tpl && tpl.items) || []);
      }

      function getDietPrefs() {
        const base = {
          region: 'auto',
          flavor: 'balanced',
          staple: 'mixed',
          snackMode: 'auto',
          scaleToTarget: true
        };
        return Object.assign(base, appState.dietPrefs || {});
      }

      function analyzeSnackNeed(profile, targets, isTrainDay, prefs) {
        const kcal = targets.targetCalories || 1800;
        const prot = targets.proteinG || 120;
        const goal = (profile && profile.goal) || 'recomp';
        const weight = Number(profile && profile.weight) || 70;
        let autoRecommended = false;
        let badge = '可免加餐 · 纯三餐';
        let title = '今日建议纯三餐 3:4:3 分配（可不加餐）';
        let reason = '当前预算 ' + kcal + ' kcal（' + (isTrainDay ? '训练日' : '休息日') + '），热量集中到早中晚三餐每顿饱腹感更强，也有助于稳定血糖、减少频繁进食。';
        let suggestedSnackKcal = 0;

        if (goal === 'lean_bulk' || kcal >= 2100) {
          autoRecommended = true;
          suggestedSnackKcal = Math.round(kcal * 0.14);
          badge = '强烈建议加餐';
          title = '建议「三餐 + 练后/下午加餐」（约 ' + suggestedSnackKcal + ' kcal）';
          reason = '您的目标预算达 ' + kcal + ' kcal（' + (GOAL_PRESETS[goal] ? GOAL_PRESETS[goal].label : '增肌/高消耗') + '），仅靠三餐单顿负担偏重；拆出练后乳清/酸奶+水果加餐更利于消化与肌肉合成。';
        } else if (isTrainDay && (prot >= 125 || kcal >= 1550)) {
          autoRecommended = true;
          suggestedSnackKcal = clamp(Math.round(kcal * 0.12), 140, 260);
          badge = '建议保留加餐';
          title = '训练日建议「三餐 + 蛋白/水果加餐」（约 ' + suggestedSnackKcal + ' kcal）';
          reason = '今日为训练日且蛋白目标 ' + prot + 'g（体重 ' + weight + 'kg），下午或练后补充 1 份高蛋白/低GI水果加餐能防晚餐饥饿暴食并加快恢复。';
        } else if (kcal >= 1750) {
          autoRecommended = true;
          suggestedSnackKcal = 180;
          badge = '建议轻量加餐';
          title = '建议保留约 180 kcal 轻量加餐（水果 / 酸奶 / 少量坚果）';
          reason = '热量预算 ' + kcal + ' kcal 空间充足，两餐之间安排一份低热量加餐可平稳全天精力。';
        }

        const mode = (prefs && prefs.snackMode) || 'auto';
        let needSnack = autoRecommended;
        if (mode === 'with_snack') {
          needSnack = true;
          if (!autoRecommended) {
            suggestedSnackKcal = 150;
            badge = '已按偏好启用加餐';
            title = '已切换为「三餐 + 轻量加餐」（约 150 kcal）';
            reason = '按您的偏好保留每日加餐，并自动从正餐匀出约 150 kcal 配额以保证全天不超标。';
          }
        } else if (mode === 'no_snack') {
          needSnack = false;
          suggestedSnackKcal = 0;
          badge = '已按偏好纯三餐';
          title = '已切换为「纯三餐无加餐」（控糖 / 16+8 友好）';
          reason = '已按您的偏好移除加餐并将蛋白质与热量配额合并到早中晚三餐，提高单餐饱腹感。';
        }

        return {
          needSnack: needSnack,
          autoRecommended: autoRecommended,
          badge: badge,
          title: title,
          reason: reason,
          suggestedSnackKcal: suggestedSnackKcal
        };
      }

      function adaptMealTemplate(tpl, targets, needSnack, scaleToTarget) {
        const origTotals = computeTemplateTotals(tpl);
        let items = (tpl.items || []).map(function (it) {
          return { meal: it.meal, foodId: it.foodId, grams: Number(it.grams) || 0 };
        });

        const origHadSnack = items.some(function (it) { return it.meal === 'snack'; });
        let snackAdjustedNote = '';

        if (!needSnack) {
          if (origHadSnack) {
            items = items.filter(function (it) { return it.meal !== 'snack'; });
            snackAdjustedNote = '已按纯三餐模式移除加餐并合并至正餐配额';
          }
        } else {
          const snackItems = items.filter(function (it) { return it.meal === 'snack'; });
          const snackTotals = computeItemsTotals(snackItems);
          if (snackItems.length === 0) {
            if ((targets.proteinG || 0) >= 125 || (targets.targetCalories || 0) >= 2000) {
              items.push({ meal: 'snack', foodId: 'whey_protein', grams: 30 });
              items.push({ meal: 'snack', foodId: 'banana', grams: 110 });
            } else {
              items.push({ meal: 'snack', foodId: 'greek_yogurt', grams: 120 });
              items.push({ meal: 'snack', foodId: 'apple', grams: 160 });
            }
            snackAdjustedNote = '已自动补充高蛋白/水果练后加餐';
          } else if (scaleToTarget && snackTotals.p < 10 && (targets.proteinG || 0) >= 130 && (targets.targetCalories || 0) - origTotals.kcal > 120) {
            items.push({ meal: 'snack', foodId: 'whey_protein', grams: 25 });
            snackAdjustedNote = '已为加餐补充 25g 乳清蛋白以贴合您的高蛋白目标';
          }
        }

        let scaled = false;
        let scaleFactor = 1;
        if (scaleToTarget && targets && targets.targetCalories > 0) {
          const preTotals = computeItemsTotals(items);
          if (preTotals.kcal > 0) {
            const rawRatio = targets.targetCalories / preTotals.kcal;
            if (Math.abs(rawRatio - 1) > 0.04) {
              scaleFactor = clamp(rawRatio, 0.72, 1.48);
              scaled = true;
              items = items.map(function (it) {
                const food = findFoodById(it.foodId);
                if (!food) return it;
                let g = it.grams * scaleFactor;
                if (food.id === 'olive_oil') {
                  g = clamp(Math.round(it.grams * clamp(scaleFactor, 0.8, 1.25)), 4, 15);
                } else if (food.id === 'boiled_egg') {
                  const eggs = clamp(Math.round(g / 55), 1, 3);
                  g = eggs * 55;
                } else if (food.id === 'dried_shrimp') {
                  g = clamp(Math.round(g), 5, 20);
                } else if (food.category === 'veg') {
                  g = Math.max(80, Math.round((it.grams * clamp(scaleFactor, 0.85, 1.25)) / 10) * 10);
                } else if (g >= 100) {
                  g = Math.max(20, Math.round(g / 10) * 10);
                } else {
                  g = Math.max(5, Math.round(g / 5) * 5);
                }
                return { meal: it.meal, foodId: it.foodId, grams: g };
              });
            }
          }
        }

        const totals = computeItemsTotals(items);
        const mealsOrder = ['breakfast', 'lunch', 'dinner', 'snack'];
        const mealBreakdown = {};
        mealsOrder.forEach(function (mk) {
          const sub = items.filter(function (it) { return it.meal === mk; });
          const subTotals = computeItemsTotals(sub);
          const names = sub.map(function (it) {
            const f = findFoodById(it.foodId);
            return f ? (f.name.split('（')[0] + ' ' + it.grams + 'g') : '';
          }).filter(Boolean);
          mealBreakdown[mk] = {
            items: sub,
            totals: subTotals,
            summary: names.join(' + ')
          };
        });

        return {
          items: items,
          totals: totals,
          origTotals: origTotals,
          hasSnack: mealBreakdown.snack.items.length > 0,
          scaled: scaled,
          scaleFactor: round1(scaleFactor * 100) / 100,
          snackAdjustedNote: snackAdjustedNote,
          mealBreakdown: mealBreakdown
        };
      }

      function getDietPlanRecommendations(dateStr) {
        const dStr = dateStr || uiState.nutritionDate || getLocalDateStr();
        const isTrainDay = isDayTrainedInPlan(dStr);
        const targets = getEffectiveTargets(dStr);
        const profile = appState.profile || {};
        const prefs = getDietPrefs();
        const snackAdvice = analyzeSnackNeed(profile, targets, isTrainDay, prefs);

        const ranked = MEAL_TEMPLATES.map(function (tpl) {
          const meta = DIET_TEMPLATE_META[tpl.id] || { flavors: ['balanced'], staples: ['mixed'], goals: ['std_cut', 'recomp'] };
          const adapted = adaptMealTemplate(tpl, targets, snackAdvice.needSnack, !!prefs.scaleToTarget);
          let rawScore = 24;
          const reasons = [];

          // 1. Region preference
          if (prefs.region === 'auto') {
            rawScore += 18;
          } else if (tpl.region === prefs.region) {
            rawScore += 28;
            reasons.push('匹配' + (REGION_LABELS[prefs.region] || tpl.regionLabel));
          } else if (prefs.flavor === 'quick' && tpl.region === 'fitness') {
            rawScore += 10;
          }

          // 2. Flavor / cooking preference
          if (meta.flavors.indexOf(prefs.flavor) !== -1) {
            rawScore += 14;
            const flLabel = (DIET_FLAVOR_LABELS[prefs.flavor] || '').split('（')[0];
            if (flLabel) reasons.push('符合' + flLabel);
          }

          // 3. Staple preference
          if (prefs.staple === 'mixed' || meta.staples.indexOf(prefs.staple) !== -1) {
            rawScore += 8;
            if (prefs.staple !== 'mixed') {
              reasons.push((DIET_STAPLE_LABELS[prefs.staple] || '').replace('偏爱', '主食'));
            }
          }

          // 4. Personal body goal & calorie proximity
          if (meta.goals.indexOf(profile.goal) !== -1) {
            rawScore += 10;
            const gLabel = GOAL_PRESETS[profile.goal] ? GOAL_PRESETS[profile.goal].label.split('（')[0] : '目标';
            reasons.push('贴合' + gLabel);
          }
          const origDiff = Math.abs(adapted.origTotals.kcal - targets.targetCalories);
          if (origDiff <= 180) rawScore += 10;
          else if (origDiff <= 380) rawScore += 6;
          else if (origDiff <= 600) rawScore += 3;

          // 5. Protein alignment & native snack alignment
          const protRatio = adapted.totals.p / Math.max(1, targets.proteinG);
          if (protRatio >= 0.85 && protRatio <= 1.25) {
            rawScore += 5;
          }
          if (!snackAdvice.needSnack && meta.nativeNoSnack) {
            rawScore += 6;
            reasons.push('原生纯三餐控糖');
          } else if (snackAdvice.needSnack && !meta.nativeNoSnack) {
            rawScore += 3;
          }

          // 6. Adapted calorie precision bonus
          const adaptedDiff = Math.abs(adapted.totals.kcal - targets.targetCalories);
          if (adaptedDiff <= 120) {
            rawScore += 3;
            if (adapted.scaled) reasons.push('已按参数校准至 ' + adapted.totals.kcal + ' kcal');
          }

          return {
            tpl: tpl,
            rawScore: rawScore,
            score: clamp(Math.round(rawScore), 52, 99),
            reasons: reasons.slice(0, 3),
            adapted: adapted
          };
        }).sort(function (a, b) {
          if (b.rawScore !== a.rawScore) return b.rawScore - a.rawScore;
          return Math.abs(a.adapted.totals.kcal - targets.targetCalories) - Math.abs(b.adapted.totals.kcal - targets.targetCalories);
        });

        return {
          dateStr: dStr,
          isTrainDay: isTrainDay,
          targets: targets,
          prefs: prefs,
          snackAdvice: snackAdvice,
          ranked: ranked
        };
      }

      function applyDietTemplateToDate(tplId, options) {
        const tpl = MEAL_TEMPLATES.find(function (t) { return t.id === tplId; });
        if (!tpl) return;
        const opts = options || {};
        const dStr = uiState.nutritionDate || getLocalDateStr();
        const isTrainDay = isDayTrainedInPlan(dStr);
        const targets = getEffectiveTargets(dStr);
        const prefs = getDietPrefs();
        const snackAdvice = analyzeSnackNeed(appState.profile, targets, isTrainDay, prefs);
        const useAdapt = opts.adapt !== false;
        const sourceItems = useAdapt
          ? adaptMealTemplate(tpl, targets, opts.needSnack !== undefined ? opts.needSnack : snackAdvice.needSnack, opts.scaleToTarget !== undefined ? opts.scaleToTarget : !!prefs.scaleToTarget).items
          : tpl.items;
        const newItems = sourceItems.map(function (it, idx) {
          return {
            id: 'tpl_' + Date.now() + '_' + idx + '_' + Math.floor(Math.random() * 1000),
            meal: it.meal,
            foodId: it.foodId,
            grams: it.grams
          };
        });
        const mode = opts.importMode || (uiState.recipeFilters && uiState.recipeFilters.importMode) || 'replace';
        if (mode === 'append') {
          if (!appState.nutritionLogs[dStr]) appState.nutritionLogs[dStr] = [];
          appState.nutritionLogs[dStr] = appState.nutritionLogs[dStr].concat(newItems);
        } else {
          appState.nutritionLogs[dStr] = newItems;
        }
        persistState();
        closeModal();
        renderApp();
        showToast('已' + (mode === 'append' ? '追加' : '应用') + '饮食方案：' + tpl.name + (useAdapt && (opts.scaleToTarget !== undefined ? opts.scaleToTarget : !!prefs.scaleToTarget) ? '（已按个人目标校准克重）' : ''));
      }

      function getPlanWithOverrides(planId) {
        const base = PLANS.find(function (p) { return p.id === planId; }) || PLANS[0];
        const ov = (appState.planOverrides && appState.planOverrides[base.id]) || {};
        const mergedDays = base.days.map(function (d, idx) {
          const dayOv = ov[idx];
          if (!dayOv) return d;
          return {
            dayName: d.dayName,
            title: dayOv.title !== undefined ? dayOv.title : d.title,
            isRest: dayOv.isRest !== undefined ? dayOv.isRest : d.isRest,
            warmup: d.warmup,
            cardioTip: d.cardioTip,
            stretch: d.stretch,
            exercises: Array.isArray(dayOv.exercises) ? dayOv.exercises : d.exercises
          };
        });
        return Object.assign({}, base, { days: mergedDays });
      }

      function isDayTrainedInPlan(dateStr) {
        const plan = getPlanWithOverrides(appState.activePlanId);
        const dayIdx = getWeekdayIndex(dateStr);
        const dayObj = plan.days[dayIdx];
        const hasLog = (appState.workouts || []).some(function (w) { return w.date === dateStr; });
        return hasLog || (dayObj && !dayObj.isRest);
      }

      function getEffectiveTargets(dateStr) {
        const dStr = dateStr || getLocalDateStr();
        const res = CalcEngine.calculateTargets(appState.profile, isDayTrainedInPlan(dStr));
        if (appState.cycleMode && appState.cycleMode.enabled && appState.cycleMode.autoAdjustCalories && PRO.computeCyclePhase) {
          const cp = PRO.computeCyclePhase(appState.cycleMode, dStr);
          if (cp && cp.kcalDelta > 0) {
            res.targetCalories += cp.kcalDelta;
            res.carbsG += Math.round((cp.kcalDelta * 0.7) / 4);
            res.fatG += Math.round((cp.kcalDelta * 0.3) / 9);
            res.cycleKcalDelta = cp.kcalDelta;
            res.cyclePhaseLabel = cp.shortLabel;
          }
        }
        return res;
      }

      function getTodayBurnedCalories(dateStr) {
        const d = dateStr || getLocalDateStr();
        return (appState.workouts || []).reduce(function (sum, w) {
          return w.date === d ? sum + (Number(w.caloriesBurned) || 0) : sum;
        }, 0);
      }

      function getWeeklyMuscleVolume() {
        const today = getLocalDateStr();
        const cutoff = addDaysStr(today, -6);
        const counts = { chest: 0, back: 0, legs: 0, shoulders: 0, arms: 0, core: 0, cardio: 0, warmup: 0, stretch: 0 };
        (appState.workouts || []).forEach(function (w) {
          if (w.date < cutoff || w.date > today) return;
          (w.exercises || []).forEach(function (item) {
            const ex = EXERCISE_MAP[item.exerciseId];
            if (!ex) return;
            const doneSets = (item.sets || []).filter(function (s) { return s.done && s.setType !== 'warmup'; }).length;
            if (doneSets <= 0) return;
            if (counts[ex.muscle] !== undefined) counts[ex.muscle] += doneSets;
            (ex.secondaryMuscles || []).forEach(function (sec) {
              if (counts[sec] !== undefined) counts[sec] += Math.round(doneSets * 0.5);
            });
          });
        });
        return counts;
      }

      function calcCardioEstimate(baseMet, intensityKey, minutes, weightKg) {
        const intObj = CARDIO_INTENSITIES[intensityKey] || CARDIO_INTENSITIES.moderate;
        const mult = intObj.mult || 1.0;
        const effMet = round1(Math.max(1, Number(baseMet) || 5.0) * mult);
        const wt = Math.max(25, Number(weightKg) || Number(appState.profile.weight) || 70);
        const mins = Math.max(1, Number(minutes) || 30);
        const kcal = Math.round(effMet * wt * (mins / 60));
        return { effMet: effMet, kcal: kcal, wt: wt, minutes: mins, intensityLabel: intObj.label };
      }

      function getCardioDraftMeta() {
        const d = uiState.cardioDraft || { category: 'ball', sportId: 'air_volleyball', intensity: 'moderate', minutes: 60 };
        const isCustom = d.category === 'custom';
        const sport = isCustom ? null : (CARDIO_SPORT_MAP[d.sportId] || CARDIO_SPORTS[0]);
        const name = isCustom ? ((d.customName || '').trim() || '自定义有氧运动') : sport.name;
        const icon = isCustom ? '✨' : sport.icon;
        const baseMet = isCustom ? Math.max(1, Number(d.customMet) || 5.5) : sport.met;
        const desc = isCustom ? '根据自定义 MET 与当前体重实时核算热量消耗' : sport.desc;
        const est = calcCardioEstimate(baseMet, d.intensity || 'moderate', d.minutes || (sport ? sport.defaultMin : 45), appState.profile.weight);
        return { isCustom: isCustom, sport: sport, name: name, icon: icon, category: d.category, baseMet: baseMet, desc: desc, est: est };
      }

      function getWeeklyCardioSummary() {
        const today = getLocalDateStr();
        const cutoff = addDaysStr(today, -6);
        let sessionsCount = 0;
        let totalMin = 0;
        let totalKcal = 0;
        let todayMin = 0;
        let todayKcal = 0;
        const sportCounts = Object.create(null);

        (appState.workouts || []).forEach(function (w) {
          if (w.date < cutoff || w.date > today) return;
          (w.cardio || []).forEach(function (c) {
            const mins = Math.max(0, Number(c.minutes) || 0);
            const kcal = Math.max(0, Number(c.kcal) || 0);
            sessionsCount += 1;
            totalMin += mins;
            totalKcal += kcal;
            if (w.date === today) {
              todayMin += mins;
              todayKcal += kcal;
            }
            const nm = c.name || '有氧运动';
            sportCounts[nm] = (sportCounts[nm] || 0) + Math.max(1, mins);
          });
        });

        let topSportName = '';
        let bestScore = -1;
        Object.keys(sportCounts).forEach(function (k) {
          if (sportCounts[k] > bestScore) {
            bestScore = sportCounts[k];
            topSportName = k;
          }
        });
        return { sessionsCount: sessionsCount, totalMin: totalMin, totalKcal: totalKcal, todayMin: todayMin, todayKcal: todayKcal, topSportName: topSportName, sportCounts: sportCounts };
      }

      function buildCardioOptgroupsHtml(selectedId) {
        const selId = selectedId || 'air_volleyball';
        const order = ['ball', 'run_walk', 'gym_machine', 'outdoor_water', 'home_hiit'];
        return order.map(function (cat) {
          const items = CARDIO_SPORTS.filter(function (s) { return s.category === cat; });
          return '<optgroup label="' + escapeHtml(CARDIO_CATEGORIES[cat] || cat) + '">' +
            items.map(function (s) {
              return '<option value="' + escapeHtml(s.id) + '"' + (s.id === selId ? ' selected' : '') + '>' + escapeHtml(s.icon + ' ' + s.name + ' (MET ' + s.met + ')') + '</option>';
            }).join('') +
          '</optgroup>';
        }).join('');
      }

      function getDayMobilityGuides(dayObj) {
        if (!dayObj) return { warmups: ['wu_dynamic_full', 'wu_worlds_greatest'], stretches: ['st_fullbody_cooldown'] };
        const warmups = [];
        const stretches = [];
        const addUnique = function (arr, id) {
          if (EXERCISE_MAP[id] && arr.indexOf(id) === -1) arr.push(id);
        };
        const textW = String(dayObj.warmup || '') + ' ' + String(dayObj.title || '');
        const textS = String(dayObj.stretch || '') + ' ' + String(dayObj.title || '');
        const muscles = new Set();
        (dayObj.exercises || []).forEach(function (item) {
          const ex = EXERCISE_MAP[item.exerciseId];
          if (ex) muscles.add(ex.muscle);
        });

        if (!dayObj.isRest) {
          if (/肩|推|卧推|胸|上肢/.test(textW) || muscles.has('chest') || muscles.has('shoulders')) {
            addUnique(warmups, 'wu_shoulder_cuff');
          }
          if (/背|拉|面拉|弹力带|悬垂/.test(textW) || muscles.has('back')) {
            addUnique(warmups, 'wu_scapular_band');
          }
          if (/深蹲|髋|踝|腿|下肢/.test(textW) || muscles.has('legs')) {
            addUnique(warmups, 'wu_hip_ankle_mobility');
          }
          if (/臀桥|弓步|后链|硬拉/.test(textW)) {
            addUnique(warmups, 'wu_glute_activation');
          }
          if (/猫牛|核心|死虫/.test(textW)) {
            addUnique(warmups, 'wu_cat_cow');
          }
          if (/开合跳|高抬腿|快走|跑步|全身|热身/.test(textW) || warmups.length === 0) {
            addUnique(warmups, 'wu_dynamic_full');
          }
          if (warmups.length < 3) {
            addUnique(warmups, muscles.has('legs') ? 'wu_worlds_greatest' : 'wu_science_warmup');
          }
        } else {
          if (/胸椎|猫牛/.test(textS)) addUnique(warmups, 'wu_cat_cow');
        }

        if (/胸|上肢|推日/.test(textS) || muscles.has('chest')) addUnique(stretches, 'st_chest_doorway');
        if (/背|拉日|上肢/.test(textS) || muscles.has('back')) addUnique(stretches, 'st_lat_back');
        if (/肩|手臂|三头|二头|推日/.test(textS) || muscles.has('arms') || muscles.has('shoulders')) addUnique(stretches, 'st_tricep_shoulder');
        if (/股四|大腿前|屈髋|髋屈|下肢|腿/.test(textS) || muscles.has('legs')) addUnique(stretches, 'st_quad_hipflexor');
        if (/腘绳|臀|梨状|下肢|腿/.test(textS) || muscles.has('legs')) addUnique(stretches, 'st_hamstring_glute');
        if (/小腿|快走|慢跑|有氧/.test(textS) || muscles.has('cardio')) addUnique(stretches, 'st_calf_release');
        if (/泡沫轴/.test(textS)) addUnique(stretches, 'st_foam_roller');
        if (/胸椎/.test(textS)) addUnique(stretches, 'wu_cat_cow');
        if (/全身|放松|自由|拉伸/.test(textS) || stretches.length === 0) addUnique(stretches, 'st_fullbody_cooldown');
        if (dayObj.isRest && stretches.length < 2) addUnique(stretches, 'st_foam_roller');

        return {
          warmups: warmups.slice(0, 4),
          stretches: stretches.slice(0, 4)
        };
      }

      function renderMobilityGuidePanel(dayObj) {
        const guides = getDayMobilityGuides(dayObj);
        const hasWarmup = guides.warmups.length > 0;
        const hasStretch = guides.stretches.length > 0;
        const postureIds = (appState.postureWarmupIds || []).filter(function (id) { return Boolean(EXERCISE_MAP[id]); });
        const postureCustom = Array.isArray(appState.postureWarmupCustom) ? appState.postureWarmupCustom : [];
        const hasPosture = postureIds.length > 0 || postureCustom.length > 0;
        if (!hasWarmup && !hasStretch && !hasPosture) return '';
        return '<div class="mobility-panel">' +
          (hasWarmup
            ? '<div class="mobility-row">' +
                '<span class="badge badge-warning">练前热身详解</span>' +
                (dayObj && dayObj.warmup && dayObj.warmup !== '无' ? '<span class="fs-12 text-muted">' + escapeHtml(dayObj.warmup) + '</span>' : '') +
              '</div>' +
              '<div class="mobility-row">' +
                guides.warmups.map(function (id) {
                  const ex = EXERCISE_MAP[id];
                  return ex ? '<button type="button" class="mobility-chip warmup-chip" data-open-ex="' + ex.id + '">' + escapeHtml(ex.name) + ' ▸</button>' : '';
                }).join('') +
              '</div>'
            : '') +
          (hasPosture
            ? '<div class="mobility-row" style="' + (hasWarmup ? 'padding-top:6px;border-top:1px dashed var(--card-border);' : '') + '">' +
                '<span class="badge badge-danger">体态矫正专项热身（来自体态评估）</span>' +
                '<span class="fs-12 text-muted">练前松解过紧 + 激活薄弱肌群防代偿</span>' +
              '</div>' +
              '<div class="mobility-row">' +
                postureIds.map(function (id) {
                  const ex = EXERCISE_MAP[id];
                  return ex ? '<button type="button" class="mobility-chip warmup-chip" data-open-ex="' + ex.id + '">' + escapeHtml(ex.name) + ' ▸</button>' : '';
                }).join('') +
                postureCustom.map(function (c) {
                  const sec = c.sec || 30;
                  return '<button type="button" class="mobility-chip warmup-chip" data-start-mobility-timer="' + sec + '" data-mobility-label="' + escapeHtml(c.name) + '">' + escapeHtml(c.name) + ' (' + sec + 's)</button>';
                }).join('') +
                '<button type="button" class="btn btn-xs btn-secondary" data-start-mobility-timer="30" data-mobility-label="体态矫正计时">30s 拉伸计时</button>' +
              '</div>'
            : '') +
          (hasStretch
            ? '<div class="mobility-row" style="' + ((hasWarmup || hasPosture) ? 'padding-top:6px;border-top:1px dashed var(--card-border);' : '') + '">' +
                '<span class="badge badge-primary">练后拉伸详解</span>' +
                (dayObj && dayObj.stretch ? '<span class="fs-12 text-muted">' + escapeHtml(dayObj.stretch) + '</span>' : '') +
              '</div>' +
              '<div class="mobility-row">' +
                guides.stretches.map(function (id) {
                  const ex = EXERCISE_MAP[id];
                  return ex ? '<button type="button" class="mobility-chip stretch-chip" data-open-ex="' + ex.id + '">' + escapeHtml(ex.name) + ' ▸</button>' : '';
                }).join('') +
                '<button type="button" class="btn btn-xs btn-secondary" data-start-mobility-timer="30" data-mobility-label="拉伸保持倒计时">30s 拉伸计时</button>' +
              '</div>'
            : '') +
        '</div>';
      }

      function getExerciseRelatedTermIds(ex) {
        if (!ex) return ['rpe', 'eccentric_concentric', 'compound_isolation'];
        const ids = [];
        const pushUnique = function (id) {
          if (GLOSSARY_MAP[id] && ids.indexOf(id) === -1) ids.push(id);
        };
        if (ex.muscle === 'warmup' || ex.muscle === 'stretch') {
          pushUnique('warmup_stretch');
          pushUnique('active_recovery');
          pushUnique('doms');
          pushUnique('warmup_working_sets');
          return ids.slice(0, 4);
        }
        if (ex.muscle === 'cardio') {
          pushUnique('hiit_met');
          pushUnique('caloric_balance');
          pushUnique('active_recovery');
          pushUnique('recomp');
          return ids.slice(0, 4);
        }
        if (ex.pattern === 'hinge') {
          pushUnique('hip_hinge');
          pushUnique('core_bracing');
          pushUnique('eccentric_concentric');
          pushUnique('rpe');
        } else if (ex.pattern === 'squat' || ex.pattern === 'lunge') {
          pushUnique('core_bracing');
          pushUnique('compound_isolation');
          pushUnique('eccentric_concentric');
          pushUnique('rpe');
        } else if (ex.pattern === 'push' || ex.pattern === 'pull') {
          pushUnique('scapular_retraction');
          pushUnique('compound_isolation');
          pushUnique('eccentric_concentric');
          pushUnique('peak_contraction');
        } else if (ex.pattern === 'isolation') {
          pushUnique('peak_contraction');
          pushUnique('mind_muscle');
          pushUnique('eccentric_concentric');
          pushUnique('failure_rir');
        } else if (ex.pattern === 'core') {
          pushUnique('core_bracing');
          pushUnique('mind_muscle');
          pushUnique('rest_interval');
          pushUnique('rpe');
        } else {
          pushUnique('eccentric_concentric');
          pushUnique('rpe');
          pushUnique('compound_isolation');
        }
        return ids.slice(0, 4);
      }

      function getContextGlossaryTermIds(context, planObj, dayObj) {
        const ids = [];
        const pushUnique = function (id) {
          if (GLOSSARY_MAP[id] && ids.indexOf(id) === -1) ids.push(id);
        };
        if (context === 'plans') {
          pushUnique('progressive_overload');
          pushUnique('split_training');
          pushUnique('rpe');
          pushUnique('rest_interval');
          pushUnique('warmup_working_sets');
          pushUnique('compound_isolation');
          if (dayObj && dayObj.isRest) {
            pushUnique('active_recovery');
            pushUnique('warmup_stretch');
          } else {
            pushUnique('warmup_stretch');
            if (planObj && /HIIT|燃脂|有氧/i.test((planObj.name || '') + (planObj.cardioStrategy || ''))) {
              pushUnique('hiit_met');
            }
          }
          return ids.slice(0, 7);
        }
        if (context === 'workout') {
          pushUnique('rpe');
          pushUnique('one_rm');
          pushUnique('volume');
          pushUnique('failure_rir');
          pushUnique('rest_interval');
          pushUnique('warmup_working_sets');
          pushUnique('eccentric_concentric');
          pushUnique('hiit_met');
          return ids.slice(0, 8);
        }
        return ['rpe', 'one_rm', 'progressive_overload', 'eccentric_concentric'];
      }

      function renderContextGlossaryPanel(title, subtitle, termIds) {
        const terms = (termIds || []).map(function (id) { return GLOSSARY_MAP[id]; }).filter(Boolean);
        if (terms.length === 0) return '';
        return '<div class="glossary-panel">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<span class="badge badge-primary">' + escapeHtml(title || '健身名词速查') + '</span>' +
              (subtitle ? '<span class="fs-12 text-muted">' + escapeHtml(subtitle) + '</span>' : '') +
            '</div>' +
            '<button type="button" class="btn btn-xs btn-secondary" data-open-glossary-all="1">全部 ' + FITNESS_GLOSSARY.length + ' 个名词词典 ▸</button>' +
          '</div>' +
          '<div class="flex flex-wrap gap-1">' +
            terms.map(function (g) {
              return '<button type="button" class="term-chip" data-open-term="' + g.id + '">' + escapeHtml(g.abbr) + ' <span class="text-primary">?</span></button>';
            }).join('') +
          '</div>' +
        '</div>';
      }

      function filterGlossaryTerms(filters) {
        const gf = filters || { category: 'all', search: '' };
        const q = (gf.search || '').trim().toLowerCase();
        return FITNESS_GLOSSARY.filter(function (g) {
          if (gf.category && gf.category !== 'all' && g.category !== gf.category) return false;
          if (q) {
            const hay = (g.term + ' ' + g.abbr + ' ' + g.en + ' ' + g.summary + ' ' + g.detail).toLowerCase();
            if (hay.indexOf(q) === -1) return false;
          }
          return true;
        });
      }

      function openGlossaryModal(termId) {
        const g = GLOSSARY_MAP[termId];
        if (!g) return;
        const relatedItems = (g.related || []).map(function (rid) { return GLOSSARY_MAP[rid]; }).filter(Boolean);
        const rpeTableHtml = g.id === 'rpe'
          ? '<div class="table-wrap mt-2"><table><thead><tr><th>RPE 分值</th><th>保留余力 (RIR)</th><th>体感描述与适用场景</th></tr></thead><tbody>' +
              '<tr><td class="tabular fw-600">RPE 10</td><td class="tabular">0 次（力竭）</td><td>标准姿势再也起不来；仅孤立末组偶尔使用</td></tr>' +
              '<tr><td class="tabular fw-600">RPE 9</td><td class="tabular">还能做 1 次</td><td>非常吃力；增肌/力量主项最后一组常用</td></tr>' +
              '<tr><td class="tabular fw-600 text-primary">RPE 8</td><td class="tabular text-primary fw-600">还能做 2 次</td><td>黄金甜点区：高刺激且安全，适合绝大多数正式组</td></tr>' +
              '<tr><td class="tabular fw-600">RPE 7</td><td class="tabular">还能做 3 次</td><td>明显发力但流畅；适合新手打基础、热身过渡与减载周</td></tr>' +
            '</tbody></table></div>'
          : '';

        const html = '<div class="space-y-3">' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<span class="badge badge-primary">' + escapeHtml(GLOSSARY_CAT_LABELS[g.category] || '健身名词') + '</span>' +
            '<span class="badge">' + escapeHtml(g.abbr) + '</span>' +
            '<span class="fs-12 text-muted">' + escapeHtml(g.en) + '</span>' +
          '</div>' +

          '<div class="card" style="background:var(--secondary);padding:12px;">' +
            '<div class="fs-12 fw-600 text-primary">一句话秒懂</div>' +
            '<div class="fs-13 fw-600 mt-1" style="line-height:1.6;">' + escapeHtml(g.summary) + '</div>' +
          '</div>' +

          '<div class="card" style="padding:12px;">' +
            '<div class="fs-13 fw-600">科学解释与执行标准</div>' +
            '<div class="fs-13 text-muted mt-1" style="line-height:1.65;">' + escapeHtml(g.detail) + '</div>' +
            rpeTableHtml +
          '</div>' +

          '<div class="card" style="padding:12px;border-color:var(--primary);">' +
            '<div class="fs-13 fw-600 text-primary">在 FitCraft 工作台里怎么用</div>' +
            '<div class="fs-13 mt-1" style="line-height:1.6;">' + escapeHtml(g.inAppUsage) + '</div>' +
          '</div>' +

          '<div class="card" style="padding:12px;background:var(--secondary);">' +
            '<div class="fs-13 fw-600 text-warning">常见误区避坑</div>' +
            '<div class="fs-13 text-muted mt-1" style="line-height:1.6;">' + escapeHtml(g.mistakes) + '</div>' +
          '</div>' +

          (relatedItems.length
            ? '<div>' +
                '<div class="fs-12 fw-600 text-muted mb-2">关联名词（点击继续查看）</div>' +
                '<div class="flex flex-wrap gap-1">' +
                  relatedItems.map(function (rg) {
                    return '<button type="button" class="term-chip" data-open-term="' + rg.id + '">' + escapeHtml(rg.abbr) + ' ▸</button>';
                  }).join('') +
                '</div>' +
              '</div>'
            : '') +

          '<div class="flex flex-wrap items-center justify-between gap-2 pt-2" style="border-top:1px solid var(--card-border);padding-top:12px;">' +
            '<button type="button" class="btn btn-sm btn-secondary" data-open-glossary-all="1">在弹窗中浏览全部 ' + FITNESS_GLOSSARY.length + ' 个名词</button>' +
            '<button type="button" class="btn btn-sm btn-primary" data-goto-glossary="1">前往「动作百科 · 名词词典」</button>' +
          '</div>' +
        '</div>';

        openModal(g.term, '健身名词百科 · 同步服务于动作百科 / 方案推荐 / 训练打卡', html);
      }

      function renderModalGlossaryListHtml() {
        const gf = uiState.glossaryFilters || { category: 'all', search: '' };
        const matched = filterGlossaryTerms(gf);
        return (
          '<div class="fs-12 text-muted">共匹配 <strong>' + matched.length + '</strong> 个核心健身名词（点击卡片查看完整详解与实战避坑）</div>' +
          (matched.length === 0
            ? '<div class="card text-muted fs-13" style="text-align:center;padding:24px;">未找到匹配名词，换个关键词或切换「全部名词」试试。</div>'
            : '<div class="grid grid-2" style="gap:10px">' +
                matched.map(function (g) {
                  return '<div class="card" style="padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">' +
                    '<div>' +
                      '<div class="flex items-center justify-between gap-2">' +
                        '<span class="fw-600 fs-13">' + escapeHtml(g.term) + '</span>' +
                        '<span class="badge">' + escapeHtml(GLOSSARY_CAT_LABELS[g.category] || '') + '</span>' +
                      '</div>' +
                      '<div class="fs-12 text-muted mt-1" style="line-height:1.5;">' + escapeHtml(g.summary) + '</div>' +
                    '</div>' +
                    '<div class="flex justify-end"><button type="button" class="btn btn-xs btn-secondary" data-open-term="' + g.id + '">查看详解 ▸</button></div>' +
                  '</div>';
                }).join('') +
              '</div>')
        );
      }

      function renderGlossaryBrowserModalBody() {
        const gf = uiState.glossaryFilters || { category: 'all', search: '' };
        return '<div class="space-y-3">' +
          '<div class="card" style="padding:12px;background:var(--secondary);">' +
            '<div class="form-group mb-2">' +
              '<label class="form-label" for="modal-glossary-search">搜索健身名词（支持中英文/缩写，如 RPE、1RM、离心、分化、力竭）</label>' +
              '<input id="modal-glossary-search" type="search" class="input" placeholder="输入关键词快速查找..." value="' + escapeHtml(gf.search || '') + '"/>' +
            '</div>' +
            '<div class="pill-row">' +
              Object.keys(GLOSSARY_CAT_LABELS).map(function (ck) {
                return '<button type="button" class="pill' + ((gf.category || 'all') === ck ? ' active' : '') + '" data-modal-glossary-cat="' + ck + '">' + GLOSSARY_CAT_LABELS[ck] + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div id="modal-glossary-results-slot" class="space-y-3">' + renderModalGlossaryListHtml() + '</div>' +
        '</div>';
      }

      function openGlossaryBrowserModal() {
        openModal('健身名词全能词典 (' + FITNESS_GLOSSARY.length + ' 项)', '无需离开当前训练或课表页面，随时速查专业术语', renderGlossaryBrowserModalBody());
      }

      function copyTextWithFeedback(text, successMsg) {
        if (!text) return;
        if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(text).then(function () {
            showToast(successMsg || '已复制到剪贴板');
          }).catch(function () {
            fallbackCopyText(text, successMsg);
          });
        } else {
          fallbackCopyText(text, successMsg);
        }
      }

      function fallbackCopyText(text, successMsg) {
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          showToast(successMsg || '已复制到剪贴板');
        } catch (e) {
          showToast('请手动长按选中下方文本框进行复制');
        }
      }

      function renderCloudSyncModalBody() {
        const cfg = CloudSync.getConfig();
        const rt = CloudSync.getRuntime();
        const pairingUrl = CloudSync.buildPairingUrl();
        const pairingCode = CloudSync.buildPairingCode();

        if (!cfg.enabled) {
          return '<div class="space-y-3">' +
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
              (rt.lastError ? '<div class="fs-12 text-error mb-2">上次连接提示：' + escapeHtml(rt.lastError) + '</div>' : '') +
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
                (cfg.ownerLogin ? '<span class="fw-600 fs-13">@' + escapeHtml(cfg.ownerLogin) + '</span>' : '') +
                '<span class="fs-12 text-muted tabular">上次同步：' + formatSyncTime(cfg.lastSyncAt) + '</span>' +
              '</div>' +
              '<a href="https://gist.github.com/' + encodeURIComponent(cfg.gistId) + '" target="_blank" rel="noopener noreferrer" class="btn btn-xs btn-secondary">查看私有 Gist ↗</a>' +
            '</div>' +
            '<div class="fs-12 text-muted mt-1 tabular">云端档案 ID：<code>' + escapeHtml(cfg.gistId) + '</code> · 文件：<code>' + CLOUD_SYNC_FILE + '</code></div>' +
            (rt.lastError ? '<div class="fs-12 text-error mt-1">错误信息：' + escapeHtml(rt.lastError) + '</div>' : '') +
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
            '<div class="form-group mt-2">' +
              '<label class="form-label" for="cloud-pairing-preview">手机配对链接预览（点开后会自动隐藏地址栏参数，请勿公开分享）</label>' +
              '<input id="cloud-pairing-preview" type="text" readonly class="input input-sm tabular" value="' + escapeHtml(pairingUrl) + '" data-pairing-code="' + escapeHtml(pairingCode) + '"/>' +
            '</div>' +
          '</div>' +

          '<div class="flex flex-wrap items-center justify-between gap-2 pt-2" style="border-top:1px solid var(--card-border);padding-top:12px;">' +
            '<span class="fs-12 text-muted">断开仅清除本机凭据，不会删除云端或本机健身记录</span>' +
            '<button type="button" class="btn btn-sm btn-danger" id="btn-cloud-disconnect">断开本机云同步</button>' +
          '</div>' +
        '</div>';
      }

      function openCloudSyncModal() {
        openModal('手机 & 电脑自动云端同步', '基于个人 GitHub 私有 Gist，实现多端实时自动同步与手机一键配对', renderCloudSyncModalBody());
      }

      function getWorkoutBestRecord(exerciseId) {
        let bestWeight = 0;
        let best1RM = 0;
        let bestText = '暂无记录';
        (appState.workouts || []).forEach(function (w) {
          (w.exercises || []).forEach(function (item) {
            if (item.exerciseId !== exerciseId) return;
            (item.sets || []).forEach(function (s) {
              if (!s.done || s.setType === 'warmup' || s.setType === 'drop') return;
              const wt = Number(s.weight) || 0;
              const rp = Number(s.reps) || 0;
              const est = CalcEngine.estimate1RM(wt, rp).avg;
              if (est > best1RM || (est === best1RM && wt > bestWeight)) {
                best1RM = est;
                bestWeight = wt;
                bestText = (wt > 0 ? wt + 'kg × ' : '徒手 × ') + rp + '次 (e1RM ' + est + 'kg)';
              }
            });
          });
        });
        return { bestWeight, best1RM, bestText };
      }

      function computeStreakDays() {
        const set = new Set((appState.workouts || []).map(function (w) { return w.date; }));
        const today = getLocalDateStr();
        // Count consecutive weeks/days with workout or active streak ending today or yesterday
        let streak = 0;
        let cursor = set.has(today) ? today : addDaysStr(today, -1);
        // Allow rest days within active week streak? Let's count consecutive active days OR days since last miss > 2 days.
        // Simpler and intuitive: consecutive training check-ins within 2-day recovery spacing!
        let restGap = 0;
        let checkDate = today;
        for (let i = 0; i < 60; i++) {
          if (set.has(checkDate)) {
            streak++;
            restGap = 0;
          } else {
            restGap++;
            if (i === 0 && restGap === 1) {
              // Today not logged yet; don't break streak immediately
            } else if (restGap >= 3) {
              break;
            }
          }
          checkDate = addDaysStr(checkDate, -1);
        }
        return streak;
      }

      function getPlanEquipmentStats(plan) {
        let total = 0, machine = 0, free = 0, body = 0;
        (plan.days || []).forEach(function (d) {
          (d.exercises || []).forEach(function (it) {
            const ex = EXERCISE_MAP[it.exerciseId];
            if (!ex || ex.muscle === 'warmup' || ex.muscle === 'stretch' || ex.muscle === 'cardio') return;
            total++;
            if (ex.equipment === 'machine') machine++;
            else if (ex.equipment === 'barbell' || ex.equipment === 'dumbbell') free++;
            else body++;
          });
        });
        const denom = Math.max(1, total);
        const machinePct = Math.round((machine / denom) * 100);
        const freePct = Math.round((free / denom) * 100);
        let styleLabel = plan.styleTag || '均衡混合';
        if (!plan.styleTag) {
          if (machinePct >= 60) styleLabel = '固定器械主导';
          else if (freePct >= 70 && machinePct <= 15) styleLabel = '自由器械主导';
          else if (freePct === 0 && machinePct === 0) styleLabel = '纯自重徒手';
          else if (machinePct === 0) styleLabel = '纯哑铃/自重';
          else styleLabel = '自由+器械均衡';
        }
        return { total: total, machinePct: machinePct, freePct: freePct, styleLabel: styleLabel };
      }

      function getPlanMatchRanking(prefs) {
        return PLANS.map(function (plan) {
          const eqStats = getPlanEquipmentStats(plan);
          let rawScore = 18;
          const reasons = [];
          if (plan.match.goals.indexOf(prefs.goal) !== -1) {
            rawScore += 18;
            reasons.push('契合您的目标模式');
          }
          if (plan.match.levels.indexOf(prefs.level) !== -1) {
            rawScore += 14;
            reasons.push('难度匹配当前经验');
          }
          if (plan.match.days.indexOf(Number(prefs.days)) !== -1) {
            rawScore += 20;
            reasons.push('正好每周 ' + plan.daysPerWeek + ' 练');
          } else {
            const diff = Math.abs(plan.daysPerWeek - Number(prefs.days));
            rawScore -= diff * 7;
          }

          // Equipment & style matching
          if (prefs.equip === 'gym_machine') {
            if (plan.match.equip.indexOf('gym_machine') !== -1 || eqStats.machinePct >= 60) {
              rawScore += 32;
              reasons.push('固定器械占比 ' + eqStats.machinePct + '%');
            } else if (plan.match.equip.indexOf('gym') !== -1 && eqStats.machinePct >= 30) {
              rawScore += 10;
            } else {
              rawScore -= 22;
            }
          } else if (prefs.equip === 'gym_free') {
            if (plan.match.equip.indexOf('gym_free') !== -1 || (plan.match.equip.indexOf('gym') !== -1 && eqStats.freePct >= 70 && eqStats.machinePct <= 20)) {
              rawScore += 32;
              reasons.push('自由器械占比 ' + eqStats.freePct + '%');
            } else if (plan.match.equip.indexOf('gym') !== -1 && eqStats.freePct >= 45) {
              rawScore += 12;
            } else if (plan.match.equip.indexOf('dumbbell') !== -1) {
              rawScore += 8;
            } else {
              rawScore -= 22;
            }
          } else if (plan.match.equip.indexOf(prefs.equip) !== -1) {
            rawScore += 26;
            reasons.push('完全适配您的场地器械');
          } else if (prefs.equip === 'gym') {
            rawScore += 6;
          } else {
            rawScore -= 22;
          }
          return { plan: plan, rawScore: rawScore, score: clamp(Math.round(rawScore), 15, 99), reasons: reasons, eqStats: eqStats };
        }).sort(function (a, b) { return b.rawScore - a.rawScore; });
      }

      // =========================================================
      // 8. Pure SVG Charts & Anatomical/Posture Diagrams (text >= 12px)
      // =========================================================
      function renderCalorieRingSvg(consumed, target) {
        const r = 40;
        const c = 2 * Math.PI * r;
        const pct = target > 0 ? clamp(consumed / target, 0, 1.2) : 0;
        const dash = Math.min(pct, 1) * c;
        const color = consumed > target + 150 ? 'var(--error)' : (consumed >= target * 0.85 ? 'var(--success)' : 'var(--primary)');
        const remain = target - consumed;
        return '<svg width="104" height="104" viewBox="0 0 104 104" aria-label="热量圆环">' +
          '<circle cx="52" cy="52" r="' + r + '" fill="none" stroke="var(--secondary)" stroke-width="10"/>' +
          '<circle cx="52" cy="52" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + dash.toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 52 52)"/>' +
          '<text x="52" y="49" text-anchor="middle" fill="var(--foreground)" font-size="14" font-weight="700">' + Math.round(pct * 100) + '%</text>' +
          '<text x="52" y="66" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + (remain >= 0 ? '余' + remain : '超' + Math.abs(remain)) + '</text>' +
          '</svg>';
      }

      // =========================================================
      // Sleep & Recovery Engine + 14-Day SVG Chart
      // =========================================================
      function parseTimeToMinutes(hhmm) {
        if (!hhmm || typeof hhmm !== 'string') return 0;
        const parts = hhmm.split(':');
        const h = clamp(parseInt(parts[0], 10) || 0, 0, 23);
        const m = clamp(parseInt(parts[1], 10) || 0, 0, 59);
        return h * 60 + m;
      }

      function formatMinutesToHHMM(totalMin) {
        const wrapped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
        const h = Math.floor(wrapped / 60);
        const m = wrapped % 60;
        return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
      }

      function computeSleepDurationHours(bedtime, wakeTime) {
        const b = parseTimeToMinutes(bedtime);
        const w = parseTimeToMinutes(wakeTime);
        let diff = w - b;
        if (diff <= 0) diff += 1440;
        return round1(diff / 60);
      }

      function getSleepPrefs() {
        return Object.assign({}, DEFAULT_SLEEP_PREFS, appState.sleepPrefs || {});
      }

      function getSleepSummaryStats(sleepLogs, targetHours) {
        const tgt = Number(targetHours) || 7.5;
        const sorted = (sleepLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
        if (sorted.length === 0) {
          return {
            count: 0,
            latest: null,
            avg7: 0,
            avgQuality7: 0,
            avgEnergy7: 0,
            sleepDebt7: 0,
            regularityScore: 0,
            targetMetDays7: 0,
            topNegFactors: []
          };
        }
        const recent7 = sorted.slice(-7);
        const sumDur = recent7.reduce(function (acc, r) { return acc + (Number(r.durationHours) || 0); }, 0);
        const sumQual = recent7.reduce(function (acc, r) { return acc + (Number(r.quality) || 3); }, 0);
        const sumEng = recent7.reduce(function (acc, r) { return acc + (Number(r.energy) || 3); }, 0);
        const debt7 = recent7.reduce(function (acc, r) {
          return acc + Math.max(0, tgt - (Number(r.durationHours) || 0));
        }, 0);
        const metDays = recent7.filter(function (r) { return (Number(r.durationHours) || 0) >= tgt - 0.1; }).length;

        // Bedtime regularity (0-100) using circular shift around noon so 23:30 and 00:15 are 45 min apart
        let regScore = 100;
        if (recent7.length >= 2) {
          const bedMins = recent7.map(function (r) {
            const m = parseTimeToMinutes(r.bedtime || '23:30');
            return m < 720 ? m + 1440 : m;
          });
          const mean = bedMins.reduce(function (a, b) { return a + b; }, 0) / bedMins.length;
          const variance = bedMins.reduce(function (a, b) { return a + Math.pow(b - mean, 2); }, 0) / bedMins.length;
          const sdMin = Math.sqrt(variance);
          regScore = Math.round(clamp(100 - Math.max(0, sdMin - 10) * 0.72, 20, 100));
        }

        const factorCounts = {};
        recent7.forEach(function (r) {
          (r.factors || []).forEach(function (f) {
            if (SLEEP_FACTOR_LABELS[f] && SLEEP_FACTOR_LABELS[f].type === 'neg') {
              factorCounts[f] = (factorCounts[f] || 0) + 1;
            }
          });
        });
        const topNegFactors = Object.keys(factorCounts).map(function (k) {
          return { key: k, label: SLEEP_FACTOR_LABELS[k].label, count: factorCounts[k] };
        }).sort(function (a, b) { return b.count - a.count; });

        return {
          count: sorted.length,
          latest: sorted[sorted.length - 1],
          avg7: round1(sumDur / recent7.length),
          avgQuality7: round1(sumQual / recent7.length),
          avgEnergy7: round1(sumEng / recent7.length),
          sleepDebt7: round1(debt7),
          regularityScore: regScore,
          targetMetDays7: metDays,
          recentCount7: recent7.length,
          topNegFactors: topNegFactors
        };
      }

      function computeSleepPlanRecommendation(profile, sleepPrefs, sleepLogs, activePlan) {
        const prefs = Object.assign({}, DEFAULT_SLEEP_PREFS, sleepPrefs || {});
        const goal = (profile && profile.goal) || 'recomp';
        const daysPerWeek = (activePlan && activePlan.daysPerWeek) ? Number(activePlan.daysPerWeek) : 4;

        // 1. Dynamic optimal sleep duration target
        let targetHours = 7.5;
        const targetReasons = ['成人基础生理修复底线 7.5 小时'];
        if (daysPerWeek >= 5) {
          targetHours += 0.5;
          targetReasons.push('当前高频分化训练（每周 ' + daysPerWeek + ' 练），需额外 +0.5h 深度慢波睡眠促进生长激素分泌与中枢神经恢复');
        } else if (daysPerWeek === 4) {
          targetHours += 0.25;
          targetReasons.push('每周 ' + daysPerWeek + ' 练中等容量，增加 +0.25h 促进肌纤维超量恢复');
        }
        if (goal === 'std_cut' || goal === 'lean_cut') {
          targetHours += 0.25;
          targetReasons.push('减脂热量缺口期容易皮质醇升高与肌肉流失，额外 +0.25h 睡眠可保护瘦体重并稳定食欲激素');
        } else if (goal === 'fast_bulk') {
          targetHours += 0.25;
          targetReasons.push('高效增肌期训练容量大，充足睡眠可显著提升蛋白质合成效率');
        }
        targetHours = clamp(Math.round(targetHours * 4) / 4, 7.5, 9.0);

        const stats = getSleepSummaryStats(sleepLogs, targetHours);
        const wakeMin = parseTimeToMinutes(prefs.wakeTarget || '07:00');
        const onsetMin = prefs.issue === 'hard_fall_asleep' ? 25 : 15;

        // 2. 90-min sleep cycle windows (each full cycle = 90 min + onset buffer)
        const deepBedMin = wakeMin - (6 * 90 + onsetMin); // 9h
        const idealBedMin = wakeMin - Math.round(targetHours * 60 + onsetMin); // exact target
        const cycle5BedMin = wakeMin - (5 * 90 + onsetMin); // 7.5h (5 cycles)
        const fallbackBedMin = wakeMin - (4 * 90 + onsetMin); // 6h (4 cycles)

        const cycleWindows = [
          {
            tier: 'deep',
            title: '深度超量修复（6 周期）',
            hours: 9.0,
            bedtime: formatMinutesToHHMM(deepBedMin),
            badge: '大肌群练腿/背日首选',
            desc: '9 小时完整 6 周期 + ' + onsetMin + ' 分钟入睡缓冲，适合大重量硬拉/深蹲日或还清睡眠债。'
          },
          {
            tier: 'recommended',
            title: '个人黄金推荐（匹配目标 ' + targetHours + 'h）',
            hours: targetHours,
            bedtime: formatMinutesToHHMM(idealBedMin),
            badge: '每日主推',
            desc: '贴合你「' + ((GOAL_PRESETS[goal] && GOAL_PRESETS[goal].label.split(' ')[0]) || '当前目标') + ' + 周 ' + daysPerWeek + ' 练」的恢复需求；若追求完整 5 个 90 分钟周期，也可在 ' + formatMinutesToHHMM(cycle5BedMin) + ' 上床（7.5h）。'
          },
          {
            tier: 'fallback',
            title: '临时应急底线（4 周期）',
            hours: 6.0,
            bedtime: formatMinutesToHHMM(fallbackBedMin),
            badge: '仅限偶发加班',
            desc: '在浅睡周期末醒来可减轻起床眩晕感；但连续超过 2 天会导致睾酮下降与训练力量下滑，次日建议小睡 20 分钟。'
          }
        ];

        // 3. Daily circadian & fitness recovery timeline
        const caffeineCutoffHrs = (prefs.issue === 'hard_fall_asleep' || prefs.caffeineHabit === 'heavy') ? 10 : 9;
        const caffeineCutoffMin = idealBedMin - caffeineCutoffHrs * 60;
        const workoutCutoffMin = idealBedMin - 150; // 2.5h before bed
        const winddownStartMin = idealBedMin - 60;
        const dinnerCutoffMin = idealBedMin - 180;

        let napAdvice = '可安排 15-20 分钟「能量小睡」，切勿超过 30 分钟以免进入深睡期引发睡眠惯性。';
        if (prefs.issue === 'hard_fall_asleep') {
          napAdvice = '你当前存在入睡困难，建议暂时取消白天午睡（或严格 ≤15 分钟且 13:30 前结束），以保留充足的夜间睡眠驱动力。';
        } else if (stats.sleepDebt7 >= 3) {
          napAdvice = '你近 7 天累计欠睡 ' + stats.sleepDebt7 + 'h，强烈建议午间补觉 20-25 分钟，能明显改善下午注意力与傍晚训练表现。';
        }

        let workoutAdvice = '高强度力量训练建议在此时间前结束，留足 2.5 小时让核心体温与交感神经回落。';
        if (prefs.workoutSlot === 'late_night') {
          workoutAdvice = '你习惯 20:30 后晚间训练：请务必改用无咖啡因泵感氮泵/纯瓜氨酸；练后立刻温水淋浴降温 + 摄入易消化碳水蛋白（如香蕉+乳清蛋白）+ 5 分钟「生理叹息」慢呼吸，加速副交感神经接管。';
        } else if (prefs.workoutSlot === 'morning') {
          workoutAdvice = '你的早晨训练作息对昼夜节律非常友好！晨练配合户外阳光能显著提高当晚褪黑素峰值与深睡比例。';
        }

        let caffeineAdvice = '咖啡因半衰期约 5-6 小时，此时间后停喝美式、浓茶、可乐及含咖啡因氮泵，避免剥夺前半夜深度睡眠。';
        if (prefs.caffeineHabit === 'none') {
          caffeineAdvice = '你基本不摄入咖啡因，这是非常优秀的睡眠保护习惯，继续保持！';
        }

        const timeline = [
          {
            time: prefs.wakeTarget + ' - ' + formatMinutesToHHMM(wakeMin + 30),
            title: '晨起光照锚点 + 补水',
            tag: '生物钟启动',
            detail: '起床后 30 分钟内到阳台/户外接触自然光 10-15 分钟（阴天 20 分钟）并喝 300ml 温水，立刻抑制残余褪黑素，精准设定约 15-16 小时后的夜间困意开关。'
          },
          {
            time: formatMinutesToHHMM(caffeineCutoffMin) + ' 前',
            title: '咖啡因 / 氮泵最晚截止线',
            tag: '腺苷保护',
            detail: caffeineAdvice
          },
          {
            time: '13:00 - 14:30',
            title: '黄金能量小睡窗口',
            tag: prefs.issue === 'hard_fall_asleep' ? '建议跳过' : '限 15-20 分钟',
            detail: napAdvice
          },
          {
            time: formatMinutesToHHMM(dinnerCutoffMin) + ' 前',
            title: '晚餐主餐收尾',
            tag: '控糖护胃',
            detail: '睡前 3 小时完成主要进食，避免高油重辣引发胃食管反流或夜间体温居高不下；减脂期若睡前饥饿，可在睡前 60-90 分钟补充 150g 无糖希腊酸奶或 200ml 温脱脂奶。'
          },
          {
            time: formatMinutesToHHMM(workoutCutoffMin) + ' 前',
            title: '高强度训练建议收尾线',
            tag: prefs.workoutSlot === 'late_night' ? '晚练专属降温' : '神经回落',
            detail: workoutAdvice
          },
          {
            time: formatMinutesToHHMM(winddownStartMin) + ' 开始',
            title: '睡前 60 分钟降速仪式',
            tag: '核心降温',
            detail: '关闭头顶强白光改用暖黄低位灯光、手机开启夜间模式/远离床头；洗一个 40°C 热水澡或泡脚 15 分钟（洗完皮肤散热可诱导核心体温下降，加快入睡）；卧室温度控制在 18-20°C。'
          },
          {
            time: formatMinutesToHHMM(idealBedMin),
            title: '准时上床熄灯入睡',
            tag: '目标 ' + targetHours + 'h',
            detail: '尽量把工作日与周末的入睡/起床时间差控制在 ±45 分钟以内，消除「社交时差」。'
          }
        ];

        // 4. Issue-specific actionable plan
        const issuePlans = {
          none: {
            title: '高水平睡眠巩固方案（精益恢复）',
            actions: [
              '保持起床时间固定（±30 分钟内），比单日早睡更能稳定深度慢波睡眠与 REM 快速眼动睡眠。',
              '大肌群训练日（深蹲/硬拉/背部）可主动提前 30-45 分钟上床，利用「深度超量修复」档位最大化肌肥大收益。',
              '每周复盘下方「影响因素」统计，持续避开导致你次日精力下滑的个人触发项。'
            ]
          },
          hard_fall_asleep: {
            title: '入睡困难专项改善方案（CBT-I 循证原则）',
            actions: [
              '【刺激控制法则】如果躺下超过 25 分钟仍完全清醒，不要焦虑看表，起身到暗光处做枯燥阅读或听播客，直到眼皮发沉再回床，重建「床 = 睡眠」的条件反射。',
              '【双吸长呼·生理叹息】上床后连续做 5-8 组：鼻吸气 80% → 再短促补吸一口气至 100% → 用嘴缓慢悠长呼气（呼气时间是吸气的 2 倍），快速拉低心率。',
              '【清空大脑清单】睡前 1 小时拿纸写下明天最重要的 3 件事，把脑中反复盘旋的思绪「外包」到纸上，同时把咖啡因截止提前至睡前 10 小时。'
            ]
          },
          wake_midnight: {
            title: '易醒多梦 / 夜间断眠专项方案',
            actions: [
              '【严控睡前酒精与过量饮水】酒精虽让人困倦，但会在后半夜代谢反弹导致严重片段化睡眠与频繁醒来；睡前 90 分钟改小口抿水，减少起夜。',
              '【稳定夜间血糖】减脂期极端低碳容易引发夜间低血糖、皮质醇飙升而凌晨 3-4 点惊醒；建议将每日 35-40% 碳水安排在晚餐，或睡前吃半根香蕉/一杯热牛奶。',
              '【环境隔离】确保卧室全黑（遮光帘/眼罩）与凉爽（18-20°C），半夜醒来切忌打开手机屏幕看时间，强光会瞬间中断褪黑素分泌。'
            ]
          },
          short_sleep: {
            title: '熬夜加班 / 睡眠不足止损方案',
            actions: [
              '【阶梯前移法】不要试图一夜提前 2 小时早睡（容易失眠反挫），改为每 3 天把熄灯时间提前 15-20 分钟，2 周内平稳把作息拉回目标区间。',
              '【训练减量保护】若连续 2 晚睡眠 < 6.5 小时，当日力量训练请将总组数下调 20% 或把 RPE 控制在 7-7.5，避免中枢神经疲劳引发关节受伤。',
              '【精准补觉】工作日欠下的睡眠债，优先用午间 20 分钟小睡 + 周末早晨最多晚起 60 分钟来偿还，切忌周末睡到中午打乱下周生物钟。'
            ]
          },
          morning_fatigue: {
            title: '睡够仍晨起乏力专项排查方案',
            actions: [
              '【对齐 90 分钟周期】醒在深度睡眠中段会产生长达 1-2 小时的「睡眠惯性（昏沉）」；优先按上方推荐的 5 周期或 6 周期时间设定闹钟，并关闭反复贪睡（Snooze）。',
              '【晨起三件套】闹钟响后立刻拉开窗帘见光 + 喝 350ml 温水补充电解质 + 做 2 分钟轻度拉伸，20 分钟内皮质醇自然唤醒曲线就会拉升。',
              '【排查隐性睡眠质量杀手】若长期睡足 8 小时仍极度嗜睡、晨起口干头痛或伴随响亮打鼾，建议排查睡眠呼吸暂停（打鼾憋气）及铁蛋白/维生素 D 水平。'
            ]
          }
        };

        // 5. Fitness nutrition, supplement & training recovery tips
        const recoveryTips = [];
        if (stats.sleepDebt7 >= 3.5) {
          recoveryTips.push('⚠️ 当前近 7 天累计睡眠债达 ' + stats.sleepDebt7 + ' 小时：今日建议将大重量复合动作（深蹲/硬拉/卧推）的极限组适当降重 5-10% 或减少 1-2 组，优先把今晚睡眠补到 ' + targetHours + 'h 以上。');
        } else if (stats.count > 0 && stats.avg7 >= targetHours - 0.2) {
          recoveryTips.push('✅ 近 7 天平均睡眠 ' + stats.avg7 + 'h 非常理想，你的神经与肌肉恢复状态处于高位，非常适合执行渐进超负荷突破！');
        }
        if (stats.topNegFactors.length > 0) {
          const topF = stats.topNegFactors[0];
          recoveryTips.push('🔎 数据洞察：近 7 天最常拖累你睡眠的因素是「' + topF.label + '」（出现 ' + topF.count + ' 次），本周优先攻克这一项收益最大。');
        }
        if (prefs.chronotype === 'late') {
          recoveryTips.push('🦉 夜猫子节律提示：若工作允许，可把起床目标延后 30-45 分钟并在早晨强化户外光照，强行对抗基因节律会降低深睡效率。');
        }
        recoveryTips.push('🥛 健身助眠饮食与补剂参考：晚餐保留适量复合碳水有助于色氨酸入脑合成血清素；睡前 30-60 分钟可考虑 200-400mg 甘氨酸镁（放松神经与肌肉）或 200ml 温牛奶/缓释酪蛋白（防夜间肌肉分解）；褪黑素仅建议用于倒时差/倒班时小剂量（0.5-1mg）短期使用，不建议长期高剂量依赖。');

        return {
          targetHours: targetHours,
          targetReasons: targetReasons,
          recommendedBedtime: formatMinutesToHHMM(idealBedMin),
          caffeineCutoff: formatMinutesToHHMM(caffeineCutoffMin),
          workoutCutoff: formatMinutesToHHMM(workoutCutoffMin),
          winddownStart: formatMinutesToHHMM(winddownStartMin),
          cycleWindows: cycleWindows,
          timeline: timeline,
          issuePlan: issuePlans[prefs.issue] || issuePlans.none,
          recoveryTips: recoveryTips,
          stats: stats
        };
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
        for (let g = 0; g <= 4; g++) {
          const val = round1((maxVal * g) / 4);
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
            escapeHtml(r.date) + '：' + hrs + 'h（' + (r.bedtime || '--') + '→' + (r.wakeTime || '--') + '，质量 ' + (r.quality || 3) + '/5★）</title></rect>';
          if (recent.length <= 10 || idx % 2 === 0 || idx === recent.length - 1) {
            bars += '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + Math.max(14, y - 5).toFixed(1) + '" text-anchor="middle" fill="var(--foreground)" font-size="12" font-weight="600">' + hrs + '</text>';
          }
          if (recent.length <= 8 || idx % 2 === 0 || idx === recent.length - 1) {
            bars += '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + r.date.slice(5) + '</text>';
          }
        });

        return '<svg class="svg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="近14天睡眠时长趋势图">' +
          grid + bars + targetLine +
          '</svg>';
      }

      // =========================================================
      // Posture Assessment & Correction Engine (GitHub posture-assessment + NASM-CES)
      // =========================================================
      function calcJointAngleDeg(a, b, c) {
        const ax = a.x - b.x, ay = a.y - b.y;
        const cx = c.x - b.x, cy = c.y - b.y;
        const mag = Math.sqrt(ax * ax + ay * ay) * Math.sqrt(cx * cx + cy * cy);
        if (!mag) return 180;
        const cos = clamp((ax * cx + ay * cy) / mag, -1, 1);
        return Math.acos(cos) * 180 / Math.PI;
      }

      function computePostureMetricsFromLandmarks(sidePts, frontPts) {
        const s = sidePts || uiState.posture.sidePoints;
        const f = frontPts || uiState.posture.frontPoints;

        const headDx = Math.abs(s.ear.x - s.shoulder.x);
        const headDy = Math.max(0.02, s.shoulder.y - s.ear.y);
        const headForwardDeg = round1(Math.atan2(headDx, headDy) * 180 / Math.PI);

        const shDx = Math.abs(s.shoulder.x - s.hip.x);
        const shDy = Math.max(0.05, s.hip.y - s.shoulder.y);
        const roundedShoulderDeg = round1(Math.atan2(shDx, shDy) * 180 / Math.PI);

        const bodyH = Math.max(0.25, s.ankle.y - s.ear.y);
        const pelvicForwardPct = round1((Math.abs(s.hip.x - s.ankle.x) / bodyH) * 100);

        // Knee hyperextension: check if knee sits behind the hip->ankle line (facing direction inferred from ear vs shoulder)
        const facingRight = s.ear.x >= s.shoulder.x;
        const kneeAngle = calcJointAngleDeg(s.hip, s.knee, s.ankle);
        const tKnee = (s.knee.y - s.hip.y) / Math.max(0.05, s.ankle.y - s.hip.y);
        const lineXAtKnee = s.hip.x + (s.ankle.x - s.hip.x) * tKnee;
        const kneeBehind = facingRight ? (s.knee.x < lineXAtKnee) : (s.knee.x > lineXAtKnee);
        const kneeHyperExtDeg = round1(kneeBehind ? -(180 - kneeAngle) : (180 - kneeAngle));

        const shoulderSpan = Math.max(0.06, Math.abs(f.rShoulder.x - f.lShoulder.x));
        const shoulderTiltDeg = round1(Math.abs(Math.atan2(f.rShoulder.y - f.lShoulder.y, shoulderSpan) * 180 / Math.PI));

        const hipSpan = Math.max(0.05, Math.abs(f.rHip.x - f.lHip.x));
        const pelvicTiltDeg = round1(Math.abs(Math.atan2(f.rHip.y - f.lHip.y, hipSpan) * 180 / Math.PI));

        const shMidX = (f.lShoulder.x + f.rShoulder.x) / 2;
        const hipMidX = (f.lHip.x + f.rHip.x) / 2;
        const spineDeviationPct = round1((Math.abs(shMidX - hipMidX) / shoulderSpan) * 100);

        return {
          headForwardDeg: headForwardDeg,
          roundedShoulderDeg: roundedShoulderDeg,
          pelvicForwardPct: pelvicForwardPct,
          kneeHyperExtDeg: kneeHyperExtDeg,
          shoulderTiltDeg: shoulderTiltDeg,
          pelvicTiltDeg: pelvicTiltDeg,
          spineDeviationPct: spineDeviationPct
        };
      }

      function mapMetricsToSelfChecks(m) {
        const sc = Object.assign({}, uiState.posture.selfChecks || DEFAULT_POSTURE_SELF_CHECKS);
        sc.head_forward = m.headForwardDeg >= 24 ? 2 : (m.headForwardDeg >= 15 ? 1 : 0);
        sc.rounded_shoulders = m.roundedShoulderDeg >= 20 ? 2 : (m.roundedShoulderDeg >= 13 ? 1 : 0);
        sc.pelvic_anterior = m.pelvicForwardPct >= 8.5 ? 2 : (m.pelvicForwardPct >= 5.5 ? 1 : 0);
        sc.knee_hyperextension = m.kneeHyperExtDeg <= -10 ? 2 : (m.kneeHyperExtDeg <= -5 ? 1 : 0);
        const maxTilt = Math.max(m.shoulderTiltDeg || 0, m.pelvicTiltDeg || 0);
        sc.shoulder_imbalance = maxTilt >= 4.5 ? 2 : (maxTilt >= 2.2 ? 1 : 0);
        sc.possible_scoliosis = m.spineDeviationPct >= 10 ? 2 : (m.spineDeviationPct >= 5.5 ? 1 : 0);
        return sc;
      }

      function evaluatePostureDiagnosis(selfChecks, metrics) {
        const sc = Object.assign({}, DEFAULT_POSTURE_SELF_CHECKS, selfChecks || {});
        const m = metrics || computePostureMetricsFromLandmarks();
        const detected = [];
        let penalty = 0;

        Object.keys(POSTURE_PROBLEMS).forEach(function (key) {
          const level = clamp(Number(sc[key]) || 0, 0, 2);
          if (level > 0) {
            const prob = POSTURE_PROBLEMS[key];
            const weight = key === 'possible_scoliosis' ? 14 : 11;
            penalty += level === 2 ? weight : Math.round(weight * 0.55);
            detected.push({
              id: key,
              level: level,
              severityLabel: level === 2 ? '中重度（优先矫正）' : '轻度倾向',
              problem: prob
            });
          }
        });

        detected.sort(function (a, b) {
          if (a.id === 'possible_scoliosis') return -1;
          if (b.id === 'possible_scoliosis') return 1;
          return b.level - a.level;
        });

        const overallScore = clamp(Math.round(100 - penalty), 35, 100);
        const grade = overallScore >= 90 ? '优秀体态' : (overallScore >= 78 ? '轻度失衡（易矫正）' : (overallScore >= 62 ? '中度代偿（建议每日矫正）' : '显著体态失衡（系统干预）'));

        const tightSet = new Set();
        const weakSet = new Set();
        const stretchPlan = [];
        const strengthPlan = [];
        const seenSt = new Set();
        const seenStr = new Set();

        detected.forEach(function (item) {
          (item.problem.tightMuscles || []).forEach(function (mu) { tightSet.add(mu); });
          (item.problem.weakMuscles || []).forEach(function (mu) { weakSet.add(mu); });
          (item.problem.stretches || []).forEach(function (s) {
            if (!seenSt.has(s.name)) {
              seenSt.add(s.name);
              stretchPlan.push(Object.assign({ forIssue: item.problem.name }, s));
            }
          });
          (item.problem.strengths || []).forEach(function (s) {
            if (!seenStr.has(s.name)) {
              seenStr.add(s.name);
              strengthPlan.push(Object.assign({ forIssue: item.problem.name }, s));
            }
          });
        });

        return {
          overallScore: overallScore,
          grade: grade,
          metrics: m,
          selfChecks: sc,
          detected: detected,
          tightMuscles: Array.from(tightSet),
          weakMuscles: Array.from(weakSet),
          stretchPlan: stretchPlan,
          strengthPlan: strengthPlan,
          hasScoliosisAlert: (Number(sc.possible_scoliosis) || 0) >= 1
        };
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

      const PostureCanvas = (function () {
        let cachedImg = null;
        let cachedUrl = '';
        let draggingKey = null;
        let globalEndBound = false;

        const SIDE_LABELS = { ear: '耳屏', shoulder: '肩峰', hip: '大转子', knee: '膝外侧', ankle: '外踝' };
        const FRONT_LABELS = { lShoulder: '左肩峰', rShoulder: '右肩峰', lHip: '左髋', rHip: '右髋', lAnkle: '左踝', rAnkle: '右踝' };

        function drawDemoSilhouette(ctx, w, h, view) {
          ctx.save();
          ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
          ctx.lineWidth = 2;
          if (view === 'side') {
            // Simple clean anatomical side silhouette facing right
            ctx.beginPath();
            ctx.arc(w * 0.54, h * 0.13, w * 0.075, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(w * 0.50, h * 0.21);
            ctx.quadraticCurveTo(w * 0.58, h * 0.25, w * 0.57, h * 0.42);
            ctx.quadraticCurveTo(w * 0.58, h * 0.52, w * 0.55, h * 0.58);
            ctx.lineTo(w * 0.53, h * 0.74);
            ctx.lineTo(w * 0.53, h * 0.92);
            ctx.lineTo(w * 0.59, h * 0.94);
            ctx.lineTo(w * 0.47, h * 0.94);
            ctx.lineTo(w * 0.46, h * 0.74);
            ctx.quadraticCurveTo(w * 0.43, h * 0.55, w * 0.45, h * 0.48);
            ctx.quadraticCurveTo(w * 0.43, h * 0.32, w * 0.46, h * 0.22);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            // Front silhouette
            ctx.beginPath();
            ctx.arc(w * 0.50, h * 0.13, w * 0.068, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(w * 0.35, h * 0.24);
            ctx.lineTo(w * 0.65, h * 0.24);
            ctx.lineTo(w * 0.62, h * 0.53);
            ctx.lineTo(w * 0.58, h * 0.92);
            ctx.lineTo(w * 0.52, h * 0.92);
            ctx.lineTo(w * 0.50, h * 0.60);
            ctx.lineTo(w * 0.48, h * 0.92);
            ctx.lineTo(w * 0.42, h * 0.92);
            ctx.lineTo(w * 0.38, h * 0.53);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }

        function draw() {
          const canvas = document.getElementById('posture-canvas');
          if (!canvas || !canvas.getContext) return;
          const ctx = canvas.getContext('2d');
          const W = canvas.width, H = canvas.height;
          ctx.clearRect(0, 0, W, H);

          // Background grid
          ctx.fillStyle = appState.theme === 'dark' ? '#0f172a' : '#f8fafc';
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = appState.theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(100,116,139,0.14)';
          ctx.lineWidth = 1;
          for (let gx = 0; gx <= W; gx += 40) {
            ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
          }
          for (let gy = 0; gy <= H; gy += 40) {
            ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
          }

          const pst = uiState.posture;
          if (pst.photoDataUrl && !pst.useDemoSilhouette) {
            if (cachedUrl !== pst.photoDataUrl) {
              cachedUrl = pst.photoDataUrl;
              cachedImg = new Image();
              cachedImg.onload = function () { draw(); };
              cachedImg.src = pst.photoDataUrl;
            }
            if (cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0) {
              const scale = Math.min(W / cachedImg.naturalWidth, H / cachedImg.naturalHeight);
              const dw = cachedImg.naturalWidth * scale;
              const dh = cachedImg.naturalHeight * scale;
              ctx.drawImage(cachedImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
            }
          } else {
            drawDemoSilhouette(ctx, W, H, pst.view);
          }

          const pts = pst.view === 'side' ? pst.sidePoints : pst.frontPoints;
          const labels = pst.view === 'side' ? SIDE_LABELS : FRONT_LABELS;

          // Draw vertical plumb reference line
          ctx.save();
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 4]);
          const plumbX = pst.view === 'side'
            ? pts.ankle.x * W
            : ((pts.lAnkle.x + pts.rAnkle.x) / 2) * W;
          ctx.beginPath();
          ctx.moveTo(plumbX, 14);
          ctx.lineTo(plumbX, H - 14);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#06b6d4';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText('理想铅垂线', Math.min(W - 72, plumbX + 6), 24);
          ctx.restore();

          // Draw skeleton lines
          ctx.save();
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 2.6;
          if (pst.view === 'side') {
            const chain = ['ear', 'shoulder', 'hip', 'knee', 'ankle'];
            ctx.beginPath();
            chain.forEach(function (k, idx) {
              const px = pts[k].x * W, py = pts[k].y * H;
              if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            });
            ctx.stroke();
          } else {
            const segs = [['lShoulder', 'rShoulder'], ['lHip', 'rHip'], ['lShoulder', 'lHip'], ['rShoulder', 'rHip'], ['lHip', 'lAnkle'], ['rHip', 'rAnkle']];
            segs.forEach(function (pair) {
              ctx.beginPath();
              ctx.moveTo(pts[pair[0]].x * W, pts[pair[0]].y * H);
              ctx.lineTo(pts[pair[1]].x * W, pts[pair[1]].y * H);
              ctx.stroke();
            });
          }
          ctx.restore();

          // Draw landmark nodes
          Object.keys(pts).forEach(function (k) {
            const p = pts[k];
            const px = p.x * W, py = p.y * H;
            const isActive = pst.activePointKey === k;
            ctx.beginPath();
            ctx.arc(px, py, isActive ? 9 : 7, 0, Math.PI * 2);
            ctx.fillStyle = isActive ? '#ef4444' : '#10b981';
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();

            ctx.font = 'bold 12px sans-serif';
            const lbl = labels[k] || k;
            const tw = ctx.measureText(lbl).width;
            const lx = px + 11 + tw > W - 6 ? px - tw - 15 : px + 11;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
            ctx.fillRect(lx - 3, py - 10, tw + 6, 18);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(lbl, lx, py + 3);
          });
        }

        function getNormPos(canvas, ev) {
          const rect = canvas.getBoundingClientRect();
          const clientX = ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX;
          const clientY = ev.touches && ev.touches[0] ? ev.touches[0].clientY : ev.clientY;
          return {
            x: clamp((clientX - rect.left) / Math.max(1, rect.width), 0.04, 0.96),
            y: clamp((clientY - rect.top) / Math.max(1, rect.height), 0.04, 0.96)
          };
        }

        function updateLiveMetricsDOM() {
          const m = computePostureMetricsFromLandmarks();
          const el = document.getElementById('posture-live-metrics');
          if (!el) return;
          if (uiState.posture.view === 'side') {
            el.innerHTML =
              '<span class="badge ' + (m.headForwardDeg >= 15 ? 'badge-warning' : 'badge-success') + ' tabular">头前倾角 ' + m.headForwardDeg + '°</span> ' +
              '<span class="badge ' + (m.roundedShoulderDeg >= 13 ? 'badge-warning' : 'badge-success') + ' tabular">圆肩偏移 ' + m.roundedShoulderDeg + '°</span> ' +
              '<span class="badge ' + (m.pelvicForwardPct >= 5.5 ? 'badge-warning' : 'badge-success') + ' tabular">骨盆前移 ' + m.pelvicForwardPct + '%</span> ' +
              '<span class="badge ' + (m.kneeHyperExtDeg <= -5 ? 'badge-warning' : 'badge-success') + ' tabular">膝超伸 ' + m.kneeHyperExtDeg + '°</span>';
          } else {
            el.innerHTML =
              '<span class="badge ' + (m.shoulderTiltDeg >= 2.2 ? 'badge-warning' : 'badge-success') + ' tabular">高低肩倾角 ' + m.shoulderTiltDeg + '°</span> ' +
              '<span class="badge ' + (m.pelvicTiltDeg >= 2.2 ? 'badge-warning' : 'badge-success') + ' tabular">骨盆侧倾 ' + m.pelvicTiltDeg + '°</span> ' +
              '<span class="badge ' + (m.spineDeviationPct >= 5.5 ? 'badge-warning' : 'badge-success') + ' tabular">脊柱侧偏 ' + m.spineDeviationPct + '%</span>';
          }
        }

        function bind() {
          const canvas = document.getElementById('posture-canvas');
          if (!canvas || canvas._postureBound) {
            draw();
            updateLiveMetricsDOM();
            return;
          }
          canvas._postureBound = true;

          const startDrag = function (ev) {
            const pos = getNormPos(canvas, ev);
            const pts = uiState.posture.view === 'side' ? uiState.posture.sidePoints : uiState.posture.frontPoints;
            let nearest = null, minDist = 0.09;
            Object.keys(pts).forEach(function (k) {
              const d = Math.hypot(pts[k].x - pos.x, pts[k].y - pos.y);
              if (d < minDist) { minDist = d; nearest = k; }
            });
            if (nearest) {
              draggingKey = nearest;
              uiState.posture.activePointKey = nearest;
            } else if (uiState.posture.activePointKey && pts[uiState.posture.activePointKey]) {
              draggingKey = uiState.posture.activePointKey;
              pts[draggingKey] = pos;
            }
            draw();
            updateLiveMetricsDOM();
          };

          const moveDrag = function (ev) {
            if (!draggingKey) return;
            if (ev.cancelable) ev.preventDefault();
            const pos = getNormPos(canvas, ev);
            const pts = uiState.posture.view === 'side' ? uiState.posture.sidePoints : uiState.posture.frontPoints;
            if (pts[draggingKey]) {
              pts[draggingKey] = pos;
              draw();
              updateLiveMetricsDOM();
            }
          };

          const endDrag = function () { draggingKey = null; };

          canvas.addEventListener('mousedown', startDrag);
          canvas.addEventListener('mousemove', moveDrag);
          canvas.addEventListener('touchstart', startDrag, { passive: true });
          canvas.addEventListener('touchmove', moveDrag, { passive: false });
          if (!globalEndBound) {
            globalEndBound = true;
            window.addEventListener('mouseup', endDrag);
            window.addEventListener('touchend', endDrag);
          }

          draw();
          updateLiveMetricsDOM();
        }

        return { draw: draw, bind: bind, updateLiveMetricsDOM: updateLiveMetricsDOM };
      })();

      async function runAIPosturePhotoAnalysis() {
        const pst = uiState.posture;
        if (!pst.photoBase64) {
          showToast('请先上传一张站立全身侧面或正面照片');
          return;
        }
        const vCfg = FoodPhotoAI.getConfig();
        if (!vCfg.hasApiKey) {
          showToast('请先在「饮食账本 → 拍照识图 → AI 识图引擎设置」中配置通义千问/硅基流动/Gemini Key（无 Key 也可直接免费使用标点测角与自测）');
          return;
        }
        pst.aiLoading = true;
        pst.aiError = '';
        pst.aiReport = '';
        renderApp();

        const sysPrompt = '你是一位经验丰富的运动康复物理治疗师（NASM-CES）。请根据用户上传的站立全身照（' + (pst.view === 'side' ? '侧面观' : '正面观') + '），客观评估其可能存在的体态倾向：1.头前引/乌龟颈 2.圆肩含胸 3.骨盆前倾/后倾 4.高低肩/骨盆侧倾 5.膝超伸/X-O型腿。请用简洁中文分条输出：【观察结论】、【最需松解的紧张肌群】、【最需强化的薄弱肌群】、【健身训练避坑提醒】（不超过350字，最后加一句医学免责声明）。';
        try {
          const prov = VISION_PROVIDERS[vCfg.provider] || VISION_PROVIDERS.qwen;
          let textOut = '';
          if (vCfg.provider === 'gemini') {
            const url = (vCfg.url || prov.url) + '/' + encodeURIComponent(vCfg.model || prov.model) + ':generateContent?key=' + encodeURIComponent(vCfg.apiKey);
            const resp = await fetch(url, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{
                  parts: [
                    { text: sysPrompt },
                    { inline_data: { mime_type: pst.photoMimeType || 'image/jpeg', data: pst.photoBase64 } }
                  ]
                }]
              })
            });
            const data = await resp.json();
            if (!resp.ok) throw new Error((data.error && data.error.message) || ('HTTP ' + resp.status));
            textOut = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text) || '';
          } else {
            const resp = await fetch(vCfg.url || prov.url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + vCfg.apiKey
              },
              body: JSON.stringify({
                model: vCfg.model || prov.model,
                temperature: 0.2,
                messages: [{
                  role: 'user',
                  content: [
                    { type: 'text', text: sysPrompt },
                    { type: 'image_url', image_url: { url: 'data:' + (pst.photoMimeType || 'image/jpeg') + ';base64,' + pst.photoBase64 } }
                  ]
                }]
              })
            });
            const data = await resp.json();
            if (!resp.ok) throw new Error((data.error && data.error.message) || data.message || ('HTTP ' + resp.status));
            textOut = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
          }
          pst.aiReport = textOut.trim() || 'AI 未返回文字内容，请重试。';
        } catch (err) {
          pst.aiError = 'AI 视觉分析失败：' + (err && err.message ? err.message : String(err));
        } finally {
          pst.aiLoading = false;
          renderApp();
        }
      }

      function renderWeightChartSvg(bodyLogs, targetWeight) {
        const sorted = (bodyLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
        if (sorted.length === 0) {
          return '<div class="text-muted fs-13" style="padding:36px 0;text-align:center;">暂无体重记录，请前往「维度与备份」或右侧快捷记录今日体重。</div>';
        }
        const recent = sorted.slice(-21);
        const maAll = CalcEngine.movingAverage(sorted, 7).slice(-recent.length);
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
        for (let g = 0; g <= 4; g++) {
          const val = round1(minV + (span * g) / 4);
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

        let maPath = '';
        maAll.forEach(function (pt, idx) {
          const x = xFor(idx).toFixed(1);
          const y = yFor(pt.avg).toFixed(1);
          maPath += (idx === 0 ? 'M' : 'L') + x + ' ' + y + ' ';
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
          dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.5" fill="var(--chart-2)" stroke="var(--card)" stroke-width="1.5" class="weight-pt" data-date="' + escapeHtml(pt.date) + '" data-weight="' + pt.weight + '" data-ma="' + maAll[idx].avg + '"><title>' + pt.date + '：' + pt.weight + 'kg（7日均线 ' + maAll[idx].avg + 'kg）</title></circle>';
          if (idx % step === 0 || idx === recent.length - 1) {
            xLabels += '<text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + pt.date.slice(5) + '</text>';
          }
        });

        return '<svg class="svg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="体重与7日均线趋势图">' +
          grid + targetLine +
          '<path d="' + rawLine + '" fill="none" stroke="var(--chart-2)" stroke-width="1.5" stroke-opacity="0.45"/>' +
          '<path d="' + maPath + '" fill="none" stroke="var(--primary)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' +
          dots + xLabels +
          '</svg>';
      }

      function renderCalorieBarChartSvg(daysData, targetCalories) {
        const W = 640, H = 220, padL = 48, padR = 18, padT = 20, padB = 34;
        const innerW = W - padL - padR;
        const innerH = H - padT - padB;
        const maxVal = Math.max(targetCalories * 1.2, Math.max.apply(null, daysData.map(function (d) { return d.kcal; })) * 1.15, 2200);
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
        daysData.forEach(function (d, idx) {
          const cx = padL + idx * slotW + slotW / 2;
          const x = cx - barW / 2;
          const h = Math.max(2, (d.kcal / maxVal) * innerH);
          const y = padT + innerH - h;
          let color = 'var(--secondary)';
          if (d.kcal > 0) {
            const diff = d.kcal - targetCalories;
            if (Math.abs(diff) <= 180) color = 'var(--success)';
            else if (diff > 180) color = 'var(--error)';
            else color = 'var(--warning)';
          }
          bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="5" fill="' + color + '"><title>' + d.date + '：' + d.kcal + ' kcal</title></rect>';
          if (d.kcal > 0) {
            bars += '<text x="' + cx.toFixed(1) + '" y="' + Math.max(padT + 10, y - 5).toFixed(1) + '" text-anchor="middle" fill="var(--foreground)" font-size="12">' + d.kcal + '</text>';
          }
          bars += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + d.date.slice(5) + '</text>';
        });

        return '<svg class="svg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="近7天热量摄入柱状图">' +
          grid + bars + targetLine + '</svg>';
      }

      function renderWorkoutHeatmapSvg(workouts) {
        const dayAgg = Object.create(null);
        (workouts || []).forEach(function (w) {
          if (!dayAgg[w.date]) dayAgg[w.date] = { sets: 0, cardioMin: 0, cardioKcal: 0 };
          const d = dayAgg[w.date];
          const totalSets = (w.exercises || []).reduce(function (s, ex) {
            return s + (ex.sets || []).filter(function (x) { return x.done; }).length;
          }, 0);
          d.sets += totalSets;
          (w.cardio || []).forEach(function (c) {
            d.cardioMin += Number(c.minutes) || 0;
            d.cardioKcal += Number(c.kcal) || 0;
          });
          if (w.type === 'cardio' && (w.cardio || []).length === 0) {
            d.cardioMin += Number(w.durationMin) || 0;
            d.cardioKcal += Number(w.caloriesBurned) || 0;
          }
        });

        const map = Object.create(null);
        Object.keys(dayAgg).forEach(function (dateStr) {
          const d = dayAgg[dateStr];
          const strengthLvl = d.sets >= 14 ? 3 : (d.sets >= 6 ? 2 : (d.sets > 0 ? 1 : 0));
          const cardioLvl = (d.cardioMin >= 60 || d.cardioKcal >= 400) ? 3 : ((d.cardioMin >= 30 || d.cardioKcal >= 200) ? 2 : ((d.cardioMin > 0 || d.cardioKcal > 0) ? 1 : 0));
          map[dateStr] = Math.max(strengthLvl, cardioLvl);
        });

        const today = getLocalDateStr();
        const todayIdx = getWeekdayIndex(today);
        const startOffset = -(7 * 7 + todayIdx); // 8 weeks aligned to Monday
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
          // Labels
          '<text x="95" y="18" text-anchor="middle" fill="var(--muted-foreground)" font-size="12" font-weight="600">正面肌群</text>' +
          '<text x="285" y="18" text-anchor="middle" fill="var(--muted-foreground)" font-size="12" font-weight="600">背面肌群</text>' +
          // FRONT HEAD & SILHOUETTE
          '<circle cx="95" cy="40" r="14" fill="var(--secondary)" stroke="var(--border)"/>' +
          // Shoulders Front
          '<ellipse cx="62" cy="68" rx="12" ry="11" class="muscle-zone" data-muscle-pick="shoulders" fill="' + colorFor('shoulders') + '" ' + strokeFor('shoulders') + '><title>肩部：本周 ' + weeklyVol.shoulders + ' 组（点击筛选）</title></ellipse>' +
          '<ellipse cx="128" cy="68" rx="12" ry="11" class="muscle-zone" data-muscle-pick="shoulders" fill="' + colorFor('shoulders') + '" ' + strokeFor('shoulders') + '><title>肩部：本周 ' + weeklyVol.shoulders + ' 组（点击筛选）</title></ellipse>' +
          // Chest
          '<path d="M72 62 Q95 56 118 62 L116 92 Q95 96 74 92 Z" class="muscle-zone" data-muscle-pick="chest" fill="' + colorFor('chest') + '" ' + strokeFor('chest') + '><title>胸部：本周 ' + weeklyVol.chest + ' 组（点击筛选）</title></path>' +
          // Arms Front
          '<rect x="46" y="79" width="14" height="44" rx="6" class="muscle-zone" data-muscle-pick="arms" fill="' + colorFor('arms') + '" ' + strokeFor('arms') + '><title>手臂：本周 ' + weeklyVol.arms + ' 组（点击筛选）</title></rect>' +
          '<rect x="130" y="79" width="14" height="44" rx="6" class="muscle-zone" data-muscle-pick="arms" fill="' + colorFor('arms') + '" ' + strokeFor('arms') + '><title>手臂：本周 ' + weeklyVol.arms + ' 组（点击筛选）</title></rect>' +
          // Core
          '<rect x="77" y="95" width="36" height="44" rx="6" class="muscle-zone" data-muscle-pick="core" fill="' + colorFor('core') + '" ' + strokeFor('core') + '><title>核心腹肌：本周 ' + weeklyVol.core + ' 组（点击筛选）</title></rect>' +
          // Legs Front (Quads)
          '<rect x="70" y="144" width="21" height="76" rx="8" class="muscle-zone" data-muscle-pick="legs" fill="' + colorFor('legs') + '" ' + strokeFor('legs') + '><title>臀腿：本周 ' + weeklyVol.legs + ' 组（点击筛选）</title></rect>' +
          '<rect x="99" y="144" width="21" height="76" rx="8" class="muscle-zone" data-muscle-pick="legs" fill="' + colorFor('legs') + '" ' + strokeFor('legs') + '><title>臀腿：本周 ' + weeklyVol.legs + ' 组（点击筛选）</title></rect>' +

          // BACK HEAD & SILHOUETTE
          '<circle cx="285" cy="40" r="14" fill="var(--secondary)" stroke="var(--border)"/>' +
          // Shoulders Rear
          '<ellipse cx="252" cy="68" rx="12" ry="11" class="muscle-zone" data-muscle-pick="shoulders" fill="' + colorFor('shoulders') + '" ' + strokeFor('shoulders') + '><title>肩部：本周 ' + weeklyVol.shoulders + ' 组</title></ellipse>' +
          '<ellipse cx="318" cy="68" rx="12" ry="11" class="muscle-zone" data-muscle-pick="shoulders" fill="' + colorFor('shoulders') + '" ' + strokeFor('shoulders') + '><title>肩部：本周 ' + weeklyVol.shoulders + ' 组</title></ellipse>' +
          // Back (Lats & Traps)
          '<path d="M262 60 L308 60 L303 118 L285 128 L267 118 Z" class="muscle-zone" data-muscle-pick="back" fill="' + colorFor('back') + '" ' + strokeFor('back') + '><title>背部：本周 ' + weeklyVol.back + ' 组（点击筛选）</title></path>' +
          // Arms Rear (Triceps)
          '<rect x="236" y="79" width="14" height="44" rx="6" class="muscle-zone" data-muscle-pick="arms" fill="' + colorFor('arms') + '" ' + strokeFor('arms') + '><title>手臂：本周 ' + weeklyVol.arms + ' 组</title></rect>' +
          '<rect x="320" y="79" width="14" height="44" rx="6" class="muscle-zone" data-muscle-pick="arms" fill="' + colorFor('arms') + '" ' + strokeFor('arms') + '><title>手臂：本周 ' + weeklyVol.arms + ' 组</title></rect>' +
          // Glutes & Hamstrings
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
          // cardio
          body = '<path d="M45,98 Q85,48 125,92 T205,82 T275,58" fill="none" stroke="var(--primary)" stroke-width="3.5" stroke-linecap="round"/>' +
            '<circle cx="125" cy="92" r="5" fill="var(--chart-2)"/>' +
            '<circle cx="205" cy="82" r="5" fill="var(--chart-2)"/>' +
            '<circle cx="275" cy="58" r="6" fill="var(--success)"/>' +
            '<circle cx="45" cy="98" r="7" fill="var(--primary)" class="anim-el anim-cardio"/>' +
            '<text x="160" y="144" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">稳定节奏呼吸 · 维持目标心率区间输出</text>';
        }
        return '<svg class="svg-chart" viewBox="0 0 320 160" role="img" aria-label="动作发力动态演示图">' + defs + bg + body + '</svg>';
      }

      function renderExerciseMotionPlayer(ex) {
        const phases = ex.pattern === 'warmup'
          ? ['① 起始升温', '② 关节展开', '③ 动态激活', '④ 衔接过渡']
          : (ex.pattern === 'stretch'
            ? ['① 进入体式', '② 缓慢延展', '③ 深呼吸保持', '④ 轻柔还原']
            : ['① 准备姿态', '② 离心控制', '③ 顶峰停顿', '④ 向心发力']);
        return '<div class="motion-player">' +
          '<div class="motion-stage" id="motion-demo-stage">' +
            renderExerciseDiagramSvg(ex.pattern) +
          '</div>' +
          '<div class="motion-toolbar">' +
            '<div class="flex items-center gap-2">' +
              '<span class="badge badge-primary">离线动态轨迹演示</span>' +
              '<span class="fs-12 text-muted">' + (ex.pattern === 'stretch' ? '配合深呼吸静态保持30秒' : '点击慢放仔细观察动作节奏') + '</span>' +
            '</div>' +
            '<div class="flex flex-wrap gap-1">' +
              '<button type="button" class="btn btn-xs btn-secondary" id="btn-motion-toggle">暂停</button>' +
              '<button type="button" class="btn btn-xs btn-primary" data-motion-speed="1">1.0x 常速</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-motion-speed="0.5">0.5x 慢放</button>' +
            '</div>' +
          '</div>' +
          '<div class="motion-phase-row">' +
            '<span class="fs-12 text-muted" style="align-self:center;margin-right:4px;">重点阶段：</span>' +
            phases.map(function (label, idx) {
              return '<button type="button" class="motion-phase-btn' + (idx === 0 ? ' active' : '') + '" data-focus-step="' + idx + '">' + label + '</button>';
            }).join('') +
          '</div>' +
        '</div>';
      }

      function renderStrengthProgressSvg(workouts, exerciseId) {
        const points = [];
        (workouts || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).forEach(function (w) {
          let maxWt = 0, max1RM = 0;
          (w.exercises || []).forEach(function (item) {
            if (item.exerciseId !== exerciseId) return;
            (item.sets || []).forEach(function (s) {
              if (!s.done) return;
              const wt = Number(s.weight) || 0;
              const rp = Number(s.reps) || 0;
              const est = CalcEngine.estimate1RM(wt, rp).avg;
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
        for (let g = 0; g <= 3; g++) {
          const val = Math.round(minV + (span * g) / 3);
          const y = yFor(val);
          grid += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--card-border)" stroke-dasharray="3 3"/>';
          grid += '<text x="' + (padL - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" fill="var(--muted-foreground)" font-size="12">' + val + '</text>';
        }
        let p1 = '', p2 = '', dots = '', xlabs = '';
        points.forEach(function (pt, idx) {
          const x = xFor(idx);
          const y1 = yFor(pt.e1rm);
          const y2 = yFor(pt.weight);
          p1 += (idx === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y1.toFixed(1) + ' ';
          p2 += (idx === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y2.toFixed(1) + ' ';
          dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y1.toFixed(1) + '" r="4.5" fill="var(--primary)"><title>' + pt.date + ' 预估1RM: ' + pt.e1rm + 'kg</title></circle>';
          dots += '<circle cx="' + x.toFixed(1) + '" cy="' + y2.toFixed(1) + '" r="4" fill="var(--chart-2)"><title>' + pt.date + ' 最大重量: ' + pt.weight + 'kg</title></circle>';
          xlabs += '<text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--muted-foreground)" font-size="12">' + pt.date.slice(5) + '</text>';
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

      // =========================================================
      // 9. Rest Timer, Web Audio Beep & Vibration Alert
      // =========================================================
      let sharedTimerAudioCtx = null;

      function unlockTimerAudio() {
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return null;
          if (!sharedTimerAudioCtx || sharedTimerAudioCtx.state === 'closed') {
            sharedTimerAudioCtx = new AudioCtx();
          }
          if (sharedTimerAudioCtx.state === 'suspended') {
            sharedTimerAudioCtx.resume().catch(function () {});
          }
          return sharedTimerAudioCtx;
        } catch (e) {
          return null;
        }
      }

      function playTimerChime() {
        try {
          const ctx = unlockTimerAudio();
          if (!ctx) return;
          const now = ctx.currentTime;
          const playTone = function (freq, startOffset, dur) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + startOffset);
            gain.gain.setValueAtTime(0.18, now + startOffset);
            gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + startOffset);
            osc.stop(now + startOffset + dur);
          };
          playTone(880, 0, 0.16);
          playTone(1174.66, 0.18, 0.18);
          playTone(1318.51, 0.38, 0.28);
        } catch (e) { /* Ignore audio errors if blocked */ }
      }

      function triggerTimerVibration(pattern) {
        try {
          if (!uiState.timer.vibrateEnabled) return false;
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            return navigator.vibrate(pattern || [240, 120, 240, 120, 360]);
          }
        } catch (e) { /* Ignore vibration errors if unsupported */ }
        return false;
      }

      function stopTimerVibration() {
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(0);
          }
        } catch (e) { /* Ignore */ }
      }

      function formatMMSS(sec) {
        const s = Math.max(0, Math.round(sec));
        const mm = String(Math.floor(s / 60)).padStart(2, '0');
        const ss = String(s % 60).padStart(2, '0');
        return mm + ':' + ss;
      }

      const RestTimer = {
        syncDOM() {
          const bar = document.getElementById('rest-timer-bar');
          const disp = document.getElementById('timer-display');
          const modeLabel = document.getElementById('timer-mode-label');
          const headerTxt = document.getElementById('header-timer-text');
          const startBtn = document.getElementById('btn-timer-start-pause');
          const vibBtn = document.getElementById('btn-timer-vibrate');
          const progFill = document.getElementById('timer-progress-fill');
          if (bar) {
            if (uiState.timer.visible) bar.classList.remove('hidden');
            else bar.classList.add('hidden');
            if (uiState.timer.finished) bar.classList.add('finished');
            else bar.classList.remove('finished');
          }
          const formatted = formatMMSS(uiState.timer.remainSec);
          if (disp) disp.textContent = formatted;
          if (modeLabel) modeLabel.textContent = uiState.timer.modeLabel || '组间休息倒计时';
          if (headerTxt) headerTxt.textContent = uiState.timer.running ? formatted : '计时器';
          if (startBtn) startBtn.textContent = uiState.timer.running ? '暂停' : (uiState.timer.remainSec === 0 ? '重来' : '开始');
          if (progFill) {
            const pct = clamp(Math.round((Math.max(0, uiState.timer.remainSec) / Math.max(1, Number(uiState.timer.totalSec) || 90)) * 100), 0, 100);
            progFill.style.width = pct + '%';
          }
          if (vibBtn) {
            vibBtn.textContent = uiState.timer.vibrateEnabled ? '震动:开' : '震动:关';
            vibBtn.classList.toggle('btn-primary', !!uiState.timer.vibrateEnabled);
            vibBtn.classList.toggle('btn-secondary', !uiState.timer.vibrateEnabled);
          }
        },
        tick() {
          if (!uiState.timer.running) return;
          const nextRemain = Math.max(0, Math.ceil(((uiState.timer.endAt || Date.now()) - Date.now()) / 1000));
          uiState.timer.remainSec = nextRemain;
          if (nextRemain <= 0) {
            uiState.timer.remainSec = 0;
            uiState.timer.running = false;
            uiState.timer.finished = true;
            uiState.timer.endAt = 0;
            if (uiState.timer.intervalId) {
              clearInterval(uiState.timer.intervalId);
              uiState.timer.intervalId = null;
            }
            playTimerChime();
            triggerTimerVibration([240, 120, 240, 120, 360]);
            const doneMsg = (uiState.timer.modeLabel && uiState.timer.modeLabel.indexOf('拉伸') !== -1)
              ? '拉伸/热身计时结束！可换边或进入下一动作'
              : '休息结束！准备下一组动作';
            showToast(doneMsg);
          }
          this.syncDOM();
        },
        start(seconds, label) {
          unlockTimerAudio();
          stopTimerVibration();
          if (typeof seconds === 'number' && seconds > 0) {
            uiState.timer.totalSec = seconds;
            uiState.timer.remainSec = seconds;
          } else if (uiState.timer.remainSec <= 0) {
            uiState.timer.remainSec = uiState.timer.totalSec;
          }
          if (label) uiState.timer.modeLabel = label;
          else if (typeof seconds === 'number') uiState.timer.modeLabel = '组间休息倒计时';
          uiState.timer.visible = true;
          uiState.timer.finished = false;
          if (uiState.timer.intervalId) clearInterval(uiState.timer.intervalId);
          uiState.timer.running = true;
          uiState.timer.endAt = Date.now() + uiState.timer.remainSec * 1000;
          uiState.timer.intervalId = setInterval(function () {
            RestTimer.tick();
          }, 500);
          this.syncDOM();
        },
        pause() {
          stopTimerVibration();
          if (uiState.timer.running && uiState.timer.endAt > 0) {
            uiState.timer.remainSec = Math.max(0, Math.ceil((uiState.timer.endAt - Date.now()) / 1000));
          }
          uiState.timer.running = false;
          uiState.timer.endAt = 0;
          if (uiState.timer.intervalId) {
            clearInterval(uiState.timer.intervalId);
            uiState.timer.intervalId = null;
          }
          this.syncDOM();
        },
        reset() {
          this.pause();
          uiState.timer.finished = false;
          uiState.timer.remainSec = uiState.timer.totalSec;
          uiState.timer.endAt = 0;
          this.syncDOM();
        },
        adjust(delta) {
          const curRem = (uiState.timer.running && uiState.timer.endAt > 0)
            ? Math.max(0, Math.ceil((uiState.timer.endAt - Date.now()) / 1000))
            : uiState.timer.remainSec;
          uiState.timer.remainSec = Math.max(5, curRem + delta);
          if (uiState.timer.running) {
            uiState.timer.endAt = Date.now() + uiState.timer.remainSec * 1000;
          }
          uiState.timer.totalSec = Math.max(uiState.timer.totalSec, uiState.timer.remainSec);
          uiState.timer.finished = false;
          this.syncDOM();
        }
      };

      // =========================================================
      // 10. Toast & Modal Helpers
      // =========================================================
      const WakeLockManager = {
        sentinel: null,
        isSupported() {
          return typeof navigator !== 'undefined' && navigator.wakeLock && typeof navigator.wakeLock.request === 'function';
        },
        async acquire() {
          uiState.wakeLockWanted = true;
          if (!this.isSupported()) { this.syncBtn(); return false; }
          try {
            if (this.sentinel && !this.sentinel.released) { this.syncBtn(); return true; }
            this.sentinel = await navigator.wakeLock.request('screen');
            if (this.sentinel && typeof this.sentinel.addEventListener === 'function') {
              this.sentinel.addEventListener('release', function () { WakeLockManager.syncBtn(); });
            }
            this.syncBtn();
            return true;
          } catch (e) {
            this.syncBtn();
            return false;
          }
        },
        async release(clearWanted) {
          if (clearWanted) uiState.wakeLockWanted = false;
          try {
            if (this.sentinel && typeof this.sentinel.release === 'function') {
              await this.sentinel.release();
            }
          } catch (e) {}
          this.sentinel = null;
          this.syncBtn();
        },
        syncBtn() {
          const btn = document.getElementById('btn-toggle-wakelock');
          if (!btn) return;
          const active = Boolean(uiState.wakeLockWanted);
          btn.textContent = active ? '☀️ 屏幕常亮:开' : '🌙 屏幕常亮:关';
          if (active) {
            btn.classList.add('btn-primary');
            btn.classList.remove('btn-secondary');
          } else {
            btn.classList.remove('btn-primary');
            btn.classList.add('btn-secondary');
          }
        }
      };

      function showToast(msg, opts) {
        const box = document.getElementById('toast-box');
        if (!box) return;
        while (box.children && box.children.length >= 3) {
          box.removeChild(box.children[0]);
        }
        const el = document.createElement('div');
        el.className = 'toast';
        const hasUndo = opts && typeof opts.onUndo === 'function';
        const duration = hasUndo ? (opts.duration || 5500) : ((opts && opts.duration) ? opts.duration : 2800);
        let timerId = null;
        if (hasUndo) {
          const msgSpan = document.createElement('span');
          msgSpan.className = 'toast-msg';
          msgSpan.textContent = msg;
          const undoBtn = document.createElement('button');
          undoBtn.setAttribute('type', 'button');
          undoBtn.className = 'toast-undo-btn';
          undoBtn.textContent = opts.undoLabel || '撤销';
          let used = false;
          undoBtn.addEventListener('click', function () {
            if (used) return;
            used = true;
            if (timerId) clearTimeout(timerId);
            if (el.parentNode) el.parentNode.removeChild(el);
            opts.onUndo();
          });
          el.appendChild(msgSpan);
          el.appendChild(undoBtn);
        } else {
          el.textContent = msg;
        }
        box.appendChild(el);
        timerId = setTimeout(function () {
          if (el.parentNode) el.parentNode.removeChild(el);
        }, duration);
      }

      function syncBodyScrollLock() {
        if (!document.body || !document.body.classList) return;
        const modalEl = document.getElementById('app-modal');
        const drawerEl = document.getElementById('mobile-more-drawer');
        const modalOpen = Boolean(modalEl && !modalEl.classList.contains('hidden'));
        const drawerOpen = Boolean(drawerEl && !drawerEl.classList.contains('hidden'));
        if (modalOpen || drawerOpen) document.body.classList.add('modal-open');
        else document.body.classList.remove('modal-open');
      }

      function scrollPageTop() {
        try {
          if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
            window.scrollTo(0, 0);
          }
        } catch (e) {}
      }

      function openModal(title, subtitle, bodyHtml) {
        const bodyEl = document.getElementById('modal-body');
        document.getElementById('modal-title').textContent = title;
        document.getElementById('modal-subtitle').textContent = subtitle || '';
        bodyEl.innerHTML = bodyHtml;
        if (typeof bodyEl.scrollTop === 'number') bodyEl.scrollTop = 0;
        document.getElementById('app-modal').classList.remove('hidden');
        syncBodyScrollLock();
      }

      function closeModal() {
        document.getElementById('app-modal').classList.add('hidden');
        document.getElementById('modal-body').innerHTML = '';
        syncBodyScrollLock();
      }

      function formatBiliTime(sec) {
        const s = Math.max(0, Math.floor(Number(sec) || 0));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const r = s % 60;
        const pad = function (n) { return n < 10 ? ('0' + n) : String(n); };
        return h > 0 ? (h + ':' + pad(m) + ':' + pad(r)) : (pad(m) + ':' + pad(r));
      }

      function openExerciseModal(exerciseId) {
        const ex = EXERCISE_MAP[exerciseId];
        if (!ex) return;
        const isMobility = ex.muscle === 'warmup' || ex.muscle === 'stretch';
        const best = getWorkoutBestRecord(exerciseId);
        const easierEx = ex.alternatives && EXERCISE_MAP[ex.alternatives.easier];
        const harderEx = ex.alternatives && EXERCISE_MAP[ex.alternatives.harder];
        const vid = ex.video || {};
        const startSec = Number(vid.biliStartSec) || 0;
        const startLabel = startSec > 0 ? formatBiliTime(startSec) : '';
        const biliSearchUrl = 'https://search.bilibili.com/all?keyword=' + encodeURIComponent(vid.biliKeyword || (ex.name + ' 标准教学')) + '&order=stow';
        const biliUrl = vid.biliBv
          ? ('https://www.bilibili.com/video/' + vid.biliBv + (startSec > 0 ? ('?t=' + startSec) : ''))
          : biliSearchUrl;
        const ytUrl = vid.ytId ? ('https://www.youtube.com/watch?v=' + vid.ytId) : '';
        const hasAnyVideo = !!(vid.biliBv || vid.ytId || vid.biliKeyword);

        const videoSectionHtml = hasAnyVideo ? (
          '<div class="video-card space-y-2">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<div class="flex flex-wrap items-center gap-2">' +
                '<span class="badge badge-primary">' + (vid.biliBv ? 'B站高赞优质教学' : 'B站优选高赞检索') + '</span>' +
                '<span class="fw-600 fs-13">' + escapeHtml(vid.biliUp || vid.channel || '哔哩哔哩精选') + '</span>' +
                (vid.biliStats
                  ? '<span class="badge badge-success">' + escapeHtml(vid.biliStats) + '</span>'
                  : (vid.credentials ? '<span class="badge">' + escapeHtml(vid.credentials) + '</span>' : '')) +
                (startSec > 0
                  ? '<span class="badge badge-warning">直达片段 ' + escapeHtml(startLabel) + '</span>'
                  : '') +
              '</div>' +
            '</div>' +
            '<div class="fs-13 fw-600">' + escapeHtml(vid.biliTitle || vid.ytTitle || (ex.name + ' · B站高赞动作精讲')) + '</div>' +
            (vid.biliClipNote
              ? '<div class="fs-12" style="padding:6px 10px;border-radius:6px;background:var(--secondary);border:1px solid var(--card-border);">片段说明：' + escapeHtml(vid.biliClipNote) + '</div>'
              : '') +
            (vid.focus ? '<div class="fs-12 text-muted">精讲重点：' + escapeHtml(vid.focus) + '</div>' : '') +
            '<div class="flex flex-wrap gap-2 pt-1">' +
              '<a href="' + biliUrl + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-primary">' + (vid.biliBv ? (startSec > 0 ? ('B站直达 ' + escapeHtml(startLabel) + ' 教学片段') : 'B站高赞原片直达') : 'B站高赞教学直达') + '</a>' +
              (vid.biliBv && ALLOW_INLINE_BILI_EMBED
                ? '<button type="button" class="btn btn-sm btn-secondary" id="btn-toggle-bili-embed" data-bili-bv="' + escapeHtml(vid.biliBv) + '" data-bili-start="' + startSec + '" data-bili-title="' + escapeHtml(vid.biliTitle || ex.name) + '">页内展开播放 (B站)</button>'
                : '') +
              (vid.biliBv
                ? '<a href="' + biliSearchUrl + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-secondary">B站更多高赞</a>'
                : '') +
              (ytUrl
                ? '<a href="' + ytUrl + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-secondary">YouTube 原片参考</a>'
                : '') +
              (!vid.biliBv && vid.ytId && ALLOW_INLINE_YT_EMBED
                ? '<button type="button" class="btn btn-sm btn-secondary" id="btn-toggle-yt-embed" data-yt-id="' + vid.ytId + '" data-yt-title="' + escapeHtml(ex.name) + '">页内展开播放 (YouTube)</button>'
                : '') +
            '</div>' +
            '<div id="video-embed-slot" class="mt-2 hidden"></div>' +
          '</div>'
        ) : '';

        const modalSubtitle = isMobility
          ? (ex.enName + ' · ' + (ex.muscle === 'warmup' ? '练前动态激活详解' : '练后深度拉伸详解') + ' & B站高赞教学')
          : (ex.enName + ' · 动作轨迹动画与B站优先视频教学');

        const html =
          '<div class="space-y-3">' +
            '<div class="flex flex-wrap gap-2">' +
              '<span class="badge badge-primary">' + MUSCLE_LABELS[ex.muscle] + '</span>' +
              '<span class="badge">' + EQUIP_LABELS[ex.equipment] + '</span>' +
              '<span class="badge">' + DIFF_LABELS[ex.difficulty] + '</span>' +
              '<span class="badge tabular">建议 ' + ex.defaultSets + '组 × ' + ex.defaultReps + '</span>' +
              (isMobility
                ? '<span class="badge badge-success">' + (ex.muscle === 'warmup' ? '适用：练前升温防伤' : '适用：练后排酸舒缓') + '</span>'
                : '<span class="badge tabular">历史最佳：' + escapeHtml(best.bestText) + '</span>') +
            '</div>' +
            renderExerciseMotionPlayer(ex) +
            videoSectionHtml +
            '<div>' +
              '<h4 class="fw-600 mb-2">标准动作分步详解</h4>' +
              '<ol style="margin:0;padding-left:18px;" class="space-y-1 fs-13">' +
                ex.steps.map(function (st, idx) {
                  return '<li class="step-item' + (idx === 0 ? ' step-highlight' : '') + '" data-step-idx="' + idx + '">' + escapeHtml(st) + '</li>';
                }).join('') +
              '</ol>' +
            '</div>' +
            '<div class="card" style="padding:12px;background:var(--secondary);">' +
              '<div class="fw-600 fs-13">呼吸节奏口诀</div>' +
              '<div class="fs-13 text-muted mt-1">' + escapeHtml(ex.breathing) + '</div>' +
            '</div>' +
            '<div>' +
              '<h4 class="fw-600 mb-2 text-warning">常见错误与避坑</h4>' +
              '<ul style="margin:0;padding-left:18px;" class="space-y-1 fs-13">' +
                ex.mistakes.map(function (mk) { return '<li>' + escapeHtml(mk) + '</li>'; }).join('') +
              '</ul>' +
            '</div>' +
            renderContextGlossaryPanel('关联健身名词', '点击即看通俗解释与避坑要点', getExerciseRelatedTermIds(ex)) +
            '<div class="flex flex-wrap items-center justify-between gap-2 pt-2" style="border-top:1px solid var(--card-border);padding-top:12px;">' +
              '<div class="flex flex-wrap gap-2">' +
                (easierEx && easierEx.id !== ex.id ? '<button type="button" class="btn btn-sm btn-secondary" data-open-ex="' + easierEx.id + '">降阶/相关：' + escapeHtml(easierEx.name) + '</button>' : '') +
                (harderEx && harderEx.id !== ex.id ? '<button type="button" class="btn btn-sm btn-secondary" data-open-ex="' + harderEx.id + '">进阶/搭配：' + escapeHtml(harderEx.name) + '</button>' : '') +
              '</div>' +
              '<div class="flex flex-wrap gap-2">' +
                (isMobility
                  ? '<button type="button" class="btn btn-sm btn-secondary" data-start-mobility-timer="' + (ex.restSec || 30) + '" data-mobility-label="' + escapeHtml(ex.muscle === 'stretch' ? '拉伸保持倒计时' : '热身激活倒计时') + '">开始 ' + (ex.restSec || 30) + 's 计时（铃声+震动）</button>'
                  : '') +
                '<button type="button" class="btn btn-sm btn-primary" data-add-ex-workout="' + ex.id + '">加入今日训练</button>' +
              '</div>' +
            '</div>' +
          '</div>';
        openModal(ex.name, modalSubtitle, html);
      }

      function renderMealTemplatesModalBody() {
        const rf = uiState.recipeFilters || { region: 'all', season: 'all', kcalTier: 'all', snackFilter: 'all', importMode: 'replace', scaleToTarget: false };
        const dStr = uiState.nutritionDate || getLocalDateStr();
        const targets = getEffectiveTargets(dStr);
        const isTrainDay = isDayTrainedInPlan(dStr);
        const prefs = getDietPrefs();
        const snackAdvice = analyzeSnackNeed(appState.profile, targets, isTrainDay, prefs);

        const filtered = MEAL_TEMPLATES.filter(function (tpl) {
          if (rf.region !== 'all' && tpl.region !== rf.region) return false;
          const tplMeta = DIET_TEMPLATE_META[tpl.id] || {};
          const tplSeason = tpl.season || tplMeta.season || 'all';
          if (rf.season && rf.season !== 'all' && tplSeason !== rf.season) return false;
          if (rf.kcalTier !== 'all') {
            if (rf.kcalTier === '1200' && tpl.kcalTier !== 1200) return false;
            if (rf.kcalTier === '1400' && tpl.kcalTier !== 1400) return false;
            if (rf.kcalTier === '1600' && (tpl.kcalTier < 1500 || tpl.kcalTier > 1750)) return false;
            if (rf.kcalTier === '1800' && tpl.kcalTier < 1800) return false;
          }
          if (rf.snackFilter === 'with_snack' && !tpl.items.some(function (x) { return x.meal === 'snack'; })) return false;
          if (rf.snackFilter === 'no_snack' && tpl.items.some(function (x) { return x.meal === 'snack'; })) return false;
          return true;
        });

        const regionKeys = ['all', 'northeast', 'northwest', 'north', 'east', 'central', 'southwest', 'south', 'fitness'];
        const seasonKeys = ['all', 'spring', 'summer', 'autumn', 'winter'];
        const kcalOptions = [
          { id: 'all', label: '全部热量' },
          { id: '1200', label: '1200 kcal (轻减)' },
          { id: '1400', label: '1400 kcal (经典)' },
          { id: '1600', label: '1500–1750 kcal' },
          { id: '1800', label: '1800+ kcal (重组/增肌)' }
        ];
        const snackOptions = [
          { id: 'all', label: '全部餐制' },
          { id: 'with_snack', label: '含加餐' },
          { id: 'no_snack', label: '纯三餐无加餐' }
        ];

        return '<div class="space-y-3">' +
          '<div class="card" style="padding:12px;background:var(--secondary);">' +
            '<div class="fs-12 fw-600 mb-2">1. 地区 / 类型筛选（含国家卫健委《成人肥胖食养指南》七大地区四季食谱）</div>' +
            '<div class="pill-row mb-2">' +
              regionKeys.map(function (rk) {
                return '<button type="button" class="pill' + (rf.region === rk ? ' active' : '') + '" data-recipe-region="' + rk + '">' + REGION_LABELS[rk] + '</button>';
              }).join('') +
            '</div>' +
            '<div class="fs-12 fw-600 mb-2">2. 季节食养筛选（春夏秋冬四季时令）</div>' +
            '<div class="pill-row mb-2">' +
              seasonKeys.map(function (sk) {
                return '<button type="button" class="pill' + ((rf.season || 'all') === sk ? ' active' : '') + '" data-recipe-season="' + sk + '">' + SEASON_LABELS[sk] + '</button>';
              }).join('') +
            '</div>' +
            '<div class="fs-12 fw-600 mb-2">3. 热量区间、加餐模式与导入方式</div>' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<div class="pill-row">' +
                kcalOptions.map(function (ko) {
                  return '<button type="button" class="pill' + (rf.kcalTier === ko.id ? ' active' : '') + '" data-recipe-kcal="' + ko.id + '">' + ko.label + '</button>';
                }).join('') +
              '</div>' +
              '<div class="pill-row">' +
                snackOptions.map(function (so) {
                  return '<button type="button" class="pill' + ((rf.snackFilter || 'all') === so.id ? ' active' : '') + '" data-recipe-snack="' + so.id + '">' + so.label + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div class="flex flex-wrap items-center justify-between gap-2 mt-2" style="padding-top:8px;border-top:1px solid var(--card-border);">' +
              '<label class="flex items-center gap-2 fs-12" style="cursor:pointer;">' +
                '<input id="chk-modal-diet-scale" type="checkbox"' + (rf.scaleToTarget ? ' checked' : '') + '/>' +
                '<span>导入时按我的个人目标（' + targets.targetCalories + ' kcal · ' + (snackAdvice.needSnack ? '含加餐' : '纯三餐') + '）自动校准克重</span>' +
              '</label>' +
              '<div class="pill-row">' +
                '<button type="button" class="pill' + (rf.importMode === 'replace' ? ' active' : '') + '" data-recipe-mode="replace">覆盖当日饮食</button>' +
                '<button type="button" class="pill' + (rf.importMode === 'append' ? ' active' : '') + '" data-recipe-mode="append">追加到当日</button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<div class="fs-12 text-muted">共匹配 <strong>' + filtered.length + '</strong> 套科学减脂/增肌一日食谱（当前日期：' + dStr + '）</div>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-nhc-guide-inner">查看卫健委食养原则、辨证食药表与食物交换</button>' +
          '</div>' +

          (filtered.length === 0
            ? '<div class="card text-muted fs-13" style="text-align:center;padding:24px;">该筛选条件下暂无组合，点击「全部季节」或「全部热量」即可查看对应食谱。</div>'
            : filtered.map(function (tpl) {
                const adapted = rf.scaleToTarget ? adaptMealTemplate(tpl, targets, snackAdvice.needSnack, true) : null;
                const totals = adapted ? adapted.totals : computeTemplateTotals(tpl);
                const hasSnack = adapted ? adapted.hasSnack : tpl.items.some(function (x) { return x.meal === 'snack'; });
                const tplMeta = DIET_TEMPLATE_META[tpl.id] || {};
                const tplSeason = tpl.season || tplMeta.season || 'all';
                const dishes = tpl.dishes || {};
                const shownItems = adapted ? adapted.items : tpl.items;
                return '<div class="card" style="background:var(--secondary);padding:14px;">' +
                  '<div class="flex flex-wrap items-start justify-between gap-2">' +
                    '<div>' +
                      '<div class="flex flex-wrap items-center gap-2">' +
                        (tpl.source === 'nhc' ? '<span class="badge badge-primary">国家卫健委食养指南</span>' : '<span class="badge">健身 / 外食特化</span>') +
                        '<span class="badge">' + escapeHtml(tpl.regionLabel || '通用') + '</span>' +
                        (tplSeason !== 'all' && SEASON_LABELS[tplSeason] ? '<span class="badge badge-success">' + escapeHtml(SEASON_LABELS[tplSeason]) + '</span>' : '') +
                        '<span class="badge">' + (hasSnack ? '含加餐' : '纯三餐无加餐') + '</span>' +
                        '<span class="badge tabular">' + (adapted && adapted.scaled ? '校准后 ' : '实算 ') + totals.kcal + ' kcal</span>' +
                      '</div>' +
                      '<div class="fw-600 mt-2" style="font-size:15px">' + escapeHtml(tpl.name) + '</div>' +
                      '<div class="fs-12 text-muted mt-1">' + escapeHtml(tpl.desc) + '</div>' +
                    '</div>' +
                    '<button type="button" class="btn btn-sm btn-primary" data-apply-meal-tpl="' + tpl.id + '">' + (rf.importMode === 'append' ? '追加导入今日' : '覆盖导入今日') + '</button>' +
                  '</div>' +
                  '<div class="fs-12 fw-600 tabular mt-2" style="color:var(--primary);">宏量营养：蛋白质 ' + totals.p + 'g · 碳水 ' + totals.c + 'g · 脂肪 ' + totals.f + 'g</div>' +
                  '<div class="grid grid-2 mt-2" style="gap:8px">' +
                    ['breakfast', 'lunch', 'dinner', 'snack'].map(function (mk) {
                      if (adapted) {
                        const mb = adapted.mealBreakdown[mk];
                        if (!mb || mb.items.length === 0) return '';
                        return '<div style="background:var(--card);border:1px solid var(--card-border);border-radius:8px;padding:8px 10px;">' +
                          '<div class="fs-12 fw-600">' + MEAL_NAMES[mk] + ' <span class="text-muted tabular">(' + mb.totals.kcal + ' kcal)</span></div>' +
                          '<div class="fs-12 text-muted mt-1">' + escapeHtml(mb.summary) + '</div>' +
                        '</div>';
                      }
                      if (!dishes[mk]) return '';
                      return '<div style="background:var(--card);border:1px solid var(--card-border);border-radius:8px;padding:8px 10px;">' +
                        '<div class="fs-12 fw-600">' + MEAL_NAMES[mk] + '</div>' +
                        '<div class="fs-12 text-muted mt-1">' + escapeHtml(dishes[mk]) + '</div>' +
                      '</div>';
                    }).join('') +
                  '</div>' +
                  '<div class="fs-12 text-muted mt-2">' +
                    '<strong>控油/要点：</strong>' + escapeHtml(tpl.oilSaltTip || '') +
                    (tpl.herbTip ? ' · <strong>食养贴士：</strong>' + escapeHtml(tpl.herbTip) : '') +
                  '</div>' +
                  '<div class="fs-12 text-muted mt-1">' +
                    '<strong>包含食材克重：</strong>' +
                    shownItems.map(function (it) {
                      const f = findFoodById(it.foodId);
                      return f ? (MEAL_NAMES[it.meal] + ': ' + f.name.split('（')[0] + it.grams + 'g') : '';
                    }).filter(Boolean).join(' · ') +
                  '</div>' +
                '</div>';
              }).join('')) +
        '</div>';
      }

      function openMealTemplatesModal() {
        openModal('国家卫健委食养指南 & 健身食谱库 (' + MEAL_TEMPLATES.length + '套)', '精选七大地区食养减脂、高蛋白重组、纯三餐控糖与中式干净增肌方案，一键精准入账', renderMealTemplatesModalBody());
      }

      function openDietPlanDetailModal(tplId) {
        const rec = getDietPlanRecommendations(uiState.nutritionDate);
        const entry = rec.ranked.find(function (r) { return r.tpl.id === tplId; }) || rec.ranked[0];
        if (!entry) return;
        const tpl = entry.tpl;
        const ad = entry.adapted;
        const targets = rec.targets;
        const mealsOrder = ['breakfast', 'lunch', 'dinner', 'snack'];
        const diffCal = ad.totals.kcal - targets.targetCalories;
        const diffSign = diffCal > 0 ? ('+' + diffCal) : String(diffCal);

        const bodyHtml =
          '<div class="space-y-3">' +
            '<div class="card" style="background:var(--secondary);padding:12px;">' +
              '<div class="flex flex-wrap items-center gap-2">' +
                '<span class="badge badge-primary">智能匹配度 ' + entry.score + '%</span>' +
                '<span class="badge">' + escapeHtml(tpl.regionLabel || '通用') + '</span>' +
                '<span class="badge' + (ad.hasSnack ? ' badge-primary' : ' badge-success') + '">' + (ad.hasSnack ? '含加餐 · 4餐制' : '纯三餐 · 无加餐') + '</span>' +
                (ad.scaled ? '<span class="badge badge-success">已按个人预算校准克重</span>' : '<span class="badge">原模板标准克重</span>') +
              '</div>' +
              '<div class="fs-12 text-muted mt-2">' + escapeHtml(tpl.desc) + '</div>' +
              (ad.snackAdjustedNote ? '<div class="fs-12 text-primary fw-600 mt-1">加餐适配说明：' + escapeHtml(ad.snackAdjustedNote) + '</div>' : '') +
              '<div class="grid grid-4 kpi-grid-2 mt-2" style="gap:8px">' +
                '<div style="background:var(--card);border:1px solid var(--card-border);border-radius:8px;padding:8px;">' +
                  '<div class="fs-12 text-muted">方案实算热量</div>' +
                  '<div class="fw-700 tabular">' + ad.totals.kcal + ' kcal</div>' +
                  '<div class="fs-12 text-muted tabular">距目标 ' + diffSign + ' kcal</div>' +
                '</div>' +
                '<div style="background:var(--card);border:1px solid var(--card-border);border-radius:8px;padding:8px;">' +
                  '<div class="fs-12 text-muted">蛋白质</div>' +
                  '<div class="fw-700 tabular">' + ad.totals.p + 'g</div>' +
                  '<div class="fs-12 text-muted tabular">目标 ' + targets.proteinG + 'g</div>' +
                '</div>' +
                '<div style="background:var(--card);border:1px solid var(--card-border);border-radius:8px;padding:8px;">' +
                  '<div class="fs-12 text-muted">碳水化合物</div>' +
                  '<div class="fw-700 tabular">' + ad.totals.c + 'g</div>' +
                  '<div class="fs-12 text-muted tabular">目标 ' + targets.carbsG + 'g</div>' +
                '</div>' +
                '<div style="background:var(--card);border:1px solid var(--card-border);border-radius:8px;padding:8px;">' +
                  '<div class="fs-12 text-muted">健康脂肪</div>' +
                  '<div class="fw-700 tabular">' + ad.totals.f + 'g</div>' +
                  '<div class="fs-12 text-muted tabular">目标 ' + targets.fatG + 'g</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            mealsOrder.map(function (mk) {
              const mb = ad.mealBreakdown[mk];
              if (!mb || mb.items.length === 0) return '';
              return '<div class="card" style="padding:12px;">' +
                '<div class="flex items-center justify-between gap-2 mb-2">' +
                  '<div class="fw-600 fs-13">' + MEAL_NAMES[mk] + '</div>' +
                  '<div class="fs-12 text-muted tabular">' + mb.totals.kcal + ' kcal · 蛋白 ' + mb.totals.p + 'g · 碳水 ' + mb.totals.c + 'g · 脂肪 ' + mb.totals.f + 'g</div>' +
                '</div>' +
                '<div class="table-wrap"><table><thead><tr><th>食材</th><th>推荐克重</th><th>热量</th><th>P / C / F (g)</th></tr></thead><tbody>' +
                  mb.items.map(function (it) {
                    const m = getEntryMacros(it);
                    return '<tr>' +
                      '<td>' + escapeHtml(m.name) + '</td>' +
                      '<td class="tabular fw-600">' + it.grams + 'g</td>' +
                      '<td class="tabular">' + m.kcal + '</td>' +
                      '<td class="tabular fs-12 text-muted">' + m.p + ' / ' + m.c + ' / ' + m.f + '</td>' +
                    '</tr>';
                  }).join('') +
                '</tbody></table></div>' +
              '</div>';
            }).join('') +

            '<div class="card" style="background:var(--secondary);padding:12px;">' +
              '<div class="fs-12"><strong>控油限盐与进餐要点：</strong>' + escapeHtml(tpl.oilSaltTip || '先吃蔬菜 → 再吃肉蛋 → 最后主食') + '</div>' +
              (tpl.herbTip ? '<div class="fs-12 text-muted mt-1"><strong>食养与执行贴士：</strong>' + escapeHtml(tpl.herbTip) + '</div>' : '') +
            '</div>' +

            '<div class="modal-sticky-footer flex flex-wrap items-center justify-between gap-2">' +
              '<button type="button" class="btn btn-sm btn-secondary" data-activate-diet-tpl="' + tpl.id + '">' + (appState.activeDietPlanId === tpl.id ? '当前已设为常用方案' : '设为常用饮食方案') + '</button>' +
              '<div class="modal-sticky-footer-actions">' +
                '<button type="button" class="btn btn-sm btn-secondary" data-apply-diet-tpl="' + tpl.id + '" data-apply-mode="append">追加到 ' + rec.dateStr + '</button>' +
                '<button type="button" class="btn btn-sm btn-primary" data-apply-diet-tpl="' + tpl.id + '" data-apply-mode="replace">覆盖应用到 ' + rec.dateStr + '</button>' +
              '</div>' +
            '</div>' +
          '</div>';

        openModal(tpl.name, '个性化校准克重明细 · 目标预算 ' + targets.targetCalories + ' kcal (' + (rec.isTrainDay ? '训练日' : '休息日') + ')', bodyHtml);
      }

      function openNhcGuideModal() {
        const html = '<div class="space-y-3">' +
          '<div class="card" style="background:var(--secondary);padding:12px;">' +
            '<div class="fw-600 fs-13">权威依据：国家卫生健康委员会《成人肥胖食养指南（2024年版）》</div>' +
            '<div class="fs-12 text-muted mt-1">核心特点：限制总热量同时保证蛋白、维生素与膳食纤维供给；强调因地制宜、药食同源与可持续行为习惯。</div>' +
          '</div>' +
          '<div>' +
            '<h4 class="fw-600 mb-2">六大科学减脂核心原则</h4>' +
            '<div class="grid grid-2" style="gap:8px">' +
              NHC_GUIDE_DATA.principles.map(function (pr) {
                return '<div class="card" style="padding:10px 12px;">' +
                  '<div class="fw-600 fs-13 text-primary">' + escapeHtml(pr.title) + '</div>' +
                  '<div class="fs-12 text-muted mt-1">' + escapeHtml(pr.text) + '</div>' +
                '</div>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div>' +
            '<h4 class="fw-600 mb-2">90 kcal 常见食物等量交换表（不喜欢某食材可同类 1:1 替换）</h4>' +
            '<div class="grid grid-2" style="gap:8px">' +
              NHC_GUIDE_DATA.exchanges.map(function (exItem) {
                return '<div class="card" style="padding:10px 12px;background:var(--secondary);">' +
                  '<div class="flex items-center justify-between gap-2">' +
                    '<span class="fw-600 fs-13">' + escapeHtml(exItem.cat) + '</span>' +
                    '<span class="badge badge-primary">约 90 kcal / 份</span>' +
                  '</div>' +
                  '<div class="fs-12 mt-2" style="line-height:1.6;">' + escapeHtml(exItem.eq) + '</div>' +
                  '<div class="fs-12 text-muted mt-1">' + escapeHtml(exItem.tip) + '</div>' +
                '</div>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div>' +
            '<h4 class="fw-600 mb-2">中医五种肥胖证型食药物质推荐（《成人肥胖食养指南》表 1.2）</h4>' +
            '<div class="grid grid-2" style="gap:8px">' +
              (NHC_GUIDE_DATA.tcmSyndromes || []).map(function (sy) {
                return '<div class="card" style="padding:10px 12px;">' +
                  '<div class="flex flex-wrap items-center justify-between gap-2">' +
                    '<span class="fw-600 fs-13 text-primary">' + escapeHtml(sy.name) + '</span>' +
                    '<span class="badge">' + escapeHtml(sy.principle) + '</span>' +
                  '</div>' +
                  '<div class="fs-12 fw-600 mt-1">推荐食药物质：' + escapeHtml(sy.herbs) + '</div>' +
                  '<div class="fs-12 text-muted mt-1"><strong>常见表现：</strong>' + escapeHtml(sy.signs) + '</div>' +
                  '<div class="fs-12 text-muted mt-1"><strong>食养建议：</strong>' + escapeHtml(sy.dietTip) + '</div>' +
                '</div>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="flex justify-end gap-2">' +
            '<button type="button" class="btn btn-sm btn-primary" id="btn-open-meal-templates">前往七大地区四季食谱库一键导入</button>' +
          '</div>' +
        '</div>';
        openModal('国家卫健委《成人肥胖食养指南》原则、辨证食药表与食物交换', '含六大减脂核心原则、90 kcal 等量交换表与中医五种肥胖证型食药物质推荐', html);
      }

      function renderPhotoTotalSummaryInner() {
        const ps = uiState.photoScan;
        const sum = FoodPhotoAI.computeItemsSummary(ps.items);
        const dStr = uiState.nutritionDate || getLocalDateStr();
        const targets = getEffectiveTargets(dStr);
        const todaySum = getDayNutritionSummary(dStr);
        const afterRemain = targets.targetCalories - (todaySum.kcal + sum.kcal);
        return (
          '<div class="grid grid-4" style="gap:8px">' +
            '<div style="background:var(--card);border:1px solid var(--card-border);border-radius:8px;padding:8px 10px;">' +
              '<div class="fs-12 text-muted">本餐估算总热量</div>' +
              '<div class="fw-700 tabular" style="font-size:18px;color:var(--primary)">' + sum.kcal + ' kcal</div>' +
              '<div class="fs-12 tabular ' + (afterRemain >= 0 ? 'text-success' : 'text-error') + '">' + (afterRemain >= 0 ? '入账后余 ' + afterRemain + ' kcal' : '入账后超 ' + Math.abs(afterRemain) + ' kcal') + '</div>' +
            '</div>' +
            '<div style="background:var(--card);border:1px solid var(--card-border);border-radius:8px;padding:8px 10px;">' +
              '<div class="fs-12 text-muted">蛋白质</div>' +
              '<div class="fw-700 tabular" style="font-size:16px">' + sum.p + ' g</div>' +
              '<div class="fs-12 text-muted tabular">总重约 ' + sum.totalGrams + 'g</div>' +
            '</div>' +
            '<div style="background:var(--card);border:1px solid var(--card-border);border-radius:8px;padding:8px 10px;">' +
              '<div class="fs-12 text-muted">碳水化合物</div>' +
              '<div class="fw-700 tabular" style="font-size:16px">' + sum.c + ' g</div>' +
              '<div class="fs-12 text-muted tabular">共 ' + sum.count + ' 项食物</div>' +
            '</div>' +
            '<div style="background:var(--card);border:1px solid var(--card-border);border-radius:8px;padding:8px 10px;">' +
              '<div class="fs-12 text-muted">脂肪</div>' +
              '<div class="fw-700 tabular" style="font-size:16px">' + sum.f + ' g</div>' +
              '<div class="fs-12 text-muted">可逐项微调克重</div>' +
            '</div>' +
          '</div>'
        );
      }

      function updatePhotoModalLiveTotals() {
        const ps = uiState.photoScan;
        const sumEl = document.getElementById('photo-total-summary');
        if (sumEl) sumEl.innerHTML = renderPhotoTotalSummaryInner();
        const commitBtn = document.getElementById('btn-photo-commit');
        if (commitBtn) {
          const sum = FoodPhotoAI.computeItemsSummary(ps.items);
          commitBtn.textContent = '确认入账到【' + (MEAL_NAMES[ps.meal] || '午餐') + '】（共约 ' + sum.kcal + ' kcal）';
        }
      }

      function renderPhotoFoodModalBody() {
        const ps = uiState.photoScan;
        const cfg = FoodPhotoAI.getConfig();
        const providerMeta = VISION_PROVIDERS[cfg.provider] || VISION_PROVIDERS.qwen;
        const hasZhipuCorsBlock = FoodPhotoAI.isBlockedDirectZhipu(cfg.endpoint);
        const allFoods = getAllFoods();
        const sum = FoodPhotoAI.computeItemsSummary(ps.items);
        const mealsOrder = ['breakfast', 'lunch', 'dinner', 'snack'];

        const foodOptionsHtml = function (selectedId) {
          return '<option value="">-- 自定义 / 从食物库速选覆盖 --</option>' +
            allFoods.map(function (fd) {
              return '<option value="' + fd.id + '"' + (selectedId === fd.id ? ' selected' : '') + '>' + escapeHtml(fd.name) + ' (' + fd.kcal + 'kcal/100g)</option>';
            }).join('');
        };

        return '<div id="photo-food-modal-root" class="space-y-3">' +
          // 1. Camera / Album / Scene / AI Vision Config Bar
          '<div class="card" style="background:var(--secondary);padding:12px;">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<div class="flex flex-wrap items-center gap-2">' +
                '<label class="btn btn-sm btn-primary" style="cursor:pointer;">拍照识图（调用相机）<input id="input-photo-camera" type="file" accept="image/*" capture="environment" style="display:none;"/></label>' +
                '<label class="btn btn-sm btn-secondary" style="cursor:pointer;">从相册选图<input id="input-photo-album" type="file" accept="image/*" style="display:none;"/></label>' +
                '<button type="button" class="btn btn-sm btn-secondary" id="btn-photo-reanalyze"' + (ps.recognizing ? ' disabled' : '') + '>' + (ps.recognizing ? '识别中...' : (ps.dataUrl ? '重新识别' : '按场景快速估算一餐')) + '</button>' +
              '</div>' +
              '<button type="button" class="btn btn-xs ' + (cfg.hasApiKey && !hasZhipuCorsBlock ? 'btn-secondary' : 'btn-primary') + '" id="btn-toggle-vision-cfg">' +
                (cfg.hasApiKey
                  ? (hasZhipuCorsBlock ? '⚠️ 当前智谱直连会被拦截 · 点击切换 ⚙' : ('AI 视觉已配置：' + escapeHtml(cfg.model) + ' ⚙'))
                  : '配置 AI 视觉模型（可选）⚙') +
              '</button>' +
            '</div>' +

            (hasZhipuCorsBlock && !ps.showConfig
              ? '<div class="mt-2 fs-12" style="padding:8px 10px;border-radius:8px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.45);line-height:1.55;">' +
                  '<strong>⚠️ 为什么配置了智谱 Key 仍无法识图？</strong>实测智谱官方 <code>open.bigmodel.cn</code> 缺少浏览器 CORS 预检响应头，纯网页直连会被浏览器拦截。请点右上角切换为 <strong>阿里云百炼（通义千问 VL）</strong>、<strong>硅基流动</strong>、<strong>火山豆包</strong> 或 <strong>Google Gemini</strong>（均已实测支持浏览器直连），并点击「测试连接」验证。' +
                '</div>'
              : '') +

            '<div class="grid grid-2 mt-2" style="gap:10px">' +
              '<div class="form-group">' +
                '<label class="form-label" for="photo-scene-select">用餐场景（提升识别与油脂估算准确度）</label>' +
                '<select id="photo-scene-select" class="select">' +
                  Object.keys(PHOTO_SCENES).map(function (sk) {
                    return '<option value="' + sk + '"' + (ps.scene === sk ? ' selected' : '') + '>' + escapeHtml(PHOTO_SCENES[sk].label) + '</option>';
                  }).join('') +
                '</select>' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label" for="photo-meal-select">入账餐次（日期：' + (uiState.nutritionDate || getLocalDateStr()) + '）</label>' +
                '<select id="photo-meal-select" class="select">' +
                  mealsOrder.map(function (mk) {
                    return '<option value="' + mk + '"' + (ps.meal === mk ? ' selected' : '') + '>' + MEAL_NAMES[mk] + '</option>';
                  }).join('') +
                '</select>' +
              '</div>' +
            '</div>' +

            (ps.showConfig
              ? '<div class="card mt-2" style="padding:12px;background:var(--card);">' +
                  '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
                    '<div class="fw-600 fs-13">AI 视觉模型配置（仅保存在本机浏览器，不上传云同步）</div>' +
                    '<a id="photo-vision-setup-link" href="' + (providerMeta.setupUrl || '#') + '" target="_blank" rel="noopener noreferrer" class="btn btn-xs btn-secondary"' + (providerMeta.setupUrl ? '' : ' style="display:none"') + '>前往获取 API Key ↗</a>' +
                  '</div>' +
                  '<div class="fs-12 text-muted mb-2">推荐国内用户优先选 <strong>阿里云百炼 · 通义千问 VL</strong>（新用户送免费额度，已实测支持浏览器直连）或 <strong>硅基流动</strong> / <strong>火山豆包</strong>；可访问谷歌时推荐 <strong>Google Gemini</strong>。填好后点「测试连接」可立即排查原因。</div>' +
                  '<div id="photo-vision-cors-warn" class="fs-12 mb-2" style="padding:8px 10px;border-radius:8px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.45);line-height:1.55;' + (providerMeta.corsWarning || hasZhipuCorsBlock ? '' : 'display:none;') + '">' +
                    escapeHtml(providerMeta.corsWarning || (hasZhipuCorsBlock ? VISION_PROVIDERS.zhipu.corsWarning : '')) +
                  '</div>' +
                  '<div class="grid grid-2" style="gap:8px">' +
                    '<div class="form-group">' +
                      '<label class="form-label" for="photo-vision-provider">视觉服务商</label>' +
                      '<select id="photo-vision-provider" class="select">' +
                        Object.keys(VISION_PROVIDERS).map(function (pk) {
                          return '<option value="' + pk + '"' + (cfg.provider === pk ? ' selected' : '') + '>' + escapeHtml(VISION_PROVIDERS[pk].label) + '</option>';
                        }).join('') +
                      '</select>' +
                    '</div>' +
                    '<div class="form-group">' +
                      '<label class="form-label" for="photo-vision-model">模型名称</label>' +
                      '<input id="photo-vision-model" type="text" class="input input-sm" value="' + escapeHtml(cfg.model) + '"/>' +
                    '</div>' +
                    '<div class="form-group">' +
                      '<label class="form-label" for="photo-vision-url">接口地址 (Endpoint，自动补全 /chat/completions)</label>' +
                      '<input id="photo-vision-url" type="text" class="input input-sm" value="' + escapeHtml(cfg.endpoint) + '"/>' +
                    '</div>' +
                    '<div class="form-group">' +
                      '<label class="form-label" for="photo-vision-key">API Key（自动去除前后空格与 Bearer）</label>' +
                      '<input id="photo-vision-key" type="password" class="input input-sm" placeholder="' + escapeHtml(providerMeta.keyHint) + '" value="' + escapeHtml(cfg.apiKey) + '"/>' +
                    '</div>' +
                  '</div>' +
                  (ps.testResult
                    ? '<div id="photo-vision-test-result" class="fs-12 mt-2" style="padding:8px 10px;border-radius:8px;line-height:1.55;' +
                        (ps.testResult.ok
                          ? 'background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.4);color:var(--success);'
                          : 'background:rgba(239,68,68,0.10);border:1px solid rgba(239,68,68,0.4);color:var(--error);') + '">' +
                        (ps.testResult.ok ? '✅ ' : '❌ ') + escapeHtml(ps.testResult.message) +
                      '</div>'
                    : '') +
                  '<div class="flex flex-wrap justify-between items-center gap-2 mt-2">' +
                    '<button type="button" class="btn btn-xs btn-secondary" id="btn-clear-vision-cfg">清除密钥（切回离线估算）</button>' +
                    '<div class="flex flex-wrap gap-2">' +
                      '<button type="button" class="btn btn-xs btn-secondary" id="btn-test-vision-cfg"' + (ps.testing ? ' disabled' : '') + '>' + (ps.testing ? '测试中...' : '测试连接') + '</button>' +
                      '<button type="button" class="btn btn-xs btn-primary" id="btn-save-vision-cfg"' + (ps.testing ? ' disabled' : '') + '>' + (ps.dataUrl ? '保存并立即识别' : '保存并测试连接') + '</button>' +
                    '</div>' +
                  '</div>' +
                '</div>'
              : '') +
          '</div>' +

          // 2. Preview + Live Calorie Summary
          '<div class="grid grid-2" style="gap:12px;align-items:stretch;">' +
            '<div class="card" style="padding:10px;display:flex;align-items:center;justify-content:center;min-height:150px;background:var(--secondary);">' +
              (ps.dataUrl
                ? '<img src="' + ps.dataUrl + '" alt="待识别餐食照片" style="max-height:210px;max-width:100%;border-radius:8px;object-fit:contain;"/>'
                : '<div class="text-muted fs-12" style="text-align:center;padding:12px;line-height:1.7;">' +
                    '<div class="fw-600 fs-13" style="color:var(--fg);">拍摄或上传一张餐盘俯拍图</div>' +
                    '<div>建议手机从正上方拍摄，让碗、筷子或餐盘边缘入镜，便于更准确估算克重。</div>' +
                    '<div class="mt-1">也可直接点击上方「按场景快速估算一餐」立即编辑入账。</div>' +
                  '</div>') +
            '</div>' +
            '<div class="card" style="padding:12px;background:var(--secondary);display:flex;flex-direction:column;justify-content:space-between;gap:8px;">' +
              '<div class="flex flex-wrap items-center gap-2">' +
                (ps.recognizing
                  ? '<span class="badge badge-primary">正在识别食物种类与克重...</span>'
                  : (ps.modeUsed === 'ai'
                      ? '<span class="badge badge-success">AI 视觉模型已识别</span>'
                      : (ps.items.length ? '<span class="badge badge-primary">离线视觉估算 · 可手动微调</span>' : '<span class="badge">等待上传照片</span>'))) +
                '<span class="badge">' + escapeHtml((PHOTO_SCENES[ps.scene] && PHOTO_SCENES[ps.scene].label.split(' ')[0]) || '餐食') + '</span>' +
              '</div>' +
              (ps.error ? '<div class="fs-12 text-error" style="padding:8px 10px;border-radius:8px;background:rgba(239,68,68,0.09);border:1px solid rgba(239,68,68,0.35);line-height:1.55;">' + escapeHtml(ps.error) + '</div>' : '') +
              (ps.note ? '<div class="fs-12 text-muted" style="line-height:1.55;">' + escapeHtml(ps.note) + '</div>' : '<div class="fs-12 text-muted">识别完成后，每种食物的名称、克重（g）和每 100g 热量/宏量均支持实时手动修改，并自动汇总整餐热量。</div>') +
              '<div id="photo-total-summary">' + renderPhotoTotalSummaryInner() + '</div>' +
            '</div>' +
          '</div>' +

          // 3. Editable Food Items List
          '<div class="card" style="padding:12px;">' +
            '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
              '<div>' +
                '<div class="fw-600 fs-13">识别结果清单（支持手动修改食物种类、克重与每 100g 热量）</div>' +
                '<div class="fs-12 text-muted">小技巧：1 个拳头米饭约 150g，1 掌心去骨肉约 100–120g，1 把炒青菜约 150g，外卖炒菜建议额外保留 10–15g 烹调油</div>' +
              '</div>' +
              '<button type="button" class="btn btn-xs btn-secondary" id="btn-photo-add-item">+ 手动补加一项食物</button>' +
            '</div>' +
            (ps.items.length === 0
              ? '<div class="fs-12 text-muted" style="text-align:center;padding:18px;background:var(--secondary);border-radius:8px;">暂无识别项，请点击上方「拍照识图 / 从相册选图」，或点击「+ 手动补加一项食物」。</div>'
              : '<div class="space-y-2">' +
                  ps.items.map(function (it, idx) {
                    const m = FoodPhotoAI.computeItemMacros(it);
                    return '<div style="background:var(--secondary);border:1px solid var(--card-border);border-radius:10px;padding:10px;">' +
                      '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
                        '<div class="flex flex-wrap items-center gap-2">' +
                          '<span class="badge badge-primary">#' + (idx + 1) + '</span>' +
                          (it.portionHint ? '<span class="badge">' + escapeHtml(it.portionHint) + '</span>' : '') +
                          '<span class="fw-700 tabular fs-13" style="color:var(--primary)" data-photo-row-kcal="' + idx + '">' + m.kcal + ' kcal (P ' + m.p + 'g / C ' + m.c + 'g / F ' + m.f + 'g)</span>' +
                        '</div>' +
                        '<button type="button" class="btn btn-xs btn-danger" data-photo-del-item="' + idx + '">删除</button>' +
                      '</div>' +
                      '<div class="grid grid-3" style="gap:8px">' +
                        '<div class="form-group">' +
                          '<label class="form-label">食物名称（可直接修改）</label>' +
                          '<input type="text" class="input input-sm" data-photo-field="name" data-photo-idx="' + idx + '" value="' + escapeHtml(it.name) + '"/>' +
                        '</div>' +
                        '<div class="form-group">' +
                          '<label class="form-label">或从内置 ' + FOODS.length + ' 种食物库替换</label>' +
                          '<select class="select" style="padding:5px 8px;font-size:12px;" data-photo-map-food="' + idx + '">' +
                            foodOptionsHtml(it.matchedFoodId) +
                          '</select>' +
                        '</div>' +
                        '<div class="form-group">' +
                          '<label class="form-label">估算重量 (g)</label>' +
                          '<div class="flex items-center gap-1">' +
                            '<input type="number" min="1" max="2500" step="5" class="input input-sm tabular" data-photo-field="grams" data-photo-idx="' + idx + '" value="' + it.grams + '"/>' +
                            '<button type="button" class="btn btn-xs btn-secondary" data-photo-quick-grams="' + idx + ':50">50</button>' +
                            '<button type="button" class="btn btn-xs btn-secondary" data-photo-quick-grams="' + idx + ':100">100</button>' +
                            '<button type="button" class="btn btn-xs btn-secondary" data-photo-quick-grams="' + idx + ':150">150</button>' +
                            '<button type="button" class="btn btn-xs btn-secondary" data-photo-quick-grams="' + idx + ':200">200</button>' +
                          '</div>' +
                        '</div>' +
                      '</div>' +
                      '<div class="grid grid-4 kpi-grid-2 mt-2" style="gap:8px">' +
                        '<div class="form-group"><label class="form-label">每100g 热量(kcal)</label><input type="number" min="0" max="900" step="1" class="input input-sm tabular" data-photo-field="kcal100" data-photo-idx="' + idx + '" value="' + it.kcal100 + '"/></div>' +
                        '<div class="form-group"><label class="form-label">每100g 蛋白(g)</label><input type="number" min="0" max="100" step="0.1" class="input input-sm tabular" data-photo-field="p100" data-photo-idx="' + idx + '" value="' + it.p100 + '"/></div>' +
                        '<div class="form-group"><label class="form-label">每100g 碳水(g)</label><input type="number" min="0" max="100" step="0.1" class="input input-sm tabular" data-photo-field="c100" data-photo-idx="' + idx + '" value="' + it.c100 + '"/></div>' +
                        '<div class="form-group"><label class="form-label">每100g 脂肪(g)</label><input type="number" min="0" max="100" step="0.1" class="input input-sm tabular" data-photo-field="f100" data-photo-idx="' + idx + '" value="' + it.f100 + '"/></div>' +
                      '</div>' +
                    '</div>';
                  }).join('') +
                '</div>') +
          '</div>' +

          // 4. Footer Commit Bar (sticky at bottom of modal body)
          '<div class="modal-sticky-footer flex flex-wrap items-center justify-between gap-2">' +
            '<div class="fs-12 text-muted">确认后将自动批量写入当日饮食账本并计入每日热量预算</div>' +
            '<button type="button" class="btn btn-primary" id="btn-photo-commit"' + (ps.items.length === 0 ? ' disabled' : '') + '>确认入账到【' + (MEAL_NAMES[ps.meal] || '午餐') + '】（共约 ' + sum.kcal + ' kcal）</button>' +
          '</div>' +
        '</div>';
      }

      function openPhotoFoodModal() {
        openModal('拍照识图估算热量', '支持手机直接拍照或相册上传，识别食物种类与克重，并可随时手动修改后一键入账', renderPhotoFoodModalBody());
      }

      // =========================================================
      // 11. Tab Renderers
      // =========================================================
      function renderDashboard() {
        if (INSIGHTS.ensureExtendedState) INSIGHTS.ensureExtendedState(appState);
        const today = getLocalDateStr();
        const targets = getEffectiveTargets(today);
        const dayNutr = getDayNutritionSummary(today);
        const burnedToday = getTodayBurnedCalories(today);
        const netCal = dayNutr.kcal - burnedToday;
        const plan = getPlanWithOverrides(appState.activePlanId);
        const todayPlanDay = plan.days[getWeekdayIndex(today)];
        const habit = appState.habits[today] || { waterMl: 0, steps: 0, sleepHours: 7.5 };
        const todayWorkouts = (appState.workouts || []).filter(function (w) { return w.date === today; });
        const todayLoggedWorkout = todayWorkouts[0] || null;
        const readinessInfo = INSIGHTS.computeMuscleRecoveryAndReadiness
          ? INSIGHTS.computeMuscleRecoveryAndReadiness(buildInsightsContext())
          : { readiness: 100, readinessTier: '状态良好 · 可正常冲击渐进重量', tierBadge: 'badge-success', advice: ['全身肌群处于良好恢复状态。'] };
        const habitsCfg = appState.habitConfig || [];
        const todayCheckedHabits = (appState.habitChecks && appState.habitChecks[today]) || [];
        const doneHabitCnt = habitsCfg.filter(function (h) { return todayCheckedHabits.indexOf(h.id) !== -1; }).length;

        // Dynamic smart advice
        const adviceList = [];
        const proGap = Math.round(targets.proteinG - dayNutr.p);
        if (proGap > 25) {
          adviceList.push('今日蛋白质还差约 ' + proGap + 'g，建议在晚餐或加餐补充 1 块鸡胸肉/150g 虾仁或 1 勺乳清蛋白粉，防止减脂期掉肌肉。');
        } else {
          adviceList.push('今日蛋白质摄入进度良好（' + dayNutr.p + '/' + targets.proteinG + 'g），继续保持优质蛋白占比。');
        }
        if (todayWorkouts.length > 0) {
          const wTitles = todayWorkouts.map(function (w) { return escapeHtml(w.title); }).join(' + ');
          adviceList.push('今日已完成「' + wTitles + '」（累计消耗约 ' + burnedToday + ' kcal），记得补充水分并保证 7.5 小时睡眠助力超量恢复。');
        } else if (todayPlanDay && !todayPlanDay.isRest) {
          adviceList.push('今日计划安排了「' + escapeHtml(todayPlanDay.title) + '」（含 ' + todayPlanDay.exercises.length + ' 个动作），点击「开始今日训练」即可直接按组打卡。');
        } else {
          adviceList.push('今日是主动恢复休息日，保持 8000 步以上轻松活动即可，避免过度疲劳影响明后天力量表现。');
        }
        const sortedWeights = (appState.bodyLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
        if (sortedWeights.length >= 2) {
          const delta7 = round1(sortedWeights[sortedWeights.length - 1].weight - sortedWeights[0].weight);
          adviceList.push('近期体重记录变化为 ' + (delta7 > 0 ? '+' : '') + delta7 + 'kg；减脂建议每周降幅控制在体重的 0.5%–1%（约 0.3–0.7kg/周）最为稳妥。');
        }
        const todayDietRec = getDietPlanRecommendations(today);
        const topDiet = (appState.activeDietPlanId && todayDietRec.ranked.find(function (r) { return r.tpl.id === appState.activeDietPlanId; })) || todayDietRec.ranked[0];
        if (topDiet) {
          adviceList.push('饮食与加餐策略：' + escapeHtml(todayDietRec.snackAdvice.badge) + '（' + escapeHtml(todayDietRec.snackAdvice.title) + '）；推荐执行「' + escapeHtml(topDiet.tpl.name) + '」（校准约 ' + topDiet.adapted.totals.kcal + ' kcal），前往「饮食账本」可按地区与口味一键应用。');
        }
        const sleepRec = computeSleepPlanRecommendation(appState.profile, appState.sleepPrefs, appState.sleepLogs, plan);
        adviceList.push('睡眠与恢复策略：建议每日睡足 ' + sleepRec.targetHours + 'h，今晚最佳上床时间 ' + sleepRec.recommendedBedtime + '（咖啡因截止 ' + sleepRec.caffeineCutoff + '）' + (sleepRec.stats.sleepDebt7 >= 2.5 ? '，近 7 天累计欠睡 ' + sleepRec.stats.sleepDebt7 + 'h，建议优先补觉。' : '。'));

        // Last 7 days calorie array
        const last7Cal = [];
        for (let i = 6; i >= 0; i--) {
          const dStr = addDaysStr(today, -i);
          last7Cal.push({ date: dStr, kcal: getDayNutritionSummary(dStr).kcal });
        }

        const pPct = clamp(Math.round((dayNutr.p / Math.max(1, targets.proteinG)) * 100), 0, 100);
        const cPct = clamp(Math.round((dayNutr.c / Math.max(1, targets.carbsG)) * 100), 0, 100);
        const fPct = clamp(Math.round((dayNutr.f / Math.max(1, targets.fatG)) * 100), 0, 100);
        const streak = computeStreakDays();
        const dashMeso = (PRO.computeMesocycleStatus && appState.mesocycle && appState.mesocycle.enabled)
          ? PRO.computeMesocycleStatus(buildInsightsContext())
          : null;

        return (
          '<div class="space-y-4">' +
            // 4 KPI Cards
            '<div class="grid grid-4">' +
              '<div class="card">' +
                '<div class="flex items-center justify-between gap-2">' +
                  '<div>' +
                    '<div class="fs-12 text-muted">今日热量预算</div>' +
                    '<div class="fs-24 fw-700 tabular mt-1">' + dayNutr.kcal + ' <span class="fs-12 text-muted fw-600">/ ' + targets.targetCalories + '</span></div>' +
                    '<div class="fs-12 text-muted mt-1 tabular">运动消耗 -' + burnedToday + ' · 净摄入 ' + netCal + ' kcal</div>' +
                    (targets.cycleKcalDelta > 0 ? '<div class="mt-1"><span class="badge badge-warning">🌸 ' + escapeHtml(targets.cyclePhaseLabel || '生理期') + ' +' + targets.cycleKcalDelta + ' kcal</span></div>' : '') +
                    '<div class="flex flex-wrap gap-1 mt-2">' +
                      '<button type="button" class="btn btn-xs btn-primary" id="btn-dash-photo-food">📷 拍照记餐</button>' +
                      '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="nutrition">记饮食 →</button>' +
                    '</div>' +
                  '</div>' +
                  renderCalorieRingSvg(dayNutr.kcal, targets.targetCalories) +
                '</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="fs-12 text-muted mb-2">今日三大营养素</div>' +
                '<div class="space-y-2">' +
                  '<div>' +
                    '<div class="flex justify-between fs-12 tabular"><span>蛋白质</span><span>' + dayNutr.p + ' / ' + targets.proteinG + 'g</span></div>' +
                    '<div class="progress-track mt-1"><div class="progress-fill" style="width:' + pPct + '%;background:var(--chart-1)"></div></div>' +
                  '</div>' +
                  '<div>' +
                    '<div class="flex justify-between fs-12 tabular"><span>碳水</span><span>' + dayNutr.c + ' / ' + targets.carbsG + 'g</span></div>' +
                    '<div class="progress-track mt-1"><div class="progress-fill" style="width:' + cPct + '%;background:var(--chart-2)"></div></div>' +
                  '</div>' +
                  '<div>' +
                    '<div class="flex justify-between fs-12 tabular"><span>脂肪</span><span>' + dayNutr.f + ' / ' + targets.fatG + 'g</span></div>' +
                    '<div class="progress-track mt-1"><div class="progress-fill" style="width:' + fPct + '%;background:var(--chart-3)"></div></div>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="flex justify-between items-center">' +
                  '<div class="fs-12 text-muted">今日训练计划（' + escapeHtml(todayPlanDay.dayName) + '）</div>' +
                  (todayLoggedWorkout ? '<span class="badge badge-success">今日已打卡</span>' : (todayPlanDay.isRest ? '<span class="badge">休息恢复</span>' : '<span class="badge badge-primary">待完成</span>')) +
                '</div>' +
                '<div class="fw-600 mt-2" style="font-size:15px">' + escapeHtml(todayPlanDay.title) + '</div>' +
                (dashMeso ? '<div class="mt-1"><span class="badge ' + (dashMeso.isDeload ? 'badge-warning' : 'badge-primary') + '">' + (dashMeso.isDeload ? '🛌 减载周 (-20%)' : ('📅 大周期 W' + dashMeso.currentWeek + '/' + dashMeso.totalWeeks)) + '</span></div>' : '') +
                '<div class="fs-12 text-muted mt-1">' + (todayPlanDay.isRest ? escapeHtml(todayPlanDay.cardioTip) : ('共 ' + todayPlanDay.exercises.length + ' 个动作 · ' + escapeHtml(todayPlanDay.cardioTip))) + '</div>' +
                '<div class="mt-3 flex flex-wrap gap-2">' +
                  '<button type="button" class="btn btn-sm btn-primary" id="btn-dash-start-workout">' + (appState.activeWorkout ? '继续当前训练' : (todayPlanDay.isRest ? '新建自由训练' : '加载并开始训练')) + '</button>' +
                  '<button type="button" class="btn btn-sm btn-secondary" id="btn-dash-quick-cardio">有氧/球类打卡</button>' +
                '</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="flex justify-between items-center">' +
                  '<div class="fs-12 text-muted">饮水与习惯打卡</div>' +
                  '<span class="fs-12 text-primary tabular">目标 ' + targets.waterMl + 'ml</span>' +
                '</div>' +
                '<div class="flex items-center justify-between mt-2">' +
                  '<span class="fs-20 fw-700 tabular">' + habit.waterMl + ' ml</span>' +
                  '<div class="flex gap-1">' +
                    '<button type="button" class="btn btn-xs btn-secondary" data-water-delta="-250">-250</button>' +
                    '<button type="button" class="btn btn-xs btn-primary" data-water-delta="250">+250ml</button>' +
                  '</div>' +
                '</div>' +
                '<div class="grid grid-2 kpi-grid-2 mt-2" style="gap:8px">' +
                  '<div class="form-group"><label class="form-label" for="dash-steps">今日步数</label><input id="dash-steps" type="number" inputmode="numeric" min="0" step="500" class="input input-sm tabular" value="' + (habit.steps || 0) + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="dash-sleep">睡眠(h)</label><input id="dash-sleep" type="number" inputmode="decimal" min="0" max="16" step="0.5" class="input input-sm tabular" value="' + (habit.sleepHours || 0) + '"/></div>' +
                '</div>' +
                '<div class="mt-2 flex items-center gap-2">' +
                  '<span class="fs-12 text-muted" style="white-space:nowrap;">体重(kg)</span>' +
                  '<input id="dash-quick-weight-input" type="number" inputmode="decimal" min="25" max="250" step="0.1" class="input input-sm tabular" style="flex:1;min-width:68px;" value="' + ((appState.profile && appState.profile.weight) || 70) + '"/>' +
                  '<button type="button" class="btn btn-xs btn-secondary" id="btn-dash-quick-weight">快录</button>' +
                '</div>' +
                '<div class="mt-2 flex items-center justify-between gap-2">' +
                  '<span class="fs-12 text-muted">推荐今晚 ' + sleepRec.recommendedBedtime + ' 上床</span>' +
                  '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="sleep">睡眠计划 →</button>' +
                '</div>' +
              '</div>' +
            '</div>' +

            // Readiness & Quick-Check Habits Row
            '<div class="grid grid-2" style="gap:12px;">' +
              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">今日训练准备度</h3><p class="card-sub">综合近4天肌群负荷、睡眠恢复与关节健康</p></div>' +
                  '<span class="badge ' + readinessInfo.tierBadge + ' tabular">' + readinessInfo.readiness + ' / 100 分</span>' +
                '</div>' +
                '<div class="fs-13 fw-600">' + escapeHtml(readinessInfo.readinessTier || '') + '</div>' +
                '<div class="fs-12 text-muted mt-1" style="line-height:1.5;">' + escapeHtml((readinessInfo.advice && readinessInfo.advice[0]) || '') + '</div>' +
                '<div class="mt-3 flex flex-wrap gap-2">' +
                  '<button type="button" class="btn btn-xs btn-primary" data-goto-tab="insights">查看复盘与肌群恢复图 →</button>' +
                '</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">今日补剂与微习惯快捷打卡</h3><p class="card-sub">一键勾选今日肌酸 / 蛋白 / 体态拉伸微习惯</p></div>' +
                  '<span class="badge badge-primary tabular">' + doneHabitCnt + ' / ' + habitsCfg.length + ' 项</span>' +
                '</div>' +
                (habitsCfg.length === 0
                  ? '<div class="fs-12 text-muted">暂无微习惯项目，前往「复盘与恢复」添加</div>'
                  : '<div class="flex flex-wrap gap-2">' +
                      habitsCfg.slice(0, 6).map(function (h) {
                        const checked = todayCheckedHabits.indexOf(h.id) !== -1;
                        return '<button type="button" class="pill' + (checked ? ' active' : '') + '" data-toggle-habit="' + escapeHtml(h.id) + '">' + (checked ? '✅ ' : '⬜ ') + escapeHtml(h.name) + '</button>';
                      }).join('') +
                    '</div>') +
                '<div class="mt-3 flex flex-wrap justify-between items-center gap-2">' +
                  '<span class="fs-12 text-muted">' + (habitsCfg.length > 6 ? ('还有 ' + (habitsCfg.length - 6) + ' 项可在复盘页查看') : '支持体态评估矫正动作一键同步') + '</span>' +
                  '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="insights">全部清单与连续天数 →</button>' +
                '</div>' +
              '</div>' +
            '</div>' +

            // Smart Daily Advice
            '<div class="card">' +
              '<div class="card-header">' +
                '<div><h3 class="card-title">今日智能教练建议</h3><p class="card-sub">根据您的热量目标、蛋白缺口、训练课表与近期体重趋势实时生成</p></div>' +
                '<div class="flex flex-wrap gap-2">' +
                  '<button type="button" class="btn btn-sm btn-secondary" data-goto-tab="nutrition">去记一餐</button>' +
                  '<button type="button" class="btn btn-sm btn-secondary" data-goto-tab="sleep">记录睡眠与计划</button>' +
                  '<button type="button" class="btn btn-sm btn-secondary" data-goto-tab="posture">体态评估与矫正</button>' +
                  '<button type="button" class="btn btn-sm btn-secondary" data-goto-tab="body">记录今日体重</button>' +
                '</div>' +
              '</div>' +
              '<ul style="margin:0;padding-left:18px" class="space-y-1 fs-13">' +
                adviceList.map(function (item) { return '<li>' + item + '</li>'; }).join('') +
              '</ul>' +
            '</div>' +

            // Charts Row
            '<div class="split-layout">' +
              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">体重与 7 日均线趋势</h3><p class="card-sub">浅蓝点为单日空腹体重，青绿实线为 7 日移动平均（排除水分波动）</p></div>' +
                  '<span class="badge tabular">当前 ' + appState.profile.weight + 'kg → 目标 ' + appState.profile.targetWeight + 'kg</span>' +
                '</div>' +
                renderWeightChartSvg(appState.bodyLogs, appState.profile.targetWeight) +
              '</div>' +

              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">近 8 周训练坚持热力图</h3><p class="card-sub">类似 GitHub 打卡日历，颜色越深代表当天训练容量越足</p></div>' +
                  '<span class="badge badge-primary tabular">连续活跃 ' + streak + ' 次</span>' +
                '</div>' +
                '<div style="display:flex;flex-direction:column;align-items:center;">' +
                  renderWorkoutHeatmapSvg(appState.workouts) +
                  '<div class="flex items-center gap-2 fs-12 text-muted mt-2">' +
                    '<span>低</span>' +
                    '<span style="width:12px;height:12px;border-radius:3px;background:var(--secondary);display:inline-block"></span>' +
                    '<span style="width:12px;height:12px;border-radius:3px;background:var(--chart-4);opacity:0.55;display:inline-block"></span>' +
                    '<span style="width:12px;height:12px;border-radius:3px;background:var(--primary);opacity:0.8;display:inline-block"></span>' +
                    '<span style="width:12px;height:12px;border-radius:3px;background:var(--primary);display:inline-block"></span>' +
                    '<span>高容量</span>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            // 7-Day Calorie Bar Chart
            '<div class="card">' +
              '<div class="card-header">' +
                '<div><h3 class="card-title">近 7 天热量摄入对比</h3><p class="card-sub">绿色代表达标（目标 ±180 kcal 内），虚线为每日推荐摄入线</p></div>' +
                '<span class="badge tabular">目标线 ' + targets.targetCalories + ' kcal</span>' +
              '</div>' +
              renderCalorieBarChartSvg(last7Cal, targets.targetCalories) +
            '</div>' +
          '</div>'
        );
      }

      function renderCalculator() {
        const p = appState.profile;
        const preview = uiState.calculatorPreview || Object.assign({}, p);
        const calc = CalcEngine.calculateTargets(preview, true);
        const restCalc = CalcEngine.calculateTargets(preview, false);
        const bmi = CalcEngine.bmiInfo(preview.weight, preview.height);

        return (
          '<div class="space-y-4">' +
            '<div class="split-layout">' +
              // Left: Body Profile & Navy BF
              '<div class="space-y-4">' +
                '<div class="card">' +
                  '<div class="card-header">' +
                    '<div><h3 class="card-title">个人身体参数与减脂/增肌目标</h3><p class="card-sub">修改任意数值将实时重算 BMR、TDEE 与营养素配比</p></div>' +
                    '<button type="button" class="btn btn-sm btn-primary" id="btn-apply-calc">应用为我的每日目标</button>' +
                  '</div>' +
                  '<div class="grid grid-3 kpi-grid-2" style="gap:12px">' +
                    '<div class="form-group"><label class="form-label" for="calc-gender">性别</label>' +
                      '<select id="calc-gender" class="select">' +
                        '<option value="male"' + (preview.gender === 'male' ? ' selected' : '') + '>男性</option>' +
                        '<option value="female"' + (preview.gender === 'female' ? ' selected' : '') + '>女性</option>' +
                      '</select></div>' +
                    '<div class="form-group"><label class="form-label" for="calc-age">年龄 (岁)</label><input id="calc-age" type="number" min="14" max="85" class="input tabular" value="' + preview.age + '"/></div>' +
                    '<div class="form-group"><label class="form-label" for="calc-height">身高 (cm)</label><input id="calc-height" type="number" min="130" max="220" step="0.5" class="input tabular" value="' + preview.height + '"/></div>' +
                    '<div class="form-group"><label class="form-label" for="calc-weight">当前体重 (kg)</label><input id="calc-weight" type="number" min="35" max="200" step="0.1" class="input tabular" value="' + preview.weight + '"/></div>' +
                    '<div class="form-group"><label class="form-label" for="calc-target-weight">目标体重 (kg)</label><input id="calc-target-weight" type="number" min="35" max="200" step="0.1" class="input tabular" value="' + preview.targetWeight + '"/></div>' +
                    '<div class="form-group"><label class="form-label" for="calc-bf">体脂率 % (选填)</label><input id="calc-bf" type="number" min="5" max="55" step="0.1" placeholder="不知道可下方估算" class="input tabular" value="' + (preview.bodyFat || '') + '"/></div>' +
                  '</div>' +

                  '<div class="grid grid-2 mt-3" style="gap:12px">' +
                    '<div class="form-group"><label class="form-label" for="calc-activity">日常活动水平</label>' +
                      '<select id="calc-activity" class="select">' +
                        ACTIVITY_LEVELS.map(function (a) {
                          return '<option value="' + a.value + '"' + (Number(preview.activity) === a.value ? ' selected' : '') + '>' + a.label + '</option>';
                        }).join('') +
                      '</select></div>' +
                    '<div class="form-group"><label class="form-label" for="calc-goal">当前阶段目标</label>' +
                      '<select id="calc-goal" class="select">' +
                        Object.keys(GOAL_PRESETS).map(function (k) {
                          const g = GOAL_PRESETS[k];
                          return '<option value="' + g.id + '"' + (preview.goal === g.id ? ' selected' : '') + '>' + g.label + '</option>';
                        }).join('') +
                      '</select></div>' +
                  '</div>' +

                  '<div class="grid grid-2 mt-3" style="gap:12px">' +
                    '<div class="form-group"><label class="form-label" for="calc-formula">基础代谢 (BMR) 计算公式</label>' +
                      '<select id="calc-formula" class="select">' +
                        '<option value="mifflin"' + (preview.bmrFormula === 'mifflin' ? ' selected' : '') + '>Mifflin-St Jeor（通用最准，无需体脂）</option>' +
                        '<option value="katch"' + (preview.bmrFormula === 'katch' ? ' selected' : '') + '>Katch-McArdle（基于去脂体重，需填体脂）</option>' +
                      '</select></div>' +
                    '<div class="form-group" style="justify-content:flex-end;">' +
                      '<label class="flex items-center gap-2 fs-13" style="cursor:pointer;padding:8px 10px;border:1px solid var(--card-border);border-radius:8px;">' +
                        '<input id="calc-carb-cycle" type="checkbox"' + (preview.carbCycling ? ' checked' : '') + '/>' +
                        '<span>启用碳水/热量循环（练日 +10% / 休日 -10%）</span>' +
                      '</label>' +
                    '</div>' +
                  '</div>' +

                  '<div class="grid grid-2 mt-3" style="gap:12px">' +
                    '<div class="form-group">' +
                      '<div class="flex justify-between fs-12"><label class="form-label" for="calc-pro-kg">蛋白质系数</label><span class="tabular fw-600">' + preview.proteinPerKg + ' g/kg</span></div>' +
                      '<input id="calc-pro-kg" type="range" min="1.4" max="2.6" step="0.1" class="range" value="' + preview.proteinPerKg + '"/>' +
                    '</div>' +
                    '<div class="form-group">' +
                      '<div class="flex justify-between fs-12"><label class="form-label" for="calc-fat-pct">脂肪热量占比</label><span class="tabular fw-600">' + preview.fatPct + '%</span></div>' +
                      '<input id="calc-fat-pct" type="range" min="18" max="38" step="1" class="range" value="' + preview.fatPct + '"/>' +
                    '</div>' +
                  '</div>' +
                '</div>' +

                // US Navy Body Fat Estimator
                '<div class="card">' +
                  '<div class="card-header">' +
                    '<div><h3 class="card-title">美国海军围度体脂率估算器</h3><p class="card-sub">无体脂秤时，用软尺测量颈围、腰围（女性加测臀围）即可精准估算</p></div>' +
                  '</div>' +
                  '<div class="grid grid-3" style="gap:10px">' +
                    '<div class="form-group"><label class="form-label" for="navy-waist">肚脐处腰围 (cm)</label><input id="navy-waist" type="number" min="45" max="160" step="0.5" value="' + escapeHtml(uiState.navyWaist) + '" class="input tabular"/></div>' +
                    '<div class="form-group"><label class="form-label" for="navy-neck">颈部最细处 (cm)</label><input id="navy-neck" type="number" min="25" max="60" step="0.5" value="' + escapeHtml(uiState.navyNeck) + '" class="input tabular"/></div>' +
                    '<div class="form-group' + (preview.gender === 'female' ? '' : ' hidden') + '" id="navy-hip-wrap"><label class="form-label" for="navy-hip">臀部最宽处 (女填 cm)</label><input id="navy-hip" type="number" min="60" max="160" step="0.5" value="' + escapeHtml(uiState.navyHip) + '" class="input tabular"/></div>' +
                  '</div>' +
                  '<div class="flex flex-wrap items-center justify-between gap-2 mt-3">' +
                    '<div class="fs-13">估算结果：<strong id="navy-bf-result" class="text-primary tabular">18.2%</strong></div>' +
                    '<button type="button" class="btn btn-sm btn-secondary" id="btn-use-navy-bf">填入上方体脂率栏</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              // Right: Results & 1RM Calculator
              '<div class="space-y-4">' +
                '<div class="card">' +
                  '<div class="card-header">' +
                    '<div><h3 class="card-title">科学热量与三大营养素配比</h3><p class="card-sub">' + escapeHtml(calc.etaText) + '</p></div>' +
                    '<span class="badge badge-' + bmi.tone + ' tabular">BMI ' + bmi.bmi + ' (' + bmi.label + ')</span>' +
                  '</div>' +
                  '<div class="flex flex-wrap items-center gap-4">' +
                    renderMacroDonutSvg(calc.proteinG, calc.carbsG, calc.fatG, calc.targetCalories) +
                    '<div class="space-y-2" style="flex:1;min-width:190px;">' +
                      '<div class="flex justify-between fs-13 tabular"><span class="text-muted">Mifflin BMR / Katch BMR</span><span>' + calc.mifflin + ' / ' + (calc.katch || '--') + ' kcal</span></div>' +
                      '<div class="flex justify-between fs-13 tabular"><span class="text-muted">每日总消耗 (TDEE)</span><strong>' + calc.tdee + ' kcal</strong></div>' +
                      '<div class="flex justify-between fs-13 tabular"><span class="text-muted">建议每日摄入</span><strong class="text-primary">' + (preview.carbCycling ? ('练日 ' + calc.targetCalories + ' / 休日 ' + restCalc.targetCalories) : calc.targetCalories) + ' kcal</strong></div>' +
                      '<div class="flex justify-between fs-13 tabular"><span class="text-muted">蛋白质 / 碳水 / 脂肪</span><strong>' + calc.proteinG + 'g / ' + calc.carbsG + 'g / ' + calc.fatG + 'g</strong></div>' +
                      '<div class="flex justify-between fs-13 tabular"><span class="text-muted">建议每日饮水量</span><span>' + calc.waterMl + ' ml</span></div>' +
                      (calc.lbm ? '<div class="flex justify-between fs-13 tabular"><span class="text-muted">去脂体重 / 脂肪重</span><span>' + calc.lbm + 'kg / ' + calc.fatMass + 'kg</span></div>' : '') +
                    '</div>' +
                  '</div>' +
                '</div>' +

                // 1RM Estimator
                '<div class="card">' +
                  '<div class="card-header">' +
                    '<div><h3 class="card-title">1RM 最大力量与训练配重推算器</h3><p class="card-sub">输入任意一组力竭/近力竭重量与次数，估算极限力量与推荐配重</p></div>' +
                  '</div>' +
                  '<div class="grid grid-2 kpi-grid-2" style="gap:10px">' +
                    '<div class="form-group"><label class="form-label" for="rm-weight">完成重量 (kg)</label><input id="rm-weight" type="number" min="2" max="400" step="2.5" value="' + escapeHtml(uiState.rmWeight) + '" class="input tabular"/></div>' +
                    '<div class="form-group"><label class="form-label" for="rm-reps">完成次数 (1-15次)</label><input id="rm-reps" type="number" min="1" max="20" step="1" value="' + escapeHtml(uiState.rmReps) + '" class="input tabular"/></div>' +
                  '</div>' +
                  '<div id="rm-output" class="mt-3"></div>' +
                '</div>' +
              '</div>' +
            '</div>' +
            (PRO.computeCyclePhase && PRO.renderCycleModeCardHtml
              ? PRO.renderCycleModeCardHtml(PRO.computeCyclePhase(appState.cycleMode, getLocalDateStr()), appState.cycleMode)
              : '') +
          '</div>'
        );
      }

      function render1RMOutputHtml(weight, reps) {
        const res = CalcEngine.estimate1RM(weight, reps);
        const pcts = [
          { p: 95, reps: '2次', label: '最大力量峰值' },
          { p: 85, reps: '5-6次', label: '复合力量增长' },
          { p: 75, reps: '8-10次', label: '黄金肌肥大区间' },
          { p: 65, reps: '12-15次', label: '代谢泵感/耐力' }
        ];
        return (
          '<div class="flex items-center justify-between p-2 mb-2" style="background:var(--secondary);padding:10px 12px;border-radius:8px;">' +
            '<div><div class="fs-12 text-muted">综合预估 1RM（Epley & Brzycki 均值）</div><div class="fs-20 fw-700 text-primary tabular">' + res.avg + ' kg</div></div>' +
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

      function renderPlans() {
        const prefs = appState.matcherPrefs || { goal: 'recomp', level: 'intermediate', days: 4, equip: 'gym' };
        const rankedAll = getPlanMatchRanking(prefs);
        const catFilter = uiState.planCategoryFilter || 'all';
        const ranked = rankedAll.filter(function (item) {
          const p = item.plan;
          const eq = item.eqStats || getPlanEquipmentStats(p);
          if (catFilter === 'kol') return Boolean(p.creatorTag);
          if (catFilter === 'machine') return p.match.equip.indexOf('gym_machine') !== -1 || eq.machinePct >= 55;
          if (catFilter === 'free') return p.match.equip.indexOf('gym_free') !== -1 || (p.match.equip.indexOf('gym') !== -1 && eq.freePct >= 65);
          if (catFilter === 'home') return p.match.equip.indexOf('dumbbell') !== -1 || p.match.equip.indexOf('home_no_eq') !== -1;
          return true;
        });
        const kolCount = rankedAll.filter(function (x) { return Boolean(x.plan.creatorTag); }).length;
        const machineCount = rankedAll.filter(function (x) { return x.plan.match.equip.indexOf('gym_machine') !== -1 || (x.eqStats && x.eqStats.machinePct >= 55); }).length;
        const freeCount = rankedAll.filter(function (x) { return x.plan.match.equip.indexOf('gym_free') !== -1 || (x.plan.match.equip.indexOf('gym') !== -1 && x.eqStats && x.eqStats.freePct >= 65); }).length;
        const homeCount = rankedAll.filter(function (x) { return x.plan.match.equip.indexOf('dumbbell') !== -1 || x.plan.match.equip.indexOf('home_no_eq') !== -1; }).length;
        const catOptions = [
          { id: 'all', label: '全部方案 (' + rankedAll.length + ')' },
          { id: 'kol', label: 'B站大神复刻 · 凯圣王 & 谭成义 (' + kolCount + ')' },
          { id: 'machine', label: '偏向固定器械 (' + machineCount + ')' },
          { id: 'free', label: '偏向自由器械 (' + freeCount + ')' },
          { id: 'home', label: '居家 / 哑铃 (' + homeCount + ')' }
        ];

        const activePlanId = appState.activePlanId;
        const previewPlan = getPlanWithOverrides(uiState.selectedPlanPreview || activePlanId);
        const selectedDayIdx = clamp(uiState.selectedPlanDayIdx || 0, 0, 6);
        const dayObj = previewPlan.days[selectedDayIdx];

        return (
          '<div class="space-y-4">' +
            // 4-step matcher
            '<div class="card">' +
              '<div class="card-header">' +
                '<div><h3 class="card-title">4 步智能匹配最适合你的增肌减脂方案</h3><p class="card-sub">内置 13 套科学课表（含 B 站凯圣王 × 谭成义联名三分化、凯圣王经典三分化与 5×5 周期化、固定/自由器械专项与居家方案）</p></div>' +
              '</div>' +
              '<div class="grid grid-4" style="gap:12px">' +
                '<div class="form-group"><label class="form-label" for="match-goal">1. 首要目标</label>' +
                  '<select id="match-goal" class="select">' +
                    '<option value="std_cut"' + (prefs.goal === 'std_cut' ? ' selected' : '') + '>高效减脂塑形</option>' +
                    '<option value="recomp"' + (prefs.goal === 'recomp' ? ' selected' : '') + '>减脂同时保肌/重组</option>' +
                    '<option value="lean_bulk"' + (prefs.goal === 'lean_bulk' ? ' selected' : '') + '>干净增肌维度提升</option>' +
                    '<option value="fast_bulk"' + (prefs.goal === 'fast_bulk' ? ' selected' : '') + '>全力增肌增重</option>' +
                  '</select></div>' +
                '<div class="form-group"><label class="form-label" for="match-level">2. 训练经验</label>' +
                  '<select id="match-level" class="select">' +
                    '<option value="beginner"' + (prefs.level === 'beginner' ? ' selected' : '') + '>零基础 / 不足半年</option>' +
                    '<option value="intermediate"' + (prefs.level === 'intermediate' ? ' selected' : '') + '>半年~2年（熟练三大项）</option>' +
                    '<option value="advanced"' + (prefs.level === 'advanced' ? ' selected' : '') + '>2年以上系统训练</option>' +
                  '</select></div>' +
                '<div class="form-group"><label class="form-label" for="match-days">3. 每周可练天数</label>' +
                  '<select id="match-days" class="select">' +
                    '<option value="3"' + (Number(prefs.days) === 3 ? ' selected' : '') + '>每周 3 天</option>' +
                    '<option value="4"' + (Number(prefs.days) === 4 ? ' selected' : '') + '>每周 4 天</option>' +
                    '<option value="5"' + (Number(prefs.days) === 5 ? ' selected' : '') + '>每周 5 天</option>' +
                    '<option value="6"' + (Number(prefs.days) === 6 ? ' selected' : '') + '>每周 6 天</option>' +
                  '</select></div>' +
                '<div class="form-group"><label class="form-label" for="match-equip">4. 场地与器械偏好</label>' +
                  '<select id="match-equip" class="select">' +
                    '<option value="gym"' + (prefs.equip === 'gym' ? ' selected' : '') + '>商业健身房（自由+器械均衡）</option>' +
                    '<option value="gym_machine"' + (prefs.equip === 'gym_machine' ? ' selected' : '') + '>健身房 · 偏向固定器械（轨迹稳/护关节）</option>' +
                    '<option value="gym_free"' + (prefs.equip === 'gym_free' ? ' selected' : '') + '>健身房 · 偏向自由器械（杠铃哑铃为主）</option>' +
                    '<option value="dumbbell"' + (prefs.equip === 'dumbbell' ? ' selected' : '') + '>居家可调哑铃</option>' +
                    '<option value="home_no_eq"' + (prefs.equip === 'home_no_eq' ? ' selected' : '') + '>纯居家无器械</option>' +
                  '</select></div>' +
              '</div>' +

              // Stream / Creator Quick Filter Bar
              '<div class="pill-row mt-3">' +
                catOptions.map(function (co) {
                  return '<button type="button" class="pill' + (catFilter === co.id ? ' active' : '') + '" data-plan-cat-filter="' + co.id + '">' + escapeHtml(co.label) + '</button>';
                }).join('') +
              '</div>' +

              '<div class="grid grid-3 mt-3" style="gap:12px">' +
                ranked.map(function (item, idx) {
                  const p = item.plan;
                  const eq = item.eqStats || getPlanEquipmentStats(p);
                  const isActive = p.id === activePlanId;
                  const isSelected = p.id === previewPlan.id;
                  return (
                    '<div class="card" style="padding:14px;display:flex;flex-direction:column;justify-content:space-between;' + (isSelected ? 'border-color:var(--primary);border-width:2px;' : '') + '">' +
                      '<div>' +
                        '<div class="flex flex-wrap items-center justify-between gap-1">' +
                          '<div class="flex flex-wrap items-center gap-1">' +
                            (idx === 0 ? '<span class="badge badge-primary">最推荐 · 匹配度 ' + item.score + '%</span>' : '<span class="badge">匹配度 ' + item.score + '%</span>') +
                            (p.creatorTag ? '<span class="badge badge-success">' + escapeHtml(p.creatorTag) + '</span>' : '<span class="badge">' + escapeHtml(eq.styleLabel) + '</span>') +
                          '</div>' +
                          (isActive ? '<span class="badge badge-success">当前启用中</span>' : '') +
                        '</div>' +
                        '<div class="fw-600 mt-2" style="font-size:14px">' + escapeHtml(p.name) + '</div>' +
                        '<div class="fs-12 text-muted mt-1">' + escapeHtml(p.subtitle) + '</div>' +
                        '<div class="fs-12 text-muted mt-2 tabular">固定器械 ' + eq.machinePct + '% · 自由重量 ' + eq.freePct + '% · ' + (item.reasons.length ? item.reasons.slice(0, 2).join(' · ') : escapeHtml(p.equipLabel)) + '</div>' +
                      '</div>' +
                      '<div class="flex gap-2 mt-3">' +
                        '<button type="button" class="btn btn-xs btn-secondary" data-preview-plan="' + p.id + '">查看课表</button>' +
                        (!isActive ? '<button type="button" class="btn btn-xs btn-primary" data-activate-plan="' + p.id + '">启用此方案</button>' : '') +
                      '</div>' +
                    '</div>'
                  );
                }).join('') +
              '</div>' +
            '</div>' +

            // Plan Detail & Schedule Editor
            '<div class="card">' +
              '<div class="card-header">' +
                '<div>' +
                  '<div class="flex flex-wrap items-center gap-2">' +
                    '<h3 class="card-title">' + escapeHtml(previewPlan.name) + '</h3>' +
                    (previewPlan.creatorTag ? '<span class="badge badge-success">' + escapeHtml(previewPlan.creatorTag) + '</span>' : '') +
                    '<span class="badge badge-primary">' + escapeHtml(getPlanEquipmentStats(previewPlan).styleLabel) + '</span>' +
                    (previewPlan.id === activePlanId ? '<span class="badge badge-success">正在执行</span>' : '') +
                  '</div>' +
                  '<p class="card-sub">' + escapeHtml(previewPlan.rationale) + '</p>' +
                '</div>' +
                '<div class="flex flex-wrap gap-2">' +
                  (previewPlan.sourceUrl ? '<a href="' + previewPlan.sourceUrl + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-secondary">' + escapeHtml(previewPlan.sourceLabel || '去B站看原系列教学 ↗') + '</a>' : '') +
                  (previewPlan.id !== activePlanId ? '<button type="button" class="btn btn-sm btn-primary" data-activate-plan="' + previewPlan.id + '">设为当前启用方案</button>' : '') +
                '</div>' +
              '</div>' +

              '<div class="grid grid-2 mb-3" style="gap:10px">' +
                '<div class="p-2" style="background:var(--secondary);padding:10px 12px;border-radius:8px;">' +
                  '<div class="fs-12 fw-600">渐进超负荷规则 <button type="button" class="term-help-btn" data-open-term="progressive_overload" title="查看渐进超负荷解释">?</button></div>' +
                  '<div class="fs-12 text-muted mt-1">' + escapeHtml(previewPlan.progressionRule) + '</div>' +
                '</div>' +
                '<div class="p-2" style="background:var(--secondary);padding:10px 12px;border-radius:8px;">' +
                  '<div class="fs-12 fw-600">减脂/增肌有氧搭配策略 <button type="button" class="term-help-btn" data-open-term="hiit_met" title="查看 HIIT/LISS 有氧解释">?</button></div>' +
                  '<div class="fs-12 text-muted mt-1">' + escapeHtml(previewPlan.cardioStrategy) + '</div>' +
                '</div>' +
              '</div>' +

              (Array.isArray(previewPlan.coachPrinciples) && previewPlan.coachPrinciples.length
                ? '<div class="card mb-3" style="padding:12px;background:var(--secondary);border-left:3px solid var(--primary);">' +
                    '<div class="fw-600 fs-13 mb-2">大神底层训练逻辑与执行铁律（' + escapeHtml(previewPlan.creatorTag || 'B站原版心法') + '）</div>' +
                    '<div class="grid grid-2" style="gap:8px">' +
                      previewPlan.coachPrinciples.map(function (cp) {
                        return '<div style="background:var(--card);border:1px solid var(--card-border);border-radius:8px;padding:8px 10px;">' +
                          '<div class="fs-12 fw-600 text-primary">' + escapeHtml(cp.title) + '</div>' +
                          '<div class="fs-12 text-muted mt-1" style="line-height:1.55;">' + escapeHtml(cp.text) + '</div>' +
                        '</div>';
                      }).join('') +
                    '</div>' +
                  '</div>'
                : '') +

              '<div class="mb-3">' +
                renderContextGlossaryPanel('本方案核心健身名词速查', '与「动作百科」实时同步，点击术语即看通俗解释', getContextGlossaryTermIds('plans', previewPlan, dayObj)) +
              '</div>' +

              // Mon-Sun Tabs
              '<div class="pill-row mb-3">' +
                previewPlan.days.map(function (d, idx) {
                  return '<button type="button" class="pill' + (idx === selectedDayIdx ? ' active' : '') + '" data-plan-day="' + idx + '">' + d.dayName + (d.isRest ? ' (休)' : ' · 练') + '</button>';
                }).join('') +
              '</div>' +

              // Day Detail
              '<div class="card" style="background:var(--secondary);">' +
                '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
                  '<div>' +
                    '<div class="fw-600" style="font-size:15px">' + dayObj.dayName + '：' + escapeHtml(dayObj.title) + '</div>' +
                    '<div class="fs-12 text-muted mt-1">有氧建议：' + escapeHtml(dayObj.cardioTip) + ' · 点击下方热身/拉伸标签可查看详解与B站高赞视频</div>' +
                  '</div>' +
                  '<div class="flex flex-wrap gap-2">' +
                    '<button type="button" class="btn btn-xs btn-secondary" data-toggle-plan-rest="' + previewPlan.id + ':' + selectedDayIdx + '">' + (dayObj.isRest ? '改设为训练日' : '改设为休息日') + '</button>' +
                    (!dayObj.isRest ? '<button type="button" class="btn btn-xs btn-primary" data-start-plan-day="' + previewPlan.id + ':' + selectedDayIdx + '">加载到训练打卡</button>' : '') +
                  '</div>' +
                '</div>' +
                renderMobilityGuidePanel(dayObj) +

                (dayObj.isRest
                  ? '<div class="fs-13 text-muted" style="padding:14px 0;">本日安排为主动恢复休息日。建议保持日常步行、点击上方拉伸/泡沫轴详解进行放松并保证优质睡眠；如精力充沛也可点击「改设为训练日」自行添加动作。</div>'
                  : '<div class="table-wrap mt-3" style="background:var(--card);border-radius:8px;border:1px solid var(--card-border);">' +
                      '<table><thead><tr><th>动作名称与技术要点</th><th>目标肌群</th><th>组数 × 次数</th><th>RPE <button type="button" class="term-help-btn" data-open-term="rpe" title="查看 RPE 强度说明">?</button></th><th>组间休 <button type="button" class="term-help-btn" data-open-term="rest_interval" title="查看组间休息说明">?</button></th><th>操作</th></tr></thead><tbody>' +
                      (dayObj.exercises.length === 0
                        ? '<tr><td colspan="6" class="text-muted" style="text-align:center;">今日尚未添加动作，请在下方添加</td></tr>'
                        : dayObj.exercises.map(function (item, eIdx) {
                            const ex = EXERCISE_MAP[item.exerciseId];
                            if (!ex) return '';
                            return '<tr>' +
                              '<td>' +
                                '<button type="button" class="btn btn-xs btn-secondary" data-open-ex="' + ex.id + '">' + escapeHtml(ex.name) + '</button>' +
                                (item.note ? '<div class="fs-12 text-muted mt-1" style="line-height:1.45;">要点：' + escapeHtml(item.note) + '</div>' : '') +
                              '</td>' +
                              '<td><span class="badge">' + MUSCLE_LABELS[ex.muscle] + '</span></td>' +
                              '<td class="tabular">' + item.sets + ' 组 × ' + escapeHtml(item.reps) + '</td>' +
                              '<td class="tabular">' + (item.rpe || 8) + '</td>' +
                              '<td class="tabular">' + (item.restSec || 60) + 's</td>' +
                              '<td><button type="button" class="btn btn-xs btn-danger" data-remove-plan-ex="' + previewPlan.id + ':' + selectedDayIdx + ':' + eIdx + '">移除</button></td>' +
                            '</tr>';
                          }).join('')) +
                      '</tbody></table></div>' +
                    '<div class="flex flex-wrap items-center gap-2 mt-3">' +
                      '<select id="plan-add-ex-select" class="select" style="max-width:280px;">' +
                        EXERCISES.map(function (ex) {
                          return '<option value="' + ex.id + '">[' + MUSCLE_LABELS[ex.muscle] + '] ' + escapeHtml(ex.name) + '</option>';
                        }).join('') +
                      '</select>' +
                      '<button type="button" class="btn btn-sm btn-secondary" data-add-plan-ex="' + previewPlan.id + ':' + selectedDayIdx + '">+ 添加动作到该日</button>' +
                    '</div>'
                ) +
              '</div>' +
            '</div>' +
            (PRO.computeMesocycleStatus && PRO.renderMesocycleCardHtml
              ? PRO.renderMesocycleCardHtml(PRO.computeMesocycleStatus(buildInsightsContext()), appState.mesocycle)
              : '') +
          '</div>'
        );
      }

      function renderGlossaryResultsHtml() {
        const gf = uiState.glossaryFilters || { category: 'all', search: '' };
        const filteredTerms = filterGlossaryTerms(gf);
        return (
          '<div class="fs-12 text-muted">共匹配 <strong>' + filteredTerms.length + '</strong> 个名词 · 在「方案推荐」与「训练打卡」中点击任意 <span class="badge">术语 ?</span> 标签也可随时弹出对应解释</div>' +
          (filteredTerms.length === 0
            ? '<div class="card text-muted fs-13" style="text-align:center;padding:28px;">没有找到匹配的健身名词，试试清空关键词或切换「全部名词」。</div>'
            : '<div class="grid grid-2" style="gap:12px">' +
                filteredTerms.map(function (g) {
                  return (
                    '<div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">' +
                      '<div>' +
                        '<div class="flex items-start justify-between gap-2">' +
                          '<div>' +
                            '<div class="fw-600" style="font-size:15px">' + escapeHtml(g.term) + '</div>' +
                            '<div class="fs-12 text-muted">' + escapeHtml(g.en) + '</div>' +
                          '</div>' +
                          '<span class="badge badge-primary">' + escapeHtml(GLOSSARY_CAT_LABELS[g.category] || '') + '</span>' +
                        '</div>' +
                        '<div class="mt-2 p-2" style="background:var(--secondary);border-radius:8px;">' +
                          '<div class="fs-12 fw-600 text-primary">一句话秒懂</div>' +
                          '<div class="fs-13 mt-1" style="line-height:1.55;">' + escapeHtml(g.summary) + '</div>' +
                        '</div>' +
                        '<div class="fs-12 text-muted mt-2" style="line-height:1.55;"><strong>工作台应用：</strong>' + escapeHtml(g.inAppUsage) + '</div>' +
                      '</div>' +
                      '<div class="flex flex-wrap items-center justify-between gap-2 pt-2" style="border-top:1px solid var(--card-border);padding-top:10px;">' +
                        '<div class="flex flex-wrap gap-1">' +
                          (g.related || []).slice(0, 2).map(function (rid) {
                            const rg = GLOSSARY_MAP[rid];
                            return rg ? '<button type="button" class="term-chip" data-open-term="' + rg.id + '">' + escapeHtml(rg.abbr) + '</button>' : '';
                          }).join('') +
                        '</div>' +
                        '<button type="button" class="btn btn-xs btn-primary" data-open-term="' + g.id + '">查看详解与避坑 ▸</button>' +
                      '</div>' +
                    '</div>'
                  );
                }).join('') +
              '</div>')
        );
      }

      function renderExerciseListResultsHtml() {
        const f = uiState.exFilters || { muscle: 'all', equipment: 'all', difficulty: 'all', search: '' };
        const filtered = EXERCISES.filter(function (ex) {
          if (f.muscle !== 'all' && ex.muscle !== f.muscle) return false;
          if (f.equipment !== 'all' && ex.equipment !== f.equipment) return false;
          if (f.difficulty !== 'all' && ex.difficulty !== f.difficulty) return false;
          if (f.search) {
            const q = f.search.trim().toLowerCase();
            if (ex.name.toLowerCase().indexOf(q) === -1 && ex.enName.toLowerCase().indexOf(q) === -1) return false;
          }
          return true;
        });
        return (
          '<div class="fs-12 text-muted">共匹配 <strong>' + filtered.length + '</strong> 个动作（含<strong>练前热身与练后拉伸详解</strong>，优先精选<strong>哔哩哔哩高赞优质教学</strong>）</div>' +
          (filtered.length === 0
            ? '<div class="card text-muted fs-13" style="text-align:center;padding:28px;">没有找到匹配的动作，试试清空关键词或放宽上方部位/器械筛选条件。</div>'
            : '<div class="grid grid-2" style="gap:12px">' +
                filtered.map(function (ex) {
                  const vid = ex.video || {};
                  const vidBadge = vid.biliBv
                    ? ('B站高赞 · ' + (vid.biliUp || vid.channel || '精选'))
                    : ('B站优选 · ' + (vid.channel || '高赞教学'));
                  return (
                    '<div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">' +
                      '<div>' +
                        '<div class="flex items-start justify-between gap-2">' +
                          '<div><div class="fw-600" style="font-size:15px">' + escapeHtml(ex.name) + '</div><div class="fs-12 text-muted">' + escapeHtml(ex.enName) + '</div></div>' +
                          '<span class="badge badge-primary">' + MUSCLE_LABELS[ex.muscle] + '</span>' +
                        '</div>' +
                        '<div class="flex flex-wrap gap-1 mt-2">' +
                          '<span class="badge">' + EQUIP_LABELS[ex.equipment] + '</span>' +
                          '<span class="badge">' + DIFF_LABELS[ex.difficulty] + '</span>' +
                          '<span class="badge tabular">' + ex.defaultSets + '×' + ex.defaultReps + '</span>' +
                          '<span class="badge badge-primary">' + escapeHtml(vidBadge) + '</span>' +
                        '</div>' +
                        '<div class="fs-12 text-muted mt-2">' + escapeHtml(ex.steps[0]) + '</div>' +
                      '</div>' +
                      '<div class="flex justify-between gap-2 pt-2" style="border-top:1px solid var(--card-border);padding-top:10px;">' +
                        '<button type="button" class="btn btn-xs btn-secondary" data-open-ex="' + ex.id + '">动作详解与B站视频</button>' +
                        '<button type="button" class="btn btn-xs btn-primary" data-add-ex-workout="' + ex.id + '">+ 加入训练</button>' +
                      '</div>' +
                    '</div>'
                  );
                }).join('') +
              '</div>')
        );
      }

      function renderExercises() {
        const weeklyVol = getWeeklyMuscleVolume();
        const viewMode = uiState.exViewMode || 'exercises';
        const f = uiState.exFilters;
        const gf = uiState.glossaryFilters || { category: 'all', search: '' };

        const modeBarHtml =
          '<div class="card" style="padding:12px 16px;">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<div class="flex flex-wrap items-center gap-2">' +
                '<button type="button" class="btn btn-sm ' + (viewMode === 'exercises' ? 'btn-primary' : 'btn-secondary') + '" data-ex-view="exercises">动作百科库 (' + EXERCISES.length + '个)</button>' +
                '<button type="button" class="btn btn-sm ' + (viewMode === 'glossary' ? 'btn-primary' : 'btn-secondary') + '" data-ex-view="glossary">健身名词解释 (' + FITNESS_GLOSSARY.length + '项)</button>' +
                '<span class="fs-12 text-muted">所有名词解释已同步联动至「方案推荐」与「训练打卡」</span>' +
              '</div>' +
              (viewMode === 'exercises'
                ? '<div class="flex flex-wrap items-center gap-1">' +
                    '<span class="fs-12 text-muted">高频速查：</span>' +
                    ['rpe', 'one_rm', 'progressive_overload', 'eccentric_concentric', 'split_training'].map(function (tid) {
                      const g = GLOSSARY_MAP[tid];
                      return g ? '<button type="button" class="term-chip" data-open-term="' + g.id + '">' + escapeHtml(g.abbr) + ' <span class="text-primary">?</span></button>' : '';
                    }).join('') +
                  '</div>'
                : '<span class="badge badge-primary">四大专题 · 零门槛通俗讲解 + 避坑</span>') +
            '</div>' +
          '</div>';

        if (viewMode === 'glossary') {
          return (
            '<div class="space-y-4">' +
              modeBarHtml +
              '<div class="card">' +
                '<div class="card-header">' +
                  '<div>' +
                    '<h3 class="card-title">健身专业名词通俗词典</h3>' +
                    '<p class="card-sub">彻底搞懂 RPE、1RM、训练容量、离心向心、渐进超负荷、分化训练与增肌减脂核心术语，点击任意卡片查看完整用法与误区避坑</p>' +
                  '</div>' +
                  '<span class="badge tabular">已收录 ' + FITNESS_GLOSSARY.length + ' 项</span>' +
                '</div>' +
                '<div class="grid grid-2" style="gap:10px;align-items:end;">' +
                  '<div class="form-group">' +
                    '<label class="form-label" for="glossary-search">搜索健身名词（中英文 / 缩写 / 关键词）</label>' +
                    '<input id="glossary-search" type="search" placeholder="如：RPE、1RM、离心、力竭、分化、TDEE、酸痛..." class="input" value="' + escapeHtml(gf.search || '') + '"/>' +
                  '</div>' +
                  '<div class="form-group">' +
                    '<label class="form-label">按专题分类筛选</label>' +
                    '<div class="pill-row">' +
                      Object.keys(GLOSSARY_CAT_LABELS).map(function (ck) {
                        const cnt = ck === 'all'
                          ? FITNESS_GLOSSARY.length
                          : FITNESS_GLOSSARY.filter(function (x) { return x.category === ck; }).length;
                        return '<button type="button" class="pill' + ((gf.category || 'all') === ck ? ' active' : '') + '" data-glossary-cat="' + ck + '">' + GLOSSARY_CAT_LABELS[ck] + ' (' + cnt + ')</button>';
                      }).join('') +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<div id="glossary-results-slot" class="space-y-3">' + renderGlossaryResultsHtml() + '</div>' +
            '</div>'
          );
        }

        return (
          '<div class="space-y-4">' +
            modeBarHtml +
            '<div class="split-sidebar">' +
              // Left: Interactive Muscle Map & Weekly Volume
              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">肌群刺激热力图与快速筛选</h3><p class="card-sub">统计近 7 天已完成有效训练组数</p></div>' +
                  (f.muscle !== 'all' ? '<button type="button" class="btn btn-xs btn-secondary" data-muscle-pick="all">显示全部</button>' : '') +
                '</div>' +
                renderMuscleMapSvg(weeklyVol, f.muscle) +
                '<div class="flex flex-wrap gap-2 fs-12 text-muted mt-2" style="justify-content:center;">' +
                  '<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--secondary);border:1px solid var(--border)"></i> 0组 未练</span>' +
                  '<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--chart-4)"></i> 1-5组 偏低</span>' +
                  '<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--primary)"></i> 6-14组 理想</span>' +
                  '<span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--warning)"></i> 15+组 需恢复</span>' +
                '</div>' +
                '<div class="grid grid-2 mt-3" style="gap:6px">' +
                  Object.keys(MUSCLE_LABELS).map(function (mKey) {
                    const active = f.muscle === mKey;
                    const isMob = mKey === 'warmup' || mKey === 'stretch';
                    const rightTxt = isMob
                      ? (EXERCISES.filter(function (x) { return x.muscle === mKey; }).length + '动作')
                      : ((weeklyVol[mKey] || 0) + '组');
                    return '<button type="button" class="pill' + (active ? ' active' : '') + '" data-muscle-pick="' + mKey + '" style="display:flex;justify-content:space-between;">' +
                      '<span>' + MUSCLE_LABELS[mKey] + '</span><span class="tabular">' + rightTxt + '</span></button>';
                  }).join('') +
                '</div>' +
              '</div>' +

              // Right: Filters + Cards
              '<div class="space-y-3">' +
                '<div class="card">' +
                  '<div class="grid grid-3" style="gap:10px">' +
                    '<div class="form-group"><label class="form-label" for="ex-search">搜索动作（中/英文）</label><input id="ex-search" type="search" placeholder="如：热身、拉伸、卧推、深蹲..." class="input" value="' + escapeHtml(f.search) + '"/></div>' +
                    '<div class="form-group"><label class="form-label" for="ex-equip">器械筛选</label>' +
                      '<select id="ex-equip" class="select">' +
                        '<option value="all">全部器械</option>' +
                        Object.keys(EQUIP_LABELS).map(function (k) {
                          return '<option value="' + k + '"' + (f.equipment === k ? ' selected' : '') + '>' + EQUIP_LABELS[k] + '</option>';
                        }).join('') +
                      '</select></div>' +
                    '<div class="form-group"><label class="form-label" for="ex-diff">难度筛选</label>' +
                      '<select id="ex-diff" class="select">' +
                        '<option value="all">全部难度</option>' +
                        Object.keys(DIFF_LABELS).map(function (k) {
                          return '<option value="' + k + '"' + (f.difficulty === k ? ' selected' : '') + '>' + DIFF_LABELS[k] + '</option>';
                        }).join('') +
                      '</select></div>' +
                  '</div>' +
                '</div>' +
                '<div id="ex-results-slot" class="space-y-3">' + renderExerciseListResultsHtml() + '</div>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }

      function renderCardioCheckinCard() {
        if (INSIGHTS.ensureExtendedState) INSIGHTS.ensureExtendedState(appState);
        const d = uiState.cardioDraft || { category: 'ball', sportId: 'air_volleyball', intensity: 'moderate', minutes: 60, date: getLocalDateStr(), distanceKm: '', avgHr: '', note: '', customName: '', customMet: 5.5 };
        const meta = getCardioDraftMeta();
        const wk = getWeeklyCardioSummary();
        const goalMin = Math.max(30, Number(appState.cardioWeeklyGoalMin) || 150);
        const trend = INSIGHTS.renderCardioTrendSvg
          ? INSIGHTS.renderCardioTrendSvg(appState.workouts, goalMin, { getLocalDateStr: getLocalDateStr, addDaysStr: addDaysStr, getWeekdayIndex: getWeekdayIndex })
          : { svg: '', distHtml: '', thisWeekMin: wk.totalMin, weeks: [] };
        const goalPct = Math.min(100, Math.round((trend.thisWeekMin / goalMin) * 100));
        const intKey = d.intensity || 'moderate';
        const intObj = CARDIO_INTENSITIES[intKey] || CARDIO_INTENSITIES.moderate;
        const quickMins = [20, 30, 45, 60, 90, 120];
        const catSports = d.category !== 'custom'
          ? CARDIO_SPORTS.filter(function (sp) { return sp.category === d.category; })
          : [];

        return (
          '<div class="card" id="cardio-checkin-card">' +
            '<div class="card-header">' +
              '<div>' +
                '<h3 class="card-title">有氧 / 球类运动打卡 <button type="button" class="term-help-btn" data-open-term="hiit_met" title="查看 MET 代谢当量与有氧说明">MET ?</button></h3>' +
                '<p class="card-sub">涵盖气排球、羽毛球、篮球、跑步、游泳等 27 种项目 + 自定义 · 按体重与强度自动核算消耗并计入每日热量差</p>' +
              '</div>' +
              '<div class="flex flex-wrap gap-1 items-center">' +
                '<span class="badge badge-primary">近7天有氧：' + wk.sessionsCount + ' 次 · ' + wk.totalMin + ' 分钟 · -' + wk.totalKcal + ' kcal' + (wk.topSportName ? (' · 主项 ' + escapeHtml(wk.topSportName)) : '') + '</span>' +
              '</div>' +
            '</div>' +

            '<div class="card mb-3" style="background:var(--secondary);padding:10px 12px;">' +
              '<div class="flex flex-wrap items-center justify-between gap-2">' +
                '<div class="fs-12 fw-600 tabular">本周累计有氧目标：<span class="text-primary">' + trend.thisWeekMin + ' / ' + goalMin + ' 分钟</span>（' + goalPct + '%）</div>' +
                '<div class="pill-row">' +
                  '<span class="fs-12 text-muted" style="align-self:center;">设周目标：</span>' +
                  [90, 120, 150, 210, 300].map(function (gm) {
                    return '<button type="button" class="pill' + (goalMin === gm ? ' active' : '') + '" data-cardio-goal="' + gm + '">' + gm + '分</button>';
                  }).join('') +
                '</div>' +
              '</div>' +
              '<div class="progress-track mt-2"><div class="progress-fill" style="width:' + goalPct + '%;background:' + (goalPct >= 100 ? 'var(--success)' : 'var(--chart-4)') + ';"></div></div>' +
            '</div>' +

            '<div class="pill-row mb-2">' +
              Object.keys(CARDIO_CATEGORIES).map(function (cat) {
                return '<button type="button" class="pill' + (d.category === cat ? ' active' : '') + '" data-cardio-cat="' + cat + '">' + CARDIO_CATEGORIES[cat] + '</button>';
              }).join('') +
            '</div>' +

            (d.category !== 'custom'
              ? '<div class="flex flex-wrap gap-1 mb-2">' +
                  catSports.map(function (sp) {
                    const isSel = meta.sport && meta.sport.id === sp.id;
                    return '<button type="button" class="btn btn-xs ' + (isSel ? 'btn-primary' : 'btn-secondary') + '" data-pick-cardio-sport="' + sp.id + '">' + sp.icon + ' ' + escapeHtml(sp.name) + ' <span style="opacity:0.8;">(MET ' + sp.met + ')</span></button>';
                  }).join('') +
                '</div>' +
                '<div class="fs-12 text-muted mb-3" style="padding:8px 10px;border-radius:8px;background:var(--secondary);">' +
                  meta.icon + ' <strong>' + escapeHtml(meta.name) + '</strong> · 基准 MET ' + meta.baseMet + ' · ' + escapeHtml(meta.desc) +
                '</div>'
              : '<div class="grid grid-2 mb-3" style="gap:10px;padding:10px;border-radius:8px;background:var(--secondary);">' +
                  '<div class="form-group"><label class="form-label" for="cardio-custom-name">自定义项目名称*</label><input id="cardio-custom-name" type="text" class="input input-sm" placeholder="如：气排球双打对抗、攀岩、太极拳..." value="' + escapeHtml(d.customName || '') + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="cardio-custom-met">代谢当量 MET（1–20）</label><input id="cardio-custom-met" type="number" min="1" max="20" step="0.1" class="input input-sm tabular" value="' + (Number(d.customMet) || 5.5) + '"/></div>' +
                '</div>') +

            '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
              '<div class="pill-row">' +
                Object.keys(CARDIO_INTENSITIES).map(function (ik) {
                  const iv = CARDIO_INTENSITIES[ik];
                  return '<button type="button" class="pill' + (intKey === ik ? ' active' : '') + '" data-cardio-intensity="' + ik + '">' + iv.label + ' (×' + iv.mult + ')</button>';
                }).join('') +
              '</div>' +
              '<div class="flex flex-wrap gap-1 items-center">' +
                '<span class="fs-12 text-muted">常用时长：</span>' +
                quickMins.map(function (m) {
                  return '<button type="button" class="btn btn-xs ' + (Number(d.minutes) === m ? 'btn-primary' : 'btn-secondary') + '" data-cardio-quick-min="' + m + '">' + m + '分</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div class="fs-12 text-muted mb-3">强度说明：' + escapeHtml(intObj.desc) + '</div>' +

            '<div class="grid grid-4 kpi-grid-2" style="gap:10px">' +
              '<div class="form-group"><label class="form-label" for="cardio-date">打卡日期</label><input id="cardio-date" type="date" class="input input-sm tabular" value="' + escapeHtml(d.date || getLocalDateStr()) + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="cardio-minutes">运动时长 (分钟)</label><input id="cardio-minutes" type="number" inputmode="numeric" min="1" max="480" step="5" class="input input-sm tabular" value="' + (Number(d.minutes) || 60) + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="cardio-distance">距离 (km，选填)</label><input id="cardio-distance" type="number" min="0" max="300" step="0.1" placeholder="如 5.2" class="input input-sm tabular" value="' + escapeHtml(d.distanceKm || '') + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="cardio-hr">平均心率 (bpm，选填)</label><input id="cardio-hr" type="number" min="50" max="220" step="1" placeholder="如 138" class="input input-sm tabular" value="' + escapeHtml(d.avgHr || '') + '"/></div>' +
            '</div>' +
            '<div class="form-group mt-2">' +
              '<label class="form-label" for="cardio-note">运动笔记 / 场次备注（选填）</label>' +
              '<input id="cardio-note" type="text" class="input input-sm" placeholder="如：单位球馆打气排球 3 局、状态很轻快..." value="' + escapeHtml(d.note || '') + '"/>' +
            '</div>' +

            '<div class="mt-3 flex flex-wrap items-center justify-between gap-2" style="padding:10px 12px;border-radius:8px;background:var(--secondary);">' +
              '<div class="fs-13 tabular" id="cardio-live-preview">预计消耗：<strong>' + meta.est.kcal + ' kcal</strong>（有效 MET ' + meta.est.effMet + ' · 按体重 ' + meta.est.wt + 'kg × ' + meta.est.minutes + ' 分钟）</div>' +
              '<div class="flex flex-wrap gap-2">' +
                (appState.activeWorkout ? '<button type="button" class="btn btn-sm btn-secondary" id="btn-attach-cardio-to-aw">+ 追加到当前力量训练</button>' : '') +
                '<button type="button" class="btn btn-sm btn-primary" id="btn-save-cardio-checkin">✓ 完成有氧打卡</button>' +
              '</div>' +
            '</div>' +

            '<div class="split-layout mt-3" style="padding-top:12px;border-top:1px solid var(--card-border);">' +
              '<div>' +
                '<div class="fs-12 fw-600 mb-1">近 4 周有氧与球类时长趋势（虚线：周目标 ' + goalMin + ' 分钟）</div>' +
                trend.svg +
              '</div>' +
              '<div>' +
                '<div class="fs-12 fw-600 mb-2">近 28 天有氧/球类项目分布</div>' +
                trend.distHtml +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }

      function computeActiveWorkoutStats(aw) {
        if (!aw) {
          return { doneSetsCount: 0, doneWarmupCount: 0, totalSetsAll: 0, donePct: 0, totalVol: 0, cardioKcal: 0, estKcal: 0, elapsedMin: 0 };
        }
        const exs = aw.exercises || [];
        const doneSetsCount = exs.reduce(function (s, item) {
          return s + (item.sets || []).filter(function (x) { return x.done && x.setType !== 'warmup'; }).length;
        }, 0);
        const doneWarmupCount = exs.reduce(function (s, item) {
          return s + (item.sets || []).filter(function (x) { return x.done && x.setType === 'warmup'; }).length;
        }, 0);
        const totalSetsAll = exs.reduce(function (s, item) {
          return s + (item.sets ? item.sets.filter(function (x) { return x.setType !== 'warmup'; }).length : 0);
        }, 0);
        const donePct = totalSetsAll > 0 ? clamp(Math.round((doneSetsCount / totalSetsAll) * 100), 0, 100) : 0;
        const totalVol = Math.round(exs.reduce(function (s, item) {
          return s + (item.sets || []).reduce(function (ss, st) {
            return (st.done && st.setType !== 'warmup') ? ss + (Number(st.weight) || 0) * (Number(st.reps) || 0) : ss;
          }, 0);
        }, 0));
        const cardioKcal = (aw.cardio || []).reduce(function (s, c) { return s + (Number(c.kcal) || 0); }, 0);
        const strengthKcal = Math.round(doneSetsCount * 11 + totalVol * 0.015);
        const estKcal = strengthKcal + cardioKcal;
        const elapsedMin = Math.max(1, Math.round((Date.now() - (aw.startedAt || Date.now())) / 60000));
        return {
          doneSetsCount: doneSetsCount,
          doneWarmupCount: doneWarmupCount,
          totalSetsAll: totalSetsAll,
          donePct: donePct,
          totalVol: totalVol,
          cardioKcal: cardioKcal,
          estKcal: estKcal,
          elapsedMin: elapsedMin
        };
      }

      function syncActiveWorkoutLiveDOM(exIdx, sIdx) {
        const aw = appState.activeWorkout;
        if (!aw) return;
        const st = computeActiveWorkoutStats(aw);
        if (exIdx >= 0 && sIdx >= 0 && aw.exercises && aw.exercises[exIdx] && aw.exercises[exIdx].sets && aw.exercises[exIdx].sets[sIdx]) {
          const setObj = aw.exercises[exIdx].sets[sIdx];
          const sType = setObj.setType || 'working';
          const show1RM = sType !== 'warmup' && sType !== 'drop';
          const e1rm = show1RM ? CalcEngine.estimate1RM(setObj.weight, setObj.reps).avg : 0;
          const cell = document.querySelector('[data-set-e1rm="' + exIdx + ':' + sIdx + '"]');
          if (cell) cell.textContent = e1rm > 0 ? (e1rm + 'kg') : '--';
        }
        const statsEl = document.getElementById('aw-live-stats');
        if (statsEl) {
          statsEl.innerHTML = '进行中 · 已耗时 ' + st.elapsedMin + ' 分钟 · 有效组 ' + st.doneSetsCount + ' 组' + (st.doneWarmupCount > 0 ? (' (+' + st.doneWarmupCount + '热身)') : '') + ' · 总容量 ' + st.totalVol + ' kg <button type="button" class="term-help-btn" data-open-term="volume" title="查看训练容量说明">?</button> · 估算消耗 ' + st.estKcal + ' kcal';
        }
        const progTxt = document.getElementById('aw-progress-text');
        if (progTxt) progTxt.textContent = st.doneSetsCount + ' / ' + st.totalSetsAll + ' 组 (' + st.donePct + '%)';
        const progFill = document.getElementById('aw-progress-fill');
        if (progFill && progFill.style) progFill.style.width = st.donePct + '%';
        const stickySum = document.getElementById('aw-sticky-summary');
        if (stickySum) stickySum.textContent = '有效组 ' + st.doneSetsCount + '/' + st.totalSetsAll + ' · 容量 ' + st.totalVol + 'kg · ' + st.elapsedMin + '分';
      }

      function renderWorkout() {
        if (INSIGHTS.ensureExtendedState) INSIGHTS.ensureExtendedState(appState);
        const aw = appState.activeWorkout;
        const plan = getPlanWithOverrides(appState.activePlanId);
        const todayIdx = getWeekdayIndex(getLocalDateStr());
        const todayPlan = plan.days[todayIdx];
        const injWarnings = INSIGHTS.getWorkoutInjuryWarnings
          ? INSIGHTS.getWorkoutInjuryWarnings(appState.injuryLogs, aw ? aw.exercises : (todayPlan.exercises || []), aw ? aw.cardio : [], EXERCISE_MAP)
          : [];
        const injuryBannerHtml = injWarnings.length === 0 ? '' :
          '<div class="notice-banner warning" style="display:flex;flex-direction:column;align-items:stretch;gap:6px;">' +
            '<div class="flex flex-wrap items-center justify-between gap-2">' +
              '<strong>🩹 护关节与伤痛安全提醒（命中 ' + injWarnings.length + ' 处关注部位）</strong>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="insights">管理伤痛日志 →</button>' +
            '</div>' +
            '<div class="space-y-1 fs-12">' +
              injWarnings.map(function (w) {
                return '<div><strong>' + escapeHtml(w.partLabel) + '（' + w.severity + '/10）</strong> · 涉及「' + escapeHtml(w.hitNames.join('、')) + '」：' + escapeHtml(w.cue) + '</div>';
              }).join('') +
            '</div>' +
          '</div>';

        let activeSectionHtml = '';
        if (!aw) {
          activeSectionHtml =
            '<div class="card">' +
              '<div class="card-header">' +
                '<div><h3 class="card-title">开始一次新的训练记录</h3><p class="card-sub">支持力量训练按组打卡、组间倒计时，以及气排球/球类/跑步等独立有氧打卡</p></div>' +
                '<button type="button" class="btn btn-sm btn-secondary" id="btn-open-barbell-tool">🏋️ 杠铃配片/热身</button>' +
              '</div>' +
              '<div class="grid grid-3" style="gap:12px">' +
                '<div class="card" style="background:var(--secondary);">' +
                  '<div class="badge badge-primary">推荐 · 今日方案</div>' +
                  '<div class="fw-600 mt-2" style="font-size:15px">' + todayPlan.dayName + '：' + escapeHtml(todayPlan.title) + '</div>' +
                  '<div class="fs-12 text-muted mt-1">' + (todayPlan.isRest ? '今日计划为休息日，若想加练请选自由训练或下方有氧打卡' : ('包含 ' + todayPlan.exercises.length + ' 个计划动作 · 预估 45-60 分钟 · 加载时自动按体重（' + (Number(appState.profile.weight) || 70) + 'kg）与个人评估计算推荐起始重量')) + '</div>' +
                  '<div class="mt-3"><button type="button" class="btn btn-sm btn-primary" id="btn-load-today-workout"' + (todayPlan.isRest ? ' disabled' : '') + '>一键加载今日方案开始训练</button></div>' +
                '</div>' +
                '<div class="card" style="background:var(--secondary);">' +
                  '<div class="badge">自由模式</div>' +
                  '<div class="fw-600 mt-2" style="font-size:15px">自由编排力量 / 混合训练</div>' +
                  '<div class="fs-12 text-muted mt-1">随时从动作库挑选任意动作，支持自重、哑铃、杠铃、热身拉伸与练后有氧记录</div>' +
                  '<div class="mt-3"><button type="button" class="btn btn-sm btn-secondary" id="btn-start-blank-workout">+ 创建空白训练</button></div>' +
                '</div>' +
                '<div class="card" style="background:var(--secondary);">' +
                  '<div class="badge badge-success">有氧 / 球类</div>' +
                  '<div class="fw-600 mt-2" style="font-size:15px">气排球 / 球类 / 跑步有氧打卡</div>' +
                  '<div class="fs-12 text-muted mt-1">无需先建力量课表，直接按项目、时长与对抗强度完成有氧打卡并计入每日消耗</div>' +
                  '<div class="mt-3"><button type="button" class="btn btn-sm btn-primary" id="btn-jump-cardio-checkin">去有氧打卡 ↓</button></div>' +
                '</div>' +
              '</div>' +
              renderMobilityGuidePanel(todayPlan) +
              '<div class="mt-3">' +
                renderContextGlossaryPanel('训练打卡常用名词速查', '与「动作百科」实时同步，打卡前先搞懂 RPE、1RM 与训练容量', getContextGlossaryTermIds('workout', plan, todayPlan)) +
              '</div>' +
            '</div>';
        } else {
          const wCtx = buildInsightsContext();
          const assessCtx = INSIGHTS.computeAssessmentWeightContext
            ? INSIGHTS.computeAssessmentWeightContext(wCtx)
            : null;
          const mesoStatus = (PRO.computeMesocycleStatus && appState.mesocycle && appState.mesocycle.enabled)
            ? PRO.computeMesocycleStatus(wCtx)
            : null;
          const cyclePhase = (PRO.computeCyclePhase && appState.cycleMode && appState.cycleMode.enabled)
            ? PRO.computeCyclePhase(appState.cycleMode, aw.date || getLocalDateStr())
            : null;
          const awStats = computeActiveWorkoutStats(aw);
          const doneSetsCount = awStats.doneSetsCount;
          const doneWarmupCount = awStats.doneWarmupCount;
          const totalSetsAll = awStats.totalSetsAll;
          const donePct = awStats.donePct;
          const isMob = typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth <= 768;
          const totalVol = awStats.totalVol;
          const estKcal = awStats.estKcal;
          const elapsedMin = awStats.elapsedMin;
          const awMobilityCtx = {
            title: aw.title,
            isRest: false,
            warmup: aw.warmup || todayPlan.warmup,
            stretch: aw.stretch || todayPlan.stretch,
            exercises: aw.exercises
          };

          activeSectionHtml =
            '<div class="card">' +
              '<div class="card-header">' +
                '<div style="flex:1;min-width:200px">' +
                  '<input id="active-workout-title" type="text" class="input fw-600" value="' + escapeHtml(aw.title) + '" style="max-width:340px;"/>' +
                  '<div id="aw-live-stats" class="fs-12 text-muted mt-1 tabular">进行中 · 已耗时 ' + elapsedMin + ' 分钟 · 有效组 ' + doneSetsCount + ' 组' + (doneWarmupCount > 0 ? (' (+' + doneWarmupCount + '热身)') : '') + ' · 总容量 ' + totalVol + ' kg <button type="button" class="term-help-btn" data-open-term="volume" title="查看训练容量说明">?</button> · 估算消耗 ' + estKcal + ' kcal</div>' +
                  (totalSetsAll > 0
                    ? '<div class="mt-2">' +
                        '<div class="flex justify-between fs-12 tabular mb-1"><span class="text-muted">组数完成进度</span><span id="aw-progress-text" class="fw-600 text-primary">' + doneSetsCount + ' / ' + totalSetsAll + ' 组 (' + donePct + '%)</span></div>' +
                        '<div class="progress-track"><div id="aw-progress-fill" class="progress-fill" style="width:' + donePct + '%;background:var(--primary);"></div></div>' +
                      '</div>'
                    : '') +
                '</div>' +
                '<div class="flex flex-wrap items-center gap-2">' +
                  '<button type="button" class="btn btn-sm ' + (uiState.wakeLockWanted ? 'btn-primary' : 'btn-secondary') + '" id="btn-toggle-wakelock">' + (uiState.wakeLockWanted ? '☀️ 屏幕常亮:开' : '🌙 屏幕常亮:关') + '</button>' +
                  '<button type="button" class="btn btn-sm btn-secondary" id="btn-recalc-aw-weights">⚖️ 按体重/评估重算重量</button>' +
                  '<button type="button" class="btn btn-sm btn-secondary" id="btn-open-barbell-tool">🏋️ 杠铃配片/热身</button>' +
                  '<label class="flex items-center gap-1 fs-12" style="cursor:pointer;"><input id="chk-auto-timer" type="checkbox"' + (uiState.timer.autoStartOnSet ? ' checked' : '') + '/> 完成组自动计时</label>' +
                  '<button type="button" class="btn btn-sm btn-danger" id="btn-cancel-workout">放弃</button>' +
                  '<button type="button" class="btn btn-sm btn-primary" id="btn-finish-workout">完成并保存训练</button>' +
                '</div>' +
              '</div>' +
              (assessCtx
                ? '<div class="flex flex-wrap items-center justify-between gap-2 mb-3" style="padding:8px 12px;border-radius:8px;background:var(--secondary);border:1px solid var(--card-border);">' +
                    '<div class="fs-12">⚖️ <strong>智能配重基准：</strong>' + escapeHtml(assessCtx.summaryText) + '（已结合体成分、体态与伤痛风险自动调参）</div>' +
                    '<div class="flex flex-wrap gap-1">' +
                      '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="calculator">改体重/体脂</button>' +
                      '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="plans">改训练经验</button>' +
                    '</div>' +
                  '</div>'
                : '') +
              ((mesoStatus || cyclePhase)
                ? '<div class="flex flex-wrap items-center justify-between gap-2 mb-3" style="padding:8px 12px;border-radius:8px;background:var(--accent);border:1px solid var(--primary);">' +
                    '<div class="fs-12 space-y-1">' +
                      (mesoStatus ? ('<div>' + (mesoStatus.isDeload ? '🛌 <strong>周期减载周已生效：</strong>' : '📅 <strong>大周期第 ' + mesoStatus.currentWeek + '/' + mesoStatus.totalWeeks + ' 周：</strong>') + escapeHtml(mesoStatus.reason) + '</div>') : '') +
                      (cyclePhase ? ('<div>🌸 <strong>生理周期自适应（第 ' + cyclePhase.cycleDay + ' 天 · ' + escapeHtml(cyclePhase.shortLabel) + '）：</strong>' + escapeHtml(cyclePhase.workoutAdvice) + '</div>') : '') +
                    '</div>' +
                    '<div class="flex flex-wrap gap-1">' +
                      (mesoStatus ? '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="plans">调周期</button>' : '') +
                      (cyclePhase ? '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="calculator">调经期设置</button>' : '') +
                    '</div>' +
                  '</div>'
                : '') +
              '<details class="fold-panel mb-3"' + (isMob ? '' : ' open') + '>' +
                '<summary><span>🧘 练前热身拉伸与术语速查（手机端默认折叠，点此展开）</span></summary>' +
                '<div class="fold-panel-body space-y-3">' +
                  '<div>' + renderMobilityGuidePanel(awMobilityCtx) + '</div>' +
                  '<div>' + renderContextGlossaryPanel('训练中名词速查', '点击弹窗随时查阅，不影响当前打卡进度', getContextGlossaryTermIds('workout', plan, todayPlan)) + '</div>' +
                '</div>' +
              '</details>' +

              (aw.exercises.length > 1
                ? '<div class="pill-row aw-jump-strip mb-2" id="aw-jump-strip">' +
                    aw.exercises.map(function (item, exIdx) {
                      const exMeta = EXERCISE_MAP[item.exerciseId];
                      const shortName = (exMeta ? exMeta.name : item.exerciseId).split('（')[0].slice(0, 8);
                      const workSets = (item.sets || []).filter(function (s) { return s.setType !== 'warmup'; });
                      const doneCnt = workSets.filter(function (s) { return s.done; }).length;
                      const workCnt = workSets.length;
                      const allDone = workCnt > 0 && doneCnt === workCnt;
                      return '<button type="button" class="pill' + (allDone ? ' active' : '') + '" data-scroll-aw-ex="' + exIdx + '">' + (exIdx + 1) + '. ' + escapeHtml(shortName) + (allDone ? ' ✅' : (' ' + doneCnt + '/' + workCnt)) + '</button>';
                    }).join('') +
                  '</div>'
                : '') +
              '<div class="space-y-3">' +
                (aw.exercises.length === 0
                  ? '<div class="text-muted fs-13" style="padding:18px;text-align:center;background:var(--secondary);border-radius:8px;">当前训练还没有动作，请在下方选择动作加入。</div>'
                  : aw.exercises.map(function (item, exIdx) {
                      const ex = EXERCISE_MAP[item.exerciseId];
                      if (!ex) return '';
                      const best = getWorkoutBestRecord(item.exerciseId);
                      const lastPerf = PRO.getLastExercisePerformance
                        ? PRO.getLastExercisePerformance(appState.workouts, item.exerciseId, { excludeId: aw.id })
                        : null;
                      const prog = PRO.evaluateDoubleProgression
                        ? PRO.evaluateDoubleProgression(lastPerf, ex, item.targetReps || ex.defaultReps)
                        : { shouldIncrease: false };
                      let workingSeq = 0;
                      return (
                        '<div id="aw-ex-card-' + exIdx + '" class="card" style="background:var(--secondary);padding:12px;">' +
                          '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
                            '<div style="flex:1;min-width:200px;">' +
                              '<button type="button" class="btn btn-xs btn-secondary fw-600" data-open-ex="' + ex.id + '">' + (exIdx + 1) + '. ' + escapeHtml(ex.name) + '</button>' +
                              '<span class="fs-12 text-muted" style="margin-left:8px;">历史最佳：' + escapeHtml(best.bestText) + '</span>' +
                              (lastPerf
                                ? '<div class="ghost-perf-bar">' +
                                    '<span>👻 <strong>上次（' + escapeHtml(lastPerf.date) + '）：</strong>' + escapeHtml(lastPerf.summaryText) + '</span>' +
                                    (prog && prog.shouldIncrease
                                      ? '<button type="button" class="btn btn-xs btn-success-soft" data-apply-prog-weight="' + exIdx + ':' + prog.suggestedWeight + '" title="' + escapeHtml(prog.reason) + '">📈 ' + escapeHtml(prog.badgeText) + '</button>'
                                      : '') +
                                  '</div>'
                                : '') +
                              (item.weightBasis
                                ? '<div class="fs-12 text-muted mt-1">⚖️ 推荐配重：' +
                                    (Number(item.recommendedWeight) > 0 ? ('<strong>' + item.recommendedWeight + 'kg</strong>（' + escapeHtml(item.weightUnit || '配重') + ' · ') : '<strong>徒手自重</strong>（') +
                                    escapeHtml(item.weightBasis) + '）' +
                                  '</div>'
                                : '') +
                              ((item.weightModifiers && item.weightModifiers.length > 0)
                                ? '<div class="flex flex-wrap gap-1 mt-1">' +
                                    item.weightModifiers.map(function (mTxt) {
                                      return '<span class="badge badge-warning">' + escapeHtml(mTxt) + '</span>';
                                    }).join('') +
                                  '</div>'
                                : '') +
                              (item.coachCue ? '<div class="fs-12 text-primary mt-1" style="line-height:1.45;">动作要点：' + escapeHtml(item.coachCue) + '</div>' : '') +
                            '</div>' +
                            '<div class="flex flex-wrap gap-1">' +
                              '<button type="button" class="btn btn-xs btn-secondary" data-swap-aw-ex="' + exIdx + '">🔄 换平替</button>' +
                              ((ex.equipment !== 'bodyweight' && ex.equipment !== 'cardio_eq')
                                ? '<button type="button" class="btn btn-xs btn-secondary" data-recalc-ex-weight="' + exIdx + '">重算重量</button>'
                                : '') +
                              ((ex.equipment === 'barbell' || ex.equipment === 'machine' || ex.equipment === 'smith')
                                ? '<button type="button" class="btn btn-xs btn-secondary" data-open-barbell-for="' + exIdx + '">配片/热身</button>'
                                : '') +
                              '<button type="button" class="btn btn-xs btn-secondary" data-move-aw-ex="' + exIdx + ':-1"' + (exIdx === 0 ? ' disabled' : '') + '>上移</button>' +
                              '<button type="button" class="btn btn-xs btn-secondary" data-move-aw-ex="' + exIdx + ':1"' + (exIdx === aw.exercises.length - 1 ? ' disabled' : '') + '>下移</button>' +
                              '<button type="button" class="btn btn-xs btn-danger" data-del-aw-ex="' + exIdx + '">删除</button>' +
                            '</div>' +
                          '</div>' +
                          '<div class="table-wrap" style="background:var(--card);border-radius:8px;border:1px solid var(--card-border);">' +
                            '<table class="workout-sets-table"><thead><tr><th>组 <span class="fs-11 text-muted fw-500">(点切换)</span></th><th>重量 (kg)</th><th>次数</th><th>RPE <button type="button" class="term-help-btn" data-open-term="rpe" title="查看 RPE 强度说明">?</button></th><th class="col-e1rm">预估1RM <button type="button" class="term-help-btn" data-open-term="one_rm" title="查看 1RM 说明">?</button></th><th>完成</th><th></th></tr></thead><tbody>' +
                              item.sets.map(function (st, sIdx) {
                                const sType = st.setType || 'working';
                                if (sType === 'working') workingSeq++;
                                const typeBadgeTxt = sType === 'warmup' ? 'W' : (sType === 'drop' ? 'D' : (sType === 'superset' ? 'S' : String(workingSeq)));
                                const show1RM = sType !== 'warmup' && sType !== 'drop';
                                const e1rm = show1RM ? CalcEngine.estimate1RM(st.weight, st.reps).avg : 0;
                                return '<tr style="' + (st.done ? 'background:var(--accent);' : (sType === 'warmup' ? 'opacity:0.86;' : '')) + '">' +
                                  '<td><button type="button" class="set-type-btn set-type-' + escapeHtml(sType) + '" data-cycle-set-type="' + exIdx + ':' + sIdx + '" title="点击切换组类型：正式组 / 热身组(W) / 递减组(D) / 超级组(S)">' + escapeHtml(typeBadgeTxt) + '</button></td>' +
                                  '<td><input type="number" inputmode="decimal" min="0" step="0.5" class="input input-sm tabular set-num-input" style="width:76px" data-set-field="weight" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '" value="' + st.weight + '"/></td>' +
                                  '<td><input type="number" inputmode="numeric" min="0" step="1" class="input input-sm tabular set-num-input" style="width:66px" data-set-field="reps" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '" value="' + st.reps + '"/></td>' +
                                  '<td><input type="number" inputmode="decimal" min="5" max="10" step="0.5" class="input input-sm tabular set-num-input" style="width:62px" data-set-field="rpe" data-ex-idx="' + exIdx + '" data-set-idx="' + sIdx + '" value="' + (st.rpe || 8) + '"/></td>' +
                                  '<td class="col-e1rm tabular fs-12 text-muted" data-set-e1rm="' + exIdx + ':' + sIdx + '">' + (e1rm > 0 ? e1rm + 'kg' : '--') + '</td>' +
                                  '<td><input type="checkbox" class="set-done-chk" style="width:18px;height:18px;cursor:pointer;" data-toggle-set-done="' + exIdx + ':' + sIdx + '"' + (st.done ? ' checked' : '') + '/></td>' +
                                  '<td><button type="button" class="btn btn-xs btn-secondary" data-del-set="' + exIdx + ':' + sIdx + '">×</button></td>' +
                                '</tr>';
                              }).join('') +
                            '</tbody></table>' +
                          '</div>' +
                          '<div class="mt-2 flex flex-wrap justify-between items-center gap-2">' +
                            '<div class="flex flex-wrap gap-1">' +
                              '<button type="button" class="btn btn-xs btn-secondary" data-add-set="' + exIdx + '">+ 加一组</button>' +
                              '<button type="button" class="btn btn-xs btn-secondary" data-add-warmup-set="' + exIdx + '">+ 热身W</button>' +
                              '<button type="button" class="btn btn-xs btn-secondary" data-add-drop-set="' + exIdx + '">+ 递减D</button>' +
                              ((ex.equipment !== 'bodyweight' && ex.equipment !== 'cardio_eq')
                                ? '<button type="button" class="btn btn-xs btn-secondary" data-step-aw-ex="' + exIdx + ':-1">-步进</button>' +
                                  '<button type="button" class="btn btn-xs btn-secondary" data-step-aw-ex="' + exIdx + ':1">+步进</button>'
                                : '') +
                              (item.sets.length > 1
                                ? '<button type="button" class="btn btn-xs btn-secondary" data-sync-sets-first="' + exIdx + '">同首组</button>'
                                : '') +
                            '</div>' +
                            '<button type="button" class="btn btn-xs btn-secondary" data-start-rest="' + (ex.restSec || 90) + '">开始休息 (' + (ex.restSec || 90) + 's)</button>' +
                          '</div>' +
                        '</div>'
                      );
                    }).join('')) +
              '</div>' +

              // Add exercise & cardio controls
              '<div class="grid grid-2 mt-3" style="gap:12px">' +
                '<div class="card" style="padding:12px;">' +
                  '<div class="fs-12 fw-600 mb-2">添加力量/热身拉伸动作</div>' +
                  '<div class="flex gap-2">' +
                    '<select id="aw-add-ex-select" class="select">' +
                      EXERCISES.filter(function (e) { return e.muscle !== 'cardio'; }).map(function (ex) {
                        return '<option value="' + ex.id + '">[' + MUSCLE_LABELS[ex.muscle] + '] ' + escapeHtml(ex.name) + '</option>';
                      }).join('') +
                    '</select>' +
                    '<button type="button" class="btn btn-sm btn-primary" id="btn-aw-add-ex">+ 添加</button>' +
                  '</div>' +
                '</div>' +
                '<div class="card" style="padding:12px;">' +
                  '<div class="fs-12 fw-600 mb-2">追加有氧 / 球类运动到本次训练 <button type="button" class="term-help-btn" data-open-term="hiit_met" title="查看 MET 代谢当量与有氧说明">MET ?</button></div>' +
                  '<div class="flex flex-wrap gap-2">' +
                    '<select id="aw-cardio-type" class="select" style="flex:1;min-width:140px;">' +
                      buildCardioOptgroupsHtml('air_volleyball') +
                    '</select>' +
                    '<select id="aw-cardio-intensity" class="select" style="width:118px;">' +
                      Object.keys(CARDIO_INTENSITIES).map(function (ik) {
                        return '<option value="' + ik + '"' + (ik === 'moderate' ? ' selected' : '') + '>' + escapeHtml(CARDIO_INTENSITIES[ik].label.split(' ')[0]) + '</option>';
                      }).join('') +
                    '</select>' +
                    '<input id="aw-cardio-min" type="number" min="1" max="360" value="30" class="input tabular" style="width:70px;" aria-label="有氧分钟数"/>' +
                    '<button type="button" class="btn btn-sm btn-secondary" id="btn-aw-add-cardio">+ 记有氧</button>' +
                  '</div>' +
                  ((aw.cardio && aw.cardio.length)
                    ? '<div class="flex flex-wrap gap-1 mt-2">' + aw.cardio.map(function (c, cIdx) {
                        return '<span class="badge badge-primary">' + escapeHtml(c.name) + (c.intensityLabel ? ('(' + escapeHtml(c.intensityLabel.split(' ')[0]) + ')') : '') + ' ' + c.minutes + '分 (-' + c.kcal + ' kcal) <button type="button" data-del-aw-cardio="' + cIdx + '" style="border:none;background:none;cursor:pointer;padding:0 2px;">×</button></span>';
                      }).join('') + '</div>'
                    : '') +
                '</div>' +
              '</div>' +
              '<div class="form-group mt-3">' +
                '<label class="form-label" for="active-workout-note">本次训练笔记 / 体感反馈（保存后自动归档到历史记录）</label>' +
                '<input id="active-workout-note" type="text" class="input input-sm" placeholder="如：今日卧推肩部很稳、最后一组力竭、下次加重 2.5kg..." value="' + escapeHtml(aw.note || '') + '"/>' +
              '</div>' +
            '</div>' +
            '<div class="aw-sticky-bar" id="aw-sticky-bar">' +
              '<div class="fs-12 fw-600 tabular" id="aw-sticky-summary" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">有效组 ' + doneSetsCount + '/' + totalSetsAll + ' · 容量 ' + totalVol + 'kg · ' + elapsedMin + '分</div>' +
              '<div class="flex items-center gap-1" style="flex-shrink:0;">' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-aw-sticky-timer">⏱ 计时</button>' +
                '<button type="button" class="btn btn-xs btn-primary" id="btn-aw-sticky-finish">✓ 完成训练</button>' +
              '</div>' +
            '</div>';
        }

        // Strength curve & history logs
        const historySorted = (appState.workouts || []).slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
        const histFilter = uiState.workoutHistoryFilter || 'all';
        const filteredHistory = historySorted.filter(function (w) {
          if (histFilter === 'all') return true;
          const sc = (w.exercises || []).reduce(function (s, item) {
            return s + (item.sets || []).filter(function (x) { return x.done; }).length;
          }, 0);
          const hc = (w.cardio || []).length > 0 || w.type === 'cardio';
          if (histFilter === 'strength') return sc > 0;
          if (histFilter === 'cardio') return hc;
          return true;
        });

        return (
          '<div class="space-y-4">' +
            injuryBannerHtml +
            activeSectionHtml +
            renderCardioCheckinCard() +
            '<div class="split-layout">' +
              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">动作力量进步曲线</h3><p class="card-sub">青色实线：预估 1RM <button type="button" class="term-help-btn" data-open-term="one_rm" title="查看预估 1RM 说明">?</button> · 蓝色虚线：最大完成重量</p></div>' +
                  '<select id="history-ex-select" class="select" style="max-width:210px;">' +
                    EXERCISES.filter(function (e) { return e.muscle !== 'cardio' && e.muscle !== 'warmup' && e.muscle !== 'stretch'; }).map(function (ex) {
                      return '<option value="' + ex.id + '"' + (uiState.historyExId === ex.id ? ' selected' : '') + '>' + escapeHtml(ex.name) + '</option>';
                    }).join('') +
                  '</select>' +
                '</div>' +
                renderStrengthProgressSvg(appState.workouts, uiState.historyExId) +
              '</div>' +

              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">过往训练档案 (' + filteredHistory.length + ' / ' + historySorted.length + ' 次)</h3><p class="card-sub">完整记录你的力量突破与有氧 / 球类打卡</p></div>' +
                  '<div class="pill-row">' +
                    '<button type="button" class="pill' + (histFilter === 'all' ? ' active' : '') + '" data-workout-hist-filter="all">全部</button>' +
                    '<button type="button" class="pill' + (histFilter === 'strength' ? ' active' : '') + '" data-workout-hist-filter="strength">力量</button>' +
                    '<button type="button" class="pill' + (histFilter === 'cardio' ? ' active' : '') + '" data-workout-hist-filter="cardio">有氧/球类</button>' +
                  '</div>' +
                '</div>' +
                (filteredHistory.length === 0
                  ? '<div class="text-muted fs-13" style="padding:24px 0;text-align:center;">该筛选下暂无已保存训练记录</div>'
                  : '<div class="space-y-2">' +
                      filteredHistory.slice(0, 15).map(function (w) {
                        const setsCount = (w.exercises || []).reduce(function (s, item) {
                          return s + (item.sets || []).filter(function (x) { return x.done; }).length;
                        }, 0);
                        const vol = Math.round((w.exercises || []).reduce(function (s, item) {
                          return s + (item.sets || []).reduce(function (ss, x) { return x.done ? ss + (x.weight || 0) * (x.reps || 0) : ss; }, 0);
                        }, 0));
                        const cardioList = w.cardio || [];
                        const hasCardio = cardioList.length > 0 || w.type === 'cardio';
                        const hasStrength = setsCount > 0;
                        const isCardioOnly = hasCardio && !hasStrength;
                        const typeBadge = isCardioOnly
                          ? '<span class="badge badge-success">有氧/球类</span>'
                          : (hasCardio ? '<span class="badge badge-primary">力量+有氧</span>' : '<span class="badge">力量</span>');
                        const cardioText = cardioList.map(function (c) {
                          const parts = [escapeHtml(c.name)];
                          if (c.intensityLabel) parts.push(escapeHtml(c.intensityLabel.split(' ')[0]));
                          parts.push(c.minutes + '分');
                          if (c.distanceKm) parts.push(c.distanceKm + 'km');
                          if (c.avgHr) parts.push(c.avgHr + 'bpm');
                          return parts.join(' · ');
                        }).join('；');

                        return (
                          '<div class="card" style="padding:10px 12px;background:var(--secondary);">' +
                            '<div class="flex items-center justify-between gap-2">' +
                              '<div style="min-width:0;flex:1">' +
                                '<div class="flex flex-wrap items-center gap-1">' +
                                  typeBadge +
                                  '<span class="fw-600 fs-13">' + escapeHtml(w.title) + '</span>' +
                                '</div>' +
                                (isCardioOnly
                                  ? '<div class="fs-12 text-muted tabular mt-1">' + w.date + ' · ' + (cardioText || (w.durationMin + '分钟')) + ' · -' + w.caloriesBurned + ' kcal</div>'
                                  : '<div class="fs-12 text-muted tabular mt-1">' + w.date + ' · ' + w.durationMin + '分钟 · ' + setsCount + '组 · 容量 ' + vol + 'kg · -' + w.caloriesBurned + ' kcal</div>' +
                                    (cardioList.length ? '<div class="flex flex-wrap gap-1 mt-1">' + cardioList.map(function (c) {
                                      return '<span class="badge badge-success">' + escapeHtml(c.name) + ' ' + c.minutes + '分 (-' + c.kcal + ' kcal)</span>';
                                    }).join('') + '</div>' : '')) +
                                (w.note ? '<div class="fs-12 text-muted mt-1">备注：' + escapeHtml(w.note) + '</div>' : '') +
                              '</div>' +
                              '<div class="flex flex-wrap gap-1" style="flex-shrink:0;">' +
                                '<button type="button" class="btn btn-xs btn-secondary" data-view-workout="' + w.id + '">详情/编辑</button>' +
                                '<button type="button" class="btn btn-xs btn-primary" data-repeat-workout="' + w.id + '">再练一次</button>' +
                                '<button type="button" class="btn btn-xs btn-danger" data-del-workout="' + w.id + '">删除</button>' +
                              '</div>' +
                            '</div>' +
                          '</div>'
                        );
                      }).join('') +
                    '</div>'
                ) +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }

      function renderFoodSearchResultsHtml() {
        const q = (uiState.foodSearch || '').trim();
        const allFoods = getAllFoods();
        const matched = searchFoodsByName(q, 'all');
        const selectedFood = findFoodById(uiState.selectedFoodId);
        const mealKey = uiState.selectedMeal || 'lunch';
        const mealLabel = MEAL_NAMES[mealKey] || '加餐';
        const lookup = uiState.foodNameLookup || { loading: false, query: '', result: null, error: '' };
        const quickKws = ['米饭', '鸡蛋', '鸡胸肉', '拿铁', '煎饼果子', '黄焖鸡', '西瓜', '酸奶', '麻辣烫', '汉堡'];
        const displayFoods = q ? matched : matched.slice(0, 35);

        let html = '';
        if (!q) {
          html += '<div class="mb-2">' +
            '<div class="fs-12 text-muted mb-1">热门搜索词：</div>' +
            '<div class="flex flex-wrap gap-1">' +
              quickKws.map(function (kw) {
                return '<button type="button" class="btn btn-xs btn-secondary" data-food-quick-kw="' + escapeHtml(kw) + '">' + escapeHtml(kw) + '</button>';
              }).join('') +
            '</div>' +
          '</div>';
        }

        html += '<div class="flex items-center justify-between fs-12 text-muted mb-2">' +
          '<span>' + (q
            ? '本地匹配 <strong>' + matched.length + '</strong> 种食物'
            : '推荐常用食物（展示 ' + displayFoods.length + ' / ' + allFoods.length + ' 种，输入词即时匹配）') + '</span>' +
        '</div>';

        html += '<div style="max-height:220px;overflow-y:auto;border:1px solid var(--card-border);border-radius:8px;">';
        if (displayFoods.length === 0) {
          html += '<div class="fs-12 text-muted" style="padding:14px;text-align:center;">内置食物库暂未精准收录「' + escapeHtml(q) + '」，可点击下方按钮查询/估算热量，或切换「✏️ 自定义食物」。</div>';
        } else {
          html += displayFoods.map(function (food) {
            const isSel = selectedFood && selectedFood.id === food.id;
            const catLabel = FOOD_CATEGORIES[food.category] || '自定义';
            const defPortion = (food.portions && food.portions.length) ? food.portions[0] : { label: '100g', grams: 100 };
            return '<div style="display:flex;align-items:center;gap:6px;border-bottom:1px solid var(--card-border);background:' + (isSel ? 'var(--accent)' : 'transparent') + ';">' +
              '<button type="button" data-select-food="' + escapeHtml(food.id) + '" style="flex:1;min-width:0;text-align:left;padding:8px 10px;border:none;cursor:pointer;background:transparent;">' +
                '<div class="fs-13 fw-600" style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;">' +
                  '<span>' + escapeHtml(food.name) + '</span>' +
                  '<span style="font-size:10px;font-weight:500;padding:1px 6px;border-radius:999px;border:1px solid var(--card-border);opacity:0.85;">' + escapeHtml(catLabel) + '</span>' +
                '</div>' +
                '<div class="fs-12 text-muted tabular" style="margin-top:2px;">' + food.kcal + ' kcal/100g · 蛋' + food.p + 'g / 碳' + food.c + 'g / 脂' + food.f + 'g</div>' +
              '</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-quick-log-food="' + escapeHtml(food.id) + '" data-quick-log-grams="' + defPortion.grams + '" style="margin-right:8px;flex-shrink:0;" title="一键按 ' + escapeHtml(defPortion.label) + ' 记录到' + escapeHtml(mealLabel) + '">+ 记1份 (' + escapeHtml(defPortion.label) + ')</button>' +
            '</div>';
          }).join('');
        }
        html += '</div>';

        if (q) {
          html += '<button type="button" class="btn btn-sm btn-secondary mt-2" style="width:100%;" id="btn-lookup-food-name"' + (lookup.loading ? ' disabled' : '') + '>' +
            (lookup.loading ? '⏳ 正在查询/估算「' + escapeHtml(q) + '」热量...' : '🔍 按名称查询「' + escapeHtml(q) + '」热量（AI / 智能估算）') +
          '</button>';
        }

        if (lookup.error) {
          html += '<div class="fs-12 mt-2" style="color:#ef4444;">' + escapeHtml(lookup.error) + '</div>';
        }

        if (lookup.result) {
          const r = lookup.result;
          const g = Math.max(1, Number(r.defaultGrams) || 150);
          const ratio = g / 100;
          const srcLabel = r.source === 'ai' ? 'AI 营养库查询' : '智能菜名营养估算';
          html += '<div class="mt-2" style="border:1px solid var(--card-border);border-radius:8px;padding:10px;background:var(--secondary);">' +
            '<div class="flex items-center justify-between gap-2 mb-2">' +
              '<span class="fs-12 fw-600">' + srcLabel + ' · 可微调后记入</span>' +
              (r.portionHint ? '<span class="fs-12 text-muted">' + escapeHtml(r.portionHint) + '</span>' : '') +
            '</div>' +
            (r.note ? '<div class="fs-12 text-muted mb-2">' + escapeHtml(r.note) + '</div>' : '') +
            '<div class="grid grid-2" style="gap:8px;">' +
              '<div class="form-group"><label class="form-label" for="lookup-name">食物名称</label><input id="lookup-name" type="text" class="input input-sm" value="' + escapeHtml(r.name || q) + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="lookup-grams">食用克数 (g)</label><input id="lookup-grams" type="number" min="1" max="3000" step="5" class="input input-sm tabular" value="' + g + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="lookup-kcal">热量 (kcal/100g)</label><input id="lookup-kcal" type="number" min="0" max="2000" step="1" class="input input-sm tabular" value="' + (Number(r.kcal) || 0) + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="lookup-p">蛋白 (g/100g)</label><input id="lookup-p" type="number" min="0" max="100" step="0.1" class="input input-sm tabular" value="' + (Number(r.p) || 0) + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="lookup-c">碳水 (g/100g)</label><input id="lookup-c" type="number" min="0" max="100" step="0.1" class="input input-sm tabular" value="' + (Number(r.c) || 0) + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="lookup-f">脂肪 (g/100g)</label><input id="lookup-f" type="number" min="0" max="100" step="0.1" class="input input-sm tabular" value="' + (Number(r.f) || 0) + '"/></div>' +
            '</div>' +
            '<div class="fs-12 tabular mt-2" id="lookup-live-total">按 ' + g + 'g 合计：<strong>' + Math.round((Number(r.kcal) || 0) * ratio) + ' kcal</strong> (蛋白 ' + round1((Number(r.p) || 0) * ratio) + 'g / 碳水 ' + round1((Number(r.c) || 0) * ratio) + 'g / 脂肪 ' + round1((Number(r.f) || 0) * ratio) + 'g)</div>' +
            '<button type="button" class="btn btn-sm btn-primary mt-2" style="width:100%;" id="btn-commit-lookup-food">✓ 记录到【' + escapeHtml(mealLabel) + '】并存入我的食物库</button>' +
          '</div>';
        }
        return html;
      }

      function renderNutrition() {
        const dStr = uiState.nutritionDate || getLocalDateStr();
        const isTrainDay = isDayTrainedInPlan(dStr);
        const targets = getEffectiveTargets(dStr);
        const summary = getDayNutritionSummary(dStr);
        const entries = appState.nutritionLogs[dStr] || [];
        const allFoods = getAllFoods();

        const addMode = uiState.foodAddMode || 'search';
        const filteredFoods = addMode === 'category'
          ? searchFoodsByName('', uiState.foodCategory)
          : searchFoodsByName(uiState.foodSearch, 'all');

        const selectedFood = findFoodById(uiState.selectedFoodId) || filteredFoods[0] || allFoods[0];
        const grams = Math.max(1, Number(uiState.selectedFoodGrams) || 100);
        const previewRatio = grams / 100;

        const mealsOrder = ['breakfast', 'lunch', 'dinner', 'snack'];
        const remainCal = targets.targetCalories - summary.kcal;
        const dietRec = getDietPlanRecommendations(dStr);
        const dietPrefs = dietRec.prefs;
        const snackAdv = dietRec.snackAdvice;
        const prof = appState.profile || {};
        const goalLabel = GOAL_PRESETS[prof.goal] ? GOAL_PRESETS[prof.goal].label.split('（')[0] : '综合塑形';
        const genderLabel = prof.gender === 'female' ? '女' : '男';
        const activeDietTpl = appState.activeDietPlanId
          ? MEAL_TEMPLATES.find(function (t) { return t.id === appState.activeDietPlanId; })
          : null;
        const topDietPlans = dietRec.ranked.slice(0, 3);
        const regionOrder = ['northeast', 'northwest', 'north', 'east', 'central', 'southwest', 'south', 'fitness'];
        const isMob = typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth <= 768;

        return (
          '<div class="space-y-4">' +
            // Top Summary & Date Bar
            '<div class="card">' +
              '<div class="flex flex-wrap items-center justify-between gap-3">' +
                '<div class="flex flex-wrap items-center gap-2">' +
                  '<button type="button" class="btn btn-sm btn-secondary" data-nutr-date-delta="-1">前一天</button>' +
                  '<input id="nutr-date-input" type="date" class="input input-sm tabular" style="width:136px;max-width:100%;" value="' + dStr + '"/>' +
                  '<button type="button" class="btn btn-sm btn-secondary" data-nutr-date-delta="1">后一天</button>' +
                  '<span class="badge' + (isTrainDay ? ' badge-primary' : '') + '">' + (isTrainDay ? '训练日配额' : '休息日配额') + '</span>' +
                  (targets.cycleKcalDelta > 0 ? '<span class="badge badge-warning">🌸 ' + escapeHtml(targets.cyclePhaseLabel || '生理期') + ' +' + targets.cycleKcalDelta + ' kcal缓冲</span>' : '') +
                '</div>' +
                '<div class="flex flex-wrap gap-2">' +
                  '<button type="button" class="btn btn-sm btn-primary" id="btn-open-photo-food">拍照识图记一餐</button>' +
                  '<button type="button" class="btn btn-sm btn-secondary" id="btn-open-label-scanner">🏷️ 扫条码/成分表</button>' +
                  '<button type="button" class="btn btn-sm btn-secondary" id="btn-jump-food-adder">+ 极速添食 ↓</button>' +
                  '<button type="button" class="btn btn-sm btn-secondary" id="btn-open-grocery-list">🛒 买菜清单</button>' +
                '</div>' +
              '</div>' +

              '<div class="grid grid-4 kpi-grid-2 mt-3" style="gap:10px">' +
                '<div class="p-2" style="background:var(--secondary);padding:10px 12px;border-radius:8px;">' +
                  '<div class="fs-12 text-muted">已摄入 / 预算</div>' +
                  '<div class="fs-20 fw-700 tabular">' + summary.kcal + ' / ' + targets.targetCalories + ' <span class="fs-12 fw-600">kcal</span></div>' +
                  '<div class="fs-12 tabular ' + (remainCal >= 0 ? 'text-success' : 'text-error') + '">' + (remainCal >= 0 ? '还可摄入 ' + remainCal + ' kcal' : '超出预算 ' + Math.abs(remainCal) + ' kcal') + '</div>' +
                '</div>' +
                '<div class="p-2" style="background:var(--secondary);padding:10px 12px;border-radius:8px;">' +
                  '<div class="fs-12 text-muted">蛋白质</div>' +
                  '<div class="fs-20 fw-700 tabular">' + summary.p + ' / ' + targets.proteinG + 'g</div>' +
                  '<div class="progress-track mt-1"><div class="progress-fill" style="width:' + clamp(Math.round(summary.p / Math.max(1, targets.proteinG) * 100), 0, 100) + '%;background:var(--chart-1)"></div></div>' +
                '</div>' +
                '<div class="p-2" style="background:var(--secondary);padding:10px 12px;border-radius:8px;">' +
                  '<div class="fs-12 text-muted">碳水化合物</div>' +
                  '<div class="fs-20 fw-700 tabular">' + summary.c + ' / ' + targets.carbsG + 'g</div>' +
                  '<div class="progress-track mt-1"><div class="progress-fill" style="width:' + clamp(Math.round(summary.c / Math.max(1, targets.carbsG) * 100), 0, 100) + '%;background:var(--chart-2)"></div></div>' +
                '</div>' +
                '<div class="p-2" style="background:var(--secondary);padding:10px 12px;border-radius:8px;">' +
                  '<div class="fs-12 text-muted">脂肪</div>' +
                  '<div class="fs-20 fw-700 tabular">' + summary.f + ' / ' + targets.fatG + 'g</div>' +
                  '<div class="progress-track mt-1"><div class="progress-fill" style="width:' + clamp(Math.round(summary.f / Math.max(1, targets.fatG) * 100), 0, 100) + '%;background:var(--chart-3)"></div></div>' +
                '</div>' +
              '</div>' +
              (function () {
                const proGap = Math.round(targets.proteinG - summary.p);
                if (proGap < 20) return '';
                const quickCandidates = [
                  { id: 'chicken_breast', grams: 150 },
                  { id: 'whey_protein', grams: 30 },
                  { id: 'boiled_egg', grams: 110 },
                  { id: 'shrimp_peeled', grams: 150 }
                ].filter(function (c) { return Boolean(findFoodById(c.id)); }).slice(0, 3);
                if (!quickCandidates.length) return '';
                return '<div class="nutr-protein-gap-bar" id="nutr-protein-gap-bar">' +
                  '<div class="fs-12">💪 距今日蛋白目标还差 <strong class="text-primary tabular">' + proGap + 'g</strong>，一键补蛋白：</div>' +
                  '<div class="pill-row pill-wrap" style="gap:6px;">' +
                    quickCandidates.map(function (c) {
                      const fd = findFoodById(c.id);
                      const addP = round1((Number(fd.p) || 0) * c.grams / 100);
                      return '<button type="button" class="pill" style="padding:4px 9px;font-size:12px;" data-quick-log-food="' + escapeHtml(fd.id) + '" data-quick-log-grams="' + c.grams + '">+ ' + escapeHtml(fd.name.split('（')[0]) + ' ' + c.grams + 'g (+' + addP + 'g蛋白)</button>';
                    }).join('') +
                  '</div>' +
                '</div>';
              })() +
              '<div class="flex flex-wrap gap-2 mt-2 pt-2" style="border-top:1px solid var(--card-border);">' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-copy-yesterday">复制昨日饮食</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-nhc-guide">卫健委食养指南 &amp; 辨证交换表</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-meal-templates">卫健委四季食谱库 (' + MEAL_TEMPLATES.length + '套)</button>' +
              '</div>' +
            '</div>' +

            // Smart Diet Plan Recommender Card
            '<details class="fold-panel" style="background:var(--card);border-radius:12px;"' + (isMob ? '' : ' open') + '>' +
              '<summary>' +
                '<span>🥗 智能饮食方案推荐' + (topDietPlans[0] ? '（首推：' + escapeHtml(topDietPlans[0].tpl.name.split('（')[0]) + ' · ' + topDietPlans[0].adapted.totals.kcal + ' kcal）' : '') + '</span>' +
              '</summary>' +
              '<div class="fold-panel-body">' +
                '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
                  '<p class="card-sub" style="margin:0;">基于个人身体参数（' + genderLabel + ' · ' + prof.weight + 'kg → ' + prof.targetWeight + 'kg · ' + escapeHtml(goalLabel) + ' · ' + (isTrainDay ? '训练日' : '休息日') + '预算 ' + targets.targetCalories + ' kcal / 蛋白 ' + targets.proteinG + 'g）结合地区口味与加餐策略自动匹配</p>' +
                  '<div class="flex flex-wrap items-center gap-2">' +
                    (activeDietTpl ? '<button type="button" class="btn btn-xs btn-secondary" data-preview-diet-tpl="' + activeDietTpl.id + '">常用方案：' + escapeHtml(activeDietTpl.name.split('（')[0]) + '</button>' : '') +
                    '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="calculator">调整身体参数</button>' +
                  '</div>' +
                '</div>' +

                '<div class="grid grid-4 kpi-grid-2" style="gap:10px">' +
                '<div class="form-group">' +
                  '<label class="form-label" for="diet-region">1. 地区饮食习惯</label>' +
                  '<select id="diet-region" class="select">' +
                    '<option value="auto"' + (dietPrefs.region === 'auto' ? ' selected' : '') + '>智能不限地区（综合推荐）</option>' +
                    regionOrder.map(function (rk) {
                      return '<option value="' + rk + '"' + (dietPrefs.region === rk ? ' selected' : '') + '>' + escapeHtml(REGION_LABELS[rk]) + '</option>';
                    }).join('') +
                  '</select>' +
                '</div>' +
                '<div class="form-group">' +
                  '<label class="form-label" for="diet-flavor">2. 口味与烹饪方式</label>' +
                  '<select id="diet-flavor" class="select">' +
                    Object.keys(DIET_FLAVOR_LABELS).map(function (fk) {
                      return '<option value="' + fk + '"' + (dietPrefs.flavor === fk ? ' selected' : '') + '>' + escapeHtml(DIET_FLAVOR_LABELS[fk]) + '</option>';
                    }).join('') +
                  '</select>' +
                '</div>' +
                '<div class="form-group">' +
                  '<label class="form-label" for="diet-staple">3. 主食偏好</label>' +
                  '<select id="diet-staple" class="select">' +
                    Object.keys(DIET_STAPLE_LABELS).map(function (sk) {
                      return '<option value="' + sk + '"' + (dietPrefs.staple === sk ? ' selected' : '') + '>' + escapeHtml(DIET_STAPLE_LABELS[sk]) + '</option>';
                    }).join('') +
                  '</select>' +
                '</div>' +
                '<div class="form-group">' +
                  '<label class="form-label" for="diet-snack">4. 是否需要加餐</label>' +
                  '<select id="diet-snack" class="select">' +
                    Object.keys(DIET_SNACK_LABELS).map(function (nk) {
                      return '<option value="' + nk + '"' + (dietPrefs.snackMode === nk ? ' selected' : '') + '>' + escapeHtml(DIET_SNACK_LABELS[nk]) + '</option>';
                    }).join('') +
                  '</select>' +
                '</div>' +
              '</div>' +

              // Snack Smart Diagnosis + Calibration Toggle
              '<div class="mt-3" style="background:var(--secondary);border:1px solid var(--card-border);border-radius:10px;padding:10px 12px;">' +
                '<div class="flex flex-wrap items-center justify-between gap-2">' +
                  '<div class="flex flex-wrap items-center gap-2">' +
                    '<span class="badge ' + (snackAdv.needSnack ? 'badge-primary' : 'badge-success') + '">' + escapeHtml(snackAdv.badge) + '</span>' +
                    '<span class="fw-600 fs-13">' + escapeHtml(snackAdv.title) + '</span>' +
                  '</div>' +
                  '<label class="flex items-center gap-2 fs-12" style="cursor:pointer;">' +
                    '<input type="checkbox" id="chk-diet-scale"' + (dietPrefs.scaleToTarget ? ' checked' : '') + '/>' +
                    '<span>按每日预算 (' + targets.targetCalories + ' kcal) 自动校准克重</span>' +
                  '</label>' +
                '</div>' +
                '<div class="fs-12 text-muted mt-1" style="line-height:1.55;">' + escapeHtml(snackAdv.reason) + '</div>' +
              '</div>' +

              // Top 3 Matched Diet Plans
              '<div class="grid grid-3 mt-3" style="gap:12px">' +
                topDietPlans.map(function (item, idx) {
                  const tpl = item.tpl;
                  const ad = item.adapted;
                  const isActive = appState.activeDietPlanId === tpl.id;
                  const mealLines = [
                    { k: 'breakfast', label: '早' },
                    { k: 'lunch', label: '午' },
                    { k: 'dinner', label: '晚' }
                  ];
                  if (ad.hasSnack) mealLines.push({ k: 'snack', label: '加' });

                  return (
                    '<div class="card" style="padding:14px;display:flex;flex-direction:column;justify-content:space-between;' + (idx === 0 || isActive ? 'border-color:var(--primary);' : '') + '">' +
                      '<div>' +
                        '<div class="flex flex-wrap items-center justify-between gap-1">' +
                          '<div class="flex flex-wrap items-center gap-1">' +
                            (idx === 0
                              ? '<span class="badge badge-primary">最推荐 · 匹配度 ' + item.score + '%</span>'
                              : '<span class="badge">匹配度 ' + item.score + '%</span>') +
                            '<span class="badge">' + (ad.hasSnack ? '含加餐' : '纯三餐') + '</span>' +
                          '</div>' +
                          (isActive ? '<span class="badge badge-success">当前常用</span>' : '') +
                        '</div>' +

                        '<div class="fw-600 mt-2" style="font-size:14px;line-height:1.4;">' + escapeHtml(tpl.name) + '</div>' +
                        '<div class="fs-12 text-muted mt-1">' + escapeHtml(tpl.regionLabel || REGION_LABELS[tpl.region] || '') + ' · ' + escapeHtml(item.reasons.length ? item.reasons.join(' · ') : tpl.goalTag) + '</div>' +

                        '<div class="mt-2" style="background:var(--secondary);padding:8px 10px;border-radius:8px;">' +
                          '<div class="flex items-center justify-between gap-1 tabular">' +
                            '<span class="fw-700 text-primary" style="font-size:15px;">' + ad.totals.kcal + ' kcal</span>' +
                            '<span class="fs-12 text-muted">' + (ad.scaled ? '原 ' + ad.origTotals.kcal + ' → 已校准' : '原版配比') + '</span>' +
                          '</div>' +
                          '<div class="fs-12 text-muted tabular mt-1">蛋白 ' + ad.totals.p + 'g · 碳水 ' + ad.totals.c + 'g · 脂肪 ' + ad.totals.f + 'g</div>' +
                          (ad.snackAdjustedNote ? '<div class="fs-12 text-primary mt-1">' + escapeHtml(ad.snackAdjustedNote) + '</div>' : '') +
                        '</div>' +

                        '<div class="space-y-1 mt-2 fs-12" style="line-height:1.45;">' +
                          mealLines.map(function (ml) {
                            const txt = (ad.mealBreakdown[ml.k] && ad.mealBreakdown[ml.k].summary) || (tpl.dishes && tpl.dishes[ml.k]) || '';
                            if (!txt) return '';
                            return '<div class="text-muted"><strong style="color:var(--foreground);">' + ml.label + '：</strong>' + escapeHtml(txt) + '</div>';
                          }).join('') +
                        '</div>' +
                      '</div>' +

                      '<div class="flex flex-wrap gap-2 mt-3" style="padding-top:10px;border-top:1px solid var(--card-border);">' +
                        '<button type="button" class="btn btn-xs btn-secondary" data-preview-diet-tpl="' + tpl.id + '">查看克重明细</button>' +
                        '<button type="button" class="btn btn-xs btn-primary" data-apply-diet-tpl="' + tpl.id + '" data-apply-mode="replace">一键应用今日</button>' +
                        (!isActive ? '<button type="button" class="btn btn-xs btn-ghost" data-activate-diet-tpl="' + tpl.id + '">设为常用</button>' : '') +
                      '</div>' +
                    '</div>'
                  );
                }).join('') +
              '</div>' +

              // Quick NHC 7-region library shortcuts
              '<div class="flex flex-wrap items-center justify-between gap-2 mt-3" style="padding-top:10px;border-top:1px solid var(--card-border);">' +
                '<div class="fs-12 text-muted">国家卫健委 2024 进餐要点：<strong>先蔬菜 → 再肉蛋 → 最后主食</strong> · 限油 &lt;25g / 限盐 &lt;5g · 点击下方直达全部 ' + MEAL_TEMPLATES.length + ' 套地区食谱库：</div>' +
                '<div class="pill-row">' +
                  regionOrder.map(function (rk) {
                    return '<button type="button" class="pill" data-open-recipe-region="' + rk + '">' + REGION_LABELS[rk] + '</button>';
                  }).join('') +
                '</div>' +
              '</div>' +
              '</div>' +
            '</details>' +

            '<div class="split-layout">' +
              // Left: Favorite Meals + 4 Meals Ledger
              '<div class="space-y-3">' +
                (function () {
                  if (INSIGHTS.ensureExtendedState) INSIGHTS.ensureExtendedState(appState);
                  const favs = appState.favoriteMeals || [];
                  const targetMeal = uiState.selectedMeal || 'breakfast';
                  return (
                    '<div class="card" id="fav-meals-card">' +
                      '<div class="card-header">' +
                        '<div>' +
                          '<h3 class="card-title">⭐ 我的常用组合餐</h3>' +
                          '<p class="card-sub">一键填入整套常见搭配；也可在下方任意已记录餐次点「★ 收藏本餐」保存</p>' +
                        '</div>' +
                        '<select id="fav-target-meal-select" class="select" style="width:auto;min-width:96px;padding:4px 8px;font-size:12px;" aria-label="导入目标餐次">' +
                          mealsOrder.map(function (mk) {
                            return '<option value="' + mk + '"' + (mk === targetMeal ? ' selected' : '') + '>' + MEAL_NAMES[mk] + '</option>';
                          }).join('') +
                        '</select>' +
                      '</div>' +
                      (favs.length === 0
                        ? '<div class="fs-12 text-muted">暂无收藏的组合餐，可在下方任意已记录餐次点击「★ 收藏本餐」一键保存！</div>'
                        : '<div class="space-y-2">' +
                            favs.map(function (fav) {
                              let totK = 0, totP = 0;
                              (fav.items || []).forEach(function (it) {
                                const m = getEntryMacros(it);
                                totK += m.kcal;
                                totP += m.p;
                              });
                              return (
                                '<div class="flex flex-wrap items-center justify-between gap-2" style="padding:8px 10px;border-radius:8px;background:var(--secondary);">' +
                                  '<div style="min-width:0;flex:1;">' +
                                    '<div class="fs-13 fw-600">' + escapeHtml(fav.name) + '</div>' +
                                    '<div class="fs-12 text-muted tabular">' + (fav.items || []).length + ' 项食材 · 约 ' + totK + ' kcal · 蛋白 ' + round1(totP) + 'g</div>' +
                                  '</div>' +
                                  '<div class="flex gap-1">' +
                                    '<button type="button" class="btn btn-xs btn-primary" data-apply-fav-meal="' + escapeHtml(fav.id) + '">+ 填入</button>' +
                                    '<button type="button" class="btn btn-xs btn-danger" data-del-fav-meal="' + escapeHtml(fav.id) + '">删</button>' +
                                  '</div>' +
                                '</div>'
                              );
                            }).join('') +
                          '</div>') +
                    '</div>'
                  );
                })() +
                mealsOrder.map(function (mealKey) {
                  const mealEntries = entries.filter(function (e) { return e.meal === mealKey; });
                  let mealKcal = 0, mealP = 0;
                  mealEntries.forEach(function (e) {
                    const m = getEntryMacros(e);
                    mealKcal += m.kcal;
                    mealP += m.p;
                  });
                  return (
                    '<div class="card">' +
                      '<div class="card-header">' +
                        '<div><h3 class="card-title">' + MEAL_NAMES[mealKey] + '</h3><p class="card-sub tabular">' + mealEntries.length + ' 项 · ' + mealKcal + ' kcal · 蛋白 ' + round1(mealP) + 'g</p></div>' +
                        '<div class="flex flex-wrap gap-1">' +
                          (mealEntries.length > 0 ? '<button type="button" class="btn btn-xs btn-secondary" data-save-fav-meal="' + mealKey + '">★ 收藏本餐</button>' : '') +
                          '<button type="button" class="btn btn-xs btn-secondary" data-pick-meal="' + mealKey + '">+ 记到' + MEAL_NAMES[mealKey] + '</button>' +
                        '</div>' +
                      '</div>' +
                      (mealEntries.length === 0
                        ? '<div class="fs-12 text-muted">暂无记录，可从右侧快速添加食物</div>'
                        : '<div class="table-wrap"><table class="meal-ledger-table"><thead><tr><th>食物</th><th>份量</th><th>热量</th><th class="col-macros">P / C / F (g)</th><th></th></tr></thead><tbody>' +
                            mealEntries.map(function (e) {
                              const m = getEntryMacros(e);
                              return '<tr>' +
                                '<td><div>' + escapeHtml(m.name) + '</div><div class="mobile-macro-sub tabular">P ' + m.p + ' · C ' + m.c + ' · F ' + m.f + '</div></td>' +
                                '<td><button type="button" class="btn btn-xs btn-secondary tabular" data-edit-food-entry="' + e.id + '" title="点击修改克重">' + e.grams + 'g ✎</button></td>' +
                                '<td class="tabular fw-600">' + m.kcal + '</td>' +
                                '<td class="col-macros tabular fs-12 text-muted">' + m.p + ' / ' + m.c + ' / ' + m.f + '</td>' +
                                '<td><button type="button" class="btn btn-xs btn-danger" data-del-food-entry="' + e.id + '">删</button></td>' +
                              '</tr>';
                            }).join('') +
                          '</tbody></table></div>'
                      ) +
                    '</div>'
                  );
                }).join('') +
              '</div>' +

              // Right: Fast Food Adder & Custom Food
              '<div class="space-y-3">' +
                '<div class="card" id="food-adder-card">' +
                  '<div class="card-header">' +
                    '<div><h3 class="card-title">极速添食面板</h3><p class="card-sub">内置 ' + FOODS.length + ' 种中式家常、卫健委推荐与常见外食 · 支持按名称搜热量</p></div>' +
                    '<div class="flex flex-wrap gap-1">' +
                      '<button type="button" class="btn btn-xs btn-primary" id="btn-open-photo-food-quick">拍照识图</button>' +
                      '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-custom-food">+ 弹窗建食物</button>' +
                    '</div>' +
                  '</div>' +

                  '<div class="flex flex-wrap items-center justify-between gap-2 mb-2" style="padding:8px 10px;border-radius:8px;background:var(--secondary);">' +
                    '<div class="fs-12 fw-600">当前记入餐次：<span id="food-active-meal-badge">【' + escapeHtml(MEAL_NAMES[uiState.selectedMeal || 'lunch'] || '午餐') + '】</span></div>' +
                    '<select id="food-meal-select" class="select" style="width:auto;min-width:110px;padding:4px 8px;font-size:12px;">' +
                      mealsOrder.map(function (mk) {
                        return '<option value="' + mk + '"' + (uiState.selectedMeal === mk ? ' selected' : '') + '>' + MEAL_NAMES[mk] + '</option>';
                      }).join('') +
                    '</select>' +
                  '</div>' +

                  '<div class="pill-row mb-3">' +
                    '<button type="button" class="pill' + (addMode === 'search' ? ' active' : '') + '" data-food-add-mode="search">🔍 搜索食物名称</button>' +
                    '<button type="button" class="pill' + (addMode === 'category' ? ' active' : '') + '" data-food-add-mode="category">📂 按分类浏览</button>' +
                    '<button type="button" class="pill' + (addMode === 'custom' ? ' active' : '') + '" data-food-add-mode="custom">✏️ 自定义食物</button>' +
                  '</div>' +
                  (function () {
                    const recents = getRecentFrequentFoods(8);
                    if (!recents.length) return '';
                    return (
                      '<div class="mb-2" style="padding:7px 9px;border-radius:8px;background:var(--secondary);">' +
                        '<div class="fs-12 text-muted mb-1">🕒 最近常吃（点击 1 键按上次份量记入当前餐次）</div>' +
                        '<div class="pill-row pill-wrap" style="gap:6px;">' +
                          recents.map(function (r) {
                            return '<button type="button" class="pill" style="padding:4px 9px;font-size:12px;" data-quick-log-food="' + escapeHtml(r.food.id) + '" data-quick-log-grams="' + r.lastGrams + '">+ ' + escapeHtml(r.food.name) + ' · ' + r.lastGrams + 'g</button>';
                          }).join('') +
                        '</div>' +
                      '</div>'
                    );
                  })() +

                  (addMode === 'search'
                    ? '<div class="form-group mb-2">' +
                        '<label class="form-label" for="food-search">搜索食物名称（支持简称、俗称或菜名智能查热量）</label>' +
                        '<div class="flex gap-1 items-center">' +
                          '<input id="food-search" type="search" placeholder="如：米饭、鸡胸肉、拿铁、煎饼果子、沙县、黄焖鸡..." class="input" style="flex:1;" value="' + escapeHtml(uiState.foodSearch) + '"/>' +
                          '<button type="button" class="btn btn-sm btn-secondary" id="btn-clear-food-search" title="清空搜索">清空</button>' +
                        '</div>' +
                      '</div>' +
                      '<div id="food-search-results-slot">' + renderFoodSearchResultsHtml() + '</div>'
                    : addMode === 'category'
                      ? '<div class="pill-row mb-3">' +
                          Object.keys(FOOD_CATEGORIES).map(function (cat) {
                            return '<button type="button" class="pill' + (uiState.foodCategory === cat ? ' active' : '') + '" data-food-cat="' + cat + '">' + FOOD_CATEGORIES[cat] + '</button>';
                          }).join('') +
                        '</div>' +
                        '<div style="max-height:220px;overflow-y:auto;border:1px solid var(--card-border);border-radius:8px;">' +
                          (filteredFoods.length === 0
                            ? '<div class="fs-12 text-muted" style="padding:16px;text-align:center;">该分类下暂无食物</div>'
                            : filteredFoods.map(function (food) {
                                const isSel = selectedFood && selectedFood.id === food.id;
                                const defPortion = (food.portions && food.portions.length) ? food.portions[0] : { label: '100g', grams: 100 };
                                return '<div style="display:flex;align-items:center;gap:6px;border-bottom:1px solid var(--card-border);background:' + (isSel ? 'var(--accent)' : 'transparent') + ';">' +
                                  '<button type="button" data-select-food="' + escapeHtml(food.id) + '" style="flex:1;min-width:0;text-align:left;padding:8px 10px;border:none;cursor:pointer;background:transparent;">' +
                                    '<span class="fs-13 fw-600">' + escapeHtml(food.name) + '</span>' +
                                    '<div class="fs-12 text-muted tabular">' + food.kcal + ' kcal/100g · 蛋' + food.p + 'g / 碳' + food.c + 'g / 脂' + food.f + 'g</div>' +
                                  '</button>' +
                                  '<button type="button" class="btn btn-xs btn-secondary" data-quick-log-food="' + escapeHtml(food.id) + '" data-quick-log-grams="' + defPortion.grams + '" style="margin-right:8px;flex-shrink:0;">+ 记1份</button>' +
                                '</div>';
                              }).join('')) +
                        '</div>'
                      : '<div class="space-y-3" style="padding:12px;border:1px solid var(--card-border);border-radius:8px;background:var(--secondary);">' +
                          '<div class="flex items-center justify-between gap-2">' +
                            '<div class="fs-13 fw-600">自定义食物（可按名称自动填值）</div>' +
                            '<button type="button" class="btn btn-xs btn-secondary" id="btn-inline-cf-estimate">🔍 按名称估算营养</button>' +
                          '</div>' +
                          '<div class="form-group">' +
                            '<label class="form-label" for="cf-inline-name">食物名称*</label>' +
                            '<input id="cf-inline-name" type="text" placeholder="如：全家黑椒鸡肉饭、清炒西兰花..." class="input input-sm" value="' + escapeHtml(uiState.foodSearch || '') + '"/>' +
                          '</div>' +
                          '<div class="grid grid-2" style="gap:8px">' +
                            '<div class="form-group"><label class="form-label" for="cf-inline-grams">本次克数 (g)</label><input id="cf-inline-grams" type="number" min="1" max="3000" step="5" value="150" class="input input-sm tabular"/></div>' +
                            '<div class="form-group"><label class="form-label" for="cf-inline-kcal">热量 (kcal / 100g)*</label><input id="cf-inline-kcal" type="number" min="0" value="160" class="input input-sm tabular"/></div>' +
                            '<div class="form-group"><label class="form-label" for="cf-inline-p">蛋白质 (g / 100g)</label><input id="cf-inline-p" type="number" min="0" step="0.1" value="10" class="input input-sm tabular"/></div>' +
                            '<div class="form-group"><label class="form-label" for="cf-inline-c">碳水 (g / 100g)</label><input id="cf-inline-c" type="number" min="0" step="0.1" value="18" class="input input-sm tabular"/></div>' +
                            '<div class="form-group"><label class="form-label" for="cf-inline-f">脂肪 (g / 100g)</label><input id="cf-inline-f" type="number" min="0" step="0.1" value="5" class="input input-sm tabular"/></div>' +
                            '<div class="form-group"><label class="form-label" for="cf-inline-cat">归类</label>' +
                              '<select id="cf-inline-cat" class="select" style="padding:5px 8px;font-size:12px;">' +
                                Object.keys(FOOD_CATEGORIES).filter(function (c) { return c !== 'all'; }).map(function (c) {
                                  return '<option value="' + c + '"' + (c === 'takeout' ? ' selected' : '') + '>' + FOOD_CATEGORIES[c] + '</option>';
                                }).join('') +
                              '</select>' +
                            '</div>' +
                          '</div>' +
                          '<button type="button" class="btn btn-sm btn-primary" style="width:100%;" id="btn-save-inline-custom-food">+ 保存并记录到【' + escapeHtml(MEAL_NAMES[uiState.selectedMeal || 'lunch'] || '午餐') + '】</button>' +
                        '</div>') +

                  (addMode !== 'custom' && selectedFood
                    ? '<div class="card mt-3" id="selected-food-detail-card" style="background:var(--secondary);padding:12px;">' +
                        '<div class="fw-600 fs-13">已选：' + escapeHtml(selectedFood.name) + '</div>' +
                        '<div class="fs-12 text-muted mt-1 tabular">每 100g：' + selectedFood.kcal + ' kcal · 蛋白 ' + selectedFood.p + 'g · 碳水 ' + selectedFood.c + 'g · 脂肪 ' + selectedFood.f + 'g</div>' +
                        (selectedFood.portions && selectedFood.portions.length
                          ? '<div class="flex flex-wrap gap-1 mt-2">' +
                              selectedFood.portions.map(function (pt) {
                                return '<button type="button" class="btn btn-xs btn-secondary" data-quick-grams="' + pt.grams + '">' + escapeHtml(pt.label) + '</button>';
                              }).join('') +
                            '</div>'
                          : '') +
                        '<div class="form-group mt-2">' +
                          '<label class="form-label" for="food-grams-input">克数 / 毫升（记入 ' + escapeHtml(MEAL_NAMES[uiState.selectedMeal || 'lunch'] || '午餐') + '）</label>' +
                          '<input id="food-grams-input" type="number" inputmode="numeric" min="1" max="3000" step="5" class="input input-sm tabular" value="' + grams + '"/>' +
                        '</div>' +
                        '<div class="flex items-center justify-between mt-3">' +
                          '<div class="fs-12 tabular" id="food-live-preview">预计：<strong>' + Math.round(selectedFood.kcal * previewRatio) + ' kcal</strong> (P ' + round1(selectedFood.p * previewRatio) + 'g / C ' + round1(selectedFood.c * previewRatio) + 'g / F ' + round1(selectedFood.f * previewRatio) + 'g)</div>' +
                          '<button type="button" class="btn btn-sm btn-primary" id="btn-add-food-log">+ 确认记录</button>' +
                        '</div>' +
                      '</div>'
                    : '') +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>'
        );
      }

      function renderSleep() {
        ensureSleepState(appState);
        const prefs = getSleepPrefs();
        const plan = getPlanWithOverrides(appState.activePlanId);
        const rec = computeSleepPlanRecommendation(appState.profile, prefs, appState.sleepLogs, plan);
        const stats = rec.stats;
        const latest = stats.latest;
        const sortedDesc = (appState.sleepLogs || []).slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
        const draft = uiState.sleepDraft || {
          date: getLocalDateStr(),
          bedtime: rec.recommendedBedtime,
          wakeTime: prefs.wakeTarget,
          quality: 4,
          awakenings: 0,
          napMin: 0,
          energy: 4,
          factors: ['good_winddown'],
          note: ''
        };
        const previewHrs = computeSleepDurationHours(draft.bedtime, draft.wakeTime);
        const latestBadgeCls = !latest ? '' : (latest.durationHours >= rec.targetHours - 0.1 ? 'badge-success' : (latest.durationHours >= 6.5 ? 'badge-warning' : 'badge-danger'));
        const latestBadgeTxt = !latest ? '待打卡' : (latest.durationHours >= rec.targetHours - 0.1 ? '已达标' : (latest.durationHours >= 6.5 ? '略不足' : '欠睡'));
        const debtColor = stats.sleepDebt7 < 1.5 ? 'var(--success)' : (stats.sleepDebt7 < 3.5 ? 'var(--warning)' : 'var(--danger)');
        const starsStr = function (n) {
          const v = clamp(Math.round(Number(n) || 0), 1, 5);
          return '★'.repeat(v) + '☆'.repeat(5 - v);
        };

        return (
          '<div class="space-y-4">' +
            // 1. 4 KPI Cards
            '<div class="grid grid-4 kpi-grid-2">' +
              '<div class="card">' +
                '<div class="flex justify-between items-center">' +
                  '<div class="fs-12 text-muted">最近一次睡眠时长</div>' +
                  '<span class="badge ' + latestBadgeCls + '">' + latestBadgeTxt + '</span>' +
                '</div>' +
                '<div class="kpi-value mt-1 tabular">' + (latest ? latest.durationHours + 'h' : '--') + ' <span class="fs-13 text-muted fw-500">/ 目标 ' + rec.targetHours + 'h</span></div>' +
                '<div class="fs-12 text-muted mt-1 tabular">' + (latest ? (latest.date + ' · ' + latest.bedtime + ' → ' + latest.wakeTime + ' · ' + starsStr(latest.quality)) : '完成下方首次打卡即可追踪') + '</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="flex justify-between items-center">' +
                  '<div class="fs-12 text-muted">近 7 日均值 &amp; 睡眠债</div>' +
                  '<span class="badge tabular">达标 ' + stats.targetMetDays7 + '/' + (stats.recentCount7 || 0) + ' 天</span>' +
                '</div>' +
                '<div class="kpi-value mt-1 tabular">' + (stats.count ? stats.avg7 + 'h' : '--') + '</div>' +
                '<div class="fs-12 mt-1 tabular" style="color:' + debtColor + ';font-weight:600;">近 7 天累计睡眠债：' + stats.sleepDebt7 + ' 小时</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="flex justify-between items-center">' +
                  '<div class="fs-12 text-muted">作息规律度评分</div>' +
                  '<span class="badge ' + (stats.regularityScore >= 80 ? 'badge-success' : (stats.regularityScore >= 60 ? 'badge-warning' : 'badge-danger')) + '">' + (stats.count >= 2 ? (stats.regularityScore >= 80 ? '节律稳定' : (stats.regularityScore >= 60 ? '轻度波动' : '作息紊乱')) : '待积累') + '</span>' +
                '</div>' +
                '<div class="kpi-value mt-1 tabular">' + (stats.count ? stats.regularityScore : '--') + ' <span class="fs-13 text-muted fw-500">/ 100</span></div>' +
                '<div class="progress-track mt-2"><div class="progress-fill" style="width:' + (stats.count ? stats.regularityScore : 0) + '%;background:' + (stats.regularityScore >= 80 ? 'var(--success)' : (stats.regularityScore >= 60 ? 'var(--warning)' : 'var(--danger)')) + '"></div></div>' +
                '<div class="fs-12 text-muted mt-1">平均质量 ' + (stats.count ? stats.avgQuality7 + '/5' : '--') + ' · 晨起精力 ' + (stats.count ? stats.avgEnergy7 + '/5' : '--') + '</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="flex justify-between items-center">' +
                  '<div class="fs-12 text-muted">今夜推荐就寝时间</div>' +
                  '<span class="badge badge-primary">起床 ' + escapeHtml(prefs.wakeTarget) + '</span>' +
                '</div>' +
                '<div class="kpi-value mt-1 tabular" style="color:var(--primary)">' + rec.recommendedBedtime + '</div>' +
                '<div class="fs-12 text-muted mt-1">咖啡因截止 ' + rec.caffeineCutoff + ' · 降速仪式 ' + rec.winddownStart + '</div>' +
              '</div>' +
            '</div>' +

            // 2. Sleep Check-in Form + 14-Day Chart
            '<div class="split-layout">' +
              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">每日睡眠记录打卡</h3><p class="card-sub">支持跨午夜自动计算时长，保存后自动同步到总览仪表盘与云端</p></div>' +
                  '<div class="flex flex-wrap items-center gap-1">' +
                    '<span class="badge badge-primary tabular" id="sleep-duration-preview">预计睡眠 ' + previewHrs + ' 小时</span>' +
                    '<button type="button" class="btn btn-xs btn-secondary" id="btn-open-health-import">⌚ 导入手表 CSV</button>' +
                  '</div>' +
                '</div>' +
                '<div class="grid grid-3" style="gap:10px">' +
                  '<div class="form-group"><label class="form-label" for="sleep-date">醒来日期</label><input id="sleep-date" type="date" class="input tabular" value="' + escapeHtml(draft.date) + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="sleep-bedtime">昨晚入睡时间</label><input id="sleep-bedtime" type="time" class="input tabular" value="' + escapeHtml(draft.bedtime) + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="sleep-waketime">今早起床时间</label><input id="sleep-waketime" type="time" class="input tabular" value="' + escapeHtml(draft.wakeTime) + '"/></div>' +
                '</div>' +
                '<div class="grid grid-4 kpi-grid-2 mt-2" style="gap:10px">' +
                  '<div class="form-group"><label class="form-label" for="sleep-quality">睡眠质量</label>' +
                    '<select id="sleep-quality" class="select">' +
                      '<option value="5"' + (Number(draft.quality) === 5 ? ' selected' : '') + '>5★ 深度好眠</option>' +
                      '<option value="4"' + (Number(draft.quality) === 4 ? ' selected' : '') + '>4★ 睡得不错</option>' +
                      '<option value="3"' + (Number(draft.quality) === 3 ? ' selected' : '') + '>3★ 一般/略浅</option>' +
                      '<option value="2"' + (Number(draft.quality) === 2 ? ' selected' : '') + '>2★ 多梦易醒</option>' +
                      '<option value="1"' + (Number(draft.quality) === 1 ? ' selected' : '') + '>1★ 严重失眠</option>' +
                    '</select></div>' +
                  '<div class="form-group"><label class="form-label" for="sleep-energy">晨起精力</label>' +
                    '<select id="sleep-energy" class="select">' +
                      '<option value="5"' + (Number(draft.energy) === 5 ? ' selected' : '') + '>5 精力爆棚</option>' +
                      '<option value="4"' + (Number(draft.energy) === 4 ? ' selected' : '') + '>4 清醒稳定</option>' +
                      '<option value="3"' + (Number(draft.energy) === 3 ? ' selected' : '') + '>3 略有困意</option>' +
                      '<option value="2"' + (Number(draft.energy) === 2 ? ' selected' : '') + '>2 明显乏力</option>' +
                      '<option value="1"' + (Number(draft.energy) === 1 ? ' selected' : '') + '>1 极度疲惫</option>' +
                    '</select></div>' +
                  '<div class="form-group"><label class="form-label" for="sleep-awakenings">夜醒次数</label><input id="sleep-awakenings" type="number" min="0" max="15" step="1" class="input tabular" value="' + (Number(draft.awakenings) || 0) + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="sleep-nap">白天午休(分)</label><input id="sleep-nap" type="number" min="0" max="240" step="5" class="input tabular" value="' + (Number(draft.napMin) || 0) + '"/></div>' +
                '</div>' +
                '<div class="mt-3">' +
                  '<div class="form-label mb-1">昨晚影响因素标签（多选，用于分析拖累睡眠的元凶）</div>' +
                  '<div class="flex flex-wrap gap-1">' +
                    Object.keys(SLEEP_FACTOR_LABELS).map(function (fk) {
                      const f = SLEEP_FACTOR_LABELS[fk];
                      const active = (draft.factors || []).indexOf(fk) >= 0;
                      const btnCls = active ? (f.type === 'pos' ? 'btn-primary' : 'btn-danger') : 'btn-secondary';
                      return '<button type="button" class="btn btn-xs ' + btnCls + '" data-toggle-sleep-factor="' + fk + '">' + (active ? '✓ ' : '') + escapeHtml(f.label) + '</button>';
                    }).join('') +
                  '</div>' +
                '</div>' +
                '<div class="flex flex-wrap items-end justify-between gap-2 mt-3">' +
                  '<div class="form-group" style="flex:1;min-width:200px;"><label class="form-label" for="sleep-note">睡眠备注（如练腿后酸痛、睡前喝奶、换枕头等）</label><input id="sleep-note" type="text" placeholder="选填..." class="input" value="' + escapeHtml(draft.note || '') + '"/></div>' +
                  '<button type="button" class="btn btn-primary" id="btn-save-sleep-log">保存今日睡眠记录</button>' +
                '</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">近 14 天睡眠时长趋势</h3><p class="card-sub">绿柱：达标 · 橙柱：略不足(6.5h+) · 红柱：欠睡(&lt;6.5h) · 虚线：个人目标 ' + rec.targetHours + 'h</p></div>' +
                '</div>' +
                renderSleepChartSvg(appState.sleepLogs, rec.targetHours) +
                '<div class="mt-3 space-y-1 fs-12" style="background:var(--secondary);border:1px solid var(--card-border);border-radius:10px;padding:10px 12px;">' +
                  '<div class="fw-600 fs-13 mb-1">恢复状态与运动营养洞察</div>' +
                  rec.recoveryTips.map(function (tip) {
                    return '<div style="line-height:1.55;">' + escapeHtml(tip) + '</div>';
                  }).join('') +
                '</div>' +
              '</div>' +
            '</div>' +

            // 3. Personalized Sleep Plan Recommender
            '<div class="card">' +
              '<div class="card-header">' +
                '<div>' +
                  '<h3 class="card-title">专属睡眠计划与昼夜节律推荐</h3>' +
                  '<p class="card-sub">联动你当前的「' + escapeHtml((GOAL_PRESETS[appState.profile.goal] && GOAL_PRESETS[appState.profile.goal].label.split(' ')[0]) || '健身目标') + '」与「' + escapeHtml(plan.name.split('·')[0].trim()) + '（周 ' + (plan.daysPerWeek || 4) + ' 练）」自动计算</p>' +
                '</div>' +
                '<span class="badge badge-primary tabular">推荐每日 ' + rec.targetHours + ' 小时</span>' +
              '</div>' +

              // Preferences Selector Row
              '<div class="grid grid-5" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;padding:12px;background:var(--secondary);border:1px solid var(--card-border);border-radius:10px;">' +
                '<div class="form-group"><label class="form-label" for="sleep-pref-wake">目标起床时间</label><input id="sleep-pref-wake" type="time" class="input input-sm tabular" value="' + escapeHtml(prefs.wakeTarget) + '"/></div>' +
                '<div class="form-group"><label class="form-label" for="sleep-pref-chrono">个人节律类型</label>' +
                  '<select id="sleep-pref-chrono" class="select input-sm">' +
                    Object.keys(SLEEP_CHRONOTYPES).map(function (k) {
                      return '<option value="' + k + '"' + (prefs.chronotype === k ? ' selected' : '') + '>' + escapeHtml(SLEEP_CHRONOTYPES[k].label) + '</option>';
                    }).join('') +
                  '</select></div>' +
                '<div class="form-group"><label class="form-label" for="sleep-pref-workout">常规训练时段</label>' +
                  '<select id="sleep-pref-workout" class="select input-sm">' +
                    Object.keys(SLEEP_WORKOUT_SLOTS).map(function (k) {
                      return '<option value="' + k + '"' + (prefs.workoutSlot === k ? ' selected' : '') + '>' + escapeHtml(SLEEP_WORKOUT_SLOTS[k].label) + '</option>';
                    }).join('') +
                  '</select></div>' +
                '<div class="form-group"><label class="form-label" for="sleep-pref-caffeine">咖啡因/氮泵习惯</label>' +
                  '<select id="sleep-pref-caffeine" class="select input-sm">' +
                    Object.keys(SLEEP_CAFFEINE_LEVELS).map(function (k) {
                      return '<option value="' + k + '"' + (prefs.caffeineHabit === k ? ' selected' : '') + '>' + escapeHtml(SLEEP_CAFFEINE_LEVELS[k].label) + '</option>';
                    }).join('') +
                  '</select></div>' +
                '<div class="form-group"><label class="form-label" for="sleep-pref-issue">主要睡眠困扰</label>' +
                  '<select id="sleep-pref-issue" class="select input-sm">' +
                    Object.keys(SLEEP_ISSUES).map(function (k) {
                      return '<option value="' + k + '"' + (prefs.issue === k ? ' selected' : '') + '>' + escapeHtml(SLEEP_ISSUES[k].label) + '</option>';
                    }).join('') +
                  '</select></div>' +
              '</div>' +

              // Rationale strip
              '<div class="mt-3 fs-12 text-muted" style="line-height:1.6;">' +
                '<strong style="color:var(--foreground);">为何推荐每日 ' + rec.targetHours + ' 小时：</strong>' +
                rec.targetReasons.map(escapeHtml).join('；') + '。' +
              '</div>' +

              // 3 Cycle Window Cards
              '<div class="grid grid-3 mt-3">' +
                rec.cycleWindows.map(function (cw) {
                  const isMain = cw.tier === 'recommended';
                  return (
                    '<div style="border:' + (isMain ? '2px solid var(--primary)' : '1px solid var(--card-border)') + ';border-radius:10px;padding:12px;background:' + (isMain ? 'var(--secondary)' : 'var(--card)') + ';">' +
                      '<div class="flex items-center justify-between gap-2">' +
                        '<div class="fw-700 fs-13">' + escapeHtml(cw.title) + '</div>' +
                        '<span class="badge ' + (isMain ? 'badge-primary' : (cw.tier === 'deep' ? 'badge-success' : 'badge-warning')) + '">' + escapeHtml(cw.badge) + '</span>' +
                      '</div>' +
                      '<div class="flex items-baseline justify-between mt-2">' +
                        '<div class="tabular fw-700" style="font-size:22px;color:' + (isMain ? 'var(--primary)' : 'var(--foreground)') + ';">' + cw.bedtime + ' <span class="fs-12 fw-500 text-muted">→ ' + escapeHtml(prefs.wakeTarget) + '</span></div>' +
                        '<button type="button" class="btn btn-xs btn-secondary" data-apply-sleep-window="' + cw.bedtime + '|' + escapeHtml(prefs.wakeTarget) + '">填入打卡</button>' +
                      '</div>' +
                      '<div class="fs-12 text-muted mt-1" style="line-height:1.5;">' + escapeHtml(cw.desc) + '</div>' +
                    '</div>'
                  );
                }).join('') +
              '</div>' +

              // Timeline + Issue-Specific Intervention
              '<div class="split-layout mt-4">' +
                '<div>' +
                  '<div class="fw-700 fs-14 mb-2">专属全天作息时间表（基于起床 ' + escapeHtml(prefs.wakeTarget) + ' 倒推）</div>' +
                  '<div class="space-y-2">' +
                    rec.timeline.map(function (step) {
                      return (
                        '<div style="display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border:1px solid var(--card-border);border-radius:10px;background:var(--card);">' +
                          '<div class="tabular fw-700 fs-12" style="min-width:96px;color:var(--primary);padding-top:1px;">' + escapeHtml(step.time) + '</div>' +
                          '<div style="flex:1;">' +
                            '<div class="flex flex-wrap items-center gap-2"><span class="fw-600 fs-13">' + escapeHtml(step.title) + '</span><span class="badge fs-12">' + escapeHtml(step.tag) + '</span></div>' +
                            '<div class="fs-12 text-muted mt-1" style="line-height:1.5;">' + escapeHtml(step.detail) + '</div>' +
                          '</div>' +
                        '</div>'
                      );
                    }).join('') +
                  '</div>' +
                '</div>' +

                '<div class="space-y-3">' +
                  '<div style="padding:14px;border:1px solid var(--card-border);border-radius:10px;background:var(--secondary);">' +
                    '<div class="fw-700 fs-14 mb-2">' + escapeHtml(rec.issuePlan.title) + '</div>' +
                    '<ul style="margin:0;padding-left:18px;line-height:1.65;" class="space-y-2 fs-13">' +
                      rec.issuePlan.actions.map(function (act) {
                        return '<li>' + escapeHtml(act) + '</li>';
                      }).join('') +
                    '</ul>' +
                  '</div>' +
                  '<div style="padding:14px;border:1px solid var(--card-border);border-radius:10px;background:var(--card);">' +
                    '<div class="fw-700 fs-14 mb-2">增肌减脂与睡眠的底层生理关联</div>' +
                    '<div class="space-y-2 fs-12 text-muted" style="line-height:1.6;">' +
                      '<div><strong style="color:var(--foreground);">1. 生长激素与肌蛋白合成：</strong>全天约 70% 的生长激素脉冲分泌发生在入睡后前 2 个深度慢波睡眠周期，熬夜会直接削弱训练后的肌肥大修复效率。</div>' +
                      '<div><strong style="color:var(--foreground);">2. 减脂保肌关键：</strong>睡眠低于 6 小时会导致皮质醇升高、饥饿素上升与瘦素下降，同等热量缺口下，睡不够者流失的瘦体重比例可高达充足睡眠者的 2 倍以上。</div>' +
                      '<div><strong style="color:var(--foreground);">3. 神经募集与防伤：</strong>睡眠债会降低动作协调性与最大肌力输出，硬拉、深蹲等高神经负荷动作的受伤风险显著上升。</div>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            // 4. Historical Sleep Log Table
            '<div class="card">' +
              '<div class="card-header">' +
                '<div><h3 class="card-title">历史睡眠记录表 (' + sortedDesc.length + ' 条)</h3><p class="card-sub">完整记录每晚入睡/起床时间、睡眠质量与影响因素，自动纳入云同步与 JSON 备份</p></div>' +
                '<button type="button" class="btn btn-sm btn-secondary" id="btn-export-sleep-csv">导出睡眠记录 CSV</button>' +
              '</div>' +
              (sortedDesc.length === 0
                ? '<div class="fs-13 text-muted" style="padding:20px;text-align:center;">暂无睡眠记录，请在上方表单完成打卡</div>'
                : '<div class="table-wrap"><table><thead><tr><th>日期</th><th>入睡 → 起床</th><th>时长</th><th>质量</th><th>晨起精力</th><th>夜醒 / 午休</th><th>影响因素</th><th>备注</th><th></th></tr></thead><tbody>' +
                    sortedDesc.map(function (sl) {
                      const durColor = sl.durationHours >= rec.targetHours - 0.1 ? 'var(--success)' : (sl.durationHours >= 6.5 ? 'var(--warning)' : 'var(--danger)');
                      const fTags = (sl.factors || []).map(function (fk) {
                        const meta = SLEEP_FACTOR_LABELS[fk];
                        if (!meta) return '';
                        return '<span class="badge ' + (meta.type === 'pos' ? 'badge-success' : 'badge-warning') + '" style="margin:1px 2px;">' + escapeHtml(meta.label) + '</span>';
                      }).join('');
                      return '<tr>' +
                        '<td class="tabular">' + escapeHtml(sl.date) + '</td>' +
                        '<td class="tabular">' + escapeHtml(sl.bedtime || '--') + ' → ' + escapeHtml(sl.wakeTime || '--') + '</td>' +
                        '<td class="tabular fw-700" style="color:' + durColor + ';">' + sl.durationHours + 'h</td>' +
                        '<td class="tabular fs-12">' + starsStr(sl.quality) + '</td>' +
                        '<td class="tabular">' + (sl.energy || '--') + '/5</td>' +
                        '<td class="tabular fs-12 text-muted">' + (sl.awakenings || 0) + '次 / ' + (sl.napMin || 0) + '分</td>' +
                        '<td>' + (fTags || '<span class="text-muted fs-12">--</span>') + '</td>' +
                        '<td class="fs-12 text-muted">' + escapeHtml(sl.note || '') + '</td>' +
                        '<td><button type="button" class="btn btn-xs btn-danger" data-del-sleep="' + escapeHtml(sl.id) + '">删</button></td>' +
                      '</tr>';
                    }).join('') +
                  '</tbody></table></div>') +
            '</div>' +
          '</div>'
        );
      }

      function renderPosture() {
        ensurePostureState(appState);
        const pst = uiState.posture;
        const metrics = computePostureMetricsFromLandmarks(pst.sidePoints, pst.frontPoints);
        const diag = evaluatePostureDiagnosis(pst.selfChecks, metrics);
        const sortedLogs = (appState.postureLogs || []).slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
        const prevLog = sortedLogs[0] || null;
        const scoreColor = diag.overallScore >= 85 ? 'var(--success)' : (diag.overallScore >= 68 ? 'var(--warning)' : 'var(--danger)');
        const ptLabels = pst.view === 'side'
          ? { ear: '耳屏', shoulder: '肩峰', hip: '大转子', knee: '膝外侧', ankle: '外踝' }
          : { lShoulder: '左肩峰', rShoulder: '右肩峰', lHip: '左髋', rHip: '右髋', lAnkle: '左踝', rAnkle: '右踝' };

        return (
          '<div class="space-y-4">' +
            // Open-source reference & summary KPI row
            '<div class="grid grid-4 kpi-grid-2">' +
              '<div class="card">' +
                '<div class="flex justify-between items-center">' +
                  '<div class="fs-12 text-muted">当前体态综合评分</div>' +
                  '<span class="badge ' + (diag.overallScore >= 85 ? 'badge-success' : (diag.overallScore >= 68 ? 'badge-warning' : 'badge-danger')) + '">' + escapeHtml(diag.grade.split('（')[0]) + '</span>' +
                '</div>' +
                '<div class="kpi-value mt-1 tabular" style="color:' + scoreColor + ';">' + diag.overallScore + ' <span class="fs-13 text-muted fw-500">/ 100</span></div>' +
                '<div class="fs-12 text-muted mt-1">' + (prevLog ? ('上次存档 ' + prevLog.date + '：' + prevLog.overallScore + ' 分') : '点击下方保存建立你的首份体态档案') + '</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="flex justify-between items-center">' +
                  '<div class="fs-12 text-muted">检出体态倾向</div>' +
                  '<span class="badge ' + (diag.detected.length === 0 ? 'badge-success' : 'badge-primary') + ' tabular">' + diag.detected.length + ' 项</span>' +
                '</div>' +
                '<div class="fw-700 mt-1 fs-14">' + (diag.detected.length === 0 ? '未发现明显失衡' : escapeHtml(diag.detected.slice(0, 2).map(function (d) { return d.problem.name.split('（')[0].split('/')[0].trim(); }).join(' + '))) + '</div>' +
                '<div class="fs-12 text-muted mt-1">' + (diag.hasScoliosisAlert ? '⚠️ 含脊柱侧弯筛查提示，请看下方安全红线' : '已自动匹配 NASM-CES 四步矫正动作') + '</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="flex justify-between items-center">' +
                  '<div class="fs-12 text-muted">核心测角（侧面观）</div>' +
                  '<span class="badge tabular">铅垂线测角</span>' +
                '</div>' +
                '<div class="fw-700 mt-1 tabular" style="font-size:16px;">头前倾 ' + metrics.headForwardDeg + '° · 圆肩 ' + metrics.roundedShoulderDeg + '°</div>' +
                '<div class="fs-12 text-muted mt-1 tabular">骨盆前移 ' + metrics.pelvicForwardPct + '% · 膝超伸 ' + metrics.kneeHyperExtDeg + '°</div>' +
              '</div>' +

              '<div class="card">' +
                '<div class="flex justify-between items-center">' +
                  '<div class="fs-12 text-muted">参考开源框架 &amp; 标准</div>' +
                  '<span class="badge badge-primary">NASM-CES</span>' +
                '</div>' +
                '<div class="fw-600 mt-1 fs-13">GitHub 开源体态算法</div>' +
                '<div class="fs-12 text-muted mt-1" style="line-height:1.45;">借鉴 posture-assessment 6维阈值与肌肉失衡图谱 + 凯圣王 B站原版康复视频</div>' +
              '</div>' +
            '</div>' +

            // 2. Interactive Photo Landmark Measurement + 8-Item Clinical Self-Test
            '<div class="split-layout">' +
              // Left: Photo Plumb-Line Landmark Canvas
              '<div class="card">' +
                '<div class="card-header">' +
                  '<div>' +
                    '<h3 class="card-title">照片铅垂线标点测角仪（离线 100% 可用）</h3>' +
                    '<p class="card-sub">上传自然站立侧面/正面全身照，拖动绿点对齐解剖关键点，实时计算临床角度（支持直接用示例轮廓体验）</p>' +
                  '</div>' +
                '</div>' +

                '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
                  '<div class="flex gap-1">' +
                    '<button type="button" class="btn btn-xs ' + (pst.view === 'side' ? 'btn-primary' : 'btn-secondary') + '" data-posture-view="side">侧面观（头/肩/骨盆/膝）</button>' +
                    '<button type="button" class="btn btn-xs ' + (pst.view === 'front' ? 'btn-primary' : 'btn-secondary') + '" data-posture-view="front">正面观（高低肩/骨盆/侧偏）</button>' +
                  '</div>' +
                  '<div class="flex flex-wrap gap-1">' +
                    '<label class="btn btn-xs btn-primary" style="cursor:pointer;">上传站立照<input id="input-posture-photo" type="file" accept="image/*" style="display:none;"/></label>' +
                    '<button type="button" class="btn btn-xs btn-secondary" id="btn-posture-demo-silhouette">' + (pst.useDemoSilhouette ? '重置示例标点' : '切回示例轮廓') + '</button>' +
                  '</div>' +
                '</div>' +

                // Landmark selector pills (helpful on mobile touch)
                '<div class="flex flex-wrap items-center gap-1 mb-2">' +
                  '<span class="fs-12 text-muted">点击或拖动标点：</span>' +
                  Object.keys(ptLabels).map(function (k) {
                    return '<button type="button" class="btn btn-xs ' + (pst.activePointKey === k ? 'btn-danger' : 'btn-secondary') + '" data-posture-pt="' + k + '">' + escapeHtml(ptLabels[k]) + '</button>';
                  }).join('') +
                '</div>' +

                '<div style="display:flex;justify-content:center;background:var(--secondary);border:1px solid var(--card-border);border-radius:10px;padding:8px;">' +
                  '<canvas id="posture-canvas" width="360" height="420" style="max-width:100%;height:auto;border-radius:8px;cursor:crosshair;touch-action:none;"></canvas>' +
                '</div>' +

                '<div class="mt-2 flex flex-wrap items-center gap-1" id="posture-live-metrics"></div>' +

                '<div class="flex flex-wrap items-center justify-between gap-2 mt-3">' +
                  '<button type="button" class="btn btn-sm btn-primary" id="btn-apply-posture-canvas">将测角结果同步到自测评估</button>' +
                  '<button type="button" class="btn btn-sm btn-secondary" id="btn-ai-posture-analyze"' + (pst.aiLoading ? ' disabled' : '') + '>' + (pst.aiLoading ? 'AI 体态分析中...' : 'AI 视觉辅助看图（复用视觉Key）') + '</button>' +
                '</div>' +
                (pst.aiError ? '<div class="fs-12 mt-2" style="color:var(--danger);padding:8px 10px;border:1px solid var(--danger);border-radius:8px;">' + escapeHtml(pst.aiError) + '</div>' : '') +
                (pst.aiReport ? '<div class="fs-12 mt-2" style="background:var(--secondary);border:1px solid var(--card-border);border-radius:8px;padding:10px 12px;white-space:pre-wrap;line-height:1.6;"><div class="fw-700 fs-13 mb-1">AI 视觉体态观察报告</div>' + escapeHtml(pst.aiReport) + '</div>' : '') +
              '</div>' +

              // Right: 8-Dimension Clinical Self-Test + 6-Axis Chart
              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">8 项家庭物理治疗体态自测（1 分钟完成）</h3><p class="card-sub">贴墙测试、垂手测试、推墙测试与亚当斯前屈筛查，点击即实时更新诊断与矫正课表</p></div>' +
                '</div>' +
                '<div class="space-y-2">' +
                  POSTURE_SELF_CHECKS.map(function (item) {
                    const curVal = Number(pst.selfChecks[item.key]) || 0;
                    return (
                      '<div style="padding:9px 11px;border:1px solid var(--card-border);border-radius:10px;background:var(--card);">' +
                        '<div class="fw-600 fs-13">' + escapeHtml(item.title) + '</div>' +
                        '<div class="fs-12 text-muted mt-1" style="line-height:1.45;">' + escapeHtml(item.how) + '</div>' +
                        '<div class="flex flex-wrap gap-1 mt-2">' +
                          item.opts.map(function (optLabel, lv) {
                            const active = curVal === lv;
                            const cls = active ? (lv === 0 ? 'btn-primary' : (lv === 1 ? 'btn-secondary' : 'btn-danger')) : 'btn-secondary';
                            const extraStyle = active && lv === 1 ? ' style="background:var(--warning);color:#fff;border-color:var(--warning);"' : '';
                            return '<button type="button" class="btn btn-xs ' + cls + '"' + extraStyle + ' data-posture-check="' + item.key + ':' + lv + '">' + (active ? '✓ ' : '') + escapeHtml(optLabel) + '</button>';
                          }).join('') +
                        '</div>' +
                      '</div>'
                    );
                  }).join('') +
                '</div>' +

                '<div class="mt-3 pt-2" style="border-top:1px solid var(--card-border);padding-top:12px;">' +
                  '<div class="fw-600 fs-13 mb-1">六维量化偏移总览（虚线为正常参考阈值）</div>' +
                  renderPostureBarsSvg(diag) +
                '</div>' +

                '<div class="flex flex-wrap items-end justify-between gap-2 mt-3">' +
                  '<div class="form-group" style="flex:1;min-width:180px;"><label class="form-label" for="posture-note">本次体态评估备注</label><input id="posture-note" type="text" placeholder="如：久坐加班后复测 / 矫正2周后对比..." class="input" value="' + escapeHtml(pst.note || '') + '"/></div>' +
                  '<button type="button" class="btn btn-primary" id="btn-save-posture-log">保存本次评估到档案</button>' +
                '</div>' +
              '</div>' +
            '</div>' +

            // 3. Muscle Imbalance Map & Personalized NASM-CES Corrective Plan
            '<div class="card">' +
              '<div class="card-header">' +
                '<div>' +
                  '<h3 class="card-title">专属体态诊断报告与 NASM-CES 矫正方案</h3>' +
                  '<p class="card-sub">遵循「抑制松解过紧肌群 → 静态拉长 → 激活强化薄弱肌群 → 力量训练防代偿」科学闭环</p>' +
                '</div>' +
                '<div class="flex flex-wrap items-center gap-2">' +
                  '<span class="badge badge-primary">每日 10–15 分钟</span>' +
                  '<button type="button" class="btn btn-xs btn-primary" id="btn-sync-posture-warmup">+ 同步到练前热身</button>' +
                  '<button type="button" class="btn btn-xs btn-secondary" id="btn-sync-posture-habits">+ 加入每日微习惯</button>' +
                '</div>' +
              '</div>' +

              (diag.hasScoliosisAlert
                ? '<div class="notice-banner warning mb-3" style="display:block;"><strong>⚠️ 脊柱侧弯筛查安全提示：</strong>' + escapeHtml(POSTURE_PROBLEMS.possible_scoliosis.gymWarning) + '</div>'
                : '') +

              (diag.detected.length === 0
                ? '<div style="padding:20px;text-align:center;background:var(--secondary);border-radius:10px;" class="fs-13">🎉 你当前 8 项体态筛查均在正常区间！建议继续保持胸椎灵活度、肩袖激活与核心抗伸展热身，每 4 周拍照复测一次即可。</div>'
                : (
                    // Muscle imbalance summary
                    '<div class="grid grid-2 mb-3">' +
                      '<div style="padding:12px;border:1px solid var(--card-border);border-radius:10px;background:var(--secondary);">' +
                        '<div class="fw-700 fs-13 mb-2" style="color:var(--danger);">🔴 过度紧张 / 缩短肌群（优先松解与拉伸）</div>' +
                        '<div class="flex flex-wrap gap-1">' +
                          (diag.tightMuscles.length
                            ? diag.tightMuscles.map(function (m) { return '<span class="badge badge-danger">' + escapeHtml(m) + '</span>'; }).join('')
                            : '<span class="fs-12 text-muted">无特定紧张肌群标签</span>') +
                        '</div>' +
                      '</div>' +
                      '<div style="padding:12px;border:1px solid var(--card-border);border-radius:10px;background:var(--secondary);">' +
                        '<div class="fw-700 fs-13 mb-2" style="color:var(--success);">🟢 薄弱 / 被抑制肌群（优先激活与强化）</div>' +
                        '<div class="flex flex-wrap gap-1">' +
                          (diag.weakMuscles.length
                            ? diag.weakMuscles.map(function (m) { return '<span class="badge badge-success">' + escapeHtml(m) + '</span>'; }).join('')
                            : '<span class="fs-12 text-muted">无特定强化肌群标签</span>') +
                        '</div>' +
                      '</div>' +
                    '</div>' +

                    // Daily Corrective Routine (Stretch + Strength)
                    '<div class="split-layout mb-4">' +
                      '<div style="padding:12px;border:1px solid var(--card-border);border-radius:10px;">' +
                        '<div class="fw-700 fs-14 mb-2">第一步：松解与拉伸（拉长缩短肌群）</div>' +
                        '<div class="space-y-2">' +
                          diag.stretchPlan.map(function (s) {
                            return (
                              '<div style="padding:9px 10px;border-radius:8px;background:var(--secondary);">' +
                                '<div class="flex flex-wrap items-center justify-between gap-2">' +
                                  '<div class="fw-600 fs-13">' + escapeHtml(s.name) + '</div>' +
                                  '<div class="flex gap-1">' +
                                    '<button type="button" class="btn btn-xs btn-secondary" data-start-timer="' + (s.sec || 30) + '">计时 ' + (s.sec || 30) + 's</button>' +
                                    (s.exId ? '<button type="button" class="btn btn-xs btn-primary" data-open-ex="' + escapeHtml(s.exId) + '">看教学</button>' : '') +
                                  '</div>' +
                                '</div>' +
                                '<div class="fs-12 text-primary mt-1 fw-600">' + escapeHtml(s.sets) + ' · 针对：' + escapeHtml(s.forIssue.split('（')[0]) + '</div>' +
                                '<div class="fs-12 text-muted mt-1" style="line-height:1.5;">' + escapeHtml(s.cue) + '</div>' +
                              '</div>'
                            );
                          }).join('') +
                        '</div>' +
                      '</div>' +

                      '<div style="padding:12px;border:1px solid var(--card-border);border-radius:10px;">' +
                        '<div class="fw-700 fs-14 mb-2">第二步：激活与强化（重建关节稳定）</div>' +
                        '<div class="space-y-2">' +
                          diag.strengthPlan.map(function (s) {
                            return (
                              '<div style="padding:9px 10px;border-radius:8px;background:var(--secondary);">' +
                                '<div class="flex flex-wrap items-center justify-between gap-2">' +
                                  '<div class="fw-600 fs-13">' + escapeHtml(s.name) + '</div>' +
                                  '<div class="flex gap-1">' +
                                    '<button type="button" class="btn btn-xs btn-secondary" data-start-timer="' + (s.sec || 45) + '">计时 ' + (s.sec || 45) + 's</button>' +
                                    (s.exId ? '<button type="button" class="btn btn-xs btn-primary" data-open-ex="' + escapeHtml(s.exId) + '">看教学</button>' : '') +
                                  '</div>' +
                                '</div>' +
                                '<div class="fs-12 text-primary mt-1 fw-600">' + escapeHtml(s.sets) + ' · 针对：' + escapeHtml(s.forIssue.split('（')[0]) + '</div>' +
                                '<div class="fs-12 text-muted mt-1" style="line-height:1.5;">' + escapeHtml(s.cue) + '</div>' +
                              '</div>'
                            );
                          }).join('') +
                        '</div>' +
                      '</div>' +
                    '</div>' +

                    // Detailed per-issue cards with authentic 凯圣王 Bilibili rehab video links & gym compensation warnings
                    '<div class="fw-700 fs-14 mb-2">逐项问题解析、力量训练避坑 &amp; B站原版康复精讲</div>' +
                    '<div class="grid grid-2">' +
                      diag.detected.map(function (d) {
                        const p = d.problem;
                        return (
                          '<div style="padding:12px;border:1px solid var(--card-border);border-radius:10px;background:var(--card);">' +
                            '<div class="flex flex-wrap items-center justify-between gap-2">' +
                              '<div class="fw-700 fs-13">' + escapeHtml(p.name) + '</div>' +
                              '<span class="badge ' + (d.level === 2 ? 'badge-danger' : 'badge-warning') + '">' + escapeHtml(d.severityLabel) + '</span>' +
                            '</div>' +
                            '<div class="fs-12 text-muted mt-1" style="line-height:1.5;"><strong>成因：</strong>' + escapeHtml(p.cause) + '</div>' +
                            '<div class="fs-12 mt-2" style="padding:7px 9px;border-radius:8px;background:var(--secondary);line-height:1.5;"><strong>🏋️ 健身训练防代偿提醒：</strong>' + escapeHtml(p.gymWarning) + '</div>' +
                            (p.biliBv
                              ? '<div class="flex flex-wrap items-center justify-between gap-2 mt-2">' +
                                  '<span class="fs-12 text-muted">B站实测精讲（' + escapeHtml(p.biliUp) + '）：' + escapeHtml(p.biliTitle) + '</span>' +
                                  '<a href="https://www.bilibili.com/video/' + encodeURIComponent(p.biliBv) + '" target="_blank" rel="noopener noreferrer" class="btn btn-xs btn-primary">B站原片直达</a>' +
                                '</div>'
                              : '') +
                          '</div>'
                        );
                      }).join('') +
                    '</div>'
                  )) +
            '</div>' +

            // 4. Posture Assessment History Table
            '<div class="card">' +
              '<div class="card-header">' +
                '<div><h3 class="card-title">历史体态评估对比档案 (' + sortedLogs.length + ' 次)</h3><p class="card-sub">建议每 2–4 周拍照并复测一次，追踪头前倾角、圆肩与体态综合评分改善曲线</p></div>' +
                '<button type="button" class="btn btn-sm btn-secondary" id="btn-export-posture-csv">导出体态评估 CSV</button>' +
              '</div>' +
              (sortedLogs.length === 0
                ? '<div class="fs-13 text-muted" style="padding:20px;text-align:center;">暂无体态评估记录，请点击上方「保存本次评估到档案」</div>'
                : '<div class="table-wrap"><table><thead><tr><th>日期</th><th>体态评分</th><th>头前倾 / 圆肩</th><th>骨盆前移 / 膝超伸</th><th>高低肩 / 侧偏</th><th>主要检出项</th><th>备注</th><th></th></tr></thead><tbody>' +
                    sortedLogs.map(function (pl) {
                      const m = pl.metrics || {};
                      const scColor = pl.overallScore >= 85 ? 'var(--success)' : (pl.overallScore >= 68 ? 'var(--warning)' : 'var(--danger)');
                      const issueLabels = (pl.issues || []).map(function (ik) {
                        return POSTURE_PROBLEMS[ik] ? POSTURE_PROBLEMS[ik].name.split('（')[0].split('/')[0].trim() : ik;
                      });
                      return '<tr>' +
                        '<td class="tabular">' + escapeHtml(pl.date) + '</td>' +
                        '<td class="tabular fw-700" style="color:' + scColor + ';">' + pl.overallScore + ' 分</td>' +
                        '<td class="tabular fs-12">' + (m.headForwardDeg !== undefined ? m.headForwardDeg + '°' : '--') + ' / ' + (m.roundedShoulderDeg !== undefined ? m.roundedShoulderDeg + '°' : '--') + '</td>' +
                        '<td class="tabular fs-12">' + (m.pelvicForwardPct !== undefined ? m.pelvicForwardPct + '%' : '--') + ' / ' + (m.kneeHyperExtDeg !== undefined ? m.kneeHyperExtDeg + '°' : '--') + '</td>' +
                        '<td class="tabular fs-12">' + (m.shoulderTiltDeg !== undefined ? m.shoulderTiltDeg + '°' : '--') + ' / ' + (m.spineDeviationPct !== undefined ? m.spineDeviationPct + '%' : '--') + '</td>' +
                        '<td>' + (issueLabels.length ? issueLabels.map(function (lb) { return '<span class="badge badge-warning" style="margin:1px 2px;">' + escapeHtml(lb) + '</span>'; }).join('') : '<span class="badge badge-success">体态良好</span>') + '</td>' +
                        '<td class="fs-12 text-muted">' + escapeHtml(pl.note || '') + '</td>' +
                        '<td><button type="button" class="btn btn-xs btn-danger" data-del-posture="' + escapeHtml(pl.id) + '">删</button></td>' +
                      '</tr>';
                    }).join('') +
                  '</tbody></table></div>') +
            '</div>' +
          '</div>'
        );
      }

      function renderBody() {
        const sorted = (appState.bodyLogs || []).slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
        const latest = sorted[0] || {};
        const today = getLocalDateStr();

        return (
          '<div class="space-y-4">' +
            '<div class="split-layout">' +
              // Left: Measurement Form
              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">体重与身体围度打卡</h3><p class="card-sub">建议每天早晨空腹、排便后测量，7日均线比单日数字更准确</p></div>' +
                '</div>' +
                '<div class="grid grid-4 kpi-grid-2" style="gap:10px">' +
                  '<div class="form-group"><label class="form-label" for="body-date">日期</label><input id="body-date" type="date" class="input tabular" value="' + today + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="body-weight">空腹体重 (kg)*</label><input id="body-weight" type="number" min="30" max="200" step="0.1" class="input tabular" value="' + (latest.weight || appState.profile.weight) + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="body-bf">体脂率 (%)</label><input id="body-bf" type="number" min="4" max="60" step="0.1" class="input tabular" value="' + (latest.bodyFat || '') + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="body-waist">腰围 (cm)</label><input id="body-waist" type="number" min="45" max="160" step="0.1" class="input tabular" value="' + (latest.waist || '') + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="body-hip">臀围 (cm)</label><input id="body-hip" type="number" min="60" max="160" step="0.1" class="input tabular" value="' + (latest.hip || '') + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="body-chest">胸围 (cm)</label><input id="body-chest" type="number" min="60" max="160" step="0.1" class="input tabular" value="' + (latest.chest || '') + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="body-arm">臂围 (cm)</label><input id="body-arm" type="number" min="18" max="60" step="0.1" class="input tabular" value="' + (latest.arm || '') + '"/></div>' +
                  '<div class="form-group"><label class="form-label" for="body-thigh">大腿围 (cm)</label><input id="body-thigh" type="number" min="30" max="90" step="0.1" class="input tabular" value="' + (latest.thigh || '') + '"/></div>' +
                '</div>' +
                '<div class="flex flex-wrap items-end justify-between gap-2 mt-3">' +
                  '<div class="form-group" style="flex:1;min-width:200px;"><label class="form-label" for="body-note">备注（如聚餐水肿、生理期等）</label><input id="body-note" type="text" placeholder="选填..." class="input"/></div>' +
                  '<button type="button" class="btn btn-primary" id="btn-save-body-log">保存今日围度记录</button>' +
                '</div>' +
              '</div>' +

              // Right: Cloud Sync & Backup Center
              '<div class="card">' +
                '<div class="card-header">' +
                  '<div><h3 class="card-title">云端同步与数据备份中心</h3><p class="card-sub">支持手机 &amp; 电脑自动云端同步（私有 Gist），也支持本地 JSON/CSV 离线备份</p></div>' +
                '</div>' +
                '<div class="space-y-3">' +
                  '<div class="p-2" style="background:var(--secondary);border:1px solid var(--card-border);border-radius:10px;padding:10px 12px;">' +
                    '<div class="flex flex-wrap items-center justify-between gap-2">' +
                      '<div class="fw-600 fs-13">手机 &amp; 电脑自动云同步（GitHub 私有 Gist）</div>' +
                      '<span class="badge ' + (CloudSync.getConfig().enabled ? 'badge-success' : 'badge-primary') + '">' + (CloudSync.getConfig().enabled ? '已开启' : '未配置') + '</span>' +
                    '</div>' +
                    '<div class="fs-12 text-muted mt-1" id="body-sync-status-line">' + escapeHtml(CloudSync.getStatusSummaryText()) + '</div>' +
                    '<div class="flex flex-wrap gap-2 mt-2">' +
                      '<button type="button" class="btn btn-xs btn-primary" id="btn-open-cloud-sync-body">' + (CloudSync.getConfig().enabled ? '同步设置 / 手机一键配对' : '立即配置多端自动云同步') + '</button>' +
                      (CloudSync.getConfig().enabled ? '<button type="button" class="btn btn-xs btn-secondary" id="btn-body-sync-now">立即双向同步</button>' : '') +
                    '</div>' +
                  '</div>' +
                  '<div class="flex flex-wrap gap-2">' +
                    '<button type="button" class="btn btn-sm btn-secondary" id="btn-export-json">导出完整 JSON 备份</button>' +
                    '<label class="btn btn-sm btn-secondary" style="cursor:pointer;">导入 JSON 恢复<input id="input-import-json" type="file" accept=".json,application/json" style="display:none;"/></label>' +
                    '<button type="button" class="btn btn-sm btn-secondary" id="btn-open-health-import">⌚ 导入手表健康 CSV</button>' +
                    '<button type="button" class="btn btn-sm btn-primary" id="btn-install-pwa-body">📲 安装为离线 App / 添加到主屏幕</button>' +
                  '</div>' +
                  '<div class="flex flex-wrap gap-2">' +
                    '<button type="button" class="btn btn-sm btn-secondary" id="btn-export-body-csv">导出体重维度 CSV</button>' +
                    '<button type="button" class="btn btn-sm btn-secondary" id="btn-export-workout-csv">导出训练与有氧 CSV</button>' +
                    '<button type="button" class="btn btn-sm btn-secondary" id="btn-export-nutr-csv">导出饮食明细 CSV</button>' +
                    '<button type="button" class="btn btn-sm btn-secondary" id="btn-export-sleep-csv">导出睡眠记录 CSV</button>' +
                    '<button type="button" class="btn btn-sm btn-secondary" id="btn-export-posture-csv">导出体态评估 CSV</button>' +
                  '</div>' +
                  (function () {
                    const usage = getLocalStorageUsageStats();
                    return '<div id="body-storage-usage" style="padding:8px 10px;border-radius:8px;background:var(--secondary);border:1px solid var(--card-border);">' +
                      '<div class="flex flex-wrap items-center justify-between gap-1 fs-12 tabular">' +
                        '<span class="text-muted">💾 本机存储：主数据 <strong>' + usage.mainKb + ' KB</strong> · 隐私进度照 <strong>' + usage.photosKb + ' KB</strong></span>' +
                        '<span class="text-primary fw-600">约占 5MB 上限 ' + usage.pctOf5Mb + '%</span>' +
                      '</div>' +
                      '<div class="progress-track mt-1"><div class="progress-fill" style="width:' + Math.max(2, usage.pctOf5Mb) + '%;background:' + (usage.pctOf5Mb >= 80 ? 'var(--error)' : (usage.pctOf5Mb >= 55 ? 'var(--warning)' : 'var(--primary)')) + ';"></div></div>' +
                    '</div>';
                  })() +
                  '<div class="flex flex-wrap gap-2 pt-2" style="border-top:1px solid var(--card-border);padding-top:10px;">' +
                    '<button type="button" class="btn btn-sm btn-secondary" id="btn-restore-demo">重置为 7 天示例数据</button>' +
                    '<button type="button" class="btn btn-sm btn-danger" id="btn-wipe-all">清空全部数据（全新空白）</button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>' +

            // Charts
            '<div class="split-layout">' +
              '<div class="card">' +
                '<div class="card-header"><div><h3 class="card-title">体重与 7 日均线变化</h3></div></div>' +
                renderWeightChartSvg(appState.bodyLogs, appState.profile.targetWeight) +
              '</div>' +
              '<div class="card">' +
                '<div class="card-header"><div><h3 class="card-title">身体围度初始 vs 最新对比</h3><p class="card-sub">灰色柱：首次记录 · 青绿柱：最新记录</p></div></div>' +
                renderCircumferenceChartSvg(appState.bodyLogs) +
              '</div>' +
            '</div>' +

            // Progress Photo Wall (local-only privacy storage)
            INSIGHTS.renderProgressPhotoWall(INSIGHTS.ProgressPhotoStore ? INSIGHTS.ProgressPhotoStore.load() : [], appState.bodyLogs, uiState.photoWall) +

            // History Table
            '<div class="card">' +
              '<div class="card-header"><div><h3 class="card-title">历史围度记录表 (' + sorted.length + ' 条)</h3></div></div>' +
              (sorted.length === 0
                ? '<div class="fs-13 text-muted" style="padding:20px;text-align:center;">暂无身体记录</div>'
                : '<div class="table-wrap"><table><thead><tr><th>日期</th><th>体重(kg)</th><th>体脂(%)</th><th>腰围</th><th>臀围</th><th>腰臀比</th><th>胸/臂/腿(cm)</th><th>备注</th><th></th></tr></thead><tbody>' +
                    sorted.map(function (b) {
                      const whr = (b.waist && b.hip) ? (Number(b.waist) / Number(b.hip)).toFixed(2) : '--';
                      return '<tr>' +
                        '<td class="tabular">' + b.date + '</td>' +
                        '<td class="tabular fw-600">' + b.weight + '</td>' +
                        '<td class="tabular">' + (b.bodyFat || '--') + '</td>' +
                        '<td class="tabular">' + (b.waist || '--') + '</td>' +
                        '<td class="tabular">' + (b.hip || '--') + '</td>' +
                        '<td class="tabular">' + whr + '</td>' +
                        '<td class="tabular fs-12 text-muted">' + (b.chest || '-') + ' / ' + (b.arm || '-') + ' / ' + (b.thigh || '-') + '</td>' +
                        '<td class="fs-12 text-muted">' + escapeHtml(b.note || '') + '</td>' +
                        '<td><button type="button" class="btn btn-xs btn-danger" data-del-body="' + b.id + '">删</button></td>' +
                      '</tr>';
                    }).join('') +
                  '</tbody></table></div>') +
            '</div>' +
          '</div>'
        );
      }

      // =========================================================
      // 12. Master Render & Dynamic Notice Sync
      // =========================================================
      function updateHeaderSummary() {
        const targets = getEffectiveTargets(getLocalDateStr());
        const goalObj = GOAL_PRESETS[appState.profile.goal] || GOAL_PRESETS.recomp;
        const plan = getPlanWithOverrides(appState.activePlanId);
        document.getElementById('header-goal-summary').textContent =
          goalObj.label.split(' ')[0] + ' · 每日目标 ' + targets.targetCalories + ' kcal（蛋白 ' + targets.proteinG + 'g）· ' + plan.name.split('·')[0].trim();
      }

      function updateTopNotices() {
        const storWarn = document.getElementById('storage-warning-banner');
        const demoBanner = document.getElementById('demo-mode-banner');
        const awBanner = document.getElementById('active-workout-banner');
        if (isStorageFallback) storWarn.classList.remove('hidden');
        else storWarn.classList.add('hidden');
        if (appState.isDemoMode) demoBanner.classList.remove('hidden');
        else demoBanner.classList.add('hidden');
        if (awBanner) {
          if (appState.activeWorkout && uiState.activeTab !== 'workout') {
            const st = computeActiveWorkoutStats(appState.activeWorkout);
            awBanner.innerHTML =
              '<div style="min-width:0;flex:1;">' +
                '<strong>🏋️ 训练进行中：' + escapeHtml(appState.activeWorkout.title || '当前训练') + '</strong>' +
                '<span class="fs-12 text-muted tabular" style="margin-left:8px;">有效组 ' + st.doneSetsCount + '/' + st.totalSetsAll + ' · 已耗时 ' + st.elapsedMin + ' 分</span>' +
              '</div>' +
              '<button type="button" class="btn btn-xs btn-primary" data-goto-tab="workout">继续训练打卡 →</button>';
            awBanner.classList.remove('hidden');
          } else {
            awBanner.classList.add('hidden');
          }
        }
      }

      function applyTheme() {
        const isDark = appState.theme === 'dark';
        if (isDark) document.documentElement.setAttribute('data-theme', 'dark');
        else document.documentElement.removeAttribute('data-theme');
        const lbl = document.getElementById('theme-toggle-label');
        if (lbl) lbl.textContent = isDark ? '浅色模式' : '深色模式';
        const themeMeta = document.querySelector ? document.querySelector('meta[name="theme-color"]') : null;
        if (themeMeta && themeMeta.setAttribute) {
          themeMeta.setAttribute('content', isDark ? '#0b0f14' : '#0d9488');
        }
      }

      function buildInsightsContext() {
        return {
          appState: appState,
          uiState: uiState,
          EXERCISE_MAP: EXERCISE_MAP,
          FOOD_MAP: FOOD_MAP,
          FOOD_CATEGORIES: FOOD_CATEGORIES,
          MEAL_TEMPLATES: MEAL_TEMPLATES,
          CalcEngine: CalcEngine,
          getEffectiveTargets: getEffectiveTargets,
          getDayNutritionSummary: getDayNutritionSummary,
          adaptMealTemplate: adaptMealTemplate,
          getDietPlanRecommendations: getDietPlanRecommendations,
          findFoodById: findFoodById,
          getAllFoods: getAllFoods,
          getLocalDateStr: getLocalDateStr,
          addDaysStr: addDaysStr,
          getWeekdayIndex: getWeekdayIndex,
          escapeHtml: escapeHtml
        };
      }

      function refreshBarbellModalBody() {
        const modalBody = document.getElementById('modal-body');
        if (!modalBody) return;
        const bt = uiState.barbellTool || { targetKg: 60, barKg: 20, exIdx: -1 };
        let exName = '';
        if (bt.exIdx >= 0 && appState.activeWorkout && appState.activeWorkout.exercises && appState.activeWorkout.exercises[bt.exIdx]) {
          const ex = EXERCISE_MAP[appState.activeWorkout.exercises[bt.exIdx].exerciseId];
          if (ex) exName = ex.name;
        }
        modalBody.innerHTML = INSIGHTS.renderBarbellToolModalBody(bt, exName);
      }

      function openBarbellToolModal() {
        const bt = uiState.barbellTool || { targetKg: 60, barKg: 20, exIdx: -1 };
        let exName = '';
        if (bt.exIdx >= 0 && appState.activeWorkout && appState.activeWorkout.exercises && appState.activeWorkout.exercises[bt.exIdx]) {
          const ex = EXERCISE_MAP[appState.activeWorkout.exercises[bt.exIdx].exerciseId];
          if (ex) exName = ex.name;
        }
        openModal(
          '🏋️ 杠铃配片计算器 & 渐进热身生成器',
          '输入目标重量自动生成单边杠铃片配重图，并可一键生成 50% / 70% / 85% 热身递增组',
          INSIGHTS.renderBarbellToolModalBody(bt, exName)
        );
      }

      function openWorkoutDetailModal(wid) {
        const wk = (appState.workouts || []).find(function (w) { return w.id === wid; });
        if (!wk) {
          showToast('未找到该条训练记录');
          return;
        }
        uiState.editingWorkoutId = wid;
        const exHtml = (wk.exercises || []).length === 0
          ? '<div class="fs-12 text-muted">本次无力量动作记录</div>'
          : (wk.exercises || []).map(function (item, ei) {
              const ex = EXERCISE_MAP[item.exerciseId];
              const exTitle = ex ? ex.name : item.exerciseId;
              return (
                '<div class="card" style="background:var(--secondary);padding:10px;">' +
                  '<div class="fw-600 fs-13 mb-2">' + escapeHtml(exTitle) + '</div>' +
                  '<div class="space-y-1">' +
                    (item.sets || []).map(function (s, si) {
                      return (
                        '<div class="edit-wk-set-row">' +
                          '<div class="fs-12 tabular">第 ' + (si + 1) + ' 组 <label style="margin-left:4px;"><input type="checkbox" data-ew-ex="' + ei + '" data-ew-set="' + si + '" data-ew-field="done"' + (s.done ? ' checked' : '') + '/> 完成</label></div>' +
                          '<div><input type="number" inputmode="decimal" step="0.5" min="0" class="input input-sm tabular" data-ew-ex="' + ei + '" data-ew-set="' + si + '" data-ew-field="weight" value="' + (Number(s.weight) || 0) + '" aria-label="重量kg"/></div>' +
                          '<div><input type="number" inputmode="numeric" step="1" min="0" class="input input-sm tabular" data-ew-ex="' + ei + '" data-ew-set="' + si + '" data-ew-field="reps" value="' + (Number(s.reps) || 0) + '" aria-label="次数"/></div>' +
                          '<div><input type="number" inputmode="decimal" step="0.5" min="5" max="10" class="input input-sm tabular" data-ew-ex="' + ei + '" data-ew-set="' + si + '" data-ew-field="rpe" value="' + (Number(s.rpe) || 8) + '" aria-label="RPE"/></div>' +
                        '</div>'
                      );
                    }).join('') +
                  '</div>' +
                '</div>'
              );
            }).join('');

        const cardioHtml = (wk.cardio || []).length === 0
          ? ''
          : '<div class="card" style="background:var(--secondary);padding:10px;">' +
              '<div class="fw-600 fs-13 mb-2">有氧 / 球类运动明细</div>' +
              '<div class="space-y-1">' +
                (wk.cardio || []).map(function (c, ci) {
                  return (
                    '<div class="grid grid-3" style="gap:6px;align-items:center;">' +
                      '<div class="fs-12 fw-600">' + escapeHtml(c.name || '有氧运动') + '</div>' +
                      '<div><input type="number" min="0" class="input input-sm tabular" data-ew-cidx="' + ci + '" data-ew-cfield="minutes" value="' + (Number(c.minutes) || 0) + '" aria-label="分钟"/></div>' +
                      '<div><input type="number" min="0" class="input input-sm tabular" data-ew-cidx="' + ci + '" data-ew-cfield="kcal" value="' + (Number(c.kcal) || 0) + '" aria-label="千卡"/></div>' +
                    '</div>'
                  );
                }).join('') +
              '</div>' +
            '</div>';

        const bodyHtml =
          '<div class="space-y-3">' +
            '<div class="grid grid-2 kpi-grid-2" style="gap:8px;">' +
              '<div class="form-group"><label class="form-label" for="edit-wk-title">训练标题</label><input id="edit-wk-title" type="text" class="input input-sm" value="' + escapeHtml(wk.title || '') + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="edit-wk-date">日期</label><input id="edit-wk-date" type="date" class="input input-sm tabular" value="' + escapeHtml(wk.date || '') + '"/></div>' +
            '</div>' +
            '<div class="grid grid-2 kpi-grid-2" style="gap:8px;">' +
              '<div class="form-group"><label class="form-label" for="edit-wk-duration">总时长 (分钟)</label><input id="edit-wk-duration" type="number" inputmode="numeric" min="0" class="input input-sm tabular" value="' + (Number(wk.durationMin) || 0) + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="edit-wk-kcal">预估总消耗 (kcal)</label><input id="edit-wk-kcal" type="number" inputmode="numeric" min="0" class="input input-sm tabular" value="' + (Number(wk.caloriesBurned) || 0) + '"/></div>' +
            '</div>' +
            '<div class="fs-12 text-muted">力量组次从左到右依次为：完成勾选 / 重量(kg) / 次数 / RPE</div>' +
            exHtml +
            cardioHtml +
            '<div class="modal-sticky-footer flex flex-wrap justify-between items-center gap-2">' +
              '<button type="button" class="btn btn-sm btn-secondary" data-repeat-workout="' + escapeHtml(wk.id) + '">🔁 再练一次</button>' +
              '<div class="modal-sticky-footer-actions">' +
                '<button type="button" class="btn btn-sm btn-secondary" id="btn-close-modal-inner">关闭</button>' +
                '<button type="button" class="btn btn-sm btn-primary" id="btn-save-edited-workout">保存修改</button>' +
              '</div>' +
            '</div>' +
          '</div>';

        openModal('历史训练详情与补改', (wk.date || '') + ' · ' + (wk.title || ''), bodyHtml);
      }

      function repeatWorkout(wid) {
        const wk = (appState.workouts || []).find(function (w) { return w.id === wid; });
        if (!wk) {
          showToast('未找到可复练的训练记录');
          return;
        }
        closeModal();
        appState.activeWorkout = {
          id: generateId('wk'),
          date: getLocalDateStr(),
          startedAt: Date.now(),
          planId: wk.planId || appState.activePlanId || '',
          dayKey: wk.dayKey || '',
          title: (wk.title || '历史复练') + '（复练）',
          exercises: (wk.exercises || []).map(function (item) {
            return {
              exerciseId: item.exerciseId,
              sets: (item.sets || []).map(function (s) {
                return { weight: Number(s.weight) || 0, reps: Number(s.reps) || 8, rpe: Number(s.rpe) || 8, done: false };
              })
            };
          }),
          cardio: (wk.cardio || []).map(function (c) {
            return { name: c.name, minutes: Number(c.minutes) || 20, met: Number(c.met) || 5.5, kcal: Number(c.kcal) || 120 };
          })
        };
        uiState.activeTab = 'workout';
        persistState();
        renderApp();
        showToast('已一键载入「' + (wk.title || '历史训练') + '」所有动作与参考负重，可直接打卡！');
      }

      const TAB_SHORT_LABELS = {
        dashboard: '总览',
        insights: '复盘与恢复',
        calculator: '热量与评估',
        plans: '方案推荐',
        exercises: '动作百科',
        workout: '训练打卡',
        nutrition: '饮食账本',
        sleep: '睡眠恢复',
        posture: '体态评估',
        body: '维度与备份'
      };

      function getRecentFrequentFoods(limit) {
        const today = getLocalDateStr();
        const cutoff = addDaysStr(today, -13);
        const counts = Object.create(null);
        const logs = appState.nutritionLogs || {};
        Object.keys(logs).forEach(function (dStr) {
          if (dStr < cutoff || dStr > today) return;
          (logs[dStr] || []).forEach(function (entry) {
            const fd = findFoodById(entry.foodId);
            if (!fd) return;
            if (!counts[fd.id]) {
              counts[fd.id] = { food: fd, count: 0, lastDate: dStr, lastGrams: Number(entry.grams) || 100 };
            }
            counts[fd.id].count += 1;
            if (dStr >= counts[fd.id].lastDate) {
              counts[fd.id].lastDate = dStr;
              counts[fd.id].lastGrams = Number(entry.grams) || counts[fd.id].lastGrams;
            }
          });
        });
        return Object.keys(counts).map(function (k) { return counts[k]; }).sort(function (a, b) {
          if (b.count !== a.count) return b.count - a.count;
          return b.lastDate.localeCompare(a.lastDate);
        }).slice(0, limit || 8);
      }

      function openSwapExerciseModal(exIdx) {
        const aw = appState.activeWorkout;
        const item = aw && aw.exercises && aw.exercises[exIdx];
        const ex = item && EXERCISE_MAP[item.exerciseId];
        if (!ex) return;
        const wCtx = buildInsightsContext();
        const assessCtx = INSIGHTS.computeAssessmentWeightContext ? INSIGHTS.computeAssessmentWeightContext(wCtx) : null;
        const repBase = (item.sets && item.sets[0] && item.sets[0].reps) || parseInt(String(ex.defaultReps), 10) || 10;
        const rpeBase = (item.sets && item.sets[0] && item.sets[0].rpe) || 8;

        const candidates = [];
        const seenIds = Object.create(null);
        seenIds[ex.id] = true;
        const pushCand = function (candEx, tagLabel) {
          if (!candEx || seenIds[candEx.id]) return;
          seenIds[candEx.id] = true;
          candidates.push({ ex: candEx, tag: tagLabel });
        };

        if (ex.alternatives) {
          if (ex.alternatives.easier && EXERCISE_MAP[ex.alternatives.easier]) {
            pushCand(EXERCISE_MAP[ex.alternatives.easier], '同部位降阶/护关节');
          }
          if (ex.alternatives.harder && EXERCISE_MAP[ex.alternatives.harder]) {
            pushCand(EXERCISE_MAP[ex.alternatives.harder], '同部位进阶替代');
          }
        }
        const sameMuscleDiffEquip = EXERCISES.filter(function (c) {
          return c.muscle === ex.muscle && c.id !== ex.id && c.equipment !== ex.equipment;
        });
        const sameMuscleAny = EXERCISES.filter(function (c) {
          return c.muscle === ex.muscle && c.id !== ex.id;
        });
        sameMuscleDiffEquip.concat(sameMuscleAny).forEach(function (c) {
          if (candidates.length >= 6) return;
          pushCand(c, (EQUIP_LABELS[c.equipment] || c.equipment) + '平替');
        });

        const listHtml = candidates.length === 0
          ? '<div class="fs-13 text-muted" style="padding:18px;text-align:center;">暂无可直接替换的同肌群动作，可直接上方添加新动作。</div>'
          : '<div class="space-y-2">' +
              candidates.map(function (c) {
                const rec = INSIGHTS.recommendExerciseWeight
                  ? INSIGHTS.recommendExerciseWeight(wCtx, c.ex.id, repBase, rpeBase, { assessmentCtx: assessCtx, preferHistory: true })
                  : { weight: (c.ex.equipment === 'bodyweight' ? 0 : 20), unit: '配重' };
                const wtText = rec.weight > 0 ? ('推荐 ' + rec.weight + 'kg（' + rec.unit + '）') : '徒手自重';
                return (
                  '<div class="card" style="padding:10px 12px;background:var(--secondary);">' +
                    '<div class="flex flex-wrap items-center justify-between gap-2">' +
                      '<div style="min-width:0;flex:1;">' +
                        '<div class="flex flex-wrap items-center gap-1">' +
                          '<span class="badge badge-primary">' + escapeHtml(c.tag) + '</span>' +
                          '<strong class="fs-13">' + escapeHtml(c.ex.name) + '</strong>' +
                        '</div>' +
                        '<div class="fs-12 text-muted mt-1 tabular">' + escapeHtml(EQUIP_LABELS[c.ex.equipment] || '') + ' · ' + escapeHtml(wtText) + '</div>' +
                      '</div>' +
                      '<button type="button" class="btn btn-sm btn-primary" data-confirm-swap-ex="' + exIdx + ':' + escapeHtml(c.ex.id) + '">替换为此动作</button>' +
                    '</div>' +
                  '</div>'
                );
              }).join('') +
            '</div>';

        openModal(
          '🔄 一键换平替动作',
          '当前：' + ex.name + '（占位机器或关节不适时可快速切换同肌群动作并自动重算配重）',
          listHtml
        );
      }

      function openEditFoodEntryModal(eid) {
        const dStr = uiState.nutritionDate;
        const list = appState.nutritionLogs[dStr] || [];
        const entry = list.find(function (e) { return e.id === eid; });
        if (!entry) return;
        uiState.editingFoodEntryId = eid;
        const curG = Math.max(1, Number(entry.grams) || 100);
        const m = getEntryMacros(entry);

        const bodyHtml =
          '<div class="space-y-3">' +
            '<div class="fs-14 fw-600">' + escapeHtml(m.name) + '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="edit-food-grams-input">调整食用份量 (g / ml)</label>' +
              '<input id="edit-food-grams-input" type="number" inputmode="numeric" min="1" max="3000" step="5" class="input tabular" value="' + curG + '"/>' +
            '</div>' +
            '<div class="flex flex-wrap gap-2">' +
              '<button type="button" class="btn btn-xs btn-secondary" data-edit-grams-delta="-50">-50g</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-edit-grams-delta="-20">-20g</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-edit-grams-delta="20">+20g</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-edit-grams-delta="50">+50g</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-edit-grams-mult="0.5">×0.5半份</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-edit-grams-mult="1.5">×1.5加量</button>' +
            '</div>' +
            '<div class="card fs-13 tabular" id="edit-food-live-preview" style="background:var(--secondary);padding:10px 12px;">' +
              '按 ' + curG + 'g 合计：<strong>' + m.kcal + ' kcal</strong> · 蛋白 ' + m.p + 'g / 碳水 ' + m.c + 'g / 脂肪 ' + m.f + 'g' +
            '</div>' +
            '<div class="modal-sticky-footer modal-sticky-footer-actions">' +
              '<button type="button" class="btn btn-secondary" id="btn-close-modal-inner">取消</button>' +
              '<button type="button" class="btn btn-primary" id="btn-save-food-entry-grams">保存份量</button>' +
            '</div>' +
          '</div>';

        openModal('修改食物克重', dStr + ' · ' + (MEAL_NAMES[entry.meal] || entry.meal), bodyHtml);
      }

      function refreshLabelScannerModal() {
        const mb = document.getElementById('modal-body');
        if (mb && PRO.renderLabelScannerModalBody) {
          mb.innerHTML = PRO.renderLabelScannerModalBody(uiState.labelScan, FoodPhotoAI.getConfig(), FOOD_CATEGORIES);
        }
      }

      function openLabelScannerModal() {
        if (!PRO.renderLabelScannerModalBody) return;
        openModal('🏷️ 扫条码 / 包装成分表直录', '支持常见条码直查、成分表拍照 OCR 与离线千焦(kJ)→千卡换算', PRO.renderLabelScannerModalBody(uiState.labelScan, FoodPhotoAI.getConfig(), FOOD_CATEGORIES));
      }

      function refreshGroceryModal() {
        const mb = document.getElementById('modal-body');
        if (mb && PRO.buildWeeklyGroceryList && PRO.renderGroceryListModalBody) {
          const data = PRO.buildWeeklyGroceryList(buildInsightsContext(), uiState.grocery);
          mb.innerHTML = PRO.renderGroceryListModalBody(data, appState, uiState.grocery);
        }
      }

      function openGroceryModal() {
        if (!PRO.buildWeeklyGroceryList || !PRO.renderGroceryListModalBody) return;
        if (PRO.ensureProState) PRO.ensureProState(appState);
        const data = PRO.buildWeeklyGroceryList(buildInsightsContext(), uiState.grocery);
        openModal('🛒 每周智能买菜采购清单', '根据推荐食谱或近期饮食一键统计克重与生鲜折算，超市边逛边勾选', PRO.renderGroceryListModalBody(data, appState, uiState.grocery));
      }

      function refreshHealthImportModal() {
        const mb = document.getElementById('modal-body');
        if (mb && PRO.renderHealthImportModalBody) {
          mb.innerHTML = PRO.renderHealthImportModalBody(uiState.healthImport);
        }
      }

      function openHealthImportModal() {
        if (!PRO.renderHealthImportModalBody) return;
        openModal('⌚ 导入手表健康 CSV（Apple / 华为 / 佳明）', '本地一键同步步数、睡眠时长、静息心率与体重记录，无隐私外传', PRO.renderHealthImportModalBody(uiState.healthImport));
      }

      function renderApp() {
        updateHeaderSummary();
        updateTopNotices();

        document.querySelectorAll('.nav-tab').forEach(function (btn) {
          if (btn.getAttribute('data-tab') === uiState.activeTab) btn.classList.add('active');
          else btn.classList.remove('active');
        });
        document.querySelectorAll('.mobile-nav-btn[data-tab]').forEach(function (btn) {
          if (btn.getAttribute('data-tab') === uiState.activeTab) btn.classList.add('active');
          else btn.classList.remove('active');
        });
        document.querySelectorAll('#mobile-more-drawer [data-tab]').forEach(function (btn) {
          if (btn.getAttribute('data-tab') === uiState.activeTab) btn.classList.add('active');
          else btn.classList.remove('active');
        });
        const mobPill = document.getElementById('mobile-active-page-pill');
        if (mobPill) {
          mobPill.textContent = TAB_SHORT_LABELS[uiState.activeTab] || '工作台';
        }
        const moreBtn = document.getElementById('btn-mobile-more-nav');
        if (moreBtn) {
          if (['calculator', 'plans', 'exercises', 'sleep', 'posture', 'body'].indexOf(uiState.activeTab) !== -1) moreBtn.classList.add('active');
          else moreBtn.classList.remove('active');
        }

        const container = document.getElementById('tab-content');
        if (uiState.activeTab === 'dashboard') container.innerHTML = renderDashboard();
        else if (uiState.activeTab === 'calculator') {
          container.innerHTML = renderCalculator();
          bindCalculatorLiveHandlers();
        }
        else if (uiState.activeTab === 'plans') container.innerHTML = renderPlans();
        else if (uiState.activeTab === 'exercises') container.innerHTML = renderExercises();
        else if (uiState.activeTab === 'workout') container.innerHTML = renderWorkout();
        else if (uiState.activeTab === 'nutrition') container.innerHTML = renderNutrition();
        else if (uiState.activeTab === 'sleep') container.innerHTML = renderSleep();
        else if (uiState.activeTab === 'posture') {
          container.innerHTML = renderPosture();
          PostureCanvas.bind();
        }
        else if (uiState.activeTab === 'body') container.innerHTML = renderBody();
        else if (uiState.activeTab === 'insights') container.innerHTML = INSIGHTS.renderInsightsTab(buildInsightsContext());
        if (document.body && document.body.classList) {
          if (appState.activeWorkout && uiState.activeTab === 'workout') document.body.classList.add('has-aw-sticky');
          else document.body.classList.remove('has-aw-sticky');
        }
        WakeLockManager.syncBtn();
      }

      // =========================================================
      // 13. Calculator Live Handlers & Actions
      // =========================================================
      function bindCalculatorLiveHandlers() {
        const updatePreview = function () {
          const p = uiState.calculatorPreview || Object.assign({}, appState.profile);
          p.gender = document.getElementById('calc-gender').value;
          p.age = Number(document.getElementById('calc-age').value) || 28;
          p.height = Number(document.getElementById('calc-height').value) || 175;
          p.weight = Number(document.getElementById('calc-weight').value) || 70;
          p.targetWeight = Number(document.getElementById('calc-target-weight').value) || p.weight;
          const bfRaw = document.getElementById('calc-bf').value;
          p.bodyFat = bfRaw ? Number(bfRaw) : '';
          p.activity = Number(document.getElementById('calc-activity').value) || 1.55;
          p.goal = document.getElementById('calc-goal').value;
          p.bmrFormula = document.getElementById('calc-formula').value;
          p.carbCycling = document.getElementById('calc-carb-cycle').checked;
          p.proteinPerKg = Number(document.getElementById('calc-pro-kg').value) || 2.0;
          p.fatPct = Number(document.getElementById('calc-fat-pct').value) || 25;
          uiState.calculatorPreview = p;
          renderApp();
        };

        ['calc-gender', 'calc-activity', 'calc-goal', 'calc-formula', 'calc-carb-cycle'].forEach(function (id) {
          const el = document.getElementById(id);
          if (el) el.addEventListener('change', updatePreview);
        });
        ['calc-age', 'calc-height', 'calc-weight', 'calc-target-weight', 'calc-bf', 'calc-pro-kg', 'calc-fat-pct'].forEach(function (id) {
          const el = document.getElementById(id);
          if (el) el.addEventListener('change', updatePreview);
        });

        // Navy BF live calc
        const refreshNavy = function () {
          const g = document.getElementById('calc-gender').value;
          const h = document.getElementById('calc-height').value;
          const w = document.getElementById('navy-waist').value;
          const n = document.getElementById('navy-neck').value;
          const hp = document.getElementById('navy-hip').value;
          uiState.navyWaist = w;
          uiState.navyNeck = n;
          uiState.navyHip = hp;
          const bf = CalcEngine.navyBodyFat(g, h, w, n, hp);
          document.getElementById('navy-bf-result').textContent = bf !== null ? (bf + '%') : '围度输入有误';
          return bf;
        };
        ['navy-waist', 'navy-neck', 'navy-hip'].forEach(function (id) {
          const el = document.getElementById(id);
          if (el) el.addEventListener('input', refreshNavy);
        });
        refreshNavy();

        const btnUseNavy = document.getElementById('btn-use-navy-bf');
        if (btnUseNavy) {
          btnUseNavy.addEventListener('click', function () {
            const bf = refreshNavy();
            if (bf !== null) {
              document.getElementById('calc-bf').value = bf;
              updatePreview();
              showToast('已填入海军法估算体脂率：' + bf + '%');
            }
          });
        }

        // 1RM live calc
        const refresh1RM = function () {
          const w = document.getElementById('rm-weight').value;
          const r = document.getElementById('rm-reps').value;
          uiState.rmWeight = w;
          uiState.rmReps = r;
          document.getElementById('rm-output').innerHTML = render1RMOutputHtml(w, r);
        };
        ['rm-weight', 'rm-reps'].forEach(function (id) {
          const el = document.getElementById(id);
          if (el) el.addEventListener('input', refresh1RM);
        });
        refresh1RM();
      }

      // =========================================================
      // 14. Workout Session Helpers
      // =========================================================
      function startWorkoutFromPlan(planId, dayIdx) {
        const plan = getPlanWithOverrides(planId);
        const day = plan.days[dayIdx];
        if (!day) return;
        const wCtx = buildInsightsContext();
        const assessCtx = INSIGHTS.computeAssessmentWeightContext ? INSIGHTS.computeAssessmentWeightContext(wCtx) : null;
        const mesoStatus = (PRO.computeMesocycleStatus && appState.mesocycle && appState.mesocycle.enabled)
          ? PRO.computeMesocycleStatus(wCtx)
          : null;
        const isDeload = Boolean(mesoStatus && mesoStatus.isDeload);

        const exercises = day.exercises.map(function (item) {
          const baseSets = Math.max(1, Number(item.sets) || 3);
          const setsCount = isDeload ? Math.max(2, Math.round(baseSets * 0.6)) : baseSets;
          const repNum = parseInt(String(item.reps), 10) || 10;
          const rpeNum = isDeload ? 6.5 : (item.rpe || 8);
          const best = getWorkoutBestRecord(item.exerciseId);
          const rec = INSIGHTS.recommendExerciseWeight
            ? INSIGHTS.recommendExerciseWeight(wCtx, item.exerciseId, repNum, rpeNum, { assessmentCtx: assessCtx, preferHistory: true })
            : { weight: (best.bestWeight > 0 ? best.bestWeight : 20), unit: '配重', source: 'fallback', modifiers: [], summary: '' };
          const sets = [];
          for (let i = 0; i < setsCount; i++) {
            sets.push({ weight: rec.weight, reps: repNum, rpe: rpeNum, setType: 'working', done: false });
          }
          return {
            exerciseId: item.exerciseId,
            targetReps: String(item.reps || ''),
            coachCue: item.note || '',
            recommendedWeight: rec.weight,
            weightBasis: rec.summary,
            weightUnit: rec.unit,
            weightSource: rec.source,
            weightModifiers: rec.modifiers,
            sets: sets
          };
        });
        appState.activeWorkout = {
          id: 'w_' + Date.now(),
          date: getLocalDateStr(),
          title: day.title + (isDeload ? '（减载周）' : ''),
          warmup: day.warmup || '',
          stretch: day.stretch || '',
          startedAt: Date.now(),
          isDeload: isDeload,
          mesocycleWeek: mesoStatus ? mesoStatus.currentWeek : 0,
          weightProfileSummary: assessCtx ? assessCtx.summaryText : '',
          exercises: exercises,
          cardio: []
        };
        persistState();
        uiState.activeTab = 'workout';
        renderApp();
        showToast('已加载今日课表：' + day.title + (isDeload ? '（减载周已自动降重 -20% / 精简组数）' : (assessCtx ? ('（已按体重 ' + assessCtx.weightKg + 'kg 与评估自动配重）') : '')));
      }

      function addExerciseToActiveWorkout(exerciseId) {
        const ex = EXERCISE_MAP[exerciseId];
        if (!ex) return;
        const wCtx = buildInsightsContext();
        const assessCtx = INSIGHTS.computeAssessmentWeightContext ? INSIGHTS.computeAssessmentWeightContext(wCtx) : null;
        if (!appState.activeWorkout) {
          appState.activeWorkout = {
            id: 'w_' + Date.now(),
            date: getLocalDateStr(),
            title: '自由训练打卡',
            startedAt: Date.now(),
            weightProfileSummary: assessCtx ? assessCtx.summaryText : '',
            exercises: [],
            cardio: []
          };
        } else if (assessCtx && !appState.activeWorkout.weightProfileSummary) {
          appState.activeWorkout.weightProfileSummary = assessCtx.summaryText;
        }
        const setsCount = Math.max(1, Number(ex.defaultSets) || 3);
        const repNum = parseInt(String(ex.defaultReps), 10) || 10;
        const best = getWorkoutBestRecord(exerciseId);
        const rec = INSIGHTS.recommendExerciseWeight
          ? INSIGHTS.recommendExerciseWeight(wCtx, exerciseId, repNum, 8, { assessmentCtx: assessCtx, preferHistory: true })
          : { weight: (ex.equipment === 'bodyweight' ? 0 : (best.bestWeight > 0 ? best.bestWeight : 20)), unit: '配重', source: 'fallback', modifiers: [], summary: '' };
        const sets = [];
        for (let i = 0; i < setsCount; i++) {
          sets.push({ weight: rec.weight, reps: repNum, rpe: 8, setType: 'working', done: false });
        }
        appState.activeWorkout.exercises.push({
          exerciseId: exerciseId,
          targetReps: String(ex.defaultReps || ''),
          recommendedWeight: rec.weight,
          weightBasis: rec.summary,
          weightUnit: rec.unit,
          weightSource: rec.source,
          weightModifiers: rec.modifiers,
          sets: sets
        });
        persistState();
        showToast('已加入当前训练：' + ex.name + (rec.weight > 0 ? (' · 自动配重 ' + rec.weight + 'kg（' + rec.unit + '）') : ' · 徒手自重'));
      }

      // =========================================================
      // 15. CSV & JSON Export Helpers
      // =========================================================
      function downloadTextFile(filename, content, mimeType) {
        const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }, 150);
      }

      // =========================================================
      // 16. Global Event Delegation
      // =========================================================
      document.addEventListener('click', function (ev) {
        const target = ev.target.closest('button, [data-muscle-pick]');
        if (!target) return;

        // Navigation Tabs
        if (target.hasAttribute('data-tab')) {
          uiState.activeTab = target.getAttribute('data-tab');
          const drawer = document.getElementById('mobile-more-drawer');
          if (drawer) drawer.classList.add('hidden');
          syncBodyScrollLock();
          renderApp();
          scrollPageTop();
          return;
        }
        if (target.hasAttribute('data-goto-tab')) {
          uiState.activeTab = target.getAttribute('data-goto-tab');
          const drawer = document.getElementById('mobile-more-drawer');
          if (drawer) drawer.classList.add('hidden');
          syncBodyScrollLock();
          renderApp();
          scrollPageTop();
          return;
        }
        if (target.id === 'btn-mobile-more-nav') {
          const drawer = document.getElementById('mobile-more-drawer');
          if (drawer) drawer.classList.toggle('hidden');
          syncBodyScrollLock();
          return;
        }
        if (target.id === 'btn-close-mobile-more' || target.id === 'mobile-more-drawer') {
          const drawer = document.getElementById('mobile-more-drawer');
          if (drawer) drawer.classList.add('hidden');
          syncBodyScrollLock();
          return;
        }
        if (target.id === 'btn-dash-photo-food') {
          const hr = new Date().getHours();
          const smartMeal = hr < 10 ? 'breakfast' : (hr < 15 ? 'lunch' : (hr < 21 ? 'dinner' : 'snack'));
          uiState.nutritionDate = getLocalDateStr();
          uiState.selectedMeal = smartMeal;
          uiState.photoScan.meal = smartMeal;
          openPhotoFoodModal();
          return;
        }
        if (target.id === 'btn-install-pwa' || target.id === 'btn-install-pwa-drawer' || target.id === 'btn-install-pwa-body') {
          const drawer = document.getElementById('mobile-more-drawer');
          if (drawer) drawer.classList.add('hidden');
          const promptEvt = (typeof deferredInstallPrompt !== 'undefined' && deferredInstallPrompt) || window.__fitcraftInstallPrompt || null;
          if (promptEvt && typeof promptEvt.prompt === 'function') {
            promptEvt.prompt();
            if (promptEvt.userChoice && typeof promptEvt.userChoice.then === 'function') {
              promptEvt.userChoice.then(function (choice) {
                if (choice && choice.outcome === 'accepted') {
                  showToast('已确认安装 FitCraft 到桌面！');
                }
              }).catch(function () {});
            }
          } else {
            openModal(
              '📲 安装 FitCraft 到手机 / 电脑桌面（PWA 离线可用）',
              '本工作台支持免应用商店直接安装为独立全屏 App，离线也能查看动作库与打卡记录',
              '<div class="space-y-3 fs-13" style="line-height:1.65;">' +
                '<div class="card" style="background:var(--secondary);padding:10px 12px;">' +
                  '<div class="fw-700">🍎 iPhone / iPad（Safari 浏览器）</div>' +
                  '<div class="text-muted mt-1">1. 用系统 Safari 打开本页面 → 点击底部「分享 ⬆️」图标 → 选择「添加到主屏幕」即可变成全屏独立 App。</div>' +
                '</div>' +
                '<div class="card" style="background:var(--secondary);padding:10px 12px;">' +
                  '<div class="fw-700">🤖 Android（Chrome / Edge / 夸克）</div>' +
                  '<div class="text-muted mt-1">点击浏览器右上角「⋮ 菜单」→「添加到主屏幕 / 安装应用」，即可自动缓存离线包。</div>' +
                '</div>' +
                '<div class="card" style="background:var(--secondary);padding:10px 12px;">' +
                  '<div class="fw-700">💻 Windows / macOS（Chrome / Edge）</div>' +
                  '<div class="text-muted mt-1">点击地址栏右侧的「安装（⊕ / 电脑↓）」按钮，即可独立窗口启动 FitCraft。</div>' +
                '</div>' +
              '</div>'
            );
          }
          return;
        }
        if (target.id === 'btn-goto-backup') {
          uiState.activeTab = 'body';
          renderApp();
          return;
        }

        // Theme Toggle
        if (target.id === 'btn-theme-toggle') {
          appState.theme = appState.theme === 'dark' ? 'light' : 'dark';
          applyTheme();
          persistState();
          return;
        }

        // Cloud Sync Controls
        if (target.id === 'btn-cloud-sync' || target.id === 'btn-open-cloud-sync-body') {
          openCloudSyncModal();
          return;
        }
        if (target.id === 'btn-body-sync-now') {
          CloudSync.syncNow('auto', { silent: false }).then(function () {
            if (uiState.activeTab === 'body') renderApp();
          });
          return;
        }
        if (target.id === 'btn-cloud-connect') {
          const tokEl = document.getElementById('cloud-sync-token');
          const gistEl = document.getElementById('cloud-sync-gist-id');
          const rawToken = tokEl ? tokEl.value.trim() : '';
          const rawGistId = gistEl ? gistEl.value.trim() : '';
          if (!rawToken) {
            showToast('请先粘贴 GitHub Token 或另一台设备的配对口令');
            return;
          }
          target.disabled = true;
          target.textContent = '正在连接云端...';
          CloudSync.connect(rawToken, rawGistId).then(function (res) {
            const msg = res.action === 'created'
              ? '已创建私有云端档案并上传本机数据！现在可复制手机配对链接同步到手机。'
              : (res.action === 'pulled'
                ? '已连接云端档案并自动拉取最新记录！'
                : '已连接云端档案并同步本机最新记录！');
            showToast(msg);
            document.getElementById('modal-body').innerHTML = renderCloudSyncModalBody();
            if (uiState.activeTab === 'body') renderApp();
          }).catch(function (err) {
            showToast('连接失败：' + (err.message || '请检查 Token 权限与网络'));
            document.getElementById('modal-body').innerHTML = renderCloudSyncModalBody();
          });
          return;
        }
        if (target.id === 'btn-cloud-sync-now' || target.id === 'btn-cloud-force-push' || target.id === 'btn-cloud-force-pull') {
          const dir = target.id === 'btn-cloud-force-push' ? 'push' : (target.id === 'btn-cloud-force-pull' ? 'pull' : 'auto');
          CloudSync.syncNow(dir, { silent: false }).then(function () {
            const modalEl = document.getElementById('app-modal');
            if (modalEl && !modalEl.classList.contains('hidden')) {
              document.getElementById('modal-body').innerHTML = renderCloudSyncModalBody();
            }
            if (uiState.activeTab === 'body') renderApp();
          });
          return;
        }
        if (target.id === 'btn-copy-pairing-url') {
          const url = CloudSync.buildPairingUrl();
          copyTextWithFeedback(url, '已复制手机一键配对链接！发到手机浏览器打开即可自动同步');
          return;
        }
        if (target.id === 'btn-copy-pairing-code') {
          const code = CloudSync.buildPairingCode();
          copyTextWithFeedback(code, '已复制配对口令！在手机「云同步」输入框粘贴即可绑定');
          return;
        }
        if (target.id === 'btn-cloud-disconnect') {
          CloudSync.disconnect();
          showToast('已断开本机云同步（本机与云端数据均已保留）');
          document.getElementById('modal-body').innerHTML = renderCloudSyncModalBody();
          if (uiState.activeTab === 'body') renderApp();
          return;
        }

        // Clear Demo Mode
        if (target.id === 'btn-clear-demo') {
          const blank = createBlankState();
          blank.theme = appState.theme;
          blank.profile = Object.assign({}, appState.profile);
          blank.activePlanId = appState.activePlanId;
          appState = blank;
          persistState();
          renderApp();
          showToast('已清空示例数据，欢迎开始你的真实健身记录！');
          return;
        }

        // Timer Bar Controls
        if (target.id === 'btn-toggle-timer' || target.id === 'btn-aw-sticky-timer') {
          uiState.timer.visible = !uiState.timer.visible;
          RestTimer.syncDOM();
          return;
        }
        if (target.id === 'btn-toggle-wakelock') {
          if (uiState.wakeLockWanted) {
            WakeLockManager.release(true);
            showToast('已关闭训练屏幕常亮');
          } else {
            WakeLockManager.acquire().then(function (ok) {
              showToast(ok ? '已开启屏幕常亮（训练期间尽量不自动息屏）' : '当前浏览器不支持原生屏幕常亮，已记录偏好');
            });
          }
          return;
        }
        if (target.hasAttribute('data-scroll-aw-ex')) {
          const cardEl = document.getElementById('aw-ex-card-' + target.getAttribute('data-scroll-aw-ex'));
          if (cardEl && cardEl.scrollIntoView) cardEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        if (target.id === 'btn-timer-close') {
          stopTimerVibration();
          uiState.timer.visible = false;
          RestTimer.syncDOM();
          return;
        }
        if (target.id === 'btn-timer-vibrate') {
          uiState.timer.vibrateEnabled = !uiState.timer.vibrateEnabled;
          if (uiState.timer.vibrateEnabled) {
            triggerTimerVibration(60);
            showToast('已开启计时结束震动提醒（需设备支持震动）');
          } else {
            stopTimerVibration();
            showToast('已关闭计时结束震动提醒');
          }
          RestTimer.syncDOM();
          return;
        }
        if (target.hasAttribute('data-timer-preset')) {
          RestTimer.start(Number(target.getAttribute('data-timer-preset')));
          return;
        }
        if (target.hasAttribute('data-timer-delta')) {
          RestTimer.adjust(Number(target.getAttribute('data-timer-delta')));
          return;
        }
        if (target.id === 'btn-timer-start-pause') {
          if (uiState.timer.running) RestTimer.pause();
          else RestTimer.start();
          return;
        }
        if (target.id === 'btn-timer-reset') {
          RestTimer.reset();
          return;
        }
        if (target.hasAttribute('data-start-rest')) {
          RestTimer.start(Number(target.getAttribute('data-start-rest')) || 90);
          return;
        }
        if (target.hasAttribute('data-start-mobility-timer')) {
          const sec = Number(target.getAttribute('data-start-mobility-timer')) || 30;
          const label = target.getAttribute('data-mobility-label') || '拉伸/热身倒计时';
          RestTimer.start(sec, label);
          showToast('已开启 ' + sec + ' 秒' + label + '（结束自动铃声+震动）');
          return;
        }

        // Modal Close
        if (target.id === 'btn-close-modal') {
          closeModal();
          return;
        }

        // Open Exercise Detail Modal
        if (target.hasAttribute('data-open-ex')) {
          openExerciseModal(target.getAttribute('data-open-ex'));
          return;
        }
        if (target.hasAttribute('data-add-ex-workout')) {
          addExerciseToActiveWorkout(target.getAttribute('data-add-ex-workout'));
          closeModal();
          uiState.activeTab = 'workout';
          renderApp();
          return;
        }

        // Fitness Glossary Actions (Synced across Exercises, Plans & Workout)
        if (target.hasAttribute('data-open-term')) {
          openGlossaryModal(target.getAttribute('data-open-term'));
          return;
        }
        if (target.hasAttribute('data-open-glossary-all')) {
          openGlossaryBrowserModal();
          return;
        }
        if (target.hasAttribute('data-goto-glossary')) {
          closeModal();
          uiState.activeTab = 'exercises';
          uiState.exViewMode = 'glossary';
          renderApp();
          return;
        }
        if (target.hasAttribute('data-ex-view')) {
          uiState.exViewMode = target.getAttribute('data-ex-view') || 'exercises';
          renderApp();
          return;
        }
        if (target.hasAttribute('data-glossary-cat')) {
          uiState.glossaryFilters.category = target.getAttribute('data-glossary-cat') || 'all';
          renderApp();
          return;
        }
        if (target.hasAttribute('data-modal-glossary-cat')) {
          uiState.glossaryFilters.category = target.getAttribute('data-modal-glossary-cat') || 'all';
          document.getElementById('modal-body').innerHTML = renderGlossaryBrowserModalBody();
          return;
        }

        // Dashboard Water & Workout
        if (target.hasAttribute('data-water-delta')) {
          const today = getLocalDateStr();
          if (!appState.habits[today]) appState.habits[today] = { waterMl: 0, steps: 0, sleepHours: 7.5 };
          appState.habits[today].waterMl = Math.max(0, (appState.habits[today].waterMl || 0) + Number(target.getAttribute('data-water-delta')));
          persistState();
          renderApp();
          return;
        }
        if (target.id === 'btn-dash-start-workout') {
          if (appState.activeWorkout) {
            uiState.activeTab = 'workout';
            renderApp();
          } else {
            const plan = getPlanWithOverrides(appState.activePlanId);
            const dIdx = getWeekdayIndex(getLocalDateStr());
            if (!plan.days[dIdx].isRest) {
              startWorkoutFromPlan(appState.activePlanId, dIdx);
            } else {
              appState.activeWorkout = { id: 'w_' + Date.now(), date: getLocalDateStr(), title: '自由加练记录', startedAt: Date.now(), exercises: [], cardio: [] };
              persistState();
              uiState.activeTab = 'workout';
              renderApp();
            }
          }
          return;
        }
        if (target.id === 'btn-dash-quick-cardio') {
          uiState.activeTab = 'workout';
          renderApp();
          const cardEl = document.getElementById('cardio-checkin-card');
          if (cardEl && cardEl.scrollIntoView) cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          return;
        }
        if (target.id === 'btn-dash-quick-weight') {
          const inp = document.getElementById('dash-quick-weight-input');
          const wt = Number(inp && inp.value);
          if (!wt || wt < 25 || wt > 250) {
            showToast('请填写合理的体重数值 (25–250 kg)');
            return;
          }
          const dStr = getLocalDateStr();
          const rounded = round1(wt);
          const existing = (appState.bodyLogs || []).find(function (b) { return b.date === dStr; }) || {};
          const rec = Object.assign({
            id: existing.id || ('b_' + Date.now()),
            date: dStr,
            bodyFat: existing.bodyFat || '',
            waist: existing.waist || '',
            hip: existing.hip || '',
            chest: existing.chest || '',
            arm: existing.arm || '',
            thigh: existing.thigh || '',
            note: existing.note || '总览快录'
          }, { weight: rounded });
          appState.bodyLogs = (appState.bodyLogs || []).filter(function (b) { return b.date !== dStr; });
          appState.bodyLogs.push(rec);
          appState.profile.weight = rounded;
          persistState();
          renderApp();
          showToast('已记录今日空腹体重 ' + rounded + ' kg' + (appState.activeWorkout ? '（可在训练打卡点「重算重量」同步）' : ''));
          return;
        }

        // Calculator Apply
        if (target.id === 'btn-apply-calc') {
          if (uiState.calculatorPreview) {
            appState.profile = Object.assign({}, appState.profile, uiState.calculatorPreview);
            persistState();
            renderApp();
            showToast('已更新个人每日热量与三大营养素目标！' + (appState.activeWorkout ? '（可在训练打卡点「重算重量」同步）' : ''));
          } else {
            showToast('当前目标已是最新的设定');
          }
          return;
        }

        // Plans Actions
        if (target.hasAttribute('data-plan-cat-filter')) {
          uiState.planCategoryFilter = target.getAttribute('data-plan-cat-filter') || 'all';
          renderApp();
          return;
        }
        if (target.hasAttribute('data-preview-plan')) {
          uiState.selectedPlanPreview = target.getAttribute('data-preview-plan');
          renderApp();
          return;
        }
        if (target.hasAttribute('data-activate-plan')) {
          const pid = target.getAttribute('data-activate-plan');
          appState.activePlanId = pid;
          uiState.selectedPlanPreview = pid;
          persistState();
          renderApp();
          showToast('已切换启用新训练方案！');
          return;
        }
        if (target.hasAttribute('data-plan-day')) {
          uiState.selectedPlanDayIdx = Number(target.getAttribute('data-plan-day'));
          renderApp();
          return;
        }
        if (target.hasAttribute('data-start-plan-day')) {
          const parts = target.getAttribute('data-start-plan-day').split(':');
          startWorkoutFromPlan(parts[0], Number(parts[1]));
          return;
        }
        if (target.hasAttribute('data-toggle-plan-rest')) {
          const parts = target.getAttribute('data-toggle-plan-rest').split(':');
          const pid = parts[0], dIdx = Number(parts[1]);
          const plan = getPlanWithOverrides(pid);
          const day = plan.days[dIdx];
          if (!appState.planOverrides[pid]) appState.planOverrides[pid] = {};
          appState.planOverrides[pid][dIdx] = Object.assign({}, day, { isRest: !day.isRest });
          persistState();
          renderApp();
          return;
        }
        if (target.hasAttribute('data-remove-plan-ex')) {
          const parts = target.getAttribute('data-remove-plan-ex').split(':');
          const pid = parts[0], dIdx = Number(parts[1]), eIdx = Number(parts[2]);
          const plan = getPlanWithOverrides(pid);
          const nextEx = plan.days[dIdx].exercises.slice();
          nextEx.splice(eIdx, 1);
          if (!appState.planOverrides[pid]) appState.planOverrides[pid] = {};
          appState.planOverrides[pid][dIdx] = Object.assign({}, plan.days[dIdx], { exercises: nextEx });
          persistState();
          renderApp();
          return;
        }
        if (target.hasAttribute('data-add-plan-ex')) {
          const parts = target.getAttribute('data-add-plan-ex').split(':');
          const pid = parts[0], dIdx = Number(parts[1]);
          const sel = document.getElementById('plan-add-ex-select');
          if (!sel) return;
          const ex = EXERCISE_MAP[sel.value];
          if (!ex) return;
          const plan = getPlanWithOverrides(pid);
          const nextEx = plan.days[dIdx].exercises.slice();
          nextEx.push({ exerciseId: ex.id, sets: ex.defaultSets, reps: ex.defaultReps, rpe: 8, restSec: ex.restSec || 60 });
          if (!appState.planOverrides[pid]) appState.planOverrides[pid] = {};
          appState.planOverrides[pid][dIdx] = Object.assign({}, plan.days[dIdx], { isRest: false, exercises: nextEx });
          persistState();
          renderApp();
          showToast('已添加动作「' + ex.name + '」到课表');
          return;
        }

        // Exercise Filters
        if (target.hasAttribute('data-muscle-pick')) {
          const m = target.getAttribute('data-muscle-pick');
          uiState.exFilters.muscle = (uiState.exFilters.muscle === m && m !== 'all') ? 'all' : m;
          renderApp();
          return;
        }

        // Active Workout & Cardio Check-in Actions
        if (target.id === 'btn-load-today-workout') {
          startWorkoutFromPlan(appState.activePlanId, getWeekdayIndex(getLocalDateStr()));
          return;
        }
        if (target.id === 'btn-start-blank-workout') {
          appState.activeWorkout = { id: 'w_' + Date.now(), date: getLocalDateStr(), title: '自由力量/有氧训练', startedAt: Date.now(), exercises: [], cardio: [] };
          persistState();
          renderApp();
          return;
        }
        if (target.id === 'btn-jump-cardio-checkin') {
          const cardEl = document.getElementById('cardio-checkin-card');
          if (cardEl && cardEl.scrollIntoView) cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          const minEl = document.getElementById('cardio-minutes');
          if (minEl) minEl.focus();
          return;
        }
        if (target.hasAttribute('data-cardio-cat')) {
          const cat = target.getAttribute('data-cardio-cat') || 'ball';
          uiState.cardioDraft.category = cat;
          if (cat !== 'custom') {
            const curSp = CARDIO_SPORT_MAP[uiState.cardioDraft.sportId];
            if (!curSp || curSp.category !== cat) {
              const firstSp = CARDIO_SPORTS.find(function (s) { return s.category === cat; }) || CARDIO_SPORTS[0];
              if (firstSp) {
                uiState.cardioDraft.sportId = firstSp.id;
                uiState.cardioDraft.minutes = firstSp.defaultMin;
              }
            }
          }
          renderApp();
          return;
        }
        if (target.hasAttribute('data-pick-cardio-sport')) {
          const spId = target.getAttribute('data-pick-cardio-sport');
          const sp = CARDIO_SPORT_MAP[spId];
          if (sp) {
            uiState.cardioDraft.sportId = sp.id;
            uiState.cardioDraft.category = sp.category;
            uiState.cardioDraft.minutes = sp.defaultMin;
          }
          renderApp();
          return;
        }
        if (target.hasAttribute('data-cardio-intensity')) {
          uiState.cardioDraft.intensity = target.getAttribute('data-cardio-intensity') || 'moderate';
          renderApp();
          return;
        }
        if (target.hasAttribute('data-cardio-quick-min')) {
          uiState.cardioDraft.minutes = Math.max(1, Number(target.getAttribute('data-cardio-quick-min')) || 30);
          renderApp();
          return;
        }
        if (target.hasAttribute('data-workout-hist-filter')) {
          uiState.workoutHistoryFilter = target.getAttribute('data-workout-hist-filter') || 'all';
          renderApp();
          return;
        }
        if (target.id === 'btn-save-cardio-checkin' || target.id === 'btn-attach-cardio-to-aw') {
          const d = uiState.cardioDraft;
          const dateEl = document.getElementById('cardio-date');
          const minEl = document.getElementById('cardio-minutes');
          const distEl = document.getElementById('cardio-distance');
          const hrEl = document.getElementById('cardio-hr');
          const noteEl = document.getElementById('cardio-note');
          const cnEl = document.getElementById('cardio-custom-name');
          const cmEl = document.getElementById('cardio-custom-met');
          if (dateEl && dateEl.value) d.date = dateEl.value;
          if (minEl && Number(minEl.value) > 0) d.minutes = Math.max(1, Number(minEl.value));
          if (distEl) d.distanceKm = distEl.value;
          if (hrEl) d.avgHr = hrEl.value;
          if (noteEl) d.note = noteEl.value;
          if (cnEl) d.customName = cnEl.value;
          if (cmEl && Number(cmEl.value) > 0) d.customMet = Math.max(1, Number(cmEl.value));

          if (d.category === 'custom' && !(d.customName || '').trim()) {
            showToast('请输入自定义有氧项目名称');
            if (cnEl) cnEl.focus();
            return;
          }
          const meta = getCardioDraftMeta();
          const distNum = Number(d.distanceKm);
          const hrNum = Number(d.avgHr);
          const noteStr = (d.note || '').trim();
          const dateStr = d.date || getLocalDateStr();
          const cardioItem = {
            sportId: meta.isCustom ? 'custom' : meta.sport.id,
            category: d.category,
            name: meta.name,
            intensity: d.intensity || 'moderate',
            intensityLabel: meta.est.intensityLabel,
            minutes: meta.est.minutes,
            met: meta.est.effMet,
            kcal: meta.est.kcal,
            distanceKm: distNum > 0 ? round1(distNum) : '',
            avgHr: hrNum > 0 ? Math.round(hrNum) : '',
            note: noteStr
          };

          if (target.id === 'btn-attach-cardio-to-aw') {
            if (!appState.activeWorkout) return;
            if (!Array.isArray(appState.activeWorkout.cardio)) appState.activeWorkout.cardio = [];
            appState.activeWorkout.cardio.push(cardioItem);
            d.note = '';
            d.distanceKm = '';
            d.avgHr = '';
            persistState();
            renderApp();
            showToast('已追加有氧：' + cardioItem.name + ' ' + cardioItem.minutes + '分钟 (-' + cardioItem.kcal + ' kcal)');
            return;
          }

          appState.workouts.push({
            id: 'c_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            type: 'cardio',
            date: dateStr,
            title: meta.name + ' · 有氧打卡',
            durationMin: cardioItem.minutes,
            caloriesBurned: cardioItem.kcal,
            exercises: [],
            cardio: [cardioItem],
            note: noteStr
          });
          d.note = '';
          d.distanceKm = '';
          d.avgHr = '';
          persistState();
          renderApp();

          const wkAfter = getWeeklyCardioSummary();
          openModal('有氧运动打卡完成！', dateStr + ' · ' + meta.icon + ' ' + meta.name,
            '<div class="space-y-3">' +
              '<div class="grid grid-3" style="gap:10px">' +
                '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-12 text-muted">运动时长</div><div class="fs-20 fw-700 tabular">' + cardioItem.minutes + ' 分钟</div></div>' +
                '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-12 text-muted">强度 · MET</div><div class="fs-16 fw-700 tabular">' + escapeHtml(cardioItem.intensityLabel.split(' ')[0]) + ' · ' + cardioItem.met + '</div></div>' +
                '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-12 text-muted">估算消耗</div><div class="fs-20 fw-700 tabular text-primary">-' + cardioItem.kcal + ' kcal</div></div>' +
              '</div>' +
              ((cardioItem.distanceKm || cardioItem.avgHr || noteStr)
                ? '<div class="fs-12 text-muted">' +
                    (cardioItem.distanceKm ? ('距离：' + cardioItem.distanceKm + ' km　') : '') +
                    (cardioItem.avgHr ? ('平均心率：' + cardioItem.avgHr + ' bpm　') : '') +
                    (noteStr ? ('备注：' + escapeHtml(noteStr)) : '') +
                  '</div>'
                : '') +
              '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-13">近 7 天累计有氧 <strong>' + wkAfter.sessionsCount + '</strong> 次，共 <strong>' + wkAfter.totalMin + ' 分钟</strong> / <strong>-' + wkAfter.totalKcal + ' kcal</strong>，已自动同步至每日热量支出与坚持热力图！</div></div>' +
            '</div>'
          );
          return;
        }
        if (target.id === 'btn-cancel-workout') {
          const prevAw = appState.activeWorkout ? JSON.parse(JSON.stringify(appState.activeWorkout)) : null;
          appState.activeWorkout = null;
          WakeLockManager.release(true);
          persistState();
          renderApp();
          showToast('已放弃本次未完成训练', prevAw ? {
            undoLabel: '撤销',
            onUndo: function () {
              appState.activeWorkout = prevAw;
              uiState.activeTab = 'workout';
              persistState();
              renderApp();
              showToast('已恢复未完成训练');
            }
          } : undefined);
          return;
        }
        if (target.id === 'btn-aw-add-ex') {
          const sel = document.getElementById('aw-add-ex-select');
          if (sel) {
            addExerciseToActiveWorkout(sel.value);
            renderApp();
          }
          return;
        }
        if (target.id === 'btn-aw-add-cardio') {
          const sel = document.getElementById('aw-cardio-type');
          const intSel = document.getElementById('aw-cardio-intensity');
          const minInput = document.getElementById('aw-cardio-min');
          if (!sel || !minInput || !appState.activeWorkout) return;
          const intKey = (intSel && intSel.value) || 'moderate';
          const sp = CARDIO_SPORT_MAP[sel.value];
          let sportId = 'custom', category = 'custom', name = '', baseMet = 5.5;
          if (sp) {
            sportId = sp.id;
            category = sp.category;
            name = sp.name;
            baseMet = sp.met;
          } else {
            const parts = String(sel.value || '').split('|');
            name = parts[0] || '有氧运动';
            baseMet = Number(parts[1]) || 5.5;
          }
          const minutes = Math.max(1, Number(minInput.value) || 30);
          const est = calcCardioEstimate(baseMet, intKey, minutes, appState.profile.weight);
          appState.activeWorkout.cardio.push({
            sportId: sportId,
            category: category,
            name: name,
            intensity: intKey,
            intensityLabel: est.intensityLabel,
            minutes: est.minutes,
            met: est.effMet,
            kcal: est.kcal
          });
          persistState();
          renderApp();
          showToast('已记录有氧：' + name + ' ' + est.minutes + '分钟 (-' + est.kcal + ' kcal)');
          return;
        }
        if (target.hasAttribute('data-del-aw-cardio')) {
          const idx = Number(target.getAttribute('data-del-aw-cardio'));
          appState.activeWorkout.cardio.splice(idx, 1);
          persistState();
          renderApp();
          return;
        }
        if (target.id === 'btn-recalc-aw-weights') {
          const aw = appState.activeWorkout;
          if (!aw) return;
          const wCtx = buildInsightsContext();
          const assessCtx = INSIGHTS.computeAssessmentWeightContext ? INSIGHTS.computeAssessmentWeightContext(wCtx) : null;
          (aw.exercises || []).forEach(function (item) {
            const firstSet = (item.sets && item.sets[0]) || { reps: 10, rpe: 8 };
            const rec0 = INSIGHTS.recommendExerciseWeight
              ? INSIGHTS.recommendExerciseWeight(wCtx, item.exerciseId, firstSet.reps, firstSet.rpe, { assessmentCtx: assessCtx, preferHistory: false })
              : { weight: 0, unit: '配重', source: 'assessment', modifiers: [], summary: '' };
            item.recommendedWeight = rec0.weight;
            item.weightBasis = rec0.summary;
            item.weightUnit = rec0.unit;
            item.weightSource = rec0.source;
            item.weightModifiers = rec0.modifiers;
            (item.sets || []).forEach(function (st) {
              if (st.done) return;
              const recSt = INSIGHTS.recommendExerciseWeight
                ? INSIGHTS.recommendExerciseWeight(wCtx, item.exerciseId, st.reps || 10, st.rpe || 8, { assessmentCtx: assessCtx, preferHistory: false })
                : rec0;
              st.weight = recSt.weight;
            });
          });
          if (assessCtx) aw.weightProfileSummary = assessCtx.summaryText;
          persistState();
          renderApp();
          showToast('已按体重（' + (assessCtx ? assessCtx.weightKg : appState.profile.weight) + 'kg）与评估重算全部未完成组重量');
          return;
        }
        if (target.hasAttribute('data-recalc-ex-weight')) {
          const exIdx = Number(target.getAttribute('data-recalc-ex-weight'));
          const aw = appState.activeWorkout;
          const item = aw && aw.exercises && aw.exercises[exIdx];
          if (!item) return;
          const wCtx = buildInsightsContext();
          const assessCtx = INSIGHTS.computeAssessmentWeightContext ? INSIGHTS.computeAssessmentWeightContext(wCtx) : null;
          const firstSet = (item.sets && item.sets[0]) || { reps: 10, rpe: 8 };
          const rec0 = INSIGHTS.recommendExerciseWeight
            ? INSIGHTS.recommendExerciseWeight(wCtx, item.exerciseId, firstSet.reps, firstSet.rpe, { assessmentCtx: assessCtx, preferHistory: false })
            : { weight: 0, unit: '配重', source: 'assessment', modifiers: [], summary: '' };
          item.recommendedWeight = rec0.weight;
          item.weightBasis = rec0.summary;
          item.weightUnit = rec0.unit;
          item.weightSource = rec0.source;
          item.weightModifiers = rec0.modifiers;
          (item.sets || []).forEach(function (st) {
            if (st.done) return;
            const recSt = INSIGHTS.recommendExerciseWeight
              ? INSIGHTS.recommendExerciseWeight(wCtx, item.exerciseId, st.reps || 10, st.rpe || 8, { assessmentCtx: assessCtx, preferHistory: false })
              : rec0;
            st.weight = recSt.weight;
          });
          if (assessCtx) aw.weightProfileSummary = assessCtx.summaryText;
          const exMeta = EXERCISE_MAP[item.exerciseId];
          persistState();
          renderApp();
          showToast('已重算「' + (exMeta ? exMeta.name : item.exerciseId) + '」推荐重量：' + (rec0.weight > 0 ? (rec0.weight + ' kg（' + rec0.unit + '）') : '徒手自重'));
          return;
        }
        if (target.hasAttribute('data-apply-prog-weight')) {
          const parts = target.getAttribute('data-apply-prog-weight').split(':');
          const exIdx = Number(parts[0]);
          const nextWt = Math.max(0, Number(parts[1]) || 0);
          const aw = appState.activeWorkout;
          const item = aw && aw.exercises && aw.exercises[exIdx];
          if (!item || nextWt <= 0) return;
          (item.sets || []).forEach(function (st) {
            if (st.done || st.setType === 'warmup') return;
            st.weight = nextWt;
          });
          item.recommendedWeight = nextWt;
          persistState();
          renderApp();
          showToast('已按双渐进超负荷规则调升本动作未完成正式组至 ' + nextWt + ' kg！');
          return;
        }
        if (target.hasAttribute('data-cycle-set-type')) {
          const parts = target.getAttribute('data-cycle-set-type').split(':');
          const exIdx = Number(parts[0]), sIdx = Number(parts[1]);
          const item = appState.activeWorkout && appState.activeWorkout.exercises && appState.activeWorkout.exercises[exIdx];
          const st = item && item.sets && item.sets[sIdx];
          if (!st) return;
          const curT = st.setType || 'working';
          const nextT = PRO.nextSetType ? PRO.nextSetType(curT) : (curT === 'working' ? 'warmup' : 'working');
          st.setType = nextT;
          persistState();
          renderApp();
          const tMeta = (PRO.SET_TYPES && PRO.SET_TYPES[nextT]) || { label: nextT };
          showToast('第 ' + (sIdx + 1) + ' 组已切换为：' + tMeta.label);
          return;
        }
        if (target.hasAttribute('data-add-warmup-set')) {
          const exIdx = Number(target.getAttribute('data-add-warmup-set'));
          const exItem = appState.activeWorkout && appState.activeWorkout.exercises && appState.activeWorkout.exercises[exIdx];
          if (!exItem) return;
          const workSet = (exItem.sets || []).find(function (s) { return s.setType !== 'warmup'; }) || exItem.sets[0] || { weight: 20, reps: 10 };
          const wBase = Number(workSet.weight) || 0;
          const warmWt = wBase > 0 ? Math.max(0, Math.round((wBase * 0.5) / 2.5) * 2.5) : 0;
          let insertIdx = 0;
          while (insertIdx < exItem.sets.length && exItem.sets[insertIdx].setType === 'warmup') insertIdx++;
          exItem.sets.splice(insertIdx, 0, { weight: warmWt, reps: 10, rpe: 5.5, setType: 'warmup', done: false });
          persistState();
          renderApp();
          showToast('已加入热身组 (W · ' + (warmWt > 0 ? (warmWt + 'kg × 10次') : '徒手') + ' · 不计入正式容量)');
          return;
        }
        if (target.hasAttribute('data-add-drop-set')) {
          const exIdx = Number(target.getAttribute('data-add-drop-set'));
          const exItem = appState.activeWorkout && appState.activeWorkout.exercises && appState.activeWorkout.exercises[exIdx];
          if (!exItem) return;
          const lastSet = exItem.sets[exItem.sets.length - 1] || { weight: exItem.recommendedWeight || 20, reps: 10 };
          const baseWt = Number(lastSet.weight) || 0;
          const dropWt = baseWt > 0 ? Math.max(0, Math.round((baseWt * 0.75) / 2.5) * 2.5) : 0;
          exItem.sets.push({ weight: dropWt, reps: Math.min(20, (Number(lastSet.reps) || 10) + 2), rpe: 9.5, setType: 'drop', done: false });
          persistState();
          renderApp();
          showToast('已加入递减组 (D · ' + (dropWt > 0 ? (dropWt + 'kg') : '徒手') + ' · 计容量不计1RM)');
          return;
        }
        if (target.hasAttribute('data-add-set')) {
          const exIdx = Number(target.getAttribute('data-add-set'));
          const exItem = appState.activeWorkout.exercises[exIdx];
          const fallbackWt = exItem.recommendedWeight !== undefined ? exItem.recommendedWeight : 0;
          const lastSet = exItem.sets[exItem.sets.length - 1] || { weight: fallbackWt, reps: 10, rpe: 8 };
          exItem.sets.push({ weight: lastSet.weight, reps: lastSet.reps, rpe: lastSet.rpe || 8, setType: 'working', done: false });
          persistState();
          renderApp();
          return;
        }
        if (target.hasAttribute('data-del-set')) {
          const parts = target.getAttribute('data-del-set').split(':');
          const exIdx = Number(parts[0]), sIdx = Number(parts[1]);
          appState.activeWorkout.exercises[exIdx].sets.splice(sIdx, 1);
          persistState();
          renderApp();
          return;
        }
        if (target.hasAttribute('data-del-aw-ex')) {
          const rmIdx = Number(target.getAttribute('data-del-aw-ex'));
          const removedEx = appState.activeWorkout && appState.activeWorkout.exercises ? appState.activeWorkout.exercises.splice(rmIdx, 1)[0] : null;
          persistState();
          renderApp();
          if (removedEx) {
            const exMeta = EXERCISE_MAP[removedEx.exerciseId];
            showToast('已移除动作：' + (exMeta ? exMeta.name : removedEx.exerciseId), {
              undoLabel: '撤销',
              onUndo: function () {
                if (!appState.activeWorkout || !Array.isArray(appState.activeWorkout.exercises)) return;
                appState.activeWorkout.exercises.splice(Math.min(rmIdx, appState.activeWorkout.exercises.length), 0, removedEx);
                persistState();
                renderApp();
                showToast('已恢复该动作');
              }
            });
          }
          return;
        }
        if (target.hasAttribute('data-move-aw-ex')) {
          const parts = target.getAttribute('data-move-aw-ex').split(':');
          const idx = Number(parts[0]), delta = Number(parts[1]);
          const list = appState.activeWorkout.exercises;
          const targetIdx = idx + delta;
          if (targetIdx >= 0 && targetIdx < list.length) {
            const tmp = list[idx];
            list[idx] = list[targetIdx];
            list[targetIdx] = tmp;
            persistState();
            renderApp();
          }
          return;
        }
        if (target.hasAttribute('data-step-aw-ex')) {
          const parts = target.getAttribute('data-step-aw-ex').split(':');
          const exIdx = Number(parts[0]), dir = Number(parts[1]) >= 0 ? 1 : -1;
          const aw = appState.activeWorkout;
          const item = aw && aw.exercises && aw.exercises[exIdx];
          if (!item) return;
          const ex = EXERCISE_MAP[item.exerciseId];
          let changed = 0;
          (item.sets || []).forEach(function (st) {
            if (st.done || st.setType === 'warmup') return;
            const cur = Number(st.weight) || 0;
            let step = 2.5;
            if (ex && ex.equipment === 'dumbbell') step = (dir < 0 && cur <= 10) || (dir > 0 && cur < 10) ? 1 : 2;
            else if (ex && ex.equipment === 'machine') step = (dir < 0 && cur <= 30) || (dir > 0 && cur < 30) ? 2.5 : 5;
            const nextWt = Math.max(0, Math.round((cur + dir * step) * 100) / 100);
            st.weight = nextWt;
            changed++;
          });
          const firstUndone = (item.sets || []).find(function (s) { return !s.done && s.setType !== 'warmup'; }) || (item.sets && item.sets[0]);
          if (firstUndone) item.recommendedWeight = Number(firstUndone.weight) || 0;
          persistState();
          renderApp();
          if (changed > 0 && firstUndone) {
            showToast('未完成正式组已微调至 ' + firstUndone.weight + ' kg');
          }
          return;
        }
        if (target.hasAttribute('data-sync-sets-first')) {
          const exIdx = Number(target.getAttribute('data-sync-sets-first'));
          const aw = appState.activeWorkout;
          const item = aw && aw.exercises && aw.exercises[exIdx];
          if (!item || !item.sets || item.sets.length === 0) return;
          const s0 = item.sets.find(function (s) { return s.setType !== 'warmup'; }) || item.sets[0];
          item.sets.forEach(function (st) {
            if (st === s0 || st.done || st.setType === 'warmup') return;
            st.weight = s0.weight;
            st.reps = s0.reps;
          });
          persistState();
          renderApp();
          showToast('已按首组正式组（' + s0.weight + 'kg × ' + s0.reps + '次）同步剩余未完成组');
          return;
        }
        if (target.hasAttribute('data-swap-aw-ex')) {
          openSwapExerciseModal(Number(target.getAttribute('data-swap-aw-ex')));
          return;
        }
        if (target.hasAttribute('data-confirm-swap-ex')) {
          const parts = target.getAttribute('data-confirm-swap-ex').split(':');
          const exIdx = Number(parts[0]);
          const newId = parts[1];
          const aw = appState.activeWorkout;
          const item = aw && aw.exercises && aw.exercises[exIdx];
          const newEx = EXERCISE_MAP[newId];
          if (!item || !newEx) { closeModal(); return; }
          const wCtx = buildInsightsContext();
          const assessCtx = INSIGHTS.computeAssessmentWeightContext ? INSIGHTS.computeAssessmentWeightContext(wCtx) : null;
          const repBase = (item.sets && item.sets[0] && item.sets[0].reps) || parseInt(String(newEx.defaultReps), 10) || 10;
          const rpeBase = (item.sets && item.sets[0] && item.sets[0].rpe) || 8;
          const rec = INSIGHTS.recommendExerciseWeight
            ? INSIGHTS.recommendExerciseWeight(wCtx, newId, repBase, rpeBase, { assessmentCtx: assessCtx, preferHistory: true })
            : { weight: (newEx.equipment === 'bodyweight' ? 0 : 20), unit: '配重', source: 'assessment', modifiers: [], summary: '' };
          item.exerciseId = newId;
          item.coachCue = '';
          item.recommendedWeight = rec.weight;
          item.weightBasis = rec.summary;
          item.weightUnit = rec.unit;
          item.weightSource = rec.source;
          item.weightModifiers = rec.modifiers;
          (item.sets || []).forEach(function (st) {
            if (st.done) return;
            const recSt = INSIGHTS.recommendExerciseWeight
              ? INSIGHTS.recommendExerciseWeight(wCtx, newId, st.reps || repBase, st.rpe || rpeBase, { assessmentCtx: assessCtx, preferHistory: true })
              : rec;
            st.weight = recSt.weight;
          });
          persistState();
          closeModal();
          renderApp();
          showToast('已替换为「' + newEx.name + '」' + (rec.weight > 0 ? (' · 自动配重 ' + rec.weight + 'kg（' + rec.unit + '）') : ' · 徒手自重'));
          return;
        }
        if (target.id === 'btn-finish-workout' || target.id === 'btn-aw-sticky-finish') {
          const aw = appState.activeWorkout;
          if (!aw) return;
          const doneSets = aw.exercises.reduce(function (s, item) {
            return s + item.sets.filter(function (x) { return x.done && x.setType !== 'warmup'; }).length;
          }, 0);
          const anyDoneAtAll = aw.exercises.some(function (item) {
            return (item.sets || []).some(function (x) { return x.done; });
          });
          if (!anyDoneAtAll && (aw.cardio || []).length === 0) {
            showToast('请至少勾选完成一组动作或添加一条有氧记录');
            return;
          }
          const totalVol = Math.round(aw.exercises.reduce(function (s, item) {
            return s + item.sets.reduce(function (ss, st) {
              return (st.done && st.setType !== 'warmup') ? ss + (Number(st.weight) || 0) * (Number(st.reps) || 0) : ss;
            }, 0);
          }, 0));
          const cardioList = aw.cardio || [];
          const cardioKcal = cardioList.reduce(function (s, c) { return s + (Number(c.kcal) || 0); }, 0);
          const cardioMinTotal = cardioList.reduce(function (s, c) { return s + (Number(c.minutes) || 0); }, 0);
          const totalKcal = Math.round(doneSets * 11 + totalVol * 0.015) + cardioKcal;
          const elapsedMin = Math.max(15, Math.round((Date.now() - (aw.startedAt || Date.now())) / 60000));
          const durationMin = doneSets > 0 ? elapsedMin : Math.max(cardioMinTotal || 15, elapsedMin);

          // Check PRs (exclude warmup and drop sets)
          const prs = [];
          aw.exercises.forEach(function (item) {
            const prevBest = getWorkoutBestRecord(item.exerciseId).best1RM;
            let sessionMax = 0;
            item.sets.forEach(function (s) {
              if (s.done && s.setType !== 'warmup' && s.setType !== 'drop') {
                const est = CalcEngine.estimate1RM(s.weight, s.reps).avg;
                if (est > sessionMax) sessionMax = est;
              }
            });
            if (sessionMax > prevBest && prevBest > 0) {
              const ex = EXERCISE_MAP[item.exerciseId];
              if (ex) prs.push(ex.name + ' (新预估1RM: ' + sessionMax + 'kg)');
            }
          });

          appState.workouts.push({
            id: aw.id,
            type: doneSets > 0 ? 'strength' : 'cardio',
            date: aw.date,
            title: aw.title,
            durationMin: durationMin,
            caloriesBurned: totalKcal,
            exercises: aw.exercises,
            cardio: cardioList,
            note: (aw.note || '').trim()
          });
          appState.activeWorkout = null;
          uiState.timer.visible = false;
          WakeLockManager.release(true);
          RestTimer.pause();
          RestTimer.syncDOM();
          persistState();
          renderApp();

          openModal('训练打卡完成！', aw.date + ' · ' + aw.title,
            '<div class="space-y-3">' +
              '<div class="grid grid-3" style="gap:10px">' +
                '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-12 text-muted">有效组数</div><div class="fs-20 fw-700 tabular">' + doneSets + ' 组</div></div>' +
                '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-12 text-muted">总训练容量</div><div class="fs-20 fw-700 tabular">' + totalVol + ' kg</div></div>' +
                '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-12 text-muted">估算消耗</div><div class="fs-20 fw-700 tabular text-primary">' + totalKcal + ' kcal</div></div>' +
              '</div>' +
              (cardioList.length
                ? '<div class="card" style="background:var(--secondary);padding:12px;"><div class="fs-12 text-muted mb-1">包含有氧 / 球类运动：</div><div class="flex flex-wrap gap-1">' +
                    cardioList.map(function (c) {
                      return '<span class="badge badge-success">' + escapeHtml(c.name) + ' ' + c.minutes + '分 (-' + c.kcal + ' kcal)</span>';
                    }).join('') +
                  '</div></div>'
                : '') +
              (prs.length ? '<div class="card" style="border-color:var(--success);padding:12px;"><div class="fw-600 text-success">恭喜刷新个人力量纪录 (PR)！</div><ul style="margin:6px 0 0;padding-left:18px" class="fs-13">' + prs.map(function (x) { return '<li>' + escapeHtml(x) + '</li>'; }).join('') + '</ul></div>' : '<div class="fs-13 text-muted">表现稳健！已同步计入本周肌群容量热力图与每日热量消耗。</div>') +
            '</div>'
          );
          return;
        }
        if (target.hasAttribute('data-del-workout')) {
          const wid = target.getAttribute('data-del-workout');
          const rmIdx = (appState.workouts || []).findIndex(function (w) { return w.id === wid; });
          const removedWk = rmIdx >= 0 ? appState.workouts.splice(rmIdx, 1)[0] : null;
          persistState();
          renderApp();
          showToast('已删除该条训练记录', removedWk ? {
            undoLabel: '撤销',
            onUndo: function () {
              appState.workouts.splice(Math.min(rmIdx, appState.workouts.length), 0, removedWk);
              persistState();
              renderApp();
              showToast('已恢复该条训练记录');
            }
          } : undefined);
          return;
        }
        if (target.hasAttribute('data-cardio-goal')) {
          INSIGHTS.ensureExtendedState(appState);
          const gMin = Math.max(30, Math.min(1000, Number(target.getAttribute('data-cardio-goal')) || 150));
          appState.cardioWeeklyGoalMin = gMin;
          persistState();
          renderApp();
          showToast('已将每周有氧/球类目标设为 ' + gMin + ' 分钟');
          return;
        }
        if (target.id === 'btn-open-barbell-tool') {
          uiState.barbellTool = {
            targetKg: (uiState.barbellTool && uiState.barbellTool.targetKg) || 60,
            barKg: (uiState.barbellTool && uiState.barbellTool.barKg) || 20,
            exIdx: -1
          };
          openBarbellToolModal();
          return;
        }
        if (target.hasAttribute('data-open-barbell-for')) {
          const exIdx = Number(target.getAttribute('data-open-barbell-for'));
          let suggested = 60;
          if (appState.activeWorkout && appState.activeWorkout.exercises && appState.activeWorkout.exercises[exIdx]) {
            const sets = appState.activeWorkout.exercises[exIdx].sets || [];
            sets.forEach(function (s) {
              const wt = Number(s.weight) || 0;
              if (wt > suggested || suggested === 60) suggested = wt > 0 ? wt : suggested;
            });
          }
          uiState.barbellTool = {
            targetKg: Math.max(20, suggested),
            barKg: (uiState.barbellTool && uiState.barbellTool.barKg) || 20,
            exIdx: exIdx
          };
          openBarbellToolModal();
          return;
        }
        if (target.hasAttribute('data-barbell-preset')) {
          const tInput = document.getElementById('barbell-target-kg');
          if (tInput && Number(tInput.value) > 0) uiState.barbellTool.targetKg = Number(tInput.value);
          uiState.barbellTool.barKg = Number(target.getAttribute('data-barbell-preset')) || 20;
          refreshBarbellModalBody();
          return;
        }
        if (target.id === 'btn-apply-barbell-warmup') {
          const tInput = document.getElementById('barbell-target-kg');
          if (tInput && Number(tInput.value) > 0) uiState.barbellTool.targetKg = Number(tInput.value);
          const exIdx = uiState.barbellTool ? Number(uiState.barbellTool.exIdx) : -1;
          if (!appState.activeWorkout || exIdx < 0 || !appState.activeWorkout.exercises[exIdx]) {
            showToast('未找到关联动作');
            return;
          }
          const calc = INSIGHTS.calculateBarbellPlates(uiState.barbellTool.targetKg, uiState.barbellTool.barKg);
          const ramp = INSIGHTS.generateWarmupRamp(calc.actualTotal, calc.barKg).filter(function (r) { return !r.isWorking; });
          const exItem = appState.activeWorkout.exercises[exIdx];
          const warmupSets = ramp.map(function (r) {
            return { weight: r.weight, reps: r.reps, rpe: 6, done: false };
          });
          exItem.sets = warmupSets.concat(exItem.sets || []);
          persistState();
          closeModal();
          renderApp();
          showToast('已将该动作的 ' + warmupSets.length + ' 组渐进热身组插入最前面');
          return;
        }
        if (target.hasAttribute('data-view-workout')) {
          openWorkoutDetailModal(target.getAttribute('data-view-workout'));
          return;
        }
        if (target.id === 'btn-save-edited-workout') {
          const wk = (appState.workouts || []).find(function (w) { return w.id === uiState.editingWorkoutId; });
          if (!wk) {
            closeModal();
            return;
          }
          const titleEl = document.getElementById('edit-wk-title');
          const dateEl = document.getElementById('edit-wk-date');
          const durEl = document.getElementById('edit-wk-duration');
          const kcalEl = document.getElementById('edit-wk-kcal');
          if (titleEl && titleEl.value.trim()) wk.title = titleEl.value.trim();
          if (dateEl && dateEl.value) wk.date = dateEl.value;
          if (durEl) wk.durationMin = Math.max(0, Number(durEl.value) || 0);
          if (kcalEl) wk.caloriesBurned = Math.max(0, Number(kcalEl.value) || 0);

          document.querySelectorAll('[data-ew-ex][data-ew-set][data-ew-field]').forEach(function (inp) {
            const ei = Number(inp.getAttribute('data-ew-ex'));
            const si = Number(inp.getAttribute('data-ew-set'));
            const fd = inp.getAttribute('data-ew-field');
            const setObj = wk.exercises && wk.exercises[ei] && wk.exercises[ei].sets && wk.exercises[ei].sets[si];
            if (!setObj) return;
            if (fd === 'done') setObj.done = Boolean(inp.checked);
            else if (fd === 'weight') setObj.weight = Math.max(0, Number(inp.value) || 0);
            else if (fd === 'reps') setObj.reps = Math.max(0, Number(inp.value) || 0);
            else if (fd === 'rpe') setObj.rpe = Math.max(5, Math.min(10, Number(inp.value) || 8));
          });
          document.querySelectorAll('[data-ew-cidx][data-ew-cfield]').forEach(function (inp) {
            const ci = Number(inp.getAttribute('data-ew-cidx'));
            const fd = inp.getAttribute('data-ew-cfield');
            const cObj = wk.cardio && wk.cardio[ci];
            if (!cObj) return;
            if (fd === 'minutes') cObj.minutes = Math.max(0, Number(inp.value) || 0);
            else if (fd === 'kcal') cObj.kcal = Math.max(0, Number(inp.value) || 0);
          });

          persistState();
          closeModal();
          renderApp();
          showToast('已更新该条历史训练记录');
          return;
        }
        if (target.hasAttribute('data-repeat-workout')) {
          repeatWorkout(target.getAttribute('data-repeat-workout'));
          return;
        }

        // Nutrition Actions
        if (target.hasAttribute('data-nutr-date-delta')) {
          uiState.nutritionDate = addDaysStr(uiState.nutritionDate, Number(target.getAttribute('data-nutr-date-delta')));
          renderApp();
          return;
        }
        if (target.hasAttribute('data-food-add-mode')) {
          uiState.foodAddMode = target.getAttribute('data-food-add-mode') || 'search';
          renderApp();
          if (uiState.foodAddMode === 'search') {
            const searchEl = document.getElementById('food-search');
            if (searchEl) searchEl.focus();
          }
          return;
        }
        if (target.hasAttribute('data-food-cat')) {
          uiState.foodCategory = target.getAttribute('data-food-cat');
          renderApp();
          return;
        }
        if (target.hasAttribute('data-food-quick-kw')) {
          const kw = target.getAttribute('data-food-quick-kw') || '';
          uiState.foodAddMode = 'search';
          uiState.foodSearch = kw;
          uiState.foodNameLookup = { loading: false, query: '', result: null, error: '' };
          const hits = searchFoodsByName(kw, 'all');
          if (hits.length > 0) {
            uiState.selectedFoodId = hits[0].id;
            uiState.selectedFoodGrams = (hits[0].portions && hits[0].portions.length) ? hits[0].portions[0].grams : 100;
          }
          renderApp();
          const searchEl = document.getElementById('food-search');
          if (searchEl) { searchEl.focus(); searchEl.setSelectionRange(searchEl.value.length, searchEl.value.length); }
          return;
        }
        if (target.id === 'btn-clear-food-search') {
          uiState.foodSearch = '';
          uiState.foodNameLookup = { loading: false, query: '', result: null, error: '' };
          renderApp();
          const searchEl = document.getElementById('food-search');
          if (searchEl) searchEl.focus();
          return;
        }
        if (target.hasAttribute('data-select-food')) {
          const fid = target.getAttribute('data-select-food');
          uiState.selectedFoodId = fid;
          const fd = findFoodById(fid);
          if (fd && fd.portions && fd.portions.length) uiState.selectedFoodGrams = fd.portions[0].grams;
          else uiState.selectedFoodGrams = 100;
          renderApp();
          return;
        }
        if (target.hasAttribute('data-quick-log-food')) {
          const fid = target.getAttribute('data-quick-log-food');
          const g = Math.max(1, Number(target.getAttribute('data-quick-log-grams')) || 100);
          const fd = findFoodById(fid);
          if (!fd) return;
          const dStr = uiState.nutritionDate || getLocalDateStr();
          if (!appState.nutritionLogs[dStr]) appState.nutritionLogs[dStr] = [];
          const mealKey = uiState.selectedMeal || 'lunch';
          appState.nutritionLogs[dStr].push({
            id: 'f_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            meal: mealKey,
            foodId: fd.id,
            grams: g
          });
          uiState.selectedFoodId = fd.id;
          uiState.selectedFoodGrams = g;
          persistState();
          renderApp();
          showToast('已记入【' + (MEAL_NAMES[mealKey] || '餐次') + '】：' + fd.name + ' ' + g + 'g');
          return;
        }
        if (target.id === 'btn-lookup-food-name') {
          const q = (uiState.foodSearch || '').trim();
          if (!q) { showToast('请先输入要查询的食物或菜品名称'); return; }
          const refreshSlot = function () {
            const slot = document.getElementById('food-search-results-slot');
            if (slot) slot.innerHTML = renderFoodSearchResultsHtml();
            else renderApp();
          };
          const cfg = FoodPhotoAI.getConfig();
          if (cfg && cfg.hasApiKey && !FoodPhotoAI.isBlockedDirectZhipu(cfg)) {
            uiState.foodNameLookup = { loading: true, query: q, result: null, error: '' };
            refreshSlot();
            FoodPhotoAI.lookupFoodByNameWithAI(q).then(function (res) {
              uiState.foodNameLookup = { loading: false, query: q, result: res, error: '' };
              refreshSlot();
            }).catch(function (err) {
              const off = estimateFoodByNameOffline(q);
              off.note = (off.note ? off.note + ' · ' : '') + 'AI 接口暂不可用（' + (err && err.message ? err.message : '网络/跨域') + '），已自动切换智能估算';
              uiState.foodNameLookup = { loading: false, query: q, result: off, error: '' };
              refreshSlot();
            });
          } else {
            const off = estimateFoodByNameOffline(q);
            if (cfg && FoodPhotoAI.isBlockedDirectZhipu(cfg)) {
              off.note = (off.note ? off.note + ' · ' : '') + '当前 Key 为智谱（浏览器端有跨域限制），已使用智能菜名估算';
            }
            uiState.foodNameLookup = { loading: false, query: q, result: off, error: '' };
            refreshSlot();
          }
          return;
        }
        if (target.id === 'btn-commit-lookup-food') {
          const nameEl = document.getElementById('lookup-name');
          const gramsEl = document.getElementById('lookup-grams');
          const kcalEl = document.getElementById('lookup-kcal');
          const pEl = document.getElementById('lookup-p');
          const cEl = document.getElementById('lookup-c');
          const fEl = document.getElementById('lookup-f');
          const name = ((nameEl && nameEl.value) || uiState.foodSearch || '').trim();
          if (!name) { showToast('请输入食物名称'); return; }
          const grams = Math.max(1, Number(gramsEl && gramsEl.value) || 150);
          const kcal = Math.max(0, Number(kcalEl && kcalEl.value) || 0);
          const p = Math.max(0, Number(pEl && pEl.value) || 0);
          const c = Math.max(0, Number(cEl && cEl.value) || 0);
          const f = Math.max(0, Number(fEl && fEl.value) || 0);
          const newFood = {
            id: 'custom_lookup_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            name: name,
            category: 'takeout',
            kcal: round1(kcal),
            p: round1(p),
            c: round1(c),
            f: round1(f),
            portions: [{ label: '1份 ' + grams + 'g', grams: grams }, { label: '100g', grams: 100 }]
          };
          if (!Array.isArray(appState.customFoods)) appState.customFoods = [];
          appState.customFoods.push(newFood);
          const dStr = uiState.nutritionDate || getLocalDateStr();
          if (!appState.nutritionLogs[dStr]) appState.nutritionLogs[dStr] = [];
          const mealKey = uiState.selectedMeal || 'lunch';
          appState.nutritionLogs[dStr].push({
            id: 'f_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            meal: mealKey,
            foodId: newFood.id,
            grams: grams
          });
          uiState.selectedFoodId = newFood.id;
          uiState.selectedFoodGrams = grams;
          uiState.foodNameLookup = { loading: false, query: '', result: null, error: '' };
          persistState();
          renderApp();
          showToast('已记入【' + (MEAL_NAMES[mealKey] || '餐次') + '】并保存：' + name + ' ' + grams + 'g');
          return;
        }
        if (target.id === 'btn-inline-cf-estimate') {
          const nameEl = document.getElementById('cf-inline-name');
          const name = (nameEl && nameEl.value ? nameEl.value : '').trim();
          if (!name) { showToast('请先输入食物名称再估算'); return; }
          const fillInline = function (est, label) {
            const gEl = document.getElementById('cf-inline-grams');
            const kEl = document.getElementById('cf-inline-kcal');
            const pEl = document.getElementById('cf-inline-p');
            const cEl = document.getElementById('cf-inline-c');
            const fEl = document.getElementById('cf-inline-f');
            if (gEl && est.defaultGrams) gEl.value = Math.max(1, Number(est.defaultGrams) || 150);
            if (kEl) kEl.value = round1(Number(est.kcal) || 0);
            if (pEl) pEl.value = round1(Number(est.p) || 0);
            if (cEl) cEl.value = round1(Number(est.c) || 0);
            if (fEl) fEl.value = round1(Number(est.f) || 0);
            showToast(label + '：已填入「' + name + '」参考营养值');
          };
          const cfg = FoodPhotoAI.getConfig();
          if (cfg && cfg.hasApiKey && !FoodPhotoAI.isBlockedDirectZhipu(cfg)) {
            target.disabled = true;
            const prevTxt = target.textContent;
            target.textContent = '⏳ 估算中...';
            FoodPhotoAI.lookupFoodByNameWithAI(name).then(function (res) {
              target.disabled = false;
              target.textContent = prevTxt;
              fillInline(res, 'AI 估算完成');
            }).catch(function () {
              target.disabled = false;
              target.textContent = prevTxt;
              fillInline(estimateFoodByNameOffline(name), '智能估算完成');
            });
          } else {
            fillInline(estimateFoodByNameOffline(name), '智能估算完成');
          }
          return;
        }
        if (target.id === 'btn-save-inline-custom-food') {
          const name = ((document.getElementById('cf-inline-name') || {}).value || '').trim();
          if (!name) { showToast('请输入食物名称'); return; }
          const grams = Math.max(1, Number((document.getElementById('cf-inline-grams') || {}).value) || 150);
          const kcal = Math.max(0, Number((document.getElementById('cf-inline-kcal') || {}).value) || 0);
          const p = Math.max(0, Number((document.getElementById('cf-inline-p') || {}).value) || 0);
          const c = Math.max(0, Number((document.getElementById('cf-inline-c') || {}).value) || 0);
          const f = Math.max(0, Number((document.getElementById('cf-inline-f') || {}).value) || 0);
          const cat = (document.getElementById('cf-inline-cat') || {}).value || 'takeout';
          const newFood = {
            id: 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            name: name,
            category: FOOD_CATEGORIES[cat] ? cat : 'takeout',
            kcal: round1(kcal),
            p: round1(p),
            c: round1(c),
            f: round1(f),
            portions: [{ label: '1份 ' + grams + 'g', grams: grams }, { label: '100g', grams: 100 }]
          };
          if (!Array.isArray(appState.customFoods)) appState.customFoods = [];
          appState.customFoods.push(newFood);
          const dStr = uiState.nutritionDate || getLocalDateStr();
          if (!appState.nutritionLogs[dStr]) appState.nutritionLogs[dStr] = [];
          const mealKey = uiState.selectedMeal || 'lunch';
          appState.nutritionLogs[dStr].push({
            id: 'f_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            meal: mealKey,
            foodId: newFood.id,
            grams: grams
          });
          uiState.selectedFoodId = newFood.id;
          uiState.selectedFoodGrams = grams;
          persistState();
          renderApp();
          showToast('已保存并记入【' + (MEAL_NAMES[mealKey] || '餐次') + '】：' + name + ' ' + grams + 'g');
          return;
        }
        if (target.hasAttribute('data-quick-grams')) {
          uiState.selectedFoodGrams = Number(target.getAttribute('data-quick-grams')) || 100;
          renderApp();
          return;
        }
        if (target.hasAttribute('data-pick-meal')) {
          uiState.selectedMeal = target.getAttribute('data-pick-meal');
          uiState.foodAddMode = 'search';
          renderApp();
          const adder = document.getElementById('food-adder-card');
          if (adder && adder.scrollIntoView) adder.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          const searchEl = document.getElementById('food-search');
          if (searchEl) searchEl.focus();
          return;
        }
        if (target.id === 'btn-add-food-log') {
          const dStr = uiState.nutritionDate;
          if (!appState.nutritionLogs[dStr]) appState.nutritionLogs[dStr] = [];
          const food = findFoodById(uiState.selectedFoodId);
          if (!food) return;
          appState.nutritionLogs[dStr].push({
            id: 'f_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
            meal: uiState.selectedMeal || 'lunch',
            foodId: food.id,
            grams: Math.max(1, Number(uiState.selectedFoodGrams) || 100)
          });
          persistState();
          renderApp();
          showToast('已记录：' + food.name + ' ' + uiState.selectedFoodGrams + 'g');
          return;
        }
        if (target.hasAttribute('data-edit-food-entry')) {
          openEditFoodEntryModal(target.getAttribute('data-edit-food-entry'));
          return;
        }
        if (target.hasAttribute('data-edit-grams-delta') || target.hasAttribute('data-edit-grams-mult')) {
          const inp = document.getElementById('edit-food-grams-input');
          if (!inp) return;
          let g = Math.max(1, Number(inp.value) || 100);
          if (target.hasAttribute('data-edit-grams-delta')) {
            g = Math.max(1, Math.min(3000, Math.round(g + Number(target.getAttribute('data-edit-grams-delta')))));
          } else {
            const mult = Number(target.getAttribute('data-edit-grams-mult')) || 1;
            g = Math.max(1, Math.min(3000, Math.round(g * mult)));
          }
          inp.value = String(g);
          const list = appState.nutritionLogs[uiState.nutritionDate] || [];
          const entry = list.find(function (e) { return e.id === uiState.editingFoodEntryId; });
          const prevEl = document.getElementById('edit-food-live-preview');
          if (entry && prevEl) {
            const m = getEntryMacros(Object.assign({}, entry, { grams: g }));
            prevEl.innerHTML = '按 ' + g + 'g 合计：<strong>' + m.kcal + ' kcal</strong> · 蛋白 ' + m.p + 'g / 碳水 ' + m.c + 'g / 脂肪 ' + m.f + 'g';
          }
          return;
        }
        if (target.id === 'btn-save-food-entry-grams') {
          const dStr = uiState.nutritionDate;
          const list = appState.nutritionLogs[dStr] || [];
          const entry = list.find(function (e) { return e.id === uiState.editingFoodEntryId; });
          const inp = document.getElementById('edit-food-grams-input');
          if (!entry || !inp) { closeModal(); return; }
          const nextG = Math.max(1, Math.min(3000, Math.round(Number(inp.value) || entry.grams || 100)));
          entry.grams = nextG;
          const m = getEntryMacros(entry);
          persistState();
          closeModal();
          renderApp();
          showToast('已更新「' + m.name + '」份量为 ' + nextG + 'g（' + m.kcal + ' kcal）');
          return;
        }
        if (target.id === 'btn-jump-food-adder') {
          const cardEl = document.getElementById('food-adder-card');
          if (cardEl && cardEl.scrollIntoView) cardEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        if (target.hasAttribute('data-del-food-entry')) {
          const eid = target.getAttribute('data-del-food-entry');
          const dStr = uiState.nutritionDate;
          if (appState.nutritionLogs[dStr]) {
            const list = appState.nutritionLogs[dStr];
            const rmIdx = list.findIndex(function (e) { return e.id === eid; });
            const removedEntry = rmIdx >= 0 ? list.splice(rmIdx, 1)[0] : null;
            persistState();
            renderApp();
            if (removedEntry) {
              const rmName = getEntryMacros(removedEntry).name;
              showToast('已删除「' + rmName + '」', {
                undoLabel: '撤销',
                onUndo: function () {
                  if (!appState.nutritionLogs[dStr]) appState.nutritionLogs[dStr] = [];
                  appState.nutritionLogs[dStr].splice(Math.min(rmIdx, appState.nutritionLogs[dStr].length), 0, removedEntry);
                  persistState();
                  renderApp();
                  showToast('已恢复「' + rmName + '」');
                }
              });
            }
          }
          return;
        }
        if (target.id === 'btn-copy-yesterday') {
          const dStr = uiState.nutritionDate;
          const prevStr = addDaysStr(dStr, -1);
          const prevLogs = appState.nutritionLogs[prevStr];
          if (!prevLogs || prevLogs.length === 0) {
            showToast('昨日 (' + prevStr + ') 暂无饮食记录可复制');
            return;
          }
          if (!appState.nutritionLogs[dStr]) appState.nutritionLogs[dStr] = [];
          prevLogs.forEach(function (item, idx) {
            const copied = {
              id: 'cp_' + Date.now() + '_' + idx,
              meal: item.meal,
              foodId: item.foodId,
              grams: item.grams
            };
            if (item.customFood) copied.customFood = Object.assign({}, item.customFood);
            appState.nutritionLogs[dStr].push(copied);
          });
          persistState();
          renderApp();
          showToast('已复制昨日饮食记录到 ' + dStr);
          return;
        }
        if (target.hasAttribute('data-save-fav-meal')) {
          INSIGHTS.ensureExtendedState(appState);
          const mealKey = target.getAttribute('data-save-fav-meal');
          const mealLabels = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' };
          const dStr = uiState.nutritionDate;
          const entries = (appState.nutritionLogs[dStr] || []).filter(function (e) { return e.meal === mealKey; });
          if (entries.length === 0) {
            showToast('该餐次暂无食物可收藏');
            return;
          }
          uiState._pendingFavMealKey = mealKey;
          const defaultTitle = (mealLabels[mealKey] || '自定义') + '常用组合（' + entries.length + ' 项）';
          openModal(
            '收藏为我的常用组合餐',
            '以后只需 1 次点击即可将整套食材和克重快速填入任意餐次',
            '<div class="space-y-3">' +
              '<div class="form-group">' +
                '<label class="form-label" for="fav-meal-name-input">组合餐名称</label>' +
                '<input id="fav-meal-name-input" type="text" class="input" value="' + escapeHtml(defaultTitle) + '"/>' +
              '</div>' +
              '<div class="flex justify-end gap-2">' +
                '<button type="button" class="btn btn-secondary" id="btn-close-modal-inner">取消</button>' +
                '<button type="button" class="btn btn-primary" id="btn-confirm-save-fav-meal">确认收藏</button>' +
              '</div>' +
            '</div>'
          );
          return;
        }
        if (target.id === 'btn-confirm-save-fav-meal') {
          INSIGHTS.ensureExtendedState(appState);
          const mealKey = uiState._pendingFavMealKey || 'breakfast';
          const dStr = uiState.nutritionDate;
          const entries = (appState.nutritionLogs[dStr] || []).filter(function (e) { return e.meal === mealKey; });
          const nameInput = document.getElementById('fav-meal-name-input');
          const favName = (nameInput && nameInput.value.trim()) || '我的常用组合餐';
          if (entries.length === 0) {
            closeModal();
            showToast('该餐次已无记录');
            return;
          }
          const items = entries.map(function (e) {
            const obj = { foodId: e.foodId, grams: Number(e.grams) || 100 };
            if (e.customFood) obj.customFood = Object.assign({}, e.customFood);
            return obj;
          });
          appState.favoriteMeals.unshift({ id: generateId('fav'), name: favName, items: items });
          persistState();
          closeModal();
          renderApp();
          showToast('已收藏组合餐「' + favName + '」');
          return;
        }
        if (target.hasAttribute('data-apply-fav-meal')) {
          INSIGHTS.ensureExtendedState(appState);
          const fid = target.getAttribute('data-apply-fav-meal');
          const fav = (appState.favoriteMeals || []).find(function (m) { return m.id === fid; });
          if (!fav || !Array.isArray(fav.items) || fav.items.length === 0) return;
          const selEl = document.getElementById('fav-target-meal-select');
          const mealKey = (selEl && selEl.value) || uiState.selectedMeal || 'breakfast';
          const dStr = uiState.nutritionDate;
          if (!appState.nutritionLogs[dStr]) appState.nutritionLogs[dStr] = [];
          fav.items.forEach(function (it) {
            const rec = { id: generateId('nl'), meal: mealKey, foodId: it.foodId, grams: Number(it.grams) || 100 };
            if (it.customFood) rec.customFood = Object.assign({}, it.customFood);
            appState.nutritionLogs[dStr].push(rec);
          });
          const mealLabels = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' };
          persistState();
          renderApp();
          showToast('已导入「' + fav.name + '」到 ' + dStr + ' ' + (mealLabels[mealKey] || mealKey));
          return;
        }
        if (target.hasAttribute('data-del-fav-meal')) {
          INSIGHTS.ensureExtendedState(appState);
          const fid = target.getAttribute('data-del-fav-meal');
          appState.favoriteMeals = (appState.favoriteMeals || []).filter(function (m) { return m.id !== fid; });
          persistState();
          renderApp();
          showToast('已删除该常用组合餐');
          return;
        }
        if (target.hasAttribute('data-photo-angle-filter')) {
          uiState.photoWall.angle = target.getAttribute('data-photo-angle-filter') || 'all';
          renderApp();
          return;
        }
        if (target.hasAttribute('data-photo-set-before')) {
          uiState.photoWall.beforeId = target.getAttribute('data-photo-set-before') || '';
          renderApp();
          return;
        }
        if (target.hasAttribute('data-photo-set-after')) {
          uiState.photoWall.afterId = target.getAttribute('data-photo-set-after') || '';
          renderApp();
          return;
        }
        if (target.hasAttribute('data-del-progress-photo')) {
          const pid = target.getAttribute('data-del-progress-photo');
          INSIGHTS.ProgressPhotoStore.remove(pid);
          if (uiState.photoWall.beforeId === pid) uiState.photoWall.beforeId = '';
          if (uiState.photoWall.afterId === pid) uiState.photoWall.afterId = '';
          renderApp();
          showToast('已删除该张进度照');
          return;
        }
        if (target.hasAttribute('data-insights-sub')) {
          uiState.insightsSub = target.getAttribute('data-insights-sub') || 'review';
          renderApp();
          return;
        }
        if (target.hasAttribute('data-review-days')) {
          uiState.reviewDays = Number(target.getAttribute('data-review-days')) === 30 ? 30 : 7;
          renderApp();
          return;
        }
        if (target.id === 'btn-copy-period-report') {
          const ctx = buildInsightsContext();
          const rev = INSIGHTS.computePeriodReview(ctx, uiState.reviewDays === 30 ? 30 : 7);
          const adap = INSIGHTS.computeAdaptiveTDEE(ctx);
          const txt = INSIGHTS.buildPlainTextReport(rev, adap);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
              showToast('已复制 ' + rev.days + ' 天复盘文字战报到剪贴板');
            }).catch(function () {
              openModal('周期复盘文字战报', '请全选下方文字手动复制分享', '<textarea class="input" rows="9" readonly>' + escapeHtml(txt) + '</textarea>');
            });
          } else {
            openModal('周期复盘文字战报', '请全选下方文字手动复制分享', '<textarea class="input" rows="9" readonly>' + escapeHtml(txt) + '</textarea>');
          }
          return;
        }
        if (target.id === 'btn-gen-ai-coach-review') {
          const ctx = buildInsightsContext();
          const rev = INSIGHTS.computePeriodReview(ctx, uiState.reviewDays === 30 ? 30 : 7);
          const adap = INSIGHTS.computeAdaptiveTDEE(ctx);
          uiState.aiReviewLoading = true;
          renderApp();
          INSIGHTS.generateAICoachReview(rev, adap, typeof FoodPhotoAI !== 'undefined' ? FoodPhotoAI : null).then(function (res) {
            uiState.aiReviewLoading = false;
            uiState.aiReviewText = (res && res.text) || '';
            if (uiState.activeTab === 'insights') renderApp();
            showToast(res && res.source === 'ai' ? '已生成 AI 教练复盘总结' : '已生成智能离线教练复盘');
          });
          return;
        }
        if (target.id === 'btn-apply-adaptive-offset') {
          INSIGHTS.ensureExtendedState(appState);
          const off = Math.max(-450, Math.min(450, Number(target.getAttribute('data-offset')) || 0));
          appState.profile.adaptiveKcalOffset = off;
          persistState();
          renderApp();
          showToast('已采纳动态热量校准（' + (off >= 0 ? '+' : '') + off + ' kcal），全站目标热量已更新');
          return;
        }
        if (target.id === 'btn-reset-adaptive-offset') {
          INSIGHTS.ensureExtendedState(appState);
          appState.profile.adaptiveKcalOffset = 0;
          persistState();
          renderApp();
          showToast('已重置动态热量校准为 0 kcal（使用静态公式）');
          return;
        }
        if (target.hasAttribute('data-toggle-habit')) {
          INSIGHTS.ensureExtendedState(appState);
          const hid = target.getAttribute('data-toggle-habit');
          const dStr = getLocalDateStr();
          if (!Array.isArray(appState.habitChecks[dStr])) appState.habitChecks[dStr] = [];
          const idx = appState.habitChecks[dStr].indexOf(hid);
          if (idx === -1) appState.habitChecks[dStr].push(hid);
          else appState.habitChecks[dStr].splice(idx, 1);
          persistState();
          renderApp();
          return;
        }
        if (target.hasAttribute('data-del-habit')) {
          INSIGHTS.ensureExtendedState(appState);
          const hid = target.getAttribute('data-del-habit');
          appState.habitConfig = (appState.habitConfig || []).filter(function (h) { return h.id !== hid; });
          persistState();
          renderApp();
          showToast('已移除该每日习惯');
          return;
        }
        if (target.id === 'btn-add-habit') {
          INSIGHTS.ensureExtendedState(appState);
          const nmEl = document.getElementById('new-habit-name');
          const slotEl = document.getElementById('new-habit-slot');
          const nm = nmEl ? nmEl.value.trim() : '';
          if (!nm) {
            showToast('请先输入补剂或习惯名称');
            return;
          }
          appState.habitConfig.push({
            id: generateId('hab'),
            name: nm,
            slot: (slotEl && slotEl.value) || 'anytime',
            category: 'custom',
            source: 'user'
          });
          persistState();
          renderApp();
          showToast('已添加到每日微习惯清单：' + nm);
          return;
        }
        if (target.id === 'btn-save-injury-log') {
          INSIGHTS.ensureExtendedState(appState);
          const partEl = document.getElementById('inj-part');
          const sevEl = document.getElementById('inj-severity');
          const dateEl = document.getElementById('inj-date');
          const trigEl = document.getElementById('inj-trigger');
          const noteEl = document.getElementById('inj-note');
          const part = (partEl && partEl.value) || 'shoulder';
          const sev = Math.max(1, Math.min(10, Number(sevEl && sevEl.value) || 4));
          const dt = (dateEl && dateEl.value) || getLocalDateStr();
          appState.injuryLogs.unshift({
            id: generateId('inj'),
            date: dt,
            part: part,
            severity: sev,
            trigger: (trigEl && trigEl.value.trim()) || '',
            note: (noteEl && noteEl.value.trim()) || '',
            status: 'active'
          });
          persistState();
          renderApp();
          showToast('已记录关节不适，训练页将自动弹出安全提醒');
          return;
        }
        if (target.hasAttribute('data-toggle-injury-status')) {
          INSIGHTS.ensureExtendedState(appState);
          const iid = target.getAttribute('data-toggle-injury-status');
          const inj = (appState.injuryLogs || []).find(function (x) { return x.id === iid; });
          if (inj) {
            inj.status = inj.status === 'recovered' ? 'active' : 'recovered';
            persistState();
            renderApp();
            showToast(inj.status === 'recovered' ? '太棒了！已标记为康复状态' : '已重新开启该部位护关节提醒');
          }
          return;
        }
        if (target.hasAttribute('data-del-injury')) {
          INSIGHTS.ensureExtendedState(appState);
          const iid = target.getAttribute('data-del-injury');
          appState.injuryLogs = (appState.injuryLogs || []).filter(function (x) { return x.id !== iid; });
          persistState();
          renderApp();
          showToast('已删除该条关节记录');
          return;
        }
        // Motion Player & Video Controls
        if (target.id === 'btn-motion-toggle') {
          const stage = document.getElementById('motion-demo-stage');
          if (stage) {
            const paused = stage.classList.toggle('motion-paused');
            target.textContent = paused ? '播放' : '暂停';
          }
          return;
        }
        if (target.hasAttribute('data-motion-speed')) {
          const sp = target.getAttribute('data-motion-speed');
          const stage = document.getElementById('motion-demo-stage');
          if (stage) {
            if (sp === '0.5') stage.classList.add('motion-slow');
            else stage.classList.remove('motion-slow');
            stage.classList.remove('motion-paused');
            const toggleBtn = document.getElementById('btn-motion-toggle');
            if (toggleBtn) toggleBtn.textContent = '暂停';
          }
          document.querySelectorAll('[data-motion-speed]').forEach(function (btn) {
            btn.classList.remove('btn-primary');
            btn.classList.add('btn-secondary');
          });
          target.classList.remove('btn-secondary');
          target.classList.add('btn-primary');
          return;
        }
        if (target.hasAttribute('data-focus-step')) {
          const idx = Number(target.getAttribute('data-focus-step')) || 0;
          document.querySelectorAll('.motion-phase-btn').forEach(function (btn) {
            btn.classList.remove('active');
          });
          target.classList.add('active');
          const stepEls = document.querySelectorAll('#modal-body .step-item');
          if (stepEls.length > 0) {
            const targetIdx = Math.min(idx, stepEls.length - 1);
            stepEls.forEach(function (li, liIdx) {
              if (liIdx === targetIdx) li.classList.add('step-highlight');
              else li.classList.remove('step-highlight');
            });
          }
          return;
        }
        if (target.id === 'btn-toggle-bili-embed') {
          if (!ALLOW_INLINE_BILI_EMBED) return;
          const slot = document.getElementById('video-embed-slot');
          if (!slot) return;
          if (!slot.classList.contains('hidden')) {
            slot.innerHTML = '';
            slot.classList.add('hidden');
            target.textContent = '页内展开播放 (B站)';
          } else {
            const bvid = target.getAttribute('data-bili-bv');
            const startSec = Number(target.getAttribute('data-bili-start')) || 0;
            const bTitle = target.getAttribute('data-bili-title') || 'B站高赞动作教学视频';
            slot.innerHTML =
              '<div class="yt-embed-wrap">' +
                '<iframe src="https://player.bilibili.com/player.html?bvid=' + encodeURIComponent(bvid) + '&page=1&high_quality=1&danmaku=0&autoplay=0' + (startSec > 0 ? ('&t=' + startSec) : '') + '" title="' + escapeHtml(bTitle) + '" scrolling="no" frameborder="no" framespacing="0" allowfullscreen="true" referrerpolicy="no-referrer"></iframe>' +
              '</div>' +
              '<div class="fs-12 text-muted mt-1">若移动端内嵌播放器清晰度受限，可直接点击上方「' + (startSec > 0 ? 'B站直达片段' : 'B站高赞原片直达') + '」跳转 B站 App 观看高清原片。</div>';
            slot.classList.remove('hidden');
            target.textContent = '收起B站播放器';
          }
          return;
        }
        if (target.id === 'btn-toggle-yt-embed') {
          if (!ALLOW_INLINE_YT_EMBED) return;
          const slot = document.getElementById('video-embed-slot');
          if (!slot) return;
          if (!slot.classList.contains('hidden')) {
            slot.innerHTML = '';
            slot.classList.add('hidden');
            target.textContent = '页内展开播放 (YouTube)';
          } else {
            const ytId = target.getAttribute('data-yt-id');
            const ytTitle = target.getAttribute('data-yt-title') || '权威动作教学视频';
            slot.innerHTML =
              '<div class="yt-embed-wrap">' +
                '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(ytId) + '?rel=0" title="' + escapeHtml(ytTitle) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
              '</div>' +
              '<div class="fs-12 text-muted mt-1">若所在网络无法加载 YouTube 播放器，请直接点击上方「B站高赞教学直达」观看中文高赞教程。</div>';
            slot.classList.remove('hidden');
            target.textContent = '收起页内播放器';
          }
          return;
        }

        // NHC Guide & Recipe Center Actions
        if (target.id === 'btn-open-nhc-guide' || target.id === 'btn-open-nhc-guide-inner') {
          openNhcGuideModal();
          return;
        }
        if (target.hasAttribute('data-open-recipe-region')) {
          uiState.recipeFilters.region = target.getAttribute('data-open-recipe-region') || 'all';
          uiState.recipeFilters.season = 'all';
          uiState.recipeFilters.kcalTier = 'all';
          uiState.recipeFilters.snackFilter = 'all';
          openMealTemplatesModal();
          return;
        }
        if (target.id === 'btn-open-meal-templates') {
          openMealTemplatesModal();
          return;
        }
        if (target.hasAttribute('data-recipe-region')) {
          uiState.recipeFilters.region = target.getAttribute('data-recipe-region');
          document.getElementById('modal-body').innerHTML = renderMealTemplatesModalBody();
          return;
        }
        if (target.hasAttribute('data-recipe-season')) {
          uiState.recipeFilters.season = target.getAttribute('data-recipe-season') || 'all';
          document.getElementById('modal-body').innerHTML = renderMealTemplatesModalBody();
          return;
        }
        // Diet Photo Recognition Actions
        if (target.id === 'btn-open-photo-food' || target.id === 'btn-open-photo-food-quick') {
          uiState.photoScan.meal = uiState.selectedMeal || 'lunch';
          openPhotoFoodModal();
          return;
        }
        if (target.id === 'btn-toggle-vision-cfg') {
          uiState.photoScan.showConfig = !uiState.photoScan.showConfig;
          document.getElementById('modal-body').innerHTML = renderPhotoFoodModalBody();
          return;
        }
        if (target.id === 'btn-test-vision-cfg') {
          const prov = (document.getElementById('photo-vision-provider') && document.getElementById('photo-vision-provider').value) || 'qwen';
          const model = (document.getElementById('photo-vision-model') && document.getElementById('photo-vision-model').value) || '';
          const endpoint = (document.getElementById('photo-vision-url') && document.getElementById('photo-vision-url').value) || '';
          const apiKey = (document.getElementById('photo-vision-key') && document.getElementById('photo-vision-key').value) || '';
          FoodPhotoAI.saveConfig({ provider: prov, model: model, endpoint: endpoint, apiKey: apiKey });
          uiState.photoScan.testing = true;
          uiState.photoScan.testResult = null;
          document.getElementById('modal-body').innerHTML = renderPhotoFoodModalBody();
          FoodPhotoAI.testConnection().then(function (res) {
            uiState.photoScan.testing = false;
            uiState.photoScan.testResult = res;
            const mb = document.getElementById('modal-body');
            if (mb && document.getElementById('photo-food-modal-root')) {
              mb.innerHTML = renderPhotoFoodModalBody();
            }
          });
          return;
        }
        if (target.id === 'btn-save-vision-cfg') {
          const prov = (document.getElementById('photo-vision-provider') && document.getElementById('photo-vision-provider').value) || 'qwen';
          const model = (document.getElementById('photo-vision-model') && document.getElementById('photo-vision-model').value) || '';
          const endpoint = (document.getElementById('photo-vision-url') && document.getElementById('photo-vision-url').value) || '';
          const apiKey = (document.getElementById('photo-vision-key') && document.getElementById('photo-vision-key').value) || '';
          const saved = FoodPhotoAI.saveConfig({ provider: prov, model: model, endpoint: endpoint, apiKey: apiKey });
          uiState.photoScan.testResult = null;
          if (!saved.hasApiKey) {
            uiState.photoScan.showConfig = false;
            document.getElementById('modal-body').innerHTML = renderPhotoFoodModalBody();
            showToast('已保存（未填密钥，将使用离线估算）');
            return;
          }
          if (uiState.photoScan.base64) {
            uiState.photoScan.showConfig = false;
            document.getElementById('modal-body').innerHTML = renderPhotoFoodModalBody();
            showToast('配置已保存，正在立即使用 AI 重新识别当前照片...');
            FoodPhotoAI.analyzeCurrentPhoto();
          } else {
            uiState.photoScan.testing = true;
            document.getElementById('modal-body').innerHTML = renderPhotoFoodModalBody();
            FoodPhotoAI.testConnection().then(function (res) {
              uiState.photoScan.testing = false;
              uiState.photoScan.testResult = res;
              if (res && res.ok) {
                showToast('AI 视觉配置保存并验证通过！');
              }
              const mb = document.getElementById('modal-body');
              if (mb && document.getElementById('photo-food-modal-root')) {
                mb.innerHTML = renderPhotoFoodModalBody();
              }
            });
          }
          return;
        }
        if (target.id === 'btn-clear-vision-cfg') {
          FoodPhotoAI.clearConfig();
          uiState.photoScan.showConfig = false;
          uiState.photoScan.testResult = null;
          document.getElementById('modal-body').innerHTML = renderPhotoFoodModalBody();
          showToast('已清除本机 AI 视觉密钥，已切换回离线估算模式');
          return;
        }
        if (target.id === 'btn-photo-reanalyze') {
          FoodPhotoAI.analyzeCurrentPhoto().then(function () {
            const mb = document.getElementById('modal-body');
            if (mb && document.getElementById('photo-food-modal-root')) {
              mb.innerHTML = renderPhotoFoodModalBody();
            }
          });
          return;
        }
        if (target.id === 'btn-photo-add-item') {
          uiState.photoScan.items.push(FoodPhotoAI.buildItemFromFood('white_rice', 150, '手动新增', '手动'));
          document.getElementById('modal-body').innerHTML = renderPhotoFoodModalBody();
          return;
        }
        if (target.hasAttribute('data-photo-del-item')) {
          const idx = Number(target.getAttribute('data-photo-del-item'));
          if (!isNaN(idx) && idx >= 0 && idx < uiState.photoScan.items.length) {
            uiState.photoScan.items.splice(idx, 1);
            document.getElementById('modal-body').innerHTML = renderPhotoFoodModalBody();
          }
          return;
        }
        if (target.hasAttribute('data-photo-quick-grams')) {
          const parts = target.getAttribute('data-photo-quick-grams').split(':');
          const idx = Number(parts[0]);
          const g = Number(parts[1]);
          if (!isNaN(idx) && uiState.photoScan.items[idx] && g > 0) {
            uiState.photoScan.items[idx].grams = g;
            document.getElementById('modal-body').innerHTML = renderPhotoFoodModalBody();
          }
          return;
        }
        if (target.id === 'btn-photo-commit') {
          FoodPhotoAI.commitPhotoItemsToLog(uiState.nutritionDate, uiState.photoScan.meal, uiState.photoScan.items);
          return;
        }
        if (target.hasAttribute('data-recipe-kcal')) {
          uiState.recipeFilters.kcalTier = target.getAttribute('data-recipe-kcal');
          document.getElementById('modal-body').innerHTML = renderMealTemplatesModalBody();
          return;
        }
        if (target.hasAttribute('data-recipe-snack')) {
          uiState.recipeFilters.snackFilter = target.getAttribute('data-recipe-snack');
          document.getElementById('modal-body').innerHTML = renderMealTemplatesModalBody();
          return;
        }
        if (target.hasAttribute('data-recipe-mode')) {
          uiState.recipeFilters.importMode = target.getAttribute('data-recipe-mode');
          document.getElementById('modal-body').innerHTML = renderMealTemplatesModalBody();
          return;
        }
        if (target.hasAttribute('data-apply-meal-tpl')) {
          const tplId = target.getAttribute('data-apply-meal-tpl');
          const shouldScale = !!(uiState.recipeFilters && uiState.recipeFilters.scaleToTarget);
          const mode = (uiState.recipeFilters && uiState.recipeFilters.importMode) || 'replace';
          applyDietTemplateToDate(tplId, { adapt: shouldScale, scaleToTarget: shouldScale, importMode: mode });
          return;
        }
        if (target.hasAttribute('data-preview-diet-tpl')) {
          openDietPlanDetailModal(target.getAttribute('data-preview-diet-tpl'));
          return;
        }
        if (target.hasAttribute('data-apply-diet-tpl')) {
          const tplId = target.getAttribute('data-apply-diet-tpl');
          const mode = target.getAttribute('data-apply-mode') || 'replace';
          applyDietTemplateToDate(tplId, { adapt: true, importMode: mode });
          return;
        }
        if (target.hasAttribute('data-activate-diet-tpl')) {
          const tplId = target.getAttribute('data-activate-diet-tpl');
          const tpl = MEAL_TEMPLATES.find(function (t) { return t.id === tplId; });
          if (!tpl) return;
          appState.activeDietPlanId = tplId;
          persistState();
          renderApp();
          const modalEl = document.getElementById('app-modal');
          if (modalEl && !modalEl.classList.contains('hidden')) {
            openDietPlanDetailModal(tplId);
          }
          showToast('已设为常用饮食方案：' + tpl.name);
          return;
        }
        if (target.id === 'btn-open-custom-food') {
          openModal('自定义新增食物', '填写每 100g 营养标签数值（或按名称自动估算）',
            '<div class="space-y-3">' +
              '<div class="form-group">' +
                '<div class="flex items-center justify-between mb-1"><label class="form-label" for="cf-name" style="margin:0">食物名称*</label><button type="button" class="btn btn-xs btn-secondary" id="btn-modal-cf-estimate">🔍 按名称自动估算营养</button></div>' +
                '<input id="cf-name" type="text" placeholder="如：全家黑椒鸡肉饭" class="input" value="' + escapeHtml(uiState.foodSearch || '') + '"/>' +
              '</div>' +
              '<div class="grid grid-2 kpi-grid-2" style="gap:10px">' +
                '<div class="form-group"><label class="form-label" for="cf-kcal">热量 (kcal / 100g)*</label><input id="cf-kcal" type="number" inputmode="decimal" min="0" value="150" class="input tabular"/></div>' +
                '<div class="form-group"><label class="form-label" for="cf-p">蛋白质 (g / 100g)</label><input id="cf-p" type="number" inputmode="decimal" min="0" step="0.1" value="10" class="input tabular"/></div>' +
                '<div class="form-group"><label class="form-label" for="cf-c">碳水 (g / 100g)</label><input id="cf-c" type="number" inputmode="decimal" min="0" step="0.1" value="20" class="input tabular"/></div>' +
                '<div class="form-group"><label class="form-label" for="cf-f">脂肪 (g / 100g)</label><input id="cf-f" type="number" inputmode="decimal" min="0" step="0.1" value="3" class="input tabular"/></div>' +
              '</div>' +
              '<div class="modal-sticky-footer flex justify-end gap-2"><button type="button" class="btn btn-primary" id="btn-save-custom-food">保存并选用</button></div>' +
            '</div>'
          );
          return;
        }
        if (target.id === 'btn-modal-cf-estimate') {
          const nameEl = document.getElementById('cf-name');
          const name = (nameEl && nameEl.value ? nameEl.value : '').trim();
          if (!name) { showToast('请先输入食物名称'); return; }
          const applyModalEst = function (est, label) {
            const kEl = document.getElementById('cf-kcal');
            const pEl = document.getElementById('cf-p');
            const cEl = document.getElementById('cf-c');
            const fEl = document.getElementById('cf-f');
            if (kEl) kEl.value = round1(Number(est.kcal) || 0);
            if (pEl) pEl.value = round1(Number(est.p) || 0);
            if (cEl) cEl.value = round1(Number(est.c) || 0);
            if (fEl) fEl.value = round1(Number(est.f) || 0);
            showToast(label + '：已填充「' + name + '」参考值');
          };
          const cfg = FoodPhotoAI.getConfig();
          if (cfg && cfg.hasApiKey && !FoodPhotoAI.isBlockedDirectZhipu(cfg)) {
            target.disabled = true;
            const prevTxt = target.textContent;
            target.textContent = '⏳ 估算中...';
            FoodPhotoAI.lookupFoodByNameWithAI(name).then(function (res) {
              target.disabled = false;
              target.textContent = prevTxt;
              applyModalEst(res, 'AI 估算完成');
            }).catch(function () {
              target.disabled = false;
              target.textContent = prevTxt;
              applyModalEst(estimateFoodByNameOffline(name), '智能估算完成');
            });
          } else {
            applyModalEst(estimateFoodByNameOffline(name), '智能估算完成');
          }
          return;
        }
        if (target.id === 'btn-save-custom-food') {
          const name = (document.getElementById('cf-name').value || '').trim();
          if (!name) { showToast('请输入食物名称'); return; }
          const newFood = {
            id: 'custom_' + Date.now(),
            name: name,
            category: 'takeout',
            kcal: Math.max(0, Number(document.getElementById('cf-kcal').value) || 0),
            p: Math.max(0, Number(document.getElementById('cf-p').value) || 0),
            c: Math.max(0, Number(document.getElementById('cf-c').value) || 0),
            f: Math.max(0, Number(document.getElementById('cf-f').value) || 0),
            portions: [{ label: '1份 100g', grams: 100 }, { label: '1份 200g', grams: 200 }]
          };
          appState.customFoods.push(newFood);
          uiState.selectedFoodId = newFood.id;
          uiState.selectedFoodGrams = 100;
          persistState();
          closeModal();
          renderApp();
          showToast('已新增自定义食物：' + name);
          return;
        }

        // Body Measurements & Backup Actions
        if (target.id === 'btn-save-body-log') {
          const dStr = document.getElementById('body-date').value || getLocalDateStr();
          const weight = Number(document.getElementById('body-weight').value);
          if (!weight || weight < 25 || weight > 250) {
            showToast('请填写合理的体重数值 (kg)');
            return;
          }
          const rec = {
            id: 'b_' + Date.now(),
            date: dStr,
            weight: round1(weight),
            bodyFat: document.getElementById('body-bf').value ? round1(Number(document.getElementById('body-bf').value)) : '',
            waist: document.getElementById('body-waist').value ? round1(Number(document.getElementById('body-waist').value)) : '',
            hip: document.getElementById('body-hip').value ? round1(Number(document.getElementById('body-hip').value)) : '',
            chest: document.getElementById('body-chest').value ? round1(Number(document.getElementById('body-chest').value)) : '',
            arm: document.getElementById('body-arm').value ? round1(Number(document.getElementById('body-arm').value)) : '',
            thigh: document.getElementById('body-thigh').value ? round1(Number(document.getElementById('body-thigh').value)) : '',
            note: (document.getElementById('body-note').value || '').trim()
          };
          // Replace if same date already exists
          appState.bodyLogs = (appState.bodyLogs || []).filter(function (b) { return b.date !== dStr; });
          appState.bodyLogs.push(rec);
          // Sync latest weight into profile if this is latest date
          const sorted = appState.bodyLogs.slice().sort(function (a, b) { return b.date.localeCompare(a.date); });
          if (sorted[0] && sorted[0].date === dStr) {
            appState.profile.weight = rec.weight;
            if (rec.bodyFat) appState.profile.bodyFat = rec.bodyFat;
          }
          persistState();
          renderApp();
          showToast('已保存 ' + dStr + ' 身体记录并同步更新体重档案' + (appState.activeWorkout ? '（可在训练打卡点「重算重量」同步）' : ''));
          return;
        }
        if (target.hasAttribute('data-del-body')) {
          const bid = target.getAttribute('data-del-body');
          const rmIdx = (appState.bodyLogs || []).findIndex(function (b) { return b.id === bid; });
          const removedBody = rmIdx >= 0 ? appState.bodyLogs.splice(rmIdx, 1)[0] : null;
          const prevWeight = appState.profile ? appState.profile.weight : null;
          const prevBf = appState.profile ? appState.profile.bodyFat : null;
          persistState();
          renderApp();
          if (removedBody) {
            showToast('已删除 ' + removedBody.date + ' 体重围度记录', {
              undoLabel: '撤销',
              onUndo: function () {
                appState.bodyLogs.splice(Math.min(rmIdx, appState.bodyLogs.length), 0, removedBody);
                if (appState.profile) {
                  if (prevWeight !== null) appState.profile.weight = prevWeight;
                  if (prevBf !== null) appState.profile.bodyFat = prevBf;
                }
                persistState();
                renderApp();
                showToast('已恢复该条体重围度记录');
              }
            });
          }
          return;
        }
        if (target.id === 'btn-export-json') {
          downloadTextFile('fitcraft-backup-' + getLocalDateStr() + '.json', JSON.stringify(appState, null, 2), 'application/json;charset=utf-8');
          showToast('已导出完整 JSON 备份文件');
          return;
        }
        if (target.id === 'btn-export-body-csv') {
          const rows = ['日期,体重(kg),体脂率(%),腰围(cm),臀围(cm),胸围(cm),臂围(cm),大腿围(cm),备注'];
          (appState.bodyLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).forEach(function (b) {
            rows.push([b.date, b.weight, b.bodyFat || '', b.waist || '', b.hip || '', b.chest || '', b.arm || '', b.thigh || '', '"' + String(b.note || '').replace(/"/g, '""') + '"'].join(','));
          });
          downloadTextFile('fitcraft-body-' + getLocalDateStr() + '.csv', '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
          showToast('已导出身体维度 CSV 表格');
          return;
        }
        if (target.id === 'btn-export-workout-csv') {
          const rows = ['日期,类型,标题,时长(分),力量有效组数,总容量(kg),有氧项目明细,估算消耗(kcal),备注'];
          (appState.workouts || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).forEach(function (w) {
            const setsCount = (w.exercises || []).reduce(function (s, item) {
              return s + (item.sets || []).filter(function (x) { return x.done; }).length;
            }, 0);
            const vol = Math.round((w.exercises || []).reduce(function (s, item) {
              return s + (item.sets || []).reduce(function (ss, x) { return x.done ? ss + (x.weight || 0) * (x.reps || 0) : ss; }, 0);
            }, 0));
            const cardioList = w.cardio || [];
            const typeLabel = (cardioList.length > 0 && setsCount === 0 || w.type === 'cardio')
              ? '有氧/球类'
              : (cardioList.length > 0 ? '力量+有氧' : '力量');
            const cardioDetail = cardioList.map(function (c) {
              const p = [c.name];
              if (c.intensityLabel) p.push(c.intensityLabel.split(' ')[0]);
              p.push(c.minutes + '分钟');
              if (c.distanceKm) p.push(c.distanceKm + 'km');
              if (c.avgHr) p.push(c.avgHr + 'bpm');
              return p.join('/');
            }).join(' | ');
            rows.push([
              w.date,
              typeLabel,
              '"' + String(w.title || '').replace(/"/g, '""') + '"',
              w.durationMin || 0,
              setsCount,
              vol,
              '"' + String(cardioDetail).replace(/"/g, '""') + '"',
              w.caloriesBurned || 0,
              '"' + String(w.note || '').replace(/"/g, '""') + '"'
            ].join(','));
          });
          downloadTextFile('fitcraft-workouts-' + getLocalDateStr() + '.csv', '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
          showToast('已导出训练与有氧 CSV 表格');
          return;
        }
        if (target.id === 'btn-export-nutr-csv') {
          const rows = ['日期,餐次,食物,份量(g),热量(kcal),蛋白质(g),碳水(g),脂肪(g)'];
          Object.keys(appState.nutritionLogs || {}).sort().forEach(function (d) {
            (appState.nutritionLogs[d] || []).forEach(function (e) {
              const m = getEntryMacros(e);
              rows.push([d, MEAL_NAMES[e.meal] || e.meal, '"' + m.name.replace(/"/g, '""') + '"', e.grams, m.kcal, m.p, m.c, m.f].join(','));
            });
          });
          downloadTextFile('fitcraft-nutrition-' + getLocalDateStr() + '.csv', '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
          showToast('已导出饮食热量 CSV 表格');
          return;
        }
        if (target.id === 'btn-export-sleep-csv') {
          ensureSleepState(appState);
          const rows = ['日期,入睡时间,起床时间,时长(h),睡眠质量(1-5),晨起精力(1-5),夜醒次数,午休(分),影响因素,备注'];
          (appState.sleepLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).forEach(function (sl) {
            const fNames = (sl.factors || []).map(function (fk) {
              return (SLEEP_FACTOR_LABELS[fk] && SLEEP_FACTOR_LABELS[fk].label) || fk;
            }).join(' / ');
            rows.push([
              sl.date,
              sl.bedtime || '',
              sl.wakeTime || '',
              sl.durationHours,
              sl.quality || '',
              sl.energy || '',
              sl.awakenings || 0,
              sl.napMin || 0,
              '"' + String(fNames).replace(/"/g, '""') + '"',
              '"' + String(sl.note || '').replace(/"/g, '""') + '"'
            ].join(','));
          });
          downloadTextFile('fitcraft-sleep-' + getLocalDateStr() + '.csv', '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
          showToast('已导出睡眠记录 CSV 表格');
          return;
        }
        if (target.hasAttribute('data-toggle-sleep-factor')) {
          const fk = target.getAttribute('data-toggle-sleep-factor');
          const dEl = document.getElementById('sleep-date');
          const bEl = document.getElementById('sleep-bedtime');
          const wEl = document.getElementById('sleep-waketime');
          const qEl = document.getElementById('sleep-quality');
          const eEl = document.getElementById('sleep-energy');
          const aEl = document.getElementById('sleep-awakenings');
          const nEl = document.getElementById('sleep-nap');
          const noteEl = document.getElementById('sleep-note');
          if (dEl) uiState.sleepDraft.date = dEl.value || getLocalDateStr();
          if (bEl) uiState.sleepDraft.bedtime = bEl.value || '23:15';
          if (wEl) uiState.sleepDraft.wakeTime = wEl.value || '07:00';
          if (qEl) uiState.sleepDraft.quality = Number(qEl.value) || 4;
          if (eEl) uiState.sleepDraft.energy = Number(eEl.value) || 4;
          if (aEl) uiState.sleepDraft.awakenings = Math.max(0, Number(aEl.value) || 0);
          if (nEl) uiState.sleepDraft.napMin = Math.max(0, Number(nEl.value) || 0);
          if (noteEl) uiState.sleepDraft.note = noteEl.value || '';
          const arr = Array.isArray(uiState.sleepDraft.factors) ? uiState.sleepDraft.factors.slice() : [];
          const idx = arr.indexOf(fk);
          if (idx >= 0) arr.splice(idx, 1);
          else arr.push(fk);
          uiState.sleepDraft.factors = arr;
          renderApp();
          return;
        }
        if (target.hasAttribute('data-apply-sleep-window')) {
          const pair = String(target.getAttribute('data-apply-sleep-window') || '').split('|');
          if (pair.length === 2) {
            uiState.sleepDraft.bedtime = pair[0];
            uiState.sleepDraft.wakeTime = pair[1];
            renderApp();
            showToast('已将推荐时段（' + pair[0] + ' → ' + pair[1] + '）填入打卡表单');
          }
          return;
        }
        if (target.id === 'btn-save-sleep-log') {
          ensureSleepState(appState);
          const dateVal = (document.getElementById('sleep-date') && document.getElementById('sleep-date').value) || getLocalDateStr();
          const bedtime = (document.getElementById('sleep-bedtime') && document.getElementById('sleep-bedtime').value) || '23:15';
          const wakeTime = (document.getElementById('sleep-waketime') && document.getElementById('sleep-waketime').value) || '07:00';
          const quality = clamp(Number(document.getElementById('sleep-quality') && document.getElementById('sleep-quality').value) || 4, 1, 5);
          const energy = clamp(Number(document.getElementById('sleep-energy') && document.getElementById('sleep-energy').value) || 4, 1, 5);
          const awakenings = clamp(Math.round(Number(document.getElementById('sleep-awakenings') && document.getElementById('sleep-awakenings').value) || 0), 0, 20);
          const napMin = clamp(Math.round(Number(document.getElementById('sleep-nap') && document.getElementById('sleep-nap').value) || 0), 0, 300);
          const note = ((document.getElementById('sleep-note') && document.getElementById('sleep-note').value) || '').trim();
          const durationHours = computeSleepDurationHours(bedtime, wakeTime);
          const factors = Array.isArray(uiState.sleepDraft.factors) ? uiState.sleepDraft.factors.slice() : [];
          const existingIdx = appState.sleepLogs.findIndex(function (r) { return r.date === dateVal; });
          const recObj = {
            id: existingIdx >= 0 ? appState.sleepLogs[existingIdx].id : ('sl_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
            date: dateVal,
            bedtime: bedtime,
            wakeTime: wakeTime,
            durationHours: durationHours,
            quality: quality,
            energy: energy,
            awakenings: awakenings,
            napMin: napMin,
            factors: factors,
            note: note
          };
          if (existingIdx >= 0) appState.sleepLogs[existingIdx] = recObj;
          else appState.sleepLogs.push(recObj);
          // Sync with habits[date].sleepHours so Dashboard stays in sync
          if (!appState.habits[dateVal]) appState.habits[dateVal] = { waterMl: 0, steps: 0, sleepHours: durationHours };
          else appState.habits[dateVal].sleepHours = durationHours;
          uiState.sleepDraft = Object.assign({}, uiState.sleepDraft, {
            date: dateVal,
            bedtime: bedtime,
            wakeTime: wakeTime,
            quality: quality,
            energy: energy,
            awakenings: awakenings,
            napMin: napMin,
            note: ''
          });
          persistState();
          renderApp();
          showToast('已保存 ' + dateVal + ' 睡眠记录（' + durationHours + 'h），并已同步到总览');
          return;
        }
        if (target.hasAttribute('data-del-sleep')) {
          ensureSleepState(appState);
          const delId = target.getAttribute('data-del-sleep');
          const rmIdx = (appState.sleepLogs || []).findIndex(function (r) { return r.id === delId; });
          const removedSlp = rmIdx >= 0 ? appState.sleepLogs.splice(rmIdx, 1)[0] : null;
          persistState();
          renderApp();
          showToast('已删除该条睡眠记录', removedSlp ? {
            undoLabel: '撤销',
            onUndo: function () {
              appState.sleepLogs.splice(Math.min(rmIdx, appState.sleepLogs.length), 0, removedSlp);
              persistState();
              renderApp();
              showToast('已恢复该条睡眠记录');
            }
          } : undefined);
          return;
        }
        // Posture module click handlers
        if (target.hasAttribute('data-start-timer')) {
          const sec = clamp(Number(target.getAttribute('data-start-timer')) || 30, 5, 600);
          RestTimer.start(sec);
          showToast('已开启 ' + sec + ' 秒矫正动作计时（结束有提示音+震动）');
          return;
        }
        if (target.hasAttribute('data-posture-view')) {
          const v = target.getAttribute('data-posture-view');
          uiState.posture.view = v === 'front' ? 'front' : 'side';
          uiState.posture.activePointKey = uiState.posture.view === 'side' ? 'ear' : 'lShoulder';
          renderApp();
          return;
        }
        if (target.hasAttribute('data-posture-pt')) {
          uiState.posture.activePointKey = target.getAttribute('data-posture-pt');
          renderApp();
          return;
        }
        if (target.id === 'btn-posture-demo-silhouette') {
          uiState.posture.useDemoSilhouette = true;
          uiState.posture.sidePoints = {
            ear: { x: 0.56, y: 0.14 },
            shoulder: { x: 0.50, y: 0.25 },
            hip: { x: 0.52, y: 0.52 },
            knee: { x: 0.49, y: 0.74 },
            ankle: { x: 0.50, y: 0.92 }
          };
          uiState.posture.frontPoints = {
            lShoulder: { x: 0.36, y: 0.25 },
            rShoulder: { x: 0.64, y: 0.265 },
            lHip: { x: 0.41, y: 0.52 },
            rHip: { x: 0.59, y: 0.525 },
            lAnkle: { x: 0.44, y: 0.91 },
            rAnkle: { x: 0.56, y: 0.91 }
          };
          renderApp();
          showToast('已重置为标准示例体态标点');
          return;
        }
        if (target.id === 'btn-apply-posture-canvas') {
          const m = computePostureMetricsFromLandmarks(uiState.posture.sidePoints, uiState.posture.frontPoints);
          uiState.posture.selfChecks = mapMetricsToSelfChecks(m);
          renderApp();
          showToast('已将标点测角结果自动同步到体态诊断与矫正方案！');
          return;
        }
        if (target.id === 'btn-ai-posture-analyze') {
          runAIPosturePhotoAnalysis();
          return;
        }
        if (target.hasAttribute('data-posture-check')) {
          const parts = String(target.getAttribute('data-posture-check') || '').split(':');
          if (parts.length === 2) {
            uiState.posture.selfChecks[parts[0]] = clamp(Number(parts[1]) || 0, 0, 2);
            renderApp();
          }
          return;
        }
        if (target.id === 'btn-save-posture-log') {
          ensurePostureState(appState);
          const metrics = computePostureMetricsFromLandmarks(uiState.posture.sidePoints, uiState.posture.frontPoints);
          const diag = evaluatePostureDiagnosis(uiState.posture.selfChecks, metrics);
          const noteEl = document.getElementById('posture-note');
          const noteVal = ((noteEl && noteEl.value) || uiState.posture.note || '').trim();
          const todayStr = getLocalDateStr();
          const recObj = {
            id: 'pst_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            date: todayStr,
            overallScore: diag.overallScore,
            source: uiState.posture.photoDataUrl && !uiState.posture.useDemoSilhouette ? 'combined' : 'self_test',
            metrics: metrics,
            selfChecks: Object.assign({}, uiState.posture.selfChecks),
            issues: diag.detected.map(function (d) { return d.id; }),
            note: noteVal
          };
          const existIdx = appState.postureLogs.findIndex(function (r) { return r.date === todayStr; });
          if (existIdx >= 0) {
            recObj.id = appState.postureLogs[existIdx].id;
            appState.postureLogs[existIdx] = recObj;
          } else {
            appState.postureLogs.push(recObj);
          }
          uiState.posture.note = '';
          persistState();
          renderApp();
          showToast('已保存今日体态评估档案（' + diag.overallScore + ' 分）并同步云端');
          return;
        }
        if (target.id === 'btn-sync-posture-warmup') {
          ensurePostureState(appState);
          INSIGHTS.ensureExtendedState(appState);
          const metrics = computePostureMetricsFromLandmarks(uiState.posture.sidePoints, uiState.posture.frontPoints);
          const diag = evaluatePostureDiagnosis(uiState.posture.selfChecks, metrics);
          const ids = [];
          const customList = [];
          const seenCustom = Object.create(null);
          [].concat(diag.stretchPlan || [], diag.strengthPlan || []).forEach(function (item) {
            if (item.exId && EXERCISE_MAP[item.exId]) {
              if (ids.indexOf(item.exId) === -1) ids.push(item.exId);
            } else if (item.name && !seenCustom[item.name]) {
              seenCustom[item.name] = true;
              customList.push({
                name: item.name,
                sets: item.sets || '2组',
                sec: item.sec || 30,
                cue: item.cue || '',
                forIssue: item.forIssue || ''
              });
            }
          });
          appState.postureWarmupIds = ids;
          appState.postureWarmupCustom = customList;
          persistState();
          showToast('已将 ' + (ids.length + customList.length) + ' 个体态矫正动作同步到「训练打卡」练前热身');
          return;
        }
        if (target.id === 'btn-sync-posture-habits') {
          ensurePostureState(appState);
          INSIGHTS.ensureExtendedState(appState);
          const metrics = computePostureMetricsFromLandmarks(uiState.posture.sidePoints, uiState.posture.frontPoints);
          const diag = evaluatePostureDiagnosis(uiState.posture.selfChecks, metrics);
          const items = INSIGHTS.buildPostureHabitItems(diag);
          if (items.length === 0) {
            showToast('当前未检出需同步的体态失衡项，保持当前良好体态！');
            return;
          }
          let added = 0;
          items.forEach(function (h) {
            if (!appState.habitConfig.some(function (x) { return x.id === h.id; })) {
              appState.habitConfig.push(h);
              added += 1;
            }
          });
          persistState();
          showToast(added > 0 ? ('已添加 ' + added + ' 项体态矫正微习惯到「复盘与恢复 → 补剂与微习惯」') : '对应的体态微习惯已在每日清单中');
          return;
        }
        if (target.hasAttribute('data-del-posture')) {
          ensurePostureState(appState);
          const delId = target.getAttribute('data-del-posture');
          const rmIdx = (appState.postureLogs || []).findIndex(function (r) { return r.id === delId; });
          const removedPst = rmIdx >= 0 ? appState.postureLogs.splice(rmIdx, 1)[0] : null;
          persistState();
          renderApp();
          showToast('已删除该条体态评估记录', removedPst ? {
            undoLabel: '撤销',
            onUndo: function () {
              appState.postureLogs.splice(Math.min(rmIdx, appState.postureLogs.length), 0, removedPst);
              persistState();
              renderApp();
              showToast('已恢复该条体态评估记录');
            }
          } : undefined);
          return;
        }
        if (target.id === 'btn-export-posture-csv') {
          ensurePostureState(appState);
          const rows = ['日期,体态综合评分,头前倾角(°),圆肩角(°),骨盆前移(%),膝超伸(°),高低肩(°),骨盆侧倾(°),脊柱侧偏(%),检出问题,备注'];
          (appState.postureLogs || []).slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).forEach(function (pl) {
            const m = pl.metrics || {};
            const issueNames = (pl.issues || []).map(function (ik) {
              return POSTURE_PROBLEMS[ik] ? POSTURE_PROBLEMS[ik].name.split('（')[0] : ik;
            }).join(' / ');
            rows.push([
              pl.date,
              pl.overallScore,
              m.headForwardDeg !== undefined ? m.headForwardDeg : '',
              m.roundedShoulderDeg !== undefined ? m.roundedShoulderDeg : '',
              m.pelvicForwardPct !== undefined ? m.pelvicForwardPct : '',
              m.kneeHyperExtDeg !== undefined ? m.kneeHyperExtDeg : '',
              m.shoulderTiltDeg !== undefined ? m.shoulderTiltDeg : '',
              m.pelvicTiltDeg !== undefined ? m.pelvicTiltDeg : '',
              m.spineDeviationPct !== undefined ? m.spineDeviationPct : '',
              '"' + String(issueNames).replace(/"/g, '""') + '"',
              '"' + String(pl.note || '').replace(/"/g, '""') + '"'
            ].join(','));
          });
          downloadTextFile('fitcraft-posture-' + getLocalDateStr() + '.csv', '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
          showToast('已导出体态评估 CSV 表格');
          return;
        }
        if (target.id === 'btn-restore-demo') {
          openModal('确认重置为示例数据？', '此操作会用内置 7 天演示数据覆盖当前所有记录',
            '<div class="flex justify-end gap-2"><button type="button" class="btn btn-secondary" id="btn-close-modal-inner">取消</button><button type="button" class="btn btn-primary" id="btn-confirm-restore-demo">确认重置</button></div>'
          );
          return;
        }
        if (target.id === 'btn-confirm-restore-demo') {
          const theme = appState.theme;
          appState = createDemoState();
          appState.theme = theme;
          persistState();
          closeModal();
          renderApp();
          showToast('已恢复为 7 天示例演示数据');
          return;
        }
        if (target.id === 'btn-wipe-all') {
          openModal('确认清空全部记录？', '清空后所有体重、训练和饮食记录将被清除，不可撤回（建议先导出 JSON 备份）',
            '<div class="flex justify-end gap-2"><button type="button" class="btn btn-secondary" id="btn-close-modal-inner">先不删</button><button type="button" class="btn btn-danger" id="btn-confirm-wipe-all">确认彻底清空</button></div>'
          );
          return;
        }
        if (target.id === 'btn-confirm-wipe-all') {
          const theme = appState.theme;
          appState = createBlankState();
          appState.theme = theme;
          persistState();
          closeModal();
          renderApp();
          showToast('已清空所有记录，开始全新的健身旅程！');
          return;
        }
        if (target.id === 'btn-close-modal-inner') {
          closeModal();
          return;
        }

        // Feature 5: Consistency Heatmap & Share Report Card
        if (target.hasAttribute('data-heatmap-days')) {
          uiState.heatmapDays = Number(target.getAttribute('data-heatmap-days')) === 364 ? 364 : 91;
          renderApp();
          return;
        }
        if (target.id === 'btn-open-share-card' && PRO.buildShareReportCardSvg) {
          const ctx = buildInsightsContext();
          const revDays = uiState.reviewDays === 30 ? 30 : 7;
          const rev = INSIGHTS.computePeriodReview(ctx, revDays);
          const adap = INSIGHTS.computeAdaptiveTDEE(ctx);
          const hd = PRO.buildConsistencyHeatmapData(ctx, 91);
          const gLabel = GOAL_PRESETS[appState.profile.goal] ? GOAL_PRESETS[appState.profile.goal].label.split('（')[0] : '增肌减脂重组';
          const svgStr = PRO.buildShareReportCardSvg(rev, adap, hd, appState.profile, gLabel);
          uiState._lastShareSvg = svgStr;
          openModal('🎴 FitCraft 个人训练饮食战报卡', '支持导出 PNG 高清图或矢量 SVG 发朋友圈 / 打卡群', PRO.renderShareCardModalBody(svgStr, revDays));
          return;
        }
        if (target.id === 'btn-copy-share-text') {
          const ctx = buildInsightsContext();
          const rev = INSIGHTS.computePeriodReview(ctx, uiState.reviewDays === 30 ? 30 : 7);
          const adap = INSIGHTS.computeAdaptiveTDEE(ctx);
          const txt = INSIGHTS.buildPlainTextReport(rev, adap);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () { showToast('已复制战报文本'); }).catch(function () { showToast('请手动在复盘页复制文字战报'); });
          }
          return;
        }
        if (target.id === 'btn-download-share-svg') {
          const svgStr = uiState._lastShareSvg || '';
          if (!svgStr) return;
          try {
            const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'fitcraft-report-' + getLocalDateStr() + '.svg';
            if (document.body && document.body.appendChild) document.body.appendChild(a);
            if (a.click) a.click();
            if (document.body && document.body.removeChild) document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            showToast('已开始下载 SVG 战报卡片');
          } catch (e) { showToast('当前环境不支持下载文件'); }
          return;
        }
        if (target.id === 'btn-download-share-png') {
          const svgStr = uiState._lastShareSvg || '';
          if (!svgStr) return;
          try {
            const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
            const svgUrl = URL.createObjectURL(svgBlob);
            const img = new Image();
            img.onload = function () {
              try {
                const canvas = document.createElement('canvas');
                canvas.width = 720;
                canvas.height = 960;
                const c2d = canvas.getContext('2d');
                c2d.drawImage(img, 0, 0, 720, 960);
                URL.revokeObjectURL(svgUrl);
                canvas.toBlob(function (pngBlob) {
                  if (!pngBlob) { showToast('导出 PNG 失败，请改用 SVG'); return; }
                  const pngUrl = URL.createObjectURL(pngBlob);
                  const a = document.createElement('a');
                  a.href = pngUrl;
                  a.download = 'fitcraft-report-' + getLocalDateStr() + '.png';
                  if (document.body && document.body.appendChild) document.body.appendChild(a);
                  if (a.click) a.click();
                  if (document.body && document.body.removeChild) document.body.removeChild(a);
                  setTimeout(function () { URL.revokeObjectURL(pngUrl); }, 1000);
                  showToast('已导出高清 PNG 战报图！');
                }, 'image/png');
              } catch (err2) {
                showToast('渲染 PNG 失败，请尝试下载 SVG');
              }
            };
            img.onerror = function () {
              URL.revokeObjectURL(svgUrl);
              showToast('浏览器转码 PNG 受限，请点击「下载矢量 SVG」');
            };
            img.src = svgUrl;
          } catch (e) { showToast('当前环境不支持 PNG 导出'); }
          return;
        }

        // Feature 3: Barcode & Nutrition Label OCR Scanner
        if (target.id === 'btn-open-label-scanner') {
          uiState.labelScan.error = '';
          uiState.labelScan.note = '';
          openLabelScannerModal();
          return;
        }
        if (target.hasAttribute('data-label-tab')) {
          uiState.labelScan.tab = target.getAttribute('data-label-tab') === 'barcode' ? 'barcode' : 'label';
          uiState.labelScan.error = '';
          refreshLabelScannerModal();
          return;
        }
        if (target.id === 'btn-parse-label-text' && PRO.parseNutritionLabelText) {
          const txtEl = document.getElementById('label-ocr-raw-text');
          const raw = (txtEl && txtEl.value) || uiState.labelScan.rawText || '';
          uiState.labelScan.rawText = raw;
          const res = PRO.parseNutritionLabelText(raw);
          if (!res.ok) {
            uiState.labelScan.error = res.error || '未能解析成分表内容';
            uiState.labelScan.note = '';
          } else {
            uiState.labelScan.error = '';
            if (res.name) uiState.labelScan.name = res.name;
            uiState.labelScan.grams = res.grams || 100;
            uiState.labelScan.kcal100 = res.kcal100;
            uiState.labelScan.p100 = res.p100;
            uiState.labelScan.c100 = res.c100;
            uiState.labelScan.f100 = res.f100;
            uiState.labelScan.note = res.note;
          }
          refreshLabelScannerModal();
          return;
        }
        if ((target.id === 'btn-lookup-barcode' || target.hasAttribute('data-barcode-preset')) && PRO.lookupBarcodeProduct) {
          const code = target.hasAttribute('data-barcode-preset')
            ? target.getAttribute('data-barcode-preset')
            : (((document.getElementById('label-barcode-input') || {}).value) || uiState.labelScan.barcode || '');
          uiState.labelScan.barcode = code;
          uiState.labelScan.loading = true;
          uiState.labelScan.error = '';
          uiState.labelScan.note = '';
          refreshLabelScannerModal();
          PRO.lookupBarcodeProduct(code).then(function (res) {
            uiState.labelScan.loading = false;
            if (res && res.found && res.product) {
              const p = res.product;
              uiState.labelScan.name = p.name;
              uiState.labelScan.grams = p.servingGrams || 100;
              uiState.labelScan.kcal100 = p.kcal100;
              uiState.labelScan.p100 = p.p100;
              uiState.labelScan.c100 = p.c100;
              uiState.labelScan.f100 = p.f100;
              uiState.labelScan.category = p.category || 'snack';
              uiState.labelScan.note = (res.source === 'local_preset' ? '已从内置常见包装食库匹配：' : '已从 OpenFoodFacts 匹配：') + p.name;
            } else {
              uiState.labelScan.error = (res && res.error) || '未查到该条码食品';
            }
            refreshLabelScannerModal();
          });
          return;
        }
        if (target.id === 'btn-label-save-only' || target.id === 'btn-label-save-and-log') {
          const ls = uiState.labelScan;
          const nm = (((document.getElementById('label-food-name') || {}).value) || ls.name || '').trim();
          if (!nm) {
            showToast('请填写食物名称后再保存');
            return;
          }
          const grams = Math.max(1, Math.round(Number(((document.getElementById('label-food-grams') || {}).value) || ls.grams) || 100));
          const kcal100 = Math.max(0, Math.round(Number(((document.getElementById('label-food-kcal') || {}).value) ?? ls.kcal100) || 0));
          const p100 = Math.max(0, round1(Number(((document.getElementById('label-food-p') || {}).value) ?? ls.p100) || 0));
          const c100 = Math.max(0, round1(Number(((document.getElementById('label-food-c') || {}).value) ?? ls.c100) || 0));
          const f100 = Math.max(0, round1(Number(((document.getElementById('label-food-f') || {}).value) ?? ls.f100) || 0));
          const cat = ((document.getElementById('label-food-cat') || {}).value) || ls.category || 'snack';

          if (!Array.isArray(appState.customFoods)) appState.customFoods = [];
          const cfId = 'cf_lbl_' + Date.now();
          appState.customFoods.push({
            id: cfId,
            name: nm,
            category: cat,
            kcal: kcal100,
            p: p100,
            c: c100,
            f: f100,
            portions: [{ label: '1份 ' + grams + 'g', grams: grams }]
          });

          if (target.id === 'btn-label-save-and-log') {
            const dStr = uiState.nutritionDate || getLocalDateStr();
            if (!appState.nutritionLogs[dStr]) appState.nutritionLogs[dStr] = [];
            appState.nutritionLogs[dStr].push({
              id: generateId('nl'),
              meal: uiState.selectedMeal || 'snack',
              foodId: cfId,
              grams: grams
            });
            appState.isDemoMode = false;
          }
          persistState();
          closeModal();
          renderApp();
          showToast(target.id === 'btn-label-save-and-log'
            ? ('已保存「' + nm + '」并记入今日' + (MEAL_NAMES[uiState.selectedMeal || 'snack'] || '餐次') + '（' + Math.round(kcal100 * grams / 100) + ' kcal）')
            : ('已将「' + nm + '」存入自定义食物库'));
          return;
        }

        // Feature 4: Weekly Smart Grocery List
        if (target.id === 'btn-open-grocery-list') {
          openGroceryModal();
          return;
        }
        if (target.hasAttribute('data-grocery-source')) {
          uiState.grocery.source = target.getAttribute('data-grocery-source') || 'recommended';
          refreshGroceryModal();
          return;
        }
        if (target.hasAttribute('data-grocery-days')) {
          uiState.grocery.days = Number(target.getAttribute('data-grocery-days')) || 7;
          refreshGroceryModal();
          return;
        }
        if (target.hasAttribute('data-toggle-grocery-item')) {
          if (PRO.ensureProState) PRO.ensureProState(appState);
          const gid = target.getAttribute('data-toggle-grocery-item');
          appState.groceryChecks[gid] = !appState.groceryChecks[gid];
          persistState();
          refreshGroceryModal();
          return;
        }
        if (target.id === 'btn-add-grocery-custom') {
          if (PRO.ensureProState) PRO.ensureProState(appState);
          const nmEl = document.getElementById('grocery-custom-name');
          const qtyEl = document.getElementById('grocery-custom-qty');
          const nm = (nmEl && nmEl.value.trim()) || '';
          if (!nm) { showToast('请输入需要加购的物品名称'); return; }
          appState.groceryCustomItems.push({
            id: generateId('gc'),
            name: nm,
            qty: (qtyEl && qtyEl.value.trim()) || '1份',
            checked: false
          });
          persistState();
          refreshGroceryModal();
          return;
        }
        if (target.hasAttribute('data-toggle-grocery-custom')) {
          if (PRO.ensureProState) PRO.ensureProState(appState);
          const gcid = target.getAttribute('data-toggle-grocery-custom');
          const it = appState.groceryCustomItems.find(function (c) { return c.id === gcid; });
          if (it) it.checked = !it.checked;
          persistState();
          refreshGroceryModal();
          return;
        }
        if (target.hasAttribute('data-del-grocery-custom')) {
          if (PRO.ensureProState) PRO.ensureProState(appState);
          const gcid = target.getAttribute('data-del-grocery-custom');
          appState.groceryCustomItems = appState.groceryCustomItems.filter(function (c) { return c.id !== gcid; });
          persistState();
          refreshGroceryModal();
          return;
        }
        if (target.id === 'btn-reset-grocery-checks') {
          if (PRO.ensureProState) PRO.ensureProState(appState);
          appState.groceryChecks = {};
          appState.groceryCustomItems.forEach(function (c) { c.checked = false; });
          persistState();
          refreshGroceryModal();
          showToast('已重置采购勾选进度');
          return;
        }
        if (target.id === 'btn-copy-grocery-list' && PRO.buildWeeklyGroceryList && PRO.formatGroceryPlainText) {
          if (PRO.ensureProState) PRO.ensureProState(appState);
          const data = PRO.buildWeeklyGroceryList(buildInsightsContext(), uiState.grocery);
          const txt = PRO.formatGroceryPlainText(data, appState.groceryCustomItems);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
              showToast('已复制本周买菜采购清单到剪贴板！');
            }).catch(function () { showToast('复制受限，请截图或直接对照勾买'); });
          }
          return;
        }

        // Feature 6: Watch / Health CSV Importer
        if (target.id === 'btn-open-health-import') {
          uiState.healthImport.error = '';
          openHealthImportModal();
          return;
        }
        if (target.id === 'btn-download-health-template' && PRO.getSampleHealthCsvTemplate) {
          const csvTxt = '\uFEFF' + PRO.getSampleHealthCsvTemplate();
          uiState.healthImport.rawText = PRO.getSampleHealthCsvTemplate();
          const parsed = PRO.parseHealthCsvText(uiState.healthImport.rawText);
          uiState.healthImport.parsed = parsed.ok ? parsed : null;
          uiState.healthImport.error = '';
          try {
            const blob = new Blob([csvTxt], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'fitcraft-health-template.csv';
            if (document.body && document.body.appendChild) document.body.appendChild(a);
            if (a.click) a.click();
            if (document.body && document.body.removeChild) document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          } catch (e) {}
          refreshHealthImportModal();
          showToast('已填入并下载示例 CSV 模板，可直接预览合并或改写');
          return;
        }
        if (target.id === 'btn-parse-health-csv' && PRO.parseHealthCsvText) {
          const el = document.getElementById('health-csv-paste');
          const raw = (el && el.value) || uiState.healthImport.rawText || '';
          uiState.healthImport.rawText = raw;
          const res = PRO.parseHealthCsvText(raw);
          uiState.healthImport.parsed = res.ok ? res : null;
          uiState.healthImport.error = res.ok ? '' : (res.error || '未能解析有效记录');
          refreshHealthImportModal();
          return;
        }
        if (target.id === 'btn-confirm-health-import' && PRO.applyImportedHealthRecords) {
          const pRes = uiState.healthImport.parsed;
          if (!pRes || !pRes.records || !pRes.records.length) {
            showToast('请先解析出有效健康数据再确认导入');
            return;
          }
          const summary = PRO.applyImportedHealthRecords(appState, pRes, getLocalDateStr);
          appState.isDemoMode = false;
          uiState.healthImport = { rawText: '', parsed: null, error: '' };
          persistState();
          closeModal();
          renderApp();
          showToast('导入成功：已合并 ' + summary.habits + ' 天习惯/步数、' + summary.sleeps + ' 晚睡眠、' + summary.bodies + ' 条体重体脂！');
          return;
        }

        // Feature 7: Mesocycle & Auto-Deload Controls
        if (target.id === 'btn-save-mesocycle') {
          if (PRO.ensureProState) PRO.ensureProState(appState);
          const enEl = document.getElementById('meso-enabled');
          const wkEl = document.getElementById('meso-weeks');
          const stEl = document.getElementById('meso-start-date');
          const afEl = document.getElementById('meso-auto-fatigue');
          appState.mesocycle.enabled = enEl ? enEl.checked : appState.mesocycle.enabled;
          appState.mesocycle.totalWeeks = wkEl ? Math.max(4, Math.min(8, Number(wkEl.value) || 6)) : appState.mesocycle.totalWeeks;
          appState.mesocycle.startDate = (stEl && stEl.value) || appState.mesocycle.startDate || getLocalDateStr();
          appState.mesocycle.autoDeloadOnFatigue = afEl ? afEl.checked : appState.mesocycle.autoDeloadOnFatigue;
          persistState();
          renderApp();
          showToast(appState.mesocycle.enabled ? ('已保存并启用 ' + appState.mesocycle.totalWeeks + ' 周周期化调度！') : '已保存周期设置（未启用）');
          return;
        }
        if (target.id === 'btn-toggle-manual-deload') {
          if (PRO.ensureProState) PRO.ensureProState(appState);
          appState.mesocycle.enabled = true;
          appState.mesocycle.manualDeloadWeek = !appState.mesocycle.manualDeloadWeek;
          persistState();
          renderApp();
          showToast(appState.mesocycle.manualDeloadWeek ? '已进入本周减载保护（加载训练将自动降重 -20% / 减组 40%）' : '已退出手动减载周，恢复正常周期负荷');
          return;
        }
        if (target.id === 'btn-reset-mesocycle') {
          if (PRO.ensureProState) PRO.ensureProState(appState);
          appState.mesocycle.startDate = getLocalDateStr();
          appState.mesocycle.manualDeloadWeek = false;
          persistState();
          renderApp();
          showToast('已将周期进度重置为今日（第 1 周开始）');
          return;
        }

        // Feature 8: Female Cycle Adaptive Mode Controls
        if (target.id === 'btn-cycle-period-today') {
          if (PRO.ensureProState) PRO.ensureProState(appState);
          appState.cycleMode.enabled = true;
          appState.cycleMode.lastPeriodStart = getLocalDateStr();
          persistState();
          renderApp();
          showToast('已记录今日为经期第 1 天，热量缓冲与护航配重已同步！');
          return;
        }
        if (target.id === 'btn-save-cycle-mode') {
          if (PRO.ensureProState) PRO.ensureProState(appState);
          const enEl = document.getElementById('cycle-enabled');
          const stEl = document.getElementById('cycle-last-start');
          const lenEl = document.getElementById('cycle-length');
          const pLenEl = document.getElementById('cycle-period-len');
          const akEl = document.getElementById('cycle-auto-kcal');
          const awEl = document.getElementById('cycle-auto-weight');
          appState.cycleMode.enabled = enEl ? enEl.checked : appState.cycleMode.enabled;
          appState.cycleMode.lastPeriodStart = (stEl && stEl.value) || appState.cycleMode.lastPeriodStart || getLocalDateStr();
          appState.cycleMode.cycleLength = lenEl ? Math.max(21, Math.min(45, Number(lenEl.value) || 28)) : 28;
          appState.cycleMode.periodLength = pLenEl ? Math.max(2, Math.min(10, Number(pLenEl.value) || 5)) : 5;
          appState.cycleMode.autoAdjustCalories = akEl ? akEl.checked : true;
          appState.cycleMode.autoAdjustWeights = awEl ? awEl.checked : true;
          persistState();
          renderApp();
          showToast(appState.cycleMode.enabled ? '生理周期自适应模式已更新并生效' : '生理周期模式设置已保存（未启用）');
          return;
        }
      });

      let quickPersistTimer = null;
      function scheduleQuickPersist() {
        if (quickPersistTimer) clearTimeout(quickPersistTimer);
        quickPersistTimer = setTimeout(function () {
          quickPersistTimer = null;
          persistState();
        }, 350);
      }

      // Change & Input Delegation
      document.addEventListener('change', function (ev) {
        const t = ev.target;
        // Dashboard habits
        if (t.id === 'dash-steps' || t.id === 'dash-sleep') {
          const today = getLocalDateStr();
          if (!appState.habits[today]) appState.habits[today] = { waterMl: 0, steps: 0, sleepHours: 7.5 };
          if (t.id === 'dash-steps') {
            appState.habits[today].steps = Math.max(0, Number(t.value) || 0);
            persistState();
          } else {
            const hrs = clamp(Number(t.value) || 0, 0, 24);
            appState.habits[today].sleepHours = hrs;
            ensureSleepState(appState);
            const existingIdx = appState.sleepLogs.findIndex(function (s) { return s.date === today; });
            if (existingIdx >= 0) {
              appState.sleepLogs[existingIdx].durationHours = hrs;
            } else {
              appState.sleepLogs.push({
                id: generateId('sl'),
                date: today,
                bedtime: '23:15',
                wakeTime: '07:00',
                durationHours: hrs,
                quality: hrs >= 7 ? 4 : 3,
                awakenings: 0,
                napMin: 0,
                energy: hrs >= 7 ? 4 : 3,
                factors: [],
                note: '总览快捷记录'
              });
            }
            persistState();
            showToast('已记录今日睡眠 ' + hrs + ' 小时并同步至睡眠档案');
          }
          return;
        }
        // Sleep preferences & check-in form live sync
        if (t.id === 'sleep-pref-wake' || t.id === 'sleep-pref-chrono' || t.id === 'sleep-pref-workout' || t.id === 'sleep-pref-caffeine' || t.id === 'sleep-pref-issue') {
          ensureSleepState(appState);
          const cur = getSleepPrefs();
          const elWake = document.getElementById('sleep-pref-wake');
          const elChrono = document.getElementById('sleep-pref-chrono');
          const elWorkout = document.getElementById('sleep-pref-workout');
          const elCaf = document.getElementById('sleep-pref-caffeine');
          const elIssue = document.getElementById('sleep-pref-issue');
          appState.sleepPrefs = {
            wakeTarget: (elWake && elWake.value) || cur.wakeTarget,
            chronotype: (elChrono && elChrono.value) || cur.chronotype,
            workoutSlot: (elWorkout && elWorkout.value) || cur.workoutSlot,
            caffeineHabit: (elCaf && elCaf.value) || cur.caffeineHabit,
            issue: (elIssue && elIssue.value) || cur.issue
          };
          persistState();
          renderApp();
          showToast('已更新专属睡眠计划与作息时间表');
          return;
        }
        if (t.id === 'sleep-date' || t.id === 'sleep-bedtime' || t.id === 'sleep-waketime' || t.id === 'sleep-quality' || t.id === 'sleep-energy' || t.id === 'sleep-awakenings' || t.id === 'sleep-nap') {
          if (t.id === 'sleep-date') uiState.sleepDraft.date = t.value || getLocalDateStr();
          else if (t.id === 'sleep-bedtime') uiState.sleepDraft.bedtime = t.value || '23:15';
          else if (t.id === 'sleep-waketime') uiState.sleepDraft.wakeTime = t.value || '07:00';
          else if (t.id === 'sleep-quality') uiState.sleepDraft.quality = Number(t.value) || 4;
          else if (t.id === 'sleep-energy') uiState.sleepDraft.energy = Number(t.value) || 4;
          else if (t.id === 'sleep-awakenings') uiState.sleepDraft.awakenings = Math.max(0, Number(t.value) || 0);
          else if (t.id === 'sleep-nap') uiState.sleepDraft.napMin = Math.max(0, Number(t.value) || 0);
          const prevBadge = document.getElementById('sleep-duration-preview');
          if (prevBadge) {
            prevBadge.textContent = '预计睡眠 ' + computeSleepDurationHours(uiState.sleepDraft.bedtime, uiState.sleepDraft.wakeTime) + ' 小时';
          }
          return;
        }
        // Plan matcher
        if (t.id === 'match-goal' || t.id === 'match-level' || t.id === 'match-days' || t.id === 'match-equip') {
          appState.matcherPrefs = {
            goal: document.getElementById('match-goal').value,
            level: document.getElementById('match-level').value,
            days: Number(document.getElementById('match-days').value),
            equip: document.getElementById('match-equip').value
          };
          persistState();
          renderApp();
          return;
        }
        // Exercise filters
        if (t.id === 'ex-equip' || t.id === 'ex-diff') {
          uiState.exFilters.equipment = document.getElementById('ex-equip').value;
          uiState.exFilters.difficulty = document.getElementById('ex-diff').value;
          renderApp();
          return;
        }
        // Workout active title & set edits
        if (t.id === 'active-workout-title' && appState.activeWorkout) {
          appState.activeWorkout.title = t.value;
          persistState();
          return;
        }
        if (t.id === 'chk-auto-timer') {
          uiState.timer.autoStartOnSet = t.checked;
          return;
        }
        if (t.id === 'active-workout-note' && appState.activeWorkout) {
          appState.activeWorkout.note = t.value || '';
          if (quickPersistTimer) { clearTimeout(quickPersistTimer); quickPersistTimer = null; }
          persistState();
          return;
        }
        if (t.hasAttribute('data-set-field') && appState.activeWorkout) {
          const field = t.getAttribute('data-set-field');
          const exIdx = Number(t.getAttribute('data-ex-idx'));
          const sIdx = Number(t.getAttribute('data-set-idx'));
          if (appState.activeWorkout.exercises[exIdx] && appState.activeWorkout.exercises[exIdx].sets[sIdx]) {
            appState.activeWorkout.exercises[exIdx].sets[sIdx][field] = Number(t.value) || 0;
          }
          if (quickPersistTimer) { clearTimeout(quickPersistTimer); quickPersistTimer = null; }
          persistState();
          syncActiveWorkoutLiveDOM(exIdx, sIdx);
          return;
        }
        if (t.hasAttribute('data-toggle-set-done') && appState.activeWorkout) {
          const parts = t.getAttribute('data-toggle-set-done').split(':');
          const exIdx = Number(parts[0]), sIdx = Number(parts[1]);
          const item = appState.activeWorkout.exercises[exIdx];
          const st = item.sets[sIdx];
          st.done = t.checked;
          persistState();
          if (t.checked && uiState.timer.autoStartOnSet) {
            const ex = EXERCISE_MAP[item.exerciseId];
            const sType = st.setType || 'working';
            let rSec = (ex && ex.restSec) || 90;
            if (sType === 'warmup') rSec = Math.max(30, Math.round(rSec * 0.5));
            else if (sType === 'drop') rSec = 30;
            RestTimer.start(rSec, sType === 'drop' ? '递减组短歇倒计时' : (sType === 'warmup' ? '热身组过渡倒计时' : '组间休息倒计时'));
          }
          renderApp();
          return;
        }
        if (t.id === 'history-ex-select') {
          uiState.historyExId = t.value;
          renderApp();
          return;
        }
        if (t.id === 'cardio-date') {
          uiState.cardioDraft.date = t.value || getLocalDateStr();
          return;
        }
        // Nutrition date, diet preferences & meal select
        if (t.id === 'nutr-date-input') {
          uiState.nutritionDate = t.value || getLocalDateStr();
          renderApp();
          return;
        }
        if (t.id === 'diet-region' || t.id === 'diet-flavor' || t.id === 'diet-staple' || t.id === 'diet-snack' || t.id === 'chk-diet-scale') {
          const cur = getDietPrefs();
          const elRegion = document.getElementById('diet-region');
          const elFlavor = document.getElementById('diet-flavor');
          const elStaple = document.getElementById('diet-staple');
          const elSnack = document.getElementById('diet-snack');
          const elScale = document.getElementById('chk-diet-scale');
          appState.dietPrefs = {
            region: elRegion ? elRegion.value : cur.region,
            flavor: elFlavor ? elFlavor.value : cur.flavor,
            staple: elStaple ? elStaple.value : cur.staple,
            snackMode: elSnack ? elSnack.value : cur.snackMode,
            scaleToTarget: elScale ? elScale.checked : cur.scaleToTarget
          };
          persistState();
          renderApp();
          return;
        }
        if (t.id === 'chk-modal-diet-scale') {
          uiState.recipeFilters.scaleToTarget = t.checked;
          document.getElementById('modal-body').innerHTML = renderMealTemplatesModalBody();
          return;
        }
        if ((t.id === 'input-photo-camera' || t.id === 'input-photo-album') && t.files && t.files[0]) {
          const file = t.files[0];
          uiState.photoScan.recognizing = true;
          uiState.photoScan.error = '';
          const mbLoading = document.getElementById('modal-body');
          if (mbLoading && document.getElementById('photo-food-modal-root')) {
            mbLoading.innerHTML = renderPhotoFoodModalBody();
          }
          FoodPhotoAI.compressImageFile(file).then(function (imgData) {
            uiState.photoScan.dataUrl = imgData.dataUrl;
            uiState.photoScan.base64 = imgData.base64;
            uiState.photoScan.mimeType = imgData.mimeType;
            uiState.photoScan.colorStats = imgData.colorStats;
            return FoodPhotoAI.analyzeCurrentPhoto();
          }).catch(function (err) {
            uiState.photoScan.recognizing = false;
            uiState.photoScan.error = err.message || '图片处理失败';
            const mbErr = document.getElementById('modal-body');
            if (mbErr && document.getElementById('photo-food-modal-root')) {
              mbErr.innerHTML = renderPhotoFoodModalBody();
            }
          });
          return;
        }
        if (t.id === 'photo-scene-select') {
          uiState.photoScan.scene = t.value || 'chinese_box';
          if (uiState.photoScan.modeUsed === 'offline' || !FoodPhotoAI.getConfig().hasApiKey) {
            FoodPhotoAI.analyzeCurrentPhoto().then(function () {
              const mb = document.getElementById('modal-body');
              if (mb && document.getElementById('photo-food-modal-root')) {
                mb.innerHTML = renderPhotoFoodModalBody();
              }
            });
          }
          return;
        }
        if (t.id === 'photo-meal-select') {
          uiState.photoScan.meal = t.value || 'lunch';
          updatePhotoModalLiveTotals();
          return;
        }
        if (t.id === 'photo-vision-provider') {
          const prov = t.value;
          const preset = VISION_PROVIDERS[prov];
          if (preset) {
            const mEl = document.getElementById('photo-vision-model');
            const uEl = document.getElementById('photo-vision-url');
            const kEl = document.getElementById('photo-vision-key');
            const linkEl = document.getElementById('photo-vision-setup-link');
            const warnEl = document.getElementById('photo-vision-cors-warn');
            const resEl = document.getElementById('photo-vision-test-result');
            if (mEl) mEl.value = preset.model;
            if (uEl) uEl.value = preset.url;
            if (kEl) kEl.placeholder = preset.keyHint;
            if (linkEl) {
              if (preset.setupUrl) {
                linkEl.href = preset.setupUrl;
                linkEl.style.display = '';
              } else {
                linkEl.style.display = 'none';
              }
            }
            if (warnEl) {
              if (preset.corsWarning) {
                warnEl.textContent = preset.corsWarning;
                warnEl.style.display = '';
              } else {
                warnEl.textContent = '';
                warnEl.style.display = 'none';
              }
            }
            if (resEl) resEl.style.display = 'none';
            uiState.photoScan.testResult = null;
          }
          return;
        }
        if (t.hasAttribute('data-photo-map-food')) {
          const idx = Number(t.getAttribute('data-photo-map-food'));
          const foodId = t.value;
          const item = uiState.photoScan.items[idx];
          if (item && foodId) {
            const fd = findFoodById(foodId);
            if (fd) {
              item.matchedFoodId = fd.id;
              item.name = fd.name.split('（')[0];
              item.kcal100 = Number(fd.kcal) || 0;
              item.p100 = Number(fd.p) || 0;
              item.c100 = Number(fd.c) || 0;
              item.f100 = Number(fd.f) || 0;
              document.getElementById('modal-body').innerHTML = renderPhotoFoodModalBody();
            }
          }
          return;
        }
        if (t.id === 'food-meal-select') {
          uiState.selectedMeal = t.value;
          renderApp();
          return;
        }
        if (t.id === 'chk-cloud-autosync') {
          CloudSync.setAutoSync(t.checked);
          showToast(t.checked ? '已开启全自动双向云同步' : '已暂停自动云同步（仍可手动点击同步）');
          return;
        }
        // Posture standing photo upload
        if (t.id === 'input-posture-photo' && t.files && t.files[0]) {
          const file = t.files[0];
          FoodPhotoAI.compressImageFile(file).then(function (imgData) {
            uiState.posture.photoDataUrl = imgData.dataUrl;
            uiState.posture.photoBase64 = imgData.base64;
            uiState.posture.photoMimeType = imgData.mimeType || 'image/jpeg';
            uiState.posture.useDemoSilhouette = false;
            uiState.posture.aiReport = '';
            uiState.posture.aiError = '';
            renderApp();
            showToast('照片已加载，拖动绿点对齐解剖位置即可实时测角！');
          }).catch(function (err) {
            showToast('图片读取失败：' + (err && err.message ? err.message : '未知错误'));
          });
          return;
        }
        // Progress Photo Wall Upload & Draft Fields
        if (t.id === 'photo-wall-date') {
          uiState.photoWall.date = t.value || getLocalDateStr();
          return;
        }
        if (t.id === 'photo-wall-angle') {
          uiState.photoWall.uploadAngle = t.value || 'front';
          return;
        }
        if (t.id === 'input-progress-photo' && t.files && t.files[0]) {
          const file = t.files[0];
          const dt = (uiState.photoWall && uiState.photoWall.date) || getLocalDateStr();
          const ang = (uiState.photoWall && uiState.photoWall.uploadAngle) || 'front';
          const nt = ((uiState.photoWall && uiState.photoWall.note) || '').trim();
          const store = INSIGHTS.ProgressPhotoStore;
          if (!store) return;
          store.compressImageFile(file).then(function (img) {
            const bl = (appState.bodyLogs || []).find(function (b) { return b.date === dt; }) || (appState.bodyLogs || []).slice().sort(function (a, b) { return b.date.localeCompare(a.date); })[0] || {};
            const res = store.add({
              id: 'p_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
              date: dt,
              angle: ang,
              dataUrl: img.dataUrl,
              note: nt,
              weight: bl.weight || appState.profile.weight || '',
              waist: bl.waist || '',
              bodyFat: bl.bodyFat || ''
            });
            if (!res.ok) { showToast(res.error || '保存进度照失败'); return; }
            uiState.photoWall.note = '';
            uiState.photoWall.afterId = res.list[0] ? res.list[0].id : '';
            renderApp();
            showToast('进度照已加密压存本机（仅本地查看）！');
          }).catch(function (err) {
            showToast('图片处理失败：' + (err && err.message ? err.message : '未知错误'));
          });
          return;
        }
        // Label & Barcode Scanner Photo Upload & Category
        if (t.id === 'input-label-photo' && t.files && t.files[0]) {
          const file = t.files[0];
          const ls = uiState.labelScan;
          ls.loading = true;
          ls.error = '';
          ls.note = '';
          refreshLabelScannerModal();
          FoodPhotoAI.compressImageFile(file).then(function (imgData) {
            if (FoodPhotoAI.getConfig().hasApiKey && FoodPhotoAI.analyzeNutritionLabel) {
              return FoodPhotoAI.analyzeNutritionLabel(imgData.base64, imgData.mimeType).then(function (parsed) {
                ls.loading = false;
                if (parsed.name) ls.name = parsed.name;
                ls.grams = parsed.grams || 100;
                ls.kcal100 = parsed.kcal100;
                ls.p100 = parsed.p100;
                ls.c100 = parsed.c100;
                ls.f100 = parsed.f100;
                ls.note = parsed.note || 'AI 已识别成分表数值，请核对后入账';
                refreshLabelScannerModal();
              });
            } else {
              ls.loading = false;
              ls.error = '尚未配置 AI 视觉密钥：可在下方「方式 B」直接粘贴成分表文字进行离线 kJ/千卡 换算，或点击拍照识图配置密钥。';
              refreshLabelScannerModal();
            }
          }).catch(function (err) {
            ls.loading = false;
            ls.error = '成分表识别失败：' + ((err && err.message) || '请改用下方文字粘贴解析');
            refreshLabelScannerModal();
          });
          return;
        }
        if (t.id === 'label-food-cat') {
          uiState.labelScan.category = t.value || 'snack';
          return;
        }
        if (t.id === 'grocery-scale-toggle') {
          uiState.grocery.scaleToTarget = Boolean(t.checked);
          refreshGroceryModal();
          return;
        }
        if (t.id === 'input-health-csv-file' && t.files && t.files[0]) {
          const reader = new FileReader();
          reader.onload = function (ev) {
            const raw = String((ev && ev.target && ev.target.result) || '');
            uiState.healthImport.rawText = raw;
            if (PRO.parseHealthCsvText) {
              const res = PRO.parseHealthCsvText(raw);
              uiState.healthImport.parsed = res.ok ? res : null;
              uiState.healthImport.error = res.ok ? '' : (res.error || 'CSV 解析失败');
            }
            refreshHealthImportModal();
          };
          reader.readAsText(t.files[0]);
          return;
        }
        // JSON Import
        if (t.id === 'input-import-json' && t.files && t.files[0]) {
          const reader = new FileReader();
          reader.onload = function (e) {
            try {
              const parsed = JSON.parse(e.target.result);
              if (!parsed || typeof parsed !== 'object' || !parsed.profile || !Array.isArray(parsed.bodyLogs)) {
                showToast('备份文件格式无效，请选择 FitCraft 导出的 JSON 文件');
                return;
              }
              ensureSleepState(parsed);
              ensurePostureState(parsed);
              if (INSIGHTS.ensureExtendedState) INSIGHTS.ensureExtendedState(parsed);
              if (PRO.ensureProState) PRO.ensureProState(parsed);
              appState = parsed;
              applyTheme();
              persistState();
              renderApp();
              showToast('备份恢复成功！');
            } catch (err) {
              showToast('无法解析 JSON 文件：' + err.message);
            }
          };
          reader.readAsText(t.files[0]);
        }
      });

      const composingInputIds = new Set();
      document.addEventListener('compositionstart', function (ev) {
        if (ev.target && (ev.target.id === 'food-search' || ev.target.id === 'ex-search' || ev.target.id === 'glossary-search' || ev.target.id === 'modal-glossary-search')) {
          composingInputIds.add(ev.target.id);
        }
      });
      document.addEventListener('compositionend', function (ev) {
        const tid = ev.target && ev.target.id;
        if (!tid) return;
        if (composingInputIds.has(tid) || tid === 'food-search' || tid === 'ex-search' || tid === 'glossary-search' || tid === 'modal-glossary-search') {
          composingInputIds.delete(tid);
          if (tid === 'food-search') {
            uiState.foodSearch = ev.target.value;
            if (uiState.foodNameLookup && uiState.foodNameLookup.query && uiState.foodNameLookup.query !== (uiState.foodSearch || '').trim()) {
              uiState.foodNameLookup = { loading: false, query: '', result: null, error: '' };
            }
            const slot = document.getElementById('food-search-results-slot');
            if (slot) slot.innerHTML = renderFoodSearchResultsHtml();
          } else if (tid === 'ex-search') {
            uiState.exFilters.search = ev.target.value;
            const slot = document.getElementById('ex-results-slot');
            if (slot) slot.innerHTML = renderExerciseListResultsHtml();
          } else if (tid === 'glossary-search') {
            uiState.glossaryFilters.search = ev.target.value;
            const slot = document.getElementById('glossary-results-slot');
            if (slot) slot.innerHTML = renderGlossaryResultsHtml();
          } else if (tid === 'modal-glossary-search') {
            uiState.glossaryFilters.search = ev.target.value;
            const slot = document.getElementById('modal-glossary-results-slot');
            if (slot) slot.innerHTML = renderModalGlossaryListHtml();
          }
        }
      });

      document.addEventListener('input', function (ev) {
        const t = ev.target;
        if (t.id === 'active-workout-note') {
          if (appState.activeWorkout) {
            appState.activeWorkout.note = t.value || '';
            scheduleQuickPersist();
          }
          return;
        }
        if (t.hasAttribute('data-set-field') && appState.activeWorkout) {
          const field = t.getAttribute('data-set-field');
          const exIdx = Number(t.getAttribute('data-ex-idx'));
          const sIdx = Number(t.getAttribute('data-set-idx'));
          if (appState.activeWorkout.exercises[exIdx] && appState.activeWorkout.exercises[exIdx].sets[sIdx]) {
            appState.activeWorkout.exercises[exIdx].sets[sIdx][field] = Number(t.value) || 0;
            syncActiveWorkoutLiveDOM(exIdx, sIdx);
            scheduleQuickPersist();
          }
          return;
        }
        if (t.id === 'edit-food-grams-input') {
          const eid = uiState.editingFoodEntryId;
          const list = appState.nutritionLogs[uiState.nutritionDate] || [];
          const entry = list.find(function (e) { return e.id === eid; });
          const prevEl = document.getElementById('edit-food-live-preview');
          if (entry && prevEl) {
            const gVal = Math.max(1, Number(t.value) || 0);
            const m = getEntryMacros(Object.assign({}, entry, { grams: gVal }));
            prevEl.innerHTML = '按 ' + gVal + 'g 合计：<strong>' + m.kcal + ' kcal</strong> · 蛋白 ' + m.p + 'g / 碳水 ' + m.c + 'g / 脂肪 ' + m.f + 'g';
          }
          return;
        }
        if (t.id === 'label-ocr-raw-text') {
          uiState.labelScan.rawText = t.value || '';
          return;
        }
        if (t.id === 'label-barcode-input') {
          uiState.labelScan.barcode = t.value || '';
          return;
        }
        if (t.id === 'label-food-name') {
          uiState.labelScan.name = t.value || '';
          return;
        }
        if (t.id === 'label-food-grams' || t.id === 'label-food-kcal' || t.id === 'label-food-p' || t.id === 'label-food-c' || t.id === 'label-food-f') {
          const ls = uiState.labelScan;
          if (t.id === 'label-food-grams') ls.grams = Math.max(1, Number(t.value) || 0);
          else if (t.id === 'label-food-kcal') ls.kcal100 = Math.max(0, Number(t.value) || 0);
          else if (t.id === 'label-food-p') ls.p100 = Math.max(0, Number(t.value) || 0);
          else if (t.id === 'label-food-c') ls.c100 = Math.max(0, Number(t.value) || 0);
          else if (t.id === 'label-food-f') ls.f100 = Math.max(0, Number(t.value) || 0);
          const lp = document.getElementById('label-live-preview');
          if (lp) {
            const gVal = Math.max(1, Number(ls.grams) || 100);
            const r = gVal / 100;
            lp.textContent = '当前份量 ' + gVal + 'g ≈ ' + Math.round((Number(ls.kcal100) || 0) * r) + ' kcal (P ' + round1((Number(ls.p100) || 0) * r) + 'g / C ' + round1((Number(ls.c100) || 0) * r) + 'g / F ' + round1((Number(ls.f100) || 0) * r) + 'g)';
          }
          return;
        }
        if (t.id === 'health-csv-paste') {
          uiState.healthImport.rawText = t.value || '';
          return;
        }
        if (t.id === 'posture-note') {
          uiState.posture.note = t.value || '';
          return;
        }
        if (t.id === 'photo-wall-note') {
          uiState.photoWall.note = t.value || '';
          return;
        }
        if (t.id === 'photo-compare-slider') {
          const pct = clamp(Number(t.value) || 0, 0, 100);
          uiState.photoWall.sliderPct = pct;
          const afterLayer = document.getElementById('photo-compare-after-layer');
          const divider = document.getElementById('photo-compare-divider');
          if (afterLayer) afterLayer.style.clipPath = 'inset(0 ' + (100 - pct) + '% 0 0)';
          if (divider) divider.style.left = pct + '%';
          return;
        }
        if (t.id === 'barbell-target-kg') {
          if (t.value === '' || !isFinite(Number(t.value)) || Number(t.value) < 10) return;
          uiState.barbellTool.targetKg = Number(t.value);
          if (INSIGHTS.renderBarbellToolModalBody) {
            const mb = document.getElementById('modal-body');
            let exName = '';
            if (uiState.barbellTool.exIdx >= 0 && appState.activeWorkout && appState.activeWorkout.exercises[uiState.barbellTool.exIdx]) {
              const exObj = EXERCISE_MAP[appState.activeWorkout.exercises[uiState.barbellTool.exIdx].exerciseId];
              if (exObj) exName = exObj.name;
            }
            if (mb) {
              mb.innerHTML = INSIGHTS.renderBarbellToolModalBody(uiState.barbellTool, exName);
              const el = document.getElementById('barbell-target-kg');
              if (el) {
                el.focus();
                try { if (el.type !== 'number' && el.setSelectionRange) el.setSelectionRange(el.value.length, el.value.length); } catch (e) {}
              }
            }
          }
          return;
        }
        if (t.id === 'sleep-bedtime' || t.id === 'sleep-waketime') {
          if (t.id === 'sleep-bedtime') uiState.sleepDraft.bedtime = t.value || '23:15';
          else uiState.sleepDraft.wakeTime = t.value || '07:00';
          const prevBadge = document.getElementById('sleep-duration-preview');
          if (prevBadge) {
            prevBadge.textContent = '预计睡眠 ' + computeSleepDurationHours(uiState.sleepDraft.bedtime, uiState.sleepDraft.wakeTime) + ' 小时';
          }
          return;
        }
        if (t.id === 'sleep-note') {
          uiState.sleepDraft.note = t.value || '';
          return;
        }
        if (t.id === 'cardio-minutes' || t.id === 'cardio-custom-met' || t.id === 'cardio-custom-name' || t.id === 'cardio-distance' || t.id === 'cardio-hr' || t.id === 'cardio-note') {
          const d = uiState.cardioDraft;
          if (t.id === 'cardio-minutes') d.minutes = Math.max(1, Number(t.value) || 0);
          else if (t.id === 'cardio-custom-met') d.customMet = Math.max(1, Number(t.value) || 0);
          else if (t.id === 'cardio-custom-name') d.customName = t.value || '';
          else if (t.id === 'cardio-distance') d.distanceKm = t.value || '';
          else if (t.id === 'cardio-hr') d.avgHr = t.value || '';
          else if (t.id === 'cardio-note') d.note = t.value || '';
          if (t.id === 'cardio-minutes' || t.id === 'cardio-custom-met') {
            const meta = getCardioDraftMeta();
            const prevEl = document.getElementById('cardio-live-preview');
            if (prevEl) {
              prevEl.innerHTML = '预计消耗：<strong>' + meta.est.kcal + ' kcal</strong>（有效 MET ' + meta.est.effMet + ' · 按体重 ' + meta.est.wt + 'kg × ' + meta.est.minutes + ' 分钟）';
            }
          }
          return;
        }
        if (t.hasAttribute('data-photo-field')) {
          const field = t.getAttribute('data-photo-field');
          const idx = Number(t.getAttribute('data-photo-idx'));
          const item = uiState.photoScan.items[idx];
          if (item) {
            if (field === 'name') {
              item.name = t.value;
            } else {
              item[field] = Math.max(0, Number(t.value) || 0);
            }
            const m = FoodPhotoAI.computeItemMacros(item);
            const rowEl = document.querySelector('[data-photo-row-kcal="' + idx + '"]');
            if (rowEl) {
              rowEl.textContent = m.kcal + ' kcal (P ' + m.p + 'g / C ' + m.c + 'g / F ' + m.f + 'g)';
            }
            updatePhotoModalLiveTotals();
          }
          return;
        }
        if (t.id === 'ex-search') {
          uiState.exFilters.search = t.value;
          if (composingInputIds.has('ex-search')) return;
          const slot = document.getElementById('ex-results-slot');
          if (slot) {
            slot.innerHTML = renderExerciseListResultsHtml();
          } else {
            renderApp();
            const el = document.getElementById('ex-search');
            if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
          }
          return;
        }
        if (t.id === 'glossary-search') {
          uiState.glossaryFilters.search = t.value;
          if (composingInputIds.has('glossary-search')) return;
          const slot = document.getElementById('glossary-results-slot');
          if (slot) {
            slot.innerHTML = renderGlossaryResultsHtml();
          } else {
            renderApp();
            const el = document.getElementById('glossary-search');
            if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
          }
          return;
        }
        if (t.id === 'modal-glossary-search') {
          uiState.glossaryFilters.search = t.value;
          if (composingInputIds.has('modal-glossary-search')) return;
          const slot = document.getElementById('modal-glossary-results-slot');
          if (slot) {
            slot.innerHTML = renderModalGlossaryListHtml();
          } else {
            document.getElementById('modal-body').innerHTML = renderGlossaryBrowserModalBody();
            const el = document.getElementById('modal-glossary-search');
            if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
          }
          return;
        }
        if (t.id === 'food-search') {
          uiState.foodSearch = t.value;
          if (composingInputIds.has('food-search')) return;
          if (uiState.foodNameLookup && uiState.foodNameLookup.query && uiState.foodNameLookup.query !== (uiState.foodSearch || '').trim()) {
            uiState.foodNameLookup = { loading: false, query: '', result: null, error: '' };
          }
          const slot = document.getElementById('food-search-results-slot');
          if (slot) {
            slot.innerHTML = renderFoodSearchResultsHtml();
          } else {
            renderApp();
            const el = document.getElementById('food-search');
            if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
          }
          return;
        }
        if (t.id === 'lookup-name' || t.id === 'lookup-grams' || t.id === 'lookup-kcal' || t.id === 'lookup-p' || t.id === 'lookup-c' || t.id === 'lookup-f') {
          if (uiState.foodNameLookup && uiState.foodNameLookup.result) {
            const r = uiState.foodNameLookup.result;
            if (t.id === 'lookup-name') r.name = t.value;
            else if (t.id === 'lookup-grams') r.defaultGrams = Math.max(1, Number(t.value) || 0);
            else if (t.id === 'lookup-kcal') r.kcal = Math.max(0, Number(t.value) || 0);
            else if (t.id === 'lookup-p') r.p = Math.max(0, Number(t.value) || 0);
            else if (t.id === 'lookup-c') r.c = Math.max(0, Number(t.value) || 0);
            else if (t.id === 'lookup-f') r.f = Math.max(0, Number(t.value) || 0);
          }
          const gVal = Math.max(1, Number((document.getElementById('lookup-grams') || {}).value) || 0);
          const kVal = Math.max(0, Number((document.getElementById('lookup-kcal') || {}).value) || 0);
          const pVal = Math.max(0, Number((document.getElementById('lookup-p') || {}).value) || 0);
          const cVal = Math.max(0, Number((document.getElementById('lookup-c') || {}).value) || 0);
          const fVal = Math.max(0, Number((document.getElementById('lookup-f') || {}).value) || 0);
          const ratio = gVal / 100;
          const totEl = document.getElementById('lookup-live-total');
          if (totEl) {
            totEl.innerHTML = '按 ' + gVal + 'g 合计：<strong>' + Math.round(kVal * ratio) + ' kcal</strong> (蛋白 ' + round1(pVal * ratio) + 'g / 碳水 ' + round1(cVal * ratio) + 'g / 脂肪 ' + round1(fVal * ratio) + 'g)';
          }
          return;
        }
        if (t.id === 'food-grams-input') {
          uiState.selectedFoodGrams = Math.max(1, Number(t.value) || 0);
          const fd = findFoodById(uiState.selectedFoodId);
          const prevEl = document.getElementById('food-live-preview');
          if (fd && prevEl) {
            const ratio = uiState.selectedFoodGrams / 100;
            prevEl.innerHTML = '预计：<strong>' + Math.round(fd.kcal * ratio) + ' kcal</strong> (P ' + round1(fd.p * ratio) + 'g / C ' + round1(fd.c * ratio) + 'g / F ' + round1(fd.f * ratio) + 'g)';
          }
          return;
        }
      });

      // Close modal on backdrop click or Escape
      document.getElementById('app-modal').addEventListener('click', function (ev) {
        if (ev.target === this) closeModal();
      });
      const mobileMoreDrawerEl = document.getElementById('mobile-more-drawer');
      if (mobileMoreDrawerEl) {
        mobileMoreDrawerEl.addEventListener('click', function (ev) {
          if (ev.target === this) {
            this.classList.add('hidden');
            syncBodyScrollLock();
          }
        });
      }
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') {
          closeModal();
          if (mobileMoreDrawerEl) mobileMoreDrawerEl.classList.add('hidden');
          syncBodyScrollLock();
          return;
        }
        if (ev.key === 'Enter' && ev.target && ev.target.id === 'food-search' && !composingInputIds.has('food-search')) {
          ev.preventDefault();
          const q = (ev.target.value || '').trim();
          if (!q) return;
          const matches = searchFoodsByName(q, 'all');
          if (matches.length > 0) {
            const top = matches[0];
            uiState.selectedFoodId = top.id;
            uiState.selectedFoodGrams = (top.portions && top.portions.length) ? top.portions[0].grams : 100;
            renderApp();
            const el = document.getElementById('food-search');
            if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
          } else {
            const lookupBtn = document.getElementById('btn-lookup-food-name');
            if (lookupBtn) lookupBtn.click();
          }
        }
      });

      // PWA install prompt & Service Worker registration
      let deferredInstallPrompt = null;
      window.addEventListener('beforeinstallprompt', function (ev) {
        ev.preventDefault();
        deferredInstallPrompt = ev;
      });
      window.addEventListener('appinstalled', function () {
        deferredInstallPrompt = null;
        showToast('FitCraft 已安装到主屏幕！');
      });

      // Boot
      applyTheme();
      RestTimer.syncDOM();
      renderApp();
      CloudSync.initAutoListeners();
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden && uiState.timer && uiState.timer.running) {
          RestTimer.tick();
        }
        if (!document.hidden && uiState.wakeLockWanted && appState.activeWorkout) {
          WakeLockManager.acquire();
        }
      });
      if (typeof setInterval === 'function') {
        setInterval(function () {
          if (!appState.activeWorkout) return;
          if (uiState.activeTab === 'workout') syncActiveWorkoutLiveDOM(-1, -1);
          else updateTopNotices();
        }, 30000);
      }
      if (typeof navigator !== 'undefined' && navigator.serviceWorker && typeof location !== 'undefined' &&
          (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
        const hadController = Boolean(navigator.serviceWorker.controller);
        let swReloadPrompted = false;
        if (typeof navigator.serviceWorker.addEventListener === 'function') {
          navigator.serviceWorker.addEventListener('controllerchange', function () {
            if (!hadController || swReloadPrompted) return;
            swReloadPrompted = true;
            showToast('FitCraft 已更新到最新版本，刷新即可启用新优化', {
              undoLabel: '立即刷新',
              duration: 9000,
              onUndo: function () {
                if (typeof location !== 'undefined' && typeof location.reload === 'function') location.reload();
              }
            });
          });
        }
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      }
    })();
