import { useState, useEffect } from "react";
import { doc, updateDoc, onSnapshot, arrayUnion, increment } from "firebase/firestore";
import { db } from "../firebase";
import {
  BarChart3, MessageSquare, ThumbsUp, Send, CheckCircle2,
  Sparkles, User, EyeOff, Clock
} from "lucide-react";

export default function PublicInteractionJoin({ eventId, demoData, demoInteraction }) {
  const isDemo = Boolean(demoData || demoInteraction) || eventId === "demo_event_id" || eventId === "pauu6K8p2U394v";

  const [eventData, setEventData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("poll");

  const [selectedOptions, setSelectedOptions] = useState({});
  const [votedPollIds, setVotedPollIds] = useState([]);
  const [upvotedQuestionIds, setUpvotedQuestionIds] = useState([]);
  const [myPendingQuestions, setMyPendingQuestions] = useState([]);

  const [questionText, setQuestionText] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [nickname, setNickname] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");

  const showFeedback = (msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => {
      setFeedbackMsg((prev) => (prev === msg ? "" : prev));
    }, 3200);
  };

  useEffect(() => {
    if (!eventId) return;
    try {
      const savedVotes = JSON.parse(localStorage.getItem(`ec_voted_${eventId}`) || "[]");
      const savedUpvotes = JSON.parse(localStorage.getItem(`ec_upvoted_${eventId}`) || "[]");
      const savedMine = JSON.parse(localStorage.getItem(`ec_my_qs_${eventId}`) || "[]");
      if (Array.isArray(savedVotes)) setVotedPollIds(savedVotes);
      if (Array.isArray(savedUpvotes)) setUpvotedQuestionIds(savedUpvotes);
      if (Array.isArray(savedMine)) setMyPendingQuestions(savedMine);
    } catch {
      // 忽略私密瀏覽模式 storage 限制
    }
  }, [eventId]);

  useEffect(() => {
    if (!eventId) {
      setLoading(false);
      return;
    }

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
        setLoading(false);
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
      setLoading(false);
    });
    return () => unsub();
  }, [eventId, isDemo, demoData, demoInteraction]);

  const primaryColor = eventData?.aiResult?.themeColors?.primary || "#1e293b";
  const secondaryColor = eventData?.aiResult?.themeColors?.secondary || "#d97706";
  const eventTitle = eventData?.formData?.title || "現場即時互動";
  const organizer = eventData?.formData?.organizer || "";

  const polls = Array.isArray(eventData?.interactionPolls) ? eventData.interactionPolls : [];
  const pollCounts = eventData?.interactionPollCounts || {};
  const questions = Array.isArray(eventData?.interactionQuestions) ? eventData.interactionQuestions : [];
  const questionUpvotes = eventData?.interactionQuestionUpvotes || {};
  const requireApproval = eventData?.interactionSettings?.requireApproval !== false;

  const visiblePolls = polls.filter((p) => p.status === "open" || p.status === "revealed");
  const openPollsCount = polls.filter((p) => p.status === "open").length;

  const handleSelectOption = (poll, optionId) => {
    if (votedPollIds.includes(poll.id) || poll.status !== "open") return;
    setSelectedOptions((prev) => {
      const current = prev[poll.id] || [];
      if (poll.allowMultiple) {
        return {
          ...prev,
          [poll.id]: current.includes(optionId)
            ? current.filter((id) => id !== optionId)
            : [...current, optionId]
        };
      }
      return { ...prev, [poll.id]: [optionId] };
    });
  };

  const handleSubmitVote = async (poll) => {
    if (!eventId || votedPollIds.includes(poll.id) || poll.status !== "open") return;
    const chosen = selectedOptions[poll.id] || [];
    if (chosen.length === 0) {
      showFeedback("請先點選至少一個選項再送出！");
      return;
    }

    if (isDemo) {
      const nextCounts = { ...pollCounts };
      chosen.forEach((optId) => {
        nextCounts[optId] = Number(nextCounts[optId] || 0) + 1;
      });
      setEventData((prev) => {
        const updated = { ...(prev || {}), interactionPollCounts: nextCounts };
        try {
          localStorage.setItem(`ec_demo_event_${eventId}`, JSON.stringify(updated));
        } catch {
          // 忽略
        }
        return updated;
      });
      const nextVoted = [...votedPollIds, poll.id];
      setVotedPollIds(nextVoted);
      try {
        localStorage.setItem(`ec_voted_${eventId}`, JSON.stringify(nextVoted));
      } catch {
        // 忽略
      }
      showFeedback("✅ 投票已成功送出！");
      return;
    }

    const patch = {};
    chosen.forEach((optId) => {
      patch[`interactionPollCounts.${optId}`] = increment(1);
    });

    try {
      await updateDoc(doc(db, "events", eventId), patch);
      const nextVoted = [...votedPollIds, poll.id];
      setVotedPollIds(nextVoted);
      try {
        localStorage.setItem(`ec_voted_${eventId}`, JSON.stringify(nextVoted));
      } catch {
        // 忽略
      }
      showFeedback("✅ 投票已成功送出！");
    } catch (err) {
      showFeedback("送出失敗，請稍後再試：" + err.message);
    }
  };

  const handleSubmitQuestion = async (e) => {
    e.preventDefault();
    if (!eventId || submitting) return;
    const trimmed = questionText.trim();
    if (!trimmed) {
      showFeedback("請輸入想發問的內容！");
      return;
    }

    setSubmitting(true);
    const qObj = {
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: trimmed,
      author: isAnonymous ? "匿名參與者" : nickname.trim() || "現場參與者",
      isAnonymous,
      status: requireApproval ? "pending" : "approved",
      createdAt: Date.now()
    };

    if (isDemo) {
      setEventData((prev) => {
        const updated = {
          ...(prev || {}),
          interactionQuestions: [...questions, qObj],
          interactionQuestionUpvotes: {
            ...questionUpvotes,
            [qObj.id]: 1
          }
        };
        try {
          localStorage.setItem(`ec_demo_event_${eventId}`, JSON.stringify(updated));
        } catch {
          // 忽略
        }
        return updated;
      });

      const nextUpvoted = [...upvotedQuestionIds, qObj.id];
      setUpvotedQuestionIds(nextUpvoted);

      const nextMine = [qObj, ...myPendingQuestions];
      setMyPendingQuestions(nextMine);

      try {
        localStorage.setItem(`ec_upvoted_${eventId}`, JSON.stringify(nextUpvoted));
        localStorage.setItem(`ec_my_qs_${eventId}`, JSON.stringify(nextMine));
      } catch {
        // 忽略
      }

      setQuestionText("");
      setSubmitting(false);
      showFeedback(
        requireApproval
          ? "✅ 提問已送出！主持人核准後就會出現在大螢幕上"
          : "✅ 提問已送出並同步顯示於提問牆！"
      );
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        interactionQuestions: arrayUnion(qObj),
        [`interactionQuestionUpvotes.${qObj.id}`]: 1
      });

      const nextUpvoted = [...upvotedQuestionIds, qObj.id];
      setUpvotedQuestionIds(nextUpvoted);

      const nextMine = [qObj, ...myPendingQuestions];
      setMyPendingQuestions(nextMine);

      try {
        localStorage.setItem(`ec_upvoted_${eventId}`, JSON.stringify(nextUpvoted));
        localStorage.setItem(`ec_my_qs_${eventId}`, JSON.stringify(nextMine));
      } catch {
        // 忽略
      }

      setQuestionText("");
      showFeedback(
        requireApproval
          ? "✅ 提問已送出！主持人核准後就會出現在大螢幕上"
          : "✅ 提問已送出並同步顯示於提問牆！"
      );
    } catch (err) {
      showFeedback("發問失敗，請稍後再試：" + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvoteQuestion = async (qId) => {
    if (!eventId || upvotedQuestionIds.includes(qId)) return;

    if (isDemo) {
      setEventData((prev) => {
        const updated = {
          ...(prev || {}),
          interactionQuestionUpvotes: {
            ...questionUpvotes,
            [qId]: Number(questionUpvotes[qId] || 0) + 1
          }
        };
        try {
          localStorage.setItem(`ec_demo_event_${eventId}`, JSON.stringify(updated));
        } catch {
          // 忽略
        }
        return updated;
      });
      const nextUpvoted = [...upvotedQuestionIds, qId];
      setUpvotedQuestionIds(nextUpvoted);
      try {
        localStorage.setItem(`ec_upvoted_${eventId}`, JSON.stringify(nextUpvoted));
      } catch {
        // 忽略
      }
      return;
    }

    try {
      await updateDoc(doc(db, "events", eventId), {
        [`interactionQuestionUpvotes.${qId}`]: increment(1)
      });
      const nextUpvoted = [...upvotedQuestionIds, qId];
      setUpvotedQuestionIds(nextUpvoted);
      try {
        localStorage.setItem(`ec_upvoted_${eventId}`, JSON.stringify(nextUpvoted));
      } catch {
        // 忽略
      }
    } catch (err) {
      showFeedback("按讚失敗：" + err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center text-sm text-stone-500">
        正在連線至現場互動頻道...
      </div>
    );
  }

  if (!eventData) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-6 text-center">
        <div className="max-w-sm bg-white p-6 rounded-2xl border border-stone-200 space-y-2">
          <h2 className="font-bold text-base text-stone-900">找不到此活動的互動頻道</h2>
          <p className="text-xs text-stone-500">請確認掃描的 QR Code 是否正確，或向現場工作人員索取最新連結。</p>
        </div>
      </div>
    );
  }

  const approvedQuestions = [...questions]
    .filter((q) => q.status === "approved" || q.status === "answered")
    .sort((a, b) => Number(questionUpvotes[b.id] || 0) - Number(questionUpvotes[a.id] || 0));

  const stillPendingMine = myPendingQuestions.filter((mine) => {
    const cloudMatch = questions.find((cq) => cq.id === mine.id);
    return cloudMatch && cloudMatch.status === "pending";
  });

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 pb-12">
      <header
        style={{ backgroundColor: primaryColor }}
        className="text-white px-4 pt-5 pb-4 shadow-md sticky top-0 z-20"
      >
        <div className="max-w-lg mx-auto space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              {organizer && (
                <span className="text-[11px] uppercase tracking-wider text-white/70 block truncate">
                  {organizer}
                </span>
              )}
              <h1 className="text-base font-extrabold truncate">{eventTitle}</h1>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold flex items-center gap-1 shrink-0">
              <Sparkles className="w-3 h-3 text-amber-300" /> 現場互動
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 bg-black/25 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab("poll")}
              className={`py-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                activeTab === "poll" ? "bg-white text-stone-900 shadow-xs" : "text-white/80 hover:text-white"
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>即時投票</span>
              {openPollsCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("qa")}
              className={`py-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                activeTab === "qa" ? "bg-white text-stone-900 shadow-xs" : "text-white/80 hover:text-white"
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>現場提問 ({approvedQuestions.length})</span>
            </button>
          </div>
        </div>
      </header>

      {feedbackMsg && (
        <div className="max-w-lg mx-auto px-4 pt-3">
          <div className="px-4 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold text-center shadow">
            {feedbackMsg}
          </div>
        </div>
      )}

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {activeTab === "poll" && (
          <>
            {visiblePolls.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-stone-200 text-center space-y-2">
                <BarChart3 className="w-8 h-8 text-stone-300 mx-auto" />
                <h2 className="font-bold text-sm text-stone-800">目前尚未開啟投票題目</h2>
                <p className="text-xs text-stone-500">
                  主持人開啟投票時，題目會自動出現在此畫面，你也可以先切換到「現場提問」發問！
                </p>
              </div>
            ) : (
              visiblePolls.map((poll) => {
                const hasVoted = votedPollIds.includes(poll.id);
                const isOpen = poll.status === "open";
                const showResults =
                  poll.status === "revealed" || (hasVoted && !poll.blindVoting);
                const totalVotes = poll.options.reduce(
                  (sum, o) => sum + Number(pollCounts[o.id] || 0),
                  0
                );
                const chosenList = selectedOptions[poll.id] || [];

                return (
                  <div
                    key={poll.id}
                    className="bg-white p-5 rounded-2xl border border-stone-200 shadow-2xs space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          isOpen
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {isOpen ? "● 投票進行中" : "📊 投票結果已揭曉"}
                      </span>
                      <span className="text-[11px] text-stone-400">
                        {poll.allowMultiple ? "可複選" : "單選題"} • 共 {totalVotes} 票
                      </span>
                    </div>

                    <h2 className="text-base font-extrabold text-stone-900 leading-snug">
                      {poll.question}
                    </h2>

                    <div className="space-y-2.5">
                      {poll.options.map((opt, idx) => {
                        const count = Number(pollCounts[opt.id] || 0);
                        const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                        const isSelected = chosenList.includes(opt.id);
                        const isCorrectRevealed = poll.status === "revealed" && opt.isCorrect;

                        if (showResults) {
                          return (
                            <div
                              key={opt.id}
                              className={`p-3 rounded-xl border space-y-1.5 ${
                                isCorrectRevealed
                                  ? "bg-emerald-50/70 border-emerald-400"
                                  : "bg-stone-50 border-stone-200"
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-stone-800">
                                  {String.fromCharCode(65 + idx)}. {opt.text}
                                  {isCorrectRevealed && (
                                    <strong className="ml-1.5 text-emerald-700">✓ 正解</strong>
                                  )}
                                </span>
                                <span className="font-mono font-bold text-stone-700">
                                  {pct}% ({count})
                                </span>
                              </div>
                              <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-500"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor: isCorrectRevealed ? "#059669" : secondaryColor
                                  }}
                                />
                              </div>
                            </div>
                          );
                        }

                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={hasVoted || !isOpen}
                            onClick={() => handleSelectOption(poll, opt.id)}
                            style={{
                              borderColor: isSelected ? secondaryColor : undefined,
                              backgroundColor: isSelected ? `${secondaryColor}12` : undefined
                            }}
                            className={`w-full text-left p-3.5 rounded-xl border-2 text-xs font-bold flex items-center gap-3 transition ${
                              isSelected
                                ? "text-stone-900"
                                : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                            } disabled:opacity-60`}
                          >
                            <span
                              style={{
                                backgroundColor: isSelected ? secondaryColor : "#f5f5f4",
                                color: isSelected ? "#ffffff" : "#57534e"
                              }}
                              className="w-7 h-7 rounded-lg flex items-center justify-center font-black shrink-0"
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="flex-1 text-sm">{opt.text}</span>
                          </button>
                        );
                      })}
                    </div>

                    {isOpen && !hasVoted && (
                      <button
                        type="button"
                        onClick={() => handleSubmitVote(poll)}
                        style={{ backgroundColor: primaryColor }}
                        className="w-full py-3 rounded-xl text-white font-extrabold text-sm shadow hover:opacity-90 transition"
                      >
                        送出我的投票
                      </button>
                    )}

                    {isOpen && hasVoted && (
                      <div className="py-2.5 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {poll.blindVoting
                            ? "已完成投票！結果將於主持人截止後統一揭曉"
                            : "已完成投票！上方為即時統計進度"}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </>
        )}

        {activeTab === "qa" && (
          <div className="space-y-4">
            <form
              onSubmit={handleSubmitQuestion}
              className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <label className="text-xs font-extrabold text-stone-800">
                  向講者或主持人發問
                </label>
                <span className="text-[11px] text-stone-400">{questionText.length} / 200</span>
              </div>

              <textarea
                rows={3}
                maxLength={200}
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="輸入你想問的問題，送出後大家都可以按讚附議..."
                className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-xl focus:outline-none focus:border-stone-500"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAnonymous(!isAnonymous)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition ${
                      isAnonymous
                        ? "bg-stone-900 text-white border-stone-900"
                        : "bg-stone-50 text-stone-700 border-stone-200"
                    }`}
                  >
                    {isAnonymous ? <><EyeOff className="w-3.5 h-3.5" /> 匿名發問</> : <><User className="w-3.5 h-3.5" /> 顯示暱稱</>}
                  </button>

                  {!isAnonymous && (
                    <input
                      type="text"
                      maxLength={20}
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="輸入你的暱稱"
                      className="w-32 px-2.5 py-1.5 text-xs border border-stone-300 rounded-xl"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  style={{ backgroundColor: secondaryColor }}
                  className="px-4 py-2 rounded-xl text-white text-xs font-extrabold flex items-center gap-1.5 shadow hover:opacity-90 transition disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" /> {submitting ? "送出中..." : "送出問題"}
                </button>
              </div>
            </form>

            {stillPendingMine.length > 0 && (
              <div className="space-y-2">
                {stillPendingMine.map((mine) => (
                  <div
                    key={mine.id}
                    className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-amber-800 font-bold">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> 你的提問已送出（等待主持人審核上牆）
                      </span>
                      <span>{mine.author}</span>
                    </div>
                    <p className="text-stone-800 font-medium">{mine.text}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-extrabold text-stone-600">
                  現場熱門提問（點擊大拇指附議頂置）
                </h3>
              </div>

              {approvedQuestions.length === 0 ? (
                <div className="bg-white p-8 rounded-2xl border border-stone-200 text-center text-xs text-stone-400">
                  目前還沒有公開的提問，搶先成為第一位發問者吧！
                </div>
              ) : (
                approvedQuestions.map((q) => {
                  const upvotes = Number(questionUpvotes[q.id] || 0);
                  const hasUpvoted = upvotedQuestionIds.includes(q.id);
                  const isAnswered = q.status === "answered";

                  return (
                    <div
                      key={q.id}
                      className={`p-4 rounded-2xl border bg-white flex items-start justify-between gap-3 transition ${
                        isAnswered ? "border-stone-200 opacity-70" : "border-stone-200 shadow-2xs"
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 text-[11px] text-stone-500">
                          <span className="font-bold text-stone-700">{q.author || "匿名參與者"}</span>
                          {isAnswered && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                              ✓ 講者已回答
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-stone-900 leading-relaxed break-words">
                          {q.text}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={hasUpvoted}
                        onClick={() => handleUpvoteQuestion(q.id)}
                        style={{
                          backgroundColor: hasUpvoted ? `${secondaryColor}18` : undefined,
                          borderColor: hasUpvoted ? secondaryColor : undefined,
                          color: hasUpvoted ? secondaryColor : undefined
                        }}
                        className={`px-3 py-2 rounded-xl border text-xs font-extrabold flex flex-col items-center gap-0.5 shrink-0 transition ${
                          hasUpvoted
                            ? ""
                            : "bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100"
                        }`}
                      >
                        <ThumbsUp className="w-4 h-4" />
                        <span>{upvotes}</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}