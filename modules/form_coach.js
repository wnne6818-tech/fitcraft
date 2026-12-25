/* FitCraft Module: Dual-Core AI Exercise Form Coach (v20261238)
   - Local Edge: MediaPipe Pose Landmarker (Lite) lazy-loaded from ./vendor/mediapipe/
     (never precached on initial load; cached permanently in fitcraft-ml-v1 for offline use)
   - Real-time camera coaching (skeleton overlay, angle HUD, rep FSM / plank hold timer, voice cues)
   - Post-set local video replay analysis (no video upload; frame-by-frame skeleton & issue timeline)
   - Optional 3-keyframe AI critique (Top + Bottom + Worst Issue strip) reusing FitCraftPhotoAI key
*/
(function (global) {
  'use strict';

  const MODEL_BUNDLE_URL = './vendor/mediapipe/vision_bundle.mjs';
  const MODEL_WASM_DIR = './vendor/mediapipe/wasm';
  const MODEL_TASK_URL = './vendor/mediapipe/pose_landmarker_lite.task';
  const VOICE_GLOBAL_COOLDOWN_MS = 2200;
  const VOICE_ISSUE_COOLDOWN_MS = 4200;
  const KEYFRAME_W = 320;
  const KEYFRAME_H = 380;

  // MediaPipe 33-landmark indices
  const LM = {
    NOSE: 0,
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
    // Hinge
    romanian_deadlift: 'hinge',
    db_romanian_deadlift: 'hinge',
    barbell_deadlift: 'hinge',
    single_leg_rdl: 'hinge',
    back_extension_45: 'hinge',
    // Push-up
    push_up: 'pushup',
    incline_push_up: 'pushup',
    scapular_push_up: 'pushup',
    // Overhead Press
    ohp_barbell: 'ohp',
    db_shoulder_press: 'ohp',
    shoulder_press_machine: 'ohp',
    pike_push_up: 'ohp',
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
    plank_hold: 'plank'
  };

  const PROFILE_META = {
    squat: {
      label: '深蹲力学模型',
      viewHint: '推荐正侧面 45°–90° 全身入镜（看深度/前倾）；正面可测膝盖内扣',
      isHold: false,
      defaultView: 'auto',
      primaryAngleLabel: '膝角',
      checksDesc: '下蹲深度 · 躯干前倾 · 膝盖内扣 · 离心速度'
    },
    hinge: {
      label: '硬拉/髋铰链模型',
      viewHint: '推荐正侧面 90° 全身入镜（注意：微幅圆腰建议配合 AI 三帧精评确认）',
      isHold: false,
      defaultView: 'side',
      primaryAngleLabel: '髋角',
      checksDesc: '髋铰链幅度 · 屈膝程度 · 顶峰防后仰 · 离心速度'
    },
    pushup: {
      label: '俯卧撑力学模型',
      viewHint: '推荐正侧面平放手机于地面高度，保证肩-髋-踝一条直线可见',
      isHold: false,
      defaultView: 'side',
      primaryAngleLabel: '肘角',
      checksDesc: '核心塌腰/撅臀 · 底部屈肘深度 · 推起锁定'
    },
    ohp: {
      label: '推举力学模型',
      viewHint: '推荐正面看腕肘对齐/高低肩，或侧面看仰腰借力',
      isHold: false,
      defaultView: 'auto',
      primaryAngleLabel: '肘角',
      checksDesc: '顶峰推直 · 仰腰借力 · 腕肘垂直对齐'
    },
    curl: {
      label: '二头弯举力学模型',
      viewHint: '推荐正侧面半身以上入镜，看清肩-肘-腕-髋',
      isHold: false,
      defaultView: 'side',
      primaryAngleLabel: '肘角',
      checksDesc: '大臂贴身防前甩 · 躯干防后仰 · 顶峰收缩'
    },
    lunge: {
      label: '弓步/分腿蹲模型',
      viewHint: '推荐侧前方 45° 或正面全身入镜，前腿朝向镜头侧更清晰',
      isHold: false,
      defaultView: 'auto',
      primaryAngleLabel: '前膝角',
      checksDesc: '下蹲深度 · 躯干前倾 · 前膝防内扣'
    },
    plank: {
      label: '平板支撑保持模型',
      viewHint: '推荐正侧面平放手机，肩-髋-踝全身入镜（自动计有效标准秒数）',
      isHold: true,
      defaultView: 'side',
      primaryAngleLabel: '体线角',
      checksDesc: '防塌腰 · 防撅臀 · 有效标准保持计时'
    },
    generic: {
      label: '通用骨架 + AI 三帧精评',
      viewHint: '该动作单摄易受器械/身体遮挡，实时仅提供骨架与辅助线，推荐练完点「AI 三帧精评」查看细节',
      isHold: false,
      defaultView: 'auto',
      primaryAngleLabel: '主关节角',
      checksDesc: '实时骨架辅助线 + 动作易错点清单 + AI 三帧精评'
    }
  };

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
    if (pat === 'squat') return 'squat';
    if (pat === 'lunge') return 'lunge';
    if (pat === 'hinge' && /deadlift|rdl|硬拉|挺身/i.test(id + ' ' + ((exObj && exObj.name) || ''))) return 'hinge';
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

  function calcVerticalTiltDeg(top, bottom) {
    if (!top || !bottom) return null;
    const dx = Math.abs(top.x - bottom.x);
    const dy = Math.abs(top.y - bottom.y);
    if (dx < 1e-5 && dy < 1e-5) return 0;
    return Math.round((Math.atan2(dx, Math.max(dy, 1e-5)) * 180 / Math.PI) * 10) / 10;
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
      ? { side: 'L', sh: lms[LM.L_SH], el: lms[LM.L_EL], wr: lms[LM.L_WR], hip: lms[LM.L_HIP], kn: lms[LM.L_KN], an: lms[LM.L_AN], foot: lms[LM.L_FOOT] }
      : { side: 'R', sh: lms[LM.R_SH], el: lms[LM.R_EL], wr: lms[LM.R_WR], hip: lms[LM.R_HIP], kn: lms[LM.R_KN], an: lms[LM.R_AN], foot: lms[LM.R_FOOT] };
  }

  function detectViewMode(lms, preferredView) {
    if (preferredView === 'front' || preferredView === 'side') return preferredView;
    const lSh = lms[LM.L_SH], rSh = lms[LM.R_SH];
    const lHip = lms[LM.L_HIP], rHip = lms[LM.R_HIP];
    if (!lSh || !rSh || !lHip || !rHip) return 'side';
    const shWidth = Math.hypot(lSh.x - rSh.x, lSh.y - rSh.y);
    const torsoLen = Math.hypot(((lSh.x + rSh.x) / 2) - ((lHip.x + rHip.x) / 2), ((lSh.y + rSh.y) / 2) - ((lHip.y + rHip.y) / 2));
    if (torsoLen < 0.05) return 'front';
    return (shWidth / torsoLen) >= 0.56 ? 'front' : 'side';
  }

  function makeIssue(code, severity, voice, text, joints) {
    return { code: code, severity: severity, voice: voice, text: text, joints: joints || [] };
  }

  // Evaluate single frame for any profile; returns { view, primaryAngle, secondaryLabel, secondaryVal, issues, score, metrics, jointHints }
  function evaluatePoseFrame(profile, lms, opts) {
    const o = opts || {};
    if (!Array.isArray(lms) || lms.length < 29) {
      return { valid: false, view: 'side', primaryAngle: null, issues: [], score: 100, metrics: {}, badJoints: [] };
    }
    const view = detectViewMode(lms, o.viewMode || 'auto');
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
      const kneeAng = calcAngleDeg(s.hip, s.kn, s.an);
      const torsoTilt = calcVerticalTiltDeg(s.sh, s.hip);
      primaryAngle = kneeAng;
      metrics.kneeAngle = kneeAng;
      metrics.torsoTilt = torsoTilt;
      if (torsoTilt !== null) { secondaryLabel = '躯干前倾'; secondaryVal = torsoTilt + '°'; }
      if (!visOk(s.hip) || !visOk(s.kn) || !visOk(s.an)) valid = false;

      if (view === 'front' && visOk(lKn) && visOk(rKn) && visOk(lAn) && visOk(rAn)) {
        const knW = Math.abs(lKn.x - rKn.x);
        const anW = Math.max(0.04, Math.abs(lAn.x - rAn.x));
        const ratio = knW / anW;
        metrics.kneeAnkleRatio = round1(ratio);
        secondaryLabel = '膝踝比';
        secondaryVal = round1(ratio);
        if (kneeAng !== null && kneeAng < 142 && ratio < 0.78) {
          issues.push(makeIssue('knee_valgus', 'danger', '膝盖别内扣', '膝盖内扣！顺着脚尖方向外推打开', [LM.L_KN, LM.R_KN, LM.L_AN, LM.R_AN]));
        }
      }
      if (view === 'side' && kneeAng !== null && torsoTilt !== null && kneeAng < 140 && torsoTilt > 48) {
        issues.push(makeIssue('squat_lean', 'warn', '挺胸别过度前倾', '躯干前倾 ' + torsoTilt + '°（偏大），挺胸收紧腹压', [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP]));
      }
      if (view === 'side' && kneeAng !== null && torsoTilt !== null && kneeAng < 145 && torsoTilt < 8) {
        // Upright good
      }
    } else if (profile === 'hinge') {
      const hipAng = calcAngleDeg(s.sh, s.hip, s.kn);
      const kneeAng = calcAngleDeg(s.hip, s.kn, s.an);
      const torsoTilt = calcVerticalTiltDeg(s.sh, s.hip);
      primaryAngle = hipAng;
      metrics.hipAngle = hipAng;
      metrics.kneeAngle = kneeAng;
      metrics.torsoTilt = torsoTilt;
      if (kneeAng !== null) { secondaryLabel = '膝角'; secondaryVal = kneeAng + '°'; }
      if (!visOk(s.sh) || !visOk(s.hip) || !visOk(s.kn)) valid = false;

      if (hipAng !== null && hipAng < 142 && kneeAng !== null && kneeAng < 128) {
        issues.push(makeIssue('hinge_too_squat', 'warn', '膝盖别弯太多，往后顶髋', '屈膝过多（膝角 ' + kneeAng + '°），硬拉/RDL 需保持髋铰链主导', [LM.L_KN, LM.R_KN, LM.L_HIP, LM.R_HIP]));
      }
      // Lockout hyperextension check: shoulder behind hip past vertical on stand-up
      if (hipAng !== null && hipAng > 165 && torsoTilt !== null && torsoTilt > 16 && s.sh && s.hip && s.kn) {
        const leanSign = (s.sh.x - s.hip.x) * (s.kn.x - s.hip.x);
        if (leanSign < 0) {
          issues.push(makeIssue('hinge_hyperext', 'warn', '顶峰夹臀就好，别后仰', '顶峰过度后仰（' + torsoTilt + '°），收紧臀部立直即止', [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP]));
        }
      }
    } else if (profile === 'pushup') {
      const bodyLine = calcAngleDeg(s.sh, s.hip, s.an);
      const elbowAng = calcAngleDeg(s.sh, s.el, s.wr);
      primaryAngle = elbowAng;
      metrics.bodyLine = bodyLine;
      metrics.elbowAngle = elbowAng;
      if (bodyLine !== null) { secondaryLabel = '体线'; secondaryVal = bodyLine + '°'; }
      if (!visOk(s.sh) || !visOk(s.hip) || !visOk(s.an)) valid = false;

      if (bodyLine !== null && bodyLine < 152 && s.sh && s.hip && s.an) {
        const t = Math.abs(s.an.x - s.sh.x) > 1e-4 ? clamp((s.hip.x - s.sh.x) / (s.an.x - s.sh.x), 0, 1) : 0.5;
        const expectedY = s.sh.y + (s.an.y - s.sh.y) * t;
        if (s.hip.y > expectedY + 0.025) {
          issues.push(makeIssue('pushup_sag', 'danger', '别塌腰，收紧核心', '核心塌腰（体线 ' + bodyLine + '°）！收紧腹臀夹成平板', [LM.L_HIP, LM.R_HIP, LM.L_SH, LM.R_SH]));
        } else {
          issues.push(makeIssue('pushup_pike', 'warn', '屁股放平一点', '臀部抬高（体线 ' + bodyLine + '°），身体保持一条直线', [LM.L_HIP, LM.R_HIP]));
        }
      }
    } else if (profile === 'ohp') {
      const elbowAng = calcAngleDeg(s.sh, s.el, s.wr);
      const torsoTilt = calcVerticalTiltDeg(s.sh, s.hip);
      primaryAngle = elbowAng;
      metrics.elbowAngle = elbowAng;
      metrics.torsoTilt = torsoTilt;
      if (torsoTilt !== null) { secondaryLabel = '躯干倾角'; secondaryVal = torsoTilt + '°'; }
      if (!visOk(s.sh) || !visOk(s.el) || !visOk(s.wr)) valid = false;

      if (view === 'side' && torsoTilt !== null && torsoTilt > 20) {
        issues.push(makeIssue('ohp_leanback', 'danger', '别仰腰借力，收紧腹部', '躯干后仰/倾斜 ' + torsoTilt + '°！收紧核心与臀部防代偿', [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP]));
      }
      if (view === 'front' && visOk(lWr) && visOk(lEl) && visOk(rWr) && visOk(rEl) && visOk(lSh) && visOk(rSh)) {
        const shW = Math.max(0.08, Math.abs(lSh.x - rSh.x));
        const lDiff = Math.abs(lWr.x - lEl.x) / shW;
        const rDiff = Math.abs(rWr.x - rEl.x) / shW;
        if (elbowAng !== null && elbowAng > 90 && (lDiff > 0.34 || rDiff > 0.34)) {
          issues.push(makeIssue('ohp_wrist_stack', 'warn', '手腕对准手肘正上方', '前臂未垂直地面，注意腕肘对齐垂直推举', [LM.L_EL, LM.L_WR, LM.R_EL, LM.R_WR]));
        }
        const shDelta = Math.abs(lSh.y - rSh.y) / shW;
        if (shDelta > 0.16) {
          issues.push(makeIssue('ohp_uneven_sh', 'warn', '双肩保持水平', '左右肩明显高低不平，留意对称发力', [LM.L_SH, LM.R_SH]));
        }
      }
    } else if (profile === 'curl') {
      const elbowAng = calcAngleDeg(s.sh, s.el, s.wr);
      const upperArmTilt = calcVerticalTiltDeg(s.sh, s.el);
      const torsoTilt = calcVerticalTiltDeg(s.sh, s.hip);
      primaryAngle = elbowAng;
      metrics.elbowAngle = elbowAng;
      metrics.upperArmTilt = upperArmTilt;
      metrics.torsoTilt = torsoTilt;
      if (upperArmTilt !== null) { secondaryLabel = '大臂晃角'; secondaryVal = upperArmTilt + '°'; }
      if (!visOk(s.sh) || !visOk(s.el) || !visOk(s.wr)) valid = false;

      if (upperArmTilt !== null && upperArmTilt > 28) {
        issues.push(makeIssue('curl_elbow_swing', 'warn', '夹紧大臂别甩肩', '大臂前甩/偏移 ' + upperArmTilt + '°，肘关节贴稳体侧', [LM.L_SH, LM.R_SH, LM.L_EL, LM.R_EL]));
      }
      if (torsoTilt !== null && torsoTilt > 18) {
        issues.push(makeIssue('curl_body_swing', 'danger', '身体站稳别后仰借力', '躯干摆动借力 ' + torsoTilt + '°，可减重或靠墙固定', [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP]));
      }
    } else if (profile === 'lunge') {
      const lKnAng = visOk(lHip) && visOk(lKn) && visOk(lAn) ? calcAngleDeg(lHip, lKn, lAn) : null;
      const rKnAng = visOk(rHip) && visOk(rKn) && visOk(rAn) ? calcAngleDeg(rHip, rKn, rAn) : null;
      const kneeAng = (lKnAng !== null && rKnAng !== null) ? Math.min(lKnAng, rKnAng) : (lKnAng !== null ? lKnAng : rKnAng);
      const torsoTilt = calcVerticalTiltDeg(s.sh, s.hip);
      primaryAngle = kneeAng;
      metrics.kneeAngle = kneeAng;
      metrics.torsoTilt = torsoTilt;
      if (torsoTilt !== null) { secondaryLabel = '躯干倾角'; secondaryVal = torsoTilt + '°'; }
      if (kneeAng === null) valid = false;

      if (torsoTilt !== null && kneeAng !== null && kneeAng < 140 && torsoTilt > 42) {
        issues.push(makeIssue('lunge_lean', 'warn', '上身稳住别塌腰前趴', '躯干前倾 ' + torsoTilt + '° 过大，收紧核心稳住骨盆', [LM.L_SH, LM.R_SH, LM.L_HIP, LM.R_HIP]));
      }
      if (view === 'front' && visOk(lKn) && visOk(lAn) && visOk(rKn) && visOk(rAn) && visOk(lHip) && visOk(rHip)) {
        const hipW = Math.max(0.06, Math.abs(lHip.x - rHip.x));
        const frontIsLeft = (lKnAng || 180) <= (rKnAng || 180);
        const fKn = frontIsLeft ? lKn : rKn;
        const fAn = frontIsLeft ? lAn : rAn;
        const fHip = frontIsLeft ? lHip : rHip;
        const inward = frontIsLeft ? (fAn.x - fKn.x) : (fKn.x - fAn.x);
        // Note: mirror-agnostic check using relative to hip centerline
        const midHipX = (lHip.x + rHip.x) / 2;
        const knToMid = Math.abs(fKn.x - midHipX);
        const anToMid = Math.abs(fAn.x - midHipX);
        if (kneeAng !== null && kneeAng < 140 && fHip && (anToMid - knToMid) / hipW > 0.28) {
          issues.push(makeIssue('lunge_valgus', 'danger', '前膝对准脚尖别内扣', '前膝向内扣，发力外展对准第 2-3 脚趾', [frontIsLeft ? LM.L_KN : LM.R_KN, frontIsLeft ? LM.L_AN : LM.R_AN]));
        }
        void inward;
      }
    } else if (profile === 'plank') {
      const bodyLine = calcAngleDeg(s.sh, s.hip, s.an);
      primaryAngle = bodyLine;
      metrics.bodyLine = bodyLine;
      secondaryLabel = '标准体线';
      secondaryVal = '≥158°';
      if (!visOk(s.sh) || !visOk(s.hip) || !visOk(s.an)) valid = false;

      if (bodyLine !== null && bodyLine < 155 && s.sh && s.hip && s.an) {
        const t = Math.abs(s.an.x - s.sh.x) > 1e-4 ? clamp((s.hip.x - s.sh.x) / (s.an.x - s.sh.x), 0, 1) : 0.5;
        const expectedY = s.sh.y + (s.an.y - s.sh.y) * t;
        if (s.hip.y > expectedY + 0.025) {
          issues.push(makeIssue('plank_sag', 'danger', '塌腰了，收紧腹臀抬高髋部', '明显塌腰（体线 ' + bodyLine + '°），夹臀卷腹保持直线', [LM.L_HIP, LM.R_HIP, LM.L_SH, LM.R_SH]));
        } else {
          issues.push(makeIssue('plank_pike', 'warn', '屁股太高了，稍微压平', '臀部抬高（体线 ' + bodyLine + '°），身体压平成平板', [LM.L_HIP, LM.R_HIP]));
        }
      }
    } else {
      // Generic skeleton overlay
      const elbowAng = calcAngleDeg(s.sh, s.el, s.wr);
      primaryAngle = elbowAng !== null ? elbowAng : calcAngleDeg(s.hip, s.kn, s.an);
      secondaryLabel = '视角';
      secondaryVal = view === 'front' ? '正面' : '侧面';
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
      badJoints: Array.from(badSet)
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
      repMinAngle: 999,
      repMaxAngle: 0,
      repIssues: {},
      repMinScore: 100,
      issueCounts: {},
      totalFrames: 0,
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
      case 'squat':  return { top: 152, startDesc: 145, bottom: 112, depthGood: 98, depthWarn: '蹲深一点，大腿接近水平', minEcc: 1.0 };
      case 'hinge':  return { top: 155, startDesc: 148, bottom: 122, depthGood: 108, depthWarn: '再屈髋下放一点', minEcc: 1.1 };
      case 'pushup': return { top: 150, startDesc: 140, bottom: 112, depthGood: 98, depthWarn: '胸口再沉低一点', minEcc: 0.9 };
      case 'ohp':    return { top: 152, startDesc: 142, bottom: 100, depthGood: 90, depthWarn: '顶峰再推直一点', inverted: true, minEcc: 0.7 };
      case 'curl':   return { top: 142, startDesc: 130, bottom: 62,  depthGood: 56, depthWarn: '顶峰再向上收紧一点', minEcc: 0.7 };
      case 'lunge':  return { top: 150, startDesc: 142, bottom: 112, depthGood: 98, depthWarn: '前腿再蹲深一点', minEcc: 0.9 };
      default:       return null;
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

    if (tracker.phase === 'ready') {
      if (ang < th.startDesc) {
        tracker.phase = 'desc';
        tracker.repStartMs = t;
        tracker.bottomStartMs = 0;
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
      } else {
        return null;
      }
    }

    if (tracker.phase === 'asc') {
      if (ang >= th.top) {
        const durSec = round1((t - tracker.repStartMs) / 1000);
        const eccSec = tracker.bottomStartMs > tracker.repStartMs ? round1((tracker.bottomStartMs - tracker.repStartMs) / 1000) : 0;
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
    if (!tracker) return { reps: 0, avgScore: 0, topIssues: [], holdValidSec: 0, holdTotalSec: 0, repLog: [] };
    const avgScore = tracker.totalFrames > 0 ? Math.round(tracker.scoreSum / tracker.totalFrames) : 0;
    const topIssues = Object.keys(tracker.issueCounts).map(function (k) { return tracker.issueCounts[k]; })
      .sort(function (a, b) { return b.count - a.count; })
      .slice(0, 4);
    return {
      profile: tracker.profile,
      isHold: tracker.isHold,
      reps: tracker.reps,
      avgScore: avgScore,
      holdValidSec: Math.round(tracker.holdValidSec),
      holdTotalSec: Math.round(tracker.holdTotalSec),
      topIssues: topIssues,
      repLog: tracker.repLog.slice(-12)
    };
  }

  // ==================================================================
  // 2. Runtime State, Lazy Model Loader, Voice Throttle
  // ==================================================================
  const state = {
    open: false,
    exerciseId: 'barbell_back_squat',
    mode: 'camera', // camera | video
    viewMode: 'auto', // auto | side | front
    facingMode: 'environment', // user | environment
    voiceEnabled: true,
    loadingModel: false,
    modelReady: false,
    modelError: '',
    running: false,
    analyzingVideo: false,
    videoUrl: '',
    videoDuration: 0,
    videoProgress: 0,
    stream: null,
    rafId: 0,
    lastDetectMs: 0,
    lastVideoTime: -1,
    prevLandmarks: null,
    tracker: createSessionTracker('squat'),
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

  function getExercise(ctx, exId) {
    const map = (ctx && ctx.EXERCISE_MAP) || (global.FitCraftData && global.FitCraftData.EXERCISE_MAP) || {};
    return map[exId] || { id: exId, name: exId, pattern: 'isolation', steps: [], mistakes: [], breathing: '' };
  }

  function getAllExercises(ctx) {
    if (ctx && typeof ctx.getAllExercises === 'function') return ctx.getAllExercises();
    return (global.FitCraftData && global.FitCraftData.EXERCISES) || [];
  }

  function maybeSpeakCue(cue, ctx) {
    if (!state.voiceEnabled || !cue || !cue.voice) return false;
    const now = Date.now();
    if (now - state.lastVoiceAt < VOICE_GLOBAL_COOLDOWN_MS) return false;
    const lastForCode = state.voiceByCode[cue.code] || 0;
    if (now - lastForCode < VOICE_ISSUE_COOLDOWN_MS) return false;
    const speak = (global.FitCraftWatch && global.FitCraftWatch.speakCoachVoice) || (ctx && ctx.speakCoachVoice);
    if (typeof speak !== 'function') return false;
    state.lastVoiceAt = now;
    state.voiceByCode[cue.code] = now;
    speak(cue.voice);
    return true;
  }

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
    state.loadingModel = true;
    state.modelError = '';
    setStatusBanner('正在懒加载本地姿态模型（约 15MB，仅首次联网下载，后续离线秒开）...', 'warn');
    try {
      const mod = await import(MODEL_BUNDLE_URL);
      const FilesetResolver = mod.FilesetResolver;
      const PoseLandmarker = mod.PoseLandmarker;
      if (!FilesetResolver || !PoseLandmarker) throw new Error('模型运行库导出异常');
      const vision = await FilesetResolver.forVisionTasks(MODEL_WASM_DIR);
      let det = null;
      try {
        det = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_TASK_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5
        });
      } catch (gpuErr) {
        det = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_TASK_URL, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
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
    }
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
        : (prof === 'hinge' || prof === 'plank') ? s.hip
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
  // 5. Camera & Video Replay Analysis Loops
  // ==================================================================
  function processVideoFrame(video, canvas, timestampMs, mirror, tSec) {
    const det = state.mockDetector || state.detector;
    if (!det || !video || video.readyState < 2) return;
    let res = null;
    try {
      res = det.detectForVideo(video, timestampMs);
    } catch (e) {
      return;
    }
    const rawLms = res && res.landmarks && res.landmarks[0];
    if (!rawLms) {
      drawSkeletonOverlay(canvas, video, null, null, mirror);
      setStatusBanner('未检测到人体，请退后半步让全身或关键关节入镜', 'warn');
      return;
    }
    const lms = smoothLandmarks(state.prevLandmarks, rawLms, 0.45);
    state.prevLandmarks = lms;
    const evalRes = evaluatePoseFrame(state.tracker.profile, lms, { viewMode: state.viewMode });
    state.lastEval = evalRes;

    const repEv = updateTracker(state.tracker, evalRes, timestampMs);
    drawSkeletonOverlay(canvas, video, lms, evalRes, mirror);
    syncHudDOM(evalRes);
    maybeCaptureKeyframes(video, canvas, evalRes, mirror, tSec);

    if (evalRes.issues.length > 0 && state.mode === 'camera') {
      maybeSpeakCue(evalRes.issues[0], state.lastCtx);
    } else if (repEv && repEv.cue && state.mode === 'camera') {
      maybeSpeakCue(repEv.cue, state.lastCtx);
    }
  }

  function loopDetect() {
    if (!state.running && !state.analyzingVideo) return;
    const video = document.getElementById('fc-video');
    const canvas = document.getElementById('fc-canvas');
    if (!video || !canvas) { stop(); return; }

    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (state.mode === 'video') {
      if (video.ended || (state.videoDuration > 0 && video.currentTime >= state.videoDuration - 0.05)) {
        syncVideoProgressDOM(100);
        finishCurrentSession();
        return;
      }
      if (video.currentTime !== state.lastVideoTime && now - state.lastDetectMs >= 65) {
        state.lastVideoTime = video.currentTime;
        state.lastDetectMs = now;
        processVideoFrame(video, canvas, now, false, video.currentTime);
        if (state.videoDuration > 0) syncVideoProgressDOM((video.currentTime / state.videoDuration) * 100);
      }
    } else if (now - state.lastDetectMs >= 55) {
      state.lastDetectMs = now;
      processVideoFrame(video, canvas, now, state.facingMode === 'user', (now) / 1000);
    }
    if (typeof requestAnimationFrame === 'function') {
      state.rafId = requestAnimationFrame(loopDetect);
    }
  }

  async function startCamera(ctx) {
    stopMediaOnly();
    state.lastCtx = ctx || state.lastCtx;
    state.mode = 'camera';
    state.lastReport = null;
    state.aiResult = null;
    state.aiError = '';
    resetSessionTracker();
    renderModalBodyInPlace();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setStatusBanner('当前浏览器不支持摄像头（需 HTTPS 安全环境且允许相机权限）', 'danger');
      return false;
    }
    const det = await ensurePoseLandmarker();
    if (!det || !state.open || state.mode !== 'camera') return false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: state.facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      if (!state.open || state.mode !== 'camera') {
        if (stream && stream.getTracks) stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
        return false;
      }
      state.stream = stream;
      state.running = true;
      const video = document.getElementById('fc-video');
      if (video) {
        video.srcObject = stream;
        video.muted = true;
        if (state.facingMode === 'user') video.classList.add('is-mirrored');
        else video.classList.remove('is-mirrored');
        await video.play().catch(function () {});
      }
      renderModalControlsState();
      setStatusBanner('摄像头已开启，请站入画面开始动作', 'ok');
      state.lastDetectMs = 0;
      if (typeof requestAnimationFrame === 'function') state.rafId = requestAnimationFrame(loopDetect);
      return true;
    } catch (err) {
      const name = (err && err.name) || '';
      const msg = name === 'NotAllowedError' ? '未授予摄像头权限，请在浏览器地址栏允许相机访问后重试'
        : name === 'NotFoundError' ? '未检测到可用摄像头设备，可切换到「视频回放分析」'
          : ((err && err.message) || '摄像头启动失败');
      setStatusBanner(msg, 'danger');
      return false;
    }
  }

  async function startVideoAnalysis(file, ctx) {
    if (!file) return false;
    stopMediaOnly();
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
    if (!det || !state.open || state.mode !== 'video') return false;

    const video = document.getElementById('fc-video');
    if (!video || !state.videoUrl) return false;
    video.srcObject = null;
    video.src = state.videoUrl;
    video.muted = true;
    video.classList.remove('is-mirrored');
    video.onloadedmetadata = function () {
      state.videoDuration = Number(video.duration) || 0;
      state.analyzingVideo = true;
      state.lastVideoTime = -1;
      state.lastDetectMs = 0;
      renderModalControlsState();
      setStatusBanner('正在逐帧分析视频（本地推理，不上传原视频）...', 'warn');
      video.play().catch(function () {
        setStatusBanner('请点击画面播放按钮开始分析', 'warn');
      });
      if (typeof requestAnimationFrame === 'function') state.rafId = requestAnimationFrame(loopDetect);
    };
    video.onerror = function () {
      setStatusBanner('无法读取该视频格式，请选择常见 MP4 / MOV 短视频（建议 5–20 秒）', 'danger');
    };
    return true;
  }

  function finishCurrentSession() {
    const summary = summarizeTracker(state.tracker);
    summary.keyframes = state.tracker.keyframes;
    state.lastReport = summary;
    stopMediaOnly();
    renderModalBodyInPlace();
    if (state.lastCtx && state.lastCtx.showToast) {
      state.lastCtx.showToast(summary.isHold
        ? ('分析完成：有效标准保持 ' + summary.holdValidSec + 's · 均分 ' + summary.avgScore)
        : ('分析完成：共完成 ' + summary.reps + ' 次 · 均分 ' + summary.avgScore));
    }
  }

  function stopMediaOnly() {
    if (state.rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    state.running = false;
    state.analyzingVideo = false;
    if (state.stream && typeof state.stream.getTracks === 'function') {
      state.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
    }
    state.stream = null;
    const video = typeof document !== 'undefined' ? document.getElementById('fc-video') : null;
    if (video) {
      try { video.pause(); } catch (e) {}
      try { video.srcObject = null; } catch (e) {}
    }
  }

  function stop() {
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
    state.lastEval = null;
    state.lastVoiceAt = 0;
    state.voiceByCode = Object.create(null);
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
    const report = state.lastReport || Object.assign(summarizeTracker(state.tracker), { keyframes: state.tracker.keyframes });
    const ex = getExercise(c, state.exerciseId);
    state.aiLoading = true;
    state.aiError = '';
    state.aiResult = null;
    renderModalBodyInPlace();

    try {
      const stripDataUrl = await buildKeyframeStripDataUrl(report.keyframes);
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
      state.aiResult = resp;
      state.aiLoading = false;
      renderModalBodyInPlace();
      return true;
    } catch (err) {
      state.aiLoading = false;
      state.aiError = (err && err.message) || 'AI 三帧精评失败';
      renderModalBodyInPlace();
      return false;
    }
  }

  // ==================================================================
  // 7. UI Rendering
  // ==================================================================
  function renderReportHtml(ctx) {
    const rep = state.lastReport;
    if (!rep) return '';
    const ex = getExercise(ctx, state.exerciseId);
    const kfs = rep.keyframes || {};
    const tiles = [kfs.top, kfs.bottom, kfs.worst].filter(function (x) { return x && x.dataUrl; });
    const hasApiKey = Boolean(ctx && ctx.FoodPhotoAI && ctx.FoodPhotoAI.getConfig && ctx.FoodPhotoAI.getConfig().hasApiKey);

    return (
      '<div class="card fc-report-card mt-2">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
          '<div class="fw-600 fs-13">📊 本组动作评估报告 · ' + esc(ex.name) + '</div>' +
          '<span class="badge ' + (rep.avgScore >= 85 ? 'badge-success' : (rep.avgScore >= 68 ? 'badge-warning' : 'badge-danger')) + '">均分 ' + rep.avgScore + '</span>' +
        '</div>' +
        '<div class="fc-hud-grid mb-2">' +
          '<div class="fc-hud-item"><div class="fs-11 text-muted">' + (rep.isHold ? '有效保持' : '完成次数') + '</div><div class="fs-16 fw-700 tabular">' + (rep.isHold ? (rep.holdValidSec + 's / ' + rep.holdTotalSec + 's') : (rep.reps + ' 次')) + '</div></div>' +
          '<div class="fc-hud-item"><div class="fs-11 text-muted">主要待改进</div><div class="fs-12 fw-600">' + (rep.topIssues.length ? esc(rep.topIssues[0].voice || rep.topIssues[0].text) : '姿态很稳 ✅') + '</div></div>' +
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
          '<button type="button" class="btn btn-sm btn-primary" id="btn-fc-ai-critique"' + (state.aiLoading || !tiles.length ? ' disabled' : '') + '>' + (state.aiLoading ? 'AI 精评分析中...' : '🤖 AI 三帧精评（复用视觉 Key）') + '</button>' +
          (!hasApiKey ? '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-config-ai">去配置视觉 AI Key</button>' : '') +
        '</div>' +
        (state.aiError ? '<div class="fs-12 text-error mt-2">' + esc(state.aiError) + '</div>' : '') +
        (state.aiResult ? '<div class="fc-ai-report mt-2"><div class="fs-11 text-muted mb-1">🤖 ' + esc(state.aiResult.model || '视觉 AI') + ' 精评结果：</div><div class="fs-12" style="white-space:pre-wrap;line-height:1.55;">' + esc(state.aiResult.text) + '</div></div>' : '') +
      '</div>'
    );
  }

  function renderModalBodyHtml(ctx) {
    const allExs = getAllExercises(ctx);
    const ex = getExercise(ctx, state.exerciseId);
    const prof = resolveProfile(state.exerciseId, ex);
    const meta = PROFILE_META[prof] || PROFILE_META.generic;
    const supportedFirst = allExs.slice().sort(function (a, b) {
      const sa = resolveProfile(a.id, a) !== 'generic' ? 0 : 1;
      const sb = resolveProfile(b.id, b) !== 'generic' ? 0 : 1;
      return sa !== sb ? sa - sb : 0;
    });

    const tr = state.tracker;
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
            '<option value="side"' + (state.viewMode === 'side' ? ' selected' : '') + '>侧面</option>' +
            '<option value="front"' + (state.viewMode === 'front' ? ' selected' : '') + '>正面</option>' +
          '</select>' +
        '</div>' +

        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="flex flex-wrap gap-1">' +
            '<button type="button" class="pill' + (state.mode === 'camera' ? ' active' : '') + '" data-fc-mode="camera">📷 实时摄像头</button>' +
            '<button type="button" class="pill' + (state.mode === 'video' ? ' active' : '') + '" data-fc-mode="video">🎬 视频回放分析</button>' +
          '</div>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-fc-toggle-voice">' + (state.voiceEnabled ? '🔊 语音纠错:开' : '🔇 语音纠错:关') + '</button>' +
        '</div>' +

        '<div class="fs-11 text-muted" style="padding:6px 8px;border-radius:8px;background:var(--secondary);line-height:1.45;">' +
          '<strong>' + esc(meta.label) + '：</strong>' + esc(meta.checksDesc) + ' · ' + esc(meta.viewHint) +
        '</div>' +

        '<div class="fc-stage">' +
          '<video id="fc-video" class="fc-video' + (state.mode === 'camera' && state.facingMode === 'user' ? ' is-mirrored' : '') + '" playsinline muted webkit-playsinline></video>' +
          '<canvas id="fc-canvas" class="fc-canvas"></canvas>' +
        '</div>' +

        '<div id="fc-cue-banner" class="fc-cue-banner is-ok">' +
          (state.loadingModel ? '正在加载本地姿态模型...' : (state.running ? '已开启检测，请入镜开始动作' : (state.analyzingVideo ? '正在分析导入视频...' : '就绪：点击下方按钮开启实时纠错，或导入短视频回放分析'))) +
        '</div>' +

        '<div class="fc-hud-grid">' +
          '<div class="fc-hud-item"><div class="fs-11 text-muted">' + (meta.isHold ? '有效保持' : '已计次数') + '</div><div class="fs-18 fw-700 tabular" id="fc-hud-reps">' + (meta.isHold ? (Math.round(tr.holdValidSec) + 's') : tr.reps) + '</div></div>' +
          '<div class="fc-hud-item"><div class="fs-11 text-muted">姿态得分</div><div class="fs-18 fw-700 tabular" id="fc-hud-score">--</div></div>' +
          '<div class="fc-hud-item"><div class="fs-11 text-muted">' + esc(meta.primaryAngleLabel) + '</div><div class="fs-18 fw-700 tabular" id="fc-hud-angle">--</div></div>' +
          '<div class="fc-hud-item"><div class="fs-11 text-muted" id="fc-hud-secondary-lbl">状态</div><div class="fs-14 fw-600 tabular" id="fc-hud-secondary">待机</div></div>' +
        '</div>' +

        (state.mode === 'camera'
          ? '<div class="flex flex-wrap gap-2" id="fc-controls-row">' +
              (!state.running
                ? '<button type="button" class="btn btn-sm btn-primary" id="btn-fc-start-cam">▶ 开启实时纠错</button>'
                : '<button type="button" class="btn btn-sm btn-danger" id="btn-fc-stop-report">⏹ 结束并生成报告</button>') +
              '<button type="button" class="btn btn-sm btn-secondary" id="btn-fc-flip-cam">🔄 切换前后摄</button>' +
              '<button type="button" class="btn btn-sm btn-secondary" id="btn-fc-reset">↺ 清零重计</button>' +
            '</div>'
          : '<div class="space-y-2" id="fc-controls-row">' +
              '<div class="flex flex-wrap items-center gap-2">' +
                '<label class="btn btn-sm btn-primary" style="cursor:pointer;">📁 选择短视频分析<input id="fc-video-input" type="file" accept="video/*" style="display:none;"/></label>' +
                (state.analyzingVideo ? '<button type="button" class="btn btn-sm btn-danger" id="btn-fc-stop-report">⏹ 提前结束出报告</button>' : '') +
              '</div>' +
              (state.analyzingVideo
                ? '<div class="flex items-center gap-2"><div class="progress-track" style="flex:1;"><div class="progress-fill" id="fc-video-progress-fill" style="width:0%;"></div></div><span class="fs-11 tabular text-muted" id="fc-video-progress-txt">0%</span></div>'
                : '') +
            '</div>') +

        renderReportHtml(ctx) +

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
    if (state.mode === 'camera') {
      row.innerHTML =
        (!state.running
          ? '<button type="button" class="btn btn-sm btn-primary" id="btn-fc-start-cam">▶ 开启实时纠错</button>'
          : '<button type="button" class="btn btn-sm btn-danger" id="btn-fc-stop-report">⏹ 结束并生成报告</button>') +
        '<button type="button" class="btn btn-sm btn-secondary" id="btn-fc-flip-cam">🔄 切换前后摄</button>' +
        '<button type="button" class="btn btn-sm btn-secondary" id="btn-fc-reset">↺ 清零重计</button>';
    }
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
    resetSessionTracker();
    const ex = getExercise(state.lastCtx, exId);
    if (state.lastCtx && state.lastCtx.openModal) {
      state.lastCtx.openModal('AI 动作实时纠错教练 · ' + ex.name, '端侧本地骨骼检测（视频不上传）+ 可选三帧视觉 AI 精评', renderModalBodyHtml(state.lastCtx));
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
      const m = target.getAttribute('data-fc-mode') === 'video' ? 'video' : 'camera';
      stopMediaOnly();
      state.mode = m;
      state.lastReport = null;
      renderModalBodyInPlace();
      return true;
    }
    if (id === 'btn-fc-start-cam') {
      startCamera(ctx);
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
      renderModalBodyInPlace();
      return true;
    }
    if (id === 'btn-fc-toggle-voice') {
      state.voiceEnabled = !state.voiceEnabled;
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
        resetSessionTracker();
        const ex = getExercise(state.lastCtx, state.exerciseId);
        const mt = document.getElementById('modal-title');
        if (mt) mt.textContent = 'AI 动作实时纠错教练 · ' + ex.name;
        renderModalBodyInPlace();
      } else if (t.id === 'fc-view-select') {
        state.viewMode = t.value || 'auto';
      } else if (t.id === 'fc-video-input') {
        const file = t.files && t.files[0];
        if (file) startVideoAnalysis(file, state.lastCtx);
      }
    });
  }

  global.FitCraftFormCoach = {
    PROFILE_META: PROFILE_META,
    EXERCISE_PROFILE_MAP: EXERCISE_PROFILE_MAP,
    resolveProfile: resolveProfile,
    calcAngleDeg: calcAngleDeg,
    calcVerticalTiltDeg: calcVerticalTiltDeg,
    smoothLandmarks: smoothLandmarks,
    detectViewMode: detectViewMode,
    evaluatePoseFrame: evaluatePoseFrame,
    createSessionTracker: createSessionTracker,
    updateTracker: updateTracker,
    summarizeTracker: summarizeTracker,
    openFormCoachModal: openFormCoachModal,
    runAiCritique: runAiCritique,
    handleClick: handleClick,
    stop: stop,
    setMockDetector: function (det) { state.mockDetector = det || null; },
    getState: function () { return state; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
