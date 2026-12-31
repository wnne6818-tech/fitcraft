/* FitCraft Module: Posture-Linked Coaching & 18-Part Anatomical Stats (v20261255)
   - Unifies global 8-item posture logs/selfChecks + regional standing/seated logs (localPostureLogs)
     into 12 canonical issues with latest-per-(regionId, postureMode) override semantics
   - Links active posture issues (incl. lower_limb_valgus 下肢力线不正/小腿外翻) to tailored
     force-pattern shifts, concrete adjustments, warmup chips, and spoken headphone cues
   - Granular 18-part anatomical muscle tagging covering all 87 built-in exercises + custom inference
   - Powers Active Workout, Exercise Modal, Voice Guide, Form Coach, Finish Modal, History, CSV & Insights
*/
(function (global) {
  'use strict';

  const VERSION = 'v20261255';

  const MACRO_GROUP_ORDER = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'];
  const MACRO_GROUP_LABELS = {
    chest: '胸部',
    back: '背部',
    shoulders: '肩部',
    arms: '手臂',
    legs: '下肢臀腿',
    core: '核心'
  };

  const ANATOMY_ORDER = [
    'upper_chest', 'mid_lower_chest', 'serratus',
    'lats', 'upper_back', 'erector_spinae',
    'front_delt', 'side_delt', 'rear_delt_cuff',
    'biceps', 'triceps', 'forearms',
    'quads', 'glutes', 'hamstrings', 'calves',
    'abs_deep', 'obliques'
  ];

  const ANATOMY_PARTS = {
    upper_chest: { id: 'upper_chest', macro: 'chest', label: '上胸·锁骨部', short: '上胸' },
    mid_lower_chest: { id: 'mid_lower_chest', macro: 'chest', label: '中下胸·胸肋部', short: '中下胸' },
    serratus: { id: 'serratus', macro: 'chest', label: '前锯肌', short: '前锯肌' },
    lats: { id: 'lats', macro: 'back', label: '背阔肌', short: '背阔肌' },
    upper_back: { id: 'upper_back', macro: 'back', label: '上背·中下斜方/菱形肌', short: '上背/菱形' },
    erector_spinae: { id: 'erector_spinae', macro: 'back', label: '竖脊肌·下背', short: '竖脊肌' },
    front_delt: { id: 'front_delt', macro: 'shoulders', label: '三角肌前束', short: '前束' },
    side_delt: { id: 'side_delt', macro: 'shoulders', label: '三角肌中束', short: '中束' },
    rear_delt_cuff: { id: 'rear_delt_cuff', macro: 'shoulders', label: '三角肌后束·肩袖', short: '后束/肩袖' },
    biceps: { id: 'biceps', macro: 'arms', label: '肱二头肌·肱肌', short: '二头/肱肌' },
    triceps: { id: 'triceps', macro: 'arms', label: '肱三头肌', short: '三头' },
    forearms: { id: 'forearms', macro: 'arms', label: '前臂·握力', short: '前臂握力' },
    quads: { id: 'quads', macro: 'legs', label: '股四头肌', short: '股四头' },
    glutes: { id: 'glutes', macro: 'legs', label: '臀大肌·臀中肌', short: '臀大/臀中' },
    hamstrings: { id: 'hamstrings', macro: 'legs', label: '腘绳肌', short: '腘绳肌' },
    calves: { id: 'calves', macro: 'legs', label: '小腿·腓肠/比目鱼', short: '小腿' },
    abs_deep: { id: 'abs_deep', macro: 'core', label: '腹直肌·腹横肌', short: '腹直/腹横' },
    obliques: { id: 'obliques', macro: 'core', label: '腹斜肌', short: '腹斜肌' }
  };

  // Explicit 18-part anatomical map for ALL 87 built-in exercises
  const EXERCISE_ANATOMY_MAP = {
    // ===== Chest (11) =====
    barbell_bench_press: { primary: ['mid_lower_chest'], secondary: ['upper_chest', 'front_delt', 'triceps'], focusNote: '肩胛后缩下沉，重点刺激胸大肌胸肋部水平内收。' },
    dumbbell_bench_press: { primary: ['mid_lower_chest'], secondary: ['upper_chest', 'front_delt', 'triceps'], focusNote: '行程比杠铃更深，底端充分拉伸中下胸外缘。' },
    incline_dumbbell_press: { primary: ['upper_chest'], secondary: ['front_delt', 'triceps'], focusNote: '30°凳角精准命中胸大肌锁骨部，避免前束抢发力。' },
    incline_barbell_press: { primary: ['upper_chest'], secondary: ['mid_lower_chest', 'front_delt', 'triceps'], focusNote: '高稳定性渐进负重强化上胸厚度。' },
    cable_chest_fly: { primary: ['mid_lower_chest'], secondary: ['upper_chest', 'front_delt'], focusNote: '全行程恒定张力，顶峰夹胸强化中缝内收。' },
    push_up: { primary: ['mid_lower_chest'], secondary: ['serratus', 'front_delt', 'triceps', 'abs_deep'], focusNote: '自重闭链推举，顺带激活前锯肌与核心刚性。' },
    incline_push_up: { primary: ['mid_lower_chest'], secondary: ['serratus', 'front_delt', 'triceps'], focusNote: '降阶垫高上身，建立肩胛稳定与胸肌发力感。' },
    pec_deck_fly: { primary: ['mid_lower_chest'], secondary: ['upper_chest', 'front_delt'], focusNote: '固定轨迹孤立胸肌水平内收，降低肱三头借力。' },
    weighted_dip: { primary: ['mid_lower_chest', 'triceps'], secondary: ['front_delt', 'serratus'], focusNote: '躯干微前倾偏向胸肋下沿，直立则更偏向三头。' },
    chest_press_machine: { primary: ['mid_lower_chest'], secondary: ['upper_chest', 'front_delt', 'triceps'], focusNote: '轨道稳定适合冲击高容量力竭组与安全退阶。' },
    scapular_push_up: { primary: ['serratus'], secondary: ['mid_lower_chest', 'abs_deep'], focusNote: '直肘前引后缩肩胛骨，专练前锯肌与护肩贴壁。' },

    // ===== Back (14) =====
    lat_pulldown: { primary: ['lats'], secondary: ['upper_back', 'biceps', 'forearms'], focusNote: '肩胛先下沉再拉肘贴肋，打造倒三角宽度。' },
    pull_up: { primary: ['lats'], secondary: ['upper_back', 'biceps', 'forearms', 'abs_deep'], focusNote: '黄金自重垂直拉，全身张力链带动背阔与上背。' },
    barbell_row: { primary: ['upper_back', 'lats'], secondary: ['erector_spinae', 'rear_delt_cuff', 'biceps', 'forearms'], focusNote: '髋铰链等长支撑，厚度与背部整体力量主项。' },
    single_arm_db_row: { primary: ['lats'], secondary: ['upper_back', 'rear_delt_cuff', 'biceps', 'obliques'], focusNote: '单侧更大拉伸幅度，纠正左右背力不均并抗旋转。' },
    seated_cable_row: { primary: ['upper_back'], secondary: ['lats', 'rear_delt_cuff', 'biceps', 'erector_spinae'], focusNote: '肘贴肋向肚脐拉，强力收缩中下斜方与菱形肌。' },
    face_pull: { primary: ['rear_delt_cuff', 'upper_back'], secondary: ['forearms'], focusNote: '肩外旋+后缩双复合动作，改善圆肩与护肩袖。' },
    band_pulldown: { primary: ['lats'], secondary: ['upper_back', 'rear_delt_cuff', 'biceps'], focusNote: '居家激活背阔与下沉肩胛控制。' },
    chest_supported_row_machine: { primary: ['upper_back', 'lats'], secondary: ['rear_delt_cuff', 'biceps'], focusNote: '胸托消除下背疲劳，专注挤压上背肌群。' },
    single_arm_cable_pulldown: { primary: ['lats'], secondary: ['upper_back', 'biceps', 'obliques'], focusNote: '单侧弧线精准顺应背阔肌下束走向。' },
    neutral_grip_pulldown: { primary: ['lats'], secondary: ['upper_back', 'biceps', 'forearms'], focusNote: '对握减少肩内旋压力，兼顾背阔厚度与宽度。' },
    single_arm_machine_row: { primary: ['lats', 'upper_back'], secondary: ['rear_delt_cuff', 'biceps'], focusNote: '单侧固定轨迹强化顶峰收缩，平衡左右力量。' },
    flared_elbow_row: { primary: ['upper_back', 'rear_delt_cuff'], secondary: ['biceps'], focusNote: '大臂外展约60–75°精准命中斜方中下束与后束。' },
    underhand_lat_pulldown: { primary: ['lats'], secondary: ['biceps', 'upper_back', 'forearms'], focusNote: '反握增大肩伸行程，加强背阔下部拉伸收缩。' },
    wall_supported_db_row: { primary: ['lats', 'upper_back'], secondary: ['rear_delt_cuff', 'biceps', 'forearms'], focusNote: '靠墙/撑凳锁死躯干，杜绝借力摆动。' },

    // ===== Legs (17) =====
    barbell_back_squat: { primary: ['quads', 'glutes'], secondary: ['hamstrings', 'erector_spinae', 'abs_deep'], focusNote: '下肢之王，同步构建股四头、臀大肌与躯干刚性。' },
    goblet_squat: { primary: ['quads', 'glutes'], secondary: ['abs_deep', 'upper_back'], focusNote: '前置配重自然促挺胸，纠正重心后倒并练深蹲轨迹。' },
    bodyweight_squat: { primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves'], focusNote: '建立髋膝踝联动与下肢力线控制基础。' },
    romanian_deadlift: { primary: ['hamstrings', 'glutes'], secondary: ['erector_spinae', 'forearms', 'upper_back'], focusNote: '髋铰链主导，离心深度拉伸腘绳肌与臀大肌。' },
    db_romanian_deadlift: { primary: ['hamstrings', 'glutes'], secondary: ['erector_spinae', 'forearms'], focusNote: '哑铃贴腿下滑，更易调整握距与骨盆中立。' },
    bulgarian_split_squat: { primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves', 'obliques'], focusNote: '高价值单腿训练，强力激活臀中肌稳定膝力线。' },
    reverse_lunge: { primary: ['quads', 'glutes'], secondary: ['hamstrings', 'calves', 'abs_deep'], focusNote: '后撤步减少前膝剪切力，兼顾单腿稳定。' },
    leg_press: { primary: ['quads'], secondary: ['glutes', 'hamstrings'], focusNote: '护腰大负荷强化股四头，脚位高低可微调臀腿比例。' },
    glute_bridge: { primary: ['glutes'], secondary: ['hamstrings', 'abs_deep'], focusNote: '孤立髋伸激活臀大肌，改善久坐臀肌失忆。' },
    standing_calf_raise: { primary: ['calves'], secondary: [], focusNote: '直膝偏重腓肠肌，底端停顿2秒充分拉长跟腱。' },
    hack_squat_machine: { primary: ['quads'], secondary: ['glutes'], focusNote: '靠背锁稳躯干，最大化股四头肌离心张力。' },
    leg_extension_machine: { primary: ['quads'], secondary: [], focusNote: '开链精准孤立股四头，尤其刺激股直肌与股内侧肌。' },
    seated_leg_curl_machine: { primary: ['hamstrings'], secondary: ['calves'], focusNote: '坐姿屈髋预拉长腘绳肌，肌肥大刺激极佳。' },
    barbell_deadlift: { primary: ['glutes', 'hamstrings', 'erector_spinae'], secondary: ['quads', 'lats', 'upper_back', 'forearms'], focusNote: '全身后链爆发与脊柱抗屈曲巅峰复合动作。' },
    single_leg_rdl: { primary: ['hamstrings', 'glutes'], secondary: ['erector_spinae', 'obliques', 'calves'], focusNote: '单腿抗旋转铰链，极佳考验臀中肌与足弓稳定。' },
    barbell_front_squat: { primary: ['quads'], secondary: ['glutes', 'upper_back', 'abs_deep'], focusNote: '躯干更直立，大幅提升股四头与上背抗含胸压力。' },
    back_extension_45: { primary: ['erector_spinae', 'glutes'], secondary: ['hamstrings'], focusNote: '控制骨盆铰链，兼顾臀大肌与下背耐力。' },

    // ===== Shoulders (9) =====
    ohp_barbell: { primary: ['front_delt'], secondary: ['side_delt', 'triceps', 'serratus', 'abs_deep'], focusNote: '站姿垂直推，强力考验前束、三头与核心抗超伸。' },
    db_shoulder_press: { primary: ['front_delt'], secondary: ['side_delt', 'triceps', 'upper_back'], focusNote: '肘略前收进入肩胛平面，推肩更安全贴合关节。' },
    pike_push_up: { primary: ['front_delt'], secondary: ['triceps', 'serratus', 'upper_chest'], focusNote: '居家自重模拟垂直推举轨迹。' },
    db_lateral_raise: { primary: ['side_delt'], secondary: ['upper_back'], focusNote: '沿肩胛平面略前举，沉肩防斜方上束过多代偿。' },
    cable_lateral_raise: { primary: ['side_delt'], secondary: ['upper_back'], focusNote: '底部张力充沛，连续雕琢肩中束视觉宽度。' },
    reverse_db_fly: { primary: ['rear_delt_cuff'], secondary: ['upper_back'], focusNote: '水平外展刺激后束，对抗日常圆肩体态。' },
    shoulder_press_machine: { primary: ['front_delt'], secondary: ['side_delt', 'triceps'], focusNote: '轨道支撑减少稳定负担，安全累积推肩容量。' },
    cable_y_lateral_raise: { primary: ['side_delt', 'rear_delt_cuff'], secondary: ['upper_back'], focusNote: '微外旋Y字轨迹兼顾中后束与下斜方协同。' },
    single_arm_db_lateral_raise: { primary: ['side_delt'], secondary: ['obliques', 'forearms'], focusNote: '扶柱倾身改变力臂峰值，精准拉满中束刺激。' },

    // ===== Arms (9) =====
    db_bicep_curl: { primary: ['biceps'], secondary: ['forearms'], focusNote: '大臂贴体稳住，全程旋后榨干二头肌长短头。' },
    hammer_curl: { primary: ['biceps', 'forearms'], secondary: [], focusNote: '中立握偏向肱肌与肱桡肌，增加手臂立体厚度。' },
    tricep_rope_pushdown: { primary: ['triceps'], secondary: ['forearms'], focusNote: '尾端外分充分锁定，重点打击三头外侧头。' },
    db_overhead_tricep: { primary: ['triceps'], secondary: ['abs_deep'], focusNote: '举过头顶预拉长三头长头，肌肥大效率高。' },
    cable_bicep_curl: { primary: ['biceps'], secondary: ['forearms'], focusNote: '底端与顶端均维持持续张力，适合代谢增肌。' },
    ez_bar_curl: { primary: ['biceps'], secondary: ['forearms'], focusNote: '微屈握角降低手腕尺偏应力，方便稳步加重。' },
    incline_skull_crusher: { primary: ['triceps'], secondary: ['forearms'], focusNote: '微上斜延长三头长头力臂，注意护肘控速。' },
    seated_cable_bicep_curl: { primary: ['biceps'], secondary: ['forearms'], focusNote: '靠膝限位彻底隔离躯干借力。' },
    cable_bar_pushdown: { primary: ['triceps'], secondary: ['forearms'], focusNote: '直杆大负荷强化三头内/外侧头伸肘力量。' },

    // ===== Core (6) =====
    plank_hold: { primary: ['abs_deep'], secondary: ['obliques', 'serratus', 'glutes'], focusNote: '腹横肌筒体抗伸展刚性，避免塌腰撅臀。' },
    hanging_leg_raise: { primary: ['abs_deep'], secondary: ['obliques', 'forearms'], focusNote: '必须带骨盆后卷，否则主要练到髂腰肌。' },
    dead_bug: { primary: ['abs_deep'], secondary: ['obliques'], focusNote: '腰椎贴地抗伸展训练，改善骨盆前倾黄金动作。' },
    crunch_bicycle: { primary: ['obliques', 'abs_deep'], secondary: [], focusNote: '交替胸廓旋转，避免抱头拉颈借力。' },
    ab_wheel_rollout: { primary: ['abs_deep'], secondary: ['lats', 'serratus', 'obliques'], focusNote: '高阶抗伸展核心主项，锁死骨盆微后倾。' },
    cable_crunch: { primary: ['abs_deep'], secondary: ['obliques'], focusNote: '可量化加重卷腹，真正针对腹直肌增厚。' },

    // ===== Cardio (5, isStrength: false) =====
    treadmill_incline_walk: { primary: ['glutes', 'calves'], secondary: ['hamstrings', 'quads', 'abs_deep'], focusNote: '低冲击有氧燃脂，切忌死扶把手借力。', isStrength: false },
    stationary_bike: { primary: ['quads', 'calves'], secondary: ['hamstrings', 'glutes'], focusNote: '零冲击膝友有氧，调好座高保护髌股关节。', isStrength: false },
    rowing_machine: { primary: ['lats', 'quads'], secondary: ['upper_back', 'glutes', 'hamstrings', 'abs_deep'], focusNote: '全身心肺协调，遵循腿推→髋倾→臂拉顺序。', isStrength: false },
    hiit_burpee_tabata: { primary: ['quads', 'glutes', 'calves'], secondary: ['mid_lower_chest', 'front_delt', 'abs_deep'], focusNote: '高冲击心肺间歇，落地缓冲严防膝内扣。', isStrength: false },
    brisk_walk_outdoor: { primary: ['calves', 'glutes'], secondary: ['quads', 'hamstrings', 'abs_deep'], focusNote: '日常恢复有氧，注意步态滚足与骨盆稳定。', isStrength: false },

    // ===== Warmup (8, isStrength: false) =====
    wu_dynamic_full: { primary: ['glutes', 'quads'], secondary: ['upper_back', 'rear_delt_cuff', 'calves'], focusNote: '提高体温与滑液分泌，唤醒全身动力链。', isStrength: false },
    wu_shoulder_cuff: { primary: ['rear_delt_cuff'], secondary: ['upper_back', 'serratus'], focusNote: '练胸推肩前预激活冈下肌/小圆肌稳固肱骨头。', isStrength: false },
    wu_scapular_band: { primary: ['upper_back', 'rear_delt_cuff'], secondary: ['serratus', 'lats'], focusNote: '激活肩胛上回旋/后缩，减少耸肩代偿。', isStrength: false },
    wu_worlds_greatest: { primary: ['glutes', 'upper_back'], secondary: ['hamstrings', 'quads', 'obliques'], focusNote: '一体化开髋+胸椎旋转+腘绳肌动态激活。', isStrength: false },
    wu_cat_cow: { primary: ['erector_spinae', 'abs_deep'], secondary: ['upper_back', 'glutes'], focusNote: '节段式松解胸腰椎灵活度与骨盆感知。', isStrength: false },
    wu_hip_ankle_mobility: { primary: ['calves', 'glutes'], secondary: ['quads', 'hamstrings'], focusNote: '深蹲前释放踝背屈与髋外旋，从源头防膝内扣。', isStrength: false },
    wu_glute_activation: { primary: ['glutes'], secondary: ['hamstrings', 'abs_deep'], focusNote: '唤醒臀大肌与臀中肌，防止腿日腰代偿或内扣。', isStrength: false },
    wu_science_warmup: { primary: ['upper_back', 'glutes'], secondary: ['rear_delt_cuff', 'calves', 'abs_deep'], focusNote: 'RAMP科学热身流程，替代练前长时静拉。', isStrength: false },

    // ===== Stretch (8, isStrength: false) =====
    st_chest_doorway: { primary: ['mid_lower_chest', 'upper_chest'], secondary: ['front_delt'], focusNote: '放松紧缩胸大/胸小肌，释放圆肩前牵力。', isStrength: false },
    st_lat_back: { primary: ['lats', 'upper_back'], secondary: ['erector_spinae'], focusNote: '拉长紧张背阔肌，缓解耸肩与含胸受限。', isStrength: false },
    st_tricep_shoulder: { primary: ['triceps', 'rear_delt_cuff'], secondary: ['side_delt'], focusNote: '缓解上肢推举后臂后侧与肩袖紧绷。', isStrength: false },
    st_quad_hipflexor: { primary: ['quads'], secondary: ['abs_deep'], focusNote: '松解髂腰肌与股直肌，直接缓解骨盆前倾。', isStrength: false },
    st_hamstring_glute: { primary: ['hamstrings', 'glutes'], secondary: ['erector_spinae'], focusNote: '释放后链紧绷，减少骨盆后倾与下背牵扯。', isStrength: false },
    st_calf_release: { primary: ['calves'], secondary: [], focusNote: '直膝/屈膝双层拉松腓肠肌与比目鱼肌，改善踝背屈。', isStrength: false },
    st_fullbody_cooldown: { primary: ['quads', 'hamstrings', 'lats'], secondary: ['mid_lower_chest', 'glutes', 'calves'], focusNote: '练后降心率与全身肌纤维长度恢复。', isStrength: false },
    st_foam_roller: { primary: ['quads', 'glutes', 'upper_back'], secondary: ['hamstrings', 'calves', 'lats'], focusNote: '筋膜滚压松解痛点，加速血液循环排酸。', isStrength: false }
  };

  const ISSUE_META = {
    lower_limb_valgus: {
      id: 'lower_limb_valgus',
      title: '下肢力线不正 · 小腿外翻 / 膝内扣 / 足弓塌陷',
      shortTitle: '小腿外翻/膝内扣',
      baseOrder: 1
    },
    lower_limb_varus: {
      id: 'lower_limb_varus',
      title: '下肢力线偏 O 型 · 小腿内翻 / 膝外侧应力',
      shortTitle: '膝外翻/O型倾向',
      baseOrder: 2
    },
    lower_limb_asym: {
      id: 'lower_limb_asym',
      title: '双下肢受力不对称 / 习惯翘腿骨盆偏移',
      shortTitle: '下肢不对称',
      baseOrder: 3
    },
    knee_hyperextension: {
      id: 'knee_hyperextension',
      title: '膝关节习惯性超伸 / 锁膝反弓',
      shortTitle: '膝超伸',
      baseOrder: 4
    },
    pelvic_anterior: {
      id: 'pelvic_anterior',
      title: '骨盆前倾 / 腰椎前凸增大',
      shortTitle: '骨盆前倾',
      baseOrder: 5
    },
    pelvic_slump_ppt: {
      id: 'pelvic_slump_ppt',
      title: '骨盆后倾 / 久坐含腰塌背',
      shortTitle: '骨盆后倾/含腰',
      baseOrder: 6
    },
    head_forward: {
      id: 'head_forward',
      title: '头前引 / 乌龟颈前探',
      shortTitle: '头前引',
      baseOrder: 7
    },
    rounded_shoulders: {
      id: 'rounded_shoulders',
      title: '圆肩含胸 / 胸椎曲度增大',
      shortTitle: '圆肩含胸',
      baseOrder: 8
    },
    winged_scapula: {
      id: 'winged_scapula',
      title: '翼状肩胛 / 前锯肌稳定性不足',
      shortTitle: '翼状肩胛',
      baseOrder: 9
    },
    shoulder_imbalance: {
      id: 'shoulder_imbalance',
      title: '高低肩 / 单侧肩胛代偿',
      shortTitle: '高低肩',
      baseOrder: 10
    },
    wrist_strain: {
      id: 'wrist_strain',
      title: '手腕过度背伸 / 前臂腕管劳损',
      shortTitle: '手腕劳损',
      baseOrder: 11
    },
    possible_scoliosis: {
      id: 'possible_scoliosis',
      title: '疑似脊柱侧弯 / 左右明显不对称',
      shortTitle: '侧弯筛查提示',
      baseOrder: 12
    }
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uniq(arr) {
    const seen = Object.create(null);
    const out = [];
    (arr || []).forEach(function (x) {
      if (!x || seen[x]) return;
      seen[x] = true;
      out.push(x);
    });
    return out;
  }

  function getPartMeta(id) {
    return ANATOMY_PARTS[id] || { id: id, macro: 'core', label: id, short: id };
  }

  function inferCustomAnatomy(ex) {
    const txt = [ex && ex.name, ex && ex.tips, (ex && Array.isArray(ex.steps) ? ex.steps.join(' ') : '')].join(' ').toLowerCase();
    const m = (ex && ex.muscle) || '';
    const primary = [];
    const secondary = [];
    if (/上胸|(上斜|incline).*(胸|推|飞鸟|夹胸|chest|press|fly)/.test(txt)) {
      primary.push('upper_chest');
      if (/胸|卧推|飞鸟|夹胸|chest|press|fly/.test(txt)) secondary.push('mid_lower_chest');
    } else if (/胸|卧推|飞鸟|夹胸|俯卧撑|bench|chest|fly/.test(txt)) primary.push('mid_lower_chest');
    if (/前锯|肩胛俯卧撑|serratus/.test(txt)) primary.push('serratus');
    if (/背阔|下拉|引体|pulldown|pull[- ]?up|lat/.test(txt)) primary.push('lats');
    if (/划船|菱形|斜方|面拉|row|face pull/.test(txt)) primary.push('upper_back');
    if (/竖脊|背伸|山羊|硬拉|deadlift|back extension/.test(txt)) primary.push('erector_spinae');
    if (/推肩|推举|前束|ohp|shoulder press/.test(txt)) primary.push('front_delt');
    if (/侧平举|中束|lateral/.test(txt)) primary.push('side_delt');
    if (/后束|肩袖|外旋|rear delt|cuff/.test(txt)) primary.push('rear_delt_cuff');
    if (/二头|弯举|肱肌|bicep|curl/.test(txt)) primary.push('biceps');
    if (/三头|下压|臂屈伸|tricep|pushdown|dip/.test(txt)) primary.push('triceps');
    if (/前臂|握力|锤式|hammer|forearm|wrist/.test(txt)) secondary.push('forearms');
    if (/深蹲|腿屈伸|哈克|倒蹬|股四|squat|leg press|leg extension|quad/.test(txt)) primary.push('quads');
    if (/臀|箭步|分腿|glute|lunge|bridge/.test(txt)) primary.push('glutes');
    if (/罗马尼亚|腿弯举|腘绳|rdl|hamstring|leg curl/.test(txt)) primary.push('hamstrings');
    if (/提踵|小腿|腓肠|比目鱼|calf/.test(txt)) primary.push('calves');
    if (/腹直|卷腹|平板|死虫|健腹轮|核心|plank|crunch|dead bug|abs/.test(txt)) primary.push('abs_deep');
    if (/腹斜|侧桥|旋转|oblique/.test(txt)) primary.push('obliques');

    if (!primary.length) {
      if (m === 'chest') { primary.push('mid_lower_chest'); secondary.push('front_delt', 'triceps'); }
      else if (m === 'back') { primary.push('lats', 'upper_back'); secondary.push('biceps'); }
      else if (m === 'shoulders') { primary.push('front_delt', 'side_delt'); secondary.push('triceps'); }
      else if (m === 'arms') { primary.push('biceps', 'triceps'); secondary.push('forearms'); }
      else if (m === 'legs') { primary.push('quads', 'glutes'); secondary.push('hamstrings'); }
      else if (m === 'core') { primary.push('abs_deep'); secondary.push('obliques'); }
      else if (m === 'cardio') { primary.push('glutes', 'calves'); secondary.push('quads', 'abs_deep'); }
      else { primary.push('upper_back', 'glutes'); secondary.push('calves'); }
    }
    const cleanP = uniq(primary.filter(function (k) { return !!ANATOMY_PARTS[k]; })).slice(0, 3);
    const cleanS = uniq(secondary.filter(function (k) { return !!ANATOMY_PARTS[k] && cleanP.indexOf(k) === -1; })).slice(0, 4);
    const isStrength = m !== 'cardio' && m !== 'warmup' && m !== 'stretch';
    return {
      primary: cleanP,
      secondary: cleanS,
      focusNote: '按动作关键词自动推断，点击动作可查看发力细节与体态联动提醒。',
      isStrength: isStrength,
      inferred: true
    };
  }

  function getExerciseAnatomy(exOrId, exMap) {
    const ex = (exOrId && typeof exOrId === 'object') ? exOrId : ((exMap && exMap[exOrId]) || { id: String(exOrId || ''), name: String(exOrId || '') });
    const id = ex.id || (typeof exOrId === 'string' ? exOrId : '');
    const mapped = id && EXERCISE_ANATOMY_MAP[id];
    if (mapped) {
      return {
        primary: mapped.primary.slice(),
        secondary: mapped.secondary.slice(),
        focusNote: mapped.focusNote,
        isStrength: mapped.isStrength !== false,
        inferred: false
      };
    }
    if (Array.isArray(ex.targetParts) && ex.targetParts.length) {
      const valid = uniq(ex.targetParts.filter(function (k) { return !!ANATOMY_PARTS[k]; }));
      if (valid.length) {
        return {
          primary: valid.slice(0, 2),
          secondary: valid.slice(2, 5),
          focusNote: ex.focusNote || '自定义精细部位标注。',
          isStrength: ex.muscle !== 'cardio' && ex.muscle !== 'warmup' && ex.muscle !== 'stretch',
          inferred: false
        };
      }
    }
    return inferCustomAnatomy(ex);
  }

  function sortLogsAsc(logs) {
    return (logs || []).slice().map(function (item, idx) {
      return { item: item, idx: idx };
    }).sort(function (a, b) {
      const ua = Number(a.item && a.item.updatedAt) || 0;
      const ub = Number(b.item && b.item.updatedAt) || 0;
      const da = String((a.item && a.item.date) || '');
      const db = String((b.item && b.item.date) || '');
      if (da !== db) return da.localeCompare(db);
      if (ua !== ub) return ua - ub;
      return a.idx - b.idx;
    }).map(function (x) { return x.item; });
  }

  function addIssueSignal(map, id, severity, sourceLabel, isRedFlag) {
    if (!ISSUE_META[id] || !severity || severity <= 0) return;
    const sev = Math.min(3, Math.max(1, Math.round(severity)));
    if (!map[id]) {
      map[id] = {
        id: id,
        title: ISSUE_META[id].title,
        shortTitle: ISSUE_META[id].shortTitle,
        severity: sev,
        sourceLabels: sourceLabel ? [sourceLabel] : [],
        isRedFlag: !!isRedFlag
      };
    } else {
      if (sev > map[id].severity) map[id].severity = sev;
      if (isRedFlag) map[id].isRedFlag = true;
      if (sourceLabel && map[id].sourceLabels.indexOf(sourceLabel) === -1) {
        map[id].sourceLabels.push(sourceLabel);
      }
    }
  }

  function resolveUserPostureProfile(appState, uiState) {
    const as = appState || {};
    const us = uiState || {};
    const issueMap = Object.create(null);

    // 1. Global 8-item postureLogs + live uiState.posture.selfChecks
    const globalLogs = sortLogsAsc(as.postureLogs);
    const latestGlobal = globalLogs.length ? globalLogs[globalLogs.length - 1] : null;
    const liveSc = (us.posture && us.posture.selfChecks && typeof us.posture.selfChecks === 'object') ? us.posture.selfChecks : null;
    const liveHasNonZero = liveSc && Object.keys(liveSc).some(function (k) { return (Number(liveSc[k]) || 0) > 0; });
    const latestSc = (latestGlobal && latestGlobal.selfChecks && typeof latestGlobal.selfChecks === 'object') ? latestGlobal.selfChecks : null;

    // Prefer live selfChecks when populated; otherwise fall back to latest global log
    // Also merge if liveSc only modified a subset compared to latestGlobal (except explicit all-zero fresh state)
    let activeGlobalChecks = null;
    if (liveHasNonZero && latestSc) {
      activeGlobalChecks = Object.assign({}, latestSc, liveSc);
    } else if (liveHasNonZero) {
      activeGlobalChecks = liveSc;
    } else if (latestSc) {
      activeGlobalChecks = latestSc;
    }
    const globalSrcLabel = liveHasNonZero ? '全身自测' : (latestGlobal ? ('全身档案 ' + (latestGlobal.date || '')) : '');

    if (activeGlobalChecks) {
      const checkMap = {
        head_forward: 'head_forward',
        rounded_shoulders: 'rounded_shoulders',
        winged_scapula: 'winged_scapula',
        pelvic_anterior: 'pelvic_anterior',
        shoulder_imbalance: 'shoulder_imbalance',
        knee_hyperextension: 'knee_hyperextension',
        leg_alignment: 'lower_limb_valgus',
        possible_scoliosis: 'possible_scoliosis'
      };
      Object.keys(checkMap).forEach(function (gKey) {
        const v = Number(activeGlobalChecks[gKey]) || 0;
        if (v > 0) addIssueSignal(issueMap, checkMap[gKey], v, globalSrcLabel, gKey === 'possible_scoliosis' && v >= 2);
      });
    }

    // 2. Regional standing/seated logs (localPostureLogs): STRICTLY latest per (regionId, postureMode)
    const deletedMap = (as.deletedIds && typeof as.deletedIds === 'object' && !Array.isArray(as.deletedIds)) ? as.deletedIds : {};
    const localLogs = sortLogsAsc((as.localPostureLogs || []).filter(function (l) {
      return l && (!l.id || !deletedMap[l.id]);
    }));
    const latestByRegionMode = Object.create(null);
    localLogs.forEach(function (log) {
      const rKey = (log.regionId || 'unknown') + '::' + (log.postureMode || 'standing');
      latestByRegionMode[rKey] = log;
    });

    Object.keys(latestByRegionMode).forEach(function (key) {
      const log = latestByRegionMode[key];
      const modeLbl = log.postureMode === 'seated' ? '坐姿局部' : '站姿局部';
      const srcLbl = modeLbl + (log.date ? (' ' + log.date) : '');
      const fIds = Array.isArray(log.findingIds) ? log.findingIds : [];
      const sTypes = Array.isArray(log.subTypes) ? log.subTypes : [];
      const rfIds = Array.isArray(log.redFlagIds) ? log.redFlagIds : [];
      const titlesTxt = Array.isArray(log.findingTitles) ? log.findingTitles.join(' | ') : '';
      const baseSev = Number(log.score) < 68 ? 2 : 1;

      const hasRedFlag = rfIds.length > 0;
      if (hasRedFlag && rfIds.some(function (r) { return /scolio|rib_hump|spine/i.test(r); })) {
        addIssueSignal(issueMap, 'possible_scoliosis', 3, srcLbl, true);
      }

      // Structured IDs & subTypes (v20261255+)
      if (sTypes.indexOf('x_valgus') !== -1) addIssueSignal(issueMap, 'lower_limb_valgus', hasRedFlag ? 3 : baseSev, srcLbl, hasRedFlag);
      if (sTypes.indexOf('o_varus') !== -1) addIssueSignal(issueMap, 'lower_limb_varus', hasRedFlag ? 3 : baseSev, srcLbl, hasRedFlag);
      if (sTypes.indexOf('seated_asym') !== -1) addIssueSignal(issueMap, 'lower_limb_asym', baseSev, srcLbl, false);
      if (fIds.indexOf('regional_lower_limb_align') !== -1 && sTypes.indexOf('x_valgus') === -1 && sTypes.indexOf('o_varus') === -1 && sTypes.indexOf('seated_asym') === -1) {
        addIssueSignal(issueMap, 'lower_limb_valgus', baseSev, srcLbl, hasRedFlag);
      }
      if (fIds.indexOf('regional_standing_apt') !== -1 || sTypes.indexOf('standing_apt') !== -1) addIssueSignal(issueMap, 'pelvic_anterior', baseSev, srcLbl, hasRedFlag);
      if (fIds.indexOf('regional_standing_ppt') !== -1 || sTypes.indexOf('standing_ppt') !== -1 || fIds.indexOf('regional_seated_slump') !== -1 || sTypes.indexOf('seated_slump') !== -1) {
        addIssueSignal(issueMap, 'pelvic_slump_ppt', baseSev, srcLbl, hasRedFlag);
      }
      if (fIds.indexOf('regional_seated_hyperarch') !== -1 || sTypes.indexOf('seated_hyperarch') !== -1) addIssueSignal(issueMap, 'pelvic_anterior', baseSev, srcLbl, false);
      if (fIds.indexOf('regional_fhp') !== -1 || sTypes.indexOf('fhp') !== -1) addIssueSignal(issueMap, 'head_forward', baseSev, srcLbl, false);
      if (fIds.indexOf('regional_rounded_thoracic') !== -1 || sTypes.indexOf('rounded_thoracic') !== -1) addIssueSignal(issueMap, 'rounded_shoulders', baseSev, srcLbl, false);
      if (fIds.indexOf('regional_shoulder_asym') !== -1 || sTypes.indexOf('shoulder_asym') !== -1) addIssueSignal(issueMap, 'shoulder_imbalance', baseSev, srcLbl, false);
      if (fIds.indexOf('regional_shrug_scapula') !== -1 || sTypes.indexOf('shrug_scapula') !== -1) addIssueSignal(issueMap, 'winged_scapula', baseSev, srcLbl, false);
      if (fIds.indexOf('regional_mouse_shoulder') !== -1 || sTypes.indexOf('mouse_shoulder') !== -1) addIssueSignal(issueMap, 'shoulder_imbalance', baseSev, srcLbl, false);
      if (fIds.indexOf('regional_wrist_strain') !== -1 || sTypes.indexOf('wrist_strain') !== -1) addIssueSignal(issueMap, 'wrist_strain', baseSev, srcLbl, false);

      // Legacy fallback parsing from findingTitles when findingIds is missing
      if (!fIds.length && titlesTxt) {
        if (/小腿外翻|X\s*型|膝内扣|足弓塌陷|外翻|扁平足/.test(titlesTxt)) addIssueSignal(issueMap, 'lower_limb_valgus', baseSev, srcLbl, hasRedFlag);
        if (/O\s*型|膝内翻|膝外撇/.test(titlesTxt)) addIssueSignal(issueMap, 'lower_limb_varus', baseSev, srcLbl, false);
        if (/翘腿|膝高差|下肢不对称|双腿不齐/.test(titlesTxt)) addIssueSignal(issueMap, 'lower_limb_asym', baseSev, srcLbl, false);
        if (/骨盆前倾|超伸腰|塌腰|前凸/.test(titlesTxt)) addIssueSignal(issueMap, 'pelvic_anterior', baseSev, srcLbl, false);
        if (/骨盆后倾|含腰|塌背|驼腰/.test(titlesTxt)) addIssueSignal(issueMap, 'pelvic_slump_ppt', baseSev, srcLbl, false);
        if (/头前引|乌龟颈|颈前/.test(titlesTxt)) addIssueSignal(issueMap, 'head_forward', baseSev, srcLbl, false);
        if (/圆肩|含胸|驼背|胸椎后凸/.test(titlesTxt)) addIssueSignal(issueMap, 'rounded_shoulders', baseSev, srcLbl, false);
        if (/翼状肩胛|耸肩|肩胛不稳/.test(titlesTxt)) addIssueSignal(issueMap, 'winged_scapula', baseSev, srcLbl, false);
        if (/高低肩|鼠标手肩|单侧耸/.test(titlesTxt)) addIssueSignal(issueMap, 'shoulder_imbalance', baseSev, srcLbl, false);
        if (/手腕|腕管|腕背伸/.test(titlesTxt)) addIssueSignal(issueMap, 'wrist_strain', baseSev, srcLbl, false);
        if (/侧弯|剃刀背/.test(titlesTxt)) addIssueSignal(issueMap, 'possible_scoliosis', 3, srcLbl, true);
      }
    });

    const issues = Object.keys(issueMap).map(function (k) { return issueMap[k]; }).sort(function (a, b) {
      if (b.severity !== a.severity) return b.severity - a.severity;
      return ISSUE_META[a.id].baseOrder - ISSUE_META[b.id].baseOrder;
    });

    return {
      issues: issues,
      hasData: !!activeGlobalChecks || localLogs.length > 0,
      hasIssues: issues.length > 0,
      issueIds: issues.map(function (x) { return x.id; }),
      localLogCount: Object.keys(latestByRegionMode).length
    };
  }

  function classifyExerciseMovement(exOrId, exMap) {
    const ex = (exOrId && typeof exOrId === 'object') ? exOrId : ((exMap && exMap[exOrId]) || { id: String(exOrId || ''), name: String(exOrId || '') });
    const id = ex.id || '';
    const m = ex.muscle || '';
    const txt = (ex.name || '').toLowerCase();
    const tags = Object.create(null);

    const add = function (t) { tags[t] = true; };

    if (/squat/.test(id) && id !== 'bulgarian_split_squat') add('lower_squat');
    if (['bulgarian_split_squat', 'reverse_lunge', 'single_leg_rdl'].indexOf(id) !== -1) add('lower_unilateral');
    if (['romanian_deadlift', 'db_romanian_deadlift', 'barbell_deadlift', 'single_leg_rdl', 'back_extension_45'].indexOf(id) !== -1) add('lower_hinge');
    if (['leg_press', 'hack_squat_machine', 'leg_extension_machine', 'seated_leg_curl_machine', 'glute_bridge'].indexOf(id) !== -1) add('lower_machine');
    if (id === 'standing_calf_raise') add('lower_calf');
    if (['treadmill_incline_walk', 'stationary_bike', 'rowing_machine', 'hiit_burpee_tabata', 'brisk_walk_outdoor'].indexOf(id) !== -1) add('lower_cardio');
    if (['wu_hip_ankle_mobility', 'wu_glute_activation', 'wu_dynamic_full', 'wu_worlds_greatest', 'st_calf_release', 'st_quad_hipflexor', 'st_hamstring_glute'].indexOf(id) !== -1) add('lower_warmup');

    if (['ohp_barbell', 'db_shoulder_press', 'pike_push_up', 'shoulder_press_machine'].indexOf(id) !== -1) add('overhead_press');
    if (['barbell_bench_press', 'dumbbell_bench_press', 'incline_dumbbell_press', 'incline_barbell_press', 'cable_chest_fly', 'push_up', 'incline_push_up', 'pec_deck_fly', 'weighted_dip', 'chest_press_machine', 'scapular_push_up'].indexOf(id) !== -1) add('horizontal_press');
    if (['barbell_row', 'single_arm_db_row', 'seated_cable_row', 'face_pull', 'chest_supported_row_machine', 'single_arm_machine_row', 'flared_elbow_row', 'wall_supported_db_row', 'reverse_db_fly'].indexOf(id) !== -1) add('horizontal_pull');
    if (['lat_pulldown', 'pull_up', 'band_pulldown', 'single_arm_cable_pulldown', 'neutral_grip_pulldown', 'underhand_lat_pulldown'].indexOf(id) !== -1) add('vertical_pull');
    if (['db_lateral_raise', 'cable_lateral_raise', 'cable_y_lateral_raise', 'single_arm_db_lateral_raise'].indexOf(id) !== -1) add('lateral_raise');
    if (['db_bicep_curl', 'hammer_curl', 'cable_bicep_curl', 'ez_bar_curl', 'seated_cable_bicep_curl'].indexOf(id) !== -1) add('arm_curl');
    if (['tricep_rope_pushdown', 'db_overhead_tricep', 'incline_skull_crusher', 'cable_bar_pushdown'].indexOf(id) !== -1) add('arm_tricep');
    if (['plank_hold', 'dead_bug', 'ab_wheel_rollout'].indexOf(id) !== -1) add('core_stability');
    if (['hanging_leg_raise', 'crunch_bicycle', 'cable_crunch'].indexOf(id) !== -1) add('core_flex');
    if (['wu_shoulder_cuff', 'wu_scapular_band', 'wu_cat_cow', 'st_chest_doorway', 'st_lat_back', 'st_tricep_shoulder'].indexOf(id) !== -1) add('upper_warmup');

    // Wrist load tag for pressing / curls / front squat / pushups
    if (['barbell_bench_press', 'incline_barbell_press', 'ohp_barbell', 'push_up', 'incline_push_up', 'pike_push_up', 'barbell_front_squat', 'ez_bar_curl', 'db_bicep_curl', 'cable_bicep_curl', 'incline_skull_crusher', 'weighted_dip', 'ab_wheel_rollout'].indexOf(id) !== -1) {
      add('wrist_load');
    }
    if (['barbell_back_squat', 'barbell_front_squat', 'barbell_deadlift', 'romanian_deadlift', 'barbell_row', 'ohp_barbell'].indexOf(id) !== -1) {
      add('heavy_axial');
    }
    if (['single_arm_db_row', 'single_arm_cable_pulldown', 'single_arm_machine_row', 'single_arm_db_lateral_raise', 'bulgarian_split_squat', 'reverse_lunge', 'single_leg_rdl'].indexOf(id) !== -1) {
      add('unilateral');
    }

    // Fallback classification for custom exercises
    if (!Object.keys(tags).length) {
      if (m === 'legs' || /深蹲|箭步|硬拉|臀|腿|小腿/.test(txt)) {
        if (/单腿|分腿|箭步/.test(txt)) add('lower_unilateral');
        else if (/硬拉|hinge/.test(txt)) add('lower_hinge');
        else add('lower_squat');
      } else if (m === 'cardio') add('lower_cardio');
      else if (m === 'chest') { add('horizontal_press'); add('wrist_load'); }
      else if (m === 'back') add(/下拉|引体/.test(txt) ? 'vertical_pull' : 'horizontal_pull');
      else if (m === 'shoulders') add(/侧平举/.test(txt) ? 'lateral_raise' : 'overhead_press');
      else if (m === 'arms') add(/三头|下压|臂屈伸/.test(txt) ? 'arm_tricep' : 'arm_curl');
      else if (m === 'core') add('core_stability');
    }

    return Object.keys(tags);
  }

  function hasAnyTag(tags, list) {
    for (let i = 0; i < list.length; i++) {
      if (tags.indexOf(list[i]) !== -1) return true;
    }
    return false;
  }

  function buildIssueAdviceForExercise(issue, tags) {
    const id = issue.id;
    const isLowerLoad = hasAnyTag(tags, ['lower_squat', 'lower_unilateral', 'lower_hinge', 'lower_machine', 'lower_calf', 'lower_cardio', 'lower_warmup']);

    if (id === 'lower_limb_valgus') {
      if (!isLowerLoad) return null;
      const isUni = tags.indexOf('lower_unilateral') !== -1;
      const isCalf = tags.indexOf('lower_calf') !== -1;
      const isCardio = tags.indexOf('lower_cardio') !== -1;
      return {
        forcePatternShift: isCalf
          ? '检测到小腿外翻/足弓塌陷倾向：提踵时负荷易偏离第一跖趾关节滑向外侧小趾或塌向内侧足弓，小腿内外侧发力失衡且跟腱剪切应力上升。'
          : isCardio
            ? '检测到下肢力线不正（小腿外翻/膝内扣/足弓塌陷）：跑走或蹬踏时膝关节易周期性向内扣转，髌股关节外侧摩擦与小腿外侧代偿显著增大。'
            : '检测到下肢力线不正（小腿外翻/膝内扣/足弓塌陷）：下蹲与蹬起时负荷易压向膝内侧副韧带与内侧半月板，臀中肌与股内侧肌激活被抑制，易变成股四头前外侧及小腿外侧代偿。',
        adjustments: isUni
          ? [
              '建立“足三点”抓地：大脚趾球、小脚趾球与脚跟均匀压稳地面，刻意微抬内侧足弓（短足发力）再下蹲。',
              '全程盯控前侧膝盖沿第2–3脚趾方向滑动，底端与起身瞬间严防膝关节内扣晃动。',
              '若单腿骨盆倾斜明显，暂降负重 15% 或扶稳支架先完成标准轨迹，优先唤醒弱侧臀中肌。',
              '练前必做踝背屈松解与小腿双层拉伸，避免踝受限迫使足外翻代偿。'
            ]
          : isCalf
            ? [
                '保持大脚趾球死压踏板垂直推起，避免翻向小趾缘或足弓内塌。',
                '顶峰停顿 1 秒确认踝关节呈直线不外撇，再 3 秒慢速离心下放。',
                '可先双脚微内扣训练，优先补齐弱侧小腿内外侧肌力平衡。'
              ]
            : isCardio
              ? [
                  '选择足弓支撑稳定的训练鞋，缩短步幅、提高步频，落地瞬间微屈膝缓冲避免内扣。',
                  '骑行/爬坡时双膝平行指向车把或前方，不要向大梁/中轴内侧蹭靠。',
                  '若出现膝内侧刺痛或足底明显抽紧，立即降至慢走并检查鞋垫支撑。'
                ]
              : [
                  '站距略宽于肩、脚尖自然外展 15°–30°（按髋舒适度微调），建立大脚趾/小脚趾/脚跟“足三点”抓地并轻提足弓。',
                  '下放与起立全程让膝盖主动对准第 2–3 脚趾方向（可把膝外侧想成“轻撑隐形弹力带”），消除小腿外翻内扣。',
                  '大重量前可用轻量弹力带套膝外侧做 2 组激活（RNT 神经反馈），必要时暂降负重 10%–15% 守住力线。',
                  '若深蹲到底脚跟发飘或被迫外翻，垫 1–2cm 薄杠铃片辅助踝背屈，并配合练前小腿拉伸。'
                ],
        voiceCue: isUni
          ? '注意小腿外翻提醒：前脚足三点抓地微提足弓，膝盖全程对准二三脚趾，严防内扣。'
          : isCardio
            ? '注意下肢力线：落地缓冲微屈膝，双膝平行向前不内扣，保持足弓发力。'
            : '注意小腿外翻提醒：足三点抓地轻提足弓，下蹲蹬起膝盖对准二三脚趾，臀中肌顶住别内扣。',
        warmupExIds: ['wu_hip_ankle_mobility', 'wu_glute_activation', 'st_calf_release']
      };
    }

    if (id === 'lower_limb_varus') {
      if (!isLowerLoad) return null;
      return {
        forcePatternShift: '检测到膝偏 O 型/外撇倾向：受力易偏向膝关节内侧间室与小腿外侧腓骨肌群，股四头内侧头参与度下降。',
        adjustments: [
          '适当收窄脚尖外展角度至 10°–20°，避免刻意把膝盖过分向外撇开。',
          '刻意压实大脚趾球内侧支撑点，感受股四头内侧与大腿内收肌协同稳膝。',
          '优先采用中等重量与全控制节奏，观察膝内侧是否有压迫不适。'
        ],
        voiceCue: '下肢偏 O 型提醒：大脚趾球压实地面，膝盖顺脚尖走，别过度向外撇。',
        warmupExIds: ['wu_hip_ankle_mobility', 'wu_glute_activation']
      };
    }

    if (id === 'lower_limb_asym') {
      if (!hasAnyTag(tags, ['lower_squat', 'lower_unilateral', 'lower_hinge', 'lower_machine', 'lower_cardio'])) return null;
      return {
        forcePatternShift: '检测到双下肢不对称/习惯翘腿倾向：双边深蹲或硬拉时骨盆易向优势侧偏移旋转，弱侧臀腿得不到同等刺激。',
        adjustments: [
          '每周增加 1–2 个单侧动作（如保加利亚分腿蹲、单腿RDL），由弱侧先行定次数上限。',
          '双脚站位对着镜面/地线对齐前后左右，下蹲底部确认腰带水平不歪斜。',
          '日常久坐严禁长时间翘二郎腿，降低臀中肌与梨状肌左右张力差。'
        ],
        voiceCue: '左右下肢不对称提醒：双脚对齐地线，弱侧先定节奏，起身时骨盆别往一边歪。',
        warmupExIds: ['wu_glute_activation', 'wu_hip_ankle_mobility']
      };
    }

    if (id === 'knee_hyperextension') {
      if (!isLowerLoad) return null;
      return {
        forcePatternShift: '检测到膝关节超伸倾向：动作顶端习惯“顶死锁膝”反弓，负荷直接压在韧带与后关节囊而非股四头/臀部。',
        adjustments: [
          '每次站直或蹬伸到顶时保留 5° 左右微屈（软锁定），持续保持股四头肌收紧张力。',
          '倒蹬机/哈克机尤忌双腿蹬直反折，全程保持膝盖有控制地停在伸直前一瞬。',
          '加强腘绳肌离心控制与足三点重心居中，减少重心死压脚后跟。'
        ],
        voiceCue: '护膝提醒：蹬到顶端保留五度微屈，不要顶死锁膝反弓。',
        warmupExIds: ['wu_glute_activation', 'st_calf_release']
      };
    }

    if (id === 'pelvic_anterior') {
      if (!hasAnyTag(tags, ['lower_squat', 'lower_hinge', 'lower_unilateral', 'overhead_press', 'core_stability', 'core_flex'])) return null;
      return {
        forcePatternShift: '检测到骨盆前倾倾向：下背竖脊肌常处于过度短缩代偿位，深蹲/推举/练腹时负荷易漏向腰椎而非臀大肌或腹直肌。',
        adjustments: [
          '发力前先做“肋骨微下沉+骨盆微后倾”对齐，想象拉紧肚脐与耻骨距离锁住中立位。',
          '硬拉/臀桥顶部只做到髋部伸直臀大肌夹紧即止，严禁刻意顶腰反弓凑幅度。',
          '练前先松解髂腰肌与股四头前侧，练腹动作优先做死虫式加强腹横肌。'
        ],
        voiceCue: '骨盆前倾提醒：先收肋骨微收腹把腰椎拉平，顶峰夹臀别反弓塌腰。',
        warmupExIds: ['st_quad_hipflexor', 'wu_glute_activation', 'dead_bug']
      };
    }

    if (id === 'pelvic_slump_ppt') {
      if (!hasAnyTag(tags, ['lower_squat', 'lower_hinge', 'horizontal_pull', 'core_flex'])) return null;
      return {
        forcePatternShift: '检测到骨盆后倾/含腰倾向：屈髋底部腰椎容易被动弓起“眨眼/猫背”，腰椎间盘后侧剪切应力骤升。',
        adjustments: [
          '深蹲与硬拉止步于脊柱可维持笔直的最大幅度，宁少下 3cm 也绝不弯腰拱背。',
          '划船和硬拉起始时胸骨微挺、坐骨向后推，用髋部折角替代腰椎弯曲。',
          '练前做猫牛式流动并适度松解腘绳肌与臀大肌紧张。'
        ],
        voiceCue: '防含腰提醒：坐骨后推挺住下背，到达自己能保直的最大深度就回拉。',
        warmupExIds: ['wu_cat_cow', 'st_hamstring_glute']
      };
    }

    if (id === 'head_forward') {
      if (!hasAnyTag(tags, ['overhead_press', 'horizontal_pull', 'vertical_pull', 'horizontal_press', 'core_flex', 'core_stability', 'lower_squat', 'lower_hinge'])) return null;
      return {
        forcePatternShift: '检测到头前引倾向：发力逼近力竭时极易探头借力或仰颈憋气，上斜方与颈后肌群过度紧张并压迫颈椎小关节。',
        adjustments: [
          '全程保持“轻收双下巴”姿势，耳朵尽量垂直于肩峰正上方，绝不仰头找镜子。',
          '卷腹/悬垂举腿手轻托耳侧不抱头拽颈；硬拉低看前方地面约 2 米而非抬头看墙。',
          '大重量组间主动做 5 次温和的收下巴延展颈后侧。'
        ],
        voiceCue: '头前引提醒：轻收下巴，耳垂对齐肩峰，发力别往前探头或仰脖子。',
        warmupExIds: ['wu_cat_cow', 'wu_scapular_band']
      };
    }

    if (id === 'rounded_shoulders') {
      if (!hasAnyTag(tags, ['horizontal_press', 'overhead_press', 'horizontal_pull', 'vertical_pull', 'lateral_raise', 'upper_warmup'])) return null;
      const isPress = hasAnyTag(tags, ['horizontal_press', 'overhead_press']);
      return {
        forcePatternShift: isPress
          ? '检测到圆肩含胸倾向：推胸/推肩时肱骨头易向前滑动挤压肩峰下间隙，三角肌前束过度抢戏导致胸肌感弱且易肩痛。'
          : '检测到圆肩含胸倾向：背部拉类动作容易用上斜方耸肩拉臂，中下斜方与菱形肌很难吃满张力。',
        adjustments: isPress
          ? [
              '起推前严格执行“沉肩+肩胛轻后缩”，把肩胛骨像插进口袋一样贴稳凳面。',
              '大臂与躯干夹角收在 45°–60°（肩胛平面），避免 90° 展肘硬顶肩前侧。',
              '练前必做胸肌门框轻拉与弹力带肩胛唤醒，打开胸椎伸展空间。'
            ]
          : [
              '每次拉动前先做“无弯曲肘的沉肩后缩”，启动中下背再屈肘向腰肋方向拉。',
              '顶峰停顿 1 秒感受两片肩胛骨靠拢，而非靠后仰耸肩完成位移。',
              '平时适当提高背阔/菱形/后束容量，压制过紧胸大胸小肌牵拉。'
            ],
        voiceCue: isPress
          ? '圆肩护肩提醒：沉肩贴稳凳面，大臂收至四十五到六十度，胸先挺起来再推。'
          : '圆肩拉背提醒：先沉肩夹背再拉手肘，别耸肩往前含胸借力。',
        warmupExIds: ['st_chest_doorway', 'wu_scapular_band', 'wu_shoulder_cuff']
      };
    }

    if (id === 'winged_scapula') {
      if (!hasAnyTag(tags, ['horizontal_press', 'overhead_press', 'vertical_pull', 'horizontal_pull', 'core_stability'])) return null;
      return {
        forcePatternShift: '检测到翼状肩胛倾向：肩胛内侧缘贴壁不稳，推举与俯卧撑底端肱骨头失稳，前锯肌负荷被上斜方和肩袖代偿。',
        adjustments: [
          '推胸/俯卧撑顶端主动微向前推展肩胛（不过度含胸），感受肋侧前锯肌包裹胸廓。',
          '暂避大幅度失控的自由重量过头推，先巩固器械固定轨迹与肩胛俯卧撑激活。',
          '每周穿插 2–3 组靠墙滑动或弹力带外旋，强化前锯肌与下斜方协同。'
        ],
        voiceCue: '翼状肩胛提醒：肩胛骨贴紧背肋稳住，顶端轻送腋下前锯肌收紧。',
        warmupExIds: ['scapular_push_up', 'wu_scapular_band', 'wu_shoulder_cuff']
      };
    }

    if (id === 'shoulder_imbalance') {
      if (!hasAnyTag(tags, ['overhead_press', 'horizontal_press', 'horizontal_pull', 'vertical_pull', 'lateral_raise'])) return null;
      return {
        forcePatternShift: '检测到高低肩倾向：双侧杠铃动作易产生微倾斜旋转，高位侧斜方上束持续过度发力而对侧背阔/肩束吃力不均。',
        adjustments: [
          '优先保留或替换为单侧哑铃/钢线动作（由弱侧先做并控制总次数对齐）。',
          '侧平举和下拉时紧盯高位肩主动下沉放松，杜绝双肩不等高借力。',
          '杠铃推/拉时对照镜面标线保持横杆水平。'
        ],
        voiceCue: '高低肩提醒：偏高一侧主动沉肩，优先用弱侧定次数保持左右同步。',
        warmupExIds: ['wu_scapular_band', 'st_lat_back']
      };
    }

    if (id === 'wrist_strain') {
      if (tags.indexOf('wrist_load') === -1) return null;
      return {
        forcePatternShift: '检测到手腕劳损/过伸倾向：推举或弯举时手腕后折承受过多剪切压迫，易诱发腕背刺痛与正中神经麻感。',
        adjustments: [
          '握杠/握铃时把重量落在掌根大鱼际正上方，使前臂与拳峰呈一条竖直线（中立腕）。',
          '弯举优先改用 EZ 曲杆或中立对握锤式，降低手腕尺偏应力。',
          '俯卧撑可改握哑铃/俯卧撑架或改为上斜角度，必要时配戴护腕。'
        ],
        voiceCue: '护腕提醒：握紧掌根把腕关节立直，不要让杠铃压折手腕向后撇。',
        warmupExIds: ['wu_shoulder_cuff']
      };
    }

    if (id === 'possible_scoliosis') {
      if (!hasAnyTag(tags, ['heavy_axial', 'lower_squat', 'lower_hinge', 'overhead_press', 'horizontal_pull'])) return null;
      return {
        forcePatternShift: '检测到疑似脊柱侧弯/明显不对称筛查提示：大重量纵向脊柱压缩负荷会放大左右椎体受力差，请优先安全控制。',
        adjustments: [
          '大重量轴向负重（杠铃深蹲/硬拉/站姿推举）建议降阶至胸托/靠背固定器械或单侧哑铃分担。',
          '动作全程以无痛、无明显偏斜为准，如伴随单侧麻痛或剃刀背明显请优先线下骨科/康复科评估。',
          '日常加强单侧核心抗侧屈与均匀拉伸。'
        ],
        voiceCue: '脊柱安全提醒：建议减轻纵向负重改用稳定器械，如有麻痛立即停止并就医评估。',
        warmupExIds: ['wu_cat_cow', 'dead_bug']
      };
    }

    return null;
  }

  function getExercisePostureGuidance(exOrId, profile, exMap) {
    const prof = profile || { issues: [], hasData: false, hasIssues: false };
    const ex = (exOrId && typeof exOrId === 'object') ? exOrId : ((exMap && exMap[exOrId]) || { id: String(exOrId || ''), name: String(exOrId || '') });
    const tags = classifyExerciseMovement(ex, exMap);
    const matched = [];
    const warmups = [];
    (prof.issues || []).forEach(function (iss) {
      const adv = buildIssueAdviceForExercise(iss, tags);
      if (!adv) return;
      matched.push({
        id: iss.id,
        title: iss.title,
        shortTitle: iss.shortTitle,
        severity: iss.severity,
        sourceLabels: iss.sourceLabels || [],
        isRedFlag: !!iss.isRedFlag,
        forcePatternShift: adv.forcePatternShift,
        adjustments: adv.adjustments,
        voiceCue: adv.voiceCue,
        warmupExIds: adv.warmupExIds || []
      });
      (adv.warmupExIds || []).forEach(function (wid) {
        if (warmups.indexOf(wid) === -1) warmups.push(wid);
      });
    });

    const primaryVoiceCue = matched.length
      ? matched.slice(0, 2).map(function (m) { return m.voiceCue; }).join(' ')
      : '';
    return {
      hasMatch: matched.length > 0,
      hasProfileData: !!prof.hasData,
      hasProfileIssues: !!prof.hasIssues,
      movementTags: tags,
      matched: matched,
      warmupExIds: warmups.slice(0, 4),
      voiceCue: primaryVoiceCue,
      shortAlert: matched.length ? matched[0].shortTitle : ''
    };
  }

  // ==================================================================
  // Volume & 18-Part Statistics
  // ==================================================================
  function computeSessionAnatomyStats(awOrWorkout, exMap, opts) {
    const onlyDone = !(opts && opts.includePlanned);
    const partMap = Object.create(null);
    ANATOMY_ORDER.forEach(function (k) {
      partMap[k] = {
        id: k,
        label: ANATOMY_PARTS[k].label,
        short: ANATOMY_PARTS[k].short,
        macro: ANATOMY_PARTS[k].macro,
        primarySets: 0,
        secondarySets: 0,
        effectiveSets: 0,
        plannedSets: 0,
        volumeKg: 0
      };
    });

    let workingSetsTotal = 0;
    let plannedSetsTotal = 0;
    let nonStrengthCount = 0;

    ((awOrWorkout && awOrWorkout.exercises) || []).forEach(function (item) {
      const ex = (exMap && exMap[item.exerciseId]) || { id: item.exerciseId, name: item.exerciseId };
      const ana = getExerciseAnatomy(ex, exMap);
      if (!ana.isStrength) {
        nonStrengthCount += 1;
        return;
      }
      const sets = item.sets || [];
      sets.forEach(function (s) {
        if (!s || s.setType === 'warmup') return;
        plannedSetsTotal += 1;
        const w = Math.max(0, Number(s.weight) || 0);
        const r = Math.max(0, Number(s.reps) || 0);
        const vol = w * r;
        const countIt = !onlyDone || !!s.done;
        if (countIt) workingSetsTotal += 1;

        ana.primary.forEach(function (pk) {
          if (!partMap[pk]) return;
          partMap[pk].plannedSets += 1;
          if (countIt) {
            partMap[pk].primarySets += 1;
            partMap[pk].effectiveSets += 1;
            partMap[pk].volumeKg += vol;
          }
        });
        ana.secondary.forEach(function (sk) {
          if (!partMap[sk]) return;
          partMap[sk].plannedSets += 0.5;
          if (countIt) {
            partMap[sk].secondarySets += 1;
            partMap[sk].effectiveSets += 0.5;
            partMap[sk].volumeKg += vol * 0.5;
          }
        });
      });
    });

    const parts = ANATOMY_ORDER.map(function (k) {
      const p = partMap[k];
      p.effectiveSets = Math.round(p.effectiveSets * 10) / 10;
      p.plannedSets = Math.round(p.plannedSets * 10) / 10;
      p.volumeKg = Math.round(p.volumeKg);
      return p;
    });
    const activeParts = parts.filter(function (p) { return p.effectiveSets > 0 || (!onlyDone && p.plannedSets > 0); }).sort(function (a, b) {
      if (b.effectiveSets !== a.effectiveSets) return b.effectiveSets - a.effectiveSets;
      return b.plannedSets - a.plannedSets;
    });

    return {
      workingSetsTotal: workingSetsTotal,
      plannedSetsTotal: plannedSetsTotal,
      nonStrengthCount: nonStrengthCount,
      parts: parts,
      activeParts: activeParts
    };
  }

  function computePeriodAnatomyStats(workouts, exMap, daysWindow, todayStr, addDaysStr) {
    const win = daysWindow === 7 ? 7 : (daysWindow === 30 ? 30 : 0);
    const cutoff = (win > 0 && todayStr && addDaysStr) ? addDaysStr(todayStr, -(win - 1)) : '';
    const filtered = (workouts || []).filter(function (w) {
      if (!w || !w.date) return false;
      if (cutoff && w.date < cutoff) return false;
      return true;
    });

    const partMap = Object.create(null);
    ANATOMY_ORDER.forEach(function (k) {
      partMap[k] = {
        id: k,
        label: ANATOMY_PARTS[k].label,
        short: ANATOMY_PARTS[k].short,
        macro: ANATOMY_PARTS[k].macro,
        primarySets: 0,
        secondarySets: 0,
        effectiveSets: 0,
        volumeKg: 0,
        lastDate: ''
      };
    });
    const macroTotals = Object.create(null);
    MACRO_GROUP_ORDER.forEach(function (m) { macroTotals[m] = 0; });

    let totalWorkingSets = 0;
    let totalStrengthSessions = 0;

    filtered.forEach(function (w) {
      const s = computeSessionAnatomyStats(w, exMap, { includePlanned: false });
      if (s.workingSetsTotal > 0) totalStrengthSessions += 1;
      totalWorkingSets += s.workingSetsTotal;
      s.parts.forEach(function (p) {
        if (p.effectiveSets > 0) {
          partMap[p.id].primarySets += p.primarySets;
          partMap[p.id].secondarySets += p.secondarySets;
          partMap[p.id].effectiveSets += p.effectiveSets;
          partMap[p.id].volumeKg += p.volumeKg;
          macroTotals[p.macro] += p.effectiveSets;
          if (!partMap[p.id].lastDate || w.date > partMap[p.id].lastDate) {
            partMap[p.id].lastDate = w.date;
          }
        }
      });
    });

    const parts = ANATOMY_ORDER.map(function (k) {
      const p = partMap[k];
      p.effectiveSets = Math.round(p.effectiveSets * 10) / 10;
      p.volumeKg = Math.round(p.volumeKg);
      return p;
    });
    const sorted = parts.slice().sort(function (a, b) {
      if (b.effectiveSets !== a.effectiveSets) return b.effectiveSets - a.effectiveSets;
      return b.volumeKg - a.volumeKg;
    });
    const maxEff = sorted.length ? Math.max(1, sorted[0].effectiveSets) : 1;
    const neglected = parts.filter(function (p) { return p.effectiveSets === 0; });
    const lowParts = totalWorkingSets >= 8
      ? parts.filter(function (p) { return p.effectiveSets > 0 && p.effectiveSets < Math.max(1.5, maxEff * 0.22); })
      : [];

    MACRO_GROUP_ORDER.forEach(function (m) {
      macroTotals[m] = Math.round(macroTotals[m] * 10) / 10;
    });

    return {
      daysWindow: win,
      windowLabel: win === 7 ? '近 7 天' : (win === 30 ? '近 30 天' : '全部历史'),
      workoutCount: filtered.length,
      strengthSessions: totalStrengthSessions,
      totalWorkingSets: totalWorkingSets,
      maxEffectiveSets: maxEff,
      parts: parts,
      sortedParts: sorted,
      topParts: sorted.filter(function (p) { return p.effectiveSets > 0; }).slice(0, 5),
      neglectedParts: neglected,
      lowParts: lowParts,
      macroTotals: macroTotals
    };
  }

  function formatWorkoutAnatomyCsvCell(w, exMap) {
    if (!w) return '';
    const stats = computeSessionAnatomyStats(w, exMap, { includePlanned: false });
    if (!stats.activeParts.length) {
      return stats.nonStrengthCount > 0 ? '有氧/热身拉伸' : '';
    }
    return stats.activeParts.slice(0, 8).map(function (p) {
      return p.short + ' ' + p.effectiveSets + '组';
    }).join(' / ');
  }

  function csvQuote(v) {
    return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  }

  function exportAnatomyStatsCsv(ctx) {
    if (!ctx || !ctx.appState) return false;
    const winRaw = (ctx.uiState && ctx.uiState.paStatsPeriod) || 7;
    const win = winRaw === 'all' ? 0 : (Number(winRaw) === 30 ? 30 : 7);
    const today = ctx.getLocalDateStr ? ctx.getLocalDateStr() : new Date().toISOString().slice(0, 10);
    const stats = computePeriodAnatomyStats(ctx.appState.workouts || [], ctx.EXERCISE_MAP || {}, win, today, ctx.addDaysStr);
    const rows = ['时间范围,大肌群,精细部位,有效组数(主1/辅0.5),主练组数,辅助组数,容量(kg),最近训练日'];
    stats.sortedParts.forEach(function (p) {
      rows.push([
        csvQuote(stats.windowLabel),
        csvQuote(MACRO_GROUP_LABELS[p.macro] || p.macro),
        csvQuote(p.label),
        p.effectiveSets,
        p.primarySets,
        p.secondarySets,
        p.volumeKg,
        csvQuote(p.lastDate || '未练')
      ].join(','));
    });
    const csv = '\uFEFF' + rows.join('\n');
    const fname = 'fitcraft-anatomy-stats-' + (win === 0 ? 'all' : (win + 'd')) + '-' + today + '.csv';
    if (ctx.downloadTextFile) {
      ctx.downloadTextFile(fname, csv, 'text/csv;charset=utf-8;');
    }
    if (ctx.showToast) ctx.showToast('已导出 18 部位统计表：' + fname);
    return true;
  }

  // ==================================================================
  // UI Renderers
  // ==================================================================
  function renderAnatomyPillsInner(ex, exMap, maxPrimary, maxSecondary) {
    const ana = getExerciseAnatomy(ex, exMap);
    const pList = ana.primary.slice(0, maxPrimary || 2);
    const sList = ana.secondary.slice(0, maxSecondary || 2);
    const html = [];
    pList.forEach(function (k) {
      const m = getPartMeta(k);
      html.push('<span class="pa-pill pa-pill-primary" title="主练：' + esc(m.label) + '">主 ' + esc(m.short) + '</span>');
    });
    sList.forEach(function (k) {
      const m = getPartMeta(k);
      html.push('<span class="pa-pill pa-pill-secondary" title="辅助：' + esc(m.label) + '">辅 ' + esc(m.short) + '</span>');
    });
    return html.join('');
  }

  function renderExCardAnatomyPillsHtml(ex, exMap) {
    if (!ex) return '';
    const inner = renderAnatomyPillsInner(ex, exMap, 2, 2);
    return inner ? '<div class="pa-pills-row">' + inner + '</div>' : '';
  }

  function renderWorkoutExAnatomyAndPostureHtml(ex, exIdx, ctx) {
    if (!ex) return '';
    const exMap = (ctx && ctx.EXERCISE_MAP) || {};
    const inner = renderAnatomyPillsInner(ex, exMap, 2, 2);
    const prof = ctx ? resolveUserPostureProfile(ctx.appState, ctx.uiState) : { issues: [] };
    const guid = getExercisePostureGuidance(ex, prof, exMap);
    let postureHtml = '';
    if (guid.hasMatch) {
      const top = guid.matched[0];
      const extraCnt = guid.matched.length - 1;
      postureHtml =
        '<div class="pa-aw-posture-chip' + (top.severity >= 2 ? ' is-high' : '') + '">' +
          '<div class="pa-aw-posture-body">' +
            '<strong>⚠️ 体态联动 · ' + esc(top.shortTitle) + (extraCnt > 0 ? (' +' + extraCnt + '项') : '') + '：</strong>' +
            '<span>' + esc(top.adjustments[0] || top.forcePatternShift) + '</span>' +
          '</div>' +
          '<button type="button" class="btn btn-xs btn-secondary pa-speak-btn" data-pa-speak-posture="' + esc(ex.id || '') + '" data-pa-ex-idx="' + esc(exIdx) + '">🔊 播报</button>' +
        '</div>';
    }
    return (
      '<div class="pa-aw-meta">' +
        (inner ? '<div class="pa-pills-row">' + inner + '</div>' : '') +
        postureHtml +
      '</div>'
    );
  }

  function renderActiveWorkoutSummaryStripHtml(aw, ctx) {
    if (!aw || !aw.exercises || !aw.exercises.length) return '';
    const exMap = (ctx && ctx.EXERCISE_MAP) || {};
    const stats = computeSessionAnatomyStats(aw, exMap, { includePlanned: true });
    const prof = ctx ? resolveUserPostureProfile(ctx.appState, ctx.uiState) : { issues: [] };
    const topPlanned = stats.parts.filter(function (p) { return p.plannedSets > 0; }).sort(function (a, b) {
      return b.plannedSets - a.plannedSets;
    }).slice(0, 6);

    const pills = topPlanned.map(function (p) {
      return '<span class="pa-pill pa-pill-summary">' + esc(p.short) + ' <b class="tabular">' + p.effectiveSets + '/' + p.plannedSets + '</b></span>';
    }).join('');

    const matchedIssueSet = Object.create(null);
    aw.exercises.forEach(function (it) {
      const g = getExercisePostureGuidance(it.exerciseId, prof, exMap);
      g.matched.forEach(function (m) { matchedIssueSet[m.id] = m; });
    });
    const matchedIssues = Object.keys(matchedIssueSet).map(function (k) { return matchedIssueSet[k]; });
    const postureLine = matchedIssues.length
      ? '<div class="pa-strip-posture">' +
          '<span class="fw-600">🩺 本次训练触发体态联动：</span>' +
          matchedIssues.slice(0, 3).map(function (m) {
            return '<span class="pa-issue-tag' + (m.severity >= 2 ? ' is-high' : '') + '">' + esc(m.shortTitle) + '</span>';
          }).join('') +
        '</div>'
      : '';

    if (!pills && !postureLine) return '';
    return (
      '<div class="pa-aw-summary-strip" id="pa-aw-summary-strip">' +
        (pills ? '<div class="pa-strip-row"><span class="pa-strip-lbl">🎯 今日精细部位（已完成/计划组）：</span><div class="pa-pills-row">' + pills + '</div></div>' : '') +
        postureLine +
      '</div>'
    );
  }

  function renderExerciseModalPostureAndAnatomyHtml(ex, ctx) {
    if (!ex) return '';
    const exMap = (ctx && ctx.EXERCISE_MAP) || {};
    const ana = getExerciseAnatomy(ex, exMap);
    const prof = ctx ? resolveUserPostureProfile(ctx.appState, ctx.uiState) : { issues: [], hasData: false, hasIssues: false };
    const guid = getExercisePostureGuidance(ex, prof, exMap);

    const anaHtml =
      '<div class="pa-modal-anatomy-strip">' +
        '<div class="fw-600 fs-13 mb-1">🧬 精细目标部位标注（18部位标准）</div>' +
        '<div class="pa-pills-row mb-1">' +
          ana.primary.map(function (k) { return '<span class="pa-pill pa-pill-primary">主练 · ' + esc(getPartMeta(k).label) + '</span>'; }).join('') +
          ana.secondary.map(function (k) { return '<span class="pa-pill pa-pill-secondary">辅助 · ' + esc(getPartMeta(k).label) + '</span>'; }).join('') +
        '</div>' +
        '<div class="fs-12 text-muted" style="line-height:1.5;">' + esc(ana.focusNote) + '</div>' +
      '</div>';

    let postureHtml = '';
    if (guid.hasMatch) {
      postureHtml =
        '<div class="pa-modal-posture-card">' +
          '<div class="pa-modal-posture-head">' +
            '<div class="fw-700 fs-13">🩺 结合你的体态评估 · 专属发力提醒（' + guid.matched.length + '项）</div>' +
            '<button type="button" class="btn btn-xs btn-secondary pa-speak-btn" data-pa-speak-posture="' + esc(ex.id || '') + '">🔊 语音播报纠偏</button>' +
          '</div>' +
          guid.matched.map(function (m) {
            const sevTxt = m.severity >= 3 ? '红旗重点' : (m.severity === 2 ? '明显' : '轻度');
            return (
              '<div class="pa-issue-block' + (m.severity >= 2 ? ' is-high' : '') + '">' +
                '<div class="pa-issue-title-row">' +
                  '<span class="fw-600 fs-12">' + esc(m.title) + '</span>' +
                  '<span class="pa-issue-tag' + (m.severity >= 2 ? ' is-high' : '') + '">' + sevTxt + '</span>' +
                '</div>' +
                (m.sourceLabels.length ? '<div class="fs-11 text-muted mb-1">来源：' + esc(m.sourceLabels.join(' / ')) + '</div>' : '') +
                '<div class="pa-force-shift fs-12"><strong>发力模式变化：</strong>' + esc(m.forcePatternShift) + '</div>' +
                '<ul class="pa-adj-list fs-12">' +
                  m.adjustments.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') +
                '</ul>' +
              '</div>'
            );
          }).join('') +
          (guid.warmupExIds.length
            ? '<div class="pa-warmup-row"><span class="fs-11 text-muted fw-600">推荐练前热身/松解：</span>' +
                guid.warmupExIds.map(function (wid) {
                  const wex = exMap[wid];
                  const nm = wex ? wex.name.split('（')[0] : wid;
                  return '<button type="button" class="btn btn-xs btn-secondary" data-open-ex="' + esc(wid) + '">' + esc(nm) + '</button>';
                }).join('') +
              '</div>'
            : '') +
        '</div>';
    } else if (guid.hasProfileIssues) {
      postureHtml =
        '<div class="pa-modal-posture-card is-clear">' +
          '<div class="fs-12"><strong>✅ 体态联动核验：</strong>已读取你的体态评估，本动作与当前检出问题无明显发力冲突，按标准轨迹完成即可。</div>' +
        '</div>';
    }

    return anaHtml + postureHtml;
  }

  // NOTE: Intentionally NO data-vg-seg-card attribute so Voice Guide keeps strictly 6 dim cards!
  function renderVoiceGuidePostureBoxHtml(ex, ctx) {
    if (!ex || !ctx) return '';
    const prof = resolveUserPostureProfile(ctx.appState, ctx.uiState);
    const guid = getExercisePostureGuidance(ex, prof, ctx.EXERCISE_MAP || {});
    if (!guid.hasMatch) return '';
    const top = guid.matched[0];
    return (
      '<div class="pa-vg-posture-box fs-12" id="pa-vg-posture-box">' +
        '<div class="pa-modal-posture-head">' +
          '<strong>🩺 体态联动专项纠偏 · ' + esc(top.shortTitle) + (guid.matched.length > 1 ? (' +' + (guid.matched.length - 1)) : '') + '</strong>' +
          '<button type="button" class="btn btn-xs btn-secondary" data-pa-speak-posture="' + esc(ex.id || '') + '">🔊 单听纠偏</button>' +
        '</div>' +
        '<div class="mt-1" style="line-height:1.5;">' + esc(top.forcePatternShift) + '</div>' +
        '<div class="mt-1 text-muted" style="line-height:1.45;">要点：' + esc(top.adjustments.slice(0, 2).join('；')) + '</div>' +
      '</div>'
    );
  }

  function renderFormCoachPostureStripHtml(ex, ctx) {
    if (!ex || !ctx) return '';
    const prof = resolveUserPostureProfile(ctx.appState, ctx.uiState);
    const guid = getExercisePostureGuidance(ex, prof, ctx.EXERCISE_MAP || {});
    if (!guid.hasMatch) return '';
    const top = guid.matched[0];
    return (
      '<div class="pa-fc-posture-strip fs-12" id="pa-fc-posture-strip">' +
        '<strong>🩺 AI纠错体态先验 · ' + esc(top.shortTitle) + '：</strong>' +
        '<span>' + esc(top.adjustments[0] || top.voiceCue) + '</span>' +
      '</div>'
    );
  }

  function renderFinishWorkoutAnatomyCardHtml(aw, ctx) {
    if (!aw) return '';
    const exMap = (ctx && ctx.EXERCISE_MAP) || {};
    const stats = computeSessionAnatomyStats(aw, exMap, { includePlanned: false });
    if (!stats.activeParts.length) return '';
    return (
      '<div class="card pa-finish-card" id="pa-finish-anatomy-card">' +
        '<div class="fw-700 fs-13 mb-2">🧬 本次训练 18 部位精细统计（共 ' + stats.workingSetsTotal + ' 有效组）</div>' +
        '<div class="pa-pills-row">' +
          stats.activeParts.map(function (p) {
            return '<span class="pa-pill pa-pill-primary">' + esc(p.short) + ' <b class="tabular">' + p.effectiveSets + '组</b></span>';
          }).join('') +
        '</div>' +
      '</div>'
    );
  }

  function renderHistoryAnatomyBadgesHtml(w, exMap) {
    if (!w || !w.exercises || !w.exercises.length) return '';
    const stats = computeSessionAnatomyStats(w, exMap || {}, { includePlanned: false });
    if (!stats.activeParts.length) return '';
    return (
      '<div class="pa-history-badges">' +
        stats.activeParts.slice(0, 3).map(function (p) {
          return '<span class="pa-pill pa-pill-secondary">' + esc(p.short) + ' ' + p.effectiveSets + '</span>';
        }).join('') +
      '</div>'
    );
  }

  function renderPeriodAnatomyStatsCardHtml(ctx) {
    if (!ctx || !ctx.appState) return '';
    const us = ctx.uiState || {};
    const periodRaw = us.paStatsPeriod || 7;
    const periodVal = periodRaw === 'all' ? 'all' : (Number(periodRaw) === 30 ? 30 : 7);
    const winNum = periodVal === 'all' ? 0 : periodVal;
    const macroFilter = us.paStatsMacro && MACRO_GROUP_LABELS[us.paStatsMacro] ? us.paStatsMacro : 'all';
    const today = ctx.getLocalDateStr ? ctx.getLocalDateStr() : new Date().toISOString().slice(0, 10);
    const stats = computePeriodAnatomyStats(ctx.appState.workouts || [], ctx.EXERCISE_MAP || {}, winNum, today, ctx.addDaysStr);

    const visibleParts = stats.sortedParts.filter(function (p) {
      return macroFilter === 'all' || p.macro === macroFilter;
    });
    const maxMacroEff = stats.maxEffectiveSets || 1;
    const neglectedSlice = stats.neglectedParts.slice(0, 6);

    return (
      '<div class="card mt-3 pa-stats-card" id="insights-anatomy-stats-card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">🧬 18 部位精细训练量统计（主练1组 / 辅助0.5组）</h3>' +
            '<p class="card-sub">' + esc(stats.windowLabel) + '共 ' + stats.strengthSessions + ' 次力量训练 · ' + stats.totalWorkingSets + ' 有效组</p>' +
          '</div>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-export-anatomy-csv">导出部位CSV</button>' +
        '</div>' +

        '<div class="pa-filter-bar">' +
          '<div class="pill-row">' +
            '<button type="button" class="pill' + (periodVal === 7 ? ' active' : '') + '" data-pa-period="7">近 7 天</button>' +
            '<button type="button" class="pill' + (periodVal === 30 ? ' active' : '') + '" data-pa-period="30">近 30 天</button>' +
            '<button type="button" class="pill' + (periodVal === 'all' ? ' active' : '') + '" data-pa-period="all">全部</button>' +
          '</div>' +
          '<div class="pill-row">' +
            '<button type="button" class="pill' + (macroFilter === 'all' ? ' active' : '') + '" data-pa-macro="all">全部部位</button>' +
            MACRO_GROUP_ORDER.map(function (mk) {
              return '<button type="button" class="pill' + (macroFilter === mk ? ' active' : '') + '" data-pa-macro="' + mk + '">' + esc(MACRO_GROUP_LABELS[mk]) + ' ' + stats.macroTotals[mk] + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +

        (neglectedSlice.length
          ? '<div class="pa-neglect-alert fs-12 mb-3"><strong>⚠️ 待补齐部位（' + stats.neglectedParts.length + '个周期内0组）：</strong>' +
              esc(neglectedSlice.map(function (p) { return p.short; }).join('、')) +
              (stats.neglectedParts.length > 6 ? ' 等' : '') +
            '</div>'
          : '<div class="pa-neglect-alert is-ok fs-12 mb-3"><strong>🎉 覆盖均衡：</strong>' + esc(stats.windowLabel) + '全部 18 个精细部位均有训练覆盖！</div>') +

        '<div class="pa-bars-grid">' +
          visibleParts.map(function (p) {
            const pct = p.effectiveSets > 0 ? Math.max(4, Math.min(100, Math.round((p.effectiveSets / maxMacroEff) * 100))) : 0;
            return (
              '<div class="pa-bar-item" data-pa-part="' + p.id + '">' +
                '<div class="pa-bar-top fs-12">' +
                  '<span class="fw-600">' + esc(p.label) + '</span>' +
                  '<span class="tabular"><strong>' + p.effectiveSets + '</strong>组 <span class="text-muted">(主' + p.primarySets + '/辅' + p.secondarySets + (p.volumeKg > 0 ? (' · ' + p.volumeKg + 'kg') : '') + ')</span></span>' +
                '</div>' +
                '<div class="progress-track mt-1"><div class="progress-fill" style="width:' + pct + '%;background:' + (p.effectiveSets > 0 ? 'var(--primary)' : 'var(--border)') + '"></div></div>' +
              '</div>'
            );
          }).join('') +
        '</div>' +
      '</div>'
    );
  }

  function renderReviewAnatomySummaryHtml(ctx, reviewDays) {
    if (!ctx || !ctx.appState) return '';
    const win = Number(reviewDays) === 30 ? 30 : 7;
    const today = ctx.getLocalDateStr ? ctx.getLocalDateStr() : new Date().toISOString().slice(0, 10);
    const stats = computePeriodAnatomyStats(ctx.appState.workouts || [], ctx.EXERCISE_MAP || {}, win, today, ctx.addDaysStr);
    const prof = resolveUserPostureProfile(ctx.appState, ctx.uiState);
    return (
      '<div class="card mt-3 pa-review-card" id="review-anatomy-summary-card">' +
        '<div class="card-header">' +
          '<div><h3 class="card-title">🧬 ' + esc(stats.windowLabel) + '精细部位覆盖 & 体态档案</h3><p class="card-sub">已覆盖 ' + (18 - stats.neglectedParts.length) + ' / 18 个精细部位 · 有效组 ' + stats.totalWorkingSets + '</p></div>' +
          '<button type="button" class="btn btn-xs btn-secondary" data-insights-sub="recovery">查看 18 部位明细 →</button>' +
        '</div>' +
        (stats.topParts.length
          ? '<div class="pa-pills-row mb-2">' + stats.topParts.map(function (p) {
              return '<span class="pa-pill pa-pill-primary">' + esc(p.short) + ' ' + p.effectiveSets + '组</span>';
            }).join('') + '</div>'
          : '<div class="fs-12 text-muted mb-2">本期暂无已完成力量组。</div>') +
        (prof.hasIssues
          ? '<div class="fs-12 text-muted">当前联动体态提醒：' + esc(prof.issues.slice(0, 3).map(function (i) { return i.shortTitle; }).join('、')) + '</div>'
          : '<div class="fs-12 text-muted">暂无活跃体态联动问题，可在「体态调整」完善站姿/坐姿评估。</div>') +
      '</div>'
    );
  }

  // ==================================================================
  // Delegated Click Handler
  // ==================================================================
  function speakPostureGuidance(exId, ctx) {
    if (!ctx) return false;
    const exMap = ctx.EXERCISE_MAP || {};
    const ex = exMap[exId] || { id: exId, name: exId };
    const prof = resolveUserPostureProfile(ctx.appState, ctx.uiState);
    const guid = getExercisePostureGuidance(ex, prof, exMap);
    const text = guid.hasMatch
      ? ('体态联动提醒，' + (ex.name || '') + '：' + guid.voiceCue)
      : ((ex.name || '当前动作') + '与当前体态评估无明显冲突，请保持标准轨迹。');

    if (ctx.VOICE_GUIDE && typeof ctx.VOICE_GUIDE.speakSegments === 'function') {
      try {
        ctx.VOICE_GUIDE.speakSegments([{ key: 'posture', label: '体态联动纠偏', text: text }], ctx);
        if (ctx.showToast) ctx.showToast('已触发体态联动语音纠偏');
        return true;
      } catch (e) {}
    }
    if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function') {
      try {
        window.speechSynthesis.cancel();
        const u = new window.SpeechSynthesisUtterance(text);
        u.lang = 'zh-CN';
        u.rate = 1.0;
        window.speechSynthesis.speak(u);
        if (ctx.showToast) ctx.showToast('已播报体态联动纠偏');
        return true;
      } catch (e) {}
    }
    if (ctx.showToast) ctx.showToast(text);
    return true;
  }

  function handleClick(target, ctx) {
    if (!target || typeof target.closest !== 'function' || !ctx) return false;
    const periodBtn = target.closest('[data-pa-period]');
    if (periodBtn) {
      const val = periodBtn.getAttribute('data-pa-period');
      if (!ctx.uiState) ctx.uiState = {};
      ctx.uiState.paStatsPeriod = val === 'all' ? 'all' : (Number(val) === 30 ? 30 : 7);
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const macroBtn = target.closest('[data-pa-macro]');
    if (macroBtn) {
      const val = macroBtn.getAttribute('data-pa-macro') || 'all';
      if (!ctx.uiState) ctx.uiState = {};
      ctx.uiState.paStatsMacro = val;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-export-anatomy-csv')) {
      return exportAnatomyStatsCsv(ctx);
    }
    const speakBtn = target.closest('[data-pa-speak-posture]');
    if (speakBtn) {
      return speakPostureGuidance(speakBtn.getAttribute('data-pa-speak-posture') || '', ctx);
    }
    return false;
  }

  global.FitCraftPostureAnatomy = {
    VERSION: VERSION,
    MACRO_GROUP_ORDER: MACRO_GROUP_ORDER,
    MACRO_GROUP_LABELS: MACRO_GROUP_LABELS,
    ANATOMY_ORDER: ANATOMY_ORDER,
    ANATOMY_PARTS: ANATOMY_PARTS,
    EXERCISE_ANATOMY_MAP: EXERCISE_ANATOMY_MAP,
    getExerciseAnatomy: getExerciseAnatomy,
    resolveUserPostureProfile: resolveUserPostureProfile,
    classifyExerciseMovement: classifyExerciseMovement,
    getExercisePostureGuidance: getExercisePostureGuidance,
    computeSessionAnatomyStats: computeSessionAnatomyStats,
    computePeriodAnatomyStats: computePeriodAnatomyStats,
    formatWorkoutAnatomyCsvCell: formatWorkoutAnatomyCsvCell,
    exportAnatomyStatsCsv: exportAnatomyStatsCsv,
    renderExCardAnatomyPillsHtml: renderExCardAnatomyPillsHtml,
    renderWorkoutExAnatomyAndPostureHtml: renderWorkoutExAnatomyAndPostureHtml,
    renderActiveWorkoutSummaryStripHtml: renderActiveWorkoutSummaryStripHtml,
    renderExerciseModalPostureAndAnatomyHtml: renderExerciseModalPostureAndAnatomyHtml,
    renderVoiceGuidePostureBoxHtml: renderVoiceGuidePostureBoxHtml,
    renderFormCoachPostureStripHtml: renderFormCoachPostureStripHtml,
    renderFinishWorkoutAnatomyCardHtml: renderFinishWorkoutAnatomyCardHtml,
    renderHistoryAnatomyBadgesHtml: renderHistoryAnatomyBadgesHtml,
    renderPeriodAnatomyStatsCardHtml: renderPeriodAnatomyStatsCardHtml,
    renderReviewAnatomySummaryHtml: renderReviewAnatomySummaryHtml,
    handleClick: handleClick
  };
})(typeof window !== 'undefined' ? window : globalThis);
