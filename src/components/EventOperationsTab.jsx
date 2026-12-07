import { useState, useEffect, useRef, useCallback } from "react";
import { doc, updateDoc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { maskEmail, maskPhone } from "../utils/securityService";
import {
  QrCode, Gift, ExternalLink, Play, CheckCircle2, XCircle, AlertTriangle,
  Search, Camera, CameraOff, Trash2, Users, Sparkles,
  Volume2, VolumeX, Lock, Copy, Check, Trophy, RotateCcw, Keyboard, UserX, ScanLine
} from "lucide-react";

function unlockAudioContext() {
  if (typeof window === "undefined") return null;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!window.__eventCopilotAudioCtx) {
      window.__eventCopilotAudioCtx = new AudioCtx();
    }
    const ctx = window.__eventCopilotAudioCtx;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    return ctx;
  } catch {
    return null;
  }
}

function playCheckInSound(type = "success", enabled = true) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const ctx = unlockAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === "success") {
      // 清脆「叮咚」兩音階核銷成功音效 (C6 -> E6)
      [1046.5, 1318.51].forEach((freq, idx) => {
        const t = now + idx * 0.09;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    } else if (type === "warn") {
      // 重複報到雙短音提醒
      [587.33, 587.33].forEach((freq, idx) => {
        const t = now + idx * 0.14;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.12);
      });
    } else {
      // 查無此票券低音提示
      [320, 240].forEach((freq, idx) => {
        const t = now + idx * 0.13;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.11, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.15);
      });
    }
  } catch {
    // 忽略瀏覽器音訊限制錯誤
  }
}

function playSlotSound(type = "tick", enabled = true, step = 0, totalSteps = 34) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!window.__eventCopilotAudioCtx) {
      window.__eventCopilotAudioCtx = new AudioCtx();
    }
    const ctx = window.__eventCopilotAudioCtx;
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

      gain.gain.setValueAtTime(0.09, now);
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
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.48);
      });
    }
  } catch {
    // 忽略瀏覽器音訊限制錯誤
  }
}

export default function EventOperationsTab({
  eventId,
  registrations = [],
  setRegistrations,
  primaryColor = "#1e293b",
  secondaryColor = "#d97706",
  privacyLocked = false,
  onRequestUnlock,
  onRefresh
}) {
  const isDemo = eventId === "demo_event_id" || eventId === "pauu6K8p2U394v";

  const [ticketInput, setTicketInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [scannerActive, setScannerActive] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);
  const [scanPopup, setScanPopup] = useState(null);
  const videoRef = useRef(null);
  const scanTimerRef = useRef(null);
  const popupTimerRef = useRef(null);
  const registrationsRef = useRef(registrations);
  const lastScannedRef = useRef({ code: "", time: 0 });

  useEffect(() => {
    registrationsRef.current = registrations;
  }, [registrations]);

  const [prizeName, setPrizeName] = useState("頭獎：精選好禮一份");
  const [onlyCheckedIn, setOnlyCheckedIn] = useState(true);
  const [excludeWinners, setExcludeWinners] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [copiedStageUrl, setCopiedStageUrl] = useState(false);

  const [raffleWinners, setRaffleWinners] = useState([]);
  const [liveState, setLiveState] = useState(null);
  const [displayCandidate, setDisplayCandidate] = useState(null);
  const [isRolling, setIsRolling] = useState(false);

  const lastPlayedDrawIdRef = useRef(null);
  const initiatedDrawIdRef = useRef(null);
  const animTimerRef = useRef(null);
  const isRollingRef = useRef(false);

  const showToast = useCallback((type, text) => {
    setStatusBanner({ type, text });
    setTimeout(() => {
      setStatusBanner((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  const triggerCheckInFeedback = useCallback(
    ({ type, title, name, subtitle }) => {
      playCheckInSound(type, soundEnabled);

      if (typeof navigator !== "undefined" && navigator.vibrate) {
        if (type === "success") navigator.vibrate(90);
        else if (type === "warn") navigator.vibrate([70, 50, 70]);
        else navigator.vibrate([120, 60, 120]);
      }

      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
      setScanPopup({ type, title, name, subtitle, key: Date.now() });
      popupTimerRef.current = setTimeout(() => {
        setScanPopup(null);
      }, 2200);
    },
    [soundEnabled]
  );

  const persistDemoEventPatch = useCallback(
    (patch) => {
      if (!isDemo || !eventId) return;
      try {
        const prev = JSON.parse(localStorage.getItem(`ec_demo_event_${eventId}`) || "{}");
        localStorage.setItem(`ec_demo_event_${eventId}`, JSON.stringify({ ...prev, ...patch }));
      } catch {
        // 忽略
      }
    },
    [isDemo, eventId]
  );

  const persistDemoRegs = useCallback(
    (nextRegs) => {
      if (!isDemo || !eventId) return;
      try {
        localStorage.setItem(`ec_demo_regs_${eventId}`, JSON.stringify(nextRegs));
      } catch {
        // 忽略
      }
    },
    [isDemo, eventId]
  );

  // 初始化並同步抽獎設定與名單
  useEffect(() => {
    if (!eventId) return;

    if (isDemo) {
      const syncFromLocal = () => {
        try {
          const data = JSON.parse(localStorage.getItem(`ec_demo_event_${eventId}`) || "{}");
          if (Array.isArray(data.raffleWinners)) setRaffleWinners(data.raffleWinners);
          if (data.raffleSettings) {
            if (typeof data.raffleSettings.prizeName === "string") setPrizeName(data.raffleSettings.prizeName);
            if (typeof data.raffleSettings.onlyCheckedIn === "boolean") setOnlyCheckedIn(data.raffleSettings.onlyCheckedIn);
            if (typeof data.raffleSettings.excludeWinners === "boolean") setExcludeWinners(data.raffleSettings.excludeWinners);
          }
          if (data.raffleLiveState !== undefined) setLiveState(data.raffleLiveState);
        } catch {
          // 忽略
        }
      };

      syncFromLocal();
      if (registrations.length > 0) {
        persistDemoRegs(registrations);
      }

      const onStorage = (e) => {
        if (e.key === `ec_demo_event_${eventId}`) syncFromLocal();
        if (e.key === `ec_demo_regs_${eventId}` && setRegistrations && e.newValue) {
          try {
            setRegistrations(JSON.parse(e.newValue));
          } catch {
            // 忽略
          }
        }
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    }

    const unsub = onSnapshot(doc(db, "events", eventId), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (Array.isArray(data.raffleWinners)) {
        setRaffleWinners(data.raffleWinners);
      } else {
        setRaffleWinners([]);
      }
      if (data.raffleSettings) {
        if (typeof data.raffleSettings.prizeName === "string") setPrizeName(data.raffleSettings.prizeName);
        if (typeof data.raffleSettings.onlyCheckedIn === "boolean") setOnlyCheckedIn(data.raffleSettings.onlyCheckedIn);
        if (typeof data.raffleSettings.excludeWinners === "boolean") setExcludeWinners(data.raffleSettings.excludeWinners);
      }
      setLiveState(data.raffleLiveState || null);
    });
    return () => unsub();
  }, [eventId, isDemo, registrations, persistDemoRegs, setRegistrations]);

  const syncRaffleSettings = async (patch) => {
    if (!eventId) return;
    const nextSettings = {
      prizeName,
      onlyCheckedIn,
      excludeWinners,
      ...patch
    };

    if (isDemo) {
      persistDemoEventPatch({ raffleSettings: nextSettings });
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        raffleSettings: nextSettings
      });
    } catch (err) {
      console.warn("同步抽獎設定失敗:", err);
    }
  };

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
          playSlotSound("tick", soundEnabled, step, totalSteps);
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
          playSlotSound("win", soundEnabled);

          if (initiatedDrawIdRef.current === liveState.drawId && eventId && liveState.winner) {
            const newRecord = {
              drawId: liveState.drawId,
              regId: liveState.winner.regId,
              ticketId: liveState.winner.ticketId,
              prize: liveState.prize || prizeName || "現場幸運獎",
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
              setRaffleWinners(nextWinners);
              setLiveState(nextLive);
              persistDemoEventPatch({
                raffleWinners: nextWinners,
                raffleLiveState: nextLive
              });

              if (liveState.winner.regId && setRegistrations) {
                setRegistrations((prev) => {
                  const updated = prev.map((item) =>
                    item.id === liveState.winner.regId ? { ...item, wonPrize: newRecord.prize } : item
                  );
                  persistDemoRegs(updated);
                  return updated;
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
              console.error("寫入得獎紀錄失敗:", err);
            }
          }
        }
      };

      runStep();
    }

    return () => {
      if (animTimerRef.current) clearTimeout(animTimerRef.current);
    };
  }, [liveState, soundEnabled, eventId, prizeName, raffleWinners, isDemo, persistDemoEventPatch, persistDemoRegs, setRegistrations]);

  const wonRegIds = new Set(raffleWinners.map((w) => w.regId || w.ticketId).filter(Boolean));
  const forfeitedList = registrations.filter((r) => r.raffleForfeited);
  const eligibleCandidates = registrations.filter((r) => {
    if (r.raffleForfeited) return false;
    if (onlyCheckedIn && !r.checkedIn) return false;
    if (excludeWinners && wonRegIds.has(r.id)) return false;
    return true;
  });

  const handleStartDraw = useCallback(async () => {
    if (isRollingRef.current) return;
    if (!eventId) return;

    if (eligibleCandidates.length === 0) {
      showToast("warn", "目前沒有符合條件的抽獎名單（請確認報到狀態或取消「排除已中獎」）");
      return;
    }

    const chosen = eligibleCandidates[Math.floor(Math.random() * eligibleCandidates.length)];
    const shuffled = [...eligibleCandidates]
      .sort(() => Math.random() - 0.5)
      .slice(0, 40)
      .map((c) => ({
        name: c.name || "未具名",
        maskedPhone: maskPhone(c.phone || ""),
        ticketId: c.id
      }));

    const drawId = `draw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    initiatedDrawIdRef.current = drawId;

    const payload = {
      status: "rolling",
      drawId,
      prize: prizeName.trim() || "現場幸運獎",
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
      setLiveState(payload);
      persistDemoEventPatch({ raffleLiveState: payload });
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        raffleLiveState: payload
      });
    } catch (err) {
      showToast("error", "啟動抽獎失敗：" + err.message);
    }
  }, [eventId, eligibleCandidates, prizeName, showToast, isDemo, persistDemoEventPatch]);

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const triggerKeys = ["Enter", "ArrowRight", "ArrowLeft", "PageDown", "PageUp", " "];
      if (triggerKeys.includes(e.key)) {
        e.preventDefault();
        handleStartDraw();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleStartDraw]);

  const handleRemoveWinner = async (targetWinner, forfeit = false) => {
    if (!eventId || !targetWinner) return;
    const nextList = raffleWinners.filter((w) => w.drawId !== targetWinner.drawId);
    const isCurrentlyProjected = liveState?.drawId === targetWinner.drawId;

    const eventPatch = {
      raffleWinners: nextList
    };

    if (isCurrentlyProjected) {
      eventPatch.raffleLiveState = {
        status: "idle",
        drawId: null,
        winner: null,
        prize: prizeName.trim() || "現場幸運獎"
      };
      setDisplayCandidate(null);
    }

    if (isDemo) {
      setRaffleWinners(nextList);
      if (isCurrentlyProjected) setLiveState(eventPatch.raffleLiveState);
      persistDemoEventPatch(eventPatch);

      if (targetWinner.regId && setRegistrations) {
        const remainingPrize = nextList.find((w) => w.regId === targetWinner.regId)?.prize || "";
        setRegistrations((prev) => {
          const updated = prev.map((item) =>
            item.id === targetWinner.regId
              ? { ...item, wonPrize: remainingPrize, ...(forfeit ? { raffleForfeited: true } : {}) }
              : item
          );
          persistDemoRegs(updated);
          return updated;
        });
      }

      showToast(
        "success",
        forfeit
          ? `已將「${targetWinner.name}」設為不在場棄權並移除得獎，可直接補抽下一位`
          : `已刪除「${targetWinner.name}」的得獎紀錄，並恢復其抽獎資格`
      );
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), eventPatch);

      if (targetWinner.regId) {
        const remainingPrize = nextList.find((w) => w.regId === targetWinner.regId)?.prize || "";
        const regPatch = { wonPrize: remainingPrize };
        if (forfeit) {
          regPatch.raffleForfeited = true;
        }
        await updateDoc(doc(db, "registrations", targetWinner.regId), regPatch);

        if (setRegistrations) {
          setRegistrations((prev) =>
            prev.map((item) =>
              item.id === targetWinner.regId
                ? { ...item, wonPrize: remainingPrize, ...(forfeit ? { raffleForfeited: true } : {}) }
                : item
            )
          );
        }
      }

      showToast(
        "success",
        forfeit
          ? `已將「${targetWinner.name}」設為不在場棄權並移除得獎，可直接補抽下一位`
          : `已刪除「${targetWinner.name}」的得獎紀錄，並恢復其抽獎資格`
      );
    } catch (err) {
      showToast("error", "移除得獎者失敗：" + err.message);
    }
  };

  const handleClearAllWinners = async () => {
    if (!eventId || raffleWinners.length === 0) return;
    const affectedRegIds = Array.from(
      new Set(raffleWinners.map((w) => w.regId).filter(Boolean))
    );
    const resetLive = {
      status: "idle",
      drawId: null,
      winner: null,
      prize: prizeName.trim() || "現場幸運獎"
    };

    if (isDemo) {
      setRaffleWinners([]);
      setLiveState(resetLive);
      setDisplayCandidate(null);
      persistDemoEventPatch({ raffleWinners: [], raffleLiveState: resetLive });
      if (setRegistrations) {
        setRegistrations((prev) => {
          const updated = prev.map((item) =>
            affectedRegIds.includes(item.id) ? { ...item, wonPrize: "" } : item
          );
          persistDemoRegs(updated);
          return updated;
        });
      }
      showToast("success", "已清空全部得獎名單並重置舞台畫面");
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        raffleWinners: [],
        raffleLiveState: resetLive
      });
      setDisplayCandidate(null);

      await Promise.all(
        affectedRegIds.map((rid) =>
          updateDoc(doc(db, "registrations", rid), { wonPrize: "" })
        )
      );

      if (setRegistrations) {
        setRegistrations((prev) =>
          prev.map((item) =>
            affectedRegIds.includes(item.id) ? { ...item, wonPrize: "" } : item
          )
        );
      }
      showToast("success", "已清空全部得獎名單並重置舞台畫面");
    } catch (err) {
      showToast("error", "清空失敗：" + err.message);
    }
  };

  const handleRestoreForfeited = async () => {
    if (forfeitedList.length === 0) return;

    if (isDemo) {
      if (setRegistrations) {
        setRegistrations((prev) => {
          const updated = prev.map((item) => ({ ...item, raffleForfeited: false }));
          persistDemoRegs(updated);
          return updated;
        });
      }
      showToast("success", `已恢復 ${forfeitedList.length} 位棄權人員的抽獎資格`);
      return;
    }

    try {
      await Promise.all(
        forfeitedList.map((r) =>
          updateDoc(doc(db, "registrations", r.id), { raffleForfeited: false })
        )
      );
      if (setRegistrations) {
        setRegistrations((prev) =>
          prev.map((item) => ({ ...item, raffleForfeited: false }))
        );
      }
      showToast("success", `已恢復 ${forfeitedList.length} 位棄權人員的抽獎資格`);
    } catch (err) {
      showToast("error", "恢復資格失敗：" + err.message);
    }
  };

  const handleCheckInByCode = useCallback(
    async (rawCode) => {
      const code = (rawCode || ticketInput).trim();
      if (!code) return;

      let extractedId = code;
      if (code.startsWith("{") && code.endsWith("}")) {
        try {
          const parsed = JSON.parse(code);
          extractedId = String(parsed.ticketId || parsed.regId || parsed.id || code).trim();
        } catch {
          // 非標準 JSON 則維持原字串
        }
      } else if (code.includes("ticket=")) {
        extractedId = code.split("ticket=")[1].split("&")[0].trim();
      } else if (code.includes("regId=")) {
        extractedId = code.split("regId=")[1].split("&")[0].trim();
      } else if (code.includes("id=")) {
        extractedId = code.split("id=")[1].split("&")[0].trim();
      }

      // 拆解可能帶有活動 ID 或前綴（如 TICKET:eventId:regId 或 eventId_regId）的片段
      const tokens = extractedId
        .split(/[:_|/\\?#&=]+/)
        .map((t) => t.trim())
        .filter(Boolean);

      const currentList = registrationsRef.current || [];
      const lowerExtracted = extractedId.toLowerCase();
      const matched = currentList.find((r) => {
        if (!r.id) return r.name === extractedId;
        const lowerId = r.id.toLowerCase();
        return (
          r.id === extractedId ||
          lowerId === lowerExtracted ||
          r.name === extractedId ||
          tokens.some((tok) => tok.toLowerCase() === lowerId) ||
          (r.id.length >= 4 && lowerExtracted.endsWith(lowerId)) ||
          (r.id.length >= 6 && lowerExtracted.includes(lowerId))
        );
      });

      if (!matched) {
        showToast("error", `查無此票券編號或姓名：「${extractedId}」`);
        triggerCheckInFeedback({
          type: "error",
          title: "查無此票券編號",
          name: extractedId,
          subtitle: "請確認 QR Code 是否為本場活動票券"
        });
        return;
      }

      if (matched.checkedIn) {
        showToast("warn", `「${matched.name}」稍早已完成報到，請勿重複入場！`);
        triggerCheckInFeedback({
          type: "warn",
          title: "重複報到提醒",
          name: matched.name,
          subtitle: `票券編號：${matched.id}（稍早已完成報到）`
        });
        setTicketInput("");
        return;
      }

      const nowObj = new Date();
      if (isDemo) {
        if (setRegistrations) {
          setRegistrations((prev) => {
            const updated = prev.map((item) =>
              item.id === matched.id ? { ...item, checkedIn: true, checkedInAt: nowObj } : item
            );
            persistDemoRegs(updated);
            return updated;
          });
        }
        setTicketInput("");
        showToast("success", `✅ 報到成功！歡迎「${matched.name}」入場`);
        triggerCheckInFeedback({
          type: "success",
          title: "報到成功！歡迎入場",
          name: matched.name,
          subtitle: `票券編號：${matched.id}`
        });
        return;
      }

      try {
        await updateDoc(doc(db, "registrations", matched.id), {
          checkedIn: true,
          checkedInAt: nowObj
        });
        if (setRegistrations) {
          setRegistrations((prev) =>
            prev.map((item) => (item.id === matched.id ? { ...item, checkedIn: true, checkedInAt: nowObj } : item))
          );
        }
        setTicketInput("");
        showToast("success", `✅ 報到成功！歡迎「${matched.name}」入場`);
        triggerCheckInFeedback({
          type: "success",
          title: "報到成功！歡迎入場",
          name: matched.name,
          subtitle: `票券編號：${matched.id}`
        });
      } catch (err) {
        showToast("error", "更新報到狀態失敗：" + err.message);
      }
    },
    [ticketInput, isDemo, setRegistrations, persistDemoRegs, showToast, triggerCheckInFeedback]
  );

  // 單機評審快速測試：無須實體鏡頭掃碼，直接模擬一位參加者掃描 QR Code 入場
  const handleSimulateScanTest = () => {
    unlockAudioContext();
    const unchecked = registrations.filter((r) => !r.checkedIn);
    if (unchecked.length > 0) {
      const target = unchecked[Math.floor(Math.random() * unchecked.length)];
      handleCheckInByCode(target.id);
    } else if (registrations.length > 0) {
      const target = registrations[Math.floor(Math.random() * registrations.length)];
      handleCheckInByCode(target.id);
    } else {
      handleCheckInByCode("DEMO-TICKET-404");
    }
  };

  const handleToggleCheckIn = async (reg) => {
    const nextVal = !reg.checkedIn;
    const nowObj = nextVal ? new Date() : null;

    if (isDemo) {
      if (setRegistrations) {
        setRegistrations((prev) => {
          const updated = prev.map((item) =>
            item.id === reg.id ? { ...item, checkedIn: nextVal, checkedInAt: nowObj } : item
          );
          persistDemoRegs(updated);
          return updated;
        });
      }
      showToast("success", nextVal ? `已將「${reg.name}」標記為已報到` : `已取消「${reg.name}」的報到狀態`);
      return;
    }

    try {
      await updateDoc(doc(db, "registrations", reg.id), {
        checkedIn: nextVal,
        checkedInAt: nowObj
      });
      if (setRegistrations) {
        setRegistrations((prev) =>
          prev.map((item) => (item.id === reg.id ? { ...item, checkedIn: nextVal, checkedInAt: nowObj } : item))
        );
      }
      showToast("success", nextVal ? `已將「${reg.name}」標記為已報到` : `已取消「${reg.name}」的報到狀態`);
    } catch (err) {
      showToast("error", "變更狀態失敗：" + err.message);
    }
  };

  const toggleCameraScanner = async () => {
    if (scannerActive) {
      if (scanTimerRef.current) clearInterval(scanTimerRef.current);
      if (videoRef.current?.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
      }
      setScannerActive(false);
      return;
    }

    // 點擊開啟鏡頭當下即解鎖手機瀏覽器音訊權限，確保後續掃碼自動觸發音效
    unlockAudioContext();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      });
      setScannerActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);

      if ("BarcodeDetector" in window) {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        showToast("success", "鏡頭與條碼辨識已啟動，請對準 QR Code");
        scanTimerRef.current = setInterval(async () => {
          const video = videoRef.current;
          if (!video || video.readyState < 2 || video.videoWidth === 0) return;
          try {
            const barcodes = await detector.detect(video);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              const scannedVal = barcodes[0].rawValue.trim();
              const now = Date.now();
              if (
                lastScannedRef.current.code === scannedVal &&
                now - lastScannedRef.current.time < 2500
              ) {
                return;
              }
              lastScannedRef.current = { code: scannedVal, time: now };
              handleCheckInByCode(scannedVal);
            }
          } catch {
            // 忽略單幀辨識錯誤
          }
        }, 450);
      } else {
        showToast("warn", "目前瀏覽器不支援原生鏡頭條碼解析，請改用下方票券編號欄核銷。");
      }
    } catch (err) {
      showToast("error", "無法開啟相機鏡頭（請確認 HTTPS 網址與權限）：" + err.message);
    }
  };

  useEffect(() => {
    return () => {
      if (scanTimerRef.current) clearInterval(scanTimerRef.current);
      if (popupTimerRef.current) clearTimeout(popupTimerRef.current);
      const currentVideo = videoRef.current;
      if (currentVideo?.srcObject) {
        currentVideo.srcObject.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stageUrl = eventId ? `${window.location.origin}/?raffle=${eventId}` : "";
  const checkedInCount = registrations.filter((r) => r.checkedIn).length;
  const checkInRate = registrations.length > 0 ? Math.round((checkedInCount / registrations.length) * 100) : 0;

  const filteredList = registrations.filter((r) => {
    if (filterStatus === "checked" && !r.checkedIn) return false;
    if (filterStatus === "unchecked" && r.checkedIn) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (r.name || "").toLowerCase().includes(q) ||
      (r.id || "").toLowerCase().includes(q) ||
      (r.phone || "").includes(q) ||
      (r.email || "").toLowerCase().includes(q)
    );
  });

  const isWinnerRevealed = !isRolling && liveState?.status === "winner" && displayCandidate;

  return (
    <div className="space-y-6">
      {/* 手機／桌機掃碼即時視覺彈窗回饋（置中懸浮，無須捲動頁面即可清楚看見） */}
      {scanPopup && (
        <div
          onClick={() => setScanPopup(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl border-2 transition-transform scale-100 ${
              scanPopup.type === "success"
                ? "bg-white border-emerald-500 text-stone-900"
                : scanPopup.type === "warn"
                ? "bg-white border-amber-500 text-stone-900"
                : "bg-white border-rose-500 text-stone-900"
            }`}
          >
            <div
              className={`w-16 h-16 mx-auto mb-3 rounded-full flex items-center justify-center ${
                scanPopup.type === "success"
                  ? "bg-emerald-100 text-emerald-600"
                  : scanPopup.type === "warn"
                  ? "bg-amber-100 text-amber-600"
                  : "bg-rose-100 text-rose-600"
              }`}
            >
              {scanPopup.type === "success" ? (
                <CheckCircle2 className="w-10 h-10" />
              ) : scanPopup.type === "warn" ? (
                <AlertTriangle className="w-10 h-10" />
              ) : (
                <XCircle className="w-10 h-10" />
              )}
            </div>

            <span
              className={`inline-block px-3 py-1 rounded-full text-xs font-extrabold tracking-wide mb-2 ${
                scanPopup.type === "success"
                  ? "bg-emerald-50 text-emerald-700"
                  : scanPopup.type === "warn"
                  ? "bg-amber-50 text-amber-700"
                  : "bg-rose-50 text-rose-700"
              }`}
            >
              {scanPopup.title}
            </span>

            <p className="text-2xl font-black text-stone-900 break-all my-1">
              {scanPopup.name}
            </p>
            <p className="text-xs font-mono text-stone-500 mt-1">
              {scanPopup.subtitle}
            </p>

            <button
              type="button"
              onClick={() => setScanPopup(null)}
              className="mt-5 w-full py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold hover:opacity-90 transition"
            >
              繼續掃描下一位（2 秒後自動關閉）
            </button>
          </div>
        </div>
      )}

      {statusBanner && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold flex items-center justify-between border shadow-xs ${
            statusBanner.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : statusBanner.type === "warn"
              ? "bg-amber-50 text-amber-800 border-amber-200"
              : "bg-rose-50 text-rose-800 border-rose-200"
          }`}
        >
          <span>{statusBanner.text}</span>
          <button onClick={() => setStatusBanner(null)} className="opacity-60 hover:opacity-100">✕</button>
        </div>
      )}

      {/* 區塊一：高速亂數跳動抽獎與延伸舞台同步控制台 */}
      <div className="bg-white p-5 rounded-2xl border border-stone-200 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
          <div>
            <h3 className="font-bold text-base flex items-center gap-2" style={{ color: primaryColor }}>
              <Gift className="w-5 h-5" style={{ color: secondaryColor }} /> 現場高速亂數抽獎與舞台投影同步
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              支援<strong>按下開始鍵</strong>、<strong>點擊下方燈箱左鍵</strong>、<strong>Enter 鍵</strong>、<strong>左右方向鍵</strong>或<strong>無線簡報筆</strong>啟動抽獎！
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                if (next) unlockAudioContext();
                setSoundEnabled(next);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition ${
                soundEnabled ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-stone-50 text-stone-400 border-stone-200"
              }`}
            >
              {soundEnabled ? <><Volume2 className="w-3.5 h-3.5 text-emerald-600" /> 系統音效開</> : <><VolumeX className="w-3.5 h-3.5" /> 靜音</>}
            </button>

            <button
              type="button"
              onClick={() => {
                if (!stageUrl) return;
                navigator.clipboard.writeText(stageUrl);
                setCopiedStageUrl(true);
                setTimeout(() => setCopiedStageUrl(false), 2000);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center gap-1.5 transition"
            >
              {copiedStageUrl ? <><Check className="w-3.5 h-3.5 text-emerald-600" /> 已複製舞台網址</> : <><Copy className="w-3.5 h-3.5" /> 複製舞台連結</>}
            </button>

            <a
              href={stageUrl}
              target="_blank"
              rel="noreferrer"
              style={{ backgroundColor: primaryColor }}
              className="px-3.5 py-1.5 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow hover:opacity-90 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" /> 開啟延伸舞台（支援全螢幕）
            </a>
          </div>
        </div>

        <div className="grid md:grid-cols-12 gap-3 items-end text-xs">
          <div className="md:col-span-5">
            <label className="block font-bold text-stone-600 mb-1">目前抽獎獎項名稱（即時同步至舞台）</label>
            <input
              type="text"
              value={prizeName}
              onChange={(e) => {
                setPrizeName(e.target.value);
                syncRaffleSettings({ prizeName: e.target.value });
              }}
              placeholder="例如：頭獎：無線降噪耳機"
              className="w-full px-3 py-2 border border-stone-300 rounded-xl font-bold text-stone-900"
            />
          </div>

          <div className="md:col-span-7 flex flex-wrap items-center justify-between gap-3 bg-stone-50 px-3.5 py-2 rounded-xl border border-stone-200">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer font-medium text-stone-700">
                <input
                  type="checkbox"
                  checked={onlyCheckedIn}
                  onChange={(e) => {
                    setOnlyCheckedIn(e.target.checked);
                    syncRaffleSettings({ onlyCheckedIn: e.target.checked });
                  }}
                />
                <span>僅限已報到者</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer font-medium text-stone-700">
                <input
                  type="checkbox"
                  checked={excludeWinners}
                  onChange={(e) => {
                    setExcludeWinners(e.target.checked);
                    syncRaffleSettings({ excludeWinners: e.target.checked });
                  }}
                />
                <span>排除已中獎者</span>
              </label>

              {forfeitedList.length > 0 && (
                <button
                  type="button"
                  onClick={handleRestoreForfeited}
                  className="text-amber-700 hover:text-amber-900 underline font-medium"
                  title="將先前設為不在場棄權的人員重新放回抽獎池"
                >
                  已棄權 {forfeitedList.length} 人（恢復）
                </button>
              )}
            </div>

            <span className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 font-bold text-stone-800">
              符合資格：<strong className="text-amber-700">{eligibleCandidates.length}</strong> 人
            </span>
          </div>
        </div>

        <div
          onClick={(e) => {
            if (e.button !== 0) return;
            if (e.target.closest("button, input, a")) return;
            handleStartDraw();
          }}
          style={{
            background: `linear-gradient(135deg, ${primaryColor} 0%, #0f172a 100%)`
          }}
          className="relative rounded-2xl p-6 md:p-8 text-white text-center cursor-pointer select-none overflow-hidden border-2 border-white/15 shadow-md transition hover:brightness-105"
        >
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold tracking-wide mb-4 shadow-xs" style={{ backgroundColor: secondaryColor }}>
            <Sparkles className="w-3.5 h-3.5" />
            <span>{prizeName || "現場幸運抽獎"}</span>
          </div>

          <div className="max-w-lg mx-auto my-2 py-6 px-4 rounded-2xl bg-black/35 border border-white/15 backdrop-blur-xs">
            {displayCandidate ? (
              <div className="space-y-1.5">
                {isWinnerRevealed && (
                  <p className="text-xs font-extrabold tracking-widest text-amber-300 uppercase animate-bounce">
                    🎉 恭喜幸運得獎者 🎉
                  </p>
                )}
                <div
                  className={`font-black tracking-wider transition-transform ${
                    isRolling ? "text-3xl md:text-4xl text-white/95 scale-95" : "text-4xl md:text-5xl text-amber-300 scale-105"
                  }`}
                >
                  {displayCandidate.name}
                </div>
                <p className="text-xs font-mono text-white/70">
                  {displayCandidate.maskedPhone || maskPhone(displayCandidate.phone || "") || `票券：${displayCandidate.ticketId || "-"}`}
                </p>
              </div>
            ) : (
              <div className="py-3 space-y-1">
                <p className="text-xl md:text-2xl font-extrabold text-white/90">準備抽出下一位幸運得主</p>
                <p className="text-xs text-white/60">點擊此燈箱畫面、按 Enter、方向鍵或簡報筆即可開始</p>
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-col items-center gap-2.5">
            <button
              type="button"
              disabled={isRolling}
              onClick={(e) => {
                e.stopPropagation();
                handleStartDraw();
              }}
              style={{ backgroundColor: isRolling ? "#475569" : secondaryColor }}
              className="px-7 py-3 rounded-xl text-sm font-extrabold text-white shadow-lg flex items-center gap-2 hover:opacity-95 transition disabled:cursor-not-allowed"
            >
              <Play className="w-4 h-4 fill-current" />
              {isRolling ? "高速亂數抽選中..." : isWinnerRevealed ? "抽出下一位得獎者" : "開始亂數抽獎"}
            </button>

            <div className="flex items-center gap-1.5 text-[11px] text-white/65">
              <Keyboard className="w-3.5 h-3.5" />
              <span>快捷啟動：點擊燈箱左鍵 ／ Enter ／ 方向鍵（← →）／ 簡報筆</span>
            </div>
          </div>
        </div>

        {raffleWinners.length > 0 && (
          <div className="pt-2 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-600" /> 本場次累計中獎名單（共 {raffleWinners.length} 位，同步寫入結案試算表）
              </h4>
              <button
                type="button"
                onClick={handleClearAllWinners}
                className="text-xs text-stone-400 hover:text-rose-600 underline flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" /> 清空全部得獎者
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              {raffleWinners.map((w, idx) => (
                <div
                  key={w.drawId || idx}
                  className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded bg-amber-200/80 text-amber-900 font-bold text-[11px] mb-1">
                      {w.prize}
                    </span>
                    <p className="font-extrabold text-stone-900 text-sm truncate">
                      {w.name}{" "}
                      <span className="font-mono font-normal text-xs text-stone-500">
                        ({privacyLocked ? maskPhone(w.phone) : (w.phone || w.ticketId)})
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRemoveWinner(w, true)}
                      title="不在場從缺：刪除得獎紀錄，且本次活動不再重複抽中此人"
                      className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold text-[11px] flex items-center gap-1 transition"
                    >
                      <UserX className="w-3 h-3" /> 不在場棄權
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveWinner(w, false)}
                      title="刪除得獎者：移除此筆中獎紀錄，並保留其抽獎資格"
                      className="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px] flex items-center gap-1 transition"
                    >
                      <Trash2 className="w-3 h-3" /> 刪除得獎者
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 區塊二：現場 QR Code 報到核銷與出席名單 */}
      <div className="bg-white p-5 rounded-2xl border border-stone-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base flex items-center gap-2" style={{ color: primaryColor }}>
              <QrCode className="w-5 h-5" style={{ color: secondaryColor }} /> 現場 QR Code 報到核銷
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              掃描參加者入場憑證，或輸入票券編號／姓名按 Enter 立即完成核銷（單機可點「模擬掃碼測試」體驗音效與彈窗）
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-xl bg-stone-100 font-bold text-stone-800">
              已報到 {checkedInCount} / {registrations.length} 人（{checkInRate}%）
            </span>
            {onRefresh && !isDemo && (
              <button
                type="button"
                onClick={onRefresh}
                className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600"
                title="重新同步雲端報名名單"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={ticketInput}
            onChange={(e) => setTicketInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleCheckInByCode();
              }
            }}
            placeholder="輸入票券編號或參加者姓名，按 Enter 報到..."
            className="flex-1 min-w-[200px] px-3.5 py-2 text-xs border border-stone-300 rounded-xl font-mono"
          />
          <button
            type="button"
            onClick={() => handleCheckInByCode()}
            style={{ backgroundColor: primaryColor }}
            className="px-4 py-2 text-white rounded-xl text-xs font-bold hover:opacity-90 transition"
          >
            確認報到
          </button>
          <button
            type="button"
            onClick={handleSimulateScanTest}
            style={{ backgroundColor: secondaryColor }}
            title="無須開啟攝影機，直接模擬掃描一位未報到者 QR Code 並觸發中央核銷彈窗與叮咚音效"
            className="px-3.5 py-2 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 hover:opacity-90 transition shadow-2xs"
          >
            <ScanLine className="w-4 h-4" /> 模擬掃碼測試
          </button>
          <button
            type="button"
            onClick={toggleCameraScanner}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition ${
              scannerActive
                ? "bg-rose-50 text-rose-700 border-rose-200"
                : "bg-stone-100 text-stone-800 border-stone-200 hover:bg-stone-200"
            }`}
          >
            {scannerActive ? <><CameraOff className="w-4 h-4" /> 關閉鏡頭</> : <><Camera className="w-4 h-4" /> 開啟鏡頭掃碼</>}
          </button>
        </div>

        {scannerActive && (
          <div className="relative max-w-sm mx-auto rounded-xl overflow-hidden border-2 border-stone-800 bg-black">
            <video ref={videoRef} className="w-full h-56 object-cover" autoPlay playsInline muted />
            <div className="absolute inset-x-0 bottom-0 bg-black/65 text-white text-[11px] text-center py-1.5">
              請將參加者手機上的 QR Code 對準鏡頭中央
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 text-xs">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋姓名、手機、Email 或票券編號..."
              className="w-full pl-8 pr-3 py-1.5 border border-stone-200 rounded-lg"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {[
              { id: "all", label: `全部 (${registrations.length})` },
              { id: "checked", label: `已報到 (${checkedInCount})` },
              { id: "unchecked", label: `未報到 (${registrations.length - checkedInCount})` }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
                  filterStatus === tab.id ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                }`}
              >
                {tab.label}
              </button>
            ))}

            {privacyLocked && onRequestUnlock && (
              <button
                type="button"
                onClick={onRequestUnlock}
                className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold flex items-center gap-1"
              >
                <Lock className="w-3 h-3" /> 解鎖個資
              </button>
            )}
          </div>
        </div>

        {filteredList.length === 0 ? (
          <div className="py-8 text-center text-xs text-stone-400 flex flex-col items-center gap-1.5">
            <Users className="w-6 h-6 text-stone-300" />
            <span>目前沒有符合條件的參加者資料</span>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 bg-stone-50 border-b border-stone-200 text-stone-500">
                <tr>
                  <th className="py-2 px-2">報到狀態</th>
                  <th className="py-2 px-2">姓名</th>
                  <th className="py-2 px-2">聯絡手機</th>
                  <th className="py-2 px-2">票券編號</th>
                  <th className="py-2 px-2 text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredList.map((reg) => (
                  <tr key={reg.id} className="border-b border-stone-100 hover:bg-stone-50/70">
                    <td className="py-2 px-2">
                      {reg.checkedIn ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> 已報到
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-100 text-stone-500">
                          <XCircle className="w-3.5 h-3.5" /> 未報到
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 font-bold text-stone-800">
                      {reg.name}
                      {reg.raffleForfeited && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                          已棄權
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 font-mono text-stone-600">
                      {privacyLocked ? maskPhone(reg.phone) : (reg.phone || "-")}
                    </td>
                    <td className="py-2 px-2 font-mono text-stone-400">{reg.id}</td>
                    <td className="py-2 px-2 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            unlockAudioContext();
                            handleCheckInByCode(reg.id);
                          }}
                          title="模擬掃描此票券 QR Code（觸發中央核銷彈窗與音效）"
                          className="px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 font-bold inline-flex items-center gap-1 transition"
                        >
                          <ScanLine className="w-3 h-3" /> 模擬掃碼
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleCheckIn(reg)}
                          className={`px-2.5 py-1 rounded-lg font-bold transition ${
                            reg.checkedIn
                              ? "bg-stone-100 text-stone-600 hover:bg-stone-200"
                              : "bg-emerald-600 text-white hover:bg-emerald-700"
                          }`}
                        >
                          {reg.checkedIn ? "取消報到" : "手動報到"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
