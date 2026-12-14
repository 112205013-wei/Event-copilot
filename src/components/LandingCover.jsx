// src/components/LandingCover.jsx
import { useState, useEffect, useRef } from "react";
import {
  Sparkles, ArrowRight, ArrowUpRight, Check, Palette, Globe, QrCode,
  Play, LogIn, LogOut, MessageSquare, FileSpreadsheet, IdCard,
  CheckCircle2, Menu, X, Volume2, VolumeX
} from "lucide-react";

const TYPEWRITER_PHRASES = [
  "萃取海報色彩與活動調性",
  "生成活動官網與電子票券",
  "串接現場掃碼報到與抽獎",
  "匯出企劃書、名單與簡報"
];

const MARQUEE_FEATURES = [
  "海報色彩萃取",
  "一頁式活動官網",
  "QR Code 電子票券",
  "EmailJS 自動寄信",
  "現場鏡頭掃碼報到",
  "大螢幕互動抽獎",
  "即時投票與匿名問答",
  "Word 企劃書匯出",
  "Excel 預算與抽獎名冊",
  "PPT 主視覺簡報與識別證"
];

function TypewriterHeadline() {
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const currentPhrase = TYPEWRITER_PHRASES[phraseIdx];
    const speed = isDeleting ? 38 : 78;

    const timer = setTimeout(() => {
      if (!isDeleting && displayText === currentPhrase) {
        setTimeout(() => setIsDeleting(true), 1600);
        return;
      }
      if (isDeleting && displayText === "") {
        setIsDeleting(false);
        setPhraseIdx((prev) => (prev + 1) % TYPEWRITER_PHRASES.length);
        return;
      }
      setDisplayText((prev) =>
        isDeleting
          ? currentPhrase.slice(0, prev.length - 1)
          : currentPhrase.slice(0, prev.length + 1)
      );
    }, speed);

    return () => clearTimeout(timer);
  }, [displayText, isDeleting, phraseIdx]);

  return (
    <span className="text-[#A46843]">
      {displayText}
      <span className="inline-block w-[2px] h-[0.9em] bg-[#370D00] ml-1 align-middle animate-cursor" />
    </span>
  );
}

// 9:16 宣傳短片手機外框播放器（讀取 public/promo.mp4）
function HeroPromoVideo() {
  const videoRef = useRef(null);
  const [isMuted, setIsMuted] = useState(true);

  const toggleSound = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(videoRef.current.muted);
  };

  return (
    <div className="relative mx-auto">
      {/* 底部暖金微光暈 */}
      <div className="pointer-events-none absolute -inset-3 rounded-[2.6rem] bg-[#BD8E62]/25 blur-xl" />

      <div className="relative w-[255px] sm:w-[275px] aspect-[9/16] rounded-[2.2rem] border-[6px] border-[#370D00] bg-[#F7F5EE] shadow-2xl overflow-hidden">
        {/* 頂部聽筒裝飾條 */}
        <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-10 w-14 h-1.5 rounded-full bg-[#370D00]/20" />

        <video
          ref={videoRef}
          src="/promo.mp4"
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover"
        />

        {/* 右下角音效切換膠囊按鈕 */}
        <button
          type="button"
          onClick={toggleSound}
          className="absolute bottom-3.5 right-3.5 z-10 px-3 py-1.5 rounded-full bg-[#370D00]/95 text-[#F7F5EE] border border-[#BD8E62]/60 text-[11px] font-semibold shadow-md hover:bg-[#A46843] transition flex items-center gap-1.5 cursor-pointer"
        >
          {isMuted ? (
            <>
              <VolumeX className="w-3.5 h-3.5 text-[#BD8E62]" />
              <span>點擊開啟音效</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-[#BD8E62]" />
              <span>音效已開啟</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// 內建向量策展海報（不依賴外部圖床，確保永遠清晰顯示）
function DemoPosterCard() {
  return (
    <div className="relative w-[195px] sm:w-[215px] aspect-[3/4] rounded-xl overflow-hidden border border-[#370D00]/25 shadow-md transform -rotate-1 bg-[#370D00] text-[#F7F5EE] p-4 flex flex-col justify-between select-none">
      {/* 幾何策展插畫背景 */}
      <svg
        viewBox="0 0 300 400"
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        aria-hidden="true"
      >
        <rect width="300" height="400" fill="#370D00" />
        {/* 拱門光暈 */}
        <path
          d="M 55 340 L 55 165 A 95 95 0 0 1 245 165 L 245 340 Z"
          fill="#A46843"
          opacity="0.32"
        />
        {/* 滿月微光 */}
        <circle cx="195" cy="128" r="42" fill="#BD8E62" opacity="0.9" />
        <circle cx="195" cy="128" r="58" fill="#BD8E62" opacity="0.2" />
        {/* 遠山與草地剪影 */}
        <path
          d="M 0 285 Q 85 235 175 275 T 300 255 L 300 400 L 0 400 Z"
          fill="#A46843"
          opacity="0.75"
        />
        <path
          d="M 0 325 Q 115 280 215 315 T 300 305 L 300 400 L 0 400 Z"
          fill="#D5D2C1"
          opacity="0.22"
        />
        {/* 星點 */}
        <circle cx="72" cy="88" r="2.5" fill="#F7F5EE" opacity="0.85" />
        <circle cx="112" cy="64" r="1.8" fill="#D5D2C1" opacity="0.7" />
        <circle cx="242" cy="76" r="2.2" fill="#F7F5EE" opacity="0.8" />
        <circle cx="92" cy="148" r="1.5" fill="#F7F5EE" opacity="0.6" />
      </svg>

      {/* 海報頂部標記 */}
      <div className="relative z-10 flex items-center justify-between text-[9px] font-mono tracking-widest text-[#D5D2C1]/90 border-b border-[#F7F5EE]/15 pb-2">
        <span>NCCU NIGHT</span>
        <span>2026</span>
      </div>

      {/* 海報主標題 */}
      <div className="relative z-10 text-left my-auto pt-4 space-y-1.5">
        <span className="inline-block px-2 py-0.5 rounded bg-[#BD8E62]/30 text-[#F7F5EE] text-[9px] font-semibold tracking-wider">
          校慶夜間策展
        </span>
        <h4 className="text-2xl font-extrabold tracking-wider leading-tight text-[#F7F5EE]">
          微光
          <br />
          漫遊
        </h4>
        <p className="text-[10px] text-[#D5D2C1] font-medium tracking-wide">
          2026 政大之夜
        </p>
      </div>

      {/* 海報底部資訊 */}
      <div className="relative z-10 border-t border-[#F7F5EE]/20 pt-2 flex items-center justify-between text-[9px] text-[#F7F5EE]/90 font-mono">
        <span>12.18 FRI 18:00</span>
        <span>四維堂</span>
      </div>
    </div>
  );
}

export default function LandingCover({ onEnterEditor, user, onLogin, onLogout }) {
  const [activePreviewTab, setActivePreviewTab] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // 平滑滾動至錨點
  const scrollToSection = (id) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#370D00] font-sans relative overflow-hidden">
      {/* 跑馬燈無限循環動畫樣式 */}
      <style>{`
        @keyframes landingMarquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        .animate-landing-marquee {
          display: flex;
          width: max-content;
          animation: landingMarquee 32s linear infinite;
        }
        .marquee-wrapper:hover .animate-landing-marquee {
          animation-play-state: paused;
        }
      `}</style>

      {/* 背景微點裝飾 */}
      <div className="pointer-events-none absolute inset-0 bg-linen-dots opacity-40" />

      {/* 1. 極簡懸浮導覽列 */}
      <header className="sticky top-0 z-50 bg-[#F7F5EE]/85 backdrop-blur-md border-b border-[#370D00]/10 px-5 py-3.5 flex items-center justify-between">
        <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="flex items-center gap-2 text-left group">
          <div className="w-8 h-8 rounded-xl bg-[#370D00] text-[#F7F5EE] flex items-center justify-center group-hover:bg-[#A46843] transition">
            <Sparkles className="w-4.5 h-4.5 text-[#BD8E62]" />
          </div>
          <div>
            <span className="font-bold text-sm md:text-base tracking-tight text-[#370D00] block leading-none">Event Copilot</span>
            <span className="text-[10px] text-[#A46843] font-semibold">活動策展企劃平台</span>
          </div>
        </button>

        {/* 桌面版導覽點 */}
        <nav className="hidden md:flex items-center gap-8 text-xs font-semibold text-[#370D00]/75">
          <button onClick={() => scrollToSection("features")} className="hover:text-[#370D00] transition">核心亮點</button>
          <button onClick={() => scrollToSection("flow")} className="hover:text-[#370D00] transition">三步驟流程</button>
          <button onClick={() => scrollToSection("operations")} className="hover:text-[#370D00] transition">現場控場</button>
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              <span className="text-xs text-[#370D00]/70 truncate max-w-[120px]">你好，{user.displayName}</span>
              <button onClick={onLogout} className="text-xs text-[#370D00]/60 hover:text-[#370D00] flex items-center gap-1 transition">
                <LogOut className="w-3.5 h-3.5" /> 登出
              </button>
            </div>
          ) : (
            <button onClick={onLogin} className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-[#370D00]/75 hover:text-[#370D00] transition">
              <LogIn className="w-4 h-4 text-[#A46843]" /> Google 登入
            </button>
          )}

          <button
            onClick={() => onEnterEditor(false)}
            className="px-4 py-2 rounded-xl bg-[#370D00] text-[#F7F5EE] hover:bg-[#A46843] text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
          >
            開始使用 <ArrowRight className="w-3.5 h-3.5 text-[#BD8E62]" />
          </button>

          {/* 行動版選單按鈕 */}
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="md:hidden p-1 text-[#370D00]/85">
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* 行動版選單 */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed top-[57px] inset-x-0 z-40 bg-[#F7F5EE] border-b border-[#370D00]/15 py-4 px-6 flex flex-col gap-4 text-sm font-semibold shadow-lg">
          <button onClick={() => scrollToSection("features")} className="text-left py-1 hover:text-[#A46843]">核心亮點</button>
          <button onClick={() => scrollToSection("flow")} className="text-left py-1 hover:text-[#A46843]">三步驟流程</button>
          <button onClick={() => scrollToSection("operations")} className="text-left py-1 hover:text-[#A46843]">現場控場</button>
          <hr className="border-[#370D00]/10" />
          {user ? (
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#370D00]/70 truncate">帳號：{user.displayName}</span>
              <button onClick={onLogout} className="text-xs text-[#A46843] flex items-center gap-1">登出</button>
            </div>
          ) : (
            <button onClick={onLogin} className="text-xs text-left py-1 flex items-center gap-1.5 text-[#370D00]/80">Google 帳號登入</button>
          )}
        </div>
      )}

      {/* 2. 首屏主視覺 (Hero Section：左文右影雙欄配置) */}
      <section className="relative px-5 pt-10 md:pt-16 pb-10 max-w-5xl mx-auto z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* 左側：標題、打字機動態與主要行動按鈕 */}
          <div className="lg:col-span-7 text-center lg:text-left space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D5D2C1]/60 border border-[#370D00]/12 text-[#370D00] text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-[#A46843]" />
              <span>全新升級版 • 專為策展與企劃主辦打造</span>
            </div>

            <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-[#370D00] leading-tight md:leading-snug">
              從一張主視覺開始
              <span className="block min-h-[1.35em] mt-1">
                <TypewriterHeadline />
              </span>
            </h1>

            <p className="text-sm md:text-base text-[#370D00]/75 max-w-xl mx-auto lg:mx-0 leading-relaxed">
              一份名單串起整場活動，一個系統辦完整場活動，一站式就是這個意思
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3.5 pt-1">
              <button
                onClick={() => onEnterEditor(false)}
                className="px-5.5 py-3 rounded-xl bg-[#A46843] hover:bg-[#370D00] text-[#F7F5EE] text-xs md:text-sm font-bold flex items-center gap-2 transition shadow-hickory-soft group"
              >
                開始建立活動 <ArrowRight className="w-4 h-4 text-[#D5D2C1] group-hover:translate-x-0.5 transition-transform" />
              </button>
              <button
                onClick={() => onEnterEditor(true)}
                className="px-5.5 py-3 rounded-xl border border-[#A46843]/30 bg-[#BD8E62]/10 hover:bg-[#BD8E62]/20 text-[#370D00] text-xs md:text-sm font-bold flex items-center gap-2 transition"
              >
                <Play className="w-4 h-4 text-[#A46843] fill-current" /> 體驗示範專案 <span className="text-[10px] bg-[#370D00] text-[#F7F5EE] px-1.5 py-0.5 rounded-md">免填金鑰</span>
              </button>
            </div>
          </div>

          {/* 右側：9:16 宣傳短片展示框 */}
          <div className="lg:col-span-5 flex justify-center">
            <HeroPromoVideo />
          </div>
        </div>
      </section>

      {/* 2.5 全功能無限跑馬燈 (Feature Marquee) */}
      <section className="marquee-wrapper relative max-w-5xl mx-auto mb-10 overflow-hidden py-3 z-10">
        {/* 左右漸層柔化遮罩 */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-12 md:w-20 bg-gradient-to-r from-[#F7F5EE] to-transparent z-10" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-12 md:w-20 bg-gradient-to-l from-[#F7F5EE] to-transparent z-10" />

        <div className="animate-landing-marquee flex items-center gap-3">
          {[...MARQUEE_FEATURES, ...MARQUEE_FEATURES].map((item, idx) => (
            <div
              key={idx}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#D5D2C1]/45 border border-[#370D00]/12 text-[#370D00] text-xs font-semibold shrink-0 shadow-2xs"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#A46843]" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 3. 互動預覽窗 (Interactive Mockup Window) */}
      <section className="px-5 pb-20 max-w-5xl mx-auto relative z-10">
        <div className="bg-[#F7F5EE] border border-[#370D00]/15 rounded-2xl shadow-hickory-soft overflow-hidden">
          {/* 預覽窗頁籤 */}
          <div className="bg-[#D5D2C1]/35 border-b border-[#370D00]/12 px-3 md:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-[#A46843]" />
              <span className="w-3 h-3 rounded-full bg-[#BD8E62]" />
              <span className="w-3 h-3 rounded-full bg-[#D5D2C1]" />
            </div>
            <div className="flex bg-[#F7F5EE] p-1 rounded-xl border border-[#370D00]/10 text-xs font-semibold">
              <button
                onClick={() => setActivePreviewTab(0)}
                className={`px-3 py-1.5 rounded-lg transition ${activePreviewTab === 0 ? "bg-[#370D00] text-[#F7F5EE]" : "text-[#370D00]/70 hover:text-[#370D00]"}`}
              >
                01 海報自動取色
              </button>
              <button
                onClick={() => setActivePreviewTab(1)}
                className={`px-3 py-1.5 rounded-lg transition ${activePreviewTab === 1 ? "bg-[#370D00] text-[#F7F5EE]" : "text-[#370D00]/70 hover:text-[#370D00]"}`}
              >
                02 官網與 QR 門票
              </button>
              <button
                onClick={() => setActivePreviewTab(2)}
                className={`px-3 py-1.5 rounded-lg transition ${activePreviewTab === 2 ? "bg-[#370D00] text-[#F7F5EE]" : "text-[#370D00]/70 hover:text-[#370D00]"}`}
              >
                03 現場掃碼與抽獎
              </button>
            </div>
          </div>

          {/* 預覽窗實際畫面 */}
          <div className="p-5 md:p-8 bg-[#F7F5EE]/50 min-h-[340px] md:min-h-[400px] flex items-center justify-center">
            {activePreviewTab === 0 && (
              <div className="grid md:grid-cols-12 gap-6 w-full max-w-4xl items-center">
                <div className="md:col-span-4 flex justify-center">
                  <DemoPosterCard />
                </div>
                <div className="md:col-span-8 space-y-4 text-left">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#BD8E62]/20 text-[#370D00] text-xs font-semibold">
                    <Palette className="w-3.5 h-3.5" /> 視覺特徵
                  </div>
                  <h3 className="text-xl font-bold text-[#370D00]">上傳一張海報，秒獲專屬色票</h3>
                  <p className="text-xs md:text-sm text-[#370D00]/75 leading-relaxed">
                    AI 自動分析你上傳的海報，提煉出最具代表性的顏色。
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <div className="px-3 py-2 rounded-xl bg-[#370D00] text-[#F7F5EE] text-xs font-semibold flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F7F5EE] border border-[#370D00]/20" />
                      <span>深色: #370D00</span>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-[#BD8E62] text-[#370D00] text-xs font-semibold flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#370D00]" />
                      <span>輔色: #BD8E62</span>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-[#A46843] text-[#F7F5EE] text-xs font-semibold flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F7F5EE]" />
                      <span>主色: #A46843</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activePreviewTab === 1 && (
              <div className="grid md:grid-cols-12 gap-6 w-full max-w-4xl items-center">
                <div className="md:col-span-8 space-y-4 text-left">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#BD8E62]/20 text-[#370D00] text-xs font-semibold">
                    <Globe className="w-3.5 h-3.5" /> 報名系統
                  </div>
                  <h3 className="text-xl font-bold text-[#370D00]">高質感一頁式官網與 QR 門票</h3>
                  <p className="text-xs md:text-sm text-[#370D00]/75 leading-relaxed">
                    同步生成專利級活動網頁，參加者可點填寫表單，畫面即可瞬間載入「入場 QR Code」與電子憑證；同時串接 EmailJS 自動寄送通知信，美感與便利兼具。
                  </p>
                  <div className="flex gap-4 pt-2 border-t border-[#370D00]/10">
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-[#A46843] font-bold block">自動生成官網</span>
                      <span className="text-xs font-bold text-[#370D00]">點擊連結直接開啟</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-[#A46843] font-bold block">電子入場憑證</span>
                      <span className="text-xs font-bold text-[#370D00]">掃碼直接完成報到</span>
                    </div>
                  </div>
                </div>
                <div className="md:col-span-4 flex justify-center">
                  <div className="bg-[#F7F5EE] p-4 rounded-xl border border-[#370D00]/15 shadow-md space-y-3.5 w-full max-w-[220px]">
                    <div className="text-center pb-2 border-b border-[#370D00]/10">
                      <p className="text-[10px] text-[#A46843] font-bold tracking-wider">電子入場票券</p>
                      <p className="text-xs font-bold text-[#370D00] truncate">2026 政大之夜</p>
                    </div>
                    <div className="bg-[#D5D2C1]/40 aspect-square flex items-center justify-center rounded-lg border border-[#370D00]/10">
                      <QrCode className="w-20 h-20 text-[#370D00]" />
                    </div>
                    <p className="text-[10px] font-mono text-center text-[#370D00]/65">票券號：TICKET-92042</p>
                  </div>
                </div>
              </div>
            )}

            {activePreviewTab === 2 && (
              <div className="grid md:grid-cols-12 gap-6 w-full max-w-4xl items-center">
                <div className="md:col-span-4 flex justify-center">
                  <div className="bg-[#370D00] p-5 rounded-xl text-[#F7F5EE] space-y-4 shadow-md w-full max-w-[230px]">
                    <div className="flex justify-between items-center text-[10px] border-b border-[#F7F5EE]/15 pb-2">
                      <span className="font-bold text-[#BD8E62]">報到控場台</span>
                      <span className="font-mono">已報到: 124/300</span>
                    </div>
                    <div className="space-y-1.5 py-1 text-xs">
                      <div className="flex items-center justify-between p-2 rounded bg-[#F7F5EE]/5 border border-[#F7F5EE]/10 text-[#BD8E62]">
                        <span className="font-bold">李小彥 報到成功</span>
                        <Check className="w-3.5 h-3.5" />
                      </div>
                      <div className="p-1 text-center font-bold text-[11px] text-[#F7F5EE]/60">↑ 鏡頭對準 QR Code 核銷 ↑</div>
                    </div>
                    <button className="w-full py-1.5 rounded-lg bg-[#A46843] hover:bg-[#A46843]/85 text-[#F7F5EE] text-[11px] font-bold">
                      開啟互動抽獎畫面
                    </button>
                  </div>
                </div>
                <div className="md:col-span-8 space-y-4 text-left">
                  <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#BD8E62]/20 text-[#370D00] text-xs font-semibold">
                    <QrCode className="w-3.5 h-3.5" /> 現場整合
                  </div>
                  <h3 className="text-xl font-bold text-[#370D00]">手機一掃、大螢幕立刻互動</h3>
                  <p className="text-xs md:text-sm text-[#370D00]/75 leading-relaxed">
                    不需下載 App！手機或平板直接掃描開啟，立即核銷驗票、並更新至名冊；現場更支援大螢幕即時抽獎、線上投票與匿名 QA，所有數據自動同步。
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                    <div className="p-2.5 rounded-xl bg-[#D5D2C1]/40 border border-[#370D00]/10 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#A46843]" />
                      <span className="font-semibold text-[#370D00]">鏡頭秒級核銷</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#D5D2C1]/40 border border-[#370D00]/10 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#A46843]" />
                      <span className="font-semibold text-[#370D00]">大螢幕同步抽獎</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. 策展三部曲 (3-Step Editorial Flow) */}
      <section id="flow" className="bg-[#D5D2C1]/30 py-20 px-5 relative z-10 border-y border-[#370D00]/10">
        <div className="max-w-4xl mx-auto space-y-12">
          <div className="text-center space-y-2">
            <span className="text-xs font-bold text-[#A46843] tracking-widest uppercase block">WORKFLOW</span>
            <h2 className="text-2xl md:text-3xl font-bold text-[#370D00]">這是一場，高效率的活動企劃體驗</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="space-y-4 text-left relative">
              <div className="text-4xl md:text-5xl font-extrabold text-[#BD8E62]/40 font-mono">01</div>
              <h3 className="text-base md:text-lg font-bold text-[#370D00]">輸入活動與海報</h3>
              <p className="text-xs md:text-sm text-[#370D00]/75 leading-relaxed">
                填寫時間地點與人數，並上傳視覺海報，AI 將自動辨識與生成，展現自然與專業。
              </p>
            </div>
            <div className="space-y-4 text-left relative">
              <div className="text-4xl md:text-5xl font-extrabold text-[#BD8E62]/40 font-mono">02</div>
              <h3 className="text-base md:text-lg font-bold text-[#370D00]">AI 生成策展內容</h3>
              <p className="text-xs md:text-sm text-[#370D00]/75 leading-relaxed">
                一鍵產出細流、預算表、器材單、宣傳文案與活動網站，並同步萃取配色建立表單。
              </p>
            </div>
            <div className="space-y-4 text-left relative">
              <div className="text-4xl md:text-5xl font-extrabold text-[#BD8E62]/40 font-mono">03</div>
              <h3 className="text-base md:text-lg font-bold text-[#370D00]">發布並上線控場</h3>
              <p className="text-xs md:text-sm text-[#370D00]/75 leading-relaxed">
                開啟公開連結與線上報名；現場核銷 QR Code 輕鬆統計；支援匯出 Word 企劃、Excel 總表、PowerPoint 簡報及識別證。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. 核心功能總覽 (Bento Section) */}
      <section id="features" className="py-20 px-5 max-w-5xl mx-auto space-y-12 relative z-10">
        <div className="text-center space-y-2">
          <span className="text-xs font-bold text-[#A46843] tracking-widest uppercase block">CORE TOOLS</span>
          <h2 className="text-2xl md:text-3xl font-bold text-[#370D00]">全方位策展套裝工具</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Bento 大卡：企劃與色票 */}
          <div className="md:col-span-7 p-6 rounded-2xl border border-[#370D00]/15 bg-[#F7F5EE] flex flex-col justify-between space-y-6 shadow-sm hover:border-[#A46843] transition">
            <div className="space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="px-2.5 py-0.5 rounded-lg bg-[#BD8E62]/25 text-[#370D00] text-[11px] font-bold">企劃書與細流</span>
                <Palette className="w-5 h-5 text-[#A46843]" />
              </div>
              <h3 className="text-lg font-bold text-[#370D00]">海報色彩萃取 × 完整企劃預算</h3>
              <p className="text-xs md:text-sm text-[#370D00]/75 leading-relaxed">
                自動從主視覺提取天然配色，並生成涵蓋預算、器材、雨天備案的細緻企劃書。所有欄位均可新增、刪除或修改，展現高度靈活。
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[10px] md:text-[11px] border-t border-[#370D00]/10 pt-4">
              <div className="p-2 bg-[#D5D2C1]/40 rounded-xl">
                <p className="font-bold text-[#A46843]">色彩自動套用</p>
                <p className="text-[#370D00]/75">官網後台同調</p>
              </div>
              <div className="p-2 bg-[#D5D2C1]/40 rounded-xl">
                <p className="font-bold text-[#A46843]">在線即時修訂</p>
                <p className="text-[#370D00]/75">欄位靈活增減</p>
              </div>
              <div className="p-2 bg-[#D5D2C1]/40 rounded-xl">
                <p className="font-bold text-[#A46843]">跨平台文案</p>
                <p className="text-[#370D00]/75">IG 與 Threads</p>
              </div>
            </div>
          </div>

          {/* Bento 小卡 1：官網和票券 */}
          <div className="md:col-span-5 p-6 rounded-2xl border border-[#370D00]/15 bg-[#F7F5EE] flex flex-col justify-between space-y-6 shadow-sm hover:border-[#A46843] transition">
            <div className="space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="px-2.5 py-0.5 rounded-lg bg-[#BD8E62]/25 text-[#370D00] text-[11px] font-bold">線上前台</span>
                <Globe className="w-5 h-5 text-[#A46843]" />
              </div>
              <h3 className="text-lg font-bold text-[#370D00]">一頁式活動官網 & 電子門票</h3>
              <p className="text-xs md:text-sm text-[#370D00]/75 leading-relaxed">
                生成一頁式活動官網，附帶 FAQ、活動細流與客製化報名表單。完成報名者當場取得 QR Code 憑證，更可開通 EmailJS 發送報名成功通知信。
              </p>
            </div>
            <div className="p-2 bg-[#D5D2C1]/40 rounded-xl text-[11px] font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#A46843] shrink-0" />
              <span>支援未公開加密，不洩露私人資訊</span>
            </div>
          </div>

          {/* Bento 子卡 2：報到和抽獎 */}
          <div id="operations" className="md:col-span-4 p-5 rounded-2xl border border-[#370D00]/15 bg-[#F7F5EE] space-y-3.5 shadow-sm hover:border-[#A46843] transition">
            <div className="flex justify-between items-center">
              <span className="text-[11px] font-bold text-[#A46843]">報到與抽獎</span>
              <div className="p-2 rounded-xl bg-[#D5D2C1]/60 text-[#370D00]">
                <QrCode className="w-4 h-4" />
              </div>
            </div>
            <h3 className="text-base font-bold text-[#370D00]">現場掃碼報到與大螢幕抽獎</h3>
            <p className="text-xs text-[#370D00]/75 leading-relaxed">
              現場可用手機/平板相機直接掃描門票 QR Code 進行報到，資料同步更新。更支援獨立大螢幕進行流暢抽獎，讓全場參與感瞬間拉滿。
            </p>
          </div>

          {/* Bento 子卡 3：互動 */}
          <div className="md:col-span-4 p-5 rounded-2xl border border-[#370D00]/15 bg-[#F7F5EE] space-y-3.5 shadow-sm hover:border-[#A46843] transition">
            <div className="flex justify-between items-center">
              <span className="text-[11px] font-bold text-[#A46843]">即時問答與投票</span>
              <div className="p-2 rounded-xl bg-[#D5D2C1]/60 text-[#370D00]">
                <MessageSquare className="w-4 h-4" />
              </div>
            </div>
            <h3 className="text-base font-bold text-[#370D00]">現場大螢幕投票與匿名 QA</h3>
            <p className="text-xs text-[#370D00]/75 leading-relaxed">
              觀眾掃描專屬 QR Code 免登入即可線上投票、留言提問，大螢幕以高質感佈局同步，提問可由主辦人員標註答覆。
            </p>
          </div>

          {/* Bento 子卡 4：物資 */}
          <div className="md:col-span-4 p-5 rounded-2xl border border-[#370D00]/15 bg-[#F7F5EE] space-y-3.5 shadow-sm hover:border-[#A46843] transition">
            <div className="flex justify-between items-center">
              <span className="text-[11px] font-bold text-[#A46843]">批量匯出</span>
              <div className="flex gap-1.5">
                <div className="p-1.5 rounded-lg bg-[#D5D2C1]/60 text-[#370D00]"><FileSpreadsheet className="w-3.5 h-3.5" /></div>
                <div className="p-1.5 rounded-lg bg-[#D5D2C1]/60 text-[#370D00]"><IdCard className="w-3.5 h-3.5" /></div>
              </div>
            </div>
            <h3 className="text-base font-bold text-[#370D00]">企劃、總表、簡報與識別證</h3>
            <p className="text-xs text-[#370D00]/75 leading-relaxed">
              一鍵匯出 Word 企劃書、Excel 資料總表、PPT 提案簡報，更可批量生成與列印識別證，減輕現場負擔。
            </p>
          </div>
        </div>
      </section>

      {/* 6. 深胡桃木收尾行動區 (Hickory Closing CTA) */}
      <section className="px-5 pb-20 relative z-10">
        <div className="max-w-4xl mx-auto rounded-3xl bg-[#370D00] text-[#F7F5EE] p-8 md:p-12 shadow-2xl relative overflow-hidden text-center space-y-6">
          {/* 金黃微光暈 */}
          <div className="pointer-events-none absolute -right-16 -top-16 w-48 h-48 rounded-full bg-[#BD8E62]/30 blur-2xl" />
          <div className="pointer-events-none absolute -left-16 -bottom-16 w-48 h-48 rounded-full bg-[#A46843]/25 blur-2xl animate-aurora" />

          <div className="relative z-10 space-y-3">
            <span className="text-xs font-bold text-[#BD8E62] uppercase tracking-wider">LET'S START</span>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">打造您的下一場活動代表作</h2>
            <p className="text-xs md:text-sm text-[#D5D2C1]/80 max-w-lg mx-auto leading-relaxed">
              填寫活動基本資訊與海報，AI 將全力配合您的策展風格產出所有檔案與官網，陪伴您從線上籌辦走到活動結束。
            </p>
          </div>

          <div className="relative z-10 pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => onEnterEditor(false)}
              className="px-6 py-3 rounded-xl bg-[#A46843] hover:bg-[#BD8E62] text-[#F7F5EE] text-xs md:text-sm font-bold flex items-center gap-2 transition"
            >
              立刻進入工作台 <ArrowRight className="w-4 h-4 text-[#D5D2C1]" />
            </button>
            <button
              onClick={() => onEnterEditor(true)}
              className="px-6 py-3 rounded-xl border border-[#D5D2C1]/20 bg-[#F7F5EE]/8 hover:bg-[#F7F5EE]/15 text-[#F7F5EE] text-xs md:text-sm font-bold flex items-center gap-2 transition"
            >
              觀看示範專案 <ArrowUpRight className="w-4 h-4 text-[#BD8E62]" />
            </button>
          </div>
        </div>
      </section>

      {/* 7. 極簡頁尾 */}
      <footer className="bg-[#F7F5EE] border-t border-[#370D00]/10 py-8 px-5 text-center text-xs text-[#370D00]/60 relative z-10 space-y-3.5">
        <div className="flex justify-center gap-6 font-semibold">
          <button onClick={() => scrollToSection("features")} className="hover:text-[#370D00] transition">核心亮點</button>
          <button onClick={() => scrollToSection("flow")} className="hover:text-[#370D00] transition">三步驟流程</button>
          <button onClick={() => scrollToSection("operations")} className="hover:text-[#370D00] transition">現場控場</button>
        </div>
        <p className="leading-relaxed">
          © 2026 Event Copilot 活動策展企劃平台 & TAICA_生成式AI期末專題.
        </p>
      </footer>
    </div>
  );
}
