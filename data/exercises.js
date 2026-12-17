(function (g) {
  'use strict';

      // =========================================================
      // 3. Exercise Library (62 Exercises across 9 Categories)
      // =========================================================
      const MUSCLE_LABELS = {
        chest: '胸部',
        back: '背部',
        legs: '臀腿',
        shoulders: '肩部',
        arms: '手臂',
        core: '核心',
        cardio: '有氧体能',
        warmup: '热身激活',
        stretch: '练后拉伸'
      };

      const EQUIP_LABELS = {
        barbell: '杠铃',
        dumbbell: '哑铃',
        machine: '器械/龙门架',
        bodyweight: '徒手/自重',
        cardio_eq: '有氧/综合'
      };

      const DIFF_LABELS = {
        beginner: '新手友好',
        intermediate: '中阶进阶',
        advanced: '高阶挑战'
      };

      const EXERCISES = [
        // CHEST (6)
        {
          id: 'barbell_bench_press', name: '平板杠铃卧推', enName: 'Barbell Bench Press',
          muscle: 'chest', secondaryMuscles: ['shoulders', 'arms'], equipment: 'barbell', difficulty: 'intermediate', pattern: 'push',
          defaultSets: 4, defaultReps: '6-8', restSec: 120,
          steps: ['平躺于卧推凳，双眼位于杠铃正下方，双脚稳踩地面', '肩胛骨后缩下沉贴紧凳面，自然微弓下背', '比肩略宽握距取杠，控制 2-3 秒下放至下胸乳头连线处', '发力垂直上推至手肘微屈锁紧位置，保持胸肌张力'],
          breathing: '下放时吸气蓄力，上推过最难点后呼气',
          mistakes: ['手肘外展呈 90 度（正确应约 45-60 度以保护肩袖）', '臀部离开凳面借力', '杠铃自由落体砸胸反弹'],
          alternatives: { easier: 'dumbbell_bench_press', harder: 'incline_barbell_press' }
        },
        {
          id: 'dumbbell_bench_press', name: '平板哑铃卧推', enName: 'Dumbbell Bench Press',
          muscle: 'chest', secondaryMuscles: ['shoulders', 'arms'], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'push',
          defaultSets: 4, defaultReps: '8-12', restSec: 90,
          steps: ['双手持哑铃坐于凳端，借膝盖顶起后躺下', '肩胛后缩沉肩，哑铃置于胸侧，大臂与躯干约 45 度角', '有控制地下放至胸部两侧有明显拉伸感', '胸肌发力向上推起并微微向中间靠拢，但不碰撞哑铃'],
          breathing: '下放吸气，推起呼气',
          mistakes: ['耸肩导致斜方肌代偿', '哑铃下落过浅未充分拉伸胸肌', '最高点互相撞击丢失顶峰张力'],
          alternatives: { easier: 'push_up', harder: 'barbell_bench_press' }
        },
        {
          id: 'incline_dumbbell_press', name: '上斜哑铃卧推', enName: 'Incline Dumbbell Press',
          muscle: 'chest', secondaryMuscles: ['shoulders', 'arms'], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'push',
          defaultSets: 3, defaultReps: '8-12', restSec: 90,
          steps: ['将卧推凳调至 30°-45°（角度过陡易偏三角肌前束）', '沉肩挺胸，双脚稳踩地面', '哑铃沿上胸正上方弧线下放至锁骨下方两侧', '上胸发力推起至顶部微收拢'],
          breathing: '下放吸气，发力推起呼气',
          mistakes: ['凳面角度调到 60° 以上变成推肩', '肘部过度打开导致肩前侧不适', '核心松懈腰椎过度反弓'],
          alternatives: { easier: 'incline_push_up', harder: 'incline_barbell_press' }
        },
        {
          id: 'incline_barbell_press', name: '上斜杠铃卧推', enName: 'Incline Barbell Press',
          muscle: 'chest', secondaryMuscles: ['shoulders', 'arms'], equipment: 'barbell', difficulty: 'intermediate', pattern: 'push',
          defaultSets: 4, defaultReps: '6-10', restSec: 120,
          steps: ['调好 30° 上斜凳，肩胛紧贴靠背', '略宽于肩正握杠铃，取杠至上胸正上方', '控制下放轻触锁骨下方 2-3 厘米处', '沿略微向后上方轨迹推回起始位'],
          breathing: '下放吸气，上推呼气',
          mistakes: ['杠铃落点偏向下胸', '手腕向后过度折叠', '单侧借力造成左右晃动'],
          alternatives: { easier: 'incline_dumbbell_press', harder: 'weighted_dip' }
        },
        {
          id: 'cable_chest_fly', name: '龙门架绳索夹胸', enName: 'Cable Chest Fly',
          muscle: 'chest', secondaryMuscles: ['shoulders'], equipment: 'machine', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '12-15', restSec: 60,
          steps: ['站于龙门架中央前跨半步，躯干微前倾保持稳定', '手肘保持固定微屈约 15-20°', '胸肌主导带动双臂向胸前画弧线合拢并挤压 1 秒', '缓慢控制回放至胸部打开拉伸状态'],
          breathing: '合拢挤压时呼气，打开拉伸时吸气',
          mistakes: ['全程弯曲伸直手肘变成推胸', '身体前后晃动借惯性拉扯', '肩部前探耸肩'],
          alternatives: { easier: 'pec_deck_fly', harder: 'weighted_dip' }
        },
        {
          id: 'push_up', name: '标准俯卧撑', enName: 'Standard Push-Up',
          muscle: 'chest', secondaryMuscles: ['shoulders', 'arms', 'core'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'push',
          defaultSets: 4, defaultReps: '10-20', restSec: 60,
          steps: ['双手略宽于肩撑地，指尖朝前，肩在手腕正上方', '收紧核心与臀部，从头到脚踝成一条直线', '曲肘向后下方约 45° 夹角下放至胸部距地面 2-3 厘米', '发力推起回到平板支撑位'],
          breathing: '下降吸气，推起呼气',
          mistakes: ['塌腰或撅屁股', '大臂与身体呈 90° T字形下放', '只做半程“点头式”俯卧撑'],
          alternatives: { easier: 'incline_push_up', harder: 'dumbbell_bench_press' }
        },
        {
          id: 'incline_push_up', name: '上斜俯卧撑（新手降阶）', enName: 'Incline Push-Up',
          muscle: 'chest', secondaryMuscles: ['shoulders', 'core'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'push',
          defaultSets: 3, defaultReps: '12-18', restSec: 60,
          steps: ['双手撑于稳固椅子、沙发或史密斯架横杆', '保持核心收紧成直线', '慢速下放至胸口轻触支撑边缘', '胸肌发力推起'],
          breathing: '下放吸气，推起呼气',
          mistakes: ['支撑物滑动', '脖子前伸代偿', '下放速度过快'],
          alternatives: { easier: 'incline_push_up', harder: 'push_up' }
        },
        {
          id: 'pec_deck_fly', name: '蝴蝶机夹胸', enName: 'Pec Deck Fly',
          muscle: 'chest', secondaryMuscles: ['shoulders'], equipment: 'machine', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '12-15', restSec: 60,
          steps: ['调整座椅高度使手柄与胸中部齐平', '后背与肩胛贴紧靠垫，挺胸沉肩', '双臂内收将手柄于胸前合拢并停留 1 秒', '慢速放回至肘部与肩齐平即可'],
          breathing: '夹胸呼气，回放吸气',
          mistakes: ['后背离开靠垫借力', '回放角度过大拉伤肩前囊', '耸肩发力'],
          alternatives: { easier: 'push_up', harder: 'cable_chest_fly' }
        },
        {
          id: 'weighted_dip', name: '双杠臂屈伸（胸/三头）', enName: 'Chest Dips',
          muscle: 'chest', secondaryMuscles: ['arms', 'shoulders'], equipment: 'bodyweight', difficulty: 'intermediate', pattern: 'push',
          defaultSets: 3, defaultReps: '8-12', restSec: 90,
          steps: ['双手抓握双杠撑起身体，躯干略前倾约 20-30°', '下沉肩胛骨，缓慢屈肘下放至大臂与地面平行', '胸肌与肱三头肌共同发力推起至顶端微屈'],
          breathing: '下放吸气，撑起呼气',
          mistakes: ['下放过深超出肩关节活动度', '耸肩缩脖', '双腿大幅前后甩动'],
          alternatives: { easier: 'push_up', harder: 'barbell_bench_press' }
        },

        // BACK (7)
        {
          id: 'lat_pulldown', name: '高位下拉（宽握）', enName: 'Wide-Grip Lat Pulldown',
          muscle: 'back', secondaryMuscles: ['arms', 'shoulders'], equipment: 'machine', difficulty: 'beginner', pattern: 'pull',
          defaultSets: 4, defaultReps: '8-12', restSec: 90,
          steps: ['调整大腿压垫稳固卡住双腿，略宽于肩正握横杆', '微仰上身约 10-15°，先下沉肩胛骨启动', '手肘垂直向下向身体两侧拉至横杆接近上胸锁骨', '控制 2 秒慢放回顶端充分拉伸背阔肌'],
          breathing: '下拉呼气，还原吸气',
          mistakes: ['身体大幅后仰用体重惯性拽杆', '双手先弯臂发力导致小臂先酸', '拉至颈后造成颈椎压迫'],
          alternatives: { easier: 'band_pulldown', harder: 'pull_up' }
        },
        {
          id: 'pull_up', name: '引体向上', enName: 'Pull-Up',
          muscle: 'back', secondaryMuscles: ['arms', 'core'], equipment: 'bodyweight', difficulty: 'advanced', pattern: 'pull',
          defaultSets: 4, defaultReps: '5-10', restSec: 120,
          steps: ['正握单杠略宽于肩，悬垂时收紧核心与臀部避免晃动', '先沉肩收紧肩胛，想象手肘向下插向臀部两侧', '持续拉起直到下巴越过单杠或上胸靠近横杠', '控制下放至手臂接近伸直但保持肩部张力'],
          breathing: '上拉呼气，下放吸气',
          mistakes: ['借腿部踢蹬荡秋千', '半程拉起下巴未过杠', '肩部耸起完全卸力悬吊'],
          alternatives: { easier: 'lat_pulldown', harder: 'barbell_row' }
        },
        {
          id: 'barbell_row', name: '俯身杠铃划船', enName: 'Bent-Over Barbell Row',
          muscle: 'back', secondaryMuscles: ['core', 'arms'], equipment: 'barbell', difficulty: 'intermediate', pattern: 'pull',
          defaultSets: 4, defaultReps: '6-10', restSec: 120,
          steps: ['双脚与肩同宽，屈髋俯身约 45°，保持脊柱中立平直', '略宽于肩正握杠铃，自然悬垂', '手肘贴近身体向后上方拉起杠铃至肚脐与下胸之间', '顶峰夹紧中背部 1 秒后有控制地下放'],
          breathing: '上拉呼气，下放吸气',
          mistakes: ['腰椎弯曲圆背（极易伤腰）', '上身抬起过高借斜方肌和惯性拉', '手肘过度外撇'],
          alternatives: { easier: 'seated_cable_row', harder: 'pull_up' }
        },
        {
          id: 'single_arm_db_row', name: '单臂哑铃划船', enName: 'Single-Arm Dumbbell Row',
          muscle: 'back', secondaryMuscles: ['arms', 'core'], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'pull',
          defaultSets: 3, defaultReps: '10-12', restSec: 75,
          steps: ['单膝与同侧手撑于训练凳上，背部保持水平平直', '另一手垂直握住哑铃，保持肩胛稳定不塌腰', '沿弧线将哑铃拉向同侧髋部（而非直上直下）', '控制下放充分伸展背阔肌'],
          breathing: '拉起呼气，下放吸气',
          mistakes: ['躯干大幅扭转借力', '圆肩驼背拉扯', '直拉向腋窝变成二头弯举'],
          alternatives: { easier: 'seated_cable_row', harder: 'barbell_row' }
        },
        {
          id: 'seated_cable_row', name: '坐姿绳索划船', enName: 'Seated Cable Row',
          muscle: 'back', secondaryMuscles: ['arms', 'shoulders'], equipment: 'machine', difficulty: 'beginner', pattern: 'pull',
          defaultSets: 3, defaultReps: '10-12', restSec: 75,
          steps: ['双脚踩稳踏板，膝盖微屈，腰背挺直坐稳', '双手抓握 V 把手，肩部前伸感受背部拉伸', '挺胸同时将把手水平拉向腹部，肩胛骨向中间夹紧', '有控制地回放至起始位置'],
          breathing: '拉向腹部呼气，前伸吸气',
          mistakes: ['上身像划船一样大幅前后摆动', '耸肩靠近耳朵', '回放时彻底弓腰'],
          alternatives: { easier: 'band_pulldown', harder: 'barbell_row' }
        },
        {
          id: 'face_pull', name: '绳索面拉（后束与肩袖）', enName: 'Cable Face Pull',
          muscle: 'back', secondaryMuscles: ['shoulders'], equipment: 'machine', difficulty: 'beginner', pattern: 'pull',
          defaultSets: 3, defaultReps: '15-20', restSec: 60,
          steps: ['将龙门架滑轮调至面部高度，使用双头绳索', '掌心相对握绳后退两步拉紧，微屈膝收紧核心', '手肘高抬外展，将绳结拉向眉心方向并做外旋', '停顿 1 秒感受上背与三角肌后束收缩后慢放'],
          breathing: '拉向面部呼气，回放吸气',
          mistakes: ['重量过大导致身体后倒', '手肘下沉变成划船', '耸肩代偿'],
          alternatives: { easier: 'reverse_db_fly', harder: 'pull_up' }
        },
        {
          id: 'band_pulldown', name: '居家弹力带/毛巾下拉', enName: 'Resistance Band Pulldown',
          muscle: 'back', secondaryMuscles: ['arms'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'pull',
          defaultSets: 4, defaultReps: '12-16', restSec: 60,
          steps: ['门扣固定弹力带于高处或双臂高举拉紧毛巾', '跪姿或站姿挺胸沉肩，收紧核心', '手肘向下向后拉至两侧肋部，夹紧背阔肌停顿 1 秒', '慢速控制还原至双臂高举位'],
          breathing: '下拉呼气，上举吸气',
          mistakes: ['只用手臂弯曲忽略背部夹紧', '仰头或驼背', '动作过快缺乏控制'],
          alternatives: { easier: 'band_pulldown', harder: 'lat_pulldown' }
        },

        // LEGS (8)
        {
          id: 'barbell_back_squat', name: '杠铃深蹲', enName: 'Barbell Back Squat',
          muscle: 'legs', secondaryMuscles: ['core'], equipment: 'barbell', difficulty: 'intermediate', pattern: 'squat',
          defaultSets: 4, defaultReps: '6-8', restSec: 150,
          steps: ['将杠铃置于斜方肌上束（高杠位），双脚略宽于肩、脚尖微外展 15-30°', '深吸气憋住核心（腹式呼吸）稳住躯干', '屈髋同时屈膝下蹲，膝盖顺着脚尖方向打开，蹲至大腿平行地面或略低', '双脚全掌踩实地面垂直站起，顶部不锁死膝盖'],
          breathing: '下蹲前深吸气核心绷紧，站起过半程后呼气',
          mistakes: ['膝盖内扣（X形腿危险动作）', '脚后跟离地重心前移', '下蹲到底部出现明显“屁股眨眼”圆腰'],
          alternatives: { easier: 'goblet_squat', harder: 'bulgarian_split_squat' }
        },
        {
          id: 'goblet_squat', name: '哑铃高脚杯深蹲', enName: 'Goblet Squat',
          muscle: 'legs', secondaryMuscles: ['core', 'arms'], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'squat',
          defaultSets: 4, defaultReps: '10-12', restSec: 90,
          steps: ['双手捧住哑铃一端贴紧胸前，双肘朝下收紧', '双脚略宽于肩，挺胸抬头保持躯干直立', '屈髋屈膝下蹲至肘部接近大腿内侧', '发力蹬地站起并夹紧臀部'],
          breathing: '下蹲吸气，站起呼气',
          mistakes: ['哑铃远离胸口导致前倾', '弯腰含胸', '膝盖内扣'],
          alternatives: { easier: 'bodyweight_squat', harder: 'barbell_back_squat' }
        },
        {
          id: 'bodyweight_squat', name: '徒手深蹲', enName: 'Bodyweight Squat',
          muscle: 'legs', secondaryMuscles: ['core'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'squat',
          defaultSets: 4, defaultReps: '15-25', restSec: 60,
          steps: ['双脚比肩略宽，双手前平举保持平衡', '想象向后坐向椅子，屈髋屈膝控制下蹲', '下蹲至大腿与地面平行，膝盖不内扣', '脚掌发力蹬地站起'],
          breathing: '下蹲吸气，站起呼气',
          mistakes: ['只屈膝不屈髋', '踮脚尖', '动作过快半程起伏'],
          alternatives: { easier: 'bodyweight_squat', harder: 'goblet_squat' }
        },
        {
          id: 'romanian_deadlift', name: '罗马尼亚硬拉（RDL）', enName: 'Romanian Deadlift',
          muscle: 'legs', secondaryMuscles: ['back', 'core'], equipment: 'barbell', difficulty: 'intermediate', pattern: 'hinge',
          defaultSets: 4, defaultReps: '8-10', restSec: 120,
          steps: ['双脚与髋同宽持杠铃或哑铃贴近大腿前侧站立', '膝盖微屈保持角度固定，核心绷紧沉肩', '臀部持续向后水平推送（髋铰链），沿大腿小腿前侧下放至膝下中段感到腘绳肌强烈拉伸', '臀大肌与腿后侧发力将髋部推回直立位置'],
          breathing: '下放蓄力吸气，拉起呼气',
          mistakes: ['下放时弯曲腰背', '杠铃/哑铃远离小腿导致腰部杠杆压力激增', '过度屈膝变成深蹲'],
          alternatives: { easier: 'db_romanian_deadlift', harder: 'barbell_back_squat' }
        },
        {
          id: 'db_romanian_deadlift', name: '哑铃罗马尼亚硬拉', enName: 'Dumbbell Romanian Deadlift',
          muscle: 'legs', secondaryMuscles: ['back', 'core'], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'hinge',
          defaultSets: 3, defaultReps: '10-12', restSec: 90,
          steps: ['双手持哑铃置于大腿前侧，双脚与髋同宽', '微屈膝并锁定膝关节角度', '屈髋推臀向后，哑铃贴腿下放至小腿上中段', '发力顶髋站直，避免腰椎过伸'],
          breathing: '下放吸气，站起呼气',
          mistakes: ['仰头看镜子造成颈椎折角', '圆肩低头', '下放太低超出柔韧性导致代偿'],
          alternatives: { easier: 'glute_bridge', harder: 'romanian_deadlift' }
        },
        {
          id: 'bulgarian_split_squat', name: '保加利亚分腿蹲', enName: 'Bulgarian Split Squat',
          muscle: 'legs', secondaryMuscles: ['core'], equipment: 'dumbbell', difficulty: 'intermediate', pattern: 'lunge',
          defaultSets: 3, defaultReps: '8-12', restSec: 90,
          steps: ['后脚背搭在平凳上，前脚向前迈出约一大步站稳', '躯干略前倾约 15°（偏臀部）或保持直立（偏股四头）', '垂直下蹲至前腿大腿平行地面、后膝接近地面', '前脚全掌蹬地发力站起'],
          breathing: '下蹲吸气，站起呼气',
          mistakes: ['步距过窄导致重心不稳和膝盖前冲过多', '后腿过度蹬地代偿', '身体左右晃动'],
          alternatives: { easier: 'reverse_lunge', harder: 'barbell_back_squat' }
        },
        {
          id: 'reverse_lunge', name: '向后箭步蹲', enName: 'Reverse Lunge',
          muscle: 'legs', secondaryMuscles: ['core'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'lunge',
          defaultSets: 3, defaultReps: '10-14', restSec: 60,
          steps: ['双脚与髋同宽站立，可徒手或手持哑铃', '向后退一大步，前腿屈膝下蹲至大小腿约 90°', '保持核心收紧，躯干稳定不晃动', '前脚脚跟蹬地拉回并换边或连续完成'],
          breathing: '后撤下蹲吸气，蹬回站立呼气',
          mistakes: ['双脚在一条直线上站立导致摇晃', '前膝大幅内扣', '后膝重重磕碰地面'],
          alternatives: { easier: 'bodyweight_squat', harder: 'bulgarian_split_squat' }
        },
        {
          id: 'leg_press', name: '坐姿倒蹬机腿举', enName: 'Leg Press',
          muscle: 'legs', secondaryMuscles: [], equipment: 'machine', difficulty: 'beginner', pattern: 'squat',
          defaultSets: 4, defaultReps: '10-12', restSec: 90,
          steps: ['臀部与下背部紧贴靠垫，双手紧握两侧扶手', '双脚踩于踏板中段与肩同宽，解锁安全栓', '控制下放至大腿靠近胸部且臀部不离开靠垫', '发力蹬起至膝关节微屈（切勿完全锁死）'],
          breathing: '下放吸气，蹬起呼气',
          mistakes: ['下放过深导致尾椎翘起离开靠垫', '顶端膝关节完全反弓锁死', '膝盖内扣'],
          alternatives: { easier: 'goblet_squat', harder: 'barbell_back_squat' }
        },
        {
          id: 'glute_bridge', name: '臀桥 / 哑铃臀冲', enName: 'Glute Bridge / Hip Thrust',
          muscle: 'legs', secondaryMuscles: ['core'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'hinge',
          defaultSets: 3, defaultReps: '12-16', restSec: 60,
          steps: ['仰卧屈膝双脚踩地（或上背靠凳做臀冲），可在髋部放置哑铃', '脚跟发力推起臀部至膝-髋-肩成一条直线', '顶峰用力夹紧臀大肌停留 1-2 秒', '慢速控制下放但不彻底卸力'],
          breathing: '顶起呼气，下放吸气',
          mistakes: ['过度顶腰用下背部代偿', '双脚放太远变成腘绳肌抽筋', '下放撞击地面'],
          alternatives: { easier: 'glute_bridge', harder: 'db_romanian_deadlift' }
        },
        {
          id: 'standing_calf_raise', name: '站姿提踵（小腿）', enName: 'Standing Calf Raise',
          muscle: 'legs', secondaryMuscles: [], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '15-20', restSec: 45,
          steps: ['前脚掌踩在踏板或台阶边缘，脚跟悬空', '慢速下放脚跟充分拉伸跟腱与小腿三头肌', '爆发力垫脚至最高点并停留 1 秒', '匀速控制下放重复'],
          breathing: '垫起呼气，下放吸气',
          mistakes: ['依靠跟腱弹性快速弹跳', '动作幅度过小', '屈膝借力'],
          alternatives: { easier: 'standing_calf_raise', harder: 'standing_calf_raise' }
        },

        // SHOULDERS (5)
        {
          id: 'ohp_barbell', name: '站姿杠铃推举', enName: 'Overhead Barbell Press',
          muscle: 'shoulders', secondaryMuscles: ['arms', 'core'], equipment: 'barbell', difficulty: 'intermediate', pattern: 'push',
          defaultSets: 4, defaultReps: '6-8', restSec: 120,
          steps: ['双脚与肩同宽站立，略宽于肩握杠架于锁骨前侧', '夹紧臀部与核心防止腰椎过度反弓', '微仰下巴让开轨迹，垂直上推过头顶并轻微前探固定', '垂直下放回锁骨处'],
          breathing: '推起呼气，下放吸气',
          mistakes: ['挺肚子过度折腰变成斜卧推', '肘部外撇至身体两侧', '手腕向后折叠承重'],
          alternatives: { easier: 'db_shoulder_press', harder: 'ohp_barbell' }
        },
        {
          id: 'db_shoulder_press', name: '坐姿哑铃推肩', enName: 'Seated Dumbbell Shoulder Press',
          muscle: 'shoulders', secondaryMuscles: ['arms'], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'push',
          defaultSets: 3, defaultReps: '8-12', restSec: 90,
          steps: ['将靠背调至约 80°（接近垂直），腰背紧贴靠背', '双手持哑铃至耳侧，肘部略微向前内收约 30°', '肩部发力向上推起至接近伸直但不碰撞', '有控制地下放回耳朵高度'],
          breathing: '上推呼气，下放吸气',
          mistakes: ['大臂完全与躯干成一字形卡压肩峰', '腰部离凳反弓借力', '下放过浅'],
          alternatives: { easier: 'pike_push_up', harder: 'ohp_barbell' }
        },
        {
          id: 'pike_push_up', name: '派克俯卧撑（居家推肩）', enName: 'Pike Push-Up',
          muscle: 'shoulders', secondaryMuscles: ['arms', 'core'], equipment: 'bodyweight', difficulty: 'intermediate', pattern: 'push',
          defaultSets: 3, defaultReps: '8-12', restSec: 75,
          steps: ['双脚与双手撑地，抬高臀部使身体呈倒 V 形', '眼睛看向双脚方向，肩部下沉', '屈肘向前下方斜向压下，让头顶轻触双手前方三角形顶点', '发力推回倒 V 起始姿势'],
          breathing: '下压吸气，推起呼气',
          mistakes: ['手肘向外撇开', '头部直接砸向双手连线正中', '臀部塌陷变成普通俯卧撑'],
          alternatives: { easier: 'incline_push_up', harder: 'db_shoulder_press' }
        },
        {
          id: 'db_lateral_raise', name: '哑铃侧平举（肩中束）', enName: 'Dumbbell Lateral Raise',
          muscle: 'shoulders', secondaryMuscles: [], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 4, defaultReps: '12-18', restSec: 60,
          steps: ['双脚微宽站立，躯干微前倾 5-10°，双手持轻哑铃于体侧', '沉肩并想象手臂向两侧墙面“甩远”而非向上提', '抬至大臂略低于肩部水平线即可，肘部略高于手腕', '控制 2 秒慢放保持张力'],
          breathing: '侧抬呼气，下放吸气',
          mistakes: ['选择过重哑铃导致疯狂耸肩斜方肌代偿', '身体像摆钟一样前后晃动甩上去', '手臂完全伸直锁死肘部'],
          alternatives: { easier: 'db_lateral_raise', harder: 'cable_lateral_raise' }
        },
        {
          id: 'cable_lateral_raise', name: '绳索单臂侧平举', enName: 'Cable Lateral Raise',
          muscle: 'shoulders', secondaryMuscles: [], equipment: 'machine', difficulty: 'intermediate', pattern: 'isolation',
          defaultSets: 3, defaultReps: '12-15', restSec: 60,
          steps: ['龙门架滑轮降至最低位，侧对器械单手抓握把手', '另一手扶稳架子保持身体稳固', '肩中束发力向侧上方画弧拉起至肩膀高度', '慢速控制回放至体前交叉位'],
          breathing: '拉起呼气，回放吸气',
          mistakes: ['躯干向另一侧倾斜借力', '耸肩发力', '动作过高超过水平面'],
          alternatives: { easier: 'db_lateral_raise', harder: 'db_shoulder_press' }
        },
        {
          id: 'reverse_db_fly', name: '俯身哑铃飞鸟（后束）', enName: 'Bent-Over Reverse Fly',
          muscle: 'shoulders', secondaryMuscles: ['back'], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '12-16', restSec: 60,
          steps: ['坐凳前倾或站姿屈髋俯身至躯干接近水平', '双手垂握轻哑铃，微屈手肘', '三角肌后束主导将双臂向两侧后方打开', '控制回放避免下背晃动'],
          breathing: '外展呼气，回放吸气',
          mistakes: ['用中背部疯狂夹肩胛骨抢走后束刺激', '重量过大甩动起身', '拱背低头'],
          alternatives: { easier: 'face_pull', harder: 'face_pull' }
        },

        // ARMS (4)
        {
          id: 'db_bicep_curl', name: '哑铃二头弯举', enName: 'Dumbbell Bicep Curl',
          muscle: 'arms', secondaryMuscles: [], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '10-12', restSec: 60,
          steps: ['双脚站稳挺胸沉肩，大臂贴紧体侧固定不动', '掌心朝上（或起始中立转旋后）', '肱二头肌发力向上弯举哑铃至肩前，顶峰挤压 1 秒', '慢速控制 2 秒下放至接近伸直'],
          breathing: '弯举呼气，下放吸气',
          mistakes: ['大臂向前大幅摆动借肩前束代偿', '腰部后仰甩起哑铃', '下放半途而废'],
          alternatives: { easier: 'db_bicep_curl', harder: 'hammer_curl' }
        },
        {
          id: 'hammer_curl', name: '哑铃锤式弯举', enName: 'Dumbbell Hammer Curl',
          muscle: 'arms', secondaryMuscles: [], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '10-12', restSec: 60,
          steps: ['双手对握哑铃（掌心始终相对）置于体侧', '保持大臂紧贴躯干固定位置', '弯曲肘关节将哑铃举至前肩处', '慢速下放感受肱肌与前臂发力'],
          breathing: '弯举呼气，下放吸气',
          mistakes: ['手腕上下乱翻', '借腰晃动', '动作太快丢失离心控制'],
          alternatives: { easier: 'db_bicep_curl', harder: 'db_bicep_curl' }
        },
        {
          id: 'tricep_rope_pushdown', name: '龙门架绳索下压（三头）', enName: 'Tricep Rope Pushdown',
          muscle: 'arms', secondaryMuscles: [], equipment: 'machine', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '12-15', restSec: 60,
          steps: ['高位滑轮挂双头绳索，微前倾躯干，大臂紧夹体侧', '前臂与地面平行准备', '肱三头肌发力向下压直手臂，在底部向两侧小幅撑开绳索', '慢速控制回到 90° 左右'],
          breathing: '下压呼气，回收吸气',
          mistakes: ['大臂跟着前后移动像划船', '回升过高导致重心失去张力', '用体重往下压'],
          alternatives: { easier: 'db_overhead_tricep', harder: 'weighted_dip' }
        },
        {
          id: 'db_overhead_tricep', name: '坐姿颈后臂屈伸', enName: 'Overhead Tricep Extension',
          muscle: 'arms', secondaryMuscles: [], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '10-14', restSec: 60,
          steps: ['坐姿挺胸收腹，双手合托一只哑铃举过头顶', '大臂尽量垂直指向天花板并固定不动', '慢速屈肘下放至脑后充分拉伸三头肌长头', '三头肌发力伸直手肘推起'],
          breathing: '推起呼气，下放吸气',
          mistakes: ['两肘外张过大', '肋骨外翻过度挺腰', '头部过度前低'],
          alternatives: { easier: 'tricep_rope_pushdown', harder: 'weighted_dip' }
        },

        // CORE (4)
        {
          id: 'plank_hold', name: '标准平板支撑', enName: 'Forearm Plank',
          muscle: 'core', secondaryMuscles: ['shoulders'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'core',
          defaultSets: 3, defaultReps: '45-60秒', restSec: 45,
          steps: ['双肘在肩正下方撑地，前臂平行或相握', '双脚并拢撑地，夹紧臀部与大腿前侧', '肚脐微向脊柱方向收紧（骨盆略后倾），保持头肩髋踝一线', '保持均匀浅呼吸坚持目标秒数'],
          breathing: '保持规律平稳呼吸，切勿长期憋气',
          mistakes: ['塌腰导致下背酸痛', '臀部高高撅起偷懒', '低头看脚或仰头看前方'],
          alternatives: { easier: 'dead_bug', harder: 'ab_wheel_rollout' }
        },
        {
          id: 'hanging_leg_raise', name: '悬垂举腿 / 卷腹抬腿', enName: 'Hanging Leg Raise',
          muscle: 'core', secondaryMuscles: [], equipment: 'bodyweight', difficulty: 'intermediate', pattern: 'core',
          defaultSets: 3, defaultReps: '10-15', restSec: 60,
          steps: ['双手抓握单杠或倚靠罗马椅，收紧核心稳住身体', '腹直肌发力向上卷动骨盆带动双膝（或直腿）抬高至胸前', '停顿 1 秒控制下放，保持核心控制不晃荡'],
          breathing: '卷起呼气，下放吸气',
          mistakes: ['只是摆动髋部没有卷起骨盆', '靠惯性荡秋千', '下放完全放松砸到底'],
          alternatives: { easier: 'crunch_bicycle', harder: 'ab_wheel_rollout' }
        },
        {
          id: 'dead_bug', name: '死虫式核心抗伸展', enName: 'Dead Bug',
          muscle: 'core', secondaryMuscles: [], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'core',
          defaultSets: 3, defaultReps: '12-16', restSec: 45,
          steps: ['仰卧屈髋屈膝呈 90°，双臂垂直指天', '核心收紧把下背部紧紧贴实地面（不留缝隙）', '吸气同时对侧手和脚缓慢向地面伸展但悬空不触地', '呼气收回换另一侧交替'],
          breathing: '伸展吸气，收回呼气',
          mistakes: ['伸腿时下背拱起脱离垫面', '动作太快靠惯性踢腿', '憋气发力'],
          alternatives: { easier: 'dead_bug', harder: 'plank_hold' }
        },
        {
          id: 'crunch_bicycle', name: '空中蹬车 / 卷腹', enName: 'Bicycle Crunch',
          muscle: 'core', secondaryMuscles: [], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'core',
          defaultSets: 3, defaultReps: '16-24', restSec: 45,
          steps: ['仰卧双手轻扶耳侧（不要抱头拽脖子），下背贴地', '上背微微卷离地面，左右交替用肩部扭转靠近对侧膝盖', '另一条腿向前伸展悬空，保持节奏受控'],
          breathing: '扭转靠近时呼气，过渡吸气',
          mistakes: ['双手用力掰脖子导致颈部酸痛', '只晃手肘不扭转胸椎', '速度过快只甩腿'],
          alternatives: { easier: 'dead_bug', harder: 'hanging_leg_raise' }
        },
        {
          id: 'ab_wheel_rollout', name: '跪姿健腹轮 / 药球推进', enName: 'Ab Wheel Rollout',
          muscle: 'core', secondaryMuscles: ['shoulders', 'back'], equipment: 'bodyweight', difficulty: 'advanced', pattern: 'core',
          defaultSets: 3, defaultReps: '8-12', restSec: 60,
          steps: ['双膝跪垫双手握健腹轮置于肩下，先含胸微拱背收紧核心', '向前滚动推出至身体接近地面但下背完全不塌陷', '核心发力主动收腹将轮子拉回起始位'],
          breathing: '前推吸气，拉回呼气',
          mistakes: ['推出后直接塌腰用腰椎吊住身体', '只屈髋往后坐而核心没发力'],
          alternatives: { easier: 'plank_hold', harder: 'hanging_leg_raise' }
        },

        // CARDIO & CONDITIONING (5)
        {
          id: 'treadmill_incline_walk', name: '爬坡快走（Zone 2 黄金燃脂）', enName: 'Incline Treadmill Walk',
          muscle: 'cardio', secondaryMuscles: ['legs'], equipment: 'cardio_eq', difficulty: 'beginner', pattern: 'cardio',
          defaultSets: 1, defaultReps: '30分钟', restSec: 0, met: 5.5,
          steps: ['跑步机坡度设定 8%-12%，速度 4.5-5.5 km/h', '抬头挺胸自然摆臂，双手不扶扶手（扶手会大幅减少消耗）', '保持心率在最大心率的 65%-75%（能说出短句但略微气喘）'],
          breathing: '深长有节奏呼吸（两步一吸两步一呼）',
          mistakes: ['双手死抓扶手身体后仰', '速度过快导致心率飙升且膝盖承压'],
          alternatives: { easier: 'brisk_walk_outdoor', harder: 'hiit_burpee_tabata' }
        },
        {
          id: 'stationary_bike', name: '动感单车 / 功率车稳态有氧', enName: 'Stationary Cycling',
          muscle: 'cardio', secondaryMuscles: ['legs'], equipment: 'cardio_eq', difficulty: 'beginner', pattern: 'cardio',
          defaultSets: 1, defaultReps: '25分钟', restSec: 0, met: 7.0,
          steps: ['调整车座高度至踩到底端时膝盖微屈 15°', '设定中等阻力保持踏频 70-85 RPM', '收紧核心维持稳定节奏完成目标时长'],
          breathing: '规律深呼吸',
          mistakes: ['车座过低伤膝盖', '阻力太轻空踩无效', '含胸压把手'],
          alternatives: { easier: 'treadmill_incline_walk', harder: 'rowing_machine' }
        },
        {
          id: 'rowing_machine', name: '划船机全身有氧', enName: 'Rowing Machine',
          muscle: 'cardio', secondaryMuscles: ['back', 'legs', 'core'], equipment: 'cardio_eq', difficulty: 'intermediate', pattern: 'cardio',
          defaultSets: 1, defaultReps: '20分钟', restSec: 0, met: 7.8,
          steps: ['脚掌绑稳踏板，发力顺序记住“腿-躯干-手”', '双腿蹬伸推开后躯干微后倾，最后拉把手至下胸', '回位顺序相反“手-躯干-腿”，保持流畅节奏'],
          breathing: '发力后拉呼气，前移还原吸气',
          mistakes: ['一上来就用腰和手臂硬拉', '拱背前倾过大', '手脚同时弯折打架'],
          alternatives: { easier: 'stationary_bike', harder: 'hiit_burpee_tabata' }
        },
        {
          id: 'hiit_burpee_tabata', name: '居家 HIIT（开合跳+高抬腿+波比）', enName: 'Home HIIT Circuit',
          muscle: 'cardio', secondaryMuscles: ['legs', 'core', 'chest'], equipment: 'bodyweight', difficulty: 'intermediate', pattern: 'cardio',
          defaultSets: 4, defaultReps: '4分钟/轮', restSec: 60, met: 9.0,
          steps: ['选择 4 个动作循环：开合跳 30s → 高抬腿 30s → 登山跑 30s → 无跳跃简化波比跳 30s', '每动作间歇 15-20 秒，一轮完成后休息 60 秒', '全过程保持核心绷紧、前脚掌轻柔落地缓冲'],
          breathing: '高频率有节奏呼吸，绝不憋气',
          mistakes: ['落地声音沉重震动膝踝', '疲劳后塌腰做登山跑或波比', '省略热身直接全力冲刺'],
          alternatives: { easier: 'brisk_walk_outdoor', harder: 'rowing_machine' }
        },
        {
          id: 'brisk_walk_outdoor', name: '户外快走 / 超慢跑', enName: 'Brisk Walk / Slow Jog',
          muscle: 'cardio', secondaryMuscles: ['legs'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'cardio',
          defaultSets: 1, defaultReps: '35分钟', restSec: 0, met: 4.8,
          steps: ['穿缓冲较好的运动鞋，步频加快（超慢跑约 180 步/分）', '步幅宜小不宜大，前脚掌或全脚掌轻柔着地', '维持可微笑交流的舒适节奏累积步数与消耗'],
          breathing: '鼻吸口呼自然顺畅',
          mistakes: ['迈大步脚跟重重砸地', '含胸低头看手机'],
          alternatives: { easier: 'brisk_walk_outdoor', harder: 'hiit_burpee_tabata' }
        },

        // WARMUP & ACTIVATION (8)
        {
          id: 'wu_dynamic_full', name: '全身动态热身操（开合跳+关节唤醒）', enName: 'Full-Body Dynamic Warm-Up',
          muscle: 'warmup', secondaryMuscles: ['legs', 'shoulders', 'core'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'warmup',
          defaultSets: 1, defaultReps: '5分钟', restSec: 30,
          steps: ['先进行 60 秒原地小步跑或低冲击开合跳，让心率升至 100-120 次/分并微微发热', '依次做颈、肩、腕、髋、膝、踝六个大关节的柔和绕环，每个关节正反各 8-10 圈', '衔接 12 次高抬腿与 10 次体侧动态伸展，唤醒全身筋膜与神经肌肉募集', '最后做 10 次轻快徒手深蹲过渡，确保肌肉弹性与核心温度完全就绪'],
          breathing: '全程保持轻快有节奏的鼻吸口呼，绝不憋气',
          mistakes: ['力量训练前只做长时间静态拉筋（会短暂降低爆发力与肌力输出）', '跳过升温环节直接上大重量试举', '关节绕环速度过快甩动造成弹响'],
          alternatives: { easier: 'wu_cat_cow', harder: 'wu_worlds_greatest' }
        },
        {
          id: 'wu_shoulder_cuff', name: '肩袖外旋与肩关节绕环（推胸推肩必做）', enName: 'Shoulder Circles & Rotator Cuff Activation',
          muscle: 'warmup', secondaryMuscles: ['shoulders', 'chest'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'warmup',
          defaultSets: 2, defaultReps: '15次/侧', restSec: 30,
          steps: ['双脚站稳沉肩挺胸，双臂伸展由小到大做前后肩关节绕环各 12 次润滑关节囊', '大臂紧贴体侧、屈肘 90°（呈 L 字），保持手肘位置固定不外飘', '用肩后侧深层肩袖肌群发力，将前臂向外水平旋转展开至最大无痛幅度并停顿 1 秒', '再做 10 次“招财猫”肩外旋上举（W→Y 字），感受肩胛下沉与稳定'],
          breathing: '向外旋转展开时呼气，控制收回时吸气',
          mistakes: ['耸肩借上斜方肌发力导致颈肩发紧', '手肘离开身体两侧乱晃变成甩小臂', '卧推前不做肩袖激活导致肩峰撞击弹响'],
          alternatives: { easier: 'wu_dynamic_full', harder: 'wu_scapular_band' }
        },
        {
          id: 'wu_scapular_band', name: '弹力带肩袖激活与肩胛唤醒（练背/上肢）', enName: 'Band Pull-Apart & Scapular Activation',
          muscle: 'warmup', secondaryMuscles: ['back', 'shoulders'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'warmup',
          defaultSets: 2, defaultReps: '15次', restSec: 30,
          steps: ['双手略宽于肩正握弹力带（居家可用毛巾替代）举至胸前与地面平行', '先下沉肩胛骨、收紧核心防肋骨外翻，保持手肘微屈固定', '发力将弹力带水平向两侧拉开至轻触上胸，感受肩胛骨向脊柱中央靠拢挤压 1 秒', '再配合 10 次弹力带绕肩过头与 12 次轻重量直臂下压，充分建立背部发力神经连接'],
          breathing: '向两侧拉开挤压背部时呼气，慢速还原吸气',
          mistakes: ['选过粗过重弹力带导致挺肚子折腰代偿', '拉完直接松手被弹力带弹回丢失控制', '只弯手肘忽略肩胛骨后缩下沉'],
          alternatives: { easier: 'wu_shoulder_cuff', harder: 'face_pull' }
        },
        {
          id: 'wu_worlds_greatest', name: '世界最伟大拉伸（动态开髋+胸椎旋转）', enName: "World's Greatest Stretch",
          muscle: 'warmup', secondaryMuscles: ['legs', 'back', 'core'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'warmup',
          defaultSets: 2, defaultReps: '6次/侧', restSec: 30,
          steps: ['向前迈出一大步进入深弓步，后腿尽量伸直、膝盖离地（新手可轻触垫面），双手撑于前脚内侧', '前侧同侧手肘缓慢向下贴近前脚脚踝内侧，停留 2 秒充分打开髋关节与腹股沟', '顺势将该侧手臂向天花板方向旋转展开，视线随指尖上移，感受胸椎旋转与胸肩打开', '手落回垫面，臀部向后推直前腿勾脚尖动态拉伸腘绳肌 2 秒，然后换边重复'],
          breathing: '手肘下探吸气，转胸向天展开时深呼气',
          mistakes: ['后腿膝盖松垮弯曲导致髋屈肌没拉开', '只抬手臂不旋转胸椎，腰椎跟着扭转', '动作匆忙每个相位停顿不足 1 秒'],
          alternatives: { easier: 'wu_cat_cow', harder: 'wu_hip_ankle_mobility' }
        },
        {
          id: 'wu_cat_cow', name: '猫牛式脊柱流动与胸椎灵活', enName: 'Cat-Cow & Thoracic Mobility',
          muscle: 'warmup', secondaryMuscles: ['back', 'core'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'warmup',
          defaultSets: 2, defaultReps: '10-12次', restSec: 30,
          steps: ['四足跪姿于瑜伽垫，双手在双肩正下方撑地、双膝在髋正下方与髋同宽', '吸气进入「牛式」：尾骨轻提、胸口向前上方打开、肩胛下沉远离耳朵，切忌猛压腰椎', '呼气进入「猫式」：尾骨内卷、肚脐向上贴向脊柱、双手推地将中上背逐节向上弓起，下巴轻收', '全程放慢至 4 秒一节律，感受胸椎与骨盆一节一节顺滑流动'],
          breathing: '抬头开胸（牛式）深吸气，拱背收腹（猫式）慢呼气',
          mistakes: ['把动作全集中在折腰塌腰，胸椎僵硬不动', '耸肩缩脖子导致颈椎挤压', '呼吸与脊柱起伏节奏相反'],
          alternatives: { easier: 'wu_dynamic_full', harder: 'wu_worlds_greatest' }
        },
        {
          id: 'wu_hip_ankle_mobility', name: '深蹲前髋踝关节动态激活（练腿必做）', enName: 'Squat Hip & Ankle Mobility Warm-Up',
          muscle: 'warmup', secondaryMuscles: ['legs', 'core'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'warmup',
          defaultSets: 2, defaultReps: '10次/侧', restSec: 30,
          steps: ['半跪姿踝背屈激活：前脚全掌踩实不抬脚跟，膝盖顺着第二三脚趾方向向前推压过脚尖停留 2 秒，每侧 10 次', '90/90 坐姿髋内外旋切换：双腿呈 90° 交替左右翻髋，保持上半身挺直疏通髋关节囊', '动态深蹲手肘顶膝（亚洲蹲激活）：下蹲到底用双肘轻推双膝外展并左右轻微转移重心 20 秒', '最后做 12 次控速空杆或徒手深蹲，确认膝盖轨迹顺畅、足弓三点踩稳'],
          breathing: '前推或下蹲打开关节时慢呼气，回位时吸气',
          mistakes: ['推踝时脚后跟抬起离开地面失去拉伸意义', '强行挤压疼痛关节而不控制幅度', '忽略踝关节灵活度导致深蹲时屁股眨眼或重心前倾'],
          alternatives: { easier: 'wu_worlds_greatest', harder: 'wu_glute_activation' }
        },
        {
          id: 'wu_glute_activation', name: '臀桥与动态箭步蹲激活（后链唤醒）', enName: 'Glute Bridge & Dynamic Lunge Activation',
          muscle: 'warmup', secondaryMuscles: ['legs', 'core'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'warmup',
          defaultSets: 2, defaultReps: '15次', restSec: 30,
          steps: ['仰卧屈膝双脚与髋同宽，先轻微骨盆后倾收紧下腹，防止下背拱起', '脚跟发力推起髋部至肩-髋-膝一线，顶峰刻意夹紧臀大肌停顿 2 秒后慢落，完成 15 次', '起身衔接左右交替动态后撤弓步 10 次，同时双臂上举延伸拉长髋屈肌', '配合 10 次徒手髋铰链（早安式）预热腘绳肌，让硬拉/深蹲更快找到臀部发力感'],
          breathing: '顶起夹臀呼气，下放吸气',
          mistakes: ['臀桥顶得过高靠腰椎反弓代偿导致腰酸', '双脚离臀太远变成腘绳肌抢功抽筋', '做得太快没在顶峰建立臀肌神经募集'],
          alternatives: { easier: 'wu_hip_ankle_mobility', harder: 'glute_bridge' }
        },
        {
          id: 'wu_science_warmup', name: '力量训练科学热身流程（告别练前静拉）', enName: 'Evidence-Based Strength Warm-Up Protocol',
          muscle: 'warmup', secondaryMuscles: ['chest', 'back', 'legs'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'warmup',
          defaultSets: 1, defaultReps: '8分钟', restSec: 30,
          steps: ['第 1 阶段（3分钟升温）：快走、功率车或划船机轻松热身，使体温微升、关节液分泌增加', '第 2 阶段（3分钟动态灵活）：针对当日主肌群做动态拉伸（推日做肩袖+开胸，腿日做髋踝+世界最伟大拉伸）', '第 3 阶段（2分钟渐进热身组）：首个复合大项从空杆/50%重量做 10-12 次 → 70%做 5 次 → 85%做 2 次，不做到力竭', '全程控制在 8-10 分钟内，精力充沛直接切入正式组'],
          breathing: '热身组即开始练习正式组的腹式呼吸与核心绷紧节奏',
          mistakes: ['把热身组做到力竭耗光正式组体能', '练前长时间静态拉伸超 60 秒导致肌肉张力下降', '热身超过 25 分钟喧宾夺主'],
          alternatives: { easier: 'wu_dynamic_full', harder: 'wu_worlds_greatest' }
        },

        // POST-WORKOUT STRETCHING & RECOVERY (8)
        {
          id: 'st_chest_doorway', name: '门框/墙角胸大肌与胸小肌拉伸', enName: 'Doorway Pectoral & Anterior Shoulder Stretch',
          muscle: 'stretch', secondaryMuscles: ['chest', 'shoulders'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'stretch',
          defaultSets: 2, defaultReps: '30秒/侧', restSec: 30,
          steps: ['站于门框、墙角或龙门架立柱旁，单侧大臂外展至略低于肩、屈肘 90° 将前臂紧贴立柱', '同侧脚向前微跨半步，沉肩收腹保持脊柱直立，缓慢将胸口向前并微向对侧转动', '当胸大肌外侧与锁骨下方出现清晰但舒适的牵拉感时保持 30 秒，伴随深长呼气', '将手肘略微上移至 120° 再保持 30 秒，可进一步深度松解胸小肌改善圆肩含胸'],
          breathing: '缓慢鼻吸 4 秒，口呼 6 秒，每次呼气让胸口再放松前移 1-2 厘米',
          mistakes: ['耸肩顶着墙面导致肩前关节囊挤压刺痛', '过度塌腰挺肚子代替胸肌延展', '强行猛拽拉到剧痛引发保护性肌紧张'],
          alternatives: { easier: 'st_fullbody_cooldown', harder: 'st_tricep_shoulder' }
        },
        {
          id: 'st_lat_back', name: '背阔肌与中上背深度拉伸（练背/久坐必做）', enName: 'Latissimus Dorsi & Upper Back Stretch',
          muscle: 'stretch', secondaryMuscles: ['back', 'shoulders'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'stretch',
          defaultSets: 2, defaultReps: '30秒/侧', restSec: 30,
          steps: ['站姿单手高位抓住深蹲架立柱或门框（约额头上方高度），同侧腿微向后撤', '臀部向后并略向同侧顶出，身体顺势向下沉髋含胸，拉长从腋窝到腰侧的整条背阔肌', '保持 30 秒深呼吸，感受腋下与侧背充分展开；居家可改为跪姿婴儿式双手向斜前方爬行拉伸', '再双手十指交叉向前推出含胸拱背 25 秒，同步放松菱形肌与中上背紧张'],
          breathing: '吸气感受肋骨向侧后方撑开，呼气时顺势沉肩向后坐加深拉伸',
          mistakes: ['憋气耸肩导致斜方肌紧绷', '抓握点过低无法拉长背阔肌上段', '膝盖完全僵直锁死失去重心控制'],
          alternatives: { easier: 'wu_cat_cow', harder: 'st_foam_roller' }
        },
        {
          id: 'st_tricep_shoulder', name: '肱三头肌与肩后束静态拉伸', enName: 'Overhead Tricep & Rear Delt Stretch',
          muscle: 'stretch', secondaryMuscles: ['arms', 'shoulders'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'stretch',
          defaultSets: 2, defaultReps: '30秒/侧', restSec: 30,
          steps: ['三头肌拉伸：单臂高举过头并屈肘让手掌轻落于上背肩胛骨间，另一手轻扶手肘向脑后下方温和牵引 30 秒', '保持肋骨下沉不顶腰、头颈中立不低头埋胸，感受大臂后侧长头被充分拉长', '肩后束拉伸：将一侧手臂伸直横过胸前，另一侧前臂勾住其大臂靠近胸口轻压 30 秒', '全程保持拉伸侧肩膀主动下沉远离耳朵，双侧交替各做 2 组'],
          breathing: '保持均匀深呼吸，呼气时轻柔增加 5% 的牵拉感',
          mistakes: ['拉三头时为了够到手肘拼命低头前伸颈椎', '拉肩后束时肩膀耸到耳根位置', '拉扯手腕关节而非牵引大臂'],
          alternatives: { easier: 'st_chest_doorway', harder: 'st_fullbody_cooldown' }
        },
        {
          id: 'st_quad_hipflexor', name: '股四头肌与髂腰肌跪姿/站姿拉伸', enName: 'Quadriceps & Hip Flexor Stretch',
          muscle: 'stretch', secondaryMuscles: ['legs', 'core'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'stretch',
          defaultSets: 2, defaultReps: '30秒/侧', restSec: 30,
          steps: ['站姿版：一手扶墙保持平衡，另一手向后抓住同侧脚背将脚跟轻拉向臀部，双膝尽量并拢垂直向下', '进阶沙发拉伸/半跪版：后膝垫软垫跪地，前腿呈 90° 弓步，先做骨盆微后倾并夹紧后侧臀肌', '保持骨盆后倾不动，重心缓慢向前下方平移，感受后腿大腿前侧与腹股沟（髂腰肌）强烈伸展', '每侧静待 30-40 秒，深蹲、腿举或跑步后做能显著缓解膝前压力与腰部紧绷'],
          breathing: '吸气保持核心稳定，呼气时夹紧后侧臀部深化前侧拉伸',
          mistakes: ['过度折腰塌腰代替骨盆后倾（导致腰疼且大腿前侧没感觉）', '抓脚时膝盖向外撇开', '拉伸时脚跟猛踹手掌用力过猛'],
          alternatives: { easier: 'st_hamstring_glute', harder: 'st_foam_roller' }
        },
        {
          id: 'st_hamstring_glute', name: '臀腿深度拉伸（腘绳肌+臀大肌+梨状肌）', enName: 'Hamstring, Glute & Piriformis Stretch',
          muscle: 'stretch', secondaryMuscles: ['legs'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'stretch',
          defaultSets: 2, defaultReps: '35秒/侧', restSec: 30,
          steps: ['腘绳肌拉伸：坐姿或站姿一腿前伸微屈膝并勾起脚尖，保持腰背绝对平直，以髋部为轴向前折叠倾身 35 秒', '臀大肌与梨状肌（仰卧 4 字拉伸）：仰卧屈膝，将右脚踝架在左膝上方，双手穿过腿缝抱住左大腿后侧拉向胸口', '保持尾骨与下背贴实垫面，右膝主动微微向外打开，感受右侧臀部深处酸爽延展 35 秒', '每侧完成 2 轮，是深蹲、硬拉及久坐人群的黄金放松组合'],
          breathing: '呼气时身体顺势放松下沉或轻拉大腿，保持 5-6 个深长呼吸',
          mistakes: ['拉腘绳肌时疯狂弓背弯腰低头去碰脚尖（拉的是腰韧带而非腿后侧）', '膝关节过度超伸反弓锁死', '4 字拉伸时强行抱腿导致尾椎高高卷离地面'],
          alternatives: { easier: 'st_quad_hipflexor', harder: 'st_fullbody_cooldown' }
        },
        {
          id: 'st_calf_release', name: '小腿腓肠肌与比目鱼肌双层拉伸', enName: 'Gastrocnemius & Soleus Calf Stretch',
          muscle: 'stretch', secondaryMuscles: ['legs'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'stretch',
          defaultSets: 2, defaultReps: '30秒/侧', restSec: 30,
          steps: ['腓肠肌拉伸（直膝）：双手推墙呈前后弓步，后腿完全伸直、脚尖正朝前方、脚后跟死死踩实地面，重心前移保持 30 秒', '比目鱼肌拉伸（屈膝）：保持脚跟不离地，将后腿膝盖微微弯曲并向前下方沉压，拉伸感会下移至小腿深层与跟腱处，保持 30 秒', '进阶版可前脚掌踩于台阶边缘，缓慢下沉脚跟做更深幅度拉伸', '快走、跑步、跳绳及腿日后必做，有效缓解小腿发硬水肿与足底紧绷'],
          breathing: '每次呼气让后脚跟更沉稳地扎向地面',
          mistakes: ['后脚脚尖向外撇呈外八字（导致足弓塌陷拉伸偏位）', '为了前倾让后脚跟偷偷离地', '只拉直膝不拉屈膝漏掉深层比目鱼肌'],
          alternatives: { easier: 'st_hamstring_glute', harder: 'st_foam_roller' }
        },
        {
          id: 'st_fullbody_cooldown', name: '练后全身舒缓拉伸大合集（缓解DOMS酸痛）', enName: 'Post-Workout Full-Body Cooldown Stretch',
          muscle: 'stretch', secondaryMuscles: ['chest', 'back', 'legs', 'shoulders'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'stretch',
          defaultSets: 1, defaultReps: '8-10分钟', restSec: 30,
          steps: ['按“从上到下、先大肌群后小肌群”顺序依次拉伸：颈肩斜方肌 → 胸大肌/背阔肌 → 腰腹核心（眼镜蛇式）', '衔接下肢全链条：髋屈肌 → 股四头肌 → 腘绳肌 → 臀肌梨状肌 → 小腿双层拉伸', '每个部位静态保持 30 秒左右，牵拉感控制在 6-7 分（有明显酸爽但可正常微笑呼吸）', '最后仰卧深呼吸 30 秒让交感神经切换至副交感修复状态，加速乳酸代谢与次日恢复'],
          breathing: '采用 4 秒吸气 + 6 秒慢呼气的副交感放松呼吸法',
          mistakes: ['拉伸时上下弹震式拉扯易触发牵张反射拉伤肌纤维', '练完大汗淋漓立刻吹冷风坐下完全不收操', '屏住呼吸咬牙硬撑'],
          alternatives: { easier: 'st_hamstring_glute', harder: 'st_foam_roller' }
        },
        {
          id: 'st_foam_roller', name: '全身泡沫轴筋膜放松指南（恢复日/腿后）', enName: 'Full-Body Foam Rolling Myofascial Release',
          muscle: 'stretch', secondaryMuscles: ['legs', 'back'], equipment: 'cardio_eq', difficulty: 'beginner', pattern: 'stretch',
          defaultSets: 1, defaultReps: '60秒/部位', restSec: 30,
          steps: ['选择硬度适中的 EVA 泡沫轴，按部位缓慢滚压：大腿前侧（股四头）、大腿外侧髂胫束周边、臀大肌/梨状肌、小腿及胸椎上背部', '滚压速度控制在每秒移动 2-3 厘米，发现特别酸痛的激痛点（扳机点）时停留静压 20-30 秒并配合深呼吸直至酸痛减半', '滚压上背时双手抱胸或托头打开肩胛，绝对不要直接重压下腰椎或膝关节骨突处', '滚压完成后再衔接静态拉伸，肌肉延展与消肿排酸效果加倍'],
          breathing: '遇到酸痛点切勿憋气，深吸慢呼主动放松该处肌肉',
          mistakes: ['像擀面杖一样飞速来回狂滚起不到松解作用', '直接用泡沫轴狠压腰椎或颈椎骨骼', '滚压到瘀青剧痛以为越痛越有效'],
          alternatives: { easier: 'st_fullbody_cooldown', harder: 'st_hamstring_glute' }
        },

        // FIXED MACHINE & FREE WEIGHT EXPANSION (10)
        {
          id: 'chest_press_machine', name: '坐姿推胸机（固定轨迹胸肌）', enName: 'Seated Machine Chest Press',
          muscle: 'chest', secondaryMuscles: ['shoulders', 'arms'], equipment: 'machine', difficulty: 'beginner', pattern: 'push',
          defaultSets: 4, defaultReps: '10-12', restSec: 90,
          steps: ['调节座椅高度使握把正对胸肌中下沿，背部与头枕贴实靠背、双脚稳踩地面', '沉肩微收肩胛骨，手肘略低于肩约呈 45°-60° 夹角，避免肘部平抬', '吸气稳定后以胸大肌发力平稳向前推起至手臂微屈不锁死，顶峰挤压 0.5 秒', '控制离心 2-3 秒缓慢还原至胸部有温和拉伸感，不让配重片撞击卸力'],
          breathing: '推起呼气，控制还原吸气',
          mistakes: ['座椅过低导致耸肩前束代偿', '推起时肩膀前伸脱离靠背', '配重片底部猛撞失去持续张力'],
          alternatives: { easier: 'incline_push_up', harder: 'barbell_bench_press' }
        },
        {
          id: 'shoulder_press_machine', name: '坐姿器械推肩机（固定轨迹三角肌）', enName: 'Seated Machine Shoulder Press',
          muscle: 'shoulders', secondaryMuscles: ['arms'], equipment: 'machine', difficulty: 'beginner', pattern: 'push',
          defaultSets: 3, defaultReps: '10-12', restSec: 75,
          steps: ['调好座椅使把手起始高度位于耳垂至下巴之间，腰背紧贴靠垫不拱腰', '选用对握或微内倾握把减少肩峰压力，沉肩收腹稳定躯干', '垂直向上顺滑推起至手臂接近伸直（肘部微屈不弹锁）', '控制 2 秒慢速下放至起始位，全程保持三角肌前中束持续张力'],
          breathing: '向上推举呼气，缓慢下放吸气',
          mistakes: ['推到顶猛锁肘关节把重量压在骨骼上', '重量过大导致屁股离座过度反弓腰椎', '下放过浅只做半程'],
          alternatives: { easier: 'db_lateral_raise', harder: 'ohp_barbell' }
        },
        {
          id: 'chest_supported_row_machine', name: '器械胸托划船 / 坐姿划船机', enName: 'Chest-Supported Machine Row',
          muscle: 'back', secondaryMuscles: ['arms', 'shoulders'], equipment: 'machine', difficulty: 'beginner', pattern: 'pull',
          defaultSets: 4, defaultReps: '10-12', restSec: 90,
          steps: ['调节胸垫与座椅高度，使胸口中下段稳稳顶住胸垫，彻底解放下背压力', '双手抓握对握或宽握把手，起始位允许肩胛骨自然向前微展拉长背部', '先做沉肩收胛，再想象手肘向后贴近腰侧拉动把手，顶峰夹紧中背停顿 1 秒', '控制 2-3 秒慢放还原，全程胸口不离开垫面借力'],
          breathing: '向后拉起呼气，慢放还原吸气',
          mistakes: ['胸口大幅离开胸垫靠甩腰借力', '耸肩缩脖子用手臂硬掰', '只拉一半行程肩胛骨未充分收拢'],
          alternatives: { easier: 'seated_cable_row', harder: 'barbell_row' }
        },
        {
          id: 'hack_squat_machine', name: '哈克深蹲机（固定轨迹股四头）', enName: 'Machine Hack Squat',
          muscle: 'legs', secondaryMuscles: ['core'], equipment: 'machine', difficulty: 'intermediate', pattern: 'squat',
          defaultSets: 4, defaultReps: '8-12', restSec: 120,
          steps: ['背部与肩部完全贴实哈克机靠垫与肩托，双脚踩于踏板中下区域、与肩同宽微外八', '解开安全锁扣后吸气收紧核心，屈膝屈髋顺轨道垂直下蹲至大腿与踏板平行或略低', '全程保持膝盖与脚尖同向、脚后跟与全脚掌死死踩实踏板不离地', '以股四头肌发力蹬起至膝盖微屈不完全锁死，结束后可靠扣回安全插销'],
          breathing: '下蹲吸气稳住腹压，蹬起过半后呼气',
          mistakes: ['底部屁股翘离靠背导致腰椎卷曲', '蹬起时膝盖向内扣或顶死锁膝', '脚后跟离板只用前脚掌发力增加膝前压'],
          alternatives: { easier: 'leg_press', harder: 'barbell_back_squat' }
        },
        {
          id: 'leg_extension_machine', name: '坐姿腿屈伸机（股四头精准孤立）', enName: 'Seated Leg Extension',
          muscle: 'legs', secondaryMuscles: [], equipment: 'machine', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '12-15', restSec: 60,
          steps: ['调节靠背位置使膝关节转轴精准对齐器械圆点轴心，挡垫压在脚踝上方胫骨下端', '双手紧握座椅两侧把手稳住臀部不抬起，脚尖自然微勾朝上', '以大腿前侧股四头肌发力平稳伸直小腿，顶峰收紧停顿 1 秒感受强烈酸胀', '用 2-3 秒缓慢控制下放至屈膝约 90°，切勿靠惯性猛甩踢起'],
          breathing: '伸腿发力呼气，慢放还原吸气',
          mistakes: ['用爆发力猛踹甩起造成膝关节剪切冲击', '臀部抬离座椅靠身体后仰借力', '转轴位置没对齐导致膝盖不适'],
          alternatives: { easier: 'bodyweight_squat', harder: 'hack_squat_machine' }
        },
        {
          id: 'seated_leg_curl_machine', name: '坐姿 / 俯卧腿弯举机（腘绳肌孤立）', enName: 'Seated / Lying Leg Curl',
          muscle: 'legs', secondaryMuscles: [], equipment: 'machine', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '12-15', restSec: 60,
          steps: ['对齐膝盖与器械转轴，将压腿固定垫牢牢扣紧大腿上方，防止发力时臀腿浮起', '滚筒垫置于跟腱上方小腿下端，起始位腿部充分伸直拉长腘绳肌', '以大腿后侧发力向下向后匀速勾腿至最大幅度，顶峰挤压停顿 1 秒', '慢速 2-3 秒放回起始位，保持下背与骨盆贴稳座椅不晃动'],
          breathing: '勾腿收缩呼气，慢放伸展吸气',
          mistakes: ['压腿垫太松导致发力时骨盆翘起借力', '小腿猛蹬弹震、离心瞬间砸回', '只弯举半程错过底部拉长刺激'],
          alternatives: { easier: 'glute_bridge', harder: 'romanian_deadlift' }
        },
        {
          id: 'cable_bicep_curl', name: '龙门架绳索二头弯举（恒定张力）', enName: 'Cable Straight/EZ-Bar Bicep Curl',
          muscle: 'arms', secondaryMuscles: [], equipment: 'machine', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '12-15', restSec: 60,
          steps: ['将龙门架滑轮调至最低位装上直杆或曲杆，双脚站稳后撤半步让绳索起始即有拉力', '大臂轻贴身体两侧并锁定手肘位置，沉肩挺胸不借力晃腰', '以肱二头肌收缩将握把沿弧线弯举至胸前高度，顶峰挤压 0.5-1 秒', '控制 2-3 秒匀速下放至手臂接近完全伸直，持续感受绳索张力'],
          breathing: '弯举呼气，控制下放吸气',
          mistakes: ['身体前后大幅摆动甩起配重', '手肘前移过多导致三角肌前束抢发力', '底部直接松手让配重片相撞'],
          alternatives: { easier: 'db_bicep_curl', harder: 'ez_bar_curl' }
        },
        {
          id: 'cable_crunch', name: '龙门架绳索卷腹（站姿/跪姿）', enName: 'Standing / Kneeling Cable Rope Crunch',
          muscle: 'core', secondaryMuscles: [], equipment: 'machine', difficulty: 'intermediate', pattern: 'core',
          defaultSets: 3, defaultReps: '12-16', restSec: 60,
          steps: ['滑轮调至高位装双头绳索，可采用站姿龙门架卷腹（双脚微宽站稳防下肢代偿）或跪姿软垫执行，双手抓绳两端贴于太阳穴或颈侧固定', '臀部保持固定不动（不往后坐脚跟或借胯摆动），先微微含胸预激活腹直肌', '呼气时以腹部发力将胸腔向骨盆方向“卷曲折叠”（想象把脊柱卷成 C 字形）', '在底部深度挤压腹肌停顿 1 秒，再有控制地缓慢展开回到上背微平'],
          breathing: '向下卷曲时彻底吐气收腹，还原时平稳吸气',
          mistakes: ['直背屈髋磕头（练的是髋屈肌不是腹肌）', '臀部前后坐动借体重下压', '用手臂拼命往下拽绳子'],
          alternatives: { easier: 'dead_bug', harder: 'ab_wheel_rollout' }
        },
        {
          id: 'barbell_deadlift', name: '传统杠铃硬拉（后链力量之王）', enName: 'Conventional Barbell Deadlift',
          muscle: 'legs', secondaryMuscles: ['back', 'core'], equipment: 'barbell', difficulty: 'advanced', pattern: 'hinge',
          defaultSets: 4, defaultReps: '5-6', restSec: 180,
          steps: ['双脚与髋同宽站于杠铃正下方，使杠铃杆位于脚掌正中上方，俯身双肩外侧正握杠铃', '屈膝让胫骨轻贴杠铃，挺胸沉肩夹紧腋下（“像把杠铃掰弯”）并深吸气撑紧腹压', '先拉紧杠铃消除空隙，随后想象双脚猛蹬地板垂直拉起杠铃，全程杠铃紧贴小腿与大腿', '过膝后臀肌发力夹臀站直（切勿过度后仰顶腰），沿原路径屈髋屈膝控制下放回地面'],
          breathing: '启动前深吸气建立腹内压（瓦氏呼吸），锁定或过粘滞点后呼气',
          mistakes: ['下背弓起成龟背硬拉极易伤腰椎', '杠铃离身体太远导致力臂暴增', '起始时猛地一下扯杠没先拉紧张力'],
          alternatives: { easier: 'romanian_deadlift', harder: 'barbell_back_squat' }
        },
        {
          id: 'ez_bar_curl', name: '曲杆 / 杠铃二头弯举（自由重量主项）', enName: 'EZ-Bar / Barbell Bicep Curl',
          muscle: 'arms', secondaryMuscles: [], equipment: 'barbell', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '8-12', restSec: 75,
          steps: ['双手与肩同宽反握曲杆（护手腕）或直杆，自然站立收紧臀腹核心防后仰', '沉肩并将手肘稳固在身体两侧，保持手腕中立不向后翻折', '以肱二头肌主导匀速弯举至锁骨下方高度，顶峰收缩停顿 0.5-1 秒', '对抗重力 2-3 秒缓慢下放至大臂伸直，保持动作干净利落'],
          breathing: '举起呼气，慢放吸气',
          mistakes: ['甩腰借力后仰把杠铃荡起来', '手肘大幅向后撤或过度前顶', '只做上半程不充分拉长二头肌'],
          alternatives: { easier: 'cable_bicep_curl', harder: 'db_bicep_curl' }
        },
        // 凯圣王 & 谭成义 招牌专项动作 (15)
        {
          id: 'incline_skull_crusher', name: '15°微上斜曲杆仰卧臂屈伸（碎颅者）', enName: '15° Incline EZ-Bar Skull Crusher',
          muscle: 'arms', secondaryMuscles: [], equipment: 'barbell', difficulty: 'intermediate', pattern: 'isolation',
          defaultSets: 4, defaultReps: '12-15', restSec: 75,
          steps: ['将卧推凳调至 15° 微上斜，仰卧稳定肩胛，使肱三头肌长头获得更大拉长张力', '从肩屈位起始，双手持 W 杆 / 曲杆杠铃停在额头偏上方而非正上方，保持全程持续受力（哑铃对握版可参考 BV1Cz421i79n）', '全程保持肘部轻微外旋对抗感，手腕竖直握紧绝不垂腕（防肘关节压痛）', '控速下放拉伸三头长头，推起至将直未直即回放，不必完全锁死肘部'],
          breathing: '下放吸气，推起呼气',
          mistakes: ['手腕向后下垂塌腕导致肘部刺痛', '垂直正上方举起顶部失去力臂张力', '大臂随下放来回晃动借力'],
          alternatives: { easier: 'tricep_rope_pushdown', harder: 'db_overhead_tricep' }
        },
        {
          id: 'cable_y_lateral_raise', name: '龙门架外旋 Y 字侧平举（谭成义收尾）', enName: 'External-Rotation Cable Y-Raise',
          muscle: 'shoulders', secondaryMuscles: ['back'], equipment: 'machine', difficulty: 'intermediate', pattern: 'isolation',
          defaultSets: 3, defaultReps: '10+歇5s+10', restSec: 60,
          steps: ['龙门架钢线调至胸口平齐高度，双手交叉抓握绳端，全程保持肩外旋姿态', '启动前先用三角肌预绷紧对抗负荷，再顺肩胛面斜上方呈 Y 字平举展开', '举至手臂与躯干肩胛面平齐即停，避免过度向后甩失去有效阻力', '离心慢放回位始终维持外旋张力；按谭式节奏 10 次 + 歇 5 秒 + 10 次至力竭'],
          breathing: '外展呼气，控制回放吸气',
          mistakes: ['未做预拉直接靠惯性把钢线甩起', '向后拉过肩胛面导致斜方肌代偿', '放回时彻底卸力让配重片相撞'],
          alternatives: { easier: 'cable_lateral_raise', harder: 'face_pull' }
        },
        {
          id: 'single_arm_cable_pulldown', name: '单手钢线高位下拉（谭成义拉日首选）', enName: 'Single-Arm Cable Lat Pulldown',
          muscle: 'back', secondaryMuscles: ['arms'], equipment: 'machine', difficulty: 'intermediate', pattern: 'pull',
          defaultSets: 4, defaultReps: '12/12/10/10', restSec: 90,
          steps: ['单手抓握 D 形把手采取对握（掌心相对、手腕带勾不塌），另一手按住同侧膝盖稳住胸椎', '躯干仅微后仰坐稳、双脚踩实，切忌大幅后仰变成划船', '严格遵循谭式启动顺序：肩胛先下沉内收，再带动手肘垂直向下拉向腰侧，手只做钩子', '回放时全程对抗拉至手臂完全伸直、背阔肌充分拉长后立即启动下一次'],
          breathing: '下拉呼气，慢放拉伸吸气',
          mistakes: ['未沉肩直接用手臂二头硬拉', '身体过度后仰或侧歪借力', '上方不放到底导致有效行程缩水一半'],
          alternatives: { easier: 'lat_pulldown', harder: 'pull_up' }
        },
        {
          id: 'neutral_grip_pulldown', name: '双侧对握高位下拉（谭成义宽度深度）', enName: 'Neutral-Grip Lat Pulldown',
          muscle: 'back', secondaryMuscles: ['arms'], equipment: 'machine', difficulty: 'beginner', pattern: 'pull',
          defaultSets: 4, defaultReps: '8-12', restSec: 90,
          steps: ['选用对握宽把（偏外侧宽度）或窄对握把（偏内侧深度），卡紧大腿垫稳住骨盆', '保持降肋收腹、核心收紧，躯干微后仰但不要过度挺胸反弓腰椎', '肩胛下压启动，将肘部顺躯干两侧向下向内夹紧至胸口下方', '控制回放拉长背阔肌即可启动下一次，不让肩关节完全脱位失控'],
          breathing: '下拉呼气，回放吸气',
          mistakes: ['过度挺胸导致腰椎超伸代偿', '耸肩缩脖拉下拉把', '靠身体大幅前后摆动荡起配重'],
          alternatives: { easier: 'lat_pulldown', harder: 'single_arm_cable_pulldown' }
        },
        {
          id: 'single_arm_machine_row', name: '单手器械划船（谭成义 10+5 休息暂停）', enName: 'Single-Arm Machine Row',
          muscle: 'back', secondaryMuscles: ['arms'], equipment: 'machine', difficulty: 'intermediate', pattern: 'pull',
          defaultSets: 4, defaultReps: '12（第4组10+5）', restSec: 80,
          steps: ['单手握持固定器械划船把手，另一手稳固扶住胸垫或机架，核心收紧防躯干旋转', '发力启动时先把肩膀往下推（压肩沉胛），沿背阔肌纤维走向把肘部向髋部方向拉回', '回放顺序是先让背阔肌充分向前拉长再伸直手臂，避免纯手臂空行程', '宁轻勿重不借力旋转；前 3 组留 2 次余量，第 4 组可做 10 次力竭 + 歇 5 秒 + 5 次'],
          breathing: '后拉呼气，拉长回放吸气',
          mistakes: ['选重过大导致扭腰甩背借力', '耸肩发力使下背阔肌完全没参与', '回放未先拉长背阔导致行程过短'],
          alternatives: { easier: 'chest_supported_row_machine', harder: 'single_arm_db_row' }
        },
        {
          id: 'flared_elbow_row', name: '坐姿开肘划船（正握上背与后束 · 谭成义）', enName: 'Flared-Elbow Pronated Seated Row',
          muscle: 'back', secondaryMuscles: ['shoulders'], equipment: 'machine', difficulty: 'intermediate', pattern: 'pull',
          defaultSets: 4, defaultReps: '12-15', restSec: 75,
          steps: ['使用宽正握长杆或马格南/T杠/海豹划船器械，正握平衡前面反手/对握的肩胛受力', '大臂外展约 60-75°（开肘）水平向胸口上方后拉，躯干保持中立或按弱项微调前倾/后仰', '这个动作不追大重量，专注肩胛骨水平后缩挤压菱形肌、中下斜方与三角肌后束的质感', '顶峰停顿 1 秒感受上背充血，随后慢速控制还原'],
          breathing: '后拉挤压呼气，回放吸气',
          mistakes: ['贪图大重量变成晃腰借力', '手肘夹死变回下背阔划船', '耸肩让上斜方肌接管全部张力'],
          alternatives: { easier: 'face_pull', harder: 'barbell_row' }
        },
        {
          id: 'underhand_lat_pulldown', name: '反手高位下拉（凯圣王背日核心）', enName: 'Underhand-Grip Lat Pulldown',
          muscle: 'back', secondaryMuscles: ['arms'], equipment: 'machine', difficulty: 'beginner', pattern: 'pull',
          defaultSets: 4, defaultReps: '12', restSec: 90,
          steps: ['双手与肩同宽或略窄反握（掌心朝向自己）长杆，双腿稳固卡在护垫下方', '沉肩收腹、躯干微微后倾约 10-15°，让大臂自然贴近身体前侧', '肩胛下沉启动，肘部顺躯干前下方向肋骨与下胸位置拉下，充分挤压背阔肌下沿', '控制 2 秒慢放至手臂伸直拉长背阔，全程避免二头肌甩动代偿'],
          breathing: '下拉呼气，上放吸气',
          mistakes: ['手腕过度反折或完全靠小臂猛拉', '下放只放一半没有拉长背阔肌', '身体大幅后倒把下拉做成仰卧划船'],
          alternatives: { easier: 'lat_pulldown', harder: 'pull_up' }
        },
        {
          id: 'wall_supported_db_row', name: '靠墙哑铃划船（凯圣王防借力划船）', enName: 'Wall-Supported Dumbbell Row',
          muscle: 'back', secondaryMuscles: ['arms'], equipment: 'dumbbell', difficulty: 'intermediate', pattern: 'pull',
          defaultSets: 2, defaultReps: '15', restSec: 60,
          steps: ['背向墙壁或支撑柱站立微屈髋俯身，将臀部轻靠墙面（或单手撑墙/凳）彻底锁死骨盆与躯干', '核心收紧保持脊柱中立，单手或双手持中轻重量哑铃自然下垂拉长背阔', '保持躯干纹丝不动，沉肩后将手肘沿弧线向后上方拉至髋侧挤压背肌', '慢速下放对抗重力，彻底杜绝摇腰甩背，用高次数榨干背部细节'],
          breathing: '拉起呼气，慢放吸气',
          mistakes: ['离开墙面借惯性挺腰甩哑铃', '哑铃垂直上提导致二头与斜方代偿', '动作过快失去顶峰收缩'],
          alternatives: { easier: 'chest_supported_row_machine', harder: 'single_arm_db_row' }
        },
        {
          id: 'scapular_push_up', name: '肩胛俯卧撑（凯圣王胸日护肩前锯肌）', enName: 'Scapular Push-Up',
          muscle: 'chest', secondaryMuscles: ['core', 'shoulders'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 3, defaultReps: '15-20（力竭）', restSec: 45,
          steps: ['双手撑地呈标准俯卧撑平板支撑姿态，全程锁死手肘不弯曲、核心夹臀防塌腰', '吸气时让胸口垂直微落，两侧肩胛骨平稳向脊柱中线靠拢后缩', '呼气时用力将双手推离地面，把上背推圆使肩胛骨充分前引外展，激活前锯肌', '在最高点停顿 1 秒感受肋侧前锯肌收紧，作为卧推后的肩胛功能强化收尾'],
          breathing: '后缩下沉吸气，前引推高呼气',
          mistakes: ['弯曲手肘做成半程普通俯卧撑', '塌腰顶臀靠腰椎上下晃动代替肩胛滑动', '耸肩缩脖导致上斜方肌紧张'],
          alternatives: { easier: 'incline_push_up', harder: 'push_up' }
        },
        {
          id: 'single_leg_rdl', name: '单腿罗马尼亚硬拉（凯圣王/谭成义腿日开场）', enName: 'Single-Leg Romanian Deadlift',
          muscle: 'legs', secondaryMuscles: ['core'], equipment: 'dumbbell', difficulty: 'intermediate', pattern: 'hinge',
          defaultSets: 3, defaultReps: '12/侧', restSec: 60,
          steps: ['单脚全脚掌踩实、脚趾抓地建立足弓，支撑腿微屈膝，对侧手或双手持轻中哑铃', '以髋关节为轴缓慢前倾（躯干与后腿呈一条直线），绝不弯腰拱背去够地面', '谭式关键点：抬起的后腿必须主动微内收，防止骨盆外翻与躯干旋转卸压', '屈髋到腘绳肌紧绷上限即停（动作质量优先于幅度），臀部发力稳稳站起'],
          breathing: '前倾吸气，蹬地站起呼气',
          mistakes: ['后腿向外撇导致骨盆翻转、腰椎受压', '为摸地面强行弓背弯腰', '支撑脚晃动塌足弓'],
          alternatives: { easier: 'db_romanian_deadlift', harder: 'romanian_deadlift' }
        },
        {
          id: 'barbell_front_squat', name: '杠铃颈前深蹲（谭成义股四主导主项）', enName: 'Barbell Front Squat',
          muscle: 'legs', secondaryMuscles: ['core'], equipment: 'barbell', difficulty: 'advanced', pattern: 'squat',
          defaultSets: 4, defaultReps: '8-10', restSec: 120,
          steps: ['将杠铃稳放于锁骨与三角肌前束凹槽处，肘部尽可能高抬（可用举重握或交叉抱肩握）', '负荷前置强迫上身更直立，大幅降低下背剪切力，将刺激高度集中于股四头肌', '深吸腹压，屈髋屈膝同步下蹲至少至大腿平行地面，保持骨盆中立不出现“屁股眨眼”', '脚掌三点发力垂直蹬起，全程维持高肘不塌胸；腕/胸椎受限者可用高脚杯深蹲无缝替代'],
          breathing: '顶端深吸屏息下蹲，站起过半呼气',
          mistakes: ['手肘下垂导致杠铃前滚、上背圆背', '下蹲过深引发骨盆后倾翻转', '膝盖内扣或脚跟离地'],
          alternatives: { easier: 'goblet_squat', harder: 'barbell_back_squat' }
        },
        {
          id: 'back_extension_45', name: '山羊挺身 / 45°罗马椅背伸（谭成义腿日收尾）', enName: '45° Back Extension',
          muscle: 'legs', secondaryMuscles: ['back'], equipment: 'bodyweight', difficulty: 'beginner', pattern: 'hinge',
          defaultSets: 3, defaultReps: '15-20', restSec: 60,
          steps: ['调整罗马椅软垫高度，使髂前上棘刚好位于垫子边缘，为髋关节充分折叠留出空间', '全程保持脊柱中立微收下巴，以髋关节为转动轴缓慢俯身向下拉长臀部与腘绳肌', '启动时主动夹紧臀大肌与大腿后侧将躯干拉回与下肢成一直线，切忌靠腰椎过度反弓后仰', '作为大重量腿日收尾，用自重或轻抱片高次数补充后侧链耐力并温和减压腰椎'],
          breathing: '下放吸气，夹臀抬起呼气',
          mistakes: ['垫子过高卡住腹部变成弯腰屈脊柱', '顶部过度反弓后仰挤压腰椎小关节', '靠惯性上下弹振而非臀腘收缩'],
          alternatives: { easier: 'glute_bridge', harder: 'romanian_deadlift' }
        },
        {
          id: 'seated_cable_bicep_curl', name: '坐地靠膝钢线二头弯举（谭成义联名）', enName: 'Seated Floor Knee-Braced Cable Curl',
          muscle: 'arms', secondaryMuscles: [], equipment: 'machine', difficulty: 'intermediate', pattern: 'isolation',
          defaultSets: 3, defaultReps: '12', restSec: 60,
          steps: ['龙门架调低位装直杆/曲杆，面向龙门架屈膝坐地', '双肘后侧（三头下段）抵住双膝内上方锁定大臂，垫薄毛巾可减少硌痛', '手腕微勾不塌腕、手臂微屈保持恒定张力向上弯举', '慢速离心回放不卸力，底部不彻底伸直'],
          breathing: '弯举呼气，慢放吸气',
          mistakes: ['大臂离开膝盖借身体后仰甩动', '手腕后翻塌腕', '底端彻底伸直卸掉钢线张力'],
          alternatives: { easier: 'cable_bicep_curl', harder: 'ez_bar_curl' }
        },
        {
          id: 'cable_bar_pushdown', name: '龙门直杆下压 / 龙门臂屈伸（凯圣王）', enName: 'Cable Straight-Bar Tricep Pushdown',
          muscle: 'arms', secondaryMuscles: [], equipment: 'machine', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 4, defaultReps: '12', restSec: 60,
          steps: ['高位滑轮挂直杆或微曲短杆，躯干微前倾核心收紧', '大臂贴紧体侧固定如“招财猫”轴心，手腕与小臂保持一条直线', '以肱三头肌发力沿半圆轨迹向下压直手臂，顶峰收缩停顿 0.5 秒', '控制离心慢放回到前臂略高于水平位，保持持续张力'],
          breathing: '下压呼气，控制回收吸气',
          mistakes: ['耸肩含胸借体重向下压杆', '手腕反复翻折泄力', '大臂前后大幅晃动'],
          alternatives: { easier: 'tricep_rope_pushdown', harder: 'weighted_dip' }
        },
        {
          id: 'single_arm_db_lateral_raise', name: '单手扶柱哑铃侧平举（凯圣王腿肩收尾）', enName: 'Leaning Single-Arm Dumbbell Lateral Raise',
          muscle: 'shoulders', secondaryMuscles: [], equipment: 'dumbbell', difficulty: 'beginner', pattern: 'isolation',
          defaultSets: 4, defaultReps: '15/侧', restSec: 60,
          steps: ['单手牢牢拉住龙门架或深蹲架立柱，双脚向立柱方向微收半步使躯干向外自然倾斜', '另一手持哑铃于体侧自然垂放，起始位放松不耸肩', '以三角肌中束发力配合肩胛自然上下回旋，将哑铃沿肩胛平面向侧上方举至略低于肩高', '慢速控制下放保持全程张力，换边重复'],
          breathing: '侧举呼气，慢放吸气',
          mistakes: ['手肘完全锁死或重量过大甩肩', '耸肩导致斜方肌过度代偿', '身体未倾斜或立柱未拉稳晃动'],
          alternatives: { easier: 'db_lateral_raise', harder: 'cable_lateral_raise' }
        }
      ];

      const ALLOW_INLINE_YT_EMBED = true;
      const ALLOW_INLINE_BILI_EMBED = true;

      const EXERCISE_VIDEOS = {
        // Chest (9) — 凯圣王/谭成义原版实测BV优先
        barbell_bench_press: { biliBv: 'BV1kx4y1U714', biliTitle: '卧推详解', biliUp: '凯圣王', biliStats: '50万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 卧推详解', focus: '沉肩起桥、45°肘角与卧推核心轨迹全细节', biliKeyword: '凯圣王 卧推详解 杠铃卧推 教学' },
        dumbbell_bench_press: { biliBv: 'BV1mD421J7o3', biliTitle: '哑铃平板卧推详解', biliUp: '凯圣王', biliStats: '83万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 新手动作详解', focus: '底部深度拉伸与顶峰稳定控制的哑铃推胸细节', biliKeyword: '凯圣王 哑铃平板卧推详解 教学' },
        incline_dumbbell_press: { biliBv: 'BV1aa4y1o7XA', biliTitle: '上斜哑铃卧推详解', biliUp: '凯圣王', biliStats: '66万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 上斜哑铃卧推详解', focus: '上斜角度选择、护肩肘位与上胸孤立发力（也可参考谭成义 BV1JHC5B2E6H 上斜卧推）', biliKeyword: '凯圣王 谭成义 上斜哑铃卧推详解 教学' },
        incline_barbell_press: { biliBv: 'BV1u1421D7jk', biliTitle: '上斜杠铃卧推详解', biliUp: '凯圣王', biliStats: '27万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 新手动作详解', focus: '上斜杠铃落点锁骨下方与稳定起杠技巧', biliKeyword: '凯圣王 上斜杠铃卧推详解 教学' },
        cable_chest_fly: { biliBv: 'BV1sW411X7Rg', biliTitle: '绳索夹胸超级无敌全攻略 | 中文字幕', biliUp: '豹哥健身', biliStats: 'B站经典高赞', ytId: 'kEDraCFRgrI', ytTitle: 'RP Cable Flye', channel: 'Renaissance Periodization', credentials: '运动生理学博士团队', focus: '恒定张力下弧线环抱夹胸与慢速离心拉伸', biliKeyword: '龙门架绳索夹胸 标准教学' },
        push_up: { biliBv: 'BV1cD421n711', biliTitle: '俯卧撑详解', biliUp: '凯圣王', biliStats: '59万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 俯卧撑详解', focus: '肩胛韵律、肘夹角与核心防塌腰的标准俯卧撑细节', biliKeyword: '凯圣王 俯卧撑详解 标准俯卧撑 教学' },
        incline_push_up: { channel: 'B站新手降阶推胸精讲', credentials: '上斜俯卧撑零基础降阶指南', focus: '通过抬高双手高度安全建立标准推胸与核心稳定模式', biliKeyword: '上斜俯卧撑 新手教学 胸肌发力' },
        pec_deck_fly: { biliBv: 'BV1fTyVYDE1j', biliTitle: '蝴蝶机夹胸详解', biliUp: '凯圣王', biliStats: '53万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 蝴蝶机夹胸详解', focus: '座椅高度调节、沉肩与胸大肌全程拉伸及孤立挤压技巧', biliKeyword: '凯圣王 蝴蝶机夹胸详解 教学' },
        weighted_dip: { biliBv: 'BV1YJvCBwECz', biliTitle: '卧推系列⑮——双杠臂屈伸', biliUp: '凯圣王', biliStats: '5万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 卧推系列原版', focus: '前倾角度控制、安全下放深度与护肩避坑指南（偏下胸与三头）', biliKeyword: '凯圣王 双杠臂屈伸 教学' },
        // Back (7) — 凯圣王/谭成义原版实测BV
        lat_pulldown: { biliBv: 'BV1dC4y1r7nQ', biliTitle: '高位下拉详解', biliUp: '凯圣王', biliStats: '81万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 高位下拉详解', focus: '先沉肩启动、肘部向下带动背阔肌的精准发力感', biliKeyword: '凯圣王 高位下拉详解 教学' },
        pull_up: { biliBv: 'BV1tf421Q7th', biliTitle: '引体向上详解', biliUp: '凯圣王', biliStats: '49万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 引体向上详解', focus: '握距选择、胸口找杠轨迹与避免手臂代偿的科学细节', biliKeyword: '凯圣王 引体向上详解 教学' },
        barbell_row: { biliBv: 'BV1YG411S7o9', biliTitle: '杠铃划船详解', biliUp: '凯圣王', biliStats: '63万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 杠铃划船详解', focus: '俯身髋铰链固定、拉向肚脐轨迹与中背部挤压', biliKeyword: '凯圣王 杠铃划船详解 教学' },
        single_arm_db_row: { biliBv: 'BV1ij411H773', biliTitle: '哑铃划船详解', biliUp: '凯圣王', biliStats: '74万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 哑铃划船详解', focus: '弧线拉向髋部与单侧背阔肌充分延展技巧', biliKeyword: '凯圣王 哑铃划船详解 单臂哑铃划船 教学' },
        seated_cable_row: { biliBv: 'BV1UG411k7ZM', biliTitle: '坐姿划船详解', biliUp: '凯圣王', biliStats: '47万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 坐姿划船详解', focus: '纯坐姿绳索划船全拆解：肩胛先内收、肘肩同步后移不晃腰（谭成义焚决版可参看 BV1cK1aBBEBd）', biliKeyword: '凯圣王 坐姿划船详解 坐姿绳索划船 教学' },
        face_pull: { biliBv: 'BV1wZ421e7K2', biliTitle: '绳索面拉详解', biliUp: '凯圣王', biliStats: '48万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 绳索面拉详解', focus: '外旋优先、改善圆肩体态与精准激活肩后束/肩袖', biliKeyword: '凯圣王 绳索面拉详解 教学' },
        band_pulldown: { biliBv: 'BV1hQxMehEKi', biliTitle: '弹力带练背前激活详解', biliUp: '凯圣王', biliStats: '12万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 弹力带练背精讲', focus: '居家弹力带垂直下拉与肩胛下沉募集背阔肌的核心要点', biliKeyword: '凯圣王 弹力带练背 弹力带下拉 教学' },
        // Legs (10) — 凯圣王/谭成义原版实测BV
        barbell_back_squat: { biliBv: 'BV1iQ4y1e7YL', biliTitle: '【收藏向】不懂这些，深蹲受伤是迟早的事 I 保姆级深蹲姿势详解', biliUp: '凯圣王', biliStats: '99万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 杠铃深蹲官方指定', focus: '正误动作对比全拆解：重心足中、膝盖顺脚尖、髋膝联动、防屁股眨眼与不借牵张反射（凯圣王三分化腿日官方指定教学）', biliKeyword: '凯圣王 保姆级深蹲姿势详解 杠铃深蹲 教学' },
        goblet_squat: { biliBv: 'BV1TT4y1p7YR', biliTitle: '高脚杯深蹲详解', biliUp: '凯圣王', biliStats: '27万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 高脚杯深蹲详解', focus: '前置负重自动矫正上半身姿态的新手最佳深蹲示范', biliKeyword: '凯圣王 高脚杯深蹲详解 教学' },
        bodyweight_squat: { biliBv: 'BV17qUhBuENp', biliTitle: '简洁易懂的完美深蹲指南', biliUp: '蹦蛋Boy', biliStats: 'B站精讲教程', channel: '蹦蛋Boy', credentials: 'B站基础深蹲动作精讲', focus: '屈髋屈膝同步、膝盖顺脚尖打开的徒手深蹲要领', biliKeyword: '徒手深蹲 标准动作 防膝痛 教学' },
        romanian_deadlift: { biliBv: 'BV1Zt421g7p5', biliTitle: '罗马尼亚硬拉详解', biliUp: '凯圣王', biliStats: '47万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 罗马尼亚硬拉详解', focus: '精准掌握屈髋铰链轨迹，拉满腘绳肌与臀大肌且不伤下背', biliKeyword: '凯圣王 罗马尼亚硬拉详解 RDL 教学' },
        db_romanian_deadlift: { biliBv: 'BV1Mr421L75m', biliTitle: '哑铃直腿硬拉详解', biliUp: '凯圣王', biliStats: '23万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 新手动作详解', focus: '哑铃贴腿下放与臀部向后推墙的后链强化标准示范', biliKeyword: '凯圣王 哑铃罗马尼亚硬拉 哑铃直腿硬拉 教学' },
        bulgarian_split_squat: { biliBv: 'BV1V94y1P7QG', biliTitle: '保加利亚深蹲详解', biliUp: '凯圣王', biliStats: '58万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 保加利亚深蹲详解', focus: '步距微调切换股四头/臀大肌主导与骨盆防翻转细节（也可参考谭成义 BV1mcsBzYE97 保加利亚蹲双模式）', biliKeyword: '凯圣王 谭成义 保加利亚深蹲详解 教学' },
        reverse_lunge: { biliBv: 'BV1Et42187nB', biliTitle: '箭步蹲详解', biliUp: '凯圣王', biliStats: '31万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 箭步蹲详解', focus: '膝盖友好的向后撤步箭步蹲重心与垂直下蹲控制', biliKeyword: '凯圣王 箭步蹲详解 向后箭步蹲 教学' },
        leg_press: { biliBv: 'BV1mT4y1b7Z5', biliTitle: '倒蹬详解', biliUp: '凯圣王', biliStats: '21万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 倒蹬详解', focus: '脚位高低调节、不锁死膝盖与防下背卷起离开靠背', biliKeyword: '凯圣王 倒蹬详解 倒蹬机腿举 教学' },
        glute_bridge: { biliBv: 'BV1kF411F7YG', biliTitle: '臀腿塑形王牌动作，臀桥教学。拒绝无效训练！', biliUp: 'MidoriLau', biliStats: '1.89万+赞 · 高赞臀桥教学', ytId: '8bbE64NuDTU', ytTitle: 'How To: Glute Bridge', channel: 'MidoriLau', credentials: 'B站高赞臀桥/臀冲精讲', focus: '骨盆后倾收肋、顶峰夹臀停顿且杜绝顶腰代偿（杠铃臀冲可搜凯圣王 BV1qu4m1T7RC）', biliKeyword: '臀桥 凯圣王 臀冲 标准动作 教学' },
        standing_calf_raise: { ytId: 'GwDETugnvY8', ytTitle: 'HOW TO ACTUALLY GROW STUBBORN CALVES', channel: 'Keenan Malloy', credentials: '小腿肌肥大专项讲解', focus: '利用底部充分拉伸停顿打破小腿顽固增长瓶颈', biliKeyword: '站姿提踵 小腿训练 教学' },
        // Shoulders (6) — 凯圣王原版实测BV
        ohp_barbell: { biliBv: 'BV1qz421R7rG', biliTitle: '实力举详解', biliUp: '凯圣王', biliStats: '35万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 实力举详解', focus: '手腕中立、收紧臀腹防折腰的站姿杠铃垂直推举全流程', biliKeyword: '凯圣王 实力举详解 站姿杠铃推举 教学' },
        db_shoulder_press: { biliBv: 'BV1uw411N7MC', biliTitle: '坐姿哑铃推肩详解', biliUp: '凯圣王', biliStats: '98万+播 · 凯圣王爆款原版', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 百万级推肩详解', focus: '肩胛骨平面前倾30°推举，避免肩峰撞击与斜方代偿', biliKeyword: '凯圣王 坐姿哑铃推肩详解 教学' },
        pike_push_up: { ytId: 'DG-NcMnfZ_0', ytTitle: 'Instant Pike Push-Up Fix (Do More Reps)', channel: 'FitnessFAQs', credentials: '物理治疗师 Daniel Vadnal · 权威徒手教练', focus: '头顶向前探出成三角形轨迹的居家推肩核心修正', biliKeyword: '派克俯卧撑 居家练肩 教学' },
        db_lateral_raise: { biliBv: 'BV1UN41157u9', biliTitle: '哑铃侧平举详解', biliUp: '凯圣王', biliStats: '46万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 哑铃侧平举详解', focus: '手肘微屈向两侧远端延伸，沉肩不耸肩精准孤立三角肌中束', biliKeyword: '凯圣王 哑铃侧平举详解 教学' },
        cable_lateral_raise: { channel: 'B站绳索侧平举精选', credentials: '龙门架钢线单臂侧平举专项检索', focus: '滑轮高度设置在腕部附近，在拉长位获得最高恒定阻力（注：扶柱哑铃单手版详见凯圣王 BV1RGy3YzEz9）', biliKeyword: '龙门架 绳索单臂侧平举 钢线侧平举 教学' },
        reverse_db_fly: { biliBv: 'BV1di421D7rm', biliTitle: '俯身哑铃侧平举详解', biliUp: '凯圣王', biliStats: '13万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 肩后束精讲', focus: '小重量向两侧划弧打开，不夹肩胛精准孤立肩后束', biliKeyword: '凯圣王 俯身哑铃侧平举 俯身哑铃飞鸟 肩后束 教学' },
        // Arms (4) — 凯圣王原版实测BV
        db_bicep_curl: { biliBv: 'BV1Fp4y1d73D', biliTitle: '哑铃弯举详解', biliUp: '凯圣王', biliStats: '25万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 哑铃弯举详解', focus: '固定大臂位置、底部完全伸展并伴随前臂旋后发力', biliKeyword: '凯圣王 哑铃弯举详解 教学' },
        hammer_curl: { biliBv: 'BV1snhrebEzr', biliTitle: '【手臂训练】练肱肌好方法丨哑铃锤式弯举', biliUp: '健身老王-', biliStats: '哑铃锤式弯举专项', channel: '健身老王-', credentials: 'B站手臂训练专项示范', focus: '哑铃对握中立位强化肱肌与前臂肱桡肌，增加手臂立体厚度', biliKeyword: '哑铃锤式弯举 肱肌 二头肌 教学' },
        tricep_rope_pushdown: { channel: 'B站绳索三头下压精选', credentials: '龙门架双头麻绳下压专项检索', focus: '锁定大臂贴身、底部适度分开麻绳充分收缩三头外侧头（直杆下压详见凯圣王 BV1NF4m1E7nv）', biliKeyword: '龙门架 麻绳下压 绳索臂屈伸 三头肌 教学' },
        db_overhead_tricep: { ytId: '2A77zKWdAN4', ytTitle: '11 Overhead Tricep Extension Mistakes', channel: 'Renaissance Periodization', credentials: '运动生理学博士团队', focus: '高举过头充分预拉三头肌长头，循证增肌效率最高动作之一', biliKeyword: '颈后臂屈伸 三头长头 教学' },
        // Core (5) — 凯圣王原版实测BV
        plank_hold: { biliBv: 'BV14w411V7Yj', biliTitle: '平板支撑详解', biliUp: '凯圣王', biliStats: '16万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 平板支撑详解', focus: '夹臀收肋骨盆微后倾的高张力平板支撑发力原理，杜绝塌腰代偿', biliKeyword: '凯圣王 平板支撑详解 标准动作 教学' },
        hanging_leg_raise: { biliBv: 'BV1nJ4m1e7bj', biliTitle: '悬垂举腿详解', biliUp: '凯圣王', biliStats: '43万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 悬垂举腿详解', focus: '卷起骨盆而非单纯抬腿，避免髂腰肌代偿高效练下腹（也可参考谭成义 BV177yUB3E3B）', biliKeyword: '凯圣王 谭成义 悬垂举腿详解 教学' },
        dead_bug: { biliBv: 'BV1Js421w7qv', biliTitle: '死虫式训练', biliUp: 'jens佛山运动康复', biliStats: '运动康复标准示范', channel: 'jens佛山运动康复', credentials: '运动康复核心抗伸展示范', focus: '下背紧贴地面呼吸抗伸展，建立深层腹横肌护腰能力', biliKeyword: '死虫式 核心稳定 不塌腰 教学' },
        crunch_bicycle: { ytId: 'eqg47ZuGZXQ', ytTitle: 'Strengthening the core: Bicycle Crunch', channel: 'UCLA Health Sports Performance', credentials: '加州大学洛杉矶分校医学中心运动表现团队', focus: '放慢节奏以肩找膝而非掰脖子，安全强化腹斜肌', biliKeyword: '空中蹬车 卷腹 标准动作 不伤颈椎' },
        ab_wheel_rollout: { biliBv: 'BV1FGCRYiEyj', biliTitle: '跪姿健腹轮详解', biliUp: '凯圣王', biliStats: '9万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 跪姿健腹轮详解', focus: '猫背微弓锁定骨盆后倾，彻底杜绝健腹轮塌腰拉伤', biliKeyword: '凯圣王 跪姿健腹轮详解 教学' },
        // Cardio (5) — 仅保留严格匹配的专项教程，其余用精准B站搜索直达
        treadmill_incline_walk: { channel: 'B站爬坡有氧精选', credentials: 'Zone 2 低冲击坡度快走燃脂指南', focus: '低冲击坡度快走（坡度 8–12%、配速 4.5–5.5 km/h）兼顾高效燃脂与保肌恢复', biliKeyword: '跑步机 爬坡快走 12-3-30 减脂 正确姿势 教学' },
        stationary_bike: { channel: 'B站有氧教学精选', credentials: '稳态有氧与护膝骑行姿势指导', focus: '座椅高度调节、膝盖对准脚尖与 Zone 2 稳态心率控制', biliKeyword: '动感单车 功率车 减脂 正确骑行姿势 教学' },
        rowing_machine: { ytId: 'gvM-WuRfbkY', ytTitle: 'Correct Rowing Technique for Beginners: Row Machine Basics', channel: 'Dark Horse Rowing', credentials: 'Concept2 划船机权威教学频道', focus: '核心口诀“腿-髋-手 / 手-髋-腿”发力顺序与阻尼系数设置', biliKeyword: '划船机 正确姿势 新手教学' },
        hiit_burpee_tabata: { ytId: 'Jzgqjb16Oek', ytTitle: 'The PERFECT 10 Minute HIIT Cardio Workout To Lose Fat', channel: 'Jeremy Ethier', credentials: '运动机能学学士 · Built With Science', focus: '高效间歇冲刺配比与低冲击落地缓冲减脂动作示范', biliKeyword: '居家HIIT 科学燃脂 跟练' },
        brisk_walk_outdoor: { channel: 'B站超慢跑与健走精选', credentials: '低心率稳态燃脂与步频护膝指导', focus: '180步频小步幅、前脚掌轻落与有氧燃脂心率区间要点', biliKeyword: '超慢跑 户外快走 正确姿势 减脂 教学' },
        // Warmup & Activation (8) — Verified Bilibili Top-Liked Tutorials
        wu_dynamic_full: { biliBv: 'BV1P4411p7cF', biliTitle: '【运动前热身】一整套专业运动员的动态拉伸，体育运动前热身必备！', biliUp: '运动康复陈老师', biliStats: '829赞 · 高赞热身必看', channel: '运动康复陈老师', credentials: 'B站运动康复人气UP主', focus: '用专业运动员动态热身序列快速提升心率、滑润关节并预防拉伤', biliKeyword: '运动前热身 动态拉伸 跟练' },
        wu_shoulder_cuff: { biliBv: 'BV1yW421A7rn', biliTitle: '肩袖肌群训练详解', biliUp: '凯圣王', biliStats: '30万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 肩袖激活精讲', focus: '卧推与推肩前必做的肩袖外旋、肩胛下沉与肩关节保护流程', biliKeyword: '凯圣王 肩袖肌群训练详解 练胸热身' },
        wu_scapular_band: { biliBv: 'BV1tt411z7fE', biliTitle: '四个弹力带动作加强肩袖肌群丨防止肩部受伤', biliUp: 'FitMen六六', biliStats: '376赞 · 肩袖强化', channel: 'FitMen六六', credentials: 'B站健身干货高赞UP主', focus: '弹力带撕拉、外旋与肩胛控制四连招，高效预防肩峰撞击并激活上背', biliKeyword: '弹力带 肩袖激活 练背热身' },
        wu_worlds_greatest: { biliBv: 'BV1sE411g7eU', biliTitle: '【一分钟健身】最伟大拉伸教学—超实用的全身拉伸动作', biliUp: 'MuscleUp街头健身', biliStats: '647赞 · B站精讲', channel: 'MuscleUp街头健身', credentials: 'B站徒手与体能高赞UP主', focus: '1个复合动态动作同步打通髋屈肌、腹股沟、胸椎旋转与腘绳肌', biliKeyword: '最伟大拉伸 动作详解 教学' },
        wu_cat_cow: { biliBv: 'BV1mE411B7YS', biliTitle: '瑜伽体式分享-猫牛式（灵活脊柱）', biliUp: '墨菲瑜伽', biliStats: '脊柱唤醒示范', channel: '墨菲瑜伽', credentials: '瑜伽与脊柱理疗教学', focus: '逐节唤醒胸椎与骨盆流动，配合呼吸解除久坐僵硬与下背压力', biliKeyword: '猫牛式 胸椎灵活度 教学' },
        wu_hip_ankle_mobility: { biliBv: 'BV18J4m1878Q', biliTitle: '深蹲热身详解', biliUp: '凯圣王', biliStats: '19万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 深蹲热身详解', focus: '深蹲硬拉前必做的髋关节开合、踝背屈与下肢神经募集热身流程', biliKeyword: '凯圣王 深蹲热身详解 练腿热身' },
        wu_glute_activation: { biliBv: 'BV1k2421A7r5', biliTitle: '冬日热身训练，四个主要动作进行激活，高效完成臀部训练', biliUp: 'Vanilla_3', biliStats: '536赞 · 臀部激活', channel: 'Vanilla_3', credentials: 'NSCA-CPT 美国体能协会认证私教', focus: '四个臀肌唤醒黄金动作，解决深蹲硬拉腿粗臀没感觉的痛点', biliKeyword: '臀部激活 臀桥 热身 教学' },
        wu_science_warmup: { biliBv: 'BV1Nw411u7t8', biliTitle: '训练前怎么热身？', biliUp: '凯圣王', biliStats: '23万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 科学热身指南', focus: '彻底讲清为何练前不做静拉，给出科学升温+动态激活+渐进热身组标准流程', biliKeyword: '凯圣王 训练前怎么热身 科学热身' },
        // Post-Workout Stretching & Recovery (8) — Verified Bilibili Top-Liked Tutorials
        st_chest_doorway: { biliBv: 'BV1PA411T7Xy', biliTitle: '【改善体态/圆肩/头前伸】第一步：胸大肌/胸小肌的肌肉/肌筋膜释放', biliUp: 'lupin花下', biliStats: '体态与胸肌松解', channel: 'lupin花下', credentials: 'B站运动康复与体态矫正UP主', focus: '分集拆解胸大肌与胸小肌被动拉伸与筋膜松解，练胸后与圆肩人群必做', biliKeyword: '胸大肌 胸小肌 拉伸 教学' },
        st_lat_back: { biliBv: 'BV1iL411N7B5', biliTitle: '背部拉伸系列', biliUp: '倪华香Yoki', biliStats: '931赞 · 练背放松', channel: '倪华香Yoki', credentials: 'B站健身拉伸高赞UP主', focus: '针对背阔肌、大圆肌与菱形肌的多角度拉长松解，消除练背发紧与久坐酸痛', biliKeyword: '背阔肌拉伸 练背后拉伸 教学' },
        st_tricep_shoulder: { biliBv: 'BV18E41197j8', biliTitle: '【Jeff】如何正确地拉伸三头（避免错误）', biliUp: '兔兔姐28', biliStats: '2207赞 · B站高赞纠错', channel: 'ATHLEAN-X (B站中字)', credentials: '物理治疗师 (MSPT) · NSCA-CSCS', focus: '精准纠正三头肌长头拉伸时的折腰与耸肩错误，同步舒缓肩袖压力', biliKeyword: '肱三头肌拉伸 肩部拉伸 教学' },
        st_quad_hipflexor: { biliBv: 'BV1Ma5izMEbF', biliTitle: '这块肌肉大家最熟悉，也最常拉伸；但…可能大部分人都做错了（股四头肌前表链拉伸）', biliUp: '单竹运动科学', biliStats: '610赞 · 股四头纠错', channel: '单竹运动科学', credentials: '运动康复前表链拉伸精讲', focus: '用骨盆后倾与夹臀锁定真正拉长股直肌与髂腰肌，缓解深蹲与跑步后膝前紧张', biliKeyword: '股四头肌 髂腰肌 拉伸 教学' },
        st_hamstring_glute: { biliBv: 'BV1C4411U7Zy', biliTitle: '臀腿拉伸，改善腿型，让腿更美更直更长！【周六野Zoey】', biliUp: '周六野Zoey', biliStats: '4.2万+赞 · 爆款高赞', channel: '周六野Zoey', credentials: '国际认证健身教练 & 瑜伽导师', focus: 'B站高赞经典臀腿深度拉伸跟练，全面放松腘绳肌、臀大肌与梨状肌', biliKeyword: '周六野 臀腿拉伸 腘绳肌 梨状肌' },
        st_calf_release: { biliBv: 'BV1v4411M7fY', biliTitle: '最详细的小腿拉伸和热身教学｜减缓疲劳、小腿肿胀、酸痛、避免运动损伤', biliUp: '一拳超人张正阳', biliStats: '431赞 · 小腿拉伸精讲', channel: '一拳超人张正阳', credentials: 'B站健身与体能教学UP主', focus: '区分直膝腓肠肌与屈膝比目鱼肌双层拉伸，跑走与练腿后快速排酸消肿', biliKeyword: '小腿拉伸 腓肠肌 比目鱼肌 教学' },
        st_fullbody_cooldown: { biliBv: 'BV1qM4m117VH', biliTitle: '全身拉伸详解', biliUp: '凯圣王', biliStats: '37万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 全身拉伸详解', focus: '练后系统化全身静态拉伸序列，快速缓解延迟性酸痛并改善关节活动度', biliKeyword: '凯圣王 全身拉伸详解 运动后拉伸' },
        st_foam_roller: { biliBv: 'BV1Cb411w7RV', biliTitle: '泡沫轴使用指南丨教你放松全身肌肉', biliUp: 'FitMen六六', biliStats: '333赞 · 泡沫轴指南', channel: 'FitMen六六', credentials: 'B站健身干货高赞UP主', focus: '从大腿前后侧、臀部、小腿到上背的全套泡沫轴筋膜放松手法与避坑要点', biliKeyword: '泡沫轴 全身放松 筋膜 教学' },
        // Fixed Machine & Free Weight Expansion (10) — 凯圣王原版优先 + 实测BV
        chest_press_machine: { biliBv: 'BV1cUevzTEb4', biliTitle: '坐姿器械推胸详解', biliUp: '凯圣王', biliStats: '9万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 固定器械精讲', focus: '座椅高度调节、沉肩收胛与胸大肌轨迹对齐要点', biliKeyword: '凯圣王 坐姿器械推胸详解 教学' },
        shoulder_press_machine: { channel: 'B站高赞器械教学', credentials: '健身房固定器械标准精讲', focus: '把手起始位对齐与护肩峰不耸肩推举技巧', biliKeyword: '坐姿器械推肩 固定器械 练肩 教学' },
        chest_supported_row_machine: { biliBv: 'BV1Pq4y1P7NE', biliTitle: '小白健身房锻炼指南--固定把手坐姿划船', biliUp: '健身教练刘远', biliStats: '1.1万+播 · 311赞', channel: '健身教练刘远', credentials: '健身房固定器械标准精讲', focus: '胸垫支点解放下背、肩胛充分伸缩练厚中背', biliKeyword: '坐姿划船机 胸托划船 练背 教学' },
        hack_squat_machine: { biliBv: 'BV18D421L7o7', biliTitle: '哈克深蹲详解', biliUp: '凯圣王', biliStats: '36万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 哈克深蹲详解', focus: '站距与踏板脚位决定股四头刺激，全程防屁股眨眼', biliKeyword: '凯圣王 哈克深蹲详解 教学' },
        leg_extension_machine: { biliBv: 'BV1DT421a7Lq', biliTitle: '坐姿腿屈伸详解', biliUp: '凯圣王', biliStats: '13万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 坐姿腿屈伸详解', focus: '膝轴心对齐、顶峰停顿 1 秒与慢放护膝技巧（也可参考谭成义 BV1BxxAzpEzH 三种模式）', biliKeyword: '凯圣王 谭成义 坐姿腿屈伸详解 教学' },
        seated_leg_curl_machine: { biliBv: 'BV1VPA3eDEcD', biliTitle: '想要腿后侧更饱满有力？一定不要错过坐姿腿弯举！', biliUp: '氮泵豆', biliStats: '3.2万+播 · 1051赞', channel: '氮泵豆', credentials: 'B站高赞腘绳肌器械精讲', focus: '大腿压垫锁死骨盆、全幅度勾腿防代偿', biliKeyword: '坐姿腿弯举 俯卧腿弯举 腘绳肌 教学' },
        cable_bicep_curl: { biliBv: 'BV1sw4m1k7JV', biliTitle: '龙门绳索弯举详解', biliUp: '凯圣王', biliStats: '11万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 龙门绳索弯举详解', focus: '大臂微前倾固定、底部微屈维持恒定张力与竖腕勾起技巧', biliKeyword: '凯圣王 龙门绳索弯举详解 站姿钢线弯举 教学' },
        cable_crunch: { biliBv: 'BV1EH4y1J7G2', biliTitle: '龙门卷腹详解', biliUp: '凯圣王', biliStats: '30万+播 · 凯圣王原版精讲', biliClipNote: '原片演示为站姿龙门绳索卷腹，胸椎卷曲发力原理与跪姿版一致', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 龙门卷腹详解', focus: '凯圣王原版站姿龙门绳索卷腹全拆解：区分「脊柱卷曲」与「直背弯腰磕头」的关键细节（亦可跪姿执行）', biliKeyword: '凯圣王 龙门卷腹详解 站姿跪姿绳索卷腹 教学' },
        barbell_deadlift: { biliBv: 'BV1fu4y1w7en', biliTitle: '从零基础到做好一个硬拉【详细教学】', biliUp: '凯圣王', biliStats: '40万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 硬拉详细教学', focus: '杠铃贴胫骨、拉紧空隙与腹压锁死腰椎完整步骤', biliKeyword: '凯圣王 硬拉详细教学 传统杠铃硬拉' },
        ez_bar_curl: { biliBv: 'BV1nb4y1M7By', biliTitle: '杠铃弯举详解', biliUp: '凯圣王', biliStats: '29万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 杠铃弯举详解', focus: '护腕握距、固定大臂防甩腰借力与顶峰挤压示范', biliKeyword: '凯圣王 杠铃弯举详解 曲杆弯举 教学' },
        // 凯圣王 & 谭成义 招牌专项动作 (15) — 100% 严格核对画面与器材，无宽松凑数
        incline_skull_crusher: { biliBv: 'BV1CSoKBaEgK', biliStartSec: 3548, biliTitle: '凯圣王-谭成义三分化②——跟练胸肩三头（59:08 仰卧臂屈伸）', biliUp: '凯圣王 × 谭成义', biliStats: '16万+播 · 联名推日原片实拍', biliClipNote: '点击直达片中 59:08「四、仰卧臂屈伸」10分钟精讲（15°微上斜凳+曲杆；平板曲杆单讲见 BV1pD421H7zw，对握哑铃见 BV1Cz421i79n）', channel: '凯圣王 × 谭成义', credentials: '联名三分化推日原片 · 15°微上斜曲杆碎颅者', focus: '15°微上斜凳+曲杆拉满三头长头，额头偏上起始、肘外旋对抗与竖腕护肘全细节', biliKeyword: '凯圣王 谭成义 仰卧臂屈伸详解 15度上斜 曲杆碎颅者' },
        cable_y_lateral_raise: { biliBv: 'BV17hNXz6Exv', biliTitle: 'Y字侧平举详解', biliUp: '凯圣王', biliStats: '11万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · Y字侧平举详解', focus: '龙门架双侧钢线交叉 Y 字侧平举全拆解：滑轮高度、外旋预拉与力矩控制（另见口袋教练4 BV1QR3E6qECQ 及联名跟练 BV1CSoKBaEgK 1:09:17）', biliKeyword: '凯圣王 谭成义 Y字侧平举详解 教学' },
        single_arm_cable_pulldown: { biliBv: 'BV1v5opBhEDc', biliStartSec: 80, biliTitle: '凯圣王-谭成义三分化④——跟练背三角肌后束二头（01:20 单手钢线下拉）', biliUp: '凯圣王 × 谭成义', biliStats: '17万+播 · 联名拉日原片实拍', biliClipNote: '点击直达片中 01:20「一、单手钢线下拉」27分钟完整教学：D形把手坐姿单手下拉、按膝稳胸椎与肩胛先沉后拉', channel: '凯圣王 × 谭成义', credentials: '联名三分化拉日原片 · 单手钢线下拉首项', focus: '单侧行程多15%-20%、按膝稳胸椎、肩胛先下沉再动肘及第4组 10+5 休息暂停法则', biliKeyword: '凯圣王 谭成义 单手钢线下拉 单臂高位下拉 教学' },
        neutral_grip_pulldown: { biliBv: 'BV16U411Z7bV', biliTitle: '对握高位下拉详解', biliUp: '凯圣王', biliStats: '19万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 对握高位下拉详解', focus: '宽/窄双侧对握高位下拉全细节与降肋防反弓腰控制（谭成义双侧对握变式精讲见 BV1dnkmBaEyo，联名跟练见 BV1v5opBhEDc 52:39）', biliKeyword: '凯圣王 谭成义 对握高位下拉详解 教学' },
        single_arm_machine_row: { biliBv: 'BV1v5opBhEDc', biliStartSec: 1752, biliTitle: '凯圣王-谭成义三分化④——跟练背三角肌后束二头（29:12 单手器械划船）', biliUp: '凯圣王 × 谭成义', biliStats: '17万+播 · 联名拉日原片实拍', biliClipNote: '点击直达片中 29:12「二、单手器械划船」23分钟完整教学：先压肩再后拉、回放先拉长背阔与第4组 10+5 休息暂停', channel: '凯圣王 × 谭成义', credentials: '联名三分化拉日原片 · 实拍单手划船 10+5', focus: '先压肩再后拉、回放先拉长背阔再动手，宁轻勿重不扭腰与第4组 10+5 休息暂停法则', biliKeyword: '凯圣王 谭成义 三分化 跟练背 单手器械划船' },
        flared_elbow_row: { biliBv: 'BV1v5opBhEDc', biliStartSec: 3817, biliTitle: '凯圣王-谭成义三分化④——跟练背三角肌后束二头（1:03:37 开肘拉）', biliUp: '凯圣王 × 谭成义', biliStats: '17万+播 · 联名拉日原片实拍', biliClipNote: '点击直达片中 1:03:37「四、开肘拉」实拍教学：坐姿宽正握开肘钢线划船，专注上背菱形肌与肩后束挤压', channel: '凯圣王 × 谭成义', credentials: '联名三分化拉日原片 · 实拍坐姿开肘划船', focus: '正握宽把开肘平衡前三个反/对握动作，轻重量专注肩胛后缩挤压上背与肩后束质感', biliKeyword: '凯圣王 谭成义 三分化 开肘拉 坐姿划船开肘' },
        underhand_lat_pulldown: { biliBv: 'BV1KCetz4EbY', biliTitle: '反手高位下拉详解', biliUp: '凯圣王', biliStats: '9万+播 · 3631赞 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 反手高位下拉详解', focus: '与肩同宽反握贴身下拉，深度募集背阔肌下沿并减少肩部不适', biliKeyword: '凯圣王 反手高位下拉详解 教学' },
        wall_supported_db_row: { biliBv: 'BV1zoaw69Eys', biliTitle: '【口袋教练系列11】哑铃划船邪修', biliUp: '凯圣王', biliStats: '凯圣王口袋教练原版', biliClipNote: '原片标题中的「哑铃划船邪修」即凯圣王臀部靠墙固定骨盆哑铃划船完整教学（三分化背跟练 BV1MvkxYPEDR 30:34 同款）', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 靠墙哑铃划船精讲', focus: '靠墙/固定骨盆彻底杜绝摇腰甩背，用高次数精准孤立背阔肌', biliKeyword: '凯圣王 哑铃划船邪修 靠墙哑铃划船 教学' },
        scapular_push_up: { biliBv: 'BV1D7tLe9En1', biliTitle: '提高卧推的基本功训练——肩胛俯卧撑', biliUp: '凯圣王', biliStats: '16万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 肩胛俯卧撑详解', focus: '直臂锁定肩胛前引后缩，强化前锯肌与肩胛稳定性预防卧推肩痛', biliKeyword: '凯圣王 肩胛俯卧撑 前锯肌 护肩 教学' },
        single_leg_rdl: { biliBv: 'BV11ytWeMEvv', biliTitle: '单腿罗拉详解', biliUp: '凯圣王', biliStats: '8万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 单腿罗马尼亚硬拉详解', focus: '腿日开场先用单侧唤醒髋稳定，后腿主动内收防止躯干旋转', biliKeyword: '凯圣王 单腿罗拉详解 单腿硬拉 教学' },
        barbell_front_squat: { biliBv: 'BV1eE421L7Jz', biliTitle: '颈前深蹲详解', biliUp: '凯圣王', biliStats: '11万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 颈前深蹲详解', focus: '负荷前置强迫躯干直立、大幅减压下背并精准轰炸股四头肌', biliKeyword: '凯圣王 颈前深蹲详解 杠铃颈前深蹲 教学' },
        back_extension_45: { biliBv: 'BV1694y1M7GL', biliTitle: '山羊挺身详解', biliUp: '凯圣王', biliStats: '32万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 山羊挺身详解', focus: '髂前上棘卡垫沿、以髋为轴臀腘拉起，收尾补耐力兼温和放松腰椎', biliKeyword: '凯圣王 山羊挺身详解 罗马椅背伸 教学' },
        seated_cable_bicep_curl: { biliBv: 'BV1v5opBhEDc', biliStartSec: 4362, biliTitle: '凯圣王-谭成义三分化④——跟练背三角肌后束二头（1:12:42 钢线弯举）', biliUp: '凯圣王 × 谭成义', biliStats: '17万+播 · 联名拉日原片实拍', biliClipNote: '点击直达片中 1:12:42「五、钢线弯举」实拍教学：坐地双肘抵膝固定大臂钢线弯举（站姿版详解见凯圣王 BV1sw4m1k7JV）', channel: '凯圣王 × 谭成义', credentials: '联名三分化拉日原片 · 坐地靠膝钢线弯举', focus: '坐地屈膝以膝盖顶稳大臂后侧，彻底杜绝借力、全程恒定张力与勾腕防塌腕要点', biliKeyword: '凯圣王 谭成义 三分化 钢线弯举 坐姿绳索弯举' },
        cable_bar_pushdown: { biliBv: 'BV1NF4m1E7nv', biliTitle: '龙门臂屈伸详解（直杆下压）', biliUp: '凯圣王', biliStats: '17万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 龙门臂屈伸详解', focus: '直杆下压核心细节：固定大臂轴心、手腕小臂成整体沿半圆压直（三分化胸跟练 BV1YwkwYBESW 1:04:22 同款）', biliKeyword: '凯圣王 龙门臂屈伸详解 直杆下压 教学' },
        single_arm_db_lateral_raise: { biliBv: 'BV1RGy3YzEz9', biliTitle: '单手侧平举详解（扶柱倾斜哑铃）', biliUp: '凯圣王', biliStats: '7万+播 · 凯圣王原版精讲', channel: '凯圣王', credentials: 'B站头部科学健身UP主 · 单手侧平举详解', focus: '单手拉住立柱、躯干倾斜持哑铃侧平举，降低斜方肌代偿（凯圣王三分化腿肩跟练 BV1yCkqY4ERs 54:47 同款）', biliKeyword: '凯圣王 单手侧平举详解 扶柱哑铃侧平举 教学' }
      };

      const EXERCISE_MAP = Object.create(null);
      EXERCISES.forEach(function (ex) {
        ex.video = EXERCISE_VIDEOS[ex.id] || null;
        EXERCISE_MAP[ex.id] = ex;
      });

      // =========================================================
      // 3B. Fitness Glossary Knowledge Base (24 Core Terms)
      // =========================================================
      const GLOSSARY_CAT_LABELS = {
        all: '全部名词',
        intensity: '强度与指标',
        technique: '动作与发力',
        program: '分化与周期',
        body: '增肌减脂与恢复'
      };

      const FITNESS_GLOSSARY = [
        {
          id: 'rpe',
          term: 'RPE（自觉运动强度）',
          abbr: 'RPE / RIR',
          en: 'Rate of Perceived Exertion / Reps in Reserve',
          category: 'intensity',
          summary: '用 1–10 分主观评估“这组做完有多累”，健身房常用 6–10 分，直接对应还能再做几次（RIR）。',
          detail: '科学力量训练常用 RPE-RIR 对照：RPE 10 = 力竭（0次余力）；RPE 9 = 还能勉强再做 1 次（RIR 1）；RPE 8 = 还能标准再做 2 次（RIR 2，增肌/减脂保肌最常用黄金区间）；RPE 7 = 还能做 3 次（适合热身过渡或恢复周）。',
          inAppUsage: '在「方案推荐」课表和「训练打卡」每组输入框中，RPE 7.5–8.5 是主力推荐区间：既能保证足够机械张力，又不会过早透支神经系统。',
          mistakes: '误区：每组都盲目做到 RPE 10 极限借力，容易导致动作变形、关节受伤且后续几组训练容量断崖式下降。',
          related: ['failure_rir', 'one_rm', 'progressive_overload', 'volume']
        },
        {
          id: 'one_rm',
          term: '1RM 与预估 1RM（e1RM）',
          abbr: '1RM / 预估1RM',
          en: 'One-Repetition Maximum',
          category: 'intensity',
          summary: '用标准姿势最多只能完成 1 次的极限重量；预估 1RM 是用你平时做 5–12 次的重量反推出来的安全估算值。',
          detail: '新手与日常训练没必要频繁硬冲真实 1RM（受伤风险高）。工作台采用运动科学经典的 Epley 与 Brzycki 双公式均值，根据每组完成的“重量 × 次数”实时推算预估 1RM（e1RM），用来量化力量是否真正增长。',
          inAppUsage: '「训练打卡」每完成一组都会自动计算预估 1RM，并在下方绘制「动作力量进步曲线」；也可在「参数与热量」里的 1RM 推算器直接换算 65%–95% 配重。',
          mistakes: '误区：为了刷高 1RM 用半程、弹胸或借力完成次数，导致预估数据虚高、失去参考价值。',
          related: ['rpe', 'progressive_overload', 'volume', 'warmup_working_sets']
        },
        {
          id: 'volume',
          term: '训练容量（Volume）',
          abbr: '训练容量',
          en: 'Training Volume (Sets × Reps × Weight)',
          category: 'intensity',
          summary: '单次或每周完成的“总做功量”，常用「有效组数」或「重量 × 次数 × 组数 (kg)」衡量。',
          detail: '循证运动研究表明，在单组接近力竭（RPE 7.5–9）的前提下，每个大肌群每周完成 10–20 个有效组是肌肥大的高性价比区间；新手每周 6–10 组即可显著进步。容量过低刺激不足，过高则会超出恢复上限。',
          inAppUsage: '「动作百科」左侧肌群热力图按近 7 天有效组数着色（6–14 组为理想青色）；「训练打卡」顶部实时统计本次训练总吨位容量（kg）。',
          mistakes: '误区：只看总吨位盲目堆“垃圾组”（极轻重量随便划水 20 次），真正有效的是 RPE ≥ 7 的高质量正式组。',
          related: ['warmup_working_sets', 'progressive_overload', 'rpe', 'active_recovery']
        },
        {
          id: 'failure_rir',
          term: '力竭与保留次数（RIR）',
          abbr: '力竭 / RIR',
          en: 'Muscular Failure & Reps in Reserve',
          category: 'intensity',
          summary: '力竭指“用标准动作再也推不动下一次”；RIR 指这组停下时，口袋里还留了多少次标准余力。',
          detail: '区分「技术力竭」（再做下一次就会明显代偿变形）与「绝对力竭」（完全起不来）。三大项等大重量自由复合动作通常做到技术力竭前 1–2 次（RIR 1–2）最安全高效；器械孤立动作（如侧平举、臂屈伸）的最后一组可适当逼近 RIR 0–1。',
          inAppUsage: '在「训练打卡」中，如果某动作最后一组写着 RPE 8，意味着做到 RIR 2（感觉还能标准完成 2 次）即可收杆休息。',
          mistakes: '误区：把“肌肉有点酸”当成力竭，实际还剩 5–6 次余力（RIR 5+），导致增肌刺激严重不足。',
          related: ['rpe', 'compound_isolation', 'superset_dropset']
        },
        {
          id: 'rest_interval',
          term: '组间休息（Rest Interval）',
          abbr: '组间休息',
          en: 'Inter-set Rest Period',
          category: 'intensity',
          summary: '两组正式训练之间让心肺与局部 ATP 磷酸原能量恢复的时间，直接决定下一组的输出质量。',
          detail: '最新运动科学证实，充足休息比盲目缩短休息更利于增肌与涨力量：深蹲、硬拉、卧推等大重量多关节复合动作建议休 2–3 分钟（120–180s）；中等复合动作 75–90s；小肌群孤立与核心动作 45–60s。',
          inAppUsage: '「方案推荐」每行动作都标明了推荐组间休秒数；「训练打卡」勾选完成一组后，若开启「完成组自动计时」，将自动弹出倒计时并在结束时响铃+震动。',
          mistakes: '误区：组间边休息边刷手机 6 分钟冷掉，或大重量深蹲只休 30 秒导致下一组重量骤降。',
          related: ['compound_isolation', 'volume', 'superset_dropset']
        },
        {
          id: 'warmup_working_sets',
          term: '热身组与正式组',
          abbr: '热身组 / 正式组',
          en: 'Warm-up Sets vs Working Sets',
          category: 'intensity',
          summary: '热身组是用轻重量给关节润滑和找发力感，不计入课表组数；正式组才是达到目标强度的有效训练组。',
          detail: '以 60kg 卧推正式组为例，推荐递增热身：空杆 20kg × 10次 → 40kg × 5次 → 50kg × 2–3次（全程轻松不力竭），再开始记录 60kg 的 3–4 组正式组。后续同肌群的第二个动作只需 1 组轻试探即可。',
          inAppUsage: '「方案推荐」中标注的“3 组 × 8–10 次”均指正式组；在「训练打卡」里只记录正式组，能让容量与力量曲线统计更准确。',
          mistakes: '误区：热身组一口气做 20 次做到力竭，把正式组所需的能量提前消耗光。',
          related: ['warmup_stretch', 'volume', 'one_rm']
        },
        {
          id: 'eccentric_concentric',
          term: '离心收缩与向心收缩',
          abbr: '离心 / 向心',
          en: 'Eccentric & Concentric Contraction',
          category: 'technique',
          summary: '肌肉用力缩短发力叫“向心”（如卧推推起、弯举举起）；肌肉对抗重力缓慢拉长控制叫“离心”（如下放杠铃）。',
          detail: '标准肌肥大节奏常记为「2-0-1-1」：离心慢放约 2–3 秒对抗重力（这是产生有效肌纤维微撕裂与保护关节的关键），底部不停顿或微停，向心干脆发力 1 秒推起/拉起。',
          inAppUsage: '在「动作百科」点击任意动作查看详情时，离线动画支持切换 0.5x 慢放，并按「准备姿态 → 离心控制 → 顶峰停顿 → 向心发力」4 阶段高亮讲解。',
          mistakes: '误区：向心猛甩上去、离心自由落体砸下来，既错失了一半增肌收益，又极易拉伤肌腱。',
          related: ['peak_contraction', 'mind_muscle', 'doms']
        },
        {
          id: 'peak_contraction',
          term: '顶峰收缩（Peak Contraction）',
          abbr: '顶峰收缩',
          en: 'Peak Contraction',
          category: 'technique',
          summary: '在目标肌肉缩短到最紧的终点位置，主动刻意挤压停顿 0.5–1 秒，最大化募集肌纤维。',
          detail: '顶峰收缩尤其适用于下拉、划船、夹胸、侧平举、绳索下压、臀桥等阻力在终点依然明显的动作；能显著增强目标肌群泵感与神经控制，减少手臂或惯性代偿。',
          inAppUsage: '「动作百科」的背部、臀部与孤立动作步骤中常提示“顶峰挤压停顿 1 秒”，执行时切忌靠甩动借力。',
          mistakes: '误区：重量选得太大，在顶点根本停不住，只能靠晃腰瞬间甩过最高点。',
          related: ['eccentric_concentric', 'mind_muscle', 'compound_isolation']
        },
        {
          id: 'compound_isolation',
          term: '复合动作与孤立动作',
          abbr: '复合 / 孤立动作',
          en: 'Compound vs Isolation Exercises',
          category: 'technique',
          summary: '复合动作跨越多关节调动多个大肌群（如深蹲、卧推、划船）；孤立动作只动单一关节精准雕刻局部（如弯举、侧平举）。',
          detail: '科学的单次课表排序原则是「先大肌群复合动作，后小肌群孤立动作」：在精力最充沛时先完成高神经需求的复合动作打地基、拉高总容量，再用孤立动作安全补足薄弱部位并追求泵感。',
          inAppUsage: '「方案推荐」的每日动作列表已严格按「复合主项 → 辅助复合 → 孤立收尾」编排；如需在「训练打卡」自定义加动作，也建议遵循此顺序。',
          mistakes: '误区：练胸前先做 6 组三头绳索下压把手臂练废，导致后面的卧推完全推不动。',
          related: ['rest_interval', 'failure_rir', 'split_training']
        },
        {
          id: 'hip_hinge',
          term: '髋铰链（Hip Hinge）',
          abbr: '髋铰链',
          en: 'Hip Hinge Pattern',
          category: 'technique',
          summary: '保持脊柱中立笔直、以髋关节为折页向后推臀俯身的底层动作模式，是硬拉与练臀的核心。',
          detail: '动作要领：双脚与髋同宽、微屈膝固定小腿角度，想象屁股去轻轻顶身后的墙壁，感受大腿后侧（腘绳肌）明显拉长紧绷，而不是弯腰低头去够地面。',
          inAppUsage: '「方案推荐」下肢日与全身日 B 中的罗马尼亚硬拉、杠铃硬拉、壶铃摇摆都以髋铰链为核心，点开对应「动作百科」可看动态轨迹演示。',
          mistakes: '误区：把硬拉做成“半深蹲”（膝盖过度前顶）或弓背弯腰，导致下背腰椎承受过大剪切力。',
          related: ['core_bracing', 'eccentric_concentric', 'compound_isolation']
        },
        {
          id: 'scapular_retraction',
          term: '沉肩收胛（肩胛稳定）',
          abbr: '沉肩收胛',
          en: 'Scapular Depression & Retraction',
          category: 'technique',
          summary: '把肩膀主动远离耳朵（下沉）并让两侧肩胛骨适度向脊柱中线靠拢稳定，保护肩峰并让胸背真正发力。',
          detail: '卧推时沉肩微收胛可稳固肩关节、防止肩前束代偿疼痛；高位下拉与划船时，发力起点应是“先下沉收紧肩胛骨，再屈肘向后带”，而不是用二头肌硬扯把手。',
          inAppUsage: '「动作百科」所有胸推、拉背动作详解与「弹力带肩袖激活」热身中均重点强调此要领。',
          mistakes: '误区：全程耸肩缩脖子（斜方肌上束代偿），练完背发现只有脖子酸、背阔肌毫无感觉。',
          related: ['mind_muscle', 'warmup_stretch', 'peak_contraction']
        },
        {
          id: 'core_bracing',
          term: '核心刚性与瓦氏呼吸',
          abbr: '核心刚性 / 瓦氏呼吸',
          en: 'Core Bracing & Valsalva Maneuver',
          category: 'technique',
          summary: '用深吸气将腹腔 360° 撑紧如充气轮胎般护住腰椎，而不是单纯“吸肚子”。',
          detail: '在深蹲、硬拉、推举等大重量负重时，向腹部与侧腰吸足一口气并收紧腹壁（想象有人要打你肚子），屏住腹压完成最吃力的下蹲与起身粘滞点，接近站直再顺畅呼气（即瓦氏呼吸）。注意：高血压人群应避免长时间闭气，改用稳定离心吸气、向心匀速呼气。',
          inAppUsage: '「动作百科」每个动作详情均配有「呼吸节奏口诀」，练前可先浏览对应动作的呼吸提示。',
          mistakes: '误区：大重量深蹲时把肚子往里憋瘪，导致腹内压丧失、腰椎失稳闪腰。',
          related: ['hip_hinge', 'one_rm', 'compound_isolation']
        },
        {
          id: 'warmup_stretch',
          term: '动态热身与静态拉伸',
          abbr: '动态热身 / 静态拉伸',
          en: 'Dynamic Warm-up vs Static Stretching',
          category: 'technique',
          summary: '练前做「动态热身」升温激活关节，练后再做「静态拉伸」每部位保持 30 秒舒缓肌肉。',
          detail: '运动科学研究表明：练前做长时间静态拉伸会短暂降低肌肉弹性与爆发力输出；正确流程是练前 5–8 分钟做动态关节活动（如最伟大拉伸、肩袖激活、髋踝灵活）+ 渐进热身组，练后花 5–10 分钟配合慢呼气进行静态拉伸与泡沫轴松解。',
          inAppUsage: '「方案推荐」与「训练打卡」的每一天均已自动匹配对应的热身/拉伸详解标签，点击即可看 B站高赞视频并开启 30 秒震动倒计时。',
          mistakes: '误区：一进健身房就对着栏杆压腿 5 分钟，或者练完直接拎包走人导致肌肉长期僵硬。',
          related: ['warmup_working_sets', 'active_recovery', 'doms']
        },
        {
          id: 'progressive_overload',
          term: '渐进超负荷与双渐进规则',
          abbr: '渐进超负荷',
          en: 'Progressive Overload & Double Progression',
          category: 'program',
          summary: '肌肉增长的底层铁律：让身体随着时间不断面对“比上周略大一点点”的训练挑战。',
          detail: '最适合大众实操的是「双渐进规则」：例如课表要求 3 组 × 8–12 次。你用 60kg 先从 8、8、8 次练起，逐周进步到 3 组都能标准完成 12 次后，下周加重 2.5kg 到 62.5kg，次数自然回落到 8–9 次，如此循环螺旋上升。除加重外，增加次数、改善动作控制也属于渐进。',
          inAppUsage: '「方案推荐」每套方案顶部都给出了专属渐进超负荷规则；「训练打卡」自动显示「历史最佳」重量，方便你每次比上次多推 1 次或加重 1.25–2.5kg。',
          mistakes: '误区：每次都为了“加重”牺牲动作幅度与标准度，或者半年一直用同一副哑铃重复相同次数毫无变化。',
          related: ['one_rm', 'rpe', 'volume', 'split_training']
        },
        {
          id: 'split_training',
          term: '训练分化（全身 / 上下肢 / 推拉腿）',
          abbr: '训练分化',
          en: 'Training Splits (Full Body / UL / PPL)',
          category: 'program',
          summary: '按每周可练天数把全身肌群拆分到不同训练日的排课逻辑，让每个部位既练透又来得及恢复。',
          detail: '常见三大科学分化：① 全身分化（每周 3 练）：每次练遍全身，新手建立神经募集最快；② 上下肢分化 UL（每周 4 练）：2 天上肢 + 2 天下肢，兼顾频率与恢复，上班族性价比最高；③ 推拉腿分化 PPL（每周 5–6 练）：推（胸肩三头）、拉（背二头）、腿臀独立成日，适合中高阶追求更高局部容量。',
          inAppUsage: '在「方案推荐」选择你的每周可练天数与器械条件，系统会自动从 6 套经典分化方案中按匹配度排序推荐。',
          mistakes: '误区：每周只能去 3 次健身房却硬套 6 天单肌群“五分化”，导致每个肌群隔一周才刺激一次、频率过低。',
          related: ['progressive_overload', 'volume', 'active_recovery']
        },
        {
          id: 'active_recovery',
          term: '主动恢复与超量恢复',
          abbr: '主动恢复 / 超量恢复',
          en: 'Active Recovery & Supercompensation',
          category: 'program',
          summary: '肌肉不是在举铁时变大的，而是在训练后通过营养与睡眠修复并长得比之前更强（超量恢复）。',
          detail: '休息日完全躺平不如「主动恢复」：进行 7000–10000 步轻松步行、拉伸或泡沫轴放松，能促进血液循环、加快代谢废物清除、减轻酸痛，同时不影响肌糖原与中枢神经恢复。',
          inAppUsage: '「方案推荐」的休息日均标有主动恢复建议与泡沫轴指南；「今日看板」的步数与睡眠打卡可帮你守住 7.5 小时睡眠底线。',
          mistakes: '误区：觉得练得越勤越好，连续 14 天不休息，结果越练越累、力量倒退（过度训练）。',
          related: ['doms', 'warmup_stretch', 'split_training']
        },
        {
          id: 'hiit_met',
          term: 'HIIT、LISS 与 MET（代谢当量）',
          abbr: 'HIIT / LISS / MET',
          en: 'HIIT, LISS & Metabolic Equivalent',
          category: 'program',
          summary: 'HIIT 是高强度间歇有氧（省时燃脂）；LISS 是低强度稳态有氧（如爬坡快走，不掉肌易坚持）；MET 是衡量运动耗能强度的倍数单位。',
          detail: '1 MET ≈ 静坐耗能（约 1 kcal/kg/小时）。爬坡快走约 5.5 MET、慢跑约 8.0 MET、HIIT 约 9.0 MET。增肌或力量训练为主的人群，更推荐在练后或休息日安排 LISS 爬坡快走（Zone 2 心率，能说话但微喘），几乎不干扰下肢力量恢复。',
          inAppUsage: '「训练打卡」添加有氧记录时，系统已内置常见有氧的 MET 系数并自动结合你的体重换算真实消耗热量（kcal）。',
          mistakes: '误区：减脂只靠每天拼命做 HIIT 不做力量训练，导致关节压力大、饥饿感暴增且容易掉肌肉。',
          related: ['caloric_balance', 'active_recovery', 'recomp']
        },
        {
          id: 'superset_dropset',
          term: '超级组与递减组',
          abbr: '超级组 / 递减组',
          en: 'Superset & Drop Set',
          category: 'program',
          summary: '省时增效的进阶组法：超级组是连续做两个动作不休息；递减组是做到力竭后立刻减重继续做。',
          detail: '推荐新手和上班族优先用「拮抗肌超级组」（如二头弯举 + 三头下压、哑铃划船 + 卧推），A 肌群发力时 B 肌群刚好休息，能在几乎不掉重量的前提下省下 30% 时间。递减组代谢压力极大，仅建议偶尔用于最后一个孤立动作收尾。',
          inAppUsage: '赶时间时，可在「训练打卡」中交替勾选两个拮抗肌群的组次并共用一个休息计时器。',
          mistakes: '误区：把深蹲和硬拉做成超级组，或者每个动作都做递减组导致过度疲劳。',
          related: ['rest_interval', 'failure_rir', 'volume']
        },
        {
          id: 'recomp',
          term: '身体重组（Body Recomposition）',
          abbr: '身体重组',
          en: 'Body Recomposition',
          category: 'body',
          summary: '在体重变化不大的情况下，同时减少体脂、增加肌肉量，让视觉线条更紧致、腰围变细。',
          detail: '新手、体脂偏高（男 16%–25% / 女 24%–33%）或停练回归人群最容易实现身体重组。核心配方：热量维持在 TDEE 附近或极小缺口（-100~-200 kcal）+ 高蛋白（1.8–2.2 g/kg）+ 持续渐进力量训练。',
          inAppUsage: '在「参数与热量」和「方案推荐」选择「体态重组」，系统会自动给出微缺口高蛋白预算与保肌训练计划；关注「身体维度」腰围变化比单看体重更有意义。',
          mistakes: '误区：重组期看到体重秤 2 周没掉就焦虑绝食，其实腰围已经细了 2cm、肌肉正在悄悄长出来。',
          related: ['caloric_balance', 'bmr_tdee', 'progressive_overload']
        },
        {
          id: 'caloric_balance',
          term: '热量缺口与热量盈余',
          abbr: '热量缺口 / 盈余',
          en: 'Caloric Deficit & Surplus',
          category: 'body',
          summary: '吃进去的 < 消耗掉的 = 热量缺口（减脂）；吃进去的 > 消耗掉的 = 热量盈余（增肌）。',
          detail: '每减少 1kg 纯脂肪大约需要累计制造 7700 kcal 热量缺口。科学减脂建议每日缺口控制在 300–500 kcal（每周稳降体重的 0.5%–1%）；干净增肌建议每日盈余 200–300 kcal，既提供合成肌肉的原料，又避免长出过多脂肪。',
          inAppUsage: '「参数与热量」会依据你的目标自动计算每日缺口/盈余，并同步到「饮食账本」的智能饮食方案校准克重中。',
          mistakes: '误区：减脂期每天只吃 800 kcal 节食，导致基础代谢下滑、暴食反弹和肌肉大量流失。',
          related: ['bmr_tdee', 'recomp', 'carb_cycling']
        },
        {
          id: 'bmr_tdee',
          term: 'BMR（基础代谢）与 TDEE（总消耗）',
          abbr: 'BMR / TDEE',
          en: 'Basal Metabolic Rate & Total Daily Energy Expenditure',
          category: 'body',
          summary: 'BMR 是你躺着不动维持生命一天烧掉的热量；TDEE 是加上走路、上班、训练和消化食物后的全天总消耗。',
          detail: '减脂时吃得不能低于 BMR 太多，否则容易引发激素紊乱与脱发疲倦；制定饮食计划应以 TDEE 为基准去加减 200–500 kcal。日常非运动消耗（NEAT，如多走路、站立）在 TDEE 中占比往往高于健身房那 1 小时。',
          inAppUsage: '「参数与热量」支持 Mifflin-St Jeor 与 Katch-McArdle 双公式精准测算你的 BMR 与 TDEE，改完点应用即刻同步全站。',
          mistakes: '误区：把 BMR 当成每日减脂上限来吃，吃得过少导致训练没力气、平台期提前到来。',
          related: ['caloric_balance', 'recomp', 'hiit_met']
        },
        {
          id: 'carb_cycling',
          term: '碳水循环（Carb Cycling）',
          abbr: '碳水循环',
          en: 'Carbohydrate Cycling',
          category: 'body',
          summary: '在总热量可控的前提下，训练日多吃碳水供能、休息日减少碳水促燃脂的饮食进阶策略。',
          detail: '保持全周蛋白质稳定，将碳水集中分配到高强度力量训练日（尤其是练腿日/背部日）前后，既能提升训练泵感与力量输出，又能在休息日通过低碳水稳定血糖与胰岛素水平，帮助突破减脂平台期。',
          inAppUsage: '在「参数与热量」勾选「启用训练日高碳 / 休息日低碳循环」，「饮食账本」会自动区分训练日与休息日配额并重新校准推荐食谱克重。',
          mistakes: '误区：在低碳日把主食清零（0 碳水）导致头晕情绪差，或在没有算清周总热量的情况下高碳日胡吃海喝。',
          related: ['caloric_balance', 'bmr_tdee', 'recomp']
        },
        {
          id: 'doms',
          term: 'DOMS（延迟性肌肉酸痛）',
          abbr: 'DOMS 肌肉酸痛',
          en: 'Delayed Onset Muscle Soreness',
          category: 'body',
          summary: '练完 24–72 小时后出现的肌肉酸胀感，源于肌纤维微损伤与修复反应，并非“乳酸堆积”。',
          detail: '乳酸在运动结束 1–2 小时内就会代谢清除；DOMS 多发生在尝试新动作、加大离心控制或停练复训后。重要结论：有没有酸痛≠训练有没有效果，随着身体适应，不酸痛依然可以持续增肌涨力量！',
          inAppUsage: '若出现明显 DOMS，可在「动作百科」打开练后拉伸与泡沫轴放松详解，配合充足蛋白质与睡眠加速缓解。',
          mistakes: '误区：每次训练非要练到第二天抬不起手才觉得有效，或酸痛剧烈时硬顶着继续高强度猛练同一肌群。',
          related: ['eccentric_concentric', 'active_recovery', 'warmup_stretch']
        },
        {
          id: 'mind_muscle',
          term: '神经募集与念动一致',
          abbr: '念动一致',
          en: 'Mind-Muscle Connection',
          category: 'body',
          summary: '训练时把注意力专注在目标肌群的收缩与拉长上，让大脑更高效地“叫醒”对应肌纤维参与发力。',
          detail: '肌电图研究显示，在中等重量（60%–75% 1RM）的孤立与上肢训练中，有意识感受目标肌肉发力（如划船时想象“用手肘往后顶”而非手掌拉）可显著提高目标肌群激活度。但在大重量冲击极限时，专注动作流畅与爆发力更有效。',
          inAppUsage: '在「动作百科」看动作分步详解与常见避坑时，重点记住“哪块肌肉主导启动、避免哪些部位代偿”。',
          mistakes: '误区：大重量深蹲时只顾着想臀部发力而忘记核心紧绷与轨迹平衡，反而降低整体安全性。',
          related: ['scapular_retraction', 'peak_contraction', 'eccentric_concentric']
        }
      ];

      const GLOSSARY_MAP = Object.create(null);
      FITNESS_GLOSSARY.forEach(function (g) {
        GLOSSARY_MAP[g.id] = g;
      });


  g.FitCraftData = Object.assign(g.FitCraftData || {}, {
    MUSCLE_LABELS: MUSCLE_LABELS,
    EQUIP_LABELS: EQUIP_LABELS,
    DIFF_LABELS: DIFF_LABELS,
    EXERCISES: EXERCISES,
    ALLOW_INLINE_YT_EMBED: ALLOW_INLINE_YT_EMBED,
    ALLOW_INLINE_BILI_EMBED: ALLOW_INLINE_BILI_EMBED,
    EXERCISE_VIDEOS: EXERCISE_VIDEOS,
    EXERCISE_MAP: EXERCISE_MAP,
    GLOSSARY_CAT_LABELS: GLOSSARY_CAT_LABELS,
    FITNESS_GLOSSARY: FITNESS_GLOSSARY,
    GLOSSARY_MAP: GLOSSARY_MAP
  });
})(window);
