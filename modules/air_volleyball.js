/* FitCraft Module: Air Volleyball Technical Studio & Dual-Track Conditioning (v20261256)
   - 4 subtabs: courses (24 lessons x 6 categories + hybrid local MP4/dir/IDB + player tools),
     conditioning (3+2+2 dual-track plan + 24h pre-match deload/swap + 5 presets + posture shield),
     compare (dual-screen synced slow-mo compare + MediaPipe 5-mode pose metrics + FoodPhotoAI critique),
     matches (30s skill radar + optional +/- counters + linked cardio workout + closed-loop recommendations + CSV)
   - Zero File/Blob/ObjectURL serialization in appState; all metadata syncs via CloudSync with tombstones
*/
(function (global) {
  'use strict';

  const VERSION = 'v20261256';
  const IDB_NAME = 'FitCraftAvVideoDB';
  const IDB_VERSION = 1;
  const IDB_MAX_BYTES = 1024 * 1024 * 1024;
  const LOCAL_AUTH_KEY = 'fitcraft_av_media_auth_v1';
  const DUAL_PLAN_ID = 'cp_av_dual_3x2';
  const WEEKDAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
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

  const CATEGORIES = [
    { id: 'footwork', name: '准备与步法', icon: '👣' },
    { id: 'bump', name: '垫球与一传', icon: '🛡️' },
    { id: 'set', name: '上手传球与二传', icon: '🤲' },
    { id: 'serve', name: '发球体系', icon: '🎯' },
    { id: 'spike', name: '扣球与助跑起跳', icon: '⚡' },
    { id: 'block_tactics', name: '拦网防守与5人制战术', icon: '🧱' }
  ];

  const MASTERY_LABELS = ['未学', '懂原理', '练球能做出', '实战稳用'];
  const MASTERY_CLASSES = ['av-m-0', 'av-m-1', 'av-m-2', 'av-m-3'];

  const SKILL_AXES = [
    { key: 'serve', label: '发球' },
    { key: 'bump', label: '一传垫球' },
    { key: 'set', label: '上手传球' },
    { key: 'spike', label: '扣球进攻' },
    { key: 'defense', label: '拦防步法' }
  ];

  const ERROR_TAGS = [
    { id: 'bump_wild', label: '一传飞/不到位', cat: 'bump', preset: 'av_agility_footwork' },
    { id: 'bump_no_legs', label: '垫球直腿抡臂', cat: 'bump', preset: 'av_agility_footwork' },
    { id: 'set_double', label: '传球连击/持球', cat: 'set', preset: 'av_shoulder_core' },
    { id: 'set_off_net', label: '二传偏网/不到位', cat: 'set', preset: 'av_agility_footwork' },
    { id: 'serve_fault', label: '发球出界/下网', cat: 'serve', preset: 'av_shoulder_core' },
    { id: 'spike_early', label: '起跳早/扣下网', cat: 'spike', preset: 'av_jump_knee' },
    { id: 'spike_shoulder', label: '挥臂肩酸/借力', cat: 'spike', preset: 'av_shoulder_core' },
    { id: 'landing_knee', label: '落地膝内扣/膝酸', cat: 'spike', preset: 'av_jump_knee' },
    { id: 'footwork_slow', label: '启动慢/脚步僵', cat: 'footwork', preset: 'av_agility_footwork' },
    { id: 'block_net', label: '拦网触网/手型散', cat: 'block_tactics', preset: 'av_jump_knee' },
    { id: 'defense_tip', label: '漏防吊球/空档', cat: 'block_tactics', preset: 'av_agility_footwork' }
  ];

  const COMPARE_MODES = {
    spike_landing: { id: 'spike_landing', label: '扣球起跳/落地（膝内扣 Valgus 与小腿外翻）' },
    spike_arm: { id: 'spike_arm', label: '扣球拉弓挥臂（肘高与躯干展胸角）' },
    bump_stance: { id: 'bump_stance', label: '垫球/防守低重心（屈膝角与前倾控制）' },
    set_posture: { id: 'set_posture', label: '上手传球（额前击球位与躯干稳定）' },
    serve_transfer: { id: 'serve_transfer', label: '发球重心转移（髋肩同步与稳定性）' }
  };

  const AV_PRESETS = {
    av_pre_warmup: {
      id: 'av_pre_warmup',
      name: '场前 10 分钟激活热身',
      badge: '赛前激活',
      minutes: 10,
      desc: '唤醒踝背屈、臀中肌、肩袖外旋与核心刚性，降低冷启动崴脚与肩撞击风险。',
      focusTags: ['ankle', 'glute', 'shoulder'],
      exercises: [
        { exerciseId: 'wu_hip_ankle_mobility', sets: 2, reps: '10', rpe: 5, note: '膝盖主动对准第2–3脚趾前顶开踝' },
        { exerciseId: 'wu_glute_activation', sets: 2, reps: '12', rpe: 6, note: '唤醒臀中肌，防起跳落地膝内扣' },
        { exerciseId: 'wu_shoulder_cuff', sets: 2, reps: '15', rpe: 5, note: '沉肩做轻阻力肩外旋与绕环' },
        { exerciseId: 'wu_scapular_band', sets: 2, reps: '15', rpe: 5, note: '先沉肩后缩，激活中下斜方' },
        { exerciseId: 'wu_dynamic_full', sets: 2, reps: '30', rpe: 6, note: '30秒轻快小步+低冲击弹性跳' }
      ]
    },
    av_jump_knee: {
      id: 'av_jump_knee',
      name: '弹跳爆发与落地护膝',
      badge: '膝踝重点',
      minutes: 35,
      desc: '针对小腿外翻/膝内扣风险，强化足三点落地缓冲、单腿抗内扣与后链弹跳刚性。',
      focusTags: ['legs', 'knee', 'valgus'],
      exercises: [
        { exerciseId: 'wu_hip_ankle_mobility', sets: 2, reps: '10', rpe: 5, note: '开髋开踝后再上负重' },
        { exerciseId: 'goblet_squat', sets: 4, reps: '8', rpe: 7.5, note: '离心3秒控稳，膝盖全程对准二三脚趾' },
        { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '10', rpe: 8, note: '单腿臀中肌稳膝，足三点抓地轻提足弓' },
        { exerciseId: 'db_romanian_deadlift', sets: 3, reps: '10', rpe: 7.5, note: '强化腘绳肌与臀大肌制动缓冲' },
        { exerciseId: 'standing_calf_raise', sets: 4, reps: '15', rpe: 8, note: '大脚趾球垂直发力，防小腿外翻撇踝' },
        { exerciseId: 'glute_bridge', sets: 3, reps: '12', rpe: 7.5, note: '顶峰夹臀微停2秒，勿顶腰反弓' }
      ]
    },
    av_shoulder_core: {
      id: 'av_shoulder_core',
      name: '肩袖防伤与扣球挥臂核心',
      badge: '护肩鞭打',
      minutes: 30,
      desc: '补强肩袖外旋与前锯肌稳定性，配合抗伸展核心把下肢蹬地力高效传导至击球手。',
      focusTags: ['shoulder', 'core', 'back'],
      exercises: [
        { exerciseId: 'wu_shoulder_cuff', sets: 2, reps: '15', rpe: 5, note: '大臂贴肋外旋预激活冈下肌' },
        { exerciseId: 'face_pull', sets: 4, reps: '15', rpe: 7.5, note: '顶峰外旋夹背停1秒，对冲圆肩挥臂劳损' },
        { exerciseId: 'scapular_push_up', sets: 3, reps: '12', rpe: 7, note: '强化前锯肌包裹肩胛，消除翼状肩' },
        { exerciseId: 'single_arm_db_row', sets: 3, reps: '12', rpe: 8, note: '单侧抗旋转拉背，均衡左右挥臂张力' },
        { exerciseId: 'dead_bug', sets: 3, reps: '10', rpe: 7, note: '腰椎贴地慢放，建立滞空抗伸展核心' },
        { exerciseId: 'ab_wheel_rollout', sets: 3, reps: '8', rpe: 7.5, note: '模拟空中拉弓反弓前的核心锁死' }
      ]
    },
    av_agility_footwork: {
      id: 'av_agility_footwork',
      name: '球场步法与第一步敏捷稳膝',
      badge: '移位防守',
      minutes: 25,
      desc: '提升低重心变向急停稳定性、单腿平衡与踝小腿弹性反应，缩短救球第一步延迟。',
      focusTags: ['footwork', 'valgus', 'core'],
      exercises: [
        { exerciseId: 'wu_dynamic_full', sets: 2, reps: '30', rpe: 6, note: '配合滑步与小碎步升温' },
        { exerciseId: 'reverse_lunge', sets: 3, reps: '10', rpe: 7.5, note: '模拟低重心防守后撤步稳住前膝' },
        { exerciseId: 'single_leg_rdl', sets: 3, reps: '8', rpe: 7.5, note: '专练单脚足弓稳定与抗骨盆侧倾' },
        { exerciseId: 'standing_calf_raise', sets: 3, reps: '15', rpe: 8, note: '强化前脚掌弹性蹬地速度' },
        { exerciseId: 'crunch_bicycle', sets: 3, reps: '16', rpe: 7, note: '强化躯干转体与侧向制动协调' },
        { exerciseId: 'plank_hold', sets: 3, reps: '45', rpe: 7.5, note: '保持骨盆微后倾，练低姿全身张力' }
      ]
    },
    av_post_stretch: {
      id: 'av_post_stretch',
      name: '赛后 8 分钟防酸拉伸',
      badge: '护膝排酸',
      minutes: 8,
      desc: '针对跳跃后紧绷的小腿双层肌、股四头/髂腰肌以及扣球后前胸后肩做静力拉伸。',
      focusTags: ['recovery', 'stretch'],
      exercises: [
        { exerciseId: 'st_calf_release', sets: 2, reps: '45', rpe: 4, note: '直膝腓肠肌 + 屈膝比目鱼肌双层拉松' },
        { exerciseId: 'st_quad_hipflexor', sets: 2, reps: '40', rpe: 4, note: '放松前侧髂腰肌，卸除腰膝张力' },
        { exerciseId: 'st_hamstring_glute', sets: 2, reps: '40', rpe: 4, note: '舒缓后链与梨状肌紧绷' },
        { exerciseId: 'st_chest_doorway', sets: 2, reps: '40', rpe: 4, note: '释放扣球内旋后的胸大/胸小肌' },
        { exerciseId: 'st_lat_back', sets: 2, reps: '40', rpe: 4, note: '拉长背阔肌缓解耸肩僵硬' },
        { exerciseId: 'st_tricep_shoulder', sets: 2, reps: '35', rpe: 4, note: '轻柔放松三头与肩后袖' }
      ]
    }
  };
  const PRESET_ORDER = ['av_pre_warmup', 'av_jump_knee', 'av_shoulder_core', 'av_agility_footwork', 'av_post_stretch'];

  // 24 standard 5-person Air Volleyball lessons (6 categories x 4 lessons)
  function buildDefaultLessons() {
    const raw = [
      // 1. footwork
      { id: 'avl_fw_1', categoryId: 'footwork', title: '基础低重心准备姿势与站位弹性', summary: '建立双脚微宽于肩、重心落前脚掌的动态待机姿势。', keyPoints: ['膝微屈脚跟轻虚着地，重心略高于膝尖前倾', '双手置于腰腹前自然半握，保持随时启动态', '脚尖朝向来球方向，膝盖与第2–3脚趾同向'], commonErrors: ['直腿锁膝等球', '重心压死脚跟导致第一步迟缓'], linkedPresetId: 'av_agility_footwork' },
      { id: 'avl_fw_2', categoryId: 'footwork', title: '并步与滑步横向移动衔接', summary: '短距离左右移位不交叉、不踮高，始终保持重心水平。', keyPoints: ['异侧脚蹬地推送，同侧脚平贴地面滑出', '移动时头部高度起伏越小越好', '落定瞬间膝外展稳住外侧支撑再做动作'], commonErrors: ['脚步上下起伏蹦跳', '收脚过近造成双膝相碰内扣'], linkedPresetId: 'av_agility_footwork' },
      { id: 'avl_fw_3', categoryId: 'footwork', title: '交叉步与后撤转身快速救球', summary: '应对大范围吊球与边线球的高效长距步法。', keyPoints: ['转髋迈大步，前臂配合摆动平衡重心', '最后一步制动脚尖外展抗滑并降重心', '救球后用碎步快速回位防二次攻击'], commonErrors: ['只伸手够球不转髋跑动', '急停时脚踝外翻滑移'], linkedPresetId: 'av_pre_warmup' },
      { id: 'avl_fw_4', categoryId: 'footwork', title: '第一步预判启动（分腿微垫步）', summary: '在对手触球前一拍完成小幅弹性分腿垫步，抢出半秒反应。', keyPoints: ['盯对手肩髋与挥臂方向，触球瞬间同步微垫', '落地瞬间立即转化为向来球方向的蹬地力', '气排球较轻飘，预留最后一步微调距离'], commonErrors: ['等球过网才被动启动', '提前猜死一侧重心丢空档'], linkedPresetId: 'av_agility_footwork' },

      // 2. bump
      { id: 'avl_bm_1', categoryId: 'bump', title: '标准垫球手型与击球平面建立', summary: '叠指/包拳双腕下压锁肘，打造平坦稳定的小臂击球面。', keyPoints: ['双手叠握大拇指平行并拢向下轻压', '双臂夹紧成等腰三角形，手肘完全伸直锁稳', '用腕上约10–15厘米小臂内侧软肉区迎球'], commonErrors: ['手腕上翘用大拇指弹球', '曲肘夹胸导致出球方向乱飞'], linkedPresetId: 'av_pre_warmup' },
      { id: 'avl_bm_2', categoryId: 'bump', title: '一传蹬地送臂与轻球卸力控制', summary: '气排球弹性大、速度偏柔，靠膝髋蹬伸送球而非抡大臂。', keyPoints: ['击球点稳在腹前约一臂距离，对准二传目标位', '下肢轻蹬配合双肩微前送，大臂幅度小于硬排', '来球重时顺势收髋微沉缓冲卸力'], commonErrors: ['直腿用肩膀猛抡把球垫过网', '身体后仰导致一传冲高贴网'], linkedPresetId: 'av_agility_footwork' },
      { id: 'avl_bm_3', categoryId: 'bump', title: '接飘球与追身球让位处理', summary: '应对气排球强飘晃动轨迹，快速撤半步创造击球空间。', keyPoints: ['早移动抢站正对球心，若来球突变迅速撤步让身', '追身球微侧身亮出击球面，避免正面挤在胸口', '视线追球到击球面再抬头找目标'], commonErrors: ['球打到胸口还僵站不动', '提前抬头看二传导致垫偏'], linkedPresetId: 'av_agility_footwork' },
      { id: 'avl_bm_4', categoryId: 'bump', title: '侧面垫球与半高球稳控调整', summary: '移位稍迟时通过沉外侧肩调整击球平面角度，稳送中区。', keyPoints: ['双臂保持完整平面，外侧肩微沉朝向二传点', '靠重心稳住角度而非单手甩球', '半到位球宁垫高给弧度，留给二传跑动调整时间'], commonErrors: ['单臂去够导致连击或飞出界', '球速快时盲目追求贴网低球'], linkedPresetId: 'av_shoulder_core' },

      // 3. set
      { id: 'avl_st_1', categoryId: 'set', title: '上手传球额前手型与指尖缓冲', summary: '十指自然张开呈半球形迎球，利用指根至指腹弹性推送。', keyPoints: ['食指与拇指呈三角形透窗看球', '手腕自然微后仰，击球位在额前上方一拳半', '五指均匀包球短促弹性推送，绝不掌心硬拍'], commonErrors: ['击球位过于头顶正上方易连击', '掌心触球发出闷响且方向飘'], linkedPresetId: 'av_shoulder_core' },
      { id: 'avl_st_2', categoryId: 'set', title: '二传全身蹬伸发力与抛物线控制', summary: '脚蹬地传力至髋背再带动指腕，稳定输出舒适进攻高球。', keyPoints: ['脚步抢到球正下方，双脚略前后微错开稳重心', '先下肢伸展再伸肘展腕，节奏连贯柔和', '4号位/2号位留足离网约0.5–1米舒适起跳空间'], commonErrors: ['只用手腕硬抖导致远网球传不到', '球贴死球网让攻手无法完整挥臂'], linkedPresetId: 'av_shoulder_core' },
      { id: 'avl_st_3', categoryId: 'set', title: '背传与近远网调整传球基础', summary: '用相同准备手型迷惑拦网手，保持头后仰与腰腹发力连贯。', keyPoints: ['起手与正传高度一致，击球瞬间微抬头展胸', '手臂向后上方延展推送，避免刻意扭腰甩臂', '调整传球高弧度稳住节奏，避免勉强快球'], commonErrors: ['提前挺肚仰头暴露背传意图', '脚步没到位强行拧腰传偏'], linkedPresetId: 'av_shoulder_core' },
      { id: 'avl_st_4', categoryId: 'set', title: '半到位球跑动急救与防连击技巧', summary: '气排球判罚连击更严格，移动中必须先稳躯干再出手。', keyPoints: ['侧向跑动急停时脚尖朝目标侧微扣稳底盘', '确保双手同步触球同步离手，减少单手滞留', '极远网球优先采用高抛稳垫保护球权'], commonErrors: ['边全速冲跑边歪着身子传球', '一手先一手后被吹连击'], linkedPresetId: 'av_agility_footwork' },

      // 4. serve
      { id: 'avl_sv_1', categoryId: 'serve', title: '正面下手稳发与底线发力链', summary: '入门与关键分保稳利器，靠蹬地摆臂画直线送球。', keyPoints: ['侧对/半正对球网，非持球脚在前稳住底盘', '左手轻抛低稳球，右手臂直摆用虎口/掌根平击后中下部', '击球后身体重心前移至前脚并迅速入场补防'], commonErrors: ['抛球过高或左右漂移', '手臂弯折斜甩把球打出边线'], linkedPresetId: 'av_pre_warmup' },
      { id: 'avl_sv_2', categoryId: 'serve', title: '上手飘球抛球固定与刚性击球', summary: '通过固定低抛与无旋转平推击球制造气排球强烈飘晃。', keyPoints: ['抛球高度高过挥臂击球点约30–40cm，正落右肩前', '手掌紧张僵直用掌心正后中击球，不压腕包球', '击球即止（制动）减少旋转，让球飞行中横向飘动'], commonErrors: ['抛球太偏后导致仰身腰酸', '击球后甩手腕变成上旋易被轻松垫起'], linkedPresetId: 'av_shoulder_core' },
      { id: 'avl_sv_3', categoryId: 'serve', title: '轻跳飘与找人找区战术发球', summary: '结合对手弱一传点与两人接球空档精准施压。', keyPoints: ['先确立落点目标（如二传移动路线或边角结合部）', '轻跳垫步提高击球高度，减少球过网弧度提升压迫', '局末体力下降时切回8成力保上球率'], commonErrors: ['盲目追求全力爆发出界失误', '发球落点长期单一让对手适应'], linkedPresetId: 'av_jump_knee' },
      { id: 'avl_sv_4', categoryId: 'serve', title: '发球节奏呼吸与抗压稳发流程', summary: '建立固定 3 秒发球仪式感，关键分降低手紧与失误。', keyPoints: ['拍球1–2次呼气沉肩，眼神先锁定目标区再看球', '每次发球动作时序保持一致，不受上球失误影响', '发完球立刻回到防守启动位准备接反击'], commonErrors: ['喘着粗气仓促抛球直接开打', '发完球原地观望漏防短球'], linkedPresetId: 'av_pre_warmup' },

      // 5. spike
      { id: 'avl_sp_1', categoryId: 'spike', title: '三步助跑制动与垂直起跳转换', summary: '左-右-左（右手攻手）渐加速，最后两步强力制动转为垂直高度。', keyPoints: ['第一步定位，第二步加速大跨，第三步脚跟过渡快合脚', '双臂向后下方深摆并在起跳瞬间同步上抡', '气排球起跳点略晚半拍，严禁冲网过头钻球底'], commonErrors: ['助跑太早冲到球正下方只得往后仰', '起跳制动脚踝内撇或膝关节内扣'], linkedPresetId: 'av_jump_knee' },
      { id: 'avl_sp_2', categoryId: 'spike', title: '空中拉弓展胸与鞭打挥臂发力', summary: '髋带胸、胸带肩、肩带肘鞭打，靠核心传导而非单甩小臂。', keyPoints: ['非击球手高指来球辅助定位并拉住躯干平衡', '击球臂后拉抬肘（肘高于肩）形成拉弓展胸态', '顺势转体收腹鞭打，最高点正后上方包球压腕'], commonErrors: ['压肘甩小臂易肩袖撞击发酸', '击球手未张开掌面导致拍歪出界'], linkedPresetId: 'av_shoulder_core' },
      { id: 'avl_sp_3', categoryId: 'spike', title: '安全双脚落地缓冲与膝力线保护', summary: '扣球伤膝多发生在落地瞬间，练成软着陆足三点缓冲反射。', keyPoints: ['前脚掌先轻触地迅速滚动到全脚掌并顺势屈髋屈膝', '双眼余光或意识盯住膝盖对准第2–3脚趾防内扣', '避免单脚直腿落地，落地后稳半拍再退出网口'], commonErrors: ['直膝硬砸地面导致髌腱痛', '小腿外翻内扣落地扭伤膝内侧'], linkedPresetId: 'av_jump_knee' },
      { id: 'avl_sp_4', categoryId: 'spike', title: '扣球节奏变化：轻吊、抹手与避拦网', summary: '面对严密双人拦网时，用高点轻拍与打手出界提高得分率。', keyPoints: ['起跳和挥臂前半程与重扣完全一致隐蔽意图', '遇双人高拦网改找指尖外沿轻抹借手出界', '对方后排缩深时轻吊三米线结合部空档'], commonErrors: ['每次拿到球都低头硬闷网口', '提前放慢挥臂直接暴露吊球'], linkedPresetId: 'av_shoulder_core' },

      // 6. block_tactics
      { id: 'avl_bt_1', categoryId: 'block_tactics', title: '并步拦网时机与过网压腕手型', summary: '紧盯二传与攻手肩向，垂直起跳双手并拢形成坚固墙面。', keyPoints: ['距网约30–40cm待机，双臂上举齐肩防触网', '比攻手起跳略晚半拍，双手张开距离小于一球宽', '过网压腕封直球路，落地顺势收手防碰网'], commonErrors: ['跳得过早下落过程压球出界', '手指外翻乱甩易挫伤或触网犯规'], linkedPresetId: 'av_jump_knee' },
      { id: 'avl_bt_2', categoryId: 'block_tactics', title: '防守取位：防重扣卡线与防吊跟进', summary: '和前排拦网手形成互补影区，封死对方最顺手线路。', keyPoints: ['站在双人拦网之间的空隙或直线边线上看清楚攻手', '重扣来临时降重心护胸腹迎球微卸力', '未参与拦网的前排/后排人员主动收缩防轻吊'], commonErrors: ['站死在拦网人正背后看不见球', '死盯攻手脸不看挥臂方向'], linkedPresetId: 'av_agility_footwork' },
      { id: 'avl_bt_3', categoryId: 'block_tactics', title: '5人制常见阵型轮转与补位分工', summary: '理清前排三点/后排两点（或菱形防吊）无缝衔接避免撞人。', keyPoints: ['发球前确认各自接发与二传插上路线，先喊球再接', '结合部两人都可接时以主接一传位或正面迎球者优先', '进攻打出后全队瞬间从攻势切回防反保护位'], commonErrors: ['球落两人中间互相让球失分', '攻手落地后忘记保护被对方拦回'], linkedPresetId: 'av_pre_warmup' },
      { id: 'avl_bt_4', categoryId: 'block_tactics', title: '二次球偷袭、保护与赛中沟通复盘', summary: '提升团队默契度，用简短口令（“我来”“看吊”“后界”）减少无谓失误。', keyPoints: ['二传见对方后排靠后且一传到位时可果断轻吊二次', '攻手扣球时至少有一人跟进网下保护防被拦', '丢分后用5秒简短沟通具体落位，不互相指责'], commonErrors: ['全程沉默打球各自为战', '无把握强行打二次球送分'], linkedPresetId: 'av_post_stretch' }
    ];
    return raw.map(function (it, i) {
      return {
        id: it.id,
        categoryId: it.categoryId,
        order: i + 1,
        title: it.title,
        summary: it.summary,
        keyPoints: it.keyPoints,
        commonErrors: it.commonErrors,
        linkedPresetId: it.linkedPresetId,
        source: 'standard',
        mastery: 0,
        videoFileName: '',
        relativePath: '',
        streamUrl: '',
        lastPosSec: 0,
        durationSec: 0,
        cachedInIdb: false,
        notes: [],
        abLoop: { a: null, b: null },
        lastPracticedDate: '',
        updatedAt: 1
      };
    });
  }

  // ==================================================================
  // Session-only volatile state (NEVER placed into appState/CloudSync!)
  // ==================================================================
  const videoMounts = new Map(); // lessonId -> { url, name, size, file, source }
  let compareRefMount = null;    // { url, name, file }
  let compareSelfMount = null;   // { url, name, file }
  let cachedDirHandle = null;
  let pendingAutoPlay = false;
  let lastProgressSaveTs = 0;
  let resumeAppliedLessonId = '';
  let poseLandmarkerPromise = null;
  let poseLandmarkerInst = null;
  let undoTimer = null;

  const uiMem = {
    selectedLessonId: 'avl_fw_1',
    viewMode: 'auto',
    importMode: 'course',
    showMediaHub: false,
    showFilters: false,
    manageListMode: false,
    confirmClearIdb: false,
    searchQuery: '',
    onlyUnmastered: false,
    onlyPlayable: false,
    undoDelete: null,
    editingMatchId: '',
    catFilter: 'all',
    masteryFilter: 'all',
    showAddLesson: false,
    idbInventory: new Map(),
    idbScanned: false,
    storageQuota: { usedBytes: 0, quotaBytes: 0, persisted: false, checked: false },
    savedDirName: '',
    dirChecked: false,
    batchCache: { running: false, cancel: false, done: 0, total: 0, bytes: 0, currentTitle: '' },
    cloudTestStatus: '',
    bulkUrlsDraft: '',
    editingLessonId: '',
    playbackRate: 1.0,
    mirrorLesson: false,
    cmpMode: 'spike_landing',
    cmpLayout: '',
    cmpSpeed: 0.5,
    cmpMirrorRef: false,
    cmpMirrorSelf: false,
    cmpSyncOffsetSec: 0,
    cmpLoopA: null,
    cmpLoopB: null,
    cmpPoseLoading: false,
    cmpPoseResult: null,
    cmpPoseError: '',
    cmpKeyframes: [],
    cmpAiLoading: false,
    cmpAiReport: '',
    cmpAiError: '',
    matchDraft: {
      date: '',
      minutes: 60,
      intensity: 'moderate',
      wins: 2,
      losses: 1,
      ratings: { serve: 3, bump: 3, set: 3, spike: 3, defense: 3 },
      errorTags: [],
      note: '',
      counters: { serveAce: 0, serveErr: 0, bumpOk: 0, bumpErr: 0, spikeKill: 0, spikeErr: 0, blockTouch: 0 }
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

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function round1(v) {
    return Math.round((Number(v) || 0) * 10) / 10;
  }

  function genId(prefix) {
    return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  }

  function fmtSec(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const r = Math.floor(s % 60);
    const d = Math.floor((s % 1) * 10);
    return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0') + '.' + d;
  }

  function getCategoryMeta(catId) {
    return CATEGORIES.find(function (c) { return c.id === catId; }) || CATEGORIES[0];
  }

  function ensureDeletedMap(appState) {
    if (!appState.deletedIds || typeof appState.deletedIds !== 'object' || Array.isArray(appState.deletedIds)) {
      appState.deletedIds = {};
    }
    return appState.deletedIds;
  }

  function ensureAvState(appState) {
    if (!appState || typeof appState !== 'object') return null;
    if (!appState.airVolleyball || typeof appState.airVolleyball !== 'object') {
      appState.airVolleyball = {
        updatedAt: Date.now(),
        schedule: { fixedWeekdays: [3, 6], upcomingDates: [], preMatchHours: 24, lastPreMatchSwapDate: '' },
        lessons: buildDefaultLessons(),
        matchLogs: [],
        reviewLogs: []
      };
    }
    const av = appState.airVolleyball;
    if (!av.schedule || typeof av.schedule !== 'object') {
      av.schedule = { fixedWeekdays: [3, 6], upcomingDates: [], preMatchHours: 24, lastPreMatchSwapDate: '' };
    }
    if (!Array.isArray(av.schedule.fixedWeekdays)) av.schedule.fixedWeekdays = [3, 6];
    if (!Array.isArray(av.schedule.upcomingDates)) av.schedule.upcomingDates = [];
    if (!av.cloudMedia || typeof av.cloudMedia !== 'object') {
      av.cloudMedia = { mode: 'none', baseUrl: '', querySuffix: '', autoPlayNext: true, sortMode: 'filename_num', lastPlayedLessonId: '', updatedAt: 0 };
    } else {
      if (!av.cloudMedia.mode) av.cloudMedia.mode = 'none';
      if (typeof av.cloudMedia.baseUrl !== 'string') av.cloudMedia.baseUrl = '';
      if (typeof av.cloudMedia.querySuffix !== 'string') av.cloudMedia.querySuffix = '';
      if (typeof av.cloudMedia.autoPlayNext !== 'boolean') av.cloudMedia.autoPlayNext = true;
      if (['filename_num', 'progression', 'manual'].indexOf(av.cloudMedia.sortMode) === -1) av.cloudMedia.sortMode = 'filename_num';
      if (typeof av.cloudMedia.lastPlayedLessonId !== 'string') av.cloudMedia.lastPlayedLessonId = '';
      if (!av.cloudMedia.updatedAt) av.cloudMedia.updatedAt = 0;
    }
    if (!Array.isArray(av.lessons)) av.lessons = buildDefaultLessons();
    av.lessons.forEach(function (l) {
      if (!l || typeof l !== 'object') return;
      if (!l.source) l.source = /^avl_(fw|bm|st|sv|sp|bt)_/.test(String(l.id || '')) ? 'standard' : 'course';
      if (typeof l.relativePath !== 'string') l.relativePath = '';
      if (typeof l.streamUrl !== 'string') l.streamUrl = '';
      if (typeof l.lastPosSec !== 'number' || isNaN(l.lastPosSec)) l.lastPosSec = 0;
      if (typeof l.durationSec !== 'number' || isNaN(l.durationSec)) l.durationSec = 0;
    });
    if (!Array.isArray(av.matchLogs)) av.matchLogs = [];
    if (!Array.isArray(av.reviewLogs)) av.reviewLogs = [];
    if (!Array.isArray(av.courtFocusIds)) av.courtFocusIds = [];
    else {
      const seenF = Object.create(null);
      const validIds = av.lessons.length ? Object.create(null) : null;
      if (validIds) av.lessons.forEach(function (l) { if (l && l.id) validIds[l.id] = true; });
      av.courtFocusIds = av.courtFocusIds.filter(function (fid) {
        if (typeof fid !== 'string' || !fid || seenF[fid]) return false;
        if (validIds && !validIds[fid]) return false;
        seenF[fid] = true;
        return true;
      }).slice(0, 3);
    }
    ensureDeletedMap(appState);
    if (!av.updatedAt) av.updatedAt = Date.now();
    return av;
  }

  function touchAv(appState) {
    const av = ensureAvState(appState);
    if (av) av.updatedAt = Date.now();
    return av;
  }

  function getTodayStr(ctx) {
    return (ctx && ctx.getLocalDateStr) ? ctx.getLocalDateStr() : new Date().toISOString().slice(0, 10);
  }

  function addDays(ctx, dateStr, delta) {
    if (ctx && ctx.addDaysStr) return ctx.addDaysStr(dateStr, delta);
    const dt = new Date(dateStr + 'T00:00:00Z');
    dt.setUTCDate(dt.getUTCDate() + delta);
    return dt.toISOString().slice(0, 10);
  }

  function getWeekday(ctx, dateStr) {
    if (ctx && ctx.getWeekdayIndex) return ctx.getWeekdayIndex(dateStr);
    const d = new Date(dateStr + 'T12:00:00');
    return (d.getDay() + 6) % 7; // Mon=0..Sun=6
  }

  // ==================================================================
  // Optional IndexedDB Helper (safe no-op in Node VM / private mode)
  // ==================================================================
  function openIdb() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('当前环境不支持本地离线视频库'));
        return;
      }
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains('videos')) db.createObjectStore('videos');
          if (!db.objectStoreNames.contains('handles')) db.createObjectStore('handles');
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error('IndexedDB打开失败')); };
      } catch (e) {
        reject(e);
      }
    });
  }

  async function idbPut(storeName, key, val) {
    const db = await openIdb();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(val, key);
      tx.oncomplete = function () { db.close(); resolve(true); };
      tx.onerror = function () { db.close(); reject(tx.error || new Error('写入失败')); };
    });
  }

  async function idbGet(storeName, key) {
    const db = await openIdb();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = function () { db.close(); resolve(req.result || null); };
      req.onerror = function () { db.close(); reject(req.error || new Error('读取失败')); };
    });
  }

  async function idbDelete(storeName, key) {
    const db = await openIdb();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = function () { db.close(); resolve(true); };
      tx.onerror = function () { db.close(); reject(tx.error || new Error('删除失败')); };
    });
  }

  async function idbClear(storeName) {
    const db = await openIdb();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = function () { db.close(); resolve(true); };
      tx.onerror = function () { db.close(); reject(tx.error || new Error('清空失败')); };
    });
  }

  async function idbListVideoMeta() {
    const db = await openIdb();
    return new Promise(function (resolve, reject) {
      const tx = db.transaction('videos', 'readonly');
      const store = tx.objectStore('videos');
      const map = new Map();
      if (typeof store.openCursor === 'function') {
        const req = store.openCursor();
        req.onsuccess = function () {
          const cur = req.result;
          if (!cur) { db.close(); resolve(map); return; }
          const v = cur.value || {};
          map.set(String(cur.key), {
            size: Number(v.size) || (v.blob && Number(v.blob.size)) || 0,
            name: String(v.name || ''),
            savedAt: Number(v.savedAt) || 0
          });
          cur.continue();
        };
        req.onerror = function () { db.close(); reject(req.error || new Error('读取清单失败')); };
      } else {
        db.close(); resolve(map);
      }
    });
  }

  // Device-local WebDAV/Bearer auth (STRICTLY never stored in appState or CloudSync!)
  function getLocalMediaAuth() {
    try {
      if (typeof localStorage === 'undefined') return { user: '', pass: '' };
      const raw = localStorage.getItem(LOCAL_AUTH_KEY);
      if (!raw) return { user: '', pass: '' };
      const parsed = JSON.parse(raw);
      return { user: String((parsed && parsed.user) || ''), pass: String((parsed && parsed.pass) || '') };
    } catch (e) {
      return { user: '', pass: '' };
    }
  }

  function saveLocalMediaAuth(user, pass) {
    try {
      if (typeof localStorage === 'undefined') return false;
      const u = String(user || '').trim();
      const p = String(pass || '');
      if (!u && !p) localStorage.removeItem(LOCAL_AUTH_KEY);
      else localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify({ user: u, pass: p }));
      return true;
    } catch (e) {
      return false;
    }
  }

  function fmtBytes(bytes) {
    const b = Math.max(0, Number(bytes) || 0);
    if (b >= 1024 * 1024 * 1024) return (b / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
    if (b >= 1024 * 1024) return (b / (1024 * 1024)).toFixed(1) + ' MB';
    if (b >= 1024) return Math.round(b / 1024) + ' KB';
    return b + ' B';
  }

  function naturalCompare(a, b) {
    return String(a || '').localeCompare(String(b || ''), 'zh-CN', { numeric: true, sensitivity: 'base' });
  }

  const CN_DIGITS = { '零': 0, '〇': 0, '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
  const STAGE_ORDER_MAP = { footwork: 0, bump: 1, set: 2, serve: 3, spike: 4, block_tactics: 5 };
  const TIER_LABELS = ['入门', '筑基', '巩固', '进阶', '实战'];

  function chineseNumToInt(cn) {
    const s = String(cn || '').trim();
    if (!s) return NaN;
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    let total = 0;
    let current = 0;
    let seen = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (CN_DIGITS[ch] !== undefined) {
        current = CN_DIGITS[ch];
        seen = true;
      } else if (ch === '十') {
        total += (current === 0 ? 1 : current) * 10;
        current = 0;
        seen = true;
      } else if (ch === '百') {
        total += (current === 0 ? 1 : current) * 100;
        current = 0;
        seen = true;
      } else {
        return NaN;
      }
    }
    return seen ? (total + current) : NaN;
  }

  function extractFilenameSeqKey(lessonOrText) {
    const raw = typeof lessonOrText === 'string'
      ? lessonOrText
      : String((lessonOrText && (lessonOrText.relativePath || lessonOrText.videoFileName || lessonOrText.title)) || '');
    const segs = raw.replace(/\\/g, '/').split('/').filter(Boolean);
    const nums = [];
    let stageHint = 0;
    let partRank = 0;

    segs.forEach(function (seg, segIdx) {
      const isLast = segIdx === segs.length - 1;
      let clean = isLast ? seg.replace(/\.(mp4|webm|mov|m4v|mkv|m3u8)$/i, '') : seg;
      if (stageHint === 0) {
        if (/入门|零基础|先导|导学/.test(clean)) stageHint = 1;
        else if (/基础|初级/.test(clean)) stageHint = 2;
        else if (/巩固|强化|提升|中级/.test(clean)) stageHint = 3;
        else if (/进阶|提高|高级/.test(clean)) stageHint = 4;
        else if (/实战|战术|对抗|大师/.test(clean)) stageHint = 5;
      }
      if (isLast) {
        if (/[（(\[]\s*上\s*[）)\]]|上[集篇部]|part\s*1\b/i.test(clean)) partRank = 1;
        else if (/[（(\[]\s*中\s*[）)\]]|中[集篇部]|part\s*2\b/i.test(clean)) partRank = 2;
        else if (/[（(\[]\s*下\s*[）)\]]|下[集篇部]|part\s*3\b/i.test(clean)) partRank = 3;
      }
      clean = clean
        .replace(/第([零〇一二两三四五六七八九十百]+)[集课讲节章回篇部]?/g, function (_, cn) {
          const n = chineseNumToInt(cn);
          return isNaN(n) ? _ : (' ' + n + ' ');
        })
        .replace(/^([（(\[【]?)([零〇一二两三四五六七八九十百]+)([）)\]】、.\s\-_])/, function (_, p1, cn, p3) {
          const n = chineseNumToInt(cn);
          return isNaN(n) ? _ : (p1 + ' ' + n + ' ' + p3);
        })
        .replace(/([卷篇章部节讲课集])([零〇一二两三四五六七八九十百]+)/g, function (_, p1, cn) {
          const n = chineseNumToInt(cn);
          return isNaN(n) ? _ : (p1 + ' ' + n + ' ');
        });
      const matches = clean.match(/\d+/g);
      if (matches) {
        for (let m = 0; m < matches.length; m++) {
          nums.push(parseInt(matches[m], 10));
        }
      }
    });

    return { nums: nums, hasNum: nums.length > 0, stageHint: stageHint, partRank: partRank, raw: raw };
  }

  function compareByFilenameSeq(a, b) {
    const ka = extractFilenameSeqKey(a);
    const kb = extractFilenameSeqKey(b);
    if (ka.hasNum !== kb.hasNum) return ka.hasNum ? -1 : 1;
    if (ka.hasNum && kb.hasNum) {
      const minLen = Math.min(ka.nums.length, kb.nums.length);
      for (let i = 0; i < minLen; i++) {
        if (ka.nums[i] !== kb.nums[i]) return ka.nums[i] - kb.nums[i];
      }
      if (ka.nums.length !== kb.nums.length) return ka.nums.length - kb.nums.length;
    }
    if (ka.stageHint > 0 && kb.stageHint > 0 && ka.stageHint !== kb.stageHint) {
      return ka.stageHint - kb.stageHint;
    }
    if (ka.partRank > 0 && kb.partRank > 0 && ka.partRank !== kb.partRank) {
      return ka.partRank - kb.partRank;
    }
    if (!ka.hasNum && !kb.hasNum) {
      const oa = Number(a && a.order) || 0;
      const ob = Number(b && b.order) || 0;
      if (oa !== ob) return oa - ob;
    }
    return naturalCompare(ka.raw, kb.raw);
  }

  function computeProgressionRank(lesson) {
    const l = lesson || {};
    const txt = [l.title, l.relativePath, l.videoFileName].filter(Boolean).join(' ');
    let stage = STAGE_ORDER_MAP[l.categoryId] !== undefined ? STAGE_ORDER_MAP[l.categoryId] : 0;
    if (/热身|球感|规则|介绍|导学|先导|综述|概览|序言/.test(txt)) stage = -1;
    else if (/全场战术|比赛复盘|实战综合|大赛/.test(txt)) stage = 6;
    else if (l.categoryId === undefined || !STAGE_ORDER_MAP.hasOwnProperty(l.categoryId)) {
      stage = STAGE_ORDER_MAP[inferCategoryFromName(txt).catId] || 0;
    }

    let tier = 1;
    if (/实战|战术|轮转|阵型|比赛|对抗|配合|抗压|关键分|高级|大师/.test(txt)) tier = 4;
    else if (/进阶|提高|跳飘|背传|拉弓|鞭打|轻吊|抹手|打手|变线|找人|找区|假动作|二次球|防吊|防重扣/.test(txt)) tier = 3;
    else if (/飘球|追身|侧面|缓冲|落地|护膝|衔接|交叉步|后撤|调整|连击|纠正|易错|避坑|稳定/.test(txt)) tier = 2;
    else if (/入门|零基础|基础|新手|准备|站位|手型|原理|概念|认识|分解|下手/.test(txt)) tier = 0;
    else if (/标准|蹬地|送臂|发力|抛球|助跑|起跳|并步|滑步|上手|常规/.test(txt)) tier = 1;

    return { stage: stage, tier: tier, tierLabel: stage === -1 ? '导学' : (TIER_LABELS[tier] || '筑基') };
  }

  function compareByProgression(a, b) {
    const ra = computeProgressionRank(a);
    const rb = computeProgressionRank(b);
    if (ra.stage !== rb.stage) return ra.stage - rb.stage;
    if (ra.tier !== rb.tier) return ra.tier - rb.tier;
    return compareByFilenameSeq(a, b);
  }


  function inferCategoryFromName(name) {
    const s = String(name || '');
    if (/扣球|助跑|起跳|鞭打|挥臂|落地|轻吊|抹手|打手|spike/i.test(s)) return { catId: 'spike', preset: 'av_jump_knee' };
    if (/垫球|一传|飘球|追身|卸力|接发|bump|pass/i.test(s)) return { catId: 'bump', preset: 'av_agility_footwork' };
    if (/传球|二传|上手|背传|调整传|指尖|set/i.test(s)) return { catId: 'set', preset: 'av_shoulder_core' };
    if (/发球|下手发|上手飘|跳飘|serve/i.test(s)) return { catId: 'serve', preset: 'av_shoulder_core' };
    if (/拦网|防守|防吊|防重扣|轮转|战术|补位|二次球|block|defense/i.test(s)) return { catId: 'block_tactics', preset: 'av_pre_warmup' };
    return { catId: 'footwork', preset: 'av_agility_footwork' };
  }

  function appendQuerySuffix(url, suffix) {
    const u = String(url || '').trim();
    const sfx = String(suffix || '').trim();
    if (!u || !sfx) return u;
    const clean = sfx.replace(/^[?&]+/, '');
    if (!clean) return u;
    return u + (u.indexOf('?') === -1 ? '?' : '&') + clean;
  }

  function resolveCloudStreamUrl(lesson, cloudMedia) {
    if (!lesson) return '';
    const cm = cloudMedia || {};
    const direct = String(lesson.streamUrl || '').trim();
    if (/^https?:\/\//i.test(direct)) {
      return appendQuerySuffix(direct, cm.querySuffix);
    }
    const base = String(cm.baseUrl || '').trim();
    if (cm.mode === 'none' || !/^https?:\/\//i.test(base)) return '';
    const rel = String(lesson.relativePath || lesson.videoFileName || '').trim().replace(/^\/+/, '');
    if (!rel) return '';
    const normBase = base.replace(/\/+$/, '') + '/';
    const encodedPath = rel.split('/').filter(Boolean).map(function (seg) { return encodeURIComponent(seg); }).join('/');
    return appendQuerySuffix(normBase + encodedPath, cm.querySuffix);
  }

  function getLessonPlaybackSource(lesson, av) {
    if (!lesson) return { kind: 'none', url: '', label: '未关联视频' };
    const m = videoMounts.get(lesson.id);
    if (m && m.url) {
      return { kind: m.source === 'idb' ? 'idb' : 'local', url: m.url, label: m.source === 'idb' ? '💾 本机离线库' : '📁 本机已挂载' };
    }
    if (uiMem.idbInventory.has(lesson.id)) {
      return { kind: 'idb', url: '', label: '💾 本机离线库' };
    }
    const cloudUrl = resolveCloudStreamUrl(lesson, av && av.cloudMedia);
    if (cloudUrl) {
      return { kind: 'cloud', url: cloudUrl, label: '☁️ 云端直链' };
    }
    return { kind: 'none', url: '', label: '未关联视频' };
  }

  function getEffectiveViewMode(av) {
    if (uiMem.viewMode === 'course' || uiMem.viewMode === 'standard' || uiMem.viewMode === 'all') return uiMem.viewMode;
    const hasCourse = ((av && av.lessons) || []).some(function (l) { return l.source === 'course'; });
    return hasCourse ? 'course' : 'standard';
  }

  function getVisibleLessons(av, viewModeOverride, sortModeOverride) {
    const mode = viewModeOverride || getEffectiveViewMode(av);
    const sortMode = sortModeOverride || (av && av.cloudMedia && av.cloudMedia.sortMode) || 'filename_num';
    const filtered = ((av && av.lessons) || []).filter(function (l) {
      if (mode === 'course') return l.source === 'course';
      if (mode === 'standard') return l.source !== 'course';
      return true;
    });
    if (sortMode === 'progression') return filtered.sort(compareByProgression);
    if (sortMode === 'manual') {
      return filtered.sort(function (a, b) {
        const diff = (Number(a.order) || 0) - (Number(b.order) || 0);
        return diff !== 0 ? diff : naturalCompare(a.title, b.title);
      });
    }
    return filtered.sort(compareByFilenameSeq);
  }

  function getFilteredLessons(av, viewModeOverride, sortModeOverride) {
    const q = String(uiMem.searchQuery || '').trim().toLowerCase();
    return getVisibleLessons(av, viewModeOverride, sortModeOverride).filter(function (l) {
      if (uiMem.catFilter !== 'all' && l.categoryId !== uiMem.catFilter) return false;
      if (uiMem.masteryFilter !== 'all' && String(Number(l.mastery) || 0) !== String(uiMem.masteryFilter)) return false;
      if (uiMem.onlyUnmastered && (Number(l.mastery) || 0) >= 3) return false;
      if (uiMem.onlyPlayable && getLessonPlaybackSource(l, av).kind === 'none') return false;
      if (q) {
        const hay = [l.title, l.videoFileName, l.relativePath, l.summary, (l.keyPoints || []).join(' ')].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function getAdjacentLessonId(av, currentId, dir, viewModeOverride, useActiveFilters) {
    const list = useActiveFilters ? getFilteredLessons(av, viewModeOverride) : getVisibleLessons(av, viewModeOverride);
    const idx = list.findIndex(function (l) { return l.id === currentId; });
    if (idx === -1) return list[0] ? list[0].id : '';
    const nextIdx = idx + (Number(dir) || 0);
    return (nextIdx >= 0 && nextIdx < list.length) ? list[nextIdx].id : '';
  }

  function computeSyncedRefTime(selfTime, offsetSec) {
    return Math.max(0, round1((Number(selfTime) || 0) - (Number(offsetSec) || 0)));
  }

  function matchBestStandardRef(activeLesson, allLessons) {
    if (!activeLesson || activeLesson.source !== 'course') return null;
    const cands = (allLessons || []).filter(function (l) { return l.source !== 'course' && l.categoryId === activeLesson.categoryId; });
    if (!cands.length) return null;
    const hay = normalizeName((activeLesson.title || '') + (activeLesson.videoFileName || ''));
    let best = cands[0];
    let bestScore = -1;
    cands.forEach(function (c) {
      const target = normalizeName((c.title || '') + (c.summary || ''));
      let score = 0;
      for (let i = 0; i < target.length - 1; i++) {
        const bg = target.slice(i, i + 2);
        if (hay.indexOf(bg) !== -1) score += 1;
      }
      if (score > bestScore) { bestScore = score; best = c; }
    });
    return best;
  }

  function finalizePendingUndo() {
    if (undoTimer) {
      clearTimeout(undoTimer);
      undoTimer = null;
    }
    const u = uiMem.undoDelete;
    if (!u) return;
    uiMem.undoDelete = null;
    if (u.lesson && compareRefMount && compareRefMount.sharedFromLesson && compareRefMount.lessonId === u.lesson.id) {
      compareRefMount = null;
    }
    if (u.mount && u.mount.url) safeRevokeObjectUrl(u.mount.url);
    if (u.wasIdb && u.lesson && u.lesson.id) idbDelete('videos', u.lesson.id).catch(function () {});
  }

  function loadLessonIntoCompareRef(lessonId, ctx) {
    const av = ensureAvState(ctx.appState);
    const lesson = av.lessons.find(function (l) { return l.id === lessonId; });
    if (!lesson) return false;
    const autoMode = function (catId) {
      if (catId === 'spike') return 'spike_landing';
      if (catId === 'bump') return 'bump_stance';
      if (catId === 'set') return 'set_posture';
      if (catId === 'serve') return 'serve_transfer';
      return 'bump_stance';
    };
    const clearOldRef = function () {
      if (compareRefMount && compareRefMount.url && !compareRefMount.sharedFromLesson) {
        safeRevokeObjectUrl(compareRefMount.url);
      }
    };
    const m = videoMounts.get(lesson.id);
    if (m && m.url) {
      clearOldRef();
      compareRefMount = { url: m.url, name: lesson.title, lessonId: lesson.id, sharedFromLesson: true };
    } else if (uiMem.idbInventory.has(lesson.id)) {
      idbGet('videos', lesson.id).then(function (rec) {
        if (rec && rec.blob) {
          let mounted = videoMounts.get(lesson.id);
          if (!mounted || !mounted.url) {
            const url = safeCreateObjectUrl(rec.blob);
            mounted = { url: url, name: rec.name || lesson.videoFileName, size: rec.size || 0, file: rec.blob, source: 'idb' };
            videoMounts.set(lesson.id, mounted);
          }
          clearOldRef();
          compareRefMount = { url: mounted.url, name: lesson.title, lessonId: lesson.id, sharedFromLesson: true };
          if (ctx.renderApp) ctx.renderApp();
        }
      }).catch(function () {});
      if (ctx.showToast) ctx.showToast('正在从本机离线库加载参考视频：' + lesson.title);
    } else {
      const cloudUrl = resolveCloudStreamUrl(lesson, av.cloudMedia);
      if (cloudUrl) {
        clearOldRef();
        compareRefMount = { url: cloudUrl, name: lesson.title, lessonId: lesson.id, sharedFromLesson: true };
      } else {
        if (ctx.showToast) ctx.showToast('该课程尚未挂载本地或云端视频，请先挂载后再发起对比');
        return false;
      }
    }
    uiMem.cmpMode = autoMode(lesson.categoryId);
    uiMem.cmpSyncOffsetSec = 0;
    uiMem.cmpLoopA = null;
    uiMem.cmpLoopB = null;
    if (!ctx.uiState) ctx.uiState = {};
    ctx.uiState.avSubTab = 'compare';
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast('已将「' + lesson.title + '」载入对比参考屏');
    return true;
  }

  function parseBulkMediaList(rawText) {
    const lines = String(rawText || '').split(/\r?\n/);
    const out = [];
    let pendingTitle = '';
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (/^#EXTINF/i.test(line)) {
        const comma = line.indexOf(',');
        pendingTitle = comma >= 0 ? line.slice(comma + 1).trim() : '';
        continue;
      }
      if (line.charAt(0) === '#') continue;
      const sepMatch = line.match(/^([^|\t]+?)\s*[|\t]\s*(https?:\/\/\S+)$/i);
      if (sepMatch) {
        const t = sepMatch[1].trim();
        const u = sepMatch[2].trim();
        let fn = t;
        try { fn = decodeURIComponent(u.split('?')[0].split('/').pop() || t); } catch (e) {}
        out.push({ title: t, streamUrl: u, videoFileName: fn });
        pendingTitle = '';
        continue;
      }
      if (/^https?:\/\//i.test(line)) {
        const baseName = line.split('?')[0].split('/').pop() || ('video_' + (out.length + 1) + '.mp4');
        let decoded = baseName;
        try { decoded = decodeURIComponent(baseName); } catch (e) {}
        const cleanTitle = pendingTitle || decoded.replace(/\.(mp4|webm|mov|m4v|mkv|m3u8)$/i, '').trim() || ('第' + (out.length + 1) + '集');
        out.push({ title: cleanTitle, streamUrl: line, videoFileName: decoded });
        pendingTitle = '';
      }
    }
    return out;
  }

  function importBulkCloudUrls(rawText, ctx) {
    if (!ctx || !ctx.appState) return { created: 0, updated: 0 };
    const entries = parseBulkMediaList(rawText);
    if (!entries.length) {
      if (ctx.showToast) ctx.showToast('未识别到有效的 http(s) 视频链接（支持 M3U、标题|链接 或每行一条直链）');
      return { created: 0, updated: 0 };
    }
    const av = touchAv(ctx.appState);
    let created = 0, updated = 0;
    const maxOrder = av.lessons.reduce(function (mx, l) { return Math.max(mx, Number(l.order) || 0); }, 0);
    let nextOrder = maxOrder + 1;
    let firstId = '';
    entries.forEach(function (item) {
      const normUrl = item.streamUrl.trim();
      const normTitle = normalizeName(item.title);
      const existing = av.lessons.find(function (l) {
        return l.source === 'course' && (l.streamUrl === normUrl || (normTitle && normalizeName(l.title) === normTitle));
      });
      if (existing) {
        existing.streamUrl = normUrl;
        if (!existing.videoFileName) existing.videoFileName = item.videoFileName;
        existing.updatedAt = Date.now();
        updated += 1;
        if (!firstId) firstId = existing.id;
      } else {
        const inf = inferCategoryFromName(item.title + ' ' + item.videoFileName);
        const nl = {
          id: genId('avc'),
          source: 'course',
          categoryId: inf.catId,
          order: nextOrder++,
          title: item.title,
          summary: '来自跨端云直链/M3U 课表，手机与电脑均可直接流式播放。',
          keyPoints: ['结合视频慢放拆解核心动作与发力链', '可随时记录时间戳笔记，双端自动同步'],
          commonErrors: ['注意对照本板块标准技术要点避免错误定型'],
          linkedPresetId: inf.preset,
          mastery: 0,
          videoFileName: item.videoFileName,
          relativePath: '',
          streamUrl: normUrl,
          lastPosSec: 0,
          durationSec: 0,
          cachedInIdb: false,
          notes: [],
          abLoop: { a: null, b: null },
          lastPracticedDate: '',
          updatedAt: Date.now()
        };
        av.lessons.push(nl);
        created += 1;
        if (!firstId) firstId = nl.id;
      }
    });
    const sortFn = (av.cloudMedia && av.cloudMedia.sortMode === 'progression') ? compareByProgression : compareByFilenameSeq;
    const orderedCourse = av.lessons.filter(function (l) { return l.source === 'course'; }).sort(sortFn);
    orderedCourse.forEach(function (l, i) { l.order = i + 1; });
    if (av.cloudMedia.mode === 'none') {
      av.cloudMedia.mode = 'base_url';
      av.cloudMedia.updatedAt = Date.now();
    }
    const curInCourse = av.lessons.some(function (l) { return l.id === uiMem.selectedLessonId && l.source === 'course'; });
    uiMem.viewMode = 'course';
    if (entries.length === 1 && firstId) uiMem.selectedLessonId = firstId;
    else if (!curInCourse && orderedCourse[0]) uiMem.selectedLessonId = orderedCourse[0].id;
    else if (!curInCourse && firstId) uiMem.selectedLessonId = firstId;
    uiMem.bulkUrlsDraft = '';
    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast('已导入云端课程：新建 ' + created + ' 集，更新 ' + updated + ' 集（双端同步）');
    return { created: created, updated: updated };
  }

  function safeCreateObjectUrl(blob) {
    try {
      if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        return URL.createObjectURL(blob);
      }
    } catch (e) {}
    return '';
  }

  function safeRevokeObjectUrl(url) {
    try {
      if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
    } catch (e) {}
  }

  // ==================================================================
  // Local Video Batch Import / Matching
  // ==================================================================
  function normalizeName(s) {
    return String(s || '').toLowerCase().replace(/\.(mp4|webm|mov|m4v|mkv)$/i, '').replace(/[\s_\-·()（）]+/g, '');
  }

  function matchFilenameToLesson(fileName, lessons) {
    const cleanF = normalizeName(fileName);
    if (!cleanF) return null;
    // Exact normalized match first
    for (let i = 0; i < lessons.length; i++) {
      if (lessons[i].videoFileName && normalizeName(lessons[i].videoFileName) === cleanF) return lessons[i];
      if (normalizeName(lessons[i].title) === cleanF) return lessons[i];
    }
    // Keyword / substring score match
    let best = null;
    let bestScore = 0;
    const kwMap = [
      ['footwork', /准备|站位|步法|并步|滑步|交叉步|启动|垫步|移动/],
      ['bump', /垫球|一传|飘球|追身|卸力|接发/],
      ['set', /传球|二传|上手|背传|调整传|指尖/],
      ['serve', /发球|下手发|上手飘|跳飘|找人|发球节奏/],
      ['spike', /扣球|助跑|起跳|鞭打|挥臂|落地|轻吊|抹手|打手/],
      ['block_tactics', /拦网|防守|防吊|防重扣|轮转|战术|补位|二次球|站位/]
    ];
    for (let i = 0; i < lessons.length; i++) {
      const l = lessons[i];
      const cleanT = normalizeName(l.title);
      let score = 0;
      if (cleanF.indexOf(cleanT.slice(0, 4)) !== -1 || cleanT.indexOf(cleanF.slice(0, 4)) !== -1) score += 3;
      const chars = cleanT.slice(0, 8);
      for (let c = 0; c < chars.length - 1; c++) {
        const bg = chars.slice(c, c + 2);
        if (cleanF.indexOf(bg) !== -1) score += 1.5;
      }
      if (score > bestScore && score >= 3) {
        bestScore = score;
        best = l;
      }
    }
    if (best) return best;
    // Return hint category if unmatched
    for (let k = 0; k < kwMap.length; k++) {
      if (kwMap[k][1].test(fileName)) return { __suggestedCat: kwMap[k][0] };
    }
    return null;
  }

  function importLocalVideoFiles(fileList, ctx, opts) {
    const av = touchAv(ctx.appState);
    const mode = (opts && opts.mode) ? opts.mode : 'match_standard';
    const rawFiles = Array.prototype.slice.call(fileList || []).filter(function (f) {
      return f && (f.name || f.type);
    });
    if (!rawFiles.length) return { matched: 0, created: 0 };
    rawFiles.sort(function (a, b) {
      return compareByFilenameSeq(a._relPath || a.webkitRelativePath || a.name, b._relPath || b.webkitRelativePath || b.name);
    });
    let matched = 0;
    let created = 0;
    let firstTargetId = '';
    const maxCourseOrder = av.lessons.filter(function (l) { return l.source === 'course'; })
      .reduce(function (mx, l) { return Math.max(mx, Number(l.order) || 0); }, 0);
    let nextOrder = mode === 'course' ? (maxCourseOrder + 1) : (av.lessons.length + 1);

    rawFiles.forEach(function (file, idx) {
      const fname = String(file.name || 'video.mp4');
      const relPath = String(file._relPath || file.webkitRelativePath || fname);
      let target = null;
      if (mode === 'course') {
        const normRel = normalizeName(relPath);
        const normF = normalizeName(fname);
        target = av.lessons.find(function (l) {
          if (l.source !== 'course') return false;
          if (l.relativePath && normalizeName(l.relativePath) === normRel) return true;
          if (l.videoFileName && normalizeName(l.videoFileName) === normF) return true;
          return false;
        }) || null;
        if (target) {
          matched += 1;
        } else {
          const inf = inferCategoryFromName(relPath);
          const cleanTitle = fname.replace(/\.(mp4|webm|mov|m4v|mkv)$/i, '').trim() || ('第' + (idx + 1) + '集');
          target = {
            id: genId('avc'),
            source: 'course',
            categoryId: inf.catId,
            order: nextOrder++,
            title: cleanTitle,
            summary: '原课程导入章节：支持连播、断点续播、A-B 循环与笔记同步。',
            keyPoints: ['结合视频慢放拆解准备姿势与发力顺序', '标注 1–2 个易错瞬间并反复 A-B 循环'],
            commonErrors: ['盲目追求发力速度忽略动作框架稳定'],
            linkedPresetId: inf.preset,
            mastery: 0,
            videoFileName: fname,
            relativePath: relPath,
            streamUrl: '',
            lastPosSec: 0,
            durationSec: 0,
            cachedInIdb: false,
            notes: [],
            abLoop: { a: null, b: null },
            lastPracticedDate: '',
            updatedAt: Date.now()
          };
          av.lessons.push(target);
          created += 1;
        }
        target.relativePath = relPath;
      } else {
        const hit = matchFilenameToLesson(fname, av.lessons);
        if (hit && hit.id) {
          target = hit;
          matched += 1;
        } else {
          const catId = (hit && hit.__suggestedCat) || (uiMem.catFilter !== 'all' ? uiMem.catFilter : 'footwork');
          const cleanTitle = fname.replace(/\.(mp4|webm|mov|m4v|mkv)$/i, '').trim() || '自定义气排球视频';
          target = {
            id: genId('avl'),
            source: 'course',
            categoryId: catId,
            order: nextOrder++,
            title: cleanTitle,
            summary: '由本地教学视频导入自动创建，可编辑要点与时间戳笔记。',
            keyPoints: ['结合视频慢放拆解准备姿势与发力顺序', '标注 1–2 个最易出错的动作瞬间并反复 A-B 循环'],
            commonErrors: ['盲目追求发力速度忽略动作框架稳定'],
            linkedPresetId: catId === 'spike' ? 'av_jump_knee' : (catId === 'set' || catId === 'serve' ? 'av_shoulder_core' : 'av_agility_footwork'),
            mastery: 0,
            videoFileName: fname,
            relativePath: relPath,
            streamUrl: '',
            lastPosSec: 0,
            durationSec: 0,
            cachedInIdb: false,
            notes: [],
            abLoop: { a: null, b: null },
            lastPracticedDate: '',
            updatedAt: Date.now()
          };
          av.lessons.push(target);
          created += 1;
        }
      }
      target.videoFileName = fname;
      target.updatedAt = Date.now();
      const prev = videoMounts.get(target.id);
      if (prev && prev.url && prev.source !== 'idb') safeRevokeObjectUrl(prev.url);
      const nextUrl = safeCreateObjectUrl(file);
      videoMounts.set(target.id, {
        url: nextUrl,
        name: fname,
        size: Number(file.size) || 0,
        file: file,
        source: (opts && opts.sourceTag) || 'file'
      });
      if (compareRefMount && compareRefMount.sharedFromLesson && compareRefMount.lessonId === target.id) {
        compareRefMount = { url: nextUrl, name: target.title, lessonId: target.id, sharedFromLesson: true };
      }
      if (!firstTargetId) firstTargetId = target.id;
    });
    if (mode === 'course') {
      const sortFn = (av.cloudMedia && av.cloudMedia.sortMode === 'progression') ? compareByProgression : compareByFilenameSeq;
      const orderedCourse = av.lessons.filter(function (l) { return l.source === 'course'; }).sort(sortFn);
      orderedCourse.forEach(function (l, i) { l.order = i + 1; });
      if (orderedCourse[0]) firstTargetId = orderedCourse[0].id;
    }
    if (mode === 'course' && firstTargetId) {
      uiMem.viewMode = 'course';
      const curInCourse = av.lessons.some(function (l) { return l.id === uiMem.selectedLessonId && l.source === 'course'; });
      if (!curInCourse || rawFiles.length === 1) uiMem.selectedLessonId = firstTargetId;
    } else if (rawFiles.length === 1 && firstTargetId) {
      uiMem.selectedLessonId = firstTargetId;
    }
    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast('已导入本地视频：关联/更新 ' + matched + ' 集，新建 ' + created + ' 集' + (mode === 'course' ? '（已切至整套原课程连播视图）' : ''));
    return { matched: matched, created: created };
  }

  async function scanDirectoryHandleRecursive(dirHandle, prefix) {
    const out = [];
    for await (const entry of dirHandle.values()) {
      const rel = prefix ? (prefix + '/' + entry.name) : entry.name;
      if (entry.kind === 'directory') {
        const sub = await scanDirectoryHandleRecursive(entry, rel);
        for (let i = 0; i < sub.length; i++) out.push(sub[i]);
      } else if (entry.kind === 'file' && /\.(mp4|webm|mov|m4v|mkv)$/i.test(entry.name)) {
        const file = await entry.getFile();
        try { file._relPath = rel; } catch (e) {}
        out.push({ file: file, relPath: rel });
      }
    }
    out.sort(function (a, b) { return naturalCompare(a.relPath, b.relPath); });
    return out;
  }

  async function pickLocalVideoDirectory(ctx) {
    if (typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function') {
      try {
        const dirHandle = await window.showDirectoryPicker({ mode: 'read' });
        cachedDirHandle = dirHandle;
        uiMem.savedDirName = dirHandle.name || '已授权目录';
        try { await idbPut('handles', 'av_course_dir', dirHandle); } catch (e) {}
        const scanned = await scanDirectoryHandleRecursive(dirHandle, '');
        if (scanned.length) {
          const files = scanned.map(function (s) { s.file._relPath = s.relPath; return s.file; });
          importLocalVideoFiles(files, ctx, { mode: uiMem.importMode || 'course', sourceTag: 'dir' });
          return true;
        }
        if (ctx.showToast) ctx.showToast('所选文件夹（含子目录）未发现 MP4/WebM/MOV 视频文件');
        return false;
      } catch (e) {
        if (e && e.name === 'AbortError') return false;
      }
    }
    const inputEl = typeof document !== 'undefined' ? document.getElementById('av-batch-file-input') : null;
    if (inputEl && typeof inputEl.click === 'function') {
      inputEl.click();
      return true;
    }
    if (ctx.showToast) ctx.showToast('请点击文件选择按钮导入本地气排球视频');
    return false;
  }

  async function restoreSavedDirectory(ctx) {
    try {
      const handle = cachedDirHandle || await idbGet('handles', 'av_course_dir');
      if (!handle) {
        uiMem.savedDirName = '';
        if (ctx.showToast) ctx.showToast('未找到已记住的电脑目录，请重新点击导入');
        if (ctx.renderApp) ctx.renderApp();
        return false;
      }
      if (typeof handle.requestPermission === 'function') {
        const perm = await handle.requestPermission({ mode: 'read' });
        if (perm !== 'granted') {
          if (ctx.showToast) ctx.showToast('目录读取权限未授予');
          return false;
        }
      }
      cachedDirHandle = handle;
      const scanned = await scanDirectoryHandleRecursive(handle, '');
      if (!scanned.length) {
        if (ctx.showToast) ctx.showToast('目录内未发现视频文件');
        return false;
      }
      const files = scanned.map(function (s) { s.file._relPath = s.relPath; return s.file; });
      importLocalVideoFiles(files, ctx, { mode: uiMem.importMode || 'course', sourceTag: 'dir' });
      return true;
    } catch (e) {
      if (ctx.showToast) ctx.showToast('恢复目录失败：' + ((e && e.message) || '请重新选目录'));
      return false;
    }
  }

  async function refreshStorageEstimate() {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage) {
        const est = typeof navigator.storage.estimate === 'function' ? await navigator.storage.estimate() : null;
        const per = typeof navigator.storage.persisted === 'function' ? await navigator.storage.persisted() : false;
        uiMem.storageQuota = {
          usedBytes: Number(est && est.usage) || 0,
          quotaBytes: Number(est && est.quota) || 0,
          persisted: Boolean(per),
          checked: true
        };
      }
    } catch (e) {}
  }

  async function refreshIdbInventory(ctx) {
    uiMem.idbScanned = true;
    try {
      uiMem.idbInventory = await idbListVideoMeta();
    } catch (e) {
      uiMem.idbInventory = new Map();
    }
    if (!uiMem.dirChecked) {
      uiMem.dirChecked = true;
      try {
        const h = cachedDirHandle || await idbGet('handles', 'av_course_dir');
        if (h && h.name) uiMem.savedDirName = h.name;
      } catch (e) {}
    }
    await refreshStorageEstimate();
    if (ctx && ctx.renderApp && ctx.uiState && ctx.uiState.activeTab === 'air_volleyball') {
      ctx.renderApp();
    }
  }

  async function cacheLessonBlob(lesson, av) {
    const m = videoMounts.get(lesson.id);
    if (m && m.file) {
      const sz = Number(m.size) || Number(m.file.size) || 0;
      if (sz > IDB_MAX_BYTES) throw new Error('单集超过 1GB 浏览器缓存安全阈值');
      await idbPut('videos', lesson.id, { blob: m.file, name: m.name, size: sz, savedAt: Date.now() });
      uiMem.idbInventory.set(lesson.id, { size: sz, name: m.name, savedAt: Date.now() });
      return sz;
    }
    const cloudUrl = resolveCloudStreamUrl(lesson, av && av.cloudMedia);
    if (cloudUrl) {
      const headers = {};
      const auth = getLocalMediaAuth();
      if (av && av.cloudMedia && av.cloudMedia.mode === 'webdav' && (auth.user || auth.pass) && typeof btoa === 'function') {
        headers.Authorization = 'Basic ' + btoa(unescape(encodeURIComponent(auth.user + ':' + auth.pass)));
      }
      const resp = await fetch(cloudUrl, { headers: headers });
      if (!resp.ok) throw new Error('云端下载失败 HTTP ' + resp.status);
      const blob = await resp.blob();
      if (blob.size > IDB_MAX_BYTES) throw new Error('单集超过 1GB 浏览器缓存安全阈值');
      await idbPut('videos', lesson.id, { blob: blob, name: lesson.videoFileName || lesson.title, size: blob.size, savedAt: Date.now() });
      uiMem.idbInventory.set(lesson.id, { size: blob.size, name: lesson.videoFileName || lesson.title, savedAt: Date.now() });
      return blob.size;
    }
    throw new Error('请先挂载本地视频或配置云端直链');
  }

  async function toggleLessonIdbCache(lessonId, ctx) {
    const av = ensureAvState(ctx.appState);
    const lesson = av.lessons.find(function (l) { return l.id === lessonId; });
    if (!lesson) return false;
    if (uiMem.idbInventory.has(lessonId)) {
      try { await idbDelete('videos', lessonId); } catch (e) {}
      uiMem.idbInventory.delete(lessonId);
      const m = videoMounts.get(lessonId);
      if (m && m.source === 'idb') {
        if (compareRefMount && compareRefMount.sharedFromLesson && compareRefMount.lessonId === lessonId) compareRefMount = null;
        safeRevokeObjectUrl(m.url);
        videoMounts.delete(lessonId);
      }
      lesson.cachedInIdb = false;
      lesson.updatedAt = Date.now();
      await refreshStorageEstimate();
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('已从本机离线库移除（云直链与笔记不受影响）');
      return true;
    }
    try {
      const sz = await cacheLessonBlob(lesson, av);
      lesson.cachedInIdb = true;
      lesson.updatedAt = Date.now();
      await refreshStorageEstimate();
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('已写入本机离线库（' + fmtBytes(sz) + '），下次打开免重选秒播！');
      return true;
    } catch (e) {
      const isQuota = e && (e.name === 'QuotaExceededError' || /quota|空间/i.test(String(e.message || '')));
      if (ctx.showToast) ctx.showToast(isQuota ? '浏览器离线空间不足，请先清理部分已缓存剧集或改用云直链播放' : ('离线缓存失败：' + ((e && e.message) || '未知错误')));
      return false;
    }
  }

  async function batchCacheAllToIdb(ctx) {
    if (uiMem.batchCache.running) return false;
    const av = ensureAvState(ctx.appState);
    const list = getVisibleLessons(av).filter(function (l) {
      if (uiMem.idbInventory.has(l.id)) return false;
      return videoMounts.has(l.id) || Boolean(resolveCloudStreamUrl(l, av.cloudMedia));
    });
    if (!list.length) {
      if (ctx.showToast) ctx.showToast('当前列表没有可批量缓存的新视频（已全部缓存，或尚未挂载/配置云直链）');
      return false;
    }
    uiMem.batchCache = { running: true, cancel: false, done: 0, total: list.length, bytes: 0, currentTitle: '' };
    if (ctx.renderApp) ctx.renderApp();
    let okCnt = 0;
    for (let i = 0; i < list.length; i++) {
      if (uiMem.batchCache.cancel) break;
      const l = list[i];
      uiMem.batchCache.currentTitle = l.title;
      if (ctx.renderApp) ctx.renderApp();
      try {
        const sz = await cacheLessonBlob(l, av);
        uiMem.batchCache.bytes += sz;
        l.cachedInIdb = true;
        okCnt += 1;
      } catch (e) {
        const isQuota = e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message || '')));
        if (isQuota) {
          if (ctx.showToast) ctx.showToast('空间已达上限，已缓存 ' + okCnt + ' 集（剩余集数请改用云端直链观看）');
          break;
        }
      }
      uiMem.batchCache.done = i + 1;
    }
    const totalBytes = uiMem.batchCache.bytes;
    uiMem.batchCache.running = false;
    uiMem.batchCache.currentTitle = '';
    await refreshStorageEstimate();
    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast('批量离线完成：成功 ' + okCnt + '/' + list.length + ' 集（共 ' + fmtBytes(totalBytes) + '）');
    return true;
  }

  async function clearAllIdbVideos(ctx) {
    try { await idbClear('videos'); } catch (e) {}
    uiMem.idbInventory.clear();
    Array.from(videoMounts.entries()).forEach(function (pair) {
      if (pair[1] && pair[1].source === 'idb') {
        safeRevokeObjectUrl(pair[1].url);
        videoMounts.delete(pair[0]);
      }
    });
    await refreshStorageEstimate();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast('已清空本机离线视频缓存，课表、笔记与进度均已保留！');
    return true;
  }

  function exportCourseM3u(ctx) {
    const av = ensureAvState(ctx.appState);
    const lines = ['#EXTM3U'];
    getVisibleLessons(av, 'all').forEach(function (l) {
      const url = resolveCloudStreamUrl(l, av.cloudMedia);
      if (url) {
        lines.push('#EXTINF:-1,' + String(l.title || '').replace(/[\r\n]+/g, ' '));
        lines.push(url);
      }
    });
    if (lines.length <= 1) {
      if (ctx.showToast) ctx.showToast('当前没有包含云端直链的剧集可导出 M3U');
      return false;
    }
    const fname = 'fitcraft-air-volleyball-playlist-' + getTodayStr(ctx) + '.m3u';
    if (ctx.downloadTextFile) ctx.downloadTextFile(fname, '\uFEFF' + lines.join('\n'), 'audio/x-mpegurl;charset=utf-8;');
    if (ctx.showToast) ctx.showToast('已导出播放清单：' + fname);
    return true;
  }

  async function testCloudStreamUrl(ctx) {
    const av = ensureAvState(ctx.appState);
    const first = getVisibleLessons(av).find(function (l) { return Boolean(resolveCloudStreamUrl(l, av.cloudMedia)); });
    const url = first ? resolveCloudStreamUrl(first, av.cloudMedia) : (av.cloudMedia.baseUrl || '');
    if (!url) {
      uiMem.cloudTestStatus = '请先填写云端根目录 URL 或导入至少一条直链';
      if (ctx.renderApp) ctx.renderApp();
      return false;
    }
    uiMem.cloudTestStatus = '正在探测连通性…';
    if (ctx.renderApp) ctx.renderApp();
    try {
      const res = await fetch(url, { method: 'HEAD' });
      uiMem.cloudTestStatus = res.ok ? ('✅ 连接成功（HTTP ' + res.status + '），可直接跨端播放！') : ('⚠️ 响应 HTTP ' + res.status + '（若为跨域限制，直接点播放仍可能正常）');
    } catch (e) {
      uiMem.cloudTestStatus = '⚠️ 浏览器 HEAD 探测受跨域/认证限制；可直接点开剧集试播或检查 CORS 设置';
    }
    if (ctx.renderApp) ctx.renderApp();
    return true;
  }

  // ==================================================================
  // Dual-Track 3+2+2 Plan, Presets & Pre-Match 24h Smart Warning
  // ==================================================================
  function sanitizeMatchWeekdays(fixedWeekdays) {
    if (!Array.isArray(fixedWeekdays) || !fixedWeekdays.length) return [3, 6];
    const seen = Object.create(null);
    const clean = [];
    fixedWeekdays.forEach(function (v) {
      const n = Number(v);
      if (Number.isInteger(n) && n >= 0 && n <= 6 && !seen[n]) {
        seen[n] = true;
        clean.push(n);
      }
    });
    clean.sort(function (a, b) { return a - b; });
    return clean.length ? clean : [3, 6];
  }

  function buildDualTrackPlanObj(fixedWeekdays) {
    const matchDays = sanitizeMatchWeekdays(fixedWeekdays);
    const mkDay = function (idx, title, isRest, warmup, cardioTip, stretch, exList) {
      return {
        dayName: WEEKDAY_NAMES[idx],
        title: title,
        isRest: isRest,
        warmup: warmup,
        cardioTip: cardioTip,
        stretch: stretch,
        exercises: exList
      };
    };
    const LEG_EX = [
      { exerciseId: 'goblet_squat', sets: 4, reps: '8', rpe: 8, note: '足三点抓地，严控膝内扣' },
      { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '10', rpe: 8, note: '单腿臀中肌稳膝防小腿外翻' },
      { exerciseId: 'db_romanian_deadlift', sets: 3, reps: '10', rpe: 7.5, note: '强化腘绳肌落地减速' },
      { exerciseId: 'standing_calf_raise', sets: 4, reps: '15', rpe: 8, note: '大脚趾球垂直发力' },
      { exerciseId: 'glute_bridge', sets: 3, reps: '12', rpe: 7.5, note: '臀大肌驱动不顶腰' }
    ];
    const UPPER_EX = [
      { exerciseId: 'dumbbell_bench_press', sets: 3, reps: '10', rpe: 8, note: '沉肩收肘45°护肩前侧' },
      { exerciseId: 'lat_pulldown', sets: 4, reps: '10', rpe: 8, note: '先沉肩再拉肘贴肋' },
      { exerciseId: 'face_pull', sets: 4, reps: '15', rpe: 7.5, note: '肩外旋强化冈下肌与后束' },
      { exerciseId: 'scapular_push_up', sets: 3, reps: '12', rpe: 7, note: '激活前锯肌稳肩胛' },
      { exerciseId: 'single_arm_db_row', sets: 3, reps: '12', rpe: 8, note: '单侧抗旋平衡左右背力' }
    ];
    const CORE_EX = [
      { exerciseId: 'reverse_lunge', sets: 3, reps: '10', rpe: 7.5, note: '低重心防守撤步模拟' },
      { exerciseId: 'single_leg_rdl', sets: 3, reps: '8', rpe: 7.5, note: '单脚足弓与骨盆稳定' },
      { exerciseId: 'neutral_grip_pulldown', sets: 3, reps: '12', rpe: 7.5, note: '轻负荷护肩拉背' },
      { exerciseId: 'dead_bug', sets: 3, reps: '10', rpe: 7, note: '抗伸展核心锁住腰椎' },
      { exerciseId: 'ab_wheel_rollout', sets: 3, reps: '8', rpe: 7.5, note: '扣球拉弓核心传导基础' },
      { exerciseId: 'plank_hold', sets: 3, reps: '45', rpe: 7.5, note: '均匀呼吸保持全身刚性' }
    ];
    const matchNames = matchDays.map(function (i) { return WEEKDAY_NAMES[i]; }).join('/');
    if (matchDays.join(',') === '3,6') {
      return {
        id: DUAL_PLAN_ID,
        name: '🏐 气排球双轨专项（3力量+2气排球+2恢复）',
        subtitle: '力量强化弹跳护膝与肩袖核心，重练腿日与气排球日错开 24–48 小时',
        isCustom: true,
        equipLabel: '气排球双轨 · 健身房/居家哑铃',
        rationale: '围绕 5 人制业余全能进阶设计：周一强化下肢落地护膝与弹跳刚性，周三补强肩袖外旋与挥臂推拉平衡，周五练核心抗旋与轻负荷步法协调；周四与周日专注气排球实战与技术课，周二/周六恢复。',
        progressionRule: '先保落地膝对准二三脚趾与肩袖无痛，再逐步加重；赛前24小时自动提示轻负荷神经激活。',
        cardioStrategy: '每周 2 次气排球实战/练球自动计入球类消耗与恢复度衰减。',
        match: { goals: ['std_cut', 'recomp', 'lean_bulk', 'fast_bulk'], levels: ['beginner', 'intermediate', 'advanced'], days: [3], equip: ['gym', 'gym_machine', 'gym_free', 'dumbbell', 'home_no_eq'] },
        days: [
          mkDay(0, '下肢力量与落地护膝', false, '髋踝动态激活 + 臀中肌激活 8 分钟', '练后放松走 10 分钟', '小腿双层 + 股四头/髂腰肌静拉', LEG_EX),
          mkDay(1, '主动恢复 · 泡轴拉伸与技术慢看', true, '猫牛式与轻松走步 10 分钟', '看 1–2 节气排球视频记笔记', '全身泡沫轴滚压放松 10 分钟', []),
          mkDay(2, '上肢推拉与肩袖防伤', false, '肩袖外旋 + 弹力带肩胛唤醒 8 分钟', '练后慢跑/单车 10 分钟', '胸肌门框 + 背阔肌拉伸', UPPER_EX),
          mkDay(3, '🏐 气排球练球 / 约球日', true, '一键启动「场前 10 分钟激活热身」', '打球 60–90 分钟，完成后去「气排球→实战与统计」打卡', '一键启动「赛后 8 分钟防酸拉伸」', []),
          mkDay(4, '核心抗旋与轻负荷步法协调', false, '全身动态热身操 6 分钟', '低强度轻步法/对墙垫球 15 分钟', '小腿与肩后束轻拉伸', CORE_EX),
          mkDay(5, '赛前轻恢复 · 睡眠与补水', true, '轻松活动髋踝与肩绕环', '听 60 秒上场前语音提词', '小腿双层轻拉 2×30 秒', []),
          mkDay(6, '🏐 气排球约球 / 实战对抗日', true, '一键启动「场前 10 分钟激活热身」', '打球 60–120 分钟，记录手感雷达与高频失误', '一键启动「赛后 8 分钟防酸拉伸」', [])
        ]
      };
    }

    const matchSet = Object.create(null);
    matchDays.forEach(function (d) { matchSet[d] = true; });
    const distToNextMatch = function (d) {
      let best = 7;
      for (let i = 0; i < matchDays.length; i++) {
        const dist = (matchDays[i] - d + 7) % 7;
        if (dist > 0 && dist < best) best = dist;
      }
      return best;
    };
    const circDist = function (a, b) {
      const diff = (a - b + 7) % 7;
      return Math.min(diff, 7 - diff);
    };
    const avail = [];
    for (let i = 0; i < 7; i++) if (!matchSet[i]) avail.push(i);

    let legDay = -1, upperDay = -1, coreDay = -1;
    const remain = avail.slice();
    if (remain.length) {
      remain.sort(function (a, b) {
        const da = distToNextMatch(a), db = distToNextMatch(b);
        if (db !== da) return db - da;
        return a - b;
      });
      legDay = remain.shift();
    }
    if (remain.length) {
      remain.sort(function (a, b) {
        const aOk = distToNextMatch(a) >= 2 && circDist(a, legDay) >= 2 ? 2 : (circDist(a, legDay) >= 2 ? 1 : 0);
        const bOk = distToNextMatch(b) >= 2 && circDist(b, legDay) >= 2 ? 2 : (circDist(b, legDay) >= 2 ? 1 : 0);
        if (bOk !== aOk) return bOk - aOk;
        const da = distToNextMatch(a), db = distToNextMatch(b);
        if (db !== da) return db - da;
        return a - b;
      });
      upperDay = remain.shift();
    }
    if (remain.length) {
      remain.sort(function (a, b) {
        const aOk = circDist(a, legDay) >= 2 ? 1 : 0;
        const bOk = circDist(b, legDay) >= 2 ? 1 : 0;
        if (bOk !== aOk) return bOk - aOk;
        const da = distToNextMatch(a), db = distToNextMatch(b);
        if (db !== da) return db - da;
        return a - b;
      });
      coreDay = remain.shift();
    }

    const days = [];
    let strCnt = 0, restCnt = 0;
    for (let idx = 0; idx < 7; idx++) {
      if (matchSet[idx]) {
        days.push(mkDay(idx, '🏐 气排球练球 / 约球日', true, '一键启动「场前 10 分钟激活热身」', '打球 60–90 分钟，完成后去「气排球→实战与统计」打卡', '一键启动「赛后 8 分钟防酸拉伸」', []));
      } else if (idx === legDay) {
        strCnt += 1;
        days.push(mkDay(idx, '下肢力量与落地护膝', false, '髋踝动态激活 + 臀中肌激活 8 分钟', '练后放松走 10 分钟', '小腿双层 + 股四头/髂腰肌静拉', LEG_EX));
      } else if (idx === upperDay) {
        strCnt += 1;
        days.push(mkDay(idx, '上肢推拉与肩袖防伤', false, '肩袖外旋 + 弹力带肩胛唤醒 8 分钟', '练后慢跑/单车 10 分钟', '胸肌门框 + 背阔肌拉伸', UPPER_EX));
      } else if (idx === coreDay) {
        strCnt += 1;
        days.push(mkDay(idx, '核心抗旋与轻负荷步法协调', false, '全身动态热身操 6 分钟', '低强度轻步法/对墙垫球 15 分钟', '小腿与肩后束轻拉伸', CORE_EX));
      } else {
        restCnt += 1;
        const isPreMatch = Boolean(matchSet[(idx + 1) % 7]);
        days.push(isPreMatch
          ? mkDay(idx, '赛前轻恢复 · 睡眠与补水', true, '轻松活动髋踝与肩绕环', '听 60 秒上场前语音提词', '小腿双层轻拉 2×30 秒', [])
          : mkDay(idx, '主动恢复 · 泡轴拉伸与技术慢看', true, '猫牛式与轻松走步 10 分钟', '看 1–2 节气排球视频记笔记', '全身泡沫轴滚压放松 10 分钟', [])
        );
      }
    }
    const legStr = legDay >= 0 ? WEEKDAY_NAMES[legDay] : '无';
    const upStr = upperDay >= 0 ? WEEKDAY_NAMES[upperDay] : '无';
    const coreStr = coreDay >= 0 ? WEEKDAY_NAMES[coreDay] : '无';
    return {
      id: DUAL_PLAN_ID,
      name: '🏐 气排球双轨专项（' + strCnt + '力量+' + matchDays.length + '气排球+' + restCnt + '恢复）',
      subtitle: '已按你的打球日（' + matchNames + '）自动排布，下肢重训优先与比赛日错开 48h',
      isCustom: true,
      equipLabel: '气排球双轨 · 健身房/居家哑铃',
      rationale: '按你的每周固定气排球日（' + matchNames + '）动态排期：' + legStr + '下肢护膝弹跳、' + upStr + '肩袖推拉平衡、' + coreStr + '核心抗旋步法。',
      progressionRule: '先保落地膝对准二三脚趾与肩袖无痛，再逐步加重；赛前24小时自动提示轻负荷神经激活。',
      cardioStrategy: '每周 ' + matchDays.length + ' 次气排球实战/练球自动计入球类消耗与恢复度衰减。',
      match: { goals: ['std_cut', 'recomp', 'lean_bulk', 'fast_bulk'], levels: ['beginner', 'intermediate', 'advanced'], days: [Math.max(1, strCnt)], equip: ['gym', 'gym_machine', 'gym_free', 'dumbbell', 'home_no_eq'] },
      days: days
    };
  }

  function installDualTrackPlan(ctx) {
    if (!ctx || !ctx.appState) return false;
    const as = ctx.appState;
    const av = touchAv(as);
    const chosenDays = sanitizeMatchWeekdays(av.schedule.fixedWeekdays);
    av.schedule.fixedWeekdays = chosenDays;
    if (!Array.isArray(as.customPlans)) as.customPlans = [];
    const planObj = buildDualTrackPlanObj(chosenDays);
    const existIdx = as.customPlans.findIndex(function (p) { return p && p.id === DUAL_PLAN_ID; });
    if (existIdx >= 0) as.customPlans[existIdx] = planObj;
    else as.customPlans.push(planObj);
    if (as.planOverrides && as.planOverrides[DUAL_PLAN_ID]) delete as.planOverrides[DUAL_PLAN_ID];
    as.activePlanId = DUAL_PLAN_ID;
    if (ctx.uiState) {
      ctx.uiState.selectedPlanPreview = DUAL_PLAN_ID;
      ctx.uiState.selectedPlanDayIdx = 0;
    }
    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast('已按你的打球日（' + chosenDays.map(function (i) { return WEEKDAY_NAMES[i]; }).join('/') + '）启用「' + planObj.name + '」！');
    return true;
  }

  function buildWorkoutFromPreset(presetId, ctx) {
    const preset = AV_PRESETS[presetId];
    if (!preset || !ctx || !ctx.appState) return null;
    const exMap = ctx.EXERCISE_MAP || {};
    const wCtx = ctx.buildInsightsContext ? ctx.buildInsightsContext() : null;
    const exercises = preset.exercises.map(function (it) {
      const ex = exMap[it.exerciseId] || { id: it.exerciseId, equipment: 'bodyweight', defaultReps: it.reps };
      let recWt = 0;
      if (wCtx && ctx.INSIGHTS && typeof ctx.INSIGHTS.recommendExerciseWeight === 'function' && ex.muscle !== 'warmup' && ex.muscle !== 'stretch') {
        try {
          const r = ctx.INSIGHTS.recommendExerciseWeight(wCtx, it.exerciseId, Number(it.reps) || 10, it.rpe || 7.5, { preferHistory: true });
          recWt = Number(r && r.weight) || 0;
        } catch (e) {}
      } else if (ex.equipment === 'dumbbell') {
        recWt = 8;
      } else if (ex.equipment === 'cable' || ex.equipment === 'machine') {
        recWt = 20;
      }
      const sets = [];
      for (let i = 0; i < it.sets; i++) {
        sets.push({ weight: recWt, reps: Number(it.reps) || 10, rpe: it.rpe || 7.5, setType: 'working', done: false });
      }
      return {
        exerciseId: it.exerciseId,
        targetReps: String(it.reps),
        coachCue: it.note || '',
        recommendedWeight: recWt,
        weightBasis: '气排球专项模组 · ' + preset.badge,
        weightUnit: ex.equipment === 'bodyweight' ? '自重' : 'kg',
        weightSource: 'av_preset',
        weightModifiers: [],
        sets: sets
      };
    });
    return {
      id: genId('wav'),
      date: getTodayStr(ctx),
      title: '🏐 ' + preset.name,
      warmup: presetId === 'av_post_stretch' ? '已完成打球，直接进入温和静力拉伸' : '专注膝力线与肩袖沉肩预激活',
      stretch: presetId === 'av_pre_warmup' ? '打完球后记得补做 8 分钟赛后防酸拉伸' : '结束后补充水分与小腿/肩前轻拉',
      startedAt: Date.now(),
      isDeload: false,
      sourceTag: 'air_volleyball',
      sourcePresetId: presetId,
      exercises: exercises,
      cardio: []
    };
  }

  function startPresetWorkout(presetId, ctx) {
    const aw = buildWorkoutFromPreset(presetId, ctx);
    if (!aw) return false;
    ctx.appState.activeWorkout = aw;
    if (ctx.uiState) ctx.uiState.activeTab = 'workout';
    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast('已加载专项体能：' + aw.title + '（可直接打卡计时并计入 18 部位统计）');
    return true;
  }

  function isMatchDate(av, dateStr, ctx) {
    if (!av || !av.schedule) return false;
    const wd = getWeekday(ctx, dateStr);
    if (Array.isArray(av.schedule.fixedWeekdays) && av.schedule.fixedWeekdays.indexOf(wd) !== -1) return true;
    if (Array.isArray(av.schedule.upcomingDates) && av.schedule.upcomingDates.indexOf(dateStr) !== -1) return true;
    return false;
  }

  function getNextMatchDate(av, todayStr, ctx) {
    for (let d = 0; d <= 14; d++) {
      const ds = addDays(ctx, todayStr, d);
      if (isMatchDate(av, ds, ctx)) return { date: ds, daysAhead: d, weekdayName: WEEKDAY_NAMES[getWeekday(ctx, ds)] };
    }
    return null;
  }

  function getPreMatchStatus(ctx) {
    if (!ctx || !ctx.appState) return { shouldWarn: false, isMatchToday: false, isMatchTomorrow: false, nextMatch: null, hasHeavyLegOrShoulder: false };
    const av = ensureAvState(ctx.appState);
    const today = getTodayStr(ctx);
    const tomorrow = addDays(ctx, today, 1);
    const isToday = isMatchDate(av, today, ctx);
    const isTomorrow = isMatchDate(av, tomorrow, ctx);
    const nextMatch = getNextMatchDate(av, today, ctx);
    const exMap = ctx.EXERCISE_MAP || {};
    let hasHeavy = false;
    let planTitle = '';

    if (ctx.appState.activeWorkout && Array.isArray(ctx.appState.activeWorkout.exercises)) {
      planTitle = ctx.appState.activeWorkout.title || '';
      hasHeavy = ctx.appState.activeWorkout.exercises.some(function (it) {
        const ex = exMap[it.exerciseId];
        return ex && (ex.muscle === 'legs' || /ohp|shoulder_press|bench/.test(it.exerciseId));
      });
    } else if (ctx.getPlanWithOverrides && ctx.appState.activePlanId) {
      const plan = ctx.getPlanWithOverrides(ctx.appState.activePlanId);
      const day = plan && plan.days && plan.days[getWeekday(ctx, today)];
      if (day && !day.isRest) {
        planTitle = day.title || '';
        hasHeavy = (day.exercises || []).some(function (it) {
          const ex = exMap[it.exerciseId];
          return ex && (ex.muscle === 'legs' || /ohp|shoulder_press|bench/.test(it.exerciseId));
        });
      }
    }

    const isDeloaded = Boolean(ctx.appState.activeWorkout && ctx.appState.activeWorkout.isPreMatchDeload);
    return {
      isMatchToday: isToday,
      isMatchTomorrow: isTomorrow,
      hoursToMatch: isToday ? 0 : (isTomorrow ? 24 : (nextMatch ? nextMatch.daysAhead * 24 : 999)),
      nextMatch: nextMatch,
      planTitle: planTitle,
      hasHeavyLegOrShoulder: hasHeavy,
      isDeloaded: isDeloaded,
      shouldWarn: (isToday || isTomorrow) && !isDeloaded
    };
  }

  function applyPreMatchDeload(ctx) {
    if (!ctx || !ctx.appState) return false;
    if (!ctx.appState.activeWorkout && ctx.startWorkoutFromPlan && ctx.appState.activePlanId) {
      const wd = getWeekday(ctx, getTodayStr(ctx));
      ctx.startWorkoutFromPlan(ctx.appState.activePlanId, wd);
    }
    const aw = ctx.appState.activeWorkout;
    if (!aw || !Array.isArray(aw.exercises) || !aw.exercises.length) {
      if (ctx.showToast) ctx.showToast('当前无进行中力量训练，推荐直接开启「场前 10 分钟激活热身」');
      return false;
    }
    if (aw.isPreMatchDeload) {
      if (ctx.showToast) ctx.showToast('当前训练已切换为赛前轻负荷神经激活模式');
      return true;
    }
    aw.exercises.forEach(function (it) {
      const doneSets = (it.sets || []).filter(function (s) { return s.done; });
      const undone = (it.sets || []).filter(function (s) { return !s.done; });
      if (!undone.length) return;
      const keepCnt = Math.max(2 - doneSets.length, Math.round(undone.length * 0.6));
      const kept = undone.slice(0, Math.max(1, keepCnt));
      kept.forEach(function (s) {
        if (s.setType !== 'warmup' && Number(s.weight) > 0) {
          s.weight = Math.max(0, Math.round((Number(s.weight) * 0.85) / 2.5) * 2.5);
        }
        s.rpe = Math.min(7, Number(s.rpe) || 7);
      });
      it.sets = doneSets.concat(kept);
    });
    aw.isPreMatchDeload = true;
    if (String(aw.title || '').indexOf('赛前轻负荷') === -1) {
      aw.title = (aw.title || '今日训练') + '（赛前轻负荷激活）';
    }
    if (ctx.uiState) ctx.uiState.activeTab = 'workout';
    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast('已切为「赛前神经激活」：未完成组数 -40%、重量 -15%、RPE 封顶 7');
    return true;
  }

  function swapPreMatchRestDay(ctx) {
    if (!ctx || !ctx.appState || !ctx.getPlanWithOverrides) return false;
    const pid = ctx.appState.activePlanId;
    const plan = ctx.getPlanWithOverrides(pid);
    if (!plan || !Array.isArray(plan.days)) return false;
    const today = getTodayStr(ctx);
    const todayIdx = getWeekday(ctx, today);
    const exMap = ctx.EXERCISE_MAP || {};
    // Find nearest rest day or non-leg day other than today
    let targetIdx = -1;
    for (let offset = 1; offset < 7; offset++) {
      const idx = (todayIdx + offset) % 7;
      if (plan.days[idx] && plan.days[idx].isRest) { targetIdx = idx; break; }
    }
    if (targetIdx === -1) {
      for (let offset = 1; offset < 7; offset++) {
        const idx = (todayIdx + offset) % 7;
        const hasLegs = ((plan.days[idx] && plan.days[idx].exercises) || []).some(function (e) {
          return exMap[e.exerciseId] && exMap[e.exerciseId].muscle === 'legs';
        });
        if (!hasLegs) { targetIdx = idx; break; }
      }
    }
    if (targetIdx === -1) {
      if (ctx.showToast) ctx.showToast('未找到可对调的休息日/非练腿日');
      return false;
    }
    if (!ctx.appState.planOverrides) ctx.appState.planOverrides = {};
    const prevOvr = ctx.appState.planOverrides[pid] || {};
    const nextDays = JSON.parse(JSON.stringify(prevOvr.days || plan.days));
    const tmp = nextDays[todayIdx];
    nextDays[todayIdx] = nextDays[targetIdx];
    nextDays[targetIdx] = tmp;
    nextDays[todayIdx].dayName = WEEKDAY_NAMES[todayIdx];
    nextDays[targetIdx].dayName = WEEKDAY_NAMES[targetIdx];
    ctx.appState.planOverrides[pid] = Object.assign({}, prevOvr, { days: nextDays, updatedAt: Date.now() });
    const av = touchAv(ctx.appState);
    av.schedule.lastPreMatchSwapDate = today;
    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast('已将 ' + WEEKDAY_NAMES[todayIdx] + ' 与 ' + WEEKDAY_NAMES[targetIdx] + ' 课表对调，保护气排球比赛状态！');
    return true;
  }

  // ==================================================================
  // Pure-JS 5-Mode Air Volleyball Biomechanical Evaluator (MediaPipe 33-lm)
  // ==================================================================
  function angle3(a, b, c) {
    if (!a || !b || !c) return 0;
    const v1x = a.x - b.x, v1y = a.y - b.y;
    const v2x = c.x - b.x, v2y = c.y - b.y;
    const n1 = Math.hypot(v1x, v1y), n2 = Math.hypot(v2x, v2y);
    if (n1 < 1e-5 || n2 < 1e-5) return 0;
    const cos = clamp((v1x * v2x + v1y * v2y) / (n1 * n2), -1, 1);
    return Math.round(Math.acos(cos) * 180 / Math.PI * 10) / 10;
  }

  function evaluateAvPoseMetrics(modeId, lms, postureProfile) {
    const m = COMPARE_MODES[modeId] ? modeId : 'spike_landing';
    const hasLm = Array.isArray(lms) && lms.length >= 29;
    const profIssues = (postureProfile && Array.isArray(postureProfile.issueIds)) ? postureProfile.issueIds : [];
    const hasValgusProfile = profIssues.indexOf('lower_limb_valgus') !== -1;
    const hasRoundProfile = profIssues.indexOf('rounded_shoulders') !== -1;
    if (!hasLm) {
      return { ok: false, modeId: m, score: 0, metrics: [], alerts: ['未检测到清晰人体关键点，请确保全身入镜且光线充足'] };
    }
    // Landmark indices (MediaPipe Pose 33)
    const lSh = lms[11], rSh = lms[12], lEl = lms[13], rEl = lms[14], lWr = lms[15], rWr = lms[16];
    const lHip = lms[23], rHip = lms[24], lKn = lms[25], rKn = lms[26], lAn = lms[27], rAn = lms[28];

    const alerts = [];
    const metrics = [];
    let score = 90;

    const lKneeFlex = angle3(lHip, lKn, lAn);
    const rKneeFlex = angle3(rHip, rKn, rAn);
    const avgKneeFlex = round1((lKneeFlex + rKneeFlex) / 2);
    const hipW = Math.max(0.01, Math.abs(rHip.x - lHip.x));
    const kneeW = Math.abs(rKn.x - lKn.x);
    const ankW = Math.max(0.01, Math.abs(rAn.x - lAn.x));
    const valgusRatio = round1(kneeW / Math.max(hipW, ankW));
    const midSh = { x: (lSh.x + rSh.x) / 2, y: (lSh.y + rSh.y) / 2 };
    const midHip = { x: (lHip.x + rHip.x) / 2, y: (lHip.y + rHip.y) / 2 };
    const trunkLeanDeg = round1(Math.atan2(Math.abs(midSh.x - midHip.x), Math.max(0.01, midHip.y - midSh.y)) * 180 / Math.PI);
    const shTiltDeg = round1(Math.atan2(Math.abs(lSh.y - rSh.y), Math.max(0.01, Math.abs(lSh.x - rSh.x))) * 180 / Math.PI);

    if (m === 'spike_landing') {
      metrics.push({ label: '膝间距比值（防内扣）', value: valgusRatio + '×', target: '≥ 0.90×' });
      metrics.push({ label: '平均膝屈缓冲角', value: avgKneeFlex + '°', target: '115°–145°' });
      metrics.push({ label: '躯干前倾缓冲角', value: trunkLeanDeg + '°', target: '12°–35°' });
      if (valgusRatio < 0.85) {
        score -= 26;
        alerts.push('⚠️ 检出落地膝内扣/小腿外翻风险（膝间距偏窄 ' + valgusRatio + '×）：落地瞬间请主动让膝对准第2–3脚趾，足三点抓地轻提足弓。');
      } else if (hasValgusProfile) {
        alerts.push('🩺 结合你的小腿外翻/下肢力线档案：本帧膝间距合格，但疲劳后第2–3局务必继续盯控落地膝盖不内扣。');
      }
      if (avgKneeFlex > 158) {
        score -= 18;
        alerts.push('⚠️ 落地偏直腿硬着陆（膝角 ' + avgKneeFlex + '°）：请增加前脚掌滚动与屈髋屈膝吸收冲击。');
      }
    } else if (m === 'spike_arm') {
      // Pick dominant (higher wrist) arm
      const useRight = (rWr.y <= lWr.y);
      const sh = useRight ? rSh : lSh, el = useRight ? rEl : lEl, wr = useRight ? rWr : lWr, hip = useRight ? rHip : lHip;
      const elbowElev = round1(angle3(hip, sh, el));
      const elbowBend = round1(angle3(sh, el, wr));
      metrics.push({ label: '挥臂大臂抬高角', value: elbowElev + '°', target: '≥ 95°' });
      metrics.push({ label: '拉弓/击球肘角', value: elbowBend + '°', target: '75°–165°' });
      metrics.push({ label: '肩线倾角', value: shTiltDeg + '°', target: '展胸发力' });
      if (elbowElev < 88) {
        score -= 22;
        alerts.push('⚠️ 肘位偏低（' + elbowElev + '°）：扣球拉弓易导致肩袖挤压，请主动抬肘高过肩峰再做鞭打。');
      }
      if (hasRoundProfile) {
        alerts.push('🩺 结合你的圆肩含胸档案：打球前务必先完成「肩袖外旋与胸肌门框轻拉」，减少肩前侧撞击。');
      }
    } else if (m === 'bump_stance') {
      metrics.push({ label: '准备/垫球膝屈角', value: avgKneeFlex + '°', target: '105°–135°' });
      metrics.push({ label: '躯干前倾角', value: trunkLeanDeg + '°', target: '18°–40°' });
      metrics.push({ label: '膝间距比值', value: valgusRatio + '×', target: '≥ 0.90×' });
      if (avgKneeFlex > 145) {
        score -= 22;
        alerts.push('⚠️ 重心偏高/直腿等球（膝角 ' + avgKneeFlex + '°）：请再蹲低半拳，靠蹬腿送臂一传。');
      }
      if (valgusRatio < 0.85) {
        score -= 18;
        alerts.push('⚠️ 低重心垫球时膝盖轻微内扣，注意脚尖微外展与足三点均压。');
      }
    } else if (m === 'set_posture') {
      const wrAboveSh = (lWr.y < lSh.y && rWr.y < rSh.y);
      const lElAng = round1(angle3(lSh, lEl, lWr));
      const rElAng = round1(angle3(rSh, rEl, rWr));
      metrics.push({ label: '双手额前抬升', value: wrAboveSh ? '到位' : '偏低', target: '双手过肩高于额' });
      metrics.push({ label: '左/右肘对称角', value: lElAng + '° / ' + rElAng + '°', target: '差值 < 18°' });
      metrics.push({ label: '躯干倾角', value: trunkLeanDeg + '°', target: '≤ 18°' });
      if (!wrAboveSh) {
        score -= 20;
        alerts.push('⚠️ 击球准备手位偏低，易导致连击或压球；请抢到球下额前上方迎接来球。');
      }
      if (Math.abs(lElAng - rElAng) > 20) {
        score -= 15;
        alerts.push('⚠️ 左右肘伸展不对称（差 ' + round1(Math.abs(lElAng - rElAng)) + '°），容易传偏或一手先触球。');
      }
    } else {
      // serve_transfer
      const hipShift = round1(Math.abs(midSh.x - midHip.x) / hipW);
      metrics.push({ label: '肩线平衡倾角', value: shTiltDeg + '°', target: '≤ 16°' });
      metrics.push({ label: '躯干倾角', value: trunkLeanDeg + '°', target: '8°–28°' });
      metrics.push({ label: '重心前移偏移比', value: hipShift + '×', target: '顺畅转移' });
      if (shTiltDeg > 22) {
        score -= 16;
        alerts.push('⚠️ 发球肩线倾斜偏大（' + shTiltDeg + '°），抛球与挥臂易跑偏，请保持核心收紧平推。');
      }
      if (trunkLeanDeg > 34) {
        score -= 16;
        alerts.push('⚠️ 躯干后仰/前扑过度（' + trunkLeanDeg + '°），易带出腰酸并影响落点精度。');
      }
    }
    if (!alerts.length) {
      alerts.push('✅ 关键力线指标良好！继续保持节奏与柔韧缓冲。');
    }
    return {
      ok: true,
      modeId: m,
      score: clamp(Math.round(score), 40, 100),
      metrics: metrics,
      alerts: alerts
    };
  }

  async function ensureImagePoseLandmarker() {
    if (poseLandmarkerInst) return poseLandmarkerInst;
    if (!poseLandmarkerPromise) {
      poseLandmarkerPromise = (async function () {
        const bundleUrl = resolveMlUrl('vision_bundle.mjs');
        const wasmDir = resolveMlUrl('wasm').replace(/\/+$/, '');
        const taskUrl = resolveMlUrl('pose_landmarker_lite.task');
        const mod = await import(bundleUrl);
        if (!mod || !mod.FilesetResolver || !mod.PoseLandmarker) {
          throw new Error('MediaPipe 姿态组件导出异常');
        }
        const vision = await mod.FilesetResolver.forVisionTasks(wasmDir);
        let det;
        try {
          det = await mod.PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: taskUrl, delegate: 'GPU' },
            runningMode: 'IMAGE',
            numPoses: 1
          });
        } catch (e) {
          det = await mod.PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: taskUrl, delegate: 'CPU' },
            runningMode: 'IMAGE',
            numPoses: 1
          });
        }
        poseLandmarkerInst = det;
        return det;
      })().catch(function (err) {
        poseLandmarkerPromise = null;
        throw err;
      });
    }
    return poseLandmarkerPromise;
  }

  function drawCompareSkeleton(canvas, video, lms, mirror) {
    if (!canvas || !video || !video.videoWidth || !video.videoHeight) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (!Array.isArray(lms) || lms.length < 29) return;
    const pairs = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
    g.save();
    g.strokeStyle = '#22c55e';
    g.lineWidth = Math.max(3, Math.round(canvas.width / 180));
    g.lineCap = 'round';
    pairs.forEach(function (pr) {
      const a = lms[pr[0]], b = lms[pr[1]];
      if (!a || !b) return;
      const ax = (mirror ? (1 - a.x) : a.x) * canvas.width;
      const bx = (mirror ? (1 - b.x) : b.x) * canvas.width;
      g.beginPath(); g.moveTo(ax, a.y * canvas.height); g.lineTo(bx, b.y * canvas.height); g.stroke();
    });
    g.fillStyle = '#f59e0b';
    [11,12,13,14,15,16,23,24,25,26,27,28].forEach(function (idx) {
      const p = lms[idx];
      if (!p) return;
      const px = (mirror ? (1 - p.x) : p.x) * canvas.width;
      g.beginPath(); g.arc(px, p.y * canvas.height, Math.max(4, Math.round(canvas.width / 130)), 0, Math.PI * 2); g.fill();
    });
    g.restore();
  }

  function captureKeyframeDataUrl(video, overlayCanvas, label, mirror) {
    try {
      if (typeof document === 'undefined' || !video || !video.videoWidth) return null;
      const c = document.createElement('canvas');
      const tw = 480;
      const th = Math.max(240, Math.round((video.videoHeight / video.videoWidth) * tw));
      c.width = tw; c.height = th;
      const g = c.getContext('2d');
      g.save();
      if (mirror) { g.translate(tw, 0); g.scale(-1, 1); }
      g.drawImage(video, 0, 0, tw, th);
      g.restore();
      if (overlayCanvas && overlayCanvas.width > 0) g.drawImage(overlayCanvas, 0, 0, tw, th);
      g.fillStyle = 'rgba(0,0,0,0.62)';
      g.fillRect(0, 0, tw, 28);
      g.fillStyle = '#ffffff';
      g.font = 'bold 14px sans-serif';
      g.fillText(String(label || '关键帧'), 10, 19);
      return c.toDataURL('image/jpeg', 0.82);
    } catch (e) {
      return null;
    }
  }

  async function runComparePoseAnalysis(ctx) {
    const vid = typeof document !== 'undefined' ? document.getElementById('av-cmp-self-video') : null;
    const cv = typeof document !== 'undefined' ? document.getElementById('av-compare-overlay') : null;
    if (!vid || !compareSelfMount || !vid.videoWidth) {
      uiMem.cmpPoseError = '请先在右侧「自拍视频」加载自己的练球/扣球片段后再启动骨架分析';
      if (ctx.renderApp) ctx.renderApp();
      return false;
    }
    uiMem.cmpPoseLoading = true;
    uiMem.cmpPoseError = '';
    uiMem.cmpPoseResult = null;
    if (ctx.renderApp) ctx.renderApp();
    try {
      const det = await ensureImagePoseLandmarker();
      const prof = (ctx.PA && ctx.PA.resolveUserPostureProfile) ? ctx.PA.resolveUserPostureProfile(ctx.appState, ctx.uiState) : null;
      const res = det.detect(vid);
      const lms = res && res.landmarks && res.landmarks[0] ? res.landmarks[0] : null;
      const evalRes = evaluateAvPoseMetrics(uiMem.cmpMode, lms, prof);
      if (cv && lms) drawCompareSkeleton(cv, vid, lms, uiMem.cmpMirrorSelf);
      const frameUrl = captureKeyframeDataUrl(vid, cv, COMPARE_MODES[uiMem.cmpMode].label.split('（')[0] + ' · ' + fmtSec(vid.currentTime || 0), uiMem.cmpMirrorSelf);
      if (frameUrl) {
        uiMem.cmpKeyframes = [frameUrl].concat(uiMem.cmpKeyframes).slice(0, 3);
      }
      uiMem.cmpPoseResult = evalRes;
      uiMem.cmpPoseLoading = false;
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast(evalRes.ok ? ('骨架分析完成 · 评分 ' + evalRes.score + ' 分') : '未检测到完整人形，请拖动到清晰帧重试');
      return evalRes.ok;
    } catch (err) {
      uiMem.cmpPoseLoading = false;
      uiMem.cmpPoseError = '端侧骨架引擎加载失败：' + ((err && err.message) || String(err));
      if (ctx.renderApp) ctx.renderApp();
      return false;
    }
  }

  async function runCompareAiCritique(ctx) {
    const photoAI = ctx && ctx.FoodPhotoAI;
    const cfg = photoAI && photoAI.getConfig ? photoAI.getConfig() : null;
    if (!photoAI || !cfg || !cfg.hasApiKey) {
      uiMem.cmpAiError = '尚未配置多模态 AI 密钥（端侧 MediaPipe 骨架测角已离线可用；如需教练级文字精评，可点「饮食/体态→AI配置」填入 Key）。';
      if (ctx.renderApp) ctx.renderApp();
      return false;
    }
    const vid = typeof document !== 'undefined' ? document.getElementById('av-cmp-self-video') : null;
    const cv = typeof document !== 'undefined' ? document.getElementById('av-compare-overlay') : null;
    let imgDataUrl = uiMem.cmpKeyframes[0] || (vid && vid.videoWidth ? captureKeyframeDataUrl(vid, cv, COMPARE_MODES[uiMem.cmpMode].label, uiMem.cmpMirrorSelf) : null);
    if (!imgDataUrl) {
      uiMem.cmpAiError = '请先加载自拍视频或抽取至少 1 张关键帧再发起 AI 精评。';
      if (ctx.renderApp) ctx.renderApp();
      return false;
    }
    const b64 = imgDataUrl.replace(/^data:image\/\w+;base64,/, '');
    const metricsTxt = (uiMem.cmpPoseResult && uiMem.cmpPoseResult.metrics || []).map(function (m) {
      return m.label + '=' + m.value + '（目标' + m.target + '）';
    }).join('；') || '待结合画面直判';
    const prompt = [
      '你是国家级气排球教练兼运动康复师。请基于这张动作关键帧进行专业中文技术纠错（300字以内）：',
      '分析模式：' + (COMPARE_MODES[uiMem.cmpMode] ? COMPARE_MODES[uiMem.cmpMode].label : uiMem.cmpMode),
      '端侧骨架初测数据：' + metricsTxt,
      '请按 3 点输出：1.【最核心动作优点与偏差】2.【具体怎么改（2条可直接照做的口令）】3.【护膝/护肩风险提示】'
    ].join('\n');

    uiMem.cmpAiLoading = true;
    uiMem.cmpAiError = '';
    uiMem.cmpAiReport = '';
    if (ctx.renderApp) ctx.renderApp();
    try {
      const res = await photoAI.requestVisionText(prompt, b64, 'image/jpeg');
      uiMem.cmpAiReport = (res && res.text) || 'AI 未返回内容，请重试。';
      uiMem.cmpAiLoading = false;
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('气排球 AI 教练精评已完成！');
      return true;
    } catch (err) {
      uiMem.cmpAiLoading = false;
      uiMem.cmpAiError = 'AI 精评失败：' + ((err && err.message) || String(err));
      if (ctx.renderApp) ctx.renderApp();
      return false;
    }
  }

  // ==================================================================
  // Closed-Loop Smart Recommendations & Skill Radar SVG
  // ==================================================================
  function computeSkillAverages(matchLogs) {
    const sums = { serve: 0, bump: 0, set: 0, spike: 0, defense: 0 };
    const cnts = { serve: 0, bump: 0, set: 0, spike: 0, defense: 0 };
    (matchLogs || []).slice(-10).forEach(function (m) {
      const r = m && m.ratings ? m.ratings : {};
      SKILL_AXES.forEach(function (ax) {
        const v = Number(r[ax.key]);
        if (v >= 1 && v <= 5) { sums[ax.key] += v; cnts[ax.key] += 1; }
      });
    });
    const out = {};
    SKILL_AXES.forEach(function (ax) {
      out[ax.key] = cnts[ax.key] > 0 ? round1(sums[ax.key] / cnts[ax.key]) : 0;
    });
    return out;
  }

  function computeSmartRecommendations(av, postureProfile) {
    const logs = (av && av.matchLogs) || [];
    const lessons = (av && av.lessons) || [];
    const errCounts = Object.create(null);
    logs.slice(-6).forEach(function (ml) {
      (ml.errorTags || []).forEach(function (tid) { errCounts[tid] = (errCounts[tid] || 0) + 1; });
    });
    const topErrs = Object.keys(errCounts).sort(function (a, b) { return errCounts[b] - errCounts[a]; });
    const avgs = computeSkillAverages(logs);
    const hasValgus = Boolean(postureProfile && postureProfile.issueIds && postureProfile.issueIds.indexOf('lower_limb_valgus') !== -1);
    const hasRound = Boolean(postureProfile && postureProfile.issueIds && postureProfile.issueIds.indexOf('rounded_shoulders') !== -1);

    const courseLessons = lessons.filter(function (l) { return l.source === 'course'; });
    const scoreLesson = function (l) {
      const txt = [l.title, l.videoFileName, l.summary].filter(Boolean).join(' ');
      let sc = (3 - (Number(l.mastery) || 0)) * 2;
      topErrs.slice(0, 3).forEach(function (eid, idx) {
        const em = ERROR_TAGS.find(function (t) { return t.id === eid; });
        if (em && em.cat === l.categoryId) sc += (6 - idx);
        if (eid === 'landing_knee' && (l.id === 'avl_sp_3' || /落地|护膝|缓冲|起跳/.test(txt))) sc += 8;
        if (eid === 'bump_no_legs' && (l.id === 'avl_bm_2' || /垫球|一传|蹬地|卸力/.test(txt))) sc += 6;
      });
      if (hasValgus && (l.id === 'avl_sp_3' || /落地|护膝|起跳|步法/.test(txt))) sc += 7;
      if (hasRound && (l.id === 'avl_sp_2' || /扣球|挥臂|拉弓|发球/.test(txt))) sc += 5;
      const axKey = l.categoryId === 'block_tactics' || l.categoryId === 'footwork' ? 'defense' : l.categoryId;
      if (avgs[axKey] > 0 && avgs[axKey] < 3.2) sc += 4;
      return sc;
    };
    const scoreMap = Object.create(null);
    lessons.forEach(function (l) { scoreMap[l.id] = scoreLesson(l); });
    let recLessons;
    if (courseLessons.length > 0) {
      recLessons = courseLessons.slice().sort(function (a, b) {
        return (scoreMap[b.id] || 0) - (scoreMap[a.id] || 0);
      }).slice(0, 2);
      if (recLessons.length < 2) {
        const stdFill = lessons.filter(function (l) { return l.source !== 'course'; }).sort(function (a, b) {
          return (scoreMap[b.id] || 0) - (scoreMap[a.id] || 0);
        });
        for (let i = 0; i < stdFill.length && recLessons.length < 2; i++) recLessons.push(stdFill[i]);
      }
    } else {
      recLessons = lessons.slice().sort(function (a, b) {
        return (scoreMap[b.id] || 0) - (scoreMap[a.id] || 0);
      }).slice(0, 2);
    }

    let recPresetId = hasValgus ? 'av_jump_knee' : (hasRound ? 'av_shoulder_core' : 'av_pre_warmup');
    if (topErrs.length) {
      const em0 = ERROR_TAGS.find(function (t) { return t.id === topErrs[0]; });
      if (em0 && em0.preset) recPresetId = em0.preset;
    }
    return {
      lessons: recLessons,
      preset: AV_PRESETS[recPresetId] || AV_PRESETS.av_pre_warmup,
      topErrLabels: topErrs.slice(0, 3).map(function (id) {
        const f = ERROR_TAGS.find(function (t) { return t.id === id; });
        return f ? f.label : id;
      }),
      averages: avgs
    };
  }

  function renderSkillRadarSvg(averages) {
    const cx = 130, cy = 118, rMax = 76;
    const pts = SKILL_AXES.map(function (ax, i) {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI / SKILL_AXES.length);
      const val = clamp(Number(averages && averages[ax.key]) || 0, 0, 5);
      const frac = val / 5;
      return {
        label: ax.label,
        val: val,
        xMax: cx + rMax * Math.cos(ang),
        yMax: cy + rMax * Math.sin(ang),
        xLbl: cx + (rMax + 24) * Math.cos(ang),
        yLbl: cy + (rMax + 24) * Math.sin(ang),
        xVal: cx + rMax * frac * Math.cos(ang),
        yVal: cy + rMax * frac * Math.sin(ang)
      };
    });
    const gridPolys = [0.2, 0.4, 0.6, 0.8, 1.0].map(function (lvl) {
      const s = SKILL_AXES.map(function (_, i) {
        const ang = -Math.PI / 2 + (i * 2 * Math.PI / SKILL_AXES.length);
        return (cx + rMax * lvl * Math.cos(ang)).toFixed(1) + ',' + (cy + rMax * lvl * Math.sin(ang)).toFixed(1);
      }).join(' ');
      return '<polygon points="' + s + '" fill="none" stroke="var(--border)" stroke-width="1"/>';
    }).join('');
    const axesLines = pts.map(function (p) {
      return '<line x1="' + cx + '" y1="' + cy + '" x2="' + p.xMax.toFixed(1) + '" y2="' + p.yMax.toFixed(1) + '" stroke="var(--border)" stroke-width="1"/>';
    }).join('');
    const valPoly = pts.map(function (p) { return p.xVal.toFixed(1) + ',' + p.yVal.toFixed(1); }).join(' ');
    const labels = pts.map(function (p) {
      return '<text x="' + p.xLbl.toFixed(1) + '" y="' + p.yLbl.toFixed(1) + '" text-anchor="middle" dominant-baseline="central" font-size="11" fill="var(--foreground)">' + esc(p.label) + (p.val > 0 ? (' ' + p.val) : '') + '</text>';
    }).join('');
    return (
      '<svg viewBox="0 0 260 236" class="av-radar-svg" role="img" aria-label="气排球5项技术手感雷达图">' +
        gridPolys + axesLines +
        '<polygon points="' + valPoly + '" fill="rgba(37,99,235,0.22)" stroke="var(--primary)" stroke-width="2"/>' +
        pts.map(function (p) { return p.val > 0 ? '<circle cx="' + p.xVal.toFixed(1) + '" cy="' + p.yVal.toFixed(1) + '" r="3.5" fill="var(--primary)"/>' : ''; }).join('') +
        labels +
      '</svg>'
    );
  }

  function renderProgressTrendSvg(matchLogs, reviewLogs) {
    const last10 = (matchLogs || []).slice().sort(function (a, b) {
      return String(a.date || '').localeCompare(String(b.date || ''));
    }).slice(-10);
    const rvScores = (reviewLogs || []).map(function (r) { return Number(r && r.score) || 0; }).filter(function (s) { return s > 0; });
    const rvPill = rvScores.length
      ? '<span class="badge">复盘最新 ' + rvScores[rvScores.length - 1] + '分 · 均 ' + round1(rvScores.reduce(function (a, b) { return a + b; }, 0) / rvScores.length) + '分</span>'
      : '';
    if (!last10.length) {
      return '<div class="fs-12 text-muted mt-2" style="text-align:center;">暂无成长趋势数据，记录第一场约球后自动绘制手感与胜率曲线。' + (rvPill ? (' ' + rvPill) : '') + '</div>';
    }
    const W = 320, H = 148, padL = 28, padR = 14, padT = 16, padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const pts = last10.map(function (m, i) {
      const r = m.ratings || {};
      const vals = SKILL_AXES.map(function (ax) { return Number(r[ax.key]); }).filter(function (v) { return v >= 1 && v <= 5; });
      const avg = vals.length ? round1(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length) : 3;
      const totG = (Number(m.wins) || 0) + (Number(m.losses) || 0);
      const wr = totG > 0 ? ((Number(m.wins) || 0) / totG) : null;
      const x = last10.length === 1 ? (W / 2) : (padL + (i / (last10.length - 1)) * plotW);
      const y = padT + (1 - (clamp(avg, 1, 5) - 1) / 4) * plotH;
      return { date: String(m.date || '').slice(5), avg: avg, wr: wr, x: x, y: y };
    });
    const gridLines = [1, 2, 3, 4, 5].map(function (lv) {
      const y = (padT + (1 - (lv - 1) / 4) * plotH).toFixed(1);
      return '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="var(--border)" stroke-width="1" stroke-dasharray="3,3"/>' +
        '<text x="' + (padL - 6) + '" y="' + y + '" text-anchor="end" dominant-baseline="central" font-size="9.5" fill="var(--muted-foreground)">' + lv + '</text>';
    }).join('');
    const barW = Math.min(18, Math.max(6, Math.round(plotW / Math.max(last10.length * 1.8, 3))));
    const wrBars = pts.map(function (p) {
      if (p.wr === null) return '';
      const bh = Math.round(p.wr * plotH);
      return '<rect x="' + (p.x - barW / 2).toFixed(1) + '" y="' + (padT + plotH - bh).toFixed(1) + '" width="' + barW + '" height="' + bh + '" rx="2" fill="rgba(22,163,74,0.16)"/>';
    }).join('');
    const poly = pts.length > 1
      ? '<polyline fill="none" stroke="var(--primary)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="' + pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ') + '"/>'
      : '';
    const dots = pts.map(function (p) {
      return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3.5" fill="var(--primary)"/>';
    }).join('');
    const startLbl = '<text x="' + padL + '" y="' + (H - 8) + '" text-anchor="start" font-size="9.5" fill="var(--muted-foreground)">' + esc(pts[0].date) + '</text>';
    const endLbl = pts.length > 1
      ? '<text x="' + (W - padR) + '" y="' + (H - 8) + '" text-anchor="end" font-size="9.5" fill="var(--muted-foreground)">' + esc(pts[pts.length - 1].date) + '</text>'
      : '';
    const delta = round1(pts[pts.length - 1].avg - pts[0].avg);
    const totalW = last10.reduce(function (s, m) { return s + (Number(m.wins) || 0); }, 0);
    const totalL = last10.reduce(function (s, m) { return s + (Number(m.losses) || 0); }, 0);
    const overallWr = (totalW + totalL) > 0 ? Math.round((totalW / (totalW + totalL)) * 100) + '%' : '—';
    return (
      '<div class="av-trend-wrap mt-3">' +
        '<div class="flex flex-wrap items-center justify-between gap-1 mb-1">' +
          '<span class="fs-12 fw-600">📈 实战成长趋势（近 ' + last10.length + ' 场手感线 / 胜率柱）</span>' +
          '<div class="flex flex-wrap gap-1">' +
            '<span class="badge">手感 ' + pts[pts.length - 1].avg + (last10.length > 1 ? (' (' + (delta >= 0 ? '+' : '') + delta + ')') : '') + '</span>' +
            '<span class="badge badge-primary">胜率 ' + overallWr + '</span>' +
            rvPill +
          '</div>' +
        '</div>' +
        '<svg viewBox="0 0 ' + W + ' ' + H + '" class="av-trend-svg" role="img" aria-label="气排球实战手感与胜率趋势图">' +
          gridLines + wrBars + poly + dots + startLbl + endLbl +
        '</svg>' +
      '</div>'
    );
  }

  function speakPreCourtBrief(ctx) {
    const av = ensureAvState(ctx.appState);
    const prof = (ctx.PA && ctx.PA.resolveUserPostureProfile) ? ctx.PA.resolveUserPostureProfile(ctx.appState, ctx.uiState) : null;
    const pinned = (av.courtFocusIds || []).map(function (id) {
      return av.lessons.find(function (l) { return l.id === id; });
    }).filter(Boolean).slice(0, 2);
    const rec = computeSmartRecommendations(av, prof);
    const focusLessons = pinned.length ? pinned : (rec.lessons[0] ? [rec.lessons[0]] : []);
    const parts = ['上场前60秒气排球提词。'];
    focusLessons.forEach(function (fl, idx) {
      parts.push((pinned.length ? ('今日焦点' + (idx + 1) + '：') : '今日主攻动作：') + fl.title + '。核心要点：' + (fl.keyPoints || []).slice(0, 2).join('；') + '。');
    });
    if (prof && prof.issueIds && prof.issueIds.indexOf('lower_limb_valgus') !== -1) {
      parts.push('护膝防伤提醒：你存在小腿外翻倾向，每次扣球与拦网落地必须足三点缓冲，膝盖对准第二三脚趾严防内扣。');
    }
    if (prof && prof.issueIds && prof.issueIds.indexOf('rounded_shoulders') !== -1) {
      parts.push('护肩提醒：上场前先做沉肩外旋热身，扣球主动抬肘拉弓避免耸肩撞击。');
    }
    parts.push('喊球沟通，稳接一传，祝你今天手感火热！');
    const text = parts.join(' ');
    if (ctx.VOICE_GUIDE && typeof ctx.VOICE_GUIDE.speakSegments === 'function') {
      try {
        ctx.VOICE_GUIDE.speakSegments([{ key: 'posture', label: '气排球场前提词', text: text }], ctx);
        if (ctx.showToast) ctx.showToast('已播报上场前 60 秒语音提词');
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
        if (ctx.showToast) ctx.showToast('已播报上场前 60 秒语音提词');
        return true;
      } catch (e) {}
    }
    if (ctx.showToast) ctx.showToast(text);
    return true;
  }

  // ==================================================================
  // Match Log Save / Delete / CSV Export
  // ==================================================================
  function estimateAvKcal(appState, minutes, intensity) {
    const wt = Math.max(40, Number(appState && appState.profile && appState.profile.weight) || 70);
    const mult = intensity === 'high' ? 1.25 : (intensity === 'light' ? 0.8 : 1.0);
    return Math.round(4.8 * mult * wt * (Math.max(1, Number(minutes) || 60) / 60));
  }

  function saveMatchLog(ctx) {
    if (!ctx || !ctx.appState) return false;
    const av = touchAv(ctx.appState);
    const d = uiMem.matchDraft;
    const dateEl = typeof document !== 'undefined' ? document.getElementById('av-match-date') : null;
    const minEl = typeof document !== 'undefined' ? document.getElementById('av-match-min') : null;
    const intEl = typeof document !== 'undefined' ? document.getElementById('av-match-intensity') : null;
    const wEl = typeof document !== 'undefined' ? document.getElementById('av-match-wins') : null;
    const lEl = typeof document !== 'undefined' ? document.getElementById('av-match-losses') : null;
    const nEl = typeof document !== 'undefined' ? document.getElementById('av-match-note') : null;
    const dateStr = (dateEl && dateEl.value) || d.date || getTodayStr(ctx);
    const minutes = Math.max(10, Math.min(360, Number((minEl && minEl.value) || d.minutes) || 60));
    const intensity = (intEl && intEl.value) || d.intensity || 'moderate';
    const wins = Math.max(0, Number((wEl && wEl.value !== undefined && wEl.value !== '') ? wEl.value : d.wins) || 0);
    const losses = Math.max(0, Number((lEl && lEl.value !== undefined && lEl.value !== '') ? lEl.value : d.losses) || 0);
    const note = String((nEl && nEl.value !== undefined) ? nEl.value : (d.note || '')).trim();
    const kcal = estimateAvKcal(ctx.appState, minutes, intensity);
    const intLabel = intensity === 'high' ? '高强度' : (intensity === 'light' ? '轻松局' : '常规对抗');

    const editId = uiMem.editingMatchId;
    const existMatch = editId ? av.matchLogs.find(function (m) { return m.id === editId; }) : null;
    const matchId = existMatch ? existMatch.id : genId('avm');
    const workoutId = (existMatch && existMatch.workoutId) ? existMatch.workoutId : genId('cav');
    const met = intensity === 'high' ? 6.0 : (intensity === 'light' ? 3.8 : 4.8);
    const rec = {
      id: matchId,
      workoutId: workoutId,
      date: dateStr,
      minutes: minutes,
      intensity: intensity,
      intensityLabel: intLabel,
      wins: wins,
      losses: losses,
      kcal: kcal,
      ratings: Object.assign({}, d.ratings),
      errorTags: d.errorTags.slice(),
      counters: Object.assign({}, d.counters),
      note: note,
      updatedAt: Date.now()
    };
    const workoutObj = {
      id: workoutId,
      type: 'cardio',
      date: dateStr,
      title: '🏐 气排球 · 实战约球（' + wins + '胜' + losses + '负）',
      durationMin: minutes,
      caloriesBurned: kcal,
      exercises: [],
      cardio: [{
        sportId: 'air_volleyball',
        category: 'ball',
        name: '气排球',
        intensity: intensity,
        intensityLabel: intLabel,
        minutes: minutes,
        met: met,
        kcal: kcal,
        distanceKm: '',
        avgHr: '',
        note: note || ('气排球约球 ' + wins + '胜' + losses + '负')
      }],
      note: note
    };
    if (!Array.isArray(ctx.appState.workouts)) ctx.appState.workouts = [];
    if (existMatch) {
      const mIdx = av.matchLogs.indexOf(existMatch);
      av.matchLogs[mIdx] = rec;
      const wIdx = ctx.appState.workouts.findIndex(function (w) { return w && w.id === workoutId; });
      if (wIdx >= 0) ctx.appState.workouts[wIdx] = workoutObj;
      else ctx.appState.workouts.push(workoutObj);
      uiMem.editingMatchId = '';
    } else {
      av.matchLogs.push(rec);
      ctx.appState.workouts.push(workoutObj);
    }

    // Reset transient draft fields
    d.date = '';
    d.errorTags = [];
    d.note = '';
    d.counters = { serveAce: 0, serveErr: 0, bumpOk: 0, bumpErr: 0, spikeKill: 0, spikeErr: 0, blockTouch: 0 };
    if (ctx.persistState) ctx.persistState();
    if (ctx.renderApp) ctx.renderApp();
    if (ctx.showToast) ctx.showToast(existMatch
      ? ('已更新约球记录与关联消耗（' + minutes + '分钟 · -' + kcal + ' kcal）')
      : ('已记录气排球约球（' + minutes + '分钟 · -' + kcal + ' kcal），已同步消耗、疲劳图与修为经验！'));
    return true;
  }

  function exportMatchCsv(ctx) {
    const av = ensureAvState(ctx.appState);
    const rows = ['日期,时长(分),强度,胜,负,估算消耗(kcal),发球手感,一传手感,传球手感,扣球手感,拦防手感,高频失误,发球ACE/失误,一传到位/失误,扣球得分/失误,拦网触球,复盘备注'];
    const q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    (av.matchLogs || []).slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).forEach(function (m) {
      const r = m.ratings || {};
      const c = m.counters || {};
      const errNames = (m.errorTags || []).map(function (id) {
        const f = ERROR_TAGS.find(function (t) { return t.id === id; });
        return f ? f.label : id;
      }).join('/');
      rows.push([
        q(m.date), m.minutes || 0, q(m.intensityLabel || m.intensity || ''),
        m.wins || 0, m.losses || 0, m.kcal || 0,
        r.serve || '', r.bump || '', r.set || '', r.spike || '', r.defense || '',
        q(errNames),
        (c.serveAce || 0) + '/' + (c.serveErr || 0),
        (c.bumpOk || 0) + '/' + (c.bumpErr || 0),
        (c.spikeKill || 0) + '/' + (c.spikeErr || 0),
        c.blockTouch || 0,
        q(m.note || '')
      ].join(','));
    });
    const csv = '\uFEFF' + rows.join('\n');
    const fname = 'fitcraft-air-volleyball-' + getTodayStr(ctx) + '.csv';
    if (ctx.downloadTextFile) ctx.downloadTextFile(fname, csv, 'text/csv;charset=utf-8;');
    if (ctx.showToast) ctx.showToast('已导出气排球战绩 CSV：' + fname);
    return true;
  }

  // ==================================================================
  // UI Renderers
  // ==================================================================
  function renderLessonListInnerHtml(av, filtered, activeLesson, cm) {
    if (!filtered.length) {
      return '<div class="card fs-12 text-muted">当前筛选/搜索下暂无章节。可尝试清空关键词或重置筛选。</div>';
    }
    const focusIds = av.courtFocusIds || [];
    const showOps = Boolean(uiMem.manageListMode || (cm && cm.sortMode === 'manual'));
    return filtered.map(function (l, idx) {
      const isAct = activeLesson && activeLesson.id === l.id;
      const mCls = MASTERY_CLASSES[clamp(Number(l.mastery) || 0, 0, 3)];
      const srcInfo = getLessonPlaybackSource(l, av);
      const pct = (l.durationSec > 0 && l.lastPosSec > 0) ? Math.min(100, Math.round((l.lastPosSec / l.durationSec) * 100)) : 0;
      const srcDot = srcInfo.kind === 'local' ? ' · 📁' : (srcInfo.kind === 'idb' ? ' · 💾' : (srcInfo.kind === 'cloud' ? ' · ☁️' : ''));
      const tierTag = (cm && cm.sortMode === 'progression') ? (' · ' + computeProgressionRank(l).tierLabel) : '';
      const pinDot = focusIds.indexOf(l.id) !== -1 ? ' · 📌' : '';
      return (
        '<div class="av-lesson-item' + (isAct ? ' is-active' : '') + '">' +
          '<button type="button" class="av-lesson-select" data-av-select-lesson="' + esc(l.id) + '">' +
            '<div class="flex items-center justify-between gap-2">' +
              '<span class="fs-11 text-muted">' + esc(getCategoryMeta(l.categoryId).icon + ' ' + (idx + 1)) + tierTag + pinDot + srcDot + (l.notes && l.notes.length ? (' · 📝' + l.notes.length) : '') + '</span>' +
              '<span class="av-mastery-badge ' + mCls + '">' + MASTERY_LABELS[clamp(Number(l.mastery) || 0, 0, 3)] + '</span>' +
            '</div>' +
            '<div class="fw-600 fs-13 mt-1" style="text-align:left;overflow-wrap:anywhere;">' + esc(l.title) + '</div>' +
            (pct > 0 ? '<div class="av-ep-progress mt-1"><div class="av-ep-progress-fill" style="width:' + pct + '%;"></div></div>' : '') +
          '</button>' +
          (showOps
            ? '<div class="av-lesson-ops">' +
                '<button type="button" class="btn btn-xs btn-ghost" data-av-move-lesson="' + esc(l.id) + ':-1" aria-label="上移">↑</button>' +
                '<button type="button" class="btn btn-xs btn-ghost" data-av-move-lesson="' + esc(l.id) + ':1" aria-label="下移">↓</button>' +
                '<button type="button" class="btn btn-xs btn-ghost" data-av-del-lesson="' + esc(l.id) + '" aria-label="删除章节">删</button>' +
              '</div>'
            : '') +
        '</div>'
      );
    }).join('');
  }

  function renderCoursesSubtabHtml(ctx, av, prof) {
    const allLessons = av.lessons || [];
    const courseCnt = allLessons.filter(function (l) { return l.source === 'course'; }).length;
    const stdCnt = allLessons.filter(function (l) { return l.source !== 'course'; }).length;
    const effView = getEffectiveViewMode(av);
    const viewLessons = getVisibleLessons(av, effView);
    const masteredCnt = viewLessons.filter(function (l) { return Number(l.mastery) >= 3; }).length;
    const practicedCnt = viewLessons.filter(function (l) { return Number(l.mastery) >= 1; }).length;
    const filtered = getFilteredLessons(av, effView);

    let activeLesson = viewLessons.find(function (l) { return l.id === uiMem.selectedLessonId; }) || filtered[0] || viewLessons[0] || allLessons[0] || null;
    if (activeLesson) uiMem.selectedLessonId = activeLesson.id;

    const playSrc = getLessonPlaybackSource(activeLesson, av);
    const hasBoundSrc = playSrc.kind === 'local' || playSrc.kind === 'cloud' || (playSrc.kind === 'idb' && playSrc.url);
    const isCachedHere = Boolean(activeLesson && uiMem.idbInventory.has(activeLesson.id));
    const isFocusedHere = Boolean(activeLesson && (av.courtFocusIds || []).indexOf(activeLesson.id) !== -1);
    const cm = av.cloudMedia || {};
    const auth = getLocalMediaAuth();
    const idbCnt = uiMem.idbInventory.size;
    let idbTotalBytes = 0;
    uiMem.idbInventory.forEach(function (v) { idbTotalBytes += Number(v && v.size) || 0; });
    const resumeLesson = cm.lastPlayedLessonId ? allLessons.find(function (l) { return l.id === cm.lastPlayedLessonId && (Number(l.lastPosSec) || 0) > 3; }) : null;
    const hasValgus = Boolean(prof && prof.issueIds && prof.issueIds.indexOf('lower_limb_valgus') !== -1);
    const hasRound = Boolean(prof && prof.issueIds && prof.issueIds.indexOf('rounded_shoulders') !== -1);
    const prevId = activeLesson ? getAdjacentLessonId(av, activeLesson.id, -1, effView, true) : '';
    const nextId = activeLesson ? getAdjacentLessonId(av, activeLesson.id, 1, effView, true) : '';
    const stdRef = matchBestStandardRef(activeLesson, allLessons);
    const activeFilterCnt = (uiMem.catFilter !== 'all' ? 1 : 0) + (uiMem.masteryFilter !== 'all' ? 1 : 0);
    const undoActive = uiMem.undoDelete && Date.now() < uiMem.undoDelete.expiresAt;
    const undoHtml = undoActive
      ? '<div class="av-undo-banner" id="av-undo-banner">' +
          '<span class="fs-12">已删除「<strong>' + esc(uiMem.undoDelete.lesson.title) + '</strong>」</span>' +
          '<div class="flex items-center gap-1">' +
            '<button type="button" class="btn btn-xs btn-primary" id="btn-av-undo-delete">↩ 撤销删除</button>' +
            '<button type="button" class="btn btn-xs btn-ghost" id="btn-av-dismiss-undo" aria-label="关闭提示">×</button>' +
          '</div>' +
        '</div>'
      : '';

    const resumeHtml = (resumeLesson && (!activeLesson || resumeLesson.id !== activeLesson.id))
      ? '<div class="av-resume-banner" id="av-resume-banner">' +
          '<span class="fs-12">▶ 上次看到：<strong>' + esc(resumeLesson.title) + '</strong>（' + fmtSec(resumeLesson.lastPosSec) + (resumeLesson.durationSec ? (' / ' + fmtSec(resumeLesson.durationSec)) : '') + '）</span>' +
          '<button type="button" class="btn btn-xs btn-primary" data-av-jump-lesson="' + esc(resumeLesson.id) + '">接着继续看</button>' +
        '</div>'
      : '';

    const dirRestoreHtml = (uiMem.savedDirName && videoMounts.size === 0)
      ? '<div class="av-dir-restore-banner" id="av-dir-restore-banner">' +
          '<span class="fs-12">📁 检测到上次授权的电脑视频目录「<strong>' + esc(uiMem.savedDirName) + '</strong>」，一键免复制瞬间恢复全部视频！</span>' +
          '<button type="button" class="btn btn-xs btn-primary" id="btn-av-restore-dir">⚡ 一键恢复目录</button>' +
        '</div>'
      : '';

    const qUsed = uiMem.storageQuota.usedBytes || idbTotalBytes;
    const qMax = uiMem.storageQuota.quotaBytes || 0;
    const qPct = qMax > 0 ? Math.min(100, Math.round((qUsed / qMax) * 100)) : 0;
    const bc = uiMem.batchCache;
    const mediaHubHtml = uiMem.showMediaHub
      ? '<div class="av-media-hub" id="av-media-hub-panel">' +
          '<div class="grid grid-2" style="gap:10px;">' +
            '<div class="card" style="padding:10px 12px;">' +
              '<div class="fw-700 fs-13 mb-1">💾 本机离线视频库与空间管理</div>' +
              '<div class="fs-12 text-muted mb-1 tabular">已缓存 <strong>' + idbCnt + '</strong> 集（' + fmtBytes(idbTotalBytes) + '）' + (qMax > 0 ? (' · 浏览器可用配额 ' + fmtBytes(qMax)) : '') + (uiMem.storageQuota.persisted ? ' · 🔒 已防清理' : '') + '</div>' +
              (qMax > 0 ? '<div class="av-quota-bar mb-2"><div class="av-quota-fill" style="width:' + qPct + '%;"></div></div>' : '') +
              '<div class="fs-11 text-muted mb-2">默认导入模式：</div>' +
              '<div class="pill-row mb-2">' +
                '<button type="button" class="pill' + (uiMem.importMode === 'course' ? ' active' : '') + '" data-av-import-mode="course">整套原课程连播模式</button>' +
                '<button type="button" class="pill' + (uiMem.importMode === 'match_standard' ? ' active' : '') + '" data-av-import-mode="match_standard">匹配归入标准6板块</button>' +
              '</div>' +
              (bc.running
                ? '<div class="fs-12 mb-2">正在批量缓存：' + bc.done + '/' + bc.total + ' 集（' + esc(bc.currentTitle) + '）</div>'
                : '') +
              '<div class="flex flex-wrap gap-1">' +
                '<button type="button" class="btn btn-xs btn-primary" id="btn-av-cache-all-idb"' + (bc.running ? ' disabled' : '') + '>📥 一键全部存本机离线库</button>' +
                (bc.running ? '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-cancel-batch-cache">⏹ 取消</button>' : '') +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-request-persist">🔒 申请防清理持久化</button>' +
                (uiMem.confirmClearIdb
                  ? '<button type="button" class="btn btn-xs btn-danger" id="btn-av-confirm-clear-idb">⚠️ 确认清空全部离线</button><button type="button" class="btn btn-xs btn-secondary" id="btn-av-cancel-clear-idb">取消</button>'
                  : '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-clear-all-idb">🗑️ 清空离线视频</button>') +
              '</div>' +
            '</div>' +

            '<div class="card" style="padding:10px 12px;">' +
              '<div class="fw-700 fs-13 mb-1">☁️ 跨端云直链 / WebDAV（2GB+ 手机电脑同看）</div>' +
              '<div class="grid grid-2" style="gap:6px;">' +
                '<select id="av-cloud-mode" class="input input-sm"><option value="none"' + (cm.mode === 'none' ? ' selected' : '') + '>仅本机模式</option><option value="base_url"' + (cm.mode === 'base_url' ? ' selected' : '') + '>直链根目录（R2/OSS/Alist）</option><option value="webdav"' + (cm.mode === 'webdav' ? ' selected' : '') + '>WebDAV 私人盘</option></select>' +
                '<input id="av-cloud-suffix" type="text" class="input input-sm" placeholder="可选查询后缀如 sign=xxx" value="' + esc(cm.querySuffix || '') + '"/>' +
              '</div>' +
              '<input id="av-cloud-baseurl" type="url" class="input input-sm mt-1" placeholder="根目录URL，如 https://cdn.xxx.com/volleyball/" value="' + esc(cm.baseUrl || '') + '"/>' +
              '<div class="grid grid-2 mt-1" style="gap:6px;">' +
                '<input id="av-webdav-user" type="text" class="input input-sm" placeholder="WebDAV账号（仅存本机）" value="' + esc(auth.user || '') + '"/>' +
                '<input id="av-webdav-pass" type="password" class="input input-sm" placeholder="密码（绝不上云）" value="' + esc(auth.pass || '') + '"/>' +
              '</div>' +
              '<div class="av-info-note fs-11 mt-1">说明：WebDAV 账号密码仅用于「存本机离线库」拉取；浏览器原生播放器直连流式播放不支持携带自定义鉴权头，双端秒播推荐使用免鉴权/带签名的 R2、OSS 或 Alist 直链。</div>' +
              '<div class="flex flex-wrap gap-1 mt-2">' +
                '<button type="button" class="btn btn-xs btn-primary" id="btn-av-save-cloud-media">保存云源配置</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-test-cloud-url">测试连通</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-export-m3u">导出 M3U 清单</button>' +
              '</div>' +
              (uiMem.cloudTestStatus ? '<div class="fs-11 mt-1 text-muted">' + esc(uiMem.cloudTestStatus) + '</div>' : '') +
            '</div>' +
          '</div>' +

          '<div class="card mt-2" style="padding:10px 12px;">' +
            '<div class="fw-600 fs-12 mb-1">📋 批量粘贴云端视频直链 / M3U 课表（支持 #EXTINF、标题 | https://… 或纯直链）</div>' +
            '<textarea id="av-bulk-urls-input" class="input av-bulk-textarea" rows="3" placeholder="01 准备姿势 | https://example.com/01.mp4&#10;02 垫球手型 | https://example.com/02.mp4">' + esc(uiMem.bulkUrlsDraft || '') + '</textarea>' +
            '<div class="flex flex-wrap items-center justify-between gap-2 mt-2">' +
              '<button type="button" class="btn btn-xs btn-primary" id="btn-av-import-bulk-urls">一键导入整套云端课表</button>' +
              '<span class="fs-11 text-muted">导入后走 CloudSync，手机和电脑打开即看</span>' +
            '</div>' +
          '</div>' +

          '<details class="fold-panel mt-2">' +
            '<summary><span>📖 2GB+ 高清课程如何实现「手机 + 电脑」都能随时看？</span></summary>' +
            '<div class="fold-panel-body fs-12" style="line-height:1.6;">' +
              '<div>• <strong>方案 A（推荐 · 一次配置双端秒播）：</strong>将整套视频放在支持直链的 Cloudflare R2（10GB 免费）/ 阿里云 OSS / 家庭 NAS / Alist 挂载网盘，在上方填入根目录 URL 或批量粘贴直链，开启 CloudSync 后手机和电脑即可同步连播与续播。</div>' +
              '<div>• <strong>方案 B（纯本机免云盘）：</strong>电脑端点击「整套导入本地视频」选文件夹即可零拷贝秒播（下次点「一键恢复目录」）；手机端全选视频后在上方点「一键全部存本机离线库」（建议先用 720P 压制节省手机空间）。</div>' +
            '</div>' +
          '</details>' +
        '</div>'
      : '';

    const addFormHtml = uiMem.showAddLesson
      ? '<div class="av-inline-form mb-3">' +
          '<div class="fw-600 fs-13 mb-2">新增自定义气排球章节</div>' +
          '<div class="grid grid-2" style="gap:8px;">' +
            '<input id="av-new-lesson-title" type="text" class="input input-sm" placeholder="章节标题，如：二传假动作二次球"/>' +
            '<select id="av-new-lesson-cat" class="input input-sm">' +
              CATEGORIES.map(function (c) { return '<option value="' + c.id + '">' + c.icon + ' ' + esc(c.name) + '</option>'; }).join('') +
            '</select>' +
          '</div>' +
          '<input id="av-new-lesson-points" type="text" class="input input-sm mt-2" placeholder="核心要点（用中文分号；隔开，可选）"/>' +
          '<div class="flex flex-wrap gap-2 mt-2">' +
            '<button type="button" class="btn btn-xs btn-primary" id="btn-av-confirm-add-lesson">保存章节</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-cancel-add-lesson">取消</button>' +
          '</div>' +
        '</div>'
      : '';

    const detailHtml = !activeLesson
      ? '<div class="card fs-13 text-muted">请先选择或新增一节课程。</div>'
      : (
        '<div class="card av-detail-card">' +
          '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
            '<div style="min-width:0;flex:1;">' +
              '<div class="flex flex-wrap items-center gap-1 fs-11 text-muted">' +
                '<span>' + esc(getCategoryMeta(activeLesson.categoryId).icon + ' ' + getCategoryMeta(activeLesson.categoryId).name) + '</span>' +
                '<span class="av-src-badge is-' + playSrc.kind + '">' + esc(playSrc.label) + '</span>' +
                (activeLesson.videoFileName ? ('<span>' + esc(activeLesson.videoFileName) + '</span>') : '') +
              '</div>' +
              '<h3 class="card-title mt-1">' + esc(activeLesson.title) + '</h3>' +
            '</div>' +
            '<div class="flex flex-wrap items-center gap-1">' +
              '<select id="av-lesson-cat-select" class="input input-sm" style="width:auto;" aria-label="归类板块">' +
                CATEGORIES.map(function (c) { return '<option value="' + c.id + '"' + (activeLesson.categoryId === c.id ? ' selected' : '') + '>' + c.icon + ' ' + esc(c.name) + '</option>'; }).join('') +
              '</select>' +
              '<span class="av-mastery-badge ' + MASTERY_CLASSES[clamp(Number(activeLesson.mastery) || 0, 0, 3)] + '">' + MASTERY_LABELS[clamp(Number(activeLesson.mastery) || 0, 0, 3)] + '</span>' +
              '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-edit-lesson">' + (uiMem.editingLessonId === activeLesson.id ? '收起编辑' : '✏️ 编辑') + '</button>' +
            '</div>' +
          '</div>' +
          (uiMem.editingLessonId === activeLesson.id
            ? '<div class="av-inline-form mb-2" id="av-edit-lesson-form">' +
                '<div class="fw-600 fs-12 mb-2">编辑章节信息（保存后跨端同步）</div>' +
                '<div class="grid grid-2" style="gap:6px;">' +
                  '<input id="av-edit-lesson-title" type="text" class="input input-sm" placeholder="章节标题" value="' + esc(activeLesson.title || '') + '"/>' +
                  '<select id="av-edit-lesson-cat" class="input input-sm">' +
                    CATEGORIES.map(function (c) { return '<option value="' + c.id + '"' + (activeLesson.categoryId === c.id ? ' selected' : '') + '>' + c.icon + ' ' + esc(c.name) + '</option>'; }).join('') +
                  '</select>' +
                '</div>' +
                '<div class="grid grid-2 mt-1" style="gap:6px;">' +
                  '<input id="av-edit-lesson-summary" type="text" class="input input-sm" placeholder="一句话简介" value="' + esc(activeLesson.summary || '') + '"/>' +
                  '<select id="av-edit-lesson-preset" class="input input-sm">' +
                    PRESET_ORDER.map(function (pid) { return '<option value="' + pid + '"' + (activeLesson.linkedPresetId === pid ? ' selected' : '') + '>配套：' + esc(AV_PRESETS[pid].name) + '</option>'; }).join('') +
                  '</select>' +
                '</div>' +
                '<textarea id="av-edit-lesson-points" class="input av-bulk-textarea mt-1" rows="2" placeholder="核心要点（每行或用中文分号；隔开）">' + esc((activeLesson.keyPoints || []).join('\n')) + '</textarea>' +
                '<textarea id="av-edit-lesson-errors" class="input av-bulk-textarea mt-1" rows="2" placeholder="常见失误（每行或用中文分号；隔开）">' + esc((activeLesson.commonErrors || []).join('\n')) + '</textarea>' +
                '<div class="flex flex-wrap gap-2 mt-2">' +
                  '<button type="button" class="btn btn-xs btn-primary" id="btn-av-save-edit-lesson">保存修改</button>' +
                  '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-cancel-edit-lesson">取消</button>' +
                '</div>' +
              '</div>'
            : '') +
          '<p class="fs-12 text-muted mb-2" style="line-height:1.5;">' + esc(activeLesson.summary || '') + ((Number(activeLesson.lastPosSec) || 0) > 2 ? (' · 上次播放 ' + fmtSec(activeLesson.lastPosSec) + (activeLesson.durationSec ? (' / ' + fmtSec(activeLesson.durationSec)) : '')) : '') + '</p>' +

          '<div class="av-player-wrap">' +
            '<video id="av-lesson-video" class="av-video' + (uiMem.mirrorLesson ? ' is-mirrored' : '') + '" controls playsinline webkit-playsinline></video>' +
            (!hasBoundSrc
              ? '<div class="av-video-placeholder">' +
                  '<div class="fs-13 fw-600 mb-1">' + (playSrc.kind === 'idb' ? '正在从本机离线库唤醒视频…' : '本设备尚未挂载此集视频') + '</div>' +
                  '<div class="fs-11 text-muted mb-2">可单集挂载、一键恢复电脑目录，或在「跨端云源」配置 R2/OSS/Alist 实现手机电脑同看</div>' +
                  '<button type="button" class="btn btn-xs btn-primary" id="btn-av-bind-single">📂 为本节选本地视频</button>' +
                '</div>'
              : '') +
          '</div>' +

          '<div class="av-player-toolbar">' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-prev-ep"' + (prevId ? '' : ' disabled') + '>⏮ 上一集</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-next-ep"' + (nextId ? '' : ' disabled') + '>下一集 ⏭</button>' +
            '<button type="button" class="btn btn-xs btn-secondary tabular" id="btn-av-cycle-speed">⏱ ' + uiMem.playbackRate + 'x</button>' +
            '<button type="button" class="btn btn-xs ' + (activeLesson.abLoop && activeLesson.abLoop.a !== null ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-set-a">设A' + (activeLesson.abLoop && activeLesson.abLoop.a !== null ? (' ' + fmtSec(activeLesson.abLoop.a)) : '') + '</button>' +
            '<button type="button" class="btn btn-xs ' + (activeLesson.abLoop && activeLesson.abLoop.b !== null ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-set-b">设B' + (activeLesson.abLoop && activeLesson.abLoop.b !== null ? (' ' + fmtSec(activeLesson.abLoop.b)) : '') + '</button>' +
            '<button type="button" class="btn btn-xs ' + (isCachedHere ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-cache-idb">' + (isCachedHere ? '💾 已缓存' : '💾 离线') + '</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-send-to-compare">🎬 去对比</button>' +
            '<button type="button" class="btn btn-xs ' + (isFocusedHere ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-toggle-focus">' + (isFocusedHere ? '📌 已设焦点' : '📌 上场焦点') + '</button>' +
          '</div>' +
          '<details class="av-tools-fold mt-1">' +
            '<summary>🛠️ 更多播控（连播 / 精确倍速 / ±帧 / 镜像 / 换视频）</summary>' +
            '<div class="av-player-toolbar">' +
              '<button type="button" class="btn btn-xs ' + (cm.autoPlayNext ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-toggle-autoplay">🔁 连播:' + (cm.autoPlayNext ? '开' : '关') + '</button>' +
              [0.25, 0.5, 0.75, 1, 1.5, 2].map(function (spd) {
                return '<button type="button" class="btn btn-xs ' + (Math.abs(uiMem.playbackRate - spd) < 0.01 ? 'btn-primary' : 'btn-secondary') + '" data-av-speed="' + spd + '">' + spd + 'x</button>';
              }).join('') +
              '<button type="button" class="btn btn-xs btn-secondary" data-av-step="-0.05">-帧</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" data-av-step="0.05">+帧</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-clear-ab">清AB</button>' +
              '<button type="button" class="btn btn-xs ' + (uiMem.mirrorLesson ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-mirror">↔ 镜像</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-bind-single-bar">📂 换视频</button>' +
            '</div>' +
          '</details>' +
          (stdRef
            ? '<details class="fold-panel mt-2"><summary><span>📖 对照「' + esc(getCategoryMeta(activeLesson.categoryId).name) + '」标准动作要点</span></summary><div class="fold-panel-body fs-12"><div class="fw-600 mb-1">' + esc(stdRef.title) + '</div><ul class="av-ul">' + (stdRef.keyPoints || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div></details>'
            : '') +

                    '<div class="mt-3">' +
            '<div class="fs-12 fw-600 mb-1">4 阶熟练度自评：</div>' +
            '<div class="pill-row">' +
              MASTERY_LABELS.map(function (lbl, idx) {
                return '<button type="button" class="pill' + ((Number(activeLesson.mastery) || 0) === idx ? ' active' : '') + '" data-av-set-mastery="' + idx + '">' + lbl + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +

          ((hasValgus && (activeLesson.categoryId === 'spike' || activeLesson.categoryId === 'block_tactics' || activeLesson.categoryId === 'footwork'))
            ? '<div class="av-posture-alert mt-2 fs-12"><strong>🩺 体态护膝联动（小腿外翻）：</strong>起跳、急停与扣球落地务必保持足三点抓地、膝盖对准第2–3脚趾软着陆，严禁直腿硬砸或膝内扣。</div>'
            : '') +
          ((hasRound && (activeLesson.categoryId === 'spike' || activeLesson.categoryId === 'serve' || activeLesson.categoryId === 'set'))
            ? '<div class="av-posture-alert mt-2 fs-12"><strong>🩺 体态护肩联动（圆肩含胸）：</strong>练球前先激活肩袖外旋并轻拉胸肌，挥臂时主动沉肩抬肘避免肩前撞击。</div>'
            : '') +

          '<div class="av-points-box mt-3">' +
            '<div class="fs-12 fw-600 mb-1">✅ 核心动作要点</div>' +
            '<ul class="av-ul fs-12">' + (activeLesson.keyPoints || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
            '<div class="fs-12 fw-600 mt-2 mb-1">⚠️ 常见失误避坑</div>' +
            '<ul class="av-ul fs-12 text-muted">' + (activeLesson.commonErrors || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
            (activeLesson.linkedPresetId && AV_PRESETS[activeLesson.linkedPresetId]
              ? '<div class="mt-2"><button type="button" class="btn btn-xs btn-primary" data-av-start-preset="' + esc(activeLesson.linkedPresetId) + '">🏋️ 一键练配套体能：' + esc(AV_PRESETS[activeLesson.linkedPresetId].name) + '</button></div>'
              : '') +
          '</div>' +

          '<div class="mt-3">' +
            '<div class="fs-12 fw-600 mb-1">⏱ 时间戳笔记（点击秒跳对应画面）</div>' +
            '<div class="flex flex-wrap gap-2">' +
              '<input id="av-note-input" type="text" class="input input-sm" style="flex:1 1 180px;min-width:0;" placeholder="记下本帧感悟，如：最后一步脚跟过渡再蹬起"/>' +
              '<button type="button" class="btn btn-xs btn-primary" id="btn-av-add-note">+ 记当前帧</button>' +
            '</div>' +
            '<div class="space-y-1 mt-2">' +
              (!(activeLesson.notes || []).length
                ? '<div class="fs-11 text-muted">暂无笔记。挂载视频播到关键瞬间点「记当前帧」即可建立错题本。</div>'
                : activeLesson.notes.map(function (nt) {
                    return '<div class="av-note-row">' +
                      '<button type="button" class="btn btn-xs btn-secondary tabular" data-av-seek-note="' + (Number(nt.timeSec) || 0) + '">▶ ' + fmtSec(nt.timeSec) + '</button>' +
                      '<span class="fs-12" style="flex:1;min-width:0;overflow-wrap:anywhere;">' + esc(nt.text) + '</span>' +
                      '<button type="button" class="btn btn-xs btn-ghost" data-av-del-note="' + esc(nt.id) + '" aria-label="删除笔记">删</button>' +
                    '</div>';
                  }).join('')) +
            '</div>' +
          '</div>' +
        '</div>'
      );

    return (
      '<div class="space-y-2">' +
        '<div class="av-top-bar">' +
          '<div class="fs-12"><strong>进度：</strong><b class="tabular">' + practicedCnt + '</b>/' + viewLessons.length + ' · 稳用 <b class="tabular">' + masteredCnt + '</b> · 离线 <b class="tabular">' + idbCnt + '</b></div>' +
          '<div class="flex flex-wrap gap-1">' +
            '<button type="button" class="btn btn-xs btn-primary" id="btn-av-pick-dir">📂 整套导入</button>' +
            '<button type="button" class="btn btn-xs ' + (uiMem.showMediaHub ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-toggle-media-hub">⚙️ 云源/离线</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-toggle-add-lesson">+ 新增</button>' +
            '<button type="button" class="btn btn-xs ' + (uiMem.manageListMode ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-toggle-manage-list">' + (uiMem.manageListMode ? '完成整理' : '✏️ 整理') + '</button>' +
          '</div>' +
          '<input id="av-batch-file-input" type="file" multiple accept="video/*" class="hidden"/>' +
          '<input id="av-single-file-input" type="file" accept="video/*" class="hidden"/>' +
        '</div>' +
        '<div class="av-control-strip">' +
          '<div class="pill-row">' +
            '<button type="button" class="pill' + (effView === 'course' ? ' active' : '') + '" data-av-view="course">原课程 (' + courseCnt + ')</button>' +
            '<button type="button" class="pill' + (effView === 'standard' ? ' active' : '') + '" data-av-view="standard">标准6板块 (' + stdCnt + ')</button>' +
            '<button type="button" class="pill' + (effView === 'all' ? ' active' : '') + '" data-av-view="all">全部 (' + allLessons.length + ')</button>' +
          '</div>' +
          '<div class="pill-row">' +
            '<button type="button" class="pill' + ((cm.sortMode || 'filename_num') === 'filename_num' ? ' active' : '') + '" data-av-sort="filename_num">🔢 序号</button>' +
            '<button type="button" class="pill' + (cm.sortMode === 'progression' ? ' active' : '') + '" data-av-sort="progression">📈 进阶</button>' +
            '<button type="button" class="pill' + (cm.sortMode === 'manual' ? ' active' : '') + '" data-av-sort="manual">✋ 手动</button>' +
          '</div>' +
        '</div>' +
        '<div class="av-search-bar">' +
          '<input id="av-lesson-search" type="search" class="input input-sm" style="flex:1 1 160px;min-width:0;" placeholder="🔍 搜索章节 / 文件名 / 要点…" value="' + esc(uiMem.searchQuery || '') + '"/>' +
          '<button type="button" class="btn btn-xs btn-ghost' + (uiMem.searchQuery ? '' : ' hidden') + '" id="btn-av-clear-search" aria-label="清空搜索">×</button>' +
          '<button type="button" class="pill' + (uiMem.onlyUnmastered ? ' active' : '') + '" id="btn-av-quick-unmastered">未掌握</button>' +
          '<button type="button" class="pill' + (uiMem.onlyPlayable ? ' active' : '') + '" id="btn-av-quick-playable">仅可播</button>' +
          '<button type="button" class="pill' + (uiMem.showFilters || activeFilterCnt > 0 ? ' active' : '') + '" id="btn-av-toggle-filters">筛选' + (activeFilterCnt > 0 ? ('(' + activeFilterCnt + ')') : '') + ' ▾</button>' +
          '<span id="av-search-count" class="fs-11 text-muted tabular">' + filtered.length + '/' + viewLessons.length + '</span>' +
        '</div>' +
        (uiMem.showFilters
          ? '<div class="av-filter-drawer" id="av-filter-drawer">' +
              '<div class="pill-row mb-1">' +
                '<button type="button" class="pill' + (uiMem.catFilter === 'all' ? ' active' : '') + '" data-av-cat="all">全部板块 (' + viewLessons.length + ')</button>' +
                CATEGORIES.map(function (c) {
                  const cnt = viewLessons.filter(function (l) { return l.categoryId === c.id; }).length;
                  return '<button type="button" class="pill' + (uiMem.catFilter === c.id ? ' active' : '') + '" data-av-cat="' + c.id + '">' + c.icon + ' ' + esc(c.name) + ' ' + cnt + '</button>';
                }).join('') +
              '</div>' +
              '<div class="flex flex-wrap items-center justify-between gap-2">' +
                '<div class="pill-row">' +
                  '<button type="button" class="pill' + (uiMem.masteryFilter === 'all' ? ' active' : '') + '" data-av-mastery-filter="all">全部熟练度</button>' +
                  MASTERY_LABELS.map(function (lbl, idx) {
                    return '<button type="button" class="pill' + (String(uiMem.masteryFilter) === String(idx) ? ' active' : '') + '" data-av-mastery-filter="' + idx + '">' + lbl + '</button>';
                  }).join('') +
                '</div>' +
                (activeFilterCnt > 0 || uiMem.onlyUnmastered || uiMem.onlyPlayable || uiMem.searchQuery
                  ? '<button type="button" class="btn btn-xs btn-ghost" id="btn-av-reset-filters">重置全部筛选</button>'
                  : '') +
              '</div>' +
            '</div>'
          : '') +
        undoHtml +
        resumeHtml +
        dirRestoreHtml +
        mediaHubHtml +
        addFormHtml +
        '<div class="av-studio-grid">' +
          '<div class="av-lesson-list space-y-2" id="av-lesson-list-slot">' +
            renderLessonListInnerHtml(av, filtered, activeLesson, cm) +
          '</div>' +
          detailHtml +
        '</div>' +
      '</div>'
    );
  }

  function renderConditioningSubtabHtml(ctx, av, prof) {
    const pm = getPreMatchStatus(ctx);
    const isPlanActive = ctx.appState.activePlanId === DUAL_PLAN_ID;
    const hasValgus = Boolean(prof && prof.issueIds && prof.issueIds.indexOf('lower_limb_valgus') !== -1);
    const hasRound = Boolean(prof && prof.issueIds && prof.issueIds.indexOf('rounded_shoulders') !== -1);
    const injuries = (ctx.appState.injuryLogs || []).slice(0, 3);
    const exMap = ctx.EXERCISE_MAP || {};

    return (
      '<div class="space-y-3">' +
        '<div class="card">' +
          '<div class="card-header">' +
            '<div><h3 class="card-title">📅 双轨日程设置（3力量 + 2气排球 + 2恢复）</h3><p class="card-sub">自定义每周固定打球日或临时约球日，系统会在赛前 24 小时自动预警防疲劳</p></div>' +
            '<button type="button" class="btn btn-xs ' + (isPlanActive ? 'btn-secondary' : 'btn-primary') + '" id="btn-av-install-plan">' + (isPlanActive ? '✅ 已启用双轨周计划' : '一键启用 3+2 双轨周计划') + '</button>' +
          '</div>' +
          '<div class="fs-12 fw-600 mb-1">每周固定气排球日：</div>' +
          '<div class="pill-row mb-3">' +
            WEEKDAY_NAMES.map(function (wn, idx) {
              const on = av.schedule.fixedWeekdays.indexOf(idx) !== -1;
              return '<button type="button" class="pill' + (on ? ' active' : '') + '" data-av-toggle-weekday="' + idx + '">' + wn + (on ? ' 🏐' : '') + '</button>';
            }).join('') +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<input id="av-upcoming-date-input" type="date" class="input input-sm" style="width:auto;" value="' + esc(addDays(ctx, getTodayStr(ctx), 1)) + '"/>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-add-upcoming">+ 添加临时约球/比赛日</button>' +
          '</div>' +
          (av.schedule.upcomingDates.length
            ? '<div class="flex flex-wrap gap-1 mt-2">' + av.schedule.upcomingDates.map(function (ds) {
                return '<span class="av-chip">' + esc(ds) + ' <button type="button" class="av-chip-del" data-av-del-upcoming="' + esc(ds) + '" aria-label="移除日期">×</button></span>';
              }).join('') + '</div>'
            : '') +
        '</div>' +

        '<div class="card' + (pm.shouldWarn ? ' av-warn-card' : '') + '">' +
          '<div class="fw-700 fs-13 mb-1">' +
            (pm.isMatchToday ? '🚨 今日有气排球日程！注意控制下肢与肩部疲劳' : (pm.isMatchTomorrow ? '⚠️ 赛前 24 小时预警：明日有气排球日程' : ('🗓 下次气排球日程：' + (pm.nextMatch ? (pm.nextMatch.date + '（' + pm.nextMatch.weekdayName + '，' + pm.nextMatch.daysAhead + '天后）') : '暂未设置')))) +
          '</div>' +
          '<div class="fs-12 text-muted mb-2">' +
            (pm.isDeloaded
              ? '✅ 今日训练已切为「赛前轻负荷神经激活」，保留状态不耗竭。'
              : (pm.shouldWarn ? '建议避开大重量腿部/过头推力竭组，可一键减载为「神经激活」或将今日课表与休息日对调。' : '当前距下次打球大于 24 小时，可按原定力量分化稳步渐进。')) +
          '</div>' +
          (pm.shouldWarn
            ? '<div class="flex flex-wrap gap-2">' +
                '<button type="button" class="btn btn-xs btn-primary" id="btn-av-apply-deload">⚡ 一键切赛前轻负荷激活</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-swap-day">🔄 与休息/非练腿日对调</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" data-av-start-preset="av_pre_warmup">🔥 场前激活热身</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-voice-brief">🎙️ 场前60秒语音</button>' +
              '</div>'
            : '<div class="flex flex-wrap gap-2">' +
                '<button type="button" class="btn btn-xs btn-primary" data-av-start-preset="av_pre_warmup">🔥 场前10分钟激活热身</button>' +
                '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-voice-brief">🎙️ 场前60秒语音提词</button>' +
              '</div>' +
              '<details class="fold-panel mt-2">' +
                '<summary><span>⚙️ 手动赛前减载 / 调休（非赛前日一般无需操作）</span></summary>' +
                '<div class="fold-panel-body flex flex-wrap gap-2">' +
                  '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-apply-deload">⚡ 一键切赛前轻负荷激活</button>' +
                  '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-swap-day">🔄 与休息/非练腿日对调</button>' +
                '</div>' +
              '</details>') +
        '</div>' +

        '<div class="card av-shield-card">' +
          '<div class="fw-700 fs-13 mb-1">🩺 体态与伤病护航（联动「体态评估」档案）</div>' +
          (hasValgus || hasRound || injuries.length
            ? '<ul class="av-ul fs-12">' +
                (hasValgus ? '<li><strong>下肢力线不正 / 小腿外翻：</strong>已自动在扣球落地与弹跳模块置顶「足三点抓地 + 膝盖对准第2–3脚趾缓冲」提示，并推荐先练「弹跳爆发与落地护膝」。</li>' : '') +
                (hasRound ? '<li><strong>圆肩含胸：</strong>已自动在扣球挥臂与发球模块置顶「肩袖外旋预激活 + 沉肩抬肘」提示，降低肩峰撞击风险。</li>' : '') +
                injuries.map(function (ij) { return '<li><strong>伤病备忘：</strong>' + esc(ij.part || ij.area || '') + ' · ' + esc(ij.note || ij.trigger || '注意无痛幅度') + '</li>'; }).join('') +
              '</ul>'
            : '<div class="fs-12 text-muted">当前未检出明显下肢外翻/圆肩高风险信号；前往「体态评估」完成站姿/坐姿拍照评估后，此处将自动联动预警。</div>') +
        '</div>' +

        '<div class="grid grid-2" style="gap:10px;">' +
          PRESET_ORDER.map(function (pid) {
            const p = AV_PRESETS[pid];
            return (
              '<div class="card av-preset-card">' +
                '<div class="flex items-center justify-between gap-2 mb-1">' +
                  '<span class="fw-700 fs-13">' + esc(p.name) + '</span>' +
                  '<span class="badge badge-primary">' + esc(p.badge) + ' · ' + p.minutes + '分</span>' +
                '</div>' +
                '<p class="fs-12 text-muted mb-2" style="line-height:1.45;">' + esc(p.desc) + '</p>' +
                '<div class="flex flex-wrap gap-1 mb-2">' +
                  p.exercises.map(function (it) {
                    const ex = exMap[it.exerciseId];
                    const nm = ex ? ex.name.split('（')[0] : it.exerciseId;
                    return '<button type="button" class="btn btn-xs btn-secondary" data-open-ex="' + esc(it.exerciseId) + '">' + esc(nm) + '</button>';
                  }).join('') +
                '</div>' +
                '<button type="button" class="btn btn-sm btn-primary" style="width:100%;" data-av-start-preset="' + esc(pid) + '">一键加载至训练打卡</button>' +
              '</div>'
            );
          }).join('') +
        '</div>' +
      '</div>'
    );
  }

  function renderCompareSubtabHtml(av) {
    const isMob = typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth <= 768;
    const layout = uiMem.cmpLayout || (isMob ? 'stack' : 'side');
    const playableRefs = (av.lessons || []).filter(function (l) {
      return getLessonPlaybackSource(l, av).kind !== 'none';
    });
    const curRefLessonId = (compareRefMount && compareRefMount.lessonId) || '';
    return (
      '<div class="space-y-3">' +
        '<div class="card">' +
          '<div class="flex flex-wrap items-center gap-2 mb-2">' +
            '<select id="av-cmp-mode-select" class="input input-sm" style="flex:1 1 220px;min-width:0;" aria-label="动作分析模式">' +
              Object.keys(COMPARE_MODES).map(function (k) {
                return '<option value="' + k + '"' + (uiMem.cmpMode === k ? ' selected' : '') + '>' + esc(COMPARE_MODES[k].label) + '</option>';
              }).join('') +
            '</select>' +
            '<button type="button" class="pill' + (layout === 'side' ? ' active' : '') + '" data-av-cmp-layout="side">左右并排</button>' +
            '<button type="button" class="pill' + (layout === 'stack' ? ' active' : '') + '" data-av-cmp-layout="stack">上下分屏</button>' +
          '</div>' +
          '<div class="av-player-toolbar">' +
            '<button type="button" class="btn btn-xs btn-primary" id="btn-av-cmp-play">⏯ 同步播放/暂停</button>' +
            [0.25, 0.5, 0.75, 1].map(function (sp) {
              return '<button type="button" class="btn btn-xs ' + (Math.abs(uiMem.cmpSpeed - sp) < 0.01 ? 'btn-primary' : 'btn-secondary') + '" data-av-cmp-speed="' + sp + '">' + sp + 'x</button>';
            }).join('') +
            '<button type="button" class="btn btn-xs btn-secondary" data-av-cmp-step="-0.05">⏮ -帧</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" data-av-cmp-step="0.05">+帧 ⏭</button>' +
            '<button type="button" class="btn btn-xs ' + (Math.abs(uiMem.cmpSyncOffsetSec) > 0.01 ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-cmp-sync-mark">🔗 对齐击球帧' + (Math.abs(uiMem.cmpSyncOffsetSec) > 0.01 ? (' (' + (uiMem.cmpSyncOffsetSec > 0 ? '+' : '') + round1(uiMem.cmpSyncOffsetSec) + 's)') : '') + '</button>' +
            (Math.abs(uiMem.cmpSyncOffsetSec) > 0.01 ? '<button type="button" class="btn btn-xs btn-ghost" id="btn-av-cmp-sync-reset">清偏移</button>' : '') +
            '<button type="button" class="btn btn-xs ' + (uiMem.cmpLoopA !== null ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-cmp-set-a">A</button>' +
            '<button type="button" class="btn btn-xs ' + (uiMem.cmpLoopB !== null ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-cmp-set-b">B</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-cmp-clear-ab">清AB</button>' +
            '<button type="button" class="btn btn-xs ' + (uiMem.cmpMirrorRef ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-cmp-mirror-ref">教学镜像</button>' +
            '<button type="button" class="btn btn-xs ' + (uiMem.cmpMirrorSelf ? 'btn-primary' : 'btn-secondary') + '" id="btn-av-cmp-mirror-self">自拍镜像</button>' +
          '</div>' +
        '</div>' +

        '<div class="av-compare-grid' + (layout === 'side' ? ' is-side' : '') + '">' +
          '<div class="card av-cmp-pane">' +
            '<div class="flex flex-wrap items-center justify-between gap-2 mb-1">' +
              '<span class="fw-600 fs-12" style="min-width:0;overflow-wrap:anywhere;">📘 教学参考视频' + (compareRefMount ? (' · ' + esc(compareRefMount.name)) : '') + '</span>' +
              '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-cmp-ref-pick">选本地文件</button>' +
            '</div>' +
            '<select id="av-cmp-ref-lesson-select" class="input input-sm mb-1" aria-label="从课程库选参考视频">' +
              '<option value="">-- 从已有课程库直接选参考视频 (' + playableRefs.length + ' 可播) --</option>' +
              playableRefs.map(function (l) {
                return '<option value="' + esc(l.id) + '"' + (curRefLessonId === l.id ? ' selected' : '') + '>' + esc(l.title) + '</option>';
              }).join('') +
            '</select>' +
            '<input id="av-cmp-ref-file" type="file" accept="video/*" class="hidden"/>' +
            '<div class="av-player-wrap"><video id="av-cmp-ref-video" class="av-video' + (uiMem.cmpMirrorRef ? ' is-mirrored' : '') + '" controls playsinline muted webkit-playsinline></video></div>' +
          '</div>' +

          '<div class="card av-cmp-pane">' +
            '<div class="flex items-center justify-between gap-2 mb-1">' +
              '<span class="fw-600 fs-12">📱 我的自拍视频' + (compareSelfMount ? (' · ' + esc(compareSelfMount.name)) : '') + '</span>' +
              '<button type="button" class="btn btn-xs btn-primary" id="btn-av-cmp-self-pick">选/拍自拍视频</button>' +
            '</div>' +
            '<input id="av-cmp-self-file" type="file" accept="video/*" class="hidden"/>' +
            '<div class="av-player-wrap">' +
              '<video id="av-cmp-self-video" class="av-video' + (uiMem.cmpMirrorSelf ? ' is-mirrored' : '') + '" controls playsinline webkit-playsinline></video>' +
              '<canvas id="av-compare-overlay" class="av-overlay-canvas"></canvas>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="card">' +
          '<div class="flex flex-wrap gap-2 mb-2">' +
            '<button type="button" class="btn btn-sm btn-primary" id="btn-av-analyze-pose"' + (uiMem.cmpPoseLoading ? ' disabled' : '') + '>' + (uiMem.cmpPoseLoading ? '正在加载骨架模型…' : '🦴 端侧骨架检测（当前帧）') + '</button>' +
            '<button type="button" class="btn btn-sm btn-secondary" id="btn-av-ai-critique"' + (uiMem.cmpAiLoading ? ' disabled' : '') + '>' + (uiMem.cmpAiLoading ? 'AI 分析中…' : '🤖 AI 教练关键帧精评') + '</button>' +
            '<button type="button" class="btn btn-sm btn-secondary" id="btn-av-save-review">💾 存档本次复盘</button>' +
          '</div>' +
          (uiMem.cmpPoseError ? '<div class="av-err-box fs-12 mb-2">' + esc(uiMem.cmpPoseError) + '</div>' : '') +
          (uiMem.cmpPoseResult && uiMem.cmpPoseResult.ok
            ? '<div class="av-result-box mb-2">' +
                '<div class="fw-700 fs-13 mb-1">🦴 骨架测角结果（评分 ' + uiMem.cmpPoseResult.score + ' 分）</div>' +
                '<div class="grid grid-3" style="gap:6px;">' + uiMem.cmpPoseResult.metrics.map(function (m) {
                  return '<div class="av-metric-pill"><div class="fs-11 text-muted">' + esc(m.label) + '</div><div class="fw-700 tabular fs-13">' + esc(m.value) + '</div><div class="fs-11 text-muted">目标 ' + esc(m.target) + '</div></div>';
                }).join('') + '</div>' +
                '<ul class="av-ul fs-12 mt-2">' + uiMem.cmpPoseResult.alerts.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' +
              '</div>'
            : '') +
          (uiMem.cmpAiError ? '<div class="av-err-box fs-12 mb-2">' + esc(uiMem.cmpAiError) + '</div>' : '') +
          (uiMem.cmpAiReport ? '<div class="av-ai-box fs-12 mb-2"><div class="fw-700 mb-1">🤖 AI 教练精评</div><div style="white-space:pre-wrap;line-height:1.55;">' + esc(uiMem.cmpAiReport) + '</div></div>' : '') +
          (uiMem.cmpKeyframes.length
            ? '<div class="av-kf-strip">' + uiMem.cmpKeyframes.map(function (u) { return '<img src="' + u + '" alt="复盘关键帧" class="av-kf-img"/>'; }).join('') + '</div>'
            : '') +
        '</div>' +

        '<div class="card">' +
          '<div class="fw-700 fs-13 mb-2">🗂 历史动作复盘记录（' + (av.reviewLogs || []).length + '）</div>' +
          (!(av.reviewLogs || []).length
            ? '<div class="fs-12 text-muted">暂无复盘存档。完成骨架分析或 AI 精评后点击「存档本次复盘」即可记录进步轨迹。</div>'
            : '<div class="space-y-2">' + av.reviewLogs.slice().reverse().map(function (rv) {
                return '<div class="av-log-row">' +
                  '<div style="flex:1;min-width:0;">' +
                    '<div class="fs-12 fw-600">' + esc(rv.date) + ' · ' + esc((COMPARE_MODES[rv.modeId] && COMPARE_MODES[rv.modeId].label.split('（')[0]) || rv.modeId) + (rv.score ? (' · ' + rv.score + '分') : '') + '</div>' +
                    '<div class="fs-12 text-muted mt-1" style="white-space:pre-wrap;overflow-wrap:anywhere;">' + esc(rv.summary || '') + '</div>' +
                  '</div>' +
                  '<button type="button" class="btn btn-xs btn-ghost" data-av-del-review="' + esc(rv.id) + '">删</button>' +
                '</div>';
              }).join('') + '</div>') +
        '</div>' +
      '</div>'
    );
  }

  function renderMatchesSubtabHtml(ctx, av, prof) {
    const rec = computeSmartRecommendations(av, prof);
    const d = uiMem.matchDraft;
    const today = getTodayStr(ctx);
    const logs = (av.matchLogs || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    const focusLessons = (av.courtFocusIds || []).map(function (id) {
      return (av.lessons || []).find(function (l) { return l.id === id; });
    }).filter(Boolean);
    const isEditingMatch = Boolean(uiMem.editingMatchId);

    return (
      '<div class="space-y-3">' +
        '<div class="card av-focus-card" id="av-court-focus-card">' +
          '<div class="flex flex-wrap items-center justify-between gap-2 mb-2">' +
            '<div><div class="fw-700 fs-13">📌 今日上场任务卡（' + focusLessons.length + '/3 个焦点动作）</div><div class="fs-11 text-muted">看课时点「上场焦点」即可固定在此，赛前一键语音播报</div></div>' +
            '<div class="flex flex-wrap gap-1">' +
              '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-voice-brief">🎙️ 播报上场提词</button>' +
              (!focusLessons.length && rec.lessons[0]
                ? '<button type="button" class="btn btn-xs btn-primary" id="btn-av-pin-recommended">+ 加入推荐动作</button>'
                : '') +
            '</div>' +
          '</div>' +
          (!focusLessons.length
            ? '<div class="fs-12 text-muted">尚未锁定上场焦点。可点右上角把推荐动作加入，或在「技术视频库」挑选 1–3 节重点动作。</div>'
            : '<div class="space-y-2">' + focusLessons.map(function (fl) {
                const mCls = MASTERY_CLASSES[clamp(Number(fl.mastery) || 0, 0, 3)];
                const kp = (fl.keyPoints && fl.keyPoints[0]) ? fl.keyPoints[0] : (fl.summary || '');
                return '<div class="av-focus-row">' +
                  '<div style="flex:1;min-width:0;">' +
                    '<div class="flex flex-wrap items-center gap-1"><span class="fw-600 fs-12">' + esc(fl.title) + '</span><span class="av-mastery-badge ' + mCls + '">' + MASTERY_LABELS[clamp(Number(fl.mastery) || 0, 0, 3)] + '</span></div>' +
                    '<div class="fs-11 text-muted mt-1" style="overflow-wrap:anywhere;">' + esc(kp) + '</div>' +
                  '</div>' +
                  '<div class="flex flex-wrap items-center gap-1">' +
                    '<button type="button" class="btn btn-xs btn-secondary" data-av-jump-lesson="' + esc(fl.id) + '">📺</button>' +
                    '<button type="button" class="btn btn-xs btn-secondary" data-av-focus-mastery="' + esc(fl.id) + ':2">做出</button>' +
                    '<button type="button" class="btn btn-xs btn-primary" data-av-focus-mastery="' + esc(fl.id) + ':3">稳用</button>' +
                    '<button type="button" class="btn btn-xs btn-ghost" data-av-remove-focus="' + esc(fl.id) + '" aria-label="移出焦点">×</button>' +
                  '</div>' +
                '</div>';
              }).join('') + '</div>') +
        '</div>' +

        '<div class="card av-rec-card">' +
          '<div class="fw-700 fs-13 mb-1">🧠 实战失误 → 课程 & 体能自动闭环推荐</div>' +
          '<div class="fs-12 text-muted mb-2">' +
            (rec.topErrLabels.length ? ('近期高频失误：' + esc(rec.topErrLabels.join('、')) + '。') : '结合你当前课程熟练度与体态档案生成：') +
          '</div>' +
          '<div class="flex flex-wrap gap-2">' +
            rec.lessons.map(function (l) {
              return '<button type="button" class="btn btn-xs btn-secondary" data-av-jump-lesson="' + esc(l.id) + '">📺 回看：' + esc(l.title.slice(0, 14)) + '</button>';
            }).join('') +
            '<button type="button" class="btn btn-xs btn-primary" data-av-start-preset="' + esc(rec.preset.id) + '">🏋️ 补强：' + esc(rec.preset.name) + '</button>' +
          '</div>' +
        '</div>' +

        '<div class="split-layout">' +
          '<div class="card">' +
            '<div class="card-header">' +
              '<div><h3 class="card-title">' + (isEditingMatch ? '✏️ 编辑约球记录' : '30 秒约球实战打卡') + '</h3><p class="card-sub">' + (isEditingMatch ? '保存后将同步更新对应的球类消耗记录' : '保存后自动写入气排球球类消耗、疲劳恢复图与青莲渡修为 EXP') + '</p></div>' +
              (isEditingMatch ? '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-cancel-edit-match">取消编辑</button>' : '') +
            '</div>' +
            (isEditingMatch ? '<div class="av-edit-banner fs-12 mb-2">正在修改历史约球记录，提交后不会重复新增消耗。</div>' : '') +
            '<div class="grid grid-3" style="gap:8px;">' +
              '<div class="form-group"><label class="form-label" for="av-match-date">日期</label><input id="av-match-date" type="date" class="input input-sm" value="' + esc(d.date || today) + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="av-match-min">时长(分)</label><input id="av-match-min" type="number" min="10" max="360" class="input input-sm tabular" value="' + (d.minutes || 60) + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="av-match-intensity">对抗强度</label><select id="av-match-intensity" class="input input-sm"><option value="light"' + (d.intensity === 'light' ? ' selected' : '') + '>轻松局</option><option value="moderate"' + (d.intensity === 'moderate' ? ' selected' : '') + '>常规对抗</option><option value="high"' + (d.intensity === 'high' ? ' selected' : '') + '>高强度比赛</option></select></div>' +
            '</div>' +
            '<div class="grid grid-2 mt-2" style="gap:8px;">' +
              '<div class="form-group"><label class="form-label" for="av-match-wins">胜局</label><input id="av-match-wins" type="number" min="0" max="30" class="input input-sm tabular" value="' + d.wins + '"/></div>' +
              '<div class="form-group"><label class="form-label" for="av-match-losses">负局</label><input id="av-match-losses" type="number" min="0" max="30" class="input input-sm tabular" value="' + d.losses + '"/></div>' +
            '</div>' +

            '<div class="mt-2 space-y-1">' +
              '<div class="fs-12 fw-600">5 项技术今日手感（1–5 分）：</div>' +
              SKILL_AXES.map(function (ax) {
                const cur = Number(d.ratings[ax.key]) || 3;
                return '<div class="av-rate-row">' +
                  '<span class="fs-12 av-rate-lbl">' + esc(ax.label) + '</span>' +
                  '<div class="flex gap-1">' + [1,2,3,4,5].map(function (v) {
                    return '<button type="button" class="btn btn-xs ' + (cur === v ? 'btn-primary' : 'btn-secondary') + '" data-av-rate="' + ax.key + ':' + v + '">' + v + '</button>';
                  }).join('') + '</div>' +
                '</div>';
              }).join('') +
            '</div>' +

            '<div class="mt-2">' +
              '<div class="fs-12 fw-600 mb-1">高频失误标签（点选触发自动复盘推荐）：</div>' +
              '<div class="flex flex-wrap gap-1">' +
                ERROR_TAGS.map(function (t) {
                  const on = d.errorTags.indexOf(t.id) !== -1;
                  return '<button type="button" class="pill' + (on ? ' active' : '') + '" data-av-err-tag="' + t.id + '">' + esc(t.label) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +

            '<details class="fold-panel mt-2">' +
              '<summary><span>➕ 展开局间精确技术计数器（可选）</span></summary>' +
              '<div class="fold-panel-body grid grid-2" style="gap:6px;">' +
                [
                  ['serveAce', '发球得分 ACE'], ['serveErr', '发球失误'],
                  ['bumpOk', '一传到位'], ['bumpErr', '一传失误'],
                  ['spikeKill', '扣球得分'], ['spikeErr', '扣球失误'],
                  ['blockTouch', '拦网有效触球']
                ].map(function (pair) {
                  const k = pair[0], lbl = pair[1];
                  return '<div class="av-cnt-row">' +
                    '<span class="fs-12">' + esc(lbl) + '</span>' +
                    '<div class="flex items-center gap-1">' +
                      '<button type="button" class="btn btn-xs btn-secondary" data-av-counter="' + k + ':-1">-</button>' +
                      '<span class="tabular fw-700 fs-12" style="min-width:20px;text-align:center;">' + (d.counters[k] || 0) + '</span>' +
                      '<button type="button" class="btn btn-xs btn-secondary" data-av-counter="' + k + ':1">+</button>' +
                    '</div>' +
                  '</div>';
                }).join('') +
              '</div>' +
            '</details>' +

            '<input id="av-match-note" type="text" class="input input-sm mt-2" placeholder="一句话复盘（如：第二局开始落地注意膝对脚趾舒服很多）" value="' + esc(d.note || '') + '"/>' +
            '<button type="button" class="btn btn-sm btn-primary mt-2" style="width:100%;" id="btn-av-save-match">' + (isEditingMatch ? '✓ 保存修改并同步消耗' : '✓ 保存约球记录并同步消耗/疲劳') + '</button>' +
          '</div>' +

          '<div class="card">' +
            '<div class="card-header">' +
              '<div><h3 class="card-title">5 项技术手感雷达（近 10 场均值）</h3><p class="card-sub">累计实战 ' + logs.length + ' 场</p></div>' +
              '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-export-csv">导出战绩CSV</button>' +
            '</div>' +
            '<div style="display:flex;justify-content:center;">' + renderSkillRadarSvg(rec.averages) + '</div>' +
            renderProgressTrendSvg(av.matchLogs, av.reviewLogs) +
            '<div class="space-y-2 mt-2">' +
              (!logs.length
                ? '<div class="fs-12 text-muted" style="text-align:center;">记录第一场约球后自动生成雷达均值曲线与失误闭环。</div>'
                : logs.slice(0, 12).map(function (m) {
                    const c = m.counters || {};
                    const hasCnt = (c.serveAce || c.bumpOk || c.spikeKill || c.blockTouch);
                    return '<div class="av-log-row">' +
                      '<div style="flex:1;min-width:0;">' +
                        '<div class="fs-12 fw-600">' + esc(m.date) + ' · ' + m.wins + '胜' + m.losses + '负 · ' + m.minutes + '分 · -' + m.kcal + 'kcal</div>' +
                        (hasCnt ? '<div class="fs-11 text-muted tabular">ACE ' + (c.serveAce || 0) + ' / 一传到位 ' + (c.bumpOk || 0) + ' / 扣得 ' + (c.spikeKill || 0) + ' / 拦触 ' + (c.blockTouch || 0) + '</div>' : '') +
                        (m.errorTags && m.errorTags.length ? '<div class="fs-11 text-muted">失误：' + esc(m.errorTags.map(function (id) { const f = ERROR_TAGS.find(function (t) { return t.id === id; }); return f ? f.label : id; }).join('、')) + '</div>' : '') +
                        (m.note ? '<div class="fs-12 mt-1" style="overflow-wrap:anywhere;">' + esc(m.note) + '</div>' : '') +
                      '</div>' +
                      '<div class="flex items-center gap-1">' +
                        '<button type="button" class="btn btn-xs btn-ghost" data-av-edit-match="' + esc(m.id) + '">改</button>' +
                        '<button type="button" class="btn btn-xs btn-ghost" data-av-del-match="' + esc(m.id) + '">删</button>' +
                      '</div>' +
                    '</div>';
                  }).join('')) +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderTabHtml(ctx) {
    if (!ctx || !ctx.appState) return '';
    const av = ensureAvState(ctx.appState);
    const prof = (ctx.PA && ctx.PA.resolveUserPostureProfile) ? ctx.PA.resolveUserPostureProfile(ctx.appState, ctx.uiState) : null;
    const sub = (ctx.uiState && ctx.uiState.avSubTab) || 'courses';
    let bodyHtml = '';
    if (sub === 'conditioning') bodyHtml = renderConditioningSubtabHtml(ctx, av, prof);
    else if (sub === 'compare') bodyHtml = renderCompareSubtabHtml(av);
    else if (sub === 'matches') bodyHtml = renderMatchesSubtabHtml(ctx, av, prof);
    else bodyHtml = renderCoursesSubtabHtml(ctx, av, prof);

    return (
      '<div class="space-y-4" id="av-workbench-root">' +
        '<div class="card av-hero-card">' +
          '<div class="card-header">' +
            '<div>' +
              '<h2 class="card-title">🏐 气排球技术与专项体能工作台</h2>' +
              '<p class="card-sub">本地教学视频精研 · 3+2 双轨体能与赛前 24h 减载 · 双屏对比骨架/AI复盘 · 实战闭环</p>' +
            '</div>' +
          '</div>' +
          '<div class="pill-row">' +
            '<button type="button" class="pill' + (sub === 'courses' ? ' active' : '') + '" data-av-sub="courses">📚 技术视频库</button>' +
            '<button type="button" class="pill' + (sub === 'conditioning' ? ' active' : '') + '" data-av-sub="conditioning">🏋️ 专项体能与减载</button>' +
            '<button type="button" class="pill' + (sub === 'compare' ? ' active' : '') + '" data-av-sub="compare">🎬 自拍对比复盘</button>' +
            '<button type="button" class="pill' + (sub === 'matches' ? ' active' : '') + '" data-av-sub="matches">📊 实战与统计</button>' +
          '</div>' +
        '</div>' +
        bodyHtml +
      '</div>'
    );
  }

  function renderDashboardWidgetHtml(ctx) {
    if (!ctx || !ctx.appState) return '';
    const av = ensureAvState(ctx.appState);
    const pm = getPreMatchStatus(ctx);
    const prof = (ctx.PA && ctx.PA.resolveUserPostureProfile) ? ctx.PA.resolveUserPostureProfile(ctx.appState, ctx.uiState) : null;
    const rec = computeSmartRecommendations(av, prof);
    const mastered = (av.lessons || []).filter(function (l) { return Number(l.mastery) >= 3; }).length;
    const pinnedFirst = (av.courtFocusIds || []).map(function (id) {
      return (av.lessons || []).find(function (l) { return l.id === id; });
    }).filter(Boolean)[0] || null;
    const focusLine = pinnedFirst ? ('本周焦点：' + pinnedFirst.title) : ('推荐精练：' + (rec.lessons[0] ? rec.lessons[0].title : '基础低重心准备姿势'));
    return (
      '<div class="card av-dash-card" id="av-dashboard-widget">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div style="min-width:0;flex:1;">' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<span class="fw-700 fs-13">🏐 气排球双轨进度</span>' +
              (pm.isMatchToday ? '<span class="badge badge-warning">今日打球日</span>' : (pm.isMatchTomorrow ? '<span class="badge badge-warning">明日打球 · 赛前24h</span>' : (pm.nextMatch ? '<span class="badge">下次 ' + esc(pm.nextMatch.weekdayName) + '</span>' : ''))) +
            '</div>' +
            '<div class="fs-12 text-muted mt-1">实战稳用 <b class="tabular">' + mastered + '/' + (av.lessons || []).length + '</b> 节 · ' + esc(focusLine) + '</div>' +
          '</div>' +
          '<div class="flex flex-wrap gap-1">' +
            '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-voice-brief">🎙️ 场前语音</button>' +
            '<button type="button" class="btn btn-xs btn-primary" data-goto-tab="air_volleyball">进入气排球 →</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderWorkoutPreMatchBannerHtml(ctx) {
    const pm = getPreMatchStatus(ctx);
    if (!pm.shouldWarn) return '';
    return (
      '<div class="av-prematch-banner" id="av-prematch-banner">' +
        '<div style="flex:1;min-width:0;">' +
          '<strong>🏐 ' + (pm.isMatchToday ? '今日气排球日防疲劳提醒：' : '赛前 24 小时提醒：') + '</strong>' +
          '<span>' + (pm.hasHeavyLegOrShoulder ? '当前计划含下肢/重推负荷，建议切为轻负荷神经激活或与休息日对调，保护起跳与膝踝！' : '可按轻中强度完成，留足恢复精力迎接气排球。') + '</span>' +
        '</div>' +
        '<div class="flex flex-wrap gap-1">' +
          '<button type="button" class="btn btn-xs btn-primary" id="btn-av-apply-deload">切赛前轻负荷</button>' +
          '<button type="button" class="btn btn-xs btn-secondary" id="btn-av-swap-day">调换休息日</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderPlansDualTrackCardHtml(ctx) {
    if (!ctx || !ctx.appState) return '';
    const av = ensureAvState(ctx.appState);
    const wdList = sanitizeMatchWeekdays(av.schedule.fixedWeekdays);
    const wdText = wdList.map(function (i) { return WEEKDAY_NAMES[i]; }).join('/');
    const isAct = ctx.appState.activePlanId === DUAL_PLAN_ID;
    return (
      '<div class="card av-plan-promo" id="av-plans-dual-card">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div style="flex:1;min-width:0;">' +
            '<div class="fw-700 fs-13">🏐 气排球双轨专项周计划（动态匹配打球日）</div>' +
            '<div class="fs-12 text-muted mt-1">气排球日：' + esc(wdText) + ' · 自动排布下肢护膝、肩袖防伤与核心抗旋（优先错开 48h）</div>' +
          '</div>' +
          '<div class="flex flex-wrap gap-1">' +
            '<button type="button" class="btn btn-xs ' + (isAct ? 'btn-secondary' : 'btn-primary') + '" id="btn-av-install-plan">' + (isAct ? '✅ 启用中' : '一键启用双轨计划') + '</button>' +
            '<button type="button" class="btn btn-xs btn-secondary" data-goto-tab="air_volleyball">去气排球专区</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // ==================================================================
  // Lifecycle: Media Binding & Cleanup
  // ==================================================================
  function bindVideoElement(el, url, rate, loopGetter, lessonOpts) {
    if (!el) return;
    const urlChanged = Boolean(url && el.getAttribute('data-av-bound-url') !== url);
    if (urlChanged) {
      try { el.src = url; el.setAttribute('data-av-bound-url', url); } catch (e) {}
    }
    try { el.playbackRate = rate; } catch (e) {}
    el.__avLoopGetter = loopGetter;
    el.__avLessonOpts = lessonOpts || null;
    if (!el.__avLoopBound) {
      el.__avLoopBound = true;
      if (typeof el.addEventListener === 'function') {
        el.addEventListener('loadedmetadata', function () {
          const opts = el.__avLessonOpts;
          if (opts && opts.lesson && opts.lesson.id !== resumeAppliedLessonId) {
            resumeAppliedLessonId = opts.lesson.id;
            const dur = Number(el.duration) || 0;
            if (dur > 0) opts.lesson.durationSec = Math.round(dur * 10) / 10;
            const lp = Number(opts.lesson.lastPosSec) || 0;
            if (lp > 2 && (dur === 0 || lp < dur - 3)) {
              try { el.currentTime = lp; } catch (e) {}
            }
          }
          if (pendingAutoPlay) {
            pendingAutoPlay = false;
            if (typeof el.play === 'function') try { const pr = el.play(); if (pr && typeof pr.catch === 'function') pr.catch(function () {}); } catch (e) {}
          }
        });
        el.addEventListener('timeupdate', function () {
          const ab = el.__avLoopGetter ? el.__avLoopGetter() : null;
          if (ab && ab.a !== null && ab.b !== null && ab.b > ab.a && el.currentTime >= ab.b) {
            try { el.currentTime = ab.a; } catch (e) {}
            if (el.__avLessonOpts && typeof el.__avLessonOpts.onLoopWrap === 'function') {
              try { el.__avLessonOpts.onLoopWrap(ab.a); } catch (e) {}
            }
            return;
          }
          const opts = el.__avLessonOpts;
          if (opts && opts.lesson && opts.ctx && Date.now() - lastProgressSaveTs > 5000) {
            lastProgressSaveTs = Date.now();
            opts.lesson.lastPosSec = round1(el.currentTime || 0);
            if (Number(el.duration) > 0) opts.lesson.durationSec = round1(el.duration);
            const avSt = touchAv(opts.ctx.appState);
            if (avSt && avSt.cloudMedia) avSt.cloudMedia.lastPlayedLessonId = opts.lesson.id;
            if (opts.ctx.persistState) opts.ctx.persistState();
          }
        });
        el.addEventListener('pause', function () {
          const opts = el.__avLessonOpts;
          if (opts && opts.lesson && opts.ctx && (Number(el.currentTime) || 0) > 0.5) {
            opts.lesson.lastPosSec = round1(el.currentTime || 0);
            if (Number(el.duration) > 0) opts.lesson.durationSec = round1(el.duration);
            const avSt = touchAv(opts.ctx.appState);
            if (avSt && avSt.cloudMedia) avSt.cloudMedia.lastPlayedLessonId = opts.lesson.id;
            if (opts.ctx.persistState) opts.ctx.persistState();
          }
        });
        el.addEventListener('ended', function () {
          const opts = el.__avLessonOpts;
          if (!opts || !opts.lesson || !opts.ctx) return;
          const ab = el.__avLoopGetter ? el.__avLoopGetter() : null;
          if (ab && ab.a !== null && ab.b !== null) return;
          opts.lesson.lastPosSec = 0;
          const avSt = touchAv(opts.ctx.appState);
          if (avSt && avSt.cloudMedia && avSt.cloudMedia.autoPlayNext) {
            const nxt = getAdjacentLessonId(avSt, opts.lesson.id, 1, undefined, true);
            if (nxt && nxt !== opts.lesson.id) {
              uiMem.selectedLessonId = nxt;
              avSt.cloudMedia.lastPlayedLessonId = nxt;
              pendingAutoPlay = true;
              resumeAppliedLessonId = '';
              if (opts.ctx.persistState) opts.ctx.persistState();
              if (opts.ctx.renderApp) opts.ctx.renderApp();
            }
          }
        });
      }
    } else if (urlChanged && pendingAutoPlay && typeof el.play === 'function') {
      pendingAutoPlay = false;
      try { const pr = el.play(); if (pr && typeof pr.catch === 'function') pr.catch(function () {}); } catch (e) {}
    }
  }

  function afterRender(ctx) {
    if (typeof document === 'undefined' || !ctx || !ctx.appState) return;
    const av = ensureAvState(ctx.appState);
    if (!uiMem.idbScanned) refreshIdbInventory(ctx);
    const sub = (ctx.uiState && ctx.uiState.avSubTab) || 'courses';
    if (sub === 'courses') {
      const lesson = av.lessons.find(function (l) { return l.id === uiMem.selectedLessonId; });
      const vid = document.getElementById('av-lesson-video');
      if (lesson && vid) {
        const lOpts = { lesson: lesson, ctx: ctx };
        const m = videoMounts.get(lesson.id);
        const cloudUrl = resolveCloudStreamUrl(lesson, av.cloudMedia);
        if (m && m.url) {
          bindVideoElement(vid, m.url, uiMem.playbackRate, function () { return lesson.abLoop; }, lOpts);
        } else if (uiMem.idbInventory.has(lesson.id)) {
          idbGet('videos', lesson.id).then(function (rec) {
            if (rec && rec.blob && !videoMounts.has(lesson.id)) {
              const url = safeCreateObjectUrl(rec.blob);
              videoMounts.set(lesson.id, { url: url, name: rec.name || lesson.videoFileName, size: rec.size || 0, file: rec.blob, source: 'idb' });
              const v2 = document.getElementById('av-lesson-video');
              if (v2 && uiMem.selectedLessonId === lesson.id) {
                bindVideoElement(v2, url, uiMem.playbackRate, function () { return lesson.abLoop; }, lOpts);
              }
            }
          }).catch(function () {});
        } else if (cloudUrl) {
          bindVideoElement(vid, cloudUrl, uiMem.playbackRate, function () { return lesson.abLoop; }, lOpts);
        }
      }
    } else if (sub === 'compare') {
      const refV = document.getElementById('av-cmp-ref-video');
      const selfV = document.getElementById('av-cmp-self-video');
      if (refV && compareRefMount && compareRefMount.url) {
        bindVideoElement(refV, compareRefMount.url, uiMem.cmpSpeed, function () {
          if (uiMem.cmpLoopA === null || uiMem.cmpLoopB === null) return null;
          const off = uiMem.cmpSyncOffsetSec || 0;
          if (Math.abs(off) <= 0.01) return { a: uiMem.cmpLoopA, b: uiMem.cmpLoopB };
          return { a: computeSyncedRefTime(uiMem.cmpLoopA, off), b: computeSyncedRefTime(uiMem.cmpLoopB, off) };
        });
      }
      if (selfV && compareSelfMount && compareSelfMount.url) {
        bindVideoElement(selfV, compareSelfMount.url, uiMem.cmpSpeed, function () {
          return { a: uiMem.cmpLoopA, b: uiMem.cmpLoopB };
        }, {
          onLoopWrap: function (loopA) {
            const rV = document.getElementById('av-cmp-ref-video');
            if (!rV) return;
            const targetRefT = computeSyncedRefTime(loopA, uiMem.cmpSyncOffsetSec || 0);
            const dur = Number(rV.duration);
            const clamped = (isFinite(dur) && dur > 0) ? Math.min(dur, targetRefT) : targetRefT;
            try { rV.currentTime = clamped; } catch (e) {}
          }
        });
      }
    }
  }

  function onLeaveTab() {
    if (typeof document === 'undefined') return;
    ['av-lesson-video', 'av-cmp-ref-video', 'av-cmp-self-video'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el && typeof el.pause === 'function') {
        try { el.pause(); } catch (e) {}
      }
    });
  }

  // ==================================================================
  // Delegated Event Handlers
  // ==================================================================
  function handleClick(target, ctx) {
    if (!target || typeof target.closest !== 'function' || !ctx || !ctx.appState) return false;
    const av = ensureAvState(ctx.appState);

    const subBtn = target.closest('[data-av-sub]');
    if (subBtn) {
      if (!ctx.uiState) ctx.uiState = {};
      onLeaveTab();
      ctx.uiState.avSubTab = subBtn.getAttribute('data-av-sub') || 'courses';
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const catBtn = target.closest('[data-av-cat]');
    if (catBtn) {
      uiMem.catFilter = catBtn.getAttribute('data-av-cat') || 'all';
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const mFilter = target.closest('[data-av-mastery-filter]');
    if (mFilter) {
      uiMem.masteryFilter = mFilter.getAttribute('data-av-mastery-filter') || 'all';
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const selBtn = target.closest('[data-av-select-lesson]');
    if (selBtn) {
      uiMem.selectedLessonId = selBtn.getAttribute('data-av-select-lesson');
      resumeAppliedLessonId = '';
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const jumpBtn = target.closest('[data-av-jump-lesson]');
    if (jumpBtn) {
      const jid = jumpBtn.getAttribute('data-av-jump-lesson');
      uiMem.selectedLessonId = jid;
      const jl = av.lessons.find(function (l) { return l.id === jid; });
      if (jl) uiMem.viewMode = jl.source === 'course' ? 'course' : 'standard';
      resumeAppliedLessonId = '';
      uiMem.catFilter = 'all';
      uiMem.masteryFilter = 'all';
      uiMem.searchQuery = '';
      uiMem.onlyUnmastered = false;
      uiMem.onlyPlayable = false;
      if (!ctx.uiState) ctx.uiState = {};
      ctx.uiState.avSubTab = 'courses';
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-clear-search')) {
      uiMem.searchQuery = '';
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-quick-unmastered')) {
      uiMem.onlyUnmastered = !uiMem.onlyUnmastered;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-quick-playable')) {
      uiMem.onlyPlayable = !uiMem.onlyPlayable;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-toggle-filters')) {
      uiMem.showFilters = !uiMem.showFilters;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-reset-filters')) {
      uiMem.catFilter = 'all';
      uiMem.masteryFilter = 'all';
      uiMem.searchQuery = '';
      uiMem.onlyUnmastered = false;
      uiMem.onlyPlayable = false;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-toggle-manage-list')) {
      uiMem.manageListMode = !uiMem.manageListMode;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-edit-lesson')) {
      uiMem.editingLessonId = (uiMem.editingLessonId === uiMem.selectedLessonId) ? '' : uiMem.selectedLessonId;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-cancel-edit-lesson')) {
      uiMem.editingLessonId = '';
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-save-edit-lesson')) {
      const lesson = av.lessons.find(function (l) { return l.id === uiMem.selectedLessonId; });
      if (!lesson) return true;
      const tEl = typeof document !== 'undefined' ? document.getElementById('av-edit-lesson-title') : null;
      const cEl = typeof document !== 'undefined' ? document.getElementById('av-edit-lesson-cat') : null;
      const sEl = typeof document !== 'undefined' ? document.getElementById('av-edit-lesson-summary') : null;
      const prEl = typeof document !== 'undefined' ? document.getElementById('av-edit-lesson-preset') : null;
      const kpEl = typeof document !== 'undefined' ? document.getElementById('av-edit-lesson-points') : null;
      const erEl = typeof document !== 'undefined' ? document.getElementById('av-edit-lesson-errors') : null;
      const nextTitle = String((tEl && tEl.value) || '').trim();
      if (!nextTitle) { if (ctx.showToast) ctx.showToast('章节标题不能为空'); return true; }
      lesson.title = nextTitle;
      if (cEl && cEl.value) lesson.categoryId = cEl.value;
      if (sEl) lesson.summary = String(sEl.value || '').trim();
      if (prEl && AV_PRESETS[prEl.value]) lesson.linkedPresetId = prEl.value;
      if (kpEl) {
        const kps = String(kpEl.value || '').split(/[\r\n；;]+/).map(function (x) { return x.trim(); }).filter(Boolean);
        lesson.keyPoints = kps.length ? kps : lesson.keyPoints;
      }
      if (erEl) {
        const ers = String(erEl.value || '').split(/[\r\n；;]+/).map(function (x) { return x.trim(); }).filter(Boolean);
        lesson.commonErrors = ers.length ? ers : lesson.commonErrors;
      }
      lesson.updatedAt = Date.now();
      uiMem.editingLessonId = '';
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('已保存章节编辑并同步云端');
      return true;
    }
    if (target.closest('#btn-av-send-to-compare')) {
      return loadLessonIntoCompareRef(uiMem.selectedLessonId, ctx);
    }
    if (target.closest('#btn-av-toggle-focus')) {
      const lid = uiMem.selectedLessonId;
      if (!lid) return true;
      const arr = av.courtFocusIds;
      const ix = arr.indexOf(lid);
      if (ix >= 0) {
        arr.splice(ix, 1);
        if (ctx.showToast) ctx.showToast('已移出今日上场焦点');
      } else {
        if (arr.length >= 3) {
          if (ctx.showToast) ctx.showToast('上场焦点最多保留 3 个，请先在「实战与统计」移出一个');
          return true;
        }
        arr.push(lid);
        if (ctx.showToast) ctx.showToast('已加入今日上场焦点（可在「实战与统计」随时播报/勾选进度）');
      }
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-pin-recommended')) {
      const prof = (ctx.PA && ctx.PA.resolveUserPostureProfile) ? ctx.PA.resolveUserPostureProfile(ctx.appState, ctx.uiState) : null;
      const rec = computeSmartRecommendations(av, prof);
      rec.lessons.slice(0, 2).forEach(function (l) {
        if (av.courtFocusIds.length < 3 && av.courtFocusIds.indexOf(l.id) === -1) av.courtFocusIds.push(l.id);
      });
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('已将推荐动作加入今日上场焦点');
      return true;
    }
    const rmFocus = target.closest('[data-av-remove-focus]');
    if (rmFocus) {
      const fid = rmFocus.getAttribute('data-av-remove-focus');
      av.courtFocusIds = av.courtFocusIds.filter(function (x) { return x !== fid; });
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const fmBtn = target.closest('[data-av-focus-mastery]');
    if (fmBtn) {
      const parts = fmBtn.getAttribute('data-av-focus-mastery').split(':');
      const fid = parts[0], lv = clamp(Number(parts[1]) || 0, 0, 3);
      const fl = av.lessons.find(function (l) { return l.id === fid; });
      if (fl) {
        fl.mastery = lv;
        fl.lastPracticedDate = getTodayStr(ctx);
        fl.updatedAt = Date.now();
        touchAv(ctx.appState);
        if (ctx.persistState) ctx.persistState();
        if (ctx.renderApp) ctx.renderApp();
        if (ctx.showToast) ctx.showToast('已更新「' + fl.title + '」为：' + MASTERY_LABELS[lv]);
      }
      return true;
    }
    if (target.closest('#btn-av-cycle-speed')) {
      const speeds = [0.25, 0.5, 0.75, 1, 1.5, 2];
      let curIdx = speeds.findIndex(function (s) { return Math.abs(s - uiMem.playbackRate) < 0.01; });
      uiMem.playbackRate = speeds[(curIdx + 1) % speeds.length];
      const vid = typeof document !== 'undefined' ? document.getElementById('av-lesson-video') : null;
      if (vid) try { vid.playbackRate = uiMem.playbackRate; } catch (e) {}
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-toggle-add-lesson')) {
      uiMem.showAddLesson = !uiMem.showAddLesson;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-cancel-add-lesson')) {
      uiMem.showAddLesson = false;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-confirm-add-lesson')) {
      const tEl = typeof document !== 'undefined' ? document.getElementById('av-new-lesson-title') : null;
      const cEl = typeof document !== 'undefined' ? document.getElementById('av-new-lesson-cat') : null;
      const pEl = typeof document !== 'undefined' ? document.getElementById('av-new-lesson-points') : null;
      const title = (tEl && tEl.value || '').trim();
      if (!title) { if (ctx.showToast) ctx.showToast('请输入章节标题'); return true; }
      const pts = String((pEl && pEl.value) || '').split(/[；;]+/).map(function (x) { return x.trim(); }).filter(Boolean);
      const nl = {
        id: genId('avl'),
        source: getEffectiveViewMode(av) === 'standard' ? 'standard' : 'course',
        categoryId: (cEl && cEl.value) || 'footwork',
        order: av.lessons.length + 1,
        title: title,
        summary: '自定义添加的气排球技术训练章节。',
        keyPoints: pts.length ? pts : ['配合视频慢放抓核心发力顺序'],
        commonErrors: ['发力过猛忽略动作框架稳定'],
        linkedPresetId: 'av_pre_warmup',
        mastery: 0,
        videoFileName: '',
        cachedInIdb: false,
        notes: [],
        abLoop: { a: null, b: null },
        lastPracticedDate: '',
        updatedAt: Date.now()
      };
      av.lessons.push(nl);
      touchAv(ctx.appState);
      uiMem.selectedLessonId = nl.id;
      uiMem.showAddLesson = false;
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('已新增章节：' + title);
      return true;
    }
    const sortBtn = target.closest('[data-av-sort]');
    if (sortBtn) {
      const sm = sortBtn.getAttribute('data-av-sort') || 'filename_num';
      if (['filename_num', 'progression', 'manual'].indexOf(sm) !== -1) {
        av.cloudMedia.sortMode = sm;
        av.cloudMedia.updatedAt = Date.now();
        touchAv(ctx.appState);
        if (ctx.persistState) ctx.persistState();
        if (ctx.renderApp) ctx.renderApp();
        if (ctx.showToast) {
          const lblMap = { filename_num: '按文件名序号', progression: '按技术进阶顺序', manual: '手动排序' };
          ctx.showToast('已切换排序：' + lblMap[sm]);
        }
      }
      return true;
    }
    const mvBtn = target.closest('[data-av-move-lesson]');
    if (mvBtn) {
      const parts = mvBtn.getAttribute('data-av-move-lesson').split(':');
      const lid = parts[0], dir = Number(parts[1]) || 0;
      const fl = getFilteredLessons(av);
      const fIdx = fl.findIndex(function (l) { return l.id === lid; });
      const fSwap = fIdx + dir;
      if (fIdx >= 0 && fSwap >= 0 && fSwap < fl.length) {
        const vis = getVisibleLessons(av);
        const rest = av.lessons.filter(function (l) { return vis.indexOf(l) === -1; });
        const vA = vis.indexOf(fl[fIdx]);
        const vB = vis.indexOf(fl[fSwap]);
        if (vA >= 0 && vB >= 0) {
          const tmp = vis[vA]; vis[vA] = vis[vB]; vis[vB] = tmp;
          const mergedOrder = vis.concat(rest);
          mergedOrder.forEach(function (l, i) { l.order = i + 1; l.updatedAt = Date.now(); });
          av.lessons = mergedOrder;
          av.cloudMedia.sortMode = 'manual';
          av.cloudMedia.updatedAt = Date.now();
          touchAv(ctx.appState);
          if (ctx.persistState) ctx.persistState();
          if (ctx.renderApp) ctx.renderApp();
        }
      }
      return true;
    }
    const delLBtn = target.closest('[data-av-del-lesson]');
    if (delLBtn) {
      const lid = delLBtn.getAttribute('data-av-del-lesson');
      const idx = av.lessons.findIndex(function (l) { return l.id === lid; });
      if (idx === -1) return true;
      finalizePendingUndo();
      const removed = av.lessons[idx];
      const m = videoMounts.get(lid) || null;
      const wasIdb = uiMem.idbInventory.has(lid);
      const idbMeta = wasIdb ? uiMem.idbInventory.get(lid) : null;
      const wasFocused = av.courtFocusIds.indexOf(lid) !== -1;
      av.lessons.splice(idx, 1);
      av.courtFocusIds = av.courtFocusIds.filter(function (x) { return x !== lid; });
      ensureDeletedMap(ctx.appState)[lid] = Date.now();
      videoMounts.delete(lid);
      uiMem.idbInventory.delete(lid);
      if (uiMem.editingLessonId === lid) uiMem.editingLessonId = '';
      if (uiMem.selectedLessonId === lid) uiMem.selectedLessonId = (av.lessons[0] && av.lessons[0].id) || '';
      uiMem.undoDelete = {
        lesson: removed,
        index: idx,
        mount: m,
        wasIdb: wasIdb,
        idbMeta: idbMeta,
        wasFocused: wasFocused,
        expiresAt: Date.now() + 8000
      };
      undoTimer = setTimeout(function () {
        finalizePendingUndo();
        if (ctx.renderApp) ctx.renderApp();
      }, 8000);
      if (undoTimer && typeof undoTimer.unref === 'function') undoTimer.unref();
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('已删除「' + removed.title + '」，8 秒内可撤销恢复');
      return true;
    }
    if (target.closest('#btn-av-undo-delete')) {
      const u = uiMem.undoDelete;
      if (u && u.lesson) {
        if (undoTimer) { clearTimeout(undoTimer); undoTimer = null; }
        uiMem.undoDelete = null;
        const insIdx = Math.min(Math.max(0, u.index), av.lessons.length);
        av.lessons.splice(insIdx, 0, u.lesson);
        if (ctx.appState.deletedIds) delete ctx.appState.deletedIds[u.lesson.id];
        if (u.mount) videoMounts.set(u.lesson.id, u.mount);
        if (u.wasIdb && u.idbMeta) uiMem.idbInventory.set(u.lesson.id, u.idbMeta);
        if (u.wasFocused && av.courtFocusIds.length < 3 && av.courtFocusIds.indexOf(u.lesson.id) === -1) {
          av.courtFocusIds.push(u.lesson.id);
        }
        uiMem.selectedLessonId = u.lesson.id;
        touchAv(ctx.appState);
        if (ctx.persistState) ctx.persistState();
        if (ctx.renderApp) ctx.renderApp();
        if (ctx.showToast) ctx.showToast('已撤销删除，恢复「' + u.lesson.title + '」');
      }
      return true;
    }
    if (target.closest('#btn-av-dismiss-undo')) {
      finalizePendingUndo();
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const viewBtn = target.closest('[data-av-view]');
    if (viewBtn) {
      uiMem.viewMode = viewBtn.getAttribute('data-av-view') || 'course';
      const vis = getVisibleLessons(av, uiMem.viewMode);
      if (vis.length && !vis.some(function (l) { return l.id === uiMem.selectedLessonId; })) {
        uiMem.selectedLessonId = vis[0].id;
      }
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const impModeBtn = target.closest('[data-av-import-mode]');
    if (impModeBtn) {
      uiMem.importMode = impModeBtn.getAttribute('data-av-import-mode') || 'course';
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-toggle-media-hub')) {
      uiMem.showMediaHub = !uiMem.showMediaHub;
      if (!uiMem.showMediaHub) uiMem.confirmClearIdb = false;
      if (uiMem.showMediaHub) refreshIdbInventory(ctx);
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-restore-dir')) {
      restoreSavedDirectory(ctx);
      return true;
    }
    if (target.closest('#btn-av-cache-all-idb')) {
      batchCacheAllToIdb(ctx);
      return true;
    }
    if (target.closest('#btn-av-cancel-batch-cache')) {
      uiMem.batchCache.cancel = true;
      return true;
    }
    if (target.closest('#btn-av-clear-all-idb')) {
      uiMem.confirmClearIdb = true;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-cancel-clear-idb')) {
      uiMem.confirmClearIdb = false;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-confirm-clear-idb')) {
      uiMem.confirmClearIdb = false;
      clearAllIdbVideos(ctx);
      return true;
    }
    if (target.closest('#btn-av-request-persist')) {
      if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
        navigator.storage.persist().then(function (ok) {
          refreshStorageEstimate().then(function () {
            if (ctx.showToast) ctx.showToast(ok ? '已获批持久化存储，浏览器不会轻易清理离线视频！' : '浏览器未授予永久锁（仍可正常缓存，建议同时备一份云直链）');
            if (ctx.renderApp) ctx.renderApp();
          });
        }).catch(function () {});
      } else if (ctx.showToast) ctx.showToast('当前环境不支持持久化锁');
      return true;
    }
    if (target.closest('#btn-av-save-cloud-media')) {
      const mEl = typeof document !== 'undefined' ? document.getElementById('av-cloud-mode') : null;
      const bEl = typeof document !== 'undefined' ? document.getElementById('av-cloud-baseurl') : null;
      const sEl = typeof document !== 'undefined' ? document.getElementById('av-cloud-suffix') : null;
      const uEl = typeof document !== 'undefined' ? document.getElementById('av-webdav-user') : null;
      const pEl = typeof document !== 'undefined' ? document.getElementById('av-webdav-pass') : null;
      av.cloudMedia.mode = (mEl && mEl.value) || 'none';
      av.cloudMedia.baseUrl = String((bEl && bEl.value) || '').trim();
      av.cloudMedia.querySuffix = String((sEl && sEl.value) || '').trim();
      av.cloudMedia.updatedAt = Date.now();
      saveLocalMediaAuth(uEl && uEl.value, pEl && pEl.value);
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('已保存云端视频源配置（账号密码仅存本机，绝不上传云同步）');
      return true;
    }
    if (target.closest('#btn-av-test-cloud-url')) {
      testCloudStreamUrl(ctx);
      return true;
    }
    if (target.closest('#btn-av-export-m3u')) {
      return exportCourseM3u(ctx);
    }
    if (target.closest('#btn-av-import-bulk-urls')) {
      const tEl = typeof document !== 'undefined' ? document.getElementById('av-bulk-urls-input') : null;
      const raw = (tEl && tEl.value) || uiMem.bulkUrlsDraft || '';
      importBulkCloudUrls(raw, ctx);
      return true;
    }
    if (target.closest('#btn-av-prev-ep') || target.closest('#btn-av-next-ep')) {
      const dir = target.closest('#btn-av-prev-ep') ? -1 : 1;
      const nextId = getAdjacentLessonId(av, uiMem.selectedLessonId, dir, undefined, true);
      if (nextId) {
        uiMem.selectedLessonId = nextId;
        av.cloudMedia.lastPlayedLessonId = nextId;
        resumeAppliedLessonId = '';
        if (ctx.renderApp) ctx.renderApp();
      }
      return true;
    }
    if (target.closest('#btn-av-toggle-autoplay')) {
      av.cloudMedia.autoPlayNext = !av.cloudMedia.autoPlayNext;
      av.cloudMedia.updatedAt = Date.now();
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-pick-dir')) {
      pickLocalVideoDirectory(ctx);
      return true;
    }
    if (target.closest('#btn-av-bind-single') || target.closest('#btn-av-bind-single-bar')) {
      const inp = typeof document !== 'undefined' ? document.getElementById('av-single-file-input') : null;
      if (inp && typeof inp.click === 'function') inp.click();
      return true;
    }
    if (target.closest('#btn-av-voice-brief')) {
      return speakPreCourtBrief(ctx);
    }
    const spdBtn = target.closest('[data-av-speed]');
    if (spdBtn) {
      uiMem.playbackRate = Number(spdBtn.getAttribute('data-av-speed')) || 1;
      const vid = typeof document !== 'undefined' ? document.getElementById('av-lesson-video') : null;
      if (vid) try { vid.playbackRate = uiMem.playbackRate; } catch (e) {}
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const stepBtn = target.closest('[data-av-step]');
    if (stepBtn) {
      const delta = Number(stepBtn.getAttribute('data-av-step')) || 0;
      const vid = typeof document !== 'undefined' ? document.getElementById('av-lesson-video') : null;
      if (vid) try { if (typeof vid.pause === 'function') vid.pause(); vid.currentTime = Math.max(0, (vid.currentTime || 0) + delta); } catch (e) {}
      return true;
    }
    if (target.closest('#btn-av-set-a') || target.closest('#btn-av-set-b') || target.closest('#btn-av-clear-ab')) {
      const lesson = av.lessons.find(function (l) { return l.id === uiMem.selectedLessonId; });
      if (!lesson) return true;
      if (!lesson.abLoop) lesson.abLoop = { a: null, b: null };
      const vid = typeof document !== 'undefined' ? document.getElementById('av-lesson-video') : null;
      const curT = vid ? round1(vid.currentTime || 0) : 0;
      if (target.closest('#btn-av-set-a')) lesson.abLoop.a = curT;
      else if (target.closest('#btn-av-set-b')) lesson.abLoop.b = Math.max((lesson.abLoop.a || 0) + 0.2, curT);
      else lesson.abLoop = { a: null, b: null };
      lesson.updatedAt = Date.now();
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-mirror')) {
      uiMem.mirrorLesson = !uiMem.mirrorLesson;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-cache-idb')) {
      toggleLessonIdbCache(uiMem.selectedLessonId, ctx);
      return true;
    }
    const mastBtn = target.closest('[data-av-set-mastery]');
    if (mastBtn) {
      const lesson = av.lessons.find(function (l) { return l.id === uiMem.selectedLessonId; });
      if (lesson) {
        lesson.mastery = clamp(Number(mastBtn.getAttribute('data-av-set-mastery')) || 0, 0, 3);
        lesson.lastPracticedDate = getTodayStr(ctx);
        lesson.updatedAt = Date.now();
        touchAv(ctx.appState);
        if (ctx.persistState) ctx.persistState();
        if (ctx.renderApp) ctx.renderApp();
      }
      return true;
    }
    if (target.closest('#btn-av-add-note')) {
      const lesson = av.lessons.find(function (l) { return l.id === uiMem.selectedLessonId; });
      const nEl = typeof document !== 'undefined' ? document.getElementById('av-note-input') : null;
      const txt = (nEl && nEl.value || '').trim();
      if (!lesson || !txt) { if (ctx.showToast) ctx.showToast('请输入笔记内容'); return true; }
      const vid = typeof document !== 'undefined' ? document.getElementById('av-lesson-video') : null;
      if (!Array.isArray(lesson.notes)) lesson.notes = [];
      lesson.notes.push({ id: genId('avn'), timeSec: vid ? round1(vid.currentTime || 0) : 0, text: txt, createdAt: Date.now() });
      lesson.lastPracticedDate = getTodayStr(ctx);
      lesson.updatedAt = Date.now();
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const seekBtn = target.closest('[data-av-seek-note]');
    if (seekBtn) {
      const tSec = Number(seekBtn.getAttribute('data-av-seek-note')) || 0;
      const vid = typeof document !== 'undefined' ? document.getElementById('av-lesson-video') : null;
      if (vid) try { vid.currentTime = tSec; if (typeof vid.play === 'function') vid.play(); } catch (e) {}
      return true;
    }
    const delNBtn = target.closest('[data-av-del-note]');
    if (delNBtn) {
      const nid = delNBtn.getAttribute('data-av-del-note');
      const lesson = av.lessons.find(function (l) { return l.id === uiMem.selectedLessonId; });
      if (lesson && Array.isArray(lesson.notes)) {
        lesson.notes = lesson.notes.filter(function (x) { return x.id !== nid; });
        lesson.updatedAt = Date.now();
        touchAv(ctx.appState);
        if (ctx.persistState) ctx.persistState();
        if (ctx.renderApp) ctx.renderApp();
      }
      return true;
    }

    // Conditioning & Schedule
    const pBtn = target.closest('[data-av-start-preset]');
    if (pBtn) return startPresetWorkout(pBtn.getAttribute('data-av-start-preset'), ctx);
    if (target.closest('#btn-av-install-plan')) return installDualTrackPlan(ctx);
    if (target.closest('#btn-av-apply-deload')) return applyPreMatchDeload(ctx);
    if (target.closest('#btn-av-swap-day')) return swapPreMatchRestDay(ctx);
    const wdBtn = target.closest('[data-av-toggle-weekday]');
    if (wdBtn) {
      const wd = Number(wdBtn.getAttribute('data-av-toggle-weekday'));
      const arr = av.schedule.fixedWeekdays;
      const ix = arr.indexOf(wd);
      if (ix >= 0) arr.splice(ix, 1); else arr.push(wd);
      arr.sort(function (a, b) { return a - b; });
      let resched = false;
      if (ctx.appState.activePlanId === DUAL_PLAN_ID && arr.length > 0) {
        if (!Array.isArray(ctx.appState.customPlans)) ctx.appState.customPlans = [];
        const planObj = buildDualTrackPlanObj(arr);
        const existIdx = ctx.appState.customPlans.findIndex(function (p) { return p && p.id === DUAL_PLAN_ID; });
        if (existIdx >= 0) ctx.appState.customPlans[existIdx] = planObj;
        else ctx.appState.customPlans.push(planObj);
        if (ctx.appState.planOverrides && ctx.appState.planOverrides[DUAL_PLAN_ID]) delete ctx.appState.planOverrides[DUAL_PLAN_ID];
        resched = true;
      }
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (resched && ctx.showToast) ctx.showToast('已更新固定打球日并同步重排双轨周计划');
      return true;
    }
    if (target.closest('#btn-av-add-upcoming')) {
      const dEl = typeof document !== 'undefined' ? document.getElementById('av-upcoming-date-input') : null;
      const ds = (dEl && dEl.value || '').trim();
      if (ds && av.schedule.upcomingDates.indexOf(ds) === -1) {
        av.schedule.upcomingDates.push(ds);
        av.schedule.upcomingDates.sort();
        touchAv(ctx.appState);
        if (ctx.persistState) ctx.persistState();
        if (ctx.renderApp) ctx.renderApp();
      }
      return true;
    }
    const delUp = target.closest('[data-av-del-upcoming]');
    if (delUp) {
      const ds = delUp.getAttribute('data-av-del-upcoming');
      av.schedule.upcomingDates = av.schedule.upcomingDates.filter(function (x) { return x !== ds; });
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }

    // Compare Studio
    const layBtn = target.closest('[data-av-cmp-layout]');
    if (layBtn) {
      uiMem.cmpLayout = layBtn.getAttribute('data-av-cmp-layout');
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-cmp-ref-pick')) {
      const el = typeof document !== 'undefined' ? document.getElementById('av-cmp-ref-file') : null;
      if (el && typeof el.click === 'function') el.click();
      return true;
    }
    if (target.closest('#btn-av-cmp-self-pick')) {
      const el = typeof document !== 'undefined' ? document.getElementById('av-cmp-self-file') : null;
      if (el && typeof el.click === 'function') el.click();
      return true;
    }
    if (target.closest('#btn-av-cmp-play')) {
      const rV = typeof document !== 'undefined' ? document.getElementById('av-cmp-ref-video') : null;
      const sV = typeof document !== 'undefined' ? document.getElementById('av-cmp-self-video') : null;
      const shouldPlay = (rV && rV.paused) || (sV && sV.paused);
      if (shouldPlay && rV && sV && Math.abs(uiMem.cmpSyncOffsetSec || 0) > 0.01) {
        const refT = computeSyncedRefTime(sV.currentTime || 0, uiMem.cmpSyncOffsetSec);
        const dur = Number(rV.duration);
        try { rV.currentTime = (isFinite(dur) && dur > 0) ? Math.min(dur, refT) : refT; } catch (e) {}
      }
      [rV, sV].forEach(function (v) {
        if (!v) return;
        try {
          v.playbackRate = uiMem.cmpSpeed;
          if (shouldPlay && typeof v.play === 'function') v.play();
          else if (!shouldPlay && typeof v.pause === 'function') v.pause();
        } catch (e) {}
      });
      return true;
    }
    const csBtn = target.closest('[data-av-cmp-speed]');
    if (csBtn) {
      uiMem.cmpSpeed = Number(csBtn.getAttribute('data-av-cmp-speed')) || 0.5;
      ['av-cmp-ref-video', 'av-cmp-self-video'].forEach(function (id) {
        const v = typeof document !== 'undefined' ? document.getElementById(id) : null;
        if (v) try { v.playbackRate = uiMem.cmpSpeed; } catch (e) {}
      });
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const cstBtn = target.closest('[data-av-cmp-step]');
    if (cstBtn) {
      const delta = Number(cstBtn.getAttribute('data-av-cmp-step')) || 0;
      const rV = typeof document !== 'undefined' ? document.getElementById('av-cmp-ref-video') : null;
      const sV = typeof document !== 'undefined' ? document.getElementById('av-cmp-self-video') : null;
      if (sV) try { if (typeof sV.pause === 'function') sV.pause(); sV.currentTime = Math.max(0, (sV.currentTime || 0) + delta); } catch (e) {}
      if (rV) {
        try {
          if (typeof rV.pause === 'function') rV.pause();
          if (sV && Math.abs(uiMem.cmpSyncOffsetSec || 0) > 0.01) {
            const refT = computeSyncedRefTime(sV.currentTime || 0, uiMem.cmpSyncOffsetSec);
            const dur = Number(rV.duration);
            rV.currentTime = (isFinite(dur) && dur > 0) ? Math.min(dur, refT) : refT;
          } else {
            rV.currentTime = Math.max(0, (rV.currentTime || 0) + delta);
          }
        } catch (e) {}
      }
      return true;
    }
    if (target.closest('#btn-av-cmp-sync-mark')) {
      const rV = typeof document !== 'undefined' ? document.getElementById('av-cmp-ref-video') : null;
      const sV = typeof document !== 'undefined' ? document.getElementById('av-cmp-self-video') : null;
      uiMem.cmpSyncOffsetSec = (sV ? (sV.currentTime || 0) : 0) - (rV ? (rV.currentTime || 0) : 0);
      if (ctx.showToast) ctx.showToast('已标记击球同步偏移：' + round1(uiMem.cmpSyncOffsetSec) + 's');
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-cmp-sync-reset')) {
      uiMem.cmpSyncOffsetSec = 0;
      if (ctx.showToast) ctx.showToast('已清除击球同步偏移');
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-cmp-set-a') || target.closest('#btn-av-cmp-set-b') || target.closest('#btn-av-cmp-clear-ab')) {
      const sV = typeof document !== 'undefined' ? document.getElementById('av-cmp-self-video') : null;
      const t = sV ? round1(sV.currentTime || 0) : 0;
      if (target.closest('#btn-av-cmp-set-a')) uiMem.cmpLoopA = t;
      else if (target.closest('#btn-av-cmp-set-b')) uiMem.cmpLoopB = Math.max((uiMem.cmpLoopA || 0) + 0.2, t);
      else { uiMem.cmpLoopA = null; uiMem.cmpLoopB = null; }
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-cmp-mirror-ref')) { uiMem.cmpMirrorRef = !uiMem.cmpMirrorRef; if (ctx.renderApp) ctx.renderApp(); return true; }
    if (target.closest('#btn-av-cmp-mirror-self')) { uiMem.cmpMirrorSelf = !uiMem.cmpMirrorSelf; if (ctx.renderApp) ctx.renderApp(); return true; }
    if (target.closest('#btn-av-analyze-pose')) { runComparePoseAnalysis(ctx); return true; }
    if (target.closest('#btn-av-ai-critique')) { runCompareAiCritique(ctx); return true; }
    if (target.closest('#btn-av-save-review')) {
      const summary = uiMem.cmpAiReport || (uiMem.cmpPoseResult && uiMem.cmpPoseResult.alerts ? uiMem.cmpPoseResult.alerts.join('；') : '完成一次双屏慢放对比复盘。');
      av.reviewLogs.push({
        id: genId('avr'),
        date: getTodayStr(ctx),
        modeId: uiMem.cmpMode,
        score: (uiMem.cmpPoseResult && uiMem.cmpPoseResult.score) || 0,
        summary: String(summary).slice(0, 600),
        updatedAt: Date.now()
      });
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('已存档本次动作复盘记录！');
      return true;
    }
    const delRv = target.closest('[data-av-del-review]');
    if (delRv) {
      const rid = delRv.getAttribute('data-av-del-review');
      av.reviewLogs = av.reviewLogs.filter(function (x) { return x.id !== rid; });
      ensureDeletedMap(ctx.appState)[rid] = Date.now();
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }

    // Matches & Closed-loop Stats
    const rateBtn = target.closest('[data-av-rate]');
    if (rateBtn) {
      const parts = rateBtn.getAttribute('data-av-rate').split(':');
      uiMem.matchDraft.ratings[parts[0]] = clamp(Number(parts[1]) || 3, 1, 5);
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const errBtn = target.closest('[data-av-err-tag]');
    if (errBtn) {
      const tid = errBtn.getAttribute('data-av-err-tag');
      const arr = uiMem.matchDraft.errorTags;
      const ix = arr.indexOf(tid);
      if (ix >= 0) arr.splice(ix, 1); else arr.push(tid);
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const cntBtn = target.closest('[data-av-counter]');
    if (cntBtn) {
      const parts = cntBtn.getAttribute('data-av-counter').split(':');
      const k = parts[0], delta = Number(parts[1]) || 0;
      uiMem.matchDraft.counters[k] = Math.max(0, (uiMem.matchDraft.counters[k] || 0) + delta);
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    const editMBtn = target.closest('[data-av-edit-match]');
    if (editMBtn) {
      const mid = editMBtn.getAttribute('data-av-edit-match');
      const hit = av.matchLogs.find(function (m) { return m.id === mid; });
      if (hit) {
        uiMem.editingMatchId = hit.id;
        uiMem.matchDraft = {
          date: hit.date || '',
          minutes: Number(hit.minutes) || 60,
          intensity: hit.intensity || 'moderate',
          wins: Number(hit.wins) || 0,
          losses: Number(hit.losses) || 0,
          ratings: Object.assign({ serve: 3, bump: 3, set: 3, spike: 3, defense: 3 }, hit.ratings || {}),
          errorTags: Array.isArray(hit.errorTags) ? hit.errorTags.slice() : [],
          note: hit.note || '',
          counters: Object.assign({ serveAce: 0, serveErr: 0, bumpOk: 0, bumpErr: 0, spikeKill: 0, spikeErr: 0, blockTouch: 0 }, hit.counters || {})
        };
        if (ctx.renderApp) ctx.renderApp();
      }
      return true;
    }
    if (target.closest('#btn-av-cancel-edit-match')) {
      uiMem.editingMatchId = '';
      uiMem.matchDraft = {
        date: '', minutes: 60, intensity: 'moderate', wins: 2, losses: 1,
        ratings: { serve: 3, bump: 3, set: 3, spike: 3, defense: 3 },
        errorTags: [], note: '',
        counters: { serveAce: 0, serveErr: 0, bumpOk: 0, bumpErr: 0, spikeKill: 0, spikeErr: 0, blockTouch: 0 }
      };
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.closest('#btn-av-save-match')) return saveMatchLog(ctx);
    const delMBtn = target.closest('[data-av-del-match]');
    if (delMBtn) {
      const mid = delMBtn.getAttribute('data-av-del-match');
      if (uiMem.editingMatchId === mid) uiMem.editingMatchId = '';
      const hit = av.matchLogs.find(function (m) { return m.id === mid; });
      av.matchLogs = av.matchLogs.filter(function (m) { return m.id !== mid; });
      const delMap = ensureDeletedMap(ctx.appState);
      delMap[mid] = Date.now();
      if (hit && hit.workoutId) {
        ctx.appState.workouts = (ctx.appState.workouts || []).filter(function (w) { return w.id !== hit.workoutId; });
        delMap[hit.workoutId] = Date.now();
      }
      touchAv(ctx.appState);
      if (ctx.persistState) ctx.persistState();
      if (ctx.renderApp) ctx.renderApp();
      if (ctx.showToast) ctx.showToast('已删除约球记录及关联消耗');
      return true;
    }
    if (target.closest('#btn-av-export-csv')) return exportMatchCsv(ctx);

    return false;
  }

  function handleChange(target, ctx) {
    if (!target || !ctx || !ctx.appState) return false;
    if (target.id === 'av-batch-file-input' && target.files && target.files.length) {
      importLocalVideoFiles(target.files, ctx, { mode: uiMem.importMode || 'course', sourceTag: 'file' });
      try { target.value = ''; } catch (e) {}
      return true;
    }
    if (target.id === 'av-lesson-cat-select') {
      const av = touchAv(ctx.appState);
      const l = av.lessons.find(function (x) { return x.id === uiMem.selectedLessonId; });
      if (l) {
        l.categoryId = target.value || 'footwork';
        l.updatedAt = Date.now();
        if (ctx.persistState) ctx.persistState();
        if (ctx.renderApp) ctx.renderApp();
      }
      return true;
    }
    if (target.id === 'av-single-file-input' && target.files && target.files[0]) {
      const f = target.files[0];
      const av = touchAv(ctx.appState);
      const lesson = av.lessons.find(function (l) { return l.id === uiMem.selectedLessonId; });
      if (lesson) {
        const prev = videoMounts.get(lesson.id);
        if (prev && prev.url && prev.source !== 'idb') safeRevokeObjectUrl(prev.url);
        const nextUrl = safeCreateObjectUrl(f);
        videoMounts.set(lesson.id, { url: nextUrl, name: f.name, size: f.size || 0, file: f, source: 'file' });
        if (compareRefMount && compareRefMount.sharedFromLesson && compareRefMount.lessonId === lesson.id) {
          compareRefMount = { url: nextUrl, name: lesson.title, lessonId: lesson.id, sharedFromLesson: true };
        }
        lesson.videoFileName = f.name;
        lesson.updatedAt = Date.now();
        if (ctx.persistState) ctx.persistState();
        if (ctx.renderApp) ctx.renderApp();
        if (ctx.showToast) ctx.showToast('已挂载视频：' + f.name);
      }
      try { target.value = ''; } catch (e) {}
      return true;
    }
    if (target.id === 'av-cmp-ref-lesson-select' && target.value) {
      return loadLessonIntoCompareRef(target.value, ctx);
    }
    if (target.id === 'av-cmp-ref-file' && target.files && target.files[0]) {
      const f = target.files[0];
      if (compareRefMount && compareRefMount.url && !compareRefMount.sharedFromLesson) safeRevokeObjectUrl(compareRefMount.url);
      compareRefMount = { url: safeCreateObjectUrl(f), name: f.name, file: f, sharedFromLesson: false };
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.id === 'av-cmp-self-file' && target.files && target.files[0]) {
      const f = target.files[0];
      if (compareSelfMount && compareSelfMount.url) safeRevokeObjectUrl(compareSelfMount.url);
      compareSelfMount = { url: safeCreateObjectUrl(f), name: f.name, file: f };
      uiMem.cmpPoseResult = null;
      uiMem.cmpKeyframes = [];
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.id === 'av-cmp-mode-select') {
      uiMem.cmpMode = target.value || 'spike_landing';
      uiMem.cmpPoseResult = null;
      if (ctx.renderApp) ctx.renderApp();
      return true;
    }
    if (target.id === 'av-match-date') { uiMem.matchDraft.date = target.value; return true; }
    if (target.id === 'av-match-intensity') { uiMem.matchDraft.intensity = target.value; return true; }
    return false;
  }

  function handleInput(target, ctx) {
    if (!target) return false;
    if (target.id === 'av-lesson-search') {
      uiMem.searchQuery = String(target.value || '');
      if (ctx && ctx.appState && typeof document !== 'undefined') {
        const av = ensureAvState(ctx.appState);
        const effView = getEffectiveViewMode(av);
        const viewLessons = getVisibleLessons(av, effView);
        const filtered = getFilteredLessons(av, effView);
        const activeLesson = viewLessons.find(function (l) { return l.id === uiMem.selectedLessonId; }) || filtered[0] || null;
        const slot = document.getElementById('av-lesson-list-slot');
        if (slot) slot.innerHTML = renderLessonListInnerHtml(av, filtered, activeLesson, av.cloudMedia || {});
        const cntEl = document.getElementById('av-search-count');
        if (cntEl) cntEl.textContent = filtered.length + '/' + viewLessons.length;
        const clrBtn = document.getElementById('btn-av-clear-search');
        if (clrBtn && clrBtn.classList) clrBtn.classList.toggle('hidden', !uiMem.searchQuery);
      }
      return true;
    }
    if (target.id === 'av-match-min') { uiMem.matchDraft.minutes = Number(target.value) || 60; return true; }
    if (target.id === 'av-match-wins') { uiMem.matchDraft.wins = Number(target.value) || 0; return true; }
    if (target.id === 'av-match-losses') { uiMem.matchDraft.losses = Number(target.value) || 0; return true; }
    if (target.id === 'av-match-note') { uiMem.matchDraft.note = target.value; return true; }
    if (target.id === 'av-bulk-urls-input') { uiMem.bulkUrlsDraft = target.value; return true; }
    return false;
  }

  global.FitCraftAirVolleyball = {
    VERSION: VERSION,
    DUAL_PLAN_ID: DUAL_PLAN_ID,
    CATEGORIES: CATEGORIES,
    AV_PRESETS: AV_PRESETS,
    PRESET_ORDER: PRESET_ORDER,
    ERROR_TAGS: ERROR_TAGS,
    COMPARE_MODES: COMPARE_MODES,
    buildDefaultLessons: buildDefaultLessons,
    ensureAvState: ensureAvState,
    naturalCompare: naturalCompare,
    chineseNumToInt: chineseNumToInt,
    extractFilenameSeqKey: extractFilenameSeqKey,
    compareByFilenameSeq: compareByFilenameSeq,
    computeProgressionRank: computeProgressionRank,
    compareByProgression: compareByProgression,
    parseBulkMediaList: parseBulkMediaList,
    resolveCloudStreamUrl: resolveCloudStreamUrl,
    getLessonPlaybackSource: getLessonPlaybackSource,
    getVisibleLessons: getVisibleLessons,
    getFilteredLessons: getFilteredLessons,
    getAdjacentLessonId: getAdjacentLessonId,
    computeSyncedRefTime: computeSyncedRefTime,
    matchBestStandardRef: matchBestStandardRef,
    loadLessonIntoCompareRef: loadLessonIntoCompareRef,
    renderProgressTrendSvg: renderProgressTrendSvg,
    sanitizeMatchWeekdays: sanitizeMatchWeekdays,
    importBulkCloudUrls: importBulkCloudUrls,
    getLocalMediaAuth: getLocalMediaAuth,
    saveLocalMediaAuth: saveLocalMediaAuth,
    importLocalVideoFiles: importLocalVideoFiles,
    buildDualTrackPlanObj: buildDualTrackPlanObj,
    installDualTrackPlan: installDualTrackPlan,
    buildWorkoutFromPreset: buildWorkoutFromPreset,
    startPresetWorkout: startPresetWorkout,
    getPreMatchStatus: getPreMatchStatus,
    applyPreMatchDeload: applyPreMatchDeload,
    swapPreMatchRestDay: swapPreMatchRestDay,
    evaluateAvPoseMetrics: evaluateAvPoseMetrics,
    computeSkillAverages: computeSkillAverages,
    computeSmartRecommendations: computeSmartRecommendations,
    renderSkillRadarSvg: renderSkillRadarSvg,
    renderTabHtml: renderTabHtml,
    renderDashboardWidgetHtml: renderDashboardWidgetHtml,
    renderWorkoutPreMatchBannerHtml: renderWorkoutPreMatchBannerHtml,
    renderPlansDualTrackCardHtml: renderPlansDualTrackCardHtml,
    afterRender: afterRender,
    onLeaveTab: onLeaveTab,
    handleClick: handleClick,
    handleChange: handleChange,
    handleInput: handleInput
  };
})(typeof window !== 'undefined' ? window : globalThis);
