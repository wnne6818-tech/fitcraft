/* FitCraft Module: Regional Standing & Seated Posture Diagnosis & Corrective Engine (v20261253)
   - Supports Standing (站姿) & Seated (坐姿) regional photo capture & upload across 5 anatomical zones:
     1) cervical_shoulder: 头颈与上背（侧面局部：颅椎角 CVA / 圆肩角 FSA / 上胸椎后凸与富贵包负荷）
     2) shoulder_scapula:  双肩与肩胛（正背面局部：高低肩倾角 / 头颈侧偏 / 上斜方肌耸肩角 / 中线偏移）
     3) lumbar_pelvis:     腰椎与骨盆（侧面局部：站姿骨盆前倾·肋骨外翻 / 坐姿葛优瘫C型塌腰·顶腰坐·椎间盘负荷）
     4) desk_upper_limb:   办公肩肘腕链（坐姿/升降桌侧面：大臂悬肘前探角 / 屈肘角 / 手腕背伸折角）
     5) lower_limb_foot:   膝踝与下肢力线（站姿/坐姿下肢：X/O型腿膝内外翻角 / 高低膝二郎腿骨盆旋转筛查）
   - 3-Stage Hybrid Pipeline:
     Stage 1: Offline MediaPipe PoseLandmarker (IMAGE mode) auto-pin placement + interactive fine-tuning canvas
     Stage 2: Quantitative biomechanical diagnosis + NASM-CES 4-step rehab protocol + standing/seated ergonomic prescription
     Stage 3: Multimodal Cloud Vision AI deep photo critique (reusing FitCraftPhotoAI key + measured angle context)
*/
(function (global) {
  'use strict';

  const VERSION = 'v20261253';
  const CANVAS_W = 360;
  const CANVAS_H = 400;

  const SCRIPT_URL = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  function resolveMlUrl(subPath) {
    const clean = String(subPath || '').replace(/^\/+/, '');
    try {
      if (SCRIPT_URL && typeof URL === 'function') {
        return new URL('../vendor/mediapipe/' + clean, SCRIPT_URL).href;
      }
      const base = (typeof document !== 'undefined' && document.baseURI) || (typeof location !== 'undefined' && location.href) || '';
      if (base && typeof URL === 'function') {
        return new URL('./vendor/mediapipe/' + clean, base).href;
      }
    } catch (e) {}
    return '../vendor/mediapipe/' + clean;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function round1(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function genId(prefix) {
    return (prefix || 'lp') + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  }

  // MediaPipe 33-landmark indices
  const LM = {
    NOSE: 0,
    L_EAR: 7, R_EAR: 8,
    L_SH: 11, R_SH: 12,
    L_EL: 13, R_EL: 14,
    L_WR: 15, R_WR: 16,
    L_INDEX: 19, R_INDEX: 20,
    L_HIP: 23, R_HIP: 24,
    L_KN: 25, R_KN: 26,
    L_AN: 27, R_AN: 28
  };

  const POSTURE_MODES = {
    standing: {
      id: 'standing',
      label: '🧍 站姿局部',
      shortLabel: '站姿',
      desc: '自然放松站立拍局部特写（无需拍全身到脚底，直击站姿力线与训练代偿隐患）'
    },
    seated: {
      id: 'seated',
      label: '🪑 坐姿局部',
      shortLabel: '坐姿',
      desc: '在日常办公椅/书桌前保持真实自然坐姿拍摄（精准捕捉看屏探颈、葛优瘫塌腰、悬肘耸肩与二郎腿失衡）'
    }
  };

  const REGIONS = {
    cervical_shoulder: {
      id: 'cervical_shoulder',
      name: '头颈与上背',
      icon: '🦒',
      plane: 'side',
      subtitle: '乌龟颈 · 富贵包 · 圆肩含胸',
      shotGuide: {
        standing: '站姿正侧面 90° 拍摄胸部以上：露出耳屏与颈根衣领，双臂自然垂于体侧，目视正前方。',
        seated: '坐姿正侧面 90° 拍摄办公桌看屏上半身：保持平时看电脑/手机的真实姿态，露出耳朵与后颈根。'
      },
      points: {
        standing: [
          { key: 'ear', label: '耳屏', tip: '外耳道前侧小软骨突起' },
          { key: 'c7', label: 'C7颈根棘突', tip: '低头时后颈根最凸出的骨点' },
          { key: 'acromion', label: '肩峰', tip: '肩膀顶部最外侧骨性突起' },
          { key: 'thoracic', label: '上胸椎T6', tip: '两肩胛骨中间高度的后背轮廓点' }
        ],
        seated: [
          { key: 'ear', label: '耳屏', tip: '外耳道前侧小软骨突起' },
          { key: 'c7', label: 'C7颈根棘突', tip: '后颈根与上背交界棘突点' },
          { key: 'acromion', label: '肩峰', tip: '肩膀外上方骨突' },
          { key: 'thoracic', label: '上胸椎T6', tip: '椅背上段对应的中上背轮廓点' }
        ]
      },
      defaults: {
        standing: {
          ear: { x: 0.56, y: 0.24 },
          c7: { x: 0.44, y: 0.40 },
          acromion: { x: 0.51, y: 0.48 },
          thoracic: { x: 0.40, y: 0.68 }
        },
        seated: {
          ear: { x: 0.60, y: 0.26 },
          c7: { x: 0.43, y: 0.42 },
          acromion: { x: 0.52, y: 0.50 },
          thoracic: { x: 0.38, y: 0.70 }
        }
      },
      symptoms: [
        { id: 'screen_6h', label: '每日看电脑/手机 >6h' },
        { id: 'neck_stiff', label: '枕后/颈肩酸胀僵硬' },
        { id: 'bench_pinch', label: '卧推/推肩前侧卡压痛' },
        { id: 'radicular_numb', label: '⚠️ 手臂或手指发麻过电', isRedFlag: true }
      ]
    },
    shoulder_scapula: {
      id: 'shoulder_scapula',
      name: '双肩与肩胛',
      icon: '⚖️',
      plane: 'frontal',
      subtitle: '高低肩 · 耸肩紧绷 · 歪头侧偏',
      shotGuide: {
        standing: '站姿正对（或背对）镜头拍摄腰部以上：镜头保持水平，双臂自然放松下垂。',
        seated: '坐姿正对（或背对）镜头拍摄办公桌上半身：双手放在平时打字/握鼠标位置，检查单侧耸肩与斜倾。'
      },
      points: {
        standing: [
          { key: 'headMid', label: '眉心/头中点', tip: '正面眉心鼻梁中点（背面取枕后中点）' },
          { key: 'lNeck', label: '左图颈根', tip: '画面左侧颈部与斜方肌交界处' },
          { key: 'rNeck', label: '右图颈根', tip: '画面右侧颈部与斜方肌交界处' },
          { key: 'lAcromion', label: '左图肩峰', tip: '画面左侧肩顶外缘骨点' },
          { key: 'rAcromion', label: '右图肩峰', tip: '画面右侧肩顶外缘骨点' },
          { key: 'sternumMid', label: '胸骨/脊柱下中点', tip: '剑突或胸椎下段中线点' }
        ],
        seated: [
          { key: 'headMid', label: '眉心/头中点', tip: '正面眉心（背面取枕外隆突）' },
          { key: 'lNeck', label: '左图颈根', tip: '画面左侧颈肩交角' },
          { key: 'rNeck', label: '右图颈根', tip: '画面右侧颈肩交角' },
          { key: 'lAcromion', label: '左图肩峰', tip: '画面左侧肩峰最高外点' },
          { key: 'rAcromion', label: '右图肩峰', tip: '画面右侧肩峰最高外点' },
          { key: 'sternumMid', label: '胸廓下中点', tip: '胸骨下端或椅背脊柱中点' }
        ]
      },
      defaults: {
        standing: {
          headMid: { x: 0.50, y: 0.22 },
          lNeck: { x: 0.43, y: 0.36 },
          rNeck: { x: 0.57, y: 0.36 },
          lAcromion: { x: 0.26, y: 0.42 },
          rAcromion: { x: 0.74, y: 0.45 },
          sternumMid: { x: 0.50, y: 0.72 }
        },
        seated: {
          headMid: { x: 0.52, y: 0.22 },
          lNeck: { x: 0.43, y: 0.37 },
          rNeck: { x: 0.57, y: 0.36 },
          lAcromion: { x: 0.26, y: 0.44 },
          rAcromion: { x: 0.74, y: 0.39 },
          sternumMid: { x: 0.51, y: 0.73 }
        }
      },
      symptoms: [
        { id: 'single_bag', label: '习惯单肩背包/单手握鼠' },
        { id: 'dual_monitor', label: '歪头看副屏/单手托腮' },
        { id: 'scap_wing', label: '推墙/俯卧撑肩胛骨翘起' },
        { id: 'rib_hump', label: '⚠️ 弯腰一侧背部明显隆起', isRedFlag: true }
      ]
    },
    lumbar_pelvis: {
      id: 'lumbar_pelvis',
      name: '腰椎与骨盆',
      icon: '🦴',
      plane: 'side',
      subtitle: '骨盆前倾塌腰 · 坐姿葛优瘫C型腰 · 肋骨外翻',
      shotGuide: {
        standing: '站姿正侧面 90° 拍摄胸廓下缘至大腿中段：建议穿贴身衣物或收拢上衣，看清前后腰腹曲线与裤腰。',
        seated: '坐姿正侧面 90° 拍摄椅面与躯干：拍入肩膀、后腰背、臀部坐点与膝盖，真实呈现平时靠椅或前趴坐姿。'
      },
      points: {
        standing: [
          { key: 'ribFront', label: '下肋前缘', tip: '胸廓前下方肋弓最凸点' },
          { key: 'lumbarL3', label: 'L3后腰最凹', tip: '后腰生理曲度最凹陷处' },
          { key: 'psis', label: 'PSIS后腰窝', tip: '后腰下方两个小酒窝（髂后上棘）高度' },
          { key: 'asis', label: 'ASIS前胯突', tip: '裤腰前侧双手摸到的胯骨前突起' },
          { key: 'thighMid', label: '大腿中轴', tip: '大腿侧面中段连线点' }
        ],
        seated: [
          { key: 'shoulder', label: '肩峰', tip: '肩膀侧面中心点' },
          { key: 'lumbarL3', label: 'L3后腰弧顶', tip: '下腰背轮廓中点（看是否向后鼓出成C字或过度前顶）' },
          { key: 'hip', label: '大转子/坐骨', tip: '髋关节侧面旋转中心' },
          { key: 'knee', label: '膝外侧', tip: '屈膝坐姿膝关节外侧中点' }
        ]
      },
      defaults: {
        standing: {
          ribFront: { x: 0.59, y: 0.25 },
          lumbarL3: { x: 0.43, y: 0.41 },
          psis: { x: 0.39, y: 0.52 },
          asis: { x: 0.58, y: 0.59 },
          thighMid: { x: 0.52, y: 0.84 }
        },
        seated: {
          shoulder: { x: 0.44, y: 0.22 },
          lumbarL3: { x: 0.33, y: 0.47 },
          hip: { x: 0.43, y: 0.68 },
          knee: { x: 0.74, y: 0.69 }
        }
      },
      symptoms: [
        { id: 'sit_backache', label: '久坐/久站后下腰酸胀' },
        { id: 'belly_pooch', label: '体脂不高但小腹前凸' },
        { id: 'squat_lowback', label: '深蹲/硬拉腰部先酸痛' },
        { id: 'sciatica_pain', label: '⚠️ 臀腿放射性麻痛/串痛', isRedFlag: true }
      ]
    },
    desk_upper_limb: {
      id: 'desk_upper_limb',
      name: '办公肩肘腕链',
      icon: '💻',
      plane: 'side',
      subtitle: '鼠标肩悬肘 · 桌椅高度失配 · 折腕腱鞘卡压',
      shotGuide: {
        standing: '站立式升降桌办公侧面拍摄：手自然放在升降桌键盘/鼠标上，拍入肩、躯干侧腰、手肘、手腕与手背。',
        seated: '坐姿办公桌侧面拍摄：手放在平时打字或握鼠标的位置，拍入肩峰、侧腰、手肘、手腕与手背。'
      },
      points: {
        standing: [
          { key: 'shoulder', label: '肩峰', tip: '肩关节顶部旋转点' },
          { key: 'trunkRef', label: '侧腰髋向点', tip: '顺躯干向下至腰髋的参考点' },
          { key: 'elbow', label: '肘外侧', tip: '肱骨外上髁（手肘尖前外侧）' },
          { key: 'wrist', label: '腕关节', tip: '手腕尺骨茎突处' },
          { key: 'knuckle', label: '手背掌指', tip: '手背前段食指/中指指根骨突' }
        ],
        seated: [
          { key: 'shoulder', label: '肩峰', tip: '肩关节顶部旋转点' },
          { key: 'trunkRef', label: '侧腰坐点', tip: '躯干侧下方髋腰参考点' },
          { key: 'elbow', label: '肘外侧', tip: '手肘关节中心' },
          { key: 'wrist', label: '腕关节', tip: '手腕折痕骨点' },
          { key: 'knuckle', label: '手背掌指', tip: '握鼠/敲键时手背指根位置' }
        ]
      },
      defaults: {
        standing: {
          shoulder: { x: 0.36, y: 0.24 },
          trunkRef: { x: 0.36, y: 0.72 },
          elbow: { x: 0.45, y: 0.50 },
          wrist: { x: 0.65, y: 0.48 },
          knuckle: { x: 0.76, y: 0.43 }
        },
        seated: {
          shoulder: { x: 0.35, y: 0.24 },
          trunkRef: { x: 0.34, y: 0.72 },
          elbow: { x: 0.49, y: 0.52 },
          wrist: { x: 0.69, y: 0.47 },
          knuckle: { x: 0.80, y: 0.40 }
        }
      },
      symptoms: [
        { id: 'no_armrest', label: '手肘悬空无扶手支撑' },
        { id: 'wrist_ache', label: '手腕/大拇指根酸痛' },
        { id: 'trap_burn', label: '握鼠标侧肩颈灼热发紧' },
        { id: 'night_finger_numb', label: '⚠️ 夜间拇指食指中指麻醒(腕管)', isRedFlag: true }
      ]
    },
    lower_limb_foot: {
      id: 'lower_limb_foot',
      name: '膝踝与下肢力线',
      icon: '🦵',
      plane: 'frontal',
      subtitle: 'X/O型腿膝内扣 · 坐姿夹腿/二郎腿骨盆旋转',
      shotGuide: {
        standing: '站姿正对镜头拍胯部至脚踝局部：双脚自然与髋同宽站立，露出膝盖髌骨与脚踝。',
        seated: '坐姿正对镜头拍大腿至脚底：保持平时坐在椅子上的双腿摆放习惯（检查夹膝内扣、高低膝与踝悬空）。'
      },
      points: {
        standing: [
          { key: 'lHip', label: '左图髋/大腿根', tip: '画面左侧髋关节前中点' },
          { key: 'lKnee', label: '左图膝盖中点', tip: '画面左侧髌骨中心' },
          { key: 'lAnkle', label: '左图踝中点', tip: '画面左侧内外踝连线中点' },
          { key: 'rHip', label: '右图髋/大腿根', tip: '画面右侧髋关节前中点' },
          { key: 'rKnee', label: '右图膝盖中点', tip: '画面右侧髌骨中心' },
          { key: 'rAnkle', label: '右图踝中点', tip: '画面右侧内外踝连线中点' }
        ],
        seated: [
          { key: 'lHip', label: '左图大腿根', tip: '画面左侧大腿近髋端中点' },
          { key: 'lKnee', label: '左图膝中点', tip: '画面左侧坐姿膝盖中心' },
          { key: 'lAnkle', label: '左图踝中点', tip: '画面左侧脚踝中心' },
          { key: 'rHip', label: '右图大腿根', tip: '画面右侧大腿近髋端中点' },
          { key: 'rKnee', label: '右图膝中点', tip: '画面右侧坐姿膝盖中心' },
          { key: 'rAnkle', label: '右图踝中点', tip: '画面右侧脚踝中心' }
        ]
      },
      defaults: {
        standing: {
          lHip: { x: 0.38, y: 0.18 },
          lKnee: { x: 0.44, y: 0.54 },
          lAnkle: { x: 0.39, y: 0.88 },
          rHip: { x: 0.62, y: 0.18 },
          rKnee: { x: 0.56, y: 0.54 },
          rAnkle: { x: 0.61, y: 0.88 }
        },
        seated: {
          lHip: { x: 0.37, y: 0.32 },
          lKnee: { x: 0.45, y: 0.52 },
          lAnkle: { x: 0.35, y: 0.88 },
          rHip: { x: 0.63, y: 0.32 },
          rKnee: { x: 0.55, y: 0.47 },
          rAnkle: { x: 0.65, y: 0.88 }
        }
      },
      symptoms: [
        { id: 'cross_legs', label: '习惯翘二郎腿/勾脚坐' },
        { id: 'flat_foot', label: '足弓偏低/鞋底内侧磨损快' },
        { id: 'patella_pain', label: '上下楼或深蹲膝前酸响' },
        { id: 'knee_lock_swell', label: '⚠️ 膝关节交锁卡住或明显肿胀', isRedFlag: true }
      ]
    }
  };

  const REGION_ORDER = ['cervical_shoulder', 'shoulder_scapula', 'lumbar_pelvis', 'desk_upper_limb', 'lower_limb_foot'];

  function clonePoints(obj) {
    const out = {};
    Object.keys(obj || {}).forEach(function (k) {
      out[k] = { x: Number(obj[k].x) || 0.5, y: Number(obj[k].y) || 0.5 };
    });
    return out;
  }

  function buildDefaultPointsBank() {
    const bank = { standing: {}, seated: {} };
    REGION_ORDER.forEach(function (rid) {
      bank.standing[rid] = clonePoints(REGIONS[rid].defaults.standing);
      bank.seated[rid] = clonePoints(REGIONS[rid].defaults.seated);
    });
    return bank;
  }

  // Runtime UI state
  const state = {
    postureMode: 'seated', // 'standing' | 'seated' (default seated highlights new capability immediately, switchable 1-tap!)
    regionId: 'cervical_shoulder',
    facingPref: 'auto',    // 'auto' | 'right' | 'left'
    detectedFacing: '',    // '' | 'right' | 'left'
    activePointKey: 'ear',
    pointsBank: buildDefaultPointsBank(),
    symptoms: {},          // { [symId]: true }
    useDemo: true,
    photoDataUrl: '',
    photoBase64: '',
    photoMimeType: 'image/jpeg',
    photoWidth: 0,
    photoHeight: 0,
    autoDetectStatus: '',  // '', 'loading', 'ok', 'partial', 'manual'
    autoDetectMsg: '',
    aiLoading: false,
    aiReport: '',
    aiModelLabel: '',
    aiError: '',
    aiSeq: 0,
    note: '',
    logFilter: 'all',      // 'all' | 'standing' | 'seated'
    cameraOpen: false,
    cameraFacing: 'environment',
    cameraCountdownSec: 3,
    cameraCounting: 0,
    cameraError: '',
    lastCtx: null
  };

  let cameraStream = null;
  let cameraTimerId = 0;
  let cachedPhotoImg = null;
  let cachedPhotoUrl = '';
  let imageLandmarker = null;
  let imageLandmarkerPromise = null;

  function ensureState(appSt) {
    if (!appSt || typeof appSt !== 'object') return appSt;
    if (!Array.isArray(appSt.localPostureLogs)) appSt.localPostureLogs = [];
    return appSt;
  }

  function getActivePoints() {
    const mode = state.postureMode === 'standing' ? 'standing' : 'seated';
    const rid = REGIONS[state.regionId] ? state.regionId : 'cervical_shoulder';
    if (!state.pointsBank[mode][rid]) {
      state.pointsBank[mode][rid] = clonePoints(REGIONS[rid].defaults[mode]);
    }
    return state.pointsBank[mode][rid];
  }

  function getActivePointDefs() {
    const mode = state.postureMode === 'standing' ? 'standing' : 'seated';
    const reg = REGIONS[state.regionId] || REGIONS.cervical_shoulder;
    return reg.points[mode] || reg.points.standing;
  }

  function ensureValidActivePointKey() {
    const defs = getActivePointDefs();
    if (!defs.some(function (d) { return d.key === state.activePointKey; })) {
      state.activePointKey = defs[0] ? defs[0].key : '';
    }
  }

  // ==================================================================
  // Geometry & Biomechanics Engine (Aspect-Ratio & Facing-Aware)
  // ==================================================================
  function calcAnglePx(a, b, c) {
    const ax = (a.x - b.x) * CANVAS_W, ay = (a.y - b.y) * CANVAS_H;
    const cx = (c.x - b.x) * CANVAS_W, cy = (c.y - b.y) * CANVAS_H;
    const mag = Math.hypot(ax, ay) * Math.hypot(cx, cy);
    if (!mag) return 180;
    return Math.acos(clamp((ax * cx + ay * cy) / mag, -1, 1)) * 180 / Math.PI;
  }

  function resolveFacingDirection(regionId, postureMode, pts, facingPref, detectedFacing) {
    if (facingPref === 'right') return 'right';
    if (facingPref === 'left') return 'left';
    if (detectedFacing === 'right' || detectedFacing === 'left') return detectedFacing;
    const p = pts || {};
    if (regionId === 'cervical_shoulder') {
      const antX = ((p.ear ? p.ear.x : 0.5) + (p.acromion ? p.acromion.x : 0.5)) / 2;
      const postX = ((p.c7 ? p.c7.x : 0.45) + (p.thoracic ? p.thoracic.x : 0.42)) / 2;
      return antX >= postX ? 'right' : 'left';
    }
    if (regionId === 'lumbar_pelvis') {
      if (postureMode === 'seated') {
        return (p.knee && p.hip && p.knee.x < p.hip.x) ? 'left' : 'right';
      }
      const antX = ((p.asis ? p.asis.x : 0.55) + (p.ribFront ? p.ribFront.x : 0.55)) / 2;
      const postX = ((p.psis ? p.psis.x : 0.42) + (p.lumbarL3 ? p.lumbarL3.x : 0.44)) / 2;
      return antX >= postX ? 'right' : 'left';
    }
    if (regionId === 'desk_upper_limb') {
      return (p.knuckle && p.shoulder && p.knuckle.x < p.shoulder.x) ? 'left' : 'right';
    }
    return 'right';
  }

  function computeRegionalMetrics(opts) {
    const o = opts || {};
    const mode = o.postureMode === 'standing' ? 'standing' : (o.postureMode === 'seated' ? 'seated' : state.postureMode);
    const rid = REGIONS[o.regionId] ? o.regionId : state.regionId;
    const pts = o.points || getActivePoints();
    const facing = resolveFacingDirection(rid, mode, pts, o.facingPref || state.facingPref, o.detectedFacing || state.detectedFacing);
    const dir = facing === 'left' ? -1 : 1;
    const antDx = function (from, to) {
      return ((to.x - from.x) * CANVAS_W) * dir;
    };

    if (rid === 'cervical_shoulder') {
      const ear = pts.ear || { x: 0.55, y: 0.25 };
      const c7 = pts.c7 || { x: 0.44, y: 0.41 };
      const acr = pts.acromion || { x: 0.51, y: 0.49 };
      const tho = pts.thoracic || { x: 0.40, y: 0.68 };

      const earFwdPx = antDx(c7, ear);
      const earUpPx = Math.max(8, (c7.y - ear.y) * CANVAS_H);
      const cvaDeg = earFwdPx <= 2 ? 76 : round1(clamp(Math.atan2(earUpPx, earFwdPx) * 180 / Math.PI, 15, 82));

      const shFwdPx = Math.max(0, antDx(c7, acr));
      const shDownPx = Math.max(12, (acr.y - c7.y) * CANVAS_H);
      const fsaDeg = round1(clamp(Math.atan2(shFwdPx, shDownPx) * 180 / Math.PI, 0, 65));

      const thFwdPx = Math.max(0, antDx(tho, c7));
      const thUpPx = Math.max(16, (tho.y - c7.y) * CANVAS_H);
      const thoracicDeg = round1(clamp(Math.atan2(thFwdPx, thUpPx) * 180 / Math.PI, 0, 60));

      // Hansraj cervical spine load interpolation from CVA
      const deficit = Math.max(0, 54 - cvaDeg);
      const cervicalLoadKg = round1(clamp(5.0 + deficit * 0.62, 4.8, 27.5));

      return {
        regionId: rid,
        postureMode: mode,
        facing: facing,
        cvaDeg: cvaDeg,
        fsaDeg: fsaDeg,
        thoracicDeg: thoracicDeg,
        cervicalLoadKg: cervicalLoadKg
      };
    }

    if (rid === 'shoulder_scapula') {
      const hm = pts.headMid || { x: 0.5, y: 0.22 };
      const ln = pts.lNeck || { x: 0.43, y: 0.36 };
      const rn = pts.rNeck || { x: 0.57, y: 0.36 };
      const la = pts.lAcromion || { x: 0.26, y: 0.42 };
      const ra = pts.rAcromion || { x: 0.74, y: 0.44 };
      const sm = pts.sternumMid || { x: 0.5, y: 0.72 };

      const shSpan = Math.max(24, Math.abs((ra.x - la.x) * CANVAS_W));
      const shDy = (ra.y - la.y) * CANVAS_H;
      const shoulderTiltDeg = round1(Math.abs(Math.atan2(shDy, shSpan) * 180 / Math.PI));
      const higherSide = la.y < ra.y - 0.008 ? '左图侧肩高' : (ra.y < la.y - 0.008 ? '右图侧肩高' : '双肩等高');

      const neckMid = { x: (ln.x + rn.x) / 2, y: (ln.y + rn.y) / 2 };
      const headTiltDeg = round1(Math.abs(Math.atan2((hm.x - neckMid.x) * CANVAS_W, Math.max(16, (neckMid.y - hm.y) * CANVAS_H)) * 180 / Math.PI));

      const lSlope = Math.atan2((la.y - ln.y) * CANVAS_H, Math.max(12, Math.abs((la.x - ln.x) * CANVAS_W))) * 180 / Math.PI;
      const rSlope = Math.atan2((ra.y - rn.y) * CANVAS_H, Math.max(12, Math.abs((ra.x - rn.x) * CANVAS_W))) * 180 / Math.PI;
      const neckSlopeDeg = round1((lSlope + rSlope) / 2);

      const trunkShiftPct = round1((Math.abs((neckMid.x - sm.x) * CANVAS_W) / shSpan) * 100);

      return {
        regionId: rid,
        postureMode: mode,
        facing: 'front',
        shoulderTiltDeg: shoulderTiltDeg,
        higherSide: higherSide,
        headTiltDeg: headTiltDeg,
        neckSlopeDeg: neckSlopeDeg,
        trunkShiftPct: trunkShiftPct
      };
    }

    if (rid === 'lumbar_pelvis') {
      if (mode === 'standing') {
        const rib = pts.ribFront || { x: 0.59, y: 0.25 };
        const l3 = pts.lumbarL3 || { x: 0.43, y: 0.41 };
        const psis = pts.psis || { x: 0.39, y: 0.52 };
        const asis = pts.asis || { x: 0.58, y: 0.59 };
        const pSpan = Math.max(16, antDx(psis, asis));
        const pDrop = (asis.y - psis.y) * CANVAS_H;
        const pelvicTiltDeg = round1(clamp(Math.atan2(pDrop, pSpan) * 180 / Math.PI, -15, 45));
        const lordosisPct = round1(clamp((antDx(psis, l3) / Math.max(30, pSpan)) * 100, -30, 80));
        const ribFlarePct = round1(clamp((antDx(asis, rib) / Math.max(30, pSpan)) * 100, -30, 80));
        return {
          regionId: rid,
          postureMode: mode,
          facing: facing,
          pelvicTiltDeg: pelvicTiltDeg,
          lordosisPct: lordosisPct,
          ribFlarePct: ribFlarePct
        };
      }
      // Seated lumbar-pelvis
      const sh = pts.shoulder || { x: 0.44, y: 0.22 };
      const l3 = pts.lumbarL3 || { x: 0.33, y: 0.47 };
      const hip = pts.hip || { x: 0.43, y: 0.68 };
      const kn = pts.knee || { x: 0.74, y: 0.69 };

      const trunkThighDeg = round1(calcAnglePx(sh, hip, kn));
      const t = clamp((l3.y - sh.y) / Math.max(0.05, hip.y - sh.y), 0.1, 0.9);
      const proj = { x: sh.x + (hip.x - sh.x) * t, y: sh.y + (hip.y - sh.y) * t };
      const posteriorBulgePx = -antDx(proj, l3);
      const trunkLenPx = Math.max(40, Math.hypot((hip.x - sh.x) * CANVAS_W, (hip.y - sh.y) * CANVAS_H));
      const lumbarSlumpPct = round1(clamp((posteriorBulgePx / trunkLenPx) * 100, -40, 50));

      // Nachemson seated relative L4-L5 intradiscal pressure estimate (standing = 100%)
      let discLoadPct = 135;
      if (trunkThighDeg < 88) discLoadPct += Math.round((88 - trunkThighDeg) * 2.8);
      else if (trunkThighDeg >= 100 && trunkThighDeg <= 116 && lumbarSlumpPct <= 5 && lumbarSlumpPct >= -7) discLoadPct = 108;
      if (lumbarSlumpPct > 5) discLoadPct += Math.round((lumbarSlumpPct - 5) * 2.4);
      discLoadPct = clamp(discLoadPct, 100, 245);

      return {
        regionId: rid,
        postureMode: mode,
        facing: facing,
        trunkThighDeg: trunkThighDeg,
        lumbarSlumpPct: lumbarSlumpPct,
        discLoadPct: discLoadPct
      };
    }

    if (rid === 'desk_upper_limb') {
      const sh = pts.shoulder || { x: 0.35, y: 0.24 };
      const tr = pts.trunkRef || { x: 0.34, y: 0.72 };
      const el = pts.elbow || { x: 0.49, y: 0.52 };
      const wr = pts.wrist || { x: 0.69, y: 0.47 };
      const kn = pts.knuckle || { x: 0.80, y: 0.40 };

      const upperArmFlexDeg = round1(calcAnglePx(tr, sh, el));
      const elbowWorkDeg = round1(calcAnglePx(sh, el, wr));
      const wristDevDeg = round1(Math.abs(180 - calcAnglePx(el, wr, kn)));

      return {
        regionId: rid,
        postureMode: mode,
        facing: facing,
        upperArmFlexDeg: upperArmFlexDeg,
        elbowWorkDeg: elbowWorkDeg,
        wristDevDeg: wristDevDeg
      };
    }

    // lower_limb_foot
    const lh = pts.lHip || { x: 0.38, y: 0.22 };
    const lk = pts.lKnee || { x: 0.44, y: 0.54 };
    const la = pts.lAnkle || { x: 0.39, y: 0.88 };
    const rh = pts.rHip || { x: 0.62, y: 0.22 };
    const rk = pts.rKnee || { x: 0.56, y: 0.54 };
    const ra = pts.rAnkle || { x: 0.61, y: 0.88 };

    const midX = (lh.x + rh.x) / 2;
    const calcLegValgus = function (hip, knee, ankle) {
      const medSign = hip.x <= midX ? 1 : -1;
      const t = clamp((knee.y - hip.y) / Math.max(0.05, ankle.y - hip.y), 0.1, 0.9);
      const axisX = hip.x + (ankle.x - hip.x) * t;
      const medialPx = (knee.x - axisX) * CANVAS_W * medSign;
      const legLen = Math.max(40, Math.hypot((ankle.x - hip.x) * CANVAS_W, (ankle.y - hip.y) * CANVAS_H));
      return {
        deg: round1(Math.atan2(medialPx, legLen * 0.5) * 180 / Math.PI),
        legLen: legLen
      };
    };
    const leftLeg = calcLegValgus(lh, lk, la);
    const rightLeg = calcLegValgus(rh, rk, ra);
    const meanValgusDeg = round1((leftLeg.deg + rightLeg.deg) / 2);
    const maxAbsValgusDeg = round1(Math.max(Math.abs(leftLeg.deg), Math.abs(rightLeg.deg)));
    const avgLen = (leftLeg.legLen + rightLeg.legLen) / 2;
    const kneeAsymPct = round1((Math.abs(lk.y - rk.y) * CANVAS_H / Math.max(40, avgLen)) * 100);
    const stanceRatio = round1(Math.abs(ra.x - la.x) / Math.max(0.04, Math.abs(rh.x - lh.x)));

    return {
      regionId: rid,
      postureMode: mode,
      facing: 'front',
      leftValgusDeg: leftLeg.deg,
      rightValgusDeg: rightLeg.deg,
      meanValgusDeg: meanValgusDeg,
      maxAbsValgusDeg: maxAbsValgusDeg,
      kneeAsymPct: kneeAsymPct,
      stanceRatio: stanceRatio
    };
  }

  // ==================================================================
  // Stage 1: MediaPipe PoseLandmarker Static Image Mapping
  // ==================================================================
  function mapPoseToRegionPoints(lm, regionId, postureMode, toCanvasCoord) {
    if (!Array.isArray(lm) || lm.length < 29) return null;
    const mapPt = typeof toCanvasCoord === 'function'
      ? toCanvasCoord
      : function (x, y) { return { x: clamp(x, 0.04, 0.96), y: clamp(y, 0.04, 0.96) }; };
    const vis = function (idx) { return (lm[idx] && typeof lm[idx].visibility === 'number') ? lm[idx].visibility : 0.6; };
    const pickSide = function (lIdx, rIdx) { return vis(lIdx) >= vis(rIdx) ? 'L' : 'R'; };

    const nose = lm[LM.NOSE];
    const side = pickSide(LM.L_SH, LM.R_SH);
    const earLm = side === 'L' ? lm[LM.L_EAR] : lm[LM.R_EAR];
    const shLm = side === 'L' ? lm[LM.L_SH] : lm[LM.R_SH];
    const elLm = side === 'L' ? lm[LM.L_EL] : lm[LM.R_EL];
    const wrLm = side === 'L' ? lm[LM.L_WR] : lm[LM.R_WR];
    const idxLm = side === 'L' ? lm[LM.L_INDEX] : lm[LM.R_INDEX];
    const hipLm = side === 'L' ? lm[LM.L_HIP] : lm[LM.R_HIP];
    const knLm = side === 'L' ? lm[LM.L_KN] : lm[LM.R_KN];

    const facingRight = (nose && earLm) ? (nose.x >= earLm.x) : true;
    const dir = facingRight ? 1 : -1;

    if (regionId === 'cervical_shoulder') {
      if (!earLm || !shLm) return null;
      const neckH = Math.max(0.06, Math.abs(shLm.y - earLm.y));
      const c7Raw = {
        x: shLm.x - dir * neckH * 0.36,
        y: shLm.y - neckH * 0.24
      };
      const thoY = hipLm && vis(side === 'L' ? LM.L_HIP : LM.R_HIP) > 0.35
        ? shLm.y + (hipLm.y - shLm.y) * 0.42
        : shLm.y + neckH * 1.15;
      const thoRaw = {
        x: c7Raw.x - dir * neckH * 0.14,
        y: thoY
      };
      return {
        detectedFacing: facingRight ? 'right' : 'left',
        points: {
          ear: mapPt(earLm.x, earLm.y),
          c7: mapPt(c7Raw.x, c7Raw.y),
          acromion: mapPt(shLm.x, shLm.y),
          thoracic: mapPt(thoRaw.x, thoRaw.y)
        }
      };
    }

    if (regionId === 'shoulder_scapula') {
      const ls = lm[LM.L_SH], rs = lm[LM.R_SH];
      if (!ls || !rs) return null;
      // Sort by image X so lAcromion is always image-left and rAcromion is image-right
      const leftSh = ls.x <= rs.x ? ls : rs;
      const rightSh = ls.x <= rs.x ? rs : ls;
      const span = Math.max(0.08, rightSh.x - leftSh.x);
      const shMidY = (leftSh.y + rightSh.y) / 2;
      const headX = nose ? nose.x : (leftSh.x + rightSh.x) / 2;
      const headY = nose ? nose.y : (shMidY - span * 0.48);
      const lh = lm[LM.L_HIP], rh = lm[LM.R_HIP];
      const hipMidX = (lh && rh) ? (lh.x + rh.x) / 2 : (leftSh.x + rightSh.x) / 2;
      const hipMidY = (lh && rh && (vis(LM.L_HIP) > 0.3 || vis(LM.R_HIP) > 0.3))
        ? (lh.y + rh.y) / 2
        : (shMidY + span * 0.85);
      return {
        detectedFacing: 'front',
        points: {
          headMid: mapPt(headX, headY),
          lNeck: mapPt(leftSh.x + span * 0.33, shMidY - span * 0.13),
          rNeck: mapPt(rightSh.x - span * 0.33, shMidY - span * 0.13),
          lAcromion: mapPt(leftSh.x, leftSh.y),
          rAcromion: mapPt(rightSh.x, rightSh.y),
          sternumMid: mapPt((headX + hipMidX) / 2, shMidY + (hipMidY - shMidY) * 0.65)
        }
      };
    }

    if (regionId === 'lumbar_pelvis') {
      if (!hipLm) return null;
      const shRef = shLm || { x: hipLm.x, y: hipLm.y - 0.36 };
      const torsoH = Math.max(0.14, Math.abs(hipLm.y - shRef.y));
      if (postureMode === 'seated') {
        const knRef = knLm || { x: hipLm.x + dir * torsoH * 0.72, y: hipLm.y + 0.02 };
        const seatFacing = knRef.x >= hipLm.x ? 'right' : 'left';
        const sDir = seatFacing === 'right' ? 1 : -1;
        const midX = (shRef.x + hipLm.x) / 2 - sDir * torsoH * 0.14;
        const midY = shRef.y + (hipLm.y - shRef.y) * 0.56;
        return {
          detectedFacing: seatFacing,
          points: {
            shoulder: mapPt(shRef.x, shRef.y),
            lumbarL3: mapPt(midX, midY),
            hip: mapPt(hipLm.x, hipLm.y),
            knee: mapPt(knRef.x, knRef.y)
          }
        };
      }
      // Standing lumbar_pelvis
      const thRef = knLm || { x: hipLm.x, y: hipLm.y + torsoH * 0.65 };
      return {
        detectedFacing: facingRight ? 'right' : 'left',
        points: {
          ribFront: mapPt(shRef.x + (hipLm.x - shRef.x) * 0.45 + dir * torsoH * 0.22, shRef.y + torsoH * 0.42),
          lumbarL3: mapPt(hipLm.x - dir * torsoH * 0.16, hipLm.y - torsoH * 0.26),
          psis: mapPt(hipLm.x - dir * torsoH * 0.20, hipLm.y - torsoH * 0.07),
          asis: mapPt(hipLm.x + dir * torsoH * 0.20, hipLm.y + torsoH * 0.02),
          thighMid: mapPt((hipLm.x + thRef.x) / 2, hipLm.y + (thRef.y - hipLm.y) * 0.55)
        }
      };
    }

    if (regionId === 'desk_upper_limb') {
      if (!shLm || !elLm || !wrLm) return null;
      const knk = idxLm || { x: wrLm.x + (wrLm.x - elLm.x) * 0.35, y: wrLm.y + (wrLm.y - elLm.y) * 0.35 };
      const armFacing = knk.x >= shLm.x ? 'right' : 'left';
      const trRef = hipLm && vis(side === 'L' ? LM.L_HIP : LM.R_HIP) > 0.25
        ? hipLm
        : { x: shLm.x, y: shLm.y + Math.max(0.22, Math.abs(elLm.y - shLm.y) * 1.65) };
      return {
        detectedFacing: armFacing,
        points: {
          shoulder: mapPt(shLm.x, shLm.y),
          trunkRef: mapPt(trRef.x, trRef.y),
          elbow: mapPt(elLm.x, elLm.y),
          wrist: mapPt(wrLm.x, wrLm.y),
          knuckle: mapPt(knk.x, knk.y)
        }
      };
    }

    // lower_limb_foot
    const lHip = lm[LM.L_HIP], rHip = lm[LM.R_HIP];
    const lKn = lm[LM.L_KN], rKn = lm[LM.R_KN];
    const lAn = lm[LM.L_AN], rAn = lm[LM.R_AN];
    if (!lHip || !rHip || !lKn || !rKn || !lAn || !rAn) return null;
    const leftIsL = lHip.x <= rHip.x;
    return {
      detectedFacing: 'front',
      points: {
        lHip: mapPt(leftIsL ? lHip.x : rHip.x, leftIsL ? lHip.y : rHip.y),
        lKnee: mapPt(leftIsL ? lKn.x : rKn.x, leftIsL ? lKn.y : rKn.y),
        lAnkle: mapPt(leftIsL ? lAn.x : rAn.x, leftIsL ? lAn.y : rAn.y),
        rHip: mapPt(leftIsL ? rHip.x : lHip.x, leftIsL ? rHip.y : lHip.y),
        rKnee: mapPt(leftIsL ? rKn.x : lKn.x, leftIsL ? rKn.y : lKn.y),
        rAnkle: mapPt(leftIsL ? rAn.x : lAn.x, leftIsL ? rAn.y : lAn.y)
      }
    };
  }

  async function ensureImagePoseLandmarker() {
    if (imageLandmarker) return imageLandmarker;
    if (imageLandmarkerPromise) return imageLandmarkerPromise;
    imageLandmarkerPromise = (async function () {
      try {
        const bundleUrl = resolveMlUrl('vision_bundle.mjs');
        const wasmDir = resolveMlUrl('wasm').replace(/\/+$/, '');
        const taskUrl = resolveMlUrl('pose_landmarker_lite.task');
        const mod = await import(bundleUrl);
        const FilesetResolver = mod.FilesetResolver;
        const PoseLandmarker = mod.PoseLandmarker;
        if (!FilesetResolver || !PoseLandmarker) throw new Error('姿态识别组件导出异常');
        const vision = await FilesetResolver.forVisionTasks(wasmDir);
        let det = null;
        try {
          det = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: taskUrl, delegate: 'GPU' },
            runningMode: 'IMAGE',
            numPoses: 1,
            minPoseDetectionConfidence: 0.35,
            minPosePresenceConfidence: 0.35
          });
        } catch (gpuErr) {
          det = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: taskUrl, delegate: 'CPU' },
            runningMode: 'IMAGE',
            numPoses: 1,
            minPoseDetectionConfidence: 0.35,
            minPosePresenceConfidence: 0.35
          });
        }
        imageLandmarker = det;
        return det;
      } catch (e) {
        return null;
      } finally {
        imageLandmarkerPromise = null;
      }
    })();
    return imageLandmarkerPromise;
  }

  function computePhotoDrawBox(iw, ih) {
    if (!iw || !ih) return { ox: 0, oy: 0, dw: CANVAS_W, dh: CANVAS_H };
    const scale = Math.min(CANVAS_W / iw, CANVAS_H / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    return {
      ox: (CANVAS_W - dw) / 2,
      oy: (CANVAS_H - dh) / 2,
      dw: dw,
      dh: dh
    };
  }

  async function runAutoLandmarkDetect(ctx, silentIfFail) {
    if (!state.photoDataUrl || state.useDemo) {
      if (!silentIfFail && ctx && ctx.showToast) ctx.showToast('请先拍照或上传一张站姿/坐姿局部照片');
      return false;
    }
    state.autoDetectStatus = 'loading';
    state.autoDetectMsg = '正在运行本地 MediaPipe 骨骼关键点定位...';
    if (ctx && ctx.renderApp) ctx.renderApp();

    try {
      const img = await new Promise(function (resolve, reject) {
        const im = new Image();
        im.onload = function () { resolve(im); };
        im.onerror = function () { reject(new Error('图片解码失败')); };
        im.src = state.photoDataUrl;
      });
      state.photoWidth = img.naturalWidth || img.width || CANVAS_W;
      state.photoHeight = img.naturalHeight || img.height || CANVAS_H;

      const det = await ensureImagePoseLandmarker();
      if (!det || typeof det.detect !== 'function') {
        state.autoDetectStatus = 'manual';
        state.autoDetectMsg = '当前环境未启用本地 WASM 姿态模型，可直接拖动标点完成精准测角';
        if (ctx && ctx.renderApp) ctx.renderApp();
        return false;
      }

      const res = det.detect(img);
      const lm = res && res.landmarks && res.landmarks[0];
      if (!lm || !lm.length) {
        state.autoDetectStatus = 'partial';
        state.autoDetectMsg = '照片局部特写较近，未检出完整骨架，请手动微调绿点对齐骨性标志';
        if (ctx && ctx.renderApp) ctx.renderApp();
        return false;
      }

      const box = computePhotoDrawBox(state.photoWidth, state.photoHeight);
      const toCanvasCoord = function (ix, iy) {
        return {
          x: clamp((box.ox + ix * box.dw) / CANVAS_W, 0.04, 0.96),
          y: clamp((box.oy + iy * box.dh) / CANVAS_H, 0.04, 0.96)
        };
      };
      const mapped = mapPoseToRegionPoints(lm, state.regionId, state.postureMode, toCanvasCoord);
      if (!mapped || !mapped.points) {
        state.autoDetectStatus = 'partial';
        state.autoDetectMsg = '已识别部分躯干，请拖动标点微调骨性位置';
        if (ctx && ctx.renderApp) ctx.renderApp();
        return false;
      }

      state.pointsBank[state.postureMode][state.regionId] = mapped.points;
      if (mapped.detectedFacing === 'right' || mapped.detectedFacing === 'left') {
        state.detectedFacing = mapped.detectedFacing;
      }
      state.autoDetectStatus = 'ok';
      state.autoDetectMsg = '🤖 MediaPipe 已自动定位关键点（可按需拖动微调棘突/骨突点）';
      if (ctx && ctx.renderApp) ctx.renderApp();
      return true;
    } catch (e) {
      state.autoDetectStatus = 'manual';
      state.autoDetectMsg = '已切换手动标点测角模式（拖动画布绿点即可实时计算角度）';
      if (ctx && ctx.renderApp) ctx.renderApp();
      return false;
    }
  }

  // ==================================================================
  // Stage 2: Clinical Prescription & Scientific Solution Engine
  // ==================================================================
  function evaluateRegionalPosture(opts) {
    const o = opts || {};
    const mode = o.postureMode === 'standing' ? 'standing' : (o.postureMode === 'seated' ? 'seated' : state.postureMode);
    const rid = REGIONS[o.regionId] ? o.regionId : state.regionId;
    const sym = o.symptoms || state.symptoms || {};
    const m = o.metrics || computeRegionalMetrics({ postureMode: mode, regionId: rid, points: o.points });
    const isSeated = mode === 'seated';

    const metricsList = [];
    const findings = [];
    const redFlags = [];
    let penalty = 0;

    // Red flag checks from user-checked neurological/structural symptoms
    const regDef = REGIONS[rid];
    (regDef.symptoms || []).forEach(function (s) {
      if (s.isRedFlag && sym[s.id]) {
        redFlags.push({
          id: s.id,
          label: s.label,
          advice: rid === 'cervical_shoulder'
            ? '存在上肢/手指放射性麻木或过电感，提示可能合并颈神经根受压（神经根型颈椎病）或胸廓出口卡压。请暂停负重推举及大幅绕颈，优先前往三甲医院康复医学科/骨科行颈椎核磁或体格检查。'
            : (rid === 'lumbar_pelvis'
              ? '存在臀腿放射性麻痛，提示可能合并腰椎间盘突出刺激坐骨神经。严禁盲目做坐姿体前屈压腿、仰卧起坐与大重量硬拉，建议尽快就医明确影像诊断。'
              : (rid === 'desk_upper_limb'
                ? '夜间拇指/食指/中指麻醒为典型腕管综合征正中神经受压信号。请立即将手腕垫平保持 0° 中立位、减少紧握鼠标，必要时至手外科/康复科做肌电图与支具保护。'
                : (rid === 'shoulder_scapula'
                  ? '前屈弯腰一侧背部明显隆起（剃刀背阳性）高度提示结构性脊柱侧弯可能。请先拍摄站立位全脊柱正侧位 X 光片测定 Cobb 角，勿自行做单侧大重量矫正。'
                  : '膝关节出现交锁卡顿或明显肿胀提示半月板/韧带结构损伤可能，请暂停深蹲跳跃并前往运动医学科评估。')))
        });
      }
    });

    if (rid === 'cervical_shoulder') {
      const cvaNormal = isSeated ? 48 : 50;
      const cvaSevere = isSeated ? 40 : 42;
      const cvaStatus = m.cvaDeg < cvaSevere ? 'severe' : (m.cvaDeg < cvaNormal ? 'mild' : 'ok');
      metricsList.push({
        key: 'cvaDeg',
        label: '颅椎角 (CVA)',
        valueText: m.cvaDeg + '°',
        normalRange: isSeated ? '坐姿 ≥ 48°' : '站姿 ≥ 50°',
        status: cvaStatus,
        loadNote: '颈椎等效承重约 ' + m.cervicalLoadKg + ' kg'
      });

      const fsaStatus = m.fsaDeg >= 24 ? 'severe' : (m.fsaDeg >= 16 ? 'mild' : 'ok');
      metricsList.push({
        key: 'fsaDeg',
        label: '圆肩前移角 (FSA)',
        valueText: m.fsaDeg + '°',
        normalRange: '< 16°',
        status: fsaStatus,
        loadNote: fsaStatus === 'ok' ? '盂肱关节对位良好' : '肱骨头前滑·肩峰下间隙变窄'
      });

      const thoStatus = m.thoracicDeg >= 26 ? 'severe' : (m.thoracicDeg >= 18 ? 'mild' : 'ok');
      metricsList.push({
        key: 'thoracicDeg',
        label: '上胸椎后凸倾角',
        valueText: m.thoracicDeg + '°',
        normalRange: '< 18°',
        status: thoStatus,
        loadNote: thoStatus === 'ok' ? '胸椎延展正常' : '颈胸交界（C7-T2）屈曲应力偏高'
      });

      if (cvaStatus !== 'ok') {
        const lv = cvaStatus === 'severe' ? 2 : 1;
        penalty += lv === 2 ? 22 : 12;
        findings.push({
          id: 'regional_fhp',
          linkedGlobalKey: 'head_forward',
          level: lv,
          title: isSeated ? '坐姿探颈 / 办公乌龟颈（上颈段过伸+下颈段屈曲）' : '站姿头前引（上交叉头颈前移）',
          evidence: '实测颅椎角 CVA = ' + m.cvaDeg + '°（' + (isSeated ? '坐姿标准 ≥ 48°' : '站姿标准 ≥ 50°') + '），估算颈椎负荷约 ' + m.cervicalLoadKg + ' kg',
          mechanism: isSeated
            ? '屏幕偏低或视距过远导致下颈椎（C4–C7）持续前屈、上颈椎（C0–C2）被动后仰看屏，枕下肌群与胸锁乳突肌长期等长痉挛，深层颈屈肌（颈长肌/头长肌）失活。'
            : '头部重心偏离 C7 铅垂线前方，颈后伸肌群与上斜方肌被迫充当“吊索”持续拉拽颅骨，久之在 C7-T1 棘突处形成代偿性软组织增厚（俗称富贵包）。',
          tightMuscles: ['枕下肌群', '胸锁乳突肌', '前/中斜角肌', '上斜方肌'],
          weakMuscles: ['深层颈屈肌（颈长肌/头长肌）', '下颈下胸伸肌', '中下斜方肌'],
          fourStepPlan: {
            inhibit: { name: '枕骨下缘筋膜球定点释压', sets: '左右各 60 秒', sec: 60, cue: '仰卧将花生球/双网球置于后发际线枕骨下凹陷，微收下巴靠头部自重深呼吸松解，避开颈侧动脉搏动区。' },
            lengthen: { name: '坐/站姿轴向收下巴（Chin Tuck 水平抽屉后缩）', sets: '3组 × 12次（停5秒）', sec: 45, cue: '视线平视不低头，像关抽屉一样把下巴和后脑勺整体水平向后平移，感受枕后酸胀拉伸。' },
            activate: { name: '仰卧深层颈屈肌微点头等长激活', sets: '3组 × 10次（停5秒）', sec: 45, cue: '仰卧舌尖顶上颚，做幅度仅 1cm 的轻微点头，手指摸颈侧胸锁乳突肌保持松软不鼓起。' },
            integrate: { name: '弹力带抗阻颈后缩 + 绳索面拉整合', sets: '3组 × 15次', sec: 45, exId: 'face_pull', cue: '面拉或划船全程锁定双下巴中立位，禁止每拉一下下巴向前探一下。', gymWarning: '卧推、推肩、高位下拉及硬拉时严禁仰头探颈借力，始终保持耳-肩在同一直线。' }
          },
          ergoFixes: isSeated
            ? [
                '显示器高度：将屏幕上缘垫高至与眼睛平齐（视线自然下倾 10°–15° 看屏幕中心），彻底消灭低头看笔记本屏幕！笔记本电脑务必配支架+外接键盘。',
                '视距与字号：屏幕距眼 50–65 cm（约一臂长）；若看不清字不自觉前探，直接把系统缩放调至 125%–150%，不要把头凑过去。',
                '微休息口令：每办公 45 分钟做 5 次“坐骨立直 + 水平收双下巴保持 5 秒”。'
              ]
            : [
                '看手机姿态：站立看手机时用“肘夹肋骨、举手机到胸口上方”替代垂头 60° 刷屏。',
                '站姿校准锚点：想象头顶百会穴有一根细线轻轻向上提拉，耳屏自然退回肩峰正上方。'
              ]
        });
      }

      if (fsaStatus !== 'ok' || thoStatus !== 'ok') {
        const lv = (fsaStatus === 'severe' || thoStatus === 'severe') ? 2 : 1;
        penalty += lv === 2 ? 18 : 10;
        findings.push({
          id: 'regional_rounded_thoracic',
          linkedGlobalKey: 'rounded_shoulders',
          level: lv,
          title: thoStatus !== 'ok' ? '圆肩伴上胸椎后凸僵硬（含胸驼背/颈胸交界高压）' : '圆肩含胸 / 肱骨前移倾向',
          evidence: '实测圆肩角 FSA = ' + m.fsaDeg + '°，上胸椎倾角 = ' + m.thoracicDeg + '°',
          mechanism: '胸小肌短缩牵拉肩胛骨产生“前倾+内旋”，伴随中上胸椎（T3–T8）伸展活动度受限，导致肩峰下间隙狭窄，也是形成颈后“富贵包”的真正底座根源（单纯按揉颈后无效，必须先开胸椎）。',
          tightMuscles: ['胸小肌', '胸大肌锁骨部', '肩胛下肌', '背阔肌内旋纤维'],
          weakMuscles: ['中下斜方肌', '菱形肌', '冈下肌与小圆肌（肩外旋）', '前锯肌'],
          fourStepPlan: {
            inhibit: { name: '泡沫轴中上胸椎分段伸展松解', sets: '3段 × 各5次深呼吸', sec: 60, exId: 'st_foam_roller', cue: '泡沫轴垫在肩胛骨下方胸椎段（勿滚腰椎），双手托头固定颈部，呼气时胸口向天花板舒展打开。' },
            lengthen: { name: '墙角/门框胸小肌 120° 屈肘拉伸', sets: '每侧 3组 × 30秒', sec: 30, exId: 'st_chest_doorway', cue: '肘略高于肩贴门框，沉肩收肋不塌腰，缓慢旋转躯干感受锁骨外下方深层拉开。' },
            activate: { name: '弹力带肩外旋 + 肩胛后缩激活', sets: '3组 × 15次（停2秒）', sec: 45, exId: 'wu_scapular_band', cue: '屈肘 90° 夹毛巾贴紧肋骨向外拉开弹力带，唤醒冈下肌与下斜方肌将肱骨头拉回关节盂中心。' },
            integrate: { name: '外旋优先绳索面拉 / 坐姿开肘划船', sets: '3组 × 15次', sec: 45, exId: 'flared_elbow_row', cue: '先沉肩后缩肩胛再屈肘，顶峰挤压上背 1.5 秒。', gymWarning: '练胸与练背组数比建议调整为 1 : 1.3~1.5；卧推底端严禁肩峰向前顶出靠垫。' }
          },
          ergoFixes: isSeated
            ? [
                '键鼠距离：将键盘和鼠标拉近至桌沿 8–10 cm 内，避免双手前伸带动肩胛骨持续外展含胸。',
                '椅背支撑：上背自然轻靠椅背，每小时做一次 30 秒“布鲁格氏释压坐姿”（坐椅前缘、掌心朝外外旋双肩、微挺胸骨深吸气）。'
              ]
            : [
                '日常垂手自检：站立时主动做一次“肩外旋让大拇指指向正前方”，随即放松保留 30% 下斜方肌张力。'
              ]
        });
      }
    }

    if (rid === 'shoulder_scapula') {
      const tiltStatus = m.shoulderTiltDeg >= 4.0 ? 'severe' : (m.shoulderTiltDeg >= 2.0 ? 'mild' : 'ok');
      metricsList.push({
        key: 'shoulderTiltDeg',
        label: '双肩水平倾角',
        valueText: m.shoulderTiltDeg + '°（' + m.higherSide + '）',
        normalRange: '< 2.0°',
        status: tiltStatus,
        loadNote: tiltStatus === 'ok' ? '左右锁骨带基本水平' : '左右肩带肌张力不对称'
      });

      const shrugStatus = m.neckSlopeDeg < 9.5 ? 'severe' : (m.neckSlopeDeg < 13.0 ? 'mild' : 'ok');
      metricsList.push({
        key: 'neckSlopeDeg',
        label: '颈肩斜率角（耸肩筛查）',
        valueText: m.neckSlopeDeg + '°',
        normalRange: '14°–24°（越小越耸肩）',
        status: shrugStatus,
        loadNote: shrugStatus === 'ok' ? '上斜方肌自然放松下沉' : '上斜方肌/肩胛提肌高张力上提'
      });

      const headStatus = m.headTiltDeg >= 6.0 ? 'severe' : (m.headTiltDeg >= 3.0 ? 'mild' : 'ok');
      metricsList.push({
        key: 'headTiltDeg',
        label: '头颈侧倾偏角',
        valueText: m.headTiltDeg + '°',
        normalRange: '< 3.0°',
        status: headStatus,
        loadNote: headStatus === 'ok' ? '头颈中线正中' : '存在歪头或单侧颈肌短缩倾向'
      });

      const shiftStatus = m.trunkShiftPct >= 8.5 ? 'severe' : (m.trunkShiftPct >= 4.5 ? 'mild' : 'ok');
      metricsList.push({
        key: 'trunkShiftPct',
        label: '上躯干中线侧偏',
        valueText: m.trunkShiftPct + '%',
        normalRange: '< 4.5%',
        status: shiftStatus,
        loadNote: shiftStatus === 'ok' ? '胸廓轴线居中' : '躯干重心侧移或侧靠扶手'
      });

      if (tiltStatus !== 'ok' || headStatus !== 'ok' || shiftStatus !== 'ok') {
        const lv = (tiltStatus === 'severe' || shiftStatus === 'severe') ? 2 : 1;
        penalty += lv === 2 ? 20 : 11;
        findings.push({
          id: 'regional_shoulder_asym',
          linkedGlobalKey: shiftStatus === 'severe' ? 'possible_scoliosis' : 'shoulder_imbalance',
          level: lv,
          title: isSeated ? '坐姿高低肩与躯干单侧偏倚（单手握鼠/歪靠扶手综合征）' : '站姿高低肩 / 左右肩带力线失衡',
          evidence: '双肩倾角 ' + m.shoulderTiltDeg + '°（' + m.higherSide + '），头侧倾 ' + m.headTiltDeg + '°，中线偏移 ' + m.trunkShiftPct + '%',
          mechanism: isSeated
            ? '办公时惯用手外展握鼠标且耸肩，或身体长期斜靠单侧扶手/歪头看副屏，导致偏高侧上斜方肌、肩胛提肌及对侧腰方肌短缩，偏低侧前锯肌与下斜方肌被抑制。'
            : '单肩背包、单腿站立重心偏移或骨盆侧倾沿脊柱向上传导引起的代偿性高低肩。',
          tightMuscles: ['偏高侧上斜方肌', '偏高侧肩胛提肌', '单侧胸锁乳突肌/腰方肌'],
          weakMuscles: ['偏低侧下斜方肌', '偏低侧前锯肌', '对侧臀中肌与腹斜肌链'],
          fourStepPlan: {
            inhibit: { name: '偏高侧上斜方肌/肩胛提肌筋膜球松解', sets: '偏高侧 60–90 秒', sec: 60, cue: '将球卡在墙与偏高侧肩井穴/肩胛骨内上角之间缓慢滚动，配合深呼气沉肩。' },
            lengthen: { name: '坐姿压手固定上斜方肌与肩胛提肌拉伸', sets: '偏高侧 3组 × 30秒', sec: 30, cue: '偏高侧手压在椅面/臀下锁定肩胛下沉，对侧手轻引头向对侧侧屈（斜方肌）及转向对侧腋下（肩胛提肌）。' },
            activate: { name: '偏低侧单臂靠墙前锯肌上滑 / 俯卧单臂 Y 字', sets: '偏低侧 3组 × 12次', sec: 45, exId: 'scapular_push_up', cue: '重点唤醒无力侧下斜方肌与前锯肌，建立双侧对称肩胛贴胸廓稳定感。' },
            integrate: { name: '单臂哑铃划船（弱侧优先同组同重）', sets: '3组 × 12次/侧', sec: 45, exId: 'single_arm_db_row', cue: '先做力量较弱侧，强侧严格匹配弱侧次数与重量，逐步抹平左右肌力差。', gymWarning: '双侧杠铃卧推/推肩对着镜子或录视频核查是否“歪杠”，优先采用哑铃独立负重纠正偏载。' }
          },
          ergoFixes: isSeated
            ? [
                '双屏摆放：主工作屏必须正对鼻尖与胸骨中线（占 80% 视线时间），切勿长期拧脖子 30° 看侧屏。',
                '对称扶手：双侧手肘均需等高托放在扶手或桌面上，戒掉左手托腮、右手远距离够鼠标的不对称坐姿。'
              ]
            : [
                '背包与站立：改用双肩包或每周强制换肩；排队站立时双脚等宽均摊体重，戒掉单腿跨立（稍息站）。'
              ]
        });
      }

      if (shrugStatus !== 'ok' || sym.scap_wing) {
        const lv = shrugStatus === 'severe' ? 2 : 1;
        penalty += lv === 2 ? 16 : 9;
        findings.push({
          id: 'regional_shrug_scapula',
          linkedGlobalKey: sym.scap_wing ? 'winged_scapula' : 'rounded_shoulders',
          level: lv,
          title: sym.scap_wing ? '耸肩代偿合并翼状肩胛失稳倾向' : '代偿性耸肩（上斜方肌主导过劳）',
          evidence: '颈肩斜率角仅 ' + m.neckSlopeDeg + '°（正常放松态 14°–24°）' + (sym.scap_wing ? ' + 自测肩胛内缘翘起' : ''),
          mechanism: '前锯肌与下斜方肌对肩胛骨的“下沉+后倾+贴胸壁”锚定力不足，任何抬臂、打字或推拉动作都由上斜方肌与肩胛提肌抢先代偿发力，导致颈根变粗酸痛。',
          tightMuscles: ['上斜方肌', '肩胛提肌', '胸小肌'],
          weakMuscles: ['前锯肌', '下斜方肌'],
          fourStepPlan: {
            inhibit: { name: '锁骨外下方胸小肌松解', sets: '每侧 60 秒', sec: 60, cue: '解除胸小肌把肩胛骨向前下方拽翘的异常张力。' },
            lengthen: { name: '背阔肌与上背沉肩延展拉伸', sets: '3组 × 30秒', sec: 30, exId: 'st_lat_back', cue: '呼气时主动让耳朵远离肩膀，拉长颈肩交角。' },
            activate: { name: '肩胛俯卧撑（直臂前锯肌贴合训练）', sets: '3组 × 15次（顶峰停2秒）', sec: 45, exId: 'scapular_push_up', cue: '手肘伸直不弯，吸气肩胛靠拢，呼气用力推地让肩胛骨紧贴肋骨向两侧包裹。' },
            integrate: { name: '沉肩锁定坐姿划船', sets: '3组 × 12次', sec: 45, exId: 'seated_cable_row', cue: '每一拍拉动前先执行“沉肩入兜”口令，不耸肩一毫米。', gymWarning: '侧平举外展勿超肩高 80°–90°，大拇指微朝上避免耸肩撞击肩峰。' }
          },
          ergoFixes: isSeated
            ? ['降低键盘高度或调高座椅：耸肩 90% 源于“桌子相对椅子太高”，调高座椅（脚下踩脚踏板）让肩膀瞬间沉下来！']
            : ['日常呼吸降肩：用腹式横膈膜呼吸替代胸式浅快呼吸（胸式呼吸每次吸气都会动用斜角肌与上斜方肌提肋耸肩）。']
        });
      }
    }

    if (rid === 'lumbar_pelvis') {
      if (!isSeated) {
        const aptStatus = m.pelvicTiltDeg > 20 ? 'severe' : ((m.pelvicTiltDeg > 14.5 || m.pelvicTiltDeg < 3.5) ? 'mild' : 'ok');
        metricsList.push({
          key: 'pelvicTiltDeg',
          label: '骨盆矢状倾角 (ASIS-PSIS)',
          valueText: m.pelvicTiltDeg + '°',
          normalRange: '6°–14°',
          status: aptStatus,
          loadNote: m.pelvicTiltDeg > 14.5 ? '骨盆前倾·腰椎小关节挤压' : (m.pelvicTiltDeg < 3.5 ? '骨盆后倾/平背倾向' : '骨盆中立位平衡')
        });

        const lordStatus = m.lordosisPct > 26 ? 'severe' : (m.lordosisPct > 20 ? 'mild' : 'ok');
        metricsList.push({
          key: 'lordosisPct',
          label: '腰椎前凸弓深比',
          valueText: m.lordosisPct + '%',
          normalRange: '8%–20%',
          status: lordStatus,
          loadNote: lordStatus === 'ok' ? '生理曲度适中' : '腰椎过度反弓前凸'
        });

        const ribStatus = m.ribFlarePct > 20 ? 'severe' : (m.ribFlarePct > 13 ? 'mild' : 'ok');
        metricsList.push({
          key: 'ribFlarePct',
          label: '下肋外翻前突指数',
          valueText: m.ribFlarePct + '%',
          normalRange: '≤ 13%',
          status: ribStatus,
          loadNote: ribStatus === 'ok' ? '胸廓-骨盆上下对齐' : '膈肌-骨盆底未对齐（开剪刀综合征）'
        });

        if (m.pelvicTiltDeg > 14.5 || lordStatus !== 'ok' || ribStatus !== 'ok') {
          const lv = (m.pelvicTiltDeg > 20 || lordStatus === 'severe') ? 2 : 1;
          penalty += lv === 2 ? 22 : 12;
          findings.push({
            id: 'regional_standing_apt',
            linkedGlobalKey: 'pelvic_anterior',
            level: lv,
            title: ribStatus !== 'ok' ? '站姿骨盆前倾合并肋骨外翻（开剪刀综合征 Open-Scissor）' : '站姿骨盆前倾 / 下交叉塌腰凸腹',
            evidence: '骨盆前倾角 ' + m.pelvicTiltDeg + '°，腰椎弓深比 ' + m.lordosisPct + '%，肋外翻指数 ' + m.ribFlarePct + '%',
            mechanism: '髂腰肌与股直肌向下拉拽骨盆前缘、竖脊肌向上提拉骶骨，同时腹内斜肌/腹横肌无法将下肋骨向下拉住、臀大肌无力伸髋，导致胸廓上翘与骨盆前翻呈“剪刀张开”态，腰椎小关节压力倍增且腹腔脏器前推显肚子。',
            tightMuscles: ['髂腰肌', '股直肌', '胸腰段竖脊肌', '腰方肌'],
            weakMuscles: ['腹横肌与腹内斜肌（沉肋核心）', '臀大肌', '腘绳肌'],
            fourStepPlan: {
              inhibit: { name: '泡沫轴股四头肌前侧与阔筋膜张肌松解', sets: '每侧 60 秒', sec: 60, exId: 'st_foam_roller', cue: '俯卧滚压大腿前侧至髋前下方，释放对髂前上棘的向下牵拉力。' },
              lengthen: { name: '骨盆后倾锁定的半跪姿髂腰肌拉伸', sets: '每侧 3组 × 30秒', sec: 30, exId: 'st_quad_hipflexor', cue: '关键在“先夹紧后腿臀部卷尾骨”，固定腰椎不塌腰后再小幅前移 3–5cm，大腿根前侧即有强烈牵拉。' },
              activate: { name: '90/90 吹气球沉肋死虫式（重建腹压对位）', sets: '3组 × 10次/侧', sec: 45, exId: 'dead_bug', cue: '呼气排空让下肋骨下沉贴近肚脐、后腰死死压住垫面，保持该张力交替缓慢伸腿。' },
              integrate: { name: '骨盆后倾启动臀桥（臀主发力不顶腰）', sets: '3组 × 15次（顶峰停2秒）', sec: 45, exId: 'glute_bridge', cue: '推起顶端停在肩-髋-膝一条直线，靠夹臀锁定而非挺腰顶肚子。', gymWarning: '深蹲、硬拉及站姿推举起杠前先做“呼气沉肋 + 360°腹腔撑满”，杜绝反弓塌腰借力。' }
            },
            ergoFixes: [
              '站姿对齐口令：双脚三点踩实，轻微夹臀 15% + 呼气把下肋骨收进腹壁，让胸廓正对骨盆“水桶盖对准水桶底”。',
              '睡眠减压：仰卧睡觉若后腰悬空酸痛，可在膝窝下垫一个薄枕头微屈髋膝，立刻释放髂腰肌对腰椎的夜间牵拉。'
            ]
          });
        } else if (m.pelvicTiltDeg < 3.5) {
          penalty += 11;
          findings.push({
            id: 'regional_standing_ppt',
            linkedGlobalKey: 'pelvic_anterior',
            level: 1,
            title: '站姿骨盆后倾 / 平背懒人站姿（Sway-Back 倾向）',
            evidence: '骨盆倾角偏小（' + m.pelvicTiltDeg + '° < 4°），腰椎生理前凸变平',
            mechanism: '习惯把髋部向前顶靠髋前髂股韧带“挂住”省力站立，导致腘绳肌上端与臀部下部紧绷、髂腰肌被拉长无力，腰椎丢失减震生理曲度。',
            tightMuscles: ['腘绳肌近端', '腹外斜肌上段'],
            weakMuscles: ['髂腰肌（正常屈髋控制）', '多裂肌', '臀中肌'],
            fourStepPlan: {
              inhibit: { name: '坐骨下方腘绳肌泡沫轴松解', sets: '每侧 60 秒', sec: 60, exId: 'st_foam_roller', cue: '坐于泡沫轴上缓慢滚动大腿后侧。' },
              lengthen: { name: '直背髋铰链腘绳肌动态延展', sets: '3组 × 30秒', sec: 30, exId: 'st_hamstring_glute', cue: '保持腰背挺直从髋折页向后推臀，绝不弯腰驼背去够脚尖。' },
              activate: { name: '猫牛式腰胸分段控制唤醒', sets: '3组 × 10次', sec: 45, exId: 'wu_cat_cow', cue: '找回骨盆中立微前倾的本体感觉。' },
              integrate: { name: '髋主导臀桥与深蹲前激活', sets: '3组 × 12次', sec: 45, exId: 'wu_glute_activation', cue: '站立时把髋部退回脚踝正上方，不靠顶胯锁韧带站立。', gymWarning: '练硬拉与划船时注意建立髋铰链中立腰曲，防止下腰圆背。' }
            },
            ergoFixes: ['站姿重心回撤：把向前顶出的跨部轻轻向后退 2–3 cm，让大转子回到外踝正上方。']
          });
        }
      } else {
        // Seated lumbar-pelvis evaluation
        const hipAngStatus = (m.trunkThighDeg < 82 || m.trunkThighDeg > 130) ? 'severe'
          : ((m.trunkThighDeg < 90 || m.trunkThighDeg > 120) ? 'mild' : 'ok');
        metricsList.push({
          key: 'trunkThighDeg',
          label: '坐姿躯干-大腿髋角',
          valueText: m.trunkThighDeg + '°',
          normalRange: '95°–115°（微仰有靠背最佳）',
          status: hipAngStatus,
          loadNote: 'L4-L5 相对椎间盘负荷约 ' + m.discLoadPct + '%（站立=100%）'
        });

        const slumpStatus = (m.lumbarSlumpPct > 10 || m.lumbarSlumpPct < -12) ? 'severe'
          : ((m.lumbarSlumpPct > 4.6 || m.lumbarSlumpPct < -7.5) ? 'mild' : 'ok');
        metricsList.push({
          key: 'lumbarSlumpPct',
          label: '坐姿腰椎C型坍塌度',
          valueText: (m.lumbarSlumpPct > 0 ? '+' : '') + m.lumbarSlumpPct + '%',
          normalRange: '-7% ~ +4.5%',
          status: slumpStatus,
          loadNote: m.lumbarSlumpPct > 4.6 ? '骨盆后倾塌腰（骶骨承重）' : (m.lumbarSlumpPct < -7.5 ? '无靠背反弓顶腰久坐' : '坐骨承重·生理前凸良好')
        });

        if (m.lumbarSlumpPct > 4.6 || m.trunkThighDeg > 120 || m.trunkThighDeg < 90) {
          const isForwardHunch = m.trunkThighDeg < 90;
          const lv = (m.lumbarSlumpPct > 10 || m.trunkThighDeg < 82 || m.trunkThighDeg > 130) ? 2 : 1;
          penalty += lv === 2 ? 23 : 13;
          findings.push({
            id: 'regional_seated_slump',
            linkedGlobalKey: 'pelvic_anterior',
            level: lv,
            title: isForwardHunch ? '坐姿前趴折腰 / 高椎间盘内压坐姿' : '坐姿骨盆后倾 C 型塌腰（“葛优瘫 / 骶骨尾骨坐”）',
            evidence: '躯干-大腿角 ' + m.trunkThighDeg + '°，腰椎后凸坍塌度 +' + Math.max(0, m.lumbarSlumpPct) + '%，估算腰椎间盘压力达站立的 ' + m.discLoadPct + '%',
            mechanism: isForwardHunch
              ? '上身过度前倾且腰椎失去前凸支撑时，髓核向后方纤维环挤压，Nachemson 生物力学实测此姿态 L4-L5 椎间盘压力高达站立位的 185%–220%，同时胸腰筋膜长期被动拉长劳损。'
              : '臀部向前溜出椅面，支撑点从坚硬的“坐骨结节”滑移至脆弱的“骶骨与尾骨”，骨盆被迫大幅后倾，整条腰椎反向弓成 C 字，后纵韧带与棘上韧带持续受牵拉引发慢性久坐腰痛。',
            tightMuscles: ['腘绳肌（牵拉坐骨后倾）', '髂腰肌（久坐短缩，起身即腰痛）', '腹直肌上段窝缩'],
            weakMuscles: ['腰部多裂肌（深层节段稳定）', '臀大肌（久坐臀肌失忆症）', '下背抗屈曲耐力肌'],
            fourStepPlan: {
              inhibit: { name: '久坐起身前：髋前髂腰肌与臀外侧动态松解', sets: '每侧 45 秒', sec: 45, exId: 'wu_worlds_greatest', cue: '久坐后切勿立刻弯腰搬重物！先做弓步开髋唤醒短缩的屈髋肌。' },
              lengthen: { name: '站立双手托腰温和麦肯基后伸展 + 猫牛流动', sets: '3组 × 10次', sec: 45, exId: 'wu_cat_cow', cue: '每坐 45 分钟站起双手扶骶骨上方温和后仰 5–8 次（无放射痛前提下），把后移的椎间盘压力向前复位。' },
              activate: { name: '死虫式 + 鸟狗式深层多裂肌与腹横肌共激活', sets: '3组 × 10次/侧', sec: 45, exId: 'dead_bug', cue: '重建腰椎中立位抗变形保护箍。' },
              integrate: { name: '臀桥唤醒“久坐失忆臀大肌”', sets: '3组 × 15次', sec: 45, exId: 'glute_bridge', cue: '顶峰用力夹臀 2 秒，恢复伸髋主导发力模式。', gymWarning: '久坐加班日晚上练深蹲/硬拉前，必须多花 5 分钟做髋灵活性热身（wu_hip_ankle_mobility），否则极易闪腰。' }
            },
            ergoFixes: [
              '坐骨坐满法则：先把臀部一直往后塞到椅背最根部，确保两块硬骨头（坐骨结节）垂直压在坐垫上，绝不溜臀留空隙！',
              'L3 腰靠黄金位：在裤腰上方约一掌处（第 3 腰椎，不是顶在胸椎也不是塞在臀后）放一个 4–6 cm 厚的腰枕，椅背微调至 100°–108° 后倾承托躯干重量。',
              '脚踏与膝高：双脚全脚掌踩实地面或脚踏板，膝盖高度与髋齐平或略低 1–2 cm，大腿前侧与坐垫前缘留 2–3 指空隙不压迫腘窝血管。'
            ]
          });
        } else if (m.lumbarSlumpPct < -7.5) {
          penalty += 12;
          findings.push({
            id: 'regional_seated_hyperarch',
            linkedGlobalKey: 'pelvic_anterior',
            level: 1,
            title: '坐姿悬空反弓顶腰（过度挺胸塌腰代偿坐姿）',
            evidence: '腰椎前顶偏移 ' + m.lumbarSlumpPct + '%（躯干脱离椅背硬挺）',
            mechanism: '为了“不驼背”而矫枉过正地坐在椅子前半截用力挺胸塌腰，导致胸腰段竖脊肌与腰方肌以高张力等长收缩死撑上身，通常坚持 20 分钟即腰背酸硬。',
            tightMuscles: ['胸腰段竖脊肌', '髂腰肌'],
            weakMuscles: ['腹横肌（沉肋能力）'],
            fourStepPlan: {
              inhibit: { name: '婴儿式跪姿后腰呼吸释压', sets: '3组 × 30秒', sec: 30, cue: '臀坐脚跟，吸气将气息充入后腰两侧撑开紧绷竖脊肌。' },
              lengthen: { name: '跪姿髂腰肌拉伸', sets: '每侧 3组 × 30秒', sec: 30, exId: 'st_quad_hipflexor', cue: '释放屈髋肌缩短张力。' },
              activate: { name: '呼气沉肋死虫式', sets: '3组 × 10次/侧', sec: 45, exId: 'dead_bug', cue: '学会松掉后背竖脊肌、改用前侧腹压温和支撑。' },
              integrate: { name: '中立脊柱平板支撑', sets: '3组 × 35秒', sec: 40, exId: 'plank_hold', cue: '肋骨微收不塌腰。', gymWarning: '坐姿推肩与高位下拉时后背贴稳靠垫，勿把下背悬空反弓。' }
            },
            ergoFixes: ['把重量交给椅背：好坐姿不是“自己死挺着”，而是臀坐到底、把上身 20% 重量放心靠在 105° 椅背与腰靠上！']
          });
        }
      }
    }

    if (rid === 'desk_upper_limb') {
      const reachStatus = m.upperArmFlexDeg >= 32 ? 'severe' : (m.upperArmFlexDeg >= 20 ? 'mild' : 'ok');
      metricsList.push({
        key: 'upperArmFlexDeg',
        label: '大臂前探悬空角',
        valueText: m.upperArmFlexDeg + '°',
        normalRange: '< 20°（贴近躯干垂落）',
        status: reachStatus,
        loadNote: reachStatus === 'ok' ? '肩袖静息负荷低' : '三角肌前束/冈上肌持续悬吊劳损'
      });

      const elbowStatus = (m.elbowWorkDeg < 78 || m.elbowWorkDeg > 130) ? 'severe'
        : ((m.elbowWorkDeg < 88 || m.elbowWorkDeg > 118) ? 'mild' : 'ok');
      metricsList.push({
        key: 'elbowWorkDeg',
        label: '工作屈肘角',
        valueText: m.elbowWorkDeg + '°',
        normalRange: '90°–115°',
        status: elbowStatus,
        loadNote: m.elbowWorkDeg < 88 ? '桌面偏高/座椅偏低→迫使耸肩' : (m.elbowWorkDeg > 118 ? '桌面偏低或键鼠过远' : '桌椅肘高匹配理想')
      });

      const wristStatus = m.wristDevDeg >= 22 ? 'severe' : (m.wristDevDeg >= 14 ? 'mild' : 'ok');
      metricsList.push({
        key: 'wristDevDeg',
        label: '手腕背伸/偏折角',
        valueText: m.wristDevDeg + '°',
        normalRange: '< 14°',
        status: wristStatus,
        loadNote: wristStatus === 'ok' ? '腕管压力正常' : '腕管与伸腕肌群高剪切卡压'
      });

      if (reachStatus !== 'ok' || elbowStatus !== 'ok') {
        const lv = (reachStatus === 'severe' || elbowStatus === 'severe') ? 2 : 1;
        penalty += lv === 2 ? 19 : 11;
        findings.push({
          id: 'regional_mouse_shoulder',
          linkedGlobalKey: 'rounded_shoulders',
          level: lv,
          title: m.elbowWorkDeg < 88 ? '桌高椅低耸肩折肘综合征' : '悬肘前探“鼠标肩”（肩袖与斜方肌慢性静力劳损）',
          evidence: '大臂前探角 ' + m.upperArmFlexDeg + '°（标准 < 20°），工作屈肘角 ' + m.elbowWorkDeg + '°（标准 90°–115°）',
          mechanism: '单条手臂重约体重的 5%（约 3.5–4.5 kg）。当大臂离开躯干前伸 > 20° 且手肘无托靠时，冈上肌、三角肌前束与上斜方肌必须全天不间断发力“吊住整条胳膊”，局部毛细血管受压缺血，诱发肩前痛与斜方肌硬结。',
          tightMuscles: ['上斜方肌', '三角肌前束', '胸小肌', '肱二头肌长头腱'],
          weakMuscles: ['冈下肌/小圆肌', '下斜方肌', '前锯肌'],
          fourStepPlan: {
            inhibit: { name: '肩后三角肌后束与冈下窝筋膜球松解', sets: '工作侧 60 秒', sec: 60, cue: '靠墙把球垫在肩胛冈下方酸痛点轻压深呼吸。' },
            lengthen: { name: '胸大肌与肱二头肌门框延展拉伸', sets: '每侧 3组 × 30秒', sec: 30, exId: 'st_chest_doorway', cue: '打开前侧长期屈肘内旋缩短的肌筋膜链。' },
            activate: { name: '肩袖外旋与肩绕环血液灌注唤醒', sets: '3组 × 15次', sec: 45, exId: 'wu_shoulder_cuff', cue: '大臂夹紧肋骨做纯外旋，促进缺血的冈上肌腱恢复滑液循环。' },
            integrate: { name: '靠墙防借力划船 / 面拉', sets: '3组 × 12次', sec: 45, exId: 'wall_supported_db_row', cue: '强化后链把肱骨稳固在肩关节中立位。', gymWarning: '肩前已有酸痛期，卧推可改用对握哑铃卧推或地板卧推限制底部过度拉伸。' }
          },
          ergoFixes: [
            '桌椅高度黄金公式：调高座椅（若脚悬空加一个 30 元斜坡脚踏板！）直到双肩自然放松下沉时，手肘高度恰好与桌面齐平，屈肘 95°–105°。',
            '消灭悬肘：把椅子扶手调到与桌面齐平托住前臂后 1/3，或把椅子推近桌子让前臂轻贴桌面边缘；使用紧凑型 75%/87 键键盘（去掉右侧数字小键盘可让鼠标向内收回 8 cm，瞬间消除大臂外展！）。'
          ]
        });
      }

      if (wristStatus !== 'ok' || sym.wrist_ache) {
        const lv = wristStatus === 'severe' ? 2 : 1;
        penalty += lv === 2 ? 16 : 9;
        findings.push({
          id: 'regional_wrist_strain',
          linkedGlobalKey: 'rounded_shoulders',
          level: lv,
          title: '办公腕背伸过折（腕管正中神经与前臂伸肌高负荷）',
          evidence: '手腕背伸偏折角 ' + m.wristDevDeg + '°（安全区间 < 14°）',
          mechanism: '键盘脚撑支得过高或手掌根死压在硬桌沿向上翘手腕敲字/点鼠标，令腕管横截面积缩小、管内压力升高 2–3 倍，同时指总伸肌与桡侧腕短伸肌止点持续紧张（网球肘/鼠标手同源诱因）。',
          tightMuscles: ['前臂伸腕肌群', '旋前圆肌', '屈指浅深肌'],
          weakMuscles: ['腕中立稳定肌群', '手内在肌均衡力'],
          fourStepPlan: {
            inhibit: { name: '前臂伸肌群（手肘外下方三横指）拇指揉拨松解', sets: '工作侧 60 秒', sec: 60, cue: '轻揉前臂背侧酸胀条索，勿直接按压手腕正中掌侧韧带！' },
            lengthen: { name: '直臂屈腕与伸腕双向温和拉伸 + 正中神经滑动', sets: '每向 3组 × 25秒', sec: 30, cue: '直臂掌心向下轻压手背拉伸前臂背侧；再掌心向上温和伸展前臂掌侧（出现麻感即减小幅度）。' },
            activate: { name: '橡皮筋五指外撑张开激活', sets: '3组 × 15次', sec: 35, cue: '套一根橡皮筋在五指尖做张开动作，平衡长期握鼠标抓握肌张力。' },
            integrate: { name: '中立拳握推拉习惯迁移', sets: '日常训练全程', sec: 30, cue: '推胸、俯卧撑与弯举时手腕必须像出拳一样笔直锁定。', gymWarning: '卧推或推肩时切忌“翻腕托杠”，让杠铃杆落在掌根生命线正上方垂直传力至尺桡骨。' }
          },
          ergoFixes: [
            '收起键盘后脚撑：绝大多数键盘支起后脚撑反而迫使手腕向上背伸！建议收平脚撑，配记忆棉掌托托在“手掌根硬骨处”（不要压在手腕横纹血管神经处）。',
            '垂直/倾角鼠标：若日均握鼠 > 4 小时且前臂酸痛，换用 57° 倾角人体工学垂直鼠标可消除前臂尺桡骨 90° 交叉旋前扭转。'
          ]
        });
      }
    }

    if (rid === 'lower_limb_foot') {
      const valgusStatus = m.maxAbsValgusDeg >= 10 ? 'severe' : (m.maxAbsValgusDeg >= 5.5 ? 'mild' : 'ok');
      const alignDir = m.meanValgusDeg >= 5.5 ? '内扣外翻 (X倾向)' : (m.meanValgusDeg <= -5.5 ? '外弓内翻 (O倾向)' : '力线顺直');
      metricsList.push({
        key: 'valgusDeg',
        label: '双侧额状面膝力线角',
        valueText: '左 ' + (m.leftValgusDeg > 0 ? '+' : '') + m.leftValgusDeg + '° / 右 ' + (m.rightValgusDeg > 0 ? '+' : '') + m.rightValgusDeg + '°',
        normalRange: '-5.5° ~ +5.5°（' + alignDir + '）',
        status: valgusStatus,
        loadNote: valgusStatus === 'ok' ? '髋-膝-踝共线传力良好' : '髌股关节外侧或半月板偏载受力'
      });

      const asymThresh = isSeated ? 4.5 : 4.0;
      const asymStatus = m.kneeAsymPct >= asymThresh * 1.9 ? 'severe' : (m.kneeAsymPct >= asymThresh ? 'mild' : 'ok');
      metricsList.push({
        key: 'kneeAsymPct',
        label: isSeated ? '坐姿左右膝高差（二郎腿/旋髋筛查）' : '站姿左右膝水平对称差',
        valueText: m.kneeAsymPct + '%',
        normalRange: '< ' + asymThresh + '%',
        status: asymStatus,
        loadNote: asymStatus === 'ok' ? '左右下肢对称承重' : (isSeated ? '骨盆旋转倾斜或交叉腿坐姿' : '单腿重心偏倚/骨盆侧倾')
      });

      if (valgusStatus !== 'ok' || asymStatus !== 'ok' || sym.cross_legs) {
        const isVarus = m.meanValgusDeg <= -5.5;
        const lv = (valgusStatus === 'severe' || asymStatus === 'severe') ? 2 : 1;
        penalty += lv === 2 ? 20 : 11;
        findings.push({
          id: 'regional_lower_limb_align',
          linkedGlobalKey: 'leg_alignment',
          level: lv,
          title: isSeated
            ? (asymStatus !== 'ok' || sym.cross_legs ? '坐姿高低膝 / 二郎腿骨盆旋转与内旋夹腿习惯' : '坐姿双膝内扣夹腿（髋内旋肌短缩+臀中肌抑制）')
            : (isVarus ? '站姿膝内翻倾向（O型腿/股骨旋转与足外侧承重）' : '站姿动态膝外翻 / 膝内扣与足弓内倾倾向（X型腿力线）'),
          evidence: '膝力线角 左 ' + m.leftValgusDeg + '° / 右 ' + m.rightValgusDeg + '°，左右膝高差 ' + m.kneeAsymPct + '%',
          mechanism: isSeated
            ? '坐姿长期双膝相碰脚踝外撇（W型内扣坐）或翘二郎腿，使阔筋膜张肌与大腿内收肌长期缩短、臀中肌后束与梨状肌被异常牵拉，同时翘腿侧髂骨后旋导致功能性骨盆歪斜与下腰单侧酸痛。'
            : (isVarus
              ? '髋外旋/内收肌张力失衡伴胫骨外旋或距下关节旋后，膝关节内侧间室承受过高压缩应力。'
              : '臀中肌/髋外旋深层肌群无法拉住股骨，配合足弓塌陷（距下关节过度旋前）上下联动引发股骨内旋内收，导致髌骨轨迹向外侧脱轨摩擦。'),
          tightMuscles: isVarus ? ['腘绳肌内侧头', '臀大肌下部外旋纤维', '胫骨后肌'] : ['大腿内收肌群', '阔筋膜张肌 (TFL) 与髂胫束', '腓骨长短肌'],
          weakMuscles: isVarus ? ['髋内旋协调控制', '腓骨肌外翻稳定', '核心骨盆稳定'] : ['臀中肌后束', '髋深层外旋六肌', '足底内在肌（缩足足弓肌）'],
          fourStepPlan: {
            inhibit: { name: '泡沫轴大腿外侧阔筋膜张肌与内收肌滚压松解', sets: '每侧 60 秒', sec: 60, exId: 'st_foam_roller', cue: '重点滚压口袋外侧下方的阔筋膜张肌肌腹（勿直接猛滚膝外侧骨突）。' },
            lengthen: { name: '深蹲前髋踝三维动态松解 + 小腿双层拉伸', sets: '每侧 3组 × 30秒', sec: 30, exId: 'wu_hip_ankle_mobility', cue: '提升踝关节背屈角度（踝背屈受限会逼迫足弓塌陷和膝内扣代偿！）。' },
            activate: { name: '侧卧蚌式开合 / 弹力带侧步走 + 赤足缩足抓地', sets: '3组 × 15次/侧', sec: 45, exId: 'wu_glute_activation', cue: '骨盆微前倾不后翻，慢速外旋打开膝盖唤醒臀中肌；站立配合大脚趾球压地拱起足弓。' },
            integrate: { name: '膝对第二脚趾控制深蹲 / 保加利亚蹲', sets: '3组 × 10次', sec: 45, exId: 'standing_calf_raise', cue: '全脚掌大脚趾根、小脚趾根、脚跟“三点扎根”，双脚像要把地板向外拧开。', gymWarning: '深蹲与倒蹬机起立粘滞点严禁双膝向内夹拢借力！宁降 10% 重量也要守住膝盖正对第 2–3 脚趾轨道。' }
          },
          ergoFixes: isSeated
            ? [
                '戒二郎腿物理替代法：人之所以爱翘二郎腿，往往是因为椅子太高脚悬空不稳！在桌下放一个高度 8–12 cm 的脚踏板，双脚平行与髋同宽踩实，二郎腿冲动立刻减少 80%。',
                '坐姿膝踝对齐：保持髋、膝、踝在正前方呈两条平行轨道，膝盖间留一拳宽，不夹膝也不向椅腿后方勾脚。'
              ]
            : [
                '站姿防锁膝与三点足弓：自然站立时膝盖保留 3° 微松解锁（严禁向后顶死超伸），体重均匀分布在脚跟与第 1、第 5 跖骨头三点上。'
              ]
        });
      }
    }

    const overallScore = clamp(Math.round(100 - penalty - (redFlags.length ? 8 : 0)), 35, 100);
    const grade = overallScore >= 90
      ? '理想中立位'
      : (overallScore >= 76 ? '轻度局部代偿（易逆转）' : (overallScore >= 60 ? '中度体态失衡（建议每日干预）' : '显著力学偏载（系统矫正）'));

    return {
      postureMode: mode,
      postureModeLabel: POSTURE_MODES[mode].shortLabel + '局部',
      regionId: rid,
      regionName: regDef.name,
      overallScore: overallScore,
      grade: grade,
      metrics: m,
      metricsList: metricsList,
      findings: findings,
      redFlags: redFlags,
      healthyAdvice: isSeated
        ? '当前局部坐姿关键角度均处于人体工学安全绿区！建议继续遵循「坐骨坐底 + L3 腰靠 + 屏幕上缘平视 + 每 45 分钟起身活动 2 分钟」节律，预防静力疲劳累积。'
        : '当前局部站姿生物力学对位良好！训练前做好关节动态热身，保持胸廓与骨盆垂直对齐，建议每 2–4 周同角度复拍追踪。'
    };
  }

  // ==================================================================
  // Stage 3: Multimodal Cloud Vision AI Deep Regional Critique
  // ==================================================================
  async function runRegionalAiAnalysis(ctx) {
    const c = ctx || state.lastCtx || {};
    state.lastCtx = c;
    if (!state.photoBase64 || state.useDemo) {
      if (c.showToast) c.showToast('请先拍摄或上传一张真实的站姿/坐姿局部照片，再启动 AI 深度看图');
      return false;
    }
    const photoAI = c.FoodPhotoAI;
    const cfg = photoAI && photoAI.getConfig ? photoAI.getConfig() : null;
    if (!photoAI || !cfg || !cfg.hasApiKey) {
      state.aiError = '尚未配置视觉 AI 密钥（离线标点测角与下方四步科学处方已 100% 就绪；如需大模型深度识图，可点击右侧按钮配置通义千问 VL / 硅基流动 / 豆包 / Gemini Key）。';
      if (c.renderApp) c.renderApp();
      return false;
    }

    const mySeq = ++state.aiSeq;
    state.aiLoading = true;
    state.aiError = '';
    state.aiReport = '';
    if (c.renderApp) c.renderApp();

    const diag = evaluateRegionalPosture();
    const metricSummary = diag.metricsList.map(function (it) {
      return it.label + '=' + it.valueText + '（参考 ' + it.normalRange + '）';
    }).join('；');
    const symLabels = (REGIONS[state.regionId].symptoms || [])
      .filter(function (s) { return state.symptoms[s.id]; })
      .map(function (s) { return s.label; })
      .join('、') || '未勾选特殊不适';

    const prompt = [
      '你是一位拥有运动康复医学与人体工学双背景的物理治疗师（NASM-CES / 骨科康复 PT）。',
      '用户上传了一张【' + POSTURE_MODES[state.postureMode].shortLabel + '】状态下的【' + REGIONS[state.regionId].name + '】局部体态照片。',
      '端侧几何标点初测数据：' + metricSummary + '。伴随场景/体感：' + symLabels + '。',
      '请仔细观察照片中的真实体表细节（如软组织褶皱、斜方肌/胸锁乳突肌轮廓、肩胛骨/脊柱胸腰曲度、桌椅屏幕环境或下肢足踝承重姿态；若照片拍摄角度斜偏或衣物遮挡也请客观指出），按以下 5 节输出专业且可直接照做的中文处方（总字数 320–480 字）：',
      '1. 【照片体表观察与问题定性】（指出最核心的 1–2 个局部体态问题及代偿链）',
      '2. 【缩短紧张 vs 薄弱抑制肌群】（精确到具体解剖肌群名称）',
      '3. 【针对性松解+拉伸+激活方案】（给 3 个最有效的动作，标明组数/秒数/发力细节）',
      '4. 【' + (state.postureMode === 'seated' ? '办公坐姿与桌椅工位即时改造' : '日常站姿校准与健身训练避坑') + '】（2–3 条量化可执行建议）',
      '5. 【康复安全提示】（简短一句话医学边界说明）'
    ].join('\n');

    try {
      const res = await photoAI.requestVisionText(prompt, state.photoBase64, state.photoMimeType);
      if (mySeq !== state.aiSeq) return false;
      state.aiReport = (res && res.text) || 'AI 未返回文本结果，请重试。';
      state.aiModelLabel = res && res.model ? String(res.model) : '';
      state.aiLoading = false;
      if (c.renderApp) c.renderApp();
      if (c.showToast) c.showToast('AI 局部体态深度分析已完成');
      return true;
    } catch (err) {
      if (mySeq !== state.aiSeq) return false;
      state.aiError = 'AI 深度看图失败：' + ((err && err.message) || String(err));
      state.aiLoading = false;
      if (c.renderApp) c.renderApp();
      return false;
    }
  }

  // ==================================================================
  // Built-in Hands-Free Countdown Camera Capture (Standing / Seated)
  // ==================================================================
  function stopCamera() {
    if (cameraTimerId) {
      clearInterval(cameraTimerId);
      cameraTimerId = 0;
    }
    state.cameraCounting = 0;
    if (cameraStream) {
      try {
        cameraStream.getTracks().forEach(function (tr) { tr.stop(); });
      } catch (e) {}
      cameraStream = null;
    }
    if (typeof document !== 'undefined') {
      const vid = document.getElementById('lp-camera-video');
      if (vid) {
        try { vid.srcObject = null; } catch (e) {}
      }
    }
  }

  async function startCameraPreview(ctx) {
    const c = ctx || state.lastCtx || {};
    state.lastCtx = c;
    stopCamera();
    state.cameraOpen = true;
    state.cameraError = '';
    if (c.renderApp) c.renderApp();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      state.cameraError = '当前浏览器环境不支持实时摄像头预览（可直接使用上方「📷 拍照 / 选照片」调用手机系统相机拍摄）。';
      if (c.renderApp) c.renderApp();
      return false;
    }
    try {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: state.cameraFacing, width: { ideal: 960 }, height: { ideal: 960 } },
          audio: false
        });
      } catch (e1) {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      if (!state.cameraOpen) {
        stream.getTracks().forEach(function (tr) { tr.stop(); });
        return false;
      }
      cameraStream = stream;
      const vid = typeof document !== 'undefined' ? document.getElementById('lp-camera-video') : null;
      if (vid) {
        vid.srcObject = stream;
        if (typeof vid.play === 'function') {
          const p = vid.play();
          if (p && p.catch) p.catch(function () {});
        }
      }
      return true;
    } catch (err) {
      state.cameraError = '无法打开相机（权限未授予或设备被占用）：可直接使用「📷 拍照 / 选照片」调用手机原生相机拍摄。';
      if (c.renderApp) c.renderApp();
      return false;
    }
  }

  function captureCameraFrameNow(ctx) {
    const c = ctx || state.lastCtx || {};
    const vid = typeof document !== 'undefined' ? document.getElementById('lp-camera-video') : null;
    if (!vid || !vid.videoWidth || !vid.videoHeight) {
      if (c.showToast) c.showToast('相机画面尚未就绪，请稍候或改用「拍照/选照片」');
      return false;
    }
    const maxSide = 960;
    const vw = vid.videoWidth, vh = vid.videoHeight;
    const scale = Math.min(1, maxSide / Math.max(vw, vh));
    const cw = Math.round(vw * scale), ch = Math.round(vh * scale);
    const off = document.createElement('canvas');
    off.width = cw;
    off.height = ch;
    const octx = off.getContext('2d');
    if (state.cameraFacing === 'user') {
      octx.translate(cw, 0);
      octx.scale(-1, 1);
    }
    octx.drawImage(vid, 0, 0, cw, ch);
    const dataUrl = off.toDataURL('image/jpeg', 0.84);
    stopCamera();
    state.cameraOpen = false;
    applyLoadedPhoto({
      dataUrl: dataUrl,
      base64: dataUrl.split(',')[1] || '',
      mimeType: 'image/jpeg',
      width: cw,
      height: ch
    }, c);
    return true;
  }

  function triggerCameraShutter(ctx) {
    const c = ctx || state.lastCtx || {};
    if (cameraTimerId) return;
    const sec = Number(state.cameraCountdownSec) || 0;
    if (sec <= 0) {
      captureCameraFrameNow(c);
      return;
    }
    state.cameraCounting = sec;
    const badge = typeof document !== 'undefined' ? document.getElementById('lp-camera-count-badge') : null;
    if (badge) badge.textContent = state.cameraCounting + ' 秒后自动抓拍，请摆好自然' + POSTURE_MODES[state.postureMode].shortLabel + '...';
    cameraTimerId = setInterval(function () {
      state.cameraCounting -= 1;
      const b2 = typeof document !== 'undefined' ? document.getElementById('lp-camera-count-badge') : null;
      if (state.cameraCounting <= 0) {
        clearInterval(cameraTimerId);
        cameraTimerId = 0;
        captureCameraFrameNow(c);
      } else if (b2) {
        b2.textContent = state.cameraCounting + ' 秒后自动抓拍，请保持自然' + POSTURE_MODES[state.postureMode].shortLabel + '...';
      }
    }, 1000);
  }

  function applyLoadedPhoto(imgData, ctx) {
    const c = ctx || state.lastCtx || {};
    state.photoDataUrl = imgData.dataUrl || '';
    state.photoBase64 = imgData.base64 || (state.photoDataUrl.indexOf(',') !== -1 ? state.photoDataUrl.split(',')[1] : '');
    state.photoMimeType = imgData.mimeType || 'image/jpeg';
    state.photoWidth = Number(imgData.width) || 0;
    state.photoHeight = Number(imgData.height) || 0;
    state.useDemo = false;
    state.detectedFacing = '';
    state.aiReport = '';
    state.aiError = '';
    state.autoDetectStatus = '';
    state.autoDetectMsg = '';
    if (c.renderApp) c.renderApp();
    if (c.showToast) c.showToast('已载入' + POSTURE_MODES[state.postureMode].shortLabel + '局部照片，正在自动定位关键点...');
    runAutoLandmarkDetect(c, true);
  }

  // ==================================================================
  // Interactive Regional Canvas Renderer & Touch/Mouse Dragging
  // ==================================================================
  const RegionalCanvas = (function () {
    let draggingKey = null;
    let globalBound = false;

    function drawSilhouette(g, W, H, rid, mode) {
      g.save();
      g.fillStyle = 'rgba(20, 184, 166, 0.11)';
      g.strokeStyle = 'rgba(148, 163, 184, 0.48)';
      g.lineWidth = 2;

      if (rid === 'cervical_shoulder') {
        // Side head, neck & upper torso (with desk screen cue if seated)
        g.beginPath();
        const hx = mode === 'seated' ? W * 0.59 : W * 0.55;
        g.arc(hx, H * 0.24, W * 0.11, 0, Math.PI * 2);
        g.fill(); g.stroke();
        g.beginPath();
        g.moveTo(hx - W * 0.08, H * 0.32);
        g.quadraticCurveTo(W * 0.42, H * 0.38, W * 0.39, H * 0.54);
        g.lineTo(W * 0.37, H * 0.88);
        g.lineTo(W * 0.59, H * 0.88);
        g.lineTo(W * 0.57, H * 0.47);
        g.quadraticCurveTo(hx - W * 0.01, H * 0.41, hx + W * 0.02, H * 0.34);
        g.closePath();
        g.fill(); g.stroke();
        if (mode === 'seated') {
          // Desk monitor outline on right
          g.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          g.strokeRect(W * 0.83, H * 0.22, W * 0.05, H * 0.32);
          g.beginPath(); g.moveTo(W * 0.855, H * 0.54); g.lineTo(W * 0.855, H * 0.68); g.moveTo(W * 0.72, H * 0.68); g.lineTo(W * 0.94, H * 0.68); g.stroke();
        }
      } else if (rid === 'shoulder_scapula') {
        // Frontal head + shoulders + upper torso
        g.beginPath();
        g.arc(W * 0.50, H * 0.21, W * 0.095, 0, Math.PI * 2);
        g.fill(); g.stroke();
        g.beginPath();
        g.moveTo(W * 0.43, H * 0.30);
        g.lineTo(W * 0.43, H * 0.36);
        g.lineTo(W * 0.23, H * 0.42);
        g.lineTo(W * 0.21, H * 0.86);
        g.lineTo(W * 0.79, H * 0.86);
        g.lineTo(W * 0.77, H * 0.40);
        g.lineTo(W * 0.57, H * 0.36);
        g.lineTo(W * 0.57, H * 0.30);
        g.closePath();
        g.fill(); g.stroke();
      } else if (rid === 'lumbar_pelvis') {
        if (mode === 'seated') {
          // Chair + seated torso/thigh silhouette
          g.strokeStyle = 'rgba(56, 189, 248, 0.4)';
          g.beginPath();
          g.moveTo(W * 0.27, H * 0.20); g.lineTo(W * 0.29, H * 0.73); g.lineTo(W * 0.68, H * 0.73);
          g.moveTo(W * 0.46, H * 0.73); g.lineTo(W * 0.46, H * 0.93);
          g.stroke();
          g.strokeStyle = 'rgba(148, 163, 184, 0.48)';
          g.beginPath();
          g.moveTo(W * 0.40, H * 0.16);
          g.quadraticCurveTo(W * 0.29, H * 0.46, W * 0.39, H * 0.71);
          g.lineTo(W * 0.76, H * 0.72);
          g.lineTo(W * 0.77, H * 0.92);
          g.lineTo(W * 0.69, H * 0.92);
          g.lineTo(W * 0.68, H * 0.64);
          g.lineTo(W * 0.50, H * 0.62);
          g.quadraticCurveTo(W * 0.46, H * 0.42, W * 0.50, H * 0.18);
          g.closePath();
          g.fill(); g.stroke();
        } else {
          // Standing mid-torso to mid-thigh side curve
          g.beginPath();
          g.moveTo(W * 0.42, H * 0.14);
          g.quadraticCurveTo(W * 0.45, H * 0.39, W * 0.37, H * 0.52);
          g.quadraticCurveTo(W * 0.35, H * 0.64, W * 0.44, H * 0.90);
          g.lineTo(W * 0.57, H * 0.90);
          g.quadraticCurveTo(W * 0.61, H * 0.56, W * 0.60, H * 0.24);
          g.lineTo(W * 0.56, H * 0.14);
          g.closePath();
          g.fill(); g.stroke();
        }
      } else if (rid === 'desk_upper_limb') {
        // Torso + arm reaching to desk/mouse
        g.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        g.beginPath(); g.moveTo(W * 0.55, H * 0.52); g.lineTo(W * 0.93, H * 0.52); g.stroke();
        g.strokeStyle = 'rgba(148, 163, 184, 0.48)';
        g.beginPath();
        g.roundRect ? g.roundRect(W * 0.24, H * 0.18, W * 0.20, H * 0.66, 16) : g.rect(W * 0.24, H * 0.18, W * 0.20, H * 0.66);
        g.fill(); g.stroke();
      } else {
        // lower_limb_foot frontal legs
        if (mode === 'seated') {
          g.strokeStyle = 'rgba(56, 189, 248, 0.38)';
          g.strokeRect(W * 0.25, H * 0.48, W * 0.50, H * 0.06);
          g.strokeStyle = 'rgba(148, 163, 184, 0.48)';
        }
        const topY = mode === 'seated' ? H * 0.28 : H * 0.14;
        g.beginPath();
        g.moveTo(W * 0.32, topY); g.lineTo(W * 0.68, topY);
        g.lineTo(W * 0.65, H * 0.90); g.lineTo(W * 0.57, H * 0.90);
        g.lineTo(W * 0.54, H * 0.52); g.lineTo(W * 0.50, topY + H * 0.14);
        g.lineTo(W * 0.46, H * 0.52); g.lineTo(W * 0.43, H * 0.90);
        g.lineTo(W * 0.35, H * 0.90);
        g.closePath();
        g.fill(); g.stroke();
      }
      g.restore();
    }

    function draw() {
      if (typeof document === 'undefined') return;
      const canvas = document.getElementById('lp-canvas');
      if (!canvas || !canvas.getContext) return;
      const g = canvas.getContext('2d');
      const W = canvas.width, H = canvas.height;
      const dark = Boolean(state.lastCtx && state.lastCtx.isDarkActive && state.lastCtx.isDarkActive());

      g.clearRect(0, 0, W, H);
      g.fillStyle = dark ? '#0f172a' : '#f8fafc';
      g.fillRect(0, 0, W, H);

      // Clinical millimeter grid
      g.strokeStyle = dark ? 'rgba(148,163,184,0.12)' : 'rgba(100,116,139,0.13)';
      g.lineWidth = 1;
      for (let x = 0; x <= W; x += 36) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y <= H; y += 36) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

      if (state.photoDataUrl && !state.useDemo) {
        if (cachedPhotoUrl !== state.photoDataUrl) {
          cachedPhotoUrl = state.photoDataUrl;
          cachedPhotoImg = new Image();
          cachedPhotoImg.onload = function () {
            state.photoWidth = cachedPhotoImg.naturalWidth || W;
            state.photoHeight = cachedPhotoImg.naturalHeight || H;
            draw();
          };
          cachedPhotoImg.src = state.photoDataUrl;
        }
        if (cachedPhotoImg && cachedPhotoImg.complete && cachedPhotoImg.naturalWidth > 0) {
          const box = computePhotoDrawBox(cachedPhotoImg.naturalWidth, cachedPhotoImg.naturalHeight);
          g.drawImage(cachedPhotoImg, box.ox, box.oy, box.dw, box.dh);
        }
      } else {
        drawSilhouette(g, W, H, state.regionId, state.postureMode);
      }

      const pts = getActivePoints();
      const defs = getActivePointDefs();
      const rid = state.regionId;
      const mode = state.postureMode;

      // Reference dashed lines
      g.save();
      g.strokeStyle = '#06b6d4';
      g.lineWidth = 1.6;
      g.setLineDash([6, 4]);
      if (rid === 'cervical_shoulder' && pts.c7) {
        const cx = pts.c7.x * W, cy = pts.c7.y * H;
        g.beginPath(); g.moveTo(cx, 16); g.lineTo(cx, H - 16); g.stroke();
        g.beginPath(); g.moveTo(20, cy); g.lineTo(W - 20, cy); g.stroke();
      } else if (rid === 'shoulder_scapula' && pts.sternumMid && pts.lAcromion) {
        const mx = pts.sternumMid.x * W;
        const ay = ((pts.lAcromion.y + pts.rAcromion.y) / 2) * H;
        g.beginPath(); g.moveTo(mx, 14); g.lineTo(mx, H - 14); g.stroke();
        g.beginPath(); g.moveTo(18, ay); g.lineTo(W - 18, ay); g.stroke();
      } else if (rid === 'lumbar_pelvis') {
        if (mode === 'standing' && pts.psis) {
          const py = pts.psis.y * H;
          g.beginPath(); g.moveTo(24, py); g.lineTo(W - 24, py); g.stroke();
        } else if (mode === 'seated' && pts.shoulder && pts.hip) {
          g.beginPath(); g.moveTo(pts.shoulder.x * W, pts.shoulder.y * H); g.lineTo(pts.hip.x * W, pts.hip.y * H); g.stroke();
        }
      } else if (rid === 'desk_upper_limb' && pts.shoulder && pts.elbow) {
        const sx = pts.shoulder.x * W, ey = pts.elbow.y * H;
        g.beginPath(); g.moveTo(sx, 18); g.lineTo(sx, H - 18); g.stroke();
        g.beginPath(); g.moveTo(20, ey); g.lineTo(W - 20, ey); g.stroke();
      } else if (rid === 'lower_limb_foot' && pts.lHip && pts.lAnkle && pts.rHip && pts.rAnkle) {
        g.beginPath(); g.moveTo(pts.lHip.x * W, pts.lHip.y * H); g.lineTo(pts.lAnkle.x * W, pts.lAnkle.y * H); g.stroke();
        g.beginPath(); g.moveTo(pts.rHip.x * W, pts.rHip.y * H); g.lineTo(pts.rAnkle.x * W, pts.rAnkle.y * H); g.stroke();
      }
      g.restore();

      // Biomechanical skeleton segments
      g.save();
      g.strokeStyle = '#f97316';
      g.lineWidth = 2.6;
      const segPairs = rid === 'cervical_shoulder'
        ? [['ear', 'c7'], ['c7', 'acromion'], ['c7', 'thoracic']]
        : (rid === 'shoulder_scapula'
          ? [['lAcromion', 'rAcromion'], ['lNeck', 'lAcromion'], ['rNeck', 'rAcromion'], ['headMid', 'sternumMid']]
          : (rid === 'lumbar_pelvis'
            ? (mode === 'standing'
              ? [['psis', 'asis'], ['psis', 'lumbarL3'], ['asis', 'ribFront'], ['asis', 'thighMid']]
              : [['shoulder', 'lumbarL3'], ['lumbarL3', 'hip'], ['hip', 'knee']])
            : (rid === 'desk_upper_limb'
              ? [['trunkRef', 'shoulder'], ['shoulder', 'elbow'], ['elbow', 'wrist'], ['wrist', 'knuckle']]
              : [['lHip', 'lKnee'], ['lKnee', 'lAnkle'], ['rHip', 'rKnee'], ['rKnee', 'rAnkle'], ['lHip', 'rHip']])));
      segPairs.forEach(function (pr) {
        const a = pts[pr[0]], b = pts[pr[1]];
        if (!a || !b) return;
        g.beginPath();
        g.moveTo(a.x * W, a.y * H);
        g.lineTo(b.x * W, b.y * H);
        g.stroke();
      });
      g.restore();

      // Mode & region watermark pill on top-left
      g.save();
      const tagTxt = POSTURE_MODES[mode].shortLabel + ' · ' + REGIONS[rid].name;
      g.font = 'bold 12px sans-serif';
      const tw0 = g.measureText(tagTxt).width;
      g.fillStyle = 'rgba(15, 23, 42, 0.80)';
      g.fillRect(8, 8, tw0 + 14, 22);
      g.fillStyle = '#38bdf8';
      g.fillText(tagTxt, 15, 23);
      g.restore();

      // Draggable anatomical pins
      defs.forEach(function (d) {
        const p = pts[d.key];
        if (!p) return;
        const px = p.x * W, py = p.y * H;
        const active = state.activePointKey === d.key;
        g.beginPath();
        g.arc(px, py, active ? 9 : 7, 0, Math.PI * 2);
        g.fillStyle = active ? '#ef4444' : '#10b981';
        g.fill();
        g.lineWidth = 2.4;
        g.strokeStyle = '#ffffff';
        g.stroke();

        g.font = 'bold 11px sans-serif';
        const lbl = d.label;
        const tw = g.measureText(lbl).width;
        const lx = px + 11 + tw > W - 6 ? px - tw - 14 : px + 11;
        g.fillStyle = 'rgba(15, 23, 42, 0.82)';
        g.fillRect(lx - 3, py - 9, tw + 6, 17);
        g.fillStyle = '#ffffff';
        g.fillText(lbl, lx, py + 3);
      });
    }

    function syncLiveBadges() {
      if (typeof document === 'undefined') return;
      const box = document.getElementById('lp-live-metrics');
      if (!box) return;
      const diag = evaluateRegionalPosture();
      box.innerHTML = diag.metricsList.map(function (it) {
        const cls = it.status === 'severe' ? 'badge-danger' : (it.status === 'mild' ? 'badge-warning' : 'badge-success');
        return '<span class="badge ' + cls + ' tabular">' + esc(it.label) + ' ' + esc(it.valueText) + '</span>';
      }).join(' ');
    }

    function getNormPos(canvas, ev) {
      const rect = canvas.getBoundingClientRect();
      const cx = ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX;
      const cy = ev.touches && ev.touches[0] ? ev.touches[0].clientY : ev.clientY;
      return {
        x: clamp((cx - rect.left) / Math.max(1, rect.width), 0.04, 0.96),
        y: clamp((cy - rect.top) / Math.max(1, rect.height), 0.04, 0.96)
      };
    }

    function bind(ctx) {
      if (ctx) state.lastCtx = ctx;
      ensureValidActivePointKey();
      if (typeof document === 'undefined') return;
      const canvas = document.getElementById('lp-canvas');
      if (!canvas || canvas._lpBound) {
        draw();
        syncLiveBadges();
        return;
      }
      canvas._lpBound = true;

      const onStart = function (ev) {
        const pos = getNormPos(canvas, ev);
        const pts = getActivePoints();
        let nearest = null, minD = 0.095;
        Object.keys(pts).forEach(function (k) {
          const d = Math.hypot(pts[k].x - pos.x, pts[k].y - pos.y);
          if (d < minD) { minD = d; nearest = k; }
        });
        if (nearest) {
          draggingKey = nearest;
          state.activePointKey = nearest;
        } else if (state.activePointKey && pts[state.activePointKey]) {
          draggingKey = state.activePointKey;
          pts[draggingKey] = pos;
        }
        draw();
        syncLiveBadges();
      };

      const onMove = function (ev) {
        if (!draggingKey) return;
        if (ev.cancelable) ev.preventDefault();
        const pos = getNormPos(canvas, ev);
        const pts = getActivePoints();
        if (pts[draggingKey]) {
          pts[draggingKey] = pos;
          draw();
          syncLiveBadges();
        }
      };

      const onEnd = function () {
        if (!draggingKey) return;
        draggingKey = null;
        if (state.lastCtx && state.lastCtx.renderApp) {
          state.lastCtx.renderApp();
        }
      };

      canvas.addEventListener('mousedown', onStart);
      canvas.addEventListener('mousemove', onMove);
      canvas.addEventListener('touchstart', onStart, { passive: true });
      canvas.addEventListener('touchmove', onMove, { passive: false });
      if (!globalBound && typeof window !== 'undefined' && window.addEventListener) {
        globalBound = true;
        window.addEventListener('mouseup', onEnd);
        window.addEventListener('touchend', onEnd);
      }
      draw();
      syncLiveBadges();
    }

    return { draw: draw, bind: bind, syncLiveBadges: syncLiveBadges };
  })();

  // ==================================================================
  // UI Section HTML Renderer
  // ==================================================================
  function renderStepCardHtml(stepTitle, stepBadge, stepObj, exerciseMap) {
    if (!stepObj) return '';
    const ex = stepObj.exId && exerciseMap ? exerciseMap[stepObj.exId] : null;
    const sec = Number(stepObj.sec) || 40;
    return (
      '<div class="lp-step-card">' +
        '<div class="flex flex-wrap items-center justify-between gap-1">' +
          '<div class="fw-700 fs-13"><span class="badge badge-primary" style="margin-right:5px;">' + esc(stepBadge) + '</span>' + esc(stepObj.name) + '</div>' +
          '<div class="flex flex-wrap gap-1">' +
            '<button type="button" class="btn btn-xs btn-secondary" data-start-mobility-timer="' + sec + '" data-mobility-label="' + esc(stepObj.name) + '">⏱️ ' + sec + 's</button>' +
            (ex ? '<button type="button" class="btn btn-xs btn-primary" data-open-ex="' + esc(ex.id) + '">📖 教学</button>' : '') +
            (ex ? '<button type="button" class="btn btn-xs btn-secondary" data-vg-speak-id="' + esc(ex.id) + '">🎙️ 语音</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="fs-12 text-primary fw-600 mt-1">' + esc(stepTitle) + ' · ' + esc(stepObj.sets || '') + '</div>' +
        '<div class="fs-12 text-muted mt-1" style="line-height:1.55;">' + esc(stepObj.cue || '') + '</div>' +
        (stepObj.gymWarning ? '<div class="fs-12 mt-1 lp-gym-guard">🏋️ <strong>训练防代偿：</strong>' + esc(stepObj.gymWarning) + '</div>' : '') +
      '</div>'
    );
  }

  function renderLocalPostureSectionHtml(ctx) {
    const c = ctx || {};
    state.lastCtx = c;
    const appSt = ensureState(c.appState || {});
    ensureValidActivePointKey();

    const mode = state.postureMode;
    const reg = REGIONS[state.regionId] || REGIONS.cervical_shoulder;
    const ptDefs = getActivePointDefs();
    const diag = evaluateRegionalPosture();
    const scoreColor = diag.overallScore >= 85 ? 'var(--success)' : (diag.overallScore >= 68 ? 'var(--warning)' : 'var(--danger)');
    const hasVisionKey = Boolean(c.FoodPhotoAI && c.FoodPhotoAI.getConfig && c.FoodPhotoAI.getConfig().hasApiKey);
    const activeFacing = resolveFacingDirection(state.regionId, mode, getActivePoints(), state.facingPref, state.detectedFacing);
    const facingLabel = state.facingPref === 'auto'
      ? ('朝向:自动(' + (activeFacing === 'left' ? '朝左' : '朝右') + ')')
      : ('朝向:锁' + (state.facingPref === 'left' ? '左' : '右'));

    const allLogs = (appSt.localPostureLogs || []).slice().sort(function (a, b) {
      return Number(b.updatedAt || 0) - Number(a.updatedAt || 0);
    });
    const filteredLogs = allLogs.filter(function (item) {
      if (state.logFilter === 'standing') return item.postureMode === 'standing';
      if (state.logFilter === 'seated') return item.postureMode === 'seated';
      return true;
    });

    return (
      '<div class="card lp-workbench-card" id="local-posture-workbench">' +
        '<div class="card-header">' +
          '<div>' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<h3 class="card-title">📸 局部体态拍照判断与科学调整工作台（支持站姿 &amp; 坐姿）</h3>' +
              '<span class="badge badge-primary">局部免拍全身 · NASM-CES + 工位工学</span>' +
            '</div>' +
            '<p class="card-sub">拍局部即可精准测角分析：支持站立特写与办公桌真实坐姿，融合本地 MediaPipe 自动识点、解剖标点微调与 AI 视觉看图，输出四步康复动作与坐/站即时改造清单</p>' +
          '</div>' +
          '<div class="lp-score-pill tabular">' +
            '<span class="fs-12 text-muted">' + esc(diag.postureModeLabel) + '评分</span>' +
            '<strong style="font-size:18px;color:' + scoreColor + ';margin-left:6px;">' + diag.overallScore + '</strong><span class="fs-12 text-muted">/100</span>' +
          '</div>' +
        '</div>' +

        // Row 1: Standing vs Seated Mode Switch + 5 Regional Selector Pills
        '<div class="lp-mode-region-bar mb-3">' +
          '<div class="flex flex-wrap items-center gap-1 mb-2">' +
            '<span class="fs-12 fw-600 text-muted">① 拍摄姿态：</span>' +
            Object.keys(POSTURE_MODES).map(function (mk) {
              const pm = POSTURE_MODES[mk];
              const act = mode === mk;
              return '<button type="button" class="btn btn-sm ' + (act ? 'btn-primary' : 'btn-secondary') + '" data-lp-mode="' + mk + '">' + esc(pm.label) + '</button>';
            }).join('') +
            '<span class="fs-12 text-muted" style="margin-left:4px;">' + esc(POSTURE_MODES[mode].desc) + '</span>' +
          '</div>' +

          '<div class="flex flex-wrap items-center gap-1">' +
            '<span class="fs-12 fw-600 text-muted">② 局部部位：</span>' +
            REGION_ORDER.map(function (rid) {
              const r = REGIONS[rid];
              const act = state.regionId === rid;
              return '<button type="button" class="btn btn-xs ' + (act ? 'btn-primary' : 'btn-secondary') + '" data-lp-region="' + rid + '">' + r.icon + ' ' + esc(r.name) + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +

        // Main Split: Left Photo Capture & Regional Angle Canvas | Right Quantitative Metrics & Scientific Solution
        '<div class="split-layout">' +
          // Left Column: Photo Capture + Interactive Regional Canvas
          '<div class="lp-left-pane">' +
            '<div class="lp-shot-guide mb-2">' +
              '<div class="fw-600 fs-12">🎯 ' + esc(POSTURE_MODES[mode].shortLabel) + ' · ' + esc(reg.name) + ' 拍摄取景指引</div>' +
              '<div class="fs-12 text-muted mt-1" style="line-height:1.5;">' + esc(reg.shotGuide[mode]) + '</div>' +
            '</div>' +

            '<div class="flex flex-wrap items-center justify-between gap-1 mb-2">' +
              '<div class="flex flex-wrap gap-1">' +
                '<label class="btn btn-xs btn-primary" style="cursor:pointer;">📷 拍' + esc(POSTURE_MODES[mode].shortLabel) + '照 / 选照片<input id="input-lp-photo" type="file" accept="image/*" style="display:none;"/></label>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-lp-toggle-camera">' + (state.cameraOpen ? '✕ 收起镜头' : '⏱️ 倒计时自拍') + '</button>' +
                (!state.useDemo && state.photoDataUrl ? '<button type="button" class="btn btn-xs btn-secondary" id="btn-lp-auto-detect"' + (state.autoDetectStatus === 'loading' ? ' disabled' : '') + '>🤖 自动识点</button>' : '') +
              '</div>' +
              '<div class="flex flex-wrap gap-1">' +
                (reg.plane === 'side' ? '<button type="button" class="btn btn-xs btn-secondary" id="btn-lp-cycle-facing" title="切换侧面人物面朝方向">' + esc(facingLabel) + '</button>' : '') +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-lp-reset-demo">' + (state.useDemo ? '重置标点' : '切回示意图') + '</button>' +
              '</div>' +
            '</div>' +

            // Optional Inline Hands-Free Countdown Camera Viewfinder
            (state.cameraOpen
              ? '<div class="lp-camera-box mb-2">' +
                  '<div class="flex flex-wrap items-center justify-between gap-1 mb-1">' +
                    '<span class="fs-12 fw-600" id="lp-camera-count-badge">将手机架稳在侧面/桌面，点击快门后自然回到' + esc(POSTURE_MODES[mode].shortLabel) + '</span>' +
                    '<div class="flex flex-wrap gap-1">' +
                      [0, 3, 6].map(function (s) {
                        return '<button type="button" class="btn btn-xs ' + (state.cameraCountdownSec === s ? 'btn-primary' : 'btn-secondary') + '" data-lp-cam-sec="' + s + '">' + (s === 0 ? '即拍' : s + 's延时') + '</button>';
                      }).join('') +
                      '<button type="button" class="btn btn-xs btn-secondary" id="btn-lp-flip-camera">🔄 翻转镜头</button>' +
                    '</div>' +
                  '</div>' +
                  (state.cameraError
                    ? '<div class="fs-12" style="color:var(--warning);padding:8px;">' + esc(state.cameraError) + '</div>'
                    : '<div class="lp-video-wrap"><video id="lp-camera-video" autoplay playsinline muted class="' + (state.cameraFacing === 'user' ? 'is-mirrored' : '') + '"></video></div>' +
                      '<div class="flex justify-center mt-2"><button type="button" class="btn btn-sm btn-primary" id="btn-lp-shutter">📸 开始抓拍（' + (state.cameraCountdownSec ? state.cameraCountdownSec + '秒倒计时' : '立即拍摄') + '）</button></div>') +
                '</div>'
              : '') +

            (state.autoDetectMsg
              ? '<div class="fs-12 mb-2 lp-detect-banner">' + esc(state.autoDetectMsg) + '</div>'
              : '') +

            // Pin Selector Pills
            '<div class="flex flex-wrap items-center gap-1 mb-2">' +
              '<span class="fs-12 text-muted">微调骨点：</span>' +
              ptDefs.map(function (pt) {
                const act = state.activePointKey === pt.key;
                return '<button type="button" class="btn btn-xs ' + (act ? 'btn-danger' : 'btn-secondary') + '" data-lp-pt="' + pt.key + '" title="' + esc(pt.tip) + '">' + esc(pt.label) + '</button>';
              }).join('') +
            '</div>' +

            '<div class="lp-canvas-wrap">' +
              '<canvas id="lp-canvas" width="' + CANVAS_W + '" height="' + CANVAS_H + '" style="max-width:100%;height:auto;border-radius:8px;cursor:crosshair;touch-action:none;"></canvas>' +
            '</div>' +

            '<div class="mt-2 flex flex-wrap items-center gap-1" id="lp-live-metrics">' +
              diag.metricsList.map(function (it) {
                const cls = it.status === 'severe' ? 'badge-danger' : (it.status === 'mild' ? 'badge-warning' : 'badge-success');
                return '<span class="badge ' + cls + ' tabular">' + esc(it.label) + ' ' + esc(it.valueText) + '</span>';
              }).join(' ') +
            '</div>' +

            // Accompanying symptom / habit quick-tags
            '<div class="mt-2 pt-2" style="border-top:1px dashed var(--card-border);">' +
              '<div class="fs-12 text-muted mb-1">🩺 勾选伴随习惯/体感（辅助精准分诊与安全红线筛查）：</div>' +
              '<div class="flex flex-wrap gap-1">' +
                (reg.symptoms || []).map(function (s) {
                  const on = Boolean(state.symptoms[s.id]);
                  const cls = on ? (s.isRedFlag ? 'btn-danger' : 'btn-primary') : 'btn-secondary';
                  return '<button type="button" class="btn btn-xs ' + cls + '" data-lp-symptom="' + s.id + '">' + (on ? '✓ ' : '') + esc(s.label) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +

            // Cloud Vision AI Deep Critique Trigger
            '<div class="flex flex-wrap items-center gap-2 mt-3">' +
              '<button type="button" class="btn btn-sm btn-primary" id="btn-lp-ai-analyze"' + (state.aiLoading ? ' disabled' : '') + '>' +
                (state.aiLoading ? '🤖 AI 正在深度看图分析...' : '🤖 AI 视觉深度看图分析（照片体表+角度联合诊断）') +
              '</button>' +
              (!hasVisionKey ? '<button type="button" class="btn btn-xs btn-secondary" id="btn-lp-open-vision-cfg">⚙️ 配置视觉 AI Key</button>' : '') +
            '</div>' +
            (state.aiError ? '<div class="fs-12 mt-2 lp-error-box">' + esc(state.aiError) + '</div>' : '') +
            (state.aiReport
              ? '<div class="lp-ai-report-box mt-2">' +
                  '<div class="flex flex-wrap items-center justify-between gap-1 mb-1">' +
                    '<strong class="fs-13">🤖 AI 物理治疗师看图报告（' + esc(POSTURE_MODES[mode].shortLabel + '·' + reg.name) + '）</strong>' +
                    (state.aiModelLabel ? '<span class="badge badge-primary">' + esc(state.aiModelLabel) + '</span>' : '') +
                  '</div>' +
                  '<div class="fs-12" style="white-space:pre-wrap;line-height:1.65;">' + esc(state.aiReport) + '</div>' +
                '</div>'
              : '') +
          '</div>' +

          // Right Column: Quantitative Metrics Table + Scientific Corrective Prescription + Ergonomics
          '<div class="lp-right-pane space-y-3">' +
            // Quantitative Angle Breakdown
            '<div class="lp-metrics-card">' +
              '<div class="flex flex-wrap items-center justify-between gap-1 mb-2">' +
                '<div class="fw-700 fs-13">📐 局部量化生物力学指标（' + esc(POSTURE_MODES[mode].shortLabel) + '标准）</div>' +
                '<span class="badge ' + (diag.overallScore >= 85 ? 'badge-success' : (diag.overallScore >= 68 ? 'badge-warning' : 'badge-danger')) + '">' + esc(diag.grade) + '</span>' +
              '</div>' +
              '<div class="space-y-2">' +
                diag.metricsList.map(function (it) {
                  const stBadge = it.status === 'severe'
                    ? '<span class="badge badge-danger">显著偏移</span>'
                    : (it.status === 'mild' ? '<span class="badge badge-warning">轻度代偿</span>' : '<span class="badge badge-success">理想范围</span>');
                  return (
                    '<div class="lp-metric-row">' +
                      '<div class="flex flex-wrap items-center justify-between gap-1">' +
                        '<span class="fw-600 fs-13">' + esc(it.label) + '：<span class="tabular text-primary">' + esc(it.valueText) + '</span></span>' +
                        stBadge +
                      '</div>' +
                      '<div class="fs-12 text-muted mt-1">正常参考：' + esc(it.normalRange) + ' · ' + esc(it.loadNote) + '</div>' +
                    '</div>'
                  );
                }).join('') +
              '</div>' +
            '</div>' +

            // Red-Flag Triage Alerts
            (diag.redFlags.length
              ? diag.redFlags.map(function (rf) {
                  return '<div class="notice-banner warning" style="display:block;"><strong>⚠️ 临床安全红线提示（' + esc(rf.label) + '）：</strong>' + esc(rf.advice) + '</div>';
                }).join('')
              : '') +

            // Detailed Findings & Scientific Solutions
            (diag.findings.length === 0
              ? '<div class="lp-healthy-box fs-13">🎉 <strong>未检出明显局部力线异常：</strong>' + esc(diag.healthyAdvice) + '</div>'
              : diag.findings.map(function (f) {
                  return (
                    '<div class="lp-finding-card">' +
                      '<div class="flex flex-wrap items-center justify-between gap-1">' +
                        '<div class="fw-700 fs-14">' + esc(f.title) + '</div>' +
                        '<span class="badge ' + (f.level === 2 ? 'badge-danger' : 'badge-warning') + '">' + (f.level === 2 ? '中重度 · 优先干预' : '轻度倾向 · 及时纠正') + '</span>' +
                      '</div>' +
                      '<div class="fs-12 text-primary fw-600 mt-1">📊 照片依据：' + esc(f.evidence) + '</div>' +
                      '<div class="fs-12 text-muted mt-1" style="line-height:1.55;"><strong>🔬 生物力学机制：</strong>' + esc(f.mechanism) + '</div>' +

                      '<div class="grid grid-2 gap-2 mt-2">' +
                        '<div class="lp-muscle-box">' +
                          '<div class="fs-12 fw-700" style="color:var(--danger);">🔴 过紧/缩短肌群（需松解拉伸）</div>' +
                          '<div class="flex flex-wrap gap-1 mt-1">' +
                            f.tightMuscles.map(function (mName) { return '<span class="badge badge-danger">' + esc(mName) + '</span>'; }).join('') +
                          '</div>' +
                        '</div>' +
                        '<div class="lp-muscle-box">' +
                          '<div class="fs-12 fw-700" style="color:var(--success);">🟢 薄弱/抑制肌群（需激活强化）</div>' +
                          '<div class="flex flex-wrap gap-1 mt-1">' +
                            f.weakMuscles.map(function (mName) { return '<span class="badge badge-success">' + esc(mName) + '</span>'; }).join('') +
                          '</div>' +
                        '</div>' +
                      '</div>' +

                      '<div class="fw-700 fs-13 mt-3 mb-1">🩹 NASM-CES 四步科学矫正处方</div>' +
                      '<div class="space-y-2">' +
                        renderStepCardHtml('第1步 · 抑制松解', '① 松解', f.fourStepPlan.inhibit, c.EXERCISE_MAP) +
                        renderStepCardHtml('第2步 · 靶向拉长', '② 拉伸', f.fourStepPlan.lengthen, c.EXERCISE_MAP) +
                        renderStepCardHtml('第3步 · 深层激活', '③ 激活', f.fourStepPlan.activate, c.EXERCISE_MAP) +
                        renderStepCardHtml('第4步 · 动作整合', '④ 整合', f.fourStepPlan.integrate, c.EXERCISE_MAP) +
                      '</div>' +

                      '<div class="lp-ergo-box mt-3">' +
                        '<div class="fw-700 fs-13 mb-1">' + (mode === 'seated' ? '🪑 坐姿工位与人体工学即时调整清单' : '🧍 日常站姿与训练站位校准清单') + '</div>' +
                        '<ul class="lp-ergo-list fs-12">' +
                          (f.ergoFixes || []).map(function (line) { return '<li>' + esc(line) + '</li>'; }).join('') +
                        '</ul>' +
                      '</div>' +
                    '</div>'
                  );
                }).join('')) +

            // Linkage & Archive Bar
            '<div class="lp-actions-footer">' +
              '<div class="flex flex-wrap gap-1 mb-2">' +
                '<button type="button" class="btn btn-xs btn-primary" id="btn-lp-sync-warmup">+ 同步到练前热身</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-lp-sync-habits">+ 加入每日微习惯</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-lp-sync-global">⇄ 同步至下方全身8项自测</button>' +
              '</div>' +
              '<div class="flex flex-wrap items-end gap-2">' +
                '<div class="form-group" style="flex:1;min-width:160px;">' +
                  '<label class="form-label" for="lp-note-input">本次局部评估备注</label>' +
                  '<input id="lp-note-input" type="text" class="input" placeholder="如：工位垫高显示器前 / 矫正2周复拍..." value="' + esc(state.note) + '"/>' +
                '</div>' +
                '<button type="button" class="btn btn-sm btn-primary" id="btn-lp-save-log">💾 保存局部档案</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        // Regional Posture History Strip (Standing & Seated Comparison)
        (allLogs.length > 0
          ? '<div class="mt-3 pt-3" style="border-top:1px solid var(--card-border);">' +
              '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
                '<div class="flex flex-wrap items-center gap-1">' +
                  '<strong class="fs-13">🗂️ 局部体态对比档案（' + allLogs.length + ' 条）</strong>' +
                  ['all', 'standing', 'seated'].map(function (fk) {
                    const lbl = fk === 'all' ? '全部' : (fk === 'standing' ? '🧍 站姿' : '🪑 坐姿');
                    return '<button type="button" class="btn btn-xs ' + (state.logFilter === fk ? 'btn-primary' : 'btn-secondary') + '" data-lp-filter="' + fk + '">' + lbl + '</button>';
                  }).join('') +
                '</div>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-lp-export-csv">导出局部评估 CSV</button>' +
              '</div>' +
              (filteredLogs.length === 0
                ? '<div class="fs-12 text-muted" style="padding:10px;">该筛选姿态下暂无记录</div>'
                : '<div class="table-wrap"><table><thead><tr><th>日期</th><th>姿态/部位</th><th>评分</th><th>核心测角</th><th>检出问题</th><th>备注</th><th></th></tr></thead><tbody>' +
                    filteredLogs.slice(0, 12).map(function (lg) {
                      const sc = lg.score >= 85 ? 'var(--success)' : (lg.score >= 68 ? 'var(--warning)' : 'var(--danger)');
                      return '<tr>' +
                        '<td class="tabular fs-12">' + esc(lg.date || '') + '</td>' +
                        '<td class="fs-12"><span class="badge ' + (lg.postureMode === 'seated' ? 'badge-primary' : 'badge-success') + '">' + (lg.postureMode === 'seated' ? '坐姿' : '站姿') + '</span> ' + esc(lg.regionName || '') + '</td>' +
                        '<td class="tabular fw-700" style="color:' + sc + ';">' + (lg.score || 0) + '分</td>' +
                        '<td class="tabular fs-12">' + esc(lg.metricsSummary || '--') + '</td>' +
                        '<td class="fs-12">' + ((lg.findingTitles && lg.findingTitles.length) ? lg.findingTitles.map(function (t) { return '<span class="badge badge-warning" style="margin:1px;">' + esc(t.split('（')[0]) + '</span>'; }).join('') : '<span class="badge badge-success">中立良好</span>') + '</td>' +
                        '<td class="fs-12 text-muted">' + esc(lg.note || '') + '</td>' +
                        '<td><button type="button" class="btn btn-xs btn-danger" data-del-lp-log="' + esc(lg.id) + '">删</button></td>' +
                      '</tr>';
                    }).join('') +
                  '</tbody></table></div>') +
            '</div>'
          : '') +
      '</div>'
    );
  }

  // ==================================================================
  // Linkage Actions (Warmup, Micro-Habits, Global 8-Item Sync, Save/CSV)
  // ==================================================================
  function syncToWarmup(ctx) {
    const diag = evaluateRegionalPosture();
    if (!diag.findings.length) {
      if (ctx.showToast) ctx.showToast('当前局部体态处于正常范围，无需额外叠加矫正热身');
      return true;
    }
    const appSt = ctx.appState;
    const ids = Array.isArray(appSt.postureWarmupIds) ? appSt.postureWarmupIds.slice() : [];
    const custom = Array.isArray(appSt.postureWarmupCustom) ? appSt.postureWarmupCustom.slice() : [];
    let added = 0;

    diag.findings.forEach(function (f) {
      ['lengthen', 'activate', 'integrate'].forEach(function (stepKey) {
        const st = f.fourStepPlan[stepKey];
        if (!st) return;
        if (st.exId && ctx.EXERCISE_MAP && ctx.EXERCISE_MAP[st.exId]) {
          if (ids.indexOf(st.exId) === -1) { ids.push(st.exId); added += 1; }
        } else if (st.name && !custom.some(function (x) { return x.name === st.name; }) && custom.length < 10) {
          custom.push({ name: st.name, sec: st.sec || 40 });
          added += 1;
        }
      });
    });

    appSt.postureWarmupIds = ids;
    appSt.postureWarmupCustom = custom;
    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast('已将 ' + (added || ids.length) + ' 项局部矫正动作同步至「训练打卡 → 练前热身面板」！');
    return true;
  }

  function syncToHabits(ctx) {
    const diag = evaluateRegionalPosture();
    if (!diag.findings.length) {
      if (ctx.showToast) ctx.showToast('当前局部体态处于理想范围，暂无待加入微习惯');
      return true;
    }
    const appSt = ctx.appState;
    if (!Array.isArray(appSt.habitConfig)) appSt.habitConfig = [];
    const modeTag = diag.postureMode === 'seated' ? '坐姿矫正' : '站姿矫正';
    let added = 0;

    diag.findings.forEach(function (f) {
      const hid = 'hab_lp_' + diag.postureMode + '_' + f.id;
      const actName = (f.fourStepPlan.activate && f.fourStepPlan.activate.name.split('（')[0]) || f.title.split('（')[0];
      const hName = modeTag + '：' + actName + (diag.postureMode === 'seated' ? '（每45分钟释压）' : '');
      if (!appSt.habitConfig.some(function (h) { return h.id === hid; })) {
        appSt.habitConfig.push({
          id: hid,
          name: hName,
          slot: diag.postureMode === 'seated' ? 'anytime' : 'pre_workout',
          category: 'posture',
          source: 'local_posture'
        });
        added += 1;
      }
    });

    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast(added > 0 ? ('已新增 ' + added + ' 项局部体态微习惯（可在复盘与总览打卡）！') : '对应局部体态微习惯已在清单中');
    return true;
  }

  function syncToGlobalSelfChecks(ctx) {
    const diag = evaluateRegionalPosture();
    if (!ctx.uiState || !ctx.uiState.posture) return true;
    const sc = Object.assign({}, ctx.uiState.posture.selfChecks || {});
    let touched = 0;
    diag.findings.forEach(function (f) {
      if (f.linkedGlobalKey) {
        sc[f.linkedGlobalKey] = Math.max(Number(sc[f.linkedGlobalKey]) || 0, f.level);
        touched += 1;
      }
    });
    ctx.uiState.posture.selfChecks = sc;
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) {
      ctx.showToast(touched > 0
        ? '已将局部诊断等级同步至下方全身 8 项体态评估与六维图表！'
        : '当前局部无异常检出，未改动下方自测等级');
    }
    return true;
  }

  function saveRegionalLog(ctx) {
    const appSt = ensureState(ctx.appState);
    const diag = evaluateRegionalPosture();
    const noteEl = typeof document !== 'undefined' ? document.getElementById('lp-note-input') : null;
    const noteVal = ((noteEl && noteEl.value) || state.note || '').trim();
    const findingIds = diag.findings.map(function (f) { return f.id; });
    const linkedKeysSet = new Set();
    diag.findings.forEach(function (f) { if (f.linkedGlobalKey) linkedKeysSet.add(f.linkedGlobalKey); });
    const redFlagIds = diag.redFlags.map(function (r) { return r.id; });
    const subTypes = [];
    const dm = diag.metrics || {};
    if (diag.regionId === 'lower_limb_foot' && findingIds.indexOf('regional_lower_limb_align') !== -1) {
      if (dm.meanValgusDeg >= 5.5 || (dm.meanValgusDeg > -5.5 && !(dm.kneeAsymPct >= 4.5))) subTypes.push('x_valgus');
      if (dm.meanValgusDeg <= -5.5) subTypes.push('o_varus');
      if ((diag.postureMode === 'seated' && dm.kneeAsymPct >= 4.5) || dm.kneeAsymPct >= 4.0 || state.symptoms.cross_legs) subTypes.push('seated_asym');
    }
    if (findingIds.indexOf('regional_standing_apt') !== -1) subTypes.push('standing_apt');
    if (findingIds.indexOf('regional_standing_ppt') !== -1) subTypes.push('standing_ppt');
    if (findingIds.indexOf('regional_seated_slump') !== -1) subTypes.push('seated_slump');
    if (findingIds.indexOf('regional_seated_hyperarch') !== -1) subTypes.push('seated_hyperarch');
    if (findingIds.indexOf('regional_wrist_strain') !== -1) subTypes.push('wrist_strain');
    if (findingIds.indexOf('regional_mouse_shoulder') !== -1) subTypes.push('mouse_shoulder');
    if (findingIds.indexOf('regional_fhp') !== -1) subTypes.push('fhp');
    if (findingIds.indexOf('regional_rounded_thoracic') !== -1) subTypes.push('rounded_thoracic');
    if (findingIds.indexOf('regional_shoulder_asym') !== -1) subTypes.push('shoulder_asym');
    if (findingIds.indexOf('regional_shrug_scapula') !== -1) subTypes.push('shrug_scapula');

    const rec = {
      id: genId('lplog'),
      date: ctx.getLocalDateStr ? ctx.getLocalDateStr() : new Date().toISOString().slice(0, 10),
      updatedAt: Date.now(),
      postureMode: diag.postureMode,
      regionId: diag.regionId,
      regionName: diag.regionName,
      source: (!state.useDemo && state.photoDataUrl) ? 'photo' : 'canvas',
      score: diag.overallScore,
      grade: diag.grade,
      metricsSummary: diag.metricsList.map(function (m) { return m.label.split(' ')[0] + ' ' + m.valueText; }).join(' · '),
      findingIds: findingIds,
      linkedGlobalKeys: Array.from(linkedKeysSet),
      redFlagIds: redFlagIds,
      subTypes: subTypes,
      findingTitles: diag.findings.map(function (f) { return f.title; }),
      note: noteVal
    };
    appSt.localPostureLogs.push(rec);
    state.note = '';
    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast('局部体态评估（' + POSTURE_MODES[diag.postureMode].shortLabel + '·' + diag.regionName + ' ' + diag.overallScore + '分）已存入档案！');
    return true;
  }

  function exportRegionalCsv(ctx) {
    const logs = ((ctx.appState && ctx.appState.localPostureLogs) || []).slice().sort(function (a, b) {
      return String(a.date || '').localeCompare(String(b.date || ''));
    });
    if (!logs.length) {
      if (ctx.showToast) ctx.showToast('暂无局部体态评估记录可导出');
      return true;
    }
    const rows = ['日期,拍摄姿态,局部部位,局部评分,评级,核心测角数据,检出体态问题,备注'];
    logs.forEach(function (lg) {
      const q = function (s) { return '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'; };
      rows.push([
        lg.date || '',
        lg.postureMode === 'seated' ? '坐姿' : '站姿',
        q(lg.regionName || lg.regionId),
        lg.score || 0,
        q(lg.grade || ''),
        q(lg.metricsSummary || ''),
        q((lg.findingTitles || []).join('；') || '正常'),
        q(lg.note || '')
      ].join(','));
    });
    const fn = 'fitcraft-local-posture-' + (ctx.getLocalDateStr ? ctx.getLocalDateStr() : 'export') + '.csv';
    if (ctx.downloadTextFile) {
      ctx.downloadTextFile(fn, '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
    }
    if (ctx.showToast) ctx.showToast('已导出局部体态评估 CSV');
    return true;
  }

  // ==================================================================
  // Delegated Event Handlers (Click / Change / Input)
  // ==================================================================
  function handleClick(target, ctx) {
    if (!target || !ctx) return false;
    state.lastCtx = ctx;

    if (target.hasAttribute('data-lp-mode')) {
      const m = target.getAttribute('data-lp-mode');
      state.postureMode = m === 'standing' ? 'standing' : 'seated';
      ensureValidActivePointKey();
      state.aiReport = '';
      state.aiError = '';
      if (!state.useDemo && state.photoDataUrl) {
        runAutoLandmarkDetect(ctx, true);
      } else if (ctx.renderApp) {
        ctx.renderApp();
      }
      return true;
    }

    if (target.hasAttribute('data-lp-region')) {
      const rid = target.getAttribute('data-lp-region');
      if (REGIONS[rid]) {
        state.regionId = rid;
        ensureValidActivePointKey();
        state.aiReport = '';
        state.aiError = '';
        if (!state.useDemo && state.photoDataUrl) {
          runAutoLandmarkDetect(ctx, true);
        } else if (ctx.renderApp) {
          ctx.renderApp();
        }
      }
      return true;
    }

    if (target.hasAttribute('data-lp-pt')) {
      state.activePointKey = target.getAttribute('data-lp-pt') || '';
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }

    if (target.hasAttribute('data-lp-symptom')) {
      const sid = target.getAttribute('data-lp-symptom');
      if (sid) {
        if (state.symptoms[sid]) delete state.symptoms[sid];
        else state.symptoms[sid] = true;
        if (ctx.renderApp) ctx.renderApp();
      }
      return true;
    }

    if (target.hasAttribute('data-lp-filter')) {
      const fk = target.getAttribute('data-lp-filter');
      state.logFilter = (fk === 'standing' || fk === 'seated') ? fk : 'all';
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }

    if (target.hasAttribute('data-lp-cam-sec')) {
      state.cameraCountdownSec = clamp(Number(target.getAttribute('data-lp-cam-sec')) || 0, 0, 10);
      if (ctx.renderApp) {
        ctx.renderApp();
        if (cameraStream) {
          const vid = typeof document !== 'undefined' ? document.getElementById('lp-camera-video') : null;
          if (vid) {
            vid.srcObject = cameraStream;
            if (vid.play) { const p = vid.play(); if (p && p.catch) p.catch(function () {}); }
          }
        }
      }
      return true;
    }

    if (target.id === 'btn-lp-toggle-camera') {
      if (state.cameraOpen) {
        stopCamera();
        state.cameraOpen = false;
        if (ctx.renderApp) ctx.renderApp();
      } else {
        startCameraPreview(ctx);
      }
      return true;
    }

    if (target.id === 'btn-lp-flip-camera') {
      state.cameraFacing = state.cameraFacing === 'user' ? 'environment' : 'user';
      startCameraPreview(ctx);
      return true;
    }

    if (target.id === 'btn-lp-shutter') {
      triggerCameraShutter(ctx);
      return true;
    }

    if (target.id === 'btn-lp-auto-detect') {
      runAutoLandmarkDetect(ctx, false);
      return true;
    }

    if (target.id === 'btn-lp-cycle-facing') {
      state.facingPref = state.facingPref === 'auto' ? 'right' : (state.facingPref === 'right' ? 'left' : 'auto');
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }

    if (target.id === 'btn-lp-reset-demo') {
      state.useDemo = true;
      state.detectedFacing = '';
      state.autoDetectStatus = '';
      state.autoDetectMsg = '';
      state.aiReport = '';
      state.aiError = '';
      state.pointsBank[state.postureMode][state.regionId] = clonePoints(REGIONS[state.regionId].defaults[state.postureMode]);
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('已重置为' + POSTURE_MODES[state.postureMode].shortLabel + '「' + REGIONS[state.regionId].name + '」默认参考标点');
      return true;
    }

    if (target.id === 'btn-lp-ai-analyze') {
      runRegionalAiAnalysis(ctx);
      return true;
    }

    if (target.id === 'btn-lp-open-vision-cfg') {
      if (typeof ctx.openPhotoFoodModal === 'function') ctx.openPhotoFoodModal();
      return true;
    }

    if (target.id === 'btn-lp-sync-warmup') return syncToWarmup(ctx);
    if (target.id === 'btn-lp-sync-habits') return syncToHabits(ctx);
    if (target.id === 'btn-lp-sync-global') return syncToGlobalSelfChecks(ctx);
    if (target.id === 'btn-lp-save-log') return saveRegionalLog(ctx);
    if (target.id === 'btn-lp-export-csv') return exportRegionalCsv(ctx);

    if (target.hasAttribute('data-del-lp-log')) {
      const delId = target.getAttribute('data-del-lp-log');
      const list = (ctx.appState && ctx.appState.localPostureLogs) || [];
      const idx = list.findIndex(function (x) { return x.id === delId; });
      if (idx !== -1) {
        const removed = list.splice(idx, 1)[0];
        if (!ctx.appState.deletedIds || typeof ctx.appState.deletedIds !== 'object' || Array.isArray(ctx.appState.deletedIds)) {
          ctx.appState.deletedIds = {};
        }
        ctx.appState.deletedIds[delId] = Date.now();
        if (ctx.persistState) ctx.persistState();
        if (ctx.renderApp) ctx.renderApp();
        if (ctx.showToast) {
          ctx.showToast('已删除该条局部评估档案', {
            undoLabel: '撤销',
            onUndo: function () {
              if (ctx.appState.deletedIds && typeof ctx.appState.deletedIds === 'object') {
                delete ctx.appState.deletedIds[delId];
              }
              ctx.appState.localPostureLogs.splice(Math.min(idx, ctx.appState.localPostureLogs.length), 0, removed);
              if (ctx.persistState) ctx.persistState();
              if (ctx.renderApp) ctx.renderApp();
            }
          });
        }
      }
      return true;
    }

    return false;
  }

  function handleChange(target, ctx) {
    if (!target || !ctx) return false;
    state.lastCtx = ctx;
    if (target.id === 'input-lp-photo' && target.files && target.files[0]) {
      const file = target.files[0];
      target.value = '';
      if (ctx.FoodPhotoAI && typeof ctx.FoodPhotoAI.compressImageFile === 'function') {
        ctx.FoodPhotoAI.compressImageFile(file).then(function (imgData) {
          applyLoadedPhoto(imgData, ctx);
        }).catch(function (err) {
          if (ctx.showToast) ctx.showToast('照片读取失败：' + ((err && err.message) || '未知错误'));
        });
      }
      return true;
    }
    return false;
  }

  function handleInput(target, ctx) {
    if (!target) return false;
    if (ctx) state.lastCtx = ctx;
    if (target.id === 'lp-note-input') {
      state.note = target.value || '';
      return true;
    }
    return false;
  }

  function onLeaveTab() {
    if (state.cameraOpen || cameraTimerId || cameraStream) {
      stopCamera();
      state.cameraOpen = false;
    }
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) onLeaveTab();
    });
  }

  global.FitCraftLocalPosture = {
    VERSION: VERSION,
    POSTURE_MODES: POSTURE_MODES,
    REGIONS: REGIONS,
    REGION_ORDER: REGION_ORDER,
    ensureState: ensureState,
    getState: function () { return state; },
    resolveFacingDirection: resolveFacingDirection,
    computeRegionalMetrics: computeRegionalMetrics,
    mapPoseToRegionPoints: mapPoseToRegionPoints,
    evaluateRegionalPosture: evaluateRegionalPosture,
    applyLoadedPhoto: applyLoadedPhoto,
    runAutoLandmarkDetect: runAutoLandmarkDetect,
    runRegionalAiAnalysis: runRegionalAiAnalysis,
    stopCamera: stopCamera,
    onLeaveTab: onLeaveTab,
    renderLocalPostureSectionHtml: renderLocalPostureSectionHtml,
    bindCanvas: RegionalCanvas.bind,
    drawCanvas: RegionalCanvas.draw,
    handleClick: handleClick,
    handleChange: handleChange,
    handleInput: handleInput
  };
})(typeof window !== 'undefined' ? window : globalThis);
