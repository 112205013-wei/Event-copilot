// src/services/aiService.js
// 支援 Google Gemini / OpenRouter (含免費模型) / OpenAI / Anthropic Claude / Groq

export const AI_PROVIDERS = [
  {
    id: "gemini",
    name: "Google Gemini",
    badge: "免費額度",
    keyPlaceholder: "貼上 Google AI Studio 金鑰 (AIza...)",
    keyHelpUrl: "https://aistudio.google.com/apikey",
    keyHelpText: "免費申請 ↗",
    models: [
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash（推薦・快速多模態）", free: true, vision: true },
      { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite（極速高配額）", free: true, vision: true },
      { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro（深度推理旗艦）", free: false, vision: true },
      { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash（穩定備用版）", free: true, vision: true }
    ]
  },
  {
    id: "openrouter",
    name: "OpenRouter 聚合平台",
    badge: "含 $0 免費模型",
    keyPlaceholder: "貼上 OpenRouter 金鑰 (sk-or-...)",
    keyHelpUrl: "https://openrouter.ai/keys",
    keyHelpText: "申請金鑰 ↗",
    models: [
      { id: "openrouter/free", label: "Free Router（自動匹配可用免費模型）", free: true, vision: true },
      { id: "google/gemma-3-27b-it:free", label: "Gemma 3 27B（免費・支援海報識別）", free: true, vision: true },
      { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B（免費・純文字推理）", free: true, vision: false },
      { id: "deepseek/deepseek-chat-v3-0324:free", label: "DeepSeek V3（免費・純文字企劃）", free: true, vision: false }
    ]
  },
  {
    id: "openai",
    name: "OpenAI (GPT)",
    badge: "付費儲值",
    keyPlaceholder: "貼上 OpenAI 金鑰 (sk-...)",
    keyHelpUrl: "https://platform.openai.com/api-keys",
    keyHelpText: "取得金鑰 ↗",
    models: [
      { id: "gpt-4o-mini", label: "GPT-4o mini（高速低成本・支援海報）", free: false, vision: true },
      { id: "gpt-4o", label: "GPT-4o（主力多模態旗艦）", free: false, vision: true },
      { id: "gpt-4.1", label: "GPT-4.1（長文本結構化規劃）", free: false, vision: true }
    ]
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    badge: "付費儲值",
    keyPlaceholder: "貼上 Anthropic 金鑰 (sk-ant-...)",
    keyHelpUrl: "https://console.anthropic.com/settings/keys",
    keyHelpText: "取得金鑰 ↗",
    models: [
      { id: "claude-sonnet-4-20250514", label: "Claude Sonnet 4（推薦・策展文案強）", free: false, vision: true },
      { id: "claude-3-7-sonnet-latest", label: "Claude 3.7 Sonnet（細膩企劃版）", free: false, vision: true },
      { id: "claude-3-5-haiku-latest", label: "Claude 3.5 Haiku（極速輕量版）", free: false, vision: true }
    ]
  },
  {
    id: "groq",
    name: "Groq 高速推理",
    badge: "免費開發額度",
    keyPlaceholder: "貼上 Groq 金鑰 (gsk_...)",
    keyHelpUrl: "https://console.groq.com/keys",
    keyHelpText: "免費申請 ↗",
    models: [
      { id: "meta-llama/llama-4-scout-17b-16e-instruct", label: "Llama 4 Scout 17B（高速・支援海報）", free: true, vision: true },
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B（穩定高速・純文字）", free: true, vision: false },
      { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B（秒出草稿・純文字）", free: true, vision: false }
    ]
  }
];

// 自動將舊版快取中的模型代號對應到正式可用版本
const LEGACY_MODEL_MAP = {
  "gemini-3.8-flash": "gemini-2.5-flash",
  "gemini-3.5-flash-lite": "gemini-2.5-flash-lite",
  "gemini-4-neon": "gemini-2.5-pro",
  "gemini-4-hydrogen": "gemini-2.5-flash",
  "google/gemma-4-31b-it:free": "google/gemma-3-27b-it:free",
  "qwen/qwen3.8-27b:free": "google/gemma-3-27b-it:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free": "meta-llama/llama-3.3-70b-instruct:free",
  "gpt-6-sol": "gpt-4o",
  "gpt-6-luna": "gpt-4o-mini",
  "gpt-6-astra": "gpt-4.1",
  "claude-sonnet-5-5": "claude-sonnet-4-20250514",
  "claude-haiku-5-5": "claude-3-5-haiku-latest",
  "claude-opus-5-5": "claude-sonnet-4-20250514",
  "qwen/qwen3.8-27b": "meta-llama/llama-4-scout-17b-16e-instruct",
  "openai/gpt-oss-120b": "llama-3.3-70b-versatile"
};

export function resolveValidModelId(providerId, rawModelId) {
  const provider = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
  if (!rawModelId) return provider.models[0].id;
  const mapped = LEGACY_MODEL_MAP[rawModelId] || rawModelId;
  return mapped;
}

async function extractFallbackColors(base64DataUrl) {
  if (!base64DataUrl) {
    return { primary: "#370D00", secondary: "#A46843" };
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, 24, 24);
        const { data } = ctx.getImageData(0, 0, 24, 24);
        let rDark = 55, gDark = 13, bDark = 0, minLum = 999;
        let rWarm = 164, gWarm = 104, bWarm = 67, maxSat = -1;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (lum > 20 && lum < 110 && lum < minLum) {
            minLum = lum;
            rDark = r; gDark = g; bDark = b;
          }
          if (lum > 70 && lum < 210 && sat > maxSat) {
            maxSat = sat;
            rWarm = r; gWarm = g; bWarm = b;
          }
        }
        const toHex = (n) => n.toString(16).padStart(2, "0");
        resolve({
          primary: `#${toHex(rDark)}${toHex(gDark)}${toHex(bDark)}`,
          secondary: `#${toHex(rWarm)}${toHex(gWarm)}${toHex(bWarm)}`
        });
      } catch {
        resolve({ primary: "#370D00", secondary: "#A46843" });
      }
    };
    img.onerror = () => resolve({ primary: "#370D00", secondary: "#A46843" });
    img.src = base64DataUrl;
  });
}

function buildSystemPrompt() {
  return `你是一位資深大型活動總召與品牌策展顧問。請根據使用者提供的活動資訊與主視覺海報，規劃完整可執行的活動企劃、預算表、器材清單、社群宣傳文案、一頁式活動官網內容與報名表單欄位。

【嚴格輸出格式規範】
1. 必須只輸出合法的純 JSON 物件，嚴禁使用 markdown 標記（不要加 \`\`\`json 或 \`\`\`），也不要輸出任何開場白或結尾說明。
2. 所有文字請使用自然流暢的繁體中文（台灣慣用語）。
3. themeColors.primary 必須是適合作為深色標題與橫幅背景的深色 Hex（對比度高，可搭配淺米白文字）；themeColors.secondary 必須是適合作為重點標籤與按鈕的溫暖主色 Hex。
4. JSON 結構必須嚴格符合以下鍵值：
{
  "themeColors": {
    "primary": "#370D00",
    "secondary": "#A46843",
    "styleKeyword": "四字風格關鍵詞"
  },
  "proposal": {
    "goals": ["具體活動目標1", "具體活動目標2", "具體活動目標3"],
    "highlights": "活動核心內容與體驗亮點描述（約80-120字）",
    "rundown": [
      { "time": "17:30 - 18:00", "item": "工作人員場佈與彩排", "note": "確認音響與燈光" },
      { "time": "18:00 - 18:30", "item": "觀眾驗票入場", "note": "QR Code 掃碼報到" }
    ],
    "prepTimeline": [
      { "phase": "活動前 4 週", "task": "場地借用確認與主視覺定稿" },
      { "phase": "活動前 2 週", "task": "開放線上報名與社群宣傳啟動" },
      { "phase": "活動前 3 天", "task": "寄發行前通知信與器材清點" }
    ],
    "rainPlan": "具體雨天備案與動線調整說明"
  },
  "budget": [
    { "category": "場地硬體", "item": "音響與燈光租借", "amount": 6000, "note": "含技術人員" },
    { "category": "視覺印刷", "item": "海報與工作人員識別證", "amount": 2500, "note": "含吊繩" }
  ],
  "equipment": [
    { "name": "無線麥克風", "qty": "4 支", "owner": "音控組", "note": "備足電池" },
    { "name": "報到掃碼平板/手機", "qty": "2 台", "owner": "接待組", "note": "確認網路連線" }
  ],
  "marketing": {
    "igPost": "完整 Instagram 宣傳貼文（含分段、重點資訊與 Hashtags）",
    "threadsPost": "適合 Threads 的口語高互動短文",
    "shortVideo": {
      "hook": "前3秒吸睛開場畫面與台詞",
      "shots": "分鏡與運鏡建議",
      "voiceover": "完整30秒口播腳本"
    }
  },
  "landingPage": {
    "heroHeadline": "具吸引力的官網主標語",
    "heroSubtitle": "一句話點出活動價值與時間地點的副標語",
    "featureCards": [
      { "title": "亮點一標題", "desc": "亮點一說明" },
      { "title": "亮點二標題", "desc": "亮點二說明" },
      { "title": "亮點三標題", "desc": "亮點三說明" }
    ],
    "faqs": [
      { "q": "如何確認報名成功？", "a": "送出表單後畫面將立即顯示專屬入場 QR Code，並同步寄送至您的信箱。" },
      { "q": "活動當天需要攜帶什麼？", "a": "請準備好手機中的入場 QR Code 畫面以利快速掃碼報到。" }
    ]
  },
  "registrationFields": [
    { "id": "dept_or_org", "label": "系級 / 所屬單位", "type": "text", "placeholder": "例如：財政三 / 企管系", "options": [], "required": true },
    { "id": "source", "label": "從哪裡得知本活動？", "type": "select", "placeholder": "", "options": ["Instagram", "Threads", "親友推薦", "海報宣傳"], "required": false }
  ],
  "customEmailNote": "活動當天請提前 15 分鐘到場，並出示此 QR Code 供工作人員掃描報到。"
}`;
}

function buildUserPrompt(formData, hasVisionImage, fallbackColors) {
  const visionHint = hasVisionImage
    ? "我已隨附本次活動的主視覺海報圖片，請直接從海報圖片中萃取最具代表性的主色（primary）與輔色（secondary），並讓整體企劃與官網文案呼應海報的視覺氛圍。"
    : `目前未透過視覺通道傳入海報，請將 themeColors.primary 設為 "${fallbackColors.primary}"，themeColors.secondary 設為 "${fallbackColors.secondary}"。`;

  return `請為以下活動生成完整的策展企劃與官網資料（輸出純 JSON）：
- 活動主題：${formData.title}
- 開始時間：${formData.startDateTime}
- 結束時間：${formData.endDateTime}
- 主辦單位：${formData.organizer}
- 活動地點：${formData.location}
- 預估人數：${formData.headcount} 人
- 目標受眾：${formData.audience}

${visionHint}
請確保細流表至少 5 個時段、預算表至少 5 個合理項目、器材清單至少 4 項，且金額（amount）必須是純數字。`;
}

function extractAndParseJSON(rawText) {
  if (!rawText || typeof rawText !== "string") {
    throw new Error("AI 回傳內容為空，請稍後再試或更換其他模型。");
  }
  let cleaned = rawText.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("AI 未回傳有效的 JSON 格式，請點擊生成再試一次。");
  }
  const jsonSlice = cleaned.slice(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(jsonSlice);
  } catch {
    throw new Error("解析 AI 生成的企劃資料失敗（JSON 格式異常），建議再試一次或切換模型。");
  }
}

function parseHttpError(providerName, status, errorBody) {
  const msg = errorBody?.error?.message || errorBody?.message || "";
  if (status === 401 || status === 403) {
    return `${providerName} API Key 無效或權限不足，請確認金鑰是否複製完整${msg ? `（${msg}）` : ""}`;
  }
  if (status === 402) {
    return `${providerName} 帳戶餘額不足，請前往儲值或改用免費模型${msg ? `（${msg}）` : ""}`;
  }
  if (status === 429) {
    return `${providerName} 目前請求過於頻繁或免費額度已達上限，請稍候再試或切換其他模型${msg ? `（${msg}）` : ""}`;
  }
  if (status === 404) {
    return `找不到指定的模型（HTTP 404），請在左側改選下拉選單中的其他模型${msg ? `：${msg}` : ""}。`;
  }
  return `${providerName} 請求失敗 (HTTP ${status})：${msg || "請檢查網路或金鑰設定"}`;
}

// 安全讀取 HTTP 回應，絕不直接呼叫 response.json()
async function safeParseResponse(response, providerName) {
  const rawText = await response.text();
  if (!rawText || !rawText.trim()) {
    if (!response.ok) {
      throw new Error(parseHttpError(providerName, response.status, null));
    }
    throw new Error(`${providerName} 回傳了空白內容（HTTP ${response.status}），請更換模型或稍後再試。`);
  }

  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error(`${providerName} 回傳了非 JSON 格式的內容（HTTP ${response.status}）：${rawText.slice(0, 120)}`);
  }

  if (!response.ok) {
    throw new Error(parseHttpError(providerName, response.status, data));
  }
  return data;
}

// 1. Google Gemini API（若指定模型 404 自動備援至 gemini-2.5-flash）
async function callGemini({ apiKey, modelId, systemPrompt, userPrompt, posterBase64, useVision }) {
  const parts = [{ text: `${systemPrompt}\n\n${userPrompt}` }];

  if (useVision && posterBase64 && posterBase64.startsWith("data:")) {
    const [header, base64Data] = posterBase64.split(",");
    const mimeType = header.match(/data:(.*?);base64/)?.[1] || "image/jpeg";
    parts.push({
      inlineData: {
        mimeType,
        data: base64Data
      }
    });
  }

  const sendRequest = async (targetId) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: "application/json"
        }
      })
    });
  };

  let response = await sendRequest(modelId);
  if (response.status === 404 && modelId !== "gemini-2.5-flash") {
    response = await sendRequest("gemini-2.5-flash");
  }

  const data = await safeParseResponse(response, "Google Gemini");
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

// 2. OpenAI / OpenRouter / Groq 相容端點
async function callOpenAICompatible({ endpoint, providerName, extraHeaders = {}, apiKey, modelId, systemPrompt, userPrompt, posterBase64, useVision }) {
  const userContent = useVision && posterBase64
    ? [
        { type: "text", text: userPrompt },
        { type: "image_url", image_url: { url: posterBase64 } }
      ]
    : userPrompt;

  const baseBody = {
    model: modelId,
    temperature: 0.7,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent }
    ]
  };

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
    ...extraHeaders
  };

  let response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      ...baseBody,
      response_format: { type: "json_object" }
    })
  });

  if (!response.ok && response.status === 400) {
    const errText = (await response.clone().text().catch(() => "")).toLowerCase();
    if (errText.includes("response_format") || errText.includes("json_object")) {
      response = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(baseBody)
      });
    }
  }

  const data = await safeParseResponse(response, providerName);
  return data?.choices?.[0]?.message?.content || "";
}

// 3. Anthropic Claude API
async function callAnthropic({ apiKey, modelId, systemPrompt, userPrompt, posterBase64, useVision }) {
  const userBlocks = [];

  if (useVision && posterBase64 && posterBase64.startsWith("data:")) {
    const [header, base64Data] = posterBase64.split(",");
    const mediaType = header.match(/data:(.*?);base64/)?.[1] || "image/jpeg";
    userBlocks.push({
      type: "image",
      source: {
        type: "base64",
        media_type: mediaType,
        data: base64Data
      }
    });
  }
  userBlocks.push({ type: "text", text: userPrompt });

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true"
    },
    body: JSON.stringify({
      model: modelId,
      max_tokens: 4096,
      temperature: 0.7,
      system: systemPrompt,
      messages: [
        { role: "user", content: userBlocks },
        { role: "assistant", content: "{" }
      ]
    })
  });

  const data = await safeParseResponse(response, "Anthropic Claude");
  const textPart = data?.content?.find((c) => c.type === "text")?.text || "";
  return "{" + textPart;
}

export async function generateEventPlan({
  providerId = "gemini",
  modelId = "gemini-2.5-flash",
  apiKey,
  formData,
  posterBase64
}) {
  const cleanKey = (apiKey || "").trim();
  if (!cleanKey) {
    throw new Error("請先輸入對應 AI 供應商的 API Key。");
  }

  const provider = AI_PROVIDERS.find((p) => p.id === providerId) || AI_PROVIDERS[0];
  const targetModelId = resolveValidModelId(providerId, modelId.trim());
  const knownModel = provider.models.find((m) => m.id === targetModelId);
  const canUseVision = Boolean(posterBase64) && (knownModel ? knownModel.vision : true);

  const fallbackColors = await extractFallbackColors(posterBase64);
  const systemPrompt = buildSystemPrompt();
  const userPrompt = buildUserPrompt(formData, canUseVision, fallbackColors);

  let rawText = "";

  if (providerId === "gemini") {
    rawText = await callGemini({
      apiKey: cleanKey,
      modelId: targetModelId,
      systemPrompt,
      userPrompt,
      posterBase64,
      useVision: canUseVision
    });
  } else if (providerId === "openrouter") {
    rawText = await callOpenAICompatible({
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      providerName: "OpenRouter",
      extraHeaders: {
        "HTTP-Referer": window.location.origin,
        "X-Title": "Event Copilot"
      },
      apiKey: cleanKey,
      modelId: targetModelId,
      systemPrompt,
      userPrompt,
      posterBase64,
      useVision: canUseVision
    });
  } else if (providerId === "openai") {
    rawText = await callOpenAICompatible({
      endpoint: "https://api.openai.com/v1/chat/completions",
      providerName: "OpenAI",
      apiKey: cleanKey,
      modelId: targetModelId,
      systemPrompt,
      userPrompt,
      posterBase64,
      useVision: canUseVision
    });
  } else if (providerId === "anthropic") {
    rawText = await callAnthropic({
      apiKey: cleanKey,
      modelId: targetModelId,
      systemPrompt,
      userPrompt,
      posterBase64,
      useVision: canUseVision
    });
  } else if (providerId === "groq") {
    rawText = await callOpenAICompatible({
      endpoint: "https://api.groq.com/openai/v1/chat/completions",
      providerName: "Groq",
      apiKey: cleanKey,
      modelId: targetModelId,
      systemPrompt,
      userPrompt,
      posterBase64,
      useVision: canUseVision
    });
  } else {
    throw new Error(`不支援的 AI 供應商：${providerId}`);
  }

  return extractAndParseJSON(rawText);
}