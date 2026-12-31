/* FitCraft Module: Dual-Core AI Exercise Form Coach (v20261255)
   - Local Edge: MediaPipe Pose Landmarker (Lite) lazy-loaded from ./vendor/mediapipe/
     (never precached on initial load; cached permanently in fitcraft-ml-v1 for offline use)
   - Solo-Gym P0-P2: Gravity tilt de-rotation + 3D worldLandmarks + 45° oblique view,
     multi-lens wide zoom + blind-placement voice sonar + auto-lock start,
     multi-set standby loop + air salute gesture, numPoses=2 anti-passerby lock,
     equipment occlusion tolerance, solo prop-placement cards, and camera-free audio coach
   - Post-set local video replay analysis (no video upload; frame-by-frame skeleton & issue timeline)
   - Optional 3-keyframe AI critique (Top + Bottom + Worst Issue strip) reusing FitCraftPhotoAI key
*/
(function (global) {
  'use strict';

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
  const VOICE_GLOBAL_COOLDOWN_MS = 2200;
  const VOICE_ISSUE_COOLDOWN_MS = 4200;
  const KEYFRAME_W = 320;
  const KEYFRAME_H = 380;

  // MediaPipe 33-landmark indices
  const LM = {
    NOSE: 0,
    L_EAR: 7, R_EAR: 8,
    L_SH: 11, R_SH: 12,
    L_EL: 13, R_EL: 14,
    L_WR: 15, R_WR: 16,
    L_HIP: 23, R_HIP: 24,
    L_KN: 25, R_KN: 26,
    L_AN: 27, R_AN: 28,
    L_HEEL: 29, R_HEEL: 30,
    L_FOOT: 31, R_FOOT: 32
  };

  const POSE_EDGES = [
    [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
    [11, 23], [12, 24], [23, 24],
    [23, 25], [25, 27], [27, 29], [27, 31],
    [24, 26], [26, 28], [28, 30], [28, 32]
  ];

  // Biomechanics profiles mapped from FitCraft data/exercises.js IDs
  const EXERCISE_PROFILE_MAP = {
    // Squat
    barbell_back_squat: 'squat',
    goblet_squat: 'squat',
    bodyweight_squat: 'squat',
    barbell_front_squat: 'squat',
    hack_squat_machine: 'squat',
    leg_press: 'generic',
    // Hinge
    romanian_deadlift: 'hinge',
    db_romanian_deadlift: 'hinge',
    barbell_deadlift: 'hinge',
    single_leg_rdl: 'hinge',
    back_extension_45: 'hinge',
    // Push-up
    push_up: 'pushup',
    incline_push_up: 'pushup',
    scapular_push_up: 'plank',
    // Overhead Press
    ohp_barbell: 'ohp',
    db_shoulder_press: 'ohp',
    shoulder_press_machine: 'ohp',
    pike_push_up: 'generic',
    // Bicep Curl
    db_bicep_curl: 'curl',
    hammer_curl: 'curl',
    cable_bicep_curl: 'curl',
    ez_bar_curl: 'curl',
    seated_cable_bicep_curl: 'curl',
    // Lunge / Split Squat
    bulgarian_split_squat: 'lunge',
    reverse_lunge: 'lunge',
    // Isometric Plank
    plank_hold: 'plank',
    // Row / Vertical Pull
    barbell_row: 'row',
    single_arm_db_row: 'row',
    seated_cable_row: 'row',
    chest_supported_row_machine: 'row',
    single_arm_machine_row: 'row',
    flared_elbow_row: 'row',
    wall_supported_db_row: 'row',
    lat_pulldown: 'row',
    pull_up: 'row',
    band_pulldown: 'row',
    single_arm_cable_pulldown: 'row',
    neutral_grip_pulldown: 'row',
    underhand_lat_pulldown: 'row',
    // Glute Bridge / Hip Thrust
    glute_bridge: 'glute',
    // Lateral Raise
    db_lateral_raise: 'lat_raise',
    cable_lateral_raise: 'lat_raise',
    cable_y_lateral_raise: 'lat_raise',
    single_arm_db_lateral_raise: 'lat_raise',
    // Bench Press
    barbell_bench_press: 'bench',
    dumbbell_bench_press: 'bench',
    incline_dumbbell_press: 'bench',
    incline_barbell_press: 'bench'
  };

  const PROFILE_META = {
    squat: {
      label: '深蹲力学模型',
      viewHint: '推荐正侧面 45°–90° 全身入镜（看深度/前倾）；正面可测膝盖内扣',
      isHold: false,
      defaultView: 'auto',
      recommendedView: 'auto',
      primaryAngleLabel: '膝角',
      checksDesc: '下蹲深度 · 躯干前倾 · 膝盖内扣 · 离心速度'
    },
    hinge: {
      label: '硬拉/髋铰链模型',
      viewHint: '推荐正侧面 90° 全身入镜（注意：微幅圆腰建议配合 AI 三帧精评确认）',
      isHold: false,
      defaultView: 'side',
      recommendedView: 'side',
      primaryAngleLabel: '髋角',
      checksDesc: '髋铰链幅度 · 屈膝程度 · 顶峰防后仰 · 离心速度'
    },
    pushup: {
      label: '俯卧撑力学模型',
      viewHint: '推荐正侧面平放手机于地面高度，保证肩-髋-踝一条直线可见',
      isHold: false,
      defaultView: 'side',
      recommendedView: 'side',
      primaryAngleLabel: '肘角',
      checksDesc: '核心塌腰/撅臀 · 底部屈肘深度 · 推起锁定'
    },
    ohp: {
      label: '推举力学模型',
      viewHint: '推荐正面看腕肘对齐/高低肩，或侧面看仰腰借力',
      isHold: false,
      defaultView: 'auto',
      recommendedView: 'auto',
      primaryAngleLabel: '肘角',
      checksDesc: '顶峰推直 · 仰腰借力 · 腕肘垂直对齐'
    },
    curl: {
      label: '二头弯举力学模型',
      viewHint: '推荐正侧面半身以上入镜，看清肩-肘-腕-髋',
      isHold: false,
      defaultView: 'side',
      recommendedView: 'side',
      primaryAngleLabel: '肘角',
      checksDesc: '大臂贴身防前甩 · 躯干防后仰 · 顶峰收缩'
    },
    lunge: {
      label: '弓步/分腿蹲模型',
      viewHint: '推荐侧前方 45° 或正面全身入镜，前腿朝向镜头侧更清晰',
      isHold: false,
      defaultView: 'auto',
      recommendedView: 'auto',
      primaryAngleLabel: '前膝角',
      checksDesc: '下蹲深度 · 躯干前倾 · 前膝防内扣'
    },
    plank: {
      label: '平板支撑保持模型',
      viewHint: '推荐正侧面平放手机，肩-髋-踝全身入镜（自动计有效标准秒数）',
      isHold: true,
      defaultView: 'side',
      recommendedView: 'side',
      primaryAngleLabel: '体线角',
      checksDesc: '防塌腰 · 防撅臀 · 有效标准保持计时'
    },
    row: {
      label: '划船/下拉力学模型',
      viewHint: '推荐正侧面入镜，看清肩-肘-腕-髋与躯干稳定度',
      isHold: false,
      defaultView: 'side',
      recommendedView: 'side',
      primaryAngleLabel: '肘角',
      checksDesc: '防耸肩代偿 · 防后仰借力 · 拉到位收缩'
    },
    glute: {
      label: '臀桥/臀推力学模型',
      viewHint: '推荐正侧面平放地面，保证肩-髋-膝-踝全程入镜',
      isHold: false,
      defaultView: 'side',
      recommendedView: 'side',
      primaryAngleLabel: '髋角',
      checksDesc: '顶峰防腰椎反弓 · 脚距适中 · 顶峰锁定'
    },
    lat_raise: {
      label: '侧平举力学模型',
      viewHint: '推荐正面半身以上入镜，看清双肩、肘、腕高度对比',
      isHold: false,
      defaultView: 'front',
      recommendedView: 'front',
      primaryAngleLabel: '外展角',
      checksDesc: '防耸肩借力 · 防抬腕高于肘 · 防举过肩'
    },
    bench: {
      label: '卧推力学模型',
      viewHint: '推荐正侧面与胸口齐平拍摄（或正面/斜前方查肘外展）',
      isHold: false,
      defaultView: 'side',
      recommendedView: 'side',
      primaryAngleLabel: '肘角',
      checksDesc: '腕肘垂直对齐 · 防大臂过度外展 · 下放深度'
    },
    generic: {
      label: '通用骨架 + AI 三帧精评',
      viewHint: '该动作单摄易受器械/身体遮挡，实时仅提供骨架与辅助线，推荐练完点「AI 三帧精评」查看细节',
      isHold: false,
      defaultView: 'auto',
      recommendedView: 'auto',
      primaryAngleLabel: '主关节角',
      checksDesc: '实时骨架辅助线 + 动作易错点清单 + AI 三帧精评'
    }
  };

  // Solo tripod-free prop placement guide (P1-3) for all 12 profiles
  const SOLO_PLACEMENT_GUIDE = {
    squat: { prop: '靠水壶 / 2.5kg杠铃片', distance: '距身 1.5–2m', angle: '斜前 45° 仰拍', tip: '脚踝若被保护杠挡住，会自动启用髋膝容错追踪' },
    hinge: { prop: '靠哑铃 / 水壶', distance: '距身 1.8m', angle: '正侧或斜前 45°', tip: '手机略仰拍露出髋膝肩；微幅圆腰可练后看 AI 三帧' },
    pushup: { prop: '平放地面靠水壶/墙边', distance: '距身 1.5m', angle: '正侧面低机位', tip: '保持肩-髋-踝整条直线完整入镜' },
    ohp: { prop: '靠水壶 / 器械凳', distance: '距身 1.5m', angle: '斜前 45° 或正面', tip: '预留头顶上方空间，防杠铃/手腕顶出画面' },
    curl: { prop: '靠水壶 / 哑铃架', distance: '距身 1.2–1.5m', angle: '侧面或斜前 45°', tip: '上半身肩-肘-腕-髋入镜即可，无需拍到脚踝' },
    lunge: { prop: '靠水壶 / 杠铃片', distance: '距身 1.6m', angle: '前腿侧 45°', tip: '前腿朝向镜头侧识别最稳，遮挡脚踝自动容错' },
    plank: { prop: '平靠地板水壶', distance: '距身 1.6m', angle: '正侧面地面高度', tip: '手机摆正，系统自动计标准体线有效秒数' },
    row: { prop: '靠哑铃凳 / 器械底座', distance: '距身 1.5m', angle: '侧面或斜前 45°', tip: '只需拍到耳-肩-肘-腕-髋，忽略下半身遮挡' },
    glute: { prop: '平放地面靠水壶', distance: '距身 1.5m', angle: '正侧面地面高度', tip: '露出肩-髋-膝即可监控反弓与顶峰锁定' },
    lat_raise: { prop: '靠水壶 / 器械边', distance: '距身 1.5m', angle: '正面平视', tip: '左右留白方便双臂平举完整入镜' },
    bench: { prop: '靠邻凳 / 地板水壶', distance: '距身 1.3–1.6m', angle: '侧面齐胸或斜前 45°', tip: '确保肩-肘-腕垂直关系在画面中央' },
    generic: { prop: '靠水壶 / 磁吸贴立柱', distance: '距身 1.5m', angle: '斜前 45° 万能机位', tip: '若机位太窄，可切「视频回放」或「免相机伴练」' }
  };

  // Closed-loop earphone voice dictionary: explicit fault+fix + confirmation when resolved
  const ISSUE_VOICE_MAP = {
    knee_valgus: { fix: '膝盖内扣了，顺着脚尖方向往外顶开', resolved: '对了！膝盖已经打开对准脚尖，姿态标准', shortFix: '膝外顶', shortResolved: '膝正' },
    squat_lean: { fix: '上身前倾过多，挺胸抬头、收紧腹部', resolved: '很好！上身已经立稳，前倾角度标准', shortFix: '挺胸收腹', shortResolved: '躯干稳' },
    hinge_too_squat: { fix: '屈膝太多了，小腿立直、屁股往后推', resolved: '对了！髋铰链轨迹标准，继续保持', shortFix: '屁股后推', shortResolved: '髋铰链好' },
    hinge_hyperext: { fix: '起身别往后仰腰，夹紧臀部站直就行', resolved: '很好！顶峰立直不后仰，动作标准', shortFix: '别后仰', shortResolved: '站直好' },
    pushup_sag: { fix: '塌腰了，立刻收紧腹部和臀部，把髋抬平', resolved: '对了！腰髋已经抬平，核心稳住，动作标准', shortFix: '收腹抬髋', shortResolved: '体线平' },
    pushup_pike: { fix: '屁股翘高了，把髋部往下压平', resolved: '很好！身体已经拉直成平板，动作标准', shortFix: '压低屁股', shortResolved: '体线平' },
    ohp_leanback: { fix: '后仰借力了，收紧腹部夹臀、躯干立直', resolved: '对了！核心稳住没仰腰，推举姿态标准', shortFix: '收腹别仰', shortResolved: '核心稳' },
    ohp_wrist_stack: { fix: '小臂歪了，把手腕垂直对准手肘正上方', resolved: '很好！腕肘已经垂直对齐，继续推举', shortFix: '腕肘对齐', shortResolved: '对齐好' },
    ohp_uneven_sh: { fix: '肩膀一高一低，双肩放平同步上推', resolved: '对了！双肩已经水平对称，很好', shortFix: '双肩放平', shortResolved: '肩平' },
    curl_elbow_swing: { fix: '大臂往前甩了，手肘夹紧贴住身体两侧', resolved: '很好！大臂已经贴稳体侧，发力很孤立', shortFix: '夹紧手肘', shortResolved: '肘稳' },
    curl_body_swing: { fix: '身体在晃动借力，核心绷紧站稳别后仰', resolved: '对了！躯干已经站稳不借力，动作标准', shortFix: '别晃身体', shortResolved: '站稳好' },
    lunge_lean: { fix: '上身往前趴了，挺胸收腹把躯干立稳', resolved: '很好！躯干已经立稳，姿态正确', shortFix: '挺胸立稳', shortResolved: '躯干稳' },
    lunge_valgus: { fix: '前膝往里扣了，膝盖往外对准脚尖方向', resolved: '对了！前膝已经对准脚尖，姿态标准', shortFix: '前膝外顶', shortResolved: '膝正' },
    plank_sag: { fix: '塌腰了，收紧腹部夹紧臀部，把腰髋抬平', resolved: '对了！腰髋已经抬平，体线标准，保持住', shortFix: '收腹抬髋', shortResolved: '体线平' },
    plank_pike: { fix: '屁股翘高了，把髋部往下压平成一条直线', resolved: '很好！髋部已经放平，体线标准，保持住', shortFix: '压低屁股', shortResolved: '体线平' },
    row_shrug: { fix: '耸肩代偿了，把肩膀往下沉远离耳朵，用背阔肌往后拉', resolved: '对了！肩膀已下沉，背部发力更集中', shortFix: '沉肩后拉', shortResolved: '沉肩好' },
    row_swing: { fix: '身体后仰借力了，收紧核心稳住躯干再拉', resolved: '很好！躯干稳住不后仰，发力干净', shortFix: '别后仰借力', shortResolved: '躯干稳' },
    glute_hyperext: { fix: '顶峰腰椎反弓了，收紧腹部肋骨下沉，夹臀推平即止', resolved: '对了！髋部推平不反弓，臀部收紧很好', shortFix: '别顶腰反弓', shortResolved: '臀顶平' },
    glute_foot_close: { fix: '脚跟离臀部太近，往前挪半脚掌让小腿接近垂直', resolved: '很好！脚距更合理，臀部主导发力', shortFix: '脚往前挪', shortResolved: '脚距好' },
    lat_shrug: { fix: '耸肩借力了，双肩主动下沉再向两侧平举', resolved: '对了！双肩已下沉，侧束孤立很好', shortFix: '沉肩侧举', shortResolved: '沉肩好' },
    lat_wrist_high: { fix: '手腕高于手肘了，让肘部领起带动哑铃外展', resolved: '很好！肘部领起姿态标准', shortFix: '手肘领起', shortResolved: '肘领好' },
    lat_over_raise: { fix: '抬得过高超过肩了，举到与肩同高控制下放', resolved: '对了！高度控制在肩平，张力更稳', shortFix: '别过肩高', shortResolved: '高度好' },
    bench_wrist_drift: { fix: '小臂没垂直地面，把手腕垂直对准手肘上方再推', resolved: '很好！腕肘垂直对齐，推举传导稳定', shortFix: '腕肘垂直', shortResolved: '对齐好' },
    bench_elbow_flare: { fix: '大臂过度外展易伤肩，手肘稍微内收约四十五度到六十度', resolved: '对了！肘角已收稳护肩，胸肌发力更顺', shortFix: '手肘微收', shortResolved: '肘角稳' },
    rep_depth: { fix: '刚才动作幅度偏浅，下一次再做完整一点', resolved: '纠正到位！这次动作幅度完全达标', shortFix: '幅度再深', shortResolved: '幅度好' },
    rep_tempo: { fix: '下放太快了，下一次慢一点，用两秒控制下放', resolved: '纠正到位！这次下放控制很稳', shortFix: '慢点下放', shortResolved: '节奏稳' }
  };

  function getIssueFixVoice(code, fallback, style) {
    const entry = ISSUE_VOICE_MAP[code];
    if (entry) {
      if (style === 'concise' && entry.shortFix) return entry.shortFix;
      return entry.fix;
    }
    return fallback || '';
  }

  function getIssueResolvedVoice(code, style) {
    const entry = ISSUE_VOICE_MAP[code];
    if (entry) {
      if (style === 'concise' && entry.shortResolved) return entry.shortResolved;
      return entry.resolved;
    }
    return style === 'concise' ? '已纠正' : '对了！动作已经纠正标准，继续保持';
  }

  function round1(v) { return Math.round((Number(v) || 0) * 10) / 10; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function resolveProfile(exerciseId, exObj) {
    const id = String(exerciseId || '');
    if (EXERCISE_PROFILE_MAP[id]) return EXERCISE_PROFILE_MAP[id];
    const pat = (exObj && exObj.pattern) || '';
    if (pat === 'squat' && (!exObj || exObj.equipment !== 'machine')) return 'squat';
    if (pat === 'lunge') return 'lunge';
    if (pat === 'hinge' && /deadlift|rdl|硬拉|挺身/i.test(id + ' ' + ((exObj && exObj.name) || ''))) return 'hinge';
    if ((!exObj || exObj.muscle !== 'warmup') && /glute_bridge|hip_thrust|臀桥|臀推/i.test(id + ' ' + ((exObj && exObj.name) || ''))) return 'glute';
    if (/lateral_raise|侧平举/i.test(id + ' ' + ((exObj && exObj.name) || ''))) return 'lat_raise';
    return 'generic';
  }

  // ==================================================================
  // 1. Pure Biomechanics Geometry & Smoothing (Node Unit-Testable)
  // ==================================================================
  function visOk(pt, thr) {
    if (!pt) return false;
    const minV = thr !== undefined ? thr : 0.45;
    if (pt.visibility === undefined || pt.visibility === null) return true;
    return Number(pt.visibility) >= minV;
  }

  function calcAngleDeg(a, b, c) {
    if (!a || !b || !c) return null;
    const bax = a.x - b.x, bay = a.y - b.y;
    const bcx = c.x - b.x, bcy = c.y - b.y;
    const mag1 = Math.hypot(bax, bay);
    const mag2 = Math.hypot(bcx, bcy);
    if (mag1 < 1e-5 || mag2 < 1e-5) return null;
    const cosA = clamp((bax * bcx + bay * bcy) / (mag1 * mag2), -1, 1);
    return Math.round((Math.acos(cosA) * 180 / Math.PI) * 10) / 10;
  }

  function calcAngle3DDeg(a, b, c) {
    if (!a || !b || !c) return null;
    const az = Number(a.z) || 0, bz = Number(b.z) || 0, cz = Number(c.z) || 0;
    const bax = a.x - b.x, bay = a.y - b.y, baz = az - bz;
    const bcx = c.x - b.x, bcy = c.y - b.y, bcz = cz - bz;
    const mag1 = Math.hypot(bax, bay, baz);
    const mag2 = Math.hypot(bcx, bcy, bcz);
    if (mag1 < 1e-5 || mag2 < 1e-5) return null;
    const cosA = clamp((bax * bcx + bay * bcy + baz * bcz) / (mag1 * mag2), -1, 1);
    return Math.round((Math.acos(cosA) * 180 / Math.PI) * 10) / 10;
  }

  function calcVerticalTiltDeg(top, bottom, pitchUpDeg) {
    if (!top || !bottom) return null;
    const dx = Math.abs(top.x - bottom.x);
    const dy = Math.abs(top.y - bottom.y);
    if (dx < 1e-5 && dy < 1e-5) return 0;
    let adjDy = dy;
    if (typeof pitchUpDeg === 'number' && isFinite(pitchUpDeg) && pitchUpDeg > 0) {
      const cosP = Math.cos(clamp(pitchUpDeg, 0, 35) * Math.PI / 180);
      adjDy = dy / Math.max(0.75, cosP);
    }
    return Math.round((Math.atan2(dx, Math.max(adjDy, 1e-5)) * 180 / Math.PI) * 10) / 10;
  }

  function computeTiltFromGravity(ax, ay, az, facingMode, screenAngle) {
    if (!isFinite(ax) || !isFinite(ay) || !isFinite(az)) return null;
    if (Math.hypot(ax, ay, az) < 2) return null;
    const ang = ((Math.round((Number(screenAngle) || 0) / 90) * 90) % 360 + 360) % 360;
    let rx = ax, ry = ay;
    if (ang === 90) { rx = -ay; ry = ax; }
    else if (ang === 180) { rx = -ax; ry = -ay; }
    else if (ang === 270) { rx = ay; ry = -ax; }
    const sign = ry >= 0 ? 1 : -1;
    const signedX = -sign * rx;
    const signedZ = sign * az;
    const rollDeg = round1(clamp(Math.atan2(signedX, Math.max(0.5, Math.abs(ry))) * 180 / Math.PI, -45, 45));
    const planar = Math.max(0.5, Math.hypot(rx, ry));
    const rawPitch = Math.atan2(facingMode === 'user' ? signedZ : -signedZ, planar) * 180 / Math.PI;
    const pitchUpDeg = round1(clamp(rawPitch, -45, 60));
    return { rollDeg: rollDeg, pitchUpDeg: pitchUpDeg };
  }

  function computeTiltFromOrientation(beta, gamma, facingMode) {
    if (!isFinite(beta) || !isFinite(gamma)) return null;
    const pitchUpDeg = round1(clamp(facingMode === 'user' ? (90 - beta) : (beta - 90), -45, 60));
    // Avoid gimbal lock on DeviceOrientationEvent.gamma when phone stands nearly vertical (beta ≈ 90°)
    const rollDeg = Math.abs(beta - 90) > 10 ? round1(clamp(facingMode === 'user' ? -gamma : gamma, -45, 45)) : 0;
    return { rollDeg: rollDeg, pitchUpDeg: pitchUpDeg };
  }

  function derotateLandmarksForRoll(lms, rollDeg, facingMode, aspect) {
    if (!Array.isArray(lms) || !isFinite(rollDeg) || Math.abs(rollDeg) < 1.5) return lms;
    const clamped = clamp(rollDeg, -25, 25);
    const effDeg = facingMode === 'user' ? -clamped : clamped;
    const rad = effDeg * Math.PI / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);
    const lHip = lms[LM.L_HIP], rHip = lms[LM.R_HIP];
    let cx = 0.5 * (typeof aspect === 'number' && isFinite(aspect) && aspect > 0.2 && aspect < 5 ? aspect : 1);
    let cy = 0.5;
    if (lHip && rHip && visOk(lHip, 0.25) && visOk(rHip, 0.25)) {
      cx = (lHip.x + rHip.x) / 2;
      cy = (lHip.y + rHip.y) / 2;
    } else if (lHip && visOk(lHip, 0.25)) {
      cx = lHip.x; cy = lHip.y;
    } else if (rHip && visOk(rHip, 0.25)) {
      cx = rHip.x; cy = rHip.y;
    }
    return lms.map(function (pt) {
      if (!pt) return pt;
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      return {
        x: cx + dx * cosR - dy * sinR,
        y: cy + dx * sinR + dy * cosR,
        z: pt.z || 0,
        visibility: pt.visibility
      };
    });
  }

  function smoothLandmarks(prev, next, alpha) {
    if (!Array.isArray(next) || next.length === 0) return null;
    const a = clamp(Number(alpha) || 0.45, 0.1, 1);
    if (!Array.isArray(prev) || prev.length !== next.length) {
      return next.map(function (p) { return { x: p.x, y: p.y, z: p.z || 0, visibility: p.visibility !== undefined ? p.visibility : 1 }; });
    }
    return next.map(function (p, i) {
      const q = prev[i];
      if (!q) return { x: p.x, y: p.y, z: p.z || 0, visibility: p.visibility !== undefined ? p.visibility : 1 };
      return {
        x: q.x + (p.x - q.x) * a,
        y: q.y + (p.y - q.y) * a,
        z: (q.z || 0) + ((p.z || 0) - (q.z || 0)) * a,
        visibility: p.visibility !== undefined ? p.visibility : 1
      };
    });
  }

  function pickBestSide(lms) {
    const lKeys = [LM.L_SH, LM.L_EL, LM.L_WR, LM.L_HIP, LM.L_KN, LM.L_AN];
    const rKeys = [LM.R_SH, LM.R_EL, LM.R_WR, LM.R_HIP, LM.R_KN, LM.R_AN];
    const scoreSide = function (arr) {
      let s = 0;
      for (let i = 0; i < arr.length; i++) {
        const pt = lms[arr[i]];
        s += pt ? (pt.visibility !== undefined ? Number(pt.visibility) : 1) : 0;
      }
      return s;
    };
    const isLeft = scoreSide(lKeys) >= scoreSide(rKeys);
    return isLeft
      ? { side: 'L', shIdx: LM.L_SH, elIdx: LM.L_EL, wrIdx: LM.L_WR, hipIdx: LM.L_HIP, knIdx: LM.L_KN, anIdx: LM.L_AN, sh: lms[LM.L_SH], el: lms[LM.L_EL], wr: lms[LM.L_WR], hip: lms[LM.L_HIP], kn: lms[LM.L_KN], an: lms[LM.L_AN], foot: lms[LM.L_FOOT] }
      : { side: 'R', shIdx: LM.R_SH, elIdx: LM.R_EL, wrIdx: LM.R_WR, hipIdx: LM.R_HIP, knIdx: LM.R_KN, anIdx: LM.R_AN, sh: lms[LM.R_SH], el: lms[LM.R_EL], wr: lms[LM.R_WR], hip: lms[LM.R_HIP], kn: lms[LM.R_KN], an: lms[LM.R_AN], foot: lms[LM.R_FOOT] };
  }

  function getShoulderTorsoRatio(lms) {
    const lSh = lms && lms[LM.L_SH], rSh = lms && lms[LM.R_SH];
    const lHip = lms && lms[LM.L_HIP], rHip = lms && lms[LM.R_HIP];
    if (!lSh || !rSh || !lHip || !rHip) return null;
    const shWidth = Math.hypot(lSh.x - rSh.x, lSh.y - rSh.y);
    const torsoLen = Math.hypot(((lSh.x + rSh.x) / 2) - ((lHip.x + rHip.x) / 2), ((lSh.y + rSh.y) / 2) - ((lHip.y + rHip.y) / 2));
    if (torsoLen < 0.05) return 1.0;
    return shWidth / torsoLen;
  }

  function isObliqueRatio(lms) {
    const ratio = getShoulderTorsoRatio(lms);
    return ratio !== null && ratio >= 0.34 && ratio <= 0.68;
  }

  function detectViewMode(lms, preferredView) {
    if (preferredView === 'front' || preferredView === 'side' || preferredView === 'oblique') return preferredView;
    const ratio = getShoulderTorsoRatio(lms);
    if (ratio === null) return 'side';
    return ratio >= 0.56 ? 'front' : 'side';
  }

  function makeIssue(code, severity, voice, text, joints) {
    return { code: code, severity: severity, voice: voice, text: text, joints: joints || [] };
  }

  function scaleLandmarksForAspect(lms, aspect) {
    if (!Array.isArray(lms)) return lms;
    if (typeof aspect !== 'number' || !isFinite(aspect) || aspect <= 0.2 || aspect >= 5 || Math.abs(aspect - 1) <= 0.01) {
      return lms;
    }
    return lms.map(function (pt) {
      if (!pt) return pt;
      return { x: pt.x * aspect, y: pt.y, z: pt.z || 0, visibility: pt.visibility };
    });
  }

  // Evaluate single frame for any profile; returns { view, primaryAngle, secondaryLabel, secondaryVal, issues, score, metrics, badJoints, used3D, partialOcclusion }
  function evaluatePoseFrame(profile, rawLms, opts) {
    const o = opts || {};
    if (!Array.isArray(rawLms) || rawLms.length < 29) {
      return { valid: false, view: 'side', primaryAngle: null, issues: [], score: 100, metrics: {}, badJoints: [], used3D: false, partialOcclusion: '' };
    }
    const scaledLms = scaleLandmarksForAspect(rawLms, o.aspect);
    const lms = derotateLandmarksForRoll(scaledLms, o.rollDeg, o.facingMode, o.aspect);
    const view = detectViewMode(lms, o.viewMode || 'auto');
    const shRatio = getShoulderTorsoRatio(lms) || 0;
    const wLms = (Array.isArray(o.worldLandmarks) && o.worldLandmarks.length >= 29) ? o.worldLandmarks : null;
    const pitchUp = (typeof o.pitchUpDeg === 'number' && isFinite(o.pitchUpDeg)) ? o.pitchUpDeg : 0;
    const occTol = o.occlusionTolerant !== false;
    let used3D = false;

    function jointAngle(idxA, idxB, idxC) {
      if (wLms && visOk(lms[idxA], 0.35) && visOk(lms[idxB], 0.35) && visOk(lms[idxC], 0.35)) {
        const a3 = calcAngle3DDeg(wLms[idxA], wLms[idxB], wLms[idxC]);
        if (a3 !== null) {
          used3D = true;
          return a3;
        }
      }
      return calcAngleDeg(lms[idxA], lms[idxB], lms[idxC]);
    }

    const s = pickBestSide(lms);
    const issues = [];
    const metrics = {};
    let primaryAngle = null;
    let secondaryLabel = '';
    let secondaryVal = '';
    let valid = true;

    const lSh = lms[LM.L_SH], rSh = lms[LM.R_SH];
    const lEl = lms[LM.L_EL], rEl = lms[LM.R_EL];
    const lWr = lms[LM.L_WR], rWr = lms[LM.R_WR];
    const lHip = lms[LM.L_HIP], rHip = lms[LM.R_HIP];
    const lKn = lms[LM.L_KN], rKn = lms[LM.R_KN];
    const lAn = lms[LM.L_AN], rAn = lms[LM.R_AN];

    if (profile === 'squat') {
      const hasAn = visOk(s.an, 0.35);
      let kneeAng = hasAn ? jointAngle(s.hipIdx, s.knIdx, s.anIdx) : null;
      const torsoTilt = calcVerticalTiltDeg(s.sh, s.hip, pitchUp);
      if (!hasAn && occTol && visOk(s.hip) && visOk(s.kn)) {
        const tLen = visOk(s.sh) ? Math.max(0.12, Math.hypot(s.sh.x - s.hip.x, s.sh.y - s.hip.y)) : 0.25;
        const virtualAn = { x: s.kn.x, y: s.kn.y + tLen * 0.85, z: s.kn.z || 0, visibility: 0.8 };
        kneeAng = calcAngleDeg(s.hip, s.kn, virtualAn);
        metrics.partialOcclusion = 'ankle_occluded';
        secondaryLabel = '容错模式';
        secondaryVal = '髋膝追踪';
        valid = true;
      } else {
        if (!visOk(s.hip) || !visOk(s.kn) || !visOk(s.an)) valid = false;
        if (torsoTilt !== null) { secondaryLabel = '躯干前倾'; secondaryVal = torsoTilt + '°'; }
      }
      primaryAngle = kneeAng;
      metrics.kneeAngle = kneeAng;
      metrics.torsoTilt = torsoTilt;

      if ((view === 'front' || (view === 'oblique' && shRatio >= 0.42)) && visOk(lKn) && visOk(rKn) && visOk(lAn) && visOk(rAn)) {
        const knW = Math.abs(lKn.x - rKn.x);
        const anW = Math.max(0.04, Math.abs(lAn.x - rAn.x));
        const ratio = knW / anW;
        metrics.kneeAnkleRatio = round1(ratio);
        if (!metrics.partialOcclusion) {
          secondaryLabel = '膝踝比';
          secondaryVal = round1(ratio);
        }
        if (kneeAng !== null && kneeAng < 142 && ratio < 0.78) {
          issues.push(makeIssue('knee_valgus', 'danger', getIssueFixVoice('knee_valgus'), '膝盖内扣！顺着脚尖方向往外推打开', [LM.L_KN, LM.R_KN, LM.L_AN, LM.R_AN]));
        }
      }
      const squatLeanLimit = view === 'oblique' ? 52 : 48;
      if ((view === 'side' || view === 'oblique') && kneeAng !== null && torsoTilt !== null && kneeAng < 140 && torsoTilt > squatLeanLimit) {
        issues.push(makeIssue('squat_lean', 'warn', getIssueFixVoice('squat_lean'), '躯干前倾 ' + torsoTilt + '°（偏大），挺胸收紧腹压', [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP]));
      }
    } else if (profile === 'hinge') {
      const hipAng = jointAngle(s.shIdx, s.hipIdx, s.knIdx);
      const hasAn = visOk(s.an, 0.35);
      const kneeAng = hasAn ? jointAngle(s.hipIdx, s.knIdx, s.anIdx) : null;
      const torsoTilt = calcVerticalTiltDeg(s.sh, s.hip, pitchUp);
      primaryAngle = hipAng;
      metrics.hipAngle = hipAng;
      metrics.kneeAngle = kneeAng;
      metrics.torsoTilt = torsoTilt;
      if (!hasAn && occTol && visOk(s.sh) && visOk(s.hip) && visOk(s.kn)) {
        metrics.partialOcclusion = 'ankle_occluded';
        secondaryLabel = '容错模式';
        secondaryVal = '髋膝追踪';
      } else if (kneeAng !== null) {
        secondaryLabel = '膝角';
        secondaryVal = kneeAng + '°';
      }
      if (!visOk(s.sh) || !visOk(s.hip) || !visOk(s.kn)) valid = false;

      if (hipAng !== null && hipAng < 142 && kneeAng !== null && kneeAng < 128) {
        issues.push(makeIssue('hinge_too_squat', 'warn', getIssueFixVoice('hinge_too_squat'), '屈膝过多（膝角 ' + kneeAng + '°），硬拉/RDL 需保持髋铰链主导', [LM.L_KN, LM.R_KN, LM.L_HIP, LM.R_HIP]));
      }
      // Lockout hyperextension check: shoulder behind hip past vertical on stand-up
      if (hipAng !== null && hipAng > 145 && torsoTilt !== null && torsoTilt > 16 && s.sh && s.hip && s.kn) {
        const fwdX = (s.foot && s.an && visOk(s.foot, 0.3) && Math.abs(s.foot.x - s.an.x) >= 0.01)
          ? (s.foot.x - s.an.x)
          : (s.kn.x - s.hip.x);
        const leanSign = (s.sh.x - s.hip.x) * fwdX;
        if (leanSign < 0) {
          issues.push(makeIssue('hinge_hyperext', 'warn', getIssueFixVoice('hinge_hyperext'), '顶峰过度后仰（' + torsoTilt + '°），收紧臀部立直即止', [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP]));
        }
      }
    } else if (profile === 'pushup') {
      const bodyLine = jointAngle(s.shIdx, s.hipIdx, s.anIdx);
      const elbowAng = jointAngle(s.shIdx, s.elIdx, s.wrIdx);
      primaryAngle = elbowAng;
      metrics.bodyLine = bodyLine;
      metrics.elbowAngle = elbowAng;
      if (bodyLine !== null) { secondaryLabel = '体线'; secondaryVal = bodyLine + '°'; }
      if (!visOk(s.sh) || !visOk(s.hip) || !visOk(s.an)) valid = false;

      if (bodyLine !== null && bodyLine < 152 && s.sh && s.hip && s.an) {
        const t = Math.abs(s.an.x - s.sh.x) > 1e-4 ? clamp((s.hip.x - s.sh.x) / (s.an.x - s.sh.x), 0, 1) : 0.5;
        const expectedY = s.sh.y + (s.an.y - s.sh.y) * t;
        if (s.hip.y >= expectedY) {
          issues.push(makeIssue('pushup_sag', 'danger', getIssueFixVoice('pushup_sag'), '核心塌腰（体线 ' + bodyLine + '°）！收紧腹臀夹成平板', [LM.L_HIP, LM.R_HIP, LM.L_SH, LM.R_SH]));
        } else {
          issues.push(makeIssue('pushup_pike', 'warn', getIssueFixVoice('pushup_pike'), '臀部抬高（体线 ' + bodyLine + '°），身体保持一条直线', [LM.L_HIP, LM.R_HIP]));
        }
      }
    } else if (profile === 'ohp') {
      const elbowAng = jointAngle(s.shIdx, s.elIdx, s.wrIdx);
      const torsoTilt = calcVerticalTiltDeg(s.sh, s.hip, pitchUp);
      primaryAngle = elbowAng;
      metrics.elbowAngle = elbowAng;
      metrics.torsoTilt = torsoTilt;
      if (torsoTilt !== null) { secondaryLabel = '躯干倾角'; secondaryVal = torsoTilt + '°'; }
      if (!visOk(s.sh) || !visOk(s.el) || !visOk(s.wr)) valid = false;

      const ohpLeanLimit = view === 'oblique' ? 24 : 20;
      if ((view === 'side' || view === 'oblique') && torsoTilt !== null && torsoTilt > ohpLeanLimit) {
        issues.push(makeIssue('ohp_leanback', 'danger', getIssueFixVoice('ohp_leanback'), '躯干后仰/倾斜 ' + torsoTilt + '°！收紧核心与臀部防代偿', [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP]));
      }
      if (view === 'front' && visOk(lWr) && visOk(lEl) && visOk(rWr) && visOk(rEl) && visOk(lSh) && visOk(rSh)) {
        const shW = Math.max(0.08, Math.abs(lSh.x - rSh.x));
        const lDiff = Math.abs(lWr.x - lEl.x) / shW;
        const rDiff = Math.abs(rWr.x - rEl.x) / shW;
        if (elbowAng !== null && elbowAng > 90 && (lDiff > 0.34 || rDiff > 0.34)) {
          issues.push(makeIssue('ohp_wrist_stack', 'warn', getIssueFixVoice('ohp_wrist_stack'), '前臂未垂直地面，注意腕肘对齐垂直推举', [LM.L_EL, LM.L_WR, LM.R_EL, LM.R_WR]));
        }
        const shDelta = Math.abs(lSh.y - rSh.y) / shW;
        if (shDelta > 0.16) {
          issues.push(makeIssue('ohp_uneven_sh', 'warn', getIssueFixVoice('ohp_uneven_sh'), '左右肩明显高低不平，留意对称发力', [LM.L_SH, LM.R_SH]));
        }
      }
    } else if (profile === 'curl') {
      const elbowAng = jointAngle(s.shIdx, s.elIdx, s.wrIdx);
      const upperArmTilt = calcVerticalTiltDeg(s.sh, s.el, pitchUp);
      const torsoTilt = calcVerticalTiltDeg(s.sh, s.hip, pitchUp);
      primaryAngle = elbowAng;
      metrics.elbowAngle = elbowAng;
      metrics.upperArmTilt = upperArmTilt;
      metrics.torsoTilt = torsoTilt;
      if (upperArmTilt !== null) { secondaryLabel = '大臂晃角'; secondaryVal = upperArmTilt + '°'; }
      if (!visOk(s.sh) || !visOk(s.el) || !visOk(s.wr)) valid = false;

      if (upperArmTilt !== null && upperArmTilt > 28) {
        issues.push(makeIssue('curl_elbow_swing', 'warn', getIssueFixVoice('curl_elbow_swing'), '大臂前甩/偏移 ' + upperArmTilt + '°，肘关节贴稳体侧', [LM.L_SH, LM.R_SH, LM.L_EL, LM.R_EL]));
      }
      const curlSwingLimit = view === 'oblique' ? 22 : 18;
      if (torsoTilt !== null && torsoTilt > curlSwingLimit) {
        issues.push(makeIssue('curl_body_swing', 'danger', getIssueFixVoice('curl_body_swing'), '躯干摆动借力 ' + torsoTilt + '°，可减重或靠墙固定', [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP]));
      }
    } else if (profile === 'lunge') {
      const lKnAng = visOk(lHip) && visOk(lKn) && visOk(lAn) ? jointAngle(LM.L_HIP, LM.L_KN, LM.L_AN) : null;
      const rKnAng = visOk(rHip) && visOk(rKn) && visOk(rAn) ? jointAngle(LM.R_HIP, LM.R_KN, LM.R_AN) : null;
      let kneeAng = (lKnAng !== null && rKnAng !== null) ? Math.min(lKnAng, rKnAng) : (lKnAng !== null ? lKnAng : rKnAng);
      const torsoTilt = calcVerticalTiltDeg(s.sh, s.hip, pitchUp);
      if (kneeAng === null && occTol && visOk(s.hip) && visOk(s.kn) && !visOk(s.an, 0.35)) {
        const tLen = visOk(s.sh) ? Math.max(0.12, Math.hypot(s.sh.x - s.hip.x, s.sh.y - s.hip.y)) : 0.25;
        const virtualAn = { x: s.kn.x, y: s.kn.y + tLen * 0.85, z: s.kn.z || 0, visibility: 0.8 };
        kneeAng = calcAngleDeg(s.hip, s.kn, virtualAn);
        metrics.partialOcclusion = 'ankle_occluded';
        secondaryLabel = '容错模式';
        secondaryVal = '髋膝追踪';
      } else if (torsoTilt !== null) {
        secondaryLabel = '躯干倾角';
        secondaryVal = torsoTilt + '°';
      }
      primaryAngle = kneeAng;
      metrics.kneeAngle = kneeAng;
      metrics.torsoTilt = torsoTilt;
      if (kneeAng === null) valid = false;

      const lungeLeanLimit = view === 'oblique' ? 46 : 42;
      if (torsoTilt !== null && kneeAng !== null && kneeAng < 140 && torsoTilt > lungeLeanLimit) {
        issues.push(makeIssue('lunge_lean', 'warn', getIssueFixVoice('lunge_lean'), '躯干前倾 ' + torsoTilt + '° 过大，收紧核心稳住骨盆', [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP]));
      }
      if (view === 'front' && visOk(lKn) && visOk(lAn) && visOk(rKn) && visOk(rAn) && visOk(lHip) && visOk(rHip)) {
        const hipW = Math.max(0.06, Math.abs(lHip.x - rHip.x));
        const frontIsLeft = (lKnAng || 180) <= (rKnAng || 180);
        const fKn = frontIsLeft ? lKn : rKn;
        const fAn = frontIsLeft ? lAn : rAn;
        const fHip = frontIsLeft ? lHip : rHip;
        const midHipX = (lHip.x + rHip.x) / 2;
        const knToMid = Math.abs(fKn.x - midHipX);
        const anToMid = Math.abs(fAn.x - midHipX);
        if (kneeAng !== null && kneeAng < 140 && fHip && (anToMid - knToMid) / hipW > 0.28) {
          issues.push(makeIssue('lunge_valgus', 'danger', getIssueFixVoice('lunge_valgus'), '前膝向内扣，发力外展对准第 2-3 脚趾', [frontIsLeft ? LM.L_KN : LM.R_KN, frontIsLeft ? LM.L_AN : LM.R_AN]));
        }
      }
    } else if (profile === 'plank') {
      const bodyLine = jointAngle(s.shIdx, s.hipIdx, s.anIdx);
      primaryAngle = bodyLine;
      metrics.bodyLine = bodyLine;
      secondaryLabel = '标准体线';
      secondaryVal = '≥158°';
      if (!visOk(s.sh) || !visOk(s.hip) || !visOk(s.an)) valid = false;

      if (bodyLine !== null && bodyLine < 155 && s.sh && s.hip && s.an) {
        const t = Math.abs(s.an.x - s.sh.x) > 1e-4 ? clamp((s.hip.x - s.sh.x) / (s.an.x - s.sh.x), 0, 1) : 0.5;
        const expectedY = s.sh.y + (s.an.y - s.sh.y) * t;
        if (s.hip.y >= expectedY) {
          issues.push(makeIssue('plank_sag', 'danger', getIssueFixVoice('plank_sag'), '明显塌腰（体线 ' + bodyLine + '°），夹臀卷腹保持直线', [LM.L_HIP, LM.R_HIP, LM.L_SH, LM.R_SH]));
        } else {
          issues.push(makeIssue('plank_pike', 'warn', getIssueFixVoice('plank_pike'), '臀部抬高（体线 ' + bodyLine + '°），身体压平成平板', [LM.L_HIP, LM.R_HIP]));
        }
      }
    } else if (profile === 'row') {
      const elbowAng = jointAngle(s.shIdx, s.elIdx, s.wrIdx);
      const torsoTilt = calcVerticalTiltDeg(s.sh, s.hip, pitchUp);
      primaryAngle = elbowAng;
      metrics.elbowAngle = elbowAng;
      metrics.torsoTilt = torsoTilt;
      if (torsoTilt !== null) { secondaryLabel = '躯干倾角'; secondaryVal = torsoTilt + '°'; }
      if (!visOk(s.sh) || !visOk(s.el) || !visOk(s.wr)) valid = false;

      const torsoLen = (s.sh && s.hip) ? Math.hypot(s.sh.x - s.hip.x, s.sh.y - s.hip.y) : 0;
      const ear = s.side === 'L' ? lms[LM.L_EAR] : lms[LM.R_EAR];
      const shW = (lSh && rSh) ? Math.max(0.08, Math.abs(lSh.x - rSh.x)) : 0.1;
      const frontUneven = view === 'front' && visOk(lSh) && visOk(rSh) && (Math.abs(lSh.y - rSh.y) / shW) > 0.16;
      const earShrug = visOk(ear, 0.5) && visOk(s.sh, 0.5) && torsoLen > 0.05 && (s.sh.y >= ear.y - 0.02) && (Math.hypot(ear.x - s.sh.x, ear.y - s.sh.y) / torsoLen) < 0.22;
      if (frontUneven || earShrug) {
        issues.push(makeIssue('row_shrug', 'warn', getIssueFixVoice('row_shrug'), '耸肩代偿，沉肩用背阔肌带动肘部后拉', [LM.L_SH, LM.R_SH]));
      }
      if (elbowAng !== null && elbowAng < 135 && torsoTilt !== null && torsoTilt > 24 && s.sh && s.hip) {
        const fwdX = (s.kn && visOk(s.kn, 0.3) && Math.abs(s.kn.x - s.hip.x) >= 0.01)
          ? (s.kn.x - s.hip.x)
          : ((s.foot && s.an && visOk(s.foot, 0.3) && Math.abs(s.foot.x - s.an.x) >= 0.01) ? (s.foot.x - s.an.x) : 0);
        if (fwdX !== 0 && (s.sh.x - s.hip.x) * fwdX < 0) {
          issues.push(makeIssue('row_swing', 'danger', getIssueFixVoice('row_swing'), '身体后仰借力（' + torsoTilt + '°），收紧核心稳住躯干', [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP]));
        }
      }
    } else if (profile === 'glute') {
      const hipAng = jointAngle(s.shIdx, s.hipIdx, s.knIdx);
      const kneeAng = visOk(s.an, 0.35) ? jointAngle(s.hipIdx, s.knIdx, s.anIdx) : null;
      primaryAngle = hipAng;
      metrics.hipAngle = hipAng;
      metrics.kneeAngle = kneeAng;
      if (kneeAng !== null) { secondaryLabel = '膝角'; secondaryVal = kneeAng + '°'; }
      if (!visOk(s.sh) || !visOk(s.hip) || !visOk(s.kn)) valid = false;

      if (hipAng !== null && hipAng < 166 && s.sh && s.hip && s.kn && Math.abs(s.kn.x - s.sh.x) > 1e-4) {
        const t = clamp((s.hip.x - s.sh.x) / (s.kn.x - s.sh.x), 0, 1);
        const expectedY = s.sh.y + (s.kn.y - s.sh.y) * t;
        if (s.hip.y < expectedY - 0.025) {
          issues.push(makeIssue('glute_hyperext', 'danger', getIssueFixVoice('glute_hyperext'), '顶峰腰椎反弓（髋角 ' + hipAng + '°），肋骨下沉推平即止', [LM.L_HIP, LM.R_HIP, LM.L_SH, LM.R_SH]));
        }
      }
      if (kneeAng !== null && kneeAng < 65 && visOk(s.an, 0.35)) {
        issues.push(makeIssue('glute_foot_close', 'warn', getIssueFixVoice('glute_foot_close'), '脚跟离臀太近（膝角 ' + kneeAng + '°），往前挪半脚掌', [LM.L_KN, LM.R_KN, LM.L_AN, LM.R_AN]));
      }
    } else if (profile === 'lat_raise') {
      const lAbd = visOk(lHip) && visOk(lSh) && visOk(lEl) ? jointAngle(LM.L_HIP, LM.L_SH, LM.L_EL) : null;
      const rAbd = visOk(rHip) && visOk(rSh) && visOk(rEl) ? jointAngle(LM.R_HIP, LM.R_SH, LM.R_EL) : null;
      const abdAng = (lAbd !== null && rAbd !== null) ? round1((lAbd + rAbd) / 2) : (lAbd !== null ? lAbd : rAbd);
      const elbowAng = jointAngle(s.shIdx, s.elIdx, s.wrIdx);
      primaryAngle = abdAng;
      metrics.abductionAngle = abdAng;
      metrics.elbowAngle = elbowAng;
      if (elbowAng !== null) { secondaryLabel = '肘角'; secondaryVal = elbowAng + '°'; }
      if (abdAng === null) valid = false;

      if (abdAng !== null && abdAng > 112) {
        issues.push(makeIssue('lat_over_raise', 'warn', getIssueFixVoice('lat_over_raise'), '举得过高超过肩高（' + abdAng + '°），控制到与肩同高', [LM.L_SH, LM.R_SH, LM.L_EL, LM.R_EL]));
      }
      const shW = (lSh && rSh) ? Math.max(0.08, Math.abs(lSh.x - rSh.x)) : 0.1;
      const torsoLen = (s.sh && s.hip) ? Math.hypot(s.sh.x - s.hip.x, s.sh.y - s.hip.y) : 0;
      const ear = s.side === 'L' ? lms[LM.L_EAR] : lms[LM.R_EAR];
      const frontUneven = view === 'front' && visOk(lSh) && visOk(rSh) && (Math.abs(lSh.y - rSh.y) / shW) > 0.14;
      const earShrug = visOk(ear, 0.5) && visOk(s.sh, 0.5) && torsoLen > 0.05 && (s.sh.y >= ear.y - 0.02) && (Math.hypot(ear.x - s.sh.x, ear.y - s.sh.y) / torsoLen) < 0.22;
      if (frontUneven || earShrug) {
        issues.push(makeIssue('lat_shrug', 'warn', getIssueFixVoice('lat_shrug'), '耸肩借力，主动沉肩再向两侧平举', [LM.L_SH, LM.R_SH]));
      }
      if (abdAng !== null && abdAng > 45) {
        const lBad = visOk(lWr) && visOk(lEl) && visOk(lSh) && (lEl.y - lWr.y) > Math.max(0.03, Math.hypot(lSh.x - lEl.x, lSh.y - lEl.y) * 0.22);
        const rBad = visOk(rWr) && visOk(rEl) && visOk(rSh) && (rEl.y - rWr.y) > Math.max(0.03, Math.hypot(rSh.x - rEl.x, rSh.y - rEl.y) * 0.22);
        if (lBad || rBad) {
          issues.push(makeIssue('lat_wrist_high', 'warn', getIssueFixVoice('lat_wrist_high'), '手腕高于手肘，用肘部领起带动外展', [LM.L_EL, LM.L_WR, LM.R_EL, LM.R_WR]));
        }
      }
    } else if (profile === 'bench') {
      const elbowAng = jointAngle(s.shIdx, s.elIdx, s.wrIdx);
      const abdAng = visOk(s.hip) && visOk(s.sh) && visOk(s.el) ? jointAngle(s.hipIdx, s.shIdx, s.elIdx) : null;
      primaryAngle = elbowAng;
      metrics.elbowAngle = elbowAng;
      metrics.shoulderAbduction = abdAng;
      if (abdAng !== null) { secondaryLabel = '肩外展'; secondaryVal = abdAng + '°'; }
      if (!visOk(s.sh) || !visOk(s.el) || !visOk(s.wr)) valid = false;

      if (s.wr && s.el && visOk(s.wr) && visOk(s.el)) {
        const forearmLen = Math.hypot(s.wr.x - s.el.x, s.wr.y - s.el.y);
        if (forearmLen > 0.03 && Math.abs(s.wr.x - s.el.x) / forearmLen > 0.42) {
          issues.push(makeIssue('bench_wrist_drift', 'warn', getIssueFixVoice('bench_wrist_drift'), '腕肘未垂直对齐，调整小臂垂直地面再推', [LM.L_EL, LM.L_WR, LM.R_EL, LM.R_WR]));
        }
      }
      if (elbowAng !== null && elbowAng < 145 && abdAng !== null && abdAng > 82) {
        issues.push(makeIssue('bench_elbow_flare', 'danger', getIssueFixVoice('bench_elbow_flare'), '大臂过度外展（' + abdAng + '°）！手肘内收至约 45°–60°', [LM.L_SH, LM.R_SH, LM.L_EL, LM.R_EL]));
      }
    } else {
      // Generic skeleton overlay
      const elbowAng = jointAngle(s.shIdx, s.elIdx, s.wrIdx);
      primaryAngle = elbowAng !== null ? elbowAng : jointAngle(s.hipIdx, s.knIdx, s.anIdx);
      secondaryLabel = '视角';
      secondaryVal = view === 'front' ? '正面' : (view === 'oblique' ? '斜角45°' : '侧面');
    }

    if (issues.length > 1) {
      issues.sort(function (a, b) {
        return (a.severity === 'danger' ? 0 : 1) - (b.severity === 'danger' ? 0 : 1);
      });
    }

    let score = 100;
    const badSet = new Set();
    issues.forEach(function (it) {
      score -= (it.severity === 'danger' ? 28 : 14);
      (it.joints || []).forEach(function (j) { badSet.add(j); });
    });
    score = clamp(Math.round(score), 20, 100);

    return {
      valid: valid,
      view: view,
      side: s.side,
      primaryAngle: primaryAngle,
      secondaryLabel: secondaryLabel,
      secondaryVal: secondaryVal,
      issues: issues,
      score: score,
      metrics: metrics,
      badJoints: Array.from(badSet),
      used3D: used3D,
      partialOcclusion: metrics.partialOcclusion || ''
    };
  }

  // Rep / Hold State Machine
  function createSessionTracker(profile) {
    return {
      profile: profile || 'generic',
      isHold: Boolean(PROFILE_META[profile] && PROFILE_META[profile].isHold),
      phase: 'ready', // ready | desc | bottom | asc
      reps: 0,
      repLog: [], // [{ num, minAngle, maxAngle, eccentricSec, durationSec, score, issues }]
      repStartMs: 0,
      bottomStartMs: 0,
      bottomEndMs: 0,
      repMinAngle: 999,
      repMaxAngle: 0,
      repIssues: {},
      repMinScore: 100,
      issueCounts: {},
      totalFrames: 0,
      dangerFrames: 0,
      scoreSum: 0,
      holdValidSec: 0,
      holdTotalSec: 0,
      lastTickMs: 0,
      lastEvent: null, // transient cue from completed rep
      keyframes: {
        top: null,    // { dataUrl, angle, label, tSec }
        bottom: null, // { dataUrl, angle, label, tSec }
        worst: null   // { dataUrl, score, text, label, tSec }
      }
    };
  }

  function getThresholds(profile) {
    switch (profile) {
      case 'squat':     return { top: 152, startDesc: 145, bottom: 112, depthGood: 98,  depthWarn: '蹲深一点，大腿接近水平', minEcc: 1.0 };
      case 'hinge':     return { top: 155, startDesc: 148, bottom: 122, depthGood: 108, depthWarn: '再屈髋下放一点', minEcc: 1.1 };
      case 'pushup':    return { top: 150, startDesc: 140, bottom: 112, depthGood: 98,  depthWarn: '胸口再沉低一点', minEcc: 0.9 };
      case 'ohp':       return { rack: 105, startAsc: 112, peak: 140, lockoutGood: 156, depthWarn: '顶峰再推直一点', inverted: true, minEcc: 0.7 };
      case 'curl':      return { top: 142, startDesc: 130, bottom: 62,  depthGood: 56,  depthWarn: '顶峰再向上收紧一点', eccOnAsc: true, minEcc: 0.7 };
      case 'lunge':     return { top: 150, startDesc: 142, bottom: 112, depthGood: 98,  depthWarn: '前腿再蹲深一点', minEcc: 0.9 };
      case 'row':       return { top: 150, startDesc: 138, bottom: 92,  depthGood: 84,  depthWarn: '肘部再往后拉过躯干', eccOnAsc: true, minEcc: 0.7 };
      case 'glute':     return { rack: 132, startAsc: 138, peak: 162, lockoutGood: 168, depthWarn: '顶峰把髋再推平一点', inverted: true, minEcc: 0.7 };
      case 'lat_raise': return { rack: 28,  startAsc: 36,  peak: 78,  lockoutGood: 82,  depthWarn: '双臂再抬至接近肩高', inverted: true, minEcc: 0.8 };
      case 'bench':     return { top: 154, startDesc: 145, bottom: 100, depthGood: 88,  depthWarn: '下放控制靠近胸口再推', minEcc: 0.9 };
      default:          return null;
    }
  }

  function updateTracker(tracker, evalRes, nowMs) {
    if (!tracker || !evalRes || !evalRes.valid) return null;
    const t = typeof nowMs === 'number' ? nowMs : Date.now();
    const dtSec = tracker.lastTickMs > 0 ? clamp((t - tracker.lastTickMs) / 1000, 0, 0.5) : 0;
    tracker.lastTickMs = t;
    tracker.totalFrames += 1;
    tracker.scoreSum += evalRes.score;
    tracker.lastEvent = null;

    if (evalRes.issues.some(function (it) { return it.severity === 'danger'; })) {
      tracker.dangerFrames += 1;
    }
    evalRes.issues.forEach(function (it) {
      tracker.issueCounts[it.code] = tracker.issueCounts[it.code] || { code: it.code, text: it.text, voice: it.voice, severity: it.severity, count: 0 };
      tracker.issueCounts[it.code].count += 1;
    });

    if (tracker.isHold) {
      tracker.holdTotalSec += dtSec;
      if (evalRes.issues.length === 0) tracker.holdValidSec += dtSec;
      return null;
    }

    const th = getThresholds(tracker.profile);
    const ang = evalRes.primaryAngle;
    if (!th || ang === null || ang === undefined) return null;

    if (th.inverted) {
      if (tracker.phase === 'ready') {
        if (ang > th.startAsc) {
          tracker.phase = 'asc';
          tracker.repStartMs = t;
          tracker.bottomStartMs = 0;
          tracker.bottomEndMs = 0;
          tracker.repMinAngle = ang;
          tracker.repMaxAngle = ang;
          tracker.repMinScore = evalRes.score;
          tracker.repIssues = {};
        }
        return null;
      }

      tracker.repMinAngle = Math.min(tracker.repMinAngle, ang);
      tracker.repMaxAngle = Math.max(tracker.repMaxAngle, ang);
      tracker.repMinScore = Math.min(tracker.repMinScore, evalRes.score);
      evalRes.issues.forEach(function (it) { tracker.repIssues[it.code] = it.text; });

      if (tracker.phase === 'asc') {
        if (ang >= th.peak) {
          tracker.phase = 'bottom';
          tracker.bottomStartMs = t;
        } else if (ang <= th.rack) {
          tracker.phase = 'ready';
        }
        return null;
      }

      if (tracker.phase === 'bottom') {
        if (ang < th.peak - 8 || ang < tracker.repMaxAngle - 12) {
          tracker.phase = 'desc';
          tracker.bottomEndMs = t;
        } else {
          return null;
        }
      }

      if (tracker.phase === 'desc') {
        if (ang <= th.rack) {
          const durSec = round1((t - tracker.repStartMs) / 1000);
          const eccSec = tracker.bottomEndMs > 0 ? round1((t - tracker.bottomEndMs) / 1000) : 0;
          const repNotes = Object.keys(tracker.repIssues).map(function (k) { return tracker.repIssues[k]; });
          let repScore = tracker.repMinScore;
          let repCue = null;

          if (tracker.repMaxAngle < th.lockoutGood) {
            repNotes.push(th.depthWarn);
            repScore = Math.max(20, repScore - 15);
            repCue = makeIssue('rep_depth', 'warn', th.depthWarn, th.depthWarn, []);
            tracker.issueCounts.rep_depth = tracker.issueCounts.rep_depth || { code: 'rep_depth', text: th.depthWarn, voice: th.depthWarn, severity: 'warn', count: 0 };
            tracker.issueCounts.rep_depth.count += 1;
          }
          if (eccSec > 0 && eccSec < th.minEcc) {
            const msg = '下放慢一点控制离心';
            repNotes.push(msg);
            repScore = Math.max(20, repScore - 10);
            if (!repCue) repCue = makeIssue('rep_tempo', 'warn', msg, msg + '（本次 ' + eccSec + 's）', []);
            tracker.issueCounts.rep_tempo = tracker.issueCounts.rep_tempo || { code: 'rep_tempo', text: msg, voice: msg, severity: 'warn', count: 0 };
            tracker.issueCounts.rep_tempo.count += 1;
          }

          tracker.reps += 1;
          const rec = {
            num: tracker.reps,
            minAngle: round1(tracker.repMinAngle),
            maxAngle: round1(tracker.repMaxAngle),
            eccentricSec: eccSec,
            durationSec: durSec,
            score: repScore,
            issues: repNotes
          };
          tracker.repLog.push(rec);
          tracker.phase = 'ready';
          tracker.lastEvent = { rep: rec, cue: repCue };
          return tracker.lastEvent;
        }
        return null;
      }
      return null;
    }

    if (tracker.phase === 'ready') {
      if (ang < th.startDesc) {
        tracker.phase = 'desc';
        tracker.repStartMs = t;
        tracker.bottomStartMs = 0;
        tracker.bottomEndMs = 0;
        tracker.repMinAngle = ang;
        tracker.repMaxAngle = ang;
        tracker.repMinScore = evalRes.score;
        tracker.repIssues = {};
      }
      return null;
    }

    tracker.repMinAngle = Math.min(tracker.repMinAngle, ang);
    tracker.repMaxAngle = Math.max(tracker.repMaxAngle, ang);
    tracker.repMinScore = Math.min(tracker.repMinScore, evalRes.score);
    evalRes.issues.forEach(function (it) { tracker.repIssues[it.code] = it.text; });

    if (tracker.phase === 'desc') {
      if (ang <= th.bottom) {
        tracker.phase = 'bottom';
        tracker.bottomStartMs = t;
      } else if (ang >= th.top) {
        // Shallow aborted rep
        tracker.phase = 'ready';
      }
      return null;
    }

    if (tracker.phase === 'bottom') {
      if (ang > th.bottom + 8) {
        tracker.phase = 'asc';
        tracker.bottomEndMs = t;
      } else {
        return null;
      }
    }

    if (tracker.phase === 'asc') {
      if (ang >= th.top) {
        const durSec = round1((t - tracker.repStartMs) / 1000);
        const eccSec = th.eccOnAsc
          ? (tracker.bottomEndMs > 0 ? round1((t - tracker.bottomEndMs) / 1000) : 0)
          : (tracker.bottomStartMs > tracker.repStartMs ? round1((tracker.bottomStartMs - tracker.repStartMs) / 1000) : 0);
        const repNotes = Object.keys(tracker.repIssues).map(function (k) { return tracker.repIssues[k]; });
        let repScore = tracker.repMinScore;
        let repCue = null;

        if (!th.inverted && tracker.repMinAngle > th.depthGood + 8) {
          repNotes.push(th.depthWarn);
          repScore = Math.max(20, repScore - 15);
          repCue = makeIssue('rep_depth', 'warn', th.depthWarn, th.depthWarn, []);
          tracker.issueCounts.rep_depth = tracker.issueCounts.rep_depth || { code: 'rep_depth', text: th.depthWarn, voice: th.depthWarn, severity: 'warn', count: 0 };
          tracker.issueCounts.rep_depth.count += 1;
        }
        if (eccSec > 0 && eccSec < th.minEcc && !th.inverted) {
          const msg = '下放慢一点控制离心';
          repNotes.push(msg);
          repScore = Math.max(20, repScore - 10);
          if (!repCue) repCue = makeIssue('rep_tempo', 'warn', msg, msg + '（本次 ' + eccSec + 's）', []);
          tracker.issueCounts.rep_tempo = tracker.issueCounts.rep_tempo || { code: 'rep_tempo', text: msg, voice: msg, severity: 'warn', count: 0 };
          tracker.issueCounts.rep_tempo.count += 1;
        }

        tracker.reps += 1;
        const rec = {
          num: tracker.reps,
          minAngle: round1(tracker.repMinAngle),
          maxAngle: round1(tracker.repMaxAngle),
          eccentricSec: eccSec,
          durationSec: durSec,
          score: repScore,
          issues: repNotes
        };
        tracker.repLog.push(rec);
        tracker.phase = 'ready';
        tracker.lastEvent = { rep: rec, cue: repCue };
        return tracker.lastEvent;
      }
      return null;
    }
    return null;
  }

  function summarizeTracker(tracker) {
    if (!tracker) return { reps: 0, avgScore: 0, totalFrames: 0, dangerFrames: 0, topIssues: [], holdValidSec: 0, holdTotalSec: 0, repLog: [] };
    const avgScore = tracker.totalFrames > 0 ? Math.round(tracker.scoreSum / tracker.totalFrames) : 0;
    const topIssues = Object.keys(tracker.issueCounts).map(function (k) { return tracker.issueCounts[k]; })
      .sort(function (a, b) { return b.count - a.count; })
      .slice(0, 4);
    return {
      profile: tracker.profile,
      isHold: tracker.isHold,
      reps: tracker.reps,
      avgScore: avgScore,
      totalFrames: tracker.totalFrames,
      dangerFrames: tracker.dangerFrames || 0,
      holdValidSec: Math.round(tracker.holdValidSec),
      holdTotalSec: Math.round(tracker.holdTotalSec),
      topIssues: topIssues,
      repLog: tracker.repLog.slice(-12)
    };
  }

  // Body-part-specific framing diagnosis & camera-angle mismatch detection (P0-2 + P1 occlusion tolerance)
  function diagnoseFraming(profile, lms, preferredView, aspect, opts) {
    const meta = PROFILE_META[profile] || PROFILE_META.generic;
    const recView = meta.recommendedView || meta.defaultView || 'auto';
    const occTol = !opts || opts.occlusionTolerant !== false;
    if (!Array.isArray(lms) || lms.length < 29) {
      return {
        ok: false,
        code: 'no_body',
        text: '未检测到人体，请走到镜头中央',
        banner: '⚠️ 未检测到人体，请走到镜头中央',
        viewMismatch: false,
        detectedView: 'side',
        recommendedView: recView
      };
    }
    const scaledLms = scaleLandmarksForAspect(lms, aspect);
    const lowerBody = (profile === 'squat' || profile === 'hinge' || profile === 'lunge' || profile === 'pushup' || profile === 'plank' || profile === 'glute');
    const nose = lms[LM.NOSE];
    const lSh = lms[LM.L_SH], rSh = lms[LM.R_SH];
    const lEl = lms[LM.L_EL], rEl = lms[LM.R_EL];
    const lWr = lms[LM.L_WR], rWr = lms[LM.R_WR];
    const lHip = lms[LM.L_HIP], rHip = lms[LM.R_HIP];
    const lKn = lms[LM.L_KN], rKn = lms[LM.R_KN];
    const lAn = lms[LM.L_AN], rAn = lms[LM.R_AN];
    const s = pickBestSide(lms);

    const lowClip = (visOk(lAn, 0.35) && lAn.y > 0.96) ||
      (visOk(rAn, 0.35) && rAn.y > 0.96) ||
      (lowerBody && !visOk(lAn, 0.35) && !visOk(rAn, 0.35) && ((visOk(lKn, 0.4) && lKn.y > 0.85) || (visOk(rKn, 0.4) && rKn.y > 0.85)));
    if (lowClip) {
      return {
        ok: false, code: 'clip_low',
        text: '脚踝或膝盖被裁切，请把手机略微下压或往后退半步',
        banner: '⚠️ 脚踝/膝盖出框，请下压手机或退后半步',
        viewMismatch: false, detectedView: detectViewMode(scaledLms, 'auto'), recommendedView: recView
      };
    }

    const highClip = (visOk(nose, 0.4) && nose.y < 0.04) ||
      ((profile === 'ohp' || profile === 'lat_raise') && ((visOk(lWr, 0.4) && lWr.y < 0.04) || (visOk(rWr, 0.4) && rWr.y < 0.04)));
    if (highClip) {
      return {
        ok: false, code: 'clip_high',
        text: '头顶或手腕顶出画面上沿，请将手机略微后移或仰拍',
        banner: '⚠️ 头顶/手腕出框，请后移手机或略仰拍',
        viewMismatch: false, detectedView: detectViewMode(scaledLms, 'auto'), recommendedView: recView
      };
    }

    const edgePts = lowerBody ? [s.sh, s.hip, s.an] : [s.sh, s.hip];
    const sideClip = edgePts.some(function (pt) { return visOk(pt, 0.35) && (pt.x < 0.03 || pt.x > 0.97); });
    if (sideClip) {
      return {
        ok: false, code: 'clip_side',
        text: '身体靠近画面边缘，请往画面中间站一点',
        banner: '⚠️ 身体靠边，请往画面中央站一点',
        viewMismatch: false, detectedView: detectViewMode(scaledLms, 'auto'), recommendedView: recView
      };
    }

    const detView = detectViewMode(scaledLms, (preferredView === 'front' || preferredView === 'side' || preferredView === 'oblique') ? preferredView : 'auto');
    if (lowerBody) {
      const hasLeftLower = visOk(lHip, 0.35) && visOk(lKn, 0.35) && visOk(lAn, 0.35);
      const hasRightLower = visOk(rHip, 0.35) && visOk(rKn, 0.35) && visOk(rAn, 0.35);
      if (!hasLeftLower && !hasRightLower) {
        if (occTol && (profile === 'squat' || profile === 'hinge' || profile === 'lunge')) {
          const hasHipKnee = (visOk(lHip, 0.4) && visOk(lKn, 0.4) && lKn.y < 0.86) || (visOk(rHip, 0.4) && visOk(rKn, 0.4) && rKn.y < 0.86);
          const hasShOk = profile !== 'hinge' || visOk(lSh, 0.4) || visOk(rSh, 0.4);
          if (hasHipKnee && hasShOk) {
            return {
              ok: true,
              code: 'ok_partial',
              partial: true,
              text: '',
              banner: '🛡️ 脚踝被器械遮挡，已启用髋膝容错追踪',
              viewMismatch: false,
              detectedView: detView,
              recommendedView: recView
            };
          }
        }
        return {
          ok: false, code: 'missing_lower',
          text: '下半身未完全入镜，请往后退一步露出髋膝踝',
          banner: '⚠️ 下半身未入镜，请退后露出髋膝踝',
          viewMismatch: false, detectedView: detView, recommendedView: recView
        };
      }
    } else {
      const hasLeftUpper = visOk(lSh, 0.35) && visOk(lEl, 0.35);
      const hasRightUpper = visOk(rSh, 0.35) && visOk(rEl, 0.35);
      if (!hasLeftUpper && !hasRightUpper) {
        return {
          ok: false, code: 'missing_upper',
          text: '上半身未完全入镜，请确保肩肘腕在画面内',
          banner: '⚠️ 上半身未入镜，请露出肩肘腕',
          viewMismatch: false, detectedView: detView, recommendedView: recView
        };
      }
    }

    const obliqueAllowedProfiles = (profile === 'squat' || profile === 'lunge' || profile === 'hinge' || profile === 'row' || profile === 'bench' || profile === 'curl' || profile === 'ohp');
    const obliqueOk = preferredView === 'oblique' || (preferredView === 'auto' && isObliqueRatio(scaledLms) && obliqueAllowedProfiles);
    const viewMismatch = Boolean(!obliqueOk && preferredView !== 'front' && preferredView !== 'side' && recView !== 'auto' && detView !== recView);
    if (viewMismatch) {
      const recLabel = recView === 'side' ? '侧面' : '正面';
      const detLabel = detView === 'side' ? '侧面' : '正面';
      return {
        ok: true,
        code: 'view_mismatch',
        text: '当前是' + detLabel + '机位，这个动作建议切到' + recLabel + '拍摄，识别更准确',
        banner: '💡 建议改为' + recLabel + '拍摄，识别更准确',
        viewMismatch: true,
        detectedView: detView,
        recommendedView: recView
      };
    }

    return {
      ok: true,
      code: 'ok',
      text: '',
      banner: obliqueOk && preferredView === 'oblique' ? '机位正常（斜角 45° 3D 校正）' : '机位正常',
      viewMismatch: false,
      detectedView: detView,
      recommendedView: recView
    };
  }

  // Anti-passerby protagonist target locker (P1-1, numPoses: 2)
  function createTargetLocker() {
    return {
      anchor: null, // { cx, cy, h }
      occludedSinceMs: -1,
      lastStatus: 'empty'
    };
  }

  function extractPoseSig(lms) {
    if (!Array.isArray(lms) || lms.length < 25) return null;
    const lHip = lms[LM.L_HIP], rHip = lms[LM.R_HIP];
    const lSh = lms[LM.L_SH], rSh = lms[LM.R_SH];
    const hasHip = lHip && rHip && visOk(lHip, 0.25) && visOk(rHip, 0.25);
    const hasSh = lSh && rSh && visOk(lSh, 0.25) && visOk(rSh, 0.25);
    let cx = 0.5, cy = 0.5, h = 0.25;
    if (hasHip && hasSh) {
      const midShX = (lSh.x + rSh.x) / 2, midShY = (lSh.y + rSh.y) / 2;
      cx = (lHip.x + rHip.x) / 2;
      cy = (lHip.y + rHip.y) / 2;
      h = Math.max(0.08, Math.hypot(midShX - cx, midShY - cy));
    } else if (hasHip) {
      cx = (lHip.x + rHip.x) / 2;
      cy = (lHip.y + rHip.y) / 2;
      h = Math.max(0.08, Math.abs(lHip.x - rHip.x) * 1.6);
    } else if (hasSh) {
      cx = (lSh.x + rSh.x) / 2;
      cy = (lSh.y + rSh.y) / 2;
      h = Math.max(0.08, Math.abs(lSh.x - rSh.x) * 1.4);
    } else {
      return null;
    }
    return { cx: cx, cy: cy, h: h };
  }

  function selectLockedPose(locker, poses, worldPoses, nowMs, enabled) {
    const t = typeof nowMs === 'number' ? nowMs : Date.now();
    const list = Array.isArray(poses) ? poses : [];
    const wList = Array.isArray(worldPoses) ? worldPoses : [];
    if (!enabled) {
      const has0 = Boolean(list[0]);
      if (locker) { locker.lastStatus = has0 ? 'unlocked' : 'empty'; locker.occludedSinceMs = -1; }
      return { landmarks: list[0] || null, worldLandmarks: wList[0] || null, status: has0 ? 'unlocked' : 'empty', passerbyCount: 0 };
    }
    if (!locker) locker = createTargetLocker();
    if (list.length === 0) {
      if (locker.anchor) {
        if (locker.occludedSinceMs < 0) locker.occludedSinceMs = t;
        if (t - locker.occludedSinceMs >= 2500) {
          locker.anchor = null;
          locker.occludedSinceMs = -1;
        }
      }
      locker.lastStatus = 'empty';
      return { landmarks: null, worldLandmarks: null, status: 'empty', passerbyCount: 0 };
    }
    const cands = [];
    for (let i = 0; i < list.length; i++) {
      const sig = extractPoseSig(list[i]);
      if (sig) cands.push({ idx: i, sig: sig });
    }
    if (!cands.length) {
      locker.lastStatus = 'empty';
      return { landmarks: null, worldLandmarks: null, status: 'empty', passerbyCount: 0 };
    }
    if (!locker.anchor) {
      let best = cands[0];
      let bestScore = -1;
      for (let i = 0; i < cands.length; i++) {
        const sc = cands[i].sig.h * Math.max(0.2, 1 - 0.5 * Math.abs(cands[i].sig.cx - 0.5));
        if (sc > bestScore) { bestScore = sc; best = cands[i]; }
      }
      locker.anchor = { cx: best.sig.cx, cy: best.sig.cy, h: best.sig.h };
      locker.occludedSinceMs = -1;
      locker.lastStatus = 'locked';
      return {
        landmarks: list[best.idx],
        worldLandmarks: wList[best.idx] || null,
        status: 'locked',
        passerbyCount: Math.max(0, list.length - 1)
      };
    }

    let match = null;
    let bestCost = 1e9;
    for (let i = 0; i < cands.length; i++) {
      const sg = cands[i].sig;
      const dist = Math.hypot(sg.cx - locker.anchor.cx, sg.cy - locker.anchor.cy);
      const scaleRatio = sg.h / Math.max(0.05, locker.anchor.h);
      if (dist < 0.28 && scaleRatio >= 0.55 && scaleRatio <= 1.75) {
        const cost = dist + Math.abs(Math.log(scaleRatio)) * 0.25;
        if (cost < bestCost) { bestCost = cost; match = cands[i]; }
      }
    }
    if (match) {
      locker.anchor.cx += (match.sig.cx - locker.anchor.cx) * 0.15;
      locker.anchor.cy += (match.sig.cy - locker.anchor.cy) * 0.15;
      locker.anchor.h += (match.sig.h - locker.anchor.h) * 0.15;
      locker.occludedSinceMs = -1;
      locker.lastStatus = 'locked';
      return {
        landmarks: list[match.idx],
        worldLandmarks: wList[match.idx] || null,
        status: 'locked',
        passerbyCount: Math.max(0, list.length - 1)
      };
    }

    if (locker.occludedSinceMs < 0) locker.occludedSinceMs = t;
    if (t - locker.occludedSinceMs < 2500) {
      locker.lastStatus = 'passerby_occluded';
      return { landmarks: null, worldLandmarks: null, status: 'passerby_occluded', passerbyCount: list.length };
    }
    locker.anchor = null;
    locker.occludedSinceMs = -1;
    locker.lastStatus = 'relock';
    return { landmarks: null, worldLandmarks: null, status: 'relock', passerbyCount: list.length };
  }

  // Blind-placement earphone sonar & 1.5s auto-lock detector (P0-2)
  function createSonarState() {
    return {
      stableSinceMs: -1,
      lastTiltSpokenAt: -1,
      lastFramingSpokenAt: -1,
      lastSpokenAt: -1
    };
  }

  function stepPlacementSonar(sn, input, nowMs) {
    if (!sn || !input) return { locked: false, progressPct: 0, text: '', bannerText: '', bannerLevel: 'warn' };
    const t = typeof nowMs === 'number' ? nowMs : Date.now();
    const tilt = input.tilt || { rollDeg: 0, pitchUpDeg: 0 };
    const roll = Number(tilt.rollDeg) || 0;
    const pitch = Number(tilt.pitchUpDeg) || 0;
    const fHint = input.framingHint || { ok: false, code: 'no_body', text: '未检测到人体，请走到镜头中央' };
    const detected = Boolean(input.detected);
    const autoLockMode = Boolean(input.autoLockMode);

    let cueText = '';
    let cueKind = '';
    if (Math.abs(roll) >= 7) {
      cueText = '手机向' + (roll > 0 ? '右' : '左') + '歪了 ' + Math.round(Math.abs(roll)) + ' 度，扶正一点';
      cueKind = 'tilt';
    } else if (pitch > 38) {
      cueText = '手机仰角太高，稍微立直一点';
      cueKind = 'tilt';
    } else if (pitch < -12) {
      cueText = '手机往下低头了，略微后仰靠稳';
      cueKind = 'tilt';
    } else if (!detected || !fHint.ok) {
      if (fHint.code === 'clip_side' && Array.isArray(input.lms)) {
        const lSh = input.lms[LM.L_SH], rSh = input.lms[LM.R_SH];
        const lHip = input.lms[LM.L_HIP], rHip = input.lms[LM.R_HIP];
        const pts = [lSh, rSh, lHip, rHip].filter(function (p) { return p && visOk(p, 0.25); });
        const cx = pts.length ? pts.reduce(function (acc, p) { return acc + p.x; }, 0) / pts.length : 0.5;
        if (cx < 0.5) cueText = input.facingMode === 'user' ? '身体靠近屏幕左侧，往右侧移半步' : '身体偏左，往画面右侧站半步';
        else cueText = input.facingMode === 'user' ? '身体靠近屏幕右侧，往左侧移半步' : '身体偏右，往画面左侧站半步';
      } else {
        cueText = fHint.text || '未检测到完整身体，请调整站位';
      }
      cueKind = 'framing';
    }

    let speakText = '';
    const globalReady = sn.lastSpokenAt < 0 || t - sn.lastSpokenAt >= 2200;
    if (cueKind === 'tilt' && globalReady && (sn.lastTiltSpokenAt < 0 || t - sn.lastTiltSpokenAt >= 4500)) {
      speakText = cueText;
      sn.lastTiltSpokenAt = t;
      sn.lastSpokenAt = t;
    } else if (cueKind === 'framing' && globalReady && (sn.lastFramingSpokenAt < 0 || t - sn.lastFramingSpokenAt >= 4500)) {
      speakText = cueText;
      sn.lastFramingSpokenAt = t;
      sn.lastSpokenAt = t;
    }

    if (autoLockMode && detected && fHint.ok && Math.abs(roll) < 15 && pitch >= -12 && pitch <= 38) {
      if (sn.stableSinceMs < 0) sn.stableSinceMs = t;
      const elapsed = t - sn.stableSinceMs;
      if (elapsed >= 1500) {
        return {
          locked: true,
          progressPct: 100,
          text: '机位锁定！随时开始动作',
          bannerText: '✅ 机位锁定！随时开始动作',
          bannerLevel: 'ok',
          cueText: ''
        };
      }
      return {
        locked: false,
        progressPct: clamp(Math.round((elapsed / 1500) * 100), 0, 99),
        text: speakText,
        cueText: cueText,
        bannerText: cueText ? ('⚠️ ' + cueText) : ('🎯 机位稳定中 ' + ((elapsed / 1000).toFixed(1)) + 's / 1.5s，保持站姿...'),
        bannerLevel: cueText ? 'warn' : 'ok'
      };
    }
    sn.stableSinceMs = -1;
    return {
      locked: false,
      progressPct: 0,
      text: speakText,
      cueText: cueText,
      bannerText: cueText ? ('⚠️ ' + cueText) : (fHint.banner || '机位正常'),
      bannerLevel: cueText ? 'warn' : 'ok'
    };
  }

  // Zero-cost air salute gesture detector (P0-3: single arm straight overhead for 1.5s in ready phase)
  function createGestureDetector() {
    return {
      holdSinceMs: -1,
      cooldownUntilMs: 0,
      lastHand: ''
    };
  }

  function stepAirGesture(gd, lms, evalRes, tracker, nowMs) {
    if (!gd || !Array.isArray(lms) || lms.length < 29) return { triggered: false, holding: false, progressPct: 0, action: '' };
    const t = typeof nowMs === 'number' ? nowMs : Date.now();
    if (tracker && tracker.phase && tracker.phase !== 'ready') {
      gd.holdSinceMs = -1;
      gd.lastHand = '';
      return { triggered: false, holding: false, progressPct: 0, action: '' };
    }
    if (t < gd.cooldownUntilMs) {
      gd.holdSinceMs = -1;
      return { triggered: false, holding: false, progressPct: 0, action: '' };
    }
    const nose = lms[LM.NOSE];
    const lSh = lms[LM.L_SH], lEl = lms[LM.L_EL], lWr = lms[LM.L_WR];
    const rSh = lms[LM.R_SH], rEl = lms[LM.R_EL], rWr = lms[LM.R_WR];
    const lAng = (lSh && lEl && lWr) ? calcAngleDeg(lSh, lEl, lWr) : 0;
    const rAng = (rSh && rEl && rWr) ? calcAngleDeg(rSh, rEl, rWr) : 0;

    const leftUp = visOk(lWr, 0.5) && visOk(lEl, 0.5) && visOk(lSh, 0.5) && visOk(nose, 0.4) &&
      lWr.y < nose.y - 0.08 && lEl.y < lSh.y && lAng !== null && lAng > 135;
    const rightDown = visOk(rWr, 0.4) && visOk(rSh, 0.4) && rWr.y > rSh.y + 0.06;

    const rightUp = visOk(rWr, 0.5) && visOk(rEl, 0.5) && visOk(rSh, 0.5) && visOk(nose, 0.4) &&
      rWr.y < nose.y - 0.08 && rEl.y < rSh.y && rAng !== null && rAng > 135;
    const leftDown = visOk(lWr, 0.4) && visOk(lSh, 0.4) && lWr.y > lSh.y + 0.06;

    const saluteLeft = leftUp && rightDown && !rightUp;
    const saluteRight = rightUp && leftDown && !leftUp;
    if (!saluteLeft && !saluteRight) {
      gd.holdSinceMs = -1;
      gd.lastHand = '';
      return { triggered: false, holding: false, progressPct: 0, action: '' };
    }
    const hand = saluteLeft ? 'L' : 'R';
    if (gd.holdSinceMs < 0 || gd.lastHand !== hand) {
      gd.holdSinceMs = t;
      gd.lastHand = hand;
    }
    const elapsed = t - gd.holdSinceMs;
    if (elapsed >= 1500) {
      gd.holdSinceMs = -1;
      gd.lastHand = '';
      gd.cooldownUntilMs = t + 5000;
      return { triggered: true, holding: false, progressPct: 100, action: 'salute', hand: hand };
    }
    if (elapsed >= 550) {
      return { triggered: false, holding: true, progressPct: clamp(Math.round((elapsed / 1500) * 100), 1, 99), action: 'salute', hand: hand };
    }
    return { triggered: false, holding: false, progressPct: 0, action: '' };
  }

  // Camera-free audio coach pure helpers (P2)
  function buildAudioCoachPlan(tempo, isHold, targetVal) {
    const tKey = (tempo === '201' || tempo === '212') ? tempo : '311';
    if (isHold) {
      return {
        isHold: true,
        target: clamp(Math.round(Number(targetVal) || 45), 10, 180),
        tempo: tKey,
        cycleSec: 1,
        beats: [{ phase: 'hold', phaseLabel: '保持标准体线', text: '' }]
      };
    }
    const map = {
      '201': [
        { phase: 'ecc', phaseLabel: '离心慢下', text: '慢下', earcon: 'tick' },
        { phase: 'ecc', phaseLabel: '离心控制', text: '二', earcon: '' },
        { phase: 'con', phaseLabel: '发力推起', text: '起', earcon: 'start' }
      ],
      '311': [
        { phase: 'ecc', phaseLabel: '离心慢下', text: '慢下', earcon: 'tick' },
        { phase: 'ecc', phaseLabel: '离心控制', text: '二', earcon: '' },
        { phase: 'ecc', phaseLabel: '离心控制', text: '一', earcon: '' },
        { phase: 'pause', phaseLabel: '底部停顿', text: '停', earcon: 'tick' },
        { phase: 'con', phaseLabel: '发力推起', text: '起', earcon: 'start' }
      ],
      '212': [
        { phase: 'ecc', phaseLabel: '离心慢下', text: '慢下', earcon: 'tick' },
        { phase: 'ecc', phaseLabel: '离心控制', text: '二', earcon: '' },
        { phase: 'pause', phaseLabel: '底部停顿', text: '停', earcon: 'tick' },
        { phase: 'con', phaseLabel: '稳定推起', text: '起', earcon: 'start' },
        { phase: 'con', phaseLabel: '顶峰控制', text: '稳', earcon: '' }
      ]
    };
    const beats = map[tKey];
    return {
      isHold: false,
      target: clamp(Math.round(Number(targetVal) || 10), 1, 50),
      tempo: tKey,
      cycleSec: beats.length,
      beats: beats
    };
  }

  function readWatchHrSnapshot(ctx) {
    try {
      const watch = (typeof window !== 'undefined' && window.FitCraftWatch) || (typeof global !== 'undefined' && global.FitCraftWatch) || null;
      if (!watch || typeof watch.getRuntime !== 'function') {
        return { connected: false, bpm: 0, readyHr: 0, recovered: false };
      }
      const rt = watch.getRuntime() || {};
      const bpm = Number(rt.currentBpm) || 0;
      const connected = Boolean(rt.connected && bpm > 30);
      const appSt = ctx && ctx.appState;
      const age = (appSt && appSt.profile && appSt.profile.age) || 28;
      const wp = (appSt && appSt.watchPrefs) || {};
      const mx = typeof watch.getMaxHr === 'function' ? watch.getMaxHr(age) : 188;
      const rs = typeof watch.getRestingHr === 'function' ? watch.getRestingHr(appSt) : 60;
      const readyHr = typeof watch.getReadyHrTarget === 'function' ? watch.getReadyHrTarget(mx, rs, wp.readyHrPct || 65) : 120;
      return {
        connected: connected,
        bpm: bpm,
        readyHr: readyHr,
        recovered: Boolean(connected && bpm <= readyHr)
      };
    } catch (e) {
      return { connected: false, bpm: 0, readyHr: 0, recovered: false };
    }
  }

  // Hands-free auto-finish detector (P0-1)
  function createAutoFinishState() {
    return {
      hasWorked: false,
      lastActivityMs: -1,
      lastAngle: null,
      outSinceMs: -1,
      lastRepCount: 0
    };
  }

  function evaluateAutoFinish(af, input, nowMs) {
    if (!af || !input || !input.enabled) return { trigger: false, reason: '' };
    const t = typeof nowMs === 'number' ? nowMs : Date.now();
    const reps = Number(input.reps) || 0;
    const holdSec = Number(input.holdTotalSec) || 0;
    const inMotion = Boolean(input.phase && input.phase !== 'ready');

    if (!af.hasWorked) {
      if ((input.isHold && holdSec >= 5) || (!input.isHold && reps >= 1)) {
        af.hasWorked = true;
        af.lastActivityMs = t;
      } else {
        if (typeof input.angle === 'number') af.lastAngle = input.angle;
        af.lastRepCount = reps;
        return { trigger: false, reason: '' };
      }
    }

    if (!input.detected || !input.valid) {
      if (af.outSinceMs < 0) af.outSinceMs = t;
      if (t - af.outSinceMs >= 4500) return { trigger: true, reason: 'out_of_frame' };
      return { trigger: false, reason: '' };
    }

    af.outSinceMs = -1;
    if (input.isHold) {
      af.lastActivityMs = t;
      return { trigger: false, reason: '' };
    }

    const angMoved = typeof input.angle === 'number' && typeof af.lastAngle === 'number' && Math.abs(input.angle - af.lastAngle) >= 10;
    if (af.lastAngle === null && typeof input.angle === 'number') af.lastAngle = input.angle;
    if (reps > af.lastRepCount || inMotion || angMoved) {
      af.lastActivityMs = t;
      af.lastRepCount = reps;
      if (typeof input.angle === 'number') af.lastAngle = input.angle;
      return { trigger: false, reason: '' };
    }

    if (af.lastActivityMs >= 0 && t - af.lastActivityMs >= 6500 && !inMotion) {
      return { trigger: true, reason: 'idle' };
    }
    return { trigger: false, reason: '' };
  }

  // Real-time eccentric Tempo Voice Coach (P1-6)
  function createTempoCoach() {
    return {
      lastPhase: 'ready',
      phaseStartMs: -1,
      lastCueIdx: -1,
      lastSpokenAt: -1
    };
  }

  function stepTempoCoach(tc, input, nowMs) {
    if (!tc || !input || !input.valid || input.isHold) return null;
    const mode = input.tempoMode;
    if (mode !== '201' && mode !== '311') return null;
    const t = typeof nowMs === 'number' ? nowMs : Date.now();
    const phase = input.phase || 'ready';
    if (phase === 'ready') {
      tc.lastPhase = 'ready';
      tc.phaseStartMs = -1;
      tc.lastCueIdx = -1;
      return null;
    }

    const eccPhase = input.eccOnAsc ? 'asc' : 'desc';
    const conPhase = input.eccOnAsc ? 'desc' : 'asc';
    const stage = phase === eccPhase ? 'ecc' : (phase === 'bottom' ? 'pause' : (phase === conPhase ? 'con' : ''));
    if (!stage) return null;

    if (stage !== tc.lastPhase) {
      tc.lastPhase = stage;
      tc.phaseStartMs = t;
      tc.lastCueIdx = -1;
    }
    if (tc.lastSpokenAt >= 0 && t - tc.lastSpokenAt < 650) return null;

    const elMs = t - tc.phaseStartMs;
    const is311 = mode === '311';
    if (stage === 'ecc') {
      const beats = is311
        ? [{ at: 0, text: '慢下' }, { at: 950, text: '二' }, { at: 1900, text: '一' }]
        : [{ at: 0, text: '慢下' }, { at: 950, text: '二' }];
      for (let i = beats.length - 1; i >= 0; i--) {
        if (elMs >= beats[i].at && i > tc.lastCueIdx) {
          tc.lastCueIdx = i;
          tc.lastSpokenAt = t;
          return { kind: 'tempo', text: beats[i].text, earcon: 'tick' };
        }
      }
      return null;
    }
    if (stage === 'pause' && is311 && tc.lastCueIdx < 0 && elMs >= 0) {
      tc.lastCueIdx = 0;
      tc.lastSpokenAt = t;
      return { kind: 'tempo', text: '停', earcon: 'tick' };
    }
    if (stage === 'con' && tc.lastCueIdx < 0 && elMs >= 0) {
      tc.lastCueIdx = 0;
      tc.lastSpokenAt = t;
      return { kind: 'tempo', text: '起', earcon: 'start' };
    }
    return null;
  }

  // ==================================================================
  // 2. Closed-Loop Voice Coach State Machine & Runtime State
  // ==================================================================
  const DEPTH_FIX_BY_PROFILE = {
    squat: '刚才蹲浅了，下一次再蹲深一点，大腿平行地面',
    hinge: '下放幅度偏浅，下一次再往后顶髋',
    pushup: '刚才没落到底，下一次胸口再沉低一点',
    ohp: '刚才顶峰没推直，下一次把双臂完全向上锁定',
    curl: '顶峰没收紧，下一次再多弯一点挤压二头',
    lunge: '刚才蹲得偏浅，下一次前腿再往下沉深一点',
    row: '拉得不够深，下一次把肘部往后拉过躯干夹紧背阔',
    glute: '顶峰没夹紧，下一次把髋部再往顶上推平',
    lat_raise: '抬得偏低，下一次双臂侧平举至接近肩高',
    bench: '下放偏浅，下一次控制杠铃哑铃靠近胸口再推'
  };

  function estSpeechEnd(t, txt) {
    return t + Math.min(4200, Math.max(1200, String(txt || '').length * 165));
  }

  function createVoiceCoach() {
    return {
      bodyLocked: false,
      inFrameSinceMs: -1,
      outOfFrameSinceMs: -1,
      lastOutOfFrameSpokenAt: -1,
      viewMismatchSinceMs: -1,
      lastViewMismatchSpokenAt: -1,
      candCode: '',
      candFrames: 0,
      candSinceMs: -1,
      activeFault: null,      // { code, severity, spokenAt }
      clearSinceMs: -1,
      hadFaultThisRep: '',
      pendingRepFault: null,  // { code, repNum }
      lastHoldMilestone: 0,
      lastSpokenAt: -1,
      lastSpokenPriority: 0,
      lastSpokenEndEstMs: 0,
      spokenByCode: Object.create(null),
      confirmBannerText: '',
      stickyBannerLevel: 'ok',
      confirmBannerUntilMs: 0
    };
  }

  function stepVoiceCoach(vc, input, nowMs) {
    if (!vc || !input) return null;
    const t = typeof nowMs === 'number' ? nowMs : Date.now();
    const profile = input.profile || 'generic';
    const style = input.voiceStyle === 'concise' ? 'concise' : 'detailed';
    const fHint = input.framingHint;

    // A. Not detected or invalid frame
    if (!input.detected || !input.valid) {
      vc.inFrameSinceMs = -1;
      vc.viewMismatchSinceMs = -1;
      vc.candCode = '';
      vc.candFrames = 0;
      vc.clearSinceMs = -1;
      if (vc.outOfFrameSinceMs < 0) vc.outOfFrameSinceMs = t;
      if (t - vc.outOfFrameSinceMs >= 2500 && (vc.lastOutOfFrameSpokenAt < 0 || t - vc.lastOutOfFrameSpokenAt >= 9000)) {
        vc.bodyLocked = false;
        vc.activeFault = null;
        vc.pendingRepFault = null;
        vc.hadFaultThisRep = '';
        vc.lastOutOfFrameSpokenAt = t;
        vc.lastSpokenAt = t;
        vc.lastSpokenPriority = 1;
        const hasDiag = Boolean(fHint && !fHint.ok && fHint.text);
        const txt = hasDiag ? fHint.text : '画面未拍全身体，请往后退半步调整机位';
        const bTxt = hasDiag ? (fHint.banner || ('⚠️ ' + txt)) : '⚠️ 未拍全身体，请退后半步调整机位';
        const fCode = (hasDiag && fHint.code) ? fHint.code : 'out_of_frame';
        vc.lastSpokenEndEstMs = estSpeechEnd(t, txt);
        return {
          kind: 'status', priority: 1, code: fCode,
          text: txt,
          bannerText: bTxt,
          bannerLevel: 'warn'
        };
      }
      return null;
    }

    // B. Detected & valid frame
    vc.outOfFrameSinceMs = -1;
    if (vc.inFrameSinceMs < 0) vc.inFrameSinceMs = t;
    if (!vc.bodyLocked && t - vc.inFrameSinceMs >= 400) {
      vc.bodyLocked = true;
      vc.lastSpokenAt = t;
      vc.lastSpokenPriority = 1;
      const lockTxt = profile === 'generic'
        ? '已锁定画面，当前为通用骨架模式，练完可点AI三帧精评'
        : (style === 'concise' ? '已锁定，开始' : '已锁定全身，可以开始动作');
      vc.lastSpokenEndEstMs = estSpeechEnd(t, lockTxt);
      vc.confirmBannerText = '✅ ' + lockTxt;
      vc.stickyBannerLevel = 'ok';
      vc.confirmBannerUntilMs = t + 2200;
      return {
        kind: 'status', priority: 1, code: 'body_locked',
        text: lockTxt,
        bannerText: '✅ ' + lockTxt,
        bannerLevel: 'ok'
      };
    }

    // B2. Camera angle mismatch hint (after body locked, >=2.2s persistent, 20s cooldown)
    if (vc.bodyLocked && fHint && fHint.ok && fHint.viewMismatch && !(input.repEv && input.repEv.rep) && !(Array.isArray(input.issues) && input.issues.length > 0)) {
      if (vc.viewMismatchSinceMs < 0) vc.viewMismatchSinceMs = t;
      if (t - vc.viewMismatchSinceMs >= 2200 && t >= vc.lastSpokenEndEstMs && (vc.lastViewMismatchSpokenAt < 0 || t - vc.lastViewMismatchSpokenAt >= 20000)) {
        vc.lastViewMismatchSpokenAt = t;
        vc.lastSpokenAt = t;
        vc.lastSpokenPriority = 1;
        const vTxt = fHint.text || '建议调整拍摄角度，识别会更准确';
        const vBanner = fHint.banner || ('💡 ' + vTxt);
        vc.lastSpokenEndEstMs = estSpeechEnd(t, vTxt);
        vc.confirmBannerText = vBanner;
        vc.stickyBannerLevel = 'warn';
        vc.confirmBannerUntilMs = t + 2400;
        return {
          kind: 'status', priority: 1, code: 'view_mismatch',
          text: vTxt,
          bannerText: vBanner,
          bannerLevel: 'warn'
        };
      }
    } else {
      vc.viewMismatchSinceMs = -1;
    }

    // C. Rep completed (highest priority so rep feedback is never swallowed)
    if (input.repEv && input.repEv.rep) {
      const rep = input.repEv.rep;
      const cue = input.repEv.cue;
      const hadFaultCode = (cue && cue.code) || vc.hadFaultThisRep || (vc.activeFault && vc.activeFault.code) || '';
      vc.activeFault = null;
      vc.clearSinceMs = -1;
      vc.candCode = '';
      vc.candFrames = 0;
      vc.hadFaultThisRep = '';

      if (cue || (rep.issues && rep.issues.length > 0)) {
        const faultCode = hadFaultCode || 'rep_depth';
        vc.pendingRepFault = { code: faultCode, repNum: rep.num };
        let fixVoice = '';
        if (cue && cue.code === 'rep_depth') {
          fixVoice = style === 'concise'
            ? getIssueFixVoice('rep_depth', DEPTH_FIX_BY_PROFILE[profile], 'concise')
            : (DEPTH_FIX_BY_PROFILE[profile] || cue.voice || getIssueFixVoice('rep_depth', '', style));
        } else if (cue && cue.voice) {
          fixVoice = getIssueFixVoice(cue.code, cue.voice, style);
        } else {
          fixVoice = getIssueFixVoice(faultCode, rep.issues[0], style);
        }
        const isNewRepEndCue = Boolean(cue && (cue.code === 'rep_depth' || cue.code === 'rep_tempo'));
        const lastSame = vc.spokenByCode[faultCode];
        if (isNewRepEndCue || lastSame === undefined || t - lastSame >= 1600) {
          vc.lastSpokenAt = t;
          vc.lastSpokenPriority = 2;
          vc.spokenByCode[faultCode] = t;
          const msg = '第 ' + rep.num + ' 次，' + fixVoice;
          vc.lastSpokenEndEstMs = estSpeechEnd(t, msg);
          vc.confirmBannerText = '💡 第 ' + rep.num + ' 次：' + fixVoice;
          vc.stickyBannerLevel = 'warn';
          vc.confirmBannerUntilMs = t + 2400;
          return {
            kind: 'fault', priority: 2, code: faultCode,
            text: msg,
            bannerText: '💡 第 ' + rep.num + ' 次：' + fixVoice,
            bannerLevel: 'warn'
          };
        }
        return null;
      }

      if (vc.pendingRepFault) {
        const fixedCode = vc.pendingRepFault.code;
        vc.pendingRepFault = null;
        const resolved = getIssueResolvedVoice(fixedCode, style);
        const cleanRes = resolved.replace(/，?(继续保持|保持住)$/, '');
        const msg = style === 'concise'
          ? ('第 ' + rep.num + ' 次，' + cleanRes)
          : ('第 ' + rep.num + ' 次纠正成功！' + cleanRes + '，继续保持');
        vc.lastSpokenAt = t;
        vc.lastSpokenPriority = 3;
        vc.lastSpokenEndEstMs = estSpeechEnd(t, msg);
        vc.confirmBannerText = '🎉 ' + msg;
        vc.stickyBannerLevel = 'ok';
        vc.confirmBannerUntilMs = t + 2400;
        return {
          kind: 'confirm', priority: 3, code: 'rep_fixed_' + fixedCode, resolvedCode: fixedCode,
          text: msg,
          bannerText: '🎉 ' + msg,
          bannerLevel: 'ok'
        };
      }

      const okMsg = style === 'concise' ? ('第 ' + rep.num + ' 次，好') : ('第 ' + rep.num + ' 次，动作标准');
      vc.lastSpokenAt = t;
      vc.lastSpokenPriority = 2;
      vc.lastSpokenEndEstMs = estSpeechEnd(t, okMsg);
      vc.confirmBannerText = '✅ ' + okMsg;
      vc.stickyBannerLevel = 'ok';
      vc.confirmBannerUntilMs = t + 1800;
      return {
        kind: 'rep', priority: 2, code: 'rep_ok_' + rep.num,
        text: okMsg,
        bannerText: '✅ ' + okMsg,
        bannerLevel: 'ok'
      };
    }

    // D. Live intra-frame fault (debounced)
    const issues = Array.isArray(input.issues) ? input.issues : [];
    if (issues.length > 0) {
      const top = issues[0];
      vc.clearSinceMs = -1;
      if (vc.candCode === top.code) {
        vc.candFrames += 1;
      } else {
        vc.candCode = top.code;
        vc.candFrames = 1;
        vc.candSinceMs = t;
      }
      if (vc.candFrames >= 3 || (t - vc.candSinceMs >= 180)) {
        vc.hadFaultThisRep = top.code;
        const lastCodeAt = vc.spokenByCode[top.code];
        const prio = top.severity === 'danger' ? 3 : 2;
        const globalGap = prio >= 3 ? 1600 : VOICE_GLOBAL_COOLDOWN_MS;
        const waitSpeechEnd = prio < 3 ? (t >= vc.lastSpokenEndEstMs) : true;
        if (waitSpeechEnd && (vc.lastSpokenAt < 0 || t - vc.lastSpokenAt >= globalGap) && (lastCodeAt === undefined || t - lastCodeAt >= VOICE_ISSUE_COOLDOWN_MS)) {
          const fixText = getIssueFixVoice(top.code, top.voice || top.text, style);
          vc.activeFault = { code: top.code, severity: top.severity, spokenAt: t };
          vc.lastSpokenAt = t;
          vc.lastSpokenPriority = prio;
          vc.lastSpokenEndEstMs = estSpeechEnd(t, fixText);
          vc.spokenByCode[top.code] = t;
          return {
            kind: 'fault', priority: prio, code: top.code,
            text: fixText,
            bannerText: (top.severity === 'danger' ? '⚠️ ' : '💡 ') + fixText,
            bannerLevel: top.severity
          };
        }
      }
      return null;
    }

    // E. Clean frame -> immediate real-time correction confirmation
    vc.candCode = '';
    vc.candFrames = 0;
    if (vc.activeFault) {
      if (vc.clearSinceMs < 0) vc.clearSinceMs = t;
      if (t - vc.clearSinceMs >= 450 && t - vc.activeFault.spokenAt >= 600) {
        const fixedCode = vc.activeFault.code;
        vc.activeFault = null;
        vc.clearSinceMs = -1;
        if (vc.pendingRepFault && vc.pendingRepFault.code === fixedCode) vc.pendingRepFault = null;
        const resolved = getIssueResolvedVoice(fixedCode, style);
        vc.lastSpokenAt = t;
        vc.lastSpokenPriority = 3;
        vc.lastSpokenEndEstMs = estSpeechEnd(t, resolved);
        vc.confirmBannerText = '🎉 ' + resolved;
        vc.stickyBannerLevel = 'ok';
        vc.confirmBannerUntilMs = t + 2400;
        return {
          kind: 'confirm', priority: 3, code: 'fixed_' + fixedCode, resolvedCode: fixedCode,
          text: resolved,
          bannerText: '🎉 ' + resolved,
          bannerLevel: 'ok'
        };
      }
      return null;
    }

    // F. Plank / isometric hold valid milestones (every 10s)
    if (input.tracker && input.tracker.isHold) {
      const ms10 = Math.floor((Number(input.tracker.holdValidSec) || 0) / 10) * 10;
      if (ms10 >= 10 && ms10 > vc.lastHoldMilestone && t >= vc.lastSpokenEndEstMs && (vc.lastSpokenAt < 0 || t - vc.lastSpokenAt >= 1800)) {
        vc.lastHoldMilestone = ms10;
        vc.lastSpokenAt = t;
        vc.lastSpokenPriority = 2;
        const msg = style === 'concise' ? (ms10 + ' 秒，稳') : ('已标准保持 ' + ms10 + ' 秒，体线很稳，继续');
        vc.lastSpokenEndEstMs = estSpeechEnd(t, msg);
        vc.confirmBannerText = '✅ ' + msg;
        vc.stickyBannerLevel = 'ok';
        vc.confirmBannerUntilMs = t + 2200;
        return {
          kind: 'rep', priority: 2, code: 'hold_' + ms10,
          text: msg,
          bannerText: '✅ ' + msg,
          bannerLevel: 'ok'
        };
      }
    }
    return null;
  }

  const FC_PREFS_KEY = 'fitcraft_fc_prefs_v1';
  const DEFAULT_FC_PREFS = {
    prepCountdownSec: 5,
    autoFinishEnabled: true,
    voiceStyle: 'detailed',
    earconEnabled: true,
    voiceRate: 1.05,
    tempoMode: 'off',
    multiSetEnabled: true,
    gestureEnabled: true,
    antiPasserbyEnabled: true
  };

  function loadFcPrefs() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage.getItem) return Object.assign({}, DEFAULT_FC_PREFS);
      const raw = localStorage.getItem(FC_PREFS_KEY);
      if (!raw) return Object.assign({}, DEFAULT_FC_PREFS);
      const p = JSON.parse(raw) || {};
      const prep = Number(p.prepCountdownSec);
      return {
        prepCountdownSec: (prep === -1 || prep === 0 || prep === 5 || prep === 8 || prep === 12) ? prep : 5,
        autoFinishEnabled: p.autoFinishEnabled !== false,
        voiceStyle: p.voiceStyle === 'concise' ? 'concise' : 'detailed',
        earconEnabled: p.earconEnabled !== false,
        voiceRate: Number(p.voiceRate) > 1.1 ? 1.25 : 1.05,
        tempoMode: (p.tempoMode === '201' || p.tempoMode === '311') ? p.tempoMode : 'off',
        multiSetEnabled: p.multiSetEnabled !== false,
        gestureEnabled: p.gestureEnabled !== false,
        antiPasserbyEnabled: p.antiPasserbyEnabled !== false
      };
    } catch (e) {
      return Object.assign({}, DEFAULT_FC_PREFS);
    }
  }

  function saveFcPrefs() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage.setItem) {
        localStorage.setItem(FC_PREFS_KEY, JSON.stringify({
          prepCountdownSec: state.prepCountdownSec,
          autoFinishEnabled: state.autoFinishEnabled,
          voiceStyle: state.voiceStyle,
          earconEnabled: state.earconEnabled,
          voiceRate: state.voiceRate,
          tempoMode: state.tempoMode,
          multiSetEnabled: state.multiSetEnabled,
          gestureEnabled: state.gestureEnabled,
          antiPasserbyEnabled: state.antiPasserbyEnabled
        }));
      }
    } catch (e) {}
  }

  const initPrefs = loadFcPrefs();

  const state = {
    open: false,
    exerciseId: 'barbell_back_squat',
    mode: 'camera', // camera | video | audio
    viewMode: 'auto', // auto | oblique | side | front
    facingMode: 'environment', // user | environment
    voiceEnabled: true,
    prepCountdownSec: initPrefs.prepCountdownSec,
    prepLeftSec: 0,
    prepTimerId: 0,
    awaitingLock: false,
    autoFinishEnabled: initPrefs.autoFinishEnabled,
    voiceStyle: initPrefs.voiceStyle,
    earconEnabled: initPrefs.earconEnabled,
    voiceRate: initPrefs.voiceRate,
    tempoMode: initPrefs.tempoMode,
    multiSetEnabled: initPrefs.multiSetEnabled,
    gestureEnabled: initPrefs.gestureEnabled,
    antiPasserbyEnabled: initPrefs.antiPasserbyEnabled,
    standbyActive: false,
    standbySinceMs: 0,
    standbyStableSinceMs: -1,
    standbyHrNotified: false,
    setCycleNum: 1,
    videoDevices: [],
    activeDeviceId: '',
    activeLensLabel: '',
    activeZoom: null,
    tilt: { rollDeg: 0, pitchUpDeg: 0, active: false, simulated: false },
    loadingModel: false,
    modelReady: false,
    modelError: '',
    running: false,
    startingCamera: false,
    analyzingVideo: false,
    videoNeedsPlay: false,
    videoUrl: '',
    videoDuration: 0,
    videoProgress: 0,
    stream: null,
    wakeLock: null,
    rafId: 0,
    mediaSeq: 0,
    aiSeq: 0,
    lastMediaPipeTs: 0,
    lastDetectMs: 0,
    lastVideoTime: -1,
    prevLandmarks: null,
    prevWorldLandmarks: null,
    targetLocker: createTargetLocker(),
    sonar: createSonarState(),
    gestureDetector: createGestureDetector(),
    tracker: createSessionTracker('squat'),
    voiceCoach: createVoiceCoach(),
    autoFinish: createAutoFinishState(),
    tempoCoach: createTempoCoach(),
    audioCoach: {
      running: false,
      phase: 'idle',
      rep: 0,
      targetReps: 10,
      targetHoldSec: 45,
      tempo: '311',
      restSec: 90,
      restLeftSec: 0,
      holdElapsedSec: 0,
      stepIdx: 0,
      timerId: 0,
      hrReadyNotified: false,
      peakBpm: 0,
      completedSet: false,
      syncedSetLabel: ''
    },
    voiceLog: [],
    lastEval: null,
    lastVoiceAt: 0,
    voiceByCode: Object.create(null),
    aiLoading: false,
    aiResult: null,
    aiError: '',
    detector: null,
    mockDetector: null,
    lastCtx: null,
    lastReport: null
  };

  let _audioCtx = null;

  function unlockAudioCtx() {
    try {
      const AC = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) || null;
      if (!AC) return null;
      if (!_audioCtx) _audioCtx = new AC();
      if (_audioCtx.state === 'suspended' && typeof _audioCtx.resume === 'function') {
        _audioCtx.resume().catch(function () {});
      }
      return _audioCtx;
    } catch (e) {
      return null;
    }
  }

  function playEarcon(kind) {
    if (!state.earconEnabled) return false;
    try {
      const ac = unlockAudioCtx();
      if (!ac || typeof ac.createOscillator !== 'function' || typeof ac.createGain !== 'function') return false;
      const now = ac.currentTime || 0;
      const tone = function (freq, offsetSec, durSec, type, vol) {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now + offsetSec);
        gain.gain.setValueAtTime(0.0001, now + offsetSec);
        gain.gain.exponentialRampToValueAtTime(vol || 0.12, now + offsetSec + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offsetSec + durSec);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now + offsetSec);
        osc.stop(now + offsetSec + durSec + 0.02);
      };
      if (kind === 'fault') {
        tone(310, 0, 0.09, 'triangle', 0.14);
        tone(240, 0.11, 0.11, 'triangle', 0.14);
      } else if (kind === 'confirm') {
        tone(660, 0, 0.09, 'sine', 0.12);
        tone(880, 0.09, 0.13, 'sine', 0.13);
      } else if (kind === 'rep') {
        tone(540, 0, 0.06, 'sine', 0.09);
      } else if (kind === 'tick') {
        tone(760, 0, 0.045, 'sine', 0.08);
      } else if (kind === 'start') {
        tone(520, 0, 0.08, 'sine', 0.12);
        tone(780, 0.09, 0.14, 'sine', 0.14);
      } else if (kind === 'done') {
        tone(523, 0, 0.09, 'sine', 0.12);
        tone(659, 0.1, 0.09, 'sine', 0.12);
        tone(784, 0.2, 0.18, 'sine', 0.14);
      } else {
        return false;
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function getExercise(ctx, exId) {
    const map = (ctx && ctx.EXERCISE_MAP) || (global.FitCraftData && global.FitCraftData.EXERCISE_MAP) || {};
    return map[exId] || { id: exId, name: exId, pattern: 'isolation', steps: [], mistakes: [], breathing: '' };
  }

  function getAllExercises(ctx) {
    if (ctx && typeof ctx.getAllExercises === 'function') return ctx.getAllExercises();
    return (global.FitCraftData && global.FitCraftData.EXERCISES) || [];
  }

  function acquireCoachWakeLock() {
    try {
      if (typeof navigator !== 'undefined' && navigator.wakeLock && typeof navigator.wakeLock.request === 'function' && !state.wakeLock) {
        navigator.wakeLock.request('screen').then(function (sentinel) {
          state.wakeLock = sentinel;
          if (sentinel && typeof sentinel.addEventListener === 'function') {
            sentinel.addEventListener('release', function () {
              if (state.wakeLock === sentinel) state.wakeLock = null;
            });
          }
        }).catch(function () {});
      }
    } catch (e) {}
  }

  function releaseCoachWakeLock() {
    if (state.wakeLock && typeof state.wakeLock.release === 'function') {
      try { state.wakeLock.release().catch(function () {}); } catch (e) {}
    }
    state.wakeLock = null;
  }

  function formatClockTime() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
  }

  function renderVoiceLogInnerHtml() {
    if (!state.voiceLog.length) {
      return '<div class="fs-11 text-muted">🎧 语音教练待命：拍摄时无需看手机，错误会播报怎么改，改对立刻告诉你</div>';
    }
    return state.voiceLog.slice(0, 3).map(function (row) {
      const cls = row.kind === 'fault' ? 'is-fault' : ((row.kind === 'confirm' || row.kind === 'rep') ? 'is-confirm' : '');
      const icon = row.kind === 'fault' ? '⚠️' : (row.kind === 'confirm' ? '🎉' : (row.kind === 'rep' ? '✅' : '🎧'));
      return '<div class="fc-voice-row ' + cls + '"><span class="fs-11 text-muted tabular" style="flex-shrink:0;">' + esc(row.time) + '</span><span>' + icon + ' ' + esc(row.text) + '</span></div>';
    }).join('');
  }

  function syncVoiceLogDOM() {
    const el = typeof document !== 'undefined' ? document.getElementById('fc-voice-log') : null;
    if (el) el.innerHTML = renderVoiceLogInnerHtml();
  }

  function speakFormText(text, ctx, opts) {
    const o = opts || {};
    if (!text) return false;
    if (!o.force && !state.voiceEnabled) return false;
    if (!o.silentEarcon && state.earconEnabled && o.earcon !== false) {
      playEarcon(o.earcon || o.kind);
    }
    const speak = (global.FitCraftWatch && global.FitCraftWatch.speakCoachVoice) || (ctx && ctx.speakCoachVoice);
    state.voiceLog.unshift({ time: formatClockTime(), kind: o.kind || 'status', text: String(text) });
    if (state.voiceLog.length > 6) state.voiceLog = state.voiceLog.slice(0, 6);
    syncVoiceLogDOM();
    if (typeof speak !== 'function') return false;
    speak(String(text), { rate: state.voiceRate });
    return true;
  }

  function cancelFormSpeech() {
    try {
      const synth = (typeof window !== 'undefined' && window.speechSynthesis) || (typeof global !== 'undefined' && global.speechSynthesis) || null;
      if (synth && typeof synth.cancel === 'function') synth.cancel();
    } catch (e) {}
  }

  function maybeSpeakCue(cue, ctx) {
    if (!state.voiceEnabled || !cue || !cue.voice) return false;
    const now = Date.now();
    if (now - state.lastVoiceAt < VOICE_GLOBAL_COOLDOWN_MS) return false;
    const lastForCode = state.voiceByCode[cue.code] || 0;
    if (now - lastForCode < VOICE_ISSUE_COOLDOWN_MS) return false;
    state.lastVoiceAt = now;
    state.voiceByCode[cue.code] = now;
    return speakFormText(cue.voice, ctx, { kind: 'fault' });
  }

  let modelLoadPromise = null;

  async function ensurePoseLandmarker() {
    if (state.mockDetector) {
      state.modelReady = true;
      state.modelError = '';
      return state.mockDetector;
    }
    if (state.detector) {
      state.modelReady = true;
      return state.detector;
    }
    if (modelLoadPromise) return modelLoadPromise;
    state.loadingModel = true;
    state.modelError = '';
    setStatusBanner(state.stream
      ? '摄像头已开启，正在加载本地姿态模型（约 15MB，首次需数秒，后续离线秒开）...'
      : '正在懒加载本地姿态模型（约 15MB，仅首次联网下载，后续离线秒开）...', 'warn');
    modelLoadPromise = (async function () {
      try {
        const bundleUrl = resolveMlUrl('vision_bundle.mjs');
        const wasmDir = resolveMlUrl('wasm').replace(/\/+$/, '');
        const taskUrl = resolveMlUrl('pose_landmarker_lite.task');
        const mod = await import(bundleUrl);
        const FilesetResolver = mod.FilesetResolver;
        const PoseLandmarker = mod.PoseLandmarker;
        if (!FilesetResolver || !PoseLandmarker) throw new Error('模型运行库导出异常');
        const vision = await FilesetResolver.forVisionTasks(wasmDir);
        let det = null;
        try {
          det = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: taskUrl, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numPoses: 2,
            minPoseDetectionConfidence: 0.5,
            minPosePresenceConfidence: 0.5,
            minTrackingConfidence: 0.5
          });
        } catch (gpuErr) {
          det = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: taskUrl, delegate: 'CPU' },
            runningMode: 'VIDEO',
            numPoses: 2,
            minPoseDetectionConfidence: 0.5,
            minPosePresenceConfidence: 0.5,
            minTrackingConfidence: 0.5
          });
        }
        state.detector = det;
        state.modelReady = true;
        state.loadingModel = false;
        return det;
      } catch (err) {
        state.loadingModel = false;
        state.modelReady = false;
        state.modelError = (err && err.message) || '本地姿态模型加载失败';
        setStatusBanner('模型加载失败：' + state.modelError + '（请检查网络后重试）', 'danger');
        return null;
      } finally {
        modelLoadPromise = null;
      }
    })();
    return modelLoadPromise;
  }

  // ==================================================================
  // 3. Canvas Rendering & Keyframe Strip Capture
  // ==================================================================
  function drawSkeletonOverlay(canvas, video, lms, evalRes, mirror) {
    if (!canvas || !canvas.getContext) return;
    const vw = (video && video.videoWidth) || 640;
    const vh = (video && video.videoHeight) || 480;
    if (canvas.width !== vw || canvas.height !== vh) {
      canvas.width = vw;
      canvas.height = vh;
    }
    const ctx2 = canvas.getContext('2d');
    ctx2.clearRect(0, 0, vw, vh);

    // Subtle vertical/horizontal reference grid lines
    ctx2.save();
    ctx2.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx2.lineWidth = 1;
    ctx2.setLineDash([6, 6]);
    ctx2.beginPath();
    ctx2.moveTo(vw / 2, 0); ctx2.lineTo(vw / 2, vh);
    ctx2.moveTo(0, vh * 0.5); ctx2.lineTo(vw, vh * 0.5);
    ctx2.stroke();
    ctx2.restore();

    if (!Array.isArray(lms) || lms.length < 29) return;
    const badSet = new Set((evalRes && evalRes.badJoints) || []);
    const px = function (pt) { return mirror ? (1 - pt.x) * vw : pt.x * vw; };
    const py = function (pt) { return pt.y * vh; };

    ctx2.save();
    ctx2.lineCap = 'round';
    POSE_EDGES.forEach(function (pair) {
      const a = lms[pair[0]], b = lms[pair[1]];
      if (!a || !b || !visOk(a, 0.35) || !visOk(b, 0.35)) return;
      const isBad = badSet.has(pair[0]) || badSet.has(pair[1]);
      ctx2.strokeStyle = isBad ? '#ef4444' : '#10b981';
      ctx2.lineWidth = isBad ? 5 : 3.5;
      ctx2.beginPath();
      ctx2.moveTo(px(a), py(a));
      ctx2.lineTo(px(b), py(b));
      ctx2.stroke();
    });

    const keyIds = [LM.L_SH, LM.R_SH, LM.L_EL, LM.R_EL, LM.L_WR, LM.R_WR, LM.L_HIP, LM.R_HIP, LM.L_KN, LM.R_KN, LM.L_AN, LM.R_AN];
    keyIds.forEach(function (id) {
      const pt = lms[id];
      if (!pt || !visOk(pt, 0.35)) return;
      const isBad = badSet.has(id);
      ctx2.fillStyle = isBad ? '#ef4444' : '#ffffff';
      ctx2.strokeStyle = isBad ? '#7f1d1d' : '#0f766e';
      ctx2.lineWidth = 2;
      ctx2.beginPath();
      ctx2.arc(px(pt), py(pt), isBad ? 7 : 5, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.stroke();
    });

    // Angle readout badge directly next to primary vertex
    if (evalRes && evalRes.primaryAngle !== null && evalRes.primaryAngle !== undefined) {
      const s = pickBestSide(lms);
      const prof = state.tracker && state.tracker.profile;
      const vertex = (prof === 'squat' || prof === 'lunge') ? s.kn
        : (prof === 'hinge' || prof === 'plank' || prof === 'glute') ? s.hip
          : (prof === 'lat_raise') ? s.sh
            : s.el;
      if (vertex && visOk(vertex, 0.35)) {
        const vx = clamp(px(vertex) + 12, 8, vw - 76);
        const vy = clamp(py(vertex) - 10, 22, vh - 8);
        const txt = evalRes.primaryAngle + '°';
        ctx2.font = 'bold 16px system-ui, sans-serif';
        const tw = ctx2.measureText(txt).width;
        ctx2.fillStyle = evalRes.issues.length ? 'rgba(185,28,28,0.88)' : 'rgba(15,118,110,0.88)';
        ctx2.fillRect(vx - 6, vy - 18, tw + 12, 24);
        ctx2.fillStyle = '#ffffff';
        ctx2.fillText(txt, vx, vy);
      }
    }
    ctx2.restore();
  }

  function captureAnnotatedTile(video, overlayCanvas, label, mirror) {
    if (typeof document === 'undefined' || !video || !video.videoWidth) return null;
    try {
      const c = document.createElement('canvas');
      c.width = KEYFRAME_W;
      c.height = KEYFRAME_H;
      const g = c.getContext('2d');
      g.fillStyle = '#0f172a';
      g.fillRect(0, 0, KEYFRAME_W, KEYFRAME_H);

      const scale = Math.min(KEYFRAME_W / video.videoWidth, KEYFRAME_H / video.videoHeight);
      const dw = video.videoWidth * scale;
      const dh = video.videoHeight * scale;
      const dx = (KEYFRAME_W - dw) / 2;
      const dy = (KEYFRAME_H - dh) / 2;

      g.save();
      if (mirror) {
        g.translate(dx + dw, dy);
        g.scale(-1, 1);
        g.drawImage(video, 0, 0, dw, dh);
      } else {
        g.drawImage(video, dx, dy, dw, dh);
      }
      g.restore();

      if (overlayCanvas && overlayCanvas.width) {
        g.drawImage(overlayCanvas, dx, dy, dw, dh);
      }

      g.fillStyle = 'rgba(15,23,42,0.82)';
      g.fillRect(8, 8, Math.min(KEYFRAME_W - 16, label.length * 14 + 20), 26);
      g.fillStyle = '#ffffff';
      g.font = 'bold 13px system-ui, sans-serif';
      g.fillText(label, 16, 26);
      return c.toDataURL('image/jpeg', 0.72);
    } catch (e) {
      return null;
    }
  }

  function maybeCaptureKeyframes(video, overlayCanvas, evalRes, mirror, tSec) {
    const tr = state.tracker;
    if (!tr || !evalRes || !evalRes.valid || evalRes.primaryAngle === null) return;
    if (tr.totalFrames % 3 !== 1 && evalRes.issues.length === 0) return;

    const kf = tr.keyframes;
    const ang = evalRes.primaryAngle;
    if (!kf.top || ang > kf.top.angle + 2) {
      const url = captureAnnotatedTile(video, overlayCanvas, '起始/顶点 · ' + ang + '°', mirror);
      if (url) kf.top = { dataUrl: url, angle: ang, label: '起始/顶点', tSec: round1(tSec || 0) };
    }
    if (!kf.bottom || ang < kf.bottom.angle - 2) {
      const url = captureAnnotatedTile(video, overlayCanvas, '最低/发力 · ' + ang + '°', mirror);
      if (url) kf.bottom = { dataUrl: url, angle: ang, label: '最低/发力点', tSec: round1(tSec || 0) };
    }
    if (evalRes.issues.length > 0 && (!kf.worst || evalRes.score < kf.worst.score)) {
      const topTxt = evalRes.issues[0].voice || evalRes.issues[0].text;
      const url = captureAnnotatedTile(video, overlayCanvas, '异常帧 · ' + String(topTxt).slice(0, 10), mirror);
      if (url) kf.worst = { dataUrl: url, score: evalRes.score, text: topTxt, label: '最明显问题帧', tSec: round1(tSec || 0) };
    } else if (!kf.worst && kf.bottom && tr.totalFrames > 15) {
      kf.worst = { dataUrl: kf.bottom.dataUrl, score: evalRes.score, text: '全程未触发明显告警', label: '中程参考帧', tSec: round1(tSec || 0) };
    }
  }

  function buildKeyframeStripDataUrl(keyframes) {
    if (typeof document === 'undefined' || !keyframes) return Promise.resolve('');
    const tiles = [keyframes.top, keyframes.bottom, keyframes.worst].filter(function (x) { return x && x.dataUrl; });
    if (!tiles.length) return Promise.resolve('');
    const loadImg = function (src) {
      return new Promise(function (resolve) {
        const img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { resolve(null); };
        img.src = src;
      });
    };
    return Promise.all(tiles.map(function (t) { return loadImg(t.dataUrl); })).then(function (imgs) {
      const valid = imgs.filter(Boolean);
      if (!valid.length) return '';
      const c = document.createElement('canvas');
      c.width = KEYFRAME_W * valid.length;
      c.height = KEYFRAME_H;
      const g = c.getContext('2d');
      g.fillStyle = '#0f172a';
      g.fillRect(0, 0, c.width, c.height);
      valid.forEach(function (img, i) { g.drawImage(img, i * KEYFRAME_W, 0, KEYFRAME_W, KEYFRAME_H); });
      return c.toDataURL('image/jpeg', 0.78);
    });
  }

  // ==================================================================
  // 4. DOM Partial Updaters (Avoid Full Modal Rebuilds During Video)
  // ==================================================================
  function setStatusBanner(text, level) {
    const el = typeof document !== 'undefined' ? document.getElementById('fc-cue-banner') : null;
    if (!el) return;
    el.className = 'fc-cue-banner ' + (level === 'danger' ? 'is-danger' : (level === 'warn' ? 'is-warn' : 'is-ok'));
    el.textContent = text;
  }

  // Gravity Tilt Sensor & Multi-Lens Wide-Zoom Runtime (P0-1 / P0-2)
  let _motionHandler = null;
  let _orientHandler = null;
  let _gotMotionAt = 0;
  const STANDBY_MIN_REST_MS = 8000;
  const STANDBY_MAX_MS = 300000;

  function getScreenAngle() {
    try {
      if (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number') {
        return screen.orientation.angle;
      }
      if (typeof window !== 'undefined' && typeof window.orientation === 'number') {
        return window.orientation;
      }
    } catch (e) {}
    return 0;
  }

  function requestTiltPermissionInGesture() {
    try {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        DeviceMotionEvent.requestPermission().catch(function () {});
      } else if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission().catch(function () {});
      }
    } catch (e) {}
  }

  function updateSmoothedTilt(res) {
    if (!res || state.tilt.simulated) return;
    if (!state.tilt.active) {
      state.tilt.rollDeg = res.rollDeg;
      state.tilt.pitchUpDeg = res.pitchUpDeg;
      state.tilt.active = true;
    } else {
      state.tilt.rollDeg = round1(state.tilt.rollDeg + (res.rollDeg - state.tilt.rollDeg) * 0.2);
      state.tilt.pitchUpDeg = round1(state.tilt.pitchUpDeg + (res.pitchUpDeg - state.tilt.pitchUpDeg) * 0.2);
    }
  }

  function startTiltSensors() {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    stopTiltSensors();
    _motionHandler = function (ev) {
      if (state.tilt.simulated) return;
      const g = ev && ev.accelerationIncludingGravity;
      if (!g) return;
      const res = computeTiltFromGravity(Number(g.x), Number(g.y), Number(g.z), state.facingMode, getScreenAngle());
      if (res) {
        _gotMotionAt = Date.now();
        updateSmoothedTilt(res);
      }
    };
    _orientHandler = function (ev) {
      if (state.tilt.simulated || (Date.now() - _gotMotionAt < 2000)) return;
      if (!ev || !isFinite(ev.beta) || !isFinite(ev.gamma)) return;
      const res = computeTiltFromOrientation(Number(ev.beta), Number(ev.gamma), state.facingMode);
      if (res) updateSmoothedTilt(res);
    };
    try { window.addEventListener('devicemotion', _motionHandler); } catch (e) {}
    try { window.addEventListener('deviceorientation', _orientHandler); } catch (e) {}
  }

  function stopTiltSensors() {
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      if (_motionHandler) { try { window.removeEventListener('devicemotion', _motionHandler); } catch (e) {} }
      if (_orientHandler) { try { window.removeEventListener('deviceorientation', _orientHandler); } catch (e) {} }
    }
    _motionHandler = null;
    _orientHandler = null;
    if (!state.tilt.simulated) {
      state.tilt.active = false;
      state.tilt.rollDeg = 0;
      state.tilt.pitchUpDeg = 0;
    }
  }

  function setSimulatedTilt(rollDeg, pitchUpDeg) {
    if (rollDeg === null || rollDeg === undefined) {
      state.tilt = { rollDeg: 0, pitchUpDeg: 0, active: false, simulated: false };
    } else {
      state.tilt = { rollDeg: Number(rollDeg) || 0, pitchUpDeg: Number(pitchUpDeg) || 0, active: true, simulated: true };
    }
  }

  function applyWidestZoom(stream) {
    state.activeZoom = null;
    try {
      const track = stream && stream.getVideoTracks && stream.getVideoTracks()[0];
      if (!track || typeof track.getCapabilities !== 'function') return;
      const caps = track.getCapabilities();
      if (caps && caps.zoom && typeof caps.zoom.min === 'number' && caps.zoom.min < 0.99) {
        const minZ = caps.zoom.min;
        if (typeof track.applyConstraints === 'function') {
          track.applyConstraints({ advanced: [{ zoom: minZ }] }).then(function () {
            state.activeZoom = round1(minZ);
            syncTiltStripDOM(state.lastEval);
          }).catch(function () {});
        }
      }
    } catch (e) {}
  }

  function refreshVideoDevices(stream) {
    try {
      const track = stream && stream.getVideoTracks && stream.getVideoTracks()[0];
      const settings = (track && typeof track.getSettings === 'function') ? track.getSettings() : {};
      state.activeDeviceId = (settings && settings.deviceId) || '';
      if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') return;
      navigator.mediaDevices.enumerateDevices().then(function (devs) {
        const vids = (devs || []).filter(function (d) { return d && d.kind === 'videoinput'; });
        const scoreDev = function (d) {
          const lbl = String(d.label || '').toLowerCase();
          let sc = 0;
          if (/ultra|0\.5|0\.6|超广角/.test(lbl)) sc += 30;
          else if (/wide|广角/.test(lbl)) sc += 15;
          if (/back|rear|environment|后/.test(lbl)) sc += 10;
          return sc;
        };
        vids.sort(function (a, b) { return scoreDev(b) - scoreDev(a); });
        state.videoDevices = vids.map(function (d, i) {
          return { deviceId: d.deviceId, label: d.label || ('镜头 ' + (i + 1)) };
        });
        const cur = state.videoDevices.find(function (d) { return d.deviceId === state.activeDeviceId; });
        state.activeLensLabel = cur ? cur.label : '';
        if (state.open && state.mode === 'camera') renderModalControlsState();
      }).catch(function () {});
    } catch (e) {}
  }

  function renderTiltStripInnerHtml(evalRes) {
    const pills = [];
    const roll = Math.round(Math.abs(state.tilt.rollDeg || 0));
    const pitch = Math.round(state.tilt.pitchUpDeg || 0);
    if (state.tilt.active) {
      pills.push('<span class="fc-chip' + (roll >= 7 ? ' is-warn' : '') + '">📐 倾角 ' + (state.tilt.rollDeg >= 0 ? '+' : '') + (Math.round(state.tilt.rollDeg || 0)) + '° · 仰角 ' + pitch + '°</span>');
    } else {
      pills.push('<span class="fc-chip">📐 倾角校正就绪</span>');
    }
    if (evalRes && evalRes.used3D) pills.push('<span class="fc-chip is-ok">🧊 3D骨架</span>');
    if (state.activeZoom && state.activeZoom < 0.99) pills.push('<span class="fc-chip is-ok">🔭 ' + state.activeZoom + '×广角</span>');
    if (state.antiPasserbyEnabled) {
      const locked = Boolean(state.targetLocker && state.targetLocker.anchor);
      pills.push('<span class="fc-chip' + (locked ? ' is-ok' : '') + '">' + (locked ? '🛡️ 主角锁定' : '🛡️ 防路人待机') + '</span>');
    }
    if (evalRes && evalRes.partialOcclusion) pills.push('<span class="fc-chip is-warn">🦾 髋膝容错</span>');
    if (state.gestureEnabled) pills.push('<span class="fc-chip">✋ 单手高举1.5s</span>');
    return pills.join('');
  }

  function syncTiltStripDOM(evalRes) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('fc-tilt-strip');
    if (el) el.innerHTML = renderTiltStripInnerHtml(evalRes);
  }

  function renderReportWrapInPlace(ctx) {
    if (typeof document === 'undefined') return;
    const wrap = document.getElementById('fc-report-wrap');
    if (wrap) wrap.innerHTML = renderReportHtml(ctx || state.lastCtx);
  }

  function syncStandbyOverlayDOM(text, show) {
    if (typeof document === 'undefined') return;
    const ov = document.getElementById('fc-standby-overlay');
    const txt = document.getElementById('fc-standby-txt');
    if (ov) {
      if (show) ov.classList.remove('hidden');
      else ov.classList.add('hidden');
    }
    if (txt && text !== undefined) txt.textContent = text;
  }

  function syncHudDOM(evalRes) {
    if (typeof document === 'undefined') return;
    const tr = state.tracker;
    const repEl = document.getElementById('fc-hud-reps');
    const scoreEl = document.getElementById('fc-hud-score');
    const angEl = document.getElementById('fc-hud-angle');
    const secEl = document.getElementById('fc-hud-secondary');
    const secLbl = document.getElementById('fc-hud-secondary-lbl');
    if (repEl) repEl.textContent = tr.isHold ? (Math.round(tr.holdValidSec) + 's') : String(tr.reps);
    if (scoreEl) {
      const avg = tr.totalFrames > 0 ? Math.round(tr.scoreSum / tr.totalFrames) : 100;
      scoreEl.textContent = (evalRes && evalRes.valid ? evalRes.score : avg) + '分';
    }
    if (angEl) angEl.textContent = (evalRes && evalRes.primaryAngle !== null) ? (evalRes.primaryAngle + '°') : '--';
    if (secEl && evalRes && evalRes.secondaryLabel) {
      if (secLbl) secLbl.textContent = evalRes.secondaryLabel;
      secEl.textContent = evalRes.secondaryVal || '--';
    }
    if (evalRes) {
      if (!evalRes.valid) {
        setStatusBanner('请调整机位，确保目标关节完整入镜', 'warn');
      } else if (evalRes.issues.length > 0) {
        const top = evalRes.issues[0];
        setStatusBanner((top.severity === 'danger' ? '⚠️ ' : '💡 ') + top.text, top.severity);
      } else if (state.voiceCoach && Date.now() < state.voiceCoach.confirmBannerUntilMs && state.voiceCoach.confirmBannerText) {
        setStatusBanner(state.voiceCoach.confirmBannerText, state.voiceCoach.stickyBannerLevel || 'ok');
      } else if (evalRes.partialOcclusion) {
        setStatusBanner('🛡️ 脚踝遮挡中，已启用髋膝容错追踪', 'ok');
      } else {
        setStatusBanner('✅ 姿态标准！保持呼吸与节奏', 'ok');
      }
    }
  }

  function syncVideoProgressDOM(pct) {
    const bar = typeof document !== 'undefined' ? document.getElementById('fc-video-progress-fill') : null;
    const txt = typeof document !== 'undefined' ? document.getElementById('fc-video-progress-txt') : null;
    const p = clamp(Math.round(pct || 0), 0, 100);
    if (bar && bar.style) bar.style.width = p + '%';
    if (txt) txt.textContent = p + '%';
  }

  // ==================================================================
  // 5. Camera, Standby Loop, Audio Coach & Video Replay Analysis
  // ==================================================================
  function resumeNextSetFromStandby() {
    state.standbyActive = false;
    state.standbySinceMs = 0;
    state.standbyStableSinceMs = -1;
    state.standbyHrNotified = false;
    state.setCycleNum += 1;
    syncStandbyOverlayDOM('', false);
    resetSessionTracker();
    renderModalControlsState();
    setStatusBanner('第 ' + state.setCycleNum + ' 组开始！语音教练继续陪练', 'ok');
    if (state.voiceEnabled) {
      speakFormText('第 ' + state.setCycleNum + ' 组开始，继续', state.lastCtx, { kind: 'status', earcon: 'start' });
    } else {
      playEarcon('start');
    }
  }

  function processVideoFrame(video, canvas, timestampMs, mirror, tSec) {
    const det = state.mockDetector || state.detector;
    if (!det || !video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
    const mpTs = Math.max(Math.round(timestampMs), state.lastMediaPipeTs + 1);
    state.lastMediaPipeTs = mpTs;
    let res = null;
    try {
      res = det.detectForVideo(video, mpTs);
    } catch (e) {
      return;
    }
    const poses = (res && res.landmarks) || [];
    const worldPoses = (res && res.worldLandmarks) || [];
    const useAntiPasserby = Boolean(state.mode === 'camera' && state.antiPasserbyEnabled);
    const lockRes = selectLockedPose(state.targetLocker, poses, worldPoses, timestampMs, useAntiPasserby);

    // Passerby occlusion freeze: avoid false faults or premature auto-finish
    if (state.mode === 'camera' && lockRes.status === 'passerby_occluded') {
      if (!state.standbyActive) {
        setStatusBanner('🚶 路人穿镜，已自动屏蔽干扰（保持动作即可）', 'warn');
        syncTiltStripDOM(state.lastEval);
      }
      return;
    }

    const rawLms = lockRes.landmarks;
    const rawWorld = lockRes.worldLandmarks;
    const aspect = video.videoWidth / video.videoHeight;

    // Standby power-saving loop (~2fps, P0-3)
    if (state.standbyActive) {
      const restMs = Date.now() - state.standbySinceMs;
      if (restMs >= STANDBY_MAX_MS) {
        finishCurrentSession();
        return;
      }
      const hr = readWatchHrSnapshot(state.lastCtx);
      if (restMs >= 15000 && hr.connected && hr.recovered && !state.standbyHrNotified) {
        state.standbyHrNotified = true;
        if (state.voiceEnabled) {
          speakFormText('手表心率已回落至 ' + hr.bpm + '，可以准备下一组', state.lastCtx, { kind: 'status', earcon: 'tick' });
        }
      }
      const restSec = Math.floor(restMs / 1000);
      const hrHint = hr.connected ? (' · ❤️ ' + hr.bpm + (hr.recovered ? ' 已恢复' : '/' + hr.readyHr)) : '';
      syncStandbyOverlayDOM('第 ' + state.setCycleNum + ' 组已记录 · 省电待机 ' + restSec + 's' + hrHint + '（走回机位稳住自动开练）', true);

      if (rawLms) {
        const sLms = smoothLandmarks(state.prevLandmarks, rawLms, 0.45);
        state.prevLandmarks = sLms;
        const fHintS = diagnoseFraming(state.tracker.profile, sLms, state.viewMode, aspect, { occlusionTolerant: true });
        drawSkeletonOverlay(canvas, video, sLms, null, mirror);
        if (restMs >= STANDBY_MIN_REST_MS) {
          if (state.gestureEnabled) {
            const gS = stepAirGesture(state.gestureDetector, sLms, null, null, timestampMs);
            if (gS.triggered) {
              resumeNextSetFromStandby();
              return;
            }
          }
          if (fHintS.ok) {
            if (state.standbyStableSinceMs < 0) state.standbyStableSinceMs = timestampMs;
            if (timestampMs - state.standbyStableSinceMs >= 1500) {
              resumeNextSetFromStandby();
              return;
            }
          } else {
            state.standbyStableSinceMs = -1;
          }
        }
      } else {
        drawSkeletonOverlay(canvas, video, null, null, mirror);
        state.standbyStableSinceMs = -1;
      }
      syncTiltStripDOM(state.lastEval);
      return;
    }

    const inPrep = state.mode === 'camera' && state.prepLeftSec > 0;
    const inAwaitLock = state.mode === 'camera' && state.awaitingLock;
    if (!rawLms) {
      drawSkeletonOverlay(canvas, video, null, null, mirror);
      const missHint = diagnoseFraming(state.tracker.profile, null, state.viewMode);
      if (inAwaitLock || inPrep) {
        const sRes = stepPlacementSonar(state.sonar, {
          detected: false, framingHint: missHint, lms: null, tilt: state.tilt,
          facingMode: state.facingMode, autoLockMode: inAwaitLock
        }, timestampMs);
        if (inAwaitLock) {
          const nEl = typeof document !== 'undefined' ? document.getElementById('fc-prep-num') : null;
          if (nEl) nEl.textContent = '🎯';
          setStatusBanner(sRes.bannerText, sRes.bannerLevel);
          if (sRes.text && state.voiceEnabled) speakFormText(sRes.text, state.lastCtx, { kind: 'status' });
        } else {
          setStatusBanner('准备倒计时 ' + state.prepLeftSec + 's · ' + (sRes.cueText || '请退后让身体入镜'), 'warn');
          if (sRes.text && state.voiceEnabled && state.prepLeftSec > 3) speakFormText(sRes.text, state.lastCtx, { kind: 'status' });
        }
        syncTiltStripDOM(null);
        return;
      }
      setStatusBanner(missHint.banner, 'warn');
      if (state.mode === 'camera') {
        const missEv = stepVoiceCoach(state.voiceCoach, {
          detected: false, valid: false, issues: [], repEv: null, tracker: state.tracker, profile: state.tracker.profile,
          framingHint: missHint, voiceStyle: state.voiceStyle
        }, timestampMs);
        if (missEv) {
          setStatusBanner(missEv.bannerText, missEv.bannerLevel);
          speakFormText(missEv.text, state.lastCtx, { kind: missEv.kind });
        }
        const afRes = evaluateAutoFinish(state.autoFinish, {
          enabled: state.autoFinishEnabled,
          detected: false,
          valid: false,
          isHold: state.tracker.isHold,
          reps: state.tracker.reps,
          holdTotalSec: state.tracker.holdTotalSec,
          phase: state.tracker.phase,
          angle: null
        }, timestampMs);
        if (afRes && afRes.trigger) finishCurrentSession(afRes.reason);
      }
      syncTiltStripDOM(null);
      return;
    }

    const lms = smoothLandmarks(state.prevLandmarks, rawLms, 0.45);
    state.prevLandmarks = lms;
    const wLms = rawWorld ? smoothLandmarks(state.prevWorldLandmarks, rawWorld, 0.45) : null;
    if (rawWorld) state.prevWorldLandmarks = wLms;

    const evalRes = evaluatePoseFrame(state.tracker.profile, lms, {
      viewMode: state.viewMode,
      aspect: aspect,
      worldLandmarks: wLms,
      rollDeg: state.tilt.rollDeg,
      pitchUpDeg: state.tilt.pitchUpDeg,
      facingMode: state.facingMode,
      occlusionTolerant: true
    });
    state.lastEval = evalRes;
    const framingHint = diagnoseFraming(state.tracker.profile, lms, state.viewMode, aspect, { occlusionTolerant: true });

    if (inAwaitLock || inPrep) {
      drawSkeletonOverlay(canvas, video, lms, evalRes, mirror);
      const sRes = stepPlacementSonar(state.sonar, {
        detected: true, framingHint: framingHint, lms: lms, tilt: state.tilt,
        facingMode: state.facingMode, autoLockMode: inAwaitLock
      }, timestampMs);
      if (inAwaitLock) {
        if (sRes.locked) {
          state.awaitingLock = false;
          clearPrepCountdownDOM();
          resetSessionTracker();
          setStatusBanner('✅ 机位锁定！开始动作', 'ok');
          if (state.voiceEnabled) speakFormText('机位锁定！开始动作', state.lastCtx, { kind: 'status', earcon: 'start' });
          else playEarcon('start');
        } else {
          const nEl = typeof document !== 'undefined' ? document.getElementById('fc-prep-num') : null;
          if (nEl) nEl.textContent = sRes.progressPct > 0 ? (sRes.progressPct + '%') : '🎯';
          setStatusBanner(sRes.bannerText, sRes.bannerLevel);
          if (sRes.text && state.voiceEnabled) speakFormText(sRes.text, state.lastCtx, { kind: 'status' });
        }
      } else {
        if (!framingHint.ok || sRes.cueText) setStatusBanner('准备 ' + state.prepLeftSec + 's · ' + (sRes.cueText || framingHint.banner), 'warn');
        else if (framingHint.viewMismatch) setStatusBanner('准备 ' + state.prepLeftSec + 's · ' + framingHint.banner, 'warn');
        else setStatusBanner('准备倒计时 ' + state.prepLeftSec + 's · ✅ 机位完美，准备开始', 'ok');
        if (sRes.text && state.voiceEnabled && state.prepLeftSec > 3) speakFormText(sRes.text, state.lastCtx, { kind: 'status' });
      }
      syncTiltStripDOM(evalRes);
      return;
    }

    // Air salute gesture check (only in ready phase, P0-3)
    if (state.mode === 'camera' && state.gestureEnabled && state.tracker.phase === 'ready') {
      const gRes = stepAirGesture(state.gestureDetector, lms, evalRes, state.tracker, timestampMs);
      if (gRes.triggered) {
        if (state.tracker.reps >= 1 || state.tracker.holdValidSec >= 5) {
          finishCurrentSession('gesture');
        } else {
          resetSessionTracker();
          playEarcon('tick');
          speakFormText('已隔空清零重计', state.lastCtx, { kind: 'status' });
          setStatusBanner('✋ 已隔空清零重计', 'ok');
        }
        return;
      }
      if (gRes.holding) {
        drawSkeletonOverlay(canvas, video, lms, evalRes, mirror);
        setStatusBanner('✋ 隔空手势识别中 ' + gRes.progressPct + '%（保持单手高举）', 'warn');
        syncTiltStripDOM(evalRes);
        return;
      }
    }

    const trackTs = state.mode === 'video' ? Math.round((tSec || 0) * 1000) : timestampMs;
    const repEv = updateTracker(state.tracker, evalRes, trackTs);
    drawSkeletonOverlay(canvas, video, lms, evalRes, mirror);
    syncHudDOM(evalRes);
    syncTiltStripDOM(evalRes);
    maybeCaptureKeyframes(video, canvas, evalRes, mirror, tSec);

    if (state.mode === 'camera') {
      const vEv = stepVoiceCoach(state.voiceCoach, {
        detected: true,
        valid: evalRes.valid,
        issues: evalRes.issues,
        repEv: repEv,
        tracker: state.tracker,
        profile: state.tracker.profile,
        framingHint: framingHint,
        voiceStyle: state.voiceStyle
      }, timestampMs);
      if (vEv) {
        if (state.voiceCoach && (vEv.kind !== 'status' || vEv.code === 'body_locked' || vEv.code === 'view_mismatch')) {
          state.voiceCoach.confirmBannerText = vEv.bannerText;
          state.voiceCoach.stickyBannerLevel = vEv.bannerLevel;
          state.voiceCoach.confirmBannerUntilMs = Date.now() + ((vEv.kind === 'confirm' || vEv.kind === 'fault') ? 2400 : 2000);
        }
        setStatusBanner(vEv.bannerText, vEv.bannerLevel);
        speakFormText(vEv.text, state.lastCtx, { kind: vEv.kind });
      } else if (state.tempoMode !== 'off' && state.voiceEnabled && timestampMs >= state.voiceCoach.lastSpokenEndEstMs) {
        const th = getThresholds(state.tracker.profile);
        const tEv = stepTempoCoach(state.tempoCoach, {
          tempoMode: state.tempoMode,
          phase: state.tracker.phase,
          eccOnAsc: Boolean(th && th.eccOnAsc),
          isHold: state.tracker.isHold,
          valid: evalRes.valid
        }, timestampMs);
        if (tEv) {
          speakFormText(tEv.text, state.lastCtx, { kind: 'status', earcon: tEv.earcon });
        }
      }
      const afRes = evaluateAutoFinish(state.autoFinish, {
        enabled: state.autoFinishEnabled,
        detected: true,
        valid: evalRes.valid,
        isHold: state.tracker.isHold,
        reps: state.tracker.reps,
        holdTotalSec: state.tracker.holdTotalSec,
        phase: state.tracker.phase,
        angle: evalRes.primaryAngle
      }, timestampMs);
      if (afRes && afRes.trigger) finishCurrentSession(afRes.reason);
    }
  }

  function loopDetect() {
    if (!state.running && !state.analyzingVideo) return;
    const video = document.getElementById('fc-video');
    const canvas = document.getElementById('fc-canvas');
    if (!video || !canvas) { stop(); return; }

    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const minInterval = state.standbyActive ? 500 : (state.mode === 'video' ? 65 : 55);
    if (state.mode === 'video') {
      if (video.ended || (state.videoDuration > 0 && video.currentTime >= state.videoDuration - 0.05)) {
        syncVideoProgressDOM(100);
        finishCurrentSession();
        return;
      }
      if (video.currentTime !== state.lastVideoTime && now - state.lastDetectMs >= minInterval) {
        state.lastVideoTime = video.currentTime;
        state.lastDetectMs = now;
        processVideoFrame(video, canvas, now, false, video.currentTime);
        if (state.videoDuration > 0) syncVideoProgressDOM((video.currentTime / state.videoDuration) * 100);
      }
    } else if (now - state.lastDetectMs >= minInterval) {
      state.lastDetectMs = now;
      processVideoFrame(video, canvas, now, state.facingMode === 'user', (now) / 1000);
    }
    if (typeof requestAnimationFrame === 'function') {
      state.rafId = requestAnimationFrame(loopDetect);
    }
  }

  async function startCamera(ctx, overrideDeviceId) {
    stopMediaOnly();
    const seq = ++state.mediaSeq;
    state.aiSeq += 1;
    state.startingCamera = true;
    state.standbyActive = false;
    state.awaitingLock = false;
    state.setCycleNum = 1;
    const startWall = Date.now();
    state.lastCtx = ctx || state.lastCtx;
    state.mode = 'camera';
    state.lastReport = null;
    state.aiResult = null;
    state.aiError = '';
    resetSessionTracker();
    renderModalBodyInPlace();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      state.startingCamera = false;
      renderModalControlsState();
      setStatusBanner('当前浏览器不支持摄像头（需 HTTPS 安全环境且允许相机权限）', 'danger');
      return false;
    }

    // Unlock mobile Bluetooth earphone TTS synchronously inside user gesture before any await
    if (state.voiceEnabled) {
      const curEx = getExercise(state.lastCtx, state.exerciseId);
      speakFormText('正在开启' + curEx.name + '实时语音纠错，请准备入镜', state.lastCtx, { kind: 'status' });
    }

    // Launch model load and camera permission/stream in parallel inside user gesture
    const modelPromise = ensurePoseLandmarker();

    try {
      let stream;
      const vidConstraint = overrideDeviceId
        ? { deviceId: { exact: overrideDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
        : { facingMode: state.facingMode, width: { ideal: 640 }, height: { ideal: 480 } };
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: vidConstraint, audio: false });
      } catch (cErr) {
        const cn = (cErr && cErr.name) || '';
        if (cn === 'OverconstrainedError' || cn === 'ConstraintNotSatisfiedError' || overrideDeviceId) {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: state.facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false
          }).catch(function () {
            return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          });
        } else {
          throw cErr;
        }
      }
      if (seq !== state.mediaSeq || !state.open || state.mode !== 'camera') {
        if (stream && stream.getTracks) stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
        return false;
      }
      state.stream = stream;
      acquireCoachWakeLock();
      applyWidestZoom(stream);
      refreshVideoDevices(stream);
      startTiltSensors();
      const video = document.getElementById('fc-video');
      if (video) {
        video.srcObject = stream;
        video.muted = true;
        if (state.facingMode === 'user') video.classList.add('is-mirrored');
        else video.classList.remove('is-mirrored');
        await video.play().catch(function () {});
      }
      if (!state.modelReady && !state.mockDetector) {
        setStatusBanner('摄像头已开启，正在加载本地姿态模型（约 15MB，首次需数秒，后续离线秒开）...', 'warn');
      }

      const det = await modelPromise;
      if (!det || seq !== state.mediaSeq || !state.open || state.mode !== 'camera') {
        if (seq === state.mediaSeq) {
          const savedErr = state.modelError;
          stopMediaOnly();
          if (!det && savedErr) {
            setStatusBanner('模型加载失败：' + savedErr + '（请检查网络后重试）', 'danger');
          }
          renderModalControlsState();
        }
        return false;
      }

      state.startingCamera = false;
      state.running = true;
      renderModalControlsState();
      if (state.prepCountdownSec === -1) {
        state.awaitingLock = true;
        state.sonar = createSonarState();
        const ov = typeof document !== 'undefined' ? document.getElementById('fc-prep-overlay') : null;
        const numEl = typeof document !== 'undefined' ? document.getElementById('fc-prep-num') : null;
        const lblEl = ov ? ov.querySelector('.fc-prep-lbl') : null;
        if (ov) ov.classList.remove('hidden');
        if (numEl) numEl.textContent = '🎯';
        if (lblEl) lblEl.textContent = '入镜站稳 1.5s 自动开练';
        setStatusBanner('语音声呐已开启：请靠好手机走到动作位', 'warn');
        if (state.voiceEnabled) {
          speakFormText('语音声呐已开启，靠好手机走到动作位，机位稳住后自动开练', state.lastCtx, { kind: 'status', earcon: 'tick' });
        }
      } else if (state.prepCountdownSec > 0) {
        state.prepLeftSec = state.prepCountdownSec;
        state.sonar = createSonarState();
        const ov = typeof document !== 'undefined' ? document.getElementById('fc-prep-overlay') : null;
        const numEl = typeof document !== 'undefined' ? document.getElementById('fc-prep-num') : null;
        const lblEl = ov ? ov.querySelector('.fc-prep-lbl') : null;
        if (ov) ov.classList.remove('hidden');
        if (numEl) numEl.textContent = String(state.prepLeftSec);
        if (lblEl) lblEl.textContent = '请走到动作位准备';
        setStatusBanner('准备倒计时 ' + state.prepLeftSec + ' 秒，请走到动作位调整站姿', 'warn');
        if (state.voiceEnabled) {
          speakFormText('就绪，请走到动作位，' + state.prepLeftSec + ' 秒后开始', state.lastCtx, { kind: 'status', earcon: 'tick' });
        }
        state.prepTimerId = setInterval(function () {
          if (!state.running || seq !== state.mediaSeq) {
            clearPrepCountdownDOM();
            return;
          }
          state.prepLeftSec = Math.max(0, state.prepLeftSec - 1);
          const nEl = typeof document !== 'undefined' ? document.getElementById('fc-prep-num') : null;
          if (nEl) nEl.textContent = String(state.prepLeftSec);
          if (state.prepLeftSec > 0) {
            setStatusBanner('准备倒计时 ' + state.prepLeftSec + ' 秒，请走到动作位调整站姿', 'warn');
            if (state.prepLeftSec <= 3) {
              if (state.voiceEnabled) speakFormText(String(state.prepLeftSec), state.lastCtx, { kind: 'status', earcon: 'tick' });
              else playEarcon('tick');
            }
          } else {
            clearPrepCountdownDOM();
            resetSessionTracker();
            setStatusBanner('开始动作！语音教练全程陪练', 'ok');
            if (state.voiceEnabled) speakFormText('开始动作', state.lastCtx, { kind: 'status', earcon: 'start' });
            else playEarcon('start');
          }
        }, 1000);
      } else {
        setStatusBanner('摄像头已开启，请站入画面开始动作', 'ok');
        if (Date.now() - startWall >= 1800) {
          speakFormText('摄像头已就绪，请退后让身体完整入镜', state.lastCtx, { kind: 'status' });
        }
      }
      state.lastDetectMs = 0;
      if (typeof requestAnimationFrame === 'function') state.rafId = requestAnimationFrame(loopDetect);
      return true;
    } catch (err) {
      if (seq === state.mediaSeq) state.startingCamera = false;
      renderModalControlsState();
      const name = (err && err.name) || '';
      const msg = name === 'NotAllowedError' ? '未授予摄像头权限，请在浏览器地址栏允许相机访问后重试'
        : name === 'NotFoundError' ? '未检测到可用摄像头设备，可切换到「视频回放分析」'
          : name === 'NotReadableError' ? '摄像头正被其他应用占用，请关闭占用相机的应用后重试'
            : ((err && err.message) || '摄像头启动失败');
      setStatusBanner(msg, 'danger');
      return false;
    }
  }

  async function startVideoAnalysis(file, ctx) {
    if (!file) return false;
    stopMediaOnly();
    const seq = ++state.mediaSeq;
    state.aiSeq += 1;
    state.videoNeedsPlay = false;
    state.lastCtx = ctx || state.lastCtx;
    state.mode = 'video';
    state.lastReport = null;
    state.aiResult = null;
    state.aiError = '';
    resetSessionTracker();
    if (state.videoUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(state.videoUrl); } catch (e) {}
    }
    state.videoUrl = (typeof URL !== 'undefined' && URL.createObjectURL) ? URL.createObjectURL(file) : '';
    renderModalBodyInPlace();

    const det = await ensurePoseLandmarker();
    if (!det || seq !== state.mediaSeq || !state.open || state.mode !== 'video') return false;

    const video = document.getElementById('fc-video');
    if (!video || !state.videoUrl) return false;
    video.srcObject = null;
    video.src = state.videoUrl;
    video.muted = true;
    video.classList.remove('is-mirrored');
    video.onloadedmetadata = function () {
      if (seq !== state.mediaSeq || !state.open || state.mode !== 'video') return;
      state.videoDuration = Number.isFinite(video.duration) ? video.duration : 0;
      state.analyzingVideo = true;
      state.lastVideoTime = -1;
      state.lastDetectMs = 0;
      renderModalControlsState();
      setStatusBanner('正在逐帧分析视频（本地推理，不上传原视频）...', 'warn');
      video.play().catch(function () {
        if (seq !== state.mediaSeq) return;
        state.videoNeedsPlay = true;
        video.controls = true;
        renderModalControlsState();
        setStatusBanner('浏览器拦截了自动播放，请点击下方「▶ 点击播放并开始分析」按钮', 'warn');
      });
      if (typeof requestAnimationFrame === 'function') state.rafId = requestAnimationFrame(loopDetect);
    };
    video.onerror = function () {
      if (seq !== state.mediaSeq) return;
      setStatusBanner('无法读取该视频格式，请选择常见 MP4 / MOV 短视频（建议 5–20 秒）', 'danger');
    };
    return true;
  }

  // Camera-free Audio-Only Coach Runtime (P2)
  function seedAudioTargetFromActiveSet(ctx) {
    const c = ctx || state.lastCtx;
    const ex = getExercise(c, state.exerciseId);
    const prof = resolveProfile(state.exerciseId, ex);
    const meta = PROFILE_META[prof] || PROFILE_META.generic;
    const match = findMatchingActiveSet(c, state.exerciseId);
    if (match && match.set) {
      if (meta.isHold) state.audioCoach.targetHoldSec = clamp(Math.round(Number(match.set.reps) || 45), 10, 180);
      else state.audioCoach.targetReps = clamp(Math.round(Number(match.set.reps) || parseInt(match.item.targetReps, 10) || 10), 1, 50);
      if (match.item && Number(match.item.restSec) > 0) state.audioCoach.restSec = clamp(Math.round(Number(match.item.restSec)), 30, 300);
    }
  }

  function syncAudioStageDOM(ctx) {
    if (typeof document === 'undefined') return;
    const ac = state.audioCoach;
    const ex = getExercise(ctx || state.lastCtx, state.exerciseId);
    const meta = PROFILE_META[resolveProfile(state.exerciseId, ex)] || PROFILE_META.generic;
    const phaseEl = document.getElementById('fc-audio-phase');
    const cntEl = document.getElementById('fc-audio-counter');
    const hrEl = document.getElementById('fc-audio-hr');
    const ctrlEl = document.getElementById('fc-audio-controls-row');
    const phaseMap = {
      idle: '待机',
      prep: '准备就绪',
      work: meta.isHold ? '保持体线' : '动作进行中',
      ecc: '离心慢下',
      pause: '底部停顿',
      con: '发力推起',
      hold: '保持标准体线',
      rest: '组间休息'
    };
    if (phaseEl) phaseEl.textContent = phaseMap[ac.phase] || ac.phase;
    if (cntEl) {
      if (ac.phase === 'rest') cntEl.textContent = ac.restLeftSec + 's';
      else if (meta.isHold) cntEl.textContent = ac.holdElapsedSec + ' / ' + ac.targetHoldSec + 's';
      else cntEl.textContent = ac.rep + ' / ' + ac.targetReps + ' 次';
    }
    if (hrEl) {
      const hr = readWatchHrSnapshot(ctx || state.lastCtx);
      hrEl.textContent = hr.connected
        ? ('❤️ ' + hr.bpm + ' bpm · 目标回落 ≤ ' + hr.readyHr + (hr.recovered ? ' ✅' : ''))
        : '⌚ 连接手表可联动心率恢复提醒';
    }
    if (ctrlEl) ctrlEl.innerHTML = renderAudioControlsInnerHtml(ctx || state.lastCtx);
  }

  function renderAudioControlsInnerHtml(ctx) {
    const ac = state.audioCoach;
    const match = (!ac.syncedSetLabel && ac.completedSet) ? findMatchingActiveSet(ctx || state.lastCtx, state.exerciseId) : null;
    return (
      (!ac.running
        ? '<button type="button" class="btn btn-sm btn-primary" id="btn-fc-audio-start">▶ 开始纯音频伴练</button>'
        : '<button type="button" class="btn btn-sm btn-danger" id="btn-fc-audio-stop">⏹ 停止伴练</button>') +
      (ac.syncedSetLabel
        ? '<span class="badge badge-success">✅ 已打卡 ' + esc(ac.syncedSetLabel) + '</span>'
        : (match ? '<button type="button" class="btn btn-sm btn-secondary" id="btn-fc-audio-sync-set">✓ 打卡第 ' + (match.sIdx + 1) + ' 组</button>' : ''))
    );
  }

  function syncAudioSetToActive(ctx) {
    const c = ctx || state.lastCtx;
    const ac = state.audioCoach;
    const match = findMatchingActiveSet(c, state.exerciseId);
    if (!match) {
      if (c && c.showToast) c.showToast('当前训练中没有匹配该动作的未完成组');
      return false;
    }
    const ex = getExercise(c, state.exerciseId);
    const meta = PROFILE_META[resolveProfile(state.exerciseId, ex)] || PROFILE_META.generic;
    match.set.reps = meta.isHold ? ac.targetHoldSec : ac.targetReps;
    match.set.done = true;
    ac.syncedSetLabel = '第 ' + (match.sIdx + 1) + ' 组';
    if (typeof c.persistState === 'function') c.persistState();
    if (typeof c.onSetCompleted === 'function') c.onSetCompleted(c.appState.activeWorkout, match.exIdx, match.sIdx, false);
    if (typeof c.renderApp === 'function') c.renderApp();
    syncAudioStageDOM(c);
    if (c.showToast) c.showToast('已打卡第 ' + (match.sIdx + 1) + ' 组（免相机伴练）');
    return true;
  }

  function stopAudioCoach() {
    const ac = state.audioCoach;
    if (ac.timerId) {
      clearInterval(ac.timerId);
      ac.timerId = 0;
    }
    ac.running = false;
    if (ac.phase !== 'idle') ac.phase = 'idle';
  }

  function startAudioCoach(ctx) {
    const c = ctx || state.lastCtx;
    stopMediaOnly();
    state.lastCtx = c;
    state.mode = 'audio';
    const ex = getExercise(c, state.exerciseId);
    const meta = PROFILE_META[resolveProfile(state.exerciseId, ex)] || PROFILE_META.generic;
    const plan = buildAudioCoachPlan(state.audioCoach.tempo, meta.isHold, meta.isHold ? state.audioCoach.targetHoldSec : state.audioCoach.targetReps);
    const ac = state.audioCoach;
    ac.running = true;
    ac.phase = 'prep';
    ac.rep = 0;
    ac.holdElapsedSec = 0;
    ac.stepIdx = 0;
    ac.restLeftSec = ac.restSec;
    ac.hrReadyNotified = false;
    ac.peakBpm = 0;
    ac.completedSet = false;
    ac.syncedSetLabel = '';
    let prepLeft = 3;
    let restElapsed = 0;
    acquireCoachWakeLock();
    if (state.voiceEnabled) speakFormText('免相机伴练开始，' + ex.name + '，准备 3 秒', c, { kind: 'status', earcon: 'tick' });
    syncAudioStageDOM(c);
    setStatusBanner('🎧 免相机伴练准备中：3 秒后开始', 'ok');

    ac.timerId = setInterval(function () {
      if (!ac.running || !state.open || state.mode !== 'audio') {
        stopAudioCoach();
        return;
      }
      const hrSnap = readWatchHrSnapshot(c);
      if (hrSnap.connected && hrSnap.bpm > ac.peakBpm) ac.peakBpm = hrSnap.bpm;

      if (ac.phase === 'prep') {
        prepLeft -= 1;
        if (prepLeft > 0) {
          if (state.voiceEnabled) speakFormText(String(prepLeft), c, { kind: 'status', earcon: 'tick' });
          setStatusBanner('🎧 准备倒计时 ' + prepLeft + 's', 'ok');
        } else {
          ac.phase = meta.isHold ? 'hold' : plan.beats[0].phase;
          ac.stepIdx = 0;
          if (state.voiceEnabled) speakFormText('开始', c, { kind: 'status', earcon: 'start' });
          setStatusBanner('🎧 开始伴练，跟随耳机节拍发力', 'ok');
        }
        syncAudioStageDOM(c);
        return;
      }

      if (ac.phase === 'rest') {
        restElapsed += 1;
        ac.restLeftSec = Math.max(0, ac.restLeftSec - 1);
        if (restElapsed >= 15 && hrSnap.connected && hrSnap.recovered && !ac.hrReadyNotified) {
          ac.hrReadyNotified = true;
          if (state.voiceEnabled) speakFormText('心率已回落至 ' + hrSnap.bpm + '，可以准备下一组', c, { kind: 'confirm', earcon: 'tick' });
        }
        if (ac.restLeftSec <= 0) {
          if (state.voiceEnabled) speakFormText('休息结束，准备下一组', c, { kind: 'done', earcon: 'start' });
          setStatusBanner('✅ 休息结束，点击开始可进行下一组', 'ok');
          stopAudioCoach();
        } else {
          setStatusBanner('休息倒计时 ' + ac.restLeftSec + 's' + (hrSnap.connected ? (' · 心率 ' + hrSnap.bpm) : ''), 'ok');
        }
        syncAudioStageDOM(c);
        return;
      }

      if (plan.isHold) {
        ac.holdElapsedSec += 1;
        if (ac.holdElapsedSec >= plan.target) {
          ac.completedSet = true;
          ac.phase = 'rest';
          ac.restLeftSec = ac.restSec;
          restElapsed = 0;
          if (state.multiSetEnabled && findMatchingActiveSet(c, state.exerciseId)) syncAudioSetToActive(c);
          if (state.voiceEnabled) speakFormText('保持 ' + plan.target + ' 秒完成！进入 ' + ac.restSec + ' 秒组间休息', c, { kind: 'done', earcon: 'done' });
        } else if (ac.holdElapsedSec % 10 === 0 && state.voiceEnabled) {
          speakFormText('已保持 ' + ac.holdElapsedSec + ' 秒，核心收紧', c, { kind: 'rep', earcon: 'tick' });
        }
        syncAudioStageDOM(c);
        return;
      }

      const beat = plan.beats[ac.stepIdx % plan.beats.length];
      ac.phase = beat.phase;
      if (beat.text && state.voiceEnabled) {
        speakFormText(beat.text, c, { kind: 'status', earcon: beat.earcon || '' });
      }
      ac.stepIdx += 1;
      if (ac.stepIdx >= plan.beats.length) {
        ac.stepIdx = 0;
        ac.rep += 1;
        if (ac.rep >= plan.target) {
          ac.completedSet = true;
          ac.phase = 'rest';
          ac.restLeftSec = ac.restSec;
          restElapsed = 0;
          if (state.multiSetEnabled && findMatchingActiveSet(c, state.exerciseId)) syncAudioSetToActive(c);
          if (state.voiceEnabled) speakFormText('本组 ' + plan.target + ' 次完成！进入 ' + ac.restSec + ' 秒组间休息', c, { kind: 'done', earcon: 'done' });
          setStatusBanner('🎉 本组完成！进入组间休息 ' + ac.restSec + 's', 'ok');
        } else if (ac.rep % 3 === 0 && state.voiceEnabled) {
          const tip = ex.breathing || (ex.mistakes && ex.mistakes[0]) || '';
          const msg = '第 ' + ac.rep + ' 次' + (tip ? ('，提醒：' + tip.slice(0, 18)) : '');
          speakFormText(msg, c, { kind: 'rep' });
        }
      }
      syncAudioStageDOM(c);
    }, 1000);
  }

  function finishCurrentSession(autoReason) {
    const wasCamera = state.mode === 'camera';
    const summary = summarizeTracker(state.tracker);
    summary.keyframes = state.tracker.keyframes;
    summary.autoReason = autoReason || '';
    state.lastReport = summary;

    const enterStandby = Boolean(wasCamera && state.multiSetEnabled && autoReason && (summary.reps >= 1 || summary.holdValidSec >= 5));
    if (enterStandby) {
      state.standbyActive = true;
      state.standbySinceMs = Date.now();
      state.standbyStableSinceMs = -1;
      state.standbyHrNotified = false;
      const hadMatch = Boolean(findMatchingActiveSet(state.lastCtx, state.exerciseId));
      if (hadMatch) syncReportToActiveSet(state.lastCtx);
      renderReportWrapInPlace(state.lastCtx);
      renderModalControlsState();
      syncStandbyOverlayDOM('第 ' + state.setCycleNum + ' 组已记录 · 省电待机中（休息好走回机位自动开练）', true);
      if (state.voiceEnabled) {
        const topFix = (summary.topIssues && summary.topIssues[0]) ? ('，下组注意：' + (summary.topIssues[0].voice || summary.topIssues[0].text)) : '';
        const core = summary.isHold
          ? ('第 ' + state.setCycleNum + ' 组有效保持 ' + summary.holdValidSec + ' 秒，均分 ' + summary.avgScore)
          : ('第 ' + state.setCycleNum + ' 组完成 ' + summary.reps + ' 次，均分 ' + summary.avgScore);
        speakFormText(core + topFix + (hadMatch ? '，已自动打卡' : '') + '。进入省电待机，走回机位自动开练', state.lastCtx, { kind: 'done', earcon: 'done' });
      }
      return;
    }

    stopMediaOnly();
    renderModalBodyInPlace();
    if (wasCamera && state.voiceEnabled) {
      const lead = autoReason ? '检测到已结束动作，自动结组。' : '本组结束，';
      const voiceSum = !summary.totalFrames
        ? '本组结束，未检测到完整动作画面，请调整机位重试'
        : (summary.isHold
          ? (lead + '有效标准保持 ' + summary.holdValidSec + ' 秒，平均得分 ' + summary.avgScore)
          : (lead + '共完成 ' + summary.reps + ' 次，平均得分 ' + summary.avgScore));
      speakFormText(voiceSum, state.lastCtx, { kind: 'done', earcon: 'done' });
    }
    if (state.lastCtx && state.lastCtx.showToast) {
      const prefix = autoReason ? '已自动结组：' : '分析完成：';
      state.lastCtx.showToast(!summary.totalFrames
        ? '分析结束：未检测到有效人体姿态，请调整机位重试'
        : (summary.isHold
          ? (prefix + '有效标准保持 ' + summary.holdValidSec + 's · 均分 ' + summary.avgScore)
          : (prefix + '共完成 ' + summary.reps + ' 次 · 均分 ' + summary.avgScore)));
    }
  }

  function clearPrepCountdownDOM() {
    if (state.prepTimerId) {
      clearInterval(state.prepTimerId);
      state.prepTimerId = 0;
    }
    state.prepLeftSec = 0;
    if (typeof document !== 'undefined') {
      const ov = document.getElementById('fc-prep-overlay');
      if (ov) ov.classList.add('hidden');
    }
  }

  function stopMediaOnly() {
    state.mediaSeq += 1;
    state.startingCamera = false;
    state.videoNeedsPlay = false;
    state.awaitingLock = false;
    state.standbyActive = false;
    state.standbySinceMs = 0;
    state.standbyStableSinceMs = -1;
    clearPrepCountdownDOM();
    stopAudioCoach();
    stopTiltSensors();
    syncStandbyOverlayDOM('', false);
    if (state.rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    state.running = false;
    state.analyzingVideo = false;
    releaseCoachWakeLock();
    if (state.stream && typeof state.stream.getTracks === 'function') {
      state.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
    }
    state.stream = null;
    const video = typeof document !== 'undefined' ? document.getElementById('fc-video') : null;
    if (video) {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.controls = false;
      try { video.pause(); } catch (e) {}
      try { video.srcObject = null; } catch (e) {}
    }
  }

  function stop() {
    state.aiSeq += 1;
    cancelFormSpeech();
    stopMediaOnly();
    if (state.videoUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
      try { URL.revokeObjectURL(state.videoUrl); } catch (e) {}
      state.videoUrl = '';
    }
    state.open = false;
  }

  function resetSessionTracker() {
    const ex = getExercise(state.lastCtx, state.exerciseId);
    const prof = resolveProfile(state.exerciseId, ex);
    state.prevLandmarks = null;
    state.prevWorldLandmarks = null;
    state.targetLocker = createTargetLocker();
    state.gestureDetector = createGestureDetector();
    state.sonar = createSonarState();
    state.lastEval = null;
    state.lastVoiceAt = 0;
    state.voiceByCode = Object.create(null);
    state.voiceCoach = createVoiceCoach();
    state.autoFinish = createAutoFinishState();
    state.tempoCoach = createTempoCoach();
    state.voiceLog = [];
    state.tracker = createSessionTracker(prof);
  }

  // ==================================================================
  // 6. Optional 3-Keyframe Cloud AI Critique (Reuses FitCraftPhotoAI)
  // ==================================================================
  async function runAiCritique(ctx) {
    const c = ctx || state.lastCtx;
    const photoAI = c && c.FoodPhotoAI;
    if (!photoAI || typeof photoAI.requestVisionText !== 'function') {
      state.aiError = '视觉 AI 模块未就绪';
      renderModalBodyInPlace();
      return false;
    }
    const myAiSeq = ++state.aiSeq;
    const report = state.lastReport || Object.assign(summarizeTracker(state.tracker), { keyframes: state.tracker.keyframes });
    const ex = getExercise(c, state.exerciseId);
    state.aiLoading = true;
    state.aiError = '';
    state.aiResult = null;
    renderModalBodyInPlace();

    try {
      const stripDataUrl = await buildKeyframeStripDataUrl(report.keyframes);
      if (myAiSeq !== state.aiSeq) return false;
      if (!stripDataUrl) throw new Error('尚未采集到关键帧，请先开启摄像头或导入短视频分析一次');
      const base64 = stripDataUrl.split(',')[1] || '';
      const issueTxt = (report.topIssues || []).map(function (i) { return i.text + '(' + i.count + '帧)'; }).join('；') || '端侧规则未检出明显异常';
      const statLine = report.isHold
        ? ('有效标准保持 ' + report.holdValidSec + 's / 总 ' + report.holdTotalSec + 's，均分 ' + report.avgScore)
        : ('检测完成 ' + report.reps + ' 次，端侧均分 ' + report.avgScore);
      const prompt = [
        '你是一名经验丰富的 NSCA-CSCS 力量与体能教练。下面这张横向拼图是用户做「' + ex.name + '（' + (ex.enName || '') + '）」时自动截取的关键帧（从左至右：起始/顶点、最低/发力点、最明显问题帧，已叠加本地骨骼线）。',
        '【端侧实测摘要】' + statLine + '；高频告警：' + issueTxt,
        '【动作常见易错点】' + ((ex.mistakes || []).join('；') || '常规姿态与节奏'),
        '【呼吸参考】' + (ex.breathing || ''),
        '请结合画面与数据用简洁中文给出教练点评（严格不超过 280 字，分 4 点）：',
        '1. 总体印象（给出 0–100 估计分及原因，坦诚说明看不清的角度）',
        '2. 做得好的地方（1–2 条）',
        '3. 需优先修正的问题（1–2 条，直指关节位置/脊柱/节奏）',
        '4. 下一组立刻能执行的口令（1 句短口诀）'
      ].join('\n');

      const resp = await photoAI.requestVisionText(prompt, base64, 'image/jpeg');
      if (myAiSeq !== state.aiSeq) return false;
      state.aiResult = resp;
      state.aiLoading = false;
      renderModalBodyInPlace();
      return true;
    } catch (err) {
      if (myAiSeq !== state.aiSeq) return false;
      state.aiLoading = false;
      state.aiError = (err && err.message) || 'AI 三帧精评失败';
      renderModalBodyInPlace();
      return false;
    }
  }

  // ==================================================================
  // 7. UI Rendering
  // ==================================================================
  function findMatchingActiveSet(ctx, exerciseId) {
    const c = ctx || state.lastCtx;
    const aw = c && c.appState && c.appState.activeWorkout;
    if (!aw || !Array.isArray(aw.exercises)) return null;
    const exIdx = aw.exercises.findIndex(function (it) { return it && it.exerciseId === exerciseId; });
    if (exIdx === -1) return null;
    const item = aw.exercises[exIdx];
    const sets = Array.isArray(item.sets) ? item.sets : [];
    const sIdx = sets.findIndex(function (s) { return s && !s.done; });
    if (sIdx === -1) return null;
    return { exIdx: exIdx, sIdx: sIdx, item: item, set: sets[sIdx] };
  }

  function syncReportToActiveSet(ctx) {
    const c = ctx || state.lastCtx;
    const rep = state.lastReport;
    if (!c || !rep || !rep.totalFrames) return false;
    const match = findMatchingActiveSet(c, state.exerciseId);
    if (!match) {
      if (c.showToast) c.showToast('当前训练中没有匹配该动作的未完成组');
      return false;
    }
    const st = match.set;
    if (rep.isHold) {
      st.reps = Math.max(1, Math.round(rep.holdValidSec || rep.holdTotalSec || 1));
    } else if (rep.reps > 0) {
      st.reps = Math.round(rep.reps);
    }
    st.formScore = Math.max(20, Math.min(100, Math.round(rep.avgScore || 100)));
    st.formDangerCount = (Number(rep.dangerFrames) || 0) >= 6 ? 2 : 0;
    st.formTopIssueText = (rep.topIssues && rep.topIssues[0] && (rep.topIssues[0].voice || rep.topIssues[0].text)) || '';
    st.done = true;
    rep.syncedSetLabel = '第 ' + (match.sIdx + 1) + ' 组';
    if (typeof c.persistState === 'function') c.persistState();
    if (typeof c.onSetCompleted === 'function') {
      c.onSetCompleted(c.appState.activeWorkout, match.exIdx, match.sIdx, false);
    }
    if (typeof c.renderApp === 'function') c.renderApp();
    if (state.running || state.standbyActive) renderReportWrapInPlace(c);
    else renderModalBodyInPlace();
    if (c.showToast) {
      const msg = rep.isHold
        ? ('已回填第 ' + (match.sIdx + 1) + ' 组：' + st.reps + 's · 均分 ' + st.formScore)
        : ('已回填第 ' + (match.sIdx + 1) + ' 组：' + st.reps + '次 · 均分 ' + st.formScore + '（已触发自调节/休息计时）');
      c.showToast(msg);
    }
    return true;
  }

  function renderReportHtml(ctx) {
    const rep = state.lastReport;
    if (!rep) return '';
    const ex = getExercise(ctx, state.exerciseId);
    const kfs = rep.keyframes || {};
    const tiles = [kfs.top, kfs.bottom, kfs.worst].filter(function (x) { return x && x.dataUrl; });
    const hasApiKey = Boolean(ctx && ctx.FoodPhotoAI && ctx.FoodPhotoAI.getConfig && ctx.FoodPhotoAI.getConfig().hasApiKey);
    const noFrames = !rep.totalFrames;
    const matchSet = (!noFrames && !rep.syncedSetLabel) ? findMatchingActiveSet(ctx, state.exerciseId) : null;

    return (
      '<div class="card fc-report-card mt-2">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
          '<div class="fw-600 fs-13">📊 本组动作评估报告 · ' + esc(ex.name) + '</div>' +
          (noFrames
            ? '<span class="badge">未检出人体</span>'
            : '<span class="badge ' + (rep.avgScore >= 85 ? 'badge-success' : (rep.avgScore >= 68 ? 'badge-warning' : 'badge-danger')) + '">均分 ' + rep.avgScore + '</span>') +
        '</div>' +
        '<div class="fc-hud-grid mb-2">' +
          '<div class="fc-hud-item"><div class="fs-11 text-muted">' + (rep.isHold ? '有效保持' : '完成次数') + '</div><div class="fs-16 fw-700 tabular">' + (rep.isHold ? (rep.holdValidSec + 's / ' + rep.holdTotalSec + 's') : (rep.reps + ' 次')) + '</div></div>' +
          '<div class="fc-hud-item"><div class="fs-11 text-muted">主要待改进</div><div class="fs-12 fw-600">' + (noFrames ? '尚未拍到有效人体姿态，请调整机位重试' : (rep.topIssues.length ? esc(rep.topIssues[0].voice || rep.topIssues[0].text) : '姿态很稳 ✅')) + '</div></div>' +
        '</div>' +
        (rep.topIssues.length
          ? '<div class="space-y-1 mb-2">' +
              rep.topIssues.map(function (it) {
                return '<div class="fs-12" style="padding:5px 8px;border-radius:6px;background:var(--secondary);">' +
                  '<span class="badge ' + (it.severity === 'danger' ? 'badge-danger' : 'badge-warning') + '">' + it.count + '次</span> ' +
                  esc(it.text) +
                '</div>';
              }).join('') +
            '</div>'
          : '') +
        (rep.repLog && rep.repLog.length
          ? '<div class="table-wrap mb-2"><table class="fc-rep-table"><thead><tr><th>次</th><th>最低角</th><th>离心</th><th>得分</th></tr></thead><tbody>' +
              rep.repLog.map(function (r) {
                return '<tr><td class="tabular">#' + r.num + '</td><td class="tabular">' + r.minAngle + '°</td><td class="tabular">' + (r.eccentricSec ? (r.eccentricSec + 's') : '--') + '</td><td class="tabular">' + r.score + '</td></tr>';
              }).join('') +
            '</tbody></table></div>'
          : '') +
        (tiles.length
          ? '<div class="fs-11 text-muted mb-1">自动截取关键帧（仅本地内存，不自动上传）：</div>' +
            '<div class="fc-keyframe-strip mb-2">' +
              tiles.map(function (t) {
                return '<figure class="fc-kf-tile"><img src="' + esc(t.dataUrl) + '" alt="' + esc(t.label) + '"/><figcaption>' + esc(t.label) + '</figcaption></figure>';
              }).join('') +
            '</div>'
          : '') +
        '<div class="flex flex-wrap items-center gap-2">' +
          (rep.syncedSetLabel
            ? '<span class="badge badge-success">✅ 已回填 ' + esc(rep.syncedSetLabel) + '</span>'
            : (matchSet
              ? '<button type="button" class="btn btn-sm btn-primary" id="btn-fc-sync-set">✓ 填入第 ' + (matchSet.sIdx + 1) + ' 组（' + (rep.isHold ? (Math.max(1, Math.round(rep.holdValidSec || rep.holdTotalSec || 1)) + 's') : (rep.reps + '次')) + '）并打卡</button>'
              : '')) +
          '<button type="button" class="btn btn-sm ' + (matchSet ? 'btn-secondary' : 'btn-primary') + '" id="btn-fc-ai-critique"' + (state.aiLoading || !tiles.length ? ' disabled' : '') + '>' + (state.aiLoading ? 'AI 精评分析中...' : '🤖 AI 三帧精评（复用视觉 Key）') + '</button>' +
          (!hasApiKey ? '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-config-ai">去配置视觉 AI Key</button>' : '') +
        '</div>' +
        (state.aiError ? '<div class="fs-12 text-error mt-2">' + esc(state.aiError) + '</div>' : '') +
        (state.aiResult ? '<div class="fc-ai-report mt-2"><div class="fs-11 text-muted mb-1">🤖 ' + esc(state.aiResult.model || '视觉 AI') + ' 精评结果：</div><div class="fs-12" style="white-space:pre-wrap;line-height:1.55;">' + esc(state.aiResult.text) + '</div></div>' : '') +
      '</div>'
    );
  }

  function renderControlsInnerHtml() {
    if (state.mode === 'camera') {
      const busy = Boolean(state.startingCamera || state.loadingModel);
      const flipLbl = state.facingMode === 'user' ? '🔄 前摄→切后摄' : '🔄 后摄→切前摄';
      let lensBtn = '';
      if (state.videoDevices && state.videoDevices.length > 1) {
        const curIdx = Math.max(0, state.videoDevices.findIndex(function (d) { return d.deviceId === state.activeDeviceId; }));
        lensBtn = '<button type="button" class="btn btn-sm btn-secondary" id="btn-fc-cycle-lens">🔭 切镜头 (' + (curIdx + 1) + '/' + state.videoDevices.length + ')</button>';
      }
      if (state.standbyActive) {
        return (
          '<button type="button" class="btn btn-sm btn-primary" id="btn-fc-resume-next">▶ 立即下一组</button>' +
          '<button type="button" class="btn btn-sm btn-danger" id="btn-fc-stop-report">⏹ 结束连练</button>' +
          lensBtn +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-fc-reset">↺ 清零重计</button>'
        );
      }
      return (
        (!state.running
          ? '<button type="button" class="btn btn-sm btn-primary" id="btn-fc-start-cam"' + (busy ? ' disabled' : '') + '>' + (busy ? '⏳ 启动中...' : '▶ 开启实时纠错') + '</button>'
          : '<button type="button" class="btn btn-sm btn-danger" id="btn-fc-stop-report">⏹ 结束并生成报告</button>') +
        lensBtn +
        '<button type="button" class="btn btn-sm btn-secondary" id="btn-fc-flip-cam">' + flipLbl + '</button>' +
        '<button type="button" class="btn btn-sm btn-secondary" id="btn-fc-reset">↺ 清零重计</button>'
      );
    }
    if (state.mode === 'audio') {
      return '';
    }
    return (
      '<div class="flex flex-wrap items-center gap-2">' +
        '<label class="btn btn-sm btn-primary" style="cursor:pointer;">📁 选择短视频分析<input id="fc-video-input" type="file" accept="video/*" style="display:none;"/></label>' +
        (state.videoNeedsPlay ? '<button type="button" class="btn btn-sm btn-primary" id="btn-fc-play-video">▶ 点击播放并开始分析</button>' : '') +
        (state.analyzingVideo ? '<button type="button" class="btn btn-sm btn-danger" id="btn-fc-stop-report">⏹ 提前结束出报告</button>' : '') +
      '</div>' +
      '<div class="fs-11 text-muted">💡 空间窄或浏览器未开放 0.5× 超广角？可用手机自带相机 0.5× 靠水壶录 15 秒，点上方导入极速复盘。</div>' +
      (state.analyzingVideo
        ? '<div class="flex items-center gap-2"><div class="progress-track" style="flex:1;"><div class="progress-fill" id="fc-video-progress-fill" style="width:0%;"></div></div><span class="fs-11 tabular text-muted" id="fc-video-progress-txt">0%</span></div>'
        : '')
    );
  }

  function renderAudioStageHtml(ctx, meta) {
    const ac = state.audioCoach;
    const hr = readWatchHrSnapshot(ctx);
    const phaseMap = {
      idle: '待机',
      prep: '准备就绪',
      work: meta.isHold ? '保持体线' : '动作进行中',
      ecc: '离心慢下',
      pause: '底部停顿',
      con: '发力推起',
      hold: '保持标准体线',
      rest: '组间休息'
    };
    const targetOpts = meta.isHold ? [30, 45, 60, 90] : [6, 8, 10, 12, 15];
    const curTarget = meta.isHold ? ac.targetHoldSec : ac.targetReps;
    const counterTxt = ac.phase === 'rest'
      ? (ac.restLeftSec + 's')
      : (meta.isHold ? (ac.holdElapsedSec + ' / ' + ac.targetHoldSec + 's') : (ac.rep + ' / ' + ac.targetReps + ' 次'));
    return (
      '<div class="fc-audio-stage" id="fc-audio-stage">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<span class="badge badge-primary" id="fc-audio-phase">' + esc(phaseMap[ac.phase] || '待机') + '</span>' +
          '<span class="fs-11 text-muted" id="fc-audio-hr">' +
            (hr.connected ? ('❤️ ' + hr.bpm + ' bpm · 目标回落 ≤ ' + hr.readyHr + (hr.recovered ? ' ✅' : '')) : '⌚ 连接手表可联动心率恢复提醒') +
          '</span>' +
        '</div>' +
        '<div class="fc-audio-counter tabular" id="fc-audio-counter">' + esc(counterTxt) + '</div>' +
        '<div class="fc-audio-opts">' +
          '<select id="fc-audio-target-select" class="input input-sm" aria-label="目标量">' +
            targetOpts.map(function (v) {
              return '<option value="' + v + '"' + (curTarget === v ? ' selected' : '') + '>' + v + (meta.isHold ? 's' : '次') + '</option>';
            }).join('') +
          '</select>' +
          (!meta.isHold
            ? '<select id="fc-audio-tempo-select" class="input input-sm" aria-label="节拍模式">' +
                '<option value="201"' + (ac.tempo === '201' ? ' selected' : '') + '>2-0-1</option>' +
                '<option value="311"' + (ac.tempo === '311' ? ' selected' : '') + '>3-1-1</option>' +
                '<option value="212"' + (ac.tempo === '212' ? ' selected' : '') + '>2-1-2</option>' +
              '</select>'
            : '') +
          '<select id="fc-audio-rest-select" class="input input-sm" aria-label="组间休息">' +
            [60, 90, 120].map(function (v) {
              return '<option value="' + v + '"' + (ac.restSec === v ? ' selected' : '') + '>休 ' + v + 's</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="flex flex-wrap justify-center gap-2" id="fc-audio-controls-row">' +
          renderAudioControlsInnerHtml(ctx) +
        '</div>' +
      '</div>'
    );
  }

  function renderModalBodyHtml(ctx) {
    const allExs = getAllExercises(ctx);
    const ex = getExercise(ctx, state.exerciseId);
    const prof = resolveProfile(state.exerciseId, ex);
    const meta = PROFILE_META[prof] || PROFILE_META.generic;
    const guide = SOLO_PLACEMENT_GUIDE[prof] || SOLO_PLACEMENT_GUIDE.generic;
    const supportedFirst = allExs.slice().sort(function (a, b) {
      const sa = resolveProfile(a.id, a) !== 'generic' ? 0 : 1;
      const sb = resolveProfile(b.id, b) !== 'generic' ? 0 : 1;
      return sa !== sb ? sa - sb : 0;
    });

    const tr = state.tracker;
    const showPrep = state.prepLeftSec > 0 || state.awaitingLock;
    const prepNumTxt = state.awaitingLock ? '🎯' : (state.prepLeftSec > 0 ? String(state.prepLeftSec) : '');
    const prepLblTxt = state.awaitingLock ? '入镜站稳 1.5s 自动开练' : '请走到动作位准备';
    const isAudio = state.mode === 'audio';
    return (
      '<div class="fc-root space-y-2" id="fc-modal-root">' +
        '<div class="flex flex-wrap items-center gap-2">' +
          '<select class="input input-sm" id="fc-exercise-select" aria-label="选择纠错动作" style="flex:1 1 170px;min-width:0;">' +
            supportedFirst.map(function (e) {
              const p = resolveProfile(e.id, e);
              const tag = p !== 'generic' ? '★ ' : '';
              return '<option value="' + esc(e.id) + '"' + (e.id === state.exerciseId ? ' selected' : '') + '>' + tag + esc(e.name) + (p !== 'generic' ? '（端侧实时）' : '（AI精评）') + '</option>';
            }).join('') +
          '</select>' +
          '<select class="input input-sm" id="fc-view-select" aria-label="机位角度" style="width:auto;">' +
            '<option value="auto"' + (state.viewMode === 'auto' ? ' selected' : '') + '>自动机位</option>' +
            '<option value="oblique"' + (state.viewMode === 'oblique' ? ' selected' : '') + '>斜角45°(无支架推荐)</option>' +
            '<option value="side"' + (state.viewMode === 'side' ? ' selected' : '') + '>侧面</option>' +
            '<option value="front"' + (state.viewMode === 'front' ? ' selected' : '') + '>正面</option>' +
          '</select>' +
        '</div>' +

        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="flex flex-wrap gap-1">' +
            '<button type="button" class="pill' + (state.mode === 'camera' ? ' active' : '') + '" data-fc-mode="camera">📷 实时摄像头</button>' +
            '<button type="button" class="pill' + (state.mode === 'video' ? ' active' : '') + '" data-fc-mode="video">🎬 视频回放</button>' +
            '<button type="button" class="pill' + (state.mode === 'audio' ? ' active' : '') + '" data-fc-mode="audio">🎧 免相机伴练</button>' +
          '</div>' +
          '<div class="flex flex-wrap gap-1">' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-test-voice">🎧 试听耳机</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-toggle-voice">' + (state.voiceEnabled ? '🔊 语音纠错:开' : '🔇 语音纠错:关') + '</button>' +
          '</div>' +
        '</div>' +

        '<div class="fc-solo-guide" id="fc-solo-guide">' +
          '<div><strong>📱 无支架放法：</strong>' + esc(guide.prop) + ' · ' + esc(guide.distance) + ' · ' + esc(guide.angle) + '</div>' +
          '<div class="fc-solo-tip">' + esc(guide.tip) + ' · ' + esc(meta.checksDesc) + '</div>' +
        '</div>' +
        ((global.FitCraftPostureAnatomy && global.FitCraftPostureAnatomy.renderFormCoachPostureStripHtml)
          ? global.FitCraftPostureAnatomy.renderFormCoachPostureStripHtml(ex, ctx)
          : '') +

        (isAudio
          ? renderAudioStageHtml(ctx, meta)
          : (
              '<div class="fc-stage">' +
                '<video id="fc-video" class="fc-video' + (state.mode === 'camera' && state.facingMode === 'user' ? ' is-mirrored' : '') + '" playsinline muted webkit-playsinline></video>' +
                '<canvas id="fc-canvas" class="fc-canvas"></canvas>' +
                '<div id="fc-prep-overlay" class="fc-prep-overlay' + (showPrep ? '' : ' hidden') + '"><div id="fc-prep-num" class="fc-prep-num">' + esc(prepNumTxt) + '</div><div class="fc-prep-lbl">' + esc(prepLblTxt) + '</div></div>' +
                '<div id="fc-standby-overlay" class="fc-standby-overlay' + (state.standbyActive ? '' : ' hidden') + '"><span class="fc-standby-dot"></span><span id="fc-standby-txt">第 ' + state.setCycleNum + ' 组已记录 · 省电待机中</span></div>' +
              '</div>' +
              (state.mode === 'camera' ? '<div id="fc-tilt-strip" class="fc-tilt-strip">' + renderTiltStripInnerHtml(state.lastEval) + '</div>' : '')
            )
        ) +

        '<div id="fc-cue-banner" class="fc-cue-banner is-ok">' +
          (isAudio
            ? '就绪：无需摄像头，戴上耳机点击「开始纯音频伴练」跟随节拍训练'
            : (state.loadingModel ? '正在加载本地姿态模型...' : (state.running ? '已开启检测，请入镜开始动作' : (state.analyzingVideo ? '正在分析导入视频...' : '就绪：点击下方按钮开启实时纠错，或导入短视频回放分析')))) +
        '</div>' +

        (!isAudio
          ? '<div class="fc-hud-grid">' +
              '<div class="fc-hud-item"><div class="fs-11 text-muted">' + (meta.isHold ? '有效保持' : '已计次数') + '</div><div class="fs-18 fw-700 tabular" id="fc-hud-reps">' + (meta.isHold ? (Math.round(tr.holdValidSec) + 's') : tr.reps) + '</div></div>' +
              '<div class="fc-hud-item"><div class="fs-11 text-muted">姿态得分</div><div class="fs-18 fw-700 tabular" id="fc-hud-score">--</div></div>' +
              '<div class="fc-hud-item"><div class="fs-11 text-muted">' + esc(meta.primaryAngleLabel) + '</div><div class="fs-18 fw-700 tabular" id="fc-hud-angle">--</div></div>' +
              '<div class="fc-hud-item"><div class="fs-11 text-muted" id="fc-hud-secondary-lbl">状态</div><div class="fs-14 fw-600 tabular" id="fc-hud-secondary">待机</div></div>' +
            '</div>'
          : '') +

        '<div id="fc-voice-log" class="fc-voice-log" aria-live="polite">' + renderVoiceLogInnerHtml() + '</div>' +

        '<div id="fc-voice-opts" class="fc-voice-opts">' +
          '<select id="fc-prep-select" class="input input-sm" aria-label="准备倒计时">' +
            '<option value="-1"' + (state.prepCountdownSec === -1 ? ' selected' : '') + '>入镜自动</option>' +
            '<option value="0"' + (state.prepCountdownSec === 0 ? ' selected' : '') + '>0s立即</option>' +
            '<option value="5"' + (state.prepCountdownSec === 5 ? ' selected' : '') + '>5s准备</option>' +
            '<option value="8"' + (state.prepCountdownSec === 8 ? ' selected' : '') + '>8s准备</option>' +
            '<option value="12"' + (state.prepCountdownSec === 12 ? ' selected' : '') + '>12s准备</option>' +
          '</select>' +
          '<select id="fc-tempo-select" class="input input-sm" aria-label="离心节拍">' +
            '<option value="off"' + (state.tempoMode === 'off' ? ' selected' : '') + '>节拍:关</option>' +
            '<option value="201"' + (state.tempoMode === '201' ? ' selected' : '') + '>2-0-1</option>' +
            '<option value="311"' + (state.tempoMode === '311' ? ' selected' : '') + '>3-1-1</option>' +
          '</select>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-toggle-autofinish">' + (state.autoFinishEnabled ? '自动结组:开' : '自动结组:关') + '</button>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-toggle-multiset">' + (state.multiSetEnabled ? '连练:开' : '连练:关') + '</button>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-toggle-gesture">' + (state.gestureEnabled ? '手势:开' : '手势:关') + '</button>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-toggle-antipasserby">' + (state.antiPasserbyEnabled ? '防路人:开' : '防路人:关') + '</button>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-toggle-style">' + (state.voiceStyle === 'concise' ? '精简口令' : '详细教练') + '</button>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-toggle-earcon">' + (state.earconEnabled ? '音效:开' : '音效:关') + '</button>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-toggle-rate">' + (state.voiceRate > 1.1 ? '1.25×' : '1.05×') + '</button>' +
        '</div>' +

        (!isAudio
          ? '<div class="' + (state.mode === 'camera' ? 'flex flex-wrap gap-2' : 'space-y-2') + '" id="fc-controls-row">' +
              renderControlsInnerHtml() +
            '</div>'
          : '') +

        '<div id="fc-report-wrap">' + (isAudio ? '' : renderReportHtml(ctx)) + '</div>' +

        '<details class="aw-flex-pick" style="padding:8px 10px;border-radius:8px;background:var(--secondary);">' +
          '<summary class="fs-12 fw-600">📌 本动作官方常见易错点与呼吸参考 ▾</summary>' +
          '<ul class="fs-12 text-muted mt-2 space-y-1" style="margin:0;padding-left:18px;">' +
            (ex.mistakes || []).map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') +
          '</ul>' +
          (ex.breathing ? '<div class="fs-12 text-muted mt-2"><strong>呼吸：</strong>' + esc(ex.breathing) + '</div>' : '') +
        '</details>' +
      '</div>'
    );
  }

  function renderModalControlsState() {
    const row = typeof document !== 'undefined' ? document.getElementById('fc-controls-row') : null;
    if (!row) return;
    row.className = state.mode === 'camera' ? 'flex flex-wrap gap-2' : 'space-y-2';
    row.innerHTML = renderControlsInnerHtml();
  }

  function renderModalBodyInPlace() {
    const body = typeof document !== 'undefined' ? document.getElementById('modal-body') : null;
    if (state.open && body) {
      body.innerHTML = renderModalBodyHtml(state.lastCtx);
    }
  }

  function openFormCoachModal(exerciseId, ctx) {
    stop();
    state.lastCtx = ctx || state.lastCtx;
    const exList = getAllExercises(state.lastCtx);
    const exId = exerciseId || (exList[0] && exList[0].id) || 'barbell_back_squat';
    state.exerciseId = exId;
    state.mode = 'camera';
    state.lastReport = null;
    state.aiResult = null;
    state.aiError = '';
    state.open = true;
    state.setCycleNum = 1;
    resetSessionTracker();
    const ex = getExercise(state.lastCtx, exId);
    if (state.lastCtx && state.lastCtx.openModal) {
      state.lastCtx.openModal('AI 动作实时纠错教练 · ' + ex.name, '单人无支架 3D/倾角校正（视频不上传）+ 免相机伴练', renderModalBodyHtml(state.lastCtx));
    }
  }

  function handleClick(target, ctx) {
    if (!target || !ctx) return false;
    state.lastCtx = ctx;
    const id = target.id || '';

    if (target.hasAttribute('data-open-form-coach')) {
      openFormCoachModal(target.getAttribute('data-open-form-coach') || 'barbell_back_squat', ctx);
      return true;
    }
    if (!state.open && id.indexOf('btn-fc-') !== 0 && !target.hasAttribute('data-fc-mode')) {
      return false;
    }
    if (target.hasAttribute('data-fc-mode')) {
      const rawM = target.getAttribute('data-fc-mode');
      const m = (rawM === 'video' || rawM === 'audio') ? rawM : 'camera';
      stopMediaOnly();
      state.mode = m;
      state.lastReport = null;
      state.aiSeq += 1;
      if (m === 'audio') {
        state.audioCoach.phase = 'idle';
        state.audioCoach.rep = 0;
        state.audioCoach.holdElapsedSec = 0;
        state.audioCoach.completedSet = false;
        state.audioCoach.syncedSetLabel = '';
        seedAudioTargetFromActiveSet(ctx);
      }
      renderModalBodyInPlace();
      return true;
    }
    if (id === 'btn-fc-start-cam') {
      unlockAudioCtx();
      requestTiltPermissionInGesture();
      startCamera(ctx);
      return true;
    }
    if (id === 'btn-fc-cycle-lens') {
      if (state.videoDevices.length > 1) {
        const curIdx = Math.max(0, state.videoDevices.findIndex(function (d) { return d.deviceId === state.activeDeviceId; }));
        const nextDev = state.videoDevices[(curIdx + 1) % state.videoDevices.length];
        state.activeDeviceId = nextDev.deviceId;
        state.activeLensLabel = nextDev.label;
        if (state.running) startCamera(ctx, nextDev.deviceId);
        else renderModalControlsState();
      }
      return true;
    }
    if (id === 'btn-fc-resume-next') {
      unlockAudioCtx();
      resumeNextSetFromStandby();
      return true;
    }
    if (id === 'btn-fc-audio-start') {
      unlockAudioCtx();
      startAudioCoach(ctx);
      return true;
    }
    if (id === 'btn-fc-audio-stop') {
      stopAudioCoach();
      syncAudioStageDOM(ctx);
      setStatusBanner('已停止免相机伴练', 'ok');
      return true;
    }
    if (id === 'btn-fc-audio-sync-set') {
      syncAudioSetToActive(ctx);
      return true;
    }
    if (id === 'btn-fc-play-video') {
      const video = typeof document !== 'undefined' ? document.getElementById('fc-video') : null;
      if (video && typeof video.play === 'function') {
        video.play().then(function () {
          state.videoNeedsPlay = false;
          renderModalControlsState();
          setStatusBanner('正在逐帧分析视频（本地推理，不上传原视频）...', 'warn');
        }).catch(function () {});
      }
      return true;
    }
    if (id === 'btn-fc-test-voice') {
      unlockAudioCtx();
      const ok = speakFormText('耳机语音教练已连接。动作错误时会告诉你怎么纠正，改对后会立刻提示动作标准。', ctx, { force: true, kind: 'confirm' });
      if (ctx.showToast) ctx.showToast(ok ? '已触发耳机语音试听，请检查蓝牙耳机/媒体音量' : '当前浏览器不支持语音播报 (SpeechSynthesis)');
      return true;
    }
    if (id === 'btn-fc-sync-set') {
      syncReportToActiveSet(ctx);
      return true;
    }
    if (id === 'btn-fc-toggle-autofinish') {
      state.autoFinishEnabled = !state.autoFinishEnabled;
      saveFcPrefs();
      target.textContent = state.autoFinishEnabled ? '自动结组:开' : '自动结组:关';
      return true;
    }
    if (id === 'btn-fc-toggle-multiset') {
      state.multiSetEnabled = !state.multiSetEnabled;
      saveFcPrefs();
      target.textContent = state.multiSetEnabled ? '连练:开' : '连练:关';
      return true;
    }
    if (id === 'btn-fc-toggle-gesture') {
      state.gestureEnabled = !state.gestureEnabled;
      saveFcPrefs();
      target.textContent = state.gestureEnabled ? '手势:开' : '手势:关';
      syncTiltStripDOM(state.lastEval);
      return true;
    }
    if (id === 'btn-fc-toggle-antipasserby') {
      state.antiPasserbyEnabled = !state.antiPasserbyEnabled;
      saveFcPrefs();
      target.textContent = state.antiPasserbyEnabled ? '防路人:开' : '防路人:关';
      syncTiltStripDOM(state.lastEval);
      return true;
    }
    if (id === 'btn-fc-toggle-style') {
      state.voiceStyle = state.voiceStyle === 'concise' ? 'detailed' : 'concise';
      saveFcPrefs();
      target.textContent = state.voiceStyle === 'concise' ? '精简口令' : '详细教练';
      return true;
    }
    if (id === 'btn-fc-toggle-earcon') {
      state.earconEnabled = !state.earconEnabled;
      saveFcPrefs();
      target.textContent = state.earconEnabled ? '音效:开' : '音效:关';
      if (state.earconEnabled) { unlockAudioCtx(); playEarcon('confirm'); }
      return true;
    }
    if (id === 'btn-fc-toggle-rate') {
      state.voiceRate = state.voiceRate > 1.1 ? 1.05 : 1.25;
      saveFcPrefs();
      target.textContent = state.voiceRate > 1.1 ? '1.25×' : '1.05×';
      return true;
    }
    if (id === 'btn-fc-stop-report') {
      finishCurrentSession();
      return true;
    }
    if (id === 'btn-fc-flip-cam') {
      state.facingMode = state.facingMode === 'user' ? 'environment' : 'user';
      if (state.running) startCamera(ctx);
      else renderModalBodyInPlace();
      return true;
    }
    if (id === 'btn-fc-reset') {
      resetSessionTracker();
      state.lastReport = null;
      state.aiResult = null;
      state.aiError = '';
      state.aiSeq += 1;
      if (state.running) {
        const canvas = typeof document !== 'undefined' ? document.getElementById('fc-canvas') : null;
        if (canvas && canvas.getContext) {
          const g2 = canvas.getContext('2d');
          if (g2) g2.clearRect(0, 0, canvas.width || 0, canvas.height || 0);
        }
        const tr = state.tracker;
        const repEl = document.getElementById('fc-hud-reps');
        const scEl = document.getElementById('fc-hud-score');
        const angEl = document.getElementById('fc-hud-angle');
        const secEl = document.getElementById('fc-hud-secondary');
        if (repEl) repEl.textContent = tr.isHold ? '0s' : '0';
        if (scEl) scEl.textContent = '--';
        if (angEl) angEl.textContent = '--';
        if (secEl) secEl.textContent = '待机';
        syncVoiceLogDOM();
        renderReportWrapInPlace(ctx);
        setStatusBanner('已清零重计，请继续动作', 'ok');
      } else {
        renderModalBodyInPlace();
      }
      return true;
    }
    if (id === 'btn-fc-toggle-voice') {
      state.voiceEnabled = !state.voiceEnabled;
      if (!state.voiceEnabled) cancelFormSpeech();
      target.textContent = state.voiceEnabled ? '🔊 语音纠错:开' : '🔇 语音纠错:关';
      return true;
    }
    if (id === 'btn-fc-ai-critique') {
      runAiCritique(ctx);
      return true;
    }
    if (id === 'btn-fc-config-ai') {
      stop();
      if (ctx.openPhotoFoodModal) ctx.openPhotoFoodModal();
      return true;
    }
    return false;
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function' && !global.__fitcraftFormCoachBound) {
    global.__fitcraftFormCoachBound = true;
    document.addEventListener('change', function (ev) {
      const t = ev && ev.target;
      if (!t || !state.open) return;
      if (t.id === 'fc-exercise-select') {
        stopMediaOnly();
        state.exerciseId = t.value || state.exerciseId;
        state.lastReport = null;
        state.aiResult = null;
        state.aiError = '';
        state.aiSeq += 1;
        state.setCycleNum = 1;
        resetSessionTracker();
        if (state.mode === 'audio') {
          state.audioCoach.completedSet = false;
          state.audioCoach.syncedSetLabel = '';
          seedAudioTargetFromActiveSet(state.lastCtx);
        }
        const ex = getExercise(state.lastCtx, state.exerciseId);
        const mt = document.getElementById('modal-title');
        if (mt) mt.textContent = 'AI 动作实时纠错教练 · ' + ex.name;
        renderModalBodyInPlace();
      } else if (t.id === 'fc-view-select') {
        state.viewMode = t.value || 'auto';
      } else if (t.id === 'fc-prep-select') {
        const pv = Number(t.value);
        state.prepCountdownSec = (pv === -1 || pv === 0 || pv === 8 || pv === 12) ? pv : 5;
        saveFcPrefs();
      } else if (t.id === 'fc-tempo-select') {
        state.tempoMode = (t.value === '201' || t.value === '311') ? t.value : 'off';
        saveFcPrefs();
      } else if (t.id === 'fc-audio-target-select') {
        const ex = getExercise(state.lastCtx, state.exerciseId);
        const meta = PROFILE_META[resolveProfile(state.exerciseId, ex)] || PROFILE_META.generic;
        const val = Number(t.value);
        if (meta.isHold) state.audioCoach.targetHoldSec = clamp(val || 45, 10, 180);
        else state.audioCoach.targetReps = clamp(val || 10, 1, 50);
        syncAudioStageDOM(state.lastCtx);
      } else if (t.id === 'fc-audio-tempo-select') {
        state.audioCoach.tempo = (t.value === '201' || t.value === '212') ? t.value : '311';
      } else if (t.id === 'fc-audio-rest-select') {
        state.audioCoach.restSec = clamp(Number(t.value) || 90, 30, 300);
      } else if (t.id === 'fc-video-input') {
        const file = t.files && t.files[0];
        t.value = '';
        if (file) startVideoAnalysis(file, state.lastCtx);
      }
    });
    document.addEventListener('visibilitychange', function () {
      if ((state.running || state.audioCoach.running) && document.visibilityState === 'visible') {
        acquireCoachWakeLock();
      }
    });
  }

  global.FitCraftFormCoach = {
    PROFILE_META: PROFILE_META,
    SOLO_PLACEMENT_GUIDE: SOLO_PLACEMENT_GUIDE,
    EXERCISE_PROFILE_MAP: EXERCISE_PROFILE_MAP,
    ISSUE_VOICE_MAP: ISSUE_VOICE_MAP,
    resolveMlUrl: resolveMlUrl,
    ensurePoseLandmarker: ensurePoseLandmarker,
    resolveProfile: resolveProfile,
    calcAngleDeg: calcAngleDeg,
    calcAngle3DDeg: calcAngle3DDeg,
    calcVerticalTiltDeg: calcVerticalTiltDeg,
    computeTiltFromGravity: computeTiltFromGravity,
    computeTiltFromOrientation: computeTiltFromOrientation,
    derotateLandmarksForRoll: derotateLandmarksForRoll,
    isObliqueRatio: isObliqueRatio,
    smoothLandmarks: smoothLandmarks,
    detectViewMode: detectViewMode,
    diagnoseFraming: diagnoseFraming,
    evaluatePoseFrame: evaluatePoseFrame,
    createTargetLocker: createTargetLocker,
    selectLockedPose: selectLockedPose,
    createSonarState: createSonarState,
    stepPlacementSonar: stepPlacementSonar,
    createGestureDetector: createGestureDetector,
    stepAirGesture: stepAirGesture,
    buildAudioCoachPlan: buildAudioCoachPlan,
    readWatchHrSnapshot: readWatchHrSnapshot,
    setSimulatedTilt: setSimulatedTilt,
    createSessionTracker: createSessionTracker,
    updateTracker: updateTracker,
    summarizeTracker: summarizeTracker,
    createVoiceCoach: createVoiceCoach,
    stepVoiceCoach: stepVoiceCoach,
    createAutoFinishState: createAutoFinishState,
    evaluateAutoFinish: evaluateAutoFinish,
    createTempoCoach: createTempoCoach,
    stepTempoCoach: stepTempoCoach,
    playEarcon: playEarcon,
    findMatchingActiveSet: findMatchingActiveSet,
    syncReportToActiveSet: syncReportToActiveSet,
    renderReportWrapInPlace: renderReportWrapInPlace,
    renderModalControlsState: renderModalControlsState,
    resumeNextSetFromStandby: resumeNextSetFromStandby,
    finishCurrentSession: finishCurrentSession,
    startAudioCoach: startAudioCoach,
    stopAudioCoach: stopAudioCoach,
    syncAudioSetToActive: syncAudioSetToActive,
    openFormCoachModal: openFormCoachModal,
    runAiCritique: runAiCritique,
    handleClick: handleClick,
    stop: stop,
    setMockDetector: function (det) { state.mockDetector = det || null; },
    getState: function () { return state; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
