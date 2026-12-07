// src/App.jsx
import { useState, useEffect, useRef } from "react";
import { signInWithPopup, signInWithRedirect, getRedirectResult, signOut, onAuthStateChanged } from "firebase/auth";
import { collection, addDoc, updateDoc, deleteDoc, doc, getDoc, query, where, getDocs, serverTimestamp } from "firebase/firestore";
import { auth, googleProvider, db } from "./firebase";
import { compressImageToBase64 } from "./utils/imageCompressor";
import { generateEventPlan } from "./services/geminiService";
import { exportToWord, exportToExcel, exportToPPT } from "./utils/exportService";
import { exportAttendanceAndRaffleExcel } from "./utils/exportAttendanceExcel";
import { maskEmail, maskPhone } from "./utils/securityService";
import PublicEventPage, { formatEventTimeRange } from "./components/PublicEventPage";
import PublicRafflePage from "./components/PublicRafflePage";
import PublicInteractionStage from "./components/PublicInteractionStage";
import PublicInteractionJoin from "./components/PublicInteractionJoin";
import EventOperationsTab from "./components/EventOperationsTab";
import EventInteractionTab from "./components/EventInteractionTab";
import StaffBadgesTab from "./components/StaffBadgesTab";
import SecurityModal from "./components/SecurityModal";
import ShowcaseLanding from "./components/ShowcaseLanding";
import LandingCover from "./components/LandingCover";
import {
  Sparkles, Upload, LogIn, LogOut, FolderClock, FileText, Share2,
  Calendar, MapPin, Users, Globe, ExternalLink, Copy, Check,
  Save, Plus, Trash2, Wallet, FileSpreadsheet, Presentation,
  QrCode, ShieldCheck, Lock, Unlock, KeyRound, IdCard, HelpCircle, Mail, X, Download,
  MessageSquare, CheckCircle2, Info, PlusCircle, ArrowLeft
} from "lucide-react";

const DEFAULT_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "";

const EMAILJS_TEMPLATE_HTML = `<div style="font-family: sans-serif; max-width: 520px; margin: auto; padding: 24px; border: 1px solid #d5d2c1; border-radius: 12px; background: #f7f5ee;">
  <h2 style="color: #370d00;">報名成功！{{event_title}}</h2>
  <p style="color: #370d00;">親愛的 <strong>{{to_name}}</strong> 您好，感謝您的報名！</p>
  <p style="color: #370d00;"><strong>活動時間：</strong>{{event_time}}<br/>
     <strong>活動地點：</strong>{{event_location}}<br/>
     <strong>主辦單位：</strong>{{organizer}}</p>
  <div style="text-align: center; margin: 24px 0; padding: 16px; background: #d5d2c1; border-radius: 8px;">
    <p style="font-size: 12px; color: #370d00; margin-bottom: 8px;">請於活動當天出示下方 QR Code 報到</p>
    <img src="{{qr_code_url}}" alt="入場憑證" width="180" height="180" />
    <p style="font-size: 12px; font-family: monospace; color: #370d00; margin-top: 8px;">票券編號：{{ticket_id}}</p>
  </div>
  <p style="font-size: 13px; color: #370d00;">{{custom_note}}</p>
</div>`;

const LOADING_STEPS = [
  "正在連線 Gemini 模型並解析主視覺色彩...",
  "正在整理活動細流、雨天備案與預算器材...",
  "正在生成一頁式官網文案、FAQ 與報名欄位..."
];

// 內建向量示範海報（不依賴外部圖床，確保工作台預覽、PPT 簡報與識別證皆可正常載入）
const DEMO_POSTER_SVG = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="300" height="400">
  <rect width="300" height="400" fill="#370D00"/>
  <path d="M 55 340 L 55 165 A 95 95 0 0 1 245 165 L 245 340 Z" fill="#A46843" opacity="0.32"/>
  <circle cx="195" cy="128" r="58" fill="#BD8E62" opacity="0.2"/>
  <circle cx="195" cy="128" r="42" fill="#BD8E62" opacity="0.9"/>
  <path d="M 0 285 Q 85 235 175 275 T 300 255 L 300 400 L 0 400 Z" fill="#A46843" opacity="0.75"/>
  <path d="M 0 325 Q 115 280 215 315 T 300 305 L 300 400 L 0 400 Z" fill="#D5D2C1" opacity="0.22"/>
  <circle cx="72" cy="88" r="2.5" fill="#F7F5EE" opacity="0.85"/>
  <circle cx="112" cy="64" r="1.8" fill="#D5D2C1" opacity="0.7"/>
  <circle cx="242" cy="76" r="2.2" fill="#F7F5EE" opacity="0.8"/>
  <circle cx="92" cy="148" r="1.5" fill="#F7F5EE" opacity="0.6"/>
  <line x1="24" y1="36" x2="276" y2="36" stroke="#F7F5EE" stroke-opacity="0.2" stroke-width="1"/>
  <text x="24" y="27" fill="#D5D2C1" font-family="monospace, sans-serif" font-size="11" letter-spacing="2">NCCU NIGHT</text>
  <text x="276" y="27" fill="#D5D2C1" font-family="monospace, sans-serif" font-size="11" text-anchor="end" letter-spacing="2">2026</text>
  <rect x="24" y="138" width="84" height="22" rx="5" fill="#BD8E62" fill-opacity="0.35"/>
  <text x="66" y="153" fill="#F7F5EE" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle" letter-spacing="1">校慶夜間策展</text>
  <text x="24" y="202" fill="#F7F5EE" font-family="sans-serif" font-size="38" font-weight="800" letter-spacing="3">微光</text>
  <text x="24" y="246" fill="#F7F5EE" font-family="sans-serif" font-size="38" font-weight="800" letter-spacing="3">漫遊</text>
  <text x="24" y="274" fill="#D5D2C1" font-family="sans-serif" font-size="13" font-weight="600" letter-spacing="1">2026 國立政治大學校慶</text>
  <line x1="24" y1="362" x2="276" y2="362" stroke="#F7F5EE" stroke-opacity="0.25" stroke-width="1"/>
  <text x="24" y="381" fill="#F7F5EE" font-family="monospace, sans-serif" font-size="11">12.18 FRI 18:00</text>
  <text x="276" y="381" fill="#F7F5EE" font-family="sans-serif" font-size="11" text-anchor="end">四維堂 &amp; 羅馬廣場</text>
</svg>
`)}`;

// 免填金鑰示範專案資料
const MOCK_DEMO_DATA = {
  formData: {
    title: "2026 國立政治大學校慶：微光漫遊",
    startDateTime: "2026-12-18T18:00",
    endDateTime: "2026-12-20T21:30",
    organizer: "政治大學學生會活動部",
    location: "四維堂 & 羅馬廣場",
    headcount: "500",
    audience: "全校教職員、學生與歷屆校友"
  },
  posterBase64: DEMO_POSTER_SVG,
  aiResult: {
    themeColors: {
      primary: "#370D00",
      secondary: "#A46843",
      styleKeyword: "微光溫潤"
    },
    proposal: {
      goals: [
        "串聯跨世代校友與在校生，透過市集與微光音樂會活化校園夜晚。",
        "結合科技核銷門票與現場數位即時互動，提升 95% 以上報到與互動效率。",
        "傳遞人文溫情，支持在地青創與弱勢公益市集攤位。"
      ],
      highlights: "一場在古色古香四維堂與戶外草地舉辦的夜間盛會。白天是串聯數十家在地品牌的「微光創意市集」，夜晚則由校友樂團與知名歌手在微光音樂會壓軸演出。現場融入高科技 QR 報到與即時大螢幕互動、抽獎，為政大夜空譜寫溫暖記憶。",
      rundown: [
        { time: "18:00 - 18:30", item: "微光夜市與創意攤位開放", note: "校友與教職員陸續入場，現場備有微光紙燈籠" },
        { time: "18:30 - 18:40", item: "微光漫遊・正式開幕式", note: "長官與貴賓致詞，啟動微光點燈儀式" },
        { time: "18:40 - 19:30", item: "校友樂團「時光倒流」暖場開唱", note: "演唱經典校園民歌與現代改編" },
        { time: "19:30 - 19:40", item: "第一輪：大螢幕幸運抽獎", note: "抽出現場好禮 5 份（校慶限定紀念品）" },
        { time: "19:40 - 20:30", item: "互動時間：校園記憶即時投票與問答", note: "現場觀眾掃碼發表「最難忘的政大角落」" },
        { time: "20:30 - 21:20", item: "重磅壓軸：知名歌手與微光吉他合唱", note: "全場點亮手機微光，大合唱校慶主題曲" },
        { time: "21:20 - 21:30", item: "第二輪：頭獎與特別獎抽出", note: "抽出 iPad Air 與市集消費大紅包" }
      ],
      prepTimeline: [
        { phase: "活動前 4 週", task: "取得場地借用權，確認市集攤位招商名冊與主視覺海報定稿" },
        { phase: "活動前 3 週", task: "發布公開一頁式活動官網，開放全校線上索取 QR Code 電子門票" },
        { phase: "活動前 2 週", task: "市集設備、音響舞台租借簽約，並安排現場工作人員培訓" },
        { phase: "活動前 1 週", task: "發送行前叮嚀 Email 通知，測試大螢幕現場互動與抽獎系統" },
        { phase: "活動當天", task: "四維堂前台設置 2 組 QR Code 掃碼通道，提供現場快速報到" }
      ],
      rainPlan: "若遇中小型降雨，創意市集攤位全面移至四維堂內、羅馬廣場走廊及帳篷區；若遇豪大雨或颱風，戶外活動全數取消，音樂會與開幕式完全移入四維堂內，並控制現場入場人數並同步進行線上轉播。"
    },
    budget: [
      { category: "活動宣傳與視覺", item: "紀念海報設計、帆布大圖輸出與識別證印製", amount: 6500, note: "主視覺海報與 50 份識別吊牌" },
      { category: "場地與舞台硬體", item: "四維堂與戶外草地燈光音響、發電機及帳篷租借", amount: 16000, note: "包含 3 天技術人員現場跟場" },
      { category: "活動演出與主持", item: "知名壓軸歌手、校友樂團車馬費與主持合作", amount: 10000, note: "包含專業主持人與兩組表演團隊" },
      { category: "現場物資與佈置", item: "微光紙燈籠、會場裝飾與工作人員便當/飲水", amount: 4000, note: "預計購置 300 個裝飾燈與 80 份工作餐" },
      { category: "獎品與紀念品", item: "現場抽獎大禮、限定校慶紀念品與消費折價券", amount: 2000, note: "頭獎 iPad 與市集消費折抵券" }
    ],
    equipment: [
      { name: "無線麥克風 (音控組)", qty: "6 支", owner: "舞台組", note: "彩排前需確認所有電池，並備足 AAA 備用電池" },
      { name: "報到核銷平板 / 手機", qty: "3 台", owner: "接待組", note: "安裝好 Event Copilot 報到頁，並接上行動電源" },
      { name: "大螢幕投影/控制電腦", qty: "2 台", owner: "控制組", note: "一台負責舞台簡報、一台負責即時投票與抽獎" },
      { name: "工作人員識別吊牌", qty: "50 份", owner: "總務組", note: "按名冊批量列印，含彩色吊帶" },
      { name: "微光紙燈籠與夜光物資", qty: "300 份", owner: "攤主組", note: "下午四點於服務台開放觀眾簽到索取" }
    ],
    marketing: {
      igPost: "✨ 2026 國立政治大學校慶：微光漫遊 ✨\n\n夜幕降臨，微光點亮。今年校慶，讓我們在古色古香的四維堂與羅馬廣場草地上，來一場溫暖的夜間相聚！🌙\n\n💬 創意市集 ｜ 數十家在地品牌、青創攤位，點亮你的校慶夜晚！\n🎸 微光音樂會 ｜ 校友樂團與神祕知名歌手壓軸登場，在星空下一起大合唱！\n🎁 互動抽獎 ｜ 現場掃碼報到，iPad Air 與市集大紅包等你帶回家！\n\n📅 時間：2026.12.18 (五) - 12.20 (日) 每天 18:00 - 21:30\n📍 地點：政大四維堂 & 羅馬廣場\n🎟️ 索票：立即前往公開一頁式官網免費索取電子 QR Code 門票！\n\n👉 趕快點擊首頁連結，和我們一起漫遊在微光之中吧！\n\n#政大校慶 #微光漫遊 #2026政大之夜 #星空音樂會 #創意市集 #EventCopilot",
      threadsPost: "今年的政大之夜真的有夠浪漫⋯ 羅馬廣場草地直接變身微光市集，晚上還有校友樂團跟歌手壓軸開唱！🎸\n已經看到抽獎禮物有 iPad Air 還有市集大紅包，有人要跟我一起去四維堂點亮紙燈籠嗎？💡✨\n\n👉 電子門票免費索取連結在我的 Bio，報名拿 QR Code 當天一掃就能入場（跟抽獎喔！）",
      shortVideo: {
        hook: "「今年政大校慶最浪漫的夜間派對，真的不來嗎？」 畫面：帶點神祕的四維堂夜晚、微光市集繁華點燈的快速切換。",
        shots: "手持運鏡 ｜ 從遠處草地燈火通明，推進到手拿 QR Code 電子票掃碼入場的畫面，特寫大家手持微光燈籠的笑臉。",
        voiceover: "嘿！12月18到20號，政大四維堂和羅馬廣場將被微光包圍！✨ 數十家創意市集、超強校友樂團還有特別歌手壓軸！ 重點是現場掃碼就能抽 iPad Air 和大紅包！ 快點進主頁連結，免費拿電子門票，我們不見不散！"
      }
    },
    landingPage: {
      heroHeadline: "2026 國立政治大學校慶：微光漫遊",
      heroSubtitle: "點亮夜晚的創意市集與微光音樂會，在四維堂下，與你相聚。",
      featureCards: [
        { title: "微光市集 🌙", desc: "數十家在地青創品牌、手作與暖心美食攤位，在羅馬廣場草地上溫馨開市。" },
        { title: "音樂盛會 🎸", desc: "由校友樂團「時光倒流」與知名壓軸歌手輪番上陣，用音樂寫下校園記憶。" },
        { title: "即時抽獎 🎁", desc: "入場一掃 QR Code 即完成報到並自動加入抽獎名冊，頭獎 iPad Air 等你帶回家！" }
      ],
      faqs: [
        { q: "活動是完全免費的嗎？需要先索票嗎？", a: "是的，本次活動完全免費開放！但為了維持現場安全與統計抽獎資格，請先在官網填寫簡單報名表單，取得專屬的電子 QR Code 門票。" },
        { q: "如果遇到下雨活動還會照常舉行嗎？", a: "若遇中小雨，創意市集攤位全面移至四維堂內及帳篷區，音樂會與開幕式正常進行；若遇豪大雨，將控制室內入場人數並同步線上轉播。" },
        { q: "報名成功後如果沒收到信怎麼辦？", a: "報名送出後，畫面將立即顯示您的入場 QR Code 票券，建議您可以直接截圖保存！如果您有填寫正確的 Email，系統也會同步寄送電子憑證到您的信箱。" }
      ]
    },
    registrationFields: [
      { id: "dept_or_org", label: "系級 / 所屬單位", type: "text", placeholder: "例如：企管三 / 傳播院 / 校友", options: [], required: true },
      { id: "how_did_you_know", label: "從哪裡得知本活動？", type: "select", placeholder: "", options: ["Instagram", "Threads", "校園海報", "親友推薦"], required: false }
    ],
    customEmailNote: "感謝您的報名！請於活動當天晚上 18:00 後，至四維堂入口出示此 QR Code 供工作人員掃碼報到。現場備有限量微光紙燈籠與活動折價券喔！"
  }
};

const MOCK_REGISTRATIONS = [
  { id: "reg_1", name: "李小彥", email: "chengwei.li@gmail.com", phone: "0912-345-678", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732915200 }, customAnswers: { dept_or_org: "財政學系三", how_did_you_know: "Instagram" } },
  { id: "reg_2", name: "陳婉婷", email: "wanting_c@yahoo.com.tw", phone: "0923-456-789", checkedIn: true, raffleWon: true, rafflePrize: "頭獎 (iPad Air)", createdAt: { seconds: 1732915300 }, customAnswers: { dept_or_org: "傳播學院一", how_did_you_know: "校園海報" } },
  { id: "reg_3", name: "王誌嘉", email: "zhijia.wang@gmail.com", phone: "0934-567-890", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732915400 }, customAnswers: { dept_or_org: "企管系畢業校友", how_did_you_know: "親友推薦" } },
  { id: "reg_4", name: "林小蓁", email: "jenny_lin@nccu.edu.tw", phone: "0945-678-901", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732915500 }, customAnswers: { dept_or_org: "社會系四", how_did_you_know: "Threads" } },
  { id: "reg_5", name: "張家豪", email: "jiahao.chang@gmail.com", phone: "0956-789-012", checkedIn: false, raffleWon: false, createdAt: { seconds: 1732915600 }, customAnswers: { dept_or_org: "地政系二", how_did_you_know: "校園海報" } },
  { id: "reg_6", name: "許雅婷", email: "yating_hsu@gmail.com", phone: "0967-890-123", checkedIn: true, raffleWon: true, rafflePrize: "市集消費折抵大紅包 (NT$500)", createdAt: { seconds: 1732915700 }, customAnswers: { dept_or_org: "國貿所二", how_did_you_know: "Instagram" } },
  { id: "reg_7", name: "劉哲宇", email: "zheyu.liu@gmail.com", phone: "0978-901-234", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732915800 }, customAnswers: { dept_or_org: "經濟學系四", how_did_you_know: "Threads" } },
  { id: "reg_8", name: "黃晴晴", email: "sunny_hwang@gmail.com", phone: "0989-012-345", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732915900 }, customAnswers: { dept_or_org: "外交系三", how_did_you_know: "校園海報" } },
  { id: "reg_9", name: "謝易修", email: "yixiu_hsieh@outlook.com", phone: "0990-123-456", checkedIn: false, raffleWon: false, createdAt: { seconds: 1732916000 }, customAnswers: { dept_or_org: "中文所博士班", how_did_you_know: "親友推薦" } },
  { id: "reg_10", name: "郭美心", email: "meixin.guo@gmail.com", phone: "0911-222-333", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732916100 }, customAnswers: { dept_or_org: "教職員 (校史館)", how_did_you_know: "校內公告" } },
  { id: "reg_11", name: "蕭立德", email: "lide.hsiao@gmail.com", phone: "0922-333-444", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732916200 }, customAnswers: { dept_or_org: "政治系四", how_did_you_know: "Threads" } },
  { id: "reg_12", name: "詹博鈞", email: "bojun_jan@gmail.com", phone: "0933-444-555", checkedIn: false, raffleWon: false, createdAt: { seconds: 1732916300 }, customAnswers: { dept_or_org: "法律系二", how_did_you_know: "Instagram" } },
  { id: "reg_13", name: "周若妤", email: "ruoyu_chou@gmail.com", phone: "0944-555-666", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732916400 }, customAnswers: { dept_or_org: "統計系三", how_did_you_know: "親友推薦" } },
  { id: "reg_14", name: "徐子揚", email: "ziyang_xu@gmail.com", phone: "0955-666-777", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732916500 }, customAnswers: { dept_or_org: "資管系畢業校友", how_did_you_know: "校內海報" } },
  { id: "reg_15", name: "曾映彤", email: "yingtong_tseng@gmail.com", phone: "0966-777-888", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732916600 }, customAnswers: { dept_or_org: "財政學系四", how_did_you_know: "Threads" } },
  { id: "reg_16", name: "丁偉傑", email: "weijie.ding@gmail.com", phone: "0977-888-999", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732916700 }, customAnswers: { dept_or_org: "英文系一", how_did_you_know: "Instagram" } },
  { id: "reg_17", name: "高宇軒", email: "yuxuan.gao@gmail.com", phone: "0988-999-000", checkedIn: false, raffleWon: false, createdAt: { seconds: 1732916800 }, customAnswers: { dept_or_org: "心理系四", how_did_you_know: "親友推薦" } },
  { id: "reg_18", name: "沈家妤", email: "jiayu_shen@gmail.com", phone: "0919-111-222", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732916900 }, customAnswers: { dept_or_org: "歷史系三", how_did_you_know: "校內公告" } },
  { id: "reg_19", name: "江明翰", email: "minghan.jiang@gmail.com", phone: "0929-222-333", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732917000 }, customAnswers: { dept_or_org: "金融系畢業校友", how_did_you_know: "Instagram" } },
  { id: "reg_20", name: "邱怡婷", email: "yiting_chiu@gmail.com", phone: "0939-333-444", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732917100 }, customAnswers: { dept_or_org: "韓文系二", how_did_you_know: "校園海報" } },
  { id: "reg_21", name: "蔡佳穎", email: "jiaying_tsai@gmail.com", phone: "0949-444-555", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732917200 }, customAnswers: { dept_or_org: "大傳所二", how_did_you_know: "Threads" } },
  { id: "reg_22", name: "潘威廷", email: "weiting_pan@gmail.com", phone: "0959-555-666", checkedIn: true, raffleWon: false, createdAt: { seconds: 1732917300 }, customAnswers: { dept_or_org: "會計系三", how_did_you_know: "校內海報" } },
  { id: "reg_23", name: "董宇翔", email: "yuxiang_dong@gmail.com", phone: "0969-666-777", checkedIn: false, raffleWon: false, createdAt: { seconds: 1732917400 }, customAnswers: { dept_or_org: "法律系四", how_did_you_know: "親友推薦" } }
];
const MOCK_INTERACTION_DATA = {
  interactionSettings: {
    requireApproval: true
  },
  interactionStage: {
    mode: "poll",
    activePollId: "poll_demo_1",
    spotlightQuestionId: null
  },
  interactionPolls: [
    {
      id: "poll_demo_1",
      question: "今晚的《微光漫遊》校慶之夜，你最難忘的政大角落是哪裡？",
      options: [
        { id: "opt_demo_1", text: "四維堂前草地與羅馬廣場", isCorrect: false },
        { id: "opt_demo_2", text: "達賢圖書館湖畔步道", isCorrect: false },
        { id: "opt_demo_3", text: "水岸電梯與醉夢溪畔", isCorrect: false },
        { id: "opt_demo_4", text: "指南路宵夜街與麥側", isCorrect: false }
      ],
      allowMultiple: false,
      blindVoting: false,
      status: "open",
      createdAt: 1732916000000
    },
    {
      id: "poll_demo_2",
      question: "【校慶有獎徵答】國立政治大學於西元哪一年在臺復校？",
      options: [
        { id: "opt_demo_2a", text: "1927 年", isCorrect: false },
        { id: "opt_demo_2b", text: "1954 年", isCorrect: true },
        { id: "opt_demo_2c", text: "1968 年", isCorrect: false }
      ],
      allowMultiple: false,
      blindVoting: true,
      status: "draft",
      createdAt: 1732916100000
    }
  ],
  interactionPollCounts: {
    opt_demo_1: 48,
    opt_demo_2: 62,
    opt_demo_3: 35,
    opt_demo_4: 54,
    opt_demo_2a: 12,
    opt_demo_2b: 89,
    opt_demo_2c: 19
  },
  interactionQuestions: [
    {
      id: "q_demo_1",
      text: "畢業五年第一次回母校參加校慶晚會，羅馬廣場的市集氛圍超棒！想點歌《披星戴月的想你》！",
      author: "企管系校友",
      isAnonymous: false,
      status: "approved",
      createdAt: 1732916500000
    },
    {
      id: "q_demo_2",
      text: "請問現場領取的限量微光紙燈籠，活動結束後可以帶回家作紀念嗎？",
      author: "財政三 李同學",
      isAnonymous: false,
      status: "answered",
      createdAt: 1732916000000
    },
    {
      id: "q_demo_3",
      text: "草地音樂節最後會有大合照時間嗎？想跟樂團一起入鏡！",
      author: "匿名參與者",
      isAnonymous: true,
      status: "pending",
      createdAt: 1732916800000
    }
  ],
  interactionQuestionUpvotes: {
    q_demo_1: 31,
    q_demo_2: 18,
    q_demo_3: 9
  }
};

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const isDemoQuery = (id) => id === "demo_event_id" || id === "pauu6K8p2U394v";

  const publicEventId = params.get("event");
  if (publicEventId) {
    return (
      <PublicEventPage
        eventId={publicEventId}
        demoData={isDemoQuery(publicEventId) ? MOCK_DEMO_DATA : null}
      />
    );
  }

  const raffleEventId = params.get("raffle");
  if (raffleEventId) {
    return (
      <PublicRafflePage
        eventId={raffleEventId}
        demoData={isDemoQuery(raffleEventId) ? MOCK_DEMO_DATA : null}
        demoRegistrations={isDemoQuery(raffleEventId) ? MOCK_REGISTRATIONS : null}
      />
    );
  }

  const interactEventId = params.get("interact");
  if (interactEventId) {
    return (
      <PublicInteractionStage
        eventId={interactEventId}
        demoData={isDemoQuery(interactEventId) ? MOCK_DEMO_DATA : null}
        demoInteraction={isDemoQuery(interactEventId) ? MOCK_INTERACTION_DATA : null}
      />
    );
  }

  const joinEventId = params.get("join");
  if (joinEventId) {
    return (
      <PublicInteractionJoin
        eventId={joinEventId}
        demoData={isDemoQuery(joinEventId) ? MOCK_DEMO_DATA : null}
        demoInteraction={isDemoQuery(joinEventId) ? MOCK_INTERACTION_DATA : null}
      />
    );
  }

  const [viewMode, setViewMode] = useState("landing");

  const [user, setUser] = useState(null);
  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem("gemini_api_key") || localStorage.getItem("api_key_gemini") || ""
  );
  const [history, setHistory] = useState([]);
  const [deletingEventId, setDeletingEventId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingStepIdx, setLoadingStepIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [exportingType, setExportingType] = useState("");
  const [activeTab, setActiveTab] = useState("proposal");
  const [highlightForm, setHighlightForm] = useState(false);

  const [toast, setToast] = useState(null);
  const titleInputRef = useRef(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!loading) {
      setLoadingStepIdx(0);
      return;
    }
    const interval = setInterval(() => {
      setLoadingStepIdx((prev) => (prev + 1) % LOADING_STEPS.length);
    }, 2800);
    return () => clearInterval(interval);
  }, [loading]);

  const [currentEventId, setCurrentEventId] = useState(null);
  const [isPrivateEvent, setIsPrivateEvent] = useState(false);
  const [registrations, setRegistrations] = useState([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedQuickKey, setCopiedQuickKey] = useState("");

  const [emailjsConfig, setEmailjsConfig] = useState({
    serviceId: "",
    templateId: "",
    publicKey: ""
  });
  const [showEmailjsHelp, setShowEmailjsHelp] = useState(false);
  const [copiedTemplateHtml, setCopiedTemplateHtml] = useState(false);

  const [securityProfile, setSecurityProfile] = useState(null);
  const [privacyLocked, setPrivacyLocked] = useState(true);
  const [securityModalMode, setSecurityModalMode] = useState(null);

  const [formData, setFormData] = useState({
    title: "2026 政大之夜：微光漫遊",
    startDateTime: "2026-12-18T18:00",
    endDateTime: "2026-12-18T21:30",
    organizer: "政治大學學生會活動部",
    location: "四維堂",
    headcount: "300",
    audience: "全校大學生與研究生"
  });

  const [posterBase64, setPosterBase64] = useState("");
  const [aiResult, setAiResult] = useState(null);

  useEffect(() => {
    getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          showToast(`歡迎回來，${result.user.displayName || "主辦人"}！`);
        }
      })
      .catch((err) => {
        console.error("Google 跳轉登入失敗:", err);
      });

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        fetchUserEvents(currentUser.uid);
        try {
          const secSnap = await getDoc(doc(db, "security_profiles", currentUser.uid));
          if (secSnap.exists()) {
            setSecurityProfile(secSnap.data());
            setPrivacyLocked(true);
          } else {
            setSecurityProfile(null);
          }
        } catch (err) {
          console.error("讀取安全設定失敗:", err);
        }
      } else {
        setHistory([]);
        setSecurityProfile(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const fetchUserEvents = async (uid) => {
    const q = query(collection(db, "events"), where("uid", "==", uid));
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    setHistory(list);
  };

  const fetchEventRegistrations = async (eventId) => {
    if (!eventId) return;
    const q = query(collection(db, "registrations"), where("eventId", "==", eventId));
    const snapshot = await getDocs(q);
    const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    setRegistrations(list);
  };

  const handleLogin = () => {
    signInWithPopup(auth, googleProvider).catch((err) => {
      if (
        err.code === "auth/popup-blocked" ||
        err.code === "auth/cancelled-popup-request" ||
        err.code === "auth/operation-not-supported-in-this-environment"
      ) {
        signInWithRedirect(auth, googleProvider).catch((redirectErr) => {
          console.error("Google 跳轉登入失敗:", redirectErr);
          alert("Google 登入失敗：" + redirectErr.message);
        });
      } else if (err.code !== "auth/popup-closed-by-user") {
        console.error("Google 登入失敗:", err);
        alert("Google 登入失敗：" + err.message);
      }
    });
  };

  const handleLogout = () => signOut(auth);

  const handleDeleteHistoryItem = async (e, item) => {
    e.stopPropagation();
    if (!user) return;
    const confirmed = window.confirm(
      `確定要刪除「${item.formData?.title || "未命名活動"}」嗎？\n此動作將一併清除雲端活動資料與報名紀錄，且無法復原。`
    );
    if (!confirmed) return;

    setDeletingEventId(item.id);
    try {
      try {
        const regQ = query(collection(db, "registrations"), where("eventId", "==", item.id));
        const regSnap = await getDocs(regQ);
        await Promise.all(regSnap.docs.map((d) => deleteDoc(doc(db, "registrations", d.id))));
      } catch (regErr) {
        console.warn("清理關聯報名資料略過:", regErr);
      }

      await deleteDoc(doc(db, "events", item.id));
      setHistory((prev) => prev.filter((ev) => ev.id !== item.id));

      if (currentEventId === item.id) {
        setAiResult(null);
        setCurrentEventId(null);
        setRegistrations([]);
        setIsPrivateEvent(false);
        setActiveTab("proposal");
      }
      showToast(`已刪除「${item.formData?.title || "活動專案"}」`, "info");
    } catch (err) {
      alert("刪除活動失敗：" + err.message);
    } finally {
      setDeletingEventId(null);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const compressed = await compressImageToBase64(file);
    setPosterBase64(compressed);
    showToast("主視覺海報已載入，準備進行色彩萃取！");
  };

  const handleResetToNewEvent = () => {
    setAiResult(null);
    setCurrentEventId(null);
    setRegistrations([]);
    setIsPrivateEvent(false);
    setActiveTab("proposal");
    setViewMode("editor");
    setHighlightForm(true);
    setTimeout(() => setHighlightForm(false), 1200);
    titleInputRef.current?.focus();
  };

  const handleEnterEditor = (isDemo) => {
    setViewMode("editor");
    if (isDemo) {
      setFormData(MOCK_DEMO_DATA.formData);
      setPosterBase64(MOCK_DEMO_DATA.posterBase64);
      setAiResult(MOCK_DEMO_DATA.aiResult);
      setCurrentEventId("demo_event_id");
      setIsPrivateEvent(false);
      setRegistrations(MOCK_REGISTRATIONS);
      setActiveTab("proposal");
      showToast("示範專案載入成功！無須輸入 API Key 即可自由測試與匯出檔案。", "info");
    } else {
      setHighlightForm(true);
      setTimeout(() => setHighlightForm(false), 1200);
    }
  };

  const normalizeAiResult = (raw) => ({
    ...raw,
    budget: raw.budget || [],
    equipment: raw.equipment || [],
    customEmailNote: raw.customEmailNote || "活動當天請出示此 QR Code 供工作人員掃描報到。",
    landingPage: {
      heroHeadline: raw.landingPage?.heroHeadline || "",
      heroSubtitle: raw.landingPage?.heroSubtitle || "",
      featureCards: raw.landingPage?.featureCards || [],
      faqs: raw.landingPage?.faqs || []
    },
    registrationFields: raw.registrationFields || []
  });

  const handleGenerate = async () => {
    const effectiveKey = apiKey.trim() || DEFAULT_API_KEY;
    if (!effectiveKey) {
      return alert("請先在左下角輸入您自己的免費 Gemini API Key（可點擊輸入框旁的「免費申請 ↗」取得）！");
    }
    if (apiKey.trim()) {
      localStorage.setItem("gemini_api_key", apiKey.trim());
    }

    setLoading(true);
    try {
      const generated = await generateEventPlan({
        apiKey: effectiveKey,
        formData,
        posterBase64
      });
      const normalized = normalizeAiResult(generated);
      setAiResult(normalized);

      const savePromise = addDoc(collection(db, "events"), {
        uid: user ? user.uid : "guest",
        isPrivate: isPrivateEvent,
        formData,
        posterBase64,
        aiResult: normalized,
        emailjsConfig,
        createdAt: serverTimestamp()
      });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("寫入 Firebase 資料庫逾時，請檢查網路與 Firestore 設定。")), 10000)
      );

      const docRef = await Promise.race([savePromise, timeoutPromise]);
      setCurrentEventId(docRef.id);
      setRegistrations([]);
      showToast("企劃與活動官網已生成並存檔！");

      if (user) {
        fetchUserEvents(user.uid);
      }
    } catch (err) {
      alert("發生錯誤：" + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveChanges = async () => {
    if (currentEventId === "demo_event_id") {
      return alert("「示範專案模式」不開放對公用雲端資料庫覆蓋，但您可以在此頁面自由修改、體驗前台與下載匯出所有 Word / Excel / PPT / 識別證！");
    }
    if (!currentEventId || !aiResult) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, "events", currentEventId), {
        isPrivate: isPrivateEvent,
        formData,
        posterBase64,
        aiResult,
        emailjsConfig,
        updatedAt: serverTimestamp()
      });
      if (user) fetchUserEvents(user.uid);
      setSavedSuccess(true);
      showToast("修改已同步儲存！");
      setTimeout(() => setSavedSuccess(false), 2500);
    } catch (err) {
      alert("儲存修改失敗：" + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEventPrivacy = async () => {
    if (currentEventId === "demo_event_id") {
      return alert("「示範專案」不支援修改雲端隱私設定喔！");
    }
    if (!user) return alert("請先登入 Google 帳號才能啟用活動加密保護。");
    if (!securityProfile) {
      setSecurityModalMode("setup");
      return;
    }
    const nextPrivate = !isPrivateEvent;
    setIsPrivateEvent(nextPrivate);
    if (currentEventId) {
      try {
        await updateDoc(doc(db, "events", currentEventId), { isPrivate: nextPrivate });
        fetchUserEvents(user.uid);
        showToast(nextPrivate ? "已切換為規劃中未公開" : "活動官網已設為公開", "info");
      } catch (err) {
        alert("更新公開狀態失敗：" + err.message);
      }
    }
  };

  const handleTogglePrivacyLock = () => {
    if (currentEventId === "demo_event_id") {
      setPrivacyLocked(!privacyLocked);
      showToast(privacyLocked ? "已解鎖示範個資，展示完整資料" : "已重新上鎖示範個資", "info");
      return;
    }
    if (!user) return alert("請先登入 Google 帳號並設定安全帳密。");
    if (!securityProfile) {
      setSecurityModalMode("setup");
      return;
    }
    if (privacyLocked) {
      setSecurityModalMode("unlock");
    } else {
      setPrivacyLocked(true);
      showToast("個資隱碼鎖已重新上鎖", "info");
    }
  };

  const handleExport = async (type) => {
    if (!aiResult) return;
    const isMasked = privacyLocked && (currentEventId === "demo_event_id" || !!securityProfile);

    if ((type === "excel" || type === "attendance") && isMasked && currentEventId !== "demo_event_id") {
      const unlockFirst = confirm(
        "目前「個資隱碼鎖」處於上鎖狀態。\n\n按「確定」先輸入安全帳密解鎖以匯出完整個資；\n按「取消」則直接以隱碼遮罩形式匯出試算表。"
      );
      if (unlockFirst) {
        setSecurityModalMode("unlock");
        return;
      }
    }

    setExportingType(type);
    try {
      if (type === "word") {
        await exportToWord({ formData, aiResult });
        showToast("已匯出 Word 活動企劃書！");
      } else if (type === "excel") {
        exportToExcel({ formData, aiResult, registrations });
        showToast("已匯出 Excel 活動總表！");
      } else if (type === "attendance") {
        await exportAttendanceAndRaffleExcel({
          eventId: currentEventId,
          formData,
          aiResult,
          fallbackRegistrations: registrations,
          maskSensitive: isMasked
        });
        showToast("已同步匯出最新報名與抽獎名冊！");
      } else if (type === "ppt") {
        await exportToPPT({ formData, posterBase64, aiResult });
        showToast("已匯出主視覺提案簡報！");
      }
    } catch (err) {
      alert("匯出檔案發生錯誤：" + err.message);
    } finally {
      setExportingType("");
    }
  };

  const loadHistoryItem = (item) => {
    const fd = item.formData;
    setFormData({
      ...fd,
      startDateTime: fd.startDateTime || (fd.date ? `${fd.date}T18:00` : "2026-12-18T18:00"),
      endDateTime: fd.endDateTime || (fd.date ? `${fd.date}T21:30` : "2026-12-18T21:30")
    });
    setPosterBase64(item.posterBase64 || "");
    setAiResult(normalizeAiResult(item.aiResult));
    setEmailjsConfig({
      serviceId: item.emailjsConfig?.serviceId || "",
      templateId: item.emailjsConfig?.templateId || "",
      publicKey: item.emailjsConfig?.publicKey || ""
    });
    setCurrentEventId(item.id);
    setIsPrivateEvent(!!item.isPrivate);
    if (securityProfile) setPrivacyLocked(true);
    fetchEventRegistrations(item.id);
    setViewMode("editor");
    showToast(`已載入「${fd.title}」`, "info");
  };

  const resolvedId = currentEventId;
  const publicUrl = resolvedId ? `${window.location.origin}/?event=${resolvedId}` : "";
  const raffleStageUrl = resolvedId ? `${window.location.origin}/?raffle=${resolvedId}` : "";
  const interactStageUrl = resolvedId ? `${window.location.origin}/?interact=${resolvedId}` : "";
  const interactJoinUrl = resolvedId ? `${window.location.origin}/?join=${resolvedId}` : "";

  const handleCopyUrl = () => {
    if (!publicUrl) return;
    navigator.clipboard.writeText(publicUrl);
    setCopiedLink(true);
    showToast("公開活動官網連結已複製！");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyQuickChannel = (key, url, label) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedQuickKey(key);
    showToast(`已複製「${label}」測試連結！`);
    setTimeout(() => setCopiedQuickKey(""), 2000);
  };

  const hasCompleteEmailjs = Boolean(
    emailjsConfig.serviceId.trim() &&
    emailjsConfig.templateId.trim() &&
    emailjsConfig.publicKey.trim()
  );

  const primaryColor = aiResult?.themeColors?.primary || "#370D00";
  const secondaryColor = aiResult?.themeColors?.secondary || "#A46843";
  const totalBudget = (aiResult?.budget || []).reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const checkedInTotal = registrations.filter((r) => r.checkedIn).length;

  if (viewMode === "landing") {
    return (
      <LandingCover
        onEnterEditor={handleEnterEditor}
        user={user}
        onLogin={handleLogin}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#D5D2C1] text-[#370D00] flex flex-col md:flex-row font-sans selection:bg-[#BD8E62]/50 selection:text-[#370D00]">
      {toast && (
        <div className="no-print fixed top-4 right-4 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#370D00]/95 backdrop-blur-md text-[#F7F5EE] text-xs font-medium shadow-hickory-soft border border-[#BD8E62]/40 transition-all">
          {toast.type === "info" ? (
            <Info className="w-4 h-4 text-[#BD8E62] shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#BD8E62] shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {securityModalMode && user && (
        <SecurityModal
          uid={user.uid}
          mode={securityModalMode}
          existingProfile={securityProfile}
          onClose={() => setSecurityModalMode(null)}
          onSuccess={(profile) => {
            setSecurityProfile(profile);
            if (securityModalMode === "unlock") {
              setViewMode("editor");
              setPrivacyLocked(false);
              showToast("個資隱碼鎖已解鎖");
            } else {
              showToast("安全加密帳密設定已更新");
            }
            setSecurityModalMode(null);
          }}
        />
      )}

      {showEmailjsHelp && (
        <div className="fixed inset-0 z-50 bg-[#370D00]/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#F7F5EE] rounded-2xl max-w-lg w-full max-h-[88vh] overflow-y-auto p-6 shadow-2xl border border-[#370D00]/20 space-y-4">
            <div className="flex items-center justify-between border-b border-[#370D00]/15 pb-3">
              <div className="flex items-center gap-2 font-bold text-base text-[#370D00]">
                <Mail className="w-5 h-5 text-[#A46843]" /> 如何免費開通 EmailJS 自動寄送門票信？
              </div>
              <button onClick={() => setShowEmailjsHelp(false)} className="p-1 text-[#370D00]/60 hover:text-[#370D00]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#370D00]/80 leading-relaxed">
              EmailJS 提供每月 <strong>200 封免費寄信額度</strong>（無需綁定信用卡）。若未填寫以下三組代碼，參加者報名後仍可直接在網頁看到 QR Code 截圖入場，僅不自動寄出通知信。
            </p>

            <div className="space-y-3 text-xs text-[#370D00]">
              <div className="p-3.5 bg-[#D5D2C1]/55 rounded-xl border border-[#370D00]/15 space-y-1">
                <p className="font-bold">步驟 1：註冊帳號並連接 Gmail（取得 Service ID）</p>
                <p className="leading-relaxed text-[#370D00]/85">
                  前往 <a href="https://www.emailjs.com/" target="_blank" rel="noreferrer" className="text-[#A46843] underline font-semibold">emailjs.com 官網 ↗</a> 免費註冊登入 → 點左側 <strong>Email Services</strong> → <strong>Add New Service</strong> → 選擇 <strong>Gmail</strong> 並完成授權，複製產生的 <strong>Service ID</strong>。
                </p>
              </div>

              <div className="p-3.5 bg-[#D5D2C1]/55 rounded-xl border border-[#370D00]/15 space-y-2">
                <p className="font-bold">步驟 2：建立信件範本（取得 Template ID）</p>
                <p className="leading-relaxed text-[#370D00]/85">
                  點左側 <strong>Email Templates</strong> → <strong>Create New Template</strong>：
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[#370D00]/80">
                  <li>右側 <strong>To Email</strong> 欄位務必填入：<code className="bg-[#F7F5EE] px-1.5 py-0.5 rounded border border-[#370D00]/15">{"{{to_email}}"}</code></li>
                  <li>信件主旨（Subject）可填入：<code className="bg-[#F7F5EE] px-1.5 py-0.5 rounded border border-[#370D00]/15">【報名成功】{"{{event_title}}"} 電子入場憑證</code></li>
                  <li>信件內容點擊工具列 <code className="bg-[#F7F5EE] px-1.5 py-0.5 rounded border border-[#370D00]/15">&lt;&gt;</code> 原始碼模式，貼上以下現成範本並按 Save：</li>
                </ul>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(EMAILJS_TEMPLATE_HTML);
                      setCopiedTemplateHtml(true);
                      setTimeout(() => setCopiedTemplateHtml(false), 2000);
                    }}
                    className="px-3 py-1.5 bg-[#370D00] text-[#F7F5EE] rounded-lg text-xs font-medium flex items-center gap-1.5 hover:bg-[#A46843] transition"
                  >
                    {copiedTemplateHtml ? <><Check className="w-3.5 h-3.5 text-[#BD8E62]" /> 已複製信件 HTML 範本</> : <><Copy className="w-3.5 h-3.5 text-[#BD8E62]" /> 一鍵複製現成信件 HTML 範本</>}
                  </button>
                </div>
                <p className="text-[#370D00]/70">存檔後切換到上方 <strong>Settings</strong> 分頁，複製 <strong>Template ID</strong>。</p>
              </div>

              <div className="p-3.5 bg-[#D5D2C1]/55 rounded-xl border border-[#370D00]/15 space-y-1">
                <p className="font-bold">步驟 3：複製 Public Key 並回填儲存</p>
                <p className="leading-relaxed text-[#370D00]/85">
                  點擊 EmailJS 左下角 <strong>Account</strong> → <strong>General</strong>，複製 <strong>Public Key</strong>。將三組代碼貼入後台欄位後，務必點擊頁面右上角「<strong>儲存所有修改</strong>」即完成開通！
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowEmailjsHelp(false)}
                className="px-5 py-2 bg-[#370D00] text-[#F7F5EE] rounded-xl text-xs font-semibold hover:bg-[#A46843] transition"
              >
                我瞭解了
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 左側欄 */}
      <aside className="no-print w-full md:w-64 bg-[#F7F5EE] border-r border-[#370D00]/15 p-5 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center justify-between mb-6">
            <button
              type="button"
              onClick={() => setViewMode("landing")}
              className="flex items-center gap-2.5 text-left group"
              title="回到品牌介紹外衣首頁"
            >
              <div className="w-8 h-8 rounded-xl bg-[#370D00] text-[#F7F5EE] flex items-center justify-center group-hover:bg-[#A46843] transition">
                <Sparkles className="w-4 h-4 text-[#BD8E62]" />
              </div>
              <div>
                <span className="font-bold text-base tracking-tight text-[#370D00] block leading-none">
                  Event Copilot
                </span>
                <span className="text-[11px] text-[#A46843] font-medium">
                  策展企劃工作台
                </span>
              </div>
            </button>
          </div>

          {user ? (
            <div className="mb-4 space-y-2">
              <div className="p-3 bg-[#D5D2C1]/55 border border-[#370D00]/15 rounded-xl flex items-center justify-between">
                <div className="truncate pr-2">
                  <p className="text-[11px] text-[#370D00]/60">已登入帳號</p>
                  <p className="text-sm font-bold text-[#370D00] truncate">{user.displayName}</p>
                </div>
                <button onClick={handleLogout} className="p-1.5 text-[#370D00]/60 hover:text-[#370D00] transition" title="登出">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>

              <button
                onClick={() => setSecurityModalMode("setup")}
                className="w-full py-2 px-3 rounded-xl text-xs font-medium flex items-center justify-between border border-[#370D00]/15 bg-[#BD8E62]/25 text-[#370D00] hover:bg-[#BD8E62]/40 transition"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <KeyRound className="w-3.5 h-3.5 text-[#A46843] shrink-0" />
                  <span className="truncate">{securityProfile ? `安全鎖：${securityProfile.securityAccount}` : "設定安全加密帳密"}</span>
                </span>
                <span className="underline text-[#A46843] font-semibold shrink-0 ml-1">{securityProfile ? "修改" : "設定"}</span>
              </button>
            </div>
          ) : (
            <button
              onClick={handleLogin}
              className="w-full mb-5 py-2.5 px-4 bg-[#370D00] text-[#F7F5EE] rounded-xl text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#A46843] transition"
            >
              <LogIn className="w-4 h-4 text-[#BD8E62]" /> Google 帳號登入
            </button>
          )}

          <div className="flex gap-2 mb-4">
            <button
              type="button"
              onClick={handleResetToNewEvent}
              className="flex-1 py-2 px-3 rounded-xl border border-[#A46843]/40 bg-[#BD8E62]/25 hover:bg-[#BD8E62]/40 text-[#370D00] text-xs font-semibold flex items-center justify-center gap-1 transition"
              title="開新專案"
            >
              <PlusCircle className="w-3.5 h-3.5 text-[#A46843]" /> 新活動
            </button>
            <button
              type="button"
              onClick={() => setViewMode("landing")}
              className="px-3 py-2 rounded-xl border border-[#370D00]/20 bg-[#F7F5EE] hover:bg-[#D5D2C1]/60 text-[#370D00] text-xs font-semibold flex items-center justify-center gap-1 transition"
              title="返回介紹大廳外衣"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> 首頁
            </button>
          </div>

          <div className="text-[11px] font-bold text-[#370D00]/60 tracking-wider mb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <FolderClock className="w-3.5 h-3.5 text-[#A46843]" /> 歷史活動專案
            </span>
            {history.length > 0 && (
              <span className="text-[10px] font-mono text-[#370D00]/50">{history.length} 筆</span>
            )}
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
            {history.length === 0 ? (
              <p className="text-xs text-[#370D00]/55 py-2">
                {user ? "尚無儲存紀錄，生成後將自動存檔" : "登入後即可保存與管理歷次專案"}
              </p>
            ) : (
              history.map((item) => (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => loadHistoryItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") loadHistoryItem(item);
                  }}
                  className={`group w-full text-left p-2.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                    currentEventId === item.id
                      ? "border-[#370D00] bg-[#BD8E62]/30"
                      : "border-[#370D00]/12 hover:border-[#A46843] bg-[#F7F5EE]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <p className="text-xs font-bold text-[#370D00] truncate">
                        {item.formData.title}
                      </p>
                      {item.isPrivate && (
                        <Lock className="w-3 h-3 text-[#A46843] shrink-0" title="未公開加密活動" />
                      )}
                    </div>
                    <p className="text-[11px] text-[#370D00]/65 mt-0.5 truncate">{formatEventTimeRange(item.formData)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteHistoryItem(e, item)}
                    disabled={deletingEventId === item.id}
                    title="刪除此活動專案"
                    className="p-1.5 rounded-lg text-[#370D00]/45 hover:text-red-700 hover:bg-red-500/10 transition shrink-0 disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="pt-4 border-t border-[#370D00]/15 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[#370D00]">
              個人 Gemini API Key
            </label>
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-[#A46843] font-semibold hover:underline"
            >
              免費申請 ↗
            </a>
          </div>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => {
              setApiKey(e.target.value);
              localStorage.setItem("gemini_api_key", e.target.value);
            }}
            placeholder={DEFAULT_API_KEY ? "已啟用本機預設金鑰" : "貼上您的 Google AI Studio 金鑰"}
            disabled={currentEventId === "demo_event_id"}
            className="w-full px-3 py-1.5 text-xs border border-[#370D00]/25 rounded-lg focus:outline-none focus:border-[#A46843] bg-[#D5D2C1]/45 text-[#370D00] disabled:opacity-50"
          />
          <p className="text-[11px] text-[#370D00]/60 leading-tight">
            {currentEventId === "demo_event_id" ? "★「示範專案」免輸入金鑰直接體驗所有功能！" : "金鑰僅儲存於您的本機瀏覽器，自動匹配 Gemini 模型進行視覺取色與策展。"}
          </p>
        </div>
      </aside>

      {/* 中間欄：活動資料輸入與主視覺上傳 */}
      <section
        className={`no-print w-full md:w-96 bg-[#F7F5EE] border-r border-[#370D00]/15 p-6 overflow-y-auto shrink-0 transition-all duration-500 ${
          highlightForm ? "ring-2 ring-inset ring-[#A46843] bg-[#BD8E62]/15" : ""
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-bold text-[#370D00] flex items-center gap-2">
            <span className="w-5 h-5 rounded-md bg-[#370D00] text-[#F7F5EE] text-xs flex items-center justify-center">
              1
            </span>
            活動基本參數
          </h2>
          {currentEventId === "demo_event_id" && (
            <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#A46843] text-[#F7F5EE] font-mono">DEMO MODE</span>
          )}
        </div>

        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-medium text-[#370D00]/75 mb-1">活動主題</label>
            <input
              ref={titleInputRef}
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] focus:outline-none focus:border-[#A46843] focus:bg-[#F7F5EE] transition"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#370D00]/75 mb-1">活動開始日期與時間</label>
            <input
              type="datetime-local"
              value={formData.startDateTime}
              onChange={(e) => setFormData({ ...formData, startDateTime: e.target.value })}
              className="w-full px-3 py-2 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] text-xs focus:outline-none focus:border-[#A46843]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#370D00]/75 mb-1">活動結束日期與時間</label>
            <input
              type="datetime-local"
              value={formData.endDateTime}
              onChange={(e) => setFormData({ ...formData, endDateTime: e.target.value })}
              className="w-full px-3 py-2 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] text-xs focus:outline-none focus:border-[#A46843]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-[#370D00]/75 mb-1">主辦單位</label>
              <input
                type="text"
                value={formData.organizer}
                onChange={(e) => setFormData({ ...formData, organizer: e.target.value })}
                className="w-full px-3 py-2 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] focus:outline-none focus:border-[#A46843]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#370D00]/75 mb-1">預估人數</label>
              <input
                type="number"
                value={formData.headcount}
                onChange={(e) => setFormData({ ...formData, headcount: e.target.value })}
                className="w-full px-3 py-2 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] focus:outline-none focus:border-[#A46843]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-[#370D00]/75 mb-1">活動地點</label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className="w-full px-3 py-2 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] focus:outline-none focus:border-[#A46843]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#370D00]/75 mb-1">目標受眾</label>
              <input
                type="text"
                value={formData.audience}
                onChange={(e) => setFormData({ ...formData, audience: e.target.value })}
                className="w-full px-3 py-2 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] focus:outline-none focus:border-[#A46843]"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between mt-6 mb-3">
          <h2 className="text-sm font-bold text-[#370D00] flex items-center gap-2">
            <span className="w-5 h-5 rounded-md bg-[#370D00] text-[#F7F5EE] text-xs flex items-center justify-center">
              2
            </span>
            上傳活動主視覺
          </h2>
          <span className="text-[11px] text-[#A46843] font-semibold">自動取色</span>
        </div>

        <label className="border-2 border-dashed border-[#370D00]/25 rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer hover:border-[#A46843] hover:bg-[#BD8E62]/15 transition bg-[#D5D2C1]/35">
          {posterBase64 ? (
            currentEventId === "demo_event_id" ? (
              <div className="relative group">
                <img src={posterBase64} alt="主視覺預覽" className="max-h-44 rounded-xl object-contain shadow-sm" />
                <div className="absolute inset-0 bg-[#370D00]/75 opacity-0 group-hover:opacity-100 transition rounded-xl flex items-center justify-center px-3 text-center text-xs text-[#F7F5EE] font-bold">
                  「政大校慶：微光漫遊」示範海報
                </div>
              </div>
            ) : (
              <img src={posterBase64} alt="主視覺預覽" className="max-h-40 rounded-xl object-contain" />
            )
          ) : (
            <>
              <div className="w-9 h-9 rounded-xl bg-[#F7F5EE] border border-[#370D00]/15 flex items-center justify-center mb-2">
                <Upload className="w-4 h-4 text-[#A46843]" />
              </div>
              <span className="text-xs font-medium text-[#370D00]/80">點擊上傳海報（自動取色並壓縮）</span>
              <span className="text-[11px] text-[#370D00]/55 mt-0.5">支援 JPG / PNG / WebP</span>
            </>
          )}
          <input type="file" accept="image/*" onChange={handleImageUpload} disabled={currentEventId === "demo_event_id"} className="hidden" />
        </label>

        {aiResult?.themeColors && (
          <div className="mt-3 p-3 rounded-xl bg-[#D5D2C1]/50 border border-[#370D00]/15 flex items-center justify-between text-xs">
            <div>
              <span className="font-semibold text-[#370D00]">萃取風格：{aiResult.themeColors.styleKeyword}</span>
              <p className="text-[11px] font-mono text-[#370D00]/65 mt-0.5">
                {primaryColor.toUpperCase()} • {secondaryColor.toUpperCase()}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full border-2 border-[#F7F5EE]" style={{ backgroundColor: primaryColor }} />
              <span className="w-5 h-5 rounded-full border-2 border-[#F7F5EE]" style={{ backgroundColor: secondaryColor }} />
            </div>
          </div>
        )}

        <button
          onClick={handleGenerate}
          disabled={loading || currentEventId === "demo_event_id"}
          style={{ backgroundColor: aiResult ? primaryColor : "#A46843" }}
          className="w-full mt-6 py-3.5 text-[#F7F5EE] rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90 transition disabled:opacity-50 shadow-hickory-soft"
        >
          <Sparkles className="w-4 h-4 text-[#D5D2C1]" />
          {loading ? "AI 正在生成企劃、預算與官網..." : currentEventId === "demo_event_id" ? "示範模式不支援重複生成" : "AI 一鍵生成企劃與官網"}
        </button>
      </section>

      {/* 右側欄 */}
      <main className="flex-1 p-5 md:p-8 overflow-y-auto bg-linen-dots">
        {loading ? (
          <div className="h-full min-h-[420px] flex items-center justify-center">
            <div className="max-w-md w-full bg-[#F7F5EE]/95 backdrop-blur-md rounded-3xl border border-[#370D00]/20 p-8 shadow-hickory-soft text-center space-y-5 relative overflow-hidden">
              <div className="pointer-events-none absolute -top-16 -right-16 w-44 h-44 rounded-full bg-[#BD8E62]/30 blur-2xl animate-aurora" />
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#370D00] text-[#F7F5EE] flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-[#BD8E62] animate-spin" />
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#A46843]">
                  正在整理策展內容
                </span>
                <h3 className="text-lg font-bold text-[#370D00]">
                  正在為您生成活動企劃與官網
                </h3>
                <p className="text-xs text-[#370D00]/75">
                  {LOADING_STEPS[loadingStepIdx]}
                </p>
              </div>
              <div className="w-full h-1.5 bg-[#D5D2C1] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#A46843] transition-all duration-700 rounded-full"
                  style={{ width: `${((loadingStepIdx + 1) / LOADING_STEPS.length) * 100}%` }}
                />
              </div>
            </div>
          </div>
        ) : !aiResult ? (
          <ShowcaseLanding
            onQuickStart={() => {
              setHighlightForm(true);
              setTimeout(() => setHighlightForm(false), 1200);
              titleInputRef.current?.focus();
            }}
          />
        ) : (
          <div className="max-w-4xl mx-auto space-y-5">
            <div
              className="rounded-2xl p-6 text-[#F7F5EE] shadow-hickory-soft flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative overflow-hidden"
              style={{ backgroundColor: primaryColor }}
            >
              <div className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#BD8E62]/20 blur-2xl" />
              <div className="relative z-10">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span
                    className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold text-[#F7F5EE]"
                    style={{ backgroundColor: secondaryColor }}
                  >
                    {formData.organizer}
                  </span>
                  {isPrivateEvent && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#D5D2C1]/25 text-[#F7F5EE]">
                      <Lock className="w-3 h-3" /> 規劃中加密未公開
                    </span>
                  )}
                  {currentEventId === "demo_event_id" && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#D5D2C1]/40 text-[#F7F5EE]">
                      ★ 示範專案（免填金鑰）
                    </span>
                  )}
                </div>
                <h1 className="text-2xl font-bold tracking-tight">{formData.title}</h1>
                <div className="flex flex-wrap gap-4 mt-3 text-xs text-[#F7F5EE]/85">
                  <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> {formatEventTimeRange(formData)}</span>
                  <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> {formData.location}</span>
                  <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> 預計 {formData.headcount} 人</span>
                </div>
              </div>

              <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  onClick={handleSaveChanges}
                  disabled={saving || currentEventId === "demo_event_id"}
                  style={{ backgroundColor: secondaryColor }}
                  className="px-4 py-2.5 text-[#F7F5EE] rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition disabled:opacity-50"
                >
                  {savedSuccess ? <><Check className="w-4 h-4" /> 已儲存至雲端</> : <><Save className="w-4 h-4" /> {saving ? "儲存中..." : "儲存所有修改"}</>}
                </button>
                {publicUrl && (
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2.5 bg-[#F7F5EE] text-[#370D00] rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:bg-[#D5D2C1] transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#A46843]" /> 開啟公開官網
                  </a>
                )}
              </div>
            </div>

            <div className="no-print sticky top-3 z-20 bg-[#F7F5EE]/90 backdrop-blur-md px-4 py-3 rounded-2xl border border-[#370D00]/15 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleToggleEventPrivacy}
                  disabled={currentEventId === "demo_event_id"}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                    isPrivateEvent
                      ? "bg-[#BD8E62]/35 text-[#370D00] border-[#A46843]/50 hover:bg-[#BD8E62]/50"
                      : "bg-[#D5D2C1]/50 text-[#370D00] border-[#370D00]/15 hover:bg-[#D5D2C1]/80"
                  } disabled:opacity-75`}
                >
                  {isPrivateEvent ? <><Lock className="w-3.5 h-3.5 text-[#A46843]" /> 規劃中未公開（點此公開）</> : <><Globe className="w-3.5 h-3.5 text-[#A46843]" /> 活動公開中（點此加密）</>}
                </button>

                <button
                  onClick={handleTogglePrivacyLock}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                    privacyLocked && (currentEventId === "demo_event_id" || securityProfile)
                      ? "bg-[#370D00] text-[#F7F5EE] border-[#370D00] hover:bg-[#A46843]"
                      : "bg-[#BD8E62]/30 text-[#370D00] border-[#A46843]/40 hover:bg-[#BD8E62]/45"
                  }`}
                >
                  {privacyLocked && (currentEventId === "demo_event_id" || securityProfile) ? (
                    <><ShieldCheck className="w-3.5 h-3.5 text-[#BD8E62]" /> 個資隱碼保護中（解鎖）</>
                  ) : (
                    <><Unlock className="w-3.5 h-3.5" /> {(currentEventId === "demo_event_id" || securityProfile) ? "個資已解鎖（點擊上鎖）" : "啟用個資隱碼鎖"}</>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleExport("word")}
                  disabled={!!exportingType}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[#F7F5EE] text-[#370D00] border border-[#370D00]/20 hover:border-[#A46843] flex items-center gap-1.5 transition"
                >
                  <FileText className="w-3.5 h-3.5 text-[#A46843]" />
                  {exportingType === "word" ? "產生中..." : "Word 企劃書"}
                </button>
                <button
                  onClick={() => handleExport("excel")}
                  disabled={!!exportingType}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[#F7F5EE] text-[#370D00] border border-[#370D00]/20 hover:border-[#A46843] flex items-center gap-1.5 transition"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#A46843]" />
                  {exportingType === "excel" ? "產生中..." : "Excel 總表"}
                </button>
                <button
                  onClick={() => handleExport("attendance")}
                  disabled={!!exportingType}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#BD8E62]/35 text-[#370D00] border border-[#A46843]/40 hover:bg-[#BD8E62]/50 flex items-center gap-1.5 transition"
                  title="即時同步最新報名人數、報到狀態與現場抽獎中獎結果，匯出獨立 Excel 檔案"
                >
                  <Download className="w-3.5 h-3.5 text-[#A46843]" />
                  {exportingType === "attendance" ? "同步匯出中..." : "報名與抽獎名冊"}
                </button>
                <button
                  onClick={() => handleExport("ppt")}
                  disabled={!!exportingType}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[#F7F5EE] text-[#370D00] border border-[#370D00]/20 hover:border-[#A46843] flex items-center gap-1.5 transition"
                >
                  <Presentation className="w-3.5 h-3.5 text-[#A46843]" />
                  {exportingType === "ppt" ? "產生中..." : "主視覺簡報"}
                </button>
              </div>
            </div>

            <div className="no-print bg-[#F7F5EE]/90 backdrop-blur-xs p-1.5 rounded-2xl border border-[#370D00]/15 flex flex-wrap gap-1.5">
              <button
                onClick={() => setActiveTab("proposal")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === "proposal" ? "bg-[#370D00] text-[#F7F5EE]" : "text-[#370D00]/80 hover:bg-[#D5D2C1]/60"
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> 企劃與細流
              </button>
              <button
                onClick={() => setActiveTab("budget")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === "budget" ? "bg-[#370D00] text-[#F7F5EE]" : "text-[#370D00]/80 hover:bg-[#D5D2C1]/60"
                }`}
              >
                <Wallet className="w-3.5 h-3.5" /> 預算與器材
                <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono ${activeTab === "budget" ? "bg-[#BD8E62]/30 text-[#F7F5EE]" : "bg-[#D5D2C1]/70 text-[#370D00]"}`}>
                  ${totalBudget.toLocaleString()}
                </span>
              </button>
              <button
                onClick={() => setActiveTab("marketing")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === "marketing" ? "bg-[#370D00] text-[#F7F5EE]" : "text-[#370D00]/80 hover:bg-[#D5D2C1]/60"
                }`}
              >
                <Share2 className="w-3.5 h-3.5" /> 宣傳與腳本
              </button>
              <button
                onClick={() => {
                  setActiveTab("website");
                  if (currentEventId !== "demo_event_id") fetchEventRegistrations(currentEventId);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === "website" ? "bg-[#370D00] text-[#F7F5EE]" : "text-[#370D00]/80 hover:bg-[#D5D2C1]/60"
                }`}
              >
                <Globe className="w-3.5 h-3.5" /> 官網、表單與通知信
                <span className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono ${activeTab === "website" ? "bg-[#BD8E62]/30 text-[#F7F5EE]" : "bg-[#BD8E62]/30 text-[#370D00]"}`}>
                  {registrations.length}
                </span>
              </button>
              <button
                onClick={() => {
                  setActiveTab("operations");
                  if (currentEventId !== "demo_event_id") fetchEventRegistrations(currentEventId);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === "operations" ? "bg-[#370D00] text-[#F7F5EE]" : "text-[#370D00]/80 hover:bg-[#D5D2C1]/60"
                }`}
              >
                <QrCode className="w-3.5 h-3.5" /> 現場報到與抽獎
              </button>
              <button
                onClick={() => setActiveTab("interaction")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === "interaction" ? "bg-[#370D00] text-[#F7F5EE]" : "text-[#370D00]/80 hover:bg-[#D5D2C1]/60"
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" /> 現場互動
              </button>
              <button
                onClick={() => setActiveTab("badges")}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === "badges" ? "bg-[#370D00] text-[#F7F5EE]" : "text-[#370D00]/80 hover:bg-[#D5D2C1]/60"
                }`}
              >
                <IdCard className="w-3.5 h-3.5" /> 工作人員識別證
              </button>
            </div>

            {activeTab === "proposal" && (
              <div className="space-y-5">
                <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm" style={{ color: primaryColor }}>活動目標（點擊即可修改）</h3>
                    <button
                      onClick={() => setAiResult({
                        ...aiResult,
                        proposal: { ...aiResult.proposal, goals: [...aiResult.proposal.goals, "新增活動目標"] }
                      })}
                      className="text-xs text-[#A46843] hover:text-[#370D00] font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> 新增目標
                    </button>
                  </div>
                  <div className="space-y-2">
                    {aiResult.proposal.goals.map((g, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={g}
                          onChange={(e) => {
                            const updated = [...aiResult.proposal.goals];
                            updated[idx] = e.target.value;
                            setAiResult({ ...aiResult, proposal: { ...aiResult.proposal, goals: updated } });
                          }}
                          className="flex-1 px-3 py-1.5 text-sm border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] focus:border-[#A46843] focus:outline-none"
                        />
                        <button
                          onClick={() => {
                            const updated = aiResult.proposal.goals.filter((_, i) => i !== idx);
                            setAiResult({ ...aiResult, proposal: { ...aiResult.proposal, goals: updated } });
                          }}
                          className="p-1.5 text-[#370D00]/50 hover:text-[#A46843]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <h3 className="font-bold text-sm pt-2" style={{ color: primaryColor }}>核心內容與亮點規劃</h3>
                  <textarea
                    rows={3}
                    value={aiResult.proposal.highlights}
                    onChange={(e) => setAiResult({ ...aiResult, proposal: { ...aiResult.proposal, highlights: e.target.value } })}
                    className="w-full p-3 text-sm border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] leading-relaxed focus:border-[#A46843] focus:outline-none"
                  />
                </div>

                <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold text-sm" style={{ color: primaryColor }}>活動細流表（Run-down，同步顯示於公開官網）</h3>
                    <button
                      onClick={() => setAiResult({
                        ...aiResult,
                        proposal: {
                          ...aiResult.proposal,
                          rundown: [...aiResult.proposal.rundown, { time: "21:30 - 22:00", item: "新流程項目", note: "備註" }]
                        }
                      })}
                      className="px-3 py-1.5 bg-[#D5D2C1]/70 hover:bg-[#BD8E62]/40 text-[#370D00] rounded-xl text-xs font-semibold flex items-center gap-1 transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> 新增時段
                    </button>
                  </div>
                  <div className="space-y-2">
                    {aiResult.proposal.rundown.map((row, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={row.time}
                          onChange={(e) => {
                            const updated = [...aiResult.proposal.rundown];
                            updated[idx] = { ...row, time: e.target.value };
                            setAiResult({ ...aiResult, proposal: { ...aiResult.proposal, rundown: updated } });
                          }}
                          className="col-span-3 px-2.5 py-1.5 font-mono text-xs border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                        />
                        <input
                          type="text"
                          value={row.item}
                          onChange={(e) => {
                            const updated = [...aiResult.proposal.rundown];
                            updated[idx] = { ...row, item: e.target.value };
                            setAiResult({ ...aiResult, proposal: { ...aiResult.proposal, rundown: updated } });
                          }}
                          className="col-span-5 px-2.5 py-1.5 text-xs font-medium border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                        />
                        <input
                          type="text"
                          value={row.note}
                          onChange={(e) => {
                            const updated = [...aiResult.proposal.rundown];
                            updated[idx] = { ...row, note: e.target.value };
                            setAiResult({ ...aiResult, proposal: { ...aiResult.proposal, rundown: updated } });
                          }}
                          className="col-span-3 px-2.5 py-1.5 text-xs text-[#370D00]/75 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35"
                        />
                        <button
                          onClick={() => {
                            const updated = aiResult.proposal.rundown.filter((_, i) => i !== idx);
                            setAiResult({ ...aiResult, proposal: { ...aiResult.proposal, rundown: updated } });
                          }}
                          className="col-span-1 flex justify-center text-[#370D00]/50 hover:text-[#A46843]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-bold text-sm" style={{ color: primaryColor }}>籌備進度排程</h3>
                      <button
                        onClick={() => setAiResult({
                          ...aiResult,
                          proposal: {
                            ...aiResult.proposal,
                            prepTimeline: [...aiResult.proposal.prepTimeline, { phase: "活動前 1 週", task: "新籌備任務" }]
                          }
                        })}
                        className="text-xs text-[#A46843] hover:text-[#370D00] font-semibold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> 新增
                      </button>
                    </div>
                    <div className="space-y-2">
                      {aiResult.proposal.prepTimeline.map((t, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={t.phase}
                            onChange={(e) => {
                              const updated = [...aiResult.proposal.prepTimeline];
                              updated[idx] = { ...t, phase: e.target.value };
                              setAiResult({ ...aiResult, proposal: { ...aiResult.proposal, prepTimeline: updated } });
                            }}
                            className="w-24 px-2 py-1 text-xs border border-[#370D00]/20 rounded-lg bg-[#D5D2C1]/35 text-[#370D00]"
                          />
                          <input
                            type="text"
                            value={t.task}
                            onChange={(e) => {
                              const updated = [...aiResult.proposal.prepTimeline];
                              updated[idx] = { ...t, task: e.target.value };
                              setAiResult({ ...aiResult, proposal: { ...aiResult.proposal, prepTimeline: updated } });
                            }}
                            className="flex-1 px-2 py-1 text-xs border border-[#370D00]/20 rounded-lg bg-[#D5D2C1]/35 text-[#370D00]"
                          />
                          <button
                            onClick={() => {
                              const updated = aiResult.proposal.prepTimeline.filter((_, i) => i !== idx);
                              setAiResult({ ...aiResult, proposal: { ...aiResult.proposal, prepTimeline: updated } });
                            }}
                            className="text-[#370D00]/50 hover:text-[#A46843]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15">
                    <h3 className="font-bold text-sm mb-2" style={{ color: primaryColor }}>雨天備案規劃</h3>
                    <textarea
                      rows={5}
                      value={aiResult.proposal.rainPlan}
                      onChange={(e) => setAiResult({ ...aiResult, proposal: { ...aiResult.proposal, rainPlan: e.target.value } })}
                      className="w-full p-3 text-sm border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] leading-relaxed focus:border-[#A46843] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === "budget" && (
              <div className="space-y-5">
                <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="font-bold text-sm" style={{ color: primaryColor }}>活動預估預算表</h3>
                      <p className="text-xs text-[#370D00]/75 mt-0.5">預估總支出：<strong className="text-[#370D00]">NT$ {totalBudget.toLocaleString()}</strong></p>
                    </div>
                    <button
                      onClick={() => setAiResult({
                        ...aiResult,
                        budget: [...(aiResult.budget || []), { category: "雜支", item: "新預算項目", amount: 500, note: "" }]
                      })}
                      className="px-3 py-1.5 bg-[#D5D2C1]/70 hover:bg-[#BD8E62]/40 text-[#370D00] rounded-xl text-xs font-semibold flex items-center gap-1 transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> 新增項目
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(aiResult.budget || []).map((b, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={b.category}
                          onChange={(e) => {
                            const updated = [...aiResult.budget];
                            updated[idx] = { ...b, category: e.target.value };
                            setAiResult({ ...aiResult, budget: updated });
                          }}
                          placeholder="類別"
                          className="col-span-3 px-2.5 py-1.5 text-xs border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                        />
                        <input
                          type="text"
                          value={b.item}
                          onChange={(e) => {
                            const updated = [...aiResult.budget];
                            updated[idx] = { ...b, item: e.target.value };
                            setAiResult({ ...aiResult, budget: updated });
                          }}
                          placeholder="品項"
                          className="col-span-4 px-2.5 py-1.5 text-xs border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                        />
                        <input
                          type="number"
                          value={b.amount}
                          onChange={(e) => {
                            const updated = [...aiResult.budget];
                            updated[idx] = { ...b, amount: Number(e.target.value) };
                            setAiResult({ ...aiResult, budget: updated });
                          }}
                          placeholder="金額"
                          className="col-span-2 px-2.5 py-1.5 text-xs font-mono border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                        />
                        <input
                          type="text"
                          value={b.note}
                          onChange={(e) => {
                            const updated = [...aiResult.budget];
                            updated[idx] = { ...b, note: e.target.value };
                            setAiResult({ ...aiResult, budget: updated });
                          }}
                          placeholder="備註"
                          className="col-span-2 px-2.5 py-1.5 text-xs text-[#370D00]/75 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35"
                        />
                        <button
                          onClick={() => {
                            const updated = aiResult.budget.filter((_, i) => i !== idx);
                            setAiResult({ ...aiResult, budget: updated });
                          }}
                          className="col-span-1 flex justify-center text-[#370D00]/50 hover:text-[#A46843]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold text-sm" style={{ color: primaryColor }}>場地與活動器材清單</h3>
                    <button
                      onClick={() => setAiResult({
                        ...aiResult,
                        equipment: [...(aiResult.equipment || []), { name: "新器材", qty: "1 組", owner: "場器組", note: "" }]
                      })}
                      className="px-3 py-1.5 bg-[#D5D2C1]/70 hover:bg-[#BD8E62]/40 text-[#370D00] rounded-xl text-xs font-semibold flex items-center gap-1 transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> 新增器材
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(aiResult.equipment || []).map((eq, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={eq.name}
                          onChange={(e) => {
                            const updated = [...aiResult.equipment];
                            updated[idx] = { ...eq, name: e.target.value };
                            setAiResult({ ...aiResult, equipment: updated });
                          }}
                          placeholder="器材名稱"
                          className="col-span-4 px-2.5 py-1.5 text-xs border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                        />
                        <input
                          type="text"
                          value={eq.qty}
                          onChange={(e) => {
                            const updated = [...aiResult.equipment];
                            updated[idx] = { ...eq, qty: e.target.value };
                            setAiResult({ ...aiResult, equipment: updated });
                          }}
                          placeholder="數量"
                          className="col-span-2 px-2.5 py-1.5 text-xs border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                        />
                        <input
                          type="text"
                          value={eq.owner}
                          onChange={(e) => {
                            const updated = [...aiResult.equipment];
                            updated[idx] = { ...eq, owner: e.target.value };
                            setAiResult({ ...aiResult, equipment: updated });
                          }}
                          placeholder="負責組別"
                          className="col-span-2 px-2.5 py-1.5 text-xs border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                        />
                        <input
                          type="text"
                          value={eq.note}
                          onChange={(e) => {
                            const updated = [...aiResult.equipment];
                            updated[idx] = { ...eq, note: e.target.value };
                            setAiResult({ ...aiResult, equipment: updated });
                          }}
                          placeholder="借用/購買備註"
                          className="col-span-3 px-2.5 py-1.5 text-xs text-[#370D00]/75 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35"
                        />
                        <button
                          onClick={() => {
                            const updated = aiResult.equipment.filter((_, i) => i !== idx);
                            setAiResult({ ...aiResult, equipment: updated });
                          }}
                          className="col-span-1 flex justify-center text-[#370D00]/50 hover:text-[#A46843]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "marketing" && (
              <div className="space-y-5">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm" style={{ color: primaryColor }}>Instagram 宣傳貼文</h3>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(aiResult.marketing.igPost);
                          showToast("已複製 Instagram 貼文！");
                        }}
                        className="text-xs text-[#A46843] hover:text-[#370D00] font-semibold flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" /> 複製
                      </button>
                    </div>
                    <textarea
                      rows={9}
                      value={aiResult.marketing.igPost}
                      onChange={(e) => setAiResult({
                        ...aiResult,
                        marketing: { ...aiResult.marketing, igPost: e.target.value }
                      })}
                      className="w-full p-3 text-sm border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] leading-relaxed"
                    />
                  </div>

                  <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm" style={{ color: primaryColor }}>Threads 高互動短文</h3>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(aiResult.marketing.threadsPost);
                          showToast("已複製 Threads 短文！");
                        }}
                        className="text-xs text-[#A46843] hover:text-[#370D00] font-semibold flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" /> 複製
                      </button>
                    </div>
                    <textarea
                      rows={9}
                      value={aiResult.marketing.threadsPost}
                      onChange={(e) => setAiResult({
                        ...aiResult,
                        marketing: { ...aiResult.marketing, threadsPost: e.target.value }
                      })}
                      className="w-full p-3 text-sm border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] leading-relaxed"
                    />
                  </div>
                </div>

                <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15 space-y-3">
                  <h3 className="font-bold text-sm" style={{ color: primaryColor }}>30 秒短影音拍攝腳本</h3>
                  <div>
                    <label className="font-bold text-xs block mb-1" style={{ color: secondaryColor }}>黃金前 3 秒 Hook</label>
                    <textarea
                      rows={2}
                      value={aiResult.marketing.shortVideo.hook}
                      onChange={(e) => setAiResult({
                        ...aiResult,
                        marketing: {
                          ...aiResult.marketing,
                          shortVideo: { ...aiResult.marketing.shortVideo, hook: e.target.value }
                        }
                      })}
                      className="w-full p-2.5 text-sm border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-xs block mb-1" style={{ color: secondaryColor }}>畫面運鏡建議</label>
                    <textarea
                      rows={2}
                      value={aiResult.marketing.shortVideo.shots}
                      onChange={(e) => setAiResult({
                        ...aiResult,
                        marketing: {
                          ...aiResult.marketing,
                          shortVideo: { ...aiResult.marketing.shortVideo, shots: e.target.value }
                        }
                      })}
                      className="w-full p-2.5 text-sm border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-xs block mb-1" style={{ color: secondaryColor }}>口播台詞</label>
                    <textarea
                      rows={3}
                      value={aiResult.marketing.shortVideo.voiceover}
                      onChange={(e) => setAiResult({
                        ...aiResult,
                        marketing: {
                          ...aiResult.marketing,
                          shortVideo: { ...aiResult.marketing.shortVideo, voiceover: e.target.value }
                        }
                      })}
                      className="w-full p-2.5 text-sm border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === "website" && (
              <div className="space-y-5">
                <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15 space-y-3">
                  <h3 className="font-bold text-sm" style={{ color: primaryColor }}>公開一頁式活動宣傳網址</h3>
                  <p className="text-xs text-[#370D00]/75">下方修改官網文案、FAQ、報名欄位或通知信後，記得點擊右上角「儲存所有修改」：</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={publicUrl}
                      className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-[#D5D2C1]/55 border border-[#370D00]/20 rounded-xl font-mono text-[#370D00]"
                    />
                    <button
                      onClick={handleCopyUrl}
                      className="px-3.5 py-2 bg-[#370D00] text-[#F7F5EE] rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:bg-[#A46843] transition"
                    >
                      {copiedLink ? <><Check className="w-3.5 h-3.5 text-[#BD8E62]" /> 已複製</> : <><Copy className="w-3.5 h-3.5 text-[#BD8E62]" /> 複製連結</>}
                    </button>
                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{ backgroundColor: secondaryColor }}
                      className="px-3.5 py-2 text-[#F7F5EE] rounded-xl text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> 前往預覽
                    </a>
                  </div>
                </div>

                <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15 space-y-3">
                  <h3 className="font-bold text-sm" style={{ color: primaryColor }}>一頁式官網文案與 FAQ 編輯</h3>
                  <div className="grid md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#370D00]/70 mb-1">官網主標語</label>
                      <input
                        type="text"
                        value={aiResult.landingPage.heroHeadline}
                        onChange={(e) => setAiResult({
                          ...aiResult,
                          landingPage: { ...aiResult.landingPage, heroHeadline: e.target.value }
                        })}
                        className="w-full px-3 py-2 text-sm border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#370D00]/70 mb-1">官網副標語</label>
                      <input
                        type="text"
                        value={aiResult.landingPage.heroSubtitle}
                        onChange={(e) => setAiResult({
                          ...aiResult,
                          landingPage: { ...aiResult.landingPage, heroSubtitle: e.target.value }
                        })}
                        className="w-full px-3 py-2 text-sm border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00]"
                      />
                    </div>
                  </div>

                  <label className="block text-xs text-[#370D00]/70 pt-1">三大活動亮點卡片</label>
                  <div className="grid md:grid-cols-3 gap-3">
                    {(aiResult.landingPage.featureCards || []).map((card, idx) => (
                      <div key={idx} className="p-3 bg-[#D5D2C1]/45 rounded-xl border border-[#370D00]/15 space-y-1.5">
                        <input
                          type="text"
                          value={card.title}
                          onChange={(e) => {
                            const updated = [...aiResult.landingPage.featureCards];
                            updated[idx] = { ...card, title: e.target.value };
                            setAiResult({ ...aiResult, landingPage: { ...aiResult.landingPage, featureCards: updated } });
                          }}
                          className="w-full px-2.5 py-1 text-xs font-bold border border-[#370D00]/20 rounded-lg bg-[#F7F5EE] text-[#370D00]"
                        />
                        <textarea
                          rows={2}
                          value={card.desc}
                          onChange={(e) => {
                            const updated = [...aiResult.landingPage.featureCards];
                            updated[idx] = { ...card, desc: e.target.value };
                            setAiResult({ ...aiResult, landingPage: { ...aiResult.landingPage, featureCards: updated } });
                          }}
                          className="w-full px-2.5 py-1 text-xs border border-[#370D00]/20 rounded-lg bg-[#F7F5EE] text-[#370D00]"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <label className="block text-xs text-[#370D00]/70">常見問題 FAQ（支援增刪與修改）</label>
                    <button
                      onClick={() => setAiResult({
                        ...aiResult,
                        landingPage: {
                          ...aiResult.landingPage,
                          faqs: [...(aiResult.landingPage.faqs || []), { q: "新常見問題？", a: "請輸入詳細解答。" }]
                        }
                      })}
                      className="text-xs text-[#A46843] hover:text-[#370D00] font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> 新增 FAQ
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(aiResult.landingPage.faqs || []).map((item, idx) => (
                      <div key={idx} className="p-3 bg-[#D5D2C1]/45 rounded-xl border border-[#370D00]/15 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#A46843]">Q：</span>
                          <input
                            type="text"
                            value={item.q}
                            onChange={(e) => {
                              const updated = [...aiResult.landingPage.faqs];
                              updated[idx] = { ...item, q: e.target.value };
                              setAiResult({ ...aiResult, landingPage: { ...aiResult.landingPage, faqs: updated } });
                            }}
                            className="flex-1 px-2.5 py-1 text-xs font-bold border border-[#370D00]/20 rounded-lg bg-[#F7F5EE] text-[#370D00]"
                          />
                          <button
                            onClick={() => {
                              const updated = aiResult.landingPage.faqs.filter((_, i) => i !== idx);
                              setAiResult({ ...aiResult, landingPage: { ...aiResult.landingPage, faqs: updated } });
                            }}
                            className="p-1 text-[#370D00]/50 hover:text-[#A46843]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-start gap-2">
                          <span className="text-xs font-bold text-[#370D00]/70 pt-1">A：</span>
                          <textarea
                            rows={2}
                            value={item.a}
                            onChange={(e) => {
                              const updated = [...aiResult.landingPage.faqs];
                              updated[idx] = { ...item, a: e.target.value };
                              setAiResult({ ...aiResult, landingPage: { ...aiResult.landingPage, faqs: updated } });
                            }}
                            className="flex-1 px-2.5 py-1 text-xs border border-[#370D00]/20 rounded-lg bg-[#F7F5EE] text-[#370D00]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm" style={{ color: primaryColor }}>線上報名表單客製欄位編輯</h3>
                    <button
                      onClick={() => setAiResult({
                        ...aiResult,
                        registrationFields: [
                          ...(aiResult.registrationFields || []),
                          { id: `custom_${Date.now()}`, label: "新報名問題", type: "text", placeholder: "請輸入回答", options: [], required: false }
                        ]
                      })}
                      className="px-3 py-1.5 bg-[#D5D2C1]/70 hover:bg-[#BD8E62]/40 text-[#370D00] rounded-xl text-xs font-semibold flex items-center gap-1 transition"
                    >
                      <Plus className="w-3.5 h-3.5" /> 新增報名欄位
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(aiResult.registrationFields || []).map((field, idx) => (
                      <div key={field.id || idx} className="p-3 rounded-xl bg-[#D5D2C1]/45 border border-[#370D00]/15 flex flex-col sm:flex-row gap-2 items-center">
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) => {
                            const updated = [...aiResult.registrationFields];
                            updated[idx] = { ...field, label: e.target.value };
                            setAiResult({ ...aiResult, registrationFields: updated });
                          }}
                          placeholder="欄位問題標題"
                          className="flex-1 px-2.5 py-1.5 text-xs border border-[#370D00]/20 rounded-lg bg-[#F7F5EE] text-[#370D00]"
                        />
                        <select
                          value={field.type}
                          onChange={(e) => {
                            const updated = [...aiResult.registrationFields];
                            updated[idx] = { ...field, type: e.target.value };
                            setAiResult({ ...aiResult, registrationFields: updated });
                          }}
                          className="px-2.5 py-1.5 text-xs border border-[#370D00]/20 rounded-lg bg-[#F7F5EE] text-[#370D00]"
                        >
                          <option value="text">文字簡答</option>
                          <option value="select">下拉選單</option>
                        </select>
                        {field.type === "select" && (
                          <input
                            type="text"
                            value={(field.options || []).join(",")}
                            onChange={(e) => {
                              const updated = [...aiResult.registrationFields];
                              updated[idx] = { ...field, options: e.target.value.split(",").map((s) => s.trim()) };
                              setAiResult({ ...aiResult, registrationFields: updated });
                            }}
                            placeholder="選項用逗號分隔"
                            className="w-44 px-2.5 py-1.5 text-xs border border-[#370D00]/20 rounded-lg bg-[#F7F5EE] text-[#370D00]"
                          />
                        )}
                        <button
                          onClick={() => {
                            const updated = aiResult.registrationFields.filter((_, i) => i !== idx);
                            setAiResult({ ...aiResult, registrationFields: updated });
                          }}
                          className="p-1.5 text-[#370D00]/50 hover:text-[#A46843]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm flex items-center gap-1.5" style={{ color: primaryColor }}>
                        <Mail className="w-4 h-4" style={{ color: secondaryColor }} /> 自動寄送 QR Code 門票信設定（EmailJS）
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowEmailjsHelp(true)}
                        title="點此查看如何免費註冊與開通 EmailJS"
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#BD8E62]/30 text-[#370D00] border border-[#A46843]/40 hover:bg-[#BD8E62]/45 text-xs font-semibold transition"
                      >
                        <HelpCircle className="w-3.5 h-3.5 text-[#A46843]" /> 如何申請設定？
                      </button>
                    </div>

                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                        hasCompleteEmailjs
                          ? "bg-[#BD8E62]/40 text-[#370D00] border border-[#A46843]/40"
                          : "bg-[#D5D2C1]/70 text-[#370D00]/75"
                      }`}
                    >
                      {hasCompleteEmailjs ? "已填入參數（請按右上角儲存）" : "未填寫（僅提供網頁畫面 QR Code）"}
                    </span>
                  </div>

                  <p className="text-xs text-[#370D00]/75 leading-relaxed">
                    為保障各主辦單位的獨立寄信額度，請填入您自己的 EmailJS 參數；若留白不填，參加者送出報名後仍可直接在網頁取得專屬 QR Code 截圖入場，僅不自動寄出確認信。
                  </p>

                  <div className="grid md:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block text-[#370D00]/80 font-medium mb-1">Service ID</label>
                      <input
                        type="text"
                        value={emailjsConfig.serviceId}
                        onChange={(e) => setEmailjsConfig({ ...emailjsConfig, serviceId: e.target.value })}
                        placeholder="例如：service_xxxxxxx"
                        className="w-full px-3 py-2 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[#370D00]/80 font-medium mb-1">Template ID</label>
                      <input
                        type="text"
                        value={emailjsConfig.templateId}
                        onChange={(e) => setEmailjsConfig({ ...emailjsConfig, templateId: e.target.value })}
                        placeholder="例如：template_xxxxxxx"
                        className="w-full px-3 py-2 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[#370D00]/80 font-medium mb-1">Public Key</label>
                      <input
                        type="text"
                        value={emailjsConfig.publicKey}
                        onChange={(e) => setEmailjsConfig({ ...emailjsConfig, publicKey: e.target.value })}
                        placeholder="例如：aBcDeFgHiJkLmNoP"
                        className="w-full px-3 py-2 border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] font-mono"
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    <label className="block text-xs font-bold mb-1" style={{ color: primaryColor }}>
                      報名成功通知信／行前叮嚀內容（同步顯示於票券畫面）
                    </label>
                    <textarea
                      rows={3}
                      value={aiResult.customEmailNote || ""}
                      onChange={(e) => setAiResult({ ...aiResult, customEmailNote: e.target.value })}
                      className="w-full p-3 text-sm border border-[#370D00]/20 rounded-xl bg-[#D5D2C1]/35 text-[#370D00] leading-relaxed"
                    />
                  </div>
                </div>

                <div className="bg-[#F7F5EE] p-6 rounded-2xl border border-[#370D00]/15">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="font-bold text-sm" style={{ color: primaryColor }}>
                      目前線上報名名單（共 {registrations.length} 人）
                    </h3>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => handleExport("attendance")}
                        disabled={!!exportingType}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#370D00] text-[#F7F5EE] hover:bg-[#A46843] flex items-center gap-1.5 transition"
                      >
                        <Download className="w-3.5 h-3.5 text-[#BD8E62]" />
                        {exportingType === "attendance" ? "匯出中..." : "匯出最新報名與抽獎試算表"}
                      </button>
                      <button
                        onClick={handleTogglePrivacyLock}
                        className="text-xs font-semibold text-[#A46843] hover:text-[#370D00] flex items-center gap-1"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        {privacyLocked && (currentEventId === "demo_event_id" || securityProfile) ? "輸入帳密顯示完整個資" : securityProfile || currentEventId === "demo_event_id" ? "重新上鎖遮罩個資" : "設定安全帳密保護個資"}
                      </button>
                      <button
                        onClick={() => {
                          if (currentEventId !== "demo_event_id") fetchEventRegistrations(currentEventId);
                          showToast("已重新整理報名名單", "info");
                        }}
                        disabled={currentEventId === "demo_event_id"}
                        className="text-xs text-[#370D00]/70 underline hover:text-[#370D00] disabled:opacity-50"
                      >
                        重新整理名單
                      </button>
                    </div>
                  </div>
                  {registrations.length === 0 ? (
                    <p className="text-xs text-[#370D00]/60 py-4 text-center">尚無人報名，點擊上方「前往預覽」親自測試填寫報名表看看吧！</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#370D00]/15 text-[#370D00]/70">
                            <th className="py-2">姓名</th>
                            <th className="py-2">Email</th>
                            <th className="py-2">手機</th>
                            <th className="py-2">AI 客製欄位回答</th>
                          </tr>
                        </thead>
                        <tbody>
                          {registrations.map((reg) => {
                            const isMasked = privacyLocked && (currentEventId === "demo_event_id" || !!securityProfile);
                            return (
                              <tr key={reg.id} className="border-b border-[#370D00]/10">
                                <td className="py-2.5 font-medium">{reg.name}</td>
                                <td className="py-2.5 text-[#370D00]/80 font-mono">
                                  {isMasked ? maskEmail(reg.email) : reg.email}
                                </td>
                                <td className="py-2.5 text-[#370D00]/80 font-mono">
                                  {isMasked ? maskPhone(reg.phone) : reg.phone}
                                </td>
                                <td className="py-2.5 text-[#370D00]/75">
                                  {isMasked
                                    ? "已加密保護，解鎖後檢視"
                                    : Object.entries(reg.customAnswers || {}).map(([k, v]) => `${k}：${v}`).join("｜") || "-"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === "operations" && (
              <div className="space-y-4">
                <div className="bg-[#BD8E62]/30 backdrop-blur-xs border border-[#A46843]/40 px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#370D00]">
                    <span className="font-bold">現場結案名冊即時匯出</span>
                    <span className="text-[#370D00]/80 ml-2">
                      目前線上報名共 <strong>{registrations.length}</strong> 人・已報到 <strong>{checkedInTotal}</strong> 人（點擊右側按鈕將同步抓取最新抽獎中獎紀錄）
                    </span>
                  </div>
                  <button
                    onClick={() => handleExport("attendance")}
                    disabled={!!exportingType}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#370D00] text-[#F7F5EE] hover:bg-[#A46843] flex items-center gap-1.5 transition shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-[#BD8E62]" />
                    {exportingType === "attendance" ? "正在同步並匯出..." : "匯出最新報名與抽獎名冊 (.xlsx)"}
                  </button>
                </div>

                {resolvedId && (
                  <div className="bg-[#F7F5EE] border border-[#370D00]/15 px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-2.5">
                    <div className="text-xs text-[#370D00]">
                      <span className="font-bold text-[#A46843]">單機評審快速測試通道：</span>
                      <span className="text-[#370D00]/75">無須第二支手機掃碼，可直接開啟分頁測試報名領票與大螢幕抽獎連動</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#D5D2C1]/65 text-[#370D00] hover:bg-[#BD8E62]/40 flex items-center gap-1 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#A46843]" /> 開啟報名領票頁
                      </a>
                      <a
                        href={raffleStageUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ backgroundColor: secondaryColor }}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#F7F5EE] hover:opacity-90 flex items-center gap-1 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> 開啟大螢幕抽獎舞台
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyQuickChannel("raffle", raffleStageUrl, "大螢幕抽獎舞台")}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-medium border border-[#370D00]/20 bg-[#F7F5EE] text-[#370D00] hover:border-[#A46843] flex items-center gap-1 transition"
                      >
                        {copiedQuickKey === "raffle" ? <><Check className="w-3.5 h-3.5 text-[#A46843]" /> 已複製</> : <><Copy className="w-3.5 h-3.5 text-[#A46843]" /> 複製抽獎連結</>}
                      </button>
                    </div>
                  </div>
                )}

                <EventOperationsTab
                  eventId={currentEventId}
                  registrations={registrations}
                  setRegistrations={setRegistrations}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                  privacyLocked={privacyLocked && (currentEventId === "demo_event_id" || !!securityProfile)}
                  onRequestUnlock={handleTogglePrivacyLock}
                  onRefresh={() => currentEventId !== "demo_event_id" && fetchEventRegistrations(currentEventId)}
                />
              </div>
            )}

            {activeTab === "interaction" && (
              <div className="space-y-4">
                {resolvedId && (
                  <div className="bg-[#F7F5EE] border border-[#370D00]/15 px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-2.5">
                    <div className="text-xs text-[#370D00]">
                      <span className="font-bold text-[#A46843]">單機評審跨裝置測試通道：</span>
                      <span className="text-[#370D00]/75">在同台電腦並排開啟「大螢幕投影」與「觀眾手機端」，免掃碼即可實測即時投票與留言上牆</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={interactStageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#D5D2C1]/65 text-[#370D00] hover:bg-[#BD8E62]/40 flex items-center gap-1 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#A46843]" /> 開啟互動投影大螢幕
                      </a>
                      <a
                        href={interactJoinUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ backgroundColor: secondaryColor }}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#F7F5EE] hover:opacity-90 flex items-center gap-1 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> 開啟觀眾手機投票端
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyQuickChannel("join", interactJoinUrl, "觀眾手機投票端")}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-medium border border-[#370D00]/20 bg-[#F7F5EE] text-[#370D00] hover:border-[#A46843] flex items-center gap-1 transition"
                      >
                        {copiedQuickKey === "join" ? <><Check className="w-3.5 h-3.5 text-[#A46843]" /> 已複製</> : <><Copy className="w-3.5 h-3.5 text-[#A46843]" /> 複製觀眾端連結</>}
                      </button>
                    </div>
                  </div>
                )}

                <EventInteractionTab
                  eventId={currentEventId}
                  eventTitle={formData.title}
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                />
              </div>
            )}

            {activeTab === "badges" && (
              <StaffBadgesTab
                eventId={currentEventId}
                formData={formData}
                posterBase64={posterBase64}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
