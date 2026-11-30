import { useState, useEffect, useRef } from "react";
import {
  Sparkles, Palette, Globe, QrCode, MessageSquare,
  FileSpreadsheet, IdCard, ArrowRight, CheckCircle2, Layers, Compass
} from "lucide-react";

const TYPEWRITER_PHRASES = [
  "萃取海報色彩與策展調性",
  "整理活動細流、預算與器材",
  "生成一頁式官網與電子門票",
  "串接現場掃碼報到與抽獎",
  "匯出企劃書、名冊與簡報"
];

const MARQUEE_ITEMS = [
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

function ScrollReveal({ children, delay = 0, className = "" }) {
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
      } ${className}`}
    >
      {children}
    </div>
  );
}

function TiltBentoCard({ children, className = "", tone = "linen" }) {
  const cardRef = useRef(null);
  const [style, setStyle] = useState({});
  const [glowPos, setGlowPos] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMouseMove = (e) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = ((y - centerY) / centerY) * -3.5;
    const rotateY = ((x - centerX) / centerX) * 3.5;

    setStyle({
      transform: `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-2px)`,
      transition: "transform 130ms ease-out"
    });
    setGlowPos({ x, y, opacity: 1 });
  };

  const handleMouseLeave = () => {
    setStyle({
      transform: "perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)",
      transition: "transform 360ms ease-out"
    });
    setGlowPos((prev) => ({ ...prev, opacity: 0 }));
  };

  const toneClasses = {
    hickory: "bg-[#370D00] text-[#F7F5EE] border-[#370D00] shadow-hickory-soft",
    twine: "bg-[#BD8E62] text-[#370D00] border-[#A46843]/40 hover:border-[#370D00]/50",
    linen: "bg-[#F7F5EE]/95 backdrop-blur-md text-[#370D00] border-[#370D00]/15 hover:border-[#A46843]"
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={style}
      className={`relative overflow-hidden rounded-2xl border transition-shadow duration-300 ${toneClasses[tone]} ${className}`}
    >
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: glowPos.opacity,
          background:
            tone === "hickory"
              ? `radial-gradient(340px circle at ${glowPos.x}px ${glowPos.y}px, rgba(189, 142, 98, 0.24), transparent 65%)`
              : `radial-gradient(320px circle at ${glowPos.x}px ${glowPos.y}px, rgba(164, 104, 67, 0.16), transparent 65%)`
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

export default function ShowcaseLanding({ onQuickStart }) {
  return (
    <div className="max-w-5xl mx-auto space-y-7 pb-10">
      {/* 1. 策展主視覺介紹區 */}
      <section className="relative overflow-hidden rounded-3xl bg-[#F7F5EE] border border-[#370D00]/15 p-7 md:p-10 shadow-hickory-soft">
        <div className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-[#BD8E62]/30 blur-3xl animate-aurora" />
        <div className="pointer-events-none absolute -bottom-24 left-12 w-72 h-72 rounded-full bg-[#A46843]/20 blur-3xl animate-aurora-delayed" />

        <div className="relative z-10 space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#D5D2C1]/80 backdrop-blur-md border border-[#370D00]/15 text-[#370D00] text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-[#A46843]" />
            <span>EVENT COPILOT • 策展企劃與現場整合工作台</span>
          </div>

          <div className="space-y-3 max-w-3xl">
            <h1 className="text-2xl md:text-4xl font-bold tracking-tight text-[#370D00] leading-snug">
              從一張主視覺海報開始，
              <br />
              <TypewriterHeadline />
            </h1>
            <p className="text-sm md:text-base text-[#370D00]/75 leading-relaxed">
              把活動企劃書、預算器材清單、一頁式報名官網、QR Code 報到抽獎與現場互動放進同一個工作台。先在左側填寫活動資訊與上傳海報，就能一步步生成並隨時微調。
            </p>
          </div>

          <div className="pt-2 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#370D00]/80">
              <span className="px-3 py-1 rounded-full bg-[#D5D2C1]/70 border border-[#370D00]/15">
                <strong className="text-[#A46843] mr-1">01</strong> 填寫資訊與海報
              </span>
              <span className="text-[#370D00]/35">→</span>
              <span className="px-3 py-1 rounded-full bg-[#D5D2C1]/70 border border-[#370D00]/15">
                <strong className="text-[#A46843] mr-1">02</strong> AI 產出企劃與色票
              </span>
              <span className="text-[#370D00]/35">→</span>
              <span className="px-3 py-1 rounded-full bg-[#D5D2C1]/70 border border-[#370D00]/15">
                <strong className="text-[#A46843] mr-1">03</strong> 發布官網與現場控場
              </span>
            </div>

            <button
              type="button"
              onClick={onQuickStart}
              className="px-5 py-2.5 rounded-xl bg-[#A46843] hover:bg-[#370D00] text-[#F7F5EE] text-xs md:text-sm font-semibold flex items-center justify-center gap-2 transition shrink-0"
            >
              <Sparkles className="w-4 h-4 text-[#D5D2C1]" />
              前往填寫左側活動資訊
              <ArrowRight className="w-4 h-4 text-[#D5D2C1]" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. 無縫功能跑馬燈 */}
      <div className="relative overflow-hidden rounded-2xl bg-[#F7F5EE]/85 backdrop-blur-md border border-[#370D00]/15 py-3">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-14 bg-gradient-to-r from-[#F7F5EE] to-transparent z-10" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-[#F7F5EE] to-transparent z-10" />
        <div className="animate-marquee flex items-center gap-3.5">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((label, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#D5D2C1]/55 border border-[#370D00]/12 text-xs font-medium text-[#370D00] whitespace-nowrap"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#A46843]" />
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* 3. Bento 便當盒功能圖卡區 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#A46843]" />
            <h2 className="text-sm font-bold text-[#370D00]">
              核心功能總覽
            </h2>
          </div>
          <span className="text-[11px] text-[#370D00]/55">
            點擊左側「AI 一鍵生成企劃與官網」即可開始
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <ScrollReveal delay={0} className="md:col-span-7">
            <TiltBentoCard tone="hickory" className="p-6 h-full">
              <div className="flex flex-col justify-between h-full space-y-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#BD8E62]/20 text-[#D5D2C1] text-[11px] font-medium">
                      <Compass className="w-3.5 h-3.5" /> 企劃與視覺取色
                    </span>
                    <Palette className="w-5 h-5 text-[#BD8E62]" />
                  </div>
                  <h3 className="text-lg font-bold text-[#F7F5EE]">
                    海報色彩萃取 × 完整企劃與預算細流
                  </h3>
                  <p className="text-xs text-[#D5D2C1]/90 leading-relaxed">
                    上傳主視覺海報後自動萃取主輔色票，並生成活動目標、單日或跨日細流、雨天備案、預估預算與器材清單。每個欄位都能直接在網頁上修改與增刪。
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#D5D2C1]/15 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-[#F7F5EE]/8">
                    <p className="text-[#BD8E62] font-semibold">主輔色票同步</p>
                    <p className="text-[#D5D2C1]/75 mt-0.5">呼應海報調性</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F7F5EE]/8">
                    <p className="text-[#BD8E62] font-semibold">線上即時編輯</p>
                    <p className="text-[#D5D2C1]/75 mt-0.5">細流與預算自由調</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#F7F5EE]/8">
                    <p className="text-[#BD8E62] font-semibold">社群短影音腳本</p>
                    <p className="text-[#D5D2C1]/75 mt-0.5">IG / Threads / 腳本</p>
                  </div>
                </div>
              </div>
            </TiltBentoCard>
          </ScrollReveal>

          <ScrollReveal delay={80} className="md:col-span-5">
            <TiltBentoCard tone="twine" className="p-6 h-full">
              <div className="flex flex-col justify-between h-full space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-lg bg-[#F7F5EE]/75 text-[#370D00] text-[11px] font-semibold">
                      活動官網與報名票券
                    </span>
                    <Globe className="w-5 h-5 text-[#370D00]" />
                  </div>
                  <h3 className="text-base font-bold text-[#370D00]">
                    一頁式活動官網＋QR Code 電子票
                  </h3>
                  <p className="text-xs text-[#370D00]/85 leading-relaxed">
                    自動整理活動亮點、FAQ 與報名欄位，生成公開活動連結；參加者報名後可取得入場 QR Code，也能串接 EmailJS 自動寄信。
                  </p>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-[#370D00] bg-[#F7F5EE]/80 border border-[#370D00]/15 px-3 py-2 rounded-xl font-medium">
                  <CheckCircle2 className="w-4 h-4 text-[#A46843] shrink-0" />
                  <span>支援未公開加密與個資隱碼鎖保護</span>
                </div>
              </div>
            </TiltBentoCard>
          </ScrollReveal>

          <ScrollReveal delay={140} className="md:col-span-4">
            <TiltBentoCard tone="linen" className="p-5 h-full">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#A46843]">報到與抽獎</span>
                  <div className="p-2 rounded-xl bg-[#D5D2C1] text-[#370D00]">
                    <QrCode className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="text-sm font-bold text-[#370D00]">鏡頭掃碼報到與大螢幕抽獎</h3>
                <p className="text-xs text-[#370D00]/75 leading-relaxed">
                  現場可用手機相機掃描票券 QR Code 核銷入場，並開啟獨立抽獎畫面進行現場抽獎。
                </p>
              </div>
            </TiltBentoCard>
          </ScrollReveal>

          <ScrollReveal delay={200} className="md:col-span-4">
            <TiltBentoCard tone="linen" className="p-5 h-full">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#A46843]">現場互動</span>
                  <div className="p-2 rounded-xl bg-[#BD8E62]/35 text-[#370D00]">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="text-sm font-bold text-[#370D00]">即時投票與匿名問答</h3>
                <p className="text-xs text-[#370D00]/75 leading-relaxed">
                  觀眾掃碼即可參與即時投票或匿名提問，主畫面同步呈現投票結果與留言。
                </p>
              </div>
            </TiltBentoCard>
          </ScrollReveal>

          <ScrollReveal delay={260} className="md:col-span-4">
            <TiltBentoCard tone="linen" className="p-5 h-full">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#A46843]">檔案與識別證</span>
                  <div className="flex items-center gap-1.5">
                    <div className="p-2 rounded-xl bg-[#D5D2C1] text-[#370D00]">
                      <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    <div className="p-2 rounded-xl bg-[#D5D2C1] text-[#370D00]">
                      <IdCard className="w-4 h-4" />
                    </div>
                  </div>
                </div>
                <h3 className="text-sm font-bold text-[#370D00]">企劃書、名冊、簡報與識別證</h3>
                <p className="text-xs text-[#370D00]/75 leading-relaxed">
                  一鍵匯出 Word 企劃書、Excel 總表與報名抽獎名冊、PPT 簡報，以及工作人員識別證。
                </p>
              </div>
            </TiltBentoCard>
          </ScrollReveal>
        </div>
      </div>
    </div>
  );
}