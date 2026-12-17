(function (g) {
  'use strict';

      // =========================================================
      // 4. 6 Curated Weekly Training Plans
      // =========================================================
      const PLANS = [
        {
          id: 'fullbody_3',
          name: '新手全身唤醒 · 3天减脂增肌打底',
          subtitle: '每周 3 练 · 全身复合动作为主 · 零基础最佳起点',
          match: { goals: ['std_cut', 'mild_cut', 'recomp', 'lean_bulk'], levels: ['beginner'], days: [2, 3], equip: ['gym', 'dumbbell'] },
          daysPerWeek: 3,
          levelLabel: '新手友好',
          equipLabel: '健身房 / 哑铃通用',
          rationale: '采用每周 3 次全身分化，每个大肌群每周受到 3 次高质量刺激，既能快速建立动作模式与神经募集，又留出充分恢复时间，减脂期保肌肉效果极佳。',
          progressionRule: '双渐进规则：当你能在某动作所有组数都以标准姿势完成目标次数上限（如 12 次），下周将该动作加重 1.25–2.5kg（哑铃选下一档）。',
          cardioStrategy: '训练日结束后安排 20 分钟爬坡快走或单车；休息日每日保证 8000+ 步日常活动消耗。',
          days: [
            { dayName: '周一', title: '全身训练 A（深蹲+推+拉）', isRest: false, warmup: '5分钟跑步机快走 + 肩绕环 + 徒手深蹲 15 次', cardioTip: '练后爬坡快走 20 分钟', stretch: '胸肌、大腿前侧与背阔肌拉伸各 30 秒',
              exercises: [
                { exerciseId: 'goblet_squat', sets: 3, reps: '10-12', rpe: 7.5, restSec: 90 },
                { exerciseId: 'dumbbell_bench_press', sets: 3, reps: '10-12', rpe: 7.5, restSec: 90 },
                { exerciseId: 'lat_pulldown', sets: 3, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'db_shoulder_press', sets: 3, reps: '10-12', rpe: 7.5, restSec: 75 },
                { exerciseId: 'plank_hold', sets: 3, reps: '45秒', rpe: 8, restSec: 45 }
              ]
            },
            { dayName: '周二', title: '主动恢复日（日常步数）', isRest: true, warmup: '无', cardioTip: '户外散步/快走 30-40 分钟（步数 ≥ 8000）', stretch: '全身泡沫轴放松 10 分钟', exercises: [] },
            { dayName: '周三', title: '全身训练 B（髋铰链+上斜+划船）', isRest: false, warmup: '5分钟功率车 + 髋关节绕环 + 臀桥 15 次', cardioTip: '练后功率车 20 分钟', stretch: '腘绳肌、臀部与肩前束拉伸各 30 秒',
              exercises: [
                { exerciseId: 'db_romanian_deadlift', sets: 3, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'incline_dumbbell_press', sets: 3, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'single_arm_db_row', sets: 3, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'db_lateral_raise', sets: 3, reps: '12-15', rpe: 8, restSec: 60 },
                { exerciseId: 'dead_bug', sets: 3, reps: '12-16', rpe: 7.5, restSec: 45 }
              ]
            },
            { dayName: '周四', title: '休息恢复日', isRest: true, warmup: '无', cardioTip: '轻松步行 8000 步即可', stretch: '胸椎灵活性拉伸 5 分钟', exercises: [] },
            { dayName: '周五', title: '全身训练 C（弓步+夹胸+手臂）', isRest: false, warmup: '5分钟椭圆机/快走 + 动态弓步拉伸', cardioTip: '练后爬坡快走 20-25 分钟', stretch: '小腿、股四头、肱二三头拉伸各 30 秒',
              exercises: [
                { exerciseId: 'reverse_lunge', sets: 3, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'pec_deck_fly', sets: 3, reps: '12-15', rpe: 8, restSec: 60 },
                { exerciseId: 'seated_cable_row', sets: 3, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'db_bicep_curl', sets: 3, reps: '10-12', rpe: 8, restSec: 60 },
                { exerciseId: 'tricep_rope_pushdown', sets: 3, reps: '12-15', rpe: 8, restSec: 60 }
              ]
            },
            { dayName: '周六', title: '自由户外活动 / 低强度有氧', isRest: true, warmup: '无', cardioTip: '户外快走或骑行 35 分钟', stretch: '全身拉伸放松', exercises: [] },
            { dayName: '周日', title: '完全休息 · 饮食备餐日', isRest: true, warmup: '无', cardioTip: '充分睡眠 7.5 小时以上', stretch: '拉伸放松', exercises: [] }
          ]
        },
        {
          id: 'home_hiit_4',
          name: '居家无器械 · 4天高效燃脂塑形',
          subtitle: '每周 4 练 · 无需任何器械 · 力量循环 + HIIT',
          match: { goals: ['std_cut', 'mild_cut', 'recomp'], levels: ['beginner', 'intermediate'], days: [3, 4, 5], equip: ['home_no_eq'] },
          daysPerWeek: 4,
          levelLabel: '新手 / 进阶均可',
          equipLabel: '纯居家无器械',
          rationale: '针对居家无器械场景设计，将上肢/下肢自重抗阻与间歇有氧结合，既保留肌力刺激防止代谢下降，又能高效制造热量缺口，单次仅需 35–45 分钟。',
          progressionRule: '渐进方式：先增加每组次数（如俯卧撑从 10 次提升到 18 次），随后缩短组间休息（60s→45s），最后尝试放慢下放离心速度 3 秒或切换进阶动作。',
          cardioStrategy: '方案内已融入 HIIT 循环；其余休息日建议保持每日 7000+ 步即可。',
          days: [
            { dayName: '周一', title: '居家上肢推拉 + 核心', isRest: false, warmup: '开合跳 2 分钟 + 肩肘腕绕环', cardioTip: '动作衔接紧凑，心率保持在燃脂区间', stretch: '胸部与肩膀拉伸 3 分钟',
              exercises: [
                { exerciseId: 'push_up', sets: 4, reps: '10-15', rpe: 8, restSec: 60 },
                { exerciseId: 'band_pulldown', sets: 4, reps: '12-16', rpe: 8, restSec: 60 },
                { exerciseId: 'pike_push_up', sets: 3, reps: '8-12', rpe: 8.5, restSec: 75 },
                { exerciseId: 'plank_hold', sets: 3, reps: '45-60秒', rpe: 8, restSec: 45 }
              ]
            },
            { dayName: '周二', title: '居家下肢塑形 + 燃脂循环', isRest: false, warmup: '原地小步跑 2 分钟 + 髋部绕环', cardioTip: '末端含 4 轮 HIIT 高效燃脂', stretch: '大腿前后侧及臀肌拉伸',
              exercises: [
                { exerciseId: 'bodyweight_squat', sets: 4, reps: '18-25', rpe: 8, restSec: 60 },
                { exerciseId: 'reverse_lunge', sets: 3, reps: '12-16', rpe: 8, restSec: 60 },
                { exerciseId: 'glute_bridge', sets: 4, reps: '15-20', rpe: 8, restSec: 45 },
                { exerciseId: 'hiit_burpee_tabata', sets: 4, reps: '4分钟/轮', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周三', title: '主动恢复日', isRest: true, warmup: '无', cardioTip: '户外快走 / 超慢跑 30 分钟', stretch: '全身动态拉伸', exercises: [] },
            { dayName: '周四', title: '上肢核心强化日', isRest: false, warmup: '猫牛式伸展 + 俯卧撑热身 8 次', cardioTip: '练后可选 15 分钟超慢跑', stretch: '上背部与腰腹拉伸',
              exercises: [
                { exerciseId: 'incline_push_up', sets: 4, reps: '15-20', rpe: 8, restSec: 60 },
                { exerciseId: 'band_pulldown', sets: 4, reps: '15', rpe: 8, restSec: 60 },
                { exerciseId: 'crunch_bicycle', sets: 3, reps: '20', rpe: 8, restSec: 45 },
                { exerciseId: 'dead_bug', sets: 3, reps: '16', rpe: 7.5, restSec: 45 }
              ]
            },
            { dayName: '周五', title: '下肢心肺大循环', isRest: false, warmup: '高抬腿热身 2 分钟', cardioTip: '重点关注动作质量而非单纯求快', stretch: '小腿与大腿拉伸 5 分钟',
              exercises: [
                { exerciseId: 'bodyweight_squat', sets: 4, reps: '20', rpe: 8, restSec: 60 },
                { exerciseId: 'glute_bridge', sets: 4, reps: '18', rpe: 8, restSec: 45 },
                { exerciseId: 'standing_calf_raise', sets: 3, reps: '20', rpe: 8, restSec: 45 },
                { exerciseId: 'brisk_walk_outdoor', sets: 1, reps: '30分钟', rpe: 7, restSec: 0 }
              ]
            },
            { dayName: '周六', title: '户外轻有氧 / 恢复', isRest: true, warmup: '无', cardioTip: '户外步行 8000-10000 步', stretch: '拉伸放松', exercises: [] },
            { dayName: '周日', title: '完全休息日', isRest: true, warmup: '无', cardioTip: '休息恢复，保持蛋白达标', stretch: '拉伸放松', exercises: [] }
          ]
        },
        {
          id: 'home_db_4',
          name: '居家哑铃 · 4天上下肢分化',
          subtitle: '每周 4 练 · 一对可调哑铃+凳子 · 增肌减脂通吃',
          match: { goals: ['recomp', 'lean_bulk', 'mild_cut', 'std_cut'], levels: ['beginner', 'intermediate'], days: [4], equip: ['dumbbell'] },
          daysPerWeek: 4,
          levelLabel: '新手 / 中阶',
          equipLabel: '居家哑铃',
          rationale: '只需一对可调节哑铃即可实现完整的“上肢-下肢”四天分化，每个肌群每周练两遍，兼具机械张力与代谢压力，最适合在家稳定增肌塑形。',
          progressionRule: '采用 8-12 次区间：达标 12 次后增加 2kg（若哑铃跨度大，则先将每组加到 15 次或放慢下放速度至 3 秒再加重）。',
          cardioStrategy: '下肢日后休息 1 天；上肢日后可接 20-25 分钟居家超慢跑或原地循环。',
          days: [
            { dayName: '周一', title: '上肢训练 A（平推+单臂划船）', isRest: false, warmup: '肩绕环 + 轻重量哑铃推举 12 次', cardioTip: '练后快走 20 分钟', stretch: '胸肩手臂拉伸',
              exercises: [
                { exerciseId: 'dumbbell_bench_press', sets: 4, reps: '8-12', rpe: 8, restSec: 90 },
                { exerciseId: 'single_arm_db_row', sets: 4, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'db_shoulder_press', sets: 3, reps: '8-12', rpe: 8, restSec: 90 },
                { exerciseId: 'db_lateral_raise', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'db_bicep_curl', sets: 3, reps: '10-12', rpe: 8, restSec: 60 }
              ]
            },
            { dayName: '周二', title: '下肢训练 A（深蹲主导+核心）', isRest: false, warmup: '徒手深蹲 15 次 + 臀桥 15 次', cardioTip: '下肢耗能大，练后注意补水补碳水', stretch: '大腿前侧、臀肌拉伸',
              exercises: [
                { exerciseId: 'goblet_squat', sets: 4, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'db_romanian_deadlift', sets: 3, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'reverse_lunge', sets: 3, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'standing_calf_raise', sets: 3, reps: '15-20', rpe: 8, restSec: 45 },
                { exerciseId: 'plank_hold', sets: 3, reps: '45-60秒', rpe: 8, restSec: 45 }
              ]
            },
            { dayName: '周三', title: '恢复休息日', isRest: true, warmup: '无', cardioTip: '户外轻松走 30 分钟', stretch: '全身拉伸', exercises: [] },
            { dayName: '周四', title: '上肢训练 B（上斜+后束+手臂）', isRest: false, warmup: '弹力带/徒手肩外旋 15 次', cardioTip: '练后超慢跑 20 分钟', stretch: '胸肩背手臂拉伸',
              exercises: [
                { exerciseId: 'incline_dumbbell_press', sets: 4, reps: '8-12', rpe: 8, restSec: 90 },
                { exerciseId: 'single_arm_db_row', sets: 4, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'reverse_db_fly', sets: 3, reps: '12-15', rpe: 8, restSec: 60 },
                { exerciseId: 'hammer_curl', sets: 3, reps: '10-12', rpe: 8, restSec: 60 },
                { exerciseId: 'db_overhead_tricep', sets: 3, reps: '10-12', rpe: 8, restSec: 60 }
              ]
            },
            { dayName: '周五', title: '下肢训练 B（后链臀腿+核心）', isRest: false, warmup: '死虫式 12 次 + 徒手弓步', cardioTip: '注意动作质量与核心绷紧', stretch: '腘绳肌与髋屈肌拉伸',
              exercises: [
                { exerciseId: 'db_romanian_deadlift', sets: 4, reps: '10-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '8-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'glute_bridge', sets: 4, reps: '15', rpe: 8, restSec: 60 },
                { exerciseId: 'crunch_bicycle', sets: 3, reps: '20', rpe: 8, restSec: 45 }
              ]
            },
            { dayName: '周六', title: '户外有氧日', isRest: true, warmup: '无', cardioTip: '户外快走/慢跑 35 分钟', stretch: '下肢拉伸', exercises: [] },
            { dayName: '周日', title: '完全休息日', isRest: true, warmup: '无', cardioTip: '保证充足睡眠恢复神经疲劳', stretch: '全身放松', exercises: [] }
          ]
        },
        {
          id: 'ul_gym_4',
          name: '经典健身房 · 4天上下肢力量肌肥大',
          subtitle: '每周 4 练 · 黄金平衡分化 · 增肌/重组首选',
          match: { goals: ['recomp', 'lean_bulk', 'mild_cut', 'std_cut'], levels: ['beginner', 'intermediate'], days: [4], equip: ['gym'] },
          daysPerWeek: 4,
          levelLabel: '大众黄金标准',
          equipLabel: '商业健身房器械',
          rationale: '国内外循证健身界公认性价比最高的 Upper/Lower 4 分化方案。每块肌肉每周训练 2 次（每次约 6–8 组，周容量 12–16 组），兼顾大重量复合力量与器械精准孤立刺激，一周还留有 3 天灵活恢复或有氧。',
          progressionRule: '主项复合动作（卧推/深蹲/硬拉）用 6–8 次建立力量上限；辅助动作（飞鸟/侧平举/二三头）用 10–15 次追求泵感与容量。连续两周完成上限即加重量。',
          cardioStrategy: '减脂/重组期：每次上肢日练后接 25 分钟爬坡快走；增肌期：每周保证 2 次 20 分钟 Zone 2 维持心肺即可。',
          days: [
            { dayName: '周一', title: '上肢 A（力量推拉基础）', isRest: false, warmup: '5分钟快走 + 空杆卧推 15 次 + 肩袖外旋', cardioTip: '练后爬坡快走 25 分钟', stretch: '胸大肌与背阔肌静态拉伸',
              exercises: [
                { exerciseId: 'barbell_bench_press', sets: 4, reps: '6-8', rpe: 8, restSec: 120 },
                { exerciseId: 'lat_pulldown', sets: 4, reps: '8-12', rpe: 8, restSec: 90 },
                { exerciseId: 'db_shoulder_press', sets: 3, reps: '8-12', rpe: 8, restSec: 90 },
                { exerciseId: 'seated_cable_row', sets: 3, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'db_lateral_raise', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'tricep_rope_pushdown', sets: 3, reps: '12-15', rpe: 8, restSec: 60 }
              ]
            },
            { dayName: '周二', title: '下肢 A（深蹲主导+核心）', isRest: false, warmup: '5分钟功率车 + 髋踝灵活性拉伸 + 空杆深蹲 10 次', cardioTip: '下肢日专注力量，不安排高强度有氧', stretch: '股四头肌、屈髋肌群与小腿拉伸',
              exercises: [
                { exerciseId: 'barbell_back_squat', sets: 4, reps: '6-8', rpe: 8, restSec: 150 },
                { exerciseId: 'romanian_deadlift', sets: 3, reps: '8-10', rpe: 8, restSec: 120 },
                { exerciseId: 'leg_press', sets: 3, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'standing_calf_raise', sets: 3, reps: '15-20', rpe: 8, restSec: 45 },
                { exerciseId: 'hanging_leg_raise', sets: 3, reps: '10-15', rpe: 8, restSec: 60 }
              ]
            },
            { dayName: '周三', title: '休息 & 低强度有氧日', isRest: true, warmup: '无', cardioTip: '爬坡快走或户外步行 30 分钟', stretch: '全身泡沫轴滚压', exercises: [] },
            { dayName: '周四', title: '上肢 B（上斜+背部厚度+手臂）', isRest: false, warmup: '5分钟划船机热身 + 绳索面拉轻重量 15 次', cardioTip: '练后爬坡快走 25 分钟', stretch: '上胸、中背与三头肌拉伸',
              exercises: [
                { exerciseId: 'incline_dumbbell_press', sets: 4, reps: '8-12', rpe: 8, restSec: 90 },
                { exerciseId: 'barbell_row', sets: 4, reps: '8-10', rpe: 8, restSec: 120 },
                { exerciseId: 'cable_chest_fly', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'face_pull', sets: 3, reps: '15-20', rpe: 8, restSec: 60 },
                { exerciseId: 'db_bicep_curl', sets: 3, reps: '10-12', rpe: 8, restSec: 60 },
                { exerciseId: 'db_overhead_tricep', sets: 3, reps: '10-14', rpe: 8, restSec: 60 }
              ]
            },
            { dayName: '周五', title: '下肢 B（后链臀腿+单侧平衡）', isRest: false, warmup: '5分钟快走 + 臀桥 15 次 + 徒手箭步蹲', cardioTip: '做好核心呼吸控制', stretch: '腘绳肌、梨状肌与下背放松',
              exercises: [
                { exerciseId: 'romanian_deadlift', sets: 4, reps: '8-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '8-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'leg_press', sets: 3, reps: '12', rpe: 8, restSec: 90 },
                { exerciseId: 'glute_bridge', sets: 3, reps: '12-15', rpe: 8, restSec: 60 },
                { exerciseId: 'plank_hold', sets: 3, reps: '60秒', rpe: 8, restSec: 45 }
              ]
            },
            { dayName: '周六', title: '有氧体能补充日（可选）', isRest: true, warmup: '无', cardioTip: '功率车或划船机 25-30 分钟', stretch: '全身放松拉伸', exercises: [] },
            { dayName: '周日', title: '完全休息日', isRest: true, warmup: '无', cardioTip: '充分睡眠恢复，记录早晨空腹体重', stretch: '自由放松', exercises: [] }
          ]
        },
        {
          id: 'ppl_ul_5',
          name: '进阶健身房 · 5天推拉腿+上下肢精雕',
          subtitle: '每周 5 练 · 融合 PPL 与 Upper/Lower · 形体突破',
          match: { goals: ['lean_bulk', 'fast_bulk', 'recomp', 'mild_cut'], levels: ['intermediate', 'advanced'], days: [5], equip: ['gym'] },
          daysPerWeek: 5,
          levelLabel: '中阶进阶',
          equipLabel: '商业健身房器械',
          rationale: '周内前 3 天走推-拉-腿高专精度训练，周末两天走上肢-下肢补充频率，兼顾每次只练一个模式的专注泵感与每周两次的黄金蛋白合成频率。',
          progressionRule: '三大项保持双渐进；弱势肌群（如肩中束、上胸）放在训练前半段优先打满高质量有效组（RPE 8-9）。',
          cardioStrategy: '安排在周一推日与周二拉日结束后各 20 分钟 Zone 2 爬坡或划船。',
          days: [
            { dayName: '周一', title: '推日 Push（胸+肩前中+三头）', isRest: false, warmup: '肩绕环 + 空杆推举 12 次', cardioTip: '练后爬坡 20 分钟', stretch: '胸肩三头拉伸',
              exercises: [
                { exerciseId: 'barbell_bench_press', sets: 4, reps: '6-8', rpe: 8.5, restSec: 120 },
                { exerciseId: 'incline_dumbbell_press', sets: 3, reps: '8-12', rpe: 8, restSec: 90 },
                { exerciseId: 'db_shoulder_press', sets: 3, reps: '8-12', rpe: 8, restSec: 90 },
                { exerciseId: 'cable_lateral_raise', sets: 4, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'tricep_rope_pushdown', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周二', title: '拉日 Pull（背宽度厚度+后束+二头）', isRest: false, warmup: '直臂下压轻重量唤醒背阔肌', cardioTip: '练后划船机 15 分钟', stretch: '背阔肌与二头拉伸',
              exercises: [
                { exerciseId: 'pull_up', sets: 4, reps: '6-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'barbell_row', sets: 4, reps: '8-10', rpe: 8, restSec: 120 },
                { exerciseId: 'seated_cable_row', sets: 3, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'face_pull', sets: 3, reps: '15-20', rpe: 8, restSec: 60 },
                { exerciseId: 'hammer_curl', sets: 3, reps: '10-12', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周三', title: '腿日 Legs（深蹲+RDL+核心）', isRest: false, warmup: '5分钟功率车 + 髋关节激活', cardioTip: '专注下肢高质量容量', stretch: '臀腿全面拉伸',
              exercises: [
                { exerciseId: 'barbell_back_squat', sets: 4, reps: '6-8', rpe: 8.5, restSec: 150 },
                { exerciseId: 'romanian_deadlift', sets: 4, reps: '8-10', rpe: 8, restSec: 120 },
                { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '8-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'standing_calf_raise', sets: 4, reps: '15-20', rpe: 8, restSec: 45 },
                { exerciseId: 'hanging_leg_raise', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周四', title: '休息调整日', isRest: true, warmup: '无', cardioTip: '日常步行 8000 步', stretch: '泡沫轴滚压放松', exercises: [] },
            { dayName: '周五', title: '上肢精雕日（推拉超级组思路）', isRest: false, warmup: '面拉 15 次 + 轻哑铃推举', cardioTip: '练后功率车 20 分钟', stretch: '上肢全面拉伸',
              exercises: [
                { exerciseId: 'incline_barbell_press', sets: 4, reps: '8-10', rpe: 8, restSec: 120 },
                { exerciseId: 'lat_pulldown', sets: 4, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'cable_chest_fly', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'db_lateral_raise', sets: 4, reps: '15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'db_bicep_curl', sets: 3, reps: '10-12', rpe: 8.5, restSec: 60 },
                { exerciseId: 'db_overhead_tricep', sets: 3, reps: '10-14', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周六', title: '下肢臀腿补充日', isRest: false, warmup: '5分钟快走 + 徒手深蹲 15 次', cardioTip: '练后可选 15 分钟轻松快走', stretch: '下肢深度拉伸',
              exercises: [
                { exerciseId: 'leg_press', sets: 4, reps: '10-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'db_romanian_deadlift', sets: 3, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'glute_bridge', sets: 4, reps: '15', rpe: 8, restSec: 60 },
                { exerciseId: 'ab_wheel_rollout', sets: 3, reps: '8-12', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周日', title: '完全休息日', isRest: true, warmup: '无', cardioTip: '充分补觉与营养修复', stretch: '拉伸放松', exercises: [] }
          ]
        },
        {
          id: 'ppl_6',
          name: '高容量 6天推拉腿双循环增肌（PPL × 2）',
          subtitle: '每周 6 练 · 高频大容量 · 适合有稳定作息的增肌爱好者',
          match: { goals: ['lean_bulk', 'fast_bulk', 'recomp'], levels: ['intermediate', 'advanced'], days: [6], equip: ['gym'] },
          daysPerWeek: 6,
          levelLabel: '高阶增肌向',
          equipLabel: '商业健身房器械',
          rationale: '经典的 Push-Pull-Legs 每周两次循环，使每个大肌群每周稳定承受 14–18 组有效容量。前三天偏大重量力量，后三天偏中次数肌肥大，最大化维度增长。',
          progressionRule: '高容量方案需严控力竭组比例，前 2 组保留 1-2 次余力（RPE 8），仅最后 1 组做至接近力竭，每 6-8 周安排 1 周减载周（重量/组数减半）。',
          cardioStrategy: '增肌期每周仅需 2 次 15-20 分钟低强度有氧维持心肺健康与食欲。',
          days: [
            { dayName: '周一', title: '推日 1（胸肩力量主导）', isRest: false, warmup: '肩绕环 + 轻哑铃平推热身', cardioTip: '练后补足碳水蛋白', stretch: '胸肩拉伸',
              exercises: [
                { exerciseId: 'barbell_bench_press', sets: 4, reps: '5-8', rpe: 8.5, restSec: 150 },
                { exerciseId: 'ohp_barbell', sets: 4, reps: '6-8', rpe: 8, restSec: 120 },
                { exerciseId: 'incline_dumbbell_press', sets: 3, reps: '8-12', rpe: 8, restSec: 90 },
                { exerciseId: 'db_lateral_raise', sets: 4, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'tricep_rope_pushdown', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周二', title: '拉日 1（背部宽度力量）', isRest: false, warmup: '悬垂激活肩胛 + 轻重量下拉', cardioTip: '注意握力与背部募集', stretch: '背阔肌拉伸',
              exercises: [
                { exerciseId: 'pull_up', sets: 4, reps: '6-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'barbell_row', sets: 4, reps: '6-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'single_arm_db_row', sets: 3, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'reverse_db_fly', sets: 3, reps: '15', rpe: 8, restSec: 60 },
                { exerciseId: 'db_bicep_curl', sets: 3, reps: '10-12', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周三', title: '腿日 1（股四主导+核心）', isRest: false, warmup: '5分钟快走 + 髋踝灵活性', cardioTip: '专注深蹲质量', stretch: '大腿前侧与小腿拉伸',
              exercises: [
                { exerciseId: 'barbell_back_squat', sets: 4, reps: '5-8', rpe: 8.5, restSec: 150 },
                { exerciseId: 'leg_press', sets: 3, reps: '10-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'db_romanian_deadlift', sets: 3, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'standing_calf_raise', sets: 4, reps: '15-20', rpe: 8.5, restSec: 45 },
                { exerciseId: 'hanging_leg_raise', sets: 3, reps: '12-15', rpe: 8, restSec: 60 }
              ]
            },
            { dayName: '周四', title: '推日 2（上胸泵感+肩臂）', isRest: false, warmup: '徒手俯卧撑 + 肩袖激活', cardioTip: '练后快走 15 分钟', stretch: '胸肩三头拉伸',
              exercises: [
                { exerciseId: 'incline_barbell_press', sets: 4, reps: '8-10', rpe: 8, restSec: 120 },
                { exerciseId: 'weighted_dip', sets: 3, reps: '8-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'cable_chest_fly', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'cable_lateral_raise', sets: 4, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'db_overhead_tricep', sets: 3, reps: '10-14', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周五', title: '拉日 2（背部厚度与细节）', isRest: false, warmup: '轻重量面拉 15 次', cardioTip: '练后划船机 15 分钟', stretch: '中上背拉伸',
              exercises: [
                { exerciseId: 'lat_pulldown', sets: 4, reps: '10-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'seated_cable_row', sets: 4, reps: '10-12', rpe: 8.5, restSec: 75 },
                { exerciseId: 'face_pull', sets: 4, reps: '15-20', rpe: 8, restSec: 60 },
                { exerciseId: 'hammer_curl', sets: 4, reps: '10-12', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周六', title: '腿日 2（后链臀腿+核心）', isRest: false, warmup: '臀桥 15 次 + 弓步激活', cardioTip: '控制离心下放', stretch: '腘绳肌与臀部深度拉伸',
              exercises: [
                { exerciseId: 'romanian_deadlift', sets: 4, reps: '8-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '8-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'glute_bridge', sets: 4, reps: '15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'ab_wheel_rollout', sets: 3, reps: '10-12', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周日', title: '周日完全休息', isRest: true, warmup: '无', cardioTip: '高质量睡眠 ≥ 8 小时', stretch: '全身轻松伸展', exercises: [] }
          ]
        },
        {
          id: 'machine_safe_3',
          name: '固定器械友好 · 3天全身高效塑形（护关节/零门槛）',
          subtitle: '每周 3 练 · 90% 固定器械与龙门架 · 轨迹稳、安全逼近力竭',
          match: { goals: ['std_cut', 'mild_cut', 'recomp'], levels: ['beginner', 'intermediate'], days: [2, 3], equip: ['gym_machine', 'gym'] },
          daysPerWeek: 3,
          levelLabel: '新手 / 护关节首选',
          equipLabel: '偏向固定器械（轨迹稳定）',
          styleTag: '固定器械主导',
          rationale: '全部主力动作采用坐姿推胸机、胸托划船、倒蹬机、腿屈伸/腿弯举与龙门架，轨道固定无需操心平衡，极大幅度降低下背与肩峰代偿风险，非常适合新手、大体重减脂或下班精力有限时安全上强度。',
          progressionRule: '插销双渐进：每组标准完成 12–15 次且控制 2 秒慢放后，下次将插销增加 1 格（约 2.5–5kg），次数回落至 10 次左右继续推进。',
          cardioStrategy: '练后衔接 20 分钟爬坡快走或功率车（低冲击护膝），休息日步行 8000+ 步即可。',
          days: [
            { dayName: '周一', title: '固定器械全身 A（推胸+下拉+腿举）', isRest: false, warmup: '5分钟跑步机快走 + 肩袖绕环', cardioTip: '练后爬坡快走 20 分钟', stretch: '胸背与股四头肌拉伸各 30 秒',
              exercises: [
                { exerciseId: 'leg_press', sets: 4, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'chest_press_machine', sets: 4, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'lat_pulldown', sets: 4, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'shoulder_press_machine', sets: 3, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'seated_leg_curl_machine', sets: 3, reps: '12-15', rpe: 8, restSec: 60 },
                { exerciseId: 'cable_crunch', sets: 3, reps: '12-15', rpe: 8, restSec: 60 }
              ]
            },
            { dayName: '周二', title: '主动恢复日', isRest: true, warmup: '无', cardioTip: '轻松快走 35 分钟（8000+ 步）', stretch: '全身泡沫轴放松', exercises: [] },
            { dayName: '周三', title: '固定器械全身 B（胸托划船+夹胸+腿屈伸）', isRest: false, warmup: '5分钟功率车 + 弹力带肩胛激活', cardioTip: '练后功率车 20 分钟', stretch: '胸小肌、背阔肌与腘绳肌拉伸',
              exercises: [
                { exerciseId: 'chest_supported_row_machine', sets: 4, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'pec_deck_fly', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'leg_extension_machine', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'cable_lateral_raise', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'tricep_rope_pushdown', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'cable_bicep_curl', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周四', title: '主动恢复日', isRest: true, warmup: '无', cardioTip: '日常步数 ≥ 8000', stretch: '猫牛式与肩背放松', exercises: [] },
            { dayName: '周五', title: '固定器械全身 C（哈克蹲+坐姿划船+肩臂）', isRest: false, warmup: '5分钟椭圆机 + 髋踝活动', cardioTip: '练后爬坡快走 20 分钟', stretch: '臀腿与手臂静态拉伸',
              exercises: [
                { exerciseId: 'hack_squat_machine', sets: 3, reps: '10-12', rpe: 8, restSec: 120 },
                { exerciseId: 'chest_press_machine', sets: 3, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'seated_cable_row', sets: 4, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'face_pull', sets: 3, reps: '15', rpe: 8, restSec: 60 },
                { exerciseId: 'seated_leg_curl_machine', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'plank_hold', sets: 3, reps: '45秒', rpe: 8, restSec: 45 }
              ]
            },
            { dayName: '周六', title: '轻松户外有氧日', isRest: true, warmup: '无', cardioTip: '户外散步或骑行 40 分钟', stretch: '全身舒缓拉伸', exercises: [] },
            { dayName: '周日', title: '完全休息日', isRest: true, warmup: '无', cardioTip: '保证 7.5 小时以上睡眠', stretch: '放松休息', exercises: [] }
          ]
        },
        {
          id: 'machine_ul_4',
          name: '固定器械主导 · 4天上下肢精准肌肥大',
          subtitle: '每周 4 练 · 器械+龙门架占比 >85% · 孤立泵感强、低中枢疲劳',
          match: { goals: ['std_cut', 'mild_cut', 'recomp', 'lean_bulk'], levels: ['beginner', 'intermediate', 'advanced'], days: [4, 5], equip: ['gym_machine', 'gym'] },
          daysPerWeek: 4,
          levelLabel: '大众 / 进阶精雕',
          equipLabel: '偏向固定器械（稳态泵感）',
          styleTag: '固定器械主导',
          rationale: '在传统上下肢 4 分化基础上全面采用固定器械与绳索，显著减少脊柱轴向压迫与全身疲劳，让你把全部注意力放在目标肌群的顶峰收缩与高容量泵感上，减脂期保肌与增肌精雕同样高效。',
          progressionRule: '机械张力优先：保持 2-3 秒可控离心与 0.5 秒顶峰停顿，能稳稳做满每组上限次数后加一格配重片。',
          cardioStrategy: '上肢日练后加 15-20 分钟爬坡快走；周三休息日安排 30 分钟 Zone 2 稳态有氧。',
          days: [
            { dayName: '周一', title: '器械上肢 A（胸背推拉容量）', isRest: false, warmup: '弹力带肩袖外旋 + 轻重量推胸 15 次', cardioTip: '练后爬坡快走 15 分钟', stretch: '胸大肌与背阔肌拉伸',
              exercises: [
                { exerciseId: 'chest_press_machine', sets: 4, reps: '8-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'chest_supported_row_machine', sets: 4, reps: '10-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'shoulder_press_machine', sets: 3, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'lat_pulldown', sets: 3, reps: '10-12', rpe: 8.5, restSec: 75 },
                { exerciseId: 'cable_lateral_raise', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'tricep_rope_pushdown', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周二', title: '器械下肢 A（哈克蹲+股四/腘绳孤立）', isRest: false, warmup: '5分钟功率车 + 髋踝活动', cardioTip: '练腿日专注器械力竭质量', stretch: '大腿前侧、后侧与小腿拉伸',
              exercises: [
                { exerciseId: 'hack_squat_machine', sets: 4, reps: '8-12', rpe: 8.5, restSec: 120 },
                { exerciseId: 'seated_leg_curl_machine', sets: 4, reps: '10-14', rpe: 8.5, restSec: 75 },
                { exerciseId: 'leg_extension_machine', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'standing_calf_raise', sets: 4, reps: '15-20', rpe: 8.5, restSec: 45 },
                { exerciseId: 'cable_crunch', sets: 3, reps: '12-16', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周三', title: '主动恢复与有氧日', isRest: true, warmup: '无', cardioTip: '爬坡快走或单车 30 分钟', stretch: '全身泡沫轴放松 10 分钟', exercises: [] },
            { dayName: '周四', title: '器械上肢 B（夹胸+绳索划船+肩臂雕刻）', isRest: false, warmup: '轻重量面拉 + 蝴蝶机 15 次', cardioTip: '练后爬坡快走 20 分钟', stretch: '胸肩与手臂拉伸',
              exercises: [
                { exerciseId: 'pec_deck_fly', sets: 4, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'seated_cable_row', sets: 4, reps: '10-12', rpe: 8.5, restSec: 75 },
                { exerciseId: 'cable_chest_fly', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'face_pull', sets: 4, reps: '15-20', rpe: 8, restSec: 60 },
                { exerciseId: 'cable_bicep_curl', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'tricep_rope_pushdown', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周五', title: '器械下肢 B（倒蹬机+臀腿后链）', isRest: false, warmup: '5分钟快走 + 臀桥激活', cardioTip: '注意全程不锁膝', stretch: '臀腿深度拉伸 5 分钟',
              exercises: [
                { exerciseId: 'leg_press', sets: 4, reps: '10-12', rpe: 8.5, restSec: 120 },
                { exerciseId: 'seated_leg_curl_machine', sets: 4, reps: '10-14', rpe: 8.5, restSec: 75 },
                { exerciseId: 'leg_extension_machine', sets: 3, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'glute_bridge', sets: 3, reps: '12-15', rpe: 8.5, restSec: 75 },
                { exerciseId: 'cable_crunch', sets: 3, reps: '15', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周六', title: '恢复日 / 自由活动', isRest: true, warmup: '无', cardioTip: '户外步行 8000+ 步', stretch: '全身舒缓拉伸', exercises: [] },
            { dayName: '周日', title: '完全休息日', isRest: true, warmup: '无', cardioTip: '充足睡眠与饮食恢复', stretch: '轻松伸展', exercises: [] }
          ]
        },
        {
          id: 'freeweight_strength_4',
          name: '自由器械主导 · 4天杠铃哑铃力量与维度',
          subtitle: '每周 4 练 · 90% 杠铃/哑铃/自重复合 · 三大项突破与雄浑体态',
          match: { goals: ['recomp', 'lean_bulk', 'fast_bulk', 'mild_cut'], levels: ['intermediate', 'advanced'], days: [4], equip: ['gym_free', 'gym'] },
          daysPerWeek: 4,
          levelLabel: '中阶 / 力量爱好者',
          equipLabel: '偏向自由器械（杠铃哑铃为主）',
          styleTag: '自由器械主导',
          rationale: '围绕卧推、深蹲、硬拉、杠铃划船、站姿推举与引体/双杠等经典自由重量多关节动作构建，无需排队等固定器械，同时极大强化深层稳定肌、核心刚性与绝对力量上限。',
          progressionRule: '线性+双渐进结合：三大项主项（5–8 次）每完成全部目标组数即加 2.5kg；哑铃/自重辅助项（8–12 次）达上限后升档。',
          cardioStrategy: '大重量自由器械对中枢神经要求高，仅在休息日安排 20-30 分钟低强度快走，避免干扰深蹲硬拉恢复。',
          days: [
            { dayName: '周一', title: '自由上肢力量 A（杠铃卧推+划船+推举）', isRest: false, warmup: '肩袖激活 + 空杆渐进热身 3 组', cardioTip: '专注大重量技术规范', stretch: '胸背肩静态拉伸',
              exercises: [
                { exerciseId: 'barbell_bench_press', sets: 4, reps: '5-8', rpe: 8.5, restSec: 150 },
                { exerciseId: 'barbell_row', sets: 4, reps: '6-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'ohp_barbell', sets: 3, reps: '6-8', rpe: 8, restSec: 120 },
                { exerciseId: 'weighted_dip', sets: 3, reps: '8-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'ez_bar_curl', sets: 3, reps: '8-12', rpe: 8.5, restSec: 75 }
              ]
            },
            { dayName: '周二', title: '自由下肢力量 A（杠铃深蹲+罗马尼亚硬拉）', isRest: false, warmup: '髋踝动态激活 + 空杆深蹲', cardioTip: '深蹲硬拉日可免有氧', stretch: '股四头、腘绳肌与髋屈肌拉伸',
              exercises: [
                { exerciseId: 'barbell_back_squat', sets: 4, reps: '5-8', rpe: 8.5, restSec: 180 },
                { exerciseId: 'romanian_deadlift', sets: 4, reps: '8-10', rpe: 8, restSec: 120 },
                { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '8-10/腿', rpe: 8.5, restSec: 90 },
                { exerciseId: 'standing_calf_raise', sets: 4, reps: '12-15', rpe: 8.5, restSec: 45 },
                { exerciseId: 'hanging_leg_raise', sets: 3, reps: '10-15', rpe: 8, restSec: 60 }
              ]
            },
            { dayName: '周三', title: '主动恢复日', isRest: true, warmup: '无', cardioTip: '轻松步行 8000+ 步', stretch: '泡沫轴滚压下肢与胸椎', exercises: [] },
            { dayName: '周四', title: '自由上肢维度 B（上斜杠铃+引体+单臂划船）', isRest: false, warmup: '肩袖外旋 + 悬垂激活肩胛', cardioTip: '练后快走 15 分钟', stretch: '胸小肌、背阔肌与三头拉伸',
              exercises: [
                { exerciseId: 'incline_barbell_press', sets: 4, reps: '8-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'pull_up', sets: 4, reps: '6-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'single_arm_db_row', sets: 3, reps: '10-12', rpe: 8.5, restSec: 75 },
                { exerciseId: 'db_lateral_raise', sets: 4, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'db_overhead_tricep', sets: 3, reps: '10-12', rpe: 8.5, restSec: 60 },
                { exerciseId: 'hammer_curl', sets: 3, reps: '10-12', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周五', title: '自由下肢力量 B（传统硬拉+高脚杯蹲+核心）', isRest: false, warmup: '猫牛式 + 臀桥唤醒 + 轻重量硬拉', cardioTip: '全程保持脊柱中立与腹压', stretch: '臀腿深度拉伸 5 分钟',
              exercises: [
                { exerciseId: 'barbell_deadlift', sets: 4, reps: '5-6', rpe: 8.5, restSec: 180 },
                { exerciseId: 'goblet_squat', sets: 3, reps: '10-12', rpe: 8, restSec: 90 },
                { exerciseId: 'reverse_lunge', sets: 3, reps: '10-12/腿', rpe: 8, restSec: 75 },
                { exerciseId: 'ab_wheel_rollout', sets: 3, reps: '10-12', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周六', title: '主动恢复日', isRest: true, warmup: '无', cardioTip: '户外散步 30 分钟', stretch: '全身舒缓拉伸', exercises: [] },
            { dayName: '周日', title: '完全休息日', isRest: true, warmup: '无', cardioTip: '优质睡眠 ≥ 8 小时', stretch: '放松休息', exercises: [] }
          ]
        },
        {
          id: 'freeweight_ppl_5',
          name: '自由器械进阶 · 5天杠铃哑铃推拉腿精进',
          subtitle: '每周 5 练 · 自由重量高容量 PPL + 上下肢 · 增肌破瓶颈利器',
          match: { goals: ['lean_bulk', 'fast_bulk', 'recomp'], levels: ['intermediate', 'advanced'], days: [5, 6], equip: ['gym_free', 'gym'] },
          daysPerWeek: 5,
          levelLabel: '进阶自由重量',
          equipLabel: '偏向自由器械（高容量增肌）',
          styleTag: '自由器械主导',
          rationale: '专为偏爱自由重量、希望每周 5 练最大化维度与力量增长的训练者打造：将深蹲、硬拉、卧推、推举与引体作为每日绝对核心，再以哑铃多角度雕刻细节。',
          progressionRule: '每周记录预估 1RM 进步曲线，每 4–6 周安排 1 周减载周（重量降 10%、组数减半）释放疲劳。',
          cardioStrategy: '增肌期每周仅需 2 次 20 分钟爬坡快走保持心肺健康与胰岛素敏感度。',
          days: [
            { dayName: '周一', title: '自由推日（杠铃卧推+上斜哑铃+推举）', isRest: false, warmup: '肩袖外旋 + 渐进热身组', cardioTip: '专注卧推稳定轨迹', stretch: '胸肩三头拉伸',
              exercises: [
                { exerciseId: 'barbell_bench_press', sets: 4, reps: '6-8', rpe: 8.5, restSec: 150 },
                { exerciseId: 'incline_dumbbell_press', sets: 4, reps: '8-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'ohp_barbell', sets: 3, reps: '6-10', rpe: 8, restSec: 120 },
                { exerciseId: 'db_lateral_raise', sets: 4, reps: '12-15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'db_overhead_tricep', sets: 3, reps: '10-12', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周二', title: '自由拉日（传统硬拉+引体+杠铃划船）', isRest: false, warmup: '猫牛式 + 肩胛激活 + 轻硬拉', cardioTip: '练后注意下背放松', stretch: '背阔肌与腘绳肌拉伸',
              exercises: [
                { exerciseId: 'barbell_deadlift', sets: 4, reps: '5-6', rpe: 8.5, restSec: 180 },
                { exerciseId: 'pull_up', sets: 4, reps: '6-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'barbell_row', sets: 3, reps: '8-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'reverse_db_fly', sets: 3, reps: '15', rpe: 8, restSec: 60 },
                { exerciseId: 'ez_bar_curl', sets: 3, reps: '8-12', rpe: 8.5, restSec: 75 }
              ]
            },
            { dayName: '周三', title: '自由腿日（杠铃深蹲+RDL+保加利亚蹲）', isRest: false, warmup: '5分钟快走 + 髋踝灵活激活', cardioTip: '深蹲日免有氧', stretch: '臀腿与小腿深度拉伸',
              exercises: [
                { exerciseId: 'barbell_back_squat', sets: 4, reps: '6-8', rpe: 8.5, restSec: 180 },
                { exerciseId: 'romanian_deadlift', sets: 4, reps: '8-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '8-12/腿', rpe: 8.5, restSec: 90 },
                { exerciseId: 'standing_calf_raise', sets: 4, reps: '15', rpe: 8.5, restSec: 45 },
                { exerciseId: 'hanging_leg_raise', sets: 3, reps: '12-15', rpe: 8, restSec: 60 }
              ]
            },
            { dayName: '周四', title: '主动恢复日', isRest: true, warmup: '无', cardioTip: '轻松快走 25 分钟', stretch: '全身泡沫轴放松', exercises: [] },
            { dayName: '周五', title: '自由上肢强化（上斜杠铃+双杠+单臂划船）', isRest: false, warmup: '肩袖外旋 + 轻哑铃推举', cardioTip: '练后快走 20 分钟', stretch: '胸背肩臂拉伸',
              exercises: [
                { exerciseId: 'incline_barbell_press', sets: 4, reps: '8-10', rpe: 8.5, restSec: 120 },
                { exerciseId: 'single_arm_db_row', sets: 4, reps: '10-12', rpe: 8.5, restSec: 75 },
                { exerciseId: 'weighted_dip', sets: 3, reps: '8-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'db_shoulder_press', sets: 3, reps: '10-12', rpe: 8, restSec: 75 },
                { exerciseId: 'db_bicep_curl', sets: 3, reps: '10-12', rpe: 8.5, restSec: 60 },
                { exerciseId: 'hammer_curl', sets: 3, reps: '10-12', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周六', title: '自由下肢与核心日（哑铃RDL+箭步蹲+健腹轮）', isRest: false, warmup: '最伟大拉伸 + 臀桥激活', cardioTip: '练后爬坡快走 20 分钟', stretch: '全身舒缓拉伸大合集',
              exercises: [
                { exerciseId: 'goblet_squat', sets: 4, reps: '10-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'db_romanian_deadlift', sets: 4, reps: '10-12', rpe: 8.5, restSec: 90 },
                { exerciseId: 'reverse_lunge', sets: 3, reps: '10-12/腿', rpe: 8.5, restSec: 75 },
                { exerciseId: 'glute_bridge', sets: 3, reps: '15', rpe: 8.5, restSec: 60 },
                { exerciseId: 'ab_wheel_rollout', sets: 3, reps: '10-12', rpe: 8.5, restSec: 60 }
              ]
            },
            { dayName: '周日', title: '完全休息日', isRest: true, warmup: '无', cardioTip: '充足睡眠 ≥ 8 小时', stretch: '轻松伸展', exercises: [] }
          ]
        },
        {
          id: 'ks_tcy_ppl_6',
          name: '凯圣王 × 谭成义 · 联名神仙三分化（推/拉/腿 15动作）',
          subtitle: '练三休一 · 6练/周 · 单侧排雷+RPE 8 控疲劳+双渐进超负荷 · 增肌/重组王牌',
          creatorTag: 'B站 凯圣王 × 谭成义 联名复刻',
          creatorKey: 'ks_tcy',
          sourceUrl: 'https://www.bilibili.com/video/BV1FcdZBNEm3/',
          sourceLabel: '去B站看 凯圣王×谭成义 三分化原系列 ↗',
          daysPerWeek: 6,
          equipLabel: '商业健身房（自由重量+钢线/单侧器械）',
          match: { goals: ['lean_bulk', 'fast_bulk', 'recomp', 'std_cut'], levels: ['intermediate', 'advanced'], days: [5, 6], equip: ['gym', 'gym_free'] },
          rationale: '复刻 B 站播放破千万的「凯圣王 × 谭成义联合三分化」：采用推/拉/腿/休循环，每部位每周高效刺激 2 次、单次 15–19 组有效容量。推日注重手腕内扣与下胸轨迹，拉日采用单侧钢线/器械拉开 15–20% 额外行程，腿日先用单腿动作唤醒髋稳定再进双侧负重，兼顾自然健美纬度与关节长寿。',
          progressionRule: '谭式双渐进法则：同一重量先把各组目标次数全部做满（如 6/6/6/5/5 → 6/6/6/6/6），达标后再加重 2.5kg；日常主组严守 RPE 8（留 2 次余量），仅在指定末尾组用 10+歇5秒+5/10 冲击力竭。',
          cardioStrategy: '增肌/重组期每日维持 7000–9000 步即可；减脂期在推/拉日练后加 15–20 分钟爬坡快走（Zone 2），避免高冲击有氧干扰腿日恢复。',
          coachPrinciples: [
            { title: '1. RPE 8 原则（不每组榨干）', text: '把大部分有效组控制在 RPE 8（留 2 次余量），只留 1–2 组末尾冲击力竭，避免神经与关节过早透支，长期周有效容量反而更高。' },
            { title: '2. 5 分钟热身三步曲', text: '每次开练前必做：弹力带绕肩 30 次 → 空杆动作找轨迹 20 次 → 目标肌群轻重量激活组 15 次，跳过这 5 分钟往往要用伤痛加倍偿还。' },
            { title: '3. 单侧动作排雷价值', text: '拉日与腿日均以单侧开场（单手钢线下拉、单手划船、单腿硬拉、保加利亚蹲），暴露双侧发力掩盖的代偿并延长背阔/臀腿有效行程。' },
            { title: '4. 先满次数再加 2.5kg', text: '不盲目每节课硬加杠铃片；先用标准离心与顶峰控制把该重量所有组次数打满，再稳步加重 2.5kg，三个月稳步突破平台。' }
          ],
          days: [
            {
              dayName: '周一', title: '推日 A（胸 + 三角肌中束 + 三头）', isRest: false,
              warmup: '弹力带绕肩30次 + 空杆卧推20次 + 轻重量胸激活15次',
              cardioTip: '减脂期可加 15 分钟爬坡快走',
              stretch: '胸大肌门框拉伸 + 三头长头拉伸',
              exercises: [
                { exerciseId: 'barbell_bench_press', sets: 4, reps: '15热身→12-10-8', rpe: 8, restSec: 90, note: '谭式C型蹬法+高压锅微吐气；下放2秒推起1秒，不力竭' },
                { exerciseId: 'incline_dumbbell_press', sets: 4, reps: '12', rpe: 8, restSec: 90, note: '45°凳角；谭式精髓「手腕微微内扣」，顶端提前1-2cm回放维持张力' },
                { exerciseId: 'weighted_dip', sets: 4, reps: '12（可力竭）', rpe: 9.5, restSec: 90, note: '腿在前髋在后微后倾主打下胸；推要收紧、放可少放不贪全幅度' },
                { exerciseId: 'incline_skull_crusher', sets: 4, reps: '12-15', rpe: 8.5, restSec: 75, note: '15°微上斜凳+曲杆拉满三头长头；肘部外旋对抗，竖腕握紧绝不垂腕' },
                { exerciseId: 'cable_y_lateral_raise', sets: 3, reps: '10+歇5s+10', rpe: 9.5, restSec: 60, note: '钢线齐胸全程外旋预拉启动，至肩胛面即停，双侧做完算1组' }
              ]
            },
            {
              dayName: '周二', title: '拉日 A（背阔宽度/厚度 + 后束 + 二头）', isRest: false,
              warmup: '弹力带肩袖外旋与绕肩30次 + 轻重量下拉激活15次',
              cardioTip: '步数达标即可，保护次日腿训精力',
              stretch: '背阔肌悬吊/门框拉伸 + 胸椎猫牛放松',
              exercises: [
                { exerciseId: 'single_arm_cable_pulldown', sets: 4, reps: '12/12/10/10', rpe: 8.5, restSec: 90, note: '对握按膝稳胸椎，肩胛先下沉内收再动肘；第4组10次力竭+歇5s+5次' },
                { exerciseId: 'neutral_grip_pulldown', sets: 4, reps: '12→8加重', rpe: 8, restSec: 90, note: '宽对握偏宽度/窄对握偏深度；降肋收腹不过分挺胸反弓腰' },
                { exerciseId: 'single_arm_machine_row', sets: 4, reps: '12（第4组10+5）', rpe: 8.5, restSec: 80, note: '肩膀往下推再后拉，回放先拉长背阔再动手；宁轻勿重不扭腰' },
                { exerciseId: 'flared_elbow_row', sets: 4, reps: '12-15', rpe: 8, restSec: 75, note: '正握开肘平衡前三个反/对握动作；不追重量只追肩胛挤压质感' },
                { exerciseId: 'seated_cable_bicep_curl', sets: 3, reps: '12', rpe: 8.5, restSec: 60, note: '坐地屈膝以膝盖顶稳大臂后侧，全程恒定张力不彻底伸直，手腕微勾不塌腕' }
              ]
            },
            {
              dayName: '周三', title: '腿日 A（先单侧唤醒稳定 → 后双侧重训）', isRest: false,
              warmup: '髋踝动态灵活5分钟 + 臀桥/徒手深蹲激活15次',
              cardioTip: '练后低强度慢走 10 分钟排酸',
              stretch: '臀腿深度拉伸 + 股四头与小腿拉伸',
              exercises: [
                { exerciseId: 'single_leg_rdl', sets: 3, reps: '12/侧', rpe: 8, restSec: 60, note: '全脚掌抓地、以髋为轴转动不弯腰；后腿必须内收防躯干旋转' },
                { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '10/侧', rpe: 8, restSec: 75, note: '重心90%压前腿、膝对脚尖，每下可换气不憋气，蹬地站起' },
                { exerciseId: 'barbell_front_squat', sets: 4, reps: '8-10', rpe: 8, restSec: 120, note: '负荷前置减压下背、专注股四；受限者可用高脚杯深蹲无缝替代（联名跟练原片 34:22 演示高脚杯替代版）' },
                { exerciseId: 'romanian_deadlift', sets: 4, reps: '10-12', rpe: 8, restSec: 90, note: '微屈膝锁定、臀向后关门，慢放离心「像呵护珍宝一样下放杠铃」' },
                { exerciseId: 'back_extension_45', sets: 3, reps: '15-20', rpe: 8, restSec: 60, note: '髂前上棘卡垫沿、以髋为轴臀腘拉起，补充后链耐力并减压腰椎' }
              ]
            },
            {
              dayName: '周四', title: '主动恢复日（练三休一 · 神经与关节修复）', isRest: true,
              warmup: '泡沫轴滚压大腿/背阔 + 猫牛式',
              cardioTip: '户外散步 8000–10000 步',
              stretch: '全身舒缓拉伸 15 分钟',
              exercises: []
            },
            {
              dayName: '周五', title: '推日 B（第二轮高频巩固 · 冲击渐进次数）', isRest: false,
              warmup: '弹力带绕肩30次 + 空杆卧推20次 + 轻重量胸激活15次',
              cardioTip: '减脂期可加 15 分钟爬坡快走',
              stretch: '胸大肌与肩前束拉伸',
              exercises: [
                { exerciseId: 'barbell_bench_press', sets: 4, reps: '12-10-8', rpe: 8, restSec: 90, note: '对比周一记录，争取多做1次或稳步+2.5kg；维持胸廓高压锅张力' },
                { exerciseId: 'incline_dumbbell_press', sets: 4, reps: '12', rpe: 8, restSec: 90, note: '45°上斜手腕微内扣，下放向远处拉伸，顶峰不完全锁死' },
                { exerciseId: 'weighted_dip', sets: 4, reps: '12（可力竭）', rpe: 9.5, restSec: 90, note: '身体后倾主打下胸，保护肩胛控制底线不盲目下沉过深' },
                { exerciseId: 'incline_skull_crusher', sets: 4, reps: '12-15', rpe: 8.5, restSec: 75, note: '15°微上斜凳+曲杆拉满三头长头；肘部外旋对抗，竖腕握紧绝不垂腕' },
                { exerciseId: 'cable_y_lateral_raise', sets: 3, reps: '10+歇5s+10', rpe: 9.5, restSec: 60, note: '外旋Y字肩胛面停止，慢速离心收尾平衡前后肩束' }
              ]
            },
            {
              dayName: '周六', title: '拉日 B（第二轮高频巩固 · 强化背部质感）', isRest: false,
              warmup: '弹力带绕肩30次 + 肩胛下沉激活15次',
              cardioTip: '步数 8000+，可加 10 分钟椭圆机/单车',
              stretch: '背阔肌与二头拉伸',
              exercises: [
                { exerciseId: 'single_arm_cable_pulldown', sets: 4, reps: '12/12/10/10', rpe: 8.5, restSec: 90, note: '先沉肩再动肘、底部放满拉长，第4组可用10+5休息暂停' },
                { exerciseId: 'neutral_grip_pulldown', sets: 4, reps: '8-12', rpe: 8, restSec: 90, note: '按个人弱项切宽/窄对握把，核心收紧不晃腰' },
                { exerciseId: 'single_arm_machine_row', sets: 4, reps: '12（第4组10+5）', rpe: 8.5, restSec: 80, note: '先压肩再后拉、回放先拉长背阔，宁轻勿重' },
                { exerciseId: 'flared_elbow_row', sets: 4, reps: '12-15', rpe: 8, restSec: 75, note: '正握开肘专注菱形肌与肩后束挤压，控制离心' },
                { exerciseId: 'seated_cable_bicep_curl', sets: 3, reps: '12', rpe: 8.5, restSec: 60, note: '坐地屈膝以膝盖顶稳大臂后侧，全程恒定张力不彻底伸直，手腕微勾不塌腕' }
              ]
            },
            {
              dayName: '周日', title: '腿日 B（第二轮下肢强化 · 后链与股四兼顾）', isRest: false,
              warmup: '最伟大拉伸 + 髋踝激活 + 空杆深蹲15次',
              cardioTip: '练后轻柔慢走与充分碳水蛋白补给',
              stretch: '臀腿深度拉伸 + 泡沫轴松解',
              exercises: [
                { exerciseId: 'single_leg_rdl', sets: 3, reps: '12/侧', rpe: 8, restSec: 60, note: '后腿内收稳骨盆，动作质量大于下放幅度' },
                { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '10/侧', rpe: 8, restSec: 75, note: '微前倾偏臀 / 直立多足背屈偏股四，按弱项微调' },
                { exerciseId: 'barbell_front_squat', sets: 4, reps: '8-10', rpe: 8, restSec: 120, note: '负荷前置减压下背、专注股四；受限者可用高脚杯深蹲无缝替代（联名跟练原片 34:22 演示高脚杯替代版）' },
                { exerciseId: 'romanian_deadlift', sets: 4, reps: '10-12', rpe: 8, restSec: 90, note: '杠铃紧贴胫骨、全程锁死脊柱中立，慢速离心' },
                { exerciseId: 'back_extension_45', sets: 3, reps: '15-20', rpe: 8, restSec: 60, note: '以髋为轴夹臀拉起，收尾稳固后侧链' }
              ]
            }
          ]
        },
        {
          id: 'ks_classic_split_6',
          name: '凯圣王 · 新版经典三分化（胸手腹 / 背二脊柱 / 腿肩）',
          subtitle: '18个精选动作 · 胸肩错峰恢复 · 2×5力量+4×10肌肥大复合配比 · 护肩防借力',
          creatorTag: 'B站 凯圣王 经典复刻',
          creatorKey: 'kaizen',
          sourceUrl: 'https://www.bilibili.com/video/BV1hjUVYJE8X/',
          sourceLabel: '去B站看 凯圣王 三分化计划上/中/下 ↗',
          daysPerWeek: 6,
          equipLabel: '商业健身房（自由重量+蝴蝶机/龙门架）',
          match: { goals: ['lean_bulk', 'recomp', 'std_cut', 'fast_bulk'], levels: ['beginner', 'intermediate', 'advanced'], days: [5, 6], equip: ['gym', 'gym_free'] },
          rationale: '完整复刻 B 站凯圣王「新版三分化（计划上/中/下）」：独具匠心地将肩部移至腿日（胸手腹 / 背二脊柱 / 腿肩），彻底避免练完胸后三角肌力竭练不透肩的痛点。胸日先用蝴蝶机激活再用 2×5+4×10 卧推兼顾力量与维度，并加入肩胛俯卧撑护肩、靠墙划船杜绝借力、背日融入 RDL 强脊柱！',
          progressionRule: '凯圣王节奏与周期思路：卧推/深蹲主项稳守 RPE 7 保证动作质量，孤立与辅助项 RPE 8.5 扎实充血；连续执行 3 周后第 4 周可安排强度降 50% 的卸载周恢复中枢神经。',
          cardioStrategy: '胸/背日练后可做 15–20 分钟中低强度爬坡或功率车；腿+肩日容量大，练后仅做 5–10 分钟慢走与拉伸即可。',
          coachPrinciples: [
            { title: '1. 胸肩错峰（腿+肩）', text: '把哑铃推举与单手侧平举安排在腿日，让三角肌在前一日完全恢复，既避免推日肩前束过劳，又能把肩部推举重量推得更高。' },
            { title: '2. 2×5 力量 + 4×10 肌肥大', text: '平板杠铃卧推先用 2 组 5 次建立神经力量募集（RPE 7），再切 4 组 10 次累计肌肥大代谢压力，力量与胸围同步上涨。' },
            { title: '3. 护肩与防借力细节', text: '胸日用蝴蝶机预激活+肩胛俯卧撑强化前锯肌；背日加入靠墙哑铃划船锁死骨盆防晃腰，把每一分力量都打进目标肌群。' },
            { title: '4. 脊柱与单腿稳定性', text: '背日收尾融入罗马尼亚硬拉强化竖脊肌与脊柱耐力，腿日以单腿硬拉开场唤醒本体感觉再进深蹲，长久训练不伤腰膝。' }
          ],
          days: [
            {
              dayName: '周一', title: '胸 + 三头 + 腹肌（蝴蝶机激活 + 2×5/4×10 卧推）', isRest: false,
              warmup: '肩袖外旋与绕肩 + 轻重量蝴蝶机找胸肌发力感',
              cardioTip: '减脂期练后爬坡快走 15–20 分钟',
              stretch: '胸大肌门框拉伸 + 三头拉伸',
              exercises: [
                { exerciseId: 'pec_deck_fly', sets: 3, reps: '12-15', rpe: 7.5, restSec: 60, note: '凯圣王胸日开场：先用固定轨迹孤立激活胸大肌发力感与沉肩轨迹' },
                { exerciseId: 'barbell_bench_press', sets: 6, reps: '前2组5次+后4组10次', rpe: 7, restSec: 120, note: '前2组5次主攻神经力量，后4组10次主攻肌肥大，全程稳守RPE 7' },
                { exerciseId: 'incline_dumbbell_press', sets: 4, reps: '12', rpe: 8.5, restSec: 90, note: '30-45°上斜轰炸上胸，控速离心不弹震' },
                { exerciseId: 'scapular_push_up', sets: 3, reps: '15-20（力竭）', rpe: 9, restSec: 45, note: '直臂锁定仅做肩胛前引后缩，强化前锯肌预防卧推肩痛' },
                { exerciseId: 'cable_bar_pushdown', sets: 4, reps: '12', rpe: 8.5, restSec: 60, note: '龙门架直杆下压（龙门臂屈伸），固定大臂贴身沿半圆压直挤压三头' },
                { exerciseId: 'cable_crunch', sets: 2, reps: '20', rpe: 8.5, restSec: 45, note: '站姿/跪姿龙门卷腹，主动卷曲胸椎而非直背弯腰，收尾强化腹直肌' }
              ]
            },
            {
              dayName: '周二', title: '背 + 二头 + 脊柱后链（引体 + 靠墙划船 + RDL）', isRest: false,
              warmup: '弹力带肩袖唤醒 + 猫牛式脊柱流动',
              cardioTip: '日常 8000 步或功率车 15 分钟',
              stretch: '背阔肌拉伸 + 腘绳肌舒缓拉伸',
              exercises: [
                { exerciseId: 'pull_up', sets: 4, reps: '10', rpe: 8.5, restSec: 105, note: '自重不足可用辅助器械或弹力带，胸口找杠先沉肩再拉' },
                { exerciseId: 'seated_cable_row', sets: 4, reps: '12', rpe: 8.5, restSec: 90, note: '中立对握坐姿划船，挺胸不晃腰充分夹背' },
                { exerciseId: 'underhand_lat_pulldown', sets: 4, reps: '12', rpe: 8.5, restSec: 90, note: '与肩同宽反握贴身下拉，深度刺激背阔肌下沿' },
                { exerciseId: 'wall_supported_db_row', sets: 2, reps: '15', rpe: 8.5, restSec: 60, note: '凯圣王特色：靠墙固定骨盆彻底杜绝借力，高次数收紧背阔' },
                { exerciseId: 'romanian_deadlift', sets: 4, reps: '12-15', rpe: 8.5, restSec: 90, note: '中等重量高次数强化竖脊肌、脊柱抗屈与后侧链稳定' },
                { exerciseId: 'ez_bar_curl', sets: 4, reps: '12（力竭）', rpe: 9.5, restSec: 60, note: '曲杆/直杆弯举大臂夹紧不甩腰，末尾冲至标准动作力竭' }
              ]
            },
            {
              dayName: '周三', title: '腿 + 肩（单腿开场 + 深蹲三连 + 南瓜肩）', isRest: false,
              warmup: '髋踝灵活激活 + 臀桥唤醒 + 肩袖轻旋',
              cardioTip: '练后慢走 10 分钟即可',
              stretch: '臀腿拉伸 + 股四头与三角肌拉伸',
              exercises: [
                { exerciseId: 'single_leg_rdl', sets: 3, reps: '12/侧', rpe: 7.5, restSec: 60, note: '不力竭，先激活单腿平衡与髋铰链本体感觉' },
                { exerciseId: 'barbell_back_squat', sets: 3, reps: '8-10', rpe: 7, restSec: 120, note: '稳守RPE 7保证深蹲深度、膝盖轨迹与腹压稳定' },
                { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '12/侧', rpe: 7, restSec: 75, note: '重心前移压前脚，补强单侧股四头与臀肌对称性' },
                { exerciseId: 'goblet_squat', sets: 3, reps: '12', rpe: 7, restSec: 60, note: '前置哑铃躯干直立，安全补足股四头代谢泵感' },
                { exerciseId: 'db_shoulder_press', sets: 4, reps: '12', rpe: 8.5, restSec: 90, note: '胸肩错峰满状态推肩，肩胛平面30°前倾护肩峰' },
                { exerciseId: 'single_arm_db_lateral_raise', sets: 4, reps: '15/侧（近力竭）', rpe: 9.5, restSec: 60, note: '一手拉住器械立柱、双脚微内收躯干倾斜，持哑铃做单手侧平举打宽肩中束' }
              ]
            },
            {
              dayName: '周四', title: '主动恢复日（练三休一 · 卸载与筋膜松解）', isRest: true,
              warmup: '泡沫轴滚压全身主要肌群',
              cardioTip: '轻松快走 8000–10000 步',
              stretch: '全身舒缓拉伸大合集 15 分钟',
              exercises: []
            },
            {
              dayName: '周五', title: '胸 + 三头 + 腹肌（第二轮循环）', isRest: false,
              warmup: '肩袖热身 + 轻重量蝴蝶机预热',
              cardioTip: '减脂期爬坡快走 15 分钟',
              stretch: '胸大肌与三头拉伸',
              exercises: [
                { exerciseId: 'pec_deck_fly', sets: 3, reps: '12-15', rpe: 7.5, restSec: 60, note: '充分拉伸胸肌外沿，找准发力感进入卧推' },
                { exerciseId: 'barbell_bench_press', sets: 6, reps: '前2组5次+后4组10次', rpe: 7, restSec: 120, note: '保持高标准轨迹，动作流畅稳步渐进' },
                { exerciseId: 'incline_dumbbell_press', sets: 4, reps: '12', rpe: 8.5, restSec: 90, note: '上斜哑铃稳控离心2秒' },
                { exerciseId: 'scapular_push_up', sets: 3, reps: '15-20（力竭）', rpe: 9, restSec: 45, note: '直臂肩胛前引强化前锯肌' },
                { exerciseId: 'cable_bar_pushdown', sets: 4, reps: '12', rpe: 8.5, restSec: 60, note: '龙门架直杆下压（龙门臂屈伸），固定大臂贴身沿半圆压直挤压三头' },
                { exerciseId: 'cable_crunch', sets: 2, reps: '20', rpe: 8.5, restSec: 45, note: '站姿/跪姿龙门卷腹，主动卷曲胸椎而非直背弯腰，收尾强化腹直肌' }
              ]
            },
            {
              dayName: '周六', title: '背 + 二头 + 脊柱后链（第二轮循环）', isRest: false,
              warmup: '弹力带绕肩与背阔轻激活',
              cardioTip: '日常 8000 步',
              stretch: '背阔肌与后链拉伸',
              exercises: [
                { exerciseId: 'pull_up', sets: 4, reps: '10', rpe: 8.5, restSec: 105, note: '沉肩启动拒绝甩腿借力' },
                { exerciseId: 'seated_cable_row', sets: 4, reps: '12', rpe: 8.5, restSec: 90, note: '肩胛后缩挤压中背部' },
                { exerciseId: 'underhand_lat_pulldown', sets: 4, reps: '12', rpe: 8.5, restSec: 90, note: '反握贴身下压刺激背阔下沿' },
                { exerciseId: 'wall_supported_db_row', sets: 2, reps: '15', rpe: 8.5, restSec: 60, note: '靠墙锁死骨盆专注单侧背阔收缩' },
                { exerciseId: 'romanian_deadlift', sets: 4, reps: '12-15', rpe: 8.5, restSec: 90, note: '保持脊柱中立强化下背耐力' },
                { exerciseId: 'ez_bar_curl', sets: 4, reps: '12（力竭）', rpe: 9.5, restSec: 60, note: '慢速离心榨干肱二头肌' }
              ]
            },
            {
              dayName: '周日', title: '腿 + 肩（第二轮循环）', isRest: false,
              warmup: '髋踝动态激活 + 空杆深蹲15次',
              cardioTip: '练后慢走与拉伸排酸',
              stretch: '臀腿与肩部全面拉伸',
              exercises: [
                { exerciseId: 'single_leg_rdl', sets: 3, reps: '12/侧', rpe: 7.5, restSec: 60, note: '单腿稳定唤醒后侧链' },
                { exerciseId: 'barbell_back_squat', sets: 3, reps: '8-10', rpe: 7, restSec: 120, note: '稳控RPE 7打牢下肢基础力量' },
                { exerciseId: 'bulgarian_split_squat', sets: 3, reps: '12/侧', rpe: 7, restSec: 75, note: '前腿主导蹬地起' },
                { exerciseId: 'goblet_squat', sets: 3, reps: '12', rpe: 7, restSec: 60, note: '股四头深度泵感补刀' },
                { exerciseId: 'db_shoulder_press', sets: 4, reps: '12', rpe: 8.5, restSec: 90, note: '核心收紧不折腰推肩' },
                { exerciseId: 'single_arm_db_lateral_raise', sets: 4, reps: '15/侧（近力竭）', rpe: 9.5, restSec: 60, note: '一手拉住器械立柱、双脚微内收躯干倾斜，持哑铃做单手侧平举打宽肩中束' }
              ]
            }
          ]
        },
        {
          id: 'ks_5x5_periodized_3',
          name: '凯圣王 · 新手 5×5 力量筑基 & 四周周期化（3练/周）',
          subtitle: '3天高效打底 · 三大项5×5神经筑基 + 周期化卸载周理念 · 新手省私教费必练',
          creatorTag: 'B站 凯圣王 新手力量复刻',
          creatorKey: 'kaizen',
          sourceUrl: 'https://search.bilibili.com/all?keyword=%E5%87%AF%E5%9C%A3%E7%8E%8B%205%E4%B9%985%E8%AE%AD%E7%BB%83%E8%AE%A1%E5%88%92',
          sourceLabel: '去B站看 凯圣王 5×5 与周期化教学 ↗',
          daysPerWeek: 3,
          equipLabel: '商业健身房（自由重量三大项为主）',
          match: { goals: ['lean_bulk', 'recomp', 'std_cut', 'fast_bulk'], levels: ['beginner', 'intermediate'], days: [3, 4], equip: ['gym', 'gym_free'] },
          rationale: '结合 B 站凯圣王经典「新手 5×5 力量计划」与「四周周期化（力量→容量→卸载周）」底层框架：每周仅需 3 次、每次 55–65 分钟，用最精炼的三大项复合动作快速建立神经募集与全身力量天花板，周五再补足肌肥大容量，特别适合零基础至 1 年内训练者系统起飞。',
          progressionRule: '凯圣王 5×5 + 四周周期法：前 2 周扎实完成 5×5（全部做满下周稳加 2.5kg，深蹲/硬拉可+2.5–5kg）；第 3 周切 12–15 次高容量补足红肌耐力；第 4 周安排「卸载周」（重量降至 50%，轻快做 15 次缓解中枢与关节疲劳）。',
          cardioStrategy: '每周 3 天力量训练之间隔天休息，休息日可安排 30 分钟户外快走/爬坡或保持 8000–10000 步，不干扰下一次三大项恢复。',
          coachPrinciples: [
            { title: '1. 5×5 建立力量底座', text: '新手前期增肌瓶颈往往源于神经募集弱、推不动重量；用 5 组 5 次专注深蹲、卧推、硬拉、划船、推举五大黄金复合动作，打好终身受用的动作模式。' },
            { title: '2. 第 3 周补齐耐力短板', text: '凯圣王强调红白肌纤维兼顾：前两周主攻力量与中低次数，第 3 周提高至 12–20 次高容量组，弥补肌耐力与代谢压力短板。' },
            { title: '3. 第 4 周主动卸载周', text: '卸载周不是彻底躺平不动，而是把强度降至约 50% 来一次轻松舒服的 15RM 恢复性训练，快速清空神经疲劳并调节恢复激素。' },
            { title: '4. 练一休一超高执行率', text: '周一/三/五 3 练结构极易长期坚持，哪怕加班出差也能 100% 履约，是最稳健的新手转型进阶方案。' }
          ],
          days: [
            {
              dayName: '周一', title: '力量筑基 A（深蹲 5×5 + 卧推 5×5 + 杠铃划船 5×5）', isRest: false,
              warmup: '科学动态热身 + 空杆深蹲/卧推各20次 + 轻重量递增2组',
              cardioTip: '练后慢走 10 分钟放松即可',
              stretch: '胸大肌与臀腿静态拉伸',
              exercises: [
                { exerciseId: 'barbell_back_squat', sets: 5, reps: '5', rpe: 8, restSec: 150, note: '凯圣王5×5核心：每组动作标准一致，5组全满下次+2.5kg' },
                { exerciseId: 'barbell_bench_press', sets: 5, reps: '5', rpe: 8, restSec: 120, note: '沉肩起桥核心稳压，下放2秒触胸后爆发推起' },
                { exerciseId: 'barbell_row', sets: 5, reps: '5', rpe: 8, restSec: 120, note: '固定俯身髋铰链不甩腰，拉向肚脐强化背部厚度' },
                { exerciseId: 'weighted_dip', sets: 3, reps: '10', rpe: 8, restSec: 75, note: '辅助补强下胸与肱三头肌锁定力量' },
                { exerciseId: 'cable_crunch', sets: 3, reps: '15', rpe: 8, restSec: 60, note: '强化深蹲硬拉所需核心腹压能力' }
              ]
            },
            {
              dayName: '周二', title: '恢复与步数日', isRest: true,
              warmup: '猫牛式 + 胸椎灵活度',
              cardioTip: '户外快走或爬坡 30 分钟（8000–10000 步）',
              stretch: '泡沫轴滚压大腿与上背',
              exercises: []
            },
            {
              dayName: '周三', title: '力量筑基 B（深蹲 5×5 + 站姿推举 5×5 + 传统硬拉）', isRest: false,
              warmup: '髋踝动态激活 + 弹力带肩袖绕环 + 硬拉空杆铰链',
              cardioTip: '硬拉消耗大，练后不加额外剧烈有氧',
              stretch: '下背、腘绳肌与肩部拉伸',
              exercises: [
                { exerciseId: 'barbell_back_squat', sets: 5, reps: '5', rpe: 7.5, restSec: 150, note: '保持动作流畅，可较周一略轻5-10%做技术强化' },
                { exerciseId: 'ohp_barbell', sets: 5, reps: '5', rpe: 8, restSec: 120, note: '夹臀收腹防折腰，手腕中立垂直顶过头顶' },
                { exerciseId: 'barbell_deadlift', sets: 3, reps: '5', rpe: 8, restSec: 180, note: '神经消耗最高，3组高质量5次即可；杠铃贴胫骨拉紧空隙再起' },
                { exerciseId: 'pull_up', sets: 3, reps: '8-10', rpe: 8, restSec: 90, note: '平衡垂直拉力量，自重不够可用辅助器械' },
                { exerciseId: 'face_pull', sets: 3, reps: '15', rpe: 8, restSec: 60, note: '外旋强化肩袖与后束，平衡推拉体态' }
              ]
            },
            {
              dayName: '周四', title: '恢复与步数日', isRest: true,
              warmup: '最伟大拉伸 5 分钟',
              cardioTip: '轻松快走或功率车 25–30 分钟',
              stretch: '全身舒缓拉伸 10 分钟',
              exercises: []
            },
            {
              dayName: '周五', title: '推拉蹲容量补强 C（10–15次肌肥大 + 红肌耐力）', isRest: false,
              warmup: '全身动态热身操 + 目标关节轻重量预热',
              cardioTip: '减脂期可加 15–20 分钟爬坡快走',
              stretch: '全身拉伸大合集 15 分钟',
              exercises: [
                { exerciseId: 'hack_squat_machine', sets: 4, reps: '10-12', rpe: 8, restSec: 90, note: '凯圣王思路：大重量深蹲后用固定器械安全堆高股四头容量' },
                { exerciseId: 'incline_dumbbell_press', sets: 4, reps: '10-12', rpe: 8.5, restSec: 90, note: '补足上胸维度与双侧平衡' },
                { exerciseId: 'seated_cable_row', sets: 4, reps: '10-12', rpe: 8.5, restSec: 75, note: '对握坐姿划船补足中背肌肥大刺激' },
                { exerciseId: 'romanian_deadlift', sets: 3, reps: '10-12', rpe: 8, restSec: 90, note: '中重量慢离心雕塑腘绳肌与臀大肌' },
                { exerciseId: 'db_lateral_raise', sets: 4, reps: '15', rpe: 9, restSec: 60, note: '高次数雕塑肩中束宽度与体态线条' }
              ]
            },
            {
              dayName: '周六', title: '主动恢复日', isRest: true,
              warmup: '无',
              cardioTip: '户外活动或步行 8000+ 步',
              stretch: '泡沫轴放松与静态拉伸',
              exercises: []
            },
            {
              dayName: '周日', title: '完全休息日（准备下周渐进或第4周卸载）', isRest: true,
              warmup: '无',
              cardioTip: '保证 7.5–8 小时睡眠与足量蛋白摄入',
              stretch: '轻松伸展',
              exercises: []
            }
          ]
        }
      ];

      // =========================================================
      // 4B. Cardio & Ball-Sports Catalog (27 Sports + Custom)
      // =========================================================
      const CARDIO_CATEGORIES = {
        ball: '🏐 球类运动',
        run_walk: '🏃 跑步健走',
        gym_machine: '🚴 器械有氧',
        outdoor_water: '🏊 骑行水上',
        home_hiit: '🔥 居家燃脂',
        custom: '✏️ 自定义有氧'
      };

      const CARDIO_INTENSITIES = {
        light: { label: '轻松休闲', mult: 0.8, desc: '呼吸顺畅、可轻松交谈（Zone 1–2）' },
        moderate: { label: '中等对抗 / 常规', mult: 1.0, desc: '微微出汗、心率稳定（燃脂主力 Zone 2–3）' },
        vigorous: { label: '高强度竞技 / 冲刺', mult: 1.25, desc: '大汗淋漓、间歇高心率（Zone 4–5）' }
      };

      const CARDIO_SPORTS = [
        // 球类运动 (10)
        { id: 'air_volleyball', category: 'ball', name: '气排球', icon: '🏐', met: 4.8, defaultMin: 60, desc: '全身移动、弹跳扣杀与接发球间歇，对肩肘膝冲击比硬排更柔和' },
        { id: 'volleyball', category: 'ball', name: '排球（硬排/沙滩排球）', icon: '🏐', met: 5.5, defaultMin: 60, desc: '连续起跳拦网、扑救折返与爆发挥臂，提升下肢爆发与反应速度' },
        { id: 'badminton', category: 'ball', name: '羽毛球', icon: '🏸', met: 6.0, defaultMin: 60, desc: '高频米字步急停蹬跨与高远球抽杀，燃脂与心肺区间兼具' },
        { id: 'basketball', category: 'ball', name: '篮球（半场/全场）', icon: '🏀', met: 7.5, defaultMin: 60, desc: '高强度冲刺、变向对抗与抢板弹跳，属于极佳的高耗能球类有氧' },
        { id: 'table_tennis', category: 'ball', name: '乒乓球', icon: '🏓', met: 4.2, defaultMin: 45, desc: '快速步法移动与核心转体拉弧圈，适合中高频率轻负荷日常消耗' },
        { id: 'tennis', category: 'ball', name: '网球', icon: '🎾', met: 7.0, defaultMin: 60, desc: '底线多拍往返与网前截击冲刺，兼顾下肢耐力与全身协调' },
        { id: 'football', category: 'ball', name: '足球（5人/7人/11人制）', icon: '⚽', met: 8.0, defaultMin: 60, desc: '长距离跑动穿插无氧变向冲刺，显著拉高有氧耐力与净消耗' },
        { id: 'pickleball', category: 'ball', name: '匹克球', icon: '🥎', met: 5.0, defaultMin: 60, desc: '节奏轻快、上手门槛友好的网前对抗运动，膝踝压力适中' },
        { id: 'squash', category: 'ball', name: '壁球', icon: '🎾', met: 8.5, defaultMin: 45, desc: '高密度密闭场地折返跑与挥拍爆发，单位时间燃脂极高' },
        { id: 'bowling_billiards', category: 'ball', name: '台球 / 保龄球（休闲球类）', icon: '🎱', met: 3.0, defaultMin: 60, desc: '偏低强度的站立走动与精准出杆/投球活动，适合恢复日轻量累计' },

        // 跑步健走 (5)
        { id: 'incline_walk', category: 'run_walk', name: '爬坡快走（坡度 8–12%）', icon: '⛰️', met: 5.5, defaultMin: 30, supportsDistance: true, desc: '经典低冲击 Zone 2 爬坡有氧，护膝且不干扰大重量下肢恢复' },
        { id: 'brisk_walk', category: 'run_walk', name: '户外快走 / 健步走', icon: '🚶', met: 4.3, defaultMin: 45, supportsDistance: true, desc: '保持 5.5–6.5 km/h 快步频，适合日常刷步数与恢复日燃脂' },
        { id: 'jogging', category: 'run_walk', name: '慢跑 / 跑步机（配速 6\'00"–7\'00"）', icon: '🏃', met: 8.0, defaultMin: 30, supportsDistance: true, desc: '稳定耐力心肺区跑步，注意步频保持 170+ 减轻膝关节冲击' },
        { id: 'fast_run', category: 'run_walk', name: '中高速跑 / 间歇跑（配速 <5\'30"）', icon: '⚡', met: 10.5, defaultMin: 30, supportsDistance: true, desc: '高心率乳酸阈值与间歇冲刺跑，提升最大摄氧量与后燃效应' },
        { id: 'hiking', category: 'run_walk', name: '登山 / 户外徒步', icon: '🥾', met: 6.5, defaultMin: 90, supportsDistance: true, desc: '长时累计爬升与户外全身耐力行进，下山注意护膝控速' },

        // 器械有氧 (4)
        { id: 'spin_bike', category: 'gym_machine', name: '动感单车 / 功率车', icon: '🚴', met: 7.0, defaultMin: 30, supportsDistance: true, desc: '零着地冲击的下肢有氧，适合大体重人士或练腿日前后心肺巩固' },
        { id: 'elliptical', category: 'gym_machine', name: '椭圆机', icon: '🌀', met: 5.8, defaultMin: 30, supportsDistance: true, desc: '上下肢协调发力、轨迹平顺护膝，兼顾心肺与全身热消耗' },
        { id: 'rowing_machine', category: 'gym_machine', name: '划船机', icon: '🚣', met: 7.8, defaultMin: 20, supportsDistance: true, desc: '蹬腿-核心-背部完整链条联动，调动约 80% 全身肌群参与' },
        { id: 'stair_master', category: 'gym_machine', name: '楼梯机 / 登楼机', icon: '🪜', met: 8.5, defaultMin: 25, desc: '高密度髋伸与臀腿耐力攀登，单位时间心率提升极快' },

        // 骑行水上 (4)
        { id: 'outdoor_cycling', category: 'outdoor_water', name: '户外骑行（公路/山地车）', icon: '🚲', met: 7.2, defaultMin: 45, supportsDistance: true, desc: '中长途耐力拉练，建议保持 80–95 rpm 轻齿比高踏频保护膝盖' },
        { id: 'swimming', category: 'outdoor_water', name: '游泳（蛙泳/自由泳）', icon: '🏊', met: 7.5, defaultMin: 40, supportsDistance: true, desc: '水浮力卸除关节压力，适合强化背肩心肺及全身协同消耗' },
        { id: 'frisbee', category: 'outdoor_water', name: '飞盘（极限飞盘）', icon: '🥏', met: 6.8, defaultMin: 60, desc: '频繁跑位冲刺与急停接盘，团队配合趣味性与燃脂强度兼顾' },
        { id: 'skating_ski', category: 'outdoor_water', name: '滑冰 / 轮滑 / 滑雪', icon: '⛷️', met: 6.8, defaultMin: 60, desc: '持续下肢等长控制与平衡重心转移，极佳的核心与髋稳定性训练' },

        // 居家燃脂 (4)
        { id: 'jump_rope', category: 'home_hiit', name: '跳绳', icon: '🪢', met: 10.0, defaultMin: 20, desc: '高效便携的爆发弹跳有氧，前脚掌轻落地面、微屈膝缓冲' },
        { id: 'home_hiit', category: 'home_hiit', name: '居家 HIIT / 波比跳燃脂', icon: '🔥', met: 9.0, defaultMin: 20, desc: '短间歇高爆发循环（如 30s 运动/30s 休息），短时间拉升代谢率' },
        { id: 'aerobics_dance', category: 'home_hiit', name: '燃脂操 / 尊巴 / 帕梅拉 / 有氧拳击', icon: '💃', met: 6.5, defaultMin: 35, desc: '音乐节拍驱动的全身连贯律动与出拳，轻松坚持中高心率' },
        { id: 'yoga_pilates', category: 'home_hiit', name: '流瑜伽 / 普拉提 / 拉伸恢复', icon: '🧘', met: 3.2, defaultMin: 45, desc: '侧重呼吸控制、核心柔韧与练后神经系统放松修复' }
      ];

      const CARDIO_SPORT_MAP = Object.create(null);
      CARDIO_SPORTS.forEach(function (sp) { CARDIO_SPORT_MAP[sp.id] = sp; });


  g.FitCraftData = Object.assign(g.FitCraftData || {}, {
    PLANS: PLANS,
    CARDIO_CATEGORIES: CARDIO_CATEGORIES,
    CARDIO_INTENSITIES: CARDIO_INTENSITIES,
    CARDIO_SPORTS: CARDIO_SPORTS,
    CARDIO_SPORT_MAP: CARDIO_SPORT_MAP
  });
})(window);
