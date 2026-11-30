import { useState, useEffect } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import {
  Maximize, Minimize, QrCode, BarChart3, MessageSquare,
  ThumbsUp, Sparkles, CheckCircle2, Users, EyeOff
} from "lucide-react";

export default function PublicInteractionStage({ eventId, demoData, demoInteraction }) {
  const isDemo = Boolean(demoData || demoInteraction) || eventId === "demo_event_id" || eventId === "pauu6K8p2U394v";

  const [eventData, setEventData] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // 監聽全螢幕狀態
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // 若瀏覽器限制自動全螢幕，使用者可按 F11
    }
  };

  // 即時監聽互動狀態（支援本機示範與雲端 Firestore）
  useEffect(() => {
    if (!eventId) return;

    if (isDemo) {
      const syncFromLocal = () => {
        let savedEvent = {};
        try {
          savedEvent = JSON.parse(localStorage.getItem(`ec_demo_event_${eventId}`) || "{}");
        } catch {
          // 忽略
        }
        setEventData({
          ...(demoData || {}),
          ...(demoInteraction || {}),
          ...savedEvent
        });
      };

      syncFromLocal();
      const onStorage = (e) => {
        if (e.key === `ec_demo_event_${eventId}`) {
          syncFromLocal();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    }

    const unsub = onSnapshot(doc(db, "events", eventId), (snap) => {
      if (snap.exists()) {
        setEventData(snap.data());
      }
    });
    return () => unsub();
  }, [eventId, isDemo, demoData, demoInteraction]);

  const primaryColor = eventData?.aiResult?.themeColors?.primary || "#1e293b";
  const secondaryColor = eventData?.aiResult?.themeColors?.secondary || "#d97706";
  const eventTitle = eventData?.formData?.title || "現場即時互動舞台";
  const organizer = eventData?.formData?.organizer || "";

  const polls = Array.isArray(eventData?.interactionPolls) ? eventData.interactionPolls : [];
  const pollCounts = eventData?.interactionPollCounts || {};
  const questions = Array.isArray(eventData?.interactionQuestions) ? eventData.interactionQuestions : [];
  const questionUpvotes = eventData?.interactionQuestionUpvotes || {};
  const stageState = eventData?.interactionStage || {
    mode: "idle",
    activePollId: null,
    spotlightQuestionId: null
  };

  const joinUrl = eventId ? `${window.location.origin}/?join=${eventId}` : "";
  const qrLargeUrl = joinUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=10&data=${encodeURIComponent(joinUrl)}`
    : "";
  const qrCompactUrl = joinUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&data=${encodeURIComponent(joinUrl)}`
    : "";

  const activePoll = polls.find((p) => p.id === stageState.activePollId) || null;
  const spotlightQuestion = questions.find((q) => q.id === stageState.spotlightQuestionId) || null;

  const wallQuestions = [...questions]
    .filter((q) => q.status === "approved" || q.status === "answered")
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === "approved" ? -1 : 1;
      return Number(questionUpvotes[b.id] || 0) - Number(questionUpvotes[a.id] || 0);
    });

  return (
    <div
      style={{
        background: `radial-gradient(circle at 50% 20%, ${primaryColor} 0%, #090d16 88%)`
      }}
      className="min-h-screen w-full text-white flex flex-col justify-between p-6 md:p-10 select-none relative overflow-hidden"
    >
      <header className="flex flex-wrap items-center justify-between gap-4 z-10">
        <div className="flex items-center gap-3.5">
          {eventData?.posterBase64 && (
            <img
              src={eventData.posterBase64}
              alt="活動主視覺"
              className="h-12 w-auto rounded-lg border border-white/20 object-contain bg-white/10 p-0.5"
            />
          )}
          <div>
            {organizer && (
              <span className="text-xs uppercase tracking-widest text-white/65 block">{organizer}</span>
            )}
            <h1 className="text-xl md:text-2xl font-extrabold tracking-tight">{eventTitle}</h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {stageState.mode !== "idle" && qrCompactUrl && (
            <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
              <img src={qrCompactUrl} alt="掃碼加入" className="w-11 h-11 rounded-lg bg-white p-0.5" />
              <div className="text-xs leading-tight pr-1">
                <span className="font-extrabold text-amber-300 block">手機掃碼加入互動</span>
                <span className="text-white/70 text-[11px]">即時投票 × 匿名提問</span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            style={{ backgroundColor: secondaryColor }}
            className="px-4 py-2.5 rounded-xl text-xs md:text-sm font-extrabold text-white shadow-lg flex items-center gap-1.5 hover:opacity-90 transition cursor-pointer"
          >
            {isFullscreen ? <><Minimize className="w-4 h-4" /> 退出全螢幕</> : <><Maximize className="w-4 h-4" /> 全螢幕投影</>}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center my-6 z-10 w-full max-w-6xl mx-auto">
        {stageState.mode === "idle" && (
          <div className="text-center space-y-6 max-w-2xl mx-auto">
            <div
              style={{ backgroundColor: secondaryColor }}
              className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full text-sm md:text-base font-black tracking-wider shadow-lg"
            >
              <Sparkles className="w-4 h-4" /> 現場互動已開啟 • 免下載免登入
            </div>

            <h2 className="text-3xl md:text-5xl font-black tracking-tight leading-tight">
              拿起手機掃描 QR Code
              <span className="block text-xl md:text-2xl font-bold text-white/75 mt-2">
                立即參與現場即時投票與講者 Q&A 提問
              </span>
            </h2>

            {qrLargeUrl && (
              <div className="inline-block p-5 rounded-3xl bg-white shadow-[0_0_70px_rgba(255,255,255,0.2)]">
                <img src={qrLargeUrl} alt="互動 QR Code" className="w-60 h-60 md:w-72 md:h-72 object-contain" />
              </div>
            )}

            <p className="text-xs md:text-sm font-mono text-white/60 break-all">{joinUrl}</p>
          </div>
        )}

        {stageState.mode === "poll" && activePoll && (() => {
          const totalVotes = activePoll.options.reduce(
            (sum, o) => sum + Number(pollCounts[o.id] || 0),
            0
          );
          const hideLiveBars = activePoll.status === "open" && activePoll.blindVoting;

          return (
            <div className="w-full max-w-4xl bg-black/45 backdrop-blur-md border border-white/20 rounded-3xl p-7 md:p-12 shadow-2xl space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span
                  style={{ backgroundColor: activePoll.status === "open" ? "#059669" : secondaryColor }}
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs md:text-sm font-black tracking-wider"
                >
                  <BarChart3 className="w-4 h-4" />
                  {activePoll.status === "open" ? "● 投票進行中（請用手機作答）" : "📊 投票結果正式揭曉"}
                </span>

                <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-sm md:text-base font-extrabold text-amber-300">
                  <Users className="w-4 h-4" /> 已累計 {totalVotes} 票
                </span>
              </div>

              <h2 className="text-2xl md:text-4xl font-black leading-snug text-white">
                {activePoll.question}
              </h2>

              {hideLiveBars ? (
                <div className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-3.5">
                    {activePoll.options.map((opt, idx) => (
                      <div
                        key={opt.id}
                        className="p-4 md:p-5 rounded-2xl bg-white/10 border border-white/15 flex items-center gap-3.5"
                      >
                        <span
                          style={{ backgroundColor: secondaryColor }}
                          className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-base shrink-0"
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="text-lg md:text-xl font-bold text-white">{opt.text}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-center text-sm md:text-base text-white/65 flex items-center justify-center gap-2 pt-2">
                    <EyeOff className="w-4 h-4 text-amber-300" />
                    <span>盲投模式：即時票數隱藏中，主持人截止投票後將揭曉統計結果</span>
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {activePoll.options.map((opt, idx) => {
                    const count = Number(pollCounts[opt.id] || 0);
                    const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                    const isCorrectRevealed = activePoll.status === "revealed" && opt.isCorrect;

                    return (
                      <div
                        key={opt.id}
                        className={`p-4 md:p-5 rounded-2xl border transition-all ${
                          isCorrectRevealed
                            ? "bg-emerald-950/70 border-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.25)]"
                            : "bg-white/10 border-white/15"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 mb-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              style={{ backgroundColor: isCorrectRevealed ? "#10b981" : secondaryColor }}
                              className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm shrink-0"
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="text-lg md:text-2xl font-extrabold truncate">
                              {opt.text}
                            </span>
                            {isCorrectRevealed && (
                              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-stone-950 font-black text-xs shrink-0">
                                ✓ 正確答案
                              </span>
                            )}
                          </div>

                          <div className="text-right shrink-0 font-mono">
                            <span className="text-xl md:text-3xl font-black text-amber-300">{pct}%</span>
                            <span className="text-xs md:text-sm text-white/70 ml-2">({count} 票)</span>
                          </div>
                        </div>

                        <div className="w-full h-4 rounded-full bg-black/40 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: isCorrectRevealed ? "#10b981" : secondaryColor
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {stageState.mode === "qa_spotlight" && spotlightQuestion && (
          <div className="w-full max-w-4xl bg-black/50 backdrop-blur-md border-2 border-amber-300/80 rounded-3xl p-8 md:p-14 shadow-[0_0_80px_rgba(251,191,36,0.22)] space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span
                style={{ backgroundColor: secondaryColor }}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs md:text-sm font-black tracking-wider"
              >
                <MessageSquare className="w-4 h-4" /> 現場觀眾精選提問
              </span>

              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/10 text-amber-300 font-black text-sm md:text-base">
                  <ThumbsUp className="w-4 h-4" /> {Number(questionUpvotes[spotlightQuestion.id] || 0)} 人附議
                </span>
                {spotlightQuestion.status === "answered" && (
                  <span className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 font-bold text-xs md:text-sm">
                    <CheckCircle2 className="w-4 h-4" /> 已回答
                  </span>
                )}
              </div>
            </div>

            <blockquote className="text-2xl md:text-5xl font-black leading-snug text-white py-4 break-words">
              「{spotlightQuestion.text}」
            </blockquote>

            <div className="text-right text-base md:text-xl font-bold text-white/75">
              —— 提問者：{spotlightQuestion.author || "匿名參與者"}
            </div>
          </div>
        )}

        {stageState.mode === "qa_wall" && (
          <div className="w-full space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl md:text-3xl font-black flex items-center gap-2.5">
                <MessageSquare className="w-6 h-6 md:w-8 md:h-8 text-amber-300" />
                <span>現場觀眾提問牆（依附議熱度排序）</span>
              </h2>
              <span className="text-xs md:text-sm text-white/70">
                共 {wallQuestions.length} 則已上牆提問
              </span>
            </div>

            {wallQuestions.length === 0 ? (
              <div className="py-16 text-center bg-black/35 rounded-3xl border border-white/15 space-y-2">
                <p className="text-xl md:text-2xl font-bold text-white/85">目前尚無已上牆的觀眾提問</p>
                <p className="text-sm text-white/60">掃描右上角 QR Code 送出第一個問題吧！</p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {wallQuestions.slice(0, 6).map((q) => {
                  const upvotes = Number(questionUpvotes[q.id] || 0);
                  const isAnswered = q.status === "answered";

                  return (
                    <div
                      key={q.id}
                      className={`p-5 md:p-6 rounded-2xl border backdrop-blur-md flex flex-col justify-between gap-4 ${
                        isAnswered
                          ? "bg-white/5 border-white/10 opacity-65"
                          : "bg-black/45 border-white/20 shadow-lg"
                      }`}
                    >
                      <p className="text-lg md:text-xl font-extrabold leading-relaxed text-white break-words">
                        {q.text}
                      </p>

                      <div className="flex items-center justify-between text-xs md:text-sm pt-2 border-t border-white/10">
                        <span className="text-white/70 font-bold">{q.author || "匿名參與者"}</span>
                        <div className="flex items-center gap-2">
                          {isAnswered && (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-xs">
                              ✓ 已回答
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 font-black">
                            <ThumbsUp className="w-3.5 h-3.5" /> {upvotes}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="text-center text-xs text-white/50 z-10 flex items-center justify-center gap-2">
        <QrCode className="w-3.5 h-3.5" />
        <span>參與者連線網址：{joinUrl}</span>
      </footer>
    </div>
  );
}