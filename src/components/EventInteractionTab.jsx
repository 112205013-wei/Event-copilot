import { useState, useEffect, useCallback } from "react";
import { doc, updateDoc, onSnapshot, arrayUnion } from "firebase/firestore";
import { db } from "../firebase";
import {
  MessageSquare, BarChart3, QrCode, ExternalLink, Plus, Trash2,
  Play, Eye, CheckCircle2, ThumbsUp, Sparkles, Copy, Check,
  ShieldCheck, Download, Monitor, HelpCircle, XCircle
} from "lucide-react";

const DEFAULT_DEMO_INTERACTION = {
  interactionSettings: { requireApproval: true },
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

export default function EventInteractionTab({
  eventId,
  eventTitle = "活動現場互動",
  primaryColor = "#1e293b",
  secondaryColor = "#d97706"
}) {
  const isDemo = eventId === "demo_event_id" || eventId === "pauu6K8p2U394v";

  const [polls, setPolls] = useState([]);
  const [pollCounts, setPollCounts] = useState({});
  const [questions, setQuestions] = useState([]);
  const [questionUpvotes, setQuestionUpvotes] = useState({});
  const [stageState, setStageState] = useState({
    mode: "idle",
    activePollId: null,
    spotlightQuestionId: null
  });
  const [requireApproval, setRequireApproval] = useState(true);

  const [showPollForm, setShowPollForm] = useState(false);
  const [newQuestion, setNewQuestion] = useState("");
  const [newOptions, setNewOptions] = useState([
    { id: "opt_1", text: "", isCorrect: false },
    { id: "opt_2", text: "", isCorrect: false }
  ]);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [blindVoting, setBlindVoting] = useState(true);

  const [qaFilter, setQaFilter] = useState("all");
  const [copiedJoinUrl, setCopiedJoinUrl] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  const notify = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? "" : prev));
    }, 3000);
  }, []);

  const persistDemoPatch = useCallback(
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

  // 監聽互動資料（支援本機示範與雲端 Firestore）
  useEffect(() => {
    if (!eventId) return;

    if (isDemo) {
      const syncFromLocal = () => {
        let saved = {};
        try {
          saved = JSON.parse(localStorage.getItem(`ec_demo_event_${eventId}`) || "{}");
        } catch {
          // 忽略
        }
        const merged = { ...DEFAULT_DEMO_INTERACTION, ...saved };
        setPolls(Array.isArray(merged.interactionPolls) ? merged.interactionPolls : []);
        setPollCounts(merged.interactionPollCounts || {});
        setQuestions(Array.isArray(merged.interactionQuestions) ? merged.interactionQuestions : []);
        setQuestionUpvotes(merged.interactionQuestionUpvotes || {});
        if (merged.interactionStage) {
          setStageState({
            mode: merged.interactionStage.mode || "idle",
            activePollId: merged.interactionStage.activePollId || null,
            spotlightQuestionId: merged.interactionStage.spotlightQuestionId || null
          });
        }
        if (merged.interactionSettings && typeof merged.interactionSettings.requireApproval === "boolean") {
          setRequireApproval(merged.interactionSettings.requireApproval);
        }
      };

      syncFromLocal();
      const onStorage = (e) => {
        if (e.key === `ec_demo_event_${eventId}`) syncFromLocal();
      };
      window.addEventListener("storage", onStorage);
      return () => window.removeEventListener("storage", onStorage);
    }

    const unsub = onSnapshot(doc(db, "events", eventId), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();

      setPolls(Array.isArray(data.interactionPolls) ? data.interactionPolls : []);
      setPollCounts(data.interactionPollCounts || {});
      setQuestions(Array.isArray(data.interactionQuestions) ? data.interactionQuestions : []);
      setQuestionUpvotes(data.interactionQuestionUpvotes || {});

      if (data.interactionStage) {
        setStageState({
          mode: data.interactionStage.mode || "idle",
          activePollId: data.interactionStage.activePollId || null,
          spotlightQuestionId: data.interactionStage.spotlightQuestionId || null
        });
      }
      if (data.interactionSettings && typeof data.interactionSettings.requireApproval === "boolean") {
        setRequireApproval(data.interactionSettings.requireApproval);
      }
    });
    return () => unsub();
  }, [eventId, isDemo]);

  const joinUrl = eventId ? `${window.location.origin}/?join=${eventId}` : "";
  const stageUrl = eventId ? `${window.location.origin}/?interact=${eventId}` : "";
  const qrImageUrl = joinUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(joinUrl)}`
    : "";

  const handleToggleApproval = async (nextVal) => {
    setRequireApproval(nextVal);
    if (!eventId) return;

    if (isDemo) {
      persistDemoPatch({ interactionSettings: { requireApproval: nextVal } });
      notify(nextVal ? "已開啟「先審後播」：觀眾提問需經核准才會上牆" : "已切換為「即發即顯」：觀眾提問將直接顯示於大螢幕");
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        "interactionSettings.requireApproval": nextVal
      });
      notify(nextVal ? "已開啟「先審後播」：觀眾提問需經核准才會上牆" : "已切換為「即發即顯」：觀眾提問將直接顯示於大螢幕");
    } catch (err) {
      notify("設定更新失敗：" + err.message);
    }
  };

  const updateStage = async (nextStage) => {
    if (!eventId) return;

    if (isDemo) {
      setStageState(nextStage);
      persistDemoPatch({ interactionStage: nextStage });
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        interactionStage: nextStage
      });
    } catch (err) {
      notify("切換舞台畫面失敗：" + err.message);
    }
  };

  const handleAddOptionField = () => {
    if (newOptions.length >= 6) return;
    setNewOptions((prev) => [
      ...prev,
      { id: `opt_${Date.now()}_${prev.length + 1}`, text: "", isCorrect: false }
    ]);
  };

  const handleCreatePoll = async (e) => {
    e.preventDefault();
    if (!eventId) return;
    const validOpts = newOptions
      .map((o, idx) => ({
        id: `opt_${Date.now()}_${idx}`,
        text: o.text.trim(),
        isCorrect: Boolean(o.isCorrect)
      }))
      .filter((o) => o.text.length > 0);

    if (!newQuestion.trim() || validOpts.length < 2) {
      notify("請輸入投票題目，並至少填寫 2 個有效選項");
      return;
    }

    const pollObj = {
      id: `poll_${Date.now()}`,
      question: newQuestion.trim(),
      options: validOpts,
      allowMultiple,
      blindVoting,
      status: "draft",
      createdAt: Date.now()
    };

    if (isDemo) {
      const nextPolls = [...polls, pollObj];
      setPolls(nextPolls);
      persistDemoPatch({ interactionPolls: nextPolls });
      setNewQuestion("");
      setNewOptions([
        { id: "opt_1", text: "", isCorrect: false },
        { id: "opt_2", text: "", isCorrect: false }
      ]);
      setAllowMultiple(false);
      setShowPollForm(false);
      notify("✅ 投票題目已建立，點擊「開始投票」即可推送到觀眾手機與大螢幕");
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        interactionPolls: arrayUnion(pollObj)
      });
      setNewQuestion("");
      setNewOptions([
        { id: "opt_1", text: "", isCorrect: false },
        { id: "opt_2", text: "", isCorrect: false }
      ]);
      setAllowMultiple(false);
      setShowPollForm(false);
      notify("✅ 投票題目已建立，點擊「開始投票」即可推送到觀眾手機與大螢幕");
    } catch (err) {
      notify("建立投票失敗：" + err.message);
    }
  };

  const handleSetPollStatus = async (pollId, nextStatus) => {
    if (!eventId) return;
    const updatedPolls = polls.map((p) => {
      if (p.id === pollId) return { ...p, status: nextStatus };
      if (nextStatus === "open" && p.status === "open") return { ...p, status: "revealed" };
      return p;
    });

    const nextStage =
      nextStatus === "open" || nextStatus === "revealed"
        ? { mode: "poll", activePollId: pollId, spotlightQuestionId: null }
        : stageState.activePollId === pollId
        ? { mode: "idle", activePollId: null, spotlightQuestionId: null }
        : stageState;

    if (isDemo) {
      setPolls(updatedPolls);
      setStageState(nextStage);
      persistDemoPatch({ interactionPolls: updatedPolls, interactionStage: nextStage });
      if (nextStatus === "open") notify("🚀 投票已開啟！觀眾手機與投影舞台已同步顯示");
      if (nextStatus === "revealed") notify("📊 投票已截止並公開統計長條圖！");
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        interactionPolls: updatedPolls,
        interactionStage: nextStage
      });
      if (nextStatus === "open") notify("🚀 投票已開啟！觀眾手機與投影舞台已同步顯示");
      if (nextStatus === "revealed") notify("📊 投票已截止並公開統計長條圖！");
    } catch (err) {
      notify("更新投票狀態失敗：" + err.message);
    }
  };

  const handleDeletePoll = async (pollId) => {
    if (!eventId) return;
    const updatedPolls = polls.filter((p) => p.id !== pollId);
    const nextStage =
      stageState.activePollId === pollId
        ? { mode: "idle", activePollId: null, spotlightQuestionId: null }
        : stageState;

    if (isDemo) {
      setPolls(updatedPolls);
      setStageState(nextStage);
      persistDemoPatch({ interactionPolls: updatedPolls, interactionStage: nextStage });
      notify("已刪除該投票題目");
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        interactionPolls: updatedPolls,
        interactionStage: nextStage
      });
      notify("已刪除該投票題目");
    } catch (err) {
      notify("刪除失敗：" + err.message);
    }
  };

  const handleUpdateQuestionStatus = async (qId, nextStatus) => {
    if (!eventId) return;
    const updated = questions.map((q) => (q.id === qId ? { ...q, status: nextStatus } : q));

    if (isDemo) {
      setQuestions(updated);
      persistDemoPatch({ interactionQuestions: updated });
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        interactionQuestions: updated
      });
    } catch (err) {
      notify("更新提問狀態失敗：" + err.message);
    }
  };

  const handleDeleteQuestion = async (qId) => {
    if (!eventId) return;
    const updated = questions.filter((q) => q.id !== qId);
    const nextStage =
      stageState.spotlightQuestionId === qId
        ? { mode: "qa_wall", activePollId: null, spotlightQuestionId: null }
        : stageState;

    if (isDemo) {
      setQuestions(updated);
      setStageState(nextStage);
      persistDemoPatch({ interactionQuestions: updated, interactionStage: nextStage });
      notify("已刪除該則提問");
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        interactionQuestions: updated,
        interactionStage: nextStage
      });
      notify("已刪除該則提問");
    } catch (err) {
      notify("刪除失敗：" + err.message);
    }
  };

  const handleSpotlightQuestion = async (qId) => {
    if (!eventId) return;
    const updated = questions.map((q) =>
      q.id === qId && q.status === "pending" ? { ...q, status: "approved" } : q
    );
    const nextStage = {
      mode: "qa_spotlight",
      activePollId: null,
      spotlightQuestionId: qId
    };

    if (isDemo) {
      setQuestions(updated);
      setStageState(nextStage);
      persistDemoPatch({ interactionQuestions: updated, interactionStage: nextStage });
      notify("✨ 已將此問題聚焦放大至大螢幕舞台");
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        interactionQuestions: updated,
        interactionStage: nextStage
      });
      notify("✨ 已將此問題聚焦放大至大螢幕舞台");
    } catch (err) {
      notify("聚焦投影失敗：" + err.message);
    }
  };

  const handleExportInteractionCsv = () => {
    const rows = [["類型", "題目 / 提問內容", "選項 / 提問者", "得票數 / 讚數", "狀態或備註"]];

    polls.forEach((p) => {
      p.options.forEach((opt) => {
        const count = Number(pollCounts[opt.id] || 0);
        rows.push([
          "即時投票",
          p.question,
          opt.text,
          String(count),
          opt.isCorrect ? "標準答案" : p.status === "revealed" ? "已揭曉" : "進行中/草稿"
        ]);
      });
    });

    const sortedQs = [...questions].sort(
      (a, b) => Number(questionUpvotes[b.id] || 0) - Number(questionUpvotes[a.id] || 0)
    );
    sortedQs.forEach((q) => {
      rows.push([
        "觀眾問答",
        q.text,
        q.author || "匿名參與者",
        String(Number(questionUpvotes[q.id] || 0)),
        q.status === "answered" ? "已回答" : q.status === "approved" ? "已上牆" : "待審核"
      ]);
    });

    const csvContent =
      "\uFEFF" +
      rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${eventTitle}_現場互動紀錄.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const sortedQuestions = [...questions]
    .sort((a, b) => Number(questionUpvotes[b.id] || 0) - Number(questionUpvotes[a.id] || 0))
    .filter((q) => {
      if (qaFilter === "all") return true;
      return q.status === qaFilter;
    });

  const pendingCount = questions.filter((q) => q.status === "pending").length;
  const approvedCount = questions.filter((q) => q.status === "approved").length;

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold shadow-md flex items-center justify-between">
          <span>{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg("")} className="opacity-70 hover:opacity-100">✕</button>
        </div>
      )}

      {/* 頂部區塊：大螢幕投影控制與參與者 QR Code 入口 */}
      <div className="bg-white p-5 rounded-2xl border border-stone-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
          <div>
            <h3 className="font-bold text-base flex items-center gap-2" style={{ color: primaryColor }}>
              <Sparkles className="w-5 h-5" style={{ color: secondaryColor }} /> 現場互動控制台（即時投票 × 匿名問答）
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              參與者免登入掃碼即可參與投票與提問；大螢幕舞台畫面由下方按鈕即時切換
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportInteractionCsv}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" /> 匯出互動紀錄
            </button>

            <a
              href={stageUrl}
              target="_blank"
              rel="noreferrer"
              style={{ backgroundColor: primaryColor }}
              className="px-3.5 py-1.5 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow hover:opacity-90 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" /> 開啟互動投影舞台（支援全螢幕）
            </a>
          </div>
        </div>

        <div className="grid md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5 flex items-center gap-3.5 bg-stone-50 p-3.5 rounded-xl border border-stone-200">
            {qrImageUrl && (
              <img
                src={qrImageUrl}
                alt="互動 QR Code"
                className="w-20 h-20 rounded-lg border border-stone-200 bg-white p-1 shrink-0"
              />
            )}
            <div className="min-w-0 space-y-1.5 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-stone-800">
                <QrCode className="w-3.5 h-3.5" style={{ color: secondaryColor }} /> 觀眾手機掃碼入口
              </span>
              <p className="text-[11px] text-stone-500 truncate">{joinUrl}</p>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(joinUrl);
                    setCopiedJoinUrl(true);
                    setTimeout(() => setCopiedJoinUrl(false), 2000);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 font-bold text-stone-700 flex items-center gap-1"
                >
                  {copiedJoinUrl ? <><Check className="w-3 h-3 text-emerald-600" /> 已複製</> : <><Copy className="w-3 h-3" /> 複製觀眾連結</>}
                </button>
                <a
                  href={joinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-white border border-stone-300 hover:bg-stone-100 font-bold text-stone-700"
                >
                  手機版預覽
                </a>
              </div>
            </div>
          </div>

          <div className="md:col-span-7 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-stone-700 flex items-center gap-1.5">
                <Monitor className="w-4 h-4" style={{ color: secondaryColor }} /> 大螢幕投影畫面切換：
              </span>
              <span className="text-[11px] text-stone-500">
                目前顯示：
                <strong className="text-stone-900 ml-1">
                  {stageState.mode === "poll"
                    ? "即時投票畫面"
                    : stageState.mode === "qa_spotlight"
                    ? "單題問答聚焦特寫"
                    : stageState.mode === "qa_wall"
                    ? "觀眾問答排行榜牆"
                    : "掃碼待機歡迎畫面"}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => updateStage({ mode: "idle", activePollId: null, spotlightQuestionId: null })}
                className={`px-3 py-2 rounded-xl font-bold border text-left transition ${
                  stageState.mode === "idle"
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100"
                }`}
              >
                1. 掃碼待機歡迎頁
              </button>

              <button
                type="button"
                onClick={() => updateStage({ mode: "qa_wall", activePollId: null, spotlightQuestionId: null })}
                className={`px-3 py-2 rounded-xl font-bold border text-left transition ${
                  stageState.mode === "qa_wall"
                    ? "bg-stone-900 text-white border-stone-900"
                    : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100"
                }`}
              >
                2. 投影問答排行榜
              </button>

              <button
                type="button"
                onClick={() => handleToggleApproval(!requireApproval)}
                className={`px-3 py-2 rounded-xl font-bold border flex items-center gap-1.5 transition ${
                  requireApproval
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{requireApproval ? "問答先審後播：開" : "問答即發即顯"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 區塊二：即時投票（Polls / Kahoot 搶答）管理 */}
      <div className="bg-white p-5 rounded-2xl border border-stone-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-bold text-sm flex items-center gap-2" style={{ color: primaryColor }}>
              <BarChart3 className="w-4 h-4" style={{ color: secondaryColor }} /> 即時投票與有獎徵答（共 {polls.length} 題）
            </h4>
            <p className="text-xs text-stone-500 mt-0.5">
              可設定「盲投模式（投票中隱藏即時票數）」與「標準答案」，適合意見調查或 Kahoot 搶答互動
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowPollForm(!showPollForm)}
            style={{ backgroundColor: secondaryColor }}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow-2xs hover:opacity-90 transition"
          >
            <Plus className="w-3.5 h-3.5" /> {showPollForm ? "收合表單" : "新增投票題目"}
          </button>
        </div>

        {showPollForm && (
          <form onSubmit={handleCreatePoll} className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-3 text-xs">
            <div>
              <label className="block font-bold text-stone-700 mb-1">投票題目內容</label>
              <input
                type="text"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="例如：大家最期待今天哪一個議程主題？"
                className="w-full px-3 py-2 border border-stone-300 rounded-xl bg-white font-bold text-stone-900"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-bold text-stone-700">投票選項（右側可選填標準答案，供有獎徵答揭曉使用）</label>
                {newOptions.length < 6 && (
                  <button
                    type="button"
                    onClick={handleAddOptionField}
                    className="text-amber-700 hover:text-amber-900 font-bold"
                  >
                    + 增加選項
                  </button>
                )}
              </div>

              {newOptions.map((opt, idx) => (
                <div key={opt.id} className="flex items-center gap-2">
                  <span className="w-6 text-center font-mono font-bold text-stone-400">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <input
                    type="text"
                    value={opt.text}
                    onChange={(e) =>
                      setNewOptions((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item))
                      )
                    }
                    placeholder={`選項 ${idx + 1}`}
                    className="flex-1 px-3 py-1.5 border border-stone-300 rounded-lg bg-white"
                  />
                  <label className="flex items-center gap-1 text-[11px] text-stone-600 cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={opt.isCorrect}
                      onChange={(e) =>
                        setNewOptions((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, isCorrect: e.target.checked } : item))
                        )
                      }
                    />
                    <span>正解</span>
                  </label>
                  {newOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setNewOptions((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-stone-400 hover:text-rose-600 px-1"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-200">
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-1.5 cursor-pointer text-stone-700 font-medium">
                  <input
                    type="checkbox"
                    checked={blindVoting}
                    onChange={(e) => setBlindVoting(e.target.checked)}
                  />
                  <span>盲投模式（投票中僅顯示參與人數，截止揭曉才公開長條圖）</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer text-stone-700 font-medium">
                  <input
                    type="checkbox"
                    checked={allowMultiple}
                    onChange={(e) => setAllowMultiple(e.target.checked)}
                  />
                  <span>允許複選</span>
                </label>
              </div>

              <button
                type="submit"
                style={{ backgroundColor: primaryColor }}
                className="px-4 py-2 rounded-xl text-white font-bold hover:opacity-90 transition"
              >
                儲存投票題目
              </button>
            </div>
          </form>
        )}

        {polls.length === 0 ? (
          <div className="py-6 text-center text-xs text-stone-400">
            尚未建立任何投票題目，點擊右上方「新增投票題目」開始設計現場互動
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {polls.map((poll) => {
              const totalVotes = poll.options.reduce((sum, o) => sum + Number(pollCounts[o.id] || 0), 0);
              const isOpen = poll.status === "open";
              const isRevealed = poll.status === "revealed";

              return (
                <div
                  key={poll.id}
                  className={`p-4 rounded-xl border space-y-3 text-xs transition ${
                    isOpen
                      ? "border-emerald-400 bg-emerald-50/30"
                      : isRevealed
                      ? "border-amber-300 bg-amber-50/20"
                      : "border-stone-200 bg-stone-50/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isOpen
                              ? "bg-emerald-600 text-white"
                              : isRevealed
                              ? "bg-amber-500 text-white"
                              : "bg-stone-200 text-stone-700"
                          }`}
                        >
                          {isOpen ? "● 投票進行中" : isRevealed ? "已揭曉結果" : "草稿待發布"}
                        </span>
                        {poll.blindVoting && (
                          <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[10px]">
                            盲投
                          </span>
                        )}
                        <span className="text-[11px] text-stone-500 font-bold">累計 {totalVotes} 票</span>
                      </div>
                      <h5 className="font-extrabold text-sm text-stone-900">{poll.question}</h5>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeletePoll(poll.id)}
                      className="p-1 text-stone-400 hover:text-rose-600"
                      title="刪除投票"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {poll.options.map((opt) => {
                      const count = Number(pollCounts[opt.id] || 0);
                      const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                      return (
                        <div key={opt.id} className="space-y-0.5">
                          <div className="flex justify-between text-[11px]">
                            <span className="font-medium text-stone-800">
                              {opt.text}{" "}
                              {opt.isCorrect && (
                                <strong className="text-emerald-700 ml-1">✓ 正解</strong>
                              )}
                            </span>
                            <span className="font-mono text-stone-600">
                              {count} 票 ({pct}%)
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-stone-200/80 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: opt.isCorrect ? "#059669" : secondaryColor
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200/70">
                    {!isOpen && (
                      <button
                        type="button"
                        onClick={() => handleSetPollStatus(poll.id, "open")}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 transition"
                      >
                        <Play className="w-3 h-3 fill-current" /> 開始投票並投影
                      </button>
                    )}

                    {isOpen && (
                      <button
                        type="button"
                        onClick={() => handleSetPollStatus(poll.id, "revealed")}
                        style={{ backgroundColor: secondaryColor }}
                        className="px-3 py-1.5 rounded-lg text-white font-bold flex items-center gap-1 hover:opacity-90 transition"
                      >
                        <Eye className="w-3.5 h-3.5" /> 截止並揭曉結果
                      </button>
                    )}

                    {isRevealed && stageState.activePollId !== poll.id && (
                      <button
                        type="button"
                        onClick={() =>
                          updateStage({ mode: "poll", activePollId: poll.id, spotlightQuestionId: null })
                        }
                        className="px-3 py-1.5 rounded-lg bg-stone-800 text-white font-bold transition"
                      >
                        重新投上大螢幕
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 區塊三：現場觀眾提問審核與聚焦投影 */}
      <div className="bg-white p-5 rounded-2xl border border-stone-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-bold text-sm flex items-center gap-2" style={{ color: primaryColor }}>
              <MessageSquare className="w-4 h-4" style={{ color: secondaryColor }} /> 觀眾提問牆與審核控台（共 {questions.length} 則）
            </h4>
            <p className="text-xs text-stone-500 mt-0.5">
              自動依觀眾「按讚附議數」由高到低排序；點擊「聚焦投影」可將單一問題放大至大螢幕特寫
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {[
              { id: "all", label: `全部 (${questions.length})` },
              { id: "pending", label: `待審核 (${pendingCount})` },
              { id: "approved", label: `已上牆 (${approvedCount})` },
              { id: "answered", label: `已回答 (${questions.filter((q) => q.status === "answered").length})` }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setQaFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg font-bold transition ${
                  qaFilter === tab.id ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {sortedQuestions.length === 0 ? (
          <div className="py-8 text-center text-xs text-stone-400 flex flex-col items-center gap-1.5">
            <HelpCircle className="w-6 h-6 text-stone-300" />
            <span>目前此分類尚無觀眾提問</span>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {sortedQuestions.map((q) => {
              const upvotes = Number(questionUpvotes[q.id] || 0);
              const isSpotlighted =
                stageState.mode === "qa_spotlight" && stageState.spotlightQuestionId === q.id;

              return (
                <div
                  key={q.id}
                  className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                    isSpotlighted
                      ? "bg-amber-50 border-amber-400 shadow-xs"
                      : q.status === "pending"
                      ? "bg-rose-50/40 border-rose-200"
                      : q.status === "answered"
                      ? "bg-stone-50 border-stone-200 opacity-70"
                      : "bg-white border-stone-200"
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100 font-bold text-stone-800">
                        <ThumbsUp className="w-3 h-3 text-amber-600" /> {upvotes}
                      </span>
                      <span className="font-bold text-stone-600">{q.author || "匿名參與者"}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          q.status === "pending"
                            ? "bg-rose-100 text-rose-800"
                            : q.status === "answered"
                            ? "bg-stone-200 text-stone-600"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {q.status === "pending" ? "待審核" : q.status === "answered" ? "已回答" : "已上牆"}
                      </span>
                      {isSpotlighted && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                          ★ 大螢幕聚焦中
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-stone-900 break-words">{q.text}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {q.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => handleUpdateQuestionStatus(q.id, "approved")}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> 核准上牆
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleSpotlightQuestion(q.id)}
                      style={{ backgroundColor: isSpotlighted ? "#1e293b" : secondaryColor }}
                      className="px-2.5 py-1.5 rounded-lg text-white font-bold flex items-center gap-1 hover:opacity-90"
                    >
                      <Monitor className="w-3.5 h-3.5" /> {isSpotlighted ? "聚焦中" : "聚焦投影"}
                    </button>

                    {q.status !== "answered" && (
                      <button
                        type="button"
                        onClick={() => handleUpdateQuestionStatus(q.id, "answered")}
                        className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold"
                      >
                        標記已回答
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteQuestion(q.id)}
                      className="p-1.5 text-stone-400 hover:text-rose-600"
                      title="刪除此則提問"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}