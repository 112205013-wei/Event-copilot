import { useState, useEffect, useRef, useCallback } from "react";
import { doc, updateDoc, onSnapshot, collection, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { maskEmail, maskPhone } from "../utils/securityService";
import {
  Maximize, Minimize, Sparkles, Trophy, Volume2, VolumeX,
  Users, Gift, Play, Keyboard
} from "lucide-react";

// 內建純 Web Audio API 拉霸機音階爬升＋大獎鈴聲合成器
function playStageSlotSound(type = "tick", enabled = true, step = 0, totalSteps = 34) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!window.__stageRaffleAudioCtx) {
      window.__stageRaffleAudioCtx = new AudioCtx();
    }
    const ctx = window.__stageRaffleAudioCtx;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const progress = Math.min(1, Math.max(0, totalSteps > 0 ? step / totalSteps : 0));

    if (type === "tick") {
      const baseFreq = 300 + progress * 680;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(baseFreq, now);
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(baseFreq * 1.5, now);

      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.06);
      osc2.stop(now + 0.06);
    } else if (type === "win") {
      const jackpotNotes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
      jackpotNotes.forEach((freq, idx) => {
        const t = now + idx * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.13, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.48);
      });
    }
  } catch {
    // 忽略音訊播放錯誤
  }
}

export default function PublicRafflePage({ eventId, demoData, demoRegistrations }) {
  const isDemo = Boolean(demoData || demoRegistrations) || eventId === "demo_event_id" || eventId === "pauu6K8p2U394v";

  const [eventData, setEventData] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [stageNotice, setStageNotice] = useState("");

  const [displayCandidate, setDisplayCandidate] = useState(null);
  const [isRolling, setIsRolling] = useState(false);

  const lastPlayedDrawIdRef = useRef(null);
  const initiatedDrawIdRef = useRef(null);
  const isRollingRef = useRef(false);
  const animTimerRef = useRef(null);

  const showStageToast = useCallback((msg) => {
    setStageNotice(msg);
    setTimeout(() => {
      setStageNotice((prev) => (prev === msg ? "" : prev));
    }, 3200);
  }, []);

  // 監聽全螢幕狀態變化
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showStageToast("瀏覽器限制自動全螢幕，請按鍵盤 F11 切換全螢幕模式");
    }
  };

  // 即時監聽活動文件（獎項設定、同步抽獎狀態、得獎名單）
  useEffect(() => {
    if (!eventId) return;

    if (isDemo) {
      const syncFromLocal = () => {
        let savedEvent = {};
        let savedRegs = null;
        try {
          savedEvent = JSON.parse(localStorage.getItem(`ec_demo_event_${eventId}`) || "{}");
          const rawRegs = localStorage.getItem(`ec_demo_regs_${eventId}`);
          if (rawRegs) savedRegs = JSON.parse(rawRegs);
        } catch {
          // 忽略 storage 限制
        }
        setEventData({ ...(demoData || {}), ...savedEvent });
        setRegistrations(Array.isArray(savedRegs) ? savedRegs : (demoRegistrations || []));
      };

      syncFromLocal();
      const onStorage = (e) => {
        if (e.key === `ec_demo_event_${eventId}` || e.key === `ec_demo_regs_${eventId}`) {
          syncFromLocal();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    }

    const unsubEvent = onSnapshot(doc(db, "events", eventId), (snap) => {
      if (snap.exists()) {
        setEventData(snap.data());
      }
    });

    const unsubRegs = onSnapshot(
      query(collection(db, "registrations"), where("eventId", "==", eventId)),
      (snap) => {
        setRegistrations(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    return () => {
      unsubEvent();
      unsubRegs();
    };
  }, [eventId, isDemo, demoData, demoRegistrations]);

  const liveState = eventData?.raffleLiveState || null;
  const raffleWinners = Array.isArray(eventData?.raffleWinners) ? eventData.raffleWinners : [];
  const prizeName = liveState?.prize || eventData?.raffleSettings?.prizeName || "現場幸運大獎";
  const onlyCheckedIn = eventData?.raffleSettings?.onlyCheckedIn !== false;
  const excludeWinners = eventData?.raffleSettings?.excludeWinners !== false;

  // 同步執行高速亂數跳動、減速定格與後台刪除得獎者清空畫面
  useEffect(() => {
    if (!liveState || !liveState.drawId || liveState.status === "idle") {
      if (!isRollingRef.current) {
        setDisplayCandidate(null);
      }
      return;
    }

    if (liveState.status === "winner" && !isRollingRef.current) {
      setDisplayCandidate(liveState.winner);
      return;
    }

    if (liveState.status === "rolling" && lastPlayedDrawIdRef.current !== liveState.drawId) {
      lastPlayedDrawIdRef.current = liveState.drawId;
      isRollingRef.current = true;
      setIsRolling(true);

      const pool = Array.isArray(liveState.candidateNames) && liveState.candidateNames.length > 0
        ? liveState.candidateNames
        : [{ name: liveState.winner?.name || "幸運得主", maskedPhone: liveState.winner?.maskedPhone || "" }];

      const totalSteps = 34;
      let step = 0;

      const runStep = async () => {
        if (step < totalSteps) {
          const pick = pool[step % pool.length];
          setDisplayCandidate(pick);
          playStageSlotSound("tick", soundEnabled, step, totalSteps);
          step += 1;

          let delay = 45;
          if (step > 28) delay = 260;
          else if (step > 22) delay = 140;
          else if (step > 15) delay = 80;

          animTimerRef.current = setTimeout(runStep, delay);
        } else {
          setDisplayCandidate(liveState.winner);
          isRollingRef.current = false;
          setIsRolling(false);
          playStageSlotSound("win", soundEnabled);

          if (initiatedDrawIdRef.current === liveState.drawId && eventId && liveState.winner) {
            const newRecord = {
              drawId: liveState.drawId,
              regId: liveState.winner.regId,
              ticketId: liveState.winner.ticketId,
              prize: liveState.prize || prizeName,
              name: liveState.winner.name,
              email: liveState.winner.email || "",
              phone: liveState.winner.phone || "",
              checkedIn: Boolean(liveState.winner.checkedIn),
              wonAt: new Date().toISOString()
            };

            const alreadyExists = raffleWinners.some((w) => w.drawId === liveState.drawId);
            const nextWinners = alreadyExists ? raffleWinners : [newRecord, ...raffleWinners];

            if (isDemo) {
              const nextLive = { ...liveState, status: "winner" };
              setEventData((prev) => {
                const updated = {
                  ...(prev || {}),
                  raffleWinners: nextWinners,
                  raffleLiveState: nextLive
                };
                try {
                  localStorage.setItem(`ec_demo_event_${eventId}`, JSON.stringify(updated));
                } catch {
                  // 忽略
                }
                return updated;
              });

              if (liveState.winner.regId) {
                setRegistrations((prev) => {
                  const updatedRegs = prev.map((r) =>
                    r.id === liveState.winner.regId ? { ...r, wonPrize: newRecord.prize } : r
                  );
                  try {
                    localStorage.setItem(`ec_demo_regs_${eventId}`, JSON.stringify(updatedRegs));
                  } catch {
                    // 忽略
                  }
                  return updatedRegs;
                });
              }
              return;
            }

            try {
              await updateDoc(doc(db, "events", eventId), {
                raffleWinners: nextWinners,
                "raffleLiveState.status": "winner"
              });

              if (liveState.winner.regId) {
                await updateDoc(doc(db, "registrations", liveState.winner.regId), {
                  wonPrize: newRecord.prize
                });
              }
            } catch (err) {
              console.error("舞台端儲存得獎紀錄失敗:", err);
            }
          }
        }
      };

      runStep();
    }

    return () => {
      if (animTimerRef.current) clearTimeout(animTimerRef.current);
    };
  }, [liveState, soundEnabled, eventId, prizeName, raffleWinners, isDemo]);

  const wonRegIds = new Set(raffleWinners.map((w) => w.regId || w.ticketId).filter(Boolean));
  const eligibleCandidates = registrations.filter((r) => {
    if (r.raffleForfeited) return false;
    if (onlyCheckedIn && !r.checkedIn) return false;
    if (excludeWinners && wonRegIds.has(r.id)) return false;
    return true;
  });

  // 舞台端直接啟動抽獎（支援按鈕、Enter、左右方向鍵、簡報筆、滑鼠左鍵）
  const handleStageStartDraw = useCallback(async () => {
    if (isRollingRef.current || !eventId) return;

    if (eligibleCandidates.length === 0) {
      showStageToast("目前沒有符合抽獎資格的參加者（請確認報到人數或後台設定）");
      return;
    }

    const chosen = eligibleCandidates[Math.floor(Math.random() * eligibleCandidates.length)];
    const shuffled = [...eligibleCandidates]
      .sort(() => Math.random() - 0.5)
      .slice(0, 45)
      .map((c) => ({
        name: c.name || "未具名",
        maskedPhone: maskPhone(c.phone || ""),
        ticketId: c.id
      }));

    const drawId = `draw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    initiatedDrawIdRef.current = drawId;

    const currentPrize = eventData?.raffleSettings?.prizeName || prizeName || "現場幸運大獎";

    const nextLiveState = {
      status: "rolling",
      drawId,
      prize: currentPrize,
      winner: {
        regId: chosen.id,
        ticketId: chosen.id,
        name: chosen.name || "未具名",
        email: chosen.email || "",
        phone: chosen.phone || "",
        maskedPhone: maskPhone(chosen.phone || ""),
        maskedEmail: maskEmail(chosen.email || ""),
        checkedIn: Boolean(chosen.checkedIn)
      },
      candidateNames: shuffled,
      startedAt: Date.now()
    };

    if (isDemo) {
      setEventData((prev) => {
        const updated = { ...(prev || {}), raffleLiveState: nextLiveState };
        try {
          localStorage.setItem(`ec_demo_event_${eventId}`, JSON.stringify(updated));
        } catch {
          // 忽略
        }
        return updated;
      });
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        raffleLiveState: nextLiveState
      });
    } catch (err) {
      showStageToast("啟動抽獎連線失敗：" + err.message);
    }
  }, [eventId, eligibleCandidates, eventData?.raffleSettings?.prizeName, prizeName, showStageToast, isDemo]);

  // 監聽全螢幕舞台鍵盤與簡報筆按鍵
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const triggerKeys = ["Enter", "ArrowRight", "ArrowLeft", "PageDown", "PageUp", " "];
      if (triggerKeys.includes(e.key)) {
        e.preventDefault();
        handleStageStartDraw();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleStageStartDraw]);

  const primaryColor = eventData?.aiResult?.themeColors?.primary || "#1e293b";
  const secondaryColor = eventData?.aiResult?.themeColors?.secondary || "#d97706";
  const eventTitle = eventData?.formData?.title || "現場幸運抽獎舞台";
  const organizer = eventData?.formData?.organizer || "";
  const isWinnerRevealed = !isRolling && liveState?.status === "winner" && displayCandidate;

  return (
    <div
      onClick={(e) => {
        if (e.button !== 0) return;
        if (e.target.closest("button, a, input, select")) return;
        handleStageStartDraw();
      }}
      style={{
        background: `radial-gradient(circle at 50% 25%, ${primaryColor} 0%, #090d16 85%)`
      }}
      className="min-h-screen w-full text-white flex flex-col justify-between p-6 md:p-10 select-none cursor-pointer relative overflow-hidden"
    >
      {/* 非阻塞式舞台浮動提示 */}
      {stageNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-amber-500 text-stone-950 font-extrabold text-sm shadow-xl">
          {stageNotice}
        </div>
      )}

      {/* 頂部舞台標題與全螢幕／音效控制列 */}
      <header className="flex flex-wrap items-center justify-between gap-4 z-10">
        <div className="flex items-center gap-3">
          {eventData?.posterBase64 && (
            <img
              src={eventData.posterBase64}
              alt="主視覺"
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

        <div className="flex items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 text-xs md:text-sm font-bold flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-300" />
            <span>抽獎池：{eligibleCandidates.length} 人</span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSoundEnabled(!soundEnabled);
            }}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs md:text-sm font-bold flex items-center gap-1.5 transition"
          >
            {soundEnabled ? <><Volume2 className="w-4 h-4 text-emerald-400" /> 拉霸音效開</> : <><VolumeX className="w-4 h-4 text-white/50" /> 靜音</>}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFullscreen();
            }}
            style={{ backgroundColor: secondaryColor }}
            className="px-4 py-2 rounded-xl text-xs md:text-sm font-extrabold text-white shadow-lg flex items-center gap-1.5 hover:opacity-90 transition"
          >
            {isFullscreen ? <><Minimize className="w-4 h-4" /> 退出全螢幕</> : <><Maximize className="w-4 h-4" /> 全螢幕投影</>}
          </button>
        </div>
      </header>

      {/* 中央大螢幕抽獎主舞台 */}
      <main className="flex-1 flex flex-col items-center justify-center my-6 z-10">
        <div
          style={{ backgroundColor: secondaryColor }}
          className="px-6 py-2 rounded-full text-base md:text-xl font-black tracking-wider shadow-xl flex items-center gap-2.5 mb-8"
        >
          <Gift className="w-5 h-5 md:w-6 md:h-6" />
          <span>{prizeName}</span>
        </div>

        <div
          className={`w-full max-w-4xl rounded-3xl p-8 md:p-14 text-center border-2 transition-all duration-300 backdrop-blur-md ${
            isWinnerRevealed
              ? "bg-white/15 border-amber-300 shadow-[0_0_80px_rgba(251,191,36,0.35)] scale-102"
              : "bg-black/40 border-white/20 shadow-2xl"
          }`}
        >
          {displayCandidate ? (
            <div className="space-y-4">
              {isWinnerRevealed ? (
                <div className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-amber-300 text-stone-950 font-black text-sm md:text-lg tracking-widest animate-bounce">
                  <Sparkles className="w-5 h-5" /> 恭喜幸運得獎者 <Sparkles className="w-5 h-5" />
                </div>
              ) : (
                <p className="text-sm md:text-base font-bold tracking-widest text-white/60 uppercase">
                  正在高速隨機抽選中...
                </p>
              )}

              <div
                className={`font-black tracking-widest leading-tight py-2 transition-all ${
                  isRolling
                    ? "text-6xl md:text-8xl text-white"
                    : "text-6xl md:text-8xl text-amber-300 drop-shadow-[0_4px_24px_rgba(251,191,36,0.5)]"
                }`}
              >
                {displayCandidate.name}
              </div>

              <div className="text-lg md:text-2xl font-mono text-white/80 tracking-wider">
                {displayCandidate.maskedPhone || maskPhone(displayCandidate.phone || "") || `票券編號：${displayCandidate.ticketId || "-"}`}
              </div>
            </div>
          ) : (
            <div className="py-8 space-y-3">
              <p className="text-3xl md:text-5xl font-black text-white/95 tracking-wide">
                準備抽出幸運得主
              </p>
              <p className="text-sm md:text-lg text-white/60">
                點擊畫面任意處、按 Enter、方向鍵或簡報筆即可啟動
              </p>
            </div>
          )}
        </div>

        <div className="mt-8 flex flex-col items-center gap-3">
          <button
            type="button"
            disabled={isRolling}
            onClick={(e) => {
              e.stopPropagation();
              handleStageStartDraw();
            }}
            style={{ backgroundColor: isRolling ? "#334155" : secondaryColor }}
            className="px-10 py-4 rounded-2xl text-lg md:text-xl font-black text-white shadow-2xl flex items-center gap-3 hover:scale-105 active:scale-95 transition disabled:opacity-60 disabled:scale-100"
          >
            <Play className="w-6 h-6 fill-current" />
            {isRolling ? "幸運名單抽選中..." : isWinnerRevealed ? "抽出下一位得獎者" : "開始抽獎"}
          </button>

          <p className="text-xs md:text-sm text-white/55 flex items-center gap-1.5">
            <Keyboard className="w-4 h-4" />
            <span>支援快捷啟動：滑鼠左鍵點擊 ／ Enter ／ 左右方向鍵 ／ 無線簡報筆上下頁</span>
          </p>
        </div>
      </main>

      <footer className="z-10">
        {raffleWinners.length > 0 && (
          <div className="max-w-5xl mx-auto bg-black/40 border border-white/15 rounded-2xl px-5 py-3 flex items-center gap-3 overflow-x-auto">
            <span className="text-xs md:text-sm font-extrabold text-amber-300 flex items-center gap-1.5 shrink-0">
              <Trophy className="w-4 h-4" /> 得獎榮譽榜：
            </span>
            <div className="flex items-center gap-2.5">
              {raffleWinners.slice(0, 8).map((w, idx) => (
                <span
                  key={w.drawId || idx}
                  className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs md:text-sm whitespace-nowrap"
                >
                  <strong className="text-amber-300">{w.prize}</strong>：{w.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}