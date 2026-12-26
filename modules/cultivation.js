/* FitCraft Module: 《遮天》22-Realm Fitness Cultivation System (v20261249)
   - Slower pacing ("长线苦修节奏"): 0 → 500,000 EXP across 6 chapters / 22 realms
   - Deterministically derived from appState.workouts (strength, cardio, Watch Bridge imports)
   - Interactive lore modal with original novel lore, fitness mapping, breakthrough tips, quotes & skin matching
*/
(function (global) {
  'use strict';

  const VERSION = 'v20261249';
  const PACING_LABEL = '长线苦修节奏';

  const DAILY_XP_CAP = 500;
  const DAILY_BASE_CAP = 2;
  const BASE_XP = 100;
  const XP_PER_MIN = 2;
  const MAX_MIN_PER_SESSION = 120;
  const XP_PER_SET = 5;
  const MAX_SETS_PER_SESSION = 30;
  const FORM_BONUS_XP = 30;

  const CHAPTERS = [
    { id: 'lunhai', name: '轮海秘境', short: '轮海', bodyPart: '脐下丹田 · 生命之轮', recSkin: 'zt_lotus' },
    { id: 'daogong', name: '道宫秘境', short: '道宫', bodyPart: '心肝脾肺肾 · 五脏神藏', recSkin: 'zt_bronze' },
    { id: 'siji', name: '四极秘境', short: '四极', bodyPart: '四肢百骸 · 顶天立地', recSkin: 'zt_saint' },
    { id: 'hualong', name: '化龙秘境', short: '化龙', bodyPart: '人体脊柱 · 大龙九变', recSkin: 'zt_saint' },
    { id: 'xiantai', name: '仙台秘境', short: '仙台', bodyPart: '眉心泥丸 · 元神仙台', recSkin: 'zt_starway' },
    { id: 'dilu', name: '帝路成仙', short: '帝路', bodyPart: '周身圆满 · 极道证仙', recSkin: 'zt_bronze' }
  ];

  const REALMS = [
    {
      id: 'kuhai', chapterId: 'lunhai', chapterName: '轮海秘境', name: '苦海开辟', seal: '苦海',
      minXp: 0, estWorkouts: '起步（0–2 次）', estTime: '第 1 周', recSkin: 'zt_lotus',
      bodyPart: '脐下丹田 · 生命之轮',
      novelLore: '凡人生命之轮沉寂如死水，需以无上毅力引动第一缕神力，在无边苦海中劈开金色波澜。',
      fitnessLore: '踏进健身房或铺开瑜伽垫迈出最难第一步，完成初次有效打卡，唤醒沉睡的神经与肌肉记忆。',
      breakthroughTip: '不急于上大重量，先建立每周 3–4 次的固定训练时间锚点，累计满 700 修为即可冲开命泉。',
      quote: '「苦海无边，惟有一缕生机，破茧成蝶自今日始。」'
    },
    {
      id: 'mingquan', chapterId: 'lunhai', chapterName: '轮海秘境', name: '命泉喷涌', seal: '命泉',
      minXp: 700, estWorkouts: '约 3 次', estTime: '约 1 周', recSkin: 'zt_lotus',
      bodyPart: '苦海核心 · 生命神泉',
      novelLore: '苦海深处破开一道神泉，生命精气喷涌如瀑，洗礼四肢百骸，从此可初展神通。',
      fitnessLore: '渡过最初的延迟性肌肉酸痛（DOMS）阶段，训练时开始体会充血泵感，精力与睡眠反馈趋于正向。',
      breakthroughTip: '每次练后补足蛋白质与饮水，保证 7.5 小时睡眠，避免连续两天练同一大肌群。',
      quote: '「神泉既开，生命之轮长鸣，苦海从此不再死寂。」'
    },
    {
      id: 'shenqiao', chapterId: 'lunhai', chapterName: '轮海秘境', name: '神桥架起', seal: '神桥',
      minXp: 1800, estWorkouts: '约 7 次', estTime: '约 2 周', recSkin: 'zt_lotus',
      bodyPart: '苦海至彼岸 · 经脉桥廊',
      novelLore: '以神力于翻涌苦海上架起一座虹桥，横渡无边狂涛，连接肉身基础与更高层次的彼岸。',
      fitnessLore: '初步掌握深蹲、推、拉等基础动作轨迹与呼吸发力节奏，动作代偿明显减少。',
      breakthroughTip: '可用工作台 AI 动作纠错功能校准下蹲深度与背部中立位，单日评分达 85 分可额外得 +30 修为。',
      quote: '「一桥飞架苦海浪，从此肉身有通途。」'
    },
    {
      id: 'bian', chapterId: 'lunhai', chapterName: '轮海秘境', name: '抵达彼岸', seal: '彼岸',
      minXp: 3500, estWorkouts: '约 14 次', estTime: '约 1 个月', recSkin: 'zt_lotus',
      bodyPart: '轮海圆满 · 气血闭环',
      novelLore: '渡过迷雾重重的苦海，踏上生机勃勃的彼岸净土，轮海秘境至此根基浑厚圆满。',
      fitnessLore: '坚持满一个月并完成十余次高质量训练，健身从“咬牙任务”开始转化为每周期待的日常节律。',
      breakthroughTip: '回看首月围度与训练重量曲线，为下一阶段道宫五脏协同做好饮食热量校准。',
      quote: '「彼岸花开灯长明，轮海筑基终大成。」'
    },
    {
      id: 'daogong_xin', chapterId: 'daogong', chapterName: '道宫秘境', name: '心之神藏', seal: '心藏',
      minXp: 5800, estWorkouts: '约 23 次', estTime: '约 1.5 个月', recSkin: 'zt_bronze',
      bodyPart: '心脏 · 属火（南方朱雀）',
      novelLore: '步入道宫第一神藏，心脏内孕育神祇，赤霞缭绕、如鼓雷鸣，执掌周身气血奔腾。',
      fitnessLore: '心肺耐力与静息心率显著改善，组间喘息恢复加快，力量训练后心率回落更从容。',
      breakthroughTip: '力量日外每周穿插 2 次 20–30 分钟中低强度有氧（2 区心率），筑牢心肺引擎。',
      quote: '「赤霞照丹心，咚咚如战鼓，血气自生涛。」'
    },
    {
      id: 'daogong_gan', chapterId: 'daogong', chapterName: '道宫秘境', name: '肝之神藏', seal: '肝藏',
      minXp: 8500, estWorkouts: '约 34 次', estTime: '约 2 个月', recSkin: 'zt_bronze',
      bodyPart: '肝脏 · 属木（东方青龙）',
      novelLore: '木气生发如参天古木，肝之神藏点亮后生机绵绵不绝，肉身愈合与代谢能力暴涨。',
      fitnessLore: '规律作息与控酒减油让代谢节律更顺畅，高强度训练后的次日疲劳感显著减轻。',
      breakthroughTip: '少熬夜、控制精制糖与深夜宵夜，让肝糖原储备与夜间修复窗口最大化。',
      quote: '「青龙蛰木气，生生不息间，百骸皆焕新。」'
    },
    {
      id: 'daogong_pi', chapterId: 'daogong', chapterName: '道宫秘境', name: '脾之神藏', seal: '脾藏',
      minXp: 11800, estWorkouts: '约 47 次', estTime: '约 3 个月', recSkin: 'zt_bronze',
      bodyPart: '脾胃 · 属土（中央戊土）',
      novelLore: '厚土载物，脾之神藏化纳天地精气，将外源灵粹转化为自身绵长不绝的根基。',
      fitnessLore: '真正理解“三分练七分吃”，蛋白质达标率与碳水周期执行稳定，肠胃吸收与体感更轻盈。',
      breakthroughTip: '借助饮食账本记录三大营养素，练前 1–2 小时补快碳、练后补足 25–40g 优质蛋白。',
      quote: '「厚土载乾坤，纳百谷精微，方铸不朽基。」'
    },
    {
      id: 'daogong_fei', chapterId: 'daogong', chapterName: '道宫秘境', name: '肺之神藏', seal: '肺藏',
      minXp: 15500, estWorkouts: '约 62 次', estTime: '约 4 个月', recSkin: 'zt_bronze',
      bodyPart: '肺部 · 属金（西方白虎）',
      novelLore: '白虎肃杀，呼吸吐纳间如金石齐鸣，肺之神藏开启后一口长气可贯通全身战力。',
      fitnessLore: '学会深蹲硬拉的瓦式呼吸（腹内压稳定）与耐力组均匀换气，核心更稳、续航更强。',
      breakthroughTip: '大重量动作底部务必绷紧腹壁吸气锁定，推起过粘滞点后再有控制地吐气。',
      quote: '「吐纳成风雷，一息定乾坤，力从腹腔生。」'
    },
    {
      id: 'daogong_shen', chapterId: 'daogong', chapterName: '道宫秘境', name: '肾之神藏 · 道宫圆满', seal: '道宫',
      minXp: 20000, estWorkouts: '约 80 次', estTime: '约 5 个月', recSkin: 'zt_bronze',
      bodyPart: '肾脏 · 属水（北方玄武）',
      novelLore: '五脏神祇齐诵古经，水火既济、五气朝元，道宫五神藏至此圆满无瑕。',
      fitnessLore: '训练、饮食、睡眠、恢复形成完整闭环，体脂下降与肌肉线条变化肉眼可见。',
      breakthroughTip: '建议在此节点做一次全面围度复盘与 1RM 估算校准，迎接强度更高的四极阶段。',
      quote: '「五脏神祇齐诵经，肉身自有大道音。」'
    },
    {
      id: 'siji_chu', chapterId: 'siji', chapterName: '四极秘境', name: '四极初成 · 双臂通灵', seal: '四极',
      minXp: 26000, estWorkouts: '约 104 次', estTime: '约 7 个月', recSkin: 'zt_saint',
      bodyPart: '双臂 · 上肢推拉支柱',
      novelLore: '走出五脏小宇宙，开始打通四肢极境，双手举投间引动天地大势，气力节节攀升。',
      fitnessLore: '卧推、引体/高位下拉与划船重量显著突破，肩背轮廓与手臂维度明显拉开差距。',
      breakthroughTip: '上肢训练兼顾水平推拉与垂直推拉平衡，每周加入肩袖外旋/面拉预防圆肩伤病。',
      quote: '「双臂通玄极，推拉皆成势，力量破桎梏。」'
    },
    {
      id: 'siji_yuan', chapterId: 'siji', chapterName: '四极秘境', name: '四极圆满 · 顶天立地', seal: '极巅',
      minXp: 34000, estWorkouts: '约 136 次', estTime: '约 9 个月', recSkin: 'zt_saint',
      bodyPart: '双腿 · 下肢动力基座',
      novelLore: '四肢通天彻地，如四根擎天巨柱稳镇周身，无论狂风暴雨皆巍然不动。',
      fitnessLore: '深蹲、硬拉与箭步蹲等下肢主导动作扎实有力，单腿平衡与爆发力迈上新台阶。',
      breakthroughTip: '下肢训练注重离心控制与足弓抓地，必要时配合减载周（Deload）让关节韧带跟上肌肉增速。',
      quote: '「四极擎苍穹，扎根大地深，一步一山河。」'
    },
    {
      id: 'hualong_1', chapterId: 'hualong', chapterName: '化龙秘境', name: '化龙一变～三变', seal: '初龙',
      minXp: 44000, estWorkouts: '约 176 次', estTime: '约 11 个月', recSkin: 'zt_saint',
      bodyPart: '尾椎至腰椎 · 核心起步',
      novelLore: '人体脊柱如一条沉睡大龙，自尾椎初醒节节升腾，一变一重天，气血冲霄。',
      fitnessLore: '抗伸展与抗旋转核心稳定能力大幅跃升，大重量复合动作不再出现塌腰或重心漂移。',
      breakthroughTip: '将死虫式、农夫行走、悬垂举腿纳入日常核心，强化深层腹横肌与骨盆控制。',
      quote: '「脊如长龙初抬头，筋骨铮鸣破长空。」'
    },
    {
      id: 'hualong_2', chapterId: 'hualong', chapterName: '化龙秘境', name: '化龙四变～六变', seal: '潜龙',
      minXp: 56000, estWorkouts: '约 224 次', estTime: '约 1.2 年', recSkin: 'zt_saint',
      bodyPart: '胸椎段 · 力量传导中枢',
      novelLore: '大龙攀升过脊背中央，雷音震荡脏腑，上下半身力量至此真正拧成一股绳。',
      fitnessLore: '跨关节力量传导顺畅，复合动作 PR 频破，肩髋灵活度与胸椎伸展控制成熟。',
      breakthroughTip: '关注体态评估与薄弱肌群补充，用小幅渐进（+1.25–2.5kg）持续推进而非盲目拼极限。',
      quote: '「大龙过背雷霆动，上下贯通如一体。」'
    },
    {
      id: 'hualong_3', chapterId: 'hualong', chapterName: '化龙秘境', name: '化龙七变～九变 · 圆满', seal: '化龙',
      minXp: 72000, estWorkouts: '约 288 次', estTime: '约 1.5 年', recSkin: 'zt_saint',
      bodyPart: '颈椎至仙台关 · 全身贯通',
      novelLore: '脊柱九变终成真龙，龙首昂扬直叩眉心仙台，战力较初入秘境实现质变飞跃。',
      fitnessLore: '持续一年半的高密度自律打磨，体态挺拔、力量与肌耐力迈入经验进阶者行列。',
      breakthroughTip: '开启中周期计划（4–8 周渐进 + 1 周减载），避免全年单一训练刺激陷入平台。',
      quote: '「大龙腾空九变毕，筋骨齐鸣震九州。」'
    },
    {
      id: 'xiantai_1', chapterId: 'xiantai', chapterName: '仙台秘境', name: '仙一 · 半步大能', seal: '仙一',
      minXp: 92000, estWorkouts: '约 368 次', estTime: '约 2 年', recSkin: 'zt_starway',
      bodyPart: '仙台第一层天 · 心智掌控',
      novelLore: '破入人体最后也是最神秘的仙台秘境，初凝元神之光，超凡脱俗指日可待。',
      fitnessLore: '健身两年有余，自律从外在逼迫变成内在掌控，能在加班与出差中灵活切换弹性课表。',
      breakthroughTip: '用 RPE 主观疲劳度动态调节重量，状态饱满时冲击渐进，疲惫日果断减量保节奏。',
      quote: '「仙台初叩问长生，心志所向皆坦途。」'
    },
    {
      id: 'xiantai_2', chapterId: 'xiantai', chapterName: '仙台秘境', name: '仙二 · 绝顶大能', seal: '大能',
      minXp: 118000, estWorkouts: '约 472 次', estTime: '约 2.5 年', recSkin: 'zt_starway',
      bodyPart: '仙台第二层天 · 周期化精进',
      novelLore: '雄踞一方教主级人物，举手投足契合道韵，已能凭自身根基抵御漫长低谷。',
      fitnessLore: '掌握增肌、减脂与维持期的热量与训练切换方法，能长期稳健穿越平台期。',
      breakthroughTip: '以季度为单位复盘力量与体脂双曲线，适当引入弱点专攻期（如上胸/背阔/后束）。',
      quote: '「教主威压镇星河，日积月累见真章。」'
    },
    {
      id: 'xiantai_3', chapterId: 'xiantai', chapterName: '仙台秘境', name: '仙三 · 斩道王者', seal: '斩道',
      minXp: 150000, estWorkouts: '约 600 次', estTime: '约 3 年', recSkin: 'zt_starway',
      bodyPart: '斩断枷锁 · 伤病防控',
      novelLore: '斩去过往束缚与瓶颈，道心通透无垢，自此真正踏上俯瞰凡尘的王者之路。',
      fitnessLore: '彻底摒弃虚荣重量与急功近利，动作质量、热身激活与伤病预防炉火纯青。',
      breakthroughTip: '定期评估肩、髋、膝、腰四大关节活动度，把“能练十年不受伤”设为最高准则。',
      quote: '「斩却浮躁与侥幸，稳步方成真王者。」'
    },
    {
      id: 'xiantai_4', chapterId: 'xiantai', chapterName: '仙台秘境', name: '仙四 · 圣人境', seal: '圣人',
      minXp: 190000, estWorkouts: '约 760 次', estTime: '约 4 年', recSkin: 'zt_starway',
      bodyPart: '身心如一 · 极强韧性',
      novelLore: '肉身圣洁无暇、一滴血可崩塌山岳，渡过重重天劫仍岿然屹立，堪为一方圣人。',
      fitnessLore: '四年如一日的坚持让你拥有出众的体能底盘与抗压心态，生活突发波动也难断节奏。',
      breakthroughTip: '可结合手表静息心率与 HRV 长期趋势精细化安排恢复日，追求高质量长寿体能。',
      quote: '「千锤百炼身成圣，岁月风霜难改容。」'
    },
    {
      id: 'xiantai_5', chapterId: 'xiantai', chapterName: '仙台秘境', name: '仙五 · 圣人王 / 大圣', seal: '大圣',
      minXp: 240000, estWorkouts: '约 960 次', estTime: '约 5 年', recSkin: 'zt_starway',
      bodyPart: '融会贯通 · 个人体系',
      novelLore: '在圣境绝巅再度蜕变，举手投足化腐朽为神奇，成为星空古路上令人敬畏的巨擘。',
      fitnessLore: '近千次有效训练让你完全摸透自己的身体响应，形成独一无二的训练饮食方法论。',
      breakthroughTip: '在保持力量底座的同时拓展灵活性、爆发力或户外耐力项目，打造全维度体魄。',
      quote: '「五载磨剑锋芒露，星空古路踏歌行。」'
    },
    {
      id: 'zhundi', chapterId: 'dilu', chapterName: '帝路成仙', name: '准帝 · 俯瞰星空', seal: '准帝',
      minXp: 300000, estWorkouts: '约 1,200 次', estTime: '约 6 年', recSkin: 'zt_bronze',
      bodyPart: '千锤百炼 · 极境储备',
      novelLore: '距离万道之巅仅一步之遥，横扫诸天敌手，在无数星域留下不朽传说。',
      fitnessLore: '上千次扎实打卡筑起远超同龄人的肌量、骨密度与心肺储备，自律已成为呼吸般自然。',
      breakthroughTip: '继续记录每一次训练与年度健康体检指标，让力量成为岁月最好的复利。',
      quote: '「六载汗水凝帝基，俯瞰星海志未休。」'
    },
    {
      id: 'dadi', chapterId: 'dilu', chapterName: '帝路成仙', name: '当世大帝 · 镇压一世', seal: '大帝',
      minXp: 380000, estWorkouts: '约 1,520 次', estTime: '约 7.5 年', recSkin: 'zt_bronze',
      bodyPart: '圆满极巅 · 钢铁意志',
      novelLore: '逆天渡过九重无上雷劫，以自身法则压盖万道，一世唯有一尊大帝光耀古今。',
      fitnessLore: '七年半以上持续自律铸就顶级体魄与惊人执行力，无论工作或人生起伏皆能守住巅峰。',
      breakthroughTip: '传授经验、带动身边亲友一起健康运动，开启属于自己的极道传承。',
      quote: '「古来大帝谁与敌，唯汗水与岁月不欺。」'
    },
    {
      id: 'hongchen', chapterId: 'dilu', chapterName: '帝路成仙', name: '红尘仙 · 不朽蜕变', seal: '仙尊',
      minXp: 500000, estWorkouts: '约 2,000 次', estTime: '约 10 年终身成就', recSkin: 'zt_bronze',
      bodyPart: '终身底色 · 常青之躯',
      novelLore: '于滚滚红尘中历经九世蜕变，肉身元神圆满不朽，超脱岁月长河而长存。',
      fitnessLore: '十年两千次有效锻炼，健身彻底超越短期身材焦虑，化作伴随一生的健康与自由底色。',
      breakthroughTip: '抵达终点亦是新起点：保持热爱、享受每一次挥汗与呼吸，长青不朽。',
      quote: '「不为成仙，只为在岁月长河里保有巅峰之躯。」'
    }
  ];

  const REALM_INDEX = Object.create(null);
  REALMS.forEach(function (r, idx) {
    r.level = idx + 1;
    REALM_INDEX[r.id] = r;
  });

  const SKIN_LABELS = {
    zt_bronze: '🐉 九龙青铜',
    zt_lotus: '🪷 苦海青莲',
    zt_starway: '🌌 星空古路',
    zt_saint: '⚡ 荒古圣体'
  };

  const _ui = {
    selectedChapterId: '',
    selectedRealmId: ''
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtNum(n) {
    const v = Math.max(0, Math.round(Number(n) || 0));
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function ensureCultivationState() {
    return true;
  }

  function computeSummary(appState) {
    const workouts = (appState && Array.isArray(appState.workouts)) ? appState.workouts : [];
    const dayMap = Object.create(null);
    const ledger = [];
    const ledgerById = Object.create(null);

    let totalXp = 0;
    let effectiveSessions = 0;
    let effectiveMinutes = 0;
    let totalWorkingSets = 0;

    for (let i = 0; i < workouts.length; i++) {
      const w = workouts[i];
      if (!w || typeof w !== 'object') continue;
      const dateKey = String(w.date || 'unknown');
      if (!dayMap[dateKey]) {
        dayMap[dateKey] = { baseCount: 0, formUsed: false, xpTotal: 0 };
      }
      const day = dayMap[dateKey];

      let workingSets = 0;
      let hasForm85 = false;
      const exList = Array.isArray(w.exercises) ? w.exercises : [];
      for (let e = 0; e < exList.length; e++) {
        const sets = (exList[e] && Array.isArray(exList[e].sets)) ? exList[e].sets : [];
        for (let s = 0; s < sets.length; s++) {
          const st = sets[s];
          if (st && st.done && st.setType !== 'warmup') {
            workingSets++;
            if (Number(st.formScore) >= 85) hasForm85 = true;
          }
        }
      }

      const cardioList = Array.isArray(w.cardio) ? w.cardio : [];
      let cardioMin = 0;
      for (let c = 0; c < cardioList.length; c++) {
        cardioMin += Math.max(0, Number(cardioList[c] && cardioList[c].minutes) || 0);
      }

      const rawDur = Math.max(0, Math.round(Number(w.durationMin) || 0));
      const durationMin = rawDur > 0 ? rawDur : Math.round(cardioMin);
      const isEffective = durationMin >= 15 || workingSets >= 3 || cardioMin >= 15;

      let entry;
      if (!isEffective) {
        entry = {
          workoutId: w.id || ('w_' + i),
          date: dateKey,
          title: String(w.title || '训练打卡'),
          isEffective: false,
          xp: 0,
          baseXp: 0,
          durationXp: 0,
          setsXp: 0,
          formXp: 0,
          capped: false,
          durationMin: durationMin,
          workingSets: workingSets,
          reason: '未达有效门槛（需 ≥15 分钟或 ≥3 个有效组）'
        };
      } else {
        const baseXp = day.baseCount < DAILY_BASE_CAP ? BASE_XP : 0;
        if (baseXp > 0) day.baseCount++;
        const durationXp = Math.min(MAX_MIN_PER_SESSION, durationMin) * XP_PER_MIN;
        const setsXp = Math.min(MAX_SETS_PER_SESSION, workingSets) * XP_PER_SET;
        const formXp = (hasForm85 && !day.formUsed) ? FORM_BONUS_XP : 0;
        if (formXp > 0) day.formUsed = true;

        const rawXp = baseXp + durationXp + setsXp + formXp;
        const remainDaily = Math.max(0, DAILY_XP_CAP - day.xpTotal);
        const xp = Math.min(rawXp, remainDaily);
        const capped = xp < rawXp;
        day.xpTotal += xp;

        totalXp += xp;
        effectiveSessions += 1;
        effectiveMinutes += durationMin;
        totalWorkingSets += workingSets;

        entry = {
          workoutId: w.id || ('w_' + i),
          date: dateKey,
          title: String(w.title || '训练打卡'),
          isEffective: true,
          xp: xp,
          baseXp: baseXp,
          durationXp: durationXp,
          setsXp: setsXp,
          formXp: formXp,
          capped: capped,
          durationMin: durationMin,
          workingSets: workingSets,
          reason: capped ? '触发单日 500 修为上限保护' : ''
        };
      }

      ledger.push(entry);
      if (w.id) ledgerById[w.id] = entry;
    }

    let realmIndex = 0;
    for (let i = 0; i < REALMS.length; i++) {
      if (totalXp >= REALMS[i].minXp) realmIndex = i;
      else break;
    }
    const current = REALMS[realmIndex];
    const next = REALMS[realmIndex + 1] || null;
    const progressPct = next
      ? Math.max(0, Math.min(100, Math.round(((totalXp - current.minXp) / Math.max(1, next.minXp - current.minXp)) * 100)))
      : 100;
    const xpToNext = next ? Math.max(0, next.minXp - totalXp) : 0;
    const effectiveHours = Math.round((effectiveMinutes / 60) * 10) / 10;

    return {
      totalXp: totalXp,
      effectiveSessions: effectiveSessions,
      effectiveMinutes: effectiveMinutes,
      effectiveHours: effectiveHours,
      totalWorkingSets: totalWorkingSets,
      realmIndex: realmIndex,
      level: realmIndex + 1,
      totalRealms: REALMS.length,
      current: current,
      next: next,
      progressPct: progressPct,
      xpToNext: xpToNext,
      ledger: ledger,
      ledgerById: ledgerById
    };
  }

  function syncHeaderDOM(appState) {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const sum = computeSummary(appState);
    const txtEl = document.getElementById('header-realm-text');
    if (txtEl) txtEl.textContent = '🐉 ' + sum.current.seal;
    const btnEl = document.getElementById('btn-cultivation-realm');
    if (btnEl && btnEl.setAttribute) {
      btnEl.setAttribute('title', '遮天修行：' + sum.current.chapterName + ' · ' + sum.current.name + '（修为 ' + fmtNum(sum.totalXp) + '）');
    }
  }

  function renderDashboardBannerHtml(appState) {
    const sum = computeSummary(appState);
    const xpSummary = sum.next
      ? ('当前修为 <strong style="color:var(--link);">' + fmtNum(sum.totalXp) + ' / ' + fmtNum(sum.next.minXp) + '</strong> · 距突破「' + esc(sum.next.name) + '」还差 ' + fmtNum(sum.xpToNext) + ' 修为（' + PACING_LABEL + '）')
      : ('当前修为 <strong style="color:var(--link);">' + fmtNum(sum.totalXp) + '</strong> · 已证道「' + esc(sum.current.name) + '」绝巅圆满');
    return (
      '<div class="card zt-banner" id="zt-dash-card">' +
        '<div class="flex items-center gap-3" style="min-width:0;flex:1 1 280px;">' +
          '<div class="zt-seal" aria-hidden="true">' + esc(sum.current.seal) + '</div>' +
          '<div style="min-width:0;flex:1;">' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<span class="zt-serif fw-700" style="font-size:16px;">' + esc(sum.current.chapterName) + ' · ' + esc(sum.current.name) + '</span>' +
              '<span class="badge badge-primary tabular">Lv.' + sum.level + ' / ' + sum.totalRealms + ' 境</span>' +
              '<span class="badge tabular">有效健身 ' + sum.effectiveSessions + ' 次 · ' + sum.effectiveHours + 'h</span>' +
            '</div>' +
            '<div class="progress-track mt-2" style="height:8px;max-width:520px;">' +
              '<div class="progress-fill" style="width:' + sum.progressPct + '%;"></div>' +
            '</div>' +
            '<div class="fs-12 text-muted mt-1 tabular">' + xpSummary + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-2" style="flex-shrink:0;">' +
          '<button type="button" class="btn btn-sm btn-secondary" id="btn-zt-dash-themes">🎨 遮天皮肤</button>' +
          '<button type="button" class="btn btn-sm btn-primary" id="btn-zt-dash-modal">境界详解 →</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderModalBody(ctx) {
    const appState = ctx && ctx.appState ? ctx.appState : {};
    const sum = computeSummary(appState);

    let selRealm = REALM_INDEX[_ui.selectedRealmId] || sum.current;
    let selChapterId = _ui.selectedChapterId || selRealm.chapterId;
    const chObj = CHAPTERS.find(function (c) { return c.id === selChapterId; }) || CHAPTERS[0];
    if (selRealm.chapterId !== chObj.id) {
      selRealm = (sum.current.chapterId === chObj.id)
        ? sum.current
        : (REALMS.find(function (r) { return r.chapterId === chObj.id; }) || sum.current);
      selChapterId = chObj.id;
    }
    _ui.selectedChapterId = chObj.id;
    _ui.selectedRealmId = selRealm.id;

    const chapterRealms = REALMS.filter(function (r) { return r.chapterId === chObj.id; });
    const recSkinId = selRealm.recSkin || chObj.recSkin || 'zt_bronze';
    const recSkinLabel = SKIN_LABELS[recSkinId] || '🐉 九龙青铜';
    const curSkinId = (ctx && ctx.THEMES && ctx.THEMES.resolveEffectiveTheme)
      ? ctx.THEMES.resolveEffectiveTheme(ctx.buildThemeCtx ? ctx.buildThemeCtx() : { appState: appState }).id
      : (appState.theme || 'light');

    const statusBadge = selRealm.level < sum.level
      ? '<span class="badge badge-success">✓ 已证道</span>'
      : (selRealm.level === sum.level
        ? '<span class="badge badge-primary">⚡ 当前境界</span>'
        : '<span class="badge tabular">🔒 还差 ' + fmtNum(Math.max(0, selRealm.minXp - sum.totalXp)) + ' 修为</span>');

    const chapterButtonsHtml = CHAPTERS.map(function (c) {
      const active = c.id === chObj.id;
      return '<button type="button" class="pill' + (active ? ' active' : '') + '" data-zt-chapter="' + esc(c.id) + '">' + esc(c.short) + '</button>';
    }).join('');

    const realmChipsHtml = chapterRealms.map(function (r) {
      const isCur = r.id === sum.current.id;
      const isSel = r.id === selRealm.id;
      const isLock = r.level > sum.level;
      const ico = isCur ? '⚡' : (isLock ? '🔒' : '✓');
      const cls = 'zt-realm-chip' + (isCur ? ' is-cur' : '') + (isSel ? ' is-selected' : '') + (isLock ? ' is-lock' : '');
      return (
        '<button type="button" class="' + cls + '" data-zt-realm="' + esc(r.id) + '" aria-pressed="' + (isSel ? 'true' : 'false') + '">' +
          '<span class="min-w-0 truncate"><span class="text-muted tabular">Lv.' + r.level + '</span> ' + esc(r.name) + '</span>' +
          '<span class="shrink-0">' + ico + '</span>' +
        '</button>'
      );
    }).join('');

    const recent = sum.ledger.slice(-5).reverse();
    const recentHtml = recent.length === 0
      ? '<div class="fs-12 text-muted mt-2">暂无训练记录。完成任意 ≥15 分钟或 ≥3 组的有效训练即可开启修仙积累。</div>'
      : ('<div class="space-y-1 mt-2">' + recent.map(function (row) {
          const xpTag = row.isEffective
            ? ('<span class="fw-700 tabular" style="color:var(--link);">+' + row.xp + '</span>')
            : '<span class="text-muted tabular">+0</span>';
          const detail = row.isEffective
            ? ('基础' + row.baseXp + '+时长' + row.durationXp + '+组数' + row.setsXp + (row.formXp > 0 ? ('+纠错' + row.formXp) : '') + (row.capped ? ' · 日封顶' : ''))
            : esc(row.reason);
          return (
            '<div class="zt-ledger-row">' +
              '<div class="min-w-0">' +
                '<div class="fs-12 fw-600 truncate">' + esc(row.date) + ' · ' + esc(row.title) + '</div>' +
                '<div class="fs-11 text-muted">' + detail + '</div>' +
              '</div>' +
              '<div class="shrink-0 fs-12">' + xpTag + '</div>' +
            '</div>'
          );
        }).join('') + '</div>');

    const heroNextText = sum.next
      ? ('修为 ' + fmtNum(sum.totalXp) + ' / ' + fmtNum(sum.next.minXp) + '（差 ' + fmtNum(sum.xpToNext) + ' 破境）')
      : ('修为 ' + fmtNum(sum.totalXp) + ' · 已达终极绝巅');

    return (
      '<div id="zt-cultivation-modal-root" class="space-y-3">' +
        '<div class="zt-hero-box">' +
          '<div class="flex items-center gap-3">' +
            '<div class="zt-seal zt-seal-sm" aria-hidden="true">' + esc(sum.current.seal) + '</div>' +
            '<div style="min-width:0;flex:1;">' +
              '<div class="zt-serif fw-700 fs-15">' + esc(sum.current.chapterName) + ' · ' + esc(sum.current.name) + '</div>' +
              '<div class="fs-12 text-muted tabular mt-05">Lv.' + sum.level + ' / ' + sum.totalRealms + ' 境 · 累计 ' + sum.effectiveSessions + ' 次 / ' + sum.effectiveHours + 'h · ' + sum.totalWorkingSets + ' 组</div>' +
            '</div>' +
          '</div>' +
          '<div class="progress-track mt-2" style="height:8px;">' +
            '<div class="progress-fill" style="width:' + sum.progressPct + '%;"></div>' +
          '</div>' +
          '<div class="flex flex-wrap items-center justify-between gap-2 mt-2">' +
            '<span class="fs-12 text-muted tabular">' + heroNextText + '</span>' +
            '<div class="flex flex-wrap items-center gap-1">' +
              '<button type="button" class="btn btn-xs btn-primary" id="btn-zt-modal-rec-skin" data-zt-rec-skin="' + esc(recSkinId) + '">🎨 启用推荐皮肤</button>' +
              '<button type="button" class="btn btn-xs btn-secondary" id="btn-zt-modal-themes">全部 12 套皮肤</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="zt-ch-row" role="group" aria-label="选择遮天大秘境">' + chapterButtonsHtml + '</div>' +

        '<div class="zt-realm-grid" role="group" aria-label="选择具体境界">' + realmChipsHtml + '</div>' +

        '<div class="zt-lore-card">' +
          '<div class="flex flex-wrap items-center justify-between gap-2">' +
            '<div class="min-w-0">' +
              '<div class="zt-serif fw-700 fs-15">Lv.' + selRealm.level + ' · ' + esc(selRealm.name) + '</div>' +
              '<div class="fs-12 text-muted mt-05">' + esc(selRealm.chapterName) + ' · ' + esc(selRealm.bodyPart) + '</div>' +
            '</div>' +
            statusBadge +
          '</div>' +
          '<div class="fs-12 mt-2" style="line-height:1.6;"><strong>原著设定：</strong>' + esc(selRealm.novelLore) + '</div>' +
          '<div class="fs-12 mt-1" style="line-height:1.6;"><strong>肉身映射：</strong>' + esc(selRealm.fitnessLore) + '</div>' +
          '<div class="fs-12 mt-1" style="line-height:1.6;"><strong>破境要诀：</strong>' + esc(selRealm.breakthroughTip) + '</div>' +
          '<div class="flex flex-wrap items-center justify-between gap-2 mt-2 fs-12 text-muted tabular">' +
            '<span>突破门槛：<strong>' + fmtNum(selRealm.minXp) + '</strong> 修为</span>' +
            '<span>参考节奏：' + esc(selRealm.estWorkouts) + ' · ' + esc(selRealm.estTime) + '</span>' +
          '</div>' +
          '<div class="zt-quote">' + esc(selRealm.quote) + '</div>' +
          '<button type="button" class="btn btn-xs ' + (curSkinId === recSkinId ? 'btn-primary' : 'btn-secondary') + ' mt-2" data-zt-pick-skin="' + esc(recSkinId) + '">' +
            (curSkinId === recSkinId ? '✓ 已启用契合主题：' : '✨ 启用契合主题：') + esc(recSkinLabel) +
          '</button>' +
        '</div>' +

        '<details class="fold-panel zt-rules-fold">' +
          '<summary>📜 修为规则（' + PACING_LABEL + '）与最近结算记录</summary>' +
          '<div class="fold-panel-body space-y-2">' +
            '<ul class="fs-12 text-muted" style="margin:0;padding-left:18px;line-height:1.65;">' +
              '<li>有效门槛：单次时长 ≥ 15 分钟，或 ≥ 3 个非热身完成组，或有氧 ≥ 15 分钟</li>' +
              '<li>基础完赛：<strong>+100 修为</strong>（每日最多计 2 次）</li>' +
              '<li>有效时长：<strong>+2 修为/分钟</strong>（单次上限 120 分钟 = +240）</li>' +
              '<li>工作组数：<strong>+5 修为/组</strong>（排除热身组，单次上限 30 组 = +150）</li>' +
              '<li>AI 纠错加成：动作评分 ≥ 85 分 <strong>+30 修为</strong>（每日上限 1 次）</li>' +
              '<li>防刷保护：单日总修为上限 <strong>500 修为</strong>，按已保存记录实时追溯计算</li>' +
            '</ul>' +
            recentHtml +
          '</div>' +
        '</details>' +
      '</div>'
    );
  }

  function refreshModalBody(ctx) {
    if (typeof document === 'undefined' || !document.getElementById) return;
    const mb = document.getElementById('modal-body');
    if (mb && document.getElementById('zt-cultivation-modal-root')) {
      mb.innerHTML = renderModalBody(ctx);
    }
  }

  function openModal(ctx, focusRealmId) {
    if (!ctx || typeof ctx.openModal !== 'function') return false;
    if (typeof document !== 'undefined' && document.getElementById) {
      const drawer = document.getElementById('mobile-more-drawer');
      if (drawer && drawer.classList && !drawer.classList.contains('hidden')) {
        drawer.classList.add('hidden');
        if (document.body && document.body.classList) document.body.classList.remove('modal-open');
      }
    }
    const sum = computeSummary(ctx.appState);
    const targetRealm = (focusRealmId && REALM_INDEX[focusRealmId]) ? REALM_INDEX[focusRealmId] : sum.current;
    _ui.selectedRealmId = targetRealm.id;
    _ui.selectedChapterId = targetRealm.chapterId;
    ctx.openModal(
      '🐉 遮天修行境界 · 肉身成圣',
      PACING_LABEL + ' · 点击任意境界查看原著设定、肉身健身映射与突破门槛',
      renderModalBody(ctx)
    );
    return true;
  }

  function renderWorkoutAwardCardHtml(beforeSum, appState, workoutId) {
    const afterSum = computeSummary(appState);
    const entry = workoutId ? afterSum.ledgerById[workoutId] : null;
    if (!entry) return '';
    const brokeThrough = Boolean(beforeSum && afterSum.realmIndex > beforeSum.realmIndex);
    const cls = brokeThrough ? 'card zt-breakthrough-card' : 'card zt-award-card';
    const title = brokeThrough
      ? ('⚡ 破境成功！晋入「' + esc(afterSum.current.name) + '」')
      : (entry.xp > 0 ? ('🐉 修行修为 +' + entry.xp + ' EXP') : '🐉 本次未达有效修为门槛');
    const detail = entry.isEffective
      ? ('基础 ' + entry.baseXp + ' + 时长 ' + entry.durationXp + ' + 组数 ' + entry.setsXp + (entry.formXp > 0 ? (' + 纠错 ' + entry.formXp) : '') + (entry.capped ? '（已触单日 500 上限）' : ''))
      : esc(entry.reason);
    const progressText = afterSum.next
      ? ('Lv.' + afterSum.level + ' ' + esc(afterSum.current.name) + ' · ' + fmtNum(afterSum.totalXp) + ' / ' + fmtNum(afterSum.next.minXp))
      : ('Lv.' + afterSum.level + ' ' + esc(afterSum.current.name) + ' · 已登绝巅');

    return (
      '<div class="' + cls + '" id="zt-award-card">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="min-w-0">' +
            '<div class="zt-serif fw-700 fs-14">' + title + '</div>' +
            '<div class="fs-12 text-muted mt-05 tabular">' + detail + '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-xs btn-primary" id="btn-zt-award-modal">查看境界典籍 →</button>' +
        '</div>' +
        '<div class="progress-track mt-2" style="height:7px;">' +
          '<div class="progress-fill" style="width:' + afterSum.progressPct + '%;"></div>' +
        '</div>' +
        '<div class="fs-12 text-muted mt-1 tabular">' + progressText + '</div>' +
      '</div>'
    );
  }

  function formatImportToastSuffix(beforeSum, appState, workoutId) {
    const afterSum = computeSummary(appState);
    const entry = workoutId ? afterSum.ledgerById[workoutId] : null;
    if (!entry || entry.xp <= 0) return '';
    if (beforeSum && afterSum.realmIndex > beforeSum.realmIndex) {
      return ' · ⚡ 破境至「' + afterSum.current.name + '」!';
    }
    return ' · 🐉 +' + entry.xp + ' 修为';
  }

  let _splashFadeTimer = null;
  let _splashHideTimer = null;

  function hideSplash() {
    if (_splashFadeTimer) { clearTimeout(_splashFadeTimer); _splashFadeTimer = null; }
    if (_splashHideTimer) { clearTimeout(_splashHideTimer); _splashHideTimer = null; }
    if (typeof document === 'undefined' || !document.getElementById) return false;
    const el = document.getElementById('zt-splash-overlay');
    if (!el) return false;
    if (el.classList) {
      el.classList.add('hidden');
      el.classList.remove('is-leaving');
    }
    el.innerHTML = '';
    return true;
  }

  function maybeShowSplash(ctx, forcePreview) {
    if (!ctx || !ctx.appState || typeof document === 'undefined' || !document.getElementById) return false;
    const el = document.getElementById('zt-splash-overlay');
    if (!el) return false;
    const tCtx = typeof ctx.buildThemeCtx === 'function' ? ctx.buildThemeCtx() : { appState: ctx.appState };
    const themesMod = ctx.THEMES || (typeof global !== 'undefined' ? global.FitCraftThemes : null);
    const prefs = (themesMod && typeof themesMod.ensureThemeState === 'function')
      ? themesMod.ensureThemeState(ctx.appState)
      : (ctx.appState.themePrefs || {});
    const isZtBrand = (themesMod && typeof themesMod.isZhetianBrandActive === 'function')
      ? themesMod.isZhetianBrandActive(tCtx)
      : false;

    if (!forcePreview) {
      if (!isZtBrand || prefs.splashEnabled === false) return false;
      try {
        if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          return false;
        }
      } catch (e) {}
      if (typeof sessionStorage === 'undefined') return false;
      try {
        if (sessionStorage.getItem('fitcraft_zt_splash_seen') === '1') return false;
        sessionStorage.setItem('fitcraft_zt_splash_seen', '1');
      } catch (e) {
        return false;
      }
    }

    hideSplash();
    const sum = computeSummary(ctx.appState);
    el.innerHTML =
      '<button type="button" id="btn-zt-splash-skip" class="zt-splash-btn" aria-label="轻触进入青莲渡">' +
        '<div class="zt-splash-card">' +
          '<div class="zt-splash-ring">' +
            '<div class="zt-seal" aria-hidden="true">' + esc(sum.current.seal) + '</div>' +
          '</div>' +
          '<div class="zt-splash-brand zt-serif">青莲渡</div>' +
          '<div class="zt-splash-sub">肉身问道台</div>' +
          '<div class="zt-splash-realm">' + esc(sum.current.chapterName) + ' · ' + esc(sum.current.name) + ' · Lv.' + sum.level + ' / ' + sum.totalRealms + ' 境</div>' +
          '<div class="zt-splash-quote zt-serif">' + esc(sum.current.quote) + '</div>' +
          '<div class="zt-splash-hint">轻触任意处进入道台</div>' +
        '</div>' +
      '</button>';
    if (el.classList) {
      el.classList.remove('hidden');
      el.classList.remove('is-leaving');
    }
    if (typeof setTimeout === 'function') {
      _splashFadeTimer = setTimeout(function () {
        _splashFadeTimer = null;
        if (el.classList) el.classList.add('is-leaving');
        _splashHideTimer = setTimeout(function () {
          hideSplash();
        }, 320);
      }, 1250);
    }
    return true;
  }

  function handleClick(target, ctx) {
    if (!target || !ctx || !ctx.appState) return false;
    const id = target.id || '';

    if (id === 'btn-zt-preview-splash') {
      if (typeof ctx.closeModal === 'function') ctx.closeModal();
      maybeShowSplash(ctx, true);
      return true;
    }

    if (id === 'btn-zt-splash-skip') {
      hideSplash();
      return true;
    }

    if (id === 'btn-cultivation-realm' || id === 'btn-cultivation-drawer-open' || id === 'btn-zt-dash-modal' || id === 'btn-zt-award-modal') {
      openModal(ctx);
      return true;
    }

    if (id === 'btn-zt-dash-themes' || id === 'btn-zt-modal-themes') {
      if (ctx.THEMES && typeof ctx.THEMES.openThemeModal === 'function') {
        const tCtx = typeof ctx.buildThemeCtx === 'function' ? ctx.buildThemeCtx() : ctx;
        ctx.THEMES.openThemeModal(tCtx);
      }
      return true;
    }

    if (id === 'btn-zt-modal-rec-skin') {
      const recSkin = (typeof target.getAttribute === 'function' && target.getAttribute('data-zt-rec-skin')) || 'zt_bronze';
      if (ctx.THEMES && typeof ctx.THEMES.applyManualSkin === 'function') {
        const tCtx = typeof ctx.buildThemeCtx === 'function' ? ctx.buildThemeCtx() : ctx;
        ctx.THEMES.applyManualSkin(recSkin, tCtx);
      }
      refreshModalBody(ctx);
      return true;
    }

    if (typeof target.hasAttribute === 'function' && target.hasAttribute('data-zt-pick-skin')) {
      const skinId = target.getAttribute('data-zt-pick-skin');
      if (ctx.THEMES && typeof ctx.THEMES.applyManualSkin === 'function') {
        const tCtx = typeof ctx.buildThemeCtx === 'function' ? ctx.buildThemeCtx() : ctx;
        ctx.THEMES.applyManualSkin(skinId, tCtx);
      }
      refreshModalBody(ctx);
      return true;
    }

    if (typeof target.hasAttribute === 'function' && target.hasAttribute('data-zt-chapter')) {
      const chId = target.getAttribute('data-zt-chapter');
      const sum = computeSummary(ctx.appState);
      _ui.selectedChapterId = chId;
      _ui.selectedRealmId = (sum.current.chapterId === chId)
        ? sum.current.id
        : ((REALMS.find(function (r) { return r.chapterId === chId; }) || sum.current).id);
      refreshModalBody(ctx);
      return true;
    }

    if (typeof target.hasAttribute === 'function' && target.hasAttribute('data-zt-realm')) {
      const rId = target.getAttribute('data-zt-realm');
      const realm = REALM_INDEX[rId];
      if (realm) {
        _ui.selectedRealmId = realm.id;
        _ui.selectedChapterId = realm.chapterId;
        refreshModalBody(ctx);
      }
      return true;
    }

    return false;
  }

  global.FitCraftCultivation = {
    VERSION: VERSION,
    PACING_LABEL: PACING_LABEL,
    DAILY_XP_CAP: DAILY_XP_CAP,
    DAILY_BASE_CAP: DAILY_BASE_CAP,
    BASE_XP: BASE_XP,
    XP_PER_MIN: XP_PER_MIN,
    MAX_MIN_PER_SESSION: MAX_MIN_PER_SESSION,
    XP_PER_SET: XP_PER_SET,
    MAX_SETS_PER_SESSION: MAX_SETS_PER_SESSION,
    FORM_BONUS_XP: FORM_BONUS_XP,
    CHAPTERS: CHAPTERS,
    REALMS: REALMS,
    SKIN_LABELS: SKIN_LABELS,
    ensureCultivationState: ensureCultivationState,
    computeSummary: computeSummary,
    syncHeaderDOM: syncHeaderDOM,
    renderDashboardBannerHtml: renderDashboardBannerHtml,
    renderModalBody: renderModalBody,
    openModal: openModal,
    renderWorkoutAwardCardHtml: renderWorkoutAwardCardHtml,
    formatImportToastSuffix: formatImportToastSuffix,
    maybeShowSplash: maybeShowSplash,
    hideSplash: hideSplash,
    handleClick: handleClick
  };
})(typeof window !== 'undefined' ? window : globalThis);
