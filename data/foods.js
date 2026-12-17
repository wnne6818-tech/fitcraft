(function (g) {
  'use strict';

      // =========================================================
      // 5. Chinese Fitness Food Database (62 Foods) + 3 Meal Templates
      // =========================================================
      const FOOD_CATEGORIES = {
        all: '全部食材',
        protein: '优质蛋白',
        carb: '主食碳水',
        veg: '蔬菜菌菇',
        fruit: '水果',
        fat: '健康脂肪',
        dairy: '乳品饮品',
        takeout: '家常菜与外食',
        snack: '零食快餐'
      };

      const FOODS = [
        // 优质蛋白 (16)
        { id: 'chicken_breast', name: '水煮/煎鸡胸肉（去皮熟重）', aliases: ['鸡胸肉', '鸡胸', '鸡肉'], category: 'protein', kcal: 133, p: 24.6, c: 1.0, f: 3.2, portions: [{ label: '1小块 100g', grams: 100 }, { label: '1整块 180g', grams: 180 }] },
        { id: 'chicken_thigh', name: '去皮鸡腿肉（熟）', aliases: ['鸡腿肉', '鸡腿', '琵琶腿'], category: 'protein', kcal: 168, p: 22.0, c: 0.5, f: 8.2, portions: [{ label: '1份 120g', grams: 120 }, { label: '2只腿肉 200g', grams: 200 }] },
        { id: 'beef_shank', name: '酱牛肉 / 卤牛腱子', aliases: ['酱牛肉', '牛腱子', '卤牛肉'], category: 'protein', kcal: 145, p: 26.0, c: 1.5, f: 3.8, portions: [{ label: '1份 100g', grams: 100 }, { label: '半斤 250g', grams: 250 }] },
        { id: 'beef_lean', name: '瘦牛肉 / 煎牛排（眼肉瘦）', aliases: ['牛排', '牛肉', '瘦牛肉', '西冷'], category: 'protein', kcal: 158, p: 24.0, c: 0.5, f: 6.5, portions: [{ label: '1块 150g', grams: 150 }, { label: '1块 200g', grams: 200 }] },
        { id: 'pork_tenderloin', name: '猪里脊肉（瘦）', aliases: ['猪里脊', '瘦猪肉', '里脊肉'], category: 'protein', kcal: 143, p: 21.0, c: 0.5, f: 6.0, portions: [{ label: '1份 100g', grams: 100 }, { label: '1份 150g', grams: 150 }] },
        { id: 'shrimp_peeled', name: '白灼大虾仁（去壳）', aliases: ['虾仁', '大虾', '基围虾', '白灼虾'], category: 'protein', kcal: 93, p: 19.5, c: 0.8, f: 1.1, portions: [{ label: '8只 100g', grams: 100 }, { label: '1盘 180g', grams: 180 }] },
        { id: 'salmon', name: '香煎三文鱼', aliases: ['三文鱼', '鲑鱼'], category: 'protein', kcal: 208, p: 20.4, c: 0.0, f: 13.4, portions: [{ label: '1块 120g', grams: 120 }, { label: '1块 180g', grams: 180 }] },
        { id: 'basa_fish', name: '清蒸巴沙鱼 / 龙利鱼柳', aliases: ['巴沙鱼', '龙利鱼', '鱼柳'], category: 'protein', kcal: 88, p: 16.5, c: 0.5, f: 2.0, portions: [{ label: '1片 150g', grams: 150 }, { label: '1大份 220g', grams: 220 }] },
        { id: 'cod_fish', name: '清蒸鳕鱼 / 鲈鱼肉', aliases: ['鳕鱼', '清蒸鲈鱼', '鲈鱼'], category: 'protein', kcal: 105, p: 18.8, c: 0.5, f: 2.8, portions: [{ label: '1份 150g', grams: 150 }] },
        { id: 'boiled_egg', name: '水煮全蛋（去壳）', aliases: ['鸡蛋', '水煮蛋', '鸡子'], category: 'protein', kcal: 144, p: 12.8, c: 1.1, f: 9.8, portions: [{ label: '1个 55g', grams: 55 }, { label: '2个 110g', grams: 110 }] },
        { id: 'egg_white', name: '纯蛋白（水煮鸡蛋白）', aliases: ['鸡蛋白', '蛋清', '蛋白'], category: 'protein', kcal: 52, p: 11.0, c: 0.7, f: 0.2, portions: [{ label: '2个蛋白 70g', grams: 70 }, { label: '4个蛋白 140g', grams: 140 }] },
        { id: 'soft_tofu', name: '嫩豆腐 / 北豆腐', aliases: ['豆腐', '老豆腐', '水豆腐'], category: 'protein', kcal: 82, p: 8.5, c: 2.2, f: 4.2, portions: [{ label: '半盒 150g', grams: 150 }, { label: '1整盒 300g', grams: 300 }] },
        { id: 'dried_tofu', name: '五香豆腐干 / 豆皮', aliases: ['豆腐干', '豆干', '香干'], category: 'protein', kcal: 185, p: 18.2, c: 6.5, f: 9.5, portions: [{ label: '2片 60g', grams: 60 }, { label: '1包 100g', grams: 100 }] },
        { id: 'whey_protein', name: '乳清蛋白粉', aliases: ['蛋白粉', '乳清'], category: 'protein', kcal: 390, p: 78.0, c: 7.5, f: 5.0, portions: [{ label: '1勺 30g', grams: 30 }, { label: '1.5勺 45g', grams: 45 }] },
        { id: 'edamame', name: '盐水毛豆仁', aliases: ['毛豆', '毛豆仁'], category: 'protein', kcal: 122, p: 11.9, c: 8.9, f: 5.2, portions: [{ label: '1小碗 100g', grams: 100 }] },
        { id: 'tuna_water', name: '水浸金枪鱼罐头（沥水）', aliases: ['金枪鱼', '吞拿鱼'], category: 'protein', kcal: 116, p: 25.5, c: 0.0, f: 1.0, portions: [{ label: '1罐 120g', grams: 120 }] },

        // 优质碳水 (14 - 3 fruits moved to fruit category below)
        { id: 'white_rice', name: '蒸白米饭（熟）', aliases: ['米饭', '大米饭', '白米饭'], category: 'carb', kcal: 116, p: 2.6, c: 25.6, f: 0.3, portions: [{ label: '半碗 100g', grams: 100 }, { label: '标准1碗 150g', grams: 150 }, { label: '大碗 220g', grams: 220 }] },
        { id: 'brown_rice', name: '糙米杂粮饭（熟）', aliases: ['糙米饭', '杂粮饭', '粗粮饭'], category: 'carb', kcal: 112, p: 3.1, c: 23.0, f: 0.9, portions: [{ label: '1小碗 120g', grams: 120 }, { label: '1碗 160g', grams: 160 }] },
        { id: 'oatmeal_dry', name: '纯燕麦片（生重）', aliases: ['燕麦', '麦片', '即食燕麦'], category: 'carb', kcal: 377, p: 13.5, c: 64.0, f: 6.8, portions: [{ label: '1小份 40g', grams: 40 }, { label: '1大份 60g', grams: 60 }] },
        { id: 'sweet_potato', name: '蒸红薯 / 紫薯（熟去皮）', aliases: ['红薯', '地瓜', '番薯', '紫薯'], category: 'carb', kcal: 86, p: 1.6, c: 20.1, f: 0.1, portions: [{ label: '1小根 150g', grams: 150 }, { label: '1大个 250g', grams: 250 }] },
        { id: 'corn_cob', name: '甜玉米（可食部熟）', aliases: ['玉米', '煮玉米', '棒子'], category: 'carb', kcal: 112, p: 4.0, c: 22.8, f: 1.2, portions: [{ label: '1根约 180g', grams: 180 }] },
        { id: 'whole_wheat_bread', name: '全麦吐司面包', aliases: ['吐司', '全麦面包', '切片面包', '白吐司'], category: 'carb', kcal: 248, p: 9.2, c: 45.0, f: 3.2, portions: [{ label: '1片 38g', grams: 38 }, { label: '2片 76g', grams: 76 }] },
        { id: 'soba_noodles', name: '荞麦面（熟重）', aliases: ['荞麦面', '杂粮面'], category: 'carb', kcal: 99, p: 4.9, c: 21.4, f: 0.2, portions: [{ label: '1碗 180g', grams: 180 }, { label: '1大碗 250g', grams: 250 }] },
        { id: 'steamed_bun', name: '全麦馒头 / 普通馒头', aliases: ['馒头', '白馒头', '花卷'], category: 'carb', kcal: 223, p: 7.4, c: 46.5, f: 1.1, portions: [{ label: '1个 80g', grams: 80 }, { label: '1大个 120g', grams: 120 }] },
        { id: 'potato_steamed', name: '蒸土豆 / 土豆泥（无油）', aliases: ['土豆', '马铃薯', '洋芋'], category: 'carb', kcal: 81, p: 2.0, c: 17.8, f: 0.2, portions: [{ label: '1个 150g', grams: 150 }] },
        { id: 'yam', name: '铁棍山药（熟）', aliases: ['山药', '淮山'], category: 'carb', kcal: 62, p: 1.9, c: 13.5, f: 0.2, portions: [{ label: '1段 150g', grams: 150 }] },
        { id: 'banana', name: '香蕉（去皮果肉）', aliases: ['香蕉'], category: 'fruit', kcal: 89, p: 1.1, c: 22.8, f: 0.3, portions: [{ label: '1根 100g', grams: 100 }, { label: '1大根 130g', grams: 130 }] },
        { id: 'apple', name: '苹果', aliases: ['红富士', '平安果'], category: 'fruit', kcal: 52, p: 0.3, c: 13.8, f: 0.2, portions: [{ label: '1个中等 180g', grams: 180 }] },
        { id: 'blueberry', name: '蓝莓', aliases: ['蓝莓果'], category: 'fruit', kcal: 57, p: 0.7, c: 14.5, f: 0.3, portions: [{ label: '1小盒 100g', grams: 100 }] },
        { id: 'rice_porridge', name: '小米粥 / 大米粥', aliases: ['稀饭', '白粥', '小米粥', '粥'], category: 'carb', kcal: 46, p: 1.1, c: 10.0, f: 0.2, portions: [{ label: '1碗 250g', grams: 250 }] },

        // 健康脂肪 (7)
        { id: 'olive_oil', name: '特级初榨橄榄油 / 炒菜油', aliases: ['食用油', '花生油', '菜籽油', '橄榄油'], category: 'fat', kcal: 884, p: 0.0, c: 0.0, f: 100.0, portions: [{ label: '1茶匙 5g', grams: 5 }, { label: '1汤匙 10g', grams: 10 }] },
        { id: 'avocado', name: '牛油果（去核去皮）', aliases: ['鳄梨', '牛油果'], category: 'fat', kcal: 160, p: 2.0, c: 8.5, f: 14.7, portions: [{ label: '半个 70g', grams: 70 }, { label: '1个 140g', grams: 140 }] },
        { id: 'almonds', name: '原味巴旦木 / 杏仁', aliases: ['巴旦木', '杏仁', '大杏仁'], category: 'fat', kcal: 579, p: 21.2, c: 21.6, f: 49.9, portions: [{ label: '10颗 15g', grams: 15 }, { label: '1小把 25g', grams: 25 }] },
        { id: 'walnuts', name: '原味核桃仁', aliases: ['核桃'], category: 'fat', kcal: 654, p: 15.2, c: 13.7, f: 65.2, portions: [{ label: '2颗 15g', grams: 15 }, { label: '1小份 25g', grams: 25 }] },
        { id: 'peanut_butter', name: '无糖纯花生酱', aliases: ['花生酱'], category: 'fat', kcal: 588, p: 25.0, c: 20.0, f: 50.0, portions: [{ label: '1勺 15g', grams: 15 }] },
        { id: 'chia_seeds', name: '奇亚籽 / 亚麻籽', aliases: ['奇亚籽', '亚麻籽'], category: 'fat', kcal: 486, p: 16.5, c: 42.1, f: 30.7, portions: [{ label: '1勺 10g', grams: 10 }] },
        { id: 'mixed_nuts', name: '每日坚果（无果干纯坚果）', aliases: ['坚果', '综合坚果'], category: 'fat', kcal: 610, p: 18.0, c: 16.0, f: 54.0, portions: [{ label: '1小包 25g', grams: 25 }] },

        // 蔬菜菌菇 (10)
        { id: 'broccoli', name: '白灼西兰花', aliases: ['西兰花', '绿花椰'], category: 'veg', kcal: 34, p: 2.8, c: 6.6, f: 0.4, portions: [{ label: '1份 150g', grams: 150 }, { label: '1大盘 250g', grams: 250 }] },
        { id: 'spinach', name: '清烫菠菜 / 小油菜', aliases: ['菠菜', '油菜', '上海青'], category: 'veg', kcal: 23, p: 2.9, c: 3.6, f: 0.4, portions: [{ label: '1盘 200g', grams: 200 }] },
        { id: 'lettuce_salad', name: '罗马生菜 / 混合蔬菜沙拉菜', aliases: ['生菜', '蔬菜沙拉', '油麦菜'], category: 'veg', kcal: 17, p: 1.3, c: 3.3, f: 0.2, portions: [{ label: '1盒 150g', grams: 150 }] },
        { id: 'cucumber', name: '黄瓜', aliases: ['青瓜', '水果黄瓜'], category: 'veg', kcal: 16, p: 0.7, c: 3.6, f: 0.1, portions: [{ label: '1根 150g', grams: 150 }] },
        { id: 'cherry_tomato', name: '圣女果 / 番茄', aliases: ['西红柿', '小番茄', '番茄'], category: 'veg', kcal: 22, p: 0.9, c: 4.8, f: 0.2, portions: [{ label: '1份 150g', grams: 150 }] },
        { id: 'asparagus', name: '白灼芦笋', aliases: ['芦笋'], category: 'veg', kcal: 22, p: 2.4, c: 4.1, f: 0.2, portions: [{ label: '1份 150g', grams: 150 }] },
        { id: 'shiitake', name: '香菇 / 口蘑', aliases: ['蘑菇', '口蘑', '香菇'], category: 'veg', kcal: 26, p: 2.4, c: 5.2, f: 0.3, portions: [{ label: '1份 120g', grams: 120 }] },
        { id: 'enoki', name: '金针菇 / 杏鲍菇', aliases: ['金针菇', '杏鲍菇'], category: 'veg', kcal: 35, p: 2.5, c: 7.0, f: 0.3, portions: [{ label: '1把 120g', grams: 120 }] },
        { id: 'baby_bokchoy', name: '娃娃菜 / 大白菜（水煮）', aliases: ['白菜', '娃娃菜', '小白菜'], category: 'veg', kcal: 18, p: 1.5, c: 3.2, f: 0.2, portions: [{ label: '1盘 200g', grams: 200 }] },
        { id: 'kelp', name: '凉拌海带丝（少油）', aliases: ['海带', '海带丝'], category: 'veg', kcal: 28, p: 1.2, c: 4.8, f: 0.6, portions: [{ label: '1小碟 100g', grams: 100 }] },

        // 乳品饮品 (6)
        { id: 'skim_milk', name: '脱脂纯牛奶', aliases: ['牛奶', '脱脂奶'], category: 'dairy', kcal: 35, p: 3.4, c: 4.9, f: 0.2, portions: [{ label: '1盒 250ml', grams: 250 }] },
        { id: 'whole_milk', name: '全脂纯牛奶', aliases: ['纯牛奶', '鲜牛奶', '牛奶'], category: 'dairy', kcal: 62, p: 3.2, c: 4.8, f: 3.5, portions: [{ label: '1盒 250ml', grams: 250 }] },
        { id: 'greek_yogurt', name: '无糖希腊酸奶（高蛋白）', aliases: ['无糖酸奶', '希腊酸奶'], category: 'dairy', kcal: 78, p: 9.2, c: 4.2, f: 2.6, portions: [{ label: '1杯 100g', grams: 100 }, { label: '1碗 150g', grams: 150 }] },
        { id: 'soy_milk', name: '无糖纯豆浆', aliases: ['豆浆', '黑豆浆'], category: 'dairy', kcal: 31, p: 3.0, c: 1.8, f: 1.3, portions: [{ label: '1杯 300ml', grams: 300 }] },
        { id: 'iced_americano', name: '冰美式黑咖啡（无糖无奶）', aliases: ['美式咖啡', '黑咖啡', '冰美式'], category: 'dairy', kcal: 2, p: 0.1, c: 0.3, f: 0.0, portions: [{ label: '大杯 350ml', grams: 350 }] },
        { id: 'latte_unsweetened', name: '无糖冰拿铁（脱脂/正常）', aliases: ['拿铁', '瑞幸拿铁', '冰拿铁'], category: 'dairy', kcal: 42, p: 2.6, c: 4.0, f: 1.8, portions: [{ label: '中杯 350ml', grams: 350 }] },

        // 常见外食外卖 (9)
        { id: 'shaxian_chicken_rice', name: '沙县去皮鸡腿饭（标准少汁）', aliases: ['沙县鸡腿饭', '鸡腿饭'], category: 'takeout', kcal: 158, p: 9.5, c: 21.0, f: 4.0, portions: [{ label: '1盒约 450g', grams: 450 }] },
        { id: 'salad_chicken_bowl', name: '轻食鸡胸肉荞麦面能量碗', aliases: ['轻食沙拉', '减脂餐', 'poke碗', '荞麦面沙拉'], category: 'takeout', kcal: 118, p: 9.0, c: 14.5, f: 2.6, portions: [{ label: '1碗 420g', grams: 420 }] },
        { id: 'beef_noodle_clear', name: '清汤牛肉面（带汤少油）', aliases: ['牛肉面'], category: 'takeout', kcal: 96, p: 5.2, c: 13.8, f: 2.2, portions: [{ label: '1碗 550g', grams: 550 }] },
        { id: 'malatang_clean', name: '清汤麻辣烫（瘦肉丸+时蔬+菌菇）', aliases: ['麻辣烫', '杨国福', '张亮'], category: 'takeout', kcal: 74, p: 6.2, c: 7.0, f: 2.2, portions: [{ label: '1份 500g', grams: 500 }] },
        { id: 'subway_chicken_sub', name: '6寸照烧/嫩烤鸡肉全麦三明治', aliases: ['赛百味', '三明治', '全麦三明治'], category: 'takeout', kcal: 165, p: 11.0, c: 22.0, f: 3.5, portions: [{ label: '1个约 220g', grams: 220 }] },
        { id: 'stir_fry_tomato_egg', name: '家常番茄炒蛋（少油版）', aliases: ['番茄炒蛋', '西红柿炒鸡蛋', '西红柿炒蛋'], category: 'takeout', kcal: 98, p: 5.6, c: 4.8, f: 6.2, portions: [{ label: '1盘约 220g', grams: 220 }] },
        { id: 'steamed_meat_bao', name: '鲜肉大包（外卖早餐）', aliases: ['肉包子', '鲜肉包', '大肉包', '包子'], category: 'takeout', kcal: 235, p: 8.0, c: 34.0, f: 7.5, portions: [{ label: '1个 100g', grams: 100 }, { label: '2个 200g', grams: 200 }] },
        { id: 'milk_tea_half_sugar', name: '轻乳茶/奶茶（三分糖不加料）', aliases: ['奶茶', '霸王茶姬', '喜茶', '轻乳茶'], category: 'dairy', kcal: 56, p: 1.2, c: 8.5, f: 1.8, portions: [{ label: '中杯 450ml', grams: 450 }] },
        { id: 'dumplings_pork_veg', name: '水饺（猪肉白菜/三鲜）', aliases: ['饺子', '水饺'], category: 'takeout', kcal: 195, p: 8.5, c: 24.0, f: 7.2, portions: [{ label: '10个 200g', grams: 200 }, { label: '15个 300g', grams: 300 }] },

        // 卫健委食养指南地区食谱专属扩展食材 (24)
        { id: 'grass_carp', name: '清炖/清蒸草鱼块（去刺净肉）', aliases: ['草鱼', '清蒸鱼'], category: 'protein', kcal: 113, p: 16.6, c: 0.0, f: 5.2, portions: [{ label: '1份 120g', grams: 120 }, { label: '1份 180g', grams: 180 }] },
        { id: 'crucian_carp', name: '鲫鱼豆腐汤（可食鱼肉）', aliases: ['鲫鱼汤', '鱼汤'], category: 'protein', kcal: 108, p: 17.1, c: 3.8, f: 2.7, portions: [{ label: '1份 120g', grams: 120 }, { label: '1碗汤肉 180g', grams: 180 }] },
        { id: 'lamb_lean', name: '清汤瘦羊肉片（剔除肥油）', aliases: ['羊肉', '羊肉片'], category: 'protein', kcal: 118, p: 20.5, c: 0.0, f: 3.9, portions: [{ label: '1份 100g', grams: 100 }, { label: '1份 150g', grams: 150 }] },
        { id: 'steamed_egg_custard', name: '水蒸蛋羹（少油少盐）', aliases: ['鸡蛋羹', '蒸蛋'], category: 'protein', kcal: 66, p: 6.0, c: 1.2, f: 4.2, portions: [{ label: '1小碗 180g', grams: 180 }] },
        { id: 'dried_shrimp', name: '淡干虾皮 / 海米', aliases: ['虾皮', '海米'], category: 'protein', kcal: 153, p: 30.7, c: 0.0, f: 2.2, portions: [{ label: '1小勺 10g', grams: 10 }, { label: '20g', grams: 20 }] },
        { id: 'tofu_skin', name: '东北干豆腐 / 千张丝', aliases: ['千张', '干豆腐', '百叶'], category: 'protein', kcal: 244, p: 24.5, c: 6.4, f: 13.5, portions: [{ label: '1份 60g', grams: 60 }, { label: '1盘 100g', grams: 100 }] },
        { id: 'two_grain_rice', name: '二米饭 / 杂豆杂粮饭（熟）', aliases: ['二米饭'], category: 'carb', kcal: 114, p: 3.2, c: 24.0, f: 0.6, portions: [{ label: '1小碗 120g', grams: 120 }, { label: '1碗 160g', grams: 160 }] },
        { id: 'multigrain_pancake', name: '东北杂粮煎饼（薄脆免刷酱）', aliases: ['杂粮煎饼'], category: 'carb', kcal: 242, p: 7.8, c: 48.0, f: 2.0, portions: [{ label: '1张 90g', grams: 90 }, { label: '1份 120g', grams: 120 }] },
        { id: 'corn_bun', name: '玉米面窝头 / 杂粮花卷', aliases: ['窝窝头', '玉米饼'], category: 'carb', kcal: 218, p: 6.5, c: 45.5, f: 1.2, portions: [{ label: '1个 75g', grams: 75 }, { label: '1大个 110g', grams: 110 }] },
        { id: 'taro_steamed', name: '蒸芋头（去皮）', aliases: ['芋头', '荔浦芋头'], category: 'carb', kcal: 79, p: 2.2, c: 17.5, f: 0.2, portions: [{ label: '1份 140g', grams: 140 }, { label: '200g', grams: 200 }] },
        { id: 'multigrain_porridge', name: '红薯山药 / 赤小豆杂粮粥', aliases: ['八宝粥', '杂粮粥'], category: 'carb', kcal: 52, p: 1.5, c: 11.2, f: 0.2, portions: [{ label: '1碗 250g', grams: 250 }, { label: '1大碗 300g', grams: 300 }] },
        { id: 'pear', name: '鸭梨 / 雪梨（去核）', aliases: ['梨', '雪梨', '皇冠梨'], category: 'fruit', kcal: 44, p: 0.4, c: 11.5, f: 0.1, portions: [{ label: '1个 200g', grams: 200 }] },
        { id: 'orange_citrus', name: '橙子 / 沃柑 / 橘子', aliases: ['橙子', '橘子', '沙糖桔', '沃柑'], category: 'fruit', kcal: 47, p: 0.8, c: 11.8, f: 0.2, portions: [{ label: '1个 180g', grams: 180 }] },
        { id: 'kiwi_fruit', name: '猕猴桃 / 草莓', aliases: ['猕猴桃', '奇异果'], category: 'fruit', kcal: 56, p: 0.9, c: 13.5, f: 0.5, portions: [{ label: '2个/1盒 150g', grams: 150 }] },
        { id: 'whole_wheat_noodles', name: '全麦挂面 / 杂粮面（熟重）', aliases: ['面条', '全麦面'], category: 'carb', kcal: 110, p: 4.5, c: 22.0, f: 0.5, portions: [{ label: '1小碗 160g', grams: 160 }, { label: '1大碗 240g', grams: 240 }] },
        { id: 'cashews', name: '原味烤腰果', aliases: ['腰果'], category: 'fat', kcal: 553, p: 18.2, c: 30.2, f: 43.8, portions: [{ label: '8颗 10g', grams: 10 }, { label: '1小把 20g', grams: 20 }] },
        { id: 'white_radish', name: '白萝卜（炖煮/入汤）', aliases: ['萝卜', '白萝卜'], category: 'veg', kcal: 16, p: 0.7, c: 3.4, f: 0.1, portions: [{ label: '1份 150g', grams: 150 }] },
        { id: 'wood_ear', name: '水发黑木耳（凉拌/清炒）', aliases: ['木耳', '黑木耳'], category: 'veg', kcal: 27, p: 1.5, c: 6.0, f: 0.2, portions: [{ label: '1小盘 100g', grams: 100 }] },
        { id: 'celery_green', name: '清炒西芹 / 芹菜', aliases: ['芹菜', '西芹'], category: 'veg', kcal: 14, p: 0.7, c: 3.0, f: 0.1, portions: [{ label: '1盘 180g', grams: 180 }] },
        { id: 'winter_melon', name: '清炖冬瓜', aliases: ['冬瓜'], category: 'veg', kcal: 12, p: 0.4, c: 2.6, f: 0.2, portions: [{ label: '1份 200g', grams: 200 }] },
        { id: 'celtuce_carrot', name: '莴笋丝 / 胡萝卜丝（凉拌清炒）', aliases: ['莴笋', '胡萝卜'], category: 'veg', kcal: 24, p: 0.9, c: 4.8, f: 0.2, portions: [{ label: '1盘 180g', grams: 180 }] },
        { id: 'choy_sum', name: '白灼广东菜心 / 油麦菜', aliases: ['菜心', '青菜', '油麦菜'], category: 'veg', kcal: 18, p: 1.7, c: 2.8, f: 0.3, portions: [{ label: '1盘 200g', grams: 200 }] },
        { id: 'lowfat_milk', name: '低脂纯牛奶', aliases: ['低脂奶', '高钙低脂奶'], category: 'dairy', kcal: 46, p: 3.3, c: 4.9, f: 1.5, portions: [{ label: '1盒 250ml', grams: 250 }] },
        { id: 'shrimp_wonton', name: '清汤冬菜虾仁小馄饨', aliases: ['馄饨', '云吞', '抄手'], category: 'takeout', kcal: 142, p: 8.2, c: 18.5, f: 3.8, portions: [{ label: '1碗约 200g', grams: 200 }] },

        // 日常中式早餐与主食扩展 (19)
        { id: 'fried_dough_stick', name: '油条（早餐油炸面食）', aliases: ['大油条', '果子'], category: 'carb', kcal: 388, p: 6.9, c: 51.0, f: 17.6, portions: [{ label: '1根约 65g', grams: 65 }, { label: '2根 130g', grams: 130 }] },
        { id: 'tofu_pudding', name: '豆腐脑（含少量卤汁/甜豆腐花）', aliases: ['豆花', '甜豆花', '咸豆腐脑'], category: 'protein', kcal: 36, p: 2.8, c: 3.2, f: 1.2, portions: [{ label: '1碗 250g', grams: 250 }] },
        { id: 'veg_steamed_bun', name: '香菇青菜包 / 素菜包', aliases: ['菜包', '素包子'], category: 'carb', kcal: 192, p: 6.2, c: 34.5, f: 3.2, portions: [{ label: '1个 90g', grams: 90 }, { label: '2个 180g', grams: 180 }] },
        { id: 'xiaolongbao', name: '鲜肉小笼包 / 灌汤包', aliases: ['小笼包', '灌汤包'], category: 'takeout', kcal: 245, p: 8.2, c: 28.5, f: 10.8, portions: [{ label: '1笼6个 180g', grams: 180 }] },
        { id: 'pan_fried_bun', name: '生煎包 / 水煎包', aliases: ['生煎', '水煎包'], category: 'takeout', kcal: 268, p: 8.0, c: 32.0, f: 12.0, portions: [{ label: '4个 160g', grams: 160 }] },
        { id: 'shaomai', name: '糯米烧麦 / 猪肉烧麦', aliases: ['烧麦', '纸皮烧麦'], category: 'carb', kcal: 215, p: 6.5, c: 34.0, f: 5.8, portions: [{ label: '3个 150g', grams: 150 }] },
        { id: 'jianbing_guozi', name: '煎饼果子（鸡蛋+薄脆+甜面酱）', aliases: ['煎饼', '山东杂粮煎饼果子'], category: 'takeout', kcal: 255, p: 7.5, c: 35.0, f: 9.2, portions: [{ label: '1套约 240g', grams: 240 }] },
        { id: 'hand_grabbed_pancake', name: '手抓饼（加鸡蛋/原味）', aliases: ['手抓饼', '葱油饼'], category: 'takeout', kcal: 306, p: 7.8, c: 36.5, f: 14.2, portions: [{ label: '1张约 140g', grams: 140 }] },
        { id: 'egg_pancake_wrap', name: '鸡蛋灌饼（加里脊/生菜）', aliases: ['灌饼'], category: 'takeout', kcal: 238, p: 9.5, c: 28.0, f: 9.8, portions: [{ label: '1份约 220g', grams: 220 }] },
        { id: 'roujiamo', name: '潼关/腊汁肉夹馍（白吉馍夹瘦肥肉）', aliases: ['肉夹馍', '潼关肉夹馍'], category: 'takeout', kcal: 256, p: 11.5, c: 28.0, f: 10.8, portions: [{ label: '1个约 180g', grams: 180 }] },
        { id: 'egg_fried_rice', name: '家常蛋炒饭 / 扬州炒饭', aliases: ['蛋炒饭', '炒饭', '扬州炒饭'], category: 'takeout', kcal: 174, p: 4.5, c: 26.5, f: 5.5, portions: [{ label: '1份 300g', grams: 300 }] },
        { id: 'stir_fried_noodles', name: '肉丝炒面 / 干炒牛河', aliases: ['炒面', '炒河粉', '炒米粉', '炒粉'], category: 'takeout', kcal: 185, p: 6.2, c: 24.5, f: 6.8, portions: [{ label: '1份 320g', grams: 320 }] },
        { id: 'hot_dry_noodles', name: '武汉热干面（芝麻酱拌面）', aliases: ['热干面', '麻酱面'], category: 'takeout', kcal: 192, p: 6.5, c: 29.0, f: 5.6, portions: [{ label: '1碗 260g', grams: 260 }] },
        { id: 'zhajiangmian', name: '老北京炸酱面（带酱菜）', aliases: ['炸酱面'], category: 'takeout', kcal: 168, p: 6.4, c: 24.5, f: 4.8, portions: [{ label: '1碗 350g', grams: 350 }] },
        { id: 'plain_noodle_soup', name: '阳春面 / 清汤挂面（少油青菜）', aliases: ['阳春面', '清汤面', '煮面条', '挂面'], category: 'carb', kcal: 88, p: 3.1, c: 17.5, f: 0.6, portions: [{ label: '1碗带汤 450g', grams: 450 }] },
        { id: 'liangpi', name: '陕西凉皮 / 麻酱米皮', aliases: ['凉皮', '擀面皮', '米皮'], category: 'takeout', kcal: 126, p: 3.4, c: 21.5, f: 2.8, portions: [{ label: '1份 300g', grams: 300 }] },
        { id: 'rice_noodle_roll', name: '广东鸡蛋肠粉 / 瘦肉肠粉', aliases: ['肠粉', '鸡蛋肠粉'], category: 'takeout', kcal: 108, p: 4.5, c: 17.8, f: 2.0, portions: [{ label: '1份 250g', grams: 250 }] },
        { id: 'roasted_sweet_potato', name: '烤红薯 / 烤蜜薯（街头熟）', aliases: ['烤地瓜', '烤蜜薯'], category: 'carb', kcal: 102, p: 1.8, c: 23.6, f: 0.2, portions: [{ label: '1个 220g', grams: 220 }] },
        { id: 'purple_rice_ball', name: '血糯米/紫米饭团（肉松+油条碎）', aliases: ['饭团', '紫米饭团', '粢饭团'], category: 'takeout', kcal: 218, p: 5.2, c: 34.5, f: 6.4, portions: [{ label: '1个 200g', grams: 200 }] },

        // 常见中式家常菜与外卖快餐菜 (25)
        { id: 'kung_pao_chicken', name: '宫保鸡丁（家常外卖）', aliases: ['宫保鸡丁', '宫爆鸡丁'], category: 'takeout', kcal: 166, p: 12.5, c: 8.5, f: 9.2, portions: [{ label: '1份 220g', grams: 220 }] },
        { id: 'yuxiang_pork', name: '鱼香肉丝（经典下饭菜）', aliases: ['鱼香肉丝'], category: 'takeout', kcal: 172, p: 9.2, c: 10.5, f: 10.5, portions: [{ label: '1盘 250g', grams: 250 }] },
        { id: 'braised_pork_belly', name: '红烧肉（五花肉家常）', aliases: ['红烧肉', '把子肉'], category: 'takeout', kcal: 345, p: 10.5, c: 6.5, f: 31.0, portions: [{ label: '1小份 120g', grams: 120 }, { label: '1碗 200g', grams: 200 }] },
        { id: 'braised_pork_ribs', name: '红烧排骨 / 糖醋排骨（去骨可食）', aliases: ['红烧排骨', '糖醋排骨', '排骨'], category: 'takeout', kcal: 268, p: 16.5, c: 8.5, f: 18.8, portions: [{ label: '1份净肉 150g', grams: 150 }] },
        { id: 'sweet_sour_pork', name: '锅包肉 / 糖醋里脊（裹糊炸制）', aliases: ['锅包肉', '糖醋里脊'], category: 'takeout', kcal: 296, p: 11.8, c: 26.5, f: 16.0, portions: [{ label: '1份 200g', grams: 200 }] },
        { id: 'shredded_pork_pepper', name: '青椒炒肉丝 / 辣椒炒肉', aliases: ['青椒肉丝', '辣椒炒肉', '小炒肉'], category: 'takeout', kcal: 148, p: 10.5, c: 4.5, f: 9.8, portions: [{ label: '1盘 220g', grams: 220 }] },
        { id: 'twice_cooked_pork', name: '农家回锅肉', aliases: ['回锅肉'], category: 'takeout', kcal: 285, p: 11.2, c: 4.2, f: 24.8, portions: [{ label: '1份 180g', grams: 180 }] },
        { id: 'mapo_tofu', name: '麻婆豆腐（含肉末油辣）', aliases: ['麻婆豆腐'], category: 'takeout', kcal: 118, p: 7.2, c: 4.8, f: 7.8, portions: [{ label: '1份 250g', grams: 250 }] },
        { id: 'pickled_fish', name: '老坛酸菜鱼（鱼片+少量汤）', aliases: ['酸菜鱼'], category: 'takeout', kcal: 112, p: 12.8, c: 2.8, f: 5.5, portions: [{ label: '1份 300g', grams: 300 }] },
        { id: 'boiled_spicy_beef', name: '水煮牛肉 / 毛血旺（捞去浮油）', aliases: ['水煮牛肉', '水煮肉片'], category: 'takeout', kcal: 138, p: 13.5, c: 3.5, f: 7.8, portions: [{ label: '1份 250g', grams: 250 }] },
        { id: 'braised_chicken_rice', name: '黄焖鸡米饭（连鸡肉配菜与米饭）', aliases: ['黄焖鸡', '黄焖鸡米饭'], category: 'takeout', kcal: 152, p: 8.8, c: 17.5, f: 5.2, portions: [{ label: '1套外卖约 550g', grams: 550 }] },
        { id: 'pork_trotter_rice', name: '隆江猪脚饭（肘子肥瘦+米饭）', aliases: ['猪脚饭', '隆江猪脚饭', '卤肉饭'], category: 'takeout', kcal: 196, p: 9.2, c: 19.5, f: 9.0, portions: [{ label: '1盒约 500g', grams: 500 }] },
        { id: 'grilled_cold_noodle', name: '街头烤冷面（加鸡蛋香肠酱料）', aliases: ['烤冷面'], category: 'takeout', kcal: 205, p: 7.5, c: 26.0, f: 7.8, portions: [{ label: '1份 220g', grams: 220 }] },
        { id: 'luosifen', name: '柳州螺蛳粉（连汤带粉腐竹花生）', aliases: ['螺蛳粉'], category: 'takeout', kcal: 128, p: 3.5, c: 18.5, f: 4.4, portions: [{ label: '1大碗约 550g', grams: 550 }] },
        { id: 'hot_sour_noodle', name: '重庆酸辣粉（红薯粉+炸花生）', aliases: ['酸辣粉'], category: 'takeout', kcal: 116, p: 2.2, c: 19.8, f: 3.2, portions: [{ label: '1碗约 450g', grams: 450 }] },
        { id: 'crossing_bridge_noodles', name: '云南过桥米线 / 肥牛米线', aliases: ['米线', '过桥米线', '花甲粉'], category: 'takeout', kcal: 94, p: 4.2, c: 14.5, f: 2.2, portions: [{ label: '1碗 550g', grams: 550 }] },
        { id: 'mala_xiangguo', name: '麻辣香锅（荤素混合少油）', aliases: ['麻辣香锅'], category: 'takeout', kcal: 148, p: 8.5, c: 7.5, f: 9.4, portions: [{ label: '1份 350g', grams: 350 }] },
        { id: 'lanzhou_beef_noodle', name: '兰州牛肉拉面（带汤标准）', aliases: ['兰州拉面', '拉面'], category: 'takeout', kcal: 92, p: 4.6, c: 14.2, f: 1.8, portions: [{ label: '1大碗 550g', grams: 550 }] },
        { id: 'chongqing_noodle', name: '重庆小面 / 豌杂面', aliases: ['重庆小面', '豌杂面'], category: 'takeout', kcal: 138, p: 4.8, c: 18.2, f: 5.0, portions: [{ label: '1碗 380g', grams: 380 }] },
        { id: 'smashed_cucumber', name: '凉拌拍黄瓜（少油蒜泥）', aliases: ['拍黄瓜'], category: 'veg', kcal: 32, p: 0.9, c: 3.8, f: 1.5, portions: [{ label: '1小盘 180g', grams: 180 }] },
        { id: 'garlic_bokchoy', name: '蒜蓉清炒时蔬（油麦菜/生菜/青菜）', aliases: ['炒青菜', '清炒时蔬', '蒜蓉生菜', '空心菜'], category: 'veg', kcal: 54, p: 1.8, c: 3.6, f: 3.6, portions: [{ label: '1盘 200g', grams: 200 }] },
        { id: 'disanxian', name: '东北地三鲜（过油茄子土豆青椒）', aliases: ['地三鲜', '烧茄子', '红烧茄子'], category: 'takeout', kcal: 145, p: 2.0, c: 14.2, f: 9.0, portions: [{ label: '1盘 250g', grams: 250 }] },
        { id: 'tomato_egg_noodle', name: '番茄鸡蛋面（带汤）', aliases: ['西红柿鸡蛋面', '番茄鸡蛋面'], category: 'takeout', kcal: 94, p: 3.8, c: 14.2, f: 2.4, portions: [{ label: '1碗 480g', grams: 480 }] },
        { id: 'cola_chicken_wings', name: '可乐鸡翅 / 红烧鸡翅中（净肉）', aliases: ['可乐鸡翅', '鸡翅中', '红烧鸡翅'], category: 'takeout', kcal: 235, p: 17.5, c: 9.0, f: 14.2, portions: [{ label: '4个鸡翅中可食约 120g', grams: 120 }] },
        { id: 'scrambled_egg_scallion', name: '家常炒鸡蛋 / 葱花煎蛋饼', aliases: ['炒鸡蛋', '葱花炒蛋'], category: 'protein', kcal: 186, p: 11.8, c: 2.0, f: 14.5, portions: [{ label: '2个蛋约 120g', grams: 120 }] },

        // 常见肉蛋水产熟食 (13)
        { id: 'fried_egg', name: '煎荷包蛋（少油单面）', aliases: ['荷包蛋', '煎蛋', '太阳蛋'], category: 'protein', kcal: 196, p: 12.2, c: 1.2, f: 15.8, portions: [{ label: '1个 55g', grams: 55 }, { label: '2个 110g', grams: 110 }] },
        { id: 'tea_egg', name: '五香茶叶蛋 / 卤鸡蛋', aliases: ['茶叶蛋', '卤蛋', '乡巴佬卤蛋'], category: 'protein', kcal: 150, p: 13.0, c: 1.5, f: 10.2, portions: [{ label: '1个 55g', grams: 55 }, { label: '2个 110g', grams: 110 }] },
        { id: 'pork_belly_raw', name: '猪五花肉 / 梅花肉（煎烤熟）', aliases: ['五花肉', '烤五花', '猪瘦肉'], category: 'protein', kcal: 349, p: 14.2, c: 0.5, f: 32.0, portions: [{ label: '1份 100g', grams: 100 }] },
        { id: 'fatty_beef_roll', name: '涮肥牛卷（熟沥水）', aliases: ['肥牛', '肥牛卷'], category: 'protein', kcal: 256, p: 17.5, c: 0.5, f: 20.5, portions: [{ label: '1盘熟 150g', grams: 150 }] },
        { id: 'stewed_beef_brisket', name: '清炖牛腩 / 萝卜炖牛腩', aliases: ['牛腩', '炖牛腩'], category: 'protein', kcal: 215, p: 20.0, c: 1.5, f: 14.2, portions: [{ label: '1份 150g', grams: 150 }] },
        { id: 'roast_duck', name: '北京烤鸭 / 烧鸭（带皮去骨）', aliases: ['烤鸭', '烧鸭', '烧鹅'], category: 'protein', kcal: 337, p: 17.8, c: 1.2, f: 28.5, portions: [{ label: '1份 120g', grams: 120 }] },
        { id: 'roast_chicken_wing', name: '奥尔良烤鸡翅 / 烤鸡胸', aliases: ['烤鸡翅', '奥尔良烤翅', '鸡米花'], category: 'protein', kcal: 218, p: 18.2, c: 6.5, f: 13.2, portions: [{ label: '2对翅中 120g', grams: 120 }] },
        { id: 'boneless_chicken_feet', name: '柠檬无骨鸡爪 / 虎皮凤爪', aliases: ['无骨鸡爪', '鸡爪', '凤爪'], category: 'protein', kcal: 212, p: 20.5, c: 3.5, f: 12.8, portions: [{ label: '1盒 150g', grams: 150 }] },
        { id: 'luncheon_meat', name: '火腿午餐肉罐头', aliases: ['午餐肉', '火腿肠'], category: 'protein', kcal: 235, p: 11.8, c: 6.2, f: 18.0, portions: [{ label: '2片 80g', grams: 80 }] },
        { id: 'chicken_sausage', name: '即食低脂鸡胸肉肠 / 鸡肉丸', aliases: ['鸡胸肉肠', '即食鸡胸', '鸡肉肠'], category: 'protein', kcal: 128, p: 18.5, c: 4.5, f: 3.8, portions: [{ label: '2根 100g', grams: 100 }] },
        { id: 'braised_pork_trotter', name: '卤猪蹄 / 烤猪蹄（净肉）', aliases: ['猪蹄', '猪脚'], category: 'protein', kcal: 260, p: 22.6, c: 2.0, f: 18.0, portions: [{ label: '半只净肉 120g', grams: 120 }] },
        { id: 'crayfish_tail', name: '蒜蓉/十三香小龙虾尾（净虾肉）', aliases: ['小龙虾', '龙虾尾'], category: 'protein', kcal: 136, p: 18.8, c: 2.0, f: 5.8, portions: [{ label: '1份净肉 120g', grams: 120 }] },
        { id: 'garlic_oyster', name: '蒜蓉烤生蚝 / 扇贝肉（去壳）', aliases: ['生蚝', '扇贝', '花甲'], category: 'protein', kcal: 102, p: 11.5, c: 4.8, f: 4.2, portions: [{ label: '6只净肉 120g', grams: 120 }] },

        // 常见水果 (12)
        { id: 'watermelon', name: '西瓜（去皮红瓤）', aliases: ['西瓜', '麒麟瓜'], category: 'fruit', kcal: 30, p: 0.6, c: 7.5, f: 0.1, portions: [{ label: '1块 250g', grams: 250 }, { label: '半个挖勺 500g', grams: 500 }] },
        { id: 'grapes', name: '阳光玫瑰青提 / 巨峰葡萄', aliases: ['葡萄', '提子', '阳光玫瑰'], category: 'fruit', kcal: 69, p: 0.7, c: 17.5, f: 0.2, portions: [{ label: '1小串 150g', grams: 150 }, { label: '1盘 250g', grams: 250 }] },
        { id: 'mango', name: '芒果（去皮核）', aliases: ['大青芒', '台农芒', '芒果'], category: 'fruit', kcal: 60, p: 0.8, c: 15.0, f: 0.4, portions: [{ label: '1个果肉 180g', grams: 180 }] },
        { id: 'strawberry_fresh', name: '新鲜草莓', aliases: ['草莓', '丹东草莓'], category: 'fruit', kcal: 32, p: 0.7, c: 7.7, f: 0.3, portions: [{ label: '1小盒 200g', grams: 200 }] },
        { id: 'peach', name: '水蜜桃 / 油桃 / 黄桃', aliases: ['桃子', '水蜜桃', '油桃'], category: 'fruit', kcal: 42, p: 0.9, c: 10.1, f: 0.1, portions: [{ label: '1个 180g', grams: 180 }] },
        { id: 'cherry_fresh', name: '车厘子 / 大樱桃', aliases: ['车厘子', '樱桃'], category: 'fruit', kcal: 63, p: 1.1, c: 16.0, f: 0.2, portions: [{ label: '15颗 150g', grams: 150 }] },
        { id: 'dragon_fruit', name: '红心/白心火龙果（去皮）', aliases: ['火龙果'], category: 'fruit', kcal: 55, p: 1.1, c: 13.3, f: 0.2, portions: [{ label: '半个 180g', grams: 180 }, { label: '1个 320g', grams: 320 }] },
        { id: 'durian', name: '榴莲果肉（去壳核）', aliases: ['榴莲', '金枕榴莲'], category: 'fruit', kcal: 147, p: 2.6, c: 28.3, f: 3.3, portions: [{ label: '1房肉 150g', grams: 150 }] },
        { id: 'pomelo', name: '蜜柚 / 红心柚 / 西柚', aliases: ['柚子', '西柚', '红心柚'], category: 'fruit', kcal: 41, p: 0.8, c: 9.8, f: 0.2, portions: [{ label: '2瓣 200g', grams: 200 }] },
        { id: 'cantaloupe', name: '哈密瓜 / 网纹甜瓜', aliases: ['哈密瓜', '甜瓜', '羊角蜜'], category: 'fruit', kcal: 34, p: 0.8, c: 8.2, f: 0.2, portions: [{ label: '1份 250g', grams: 250 }] },
        { id: 'pineapple', name: '鲜菠萝 / 金钻凤梨', aliases: ['菠萝', '凤梨'], category: 'fruit', kcal: 50, p: 0.5, c: 13.1, f: 0.1, portions: [{ label: '1盒 200g', grams: 200 }] },
        { id: 'winter_jujube', name: '沾化冬枣 / 鲜脆枣', aliases: ['冬枣', '青枣', '脆枣'], category: 'fruit', kcal: 113, p: 1.2, c: 27.8, f: 0.2, portions: [{ label: '6颗 100g', grams: 100 }] },

        // 常见饮品咖啡奶茶 (10)
        { id: 'coconut_latte', name: '生椰拿铁（不额外加糖 / 少糖）', aliases: ['生椰拿铁', '瑞幸生椰'], category: 'dairy', kcal: 52, p: 1.0, c: 6.8, f: 2.4, portions: [{ label: '中杯 400ml', grams: 400 }] },
        { id: 'oat_latte', name: '燕麦拿铁', aliases: ['燕麦拿铁'], category: 'dairy', kcal: 48, p: 1.3, c: 6.5, f: 1.8, portions: [{ label: '大杯 400ml', grams: 400 }] },
        { id: 'sweetened_yogurt', name: '普通风味发酵乳 / 老酸奶（含糖）', aliases: ['酸奶', '安慕希', '莫斯利安', '老酸奶'], category: 'dairy', kcal: 88, p: 3.1, c: 12.5, f: 2.9, portions: [{ label: '1杯/1瓶 200g', grams: 200 }] },
        { id: 'zero_cola', name: '无糖可乐 / 零度 / 无糖气泡水', aliases: ['无糖可乐', '零度可乐', '元气森林'], category: 'dairy', kcal: 0, p: 0.0, c: 0.0, f: 0.0, portions: [{ label: '1罐 330ml', grams: 330 }, { label: '1瓶 500ml', grams: 500 }] },
        { id: 'regular_cola', name: '普通可乐 / 雪碧 / 冰红茶（含糖）', aliases: ['可乐', '雪碧', '冰红茶', '汽水'], category: 'dairy', kcal: 43, p: 0.0, c: 10.6, f: 0.0, portions: [{ label: '1罐 330ml', grams: 330 }, { label: '1瓶 500ml', grams: 500 }] },
        { id: 'lemon_tea_light', name: '鸭屎香手打柠檬茶（少糖）', aliases: ['柠檬茶', '鸭屎香柠檬茶'], category: 'dairy', kcal: 36, p: 0.2, c: 8.8, f: 0.1, portions: [{ label: '1大杯 550ml', grams: 550 }] },
        { id: 'coconut_water', name: '100%纯椰子水', aliases: ['椰子水', '电解质水'], category: 'dairy', kcal: 19, p: 0.2, c: 4.5, f: 0.0, portions: [{ label: '1瓶 350ml', grams: 350 }] },
        { id: 'orange_juice', name: '100%鲜榨橙汁 / 苹果汁', aliases: ['果汁', '橙汁'], category: 'dairy', kcal: 45, p: 0.7, c: 10.4, f: 0.2, portions: [{ label: '1杯 300ml', grams: 300 }] },
        { id: 'beer_lager', name: '纯生/拉格啤酒（聚会参考）', aliases: ['啤酒', '青岛啤酒', '雪花'], category: 'dairy', kcal: 34, p: 0.3, c: 2.8, f: 0.0, portions: [{ label: '1听 330ml', grams: 330 }, { label: '1瓶 500ml', grams: 500 }] },
        { id: 'oolong_tea_sugarfree', name: '无糖乌龙茶 / 东方树叶 / 绿茶', aliases: ['乌龙茶', '东方树叶', '三得利'], category: 'dairy', kcal: 0, p: 0.0, c: 0.0, f: 0.0, portions: [{ label: '1瓶 500ml', grams: 500 }] },

        // 常见快餐、烘焙、零食与便利店 (16)
        { id: 'spicy_chicken_burger', name: '麦辣鸡腿堡 / 香辣鸡腿汉堡', aliases: ['汉堡', '鸡腿堡', '麦当劳', '肯德基', '塔斯汀'], category: 'snack', kcal: 258, p: 13.5, c: 24.5, f: 11.8, portions: [{ label: '1个约 200g', grams: 200 }] },
        { id: 'fried_chicken_wing', name: '炸鸡翅 / 麦辣鸡翅 / 炸鸡排', aliases: ['炸鸡', '麦辣鸡翅', '炸鸡排'], category: 'snack', kcal: 295, p: 17.5, c: 13.5, f: 19.0, portions: [{ label: '1对鸡翅 100g', grams: 100 }, { label: '1份鸡排 150g', grams: 150 }] },
        { id: 'french_fries', name: '炸薯条（快餐中份）', aliases: ['薯条'], category: 'snack', kcal: 312, p: 3.4, c: 41.0, f: 14.8, portions: [{ label: '中份 110g', grams: 110 }] },
        { id: 'bacon_pizza', name: '意式火腿培根披萨', aliases: ['披萨', '必胜客'], category: 'snack', kcal: 266, p: 11.5, c: 31.0, f: 10.6, portions: [{ label: '2块约 180g', grams: 180 }] },
        { id: 'salmon_sushi', name: '三文鱼寿司 / 手握寿司', aliases: ['寿司', '三文鱼寿司'], category: 'snack', kcal: 156, p: 6.5, c: 24.8, f: 3.2, portions: [{ label: '6贯约 210g', grams: 210 }] },
        { id: 'triangle_onigiri', name: '便利店金枪鱼/照烧三角饭团', aliases: ['三角饭团', '海苔饭团'], category: 'snack', kcal: 188, p: 5.0, c: 34.5, f: 3.2, portions: [{ label: '1个 115g', grams: 115 }] },
        { id: 'grilled_sausage', name: '火山石烤肠 / 淀粉烤肠', aliases: ['烤肠', '热狗肠'], category: 'snack', kcal: 265, p: 11.5, c: 12.0, f: 19.2, portions: [{ label: '1根 75g', grams: 75 }] },
        { id: 'oden_mix', name: '便利店关东煮（萝卜+魔芋丝+福袋+丸子）', aliases: ['关东煮'], category: 'snack', kcal: 68, p: 4.5, c: 7.5, f: 2.2, portions: [{ label: '4串约 280g', grams: 280 }] },
        { id: 'egg_tart', name: '葡式酥皮蛋挞', aliases: ['蛋挞', '蛋塔'], category: 'snack', kcal: 305, p: 5.5, c: 28.0, f: 19.0, portions: [{ label: '1个 55g', grams: 55 }, { label: '2个 110g', grams: 110 }] },
        { id: 'whole_wheat_bagel', name: '原味/全麦贝果（无馅低脂）', aliases: ['贝果', '全麦贝果'], category: 'carb', kcal: 252, p: 9.8, c: 48.5, f: 1.8, portions: [{ label: '1个 95g', grams: 95 }] },
        { id: 'baguette_bread', name: '法棍 / 无糖无油欧包 / 碱水包', aliases: ['欧包', '碱水包', '法棍', '列巴'], category: 'carb', kcal: 262, p: 9.0, c: 51.0, f: 2.0, portions: [{ label: '1个 120g', grams: 120 }] },
        { id: 'dark_chocolate_70', name: '70%-85%纯黑巧克力', aliases: ['黑巧克力', '巧克力'], category: 'snack', kcal: 565, p: 8.5, c: 32.0, f: 42.0, portions: [{ label: '2小块 15g', grams: 15 }, { label: '30g', grams: 30 }] },
        { id: 'potato_chips', name: '原味油炸薯片', aliases: ['薯片', '乐事'], category: 'snack', kcal: 536, p: 6.5, c: 53.0, f: 33.5, portions: [{ label: '1小袋 40g', grams: 40 }] },
        { id: 'beef_jerky', name: '原味风干牛肉干', aliases: ['牛肉干'], category: 'snack', kcal: 295, p: 45.0, c: 12.0, f: 7.2, portions: [{ label: '1小包 50g', grams: 50 }] },
        { id: 'konjac_snack', name: '香辣/麻酱魔芋爽', aliases: ['魔芋爽', '素毛肚'], category: 'snack', kcal: 105, p: 0.8, c: 11.5, f: 5.8, portions: [{ label: '2小包 36g', grams: 36 }] },
        { id: 'soda_cracker_seaweed', name: '海苔 / 苏打饼干 / 蛋白棒', aliases: ['饼干', '苏打饼干', '海苔', '威化'], category: 'snack', kcal: 420, p: 9.5, c: 64.0, f: 14.0, portions: [{ label: '1小包 35g', grams: 35 }] }
      ];

      const FOOD_MAP = Object.create(null);
      FOODS.forEach(function (f) { FOOD_MAP[f.id] = f; });

      const MEAL_NAMES = {
        breakfast: '早餐',
        lunch: '午餐',
        dinner: '晚餐',
        snack: '加餐 / 练后'
      };

      const REGION_LABELS = {
        all: '全部食谱',
        northeast: '东北地区',
        northwest: '西北地区',
        north: '华北地区',
        east: '华东地区',
        central: '华中地区',
        southwest: '西南地区',
        south: '华南地区',
        fitness: '健身与外食'
      };

      const NHC_GUIDE_DATA = {
        title: '国家卫健委《成人肥胖食养指南（2024年版）》核心减脂指导',
        principles: [
          { title: '1. 控制总能量 · 早中晚 3:4:3 分配', text: '每日建议减少 300–500 kcal 形成安全赤字；宏量供能参考：脂肪 20–30%、蛋白质 15–20%（健身保肌可适当提高至 20–30%）、碳水 50–60%，主食中全谷物与杂豆应占一半以上。' },
          { title: '2. 进餐顺序与进餐时间（关键控糖稳食欲）', text: '每餐按「先吃高纤维蔬菜 → 再吃肉蛋豆类优质蛋白 → 最后吃杂粮主食」顺序进食，放慢至 20 分钟以上；晚餐建议在 17:00–19:00 完成，睡前 3 小时不再大量进食。' },
          { title: '3. 少油少盐限制高能量零食', text: '每日烹调油严格控制在 20–25g（减脂餐约 12–20g），食盐 <5g，添加糖 <25g；优先蒸、煮、白灼、清炖、凉拌，避开油炸、干煸与浓汁勾芡菜肴。' },
          { title: '4. 因地制宜叠加药食同源食材', text: '结合中医食养特点，减脂期间可搭配山药、茯苓、薏苡仁、赤小豆、莲子、陈皮、山楂、荷叶等食材煮粥炖汤，帮助健脾祛湿、消食解腻。' },
          { title: '5. 安全减重节奏与保肌底线', text: '理想减重速度为每周 0.5–1.0kg（每月 2–4kg，6 个月减当前体重 5%–10%）；减脂期配合抗阻训练与足量蛋白，避免极端节食导致的肌肉流失与基础代谢下降。' },
          { title: '6. 多动少静 · 保证 7 小时规律睡眠', text: '久坐每小时起身活动 5 分钟，每天保持中高强度活动及充足步数；建议 23:00 前入睡，每天睡足约 7 小时有助于稳定瘦素与饥饿素。' }
        ],
        exchanges: [
          { cat: '谷薯主食类', eq: '生米/全谷物 25g ≈ 熟米饭 75g ≈ 馒头/花卷 35g ≈ 熟面条 90g ≈ 蒸红薯/土豆/铁棍山药 100g ≈ 甜玉米可食部 80g', tip: '吃米饭想换红薯或玉米时按上表 1:1 等量代换，热量约 90 kcal。' },
          { cat: '蔬菜菌菇类', eq: '绿叶深色菜（菠菜/西兰花/菜心）300g ≈ 浅色菜（白菜/冬瓜/白萝卜/黄瓜）330g ≈ 鲜香菇/金针菇 275g', tip: '1 份蔬菜约 90 kcal，减脂期推荐每日至少摄入 300–500g，半斤以上深色绿叶菜。' },
          { cat: '新鲜水果类', eq: '苹果/鸭梨 175g ≈ 橙子/橘子 200g ≈ 猕猴桃/草莓 150g ≈ 香蕉去皮 100g', tip: '优先放在两餐之间作为加餐食用，每次 1 份，不喝果汁代替完整水果。' },
          { cat: '肉蛋水产类', eq: '猪里脊/瘦牛腱 80g ≈ 去皮鸡胸/禽肉 50–65g ≈ 水煮全蛋 60g ≈ 草鱼/鲈鱼/巴沙鱼 75–85g ≈ 去壳大虾仁 100–115g', tip: '鱼虾脂肪极低、牛肉鸡肉蛋白饱满，食谱里的草鱼/鸡胸/虾仁可按此比例互换。' },
          { cat: '豆类与乳品类', eq: '北豆腐 90g ≈ 嫩豆腐 150g ≈ 无糖豆浆 300ml ≈ 脱脂纯牛奶 265ml ≈ 低脂牛奶 200ml ≈ 全脂牛奶 150ml', tip: '乳糖不耐受人群可将低脂奶等量替换为无糖豆浆或无糖酸奶。' },
          { cat: '健康坚果油脂', eq: '原味巴旦木/腰果/核桃仁 15g ≈ 植物炒菜油/橄榄油 10g', tip: '坚果每日推荐一小把约 10–15g，切忌边看剧边过量嗑瓜子坚果。' }
        ],
        tcmSyndromes: [
          {
            name: '胃热火郁证',
            principle: '清胃热、消导滞',
            herbs: '铁皮石斛、麦芽、鲜芦根、荷叶',
            signs: '常见食欲亢进、易饥多食、口干口臭、大便偏干或便秘，减脂期易忍不住暴饮暴食。',
            dietTip: '宜选凉拌绿叶菜、冬瓜、白萝卜、芹菜等清润高纤食材，配荷叶麦芽茶或石斛炖汤，忌辛辣燥热与油炸烧烤。'
          },
          {
            name: '痰湿内盛证',
            principle: '化痰湿、消滞腻',
            herbs: '砂仁、芡实、党参、白扁豆、茯苓、山药、莲子、薏苡仁',
            signs: '常见形体丰满松软、头身困重、嗜睡乏力、舌苔白腻，易水肿且代谢偏慢。',
            dietTip: '主食常搭配薏苡仁、红小豆、山药茯苓粥或白扁豆杂粮饭，严格控糖控油，少食生冷甜腻与含糖饮品。'
          },
          {
            name: '气郁血瘀证',
            principle: '理气解郁、活血化瘀',
            herbs: '当归（仅作香辛料/调味品）、桃仁、佛手、砂仁、山楂',
            signs: '常见压力大、情绪波动伴情绪性进食、胸胁胀满、经期不调或代谢阻滞。',
            dietTip: '可用佛手山楂泡水代茶饮、砂仁炖瘦肉或清蒸鱼，结合规律有氧和舒展拉伸缓解皮质醇升高。'
          },
          {
            name: '脾虚不运证',
            principle: '健脾益气、利水化湿',
            herbs: '山药、莲子、白扁豆、黄芪、麦芽、砂仁、茯苓、木瓜、大枣',
            signs: '常见吃得不多仍易发胖（虚胖）、腹胀便溏、四肢倦怠、运动后恢复偏慢。',
            dietTip: '宜温热熟食，推荐山药莲子瘦肉粥、黄芪茯苓乌鸡汤（去油）、清蒸鲈鱼配温热炒青菜，忌过度生冷色拉。'
          },
          {
            name: '脾肾阳虚证',
            principle: '温阳补虚、化气利水',
            herbs: '山药、黄芪、肉桂、干姜、小茴香',
            signs: '常见畏寒怕冷、手脚冰凉、下肢易浮肿、腰膝酸软、基础代谢偏低。',
            dietTip: '烹调瘦牛羊肉或鱼虾时适量加入生姜、肉桂、小茴香温中散寒，保证足量蛋白与复合温性主食，忌节食断碳。'
          }
        ]
      };

      const MEAL_TEMPLATES = [
        // 1-3: 东北地区 (卫健委指南 1200/1400/1600)
        {
          id: 'nhc_ne_1200',
          name: '东北春季减脂餐 · 1200 kcal 示范',
          source: 'nhc',
          region: 'northeast',
          regionLabel: '东北地区',
          kcalTier: 1200,
          approxKcal: 1225,
          desc: '源自卫健委指南东北春季食谱：改重油重盐炖菜为清炖草鱼豆腐、生菜包二米饭配虾皮萝卜汤',
          oilSaltTip: '全天烹调油约 13–15g · 盐 <5g · 少酱多醋葱姜提鲜',
          herbTip: '推荐在二米饭中加入少许赤小豆/小米，助力春季健脾利湿。',
          dishes: {
            breakfast: '全麦馒头 + 水煮蛋 + 低脂奶 + 凉拌菠菜',
            snack: '脆甜苹果 1 个',
            lunch: '二米饭 + 清炖铁锅草鱼块配北豆腐大白菜',
            dinner: '生菜菜包饭（猪里脊+蒸土豆）+ 西兰花虾皮萝卜汤'
          },
          items: [
            { meal: 'breakfast', foodId: 'steamed_bun', grams: 75 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'spinach', grams: 100 },
            { meal: 'snack', foodId: 'apple', grams: 180 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 120 },
            { meal: 'lunch', foodId: 'grass_carp', grams: 120 },
            { meal: 'lunch', foodId: 'soft_tofu', grams: 100 },
            { meal: 'lunch', foodId: 'baby_bokchoy', grams: 150 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'pork_tenderloin', grams: 70 },
            { meal: 'dinner', foodId: 'potato_steamed', grams: 100 },
            { meal: 'dinner', foodId: 'broccoli', grams: 120 },
            { meal: 'dinner', foodId: 'white_radish', grams: 100 },
            { meal: 'dinner', foodId: 'dried_shrimp', grams: 8 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 }
          ]
        },
        {
          id: 'nhc_ne_1400',
          name: '东北冬季暖身减脂餐 · 1400 kcal 示范',
          source: 'nhc',
          region: 'northeast',
          regionLabel: '东北地区',
          kcalTier: 1400,
          approxKcal: 1445,
          desc: '源自卫健委指南东北冬季食谱：免酱杂粮煎饼、低脂版东北一锅出配鲫鱼豆腐汤与打卤面',
          oilSaltTip: '全天烹调油约 13–15g · 杂粮煎饼不刷甜面酱及薄脆',
          herbTip: '豆腐鱼汤顺气健脾，适合冬季保暖兼顾高蛋白。',
          dishes: {
            breakfast: '免酱杂粮煎饼 + 水煮蛋 + 无糖热豆浆',
            snack: '鸭梨 + 原味巴旦木',
            lunch: '低油东北一锅出（二米饭+猪里脊+白菜）+ 鲫鱼豆腐汤',
            dinner: '全麦蔬菜鸡蛋打卤面（菠菜少卤）'
          },
          items: [
            { meal: 'breakfast', foodId: 'multigrain_pancake', grams: 90 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 250 },
            { meal: 'snack', foodId: 'pear', grams: 200 },
            { meal: 'snack', foodId: 'almonds', grams: 10 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 130 },
            { meal: 'lunch', foodId: 'pork_tenderloin', grams: 80 },
            { meal: 'lunch', foodId: 'crucian_carp', grams: 110 },
            { meal: 'lunch', foodId: 'soft_tofu', grams: 100 },
            { meal: 'lunch', foodId: 'baby_bokchoy', grams: 200 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'whole_wheat_noodles', grams: 180 },
            { meal: 'dinner', foodId: 'boiled_egg', grams: 55 },
            { meal: 'dinner', foodId: 'spinach', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 }
          ]
        },
        {
          id: 'nhc_ne_1600',
          name: '东北高饱和减脂餐 · 1600 kcal 示范',
          source: 'nhc',
          region: 'northeast',
          regionLabel: '东北地区',
          kcalTier: 1600,
          approxKcal: 1645,
          desc: '源自卫健委指南东北 1600 kcal 食谱：适合身高较高男性或有力量训练基础的北方减脂人群',
          oilSaltTip: '全天烹调油约 15g · 拌干豆腐用米醋蒜汁少香油',
          herbTip: '山药配香菇炖汤，既能补充多糖黏液蛋白又低卡饱腹。',
          dishes: {
            breakfast: '全麦鸡蛋三明治 + 低脂奶 + 什锦生菜沙拉',
            snack: '橙子 + 无糖希腊酸奶',
            lunch: '玉米面窝头 + 清蒸鲈鱼 + 莴笋胡萝卜丝 + 山药香菇汤',
            dinner: '小米粥 + 蒜蓉西兰花 + 木耳拌干豆腐丝'
          },
          items: [
            { meal: 'breakfast', foodId: 'whole_wheat_bread', grams: 76 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'lettuce_salad', grams: 120 },
            { meal: 'snack', foodId: 'orange_citrus', grams: 180 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 100 },
            { meal: 'lunch', foodId: 'corn_bun', grams: 110 },
            { meal: 'lunch', foodId: 'cod_fish', grams: 150 },
            { meal: 'lunch', foodId: 'celtuce_carrot', grams: 180 },
            { meal: 'lunch', foodId: 'yam', grams: 100 },
            { meal: 'lunch', foodId: 'shiitake', grams: 80 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 10 },
            { meal: 'dinner', foodId: 'rice_porridge', grams: 250 },
            { meal: 'dinner', foodId: 'broccoli', grams: 180 },
            { meal: 'dinner', foodId: 'wood_ear', grams: 80 },
            { meal: 'dinner', foodId: 'tofu_skin', grams: 60 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 }
          ]
        },
        // 4-5: 西北地区
        {
          id: 'nhc_nw_1200',
          name: '西北春季轻食减脂 · 1200 kcal 示范',
          source: 'nhc',
          region: 'northwest',
          regionLabel: '西北地区',
          kcalTier: 1200,
          approxKcal: 1250,
          desc: '源自卫健委指南西北春季食谱：保留牛羊肉和面食习惯，大幅增加杂粮、木耳与绿叶菜占比',
          oilSaltTip: '全天烹调油 12g 以内 · 盐 <5g · 汤底撇去浮油再喝',
          herbTip: '赤小豆杂粮粥配少量陈皮，帮助解腻化湿。',
          dishes: {
            breakfast: '甜玉米 + 赤小豆杂粮粥 + 水煮蛋 + 胡萝卜丝拌菜',
            snack: '低脂奶 + 橙子 + 原味腰果',
            lunch: '杂粮二米饭 + 里脊白菜豆腐煲',
            dinner: '清汤瘦羊肉配荞麦面 + 清炒芹菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'corn_cob', grams: 150 },
            { meal: 'breakfast', foodId: 'multigrain_porridge', grams: 200 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'celtuce_carrot', grams: 100 },
            { meal: 'snack', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'snack', foodId: 'orange_citrus', grams: 160 },
            { meal: 'snack', foodId: 'cashews', grams: 10 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 120 },
            { meal: 'lunch', foodId: 'pork_tenderloin', grams: 70 },
            { meal: 'lunch', foodId: 'soft_tofu', grams: 100 },
            { meal: 'lunch', foodId: 'baby_bokchoy', grams: 150 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 5 },
            { meal: 'dinner', foodId: 'lamb_lean', grams: 80 },
            { meal: 'dinner', foodId: 'soba_noodles', grams: 100 },
            { meal: 'dinner', foodId: 'celery_green', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 3 }
          ]
        },
        {
          id: 'nhc_nw_1400',
          name: '西北牛羊杂粮减脂 · 1400 kcal 示范',
          source: 'nhc',
          region: 'northwest',
          regionLabel: '西北地区',
          kcalTier: 1400,
          approxKcal: 1430,
          desc: '源自卫健委指南西北冬季食谱：红薯山药粥配玉米花卷，午晚清炖羊肉萝卜与瘦牛肉蔬菜面',
          oilSaltTip: '全天烹调油约 12–15g · 忌辣椒油与浓油泼辣子',
          herbTip: '红薯山药粥兼顾护胃与慢升糖；白萝卜配羊肉汤清顺不腻。',
          dishes: {
            breakfast: '红薯山药杂粮粥 + 玉米杂粮花卷 + 水煮蛋 + 低脂奶',
            snack: '脆甜苹果 + 原味腰果',
            lunch: '清汤瘦羊肉白萝卜煲 + 杂粮二米饭 + 清炒西芹',
            dinner: '全麦牛腱菠菜面（清汤少油）'
          },
          items: [
            { meal: 'breakfast', foodId: 'multigrain_porridge', grams: 250 },
            { meal: 'breakfast', foodId: 'corn_bun', grams: 75 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 200 },
            { meal: 'snack', foodId: 'apple', grams: 180 },
            { meal: 'snack', foodId: 'cashews', grams: 12 },
            { meal: 'lunch', foodId: 'lamb_lean', grams: 120 },
            { meal: 'lunch', foodId: 'white_radish', grams: 200 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 150 },
            { meal: 'lunch', foodId: 'celery_green', grams: 180 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'whole_wheat_noodles', grams: 160 },
            { meal: 'dinner', foodId: 'beef_shank', grams: 80 },
            { meal: 'dinner', foodId: 'spinach', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 4 }
          ]
        },
        // 6: 华北地区
        {
          id: 'nhc_nc_1400',
          name: '华北均衡面食减脂 · 1400 kcal 示范',
          source: 'nhc',
          region: 'north',
          regionLabel: '华北地区',
          kcalTier: 1400,
          approxKcal: 1430,
          desc: '源自卫健委指南华北地区食谱：针对华北精白面重盐特点，提高深色绿叶菜与鱼虾海产占比',
          oilSaltTip: '全天烹调油约 12–15g · 虾皮洗去盐分提鲜，少放食盐',
          herbTip: '黑木耳与白萝卜有助于补充膳食纤维、增加餐后饱腹。',
          dishes: {
            breakfast: '全麦馒头 + 水煮蛋 + 低脂奶 + 虾皮清炒菠菜',
            snack: '鸭梨 + 原味巴旦木',
            lunch: '杂粮二米饭 + 豆腐焖草鱼 + 凉拌黄瓜黑木耳',
            dinner: '全麦面 + 白萝卜清汤 + 酱牛腱肉切片'
          },
          items: [
            { meal: 'breakfast', foodId: 'steamed_bun', grams: 80 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'spinach', grams: 150 },
            { meal: 'breakfast', foodId: 'dried_shrimp', grams: 10 },
            { meal: 'snack', foodId: 'pear', grams: 200 },
            { meal: 'snack', foodId: 'almonds', grams: 12 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 150 },
            { meal: 'lunch', foodId: 'grass_carp', grams: 130 },
            { meal: 'lunch', foodId: 'soft_tofu', grams: 120 },
            { meal: 'lunch', foodId: 'cucumber', grams: 150 },
            { meal: 'lunch', foodId: 'wood_ear', grams: 80 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'whole_wheat_noodles', grams: 130 },
            { meal: 'dinner', foodId: 'beef_shank', grams: 80 },
            { meal: 'dinner', foodId: 'white_radish', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 4 }
          ]
        },
        // 7-8: 华东地区
        {
          id: 'nhc_ec_1200',
          name: '华东江南东方膳食 · 1200 kcal 示范',
          source: 'nhc',
          region: 'east',
          regionLabel: '华东地区',
          kcalTier: 1200,
          approxKcal: 1235,
          desc: '源自卫健委指南华东食谱：体现东方健康膳食模式，蒸薯药替代部分精米，河湖鲜鱼虾轻油蒸煮',
          oilSaltTip: '全天烹调油仅约 10g · 少放白糖红烧，选用清蒸与炖汤',
          herbTip: '蒸铁棍山药健脾益气，非常适合女性及小基数温和刷脂。',
          dishes: {
            breakfast: '蒸山药 + 蒸紫薯 + 水煮蛋 + 脱脂奶',
            snack: '猕猴桃 + 原味巴旦木',
            lunch: '糙米杂粮饭 + 清蒸鲈鱼 + 白灼西兰花',
            dinner: '鲫鱼豆腐清汤 + 半碗米饭 + 清烫菠菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'yam', grams: 100 },
            { meal: 'breakfast', foodId: 'sweet_potato', grams: 80 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'skim_milk', grams: 250 },
            { meal: 'snack', foodId: 'kiwi_fruit', grams: 150 },
            { meal: 'snack', foodId: 'almonds', grams: 10 },
            { meal: 'lunch', foodId: 'brown_rice', grams: 130 },
            { meal: 'lunch', foodId: 'cod_fish', grams: 140 },
            { meal: 'lunch', foodId: 'broccoli', grams: 180 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 6 },
            { meal: 'dinner', foodId: 'crucian_carp', grams: 120 },
            { meal: 'dinner', foodId: 'soft_tofu', grams: 100 },
            { meal: 'dinner', foodId: 'white_rice', grams: 90 },
            { meal: 'dinner', foodId: 'spinach', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 4 }
          ]
        },
        {
          id: 'nhc_ec_1400',
          name: '华东河鲜清爽减脂 · 1400 kcal 示范',
          source: 'nhc',
          region: 'east',
          regionLabel: '华东地区',
          kcalTier: 1400,
          approxKcal: 1440,
          desc: '源自卫健委指南华东冬季食谱：清汤虾仁小馄饨唤醒胃口，午晚白灼大虾配鲫鱼豆腐清汤',
          oilSaltTip: '全天烹调油约 12g · 馄饨少放猪油与榨菜丝',
          herbTip: '鲫鱼汤配嫩豆腐补充高生物价蛋白，核桃仁提供植物 Omega-3。',
          dishes: {
            breakfast: '清汤冬菜虾仁小馄饨 + 水煮蛋 + 无糖纯豆浆',
            snack: '橙子 + 原味核桃仁',
            lunch: '糙米饭 + 白灼大虾仁 + 香菇清炒菜心',
            dinner: '鲫鱼豆腐汤 + 蒸红薯 + 蒜蓉芦笋'
          },
          items: [
            { meal: 'breakfast', foodId: 'shrimp_wonton', grams: 200 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 250 },
            { meal: 'snack', foodId: 'orange_citrus', grams: 180 },
            { meal: 'snack', foodId: 'walnuts', grams: 10 },
            { meal: 'lunch', foodId: 'brown_rice', grams: 160 },
            { meal: 'lunch', foodId: 'shrimp_peeled', grams: 150 },
            { meal: 'lunch', foodId: 'choy_sum', grams: 200 },
            { meal: 'lunch', foodId: 'shiitake', grams: 100 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'crucian_carp', grams: 120 },
            { meal: 'dinner', foodId: 'soft_tofu', grams: 120 },
            { meal: 'dinner', foodId: 'sweet_potato', grams: 120 },
            { meal: 'dinner', foodId: 'asparagus', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 }
          ]
        },
        // 9: 华中地区
        {
          id: 'nhc_cc_1400',
          name: '华中控油鲜香减脂 · 1400 kcal 示范',
          source: 'nhc',
          region: 'central',
          regionLabel: '华中地区',
          kcalTier: 1400,
          approxKcal: 1410,
          desc: '源自卫健委指南华中食谱：改重辣重油煸炒为姜片清炖瘦肉、蒸山药芋头配时蔬香菇',
          oilSaltTip: '全天烹调油约 13g · 用鲜蒜姜、米醋代替麻辣红油豆瓣酱',
          herbTip: '冬季清炖瘦肉可配几片生姜与山药，温中健脾、减少肠胃寒湿不适。',
          dishes: {
            breakfast: '蒸铁棍山药 + 水煮蛋 + 无糖豆浆 + 圣女果',
            snack: '苹果 + 原味巴旦木',
            lunch: '二米饭 + 生姜清炖瘦羊肉 + 清炒莴笋胡萝卜丝',
            dinner: '蒸芋头 + 糙米小碗饭 + 猪里脊炒香菇白菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'yam', grams: 160 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 300 },
            { meal: 'breakfast', foodId: 'cherry_tomato', grams: 150 },
            { meal: 'snack', foodId: 'apple', grams: 180 },
            { meal: 'snack', foodId: 'almonds', grams: 12 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 150 },
            { meal: 'lunch', foodId: 'lamb_lean', grams: 120 },
            { meal: 'lunch', foodId: 'celtuce_carrot', grams: 180 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'taro_steamed', grams: 140 },
            { meal: 'dinner', foodId: 'brown_rice', grams: 100 },
            { meal: 'dinner', foodId: 'pork_tenderloin', grams: 80 },
            { meal: 'dinner', foodId: 'baby_bokchoy', grams: 180 },
            { meal: 'dinner', foodId: 'shiitake', grams: 100 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 }
          ]
        },
        // 10: 西南地区
        {
          id: 'nhc_sw_1400',
          name: '西南少油高鲜减脂 · 1400 kcal 示范',
          source: 'nhc',
          region: 'southwest',
          regionLabel: '西南地区',
          kcalTier: 1400,
          approxKcal: 1460,
          desc: '源自卫健委指南西南食谱：用蒜泥醋汁白斩鸡胸与清鲜菌菇海鲜蔬菜汤，替代红油麻辣重盐口',
          oilSaltTip: '全天烹调油 10g · 用新鲜小米辣、醋、蒜蓉调干碟蘸料少淋红油',
          herbTip: '海带、黑木耳与菌菇富含可溶性膳食纤维，有助肠道菌群平衡。',
          dishes: {
            breakfast: '嫩滑水蒸蛋羹 + 甜玉米 + 低脂奶',
            snack: '猕猴桃 + 原味腰果',
            lunch: '二米饭 + 去皮手撕白斩鸡胸 + 凉拌海带木耳 + 西兰花',
            dinner: '鲜虾仁菌菇嫩豆腐汤 + 蒸红薯'
          },
          items: [
            { meal: 'breakfast', foodId: 'steamed_egg_custard', grams: 180 },
            { meal: 'breakfast', foodId: 'corn_cob', grams: 180 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'snack', foodId: 'kiwi_fruit', grams: 150 },
            { meal: 'snack', foodId: 'cashews', grams: 12 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 160 },
            { meal: 'lunch', foodId: 'chicken_breast', grams: 130 },
            { meal: 'lunch', foodId: 'kelp', grams: 100 },
            { meal: 'lunch', foodId: 'wood_ear', grams: 80 },
            { meal: 'lunch', foodId: 'broccoli', grams: 150 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'shrimp_peeled', grams: 130 },
            { meal: 'dinner', foodId: 'soft_tofu', grams: 120 },
            { meal: 'dinner', foodId: 'shiitake', grams: 100 },
            { meal: 'dinner', foodId: 'sweet_potato', grams: 100 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 3 }
          ]
        },
        // 11: 华南地区
        {
          id: 'nhc_sc_1400',
          name: '华南清淡煲汤减脂 · 1400 kcal 示范',
          source: 'nhc',
          region: 'south',
          regionLabel: '华南地区',
          kcalTier: 1400,
          approxKcal: 1425,
          desc: '源自卫健委指南华南食谱：广式清蒸鱼虾与白灼菜心，搭配无油撇沫的冬瓜萝卜瘦肉老火清汤',
          oilSaltTip: '全天烹调油约 12g · 广式煲汤选纯瘦肉并焯水撇油，吃肉不单独喝浓浮油',
          herbTip: '冬瓜搭配适量薏苡仁或白萝卜滚汤，非常适合华南湿热气候减脂祛湿。',
          dishes: {
            breakfast: '全麦吐司 + 水煮蛋 + 低脂奶',
            snack: '橙子 + 原味巴旦木',
            lunch: '糙米饭 + 清蒸鲈鱼 + 白灼广东菜心',
            dinner: '冬瓜白萝卜猪里脊清汤 + 白灼大虾仁 + 少许白米饭'
          },
          items: [
            { meal: 'breakfast', foodId: 'whole_wheat_bread', grams: 76 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'snack', foodId: 'orange_citrus', grams: 180 },
            { meal: 'snack', foodId: 'almonds', grams: 12 },
            { meal: 'lunch', foodId: 'brown_rice', grams: 160 },
            { meal: 'lunch', foodId: 'cod_fish', grams: 150 },
            { meal: 'lunch', foodId: 'choy_sum', grams: 220 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'winter_melon', grams: 220 },
            { meal: 'dinner', foodId: 'pork_tenderloin', grams: 80 },
            { meal: 'dinner', foodId: 'shrimp_peeled', grams: 120 },
            { meal: 'dinner', foodId: 'white_rice', grams: 120 },
            { meal: 'dinner', foodId: 'white_radish', grams: 100 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 }
          ]
        },
        // 12-15: 健身增肌与上班族外食方案 (保留原3个ID兼容 + 新增1800外食)
        {
          id: 'tpl_1500',
          name: '1500 kcal 刷脂高蛋白方案',
          source: 'fitness',
          region: 'fitness',
          regionLabel: '健身与外食',
          kcalTier: 1500,
          approxKcal: 1520,
          desc: '高蛋白强饱腹感，适合体重 50–68kg 减脂或小基数塑形',
          oilSaltTip: '全天烹调油约 10g · 蛋白占比约 34% 极致保护瘦体重',
          herbTip: '适合有中等强度力量训练的女性或小基数男生。',
          dishes: {
            breakfast: '水煮蛋 2 个 + 全麦吐司 2 片 + 无糖豆浆',
            lunch: '鸡胸肉 180g + 糙米饭 + 白灼西兰花',
            dinner: '白灼虾仁 180g + 蒸红薯 + 清烫菠菜',
            snack: '乳清蛋白粉 1 勺 + 巴旦木 15g'
          },
          items: [
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 },
            { meal: 'breakfast', foodId: 'whole_wheat_bread', grams: 76 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 300 },
            { meal: 'lunch', foodId: 'chicken_breast', grams: 180 },
            { meal: 'lunch', foodId: 'brown_rice', grams: 140 },
            { meal: 'lunch', foodId: 'broccoli', grams: 200 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 5 },
            { meal: 'dinner', foodId: 'shrimp_peeled', grams: 180 },
            { meal: 'dinner', foodId: 'sweet_potato', grams: 150 },
            { meal: 'dinner', foodId: 'spinach', grams: 200 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 },
            { meal: 'snack', foodId: 'whey_protein', grams: 30 },
            { meal: 'snack', foodId: 'almonds', grams: 15 }
          ]
        },
        {
          id: 'tpl_1800_office',
          name: '1800 kcal 上班族外卖/便利店减脂方案',
          source: 'fitness',
          region: 'fitness',
          regionLabel: '健身与外食',
          kcalTier: 1800,
          approxKcal: 1840,
          desc: '全程不开火！沙县鸡腿饭+轻食荞麦碗+便利店蛋奶拿铁搞定科学减脂',
          oilSaltTip: '点外卖主动备注「去鸡皮、米饭少一勺、酱汁分装」',
          herbTip: '适合 996 通勤一族，午餐配一份白灼西兰花即可平衡高钠。',
          dishes: {
            breakfast: '便利店全麦吐司 + 水煮蛋 2 个 + 无糖拿铁',
            lunch: '沙县去皮鸡腿饭（标准少汁）+ 加一份白灼西兰花',
            dinner: '轻食鸡胸肉荞麦面能量碗',
            snack: '无糖希腊酸奶 1 杯'
          },
          items: [
            { meal: 'breakfast', foodId: 'whole_wheat_bread', grams: 76 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 },
            { meal: 'breakfast', foodId: 'latte_unsweetened', grams: 350 },
            { meal: 'lunch', foodId: 'shaxian_chicken_rice', grams: 450 },
            { meal: 'lunch', foodId: 'broccoli', grams: 180 },
            { meal: 'dinner', foodId: 'salad_chicken_bowl', grams: 420 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 100 }
          ]
        },
        {
          id: 'tpl_1900',
          name: '1900 kcal 增肌减脂重组方案',
          source: 'fitness',
          region: 'fitness',
          regionLabel: '健身与外食',
          kcalTier: 1900,
          approxKcal: 1920,
          desc: '均衡碳蛋脂，适合力量训练人群边降脂边提升力量',
          oilSaltTip: '全天烹调油约 14g · 练前香蕉燕麦供能、练后足量牛鱼蛋白',
          herbTip: '适合周 3–5 练、期望围度变紧实且力量稳步突破的训练者。',
          dishes: {
            breakfast: '水煮蛋 2 个 + 纯燕麦 + 脱脂奶 + 香蕉',
            lunch: '卤牛腱子 160g + 白米饭 + 白灼西兰花',
            dinner: '清蒸巴沙鱼 200g + 蒸红薯 + 白灼芦笋',
            snack: '乳清蛋白 + 希腊酸奶 + 每日坚果'
          },
          items: [
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 },
            { meal: 'breakfast', foodId: 'oatmeal_dry', grams: 50 },
            { meal: 'breakfast', foodId: 'skim_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'banana', grams: 100 },
            { meal: 'lunch', foodId: 'beef_shank', grams: 160 },
            { meal: 'lunch', foodId: 'white_rice', grams: 180 },
            { meal: 'lunch', foodId: 'broccoli', grams: 200 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'basa_fish', grams: 200 },
            { meal: 'dinner', foodId: 'sweet_potato', grams: 200 },
            { meal: 'dinner', foodId: 'asparagus', grams: 180 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 },
            { meal: 'snack', foodId: 'whey_protein', grams: 30 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 150 },
            { meal: 'snack', foodId: 'mixed_nuts', grams: 20 }
          ]
        },
        {
          id: 'tpl_2400',
          name: '2400 kcal 干净增肌方案',
          source: 'fitness',
          region: 'fitness',
          regionLabel: '健身与外食',
          kcalTier: 2400,
          approxKcal: 2420,
          desc: '充足优质碳水驱动训练表现，少脏脂肪堆积',
          oilSaltTip: '全天烹调油约 15g + 三文鱼优质鱼油 · 干净热盈余约 250kcal',
          herbTip: '适合体脂率偏低人群或大重量增肌期维持充沛糖原储备。',
          dishes: {
            breakfast: '水煮蛋 2 个 + 燕麦 60g + 全脂奶 + 香蕉',
            lunch: '鸡胸肉 200g + 白米饭 250g + 白灼西兰花',
            dinner: '香煎三文鱼 150g + 白米饭 220g + 娃娃菜',
            snack: '乳清蛋白 40g + 全麦吐司花生酱'
          },
          items: [
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 },
            { meal: 'breakfast', foodId: 'oatmeal_dry', grams: 60 },
            { meal: 'breakfast', foodId: 'whole_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'banana', grams: 130 },
            { meal: 'lunch', foodId: 'chicken_breast', grams: 200 },
            { meal: 'lunch', foodId: 'white_rice', grams: 250 },
            { meal: 'lunch', foodId: 'broccoli', grams: 200 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 10 },
            { meal: 'dinner', foodId: 'salmon', grams: 150 },
            { meal: 'dinner', foodId: 'white_rice', grams: 220 },
            { meal: 'dinner', foodId: 'baby_bokchoy', grams: 200 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 },
            { meal: 'snack', foodId: 'whey_protein', grams: 40 },
            { meal: 'snack', foodId: 'whole_wheat_bread', grams: 76 },
            { meal: 'snack', foodId: 'peanut_butter', grams: 15 }
          ]
        },
        {
          id: 'nhc_sw_1700',
          name: '西南鲜辣高蛋白减脂餐 · 1700 kcal 示范',
          source: 'nhc',
          region: 'southwest',
          regionLabel: '西南地区',
          kcalTier: 1700,
          approxKcal: 1710,
          desc: '贴合川渝云贵口味：小米椒凉拌鸡丝、清汤麻辣烫配杂粮饭与嫩牛肉，解馋不爆油',
          oilSaltTip: '全天烹调油约 14g · 用小米椒、花椒、蒜泥与陈醋提味替代红油牛油',
          herbTip: '西南偏湿，主食混入杂豆/红薯有助于健脾祛湿、稳血糖。',
          dishes: {
            breakfast: '水煮蛋 2 个 + 杂粮粥 + 无糖豆浆 + 凉拌海带丝',
            snack: '无糖希腊酸奶 + 橙子',
            lunch: '二米饭 + 蒜泥小米椒凉拌手撕鸡胸 + 清炒莴笋丝',
            dinner: '清汤微辣麻辣烫（瘦牛肉+嫩豆腐+金针菇+菠菜）+ 蒸红薯'
          },
          items: [
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 },
            { meal: 'breakfast', foodId: 'multigrain_porridge', grams: 260 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 300 },
            { meal: 'breakfast', foodId: 'kelp', grams: 100 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 120 },
            { meal: 'snack', foodId: 'orange_citrus', grams: 180 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 180 },
            { meal: 'lunch', foodId: 'chicken_breast', grams: 160 },
            { meal: 'lunch', foodId: 'celtuce_carrot', grams: 180 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'beef_lean', grams: 130 },
            { meal: 'dinner', foodId: 'soft_tofu', grams: 120 },
            { meal: 'dinner', foodId: 'enoki', grams: 120 },
            { meal: 'dinner', foodId: 'spinach', grams: 180 },
            { meal: 'dinner', foodId: 'sweet_potato', grams: 140 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'nhc_sc_1800',
          name: '华南广式高蛋白重组餐 · 1800 kcal 示范',
          source: 'nhc',
          region: 'south',
          regionLabel: '华南地区',
          kcalTier: 1800,
          approxKcal: 1815,
          desc: '岭南清鲜蒸煮风味：虾仁小馄饨、白灼大虾菜心、去皮鸡腿配糙米饭与冬瓜清汤',
          oilSaltTip: '全天烹调油约 12–14g · 白灼蘸少量低钠海鲜酱油，清爽不腻',
          herbTip: '搭配冬瓜清汤与陈皮茶，清热祛湿且蛋白质充足，适合南方健身人群。',
          dishes: {
            breakfast: '清汤冬菜虾仁小馄饨 + 水煮蛋 + 无糖豆浆',
            snack: '无糖希腊酸奶 + 猕猴桃 + 巴旦木',
            lunch: '糙米杂粮饭 + 去皮白切鸡腿肉 + 白灼广东菜心',
            dinner: '蒸芋头 + 白灼大虾仁 + 清炖冬瓜香菇汤'
          },
          items: [
            { meal: 'breakfast', foodId: 'shrimp_wonton', grams: 200 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 60 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 300 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 120 },
            { meal: 'snack', foodId: 'kiwi_fruit', grams: 150 },
            { meal: 'snack', foodId: 'almonds', grams: 15 },
            { meal: 'lunch', foodId: 'brown_rice', grams: 200 },
            { meal: 'lunch', foodId: 'chicken_thigh', grams: 180 },
            { meal: 'lunch', foodId: 'choy_sum', grams: 220 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'taro_steamed', grams: 200 },
            { meal: 'dinner', foodId: 'shrimp_peeled', grams: 180 },
            { meal: 'dinner', foodId: 'winter_melon', grams: 200 },
            { meal: 'dinner', foodId: 'shiitake', grams: 100 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 }
          ]
        },
        {
          id: 'nhc_nc_1800',
          name: '华北高蛋白面食重组餐 · 1800 kcal 示范',
          source: 'nhc',
          region: 'north',
          regionLabel: '华北地区',
          kcalTier: 1800,
          approxKcal: 1825,
          desc: '北方胃专属高蛋白方案：玉米面窝头配酱牛肉、全麦汤面与猪里脊炒西芹，扎实抗饿',
          oilSaltTip: '全天烹调油约 14g · 卤牛肉选瘦牛腱去筋膜，汤面少油不喝高钠老汤',
          herbTip: '杂粮面食配足量深色绿叶菜，兼顾北方饱腹感与稳定餐后血糖。',
          dishes: {
            breakfast: '玉米面窝头 + 水煮蛋 2 个 + 低脂纯牛奶 + 凉拌黄瓜',
            snack: '乳清蛋白粉 + 脆甜苹果',
            lunch: '全麦挂面 + 酱牛肉 160g + 清烫菠菜',
            dinner: '二米饭 + 猪里脊炒西芹木耳'
          },
          items: [
            { meal: 'breakfast', foodId: 'corn_bun', grams: 100 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'cucumber', grams: 150 },
            { meal: 'snack', foodId: 'whey_protein', grams: 30 },
            { meal: 'snack', foodId: 'apple', grams: 180 },
            { meal: 'lunch', foodId: 'whole_wheat_noodles', grams: 220 },
            { meal: 'lunch', foodId: 'beef_shank', grams: 160 },
            { meal: 'lunch', foodId: 'spinach', grams: 200 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 6 },
            { meal: 'dinner', foodId: 'two_grain_rice', grams: 140 },
            { meal: 'dinner', foodId: 'pork_tenderloin', grams: 130 },
            { meal: 'dinner', foodId: 'celery_green', grams: 180 },
            { meal: 'dinner', foodId: 'wood_ear', grams: 100 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 8 }
          ]
        },
        {
          id: 'nhc_ec_1750',
          name: '华东江南鱼虾高蛋白餐 · 1750 kcal 示范',
          source: 'nhc',
          region: 'east',
          regionLabel: '华东地区',
          kcalTier: 1750,
          approxKcal: 1745,
          desc: '东方膳食模式升级版：清蒸鲈鱼、白灼大虾配糙米饭、蒸山药与水蒸蛋，低脂高鲜',
          oilSaltTip: '全天烹调油约 14g · 以清蒸白灼为主，零勾芡零糖醋',
          herbTip: '优质海产鱼虾富含 Omega-3，有助于抗炎恢复与保护心血管。',
          dishes: {
            breakfast: '纯燕麦片 + 低脂牛奶 + 水煮蛋 2 个 + 圣女果',
            snack: '盐水毛豆仁 + 原味腰果',
            lunch: '糙米杂粮饭 + 清蒸鳕鱼/鲈鱼 200g + 白灼西兰花',
            dinner: '铁棍山药 + 白灼大虾仁 180g + 水蒸蛋羹 + 清烫菠菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'oatmeal_dry', grams: 50 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 },
            { meal: 'breakfast', foodId: 'cherry_tomato', grams: 150 },
            { meal: 'snack', foodId: 'edamame', grams: 120 },
            { meal: 'snack', foodId: 'cashews', grams: 15 },
            { meal: 'lunch', foodId: 'brown_rice', grams: 190 },
            { meal: 'lunch', foodId: 'cod_fish', grams: 200 },
            { meal: 'lunch', foodId: 'broccoli', grams: 200 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'yam', grams: 180 },
            { meal: 'dinner', foodId: 'shrimp_peeled', grams: 180 },
            { meal: 'dinner', foodId: 'steamed_egg_custard', grams: 160 },
            { meal: 'dinner', foodId: 'spinach', grams: 200 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'tpl_1600_nosnack',
          name: '1600 kcal 纯三餐控糖减脂方案（无加餐 · 16+8 友好）',
          source: 'fitness',
          region: 'fitness',
          regionLabel: '健身与外食',
          kcalTier: 1600,
          approxKcal: 1605,
          desc: '专为不喜欢加餐、控糖或轻断食人群设计：全部热量集中三顿正餐，每餐超强饱腹感',
          oilSaltTip: '全天烹调油约 14g · 严格三餐不吃零食，拉长空腹燃脂窗口并减少胰岛素波动',
          herbTip: '若采用 16+8 轻断食，可将早餐顺延为 11:00 首餐，19:00 前完成晚餐。',
          dishes: {
            breakfast: '水煮蛋 2 个 + 纯蛋白 + 全麦吐司 + 脱脂牛奶 + 牛油果',
            lunch: '糙米杂粮饭 + 卤牛腱子 170g + 白灼西兰花 + 口蘑',
            dinner: '蒸红薯 + 嫩煎鸡胸肉 180g + 罗马生菜番茄沙拉'
          },
          items: [
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 },
            { meal: 'breakfast', foodId: 'egg_white', grams: 80 },
            { meal: 'breakfast', foodId: 'whole_wheat_bread', grams: 76 },
            { meal: 'breakfast', foodId: 'skim_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'avocado', grams: 60 },
            { meal: 'lunch', foodId: 'brown_rice', grams: 170 },
            { meal: 'lunch', foodId: 'beef_shank', grams: 170 },
            { meal: 'lunch', foodId: 'broccoli', grams: 200 },
            { meal: 'lunch', foodId: 'shiitake', grams: 120 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'sweet_potato', grams: 180 },
            { meal: 'dinner', foodId: 'chicken_breast', grams: 180 },
            { meal: 'dinner', foodId: 'lettuce_salad', grams: 150 },
            { meal: 'dinner', foodId: 'cherry_tomato', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'tpl_2200_regional_bulk',
          name: '2200 kcal 中式家常干净增肌方案（含练后加餐）',
          source: 'fitness',
          region: 'fitness',
          regionLabel: '健身与外食',
          kcalTier: 2200,
          approxKcal: 2210,
          desc: '东方胃增肌首选：家常番茄炒蛋、酱牛肉米饭、去皮鸡腿配练后香蕉乳清，干净长肌不油腻',
          oilSaltTip: '全天烹调油约 16g · 增肌优先靠干净主食拉升盈余，而非高油外卖',
          herbTip: '训练结束后 45 分钟内补充香蕉 + 乳清蛋白，快速回补肌糖原与氨基酸。',
          dishes: {
            breakfast: '全麦馒头 + 水煮蛋 2 个 + 全脂牛奶 + 番茄炒蛋',
            snack: '练后加餐：乳清蛋白 35g + 香蕉 + 原味核桃仁',
            lunch: '蒸白米饭 240g + 卤牛腱子 180g + 白灼西兰花',
            dinner: '二米饭 200g + 去皮鸡腿肉 180g + 清炒西芹香菇'
          },
          items: [
            { meal: 'breakfast', foodId: 'steamed_bun', grams: 100 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 110 },
            { meal: 'breakfast', foodId: 'whole_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'stir_fry_tomato_egg', grams: 180 },
            { meal: 'snack', foodId: 'whey_protein', grams: 35 },
            { meal: 'snack', foodId: 'banana', grams: 130 },
            { meal: 'snack', foodId: 'walnuts', grams: 15 },
            { meal: 'lunch', foodId: 'white_rice', grams: 240 },
            { meal: 'lunch', foodId: 'beef_shank', grams: 180 },
            { meal: 'lunch', foodId: 'broccoli', grams: 200 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'two_grain_rice', grams: 200 },
            { meal: 'dinner', foodId: 'chicken_thigh', grams: 180 },
            { meal: 'dinner', foodId: 'celery_green', grams: 160 },
            { meal: 'dinner', foodId: 'shiitake', grams: 100 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 8 }
          ]
        },
        // =========================================================
        // 国家卫健委《成人肥胖食养指南（2024年版）》七大地区四季全套扩充 (22套)
        // =========================================================
        {
          id: 'nhc_ne_summer_1400',
          name: '东北夏季清爽水饺减脂 · 1400 kcal（卫健委）',
          source: 'nhc', region: 'northeast', regionLabel: '东北地区', season: 'summer', kcalTier: 1400,
          goalTag: '标准减脂 / 夏季解腻',
          desc: '《成人肥胖食养指南》东北夏季 1400kcal 示范：煮玉米配低脂奶，午餐猪肉蔬菜水饺，晚餐清淡杂粮粥配酸奶。',
          oilSaltTip: '全天限油 15–20g · 盐 < 5g · 水饺蘸醋少油辣子',
          herbTip: '夏季可搭配莲子、百合、枸杞煮粥，清心润燥解暑湿。',
          dishes: {
            breakfast: '甜玉米 + 低脂牛奶 + 水煮蛋 + 西兰花拌木耳',
            snack: '无糖酸奶 + 鸭梨',
            lunch: '猪肉白菜水饺 + 白灼西兰花',
            dinner: '赤小豆杂粮粥 + 嫩豆腐 + 清炒油菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'corn_cob', grams: 150 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'wood_ear', grams: 60 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 100 },
            { meal: 'snack', foodId: 'pear', grams: 180 },
            { meal: 'lunch', foodId: 'dumplings_pork_veg', grams: 220 },
            { meal: 'lunch', foodId: 'broccoli', grams: 160 },
            { meal: 'dinner', foodId: 'multigrain_porridge', grams: 220 },
            { meal: 'dinner', foodId: 'soft_tofu', grams: 100 },
            { meal: 'dinner', foodId: 'spinach', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 8 }
          ]
        },
        {
          id: 'nhc_ne_autumn_1200',
          name: '东北秋季润燥炖菜减脂 · 1200 kcal（卫健委）',
          source: 'nhc', region: 'northeast', regionLabel: '东北地区', season: 'autumn', kcalTier: 1200,
          goalTag: '温和轻减脂 / 秋季润燥',
          desc: '《成人肥胖食养指南》东北秋季 1200kcal 示范：蒸红薯配茶叶蛋豆干，午餐二米饭炖里脊，晚餐小米山药粥配干豆腐蘸酱菜。',
          oilSaltTip: '全天植物油约 15g · 盐 < 5g · 蘸酱菜用低盐稀豆酱',
          herbTip: '秋季气候干燥，配鲜山药、猕猴桃润肺健脾。',
          dishes: {
            breakfast: '蒸红薯 + 低脂牛奶 + 水煮蛋 + 五香豆腐干',
            snack: '猕猴桃',
            lunch: '二米饭 + 猪里脊炖土豆白菜',
            dinner: '小米山药粥 + 东北干豆腐 + 生菜黄瓜'
          },
          items: [
            { meal: 'breakfast', foodId: 'sweet_potato', grams: 140 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'dried_tofu', grams: 50 },
            { meal: 'snack', foodId: 'kiwi_fruit', grams: 150 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 130 },
            { meal: 'lunch', foodId: 'pork_tenderloin', grams: 90 },
            { meal: 'lunch', foodId: 'baby_bokchoy', grams: 160 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'rice_porridge', grams: 200 },
            { meal: 'dinner', foodId: 'yam', grams: 80 },
            { meal: 'dinner', foodId: 'tofu_skin', grams: 60 },
            { meal: 'dinner', foodId: 'cucumber', grams: 120 }
          ]
        },
        {
          id: 'nhc_ne_autumn_1400',
          name: '东北秋季小鸡炖蘑菇减脂 · 1400 kcal（卫健委）',
          source: 'nhc', region: 'northeast', regionLabel: '东北地区', season: 'autumn', kcalTier: 1400,
          goalTag: '标准减脂 / 东北特色',
          desc: '《成人肥胖食养指南》东北秋季 1400kcal 示范：杂粮花卷配低脂奶，午餐去皮鸡肉炖蘑菇，晚餐玉米面窝头配清蒸鲈鱼。',
          oilSaltTip: '全天植物油约 15–20g · 小鸡炖蘑菇务必去鸡皮撇浮油',
          herbTip: '配生姜、鸭梨温中润燥，秋补不长胖。',
          dishes: {
            breakfast: '玉米面花卷 + 低脂牛奶 + 凉拌木耳',
            snack: '鸭梨 + 无糖酸奶',
            lunch: '二米饭 + 去皮鸡肉炖香菇 + 清炒蔬菜',
            dinner: '玉米面窝头 + 清蒸鲈鱼 + 黄瓜胡萝卜丝'
          },
          items: [
            { meal: 'breakfast', foodId: 'corn_bun', grams: 80 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'wood_ear', grams: 60 },
            { meal: 'snack', foodId: 'pear', grams: 180 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 100 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 140 },
            { meal: 'lunch', foodId: 'chicken_thigh', grams: 100 },
            { meal: 'lunch', foodId: 'shiitake', grams: 100 },
            { meal: 'lunch', foodId: 'baby_bokchoy', grams: 150 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'corn_bun', grams: 75 },
            { meal: 'dinner', foodId: 'cod_fish', grams: 110 },
            { meal: 'dinner', foodId: 'celtuce_carrot', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 }
          ]
        },
        {
          id: 'nhc_nw_summer_1400',
          name: '西北夏季荞麦凉面减脂 · 1400 kcal（卫健委）',
          source: 'nhc', region: 'northwest', regionLabel: '西北地区', season: 'summer', kcalTier: 1400,
          goalTag: '标准减脂 / 夏季清爽',
          desc: '《成人肥胖食养指南》西北夏季 1400kcal 示范：杂粮花卷配蛋羹，午餐清爽鸡丝荞麦面，晚餐清炒时蔬配豆腐。',
          oilSaltTip: '全天限油 15g · 西北面食改油泼为醋蒜香菜拌，减少 150+ kcal 隐形油',
          herbTip: '西北气候干燥，每日务必足量饮水 2000mL 以上。',
          dishes: {
            breakfast: '杂粮花卷 + 水蒸蛋羹 + 无糖豆浆',
            snack: '无糖酸奶 + 圣女果',
            lunch: '鸡胸肉荞麦凉面 + 黄瓜丝 + 凉拌海带',
            dinner: '蒸土豆 + 卤牛腱子 + 清炒西芹'
          },
          items: [
            { meal: 'breakfast', foodId: 'corn_bun', grams: 80 },
            { meal: 'breakfast', foodId: 'steamed_egg_custard', grams: 130 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 250 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 100 },
            { meal: 'snack', foodId: 'cherry_tomato', grams: 150 },
            { meal: 'lunch', foodId: 'soba_noodles', grams: 200 },
            { meal: 'lunch', foodId: 'chicken_breast', grams: 100 },
            { meal: 'lunch', foodId: 'cucumber', grams: 120 },
            { meal: 'lunch', foodId: 'kelp', grams: 80 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 6 },
            { meal: 'dinner', foodId: 'potato_steamed', grams: 150 },
            { meal: 'dinner', foodId: 'beef_shank', grams: 90 },
            { meal: 'dinner', foodId: 'celery_green', grams: 160 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'nhc_nw_autumn_1200',
          name: '西北秋季牛羊杂粮轻减 · 1200 kcal（卫健委）',
          source: 'nhc', region: 'northwest', regionLabel: '西北地区', season: 'autumn', kcalTier: 1200,
          goalTag: '小基数减脂 / 粗细搭配',
          desc: '《成人肥胖食养指南》西北秋季 1200kcal 示范：煮玉米配鸡蛋牛奶，午餐瘦牛肉配黑木耳胡萝卜，晚餐小米粥配瘦羊肉片汤。',
          oilSaltTip: '全天植物油 12g · 盐 < 5g · 选用纯瘦牛羊肉剔除肥膘',
          herbTip: '配少量生姜、白萝卜同炖，顺气消积不燥热。',
          dishes: {
            breakfast: '煮甜玉米 + 水煮蛋 + 低脂牛奶',
            snack: '鸭梨 + 原味腰果',
            lunch: '糙米饭 + 卤牛腱子 + 凉拌黑木耳胡萝卜',
            dinner: '小米粥 + 清汤瘦羊肉白萝卜 + 清烫菠菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'corn_cob', grams: 150 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'snack', foodId: 'pear', grams: 150 },
            { meal: 'snack', foodId: 'cashews', grams: 10 },
            { meal: 'lunch', foodId: 'brown_rice', grams: 120 },
            { meal: 'lunch', foodId: 'beef_shank', grams: 85 },
            { meal: 'lunch', foodId: 'wood_ear', grams: 70 },
            { meal: 'lunch', foodId: 'celtuce_carrot', grams: 120 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 6 },
            { meal: 'dinner', foodId: 'rice_porridge', grams: 200 },
            { meal: 'dinner', foodId: 'lamb_lean', grams: 70 },
            { meal: 'dinner', foodId: 'white_radish', grams: 150 },
            { meal: 'dinner', foodId: 'spinach', grams: 120 }
          ]
        },
        {
          id: 'nhc_nw_winter_1600',
          name: '西北冬季清汤牛肉暖身 · 1600 kcal（卫健委）',
          source: 'nhc', region: 'northwest', regionLabel: '西北地区', season: 'winter', kcalTier: 1600,
          goalTag: '减脂饱腹 / 冬季温补',
          desc: '《成人肥胖食养指南》西北冬季 1600kcal 示范：全麦馒头配牛奶鸡蛋，午餐清汤牛肉面加卤牛肉，晚餐羊肉白萝卜汤配杂粮饭。',
          oilSaltTip: '全天油 < 20g · 清汤面少喝表面红油，优先吃菜与瘦肉',
          herbTip: '冬季温阳散寒，白萝卜配羊肉解腻助消化。',
          dishes: {
            breakfast: '全麦馒头 + 水煮蛋 + 低脂牛奶 + 凉拌西芹',
            snack: '橙子 + 原味巴旦木',
            lunch: '清汤牛肉面（少油）+ 卤牛腱子 + 白灼西兰花',
            dinner: '二米饭 + 清汤羊肉白萝卜 + 清炒菠菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'steamed_bun', grams: 80 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'celery_green', grams: 120 },
            { meal: 'snack', foodId: 'orange_citrus', grams: 180 },
            { meal: 'snack', foodId: 'almonds', grams: 12 },
            { meal: 'lunch', foodId: 'beef_noodle_clear', grams: 420 },
            { meal: 'lunch', foodId: 'beef_shank', grams: 80 },
            { meal: 'lunch', foodId: 'broccoli', grams: 150 },
            { meal: 'dinner', foodId: 'two_grain_rice', grams: 130 },
            { meal: 'dinner', foodId: 'lamb_lean', grams: 90 },
            { meal: 'dinner', foodId: 'white_radish', grams: 180 },
            { meal: 'dinner', foodId: 'spinach', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 8 }
          ]
        },
        {
          id: 'nhc_nc_spring_1200',
          name: '华北春季全麦轻减脂 · 1200 kcal（卫健委）',
          source: 'nhc', region: 'north', regionLabel: '华北地区', season: 'spring', kcalTier: 1200,
          goalTag: '小基数减脂 / 粗细面食',
          desc: '《成人肥胖食养指南》华北春季 1200kcal 示范：全麦馒头配蛋奶，午餐二米饭配清蒸草鱼，晚餐山药粥配嫩豆腐炒菠菜。',
          oilSaltTip: '全天油 14g · 华北地区增加水产与深色绿叶菜比例，补足钙与膳食纤维',
          herbTip: '春季宜清淡养肝，搭配铁棍山药健脾和胃。',
          dishes: {
            breakfast: '全麦馒头 + 水煮蛋 + 脱脂牛奶 + 凉拌黄瓜',
            snack: '苹果',
            lunch: '二米饭 + 清蒸草鱼 + 白灼菠菜',
            dinner: '山药杂粮粥 + 嫩豆腐 + 清炒西兰花'
          },
          items: [
            { meal: 'breakfast', foodId: 'steamed_bun', grams: 75 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'skim_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'cucumber', grams: 100 },
            { meal: 'snack', foodId: 'apple', grams: 180 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 130 },
            { meal: 'lunch', foodId: 'grass_carp', grams: 120 },
            { meal: 'lunch', foodId: 'spinach', grams: 180 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'multigrain_porridge', grams: 200 },
            { meal: 'dinner', foodId: 'yam', grams: 90 },
            { meal: 'dinner', foodId: 'soft_tofu', grams: 120 },
            { meal: 'dinner', foodId: 'broccoli', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'nhc_nc_summer_1400',
          name: '华北夏季凉面控油减脂 · 1400 kcal（卫健委）',
          source: 'nhc', region: 'north', regionLabel: '华北地区', season: 'summer', kcalTier: 1400,
          goalTag: '标准减脂 / 夏季解暑',
          desc: '《成人肥胖食养指南》华北夏季 1400kcal 示范：杂粮煎饼配无糖豆浆，午餐鸡丝荞麦凉面配海带，晚餐白灼虾仁配时蔬。',
          oilSaltTip: '全天油 15g · 煎饼不刷甜面酱/薄脆，凉面少放芝麻酱',
          herbTip: '夏季配黄瓜、鸭梨、海带清热利水。',
          dishes: {
            breakfast: '杂粮煎饼 + 水煮蛋 + 无糖豆浆',
            snack: '鸭梨 + 无糖酸奶',
            lunch: '荞麦面 + 鸡胸肉丝 + 黄瓜 + 凉拌海带丝',
            dinner: '蒸红薯 + 白灼大虾仁 + 清炒油麦菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'multigrain_pancake', grams: 80 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 250 },
            { meal: 'snack', foodId: 'pear', grams: 160 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 100 },
            { meal: 'lunch', foodId: 'soba_noodles', grams: 180 },
            { meal: 'lunch', foodId: 'chicken_breast', grams: 110 },
            { meal: 'lunch', foodId: 'cucumber', grams: 120 },
            { meal: 'lunch', foodId: 'kelp', grams: 80 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 6 },
            { meal: 'dinner', foodId: 'sweet_potato', grams: 150 },
            { meal: 'dinner', foodId: 'shrimp_peeled', grams: 130 },
            { meal: 'dinner', foodId: 'choy_sum', grams: 180 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'nhc_nc_autumn_1600',
          name: '华北秋季酱牛肉粗粮餐 · 1600 kcal（卫健委）',
          source: 'nhc', region: 'north', regionLabel: '华北地区', season: 'autumn', kcalTier: 1600,
          goalTag: '标准减脂 / 高饱腹家常',
          desc: '《成人肥胖食养指南》华北秋季 1600kcal 示范：玉米窝头配鸡蛋牛奶，午餐酱牛肉配少油番茄炒蛋，晚餐山药粥配干豆腐时蔬。',
          oilSaltTip: '全天油 18g · 酱牛肉自带咸味，配菜少盐平衡钠摄入',
          herbTip: '秋季搭配苹果、铁棍山药润燥养阴。',
          dishes: {
            breakfast: '玉米面窝头 + 水煮蛋 + 低脂牛奶 + 圣女果',
            snack: '苹果 + 原味核桃仁',
            lunch: '二米饭 + 酱牛肉 + 少油番茄炒蛋 + 白灼西兰花',
            dinner: '小米山药粥 + 五香豆腐干 + 清炒西芹香菇'
          },
          items: [
            { meal: 'breakfast', foodId: 'corn_bun', grams: 90 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'cherry_tomato', grams: 100 },
            { meal: 'snack', foodId: 'apple', grams: 180 },
            { meal: 'snack', foodId: 'walnuts', grams: 12 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 160 },
            { meal: 'lunch', foodId: 'beef_shank', grams: 110 },
            { meal: 'lunch', foodId: 'stir_fry_tomato_egg', grams: 160 },
            { meal: 'lunch', foodId: 'broccoli', grams: 150 },
            { meal: 'dinner', foodId: 'rice_porridge', grams: 200 },
            { meal: 'dinner', foodId: 'yam', grams: 100 },
            { meal: 'dinner', foodId: 'dried_tofu', grams: 60 },
            { meal: 'dinner', foodId: 'celery_green', grams: 140 },
            { meal: 'dinner', foodId: 'shiitake', grams: 80 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'nhc_nc_winter_1600',
          name: '华北冬季水饺鲫鱼暖身 · 1600 kcal（卫健委）',
          source: 'nhc', region: 'north', regionLabel: '华北地区', season: 'winter', kcalTier: 1600,
          goalTag: '减脂保肌 / 冬季温补',
          desc: '《成人肥胖食养指南》华北冬季 1600kcal 示范：全麦吐司蛋奶早餐，午餐三鲜水饺配蔬菜，晚餐鲫鱼豆腐汤配杂粮饭。',
          oilSaltTip: '全天油 18g · 盐 < 5g · 饺子配大份绿叶菜放慢升糖速度',
          herbTip: '冬季暖身优先选高蛋白鱼汤，暖胃同时低脂高饱腹。',
          dishes: {
            breakfast: '全麦吐司 + 水煮蛋 + 低脂牛奶 + 凉拌菠菜',
            snack: '橙子 + 无糖酸奶',
            lunch: '猪肉白菜水饺 + 白灼娃娃菜 + 卤牛腱',
            dinner: '二米饭 + 鲫鱼豆腐汤 + 清炒西芹'
          },
          items: [
            { meal: 'breakfast', foodId: 'whole_wheat_bread', grams: 76 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'spinach', grams: 120 },
            { meal: 'snack', foodId: 'orange_citrus', grams: 180 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 100 },
            { meal: 'lunch', foodId: 'dumplings_pork_veg', grams: 220 },
            { meal: 'lunch', foodId: 'baby_bokchoy', grams: 160 },
            { meal: 'lunch', foodId: 'beef_shank', grams: 60 },
            { meal: 'dinner', foodId: 'two_grain_rice', grams: 130 },
            { meal: 'dinner', foodId: 'crucian_carp', grams: 130 },
            { meal: 'dinner', foodId: 'soft_tofu', grams: 100 },
            { meal: 'dinner', foodId: 'celery_green', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 8 }
          ]
        },
        {
          id: 'nhc_ec_summer_1400',
          name: '华东夏季江南河鲜瓜果 · 1400 kcal（卫健委）',
          source: 'nhc', region: 'east', regionLabel: '华东地区', season: 'summer', kcalTier: 1400,
          goalTag: '标准减脂 / 江南清淡',
          desc: '《成人肥胖食养指南》华东夏季 1400kcal 示范：蒸紫薯山药配脱脂奶，午餐盐水毛豆配白灼大虾，晚餐清炖冬瓜配巴沙鱼。',
          oilSaltTip: '全天油 15g · 延续江南东方健康膳食，蒸煮白灼少油少糖',
          herbTip: '夏季冬瓜、毛豆仁利水消肿，清淡不腻。',
          dishes: {
            breakfast: '蒸红薯/紫薯 + 铁棍山药 + 水煮蛋 + 脱脂牛奶',
            snack: '猕猴桃 + 盐水毛豆仁',
            lunch: '糙米饭 + 白灼大虾仁 + 白灼芦笋',
            dinner: '二米饭 + 清蒸巴沙鱼 + 清炖冬瓜 + 嫩豆腐'
          },
          items: [
            { meal: 'breakfast', foodId: 'sweet_potato', grams: 100 },
            { meal: 'breakfast', foodId: 'yam', grams: 80 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'skim_milk', grams: 250 },
            { meal: 'snack', foodId: 'kiwi_fruit', grams: 150 },
            { meal: 'snack', foodId: 'edamame', grams: 80 },
            { meal: 'lunch', foodId: 'brown_rice', grams: 150 },
            { meal: 'lunch', foodId: 'shrimp_peeled', grams: 150 },
            { meal: 'lunch', foodId: 'asparagus', grams: 160 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'two_grain_rice', grams: 120 },
            { meal: 'dinner', foodId: 'basa_fish', grams: 150 },
            { meal: 'dinner', foodId: 'winter_melon', grams: 200 },
            { meal: 'dinner', foodId: 'soft_tofu', grams: 100 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'nhc_ec_autumn_1600',
          name: '华东秋季鲜美鲈鱼减脂 · 1600 kcal（卫健委）',
          source: 'nhc', region: 'east', regionLabel: '华东地区', season: 'autumn', kcalTier: 1600,
          goalTag: '标准减脂 / 优质水产',
          desc: '《成人肥胖食养指南》华东秋季 1600kcal 示范：早餐虾仁小馄饨配蛋，午餐清蒸鲈鱼配糙米芦笋，晚餐香菇油菜配瘦肉蒸芋头。',
          oilSaltTip: '全天油 18g · 江南菜肴烹饪切忌额外放白糖提鲜',
          herbTip: '秋季配鸭梨、蒸芋头、香菇滋阴润燥。',
          dishes: {
            breakfast: '清汤虾仁小馄饨 + 水煮蛋 + 无糖豆浆',
            snack: '鸭梨 + 原味巴旦木',
            lunch: '糙米饭 + 清蒸鲈鱼/鳕鱼 + 白灼芦笋 + 香菇',
            dinner: '蒸芋头 + 猪里脊肉 + 清炒菠菜/油菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'shrimp_wonton', grams: 240 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 250 },
            { meal: 'snack', foodId: 'pear', grams: 180 },
            { meal: 'snack', foodId: 'almonds', grams: 12 },
            { meal: 'lunch', foodId: 'brown_rice', grams: 160 },
            { meal: 'lunch', foodId: 'cod_fish', grams: 160 },
            { meal: 'lunch', foodId: 'asparagus', grams: 160 },
            { meal: 'lunch', foodId: 'shiitake', grams: 100 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'taro_steamed', grams: 180 },
            { meal: 'dinner', foodId: 'pork_tenderloin', grams: 110 },
            { meal: 'dinner', foodId: 'spinach', grams: 180 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 7 }
          ]
        },
        {
          id: 'nhc_ec_winter_1600',
          name: '华东冬季暖胃鱼汤减脂 · 1600 kcal（卫健委）',
          source: 'nhc', region: 'east', regionLabel: '华东地区', season: 'winter', kcalTier: 1600,
          goalTag: '减脂保肌 / 冬季温补',
          desc: '《成人肥胖食养指南》华东冬季 1600kcal 示范：燕麦牛奶暖早餐，午餐鲫鱼豆腐汤配二米饭，晚餐香煎三文鱼配西兰花。',
          oilSaltTip: '全天油 15g（三文鱼自带 Omega-3 优质脂肪，煎制无需多放油）',
          herbTip: '冬季选鱼虾与核桃仁补充不饱和脂肪酸，抗寒护心血管。',
          dishes: {
            breakfast: '纯燕麦片 + 低脂牛奶 + 水煮蛋',
            snack: '橙子 + 原味核桃仁',
            lunch: '二米饭 + 鲫鱼豆腐汤 + 白灼广东菜心',
            dinner: '糙米饭 + 香煎三文鱼 + 白灼西兰花'
          },
          items: [
            { meal: 'breakfast', foodId: 'oatmeal_dry', grams: 45 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'snack', foodId: 'orange_citrus', grams: 180 },
            { meal: 'snack', foodId: 'walnuts', grams: 12 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 160 },
            { meal: 'lunch', foodId: 'crucian_carp', grams: 150 },
            { meal: 'lunch', foodId: 'soft_tofu', grams: 100 },
            { meal: 'lunch', foodId: 'choy_sum', grams: 180 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 6 },
            { meal: 'dinner', foodId: 'brown_rice', grams: 130 },
            { meal: 'dinner', foodId: 'salmon', grams: 120 },
            { meal: 'dinner', foodId: 'broccoli', grams: 180 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 4 }
          ]
        },
        {
          id: 'nhc_cc_spring_1200',
          name: '华中春季清淡米面轻减 · 1200 kcal（卫健委）',
          source: 'nhc', region: 'central', regionLabel: '华中地区', season: 'spring', kcalTier: 1200,
          goalTag: '小基数减脂 / 控油鲜香',
          desc: '《成人肥胖食养指南》华中春季 1200kcal 示范：杂粮粥配水蒸蛋羹，午餐米饭配瘦肉炒西芹，晚餐蒸山药配清蒸草鱼。',
          oilSaltTip: '全天油 14g · 华中家常小炒改宽油为“水油焖炒”控油提鲜',
          herbTip: '春季配山药、橙子、时令绿叶菜疏肝健脾。',
          dishes: {
            breakfast: '杂粮粥 + 水蒸蛋羹 + 凉拌黄瓜',
            snack: '橙子',
            lunch: '白米饭 + 猪里脊炒西芹 + 清烫菠菜',
            dinner: '铁棍山药 + 清蒸草鱼 + 白灼娃娃菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'multigrain_porridge', grams: 220 },
            { meal: 'breakfast', foodId: 'steamed_egg_custard', grams: 130 },
            { meal: 'breakfast', foodId: 'cucumber', grams: 120 },
            { meal: 'snack', foodId: 'orange_citrus', grams: 180 },
            { meal: 'lunch', foodId: 'white_rice', grams: 130 },
            { meal: 'lunch', foodId: 'pork_tenderloin', grams: 95 },
            { meal: 'lunch', foodId: 'celery_green', grams: 150 },
            { meal: 'lunch', foodId: 'spinach', grams: 120 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'yam', grams: 150 },
            { meal: 'dinner', foodId: 'grass_carp', grams: 120 },
            { meal: 'dinner', foodId: 'baby_bokchoy', grams: 180 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'nhc_cc_summer_1400',
          name: '华中夏季祛湿轻负担 · 1400 kcal（卫健委）',
          source: 'nhc', region: 'central', regionLabel: '华中地区', season: 'summer', kcalTier: 1400,
          goalTag: '标准减脂 / 夏季解暑',
          desc: '《成人肥胖食养指南》华中夏季 1400kcal 示范：甜玉米配蛋奶，午餐清蒸巴沙鱼配凉拌木耳，晚餐赤小豆杂粮粥配白灼虾。',
          oilSaltTip: '全天油 15g · 华中夏季湿热，减少辛辣重油夜宵，优选蒸煮凉拌',
          herbTip: '赤小豆杂粮粥配冬瓜，健脾祛湿消水肿。',
          dishes: {
            breakfast: '甜玉米 + 水煮蛋 + 脱脂牛奶',
            snack: '无糖酸奶 + 蓝莓',
            lunch: '二米饭 + 清蒸巴沙鱼 + 凉拌黑木耳黄瓜',
            dinner: '赤小豆杂粮粥 + 白灼大虾仁 + 清炖冬瓜'
          },
          items: [
            { meal: 'breakfast', foodId: 'corn_cob', grams: 160 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'skim_milk', grams: 250 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 120 },
            { meal: 'snack', foodId: 'blueberry', grams: 80 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 150 },
            { meal: 'lunch', foodId: 'basa_fish', grams: 160 },
            { meal: 'lunch', foodId: 'wood_ear', grams: 80 },
            { meal: 'lunch', foodId: 'cucumber', grams: 120 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'multigrain_porridge', grams: 220 },
            { meal: 'dinner', foodId: 'shrimp_peeled', grams: 140 },
            { meal: 'dinner', foodId: 'winter_melon', grams: 200 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 }
          ]
        },
        {
          id: 'nhc_cc_autumn_1600',
          name: '华中秋季鱼米润燥餐 · 1600 kcal（卫健委）',
          source: 'nhc', region: 'central', regionLabel: '华中地区', season: 'autumn', kcalTier: 1600,
          goalTag: '标准减脂 / 均衡饱腹',
          desc: '《成人肥胖食养指南》华中秋季 1600kcal 示范：全麦馒头配蛋豆浆，午餐二米饭配清炖草鱼香菇，晚餐蒸芋头配去皮鸡腿肉。',
          oilSaltTip: '全天油 18g · 盐 < 5g · 鱼米之乡以淡水鱼和瘦禽为主力蛋白',
          herbTip: '秋季配鸭梨、香菇、芋头滋阴润肺。',
          dishes: {
            breakfast: '全麦馒头 + 水煮蛋 + 无糖豆浆 + 圣女果',
            snack: '鸭梨 + 原味巴旦木',
            lunch: '二米饭 + 清炖草鱼 + 香菇炒油菜',
            dinner: '蒸芋头 + 去皮鸡腿肉 + 白灼西兰花'
          },
          items: [
            { meal: 'breakfast', foodId: 'steamed_bun', grams: 85 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 300 },
            { meal: 'breakfast', foodId: 'cherry_tomato', grams: 100 },
            { meal: 'snack', foodId: 'pear', grams: 180 },
            { meal: 'snack', foodId: 'almonds', grams: 12 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 160 },
            { meal: 'lunch', foodId: 'grass_carp', grams: 160 },
            { meal: 'lunch', foodId: 'shiitake', grams: 100 },
            { meal: 'lunch', foodId: 'spinach', grams: 160 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 8 },
            { meal: 'dinner', foodId: 'taro_steamed', grams: 180 },
            { meal: 'dinner', foodId: 'chicken_thigh', grams: 130 },
            { meal: 'dinner', foodId: 'broccoli', grams: 180 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 7 }
          ]
        },
        {
          id: 'nhc_cc_winter_1600',
          name: '华中冬季牛腱萝卜暖锅 · 1600 kcal（卫健委）',
          source: 'nhc', region: 'central', regionLabel: '华中地区', season: 'winter', kcalTier: 1600,
          goalTag: '减脂保肌 / 冬季暖胃',
          desc: '《成人肥胖食养指南》华中冬季 1600kcal 示范：小米山药粥配蛋奶，午餐卤牛腱配白萝卜豆腐汤，晚餐杂粮饭配清蒸鲈鱼。',
          oilSaltTip: '全天油 18g · 冬季炖汤撇油控盐，暖身不增脂',
          herbTip: '白萝卜配牛肉健脾消食，山药暖胃益气。',
          dishes: {
            breakfast: '小米粥 + 铁棍山药 + 水煮蛋 + 低脂牛奶',
            snack: '苹果 + 无糖酸奶',
            lunch: '二米饭 + 卤牛腱子 + 白萝卜嫩豆腐汤 + 白灼西兰花',
            dinner: '糙米饭 + 清蒸鲈鱼 + 清炒娃娃菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'rice_porridge', grams: 220 },
            { meal: 'breakfast', foodId: 'yam', grams: 100 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'snack', foodId: 'apple', grams: 180 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 100 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 160 },
            { meal: 'lunch', foodId: 'beef_shank', grams: 120 },
            { meal: 'lunch', foodId: 'white_radish', grams: 160 },
            { meal: 'lunch', foodId: 'soft_tofu', grams: 100 },
            { meal: 'lunch', foodId: 'broccoli', grams: 150 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'brown_rice', grams: 130 },
            { meal: 'dinner', foodId: 'cod_fish', grams: 140 },
            { meal: 'dinner', foodId: 'baby_bokchoy', grams: 180 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'nhc_sw_spring_1200',
          name: '西南春季鲜辣轻减脂 · 1200 kcal（卫健委）',
          source: 'nhc', region: 'southwest', regionLabel: '西南地区', season: 'spring', kcalTier: 1200,
          goalTag: '小基数减脂 / 控油鲜香',
          desc: '《成人肥胖食养指南》西南春季 1200kcal 示范：用鲜小米辣/姜蒜醋提味替代红油重油，搭配嫩豆腐、瘦肉与莴笋丝。',
          oilSaltTip: '全天油 13g · 西南减脂关键：戒红油锅底与泡菜高钠，用鲜椒蒜蓉提香',
          herbTip: '春季配莴笋、猕猴桃、嫩豆腐清热爽口。',
          dishes: {
            breakfast: '杂粮粥 + 水煮蛋 + 无糖豆浆',
            snack: '猕猴桃',
            lunch: '二米饭 + 猪里脊炒莴笋丝 + 凉拌黄瓜',
            dinner: '蒸红薯 + 嫩豆腐白灼虾仁 + 清烫菠菜'
          },
          items: [
            { meal: 'breakfast', foodId: 'multigrain_porridge', grams: 200 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 250 },
            { meal: 'snack', foodId: 'kiwi_fruit', grams: 150 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 130 },
            { meal: 'lunch', foodId: 'pork_tenderloin', grams: 90 },
            { meal: 'lunch', foodId: 'celtuce_carrot', grams: 160 },
            { meal: 'lunch', foodId: 'cucumber', grams: 100 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'sweet_potato', grams: 130 },
            { meal: 'dinner', foodId: 'soft_tofu', grams: 100 },
            { meal: 'dinner', foodId: 'shrimp_peeled', grams: 120 },
            { meal: 'dinner', foodId: 'spinach', grams: 150 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 }
          ]
        },
        {
          id: 'nhc_sw_winter_1600',
          name: '西南冬季清汤暖锅减脂 · 1600 kcal（卫健委）',
          source: 'nhc', region: 'southwest', regionLabel: '西南地区', season: 'winter', kcalTier: 1600,
          goalTag: '标准减脂 / 冬季祛寒',
          desc: '《成人肥胖食养指南》西南冬季 1600kcal 示范：蒸红薯蛋奶早餐，午餐瘦牛肉萝卜菌菇清汤锅，晚餐杂粮饭配嫩鸡胸炒西芹。',
          oilSaltTip: '全天油 16g · 清汤锅蘸料用蒜泥+小米辣+醋+生抽，少香油麻酱',
          herbTip: '西南冬季阴冷潮湿，用生姜、菌菇、白萝卜暖胃祛湿。',
          dishes: {
            breakfast: '蒸红薯 + 水煮蛋 + 低脂牛奶 + 凉拌木耳',
            snack: '橙子 + 原味核桃仁',
            lunch: '二米饭 + 瘦牛肉白萝卜金针菇清汤锅 + 娃娃菜',
            dinner: '糙米饭 + 嫩煎鸡胸肉 + 清炒西芹香菇'
          },
          items: [
            { meal: 'breakfast', foodId: 'sweet_potato', grams: 150 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'breakfast', foodId: 'wood_ear', grams: 60 },
            { meal: 'snack', foodId: 'orange_citrus', grams: 180 },
            { meal: 'snack', foodId: 'walnuts', grams: 12 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 150 },
            { meal: 'lunch', foodId: 'beef_lean', grams: 120 },
            { meal: 'lunch', foodId: 'white_radish', grams: 160 },
            { meal: 'lunch', foodId: 'enoki', grams: 100 },
            { meal: 'lunch', foodId: 'baby_bokchoy', grams: 150 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'brown_rice', grams: 130 },
            { meal: 'dinner', foodId: 'chicken_breast', grams: 130 },
            { meal: 'dinner', foodId: 'celery_green', grams: 140 },
            { meal: 'dinner', foodId: 'shiitake', grams: 80 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'nhc_sc_spring_1200',
          name: '华南春季祛湿白灼轻减 · 1200 kcal（卫健委）',
          source: 'nhc', region: 'south', regionLabel: '华南地区', season: 'spring', kcalTier: 1200,
          goalTag: '小基数减脂 / 广式清淡',
          desc: '《成人肥胖食养指南》华南春季 1200kcal 示范：蒸芋头配脱脂奶，午餐白灼大虾配广东菜心，晚餐清炖冬瓜巴沙鱼。',
          oilSaltTip: '全天油 12g · 华南春季回南天湿气重，白灼清蒸最易坚持且低脂',
          herbTip: '可配赤小豆、薏苡仁、茯苓煮水或杂粮粥健脾祛湿。',
          dishes: {
            breakfast: '蒸芋头 + 水煮蛋 + 脱脂牛奶',
            snack: '苹果',
            lunch: '糙米饭 + 白灼大虾仁 + 白灼广东菜心',
            dinner: '赤小豆杂粮粥 + 清蒸巴沙鱼 + 清炖冬瓜'
          },
          items: [
            { meal: 'breakfast', foodId: 'taro_steamed', grams: 140 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'skim_milk', grams: 250 },
            { meal: 'snack', foodId: 'apple', grams: 180 },
            { meal: 'lunch', foodId: 'brown_rice', grams: 130 },
            { meal: 'lunch', foodId: 'shrimp_peeled', grams: 150 },
            { meal: 'lunch', foodId: 'choy_sum', grams: 200 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 6 },
            { meal: 'dinner', foodId: 'multigrain_porridge', grams: 200 },
            { meal: 'dinner', foodId: 'basa_fish', grams: 140 },
            { meal: 'dinner', foodId: 'winter_melon', grams: 200 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 5 }
          ]
        },
        {
          id: 'nhc_sc_autumn_1600',
          name: '华南秋季润肺清汤减脂 · 1600 kcal（卫健委）',
          source: 'nhc', region: 'south', regionLabel: '华南地区', season: 'autumn', kcalTier: 1600,
          goalTag: '标准减脂 / 广式煲汤',
          desc: '《成人肥胖食养指南》华南秋季 1600kcal 示范：早餐虾仁小馄饨配蛋，午餐清蒸鳕鱼配冬瓜海米汤，晚餐去皮鸡腿肉配白灼菜心。',
          oilSaltTip: '全天油 15g · 老火汤改清炖快汤，撇净油花且先喝清汤再吃菜肉',
          herbTip: '秋季配鸭梨、冬瓜、海米润肺生津。',
          dishes: {
            breakfast: '清汤虾仁小馄饨 + 水煮蛋 + 无糖豆浆',
            snack: '鸭梨 + 无糖酸奶',
            lunch: '二米饭 + 清蒸鳕鱼/鲈鱼 + 冬瓜海米汤 + 白灼菜心',
            dinner: '糙米饭 + 去皮鸡腿肉 + 白灼西兰花'
          },
          items: [
            { meal: 'breakfast', foodId: 'shrimp_wonton', grams: 240 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'soy_milk', grams: 250 },
            { meal: 'snack', foodId: 'pear', grams: 180 },
            { meal: 'snack', foodId: 'greek_yogurt', grams: 120 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 160 },
            { meal: 'lunch', foodId: 'cod_fish', grams: 160 },
            { meal: 'lunch', foodId: 'winter_melon', grams: 180 },
            { meal: 'lunch', foodId: 'dried_shrimp', grams: 10 },
            { meal: 'lunch', foodId: 'choy_sum', grams: 180 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'brown_rice', grams: 140 },
            { meal: 'dinner', foodId: 'chicken_thigh', grams: 140 },
            { meal: 'dinner', foodId: 'broccoli', grams: 180 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        },
        {
          id: 'nhc_sc_winter_1600',
          name: '华南冬季山药煲汤减脂 · 1600 kcal（卫健委）',
          source: 'nhc', region: 'south', regionLabel: '华南地区', season: 'winter', kcalTier: 1600,
          goalTag: '标准减脂 / 冬季滋润',
          desc: '《成人肥胖食养指南》华南冬季 1600kcal 示范：全麦吐司蛋奶早餐，午餐铁棍山药白萝卜瘦肉汤，晚餐白灼大虾配广式菜心。',
          oilSaltTip: '全天油 16g · 煲汤选纯瘦里脊或去皮禽肉，杜绝猪骨厚油层',
          herbTip: '华南冬季温补而不燥，铁棍山药配橙子健脾益气。',
          dishes: {
            breakfast: '全麦吐司 + 水煮蛋 + 低脂牛奶',
            snack: '橙子 + 原味巴旦木',
            lunch: '二米饭 + 猪里脊山药白萝卜汤 + 白灼西兰花',
            dinner: '糙米饭 + 白灼大虾仁 + 白灼广东菜心 + 嫩豆腐'
          },
          items: [
            { meal: 'breakfast', foodId: 'whole_wheat_bread', grams: 76 },
            { meal: 'breakfast', foodId: 'boiled_egg', grams: 55 },
            { meal: 'breakfast', foodId: 'lowfat_milk', grams: 250 },
            { meal: 'snack', foodId: 'orange_citrus', grams: 180 },
            { meal: 'snack', foodId: 'almonds', grams: 12 },
            { meal: 'lunch', foodId: 'two_grain_rice', grams: 160 },
            { meal: 'lunch', foodId: 'pork_tenderloin', grams: 120 },
            { meal: 'lunch', foodId: 'yam', grams: 120 },
            { meal: 'lunch', foodId: 'white_radish', grams: 150 },
            { meal: 'lunch', foodId: 'broccoli', grams: 160 },
            { meal: 'lunch', foodId: 'olive_oil', grams: 7 },
            { meal: 'dinner', foodId: 'brown_rice', grams: 130 },
            { meal: 'dinner', foodId: 'shrimp_peeled', grams: 150 },
            { meal: 'dinner', foodId: 'choy_sum', grams: 180 },
            { meal: 'dinner', foodId: 'soft_tofu', grams: 100 },
            { meal: 'dinner', foodId: 'olive_oil', grams: 6 }
          ]
        }
      ];

      const SEASON_LABELS = {
        all: '全部季节',
        spring: '春季',
        summer: '夏季',
        autumn: '秋季',
        winter: '冬季'
      };

      const DIET_FLAVOR_LABELS = {
        balanced: '均衡家常（大众适配）',
        light: '清淡蒸煮 / 煲汤少油',
        savory: '鲜香微辣 / 炖卤下饭',
        quick: '快手免厨 / 外食便利店'
      };

      const DIET_STAPLE_LABELS = {
        mixed: '米面粗粮皆可',
        rice: '偏爱米饭 / 杂粮粥粉',
        noodle: '偏爱面食 / 馒头煎饼',
        low_gi: '偏爱粗粮 / 薯芋低GI'
      };

      const DIET_SNACK_LABELS = {
        auto: '智能判定（按预算/训练日）',
        with_snack: '含加餐（三餐 + 下午/练后）',
        no_snack: '纯三餐不加餐（控糖/16+8）'
      };

      const DIET_TEMPLATE_META = {
        nhc_ne_1200: { flavors: ['balanced', 'savory'], staples: ['mixed', 'noodle', 'rice'], goals: ['std_cut', 'mild_cut'], season: 'spring' },
        nhc_ne_1400: { flavors: ['savory', 'balanced'], staples: ['noodle', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'winter' },
        nhc_ne_1600: { flavors: ['savory', 'balanced'], staples: ['rice', 'noodle', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'spring' },
        nhc_ne_summer_1400: { flavors: ['balanced', 'light'], staples: ['noodle', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'summer' },
        nhc_ne_autumn_1200: { flavors: ['balanced', 'savory'], staples: ['low_gi', 'rice', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'autumn' },
        nhc_ne_autumn_1400: { flavors: ['savory', 'balanced'], staples: ['noodle', 'rice', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'autumn' },
        nhc_nw_1200: { flavors: ['balanced', 'light'], staples: ['noodle', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'spring' },
        nhc_nw_1400: { flavors: ['savory', 'balanced'], staples: ['noodle', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'spring' },
        nhc_nw_summer_1400: { flavors: ['light', 'balanced'], staples: ['noodle', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'summer' },
        nhc_nw_autumn_1200: { flavors: ['savory', 'balanced'], staples: ['low_gi', 'rice', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'autumn' },
        nhc_nw_winter_1600: { flavors: ['savory', 'balanced'], staples: ['noodle', 'rice', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'winter' },
        nhc_nc_1400: { flavors: ['balanced', 'savory'], staples: ['noodle', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'spring' },
        nhc_nc_1800: { flavors: ['savory', 'balanced'], staples: ['noodle', 'rice', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp', 'lean_bulk'], season: 'all' },
        nhc_nc_spring_1200: { flavors: ['light', 'balanced'], staples: ['noodle', 'rice', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'spring' },
        nhc_nc_summer_1400: { flavors: ['light', 'balanced'], staples: ['noodle', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'summer' },
        nhc_nc_autumn_1600: { flavors: ['savory', 'balanced'], staples: ['noodle', 'rice', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'autumn' },
        nhc_nc_winter_1600: { flavors: ['savory', 'balanced'], staples: ['noodle', 'rice', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'winter' },
        nhc_ec_1200: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'spring' },
        nhc_ec_1400: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'spring' },
        nhc_ec_1750: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'all' },
        nhc_ec_summer_1400: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'summer' },
        nhc_ec_autumn_1600: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'autumn' },
        nhc_ec_winter_1600: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'winter' },
        nhc_cc_1400: { flavors: ['savory', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'spring' },
        nhc_cc_spring_1200: { flavors: ['balanced', 'light'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'spring' },
        nhc_cc_summer_1400: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'summer' },
        nhc_cc_autumn_1600: { flavors: ['balanced', 'savory'], staples: ['rice', 'noodle', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'autumn' },
        nhc_cc_winter_1600: { flavors: ['savory', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'winter' },
        nhc_sw_1400: { flavors: ['savory', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'summer' },
        nhc_sw_1700: { flavors: ['savory', 'quick'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'autumn' },
        nhc_sw_spring_1200: { flavors: ['savory', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'spring' },
        nhc_sw_winter_1600: { flavors: ['savory', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'winter' },
        nhc_sc_1400: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'summer' },
        nhc_sc_1800: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'all' },
        nhc_sc_spring_1200: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'spring' },
        nhc_sc_autumn_1600: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'autumn' },
        nhc_sc_winter_1600: { flavors: ['light', 'balanced'], staples: ['rice', 'low_gi', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'winter' },
        tpl_1500: { flavors: ['light', 'quick', 'balanced'], staples: ['low_gi', 'mixed'], goals: ['std_cut', 'mild_cut'], season: 'all' },
        tpl_1600_nosnack: { flavors: ['light', 'balanced', 'quick'], staples: ['low_gi', 'rice', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], nativeNoSnack: true, season: 'all' },
        tpl_1800_office: { flavors: ['quick', 'savory', 'balanced'], staples: ['rice', 'noodle', 'mixed'], goals: ['std_cut', 'mild_cut', 'recomp'], season: 'all' },
        tpl_1900: { flavors: ['balanced', 'light', 'quick'], staples: ['rice', 'low_gi', 'mixed'], goals: ['mild_cut', 'recomp', 'lean_bulk'], season: 'all' },
        tpl_2200_regional_bulk: { flavors: ['balanced', 'savory'], staples: ['rice', 'noodle', 'mixed'], goals: ['recomp', 'lean_bulk'], season: 'all' },
        tpl_2400: { flavors: ['balanced', 'quick'], staples: ['rice', 'mixed'], goals: ['lean_bulk'], season: 'all' }
      };


  g.FitCraftData = Object.assign(g.FitCraftData || {}, {
    FOOD_CATEGORIES: FOOD_CATEGORIES,
    FOODS: FOODS,
    FOOD_MAP: FOOD_MAP,
    MEAL_NAMES: MEAL_NAMES,
    REGION_LABELS: REGION_LABELS,
    NHC_GUIDE_DATA: NHC_GUIDE_DATA,
    MEAL_TEMPLATES: MEAL_TEMPLATES,
    SEASON_LABELS: SEASON_LABELS,
    DIET_FLAVOR_LABELS: DIET_FLAVOR_LABELS,
    DIET_STAPLE_LABELS: DIET_STAPLE_LABELS,
    DIET_SNACK_LABELS: DIET_SNACK_LABELS,
    DIET_TEMPLATE_META: DIET_TEMPLATE_META
  });
})(window);
