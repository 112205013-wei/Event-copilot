export async function generateEventPlan({ apiKey, formData, posterBase64 }) {
  const prompt = `
你是一位經驗豐富的大學校園大型活動總召與策展顧問。請根據以下活動資訊與附帶的主視覺圖片（若有提供），生成完整的活動企劃、預算器材清單、宣傳內容、一頁式官網文案與智慧報名表單欄位。

【活動資訊】
- 活動主題：${formData.title}
- 開始時間：${formData.startDateTime.replace("T", " ")}
- 結束時間：${formData.endDateTime.replace("T", " ")}
- 主辦單位：${formData.organizer}
- 活動地點：${formData.location}
- 預估人數：${formData.headcount} 人
- 目標受眾：${formData.audience}

【排程重要規則】
請比對「開始時間」與「結束時間」：
- 若為同一天，rundown 時間格式請寫精準時段（例如 "18:00 - 18:30"）。
- 若跨越多天，rundown 時間格式請標明日期或天數（例如 "Day 1 13:00 - 14:30"、"Day 2 09:00 - 11:00"）。

請嚴格依照以下 JSON 結構回傳（不要包含任何 Markdown 標記以外的說明文字）：
{
  "themeColors": {
    "primary": "從主視覺圖片萃取的主色 Hex 色碼（若無圖片請依主題推薦合適深色，例如 #1E293B）",
    "secondary": "從主視覺圖片萃取的強調色 Hex 色碼（例如 #D97706）",
    "styleKeyword": "3到5字的視覺風格描述（例如：文青暖色調、熱血街頭風）"
  },
  "proposal": {
    "goals": ["活動目標1", "活動目標2", "活動目標3"],
    "highlights": "200字以內的活動核心內容與亮點規劃",
    "rundown": [
      { "time": "18:00 - 18:30", "item": "工作人員場佈與器材測試", "note": "音控與報到組就位" }
    ],
    "rainPlan": "針對本活動地點的具體雨天備案措施",
    "prepTimeline": [
      { "phase": "活動前 4 週", "task": "場地借用申請與主視覺定案" },
      { "phase": "活動前 2 週", "task": "宣傳文案上線與報名表單開放" },
      { "phase": "活動前 3 天", "task": "行前通知信寄發與工作人員行前訓" },
      { "phase": "活動當天", "task": "現場報到核銷與流程場控" }
    ]
  },
  "budget": [
    { "category": "場地與硬體", "item": "音響與麥克風租借", "amount": 3000, "note": "含音控線材" },
    { "category": "宣傳與印刷", "item": "主視覺海報與識別證印製", "amount": 1500, "note": "依實際工作人員數調整" }
  ],
  "equipment": [
    { "name": "無線麥克風", "qty": "2 支", "owner": "音控組", "note": "需備足備用電池" },
    { "name": "報到桌與桌巾", "qty": "2 組", "owner": "總務組", "note": "向課外組借用" }
  ],
  "marketing": {
    "igPost": "適合 Instagram 的吸睛貼文文案（含排版分段、重點資訊與 Hashtag）",
    "threadsPost": "適合 Threads 的口語化、高互動短文案",
    "shortVideo": {
      "hook": "前 3 秒吸睛開場畫面與台詞",
      "shots": "15 到 30 秒的分鏡運鏡建議",
      "voiceover": "完整口播旁白腳本"
    }
  },
  "landingPage": {
    "heroHeadline": "15字以內、極具吸引力的官網主標語",
    "heroSubtitle": "40字以內的活動副標語，點出非來不可的理由",
    "featureCards": [
      { "title": "亮點標題1", "desc": "35字以內的亮點介紹" },
      { "title": "亮點標題2", "desc": "35字以內的亮點介紹" },
      { "title": "亮點標題3", "desc": "35字以內的亮點介紹" }
    ],
    "faqs": [
      { "q": "常見問題1（例如是否需要門票或校外人士能否參加）", "a": "簡潔明確的回答" },
      { "q": "常見問題2（例如雨天或交通資訊）", "a": "簡潔明確的回答" }
    ]
  },
  "registrationFields": [
    {
      "id": "custom_1",
      "label": "依據本活動性質推薦的客製化問題1（例如：系級/單位、飲食習慣、或最期待的演出卡司）",
      "type": "text",
      "placeholder": "請輸入回答",
      "options": [],
      "required": true
    },
    {
      "id": "custom_2",
      "label": "依據本活動性質推薦的客製化下拉選單問題2（例如：得知活動的管道、或參加場次）",
      "type": "select",
      "placeholder": "請選擇",
      "options": ["選項A", "選項B", "選項C"],
      "required": false
    }
  ],
  "customEmailNote": "請於活動開始前 15 分鐘攜帶此 QR Code 至現場報到處核銷入場。若有任何疑問，歡迎私訊主辦單位粉專！"
}
`;

  const parts = [{ text: prompt }];
  if (posterBase64) {
    parts.push({
      inline_data: {
        mime_type: "image/jpeg",
        data: posterBase64.split(",")[1]
      }
    });
  }

  const modelConfigs = [
    { name: "gemini-4-neon", thinkingConfig: { thinkingLevel: "low" } },
    { name: "gemini-3.8-flash", thinkingConfig: { thinkingLevel: "low" } },
    { name: "gemini-3.6-flash", thinkingConfig: { thinkingLevel: "low" } },
    { name: "gemini-3.5-flash-lite" }
  ];

  let lastErrorMessage = "";

  for (const config of modelConfigs) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 14000);

    try {
      const generationConfig = {
        response_mime_type: "application/json",
        ...(config.thinkingConfig ? { thinkingConfig: config.thinkingConfig } : {})
      };

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${config.name}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig
          })
        }
      );

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errData = await response.json();
        lastErrorMessage = errData.error?.message || `HTTP ${response.status}`;
        if (lastErrorMessage.includes("API key not valid")) {
          throw new Error("API Key 無效，請檢查左下角金鑰是否複製正確。");
        }
        continue;
      }

      const result = await response.json();
      const rawText = result.candidates[0].content.parts[0].text;
      const cleanJson = rawText.replace(/```json|```/g, "").trim();
      return JSON.parse(cleanJson);
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.message.includes("API Key 無效")) throw err;
      lastErrorMessage = err.name === "AbortError" ? `${config.name} 回應逾時` : err.message;
    }
  }

  throw new Error(`所有備援模型皆暫時忙碌中，請稍後再試。（${lastErrorMessage}）`);
}

