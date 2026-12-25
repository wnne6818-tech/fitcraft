/* FitCraft Module: Photo AI Recognition, Label OCR, Barcode Photo AI & Natural Language Meal Parser */
(function (g) {
  'use strict';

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

  function cnNumToFloat(token) {
    const t = String(token || '').trim();
    if (!t) return NaN;
    if (t === '半') return 0.5;
    if (/^\d+(?:\.\d+)?$/.test(t)) return Number(t);
    const map = { '零': 0, '一': 1, '二': 2, '两': 2, '俩': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
    if (t === '十') return 10;
    if (t === '一个半') return 1.5;
    if (t.indexOf('半') !== -1) {
      const lead = t.replace('半', '');
      const base = map[lead] !== undefined ? map[lead] : Number(lead);
      if (!isNaN(base)) return base + 0.5;
    }
    if (map[t] !== undefined) return map[t];
    return NaN;
  }

  function create(deps) {
    const clamp = deps.clamp;
    const round1 = deps.round1;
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

    function isBlockedDirectZhipu(endpointOrCfg) {
      const ep = (endpointOrCfg && typeof endpointOrCfg === 'object') ? endpointOrCfg.endpoint : endpointOrCfg;
      return /https?:\/\/open\.bigmodel\.cn\b/i.test(String(ep || ''));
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
      const allFoods = deps.getAllFoods();
      let best = allFoods.find(function (f) {
        const base = f.name.split('（')[0].toLowerCase();
        return clean === base || clean === f.name.toLowerCase() || clean.indexOf(base) !== -1 || base.indexOf(clean) !== -1;
      });
      if (best) return best;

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
        { kw: ['卤牛肉', '牛肉', '牛腱', '牛腩', '肥牛'], id: 'beef_shank' },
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
        { kw: ['冰美式', '美式咖啡', '美式'], id: 'americano_unsweetened' },
        { kw: ['拿铁', '无糖拿铁'], id: 'latte_unsweetened' },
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
          const found = deps.findFoodById(group.id);
          if (found) return found;
        }
      }
      return null;
    }

    function makePhotoUid(prefix) {
      return (prefix || 'p') + '_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
    }

    function buildItemFromFood(foodId, grams, portionHint, confidence) {
      const allFoods = deps.getAllFoods();
      const fd = deps.findFoodById(foodId) || allFoods[0];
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
        if (candidate) {
          try { parsed = JSON.parse(candidate); } catch (e2) {}
        }
      }
      if (!parsed) throw new Error('模型返回内容无法解析为 JSON，请重试或更换视觉模型');
      const rawList = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.items) ? parsed.items : (Array.isArray(parsed.foods) ? parsed.foods : []));
      if (!rawList.length) throw new Error('未能从内容中识别出明确食物，请补充更清晰的描述或照片');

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
        note: String((!Array.isArray(parsed) && parsed.note) || 'AI 已识别出食物种类与大致克重，请核对分量并按需微调。').trim(),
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
          message: '连接测试通过！模型「' + activeCfg.model + '」正常响应，现在拍照、扫码或语音记餐即可直接 AI 识别。'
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

    // Item #6: Offline Natural Language Chinese Meal Parser
    function parseNaturalMealText(rawText) {
      const cleanedAll = String(rawText || '').trim();
      if (!cleanedAll) {
        return { modeUsed: 'offline', items: [], note: '请输入一句饮食描述，例如：半碗米饭、150克卤牛肉、一盘清炒生菜、1杯无糖拿铁' };
      }
      const clauses = cleanedAll
        .split(/[，,、。；;+\n]|(?:还有|以及|搭配|配了?|加了?|和|跟)/)
        .map(function (s) { return s.trim(); })
        .filter(Boolean);

      const items = [];
      clauses.forEach(function (rawClause) {
        let s = rawClause
          .replace(/^(?:早餐|早饭|中午|午餐|午饭|晚上|晚餐|晚饭|宵夜|夜宵|加餐|今天|刚才|我|刚刚|又|再)+/g, '')
          .replace(/^(?:吃了|喝了|吃|喝|来了一?|来了|点了|点了一?|大概|大约|约)+/g, '')
          .trim();
        if (!s || s.length < 1 || !/[\u4e00-\u9fa5a-zA-Z]/.test(s)) return;

        let grams = 0;
        let portionHint = '';
        let foodName = s;

        const wMatch = s.match(/(\d+(?:\.\d+)?)\s*(g|克|ml|毫升|两|斤)/i);
        if (wMatch) {
          const val = Number(wMatch[1]) || 0;
          const unit = wMatch[2].toLowerCase();
          if (unit === '两') grams = Math.round(val * 50);
          else if (unit === '斤') grams = Math.round(val * 500);
          else grams = Math.round(val);
          portionHint = wMatch[0];
          foodName = s.replace(wMatch[0], '').trim();
        } else {
          const pMatch = s.match(/(半|一个半|[一二两三四五六七八九十\d\.]+)\s*(小碗|大碗|中碗|碗|杯|瓶|盒|盘|份|个|颗|只|片|勺|根|块|条|串)/);
          if (pMatch) {
            const qty = cnNumToFloat(pMatch[1]);
            const unit = pMatch[2];
            const n = (!isNaN(qty) && qty > 0) ? qty : 1;
            portionHint = pMatch[0];
            foodName = s.replace(pMatch[0], '').trim();
            if (unit === '小碗') grams = Math.round(n * 150);
            else if (unit === '大碗') grams = Math.round(n * 260);
            else if (unit === '中碗' || unit === '碗') grams = Math.round(n * (n === 0.5 ? 200 : 180));
            else if (unit === '杯') grams = Math.round(n * 300);
            else if (unit === '瓶') grams = Math.round(n * 500);
            else if (unit === '盒') grams = Math.round(n * 250);
            else if (unit === '盘') grams = Math.round(n * (n === 0.5 ? 240 : 180));
            else if (unit === '份') grams = Math.round(n * 150);
            else if (unit === '片') grams = Math.round(n * 38);
            else if (unit === '勺') grams = Math.round(n * 30);
            else if (unit === '根') grams = Math.round(n * 120);
            else if (unit === '块') grams = Math.round(n * 120);
            else if (unit === '条') grams = Math.round(n * 150);
            else if (unit === '串') grams = Math.round(n * 40);
            else {
              // 个/颗/只
              if (/蛋/.test(foodName)) grams = Math.round(n * 55);
              else if (/包子|馒头|花卷/.test(foodName)) grams = Math.round(n * 90);
              else if (/香蕉/.test(foodName)) grams = Math.round(n * 110);
              else if (/苹果|梨|橙|橘|桃/.test(foodName)) grams = Math.round(n * 160);
              else grams = Math.round(n * 100);
            }
          }
        }

        foodName = foodName.replace(/^[的了些]+|[的了]+$/g, '').trim();
        if (!foodName || !/[\u4e00-\u9fa5a-zA-Z]/.test(foodName)) return;

        let matched = matchFoodByName(foodName);
        if (!matched && typeof deps.searchFoodsByName === 'function') {
          const hits = deps.searchFoodsByName(foodName, 'all');
          if (hits && hits.length) matched = hits[0];
        }
        const est = (!matched && typeof deps.estimateFoodByNameOffline === 'function')
          ? deps.estimateFoodByNameOffline(foodName)
          : null;

        if (!grams || grams <= 0) {
          grams = (matched && matched.portions && matched.portions[0] && matched.portions[0].grams)
            ? matched.portions[0].grams
            : (est && est.defaultGrams ? est.defaultGrams : 120);
          portionHint = portionHint || ('估算默认 ' + grams + 'g');
        }
        grams = clamp(Math.round(grams), 5, 2500);

        if (matched) {
          items.push({
            id: makePhotoUid('nl'),
            name: foodName.length <= 14 ? foodName : matched.name.split('（')[0],
            matchedFoodId: matched.id,
            grams: grams,
            kcal100: Number(matched.kcal) || 0,
            p100: Number(matched.p) || 0,
            c100: Number(matched.c) || 0,
            f100: Number(matched.f) || 0,
            portionHint: portionHint,
            confidence: '本地拆分'
          });
        } else {
          items.push({
            id: makePhotoUid('nl'),
            name: foodName,
            matchedFoodId: '',
            grams: grams,
            kcal100: est ? Math.round(Number(est.kcal) || 120) : 120,
            p100: est ? round1(Number(est.p) || 6) : 6,
            c100: est ? round1(Number(est.c) || 14) : 14,
            f100: est ? round1(Number(est.f) || 4) : 4,
            portionHint: portionHint,
            confidence: '离线估算'
          });
        }
      });

      return {
        modeUsed: 'offline',
        items: items,
        note: items.length
          ? ('已通过本地中文解析器拆出 ' + items.length + ' 项食物，可按需微调克重或食材匹配后一键入账。')
          : '未能拆出有效食物，请尝试用逗号或顿号分隔，如：半碗米饭、150g卤牛肉、一份清炒生菜。'
      };
    }

    async function parseNaturalMealWithAI(rawText) {
      const clean = String(rawText || '').trim();
      if (!clean) return parseNaturalMealText(clean);
      const activeCfg = getConfig();
      if (!activeCfg.apiKey || isBlockedDirectZhipu(activeCfg.endpoint)) {
        return parseNaturalMealText(clean);
      }
      const keyHint = detectKeyProviderHint(activeCfg.apiKey, activeCfg.provider);
      if (keyHint) return parseNaturalMealText(clean);

      const prompt = [
        '你是一名中国注册营养师。请把下面的一句话饮食描述拆分为每种具体食物，估算合理的可食部克重/毫升（g），并依据《中国食物成分表》给出每 100g 的热量与三大营养素。',
        '用户描述：' + clean,
        '严格只输出纯 JSON，不要任何解释：',
        '{"note":"一句话总结","items":[{"name":"食物中文名","grams":150,"kcal100":130,"p100":10.5,"c100":15.0,"f100":3.2,"portionHint":"约半碗/1杯","confidence":"AI 拆餐"}]}'
      ].join('\n');

      try {
        let rawResp = '';
        if (activeCfg.provider === 'gemini') {
          rawResp = await callGeminiAPI(activeCfg, [{ text: prompt }], true);
        } else {
          rawResp = await callOpenAICompatible(activeCfg, [{ role: 'user', content: prompt }], true);
        }
        const parsed = parseVisionJsonResponse(rawResp);
        return {
          modeUsed: 'ai',
          note: parsed.note,
          items: parsed.items
        };
      } catch (err) {
        const fb = parseNaturalMealText(clean);
        fb.note = 'AI 拆餐暂不可用（' + diagnoseVisionError(err, activeCfg) + '），已自动切换为本地中文解析。';
        return fb;
      }
    }

    async function analyzeBarcodePhoto(base64, mimeType) {
      const activeCfg = getConfig();
      if (!activeCfg.apiKey) throw new Error('当前浏览器不支持原生 BarcodeDetector，且尚未配置 AI Key；请手动输入包装条形码数字');
      const keyHint = detectKeyProviderHint(activeCfg.apiKey, activeCfg.provider);
      if (keyHint) throw new Error(keyHint);
      if (isBlockedDirectZhipu(activeCfg.endpoint)) throw new Error('智谱官方接口拦截浏览器跨域，请切换通义千问/硅基流动/Gemini');

      const prompt = '请读取这张食品包装照片上的条形码数字（EAN-13 / EAN-8 / UPC），严格只输出纯数字条码本身，不要任何文字或标点。如果看不清输出 EMPTY。';
      let rawText = '';
      if (activeCfg.provider === 'gemini') {
        rawText = await callGeminiAPI(activeCfg, [
          { text: prompt },
          { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64 } }
        ], false);
      } else {
        rawText = await callOpenAICompatible(activeCfg, [{
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: 'data:' + (mimeType || 'image/jpeg') + ';base64,' + base64 } }
          ]
        }], true);
      }
      const digits = String(rawText || '').replace(/\D+/g, '');
      if (digits.length < 8 || digits.length > 14) throw new Error('未能从照片中识别出清晰条形码数字，请靠近重拍或手动输入');
      return digits;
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

              const sCanvas = document.createElement('canvas');
              sCanvas.width = 48;
              sCanvas.height = 48;
              const sCtx = sCanvas.getContext('2d');
              sCtx.drawImage(img, 0, 0, 48, 48);
              const pixels = sCtx.getImageData(0, 0, 48, 48).data;
              let green = 0, warm = 0, white = 0, red = 0, total = 48 * 48;
              for (let i = 0; i < pixels.length; i += 4) {
                const r = pixels[i], gg = pixels[i + 1], b = pixels[i + 2];
                if (gg > r + 14 && gg > b + 12 && gg > 55) green++;
                else if (r > 185 && gg > 180 && b > 165 && Math.abs(r - gg) < 28) white++;
                else if (r > 150 && r > gg + 35 && r > b + 40) red++;
                else if (r > 105 && gg > 65 && b < r - 18) warm++;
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
      const uiState = deps.getUiState();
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
        bodyEl.innerHTML = deps.renderPhotoFoodModalBody();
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
          bodyAfter.innerHTML = deps.renderPhotoFoodModalBody();
        }
      }
    }

    function commitPhotoItemsToLog(dateStr, mealKey, items, toastLabel) {
      const uiState = deps.getUiState();
      const appState = deps.getAppState();
      const MEAL_NAMES = deps.MEAL_NAMES;
      const dStr = dateStr || uiState.nutritionDate || deps.getLocalDateStr();
      const meal = MEAL_NAMES[mealKey] ? mealKey : 'lunch';
      const valid = (Array.isArray(items) ? items : []).filter(function (it) {
        return String(it.name || '').trim() && Number(it.grams) > 0;
      });
      if (!valid.length) {
        deps.showToast('请至少保留一项克重大于 0 的食物再入账');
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
          const matched = deps.findFoodById(it.matchedFoodId);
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
              category: 'takeout',
              kcal: kcal100,
              p: p100,
              c: c100,
              f: f100,
              portions: [{ label: grams + 'g（智能入账）', grams: grams }]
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
      deps.persistState();
      deps.closeModal();
      deps.renderApp();
      deps.showToast((toastLabel || '拍照识图入账成功') + '：已添加 ' + valid.length + ' 项到' + MEAL_NAMES[meal] + '（共约 ' + addedKcal + ' kcal）');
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
        if (m) {
          try { obj = JSON.parse(m[0].replace(/,\s*([}\]])/g, '$1')); } catch (e2) {}
        }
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
        if (m) {
          try { obj = JSON.parse(m[0].replace(/,\s*([}\]])/g, '$1')); } catch (e2) {}
        }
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

    async function requestVisionText(prompt, base64, mimeType) {
      const activeCfg = getConfig();
      if (!activeCfg.apiKey) throw new Error('尚未配置视觉 AI Key，请先点击下方按钮前往配置（推荐使用阿里云百炼通义千问 VL / 硅基流动 / 豆包 / Gemini）');
      const keyHint = detectKeyProviderHint(activeCfg.apiKey, activeCfg.provider);
      if (keyHint) throw new Error(keyHint);
      if (isBlockedDirectZhipu(activeCfg.endpoint)) throw new Error('智谱官方域名拦截浏览器跨域，请切换通义千问 VL / 硅基流动 / 豆包 / Gemini');
      const mime = mimeType || 'image/jpeg';
      let rawText = '';
      try {
        if (activeCfg.provider === 'gemini') {
          const parts = [{ text: prompt }];
          if (base64) parts.push({ inline_data: { mime_type: mime, data: base64 } });
          rawText = await callGeminiAPI(activeCfg, parts, false);
        } else {
          const content = [{ type: 'text', text: prompt }];
          if (base64) content.push({ type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + base64 } });
          rawText = await callOpenAICompatible(activeCfg, [{ role: 'user', content: content }], false);
        }
      } catch (err) {
        throw new Error(diagnoseVisionError(err, activeCfg));
      }
      return {
        text: String(rawText || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim(),
        provider: activeCfg.provider,
        model: activeCfg.model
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
      parseNaturalMealText: parseNaturalMealText,
      parseNaturalMealWithAI: parseNaturalMealWithAI,
      analyzeBarcodePhoto: analyzeBarcodePhoto,
      analyzeWithAI: analyzeWithAI,
      analyzeNutritionLabel: analyzeNutritionLabel,
      lookupFoodByNameWithAI: lookupFoodByNameWithAI,
      requestVisionText: requestVisionText,
      compressImageFile: compressImageFile,
      analyzeCurrentPhoto: analyzeCurrentPhoto,
      commitPhotoItemsToLog: commitPhotoItemsToLog
    };
  }

  g.FitCraftPhotoAI = {
    VISION_CFG_KEY: VISION_CFG_KEY,
    VISION_PROVIDERS: VISION_PROVIDERS,
    PHOTO_SCENES: PHOTO_SCENES,
    create: create
  };
})(typeof window !== 'undefined' ? window : globalThis);
